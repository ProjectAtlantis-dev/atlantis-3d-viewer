import test from 'node:test';
import assert from 'node:assert/strict';
import {consumeViewerAccess} from '../defense/viewer-access.js';
import {createHeadlessDefenseClient} from '../defense/headless-defense-client.js';

test('viewer consumes and clears fragment credentials, never query/local storage',()=>{
  let replaced;
  const access=consumeViewerAccess({pathname:'/viewer',search:'?terrain=1',hash:'#simulation_token=test-only&simulation_game=proof'},
    {replaceState(_state,_title,url){replaced=url;}});
  assert.equal(replaced,'/viewer?terrain=1');
  assert.equal(access.snapshotUrl,'/api/simulation/proof/snapshot');
  assert.equal(access.token,'test-only');
});

test('viewer authenticates same-origin snapshot and rejects wrong game',async()=>{
  const errors=[],applied=[];
  const client=createHeadlessDefenseClient({
    runtime:{applyAuthoritativeSnapshot:s=>applied.push(s),setAuthorityError:e=>errors.push(e)},
    access:{gameId:'proof',token:'test-only',snapshotUrl:'/api/simulation/proof/snapshot'},
    fetchImpl:async(url,options)=>{
      assert.equal(options.headers.Authorization,'Bearer test-only');
      assert.equal(options.redirect,'error');
      assert.equal(url.includes('test-only'),false);
      return {ok:true,json:async()=>({protocol:'atlantis-simulation-v1',gameId:'wrong',tick:1})};
    }
  });
  await client.poll();
  assert.equal(applied.length,0);
  assert.match(errors[0],/game/);
  assert.equal(JSON.stringify(client.getStatus()).includes('test-only'),false);
  client.dispose();
});

test('capability cannot be sent to arbitrary hosts',()=>{
  assert.throws(()=>createHeadlessDefenseClient({runtime:{applyAuthoritativeSnapshot(){}},
    access:{token:'test-only',snapshotUrl:'https://example.invalid/snapshot'}}),/same-origin/);
});

test('refresh retains the same owner grant after fragment credentials were consumed',()=>{
 const location={pathname:'/',search:'?viewer_session=one',hash:'#simulation_token=grant-one&simulation_game=proof&simulation_vehicle=vehicle&simulation_terrain=1'};
 const history={state:{unrelated:42},replaceState(state,_title,url){this.state=state;location.hash='';this.url=url;}};
 const first=consumeViewerAccess(location,history),refreshed=consumeViewerAccess(location,history);
 assert.deepEqual(refreshed,first);assert.equal(refreshed.terrainCatalog,true);
 assert.equal(history.state.unrelated,42);assert.equal(history.url.includes('grant-one'),false);
});
test('new session replaces previous identity; invalid session does not revive previous owner',()=>{
 const history={state:null,replaceState(state){this.state=state;}};
 const location={pathname:'/',search:'',hash:'#simulation_token=first&simulation_game=one'};
 consumeViewerAccess(location,history);
 location.hash='#simulation_token=second&simulation_game=two';
 assert.equal(consumeViewerAccess(location,history).gameId,'two');
 location.hash='#simulation_token=broken';
 assert.throws(()=>consumeViewerAccess(location,history),/Invalid/);
 location.hash='';assert.equal(consumeViewerAccess(location,history),null);
});
test('restored session cannot redirect snapshot credentials to a foreign endpoint',()=>{
 const history={state:{atlantisViewerAccess:{token:'test-only',gameId:'proof',snapshotUrl:'https://foreign.invalid/steal'}}};
 assert.equal(consumeViewerAccess({hash:''},history).snapshotUrl,'/api/simulation/proof/snapshot');
});

import {keepViewerSessionAlive} from '../defense/viewer-access.js';
test('session renewal sends credentials only to its same-origin route and stops on denial',async()=>{
 let calls=0,reported='';
 const session=keepViewerSessionAlive({token:'test-only',gameId:'proof'},{intervalMs:1,onError:e=>{reported=e;},fetchImpl:async(url,options)=>{
  calls++;assert.equal(url,'/api/simulation/proof/viewer-session');assert.equal(options.headers.Authorization,'Bearer test-only');assert.equal(options.redirect,'error');return {ok:false,status:403};
 }});
 await new Promise(resolve=>setTimeout(resolve,10));session.dispose();
 assert.equal(calls,1);assert.match(reported,/403/);
});
