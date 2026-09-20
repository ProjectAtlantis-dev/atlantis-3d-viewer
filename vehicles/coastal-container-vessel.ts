import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
import {createCoasterPropulsion} from './coaster-propulsion.ts';
import {createBridgeAccess,createCoasterDeckDetails} from './coaster-deck-details.ts';

export const COASTER_LAYOUT=Object.freeze({lengthM:36,beamM:9,deckY:4.2,waterlineY:2.1,
 container:{lengthM:6.058,widthM:2.438,heightM:2.591},columns:2,rows:2});

/** Reusable ISO-size exterior cargo art. No payload/structural certification. */
export function createFreightContainer(color='#4e737d'){
 const k=equipmentArtKit('freight-container',color),{widthM:w,heightM:h,lengthM:d}=COASTER_LAYOUT.container;
 k.panel('paint',w-.06,h-.06,d-.06,0,h/2,0,.02);
 for(const s of [-1,1]){
  for(let z=-d/2+.17;z<d/2-.1;z+=.23)k.box('paint',.06,h-.2,.055,s*(w/2-.03),h/2,z);
  for(const z of [-d/2+.05,d/2-.05])k.box('paint',.1,h,.1,s*(w/2-.05),h/2,z);
  for(const y of [.06,h-.06]){k.box('paint',.09,.12,d,s*(w/2-.05),y,0);k.box('paint',w,.12,.09,0,y,s*(d/2-.045));}
  k.hatch(s*w*.245,h/2,d/2-.095,w*.47,h-.19);
  k.cylinder('steel',.019,h-.36,s*w*.3,h/2,d/2-.02);
  k.panel('dark',.14,.06,.035,s*w*.3,h*.45,d/2-.02);
 }
 for(let z=-d/2+.2;z<d/2-.1;z+=.25)k.box('paint',w-.2,.03,.05,0,h-.015,z);
 k.markings(.6,1.95,d/2-.018,1.3);
 const root=k.finish();root.userData={cargoType:'20ft-dry-container',dimensions:{width:w,height:h,length:d},visualOnly:true};return root;
}

