import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Mesh, Vector2 } from 'three';
import { createBathymetryRefresh } from '../water/water-bathymetry-refresh.js';
import { prepareTerrainTilesForBathymetry } from '../render-backends/terrain-bathymetry-tiles.js';

function fixture({ fail = false } = {}) {
  const terrainRoot = new Group();
  for (const depth of [12, 10, 11, 13, 14]) {
    const mesh = new Mesh();
    mesh.userData.tileId = `${depth}-0-0`;
    terrainRoot.add(mesh);
  }
  const tasks = [], calls = [], completed = [], errors = [];
  const refresh = createBathymetryRefresh({
    terrainRoot,
    capture: request => { calls.push(request); if (fail) throw new Error('draw failed'); return { drawMs: 1 }; },
    schedule: callback => { const task = { callback }; tasks.push(task); return () => { task.cancelled = true; }; },
    onComplete: (...args) => completed.push(args),
    onError: error => errors.push(error),
  });
  const step = () => { const task = tasks.shift(); if (!task.cancelled) task.callback(); };
  return { refresh, terrainRoot, calls, completed, errors, step };
}

test('capture yields between bounded coarse-to-fine batches and publishes only the final batch', () => {
  const f = fixture();
  const centerXY = new Vector2(1, 2);
  f.refresh.request({ centerXY, textureVersion: 4 });
  centerXY.set(99, 99);
  assert.equal(f.calls.length, 0);
  f.refresh.request({ centerXY, textureVersion: 5 });
  f.step();
  assert.equal(f.completed.length, 0);
  assert.equal(f.calls[0].tiles.size, 2);
  assert.equal(f.calls[0].centerXY.x, 1);
  assert.equal(f.calls[0].clear, true);
  assert.equal(f.calls[0].commit, false);
  f.step(); f.step();
  assert.deepEqual(f.calls.flatMap(call => [...call.tiles].map(tile => tile.userData.tileId)),
    ['10-0-0', '11-0-0', '12-0-0', '13-0-0', '14-0-0']);
  assert.deepEqual(f.calls.map(call => call.clear), [true, false, false]);
  assert.deepEqual(f.calls.map(call => call.commit), [false, false, true]);
  assert.equal(f.completed[0][0].textureVersion, 4);
  assert.equal(f.completed[0][1].drawMs, 3);
  assert.equal(f.refresh.pending, false);
});

test('cancel prevents queued GPU work and a subsequent capture starts with a clear', () => {
  const f = fixture();
  f.refresh.request({ centerXY: new Vector2() });
  f.step();
  f.refresh.cancel();
  f.step();
  assert.equal(f.calls.length, 1);
  assert.equal(f.completed.length, 0);
  f.refresh.request({ centerXY: new Vector2() });
  f.step();
  assert.equal(f.calls[1].clear, true);
});

test('evicted tiles are skipped and draw failures release the pending job', () => {
  const f = fixture({ fail: true });
  f.refresh.request({ centerXY: new Vector2() });
  f.terrainRoot.clear();
  f.step();
  assert.equal(f.calls[0].tiles.size, 0);
  assert.equal(f.errors.length, 1);
  assert.equal(f.refresh.pending, false);
  assert.equal(f.completed.length, 0);
});

test('batch layer selection is restored before yielding to ordinary rendering', () => {
  const f = fixture();
  const selected = f.terrainRoot.children[0];
  const masks = f.terrainRoot.children.map(tile => tile.layers.mask);
  const restore = prepareTerrainTilesForBathymetry(f.terrainRoot, { tiles: new Set([selected]) });
  assert.ok(selected.layers.isEnabled(31));
  assert.ok(f.terrainRoot.children.slice(1).every(tile => !tile.layers.isEnabled(31)));
  restore();
  assert.deepEqual(f.terrainRoot.children.map(tile => tile.layers.mask), masks);
});
