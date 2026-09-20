import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';

/** Original exterior-access layout, shared by art and connectivity tests. */
export const BRIDGE_ACCESS=Object.freeze({bottomY:4.2,topY:7.11,x:3.85,width:.92,startZ:-6.3,endZ:-10,steps:15,landingZ:-10.5});
export function createBridgeAccess(){
 const k=equipmentArtKit('bridge-access','#d4d8d3'),a=BRIDGE_ACCESS;
 const rise=(a.topY-a.bottomY)/a.steps,run=(a.startZ-a.endZ)/a.steps;
 for(let i=1;i<=a.steps;i++){
  const y=a.bottomY+i*rise,z=a.startZ-i*run;
  k.panel('steel',a.width,.06,run+.025,a.x,y-.03,z);
  k.box('yellow',a.width-.08,.009,.04,a.x,y+.004,z+run/2-.015);
  for(let x=a.x-a.width/2+.06;x<a.x+a.width/2-.03;x+=.085)k.box('dark',.025,.008,run-.06,x,y+.005,z);
 }
 for(const s of [-1,1]){
  const x=a.x+s*(a.width/2+.035);
  k.beam('steel',[x,a.bottomY+.05,a.startZ],[x,a.topY-.07,a.endZ-.16],.13);
  k.beam('steel',[x,a.bottomY+1.02,a.startZ],[x,a.topY+1.02,a.endZ],.04);
  k.beam('steel',[x,a.bottomY+.54,a.startZ],[x,a.topY+.54,a.endZ],.03);
  for(const i of [0,5,10,15]){const y=a.bottomY+i*rise,z=a.startZ-i*run;k.beam('steel',[x,y,z],[x,y+1.02,z],.04);}
 }
 k.panel('steel',1.03,.14,1.2,a.x,a.topY-.07,a.landingZ);
 // The inboard edge joins the bridge door; rails surround only the outer edges.
 for(const z of [-11.08,-10])k.beam('steel',[4.365,a.topY,z],[4.365,a.topY+1.02,z],.04);
 for(const y of [a.topY+.52,a.topY+1.02]){
  k.beam('steel',[4.365,y,-11.08],[4.365,y,-10],.04);
  k.beam('steel',[3.36,y,-11.08],[4.365,y,-11.08],.04);
 }
 for(const z of [-10.95,-10.05])k.beam('steel',[3.05,6.4,z],[4.25,7.03,z],.08);
 const door=equipmentArtKit('bridge-access-door','#d4d8d3');
 door.hatch(0,0,0,.88,1.9);door.panel('lens',.53,.5,.025,0,.42,.05);
 const panel=door.finish();panel.rotation.y=Math.PI/2;panel.position.set(3.36,8.09,-10.5);k.root.add(panel);
 const root=k.finish();root.userData={access:{...a,doorThresholdY:7.14,landingWidth:1.03,landingDepth:1.2}};return root;
}

export function createCoasterDeckDetails(){
 const k=equipmentArtKit('coaster-outfitting','#a84138');
 // Accommodation trim, door threshold and roof guttering.
 k.panel('steel',1.2,.16,.45,0,4.28,-8.43);
 for(const s of [-1,1]){
  k.panel('dark',.08,.06,6.5,s*3.12,6.98,-12);
  k.cylinder('steel',.025,2.6,s*3.105,5.55,-14.9);
  const vent=equipmentArtKit('accommodation-vent','#d5d8ce');vent.grille(0,0,0,.7,.45);vent.root.rotation.y=s*Math.PI/2;vent.root.position.set(s*3.085,5.1,-13);k.root.add(vent.finish());
  for(const z of [-14.5,-11.5]){
   k.panel('dark',.3,.22,.18,s*3.13,6.65,z);k.panel('white',.32,.1,.2,s*3.13,6.68,z);
  }
  for(let z=-5.2;z<8.5;z+=1.4){k.panel('steel',.16,.035,.5,s*4.1,4.22,z);for(let t=-.18;t<=.18;t+=.06)k.box('dark',.12,.008,.02,s*4.1,4.24,z+t);}
  for(const z of [-5.8,1.2,8.5]){
   k.panel('steel',.65,.065,.8,s*3.7,4.245,z);
   for(const t of [-1,1]){k.cylinder('dark',.09,.34,s*3.7,4.43,z+t*.22);k.cylinder('steel',.12,.05,s*3.7,4.61,z+t*.22);}
  }
  for(const z of [-3,3.5,7.8]){
   k.ring('steel',.065,.018,s*2.8,4.25,z,'y');
   k.beam('steel',[s*2.57,4.48,z],[s*2.8,4.25,z],.019);
  }
  // Deck route boundary paint stays clear of cargo and the starboard stair foot.
  for(let z=-4.8;z<8;z+=1.1)k.panel('yellow',.07,.009,.7,s*3.0,4.209,z);
 }
 // Coiled mooring line and raised hatch outside the working cargo rectangle.
 for(let i=0;i<5;i++)k.ring('edge',.27+i*.05,.028,1.6,4.53+i*.008,13,'y');
 k.panel('steel',1.2,.12,1,0,4.36,9.8);k.panel('dark',1.05,.06,.85,0,4.44,9.8);
 k.panel('steel',1.25,.3,.9,0,4.65,13);
 for(const x of [-1.1,1.1])k.panel('steel',.5,.12,.8,x,4.54,13);
 for(const x of [-.36,.36])k.panel('steel',.07,.1,.27,x,4.53,9.8);
 // Crane pin plates, winch drum, hose routing and an explicit base flange.
 k.cylinder('steel',.54,.08,-3.35,4.26,-7);
 for(let a=0;a<Math.PI*2;a+=Math.PI/6)k.cylinder('dark',.034,.035,-3.35+Math.cos(a)*.44,4.32,-7+Math.sin(a)*.44,'y',6);
 for(const [y,z] of [[6.14,-7],[8.5,-6.2]]){k.cylinder('dark',.22,.61,-3.35,y,z,'x');k.cylinder('steel',.12,.64,-3.35,y,z,'x');}
 k.cylinder('dark',.19,.6,-3.35,7.95,-5.9,'x');
 k.cable([[-3.55,4.8,-7],[-3.58,6.2,-7],[-3.58,8.26,-6.2],[-3.58,8.1,-3.8]],.029,'rubber');
 // Bridge mast stays: feet terminate on the roof, not in mid-air.
 for(const x of [-1,1])k.beam('steel',[x,9.46,-12.8],[0,11.0,-12],.03);
 return k.finish();
}
