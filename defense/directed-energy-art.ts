import * as THREE from 'three';
import {equipmentArtKit,platform,enclosure} from './equipment-art-kit.ts';

export function createLaserInstallation(){
  const k=equipmentArtKit('laser-installation','#b2a084');platform(k,6.2,3,false);
  enclosure(k,0,-1.85,2.65,1.25,1.65,1.12);
  // Exterior maintenance detail: separate radiator frames and fan hubs.
  for(const s of [-1,1]){
    const cooler=equipmentArtKit('radiator-service-face','#a5957b');
    cooler.grille(0,0,0,1.25,.8);cooler.bolts(0,0,.035,1.12,.69);
    const part=cooler.finish();part.rotation.y=s*Math.PI/2;part.position.set(s*1.34,1.76,-1.85);k.root.add(part);
    for(const z of [-2.48,-1.24])k.ring('steel',.065,.014,s*1.17,2.43,z,'x');
    k.panel('dark',.09,.06,1.8,s*1.08,1.14,-.16);
    for(let z=-.8;z<.6;z+=.24)k.panel('steel',.14,.025,.045,s*1.08,1.18,z);
  }
  for(const x of [-.6,.6]){
    k.cylinder('dark',.43,.04,x,2.43,-1.85);
    k.cylinder('steel',.09,.035,x,2.47,-1.85);
    for(let a=0;a<Math.PI*2;a+=Math.PI/3){const blade=new THREE.BoxGeometry(.31,.025,.08);blade.rotateY(a);blade.translate(x+Math.cos(a)*.18,2.457,-1.85-Math.sin(a)*.18);k.geometry('grille',blade);}
    for(let i=-4;i<=4;i++)k.box('steel',.72,.02,.018,x,2.46,-1.85+i*.075);
    k.cable([[x,1.24,-1],[x,1.17,-.6],[x*.7,1.45,.5]],.045);
  }
  k.panel('paint',1.25,.8,1.2,0,1.5,.6,.09);k.hatch(0,1.5,1.215,.8,.53);
  const root=k.finish(),yaw=new THREE.Group();yaw.name='equipment-azimuth';yaw.position.set(0,1.9,.6);root.add(yaw);
  const yoke=equipmentArtKit('optical-yoke','#b2a084');
  yoke.cylinder('dark',.67,.18,0,.09,0);yoke.cylinder('steel',.54,.1,0,.23,0);
  for(const s of [-1,1]){
    yoke.panel('paint',.32,1.08,.73,s*.78,.72,0,.12);
    yoke.cylinder('dark',.28,.35,s*.78,1.03,0,'x');yoke.cylinder('edge',.2,.37,s*.78,1.03,0,'x');
    yoke.panel('dark',.19,.55,.24,s*.82,.75,.37,.04);
  }
  yaw.add(yoke.finish());
  const tilt=new THREE.Group();tilt.name='equipment-elevation';tilt.position.y=1.03;tilt.rotation.x=-.2;yaw.add(tilt);
  const head=equipmentArtKit('beam-director','#b2a084');
  head.panel('paint',1.21,1.24,1.32,0,.15,-.07,.16);
  head.panel('dark',1.09,1.13,.06,0,.15,.61,.1);
  head.cylinder('dark',.47,.31,0,-.09,.74,'z',56,true);
  head.ring('steel',.442,.018,0,-.09,.898);
  head.cylinder('lens',.409,.018,0,-.09,.885,'z',56);
  const opticalFace=new THREE.SphereGeometry(.402,40,20);opticalFace.scale(1,1,.08);opticalFace.translate(0,-.09,.889);head.geometry('lens',opticalFace);
  head.ring('dark',.412,.015,0,-.09,.907);
  head.cylinder('dark',.163,.26,-.34,.56,.74,'z',32,true);head.cylinder('lens',.133,.013,-.34,.56,.875,'z');
  head.panel('paint',1.37,.1,1.66,0,.85,.06,.045);
  for(const s of [-1,1])head.panel('paint',.08,.45,1.48,s*.65,.63,.015,.035);
  head.panel('dark',1.21,.02,1.45,0,.79,.09);
  for(let x=-.52;x<.55;x+=.055)head.box('grille',.02,.025,1.26,x,.769,.06);
  head.hatch(0,.2,-.748,.86,.78);head.bolts(0,.15,.649,.96,.97);
  for(const s of [-1,1]){
    head.cylinder('steel',.16,.10,s*.635,0,0,'x');
    for(let a=0;a<Math.PI*2;a+=Math.PI/4)head.cylinder('dark',.025,.115,s*.635,Math.sin(a)*.22,Math.cos(a)*.22,'x',6);
    head.panel('edge',.024,.68,.72,s*.611,.12,-.18);
    for(let z=-.46;z<.12;z+=.09)head.panel('dark',.026,.035,.052,s*.63,.38,z);
  }
  for(let a=0;a<Math.PI*2;a+=Math.PI/8)head.cylinder('steel',.017,.025,Math.cos(a)*.455,-.09+Math.sin(a)*.455,.903,'z',6);
  tilt.add(head.finish());
  root.userData={articulation:yaw.name,elevationNode:tilt.name,simulationReady:true,
    supportSystems:['power-enclosure','cooling-unit'],articulationPreview:'azimuth-and-elevation'};return root;
}

