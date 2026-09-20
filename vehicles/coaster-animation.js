/** Reusable visual controller. Inputs are normalized; no buoyancy/thrust simulation. */
export function updateCoasterAnimation(root,{dt=0,throttle=0,rudder=0}={}){
 if(![dt,throttle,rudder].every(Number.isFinite))throw new TypeError('propulsion inputs must be finite');
 const seconds=Math.max(0,Math.min(dt,.1)),power=Math.max(-1,Math.min(1,throttle));
 for(const side of ['port','starboard']){
  const prop=root.getObjectByName(`propeller-${side}`),blade=root.getObjectByName(`rudder-${side}`);
  if(!prop||!blade)throw Error(`Missing ${side} propulsion rig`);
  prop.rotation.z=(prop.rotation.z+seconds*power*5*(prop.userData.rotationSign??1))%(2*Math.PI);
  blade.rotation.y=Math.max(-1,Math.min(1,rudder))*35*Math.PI/180;
 }
}
