import {createResidentGroundSampler} from './terrain-ground-sampling.js';
import {applyEquipmentState} from './equipment-presentation.js';
import * as THREE from 'three';
import {createRegisteredInfrastructure} from './infrastructure-registry.ts';
import {applyAirlockPose} from './buildings/airlock-animation.js';
import {updateServiceDoor} from './buildings/service-door-animation.ts';
/** Read-only projection of authoritative placements. No local placement state. */
export function createInfrastructurePresentation(parent:THREE.Group,convert=(p:any)=>p){
 const group=new THREE.Group();group.name='authoritative-infrastructure';parent.add(group);
 const instances=new Map<string,THREE.Group>();
 const placements=new Map<string,any>();
 const sampleGround=createResidentGroundSampler(parent);
 function reproject(){for(const [id,object] of instances){const e=placements.get(id),p=convert(e.position);const ground=e.movement?.authority==='server-ground-v1'?sampleGround(p.x,p.y):null;
 const offset=ground===null?0:ground-e.movement.position.z;
 object.position.set(p.x,p.y,p.z+offset);object.userData.terrainDisplayOffsetM=offset;object.rotation.z=Math.PI-THREE.MathUtils.degToRad(e.headingDeg)+(p.headingOffsetRad??0);}}
 parent.addEventListener('terrain-surface-changed',reproject);
 function dispose(root:THREE.Group){root.traverse((o:any)=>{o.geometry?.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});root.removeFromParent();}
 return {
  sync(entities:any[]){
   entities=entities.filter(e=>e.presentation!=='defense-site');
   const ids=new Set(entities.map(e=>e.id));for(const [id,object] of instances)if(!ids.has(id)){dispose(object);instances.delete(id);placements.delete(id);}
   for(const e of entities){let object=instances.get(e.id);
    if(object&&object.userData.modelId!==e.modelId){dispose(object);instances.delete(e.id);object=undefined;}
    if(!object){object=new THREE.Group();object.userData={modelId:e.modelId,instanceId:e.id};const asset=createRegisteredInfrastructure(e.modelId);asset.rotation.x=Math.PI/2;object.add(asset);group.add(object);instances.set(e.id,object);}
    placements.set(e.id,e);
    object.userData.operationalState=e.operationalState?structuredClone(e.operationalState):null;
    object.userData.bindingError=e.bindingError??null;
    const asset=object.children[0];
    applyEquipmentState(asset,e.equipmentState);
    if(e.componentState&&asset.userData.airlock)applyAirlockPose(asset,{outer:e.componentState.outer,inner:e.componentState.inner,processing:false});
    if(e.componentState?.schema==='facility-access-v1'){
     const state=e.componentState;
     asset.traverse(o=>{if(o.userData.airlock)applyAirlockPose(o,{outer:state.entry.outer,inner:state.entry.inner,processing:false});});
     if(!asset.userData.serviceDoor)throw Error(`Missing facility door rig: ${e.modelId}`);
     asset.userData.serviceDoor.pose=state.freight;asset.userData.serviceDoor.target=state.freightTarget;updateServiceDoor(asset,0);
    }
    const status=e.operationalState?.status??'visual-only';
    if(object.userData.appliedStatus!==status){
     object.traverse((o:any)=>{if(!o.isMesh)return;for(const material of Array.isArray(o.material)?o.material:[o.material]){
      if(!material.color)continue;material.userData.originalColor??=material.color.getHex();material.color.setHex(material.userData.originalColor);
      if(['destroyed','lost'].includes(status))material.color.multiplyScalar(.25);
      else if(['maintenance','recovering','disabled'].includes(status))material.color.lerp(new THREE.Color('#b0915b'),.2);
     }});object.userData.appliedStatus=status;
    }
   }
   reproject();
  },
  snapshotRegistry(ownership=new Map(),selectedId=null){return [...placements.values()].filter(e=>e.movement).map(e=>({
   id:e.id,bankAssetId:e.id,terrainAssetId:e.label??e.modelId,ownerUsername:ownership.get(e.id)?.ownerUsername??e.ownerUsername,
   position:instances.get(e.id)!.position.clone(),loaded:true,selected:e.id===selectedId,
  }));},
  reproject,
  dispose(){parent.removeEventListener('terrain-surface-changed',reproject);for(const object of instances.values())dispose(object);instances.clear();placements.clear();group.removeFromParent();},
  group,
 };
}
