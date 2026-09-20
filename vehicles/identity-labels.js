import {Vector3} from 'three';

/** Bank identity is presentation data; selecting a label never acquires control. */
export function createVehicleIdentityLabels({getVehicles, terrainRoot, selectVehicle, documentImpl=document}) {
  const layer=documentImpl.createElement('div');
  layer.dataset.vehicleIdentityLabels='true';
  Object.assign(layer.style,{position:'fixed',inset:'0',pointerEvents:'none',zIndex:'1000'});
  documentImpl.body.append(layer);
  const labels=new Map(),point=new Vector3();
  function update(camera,viewport) {
    camera.updateMatrixWorld();terrainRoot.updateWorldMatrix(true,false);
    const seen=new Set();
    for(const vehicle of getVehicles()) {
      seen.add(vehicle.id);
      let label=labels.get(vehicle.id);
      if(!label){
        label=documentImpl.createElement('button');
        label.dataset.vehicleId=vehicle.id;
        Object.assign(label.style,{position:'absolute',pointerEvents:'auto',background:'#10202edb',color:'#fff',border:'1px solid #8099aa',borderRadius:'4px',padding:'4px 7px',font:'11px monospace',whiteSpace:'pre',transform:'translate(-50%, -100%)',cursor:'pointer'});
        label.onclick=()=>selectVehicle(vehicle.id);
        layer.append(label);labels.set(vehicle.id,label);
      }
      const text=`${vehicle.ownerUsername ?? 'Ownership not loaded'} · ${vehicle.terrainAssetId}\n${vehicle.bankAssetId ?? vehicle.id}`;
      if(label.textContent!==text){label.textContent=text;label.title=text;}
      label.style.borderColor=vehicle.selected?'#ffda77':'#8099aa';
      point.set(vehicle.position.x,vehicle.position.y,vehicle.position.z+8).applyMatrix4(terrainRoot.matrixWorld).project(camera);
      const visible=vehicle.loaded&&point.z>=-1&&point.z<=1&&Math.abs(point.x)<=1&&Math.abs(point.y)<=1;
      label.hidden=!visible;
      if(visible){label.style.left=`${viewport.left+(point.x+1)*viewport.width/2}px`;label.style.top=`${viewport.top+(1-point.y)*viewport.height/2}px`;}
    }
    for(const [id,label] of labels)if(!seen.has(id)){label.remove();labels.delete(id);}
  }
  return {update,dispose(){layer.remove();labels.clear();}};
}
