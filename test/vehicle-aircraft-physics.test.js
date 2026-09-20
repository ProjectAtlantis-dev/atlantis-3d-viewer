import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  aircraftInputFromKeys,
  createAircraftState,
  stepAircraftFlight,
  toggleAircraftEngine,
  updateAircraftVisuals,
} from '../vehicles/aircraft-physics.js';

function aircraft(definition, z = 1) {
  const group = new THREE.Group();
  group.position.z = z;
  return createAircraftState({
    id: 'test-aircraft',
    definition,
    instance: { headingDeg: 0 },
    group,
    marker: null,
  });
}

test('fixed-wing controls use thrust, elevator, and aerodynamic bank inputs', () => {
  assert.deepEqual(
    aircraftInputFromKeys({ ShiftLeft: true, KeyS: true, KeyA: true }, 'fixed-wing'),
    { forward: true, back: false, left: true, right: false, climb: true, descend: false },
  );
  const state = aircraft({
    aircraftKind: 'fixed-wing', realLengthM: 40, altOffsetM: 1.2,
    flight: { maxSpeedMs: 220, accelMs2: 20, takeoffSpeedMs: 45, stallSpeedMs: 32 },
  }, 1.2);
  stepAircraftFlight(state, { forward: true, climb: true, left: true }, 0.5, 0);
  assert.equal(state.engineRunning, true);
  assert.ok(state.forwardSpeedMs > 0);
  assert.ok(state.pitchRad > 0);
  updateAircraftVisuals(state, 0.5);
  assert.ok(Number.isFinite(state.group.quaternion.w));
});

test('VTOL and nano rotorcraft spool, climb, and translate independently', () => {
  for (const aircraftKind of ['vtol', 'rotorcraft']) {
    const state = aircraft({
      aircraftKind, realLengthM: aircraftKind === 'vtol' ? 17.47 : 0.25,
      altOffsetM: 0.1,
      flight: { maxSpeedMs: 30, hoverMaxSpeedMs: 10, climbRateMs: 4, accelMs2: 6 },
    }, 2);
    toggleAircraftEngine(state);
    stepAircraftFlight(state, { forward: true, climb: true }, 0.5, 0);
    updateAircraftVisuals(state, 0.5);
    assert.ok(state.group.position.y > 0);
    assert.ok(state.group.position.z > 2);
    assert.ok(state.engineSpool > 0);
  }
});

test('authoritative rotor animation uses the server phase and stops extrapolating stale snapshots',()=>{
 const state=aircraft({aircraftKind:'rotorcraft',realLengthM:.2,rotors:[]});
 const object=new THREE.Object3D(),base=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.7);
 state.rotorRigs=[{object,baseQuaternion:base,axisVector:new THREE.Vector3(0,0,1),direction:-1}];
 state.authoritativeFlight={rotorRpm:600,rotorAngleRad:.4,headingRad:.2,pitchRad:0};
 state.authoritativeReceivedAt=performance.now()-1000;
 updateAircraftVisuals(state,.01);
 const expected=base.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-(.4+600*Math.PI/30*.25)));
 assert.ok(object.quaternion.angleTo(expected)<1e-6);
 const previous=object.quaternion.clone();updateAircraftVisuals(state,30);
 assert.ok(object.quaternion.angleTo(previous)<1e-6,'local frame time must not advance a stale server animation');
});
