import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTerrainVehicleSystem,
  createTerrainVehicleSystemFromAssets,
} from '../vehicles/terrain-vehicle-system.js';
import { vehicleAssetStateEndpoint } from '../vehicles/vehicle-endpoint.js';

function mockRuntime(id = 'vehicle-1') {
  const calls = [];
  const runtime = {
    id,
    calls,
    vehicleControlActive: true,
    vehicleLoaded: true,
    vehicleHeadingRad: 0,
    vehicleSpeed: 0,
    vehicleGroundNormal: { x: 0, y: 0 },
    vehicleGroup: { position: { x: 0, y: 0 } },
    vehicleMarker: { position: { x: 0, y: 0 } },
    vehicleMarkerLayer: { visible: false },
    vehicleHeadlightSpots: [],
    vehicleCameraOrbitYaw: 0,
    vehicleCameraOrbitPitch: 0,
    VEHICLE_CAMERA_ORBIT_SENS: 0.01,
    VEHICLE_CAMERA_ORBIT_PITCH_MIN: -0.5,
    VEHICLE_CAMERA_ORBIT_PITCH_MAX: 0.5,
    VEHICLE_CAMERA_FOLLOW_DISTANCE: 25,
    VEHICLE_CAMERA_FOLLOW_HEIGHT: 8,
    VEHICLE_ACCEL: 10,
    VEHICLE_BRAKE: 5,
    VEHICLE_STEER_SPEED: 1,
    VEHICLE_DRIVE_SPEED: 20,
    loadVehicleState: () => calls.push('load-state'),
    loadVehicleModel: () => calls.push('load-model'),
    setVehicleControlActive: value => {
      runtime.vehicleControlActive = Boolean(value);
      calls.push(['control', value]);
      return runtime.vehicleControlActive;
    },
    throttledVehicleSave: () => calls.push('save'),
    snapVehicleToTerrain: () => calls.push('snap'),
    updateDieselVolume: () => calls.push('audio'),
    updateVehicleSuspension: () => calls.push('suspension'),
    updateVehicleFollowCamera: () => calls.push('camera'),
    syncVehicleSunLight: () => calls.push('sun'),
    syncVehicleShadowReceivers: () => calls.push('receivers'),
    updateVehicleShadowSystem: () => calls.push('shadows'),
  };
  return runtime;
}

function markerAtNdc(x, y, z = 0) {
  const projected = {
    x, y, z,
    project: () => projected,
  };
  return {
    position: { clone: () => projected },
    getWorldPosition: target => target,
    updateWorldMatrix: () => {},
  };
}

test('vehicle system owns movement and per-frame vehicle lifecycle', () => {
  const runtime = mockRuntime();
  const system = createTerrainVehicleSystem({ runtime, now: () => 42 });
  system.init();
  const movement = system.updateMovement({
    dt: 1,
    mapMode: false,
    forwardPressed: true,
    backPressed: false,
    leftPressed: false,
    rightPressed: false,
  });
  assert.equal(movement.handled, true);
  assert.equal(movement.moved, true);
  assert.equal(movement.movedAt, 42);
  assert.equal(runtime.vehicleSpeed, 10);
  assert.equal(runtime.vehicleGroup.position.y, 10);
  assert.equal(runtime.vehicleSnapPending, true);
  system.frameUpdate({ dt: 1 / 60, mapMode: false });
  assert.deepEqual(runtime.calls.slice(0, 2), ['load-state', 'load-model']);
  assert.ok(runtime.calls.includes('camera'));
  assert.equal(runtime.vehicleMarkerLayer.visible, false);
});

test('mobile vehicle frame hooks do not require ground-only diesel or follow-camera methods', () => {
  const calls = [];
  const mobile = {
    id: 'rq180-01',
    vehicleLoaded: true,
    vehicleControlActive: true,
    frameUpdate: context => calls.push(context),
  };
  const system = createTerrainVehicleSystem({ runtime: mobile });

  assert.doesNotThrow(() => system.frameUpdate({ dt: 1 / 60, mapMode: false }));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].active, true);
});

test('vehicle registry isolates movement and switches control between entries', () => {
  const first = mockRuntime('amv-01');
  const second = mockRuntime('amv-02');
  second.vehicleControlActive = false;
  const system = createTerrainVehicleSystem({ runtimes: [first, second], now: () => 99 });

  assert.equal(system.registry.size, 2);
  assert.equal(system.activeVehicleId, 'amv-01');
  const firstMove = system.updateMovement({
    dt: 1, mapMode: false, forwardPressed: true, backPressed: false,
    leftPressed: false, rightPressed: false,
  });
  assert.equal(firstMove.vehicleId, 'amv-01');
  assert.equal(first.vehicleGroup.position.y, 10);
  assert.equal(second.vehicleGroup.position.y, 0);

  assert.equal(system.selectVehicle('amv-02', { activate: true }), true);
  assert.equal(system.activeVehicleId, 'amv-02');
  assert.equal(first.vehicleControlActive, false);
  const secondMove = system.updateMovement({
    dt: 1, mapMode: false, forwardPressed: true, backPressed: false,
    leftPressed: false, rightPressed: false,
  });
  assert.equal(secondMove.vehicleId, 'amv-02');
  assert.equal(first.vehicleGroup.position.y, 10);
  assert.equal(second.vehicleGroup.position.y, 10);

  assert.equal(system.orbitCamera(10, 100), true);
  assert.equal(second.vehicleCameraOrbitYaw, -0.1);
  assert.equal(second.vehicleCameraOrbitPitch, 0.5);
  assert.equal(system.zoomCamera(true), true);
  assert.equal(second.VEHICLE_CAMERA_FOLLOW_DISTANCE, 22.5);
  assert.equal(second.VEHICLE_CAMERA_FOLLOW_HEIGHT, 7.2);
});

