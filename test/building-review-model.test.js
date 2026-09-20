import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildingSourceLabel,
  buildingReviewBasis,
  cycleBuildingIndex,
  normalizeBuildingInventory,
  resolveBuildingModelUrl,
} from '../buildings/building-review-model.js';

test('model review URLs default to authored models; dataset comparison is explicit',()=>{
  assert.equal(buildingReviewBasis('?model=greenland-library'),'authored');
  assert.equal(buildingReviewBasis('?model=greenland-hostel'),'authored');
  assert.equal(buildingReviewBasis('?basis=authored'),'authored');
  assert.equal(buildingReviewBasis('?basis=survey'),'survey');
  assert.equal(buildingReviewBasis('?basis=invalid'),'authored');
});

test('building review inventory sorts by priority and rejects duplicate slots', () => {
  const inventory = normalizeBuildingInventory({
    schemaVersion: 1,
    models: [
      { modelId: 'later', priority: 2, count: 1 },
      { modelId: 'first', priority: 1, count: 2 },
    ],
  });
  assert.deepEqual(inventory.models.map(row => row.modelId), ['first', 'later']);
  assert.throws(() => normalizeBuildingInventory({
    schemaVersion: 1, models: [{ modelId: 'same' }, { modelId: 'same' }],
  }), /duplicate/);
});

test('MCP model URL wins and local viewer URL keeps offline review available', () => {
  const row = { modelId: 'greenland-childcare', viewerUrl: '/local.glb' };
  assert.equal(resolveBuildingModelUrl(row), '/local.glb');
  assert.equal(resolveBuildingModelUrl(row, {
    models: { 'greenland-childcare': { glb: '/mcp.glb' } },
  }), '/mcp.glb');
  assert.equal(resolveBuildingModelUrl({ modelId: 'missing' }), null);
});

test('building review cycling wraps and source labels stay explicit', () => {
  assert.equal(cycleBuildingIndex(0, -1, 40), 39);
  assert.equal(cycleBuildingIndex(39, 1, 40), 0);
  assert.equal(buildingSourceLabel({ use: 'Skole' }), 'Use: Skole');
  assert.equal(buildingSourceLabel({ inference: 'small-simple' }), 'Inferred family: small-simple');
});
