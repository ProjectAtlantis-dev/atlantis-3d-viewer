/** Shared structural grid used by dome geometry and frame-mounted services. */
export const CITY_DOME_GRID={radius:250,height:185,baseY:4,sectors:80,rows:20};
export function cityDomePoint(sector:number,row:number,insetY=0):number[]{
 const d=CITY_DOME_GRID,a=sector/d.sectors*Math.PI*2,t=row/d.rows*Math.PI/2;
 return [d.radius*Math.cos(t)*Math.sin(a),d.baseY+d.height*Math.sin(t)-insetY,d.radius*Math.cos(t)*Math.cos(a)];
}
