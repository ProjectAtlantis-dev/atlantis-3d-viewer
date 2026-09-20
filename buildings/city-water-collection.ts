import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
import {cityDomePoint} from './city-dome-layout.ts';
/** Interior envelope condensate only. No connection to irrigation or potable water. */
export function createDomeWaterCollection(){
 const k=equipmentArtKit('dome-condensate-collection','#9cbbc1');
 const p=(s:number,row:number)=>{const q=cityDomePoint(s,row,.55);return [q[0]*.998,q[1],q[2]*.998];};
 // Shallow open channels integrated beneath the lower glazing framing.
 for(let s=0;s<80;s++){
  if(Math.min((s+.5)%20,20-(s+.5)%20)<1.01)continue;
  const a=p(s,0),b=p(s+1,0);
  k.beam('steel',a,b,.22);
  for(const dy of [-.05,.15])k.beam('edge',[a[0],a[1]+dy,a[2]],[b[0],b[1]+dy,b[2]],.07);
 }
 const collectors=[];
 for(const s of [2,18,22,38,42,58,62,78]){
  // Downpipe follows the same rib polyline; it never floats away from the shell.
  for(let row=0;row<10;row++){
   const a=p(s,row),b=p(s,row+1);k.beam('edge',a,b,.12);
   k.panel('steel',.28,.15,.28,a[0],a[1],a[2]);
  }
  const a=p(s,0),unit=equipmentArtKit(`condensate-inspection-${s}`,'#a8bdc1');
  unit.panel('paint',1.1,1,1.1,0,.75,0);unit.panel('steel',1.18,.08,1.18,0,1.29,0);unit.panel('dark',.3,.04,.3,0,1.35,0);
  const r=unit.finish();r.position.set(a[0],0,a[2]);k.root.add(r);
  k.beam('edge',a,[a[0],1.33,a[2]],.12);collectors.push({sector:s,position:[a[0],0,a[2]],outlet:'below-grade collection provision'});
 }
 const root=k.finish();root.userData={circuit:'untreated-envelope-condensate',collectors,irrigationConnected:false,visualOnly:true};return root;
}
