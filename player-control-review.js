import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {consumeViewerAccess} from './defense/viewer-access.js';
import {createPlayerPresence} from './players/player-presence.js';
import {createInfrastructurePresentation} from './infrastructure-presentation.ts';
const access=consumeViewerAccess(location,history);
if(!access)throw Error('An issued viewer capability is required');
const scene=new THREE.Scene();scene.background=new THREE.Color('#607787');
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.1,1000);camera.up.set(0,0,1);camera.position.set(16,23,15);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(4,0,1.5);
scene.add(new THREE.HemisphereLight(0xcbeaff,0x626456,3));const sun=new THREE.DirectionalLight(0xffffff,3);sun.position.set(10,-20,40);scene.add(sun);
const root=new THREE.Group();scene.add(root);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshStandardMaterial({color:0x637466}));floor.position.z=-.03;root.add(floor);
const players=createPlayerPresence({terrainRoot:root,access});
const infrastructure=createInfrastructurePresentation(root);
let latest;
async function poll(){try{
  const response=await fetch(access.snapshotUrl,{headers:{Authorization:`Bearer ${access.token}`},cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error(`Snapshot ${response.status}`);
  latest=await response.json();
  // Review uses the room-local ENU frame; production viewer applies geodetic origin.
  players.applyAuthoritativeSnapshot({...latest,origin:{...latest.origin,altitudeM:0}});
  infrastructure.sync(latest.infrastructure.filter(e=>e.componentState?.outer!==undefined));
  document.querySelector('#status').textContent='Physical player + real airlock model\nBounded planar commissioning only\n'+JSON.stringify({tick:latest.tick,players:latest.players,doors:latest.infrastructure.filter(e=>e.componentState?.outer!==undefined).map(e=>({id:e.id,state:e.componentState}))},null,2);
}catch(error){document.querySelector('#status').textContent=error.message;}setTimeout(poll,100);}
renderer.setAnimationLoop(()=>{orbit.update();renderer.render(scene,camera);});
window.__playerReview={state:()=>latest,inspect:()=>({players:root.getObjectByName('authoritative-players')?.children.map(m=>({id:m.userData.playerId,position:m.position.toArray()})),doors:infrastructure.group.children.map(g=>({id:g.userData.instanceId,pose:g.children[0].userData.airlock?.pose,leaf:g.children[0].getObjectByName('outer-leaf-1')?.position.toArray()}))})};
void poll();
