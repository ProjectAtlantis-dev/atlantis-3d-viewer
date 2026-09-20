import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCommunityLibraryModel,createCommunityAssemblyModel} from '../buildings/community-buildings.ts';
import {serviceParts,gableRoof} from '../buildings/civic-commerce.ts';
test('community buildings retain distinct authored models with finite geometry',()=>{
  for(const [factory,id] of [[createCommunityLibraryModel,'greenland-library'],[createCommunityAssemblyModel,'greenland-assembly-hall']]){
    const root=factory();assert.equal(root.userData.catalogModelId,id);
    root.traverse(o=>{if(o.isMesh)for(const value of o.geometry.attributes.position.array)assert.ok(Number.isFinite(value));});
    assert.ok(new THREE.Box3().setFromObject(root).min.y>=-1e-5);
  }
});
test('library roof lantern has a genuine opening in the main roof',()=>{
  const k=serviceParts('roof-test','#998877');
  gableRoof(k,0,0,22.8,14.8,5.13,8.32,{halfWidth:.75,z0:-3.9,z1:2.7});
  const root=k.finish();root.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(.3,10,0),new THREE.Vector3(0,-1,0));
  assert.equal(ray.intersectObject(root,true).length,0);
  ray.ray.origin.x=2;assert.ok(ray.intersectObject(root,true).length>0);
});
test('library glazing is an opening with shelf geometry beyond it',()=>{
  const root=createCommunityLibraryModel();root.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(-7.5,1.4,9),new THREE.Vector3(0,0,-1),0,5);
  const hits=ray.intersectObject(root,true);assert.equal(hits[0].object.name,'glass');
  assert.ok(hits.some(h=>h.distance>2.3&&h.object.name!=='glass'));
  assert.ok(!hits.some(h=>h.distance<2.3&&h.object.name==='cladding'));
});
