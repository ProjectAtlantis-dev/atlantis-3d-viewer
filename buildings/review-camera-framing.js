import * as THREE from 'three';

/** Fit every bounds corner, accounting for the chosen view and usable viewport. */
export function fitReviewBounds(box,direction,verticalFov,aspect,padding=1.12){
  const view=direction.clone().normalize(),right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),view).normalize();
  const up=new THREE.Vector3().crossVectors(view,right),center=box.getCenter(new THREE.Vector3());
  const tanY=Math.tan(THREE.MathUtils.degToRad(verticalFov/2)),tanX=tanY*Math.max(.1,aspect);
  let distance=.1;
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    const corner=new THREE.Vector3(x,y,z).sub(center),depth=corner.dot(view);
    distance=Math.max(distance,depth+Math.abs(corner.dot(right))*padding/tanX,depth+Math.abs(corner.dot(up))*padding/tanY);
  }
  return center.addScaledVector(view,distance);
}
