const DEFAULT_CONFIG = {
  enabled: true,
  fixedStepHz: 30,
  authority: {
    mode: 'local',
    gameId: 'default',
    snapshotUrl: '/api/simulation/default/snapshot',
    pollHz: 10,
  },
  defendedPoint: [0, 0, 0],
  hud: { enabled: true, title: 'LAYERED DEFENSE' },
  build: {
    enabled: true,
    startingCredits: 1800,
    sensorCost: 100,
    layerCosts: {
      'upper-tier': 520,
      'middle-tier': 340,
      'point-defense': 190,
      'directed-energy': 430,
    },
    layerBuildSeconds: {
      'upper-tier': 30,
      'middle-tier': 22,
      'point-defense': 14,
      'directed-energy': 26,
    },
    maxBuiltSites: 12,
  },
  targetCatalog: {
    shahed: {
      kind: 'drone',
      label: 'OWA drone',
      modelUrl: '/models/shahed_136.glb',
      realLengthM: 3.5,
      modelForward: [0, 1, 0],
      flightAnimations: ['propeller_spin', 'cruise_wobble'],
      propellerNode: 'propeller',
    },
    ballistic: {
      kind: 'ballistic',
      label: 'ballistic test target',
      realLengthM: 8,
    },
  },
  sites: [
    {
      id: 'nuuk-defense',
      label: 'Nuuk defense battery',
      position: [900, -450, 12],
      sensor: {
        rangeM: 32000,
        minAltitudeM: 15,
        trackBuildSeconds: 0.35,
        antennaHeightM: 24,
      },
      layers: [
        {
          id: 'upper-tier',
          label: 'Upper-tier interceptor',
          kind: 'interceptor',
          priority: 10,
          launcherOffset: [-90, 40, 4],
          targetTypes: ['ballistic'],
          minRangeM: 4500,
          maxRangeM: 30000,
          minAltitudeM: 2200,
          maxAltitudeM: 18000,
          interceptorSpeedMps: 1700,
          fuseRadiusM: 130,
          reloadSeconds: 4.5,
          reactionSeconds: 1.2,
          maxConcurrent: 2,
          inventory: 8,
          maxShotsPerTarget: 1,
          effectiveness: 0.84,
          color: '#73b7ff',
        },
        {
          id: 'middle-tier',
          label: 'Middle-tier interceptor',
          kind: 'interceptor',
          priority: 20,
          launcherOffset: [-30, 40, 3],
          targetTypes: ['ballistic', 'cruise', 'drone'],
          minRangeM: 1800,
          maxRangeM: 15000,
          minAltitudeM: 180,
          maxAltitudeM: 9000,
          interceptorSpeedMps: 820,
          fuseRadiusM: 75,
          reloadSeconds: 2.4,
          reactionSeconds: 0.8,
          maxConcurrent: 3,
          inventory: 16,
          maxShotsPerTarget: 1,
          effectiveness: 0.78,
          color: '#ffcc66',
        },
        {
          id: 'point-defense',
          label: 'Point-defense interceptor',
          kind: 'interceptor',
          priority: 30,
          launcherOffset: [35, 40, 2],
          targetTypes: ['cruise', 'drone'],
          minRangeM: 300,
          maxRangeM: 6500,
          minAltitudeM: 20,
          maxAltitudeM: 3200,
          interceptorSpeedMps: 430,
          fuseRadiusM: 45,
          reloadSeconds: 0.9,
          reactionSeconds: 0.35,
          maxConcurrent: 4,
          inventory: 32,
          maxShotsPerTarget: 2,
          effectiveness: 0.72,
          color: '#82e087',
        },
        {
          id: 'directed-energy',
          label: 'Directed-energy point defense',
          kind: 'laser',
          priority: 40,
          launcherOffset: [90, 40, 5],
          targetTypes: ['drone'],
          minRangeM: 80,
          maxRangeM: 2800,
          minAltitudeM: 10,
          maxAltitudeM: 1800,
          dwellSeconds: 1.4,
          reloadSeconds: 0.4,
          reactionSeconds: 0.2,
          maxConcurrent: 1,
          maxShotsPerTarget: 1,
          effectiveness: 1,
          color: '#ff405f',
        },
      ],
    },
  ],
  scenario: {
    loop: true,
    restartDelaySeconds: 8,
    spawns: [
      {
        atSeconds: 0,
        catalogId: 'shahed',
        start: [-9000, 5200, 750],
        destination: [0, 0, 35],
        speedMps: 76,
        weaveM: 90,
        weaveCycles: 3,
      },
      {
        atSeconds: 4,
        catalogId: 'shahed',
        start: [-7600, -6200, 1050],
        destination: [0, 0, 35],
        speedMps: 70,
        weaveM: 140,
        weaveCycles: 4,
      },
      {
        atSeconds: 8,
        catalogId: 'ballistic',
        start: [-22000, 11000, 4200],
        destination: [0, 0, 0],
        durationSeconds: 24,
        apexM: 8500,
      },
      {
        atSeconds: 13,
        catalogId: 'shahed',
        start: [8200, 6900, 520],
        destination: [0, 0, 35],
        speedMps: 82,
        weaveM: 60,
        weaveCycles: 2,
      },
    ],
  },
};

