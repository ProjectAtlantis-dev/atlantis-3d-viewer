import test from 'node:test';
import assert from 'node:assert/strict';
import {fleetRows} from '../vehicles/demo-status-panel.js';
const vehicles=[{id:'mine',bankAssetId:'mine',terrainAssetId:'drone-1'},
 {id:'other',bankAssetId:'other',terrainAssetId:'drone-2'},
 {id:'unattached',bankAssetId:'unattached',terrainAssetId:'amv-2'},
 {id:'public',terrainAssetId:'public-map-vehicle'}];
const snapshot={controlledVehicles:[{id:'mine',controlStatus:'mission-awaiting_task',flightPhase:'holding',mission:{id:'mission',status:'awaiting_task',leg:'outbound',remainingM:0,reason:'arrived-awaiting-task'}},{id:'other',controlStatus:'executing'}]};
test('fleet only shows UUIDs in the authenticated owner portfolio',()=>{
 const rows=fleetRows(vehicles,snapshot,new Set(['mine','unattached']));
 assert.deepEqual(rows.map(r=>r.id),['unattached','mine']);
 assert.equal(rows[1].state,'awaiting_task');assert.equal(rows[1].remainingM,0);
 assert.equal(rows[0].state,'not-attached');assert.equal(rows[0].remainingM,null);
 assert.ok(!('owner' in rows[1]));
 assert.deepEqual(fleetRows(vehicles,snapshot,new Set()),[]);
});
test('missing snapshot is unavailable rather than idle; return leg is read from current mission',()=>{
 assert.equal(fleetRows(vehicles,null,new Set(['mine']))[0].state,'unavailable');
 const rows=fleetRows(vehicles,{controlledVehicles:[{id:'mine',mission:{id:'return',status:'running',leg:'return',remainingM:15}}]},new Set(['mine']));
 assert.equal(rows[0].leg,'return');assert.equal(rows[0].missionId,'return');
});
