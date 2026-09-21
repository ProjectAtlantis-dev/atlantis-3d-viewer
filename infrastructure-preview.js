import {createEquipmentWorkshop} from './equipment-workshop.js';
import * as THREE from 'three';
import {updateFinnishTracked} from './vehicles/finnish-tracked.ts';
import {bakeTrackedReviewClip} from './vehicles/tracked-export.ts';
import {updateServiceDoor} from './buildings/service-door-animation.ts';
import {FUTURE_CITY_CATALOG} from './buildings/future-city-catalog.js';
import {setCityLighting} from './buildings/city-environment-systems.ts';
import {updateCityFans} from './buildings/city-upper-circulation.ts';
import {commandAirlock,updateAirlock} from './buildings/airlock-animation.js';
import {setLandingRamp} from './vehicles/landing-craft.ts';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { INFRASTRUCTURE_IDS as SITE_IDS,createInfrastructureModel } from './buildings/infrastructure.ts';
import { DEFENSE_ART_CATALOG,DEFENSE_EQUIPMENT_IDS,createDefenseEquipment } from './defense/defense-equipment.ts';
import {COMMUNICATIONS_CATALOG,COMMUNICATIONS_IDS,createCommunicationsModel} from './communications/models.ts';
import {INFRASTRUCTURE_MODEL_IDS as INFRASTRUCTURE_IDS,createRegisteredInfrastructure} from './infrastructure-registry.ts';
import {SUPPORT_CATALOG} from './defense/support-catalog.js';
import {applyArchitecturalSurfaces} from './buildings/architectural-surfaces.js';
import {fitReviewBounds} from './buildings/review-camera-framing.js';
import {motionReview,advancePreviewMotion} from './defense/equipment-motion-review.js';
import {setPreviewElevation} from './defense/preview-collision.js';
import {updateCoasterAnimation} from './vehicles/coaster-animation.js';

