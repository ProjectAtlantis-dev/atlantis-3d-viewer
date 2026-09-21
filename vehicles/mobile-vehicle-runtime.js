import { trackVehicleTerrainFrame } from '../terrain-vehicle-coordinates.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { terrainSurfaceHeightAt } from '../terrain-agl.js';
import {
  createVehiclePersistenceRuntime,
  terrainBboxIntersectsCircle,
  vehicleLatLonToLocal,
  vehicleStateSnapshot,
} from '../terrain-vehicle.js';
import {
  aircraftInputFromKeys,
  aircraftKind,
  createAircraftState,
  setupAircraftModelParts,
  stepAircraftFlight,
  toggleAircraftEngine,
  updateAircraftVisuals,
} from './aircraft-physics.js';
import {
  boatCanOccupyTerrainHeight,
  createBoatWakeRuntime,
  sampleBoatBuoyancy,
  stepBoatDrive,
} from './boat-physics.js';
import { vehicleAssetStateEndpoint } from './vehicle-endpoint.js';

const LOCAL_UP = new THREE.Vector3(0, 0, 1);

function createMarker(id, color) {
  const marker = new THREE.Group();
  marker.name = `${id}-map-marker`;
  marker.userData.vehicleId = id;
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(330, 470, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false }),
  );
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(240, 14, 12),
    new THREE.MeshBasicMaterial({ color, depthTest: false }),
  );
  marker.add(halo, dot);
  return marker;
}

function applyModelRotation(model, definition) {
  const rotation = definition.modelRotationDeg;
  if (Array.isArray(rotation) && rotation.length === 3) {
    model.rotation.set(...rotation.map(THREE.MathUtils.degToRad));
  } else {
    model.rotation.x = Math.PI * 0.5;
  }
}

