import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFutureCity} from '../buildings/future-city.ts';
import {createStructuralAccess,ACCESS_LEVELS} from '../buildings/city-structural-access.ts';
test('complete dome fans fit inside the actual faceted glazing at every sampled rotor pose',()=>{
 const dome=createFutureCity('future-city-dome');dome.updateMatrixWorld(true);
 const glass=dome.getObjectByName('dome-glazing'),ray=new THREE.Raycaster(),fans=[];
 dome.traverse(o=>{if(o.name.startsWith('canopy-fan-'))fans.push(o);});assert.equal(fans.length,8);
 for(const fan of fans){
  const rotor=fan.children.find(o=>o.userData.cityFan);
  for(const phase of [0,.4,.8,1.2]){
   rotor.rotation.y=phase;dome.updateMatrixWorld(true);
   // Conservative fan bounding-box corners must all have glazing above them.
   const b=new THREE.Box3().setFromObject(fan);
   for(const x of [b.min.x,b.max.x])for(const z of [b.min.z,b.max.z]){
    ray.set(new THREE.Vector3(x,b.max.y,z),new THREE.Vector3(0,1,0));const hits=ray.intersectObject(glass);
    assert.ok(hits.length&&hits[0].distance>2,'fan must have at least two metres to glazing');
   }
  }
 }
});
test('standalone dome includes ground plant, continuous access flights, and no old lift towers',()=>{
 const dome=createFutureCity('future-city-dome');
 for(const x of [-45,45]){const plant=dome.getObjectByName(`ground-climate-plant-${x}`);assert.ok(plant);assert.ok(Math.abs(new THREE.Box3().setFromObject(plant).min.y)<1e-6);}
 const access=dome.getObjectByName('dome-structural-access');assert.ok(access);
 const flights=access.userData.flights;assert.equal(flights.length,(ACCESS_LEVELS.length-1)*2);
 for(const sector of [2,78]){const run=flights.filter(f=>f.sector===sector);assert.equal(run[0].bottom,.3);assert.equal(run.at(-1).top,126.5);for(let i=1;i<run.length;i++)assert.equal(run[i].bottom,run[i-1].top);}
 assert.equal(dome.getObjectByName('lift-gallery-bridge'),undefined);
});
