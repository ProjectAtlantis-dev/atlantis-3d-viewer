import * as THREE from 'three';
import { architectureKit } from './architecture-kit.ts';

/** Exterior study, not a surveyed replica. Rear openings and construction depths inferred. */
export function createNuukChurchModel() {
  const k=architectureKit('Nuuk_Cathedral_Exterior_Study',{
    siding:['#a8382b',.83,0], sidingLight:['#ab3a2d',.8,0], sidingDark:['#a3362a',.85,0],
    trim:['#ebe8db',.72,0], glass:['#26383c',.23,.1], reveal:['#342922',.9,0],
    slate:['#555955',.93,0], slateLight:['#5a5d57',.95,0], slateDark:['#505551',.9,0],
    copper:['#454e48',.72,.55], patina:['#5b7061',.85,.25], stone:['#747367',1,0],
    stoneLight:['#908b7c',1,0], metal:['#373e3c',.55,.65], clock:['#efe9d7',.7,0],
  });
  const {box,beam,quad}=k;
  const wallTop=5.6, base=.55, ridge=9.4, half=6, depth=23;
  // Side walls are segmented around the actual window voids, not opaque boxes behind glass.
  const windows=[-9.8,-6.1,-2.1,2.1,6.1,9.8];
  const winWidth=(i:number)=>i===0||i===5?.7:1.1;
  const winBottom=(i:number)=>i===0||i===5?2.55:1.9;
  const winTop=4.8;
  for(let side of [-1,1]){
    for(let y=base;y<wallTop;y+=.17){
      let left=-depth/2;
      const intervals:number[][]=[];
      windows.forEach((z,i)=>{if(y+.16>winBottom(i)&&y<winTop){intervals.push([left,z-winWidth(i)/2]);left=z+winWidth(i)/2;}});
      intervals.push([left,depth/2]);
      intervals.forEach(([a,b],j)=>{if(b>a)box(['siding','sidingLight','sidingDark'][(Math.round(y*100)+j)%3],.18,.16,b-a,side*half,y+.08,(a+b)/2);});
    }
    windows.forEach((z,i)=>{
      const w=winWidth(i), bottom=winBottom(i),h=winTop-bottom,cy=(winTop+bottom)/2;
      box('glass',.025,h-.12,w-.12,side*5.96,cy,z);
      for(const offset of [-w/2,w/2])box('trim',.24,h+.22,.12,side*6.04,cy,z+offset);
      for(const y of [bottom,winTop])box('trim',.24,.12,w+.2,side*6.04,y,z);
      box('stoneLight',.36,.09,w+.3,side*6.1,bottom-.09,z);
      box('trim',.12,h,.035,side*6.075,cy,z);
      for(let y=bottom+.43;y<winTop-.1;y+=.43)box('trim',.12,.035,w,side*6.075,y,z);
      for(const edge of [-w/2,w/2])box('reveal',.17,h,.045,side*5.94,cy,z+edge);
    });
    box('trim',.28,.2,23.5,side*6.09,wallTop,-.02);
    box('metal',.14,.16,23.65,side*6.26,wallTop-.1,0);
    for(const z of [-11.42,11.42]){
      box('trim',.22,wallTop-base,.22,side*6.08,(wallTop+base)/2,z);
      box('metal',.09,4.9,.09,side*6.26,2.75,z-.25);
    }
  }
  // Front/rear boards follow the gable slope. The front has a real door opening.
  for(const side of [-1,1])for(let y=base;y<ridge;y+=.17){
    const hw=y<wallTop?half:half*(ridge-y)/(ridge-wallTop);
    if(side===1&&y<3.2){for(const s of [-1,1])box('siding',hw-1.05,.16,.18,s*(hw+1.05)/2,y+.08,side*11.5);}
    else box(Math.round(y*100)%3?'siding':'sidingLight',hw*2,.16,.18,0,y+.08,side*11.5);
  }
  // Small staggered shingles are real geometry; no downloaded photo baked into the asset.
  function roof(w:number,d:number,eave:number,peak:number,cx:number,cz:number){
    for(const s of [-1,1]){
      const p=(x:number,z:number,lift=0)=>[cx+s*x,peak-(peak-eave)*x/(w/2)+lift,cz+z];
      const points=[p(0,-d/2),p(w/2,-d/2),p(w/2,d/2),p(0,d/2)];
      quad('slate',s===1?points.reverse():points);
      const count=Math.ceil(w/2/.2), step=w/2/count;
      for(let row=0;row<count;row++)for(let z=-d/2;z<d/2;z+=.42){
        const a=Math.max(-d/2,z-(row%2)*.21), b=Math.min(d/2,z+.42-(row%2)*.21);
        const face=[p(row*step+.008,a+.006,.018),p((row+1)*step,a+.006,.028),p((row+1)*step,b-.006,.028),p(row*step+.008,b-.006,.018)];
        const tile=Math.round((z+d/2)/.42);
        const hash=Math.abs(Math.imul(row+17,73856093)^Math.imul(tile+11,19349663));
        quad(['slate','slateLight','slateDark'][hash%3],s===1?face.reverse():face);
      }
      for(const z of [-d/2,d/2])beam('trim',p(0,z,.03),p(w/2,z,.03),.18);
    }
    box('metal',.16,.13,d, cx,peak+.055,cz);
  }
  roof(12.6,23.55,5.62,9.5,0,0);
  // Squared clock tower seated over the entrance ridge, with four visible clock faces.
  const tz=9.75,tb=8.8,tt=13.2;
  box('siding',3.35,tt-tb,3.35,0,(tb+tt)/2,tz);
  for(let x=-1.62;x<1.7;x+=.18)for(const s of [-1,1]){
    box('sidingLight',.055,tt-tb,.035,x,(tb+tt)/2,tz+s*1.69);
    box('sidingLight',.035,tt-tb,.055,s*1.69,(tb+tt)/2,tz+x);
  }
  for(const x of [-1.65,1.65])for(const z of [-1.65,1.65])box('trim',.22,tt-tb,.22,x,(tb+tt)/2,tz+z);
  for(const y of [tb,tt])box('trim',3.7,.17,3.7,0,y,tz);
  for(let side=0;side<4;side++){
    const angle=side*Math.PI/2;
    const point=(x:number,y:number,z=1.74)=>[x*Math.cos(angle)+z*Math.sin(angle),y,tz-x*Math.sin(angle)+z*Math.cos(angle)];
    const panel=(mat:string,w:number,h:number,d:number,x:number,y:number,z=1.74)=>{const p=point(x,y,z);box(mat,w,h,d,p[0],p[1],p[2],angle);};
    panel('trim',1.22,1.38,.1,0,12.25);
    const disc=new THREE.CircleGeometry(.52,48);disc.rotateY(angle);disc.translate(...point(0,12.25,1.806) as [number,number,number]);k.geometry('clock',disc);
    for(let hour=0;hour<12;hour++){
      const a=hour*Math.PI/6;
      beam('metal',point(Math.sin(a)*.4,12.25+Math.cos(a)*.4,1.82),point(Math.sin(a)*.47,12.25+Math.cos(a)*.47,1.82),.035);
    }
    beam('metal',point(0,12.25,1.825),point(-.25,12.43,1.825),.045);
    beam('metal',point(0,12.25,1.825),point(.12,12.65,1.825),.035);
    panel('glass',.62,.84,.06,0,10.6);
    for(const x of [-.37,.37])panel('trim',.1,1.02,.12,x,10.6,1.8);
    for(const y of [10.12,10.6,11.08])panel('trim',.82,.085,.12,0,y,1.8);
    panel('trim',.045,.9,.12,0,10.6,1.8);
    beam('trim',point(-.49,11.12,1.8),point(0,11.48,1.8),.1);
    beam('trim',point(0,11.48,1.8),point(.49,11.12,1.8),.1);
  }
  // Four-sided copper spire with a flared lower skirt and seams.
  const rings=[[13.3,1.98],[13.75,1.63],[19.6,.05]];
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2;
    const p=(u:number,y:number,r:number)=>[u*Math.cos(a)+r*Math.sin(a),y,tz-u*Math.sin(a)+r*Math.cos(a)];
    for(let j=0;j<2;j++){
      const [y,r]=rings[j],[ny,nr]=rings[j+1];
      quad('copper',[p(-r,y,r),p(r,y,r),p(nr,ny,nr),p(-nr,ny,nr)]);
      for(let n=-3;n<=3;n++)beam(n===-2?'patina':'metal',p(r*n/3,y,r+.015),p(nr*n/3,ny,nr+.015),.026);
    }
  }
  beam('metal',[0,19.6,tz],[0,21.1,tz],.055);beam('metal',[-.35,20.8,tz],[.35,20.8,tz],.045);
  // White entrance portico: separate posts, entablature, pediment, paneled doors and steps.
  box('reveal',2.1,2.75,.12,0,1.94,11.5);
  for(const x of [-.48,.48]){
    box('trim',.94,2.65,.16,x,1.96,11.59);
    for(const y of [1.25,2.15])box('clock',.69,.65,.045,x,y,11.695);
    box('metal',.035,.17,.08,x>0?.13:-.13,1.9,11.74);
  }
  for(const x of [-1.5,1.5]){
    box('trim',.22,2.75,.22,x,2,13.3);
    for(const y of [.72,3.28])box('trim',.38,.17,.38,x,y,13.3);
  }
  box('trim',3.45,.37,2.05,0,3.4,12.5);
  quad('trim',[[-1.73,3.58,13.55],[1.73,3.58,13.55],[0,4.48,13.55],[0,4.48,13.55]]);
  roof(3.55,2.3,3.6,4.5,0,12.5);
  beam('trim',[0,4.5,13.3],[0,5.05,13.3],.05);beam('trim',[-.17,4.88,13.3],[.17,4.88,13.3],.05);
  for(let i=0;i<5;i++)box('stoneLight',3.65,.14*(5-i),.38,0,.07*(5-i),13.5+i*.38);
  for(const s of [-1,1]){
    beam('trim',[s*1.9,1.52,13.3],[s*1.9,.9,15.3],.09);
    for(let i=0;i<5;i++)box('trim',.07,.78,.07,s*1.9,1.07-i*.12,13.35+i*.46);
  }
  for(let z=-11.5;z<11.5;z+=.7)for(const s of [-1,1])box(Math.round((z+11.5)*10)%3?'stone':'stoneLight',.22,.5,.66,s*5.98,.25,z+.33);
  box('stone',12,.5,.25,0,.25,-11.45);box('stone',12,.5,.25,0,.25,11.45);
  const root=k.finish();
  root.userData={catalogModelId:'greenland-church',distinctBlueprint:true,feature:'church',
    reference:'https://trap.gl/en/kultur/annaassisitta-oqaluffia-greenlands-cathedral/',
    referencePhoto:'Cathedrale_Nuuk_2023_(cropped).jpg',dimensions:'23 × 12 m documented plan; vertical dimensions inferred',
    provenance:'Authored exterior study; not the surveyed wall mesh. Hidden rear openings inferred; no photo textures redistributed.'};
  return root;
}
