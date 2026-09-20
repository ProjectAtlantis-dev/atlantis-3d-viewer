import * as THREE from 'three';
import {equipmentArtKit} from '../defense/equipment-art-kit.ts';

/** Original visual rig; dimensions and preview rates are not naval specifications. */
export function createCoasterPropulsion(){
 const root=new THREE.Group();root.name='coaster-propulsion';
 const fixed=equipmentArtKit('shaft-supports','#667b7c');
 for(const [side,x,hand] of [['port',-1.45,1],['starboard',1.45,-1]] as const){
  fixed.cylinder('steel',.085,3,x,1.1,-15.4,'z');
  fixed.beam('paint',[x-.34,2.5,-16],[x,1.1,-16],.12);
  fixed.beam('paint',[x+.34,2.5,-16],[x,1.1,-16],.12);
  fixed.cylinder('dark',.15,.28,x,1.1,-16,'z');
  const p=equipmentArtKit(`${side}-propeller`,'#ad8f52');
  p.cylinder('paint',.18,.3,0,0,0,'z');
  const cap=new THREE.SphereGeometry(.18,24,12);cap.scale(1,1,.8);cap.translate(0,0,-.15);p.geometry('paint',cap);
  for(let blade=0;blade<4;blade++){
   const shape=new THREE.Shape();shape.moveTo(-.07,.11);shape.bezierCurveTo(-.13,.28,-.05,.62,.12,.69);shape.bezierCurveTo(.29,.73,.36,.56,.24,.4);shape.bezierCurveTo(.15,.27,.12,.18,.07,.11);shape.closePath();
   const g=new THREE.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:true,bevelThickness:.009,bevelSize:.012,bevelSegments:2,steps:1,curveSegments:10});
   g.translate(0,0,-.0175);g.rotateY(hand*.32);g.rotateZ(blade*Math.PI/2);p.geometry('paint',g);
  }
  const prop=p.finish();prop.name=`propeller-${side}`;prop.position.set(x,1.1,-16.9);prop.userData.rotationSign=hand;root.add(prop);
  const rudder=equipmentArtKit(`${side}-rudder`,'#637477');
  rudder.cylinder('steel',.07,1.65,0,.78,0);
  // Leading edge is close to the stock; blade extends aft (-Z), clear of the disc.
  rudder.panel('paint',.13,1.12,.78,0,0,-.28,.055);
  const blade=rudder.finish();blade.name=`rudder-${side}`;blade.position.set(x,1.08,-17.95);root.add(blade);
  fixed.cylinder('dark',.13,.32,x,2.55,-17.95);
 }
 root.add(fixed.finish());root.userData={propellers:['propeller-port','propeller-starboard'],rudders:['rudder-port','rudder-starboard']};return root;
}
