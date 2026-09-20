import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBuildingsGeometry } from '../terrain-buildings-runtime.js';
import { createSurveyedBuildingModel } from '../buildings/surveyed-building.js';

test('facade refinement preserves every surveyed shell vertex and index',()=>{
  const building={id:'irregular',groundZ:2,ring:[[0,0,7],[12,0,8],[12,5,9],[5,5,7],[5,10,6],[0,10,7]]};
  const expected=buildBuildingsGeometry([building]);
  const model=createSurveyedBuildingModel(building);
  const actual=model.getObjectByName('Surveyed_Walls_And_Roof').geometry;
  assert.deepEqual(actual.attributes.position.array,expected.attributes.position.array);
  assert.deepEqual(actual.index.array,expected.index.array);
  assert.ok(model.getObjectByName('Inferred_Window_Frames'));
  assert.equal(model.userData.facadePlacement,'inferred');
});

test('binary rings build the same facade decoration as JSON rings',()=>{
  const b={id:'binary',groundZ:0,ring:[[0,0,5],[10,0,5],[10,8,5],[0,8,5]]};
  const a=createSurveyedBuildingModel(b), c=createSurveyedBuildingModel({...b,ring:null,ringXYZ:new Float32Array(b.ring.flat())});
  assert.deepEqual(a.getObjectByName('Inferred_Glass').geometry.attributes.position.array,c.getObjectByName('Inferred_Glass').geometry.attributes.position.array);
});
