import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';

import {FINNISH_TRACKED_IDS,FINNISH_TRACKED_CONFIG} from './finnish-tracked-catalog.js';
import {trackedMissionModule,updateRecovery} from './tracked-mission-modules.ts';
export {FINNISH_TRACKED_IDS};
type K=ReturnType<typeof equipmentArtKit>;
/** Closed faceted hull sections. All art dimensions are metres, Y up, +Z forward. */
function hull(k:K,sections:number[][]){
 const rings=sections.map(([z,w,bottom,top])=>[[-w*.82,bottom,z],[w*.82,bottom,z],[w,top,z],[-w,top,z]]);
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<4;i++)k.quad('paint',[rings[j][i],rings[j][(i+1)%4],rings[j+1][(i+1)%4],rings[j+1][i]]);
 k.quad('paint',[...rings[0]].reverse());k.quad('paint',rings.at(-1)!);
}
export function trackPoint(distance:number,a:number,r:number,cy:number){
 const perimeter=4*a+2*Math.PI*r,s=((distance%perimeter)+perimeter)%perimeter;
 if(s<Math.PI*r){const angle=s/r;return {y:cy+r*Math.cos(angle),z:a+r*Math.sin(angle),angle};}
 if(s<Math.PI*r+2*a)return {y:cy-r,z:a-(s-Math.PI*r),angle:Math.PI};
 if(s<2*Math.PI*r+2*a){const angle=Math.PI+(s-Math.PI*r-2*a)/r;return {y:cy+r*Math.cos(angle),z:-a+r*Math.sin(angle),angle};}
 return {y:cy+r,z:-a+s-2*Math.PI*r-2*a,angle:Math.PI*2};
}
export function runningGear(parent:THREE.Group,name:string,x:number,z:number,a:number,r:number,width:number,wheelCount:number,grousers=false){
 const group=new THREE.Group();group.name=name;group.position.set(x,0,z);parent.add(group);
 const cy=r+.08,perimeter=4*a+2*Math.PI*r,n=Math.ceil(perimeter/.19),shoes=[];
 const rubber=new THREE.MeshStandardMaterial({color:'#252b2a',roughness:.96}),steel=new THREE.MeshStandardMaterial({color:'#637168',roughness:.58,metalness:.6});
 const cleats=[-1,1].map(s=>{const g=new THREE.BoxGeometry(width*.48,.055,.065);g.rotateY(s*.2);g.translate(s*width*.24,.04,0);return g;});
 const shoeGeometry=mergeGeometries([new THREE.BoxGeometry(width,.055,perimeter/n*.95),...cleats])!;
 for(let i=0;i<n;i++){
  const shoe=new THREE.Group();shoe.name=`${name}-shoe-${i}`;shoe.add(new THREE.Mesh(shoeGeometry,rubber));
  if(grousers){const bar=new THREE.Mesh(new THREE.BoxGeometry(width+.07,.06,.045),steel);bar.position.y=.07;shoe.add(bar);}
  group.add(shoe);shoes.push(shoe.name);
 }
 const belt=equipmentArtKit(`${name}-continuous-belt`);
 for(let i=0;i<128;i++){
  const innerPerimeter=4*a+2*Math.PI*(r-.045),p=trackPoint(i*innerPerimeter/128,a,r-.045,cy),q=trackPoint((i+1)*innerPerimeter/128,a,r-.045,cy);
  const left=[-width/2,p.y,p.z],right=[width/2,p.y,p.z],nextLeft=[-width/2,q.y,q.z],nextRight=[width/2,q.y,q.z];
  belt.quad('rubber',[left,right,nextRight,nextLeft]);belt.quad('rubber',[nextLeft,nextRight,right,left]);
 }
 group.add(belt.finish());
 const wheels=[];
 for(let i=0;i<wheelCount;i++){
  const wz=-a+i*2*a/(wheelCount-1),end=i===0||i===wheelCount-1,wr=r*(end?.9:.84),w=equipmentArtKit(`${name}-wheel-${i}`,'#596756');
  w.cylinder('rubber',wr,width*.77,0,0,0,'x');w.cylinder('paint',wr*.75,width*.81,0,0,0,'x');w.cylinder('steel',wr*.3,width*.85,0,0,0,'x');
  for(let j=0;j<8;j++){const angle=j*Math.PI/4;w.cylinder('steel',.025,width*.87,0,Math.cos(angle)*wr*.49,Math.sin(angle)*wr*.49,'x',6);}
  if(end)for(let j=0;j<24;j++){const angle=j*Math.PI/12,g=new THREE.BoxGeometry(width*.65,.045,.055);g.rotateX(angle);g.translate(0,Math.cos(angle)*wr,Math.sin(angle)*wr);w.geometry('dark',g);}
  const wheel=w.finish();wheel.position.set(0,end?cy:cy-r+wr,wz);group.add(wheel);wheels.push({name:wheel.name,r:wr});
  const arm=equipmentArtKit(`${name}-suspension-${i}`);arm.beam('steel',[-Math.sign(x)*width*.35,cy+.1,wz-.18],[0,cy-r+wr,wz],.08);group.add(arm.finish());
 }
 group.userData.track={a,r,cy,perimeter,shoes,wheels,distance:0};
 return group;
}
function details(k:K,front:number,roof:number,w:number){
 for(const s of [-1,1]){
  k.panel('dark',.33,.23,.2,s*(w-.12),roof-.83,front);k.cylinder('white',.1,.035,s*(w-.12),roof-.83,front+.12,'z');
  k.panel('yellow',.08,.07,.04,s*(w-.34),roof-.78,front+.12);
  k.beam('steel',[s*w,roof-.18,front-.8],[s*(w+.22),roof-.08,front-.5],.035);k.panel('dark',.2,.28,.1,s*(w+.22),roof-.08,front-.5);
  k.ring('steel',.11,.035,s*.6,roof-1.2,front+.07);
  // Lamp guards are attached to the housings, rather than floating around the lamps.
  for(const dx of [-.18,.18])k.beam('steel',[s*(w-.12)+dx,roof-.98,front],[s*(w-.12)+dx,roof-.98,front+.21],.025);
  k.beam('steel',[s*(w-.12)-.18,roof-.98,front+.21],[s*(w-.12)+.18,roof-.98,front+.21],.025);
 }
 k.panel('dark',2*w+.1,.13,.2,0,roof-1,front);
}
function frontGlass(k:K,topZ:number,topY:number,bottomZ:number,bottomY:number,w:number){
 for(const s of [-1,1]){
  const left=s<0?-w:-.045,right=s<0?-.045:w;
  k.quad('dark',[[left-.035,bottomY-.04,bottomZ+.018],[right+.035,bottomY-.04,bottomZ+.018],[right+.035,topY+.035,topZ+.018],[left-.035,topY+.035,topZ+.018]]);
  k.quad('lens',[[left,bottomY,bottomZ+.028],[right,bottomY,bottomZ+.028],[right,topY,topZ+.028],[left,topY,topZ+.028]]);
  k.beam('dark',[s*w*.6,bottomY+.04,bottomZ+.055],[s*w*.3,topY-.06,topZ+.055],.025);
  for(const [x,y,z] of [[left,bottomY,bottomZ],[right,bottomY,bottomZ],[right,topY,topZ],[left,topY,topZ]])k.cylinder('steel',.016,.025,x,y,z+.05,'z',6);
 }
}
function serviceDetails(k:K,trackx:boolean,shortRoof=false){
 const roof=trackx?2:2.4,rear=trackx?(shortRoof?.3:-3.25):.85,front=trackx?1.8:3.15;
 for(const s of [-1,1]){
  for(const z of [rear,front]){k.panel('paint',.16,.05,.3,s*.91,roof+.04,z);k.ring('steel',.075,.023,s*.91,roof+.1,z,'z');}
  for(let z=rear;z<front;z+=.7)k.beam('steel',[s*1.1,roof-.04,z],[s*1.1,roof-.04,z+.65],.015);
  k.beam('paint',[s*.98,roof+.07,rear+.15],[s*.98,roof+.07,front-.15],.035);
  for(const z of [rear+.15,front-.15])k.beam('paint',[s*.98,roof-.02,z],[s*.98,roof+.07,z],.04);
 }
 // Roof access covers: gaskets, bevelled lids, hinge blocks and raised handles.
 const z=trackx?.8:1.5;
 for(const x of [-.6,.6]){
  k.panel('dark',.84,.025,.87,x,roof+.02,z);k.panel('paint',.78,.055,.81,x,roof+.055,z);
  for(const dx of [-.27,.27])k.panel('steel',.09,.07,.13,x+dx,roof+.08,z-.34);
  for(const dx of [-.13,.13])k.panel('dark',.035,.065,.035,x+dx,roof+.105,z+.2);
  k.panel('dark',.3,.035,.035,x,roof+.14,z+.2);
 }
 if(trackx){
  const panel=equipmentArtKit('trackx-front-access','#53644d');panel.panel('dark',1.56,.035,.56,0,0,0);panel.panel('paint',1.49,.04,.49,0,.035,0);
  for(const x of [-.62,.62])panel.panel('steel',.08,.055,.12,x,.07,.2);
  const part=panel.finish();part.position.set(0,1.42,3.11);part.rotation.x=.52;k.root.add(part);
 }
}
export function addHydraulics(root:THREE.Group,mountZ:number){
 const specs=[];
 for(const s of [-1,1]){
  specs.push({name:`blade-lift-ram-${s}`,a:{node:null,point:[s*.62,1.25,mountZ-.17]},b:{node:'snowplow-lift',point:[s*.62,-.17,.75]}});
  specs.push({name:`blade-angle-ram-${s}`,a:{node:'snowplow-lift',point:[s*.65,-.3,.15]},b:{node:'snowplow-angle',point:[s*1.05,0,-.08]}});
 }
 for(const spec of specs){
  const group=new THREE.Group();group.name=spec.name;
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,1,16),new THREE.MeshStandardMaterial({color:'#434b43',roughness:.5,metalness:.6}));body.name=`${spec.name}-barrel`;
  const rod=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,1,16),new THREE.MeshStandardMaterial({color:'#b4bec0',roughness:.2,metalness:.9}));rod.name=`${spec.name}-rod`;group.add(body,rod);root.add(group);
 }
 root.userData.hydraulics=specs;
}
// +Z is forward. The middle of the scoop sits BEHIND its lips, not ahead of them.
export function snowplowFaceZ(y:number){return .32-.3*Math.cos(y*2.4);}
export function plow(mountZ:number){
 const root=new THREE.Group();root.name='snowplow-lift';root.position.set(0,.9,mountZ);
 const k=equipmentArtKit('snowplow-frame','#c6a12e');
 for(const x of [-.7,.7]){k.beam('dark',[x,0,0],[x,-.35,1.05],.12);k.cylinder('steel',.095,.24,x,0,0,'x');}
 const blade=new THREE.Group();blade.name='snowplow-angle';blade.position.set(0,-.35,1.08);root.add(blade);
 const b=equipmentArtKit('curved-snowblade','#d4ad32');
 for(let i=0;i<12;i++){
  const y0=-.48+i*.08,y1=y0+.08,curve=snowplowFaceZ;
  b.quad('paint',[[-1.7,y0,curve(y0)],[1.7,y0,curve(y0)],[1.7,y1,curve(y1)],[-1.7,y1,curve(y1)]]);
  b.quad('paint',[[1.7,y0,curve(y0)-.045],[-1.7,y0,curve(y0)-.045],[-1.7,y1,curve(y1)-.045],[1.7,y1,curve(y1)-.045]]);
 }
 const edgeZ=snowplowFaceZ(-.48);
 b.panel('steel',3.45,.1,.12,0,-.49,edgeZ);
 for(let x=-1.5;x<=1.5;x+=.25)b.cylinder('steel',.022,.06,x,-.47,edgeZ+.07,'z',6);
 for(const x of [-1.35,1.35]){b.cylinder('dark',.04,.36,x,-.2,-.15);b.cylinder('steel',.17,.045,x,-.4,-.15);}
 // Curved backing ribs follow the REAR face; no stiffeners protrude into the scoop.
 for(const x of [-1.5,-.75,0,.75,1.5])for(let i=0;i<12;i++){
  const y0=-.48+i*.08,y1=y0+.08;
  b.beam('dark',[x,y0,snowplowFaceZ(y0)-.085],[x,y1,snowplowFaceZ(y1)-.085],.07);
 }
 for(const x of [-1.6,1.6]){b.cylinder('red',.018,1.5,x,.3,.1);b.panel('white',.035,.18,.035,x,1,.1);}
 blade.add(b.finish());root.add(k.finish());return root;
}
export function createFinnishTracked(id:string){
 if(!FINNISH_TRACKED_IDS.includes(id))throw Error(`Unknown Finnish tracked vehicle: ${id}`);
 const {family,role,color}=FINNISH_TRACKED_CONFIG[id],trackx=family==='patria-trackx',k=equipmentArtKit(id,color);
 const missionBody=trackx&&role!=='military';
 if(trackx){
  if(missionBody){
   hull(k,[[-3.65,1.13,.55,1.18],[2.1,1.16,.55,1.18],[3.35,1.08,.63,1.28],[3.65,.9,.8,1.18]]);
   hull(k,[[.18,1.16,1.18,2],[2.1,1.16,1.18,2],[3.35,1.08,1.18,1.28]]);
   const mission=trackedMissionModule(role,color);mission.position.set(0,1.18,-1.65);k.root.add(mission);
  }else hull(k,[[-3.65,1.13,.55,1.85],[-3.2,1.16,.55,2],[2.1,1.16,.55,2],[3.35,1.08,.63,1.28],[3.65,.9,.8,1.18]]);
  frontGlass(k,2.22,1.94,2.91,1.55,.99);details(k,3.42,2,1.14);
  for(const s of [-1,1]){
   k.panel('paint',.64,.12,6.65,s*1.17,1.16,-.05);
   k.quad('lens',[[s*1.135,1.45,1.0],[s*1.155,1.91,1.0],[s*1.17,1.92,1.94],[s*1.13,1.43,2.55]]);
   if(!missionBody)for(const z of [-2.9,-2.2,-1.5,-.8,-.1])for(const y of [1.35,1.75]){k.panel('dark',.06,.06,.14,s*1.18,y,z);k.cylinder('steel',.018,.035,s*1.21,y,z,'x',6);}
   k.panel('dark',.08,.55,.5,s*1.43,.72,-3.18);
  }
  if(!missionBody){
   for(const z of [-2.8,-2,-1.2]){k.panel('dark',1.8,.035,.5,0,2.025,z);for(let x=-.82;x<.85;x+=.12)k.panel('paint',.05,.04,.45,x,2.06,z);}
   const hatch=equipmentArtKit('trackx-rear-door',color);hatch.hatch(0,1.23,0,1.5,1.2);const door=hatch.finish();door.position.z=-3.67;door.rotation.y=Math.PI;k.root.add(door);
  }
  for(const s of [-1,1])runningGear(k.root,`trackx-${s<0?'left':'right'}`,s*1.18,-.05,2.78,.48,.56,7);
 }else{
  hull(k,[[.55,1.11,.65,2.38],[3.5,1.13,.65,2.5],[4.45,1.02,.8,1.55]]);
  frontGlass(k,3.57,2.43,4.03,1.98,.92);details(k,4.43,2.5,1.07);
  for(const s of [-1,1]){
   k.panel('paint',.62,.12,4.35,s*1.04,1.15,2.5);
   k.quad('lens',[[s*1.075,1.75,2.3],[s*1.13,2.35,2.3],[s*1.14,2.37,3.4],[s*1.07,1.7,3.86]]);
   k.panel('dark',.04,.055,.25,s*1.15,1.57,2.6);k.panel('steel',.2,.09,.8,s*1.12,1.15,2.5);
   runningGear(k.root,`gtt-front-${s<0?'left':'right'}`,s*1.05,2.55,1.55,.46,.6,6);
  }
  k.cylinder('steel',.2,.55,0,.95,0);k.beam('dark',[0,.85,0],[0,.85,.65],.22);
  const pivot=new THREE.Group();pivot.name='gtt-articulation';k.root.add(pivot);
  const rear=equipmentArtKit('gtt-rear-module',color);
  hull(rear,[[-4.9,1.05,.6,1.12],[-.65,1.05,.6,1.12]]);
  const mission=trackedMissionModule(role,color);mission.position.set(0,1.12,-2.8);pivot.add(mission);
  for(const s of [-1,1]){
   rear.panel('paint',.62,.12,4.2,s*1.05,1.15,-2.75);
   rear.beam('dark',[0,.85,0],[s*.8,.85,-.8],.14);
   runningGear(pivot,`gtt-rear-${s<0?'left':'right'}`,s*1.05,-2.75,1.55,.46,.6,6);
  }
  for(const s of [-1,1]){
   for(const z of [-4.35,-1.25]){rear.panel('dark',.2,.18,.24,s*1.0,1.12,z);rear.panel('steel',.22,.05,.26,s*1.0,1.24,z);}
   rear.panel('red',.14,.1,.06,s*.9,1.15,-4.91);rear.panel('dark',.38,.5,.05,s*1.05,.8,-4.82);
  }
  pivot.add(rear.finish());
 }
 if(role==='plow'){const mountZ=trackx?3.55:4.35;k.root.add(plow(mountZ));addHydraulics(k.root,mountZ);}
 serviceDetails(k,trackx,missionBody);
 const root=k.finish();root.userData={...k.root.userData,modelId:id,family,role,trackedRig:true,articulated:!trackx,plow:role==='plow',recovery:role==='recovery',units:'metres',visualOnly:true,simulationReady:false,referenceBased:true,
  dimensionsSource:trackx?'Patria TRACKX official brochure, June 2026; hull 7.3 m, track width .56 m':'SISU public photos and drawing; art proportions, not verified dimensions',
  limits:{articulationDeg:15,plowLiftDeg:18,plowAngleDeg:20},limitsVerified:false};
 updateFinnishTracked(root,0,0,0,0,0);return root;
}
export function updateFinnishTracked(root:THREE.Object3D,dt:number,speed:number,steering:number,lift:number,angle:number,payout=0){
 updateRecovery(root,payout);
 const yaw=Math.max(-1,Math.min(1,steering)),pivot=root.getObjectByName('gtt-articulation');if(pivot)pivot.rotation.y=yaw*THREE.MathUtils.degToRad(15);
 const plow=root.getObjectByName('snowplow-lift');if(plow)plow.rotation.x=-Math.max(0,Math.min(1,lift))*THREE.MathUtils.degToRad(18);
 const blade=root.getObjectByName('snowplow-angle');if(blade)blade.rotation.y=Math.max(-1,Math.min(1,angle))*THREE.MathUtils.degToRad(20);
 root.traverse(o=>{const t=o.userData.track;if(!t)return;const differential=root.userData.articulated?1:1+(o.position.x<0?-yaw:yaw)*.4;
  t.distance+=Math.max(0,dt)*speed*differential;
  t.shoes.forEach((name:string,i:number)=>{const shoe=o.getObjectByName(name)!;const p=trackPoint(t.distance+i*t.perimeter/t.shoes.length,t.a,t.r,t.cy);shoe.position.set(0,p.y,p.z);shoe.rotation.x=p.angle;});
  for(const w of t.wheels)o.getObjectByName(w.name)!.rotation.x=t.distance/w.r;
 });
 root.updateMatrixWorld(true);
 for(const spec of root.userData.hydraulics??[]){
  const point=(p:any)=>{const node=p.node?root.getObjectByName(p.node)!:root;return root.worldToLocal(node.localToWorld(new THREE.Vector3(...p.point)));};
  const a=point(spec.a),b=point(spec.b),d=b.clone().sub(a),length=d.length(),ram=root.getObjectByName(spec.name)!;
  ram.position.copy(a);ram.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  const barrel=root.getObjectByName(`${spec.name}-barrel`)!,rod=root.getObjectByName(`${spec.name}-rod`)!;
  barrel.scale.y=length*.65;barrel.position.y=length*.325;rod.scale.y=length*.5;rod.position.y=length*.75;
 }
}
