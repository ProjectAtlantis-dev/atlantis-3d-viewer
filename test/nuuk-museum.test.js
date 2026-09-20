import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createNuukMuseumModel } from '../buildings/nuuk-museum.ts';

test('museum dormers cut through the roof and retain outward-facing roof surfaces',()=>{
  const model=createNuukMuseumModel();
  let triangles=0;
  model.traverse(n=>{
    if(!n.isMesh)return;
    const p=n.geometry.attributes.position;
    for(const v of p.array)assert.ok(Number.isFinite(v));
    triangles+=n.geometry.index.count/3;
    if(n.name==='roof'){
      const normal=n.geometry.attributes.normal;
      for(let i=0;i<normal.count;i++)assert.ok(normal.getY(i)>0,'roof winding must face upward');
    }
  });
  assert.ok(triangles<60000);
  // Ray through a lower dormer pane must reach glass, not the original roof.
  const ray=new THREE.Raycaster(new THREE.Vector3(-13.2,6.4,5),new THREE.Vector3(0,0,-1));
  assert.equal(ray.intersectObject(model,true)[0].object.name,'glass');
  // A vertical ray inside the dormer volume should not encounter the old sloped roof.
  const inner=new THREE.Raycaster(new THREE.Vector3(-13.2,6.9,3),new THREE.Vector3(0,-1,0),0,.8);
  assert.equal(inner.intersectObject(model,true).filter(h=>h.object.name==='roof').length,0);
  assert.equal(model.getObjectByName('roofSeam').castShadow,false);
});
