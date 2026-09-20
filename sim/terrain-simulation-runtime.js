function assertSystem(name, system) {
  if (typeof name !== 'string' || name.trim() === '') {
    throw new TypeError('simulation system name must be a non-empty string');
  }
  if (system == null || typeof system !== 'object') {
    throw new TypeError(`simulation system ${name} must be an object`);
  }
}

/**
 * Shared game-loop scheduler for independent terrain simulation modules.
 *
 * Physics/gameplay receives a bounded fixed timestep while presentation gets
 * one update per rendered frame. Systems may implement any of:
 * init(context), fixedUpdate(context), frameUpdate(context), dispose().
 */
export function createTerrainSimulationRuntime({
  fixedStepSeconds = 1 / 30,
  maxCatchUpSeconds = 0.25,
  maxSubsteps = 8,
} = {}) {
  if (!(fixedStepSeconds > 0)) throw new RangeError('fixedStepSeconds must be positive');
  const systems = new Map();
  let accumulator = 0;
  let initialized = false;
  let disposed = false;

  function add(name, system) {
    assertSystem(name, system);
    if (disposed) throw new Error('simulation runtime is disposed');
    if (systems.has(name)) throw new Error(`simulation system already registered: ${name}`);
    systems.set(name, system);
    return system;
  }

  async function init(context = {}) {
    if (disposed) throw new Error('simulation runtime is disposed');
    if (initialized) return;
    initialized = true;
    for (const [name, system] of systems) {
      if (typeof system.init === 'function') {
        await system.init({ ...context, systemName: name });
      }
    }
  }

  function update({ elapsedDt, frameDt = elapsedDt, ...context } = {}) {
    if (!initialized || disposed) return { substeps: 0, alpha: 0 };
    const elapsed = Number.isFinite(elapsedDt)
      ? Math.max(0, Math.min(maxCatchUpSeconds, elapsedDt))
      : 0;
    const visualDt = Number.isFinite(frameDt) ? Math.max(0, frameDt) : elapsed;
    accumulator += elapsed;
    let substeps = 0;
    while (accumulator >= fixedStepSeconds && substeps < maxSubsteps) {
      for (const [name, system] of systems) {
        system.fixedUpdate?.({
          ...context,
          systemName: name,
          dt: fixedStepSeconds,
          elapsedDt: elapsed,
        });
      }
      accumulator -= fixedStepSeconds;
      substeps += 1;
    }
    if (substeps === maxSubsteps && accumulator >= fixedStepSeconds) {
      accumulator %= fixedStepSeconds;
    }
    const alpha = accumulator / fixedStepSeconds;
    for (const [name, system] of systems) {
      system.frameUpdate?.({
        ...context,
        systemName: name,
        dt: visualDt,
        elapsedDt: elapsed,
        alpha,
      });
    }
    return { substeps, alpha };
  }

  function get(name) {
    return systems.get(name) ?? null;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const system of Array.from(systems.values()).reverse()) {
      system.dispose?.();
    }
    systems.clear();
    accumulator = 0;
  }

  return {
    add,
    init,
    update,
    get,
    dispose,
    get initialized() { return initialized; },
    get systemNames() { return Array.from(systems.keys()); },
  };
}
