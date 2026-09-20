import * as THREE from 'three';
import {equipmentArtKit,platform,enclosure} from './equipment-art-kit.ts';

/** Exterior studies from public photos. Canister geometry is closed, with no internals. */
export function createReferenceLauncher(id:string){
  const upper=id==='defense-upper-tier',point=id==='defense-point-defense';
  const paint=upper?'#bcae91':point?'#a6a68d':'#b39c78';
  const length=upper?9.2:point?4.6:9.6,width=upper?3.5:point?2.8:3.1;
  const k=equipmentArtKit(id,paint);platform(k,length,width,!point);
  if(!point){
    enclosure(k,0,length/2-1.25,width-.2,upper?1.4:2.1,2.1,1.12);
    for(const s of [-1,1]){
      for(let y=1.2;y<2.1;y+=.28)k.box('steel',.5,.045,.08,s*(width/2+.09),y,length/2-.4);
      k.beam('steel',[s*(width/2+.3),1.15,length/2-.8],[s*(width/2+.3),2.4,length/2-.8],.045);
      k.cable([[s*.6,1.12,1.5],[s*.85,1.2,.6],[s*.9,1.6,0]],.045);
      k.panel('dark',.06,.1,.3,s*(width/2+.02),.9,length/2-.18);
    }
  }else{
    enclosure(k,0,-1.5,2.1,.75,.75,1.1);
    for(const s of [-1,1]){k.ring('steel',.1,.027,s*1.1,1.17,-1.95);k.panel('dark',.45,.18,.025,s*.65,.8,2.305);}
  }
  const root=k.finish(),yaw=new THREE.Group();yaw.name='equipment-azimuth';yaw.position.set(0,1.13,point?.2:-.7);root.add(yaw);
  const cradle=equipmentArtKit('launcher-cradle',paint);
  cradle.cylinder('dark',point?.7:1,.16,0,.08,0);cradle.cylinder('steel',point?.62:.87,.06,0,.2,0);
  const span=upper?1.65:point?1.17:1.4;
  cradle.panel('paint',span*2,.2,.5,0,.78,0);
  cradle.panel('dark',.48,.48,.5,0,.46,0);
  for(const s of [-1,1]){
    cradle.panel('paint',.2,.8,.65,s*span,.57,0);
    cradle.cylinder('steel',.19,.27,s*span,.78,0,'x');cradle.bolts(s*span,.57,.335,.1,.45);
  }
  yaw.add(cradle.finish());
  const tilt=new THREE.Group();tilt.name='equipment-elevation';tilt.position.y=.78;
  tilt.rotation.x=upper?-Math.PI/2:point?-1.05:-1.48;yaw.add(tilt);
  const rack=equipmentArtKit('canister-rack',paint);
  const cols=upper?3:point?5:4,rows=upper?2:point?4:3;
  const d=upper?.94:point?.32:.54,pitch=d+(upper?.12:.065),tubeLength=upper?7.1:point?3:5.7;
  const rackWidth=cols*pitch;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const x=(col-(cols-1)/2)*pitch,y=row*pitch+.2,z=tubeLength/2;
    if(upper){
      rack.cylinder('paint',d/2,tubeLength,x,y,z,'z',40);
      for(let t=.12;t<tubeLength;t+=.72)rack.ring('edge',d/2+.005,.035,x,y,t);
      rack.cylinder('edge',d/2+.04,.1,x,y,tubeLength,'z');
      rack.cylinder('paint',d/2-.07,.025,x,y,tubeLength+.06,'z');
      rack.panel('edge',d+.1,d+.1,.07,x,y,tubeLength+.08);
    }else{
      rack.panel('paint',d,d,tubeLength,x,y,z,point?.025:.075);
      for(const t of [.045,tubeLength-.045]){
        rack.panel('edge',d+.025,d+.025,.09,x,y,t,point?.025:.08);
        rack.panel('dark',d-.055,d-.055,.012,x,y,t+.055,.025);
        rack.panel('paint',d-.08,d-.08,.015,x,y,t+.064,.025);
      }
      for(const s of [-1,1])rack.box('edge',.025,.025,tubeLength-.2,x+s*(d/2-.025),y+d/2+.003,z);
    }
    rack.bolts(x,y,tubeLength+.13,d*.68,d*.68);
    for(const t of [tubeLength*.22,tubeLength*.68]){
      if(upper)rack.ring('dark',d/2+.018,.025,x,y,t);
      else rack.panel('dark',d+.04,d+.04,.06,x,y,t);
      rack.panel('edge',d+.065,.055,.12,x,y+d/2+.035,t);
    }
    rack.markings(x,y+d*.18,tubeLength+.15,upper?1.4:point?.55:.9);
    for(let t=.4;t<.95;t+=.09)rack.box('label',d*.22,.008,.025,x,y+d/2+.022,t);
    for(const t of [tubeLength*.3,tubeLength*.78]){
      rack.box('label',d*.3,.014,.23,x,y+d/2+.03,t);
      for(let i=0;i<4;i++)rack.box('white',d*(.19-i*.02),.018,.018,x,y+d/2+.038,t-.075+i*.045);
      rack.box('yellow',d*.16,.017,.07,x,y+d/2+.038,t+.2);
      rack.cylinder('dark',d*.055,.035,x+d*.3,y+d/2+.04,t,'y',12);
    }
  }
  for(const x of [-rackWidth/2,rackWidth/2]){
    rack.panel('paint',.11,.23,tubeLength*.88,x,-.1,tubeLength*.44);
    for(const z of [.4,tubeLength*.45,tubeLength*.85]){
      rack.beam('edge',[x,-.08,z],[x,rows*pitch-.25,z],.075);
      rack.panel('edge',rackWidth+.13,.07,.13,0,rows*pitch-.2,z);
    }
  }
  for(const z of [.3,tubeLength*.48,tubeLength*.85])rack.panel('dark',rackWidth,.14,.2,0,-.17,z);
  tilt.add(rack.finish());
  const support=equipmentArtKit('erector-support',paint);
  for(const s of [-1,1]){
    const x=s*span;
    support.beam('paint',[x,.3,-1.2],[x,upper?4:point?1.65:3,.2],upper?.15:.11);
    support.beam('steel',[x,1.3,-.7],[x,upper?4:point?1.65:3,.2],.075);
    support.cable([[x,.2,-.6],[x+.06,.6,-.7],[x,1.3,-.4]],.026);
  }
  yaw.add(support.finish());
  root.userData={articulation:yaw.name,elevationNode:tilt.name,canisterCount:cols*rows,
    articulationPreview:'azimuth',deployment:'deployed',simulationReady:true};return root;
}
