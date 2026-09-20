import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFinnishTracked,updateFinnishTracked,FINNISH_TRACKED_IDS,trackPoint,snowplowFaceZ} from '../vehicles/finnish-tracked.ts';
import {bakeTrackedReviewClip} from '../vehicles/tracked-export.ts';
test('snowplow scoop opens toward carrier forward +Z, not back toward the cab',()=>{
 assert.ok(snowplowFaceZ(-.48)>snowplowFaceZ(0));
 assert.ok(snowplowFaceZ(.48)>snowplowFaceZ(0));
 const root=createFinnishTracked('support-sisu-gtt-plow');
 const blade=root.getObjectByName('snowplow-angle');root.updateMatrixWorld(true);
 const direction=new THREE.Vector3(0,0,1).transformDirection(blade.matrixWorld);
 assert.ok(direction.z>.99);
});
test('distinct Finnish carrier rigs have finite geometry and the correct track assembly count',()=>{
 for(const id of FINNISH_TRACKED_IDS){const root=createFinnishTracked(id),belts=[];root.traverse(o=>{if(o.userData.track)belts.push(o);if(o.isMesh)for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));});
  assert.equal(belts.length,root.userData.family==='patria-trackx'?2:4);assert.equal(root.userData.simulationReady,false);
  for(const b of belts){const t=b.userData.track,p=trackPoint(0,t.a,t.r,t.cy),q=trackPoint(t.perimeter,t.a,t.r,t.cy);assert.ok(Math.abs(p.y-q.y)<1e-8);assert.ok(Math.abs(p.z-q.z)<1e-8);}
 }
});
test('stopped tracks stay still; reversing reverses belt travel; rear articulation is independent',()=>{
 const root=createFinnishTracked('support-sisu-gtt'),belt=root.getObjectByName('gtt-front-left');
 updateFinnishTracked(root,1,0,0,0,0);assert.equal(belt.userData.track.distance,0);
 updateFinnishTracked(root,1,1,1,0,0);assert.equal(belt.userData.track.distance,1);assert.equal(root.getObjectByName('gtt-articulation').rotation.y,Math.PI/12);
 updateFinnishTracked(root,1,-1,0,0,0);assert.equal(belt.userData.track.distance,0);
});
test('hydraulic endpoints remain attached throughout the supported plow range',()=>{
 for(const id of FINNISH_TRACKED_IDS.filter(id=>id.endsWith('-plow'))){
 const root=createFinnishTracked(id);
 for(const lift of [0,.5,1])for(const angle of [-1,0,1]){
  updateFinnishTracked(root,0,0,0,lift,angle);root.updateMatrixWorld(true);
  for(const s of root.userData.hydraulics){
   const target=root.getObjectByName(s.b.node).localToWorld(new THREE.Vector3(...s.b.point)),rod=root.getObjectByName(`${s.name}-rod`);
   assert.ok(rod.localToWorld(new THREE.Vector3(0,.5,0)).distanceTo(target)<1e-7,s.name);
  }
  const blade=new THREE.Box3().setFromObject(root.getObjectByName('snowplow-angle'));assert.ok(blade.min.y>-.02,'blade must not pass through the ground');assert.ok(blade.min.z>(root.userData.articulated?4.45:3.65),'blade must remain ahead of the cab');
 }
 }
});
test('both families expose five distinct roles and recovery payout stays connected when articulated',()=>{
 assert.equal(FINNISH_TRACKED_IDS.length,10);
 for(const family of ['sisu-gtt','patria-trackx']){
  const rigs=FINNISH_TRACKED_IDS.filter(id=>id.includes(family)).map(createFinnishTracked);
  assert.deepEqual(new Set(rigs.map(r=>r.userData.role)),new Set(['civilian','military','logistics','plow','recovery']));
  const root=rigs.find(r=>r.userData.recovery);
  for(const payout of [0,.5,1])for(const steering of [-1,0,1]){
   updateFinnishTracked(root,0,0,steering,0,0,payout);root.updateMatrixWorld(true);
   const cable=root.getObjectByName('recovery-cable'),hook=root.getObjectByName('recovery-hook');
   const end=cable.localToWorld(new THREE.Vector3(0,-.5,0));
   assert.ok(end.distanceTo(hook.getWorldPosition(new THREE.Vector3()))<1e-7);
  }
  bakeTrackedReviewClip(root);
  const names=root.animations[0].tracks.map(t=>t.name);
  assert.ok(names.includes('recovery-hook.position'));assert.ok(names.includes('recovery-winch-drum.quaternion'));
 }
});
test('export clip contains track, steering and hydraulic channels with neutral default pose',()=>{
 const root=createFinnishTracked('support-sisu-gtt-plow');bakeTrackedReviewClip(root);const names=root.animations[0].tracks.map(t=>t.name);
 assert.ok(names.some(n=>n.includes('shoe-')));assert.ok(names.includes('gtt-articulation.quaternion'));assert.ok(names.includes('snowplow-lift.quaternion'));assert.ok(names.some(n=>n.includes('barrel.scale')));
 assert.ok(Math.abs(root.getObjectByName('snowplow-lift').rotation.x)<1e-12);
});
