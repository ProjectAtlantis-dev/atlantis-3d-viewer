import * as THREE from 'three';
import {createArcticSportsHallModel,createArcticTerminalModel,createTerracedInstitutionModel} from './large-public-buildings.ts';
import {createHarbourHotelModel,createSettlementHostelModel,createCourtyardElderCareModel,createRegionalHospitalModel} from './hospitality-care.ts';
import {createNuukCourtModel,createNuukEducationModel,createCivicTownHallModel,createCommunityPoliceModel} from './civic-institutions.ts';
import {createCommunityLibraryModel,createCommunityAssemblyModel} from './community-buildings.ts';
import {createCatalogEnvelope} from './catalog-envelope.ts';
import {architectureKit} from './architecture-kit.ts';
import {INDUSTRIAL_IDS,createIndustrialModel} from './industrial-buildings.ts';
import { createStudentResidenceModel } from './student-residence.ts';
import { createInussukSchoolModel } from './inussuk-school.ts';
import { createNuukChurchModel } from './nuuk-church.ts';
import { createQoornoqChapelModel } from './qoornoq-chapel.ts';
import { createNuukMuseumModel } from './nuuk-museum.ts';
import { createFireStationModel,createSettlementShopModel,createServiceKioskModel,createMarketPavilionModel } from './civic-commerce.ts';
import { createOutbuildingModel,createBusShelterModel,createWaterFillingModel,createTransformerStationModel } from './small-service-buildings.ts';

export type BuildingModelOptions = {
  castShadow?: boolean;
  receiveShadow?: boolean;
};

type Roof = 'flat' | 'gable' | 'shed' | 'hip' | 'arched' | 'sawtooth';
type Volume = {
  x: number; z: number; w: number; d: number; h: number;
  y?: number; levels?: number; roof?: Roof; wall?: string; accent?: string;
  front?: boolean; back?: boolean; sides?: boolean;
};
type Blueprint = {
  name: string;
  palette: [string, string, string];
  volumes: Volume[];
  feature: string;
};

