import { stepVehicleDrive } from '../terrain-vehicle.js';
import { createTerrainVehicleRuntime } from '../terrain-vehicle-runtime.js';
import { createMobileVehicleRuntime } from './mobile-vehicle-runtime.js';
import { vehicleAssetStateEndpoint } from './vehicle-endpoint.js';

/**
 * Build the registry from the viewer asset contract. Model lookup, supported
 * vehicle filtering, instance construction, and per-ID persistence stay here
 * rather than leaking into the terrain application.
 */
export function createTerrainVehicleSystemFromAssets({
  startupAssetsResponse = {},
  fallbackInstance = {},
  runtimeOptions = {},
  runtimeFactories = {},
} = {}) {
  const legacyDefinition = startupAssetsResponse.vehicle_definition ?? {};
  const definitions = startupAssetsResponse.vehicle_definitions != null
    && typeof startupAssetsResponse.vehicle_definitions === 'object'
    ? startupAssetsResponse.vehicle_definitions
    : {};
  const legacyHeadlights = legacyDefinition.headlights != null
    && typeof legacyDefinition.headlights === 'object'
    ? legacyDefinition.headlights
    : null;
  const startupInstances = Array.isArray(startupAssetsResponse.vehicle_instances)
    ? startupAssetsResponse.vehicle_instances
    : [];
  const candidates = startupInstances.length > 0
    ? startupInstances
    : [{ id: 'amv-01', definitionId: 'patria-amv', ...fallbackInstance }];

  // Validate every association before constructing anything in the scene. A
  // missing model binding must not become a different drivable vehicle.
  const hasDefinitions = Object.keys(definitions).length > 0;
  const seenIds = new Set();
  const bindings = candidates.map(instance => {
    const vehicleId = String(instance?.id ?? '').trim();
    if (!vehicleId || seenIds.has(vehicleId)) throw new Error(`missing or duplicate vehicle instance id: ${vehicleId}`);
    seenIds.add(vehicleId);
    const definitionId = instance?.definitionId;
    if (hasDefinitions && !Object.hasOwn(definitions, definitionId)) {
      throw new Error(`vehicle ${vehicleId} references unknown definition: ${definitionId}`);
    }
    const definition = hasDefinitions ? definitions[definitionId] : legacyDefinition;
    if (definition == null || typeof definition !== 'object') throw new Error(`invalid definition for vehicle ${vehicleId}`);
    const kind = String(definition.vehicleType ?? definition.kind ?? (hasDefinitions ? '' : 'ground'));
    if (!['ground', 'aircraft', 'boat'].includes(kind)) {
      throw new Error(`vehicle ${vehicleId} has no driving adapter for type: ${kind}`);
    }
    return { instance, definition, kind, vehicleId };
  });
  const runtimes = bindings.flatMap(({ instance, definition, kind, vehicleId }) => {
    if (kind === 'aircraft' || kind === 'boat') {
      const factory = runtimeFactories[kind] ?? createMobileVehicleRuntime;
      return [factory({
        ...runtimeOptions,
        id: vehicleId,
        definition: { ...definition, vehicleType: kind },
        instance,
        startupAssetsResponse,
      })];
    }
    const groundFactory = runtimeFactories.ground ?? createTerrainVehicleRuntime;
    return [groundFactory({
      ...runtimeOptions,
      vehicleDefinition: definition,
      vehicleHeadlights: definition.headlights ?? legacyHeadlights,
      assetVehicleInstances: [instance],
      vehicleInstance: instance,
      vehicleId,
      startupAssetsResponse,
      vehicleStateEndpoint: vehicleAssetStateEndpoint(instance.terrainAssetId ?? vehicleId, runtimeOptions.gameId),
      vehiclePersistenceMethod: 'PATCH',
      createVehiclePersistenceBody: state => ({
        lat: state.lat,
        lon: state.lon,
        headingDeg: state.headingDeg,
        z: state.z,
        properties: {
          ...(state.terrainDepth != null ? { terrainDepth: state.terrainDepth } : {}),
          ...(state.terrainTileId ? { terrainTileId: state.terrainTileId } : {}),
        },
      }),
      vehicleSaveTimeoutMs: 1500,
      vehicleSaveFailureCooldownMs: 15000,
    })];
  });
  return createTerrainVehicleSystem({ runtimes });
}

