// Observe ownership without changing disposal or rendering behavior. A dispose
// event is evidence of released GPU resources, not proof of a failed re-upload.
export function createTerrainTextureDiagnostics({ terrainRoot, report }) {
  const observed = new WeakMap();

  function bindings() {
    const result = [];
    for (const mesh of terrainRoot.children) {
      if (!mesh.userData?.tileId) continue;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const slots = [['base', mesh.userData.terrainBaseTexture]];
      for (const material of materials) {
        slots.push(['map', material?.map], ['detail', material?.userData?.terrainDetailMap]);
      }
      for (const [slot, texture] of slots) {
        if (texture) result.push({ mesh, slot, texture });
      }
    }
    return result;
  }

  function evidence({ mesh, slot }) {
    return {
      tileId: mesh.userData.tileId, meshId: mesh.uuid, slot,
      visible: mesh.visible, drawRangeCount: mesh.geometry?.drawRange?.count,
    };
  }

  function observe(texture) {
    if (!texture?.addEventListener || observed.has(texture)) return;
    const state = { disposals: 0, warnedBindings: new Set() };
    observed.set(texture, state);
    texture.addEventListener('dispose', () => {
      state.disposals += 1;
      state.warnedBindings.clear();
      const residents = bindings().filter(binding => binding.texture === texture);
      for (const binding of residents) state.warnedBindings.add(`${binding.mesh.uuid}:${binding.slot}`);
      report(residents.length ? 'warn' : 'info', 'terrain.texture.dispose', {
        textureId: texture.uuid, version: texture.version,
        imagery: texture.userData?.terrainImagery ?? null,
        width: texture.image?.width, height: texture.image?.height,
        disposals: state.disposals, residents: residents.map(evidence),
        stack: new Error('Texture disposal call site').stack,
      });
    });
  }

  function audit() {
    for (const binding of bindings()) {
      observe(binding.texture);
      const state = observed.get(binding.texture);
      if (!state?.disposals) continue;
      const key = `${binding.mesh.uuid}:${binding.slot}`;
      if (state.warnedBindings.has(key)) continue;
      state.warnedBindings.add(key);
      report('warn', 'terrain.texture.bound-after-dispose', {
        textureId: binding.texture.uuid, version: binding.texture.version,
        imagery: binding.texture.userData?.terrainImagery ?? null,
        disposals: state.disposals, ...evidence(binding),
      });
    }
  }

  return { observe, audit };
}
