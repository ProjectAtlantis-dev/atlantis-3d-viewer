import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createNuukChurchModel } from '../buildings/nuuk-church.ts';

test('church exterior has finite exportable geometry and outward roof faces',()=>{
  const model=createNuukChurchModel();
  const bounds=new THREE.Box3().setFromObject(model);
  assert.ok(bounds.min.y>=-1e-6,'model must sit above its ground plane (float32 tolerance)');
  let triangles=0;
  model.traverse(node=>{
    if(!node.isMesh)return;
    for(const value of node.geometry.attributes.position.array)assert.ok(Number.isFinite(value));
    triangles+=node.geometry.index.count/3;
    if(['slate','slateLight','slateDark'].includes(node.name)){
      const normals=node.geometry.attributes.normal;
      for(let i=0;i<normals.count;i++)assert.ok(normals.getY(i)>0,'roof must be visible from above');
    }
  });
  assert.ok(triangles<50000,'authored exterior should remain usable in the real-time review');
  assert.match(model.userData.provenance,/not the surveyed wall mesh/);
});
