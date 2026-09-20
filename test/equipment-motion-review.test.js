import test from 'node:test';
import assert from 'node:assert/strict';
import {INFRASTRUCTURE_IDS,createInfrastructureModel} from '../buildings/infrastructure.ts';
import {DEFENSE_EQUIPMENT_IDS,createDefenseEquipment} from '../defense/defense-equipment.ts';
import {motionReview,advancePreviewMotion} from '../defense/equipment-motion-review.js';
test('every preview asset has an explicit motion review',()=>{
  for(const id of [...INFRASTRUCTURE_IDS,...DEFENSE_EQUIPMENT_IDS])assert.ok(motionReview(id).evidence);
  assert.throws(()=>motionReview('unknown'),/Missing motion audit/);
});
test('launchers and directors no longer spin as an idle animation',()=>{
  for(const id of DEFENSE_EQUIPMENT_IDS.filter(id=>id!=='defense-radar')){
    const model=createDefenseEquipment(id),yaw=model.getObjectByName(model.userData.articulation);
    const angle=yaw.rotation.y;advancePreviewMotion(model,.1,true);assert.equal(yaw.rotation.y,angle,id);
  }
  const camera=createInfrastructureModel('sensor-camera-thermal'),pan=camera.getObjectByName('camera-pan');
  advancePreviewMotion(camera,.1,true);assert.equal(pan.rotation.y,0);
});
test('only explicitly labeled scan and wind demos rotate',()=>{
  for(const id of ['sensor-radar','sensor-weather']){
    const model=createInfrastructureModel(id),pivot=model.getObjectByName(model.userData.articulation);
    const start=pivot.rotation.y;advancePreviewMotion(model,.1,false);assert.equal(pivot.rotation.y,start);
    advancePreviewMotion(model,.1,true);assert.ok(pivot.rotation.y>start);
  }
});