/**
 * Owns the viewer's vehicle registry, selection, controls, and lifecycle.
 * Individual render runtimes remain independent entries; the terrain app only
 * talks to this system and never reaches into a particular vehicle instance.
 */
export function createTerrainVehicleSystem({ runtimes = [], runtime = null, now = () => performance.now() } = {}) {
  const entries = runtime == null ? runtimes : [runtime, ...runtimes];
  const registry = new Map();
  for (const entry of entries) {
    const id = String(entry?.id ?? '').trim();
    if (!id) throw new TypeError('every vehicle runtime requires an id');
    if (registry.has(id)) throw new Error(`duplicate vehicle runtime id: ${id}`);
    registry.set(id, entry);
  }
  let activeVehicleId = entries[0]?.id ?? null;
  let serverControls = null;

  function applyAuthoritativeSnapshot(snapshot) {
    for (const state of snapshot.controlledVehicles ?? []) {
      if(state.presentation==='infrastructure')continue; // Rendered once by the infrastructure presentation.
      const entry = registry.get(state.id) ?? registry.get(state.terrainAssetId);
      if (!entry) throw new Error(`server vehicle has no terrain instance: ${state.terrainAssetId}`);
      if (typeof entry.applyAuthoritativeState !== 'function') throw new Error(`vehicle ${entry.id} has no authoritative presentation adapter`);
      if (entry.instance?.definitionId && entry.instance.definitionId !== state.definitionId) throw new Error('server/viewer vehicle model mismatch');
      if (entry.id !== state.id) {
        const oldId = entry.id;
        registry.delete(oldId);
        entry.id = state.id;
        registry.set(state.id, entry);
        if (activeVehicleId === oldId) activeVehicleId = state.id;
      }
      entry.applyAuthoritativeState(state);
      entry.serverMissionActive=!!state.mission&&!['completed','cancelled','failed'].includes(state.mission.status);
      if(entry.serverMissionActive&&entry.vehicleControlActive)entry.setVehicleControlActive(false,'server-mission');
    }
  }

  const activeRuntime = () => activeVehicleId == null ? null : registry.get(activeVehicleId) ?? null;
  const firstRuntime = () => registry.values().next().value ?? null;

  function selectVehicle(id, { activate = false, reason = 'selection' } = {}) {
    const next = registry.get(String(id));
    if (next == null) return false;
    const previous = activeRuntime();
    if (previous != null && previous !== next && previous.vehicleControlActive) {
      previous.setVehicleControlActive(false, `${reason}-switch`);
    }
    activeVehicleId = next.id;
    return activate ? setVehicleControlActive(true, reason) : true;
  }

  function init() {
    for (const entry of registry.values()) {
      entry.loadVehicleState();
      entry.loadVehicleModel();
    }
  }

  function updateMovement({
    dt,
    mapMode,
    forwardPressed,
    backPressed,
    leftPressed,
    rightPressed,
    keys = {},
  }) {
    const entry = activeRuntime();
    if (entry == null || !entry.vehicleControlActive || mapMode) return { handled: false, moved: false };
    if (!entry.vehicleLoaded) {
      entry.setVehicleControlActive(false, 'vehicle-unloaded');
      return { handled: true, moved: false };
    }
    if (entry.serverAuthoritative) {
      return serverControls?.input(entry.id, { forwardPressed, backPressed, leftPressed, rightPressed, keys })
        ?? { handled: true, moved: false, reason: 'no-control-capability' };
    }
    if (typeof entry.updateControl === 'function') {
      return entry.updateControl({
        dt, mapMode, forwardPressed, backPressed, leftPressed, rightPressed, keys,
      });
    }

    const steer = (leftPressed ? 1 : 0) + (rightPressed ? -1 : 0);
    const drive = (forwardPressed ? 1 : 0) + (backPressed ? -1 : 0);
    const driveStep = stepVehicleDrive({
      dt,
      heading: entry.vehicleHeadingRad,
      speed: entry.vehicleSpeed,
      steer,
      drive,
      groundNormalX: entry.vehicleGroundNormal.x,
      groundNormalY: entry.vehicleGroundNormal.y,
      acceleration: entry.VEHICLE_ACCEL,
      brake: entry.VEHICLE_BRAKE,
      steerSpeed: entry.VEHICLE_STEER_SPEED,
      maxSpeed: entry.VEHICLE_DRIVE_SPEED,
    });
    entry.vehicleHeadingRad = driveStep.heading;
    entry.vehicleSpeed = driveStep.speed;
    const moved = entry.vehicleSpeed !== 0 || steer !== 0;
    if (moved) {
      entry.vehicleGroup.position.x += driveStep.deltaX;
      entry.vehicleGroup.position.y += driveStep.deltaY;
      entry.vehicleMarker.position.x = entry.vehicleGroup.position.x;
      entry.vehicleMarker.position.y = entry.vehicleGroup.position.y;
      entry.vehicleSnapPending = true;
      entry.throttledVehicleSave();
    }
    return { handled: true, moved, movedAt: moved ? now() : null, vehicleId: entry.id };
  }

  function frameUpdate({ dt, mapMode = false }) {
    for (const entry of registry.values()) {
      entry.syncTerrainFrame?.();
      if(entry.serverAuthoritative && (!entry.vehicleControlActive || mapMode)) serverControls?.release(entry.id)?.catch(error=>console.error('Vehicle release failed',error));
      if (typeof entry.frameUpdate === 'function') {
        entry.frameUpdate({ dt, mapMode, active: entry === activeRuntime() });
        continue;
      }
      entry.snapVehicleToTerrain();
      entry.updateVehicleSuspension(dt);
      entry.syncVehicleSunLight();
      entry.syncVehicleShadowReceivers();
      entry.updateVehicleShadowSystem();
      entry.updateVehicleAnimation?.(dt);
      entry.vehicleMarkerLayer.visible = mapMode;
    }
    const active = activeRuntime();
    if (active == null) return;
    active.updateDieselVolume?.();
    if (active.vehicleControlActive && !mapMode) active.updateVehicleFollowCamera?.();
  }

  function tryEnterVehicleControlFromPointer(event) {
    for (const entry of registry.values()) {
      if (!entry.tryEnterVehicleControlFromPointer(event)) continue;
      for (const other of registry.values()) {
        if (other !== entry && other.vehicleControlActive) {
          other.setVehicleControlActive(false, 'pointer-switch');
        }
      }
      activeVehicleId = entry.id;
      return true;
    }
    return false;
  }

  function vehicleIdFromMapPointer(event, mapCamera, viewport = {}) {
    if (mapCamera == null) return null;
    const left = Number.isFinite(viewport.left) ? viewport.left : 0;
    const top = Number.isFinite(viewport.top) ? viewport.top : 0;
    const width = Number.isFinite(viewport.width) ? viewport.width : globalThis.innerWidth;
    const height = Number.isFinite(viewport.height) ? viewport.height : globalThis.innerHeight;
    const hitRadiusPx = Number.isFinite(viewport.hitRadiusPx) ? viewport.hitRadiusPx : 56;
    if (!(width > 0) || !(height > 0)) return null;

    mapCamera.updateMatrixWorld?.(true);
    let nearest = null;
    for (const entry of registry.values()) {
      const marker = entry.vehicleMarker;
      if (!entry.vehicleLoaded || marker == null || marker.position?.clone == null) continue;
      marker.updateWorldMatrix?.(true, false);
      const projected = marker.getWorldPosition(marker.position.clone()).project(mapCamera);
      if (projected.z < -1 || projected.z > 1) continue;
      const screenX = left + (projected.x + 1) * width * 0.5;
      const screenY = top + (1 - projected.y) * height * 0.5;
      const distancePx = Math.hypot(event.clientX - screenX, event.clientY - screenY);
      if (distancePx <= hitRadiusPx && (nearest == null || distancePx < nearest.distancePx)) {
        nearest = { id: entry.id, distancePx };
      }
    }
    return nearest?.id ?? null;
  }

  function enterVehicleFromMapPointer(event, mapCamera, {
    exitMapMode,
    viewport,
  } = {}) {
    const id = vehicleIdFromMapPointer(event, mapCamera, viewport);
    if (id == null || !selectVehicle(id, { reason: 'map-marker' })) return false;
    exitMapMode?.();
    return setVehicleControlActive(true, 'map-marker');
  }

  function setVehicleControlActive(active, reason = 'manual', options = {}) {
    const entry = activeRuntime() ?? firstRuntime();
    if (entry == null) return false;
    if(active&&entry.serverMissionActive)return false;
    activeVehicleId = entry.id;
    return entry.setVehicleControlActive(active, reason, options);
  }

  function saveVehicleState(reason, options) {
    return activeRuntime()?.saveVehicleState(reason, options) ?? false;
  }

  function loadVehicleState() {
    return [...registry.values()].map(entry => entry.loadVehicleState());
  }

  function toggleHeadlights() {
    const lights = activeRuntime()?.vehicleHeadlightSpots ?? [];
    for (const light of lights) light.visible = !light.visible;
    return lights.length > 0;
  }

  function toggleEngine() {
    return activeRuntime()?.toggleEngine?.() ?? false;
  }

  function cycleCameraMode() {
    return activeRuntime()?.cycleCameraMode?.() ?? false;
  }

  function orbitCamera(movementX, movementY) {
    const entry = activeRuntime();
    if (entry == null || !entry.vehicleControlActive) return false;
    entry.vehicleCameraOrbitYaw -= movementX * entry.VEHICLE_CAMERA_ORBIT_SENS;
    entry.vehicleCameraOrbitPitch = Math.max(
      entry.VEHICLE_CAMERA_ORBIT_PITCH_MIN,
      Math.min(
        entry.VEHICLE_CAMERA_ORBIT_PITCH_MAX,
        entry.vehicleCameraOrbitPitch + movementY * entry.VEHICLE_CAMERA_ORBIT_SENS,
      ),
    );
    return true;
  }

  function zoomCamera(zoomIn) {
    const entry = activeRuntime();
    if (entry == null || !entry.vehicleControlActive) return false;
    const scale = zoomIn ? 0.9 : 1.1;
    entry.VEHICLE_CAMERA_FOLLOW_DISTANCE = Math.max(
      8,
      Math.min(200, entry.VEHICLE_CAMERA_FOLLOW_DISTANCE * scale),
    );
    entry.VEHICLE_CAMERA_FOLLOW_HEIGHT = Math.max(
      2,
      Math.min(80, entry.VEHICLE_CAMERA_FOLLOW_HEIGHT * scale),
    );
    return true;
  }

  function updateMarkerScale(scale) {
    for (const entry of registry.values()) entry.vehicleMarker.scale.setScalar(scale * entry.VEHICLE_MARKER_MAP_SCALE);
  }

  function requestVehicleTerrainResnap() {
    for (const entry of registry.values()) entry.requestVehicleTerrainResnap();
  }

  function vehicleNearTileBbox(bbox) {
    for (const entry of registry.values()) {
      if (entry.vehicleNearTileBbox(bbox)) return true;
    }
    return false;
  }

  function snapshotRegistry() {
    return [...registry.values()].map(entry => ({
      id: entry.id,
      bankAssetId: entry.instance?.bankAssetId ?? null,
      ownerUsername: entry.instance?.ownerUsername ?? null,
      terrainAssetId: entry.instance?.terrainAssetId ?? entry.id,
      loaded: entry.vehicleLoaded,
      selected: entry.id === activeVehicleId,
      controlActive: entry.vehicleControlActive,
      position: {
        x: entry.vehicleGroup.position.x,
        y: entry.vehicleGroup.position.y,
        z: entry.vehicleGroup.position.z,
      },
      headingRad: entry.vehicleHeadingRad,
      speed: entry.vehicleSpeed,
      vehicleType: entry.vehicleType ?? 'ground',
      definitionId: entry.instance?.definitionId ?? null,
      engineRunning: entry.engineRunning ?? null,
    }));
  }

  const system = {
    name: 'vehicles',
    registry,
    init,
    selectVehicle,
    activeRuntime,
    updateMovement,
    frameUpdate,
    tryEnterVehicleControlFromPointer,
    vehicleIdFromMapPointer,
    enterVehicleFromMapPointer,
    setVehicleControlActive,
    saveVehicleState,
    loadVehicleState,
    toggleHeadlights,
    toggleEngine,
    cycleCameraMode,
    orbitCamera,
    zoomCamera,
    updateMarkerScale,
    requestVehicleTerrainResnap,
    vehicleNearTileBbox,
    snapshotRegistry,
    applyAuthoritativeSnapshot,
    setServerControls: client => { serverControls?.dispose?.(); serverControls = client; },
    async prepareMission(id) {
      const entry=registry.get(id);
      if(!entry?.serverAuthoritative)throw new Error('Vehicle is not attached to server control');
      entry.setVehicleControlActive(false,'mission-dispatch');
      await serverControls?.release(id);
    },
    dispose: () => {
      serverControls?.dispose?.();
      for (const entry of registry.values()) entry.dispose?.();
      registry.clear();
      activeVehicleId = null;
    },
  };

  Object.defineProperties(system, {
    activeVehicleId: { get: () => activeVehicleId },
    vehicleControlActive: { get: () => activeRuntime()?.vehicleControlActive === true },
    vehicleLoaded: { get: () => activeRuntime()?.vehicleLoaded === true },
    vehicleMarker: { get: () => activeRuntime()?.vehicleMarker ?? firstRuntime()?.vehicleMarker ?? null },
    vehicleMarkerLayer: { get: () => activeRuntime()?.vehicleMarkerLayer ?? firstRuntime()?.vehicleMarkerLayer ?? null },
    vehicleHeadlightSpots: { get: () => activeRuntime()?.vehicleHeadlightSpots ?? [] },
    VEHICLE_MARKER_MAP_SCALE: { get: () => activeRuntime()?.VEHICLE_MARKER_MAP_SCALE ?? 1 },
    vehicleHeadingRad: {
      get: () => activeRuntime()?.vehicleHeadingRad ?? 0,
      set: value => { const entry = activeRuntime(); if (entry != null) entry.vehicleHeadingRad = value; },
    },
    vehicleSpeed: {
      get: () => activeRuntime()?.vehicleSpeed ?? 0,
      set: value => { const entry = activeRuntime(); if (entry != null) entry.vehicleSpeed = value; },
    },
    vehicleCameraOrbitYaw: {
      get: () => activeRuntime()?.vehicleCameraOrbitYaw ?? 0,
      set: value => { const entry = activeRuntime(); if (entry != null) entry.vehicleCameraOrbitYaw = value; },
    },
    vehicleCameraOrbitPitch: {
      get: () => activeRuntime()?.vehicleCameraOrbitPitch ?? 0,
      set: value => { const entry = activeRuntime(); if (entry != null) entry.vehicleCameraOrbitPitch = value; },
    },
    VEHICLE_CAMERA_ORBIT_SENS: { get: () => activeRuntime()?.VEHICLE_CAMERA_ORBIT_SENS ?? 0 },
    VEHICLE_CAMERA_ORBIT_PITCH_MIN: { get: () => activeRuntime()?.VEHICLE_CAMERA_ORBIT_PITCH_MIN ?? -1.4 },
    VEHICLE_CAMERA_ORBIT_PITCH_MAX: { get: () => activeRuntime()?.VEHICLE_CAMERA_ORBIT_PITCH_MAX ?? 1.2 },
    VEHICLE_CAMERA_FOLLOW_DISTANCE: {
      get: () => activeRuntime()?.VEHICLE_CAMERA_FOLLOW_DISTANCE ?? 25,
      set: value => { const entry = activeRuntime(); if (entry != null) entry.VEHICLE_CAMERA_FOLLOW_DISTANCE = value; },
    },
    VEHICLE_CAMERA_FOLLOW_HEIGHT: {
      get: () => activeRuntime()?.VEHICLE_CAMERA_FOLLOW_HEIGHT ?? 8,
      set: value => { const entry = activeRuntime(); if (entry != null) entry.VEHICLE_CAMERA_FOLLOW_HEIGHT = value; },
    },
  });
  return system;
}
