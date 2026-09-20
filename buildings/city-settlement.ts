import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
import {createCityAirlock} from './city-airlocks.ts';
import {namespaceAirlock} from './airlock-animation.js';

// Public-facing architecture concepts. No implied housing, food or reactor rating.
const glass=()=>new THREE.MeshPhysicalMaterial({color:'#afdedf',roughness:.19,transparent:true,opacity:.15,side:THREE.DoubleSide,depthWrite:false});
function sheet(parent:THREE.Group,points:number[][],material:THREE.Material){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();const mesh=new THREE.Mesh(g,material);parent.add(mesh);
}
function batchEnvelope(shell:THREE.Group,material:THREE.Material){
 const parts=shell.children.map(o=>(o as THREE.Mesh).geometry),merged=mergeGeometries(parts);
 if(!merged)throw Error('Cannot batch settlement glazing');
 shell.clear();parts.forEach(g=>g.dispose());shell.add(new THREE.Mesh(merged,material));
}
function entry(root:THREE.Group,name:string,z:number){const a=namespaceAirlock(createCityAirlock('future-airlock-pedestrian'),`${name}-entry`);a.position.z=z;root.add(a);return a;}

/** An individual open patio. Its rear edge meets an apartment facade. */
function privatePatio(width:number,depth:number,penthouse:boolean,storey:number){
 const k=equipmentArtKit('private-patio','#d8d6cd');
 k.panel('paint',width,.24,depth,0,.12,depth/2);
 k.panel('dark',width-.3,.025,depth-.3,0,.252,depth/2);
 // Apartment-to-patio sliding-door representation, separate from edge protection.
 k.panel('steel',2.8,2.95,.14,width/2-1.7,1.725,.06);
 for(const dx of [-.65,.65])k.panel('lens',1.23,2.72,.045,width/2-1.7+dx,1.725,.15);
 k.panel('edge',.06,.65,.08,width/2-1.7,1.5,.2);
 // Solid edge and privacy walls; no perimeter glazing or horizontal open rails.
 k.panel('paint',width,1.25,.2,0,.875,depth-.1);
 for(const x of [-width/2+.1,width/2-.1]){
  k.panel('paint',.2,penthouse?2:2.7,depth,x,.25+(penthouse?2:2.7)/2,depth/2);
  k.panel('edge',.24,.08,depth,x,.25+(penthouse?2:2.7),depth/2);
 }
 // Drain and an empty planting reservation beside the facade, away from the edge.
 k.panel('grille',width-.7,.025,.12,0,.274,.35);
 if(width>=7){k.panel('steel',1.6,.08,1.2,width/2-1.2,.3,1.2);k.panel('dark',1.4,.025,1,width/2-1.2,.35,1.2);}
 const root=k.finish();root.userData={privatePatio:true,width,depth,penthouse,openToDome:true,plantingDeferred:true,clearAreaM2:(width-.4)*(depth-.4)};
 if(penthouse){
  const stair=equipmentArtKit('penthouse-roof-stair','#b8c8c7'),n=20,run=5.4,rise=storey/n,tread=run/n,x=-width/2+1;
  // Straight flight rises inward, outside the apartment volume, onto the roof.
  for(let i=0;i<n;i++)stair.panel('steel',1.4,.12,tread+.015,x,.24+(i+1)*rise-.06,run-(i+.5)*tread+.5);
  for(const dx of [-.76,.76]){
   stair.beam('steel',[x+dx,.25,run+.5],[x+dx,storey+.24,.5],.16);
   for(let i=0;i<=n;i+=2){const z=run+.5-i*tread,y=.24+i*rise;stair.beam('steel',[x+dx,y,z],[x+dx,y+1.1,z],.04);}
   stair.beam('steel',[x+dx,1.34,run+.5],[x+dx,storey+1.34,.5],.045);
  }
  stair.panel('steel',1.7,.16,1.4,x,.16,run+1.1);
  stair.panel('steel',1.7,.16,1.4,x,storey+.16,0);
  root.add(stair.finish());root.userData.roofAccess={stairX:x,rise,tread,storey,landing:[x,storey+.24,0],independentOfEscapeCores:true};
 }
 return root;
}

