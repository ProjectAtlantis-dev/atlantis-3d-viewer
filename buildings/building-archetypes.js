// Type-aware building presentation for the Greenland Grundkort catalog.
//
// Source classifications always win. Footprint inference is deliberately
// labelled as such and remains unclassified: a small polygon is not proof
// that a building is a house.

const UNSPECIFIED = new Set(['', 'uspecificeret', 'unspecified', 'unknown']);

const USE_ARCHETYPES = new Map([
  ['transformatorstation', ['utility-energy', 'transformer-station']],
  ['varmecentral', ['utility-energy', 'district-heating-plant']],
  ['elværk', ['utility-energy', 'power-plant']],
  ['vandværk', ['utility-water', 'waterworks']],
  ['forbrændingsanlæg', ['industrial', 'waste-incinerator']],
  ['fiskerianlæg', ['industrial', 'fish-processing']],
  ['børneinstitution', ['education', 'childcare']],
  ['skole', ['education', 'school']],
  ['uddannelsesinstitution', ['education', 'education-institution']],
  ['kollegium', ['residential', 'student-housing']],
  ['sygehus', ['health-care', 'hospital']],
  ['alderdomshjem', ['health-care', 'elder-care']],
  ['kirke', ['religious', 'church']],
  ['kapel', ['religious', 'chapel']],
  ['butik', ['commercial', 'shop']],
  ['kiosk', ['commercial', 'kiosk']],
  ['brættet', ['commercial', 'open-market']],
  ['hotel', ['hospitality', 'hotel']],
  ['vandrehjem', ['hospitality', 'hostel']],
  ['idrætshal', ['assembly-sports', 'sports-hall']],
  ['forsamlingshus', ['assembly-sports', 'assembly-hall']],
  ['museum', ['culture', 'museum']],
  ['bibliotek', ['culture', 'library']],
  ['rådhus', ['civic', 'town-hall']],
  ['politistation', ['emergency-justice', 'police-station']],
  ['brandstation', ['emergency-justice', 'fire-station']],
  ['kredsret', ['emergency-justice', 'district-court']],
  ['anstalt for domfældte', ['emergency-justice', 'correctional-facility']],
  ['terminal', ['transit', 'terminal']],
]);

const TYPE_ARCHETYPES = new Map([
  ['udhus', ['outbuilding', 'outbuilding']],
  ['vandteknik', ['utility-water', 'water-infrastructure']],
  ['busskur', ['transit', 'bus-shelter']],
  ['tappeanlæg', ['utility-water', 'water-filling-station']],
]);

// Families share low-level construction techniques, not final models. Every
// source subtype below resolves to its own modelId. The yellow house is
// intentionally registered only under a curated residential archetype; it is
// never a generic fallback.
export const BUILDING_MODEL_FOUNDATIONS = Object.freeze({
  residential: Object.freeze({
    procedural: 'pitched-roof-block',
    variants: Object.freeze({
      'small-house-yellow': Object.freeze(['/models/buildings/yellow_house.glb']),
      'student-housing': Object.freeze([]),
    }),
  }),
  outbuilding: Object.freeze({ procedural: 'simple-shed', variants: Object.freeze({}) }),
  education: Object.freeze({
    procedural: 'institutional-campus',
    variants: Object.freeze({
      childcare: Object.freeze(['/models/buildings/greenland_childcare.glb']),
    }),
  }),
  'health-care': Object.freeze({ procedural: 'institutional-campus', variants: Object.freeze({}) }),
  religious: Object.freeze({ procedural: 'steep-roof-landmark', variants: Object.freeze({}) }),
  commercial: Object.freeze({ procedural: 'street-front-block', variants: Object.freeze({}) }),
  hospitality: Object.freeze({ procedural: 'lodging-block', variants: Object.freeze({}) }),
  'assembly-sports': Object.freeze({ procedural: 'wide-span-hall', variants: Object.freeze({}) }),
  culture: Object.freeze({ procedural: 'civic-landmark', variants: Object.freeze({}) }),
  civic: Object.freeze({ procedural: 'civic-landmark', variants: Object.freeze({}) }),
  'emergency-justice': Object.freeze({ procedural: 'service-yard-block', variants: Object.freeze({}) }),
  industrial: Object.freeze({ procedural: 'industrial-complex', variants: Object.freeze({}) }),
  'utility-energy': Object.freeze({ procedural: 'utility-compound', variants: Object.freeze({}) }),
  'utility-water': Object.freeze({ procedural: 'utility-compound', variants: Object.freeze({}) }),
  transit: Object.freeze({ procedural: 'transit-structure', variants: Object.freeze({}) }),
  unclassified: Object.freeze({ procedural: 'footprint-extrusion', variants: Object.freeze({}) }),
  'special-purpose': Object.freeze({ procedural: 'footprint-extrusion', variants: Object.freeze({}) }),
});

