import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createNuukCourtModel,createNuukEducationModel,createCivicTownHallModel,createCommunityPoliceModel} from '../buildings/civic-institutions.ts';
import {createHarbourHotelModel,createSettlementHostelModel,createCourtyardElderCareModel,createRegionalHospitalModel} from '../buildings/hospitality-care.ts';
const factories=[createNuukCourtModel,createNuukEducationModel,createCivicTownHallModel,createCommunityPoliceModel,createHarbourHotelModel,createSettlementHostelModel,createCourtyardElderCareModel,createRegionalHospitalModel];
test('eight replacement architectures are distinct finite exportable models',()=>{
  const ids=new Set();
  for(const factory of factories){const root=factory();ids.add(root.userData.catalogModelId);root.traverse(o=>{if(o.isMesh)for(const value of o.geometry.attributes.position.array)assert.ok(Number.isFinite(value));});assert.ok(new THREE.Box3().setFromObject(root).min.y>=-1e-5);}
  assert.equal(ids.size,8);
});
test('arrival doors do not retain exterior cladding across the entry',()=>{
  for(const [factory,x,z] of [[createCivicTownHallModel,3,6.5],[createCommunityPoliceModel,-6,6.5],[createRegionalHospitalModel,-8,5.5],[createHarbourHotelModel,-5,6.5],[createSettlementHostelModel,1.5,6]]){
    const root=factory();root.updateMatrixWorld(true);
    const ray=new THREE.Raycaster(new THREE.Vector3(x,1.8,z),new THREE.Vector3(0,0,-1),0,.8);
    assert.ok(!ray.intersectObject(root,true).some(h=>h.object.name==='cladding'),root.userData.catalogModelId);
  }
});