const B: Record<string, Blueprint> = {
  'greenland-outbuilding': { name: 'Detached utility outbuilding', palette: ['#9f3130','#ece3d0','#303940'], feature: 'shed', volumes: [{x:0,z:0,w:7,d:5,h:3.1,roof:'gable',levels:1}] },
  'greenland-water-infrastructure': { name: 'Water infrastructure compound', palette: ['#4e7791','#d8e4e8','#273841'], feature: 'water', volumes: [{x:0,z:0,w:12,d:8,h:4.5,roof:'shed'},{x:-8,z:1,w:4,d:5,h:3,roof:'flat'}] },
  'greenland-bus-shelter': { name: 'Enclosed Arctic bus shelter', palette: ['#d5a929','#282f35','#a6d7e7'], feature: 'bus', volumes: [{x:0,z:0,w:6.6,d:2.6,h:2.6,roof:'shed',levels:1,sides:false}] },
  'greenland-water-filling-station': { name: 'Public water filling station', palette: ['#287c9c','#edf0e8','#27353e'], feature: 'fill', volumes: [{x:0,z:0,w:7,d:5,h:3.4,roof:'flat',levels:1}] },
  'greenland-transformer-station': { name: 'Transformer station', palette: ['#626e60','#d0d3c8','#232a2e'], feature: 'transformer', volumes: [{x:0,z:0,w:8,d:5.5,h:3.6,roof:'shed',levels:1}] },
  'greenland-district-heating-plant': { name: 'District heating plant', palette: ['#8e4a32','#c5c6b9','#2e3438'], feature: 'heating', volumes: [{x:0,z:0,w:20,d:12,h:7,roof:'gable',levels:2},{x:12,z:1,w:6,d:8,h:4,roof:'flat'}] },
  'greenland-power-plant': { name: 'Settlement power plant', palette: ['#485a65','#c7d0d1','#e4a72d'], feature: 'power', volumes: [{x:0,z:0,w:28,d:16,h:9,roof:'sawtooth',levels:2},{x:-17,z:2,w:7,d:10,h:5,roof:'flat'}] },
  'greenland-waterworks': { name: 'Water treatment works', palette: ['#477895','#d6e0df','#334047'], feature: 'waterworks', volumes: [{x:0,z:0,w:18,d:11,h:6,roof:'flat',levels:2},{x:12,z:2,w:6,d:7,h:4,roof:'shed'}] },
  'greenland-waste-incinerator': { name: 'Waste incineration plant', palette: ['#515b58','#bbc0b6','#9e4f32'], feature: 'incinerator', volumes: [{x:0,z:0,w:28,d:18,h:11,roof:'sawtooth',levels:2},{x:18,z:2,w:8,d:12,h:6,roof:'flat'}] },
  'greenland-fish-processing': { name: 'Fish processing plant', palette: ['#e9ece6','#2f6f92','#29343b'], feature: 'fish', volumes: [{x:0,z:0,w:35,d:15,h:7,roof:'gable',levels:2},{x:22,z:1,w:8,d:11,h:5,roof:'flat'}] },
  'greenland-school': { name: 'Greenlandic school campus', palette: ['#b84b38','#e7d9be','#30373b'], feature: 'school', volumes: [{x:-8,z:0,w:28,d:11,h:7,roof:'shed',levels:2},{x:11,z:-4,w:10,d:18,h:9,roof:'gable',levels:2},{x:9,z:9,w:14,d:8,h:4.5,roof:'flat'}] },
  'greenland-education-institution': { name: 'Education institution', palette: ['#b3b7ad','#bf7139','#2b3338'], feature: 'education', volumes: [{x:-9,z:0,w:24,d:12,h:10,roof:'flat',levels:3},{x:10,z:2,w:14,d:18,h:7,roof:'shed',levels:2},{x:0,z:11,w:18,d:7,h:4,roof:'flat'}] },
  'greenland-student-housing': { name: 'Stepped student residence', palette: ['#d17a35','#d8d0bd','#31393e'], feature: 'housing', volumes: [{x:-12,z:0,w:12,d:14,h:12,roof:'shed',levels:4},{x:1,z:1,w:12,d:14,h:9,roof:'shed',levels:3},{x:14,z:2,w:12,d:14,h:6,roof:'shed',levels:2}] },
  'greenland-hospital': { name: 'Regional hospital', palette: ['#e2e6df','#477f91','#364048'], feature: 'hospital', volumes: [{x:0,z:0,w:34,d:17,h:12,roof:'flat',levels:4},{x:-21,z:3,w:10,d:13,h:6,roof:'flat',levels:2},{x:18,z:-7,w:16,d:7,h:4,roof:'flat'}] },
  'greenland-elder-care': { name: 'Courtyard elder-care home', palette: ['#d2b684','#8f4336','#353b3d'], feature: 'elder', volumes: [{x:0,z:-10,w:30,d:8,h:6,roof:'gable',levels:2},{x:-11,z:0,w:8,d:20,h:6,roof:'gable',levels:2},{x:11,z:0,w:8,d:20,h:6,roof:'gable',levels:2}] },
  'greenland-church': { name: 'Greenlandic parish church', palette: ['#bf3f35','#f2eee0','#283137'], feature: 'church', volumes: [{x:0,z:0,w:11,d:23,h:7,roof:'gable',levels:1},{x:0,z:-14,w:6,d:6,h:12,roof:'hip',levels:2}] },
  'greenland-chapel': { name: 'Settlement chapel', palette: ['#f1eee0','#48708a','#30383c'], feature: 'chapel', volumes: [{x:0,z:0,w:8,d:14,h:5,roof:'gable',levels:1},{x:0,z:-9,w:3.5,d:3.5,h:8,roof:'hip',levels:1}] },
  'greenland-shop': { name: 'Neighbourhood shop', palette: ['#326b85','#ddd6c4','#30363a'], feature: 'shop', volumes: [{x:0,z:0,w:16,d:10,h:5.5,roof:'flat',levels:1},{x:-10,z:1,w:4,d:7,h:3.7,roof:'shed'}] },
  'greenland-kiosk': { name: 'Freestanding kiosk', palette: ['#d5a82d','#b54b3e','#2b3135'], feature: 'kiosk', volumes: [{x:0,z:0,w:5.5,d:4.2,h:3,roof:'hip',levels:1}] },
  'greenland-open-market': { name: 'Covered fish and produce market', palette: ['#386f87','#e5e0d0','#30383e'], feature: 'market', volumes: [{x:0,z:0,w:18,d:9,h:4.5,roof:'arched',levels:1,front:false,back:false}] },
  'greenland-hotel': { name: 'Waterfront hotel', palette: ['#d7d4c8','#9e4938','#30373c'], feature: 'hotel', volumes: [{x:0,z:0,w:30,d:14,h:15,roof:'flat',levels:5},{x:19,z:3,w:8,d:10,h:8,roof:'shed',levels:2}] },
  'greenland-hostel': { name: 'Compact hostel', palette: ['#477b91','#e4dac5','#30363a'], feature: 'hostel', volumes: [{x:0,z:0,w:18,d:11,h:9,roof:'gable',levels:3},{x:11,z:2,w:5,d:7,h:4,roof:'shed'}] },
  'greenland-sports-hall': { name: 'Sports hall', palette: ['#405f72','#d7d6c8','#c38f2f'], feature: 'sports', volumes: [{x:0,z:0,w:30,d:42,h:11,roof:'arched',levels:1},{x:-19,z:-10,w:8,d:18,h:6,roof:'flat',levels:2}] },
  'greenland-assembly-hall': { name: 'Community assembly hall', palette: ['#9e4237','#ded4be','#30383c'], feature: 'assembly', volumes: [{x:0,z:0,w:18,d:22,h:6.5,roof:'gable',levels:1},{x:12,z:5,w:6,d:10,h:4,roof:'shed'}] },
  'greenland-museum': { name: 'Cultural history museum', palette: ['#3f5660','#b84535','#d6ccb7'], feature: 'museum', volumes: [{x:-7,z:0,w:16,d:13,h:6,roof:'shed',levels:1},{x:9,z:2,w:14,d:18,h:9,roof:'shed',levels:2},{x:0,z:-10,w:9,d:6,h:4,roof:'flat'}] },
  'greenland-library': { name: 'Public library', palette: ['#d2a53a','#ddd8c9','#354047'], feature: 'library', volumes: [{x:0,z:0,w:23,d:14,h:7,roof:'shed',levels:2},{x:13,z:3,w:5,d:8,h:4,roof:'flat'}] },
  'greenland-town-hall': { name: 'Municipal town hall', palette: ['#e2e0d4','#3f7187','#30373c'], feature: 'townhall', volumes: [{x:0,z:0,w:28,d:16,h:10,roof:'flat',levels:3},{x:0,z:-11,w:10,d:6,h:6,roof:'shed'}] },
  'greenland-police-station': { name: 'Police station', palette: ['#355e76','#d9dcd4','#2d3439'], feature: 'police', volumes: [{x:0,z:0,w:19,d:12,h:7,roof:'flat',levels:2},{x:12,z:2,w:6,d:8,h:4,roof:'shed'}] },
  'greenland-fire-station': { name: 'Fire and rescue station', palette: ['#a93630','#d9d8cc','#30373b'], feature: 'fire', volumes: [{x:0,z:0,w:25,d:15,h:7,roof:'shed',levels:2},{x:-16,z:2,w:6,d:10,h:9,roof:'flat',levels:2}] },
  'greenland-district-court': { name: 'District court', palette: ['#5a6870','#d7d1c1','#2e3539'], feature: 'court', volumes: [{x:0,z:0,w:22,d:15,h:8,roof:'flat',levels:2},{x:0,z:-10,w:10,d:6,h:5,roof:'shed'}] },
  'greenland-correctional-facility': { name: 'Open correctional facility', palette: ['#565f5d','#c7c9bf','#8f4737'], feature: 'correction', volumes: [{x:0,z:0,w:27,d:13,h:8,roof:'flat',levels:2},{x:-17,z:7,w:7,d:19,h:6,roof:'gable',levels:2},{x:17,z:7,w:7,d:19,h:6,roof:'gable',levels:2}] },
  'greenland-terminal': { name: 'Passenger terminal', palette: ['#d9dedb','#316983','#2d3438'], feature: 'terminal', volumes: [{x:0,z:0,w:36,d:17,h:8,roof:'arched',levels:2},{x:23,z:3,w:9,d:11,h:5,roof:'flat'}] },
  'greenland-small-simple': { name: 'Small simple footprint family', palette: ['#b64a3b','#e4dcc9','#30383c'], feature: 'small', volumes: [{x:0,z:0,w:9,d:7,h:4.4,roof:'gable',levels:1}] },
  'greenland-medium-simple': { name: 'Medium simple footprint family', palette: ['#407895','#ddd6c3','#30383c'], feature: 'medium', volumes: [{x:0,z:0,w:16,d:10,h:7,roof:'gable',levels:2}] },
  'greenland-large-complex': { name: 'Large complex footprint family', palette: ['#d0a038','#d9d4c5','#323a3f'], feature: 'largecomplex', volumes: [{x:-7,z:0,w:20,d:13,h:8,roof:'shed',levels:2},{x:10,z:5,w:14,d:22,h:6,roof:'gable',levels:2},{x:-14,z:10,w:7,d:8,h:4,roof:'flat'}] },
  'greenland-long-block': { name: 'Long residential block family', palette: ['#b44236','#d8d3c4','#30383d'], feature: 'longblock', volumes: [{x:0,z:0,w:42,d:10,h:10,roof:'gable',levels:3}] },
  'greenland-complex-footprint': { name: 'Irregular footprint family', palette: ['#3f758d','#d5cdbb','#31383c'], feature: 'complex', volumes: [{x:-9,z:0,w:20,d:11,h:7,roof:'shed',levels:2},{x:8,z:6,w:14,d:20,h:9,roof:'flat',levels:3},{x:14,z:-7,w:8,d:7,h:4,roof:'hip'}] },
  'greenland-large-block': { name: 'Large urban block family', palette: ['#ded9ca','#a8493a','#31383d'], feature: 'largeblock', volumes: [{x:0,z:0,w:36,d:17,h:13,roof:'flat',levels:4},{x:-21,z:4,w:7,d:10,h:7,roof:'shed'}] },
};

