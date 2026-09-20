import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createQoornoqChapelModel } from '../buildings/qoornoq-chapel.ts';
import { architectureKit } from '../buildings/architecture-kit.ts';

test('geometry kit batches indexed boxes with unindexed extrusions without losing triangles',()=>{
  const k=architectureKit('mixed',{stone:['#cccccc',1,0]});
  k.box('stone',1,1,1,0,.5,0);
  const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(1,0);shape.lineTo(0,1);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:.1,bevelEnabled:false});
  const expected=12+g.attributes.position.count/3;
  k.geometry('stone',g);
  const model=k.finish();
  assert.equal(model.children.length,1);
  assert.equal(model.children[0].geometry.index.count/3,expected);
});

test('chapel exterior has outward roof geometry and renderable masonry with real window recesses',()=>{
  const model=createQoornoqChapelModel();
  const bounds=new THREE.Box3().setFromObject(model);
  assert.ok(bounds.min.y>=-1e-6);
  let triangles=0;
  model.traverse(n=>{
    if(!n.isMesh)return;
    const pos=n.geometry.attributes.position;
    for(const value of pos.array)assert.ok(Number.isFinite(value));
    triangles+=n.geometry.index.count/3;
    if(n.name==='roof'){
      const normals=n.geometry.attributes.normal;
      for(let i=0;i<normals.count;i++)assert.ok(normals.getY(i)>0);
    }
  });
  assert.ok(triangles<60000);
  // A ray through a pane (offset from its center mullion) reaches the recessed
  // glass, not an opaque wall pretending to be an opening.
  const ray=new THREE.Raycaster(new THREE.Vector3(-5,2.1,-.22),new THREE.Vector3(1,0,0));
  const hits=ray.intersectObject(model,true);
  assert.ok(hits.length>0);
  assert.equal(hits[0].object.name,'glass');
  assert.match(model.userData.provenance,/Not an identification/);
});
