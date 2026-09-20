import {createDraggablePanel} from '../draggable-panel.js';

/** Fleet rows combine catalog identity with authoritative controller snapshots. */
export function fleetRows(vehicles, snapshot, ownedIds) {
 const controlled=new Map((snapshot?.controlledVehicles??[]).map(v=>[v.id,v]));
 return vehicles.filter(v=>ownedIds.has(v.bankAssetId)).map(v=>{
  const state=controlled.get(v.bankAssetId??v.id),mission=state?.mission;
  return {id:v.id,uuid:v.bankAssetId??null,name:v.terrainAssetId,
   state:mission?.status??state?.controlStatus??(snapshot?'not-attached':'unavailable'),
   leg:mission?.leg??(mission?'outbound':null),remainingM:mission?.remainingM??null,
   phase:state?.flightPhase??null,missionId:mission?.id??null,reason:mission?.reason??null};
 }).sort((a,b)=>a.name.localeCompare(b.name));
}

export function createDemoStatusPanel({documentImpl=document,getVehicles,selectVehicle,ownedIds=new Set(),authorized=false}={}) {
 const panel=documentImpl.createElement('section');panel.dataset.demoStatus='true';
 panel.setAttribute('aria-label','Fleet and simulation state');
 Object.assign(panel.style,{position:'fixed',right:'12px',top:'65px',zIndex:'1100',width:'min(520px, calc(100vw - 24px))',background:'#10202ef2',color:'#fff',border:'1px solid #536779',borderRadius:'6px',font:'12px monospace'});
 const header=documentImpl.createElement('div');header.style.cssText='display:flex;align-items:center;justify-content:space-between;padding:9px 12px;gap:12px';
 const title=documentImpl.createElement('span');title.textContent='My vehicles & drones';
 const toggle=documentImpl.createElement('button');toggle.textContent='Collapse';toggle.setAttribute('aria-expanded','true');
 header.append(title,toggle);
 const body=documentImpl.createElement('div');body.style.cssText='padding:0 12px 12px;max-height:55vh;overflow:auto;overscroll-behavior:contain';
 const freshness=documentImpl.createElement('div');freshness.style.cssText='padding:3px 0 9px;color:#b9cbd9';freshness.textContent='Waiting for server state';
 const table=documentImpl.createElement('table');table.dataset.fleetTable='true';table.style.cssText='width:100%;border-collapse:collapse;text-align:left';
 const head=documentImpl.createElement('thead'),headRow=documentImpl.createElement('tr');
 for(const text of ['Vehicle','State','Leg','Remaining']){const th=documentImpl.createElement('th');th.textContent=text;th.scope='col';th.style.cssText='padding:6px 5px;border-bottom:1px solid #536779';headRow.append(th);}
 head.append(headRow);const tbody=documentImpl.createElement('tbody');table.append(head,tbody);
 const detail=documentImpl.createElement('pre');detail.dataset.fleetDetail='true';detail.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;padding:8px;background:#ffffff0a';detail.textContent='Select a vehicle for its UUID and mission details.';
 const extra=documentImpl.createElement('details'),extraTitle=documentImpl.createElement('summary'),extraBody=documentImpl.createElement('pre');
 extraTitle.textContent='Defense & habitat';extraBody.style.whiteSpace='pre-wrap';extra.append(extraTitle,extraBody);
 body.append(freshness,table,detail,extra);panel.append(header,body);documentImpl.body.append(panel);
 const drag=createDraggablePanel({panel,handle:header,storageKey:'atlantis-panel:fleet',windowRef:documentImpl.defaultView});
 let open=true,selected=null,lastSnapshot=null,lastUpdate=null,lastSignature='';
 const elements=new Map();
 function setOpen(){body.hidden=!open;toggle.textContent=open?'Collapse':'Expand';toggle.setAttribute('aria-expanded',String(open));}
 toggle.onclick=()=>{open=!open;setOpen();};
 if(!authorized){
  body.replaceChildren();
  const message=documentImpl.createElement('p');message.textContent='Your fleet is not connected to this viewer. Open a viewer link from Terrain/Viewer/link in MCP to load your registered vehicles.';
  body.append(message);title.textContent='My vehicles & drones · not connected';
  return {applySnapshot(){},dispose(){drag.dispose();panel.remove();}};
 }
 header.onclick=event=>{if(event.target.closest('button')||drag.consumeClick())return;open=!open;setOpen();};
 function showDetails(rows){
  const row=rows.find(r=>r.id===selected);if(!row)return;
  detail.textContent=[row.name,`UUID: ${row.uuid??'Not registered in this view'}`,
   `State: ${row.state}`,`Leg: ${row.leg??'—'}`,`Flight phase: ${row.phase??'—'}`,
   `Mission: ${row.missionId??'—'}`,`Reason: ${row.reason??'—'}`].join('\n');
 }
 function render(){
  const rows=fleetRows(getVehicles(),lastSnapshot,ownedIds),signature=JSON.stringify(rows);
  if(signature===lastSignature)return;lastSignature=signature;
  title.textContent=`My vehicles & drones (${rows.length})`;
  const ids=new Set(rows.map(r=>r.id));for(const [id,item] of elements)if(!ids.has(id)){item.tr.remove();elements.delete(id);}
  for(const row of rows){
   let item=elements.get(row.id);
   if(!item){const tr=documentImpl.createElement('tr'),cells=Array.from({length:4},()=>documentImpl.createElement('td'));
    cells.forEach(c=>{c.style.cssText='padding:7px 5px;border-bottom:1px solid #ffffff18';tr.append(c);});
    const button=documentImpl.createElement('button');button.style.cssText='background:none;border:0;color:#9bd7ff;text-decoration:underline;cursor:pointer;padding:0;font:inherit;text-align:left';cells[0].append(button);
    button.onclick=()=>{selected=row.id;selectVehicle(row.id);showDetails(fleetRows(getVehicles(),lastSnapshot,ownedIds));};
    item={tr,cells,button};elements.set(row.id,item);
   }
   item.button.textContent=row.name;item.cells[1].textContent=row.state;item.cells[2].textContent=row.leg??'—';item.cells[3].textContent=row.remainingM===null?'—':`${row.remainingM.toFixed(1)} m`;
   item.cells[1].style.color=['blocked','cancelled'].includes(row.state)?'#ffb49f':row.state==='awaiting_task'?'#ffe19a':'#fff';
   tbody.append(item.tr);
  }
  if(selected&&!ids.has(selected)){selected=null;detail.textContent='Select a vehicle for details.';}
  showDetails(rows);
 }
 function applySnapshot(snapshot){
  lastSnapshot=snapshot;lastUpdate=Date.now();render();
  const lines=['SIMULATED LAYERED DEFENSE',snapshot.automaticDefense?'Automatic engagement enabled':'Manual engagement authorization','Upper → middle → point → directed energy'];
  for(const t of (snapshot.targets??[]).slice(-4))lines.push(`${t.label??t.id}: ${t.status}`);
  for(const e of (snapshot.engagements??[]).slice(-3))lines.push(`${e.layerId}: ${e.status}`);
  if(!(snapshot.targets??[]).length)lines.push('Waiting for a test threat');
  lines.push('','HABITAT ACCESS');
  for(const entity of snapshot.infrastructure??[]){const c=entity.componentState;if(!c)continue;const entry=c.entry??c;
   if(typeof entry.outer==='number')lines.push(`${entity.modelId}\n  outer ${Math.round(entry.outer*100)}% · inner ${Math.round(entry.inner*100)}%`);}
  const text=lines.join('\n');if(extraBody.textContent!==text)extraBody.textContent=text;
  updateFreshness();
 }
 function updateFreshness(){
  if(lastUpdate===null){freshness.textContent='Waiting for server state';return;}
  const age=Math.floor((Date.now()-lastUpdate)/1000);
  freshness.textContent=age>=5?`Updates stale · last received ${age}s ago · showing last known state`:`Live server state · tick ${lastSnapshot.tick}`;
 }
 render();const timer=setInterval(updateFreshness,1000);
 return {applySnapshot,dispose(){clearInterval(timer);drag.dispose();panel.remove();}};
}
