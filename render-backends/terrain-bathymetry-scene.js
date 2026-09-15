import { Group, Mesh, Scene } from 'three';
import { parseTerrainTileId } from '../terrain-tile-address.js';

// Reuse render objects without reparenting live terrain or taking ownership of
// its geometry/materials. Only the current batch participates in scene updates
// and render-list construction.
export function createBathymetryCaptureScene() {
  const scene = new Scene();
  const root = new Group();
  root.matrixAutoUpdate = false;
  scene.add(root);
  const proxies = new WeakMap();

  return {
    scene,
    root,
    prepare(terrainRoot, tiles = null) {
      terrainRoot.updateWorldMatrix(true, false);
      root.matrix.copy(terrainRoot.matrixWorld);
      root.visible = terrainRoot.visible;
      root.clear();
      for (const tile of tiles ?? terrainRoot.children) {
        if (tile.parent !== terrainRoot || !tile.isMesh || !parseTerrainTileId(tile.userData?.tileId)) continue;
        let proxy = proxies.get(tile);
        if (!proxy) {
          proxy = new Mesh();
          proxy.matrixAutoUpdate = false;
          proxies.set(tile, proxy);
        }
        if (tile.matrixAutoUpdate) tile.updateMatrix();
        proxy.matrix.copy(tile.matrix);
        proxy.geometry = tile.geometry;
        proxy.material = tile.material;
        proxy.userData = { ...tile.userData };
        proxy.layers.mask = tile.layers.mask;
        proxy.renderOrder = tile.renderOrder;
        proxy.visible = tile.visible;
        proxy.frustumCulled = tile.frustumCulled;
        proxy.onBeforeRender = (...args) => tile.onBeforeRender.apply(tile, args);
        root.add(proxy);
      }
      return { scene, terrainRoot: root };
    },
  };
}
