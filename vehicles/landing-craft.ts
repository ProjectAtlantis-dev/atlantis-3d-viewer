import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';
import {createCoasterPropulsion} from './coaster-propulsion.ts';

/** Original shallow-draft utility craft, not a certified vessel reconstruction. */
export const LANDING_CRAFT={deckY:2.6,rampWidth:4.8,rampLength:4.5,hingeZ:12,openAngle:105*Math.PI/180};
export function setLandingRamp(root:THREE.Object3D,fraction:number){
 if(!Number.isFinite(fraction))throw new TypeError('Ramp position must be finite');
 const joint=root.getObjectByName('bow-ramp');if(!joint)throw Error('Missing bow ramp');
 joint.rotation.x=Math.max(0,Math.min(1,fraction))*LANDING_CRAFT.openAngle;
 // Cables run from fixed side sheaves to moving ramp attachment eyes.
 for(const side of [-1,1]){
  const cable=root.getObjectByName(`ramp-cable-${side}`) as THREE.Mesh;
  if(!cable)continue;
  const rig=root.userData.rampAttachments??{anchorX:2.55,anchorY:5.8,anchorZ:11.5,eyeX:2.35,eyeY:4.15};
  const a=new THREE.Vector3(side*rig.anchorX,rig.anchorY,rig.anchorZ);
  const b=new THREE.Vector3(side*rig.eyeX,rig.eyeY,0).applyEuler(joint.rotation).add(joint.position);
  cable.position.copy(a).add(b).multiplyScalar(.5);cable.scale.y=a.distanceTo(b);
  cable.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());
 }
}
export function createLandingCraft(){
 const k=equipmentArtKit('landing-craft','#bc633a'),d=LANDING_CRAFT;
 // Closed hull extrusion. Bow bottom rises to ramp hinge; no obstruction across the cargo lane.
 const shape=new THREE.Shape();shape.moveTo(-13,2.15);shape.lineTo(-10,2.15);shape.lineTo(-7,0);shape.lineTo(8,0);shape.lineTo(12,2.4);shape.lineTo(12,2.6);shape.lineTo(-13,2.6);shape.closePath();
 const hull=new THREE.ExtrudeGeometry(shape,{depth:7.6,bevelEnabled:false,steps:1});
 hull.rotateY(-Math.PI/2);hull.translate(3.8,0,0);k.geometry('paint',hull);
 k.panel('dark',7.45,.08,24.9,0,2.61,-.5);
 for(const s of [-1,1]){
  k.panel('paint',.5,1.4,24.8,s*3.55,3.3,-.5);k.panel('steel',.57,.09,24.8,s*3.55,4.04,-.5);
  k.panel('rubber',.18,.28,24.3,s*3.88,2.8,-.6);
  for(let z=-12;z<=11;z+=1.4){
   k.beam('steel',[s*3.24,2.68,z],[s*3.24,3.9,z],.06);
   k.ring('steel',.065,.02,s*3.13,2.7,z,'y');
  }
  for(let z=-6;z<11;z+=1.1)k.box('yellow',.08,.012,.65,s*2.65,2.66,z);
  for(const z of [-11,9.5]){
   k.panel('steel',.42,.08,.8,s*3.54,4.1,z);
   for(const t of [-.23,.23]){k.cylinder('steel',.09,.3,s*3.54,4.25,z+t);k.cylinder('dark',.13,.04,s*3.54,4.41,z+t);}
  }
  // Ramp towers and lifting drums remain outboard of the driving opening.
  k.panel('paint',.38,3.2,.6,s*2.65,4.2,11.65);
  k.cylinder('steel',.22,.22,s*2.55,5.8,11.5,'x');
  k.cylinder('dark',.27,.4,s*2.9,3.2,10.8,'x');
  k.panel('paint',.6,.12,.9,s*2.9,2.76,10.8);
 }
 // Aft wheelhouse and accommodation, leaving a clear straight cargo deck forward.
 k.panel('white',5.9,2.4,4.1,0,3.9,-10.7,.1);
 k.panel('dark',6.15,.14,4.35,0,5.15,-10.7);
 for(let x=-2.35;x<=2.4;x+=.94){
  k.panel('dark',.86,.94,.05,x,4.43,-8.62);k.panel('lens',.76,.82,.05,x,4.43,-8.585);
  k.beam('steel',[x-.3,4.02,-8.55],[x+.2,4.65,-8.55],.014);
 }
 for(const s of [-1,1]){
  for(const z of [-9.4,-10.65])k.panel('lens',.035,.86,.96,s*2.96,4.45,z);
  const door=equipmentArtKit('wheelhouse-door','#d5d8d4');door.hatch(0,0,0,.8,1.95);door.panel('lens',.5,.5,.03,0,.45,.055);
  door.root.rotation.y=s*Math.PI/2;door.root.position.set(s*2.97,3.67,-11.9);k.root.add(door.finish());
  k.panel('steel',.45,.1,1,s*3.12,2.73,-11.9);
  k.cylinder('dark',.12,1.2,s*2.3,5.8,-12);k.cylinder('steel',.18,.07,s*2.3,6.4,-12);
  k.ring('red',.28,.065,s*3.05,3.65,-10.65,'x');
  k.panel('white',.8,.45,.55,s*1.65,5.43,-11.5,.15);
 }
 k.cylinder('steel',.055,2.8,0,6.61,-10.7);k.beam('steel',[-1,7,-10.7],[1,7,-10.7],.045);
 k.panel('white',1,.14,.24,0,7.85,-10.7);k.cylinder('white',.2,.3,.8,5.4,-10);
 // Hinged ramp: local +Y points upward when closed and forward when lowered.
 const r=equipmentArtKit('bow-ramp','#bc633a');
 r.panel('paint',4.8,4.5,.16,0,2.25,0);
 for(const x of [-2.3,-1.15,0,1.15,2.3])r.panel('steel',.1,4.4,.14,x,2.25,.12);
 for(let y=.18;y<4.5;y+=.23)r.panel('steel',4.55,.035,.065,0,y,-.11);
 for(const x of [-2.35,2.35]){r.panel('yellow',.09,4.4,.015,x,2.25,-.092);r.ring('steel',.075,.024,x,4.15,0,'x');}
 for(let x=-2.2;x<=2.2;x+=.55)r.cylinder('steel',.11,.34,x,0,0,'x');
 const ramp=r.finish();ramp.position.set(0,2.6,12);k.root.add(ramp);
 const root=k.finish();
 for(const side of [-1,1]){
  const cable=new THREE.Mesh(new THREE.CylinderGeometry(.017,.017,1,8),new THREE.MeshStandardMaterial({color:'#353b3d',metalness:.7,roughness:.5}));
  cable.name=`ramp-cable-${side}`;root.add(cable);
 }
 // Reuse the independent twin-shaft rig, translated to this craft's stern.
 const propulsion=createCoasterPropulsion();propulsion.position.set(0,0,4.9);root.add(propulsion);
 root.userData={modelId:'support-landing-craft',units:'metres',visualOnly:true,simulationReady:false,propulsionRig:true,rampRig:true,artRevision:1,iceClass:{status:'not-certified'},cargoEnvelope:{width:4.8,length:18},inspection:{stern:[4.8,2.6,-19],sternTarget:[0,1.2,-12.2],bridge:[12,9,-2],bridgeTarget:[0,4,-10]}};
 setLandingRamp(root,0);
 bakeLandingRampClip(root);
 return root;
}
export function bakeLandingRampClip(root:THREE.Object3D){
 const d=LANDING_CRAFT;
 const q=(angle:number)=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),angle).toArray();
 root.animations=[new THREE.AnimationClip('Bow_Ramp_Demo',8,[new THREE.QuaternionKeyframeTrack('bow-ramp.quaternion',[0,3,5,8],[...q(0),...q(d.openAngle),...q(d.openAngle),...q(0)])])];
 const times=[],channels=new Map();
 for(const side of [-1,1])channels.set(side,{position:[],quaternion:[],scale:[]});
 for(let i=0;i<=80;i++){
  const t=i/10;times.push(t);setLandingRamp(root,t<3?t/3:t<=5?1:(8-t)/3);
  for(const side of [-1,1]){const c=root.getObjectByName(`ramp-cable-${side}`),ch=channels.get(side);for(const key of ['position','quaternion','scale'])ch[key].push(...c[key].toArray());}
 }
 for(const side of [-1,1])for(const key of ['position','quaternion','scale']){
  const Track=key==='quaternion'?THREE.QuaternionKeyframeTrack:THREE.VectorKeyframeTrack;
  root.animations[0].tracks.push(new Track(`ramp-cable-${side}.${key}`,times,channels.get(side)[key]));
 }
 setLandingRamp(root,0);
}
