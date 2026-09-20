import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {setPreviewElevation} from '../defense/preview-collision.js';
import {createDefenseEquipment} from '../defense/defense-equipment.ts';
test('elevation guard stops a large slider jump before a support, and permits backing away',()=>{
 const root=new THREE.Group(),frame=new THREE.Group(),joint=new THREE.Group(),moving=new THREE.Group();
 frame.name='yaw';joint.name='pitch';moving.name='shell';root.add(frame);frame.add(joint);joint.add(moving);
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.1));mesh.position.z=1;moving.add(mesh);
 root.userData={articulation:'yaw',elevationNode:'pitch',elevationCollision:{moving:'shell',boxes:[{min:[-.2,.5,.5],max:[.2,1.1,1.1]}]}};
 const accepted=setPreviewElevation(root,45);assert.ok(accepted>0&&accepted<30);assert.equal(setPreviewElevation(root,0),0);
});
test('microwave maintains adjustable elevation with connected cradle',()=>{
 const root=createDefenseEquipment('defense-microwave');
 assert.equal(setPreviewElevation(root,45),45);assert.equal(setPreviewElevation(root,0),0);
 const cradle=root.getObjectByName('microwave-elevation-cradle');assert.ok(cradle);
 const bounds=new THREE.Box3().setFromObject(cradle);assert.ok(!bounds.isEmpty());
 assert.equal(setPreviewElevation(root,NaN),null);
});
