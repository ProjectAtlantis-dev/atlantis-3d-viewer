import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCatalogEnvelope} from '../buildings/catalog-envelope.ts';
import {INDUSTRIAL_IDS,createIndustrialModel} from '../buildings/industrial-buildings.ts';
test('catalog envelope window has glass, then room depth, not solid exterior wall',()=>{
  const model=createCatalogEnvelope({x:0,z:0,w:12,d:8,h:6,levels:2},'#998877',0);
  model.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(-3.7,5.09,-6),new THREE.Vector3(0,0,1),0,3.5);
  const hits=ray.intersectObject(model,true);assert.ok(hits.length>0);
  assert.equal(hits[0].object.name,'glass');assert.ok(!hits.some(h=>h.object.name==='cladding'));
});
test('all six industrial types retain distinct IDs, feature tags and finite geometry',()=>{
  const features=new Set();
  for(const id of INDUSTRIAL_IDS){const root=createIndustrialModel(id);assert.equal(root.userData.catalogModelId,id);features.add(root.userData.feature);root.traverse(o=>{if(o.isMesh)for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));});}
  assert.equal(features.size,6);
});
test('overlapping coplanar facades have one owner, not two flashing surfaces',()=>{
  const volumes=[{x:0,z:0,w:12,d:8,h:6,levels:2},{x:4,z:4,w:4,d:8,h:6,levels:2}];
  const first=createCatalogEnvelope(volumes[0],'#aa8866',0,volumes);
  const second=createCatalogEnvelope(volumes[1],'#6688aa',1,volumes);
  const ray=new THREE.Raycaster(new THREE.Vector3(8,3.4,2),new THREE.Vector3(-1,0,0),0,2.5);
  first.updateMatrixWorld(true);second.updateMatrixWorld(true);
  assert.ok(ray.intersectObject(first,true).length>0);
  assert.equal(ray.intersectObject(second,true).length,0);
});
