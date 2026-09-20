import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
import {cityDomePoint} from './city-dome-layout.ts';
import {createServiceGallery,GALLERY} from './city-service-gallery.ts';

/** Normal recirculation only; no contaminant removal or smoke-control logic. */
export function createUpperCirculation(instance='dome'){
 const k=equipmentArtKit('upper-circulation','#a6bdc1'),tracks=[];
 const y=124,r=176.776695;
 const trunk=new THREE.TorusGeometry(r,1.1,16,256);trunk.rotateX(Math.PI/2);trunk.translate(0,y,0);k.geometry('edge',trunk);
 for(let i=0;i<32;i++){
  const a=i*Math.PI/16,x=Math.sin(a)*r,z=Math.cos(a)*r;
  const flange=new THREE.TorusGeometry(1.18,.075,8,40);flange.rotateY(a+Math.PI/2);flange.translate(x,y,z);k.geometry('steel',flange);
  for(let b=0;b<8;b++){const t=b*Math.PI/4,rad=1.18*Math.cos(t);const bolt=new THREE.CylinderGeometry(.036,.036,.17,6);bolt.rotateX(Math.PI/2);bolt.rotateY(a+Math.PI/2);bolt.translate(x+Math.sin(a)*rad,y+1.18*Math.sin(t),z+Math.cos(a)*rad);k.geometry('dark',bolt);}
 }
 k.root.add(createServiceGallery());
 const fans=[];
 for(let i=0;i<8;i++){
  const sector=5+i*10,[mountX,roof,mountZ]=cityDomePoint(sector,10),a=sector*Math.PI/40;
  const x=mountX,z=mountZ;
  const fan=equipmentArtKit(`canopy-fan-${instance}-${i}`,'#b4c8cc');
  const fy=roof-6,frameY=roof-4;
  const carrier=equipmentArtKit(`fan-carrier-${instance}-${i}`,'#a9bbc3');
  carrier.panel('steel',.8,.12,.8,x,roof-.2,z);
  carrier.beam('steel',[x,roof-.2,z],[x,frameY,z],.22);
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
   carrier.beam('steel',[x,frameY,z],[x+dx*1.825,frameY,z+dz*1.825],.12);
   carrier.beam('steel',[x,frameY+.7,z],[x+dx*1.4,frameY,z+dz*1.4],.08);
   carrier.beam('steel',[x+dx*1.825,frameY,z+dz*1.825],[x+dx*1.825,fy+.325,z+dz*1.825],.045);
   carrier.panel('rubber',.18,.12,.18,x+dx*1.825,fy+.41,z+dz*1.825);
  }
  k.root.add(carrier.finish());
  const profile=[[-.66,3.66],[-.55,3.61],[-.38,3.55],[.38,3.55],[.55,3.61],[.66,3.66]].map(([yy,rr])=>new THREE.Vector2(rr,yy));
  fan.geometry('paint',new THREE.LatheGeometry(profile,96));
  for(const dy of [-.65,.65])fan.ring('steel',3.65,.12,0,dy,0,'y');
  for(const angle of [0,Math.PI/2]){const s=Math.sin(angle),c=Math.cos(angle);fan.beam('steel',[-s*3.55,.62,-c*3.55],[s*3.55,.62,c*3.55],.15);}
  fan.cylinder('dark',.55,.5,0,.32,0);fan.cylinder('steel',.14,.4,0,.05,0);
  for(let i=0;i<36;i++){const a=i*Math.PI/18;
   for(const yy of [-.66,.66])fan.cylinder('steel',.045,.055,Math.sin(a)*3.65,yy,Math.cos(a)*3.65,'y',6);
   fan.panel('steel',.04,.38,.07,Math.sin(a)*.57,.35,Math.cos(a)*.57);
  }
  const rotorKit=equipmentArtKit(`circulation-rotor-${instance}-${i}`,'#b6cacf');
  rotorKit.cylinder('steel',.43,.18,0,-.18,0);
  for(let b=0;b<6;b++){
   const shape=new THREE.Shape();shape.moveTo(-.12,.32);shape.bezierCurveTo(-.4,1.2,-.38,2.8,-.08,3.2);shape.lineTo(.55,3.08);shape.bezierCurveTo(.67,2.1,.43,.8,.2,.32);shape.closePath();
   const g=new THREE.ExtrudeGeometry(shape,{depth:.05,bevelEnabled:true,bevelSize:.018,bevelThickness:.012,bevelSegments:2,curveSegments:12});g.rotateX(Math.PI/2);g.rotateZ(.15);g.translate(0,-.18,0);g.rotateY(b*Math.PI/3);rotorKit.geometry('paint',g);
  }
  const rotor=rotorKit.finish();rotor.userData.cityFan=true;rotor.userData.visualRate=.85;fan.root.add(rotor);
  // Stationary lower guard is below the full rotor envelope.
  for(let offset=-3;offset<=3;offset+=.6){const extent=Math.sqrt(3.5**2-offset**2);fan.beam('steel',[offset,-.62,-extent],[offset,-.62,extent],.04);}
  const housing=fan.finish();housing.scale.setScalar(.5);housing.position.set(x,fy,z);k.root.add(housing);
  fans.push({node:rotor.name,position:[x,fy,z],mount:[mountX,roof,mountZ],rotorRadius:1.62,shroudRadius:1.825});
  // Upper return grilles collect into a closed return trunk, not open roof exhaust.
  k.panel('edge',4,.5,3,mountX,y-1.25,mountZ);for(let j=-1.3;j<1.4;j+=.3)k.panel('dark',3.7,.06,.12,mountX,y-1.54,mountZ+j);
  // Equipment support stays below the walking surface; no solid beam across the route.
  k.beam('steel',[mountX,y-2,mountZ],[Math.sin(a)*(r+3),GALLERY.floor-.4,Math.cos(a)*(r+3)],.18);
  const values=[];for(let q=0;q<=4;q++)values.push(...new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),q*Math.PI/2).toArray());
  tracks.push(new THREE.QuaternionKeyframeTrack(`${rotor.name}.quaternion`,[0,2,4,6,8],values));
 }
 // Four return risers feed the existing 185 m lower return main.
 for(const sector of [10,30,50,70]){
  const a=sector*Math.PI/40,x=Math.sin(a)*r,z=Math.cos(a)*r;
  k.beam('edge',[x,y,z],[x,40,z],1.4);k.beam('edge',[x,40,z],[Math.sin(a)*185,40,Math.cos(a)*185],1.4);
  for(const sy of [40,80,120]){
   k.panel('paint',.4,.6,.3,x+1,sy,z);k.panel('lens',.25,.3,.04,x+1,sy,z+.18);
   k.beam('steel',[x,sy,z],[x+1,sy,z],.08);
  }
 }
 // Perimeter condensate collection is separate from air-handling trunks.
 const root=k.finish();root.userData={circuit:'normal-recirculation',fans,visualOnly:true,engineered:false};root.animations=[new THREE.AnimationClip(`Circulation_Fans_${instance}`,8,tracks)];return root;
}
export function updateCityFans(root:THREE.Object3D,dt:number,enabled:boolean){
 if(!Number.isFinite(dt)||dt<=0||!enabled)return;
 root.traverse(o=>{if(o.userData.cityFan)o.rotation.y=(o.rotation.y+Math.min(dt,.1)*o.userData.visualRate)%(Math.PI*2);});
}

export function createHeatRecoverySkid(){
 const k=equipmentArtKit('heat-recovery-skid','#91acb6');
 k.panel('steel',10,.3,5,0,.15,0);k.panel('paint',6,3.2,3,0,1.9,0);
 for(const x of [-2,0,2])k.hatch(x,1.9,1.52,1.65,2.6);
 for(const s of [-1,1])for(const z of [-.8,.8]){
  k.panel(s===1?'edge':'paint',2,1,1,s*3.9,1.9,z);
  k.panel('steel',.12,1.16,1.16,s*3.2,1.9,z);
 }
 // Visual filter/service sections and heat-exchange core, not an engineering cutaway.
 for(let x=-1.2;x<1.3;x+=.22)k.panel('steel',.05,.7,2,x,3.88,0);
 k.panel('dark',2.6,.12,2.2,0,4.28,0);k.panel('lens',.5,.4,.06,2,2,1.61);
 const root=k.finish();root.userData={circuit:'normal-outdoor-air-heat-recovery',visualOnly:true,engineered:false};return root;
}
