import * as THREE from 'three';
import {vehicleLatLonToLocal} from '../terrain-vehicle.js';

/** Physical players are distinct from spectator cameras. No client pose integration. */
export function createPlayerPresence({terrainRoot,access,anchorLat,anchorLon,requestRender=()=>{}}){
  const root=new THREE.Group();root.name='authoritative-players';terrainRoot.add(root);
  const markers=new Map();let snapshot,lease,sequence=0,busy=false,active=false,disposed=false;
  const direction={east:0,north:0};
  const panel=document.createElement('details');panel.open=true;
  panel.style.cssText='position:fixed;left:12px;bottom:50px;z-index:1000;background:#10202eee;color:white;padding:12px;max-width:320px;font:13px sans-serif';
  const title=document.createElement('summary');title.textContent='Physical player • server controlled';panel.append(title);
  const status=document.createElement('pre');status.style.whiteSpace='pre-wrap';panel.append(status);
  async function call(operation,parameters={}){
    const response=await fetch(`/api/simulation/${encodeURIComponent(access.gameId)}/player-control`,{
      method:'POST',headers:{Authorization:`Bearer ${access.token}`,'Content-Type':'application/json'},
      body:JSON.stringify({operation,parameters}),cache:'no-store',redirect:'error'});
    const result=await response.json();if(!response.ok)throw Error(result.error??`Player command ${response.status}`);return result;
  }
  function button(label,handler){const b=document.createElement('button');b.textContent=label;b.onclick=()=>void Promise.resolve().then(handler).catch(e=>{status.textContent=e.message;});panel.append(b);return b;}
  async function release(){active=false;direction.east=direction.north=0;if(busy)return;
    if(lease){const old=lease;lease=null;await call('release',{leaseId:old.id});}}
  if(access?.controlPlayerId){
    document.body.append(panel);
    button('Enter player',async()=>{if(busy||active)return;busy=true;try{await call('attach');lease=await call('claim');sequence=lease.sequence;active=true;}finally{busy=false;if(disposed)await release();}});
    button('Release',release);
    for(const [label,east,north] of [['West',-1,0],['North',0,1],['South',0,-1],['East',1,0]]){
      const b=button(label,()=>{});b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);direction.east=east;direction.north=north;};
      b.onpointerup=b.onpointercancel=()=>{direction.east=direction.north=0;};
    }
    const select=document.createElement('select');panel.append(select);
    button('Request entry',async()=>{
      if(!active||!lease)throw Error('Enter player first');
      const door=snapshot?.infrastructure.find(e=>e.id===select.value);
      if(!door)throw Error('Select an airlock');
      const result=await call('requestEntry',{leaseId:lease.id,airlockId:door.id,expectedRevision:door.componentState.revision});
      status.textContent=JSON.stringify(result,null,2);
    });
    button('Action status',async()=>{status.textContent=JSON.stringify(await call('action'),null,2);});
    panel.updateDoors=()=>{
      const ids=(snapshot?.infrastructure??[]).filter(e=>e.componentState?.outer!==undefined);
      if(select.dataset.ids===JSON.stringify(ids.map(e=>e.id)))return;
      select.dataset.ids=JSON.stringify(ids.map(e=>e.id));select.replaceChildren();
      for(const door of ids){const option=document.createElement('option');option.value=door.id;option.textContent=door.id;select.append(option);}
    };
  }
  const blur=()=>void release().catch(e=>{status.textContent=e.message;});window.addEventListener('blur',blur);
  const timer=setInterval(async()=>{
    if(!active||busy||!lease||disposed)return;busy=true;
    try{await call('move',{leaseId:lease.id,sequence:++sequence,...direction,durationMs:350});}
    catch(e){active=false;lease=null;status.textContent=e.message;}
    finally{busy=false;if(!active)await release().catch(()=>{});}
  },150);
  return {
    applyAuthoritativeSnapshot(value){
      snapshot=value;const seen=new Set();
      const offset=Number.isFinite(anchorLat)&&value.origin?vehicleLatLonToLocal(value.origin.latitude,value.origin.longitude,anchorLat,anchorLon):{x:0,y:0};
      for(const p of value.players??[]){
        seen.add(p.id);let mesh=markers.get(p.id);
        if(!mesh){mesh=new THREE.Mesh(new THREE.CapsuleGeometry(.3,1.1,4,8),new THREE.MeshStandardMaterial({color:0x35d6c5}));mesh.rotation.x=Math.PI/2;mesh.userData.playerId=p.id;root.add(mesh);markers.set(p.id,mesh);}
        mesh.position.set(offset.x+p.position.x,offset.y+p.position.y,(value.origin?.altitudeM??0)+p.position.z+.85);
        mesh.material.color.set(p.fresh?0x35d6c5:0x777777);
        if(p.id===access?.controlPlayerId)title.textContent=`Player ${p.fresh?'present':'stale'} • ${p.position.x.toFixed(1)}, ${p.position.y.toFixed(1)} m`;
      }
      for(const [id,mesh] of markers)if(!seen.has(id)){root.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();markers.delete(id);}
      panel.updateDoors?.();requestRender();
    },
    dispose(){disposed=true;clearInterval(timer);window.removeEventListener('blur',blur);void release().catch(()=>{});panel.remove();root.removeFromParent();for(const mesh of markers.values()){mesh.geometry.dispose();mesh.material.dispose();}},
  };
}
