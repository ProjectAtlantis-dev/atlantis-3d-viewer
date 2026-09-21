import test from 'node:test';
import assert from 'node:assert/strict';
import {infrastructureCoordinates} from '../infrastructure-coordinates.js';
import {infrastructureRows} from '../vehicles/infrastructure-status.js';
test('infrastructure uses room origin and projection, including floating-frame heading',()=>{
 const origin={latitude:64,longitude:-51,altitudeM:20},point={x:100,y:200,z:3};let args;
 const coords=infrastructureCoordinates(point,origin,{toLocal:(lat,lon)=>{args=[lat,lon];return {x:7,y:8};},toGridHeading:()=>.25});
 assert.deepEqual(coords,{x:7,y:8,z:23,headingOffsetRad:.25});assert.ok(args[0]>64);assert.ok(args[1]>-51);
 assert.throws(()=>infrastructureCoordinates(point,null,{}),/explicit simulation origin/);
});
test('owner table excludes other assets and displays observed motion separately from target',()=>{
 const owned=[{id:'owned',modelId:'airlock'},{id:'missing',modelId:'pad'}];
 const rows=infrastructureRows(owned,{infrastructure:[{id:'other',modelId:'private'},{id:'owned',componentState:{outer:.4,inner:0,target:{outer:1,inner:0}},simulationScope:'door-motion-only'}]});
 assert.equal(rows.length,2);assert.equal(rows[0].state,'moving');assert.match(rows[0].entry,/outer opening/);assert.equal(rows[1].state,'not placed');assert.equal(rows.some(r=>r.id==='other'),false);
});

import {normalizeTerrainStartupAssets} from '../terrain-startup-assets.js';
test('startup normalization preserves the owner infrastructure inventory used by the live table',()=>{
 const payload={source:'test',schemaVersion:1,vehicle_definition:{realLengthM:1,tireDiameterM:1,altOffsetM:0,url:'/model'},vehicle_instances:[{id:'car',lat:64,lon:-51,headingDeg:0,z:0,headlightsOn:false}],owned_infrastructure:[{id:'structure',modelId:'future-airlock-pedestrian'}]};
 assert.deepEqual(normalizeTerrainStartupAssets(payload).owned_infrastructure,payload.owned_infrastructure);
 assert.throws(()=>normalizeTerrainStartupAssets({...payload,owned_infrastructure:{}}),/registered structure/);
});

test('duplicate model types show distinct instances and operational site state',()=>{
 const owned=[{id:'display',modelId:'defense-point-defense'},{id:'launcher-a',modelId:'defense-point-defense'},{id:'launcher-b',modelId:'defense-point-defense'}];
 const snapshot={infrastructure:[{id:'display'},{id:'launcher-a',siteId:'site-a',simulationScope:'defense-site-component',operationalState:{status:'deployed'}},{id:'launcher-b',siteId:'site-b',simulationScope:'defense-site-component',operationalState:{status:'deploying'}}]};
 const rows=infrastructureRows(owned,snapshot);
 assert.deepEqual(rows.map(r=>r.id),['display','launcher-a','launcher-b']);
 assert.match(rows[0].role,/Standalone display/);assert.equal(rows[1].state,'deployed');assert.equal(rows[2].state,'deploying');
 assert.equal(rows[1].siteId,'site-a');assert.equal(rows[2].siteId,'site-b');
});
test('mechanism and mobile state is not labelled visual only',()=>{
 const rows=infrastructureRows([{id:'lamp',modelId:'radio-tower'},{id:'car',modelId:'support-command'}],{infrastructure:[{id:'lamp',equipmentState:{mechanisms:{lights:{targets:{enabled:true},actual:{enabled:1}}}}},{id:'car',movement:{mission:{status:'blocked'}}}]});
 assert.equal(rows.find(r=>r.id==='lamp').state,'ready');assert.equal(rows.find(r=>r.id==='car').state,'blocked');
});
