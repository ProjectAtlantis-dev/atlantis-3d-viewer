import * as THREE from 'three';
import {FINNISH_TRACKED_IDS} from '../vehicles/finnish-tracked-catalog.js';
import {SNOWCAT_IDS} from '../vehicles/snowcat-catalog.js';
import {constructionSurfaceFields} from './construction-surface-fields.js';

const FACILITY_SURFACES={
  ...Object.fromEntries(FINNISH_TRACKED_IDS.map(id=>[id,{concrete:[],metal:['paint','edge']}])),
  ...Object.fromEntries(SNOWCAT_IDS.map(id=>[id,{concrete:[],metal:['paint','edge']}])),
  'support-ice-coaster':{concrete:[],metal:['paint','white','edge']},
  'sensor-radar':{concrete:['concrete'],metal:['cladding','metal','trim','door']},
  'concrete-drone-pad':{concrete:['concrete'],metal:['cladding','metal','roof']},
  'concrete-helicopter-pad':{concrete:['concrete'],metal:['metal']},
  'greenland-hospital':{concrete:['concrete'],metal:['cladding','battens','metal','roof']},
  'greenland-childcare':{concrete:['concrete'],metal:['cladding','battens','metal','roof']},
  'greenland-correctional-facility':{concrete:['concrete'],metal:['metal','roof']},
  'greenland-school':{concrete:['School_Concrete'],metal:['School_Frame','School_Roof']},
  'greenland-student-housing':{concrete:['Residence_Concrete'],metal:['Residence_Metal_Silver','Residence_Metal_Light','Residence_Metal_Dark','Residence_Metal_Warm','Residence_Red_Cladding','Residence_Roof','Residence_Yellow_Stairwell']},
  'greenland-shop':{concrete:['concrete'],metal:['metal']},
  'greenland-transformer-station':{concrete:['concrete'],metal:['cladding','metal','roof','sill','door']},
};
for(const type of ['water-infrastructure','waterworks','district-heating-plant','power-plant','waste-incinerator','fish-processing'])
  FACILITY_SURFACES[`greenland-${type}`]={concrete:['concrete'],metal:['cladding','battens','metal','roof','door','goods']};

