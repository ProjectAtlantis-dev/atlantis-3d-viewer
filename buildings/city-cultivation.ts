import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';

/** Empty pilot cultivation hardware. Water chemistry/crop production are not simulated. */
export function createCultivationBay(){
 const k=equipmentArtKit('hydroponic-pilot-bay','#c3d3cf');
 k.panel('steel',24,.24,24,0,.12,0);
 for(const x of [-11.6,11.6])for(const z of [-11,0,11]){
  k.panel('steel',.5,.08,.5,x,.28,z);k.beam('paint',[x,.3,z],[x,5.8,z],.18);
 }
 for(const z of [-11,-5,0,4,11])k.beam('steel',[-11.6,5.8,z],[11.6,5.8,z],.22);
 for(const x of [-11.6,11.6])k.beam('steel',[x,5.8,-11],[x,5.8,11],.22);
 const beds=[];
 for(const [i,x] of [-7,-3,1].entries())for(const z of [-5,4]){
  const b=equipmentArtKit(`raft-bed-${i}-${z}`,'#c0cfcc');
  for(const dx of [-.85,.85])for(const dz of [-2.8,0,2.8]){
   b.panel('steel',.3,.06,.3,dx,.3,dz);b.beam('steel',[dx,.3,dz],[dx,1.1,dz],.09);
  }
  b.panel('steel',2,.12,6,0,1.04,0);b.panel('dark',1.8,.045,5.8,0,1.14,0);
  for(const dx of [-.96,.96])b.panel('paint',.08,.55,6,dx,1.35,0);
  for(const dz of [-2.96,2.96])b.panel('paint',2,.55,.08,0,1.35,dz);
  for(const dz of [-2,-1,0,1,2])b.panel('white',1.8,.035,.86,0,1.59,dz);
  // Unplanted covered bed; no blue fake water/roots. Sample and drain at service end.
  b.cylinder('steel',.05,.7,.6,.8,3.05);b.panel('edge',.18,.13,.16,.6,.55,3.05);
  const bed=b.finish();bed.position.set(x,0,z);bed.userData={cultivationBed:'raft',plantsDeferred:true};k.root.add(bed);beds.push(bed.name);
  for(const dx of [-.7,.7]){
   k.beam('steel',[x+dx,5.8,z],[x+dx,2.9,z],.025);
   k.panel('dark',.22,.12,5.6,x+dx,2.84,z);
   k.panel('white',.17,.025,5.45,x+dx,2.765,z);
  }
  // Feed and return terminate on visibly distinct headers.
  k.beam('edge',[x-.6,1.5,z+3],[x-.6,1.5,9.2],.07);
  k.beam('steel',[x+.6,.55,z+3.05],[x+.6,.55,9.7],.09);
 }
 // Separate NFT trial: sloped channels with end collector, not unsupported tubes.
 for(const z of [-7,-4,-1])for(const x of [5,9])k.beam('steel',[x,.3,z],[x,1.4,z],.1);
 for(const z of [-7,-4,-1])k.beam('steel',[4.8,1.3,z],[9.2,1.3,z],.1);
 for(let x=5;x<=9;x+=.65){
  k.beam('white',[x,1.6,-7],[x,1.4,-1],.16);
  for(let z=-6.7;z<-.9;z+=.45)k.cylinder('dark',.046,.012,x,1.61-(z+7)/30,z);
 }
 k.panel('edge',4.7,.25,.35,7,1.27,-.7);
 k.beam('edge',[7,1.2,-.7],[7,.6,-.7],.12);k.beam('edge',[7,.6,-.7],[7,.6,8],.12);
 // Dedicated covered reservoirs and utility station with removable filter canisters.
 for(const [x,r] of [[-7,1.1],[0,1.1],[7,.8]]){
  k.cylinder('paint',r,2,x,1.25,9.3);k.cylinder('steel',r+.05,.08,x,2.29,9.3);
  k.cylinder('dark',.24,.1,x,2.37,9.3);k.panel('yellow',r*1.2,.18,.02,x,1.6,9.3+r+.015);
  for(const dx of [-.55,.55])k.panel('steel',.14,.3,.5,x+dx,.35,9.3);
 }
 k.beam('edge',[-7,1.5,9.2],[1,1.5,9.2],.1);
 k.beam('steel',[-7,.55,9.7],[1,.55,9.7],.14);
 k.panel('dark',1.5,.3,1,3,.5,9);k.cylinder('edge',.22,.7,3,.84,9,'x');
 k.beam('edge',[3,1.1,9],[3,1.5,9.2],.1);k.beam('edge',[3,1.5,9.2],[0,1.5,9.2],.1);
 for(const x of [3.7,4.2]){k.cylinder('white',.16,.8,x,1.05,9);k.beam('steel',[x,1.45,9],[3,1.45,9],.05);}
 k.panel('paint',1.8,2.2,.7,10,1.4,7);k.hatch(10,1.5,7.37,1.5,1.8);k.panel('lens',.7,.4,.025,10,1.75,7.49);
 for(const x of [-10.7,10.7]){k.panel('dark',.35,.02,21,x,.255,0);for(let z=-10;z<=10;z+=.3)k.panel('steel',.33,.015,.045,x,.272,z);}
 const root=k.finish();root.traverse((o:any)=>{if(o.isMesh&&o.material.name==='white'){o.material.emissive.set('#d4efff');o.material.emissiveIntensity=.12;}});
 for(const x of [-5,1]){const light=new THREE.SpotLight('#dbefff',1800,18,.8,.65,2);light.position.set(x,4,0);light.target.position.set(x,0,0);light.userData.cityLight=true;light.userData.nominalIntensity=1800;root.add(light,light.target);}
 root.userData={visualOnly:true,plantsDeferred:true,beds,systems:['raft','NFT','separate-reservoirs'],ports:{acceptedWater:[7,1.2,10.1],containedWaste:[10.7,.25,10.5]},engineered:false};return root;
}

export function createEmptyPlanter(length=12){
 const k=equipmentArtKit('empty-architectural-planter','#c2cecb');
 k.panel('steel',length,.16,3.2,0,.38,0);
 for(const z of [-1.55,1.55]){k.panel('paint',length,.8,.14,0,.8,z);k.panel('steel',length+.1,.09,.2,0,1.22,z);}
 for(const x of [-length/2+.07,length/2-.07])k.panel('paint',.14,.8,3.2,x,.8,0);
 k.panel('dark',length-.3,.06,2.9,0,.85,0);
 for(const x of [-length/2+1,length/2-1])k.panel('steel',.5,.25,2.9,x,.2,0);
 k.cylinder('edge',.05,.7,length/2-.3,.58,0);
 const root=k.finish();root.userData={plantsDeferred:true,drainPort:[length/2-.3,.23,0]};return root;
}
