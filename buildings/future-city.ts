import * as THREE from 'three';
import {createLifeSupport,LIFE_SUPPORT_IDS} from './city-life-support.ts';
import {createThermalStorage} from './city-thermal-storage.ts';
import {createDomeBase} from './city-dome-base.ts';
import {createVerticalFarm} from './city-terrain-variants.ts';
import {createSpecificTerrainSettlement as createTerrainSettlement} from './city-specific-layouts.ts';
import {createAquaponicGreenhouse,createResidentialDome,createFutureHousing,createSMRCampus} from './city-settlement.ts';
import {architectureKit} from './architecture-kit.ts';
import {FUTURE_CITY_IDS} from './future-city-catalog.js';
import {createCityEnvironmentSystems} from './city-environment-systems.ts';
import {cityDomePoint} from './city-dome-layout.ts';
import {AIRLOCK_IDS,createCityAirlock} from './city-airlocks.ts';
import {createHeatRecoverySkid,createUpperCirculation} from './city-upper-circulation.ts';
import {createCultivationBay,createEmptyPlanter} from './city-cultivation.ts';
import {createDomeWaterCollection} from './city-water-collection.ts';
import {namespaceAirlock} from './airlock-animation.js';
import {createGreenhouseModule,createResidentialModule,createResidentialAnnex,createAnnexConnector} from './city-district-modules.ts';
const palette={ivory:['#dce5e4',.35,.3],glass:['#31697b',.2,.55],bronze:['#b28b53',.33,.7],dark:['#243d48',.65,.25],green:['#467867',.9,0],light:['#9deae7',.25,.1],stone:['#bac4c2',.8,0]} as const;
function kit(name:string){return architectureKit(name,palette as any);}
function cyl(k:any,key:string,r:number,h:number,x:number,y:number,z:number,rTop=r){const g=new THREE.CylinderGeometry(rTop,r,h,32);g.translate(x,y,z);k.geometry(key,g);}
function ring(k:any,key:string,r:number,t:number,y:number){const g=new THREE.TorusGeometry(r,t,6,96);g.rotateX(Math.PI/2);g.translate(0,y,0);k.geometry(key,g);}
function glassMaterial(){return new THREE.MeshPhysicalMaterial({color:'#9bd6de',transparent:true,opacity:.12,roughness:.16,metalness:.12,side:THREE.DoubleSide,depthWrite:false});}
export function createCityDome(){
 const k=kit('city-dome'),R=250,H=185,N=80,M=20;
 const point=cityDomePoint;
 const portal=(i:number,j:number)=>j<2&&Math.min(i%20,20-i%20)<1.01;
 const glazing=[];
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){
  if(portal(i+.5,j))continue;
  const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
  k.beam('ivory',a,b,.32);k.beam('ivory',a,d,.32);
  if(j<15)k.beam('ivory',a,c,.19);
  // Double-layer space-frame concept: a distinct inner chord and connecting webs.
  const inner=(v:number[])=>[v[0]*.99,4+(v[1]-4)*.988,v[2]*.99];
  if(j<19){k.beam('ivory',inner(a),inner(b),.2);k.beam('ivory',inner(a),inner(d),.2);k.beam('ivory',a,inner(c),.13);}
  glazing.push(...a,...b,...c,...a,...c,...d);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(glazing,3));g.computeVertexNormals();
 const shell=new THREE.Mesh(g,glassMaterial());shell.name='dome-glazing';k.root.add(shell);
 // Four real openings: perimeter ring is omitted at each connector, not drawn through it.
 k.root.add(createDomeBase());
 for(let i=0;i<4;i++){
  const p=kit('portal-collar');p.box('ivory',1,15,1,-9,7.5,0);p.box('ivory',1,15,1,9,7.5,0);p.box('ivory',19,1.2,1,0,15,0);
  const portalRoot=p.finish();portalRoot.position.set(Math.sin(i*Math.PI/2)*248,0,Math.cos(i*Math.PI/2)*248);portalRoot.rotation.y=i*Math.PI/2;k.root.add(portalRoot);
  // Infill follows the actual omitted shell boundary rather than leaving a 40 m gap.
  const q=(s:number,row:number)=>{const v=point(s,row);return new THREE.Vector3(...v);};
  const polys=[
   [q(-1,0),q(-1,1),q(-1,2),new THREE.Vector3(-9.5,15.6,248),new THREE.Vector3(-9.5,0,248)],
   [new THREE.Vector3(9.5,0,248),new THREE.Vector3(9.5,15.6,248),q(1,2),q(1,1),q(1,0)],
   [new THREE.Vector3(-9.5,15.6,248),q(-1,2),q(0,2),q(1,2),new THREE.Vector3(9.5,15.6,248)],
  ];
  const positions=[];
  for(const poly of polys){for(let n=1;n<poly.length-1;n++)for(const v of [poly[0],poly[n],poly[n+1]])positions.push(...v.toArray());}
  const infillGeometry=new THREE.BufferGeometry();infillGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));infillGeometry.computeVertexNormals();
  const infill=new THREE.Mesh(infillGeometry,glassMaterial());infill.name=`portal-infill-${i}`;infill.rotation.y=i*Math.PI/2;k.root.add(infill);
 }
 ring(k,'bronze',20,.8,188);cyl(k,'ivory',8,3,0,189,0);
 const root=k.finish();root.traverse((o:any)=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});root.add(createDomeWaterCollection());root.userData.connectors=[0,1,2,3].map(i=>({id:`portal-${i}`,position:[Math.sin(i*Math.PI/2)*250,0,Math.cos(i*Math.PI/2)*250],yaw:i*Math.PI/2,width:18,height:15,type:'city-tunnel-v1'}));return root;
}
export function createCityTunnel(length=150){
 const k=kit('city-tunnel'),points=[],positions=[];
 k.box('stone',18,.8,length,0,.4,0);k.box('dark',10,.05,length,0,.825,0);
 for(const x of [-7,7])k.box('ivory',3,.12,length,x,.86,0);
 for(let z=-length/2;z<=length/2;z+=5){
  for(let i=0;i<16;i++){const a=i*Math.PI/16,b=(i+1)*Math.PI/16;k.beam('ivory',[9*Math.cos(a),4+9*Math.sin(a),z],[9*Math.cos(b),4+9*Math.sin(b),z],.2);}
  for(const x of [-9,9])k.beam('ivory',[x,.8,z],[x,4,z],.2);
 }
 for(const x of [-8.5,8.5])for(const y of [2.2,3])k.beam('bronze',[x,y,-length/2],[x,y,length/2],.12);
 for(let i=0;i<=16;i++)points.push([9*Math.cos(i*Math.PI/16),4+9*Math.sin(i*Math.PI/16)]);
 points.unshift([9,.8]);points.push([-9,.8]);
 for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1];positions.push(a[0],a[1],-length/2,b[0],b[1],-length/2,b[0],b[1],length/2,a[0],a[1],-length/2,b[0],b[1],length/2,a[0],a[1],length/2);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();k.root.add(new THREE.Mesh(g,glassMaterial()));
 for(let z=-length/2+2;z<length/2;z+=5)for(const x of [-5.2,5.2])k.box('light',.1,.03,2,x,.88,z);
 const root=k.finish();root.userData.connectors=[{id:'a',position:[0,0,-length/2],yaw:Math.PI,type:'city-tunnel-v1'},{id:'b',position:[0,0,length/2],yaw:0,type:'city-tunnel-v1'}];return root;
}
export function createClimatePavilion(){
 const k=kit('climate-pavilion');k.box('stone',30,.6,20,0,.3,0);k.box('ivory',27,7,17,0,4,0);k.box('bronze',28,.25,18,0,7.6,0);
 for(const x of [-9,-3,3,9]){
  k.box('dark',4.3,3,.15,x,4.8,8.6);
  for(let y=3.5;y<6.3;y+=.25)k.box('ivory',4.1,.08,.25,x,y,8.73);
  cyl(k,'dark',1.9,1.1,x,8.3,-2);ringAt(k,x,-2);
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5;k.beam('ivory',[x,8.88,-2],[x+Math.cos(a)*1.65,8.88,-2+Math.sin(a)*1.65],.28);}
  cyl(k,'bronze',.65,4,x,9.7,5);cyl(k,'ivory',.95,.25,x,11.8,5);
 }
 for(const x of [-8,8]){k.box('dark',3,3,.1,x,2.1,-8.55);k.box('bronze',.12,.65,.15,x+1,2.2,-8.7);}
 for(const x of [-14,14])for(let z=-7;z<=7;z+=2)k.beam('ivory',[x,.6,z],[x,1.7,z],.06);
 for(const x of [-14,14])k.beam('ivory',[x,1.7,-7],[x,1.7,7],.06);
 const recovery=createHeatRecoverySkid();recovery.position.set(0,.3,-14);k.root.add(recovery);
 for(const s of [-1,1]){k.beam('bronze',[s*4.9,2.2,-14],[s*10,2.2,-14],.8);k.beam('bronze',[s*10,2.2,-14],[s*10,2.2,-8.5],.8);}
 return k.finish();
}
function ringAt(k:any,x:number,z:number){const g=new THREE.TorusGeometry(1.9,.1,6,32);g.rotateX(Math.PI/2);g.translate(x,8.9,z);k.geometry('ivory',g);}
export function createFutureTower(type:string){
 const k=kit(type);cyl(k,'stone',23,1.2,0,.6,0);cyl(k,'glass',17,8,0,5,0);ring(k,'ivory',17,.45,9);
 if(type==='future-city-spire'){
  for(let floor=0;floor<30;floor++){
   const y=9+floor*4,r=15-floor*.28;cyl(k,'glass',r,3.8,0,y+1.9,0,r-.22);ring(k,'ivory',r,.18,y);
   if(floor%6===0){ring(k,'bronze',r+2,.5,y);cyl(k,'green',r+1,.15,0,y+.15,0);}
  }
  for(let i=0;i<12;i++){const a=i*Math.PI/6;for(let j=0;j<6;j++)k.beam('ivory',[Math.sin(a)*(15-j*1.4),9+j*20,Math.cos(a)*(15-j*1.4)],[Math.sin(a)*(15-(j+1)*1.4),29+j*20,Math.cos(a)*(15-(j+1)*1.4)],.45);}
  for(let i=0;i<12;i++){const a=i*Math.PI/6;k.beam('bronze',[Math.sin(a)*6.8,129,Math.cos(a)*6.8],[Math.sin(a+.22)*2,147,Math.cos(a+.22)*2],.35);}
  cyl(k,'light',1.3,15,0,137,0,.6);
 }else if(type==='future-city-petals'){
  for(let petal=0;petal<3;petal++){
   const a=petal*Math.PI*2/3;
   for(let f=0;f<23;f++){const y=9+f*4,offset=9+Math.sin(f/23*Math.PI)*6,x=Math.sin(a)*offset,z=Math.cos(a)*offset;
    cyl(k,'glass',7.5,3.85,x,y+1.9,z,7.3);const g=new THREE.TorusGeometry(7.5,.2,6,32);g.rotateX(Math.PI/2);g.translate(x,y,z);k.geometry('ivory',g);
    if(f%5===0)cyl(k,'green',6.5,.12,x,y+3.95,z);
   }
   k.beam('bronze',[0,53,0],[Math.sin(a)*15,53,Math.cos(a)*15],2);
  }
  cyl(k,'glass',5,95,0,55,0);cyl(k,'light',4,.6,0,103,0);
 }else{
  for(const s of [-1,1])for(let f=0;f<27;f++){
   const y=9+f*4,x=s*(13-Math.sin(f/27*Math.PI/2)*4);k.box('glass',10,3.85,16,x,y+1.9,0);k.box('ivory',10.5,.18,16.5,x,y,0);
   for(const z of [-8.2,8.2])for(const dx of [-4,-2,0,2,4])k.box('bronze',.13,4,.16,x+dx,y+2,z);
  }
  k.box('ivory',27,2,18,0,116,0);k.box('glass',26,7,17,0,120,0);k.box('green',26,.25,17,0,123.7,0);
 }
 for(let i=0;i<12;i++){const a=i*Math.PI/6;k.beam('ivory',[Math.sin(a)*17,1,Math.cos(a)*17],[Math.sin(a)*17,9,Math.cos(a)*17],.28);}
 // Human-scale entry portals make the podium legible as occupied architecture.
 for(const x of [-3,0,3]){k.box('bronze',2.7,.18,1.6,x,3.6,17);k.box('dark',2.3,2.8,.12,x,2.05,17.1);k.box('light',.06,2.7,.13,x,2.05,17.18);}
 for(const x of [-11,11]){k.box('ivory',5,.5,2,x,1.5,16);k.box('green',4.6,.35,1.7,x,1.9,16);}
 return k.finish();
}
export function createFutureCity(id:string){
 if(!FUTURE_CITY_IDS.includes(id))throw Error(`Unknown future city asset ${id}`);
 let root;
 if(['future-city-ridge','future-city-cliff','future-city-coastal'].includes(id))root=createTerrainSettlement(id.replace('future-city-','') as 'ridge'|'cliff'|'coastal');
 else if(LIFE_SUPPORT_IDS.includes(id))root=createLifeSupport(id);
 else if(id==='future-city-vertical-farm')root=createVerticalFarm();
 else if(id==='future-city-aquaponics')root=createAquaponicGreenhouse();
 else if(id==='future-city-residential-dome')root=createResidentialDome();
 else if(id==='future-city-smr')root=createSMRCampus();
 else if(id.startsWith('future-housing-'))root=createFutureHousing(id.replace('future-housing-',''));
 else if(id==='future-city-thermal-storage')root=createThermalStorage();
 else if(id==='future-city-greenhouse')root=createGreenhouseModule();
 else if(id==='future-city-residential')root=createResidentialAnnex();
 else if(id==='future-city-residential-block')root=createResidentialModule();
 else if(id==='future-city-hydroponics')root=createCultivationBay();
 else if(id==='future-city-demo')root=createDomeDemonstrator();
 else if(AIRLOCK_IDS.includes(id))root=createCityAirlock(id);
 else if(id==='future-city-dome'){root=createCityDome();root.add(createCityEnvironmentSystems());}
 else if(id==='future-city-services')root=createCityEnvironmentSystems();
 else if(id==='future-city-circulation')root=createUpperCirculation();
 else if(id==='future-city-heat-recovery')root=createHeatRecoverySkid();
 else if(id==='future-city-tunnel')root=createCityTunnel();
 else if(id==='future-city-climate')root=createClimatePavilion();
 else if(id==='future-city-district'){
  root=new THREE.Group();root.name='connected-city-district';
  for(const z of [0,650]){
   const dome=createCityDome();dome.add(createCityEnvironmentSystems(`dome-${z}`));dome.position.z=z;root.add(dome);
   for(const [type,x,dz] of [['future-city-spire',0,0],['future-city-petals',-80,0],['future-city-arc',80,-35]] as const){const tower=createFutureTower(type);tower.position.set(x,0,z+dz);root.add(tower);}
   const base=kit('city-plaza');cyl(base,'stone',245,.3,0,.15,0);const plaza=base.finish();plaza.position.z=z;root.add(plaza);
  }
  const tunnel=createCityTunnel(154);tunnel.position.z=325;root.add(tunnel);
 }else root=createFutureTower(id);
 const clips=[...root.animations];root.traverse(o=>{if(o!==root)clips.push(...o.animations);});root.animations=clips;
 root.userData={...root.userData,modelId:id,units:'metres',visualOnly:true,simulationReady:false,artRevision:1};return root;
}

