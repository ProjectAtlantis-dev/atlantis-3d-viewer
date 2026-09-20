import * as THREE from 'three';
import {serviceParts,finishServiceModel,gableRoof} from './civic-commerce.ts';
import {timberFacadeKit,type FacadeOpening} from './timber-facade-kit.ts';
type Kit=ReturnType<typeof serviceParts>;
const SOURCE='https://sermersooq2028.gl/media/2349/1c3_kpt_dk.pdf';

function stairs(k:Kit,x:number,z:number,w:number,h:number){
  const n=Math.ceil(h/.16);
  for(let i=0;i<n;i++)k.box('concrete',w,h*(n-i)/n,.32,x,h*(n-i)/n/2,z+i*.32);
  for(const s of [-1,1]){
    k.beam('metal',[x+s*w/2,h+1,z],[x+s*w/2,1,z+n*.32],.045);
    for(let i=0;i<=n;i+=2)k.box('metal',.035,1,.035,x+s*w/2,h*(n-i)/n+.5,z+i*.32);
  }
}
function entrance(k:Kit,x:number,z:number,h=.5,w=2.4){
  k.box('glass',w,2.5,.06,x,h+1.25,z);
  for(const u of [-w/2,0,w/2])k.box('metal',.065,2.6,.16,x+u,h+1.3,z+.08);
  for(const y of [h,h+2.6])k.box('metal',w+.1,.07,.16,x,y,z+.08);
  for(const s of [-1,1])k.box('metal',.025,.4,.06,x+s*.12,h+1.15,z+.2);
  k.box('roof',w+1.2,.14,1.5,x,h+2.9,z+.55);
  stairs(k,x,z+.25,w+.4,h);
}
function flatRoof(k:Kit,x:number,z:number,w:number,d:number,y:number){
  k.box('roof',w+.24,.15,d+.24,x,y,z);
  for(const s of [-1,1]){
    k.box('metal',w+.38,.25,.14,x,y+.13,z+s*d/2);
    k.box('metal',.14,.25,d+.38,x+s*w/2,y+.13,z);
  }
  for(let zz=-d/2+.6;zz<d/2;zz+=1.4)k.box('roof',w-.2,.02,.025,x,y+.09,z+zz);
}
function finish(k:Kit,id:string,feature:string,reference:string){
  const root=finishServiceModel(k,id,feature,reference);
  const glass=root.getObjectByName('glass') as THREE.Mesh;
  if(glass){const m=glass.material as THREE.MeshStandardMaterial;m.transparent=true;m.opacity=.38;m.depthWrite=false;m.metalness=.02;}
  return root;
}
function roofWindows(k:Kit,x:number,z:number,y:number,w:number,d:number){
  k.box('metal',w,.25,d,x,y,z);k.box('glass',w-.18,.035,d-.18,x,y+.145,z);
  for(let xx=-w/2+.7;xx<w/2;xx+=.7)k.box('metal',.035,.04,d-.14,x+xx,y+.17,z);
}

