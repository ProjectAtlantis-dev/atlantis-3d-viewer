import * as THREE from 'three';
import {equipmentArtKit,enclosure} from '../defense/equipment-art-kit.ts';
import {createCityAirlock} from './city-airlocks.ts';
import {namespaceAirlock} from './airlock-animation.js';
import {addServiceDoors} from './service-door-animation.ts';

/** Architectural equipment inventory, not sized or commissioned process designs. */
export const LIFE_SUPPORT_IDS=['future-city-water-plant','future-city-wastewater','future-city-backup-power','future-city-logistics','future-city-clinic','future-city-fire-rescue','future-city-solid-waste'];
type Kit=ReturnType<typeof equipmentArtKit>;
function pipe(k:Kit,a:number[],b:number[],r=.12,key='steel'){
 const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),v=end.clone().sub(start);
 const g=new THREE.CylinderGeometry(r,r,v.length(),16);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));g.translate(...start.add(end).multiplyScalar(.5).toArray());k.geometry(key,g);
}
function valve(k:Kit,x:number,y:number,z:number){
 k.cylinder('steel',.2,.38,x,y,z,'x');k.cylinder('steel',.045,.35,x,y+.25,z);k.ring('red',.24,.035,x,y+.43,z,'y');
 for(const s of [-1,1])k.box('red',.43,.035,.035,x,y+.43,z,s*Math.PI/4);
}
function vessel(k:Kit,x:number,z:number,r:number,h:number){
 for(const dx of [-r*.65,r*.65])for(const dz of [-r*.65,r*.65])k.panel('steel',.16,.7,.16,x+dx,.65,z+dz);
 k.cylinder('paint',r,h,x,1+h/2,z);k.cylinder('steel',r+.045,.12,x,1,z);k.cylinder('steel',r+.045,.12,x,1+h,z);
 for(const y of [1.25,h+.75])k.ring('steel',r+.015,.045,x,y,z,'y');
 k.cylinder('steel',r*.25,.12,x,h+1.12,z);k.ring('dark',r*.25,.025,x,h+1.19,z,'y');
 k.cylinder('dark',.19,.12,x,2,z+r+.04,'z');k.cylinder('white',.15,.13,x,2,z+r+.06,'z');k.box('red',.025,.12,.02,x,2.04,z+r+.14);
 k.markings(x+.32,1.8,z+r+.02,1.5);
}
function pump(k:Kit,x:number,z:number){
 k.panel('dark',1.3,.18,2.2,x,.48,z);k.cylinder('paint',.32,.8,x,.9,z,'z');k.cylinder('steel',.42,.3,x,.9,z+.55,'z');
 for(let dz=-.35;dz<.35;dz+=.12)k.ring('dark',.33,.025,x,.9,z+dz);k.box('paint',.35,.3,.4,x,1.32,z-.1);
}
function cabinet(k:Kit,x:number,z:number,w=1.1){enclosure(k,x,z,w,2.2,.8,.35);}
function hall(id:string,colour:string){
 const k=equipmentArtKit(id,colour),s=equipmentArtKit('utility-envelope',colour);
 k.panel('white',32,.3,24,0,.15,0);k.panel('dark',29,.055,21,0,.328,0);
 // Independent frame remains visible in the cutaway; opaque insulated panels hide equipment normally.
 for(const x of [-14.5,14.5])for(const z of [-10.5,-3.5,3.5,10.5]){
  k.panel('steel',.24,6,.24,x,3.3,z);k.panel('steel',.6,.06,.6,x,.38,z);
 }
 for(const z of [-10.5,-3.5,3.5,10.5])k.panel('steel',29.3,.35,.22,0,6.2,z);
 for(const x of [-14.8,14.8]){
  s.panel('paint',.3,4.3,21.6,x,2.45,0);s.panel('paint',.3,.5,21.6,x,6.05,0);
  s.panel('lens',.13,1.2,21.4,x,5.2,0);
  for(let z=-10.5;z<=10.5;z+=1.5)s.panel('steel',.2,1.25,.05,x,5.2,z);
  for(const y of [4.6,5.8])s.panel('steel',.2,.05,21.6,x,y,0);
 }
 s.panel('paint',29.9,6,.3,0,3.3,-10.8);
 // Front opening matches the airlock, with a separate, deliberately closed equipment-removal door.
 s.panel('paint',11.8,6,.3,-9,3.3,10.8);
 for(const x of [4.975,13.025])s.panel('paint',3.75,6,.3,x,3.3,10.8);
 s.panel('paint',4.3,1.8,.3,9,5.4,10.8);
 s.panel('paint',6,2.1,.3,0,5.25,10.8);s.panel('edge',30.6,.28,22.3,0,6.48,0);
 for(let x=-14;x<=14;x+=2)if(Math.abs(x)>3&&(x<6.8||x>11.2))s.panel('edge',.045,5.8,.055,x,3.3,10.98);
 s.grille(-9,4.9,11,4,1.2);addServiceDoors(k.root,id);
 for(const x of [-14.9,14.9]){s.panel('dark',.22,.22,22,x,6.48,0);pipe(s,[x,6.4,-10.4],[x,.4,-10.4],.09);}
 k.root.add(s.finish());
 const lock=createCityAirlock('future-airlock-pedestrian');namespaceAirlock(lock,`${id}-entry`);lock.position.set(0,.1,15.3);k.root.add(lock);
 k.panel('white',7,.3,10,0,.15,15.5);
 for(const x of [-3.3,3.3])k.panel('yellow',.08,.018,20,x,.365,0);
 for(const x of [-7,7]){
  k.panel('steel',.12,.14,21,x,6.2,0);
  for(const z of [-7,0,7]){k.panel('steel',.06,.2,.06,x,6.08,z);k.panel('dark',4,.09,.5,x,5.96,z);k.panel('white',3.8,.035,.38,x,5.9,z);}
 }
 // Exit and first-response housings are visible provisions, not a fire compliance claim.
 k.panel('red',.55,1,.35,-3.6,1.6,10.2);k.panel('white',1.2,.4,.15,0,3.9,10.5);
 return k;
}
export function createLifeSupport(id:string){
 if(!LIFE_SUPPORT_IDS.includes(id))throw new Error(`Unknown life-support model: ${id}`);
 const colours=['#d7e3de','#6b9197','#b8c4d0','#c4b69c','#c8ded8','#a16c57','#779187'],k=hall(id,colours[LIFE_SUPPORT_IDS.indexOf(id)]);
 const equipment:string[]=[];
 if(id==='future-city-water-plant'){
  // Raw and treated storage are visually distinct; no water source or treatment adequacy is assumed.
  for(const x of [-10,10]){vessel(k,x,-6,2.2,3.8);equipment.push(x<0?'raw-water-buffer':'treated-water-buffer');}
  for(const z of [-1,3,7])vessel(k,-10,z,.9,2.5);
  pipe(k,[-10,1.3,-3.8],[-10,1.3,-1.9]);
  for(const z of [-1,3]){pipe(k,[-10,1.3,z+.9],[-10,1.3,z+3.1]);valve(k,-10,1.3,z+2);}
  for(const z of [0,3]){pump(k,7,z);pipe(k,[7,.9,z+.8],[10,.9,z+.8]);valve(k,9,.9,z+.8);}
  pipe(k,[10,.9,-3.8],[10,.9,3.8]);
  k.cylinder('steel',.3,3.6,10,1.8,6,'x');for(const x of [8.5,11.5])k.panel('steel',.18,1.3,.5,x,.98,6);
  cabinet(k,5,-8);cabinet(k,6.3,-8);
  k.panel('steel',4,.15,1.2,9,1.3,9);for(const x of [7.3,10.7])k.panel('steel',.12,.9,1,x,.82,9);
  k.panel('white',.8,.16,.55,8,1.45,9);k.cylinder('steel',.045,.45,8.4,1.65,9);
  equipment.push('three-filter-vessels','duplex-pump-skid','disinfection-housing','sampling-bench','control-cabinets');
 }else if(id==='future-city-wastewater'){
  for(const x of [-9,9]){vessel(k,x,-5,2.8,3.2);k.panel('dark',1,.13,.8,x,4.4,-5);}
  enclosure(k,-10,5,3,1.8,3,.35);enclosure(k,9,5,3,1.8,3,.35);
  for(const x of [-10,-7])pump(k,x,1);
  pipe(k,[-10,.9,1.8],[-10,.9,3.5]);pipe(k,[-9,1,-2.2],[-9,1,-.2]);
  // Inter-tank process route stays behind the tanks, leaving the central service aisle clear.
  pipe(k,[-9,1.2,-7.8],[-9,1.2,-9]);pipe(k,[-9,1.2,-9],[9,1.2,-9]);pipe(k,[9,1.2,-9],[9,1.2,-7.8]);
  for(const x of [-11,-8]){k.panel('yellow',2.3,.12,2.2,x,.4,8.3);k.panel('dark',1.8,1.2,1.7,x,1.06,8.3);k.panel('paint',1.9,.15,1.8,x,1.75,8.3);}
  cabinet(k,12,1);cabinet(k,12,2.5);
  for(const x of [-6,6]){k.panel('steel',.32,.12,18,x,.4,0);for(let z=-8.8;z<9;z+=.22)k.panel('dark',.28,.015,.06,x,.47,z);}
  equipment.push('covered-biological-process-vessels','screening-housing','blower-housing','process-pumps','sealed-solids-containers','contained-drainage');
 }else if(id==='future-city-backup-power'){
  // Battery room and switchgear room are architecturally separated; no rated fire separation implied.
  k.panel('white',.24,5.8,15.5,4.2,3.25,-2.75);k.panel('white',.24,5.8,3.5,4.2,3.25,8.75);
  k.panel('white',.24,2.8,2,4.2,4.75,6);k.panel('dark',.12,3,1.9,4.2,1.85,6);
  for(const x of [-11,-8,-5])for(const z of [-7,-3,1,5]){cabinet(k,x,z,1.5);k.panel('yellow',.28,.16,.04,x,2.05,z+.46);}
  for(const z of [-7,-4,-1,2])cabinet(k,11,z,1.8);
  for(const x of [7,9])enclosure(k,x,7,1.6,2.4,1.5,.35);
  for(const x of [-11,-8,-5,11]){
   k.panel('steel',.5,.1,18,x,3.8,0);for(let z=-9;z<=9;z+=.5)k.panel('dark',.55,.07,.07,x,3.9,z);
   for(const z of [-3.5,3.5])for(const dx of [-.3,.3])k.panel('steel',.035,2.4,.035,x+dx,5,z);
  }
  for(const x of [-10,9]){enclosure(k,x,-9.4,3,1.8,1.2,3.3);k.panel('white',.8,.6,15,x,4.8,-1.3);}
  equipment.push('twelve-battery-cabinets','switchgear-bank','power-conversion-cabinets','partition','cable-trays','independent-air-handling-housings');
 }else if(id==='future-city-clinic'){
  // Two treatment bays, separated from the reception / supplies side of the centre aisle.
  for(const z of [-6,2]){
   for(const x of [-12,-7]){k.panel('steel',.9,.32,1.8,x,.64,z);k.panel('white',1.05,.22,2.1,x,.95,z);k.panel('white',.8,.12,.48,x,1.12,z-.67);
    for(const dx of [-.45,.45])for(const dz of [-.78,.78]){k.cylinder('dark',.1,.08,x+dx,.43,z+dz,'x');k.panel('steel',.045,.5,.045,x+dx,.94,z+dz);}
    k.panel('white',.7,.2,.8,x+1.8,1.15,z);k.panel('steel',.08,.8,.08,x+1.8,.65,z);k.panel('dark',.5,.4,.07,x+1.8,1.55,z);k.panel('lens',.44,.33,.02,x+1.8,1.55,z+.05);
   }
   k.panel('white',11,2.4,.12,-9,1.55,z-2);k.panel('steel',11,.07,.07,-9,2.83,z-2);
  }
  for(const z of [-7,-4,-1])cabinet(k,11,z,2);
  k.panel('paint',3,1.1,1.3,5,.9,7);k.panel('steel',3.2,.08,1.5,5,1.49,7);
  for(const z of [2,5,8]){k.panel('paint',1.2,.15,1.2,12.8,.85,z);k.panel('paint',1.2,.85,.12,12.8,1.3,z-.6);for(const dx of [-.45,.45])k.panel('steel',.08,.45,.8,12.8+dx,.56,z);}
  k.panel('white',3,.15,1,8,1.2,-7);for(const x of [6.8,9.2])k.panel('steel',.08,.8,.8,x,.72,-7);
  k.panel('steel',.7,.12,.5,8,1.3,-7);pipe(k,[8.45,1.3,-7.2],[8.45,1.7,-7.2],.035);
  equipment.push('four-treatment-beds','bedside-monitors','privacy-screens','medical-storage','reception-desk','waiting-seats','handwash-bench');
 }else if(id==='future-city-fire-rescue'){
  for(const x of [-12,-10,-8,-6]){cabinet(k,x,-8,1.4);k.panel('yellow',.45,1,.3,x,1.55,-7.45);k.ring('dark',.23,.035,x,2.2,-7.2);}
  for(const z of [-4,0,4]){
   k.panel('steel',5,.14,1.8,-9,.7,z);for(const x of [-11,-7])k.panel('steel',.12,.35,1.5,x,.45,z);
   for(const x of [-10.5,-9,-7.5]){k.ring('yellow',.42,.12,x,1.25,z,'z');k.ring('yellow',.18,.1,x,1.25,z,'z');}
  }
  for(const x of [7,9,11]){k.cylinder('yellow',.22,1.2,x,1,-7);k.cylinder('steel',.07,.18,x,1.7,-7);k.panel('steel',.65,.13,.7,x,.4,-7);}
  k.panel('steel',6,.13,1.8,9,1.2,0);for(const x of [6.5,11.5])k.panel('steel',.12,.75,1.6,x,.75,0);
  for(const x of [7,9,11])enclosure(k,x,0,1.4,.6,1,.3+1);
  // Floor-supported rescue stretcher trolley, not a decorative floating bed.
  k.panel('red',2,.18,3,9,.9,6);for(const x of [8.2,9.8])for(const z of [4.8,7.2]){k.panel('steel',.1,.5,.1,x,.6,z);k.cylinder('dark',.15,.1,x,.45,z,'x');}
  k.panel('white',1.7,.17,2.6,9,1.07,6);
  equipment.push('response-lockers','hose-racks','breathing-cylinder-storage','rescue-tool-bench','stretcher-trolley');
 }else if(id==='future-city-solid-waste'){
  for(const x of [-11,-6,6,11])for(const z of [-6,1]){
   k.panel('dark',3,.18,3,x,.46,z);k.panel('paint',2.8,2.4,2.8,x,1.73,z);k.panel('edge',3,.16,3,x,3,z);
   k.panel('white',.8,.5,.05,x,2,z+1.43);k.markings(x,2,z+1.48,1.5);
  }
  for(const x of [-9,9]){k.panel('yellow',4,.08,2.2,x,.36,7);enclosure(k,x,7,3,1.3,1.7,.45);}
  k.panel('steel',1.6,.12,1,5,1.3,-9);for(const x of [4.4,5.6])k.panel('steel',.08,.9,.8,x,.8,-9);
  k.panel('red',1.4,1.7,1.2,-4.7,1.2,-9);
  equipment.push('eight-segregated-containers','weighing-stations','wash-bench','restricted-waste-cabinet','contained-storage');
 }else{
  for(const x of [-12,-7]){
   for(const z of [-8,-3,2]){
    for(const dx of [-1.5,1.5])for(const dz of [-1,1])k.panel('steel',.1,4.3,.1,x+dx,2.5,z+dz);
    for(const y of [.6,1.9,3.2,4.5]){k.panel('steel',3.1,.1,2.1,x,y,z);for(const dx of [-.85,.85]){k.panel('edge',1.2,.7,1.2,x+dx,y+.41,z);k.panel('dark',1.22,.04,.06,x+dx,y+.7,z+.61);}}
   }
  }
  // Cold-room shell is separately named for interior inspection.
  const cold=equipmentArtKit('utility-envelope','#e4e4d7');cold.panel('paint',8,4,.16,9,2.35,-3);cold.panel('paint',.16,4,7,5,2.35,-6.5);cold.panel('paint',8,.2,7,9,4.45,-6.5);cold.hatch(9,1.9,-2.88,1.8,2.9);k.root.add(cold.finish());
  for(const z of [-8,-5]){k.panel('steel',6,.16,1.2,9,1.1,z);for(const x of [6.2,11.8])k.panel('steel',.12,.7,1,x,.7,z);}
  for(const z of [1,6]){k.panel('steel',5,.16,1.5,10,1.35,z);for(const x of [7.8,12.2])k.panel('dark',.16,1,.9,x,.8,z);enclosure(k,11,z,1.8,.6,.8,1.45);}
  for(const x of [6,8]){k.panel('edge',1.3,.15,1.1,x,.45,9);k.panel('paint',1.1,.9,.9,x,.98,9);}
  equipment.push('spares-racks','cold-room','workbenches','tool-chests','freight-staging');
 }
 const root=k.finish();root.userData={...root.userData,lifeSupport:true,equipment,visualOnly:true,simulationReady:false,engineeringValidated:false,
  footprint:{width:32,depth:32.5},servicePorts:[{id:'utilities',position:[0,.6,-10.95],connected:false}],
  inspectionViews:{overview:{eye:[39,26,45],target:[0,2,0]},interior:{eye:[25,22,30],target:[0,1,0]},access:{eye:[12,8,26],target:[0,2,14]}}};
 return root;
}
