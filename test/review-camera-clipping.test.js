import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewCameraClipping } from '../buildings/review-camera-clipping.js';

test('review camera encloses small and large models throughout an orbit and approach',()=>{
  for(const radius of [1,8,30,150])for(const distance of [0,.01,radius*.5,radius,2*radius,10*radius]){
    const clip=reviewCameraClipping(distance,radius);
    assert.ok(clip.near>0&&clip.far>clip.near);
    if(distance>radius+.005)assert.ok(clip.near<distance-radius,'closest model point must not be clipped');
    assert.ok(clip.far>distance+radius,'furthest model point must not be clipped');
  }
});

test('overview depth precision distinguishes centimetric roof details',()=>{
  const {near,far}=reviewCameraClipping(100,30);
  // Perspective depth-buffer derivative for a 24-bit depth buffer at z=100m.
  const depthStep=100**2*(far-near)/(far*near*(2**24-1));
  assert.ok(depthStep<.001,`depth precision ${depthStep}m should be better than 1mm`);
});

test('invalid bounds are rejected rather than silently changing navigation',()=>{
  for(const args of [[NaN,1],[1,0],[-1,2],[1,Infinity]])assert.throws(()=>reviewCameraClipping(...args),RangeError);
});
