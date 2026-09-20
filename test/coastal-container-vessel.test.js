import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCoastalContainerVessel,createFreightContainer,COASTER_LAYOUT} from '../vehicles/coastal-container-vessel.ts';
import {updateCoasterAnimation} from '../vehicles/coaster-animation.js';
test('four separate cargo slots are two across, on deck and mutually clear',()=>{
 const boat=createCoastalContainerVessel(),cargo=boat.getObjectByName('cargo-manifest');boat.updateMatrixWorld(true);
 assert.equal(cargo.children.length,4);assert.equal(boat.userData.iceClass.certifiedClass,null);
 const boxes=cargo.children.map(slot=>new THREE.Box3().setFromObject(slot));
 for(let i=0;i<boxes.length;i++){assert.ok(boxes[i].min.y>COASTER_LAYOUT.deckY);assert.ok(boxes[i].min.x>-3&&boxes[i].max.x<3);for(let j=i+1;j<boxes.length;j++)assert.equal(boxes[i].intersectsBox(boxes[j]),false);}
 assert.equal(new Set(cargo.children.map(o=>o.position.x)).size,2);assert.equal(new Set(cargo.children.map(o=>o.position.z)).size,2);
});
test('propellers animate separately, reverse and stop; rudders stay behind their discs throughout steering',()=>{
 const root=createCoastalContainerVessel();assert.equal(root.animations.length,2);
 const port=root.getObjectByName('propeller-port'),starboard=root.getObjectByName('propeller-starboard');
 updateCoasterAnimation(root,{dt:.1,throttle:1,rudder:1});assert.ok(port.rotation.z>0&&starboard.rotation.z<0);
 const angle=port.rotation.z;updateCoasterAnimation(root,{dt:.1,throttle:0});assert.equal(port.rotation.z,angle);
 updateCoasterAnimation(root,{dt:.1,throttle:-1});assert.ok(Math.abs(port.rotation.z)<1e-9);
 for(let steering=-1;steering<=1;steering+=.05)for(let phase=0;phase<Math.PI*2;phase+=Math.PI/8){
  updateCoasterAnimation(root,{rudder:steering});port.rotation.z=phase;starboard.rotation.z=-phase;root.updateMatrixWorld(true);
  for(const side of ['port','starboard']){
   const prop=new THREE.Box3().setFromObject(root.getObjectByName(`propeller-${side}`),true),rudder=new THREE.Box3().setFromObject(root.getObjectByName(`rudder-${side}`),true);
   assert.ok(rudder.max.z<prop.min.z-.2,side);assert.ok(prop.min.y>0,side);
   assert.ok(prop.max.y<2.1,'propeller below nominal waterline and raised aft hull');
  }
 }
});
test('cargo is independently removable and an empty boat retains all four mounting slots',()=>{
 const boat=createCoastalContainerVessel({loaded:false});const cargo=boat.getObjectByName('cargo-manifest');assert.equal(cargo.children.length,4);assert.ok(cargo.children.every(o=>o.children.length===0));
 const box=new THREE.Box3().setFromObject(createFreightContainer()),size=box.getSize(new THREE.Vector3());
 assert.ok(Math.abs(size.x-2.438)<.001);assert.ok(Math.abs(size.y-2.591)<.001);assert.ok(Math.abs(size.z-6.058)<.001);
});
