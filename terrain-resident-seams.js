import { terrainTileDepth } from './terrain-tile-address.js';

// Server seam repair only knows its response tiles. Browser fallbacks can be
// older, absent from that response, and cut by several different detail levels.
// Span those actual resident surfaces with the existing independent skirts.
export function createResidentTerrainSeamRepair() {
  const masks = new WeakMap();
  const repaired = new WeakMap();
  let previousState = [];
  const sameValues = (left, right) => left?.length === right.length
    && left.every((value, i) => value === right[i]);

  function activeCells(mesh) {
    const geometry = mesh.geometry;
    const index = geometry.getIndex();
    const cells = mesh.userData.resolution - 1;
    const count = mesh.userData.terrainActiveSurfaceIndexCount ?? cells * cells * 6;
    const previous = masks.get(geometry);
    if (previous?.version === index.version && previous.count === count) return previous.mask;
    const mask = new Uint8Array(cells * cells);
    for (let offset = 0; offset < count; offset += 6) {
      const vertex = index.array[offset];
      mask[Math.floor(vertex / (cells + 1)) * cells + vertex % (cells + 1)] = 1;
    }
    masks.set(geometry, { version: index.version, count, mask });
    return mask;
  }

  function sampleSurface(mesh, x, y, include) {
    const [x0, y0, x1, y1] = mesh.userData.bbox;
    const resolution = mesh.userData.resolution;
    const cells = resolution - 1;
    const gx = (x - x0) / (x1 - x0) * cells;
    const gy = (y - y0) / (y1 - y0) * cells;
    const epsilon = 1e-5;
    if (gx < -epsilon || gy < -epsilon || gx > cells + epsilon || gy > cells + epsilon) return;
    const mask = activeCells(mesh);
    const position = mesh.geometry.getAttribute('position');
    // At a cut edge, either adjacent cell may be the retained fallback.
    for (let row = Math.max(0, Math.floor(gy - epsilon)); row <= Math.min(cells - 1, Math.floor(gy + epsilon)); row++) {
      for (let column = Math.max(0, Math.floor(gx - epsilon)); column <= Math.min(cells - 1, Math.floor(gx + epsilon)); column++) {
        if (!mask[row * cells + column]) continue;
        const u = Math.max(0, Math.min(1, gx - column));
        const v = Math.max(0, Math.min(1, gy - row));
        const a = row * resolution + column;
        const b = position.getZ(a + 1);
        const d = position.getZ(a + resolution);
        // Match the rendered triangles, rather than bilinear height sampling.
        include(u + v <= 1
          ? position.getZ(a) * (1 - u - v) + b * u + d * v
          : b * (1 - v) + d * (1 - u) + position.getZ(a + resolution + 1) * (u + v - 1));
      }
    }
  }

  return function repairResidentSeams(meshes) {
    const residents = [...meshes].filter(mesh => (
      mesh?.isMesh && mesh.userData?.bbox && mesh.userData.resolution >= 2
      && mesh.geometry?.getIndex?.() && mesh.geometry.getAttribute('position')
    ));
    const state = () => residents.flatMap(mesh => [mesh, mesh.geometry,
      mesh.geometry.getAttribute('position').version, mesh.userData.terrainClipSignature,
      mesh.userData.skirtDepth]);
    if (sameValues(previousState, state())) return 0;
    const entries = residents.map(mesh => ({ mesh, depth: terrainTileDepth(mesh.userData.tileId), bbox: mesh.userData.bbox }));
    entries.sort((a, b) => a.depth - b.depth);
    let changed = 0;
    for (const { mesh, depth } of entries) {
      const { resolution, bbox, skirtDepth = 0 } = mesh.userData;
      const position = mesh.geometry.getAttribute('position');
      if (position.count !== resolution * resolution + resolution * 8) continue;
      const neighbors = entries.filter(other => (
        other.depth < depth
        && other.bbox[0] <= bbox[2] && other.bbox[2] >= bbox[0]
        && other.bbox[1] <= bbox[3] && other.bbox[3] >= bbox[1]
        && other.mesh.userData.terrainActiveSurfaceIndexCount !== 0
      )).map(other => other.mesh);
      const dependencies = () => [position, position.version, skirtDepth,
        ...neighbors.flatMap(other => [other.geometry, other.geometry.getAttribute('position').version,
          other.userData.terrainClipSignature])];
      const next = dependencies();
      const previous = repaired.get(mesh);
      if (sameValues(previous, next)) continue;
      let dirty = false;
      for (let edge = 0; edge < 4; edge++) {
        for (let step = 0; step < resolution; step++) {
          const surface = edge === 0 ? step : edge === 1 ? (resolution - 1) * resolution + step
            : step * resolution + (edge === 3 ? resolution - 1 : 0);
          const top = resolution * resolution + (edge * resolution + step) * 2;
          const ownZ = position.getZ(surface);
          let high = ownZ;
          let low = ownZ - skirtDepth;
          // Use exact tile coordinates, not rounded Float32 render positions.
          const x = bbox[0] + (surface % resolution) / (resolution - 1) * (bbox[2] - bbox[0]);
          const y = bbox[1] + Math.floor(surface / resolution) / (resolution - 1) * (bbox[3] - bbox[1]);
          for (const neighbor of neighbors) {
            sampleSurface(neighbor, x, y, z => {
              high = Math.max(high, z);
              low = Math.min(low, z - skirtDepth);
            });
          }
          if (Math.abs(position.getZ(top) - high) > 1e-4 || Math.abs(position.getZ(top + 1) - low) > 1e-4) {
            position.setZ(top, high);
            position.setZ(top + 1, low);
            dirty = true;
          }
        }
      }
      if (dirty) {
        position.needsUpdate = true;
        mesh.geometry.computeBoundingBox();
        mesh.geometry.computeBoundingSphere();
        changed++;
      }
      repaired.set(mesh, dependencies());
    }
    previousState = state();
    return changed;
  };
}
