import * as THREE from 'three';
import { serviceParts,finishServiceModel,gableRoof } from './civic-commerce.ts';
import { timberFacadeKit } from './timber-facade-kit.ts';

export function createOutbuildingModel(){
  const k=serviceParts('Timber_Service_Outbuilding','#66775d'),{box,beam}=k,{facade}=timberFacadeKit(k);
  const front=3.5;
  for(const x of [-2.1,2.1])for(const z of [-3,0,3])box('concrete',.45,.5,.45,x,.25,z);
  box('wood',4.8,.22,7,0,.5,0);
  const f=facade(0,front),o={u:0,bottom:.6,w:2.5,h:2.35};
  f.boards(4.8,.6,u=>4.6-Math.abs(u)/2.4*1.4,[o]);
  for(const s of [-1,1]){
    f.part('door',1.21,2.28,.12,s*.625,1.76);
    beam('wood',[s*.07,.69,3.61],[s*1.18,2.8,3.61],.1);
    for(const y of [1,2.5])f.part('metal',.45,.07,.04,s*1.02,y,.13);
    const side=facade(s*2.4,0,s*Math.PI/2),w={u:-.6,bottom:1.65,w:1.1,h:1.05};
    side.boards(7,.6,()=>3.2,[w]);side.window(w,2);
    box('metal',.09,2.6,.09,s*2.53,1.9,3.2);
  }
  for(let u=-1.2;u<1.2;u+=.12)f.part('wood',.025,2.22,.025,u,1.76,.075);
  const rear=facade(0,-front,Math.PI);rear.boards(4.8,.6,u=>4.6-Math.abs(u)/2.4*1.4);
  gableRoof(k,0,0,5.3,7.5,3.13,4.72);
  box('concrete',2.7,.3,.9,0,.15,3.9);box('metal',.5,.1,.15,0,1.68,3.65);
  box('reveal',.6,.42,.08,0,3.7,3.52);for(let y=3.55;y<3.93;y+=.08)box('trim',.63,.035,.12,0,y,3.6);
  box('wood',1.4,.55,.8,-1.5,.85,-4);box('rubber',1.44,.08,.85,-1.5,1.15,-4);
  return finishServiceModel(k,'greenland-outbuilding','shed','Original timber outbuilding typology; dimensions and details inferred.');
}

export function createBusShelterModel(){
  const k=serviceParts('Glazed_Arctic_Bus_Shelter','#355c6c'),{box,beam}=k;
  box('concrete',6.5,.2,3.25,0,.1,0);
  // Open entry at the right, enclosed rear and left windbreak.
  for(const x of [-3,-1,1,3])for(const z of [-1.35,1.35])box('metal',.08,2.65,.08,x,1.5,z);
  for(const x of [-2,0,2]){
    box('glass',1.89,2.1,.035,x,1.6,-1.35);
    for(const y of [.55,2.68])box('metal',2,.065,.1,x,y,-1.35);
    box('cladding',1.9,.35,.08,x,.38,-1.35);
  }
  box('glass',.035,2.1,2.58,-3,1.6,0);
  box('glass',1.85,2.1,.035,-2,1.6,1.35);
  box('glass',1.85,2.1,.035,0,1.6,1.35);
  for(const z of [-1.35,1.35])box('metal',6.1,.1,.1,0,2.8,z);
  // Low barrel roof: curved sheet and repeated arched ribs.
  const curve=(x:number,z:number)=>[x,2.86+.35*(1-(z/1.65)**2),z];
  for(let z=-1.65;z<1.65;z+=.15)k.quad('roof',[curve(-3.25,z),curve(-3.25,z+.15),curve(3.25,z+.15),curve(3.25,z)]);
  for(const x of [-3.15,0,3.15])for(let z=-1.65;z<1.65;z+=.15)beam('trim',curve(x,z),curve(x,z+.15),.055);
  for(let z=-.9;z<-.45;z+=.1)box('wood',4.6,.065,.085,-.3,.67,z);
  for(const x of [-2.2,.2,1.5])box('metal',.065,.48,.36,x,.43,-.7);
  for(let y=.92;y<1.32;y+=.1)box('wood',4.6,.085,.05,-.3,y,-1.05);
  box('sign',.7,1.25,.08,-2.65,1.67,-1.24);box('safety',.6,.12,.025,-2.65,2.1,-1.185);
  for(let y=1.22;y<2;y+=.09)box('reveal',.5,.012,.015,-2.65,y,-1.185);
  box('metal',.09,3.5,.09,3.6,1.75,0);box('sign',.8,.8,.08,3.6,3.3,.01);
  // Frost/detection strips are geometry, not opaque walls behind glazing.
  for(const z of [-1.38,1.38])box('trim',3.9,.055,.01,-1,1.3,z);
  box('rubber',.5,.1,.6,2.4,.26,.6);box('door',.45,.7,.5,-3.65,.55,0);
  const root=finishServiceModel(k,'greenland-bus-shelter','bus','Original enclosed Arctic shelter typology; no claimed exact source building.');
  const glass=root.getObjectByName('glass') as THREE.Mesh;const material=glass.material as THREE.MeshStandardMaterial;
  material.transparent=true;material.opacity=.22;material.depthWrite=false;
  return root;
}

