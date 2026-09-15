import * as THREE from 'three';
import { CLIFF_GRAFTS } from './terrain-cliff-graft.js';
import { isTerrainTileAncestor, parseTerrainTileId } from './terrain-tile-address.js';

// An explicit material assignment for a small test area. It belongs only to
// rendering: never publish this mask to classifier or scatter consumers.
export function createCliffPreview(rootTileId) {
  const root = parseTerrainTileId(rootTileId);
  if (!root) return null;
  const mask = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
  mask.colorSpace = THREE.NoColorSpace;
  mask.needsUpdate = true;
  let revision = 0;
  let enabled = true;
  let spec = { ...CLIFF_GRAFTS[0], aspect: 'all' };
  return {
    rootTileId: root.id,
    mask,
    get revision() { return revision; },
    get enabled() { return enabled; },
    get spec() { return spec; },
    contains(tileId) {
      return isTerrainTileAncestor(root.id, tileId, { allowSelf: true });
    },
    update({ enabled: nextEnabled = enabled, ...material } = {}) {
      enabled = nextEnabled;
      spec = { ...spec, ...material };
      revision += 1;
    },
    dispose() { mask.dispose(); },
  };
}
