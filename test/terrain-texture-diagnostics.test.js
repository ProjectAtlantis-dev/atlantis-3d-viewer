import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Mesh, MeshBasicMaterial, Texture } from 'three';
import { createTerrainTextureDiagnostics } from '../terrain-texture-diagnostics.js';

test('disposal records resident references and does not repeat warnings each frame', () => {
  const terrainRoot = new Group();
  const texture = new Texture();
  const mesh = new Mesh(undefined, new MeshBasicMaterial({ map: texture }));
  mesh.userData.tileId = '11-715-386';
  terrainRoot.add(mesh);
  const reports = [];
  const diagnostic = createTerrainTextureDiagnostics({ terrainRoot, report: (...args) => reports.push(args) });
  diagnostic.audit();
  texture.dispose();
  diagnostic.audit();
  diagnostic.audit();
  assert.equal(reports.length, 1);
  assert.equal(reports[0][0], 'warn');
  assert.equal(reports[0][2].residents[0].tileId, '11-715-386');
  assert.match(reports[0][2].stack, /Texture disposal/);
});

test('dormant disposal is info but subsequent binding warns once', () => {
  const terrainRoot = new Group();
  const texture = new Texture();
  const reports = [];
  const diagnostic = createTerrainTextureDiagnostics({ terrainRoot, report: (...args) => reports.push(args) });
  diagnostic.observe(texture);
  texture.dispose();
  assert.equal(reports[0][0], 'info');
  const mesh = new Mesh(undefined, new MeshBasicMaterial({ map: texture }));
  mesh.userData.tileId = '11-715-386';
  terrainRoot.add(mesh);
  diagnostic.audit();
  diagnostic.audit();
  assert.equal(reports.length, 2);
  assert.equal(reports[1][1], 'terrain.texture.bound-after-dispose');
  assert.equal(reports[1][2].textureId, texture.uuid);
});
