import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {fitReviewBounds} from '../buildings/review-camera-framing.js';
test('wide campuses and tall towers fit every corner in the review viewport',()=>{
  for(const dims of [[110,15,65],[9,4,6],[12,45,12]])for(const aspect of [.8,1.6])for(const dir of [[1,.62,1],[-1,.4,1],[0,.08,1.25]]){
    const box=new THREE.Box3(new THREE.Vector3(-dims[0]/2,0,-dims[2]/2),new THREE.Vector3(dims[0]/2,dims[1],dims[2]/2));
    const camera=new THREE.PerspectiveCamera(42,aspect,.01,1000);
    camera.position.copy(fitReviewBounds(box,new THREE.Vector3(...dir),42,aspect));camera.lookAt(box.getCenter(new THREE.Vector3()));camera.updateMatrixWorld(true);
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      const p=new THREE.Vector3(x,y,z).project(camera);assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z<1&&p.z>-1);
    }
  }
});
