import * as THREE from 'three';
import {serviceParts,finishServiceModel,gableRoof} from './civic-commerce.ts';
import {timberFacadeKit} from './timber-facade-kit.ts';
type Kit=ReturnType<typeof serviceParts>;

function railing(k:Kit,a:number[],b:number[]){
  k.beam('metal',[a[0],a[1]+1,a[2]],[b[0],b[1]+1,b[2]],.045);
  const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.18));
  for(let i=0;i<=count;i++){
    const t=i/count,p=a.map((v,j)=>v+(b[j]-v)*t);
    k.beam('metal',p,[p[0],p[1]+1,p[2]],.025);
  }
}
function steps(k:Kit,x:number,z:number,w:number,h:number){
  const count=Math.ceil(h/.16);
  for(let i=0;i<count;i++)k.box('concrete',w,h*(count-i)/count,.32,x,h*(count-i)/count/2,z+i*.32);
  for(const s of [-1,1])railing(k,[x+s*w/2,h,z],[x+s*w/2,0,z+count*.32]);
}
function bench(k:Kit,x:number,z:number,w=2){
  for(let zz=-.23;zz<.24;zz+=.09)k.box('wood',w,.05,.075,x,.95,z+zz);
  for(const s of [-1,1])k.box('metal',.05,.45,.4,x+s*w*.36,.7,z);
  for(let y=1.13;y<1.5;y+=.11)k.box('wood',w,.085,.04,x,y,z-.23);
}
function glazing(k:Kit,f:ReturnType<ReturnType<typeof timberFacadeKit>['facade']>,u:number,bottom:number,w:number,h:number){
  f.part('glass',w-.12,h-.12,.035,u,bottom+h/2,-.06);
  for(const s of [-1,1])f.part('trim',.12,h+.15,.25,u+s*w/2,bottom+h/2,.02);
  for(const y of [bottom,bottom+h])f.part('trim',w+.15,.12,.25,u,y,.02);
  for(let x=u-w/2+1.25;x<u+w/2;x+=1.25)f.part('metal',.045,h,.16,x,bottom+h/2,.06);
  f.part('sill',w+.2,.085,.32,u,bottom-.07,.08);
}
function finish(k:Kit,id:string,feature:string){
  const root=finishServiceModel(k,id,feature,'Original Greenland-inspired community architecture; dimensions and unseen elevations are authored, not surveyed.');
  const glass=root.getObjectByName('glass') as THREE.Mesh;
  if(glass){const m=glass.material as THREE.MeshStandardMaterial;m.transparent=true;m.opacity=.32;m.depthWrite=false;m.metalness=.02;}
  return root;
}

export function createCommunityLibraryModel(){
  const k=serviceParts('Timber_Reading_Hall_Library','#a27d45'),{facade}=timberFacadeKit(k);
  // Broad reading hall and recessed entrance pavilion. The interior is visible through actual openings.
  k.box('concrete',22.6,.45,14.6,0,.225,0);k.box('roomFloor',21.8,.08,13.8,0,.49,0);
  const front=facade(0,7),reading={u:-3.5,bottom:.75,w:12,h:3.65},entry={u:7.4,bottom:.5,w:3.3,h:3.1};
  front.boards(22,.5,u=>8.2-Math.abs(u)/11*3,[reading,entry]);
  glazing(k,front,reading.u,reading.bottom,reading.w,reading.h);
  glazing(k,front,entry.u,entry.bottom,entry.w,entry.h);
  for(const s of [-1,1]){
    front.part('metal',.06,2.6,.18,entry.u+s*.72,1.8,.08);
    front.part('metal',.025,.4,.08,entry.u+s*.12,1.7,.2);
  }
  front.part('metal',3.3,.08,.18,entry.u,3.1,.08);
  const rear=facade(0,-7,Math.PI),rearWindows=[-7,-2,3,8].map(u=>({u,bottom:2.2,w:2.6,h:1.5}));
  rear.boards(22,.5,u=>8.2-Math.abs(u)/11*3,rearWindows);rearWindows.forEach(w=>rear.window(w,2));
  for(const s of [-1,1]){
    const side=facade(s*11,0,s*Math.PI/2),windows=[-4,1,5].map(u=>({u,bottom:1.1,w:2.5,h:2.5}));
    side.boards(14,.5,()=>5.2,windows);windows.forEach(w=>side.window(w,2));
    for(const z of [-7,7])k.box('trim',.16,4.75,.16,s*11,2.88,z);
    k.box('metal',.08,4.7,.08,s*11.2,2.85,-6.5);
  }
  gableRoof(k,0,0,22.8,14.8,5.13,8.32,{halfWidth:.75,z0:-3.9,z1:2.7});
  // Ridge lantern: compact roof monitor, with visible structural frames and glazing.
  for(const x of [-.82,.82])k.box('reveal',.12,.5,7,x,8.2,-.6);
  for(const z of [-4.04,2.84])k.box('reveal',1.76,.5,.12,0,8.2,z);
  for(const x of [-.85,.85]){
    k.box('glass',.04,.55,6.8,x,8.7,-.6);
    for(let z=-3.8;z<3;z+=1.1)k.box('metal',.08,.65,.06,x,8.7,z);
  }
  k.box('roof',2.15,.12,7.4,0,9.05,-.6);
  // Deep shaded porch frames the entry; timber slats are structural geometry.
  k.box('concrete',5.1,.5,3.4,7.4,.25,8.8);k.box('roof',5.8,.13,3.7,7.4,3.75,8.7);
  for(const x of [4.8,10])k.box('wood',.17,3.25,.17,x,2.12,10.2);
  for(let x=4.65;x<10.2;x+=.28)k.box('wood',.07,.12,3.5,x,3.57,8.7);
  steps(k,7.4,10.5,3,.5);bench(k,-7,8.1,3);bench(k,-2,8.1,3);
  // Actual shelving and non-identical books behind the front glass, not a wall-colored backing.
  for(const x of [-8,-4,0]){
    for(const sx of [-1.2,1.2])k.box('wood',.08,2.6,.48,x+sx,1.8,5.7);
    for(let y=.62;y<3.1;y+=.5){
      k.box('wood',2.5,.055,.55,x,y,5.7);
      for(let j=0;j<14;j++){
        const h=.24+.13*(((j*7+Math.round(x))%5+5)%5)/4;
        const mat=['goods','cladding','safety','door'][j%4];
        k.box(mat,.09,h,.22,x-1.07+j*.16,y+.035+h/2,5.86);
      }
    }
  }
  for(const x of [-7,-1]){k.box('wood',2.1,.09,1.2,x,1.3,2.4);for(const dx of [-.9,.9])for(const dz of [-.45,.45])k.box('metal',.045,.75,.045,x+dx,.9,2.4+dz);}
  for(let x=-9;x<10;x+=3)k.beam('wood',[x,5.1,-6.7],[x,5.1,6.7],.14);
  k.box('sign',3,.5,.1,7.4,4.35,7.15);
  for(let x=6.2;x<8.7;x+=.4)k.box('wood',.18,.3,.12,x,4.35,7.23);
  return finish(k,'greenland-library','library');
}