function material(name: string, color: string, roughness = 0.72, metalness = 0.03) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.name = name;
  m.userData.authoredColor = color;
  return m;
}

function addMesh(group: THREE.Group, geometry: THREE.BufferGeometry, mat: THREE.Material, name: string, p: [number,number,number], r: [number,number,number] = [0,0,0]) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = name;
  mesh.position.set(...p);
  mesh.rotation.set(...r);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function box(group: THREE.Group, mat: THREE.Material, name: string, w: number, h: number, d: number, x: number, y: number, z: number, r: [number,number,number] = [0,0,0]) {
  return addMesh(group, new THREE.BoxGeometry(w,h,d), mat, name, [x,y,z], r);
}

function cylinder(group: THREE.Group, mat: THREE.Material, name: string, radius: number, height: number, x: number, y: number, z: number, radial = 20) {
  return addMesh(group, new THREE.CylinderGeometry(radius,radius,height,radial), mat, name, [x,y,z]);
}

function cone(group: THREE.Group, mat: THREE.Material, name: string, radius: number, height: number, x: number, y: number, z: number, radial = 16) {
  return addMesh(group, new THREE.ConeGeometry(radius,height,radial), mat, name, [x,y,z]);
}

function addGable(group: THREE.Group, v: Volume, roof: THREE.Material) {
  const rise = Math.max(1.2, Math.min(v.w * 0.24, 3.6));
  const slope = Math.hypot(v.w / 2 + 0.45, rise);
  const angle = Math.atan2(rise, v.w / 2 + 0.45);
  box(group, roof, 'Roof_Gable_Left', slope, .16, v.d + .8, v.x - (v.w/2+.45)/2, (v.y||0)+v.h+rise/2+.12, v.z, [0,0,angle]);
  box(group, roof, 'Roof_Gable_Right', slope, .16, v.d + .8, v.x + (v.w/2+.45)/2, (v.y||0)+v.h+rise/2+.12, v.z, [0,0,-angle]);
}

