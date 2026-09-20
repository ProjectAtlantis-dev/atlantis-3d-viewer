import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {COMMUNICATIONS_IDS,createCommunicationsModel} from '../communications/models.ts';
import {motionReview} from '../defense/equipment-motion-review.js';
test('14 independent communications assets have finite geometry and explicit motion policies',()=>{
 assert.equal(COMMUNICATIONS_IDS.length,14);const signatures=new Set();
 for(const id of COMMUNICATIONS_IDS){const root=createCommunicationsModel(id);let vertices=0;
 root.traverse(o=>{if(o.isMesh){vertices+=o.geometry.attributes.position.count;for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v),id);}});
 const box=new THREE.Box3().setFromObject(root);assert.ok(box.min.y>=-1e-5,`${id}: below ground ${box.min.y}`);assert.ok(vertices>100,id);
 signatures.add(`${vertices}:${box.getSize(new THREE.Vector3()).toArray()}`);assert.equal(root.userData.simulationReady,false);
 const policy=motionReview(id);assert.equal(policy.autoDemo,false);if(policy.manualPitch){assert.ok(root.getObjectByName(root.userData.elevationNode));assert.ok(root.getObjectByName(root.userData.articulation));}
 }assert.equal(signatures.size,14);
});
test('unknown communications asset fails explicitly',()=>assert.throws(()=>createCommunicationsModel('missing'),/Unknown/));
test('observatory has a forward optical slit and a closed rear hemisphere',()=>{
 const root=createCommunicationsModel('network-optical-observatory'),dome=root.getObjectByName('observatory-dome');root.updateMatrixWorld(true);
 for(const yaw of [0,.7,Math.PI]){dome.rotation.y=yaw;root.updateMatrixWorld(true);
  const origin=new THREE.Vector3(0,2.8,0),front=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
  assert.equal(new THREE.Raycaster(origin,front).intersectObject(dome,true).length,0);
  assert.ok(new THREE.Raycaster(origin,front.clone().negate()).intersectObject(dome,true).length>0);
 }
});
test('dish mounts include connected load frames',()=>{
 const tracking=createCommunicationsModel('network-tracking-dish');
 const frame=tracking.getObjectByName('elevation-load-frame'),rear=tracking.getObjectByName('reflector-back-frame');
 for(const pitch of [0,-.35,-Math.PI/4]){tracking.getObjectByName('network-elevation').rotation.x=pitch;tracking.updateMatrixWorld(true);
 assert.ok(new THREE.Box3().setFromObject(frame).intersectsBox(new THREE.Box3().setFromObject(rear)));}
 const fixed=createCommunicationsModel('network-microwave-backhaul');fixed.updateMatrixWorld(true);
 assert.ok(new THREE.Box3().setFromObject(fixed.getObjectByName('fixed-dish-pole-bracket')).intersectsBox(new THREE.Box3().setFromObject(fixed.getObjectByName('reflector-back-frame'))));
});
