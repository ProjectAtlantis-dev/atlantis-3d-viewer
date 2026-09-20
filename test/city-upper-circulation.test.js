import test from 'node:test';
import assert from 'node:assert/strict';
import {createUpperCirculation,updateCityFans} from '../buildings/city-upper-circulation.ts';
import {createFutureCity} from '../buildings/future-city.ts';
test('eight canopy fan rotors fit their shrouds and remain clear of guards',()=>{
 const root=createUpperCirculation();assert.equal(root.userData.fans.length,8);
 for(const f of root.userData.fans){const rotor=root.getObjectByName(f.node);assert.ok(rotor);
 rotor.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){assert.ok(Math.hypot(p.getX(i),p.getZ(i))<3.5);assert.ok(p.getY(i)>-.5&&p.getY(i)<.2);}});
 assert.ok(f.position[1]>100);const before=rotor.rotation.y;updateCityFans(root,.1,true);assert.notEqual(rotor.rotation.y,before);const stop=rotor.rotation.y;updateCityFans(root,.1,false);assert.equal(rotor.rotation.y,stop);
 }assert.equal(root.animations[0].tracks.length,8);
});
test('composed district preserves two uniquely bound fan animation clips',()=>{
 const root=createFutureCity('future-city-district');assert.equal(root.animations.length,2);
 const names=root.animations.flatMap(c=>c.tracks.map(t=>t.name));assert.equal(new Set(names).size,16);
 for(const track of names)assert.ok(root.getObjectByName(track.replace('.quaternion','')));
});