const MODEL_ARCHETYPES = [
  'transformer-station', 'district-heating-plant', 'power-plant', 'waterworks',
  'waste-incinerator', 'fish-processing', 'childcare', 'school',
  'education-institution', 'student-housing', 'hospital', 'elder-care',
  'church', 'chapel', 'shop', 'kiosk', 'open-market', 'hotel', 'hostel',
  'sports-hall', 'assembly-hall', 'museum', 'library', 'town-hall',
  'police-station', 'fire-station', 'district-court', 'correctional-facility',
  'terminal', 'outbuilding', 'water-infrastructure', 'bus-shelter',
  'water-filling-station', 'small-simple', 'medium-simple', 'large-complex',
  'long-block', 'complex-footprint', 'large-block', 'small-house-yellow',
];

const AUTHORED_MODEL_URLS = Object.freeze({
  childcare: '/models/buildings/greenland_childcare.glb',
});

// A unique slot exists even before its close-range GLB is authored. Runtime
// procedural geometry uses the same ID, so adding a GLB is a data change and
// cannot accidentally redirect several source types to one generic asset.
export const BUILDING_TYPE_MODELS = Object.freeze(Object.fromEntries(
  MODEL_ARCHETYPES.map(archetype => [archetype, Object.freeze({
    modelId: `greenland-${archetype}`,
    glb: AUTHORED_MODEL_URLS[archetype] ?? null,
    referenceAsset: archetype === 'small-house-yellow'
      ? 'greenland_assets/yellow_house.glb'
      : null,
  })]),
));

const WALL_PALETTES = Object.freeze({
  residential: ['#d7b327', '#ba3d32', '#327ca8', '#4f8b66', '#d9d2c1', '#df7f32'],
  outbuilding: ['#8f795f', '#6f7f70', '#9a684d', '#7b8589'],
  education: ['#d5b94a', '#bf5a43', '#507fa4', '#d4cfbd'],
  'health-care': ['#d9ddd8', '#c4d5d9', '#dfcfbf'],
  religious: ['#e3dfd0', '#b94a3c', '#cfbd87'],
  commercial: ['#b9553c', '#d6a93a', '#4981a0', '#d8d0bc'],
  hospitality: ['#c75b43', '#d7b442', '#4e83a7', '#d8d2c4'],
  'assembly-sports': ['#587c91', '#a85743', '#a8aaa4'],
  culture: ['#b94e3d', '#d2b752', '#5a8098', '#d5d0c4'],
  civic: ['#d6d1c4', '#b64f40', '#587f96'],
  'emergency-justice': ['#c9c9c0', '#a84a3b', '#5e7580'],
  industrial: ['#858d8d', '#9a7658', '#6e7b72'],
  'utility-energy': ['#858c83', '#a17b55', '#667780'],
  'utility-water': ['#58829a', '#8ca5ad', '#d0ccbc'],
  transit: ['#71828a', '#c4b043', '#b9b8ad'],
  unclassified: ['#ba4d3d', '#d0ad38', '#477e9d', '#52856a', '#d6cec0', '#a66d4c'],
  'special-purpose': ['#8e8170', '#5f7e89', '#aa674d', '#bbb5a6'],
});

const ROOF_PALETTE = ['#353b3d', '#4a5050', '#5a4338', '#6a6961', '#294451'];

function normalized(value) {
  return String(value ?? '').trim().toLocaleLowerCase('da-DK');
}

function slug(value) {
  return normalized(value)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/æ/g, 'ae').replace(/ø/g, 'o')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unknown';
}

