import { wgs84ToEpsg3413, epsg3413ToWgs84 } from './terrain-polar-stereo.js';

// All terrain-local coordinates use the same projected frame as tile bboxes.
export function createTerrainVehicleCoordinates(getState, anchorLat, anchorLon) {
  const anchor = wgs84ToEpsg3413(anchorLat, anchorLon);
  const frame = () => {
    const s = getState();
    return s.frameOffsetReady
      ? { x: s.originX - s.frameOffsetX, y: s.originY - s.frameOffsetY }
      : { x: anchor.x, y: anchor.y };
  };
  return {
    frame,
    toLocal(lat, lon) {
      const p = wgs84ToEpsg3413(lat, lon), f = frame();
      return { x: p.x - f.x, y: p.y - f.y };
    },
    toGeographic(x, y) {
      const f = frame();
      return epsg3413ToWgs84(x + f.x, y + f.y);
    },
    toGridHeading(heading, lon) { return heading + (lon + 45) * Math.PI / 180; },
    toTrueHeading(heading, lon) { return heading - (lon + 45) * Math.PI / 180; },
    toGridNormal(normal, lon) {
      const angle = (lon + 45) * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
      return { x: c * normal.x - s * normal.y, y: s * normal.x + c * normal.y, z: normal.z };
    },
  };
}

// A restored camera/terrain frame can arrive after models or snapshots load.
export function trackVehicleTerrainFrame(coordinates, group, marker) {
  let previous = coordinates?.frame();
  return () => {
    if (!coordinates) return;
    const current = coordinates.frame();
    if (previous.x !== current.x || previous.y !== current.y) {
      for (const object of [group, marker]) {
        object.position.x += previous.x - current.x;
        object.position.y += previous.y - current.y;
      }
      previous = current;
    }
  };
}
