import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';

/** Mission bodies share a local deck datum: Y=0, +Z toward the cab. */
export function trackedMissionModule(role:string,color:string){
 const k=equipmentArtKit(`mission-${role}`,color);
 k.panel('dark',2.12,.12,3.35,0,.03,0);
 for(let z=-1.5;z<=1.5;z+=.18)k.panel('steel',2,.012,.018,0,.097,z);
 for(const s of [-1,1])for(const z of [-1.5,-.75,0,.75,1.5])k.ring('steel',.065,.018,s*1.04,.16,z,'x');
 if(role==='civilian'||role==='military'||role==='plow'){
  k.panel('paint',2.16,1.48,3.35,0,.84,0);k.panel('edge',2.24,.07,3.42,0,1.615,0);
  for(const s of [-1,1]){
   for(const z of [-1.4,-.7,0,.7,1.4])k.panel('edge',.035,1.4,.04,s*1.09,.85,z);
   if(role==='civilian')for(const z of [-1.03,0,1.03]){
    k.panel('dark',.035,.66,.88,s*1.102,1.11,z);k.panel('lens',.025,.57,.79,s*1.124,1.11,z);
    k.panel('edge',.03,.025,.82,s*1.14,1.12,z);
   }
   if(role==='plow')for(const z of [-.95,.25]){
    k.panel('dark',.04,.8,.95,s*1.11,.7,z);k.panel('paint',.03,.73,.88,s*1.14,.7,z);
    k.panel('steel',.035,.04,.2,s*1.165,.84,z);
    for(let y=.43;y<.7;y+=.075)k.panel('dark',.035,.024,.67,s*1.165,y,z);
   }
   if(role==='military'){
    k.panel('dark',.17,.47,1.3,s*1.12,.8,-.5);
    for(const z of [-1,-.1])k.panel('edge',.19,.5,.035,s*1.12,.8,z);
   }
  }
  const door=equipmentArtKit('mission-rear-door',color);door.hatch(0,.82,0,1.35,1.3);
  const d=door.finish();d.position.z=-1.69;d.rotation.y=Math.PI;k.root.add(d);
  for(const y of [-.02,-.26])k.panel('steel',.95,.06,.27,0,y,-1.82);
  for(const s of [-1,1])k.beam('steel',[s*.44,.13,-1.69],[s*.44,-.26,-1.84],.04);
  k.panel('dark',.66,.09,.6,0,1.68,.3);k.panel('paint',.58,.06,.52,0,1.75,.3);
 }else{
  // Open deck, no hidden full-height box beneath the cargo or winch.
  for(const s of [-1,1])k.panel('paint',.08,.24,3.35,s*1.06,.22,0);
  for(const x of [-.94,0,.94])k.beam('steel',[x,.15,1.58],[x,1.3,1.58],.065);
  for(let y=.35;y<1.4;y+=.2)k.panel('dark',2,.035,.04,0,y,1.58);
  if(role==='logistics'){
   for(const [z,h] of [[-.88,.83],[.55,1.03]]){
    k.panel('edge',1.65,.12,1.12,0,.18,z);k.panel('paint',1.55,h,1.02,0,.27+h/2,z);
    for(const x of [-.68,.68]){
     k.panel('dark',.045,h+.05,1.06,x,.27+h/2,z);
     k.panel('yellow',.045,.025,1.14,x,.28+h,z);
     k.panel('steel',.1,.14,.08,x,.5,z+.55);
    }
    for(const x of [-.73,.73])k.panel('steel',.04,h,.04,x,.27+h/2,z+.52);
   }
  }else if(role==='recovery')addRecovery(k,color);
 }
 return k.finish();
}
function addRecovery(k:ReturnType<typeof equipmentArtKit>,color:string){
 // Rear-facing winch on a transverse foundation, with a clear cable corridor.
 k.panel('steel',1.9,.18,.85,0,.23,-.83);
 const drum=equipmentArtKit('recovery-winch-drum',color);
 drum.cylinder('dark',.19,.66,0,0,0,'x');
 for(const x of [-.36,.36])drum.cylinder('paint',.28,.045,x,0,0,'x');
 for(let x=-.3;x<=.3;x+=.025)drum.ring('steel',.2,.012,x,0,0,'x');
 const d=drum.finish();d.position.set(0,.59,-.83);k.root.add(d);
 for(const s of [-1,1]){
  k.panel('paint',.13,.54,.6,s*.47,.51,-.83);k.cylinder('steel',.08,.2,s*.46,.59,-.83,'x');
  k.panel('dark',.6,.66,1.12,s*.69,.46,.52);k.panel('paint',.62,.61,1.08,s*.69,.47,.52);
  k.panel('steel',.22,.035,.065,s*.69,.66,1.07);
  for(let z=.13;z<.97;z+=.13)k.panel('yellow',.43,.04,.07,s*.69,.82,z);
  k.beam('steel',[s*.87,.3,-1.4],[s*.87,1.28,-1.4],.045);
  k.panel('dark',.22,.14,.12,s*.87,1.29,-1.4);k.panel('white',.18,.1,.02,s*.87,1.29,-1.47);
 }
 k.cylinder('dark',.18,.26,.69,.59,-.83,'x');
 // Four fairlead rollers. Cable exits underneath the drum, through the clear aperture.
 for(const y of [.29,.51])k.cylinder('steel',.055,.67,0,y,-1.65,'x');
 for(const x of [-.35,.35])k.cylinder('steel',.055,.32,x,.4,-1.65);
 k.beam('steel',[0,.4,-.84],[0,.4,-1.65],.024);
 const cable=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1,8),new THREE.MeshStandardMaterial({color:'#8b9498',metalness:.8,roughness:.4}));
 cable.name='recovery-cable';cable.rotation.x=Math.PI/2;k.root.add(cable);
 const hook=equipmentArtKit('recovery-hook',color);hook.ring('steel',.085,.025,0,0,0,'y');hook.cylinder('steel',.028,.18,0,0,.08,'x');k.root.add(hook.finish());
 // Tow bar is visibly stowed along the deck centre, not an unattached towing animation.
 for(const x of [-.23,.23])k.beam('steel',[x,.26,1.35],[0,.26,-.12],.065);
 k.ring('steel',.085,.024,0,.26,-.17,'y');
 for(const z of [.15,1.25])k.panel('dark',.65,.06,.08,0,.29,z);
}
export function updateRecovery(root:THREE.Object3D,payout:number){
 const cable=root.getObjectByName('recovery-cable'),hook=root.getObjectByName('recovery-hook'),drum=root.getObjectByName('recovery-winch-drum');
 if(!cable||!hook||!drum)return;
 const length=.2+Math.max(0,Math.min(1,payout))*2;
 cable.scale.y=length;cable.position.set(0,.4,-1.65-length/2);
 hook.position.set(0,.4,-1.65-length);drum.rotation.x=-(length-.2)/.2;
}