/** The court's extension is a documented proposal, not an assertion of its as-built state. */
export function createNuukCourtModel(){
  const k=serviceParts('Nuuk_Court_Extension_Study','#b59b6d'),{facade}=timberFacadeKit(k);
  for(const [cx,cz,d] of [[-7.5,-1,25],[7.5,0,29]]){
    const w=12,eave=7.2,ridge=11.3,frontZ=cz+d/2;
    k.box('concrete',w+.35,.6,d+.35,cx,.3,cz);
    const front=facade(cx,frontZ),windows:FacadeOpening[]=[
      {u:-3.5,bottom:1.05,w:1.05,h:1.25},{u:1.8,bottom:1.1,w:1.4,h:2.05},
      {u:-1.2,bottom:4.25,w:1.7,h:1.6},{u:3.5,bottom:4.2,w:1.05,h:1.15},
      {u:-2.9,bottom:7.3,w:.95,h:1.25},{u:.6,bottom:8.3,w:1.3,h:1.6},{u:3,bottom:7.55,w:.7,h:.85},
    ];
    front.boards(w,.6,u=>ridge-Math.abs(u)/6*(ridge-eave),windows);
    for(const o of windows){front.window(o,1);if(o.w>1.2){front.part('goods',o.w*.75,o.h,.09,o.u-o.w*.9,o.bottom+o.h/2,.15);for(let y=o.bottom+.08;y<o.bottom+o.h;y+=.1)front.part('metal',o.w*.7,.015,.03,o.u-o.w*.9,y,.205);}}
    for(const s of [-1,1]){
      const side=facade(cx+s*6,cz,s*Math.PI/2),openings:FacadeOpening[]=[];
      for(const y of [1.25,4.5])for(let u=-d/2+2;u<d/2-1;u+=3)openings.push({u,bottom:y,w:1.25,h:1.65});
      side.boards(d,.6,()=>eave,openings);
      for(const o of openings){side.window(o);side.part('goods',.67,1.65,.09,o.u+1,o.bottom+.825,.15);}
      k.box('metal',.08,6.6,.08,cx+s*6.17,3.9,cz-d/2+.25);
    }
    const rear=facade(cx,cz-d/2,Math.PI),back=[{u:0,bottom:.6,w:2.2,h:2.6},{u:0,bottom:5,w:2.4,h:1.5}];
    rear.boards(w,.6,u=>ridge-Math.abs(u)/6*(ridge-eave),back);back.forEach(o=>rear.window(o,2));
    gableRoof(k,cx,cz,w+.55,d+.55,eave-.02,ridge+.1);
    // Small roof vents follow the gable, keeping the silhouette legible at distance.
    for(const zz of [-5,1,7]){k.box('metal',.35,.65,.35,cx+2.5,9.9,cz+zz);k.box('roof',.5,.08,.5,cx+2.5,10.26,cz+zz);}
  }
  // Recessed connective lobby leaves the paired gables as the principal street elevation.
  k.box('concrete',3,.6,9,0,.3,-4);
  k.box('roomFloor',3,.06,9,0,.64,-4);flatRoof(k,0,-4,3,9,3.7);
  entrance(k,0,.5,.6,2.5);
  k.box('roomWall',2.9,3,.1,0,2.1,-8.5);
  // Exterior stair on the west gable as in the proposal image.
  for(let i=0;i<20;i++)k.box('metal',.3,.08,1.25,-12.5+i*.3,.75+i*.17,12.4);
  for(const z of [11.77,13.03]){
    k.beam('metal',[-12.65,.6,z],[-6.5,4,z],.12);
    k.beam('metal',[-12.65,1.7,z],[-6.5,5.1,z],.045);
    for(let i=0;i<20;i+=2)k.box('metal',.035,1,.035,-12.5+i*.3,1.3+i*.17,z);
  }
  k.box('metal',1.5,.12,1.8,-6.2,4.05,12.4);
  const root=finish(k,'greenland-district-court','court',`${SOURCE} — PDF page 28, figure 8: proposed B-2121 extension; proportions and hidden elevations inferred.`);
  (root.getObjectByName('goods') as THREE.Mesh).material=new THREE.MeshStandardMaterial({name:'Court_Red_Shutters',color:'#923e37',roughness:.8});
  return root;
}

