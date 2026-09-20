import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainSimulationRuntime } from '../sim/terrain-simulation-runtime.js';

test('simulation runtime separates fixed gameplay updates from frame presentation', async () => {
  const calls = [];
  const runtime = createTerrainSimulationRuntime({
    fixedStepSeconds: 0.1,
    maxCatchUpSeconds: 1,
    maxSubsteps: 10,
  });
  runtime.add('example', {
    init: ({ systemName }) => calls.push(['init', systemName]),
    fixedUpdate: ({ dt }) => calls.push(['fixed', dt]),
    frameUpdate: ({ dt, alpha }) => calls.push(['frame', dt, alpha]),
    dispose: () => calls.push(['dispose']),
  });

  await runtime.init();
  const result = runtime.update({ elapsedDt: 0.35, frameDt: 0.05 });
  assert.equal(result.substeps, 3);
  assert.equal(calls.filter(([kind]) => kind === 'fixed').length, 3);
  assert.deepEqual(calls[0], ['init', 'example']);
  assert.equal(calls.at(-1)[0], 'frame');
  assert.equal(calls.at(-1)[1], 0.05);
  runtime.dispose();
  assert.equal(calls.at(-1)[0], 'dispose');
});

test('simulation runtime rejects duplicate system names', () => {
  const runtime = createTerrainSimulationRuntime();
  runtime.add('vehicles', {});
  assert.throws(() => runtime.add('vehicles', {}), /already registered/);
});
