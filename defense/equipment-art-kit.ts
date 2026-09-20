import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {architectureKit} from '../buildings/architecture-kit.ts';

/** Reusable exterior-only art parts. No operational dimensions or performance model. */
export function equipmentArtKit(name:string,paint='#b6a58a'){
  const k=architectureKit(name,{
    paint:[paint,.63,.13],edge:['#c6b99d',.49,.22],dark:['#303632',.73,.2],
    steel:['#778080',.34,.75],rubber:['#242725',.93,0],lens:['#23515e',.13,.7],
    white:['#c9c9ba',.65,.05],label:['#3e453f',.82,0],yellow:['#c6a440',.65,.1],
    red:['#8b392b',.49,.15],grille:['#4a504a',.82,.1],
  });
  function panel(key:string,w:number,h:number,d:number,x:number,y:number,z:number,r=.025){
    const g=new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/4,h/4,d/4));g.translate(x,y,z);k.geometry(key,g);
  }
  function cylinder(key:string,r:number,h:number,x:number,y:number,z:number,axis='y',segments=32,open=false){
    const g=new THREE.CylinderGeometry(r,r,h,segments,1,open);if(axis==='z')g.rotateX(Math.PI/2);if(axis==='x')g.rotateZ(Math.PI/2);
    g.translate(x,y,z);k.geometry(key,g);
  }
  function ring(key:string,r:number,t:number,x:number,y:number,z:number,axis='z'){
    const g=new THREE.TorusGeometry(r,t,6,40);if(axis==='y')g.rotateX(Math.PI/2);if(axis==='x')g.rotateY(Math.PI/2);
    g.translate(x,y,z);k.geometry(key,g);
  }
  function cable(points:number[][],radius=.025,key='rubber'){
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    k.geometry(key,new THREE.TubeGeometry(curve,24,radius,6,false));
  }
  function bolts(x:number,y:number,z:number,w:number,h:number){
    for(const s of [-1,1])for(const t of [-1,1])cylinder('steel',.022,.025,x+s*w/2,y+t*h/2,z,'z',6);
  }
  function hatch(x:number,y:number,z:number,w:number,h:number){
    panel('dark',w,h,.025,x,y,z);panel('paint',w-.045,h-.045,.03,x,y,z+.022);
    for(const s of [-1,1])panel('steel',.055,.12,.035,x-w/2+.045,y+s*h*.3,z+.05);
    panel('dark',.035,.16,.055,x+w*.34,y,z+.065);bolts(x,y,z+.04,w-.13,h-.13);
  }
  function grille(x:number,y:number,z:number,w:number,h:number){
    panel('dark',w,h,.04,x,y,z);
    for(let u=-w/2+.06;u<w/2;u+=.08)k.box('grille',.018,h-.04,.03,x+u,y,z+.025);
    for(let v=-h/2+.04;v<h/2;v+=.085)k.box('steel',w-.035,.012,.02,x,y+v,z+.042);
  }
  function markings(x:number,y:number,z:number,scale=1){
    k.box('label',.18*scale,.27*scale,.008,x,y,z);
    for(let i=0;i<4;i++)k.box('white',(.12-i*.015)*scale,.012*scale,.011,x,y+(.08-i*.05)*scale,z+.006);
    k.box('yellow',.08*scale,.055*scale,.009,x,y-.08*scale,z+.009);
  }
  function finish(){
    const root=k.finish();
    root.traverse(o=>{if(!(o instanceof THREE.Mesh))return;
      // Deterministic, baked vertex patina works in GLB, WebGL and WebGPU alike.
      if(!['paint','edge','steel','dark'].includes(o.material.name))return;
      const p=o.geometry.attributes.position,n=o.geometry.attributes.normal,colors=[];
      for(let i=0;i<p.count;i++){
        const wave=Math.sin(p.getX(i)*13+p.getY(i)*7+p.getZ(i)*11)*.018;
        const v=.95+wave+Math.max(0,n.getY(i))*.045;
        colors.push(v,v*.993,v*.976);
      }
      o.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));o.material.vertexColors=true;
    });return root;
  }
  return {...k,panel,cylinder,ring,cable,bolts,hatch,grille,markings,finish};
}
export type ArtKit=ReturnType<typeof equipmentArtKit>;

export function platform(k:ArtKit,length:number,width:number,wheels:boolean){
  for(const x of [-width/2+.16,width/2-.16])k.panel('dark',.2,.32,length,x,.75,0);
  for(let z=-length/2+.25;z<length/2;z+=.65)k.box('steel',width,.12,.08,0,.85,z);
  k.panel('paint',width,.16,length,0,1,0);
  for(const s of [-1,1]){
    for(let z=-length/2+.15;z<length/2;z+=.28)k.box('steel',.18,.012,.07,s*(width/2-.14),1.09,z);
    for(let z=-length/2+.3;z<length/2;z+=.8){k.box('white',.018,.07,.24,s*(width/2+.005),.97,z);k.box('red',.02,.07,.12,s*(width/2+.008),.97,z+.12);}
  }
  if(wheels)for(const z of [-length/2+1,-length/2+2.25]){
    k.cylinder('dark',.095,width+.45,0,.56,z,'x');
    for(const s of [-1,1]){
      const x=s*(width/2+.1);
      k.cylinder('rubber',.55,.38,x,.56,z,'x');k.cylinder('steel',.3,.4,x,.56,z,'x');k.cylinder('dark',.15,.43,x,.56,z,'x');
      k.ring('dark',.4,.025,x+s*.2,.56,z,'x');
      for(let a=0;a<Math.PI*2;a+=Math.PI/5)k.cylinder('edge',.028,.445,x,.56+Math.sin(a)*.21,z+Math.cos(a)*.21,'x',6);
      for(let a=0;a<Math.PI*2;a+=Math.PI/20){const g=new THREE.BoxGeometry(.38,.035,.095);g.rotateX(-a);g.translate(x,.56+Math.cos(a)*.54,z+Math.sin(a)*.54);k.geometry('dark',g);}
      k.panel('paint',.6,.1,1.25,x,1.15,z);k.box('rubber',.5,.37,.04,x,.87,z-.64);
    }
  }
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*(width/2+.65),z=t*(length/2-.4);
    k.beam('paint',[s*width/2,.79,z],[x,.72,z],.18);
    k.cylinder('paint',.12,.55,x,.55,z);k.cylinder('steel',.065,.38,x,.25,z);
    k.panel('dark',.6,.075,.6,x,.038,z);k.bolts(x,.62,z+.13,.15,.2);
  }
}

export function enclosure(k:ArtKit,x:number,z:number,w:number,h:number,d:number,bottom:number){
  k.panel('paint',w,h,d,x,bottom+h/2,z,.06);
  for(const s of [-1,1])k.panel('edge',.08,h,.08,x+s*(w/2-.04),bottom+h/2,z+d/2+.015);
  k.panel('edge',w+.08,.08,d+.08,x,bottom+h+.02,z);
  k.hatch(x-w*.22,bottom+h*.43,z+d/2+.02,w*.43,h*.65);
  k.hatch(x+w*.24,bottom+h*.43,z+d/2+.02,w*.43,h*.65);
  k.grille(x,bottom+h*.87,z+d/2+.035,w*.83,h*.16);
  k.markings(x+w*.23,bottom+h*.56,z+d/2+.075,.9);
}
