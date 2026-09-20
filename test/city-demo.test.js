import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFutureCity} from '../buildings/future-city.ts';
import {createStructuralAccess,ACCESS_LEVELS} from '../buildings/city-structural-access.ts';
import {commandAirlock,updateAirlock} from '../buildings/airlock-animation.js';
test('all new residential styles have deep open patios, roof stairs and two escape-core provisions',()=>{
 for(const style of ['terrace','balcony','courtyard']){
  const root=createFutureCity(`future-housing-${style}`),cores=[];
  root.traverse(o=>{if(o.userData.stairCore)cores.push(o);});
  assert.equal(cores.length,2);assert.notEqual(cores[0].position.x,cores[1].position.x);
  assert.equal(root.userData.housing.balconies,'open-private-patios');
  assert.equal(root.getObjectByName('private-winter-gardens'),undefined);
  const patios=[];root.traverse(o=>{if(o.userData.privatePatio)patios.push(o);});
  assert.ok(patios.length>0);
  for(const p of patios){assert.equal(p.userData.openToDome,true);assert.ok(p.userData.depth>=4);if(p.userData.penthouse){assert.equal(p.userData.depth,7);assert.ok(p.getObjectByName('penthouse-roof-stair'));assert.ok(p.userData.roofAccess.rise<=.18);assert.ok(p.userData.roofAccess.tread>=.27);}}
  assert.ok(patios.some(p=>p.userData.penthouse));
  assert.ok(root.userData.housing.partitions.length>=root.userData.housing.floors);
 }
});

test('demo includes complete module inventory and independent interlocked airlocks',()=>{
 const root=createFutureCity('future-city-demo'),locks=[];
 root.traverse(o=>{if(o.userData.airlock)locks.push(o);});assert.equal(locks.length,14);
 for(const name of ['demo-aquaponics','dome-condensate-collection','dome-structural-access','climate-pavilion'])assert.ok(root.getObjectByName(name),name);
 const names=root.animations.flatMap(c=>c.tracks.map(t=>t.name));assert.equal(new Set(names).size,names.length);
 for(const n of names)assert.ok(root.getObjectByName(n.slice(0,n.lastIndexOf('.'))),n);
 commandAirlock(locks[2],'outer');for(let i=0;i<25;i++)updateAirlock(locks[2],.1,false);
 assert.equal(locks[2].userData.airlock.pose.outer,1);assert.equal(locks[0].userData.airlock.pose.outer,0);
 assert.throws(()=>commandAirlock(locks[2],'inner'),/Close/);
 for(const lock of locks.filter(o=>o.name.startsWith('demo-airlock-'))){
  const p=lock.localToWorld(new THREE.Vector3(0,0,lock.userData.airlock.length/2));assert.ok(Math.abs(Math.hypot(p.x,p.z)-248)<1e-6);
 }
 assert.equal(root.getObjectByName('dome-condensate-collection').userData.irrigationConnected,false);
});
test('settlement links meet annex airlocks and inventories do not imply rated production',()=>{
 const root=createFutureCity('future-city-demo');root.updateMatrixWorld(true);
 for(const c of root.userData.connections){
  const annex=root.getObjectByName(c.to),p=annex.localToWorld(new THREE.Vector3(...annex.userData.module.connection));
  assert.ok(p.distanceTo(new THREE.Vector3(...c.ends[1]))<1e-6,c.to);
  const link=root.getObjectByName(c.via),ends=link.userData.module.ports.map(port=>link.localToWorld(new THREE.Vector3(...port.position)));
  for(const end of c.ends)assert.ok(ends.some(e=>e.distanceTo(new THREE.Vector3(...end))<1e-6));
 }
 const homes=[],stores=[];root.traverse(o=>{if(o.userData.housing)homes.push(o);if(o.userData.thermalStorage)stores.push(o);});
 assert.equal(homes.length,12);assert.equal(stores.length,4);assert.equal(new Set(homes.map(o=>o.userData.housing.style)).size,3);
 assert.equal(root.getObjectByName('demo-aquaponics').userData.aquaponics.populationFed,null);
 const food=root.getObjectByName('demo-aquaponics').userData.aquaponics;
 assert.equal(food.growBedCount,40);
 for(const bed of food.beds)for(const x of food.columnXs)assert.ok(Math.abs(bed.x-x)>bed.width/2+.1,'columns must not run through growing beds');
 assert.equal(root.getObjectByName('smr-energy-campus').userData.energy.capacityMW,null);
});
test('access floors provide headroom and proper stair proportions, without giant ladders',()=>{
 const root=createStructuralAccess();
 for(let i=1;i<ACCESS_LEVELS.length;i++)assert.ok(ACCESS_LEVELS[i]-ACCESS_LEVELS[i-1]>2.8);
 for(const f of root.userData.flights){assert.equal(f.kind,'switchback-stair');assert.ok(f.riser<=.18);assert.ok(f.tread>=.28);}
});
test('service-core tops remain inside faceted dome envelope',()=>{
 const root=createFutureCity('future-city-demo');root.updateMatrixWorld(true);
 const glass=root.getObjectByName('dome-glazing'),ray=new THREE.Raycaster();
 root.traverse(o=>{if(!o.userData.serviceCore)return;
  for(const x of [-2.3,6.9])for(const z of [-3.2,3.2]){
   const p=o.localToWorld(new THREE.Vector3(x,128.2,z));ray.set(p,new THREE.Vector3(0,1,0));assert.ok(ray.intersectObject(glass).length,'service core must not pass through shell');
  }
 });
});
