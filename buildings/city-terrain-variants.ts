import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {architectureKit} from './architecture-kit.ts';
import {createFutureHousing} from './city-settlement.ts';
import {createCultivationBay,createEmptyPlanter} from './city-cultivation.ts';
import {createAnnexConnector} from './city-district-modules.ts';
import {createCityAirlock} from './city-airlocks.ts';
import {namespaceAirlock} from './airlock-animation.js';

const palette={stone:['#8d989b',.95,0],wall:['#d0d5cd',.65,.1],steel:['#59737c',.4,.65],warm:['#aa8050',.62,.15],paving:['#adb5b4',.94,0],dark:['#304950',.7,.25],light:['#e3e9bf',.45,.1]} as Record<string,[string,number,number]>;

/** Straight architectural stair with real landings, risers and supported stringers. */
function galleryStair(height:number,run:number,width:number){
 const k=architectureKit('gallery-stair',palette),n=Math.ceil(height/.175),rise=height/n,tread=run/n;
 for(let i=0;i<n;i++){
  k.box('steel',width,.1,tread,0,(i+1)*rise-.05,(i+.5)*tread);
  k.box('wall',width,rise,.06,0,(i+.5)*rise,i*tread);
 }
 for(const s of [-1,1]){
  k.beam('steel',[s*(width/2-.12),0,0],[s*(width/2-.12),height,run],.18);
  k.beam('warm',[s*width/2,1.1,0],[s*width/2,height+1.1,run],.065);
  for(let i=0;i<=n;i+=2)k.beam('steel',[s*width/2,i*rise,i*tread],[s*width/2,i*rise+1.1,i*tread],.05);
 }
 const root=k.finish();root.userData={stair:{rise,tread,height,run},engineeringValidated:false};return root;
}

export function createVerticalFarm(){
 const k=architectureKit('vertical-cultivation-gallery',palette);
 k.box('stone',62,.3,42,0,.15,0);
 // Two growing wings preserve a broad, unobstructed central atrium.
 for(const x of [-17,17])for(let level=0;level<3;level++){
  const y=.3+level*4.8;
  k.box('paving',27,.3,29,x,y-.15,-2);
  const bay=createCultivationBay();bay.name=`cultivation-wing-${x}-${level}`;bay.position.set(x,y,-2);k.root.add(bay);
  // Solid edge protection around elevated growing decks; front service aisle stays open.
  if(level>0){for(const s of [-1,1])k.box('wall',.16,1.2,29,x+s*13.5,y+.6,-2);k.box('wall',27,1.2,.16,x,y+.6,-16.5);}
  for(const xx of [x-12,x+12])for(const z of [-15,11]){
   k.beam('steel',[xx,.3,z],[xx,14.5,z],.24);
   k.beam('steel',[xx,y+4.4,-15],[xx,y+4.4,11],.16);
  }
  k.box('steel',27,.18,.2,x,y+4.4,-15);k.box('steel',27,.18,.2,x,y+4.4,11);
 }
 for(let level=0;level<3;level++){
  const y=.3+level*4.8;
  k.box('paving',59,.25,3,0,y-.125,14);
  if(level>0)for(const side of [-1,1])k.box('wall',27.4,1.2,.16,side*15.8,y+.6,15.5);
  if(level<2){
   // Two separate flights with a generous half landing, no ladder maze.
   for(const s of [-1,1]){
    const stair=galleryStair(2.4,4.8,1.8);stair.position.set(s*1.1,y+(s===1?2.4:0),s===1?20.3:15.5);if(s===1)stair.rotation.y=Math.PI;k.root.add(stair);
   }
   k.box('steel',4.2,.2,2,0,y+2.3,21.3);
   for(const x of [-2.1,2.1])k.box('wall',.15,1.15,2,x,y+2.4+.575,21.3);
   k.box('wall',4.2,1.15,.15,0,y+2.4+.575,22.3);
  }
 }
 // Decorative cultivation beds are distinct from production infrastructure.
 for(const z of [-12,-2,8]){const bed=createEmptyPlanter(5);bed.position.set(0,.3,z);k.root.add(bed);}
 for(const s of [-1,1])for(const z of [-12,-2,8]){k.box('warm',.7,.12,3,s*3.4,.85,z);for(const dz of [-1,1])k.beam('steel',[s*3.4,.3,z+dz],[s*3.4,.8,z+dz],.08);}
 const root=k.finish();root.userData={module:{type:'vertical-farm-gallery'},levels:3,growingBays:6,decorativeBeds:3,plantsDeferred:true,visualOnly:true,productionValidated:false};return root;
}

