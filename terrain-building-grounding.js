/** Presentation-only LOD offset; saved surveyed footprint and DEM datum stay intact. */
export function createBuildingGrounding(){
 let previous=[];const offsets=new WeakMap();
 return function ground(root,terrainRoot){
  if(!root)return 0;
  const tiles=terrainRoot.children.filter(m=>m.userData.tileId&&m.geometry?.attributes.position&&m.userData.resolution)
   .sort((a,b)=>Number(b.userData.tileId.split('-')[0])-Number(a.userData.tileId.split('-')[0]));
  const signature=[root,root.position.x,root.position.y,...tiles.flatMap(m=>[m,m.geometry.attributes.position.version,m.userData.terrainClipSignature,m.position.x,m.position.y])];
  if(signature.length===previous.length&&signature.every((v,i)=>v===previous[i]))return 0;
  const entries=tiles.map(mesh=>{const n=mesh.userData.resolution,mask=new Set(),idx=mesh.geometry.index.array,count=mesh.userData.terrainActiveSurfaceIndexCount??(n-1)**2*6;
   for(let i=0;i<count;i+=6){const v=idx[i];mask.add(Math.floor(v/n)*(n-1)+v%n);}return {mesh,n,mask};});
  function sample(x,y){for(const {mesh,n,mask} of entries){
   const b=mesh.userData.bbox,gx=(x-mesh.position.x-b[0])/(b[2]-b[0])*(n-1),gy=(y-mesh.position.y-b[1])/(b[3]-b[1])*(n-1);
   if(gx<0||gy<0||gx>n-1||gy>n-1)continue;const ix=Math.min(n-2,Math.floor(gx)),iy=Math.min(n-2,Math.floor(gy));if(!mask.has(iy*(n-1)+ix))continue;
   const u=gx-ix,v=gy-iy,i=iy*n+ix,p=mesh.geometry.attributes.position;
   const z=u+v<=1?p.getZ(i)*(1-u-v)+p.getZ(i+1)*u+p.getZ(i+n)*v:p.getZ(i+1)*(1-v)+p.getZ(i+n)*(1-u)+p.getZ(i+n+1)*(u+v-1);
   return Number.isFinite(z)&&z>0?z+mesh.position.z:null;
  }return null;}
  const targets=new Map();let changed=0;
  for(const mesh of root.children){if(!mesh.isInstancedMesh||!mesh.userData.groundAnchors)continue;
   let applied=offsets.get(mesh);if(!applied){applied=new Float64Array(mesh.count);offsets.set(mesh,applied);}
   let dirty=false;
   mesh.userData.groundAnchors.forEach((a,i)=>{
    if(!targets.has(a.id)){const z=sample(a.x+root.position.x,a.y+root.position.y);targets.set(a.id,z===null?null:z-a.z-root.position.z);}
    const delta=targets.get(a.id);if(delta===null||Math.abs(delta-applied[i])<1e-4)return;
    mesh.instanceMatrix.array[i*16+14]+=delta-applied[i];applied[i]=delta;dirty=true;
   });
   if(dirty){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();changed++;}
  }
  root.userData.grounding={sampled:targets.size,unresolved:[...targets].filter(([,z])=>z===null).map(([id])=>id),source:'resident-terrain-triangles'};
  previous=signature;return changed;
 };
}