// Explicit art recipes, not heuristics applied to every unknown dataset material.
const RECIPES={
  'greenland-childcare':{paint:[],wood:['wood'],roof:[],glass:[]},
  'greenland-small-simple':{paint:['cladding','battens','trim','Building_Wall_Primary','Building_Wall_Secondary'],wood:['Building_Deck'],roof:['Building_Roof'],glass:[],horizontal:true},
  'greenland-medium-simple':{paint:['cladding','battens','trim','Building_Wall_Primary','Building_Wall_Secondary'],wood:['Building_Deck','deck'],roof:['Building_Roof'],glass:[],horizontal:true},
  'greenland-large-complex':{paint:['cladding','battens','trim','Building_Wall_Primary','Building_Wall_Secondary'],wood:['Building_Deck','deck'],roof:['Building_Roof'],glass:[],horizontal:true},
  'greenland-long-block':{paint:['cladding','battens','trim','Building_Wall_Primary','Building_Wall_Secondary'],wood:['Building_Deck','deck'],roof:['Building_Roof'],glass:[],horizontal:true},
  'greenland-complex-footprint':{paint:['cladding','battens','trim','Building_Wall_Primary','Building_Wall_Secondary'],wood:['Building_Deck','deck'],roof:['Building_Roof'],glass:[],horizontal:true},
  'greenland-large-block':{paint:['cladding','battens','trim','Building_Wall_Primary','Building_Wall_Secondary'],wood:['Building_Deck','deck'],roof:['Building_Roof'],glass:[],horizontal:true},
  'greenland-sports-hall':{paint:['cladding','battens','trim'],wood:['wood'],roof:[],glass:[]},
  'greenland-terminal':{paint:['cladding','battens'],wood:['wood'],roof:['roof'],glass:[]},
  'greenland-correctional-facility':{paint:[],wood:['cladding','battens'],roof:[],glass:[]},
  'greenland-hotel':{paint:['cladding','battens','trim'],wood:['wood'],roof:['roof'],glass:[]},
  'greenland-hostel':{paint:['cladding','battens','trim'],wood:['wood'],roof:['roof'],glass:[]},
  'greenland-elder-care':{paint:['cladding','battens','trim'],wood:['wood'],roof:['roof'],glass:[]},
  'greenland-hospital':{paint:[],wood:['wood'],roof:[],glass:[]},
  'greenland-district-court':{paint:['trim','goods'],wood:['cladding','battens'],roof:['roof'],glass:[]},
  'greenland-education-institution':{paint:['cladding','battens','trim'],wood:[],roof:[],glass:[]},
  'greenland-town-hall':{paint:['cladding','battens','trim'],wood:['wood'],roof:[],glass:[]},
  'greenland-police-station':{paint:['cladding','battens','trim'],wood:['wood'],roof:['roof'],glass:[]},
  'greenland-library':{paint:['cladding','battens','trim'],wood:['wood'],roof:['roof'],glass:[]},
  'greenland-assembly-hall':{paint:['cladding','battens','trim','door'],wood:['wood'],roof:['roof'],glass:[]},
  'greenland-outbuilding':{paint:['cladding','battens','trim','door'],wood:['wood'],roof:['roof'],glass:[]},
  'greenland-bus-shelter':{paint:[],wood:['wood'],roof:[],glass:[]},
  'greenland-water-filling-station':{paint:['cladding','battens'],wood:['wood'],roof:[],glass:[]},
  'greenland-shop':{paint:['cladding','battens','trim','door'],wood:['wood'],roof:['roof'],glass:[]},
  'greenland-kiosk':{paint:['cladding','battens','trim'],wood:['wood'],roof:[],glass:[]},
  'greenland-open-market':{paint:['cladding'],wood:['wood'],roof:['roof'],glass:[]},
  'greenland-museum':{paint:['cladding','battens','trim','door'],wood:['wood'],roof:['roof'],glass:['glass']},
  'greenland-church':{paint:['siding','sidingLight','sidingDark','trim'],wood:[],roof:[],glass:['glass'],horizontal:true},
  'greenland-chapel':{paint:['white','blue','timber','timberLight'],wood:[],roof:['roof'],glass:[]},
  'greenland-school':{paint:[],wood:['School_Timber','School_Timber_Light','School_Timber_Dark','School_Deck'],roof:[],glass:[],horizontal:true},
};

/** Face-projected metric UVs keep texture scale consistent on merged architectural parts. */
export function surfaceUVs(geometry,meters=2,horizontal=false){
  const p=geometry.attributes.position,n=geometry.attributes.normal;
  const uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){
    const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
    let u,v;
    if(ny>nx&&ny>nz){u=p.getX(i);v=p.getZ(i);}
    else {u=nx>nz?p.getZ(i):p.getX(i);v=p.getY(i);if(horizontal)[u,v]=[v,u];}
    uv[i*2]=u/meters;uv[i*2+1]=v/meters;
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
}

const loader=new THREE.TextureLoader();
export function roofSurfaceUVs(geometry,meters=3.2,worldMatrix=null){
  const p=geometry.attributes.position,n=geometry.attributes.normal,uv=new Float32Array(p.count*2);
  const point=new THREE.Vector3(),normal=new THREE.Vector3();
  const normalMatrix=worldMatrix?new THREE.Matrix3().getNormalMatrix(worldMatrix):null;
  for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i);normal.fromBufferAttribute(n,i);
    if(worldMatrix){point.applyMatrix4(worldMatrix);normal.applyMatrix3(normalMatrix).normalize();}
    const nx=normal.x,ny=normal.y,nz=normal.z;
    const acrossX=Math.abs(nx)>Math.abs(nz);
    const u=acrossX?point.z:point.x;
    const v=acrossX?-ny*point.x+nx*point.y:-ny*point.z+nz*point.y;
    uv[i*2]=u/meters;uv[i*2+1]=v/meters;
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
}
async function texture(url,color=false){
  const t=await loader.loadAsync(url);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;
  t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
  return t;
}

