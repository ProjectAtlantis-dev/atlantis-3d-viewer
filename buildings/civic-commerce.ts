import * as THREE from 'three';
import { architectureKit } from './architecture-kit.ts';
import { timberFacadeKit } from './timber-facade-kit.ts';

export function serviceParts(name:string,color:string){
  return architectureKit(name,{
    cladding:[color,.84,0],battens:[color,.77,0],trim:['#deded3',.75,0],
    glass:['#304954',.2,.12],sill:['#858e88',.6,.3],reveal:['#222b28',.98,0],
    roof:['#293136',.91,.02],metal:['#515e61',.59,.45],wood:['#9f8462',.92,0],
    concrete:['#989b94',1,0],door:['#d2d7ce',.78,.02],rubber:['#252a2a',.99,0],
    roomWall:['#565347',.98,0],roomFloor:['#75786e',.95,0],curtain:['#a7a99a',.98,0],
    safety:['#d3ad39',.78,0],sign:['#ddd9c8',.82,0],goods:['#617d85',.65,.1],
  });
}
const parts=serviceParts;
type Kit=ReturnType<typeof parts>;
export function finishServiceModel(k:Kit,id:string,feature:string,reference:string){
  const root=k.finish();root.userData={catalogModelId:id,feature,distinctBlueprint:true,reference,
    provenance:'Authored architectural study. Dimensions, hidden elevations and interior details inferred; surveyed wall geometry is separate.'};return root;
}
const finish=finishServiceModel;
export function gableRoof(k:Kit,cx:number,cz:number,w:number,d:number,eave:number,ridge:number,opening?:{halfWidth:number;z0:number;z1:number}){
  for(const s of [-1,1]){
    const p=(x:number,z:number)=>[cx+s*x,ridge-(ridge-eave)*x/(w/2),cz+z];
    const face=(x0:number,x1:number,z0:number,z1:number)=>{
      const points=[p(x0,z0),p(x1,z0),p(x1,z1),p(x0,z1)];
      k.quad('roof',s===1?points.reverse():points);
    };
    if(opening){
      face(0,w/2,-d/2,opening.z0);face(0,w/2,opening.z1,d/2);
      face(opening.halfWidth,w/2,opening.z0,opening.z1);
    }else face(0,w/2,-d/2,d/2);
    for(const z of [-d/2,d/2])k.beam('trim',p(0,z),p(w/2,z),.15);
    k.box('metal',.12,.12,d,cx+s*w/2,eave,cz);
  }
  if(opening){
    for(const [a,b] of [[-d/2,opening.z0],[opening.z1,d/2]])k.box('metal',.17,.12,b-a,cx,ridge+.025,cz+(a+b)/2);
  }else k.box('metal',.17,.12,d,cx,ridge+.025,cz);
}
function steps(k:Kit,x:number,z:number,width:number,height:number){
  const n=Math.ceil(height/.17);
  for(let i=0;i<n;i++)k.box('concrete',width,height*(n-i)/n,.3,x,height*(n-i)/(2*n),z+i*.3);
  for(const s of [-1,1]){
    k.beam('metal',[x+s*width/2,height+.9,z],[x+s*width/2,.9,z+n*.3],.06);
    for(let i=0;i<=n;i+=2)k.box('metal',.05,.9,.05,x+s*width/2,height*(n-i)/n+.45,z+i*.3);
  }
}
function skylight(k:Kit,x:number,z:number,w:number,d:number,y:number){
  k.box('trim',w,.2,d,x,y,z);k.box('glass',w-.18,.025,d-.18,x,y+.115,z);
  for(let u=-w/2+.7;u<w/2;u+=.7)k.box('metal',.035,.03,d-.15,x+u,y+.14,z);
}