const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#71818e');
const pmrem=new THREE.PMREMGenerator(renderer),studio=new RoomEnvironment();
scene.environment=pmrem.fromScene(studio,.04).texture;studio.dispose();pmrem.dispose();
scene.environmentIntensity=.35;
const camera=new THREE.PerspectiveCamera(42,innerWidth/innerHeight,.05,500);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;
const hemisphere=new THREE.HemisphereLight('#e3efff','#544f43',.9);scene.add(hemisphere);
const sun=new THREE.DirectionalLight('#fff0d5',2);sun.position.set(25,40,20);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.025;scene.add(sun);scene.add(sun.target);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(300,300),new THREE.MeshStandardMaterial({color:'#667271',roughness:1}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.025;floor.receiveShadow=true;scene.add(floor);
const select=document.querySelector('#asset');
document.querySelector('#greenhouseCutaway').parentElement.lastChild.textContent=' Building envelope cutaway';
const utilityView=document.createElement('option');utilityView.value='utilities';utilityView.textContent='Water, power and workshop';document.querySelector('#demoView').append(utilityView);
for(const id of INFRASTRUCTURE_IDS){const option=document.createElement('option');option.value=id;option.textContent=FUTURE_CITY_CATALOG[id]?.label??SUPPORT_CATALOG[id]?.label??COMMUNICATIONS_CATALOG[id]?.label??DEFENSE_ART_CATALOG[id]?.label??id.replaceAll('-',' ');select.append(option);}
let model,pivot,envelope,loadToken=0,airlocks=[],serviceDoors=[];
const trackedControls=document.createElement('div');trackedControls.hidden=true;
const trackedInputs={};
for(const [key,title,min,max,value] of [['speed','Track speed',-2,2,1],['steering','Steering',-1,1,0],['lift','Plow lift',0,1,0],['angle','Plow angle',-1,1,0],['payout','Recovery cable payout',0,1,0]]){
 const label=document.createElement('label');label.textContent=title;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=.01;input.value=value;input.id=`tracked-${key}`;label.append(input);trackedControls.append(label);trackedInputs[key]=input;
}
document.querySelector('aside').append(trackedControls);
const trackedRear=document.createElement('button');trackedRear.id='tracked-rear';trackedRear.textContent='Inspect rear equipment';trackedControls.append(trackedRear);
trackedRear.onclick=()=>{
 if(!model?.userData.trackedRig)return;
 model.updateMatrixWorld(true);const mission=model.getObjectByName(`mission-${model.userData.role}`)??model;
 const bounds=new THREE.Box3().setFromObject(mission),center=bounds.getCenter(new THREE.Vector3());
 controls.target.copy(center);camera.position.copy(center).add(new THREE.Vector3(4,2.5,-5));controls.update();
};
const freightControls=document.createElement('div'),freightSelect=document.createElement('select'),freightButton=document.createElement('button');
freightButton.textContent='Open freight doors (preview)';freightControls.append(freightSelect,freightButton);document.querySelector('aside').append(freightControls);
function owningFacility(object){for(let p=object;p;p=p.parent)if(p.userData.serviceDoor)return p;return null;}
freightSelect.onchange=()=>{freightButton.textContent=serviceDoors[Number(freightSelect.value)]?.userData.serviceDoor.target?'Close freight doors (preview)':'Open freight doors (preview)';};
freightButton.onclick=()=>{
 const door=serviceDoors[Number(freightSelect.value)];if(!door)return;
 const opening=door.userData.serviceDoor.target===0;let entryBusy=false;
 door.traverse(o=>{const s=o.userData.airlock;if(s&&[s.pose.outer,s.pose.inner,s.target.outer,s.target.inner].some(n=>n>0))entryBusy=true;});
 if(opening&&entryBusy){freightButton.textContent='Close entry doors and wait first';return;}
 document.querySelector('#animate').checked=false;door.userData.serviceDoor.target=opening?1:0;freightSelect.onchange();
};
const selectedAirlock=()=>airlocks[Number(document.querySelector('#selectedAirlock').value)||0];
function refreshAirlockControls(){const a=selectedAirlock();document.querySelector('#airlockControls').hidden=!a;document.querySelector('#deconCycle').hidden=!a?.userData.airlock.decon;airlockMessage='';}
function updateEnvelope(){
  if(envelope){scene.remove(envelope);envelope.geometry.dispose();envelope.material.dispose();envelope=null;}
  const pad=model?.userData.landingSurface;
  if(!pad||!document.querySelector('#envelope').checked)return;
  const a=pad.aircraftEnvelope,geometry=new THREE.BoxGeometry(a.width,a.height,a.length);
  envelope=new THREE.LineSegments(new THREE.EdgesGeometry(geometry),new THREE.LineBasicMaterial({color:'#e9ae43',transparent:true,opacity:.8}));geometry.dispose();
  envelope.position.y=pad.center[1]+a.height/2;scene.add(envelope);
}
async function load(id){
  const token=++loadToken;
  window.__ready=false;
  document.querySelector('#stats').textContent='Loading model and materials…';
  const next=createRegisteredInfrastructure(id,{padSizeMeters:Number(document.querySelector('#padSize').value)});
  await applyArchitecturalSurfaces(next);
  if(token!==loadToken){next.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});return;}
  if(model){scene.remove(model);model.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});}
  model=next;scene.add(model);model.updateMatrixWorld(true);updateEnvelope();
  trackedControls.hidden=!model.userData.trackedRig;for(const key of ['lift','angle'])trackedInputs[key].parentElement.hidden=!model.userData.plow;
  trackedInputs.payout.parentElement.hidden=!model.userData.recovery;
  for(const [key,input] of Object.entries(trackedInputs))input.value=key==='speed'?1:0;
  serviceDoors=[];model.traverse(o=>{if(o.userData.serviceDoor)serviceDoors.push(o);});freightControls.hidden=!serviceDoors.length;freightSelect.replaceChildren();
  serviceDoors.forEach((o,i)=>{const option=document.createElement('option');option.value=i;option.textContent=FUTURE_CITY_CATALOG[o.name]?.label??o.name;freightSelect.append(option);});freightButton.textContent='Open freight doors (preview)';
  document.querySelector('#cityFanControls').hidden=!model.getObjectByName('upper-circulation');document.querySelector('#cityFans').checked=true;
  airlocks=[];model.traverse(o=>{if(o.userData.airlock)airlocks.push(o);});
  const chamberSelect=document.querySelector('#selectedAirlock');chamberSelect.replaceChildren();
  airlocks.forEach((o,i)=>{const option=document.createElement('option');option.value=i;option.textContent=o.name.startsWith('demo-')?o.name.replaceAll('demo-','').replaceAll('-',' '):(FUTURE_CITY_CATALOG[o.userData.modelId]?.label??o.name);chamberSelect.append(option);});
  document.querySelector('#airlockSelection').hidden=airlocks.length<2;refreshAirlockControls();
  document.querySelector('#demoControls').hidden=!model.userData.inspectionViews;
  const viewSelect=document.querySelector('#demoView');
  viewSelect.querySelector('[value="interior"]').textContent=model.userData.lifeSupport?'Process hall interior':'Civic dome interior';
  for(const option of viewSelect.options){option.hidden=!model.userData.inspectionViews?.[option.value];option.disabled=option.hidden;}
  if(model.userData.inspectionViews)viewSelect.value=Object.keys(model.userData.inspectionViews)[0];
  document.querySelector('#greenhouseCutaway').checked=false;
  document.querySelector('#airlockCutaway').checked=false;document.querySelector('#airlockStatus').textContent='';
  document.querySelector('#cityControls').hidden=!model.getObjectByName('city-environment-systems');
  document.querySelector('#cityNight').checked=false;document.querySelector('#cityLights').checked=true;document.querySelector('#cityShell').checked=true;updateCityReview();
  const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  floor.scale.setScalar(Math.max(1,Math.max(size.x,size.z)/220));floor.position.x=center.x;floor.position.z=center.z;
  floor.position.y=model.userData.terrainSource?Math.min(-.025,bounds.min.y-.2):-.025;
  const radius=Math.max(size.length()/2,1),distance=radius/Math.sin(THREE.MathUtils.degToRad(camera.fov/2))*1.15;
  const panelRight=innerWidth>800?document.querySelector('aside').getBoundingClientRect().right:0;
  camera.position.copy(fitReviewBounds(bounds,new THREE.Vector3(.8,.65,1),camera.fov,(innerWidth-panelRight-24)/innerHeight,1.15));
  camera.near=FUTURE_CITY_CATALOG[id]?Math.max(.1,radius*.003):.02;camera.far=distance+radius*10;
  if(panelRight)camera.setViewOffset(innerWidth,innerHeight,-panelRight/2,0,innerWidth,innerHeight);else camera.clearViewOffset();
  camera.updateProjectionMatrix();controls.target.copy(center);controls.update();
  sun.target.position.copy(center);sun.position.copy(center).add(new THREE.Vector3(radius,2*radius,radius));
  const extent=radius*1.5;Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.1,far:radius*8});sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=Math.max(.025,radius*.001);sun.shadow.bias=-.00015;
  pivot=model.userData.articulation?model.getObjectByName(model.userData.articulation):null;
  const reference=FUTURE_CITY_CATALOG[id]??SUPPORT_CATALOG[id]??COMMUNICATIONS_CATALOG[id]??DEFENSE_ART_CATALOG[id];
  document.querySelector('#description').textContent=reference?.description??'';
  const referenceLink=document.querySelector('#reference');referenceLink.hidden=!reference?.reference;
  if(reference?.reference)referenceLink.href=reference.reference;
  const motion=motionReview(id);
  document.querySelector('#marineControls').hidden=!model.userData.propulsionRig;
  document.querySelector('#rampControls').hidden=!model.userData.rampRig;
  document.querySelector('#ramp').value='0';
  document.querySelector('#throttle').value='.5';document.querySelector('#rudder').value='0';
  document.querySelector('#motionNote').textContent=airlocks.length?'Animated airlocks: select a chamber below. Preview interlocks are independent; persistent server controls are not implemented.':motion.note;
  const animate=document.querySelector('#animate');animate.checked=false;animate.disabled=!(motion.autoDemo||airlocks.length);
  document.querySelector('#yawControls').hidden=!motion.manualYaw;
  document.querySelector('#yaw').value=String(pivot?THREE.MathUtils.radToDeg(pivot.rotation.y):0);
  document.querySelector('#elevationControls').hidden=!motion.manualPitch;
  const elevation=model.getObjectByName(model.userData.elevationNode);
  if(elevation)document.querySelector('#elevation').value=String(-THREE.MathUtils.radToDeg(elevation.rotation.x));
  let triangles=0,meshes=0;model.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
  document.querySelector('#stats').textContent=`${meshes} meshes · ${triangles.toLocaleString()} triangles · ${size.x.toFixed(1)} × ${size.y.toFixed(1)} × ${size.z.toFixed(1)} m`;
  const pad=model.userData.landingSurface;
  document.querySelector('#padControls').hidden=!pad;
  if(pad)document.querySelector('#stats').textContent+=` · Landing surface ${pad.width} × ${pad.length} m · V-22 envelope 25.8 × 17.5 m · ${pad.clearanceMeters} m game clearance at any heading`;
  select.value=id;const url=new URL(location.href);url.searchParams.set('model',id);history.replaceState(null,'',url);window.__ready=true;
}
const showError=e=>{document.querySelector('#stats').textContent=e.message;console.error(e);};
select.onchange=()=>load(select.value).catch(showError);
document.querySelector('#yaw').oninput=e=>{
  if(pivot&&motionReview(model.userData.modelId).manualYaw)pivot.rotation.y=THREE.MathUtils.degToRad(Number(e.target.value));
  const dome=model?.getObjectByName(model.userData.domeNode);if(dome&&pivot)dome.rotation.y=pivot.rotation.y;
};
document.querySelector('#elevation').oninput=e=>{
  const accepted=setPreviewElevation(model,Number(e.target.value));
  if(accepted!==null)e.target.value=String(accepted);
};
document.querySelector('#rudder').oninput=()=>{if(model?.userData.propulsionRig)updateCoasterAnimation(model,{rudder:Number(document.querySelector('#rudder').value)});};
document.querySelector('#sternView').onclick=()=>{
 if(!model?.userData.propulsionRig)return;
 camera.position.fromArray(model.userData.inspection?.stern??[4.8,2.6,-24]);controls.target.fromArray(model.userData.inspection?.sternTarget??[0,1.2,-17.1]);camera.near=.02;camera.updateProjectionMatrix();controls.update();
};
document.querySelector('#bridgeView').onclick=()=>{
 if(!model?.userData.propulsionRig)return;
 camera.position.fromArray(model.userData.inspection?.bridge??[13,10,-2]);controls.target.fromArray(model.userData.inspection?.bridgeTarget??[2.8,6.6,-9.3]);camera.near=.02;camera.updateProjectionMatrix();controls.update();
};
document.querySelector('#ramp').oninput=e=>{if(model?.userData.rampRig)setLandingRamp(model,Number(e.target.value));};
function updateCityReview(){
 const night=document.querySelector('#cityNight').checked;
 sun.intensity=night?.015:2;hemisphere.intensity=night?.035:.9;scene.environmentIntensity=night?.025:.35;scene.background.set(night?'#060e1c':'#71818e');
 if(!model)return;setCityLighting(model,document.querySelector('#cityLights').checked);
 model.traverse(o=>{if(o.parent?.name==='city-dome'&&(o.isMesh||o.name==='portal-collar'))o.visible=document.querySelector('#cityShell').checked;});
}
for(const id of ['cityNight','cityLights','cityShell'])document.querySelector(`#${id}`).onchange=updateCityReview;
document.querySelector('#cityInterior').onclick=()=>{camera.position.set(85,16,205);controls.target.set(0,50,0);camera.near=.15;camera.updateProjectionMatrix();controls.update();};
document.querySelector('#selectedAirlock').onchange=()=>{refreshAirlockControls();document.querySelector('#airlockCutaway').checked=false;model.traverse(o=>{if(o.name==='airlock-shell')o.visible=true;});};
document.querySelector('#greenhouseCutaway').onchange=e=>{model?.traverse(o=>{if(['greenhouse-envelope','residential-envelope','utility-envelope'].includes(o.name))o.visible=!e.target.checked;});};
document.querySelector('#visitDemoView').onclick=()=>{const v=model?.userData.inspectionViews?.[document.querySelector('#demoView').value];if(!v)return;camera.position.fromArray(v.eye);controls.target.fromArray(v.target);camera.near=.08;camera.updateProjectionMatrix();controls.update();};
document.querySelector('#inspectSelectedAirlock').onclick=()=>{const chamber=selectedAirlock();if(!chamber)return;const a=chamber.userData.airlock;camera.position.copy(chamber.localToWorld(new THREE.Vector3(a.opening+5,5,a.length/2+13)));controls.target.copy(chamber.localToWorld(new THREE.Vector3(0,2,a.length/2)));camera.near=.05;camera.updateProjectionMatrix();controls.update();};
let airlockMessage='';
for(const button of document.querySelectorAll('[data-airlock]'))button.onclick=()=>{
 document.querySelector('#animate').checked=false;
 try{const facility=owningFacility(selectedAirlock()),s=facility?.userData.serviceDoor;
  if(button.dataset.airlock!=='close'&&s&&(s.pose>0||s.target>0))throw Error('Close freight doors and wait first');
  commandAirlock(selectedAirlock(),button.dataset.airlock);airlockMessage='';}catch(error){airlockMessage=error.message;}
};
document.querySelector('#airlockCutaway').onchange=e=>{const shell=selectedAirlock()?.getObjectByName('airlock-shell');if(shell)shell.visible=!e.target.checked;};
document.querySelector('#airlockInterior').onclick=()=>{
 const chamber=selectedAirlock(),a=chamber?.userData.airlock;if(!a)return;
 camera.position.copy(chamber.localToWorld(new THREE.Vector3(0,Math.min(2,a.height*.45),a.length*.32)));controls.target.copy(chamber.localToWorld(new THREE.Vector3(a.opening*.6,a.height*.65,-a.length*.1)));camera.near=.02;camera.updateProjectionMatrix();controls.update();
};
document.querySelector('#inspectCityFan').onclick=()=>{
 const upper=model?.getObjectByName('upper-circulation');if(!upper)return;
 const p=new THREE.Vector3(...upper.userData.fans[0].position);upper.localToWorld(p);
 camera.position.copy(p).add(new THREE.Vector3(11,-7,13));controls.target.copy(p);camera.near=.05;camera.updateProjectionMatrix();controls.update();
};
document.querySelector('#inspectCityGallery').onclick=()=>{
 const upper=model?.getObjectByName('upper-circulation');if(!upper)return;
 const p=new THREE.Vector3(Math.sin(Math.PI/20)*180,126.5,Math.cos(Math.PI/20)*180);upper.localToWorld(p);
 camera.position.copy(p).add(new THREE.Vector3(10,7,-12));controls.target.copy(p);camera.near=.05;camera.updateProjectionMatrix();controls.update();
};
document.querySelector('#envelope').onchange=updateEnvelope;
document.querySelector('#padSize').onchange=()=>load(select.value).catch(showError);
for(const [selector,delta] of [['#previous',-1],['#next',1]])document.querySelector(selector).onclick=()=>load(INFRASTRUCTURE_IDS[(INFRASTRUCTURE_IDS.indexOf(select.value)+delta+INFRASTRUCTURE_IDS.length)%INFRASTRUCTURE_IDS.length]).catch(showError);
window.exportReviewGlb=async()=>{
  const snapshot=model.clone(true);
  if(snapshot.userData.trackedRig)bakeTrackedReviewClip(snapshot);
  snapshot.traverse(o=>{if(o.userData.serviceDoor){o.userData.serviceDoor.pose=0;o.userData.serviceDoor.target=0;updateServiceDoor(o,0);}});
  snapshot.traverse(o=>{if(['airlock-shell','greenhouse-envelope','residential-envelope','utility-envelope'].includes(o.name))o.visible=true;});
  const data=await new GLTFExporter().parseAsync(snapshot,{binary:true,animations:snapshot.animations});
  const url=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'})),a=document.createElement('a');
  a.href=url;a.download=`${select.value}.glb`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return data.byteLength;
};
document.querySelector('#export').onclick=()=>window.exportReviewGlb();
const workshop=createEquipmentWorkshop({getModel:()=>model,loadModel:load,onError:showError});
if(workshop.active){
 await workshop.connect();
 for(const selector of ['#asset','#previous','#next','#animate','#yawControls','#elevationControls','#marineControls','#rampControls','#cityFanControls','#cityLights','#airlockControls','#padControls']){const element=document.querySelector(selector);if(element)element.hidden=true;}
 trackedControls.hidden=true;freightControls.hidden=true;
 document.querySelector('#motionNote').textContent='Connected bank-owned instance. Use the function panel; displayed poses come from the server. Camera/cutaway controls are local inspection tools.';
}else{
 const requested=new URLSearchParams(location.search).get('model');load(INFRASTRUCTURE_IDS.includes(requested)?requested:INFRASTRUCTURE_IDS[0]).catch(showError);
}

