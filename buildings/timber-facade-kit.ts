import { architectureKit } from './architecture-kit.ts';

export type FacadeOpening={u:number,bottom:number,w:number,h:number};
/** Composable vertical timber facades with actual openings, in local u/y coordinates. */
export function timberFacadeKit(k:ReturnType<typeof architectureKit>){
  const facade=(cx:number,cz:number,angle=0)=>{
    const point=(u:number,y:number,v=0)=>[cx+u*Math.cos(angle)+v*Math.sin(angle),y,cz-u*Math.sin(angle)+v*Math.cos(angle)];
    const part=(mat:string,w:number,h:number,d:number,u:number,y:number,v=0)=>{const p=point(u,y,v);k.box(mat,w,h,d,p[0],p[1],p[2],angle);};
    const boards=(width:number,bottom:number,top:(u:number)=>number,openings:FacadeOpening[]=[])=>{
      const step=.135;
      for(let u=-width/2;u<width/2;u+=step){
        const w=Math.min(step,width/2-u),cap=Math.min(top(u),top(u+w));
        let cursor=bottom;
        const cuts=openings.filter(o=>u<o.u+o.w/2&&u+w>o.u-o.w/2).sort((a,b)=>a.bottom-b.bottom);
        const spans:number[][]=[];
        for(const o of cuts){if(o.bottom>cursor)spans.push([cursor,Math.min(cap,o.bottom)]);cursor=Math.max(cursor,o.bottom+o.h);}
        spans.push([cursor,cap]);
        for(const [a,b]of spans)if(b>a){
          part('cladding',w-.005,b-a,.13,u+w/2,(a+b)/2);
          part('battens',.035,b-a,.055,u+.025,(a+b)/2,.085);
        }
      }
    };
    const window=(o:FacadeOpening,panes=1)=>{
      const {u,w,h,bottom}=o,y=bottom+h/2;
      part('glass',w-.12,h-.1,.035,u,y,-.045);
      // Modelled room pocket: glass reveals actual depth, not a painted blue square.
      part('roomWall',w,h,.06,u,y,-.82);
      for(const x of [-w/2,w/2])part('roomWall',.05,h,.76,u+x,y,-.43);
      part('roomFloor',w,.05,.76,u,bottom,-.43);
      part('roomWall',w,.05,.76,u,bottom+h,-.43);
      const curtainWidth=w*.1;
      for(const side of [-1,1])for(let pleat=0;pleat<5;pleat++){
        part('curtain',curtainWidth/5*.9,h*.9,.018,u+side*(w/2-curtainWidth/2)+pleat*curtainWidth/5-curtainWidth/2,y,-.19+(pleat%2)*.025);
      }
      part('metal',w+.08,.035,.035,u,bottom+h-.03,-.14);
      for(const x of [-w/2,w/2])part('trim',.105,h+.17,.22,u+x,y,.025);
      for(const yy of [bottom,bottom+h])part('trim',w+.19,.1,.22,u,yy,.025);
      for(let p=1;p<panes;p++)part('trim',.045,h,.15,u-w/2+w*p/panes,y,.04);
      part('sill',w+.24,.08,.31,u,bottom-.08,.08);
      // A dark reveal gives the casing a visible construction depth.
      for(const x of [-w/2+.07,w/2-.07])part('reveal',.035,h-.12,.12,u+x,y,-.025);
    };
    return {point,part,boards,window};
  };
  return {facade};
}
