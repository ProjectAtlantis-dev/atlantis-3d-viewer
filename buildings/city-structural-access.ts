import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
export const ACCESS_SECTORS=[2,78];
export const ACCESS_LEVELS=[.3,...Array.from({length:13},(_,i)=>.3+(i+1)*42.7/14),43,...Array.from({length:27},(_,i)=>43+(i+1)*83.5/28),126.5];
export const ACCESS_RADIUS=172;
/** Architectural access, not an engineered escape route or operational lift. */
export function createStructuralAccess(){
 const root=new THREE.Group();root.name='dome-structural-access';const flights=[];
 for(const sector of ACCESS_SECTORS){
  const k=equipmentArtKit(`service-core-${sector}`,'#bdcbd0');
  k.panel('steel',9.6,.3,7,2.2,.15,0);
  for(const x of [-2.1,3.8,6.7])for(const z of [-3,3]){
   k.beam('paint',[x,.3,z],[x,128,z],.24);k.panel('steel',.55,.06,.55,x,.33,z);
  }
  // Compact lift shaft alongside a separate, continuous stair circulation route.
  for(const x of [4,6.6])k.panel('paint',.14,127,2.6,x,63.8,0);
  k.panel('dark',2.6,127,.14,5.3,63.8,1.3);
  for(const x of [4.15,6.45])k.beam('steel',[x,.3,0],[x,127,0],.08);
  for(const y of ACCESS_LEVELS){
   const shape=new THREE.Shape();shape.moveTo(-2.1,-3);shape.lineTo(6.7,-3);shape.lineTo(6.7,3);shape.lineTo(-2.1,3);shape.closePath();
   const hole=new THREE.Path();hole.moveTo(-1.82,-1.4);hole.lineTo(-1.82,1.4);hole.lineTo(1.82,1.4);hole.lineTo(1.82,-1.4);hole.closePath();shape.holes.push(hole);
   const shaft=new THREE.Path();shaft.moveTo(4.07,-1.23);shaft.lineTo(4.07,1.23);shaft.lineTo(6.53,1.23);shaft.lineTo(6.53,-1.23);shaft.closePath();shape.holes.push(shaft);
   const deck=new THREE.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:false});deck.rotateX(Math.PI/2);deck.translate(0,y,0);k.geometry('steel',deck);
   for(const z of [-3,3]){
    k.beam('steel',[-2.1,y-.2,z],[6.7,y-.2,z],.18);
    for(const [left,right] of (z===3&&(y===43||y===126.5)?[[-2.1,-.95],[.95,6.7]]:[[-2.1,6.7]]))for(const h of [.55,1.1])k.beam('steel',[left,y+h,z],[right,y+h,z],.045);
   }
   for(const x of [-2.1,6.7])for(const h of [.55,1.1])k.beam('steel',[x,y+h,-3],[x,y+h,3],.045);
   for(const s of [-1,1])k.panel('edge',1.2,2.1,.07,5.3+s*.61,y+1.05,-1.34);
   k.panel('dark',2.6,.14,.2,5.3,y+2.18,-1.35);
  }
  for(let f=0;f<ACCESS_LEVELS.length-1;f++){
   const bottom=ACCESS_LEVELS[f],top=ACCESS_LEVELS[f+1],mid=(bottom+top)/2;
   const count=Math.ceil((top-bottom)/2/.18),rise=(top-bottom)/2/count,run=2.8/count;
   for(const [x,startY,direction] of [[-.95,bottom,1],[.95,mid,-1]]){
    for(let s=0;s<count;s++){
     const z=direction*(-1.4+(s+.5)*run),y=startY+(s+1)*rise;
     k.panel('steel',1.65,.055,run+.015,x,y-.0275,z);
     k.panel('yellow',1.52,.012,.025,x,y+.006,z-direction*(run/2-.02));
    }
    for(const dx of [-.81,.81]){
     const xr=x+dx;
     k.beam('steel',[xr,startY-.12,-1.4*direction],[xr,startY+(top-bottom)/2-.12,1.4*direction],.12);
     for(const h of [.55,1.1])k.beam('steel',[xr,startY+h,-1.4*direction],[xr,startY+(top-bottom)/2+h,1.4*direction],.045);
     for(const t of [0,.5,1])k.beam('steel',[xr,startY+t*(top-bottom)/2,direction*(-1.4+t*2.8)],[xr,startY+t*(top-bottom)/2+1.1,direction*(-1.4+t*2.8)],.045);
    }
   }
   k.panel('steel',4.2,.12,1.5,0,mid-.06,2.15);
   for(const h of [.55,1.1])k.beam('steel',[-2.05,mid+h,2.88],[2.05,mid+h,2.88],.045);
   for(const x of [-2.05,2.05])for(const h of [.55,1.1])k.beam('steel',[x,mid+h,1.4],[x,mid+h,2.88],.045);
   flights.push({sector,bottom,top,stepsPerFlight:count,riser:rise,tread:run,kind:'switchback-stair'});
  }
  for(const [y,end] of [[43,183.5],[126.5,180.98]]){
   const start=2.9,len=end-ACCESS_RADIUS-start;
   k.panel('steel',1.8,.12,len,0,y-.06,start+len/2);
   for(const x of [-.95,.95]){
    k.panel('steel',.12,.55,len,x,y-.42,start+len/2);
    for(let z=start;z<start+len+.01;z+=1.5)k.beam('steel',[x,y,z],[x,y+1.1,z],.05);
    for(const h of [.55,1.1])k.beam('steel',[x,y+h,start],[x,y+h,start+len],.05);
    k.panel('yellow',.06,.12,len,x,y+.06,start+len/2);
   }
  }
  const assembly=k.finish();const a=sector*Math.PI/40;assembly.position.set(Math.sin(a)*ACCESS_RADIUS,0,Math.cos(a)*ACCESS_RADIUS);assembly.rotation.y=a;
  assembly.userData={serviceCore:true,lift:'static architectural provision',galleryLevels:[43,126.5]};root.add(assembly);
 }
 root.userData={flights,certified:false,access:'stairs plus lift-shaft provision',radius:ACCESS_RADIUS};return root;
}
