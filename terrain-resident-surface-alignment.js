// Match the actual resident triangle surfaces across detail-level boundaries.
// Source DEM samples are retained; residency changes restore and recompute edges.
export function createResidentSurfaceAlignment(){
 const originals=new WeakMap();let previous=[];
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 return function align(meshes){
  const entries=[...meshes].filter(m=>m.geometry?.attributes.position&&m.userData.bbox&&m.userData.resolution>=2)
   .map(mesh=>({mesh,depth:Number(mesh.userData.tileId.split('-')[0]),n:mesh.userData.resolution,b:mesh.userData.bbox,p:mesh.geometry.attributes.position}))
   .sort((a,b)=>a.depth-b.depth||a.mesh.userData.tileId.localeCompare(b.mesh.userData.tileId));
  const state=()=>entries.flatMap(e=>[e.mesh,e.p,e.p.version,e.mesh.userData.terrainClipSignature]);
  if(same(previous,state()))return 0;
  for(const e of entries){
   let saved=originals.get(e.mesh);
   if(!saved||saved.p!==e.p||saved.payload!==e.mesh.userData.heightmapPayload){saved={p:e.p,values:Float32Array.from({length:e.n*e.n},(_,i)=>e.p.getZ(i)),version:e.p.version,payload:e.mesh.userData.heightmapPayload};originals.set(e.mesh,saved);}
   e.base=saved.values;e.before=Float32Array.from({length:e.n*e.n},(_,i)=>e.p.getZ(i));
   for(let i=0;i<e.base.length;i++)e.p.setZ(i,e.base[i]);
   const idx=e.mesh.geometry.index.array,count=e.mesh.userData.terrainActiveSurfaceIndexCount??(e.n-1)**2*6;e.mask=new Set();
   for(let i=0;i<count;i+=6){const v=idx[i];e.mask.add(Math.floor(v/e.n)*(e.n-1)+v%e.n);}
  }
  function sample(e,x,y,base=false){
   const gx=(x-e.b[0])/(e.b[2]-e.b[0])*(e.n-1),gy=(y-e.b[1])/(e.b[3]-e.b[1])*(e.n-1),eps=1e-5;
   if(gx<-eps||gy<-eps||gx>e.n-1+eps||gy>e.n-1+eps)return null;
   const h=i=>base?e.base[i]:e.p.getZ(i);
   for(let y0=Math.max(0,Math.floor(gy-eps));y0<=Math.min(e.n-2,Math.floor(gy+eps));y0++)for(let x0=Math.max(0,Math.floor(gx-eps));x0<=Math.min(e.n-2,Math.floor(gx+eps));x0++){
    if(!e.mask.has(y0*(e.n-1)+x0))continue;
    const u=Math.max(0,Math.min(1,gx-x0)),v=Math.max(0,Math.min(1,gy-y0)),i=y0*e.n+x0;
    return u+v<=1?h(i)*(1-u-v)+h(i+1)*u+h(i+e.n)*v:h(i+1)*(1-v)+h(i+e.n)*(1-u)+h(i+e.n+1)*(u+v-1);
   }return null;
  }
  for(const e of entries){
   const neighbors=entries.filter(o=>o!==e&&o.depth<=e.depth&&o.b[0]<=e.b[2]&&o.b[2]>=e.b[0]&&o.b[1]<=e.b[3]&&o.b[3]>=e.b[1]);
   const edgeTargets=new Map();
   for(let edge=0;edge<4;edge++)for(let k=0;k<e.n;k++){
    const col=edge<2?k:edge===2?0:e.n-1,row=edge<2?edge*(e.n-1):k,index=row*e.n+col;
    const x=e.b[0]+col/(e.n-1)*(e.b[2]-e.b[0]),y=e.b[1]+row/(e.n-1)*(e.b[3]-e.b[1]);
    if(sample(e,x,y)===null)continue;
    const samples=neighbors.map(o=>({o,z:sample(o,x,y,o.depth===e.depth)})).filter(v=>v.z!==null);
    if(!samples.length)continue;
    const depth=Math.min(...samples.map(s=>s.o.depth));
    const z=depth<e.depth?samples.filter(s=>s.o.depth===depth).reduce((sum,s)=>sum+s.z,0)/samples.filter(s=>s.o.depth===depth).length
     :(e.base[index]+samples.reduce((sum,s)=>sum+s.z,0))/(samples.length+1);
    edgeTargets.set(index,z);
   }
   // Two-cell transition removes the vertical ledge without altering the interior.
   const deltas=new Map();
   for(const [index,z] of edgeTargets){const col=index%e.n,row=Math.floor(index/e.n),delta=z-e.base[index];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     const xx=col+dx,yy=row+dy;if(xx<0||yy<0||xx>=e.n||yy>=e.n)continue;
     const i=yy*e.n+xx;if(edgeTargets.has(i))continue;
     const weight=(2-Math.max(Math.abs(dx),Math.abs(dy)))/2;
     const old=deltas.get(i);if(!old||Math.abs(delta*weight)>Math.abs(old))deltas.set(i,delta*weight);
    }
   }
   for(const [i,delta] of deltas)e.p.setZ(i,e.base[i]+delta);
   for(const [i,z] of edgeTargets)e.p.setZ(i,z);
  }
  let changed=0;
  for(const e of entries){let dirty=false;for(let i=0;i<e.base.length;i++)if(e.before[i]!==e.p.getZ(i)){dirty=true;break;}
   if(dirty){e.p.needsUpdate=true;e.mesh.geometry.computeVertexNormals();e.mesh.geometry.computeBoundingBox();e.mesh.geometry.computeBoundingSphere();changed++;}
   originals.get(e.mesh).version=e.p.version;
  }
  previous=state();return changed;
 };
}
