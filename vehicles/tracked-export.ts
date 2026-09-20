import * as THREE from 'three';
import {updateFinnishTracked} from './finnish-tracked.ts';
/** Bake the same rig used by the viewer, only on the detached export snapshot. */
export function bakeTrackedReviewClip(root:THREE.Group){
 const nodes=new Set<string>(),belts:THREE.Object3D[]=[];
 root.traverse(o=>{if(o.userData.track){belts.push(o);for(const n of o.userData.track.shoes)nodes.add(n);for(const w of o.userData.track.wheels)nodes.add(w.name);}});
 for(const n of ['gtt-articulation','snowplow-lift','snowplow-angle','recovery-cable','recovery-hook','recovery-winch-drum'])if(root.getObjectByName(n))nodes.add(n);
 for(const s of root.userData.hydraulics??[])for(const n of [s.name,`${s.name}-barrel`,`${s.name}-rod`])nodes.add(n);
 const records=[...nodes].map(name=>({name,node:root.getObjectByName(name)!,position:[] as number[],quaternion:[] as number[],scale:[] as number[]}));
 for(const b of belts)b.userData.track.distance=0;
 const duration=6,frames=64,times=Array.from({length:frames+1},(_,i)=>i*duration/frames),speed=belts[0].userData.track.perimeter/duration;
 for(let i=0;i<=frames;i++){
  const phase=i/frames*Math.PI*2;
  updateFinnishTracked(root,i===0?0:duration/frames,speed,root.userData.articulated?Math.sin(phase)*.65:0,(1-Math.cos(phase))*.5,Math.sin(phase)*.7,(1-Math.cos(phase))*.5);
  for(const r of records){r.position.push(...r.node.position.toArray());r.quaternion.push(...r.node.quaternion.toArray());r.scale.push(...r.node.scale.toArray());}
 }
 const tracks:THREE.KeyframeTrack[]=[];
 for(const r of records)for(const [key,size] of [['position',3],['quaternion',4],['scale',3]] as const){
  const data=r[key];if(data.every((n,i)=>Math.abs(n-data[i%size])<1e-8))continue;
  tracks.push(key==='quaternion'?new THREE.QuaternionKeyframeTrack(`${r.name}.${key}`,times,data):new THREE.VectorKeyframeTrack(`${r.name}.${key}`,times,data));
 }
 root.animations=[new THREE.AnimationClip('tracked-carrier-review-motion',duration,tracks)];
 for(const b of belts)b.userData.track.distance=0;updateFinnishTracked(root,0,0,0,0,0);
}