export async function applyArchitecturalSurfaces(root){
  const id=root.userData.catalogModelId??root.userData.modelId,facility=FACILITY_SURFACES[id];
  const recipe=RECIPES[id]||(facility?{paint:[],wood:[],roof:[],glass:[]}:null);
  if(!recipe||root.userData.architecturalSurfaces)return root;
  const concrete=facility?await texture('/building-materials/concrete-v1/albedo.png',true):null;
  const coatedMetal=facility?await texture('/building-materials/coated-metal-v1/albedo.png',true):null;
  const concreteFields=facility?constructionSurfaceFields('concrete'):null;
  const metalFields=facility?constructionSurfaceFields('metal'):null;
  const paint=recipe.paint.length?await texture('/building-materials/painted-timber-v1/albedo.png',true):null;
  const timber=recipe.wood.length?await texture('/building-materials/timber-v2/albedo.png',true):null;
  const roofing=recipe.roof.length?await Promise.all([
    texture('/building-materials/roof-v2/albedo.png',true),texture('/building-materials/roof-v2/normal.png'),texture('/building-materials/roof-v2/roughness.png'),
  ]):null;
  root.updateMatrixWorld(true);
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    // Bronze propulsion components retain their dedicated uncoated finish.
    if(id==='support-ice-coaster'){
      for(let parent=mesh.parent;parent;parent=parent.parent)if(parent.name==='coaster-propulsion')return;
    }
    const mat=mesh.material,name=mesh.name;
    const matches=roles=>roles.includes(name)||roles.includes(mat.name);
    if(facility&&(matches(facility.concrete)||matches(facility.metal))){
      const stone=matches(facility.concrete),fields=stone?concreteFields:metalFields;
      surfaceUVs(mesh.geometry,stone?2:2.5);
      mat.map=stone?concrete:coatedMetal;mat.normalMap=fields.normal;mat.normalScale.set(1,1);
      mat.roughnessMap=fields.roughness;mat.roughness=1;mat.metalness=stone?0:.16;
      // Modest splash-zone darkening stays in mesh vertex colors and survives GLB export.
      const p=mesh.geometry.attributes.position,colors=new Float32Array(p.count*3);
      for(let i=0;i<p.count;i++){
        const shade=1-(stone?.14:.07)*Math.exp(-Math.max(0,p.getY(i))/.5);
        colors.set([shade,shade,shade],i*3);
      }
      mesh.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));mat.vertexColors=true;
    }
    if(matches(recipe.paint)||matches(recipe.wood)){
      const wood=matches(recipe.wood);
      surfaceUVs(mesh.geometry,wood?2.6:1.3,wood?!recipe.horizontal:!!recipe.horizontal);
      mat.map=wood?timber:paint;
      mat.bumpMap=mat.map;mat.bumpScale=wood?.025:.012;
      mat.roughness=wood?.88:.76;mat.metalness=0;
      // Larger-scale weather variation is tied to world height, independent of UV seams.
      const p=mesh.geometry.attributes.position,colors=new Float32Array(p.count*3);
      for(let i=0;i<p.count;i++){
        const y=p.getY(i),u=p.getX(i)+p.getZ(i);
        const splash=Math.exp(-Math.max(0,y-.5)*1.7)*.25;
        const streak=.025*(1+Math.sin(u*3.3)*Math.sin(u*11.7));
        colors.set([1-splash-streak,1-splash-streak,1-splash-streak],i*3);
      }
      mesh.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));mat.vertexColors=true;
      if(wood)mat.color.set('#d3b997');
    }
    if(matches(recipe.roof)){
      roofSurfaceUVs(mesh.geometry,3.2,mesh.matrixWorld);
      mat.map=roofing[0];mat.normalMap=roofing[1];mat.normalScale.set(.08,.08);
      mat.roughnessMap=roofing[2];mat.roughness=.95;mat.metalness=.02;mat.color.set('#a9adb1');
    }
    if(recipe.glass.includes(name)&&id==='greenland-museum'){
      mat.color.set('#526c76');mat.transparent=true;mat.opacity=.36;
      mat.depthWrite=false;mat.roughness=.14;mat.metalness=.05;
    }
    mat.needsUpdate=true;
  });
  root.userData.architecturalSurfaces='2026-09-16-facilities-v2';
  return root;
}