export function createCoastalContainerVessel({loaded=true}={}){
 const k=equipmentArtKit('coastal-container-vessel','#a84138');
 // Original hull station loft: z, half-beam, keel rise, sheer height.
 const stations=[[-18,2.7,2.6,4.2],[-16,4,1.8,4.2],[-11,4.5,0,4.2],[8,4.5,0,4.2],[13,3.5,.5,4.5],[17,1.1,2,5],[18,.06,3.8,5.2]];
 const ring=(s:number[])=>{const [z,w,b,t]=s;const shoulder=Math.max(b+.7,2.5+(t-4.2)*.4);return [[-w,t,z],[-w*.94,shoulder,z],[-w*.7,b+.55,z],[-w*.4,b,z],[w*.4,b,z],[w*.7,b+.55,z],[w*.94,shoulder,z],[w,t,z]];};
 function face(key:string,points:number[][],normal:THREE.Vector3){
  const a=new THREE.Vector3(...points[0]),b=new THREE.Vector3(...points[1]),c=new THREE.Vector3(...points[2]);
  if(b.sub(a).cross(c.sub(a)).dot(normal)<0)points=points.slice().reverse();k.quad(key,points);
 }
 for(let i=0;i<stations.length-1;i++){
  const a=ring(stations[i]),b=ring(stations[i+1]);
  for(let j=0;j<7;j++)face(j>=2&&j<=4?'dark':'paint',[a[j],b[j],b[j+1],a[j+1]],new THREE.Vector3(j<3?-1:j>3?1:0,j===3?-1:0,0));
  face('dark',[a[0],a[7],b[7],b[0]],new THREE.Vector3(0,1,0));
 }
 for(const index of [0,stations.length-1]){const r=ring(stations[index]);for(let j=1;j<r.length-1;j++)face('paint',[r[0],r[j],r[j+1],r[j+1]],new THREE.Vector3(0,0,index===0?-1:1));}
 // Rub rails and raised bulwark edges follow the hull, not a rectangular box.
 for(const s of [-1,1])for(let i=0;i<stations.length-1;i++){
  const a=stations[i],b=stations[i+1];
  k.beam('rubber',[s*a[1],a[3]-.35,a[0]],[s*b[1],b[3]-.35,b[0]],.16);
  for(const height of [.1,.65,1])k.beam('steel',[s*a[1],a[3]+height,a[0]],[s*b[1],b[3]+height,b[0]],height===.1?.08:.035);
  const n=Math.max(1,Math.ceil((b[0]-a[0])/1.6));for(let q=0;q<n;q++){const f=q/n,z=a[0]+(b[0]-a[0])*f,w=a[1]+(b[1]-a[1])*f,y=a[3]+(b[3]-a[3])*f;k.beam('steel',[s*w,y,z],[s*w,y+1,z],.045);}
 }
 // Aft accommodation and enclosed wheelhouse.
 k.panel('white',6.1,2.8,6.7,0,5.6,-12,.12);k.panel('white',6.7,2.3,4.6,0,8.15,-11.6,.12);
 k.panel('dark',6.9,.17,4.8,0,9.36,-11.6);k.panel('steel',6.3,.14,6.9,0,7.04,-12);
 for(let x=-2.6;x<2.7;x+=1.05){k.panel('dark',.96,1.15,.04,x,8.35,-9.275);k.panel('lens',.85,1.04,.045,x,8.35,-9.246);k.beam('dark',[x-.3,7.9,-9.21],[x+.14,8.5,-9.21],.017);}
 for(const s of [-1,1]){
  for(const z of [-12.9,-11.6,-10.3]){if(s===1&&z===-10.3)continue;k.panel('dark',.04,1.13,1.12,s*3.365,8.34,z);k.panel('lens',.045,1.01,1,s*3.391,8.34,z);}
  for(const z of [-13.8,-12.4,-11])k.panel('lens',.035,.6,.7,s*3.065,5.8,z);
  k.ring('red',.28,.07,s*3.11,6.2,-10.1,'x');
  k.panel('white',.3,.2,.35,s*3.1,9.55,-9.7);k.panel(s<0?'red':'lens',.12,.13,.2,s*3.26,9.55,-9.7);
  for(const z of [-15,-10]){k.cylinder('dark',.09,.45,s*3.7,4.5,z);k.cylinder('steel',.1,.65,s*3.7,4.68,z,'z');}
 }
 k.hatch(0,5.48,-8.62,1,2.2);
 // Mast, exhausts, navigation equipment and survival gear.
 k.cylinder('steel',.07,3.3,0,10.99,-12);k.beam('steel',[-1.4,11.3,-12],[1.4,11.3,-12],.045);
 k.panel('white',1.6,.16,.25,0,11.65,-12);k.cylinder('white',.28,.35,1.9,9.65,-12.4);
 for(const x of [-1,1]){k.cylinder('dark',.18,1.8,x,8.0,-14.7);k.cylinder('dark',.24,.4,x,8.8,-14.7);k.cylinder('white',.36,1.3,x*2,7.5,-14.2,'z');}
 // Port-side handling crane, stowed along the walkway outside the cargo slots.
 k.cylinder('white',.42,1.8,-3.35,5.1,-7);k.cylinder('dark',.5,.2,-3.35,6.04,-7);
 k.beam('paint',[-3.35,6.14,-7],[-3.35,8.5,-6.2],.48);
 k.beam('paint',[-3.35,8.5,-6.2],[-3.35,8.15,-.8],.38);
 k.beam('steel',[-3.35,6.7,-6.8],[-3.35,8.27,-4.5],.12);
 k.cable([[-3.35,8.2,-.8],[-3.35,7.4,-.8],[-3.35,6.3,-.8]],.025,'steel');k.ring('steel',.14,.035,-3.35,6.18,-.8);
 // Foredeck winch, fairleads and anchor chain, kept beyond cargo.
 k.cylinder('dark',.35,1,0,5.1,13,'x');for(const x of [-1.1,1.1]){k.cylinder('steel',.15,.5,x,4.82,13);k.cylinder('dark',.11,.65,x,5.04,13,'z');}
 k.cable([[0,4.8,13],[.8,4.7,14],[1.1,4.86,15]],.05,'steel');
 const cargo=new THREE.Group();cargo.name='cargo-manifest';const slots=[];
 for(let row=0;row<2;row++)for(let column=0;column<2;column++){
  const x=column===0?-1.35:1.35,z=-2+row*6.5,bottom=4.35,id=`bay-${row+1}-${column+1}`;
  for(const sx of [-1,1])for(const sz of [-1,1])k.panel('steel',.17,.15,.17,x+sx*1.14,4.275,z+sz*2.94);
  const slot=new THREE.Group();slot.name=id;slot.position.set(x,bottom,z);slot.userData={slotId:id,cargoType:'20ft',row,column};
  if(loaded)slot.add(createFreightContainer(['#496e7c','#a45641','#b4a26c','#55776b'][row*2+column]));cargo.add(slot);
  slots.push({id,position:[x,bottom,z],maxEnvelopeM:[2.438,2.591,6.058]});
 }
 const root=k.finish();root.add(cargo,createCoasterPropulsion(),createBridgeAccess(),createCoasterDeckDetails());root.userData={modelId:'support-ice-coaster',label:'Arctic coastal container vessel — concept',units:'metres',visualOnly:true,simulationReady:false,propulsionRig:true,
  artRevision:2,articulation:null,waterlineY:2.1,cargoSlots:slots,iceClass:{status:'concept-only',certifiedClass:null},
  referenceUrl:'https://www.ral.gl/en/vessels/'};
 const spinTracks=[],steerTracks=[];
 for(const [side,sign] of [['port',1],['starboard',-1]] as const){
  const spin=[];for(let i=0;i<=4;i++)spin.push(...new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),sign*i*Math.PI/2).toArray());
  spinTracks.push(new THREE.QuaternionKeyframeTrack(`propeller-${side}.quaternion`,[0,1,2,3,4],spin));
  const steer=[];for(const angle of [0,-35,35,0])steer.push(...new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),THREE.MathUtils.degToRad(angle)).toArray());
  steerTracks.push(new THREE.QuaternionKeyframeTrack(`rudder-${side}.quaternion`,[0,1,3,4],steer));
 }
 root.animations=[new THREE.AnimationClip('Propellers_Demo',4,spinTracks),new THREE.AnimationClip('Rudders_Demo',4,steerTracks)];return root;
}
