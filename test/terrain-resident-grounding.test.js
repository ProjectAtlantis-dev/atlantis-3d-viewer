import test from 'node:test';import assert from 'node:assert/strict';
import {Group,InstancedMesh,BoxGeometry,MeshBasicMaterial,Matrix4} from 'three';
import {createTerrainMeshBuilder,updateTerrainMeshHeightmap} from '../terrain-mesh-builder.js';
import {createBuildingGrounding} from '../terrain-building-grounding.js';
const build=createTerrainMeshBuilder({exaggeration:1,attachScatter(){}});
const tile=z=>({id:'12-0-0',bbox:[0,0,8,8],resolution:9,heightmap:String(z),samples:new Float32Array(81).fill(z)});
test('building LOD adjustment follows rendered terrain without moving its saved anchor or accumulating drift',()=>{
 const terrain=new Group(),surface=build(tile(50));terrain.add(surface);const root=new Group(),m=new InstancedMesh(new BoxGeometry(1,1,1),new MeshBasicMaterial(),1);m.setMatrixAt(0,new Matrix4().makeTranslation(4,4,70));m.userData.groundAnchors=[{id:'house',x:4,y:4,z:70}];root.add(m);terrain.add(root);
 const ground=createBuildingGrounding();ground(root,terrain);assert.equal(m.instanceMatrix.array[14],50);assert.equal(m.userData.groundAnchors[0].z,70);assert.equal(ground(root,terrain),0);
 updateTerrainMeshHeightmap(surface,tile(65));ground(root,terrain);assert.equal(m.instanceMatrix.array[14],65);
});
