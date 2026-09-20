const DEFAULT_PARTS = Object.freeze({
  wheels: Object.freeze(['Object_8', 'Object_9', 'Object_10']),
  turret: 'Object_3',
  gun: 'Object_2',
  body: Object.freeze(['Object_4', 'Object_5', 'Object_6']),
  shield: Object.freeze(['Object_7']),
});
const DEFAULT_WHEEL_CLUSTER_SPLIT_THRESHOLD = 3500;

function cleanName(value) {
  if (value === null) return null;
  if (typeof value !== 'string') return undefined;
  const name = value.trim();
  return name || undefined;
}

function cleanNames(value, fallback) {
  if (!Array.isArray(value)) return [...fallback];
  return [...new Set(value
    .filter(item => typeof item === 'string')
    .map(item => item.trim())
    .filter(Boolean))];
}

export function normalizeVehiclePartDefinition(definition = {}) {
  const source = definition?.parts;
  const parts = source != null && typeof source === 'object' ? source : {};
  const optionalPart = (value, fallback) => {
    const name = cleanName(value);
    return name === undefined ? fallback : name;
  };
  return {
    wheels: cleanNames(parts.wheels, DEFAULT_PARTS.wheels),
    turret: optionalPart(parts.turret, DEFAULT_PARTS.turret),
    gun: optionalPart(parts.gun, DEFAULT_PARTS.gun),
    body: cleanNames(parts.body, DEFAULT_PARTS.body),
    shield: Array.isArray(parts.shield)
      ? cleanNames(parts.shield, [])
      : cleanNames(parts.shield, DEFAULT_PARTS.shield),
    wheelClusterSplitThreshold: Number.isFinite(definition?.wheelClusterSplitThreshold)
      ? definition.wheelClusterSplitThreshold
      : DEFAULT_WHEEL_CLUSTER_SPLIT_THRESHOLD,
  };
}

function indexObjectsByName(root) {
  const byName = new Map();
  root?.traverse?.(object => {
    if (typeof object?.name !== 'string' || object.name === '') return;
    const matches = byName.get(object.name);
    if (matches == null) byName.set(object.name, [object]);
    else matches.push(object);
  });
  return byName;
}

export function discoverVehicleParts(root, definition = {}) {
  const config = normalizeVehiclePartDefinition(definition);
  const byName = indexObjectsByName(root);
  const missing = [];
  const many = (names, kind, { meshesOnly = false } = {}) => names.flatMap(name => {
    const matches = byName.get(name) ?? [];
    const accepted = meshesOnly ? matches.filter(object => object.isMesh) : matches;
    if (accepted.length === 0) missing.push({ kind, name });
    return accepted;
  });
  const one = (name, kind) => {
    if (name === null) return null;
    const match = (byName.get(name) ?? [])[0] ?? null;
    if (match == null) missing.push({ kind, name });
    return match;
  };
  return {
    config,
    wheels: many(config.wheels, 'wheel', { meshesOnly: true }),
    turret: one(config.turret, 'turret'),
    gun: one(config.gun, 'gun'),
    body: many(config.body, 'body'),
    shield: many(config.shield, 'shield'),
    missing,
  };
}

function clusterVertexIndicesByY(position, splitThreshold, gap = 0.15) {
  const vertices = Array.from({ length: position.count }, (_, index) => ({
    index,
    y: position.getY(index),
  })).sort((a, b) => a.y - b.y);
  if (vertices.length === 0) return [];
  const rawClusters = [[vertices[0]]];
  for (let index = 1; index < vertices.length; index += 1) {
    const vertex = vertices[index];
    const previous = vertices[index - 1];
    if (vertex.y - previous.y > gap) rawClusters.push([vertex]);
    else rawClusters[rawClusters.length - 1].push(vertex);
  }
  return rawClusters.flatMap(cluster => {
    if (splitThreshold == null || cluster.length <= splitThreshold) return [cluster];
    const midpoint = (cluster[0].y + cluster[cluster.length - 1].y) * 0.5;
    return [
      cluster.filter(vertex => vertex.y <= midpoint),
      cluster.filter(vertex => vertex.y > midpoint),
    ].filter(part => part.length > 0);
  }).map(cluster => cluster.map(vertex => vertex.index));
}

