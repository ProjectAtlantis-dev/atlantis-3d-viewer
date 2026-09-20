import * as THREE from 'three';
import {SNOWCAT_IDS} from '../vehicles/snowcat-catalog.js';
import {createSnowcat} from '../vehicles/snowcat.ts';
import {FINNISH_TRACKED_IDS,createFinnishTracked} from '../vehicles/finnish-tracked.ts';
import {equipmentArtKit,platform,enclosure} from './equipment-art-kit.ts';
import {SUPPORT_IDS,SUPPORT_CATALOG} from './support-catalog.js';
import {createCoastalContainerVessel} from '../vehicles/coastal-container-vessel.ts';
import {createLandingCraft} from '../vehicles/landing-craft.ts';
import {createLandingVariant,LANDING_VARIANTS} from '../vehicles/landing-craft-variants.ts';
export {SUPPORT_IDS,SUPPORT_CATALOG};
export function createSupportModel(id:string){
 if(!SUPPORT_IDS.includes(id))throw Error(`Unknown support asset: ${id}`);
 if(FINNISH_TRACKED_IDS.includes(id))return createFinnishTracked(id);
 if(SNOWCAT_IDS.includes(id))return createSnowcat(id);
 if(id==='support-ice-coaster')return createCoastalContainerVessel();
 if(id==='support-landing-craft')return createLandingCraft();
 if(id in LANDING_VARIANTS)return createLandingVariant(id);
 const k=equipmentArtKit(id,'#717d70');
 if(id==='sensor-panel-surveillance'){
  k.panel('edge',3,.25,3,0,.125,0);k.cylinder('paint',.48,2,0,1.25,0);
  k.cylinder('dark',.65,.15,0,2.25,0);
  k.panel('steel',1.85,.12,1.85,0,2.29,0);
  k.panel('paint',1.95,.08,1.95,0,3.97,0);
  for(let i=0;i<4;i++){
   const p=equipmentArtKit('fixed-sensor-panel','#798980');
   p.panel('paint',1.5,1.7,.22,0,0,0);p.panel('white',1.33,1.5,.035,0,0,.13);
   p.bolts(0,0,.16,1.39,1.57);p.panel('dark',1.16,.65,.2,0,0,-.2);
   const part=p.finish();part.rotation.y=i*Math.PI/2;part.position.set(Math.sin(i*Math.PI/2)*.85,3.1,Math.cos(i*Math.PI/2)*.85);k.root.add(part);
  }
  k.panel('edge',1,.25,1,1.6,.125,0);enclosure(k,1.6,0,.75,1.35,.65,.25);k.cable([[1.2,.4,0],[.6,.35,0],[.4,1.9,0]],.035);
 }else{
  platform(k,7.5,2.7,true);
  // Front axle and cab are shared physical components, not standalone copies.
  for(const x of [-1.43,1.43]){k.cylinder('rubber',.55,.36,x,.56,2.45,'x');k.cylinder('steel',.29,.39,x,.56,2.45,'x');k.panel('paint',.6,.12,1.3,x,1.18,2.45);}
  k.panel('paint',2.45,1.85,1.75,0,2.05,2.75,.12);k.panel('dark',2.2,.7,.04,0,2.48,3.645);
  for(const s of [-1,1]){
   k.panel('lens',1.03,.59,.045,s*.55,2.49,3.673);k.panel('white',.29,.15,.045,s*.91,1.47,3.663);
   k.panel('dark',.025,.68,1.12,s*1.238,2.48,2.75);k.panel('lens',.028,.55,.95,s*1.258,2.5,2.75);
   k.panel('dark',.03,.06,.24,s*1.26,1.99,2.29);k.panel('steel',.35,.075,.75,s*1.32,1.02,2.85);
   k.beam('steel',[s*1.22,2.66,3.3],[s*1.55,2.66,3.35],.025);k.panel('dark',.16,.3,.09,s*1.57,2.62,3.35);
  }
  k.grille(0,1.63,3.664,1.05,.38);k.panel('dark',2.65,.18,.18,0,1.2,3.72);
  if(id==='support-command'){
   enclosure(k,0,-1,2.5,2,4.8,1.12);
   for(const x of [-.7,.7]){k.cylinder('dark',.08,.18,x,3.25,-2.7);k.cylinder('steel',.02,1.5,x,4,-2.7);}
   k.panel('white',1.2,.1,.8,0,3.21,-.4);k.grille(0,2.65,1.44,1.6,.5);
  }else if(id==='support-maintenance'){
   enclosure(k,0,-2,2.5,1.8,2.5,1.12);
   k.panel('steel',2.3,.12,1.7,0,1.82,.15);enclosure(k,-.72,.1,.72,.62,1.4,1.14);
   for(let i=0;i<5;i++){k.panel('dark',.59,.075,.025,-.72,1.25+i*.1,.83);k.panel('steel',.2,.025,.04,-.72,1.25+i*.1,.855);}
   k.panel('dark',.5,.25,.35,.5,2,.1);k.cylinder('steel',.03,.55,.5,2,.1,'x');
   for(const x of [-1.1,1.1]){k.cylinder('steel',.035,1.8,x,2.05,.9);k.panel('white',.32,.19,.12,x,2.96,.9);}
  }else if(id==='support-resupply'){
   for(const x of [-.64,.64])for(const z of [-2.5,-.95,.6]){
    k.panel('dark',1.13,.14,1.25,x,1.18,z);k.panel('paint',1.06,1.08,1.17,x,1.77,z);
    k.panel('edge',1.11,.075,1.22,x,2.34,z);for(const s of [-1,1])k.panel('dark',.055,1.11,1.19,x+s*.35,1.77,z);
    k.markings(x,1.9,z+.599,.8);
   }
   for(const s of [-1,1]){for(const z of [-3.4,-1.4,1.1])k.panel('steel',.06,.75,.06,s*1.25,1.5,z);k.panel('steel',.065,.07,4.6,s*1.25,1.87,-1.15);}
  }else{
   enclosure(k,0,.2,2.45,.9,1.8,1.12);k.cylinder('dark',.5,.25,0,2.15,.15);
   k.panel('paint',.65,.48,3.9,0,2.52,-1.2);k.panel('steel',.34,.26,3.9,0,2.55,-1.6);
   for(const s of [-1,1])k.beam('steel',[s*.26,2.27,.3],[s*.26,2.5,-1.5],.095);
   k.cylinder('dark',.24,1.2,0,1.45,-2.6,'x');k.cylinder('steel',.12,.4,0,2.55,-3.55,'x');
   k.cable([[0,2.55,-3.55],[0,1.9,-3.6],[0,1.43,-2.6]],.018,'steel');
   k.panel('steel',2,.18,.5,0,1,-3.7);for(const x of [-.7,.7])k.panel('dark',.24,.38,.25,x,1.18,-3.7);
  }
 }
 const root=k.finish();root.userData={modelId:id,label:SUPPORT_CATALOG[id].label,units:'metres',visualOnly:true,simulationReady:false,artRevision:1,articulation:null};return root;
}