test('map marker click selects and enters the nearest independent vehicle', () => {
  const first = mockRuntime('amv-01');
  const second = mockRuntime('amv-02');
  first.vehicleMarker = markerAtNdc(-0.5, 0);
  second.vehicleMarker = markerAtNdc(0.5, 0);
  first.vehicleControlActive = false;
  second.vehicleControlActive = false;
  const system = createTerrainVehicleSystem({ runtimes: [first, second] });
  let mapExited = false;

  const entered = system.enterVehicleFromMapPointer(
    { clientX: 752, clientY: 400 },
    { updateMatrixWorld: () => {} },
    {
      exitMapMode: () => { mapExited = true; },
      viewport: { left: 0, top: 0, width: 1000, height: 800 },
    },
  );

  assert.equal(entered, true);
  assert.equal(mapExited, true);
  assert.equal(system.activeVehicleId, 'amv-02');
  assert.equal(first.vehicleControlActive, false);
  assert.equal(second.vehicleControlActive, true);
});

test('asset registry dispatches every vehicle instance through its type adapter', () => {
  const created = [];
  const factory = vehicleType => options => {
    created.push({ id: options.id ?? options.vehicleId, vehicleType });
    return { id: options.id ?? options.vehicleId };
  };
  const system = createTerrainVehicleSystemFromAssets({
    startupAssetsResponse: {
      vehicle_definition: { vehicleType: 'ground' },
      vehicle_definitions: {
        patria: { vehicleType: 'ground' },
        hrim: { vehicleType: 'ground' },
        osprey: { vehicleType: 'aircraft' },
        rq180: { vehicleType: 'aircraft' },
        hornet: { vehicleType: 'aircraft' },
        patrol: { vehicleType: 'boat' },
      },
      vehicle_instances: [
        ['amv-01', 'patria'], ['hrim-01', 'hrim'], ['osprey-01', 'osprey'],
        ['rq180-01', 'rq180'], ['black-hornet-01', 'hornet'], ['patrol-boat-01', 'patrol'],
      ].map(([id, definitionId]) => ({ id, definitionId })),
    },
    runtimeFactories: {
      ground: factory('ground'),
      aircraft: factory('aircraft'),
      boat: factory('boat'),
    },
  });
  assert.equal(system.registry.size, 6);
  assert.deepEqual(created.map(entry => entry.vehicleType), [
    'ground', 'ground', 'aircraft', 'aircraft', 'aircraft', 'boat',
  ]);
});

test('per-vehicle persistence targets the configured authoritative game', () => {
  assert.equal(
    vehicleAssetStateEndpoint('boat/01', 'campaign north'),
    '/api/asset/boat%2F01?gameId=campaign%20north',
  );
});

test('unknown definition never silently becomes the legacy AMV', () => {
  let created = 0;
  assert.throws(() => createTerrainVehicleSystemFromAssets({
    startupAssetsResponse: {
      vehicle_definition: { vehicleType: 'ground' },
      vehicle_definitions: { amv: { vehicleType: 'ground' } },
      vehicle_instances: [{ id: 'valid', definitionId: 'amv' }, { id: 'drone', definitionId: 'missing' }],
    },
    runtimeFactories: { ground: () => { created++; return { id: 'valid' }; } },
  }), /unknown definition/);
  assert.equal(created, 0, 'invalid catalog must fail before scene construction');
});

test('unsupported and duplicate instances are reported instead of disappearing', () => {
  for (const [instances, type, message] of [
    [[{ id: 'one', definitionId: 'model' }], 'target', /no driving adapter/],
    [[{ id: 'one', definitionId: 'model' }, { id: 'one', definitionId: 'model' }], 'ground', /duplicate/],
  ]) {
    assert.throws(() => createTerrainVehicleSystemFromAssets({startupAssetsResponse: {
      vehicle_definitions: { model: { vehicleType: type } }, vehicle_instances: instances,
    }}), message);
  }
});

test('explicit legacy single-definition contract still works', () => {
  const system = createTerrainVehicleSystemFromAssets({
    startupAssetsResponse: { vehicle_definition: { vehicleType: 'ground' }, vehicle_instances: [{ id: 'legacy' }] },
    runtimeFactories: { ground: options => ({ id: options.vehicleId }) },
  });
  assert.equal(system.registry.has('legacy'), true);
});
