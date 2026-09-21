import {DEFENSE_ART_CATALOG} from '../defense/equipment-reference-catalog.ts';
import {SUPPORT_CATALOG} from '../defense/support-catalog.js';
function door(position,target){return position===target?(position===0?'closed':'open'):(target>position?'opening':'closing');}
export function infrastructureRows(owned,snapshot){
 const entities=new Map((snapshot?.infrastructure??[]).map(e=>[e.id,e]));
 return owned.map(asset=>{
  const entity=entities.get(asset.id),c=entity?.componentState,entry=c?.entry??c;
  const mechanisms=Object.values(entity?.equipmentState?.mechanisms??{});
  const doorsMoving=c&&(['outer','inner'].some(side=>entry[side]!==entry.target[side])||('freight' in c&&c.freight!==c.freightTarget));
  const mechanismMoving=mechanisms.some(m=>Object.keys(m.targets).some(key=>Number(m.targets[key])!==m.actual[key]));
  const mission=entity?.movement?.mission;
  const site=entity?.simulationScope==='defense-site-component';
  const state=!snapshot?'unavailable':!entity?'not placed':mission?.status??entity?.movement?.controlStatus??entity?.operationalState?.status??(doorsMoving||mechanismMoving?'moving':c||mechanisms.length?'ready':'static display');
  const role=site?(asset.modelId==='defense-radar'?'Radar':asset.modelId.startsWith('defense-')?'Interceptor launcher':asset.modelId==='support-command'?'Command vehicle':asset.modelId==='support-resupply'?'Resupply vehicle':'Recovery vehicle'):entity?.movement?'Mobile asset':asset.modelId.startsWith('defense-')?'Standalone display · no interception':'Placed asset';
  return {id:asset.id,name:asset.modelId,label:(DEFENSE_ART_CATALOG[asset.modelId]??SUPPORT_CATALOG[asset.modelId])?.label??asset.modelId,state,siteId:entity?.siteId??null,role,
   entry:entry?`outer ${door(entry.outer,entry.target.outer)} · inner ${door(entry.inner,entry.target.inner)}`:null,
   freight:c&&'freight' in c?`Freight ${door(c.freight,c.freightTarget)}`:null,
   mechanisms:mechanisms.length,scope:entity?.simulationScope??'visual-only'};
 }).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
export function createInfrastructureStatus({owned,selectObject,documentImpl=document}){
 const element=documentImpl.createElement('details');element.open=true;element.dataset.infrastructureStatus='true';
 const title=documentImpl.createElement('summary');
 const note=documentImpl.createElement('p');note.textContent='Each row is one bank-owned instance. Open controls selects it; it does not run an action.';note.style.cssText='color:#b9cbd9;line-height:1.5';
 const table=documentImpl.createElement('table');table.dataset.infrastructureTable='true';table.style.cssText='width:100%;border-collapse:collapse;text-align:left;margin-top:8px';
 const head=documentImpl.createElement('thead'),tr=documentImpl.createElement('tr');
 for(const label of ['Asset / instance','Live state','Actions']){const th=documentImpl.createElement('th');th.textContent=label;th.style.cssText='padding:8px 4px;border-bottom:1px solid #536779';tr.append(th);}head.append(tr);
 const body=documentImpl.createElement('tbody');table.append(head,body);element.append(title,note,table);
 const empty=documentImpl.createElement('p');empty.textContent='No registered infrastructure in your portfolio. Use Place assets to choose from the authored vehicles and infrastructure.';element.append(empty);
 let previous='',lastSnapshot=null;
 function applySnapshot(snapshot){
  lastSnapshot=snapshot;const rows=infrastructureRows(owned,snapshot),signature=JSON.stringify(rows);if(signature===previous)return;previous=signature;
  title.textContent=`My infrastructure & habitat (${rows.length})`;empty.hidden=rows.length>0;body.replaceChildren();
  for(const row of rows){
   const tr=documentImpl.createElement('tr');tr.dataset.assetId=row.id;
   const name=documentImpl.createElement('td'),model=documentImpl.createElement('strong'),uuid=documentImpl.createElement('code'),role=documentImpl.createElement('div');
   model.textContent=row.label;model.style.cssText='display:block;overflow-wrap:anywhere';
   uuid.textContent=row.id;uuid.style.cssText='display:block;font-size:10px;color:#a9c3d6;overflow-wrap:anywhere;margin:5px 0';
   role.textContent=row.role+(row.siteId?' · Site: '+row.siteId:'');role.style.cssText='font-size:11px;color:#c4d2dd;overflow-wrap:anywhere';name.append(model,uuid,role);
   const status=documentImpl.createElement('td'),state=documentImpl.createElement('div');state.textContent=row.state;status.append(state);
   for(const text of [row.entry,row.freight])if(text){const line=documentImpl.createElement('small');line.textContent=text;line.style.display='block';status.append(line);}
   const actions=documentImpl.createElement('td'),button=documentImpl.createElement('button');button.textContent='Open controls';button.title=`Open controls for ${row.name} (${row.id})`;button.dataset.infrastructureId=row.id;button.onclick=()=>selectObject(row.id);actions.append(button);
   for(const cell of [name,status,actions])cell.style.cssText='padding:10px 4px;border-bottom:1px solid #ffffff20;vertical-align:top';tr.append(name,status,actions);body.append(tr);
  }
 }
 applySnapshot(null);
 return {element,applySnapshot,setOwned(next){owned=next;previous='';applySnapshot(lastSnapshot);}};
}
