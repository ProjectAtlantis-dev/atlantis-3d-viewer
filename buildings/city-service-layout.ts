import {LIFE_SUPPORT_IDS} from './city-life-support.ts';
export function serviceLayout(kind:'ridge'|'cliff'|'coastal'){
 const sites=LIFE_SUPPORT_IDS.map((id,i)=>kind==='ridge'?{id,x:76,y:22,z:-120+i*40,yaw:Math.PI/2}:
  kind==='cliff'?{id,x:-120+i*40,y:-10,z:150,yaw:Math.PI}:{id,x:211,y:9,z:-135+i*40,yaw:-Math.PI/2});
 const entries=sites.map(s=>[s.x+Math.sin(s.yaw)*19.8,s.y,s.z+Math.cos(s.yaw)*19.8].map(n=>Math.round(n*1e6)/1e6));
 const junctions=sites.map(s=>kind==='ridge'?[105,s.y,s.z]:kind==='cliff'?[s.x,s.y,124]:[181,s.y,s.z]);
 const links=entries.map((a,i)=>({a,b:junctions[i]}));
 for(let i=1;i<junctions.length;i++)links.push({a:junctions[i-1],b:junctions[i]});
 if(kind==='ridge')links.push({a:[0,58,159],b:[0,58,166]},{a:[0,58,166],b:[50,58,166]},{a:[50,22,174],b:[105,22,174]},{a:[105,22,174],b:junctions.at(-1)!});
 if(kind==='cliff')links.push({a:[0,20,103],b:[0,20,110]},{a:[0,-10,118],b:junctions[3]});
 if(kind==='coastal')links.push({a:[0,9,39],b:[0,9,115]},{a:[0,9,115],b:[181,9,115]},{a:[181,9,115],b:junctions.at(-1)!});
 const pads=sites.map(s=>({x:s.x+Math.sin(s.yaw)*4.5,z:s.z+Math.cos(s.yaw)*4.5,y:s.y-.1,w:Math.abs(Math.sin(s.yaw))>.5?35:34,d:Math.abs(Math.sin(s.yaw))>.5?34:35}));
 const cuts=links.map(({a,b})=>({x:(a[0]+b[0])/2,z:(a[2]+b[2])/2,y:a[1],w:Math.abs(a[0]-b[0])+7,d:Math.abs(a[2]-b[2])+7}));
 const cores=kind==='ridge'?[{x:50,y:22,z:170,rise:36}]:kind==='cliff'?[{x:0,y:-10,z:114,rise:30}]:[];
 for(const c of cores)cuts.push({x:c.x+1.5,y:c.y,z:c.z,w:13,d:10});
 return {sites,entries,links,pads,cuts,cores};
}