export function createFireStationModel(){
  const k=parts('Nuuk_Inspired_Fire_Station','#853832'),{box,beam}=k;
  const {facade}=timberFacadeKit(k),bays=10,pitch=5.5,width=bays*pitch+1.2,front=10;
  // Two-storey staff wing above the first five bays, then a lower apparatus hall.
  box('concrete',width,.35,20,0,.175,0);box('roomFloor',width-.4,.08,19.6,0,.39,0);
  for(let i=0;i<bays;i++){
    const x=-width/2+.6+pitch*(i+.5),height=i<5?11.3:7.0;
    box('cladding',.7,height,20,x-pitch/2,height/2,0);
    box('cladding',pitch-.7,1.5,.24,x,5.9,front);
    if(i<5){
      const f=facade(x,front),o={u:0,bottom:7.15,w:i===0?3.4:1.55,h:1.6};
      f.boards(pitch-.7,6.65,()=>height,[o]);f.window(o,i===0?3:1);
    }
    // Horizontal folded-metal rainscreen above the doors and staff windows.
    for(let y=5.25;y<height;y+=.14){
      if(i<5&&y>7.03&&y<8.88)continue;
      box('battens',pitch-.68,.045,.07,x,y,front+.155);
    }
    for(const sx of [-2.32,2.32])box('rubber',.12,4.8,.15,x+sx,2.75,front+.02);
    box('rubber',4.7,.12,.15,x,5.1,front+.02);
    if(i>=5)box('cladding',pitch-.7,.36,.24,x,6.82,front);
    // One partly open shutter exposes the bay depth, remaining doors are insulated sectional panels.
    const open=i===8;
    for(let row=0;row<11;row++){
      const y=.55+row*.43;
      if(open&&row<6)continue;
      if(row===3){
        for(let pane=0;pane<4;pane++){
          box('door',1.12,.45,.07,x-1.68+pane*1.12,y,front+.13);
          box('glass',.95,.26,.08,x-1.68+pane*1.12,y,front+.18);
        }
      }else box('door',4.48,.415,.075,x,y,front+.13);
    }
    if(open){
      // Remove the opening's backing: a true open bay, with maintenance furniture behind it.
      box('roomWall',4.75,4.5,.15,x,2.7,-6);
      box('metal',3,.9,.8,x,1.05,-4.7);box('wood',3.1,.12,.9,x,1.57,-4.7);
      for(const sx of [-1.7,1.7])for(const y of [1,2,3])box('safety',.45,.4,.5,x+sx,y,-3.5);
    }
    for(const sx of [-2.42,2.42]){
      box('metal',.095,4.95,.16,x+sx,2.78,front+.2);
      for(const y of [.55,.9,1.25])box('metal',.62,.1,.12,x+sx,y,front+.75);
      box('rubber',.13,1.4,.13,x+sx,.7,front+.75);
    }
    box('metal',.3,.15,.35,x+2.3,5.02,front+.3);
    box('sign',.24,.075,.24,x+2.3,4.93,front+.35);
    box('roof',pitch+.02,.22,20.4,x,height+.09,0);
    box('metal',pitch,.16,.14,x,height+.24,front+.1);
    box('cladding',pitch,height,.18,x,height/2,-10);
    if(i===1||i===6)skylight(k,x,0,3.3,5,height+.28);
    box('safety',.08,.012,5,x-2.6,.363,12.5);
  }
  // End wall, rear staff entrance, external heat-pump equipment and service yard.
  box('cladding',.3,7,20,width/2,3.5,0);
  box('concrete',width, .16,6,0,.08,13);
  for(const x of [-18,-8,2,12,22]){
    box('metal',1.4,1.4,.8,x,1.6,-10.5);
    for(let y=1;y<2.3;y+=.11)box('rubber',1.2,.035,.04,x,y,-10.94);
  }
  box('door',1.1,2.2,.18,24,1.5,-10.14);steps(k,24,-12.2,1.5,.4);
  const root=finish(k,'greenland-fire-station','fire','https://www.lindabdoors.com/case-nuuk');
  return root;
}

