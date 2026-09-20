import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCityAirlock,AIRLOCK_IDS} from '../buildings/city-airlocks.ts';
import {commandAirlock,updateAirlock,airlockDemoPose,applyAirlockPose} from '../buildings/airlock-animation.js';
for(const id of AIRLOCK_IDS)test(`${id}: interlocked animation and export tracks`,()=>{
 const root=createCityAirlock(id),s=root.userData.airlock;
 commandAirlock(root,'outer');assert.throws(()=>commandAirlock(root,'inner'),/Close/);
 for(let i=0;i<25;i++)updateAirlock(root,.1);assert.equal(s.pose.outer,1);
 commandAirlock(root,'close');assert.throws(()=>commandAirlock(root,'inner'),/Close/);
 for(let i=0;i<25;i++)updateAirlock(root,.1);assert.equal(s.pose.outer,0);
 if(s.decon){commandAirlock(root,'process');updateAirlock(root,.1);assert.equal(s.pose.processing,true);assert.throws(()=>commandAirlock(root,'inner'),/cycle active/);for(let i=0;i<35;i++)updateAirlock(root,.1);}
 commandAirlock(root,'inner');for(let i=0;i<25;i++)updateAirlock(root,.1);assert.equal(s.pose.inner,1);
 assert.throws(()=>applyAirlockPose(root,{outer:1,inner:1,processing:false}),/interlock/);
 for(let t=0;t<40;t+=.03){const p=airlockDemoPose(t,s.decon);assert.ok(!(p.outer>0&&p.inner>0));if(p.processing)assert.equal(p.outer+p.inner,0);}
 const clip=root.animations[0],mixer=new THREE.AnimationMixer(root);mixer.clipAction(clip).play();
 for(let t=0;t<20;t+=.1){mixer.setTime(t);const a=root.getObjectByName('outer-leaf-1').position.x-s.opening/4,b=root.getObjectByName('inner-leaf-1').position.x-s.opening/4;assert.ok(!(a>1e-5&&b>1e-5));}
 assert.equal(clip.tracks.length,s.decon?5:4);
});