export function createDomeDemonstrator(){
 const root=new THREE.Group();root.name='aurora-integrated-demonstrator';
 const dome=createCityDome();dome.add(createCityEnvironmentSystems('demo'));root.add(dome);
 const plaza=kit('demo-plaza');cyl(plaza,'stone',247.5,.3,0,.15,0);
 plaza.box('dark',14,.025,485,0,.313,0);plaza.box('dark',485,.025,14,0,.314,0);
 for(const x of [-8,8]){plaza.box('bronze',.13,.025,475,x,.335,0);plaza.box('bronze',475,.025,.13,0,.335,x);}
 for(let r=30;r<220;r+=30){const g=new THREE.TorusGeometry(r,.055,4,160);g.rotateX(Math.PI/2);g.translate(0,.34,0);plaza.geometry('ivory',g);}
 root.add(plaza.finish());
 for(const [type,x,z] of [['future-city-spire',0,0],['future-city-petals',-75,-45],['future-city-arc',75,-45]] as const){const tower=createFutureTower(type);tower.position.set(x,.3,z);root.add(tower);}
 const bay=createAquaponicGreenhouse('demo-aquaponics');bay.position.set(0,.02,410);bay.rotation.y=Math.PI;root.add(bay);
 const housing=createResidentialDome('demo-residential-north');housing.position.set(0,.02,-400);root.add(housing);
 const east=createResidentialDome('demo-residential-east');east.position.set(400,.02,0);east.rotation.y=-Math.PI/2;root.add(east);
 for(const [name,start,end] of [['greenhouse-link',248,326],['residential-link',-301,-248]] as const){const passage=createAnnexConnector(end-start);passage.name=name;passage.position.set(0,.02,(start+end)/2);root.add(passage);}
 const eastLink=createAnnexConnector(53);eastLink.name='east-residential-link';eastLink.position.set(274.5,.02,0);eastLink.rotation.y=Math.PI/2;root.add(eastLink);
 for(const x of [-285,-320])for(const z of [60,95]){const thermal=createThermalStorage();thermal.position.set(x,.02,z);root.add(thermal);}
 const smr=createSMRCampus();smr.position.set(-440,.02,-170);root.add(smr);
 // Separate utility precinct: process halls retain their own identity and animated entrances.
 // Connection to the settlement's hydraulic/electrical simulation remains unimplemented.
 for(const [i,id] of LIFE_SUPPORT_IDS.entries()){
  const facility=createLifeSupport(id);facility.position.set(-310-(i%2)*40,.02,-25-Math.floor(i/2)*50);root.add(facility);
 }
 const serviceAprons=kit('utility-service-aprons');
 for(const z of [0,-50,-100,-150])serviceAprons.box('stone',100,.3,10,-327,.17,z);
 serviceAprons.box('stone',10,.3,160,-272,.17,-75);root.add(serviceAprons.finish());
 for(const [style,x,z] of [['terrace',-100,100],['courtyard',100,90],['balcony',-115,-85],['terrace',115,-100]] as const){const b=createFutureHousing(style);b.position.set(x,.3,z);root.add(b);}
 const pavilion=createClimatePavilion();pavilion.position.set(75,.3,85);root.add(pavilion);
 for(const x of [-110,-40,40,110])for(const z of [45,120]){const planter=createEmptyPlanter(18);planter.position.set(x,.3,z);root.add(planter);}
 const airlocks=[];
 for(const [i,id] of AIRLOCK_IDS.entries()){
  const a=i*Math.PI/2,chamber=namespaceAirlock(createCityAirlock(id),`demo-airlock-${i}`),state=chamber.userData.airlock;
  const r=248-state.length/2;chamber.position.set(Math.sin(a)*r,.02,Math.cos(a)*r);chamber.rotation.y=a;root.add(chamber);airlocks.push(chamber.name);
  // Portal adaptor seals unused width/height around the smaller chamber envelope.
  const w=state.opening*2+1,h=state.height+.5,adapter=kit(`airlock-portal-adapter-${i}`);
  for(const side of [-1,1])adapter.box('ivory',(18-w)/2,h,.3,side*(w/2+(18-w)/4),h/2,0);
  adapter.box('glass',18,15-h,.2,0,h+(15-h)/2,0);
  for(let x=-8;x<=8;x+=2)adapter.box('bronze',.1,15-h,.26,x,h+(15-h)/2,0);
  const face=adapter.finish();face.position.set(Math.sin(a)*248,0,Math.cos(a)*248);face.rotation.y=a;root.add(face);
 }
 root.userData={airlockInstances:airlocks,settlement:{residentialDomes:2,thermalStores:4,housingBuildings:12,population:null,foodSelfSufficient:false},connections:[{from:'portal-0',to:'demo-aquaponics',via:'greenhouse-link',ends:[[0,.02,248],[0,.02,326]]},{from:'portal-2',to:'demo-residential-north',via:'residential-link',ends:[[0,.02,-248],[0,.02,-301]]},{from:'portal-1',to:'demo-residential-east',via:'east-residential-link',ends:[[248,.02,0],[301,.02,0]]}],inspectionViews:{
  overview:{eye:[900,730,1000],target:[0,10,-5]},
  interior:{eye:[105,15,190],target:[-15,35,10]},
  cultivation:{eye:[115,95,535],target:[0,3,410]},
  fish:{eye:[30,16,357],target:[-18,2,359]},
  residential:{eye:[140,95,-235],target:[0,20,-400]},
  housing:{eye:[440,30,48],target:[400,15,25]},
  nuclear:{eye:[-325,85,-65],target:[-440,5,-170]},
  links:{eye:[26,12,267],target:[0,2,265]},
  plant:{eye:[101,15,108],target:[75,4,85]},
  energy:{eye:[-253,23,94],target:[-281,5,60]},
  utilities:{eye:[-258,60,14],target:[-329,2,-48]},
  access:{eye:[44,121,153],target:[29,124,171]},
  gutter:{eye:[48,7,235],target:[39,3,246]},
 },plantsDeferred:true,visualOnly:true,engineered:false};return root;
}
