import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {canopy} from '../buildings/city-terrain-variants.ts';
import {createAnnexConnector} from '../buildings/city-district-modules.ts';
function hit(root,origin,direction){root.updateMatrixWorld(true);const r=new THREE.Raycaster(new THREE.Vector3(...origin),new THREE.Vector3(...direction),0,.6);return r.intersectObject(root,true).length>0;}
test('vault walls are closed by default; only explicitly connected side ports are omitted',()=>{
 for(const width of [36,40,60,86]){
  const closed=canopy('closed',width,40,30),open=canopy('open',width,40,30,false,[1]);
  for(const s of [-1,1])assert.ok(hit(closed.getObjectByName('residential-envelope'),[s*(width-.3),2,0],[s,0,0]));
  assert.equal(hit(open.getObjectByName('residential-envelope'),[width-.3,2,0],[1,0,0]),false);
  assert.ok(hit(open.getObjectByName('residential-envelope'),[-width+.3,2,0],[-1,0,0]));
  for(const z of [-39.7,39.7])assert.ok(hit(closed.getObjectByName('residential-envelope'),[10,2,z],[0,0,Math.sign(z)]));
  assert.ok(hit(closed.getObjectByName('residential-envelope'),[0,3.95,39.7],[0,0,1]),'airlock collar must reach the facade infill');
 }
});
test('connector side walls meet both floor and roof without an open horizontal strip',()=>{
 const root=createAnnexConnector(12);
 for(const s of [-1,1])for(const y of [.27,1.5,3.76,3.79])assert.ok(hit(root,[s*2.6,y,.7],[s,0,0]));
});
