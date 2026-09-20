import * as THREE from 'three';
import {architectureKit} from './architecture-kit.ts';
import {canopy,createVerticalFarm} from './city-terrain-variants.ts';
import {createFutureHousing} from './city-settlement.ts';
import {createAnnexConnector} from './city-district-modules.ts';
import {createEmptyPlanter} from './city-cultivation.ts';
import {createLifeSupport} from './city-life-support.ts';
import {serviceLayout} from './city-service-layout.ts';

const palette={rock:['#53606b',.98,0],concrete:['#a8b4b5',.9,0],ivory:['#d8ded6',.65,.05],bronze:['#9b7952',.55,.25],glass:['#315663',.22,.45],dark:['#33434a',.8,.05],sand:['#a59876',1,0] } as Record<string,[string,number,number]>;
type Pad={x:number,z:number,y:number,w:number,d:number};
export const CITY_LAYOUTS={
 ridge:{pads:[{x:0,z:0,y:58,w:76,d:320}],shape:'linear crest street',enclosures:1},
 cliff:{pads:[{x:0,z:72,y:20,w:176,d:58},{x:0,z:10,y:44,w:176,d:58},{x:0,z:-52,y:68,w:176,d:58}],shape:'three rock-backed stepped terraces',enclosures:3},
 coastal:{pads:[{x:0,z:-15,y:9,w:124,d:110},{x:-115,z:25,y:9,w:84,d:106},{x:115,z:25,y:9,w:84,d:106},{x:0,z:-130,y:9,w:104,d:80}],shape:'courtyard cluster with separate food hall',enclosures:4},
} as const;

function naturalHeight(kind:string,x:number,z:number){
 if(kind==='ridge')return 56-Math.abs(x)*.48+z*.018+Math.sin(z*.045)*1.4;
 if(kind==='cliff')return 86-(z+90)*.42+Math.sin(x*.033)*1.1;
 return 5-z*.035+Math.sin(x*.017)*.8;
}

function terrain(kind:string,pads:readonly Pad[]){
 const vertices:number[]=[],indices:number[]=[],colors:number[]=[],nx=120,nz=120;
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=-240+i*4,z=-220+j*4,original=naturalHeight(kind,x,z);
  let y=original;
  for(const p of pads)if(Math.abs(x-p.x)<=p.w/2+1&&Math.abs(z-p.z)<=p.d/2+1)y=Math.min(y,p.y-.6);
  const v=.2+.025*Math.sin(x*.3+z*.16)+.015*Math.cos(z*.4);
  vertices.push(x,y,z);colors.push(v,v*1.07,v*1.12);
 }
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1;indices.push(a,c,b,b,c,c+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
 const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));mesh.name=`illustrative-${kind}-terrain`;mesh.userData={representative:true,surveyed:false,cuts:pads};return mesh;
}

/** Low-rise cliff apartments, authored for the shallow rock-backed terraces. */
function cliffHomes(){
 const k=architectureKit('rock-backed-patio-apartments',palette);
 for(const x of [-60,-36,-12,12,36,60])for(let f=0;f<3;f++){
  const y=f*3.6,z=-7-f*1.3,w=20-f*1.2,d=12;
  k.box('ivory',w,3.5,d,x,y+1.9,z);
  k.box('concrete',w+.4,.24,17,x,y+.12,z+2.5);
  for(let dx=-7.5;dx<=7.5;dx+=3)k.box('glass',2.6,2.7,.08,x+dx,y+1.9,z+6.06);
  k.box('ivory',w,1.25,.2,x,y+.875,z+10.9);
  for(const s of [-1,1])k.box('ivory',.18,2.4,5,x+s*(w/2-.1),y+1.45,z+8.5);
  k.box('bronze',w,.13,1.3,x,y+3.4,z+6.65);
  // Recessed patio drains; planting later, not a climbing aid at the parapet.
  k.box('dark',w-1,.025,.14,x,y+.26,z+6.3);
 }
 // Rear service corridor beneath the upper rock-side shoulder.
 k.box('concrete',152,4,5,0,2,-17);
 for(const x of [-72,72]){k.box('glass',2.4,3,.1,x,1.75,-14.44);k.box('bronze',2.8,.12,1,x,3.4,-14);}
 const root=k.finish();root.userData={housingType:'three-storey-rock-backed-patios',apartmentBays:18,visualOnly:true};return root;
}