export function createWaterFillingModel(){
  const k=serviceParts('Public_Water_Filling_Station','#487d95'),{box,beam}=k,{facade}=timberFacadeKit(k);
  box('concrete',6,.3,5,0,.15,0);
  for(const s of [-1,1]){const side=facade(s*2.3,-.3,s*Math.PI/2);side.boards(3.4,.3,()=>3.05);}
  const rear=facade(0,-2,Math.PI),d={u:0,bottom:.3,w:1,h:2.1};rear.boards(4.6,.3,()=>3.05,[d]);rear.part('door',.92,2.02,.1,0,1.32);
  const front=facade(0,1.4);front.boards(4.6,.3,()=>3.05);
  box('metal',4.9,.16,5.3,0,3.14,.4);
  for(const x of [-2.2,2.2]){box('metal',.14,2.85,.14,x,1.725,2.5);beam('metal',[x,2.1,2.5],[x,3.03,1.5],.09);}
  for(const x of [-1.1,1.1]){
    box('trim',1.1,1.65,.12,x,1.7,1.54);
    const pipe=new THREE.CylinderGeometry(.065,.065,.8,12);pipe.rotateX(Math.PI/2);pipe.translate(x,1.65,1.93);k.geometry('metal',pipe);
    const ring=new THREE.TorusGeometry(.14,.028,8,20);ring.translate(x,1.72,1.72);k.geometry('safety',ring);
    const hose=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x,1.65,2.28),new THREE.Vector3(x+.25,.9,2.3),new THREE.Vector3(x,.6,2.0)]),16,.03,6,false);k.geometry('rubber',hose);
    box('metal',1.15,.16,.95,x,.44,2.1);
    for(let z=1.68;z<2.55;z+=.09)box('reveal',1.05,.018,.025,x,.53,z);
    box('glass',.28,.22,.07,x,2.25,1.66);box('sign',.62,.22,.04,x,2.66,1.65);
  }
  box('roof',1.8,.13,1.1,0,3.32,-.55);box('wood',1.3,.1,.65,0,.65,-2.5);
  return finishServiceModel(k,'greenland-water-filling-station','fill','Original public water-filling typology; fixtures are visual, not engineered plumbing.');
}

