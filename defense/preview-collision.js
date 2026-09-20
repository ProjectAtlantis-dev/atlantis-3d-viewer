import * as THREE from 'three';

/** Exterior-art collision guard. Limits are model clearances, not hardware specs. */
export function setPreviewElevation(root,requestedDegrees){
 const joint=root.getObjectByName(root.userData.elevationNode);
 if(!joint||!Number.isFinite(requestedDegrees))return null;
 const requested=THREE.MathUtils.clamp(requestedDegrees,0,45);
 const moving=root.getObjectByName(root.userData.elevationCollision?.moving);
 const frame=root.getObjectByName(root.userData.articulation);
 if(!moving||!frame){joint.rotation.x=-THREE.MathUtils.degToRad(requested);return requested;}
 const boxes=root.userData.elevationCollision.boxes.map(b=>{
  if(!b.start)return {box:new THREE.Box3(new THREE.Vector3(...b.min),new THREE.Vector3(...b.max)),inverse:new THREE.Matrix4()};
  const a=new THREE.Vector3(...b.start),end=new THREE.Vector3(...b.end),direction=end.clone().sub(a);
  const pose=new THREE.Matrix4().compose(a.clone().add(end).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction.clone().normalize()),new THREE.Vector3(1,1,1));
  return {box:new THREE.Box3(new THREE.Vector3(-b.width/2,-direction.length()/2,-b.width/2),new THREE.Vector3(b.width/2,direction.length()/2,b.width/2)),inverse:pose.invert()};
 });
 const local=new THREE.Triangle();
 const triangle=new THREE.Triangle(),matrix=new THREE.Matrix4();
 function collides(degrees){
  joint.rotation.x=-THREE.MathUtils.degToRad(degrees);root.updateMatrixWorld(true);
  const inverse=frame.matrixWorld.clone().invert();let hit=false;
  moving.traverse(o=>{if(hit||!o.isMesh)return;
   matrix.multiplyMatrices(inverse,o.matrixWorld);const p=o.geometry.attributes.position,index=o.geometry.index;
   for(let i=0;i<(index?.count??p.count)&&!hit;i+=3){
    triangle.a.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(matrix);
    triangle.b.fromBufferAttribute(p,index?index.getX(i+1):i+1).applyMatrix4(matrix);
    triangle.c.fromBufferAttribute(p,index?index.getX(i+2):i+2).applyMatrix4(matrix);
    hit=boxes.some(({box,inverse})=>{local.copy(triangle);local.a.applyMatrix4(inverse);local.b.applyMatrix4(inverse);local.c.applyMatrix4(inverse);return box.intersectsTriangle(local);});
   }
  });return hit;
 }
 const initial=-THREE.MathUtils.radToDeg(joint.rotation.x);
 let accepted=initial;const steps=Math.max(1,Math.ceil(Math.abs(requested-initial)/.5));
 for(let i=1;i<=steps;i++){const candidate=initial+(requested-initial)*i/steps;if(collides(candidate))break;accepted=candidate;}
 joint.rotation.x=-THREE.MathUtils.degToRad(accepted);root.updateMatrixWorld(true);return accepted;
}
