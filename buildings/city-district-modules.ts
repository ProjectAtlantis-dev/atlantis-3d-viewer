import * as THREE from 'three';
import {architectureKit} from './architecture-kit.ts';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
import {createCultivationBay} from './city-cultivation.ts';
import {createCityAirlock} from './city-airlocks.ts';
import {namespaceAirlock} from './airlock-animation.js';

export function createGreenhouseModule(instance='greenhouse'){
 const k=equipmentArtKit(instance,'#bfcfcb');
 k.panel('steel',29,.3,35,0,.15,0);
 const bay=createCultivationBay();bay.position.set(0,.3,-3);k.root.add(bay);
 const envelope=new THREE.Group();envelope.name='greenhouse-envelope';
 const glass=new THREE.MeshPhysicalMaterial({color:'#9fc7c3',roughness:.19,metalness:.05,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false});
 function panel(points:number[][]){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();const mesh=new THREE.Mesh(g,glass);envelope.add(mesh);}
 for(let z=-17;z<=17;z+=3.4){
  for(const s of [-1,1]){
   k.beam('steel',[s*14,.3,z],[s*14,6.4,z],.14);
   k.beam('steel',[s*14,6.4,z],[0,8.8,z],.16);
   k.panel('steel',.5,.08,.5,s*14,.38,z);
  }
 }
 for(const x of [-14,-7,0,7,14]){const y=8.8-Math.abs(x)*2.4/14;k.beam('paint',[x,y,-17],[x,y,17],.1);}
 for(const s of [-1,1]){
  k.panel('paint',.14,1.1,34,s*14,.85,0);
  panel([[s*14,1.4,-17],[s*14,6.4,-17],[s*14,6.4,17],[s*14,1.4,17]]);
  panel([[0,8.8,-17],[s*14,6.4,-17],[s*14,6.4,17],[0,8.8,17]]);
  // Continuous gutter below each eave with a downpipe into a collection cabinet.
  k.panel('steel',.32,.05,34,s*14.12,6.25,0);
  k.panel('steel',.045,.22,34,s*14.28,6.34,0);
  k.beam('edge',[s*14.12,6.25,16.5],[s*14.12,.6,16.5],.09);
  k.panel('paint',.8,1,.8,s*14.12,.8,16.5);
 }
 for(const z of [-17,17]){
  // Front facade is split around a proper 5.8 m airlock connection.
  for(const s of [-1,1]){
   const left=s<0?-14:2.9,right=s<0?-2.9:14;
   panel([[left,.3,z],[right,.3,z],[right,6.4,z],[left,6.4,z]]);
   k.panel('paint',right-left,1.1,.14,(left+right)/2,.85,z);
  }
  if(z<0)panel([[-2.9,.3,z],[2.9,.3,z],[2.9,6.4,z],[-2.9,6.4,z]]);
  else panel([[-2.9,4,z],[2.9,4,z],[2.9,6.4,z],[-2.9,6.4,z]]);
  panel([[-14,6.4,z],[0,8.8,z],[14,6.4,z],[0,6.4,z]]);
  for(let x=-14;x<=14;x+=2.8){if(z>0&&Math.abs(x)<2.9)continue;k.beam('paint',[x,.3,z],[x,8.8-Math.abs(x)*2.4/14,z],.1);}
 }
 k.root.add(envelope);
 const entry=namespaceAirlock(createCityAirlock('future-airlock-pedestrian'),`${instance}-entry`);entry.position.set(0,.3,21.5);k.root.add(entry);
 // Enclosed service cabinet and nursery table are separate from the grow beds.
 for(const x of [-9,9]){
  k.panel('paint',3,2.8,1.4,x,1.7,14);k.hatch(x,1.7,14.73,2.6,2.4);k.grille(x,2.55,14.8,2,.35);
  k.beam('edge',[x,2.8,13.3],[x,5.7,13.3],.2);k.beam('edge',[x,5.7,13.3],[x,5.7,5],.2);
 }
 k.panel('steel',4,.12,1.2,-5,1.2,12);
 for(const x of [-6.7,-3.3])for(const z of [11.5,12.5])k.beam('steel',[x,.3,z],[x,1.15,z],.07);
 const root=k.finish();root.userData={module:{type:'greenhouse',instance,independentClimate:true,ports:[{id:'entry',kind:'pedestrian',position:[0,.3,26]},{id:'accepted-water',kind:'water',position:[14.3,.6,14]},{id:'contained-drain',kind:'waste',position:[14.3,.3,16.5]},{id:'power',kind:'electrical',position:[-14,.6,14]}]},visualOnly:true,plantsDeferred:true};return root;
}