export function canopy(instance:string,halfWidth=45,halfLength=40,height=42,backConnection=false,sideConnections:number[]=[]){
 const k=architectureKit(instance,palette),surfaces:THREE.BufferGeometry[]=[];
 const mat=new THREE.MeshPhysicalMaterial({color:'#aacbd3',transparent:true,opacity:.3,roughness:.23,side:THREE.DoubleSide,depthWrite:false});
 const roof=(x:number)=>4+height*Math.sqrt(Math.max(0,1-(x/halfWidth)**2));
 function quad(a:number[],b:number[],c:number[],d:number[]){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...d],3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();surfaces.push(g);}
 const xs=[-halfWidth,-halfWidth*.98,...Array.from({length:21},(_,i)=>(-40+i*4)*halfWidth/45),halfWidth*.98,halfWidth,-4,4].sort((a,b)=>a-b).filter((v,i,a)=>i===0||v!==a[i-1]);
 for(let i=0;i<xs.length-1;i++){
  const a=xs[i],b=xs[i+1];quad([a,roof(a),-halfLength],[b,roof(b),-halfLength],[b,roof(b),halfLength],[a,roof(a),halfLength]);
  for(let z=-halfLength;z<=halfLength;z+=8)k.beam('steel',[a,roof(a),z],[b,roof(b),z],.24);
  k.beam('wall',[a,roof(a),-halfLength],[a,roof(a),halfLength],.1);
  for(const z of [-halfLength,halfLength]){
   // Front centre bay is infilled around the 5.8 m airlock collar.
   const low=(z===halfLength||backConnection)&&a>=-4&&b<=4?3.9:.3;
   quad([a,low,z],[b,low,z],[b,roof(b),z],[a,roof(a),z]);
   // End walls need their own curtain-wall framing, not only roof ribs.
   k.beam('steel',[a,low,z],[a,roof(a),z],.12);
   for(let y=4;y<Math.min(roof(a),roof(b));y+=4)k.beam('steel',[a,y,z],[b,y,z],.09);
   if(low===.3)k.box('wall',b-a,.75,.16,(a+b)/2,.675,z);
  }
 }
 for(const s of [-1,1]){
  const x=s*halfWidth;
  const bays=sideConnections.includes(s)?[[-halfLength,-2.9],[2.9,halfLength]]:[[-halfLength,halfLength]];
  for(const [a,b] of bays){quad([x,.3,a],[x,.3,b],[x,4,b],[x,4,a]);k.box('wall',.16,.75,b-a,x,.675,(a+b)/2);}
  for(let z=-halfLength;z<=halfLength;z+=8)if(!sideConnections.includes(s)||Math.abs(z)>2.9)k.beam('steel',[x,.3,z],[x,4,z],.24);
  if(sideConnections.includes(s))for(const z of [-2.9,2.9])k.beam('steel',[x,.3,z],[x,4,z],.12);
  k.box('warm',.4,.2,halfLength*2,x,3.8,0);
  k.box('wall',1.1,3.7,.18,s*3.45,2.15,halfLength);
  if(backConnection)k.box('wall',1.1,3.7,.18,s*3.45,2.15,-halfLength);
 }
 const geometry=mergeGeometries(surfaces);surfaces.forEach(g=>g.dispose());if(!geometry)throw Error('Cannot construct canopy');
 const glass=new THREE.Mesh(geometry,mat);glass.name='residential-envelope';k.root.add(glass);
 const entry=namespaceAirlock(createCityAirlock('future-airlock-pedestrian'),`${instance}-entry`);entry.position.z=halfLength+4.5;k.root.add(entry);
 const root=k.finish();root.userData={canopy:true,halfWidth,halfLength,height,sideConnections:[...sideConnections],backConnection,engineeringValidated:false};return root;
}

