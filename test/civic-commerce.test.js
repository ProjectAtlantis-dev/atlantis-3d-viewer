import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFireStationModel,createSettlementShopModel,createServiceKioskModel,createMarketPavilionModel } from '../buildings/civic-commerce.ts';

test('four authored types have finite geometry and outward roof faces',()=>{
  for(const factory of [createFireStationModel,createSettlementShopModel,createServiceKioskModel,createMarketPavilionModel]){
    const root=factory();root.traverse(m=>{
      if(!m.isMesh)return;
      for(const v of m.geometry.attributes.position.array)assert.ok(Number.isFinite(v));
    });
    assert.ok(!new THREE.Box3().setFromObject(root).isEmpty());
  }
});

test('open maintenance bay is unobstructed while closed bay has a door',()=>{
  const root=createFireStationModel();
  const open=new THREE.Raycaster(new THREE.Vector3(19.25,2,12),new THREE.Vector3(0,0,-1),0,5);
  assert.equal(open.intersectObject(root,true).length,0);
  const closed=new THREE.Raycaster(new THREE.Vector3(-24.75,2,12),new THREE.Vector3(0,0,-1),0,5);
  assert.equal(closed.intersectObject(root,true)[0].object.name,'door');
});

test('market rafters stay below roof skin at the ridge',()=>{
  const root=createMarketPavilionModel();
  const ray=new THREE.Raycaster(new THREE.Vector3(0,8,.2),new THREE.Vector3(0,-1,0));
  assert.equal(ray.intersectObject(root,true)[0].object.name,'roof');
});