export function createNuukEducationModel(){
  const k=serviceParts('Nuuk_College_Ribbon_Window_Study','#315e93'),{facade}=timberFacadeKit(k);
  k.box('concrete',28.4,.5,15.4,0,.25,0);
  // Paired horizontal teaching-room ribbons reference B-1655, not residential punched-window rows.
  for(const s of [-1,1]){
    const f=facade(0,s*7.5,s===1?0:Math.PI),windows:FacadeOpening[]=[];
    for(const bottom of [1.25,4.65])for(const u of [-9.5,-3.1,3.1,9.5]){if(s===1&&bottom===1.25&&u>0)continue;windows.push({u,bottom,w:5.4,h:1.55});}
    const openings=s===1?[...windows,{u:7,bottom:.5,w:3.2,h:2.6}]:windows;
    f.boards(28,.5,()=>7.4,openings);windows.forEach(o=>f.window(o,4));
    for(const y of [1.12,2.91,4.52,6.31])f.part('trim',27.8,.12,.21,0,y,.04);
    for(let x=-13.8;x<14;x+=1.4)f.part('metal',.025,.65,.035,x,3.72,.09);
  }
  for(const s of [-1,1]){const f=facade(s*14,0,s*Math.PI/2);const o=[{u:0,bottom:1.2,w:7,h:1.6},{u:0,bottom:4.6,w:7,h:1.6}];f.boards(15,.5,()=>7.4,o);o.forEach(w=>f.window(w,5));}
  flatRoof(k,0,0,28.5,15.5,7.48);
  // Offset entrance vestibule and broad weather-protected stair.
  k.box('concrete',7,.5,3.5,7,.25,9.1);
  entrance(k,7,10.8,.5,3.2);
  for(const x of [3.5,10.5])k.box('glass',.045,2.8,3.3,x,1.95,9.1);
  flatRoof(k,7,9.1,7.25,3.75,3.55);
  for(const x of [3.5,10.5])k.box('trim',.13,2.9,.13,x,1.95,10.75);
  // Detailed roof plant behind a ribbed acoustic screen, not isolated boxes.
  roofWindows(k,-6,0,7.65,5,2.8);
  k.box('metal',4,1.1,3,7,8.2,-1.8);
  for(let x=4.5;x<9.7;x+=.18)k.box('cladding',.07,1.55,.12,x,8.32,0);
  for(const x of [-12.5,12.5])k.box('metal',.08,7,.08,x,4,-7.7);
  k.box('sign',2.4,.45,.09,7,3.04,10.88);
  return finish(k,'greenland-education-institution','education',`${SOURCE} — PDF page 24, B-1655 photograph. Blue cladding and ribbon glazing referenced; entrance, roof equipment, dimensions and hidden elevations inferred.`);
}

export function createCivicTownHallModel(){
  const k=serviceParts('Council_Hall_And_Civic_Office','#d1c7b1'),{facade}=timberFacadeKit(k);
  // Tall civic office with a separate low council chamber and sheltered courtyard.
  k.box('concrete',23,.6,12, -5,.3,0);
  for(const s of [-1,1]){
    const f=facade(-5,s*6,s===1?0:Math.PI),windows:FacadeOpening[]=[];
    for(let level=0;level<3;level++)for(let u=-9;u<=9;u+=3){if(s===1&&level===0&&u>=6)continue;windows.push({u,bottom:1.2+level*3.1,w:1.9,h:2});}
    const openings=s===1?[...windows,{u:8,bottom:.6,w:2.5,h:2.6}]:windows;
    f.boards(22,.6,()=>10.1,openings);windows.forEach(w=>f.window(w,2));
    // Deep fins and horizontal floor edges give this institutional facade its own proportions.
    for(let u=-10.5;u<11;u+=3)f.part('trim',.13,9.5,.5,u,5.35,.18);
    for(const y of [.7,3.65,6.75,9.9])f.part('trim',22,.14,.42,0,y,.11);
  }
  for(const s of [-1,1]){const f=facade(-5+s*11,0,s*Math.PI/2);const o=[1.2,4.3,7.4].map(bottom=>({u:0,bottom,w:3.6,h:2}));f.boards(12,.6,()=>10.1,o);o.forEach(w=>f.window(w,3));}
  flatRoof(k,-5,0,22.4,12.4,10.2);
  // Council chamber sits beyond the office end with a glazed public foyer in front.
  k.box('concrete',10,.6,13,11,.3,-.5);
  for(const s of [-1,1]){
    const f=facade(11+s*5,-.5,s*Math.PI/2),o=[{u:0,bottom:1,w:8,h:3.2}];
    f.boards(13,.6,()=>5.9,o);f.window(o[0],5);
  }
  const face=facade(11,6),glass={u:0,bottom:.6,w:8,h:4.1};face.boards(10,.6,()=>5.9,[glass]);face.window(glass,6);
  const back=facade(11,-7,Math.PI);back.boards(10,.6,()=>5.9);
  flatRoof(k,11,-.5,10.4,13.4,6);
  for(let x=6.3;x<16;x+=.32)k.box('wood',.075,4.7,.32,x,3.1,6.35);
  // Open central entrance canopy aligned with the joining line, not covering windows.
  k.box('concrete',6,.6,4,3,.3,8);entrance(k,3,6.12,.6,2.5);
  k.box('roof',7,.16,4.5,3,3.8,8);
  for(const x of [0,6])k.box('metal',.13,3.2,.13,x,2.2,10);
  for(const x of [-14,-11,-8]){k.box('metal',.06,8,.06,x,4,9);k.box('concrete',.45,.2,.45,x,.1,9);}
  for(const x of [9,13]){k.box('concrete',2,.55,1,x,.275,9.5);for(let z=9.08;z<9.95;z+=.12)k.box('wood',2.1,.06,.1,x,.6,z);}
  roofWindows(k,-5,0,10.4,6,3);
  return finish(k,'greenland-town-hall','townhall','Original Nordic civic typology: council chamber and municipal office. Not a claim to reproduce Nuuk town hall or surveyed dimensions.');
}

