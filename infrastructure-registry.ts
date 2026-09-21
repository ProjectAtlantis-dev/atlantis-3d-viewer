import {installEquipmentLights} from './equipment-presentation.js';
import {INFRASTRUCTURE_IDS,createInfrastructureModel} from './buildings/infrastructure.ts';
import {DEFENSE_EQUIPMENT_IDS,createDefenseEquipment} from './defense/defense-equipment.ts';
import {COMMUNICATIONS_IDS,createCommunicationsModel} from './communications/models.ts';
import {motionReview} from './defense/equipment-motion-review.js';
import {SUPPORT_IDS,createSupportModel} from './defense/support-models.ts';
import {FUTURE_CITY_IDS} from './buildings/future-city-catalog.js';
import {createFutureCity} from './buildings/future-city.ts';

/** Stable identities shared by review, export and deployment adapters. */
export const INFRASTRUCTURE_MODEL_IDS=Object.freeze([...INFRASTRUCTURE_IDS,...DEFENSE_EQUIPMENT_IDS,...COMMUNICATIONS_IDS,...SUPPORT_IDS,...FUTURE_CITY_IDS]);
export function createRegisteredInfrastructure(id:string,options={}){
 const root=(INFRASTRUCTURE_IDS as readonly string[]).includes(id)?createInfrastructureModel(id,options):
  DEFENSE_EQUIPMENT_IDS.includes(id)?createDefenseEquipment(id):
  COMMUNICATIONS_IDS.includes(id)?createCommunicationsModel(id):SUPPORT_IDS.includes(id)?createSupportModel(id):FUTURE_CITY_IDS.includes(id)?createFutureCity(id):null;
 if(!root)throw new Error(`Unknown infrastructure model: ${id}`);
 root.userData.modelId=id;
 installEquipmentLights(root);
 root.userData.review={motion:motionReview(id),transportPose:'unverified',lod:'not-authored',collision:'visual-review-only'};
 return root;
}