export function createSettlementShopModel(){
  const k=parts('Settlement_Timber_Shop','#a64435'),{box}=k,{facade}=timberFacadeKit(k);
  const w=14,d=20,base=.65,eave=4.4,ridge=8.4;
  box('concrete',w,.6,d,0,.3,0);
  const f=facade(0,d/2),openings=[{u:-3.8,bottom:base,w:1.6,h:2.4},{u:2,bottom:1.35,w:4.2,h:1.9},{u:0,bottom:5.2,w:1.1,h:1.4}];
  f.boards(w,base,u=>ridge-Math.abs(u)/(w/2)*(ridge-eave),openings);
  f.window(openings[1],3);f.window(openings[2],2);
  f.part('door',1.5,2.3,.13,-3.8,1.85,.02);f.part('glass',1.15,1.3,.05,-3.8,2.15,.10);
  f.part('metal',.05,.5,.12,-3.3,1.8,.15);
  const rear=facade(0,-d/2,Math.PI),ro={u:0,bottom:.65,w:2.5,h:2.7};
  rear.boards(w,base,u=>ridge-Math.abs(u)/(w/2)*(ridge-eave),[ro]);rear.part('door',2.4,2.6,.1,0,1.95);
  for(const s of [-1,1]){
    const side=facade(s*w/2,0,s*Math.PI/2);
    const wins=[-5,0,5].map(u=>({u,bottom:1.5,w:1.8,h:1.5}));side.boards(d,base,()=>eave,wins);wins.forEach(o=>side.window(o,2));
    box('metal',.1,3.7,.1,s*(w/2+.15),2.45,9.7);
  }
  gableRoof(k,0,0,w+.5,d+.45,eave+.03,ridge+.1);
  // Substantial entry deck, accessible-side approach and a loading platform.
  for(let z=10.1;z<12.7;z+=.14)box('wood',8,.12,.125,-1.5,.64,z);
  for(const x of [-5.5,2.5])box('wood',.15,.65,2.7,x,.325,11.4);
  steps(k,-3.8,12.85,2.2,.7);
  for(const x of [-5.4,2.4]){
    box('wood',.1,1,.1,x,1.2,11);box('wood',.1,1,.1,x,1.2,12.5);
    box('wood',.1,.1,1.6,x,1.72,11.75);
  }
  box('metal',7,.16,1.55,-1.5,3.48,10.7);
  for(const x of [-4.8,1.8])box('trim',.12,2.78,.12,x,2.05,11.3);
  box('sign',5.2,.85,.13,1,4.2,10.2);
  // Merchandising and logistics furniture, not branded photo decals.
  for(let i=0;i<3;i++){
    box('wood',1.1,.7,.75,4.3+i*.95,.35,11.4);
    for(let n=0;n<4;n++)box('goods',.16,.16,.3,4+i*.95+n*.19,.77,11.4);
  }
  box('concrete',5,1,2.6,0,.5,-11.3);
  for(const x of [-1.7,1.7])box('rubber',.25,.7,.16,x,.7,-12.65);
  box('metal',1.4,1.2,.7,7.4,1.5,-5);
  // Roof sheets, snow stops and a framed storefront give the shop a readable scale.
  for(let z=-9.8;z<10;z+=.62)for(const s of [-1,1])beamRoof(s,z);
  function beamRoof(s:number,z:number){
    k.beam('metal',[0,8.53,z],[s*7.25,4.47,z],.028);
  }
  for(const s of [-1,1]){
    box('metal',.15,.12,20.4,s*7.25,4.35,0);
    for(const inset of [.45,.85])box('sill',.035,.05,19.6,s*(7.25-inset),4.5+inset*4.06/7.25,0);
    for(let u=-8;u<=8;u+=2)box('metal',.12,.16,.075,s*6.7,4.76,u);
  }
  for(const u of [-.45,4.45]){
    f.part('trim',.14,2.25,.28,u,2.28,.18);
    f.part('wood',.5,1.9,.12,u+(u<0?-.35:.35),2.3,.12);
  }
  f.part('metal',4.65,.12,.4,2,3.45,.18);
  // Slatted bench, bicycle stands and a folded A-board are separately modelled objects.
  for(let z=10.6;z<11.2;z+=.13)box('wood',2.2,.08,.11,-6.4,.56,z);
  for(const x of [-7.2,-5.6])box('metal',.09,.5,.5,x,.25,10.9);
  for(const x of [7.9,8.6,9.3]){box('metal',.045,.85,.045,x,.425,9.7);box('metal',.045,.85,.045,x,.425,10.5);box('metal',.045,.045,.8,x,.85,10.1);}
  for(const s of [-1,1])k.beam('wood',[3.4,0,12+s*.32],[3.4,1.05,12],.065);
  box('reveal',.7,.65,.05,3.4,.65,12.13);box('trim',.8,.07,.08,3.4,1,12.05);
  return finish(k,'greenland-shop','shop','https://knr.gl/da/nyheder/ventetiden-er-snart-ovre-pilersuisoq-forventer-nye-varer-i-loebet-af-naeste-uge');
}