export const DEFAULT_LAYERED_DEFENSE_CONFIG = Object.freeze(DEFAULT_CONFIG);

function finite(value, fallback, minimum = -Infinity, maximum = Infinity) {
  const parsed = Number(value);
  return Number.isFinite(parsed)
    ? Math.max(minimum, Math.min(maximum, parsed))
    : fallback;
}

function vector3(value, fallback) {
  if (!Array.isArray(value) || value.length < 3) return [...fallback];
  const parsed = value.slice(0, 3).map(Number);
  return parsed.every(Number.isFinite) ? parsed : [...fallback];
}

function stringList(value, fallback) {
  return Array.isArray(value)
    ? value.filter(item => typeof item === 'string' && item.trim() !== '')
    : [...fallback];
}

function normalizeLayer(layer, fallback, index) {
  const source = layer != null && typeof layer === 'object' ? layer : {};
  return {
    ...fallback,
    ...source,
    id: String(source.id ?? fallback.id ?? `layer-${index}`),
    kind: source.kind === 'laser' ? 'laser' : 'interceptor',
    priority: finite(source.priority, fallback.priority ?? index * 10, 0),
    launcherOffset: vector3(source.launcherOffset, fallback.launcherOffset ?? [0, 0, 0]),
    targetTypes: stringList(source.targetTypes, fallback.targetTypes ?? []),
    minRangeM: finite(source.minRangeM, fallback.minRangeM ?? 0, 0),
    maxRangeM: finite(source.maxRangeM, fallback.maxRangeM ?? 1000, 1),
    minAltitudeM: finite(source.minAltitudeM, fallback.minAltitudeM ?? 0, 0),
    maxAltitudeM: finite(source.maxAltitudeM, fallback.maxAltitudeM ?? 20000, 1),
    reloadSeconds: finite(source.reloadSeconds, fallback.reloadSeconds ?? 1, 0.01),
    reactionSeconds: finite(source.reactionSeconds, fallback.reactionSeconds ?? 0.5, 0),
    maxConcurrent: Math.floor(finite(source.maxConcurrent, fallback.maxConcurrent ?? 1, 1, 64)),
    inventory: source.kind === 'laser'
      ? Infinity
      : Math.floor(finite(source.inventory, fallback.inventory ?? 1, 0)),
    maxShotsPerTarget: Math.floor(finite(
      source.maxShotsPerTarget,
      fallback.maxShotsPerTarget ?? 1,
      1,
      10,
    )),
    effectiveness: finite(source.effectiveness, fallback.effectiveness ?? 1, 0, 1),
    interceptorSpeedMps: finite(
      source.interceptorSpeedMps,
      fallback.interceptorSpeedMps ?? 400,
      1,
    ),
    fuseRadiusM: finite(source.fuseRadiusM, fallback.fuseRadiusM ?? 40, 1),
    dwellSeconds: finite(source.dwellSeconds, fallback.dwellSeconds ?? 1, 0.05),
  };
}

