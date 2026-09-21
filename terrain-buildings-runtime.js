import {createBuildingGrounding} from './terrain-building-grounding.js';
import * as THREE from 'three';

import { createTerrainVectorLayerRuntime } from './terrain-vector-layer-runtime.js';
import { decodeTerrainBinaryPayload } from './terrain-binary-payload.js';
import { buildingAppearance, classifyBuilding } from './buildings/building-archetypes.js';
import {createAuthoredBuildingInventory} from './buildings/terrain-authored-models.js';

// Type-aware buildings from Asiaq Teknisk Grundkort footprints. The MCP
// terrain server reads its catalog through /api/buildings so terrain
// responses never wait on settlement work. Rings arrive origin-relative
// (the same ox/oy convention as /api/tiles) with per-vertex surveyed roof elevations; each
// building is extruded from its ingest-sampled ground up to the real roof
// outline. Exact type/use selects a stable model identity and palette while
// each asset ID selects a deterministic color variant. The scene is unlit, so
// wall shading is baked into vertex colors.

const WALL_BASE_SINK_M = 1.5;      // bury the base so slopes don't leave gaps
const LIGHT_DIR = { x: 0.5, y: -0.85 }; // grid-space sun for wall shading
const BUILDING_FETCH_RANGE_M = 9000;
const BUILDING_REFETCH_DISTANCE_M = 500;
const BUILDING_STABLE_APPLY_MS = 350;
// Ceiling on how long a resolved set may wait for a still camera.
const BUILDING_MAX_APPLY_DEFER_MS = 1200;

export function createStableApplyScheduler({
  readPose,
  stableMs = BUILDING_STABLE_APPLY_MS,
  maxDeferMs = BUILDING_MAX_APPLY_DEFER_MS,
  now = () => performance.now(),
  schedule = (callback, delay) => setTimeout(callback, delay),
}) {
  let generation = 0;
  return callback => {
    const currentGeneration = ++generation;
    let previousPose = readPose();
    const startedAt = now();
    let stableSince = startedAt;
    const check = () => {
      if (currentGeneration !== generation) return;
      const pose = readPose();
      const moved = pose.length !== previousPose.length
        || pose.some((value, index) => Math.abs(value - previousPose[index]) > 1e-4);
      if (moved) {
        previousPose = pose;
        stableSince = now();
      }
      const remaining = stableMs - (now() - stableSince);
      // Every pose change pushes the stable window back, so continuous flight
      // deferred the apply indefinitely — the buildings only appeared once the
      // camera stopped. The deadline caps that: settle if we can, but never
      // withhold a resolved settlement from a moving camera.
      if (remaining > 0 && now() - startedAt < maxDeferMs) {
        schedule(check, Math.min(100, remaining));
        return;
      }
      callback();
    };
    schedule(check, Math.min(100, stableMs));
  };
}

function shadeForEdge(dx, dy) {
  const length = Math.hypot(dx, dy);
  if (length < 1e-9) return 0.55;
  // Outward normal of a CCW ring edge is (dy, -dx).
  const dot = (dy * LIGHT_DIR.x - dx * LIGHT_DIR.y) / length;
  return 0.55 + 0.17 * dot;
}

