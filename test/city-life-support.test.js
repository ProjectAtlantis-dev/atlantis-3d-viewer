import test from 'node:test';
import assert from 'node:assert/strict';
import {createFutureCity} from '../buildings/future-city.ts';
import {LIFE_SUPPORT_IDS} from '../buildings/city-life-support.ts';
import {updateServiceDoor} from '../buildings/service-door-animation.ts';
import {serviceLayout} from '../buildings/city-service-layout.ts';
test('distinct process inventories have inspectable shells and independent animated entries',()=>{
 const inventories=[];
 for(const id of LIFE_SUPPORT_IDS){
  const root=createFutureCity(id),locks=[];root.traverse(o=>{if(o.userData.airlock)locks.push(o);});
  assert.ok(root.getObjectByName('utility-envelope'));assert.equal(locks.length,1);assert.ok(root.animations.length>0);
  assert.equal(root.userData.engineeringValidated,false);assert.equal(root.userData.simulationReady,false);
  assert.ok(root.userData.equipment.length>=5);inventories.push(root.userData.equipment.join(','));
  root.traverse(o=>{if(o.isMesh)for(const n of o.geometry.attributes.position.array)assert.ok(Number.isFinite(n));});
 }
 assert.equal(new Set(inventories).size,7);
});
test('freight doors move on independent hinges and stop at their endpoints',()=>{
 const root=createFutureCity('future-city-clinic'),state=root.userData.serviceDoor;
 state.target=1;updateServiceDoor(root,100);assert.equal(state.pose,1);
 for(const node of state.nodes)assert.equal(root.getObjectByName(node.name).rotation.y,node.open);
 state.target=0;updateServiceDoor(root,1);assert.equal(state.pose,.5);updateServiceDoor(root,100);assert.equal(state.pose,0);
});
test('every terrain service entrance is connected to a level access network',()=>{
 for(const kind of ['ridge','cliff','coastal']){
  const layout=serviceLayout(kind);assert.equal(layout.sites.length,7);
  for(const entry of layout.entries)assert.ok(layout.links.some(l=>JSON.stringify(l.a)===JSON.stringify(entry)));
  for(const {a,b} of layout.links){assert.equal(a[1],b[1]);assert.ok(a[0]===b[0]||a[2]===b[2],'axis-aligned junctions');}
  const seen=new Set([layout.links[0].a.join(',')]);
  for(let i=0;i<layout.links.length;i++)for(const {a,b} of layout.links){if(seen.has(a.join(',')))seen.add(b.join(','));if(seen.has(b.join(',')))seen.add(a.join(','));}
  for(const entry of layout.entries)assert.ok(seen.has(entry.join(',')));
 }
});
test('integrated demonstrator includes every service hall without changing its identity',()=>{
 const root=createFutureCity('future-city-demo');
 for(const id of LIFE_SUPPORT_IDS)assert.ok(root.getObjectByName(id));
 assert.ok(root.userData.inspectionViews.utilities);
});
