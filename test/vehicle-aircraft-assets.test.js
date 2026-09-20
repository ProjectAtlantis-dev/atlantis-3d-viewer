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

async function loadAircraftAsset(filename) {
  const path = new URL(`../public/models/${filename}`, import.meta.url);
  const bytes = fs.readFileSync(path);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const gltf = await new Promise((resolve, reject) => {
    new GLTFLoader().parse(buffer, '', resolve, reject);
  });
  let triangles = 0;
  let mappedMaterials = 0;
  const materials = new Set();
  gltf.scene.traverse(object => {
    if (!object.isMesh) return;
    const indexCount = object.geometry.index?.count
      ?? object.geometry.attributes.position?.count
      ?? 0;
    triangles += Math.floor(indexCount / 3);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material == null || materials.has(material)) continue;
      materials.add(material);
      if (material.map || material.normalMap || material.roughnessMap || material.metalnessMap) {
        mappedMaterials += 1;
      }
    }
  });
  return { scene: gltf.scene, triangles, mappedMaterials };
}

test('aircraft assets retain required nodes, textures, and geometry budgets', async () => {
  const [v22, rq180, hornet] = await Promise.all([
    loadAircraftAsset('v22_osprey_rotors.glb'),
    loadAircraftAsset('rq180.glb'),
    loadAircraftAsset('black_hornet.glb'),
  ]);

  assert.ok(v22.scene.getObjectByName('V22_Rotor_Left'));
  assert.ok(v22.scene.getObjectByName('V22_Rotor_Right'));
  assert.ok(v22.mappedMaterials > 0, 'V-22 retains its embedded cockpit maps');
  assert.ok(rq180.scene.getObjectByName('RQ180_Body'));
  assert.ok(rq180.triangles < 10_000, `RQ-180 is unexpectedly heavy: ${rq180.triangles}`);
  assert.ok(hornet.scene.getObjectByName('BlackHornet_MainRotor'));
  assert.ok(hornet.scene.getObjectByName('BlackHornet_TailRotor'));
  assert.ok(hornet.mappedMaterials > 0, 'Black Hornet retains embedded material maps');
  assert.ok(hornet.triangles < 120_000, `Black Hornet is unexpectedly heavy: ${hornet.triangles}`);
});
