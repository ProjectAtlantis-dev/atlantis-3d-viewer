import * as THREE from 'three';
import {updateFinnishTracked} from './vehicles/finnish-tracked.ts';
import {setLandingRamp} from './vehicles/landing-craft.ts';
import {applyAirlockPose} from './buildings/airlock-animation.js';
import {updateServiceDoor} from './buildings/service-door-animation.ts';
import assetControls from './asset-controls.json' with {type:'json'};

function nodeAt(root,path){let node=root;for(const index of path){node=node.children[index];if(!node)throw Error('Authored mechanism path changed');}return node;}
export function installEquipmentLights(root){
 const modelId=root.userData.modelId;
 const tower=modelId.startsWith('radio-')||modelId==='network-radome-tower';
 const mobile=root.userData.trackedRig||root.userData.propulsionRig;
 if(tower||mobile){
  const bounds=new THREE.Box3().setFromObject(root),positions=tower?[[0,bounds.max.y+.15,0]]:[[-.6,Math.max(.5,bounds.min.y+1),bounds.max.z],[.6,Math.max(.5,bounds.min.y+1),bounds.max.z]];
  const assembly=new THREE.Group();assembly.name='controlled-light-fixtures';
  for(const [i,position] of positions.entries()){
   const color=tower?'#ff3020':'#fff1d0';
   const material=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:2});
   const lamp=new THREE.Mesh(new THREE.SphereGeometry(tower?.12:.08,10,8),material);lamp.name='controlled-lamp-'+i;lamp.position.fromArray(position);assembly.add(lamp);
   const light=new THREE.PointLight(color,tower?15:35,tower?10:20,2);light.name='controlled-light-'+i;light.position.fromArray(position);assembly.add(light);
  }
  root.add(assembly);
 }
 const materials=new Map();
 root.traverse(o=>{
  if(o.isLight)o.userData.equipmentNominalIntensity=o.intensity;
  if(!o.material)return;
  const clone=m=>{if(!m.emissive?.getHex())return m;if(!materials.has(m)){const copy=m.clone();copy.userData.equipmentEmission=m.emissiveIntensity;materials.set(m,copy);}return materials.get(m);};
  o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);
 });
}
export function applyEquipmentState(root,state){
 if(!state)return;
 const modelId=root.userData.modelId,definition=assetControls.models[modelId];
 if(!definition)throw Error('No equipment contract for '+modelId);
 const group=id=>state.mechanisms[id]?.actual;
 for(const mechanism of definition.mechanisms){
  const s=state.mechanisms[mechanism.id];if(!s)throw Error('Missing authoritative mechanism '+mechanism.id);
  const a=s.actual;
  switch(mechanism.kind){
   case 'lights':root.traverse(o=>{if(o.isLight&&o.userData.equipmentNominalIntensity!==undefined)o.intensity=a.enabled?o.userData.equipmentNominalIntensity:0;for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])if(m.userData.equipmentEmission!==undefined)m.emissiveIntensity=a.enabled?m.userData.equipmentEmission:0;});break;
   case 'tracks':case 'plow':case 'recovery':break;
   case 'propulsion':for(const side of ['port','starboard']){const prop=root.getObjectByName('propeller-'+side),rudder=root.getObjectByName('rudder-'+side);if(!prop||!rudder)throw Error('Missing propulsion rig');prop.rotation.z=s.phase*(prop.userData.rotationSign??1);rudder.rotation.y=THREE.MathUtils.degToRad(a.rudder_deg);}break;
   case 'ramp':setLandingRamp(root,a.angle_deg/105);break;
   case 'pointing':{
    if(a.yaw_deg!==undefined){const pivot=root.getObjectByName(root.userData.articulation);if(!pivot)throw Error('Missing yaw joint');pivot.rotation.y=THREE.MathUtils.degToRad(a.yaw_deg);const dome=root.getObjectByName(root.userData.domeNode);if(dome)dome.rotation.y=pivot.rotation.y;}
    if(a.elevation_deg!==undefined){const joint=root.getObjectByName(root.userData.elevationNode);if(!joint)throw Error('Missing elevation joint');joint.rotation.x=-THREE.MathUtils.degToRad(a.elevation_deg);}break;
   }
   case 'rotation':{const joint=root.getObjectByName(root.userData.articulation);if(!joint)throw Error('Missing rotating joint');joint.rotation.y=s.phase;break;}
   case 'fans':for(const path of mechanism.paths)nodeAt(root,path).rotation.y=s.phase;break;
   case 'airlock':applyAirlockPose(nodeAt(root,mechanism.path),{outer:a.outer_open,inner:a.inner_open,processing:a.cycle_seconds>0});break;
   case 'freight':{const node=nodeAt(root,mechanism.path);node.userData.serviceDoor.pose=a.open;node.userData.serviceDoor.target=a.open;updateServiceDoor(node,0);break;}
   default:throw Error('Unknown equipment presentation '+mechanism.kind);
  }
 }
 if(root.userData.trackedRig){
  const tracks=state.mechanisms.tracks,a=tracks.actual,plow=group('plow'),recovery=group('recovery');
  root.traverse(o=>{if(o.userData.track)o.userData.track.distance=tracks.phase*(root.userData.articulated?1:1+(o.position.x<0?-1:1)*(a.steering_deg/15)*.4);});
  updateFinnishTracked(root,0,0,a.steering_deg/15,(plow?.lift_deg??0)/18,(plow?.angle_deg??0)/20,((recovery?.cable_length_m??.2)-.2)/2);
 }
 root.userData.authoritativeEquipment=structuredClone(state);
}
