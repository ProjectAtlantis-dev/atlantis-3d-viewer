import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeadlessDefenseClient } from '../defense/headless-defense-client.js';

test('headless client applies canonical snapshots without advancing gameplay', async () => {
  const applied = [];
  const runtime = {
    applyAuthoritativeSnapshot(snapshot) { applied.push(snapshot); },
    setAuthorityError() {},
  };
  const snapshot = {
    protocol: 'atlantis-simulation-v1',
    gameId: 'proof',
    tick: 42,
    targets: [],
  };
  const client = createHeadlessDefenseClient({
    runtime,
    authority: { snapshotUrl: '/api/simulation/proof/snapshot', pollHz: 10 },
    fetchImpl: async url => {
      assert.equal(url, '/api/simulation/proof/snapshot');
      return { ok: true, json: async () => snapshot };
    },
  });
  await client.poll();
  assert.deepEqual(applied, [snapshot]);
  assert.equal(client.getStatus().lastTick, 42);
  assert.equal(client.getStatus().connected, true);
  client.dispose();
});
