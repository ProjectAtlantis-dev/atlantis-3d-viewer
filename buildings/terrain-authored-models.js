/** Authored inventory adapter. Survey placement stays separate from model authorship. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {classifyBuilding, buildingAppearance} from './building-archetypes.js';
import {createCatalogBuildingModel, hasCatalogBlueprint} from './catalog-wip.ts';
import {AUTHORED_MODEL_OVERRIDES} from './authored-model-overrides.ts';

export function footprintPlacement(building) {
  const flat=building.ringXYZ;
  const points=flat ? Array.from({length:flat.length/3},(_,i)=>[flat[i*3],flat[i*3+1]]) : building.ring;
  if(!points||points.length<3)throw new Error(`Building ${building.id} has no footprint`);
  let longest=0,angle=0;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],dx=b[0]-a[0],dy=b[1]-a[1];
    if(dx*dx+dy*dy>longest){longest=dx*dx+dy*dy;angle=Math.atan2(dy,dx);}
  }
  const c=Math.cos(angle),s=Math.sin(angle);
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const p of points){const x=p[0]*c+p[1]*s,y=-p[0]*s+p[1]*c;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  const x=(minX+maxX)/2,y=(minY+maxY)/2;
  return {x:x*c-y*s,y:x*s+y*c,width:maxX-minX,depth:maxY-minY,angle};
}

export function createAuthoredBuildingInventory({onError=console.error}={}) {
  const templates=new Map(),missing=new Set();
  function batchStaticTemplate(source){
    const root=new THREE.Group(),bins=new Map();
    source.updateMatrixWorld(true);
    source.traverseVisible(part=>{
      if(!part.isMesh)return;
      if(part.isSkinnedMesh||part.morphTargetInfluences?.length)throw new Error('Animated building needs a separate animation adapter');
      // Transparent parts keep separate sorting, as do multi-material meshes.
      if(Array.isArray(part.material)||part.material.transparent){
        const copy=part.clone();copy.matrix.copy(part.matrixWorld);copy.matrixAutoUpdate=false;root.add(copy);return;
      }
      const geometry=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
      geometry.applyMatrix4(part.matrixWorld);
      const wall=/wall|clad|facade|siding/i.test(`${part.name} ${part.material.name}`);
      const attributes=Object.keys(geometry.attributes).sort().map(name=>`${name}:${geometry.attributes[name].itemSize}:${geometry.attributes[name].normalized}`).join(',');
      const key=`${part.material.uuid}:${wall}:${attributes}`;
      if(!bins.has(key))bins.set(key,{material:part.material,wall,parts:[]});
      bins.get(key).parts.push(geometry);
    });
    for(const {material,wall,parts} of bins.values()){
      const geometry=mergeGeometries(parts,false);
      parts.forEach(part=>part.dispose());
      if(!geometry)throw new Error(`Cannot batch authored material ${material.name}`);
      const mesh=new THREE.Mesh(geometry,material);mesh.name=wall?'authored-wall':material.name;root.add(mesh);
    }
    return root;
  }
  const loader=new GLTFLoader();
  let ready=null;
  function preload(){
    ready??=loader.loadAsync('/models/buildings/yellow_house.glb').then(gltf=>templates.set('greenland-small-house-yellow',batchStaticTemplate(gltf.scene)));
    return ready;
  }
  function template(id){
    if(templates.has(id))return templates.get(id);
    const factory=AUTHORED_MODEL_OVERRIDES[id];
    if(!factory&&!hasCatalogBlueprint(id)){
      if(!missing.has(id)){missing.add(id);onError(new Error(`No authored model for ${id}; placement unresolved`));}
      return null;
    }
    const root=factory?factory({castShadow:true,receiveShadow:true}):createCatalogBuildingModel(id,{castShadow:true,receiveShadow:true});
    const batched=batchStaticTemplate(root);templates.set(id,batched);return batched;
  }
  function instantiate(building,placement,exaggeration=1){
    const classification=classifyBuilding(building),source=template(classification.modelId);
    if(!source)return null;
    const root=source.clone(true),bounds=new THREE.Box3().setFromObject(root);
    const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
    if(size.x<=0||size.z<=0)throw new Error(`Empty authored building ${classification.modelId}`);
    // Uniform plan scale preserves doors, balconies and proportions. Never stretch
    // a rectangular model vertex-by-vertex onto an unrelated surveyed polygon.
    const scale=Math.min(placement.width/size.x,placement.depth/size.z);
    const appearance=buildingAppearance(building);
    root.traverse(object=>{
      if(!object.isMesh)return;
      object.userData.buildingId=building.id;
      const wasArray=Array.isArray(object.material);
      const materials=wasArray?object.material:[object.material];
      object.material=materials.map(material=>{
        const copy=material.clone();
        if(copy.color&&/wall|clad|facade|siding/i.test(`${object.name} ${material.name}`)){
          copy.color.lerp(new THREE.Color(...appearance.wallColor),.22);
        }
        return copy;
      });
      if(!wasArray)object.material=object.material[0];
    });
    root.position.set(-center.x,-bounds.min.y,-center.z);
    const orient=new THREE.Group();orient.add(root);orient.rotation.x=Math.PI/2;orient.scale.setScalar(scale);
    const placed=new THREE.Group();placed.add(orient);placed.rotation.z=placement.angle;
    placed.position.set(placement.x,placement.y,building.groundZ*exaggeration);placed.scale.z=exaggeration;
    placed.userData={buildingId:building.id,modelId:classification.modelId,provenance:classification.provenance,representation:'authored-type-model',sharedBuildingGeometry:true};
    return placed;
  }
  function buildSettlement(buildings,exaggeration=1){
    const root=new THREE.Group();root.name='Authored settlement inventory';
    const batches=new Map(),unresolved=[],modelCounts={};
    for(const building of buildings){
      const classification=classifyBuilding(building),source=template(classification.modelId);
      if(!source){unresolved.push({id:building.id,modelId:classification.modelId});continue;}
      const placement=footprintPlacement(building);
      // Spatial batches keep frustum culling local rather than treating the
      // entire settlement as one visible object. Geometry/materials are shared.
      const key=`${classification.modelId}:${Math.floor(placement.x/400)}:${Math.floor(placement.y/400)}`;
      if(!batches.has(key))batches.set(key,{source,modelId:classification.modelId,instances:[]});
      batches.get(key).instances.push({building,placement,classification});
      modelCounts[classification.modelId]=(modelCounts[classification.modelId]??0)+1;
    }
    const matrix=new THREE.Matrix4(),transform=new THREE.Object3D();
    for(const {source,modelId,instances} of batches.values()){
      source.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(source),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
      if(size.x<=0||size.z<=0)throw new Error(`Empty authored building ${modelId}`);
      const normalize=new THREE.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z);
      const upright=new THREE.Matrix4().makeRotationX(Math.PI/2);
      const placements=instances.map(({building,placement})=>{
        const scale=Math.min(placement.width/size.x,placement.depth/size.z);
        transform.position.set(placement.x,placement.y,building.groundZ*exaggeration);
        transform.rotation.set(0,0,placement.angle);transform.scale.set(scale,scale,scale*exaggeration);transform.updateMatrix();
        return transform.matrix.clone().multiply(upright).multiply(normalize);
      });
      source.traverse(part=>{
        if(!part.isMesh||!part.visible)return;
        if(part.isSkinnedMesh)throw new Error(`Skinned building requires an animation adapter: ${modelId}`);
        const mesh=new THREE.InstancedMesh(part.geometry,part.material,instances.length);
        mesh.name=`${modelId}/${part.name}`;mesh.receiveShadow=true;
        mesh.userData={representation:'authored-type-model',modelId,
          buildingIds:instances.map(({building})=>building.id),
          groundAnchors:instances.map(({building,placement})=>({id:building.id,x:placement.x,y:placement.y,z:building.groundZ*exaggeration})),
          provenance:instances.map(({classification})=>classification.provenance)};
        const materials=Array.isArray(part.material)?part.material:[part.material];
        const tintWall=/wall|clad|facade|siding/i.test(`${part.name} ${materials.map(m=>m.name).join(' ')}`);
        for(let i=0;i<instances.length;i++){
          mesh.setMatrixAt(i,matrix.multiplyMatrices(placements[i],part.matrixWorld));
          if(tintWall){const color=new THREE.Color(1,1,1).lerp(new THREE.Color(...buildingAppearance(instances[i].building).wallColor),.22);mesh.setColorAt(i,color);}
        }
        mesh.instanceMatrix.needsUpdate=true;
        mesh.computeBoundingBox();mesh.computeBoundingSphere();root.add(mesh);
      });
    }
    root.userData.buildingPresentation={detailed:buildings.length-unresolved.length,surveyed:0,unresolved,modelCounts,batches:batches.size,drawMeshes:root.children.length};
    return root;
  }
  function disposeSettlement(root){
    // Instanced buffers belong to the placement; templates own geometry/materials.
    root.traverse(object=>{if(object.isInstancedMesh)object.dispose();});
  }
  return {preload,instantiate,buildSettlement,disposeSettlement};
}
