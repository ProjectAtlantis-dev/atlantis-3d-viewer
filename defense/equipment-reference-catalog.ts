/** Reference links describe appearance only; dimensions and concealed details are inferred. */
export const DEFENSE_ART_CATALOG={
  'defense-upper-tier':{label:'Arrow-inspired launcher',reference:'https://commons.wikimedia.org/wiki/File:Arrow2launcher.jpg',description:'Six cylindrical canisters, near-vertical cradle, tandem trailer and erector frame.',canisters:6},
  'defense-middle-tier':{label:'David’s Sling-inspired launcher',reference:'https://www.israeldefense.co.il/node/32097',description:'Tall rounded rectangular pack, braced cradle and raised equipment shelter.',canisters:12},
  'defense-point-defense':{label:'Iron Dome-inspired launcher',reference:'https://www.rafael.co.il/wp-content/uploads/2024/04/IRON-Dome_Brochure_new-2023b.pdf',description:'Compact twenty-cell rectangular pack on a stabilised skid.',canisters:20},
  'defense-laser':{label:'Iron Beam-inspired laser installation',reference:'https://www.rafael.co.il/wp-content/uploads/2025/01/iron-beam-high-energy-laser-weapon-system.pdf',description:'Hooded optical director, offset tracking aperture, pedestal, power and cooling enclosure.'},
  'defense-microwave':{label:'THOR-inspired microwave installation',reference:'https://afresearchlab.com/wp-content/uploads/2019/09/AFRL_THOR_FS_0122.pdf',description:'Container-mounted circular antenna, rear ribs, service platform and equipment shelter. Visual asset only; microwave combat behavior is not implemented.'},
  'defense-radar':{label:'Surveillance radar — generic',reference:null,description:'Existing generic reflector radar; not an Arrow or Iron Dome sensor replica.'},
} as const;
export const DEFENSE_EQUIPMENT_IDS=Object.keys(DEFENSE_ART_CATALOG);
