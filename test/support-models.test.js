import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SUPPORT_IDS,createSupportModel} from '../defense/support-models.ts';
test('independent sensor/support models have distinct finite geometry and explicit visual-only state',()=>{
 const signatures=new Set();for(const id of SUPPORT_IDS){const root=createSupportModel(id),bounds=new THREE.Box3().setFromObject(root);let count=0;
 root.traverse(o=>{if(o.isMesh){count+=o.geometry.attributes.position.count;for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));}});
 assert.ok(bounds.min.y>=-1e-5,id);assert.equal(root.userData.simulationReady,false);signatures.add(`${count}:${bounds.getSize(new THREE.Vector3()).toArray()}`);
 }assert.equal(signatures.size,SUPPORT_IDS.length);
});
