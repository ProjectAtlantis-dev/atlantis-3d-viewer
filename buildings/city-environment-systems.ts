import * as THREE from 'three';
import {architectureKit} from './architecture-kit.ts';
import {cityDomePoint} from './city-dome-layout.ts';
import {createUpperCirculation,createHeatRecoverySkid} from './city-upper-circulation.ts';
import {createStructuralAccess,ACCESS_SECTORS} from './city-structural-access.ts';

/** Visible service network. Art dimensions/intensities are not HVAC or lighting design ratings. */
export function createCityEnvironmentSystems(instance='dome'){
 const k=architectureKit('city-environment-systems',{
  duct:['#72939e',.4,.65],frame:['#d0dce0',.4,.5],dark:['#253b46',.7,.2],
  supply:['#69aeb4',.4,.4],return:['#b58b63',.4,.5],lamp:['#fff1d0',.25,.1],
 });
 function ring(key:string,r:number,t:number,y:number){const g=new THREE.TorusGeometry(r,t,8,128);g.rotateX(Math.PI/2);g.translate(0,y,0);k.geometry(key,g);}
 // Distinct supply and return trunks, with a service walkway between them.
 ring('supply',180,1.2,40);ring('return',185,1.2,40);
 const lowerDeck=new THREE.RingGeometry(181.5,183.5,256);lowerDeck.rotateX(-Math.PI/2);lowerDeck.translate(0,43,0);k.geometry('frame',lowerDeck);
 for(let i=0;i<256;i++){
  const a=i*Math.PI/128,b=(i+1)*Math.PI/128;
  const gap=ACCESS_SECTORS.some(s=>Math.abs(Math.atan2(Math.sin((a+b)/2-s*Math.PI/40),Math.cos((a+b)/2-s*Math.PI/40)))*183.5<1.6);
  for(const r of [181.5,183.5]){if(r===183.5&&gap)continue;for(const h of [.55,1.1])k.beam('frame',[r*Math.sin(a),43+h,r*Math.cos(a)],[r*Math.sin(b),43+h,r*Math.cos(b)],.045);if(i%2===0)k.beam('frame',[r*Math.sin(a),43,r*Math.cos(a)],[r*Math.sin(a),44.1,r*Math.cos(a)],.055);}
 }
 for(let i=0;i<24;i++){
  const a=i*Math.PI*2/24,s=Math.sin(a),c=Math.cos(a);
  const x=180*s,z=180*c;
  // Suspension rods terminate on the ellipsoidal dome's frame at this radius.
  const anchor=cityDomePoint(Math.round(i*80/24),9);
  k.beam('frame',[182.5*s,40,182.5*c],[anchor[0]*.999,anchor[1]-.15,anchor[2]*.999],.12);
  k.beam('frame',[178.5*s,42.8,178.5*c],[186.5*s,42.8,186.5*c],.14);
  // Inward branches with downward diffusers; return grilles stay on the outer trunk.
  k.beam('supply',[x,40,z],[155*s,40,155*c],1.1);
  k.box('dark',3.8,.5,3.8,155*s,39.3,155*c);
  for(let j=-1.5;j<=1.5;j+=.5)k.box('frame',3.6,.15,.15,155*s,38.98,155*c+j);
  k.box('return',2.8,1,2.8,185*s,38.8,185*c);
 }
 // Continuous light strips follow the actual polygonal ribs, not an approximate circle.
 // The dark channels sit immediately beneath the beams; the luminous face sits below them.
 for(let sector=0;sector<80;sector+=5)for(let row=3;row<19;row++){
  k.beam('dark',cityDomePoint(sector,row,.22),cityDomePoint(sector,row+1,.22),.35);
  k.beam('lamp',cityDomePoint(sector,row,.43),cityDomePoint(sector,row+1,.43),.2);
 }
 for(const row of [6,12,16])for(let sector=0;sector<80;sector++){
  k.beam('dark',cityDomePoint(sector,row,.22),cityDomePoint(sector+1,row,.22),.35);
  k.beam('lamp',cityDomePoint(sector,row,.43),cityDomePoint(sector+1,row,.43),.2);
 }
 const fixtureData=[];
 for(const row of [6,12,16])for(let sector=0;sector<80;sector+=10){
  const [x,y,z]=cityDomePoint(sector,row);
  k.beam('frame',[x,y,z],[x,y-1.2,z],.18);
  k.box('dark',3.6,.4,2.4,x,y-1.25,z);
  k.box('lamp',3.35,.12,2.2,x,y-1.51,z);
  fixtureData.push({sector,row,position:[x,y-1.6,z]});
 }
 // Ground plant is part of this assembly, including in the standalone dome view.
 for(const x of [-45,45]){
  const radius=Math.hypot(x,170),sx=x/radius,sz=170/radius;
  for(const [key,dx,r] of [['supply',-2,180],['return',2,185]] as const){
   k.beam(key,[x+dx,3.45,170],[x+dx,40,170],1.5);
   k.beam(key,[x+dx,40,170],[sx*r,40,sz*r],1.5);
   for(const y of [12,24,36])k.box('frame',5,.3,2.2,x,y,170);
  }
  const plant=createHeatRecoverySkid();plant.name=`ground-climate-plant-${x}`;plant.position.set(x,0,170);k.root.add(plant);
 }
 // Pedestrian lighting has its own visibly modelled poles and luminaires.
 for(let i=0;i<20;i++){
  const a=i*Math.PI/10,x=125*Math.sin(a),z=125*Math.cos(a);
  k.box('dark',.8,.3,.8,x,.45,z);k.beam('frame',[x,.5,z],[x,7,z],.13);
  k.box('dark',2.2,.2,.6,x,7,z);k.box('lamp',2,.08,.5,x,6.86,z);
 }
 const root=k.finish();
 root.add(createUpperCirculation(instance));
 root.add(createStructuralAccess());
 root.traverse((o:any)=>{if(o.isMesh&&o.material.name==='lamp'){o.material.emissive.set('#ffe6af');o.material.emissiveIntensity=2;o.userData.cityEmitter=true;}});
 // Limited shadow-free lights keep the giant district review practical in WebGL.
 // These illuminate surfaces; emissive materials alone do not cast light.
 const activeFixtures=fixtureData.filter(f=>f.row!==16&&f.sector%20===0);
 for(const [i,fixture] of activeFixtures.entries()){
  const [x,y,z]=fixture.position;
  const light=new THREE.SpotLight('#ffe7c6',145000,440,1.15,.7,2);light.name=`city-floodlight-${i}`;
  light.position.set(x,y,z);light.target.position.set(x*.68,0,z*.68);light.userData.cityLight=true;light.userData.nominalIntensity=light.intensity;
  root.add(light,light.target);
 }
 root.userData={systems:{ventilation:{supply:'annular-180m',return:'annular-185m',diffusers:24,plantConnections:[[-45,3.45,170],[45,3.45,170]]},lighting:{mount:'dome-structural-grid',litRibs:16,litCrossMemberBands:3,fixtureData,overheadFixtures:24,pathFixtures:20,previewLights:8},visualOnly:true,engineered:false}};
 return root;
}
export function setCityLighting(root:THREE.Object3D,enabled:boolean){root.traverse((o:any)=>{
 if(o.userData.cityLight)o.intensity=enabled?o.userData.nominalIntensity:0;
 if(o.userData.cityEmitter)o.material.emissiveIntensity=enabled?2:0;
});}