export function createCommunityAssemblyModel(){
  const k=serviceParts('Settlement_Assembly_Hall','#984536'),{facade}=timberFacadeKit(k);
  k.box('concrete',16.5,.65,23.5,0,.325,0);k.box('roomFloor',15.8,.08,22.8,0,.69,0);
  const front=facade(0,11.5),door={u:0,bottom:.7,w:2.5,h:2.7},upper={u:0,bottom:5.3,w:2.4,h:1.65};
  front.boards(16,.7,u=>9.6-Math.abs(u)/8*3.7,[door,upper]);front.window(upper,3);
  glazing(k,front,0,.7,2.5,2.7);
  for(const x of [-.56,.56]){front.part('door',1.06,.75,.075,x,1.1,.035);front.part('metal',.025,.35,.06,x*.15,1.9,.15);}
  front.part('trim',.07,2.7,.18,0,2.05,.07);
  const rear=facade(0,-11.5,Math.PI),exit={u:4.4,bottom:.7,w:1.2,h:2.3};rear.boards(16,.7,u=>9.6-Math.abs(u)/8*3.7,[exit]);rear.part('door',1.1,2.2,.1,4.4,1.85);
  for(const s of [-1,1]){
    const side=facade(s*8,0,s*Math.PI/2),windows=[-7.5,-2.5,2.5,7.5].map(u=>({u,bottom:1.8,w:2.15,h:2.6}));
    side.boards(23,.7,()=>5.9,windows);windows.forEach(w=>side.window(w,3));
    for(const z of [-11.5,11.5])k.box('trim',.2,5.25,.2,s*8,3.3,z);
    k.box('metal',.1,5.1,.1,s*8.2,3.25,-11);
  }
  gableRoof(k,0,0,16.8,23.8,5.85,9.72);
  // Separate front porch roof, chamfered entry deck, and sheltered notice case.
  k.box('wood',5.5,.18,3.8,0,.78,13.2);
  for(const x of [-2.5,2.5])k.box('trim',.2,3.25,.2,x,2.4,14.8);
  gableRoof(k,0,13.1,6,4.1,3.9,5.1);
  for(const x of [-2.5,2.5]){k.beam('trim',[x,3,14.8],[x*.6,3.85,14.8],.12);railing(k,[x,.88,11.7],[x,.88,14.8]);}
  steps(k,0,15.1,3.2,.88);
  front.part('wood',2.4,1.4,.13,-4.8,2.1,.13);front.part('glass',2.1,1.15,.035,-4.8,2.1,.21);
  for(const u of [-5.4,-4.75,-4.2])front.part('sign',.45,.7,.025,u,2.1,.185);
  // Raised stage and ceiling beams are visible when approaching the glazed entry.
  k.box('wood',12,.65,4,0,1.02,-8.5);
  for(const x of [-6.3,6.3])k.box('curtain',.55,4,.2,x,3.2,-6.4);
  k.box('curtain',13,.45,.2,0,5.3,-6.4);
  for(let z=-9;z<10;z+=3)k.beam('wood',[-7.7,5.7,z],[7.7,5.7,z],.18);
  bench(k,-5,12.5,3);bench(k,5,12.5,3);
  // Rear service stoop and rainwater collection are distinct from the ceremonial entrance.
  k.box('concrete',2,.65,1.5,-4.4,.325,-12.1);
  for(const x of [-7.1,7.1]){k.box('metal',.6,.9,.6,x,1.15,-12.1);k.box('roof',.65,.05,.65,x,1.63,-12.1);}
  return finish(k,'greenland-assembly-hall','assembly');
}
