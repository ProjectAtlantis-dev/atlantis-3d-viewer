import {createDraggablePanel} from '../draggable-panel.js';

/** All displayed actions and parameter forms come from the MCP function dispatcher. */
export function createObjectFunctions({access,documentImpl=document,fetchImpl=fetch,onPickMode=()=>{}}) {
 const panel=documentImpl.createElement('section');panel.dataset.objectFunctions='true';panel.hidden=true;
 Object.assign(panel.style,{position:'fixed',left:'12px',top:'65px',width:'min(370px, calc(100vw - 24px))',maxHeight:'70vh',overflow:'auto',zIndex:'1500',background:'#10202ef5',color:'#fff',border:'1px solid #718598',borderRadius:'6px',padding:'12px',font:'12px monospace'});
 const header=documentImpl.createElement('div');header.style.cssText='display:flex;justify-content:space-between;gap:12px';
 const title=documentImpl.createElement('strong');title.textContent='Object functions';
 const close=documentImpl.createElement('button');close.textContent='Close';header.append(title,close);
 const identity=documentImpl.createElement('p');identity.style.overflowWrap='anywhere';
 const status=documentImpl.createElement('p');status.setAttribute('role','status');
 const actions=documentImpl.createElement('div'),formHost=documentImpl.createElement('div'),output=documentImpl.createElement('pre');output.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';
 const refresh=documentImpl.createElement('button');refresh.textContent='Refresh functions';
 panel.append(header,identity,status,refresh,actions,formHost,output);documentImpl.body.append(panel);
 const drag=createDraggablePanel({panel,handle:header,storageKey:'atlantis-panel:object-functions',windowRef:documentImpl.defaultView});
 let selected=null,version=0,description=null,busy=false,lastState=null,pendingPick=null;
 close.onclick=()=>{cancelPick();panel.hidden=true;};refresh.onclick=()=>load(selected);
 async function request(id,options={}){
  const response=await fetchImpl(`/api/simulation/${encodeURIComponent(access.gameId)}/objects/${encodeURIComponent(id)}/functions`,{
   cache:'no-store',redirect:'error',...options,headers:{Authorization:`Bearer ${access.token}`,'Content-Type':'application/json'}});
  const data=await response.json();if(!response.ok||data.error)throw Error(data.error??`Function request failed (${response.status})`);return data;
 }
 function cancelPick(){pendingPick=null;onPickMode(false);}
 function keydown(event){if(event.key==='Escape'){cancelPick();status.textContent='Target picking cancelled';}}
 documentImpl.defaultView.addEventListener('keydown',keydown);
 async function load(id){
  if(!id)return;cancelPick();const sequence=++version;description=null;actions.replaceChildren();formHost.replaceChildren();status.textContent='Loading runnable functions…';
  try{const data=await request(id);if(sequence!==version)return;description=data;title.textContent=data.name;identity.textContent=data.assetId;
   status.textContent=data.message??'Functions available now';
   for(const action of data.actions){const button=documentImpl.createElement('button');button.textContent=action.label;button.title=action.function;button.dataset.objectAction=action.id;button.style.cssText='margin:0 5px 7px 0';button.onclick=()=>showForm(action,id,sequence);actions.append(button);}
   if(id==='scene-placement'){const placement=data.actions.find(a=>a.id==='place_model');if(placement)showForm(placement,id,sequence);}
  }catch(error){if(sequence===version)status.textContent=error.message;}
 }
 function showForm(action,id,sequence){
  cancelPick();formHost.replaceChildren();output.textContent='';
  const form=documentImpl.createElement('form'),name=documentImpl.createElement('p');name.textContent=action.function;form.append(name);
  const inputs=new Map();
  for(const parameter of action.parameters){const label=documentImpl.createElement('label');label.style.cssText='display:block;margin:6px 0';label.textContent=parameter.name.replaceAll('_',' ')+(parameter.unit?' ('+parameter.unit+')':'')+' ';
   const input=documentImpl.createElement(parameter.choices?'select':'input');input.name=parameter.name;if(parameter.choices){for(const value of parameter.choices){const option=documentImpl.createElement('option');option.value=value;option.textContent=parameter.choiceLabels?.[value]?parameter.choiceLabels[value]+' · '+value:value;input.append(option);}}else input.type=parameter.type==='boolean'?'checkbox':parameter.type==='number'?'number':'text';
   if(input.type==='number'){input.step='any';if(parameter.min!==undefined)input.min=parameter.min;if(parameter.max!==undefined)input.max=parameter.max;}input.required=Boolean(parameter.required);
   if(input.type==='checkbox')input.checked=parameter.default===true;
   else if(['request_id','instance_key','site_id'].includes(parameter.name))input.value=crypto.randomUUID();
   else if(parameter.default!==undefined)input.value=String(parameter.default);
   if(parameter.name==='model_id'&&parameter.choices){const search=documentImpl.createElement('input');search.type='search';search.placeholder='Search '+parameter.choices.length+' available assets';search.setAttribute('aria-label','Search available assets');search.style.cssText='display:block;width:100%;margin:6px 0';input.size=8;input.style.cssText='width:100%;max-width:100%';search.oninput=()=>{const query=search.value.toLowerCase();for(const option of input.options)option.hidden=!option.value.toLowerCase().includes(query);};label.append(search);}
   label.append(input);form.append(label);inputs.set(parameter.name,input);
  }
  for(const [prefix,label] of [['','Pick destination on map'],['return_','Pick return point on map']]){
   if(!inputs.has(prefix+'latitude')||!inputs.has(prefix+'longitude'))continue;
   const pick=documentImpl.createElement('button');pick.type='button';pick.textContent=label;pick.dataset.pickObjectTarget=prefix||'destination';
   pick.onclick=()=>{pendingPick={id,sequence,inputs,prefix};onPickMode(true);status.textContent='Click a map point or target object. This fills the coordinates; Run submits the command.';};form.append(pick);
  }
  function parameters(){const values={...action.bound};for(const [name,input] of inputs){if(input.type==='checkbox')values[name]=input.checked;else if(input.value!=='')values[name]=input.type==='number'?Number(input.value):input.value;}return values;}
  if(Object.keys(action.bound).length){const bound=documentImpl.createElement('pre');bound.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';bound.textContent=JSON.stringify(action.bound,null,2);form.append(bound);}
  const run=documentImpl.createElement('button');run.type='submit';run.textContent='Run';run.dataset.runObjectFunction=action.id;
  const copy=documentImpl.createElement('button');copy.type='button';copy.textContent='Copy MCP command';copy.style.marginLeft='8px';
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(`${description.commandPrefix}${action.function} ${JSON.stringify({...(action.includeAssetId===false?{}:{asset_id:id}),...(action.parameterObject?{...action.bound,[action.parameterObject]:Object.fromEntries(action.parameters.map(p=>[p.name,parameters()[p.name]]))}:parameters())})}`);status.textContent='MCP command copied';}catch(error){status.textContent=error.message;}};
  form.append(run,copy);formHost.append(form);
  form.onsubmit=async event=>{event.preventDefault();if(busy||sequence!==version||selected!==id)return;cancelPick();busy=true;run.disabled=true;status.textContent='Calling server function…';
   try{const result=await request(id,{method:'POST',body:JSON.stringify({action:action.id,parameters:parameters()})});if(selected!==id)return;
    if(['place_model','deploy_demo_site','attach_movement'].includes(action.id))documentImpl.defaultView.dispatchEvent(new documentImpl.defaultView.Event('atlantis:assets-changed'));
    const placedId=action.id==='place_model'?result.bankAssetId:null;
    if(placedId)selected=placedId;
    await load(placedId??id);
    output.textContent=JSON.stringify(result,null,2);
    status.textContent=placedId?`Placed ${placedId}.${result.movement?.attached?' Movement controller ready.':''} Choose an available function below.`:'Function returned. Movement and component commands may still be in progress.';
   }catch(error){if(selected===id)status.textContent=error.message;}finally{busy=false;run.disabled=false;}
  };
 }
 let lastProximityRefresh=0,proximityBusy=false;
 async function refreshProximity(){
  if(proximityBusy||Date.now()-lastProximityRefresh<1000)return;
  proximityBusy=true;lastProximityRefresh=Date.now();const id=selected,sequence=version;
  try{
   const next=await request(id);
   if(id!==selected||sequence!==version)return;
   if(JSON.stringify(next.actions)!==JSON.stringify(description.actions))await load(id);
   else {description=next;status.textContent=next.message??'Functions available now';}
  }catch(error){if(id===selected&&sequence===version){actions.replaceChildren();formHost.replaceChildren();description=null;status.textContent=error.message;}}
  finally{proximityBusy=false;}
 }
 function consumeMapTarget({lat,lon,assetId=null}){
  if(!pendingPick)return false;
  if(!Number.isFinite(lat)||!Number.isFinite(lon)){status.textContent='No map coordinates at this point. Pick terrain or a registered target.';return true;}
  const {id,sequence,inputs,prefix}=pendingPick;
  if(selected!==id||version!==sequence){cancelPick();return true;}
  inputs.get(prefix+'latitude').value=String(lat);inputs.get(prefix+'longitude').value=String(lon);
  status.textContent=`${prefix?'Return point':'Destination'}: ${lat.toFixed(6)}, ${lon.toFixed(6)}${assetId?' · target '+assetId:''}. Press Run to submit.`;
  cancelPick();return true;
 }
 function select(id){cancelPick();panel.hidden=false;selected=id;lastState=null;output.textContent='';identity.textContent=id??'';
  if(!id){++version;actions.replaceChildren();formHost.replaceChildren();status.textContent='This scene object has no registered function binding.';return;}
  if(!access?.token){++version;actions.replaceChildren();formHost.replaceChildren();status.textContent='The viewer is not connected to your MCP session. Open Terrain/Viewer/link to load your objects.';return;}
  void load(id);
 }
 return {select,consumeMapTarget,get isPickingTarget(){return pendingPick!==null;},applySnapshot(snapshot){if(panel.hidden||!selected||busy||pendingPick||!description)return;
  if(description.kind==='structure')void refreshProximity();
  const movement=(snapshot.controlledVehicles??[]).find(v=>v.id===selected);
  const placed=(snapshot.infrastructure??[]).find(v=>v.id===selected);
  const state=placed?{...placed,mission:movement?.mission,controlled:movement?.controlled}:movement;
  const signature=JSON.stringify([state?.mission?.id,state?.mission?.status,state?.controlled,state?.componentState?.revision,Object.values(state?.equipmentState?.mechanisms??{}).map(m=>m.revision),Boolean((state?.componentState?.entry??state?.componentState)?.outer),Boolean((state?.componentState?.entry??state?.componentState)?.inner),Boolean(state?.componentState?.freight)]);
  if(lastState===null){lastState=signature;return;}if(signature!==lastState){lastState=signature;void load(selected);}
 },dispose(){++version;cancelPick();documentImpl.defaultView.removeEventListener('keydown',keydown);drag.dispose();panel.remove();}};
}
