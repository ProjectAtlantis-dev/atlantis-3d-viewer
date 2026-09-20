import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
import {ACCESS_SECTORS} from './city-structural-access.ts';
import {cityDomePoint} from './city-dome-layout.ts';
export const GALLERY={inner:178.776695,outer:180.976695,floor:126.5,thickness:.18};
/** Separate deck and guard geometry: lift approaches pass ABOVE the return trunk. */
export function createServiceGallery(){
 const k=equipmentArtKit('upper-service-gallery','#b0bec4'),d=GALLERY,steps=384;
 const entryAngles=ACCESS_SECTORS.map(s=>s*Math.PI/40);
 const nearEntry=(a:number)=>entryAngles.some(e=>Math.abs(Math.atan2(Math.sin(a-e),Math.cos(a-e)))*d.inner<1.2);
 const p=(r:number,y:number,a:number)=>[Math.sin(a)*r,y,Math.cos(a)*r];
 for(let sector=0;sector<80;sector+=5){
  const a=sector*Math.PI/40,anchor=cityDomePoint(sector,10);
  k.beam('steel',[anchor[0]*.999,anchor[1]-.18,anchor[2]*.999],p(d.inner-.2,d.floor-.3,a),.16);
  k.beam('steel',[anchor[0]*.999,anchor[1]-.18,anchor[2]*.999],p(d.outer+.2,d.floor-.3,a),.12);
  k.beam('steel',p(d.inner-.2,d.floor-.3,a),p(d.outer,d.floor-.3,a),.16);
 }
 for(let i=0;i<steps;i++){
  const a=i*Math.PI*2/steps,b=(i+1)*Math.PI*2/steps;
  // Closed-thickness modular deck panels; seams do not protrude into walking space.
  k.quad('steel',[p(d.outer,d.floor,a),p(d.outer,d.floor,b),p(d.inner,d.floor,b),p(d.inner,d.floor,a)]);
  k.quad('dark',[p(d.inner,d.floor-d.thickness,a),p(d.inner,d.floor-d.thickness,b),p(d.outer,d.floor-d.thickness,b),p(d.outer,d.floor-d.thickness,a)]);
  for(const r of [d.inner,d.outer]){
   k.beam('steel',p(r,d.floor-.09,a),p(r,d.floor-.09,b),.16);
   if(r===d.inner&&nearEntry((a+b)/2))continue;
   k.beam('steel',p(r,d.floor,a),p(r,d.floor+1.12,a),.055);
   for(const h of [.55,1.12])k.beam('steel',p(r,d.floor+h,a),p(r,d.floor+h,b),.05);
   k.beam('yellow',p(r,d.floor+.08,a),p(r,d.floor+.08,b),.09);
  }
  for(const f of [.25,.5,.75]){const angle=a+(b-a)*f;k.beam('dark',p(d.inner+.15,d.floor+.006,angle),p(d.outer-.15,d.floor+.006,angle),.013);}
 }
 const root=k.finish();root.userData.layout={...d,returnTrunkTop:125.1,entryAngles};return root;
}