export function createResidentialModule(instance='residential'){
 const k=architectureKit(instance,{stone:['#859798',.9,0],wall:['#c6d1cc',.78,.02],timber:['#835a38',.8,.02],trim:['#374c55',.38,.5],glass:['#264c5a',.16,.45],light:['#dec18a',.45,0]});
 k.box('stone',43,.3,24,0,.15,0);
 // Occupied volume has a sheltered entrance, repeatable apartments and supported balconies.
 k.box('wall',38,15,18,0,7.8,0);k.box('trim',39,.28,19,0,15.45,0);
 for(let f=0;f<4;f++){
  const y=.3+f*3.7;
  for(const side of [-1,1])for(let x=-16;x<=16;x+=4){
   if(f===0&&Math.abs(x)<3&&side===1)continue;
   k.box('trim',3.25,2.6,.16,x,y+1.85,side*9.07);k.box('glass',3.02,2.37,.04,x,y+1.85,side*9.17);
   k.box('wall',.065,2.4,.08,x,y+1.85,side*9.21);
   k.box('timber',.45,3.5,.22,x+1.78,y+1.85,side*9.14);
   if(f>0){
    k.box('stone',3.65,.18,1.9,x,y-.09,side*9.85);
    k.box('wall',3.65,1.2,.16,x,y+.6,side*10.72);
    k.box('glass',3.65,2.35,.08,x,y+2.375,side*10.72);
    for(const dx of [-1.75,1.75])k.box('wall',.14,3.55,1.8,x+dx,y+1.775,side*9.85);
    k.box('stone',3.65,.14,1.9,x,y+3.55,side*9.85);
   }
  }
  for(const side of [-1,1])k.box('stone',38,.16,.3,0,y,side*9.2);
 }
 for(const side of [-1,1])for(const x of [-17.8,-10.2,-2.2,2.2,10.2,17.8])k.beam('trim',[x,.3,side*10.7],[x,12,side*10.7],.15);
 for(const side of [-1,1])for(let z=-8;z<=8;z+=.35)k.box('timber',.13,15,.16,side*19.1,7.8,z);
 k.box('trim',4,3,.16,0,1.8,9.15);for(const x of [-.95,.95]){k.box('glass',1.8,2.75,.04,x,1.72,9.26);k.box('light',.045,.65,.08,x+Math.sign(x)*.6,1.6,9.32);}
 k.box('trim',6,.2,3,0,3.6,10);for(const x of [-2.8,2.8])k.beam('trim',[x,.3,11.2],[x,3.6,11.2],.12);
 for(const x of [-15,15]){k.box('wall',5,1.4,4,x,16.3,0);k.box('trim',5.2,.13,4.2,x,17.05,0);for(let z=-1.6;z<=1.6;z+=.25)k.box('trim',4.6,.07,.09,x,17.15,z);}
 for(const z of [-9.3,9.3])for(const h of [.5,1.1])k.beam('trim',[-19.3,15.5+h,z],[19.3,15.5+h,z],.05);
 for(const x of [-19.3,19.3])for(const h of [.5,1.1])k.beam('trim',[x,15.5+h,-9.3],[x,15.5+h,9.3],.05);
 const root=k.finish();root.userData={module:{type:'residential',instance,ports:[{id:'entrance',kind:'pedestrian',position:[0,.3,11.5]},{id:'utilities',kind:'service',position:[19,.6,-8]}]},interiors:'not authored',visualOnly:true};return root;
}

