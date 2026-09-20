import * as THREE from 'three';
import {equipmentArtKit,enclosure,type ArtKit} from '../defense/equipment-art-kit.ts';
import {COMMUNICATIONS_CATALOG,COMMUNICATIONS_IDS} from './catalog.js';
export {COMMUNICATIONS_CATALOG,COMMUNICATIONS_IDS};
const kit=(name:string)=>equipmentArtKit(name,'#c4cdd0');
function slab(k:ArtKit,w:number,d:number){k.panel('edge',w,.2,d,0,.1,0);}
function ladder(k:ArtKit,x:number,z:number,h:number){
 for(const s of [-1,1])k.beam('steel',[x+s*.3,.2,z],[x+s*.3,h,z],.045);
 for(let y=.35;y<h;y+=.28)k.beam('steel',[x-.32,y,z],[x+.32,y,z],.035);
 for(let y=.5;y<h;y+=1.2)for(const s of [-1,1])k.beam('steel',[x+s*.3,y,z],[x+s*.3,y,z-.2],.045);
}
function steps(k:ArtKit,z:number,height:number,width=1.2){
 const n=Math.ceil(height/.18);for(let i=0;i<n;i++)k.box('steel',width,.06,.3,0,(i+1)*height/n,z-i*.28);
 for(const s of [-1,1]){const x=s*width/2;k.beam('steel',[x,.05,z+.14],[x,height,z-(n-1)*.28],.08);k.beam('steel',[x,1,z+.14],[x,height+1,z-(n-1)*.28],.04);for(const i of [0,n-1])k.beam('steel',[x,(i+1)*height/n,z-i*.28],[x,(i+1)*height/n+1,z-i*.28],.04);}
}
function dome(k:ArtKit,r:number,y:number){
 const g=new THREE.IcosahedronGeometry(r,2);g.translate(0,y,0);k.geometry('white',g);
 // Triangle panel seams follow the actual faceted shell, not a painted grid.
 const edges=new THREE.EdgesGeometry(g,1),p=edges.attributes.position;
 for(let i=0;i<p.count;i+=2)k.beam('steel',[p.getX(i),p.getY(i),p.getZ(i)],[p.getX(i+1),p.getY(i+1),p.getZ(i+1)],.014);
 edges.dispose();
}
function telescope(){
 const k=kit('optical-telescope');k.cylinder('white',.32,1.3,0,0,0,'z');
 for(const z of [-.64,.46])k.ring('dark',.33,.04,0,0,z);
 k.cylinder('dark',.295,.035,0,0,.66,'z');k.cylinder('lens',.25,.012,0,0,.682,'z');
 k.panel('dark',.24,.24,.32,0,0,-.8);k.panel('paint',.22,.18,.36,.37,.15,-.4);
 k.cylinder('dark',.065,.1,.37,.15,-.19,'z');
 for(const x of [-.4,.4])k.panel('steel',.09,.14,1,x,-.22,0);
 return k.finish();
}
function dish(radius=1.5){
 const k=kit('reflector'),profile=[];
 for(let i=0;i<=20;i++){const r=radius*i/20;profile.push(new THREE.Vector2(r,.22*(r/radius)**2));}
 const g=new THREE.LatheGeometry(profile,64);g.rotateX(Math.PI/2);k.geometry('white',g);
 k.ring('steel',radius,.035,0,0,.22);
 const support=kit('reflector-back-frame');
 support.cylinder('steel',.13,.2,0,0,-.1,'z');
 for(let a=0;a<Math.PI*2;a+=Math.PI/4){
  for(let i=0;i<8;i++){const r0=radius*i/8,r1=radius*(i+1)/8;
   support.beam('steel',[Math.cos(a)*r0,Math.sin(a)*r0,.22*(r0/radius)**2-.07],[Math.cos(a)*r1,Math.sin(a)*r1,.22*(r1/radius)**2-.07],.035);}
  for(const f of [.5,1])support.beam('steel',[Math.cos(a)*radius*f,Math.sin(a)*radius*f,.22*f*f-.07],[Math.cos(a)*radius*f,Math.sin(a)*radius*f,.22*f*f],.04);
 }
 k.root.add(support.finish());
 for(let a=0;a<Math.PI*2;a+=Math.PI*2/3)k.beam('steel',[Math.cos(a)*radius*.85,Math.sin(a)*radius*.85,.16],[0,0,radius*.65],.035);
 k.cylinder('dark',.09,.22,0,0,radius*.65,'z');k.cylinder('white',.12,.08,0,0,radius*.65+.12,'z');
 const root=k.finish();root.position.z=.4;root.traverse(o=>{if(o instanceof THREE.Mesh)o.material.side=THREE.DoubleSide;});return root;
}
function mount(root:THREE.Group,head:THREE.Group,y:number){
 const base=kit('antenna-pedestal');base.cylinder('paint',.33,y-.2,0,(y+.2)/2,0);base.cylinder('dark',.48,.15,0,.28,0);
 root.add(base.finish());const yaw=new THREE.Group();yaw.name='network-azimuth';yaw.position.y=y;
 const fork=kit('pointing-yoke');fork.panel('steel',1,.12,.35,0,-.5,0);
 for(const s of [-1,1]){fork.panel('paint',.14,.65,.35,s*.5,-.22,0);fork.cylinder('dark',.14,.19,s*.5,0,0,'x');}
 yaw.add(fork.finish());const pitch=new THREE.Group();pitch.name='network-elevation';pitch.add(head);
 const coupling=kit('elevation-load-frame');coupling.cylinder('steel',.08,1,0,0,0,'x');
 if(head.name==='reflector')coupling.beam('steel',[0,0,0],[0,0,.25],.16);
 else for(const s of [-1,1])coupling.beam('steel',[s*.4,0,0],[s*.4,-.22,0],.09);
 pitch.add(coupling.finish());pitch.rotation.x=-.35;yaw.add(pitch);root.add(yaw);
 root.userData.articulation=yaw.name;root.userData.elevationNode=pitch.name;
}
function container(k:ArtKit,w:number,d:number,h:number){
 enclosure(k,0,0,w,h,d,.3);
 for(const s of [-1,1])for(let z=-d/2+.12;z<d/2;z+=.22)k.box('edge',.035,h-.15,.035,s*(w/2+.01),h/2+.3,z);
 for(const s of [-1,1])for(const t of [-1,1])k.panel('dark',.22,.3,.22,s*(w/2-.12),.15,t*(d/2-.12));
 k.panel('white',w+.12,.08,d+.12,0,h+.35,0);
}
export function createCommunicationsModel(id:string){
 const profile=COMMUNICATIONS_CATALOG[id];if(!profile)throw new Error(`Unknown communications model: ${id}`);
 const k=kit(id);let root:THREE.Group;
 switch(id){
 case 'network-radome':case 'network-radome-tower':{
  const tall=id.endsWith('tower'),deck=tall?7:1,r=tall?2:2.6;slab(k,5,5);
  for(const x of [-1.7,1.7])for(const z of [-1.7,1.7]){k.beam('steel',[x,.2,z],[x,deck,z],.16);k.panel('dark',.45,.08,.45,x,.24,z);}
  for(let y=.3;y<deck-.2;y+=1.6)for(const s of [-1,1]){
   const top=Math.min(y+1.6,deck);k.beam('steel',[-1.7,top,s*1.7],[1.7,y,s*1.7],.065);k.beam('steel',[s*1.7,top,-1.7],[s*1.7,y,1.7],.065);for(const t of [-1,1]){k.beam('steel',[-1.7,y,s*1.7],[1.7,top,s*1.7],.065);k.beam('steel',[t*1.7,y,-1.7],[t*1.7,top,1.7],.065);}
  }
  k.panel('steel',4.7,.16,4.7,0,deck,0);k.cylinder('paint',1.5,.6,0,deck+.3,0);dome(k,r,deck+r*.92);
  ladder(k,0,2.4,deck+.9);for(const x of [-2.25,2.25]){k.beam('steel',[x,deck+1,-2.25],[x,deck+1,2.25],.045);for(const z of [-2.25,0,2.25])k.beam('steel',[x,deck,z],[x,deck+1,z],.045);}
  k.cable([[1.65,deck,1.7],[1.65,.5,1.7],[.8,.3,1.7]],.045);break;
 }
 case 'network-leo-panel':{
  slab(k,1.3,1.3);for(const x of [-.4,.4])k.beam('steel',[x,.22,-.45],[x,.22,.45],.065);
  k.cylinder('steel',.045,.5,0,.48,0);const p=kit('electronic-array');p.panel('dark',.65,.07,1,0,0,0);p.panel('white',.62,.025,.97,0,.047,0);const panel=p.finish();panel.rotation.x=.25;panel.position.y=.8;k.root.add(panel);k.cable([[0,.75,0],[.15,.4,.1],[.4,.22,.35]],.014);break;
 }
 case 'network-tracking-dish':slab(k,3.2,3.2);root=k.finish();mount(root,dish(),2.6);return finish(root,id);
 case 'network-optical-observatory':{
  slab(k,5.5,5.5);k.cylinder('paint',2.1,1.8,0,1.1,0);k.ring('steel',2.12,.06,0,2.02,0,'y');k.hatch(0,1.05,2.11,.9,1.65);steps(k,2.65,.2);
  // Single forward meridian slit (+Z); the rear hemisphere stays closed.
  const shell=new THREE.Group();shell.name='observatory-dome';
  {const g=new THREE.SphereGeometry(2.13,64,24,.32,Math.PI*2-.64,0,Math.PI/2);g.translate(0,2,0);g.rotateY(Math.PI/2);const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:'#e2e5df',roughness:.65,side:THREE.DoubleSide}));shell.add(m);}
  k.root.add(shell);root=k.finish();mount(root,telescope(),2.8);root.userData.domeNode=shell.name;return finish(root,id);
 }
 case 'network-optical-container':{container(k,2.5,4.5,2.5);const access=kit('side-access-ladder');ladder(access,0,1.48,3.5);access.root.rotation.y=Math.PI/2;access.root.position.z=-1.3;k.root.add(access.finish());root=k.finish();mount(root,telescope(),3.9);return finish(root,id);}
 case 'network-microwave-backhaul':{
  slab(k,1.4,1.4);k.cylinder('steel',.09,3,0,1.7,0);const d=dish(.55);d.position.set(0,2.8,.3);k.root.add(d);
  const bracket=kit('fixed-dish-pole-bracket');bracket.beam('steel',[0,2.8,0],[0,2.8,.15],.13);for(const y of [2.65,2.95]){bracket.ring('steel',.105,.025,0,y,0,'y');bracket.beam('steel',[0,y,0],[0,2.8,.12],.055);}k.root.add(bracket.finish());
  enclosure(k,.3,-.13,.4,.65,.25,1.4);k.cable([[.3,1.5,0],[.2,.3,0],[.5,.22,.1]],.023);break;
 }
 case 'network-fiber-cabinet':slab(k,1.7,1);enclosure(k,0,0,1.4,1.6,.65,.3);for(const x of [-.45,0,.45])k.cylinder('dark',.06,.18,x,.25,0);break;
 case 'network-shelter':{
  slab(k,4.4,6);container(k,3.2,5,2.7);steps(k,3,.3);const ac=kit('external-cooling');enclosure(ac,0,0,.7,1.5,.6,0);ac.grille(0,.7,.32,.55,1.1);ac.root.position.set(1.98,.4,-1.2);k.root.add(ac.finish());k.cable([[1.65,.65,-1.2],[1.75,.65,0],[1.65,.65,1.8]],.04,'steel');break;
 }
 case 'network-server-rack':{
  k.panel('dark',.72,.1,1,0,.05,0);for(const x of [-.32,.32])for(const z of [-.45,.45])k.box('steel',.045,2.05,.045,x,1.075,z);k.panel('dark',.72,.07,1,0,2.13,0);
  for(let i=0;i<11;i++){const y=.23+i*.165;k.panel('dark',.6,.13,.8,0,y,0);k.panel('paint',.59,.12,.025,0,y,.415);for(let j=0;j<8;j++){k.box('dark',.04,.045,.015,-.24+j*.064,y,.434);k.box('lens',.012,.012,.02,-.24+j*.064,y+.036,.436);}for(const x of [-.27,.27])k.panel('steel',.025,.08,.04,x,y,.45);}
  for(let i=0;i<5;i++)k.cable([[-.23+i*.09,1.88,.45],[-.25+i*.09,1.7,.55],[.28,1.55-i*.15,.5],[.29,.18,.4]],.009,i%2?'yellow':'lens');break;
 }
 case 'network-sky-monitor':{
  slab(k,1.2,1.2);k.cylinder('steel',.09,1.4,0,.9,0);k.panel('white',.6,.16,.45,0,1.66,0);const g=new THREE.SphereGeometry(.18,32,16,0,Math.PI*2,0,Math.PI/2);g.translate(-.12,1.75,0);k.geometry('lens',g);k.cylinder('dark',.075,.25,.2,1.84,0);for(let y=1.78;y<1.98;y+=.05)k.ring('white',.09,.018,.2,y,0,'y');break;
 }
 case 'network-generator':{
  slab(k,2,3.7);container(k,1.5,3.1,1.65);for(const s of [-1,1]){const vent=kit('radiator');vent.grille(0,.9,0,.95,1.1);vent.root.rotation.y=s*Math.PI/2;vent.root.position.set(s*.78,.3,-.7);k.root.add(vent.finish());}k.cylinder('dark',.07,.8,.4,2.28,-1);k.cylinder('steel',.13,.45,.4,2.3,-1);k.panel('dark',.28,.025,.28,.4,2.7,-1);break;
 }
 case 'network-battery':slab(k,2.6,1.25);for(const x of [-.62,.62]){enclosure(k,x,0,1.05,2,.8,.3);k.box('yellow',.18,.15,.01,x,1.6,.455);}enclosure(k,0,.48,.35,.5,.2,.55);break;
 case 'network-fuel-tank':{
  slab(k,2.4,4);for(const z of [-1,1])k.panel('steel',1.7,.6,.35,0,.5,z);k.cylinder('white',.78,3,0,1.15,0,'z');for(const z of [-1.48,1.48])k.ring('steel',.76,.035,0,1.15,z);k.cylinder('steel',.07,.35,.3,2,0);k.cylinder('dark',.1,.06,.3,2.2,0);k.cylinder('steel',.04,.65,-.3,2.05,-.6);k.panel('dark',.16,.04,.16,-.3,2.39,-.6);enclosure(k,0,1.65,.65,.6,.3,.4);break;
 }
 }
 return finish(k.finish(),id);
}
function finish(root:THREE.Group,id:string){root.name=id;root.userData={...root.userData,modelId:id,units:'metres',visualOnly:true,simulationReady:false,artRevision:1,referenceUrl:COMMUNICATIONS_CATALOG[id].reference};return root;}
