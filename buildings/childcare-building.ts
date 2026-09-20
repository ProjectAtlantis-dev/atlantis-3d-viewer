import * as THREE from 'three';
import {serviceParts,finishServiceModel} from './civic-commerce.ts';
import {timberFacadeKit} from './timber-facade-kit.ts';
import {facilityDetailKit} from './facility-detail-kit.ts';

/** Naasut photo study. Courtyard elevation informed by refs/childcare; hidden elevations inferred. */
export function createChildcareBuildingModel(){
  const k=serviceParts('Naasut_Courtyard_Architecture','#363e42');
  const {facade}=timberFacadeKit(k),detail=facilityDetailKit(k);
  function roof(cx:number,cz:number,w:number,d:number,eave:number,rise:number){
    const inset=Math.min(d*.22,1.5),topW=w-2*inset,topD=d-2*inset;
    const low=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
    const high=[[-topW/2,-topD/2],[topW/2,-topD/2],[topW/2,topD/2],[-topW/2,topD/2]];
    for(let i=0;i<4;i++){
      const j=(i+1)%4,a=[cx+low[i][0],eave,cz+low[i][1]],b=[cx+low[j][0],eave,cz+low[j][1]],c=[cx+high[j][0],eave+rise,cz+high[j][1]],e=[cx+high[i][0],eave+rise,cz+high[i][1]];
      k.quad('roof',[b,a,e,c]);k.beam('metal',a,b,.10);k.beam('metal',a,e,.07);
      const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.42);
      for(let q=1;q<n;q++){
        const t=q/n;
        k.beam('sill',a.map((v,n)=>v+(b[n]-v)*t+(n===1?.022:0)),e.map((v,n)=>v+(c[n]-v)*t+(n===1?.022:0)),.024);
      }
      for(const t of [.12,.23,.34]){
        const aa=a.map((v,n)=>v+(e[n]-v)*t+(n===1?.13:0)),bb=b.map((v,n)=>v+(c[n]-v)*t+(n===1?.13:0));
        k.beam('sill',aa,bb,.025);
        for(let q=0;q<=n;q+=3){const p=aa.map((v,axis)=>v+(bb[axis]-v)*q/n);k.box('metal',.055,.14,.055,p[0],p[1]-.055,p[2]);}
      }
    }
    k.box('roof',topW,.12,topD,cx,eave+rise+.06,cz);
  }
  function wing(cx:number,cz:number,w:number,d:number,levels:number,rise:number){
    const base=.45,h=base+levels*3.15;
    k.box('concrete',w,.45,d,cx,.225,cz);
    for(let level=0;level<=levels;level++)k.box('roomFloor',w-.2,.1,d-.2,cx,base+level*3.15,cz);
    for(const side of [-1,1]){
      const f=facade(cx,cz+side*d/2,side===1?0:Math.PI),openings=[];
      const bays=Math.max(2,Math.floor(w/3.5)),pitch=(w-.8)/bays;
      for(let level=0;level<levels;level++)for(let i=0;i<bays;i++){
        const u=-(w-.8)/2+pitch*(i+.5),door=level===0&&i===bays-1;
        openings.push({u,bottom:base+level*3.15+(door?0:.6),w:pitch-.5,h:door?2.65:2.05});
      }
      f.boards(w,base,()=>h,openings);openings.forEach(o=>f.window(o,2));
      // Horizontal timber spandrels and recessed broad metal fascia from the reference.
      for(let level=0;level<levels;level++){
        for(let y=base+level*3.15+.06;y<base+level*3.15+.58;y+=.12){
          for(let i=0;i<bays-1;i++)f.part('wood',pitch-.5,.10,.09,-(w-.8)/2+pitch*(i+.5),y,.12);
        }
        f.part('metal',w,.39,.20,0,base+(level+1)*3.15-.20,.09);
      }
      for(let i=1;i<bays;i++){
        const u=-(w-.8)/2+i*pitch;
        f.part('metal',.36,h-base,.24,u,(h+base)/2,.1);
        // Perforated botanical screen: a real sheet with petal cut-outs.
        if(side===1&&i%2===1){
          const shape=new THREE.Shape();shape.moveTo(-.19,-1.1);shape.lineTo(.19,-1.1);shape.lineTo(.19,1.1);shape.lineTo(-.19,1.1);shape.closePath();
          for(const cy of [-.65,0,.65])for(let petal=0;petal<6;petal++){
            const a=petal*Math.PI/3,hole=new THREE.Path();hole.absellipse(Math.cos(a)*.10,cy+Math.sin(a)*.10,.028,.040,0,Math.PI*2,true,a);shape.holes.push(hole);
          }
          const g=new THREE.ExtrudeGeometry(shape,{depth:.018,bevelEnabled:false});g.translate(cx+u,1.8,cz+d/2+.25);k.geometry('sill',g);
        }
      }
    }
    for(const side of [-1,1]){
      const f=facade(cx+side*w/2,cz,side*Math.PI/2),o=[];
      for(let level=0;level<levels;level++)o.push({u:0,bottom:1.05+level*3.15,w:Math.min(3,d-1),h:2.05});
      f.boards(d,base,()=>h,o);o.forEach(win=>f.window(win,3));
      detail.drain(cx+side*(w/2+.16),cz+d/2-.15,h);
    }
    roof(cx,cz,w+.45,d+.45,h+.05,rise);
  }
  // No giant slab across the open courtyard. Each wing retains its own foundation.
  wing(2,7.5,27,5,1,1.1);
  wing(-5.5,-6.3,17,5,2,1.8);
  wing(-14.8,.8,5.2,8.8,1,2.3);
  // Recessed daylight lantern on the taller rear roof.
  k.box('metal',7.2,.65,2.2,-5.5,8.98,-6.3);
  for(const s of [-1,1]){
    k.box('glass',6.9,.49,.03,-5.5,8.98,-6.3+s*1.12);
    for(let x=-8.9;x<-2;x+=.9)k.box('metal',.055,.6,.09,x,8.98,-6.3+s*1.15);
  }
  k.box('roof',7.6,.12,2.5,-5.5,9.38,-6.3);
  for(const [x,z,w,d,h] of [[2,11.1,27,2.2,.45],[.5,12.5,23,1,.3],[5,13.3,12,.7,.15]]){
    for(let u=-w/2;u<w/2;u+=.135)k.box('wood',.12,h,d,x+u,h/2,z);
    for(const s of [-1,1])k.box('wood',w,.16,.10,x,h-.08,z+s*d/2);
  }
  // Sheltered courtyard seating and a small timber playhouse silhouette.
  detail.bench(-6,0,2.4);detail.bench(3,1,2.4);detail.planter(8,1.5,3,.9);
  for(const x of [-5,-3])for(const z of [-.7,.7])k.box('wood',.09,1.6,.09,x,1.25,z+3);
  for(const z of [2.3,3.7]){k.beam('wood',[-5,2.05,z],[-4,2.8,z],.12);k.beam('wood',[-4,2.8,z],[-3,2.05,z],.12);}
  k.box('wood',2.1,.10,1.5,-4,.5,3);
  const root=finishServiceModel(k,'greenland-childcare','childcare','refs/childcare/naasut_playground.jpg; KHR Naasut exterior photo study. Dimensions, plan and hidden elevations inferred.');
  const trim=root.getObjectByName('trim') as THREE.Mesh;
  (trim.material as THREE.MeshStandardMaterial).color.set('#303a3d');
  const glass=root.getObjectByName('glass') as THREE.Mesh;
  Object.assign(glass.material,{transparent:true,opacity:.58,depthWrite:false,metalness:.08});
  return root;
}