export function createCommunityPoliceModel(){
  const k=serviceParts('Community_Police_And_Service_Garage','#516d80'),{facade}=timberFacadeKit(k);
  k.box('concrete',18.4,.6,12.4,-4,.3,0);
  for(const s of [-1,1]){
    const f=facade(-4,s*6,s===1?0:Math.PI),openings:FacadeOpening[]=[];
    for(const u of [-6,-2,2,6])openings.push({u,bottom:1.3,w:2.4,h:1.65});
    if(s===1){openings.splice(1,1);openings.push({u:-2,bottom:.6,w:2.4,h:2.5});}
    f.boards(18,.6,u=>7.9-Math.abs(u)/9*3.5,openings);
    openings.forEach(o=>{if(o.h<2)f.window(o,2);});
  }
  for(const s of [-1,1]){const f=facade(-4+s*9,0,s*Math.PI/2);const o=[-3,2].map(u=>({u,bottom:1.3,w:2.1,h:1.65}));f.boards(12,.6,()=>4.4,o);o.forEach(w=>f.window(w,2));}
  gableRoof(k,-4,0,18.6,12.6,4.38,8);
  entrance(k,-6,6.02,.6,2.4);
  // Garage is separate, with two sectional doors and a screened service court.
  k.box('concrete',8,.4,10,9,.2,-1);
  for(const s of [-1,1])k.box('cladding',.18,3.8,10,9+s*4,2.3,-1);
  k.box('cladding',8,3.8,.18,9,2.3,-6);flatRoof(k,9,-1,8.4,10.4,4.3);
  for(const x of [7,11]){
    for(const xx of [-1.7,1.7])k.box('trim',.16,3.8,.23,x+xx,2.3,4);
    for(let y=.6;y<3.9;y+=.35)k.box('door',3.2,.325,.12,x,y,4.04);
    k.box('glass',2.65,.35,.03,x,2.35,4.12);
    k.box('safety',.1,.7,.1,x-1.8,.75,4.8);
  }
  for(let x=5.2;x<13;x+=.18)k.box('wood',.07,1.8,.08,x,1.3,-8);
  for(const x of [5.2,9,13])k.box('metal',.08,2,.08,x,1.3,-8);
  k.box('sign',2,.5,.09,-6,3.85,6.14);
  for(const x of [-11.5,3.5]){k.box('metal',.08,3.8,.08,x,2.5,-6.2);k.box('roof',.6,.13,.5,x,4.5,-6.2);}
  return finish(k,'greenland-police-station','police','Original community-police typology; architectural visual study with public entrance and service garage, not a real operational facility layout.');
}
