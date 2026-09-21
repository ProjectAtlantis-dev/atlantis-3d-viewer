/** Sample visible terrain triangles, respecting clipped parent tiles and frame offsets. */
export function createResidentGroundSampler(terrainRoot){
 let previous=[],entries=[];
 return function sample(x,y){
  const meshes=terrainRoot.children.filter(m=>m.userData.tileId&&m.geometry?.attributes.position&&m.userData.resolution);
  const signature=meshes.flatMap(m=>[m,m.geometry.attributes.position.version,m.userData.terrainClipSignature,m.position.x,m.position.y]);
  if(signature.length!==previous.length||signature.some((v,i)=>v!==previous[i])){
   entries=meshes.sort((a,b)=>Number(b.userData.tileId.split('-')[0])-Number(a.userData.tileId.split('-')[0])).map(mesh=>{
    const n=mesh.userData.resolution,mask=new Set(),idx=mesh.geometry.index.array,count=mesh.userData.terrainActiveSurfaceIndexCount??(n-1)**2*6;
    for(let i=0;i<count;i+=6){const v=idx[i];mask.add(Math.floor(v/n)*(n-1)+v%n);}return {mesh,n,mask};
   });previous=signature;
  }
  for(const {mesh,n,mask} of entries){
   const b=mesh.userData.bbox,gx=(x-mesh.position.x-b[0])/(b[2]-b[0])*(n-1),gy=(y-mesh.position.y-b[1])/(b[3]-b[1])*(n-1);
   if(gx<0||gy<0||gx>n-1||gy>n-1)continue;
   const ix=Math.min(n-2,Math.floor(gx)),iy=Math.min(n-2,Math.floor(gy));if(!mask.has(iy*(n-1)+ix))continue;
   const u=gx-ix,v=gy-iy,i=iy*n+ix,p=mesh.geometry.attributes.position;
   const z=u+v<=1?p.getZ(i)*(1-u-v)+p.getZ(i+1)*u+p.getZ(i+n)*v:p.getZ(i+1)*(1-v)+p.getZ(i+n)*(1-u)+p.getZ(i+n+1)*(u+v-1);
   return Number.isFinite(z)&&z>0?z+mesh.position.z:null;
  }return null;
 };
}
