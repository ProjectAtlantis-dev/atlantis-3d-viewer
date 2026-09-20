import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
import {runningGear,plow,addHydraulics,updateFinnishTracked} from './finnish-tracked.ts';
import {trackedMissionModule} from './tracked-mission-modules.ts';
import {SNOWCAT_IDS} from './snowcat-catalog.js';

/** Conventional single-chassis snowcat, not a reskinned protected carrier. */
export function createSnowcat(id:string){
 if(!SNOWCAT_IDS.includes(id))throw Error(`Unknown snowcat: ${id}`);
 const role=id.slice('support-snowcat-'.length),color={civilian:'#c64e39',military:'#6e7761',logistics:'#447e99',plow:'#d3a43c',recovery:'#c77938'}[role]!;
 const k=equipmentArtKit(id,color);
 k.panel('dark',1.8,.42,6,0,.86,-.2);k.panel('paint',2.18,.16,6.15,0,1.12,-.2);
 for(const s of [-1,1]){
  const gear=runningGear(k.root,`snowcat-${s<0?'left':'right'}`,s*1.22,-.15,2.45,.5,.9,7,true);gear.position.y=.03;
  k.panel('dark',.93,.055,5.9,s*1.22,1.18,-.15);
  for(let z=-2.8;z<2.7;z+=.25)k.panel('steel',.12,.02,.045,s*1.67,1.22,z);
 }
 // Cab uses structural posts and actual glazing panels, with visible interior.
 k.panel('paint',2.03,.37,2.34,0,1.43,1.68,.12);
 k.panel('paint',1.94,.13,2.14,0,2.78,1.55,.1);
 for(const s of [-1,1]){
  const frontBottom=[s*.98,1.58,2.88],frontTop=[s*.88,2.72,2.58],rearBottom=[s*.98,1.58,.52],rearTop=[s*.88,2.72,.52];
  k.beam('dark',frontBottom,frontTop,.095);k.beam('dark',rearBottom,rearTop,.09);
  k.beam('dark',rearTop,frontTop,.07);k.beam('dark',rearBottom,frontBottom,.065);
  k.quad('lens',s<0?[frontBottom,frontTop,rearTop,rearBottom]:[rearBottom,rearTop,frontTop,frontBottom]);
  k.beam('dark',[s*.98,1.58,1.12],[s*.88,2.72,1.12],.055);
  k.panel('dark',.04,.075,.22,s*1.01,1.57,1.23);
  k.beam('steel',[s*.95,2.55,2.47],[s*1.25,2.55,2.59],.03);
  k.panel('dark',.18,.3,.1,s*1.25,2.48,2.59);
  k.panel('dark',.42,.23,.12,s*.71,1.5,2.91);
  for(const x of [-.11,.11])k.cylinder('white',.067,.025,s*.71+x,1.5,2.98,'z');
  k.cylinder('yellow',.075,.13,s*.76,2.9,.67);
  k.panel('dark',.37,.18,.17,s*.63,2.8,2.58);
  for(const dx of [-.12,0,.12])k.cylinder('white',.042,.025,s*.63+dx,2.8,2.68,'z');
  k.panel('dark',.12,.65,.08,s*.95,1.31,.75);
 }
 k.quad('lens',[[-.93,1.61,2.89],[.93,1.61,2.89],[.85,2.69,2.59],[-.85,2.69,2.59]]);
 k.panel('paint',1.87,1.14,.065,0,2.15,.51);
 k.panel('dark',1.35,.7,.03,0,2.23,.466);k.panel('lens',1.27,.62,.02,0,2.23,.444);
 k.beam('dark',[0,1.6,2.9],[0,2.7,2.6],.04);
 for(const s of [-1,1])k.beam('dark',[s*.58,1.63,2.93],[s*.31,2.48,2.71],.026);
 k.panel('dark',1.75,.19,.37,0,1.72,2.39);
 for(const x of [-.49,.49]){
  k.panel('dark',.49,.13,.47,x,1.49,1.52);k.panel('dark',.48,.6,.13,x,1.78,1.27,.08);
  k.cylinder('steel',.065,.23,x,1.34,1.52);k.panel('dark',.09,.27,.09,x+.26,1.7,1.72);
 }
 k.panel('dark',.28,.2,.045,-.45,1.91,2.22);k.panel('lens',.24,.16,.05,-.45,1.92,2.19);
 const mission=trackedMissionModule(role,color);mission.position.set(0,1.22,-1.56);k.root.add(mission);
 if(role==='plow'){k.root.add(plow(2.97));addHydraulics(k.root,2.97);}
 const root=k.finish();
 // Cab glazing is separate from the shell so the authored seats remain visible.
 for(const child of root.children)if(child instanceof THREE.Mesh&&child.material.name==='lens'){
  const material=child.material as THREE.MeshStandardMaterial;material.transparent=true;material.opacity=.58;material.depthWrite=false;material.side=THREE.DoubleSide;
 }
 root.userData={...root.userData,modelId:id,family:'snowcat',role,trackedRig:true,articulated:false,plow:role==='plow',recovery:role==='recovery',visualOnly:true,simulationReady:false,units:'metres',referenceBased:true,limitsVerified:false};
 updateFinnishTracked(root,0,0,0,0,0);return root;
}