export function createMicrowaveInstallation(){
  const k=equipmentArtKit('microwave-installation','#969b8e');
  const w=2.65,d=6.1,h=2.65,bottom=.25;
  k.panel('paint',w,h,d,0,bottom+h/2,0,.045);
  for(const x of [-1,1])for(const z of [-1,1]){
    k.panel('dark',.24,.25,.28,x*(w/2-.11),.125,z*(d/2-.12));
    k.panel('edge',.1,h,.11,x*(w/2-.04),bottom+h/2,z*(d/2-.04));
  }
  for(let z=-d/2+.18;z<d/2;z+=.2)for(const s of [-1,1])k.panel('edge',.04,h-.2,.055,s*(w/2+.01),bottom+h/2,z,.009);
  k.panel('edge',w+.06,.12,d+.06,0,bottom+h,0);
  for(const s of [-1,1]){
    k.hatch(s*.64,1.49,d/2+.03,1.2,2.35);
    k.cylinder('steel',.025,2.14,s*.85,1.49,d/2+.095);
    k.panel('dark',.22,.065,.04,s*.85,1.43,d/2+.14);
  }
  enclosure(k,0,-d/2-.5,1.95,1.3,.8,.3);
  for(const s of [-1,1]){
    const service=equipmentArtKit('container-service-details','#969b8e');
    service.panel('dark',1.5,1.1,.035,0,0,0);service.grille(0,0,.025,1.4,1);
    service.bolts(0,0,.055,1.43,1.02);
    const vent=service.finish();vent.rotation.y=s*Math.PI/2;vent.position.set(s*(w/2+.06),1.55,-1.9);k.root.add(vent);
    for(const z of [-2.85,2.85])k.panel('dark',.03,.18,.16,s*(w/2+.065),.42,z);
    k.panel('steel',.04,.09,4.5,s*(w/2+.04),.42,-.2);
    for(let z=-2.3;z<2.3;z+=.45)k.panel('dark',.06,.14,.035,s*(w/2+.055),.42,z);
  }
  k.markings(.35,1.9,d/2+.08,1.5);
  for(const x of [-.72,.72]){k.cylinder('dark',.09,.09,x,.88,-d/2-.93,'z');k.ring('steel',.085,.012,x,.88,-d/2-.98);}
  const rungs=equipmentArtKit('ladder-rungs'),rails=equipmentArtKit('ladder-rails');
  // This ladder lies in the YZ plane on the container's +X wall.
  // Rungs span Z between the rails, not X away from the container.
  for(let i=0;i<9;i++)rungs.box('steel',.045,.035,.65,1.55,.35+i*.29,1.9);
  for(const z of [1.6,2.2]){
    rails.beam('steel',[1.55,.2,z],[1.55,3.65,z],.045);
    for(const y of [.5,2.65])k.beam('steel',[w/2,y,z],[1.55,y,z],.045);
  }
  // The forward service bay is outside the antenna's swept envelope. Full-length
  // container-edge rails crossed the wider dish whenever it turned sideways.
  const guardrail=equipmentArtKit('service-bay-guardrail');
  for(const s of [-1,1]){
    for(const z of [1.5,2.3,2.8])guardrail.beam('steel',[s*1.21,2.96,z],[s*1.21,3.9,z],.033);
    // Leave a genuine ladder access opening on the +X side.
    const runs=s===1?[[2.3,2.8]]:[[1.5,2.8]];
    for(const [start,end] of runs)for(const y of [3.43,3.9])guardrail.cable([[s*1.21,y,start],[s*1.21,y-.13,(start+end)/2],[s*1.21,y,end]],.009,'steel');
    k.cable([[s*.65,.35,-3.45],[s*.85,.18,-3.65],[s*1.5,.12,-2.8]],.035);
  }
  // AFRL's 2023 photo depicts slender posts and hanging chain-style barriers,
  // not rigid rails. This is an appearance correction, not RF validation.
  for(const z of [1.5,2.8])for(const y of [3.43,3.9])guardrail.cable([[-1.21,y,z],[0,y-.18,z],[1.21,y,z]],.009,'steel');
  k.panel('dark',2.35,.025,1.25,0,2.98,2.15);
  for(let x=-1.08;x<1.1;x+=.12)for(let z=1.62;z<2.7;z+=.18)k.box('steel',.065,.008,.025,x,2.999,z);
  const root=k.finish(),yaw=new THREE.Group();root.add(rungs.finish(),rails.finish(),guardrail.finish());
  yaw.name='equipment-azimuth';yaw.position.set(0,2.99,-.55);yaw.rotation.y=Math.PI;root.add(yaw);
  const mount=equipmentArtKit('antenna-mount','#969b8e');
  mount.cylinder('dark',.65,.17,0,.09,0);mount.cylinder('steel',.5,.1,0,.22,0);
  // A shared rotating base plate bridges the circular bearing to all four feet.
  // Previously the rear brace endpoints lay outside the upper bearing disk.
  mount.panel('paint',1.38,.16,1.2,0,.24,.025,.025);
  for(const s of [-1,1])for(const z of [-.4,.45]){
    mount.panel('steel',.29,.09,.29,s*.5,.325,z,.015);
    for(const dz of [-.105,.105])mount.cylinder('edge',.023,.025,s*.5,.381,z+dz,'y',6);
  }
  for(let a=0;a<Math.PI*2;a+=Math.PI/8)mount.cylinder('edge',.03,.025,Math.cos(a)*.56,.187,Math.sin(a)*.56,'y',6);
  for(const s of [-1,1]){
    mount.beam('paint',[s*.5,.24,-.4],[s*.55,1.9,0],.19);
    mount.beam('steel',[s*.5,.24,.45],[s*.55,1.9,0],.1);
    mount.cylinder('dark',.2,.21,s*.55,1.9,0,'x');
    mount.cylinder('steel',.13,.23,s*.55,1.9,0,'x');
    for(let a=0;a<Math.PI*2;a+=Math.PI/3)mount.cylinder('edge',.021,.24,s*.55,1.9+Math.sin(a)*.16,Math.cos(a)*.16,'x',6);
  }
  yaw.add(mount.finish());
  const tilt=new THREE.Group();tilt.name='equipment-elevation';tilt.position.y=1.9;tilt.rotation.x=-.08;yaw.add(tilt);
  const antenna=equipmentArtKit('microwave-antenna','#a6a99c'),radius=1.68;
  // Exterior shape study, not an RF antenna specification.
  const profile=[];for(let i=0;i<=24;i++){const r=radius*i/24;profile.push(new THREE.Vector2(r,.11+.2*(r/radius)**2));}
  const face=new THREE.LatheGeometry(profile,64);face.rotateX(Math.PI/2);antenna.geometry('paint',face);
  const back=face.clone();back.translate(0,0,-.045);back.scale(-1,1,1);back.computeVertexNormals();antenna.geometry('edge',back);
  antenna.ring('edge',radius,.045,0,0,.31);
  for(let a=0;a<Math.PI*2;a+=Math.PI/12){const x=Math.cos(a),y=Math.sin(a);antenna.beam('edge',[x*.3,y*.3,.055],[x*radius,y*radius,.265],.045);}
  // Keep the rear enclosure between the trunnions, not through the right bearing.
  antenna.panel('paint',.72,.57,.48,0,0,-.18,.06);antenna.panel('dark',.64,.47,.02,0,0,-.432,.04);antenna.bolts(0,0,-.45,.55,.38);
  // The shell used to rotate through the fixed bearing housings. An explicit
  // moving cradle connects the pivot to the offset shell; do not merely float it.
  const dish=antenna.finish();dish.position.z=.4;tilt.add(dish);
  const cradle=equipmentArtKit('microwave-elevation-cradle','#969b8e');
  cradle.cylinder('steel',.10,1.2,0,0,0,'x');
  for(const x of [-.4,.4]){
    cradle.cylinder('steel',.13,.12,x,0,0,'x');
    cradle.beam('steel',[x,0,0],[x,0,.49],.09);
    cradle.panel('steel',.12,.28,.07,x,0,.49);
  }
  tilt.add(cradle.finish());
  root.userData={articulation:yaw.name,elevationNode:tilt.name,simulationReady:false,
    supportSystems:['equipment-container','power-interface'],articulationPreview:'azimuth-and-elevation',
    elevationCollision:{moving:'microwave-antenna',boxes:[
      {min:[-.68,1.68,-.22],max:[-.42,2.12,.22]},
      {min:[.42,1.68,-.22],max:[.68,2.12,.22]},
      ...[-1,1].flatMap(s=>[
        {start:[s*.5,.24,-.4],end:[s*.55,1.9,0],width:.19},
        {start:[s*.5,.24,.45],end:[s*.55,1.9,0],width:.1},
      ]),
    ]}};return root;
}
