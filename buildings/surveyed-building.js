import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildBuildingsGeometry } from '../terrain-buildings-runtime.js';

// Architectural inference profiles, not claims that these openings were surveyed.
const PROFILES = {
  'transformer-station': { spacing: 5, windows: false, doorWidth: 1.8, doorHeight: 2.1, louvers: true },
  'water-infrastructure': { spacing: 5, windows: false, doorWidth: 1.2, doorHeight: 2.0, louvers: true },
  outbuilding: { spacing: 5, windows: false, doorWidth: 1.4, doorHeight: 2.0 },
  'water-filling-station': { spacing: 5, windows: false, doorWidth: 1.2, doorHeight: 2.0 },
  'fire-station': { spacing: 5.5, firstWindow: 5.8, garage: true, doorWidth: 1.4, doorHeight: 2.2 },
  'fish-processing': { spacing: 5, firstWindow: 4.5, garage: true, doorWidth: 1.4, doorHeight: 2.2 },
  'waste-incinerator': { spacing: 7, firstWindow: 6.5, garage: true, doorWidth: 1.4, doorHeight: 2.2 },
  'power-plant': { spacing: 5, firstWindow: 4.5, louvers: true, doorWidth: 1.4, doorHeight: 2.2 },
  'district-heating-plant': { spacing: 5, firstWindow: 4.0, louvers: true, doorWidth: 1.4, doorHeight: 2.2 },
  church: { spacing: 3.4, firstWindow: 2.7, windowHeight: 2.0, floorStep: 5, doorWidth: 1.8, doorHeight: 2.5 },
  chapel: { spacing: 3.4, firstWindow: 2.4, windowHeight: 1.7, floorStep: 5, doorWidth: 1.5, doorHeight: 2.3 },
  'sports-hall': { spacing: 4.5, firstWindow: 4.7, floorStep: 6, doorWidth: 1.8, doorHeight: 2.4 },
  school: { spacing: 2.8, windowHeight: 1.5, doorWidth: 1.7, doorHeight: 2.3 },
  childcare: { spacing: 2.6, firstWindow: 1.7, windowHeight: 1.35, doorWidth: 1.4, doorHeight: 2.2 },
};