export function createFutureHousing(style='terrace'){
 const k=equipmentArtKit(`housing-${style}`,style==='courtyard'?'#d3c1a6':'#d6e0df');
 const floors=style==='balcony'?12:7;
 const partitions=[];
 if(style==='balcony'){
  k.cylinder('dark',15,.3,0,.15,0,'y',64);
  for(let f=0;f<floors;f++){
   const y=.3+f*3.4,r=10.2-(f>8?(f-8)*.7:0);
   k.cylinder('lens',r,3.2,0,y+1.7,0,'y',64);
   k.cylinder('paint',r+.15,.22,0,y+.11,0,'y',64);
   for(let i=0;i<40;i++){
    const a=i*Math.PI/20,x=Math.sin(a),z=Math.cos(a);
    k.beam('paint',[x*r,y+.22,z*r],[x*r,y+3.35,z*r],.085);
   }
   k.cylinder('paint',r+.15,.24,0,y+3.52,0,'y',64);
   for(let unit=0;unit<4;unit++){
    const a=unit*Math.PI/2+Math.PI/4,penthouse=f===floors-1,w=penthouse?9:7;
    // Roof access is placed separately at the penthouse facade to meet the circular roof.
    if(penthouse){const equipped=privatePatio(w,7,true,3.4);equipped.position.set(Math.sin(a)*(r-1),y,Math.cos(a)*(r-1));equipped.rotation.y=a;k.root.add(equipped);}
    else{const patio=privatePatio(w,4,false,3.4);patio.position.set(Math.sin(a)*(r-1),y,Math.cos(a)*(r-1));patio.rotation.y=a;k.root.add(patio);}
    partitions.push({floor:f,unit,depth:penthouse?7:4});
   }
  }
  // Raised roof garden reservation; no plant assets yet, central circulation stays clear.
  k.cylinder('paint',8.25,.24,0,41.22,0,'y',64);
  for(const x of [-2,2])k.panel('edge',1.4,.12,2.5,x,41.4,0);
  for(let i=0;i<64;i++){
   const a=i*Math.PI/32,b=(i+1)*Math.PI/32;
   // Openings at the four stair arrivals; other roof edges get solid parapets.
   const arrivals=[Math.PI/4,3*Math.PI/4,5*Math.PI/4,7*Math.PI/4].map(v=>v-Math.atan(3.5/7.1));
   if(arrivals.some(v=>Math.abs(Math.atan2(Math.sin(a-v),Math.cos(a-v)))<.2))continue;
   k.beam('paint',[Math.sin(a)*8.15,41.95,Math.cos(a)*8.15],[Math.sin(b)*8.15,41.95,Math.cos(b)*8.15],.16);
   k.quad('paint',[[Math.sin(a)*8.15,41.34,Math.cos(a)*8.15],[Math.sin(b)*8.15,41.34,Math.cos(b)*8.15],[Math.sin(b)*8.15,42.6,Math.cos(b)*8.15],[Math.sin(a)*8.15,42.6,Math.cos(a)*8.15]]);
   k.quad('paint',[[Math.sin(b)*8.15,41.34,Math.cos(b)*8.15],[Math.sin(a)*8.15,41.34,Math.cos(a)*8.15],[Math.sin(a)*8.15,42.6,Math.cos(a)*8.15],[Math.sin(b)*8.15,42.6,Math.cos(b)*8.15]]);
  }
 }else{
  // Setbacks produce genuine walkable terraces, not just facade stripes.
  for(const s of (style==='courtyard'?[-1,1]:[0])){
   const cx=s*15;
   for(let f=0;f<floors;f++){
    const width=style==='courtyard'?12:36-f*2.5,depth=20-f*1.4,y=.3+f*3.5,z=-f*.65;
    k.panel('paint',width,3.35,depth,cx,y+1.9,z);
    k.panel('steel',width+.3,.24,depth+.3,cx,y+.12,z);
    for(const side of [-1,1])for(let x=-width/2+1.6;x<width/2-1;x+=3.1){
     k.panel('dark',2.75,2.6,.12,cx+x,y+1.85,z+side*(depth/2+.03));
     k.panel('lens',2.5,2.35,.05,cx+x,y+1.85,z+side*(depth/2+.11));
     k.panel('edge',.055,2.4,.08,cx+x,y+1.85,z+side*(depth/2+.15));
    }
    for(const side of [-1,1])for(let zz=-depth/2+2;zz<depth/2-1;zz+=3.3){
     k.panel('dark',.12,2.5,2.6,cx+side*(width/2+.04),y+1.9,z+zz);
     k.panel('lens',.05,2.25,2.35,cx+side*(width/2+.12),y+1.9,z+zz);
     k.panel('edge',.08,2.3,.06,cx+side*(width/2+.16),y+1.9,z+zz);
    }
    const penthouse=f===floors-1,count=style==='courtyard'?1:penthouse?2:Math.max(2,Math.floor(width/8)),span=width/count;
    for(let unit=0;unit<count;unit++){
     const px=cx-width/2+(unit+.5)*span;
     if(style==='terrace'&&f===0&&Math.abs(px)<6)continue; // clear main entrance, not a patio parapet across the doorway
     const patio=privatePatio(span-.3,penthouse?7:4,penthouse,3.5);
     patio.position.set(px,y,z+depth/2);k.root.add(patio);
     partitions.push({floor:f,unit,x:px,depth:penthouse?7:4});
    }
    k.panel('paint',width+.3,.24,depth+.3,cx,y+3.62,z);
    if(penthouse){
     // Empty roof-garden beds sit behind clear stair arrivals and circulation.
     for(const side of [-1,1])k.panel('paint',.2,1.25,depth,cx+side*width/2,y+4.365,z);
     k.panel('paint',width,1.25,.2,cx,y+4.365,z-depth/2);
     for(let unit=0;unit<count;unit++){
      const left=cx-width/2+unit*span,stairX=left+.15+1,front=z+depth/2;
      // Keep the stair arrival open, close every other exposed front edge.
      const right=left+span;
      const a=stairX+.85;
      k.panel('paint',right-a,1.25,.2,(right+a)/2,y+4.365,front);
      if(stairX-.85>left)k.panel('paint',stairX-.85-left,1.25,.2,(stairX-.85+left)/2,y+4.365,front);
      k.panel('edge',Math.max(1,span-3),.1,2,left+span/2,y+3.8,z-depth/2+2);
      k.panel('dark',Math.max(.8,span-3.2),.04,1.8,left+span/2,y+3.87,z-depth/2+2);
     }
    }
   }
  }
  if(style==='courtyard'){
   k.panel('paint',19,4,8,0,4,-7);k.panel('lens',18,2.8,.06,0,4,-2.96);
   for(const x of [-8,8])k.beam('steel',[x,.3,-5],[x,2,-5],.3);
  }
 }
 // Entry canopy, double doors and ground-level structural supports.
 k.panel('steel',6,.2,4,0,3.7,13);
 for(const x of [-2.8,2.8])k.beam('steel',[x,.3,14.8],[x,3.7,14.8],.16);
 k.panel('paint',5.8,3.4,4,0,2,11);
 for(const x of [-1,1]){k.panel('lens',1.85,2.9,.08,x,1.75,13.06);k.panel('steel',.06,.7,.08,x*.35,1.4,13.13);}
 const storey=style==='balcony'?3.4:3.5;
 for(const side of [-1,1]){
  const core=createHousingStairCore(floors,storey);core.position.x=side*(style==='courtyard'?15:5);core.position.z=-19;k.root.add(core);
  // Two distinct floor-level access bridges, not balcony-to-balcony escape ladders.
  for(let f=0;f<floors;f++){
   const y=.3+f*storey,rear=style==='balcony'?-Math.sqrt((10.2-(f>8?(f-8)*.7:0))**2-25):-10+f*.05;
   const length=rear+15;
   k.panel('steel',1.6,.18,length,core.position.x,y+.15,-15+length/2);
   for(const dx of [-.85,.85])k.panel('paint',.1,2.9,length,core.position.x+dx,y+1.7,-15+length/2);
   k.panel('paint',1.8,.12,length,core.position.x,y+3.2,-15+length/2);
  }
 }
 const root=k.finish();root.userData={housing:{style,floors,occupancy:null,interiorsAuthored:false,balconies:'open-private-patios',partitions,stairCores:2,roofGardens:'reserved beds; plants deferred',fireSafety:'architectural provision only; not certified'},visualOnly:true};return root;
}