export function hashBuildingId(value) {
  let hash = 2166136261;
  const text = String(value ?? '');
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function buildingFootprintMetrics(building) {
  const flat = building?.ringXYZ;
  const ring = building?.ring;
  const count = flat instanceof Float32Array
    ? Math.floor(flat.length / 3)
    : (Array.isArray(ring) ? ring.length : 0);
  if (count < 3) return { areaM2: 0, aspect: 1, vertices: count };
  const point = index => flat
    ? [flat[index * 3], flat[index * 3 + 1]]
    : [ring[index][0], ring[index][1]];
  let twiceArea = 0;
  let minX = Infinity; let minY = Infinity;
  let maxX = -Infinity; let maxY = -Infinity;
  let previous = point(count - 1);
  for (let index = 0; index < count; index++) {
    const current = point(index);
    twiceArea += previous[0] * current[1] - current[0] * previous[1];
    minX = Math.min(minX, current[0]); maxX = Math.max(maxX, current[0]);
    minY = Math.min(minY, current[1]); maxY = Math.max(maxY, current[1]);
    previous = current;
  }
  const width = Math.max(0.01, maxX - minX);
  const depth = Math.max(0.01, maxY - minY);
  return {
    areaM2: Math.abs(twiceArea) / 2,
    aspect: Math.max(width, depth) / Math.min(width, depth),
    vertices: count,
  };
}

function inferredForm(building) {
  const metrics = buildingFootprintMetrics(building);
  if (metrics.areaM2 < 50) return 'small-simple';
  if (metrics.areaM2 < 220 && metrics.vertices <= 8) return 'medium-simple';
  if (metrics.areaM2 >= 1200) return 'large-complex';
  if (metrics.aspect >= 3.2) return 'long-block';
  if (metrics.vertices >= 12) return 'complex-footprint';
  return 'large-block';
}

export function classifyBuilding(building) {
  // The standalone MCP Building module owns model resolution. This path is
  // authoritative even if legacy source fields disagree with it.
  if (
    typeof building?.buildingModelId === 'string'
    && building.buildingModelId.trim()
  ) {
    return {
      family: String(building.buildingFamily || 'unclassified'),
      archetype: String(building.buildingArchetype || 'unknown'),
      provenance: String(building.buildingModelProvenance || 'mcp'),
      modelId: building.buildingModelId,
    };
  }

  // Compatibility only for older terrain sidecars. New responses always take
  // the MCP path above; the viewer does not get to reinterpret server state.
  const curated = normalized(building?.buildingArchetype);
  if (curated) {
    const family = normalized(building?.buildingFamily) || 'special-purpose';
    return withModel({ family, archetype: curated, provenance: 'curated' });
  }

  const use = normalized(building?.buildingUse);
  if (!UNSPECIFIED.has(use)) {
    const [family, archetype] = USE_ARCHETYPES.get(use)
      ?? ['special-purpose', slug(building.buildingUse)];
    return withModel({ family, archetype, provenance: 'source-use' });
  }

  const type = normalized(building?.buildingType);
  if (!UNSPECIFIED.has(type) && type !== 'bygning') {
    const [family, archetype] = TYPE_ARCHETYPES.get(type)
      ?? ['special-purpose', slug(building.buildingType)];
    return withModel({ family, archetype, provenance: 'source-type' });
  }

  return withModel({
    family: 'unclassified',
    archetype: inferredForm(building),
    provenance: 'footprint-inference',
  });
}

function withModel(classification) {
  const model = BUILDING_TYPE_MODELS[classification.archetype];
  return {
    ...classification,
    modelId: model?.modelId ?? `greenland-special-${slug(classification.archetype)}`,
  };
}

function hexColor(value) {
  const numeric = Number.parseInt(value.slice(1), 16);
  return [
    ((numeric >> 16) & 255) / 255,
    ((numeric >> 8) & 255) / 255,
    (numeric & 255) / 255,
  ];
}

function sampledRoofColor(building) {
  if (!Array.isArray(building?.color) || building.color.length < 3) return null;
  return building.color.slice(0, 3).map(channel =>
    Math.max(0, Math.min(1, Number(channel) / 255)));
}

export function buildingAppearance(building) {
  const classification = classifyBuilding(building);
  const hash = hashBuildingId(building?.id);
  const palette = WALL_PALETTES[classification.family] ?? WALL_PALETTES['special-purpose'];
  return {
    ...classification,
    wallColor: hexColor(palette[hash % palette.length]),
    roofColor: sampledRoofColor(building)
      ?? hexColor(ROOF_PALETTE[(hash >>> 8) % ROOF_PALETTE.length]),
  };
}
