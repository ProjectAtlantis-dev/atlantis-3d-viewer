import assert from 'node:assert/strict';
import test from 'node:test';
import { createCliffPreview } from '../terrain-cliff-preview.js';
import { createTerrainDetailRuntime } from '../terrain-detail-runtime.js';

function setup(loadGraft = async () => ({ texture: {}, normalTexture: {} })) {
  const preview = createCliffPreview('12-1380-792');
  const applied = [];
  const requested = [];
  const runtime = createTerrainDetailRuntime({
    cliffPreview: preview,
    fieldStore: { get: async id => { requested.push(id); return null; } },
    loadGraft,
    createTextures: () => ({}),
    applyMaterial: (mesh, context) => { applied.push(context); return 'patched'; },
  });
  const mesh = { userData: { tileId: '13-2761-1584' }, material: { map: {} } };
  return { preview, runtime, mesh, applied, requested };
}

test('manual cliff assignment is limited to its tile and descendants', () => {
  const preview = createCliffPreview('12-1380-792');
  assert.equal(preview.contains('12-1380-792'), true);
  assert.equal(preview.contains('15-11044-6336'), true);
  assert.equal(preview.contains('13-2762-1584'), false);
  assert.equal(preview.contains('11-690-396'), false);
  assert.equal(createCliffPreview(null), null);
  preview.dispose();
});

test('cliff renders without requesting classification; comparison disables all detail', async () => {
  const { preview, runtime, mesh, applied, requested } = setup();
  await runtime.apply(mesh);
  assert.deepEqual(requested, []);
  assert.equal(applied[0].maskTexture, preview.mask);
  assert.equal(applied[0].grafts.length, 1);
  assert.equal(applied[0].detailEnabled, false);
  preview.update({ enabled: false });
  await runtime.apply(mesh);
  assert.deepEqual(applied[1].grafts, []);
  assert.equal(applied[1].detailEnabled, false);
  preview.update({ enabled: true, periodM: 24 });
  await runtime.apply(mesh);
  assert.equal(applied[2].grafts[0].spec.periodM, 24);
  mesh.userData.tileId = '13-2762-1584';
  await runtime.apply(mesh);
  assert.deepEqual(requested, ['13-2762-1584']);
  assert.equal(applied.length, 3);
  runtime.dispose();
  preview.dispose();
});

test('late texture arrival cannot undo a comparison toggle', async () => {
  let resolve;
  const { preview, runtime, mesh, applied } = setup(() => new Promise(r => { resolve = r; }));
  const pending = runtime.apply(mesh);
  preview.update({ enabled: false });
  await runtime.apply(mesh);
  resolve({ texture: {}, normalTexture: {} });
  await pending;
  assert.equal(applied.length, 1);
  assert.deepEqual(applied[0].grafts, []);
  runtime.dispose();
  preview.dispose();
});
