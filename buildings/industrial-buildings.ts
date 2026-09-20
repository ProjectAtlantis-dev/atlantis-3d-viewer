import * as THREE from 'three';
import {serviceParts,finishServiceModel,gableRoof} from './civic-commerce.ts';
import {timberFacadeKit} from './timber-facade-kit.ts';
import {facilityDetailKit} from './facility-detail-kit.ts';
type Kit=ReturnType<typeof serviceParts>;
export const INDUSTRIAL_IDS=['greenland-water-infrastructure','greenland-district-heating-plant','greenland-power-plant','greenland-waterworks','greenland-waste-incinerator','greenland-fish-processing'];
function drum(k:Kit,mat:string,r:number,h:number,x:number,y:number,z:number){const g=new THREE.CylinderGeometry(r,r,h,32);g.translate(x,y,z);k.geometry(mat,g);}
function pipe(k:Kit,points:number[][],radius=.12){const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),24,radius,10,false);k.geometry('metal',g);}
/** Insulated panel envelope with real front openings and repeating metal joints. */
function hall(k:Kit,x:number,z:number,w:number,d:number,h:number,bays:number,gable=true){
  const f=timberFacadeKit(k).facade(x,z+d/2),openings=[];
  k.box('concrete',w+.5,.45,d+.5,x,.225,z);
  for(let i=0;i<bays;i++)openings.push({u:-w/2+w*(i+.5)/bays,bottom:.45,w:Math.min(3.4,w/bays-.8),h:3.7});
  f.boards(w,.45,u=>h+(gable?2.2*(1-Math.abs(u)/(w/2)):0),openings);
  for(const o of openings){
    f.part('reveal',o.w,o.h,.08,o.u,o.bottom+o.h/2,-.04);
    for(let y=.65;y<4.05;y+=.36)f.part('door',o.w-.12,.33,.09,o.u,y,.05);
    for(const side of [-1,1]){f.part('metal',.1,o.h+.15,.16,o.u+side*o.w/2,2.3,.12);f.part('safety',.12,.95,.12,o.u+side*(o.w/2+.25),.95,.65);}
    f.part('glass',o.w-.45,.35,.025,o.u,3.3,.115);
    f.part('sign',.3,.15,.18,o.u,4.5,.18);
  }
  for(const side of [-1,1]){
    const sf=timberFacadeKit(k).facade(x+side*w/2,z,side*Math.PI/2),windows=[];
    for(let u=-d/2+2;u<d/2-1;u+=4)windows.push({u,bottom:h-2,w:2.3,h:1.1});
    sf.boards(d,.45,()=>h,windows);for(const win of windows)sf.window(win,2);
  }
  const rear=timberFacadeKit(k).facade(x,z-d/2,Math.PI);rear.boards(w,.45,u=>h+(gable?2.2*(1-Math.abs(u)/(w/2)):0));
  if(gable){gableRoof(k,x,z,w+.7,d+.7,h, h+2.3);facilityDetailKit(k).seamRoof(x,z,w+.7,d+.7,h,h+2.3);}
  else{k.box('roof',w+.7,.18,d+.7,x,h+.1,z);for(const s of [-1,1])k.box('metal',w+.6,.35,.14,x,h+.26,z+s*d/2);}
  for(const sx of [-1,1])for(const sz of [-1,1])k.box('trim',.15,h-.45,.15,x+sx*w/2,(h+.45)/2,z+sz*d/2);
  // Large folded-panel joints, dark base flashing and real structural pilasters
  // make the factory envelope read differently from domestic timber siding.
  for(const s of [-1,1]){
    k.box('metal',.18,.35,d,x+s*(w/2+.08),.62,z);
    for(let u=-d/2+.35;u<d/2;u+=4){
      k.box('metal',.19,h-.45,.14,x+s*(w/2+.13),(h+.45)/2,z+u);
      k.box('sill',.22,.08,.25,x+s*(w/2+.14),h-.15,z+u);
    }
  }
}
function chimney(k:Kit,x:number,z:number,height:number){
  drum(k,'concrete',.9,.5,x,.25,z);drum(k,'metal',.4,height,x,height/2+.5,z);
  for(let y=2;y<height;y+=3){drum(k,'sill',.44,.1,x,y,z);k.box('metal',.5,.05,.05,x,y,z+.48);}
  for(const s of [-1,1])k.box('metal',.04,height,.04,x+s*.25,height/2,z+.5);
  for(let y=.6;y<height;y+=.3)k.box('metal',.5,.025,.035,x,y,z+.5);
  drum(k,'roof',.57,.12,x,height+.54,z);
}
function tank(k:Kit,x:number,z:number,r:number,h:number){
  drum(k,'concrete',r+.2,.35,x,.175,z);drum(k,'goods',r,h,x,h/2+.35,z);
  for(const y of [.5,h/2,h+.3])drum(k,'metal',r+.035,.08,x,y,z);
  const cap=new THREE.ConeGeometry(r,.5,32);cap.translate(x,h+.6,z);k.geometry('roof',cap);
  for(const s of [-1,1])k.box('metal',.04,h,.04,x+s*.25,h/2+.35,z+r+.12);
  for(let y=.6;y<h+.3;y+=.3)k.box('metal',.5,.03,.035,x,y,z+r+.12);
  const {ring}=facilityDetailKit(k);
  for(let a=0;a<Math.PI*2;a+=Math.PI/8){
    k.box('sill',.055,h-.1,.055,x+Math.cos(a)*(r+.015),h/2+.35,z+Math.sin(a)*(r+.015));
    for(const y of [.6,h/2,h+.25]){const bolt=new THREE.SphereGeometry(.055,6,4);bolt.translate(x+Math.cos(a)*(r+.065),y,z+Math.sin(a)*(r+.065));k.geometry('metal',bolt);}
  }
  ring('sill',x,h+.38,z,r+.06);
  for(const y of [h-.3,h-1.1,h-1.9])ring('metal',x,y,z+r+.4,.4,.025);
}
function ventBank(k:Kit,x:number,y:number,z:number,count:number){
  for(let i=0;i<count;i++){k.box('reveal',1.4,1.3,.12,x+i*1.8,y,z);for(let dy=-.55;dy<.6;dy+=.11)k.box('metal',1.45,.045,.22,x+i*1.8,y+dy,z+.08);}
}
export function createIndustrialModel(id:string){
  if(!INDUSTRIAL_IDS.includes(id))throw new Error(`Unknown industrial building ${id}`);
  const colors=['#5a8290','#904e3d','#617170','#628b91','#67767e','#d1d8d3'];
  const k=serviceParts(id,colors[INDUSTRIAL_IDS.indexOf(id)]);
  let feature='';
  if(id==='greenland-water-infrastructure'){
    feature='water';hall(k,-4,0,7,8,4.8,1);tank(k,4,-1,2.4,5.8);tank(k,9,-1,1.8,4.5);
    pipe(k,[[4,1,1.4],[4,1,3],[0,1,3],[-.5,1,1]]);pipe(k,[[9,.9,1],[9,.9,3],[4,.9,3]]);
    k.box('concrete',5,.2,2,6.5,.1,3.5);k.box('metal',.8,.8,.6,-1,1.1,3.8);
  }else if(id==='greenland-district-heating-plant'){
    feature='heating';hall(k,-3,0,18,12,7,3);hall(k,9,-1,6,8,4.5,1,false);chimney(k,-10,-7.5,17);
    tank(k,10,-8,1.5,6);tank(k,14,-8,1.5,6);
    for(const z of [6.7,7.3])pipe(k,[[-10,.9,z],[-8,1.5,z],[9,1.5,z],[10,.5,z]]);
    ventBank(k,-7,5.6,6.12,4);
  }else if(id==='greenland-power-plant'){
    feature='power';hall(k,0,0,24,15,8,4,false);
    for(let i=0;i<4;i++){
      const x=-9+i*6;chimney(k,x,-8.6,11+i%2);
      k.box('metal',3.6,1.1,4,x,8.75,0);ventBank(k,x-1,8.85,2.1,2);
      k.box('concrete',3.5,.2,3.5,x,.1,10);k.box('goods',2.8,1.5,2.4,x,.95,10);
      for(let u=-1.2;u<1.3;u+=.2)k.box('metal',.035,1.4,2.7,x+u,1,10);
    }
  }else if(id==='greenland-waterworks'){
    feature='waterworks';hall(k,-6,0,12,16,6.5,2);hall(k,5,-5,8,6,4.5,1,false);
    for(const z of [2,9]){
      // Open concrete basin wall; water lies below the coping, not over a solid cylinder.
      const wall=new THREE.CylinderGeometry(3.15,3.15,1.35,48,1,true);wall.translate(6,.675,z);k.geometry('concrete',wall);
      const inner=new THREE.CylinderGeometry(2.93,2.93,1.35,48,1,true);inner.scale(-1,1,1);inner.translate(6,.675,z);k.geometry('concrete',inner);
      drum(k,'glass',2.93,.035,6,1.08,z);
      const {ring}=facilityDetailKit(k);ring('concrete',6,1.34,z,3.04,.12);
      for(const y of [1.85,2.35])ring('metal',6,y,z,3.14,.026);
      for(let a=0;a<Math.PI*2;a+=Math.PI/12){
        k.box('metal',.045,1.05,.045,6+Math.cos(a)*3.14,1.85,z+Math.sin(a)*3.14);
        k.box('metal',.16,.045,.16,6+Math.cos(a)*3.14,1.38,z+Math.sin(a)*3.14);
      }
      drum(k,'metal',.32,.65,6,1.93,z);drum(k,'goods',.24,.4,6,2.46,z);
      k.box('metal',6.4,.15,.65,6,1.6,z);
      for(const side of [-1,1]){k.box('metal',6.4,.05,.05,6,2.4,z+side*.32);for(let x=3;x<=9;x++)k.box('metal',.04,.8,.04,x,2,z+side*.32);}
      pipe(k,[[3,.8,z],[1,.8,z],[0,.8,z-2]]);
      for(let i=0;i<9;i++)k.box('metal',.27,.07,1,9.5+i*.27,1.55-i*.18,z);
      for(const s of [-1,1]){
        k.beam('metal',[9.4,2.5,z+s*.5],[11.8,1,z+s*.5],.045);
        k.beam('metal',[9.4,1.45,z+s*.46],[11.8,.04,z+s*.46],.09);
        for(const [x,y] of [[9.5,1.55],[11.65,.12]])k.box('metal',.045,.94,.045,x,y+.47,z+s*.5);
      }
    }
    // Glazed operator entrance with a slim folded canopy, separate from loading shutters.
    k.box('roof',4.3,.14,2.5,-9,3.35,9.2);
    for(const x of [-10.9,-7.1])k.box('metal',.12,3,.12,x,1.85,10.2);
    k.box('concrete',4.5,.35,2.7,-9,.175,9.2);
  }else if(id==='greenland-waste-incinerator'){
    feature='incinerator';hall(k,0,0,23,17,10,3,false);hall(k,16,-2,8,11,6,1);
    chimney(k,-10,-10,24);chimney(k,-6,-10,21);
    k.box('metal',17,.3,5,0,11,0);for(const s of [-1,1])k.box('goods',3,3,3,s*5,11.8,0);
    // Enclosed loading canopy, storage skips and ramp apron distinguish the service side.
    k.box('roof',18,.15,6,0,5.3,11);for(const x of [-8,8])k.box('metal',.18,5,.18,x,2.5,13.5);
    for(const x of [-6,0,6]){k.box('goods',4,1.8,2.5,x,.9,16);for(let u=-1.8;u<2;u+=.45)k.box('metal',.06,1.8,.07,x+u,.9,17.28);}
  }else{
    feature='fish';hall(k,-4,0,30,15,7,5);hall(k,16,-2,9,11,4.8,2,false);
    k.box('concrete',29,1.05,3,-4,.525,9.1);k.box('roof',29,.16,4,-4,5.3,9);
    for(let x=-16;x<10;x+=5){k.box('rubber',1.6,.12,1.9,x,1.12,9.2);for(const side of [-1,1])k.box('rubber',.25,.9,.2,x+side*.9,.6,10.65);}
    for(const z of [-5,0,5]){k.box('metal',1,2.3,2,21.1,2,z);ventBank(k,20.8,2,z+1.04,1);}
    for(const x of [-10,-4,2]){k.box('goods',1.1,.65,.8,x,1.4,9.7);k.box('trim',1.2,.08,.9,x,1.78,9.7);}
    for(let y=.15;y<1.05;y+=.17)k.box('concrete',2,y,.3,-18,y/2,11.8-y);
  }
  return finishServiceModel(k,id,feature,'Original industrial typology; authored architectural and visual equipment details, not a measured facility or engineering design.');
}
