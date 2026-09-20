import * as THREE from 'three';
import {serviceParts} from './civic-commerce.ts';
import {landingPadLayout,type LandingPadOptions} from './landing-pad-layout.ts';
type Kit=ReturnType<typeof serviceParts>;
function drum(k:Kit,m:string,r:number,h:number,x:number,y:number,z:number){const g=new THREE.CylinderGeometry(r,r,h,48);g.translate(x,y,z);k.geometry(m,g);}
function circle(k:Kit,m:string,r:number,width:number,x:number,y:number,z:number){const g=new THREE.RingGeometry(r-width/2,r+width/2,96);g.rotateX(-Math.PI/2);g.translate(x,y,z);k.geometry(m,g);}
function pipe(k:Kit,points:number[][],radius=.04){const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),24,radius,8,false);k.geometry('rubber',g);}
function finish(k:Kit,id:string){const root=k.finish();root.userData={modelId:id,status:'in-progress',units:'metres',visualOnly:true,provenance:'Original game-art installation; not an engineering design or certified landing facility.',articulation:null};return root;}

export function createRadarInstallation(){
  const k=serviceParts('Radar_Service_Pedestal','#65766b');
  k.box('concrete',5,.26,4.7,0,.13,0);drum(k,'concrete',1.1,.4,0,.45,0);
  drum(k,'metal',.76,.13,0,.71,0);drum(k,'cladding',.54,1.85,0,1.7,0);
  for(let a=0;a<Math.PI*2;a+=Math.PI/4){
    const x=Math.cos(a),z=Math.sin(a);drum(k,'sill',.065,.10,x*.85,.7,z*.85);
    k.beam('metal',[x*.7,.77,z*.7],[x*.53,1.28,z*.53],.10);
  }
  // Open grating and perimeter guardrail, with an unobstructed stair entrance.
  for(let x=-1.6;x<1.7;x+=.09)for(const side of [-1,1])k.box('metal',.04,.055,.8,x,2.24,side*1.22);
  for(const side of [-1,1]){
    k.box('metal',.78,.075,1.65,side*1.23,2.22,0);
    for(const z of [-1.62,1.62])k.box('metal',.08,1.1,.08,side*1.62,2.8,z);
    for(const y of [2.75,3.32]){
      k.box('metal',.055,.055,3.25,side*1.62,y,0);
      k.box('metal',3.25,.055,.055,0,y,-1.62);
      k.box('metal',.83,.055,.055,side*1.21,y,1.62);
    }
    k.beam('metal',[side*1.6,2.18,-1.3],[side*.5,1,-.5],.10);
  }
  k.box('concrete',1.5,.12,1,0,.06,4.95);
  for(let i=0;i<13;i++)k.box('metal',1.05,.07,.25,0,.19+i*.17,4.69-i*.25);
  for(const x of [-.55,.55]){
    k.beam('metal',[x,1.19,4.69],[x,3.36,1.58],.055);k.beam('metal',[x,.13,4.69],[x,2.18,1.58],.12);
    for(let i=0;i<13;i+=3)k.box('metal',.045,1,.045,x,.69+i*.17,4.69-i*.25);
  }
  drum(k,'rubber',.65,.16,0,2.65,0);drum(k,'metal',.74,.12,0,2.79,0);
  k.box('concrete',1.6,.2,1.3,2.9,.1,-.8);k.box('cladding',1.25,1.7,1,2.9,1.05,-.8);
  k.box('roof',1.4,.09,1.14,2.9,1.96,-.8);
  for(let y=.4;y<1;y+=.10)k.box('metal',1.05,.045,.06,2.9,y,-.275);
  k.box('door',1.06,.68,.045,2.9,1.48,-.275);k.box('metal',.04,.22,.055,3.31,1.44,-.23);
  pipe(k,[[2.3,.35,-.8],[1.5,.3,-.8],[.5,.4,-.6],[.52,1.8,-.3]]);
  // Cabinet seams, terminal housings and bolted service panels.
  for(const x of [2.38,3.42])for(const y of [1.17,1.8])drum(k,'metal',.022,.025,x,y,-.25);
  for(const y of [1.25,1.68])k.box('metal',.07,.13,.045,2.39,y,-.24);
  k.box('rubber',.15,.08,.06,3.22,1.76,-.23);
  for(const z of [-1.05,-.65]){k.box('metal',.065,.25,.2,2.245,.44,z);pipe(k,[[2.22,.43,z],[2.05,.32,z],[1.9,.3,z]],.023);}
  for(let a=0;a<Math.PI*2;a+=Math.PI/8)drum(k,'sill',.03,.035,Math.cos(a)*.66,2.87,Math.sin(a)*.66);

  const head=serviceParts('Reflector_And_Yoke','#66766c');
  drum(head,'metal',.56,.18,0,.06,0);
  for(const x of [-.8,.8]){
    head.box('cladding',.19,1.48,.52,x,.72,0);
    const bearing=new THREE.CylinderGeometry(.25,.25,.25,32);bearing.rotateZ(Math.PI/2);bearing.translate(x,1.35,0);head.geometry('metal',bearing);
  }
  head.box('metal',1.65,.16,.58,0,.16,0);
  head.box('cladding',.5,.6,.55,1.13,1.1,0);
  head.box('rubber',.025,.38,.38,1.392,1.1,0);
  for(const x of [-.8,.8]){head.box('metal',.23,.075,.61,x,.35,0);head.box('metal',.23,.075,.61,x,1.12,0);}
  for(let y=.87;y<1.35;y+=.09)head.box('metal',.52,.026,.62,1.13,y,0);
  const reflector=serviceParts('Radar_Reflector','#bfc9c5');
  // Elliptical concave reflector with physical shell thickness and rear ribbing.
  const rx=2.15,ry=1.18,depth=.58;
  const point=(r:number,a:number,offset=0)=>[rx*r*Math.cos(a),ry*r*Math.sin(a),depth*r*r+offset];
  const positions:number[]=[],indices:number[]=[],uv:number[]=[];
  for(let ring=0;ring<=18;ring++)for(let segment=0;segment<=96;segment++){
    const r=ring/18,a=segment/96*Math.PI*2;positions.push(...point(r,a));uv.push(.5+r*Math.cos(a)/2,.5+r*Math.sin(a)/2);
  }
  for(let ring=0;ring<18;ring++)for(let s=0;s<96;s++){const a=ring*97+s,b=a+97;indices.push(a,b,b+1,a,b+1,a+1);}
  const skin=new THREE.BufferGeometry();skin.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));skin.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));skin.setIndex(indices);skin.computeVertexNormals();reflector.geometry('trim',skin);
  const back=skin.clone();back.translate(0,0,-.045);const idx=back.index!;for(let i=0;i<idx.count;i+=3){const a=idx.getX(i);idx.setX(i,idx.getX(i+2));idx.setX(i+2,a);}back.computeVertexNormals();reflector.geometry('cladding',back);
  for(let i=0;i<96;i++)reflector.beam('metal',point(1,i*Math.PI/48),point(1,(i+1)*Math.PI/48),.055);
  for(let i=0;i<12;i++)for(let r=.15;r<1;r+=.085)reflector.beam('metal',point(r,i*Math.PI/6,-.09),point(Math.min(1,r+.085),i*Math.PI/6,-.09),.06);
  reflector.box('metal',1.7,.18,.25,0,0,-.12);
  for(const a of [Math.PI/2,Math.PI*7/6,Math.PI*11/6])reflector.beam('metal',point(.88,a),[0,0,1.35],.045);
  reflector.box('cladding',.27,.22,.32,0,0,1.35);reflector.box('rubber',.18,.14,.025,0,0,1.53);
  for(const x of [-.8,.8])head.beam('metal',[x,1.35,0],[x,1.35,.42],.13);
  const elevation=reflector.finish();elevation.name='radar-elevation';elevation.position.set(0,1.35,.48);elevation.rotation.x=-.17;
  const azimuth=head.finish();azimuth.name='radar-azimuth';azimuth.position.y=2.86;azimuth.add(elevation);
  const root=finish(k,'sensor-radar');root.add(azimuth);root.userData.articulation='radar-azimuth';root.userData.elevationNode='radar-elevation';return root;
}