export function createTransformerStationModel(){
  const k=serviceParts('Transformer_Kiosk_With_Service_Yard','#646f60'),{box,beam}=k;
  box('concrete',9,.3,6.5,0,.15,0);
  box('cladding',4.2,2.8,3.5,-1.8,1.7,0);
  box('roof',4.6,.19,3.9,-1.8,3.2,0);
  for(const x of [-2.7,-.9]){
    box('reveal',1.55,2.35,.08,x,1.55,1.78);
    for(let y=.45;y<2.66;y+=.13)box('door',1.45,.075,.15,x,y,1.85);
    box('metal',.04,.22,.06,x+.5,1.55,1.95);box('safety',.35,.33,.03,x,2.3,1.98);
  }
  // Outside transformer is an authored visual assembly, not an electrical design.
  box('concrete',2.5,.24,2.4,2.5,.43,0);box('metal',1.2,1.6,1.45,2.5,1.32,0);
  for(const s of [-1,1])for(let z=-.65;z<.7;z+=.13)box('sill',.48,1.25,.055,2.5+s*.78,1.33,z);
  box('metal',1.5,.12,1.7,2.5,2.15,0);
  for(const x of [2.1,2.5,2.9]){
    const stem=new THREE.CylinderGeometry(.07,.09,.55,12);stem.translate(x,2.45,0);k.geometry('rubber',stem);
    for(let y=2.24;y<2.67;y+=.08){const disc=new THREE.CylinderGeometry(.13,.13,.045,12);disc.translate(x,y,0);k.geometry('trim',disc);}
  }
  for(const z of [-2.7,2.7]){
    for(let x=.5;x<4.5;x+=.16)box('metal',.025,2.0,.025,x,1.3,z);
    for(const y of [.4,2.25])box('metal',4,.055,.055,2.5,y,z);
  }
  for(const z of [-2.7,2.7])for(const x of [.5,4.5])box('metal',.065,2.25,.065,x,1.3,z);
  for(let z=-2.7;z<2.7;z+=.16)box('metal',.025,2,.025,4.5,1.3,z);
  box('sign',.6,.45,.06,4.54,1.9,0,Math.PI/2);
  box('wood',1,.12,.7,-2,.45,-2.3);box('glass',.28,.2,.06,-3.9,2.4,.4,Math.PI/2);
  beam('rubber',[2.5,.65,0],[.25,.65,0],.09);beam('rubber',[.25,.65,0],[.25,1.4,0],.09);
  // Folded kiosk cassette joints, raised drip flashing and louver frames.
  for(const x of [-3.94,.34]){
    box('metal',.10,2.9,3.65,x,1.75,0);
    for(let z=-1.5;z<1.6;z+=.5)box('sill',.035,2.72,.035,x+(x<0?-.06:.06),1.74,z);
  }
  for(const z of [-1.8,1.8]){
    box('metal',4.35,.12,.16,-1.8,.42,z);box('sill',4.5,.09,.18,-1.8,3.3,z);
    for(const x of [-3.7,-1.8,.1])box('metal',.075,2.65,.1,x,1.78,z);
  }
  // Pad, perimeter kerb and drainage grating replace the floating equipment appearance.
  for(const z of [-3.15,3.15])box('concrete',9.2,.24,.2,0,.31,z);
  for(let x=-4.2;x<4.2;x+=.18)box('metal',.06,.03,.55,x,.31,2.6);
  for(const x of [-4.5,4.5])box('concrete',.18,.24,6.4,x,.31,0);
  // Visible equipment casing details: radiators, end plates, gauge face and fasteners.
  for(const s of [-1,1]){
    box('sill',.53,.09,1.65,2.5+s*.78,.65,0);box('sill',.53,.09,1.65,2.5+s*.78,1.99,0);
    for(const z of [-.83,.83])box('metal',.5,1.25,.05,2.5+s*.78,1.33,z);
  }
  box('metal',1.1,.5,.45,2.5,2.6,-.63);
  for(const x of [2,3])box('sill',.08,.3,.14,x,2.27,-.63);
  box('trim',.24,.24,.035,2.75,1.72,.75);box('reveal',.025,.1,.015,2.75,1.75,.78);
  for(const x of [2.01,2.99])for(const y of [.65,2.04]){
    const bolt=new THREE.SphereGeometry(.045,6,4);bolt.translate(x,y,.87);k.geometry('sill',bolt);
  }
  // Gate hinge and latch details; nothing here is an electrical schematic.
  for(const y of [.65,1.95])box('sill',.11,.14,.12,4.5,y,2.7);
  box('metal',.22,.14,.10,2.7,1.45,2.74);
  for(const x of [-3.2,-.5]){box('safety',.12,.9,.12,x,.75,2.35);box('rubber',.13,.16,.13,x,1,2.35);}
  return finishServiceModel(k,'greenland-transformer-station','transformer','Original transformer-station typology; visual equipment only, dimensions inferred.');
}
