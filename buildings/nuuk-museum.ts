import * as THREE from 'three';
import { architectureKit } from './architecture-kit.ts';
import { timberFacadeKit, type FacadeOpening } from './timber-facade-kit.ts';

/** An authored art-museum exterior study; not a measured/site-identified replacement. */
export function createNuukMuseumModel(){
  const k=architectureKit('Nuuk_Art_Museum_Exterior_Study',{
    cladding:['#285c3e',.87,0],battens:['#2e6545',.88,0],trim:['#e0e3d5',.73,0],
    glass:['#304d5c',.18,.12],sill:['#8b9890',.65,.15],reveal:['#1d2d27',.95,0],
    roof:['#333b3d',.9,.03],roofSeam:['#424a49',.84,.05],copper:['#567563',.73,.4],
    stone:['#76776b',1,0],wood:['#9b9078',.95,0],metal:['#67756e',.6,.5],
    door:['#d7dbce',.8,0],brick:['#b6a278',.95,0],sign:['#183e2d',.8,0],
    roomWall:['#423f35',.95,0],roomFloor:['#514c3e',.92,0],curtain:['#a5aaa2',.98,0],
  });
  const {box,beam,quad}=k,{facade}=timberFacadeKit(k);
  // Two low wings run along X. Broad shed dormers interrupt each front roof plane.
  const lowWing=(cx:number,len:number,winCount:number)=>{
    const half=4.5,eave=4.6,ridge=9,base=.65;
    const front=facade(cx,half),back=facade(cx,-half,Math.PI);
    const wins:FacadeOpening[]=Array.from({length:winCount},(_,i)=>({u:-len/2+1.6+i*(len-3.2)/(winCount-1),bottom:2.1,w:1.55,h:1.55}));
    front.boards(len,base,()=>eave,wins);wins.forEach(w=>front.window(w));
    back.boards(len,base,()=>eave,wins);wins.forEach(w=>back.window(w));
    for(const s of [-1,1]){
      const f=facade(cx+s*len/2,0,s*Math.PI/2);
      const o={u:0,bottom:6.3,w:.8,h:1.2};
      f.boards(half*2,base,u=>ridge-Math.abs(u)/half*(ridge-eave),[o]);f.window(o);
      box('trim',len+.35,.16,.18,cx,eave,s*(half+.05));
      box('metal',len+.4,.1,.1,cx,eave-.07,s*(half+.17));
    }
    // Parameterized roof strip, with an explicit rectangular cutout for the dormer.
    const roofPoint=(x:number,t:number,s:number,lift=0)=>[cx+x,ridge-(ridge-eave)*t+lift,s*half*t];
    const strip=(xa:number,xb:number,ta:number,tb:number,s:number)=>{
      const q=[roofPoint(xa,ta,s),roofPoint(xa,tb,s),roofPoint(xb,tb,s),roofPoint(xb,ta,s)];
      quad('roof',s===1?q:q.reverse());
    };
    const dw=5.5,lo=.19,hi=.75;
    strip(-len/2,len/2,0,1.06,-1);
    strip(-len/2,-dw/2,0,1.06,1);strip(dw/2,len/2,0,1.06,1);
    strip(-dw/2,dw/2,0,lo,1);strip(-dw/2,dw/2,hi,1.06,1);
    for(const s of [-1,1]){
      for(let x=-len/2+.7;x<len/2;x+=.8){
        if(s===1&&Math.abs(x)<dw/2){beam('roofSeam',roofPoint(x,0,s,.018),roofPoint(x,lo,s,.018),.018);beam('roofSeam',roofPoint(x,hi,s,.018),roofPoint(x,1.06,s,.018),.018);}
        else beam('roofSeam',roofPoint(x,0,s,.018),roofPoint(x,1.06,s,.018),.018);
      }
      for(const x of [-len/2,len/2])beam('trim',roofPoint(x,0,s),roofPoint(x,1.06,s),.13);
    }
    box('roofSeam',len+.15,.1,.16,cx,ridge+.04,0);
    const dy=5.72,dh=1.65,dz=half*hi;
    const df=facade(cx,dz);
    const dwins=[-1.7,1.7].map(u=>({u,bottom:dy+.14,w:1.48,h:1.27}));
    df.boards(dw,dy,()=>dy+dh,dwins);dwins.forEach(w=>df.window(w));
    for(const s of [-1,1]){
      const cheek=[[cx+s*dw/2,dy,dz],[cx+s*dw/2,dy+dh,dz],[cx+s*dw/2,8.22,half*lo],[cx+s*dw/2,8.22,half*lo]];
      quad('metal',s===1?cheek.reverse():cheek);
    }
    quad('roof',[[cx-dw/2-.14,dy+dh+.08,dz+.14],[cx+dw/2+.14,dy+dh+.08,dz+.14],[cx+dw/2+.14,8.28,half*lo-.05],[cx-dw/2-.14,8.28,half*lo-.05]]);
    beam('trim',[cx-dw/2-.14,dy+dh+.08,dz+.14],[cx+dw/2+.14,dy+dh+.08,dz+.14],.12);
    box('stone',len-.05,base,8.95,cx,base/2,0);
  };
  lowWing(-11.5,12,3);lowWing(.5,12,4);
  // Tall gallery wing has a long narrow gable light and clerestory roof strip.
  const cx=11.5,half=5,frontZ=4.6,backZ=-12.4,ey=6.3,ry=12;
  for(const side of [-1,1]){
    const f=facade(cx+side*half,(frontZ+backZ)/2,side*Math.PI/2);
    const wins=[-5.5,-1,3.5].map(u=>({u,w:1.5,bottom:2.4,h:1.4}));
    f.boards(17,.65,()=>ey,wins);wins.forEach(w=>f.window(w));
  }
  for(const [z,a]of [[frontZ,0],[backZ,Math.PI]]){
    const f=facade(cx,z,a),o={u:0,w:1.0,bottom:2.4,h:7.9};
    f.boards(10,.65,u=>ry-Math.abs(u)/half*(ry-ey),[o]);f.window(o);
    for(let y=4;y<10;y+=2)f.part('trim',1,.07,.15,0,y,.06);
  }
  for(const s of [-1,1]){
    const point=(x:number,z:number)=>[cx+s*x,ry-(ry-ey)*x/half,z];
    const q=[point(0,backZ-.2),point(half+.2,backZ-.2),point(half+.2,frontZ+.2),point(0,frontZ+.2)];
    quad('roof',s===1?q.reverse():q);
    for(let z=backZ;z<frontZ;z+=.85)beam('roofSeam',point(0,z),point(half+.2,z),.024);
    for(const z of [backZ-.2,frontZ+.2])beam('trim',point(0,z),point(half+.2,z),.15);
  }
  box('stone',9.95,.65,16.95,cx,.325,(frontZ+backZ)/2);
  // Roof lantern lies above the ridge; its side glazing has an opaque curb below.
  box('trim',1.25,.23,5.9,cx,12.03,-3.7);
  for(const s of [-1,1]){
    const q=[[cx,12.63,-6.55],[cx+s*.7,12.17,-6.55],[cx+s*.7,12.17,-.85],[cx,12.63,-.85]];
    quad('glass',s===1?q.reverse():q);
    for(let z=-6.55;z<-.8;z+=.95)beam('trim',[cx,12.65,z],[cx+s*.72,12.18,z],.055);
    beam('trim',[cx+s*.72,12.18,-6.55],[cx+s*.72,12.18,-.85],.06);
  }
  // Lower projecting gallery masks the base of the tall wing, as in the reference.
  const gf=facade(8.1,7.4),go={u:0,w:4.8,bottom:2.65,h:1.55};
  gf.boards(6.4,.65,u=>8.4-Math.abs(u)/3.2*3.3,[go]);gf.window(go,3);
  for(const s of [-1,1]){
    const f=facade(8.1+s*3.2,5.8,s*Math.PI/2);f.boards(3.2,.65,()=>5.1);
    const q=[[8.1,8.4,4.1],[8.1+s*3.35,4.95,4.1],[8.1+s*3.35,4.95,7.6],[8.1,8.4,7.6]];
    quad('roof',s===1?q.reverse():q);
    beam('trim',[8.1,8.4,7.6],[8.1+s*3.35,4.95,7.6],.14);
  }
  box('stone',6.35,.65,3.2,8.1,.325,5.8);
  // Entrance in the low-wing joint, steel stair, timber-railed visitor walkway.
  box('door',1.15,2.3,.16,-5.5,2.9,4.59);
  for(let i=0;i<8;i++)box('wood',1.7,.1,.3,-5.5,1.8-i*.22,4.95+i*.3);
  for(const s of [-1,1]){
    beam('metal',[-5.5+s*.9,1.7,4.8],[-5.5+s*.9,.16,7.2],.12);
    beam('metal',[-5.5+s*.9,2.7,4.8],[-5.5+s*.9,1.05,7.2],.055);
    for(let i=0;i<7;i++)beam('metal',[-5.5+s*.9,1.7-i*.22,4.85+i*.34],[-5.5+s*.9,2.66-i*.22,4.85+i*.34],.035);
  }
  box('wood',7.5,.18,1.8,15,1.28,6.4);
  for(const z of [5.55,7.25]){
    for(let x=11.4;x<19;x+=1.2){box('wood',.12,2.35,.12,x,1.175,z);}
    box('wood',7.5,.12,.12,15,2.38,z);box('wood',7.5,.09,.09,15,1.83,z);
  }
  // Copper fleche is kept separate from the cathedral's clock-tower language.
  const spire=new THREE.ConeGeometry(.65,3.8,4);spire.rotateY(Math.PI/4);spire.translate(5.7,12.25,-1.5);k.geometry('copper',spire);
  box('cladding',.9,2.9,.9,5.7,8.9,-1.5);
  box('brick',.72,1.35,.72,-11.5,9.38,1.1);box('metal',.84,.12,.84,-11.5,10.12,1.1);
  for(let y=8.8;y<10;y+=.17)box('stone',.73,.013,.73,-11.5,y,1.1);
  // Neutral signboard; no copyrighted artworks or invented museum branding.
  box('sign',1.6,1.7,.12,3.3,1.55,7.9);for(const x of [2.5,4.1])box('trim',.08,2.5,.08,x,1.25,7.9);
  const root=k.finish();
  // Millimetric seam shadows alias at overview distance; the roof still casts
  // the building silhouette and the seam geometry remains shaded and visible.
  root.getObjectByName('roofSeam')!.castShadow=false;
  root.getObjectByName('roofSeam')!.userData.castShadow=false;
  root.userData={catalogModelId:'greenland-museum',feature:'museum',distinctBlueprint:true,
    reference:'https://upload.wikimedia.org/wikipedia/commons/5/54/Nuuk_kunstmuseum.jpg',
    provenance:'Nuuk Art Museum exterior-inspired study. Dimensions, hidden elevations and roof connections inferred; not surveyed geometry. Photo not embedded.'};
  return root;
}