function profileSolid(group: THREE.Group, mat: THREE.Material, name: string, points: number[][], depth: number, x: number, y: number, z: number) {
  const shape = new THREE.Shape();
  points.forEach(([px,py],i)=>i===0?shape.moveTo(px,py):shape.lineTo(px,py));
  shape.closePath();
  return addMesh(group,new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1}),mat,name,[x,y,z-depth/2]);
}

function addRoof(group: THREE.Group, v: Volume, mats: any) {
  const y = (v.y||0)+v.h;
  if (v.roof === 'gable') return addGable(group,v,mats.roof);
  if (v.roof === 'hip') {
    const g = new THREE.ConeGeometry(Math.max(v.w,v.d)*.72, Math.min(v.w,v.d)*.28, 4);
    const m = addMesh(group,g,mats.roof,'Roof_Hipped',[v.x,y+Math.min(v.w,v.d)*.14,v.z]);
    m.scale.set(v.w/Math.max(v.w,v.d),1,v.d/Math.max(v.w,v.d));
    m.rotation.y=Math.PI/4;
    return;
  }
  if (v.roof === 'arched') {
    const shape = new THREE.Shape();
    const rise = Math.min(v.w*.22,4), segments=32;
    shape.moveTo(-v.w/2,0);
    for(let i=0;i<=segments;i++){ const a=Math.PI-(i/segments)*Math.PI; shape.lineTo(Math.cos(a)*v.w/2, Math.sin(a)*rise); }
    for(let i=segments;i>=0;i--){ const a=Math.PI-(i/segments)*Math.PI; shape.lineTo(Math.cos(a)*(v.w/2-.16), Math.sin(a)*(rise-.16)); }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape,{depth:v.d+.7,bevelEnabled:false,steps:1});
    const roof = addMesh(group,geo,mats.roof,'Roof_Arched',[v.x,y,v.z-(v.d+.7)/2]);
    roof.rotation.y=0;
    if(!(v.front===false && v.back===false)){
      const points=[[-v.w/2,0],[v.w/2,0]];
      for(let i=0;i<=segments;i++){const a=i/segments*Math.PI; points.push([Math.cos(a)*v.w/2,Math.sin(a)*rise]);}
      for(const z of [v.z-v.d/2,v.z+v.d/2]) profileSolid(group,mats.secondary,'Barrel_Roof_End',points,.12,v.x,y,z);
    }
    return;
  }
  if (v.roof === 'sawtooth') {
    const bays = Math.max(2,Math.round(v.w/7));
    for(let i=0;i<bays;i++){
      const bw=v.w/bays;
      box(group,mats.roof,'Roof_Sawtooth',bw*1.08,.2,v.d+.6,v.x-v.w/2+bw*(i+.5),y+1.0,v.z,[0,0,-.24]);
      box(group,mats.glass,'Roof_Clerestory',.16,1.8,v.d-.3,v.x-v.w/2+bw*(i+1),y+.85,v.z);
    }
    return;
  }
  const angle = v.roof === 'shed' ? -.09 : 0;
  const rise = v.roof === 'shed' ? Math.tan(.09)*(v.w+.7) : 0;
  box(group,mats.roof,v.roof==='shed'?'Roof_MonoPitch':'Roof_Flat',(v.w+.7)/Math.cos(angle),.18,v.d+.7,v.x,y+.15+rise/2,v.z,[0,0,angle]);
  if(v.roof==='shed') profileSolid(group,mats.secondary,'MonoPitch_Closure',[[-v.w/2,0],[v.w/2,0],[-v.w/2,rise]],v.d,v.x,y,v.z);
  if(v.roof==='flat'){
    box(group,mats.trim,'Parapet_Front',v.w+.75,.42,.16,v.x,y+.35,v.z-v.d/2-.28);
    box(group,mats.trim,'Parapet_Back',v.w+.75,.42,.16,v.x,y+.35,v.z+v.d/2+.28);
  }
}