export function createLandingFacility(helicopter:boolean,options:LandingPadOptions={}){
  const id=helicopter?'concrete-helicopter-pad':'concrete-drone-pad',k=serviceParts(id,'#627578');
  const layout=landingPadLayout(options),size=layout.size,half=size/2,h=layout.surfaceY;
  // Individually cast panels, narrow expansion joints and a lower perimeter apron.
  k.box('concrete',size+1,.10,size+1,0,.05,0);
  const cells=Math.ceil(size/3),pitch=size/cells;
  for(let x=0;x<cells;x++)for(let z=0;z<cells;z++)k.box('concrete',pitch-.018,.15,pitch-.018,-half+(x+.5)*pitch,.165,-half+(z+.5)*pitch);
  const radius=layout.clearRadius;
  circle(k,'sign',radius,helicopter?.22:.085,0,h+.008,0);
  for(const s of [-1,1]){
    k.box('sign',size-.6,.007,.14,0,h+.007,s*(half-.3));k.box('sign',.14,.007,size-.6,s*(half-.3),h+.007,0);
  }
  if(helicopter){
    for(const s of [-1,1])k.box('sign',.55,.009,4.2,s*1.35,h+.012,0);
    k.box('sign',2.7,.009,.55,0,h+.012,0);
    // Segmented approach stripe is paint, with no raised fittings in the landing area.
    for(let z=radius+.5;z<half-.5;z+=.6)k.box('safety',.24,.008,.35,0,h+.008,z);
  }else{
    // Distinct drone target: four rotor rings and a compact central registration cross.
    for(const x of [-2,2])for(const z of [-2,2]){
      circle(k,'sign',.8,.18,x,h+.013,z);k.beam('sign',[x,h+.015,z],[0,h+.015,0],.18);
    }
    k.box('sign',.38,.009,.38,0,h+.018,0);
    for(const x of [-.18,.18])k.box('metal',.08,.005,.24,x,h+.004,.1);
    k.box('concrete',1.3,.14,1.15,half+1.3,.07,-half+.5);
    k.box('cladding',.86,1.15,.7,half+1.3,.715,-half+.5);
    k.box('roof',1,.07,.82,half+1.3,1.32,-half+.5);
    k.box('glass',.44,.24,.03,half+1.3,1.05,-half+.87);
    for(let y=.35;y<.7;y+=.08)k.box('metal',.65,.025,.035,half+1.3,y,-half+.87);
    pipe(k,[[half+.88,.35,-half+.5],[half+.7,.15,-half+.5],[half+.3,.13,-half+.5]]);
  }
  // Flush inset perimeter lights, drain channels and tie-down recesses.
  for(const s of [-1,1]){
    for(let u=-half+.5;u<=half-.4;u+=3){
      for(const [x,z] of [[u,s*(half+.18)],[s*(half+.18),u]]){drum(k,'metal',.085,.012,x,.107,z);drum(k,'goods',.05,.008,x,.117,z);}
    }
    for(let u=-half;u<half;u+=.13){k.box('metal',.065,.035,.25,u,.113,s*(half+.33));}
    for(const x of [-half+.65,half-.65]){
      drum(k,'reveal',.12,.004,x,h+.003,s*(half-.65));circle(k,'metal',.075,.018,x,h+.009,s*(half-.65));
    }
  }
  const rampWidth=4;
  k.quad('concrete',[[-rampWidth/2,.02,half+1.7],[rampWidth/2,.02,half+1.7],[rampWidth/2,h,half],[-rampWidth/2,h,half]]);
  const root=finish(k,id);root.userData.landingSurface={center:[0,h,0],width:size,length:size,clearRadius:radius,aircraftEnvelope:layout.aircraft,clearanceMeters:layout.clearance,allHeadings:true,simulationReady:false};
  const lights=root.getObjectByName('goods') as THREE.Mesh;if(lights){const mat=lights.material as THREE.MeshStandardMaterial;mat.color.set('#4f9e8b');mat.emissive.set('#245546');mat.emissiveIntensity=.35;}
  return root;
}
