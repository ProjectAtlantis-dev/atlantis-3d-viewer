import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DEFENSE_ART_CATALOG,DEFENSE_EQUIPMENT_IDS,createDefenseEquipment,createTerrainDefenseEquipment} from '../defense/defense-equipment.ts';
test('defense equipment has finite distinct geometry and independent articulation',()=>{
  const signatures=new Set();
  for(const id of DEFENSE_EQUIPMENT_IDS){
    const root=createDefenseEquipment(id),bounds=new THREE.Box3().setFromObject(root);
    assert.ok(bounds.min.y>=-1e-5,`${id}: ${bounds.min.y}`);
    assert.equal(root.userData.modelId,id);
    assert.ok(root.getObjectByName(root.userData.articulation));
    let count=0;root.traverse(o=>{if(o.isMesh){count+=o.geometry.attributes.position.count;for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));}});
    signatures.add(`${count}:${bounds.getSize(new THREE.Vector3()).toArray()}`);
    const terrainBounds=new THREE.Box3().setFromObject(createTerrainDefenseEquipment(id));
    assert.ok(Math.abs(terrainBounds.max.z-bounds.max.y)<1e-5);
    assert.ok(terrainBounds.min.z>=-1e-5);
  }
  assert.equal(signatures.size,DEFENSE_EQUIPMENT_IDS.length);
});
test('unknown defense art is rejected',()=>assert.throws(()=>createDefenseEquipment('unknown'),/Unknown defense equipment/));
test('microwave shell and enclosure vertices clear fixed bearing housings over preview elevation',()=>{
 const root=createDefenseEquipment('defense-microwave'),yaw=root.getObjectByName('equipment-azimuth'),pitch=root.getObjectByName('equipment-elevation');
 const dish=root.getObjectByName('microwave-antenna');assert.ok(root.getObjectByName('microwave-elevation-cradle'));
 for(let degrees=0;degrees<=45;degrees++){
  pitch.rotation.x=-THREE.MathUtils.degToRad(degrees);root.updateMatrixWorld(true);const inverse=yaw.matrixWorld.clone().invert();
  dish.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position,m=new THREE.Matrix4().multiplyMatrices(inverse,o.matrixWorld);
   for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(m);
    for(const x of [-.55,.55])if(Math.abs(v.x-x)<.12)assert.ok(Math.hypot(v.y-1.9,v.z)>.215,`bearing penetration at ${degrees} degrees`);
   }
  });
 }
});
test('microwave ladder rungs span both side rails in the wall plane',()=>{
  const root=createDefenseEquipment('defense-microwave');
  const rungs=new THREE.Box3().setFromObject(root.getObjectByName('ladder-rungs'));
  const rails=new THREE.Box3().setFromObject(root.getObjectByName('ladder-rails'));
  assert.ok(rungs.getSize(new THREE.Vector3()).x<.05,'rungs must not project out along X');
  assert.ok(rungs.min.z<=rails.min.z&&rungs.max.z>=rails.max.z,'rungs reach both rails');
  assert.ok(Math.abs(rungs.getCenter(new THREE.Vector3()).x-rails.getCenter(new THREE.Vector3()).x)<1e-5);
  assert.ok(rungs.min.y>rails.min.y&&rungs.max.y<rails.max.y);
});
test('microwave antenna clears service-bay rails throughout preview yaw and elevation',()=>{
  const root=createDefenseEquipment('defense-microwave');
  const yaw=root.getObjectByName('equipment-azimuth'),pitch=root.getObjectByName('equipment-elevation');
  const railBounds=new THREE.Box3().setFromObject(root.getObjectByName('service-bay-guardrail'));
  const ladderBounds=new THREE.Box3().setFromObject(root.getObjectByName('ladder-rails'));
  for(let degrees=0;degrees<360;degrees+=5)for(let elevation=0;elevation<=45;elevation+=5){
    yaw.rotation.y=THREE.MathUtils.degToRad(degrees);pitch.rotation.x=-THREE.MathUtils.degToRad(elevation);
    root.updateMatrixWorld(true);
    // Use transformed vertices: rotating the enclosing local cube greatly
    // overestimates the swept extent of a circular dish.
    const dishBounds=new THREE.Box3().setFromObject(pitch,true);
    assert.ok(dishBounds.max.z+.15<railBounds.min.z,`rail clearance at yaw ${degrees}, elevation ${elevation}`);
    assert.ok(!dishBounds.intersectsBox(ladderBounds),`ladder clearance at yaw ${degrees}, elevation ${elevation}`);
  }
});
test('reference profiles stay attached to exported roots and closed launcher packs',()=>{
  for(const id of DEFENSE_EQUIPMENT_IDS){
    const root=createDefenseEquipment(id),profile=DEFENSE_ART_CATALOG[id];
    assert.equal(root.userData.referenceUrl,profile.reference);
    assert.equal(root.userData.artRevision,2);
    if(profile.canisters)assert.equal(root.userData.canisterCount,profile.canisters);
    let triangles=0,meshes=0;
    root.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;meshes++;}});
    assert.ok(triangles<65000,`${id}: ${triangles}`);assert.ok(meshes<=(id==='defense-microwave'?27:26),`${id}: ${meshes}`);
  }
});
test('laser and microwave directors retain separate yaw and pitch with explicit behavior status',()=>{
  for(const id of ['defense-laser','defense-microwave']){
    const root=createDefenseEquipment(id),yaw=root.getObjectByName('equipment-azimuth'),pitch=root.getObjectByName('equipment-elevation');
    assert.equal(pitch.parent,yaw);
    for(const angle of [0,.4,Math.PI/4]){pitch.rotation.x=-angle;assert.ok(new THREE.Box3().setFromObject(root).min.y>=-1e-5);}
  }
  assert.equal(createDefenseEquipment('defense-microwave').userData.simulationReady,false);
});