/** Renderer-neutral aircraft/boat behavior wrapped in the WebGL viewer contract. */
export function createMobileVehicleRuntime({
  id,
  definition,
  instance,
  camera,
  renderer,
  terrainRoot,
  controls,
  mouseNDC,
  raycaster,
  up,
  anchorLat,
  anchorLon,
  coordinates,
  bootLog = () => {},
  getTerrainMeshes = () => [],
  requestRender = () => {},
  gameId = 'default',
  now = () => performance.now(),
} = {}) {
  const vehicleType = definition.vehicleType;
  if (vehicleType !== 'aircraft' && vehicleType !== 'boat') {
    throw new TypeError(`mobile vehicle ${id} requires aircraft or boat type`);
  }
  const group = new THREE.Group();
  group.name = id;
  group.userData.vehicleId = id;
  terrainRoot.add(group);
  const markerLayer = new THREE.Group();
  markerLayer.name = `${id}-vehicle-markers`;
  markerLayer.visible = false;
  markerLayer.renderOrder = 1002;
  const marker = createMarker(id, vehicleType === 'boat' ? 0x28c7fa : 0xff2d55);
  markerLayer.add(marker);
  terrainRoot.add(markerLayer);

  const instanceLat = Number(instance.lat);
  const instanceLon = Number(instance.lon);
  const lat = Number.isFinite(instanceLat) ? instanceLat : anchorLat;
  const lon = Number.isFinite(instanceLon) ? instanceLon : anchorLon;
  const local = coordinates ? coordinates.toLocal(lat, lon) : vehicleLatLonToLocal(lat, lon, anchorLat, anchorLon);
  group.position.set(local.x, local.y, Number(instance.z) || 0);
  marker.position.set(local.x, local.y, group.position.z + 5);

  const state = vehicleType === 'aircraft'
    ? createAircraftState({ id, definition, instance, group, marker })
    : {
      id, definition, instance, group, marker, vehicleType: 'boat', meshes: [], loaded: false,
      controlActive: false, headingRad: THREE.MathUtils.degToRad(Number(instance.headingDeg) || 0),
      speed: 0, swaySpeed: 0, yawRate: 0, bodyLengthM: Number(definition.realLengthM) || 12,
      bodyWidthM: Math.max(2, (Number(definition.realLengthM) || 12) * 0.28), lastWakeAt: 0,
    };
  if (coordinates) state.headingRad = coordinates.toGridHeading(state.headingRad, lon);
  const syncTerrainFrame = trackVehicleTerrainFrame(coordinates, group, marker);
  let loadStarted = false;
  let cameraDistance = vehicleType === 'aircraft' ? 40 : 28;
  let cameraHeight = vehicleType === 'aircraft' ? 15 : 10;
  let cameraOrbitYaw = 0;
  let cameraOrbitPitch = Math.atan2(cameraHeight, cameraDistance);
  const wake = vehicleType === 'boat' ? createBoatWakeRuntime(terrainRoot) : null;
  const persistence = createVehiclePersistenceRuntime({
    endpoint: vehicleAssetStateEndpoint(instance.terrainAssetId ?? id, gameId),
    method: 'PATCH',
    timeoutMs: 1500,
    failureCooldownMs: 15000,
    createSnapshot: () => vehicleStateSnapshot({
      loaded: state.loaded,
      position: group.position,
      headingRad: state.headingRad,
      anchorLat,
      anchorLon,
      coordinates,
    }),
    createRequestBody: snapshot => ({
      lat: snapshot.lat,
      lon: snapshot.lon,
      headingDeg: snapshot.headingDeg,
      z: snapshot.z,
    }),
    bootLog,
  });

  function groundZ() {
    return terrainSurfaceHeightAt(getTerrainMeshes(), group.position.x, group.position.y);
  }

  function resolveAircraftGround() {
    if (vehicleType !== 'aircraft') return null;
    const sampledGround = groundZ();
    if (!Number.isFinite(sampledGround)) return null;
    state.lastKnownGroundZ = sampledGround;
    if (state.initialGroundSnapPending) {
      const minimumClearance = aircraftKind(state) === 'rotorcraft' ? 0.02 : 0.5;
      const floorZ = sampledGround
        + Math.max(minimumClearance, Number(definition.altOffsetM) || 0);
      group.position.z = Math.max(group.position.z, floorZ);
      state.initialGroundSnapPending = false;
    }
    return sampledGround;
  }

  function loadVehicleModel() {
    if (loadStarted) return;
    loadStarted = true;
    new GLTFLoader().load(definition.url, gltf => {
      const model = gltf.scene;
      applyModelRotation(model, definition);
      model.traverse(object => {
        if (!object.isMesh) return;
        object.castShadow = true;
        object.receiveShadow = true;
        state.meshes.push(object);
      });
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const authoredLength = Math.max(size.x, size.y, size.z);
      const scale = authoredLength > 0 ? Number(definition.realLengthM) / authoredLength : 1;
      model.position.z -= bounds.min.z;
      group.add(model);
      group.scale.setScalar(scale);
      const proxyRadiusM = THREE.MathUtils.clamp(Number(definition.realLengthM) * 0.08, 0.6, 4);
      const proxy = new THREE.Mesh(
        new THREE.SphereGeometry(proxyRadiusM / Math.max(scale, 1e-6), 12, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      proxy.userData.vehicleSelectionProxy = true;
      model.add(proxy);
      state.meshes.push(proxy);
      if (vehicleType === 'aircraft') setupAircraftModelParts(state, model, bootLog);
      state.loaded = true;
      if (vehicleType === 'aircraft') {
        if(!state.authoritativeFlight)resolveAircraftGround();
        updateAircraftVisuals(state, 0);
      } else {
        state.bodyLengthM = Number(definition.realLengthM) || 12;
        state.bodyWidthM = size.x * scale;
      }
      bootLog('vehicle.load.success', { id, vehicleType, url: definition.url, scale });
      requestRender();
    }, undefined, error => bootLog('vehicle.load.error', {
      id, vehicleType, message: error?.message ?? String(error),
    }, 'error'));
  }

  function updateControl({ dt, mapMode, keys = {}, forwardPressed, backPressed, leftPressed, rightPressed }) {
    if(state.authoritativeFlight)return {handled:false,moved:false};
    if (!state.controlActive || mapMode || !state.loaded) return { handled: state.controlActive, moved: false };
    const previousX = group.position.x;
    const previousY = group.position.y;
    const previousZ = group.position.z;
    if (vehicleType === 'aircraft') {
      const input = aircraftInputFromKeys(keys, aircraftKind(state));
      stepAircraftFlight(state, input, dt, resolveAircraftGround());
    } else {
      const previousHeading = state.headingRad;
      const step = stepBoatDrive(state, {
        drive: (forwardPressed ? 1 : 0) + (backPressed ? -1 : 0),
        steer: (leftPressed ? 1 : 0) + (rightPressed ? -1 : 0),
      }, dt, definition.boat);
      group.position.x += step.deltaX;
      group.position.y += step.deltaY;
      const terrainHeight = groundZ();
      if (!boatCanOccupyTerrainHeight(terrainHeight)) {
        group.position.x = previousX;
        group.position.y = previousY;
        step.heading = previousHeading;
        step.speed = 0;
        step.swaySpeed = 0;
        step.yawRate = 0;
      }
      Object.assign(state, { headingRad: step.heading, speed: step.speed, swaySpeed: step.swaySpeed, yawRate: step.yawRate });
    }
    const moved = Math.hypot(
      group.position.x - previousX,
      group.position.y - previousY,
      group.position.z - previousZ,
    ) > 0.0001;
    if (moved) persistence.throttledSave();
    return { handled: true, moved, movedAt: moved ? now() : null, vehicleId: id };
  }

  function updateBoatVisuals(dt) {
    const buoyancy = sampleBoatBuoyancy({
      x: group.position.x,
      y: group.position.y,
      heading: state.headingRad,
      lengthM: state.bodyLengthM,
      widthM: state.bodyWidthM,
      timeSeconds: performance.now() / 1000,
      config: definition.boat,
    });
    const response = 1 - Math.exp(-Math.max(0, dt) * (definition.boat?.heightSmoothing ?? 3.5));
    group.position.z += (buoyancy.height + (Number(definition.altOffsetM) || 0) - group.position.z) * response;
    const heading = new THREE.Quaternion().setFromAxisAngle(LOCAL_UP, state.headingRad);
    const tilt = new THREE.Quaternion().setFromUnitVectors(LOCAL_UP, buoyancy.normal);
    group.quaternion.copy(tilt).multiply(heading);
    wake.update(dt, [state]);
  }

  function updateFollowCamera() {
    if (!state.controlActive || !state.loaded) return;
    const physicalScale = vehicleType === 'aircraft'
      ? Math.max(0.025, Number(definition.realLengthM) / 17.47)
      : 1;
    const radius = Math.max(0.8, Math.hypot(cameraDistance, cameraHeight) * physicalScale);
    const horizontal = radius * Math.cos(cameraOrbitPitch);
    const offset = new THREE.Vector3(
      Math.sin(cameraOrbitYaw) * horizontal,
      -Math.cos(cameraOrbitYaw) * horizontal,
      radius * Math.sin(cameraOrbitPitch),
    ).applyAxisAngle(LOCAL_UP, state.headingRad).add(group.position);
    const look = group.position.clone().addScaledVector(LOCAL_UP, Math.max(0.15, Number(definition.realLengthM) * 0.1));
    terrainRoot.localToWorld(offset);
    terrainRoot.localToWorld(look);
    camera.position.copy(offset);
    camera.up.copy(up);
    camera.lookAt(look);
  }

  function frameUpdate({ dt, mapMode, active }) {
    if (state.loaded) {
      if (vehicleType === 'aircraft') {
        if(!state.authoritativeFlight)resolveAircraftGround();
        updateAircraftVisuals(state, dt);
      }
      else updateBoatVisuals(dt);
      marker.position.set(group.position.x, group.position.y, group.position.z + 5);
    }
    markerLayer.visible = mapMode;
    if (active) updateFollowCamera();
  }

  function setVehicleControlActive(active) {
    if(active&&state.authoritativeFlight)throw Error('This aircraft is controlled by server flight missions');
    if (active && (!state.loaded || controls.mapMode)) return false;
    state.controlActive = Boolean(active);
    if (state.controlActive) updateFollowCamera();
    return state.controlActive;
  }

  function tryEnterVehicleControlFromPointer(event) {
    if (controls.mapMode || !state.loaded) return false;
    const rect = renderer.domElement.getBoundingClientRect();
    mouseNDC.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouseNDC.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    return raycaster.intersectObjects(state.meshes, false).length > 0
      ? setVehicleControlActive(true)
      : false;
  }

  function toggleEngine() {
    return vehicleType === 'aircraft' ? toggleAircraftEngine(state) : false;
  }

  function cycleCameraMode() {
    const modes = vehicleType === 'aircraft'
      ? [[25, 10], [40, 15], [60, 22]]
      : [[18, 7], [28, 10], [42, 16]];
    const current = modes.findIndex(([distance]) => distance === cameraDistance);
    [cameraDistance, cameraHeight] = modes[(current + 1) % modes.length];
    cameraOrbitPitch = Math.atan2(cameraHeight, cameraDistance);
    return true;
  }

  function applyAuthoritativeState(snapshot){
    if(!(vehicleType==='aircraft'&&['server-vtol-v1','server-fixed-wing-v1'].includes(snapshot.authority))&&!(vehicleType==='boat'&&snapshot.authority==='server-boat-v1'))throw Error('Unsupported mobile authority');
    if(state.authoritativeFlight&&snapshot.revision<state.authoritativeFlight.revision)return;
    state.authoritativeFlight=snapshot;state.authoritativeReceivedAt=performance.now();
    state.controlActive=false;state.initialGroundSnapPending=false;
    state.headingRad=coordinates ? coordinates.toGridHeading(snapshot.headingRad, snapshot.lon) : snapshot.headingRad;state.forwardSpeedMs=snapshot.speedMps;state.speed=snapshot.speedMps;
    syncTerrainFrame();
    const local=coordinates ? coordinates.toLocal(snapshot.lat,snapshot.lon) : vehicleLatLonToLocal(snapshot.lat,snapshot.lon,anchorLat,anchorLon);
    group.position.set(local.x,local.y,snapshot.position.z);
    marker.position.set(local.x,local.y,snapshot.position.z+5);
    group.userData.entityId=snapshot.id;group.userData.vehicleId=snapshot.id;marker.userData.vehicleId=snapshot.id;
    if(state.loaded){if(vehicleType==='aircraft')updateAircraftVisuals(state,0);else updateBoatVisuals(0);}
    requestRender();
  }
  const runtime = {
    id,
    definition,
    instance,
    vehicleType,
    vehicleGroup: group,
    vehicleMarkerLayer: markerLayer,
    vehicleMarker: marker,
    vehicleMeshes: state.meshes,
    vehicleHeadlightSpots: [],
    vehicleGroundNormal: { x: 0, y: 0 },
    VEHICLE_MARKER_MAP_SCALE: 1,
    VEHICLE_CAMERA_ORBIT_SENS: 0.0025,
    VEHICLE_CAMERA_ORBIT_PITCH_MIN: -0.15,
    VEHICLE_CAMERA_ORBIT_PITCH_MAX: 1.35,
    applyAuthoritativeState,
    syncTerrainFrame,
    loadVehicleState: () => instance,
    loadVehicleModel,
    updateControl,
    frameUpdate,
    saveVehicleState: reason => persistence.save(reason),
    throttledVehicleSave: persistence.throttledSave,
    setVehicleControlActive,
    tryEnterVehicleControlFromPointer,
    toggleEngine,
    cycleCameraMode,
    requestVehicleTerrainResnap: () => {
      if (vehicleType === 'aircraft') state.initialGroundSnapPending = true;
    },
    vehicleNearTileBbox: bbox => terrainBboxIntersectsCircle(
      bbox,
      group.position.x,
      group.position.y,
      Math.max(100, Number(definition.realLengthM) * 3),
    ),
    dispose: () => {
      terrainRoot.remove(group);
      terrainRoot.remove(markerLayer);
      if (wake) terrainRoot.remove(wake.group);
    },
  };
  Object.defineProperties(runtime, {
    serverAuthoritative: {get:()=>!!state.authoritativeFlight},
    vehicleLoaded: { get: () => state.loaded },
    vehicleControlActive: { get: () => state.controlActive },
    vehicleHeadingRad: { get: () => state.headingRad, set: value => { state.headingRad = value; } },
    vehicleSpeed: { get: () => vehicleType === 'aircraft' ? state.forwardSpeedMs : state.speed },
    vehicleCameraOrbitYaw: { get: () => cameraOrbitYaw, set: value => { cameraOrbitYaw = value; } },
    vehicleCameraOrbitPitch: { get: () => cameraOrbitPitch, set: value => { cameraOrbitPitch = value; } },
    VEHICLE_CAMERA_FOLLOW_DISTANCE: { get: () => cameraDistance, set: value => { cameraDistance = value; } },
    VEHICLE_CAMERA_FOLLOW_HEIGHT: { get: () => cameraHeight, set: value => { cameraHeight = value; } },
    engineRunning: { get: () => state.engineRunning === true },
  });
  return runtime;
}
