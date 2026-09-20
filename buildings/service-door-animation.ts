import * as THREE from 'three';
export function addServiceDoors(root:THREE.Group,id:string){
 const names=[];
 for(const side of [-1,1]){
  const hinge=new THREE.Group();hinge.name=`${id}-freight-${side<0?'left':'right'}`;hinge.position.set(9+side*2.15,.3,11.02);
  const leaf=new THREE.Mesh(new THREE.BoxGeometry(2.1,4.2,.1),new THREE.MeshStandardMaterial({color:'#a6b3ae',roughness:.5,metalness:.3}));leaf.position.set(-side*1.05,2.1,0);hinge.add(leaf);
  for(const y of [.6,2.1,3.6]){const rib=new THREE.Mesh(new THREE.BoxGeometry(2.03,.06,.05),new THREE.MeshStandardMaterial({color:'#34444a',roughness:.6}));rib.position.set(-side*1.05,y,.08);hinge.add(rib);}
  root.add(hinge);names.push({name:hinge.name,open:side*Math.PI/2});
 }
 root.userData.serviceDoor={pose:0,target:0,nodes:names,previewOnly:true};
 root.animations.push(new THREE.AnimationClip(`${id}-freight-opening`,2,names.map(n=>new THREE.QuaternionKeyframeTrack(`${n.name}.quaternion`,[0,2],[0,0,0,1,0,Math.sin(n.open/2),0,Math.cos(n.open/2)]))));
}
export function updateServiceDoor(root:THREE.Object3D,dt:number){
 const state=root.userData.serviceDoor;if(!state)return;
 const delta=state.target-state.pose;state.pose+=Math.sign(delta)*Math.min(Math.abs(delta),Math.max(0,dt)/2);
 for(const n of state.nodes){const hinge=root.getObjectByName(n.name);if(!hinge)throw Error(`Missing service door hinge ${n.name}`);hinge.rotation.y=n.open*state.pose;}
}