function addWindows(group: THREE.Group, v: Volume, mats: any) {
  const levels=Math.max(1,v.levels||1), base=v.y||0;
  const cols=Math.max(1,Math.floor(v.w/3.2));
  const ww=Math.min(1.65,v.w/(cols*1.55)), wh=Math.min(1.55,v.h/(levels*1.75));
  for(let level=0;level<levels;level++){
    const y=base+(level+.53)*v.h/levels;
    for(let i=0;i<cols;i++){
      const x=v.x-v.w/2+(i+.5)*v.w/cols;
      if(v.front!==false){
        box(group,mats.trim,'Window_Frame',ww+.16,wh+.16,.10,x,y,v.z-v.d/2-.07);
        box(group,mats.glass,'Window_Glass',ww,wh,.08,x,y,v.z-v.d/2-.13);
        box(group,mats.trim,'Window_Mullion',.055,wh,.12,x,y,v.z-v.d/2-.19);
        box(group,mats.secondary,'Window_Sill',ww+.26,.095,.28,x,y-wh/2-.075,v.z-v.d/2-.16);
        box(group,mats.trim,'Window_Transom',ww,.055,.12,x,y+wh*.15,v.z-v.d/2-.19);
      }
      if(v.back!==false){ box(group,mats.trim,'Rear_Window_Frame',ww+.18,wh+.18,.10,x,y,v.z+v.d/2+.07); box(group,mats.glass,'Rear_Window',ww,wh,.08,x,y,v.z+v.d/2+.13); }
    }
    if(v.sides!==false && v.d>7){
      const sideCols=Math.max(1,Math.floor(v.d/4));
      for(let i=0;i<sideCols;i++){
        const z=v.z-v.d/2+(i+.5)*v.d/sideCols;
        for(const sign of [-1,1]){
          box(group,mats.trim,'Side_Window_Frame',.12,wh+.18,ww+.18,v.x+sign*(v.w/2+.06),y,z);
          box(group,mats.glass,'Side_Window',.08,wh,ww,v.x+sign*(v.w/2+.15),y,z);
          box(group,mats.secondary,'Side_Window_Sill',.28,.095,ww+.26,v.x+sign*(v.w/2+.16),y-wh/2-.075,z);
          box(group,mats.trim,'Side_Window_Mullion',.12,wh,.055,v.x+sign*(v.w/2+.20),y,z);
        }
      }
    }
  }
}

function addVolume(group: THREE.Group, v: Volume, mats: any, index: number, peers:Volume[],storefront=false,balconyDoors=false) {
  const base=v.y||0, wall=index%2?mats.secondary:mats.primary;
  box(group,mats.foundation,'Raised_Foundation',v.w+.35,.5,v.d+.35,v.x,base+.25,v.z);
  const open = v.front===false && v.back===false;
  if(open){
    for(const x of [v.x-v.w/2+.15,v.x+v.w/2-.15]) for(const z of [v.z-v.d/2+.15,v.z+v.d/2-.15]) box(group,mats.trim,'Market_Structural_Post',.22,v.h,.22,x,base+.5+v.h/2,z);
  } else group.add(createCatalogEnvelope(v,`#${wall.color.getHexString()}`,index,peers,storefront,balconyDoors));
  if(v.roof==='gable'){
    const rise=Math.max(1.2,Math.min(v.w*.24,3.6));
    profileSolid(group,wall,'Gable_Wall_Closure',[[-v.w/2,0],[v.w/2,0],[0,rise]],v.d,v.x,base+.5+v.h,v.z);
  }
  addRoof(group,{...v,h:v.h+.5},mats);
  addRoofHardware(group,v,mats);
  if(!open) for(const x of [v.x-v.w/2,v.x+v.w/2]) for(const z of [v.z-v.d/2,v.z+v.d/2]) box(group,mats.secondary,'Corner_Flashing',.12,v.h,.12,x,base+.5+v.h/2,z);
}

function addRoofHardware(group: THREE.Group,v: Volume,m:any){
  const base=(v.y||0)+.5, top=base+v.h;
  if(v.roof==='gable'){
    const rise=Math.max(1.2,Math.min(v.w*.24,3.6)), half=v.w/2+.45;
    const slope=Math.hypot(half,rise), angle=Math.atan2(rise,half);
    box(group,m.metal,'Ridge_Cap',.22,.12,v.d+.85,v.x,top+rise+.19,v.z);
    const n=Math.ceil(v.d/.85);
    for(let i=0;i<=n;i++) for(const sign of [-1,1]) box(group,m.roof,'Standing_Seam',slope,.06,.035,v.x+sign*half/2,top+rise/2+.23,v.z-v.d/2+i*v.d/n,[0,0,-sign*angle]);
    for(const sign of [-1,1]){
      box(group,m.metal,'Eaves_Gutter',.16,.16,v.d+.6,v.x+sign*half,top+.03,v.z);
      cylinder(group,m.metal,'Downpipe',.06,v.h,v.x+sign*(v.w/2+.15),base+v.h/2,v.z+v.d/2+.12,10);
    }
  }else if(v.roof==='shed'){
    const rise=Math.tan(.09)*(v.w+.7), n=Math.ceil(v.d/.85);
    for(let i=0;i<=n;i++) box(group,m.roof,'Standing_Seam',(v.w+.7)/Math.cos(.09),.055,.035,v.x,top+.27+rise/2,v.z-v.d/2+i*v.d/n,[0,0,-.09]);
    box(group,m.metal,'Eaves_Gutter',.16,.16,v.d+.6,v.x+v.w/2+.35,top,v.z);
    cylinder(group,m.metal,'Downpipe',.06,v.h,v.x+v.w/2+.15,base+v.h/2,v.z+v.d/2+.12,10);
  }else if(v.roof==='flat'){
    for(const sign of [-1,1]) box(group,m.trim,'Parapet_Side',.16,.42,v.d+.6,v.x+sign*(v.w/2+.28),top+.35,v.z);
    if(v.w>12){
      box(group,m.metal,'Roof_Air_Handler',2.1,.8,1.5,v.x,top+.72,v.z+1);
      for(const x of [-.52,.52]) cylinder(group,m.trim,'Vent_Fan',.35,.12,v.x+x,top+1.18,v.z+1,20);
    }
  }
}

function addSign(group: THREE.Group, mats: any, textKey: string, x: number, y: number, z: number, width=4) {
  const plaque=box(group,mats.sign,'Building_Sign',width,1,.16,x,y,z);
  plaque.userData.label=textKey;
  box(group,mats.trim,'Sign_Rule',width*.82,.07,.04,x,y,z-.11);
}

