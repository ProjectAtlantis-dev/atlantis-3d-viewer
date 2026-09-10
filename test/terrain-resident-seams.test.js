import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { createTerrainMeshBuilder, updateTerrainMeshHeightmap } from '../terrain-mesh-builder.js';
import { recomputeTerrainResidencyClipping } from '../terrain-tile-clipping.js';
import { createResidentTerrainSeamRepair } from '../terrain-resident-seams.js';

function tile(id, bbox, height) {
  return { id, bbox, resolution: 9, heightmap: `${id}:${height}`, samples: new Float32Array(81).fill(height) };
}
const build = createTerrainMeshBuilder({ exaggeration: 1, attachScatter() {} });

test('a partial detail arrival closes the exposed cut against an older, higher fallback', () => {
  const parent = build(tile('9-10-10', [0, 0, 16, 16], 200));
  const child = build(tile('10-20-20', [0, 0, 8, 8], 0));
  recomputeTerrainResidencyClipping([parent, child]);
  const surface = child.geometry.getAttribute('position').array.slice(0, 81 * 3);
  const ray = new Raycaster(new Vector3(9, 4, 100), new Vector3(-1, 0, 0));
  assert.equal(ray.intersectObject(child).length, 0, 'original downward skirt leaves an open wall');
  const repair = createResidentTerrainSeamRepair();
  assert.equal(repair([parent, child]), 1);
  child.updateMatrixWorld();
  assert.ok(ray.intersectObject(child).length > 0, 'resident seam closes the visible gap');
  assert.deepEqual(child.geometry.getAttribute('position').array.slice(0, 81 * 3), surface);
  assert.equal(parent.userData.terrainActiveSurfaceIndexCount, 48 * 6);
  assert.equal(repair([parent, child]), 0, 'unchanged residency reuses the repair');
});

test('skirts reach lower fallback terrain and refresh when its height changes', () => {
  const parentTile = tile('9-10-10', [0, 0, 16, 16], -400);
  const parent = build(parentTile);
  const child = build(tile('11-40-40', [0, 0, 4, 4], 100));
  recomputeTerrainResidencyClipping([parent, child]);
  const repair = createResidentTerrainSeamRepair();
  repair([child, parent]);
  const position = child.geometry.getAttribute('position');
  const eastMiddle = 81 + (3 * 9 + 4) * 2;
  assert.equal(position.getZ(eastMiddle + 1), -430);
  updateTerrainMeshHeightmap(parent, tile(parentTile.id, parentTile.bbox, 500));
  repair([parent, child]);
  assert.equal(position.getZ(eastMiddle), 500);
  assert.equal(position.getZ(eastMiddle + 1), 70);
  repair([child]);
  assert.equal(position.getZ(eastMiddle), 100);
  assert.equal(position.getZ(eastMiddle + 1), 70);
});

test('fully clipped ancestors cannot stretch seams through newer resident coverage', () => {
  const parent = build(tile('9-10-10', [0, 0, 16, 16], 1000));
  const children = [];
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) {
    children.push(build(tile(`10-${20 + x}-${20 + y}`, [x * 8, y * 8, x * 8 + 8, y * 8 + 8], 0)));
  }
  recomputeTerrainResidencyClipping([parent, ...children]);
  assert.equal(parent.userData.terrainActiveSurfaceIndexCount, 0);
  assert.equal(createResidentTerrainSeamRepair()([parent, ...children]), 0);
});

test('seams include adjacent coarse residents at large fractional map coordinates', () => {
  const x = 226155.1234;
  const y = -340874.4321;
  const coarse = build(tile('9-10-10', [x, y, x + 16, y + 16], 300));
  const fine = build(tile('10-22-20', [x + 16, y, x + 24, y + 8], 0));
  recomputeTerrainResidencyClipping([coarse, fine]);
  createResidentTerrainSeamRepair()([coarse, fine]);
  const westMiddle = 81 + (2 * 9 + 4) * 2;
  assert.equal(fine.geometry.getAttribute('position').getZ(westMiddle), 300);
});
