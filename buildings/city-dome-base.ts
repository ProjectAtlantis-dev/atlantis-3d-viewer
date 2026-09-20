import * as THREE from 'three';
import {CITY_DOME_GRID} from './city-dome-layout.ts';

/** Joined polygonal plinth: horizontal faces, radial joints, no beam-roll rotation. */
export function createDomeBase(){
 const {radius,sectors,baseY}=CITY_DOME_GRID,positions:number[]=[],segments=[];
 const at=(i:number,r:number,y:number)=>{const a=i/sectors*Math.PI*2;return [r*Math.sin(a),y,r*Math.cos(a)];};
 const face=(a:number[],b:number[],c:number[],d:number[])=>positions.push(...a,...b,...c,...a,...c,...d);
 const omitted=(i:number)=>Math.min(((i+sectors+.5)%20),20-((i+sectors+.5)%20))<1.01;
 for(let i=0;i<sectors;i++){
  if(omitted(i))continue;
  const a=at(i,radius+2,0),b=at(i+1,radius+2,0),c=at(i+1,radius+2,baseY),d=at(i,radius+2,baseY);
  const e=at(i,radius-2,0),f=at(i+1,radius-2,0),g=at(i+1,radius-2,baseY),h=at(i,radius-2,baseY);
  face(a,b,c,d);face(f,e,h,g);face(d,c,g,h);face(e,f,b,a);
  // End caps only at portals; neighbouring panels share exact radial endpoints.
  if(omitted(i-1))face(e,a,d,h);
  if(omitted(i+1))face(b,f,g,c);
  segments.push({sector:i,top:[d,c,g,h],bottom:[a,b,f,e]});
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();
 const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#bac4c2',roughness:.8,metalness:0}));mesh.name='dome-base';
 mesh.userData={segments,topY:baseY,bottomY:0,construction:'level polygonal plinth',engineered:false};return mesh;
}
