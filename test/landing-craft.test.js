import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createLandingCraft,setLandingRamp,LANDING_CRAFT} from '../vehicles/landing-craft.ts';
import {updateCoasterAnimation} from '../vehicles/coaster-animation.js';
test('ramp stays hinged and both lifting cables remain connected throughout travel',()=>{
 const root=createLandingCraft(),ramp=root.getObjectByName('bow-ramp');
 for(let f=0;f<=1.001;f+=.025){
  setLandingRamp(root,f);root.updateMatrixWorld(true);
  assert.deepEqual(ramp.position.toArray(),[0,2.6,12]);
  for(const side of [-1,1]){
   const cable=root.getObjectByName(`ramp-cable-${side}`);
   const foot=cable.localToWorld(new THREE.Vector3(0,-.5,0)),tip=cable.localToWorld(new THREE.Vector3(0,.5,0));
   assert.ok(foot.distanceTo(new THREE.Vector3(side*2.55,5.8,11.5))<1e-6);
   assert.ok(tip.distanceTo(ramp.localToWorld(new THREE.Vector3(side*2.35,4.15,0)))<1e-6);
  }
 }
 setLandingRamp(root,1);root.updateMatrixWorld(true);
 const tip=ramp.localToWorld(new THREE.Vector3(0,4.5,0));assert.ok(tip.z>16&&tip.y>0&&tip.y<2.6);
 setLandingRamp(root,8);assert.equal(ramp.rotation.x,LANDING_CRAFT.openAngle);
 assert.throws(()=>setLandingRamp(root,NaN));
 assert.equal(root.animations[0].tracks.length,7);
 updateCoasterAnimation(root,{dt:.1,throttle:1,rudder:1});assert.notEqual(root.getObjectByName('propeller-port').rotation.z,0);
});
