import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createTerrainVehicleSystemFromAssets} from './vehicles/terrain-vehicle-system.js';
import {createServerControlClient} from './vehicles/server-control-client.js';
import {consumeViewerAccess} from './defense/viewer-access.js';

const access=consumeViewerAccess(location,history);
if(!access)throw Error('Open this view using an issued simulation capability');
const scene=new THREE.Scene();scene.background=new THREE.Color('#607787');
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.1,2000);camera.up.set(0,0,1);camera.position.set(18,-24,15);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(0,0,1.5);
scene.add(new THREE.HemisphereLight(0xcbeaff,0x626456,3));
const sun=new THREE.DirectionalLight(0xffffff,3);sun.position.set(50,-30,70);scene.add(sun);
const terrainRoot=new THREE.Group();scene.add(terrainRoot);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:'#5d7165',roughness:1}));
terrainRoot.add(ground);
const grid=new THREE.GridHelper(400,80,0xc5cbb5,0x859785);grid.rotation.x=Math.PI/2;grid.position.z=.01;terrainRoot.add(grid);
const controls={mapMode:false,speed:0,strafeSpeed:0,yaw:0,pitch:0};
const keys=new Set();addEventListener('keydown',e=>keys.add(e.code));addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
let system,lastSnapshot,error=null;
const headers={Authorization:`Bearer ${access.token}`};
async function poll(){
  try{
    const response=await fetch(access.snapshotUrl,{headers,cache:'no-store',redirect:'error'});
    if(!response.ok)throw Error(`snapshot denied: ${response.status}`);
    const snapshot=await response.json();
    if(snapshot.gameId!==access.gameId)throw Error('wrong world');
    const state=snapshot.controlledVehicles?.find(v=>v.id===access.controlVehicleId)??snapshot.controlledVehicles?.[0];
    if(!state)throw Error('No attached ground vehicle in this scenario');
    if(!system){
      const definition={url:'/models/patria_amv.glb',vehicleType:'ground',realLengthM:7.7,tireDiameterM:1.27,altOffsetM:.05,
        parts:{wheels:['Object_8','Object_9','Object_10'],body:['Object_4','Object_5','Object_6'],turret:'Object_3',gun:'Object_2',shield:['Object_7']}};
      const instance={id:state.terrainAssetId,definitionId:state.definitionId,lat:state.lat,lon:state.lon,headingDeg:state.headingRad*180/Math.PI,z:state.position.z};
      system=createTerrainVehicleSystemFromAssets({startupAssetsResponse:{vehicle_definitions:{'patria-amv':definition},vehicle_instances:[instance]},
        runtimeOptions:{scene,camera,renderer,terrainRoot,controls,mouseNDC:new THREE.Vector2(),raycaster:new THREE.Raycaster(),
          up:new THREE.Vector3(0,0,1),east:new THREE.Vector3(1,0,0),north:new THREE.Vector3(0,1,0),anchorLat:state.lat,anchorLon:state.lon,
          mouseSensitivity:.002,paramNumber:(_name,fallback)=>fallback,bootLog:()=>{},enqueueClientLog:()=>{},getSunDirection:()=>sun.position.clone().normalize()}});
      if(access.controlVehicleId)system.setServerControls(createServerControlClient({access,onError:e=>{error=e.message;}}));
      system.init();
    }
    system.applyAuthoritativeSnapshot(snapshot);lastSnapshot=snapshot;
    document.querySelector('#status').textContent=JSON.stringify({id:state.id,tick:snapshot.tick,speedMps:state.speedMps,
      heading:state.headingRad,status:state.controlStatus,loaded:system.vehicleLoaded,error},null,2);
  }catch(e){error=e.message;document.querySelector('#status').textContent=error;}
  setTimeout(poll,100);
}
document.querySelector('#enter').onclick=()=>{system?.setVehicleControlActive(true,'review');orbit.enabled=false;};
document.querySelector('#exit').onclick=()=>{system?.setVehicleControlActive(false,'review');keys.clear();orbit.enabled=true;};
let last=performance.now();
renderer.setAnimationLoop(()=>{const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;
  system?.updateMovement({dt,mapMode:false,forwardPressed:keys.has('KeyW'),backPressed:keys.has('KeyS'),leftPressed:keys.has('KeyA'),rightPressed:keys.has('KeyD')});
  system?.frameUpdate({dt,mapMode:false});if(orbit.enabled)orbit.update();renderer.render(scene,camera);
});
window.__vehicleReview={state:()=>lastSnapshot?.controlledVehicles,registry:()=>system?.snapshotRegistry(),
  inspect:()=>{const entry=system?.registry.values().next().value;return {id:entry?.id,loaded:entry?.vehicleLoaded,
    position:entry?.vehicleGroup.position.toArray(),quaternion:entry?.vehicleGroup.quaternion.toArray(),
    wheels:entry?.vehicleGroup.getObjectsByProperty('name','Object_8').map(o=>Array.from(o.geometry?.attributes.position.array.slice(0,60)??[]))};}};
void poll();
