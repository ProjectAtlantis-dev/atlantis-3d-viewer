import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCityAirlock,AIRLOCK_IDS} from '../buildings/city-airlocks.ts';
for(const id of AIRLOCK_IDS)test(`${id}: vents touch sidewalls and sensor brackets reach ceiling`,()=>{
 const root=createCityAirlock(id);root.updateMatrixWorld(true);let vents=0,sensors=0;
 root.traverse(o=>{const mount=o.userData.mount;if(!mount)return;const b=new THREE.Box3().setFromObject(o);
 if(mount.kind==='wall'){vents++;assert.ok(b.min.x<=mount.innerX&&b.max.x>=mount.innerX,`${o.name} must meet wall`);assert.ok(b.max.x-b.min.x<.25,'shallow vent, not a projecting cube');}
 else{ sensors++;assert.ok(b.max.y>=mount.undersideY-.001,`${o.name} must reach ceiling`);assert.ok(b.max.y<=mount.undersideY+.04);}
 });assert.ok(vents>0);assert.equal(sensors,vents);
});
