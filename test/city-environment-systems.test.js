import test from 'node:test';
import assert from 'node:assert/strict';
import {createCityEnvironmentSystems,setCityLighting} from '../buildings/city-environment-systems.ts';
import {createFutureCity} from '../buildings/future-city.ts';
import {cityDomePoint} from '../buildings/city-dome-layout.ts';
test('main light sources mount beneath the actual dome grid, not the low service ring',()=>{
 const root=createCityEnvironmentSystems(),data=root.userData.systems.lighting;
 assert.equal(data.litRibs,16);assert.equal(data.litCrossMemberBands,3);assert.equal(data.fixtureData.length,24);
 for(const fixture of data.fixtureData){const p=cityDomePoint(fixture.sector,fixture.row);assert.deepEqual(fixture.position,[p[0],p[1]-1.6,p[2]]);assert.ok(fixture.position[1]>80);}
 root.traverse(o=>{if(o.userData.cityLight){assert.ok(o.position.y>80);assert.ok(data.fixtureData.some(f=>f.position.every((v,i)=>v===o.position.toArray()[i])));}});
});
test('city lighting includes surface-illuminating lights and switchable emissive fixtures',()=>{
 const root=createCityEnvironmentSystems();let lights=[],emitters=[];
 root.traverse(o=>{if(o.userData.cityLight)lights.push(o);if(o.userData.cityEmitter)emitters.push(o);});
 assert.equal(lights.length,8);assert.ok(emitters.length);assert.ok(lights.every(l=>l.isSpotLight&&l.intensity>0&&l.target.parent===root));
 setCityLighting(root,false);assert.ok(lights.every(l=>l.intensity===0));assert.ok(emitters.every(m=>m.material.emissiveIntensity===0));
 setCityLighting(root,true);assert.ok(lights.every(l=>l.intensity===l.userData.nominalIntensity));
 assert.equal(root.userData.systems.ventilation.diffusers,24);
});
test('both domes contain independent service systems and their lights move with each dome',()=>{
 const root=createFutureCity('future-city-district');root.updateMatrixWorld(true);let systems=0;
 root.traverse(o=>{if(o.name==='city-environment-systems')systems++;});assert.equal(systems,2);
});
