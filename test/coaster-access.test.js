import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createBridgeAccess,BRIDGE_ACCESS} from '../vehicles/coaster-deck-details.ts';
import {createCoastalContainerVessel} from '../vehicles/coastal-container-vessel.ts';
test('bridge stairs connect main deck to a landing and side door, outside all cargo slots',()=>{
 const a=BRIDGE_ACCESS,root=createCoastalContainerVessel(),access=root.getObjectByName('bridge-access');
 assert.ok(access.getObjectByName('bridge-access-door'));assert.equal(a.bottomY,4.2);
 assert.ok(Math.abs(access.userData.access.doorThresholdY-a.topY)<.04);
 assert.ok(a.x-a.width/2>3.35,'stair treads are outside bridge and accommodation walls');
 const box=new THREE.Box3().setFromObject(access);root.updateMatrixWorld(true);
 for(const cargo of root.getObjectByName('cargo-manifest').children)assert.equal(box.intersectsBox(new THREE.Box3().setFromObject(cargo)),false);
 const lastTreadZ=a.endZ,landingMinZ=a.landingZ-.6,landingMaxZ=a.landingZ+.6;
 assert.ok(lastTreadZ>=landingMinZ&&lastTreadZ<=landingMaxZ);
});
