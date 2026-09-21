import test from 'node:test';import assert from 'node:assert/strict';
import {createTerrainMeshBuilder,updateTerrainMeshHeightmap} from '../terrain-mesh-builder.js';
import {recomputeTerrainResidencyClipping} from '../terrain-tile-clipping.js';
import {createResidentTerrainSeamRepair} from '../terrain-resident-seams.js';
import {createResidentSurfaceAlignment} from '../terrain-resident-surface-alignment.js';
const build=createTerrainMeshBuilder({exaggeration:1,attachScatter(){}});
const tile=(id,bbox,z)=>({id,bbox,resolution:9,heightmap:id+':'+z,samples:new Float32Array(81).fill(z)});
test('fine land edge matches retained coarse triangles, restores after coarse retirement',()=>{
 const p=build(tile('9-10-10',[0,0,16,16],100)),c=build(tile('10-20-20',[0,0,8,8],80));recomputeTerrainResidencyClipping([p,c]);const align=createResidentSurfaceAlignment();align([p,c]);
 assert.equal(c.geometry.attributes.position.getZ(4*9+8),100);assert.equal(c.geometry.attributes.position.getZ(4*9+4),80);
 const skirts=createResidentTerrainSeamRepair();skirts([p,c]);align([p,c]);assert.equal(c.geometry.attributes.position.getZ(4*9+8),100);
 align([c]);assert.equal(c.geometry.attributes.position.getZ(4*9+8),80);
});
test('same-level neighbors share a deterministic boundary without accumulating changes',()=>{
 const a=build(tile('9-10-10',[0,0,16,16],100)),b=build(tile('9-11-10',[16,0,32,16],80)),align=createResidentSurfaceAlignment();align([a,b]);
 assert.equal(a.geometry.attributes.position.getZ(4*9+8),90);assert.equal(b.geometry.attributes.position.getZ(4*9),90);assert.equal(align([b,a]),0);
 updateTerrainMeshHeightmap(a,tile('9-10-10',[0,0,16,16],120));align([a,b]);assert.equal(a.geometry.attributes.position.getZ(4*9+8),100);assert.equal(b.geometry.attributes.position.getZ(4*9),100);
});
