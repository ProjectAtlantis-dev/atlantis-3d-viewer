/** Keep the short-lived grant in this tab's history entry across reloads.
 * Credentials are removed from the URL and never put in query strings/localStorage.
 * The server still validates expiration, ownership and revocation on every request.
 */
const sessionKey='atlantisViewerAccess';
function validate(value){
 if(!value||typeof value.token!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(value.token)||
    !/^[A-Za-z0-9_-]{1,128}$/.test(value.gameId??''))throw Error('Invalid simulation viewer access');
 return {token:value.token,gameId:value.gameId,controlVehicleId:value.controlVehicleId??null,
  controlPlayerId:value.controlPlayerId??null,terrainCatalog:value.terrainCatalog===true,
  snapshotUrl:`/api/simulation/${value.gameId}/snapshot`};
}
export function consumeViewerAccess(location, history) {
 const fragment=new URLSearchParams(location.hash.replace(/^#/,''));
 const token=fragment.get('simulation_token'),gameId=fragment.get('simulation_game');
 if(!token&&!gameId){
  const saved=history.state?.[sessionKey];
  return saved?validate(saved):null;
 }
 const input={token,gameId,controlVehicleId:fragment.get('simulation_vehicle'),
  controlPlayerId:fragment.get('simulation_player'),terrainCatalog:fragment.get('simulation_terrain')==='1'};
 for(const key of ['simulation_token','simulation_game','simulation_vehicle','simulation_player','simulation_terrain'])fragment.delete(key);
 const remaining=fragment.toString(),cleanUrl=`${location.pathname}${location.search}${remaining?'#'+remaining:''}`;
 const state={...history.state};delete state[sessionKey];
 // Clear both the URL credentials and the previous identity before accepting a new one.
 history.replaceState(state,'',cleanUrl);
 const access=validate(input);
 history.replaceState({...state,[sessionKey]:access},'',cleanUrl);
 return access;
}


/** Renew only a still-valid session; never turn an anonymous tab into an owner. */
export function keepViewerSessionAlive(access,{fetchImpl=fetch,onError=()=>{},intervalMs=240000}={}){
 if(!access?.token)return {dispose(){}};
 let disposed=false,timer=null;
 async function renew(){
  if(disposed)return;
  try{
   const response=await fetchImpl(`/api/simulation/${encodeURIComponent(access.gameId)}/viewer-session`,{
    method:'POST',cache:'no-store',redirect:'error',headers:{Authorization:`Bearer ${access.token}`}});
   if(!response.ok){onError(`Viewer connection failed (${response.status}). Reopen Terrain/Viewer/link.`);if(response.status===403)return;}
  }catch(error){onError(error.message);}
  if(!disposed)timer=setTimeout(renew,intervalMs);
 }
 void renew();
 return {dispose(){disposed=true;clearTimeout(timer);}};
}
