import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { INFRASTRUCTURE_IDS,createInfrastructureModel } from '../buildings/infrastructure.ts';
import {landingPadLayout,V22_ENVELOPE} from '../buildings/landing-pad-layout.ts';
test('eight independent infrastructure variants have valid finite geometry',()=>{
  assert.equal(INFRASTRUCTURE_IDS.length,8);
  const signatures=new Set();
  for(const id of INFRASTRUCTURE_IDS){
    const model=createInfrastructureModel(id),bounds=new THREE.Box3().setFromObject(model);
    assert.ok(!bounds.isEmpty());assert.ok(bounds.min.y>=-1e-5,id);
    let count=0;model.traverse(o=>{if(o.isMesh){count+=o.geometry.attributes.position.count;for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));}});
    signatures.add(`${count}:${bounds.getSize(new THREE.Vector3()).toArray()}`);
    assert.equal(model.userData.modelId,id);assert.equal(model.userData.visualOnly,true);
  }
  assert.equal(signatures.size,8);
});
test('each sensor has its own articulation node',()=>{
  for(const id of ['sensor-radar','sensor-camera-thermal','sensor-weather']){
    const root=createInfrastructureModel(id),pivot=root.getObjectByName(root.userData.articulation);
    assert.ok(pivot?.isGroup,id);assert.ok(pivot.children.length>0);
  }
});
test('unknown asset IDs are rejected',()=>assert.throws(()=>createInfrastructureModel('unknown'),/Unknown infrastructure/));
test('both pad types fit the V-22 envelope with configured clearance at every heading',()=>{
  for(const id of ['concrete-drone-pad','concrete-helicopter-pad']){
    const root=createInfrastructureModel(id),pad=root.userData.landingSurface;
    assert.equal(pad.width,40);assert.equal(pad.length,40);
    for(let a=0;a<Math.PI*2;a+=.02){
      const w=Math.abs(Math.cos(a))*V22_ENVELOPE.width+Math.abs(Math.sin(a))*V22_ENVELOPE.length;
      assert.ok(w+2*pad.clearanceMeters<pad.width);
    }
    assert.equal(createInfrastructureModel(id,{padSizeMeters:48}).userData.landingSurface.width,48);
  }
  assert.throws(()=>landingPadLayout({padSizeMeters:18}),/at least/);
  assert.throws(()=>landingPadLayout({padSizeMeters:NaN}),/finite/);
  assert.throws(()=>landingPadLayout({clearanceMeters:-1}),/nonnegative/);
});
test('radar retains independent azimuth and elevation assemblies',()=>{
  const root=createInfrastructureModel('sensor-radar');
  assert.equal(root.getObjectByName('radar-elevation').parent.name,'radar-azimuth');
});
