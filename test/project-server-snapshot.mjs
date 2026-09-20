// Invoked by the cross-repository bridge check with a real server snapshot on stdin.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createInfrastructurePresentation} from '../infrastructure-presentation.ts';
let input='';for await(const chunk of process.stdin)input+=chunk;
const snapshot=JSON.parse(input),presentation=createInfrastructurePresentation(new THREE.Group());
assert.equal(snapshot.protocol,'atlantis-simulation-v1');
presentation.sync(snapshot.infrastructure);
const entity=snapshot.infrastructure.find(e=>e.modelId==='future-city-water-plant');
const instance=presentation.group.children.find(o=>o.userData.instanceId===entity.id),asset=instance.children[0];
assert.equal(asset.userData.serviceDoor.pose,entity.componentState.freight);
assert.deepEqual(instance.position.toArray(),[entity.position.x,entity.position.y,entity.position.z]);
presentation.sync(snapshot.infrastructure);
assert.equal(asset.userData.serviceDoor.pose,entity.componentState.freight);
presentation.dispose();console.log('Real MCP snapshot projected into door geometry without advancing simulation');
