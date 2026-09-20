import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
import {createCoasterPropulsion} from './coaster-propulsion.ts';
import {bakeLandingRampClip} from './landing-craft.ts';

export const LANDING_VARIANTS={
 'support-landing-craft-large':{length:40,beam:10,deck:3.1,ramp:6,rampWidth:6.5,cabinWidth:7.6,cabinDepth:6,paint:'#d6ddda'},
 'support-landing-craft-small':{length:11,beam:3.8,deck:1.25,ramp:2.5,rampWidth:2.7,cabinWidth:2.35,cabinDepth:2.8,paint:'#a5b4bc'},
};

/** Purpose-built sizes with human-scale fittings, not scaled copies of the medium craft. */
export function createLandingVariant(id:string){
 const p=LANDING_VARIANTS[id];if(!p)throw Error(`Unknown landing variant ${id}`);
 const large=id.endsWith('large'),k=equipmentArtKit(id,p.paint);
 const bow=p.length/2,stern=-bow,half=p.beam/2,y=p.deck;
 const shape=new THREE.Shape();
 const gearScale=large?1:.46,underStern=large?2.2:1.02;
 shape.moveTo(stern,underStern);shape.lineTo(stern+3*gearScale,underStern);shape.lineTo(stern+6*gearScale,0);shape.lineTo(bow-3*gearScale,0);shape.lineTo(bow,y-.16);shape.lineTo(bow,y);shape.lineTo(stern,y);shape.closePath();
 const hull=new THREE.ExtrudeGeometry(shape,{depth:p.beam,bevelEnabled:false});hull.rotateY(-Math.PI/2);hull.translate(half,0,0);k.geometry('paint',hull);
 k.panel('dark',p.beam-.12,.07,p.length-.1,0,y+.025,0);
 const bulwark=large?1.15:.65;
 for(const s of [-1,1]){
  k.panel('paint',.18,bulwark,p.length-.15,s*(half-.09),y+bulwark/2,0);
  k.panel('steel',.23,.07,p.length-.15,s*(half-.09),y+bulwark,0);
  k.panel('rubber',.13,.17,p.length-.3,s*(half+.03),y-.12,0);
  for(let z=stern+.5;z<bow-.1;z+=1.5){k.beam('steel',[s*(half-.22),y,z],[s*(half-.22),y+bulwark-.05,z],.045);k.ring('steel',.045,.016,s*(half-.32),y+.09,z,'y');}
  for(const z of [stern+1,bow-1]){
   k.panel('steel',.26,.05,.52,s*(half-.14),y+bulwark+.04,z);
   for(const t of [-.14,.14])k.cylinder('steel',.06,.18,s*(half-.14),y+bulwark+.14,z+t);
  }
 }
 const cabZ=stern+p.cabinDepth/2+.3,cabH=2.25,cabY=y+cabH/2+.08;
 // Large craft has a second wheelhouse level; small craft has a compact aft pilothouse.
 if(large){
  k.panel('paint',p.cabinWidth,2.4,p.cabinDepth,0,y+1.2,cabZ,.1);
  k.panel('steel',p.cabinWidth+.18,.12,p.cabinDepth+.18,0,y+2.44,cabZ);
  for(const x of [-2.8,-1.4,0,1.4,2.8])k.panel('lens',.75,.6,.03,x,y+1.5,cabZ+p.cabinDepth/2+.018);
 }
 const base=y+(large?2.5:0),cw=large?6.8:p.cabinWidth;
 k.panel('paint',cw,cabH,p.cabinDepth-.3,0,base+cabH/2+.08,cabZ,.09);
 k.panel('dark',cw+.24,.12,p.cabinDepth,0,base+cabH+.13,cabZ);
 const front=cabZ+(p.cabinDepth-.3)/2;
 const n=large?6:3;
 for(let i=0;i<n;i++){
  const w=(cw-.35)/n,x=-cw/2+.175+w*(i+.5);
  k.panel('dark',w-.05,1,.05,x,base+1.6,front+.025);k.panel('lens',w-.13,.86,.035,x,base+1.6,front+.06);
  k.beam('steel',[x-w*.3,base+1.2,front+.09],[x+w*.2,base+1.95,front+.09],.012);
 }
 for(const s of [-1,1]){
  const door=equipmentArtKit('side-door',p.paint);door.hatch(0,0,0,.75,1.95);door.panel('lens',.46,.44,.03,0,.45,.06);
  door.root.rotation.y=s*Math.PI/2;door.root.position.set(s*(cw/2+.016),base+1.06,cabZ-.65);k.root.add(door.finish());
  k.panel('lens',.03,.82,.65,s*(cw/2+.018),base+1.6,cabZ+.55);
  k.ring('red',.24,.06,s*(cw/2+.08),base+.7,cabZ+.6,'x');
  k.panel('steel',.35,.12,.9,s*(cw/2+.15),base+.1,cabZ-.65);
 }
 const roof=base+cabH+.19;
 k.cylinder('steel',.035,1.8,0,roof+.9,cabZ);k.panel('white',.85,.12,.18,0,roof+1.65,cabZ);
 for(const s of [-1,1]){k.panel(s===1?'red':'white',.12,.13,.15,s*(cw/2+.13),roof-.18,front-.1);k.cylinder('dark',.07,.8,s*cw*.35,roof+.4,cabZ-.6);}
 if(large){
  // Full-size stair with connected upper landing leading to the starboard door.
  const x=4.35,top=base+.1,start=cabZ+4,end=cabZ-.35;
  for(let i=1;i<=13;i++)k.panel('steel',.8,.06,.35,x,y+i*(top-y)/13-.03,start+(end-start)*i/13);
  for(const dx of [-.43,.43]){
   k.beam('steel',[x+dx,y,start],[x+dx,top,end],.1);
   k.beam('steel',[x+dx,y+1,start],[x+dx,top+1,end],.035);
   for(const f of [0,.5,1])k.beam('steel',[x+dx,y+(top-y)*f,start+(end-start)*f],[x+dx,y+(top-y)*f+1,start+(end-start)*f],.035);
  }
  k.panel('steel',1.55,.12,1.4,4.1,top-.06,cabZ-.85);
  for(const z of [cabZ-1.5,cabZ-.3])k.beam('steel',[4.82,top,z],[4.82,top+1,z],.035);
  k.beam('steel',[4.82,top+1,cabZ-1.5],[4.82,top+1,cabZ-.3],.035);
  for(const z of [cabZ-1.45,cabZ-.4])k.beam('steel',[3.8,base-.8,z],[4.8,top-.12,z],.08);
  // Container securing sockets and machinery lane markings; deck stays unloaded.
  for(const z of [-7,0,7])for(const x of [-2.6,2.6])k.panel('steel',.18,.05,.23,x,y+.085,z);
  for(let z=-8;z<bow-2;z+=1.3)for(const s of [-1,1])k.box('yellow',.06,.01,.7,s*3.5,y+.067,z);
  for(const s of [-1,1])k.panel('white',1.4,.5,.75,s*2.3,roof+.27,cabZ-1,.16);
 }else{
  // Small craft has handrails and an aft working step, not miniature ship fittings.
  for(const s of [-1,1])for(const z of [stern+.4,stern+2.7])k.beam('steel',[s*1.55,y,z],[s*1.55,y+1,z],.03);
  for(const s of [-1,1])k.beam('steel',[s*1.55,y+1,stern+.4],[s*1.55,y+1,stern+2.7],.03);
 }
 const rw=p.rampWidth,rl=p.ramp,anchorY=y+rl*.75;
 for(const s of [-1,1]){
  k.panel('paint',.18,rl*.75,.3,s*(rw/2+.22),y+rl*.375,bow-.25);
  k.cylinder('steel',.13,.16,s*(rw/2+.15),anchorY,bow-.3,'x');
  k.cylinder('dark',.16,.25,s*(rw/2+.28),y+.25,bow-.65,'x');
 }
 const r=equipmentArtKit('bow-ramp',p.paint);r.panel('paint',rw,rl,.12,0,rl/2,0);
 for(let x=-rw/2+.1;x<rw/2;x+=rw/4)r.panel('steel',.08,rl-.08,.1,x,rl/2,.09);
 for(let h=.12;h<rl;h+=.23)r.panel('steel',rw-.16,.028,.05,0,h,-.085);
 for(const s of [-1,1]){r.panel('yellow',.07,rl-.08,.015,s*(rw/2-.06),rl/2,-.07);r.ring('steel',.05,.02,s*(rw/2-.07),rl-.2,0,'x');}
 for(let x=-rw/2+.2;x<rw/2;x+=.45)r.cylinder('steel',.08,.25,x,0,0,'x');
 const ramp=r.finish();ramp.position.set(0,y,bow);k.root.add(ramp);
 const root=k.finish();
 for(const side of [-1,1]){const cable=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1,8),new THREE.MeshStandardMaterial({color:'#41484a',metalness:.6,roughness:.5}));cable.name=`ramp-cable-${side}`;root.add(cable);}
 const gear=createCoasterPropulsion();gear.scale.setScalar(gearScale);gear.position.z=stern+17.9*gearScale;root.add(gear);
 root.userData={modelId:id,visualOnly:true,simulationReady:false,units:'metres',propulsionRig:true,rampRig:true,artRevision:1,iceClass:{status:'not-certified'},rampAttachments:{anchorX:rw/2+.15,anchorY,anchorZ:bow-.3,eyeX:rw/2-.07,eyeY:rl-.2},inspection:{stern:[half+2,3,stern-6],sternTarget:[0,1,stern],bridge:[half+5,base+5,cabZ+6],bridgeTarget:[0,base+1,cabZ]}};
 if(large)applyArcticCamo(root);
 bakeLandingRampClip(root);return root;
}

