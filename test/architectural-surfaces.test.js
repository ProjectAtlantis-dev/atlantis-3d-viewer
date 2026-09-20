import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { surfaceUVs,roofSurfaceUVs } from '../buildings/architectural-surfaces.js';

test('metric facade UVs preserve repeat scale across adjacent parts',()=>{
  const a=new THREE.BoxGeometry(1,2,.1),b=a.clone().translate(1,0,0);
  surfaceUVs(a,2);surfaceUVs(b,2);
  for(let i=0;i<a.attributes.position.count;i++){
    if(Math.abs(a.attributes.normal.getZ(i))<.9)continue;
    assert.ok(Math.abs((b.attributes.uv.getX(i)-a.attributes.uv.getX(i))-.5)<1e-6);
  }
});

test('roof textures run along the slope on both ridge orientations',()=>{
  for(const axis of ['x','z']){
    const p=axis==='x'?[0,2,0,2,0,0]:[0,2,0,0,0,2];
    const n=axis==='x'?[.707,.707,0,.707,.707,0]:[0,.707,.707,0,.707,.707];
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
    roofSurfaceUVs(g);
    assert.equal(g.attributes.uv.getX(0),g.attributes.uv.getX(1),'seams should follow constant U down slope');
    assert.notEqual(g.attributes.uv.getY(0),g.attributes.uv.getY(1));
  }
});
test('rotated roof pieces project identically to baked geometry',()=>{
  const original=new THREE.BoxGeometry(7,.15,10),baked=original.clone();
  const matrix=new THREE.Matrix4().makeRotationZ(-.4);matrix.setPosition(3,5,1);
  baked.applyMatrix4(matrix);
  roofSurfaceUVs(original,3.2,matrix);roofSurfaceUVs(baked,3.2);
  const a=original.attributes.uv.array,b=baked.attributes.uv.array;
  for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i]-b[i])<1e-5);
});
