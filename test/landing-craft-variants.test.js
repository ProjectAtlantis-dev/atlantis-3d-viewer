import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createLandingVariant,LANDING_VARIANTS} from '../vehicles/landing-craft-variants.ts';
import {setLandingRamp} from '../vehicles/landing-craft.ts';
import {updateCoasterAnimation} from '../vehicles/coaster-animation.js';
for(const id of Object.keys(LANDING_VARIANTS))test(`${id}: independent size, connected ramp cables and portable animation`,()=>{
 const root=createLandingVariant(id),p=LANDING_VARIANTS[id];
 assert.deepEqual(root.scale.toArray(),[1,1,1]);assert.equal(root.animations[0].tracks.length,7);
 const box=new THREE.Box3().setFromObject(root);assert.ok(box.getSize(new THREE.Vector3()).z>=p.length);assert.ok(box.min.y>=-1e-5);
 for(let f=0;f<1.001;f+=.05){setLandingRamp(root,f);root.updateMatrixWorld(true);
  const rig=root.userData.rampAttachments;
  for(const s of [-1,1]){const cable=root.getObjectByName(`ramp-cable-${s}`),ramp=root.getObjectByName('bow-ramp');
   assert.ok(cable.localToWorld(new THREE.Vector3(0,-.5,0)).distanceTo(new THREE.Vector3(s*rig.anchorX,rig.anchorY,rig.anchorZ))<1e-6);
   assert.ok(cable.localToWorld(new THREE.Vector3(0,.5,0)).distanceTo(ramp.localToWorld(new THREE.Vector3(s*rig.eyeX,rig.eyeY,0)))<1e-6);
  }
 }
 updateCoasterAnimation(root,{dt:.1,throttle:1,rudder:.5});assert.notEqual(root.getObjectByName('propeller-port').rotation.z,0);
 root.traverse(o=>{if(o.isMesh)for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));});
});
