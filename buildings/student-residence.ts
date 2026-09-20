import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Visible design vocabulary from refs/student_housing/study_housing_42.jpg.
// Dimensions and unseen elevations are inferred, not surveyed measurements.
export function createStudentResidenceModel() {
  const root=new THREE.Group();
  root.name='Student_Residence_Reference_Study';
  const bins=new Map<string,THREE.BufferGeometry[]>();
  const materials: Record<string,THREE.Material>={};
  const palette: Record<string,[string,number,number]>={
    Concrete:['#a8a69e',.86,0], Red_Cladding:['#92382b',.58,0],
    Metal_Silver:['#89948a',.47,.45], Metal_Light:['#afb4a7',.5,.35],
    Metal_Dark:['#505b54',.47,.4], Metal_Warm:['#938975',.51,.3],
    Yellow_Stairwell:['#dbb422',.48,0], Window_Frame:['#d1cec0',.48,.05],
    Window_Reveal:['#272e2e',.76,0], Glass_Dark:['#152930',.22,.38],
    Glass_Light:['#30444a',.25,.3], Roof:['#272c2c',.7,.08],
    Hardware:['#676e6c',.36,.6], Door:['#344344',.57,.1],
  };
  for(const [name,[color,roughness,metalness]] of Object.entries(palette)){
    const material=new THREE.MeshStandardMaterial({color,roughness,metalness});
    material.name=`Residence_${name}`; materials[name]=material; bins.set(name,[]);
  }
  function box(name:string,w:number,h:number,d:number,x:number,y:number,z:number){
    const g=new THREE.BoxGeometry(w,h,d); g.translate(x,y,z); bins.get(name)!.push(g);
  }
  function face(name:string,points:number[][],z:number){
    const shape=new THREE.Shape();
    points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y)); shape.closePath();
    const g=new THREE.ShapeGeometry(shape);g.translate(0,0,z); bins.get(name)!.push(g);
  }
  const width=42, depth=13.5, height=14.6, zFront=depth/2;
  // A hollow structural shell, not a solid block behind applied window strips.
  box('Concrete',width,.35,depth,0,.175,0);
  box('Concrete',width,2.05,.24,0,1.2,-zFront+.13);
  box('Concrete',24,2.05,.24,-9,1.2,zFront-.13);
  box('Concrete',2.1,2.05,.24,19.95,1.2,zFront-.13);
  for(let i=0;i<12;i++){
    const x=6+i*1.05;
    box('Concrete',.13,2.05,.24,x-.525,1.2,zFront-.13);
    box('Concrete',1.05,.67,.24,x,.335,zFront-.13);
    box('Concrete',1.05,.6,.24,x,1.9,zFront-.13);
  }
  for(const y of [2.25,5.4,8.55,11.7,14.45])box('Concrete',width,.16,depth-.25,0,y,0);
  // Window-band infill panels occupy only the spaces around the real openings.
  for(const sign of [-1,1]){
    for(const [low,high] of [[2.25,2.925],[4.275,6.075],[7.425,9.225],[10.575,12.375],[13.725,14.6]])
      box('Concrete',width,high-low,.22,0,(low+high)/2,sign*(zFront-.12));
    for(const x of [-19.875,19.875])box('Concrete',2.25,height-2.25,.22,x,(height+2.25)/2,sign*(zFront-.12));
  }
  box('Concrete',.24,height,depth,20.87,height/2,0);
  // End wall uses the same window intervals as the facade, leaving real recesses.
  for(const [low,high] of [[0,2.925],[4.275,6.075],[7.425,9.225],[10.575,12.375],[13.725,14.6]])
    box('Concrete',.24,high-low,depth,-20.87,(low+high)/2,0);
  for(const [a,b] of [[-6.75,-4.325],[-3.275,-3.025],[-1.975,-1.725],[-.675,1.975],[3.025,3.275],[4.325,6.75]])
    box('Concrete',.24,height-2.25,b-a,-20.87,(height+2.25)/2,(a+b)/2);
  box('Roof',width+.26,.2,depth+.26,0,height+.12,0);
  // Horizontal profiled cladding above the exposed concrete lower level.
  const stripes=['Metal_Silver','Metal_Light','Metal_Dark','Metal_Warm','Metal_Light','Metal_Silver','Metal_Dark'];
  for(let y=2.25,row=0;y<height;y+=.15,row++){
    const key=stripes[row%stripes.length];
    const inWindow=[3.6,6.75,9.9,13.05].some(center=>Math.abs(y-center)<.74);
    for(const side of [-1,1]){
      if(inWindow)for(const x of [-19.875,19.875])box(key,2.25,.115,.055,x,y,side*(zFront+.035));
      else box(key,width,.115,.055,0,y,side*(zFront+.035));
    }
    box(key,.055,.115,depth,21.035,y,0);
    if(!inWindow)box(key,.055,.115,depth,-21.035,y,0);
  }
  // Red diagonal planes cross the window ribbons, as visible in the reference.
  // Split the diagonal cladding at every opening band instead of covering glazing.
  for(const [lo,hi] of [[2.2,2.925],[4.275,6.075],[7.425,9.225],[10.575,12.375],[13.725,14.65]])
    face('Red_Cladding',[[1+(lo-2.2)/12.45*16,lo],[21,lo],[21,hi],[1+(hi-2.2)/12.45*16,hi]],zFront+.076);
  for(let y=2.3;y<height;y+=.18){
    if([3.6,6.75,9.9,13.05].some(center=>Math.abs(y-center)<.74))continue;
    const xLeft=1+(y-2.2)/12.45*16;
    box('Red_Cladding',21-xLeft,.028,.025,(21+xLeft)/2,y,zFront+.10);
  }
  function ribbon(y:number,z:number,back=false){
    const sign=back?-1:1, span=37.5, paneWidth=1.03, count=34;
    box('Window_Reveal',span,1.35,.08,0,y,z-sign*.7);
    box('Concrete',span,.07,.75,0,y-.68,z-sign*.3);
    box('Window_Frame',span+.16,.085,.20,0,y+.67,z+sign*.18);
    box('Window_Frame',span+.16,.085,.23,0,y-.67,z+sign*.19);
    for(let i=0;i<count;i++){
      const x=-span/2+(i+.5)*span/count;
      box((i*7+Math.floor(y))%5===0?'Glass_Light':'Glass_Dark',paneWidth,1.15,.035,x,y,z+sign*.015);
      box('Window_Frame',.062,1.32,.16,x-span/count/2,y,z+sign*.25);
    }
    for(const x of [-span/2,span/2]) box('Window_Frame',.08,1.4,.20,x,y,z+sign*.22);
  }
  for(const y of [3.6,6.75,9.9,13.05]) {ribbon(y,zFront);ribbon(y,-zFront,true);}
  // Basement daylight band visible below the red facade.
  for(let i=0;i<12;i++){
    const x=6+i*1.05;
    box('Window_Frame',.92,.91,.16,x,1.13,zFront+.13);
    box('Glass_Dark',.75,.73,.07,x,1.13,zFront+.23);
  }
  // Inferred end-wall openings use the small grouped windows seen on the left end.
  for(const y of [3.6,6.75,9.9,13.05]) for(const z of [-3.8,-2.5,-1.2,2.5,3.8]){
    box('Window_Frame',.15,1.35,1.05,-21.08,y,z);
    box('Glass_Dark',.07,1.16,.87,-21.19,y,z);
  }
  // Yellow circulation link and its small landings, not full-width balconies.
  box('Yellow_Stairwell',3.5,13.4,5,-23,6.7,-1.5);
  box('Roof',3.7,.16,5.2,-23,13.5,-1.5);
  for(const y of [3.15,6.3,9.45]){
    box('Concrete',3.6,.18,1.4,-23,y,1.7);
    box('Hardware',3.6,.06,.06,-23,y+1.1,2.36);
    for(let i=0;i<13;i++) box('Hardware',.035,1.07,.035,-24.75+i*.29,y+.55,2.36);
    for(const x of [-24.75,-21.25]) box('Hardware',.05,1.07,.05,x,y+.55,1.1);
  }
  box('Window_Reveal',1.8,2.4,.16,-23,1.2,1.06);
  box('Door',1.6,2.2,.12,-23,1.1,1.2);
  box('Glass_Dark',1.2,1.3,.07,-23,1.5,1.3);
  box('Hardware',.04,.45,.06,-22.45,1.1,1.37);
  for(let i=0;i<3;i++) box('Concrete',2.8,.15*(i+1),.45,-23,.075*(i+1),2.7-i*.44);
  // Folded parapet coping and projecting sill edges catch light in close views.
  for(const z of [-zFront,zFront]) box('Hardware',width+.35,.065,.22,0,height+.25,z);
  for(const x of [-21,21]) box('Hardware',.22,.065,depth,x,height+.25,0);
  // Panel bay closures, rainwater goods and a sheltered entrance terminate the long facade.
  for(const sign of [-1,1]){
    for(const x of [-19.2,-12.7,-6.3,0,6.3,12.7,19.2]){
      for(const y of [5.2,8.35,11.5,14.35])box('Hardware',.06,1.2,.065,x,y,sign*(zFront+.09));
    }
    for(const x of [-20.6,20.6]){
      box('Hardware',.12,14.4,.12,x,7.2,sign*(zFront+.22));
      for(let y=1;y<14.5;y+=2)box('Metal_Light',.2,.04,.18,x,y,sign*(zFront+.22));
    }
  }
  box('Roof',4.4,.16,2.7,-23,2.9,2.1);
  for(const x of [-24.9,-21.1])box('Hardware',.1,2.75,.1,x,1.375,3.3);
  for(const x of [-12,-5,2,9]){
    box('Hardware',3,.08,.65,x,.55,8.4);
    for(const dx of [-1.1,1.1])box('Hardware',.06,.5,.5,x+dx,.25,8.4);
    for(let u=-.25;u<.3;u+=.12)box('Metal_Warm',3,.075,.10,x,.63,8.4+u);
  }
  for(const x of [-13,0,13]){
    box('Hardware',3,.65,1.7,x,15.02,-2);
    for(let u=-1.3;u<1.4;u+=.16)box('Window_Reveal',.04,.48,.035,x+u,15.02,-1.13);
    box('Roof',3.15,.08,1.85,x,15.4,-2);
  }
  for(const [name,geometries] of bins){
    if(!geometries.length) continue;
    const geometry=mergeGeometries(geometries); geometries.forEach(g=>g.dispose());
    const mesh=new THREE.Mesh(geometry,materials[name]); mesh.name=`Residence_${name}`;
    mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  }
  root.userData={catalogModelId:'greenland-student-housing',feature:'housing',distinctBlueprint:true,
    sourceReference:'refs/student_housing/study_housing_42.jpg',dimensions:'inferred',hiddenElevations:'inferred',
    status:'in-progress',referenceFeatures:['horizontal-striped-cladding','continuous-window-ribbons','diagonal-red-panel','yellow-circulation-link']};
  return root;
}
