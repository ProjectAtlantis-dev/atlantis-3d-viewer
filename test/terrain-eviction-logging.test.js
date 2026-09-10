import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry, Group, Mesh, MeshBasicMaterial, Texture } from 'three';
import { createTileLifecycle } from '../terrain-tile-set.js';

function resident(id, textured = true) {
  const mesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ map: textured ? new Texture() : null }));
  mesh.userData = { tileId: id, bbox: [0, 0, 1, 1], terrainActiveSurfaceIndexCount: 6 };
  mesh.geometry.setDrawRange(0, 6);
  return mesh;
}

test('eviction audit batches exact tile decisions and snapshots replacements before later mutations', async () => {
  const root = new Group();
  const parent = resident('9-10-10');
  const children = ['10-20-20', '10-20-21', '10-21-20', '10-21-21'].map(id => resident(id));
  children[0].userData.terrainPlaceholderTexture = children[0].material.map;
  const outside = resident('9-50-50');
  root.add(parent, ...children, outside);
  const reports = [];
  const lifecycle = createTileLifecycle({ terrainRoot: root, disposeScatter() {}, log() {}, onEvictions: report => reports.push(report) });
  lifecycle.sweepResidency(new Set(children.map(mesh => mesh.userData.tileId)));
  children[0].geometry.setDrawRange(0, 0);
  assert.equal(reports.length, 0);
  await new Promise(queueMicrotask);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].count, 2);
  const [replacement, departure] = reports[0].events;
  assert.equal(replacement.tileId, parent.userData.tileId);
  assert.equal(replacement.replacementCoverage, true);
  assert.equal(replacement.replacements.length, 4);
  assert.equal(replacement.replacements[0].temporaryTexture, true);
  assert.equal(replacement.replacements[0].drawRangeCount, 6);
  assert.equal(departure.reason, 'outside current browser heatmap');
  assert.equal(departure.replacementRequired, false);
  assert.equal(departure.replacementCoverage, null);
});

test('retained and suppressed tiles are not reported as evicted', async () => {
  const root = new Group();
  const parent = resident('9-10-10');
  const child = resident('10-20-20');
  root.add(parent, child);
  const reports = [];
  let enabled = true;
  const lifecycle = createTileLifecycle({ terrainRoot: root, disposeScatter() {}, log() {}, onEvictions: report => reports.push(report), evictionEnabled: () => enabled });
  lifecycle.sweepResidency(new Set([child.userData.tileId]));
  assert.ok(root.children.includes(parent));
  enabled = false;
  lifecycle.retire(parent);
  await new Promise(queueMicrotask);
  assert.equal(reports.length, 0);
});
