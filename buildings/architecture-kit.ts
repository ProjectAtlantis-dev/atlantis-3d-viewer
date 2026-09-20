import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Small authored geometry kit; batching is per named semantic part/material. */
export function architectureKit(name:string,palette:Record<string,[string,number,number]>) {
  const root=new THREE.Group(); root.name=name;
  const bins=new Map<string,THREE.BufferGeometry[]>();
  const materials=new Map<string,THREE.MeshStandardMaterial>();
  for(const [key,[color,roughness,metalness]] of Object.entries(palette)){
    const mat=new THREE.MeshStandardMaterial({color,roughness,metalness});
    mat.name=key; materials.set(key,mat);bins.set(key,[]);
  }
  const add=(key:string,g:THREE.BufferGeometry)=>{
    if(!bins.has(key)) throw new Error(`Unknown material ${key}`);
    // Extrusions arrive unindexed; retain their split normals while making
    // them compatible with indexed boxes/quads in the same material batch.
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    bins.get(key)!.push(g);
  };
  const box=(key:string,w:number,h:number,d:number,x:number,y:number,z:number,angle=0)=>{
    const g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x,y,z);add(key,g);
  };
  const quad=(key:string,points:number[][])=>{
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
    g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));add(key,g);
  };
  const beam=(key:string,a:number[],b:number[],width=.06)=>{
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
    const g=new THREE.BoxGeometry(width,delta.length(),width);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));
    g.translate(...start.add(end).multiplyScalar(.5).toArray());add(key,g);
  };
  const finish=()=>{
    for(const [key,parts] of bins){if(!parts.length)continue;const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());
      if(!g)throw new Error(`Cannot merge ${key}`);
      const mesh=new THREE.Mesh(g,materials.get(key));mesh.name=key;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
    }return root;
  };
  return {root,box,quad,beam,geometry:add,finish};
}
