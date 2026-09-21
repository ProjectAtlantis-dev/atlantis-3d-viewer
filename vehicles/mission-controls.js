/** Capability-driven map commands. This module never moves a vehicle or camera. */
export function createMissionControls({element,access,getSelectedVehicleId,isMapMode,pickDestination,pickVehicle,selectVehicle,beforeDispatch,fetchImpl=fetch}){
  if(!access?.controlVehicleId)return {applySnapshot(){},dispose(){}};
  const panel=document.createElement('section');panel.dataset.missionPanel='true';
  Object.assign(panel.style,{position:'fixed',left:'12px',bottom:'55px',zIndex:'1200',maxWidth:'370px',padding:'12px',background:'#10202ee8',color:'white',font:'13px monospace',borderRadius:'8px'});
  const title=document.createElement('strong');title.textContent='VEHICLE MISSION';
  const status=document.createElement('p');status.textContent='Select your vehicle, then right-click a map destination. Shift-right-click retains tile tools.';
  const errors=document.createElement('p');errors.style.color='#ffb8a8';errors.setAttribute('role','alert');
  const selection=document.createElement('button');selection.textContent='Select controlled vehicle';
  selection.onclick=()=>{selectVehicle?.(access.controlVehicleId);errors.textContent='';};
  const buttons=document.createElement('div');panel.append(title,status,errors,selection,buttons);document.body.append(panel);
  let mission=null,busy=false,disposed=false,menu=null;
  async function call(operation,parameters={}){
    const response=await fetchImpl(`/api/simulation/${encodeURIComponent(access.gameId)}/vehicle-control`,{
      method:'POST',redirect:'error',cache:'no-store',headers:{Authorization:`Bearer ${access.token}`,'Content-Type':'application/json'},
      body:JSON.stringify({operation,assetId:access.controlVehicleId,parameters})});
    const data=await response.json();
    if(response.status===403)throw Error('Access denied or session expired. Reopen Terrain/Viewer/open to renew access.');
    if(!response.ok||data.error)throw Error(data.message||data.error||`Command rejected (${response.status})`);
    return data;
  }
  function showError(error){errors.textContent=error.message;}
  async function control(action){
    if(!mission||busy)return;busy=true;errors.textContent='';
    try{mission=await call('mission_control',{missionId:mission.id,action});}catch(error){showError(error);}finally{busy=false;render();}
  }
  const controlButtons=[];
  function render(){
    if(mission)status.textContent=`${mission.leg??'outbound'} · ${mission.status} · ${mission.remainingM.toFixed(1)} m ${['completed','awaiting_task'].includes(mission.status)?'offset · within arrival tolerance':'remaining'}${mission.reason?' · '+mission.reason:''}\n${mission.id}`;
    status.style.whiteSpace='pre-wrap';
    for(const [button,action] of controlButtons)button.disabled=busy||!mission||(['completed','cancelled','failed'].includes(mission.status))||(action==='resume'&&!['paused','blocked'].includes(mission.status))||(action==='pause'&&!['queued','running','awaiting_task'].includes(mission.status))||(action==='complete_task'&&mission.status!=='awaiting_task');
  }
  async function loadCapabilities(){
    const capabilities=await call('capabilities');
    for(const action of capabilities.missionActions??[]){
      const button=document.createElement('button');button.textContent=action==='complete_task'?'Confirm task completed':action;button.style.marginRight='5px';button.onclick=()=>control(action);buttons.append(button);controlButtons.push([button,action]);
    }
    render();return capabilities;
  }
  const available=loadCapabilities().catch(error=>{showError(error);return null;});
  function closeMenu(){menu?.remove();menu=null;}
  async function context(event){
    if(!isMapMode()||event.shiftKey)return;
    const vehicleId=pickVehicle?.(event);
    if(vehicleId)selectVehicle?.(vehicleId);
    if(getSelectedVehicleId()!==access.controlVehicleId)return;
    const destination=pickDestination(event);if(!destination)return;
    event.preventDefault();event.stopImmediatePropagation();closeMenu();
    const capabilities=await available;if(disposed||!capabilities)return;
    menu=document.createElement('div');menu.dataset.vehicleActionMenu='true';menu.setAttribute('role','menu');
    Object.assign(menu.style,{position:'fixed',left:`${Math.min(event.clientX,innerWidth-180)}px`,top:`${Math.min(event.clientY,innerHeight-100)}px`,zIndex:'1300',background:'#10202e',padding:'8px'});
    for(const action of capabilities.actions??[]){
      if(action.destination!=='latlon')continue;
      const button=document.createElement('button');button.textContent=action.label;
      const requestId=crypto.randomUUID();
      button.onclick=async()=>{
        if(busy)return;busy=true;button.disabled=true;errors.textContent='';status.textContent='Submitting mission…';
        try{await beforeDispatch?.(access.controlVehicleId);mission=await call(action.id,{destination,requestId});closeMenu();}
        catch(error){showError(error);button.disabled=false;}finally{busy=false;}
        render();
      };menu.append(button);
    }
    const close=document.createElement('button');close.textContent='Close';close.onclick=closeMenu;menu.append(close);document.body.append(menu);
  }
  element.addEventListener('contextmenu',context,true);
  function keydown(event){if(event.key==='Escape')closeMenu();}
  window.addEventListener('keydown',keydown);
  return {applySnapshot(snapshot){const vehicle=snapshot.controlledVehicles?.find(v=>v.id===access.controlVehicleId);if(vehicle){mission=vehicle.mission;render();}},
    dispose(){disposed=true;element.removeEventListener('contextmenu',context,true);window.removeEventListener('keydown',keydown);closeMenu();panel.remove();}};
}
