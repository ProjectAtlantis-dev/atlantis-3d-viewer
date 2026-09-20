import * as THREE from 'three';
import { serviceParts } from './civic-commerce.ts';
import {createRadarInstallation,createLandingFacility} from './infrastructure-facilities.ts';
import type {LandingPadOptions} from './landing-pad-layout.ts';

/** Visual assets only. All sizes are authored typologies, not engineering specifications. */
export const INFRASTRUCTURE_IDS = [
  'radio-lattice-tower','radio-guyed-mast','radio-rooftop-mast',
  'sensor-radar','sensor-camera-thermal','sensor-weather',
  'concrete-drone-pad','concrete-helicopter-pad',
] as const;
type Kit=ReturnType<typeof serviceParts>;
function cylinder(k:Kit,key:string,r:number,h:number,x:number,y:number,z:number){
  const g=new THREE.CylinderGeometry(r,r,h,24);g.translate(x,y,z);k.geometry(key,g);
}
function cabinet(k:Kit,x:number,z:number){
  k.box('concrete',1.45,.2,1.1,x,.1,z);k.box('door',1.15,1.5,.8,x,.95,z);
  k.box('roof',1.25,.07,.9,x,1.74,z);
  for(let y=.4;y<.85;y+=.07)k.box('reveal',.8,.022,.025,x,y,z+.411);
  k.box('metal',.04,.22,.045,x+.38,1.12,z+.44);
  k.box('safety',.2,.2,.02,x,1.42,z+.42);
}
function ladder(k:Kit,x:number,z:number,h:number){
  for(const s of [-1,1])k.box('metal',.045,h,.045,x+s*.24,h/2,z);
  for(let y=.4;y<h;y+=.3)k.box('metal',.5,.03,.055,x,y,z);
}
function antenna(k:Kit,x:number,y:number,z:number,angle:number){
  k.box('trim',.35,1.9,.2,x,y,z,angle);
  k.box('rubber',.045,1.9,.04,x,y,z+.12);
  k.beam('metal',[x,y-.6,z],[0,y-.6,0],.08);
  k.beam('metal',[x,y+.6,z],[0,y+.6,0],.08);
}
export function createInfrastructureModel(id:string,options:LandingPadOptions={}){
  if(!(INFRASTRUCTURE_IDS as readonly string[]).includes(id))throw new Error(`Unknown infrastructure asset: ${id}`);
  if(id==='sensor-radar')return createRadarInstallation();
  if(id==='concrete-drone-pad'||id==='concrete-helicopter-pad')return createLandingFacility(id==='concrete-helicopter-pad',options);
  const k=serviceParts(id,'#6d7c73');
  let articulation:THREE.Group|undefined;
  if(id==='radio-lattice-tower'){
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const p=(i:number,y:number)=>{const w=2.1-y*.07;return [corners[i][0]*w,y+.35,corners[i][1]*w];};
    for(let i=0;i<4;i++){
      const a=p(i,0);k.box('concrete',1.2,.7,1.2,a[0],.35,a[2]);
      k.beam('metal',p(i,0),p(i,22),.18);
      for(let y=0;y<22;y+=2){k.beam('metal',p(i,y),p((i+1)%4,y+2),.075);k.beam('metal',p((i+1)%4,y),p(i,y+2),.075);k.beam('metal',p(i,y),p((i+1)%4,y),.08);}
    }
    ladder(k,0,-.6,22);k.box('metal',2.5,.12,2.5,0,20.4,0);
    for(let i=0;i<3;i++){const a=i*Math.PI*2/3;antenna(k,Math.sin(a)*1.1,21.5,Math.cos(a)*1.1,a);}
    cylinder(k,'metal',.055,3,0,23.2,0);cylinder(k,'safety',.12,.18,0,24.75,0);cabinet(k,3.4,0);
  }else if(id==='radio-guyed-mast'){
    cylinder(k,'metal',.15,19,0,9.7,0);k.box('concrete',1.2,.4,1.2,0,.2,0);
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3,x=Math.sin(a)*8,z=Math.cos(a)*8;
      k.box('concrete',.8,.35,.8,x,.175,z);
      for(const y of [9,17])k.beam('metal',[0,y,0],[x,.35,z],.018);
      antenna(k,Math.sin(a)*.5,18,Math.cos(a)*.5,a);
    }
    ladder(k,0,-.28,17);cabinet(k,1.8,0);
  }else if(id==='radio-rooftop-mast'){
    for(const x of [-1,1])for(const z of [-1,1]){k.box('concrete',.8,.3,.8,x,.15,z);k.beam('metal',[x,.3,z],[0,3,0],.08);}
    cylinder(k,'metal',.09,6,0,3.3,0);
    for(let i=0;i<3;i++){const a=i*Math.PI*2/3;antenna(k,Math.sin(a)*.55,5,Math.cos(a)*.55,a);}
    cabinet(k,2,0);
  }else if(id==='sensor-camera-thermal'){
    k.box('concrete',1,.35,1,0,.175,0);cylinder(k,'metal',.08,4,0,2.3,0);cabinet(k,1.2,0);
    const yoke=serviceParts('Camera_Yoke','#c7ccc3');
    yoke.box('metal',.82,.12,.3,0,0,0);
    for(const x of [-.38,.38]){yoke.box('metal',.07,.36,.22,x,.17,0);const bearing=new THREE.CylinderGeometry(.09,.09,.1,24);bearing.rotateZ(Math.PI/2);bearing.translate(x,.3,0);yoke.geometry('rubber',bearing);}
    articulation=yoke.finish();articulation.name='camera-pan';articulation.position.y=4.35;
    const head=serviceParts('Camera_Tilt','#c7ccc3');
    head.box('metal',.7,.06,.2,0,-.1,0);
    for(const x of [-.19,.19]){
      head.box('trim',.28,.27,.6,x,0,.13);head.box('roof',.32,.045,.72,x,.155,.16);
      const lens=new THREE.CylinderGeometry(.08,.08,.06,24);lens.rotateX(Math.PI/2);lens.translate(x,0,.46);head.geometry('glass',lens);
    }
    const tilt=head.finish();tilt.name='camera-tilt';tilt.position.y=.3;articulation.add(tilt);
  }else if(id==='sensor-weather'){
    k.box('concrete',1,.3,1,0,.15,0);cylinder(k,'metal',.05,3.7,0,2,0);
    k.box('metal',2.3,.06,.06,0,3.5,0);
    for(let y=2.3;y<2.8;y+=.07)cylinder(k,'trim',.2,.025,.5,y,0);
    k.beam('metal',[0,2.7,0],[.5,2.7,0],.04);
    cylinder(k,'trim',.18,.3,-1,3.7,0);
    k.box('glass',.65,.04,.5,0,2.9,.4);cabinet(k,1.4,0);
    const rotor=serviceParts('Anemometer','#66777b');
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3,x=Math.sin(a)*.3,z=Math.cos(a)*.3;
      rotor.beam('metal',[0,0,0],[x,0,z],.025);
      const cup=new THREE.SphereGeometry(.085,12,8,0,Math.PI);cup.rotateY(a);cup.translate(x,0,z);rotor.geometry('metal',cup);
    }
    articulation=rotor.finish();articulation.name='anemometer';articulation.position.set(1,3.65,0);
    k.beam('metal',[1,3.5,0],[1,3.65,0],.04);
  }
  const root=k.finish();if(articulation)root.add(articulation);
  root.userData={modelId:id,status:'in-progress',units:'metres',visualOnly:true,
    provenance:'Original authored visual typology; not a surveyed installation or engineering design.',
    articulation:articulation?.name??null,elevationNode:id==='sensor-camera-thermal'?'camera-tilt':null};
  return root;
}