/**
 * Patria's glTF stores several wheels in merged Object_* meshes. The accepted
 * vehicle branch animates those wheels by retaining each vertex cluster and
 * rotating it around its own centre; rotating the merged mesh itself would
 * orbit wheels around the vehicle instead of spinning them.
 */
export function createVehicleWheelRig(parts) {
  const splitThreshold = parts?.config?.wheelClusterSplitThreshold ?? null;
  const clusters = [];
  const sources = [];
  const skipped = [];
  for (const sourceMesh of parts?.wheels ?? []) {
    const position = sourceMesh?.geometry?.getAttribute?.('position');
    if (!sourceMesh?.isMesh || sourceMesh.isSkinnedMesh || position == null
      || sourceMesh.geometry.morphAttributes?.position?.length > 0) {
      skipped.push({ name: sourceMesh?.name ?? null, reason: 'unsupported-wheel-mesh' });
      continue;
    }
    const sourceClusters = clusterVertexIndicesByY(position, splitThreshold);
    for (const indices of sourceClusters) {
      const basePositions = new Float32Array(indices.length * 3);
      let sumY = 0;
      let sumZ = 0;
      indices.forEach((vertexIndex, index) => {
        const x = position.getX(vertexIndex);
        const y = position.getY(vertexIndex);
        const z = position.getZ(vertexIndex);
        basePositions[index * 3] = x;
        basePositions[index * 3 + 1] = y;
        basePositions[index * 3 + 2] = z;
        sumY += y;
        sumZ += z;
      });
      clusters.push({
        mesh: sourceMesh,
        sourceName: sourceMesh.name,
        indices,
        centerY: sumY / indices.length,
        centerZ: sumZ / indices.length,
        basePositions,
      });
    }
    if (sourceClusters.length === 0) {
      skipped.push({ name: sourceMesh.name, reason: 'no-wheel-vertices' });
    } else {
      sources.push({
        name: sourceMesh.name,
        sourceVertexCount: position.count,
        clusterCount: sourceClusters.length,
      });
    }
  }
  return { angle: 0, clusters, sources, skipped };
}

export function spinVehicleWheelRig(rig, signedDistanceM, tireRadiusM) {
  if (rig == null || rig.clusters.length === 0 || !Number.isFinite(signedDistanceM)
    || !Number.isFinite(tireRadiusM) || tireRadiusM <= 0) return false;
  rig.angle = (rig.angle - signedDistanceM / tireRadiusM) % (Math.PI * 2);
  const cos = Math.cos(rig.angle);
  const sin = Math.sin(rig.angle);
  const dirtyMeshes = new Set();
  for (const cluster of rig.clusters) {
    const position = cluster.mesh.geometry.getAttribute('position');
    cluster.indices.forEach((vertexIndex, index) => {
      const y = cluster.basePositions[index * 3 + 1] - cluster.centerY;
      const z = cluster.basePositions[index * 3 + 2] - cluster.centerZ;
      position.setY(vertexIndex, cluster.centerY + y * cos - z * sin);
      position.setZ(vertexIndex, cluster.centerZ + y * sin + z * cos);
    });
    dirtyMeshes.add(cluster.mesh);
  }
  for (const mesh of dirtyMeshes) mesh.geometry.getAttribute('position').needsUpdate = true;
  return signedDistanceM !== 0;
}

export function summarizeVehicleWheelRig(rig) {
  return {
    mode: 'vertex-cluster',
    clusterCount: rig?.clusters?.length ?? 0,
    sources: (rig?.sources ?? []).map(source => ({ ...source })),
    skipped: (rig?.skipped ?? []).map(item => ({ ...item })),
  };
}