export function buildBuildingsGeometry(buildings, {
  offsetX = 0, offsetY = 0, exaggeration = 1, onError = () => {},
} = {}) {
  const positions = [];
  const colors = [];
  const indices = [];
  // Per-vertex shade and per-building vertex spans, so a roof colour that
  // changes later can be rewritten in place instead of re-triangulating the
  // whole settlement. Colour is presentation; it must not invalidate geometry.
  const shades = [];
  const colorRoles = [];
  const ranges = [];

  for (const building of buildings) {
    // Binary transport hands over a flat xyz Float32Array view; the JSON path
    // still produces [[x, y, z], ...]. Both fan out to the same three arrays.
    const flat = building.ringXYZ;
    const ring = building.ring;
    const pointCount = flat instanceof Float32Array
      ? Math.floor(flat.length / 3)
      : (Array.isArray(ring) ? ring.length : 0);
    if (pointCount < 3) continue;

    let xs = new Array(pointCount);
    let ys = new Array(pointCount);
    let zs = new Array(pointCount);
    for (let index = 0; index < pointCount; index++) {
      const x = flat ? flat[index * 3] : ring[index][0];
      const y = flat ? flat[index * 3 + 1] : ring[index][1];
      const z = flat ? flat[index * 3 + 2] : ring[index][2];
      xs[index] = x + offsetX;
      ys[index] = y + offsetY;
      zs[index] = z * exaggeration;
    }
    // Signed area > 0 means CCW, which the roof cap and wall winding assume.
    let area = 0;
    for (let index = 0; index < xs.length; index++) {
      const next = (index + 1) % xs.length;
      area += xs[index] * ys[next] - xs[next] * ys[index];
    }
    if (area < 0) {
      xs = xs.reverse(); ys = ys.reverse(); zs = zs.reverse();
    }

    const baseZ = (building.groundZ - WALL_BASE_SINK_M) * exaggeration;
    const appearance = buildingAppearance(building);

    // Roof cap: triangulate the footprint, lift each vertex to its own roof Z.
    const contour = xs.map((x, index) => new THREE.Vector2(x, ys[index]));
    let triangles;
    try {
      triangles = THREE.ShapeUtils.triangulateShape(contour, []);
    } catch (error) {
      onError(error, building);
      continue;
    }
    const buildingStart = positions.length / 3;
    const roofStart = buildingStart;
    for (let index = 0; index < xs.length; index++) {
      positions.push(xs[index], ys[index], zs[index]);
      colors.push(...appearance.roofColor);
      shades.push(1);
      colorRoles.push(0);
    }
    for (const [a, b, c] of triangles) {
      indices.push(roofStart + a, roofStart + b, roofStart + c);
    }

    // Walls: one flat-shaded quad per edge, ground to per-vertex roof Z.
    for (let index = 0; index < xs.length; index++) {
      const next = (index + 1) % xs.length;
      // Rounded here because it is stored in a Float32Array and read back by
      // applyBuildingColors; using the unrounded value would make the rebuilt
      // colour differ from the recomputed one in the last bit, and every
      // colour pass would then look like a change.
      const shade = Math.fround(
        shadeForEdge(xs[next] - xs[index], ys[next] - ys[index]),
      );
      const wallStart = positions.length / 3;
      positions.push(
        xs[index], ys[index], baseZ,
        xs[next], ys[next], baseZ,
        xs[next], ys[next], zs[next],
        xs[index], ys[index], zs[index],
      );
      const wallColor = appearance.wallColor.map(channel =>
        Math.max(0, Math.min(1, channel * shade)));
      for (let corner = 0; corner < 4; corner++) {
        colors.push(...wallColor);
        shades.push(shade);
        colorRoles.push(1);
      }
      indices.push(wallStart, wallStart + 1, wallStart + 2, wallStart, wallStart + 2, wallStart + 3);
    }
    const vertexCount = positions.length / 3 - buildingStart;
    if (vertexCount > 0) {
      ranges.push({ id: building.id, start: buildingStart, count: vertexCount });
    }
  }

  if (indices.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  geometry.userData.buildingRanges = ranges;
  geometry.userData.buildingShades = new Float32Array(shades);
  geometry.userData.buildingColorRoles = new Uint8Array(colorRoles);
  // The aerial-perspective passes (NormalPass / MRT normalView) relight the
  // scene from the normal buffer; geometry without normals renders black.
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Rewrite roof colours in place on an existing merged mesh.
 *
 * Roof colour arrives late and keeps changing as imagery streams in. Treating
 * that as a geometry change re-triangulated every footprint in the settlement
 * — 19ms and an 88k-vertex re-upload for Nuuk, once a second. Colour is a
 * vertex attribute, so it can simply be written.
 *
 * Returns true when anything actually changed.
 */
export function applyBuildingColors(geometry, buildings) {
  const ranges = geometry?.userData?.buildingRanges;
  const shades = geometry?.userData?.buildingShades;
  const colorRoles = geometry?.userData?.buildingColorRoles;
  const attribute = geometry?.getAttribute?.('color');
  if (!ranges || !shades || !colorRoles || !attribute) return false;

  const byId = new Map();
  for (const building of buildings) byId.set(building.id, building);
  const array = attribute.array;
  let changed = false;
  for (const { id, start, count } of ranges) {
    const building = byId.get(id);
    if (!building) continue;
    const appearance = buildingAppearance(building);
    for (let vertex = start; vertex < start + count; vertex++) {
      const shade = shades[vertex];
      const baseColor = colorRoles[vertex] === 0
        ? appearance.roofColor
        : appearance.wallColor;
      for (let channel = 0; channel < 3; channel++) {
        // The attribute is float32, so the stored value is rounded on write.
        // Comparing against the unrounded double would report a change every
        // time and re-upload the buffer on every poll.
        const value = Math.fround(
          Math.max(0, Math.min(1, baseColor[channel] * shade)),
        );
        const index = vertex * 3 + channel;
        if (array[index] !== value) {
          array[index] = value;
          changed = true;
        }
      }
    }
  }
  if (changed) attribute.needsUpdate = true;
  return changed;
}

export function createTerrainBuildingsRuntime({
  terrainRoot, pipelineState, modelCatalog = null,
  exaggeration = 1, bootLog = () => {},
  onMutated, requestRender, fetchImpl,
  readCameraPose = () => [
    pipelineState.cameraStereoX ?? 0,
    pipelineState.cameraStereoY ?? 0,
  ],
  scheduleApply = createStableApplyScheduler({ readPose: readCameraPose }),
}) {
  const inventory=createAuthoredBuildingInventory({onError:error=>bootLog('buildings.authored.error',{message:error.message},'warn')});
  const groundBuildings=createBuildingGrounding();
  const updateGrounding=()=>{if(groundBuildings(layer.getMesh(),terrainRoot)){onMutated();requestRender();}};
  let presentation={detailed:0,surveyed:0,unresolved:[],modelCounts:{}};
  function buildObject(items){
    const root=inventory.buildSettlement(items,exaggeration);
    presentation=root.userData.buildingPresentation;
    bootLog('buildings.authored.applied',presentation);
    return root;
  }
  const layer = createTerrainVectorLayerRuntime({
    terrainRoot, pipelineState,
    endpoint: '/api/buildings', itemsKey: 'buildings', logLabel: 'Buildings',
    fetchRangeM: BUILDING_FETCH_RANGE_M,
    refetchDistanceM: BUILDING_REFETCH_DISTANCE_M,
    decodeResponse: async response => decodeTerrainBinaryPayload(await response.arrayBuffer()),
    scheduleApply,
    buildKeyForItem: item => `${item.id}:${classifyBuilding(item).modelId}:${item.groundZ}:${JSON.stringify(Array.from(item.ringXYZ??item.ring??[]))}`,
    buildObject,disposeObject:inventory.disposeSettlement,
    bootLog, onMutated:()=>{updateGrounding();onMutated();}, requestRender,
    ...(fetchImpl == null ? {} : { fetchImpl }),
  });
  return {
    async start(){terrainRoot.addEventListener('terrain-surface-changed',updateGrounding);await inventory.preload();return layer.start();},
    stop(){terrainRoot.removeEventListener('terrain-surface-changed',updateGrounding);layer.stop();},
    reconcile: layer.reconcile,
    refresh: layer.refresh,
    setVisible: layer.setVisible,
    getVisible: layer.getVisible,
    getMesh: layer.getMesh,
    getModelCatalog: () => modelCatalog,
    getTransportStatus: layer.getTransportStatus,
    getPresentationStatus:()=>presentation,
  };
}
