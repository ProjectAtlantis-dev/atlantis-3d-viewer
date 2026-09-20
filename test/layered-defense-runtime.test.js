import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLayeredDefenseRuntime } from '../defense/layered-defense-runtime.js';

test('placed defense layer stays offline until construction completes', async () => {
  const terrainRoot = new THREE.Group();
  const listeners = new Map();
  const renderer = {
    domElement: {
      style: { removeProperty() {} },
      addEventListener(name, handler) { listeners.set(name, handler); },
      removeEventListener(name) { listeners.delete(name); },
    },
  };
  const loader = {
    load(_url, _success, _progress, failure) { failure(new Error('test fallback')); },
  };
  const runtime = createLayeredDefenseRuntime({
    terrainRoot,
    camera: new THREE.PerspectiveCamera(),
    renderer,
    loader,
    config: {
      hud: { enabled: false },
      build: {
        enabled: true,
        startingCredits: 100,
        sensorCost: 10,
        layerCosts: { 'point-defense': 20 },
        layerBuildSeconds: { 'point-defense': 0.2 },
      },
      sites: [{
        id: 'initial', position: [0, 0, 0],
        sensor: { rangeM: 10000, minAltitudeM: 0, trackBuildSeconds: 0.1 },
        layers: [{
          id: 'point-defense', kind: 'interceptor', priority: 1,
          launcherOffset: [0, 0, 0], targetTypes: ['drone'],
          minRangeM: 0, maxRangeM: 5000, minAltitudeM: 0, maxAltitudeM: 2000,
          interceptorSpeedMps: 400, fuseRadiusM: 20, reloadSeconds: 1,
          inventory: 4, maxShotsPerTarget: 1, effectiveness: 1,
        }],
      }],
      scenario: { loop: false, spawns: [] },
    },
  });

  await runtime.init();
  const placed = runtime.placeLayerAt('point-defense', [100, 200, 3]);
  assert.equal(placed.ok, true);
  assert.equal(runtime.simulation.sites.length, 1);
  assert.equal(runtime.getBuildState().credits, 70);
  runtime.fixedUpdate({ dt: 0.1 });
  assert.equal(runtime.simulation.sites.length, 1);
  runtime.fixedUpdate({ dt: 0.11 });
  assert.equal(runtime.simulation.sites.length, 2);
  assert.equal(runtime.getBuildState().construction.length, 0);
  runtime.dispose();
  assert.equal(terrainRoot.children.length, 0);
});

test('remote authority renders server snapshots and does not run the local scenario', async () => {
  const terrainRoot = new THREE.Group();
  const runtime = createLayeredDefenseRuntime({
    terrainRoot,
    camera: new THREE.PerspectiveCamera(),
    renderer: { domElement: { style: { removeProperty() {} }, addEventListener() {}, removeEventListener() {} } },
    loader: { load(_url, _success, _progress, failure) { failure(new Error('test fallback')); } },
    config: {
      authority: { mode: 'remote' },
      hud: { enabled: false },
      build: { enabled: false },
      scenario: { loop: false, spawns: [{ atSeconds: 0, catalogId: 'shahed' }] },
    },
  });
  await runtime.init();
  runtime.fixedUpdate({ dt: 1 });
  assert.equal(runtime.simulation.targets.size, 0);
  runtime.applyAuthoritativeSnapshot({
    protocol: 'atlantis-simulation-v1', gameId: 'proof', tick: 3, timeSeconds: 1,
    statistics: { launched: 0, intercepted: 0, leaked: 0, missed: 0 },
    sites: [], engagements: [],
    targets: [{
      id: 'shahed-server', catalogId: 'shahed', kind: 'drone', status: 'active',
      trackQuality: 1, position: { x: 100, y: 50, z: 500 },
      velocity: { x: -70, y: 0, z: -2 },
    }],
  });
  runtime.frameUpdate({ dt: 1 / 60 });
  assert.equal(runtime.getSnapshot().tick, 3);
  assert.ok(runtime.group.getObjectByName('defense-target-shahed-server'));
  runtime.dispose();
});
