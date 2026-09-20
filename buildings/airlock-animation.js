/** Visual simulation only. No physical safety controller or decontamination efficacy. */
export function airlockDemoPose(seconds,decon=false){
 const t=((seconds%20)+20)%20,clamp=x=>Math.max(0,Math.min(1,x));
 return {outer:Math.min(clamp(t/2),clamp((6-t)/2)),inner:Math.min(clamp((t-11)/2),clamp((17-t)/2)),processing:decon&&t>=7&&t<10};
}
export function applyAirlockPose(root,pose){
 if(pose.outer>0&&pose.inner>0)throw Error('Airlock interlock: both doors cannot open');
 const width=root.userData.airlock.opening;
 for(const end of ['outer','inner'])for(const side of [-1,1]){
  const name=`${end}-leaf-${side}`,leaf=root.getObjectByName(root.userData.airlock.nodes?.[name]??name);leaf.position.x=side*(width/4+pose[end]*width/2);
 }
 const effect=root.getObjectByName(root.userData.airlock.nodes?.['decon-visual']??'decon-visual');if(effect)effect.scale.setScalar(pose.processing?1:0);
 root.userData.airlock.pose={...pose};
 for(const end of ['outer','inner']){const name=`${end}-status`,lamp=root.getObjectByName(root.userData.airlock.nodes?.[name]??name);lamp.material.color.set(pose.processing?'#d6a348':pose[end]>.001?'#62d5a5':'#a3b9d5');}
}
export function namespaceAirlock(root,instance){
 const nodes={};
 for(const name of ['outer-leaf--1','outer-leaf-1','inner-leaf--1','inner-leaf-1','outer-status','inner-status','decon-visual']){
  const o=root.getObjectByName(name);if(o){nodes[name]=`${instance}-${name}`;o.name=nodes[name];}
 }
 root.userData.airlock.nodes=nodes;root.name=instance;
 for(const clip of root.animations){clip.name=`${instance}-${clip.name}`;for(const track of clip.tracks){const split=track.name.lastIndexOf('.'),name=track.name.slice(0,split);if(nodes[name])track.name=nodes[name]+track.name.slice(split);}}
 return root;
}
export function commandAirlock(root,action){
 const state=root.userData.airlock,p=state.pose;
 if(action==='close'){state.target={outer:0,inner:0};return;}
 if(state.remaining>0)throw Error('Preview cycle active; doors are interlocked');
 if(action==='process'){
  if(!state.decon)throw Error('This module has no decontamination visual');
  if(p.outer>0||p.inner>0||state.target.outer>0||state.target.inner>0)throw Error('Close both doors before starting the preview cycle');
  state.remaining=3;return;
 }
 const end=action==='outer'?'outer':action==='inner'?'inner':null;if(!end)throw Error('Unknown airlock action');
 const other=end==='outer'?'inner':'outer';
 if(p[other]>0||state.target[other]>0)throw Error(`Close the ${other} door first`);
 state.target={outer:0,inner:0,[end]:1};
}
export function updateAirlock(root,dt,demo=false){
 const state=root.userData.airlock;if(!state||!Number.isFinite(dt)||dt<=0)return;
 const step=Math.min(dt,.1);
 if(demo){state.demoTime+=step;const p=airlockDemoPose(state.demoTime,state.decon);state.target={outer:p.outer,inner:p.inner};state.remaining=0;applyAirlockPose(root,p);return;}
 state.remaining=Math.max(0,state.remaining-step);
 const p={...state.pose,processing:state.remaining>0};
 for(const end of ['outer','inner']){const delta=state.target[end]-p[end];p[end]+=Math.sign(delta)*Math.min(Math.abs(delta),step*.5);}
 applyAirlockPose(root,p);
}
