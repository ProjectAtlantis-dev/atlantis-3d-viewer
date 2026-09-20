import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createVehicleWheelRig,
  discoverVehicleParts,
  normalizeVehiclePartDefinition,
  spinVehicleWheelRig,
} from '../vehicles/ground-parts.js';

test('Patria merged wheel meshes spin independent vertex clusters in place', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    0, -0.05, -1,
    0, 0.05, 1,
    1, -0.05, -1,
    1, 0.05, 1,
  ], 3));
  const wheel = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  wheel.name = 'Object_8';
  const parent = new THREE.Group();
  parent.add(wheel);
  const parts = discoverVehicleParts(parent, {
    parts: { wheels: ['Object_8'], turret: null, gun: null, body: [], shield: [] },
  });
  const rig = createVehicleWheelRig(parts);

  assert.equal(rig.clusters.length, 1);
  assert.equal(wheel.parent, parent);
  assert.equal(spinVehicleWheelRig(rig, Math.PI / 2, 1), true);
  assert.ok(Math.abs(geometry.getAttribute('position').getY(0) + 1) < 1e-6);
  assert.ok(geometry.getAttribute('position').version > 0);
});

test('ground part metadata preserves the accepted Patria split threshold', () => {
  assert.equal(normalizeVehiclePartDefinition({}).wheelClusterSplitThreshold, 3500);
  assert.equal(normalizeVehiclePartDefinition({ wheelClusterSplitThreshold: null }).wheelClusterSplitThreshold, 3500);
  assert.equal(normalizeVehiclePartDefinition({ wheelClusterSplitThreshold: 4200 }).wheelClusterSplitThreshold, 4200);
});