window.__infraReview={getModel:()=>model,getCamera:()=>camera,getRenderer:()=>renderer};
const clock=new THREE.Clock();renderer.setAnimationLoop(()=>{
 const dt=Math.min(clock.getDelta(),.1),demo=document.querySelector('#animate').checked;
 if(workshop.active){workshop.apply();controls.update();renderer.render(scene,camera);return;}
 if(model)updateCityFans(model,dt,document.querySelector('#cityFans').checked);
 if(model?.userData.trackedRig)updateFinnishTracked(model,dt,demo?Number(trackedInputs.speed.value):0,Number(trackedInputs.steering.value),Number(trackedInputs.lift.value),Number(trackedInputs.angle.value),Number(trackedInputs.payout.value));
 for(const chamber of airlocks){const s=owningFacility(chamber)?.userData.serviceDoor;updateAirlock(chamber,dt,demo&&!(s&&(s.pose>0||s.target>0)));}
 for(const door of serviceDoors)updateServiceDoor(door,dt);
 if(airlocks.length){const p=selectedAirlock().userData.airlock.pose;document.querySelector('#airlockStatus').textContent=airlockMessage||`Outside ${Math.round(p.outer*100)}% · Inside ${Math.round(p.inner*100)}% · ${p.processing?'Illustrative cycle active':'Idle — not a chemical safety indication'}`;}
 else if(model?.userData.propulsionRig)updateCoasterAnimation(model,{dt,throttle:demo?Number(document.querySelector('#throttle').value):0,rudder:Number(document.querySelector('#rudder').value)});
 else if(model)advancePreviewMotion(model,dt,demo);
 controls.update();renderer.render(scene,camera);
});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