export function normalizeLayeredDefenseConfig(value = {}) {
  const source = value != null && typeof value === 'object' ? value : {};
  const sites = Array.isArray(source.sites) && source.sites.length > 0
    ? source.sites
    : DEFAULT_CONFIG.sites;
  return {
    ...DEFAULT_CONFIG,
    ...source,
    enabled: source.enabled !== false,
    fixedStepHz: finite(source.fixedStepHz, DEFAULT_CONFIG.fixedStepHz, 10, 120),
    authority: {
      ...DEFAULT_CONFIG.authority,
      ...(source.authority ?? {}),
      mode: source.authority?.mode === 'remote' ? 'remote' : 'local',
      gameId: String(source.authority?.gameId ?? DEFAULT_CONFIG.authority.gameId),
      snapshotUrl: String(source.authority?.snapshotUrl ?? DEFAULT_CONFIG.authority.snapshotUrl),
      pollHz: finite(source.authority?.pollHz, DEFAULT_CONFIG.authority.pollHz, 1, 30),
    },
    defendedPoint: vector3(source.defendedPoint, DEFAULT_CONFIG.defendedPoint),
    hud: { ...DEFAULT_CONFIG.hud, ...(source.hud ?? {}) },
    build: {
      ...DEFAULT_CONFIG.build,
      ...(source.build ?? {}),
      layerCosts: { ...DEFAULT_CONFIG.build.layerCosts, ...(source.build?.layerCosts ?? {}) },
      layerBuildSeconds: {
        ...DEFAULT_CONFIG.build.layerBuildSeconds,
        ...(source.build?.layerBuildSeconds ?? {}),
      },
    },
    targetCatalog: {
      ...DEFAULT_CONFIG.targetCatalog,
      ...(source.targetCatalog ?? {}),
    },
    sites: sites.map((site, siteIndex) => {
      const fallback = DEFAULT_CONFIG.sites[Math.min(siteIndex, DEFAULT_CONFIG.sites.length - 1)];
      const layers = Array.isArray(site?.layers) && site.layers.length > 0
        ? site.layers
        : fallback.layers;
      return {
        ...fallback,
        ...site,
        id: String(site?.id ?? fallback.id ?? `site-${siteIndex}`),
        position: vector3(site?.position, fallback.position),
        sensor: {
          ...fallback.sensor,
          ...(site?.sensor ?? {}),
          rangeM: finite(site?.sensor?.rangeM, fallback.sensor.rangeM, 1),
          minAltitudeM: finite(site?.sensor?.minAltitudeM, fallback.sensor.minAltitudeM, 0),
          trackBuildSeconds: finite(
            site?.sensor?.trackBuildSeconds,
            fallback.sensor.trackBuildSeconds,
            0.01,
          ),
          antennaHeightM: finite(
            site?.sensor?.antennaHeightM,
            fallback.sensor.antennaHeightM ?? 20,
            0,
          ),
        },
        layers: layers.map((layer, index) => normalizeLayer(
          layer,
          fallback.layers[Math.min(index, fallback.layers.length - 1)] ?? {},
          index,
        )),
      };
    }),
    scenario: {
      ...DEFAULT_CONFIG.scenario,
      ...(source.scenario ?? {}),
      spawns: Array.isArray(source.scenario?.spawns)
        ? source.scenario.spawns.map(spawn => ({ ...spawn }))
        : DEFAULT_CONFIG.scenario.spawns.map(spawn => ({ ...spawn })),
    },
  };
}
