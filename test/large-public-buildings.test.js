import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createArcticSportsHallModel,createArcticTerminalModel,createTerracedInstitutionModel} from '../buildings/large-public-buildings.ts';
test('large public models are finite and have outward roof surfaces',()=>{
  for(const factory of [createArcticSportsHallModel,createArcticTerminalModel,createTerracedInstitutionModel]){
    const root=factory();root.updateMatrixWorld(true);
    root.traverse(o=>{if(o.isMesh)for(const value of o.geometry.attributes.position.array)assert.ok(Number.isFinite(value));});
    const ray=new THREE.Raycaster(new THREE.Vector3(-10,20,-1),new THREE.Vector3(0,-1,0));
    const hits=ray.intersectObject(root,true);assert.ok(hits.length);assert.ok(hits[0].face.normal.y>0);
  }
});
