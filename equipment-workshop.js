import {consumeViewerAccess, keepViewerSessionAlive} from './defense/viewer-access.js';
import {createObjectFunctions} from './vehicles/object-functions.js';
import {applyEquipmentState} from './equipment-presentation.js';
import {applyAirlockPose} from './buildings/airlock-animation.js';
import {updateServiceDoor} from './buildings/service-door-animation.ts';

/** A connected workshop is a view of one bank-owned instance, never a second simulation. */
export function createEquipmentWorkshop({getModel,loadModel,onError}){
 const params=new URLSearchParams(location.hash.slice(1));
 const assetId=params.get('simulation_asset');
 const access=consumeViewerAccess(location,history);
 const active=Boolean(assetId&&access);
 if(!active)return {active:false};
 const {token,gameId}=access;
 const session=keepViewerSessionAlive(access,{onError:message=>onError(new Error(message))});
 addEventListener('pagehide',()=>session.dispose(),{once:true});
 const functions=createObjectFunctions({access});
 let entity=null,busy=false;
 async function read(path){const response=await fetch(`/api/simulation/${encodeURIComponent(gameId)}/${path}`,{headers:{Authorization:`Bearer ${token}`},cache:'no-store'});const result=await response.json();if(!response.ok||result.error)throw Error(result.error??`Workshop request failed (${response.status})`);return result;}
 async function refresh(){
  if(busy)return;busy=true;
  try{const snapshot=await read('snapshot');entity=snapshot.infrastructure.find(e=>e.id===assetId);if(!entity)throw Error('This asset is not placed in the connected world');functions.applySnapshot(snapshot);apply();}
  catch(error){onError(error);throw error;}finally{busy=false;}
 }
 function apply(){
  const root=getModel();if(!entity||!root)return;
  if(root.userData.modelId!==entity.modelId)throw Error('Workshop model and registered asset disagree');
  applyEquipmentState(root,entity.equipmentState);
  const s=entity.componentState;
  if(s&&root.userData.airlock)applyAirlockPose(root,{outer:s.outer,inner:s.inner,processing:false});
  if(s?.schema==='facility-access-v1'){
   root.traverse(o=>{if(o.userData.airlock)applyAirlockPose(o,{outer:s.entry.outer,inner:s.entry.inner,processing:false});});
   root.userData.serviceDoor.pose=s.freight;root.userData.serviceDoor.target=s.freight;updateServiceDoor(root,0);
  }
 }
 async function connect(){
  const description=await read(`objects/${encodeURIComponent(assetId)}/functions`);
  await loadModel(description.model);functions.select(assetId);await refresh();
  // A failed poll is shown and stops this connection; reconnect explicitly.
  let stopped=false;
  async function poll(){if(stopped)return;try{await refresh();}catch(error){stopped=true;return;}setTimeout(poll,500);}
  setTimeout(poll,500);
 }
 return {active:true,connect,apply,assetId};
}
