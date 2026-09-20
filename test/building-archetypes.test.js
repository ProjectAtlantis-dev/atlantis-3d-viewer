import assert from 'node:assert/strict';
import test from 'node:test';

import {
  BUILDING_MODEL_FOUNDATIONS,
  BUILDING_TYPE_MODELS,
  buildingAppearance,
  classifyBuilding,
} from '../buildings/building-archetypes.js';

const square = size => [
  [0, 0, 10], [size, 0, 10], [size, size, 10], [0, size, 10],
];

test('authoritative use maps to distinct building families', () => {
  assert.deepEqual(classifyBuilding({ buildingType: 'Bygning', buildingUse: 'Skole' }), {
    family: 'education', archetype: 'school', provenance: 'source-use',
    modelId: 'greenland-school',
  });
  assert.deepEqual(classifyBuilding({ buildingType: 'Bygning', buildingUse: 'Sygehus' }), {
    family: 'health-care', archetype: 'hospital', provenance: 'source-use',
    modelId: 'greenland-hospital',
  });
  assert.deepEqual(classifyBuilding({ buildingType: 'Bygning', buildingUse: 'Kirke' }), {
    family: 'religious', archetype: 'church', provenance: 'source-use',
    modelId: 'greenland-church',
  });
});

test('MCP model resolution overrides the viewer compatibility classifier', () => {
  assert.deepEqual(classifyBuilding({
    buildingType: 'Busskur',
    buildingUse: 'Skole',
    buildingFamily: 'religious',
    buildingArchetype: 'church',
    buildingModelId: 'greenland-church',
    buildingModelProvenance: 'curated',
  }), {
    family: 'religious', archetype: 'church',
    modelId: 'greenland-church', provenance: 'curated',
  });
});

test('special Grundkort types are not treated as houses', () => {
  assert.equal(classifyBuilding({ buildingType: 'Udhus' }).family, 'outbuilding');
  assert.equal(classifyBuilding({ buildingType: 'Vandteknik' }).family, 'utility-water');
  assert.equal(classifyBuilding({ buildingType: 'Busskur' }).archetype, 'bus-shelter');
  assert.equal(classifyBuilding({ buildingType: 'Tappeanlæg' }).archetype, 'water-filling-station');
});

test('unspecified buildings remain unclassified when footprint inference is used', () => {
  const result = classifyBuilding({
    buildingType: 'Bygning', buildingUse: 'Uspecificeret', ring: square(10),
  });
  assert.deepEqual(result, {
    family: 'unclassified', archetype: 'medium-simple', provenance: 'footprint-inference',
    modelId: 'greenland-medium-simple',
  });
});

test('unknown authoritative uses remain explicit special-purpose archetypes', () => {
  assert.deepEqual(classifyBuilding({ buildingUse: 'Forskningsstation' }), {
    family: 'special-purpose', archetype: 'forskningsstation', provenance: 'source-use',
    modelId: 'greenland-special-forskningsstation',
  });
});

test('colors are deterministic, varied, and family aware', () => {
  const one = buildingAppearance({ id: 'B-1', buildingUse: 'Skole' });
  const repeat = buildingAppearance({ id: 'B-1', buildingUse: 'Skole' });
  const another = buildingAppearance({ id: 'B-2', buildingUse: 'Skole' });
  assert.deepEqual(one, repeat);
  assert.notDeepEqual(one.wallColor, another.wallColor);
  assert.notDeepEqual(
    one.wallColor,
    buildingAppearance({ id: 'B-1', buildingUse: 'Vandværk' }).wallColor,
  );
});

test('sampled aerial color affects the roof only', () => {
  const appearance = buildingAppearance({
    id: 'B-1', buildingUse: 'Skole', color: [204, 102, 51],
  });
  assert.deepEqual(appearance.roofColor, [0.8, 0.4, 0.2]);
  assert.notDeepEqual(appearance.wallColor, appearance.roofColor);
});

test('yellow house is not a universal model fallback', () => {
  assert.equal(BUILDING_TYPE_MODELS['small-house-yellow'].glb, null);
  assert.equal(
    BUILDING_TYPE_MODELS['small-house-yellow'].referenceAsset,
    'greenland_assets/yellow_house.glb',
  );
  assert.equal(BUILDING_TYPE_MODELS.school.glb, null);
  assert.equal(
    BUILDING_TYPE_MODELS.childcare.glb,
    '/models/buildings/greenland_childcare.glb',
  );
  assert.deepEqual(
    BUILDING_MODEL_FOUNDATIONS.education.variants.childcare,
    ['/models/buildings/greenland_childcare.glb'],
  );
  assert.equal(BUILDING_MODEL_FOUNDATIONS.unclassified.procedural, 'footprint-extrusion');
});

test('every catalog subtype has a distinct final model slot', () => {
  const subtypes = [
    'transformer-station', 'district-heating-plant', 'power-plant', 'waterworks',
    'waste-incinerator', 'fish-processing', 'childcare', 'school',
    'education-institution', 'student-housing', 'hospital', 'elder-care',
    'church', 'chapel', 'shop', 'kiosk', 'open-market', 'hotel', 'hostel',
    'sports-hall', 'assembly-hall', 'museum', 'library', 'town-hall',
    'police-station', 'fire-station', 'district-court', 'correctional-facility',
    'terminal', 'outbuilding', 'water-infrastructure', 'bus-shelter',
    'water-filling-station',
  ];
  const ids = subtypes.map(type => BUILDING_TYPE_MODELS[type].modelId);
  assert.equal(new Set(ids).size, subtypes.length);
});