/** Eight short switchback flights join a 24 m level change; lift volume reserved beside them. */
function cliffCirculation(rise=24){
 const storeys=rise/3;
 const k=architectureKit('cliff-circulation-core',palette);
 for(const x of [-4.1,4.1])for(const z of [-4.1,4.1])k.beam('concrete',[x,0,z],[x,rise+3,z],.3);
 for(let f=0;f<=storeys;f++){
  const y=f*3;
  k.box('concrete',8,.2,2,0,y+.15,3);
  if(f===storeys){k.box('concrete',8,.2,2,0,y+.15,-3);for(const x of [-3.4,3.4])k.box('concrete',1.2,.2,4,x,y+.15,0);}
  if(f<storeys){
   k.box('concrete',8,.2,2,0,y+1.65,-3);
   for(const side of [-1,1]){
    for(let i=0;i<9;i++){
     const z=side<0?2-i*.5:-2+i*.5,h=y+.25+(side<0?0:1.5)+(i+1)/6;
     k.box('concrete',2.2,.13,.5,side*1.5,h-.065,z);
    }
    k.beam('bronze',[side*.3,y+(side<0?0:1.5)+1.35,side<0?2:-2],[side*.3,y+(side<0?1.5:3)+1.35,side<0?-2:2],.07);
   }
  }
  for(const x of [-4,4])k.box('ivory',.16,1.2,8,x,y+.85,0);
 }
 // Separate shaft provision — no claim of an operational evacuation lift.
 k.box('concrete',3.2,rise+3,4,5.9,(rise+3)/2,0);
 for(const y of [0,rise])k.box('glass',1.6,2.5,.12,5.9,y+1.55,2.08);
 k.box('concrete',12,.25,8.6,1.5,rise+3,0);
 const root=k.finish();root.userData={verticalCirculation:true,rise,storeys,lift:'static shaft provision',certified:false};return root;
}

