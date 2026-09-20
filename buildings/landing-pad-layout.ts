/** Game placement envelope, not a real-world landing-zone certification. */
export const V22_ENVELOPE={width:25.8,length:17.5,height:6.7,
  source:'https://www.boeing.co.il/content/dam/boeing/he_il/products-and-services/defense-space-and-security/v-22-osprey/V-22_2011-2012_Guidebook.pdf',sourcePage:65};
export type LandingPadOptions={padSizeMeters?:number;clearanceMeters?:number;aircraftEnvelope?:{width:number;length:number;height:number}};
export function landingPadLayout(options:LandingPadOptions={}){
  const aircraft={...(options.aircraftEnvelope??V22_ENVELOPE)},clearance=options.clearanceMeters??3,size=options.padSizeMeters??40;
  for(const value of [aircraft.width,aircraft.length,aircraft.height,size])if(!Number.isFinite(value)||value<=0)throw new Error('Pad and aircraft dimensions must be finite positive metres');
  if(!Number.isFinite(clearance)||clearance<0)throw new Error('Clearance must be finite and nonnegative');
  if(size>200)throw new Error('Review pad size exceeds 200 metres');
  // Circumscribed footprint accounts for every yaw angle, not only nose-on alignment.
  const aircraftRadius=Math.hypot(aircraft.width,aircraft.length)/2,clearRadius=aircraftRadius+clearance;
  if(size<clearRadius*2)throw new Error(`Pad needs at least ${(clearRadius*2).toFixed(2)} m for this aircraft envelope and clearance at any heading`);
  return {size,aircraft,clearance,aircraftRadius,clearRadius,surfaceY:.24};
}