function createHousingStairCore(floors:number,storey:number){
 const k=equipmentArtKit('residential-stair-core','#bac9c8'),height=floors*storey+.5;
 // Opaque side/rear enclosure; front is a removable visual inspection panel.
 for(const x of [-2.2,2.2])k.panel('paint',.18,height,8,x,height/2,0);
 k.panel('paint',4.4,height-3.1,.18,0,3.1+(height-3.1)/2,-4);
 for(const x of [-1.6,1.6])k.panel('paint',1.2,3.1,.18,x,1.55,-4);
 k.panel('steel',4.2,.16,8,0,.22,0);
 k.panel('steel',4.6,.2,8.2,0,height,0);
 for(let f=0;f<floors;f++){
  const y=.3+f*storey;
  for(const z of [-3,3])k.panel('steel',4.2,.16,2,0,y+.16,z);
  // Actual split flights, with full-width half landing. Floor plates do not cap the stairwell.
  if(f<floors-1){
   const rises=Math.ceil(storey/2/.18),rise=storey/(2*rises),run=4/(rises-1);
   k.panel('steel',4.2,.16,2,0,y+storey/2+.16,-3);
   for(const side of [-1,1])for(let i=0;i<rises;i++){
    const z=side===-1?2-i*run:-2+i*run,h=y+.24+(side===-1?0:storey/2)+(i+1)*rise;
    k.panel('steel',1.7,.1,run+.03,side*1.02,h-.05,z);
   }
   for(const side of [-1,1]){
    const start=[side*.12,y+(side===-1?0:storey/2)+1,side===-1?2:-2],end=[side*.12,y+(side===-1?storey/2:storey)+1,side===-1?-2:2];
    k.beam('steel',start,end,.055);
   }
  }
  // Door leaves are illustrative; fire resistance and operation are not simulated.
  for(const x of [-1.6,1.6])k.panel('paint',1,storey,.15,x,y+storey/2,4);
  k.panel('paint',2.2,.5,.15,0,y+storey-.25,4);
  k.panel('dark',1.5,2.5,.12,0,y+1.3,4.02);k.panel('steel',1,.045,.08,0,y+1.1,4.11);
  k.panel('lens',.65,.2,.08,0,y+2.8,4.12);
 }
 // Ground discharge at the rear, distinct from the apartment access bridges.
 k.panel('dark',1.8,2.5,.12,0,1.6,-4.12);k.panel('steel',1.3,.045,.08,0,1.4,-4.22);
 k.panel('steel',2.5,.2,2.5,0,.2,-5.2);
 const root=k.finish();root.userData={stairCore:true,protectedRouteIntent:true,certified:false,floors,storey};return root;
}

