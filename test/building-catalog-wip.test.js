import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';

import {
  CATALOG_WIP_MODEL_IDS,
  createCatalogBuildingModel,
  hasCatalogBlueprint,
} from '../buildings/catalog-wip.ts';

const inventory = JSON.parse(fs.readFileSync(new URL('../public/building-inventory.json', import.meta.url)));

test('every non-childcare WIP slot has a distinct live architectural blueprint', () => {
  const expected = inventory.models
    .filter(row => row.status !== 'production-ready' && row.modelId !== 'greenland-childcare')
    .map(row => row.modelId)
    .sort();
  assert.deepEqual([...CATALOG_WIP_MODEL_IDS].sort(), expected);

  const features = new Set();
  for (const modelId of CATALOG_WIP_MODEL_IDS) {
    assert.equal(hasCatalogBlueprint(modelId), true);
    const model = createCatalogBuildingModel(modelId);
    assert.equal(model.userData.catalogModelId, modelId);
    assert.equal(model.userData.distinctBlueprint, true);
    assert.ok(model.children.length >= 10, `${modelId} lacks modeled parts`);
    assert.equal(new THREE.Box3().setFromObject(model).isEmpty(), false);
    features.add(model.userData.feature);
  }
  assert.equal(features.size, CATALOG_WIP_MODEL_IDS.length);
});
