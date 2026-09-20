import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSnowcat} from '../vehicles/snowcat.ts';
import {SNOWCAT_IDS} from '../vehicles/snowcat-catalog.js';
import {updateFinnishTracked} from '../vehicles/finnish-tracked.ts';
import {bakeTrackedReviewClip} from '../vehicles/tracked-export.ts';
test('five snowcat bodies share working wide tracks, not Finnish hulls',()=>{
 for(const id of SNOWCAT_IDS){
  const root=createSnowcat(id),belts=[];root.traverse(o=>{if(o.userData.track)belts.push(o);});
  assert.equal(belts.length,2);assert.equal(root.userData.family,'snowcat');assert.equal(root.userData.articulated,false);
  assert.ok(new THREE.Box3().setFromObject(root).min.y>=0);
  updateFinnishTracked(root,1,1,.5,0,0);
  assert.notEqual(belts[0].userData.track.distance,belts[1].userData.track.distance);
  if(root.userData.plow)for(const lift of [0,.5,1])for(const angle of [-1,0,1]){
   updateFinnishTracked(root,0,0,0,lift,angle);root.updateMatrixWorld(true);
   const box=new THREE.Box3().setFromObject(root.getObjectByName('snowplow-angle'));
   assert.ok(box.min.y>=0);assert.ok(box.min.z>2.9);
  }
  bakeTrackedReviewClip(root);assert.ok(root.animations[0].tracks.length>0);
 }
});
