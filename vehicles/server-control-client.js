/** Human input transport. Never integrates a pose or bypasses server possession. */
export function createServerControlClient({access, fetchImpl=globalThis.fetch.bind(globalThis),onError=console.error}) {
  let lease=null,sequence=0,inFlight=false,lastSent=0,disposed=false,releaseRequested=false,pending=Promise.resolve();
  const endpoint=`/api/simulation/${encodeURIComponent(access.gameId)}/vehicle-control`;
  async function call(operation,parameters={}){
    const response=await fetchImpl(endpoint,{method:'POST',redirect:'error',cache:'no-store',
      headers:{'Content-Type':'application/json',Authorization:`Bearer ${access.token}`},
      body:JSON.stringify({operation,assetId:access.controlVehicleId,parameters})});
    const result=await response.json();
    if(!response.ok||result.error)throw Error(result.message||result.error||`vehicle ${operation} rejected (${response.status})`);
    return result;
  }
  function release(id){
    if(id!==access.controlVehicleId)return Promise.resolve();
    releaseRequested=true;
    if(inFlight)return pending.then(()=>release(id));
    releaseRequested=false;
    if(!lease)return Promise.resolve();
    inFlight=true;const previous=lease;
    pending=call('release',{leaseId:previous.id}).then(()=>{lease=null;}).finally(()=>{inFlight=false;});
    return pending;
  }
  return {
    input(id,{forwardPressed,backPressed,leftPressed,rightPressed}){
      if(id!==access.controlVehicleId)return {handled:true,moved:false,reason:'read-only-vehicle'};
      if(disposed||inFlight||performance.now()-lastSent<100)return {handled:true,moved:false};
      inFlight=true;lastSent=performance.now();
      pending=(async()=>{
        try{
          if(!lease){lease=await call('claim');sequence=lease.sequence;}
          await call('drive',{leaseId:lease.id,sequence:++sequence,
            throttle:Number(!!forwardPressed)-Number(!!backPressed),
            steering:Number(!!leftPressed)-Number(!!rightPressed),
            brake:!forwardPressed&&!backPressed?1:0,durationMs:350});
        }catch(error){lease=null;onError(error);}
        finally{inFlight=false;}
      })();
      void pending.then(()=>{if(disposed||releaseRequested)release(access.controlVehicleId).catch(onError);});
      return {handled:true,moved:false};
    },
    release,
    dispose(){disposed=true;release(access.controlVehicleId).catch(onError);}
  };
}
