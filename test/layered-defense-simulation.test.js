import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLayeredDefenseConfig } from '../defense/layered-defense-config.js';
import { LayeredDefenseSimulation } from '../defense/layered-defense-simulation.js';

function testConfig(layer) {
  return normalizeLayeredDefenseConfig({
    defendedPoint: [0, 0, 0],
    sites: [{
      id: 'test-site',
      position: [0, 0, 0],
      sensor: { rangeM: 50000, minAltitudeM: 0, trackBuildSeconds: 0.01 },
      layers: [layer],
    }],
    scenario: { loop: false, spawns: [] },
  });
}

test('outer interceptor layer tracks, launches, and resolves a ballistic target', () => {
  const config = testConfig({
    id: 'outer', kind: 'interceptor', priority: 1,
    launcherOffset: [0, 0, 0], targetTypes: ['ballistic'],
    minRangeM: 0, maxRangeM: 20000, minAltitudeM: 0, maxAltitudeM: 20000,
    interceptorSpeedMps: 2000, fuseRadiusM: 150, reloadSeconds: 1,
    inventory: 2, maxShotsPerTarget: 1, effectiveness: 1,
  });
  const events = [];
  const simulation = new LayeredDefenseSimulation(config, { onEvent: event => events.push(event) });
  simulation.spawnTarget({
    id: 'ballistic-1', catalogId: 'ballistic', kind: 'ballistic',
    start: [8000, 0, 4000], destination: [0, 0, 0], durationSeconds: 20, apexM: 1000,
  });
  for (let index = 0; index < 300 && simulation.targets.get('ballistic-1').status === 'active'; index += 1) {
    simulation.update(1 / 30);
  }
  assert.equal(simulation.targets.get('ballistic-1').status, 'intercepted');
  assert.ok(events.some(event => event.type === 'track-established'));
  assert.ok(events.some(event => event.type === 'engagement-started' && event.layerId === 'outer'));
  assert.ok(events.some(event => event.type === 'target-intercepted'));
});

test('laser layer requires continuous dwell before defeating a drone', () => {
  const config = testConfig({
    id: 'laser', kind: 'laser', priority: 1,
    launcherOffset: [0, 0, 0], targetTypes: ['drone'],
    minRangeM: 0, maxRangeM: 5000, minAltitudeM: 0, maxAltitudeM: 2000,
    dwellSeconds: 0.5, reloadSeconds: 0.1, reactionSeconds: 0,
    maxShotsPerTarget: 1, effectiveness: 1,
  });
  const simulation = new LayeredDefenseSimulation(config);
  simulation.spawnTarget({
    id: 'drone-1', catalogId: 'shahed', kind: 'drone',
    start: [2000, 0, 500], destination: [0, 0, 50], durationSeconds: 30,
  });
  simulation.update(0.1);
  assert.equal(simulation.targets.get('drone-1').status, 'active');
  for (let index = 0; index < 10; index += 1) simulation.update(0.1);
  assert.equal(simulation.targets.get('drone-1').status, 'intercepted');
  assert.equal(simulation.getSnapshot().stats.intercepted, 1);
});

test('normalization bounds invalid gameplay config and preserves layer roles', () => {
  const normalized = normalizeLayeredDefenseConfig({
    fixedStepHz: 1000,
    sites: [{
      id: 'site', position: [1, 2, 3],
      sensor: { rangeM: -4, trackBuildSeconds: 0 },
      layers: [{ id: 'beam', kind: 'laser', effectiveness: 9, targetTypes: ['drone'] }],
    }],
  });
  assert.equal(normalized.fixedStepHz, 120);
  assert.equal(normalized.sites[0].sensor.rangeM, 1);
  assert.equal(normalized.sites[0].layers[0].kind, 'laser');
  assert.equal(normalized.sites[0].layers[0].effectiveness, 1);
  assert.equal(normalized.sites[0].layers[0].inventory, Infinity);
});
