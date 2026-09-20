import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFutureCity} from '../buildings/future-city.ts';
import {FUTURE_CITY_IDS} from '../buildings/future-city-catalog.js';
test('future city modules are finite, independent and explicitly conceptual',()=>{
 for(const id of FUTURE_CITY_IDS){const root=createFutureCity(id);assert.equal(root.userData.simulationReady,false);let meshes=0;
 root.traverse(o=>{if(o.isMesh){meshes++;for(const x of o.geometry.attributes.position.array)assert.ok(Number.isFinite(x),id);}});assert.ok(meshes>0);}
});
test('dome and connector expose compatible sockets; district joins opposing portals',()=>{
 const dome=createFutureCity('future-city-dome'),tunnel=createFutureCity('future-city-tunnel');
 assert.equal(dome.userData.connectors.length,4);assert.equal(tunnel.userData.connectors.length,2);
 assert.equal(dome.userData.connectors[0].type,tunnel.userData.connectors[0].type);
 const district=createFutureCity('future-city-district');const domes=district.children.filter(o=>o.name==='city-dome');assert.equal(domes.length,2);
 const passage=district.children.find(o=>o.name==='city-tunnel');assert.ok(passage);assert.equal(passage.position.z,325);
 // 2 m overlap into each 250 m dome boundary avoids a floating connector.
 assert.equal(passage.position.z-77,248);assert.equal(passage.position.z+77,402);
});
