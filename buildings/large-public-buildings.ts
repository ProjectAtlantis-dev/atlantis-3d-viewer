import * as THREE from 'three';
import {serviceParts,finishServiceModel,gableRoof} from './civic-commerce.ts';
import {timberFacadeKit} from './timber-facade-kit.ts';
import {facilityDetailKit} from './facility-detail-kit.ts';
type Kit=ReturnType<typeof serviceParts>;
function glazedWall(k:Kit,x:number,z:number,w:number,h:number,bottom=.4){
  k.box('glass',w,h,.035,x,bottom+h/2,z);
  for(let u=-w/2;u<=w/2;u+=1.5)k.box('metal',.065,h,.12,x+u,bottom+h/2,z+.06);
  for(let y=bottom;y<=bottom+h;y+=1.5)k.box('metal',w,.055,.12,x,y,z+.06);
}
function complete(k:Kit,id:string,feature:string){
  const root=finishServiceModel(k,id,feature,'Original Greenland-inspired public architecture; inferred dimensions and non-operational visual details, not a real facility reconstruction.');
  const mesh=root.getObjectByName('glass') as THREE.Mesh;
  if(mesh){const m=mesh.material as THREE.MeshStandardMaterial;m.transparent=true;m.opacity=.32;m.depthWrite=false;m.metalness=.03;}
  return root;
}
export function createArcticSportsHallModel(){
  const k=serviceParts('Arctic_Sports_Hall_Arched_Timber','#4d6b79'),{facade}=timberFacadeKit(k);
  const width=28,depth=38,eave=6.5,rise=4.7;
  k.box('concrete',width+.5,.4,depth+.5,0,.2,0);k.box('wood',27.5,.06,37.5,0,.43,0);
  const roof=(x:number,z:number)=>[x,eave+rise*Math.sqrt(Math.max(0,1-(x/14.5)**2)),z];
  for(let i=0;i<48;i++){
    const a=-14.5+i*29/48,b=-14.5+(i+1)*29/48;
    k.quad('roof',[roof(a,-19.5),roof(a,19.5),roof(b,19.5),roof(b,-19.5)]);
  }
  for(let z=-19;z<=19;z+=1.9)for(let i=0;i<48;i++){
    const a=roof(-14.5+i*29/48,z),b=roof(-14.5+(i+1)*29/48,z);a[1]+=.025;b[1]+=.025;k.beam('metal',a,b,.028);
  }
  // Exposed timber bow trusses lie below the curved roof, rather than poking through it.
  for(let z=-18;z<=18;z+=6)for(let i=0;i<24;i++){
    const a=roof(-14+i*28/24,z),b=roof(-14+(i+1)*28/24,z);a[1]-=.3;b[1]-=.3;k.beam('wood',a,b,.19);
  }
  for(const s of [-1,1]){
    const f=facade(s*14,0,s*Math.PI/2),o=[-14,-7,0,7,14].map(u=>({u,bottom:4.6,w:5.4,h:1.35}));
    f.boards(38,.4,()=>eave,o);o.forEach(w=>f.window(w,4));
    for(let z=-18;z<19;z+=6)k.box('wood',.2,6.1,.2,s*13.85,3.45,z);
  }
  for(const s of [-1,1]){
    const f=facade(0,s*19,s===1?0:Math.PI),opening={u:0,bottom:.4,w:19,h:5.6};
    f.boards(28,.4,u=>eave+rise*Math.sqrt(Math.max(0,1-(u/14.5)**2)),[opening]);
    glazedWall(k,0,s*19,19,5.6);
    for(let i=0;i<24;i++){const a=roof(-14+i*28/24,s*19.2),b=roof(-14+(i+1)*28/24,s*19.2);k.beam('trim',a,b,.16);}
  }
  // Sport floor and spectator benches remain visible through the glazed gable.
  for(const s of [-1,1]){k.box('sign',.055,.012,26,s*8,.47,0);k.box('sign',16,.012,.055,0,.47,s*13);}
  k.box('sign',16,.012,.055,0,.47,0);
  for(let row=0;row<4;row++)for(const s of [-1,1])k.box('wood',1,.22,25,s*(10+row*.65),.55+row*.35,0);
  k.box('roof',12,.15,4.5,0,3.9,20.4);for(const x of [-5.5,5.5])k.box('metal',.14,3.5,.14,x,2.15,22.2);
  k.box('concrete',12,.4,4,0,.2,21);
  k.box('sign',4,.6,.1,0,6.7,19.15);
  return complete(k,'greenland-sports-hall','sports');
}
export function createArcticTerminalModel(){
  const k=serviceParts('Arctic_Passenger_Terminal','#a1ada9'),{facade}=timberFacadeKit(k);
  k.box('concrete',38,.4,17,0,.2,0);k.box('roomFloor',37.6,.06,16.6,0,.43,0);
  // Long glazed departure hall with a folded rising roof and deep landside canopy.
  const profile=(x:number)=>6.1+Math.abs(x)/19*1.6;
  for(const s of [-1,1]){
    const f=facade(0,s*8.5,s===1?0:Math.PI),o={u:0,bottom:.4,w:33,h:5.2};
    f.boards(38,.4,profile,[o]);glazedWall(k,0,s*8.5,33,5.2);
  }
  for(const s of [-1,1]){
    const f=facade(s*19,0,s*Math.PI/2),o=[{u:0,bottom:2.1,w:10,h:2.5}];f.boards(17,.4,()=>7.7,o);o.forEach(w=>f.window(w,6));
    const p=(x:number,z:number)=>[s*x,6.2+x/19*1.6,z];
    const points=[p(0,-9.2),p(19.7,-9.2),p(19.7,12),p(0,12)];
    k.quad('roof',s===1?points.reverse():points);
    for(let z=-9;z<12;z+=1.1)k.beam('metal',p(0,z),p(19.7,z),.06);
  }
  for(const x of [-16,-8,0,8,16]){k.box('wood',.2,6.1,.2,x,3.45,10.8);k.beam('wood',[x,4.4,10.8],[x,6.1+Math.abs(x)/19*1.6,8.2],.14);}
  // Modelled waiting furniture, check-in counters and luggage silhouettes are visual only.
  for(const z of [-4,0,4])for(const x of [-11,-5,1,7]){
    k.box('metal',3.3,.08,.65,x,.9,z);for(let u=-1.3;u<1.5;u+=.65){k.box('curtain',.55,.12,.62,x+u,.99,z);k.box('curtain',.55,.65,.1,x+u,1.3,z-.3);}
  }
  for(const x of [-12,-7,-2]){k.box('cladding',3,1.1,.85,x,.95,-6.7);k.box('wood',3.2,.09,1,x,1.55,-6.7);k.box('glass',.5,.32,.06,x,1.75,-6.7);}
  k.box('sign',5,.65,.12,0,5.95,8.65);
  for(const x of [-13,-6,6,13]){k.box('metal',.1,1,.1,x,.5,12.3);k.box('safety',.13,.12,.13,x,.8,12.3);}
  return complete(k,'greenland-terminal','terminal');
}
export function createTerracedInstitutionModel(){
  const k=serviceParts('Terraced_Institution_Pavilions','#766450'),{facade}=timberFacadeKit(k);
  const detail=facilityDetailKit(k);
  // Architectural massing only: deliberately no operational security infrastructure or circulation plan.
  for(const [cx,cz,w,d,h] of [[-12,0,10,21,6.5],[0,-7,10,16,6.5],[12,-2,10,20,6.5]]){
    k.box('concrete',w+.3,.5,d+.3,cx,.25,cz);
    for(const s of [-1,1]){
      const f=facade(cx,cz+s*d/2,s===1?0:Math.PI),o=[];
      for(const y of [1.2,4.2])for(const u of [-3,0,3]){if(s===1&&y===1.2&&u===0)continue;o.push({u,bottom:y,w:1.4,h:1.65});}
      f.boards(w,.5,()=>h,s===1?[...o,{u:0,bottom:.5,w:1.7,h:2.5}]:o);o.forEach(win=>f.window(win));
      if(s===1){f.part('glass',1.6,2.4,.04,0,1.75);for(const u of [-.85,.85])f.part('metal',.075,2.6,.15,u,1.75,.04);f.part('metal',.03,.4,.05,.6,1.75,.12);}
      // Deep folded-metal window hoods and vertical fins create a shadowed facade rhythm.
      for(const win of o){
        f.part('metal',win.w+.35,.10,.48,win.u,win.bottom+win.h+.13,.18);
        f.part('metal',.08,win.h+.2,.38,win.u-win.w/2-.12,win.bottom+win.h/2,.14);
      }
      f.part('metal',w,.15,.20,0,3.48,.12);
    }
    for(const s of [-1,1]){
      const f=facade(cx+s*w/2,cz,s*Math.PI/2),o=[];
      for(const y of [1.2,4.2])for(let u=-d/2+2;u<d/2-1;u+=3.2)o.push({u,bottom:y,w:1.3,h:1.65});
      f.boards(d,.5,()=>h,o);o.forEach(win=>{
        f.window(win);f.part('metal',win.w+.35,.10,.48,win.u,win.bottom+win.h+.13,.18);
        f.part('wood',.12,2.65,.32,win.u-1,win.bottom+1,.16);
      });
      f.part('metal',d,.15,.2,0,3.48,.12);
      k.box('metal',.14,.25,d+.3,cx+s*w/2,h+.15,cz);
    }
    k.box('roof',w+.3,.14,d+.3,cx,h+.06,cz);
    k.box('metal',2,.6,1.4,cx,h+.4,cz-2);
    for(let u=-.8;u<.9;u+=.15)k.box('reveal',.035,.45,.025,cx+u,h+.4,cz-1.28);
    for(const s of [-1,1])k.box('metal',w+.3,.25,.14,cx,h+.15,cz+s*d/2);
    // Raised longitudinal roof monitor breaks the blank slab without inventing a floor.
    k.box('reveal',3.8,.75,d*.56,cx,h+.45,cz);
    for(const s of [-1,1]){
      k.box('glass',.035,.55,d*.56-.16,cx+s*1.92,h+.45,cz);
      for(let u=-d*.28+.1;u<d*.28;u+=1.2)k.box('metal',.1,.65,.045,cx+s*1.94,h+.45,cz+u);
    }
    k.box('roof',4.2,.14,d*.56+.3,cx,h+.88,cz);
    for(const s of [-1,1])detail.drain(cx+s*(w/2+.12),cz-d/2+.3,h);
    for(let u=-w/2+.25;u<w/2;u+=.65)k.box('metal',.022,.035,d,cx+u,h+.15,cz);
  }
  // Low glazed connecting volumes make the stepped silhouette distinct from an apartment block.
  for(const x of [-6,6]){
    k.box('concrete',2,.5,8,x,.25,-5);glazedWall(k,x,-1,2,2.7,.5);glazedWall(k,x,-9,2,2.7,.5);k.box('roof',2.2,.15,8.2,x,3.35,-5);
  }
  k.box('concrete',8,.5,3,-12,.25,12);k.box('roof',8.5,.13,3.5,-12,3.5,12);
  for(const x of [-15.7,-8.3])k.box('metal',.12,3,.12,x,2,13.4);
  // Sheltered civic forecourt: articulated paving, timber screens and low seating.
  for(let x=-17;x<17;x+=1.2)for(let z=10.8;z<15;z+=1.2)
    k.box('concrete',1.17,.09,1.17,x,.045,z);
  for(const x of [-5,4,13]){detail.bench(x,13.5,2.7);detail.planter(x,14.4,3.2,.8);}
  for(const x of [-6,6]){
    k.box('roof',2.4,.12,4.3,x,3.1,2);
    for(let z=.1;z<4;z+=.22)k.box('wood',.09,2.7,.075,x+1.13,1.65,z);
  }
  // Roof-mounted louvers are architectural equipment silhouettes, not a service layout.
  for(const x of [-12,12])for(let u=-1;u<=1;u+=.2)k.box('sill',.06,.55,1.5,x+u,7,-7);
  const root=complete(k,'greenland-correctional-facility','correction');
  ((root.getObjectByName('trim') as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set('#384344');
  return root;
}
