import { hasCompleteTerrainTileCoverage } from './tile-coverage.js';
import { isTerrainTileAncestor, terrainTileDepth } from './terrain-tile-address.js';

// Validate CPU-side draw submission after residency clipping has settled.
// This cannot prove that a GPU texture upload or shader sampling succeeded.
export function inspectTerrainDrawableCoverage(tileId, meshes) {
  const coverage = new Map();
  const evidence = [];
  const ordered = [...meshes].filter(mesh => mesh.userData.tileId === tileId
    || isTerrainTileAncestor(tileId, mesh.userData.tileId)).sort((a, b) => (
    terrainTileDepth(b.userData.tileId) - terrainTileDepth(a.userData.tileId)
  ));
  for (const mesh of ordered) {
    const id = mesh.userData.tileId;
    const geometry = mesh.geometry;
    const resolution = mesh.userData.resolution;
    const fullSurface = Number.isInteger(resolution) && resolution > 1
      ? (resolution - 1) ** 2 * 6 : null;
    const surface = mesh.userData.terrainActiveSurfaceIndexCount ?? fullSurface;
    const indexCount = geometry?.index?.count ?? 0;
    const start = geometry?.drawRange?.start ?? 0;
    const drawCount = Math.min(geometry?.drawRange?.count ?? Infinity, indexCount - start);
    const clippedBy = mesh.userData.terrainClippedDescendantIds ?? [];
    const material = mesh.material;
    const textured = Boolean(material?.map);
    const submitted = mesh.visible !== false && material?.visible !== false
      && textured && start === 0 && surface > 0 && drawCount >= surface;
    const holesCovered = clippedBy.every(childId => (
      hasCompleteTerrainTileCoverage(childId, coverage)
    ));
    const complete = Boolean(submitted && holesCovered
      && (clippedBy.length > 0 || surface === fullSurface));
    coverage.set(id, complete);
    evidence.push({
      tileId: id, meshId: mesh.uuid, textured,
      textureId: material?.map?.uuid ?? null,
      visible: mesh.visible, materialVisible: material?.visible,
      fullSurfaceIndexCount: fullSurface, activeSurfaceIndexCount: surface,
      indexCount, drawStart: start, drawCount, clippedBy: [...clippedBy],
      holesCovered, complete,
    });
  }
  return { tileId, covered: hasCompleteTerrainTileCoverage(tileId, coverage), evidence };
}