function addCanopy(group: THREE.Group, mats: any, x: number, z: number, w: number, d: number, y=3.1) {
  box(group,mats.roof,'Entrance_Canopy',w,.18,d,x,y,z);
  for(const px of [x-w/2+.2,x+w/2-.2]) box(group,mats.trim,'Canopy_Post',.14,y,.14,px,y/2,z-d/2+.15);
}

function addBalconies(group: THREE.Group,mats:any,w:number,levels:number,z:number,floorHeight=3){
  const k=architectureKit('Balcony_Assemblies',{deck:[`#${mats.deck.color.getHexString()}`,.85,0],rail:[`#${mats.trim.color.getHexString()}`,.65,.2]});
  for(let l=1;l<levels;l++){
    const y=l*floorHeight+.5;
    k.box('deck',w,.16,1.25,0,y,z);
    for(const yy of [y+.15,y+1.05])k.box('rail',w,.055,.055,0,yy,z-.57);
    const posts=Math.max(4,Math.ceil(w/.16));
    for(let i=0;i<=posts;i++)k.box('rail',.025,.9,.025,-w/2+i*w/posts,y+.6,z-.57);
    for(const x of [-w/2,w/2]){
      k.box('rail',.055,.055,1.25,x,y+1.05,z);
      for(let zz=-.55;zz<.65;zz+=.16)k.box('rail',.025,.9,.025,x,y+.6,z+zz);
    }
  }
  group.add(k.finish());
}

function addFence(group:THREE.Group,mats:any,w:number,d:number,y=1.5){
  for(const z of [-d/2,d/2]){
    box(group,mats.fence,'Fence_Rail',w,.06,.06,0,y,z);
    const n=Math.floor(w/1.6); for(let i=0;i<=n;i++) box(group,mats.fence,'Fence_Post',.07,y*1.35,.07,-w/2+i*w/n,y*.68,z);
  }
  for(const x of [-w/2,w/2]){
    box(group,mats.fence,'Fence_Rail',.06,.06,d,x,y,0);
    const n=Math.floor(d/1.6); for(let i=0;i<=n;i++) box(group,mats.fence,'Fence_Post',.07,y*1.35,.07,x,y*.68,-d/2+i*d/n);
  }
}

