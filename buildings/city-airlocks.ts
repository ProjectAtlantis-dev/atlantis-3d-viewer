import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
import {airlockDemoPose,applyAirlockPose} from './airlock-animation.js';
export const AIRLOCK_IDS=['future-airlock-pedestrian','future-airlock-vehicle','future-decon-pedestrian','future-decon-vehicle'];
export function createCityAirlock(id:string){
 const vehicle=id.endsWith('vehicle'),decon=id.includes('decon'),opening=vehicle?7:2.4;
 const w=opening*2+1,h=vehicle?7:3.4,length=vehicle?24:9,deck=.25;
 const k=equipmentArtKit(id,'#d5dfdf');
 k.panel('steel',w+.6,.25,length+.5,0,.125,0);k.panel('dark',opening,.035,length,0,.27,0);
 // Thin floor thresholds and entry aprons; not stairs across the vehicle path.
 for(const s of [-1,1]){k.panel('steel',opening,.06,1.2,0,.26,s*(length/2+.35));
  k.panel('yellow',.07,.02,length,s*(opening/2-.12),.3,0);
 }
 const shell=equipmentArtKit('airlock-shell','#d5dfdf');
 shell.panel('paint',w,.2,length,0,h+.4,0);for(const s of [-1,1])shell.panel('paint',.2,h,length,s*(w/2-.1),h/2+.3,0);
 for(let z=-length/2;z<=length/2;z+=length/6){shell.panel('steel',.18,h,.18,-w/2+.2,h/2+.3,z);shell.panel('steel',.18,h,.18,w/2-.2,h/2+.3,z);shell.panel('steel',w,.16,.18,0,h+.28,z);}
 k.root.add(shell.finish());
 for(const [end,z] of [['outer',length/2],['inner',-length/2]] as const){
  for(const side of [-1,1]){
   k.panel('paint',(w-opening)/2,h,.35,side*(opening/2+(w-opening)/4),h/2+.3,z);
   k.panel('dark',.14,h,.12,side*(opening/2+.05),h/2+.3,z+.22);
   const leaf=equipmentArtKit(`${end}-leaf-${side}`,'#91afb9');
   leaf.panel('paint',opening/2-.025,h-.12,.16,0,h/2+.28,0);
   leaf.panel('dark',.045,h-.15,.025,-side*(opening/4-.04),h/2+.28,.09);
   leaf.panel('lens',Math.min(.6,opening/3),.65,.025,0,1.8,.095);
   leaf.panel('yellow',opening/2-.14,.08,.025,0,.52,.095);
   const root=leaf.finish();root.position.set(side*opening/4,0,z);k.root.add(root);
  }
  k.panel('steel',w,.26,.6,0,h+.27,z);k.panel('dark',opening+.4,.15,.3,0,h+.5,z);
  k.panel('dark',.38,.6,.16,opening/2+.36,1.3,z+.3);k.panel('lens',.27,.34,.025,opening/2+.36,1.4,z+.4);
  const light=new THREE.Mesh(new THREE.BoxGeometry(.22,.12,.08),new THREE.MeshStandardMaterial({color:'#a3b9d5'}));light.name=`${end}-status`;light.position.set(opening/2+.36,1.8,z+.43);k.root.add(light);
 }
 // Chamber lights, ceiling ventilation, occupancy sensors and separate equipment cabinets.
 for(let z=-length/2+1;z<length/2;z+=vehicle?4:2){
  k.panel('dark',opening*.6,.12,.4,0,h+.12,z);k.panel('white',opening*.56,.05,.32,0,h+.03,z);
  for(const x of [-opening*.22,opening*.22])k.beam('steel',[x,h+.17,z],[x,h+.31,z],.065);
  for(const side of [-1,1]){
   // Shallow louvred housing: its rear plate overlaps the inner wall by 1 cm.
   // Previous boxes stopped short of the wall and had no visible grille face.
   const vent=equipmentArtKit(`wall-vent-${side}-${z}`,'#c2ced0');
   vent.panel('paint',.78,.62,.12,0,0,0);vent.grille(0,0,.075,.64,.48);
   const housing=vent.finish();housing.rotation.y=-side*Math.PI/2;
   housing.position.set(side*(w/2-.25),h-.6,z);housing.userData.mount={kind:'wall',innerX:side*(w/2-.2),side};k.root.add(housing);
   // Sensor has a ceiling drop bracket and housing, rather than a loose lens.
   const sensor=equipmentArtKit(`ceiling-sensor-${side}-${z}`,'#b8c6cb');
   sensor.beam('steel',[0,0,0],[0,.56,0],.055);
   sensor.panel('paint',.18,.2,.22,0,.02,0);sensor.panel('lens',.09,.09,.025,0,-.03,.125);
   sensor.panel('steel',.24,.035,.28,0,.54,0);
   const mounted=sensor.finish();mounted.position.set(side*(opening/2+.15),h-.25,z);mounted.userData.mount={kind:'ceiling',undersideY:h+.3};k.root.add(mounted);
  }
 }
 for(const side of [-1,1]){k.panel('paint',1.1,2,1.1,side*(w/2+.65),1.25,0);k.grille(side*(w/2+.65),1.4,.57,.8,.8);}
 if(!vehicle){k.panel('paint',.4,.5,2,-opening/2-.35,.65,0);k.panel('steel',.48,.1,2,-opening/2-.35,.95,0);}
 if(decon){
  // Illustrative spray arch, runoff capture and isolated service tanks only.
  // No chemistry, dose, treatment protocol or efficacy is modelled.
  for(const z of [-length*.22,length*.22]){
   for(const s of [-1,1])k.cylinder('steel',.055,h-.5,s*(opening/2+.18),h/2,z);
   k.beam('steel',[-opening/2-.18,h-.25,z],[opening/2+.18,h-.25,z],.1);
   for(const x of [-opening*.35,0,opening*.35])k.cylinder('dark',.06,.13,x,h-.35,z);
   k.panel('steel',opening,.025,.55,0,.3,z);
   for(let x=-opening/2+.1;x<opening/2;x+=.18)k.panel('dark',.045,.012,.5,x,.32,z);
  }
  for(const z of [-1,1]){k.cylinder('paint',.55,2.1,w/2+1,1.1,z);k.cylinder('steel',.58,.1,w/2+1,2.18,z);}
  k.cable([[w/2+1,1.8,1],[w/2+.2,1.8,1],[opening/2+.18,1.8,length*.22]],.035,'rubber');
  const mist=new THREE.Group();mist.name='decon-visual';
  const mat=new THREE.MeshBasicMaterial({color:'#a6d8eb',transparent:true,opacity:.15,depthWrite:false});
  for(const z of [-length*.22,length*.22])for(const x of [-opening*.35,0,opening*.35]){
   const jet=new THREE.Mesh(new THREE.ConeGeometry(vehicle?.6:.25,h-1,12,1,true),mat);jet.position.set(x,(h-1)/2+.35,z);mist.add(jet);
  }
  k.root.add(mist);
 }
 const root=k.finish();root.userData={modelId:id,units:'metres',visualOnly:true,simulationReady:false,airlock:{opening,height:h,length,decon,pose:{outer:0,inner:0,processing:false},target:{outer:0,inner:0},remaining:0,demoTime:0},connectors:[{id:'outside',position:[0,0,length/2],type:vehicle?'vehicle-airlock':'pedestrian-airlock'},{id:'inside',position:[0,0,-length/2],type:vehicle?'vehicle-airlock':'pedestrian-airlock'}]};
 applyAirlockPose(root,{outer:0,inner:0,processing:false});
 const times=[],tracks=[];
 for(let i=0;i<=200;i++)times.push(i/10);
 for(const end of ['outer','inner'])for(const side of [-1,1]){
  const values=times.flatMap(t=>[side*(opening/4+airlockDemoPose(t,decon)[end]*opening/2),0,end==='outer'?length/2:-length/2]);
  tracks.push(new THREE.VectorKeyframeTrack(`${end}-leaf-${side}.position`,times,values));
 }
 if(decon)tracks.push(new THREE.VectorKeyframeTrack('decon-visual.scale',[0,6.99,7,9.99,10,20],[0,0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0,0]));
 root.animations=[new THREE.AnimationClip('Airlock_Sequence_Demo',20,tracks)];return root;
}