/** Physical habitat annex: its own envelope, entry airlock and contained building. */
export function createResidentialAnnex(instance='residential-annex'){
 const k=equipmentArtKit(instance,'#c6d2d0');k.panel('paint',61,.3,65,0,.15,0);
 const building=createResidentialModule(`${instance}-building`);building.position.y=.3;k.root.add(building);
 const shell=new THREE.Group();shell.name='residential-envelope';
 const mat=new THREE.MeshPhysicalMaterial({color:'#b0ced8',transparent:true,opacity:.18,roughness:.2,metalness:.06,side:THREE.DoubleSide,depthWrite:false});
 const xs=[-30,-29,...Array.from({length:19},(_,i)=>-27+i*3),29,30,-2.9,2.9].sort((a,b)=>a-b);
 const roof=(x:number)=>4+28*Math.sqrt(Math.max(0,1-(x/30)**2));
 function q(points:number[][]){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();shell.add(new THREE.Mesh(g,mat));}
 for(let i=0;i<xs.length-1;i++){
  const x=xs[i],n=xs[i+1];q([[x,roof(x),-32],[n,roof(n),-32],[n,roof(n),32],[x,roof(x),32]]);
  for(const z of [-32,32]){const bottom=z===32&&x>=-2.9&&n<=2.9?3.9:.3;q([[x,bottom,z],[n,bottom,z],[n,roof(n),z],[x,roof(x),z]]);}
  for(let z=-32;z<=32;z+=8)k.beam('steel',[x,roof(x),z],[n,roof(n),z],.2);
  k.beam('paint',[x,roof(x),-32],[x,roof(x),32],.09);
 }
 for(const x of [-30,30]){
  q([[x,.3,-32],[x,4,-32],[x,4,32],[x,.3,32]]);
  for(let z=-32;z<=32;z+=8)k.beam('steel',[x,.3,z],[x,4,z],.2);
  k.panel('steel',.38,.06,64,x,3.8,0);k.panel('steel',.045,.2,64,x+Math.sign(x)*.18,3.9,0);
  k.beam('edge',[x,3.8,31],[x,.4,31],.12);
 }
 k.root.add(shell);
 const entry=namespaceAirlock(createCityAirlock('future-airlock-pedestrian'),`${instance}-entry`);entry.position.set(0,.3,36.5);k.root.add(entry);
 const root=k.finish();root.userData={module:{type:'residential-annex',instance,ports:[{id:'dome-connection',kind:'enclosed-pedestrian-link',position:[0,.3,41],yaw:0,width:5.8,height:3.9}]},visualOnly:true,interiors:'apartment interiors not authored'};return root;
}

export function createAnnexConnector(length:number){
 if(!(length>0))throw Error('Connector length must be positive');
 const k=equipmentArtKit('enclosed-annex-connector','#c4d2d3'),half=length/2;
 k.panel('steel',5.8,.25,length,0,.125,0);k.panel('dark',4.8,.025,length,0,.265,0);
 const glass=new THREE.MeshPhysicalMaterial({color:'#a9ced5',transparent:true,opacity:.22,roughness:.2,side:THREE.DoubleSide,depthWrite:false});
 for(const x of [-2.9,2.9]){
  const wall=new THREE.Mesh(new THREE.BoxGeometry(.06,3.55,length),glass);wall.name='connector-side-wall';wall.position.set(x,2.025,0);k.root.add(wall);
  k.panel('paint',.12,.55,length,x,.525,0);
  for(const y of [1,3.75])k.beam('steel',[x,y,-half],[x,y,half],.1);
  k.beam('edge',[x*.96,.6,-half],[x*.96,.6,half],.07);
 }
 k.panel('paint',5.9,.15,length,0,3.87,0);
 for(let z=-half;z<=half;z+=3){for(const x of [-2.9,2.9])k.beam('steel',[x,.25,z],[x,3.87,z],.1);k.panel('white',1.8,.04,.3,0,3.75,z);}
 const root=k.finish();root.userData={module:{type:'enclosed-connector',ports:[{id:'a',position:[0,0,-half],yaw:Math.PI},{id:'b',position:[0,0,half],yaw:0}]},visualOnly:true};return root;
}
