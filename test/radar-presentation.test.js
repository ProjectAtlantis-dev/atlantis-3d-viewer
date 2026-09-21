import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createLayeredDefenseRuntime} from '../defense/layered-defense-runtime.js';
test('remote radar animation follows server readiness and freezes when its sensor goes offline',async()=>{
 const runtime=createLayeredDefenseRuntime({terrainRoot:new THREE.Group(),camera:new THREE.PerspectiveCamera(),renderer:{domElement:{style:{removeProperty(){}},addEventListener(){},removeEventListener(){}}},loader:{load(_url,_ok,_progress,fail){fail(new Error('test model not loaded'));}},config:{authority:{mode:'remote'},hud:{enabled:false},build:{enabled:false},scenario:{loop:false,spawns:[]}}});
 await runtime.init();
 const snapshot={protocol:'atlantis-simulation-v1',gameId:'test',tick:1,timeSeconds:1,targets:[],engagements:[],statistics:{},sites:[{id:'site',position:{x:0,y:0,z:0},readiness:'deployed',layers:[]}],defenseSensors:[{id:'radar',siteId:'site',operational:false,status:'maintenance'}]};
 runtime.applyAuthoritativeSnapshot(snapshot);runtime.frameUpdate({dt:1});
 const dish=runtime.group.getObjectByName('radar-azimuth');assert.ok(dish);assert.equal(dish.rotation.y,0);
 snapshot.defenseSensors[0].operational=true;snapshot.timeSeconds=2;runtime.applyAuthoritativeSnapshot(snapshot);runtime.frameUpdate({dt:1});assert.ok(dish.rotation.y>=1.4);
 const angle=dish.rotation.y;snapshot.defenseSensors[0].operational=false;snapshot.timeSeconds=3;runtime.applyAuthoritativeSnapshot(snapshot);runtime.frameUpdate({dt:1});assert.equal(dish.rotation.y,angle);runtime.dispose();
});