/** Baked angular ice-grey pattern: portable vertex colours, no renderer-specific shader. */
function applyArcticCamo(root:THREE.Object3D){
 const colors=['#e5e9e5','#a6b5b9','#52656e'].map(c=>new THREE.Color(c));
 root.updateMatrixWorld(true);
 root.traverse((o:any)=>{
  if(!o.isMesh||o.material.name!=='paint')return;
  for(let parent=o.parent;parent;parent=parent.parent)if(parent.name==='coaster-propulsion')return;
  // Split large surfaces so the camouflage has crisp polygon boundaries, not corner gradients.
  let g=o.geometry.toNonIndexed();
  for(let pass=0;pass<4;pass++){
   const a=g.attributes.position,n=g.attributes.normal,pos=[],norm=[];
   for(let i=0;i<a.count;i+=3){
    const v=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(a,i+j));
    const ns=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(n,i+j));
    if(Math.max(v[0].distanceTo(v[1]),v[1].distanceTo(v[2]),v[2].distanceTo(v[0]))<1.4){for(let j=0;j<3;j++){pos.push(...v[j].toArray());norm.push(...ns[j].toArray());}continue;}
    const m=[v[0].clone().lerp(v[1],.5),v[1].clone().lerp(v[2],.5),v[2].clone().lerp(v[0],.5)];
    const mn=[ns[0].clone().add(ns[1]).normalize(),ns[1].clone().add(ns[2]).normalize(),ns[2].clone().add(ns[0]).normalize()];
    const vv=[...v,...m],nn=[...ns,...mn];for(const j of [0,3,5,3,1,4,5,4,2,3,4,5]){pos.push(...vv[j].toArray());norm.push(...nn[j].toArray());}
   }
   g.dispose();g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
  }
  const a=g.attributes.position,c=[];
  for(let i=0;i<a.count;i+=3){const pt=new THREE.Vector3();for(let j=0;j<3;j++)pt.add(new THREE.Vector3().fromBufferAttribute(a,i+j));pt.multiplyScalar(1/3).applyMatrix4(o.matrixWorld);
   const f=Math.sin(pt.z*.69+pt.y*.8+Math.floor(pt.x*1.2))*Math.cos(pt.y*1.1-pt.z*.25);const color=colors[f>.35?2:f<-.2?1:0];for(let j=0;j<3;j++)c.push(color.r,color.g,color.b);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));o.geometry.dispose();o.geometry=g;o.material.color.set('#ffffff');o.material.vertexColors=true;
 });
}
