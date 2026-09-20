import test from 'node:test';
import assert from 'node:assert/strict';
import {createDomeBase} from '../buildings/city-dome-base.ts';
test('plinth panels stay level and share exact joints around the dome',()=>{
 const base=createDomeBase(),p=base.geometry.attributes.position,segments=base.userData.segments;
 for(let i=0;i<p.count;i++)assert.ok(p.getY(i)===0||p.getY(i)===4);
 assert.equal(segments.length,72);
 for(const s of segments){
  const next=segments.find(n=>n.sector===(s.sector+1)%80);if(!next)continue;
  assert.deepEqual(s.top[1],next.top[0]);assert.deepEqual(s.top[2],next.top[3]);
 }
 const n=base.geometry.attributes.normal;
 for(let i=0;i<n.count;i++)assert.ok(Math.abs(n.getY(i))<1e-6||Math.abs(Math.abs(n.getY(i))-1)<1e-6,'faces must be vertical or horizontal, never rolled');
});