function addFeature(group: THREE.Group, id: string, bp: Blueprint, m: any) {
  const front=Math.min(...bp.volumes.map(v=>v.z-v.d/2));
  switch(bp.feature){
    case 'shed': box(group,m.door,'Double_Utility_Door',2.5,2.5,.12,0,1.45,front-.13); cylinder(group,m.metal,'Vent_Cowl',.22,1.4,2.1,4.35,0); break;
    case 'water': cylinder(group,m.primary,'Insulated_Water_Tank',3.2,5,-7,2.75,-2,32); cylinder(group,m.roof,'Tank_Cap',3.3,.22,-7,5.35,-2,32); addFence(group,m,25,17); break;
    case 'bus': box(group,m.glass,'Shelter_Front_Glass',5.7,2,.06,0,1.35,front-.12); box(group,m.door,'Bench',4,.18,.55,0,.72,.45); addSign(group,m,'BUS',-3.8,2.4,-1.2,1.1); break;
    case 'fill': addCanopy(group,m,0,front-1.6,6,3,3.3); for(const x of [-1.1,1.1]){cylinder(group,m.metal,'Water_Fill_Hose',.08,1.3,x,1.5,front-.24,12); cylinder(group,m.accent,'Water_Fill_Bollard',.17,.8,x,.4,front-2.2,12);} break;
    case 'transformer': addFence(group,m,14,11,1.8); for(const x of [-2,2]){cylinder(group,m.metal,'Transformer_Coil',.85,2.2,x,1.35,4.2,20); box(group,m.accent,'Warning_Plaque',.7,.55,.05,x,2,-2.83);} break;
    case 'heating': for(const x of [-5,-2.8]) cylinder(group,m.metal,'Flue_Stack',.48,12,x,7.2,2,24); cylinder(group,m.accent,'District_Heat_Pipe',.42,9,10,.8,7,20).rotation.z=Math.PI/2; break;
    case 'power': for(const x of [-8,0,8]) cylinder(group,m.metal,'Exhaust_Stack',.65,14,x,9,-1,24); for(let i=0;i<4;i++) box(group,m.accent,'Power_Cable_Tray',5,.2,.28,-8+i*5,4.8,8); break;
    case 'waterworks': for(const x of [-8,8]){cylinder(group,m.glass,'Process_Tank',2.7,3,x,1.75,8,32); cylinder(group,m.metal,'Tank_Ring',2.82,.16,x,3.1,8,32);} addFence(group,m,31,20); break;
    case 'incinerator': cylinder(group,m.metal,'Main_Stack',1.35,26,-8,15,3,32); for(let y=5;y<26;y+=3) cylinder(group,m.accent,'Stack_Band',1.43,.18,-8,y+2,3,32); box(group,m.door,'Tipping_Hall_Door',7,5,.2,9,3,front-.15); break;
    case 'fish': for(let i=0;i<5;i++) box(group,m.metal,'Refrigeration_Unit',3,1.5,.8,-12+i*6,5.2,-8); box(group,m.deck,'Loading_Dock',25,1.2,3,3,.6,front-1.5); break;
    case 'school': addCanopy(group,m,-12,front-1.6,8,3.2,3.5); addSign(group,m,'SKOLE',-4,5.3,front-.2,5); for(let i=0;i<3;i++) cylinder(group,m.accent,'Playground_Post',.12,2.2,16+i*2,1.1,8,12); break;
    case 'education': addSign(group,m,'EDUCATION',-5,7.4,front-.2,7); addCanopy(group,m,-8,front-2,10,4,4); break;
    case 'housing': for(const v of bp.volumes){const balconies=new THREE.Group(); balconies.name='Wing_Balconies'; balconies.position.x=v.x; group.add(balconies); addBalconies(balconies,m,v.w-1,v.levels||1,v.z-v.d/2-.7); box(group,m.trim,'External_Stair_Core',2.4,v.h,1.6,v.x,v.h/2+.5,v.z+v.d/2);} break;
    case 'hospital': addSign(group,m,'HOSPITAL',0,8.3,front-.2,7); addCanopy(group,m,8,front-3,12,6,4.2); cylinder(group,m.accent,'Emergency_Helipad_Marker',4,.08,-20,.07,12,48); break;
    case 'elder': addCanopy(group,m,0,front-1.8,8,3.5,3.4); for(const x of [-5,0,5]) cylinder(group,m.accent,'Courtyard_Tree',.18,3,x,1.5,3,10); break;
    case 'church': cylinder(group,m.trim,'Steeple',2.2,5,0,15,-14,4); cone(group,m.roof,'Spire',2.7,5,0,20,-14,16); box(group,m.trim,'Cross_V',.18,2,.18,0,22,-14); box(group,m.trim,'Cross_H',1.2,.18,.18,0,22.4,-14); break;
    case 'chapel': cone(group,m.roof,'Bell_Spire',1.8,3.8,0,10.8,-9,12); box(group,m.trim,'Cross_V',.12,1.4,.12,0,13,-9); box(group,m.trim,'Cross_H',.85,.12,.12,0,13.25,-9); break;
    case 'shop': addCanopy(group,m,1,front-1.2,11,2.4,3.4); addSign(group,m,'SHOP',3,4,front-.2,5); box(group,m.glass,'Display_Window',7,2.2,.1,3,1.7,front-.22); break;
    case 'kiosk': addCanopy(group,m,0,front-1,5,2,3); box(group,m.glass,'Service_Hatch',3,1.4,.1,0,1.8,front-.22); addSign(group,m,'KIOSK',0,3.7,front-.2,3); break;
    case 'market': for(let i=0;i<5;i++){box(group,m.deck,'Market_Counter',3.2,.9,1.1,-7+i*3.5,.65,0); box(group,m.accent,'Market_Awning',3.3,.1,1.4,-7+i*3.5,2.3,-.2,[.12,0,0]);} addSign(group,m,'BRÆTTET',0,4.6,front-.2,6); break;
    case 'hotel': addBalconies(group,m,27,5,front-.7); addCanopy(group,m,0,front-2.3,9,4.5,4); addSign(group,m,'HOTEL',10,10,front-.2,5); break;
    case 'hostel': addBalconies(group,m,15,3,front-.7); addSign(group,m,'HOSTEL',4,5.7,front-.2,4); break;
    case 'sports': addSign(group,m,'SPORT',0,7,front-.2,7); for(const x of [-9,9]) box(group,m.accent,'Goal_Frame',5,.15,.15,x,.1,23); break;
    case 'assembly': addCanopy(group,m,0,front-2,9,4,3.5); addSign(group,m,'COMMUNITY',0,5.4,front-.2,7); break;
    case 'museum': addSign(group,m,'MUSEUM',7,6.8,front-.2,6); box(group,m.glass,'Museum_Glazed_Entry',8,3.8,.12,-5,2.2,front-.25); break;
    case 'library': addSign(group,m,'LIBRARY',4,5.5,front-.2,6); addCanopy(group,m,-7,front-1.5,6,3,3.5); break;
    case 'townhall': addSign(group,m,'TOWN HALL',0,7.4,front-.2,7); addCanopy(group,m,0,front-2.6,11,5,4.4); for(const x of [-4,0,4]) cylinder(group,m.metal,'Flagpole',.06,9,x,4.5,front-4,12); break;
    case 'police': addSign(group,m,'POLICE',3,5.2,front-.2,5); addCanopy(group,m,-4,front-1.5,6,3,3.4); addFence(group,m,30,22); break;
    case 'fire': for(let i=0;i<4;i++){const x=-7.5+i*5; box(group,m.trim,'Apparatus_Bay_Frame',4.3,4.6,.18,x,2.7,front-.18); box(group,m.door,'Apparatus_Bay_Door',4,4.3,.12,x,2.6,front-.3); for(let s=0;s<5;s++)box(group,m.seam,'Bay_Door_Slat',3.7,.05,.04,x,.9+s*.72,front-.38);} addSign(group,m,'FIRE',6,6,front-.2,4); break;
    case 'court': addSign(group,m,'COURT',0,6.2,front-.2,6); addCanopy(group,m,0,front-2.3,10,4.5,4); for(const x of [-4,-2,2,4]) cylinder(group,m.trim,'Entry_Column',.25,4,x,2,front-1.5,18); break;
    case 'correction': addFence(group,m,48,38,3.4); for(const x of [-24,24]) cylinder(group,m.metal,'Security_Light',.12,7,x,3.5,-19,12); break;
    case 'terminal': addCanopy(group,m,0,front-3,18,6,4.5); addSign(group,m,'TERMINAL',0,6.2,front-.3,8); break;
    case 'small': addCanopy(group,m,-2,front-.8,3,1.5,2.9); break;
    case 'medium': addBalconies(group,m,12,2,front-.6,3.5); break;
    case 'largecomplex': addCanopy(group,m,-5,front-1.6,8,3,3.6); addBalconies(group,m,12,2,front-.7); break;
    case 'longblock': addBalconies(group,m,38,3,front-.65,10/3); for(const x of [-14,0,14]) addCanopy(group,m,x,front-1,4,2,3.1); break;
    case 'complex': addCanopy(group,m,-8,front-1.5,7,3,3.5); cylinder(group,m.metal,'Plant_Vent',.55,2,10,10,8,20); break;
    case 'largeblock': addBalconies(group,m,32,4,front-.7,13/4); addCanopy(group,m,0,front-1.8,8,3.5,3.7); break;
  }
  group.userData.feature = bp.feature;
  group.userData.catalogModelId = id;
}