export function createTerrainSettlement(kind:'ridge'|'cliff'|'coastal'){
 const k=architectureKit(`arctic-${kind}-settlement`,palette),floor=kind==='ridge'?42:kind==='cliff'?52:8;
 const natural=(x:number,z:number)=>{
  if(kind==='ridge')return 40-Math.abs(z)*.32+2*Math.sin(x*.018)+1.2*Math.sin(z*.07+x*.035);
  if(kind==='cliff')return z<-45?82+Math.sin(x*.04)*5:z<46?47+Math.sin(x*.03)*2:Math.max(-8,47-(z-46)*1.3);
  return 5-z*.035+Math.sin(x*.016)*.6;
 };
 const pads=[-110,0,110];
 // Explicit illustrative bench cuts underneath the authored foundations; not GIS terrain.
 const surface=(x:number,z:number)=>pads.some(cx=>Math.abs(x-cx)<48&&Math.abs(z)<43)?Math.min(natural(x,z),floor-1):natural(x,z);
 const verts:number[]=[],colors:number[]=[],indices:number[]=[],nx=100,nz=65;
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=-220+i*4.4,z=-120+j*4,y=surface(x,z);verts.push(x,y,z);
  const v=.17+.025*Math.sin(x*.2+z*.13)+.015*Math.cos(x*.5-z*.23);colors.push(v,v*1.04,v*1.07);
 }
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;indices.push(a,c,b,b,c,d);}
 const terrainGeo=new THREE.BufferGeometry();terrainGeo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));terrainGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));terrainGeo.setIndex(indices);terrainGeo.computeVertexNormals();
 const terrain=new THREE.Mesh(terrainGeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));terrain.name=`illustrative-${kind}-terrain`;terrain.receiveShadow=true;k.root.add(terrain);
 if(kind==='coastal'){
  k.box('warm',440,.3,25,0,.3,127);
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(440,90),new THREE.MeshPhysicalMaterial({color:'#376d80',roughness:.25,metalness:.25}));sea.rotation.x=-Math.PI/2;sea.position.set(0,-.1,180);sea.name='illustrative-coastal-water';k.root.add(sea);
 }
 for(const cx of pads){
  k.box('paving',96,.7,86,cx,floor-.35,0);
  // Supported entrance forecourt continues beyond the airlock threshold.
  k.box('paving',96,.35,12,cx,floor+.125,48.5);
  for(const dx of [-44,-22,0,22,44]){const z=53,base=natural(cx+dx,z),h=floor-base;k.box('stone',.8,h,.8,cx+dx,base+h/2,z);}
  k.box('wall',96,1.25,.2,cx,floor+.925,54.4);
  for(const s of [-1,1])k.box('wall',.2,1.25,12,cx+s*47.9,floor+.925,48.5);
  // Retaining walls and supports meet the sampled terrain instead of floating slabs.
  for(const s of [-1,1])for(let x=cx-44;x<=cx+44;x+=8){const z=s*41,base=surface(x,z),h=floor-base;k.box('stone',8,h,1,x,base+h/2,z);}
  for(const dx of [-44,44])for(const z of [-32,-16,0,16,32]){const base=surface(cx+dx,z),h=floor-base;k.box('stone',1,h,8,cx+dx,base+h/2,z);}
  const shell=canopy(`${kind}-habitat-${cx}`,45,40,42,false,cx<0?[1]:cx>0?[-1]:[-1,1]);shell.position.set(cx,floor,0);k.root.add(shell);
  const building=cx===0?createVerticalFarm():createFutureHousing(cx<0?'terrace':'courtyard');building.position.set(cx,floor+.3,cx===0?-4:0);k.root.add(building);
  for(const s of [-1,1]){
   const bed=createEmptyPlanter(14);bed.position.set(cx+s*30,floor+.3,29);k.root.add(bed);
   k.box('warm',8,.12,1,cx+s*30,floor+.9,26);for(const dx of [-3,3])k.beam('steel',[cx+s*30+dx,floor,26],[cx+s*30+dx,floor+.85,26],.09);
  }
  // Rock-side service rooms: reserved exterior massing, not fictitious excavation certification.
  if(kind!=='coastal'){k.box('stone',64,5,8,cx,floor+2.5,-35);for(let dx=-24;dx<=24;dx+=12){k.box('dark',4,3,.1,cx+dx,floor+1.8,-30.94);k.box('warm',4.3,.12,1,cx+dx,floor+3.5,-30.7);}}
 }
 for(const x of [-55,55]){const link=createAnnexConnector(20);link.position.set(x,floor,0);link.rotation.y=Math.PI/2;k.root.add(link);}
 const root=k.finish();root.userData={variant:kind,visualOnly:true,terrainSource:'illustrative procedural terrain, not a surveyed Greenland site',engineeringValidated:false,padElevation:floor,habitats:3,verticalFarmLevels:3,inspectionViews:{
  overview:{eye:[330,220,360],target:[0,floor+12,0]},
  residential:{eye:[-65,floor+42,80],target:[-110,floor+14,0]},
  cultivation:{eye:[38,floor+24,42],target:[0,floor+7,-4]},
  housing:{eye:[158,floor+38,72],target:[110,floor+12,0]},
  interior:{eye:[-28,floor+6,31],target:[0,floor+7,-4]},
  access:{eye:[-80,floor+28,-12],target:[-110,floor+15,-19]},
 }};return root;
}
