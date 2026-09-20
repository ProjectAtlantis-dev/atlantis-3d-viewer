import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GALLERY,createServiceGallery} from '../buildings/city-service-gallery.ts';
test('lift bridge walking decks clear return trunk vertically, with usable deck thickness',()=>{
 const root=createServiceGallery();root.updateMatrixWorld(true);
 assert.ok(GALLERY.floor-GALLERY.thickness-125.1>1);
 assert.equal(root.children.filter(o=>o.name==='lift-gallery-bridge').length,0,'old lift spur decks were removed');
 assert.equal(root.userData.layout.entryAngles.length,2);
 assert.ok(GALLERY.outer-GALLERY.inner>=2.19);
});
