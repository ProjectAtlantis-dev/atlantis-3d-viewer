import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class ProgressEvent {
  constructor(type, init = {}) {
    this.type = type;
    Object.assign(this, init);
  }
};
globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });

async function loadBuildingAsset(filename) {
  const path = new URL(`../public/models/buildings/${filename}`, import.meta.url);
  const bytes = fs.readFileSync(path);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, '', resolve, reject));
}

test('childcare GLB preserves the runtime and semantic-material contract', async () => {
  const gltf = await loadBuildingAsset('greenland_childcare.glb');
  const root = gltf.scene.getObjectByName('Greenland_Childcare');
  assert.ok(root, 'authored building root is missing');

  let meshCount = 0;
  let triangles = 0;
  const materialNames = new Set();
  gltf.scene.traverse(object => {
    if (!object.isMesh) return;
    meshCount += 1;
    triangles += Math.floor((
      object.geometry.index?.count ?? object.geometry.attributes.position?.count ?? 0
    ) / 3);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material) materialNames.add(material.name);
    }
  });

  assert.ok(meshCount <= 20, `childcare asset has too many draw meshes: ${meshCount}`);
  assert.ok(triangles >= 5_000, `childcare asset lost its authored detail: ${triangles}`);
  assert.ok(triangles <= 12_000, `childcare asset exceeds close-range budget: ${triangles}`);
  assert.ok(materialNames.has('Building_Wall_Primary'));
  assert.ok(materialNames.has('Building_Wall_Secondary'));
  assert.ok(materialNames.has('Building_Trim'));
});
