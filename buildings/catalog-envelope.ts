import {serviceParts} from './civic-commerce.ts';
import {timberFacadeKit,type FacadeOpening} from './timber-facade-kit.ts';

type Volume={x:number;z:number;w:number;d:number;h:number;y?:number;levels?:number;front?:boolean;back?:boolean;sides?:boolean};
/** Detailed envelope for authored massing. Not a replacement for surveyed wall geometry. */
export function createCatalogEnvelope(v:Volume,color:string,index:number,peers:Volume[]=[],storefront=false,balconyDoors=false){
  const k=serviceParts(`Envelope_${index}`,color),{facade}=timberFacadeKit(k);
  const base=(v.y||0)+.5,levels=Math.max(1,v.levels||1),floor=v.h/levels;
  function side(cx:number,cz:number,angle:number,width:number,windows:boolean,entrance=false){
    const f=facade(cx,cz,angle),openings:FacadeOpening[]=[],cols=Math.max(1,Math.floor(width/3.2));
    const masks:FacadeOpening[]=[];
    for(let i=0;i<peers.length;i++){
      if(i===index)continue;const other=peers[i];
      const planeX=cx+Math.sin(angle)*.005,planeZ=cz+Math.cos(angle)*.005;
      const xFacing=Math.abs(Math.sin(angle))>.5;
      const plane=xFacing?planeX:planeZ,center=xFacing?other.x:other.z,depth=xFacing?other.w:other.d;
      const sameBoundary=Math.abs((xFacing?cx:cz)-(center-depth/2))<1e-5||Math.abs((xFacing?cx:cz)-(center+depth/2))<1e-5;
      if(!(plane>center-depth/2&&plane<center+depth/2)&&!(sameBoundary&&i<index))continue;
      const along=xFacing?-(other.z-cz)*Math.sin(angle):(other.x-cx)*Math.cos(angle);
      const span=xFacing?other.d:other.w,lo=Math.max(-width/2,along-span/2),hi=Math.min(width/2,along+span/2);
      const bottom=Math.max(base,(other.y||0)+.5),top=Math.min(base+v.h,(other.y||0)+.5+other.h);
      if(hi>lo&&top>bottom)masks.push({u:(lo+hi)/2,w:hi-lo,bottom,h:top-bottom});
    }
    const touchesMask=(o:FacadeOpening)=>masks.some(m=>o.u+o.w/2>m.u-m.w/2&&o.u-o.w/2<m.u+m.w/2&&o.bottom+o.h>m.bottom&&o.bottom<m.bottom+m.h);
    const ww=Math.min(1.65,width/(cols*1.55)),wh=Math.min(1.55,floor/1.75);
    const doorU=width*.25;
    const display=entrance&&storefront?{u:0,bottom:base+.05,w:width*.7,h:Math.min(v.h-1,4)}:null;
    for(let level=0;windows&&level<levels;level++)for(let i=0;i<cols;i++){
      const u=-width/2+(i+.5)*width/cols;
      if(entrance&&level===0&&Math.abs(u-doorU)<ww/2+.85)continue;
      const balcony=entrance&&balconyDoors&&level>0;
      const opening={u,bottom:balcony?base+level*floor:base+(level+.53)*floor-wh/2,w:ww,h:balcony?Math.min(2.5,floor-.35):wh};
      if(display&&opening.u+opening.w/2>display.u-display.w/2&&opening.u-opening.w/2<display.u+display.w/2&&opening.bottom<display.bottom+display.h)continue;
      if(!touchesMask(opening))openings.push(opening);
    }
    const door={u:doorU,bottom:base,w:1.45,h:2.3};entrance=entrance&&!touchesMask(door)&&!display;if(entrance)openings.push(door);
    if(display&&!touchesMask(display))openings.push(display);
    // Partition at exact opening boundaries: no solid wall behind the glazing.
    const cuts=[...openings,...masks];
    const xs=[-width/2,width/2,...cuts.flatMap(o=>[o.u-o.w/2,o.u+o.w/2])].sort((a,b)=>a-b);
    const ys=[base,base+v.h,...cuts.flatMap(o=>[o.bottom,o.bottom+o.h])].sort((a,b)=>a-b);
    for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
      const a=xs[i-1],b=xs[i],lo=ys[j-1],hi=ys[j],u=(a+b)/2,y=(lo+hi)/2;
      if(b-a<1e-5||hi-lo<1e-5||cuts.some(o=>u>o.u-o.w/2&&u<o.u+o.w/2&&y>o.bottom&&y<o.bottom+o.h))continue;
      f.part('cladding',b-a,hi-lo,.22,u,y,-.04);
    }
    for(const o of openings){
      if(o===door)continue;f.window(o,2);
      if(o===display){
        for(let u=o.u-o.w/2+1.5;u<o.u+o.w/2;u+=1.5)f.part('metal',.055,o.h,.12,u,o.bottom+o.h/2,.065);
        f.part('metal',o.w,.075,.12,o.u,o.bottom+2.35,.065);
        for(const s of [-1,1]){f.part('metal',.05,2.3,.13,s*.7,o.bottom+1.15,.065);f.part('metal',.025,.4,.065,s*.12,o.bottom+1.1,.15);}
      }
      // Vent slots above each frame and an individual blind position in the room pocket.
      f.part('metal',o.w*.7,.035,.025,o.u,o.bottom+o.h+.17,.12);
      const blind=.15+.16*(1+Math.sin(o.u*2.5+o.bottom));
      f.part('curtain',o.w-.16,blind,.035,o.u,o.bottom+o.h-blind/2,-.11);
    }
    // Horizontal rainscreen joints are interrupted at every opening.
    for(let y=base+.25;y<base+v.h;y+=.25){
      let cursor=-width/2;
      const rowCuts=cuts.filter(o=>y>o.bottom-.04&&y<o.bottom+o.h+.04).sort((a,b)=>a.u-b.u);
      for(const o of rowCuts){const end=o.u-o.w/2-.08;if(end>cursor)f.part('battens',end-cursor,.014,.025,(cursor+end)/2,y,.085);cursor=Math.max(cursor,o.u+o.w/2+.08);}
      if(cursor<width/2)f.part('battens',width/2-cursor,.014,.025,(cursor+width/2)/2,y,.085);
    }
    if(entrance){
      const y=base+1.15;f.part('door',1.31,2.21,.1,doorU,y,-.045);
      for(const s of [-1,1])f.part('trim',.11,2.4,.22,doorU+s*.74,y,.035);
      f.part('trim',1.58,.11,.22,doorU,base+2.35,.035);
      f.part('glass',.7,1.1,.04,doorU,base+1.48,.025);
      f.part('metal',.035,.27,.06,doorU-.46,base+1.08,.06);
      f.part('metal',1.25,.23,.04,doorU,base+.2,.025);
      for(let step=0;step<3;step++)f.part('concrete',2.1,(3-step)*base/3,.33,doorU,(3-step)*base/6,.3+step*.33);
      for(const s of [-1,1]){
        k.beam('metal',f.point(doorU+s*1.02,base+.9,.2),f.point(doorU+s*1.02,.9,1.1),.045);
        for(const depth of [.2,1.1])f.part('metal',.045,.9,.045,doorU+s*1.02,(depth<1?base:0)+.45,depth);
      }
      f.part('metal',.14,.28,.15,doorU+1,base+2.05,.18);f.part('sign',.11,.18,.02,doorU+1,base+2.05,.265);
    }
  }
  side(v.x,v.z-v.d/2,Math.PI,v.w,v.front!==false,v.front!==false);
  side(v.x,v.z+v.d/2,0,v.w,v.back!==false);
  side(v.x-v.w/2,v.z,-Math.PI/2,v.d,v.sides!==false);
  side(v.x+v.w/2,v.z,Math.PI/2,v.d,v.sides!==false);
  const root=k.finish();
  const glass=root.getObjectByName('glass');
  if(glass){const mat=(glass as any).material;mat.transparent=true;mat.opacity=.42;mat.depthWrite=false;mat.metalness=.05;}
  return root;
}
