import * as THREE from 'three';
import {createRadarInstallation} from '../buildings/infrastructure-facilities.ts';
import {createReferenceLauncher} from './reference-launchers.ts';
import {createLaserInstallation,createMicrowaveInstallation} from './directed-energy-art.ts';
import {DEFENSE_ART_CATALOG,DEFENSE_EQUIPMENT_IDS} from './equipment-reference-catalog.ts';
export {DEFENSE_ART_CATALOG,DEFENSE_EQUIPMENT_IDS};

/** Shared preview/runtime factory. Reference-inspired exterior art, not exact replicas. */
export function createDefenseEquipment(id:string){
  if(!DEFENSE_EQUIPMENT_IDS.includes(id))throw new Error(`Unknown defense equipment: ${id}`);
  const root=id==='defense-radar'?createRadarInstallation():id==='defense-laser'?createLaserInstallation():
    id==='defense-microwave'?createMicrowaveInstallation():createReferenceLauncher(id);
  const reference=DEFENSE_ART_CATALOG[id as keyof typeof DEFENSE_ART_CATALOG];
  root.userData={...root.userData,modelId:id,units:'metres',visualOnly:true,label:reference.label,
    referenceUrl:reference.reference,description:reference.description,status:'reference-art-review',
    provenance:'Original reference-inspired exterior model. Dimensions and hidden details artistically inferred. Not a certified replica.',
    artRevision:2};return root;
}

/** Explicit Y-up asset to Z-up terrain adapter; no changes to simulation coordinates. */
export function createTerrainDefenseEquipment(id:string){
  const wrapper=new THREE.Group();wrapper.name=id;
  const model=createDefenseEquipment(id);model.rotation.x=Math.PI/2;wrapper.add(model);return wrapper;
}