export function createServiceKioskModel(){
  const k=parts('Service_Kiosk_With_Shutters','#c59d41'),{box,beam}=k,{facade}=timberFacadeKit(k);
  const w=5.6,d=4.2;
  box('concrete',w+.25,.28,d+.25,0,.14,0);
  const f=facade(0,d/2),o={u:0,bottom:1.12,w:3.5,h:1.4};
  f.boards(w,.3,()=>3.05,[o]);f.window(o,3);
  f.part('wood',4.15,.11,.62,0,1.09,.25);
  for(const s of [-1,1]){
    const side=facade(s*w/2,0,s*Math.PI/2),win={u:0,bottom:1.2,w:1.15,h:1.35};
    side.boards(d,.3,()=>3.05,[win]);side.window(win);
    // Folded-back exterior shutters and diagonal awning braces.
    f.part('cladding',.56,1.5,.11,s*2.11,1.82,.16);
    beam('metal',[s*2.5,2.2,2.15],[s*2.5,2.85,3.3],.065);
  }
  const rear=facade(0,-d/2,Math.PI),door={u:0,bottom:.3,w:1,h:2.15};rear.boards(w,.3,()=>3.05,[door]);rear.part('door',.94,2.08,.09,0,1.34);rear.part('metal',.035,.18,.09,.36,1.3,.08);
  box('roof',6.1,.16,4.65,0,3.15,0);
  box('cladding',6.05,.42,.14,0,3.35,2.31);box('sign',3.6,.28,.1,0,3.36,2.43);
  k.quad('roof',[[-3,3.08,2.2],[-3,2.85,3.5],[3,2.85,3.5],[3,3.08,2.2]]);
  for(let x=-2.9;x<2.9;x+=.45)k.quad('trim',[[x,3.09,2.2],[x,2.86,3.5],[x+.15,2.86,3.5],[x+.15,3.09,2.2]]);
  box('metal',1.1,.8,.65,3.05,.9,-.9);for(let y=.65;y<1.3;y+=.12)box('rubber',.05,.035,.52,3.63,y,-.9);
  box('wood',3.7,.11,.45,0,.58,3.8);for(const x of [-1.4,1.4])box('metal',.09,.55,.33,x,.275,3.8);
  box('safety',.55,.75,.45,-2.4,.375,3.6);
  return finish(k,'greenland-kiosk','kiosk','Original compact service-kiosk typology; not a replica of a documented building.');
}

export function createMarketPavilionModel(){
  const k=parts('Open_Fish_Market_Pavilion','#557f81'),{box,beam}=k;
  box('concrete',20,.25,10,0,.125,0);
  // Open timber frame with exposed trusses, rather than a roofed opaque building.
  for(const x of [-9,-4.5,0,4.5,9]){
    for(const z of [-4,4]){
      box('wood',.24,3.5,.24,x,2,z);box('metal',.32,.42,.32,x,.46,z);
      beam('wood',[x,2.8,z],[x,3.55,z-Math.sign(z)*.85],.15);
    }
    beam('wood',[x,3.45,-4.5],[x,5.25,0],.18);beam('wood',[x,5.25,0],[x,3.45,4.5],.18);
    beam('wood',[x,3.6,-4],[x,3.6,4],.16);beam('wood',[x,3.6,0],[x,5.25,0],.12);
  }
  // Ridge runs along X, unlike the shop/kiosk roofs.
  for(const s of [-1,1]){
    const q=[[-10,5.45,0],[-10,3.55,s*4.8],[10,3.55,s*4.8],[10,5.45,0]];
    k.quad('roof',s===1?q:q.reverse());beam('trim',[-10,3.55,s*4.8],[10,3.55,s*4.8],.15);
    for(let z=0;z<4.5;z+=.6)box('wood',19,.1,.09,0,5.3-z*.4,s*z);
  }
  box('metal',20,.1,.16,0,5.5,0);
  for(let stall=0;stall<4;stall++){
    const x=-6.75+stall*4.5;
    box('cladding',3.85,.9,1.1,x,.75,0);box('metal',4,.10,1.35,x,1.23,0);
    for(const dx of [-1.3,0,1.3]){
      box('trim',1.16,.12,.72,x+dx,1.34,0);
      for(let f=0;f<3;f++){
        const fish=new THREE.SphereGeometry(1,12,6);fish.scale(.24,.055,.075);fish.rotateY(.15*f);fish.translate(x+dx,1.44,-.2+f*.19);k.geometry('goods',fish);
      }
    }
    box('sign',1.3,.55,.06,x,2.85,-.8);
    for(const dx of [-.5,.5])beam('metal',[x+dx,2.85,-.8],[x+dx,4.9,-.8],.025);
    box('wood',1,.7,.85,x,.6,-2.7);box('rubber',.82,.06,.65,x,.99,-2.7);
  }
  // Rear windbreak leaves the sides and customer frontage open.
  for(let x=-9;x<9;x+=.18)box('cladding',.16,1.6,.07,x,1.05,-4);
  box('door',1,.7,.55,8.4,.6,-2.7);box('sill',1.1,.09,.62,8.4,1,-2.7);
  box('safety',.55,.9,.55,-9,.7,3);
  return finish(k,'greenland-open-market','market','Original open market pavilion typology; fish counters and weather protection are inferred design.');
}
