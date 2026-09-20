import test from 'node:test';
import assert from 'node:assert/strict';
import {createVerticalFarm} from '../buildings/city-terrain-variants.ts';
import {createSpecificTerrainSettlement as createTerrainSettlement,CITY_LAYOUTS} from '../buildings/city-specific-layouts.ts';
test('terrain variants contain connected smaller habitats and disclose their terrain assumptions',()=>{
 for(const kind of ['ridge','cliff','coastal']){
  const root=createTerrainSettlement(kind),canopies=[],links=[],locks=[];
  root.traverse(o=>{if(o.userData.canopy)canopies.push(o);if(o.userData.module?.type==='enclosed-connector')links.push(o);if(o.userData.airlock)locks.push(o);});
  assert.equal(canopies.length,CITY_LAYOUTS[kind].enclosures);assert.equal(locks.length,canopies.length+7);
  assert.equal(root.userData.engineeringValidated,false);assert.match(root.userData.terrainSource,/not surveyed/);
  assert.ok(root.getObjectByName(`illustrative-${kind}-terrain`));
  for(const c of root.userData.connections)assert.equal(c.a[1],c.b[1],'corridors must not disguise vertical level changes');
  if(kind==='ridge'){assert.equal(canopies.length,1);assert.ok(canopies[0].userData.halfLength/canopies[0].userData.halfWidth>4);}
  if(kind==='cliff'){assert.deepEqual(root.userData.levels,[20,44,68]);let cores=0;root.traverse(o=>{if(o.userData.verticalCirculation)cores++;});assert.equal(cores,5);}
  if(kind==='coastal'){assert.equal(new Set(root.userData.footprints.map(p=>p.z)).size,3);assert.ok(root.getObjectByName('coastal-water'));}
  root.traverse(o=>{if(o.isMesh)for(const n of o.geometry.attributes.position.array)assert.ok(Number.isFinite(n));});
 }
});
test('cultivation gallery has three levels, six bays and actual access flights',()=>{
 const root=createVerticalFarm(),flights=[];root.traverse(o=>{if(o.userData.stair)flights.push(o.userData.stair);});
 assert.equal(root.userData.levels,3);assert.equal(root.userData.growingBays,6);assert.equal(flights.length,4);
 for(const f of flights){assert.ok(f.rise<=.175);assert.ok(f.tread>.3);}
});
