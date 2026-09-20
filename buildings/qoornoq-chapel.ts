import * as THREE from 'three';
import { architectureKit } from './architecture-kit.ts';

/** Reference-inspired masonry chapel; all dimensions and unobserved elevations inferred. */
export function createQoornoqChapelModel(){
  const k=architectureKit('Qoornoq_Chapel_Exterior_Study',{
    lime:['#d8d9ce',.98,0], limeLight:['#dfe0d5',.96,0], limeDark:['#ced0c6',1,0],
    mortar:['#bdbfb5',1,0], timber:['#35332e',.95,0], timberLight:['#3b3831',.94,0],
    blue:['#7398a6',.77,0], white:['#e0dfd4',.8,0], glass:['#33454b',.2,.1],
    roof:['#353c3f',.89,.04], flashing:['#444d4e',.62,.3], stone:['#747568',1,0],
    concrete:['#a3a294',1,0], brass:['#686455',.65,.45], interior:['#292a25',1,0],
  });
  const {box,beam,quad}=k;
  const ground=.5,eave=3.8,ridge=6.9,half=3.4,end=5.6;
  // Each facade is built in local u/y coordinates, with positive local z facing out.
  const facade=(cx:number,cz:number,angle:number)=>{
    const map=(u:number,y:number,v:number)=>[cx+u*Math.cos(angle)+v*Math.sin(angle),y,cz-u*Math.sin(angle)+v*Math.cos(angle)];
    const part=(mat:string,w:number,h:number,d:number,u:number,y:number,v=0)=>{const p=map(u,y,v);box(mat,w,h,d,p[0],p[1],p[2],angle);};
    return {map,part};
  };
  type Opening={u:number,w:number,bottom:number,top:number};
  const masonry=(cx:number,cz:number,angle:number,width:number,openings:Opening[],seed:number)=>{
    const f=facade(cx,cz,angle);
    let row=0;
    for(let y=ground;y<eave;y+=.245,row++){
      const h=Math.min(.245,eave-y);
      let cursor=-width/2;
      const intervals:number[][]=[];
      for(const o of [...openings].sort((a,b)=>a.u-b.u))if(y+h>o.bottom&&y<o.top){intervals.push([cursor,o.u-o.w/2]);cursor=o.u+o.w/2;}
      intervals.push([cursor,width/2]);
      intervals.forEach(([a,b])=>{
        if(b<=a)return;
        f.part('mortar',b-a,h,.2,(a+b)/2,y+h/2,-.08);
        let u=a, tile=0;
        while(u<b-.025){
          const hash=Math.abs(Math.imul(row+seed,73856093)^Math.imul(++tile,19349663));
          const w=Math.min(.36+(hash%37)/100,b-u);
          if(w<.03)break;
          const pad=.012,hh=h-.022;
          const shape=new THREE.Shape();
          shape.moveTo(pad,.018);shape.lineTo(w*.35,0);shape.lineTo(w-pad,.012);
          shape.lineTo(w-pad,hh-.018);shape.lineTo(w*.58,hh);shape.lineTo(pad,hh-.01);shape.closePath();
          const g=new THREE.ExtrudeGeometry(shape,{depth:.025+(hash%4)*.006,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.012,bevelThickness:.014,curveSegments:1});
          g.translate(u,y+.01,.023);g.rotateY(angle);g.translate(cx,0,cz);
          k.geometry(['lime','limeLight','limeDark'][hash%3],g);u+=w;
        }
      });
    }
    return f;
  };
  const window=(f:ReturnType<typeof facade>,u:number,bottom:number,w=0.85,h=1.5)=>{
    // Real recess: glass behind the masonry face, projecting casing and deep sill.
    f.part('glass',w-.14,h-.12,.025,u,bottom+h/2,-.035);
    for(const x of [-w/2,w/2])f.part('blue',.10,h+.16,.21,u+x,bottom+h/2,.05);
    for(const y of [bottom,bottom+h])f.part('blue',w+.2,.095,.21,u,y,.05);
    for(const x of [-w/2+.07,w/2-.07])f.part('white',.035,h-.08,.1,u+x,bottom+h/2,.075);
    f.part('white',.04,h-.08,.12,u,bottom+h/2,.075);
    for(let y=bottom+.35;y<bottom+h-.1;y+=.35)f.part('white',w-.12,.035,.12,u,y,.075);
    f.part('blue',w+.25,.09,.34,u,bottom-.075,.12);
  };
  for(const side of [-1,1]){
    const o=[-3.7,-.4,2.9].map(u=>({u,w:.95,bottom:1.25,top:2.95}));
    const f=masonry(side*half,0,side*Math.PI/2,end*2,o,side+4);
    o.forEach(v=>window(f,v.u,v.bottom,v.w,v.top-v.bottom));
    box('white',.20,.16,end*2+.35,side*(half+.08),eave,0);
    box('flashing',.13,.11,end*2+.5,side*(half+.22),eave-.045,0);
    for(const z of [-end+.2,end-.2])box('flashing',.07,3.1,.07,side*(half+.19),2,z);
  }
  masonry(0,end,0,half*2,[{u:0,w:1.6,bottom:ground,top:2.9}],21);
  const rear=masonry(0,-end,Math.PI,half*2,[{u:0,w:.95,bottom:1.25,top:2.95}],24);
  window(rear,0,1.25,.95,1.7);
  // Vertical dark boards above the white masonry; front loft window has a true void.
  for(const side of [-1,1]){
    const f=facade(0,side*end,side===1?0:Math.PI);
    for(let u=-half;u<half;u+=.13){
      const top=ridge-Math.max(Math.abs(u),Math.abs(u+.12))/half*(ridge-eave);
      if(top<=eave)continue;
      const segments=side===1&&u<.57&&u+.12>-.57?[[eave,4.65],[5.7,top]]:[[eave,top]];
      for(const [a,b]of segments)if(b>a)f.part(Math.round((u+half)*100)%3?'timber':'timberLight',.12,b-a,.14,u+.06,(a+b)/2,0);
    }
    if(side===1)window(f,0,4.65,1.14,1.05);
  }
  // Closed two-slope roof, thin folded seams, ridge cap and white bargeboards.
  const roof=(w:number,d:number,y:number,peak:number,cx:number,cz:number)=>{
    for(const side of [-1,1]){
      const p=(x:number,z:number,lift=0)=>[cx+side*x,peak-(peak-y)*x/(w/2)+lift,cz+z];
      const q=[p(0,-d/2),p(w/2,-d/2),p(w/2,d/2),p(0,d/2)];
      quad('roof',side===1?q.reverse():q);
      // Soffit closes the underside and avoids a paper-thin silhouette.
      quad('timber',q.map(v=>[v[0],v[1]-.07,v[2]]).reverse());
      for(let z=-d/2+.2;z<d/2;z+=.6)beam('flashing',p(0,z,.025),p(w/2,z,.025),.025);
      for(const z of [-d/2,d/2])beam('white',p(0,z),p(w/2,z),.11);
    }
    box('flashing',.14,.11,d,cx,peak+.025,cz);
  };
  roof(7.3,11.65,3.83,6.96,0,0);
  // Small weather porch: pale vertical boarding, double doors, glazing at the side.
  for(const side of [-1,1]){
    const f=facade(side*1.25,6.65,side*Math.PI/2);
    for(let u=-1.05;u<1.05;u+=.12){
      const cuts=u>-.42&&u<.42?[[ground,1.45],[2.6,3.15]]:[[ground,3.15]];
      for(const [a,b]of cuts)f.part('white',.112,b-a,.13,u+.056,(a+b)/2,0);
    }
    window(f,0,1.45,.84,1.15);
  }
  const pf=facade(0,7.75,0);
  for(let u=-1.25;u<1.25;u+=.12){
    const top=4.1-Math.max(Math.abs(u),Math.abs(u+.11))/1.25*.95;
    const low=u>-.85&&u<.85?2.8:ground;
    pf.part('white',.112,top-low,.14,u+.056,(top+low)/2);
  }
  pf.part('interior',1.7,2.3,.07,0,1.65,-.045);
  for(const x of [-.42,.42]){
    pf.part('white',.82,2.2,.09,x,1.62,.015);
    for(const y of [1.1,2.15]){
      pf.part('lime',.62,.72,.025,x,y,.08);
      for(const dx of [-.32,.32])pf.part('white',.035,.77,.04,x+dx,y,.105);
      for(const dy of [-.38,.38])pf.part('white',.67,.035,.04,x,y+dy,.105);
    }
  }
  for(const x of [-.91,.91])pf.part('blue',.15,2.43,.2,x,1.67,.065);
  pf.part('blue',1.97,.16,.2,0,2.9,.065);pf.part('brass',.035,.16,.07,.09,1.65,.14);
  roof(2.85,2.5,3.14,4.22,0,6.6);
  // Low side service room is visible in the photo; its rear opening is inferred.
  box('white',1.55,2.4,2.4,4.08,1.7,3.8);
  roof(1.9,2.7,2.92,3.7,4.08,3.8);
  const sf=facade(4.08,5.01,0);sf.part('blue',.85,1.92,.08,0,1.55);sf.part('white',.69,1.75,.1,0,1.53,.05);
  // Masonry chimney, modest roof cross and stone base keep this distinct from the cathedral.
  box('concrete',.49,4.0,.58,2.15,4.9,-1.9);
  box('stone',.59,.15,.68,2.15,6.95,-1.9);box('concrete',.32,.32,.36,2.15,7.16,-1.9);
  for(let y=3.5;y<6.9;y+=.27)box('stone',.5,.018,.59,2.15,y,-1.9);
  beam('white',[0,6.9,-4.2],[0,8,-4.2],.065);beam('white',[-.36,7.64,-4.2],[.36,7.64,-4.2],.065);
  for(let i=0;i<3;i++)box('concrete',2.1,.16*(3-i),.34,0,.08*(3-i),7.8+i*.34);
  box('stone',6.78,.48,11.18,0,.24,0);box('stone',2.5,.48,2.1,0,.24,6.65);
  const root=k.finish();
  root.userData={catalogModelId:'greenland-chapel',feature:'chapel',distinctBlueprint:true,
    reference:'https://theworld.org/stories/2025/10/31/abandoned-settlement-in-greenland-still-hums-with-life',
    provenance:'Qoornoq exterior reference study; dimensions and hidden faces inferred. Not an identification of the dataset Kapel record. No photo textures embedded.'};
  return root;
}