export function createSpecificTerrainSettlement(kind:'ridge'|'cliff'|'coastal'){
 const layout=CITY_LAYOUTS[kind],k=architectureKit(`${kind}-specific-city`,palette),connections:any[]=[];
 const services=serviceLayout(kind);
 const accessCuts:Pad[]=[];
 if(kind==='cliff')for(let level=0;level<2;level++)for(const s of [-1,1]){
  const lower=layout.pads[level],upper=layout.pads[level+1],coreZ=(lower.z+upper.z)/2;
  accessCuts.push({x:s*98,z:(lower.z+coreZ)/2,y:lower.y,w:18,d:lower.z-coreZ+12});
  accessCuts.push({x:s*98,z:(upper.z+coreZ-4)/2,y:upper.y,w:10,d:coreZ-4-upper.z+8});
 }
 k.root.add(terrain(kind,[...layout.pads,...accessCuts,...services.pads,...services.cuts]));
 for(const p of [...layout.pads,...services.pads]){
  k.box('concrete',p.w,.6,p.d,p.x,p.y-.3,p.z);
  // Foundation wall panels terminate in terrain; cut areas are recorded on the terrain object.
  for(const s of [-1,1])for(let x=p.x-p.w/2+2;x<p.x+p.w/2;x+=4){
   const z=p.z+s*(p.d/2-1),base=Math.min(naturalHeight(kind,x,z),p.y-.6),h=p.y-base;
   k.box('rock',4,h,1,x,base+h/2,z);
  }
  for(const s of [-1,1])for(let z=p.z-p.d/2+2;z<p.z+p.d/2;z+=4){const x=p.x+s*(p.w/2-1),base=Math.min(naturalHeight(kind,x,z),p.y-.6);k.box('rock',1,p.y-base,4,x,(p.y+base)/2,z);}
 }
 function cover(name:string,x:number,y:number,z:number,w:number,d:number,h:number,back=false,openSides:number[]=[]){
  const c=canopy(name,w,d,h,back,openSides);c.position.set(x,y,z);k.root.add(c);
  // A landing supports the full airlock including its exterior threshold.
  k.box('concrete',8,.4,11,x,y+.05,z+d+5);
  return c;
 }
 function link(a:number[],b:number[]){
  if(Math.abs(a[1]-b[1])>1e-6)throw Error('Unequal-height link requires a circulation core');
  const length=Math.hypot(b[0]-a[0],b[2]-a[2]);if(length<.01)return;
  connections.push({a,b});
  for(let t=0;t<=1;t+=.25){const x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t,base=naturalHeight(kind,x,z);if(base<a[1])k.box('concrete',.5,a[1]-base,.5,x,(a[1]+base)/2,z);}
 }
 function planter(x:number,y:number,z:number,length=12){const p=createEmptyPlanter(length);p.position.set(x,y,z);k.root.add(p);}
 for(const s of services.sites){const facility=createLifeSupport(s.id);facility.position.set(s.x,s.y-.1,s.z);facility.rotation.y=s.yaw;k.root.add(facility);}
 for(const c of services.cores){const core=cliffCirculation(c.rise);core.name='service-terrace-access-core';core.position.set(c.x,c.y,c.z);k.root.add(core);}
 for(const c of services.links)link(c.a,c.b);
 if(kind==='ridge'){
  cover('ridge-crest-canopy',0,58,0,36,150,42);
  for(const [z,style] of [[-90,'terrace'],[90,'courtyard']] as const){const home=createFutureHousing(style);home.position.set(0,58.3,z);k.root.add(home);}
  const farm=createVerticalFarm();farm.rotation.y=Math.PI/2;farm.position.set(0,58.3,0);k.root.add(farm);
  // Two long promenades flank the inhabited crest, following its narrow footprint.
  for(const x of [-29,29]){k.box('dark',4,.04,288,x,58.32,0);for(let z=-125;z<=125;z+=25)planter(x>0?23:-23,58.3,z,7);}
  // Exposed rock-side service vaults sit below the ridge street, not inside a second large dome.
  for(const x of [-26,26])for(const z of [-110,-55,0,55,110]){k.box('rock',12,7,28,x,54,z);k.box('glass',.12,2.8,18,x+Math.sign(x)*6.06,54.5,z);}
  k.box('concrete',14,.4,12,0,58.05,155);
 }else if(kind==='cliff'){
  for(const p of layout.pads){cover(`cliff-terrace-${p.y}`,0,p.y,p.z,86,22,21,false,[-1,1]);const homes=cliffHomes();homes.position.set(0,p.y+.3,p.z);k.root.add(homes);for(const x of [-54,0,54])planter(x,p.y+.3,p.z+17,16);}
  for(let level=0;level<2;level++)for(const side of [-1,1]){
   const lower=layout.pads[level],upper=layout.pads[level+1],x=side*98,z=(lower.z+upper.z)/2;
   const core=cliffCirculation();core.position.set(x,lower.y,z);k.root.add(core);
   link([side*86,lower.y,lower.z],[x,lower.y,lower.z]);link([x,lower.y,lower.z],[x,lower.y,z+4]);
   link([side*86,upper.y,upper.z],[x,upper.y,upper.z]);link([x,upper.y,upper.z],[x,upper.y,z-4]);
  }
 }else{
  cover('coastal-civic-garden',0,9,-15,60,45,30,true,[-1,1]);
  for(const x of [-115,115]){cover(`coastal-residential-${x}`,x,9,25,40,42,38,false,[x<0?1:-1]);const home=createFutureHousing(x<0?'terrace':'courtyard');home.position.set(x,9.3,25);k.root.add(home);}
  cover('coastal-food-hall',0,9,-130,50,30,22);
  const farm=createVerticalFarm();farm.position.set(0,9.3,-130);k.root.add(farm);
  link([0,9,-60],[0,9,-91]);
  for(const s of [-1,1]){link([s*60,9,-15],[s*70,9,-15]);link([s*70,9,-15],[s*70,9,25]);link([s*70,9,25],[s*75,9,25]);}
  // Civic garden, sheltered gathering steps and beach-facing arrival promenade.
  for(const x of [-32,32])for(const z of [-35,-10,15]){planter(x,9.3,z,16);k.box('bronze',14,.14,1,x,10,z+3);for(const dx of [-6,6])k.beam('dark',[x+dx,9,z+3],[x+dx,9.95,z+3],.12);}
  for(let i=0;i<4;i++)k.box('ivory',24-i*3,.3,3,0,9.45+i*.3,-40-i*3);
  k.box('concrete',210,.4,18,0,8.8,90);
  k.box('sand',440,.2,35,0,.3,154);
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(480,85),new THREE.MeshStandardMaterial({color:'#326478',roughness:.25,metalness:.2}));sea.rotation.x=-Math.PI/2;sea.position.set(0,-.05,211);sea.name='coastal-water';k.root.add(sea);
 }
 // Build proper open junctions: trim corridor ends back to the junction faces,
 // then close only unused faces. Never push one tunnel through another's wall.
 const nodes=new Map<string,{point:number[],neighbours:number[][]}>();
 for(const c of connections)for(const [p,q] of [[c.a,c.b],[c.b,c.a]]){const key=p.join(',');if(!nodes.has(key))nodes.set(key,{point:p,neighbours:[]});nodes.get(key)!.neighbours.push(q);}
 for(const c of connections){
  const a=new THREE.Vector3(...c.a),b=new THREE.Vector3(...c.b),direction=b.clone().sub(a).normalize();
  if(nodes.get(c.a.join(','))!.neighbours.length>1)a.addScaledVector(direction,3);
  if(nodes.get(c.b.join(','))!.neighbours.length>1)b.addScaledVector(direction,-3);
  const length=a.distanceTo(b);if(length<.01)continue;
  const g=createAnnexConnector(length);g.position.copy(a.clone().add(b).multiplyScalar(.5));g.rotation.y=Math.atan2(direction.x,direction.z);k.root.add(g);
 }
 for(const {point:p,neighbours} of nodes.values())if(neighbours.length>1){
  const j=architectureKit('gallery-junction',palette);j.box('concrete',6,.25,6,0,.125,0);j.box('ivory',6,.15,6,0,3.87,0);
  for(const x of [-2.9,2.9])for(const z of [-2.9,2.9])j.beam('bronze',[x,.25,z],[x,3.87,z],.1);
  for(const s of [-1,1]){
   if(!neighbours.some(q=>Math.sign(q[0]-p[0])===s&&q[2]===p[2]))j.box('glass',.08,3.55,5.8,s*3,2.025,0);
   if(!neighbours.some(q=>Math.sign(q[2]-p[2])===s&&q[0]===p[0]))j.box('glass',5.8,3.55,.08,0,2.025,s*3);
  }
  const g=j.finish();g.position.set(...p as [number,number,number]);g.userData.junction=true;k.root.add(g);
 }
 const centre=kind==='ridge'?[0,70,0]:kind==='cliff'?[0,55,10]:[0,25,-30];
 const root=k.finish();root.userData={variant:kind,layout:layout.shape,canopyCount:layout.enclosures,levels:[...new Set(layout.pads.map(p=>p.y))],footprints:layout.pads,serviceSites:services.sites,connections,terrainSource:'representative procedural terrain; not surveyed',engineeringValidated:false,visualOnly:true,inspectionViews:{
  utilities:{eye:kind==='ridge'?[185,95,165]:kind==='cliff'?[220,85,240]:[310,100,160],target:kind==='ridge'?[80,24,0]:kind==='cliff'?[0,-7,150]:[205,12,0]},
  overview:{eye:kind==='ridge'?[270,230,360]:kind==='cliff'?[300,205,300]:[330,245,350],target:centre},
  residential:{eye:kind==='ridge'?[65,100,165]:kind==='cliff'?[155,100,125]:[-55,58,110],target:kind==='ridge'?[0,73,90]:kind==='cliff'?[0,45,72]:[-115,24,25]},
  interior:{eye:kind==='ridge'?[27,66,54]:kind==='cliff'?[73,26,92]:[35,16,20],target:kind==='ridge'?[0,70,0]:kind==='cliff'?[0,29,72]:[0,16,-15]},
  access:{eye:kind==='cliff'?[140,65,85]:[70,80,190],target:kind==='cliff'?[98,35,41]:[0,58,145]},
 }};return root;
}
