/** Simulation ENU is anchored to the room origin, not the viewer's camera. */
export function infrastructureCoordinates(position, origin, coordinates) {
 if(!origin||![origin.latitude,origin.longitude,origin.altitudeM,position.x,position.y,position.z].every(Number.isFinite))throw Error('Infrastructure requires an explicit simulation origin and finite ENU position');
 const lat=origin.latitude+position.y/6378137*180/Math.PI;
 const lon=origin.longitude+position.x/(6378137*Math.cos(origin.latitude*Math.PI/180))*180/Math.PI;
 return {...coordinates.toLocal(lat,lon),z:origin.altitudeM+position.z,headingOffsetRad:coordinates.toGridHeading(0,lon)};
}