export function hasCatalogBlueprint(modelId: string) { return Boolean(B[modelId]); }

export function createCatalogBuildingModel(modelId: string, options: BuildingModelOptions = {}) {
  if(modelId==='greenland-sports-hall')return createArcticSportsHallModel();
  if(modelId==='greenland-terminal')return createArcticTerminalModel();
  if(modelId==='greenland-correctional-facility')return createTerracedInstitutionModel();
  if(modelId==='greenland-hotel')return createHarbourHotelModel();
  if(modelId==='greenland-hostel')return createSettlementHostelModel();
  if(modelId==='greenland-elder-care')return createCourtyardElderCareModel();
  if(modelId==='greenland-hospital')return createRegionalHospitalModel();
  if(modelId==='greenland-district-court')return createNuukCourtModel();
  if(modelId==='greenland-education-institution')return createNuukEducationModel();
  if(modelId==='greenland-town-hall')return createCivicTownHallModel();
  if(modelId==='greenland-police-station')return createCommunityPoliceModel();
  if(modelId==='greenland-library')return createCommunityLibraryModel();
  if(modelId==='greenland-assembly-hall')return createCommunityAssemblyModel();
  if(INDUSTRIAL_IDS.includes(modelId))return createIndustrialModel(modelId);
  if(modelId==='greenland-outbuilding')return createOutbuildingModel();
  if(modelId==='greenland-bus-shelter')return createBusShelterModel();
  if(modelId==='greenland-water-filling-station')return createWaterFillingModel();
  if(modelId==='greenland-transformer-station')return createTransformerStationModel();
  if(modelId==='greenland-fire-station')return createFireStationModel();
  if(modelId==='greenland-shop')return createSettlementShopModel();
  if(modelId==='greenland-kiosk')return createServiceKioskModel();
  if(modelId==='greenland-open-market')return createMarketPavilionModel();
  if(modelId==='greenland-student-housing') return createStudentResidenceModel();
  if(modelId==='greenland-school') return createInussukSchoolModel();
  if(modelId==='greenland-church') return createNuukChurchModel();
  if(modelId==='greenland-chapel') return createQoornoqChapelModel();
  if(modelId==='greenland-museum') return createNuukMuseumModel();
  const bp=B[modelId];
  if(!bp) throw new Error(`No catalog WIP blueprint for ${modelId}`);
  const group=new THREE.Group();
  group.name=`${modelId}_WIP`;
  const m={
    primary:material('Building_Wall_Primary',bp.palette[0],.72,.08),
    secondary:material('Building_Wall_Secondary',bp.palette[1],.78,.02),
    accent:material('Building_Accent',bp.palette[2],.52,.18),
    trim:material('Building_Trim','#202a31',.42,.28),
    roof:material('Building_Roof','#37434a',.66,.24),
    glass:material('Building_Glass','#203947',.19,.5),
    door:material('Building_Door',bp.palette[2],.55,.15),
    deck:material('Building_Deck','#91816b',.83,.01),
    foundation:material('Building_Foundation','#777e7d',.91,.0),
    seam:material('Building_Facade_Seam','#1f292f',.5,.2),
    sign:material('Building_Sign','#eae5d4',.5,.04),
    metal:material('Building_Equipment_Metal','#89979b',.35,.65),
    fence:material('Building_Security_Metal','#59686e',.42,.7),
  };
  bp.volumes.forEach((v,i)=>addVolume(group,v,m,i,bp.volumes,i===0&&['library','terminal'].includes(bp.feature),i===0&&['medium','longblock','largeblock'].includes(bp.feature)));
  addFeature(group,modelId,bp,m);
  // Blueprints author their primary entrance on -Z; face it toward the shared
  // preview camera (+Z) without changing per-part authoring coordinates.
  group.rotation.y = Math.PI;
  group.traverse((o:any)=>{ if(o.isMesh){o.castShadow=options.castShadow!==false;o.receiveShadow=options.receiveShadow!==false;} });
  group.userData={...group.userData,displayName:bp.name,status:'in-progress',distinctBlueprint:true};
  return group;
}

export const CATALOG_WIP_MODEL_IDS = Object.freeze(Object.keys(B));
