import * as THREE from 'three';
import {serviceParts,finishServiceModel,gableRoof} from './civic-commerce.ts';
import {timberFacadeKit,type FacadeOpening} from './timber-facade-kit.ts';
import {facilityDetailKit} from './facility-detail-kit.ts';
type Kit=ReturnType<typeof serviceParts>;
function wing(k:Kit,x:number,z:number,w:number,d:number,levels:number,pitch:boolean,largeGlass=false,doorU=0,sideDoor?:{side:number;u:number},balconyDoors=false){
  const {facade}=timberFacadeKit(k),h=.5+levels*3;
  k.box('concrete',w+.3,.5,d+.3,x,.25,z);
  for(const s of [-1,1]){
    const f=facade(x,z+s*d/2,s===1?0:Math.PI),openings:FacadeOpening[]=[];
    for(let l=0;l<levels;l++)for(let u=-w/2+1.8;u<w/2-1;u+=3.2){if(s===1&&l===0&&Math.abs(u-doorU)<2.2)continue;const fullHeight=balconyDoors&&s===1&&l>0;openings.push({u,bottom:(fullHeight?.5:.9)+l*3,w:largeGlass?2.7:1.8,h:fullHeight?2.6:largeGlass?2.25:1.7});}
    const cuts=s===1?[...openings,{u:doorU,bottom:.5,w:1.5,h:2.5}]:openings;
    f.boards(w,.5,u=>h+(pitch?2.9*(1-Math.abs(u)/(w/2)):0),cuts);openings.forEach(o=>f.window(o,2));
    if(s===1){f.part('glass',1.38,2.4,.04,doorU,1.75);for(const u of [-.75,.75])f.part('trim',.1,2.6,.15,doorU+u,1.75,.05);f.part('metal',.025,.35,.05,doorU+.5,1.7,.12);}
  }
  for(const s of [-1,1]){
    const f=facade(x+s*w/2,z,s*Math.PI/2),openings:FacadeOpening[]=[];
    const hasDoor=sideDoor?.side===s;
    for(let l=0;l<levels;l++)for(let u=-d/2+1.8;u<d/2-1;u+=3.2){if(hasDoor&&l===0&&Math.abs(u-sideDoor!.u)<1.8)continue;openings.push({u,bottom:.9+l*3,w:1.8,h:1.7});}
    const cuts=hasDoor?[...openings,{u:sideDoor!.u,bottom:.5,w:1.5,h:2.5}]:openings;
    f.boards(d,.5,()=>h,cuts);openings.forEach(o=>f.window(o,2));
  }
  if(pitch)gableRoof(k,x,z,w+.6,d+.6,h-.025,h+3);
  else{
    k.box('roof',w+.4,.16,d+.4,x,h+.1,z);
    for(const s of [-1,1]){k.box('metal',w+.5,.3,.15,x,h+.2,z+s*d/2);k.box('metal',.15,.3,d+.5,x+s*w/2,h+.2,z);}
  }
  for(const s of [-1,1])k.box('metal',.07,h-.5,.07,x+s*(w/2+.15),(h+.5)/2,z-d/2+.2);
}
function glassLink(k:Kit,x:number,z:number,w:number,d:number,height=3.3){
  k.box('concrete',w,.5,d,x,.25,z);k.box('roomFloor',w-.1,.05,d-.1,x,.53,z);
  for(const s of [-1,1]){
    k.box('glass',w-.1,height-.5,.04,x,(height+.5)/2,z+s*d/2);
    for(let u=-w/2;u<=w/2;u+=1.2)k.box('metal',.06,height-.5,.1,x+u,(height+.5)/2,z+s*d/2);
    k.box('glass',.04,height-.5,d-.1,x+s*w/2,(height+.5)/2,z);
  }
  k.box('roof',w+.6,.14,d+.6,x,height+.1,z);
}
function rail(k:Kit,x:number,z:number,w:number,y:number){
  k.box('metal',w,.05,.05,x,y+1,z);
  for(let u=-w/2;u<=w/2;u+=.16)k.box('metal',.025,.9,.025,x+u,y+.5,z);
}
function ramp(k:Kit,x:number,z:number,w:number,d:number){
  // Walkable sloping slab, not a level box pretending to be an access ramp.
  k.quad('concrete',[[x-w/2,.05,z+d],[x+w/2,.05,z+d],[x+w/2,.5,z],[x-w/2,.5,z]]);
  for(const s of [-1,1]){
    k.beam('metal',[x+s*w/2,1.5,z],[x+s*w/2,1.05,z+d],.045);
    for(let t=0;t<=1;t+=.2)k.box('metal',.04,1,.04,x+s*w/2,1-.45*t,z+d*t);
  }
}
function finish(k:Kit,id:string,feature:string){
  const root=finishServiceModel(k,id,feature,'Original Greenland-inspired architecture; inferred dimensions and layout. Not a measured reconstruction or operational facility plan.');
  const glass=root.getObjectByName('glass') as THREE.Mesh;
  if(glass){const m=glass.material as THREE.MeshStandardMaterial;m.transparent=true;m.opacity=.38;m.depthWrite=false;m.metalness=.03;}
  return root;
}
export function createHarbourHotelModel(){
  const k=serviceParts('Harbour_Hotel_Terraced_Lodge','#914a3a');
  wing(k,-5,0,22,12,4,false,true,0,undefined,true);wing(k,11,-1,10,10,2,true,true);
  // Individual recessed-looking balcony bays with end screens, not a single rail across windows.
  for(let level=1;level<4;level++)for(const x of [-14.2,-11,-7.8,-4.6,-1.4,1.8]){
    const y=.5+level*3;k.box('concrete',2.9,.14,1.65,x,y,6.65);rail(k,x,7.4,2.9,y);
    for(const s of [-1,1])k.box('wood',.06,1.35,1.5,x+s*1.45,y+.75,6.65);
  }
  glassLink(k,-3,8.4,10,4.8,3.3);ramp(k,-3,10.8,2.4,6);
  // Entrance lounge interiors and roof terrace shelter.
  for(const x of [-6,-1]){k.box('wood',1.6,.1,.8,x,1.15,8.5);k.box('curtain',1.8,.6,.65,x,.85,7.4);}
  k.box('wood',9,.1,4,10,.56,7);
  for(let x=6;x<=14;x+=2)for(const z of [5.2,8.8])k.box('metal',.08,2.8,.08,x,1.95,z);
  for(let x=5.6;x<14.5;x+=.28)k.box('wood',.07,.12,4,x,3.38,7);
  for(const x of [7,11]){k.box('wood',1.5,.08,.8,x,1.3,7);for(const s of [-1,1])k.box('metal',.045,.7,.045,x+s*.6,.95,7);}
  k.box('sign',3,.45,.09,-3,2.9,10.88);
  return finish(k,'greenland-hotel','hotel');
}
export function createSettlementHostelModel(){
  const k=serviceParts('Settlement_Hostel_And_Common_Room','#507c90');
  wing(k,-4,0,14,11,2,true,false,5.5,undefined,true);wing(k,7.2,-1,8,9,1,true);
  // A screened covered entrance is a separate weather vestibule beside the sleeping wing.
  glassLink(k,1.5,6.9,4,2.8,3.2);ramp(k,1.5,8.3,1.8,6);
  k.box('wood',12,.12,2.3,-4,3.54,6.45);rail(k,-4,7.55,12,3.54);
  for(const x of [-9.8,1.8])k.box('metal',.08,3,.08,x,2,7.4);
  k.box('metal',.045,1,2.2,1.8,4.08,6.45);
  // Straight stair terminates at the gallery's open west end. The former flight
  // ended behind the gallery, leaving no connection to its landing.
  const steps=22,run=.30,rise=3.6/steps;
  for(let i=0;i<steps;i++)k.box('metal',run,.07,1.2,-16.45+i*run,rise*(i+1)-.035,6.45);
  for(const z of [5.85,7.05]){
    k.beam('metal',[-16.6,1.02,z],[-10,4.6,z],.045);
    k.beam('metal',[-16.6,.06,z],[-10,3.49,z],.12);
    for(let i=0;i<steps;i+=3)k.box('metal',.045,1,.045,-16.45+i*run,rise*(i+1)+.5,z);
  }
  k.box('concrete',1.2,.10,1.7,-17.1,.05,6.45);
  for(const x of [6,9]){k.box('wood',2,.1,.7,x,1.2,5);for(const s of [-1,1])k.box('wood',2,.08,.3,x,.85,5+s*.7);}
  k.box('sign',1.8,.4,.1,1.5,2.75,8.36);
  return finish(k,'greenland-hostel','hostel');
}
export function createCourtyardElderCareModel(){
  const k=serviceParts('Single_Level_Courtyard_Care_Home','#9a7250');
  // Single-level bedrooms around an open courtyard; no inaccessible stacked bedroom wings.
  wing(k,-11,0,8,20,1,true,true,0,{side:1,u:-6.5});wing(k,11,0,8,20,1,true,true,0,{side:-1,u:6.5});
  glassLink(k,0,-7,14,6,3.4);
  glassLink(k,0,6.5,14,7,3.4);ramp(k,0,10,2.4,7);
  // Sheltered perimeter walk, raised planters and frequent seated resting places.
  for(const s of [-1,1]){
    k.box('wood',2.4,.1,12,s*5.8,.55,0);
    for(const z of [-4,0,4]){k.box('wood',2,.06,.55,s*4.8,.98,z);for(const u of [-.7,.7])k.box('metal',.04,.4,.4,s*4.8+u,.76,z);}
  }
  for(const z of [-2.8,2.8]){
    k.box('concrete',4,.65,1.3,0,.325,z);k.box('roomWall',3.75,.05,1.05,0,.68,z);
    for(let x=-1.6;x<1.8;x+=.5){const g=new THREE.IcosahedronGeometry(.27,1);g.scale(1,.55,1);g.translate(x,.87,z);k.geometry('goods',g);}
  }
  // Glazed communal dining room has real furniture and circulation space.
  for(const x of [-4,0,4]){k.box('wood',1.8,.09,1,x,1.23,6.4);for(const s of [-1,1])k.box('curtain',1.7,.5,.5,x,.83,6.4+s*.9);}
  return finish(k,'greenland-elder-care','elder');
}
export function createRegionalHospitalModel(){
  const k=serviceParts('Regional_Hospital_Clinical_Pavilions','#c5d1cf');
  wing(k,-8,-2,22,14,3,false,true);wing(k,13,-4,12,10,2,false);
  glassLink(k,7,-2,8,8,5.8);
  // Wide public arrival hall and separately identifiable covered ambulance bay.
  glassLink(k,-8,7.6,16,5.2,4);ramp(k,-8,10.2,3,8);
  k.box('concrete',9,.2,8,13,.1,7);k.box('roof',9.6,.18,8.6,13,4.6,7);
  for(const x of [8.6,17.4])for(const z of [3.2,10.8])k.box('metal',.16,4.4,.16,x,2.4,z);
  for(const x of [10.5,15.5])k.box('safety',.12,.8,.12,x,.6,10.6);
  // Shading blades follow the clinical wing floor bands; glazed connectors remain visually separate.
  for(const y of [3.3,6.3,9.3])k.box('metal',22.5,.14,.9,-8,y,5.4);
  for(let x=-17.5;x<2;x+=3.2)k.box('trim',.12,8.7,.6,x,4.95,5.15);
  // Screened rooftop plant, access hatches, and vents are modeled as assemblies.
  for(const x of [-13,-6]){k.box('metal',3.4,.9,3,x,10.1,-2);for(let u=-1.4;u<1.5;u+=.2)k.box('reveal',.06,.7,.03,x+u,10.1,-.48);}
  for(let x=-17;x<0;x+=.22)k.box('cladding',.08,1.4,.1,x,10.3,1.3);
  k.box('sign',3,.6,.12,13,4.05,11.36);
  k.box('goods',.14,.45,.04,13,4.05,11.44);k.box('goods',.45,.14,.04,13,4.05,11.44);
  const details=facilityDetailKit(k);
  // Deep horizontal cassette joints and end-wall fins articulate the clinical wings.
  for(const [cx,cz,w,d,h] of [[-8,-2,22,14,9.5],[13,-4,12,10,6.5]]){
    for(let y=3.5;y<h;y+=3)for(const s of [-1,1]){
      k.box('metal',w,.10,.16,cx,y,cz+s*(d/2+.14));
      k.box('metal',.16,.10,d,cx+s*(w/2+.14),y,cz);
    }
    for(const s of [-1,1]){
      details.drain(cx+s*(w/2+.2),cz-d/2+.25,h);
      for(let z=cz-d/2+.4;z<cz+d/2;z+=3.2)k.box('metal',.35,h-.6,.09,cx+s*(w/2+.15),(h+.6)/2,z);
    }
    // Low parapet with coping, roof service walkway and screened equipment returns.
    for(let z=cz-d/2+.8;z<cz+d/2-.6;z+=.65)k.box('concrete',.9,.04,.60,cx-w/2+1,h+.21,z);
  }
  for(const x of [-17,-.5]){
    for(let z=-3.6;z<1.3;z+=.22)k.box('cladding',.10,1.4,.08,x,10.3,z);
  }
  // Real lobby furniture stays behind the glass, with a visible reception counter.
  k.box('wood',3.8,1.05,.8,-3.5,1.025,6.1);k.box('metal',4,.07,.95,-3.5,1.59,6.1);
  for(const x of [-13.5,-11,-8.5]){
    k.box('curtain',1.7,.22,.65,x,.95,8.4);k.box('curtain',1.7,.65,.13,x,1.25,8.1);
    for(const s of [-1,1])k.box('metal',.045,.35,.5,x+s*.65,.68,8.4);
  }
  for(const x of [-15,-1]){details.bench(x,12.1,2.4);details.planter(x,13.2,2.8,.85);}
  // Canopy soffit ribs and edge fascia keep the ambulance shelter from reading as a floating slab.
  for(let x=8.5;x<17.7;x+=.75)k.box('metal',.06,.20,8.4,x,4.4,7);
  for(const s of [-1,1])k.box('metal',9.6,.32,.10,13,4.55,7+s*4.3);
  return finish(k,'greenland-hospital','hospital');
}
