import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createChildcareBuildingModel} from '../buildings/childcare-building.ts';
import {createStudentResidenceModel} from '../buildings/student-residence.ts';
import {createIndustrialModel} from '../buildings/industrial-buildings.ts';
import {createTransformerStationModel} from '../buildings/small-service-buildings.ts';
import {createInussukSchoolModel} from '../buildings/inussuk-school.ts';
import {createSettlementHostelModel} from '../buildings/hospitality-care.ts';
import {AUTHORED_MODEL_OVERRIDES} from '../buildings/authored-model-overrides.ts';
import {constructionSurfaceFields} from '../buildings/construction-surface-fields.js';

test('priority facilities generate finite batched geometry',()=>{
  for(const factory of [createChildcareBuildingModel,createStudentResidenceModel,()=>createIndustrialModel('greenland-waterworks'),createTransformerStationModel,createInussukSchoolModel]){
    const root=factory();let meshes=0,triangles=0;
    root.traverse(o=>{if(!o.isMesh)return;meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;for(const n of o.geometry.attributes.position.array)assert.ok(Number.isFinite(n));});
    assert.ok(meshes<35,`${root.name}: unbatched components`);assert.ok(triangles<350000,`${root.name}: excessive triangle count`);
  }
});
test('student ribbon glass is in front of its recessed backing, with no solid core at the opening',()=>{
  const root=createStudentResidenceModel();root.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(-18.1985294118,3.6,9),new THREE.Vector3(0,0,-1));
  const hits=ray.intersectObject(root,true);
  assert.match(hits[0].object.name,/Glass/);
  const backing=hits.find(h=>h.object.name==='Residence_Window_Reveal');
  assert.ok(backing&&backing.distance-hits[0].distance>.6);
});
test('childcare override retains an open courtyard and exports the same factory as preview',()=>{
  assert.equal(AUTHORED_MODEL_OVERRIDES['greenland-childcare'],createChildcareBuildingModel);
  const root=createChildcareBuildingModel();root.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(0,20,0),new THREE.Vector3(0,-1,0));
  assert.equal(ray.intersectObject(root,true).length,0);
  assert.equal(root.userData.catalogModelId,'greenland-childcare');
});
test('construction roughness and normal fields are deterministic independent channels',()=>{
  const a=constructionSurfaceFields('concrete',32),b=constructionSurfaceFields('concrete',32),metal=constructionSurfaceFields('metal',32);
  assert.deepEqual(a.roughness.image.data,b.roughness.image.data);
  assert.notDeepEqual(a.roughness.image.data,a.normal.image.data);
  assert.notDeepEqual(a.normal.image.data,metal.normal.image.data);
  assert.equal(a.normal.wrapS,THREE.RepeatWrapping);
  for(let i=0;i<a.normal.image.data.length;i+=4){assert.equal(a.normal.image.data[i+3],255);assert.ok(a.normal.image.data[i+2]>=250);}
});
test('school skylight is an actual opening in each roof, not glass over roofing',()=>{
  const root=createInussukSchoolModel();root.updateMatrixWorld(true);
  for(const [x,z,w,d,levels] of [[-43,8,25,24,2],[-14,10,27,25,3],[19,5,35,27,2],[-37,-22,25,22,2],[-7,-22,25,23,3],[24,-26,25,24,2],[47,-5,18,22,2]]){
    const u=.37,v=.7,half=(w/2+.4)*(1-v)+w*.45/2*v;
    const point=new THREE.Vector3(x+half*(1-2*u),30,z+(d/2+.4)*(1-v)+d*.32/2*v);
    const hits=new THREE.Raycaster(point,new THREE.Vector3(0,-1,0)).intersectObject(root,true);
    assert.equal(hits[0].object.name,'School_Glass_Light');
    const roof=hits.find(hit=>hit.object.name==='School_Roof');
    assert.ok(!roof||roof.point.y<levels*3.3+.4,'opaque pitched roof remains behind glass');
  }
});
test('hostel stair reaches gallery height without a gap at the landing',()=>{
  const root=createSettlementHostelModel();root.updateMatrixWorld(true);
  for(const x of [-10.2,-10.05,-9.95,-9.8]){
    const hit=new THREE.Raycaster(new THREE.Vector3(x,3.9,6.45),new THREE.Vector3(0,-1,0)).intersectObject(root,true)[0];
    assert.ok(hit,`missing walking surface at ${x}`);assert.ok(Math.abs(hit.point.y-3.6)<.015);
  }
});