// Use the existing renderer's surveyed shell verbatim. Added facade features
// are inferred decoration; the supplied edge elevations are never replaced.
export function createSurveyedBuildingModel(building, { details = true } = {}) {
  const root = new THREE.Group();
  root.name = `Surveyed_${building.id}`;
  const geometry = buildBuildingsGeometry([building]);
  if (!geometry) throw new Error(`No valid surveyed shell for ${building.id}`);
  const shell = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82}));
  shell.name = 'Surveyed_Walls_And_Roof';
  shell.material.name = 'Surveyed_Surface_Colors';
  root.add(shell);
  const flat = building.ringXYZ;
  let ring = flat ? Array.from({length:flat.length/3},(_,i)=>Array.from(flat.slice(i*3,i*3+3))) : building.ring.map(p=>[...p]);
  if (ring.length>3 && ring[0][0]===ring.at(-1)[0] && ring[0][1]===ring.at(-1)[1]) ring.pop();
  const area=ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
  if(area<0) ring.reverse();
  const frames=[], glass=[], sills=[], doors=[], vents=[];
  const add=(list,w,d,h,x,y,z,angle)=>{
    const g=new THREE.BoxGeometry(w,d,h);
    g.rotateZ(angle); g.translate(x,y,z); list.push(g);
  };
  const ground=building.groundZ;
  const archetype=(building.buildingModelId||'').replace(/^greenland-/,'');
  const profile={spacing:2.8,firstWindow:1.9,windowHeight:1.27,floorStep:3,doorWidth:1.2,doorHeight:2.1,...PROFILES[archetype]};
  // With no frontage record, use the longest edge as an explicitly inferred
  // service facade. This selection is stable under reversal of ring winding.
  const lengths=ring.map((a,i)=>{const b=ring[(i+1)%ring.length];return Math.hypot(b[0]-a[0],b[1]-a[1]);});
  const frontEdge=lengths.indexOf(Math.max(...lengths));
  if(details) for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length], dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    if(length<2.4) continue;
    const nx=dy/length,ny=-dx/length,angle=Math.atan2(dy,dx);
    const count=Math.max(1,Math.floor(length/profile.spacing)), width=Math.min(1.3,length/count-1);
    const doorT=.5, doorX=(a[0]+b[0])/2,doorY=(a[1]+b[1])/2;
    const doorCeiling=(a[2]+b[2])/2-Math.abs(b[2]-a[2])*profile.doorWidth/(2*length);
    const hasDoor=i===frontEdge && doorCeiling-ground>profile.doorHeight+.15 && length>profile.doorWidth+.6;
    if(hasDoor){
      const z=ground+profile.doorHeight/2;
      add(frames,profile.doorWidth+.16,.12,profile.doorHeight+.1,doorX+nx*.08,doorY+ny*.08,z,angle);
      add(doors,profile.doorWidth,.10,profile.doorHeight,doorX+nx*.16,doorY+ny*.16,z,angle);
      add(sills,.05,.10,.28,doorX+dx/length*profile.doorWidth*.32+nx*.24,doorY+dy/length*profile.doorWidth*.32+ny*.24,z+.1,angle);
    }
    if(profile.garage && i===frontEdge){
      const bays=Math.min(4,Math.floor((length-3)/5));
      for(let bay=0;bay<bays;bay++){
        const t=(bay+.5)/bays, x=a[0]+dx*t,y=a[1]+dy*t;
        const ceiling=a[2]+(b[2]-a[2])*t-Math.abs(b[2]-a[2])*2/length;
        if(ceiling-ground<4.5 || (hasDoor && Math.abs(t-doorT)*length<3)) continue;
        add(frames,4.1,.12,4.3,x+nx*.08,y+ny*.08,ground+2.15,angle);
        add(doors,3.85,.10,4.1,x+nx*.16,y+ny*.16,ground+2.05,angle);
        for(let z=ground+.4;z<ground+4;z+=.45) add(sills,3.8,.03,.035,x+nx*.23,y+ny*.23,z,angle);
      }
    }
    for(let c=0;c<count;c++){
      const t=(c+.5)/count, x=a[0]+dx*t,y=a[1]+dy*t;
      // Lowest edge height over the window width, including sloped eaves.
      const ceiling=a[2]+(b[2]-a[2])*t-Math.abs(b[2]-a[2])*width/(2*length);
      if(profile.louvers && ceiling-ground>2.2 && !(hasDoor && Math.abs(t-doorT)*length<1.8)){
        add(frames,width+.15,.10,1.3,x+nx*.07,y+ny*.07,ground+1.3,angle);
        for(let z=ground+.72;z<ground+1.9;z+=.12) add(vents,width,.16,.045,x+nx*.15,y+ny*.15,z,angle);
      }
      if(profile.windows===false) continue;
      for(let z=ground+profile.firstWindow;z+profile.windowHeight/2+.1<ceiling-.25;z+=profile.floorStep){
        if(hasDoor && z-profile.windowHeight/2<ground+profile.doorHeight+.2 && Math.abs(t-doorT)*length<(width+profile.doorWidth)/2+.2) continue;
        add(frames,width+.18,.10,profile.windowHeight+.18,x+nx*.07,y+ny*.07,z,angle);
        add(glass,width,.08,profile.windowHeight,x+nx*.14,y+ny*.14,z,angle);
        add(sills,width+.28,.28,.09,x+nx*.14,y+ny*.14,z-profile.windowHeight/2-.1,angle);
        add(frames,.045,.08,profile.windowHeight,x+nx*.2,y+ny*.2,z,angle);
      }
    }
  }
  for(const [parts,name,color,roughness,metalness] of [[frames,'Inferred_Window_Frames',0xd9d4c6,.55,.1],[glass,'Inferred_Glass',0x233e4b,.2,.45],[sills,'Inferred_Sills',0x999f9e,.45,.4],[doors,'Inferred_Doors',0x38434a,.65,.1],[vents,'Inferred_Ventilation_Louvers',0x57626a,.4,.4]]){
    if(!parts.length) continue;
    const merged=mergeGeometries(parts); parts.forEach(g=>g.dispose());
    const mesh=new THREE.Mesh(merged,new THREE.MeshStandardMaterial({color,roughness,metalness}));
    mesh.name=name; root.add(mesh);
    mesh.material.name=name;
  }
  root.rotation.x=-Math.PI/2;
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  root.userData={sourceBuildingId:building.id, sourceGeometry:'surveyed-ring-and-ground', facadePlacement:'inferred',catalogModelId:building.buildingModelId,facadeProfile:archetype,entrancePlacement:'longest-edge-inference'};
  return root;
}