export function createResidentialDome(instance='residential-dome'){
 const k=equipmentArtKit(instance,'#cedcd9'),R=90,H=60,N=72,M=16;
 k.cylinder('paint',R,.25,0,.125,0,'y',96);
 const shell=new THREE.Group();shell.name='residential-envelope';const mat=glass();
 const point=(i:number,j:number)=>{const a=i*2*Math.PI/N,t=j*Math.PI/(2*M);return [R*Math.cos(t)*Math.sin(a),4+H*Math.sin(t),R*Math.cos(t)*Math.cos(a)];};
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){
  // The first bay is infilled separately around the airlock opening.
  if(i===0||i===N-1){if(j===0)continue;}
  sheet(shell,[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],mat);
  k.beam('steel',point(i,j),point(i,j+1),.14);k.beam('paint',point(i,j),point(i+1,j),.1);
 }
 for(let i=1;i<N-1;i++){
  const a=point(i,0),b=point(i+1,0);sheet(shell,[[a[0],.25,a[2]],[b[0],.25,b[2]],b,a],mat);
  k.beam('steel',[a[0],.25,a[2]],a,.14);
 }
 // Exact planar entrance adapter: remaining first-bay glazing meets the collar.
 for(const s of [-1,1]){
  const a=point(s,0),b=point(s,1),c=point(0,1);
  sheet(shell,[[s*2.9,.25,90],[a[0],.25,a[2]],a,[s*2.9,4,90]],mat);
  sheet(shell,[[s*2.9,4,90],a,b,c],mat);
 }
 sheet(shell,[[-2.9,4,90],[2.9,4,90],point(0,1),point(0,1)],mat);
 batchEnvelope(shell,mat);k.root.add(shell);entry(k.root,instance,94.5);
 // Four different apartment compositions arranged around a central pedestrian court.
 for(const [style,x,z] of [['balcony',-30,-18],['terrace',29,-22],['courtyard',0,30],['terrace',0,-55]] as const){
  const b=createFutureHousing(style);b.position.set(x,.02,z);k.root.add(b);
 }
 k.panel('dark',7,.025,171,0,.267,0);k.panel('dark',160,.025,6,0,.268,0);
 for(const x of [-65,65]){k.panel('paint',9,4,12,x,2.25,0);k.grille(x,3,6.1,7,1);}
 for(let i=0;i<20;i++){const a=i*Math.PI/10,x=Math.sin(a)*72,z=Math.cos(a)*72;k.beam('steel',[x,.25,z],[x,4,z],.1);k.panel('white',1,.12,.7,x,4,z);}
 const root=k.finish();root.userData={module:{type:'residential-dome',instance,connection:[0,0,99]},visualOnly:true,engineered:false};return root;
}

