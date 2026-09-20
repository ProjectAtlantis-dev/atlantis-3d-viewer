import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createInfrastructurePresentation} from '../infrastructure-presentation.ts';
import {createRegisteredInfrastructure,INFRASTRUCTURE_MODEL_IDS} from '../infrastructure-registry.ts';
test('facility entry and freight geometry project server snapshots without local advancement',()=>{
 const p=createInfrastructurePresentation(new THREE.Group()),e={id:'water',modelId:'future-city-water-plant',position:{x:0,y:0,z:0},headingDeg:0,componentState:{schema:'facility-access-v1',entry:{outer:0,inner:0},freight:.5,freightTarget:1}};
 p.sync([e]);const asset=p.group.children[0].children[0];
 assert.equal(asset.userData.serviceDoor.pose,.5);
 for(const node of asset.userData.serviceDoor.nodes)assert.equal(asset.getObjectByName(node.name).rotation.y,node.open*.5);
 p.sync([e]);assert.equal(asset.userData.serviceDoor.pose,.5);p.dispose();
});
test('server component positions drive door geometry without a viewer tick',()=>{
 const p=createInfrastructurePresentation(new THREE.Group());
 const e={id:'lock',modelId:'future-airlock-pedestrian',position:{x:0,y:0,z:0},headingDeg:0,componentState:{outer:.5,inner:0}};
 p.sync([e]);const asset=p.group.children[0].children[0],width=asset.userData.airlock.opening;
 assert.equal(asset.getObjectByName('outer-leaf-1').position.x,width/2);
 p.sync([{...e,componentState:{outer:0,inner:1}}]);assert.equal(asset.getObjectByName('inner-leaf-1').position.x,width*.75);
 assert.equal(e.componentState.outer,.5);p.dispose();
});
test('registry identities are unique and the thermal sensor has an independent tilt',()=>{
 assert.equal(new Set(INFRASTRUCTURE_MODEL_IDS).size,INFRASTRUCTURE_MODEL_IDS.length);
 const camera=createRegisteredInfrastructure('sensor-camera-thermal');
 assert.equal(camera.getObjectByName('camera-tilt').parent,camera.getObjectByName('camera-pan'));
 assert.throws(()=>createRegisteredInfrastructure('invalid'),/Unknown/);
});
test('authoritative placements create, move and remove visuals without local state mutation',()=>{
 const parent=new THREE.Group(),p=createInfrastructurePresentation(parent,pos=>({x:pos.x+100,y:pos.y,z:pos.z}));
 const e={id:'pad-1',modelId:'network-leo-panel',position:{x:1,y:2,z:3},headingDeg:90};
 p.sync([e]);const object=p.group.children[0];assert.deepEqual(object.position.toArray(),[101,2,3]);
 p.sync([{...e,position:{x:5,y:6,z:7}}]);assert.equal(p.group.children[0],object);assert.deepEqual(e.position,{x:1,y:2,z:3});
 p.sync([]);assert.equal(p.group.children.length,0);p.dispose();assert.equal(parent.children.length,0);
});
