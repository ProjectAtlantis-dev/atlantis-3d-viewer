import { parseTerrainTileId } from '../terrain-tile-address.js';

// Yield through a frame boundary before each task. A Promise/microtask would
// still charge all the draws to the current frame. Return a cancellation hook.
export function scheduleBathymetryTask(callback) {
  let timer;
  const frame = requestAnimationFrame(() => { timer = setTimeout(callback, 0); });
  return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
}

export function createBathymetryRefresh({
  capture, terrainRoot, onComplete, onError,
  schedule = scheduleBathymetryTask,
  batchSize = 2,
}) {
  let job = null;
  let cancelTask = null;

  function cancel() {
    cancelTask?.();
    cancelTask = null;
    job = null;
  }

  function run() {
    cancelTask = null;
    const current = job;
    if (!current) return;
    const end = Math.min(current.index + batchSize, current.tiles.length);
    const final = end === current.tiles.length;
    try {
      const startedAt = performance.now();
      const stats = capture({
        ...current.request,
        // Evictions can happen between tasks. Never draw a detached mesh.
        tiles: new Set(current.tiles.slice(current.index, end).filter(tile => tile.parent === terrainRoot)),
        clear: current.index === 0,
        commit: final,
      });
      for (const [key, value] of Object.entries(stats ?? {})) {
        if (typeof value === 'number') current.stats[key] = (current.stats[key] ?? 0) + value;
      }
      current.stats.maxBatchMs = Math.max(current.stats.maxBatchMs, performance.now() - startedAt);
      current.stats.untexturedIds.push(...(stats?.untexturedIds ?? []).slice(0, 16 - current.stats.untexturedIds.length));
      current.stats.batches += 1;
      current.index = end;
      if (final) {
        job = null;
        current.stats.elapsedMs = performance.now() - current.startedAt;
        onComplete(current.request, current.stats);
      } else {
        cancelTask = schedule(run);
      }
    } catch (error) {
      job = null;
      onError(error);
    }
  }

  return {
    get pending() { return job != null; },
    request(request) {
      if (job) return;
      const tiles = terrainRoot.children
        .filter(tile => tile.isMesh && parseTerrainTileId(tile.userData?.tileId))
        .sort((a, b) => parseTerrainTileId(a.userData.tileId).depth - parseTerrainTileId(b.userData.tileId).depth);
      job = {
        request: { ...request, centerXY: request.centerXY.clone() },
        tiles, index: 0, startedAt: performance.now(),
        stats: { batches: 0, maxBatchMs: 0, untexturedIds: [] },
      };
      cancelTask = schedule(run);
    },
    cancel,
  };
}