export function createAquaponicGreenhouse(instance='aquaponics'){
 const k=equipmentArtKit(instance,'#c2d9d2'),shell=new THREE.Group();shell.name='greenhouse-envelope';const mat=glass();
 k.panel('paint',100,.25,150,0,.125,0);
 // Multi-span glasshouse: 5 bays, independent fish/process end, broad crop aisles.
 for(let bay=0;bay<5;bay++){
  const x=-40+bay*20;
  sheet(shell,[[x-10,9,-75],[x,13,-75],[x,13,75],[x-10,9,75]],mat);
  sheet(shell,[[x,13,-75],[x+10,9,-75],[x+10,9,75],[x,13,75]],mat);
  for(let z=-75;z<=75;z+=10){
   for(const s of [-1,1]){k.beam('steel',[x+s*10,.25,z],[x+s*10,9,z],.18);k.beam('steel',[x+s*10,9,z],[x,13,z],.2);}
  }
  for(const z of [-75,75]){
   const lo=x===0&&z===75?4:.25;
   if(x===0&&z===75){for(const s of [-1,1])sheet(shell,[[s*2.9,.25,z],[s*10,.25,z],[s*10,9,z],[s*2.9,9,z]],mat);sheet(shell,[[-2.9,4,z],[2.9,4,z],[2.9,9,z],[-2.9,9,z]],mat);}
   else sheet(shell,[[x-10,lo,z],[x+10,lo,z],[x+10,9,z],[x-10,9,z]],mat);
   sheet(shell,[[x-10,9,z],[x+10,9,z],[x,13,z],[x,13,z]],mat);
  }
  for(const xx of [x-10,x,x+10])k.beam('steel',[xx,xx===x?13:9,-75],[xx,xx===x?13:9,75],.12);
 }
 for(const x of [-50,50])sheet(shell,[[x,.25,-75],[x,9,-75],[x,9,75],[x,.25,75]],mat);
 batchEnvelope(shell,mat);k.root.add(shell);entry(k.root,instance,79.5);
 // Fish hall at the north end: open cylindrical tanks with a separately visible water surface.
 for(const x of [-36,-18,18,36])for(const z of [43,60]){
  k.cylinder('steel',5.8,.3,x,.4,z,'y',48);
  k.cylinder('paint',5.5,2.8,x,1.9,z,'y',48,true);k.ring('steel',5.5,.12,x,3.3,z,'y');
  k.cylinder('lens',5.35,.04,x,2.8,z,'y',48);
  k.beam('edge',[x,3.6,z],[x+6.5,3.6,z],.1);k.beam('edge',[x+6.5,.6,z],[x+6.5,3.6,z],.1);
  k.beam('steel',[x,.5,z+5.5],[x,.5,69],.16);
 }
 // Solids separation, biofilter and aeration housings in a distinct service aisle.
 for(const x of [-36,-24,-12,12,24,36]){k.cylinder('edge',2.2,3,x,1.8,24,'y',24);k.cylinder('steel',2.25,.15,x,3.37,24,'y',24);k.beam('steel',[x,1.1,24],[x,1.1,30],.18);}
 for(const z of [30,69])k.beam('steel',[-43,.5,z],[43,.5,z],.2);
 // Crop benches retain wide maintenance aisles; no claim that footprint equals productive area.
 const beds=[];
 for(const x of [-44,-36,-24,-16,-4,4,16,24,36,44])for(const z of [-61,-43,-25,-7]){
  beds.push({x,z,width:6,length:13});
  k.panel('steel',6,.25,13,x,.95,z);k.panel('white',5.7,.12,12.7,x,1.14,z);
  for(const dx of [-2.6,2.6])for(const dz of [-5.8,0,5.8])k.beam('steel',[x+dx,.25,z+dz],[x+dx,.85,z+dz],.07);
  for(const dx of [-2,0,2])k.panel('lens',.05,.01,12,x+dx,1.21,z);
  for(const dx of [-2.5,2.5]){k.beam('steel',[x+dx,.25,z-6],[x+dx,4,z-6],.09);k.beam('steel',[x+dx,.25,z+6],[x+dx,4,z+6],.09);k.beam('steel',[x+dx,4,z-6],[x+dx,4,z+6],.07);k.panel('white',.2,.08,11,x+dx,3.9,z);}
 }
 for(const x of [-47,47]){k.beam('edge',[x,.6,-70],[x,.6,30],.15);k.panel('paint',3,3,8,x,1.75,12);k.grille(x,2,16.06,2.4,2);}
 const root=k.finish();root.userData={module:{type:'aquaponic-greenhouse',instance,connection:[0,0,84]},aquaponics:{tankCount:8,growBedCount:beds.length,beds,columnXs:[-50,-30,-10,10,30,50],growBedAreaM2:beds.length*5.7*12.7,grossFootprintM2:15000,productionKgPerYear:null,populationFed:null,plantsAndFishModelsDeferred:true,processSimulation:false},visualOnly:true,engineered:false};return root;
}

