import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Texture } from 'three';
import { createTerrainMeshBuilder } from '../terrain-mesh-builder.js';
import { recomputeTerrainResidencyClipping } from '../terrain-tile-clipping.js';
import { createTileLifecycle } from '../terrain-tile-set.js';
import { inspectTerrainDrawableCoverage } from '../terrain-drawable-coverage.js';

function mesh(id) {
  const result = createTerrainMeshBuilder({ exaggeration: 1, attachScatter() {} })({
    id, bbox: [0, 0, 8, 8], resolution: 9, heightmap: id,
    samples: new Float32Array(81),
  });
  result.material.map = new Texture();
  return result;
}

test('texture references do not cover zero draw ranges or hidden replacements', () => {
  const parent = mesh('11-715-386');
  assert.equal(inspectTerrainDrawableCoverage('11-715-386', [parent]).covered, true);
  parent.geometry.setDrawRange(0, 0);
  assert.equal(inspectTerrainDrawableCoverage('11-715-386', [parent]).covered, false);
  parent.geometry.setDrawRange(0, Infinity);
  parent.visible = false;
  assert.equal(inspectTerrainDrawableCoverage('11-715-386', [parent]).covered, false);
});

for (const restore of [true, false]) {
  test(`logged child-to-parent handoff ${restore ? 'restores coverage without false errors' : 'reports missing restoration'}`, () => {
    const root = new Group();
    const parent = mesh('11-715-386');
    const children = ['12-1430-772', '12-1430-773', '12-1431-772', '12-1431-773'].map(mesh);
    root.add(parent, ...children);
    recomputeTerrainResidencyClipping(root.children);
    assert.equal(parent.geometry.drawRange.count, 0);
    const errors = [];
    const lifecycle = createTileLifecycle({
      terrainRoot: root, disposeScatter() {}, log() {},
      onSceneMutated: () => { if (restore) recomputeTerrainResidencyClipping(root.children); },
      onCoverageError: event => errors.push(event),
    });
    lifecycle.sweepResidency(new Set(['11-715-386']));
    assert.equal(errors.length, restore ? 0 : 4);
    if (!restore) {
      assert.equal(errors[0].reason, 'replacement-not-drawable-after-clipping');
      assert.equal(errors[0].evidence[0].textureId != null, true);
    }
  });
}

test('partial clipped parent requires drawable descendants in its holes', () => {
  const parent = mesh('11-715-386');
  const child = mesh('12-1430-772');
  recomputeTerrainResidencyClipping([parent, child]);
  assert.equal(inspectTerrainDrawableCoverage(parent.userData.tileId, [parent, child]).covered, true);
  child.material.map = null;
  assert.equal(inspectTerrainDrawableCoverage(parent.userData.tileId, [parent, child]).covered, false);
});
