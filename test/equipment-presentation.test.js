import test from 'node:test';import assert from 'node:assert/strict';
import {INFRASTRUCTURE_MODEL_IDS,createRegisteredInfrastructure} from '../infrastructure-registry.ts';
import {applyEquipmentState} from '../equipment-presentation.js';
import catalog from '../asset-controls.json' with {type:'json'};
const stateFor=id=>({version:1,mechanisms:Object.fromEntries(catalog.models[id].mechanisms.map(m=>[m.id,{revision:0,phase:1,targets:Object.fromEntries(Object.entries(m.fields).map(([k,s])=>[k,s.default])),actual:Object.fromEntries(Object.entries(m.fields).map(([k,s])=>[k,Number(s.default)]))}]))});
test('every authored model has a matching control contract and renders authoritative poses',()=>{
 assert.deepEqual(new Set(Object.keys(catalog.models)),new Set(INFRASTRUCTURE_MODEL_IDS));
 for(const id of INFRASTRUCTURE_MODEL_IDS){
  const root=createRegisteredInfrastructure(id);applyEquipmentState(root,stateFor(id));
  root.traverse(o=>{assert.ok(o.position.toArray().every(Number.isFinite),id);assert.ok(o.quaternion.toArray().every(Number.isFinite),id);o.geometry?.dispose();for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])m.dispose();});
 }
});
test('tower lights and plow geometry follow server state rather than a local clock',()=>{
 const tower=createRegisteredInfrastructure('radio-lattice-tower'),state=stateFor('radio-lattice-tower');state.mechanisms.lights.actual.enabled=0;applyEquipmentState(tower,state);
 let lights=0;tower.traverse(o=>{if(o.isLight){lights++;assert.equal(o.intensity,0);}});assert.ok(lights>0);
 const plow=createRegisteredInfrastructure('support-patria-trackx-plow'),s=stateFor('support-patria-trackx-plow');s.mechanisms.plow.actual.lift_deg=18;s.mechanisms.plow.actual.angle_deg=20;applyEquipmentState(plow,s);
 assert.ok(Math.abs(plow.getObjectByName('snowplow-lift').rotation.x+Math.PI/10)<1e-9);
 assert.ok(Math.abs(plow.getObjectByName('snowplow-angle').rotation.y-Math.PI/9)<1e-9);
});
