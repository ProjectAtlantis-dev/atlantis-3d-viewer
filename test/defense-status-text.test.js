import test from 'node:test';
import assert from 'node:assert/strict';
import {defenseStatusText} from '../defense/status-text.js';
test('server HUD explains state and inventory without displaying unrelated build credits',()=>{
 const snapshot={tick:1,automaticDefense:false,targets:[{status:'active',trackQuality:1}],engagements:[],stats:{intercepted:2,leaked:0},layers:[{siteId:'site',id:'toy',kind:'interceptor',inventory:3,cooldownSeconds:0},{id:'channel',kind:'laser',inventory:1,cooldownSeconds:1}]};
 const text=defenseStatusText(snapshot,{remoteAuthority:true,construction:{credits:1800,count:0}});
 assert.match(text,/dynamic functions/);assert.match(text,/3 shots remaining/);assert.match(text,/channel: cooling down/);assert.doesNotMatch(text,/credits/);assert.match(text,/Active targets: 1/);
});