export function createSMRCampus(){
 const k=equipmentArtKit('smr-energy-campus','#beced2');
 k.panel('dark',110,.3,85,0,.15,0);
 // Generic architectural massing only: no reactor internals or safety layout represented.
 k.panel('paint',34,16,30,-20,8.3,-8);k.panel('steel',35,.5,31,-20,16.55,-8);
 k.panel('paint',40,12,24,20,6.3,-5);k.panel('steel',41,.4,25,20,12.5,-5);
 k.panel('paint',48,6,13,0,3.3,24);k.panel('steel',49,.3,14,0,6.45,24);
 for(let x=-20;x<=20;x+=4){k.panel('lens',3,2,.1,x,3.3,30.56);k.panel('steel',.12,2.1,.15,x,3.3,30.64);}
 for(const x of [-16,16])k.hatch(x,2,30.7,2.6,3.4);
 for(let z=-19;z<=5;z+=3)k.panel('edge',.2,15,.12,-37.1,8,z);
 for(let x=-50;x<=50;x+=5)for(const z of [-39,39]){k.beam('steel',[x,.3,z],[x,3,z],.07);if(x<50)for(const y of [1,2,3])k.beam('steel',[x,y,z],[x+5,y,z],.04);}
 for(const x of [-50,50])for(let z=-39;z<39;z+=6){k.beam('steel',[x,.3,z],[x,3,z],.07);for(const y of [1,2,3])k.beam('steel',[x,y,z],[x,y,Math.min(z+6,39)],.04);}
 const root=k.finish();root.userData={visualOnly:true,engineered:false,energy:{type:'SMR architectural placeholder',technologySelected:false,capacityMW:null,commissioned:false,reactorInternalsAuthored:false,sitingValidated:false}};return root;
}
