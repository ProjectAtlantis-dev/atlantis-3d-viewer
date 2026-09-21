/** Labels for the fictional simulation HUD; never mix local build economy with server state. */
export function defenseStatusText(snapshot,{remoteAuthority,authorityError=null,title='Defense demo',construction=null}) {
 const active=snapshot.targets.filter(t=>t.status==='active');
 const lines=[title,remoteAuthority?`Server tick ${snapshot.tick}${authorityError?' · offline: '+authorityError:''}`:'Local preview',
  remoteAuthority?`Control: ${snapshot.automaticDefense?'automatic game rules':'dynamic functions · awaiting explicit commands'}`:null,
  `Active targets: ${active.length} · tracked: ${active.filter(t=>t.trackQuality>=1).length} · engagements: ${snapshot.engagements.length}`,
  `Intercepted: ${snapshot.stats.intercepted} · reached destination: ${snapshot.stats.leaked}`];
 if(remoteAuthority)for(const sensor of snapshot.defenseSensors??[])lines.push(`Radar ${sensor.id}: ${sensor.operational?'detecting':sensor.status}`);
 for(const target of active.filter(t=>t.trackQuality>0)) {
  const heading=target.scenarioTerms?.headingDeg??target.testCase?.headingDeg;
  const engaged=snapshot.engagements.some(e=>e.targetId===target.id&&e.status==='active');
  lines.push(`${engaged?'ENGAGEMENT':'RADAR ALERT'} ${target.kind}${heading!==undefined?' · heading '+heading+'°':''} · ${target.trackQuality>=1?'tracked':'detecting'}${!engaged&&target.trackQuality>=1?' · explicit action required':''}`);
  lines.push(`  Target: ${target.id}`);
 }
 for(const layer of snapshot.layers){
  const readiness=layer.readiness??'deployed';
  const state=readiness!=='deployed'?readiness:layer.cooldownSeconds>0?'cooling down':layer.inventory<=0?'unavailable':'ready';
  lines.push(`${layer.siteId?layer.siteId+' / ':''}${layer.id}: ${layer.kind==='laser'?state:layer.inventory+' shots remaining · '+state}`);
 }
 if(!remoteAuthority&&construction)lines.push(`Local construction credits: ${construction.credits} · building: ${construction.count}`);
 if(remoteAuthority)lines.push('MCP: Terrain/Defense/instructions');
 return lines.filter(Boolean).join('\n');
}
