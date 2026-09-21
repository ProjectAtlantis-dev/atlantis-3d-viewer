import * as THREE from 'three';

export const AIRCRAFT_CAMERA_MODES = Object.freeze([
  Object.freeze({ name: 'CLOSE', dist: 25, height: 10 }),
  Object.freeze({ name: 'MEDIUM', dist: 40, height: 15 }),
  Object.freeze({ name: 'FAR', dist: 60, height: 22 }),
]);

const FLIGHT_DEFAULTS = Object.freeze({
  maxSpeedMs: 141,
  hoverMaxSpeedMs: 30,
  transitionLowMs: 30,
  transitionHighMs: 50,
  climbRateMs: 15,
  descendRateMs: 10,
  accelMs2: 15,
  dragAccelAtMaxMs2: 3,
  airbrakeDecelMs2: 24,
  idleThrottle: 0.08,
  engineResponseSeconds: 0.35,
  yawRateRad: 1.05,
  pitchRateRad: 0.52,
  rollRateRad: 0.78,
});
const GRAVITY_MS2 = 9.8;
const HOVER_NACELLE_DEG = 97.5;
const LOCAL_UP = new THREE.Vector3(0, 0, 1);
const VISUAL_QUATERNION = new THREE.Quaternion();
const VISUAL_AXIS = new THREE.Vector3();
const VISUAL_ROTATION = new THREE.Quaternion();
const ROTOR_SPIN_QUATERNION = new THREE.Quaternion();
const ROTOR_LOCAL_AXES = Object.freeze({
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
});

function configValue(config, key, defaults) {
  return Number.isFinite(config?.[key]) ? config[key] : defaults[key];
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

export function aircraftKind(state) {
  const kind = state?.definition?.aircraftKind;
  return kind === 'fixed-wing' || kind === 'rotorcraft' || kind === 'vtol'
    ? kind
    : 'vtol';
}

export function aircraftInputFromKeys(keys = {}, kind = 'vtol') {
  const left = Boolean(keys.KeyA || keys.ArrowLeft);
  const right = Boolean(keys.KeyD || keys.ArrowRight);
  const w = Boolean(keys.KeyW || keys.ArrowUp);
  const s = Boolean(keys.KeyS || keys.ArrowDown);
  if (kind === 'fixed-wing') {
    return {
      forward: Boolean(keys.ShiftLeft || keys.ShiftRight),
      back: Boolean(keys.ControlLeft || keys.ControlRight),
      left,
      right,
      climb: s,
      descend: w,
    };
  }
  return {
    forward: w,
    back: s,
    left,
    right,
    climb: Boolean(keys.Space),
    descend: Boolean(keys.KeyQ || keys.KeyZ),
  };
}

function nominalRotorVelocity(state) {
  const rotorSpeedRpm = Number.isFinite(state.definition.nacelles?.rotorSpeedRpm)
    ? state.definition.nacelles.rotorSpeedRpm
    : 397;
  return rotorSpeedRpm * Math.PI * 2 / 60;
}

export function aircraftRotorSpool(state) {
  if (state.rotorRigs?.length > 0) {
    return state.rotorRigs.reduce((sum, rotor) => (
      sum + clamp01(rotor.angularVelocity / Math.max(0.001, rotor.nominalVelocity))
    ), 0) / state.rotorRigs.length;
  }
  return clamp01(state.rotorAngularVelocity / Math.max(0.001, nominalRotorVelocity(state)));
}

export function setAircraftEngineRunning(state, running) {
  state.engineRunning = Boolean(running);
  if (!state.engineRunning && aircraftKind(state) === 'vtol') {
    state.nacelleTiltTarget = HOVER_NACELLE_DEG;
  }
  return state.engineRunning;
}

export function toggleAircraftEngine(state) {
  return setAircraftEngineRunning(state, !state.engineRunning);
}

export function createAircraftState({ id, definition, instance, group, marker }) {
  return {
    id,
    definition,
    vehicleType: 'aircraft',
    instance,
    group,
    marker,
    meshes: [],
    loaded: false,
    controlActive: false,
    engineRunning: false,
    throttle01: 0,
    headingRad: THREE.MathUtils.degToRad(Number(instance.headingDeg) || 0),
    forwardSpeedMs: 0,
    verticalSpeedMs: 0,
    altitudeAGL: 0,
    rotorSpool: 0,
    flightRegime: 'GROUND',
    pitchRad: 0,
    rollRad: 0,
    nacelleTiltDeg: HOVER_NACELLE_DEG,
    nacelleTiltTarget: HOVER_NACELLE_DEG,
    leftNacellePivot: null,
    rightNacellePivot: null,
    leftRotorMesh: null,
    rightRotorMesh: null,
    rotorSpinAngle: 0,
    rotorAngularVelocity: 0,
    rotorRigs: [],
    engineSpool: 0,
    cameraModeIndex: 1,
    cameraZoom: 1,
    cameraOrbitYaw: 0,
    cameraOrbitPitch: Math.atan2(
      AIRCRAFT_CAMERA_MODES[1].height,
      AIRCRAFT_CAMERA_MODES[1].dist,
    ),
    lastKnownGroundZ: null,
    initialGroundSnapPending: true,
    lastSaveAt: -Infinity,
    saveFailureUntil: 0,
    saveFailureReported: false,
  };
}

function stepFixedWingFlight(state, input, dt, groundZ) {
  const flight = state.definition.flight;
  const maxSpeed = Math.max(1, configValue(flight, 'maxSpeedMs', FLIGHT_DEFAULTS));
  const accel = configValue(flight, 'accelMs2', FLIGHT_DEFAULTS);
  const yawRate = configValue(flight, 'yawRateRad', FLIGHT_DEFAULTS);
  const pitchRate = configValue(flight, 'pitchRateRad', FLIGHT_DEFAULTS);
  const rollRate = configValue(flight, 'rollRateRad', FLIGHT_DEFAULTS);
  const takeoffSpeed = Number.isFinite(flight?.takeoffSpeedMs)
    ? Math.max(1, flight.takeoffSpeedMs)
    : Math.max(12, maxSpeed * 0.22);
  const stallSpeed = Number.isFinite(flight?.stallSpeedMs)
    ? Math.max(1, flight.stallSpeedMs)
    : takeoffSpeed * 0.72;
  const step = Math.max(0, Number(dt) || 0);
  if (Number.isFinite(groundZ)) state.lastKnownGroundZ = groundZ;
  const floorZ = (state.lastKnownGroundZ ?? 0)
    + Math.max(0.5, Number(state.definition.altOffsetM) || 0);
  const groundedAtStart = state.group.position.z <= floorZ + 0.05;
  const rollInput = (input.left ? 1 : 0) + (input.right ? -1 : 0);
  const pitchInput = (input.climb ? 1 : 0) + (input.descend ? -1 : 0);

  // Shift is the fixed-wing thrust control. It must never be discarded just
  // because the separate engine toggle was initially off.
  if (input.forward) state.engineRunning = true;

  const pitchLimitUp = THREE.MathUtils.degToRad(25);
  const pitchLimitDown = THREE.MathUtils.degToRad(20);
  const pitchAuthority = groundedAtStart
    ? 0.15 + 0.85 * clamp01(state.forwardSpeedMs / takeoffSpeed)
    : 0.25 + 0.75 * clamp01(state.forwardSpeedMs / stallSpeed);
  if (pitchInput !== 0) {
    state.pitchRad = THREE.MathUtils.clamp(
      state.pitchRad + pitchInput * pitchRate * pitchAuthority * step,
      -pitchLimitDown,
      pitchLimitUp,
    );
  } else {
    state.pitchRad *= Math.max(0, 1 - 0.18 * step);
  }

  const idleThrottle = THREE.MathUtils.clamp(
    configValue(flight, 'idleThrottle', FLIGHT_DEFAULTS),
    0,
    1,
  );
  const targetThrottle = state.engineRunning
    ? input.forward ? 1 : idleThrottle
    : 0;
  const engineResponseSeconds = Math.max(
    0.05,
    configValue(flight, 'engineResponseSeconds', FLIGHT_DEFAULTS),
  );
  const throttleResponse = 1 - Math.exp(-step / engineResponseSeconds);
  state.throttle01 += (targetThrottle - state.throttle01) * throttleResponse;

  // Integrate the jet's along-path force balance once per step: thrust minus
  // quadratic aerodynamic drag, airbrake drag, and the component of weight
  // opposing a climb. Positive excess thrust therefore accelerates the jet
  // even while it is gaining altitude.
  const speedRatio = clamp01(state.forwardSpeedMs / maxSpeed);
  const thrustAccel = state.engineRunning ? accel * state.throttle01 : 0;
  const aerodynamicDragAccel = configValue(
    flight,
    'dragAccelAtMaxMs2',
    FLIGHT_DEFAULTS,
  ) * speedRatio * speedRatio;
  const airbrakeAccel = input.back
    ? configValue(flight, 'airbrakeDecelMs2', FLIGHT_DEFAULTS)
    : 0;
  const climbWeightAccel = groundedAtStart ? 0 : GRAVITY_MS2 * Math.sin(state.pitchRad);
  const alongPathAccel = thrustAccel
    - aerodynamicDragAccel
    - airbrakeAccel
    - climbWeightAccel;
  state.forwardSpeedMs = THREE.MathUtils.clamp(
    state.forwardSpeedMs + alongPathAccel * step,
    0,
    maxSpeed,
  );

  if (groundedAtStart) {
    const steeringAuthority = 0.2 + 0.45 * clamp01(state.forwardSpeedMs / takeoffSpeed);
    state.headingRad += rollInput * yawRate * steeringAuthority * step;
    state.rollRad *= Math.max(0, 1 - 4 * step);
  } else {
    const rollAuthority = 0.2 + 0.8 * clamp01(state.forwardSpeedMs / stallSpeed);
    if (rollInput !== 0) {
      state.rollRad = THREE.MathUtils.clamp(
        state.rollRad - rollInput * rollRate * rollAuthority * step,
        -THREE.MathUtils.degToRad(55),
        THREE.MathUtils.degToRad(55),
      );
    } else {
      state.rollRad *= Math.max(0, 1 - 0.9 * step);
    }
    // Fixed-wing turning comes from banking the lift vector. A/D controls
    // bank, rather than yawing the aircraft sideways like a rotorcraft.
    const bankTurnRate = -GRAVITY_MS2 * Math.tan(state.rollRad)
      / Math.max(stallSpeed * 0.75, state.forwardSpeedMs);
    state.headingRad += THREE.MathUtils.clamp(bankTurnRate, -yawRate, yawRate) * step;
  }

  if (groundedAtStart) {
    const rotationSpeedReached = state.engineRunning && state.forwardSpeedMs >= takeoffSpeed;
    const noseUp = Math.max(0, state.pitchRad);
    state.verticalSpeedMs = rotationSpeedReached && noseUp > THREE.MathUtils.degToRad(2)
      ? Math.max(1, Math.sin(noseUp) * state.forwardSpeedMs)
      : 0;
  } else {
    const liftRatio = clamp01(state.forwardSpeedMs / stallSpeed);
    const attitudeVerticalSpeed = Math.sin(state.pitchRad) * state.forwardSpeedMs * liftRatio;
    const stallSink = GRAVITY_MS2 * (1 - liftRatio);
    const engineOutSink = state.engineRunning ? 0 : 1.5 * liftRatio;
    const targetVerticalSpeed = attitudeVerticalSpeed - stallSink - engineOutSink;
    const verticalResponse = 5 + 5 * (1 - liftRatio);
    state.verticalSpeedMs += (targetVerticalSpeed - state.verticalSpeedMs)
      * Math.min(1, verticalResponse * step);
  }

  state.group.position.x += -Math.sin(state.headingRad) * state.forwardSpeedMs * step;
  state.group.position.y += Math.cos(state.headingRad) * state.forwardSpeedMs * step;
  state.group.position.z += state.verticalSpeedMs * step;
  if (state.group.position.z < floorZ) {
    state.group.position.z = floorZ;
    if (state.verticalSpeedMs < 0) state.verticalSpeedMs = 0;
  }

  const airborne = state.group.position.z > floorZ + 0.05;
  state.altitudeAGL = state.group.position.z - (state.lastKnownGroundZ ?? 0);
  state.flightRegime = !airborne
    ? state.forwardSpeedMs >= takeoffSpeed * 0.75 ? 'TAKEOFF' : 'GROUND'
    : state.forwardSpeedMs < stallSpeed ? 'STALL' : 'AIRPLANE';
  state.marker?.position.set(state.group.position.x, state.group.position.y, 5);
  return state;
}

export function stepAircraftFlight(state, input, dt, groundZ = null) {
  if (aircraftKind(state) === 'fixed-wing') {
    return stepFixedWingFlight(state, input, dt, groundZ);
  }
  const flight = state.definition.flight;
  const hoverMax = configValue(flight, 'hoverMaxSpeedMs', FLIGHT_DEFAULTS);
  const climbRate = configValue(flight, 'climbRateMs', FLIGHT_DEFAULTS);
  const descendRate = configValue(flight, 'descendRateMs', FLIGHT_DEFAULTS);
  const accel = configValue(flight, 'accelMs2', FLIGHT_DEFAULTS);
  const yawRate = configValue(flight, 'yawRateRad', FLIGHT_DEFAULTS);
  const maxSpeed = Math.max(hoverMax, configValue(flight, 'maxSpeedMs', FLIGHT_DEFAULTS));
  const transitionLow = configValue(flight, 'transitionLowMs', FLIGHT_DEFAULTS);
  const transitionHigh = Math.max(
    transitionLow + 0.001,
    configValue(flight, 'transitionHighMs', FLIGHT_DEFAULTS),
  );
  const yawInput = (input.left ? 1 : 0) + (input.right ? -1 : 0);
  if (Number.isFinite(groundZ)) state.lastKnownGroundZ = groundZ;
  const minimumGroundClearance = aircraftKind(state) === 'rotorcraft' ? 0.02 : 0.5;
  const floorZ = (state.lastKnownGroundZ ?? 0)
    + Math.max(minimumGroundClearance, Number(state.definition.altOffsetM) || 0);
  const step = Math.max(0, Number(dt) || 0);

  if (!state.engineRunning) {
    state.forwardSpeedMs *= Math.max(0, 1 - 0.5 * step);
    if (state.group.position.z > floorZ + 1) state.verticalSpeedMs -= GRAVITY_MS2 * step;
    else state.verticalSpeedMs = Math.min(state.verticalSpeedMs, 0);
    state.pitchRad *= Math.max(0, 1 - 2 * step);
    state.rollRad *= Math.max(0, 1 - 2 * step);
    state.nacelleTiltTarget = HOVER_NACELLE_DEG;
  } else {
    state.headingRad += yawInput * yawRate * step;
    if (input.climb) {
      state.verticalSpeedMs = Math.min(climbRate, state.verticalSpeedMs + climbRate * 2 * step);
    } else if (input.descend) {
      state.verticalSpeedMs = Math.max(-descendRate, state.verticalSpeedMs - descendRate * 2 * step);
    } else {
      state.verticalSpeedMs *= Math.max(0, 1 - 3 * step);
    }
    if (input.forward) {
      // Forward acceleration is allowed through the conversion band. Nacelles
      // schedule automatically from airspeed, so clamping at hoverMax would make
      // the configured 30–50 m/s transition physically unreachable.
      state.forwardSpeedMs = Math.min(maxSpeed, state.forwardSpeedMs + accel * step);
    } else if (input.back) {
      state.forwardSpeedMs = Math.max(-hoverMax * 0.3, state.forwardSpeedMs - accel * 1.5 * step);
    } else {
      state.forwardSpeedMs *= Math.max(0, 1 - 0.8 * step);
    }

    const kind = aircraftKind(state);
    // Body attitude follows the fraction of the aircraft's complete flight
    // envelope, not the hover/conversion threshold. Dividing a 141 m/s V-22
    // by its 30 m/s hover limit produced an unclamped ~94° nose-down command.
    const speedRatio = THREE.MathUtils.clamp(
      state.forwardSpeedMs / Math.max(1, maxSpeed),
      -1,
      1,
    );
    const climbRatio = state.verticalSpeedMs / Math.max(1, climbRate);
    const targetPitch = kind === 'vtol'
      ? THREE.MathUtils.clamp(-speedRatio * 0.18 + climbRatio * 0.08, -0.2, 0.12)
      : THREE.MathUtils.clamp(-speedRatio * 0.3 + climbRatio * 0.12, -0.35, 0.2);
    state.pitchRad += (targetPitch - state.pitchRad) * Math.min(1, 3 * step);
    const speedFactor = Math.min(1, Math.abs(state.forwardSpeedMs) / Math.max(1, hoverMax * 0.5));
    const targetRoll = -yawInput * 0.5 * (0.3 + 0.7 * speedFactor);
    state.rollRad += (targetRoll - state.rollRad) * Math.min(1, 3 * step);

    const speed = Math.abs(state.forwardSpeedMs);
    state.nacelleTiltTarget = speed <= transitionLow ? HOVER_NACELLE_DEG : speed >= transitionHigh
      ? 0
      : HOVER_NACELLE_DEG * (1 - (speed - transitionLow) / (transitionHigh - transitionLow));
  }

  state.group.position.x += -Math.sin(state.headingRad) * state.forwardSpeedMs * step;
  state.group.position.y += Math.cos(state.headingRad) * state.forwardSpeedMs * step;
  state.group.position.z += state.verticalSpeedMs * step;
  if (state.group.position.z < floorZ) {
    state.group.position.z = floorZ;
    if (state.verticalSpeedMs < 0) state.verticalSpeedMs = 0;
  }

  state.altitudeAGL = state.group.position.z - (state.lastKnownGroundZ ?? 0);
  const grounded = state.group.position.z <= floorZ + 0.05;
  const conversion = 1 - Math.sin(THREE.MathUtils.degToRad(Math.min(90, state.nacelleTiltDeg)));
  state.flightRegime = grounded
    ? 'GROUND'
    : aircraftKind(state) === 'rotorcraft'
      ? 'HOVER'
      : conversion < 0.12 && Math.abs(state.forwardSpeedMs) < transitionLow
        ? 'HOVER'
        : conversion > 0.78 && Math.abs(state.forwardSpeedMs) >= transitionLow
          ? 'AIRPLANE'
          : 'TRANSITION';
  state.marker?.position.set(state.group.position.x, state.group.position.y, 5);
  return state;
}

export function updateAircraftVisuals(state, dt) {
  const tiltSpeed = Number.isFinite(state.definition.nacelles?.tiltSpeedDegS)
    ? state.definition.nacelles.tiltSpeedDegS
    : 12.2;
  const tiltDiff = state.nacelleTiltTarget - state.nacelleTiltDeg;
  if (aircraftKind(state) === 'vtol') {
    state.nacelleTiltDeg += Math.sign(tiltDiff) * Math.min(Math.abs(tiltDiff), tiltSpeed * dt);
  }
  const tiltAxis = ['x', 'y', 'z'].includes(state.definition.nacelles?.tiltAxis)
    ? state.definition.nacelles.tiltAxis
    : 'y';
  const tiltDirection = state.definition.nacelles?.tiltDirection === 1 ? 1 : -1;
  const tiltRad = THREE.MathUtils.degToRad(
    (HOVER_NACELLE_DEG - state.nacelleTiltDeg) * tiltDirection,
  );
  if (aircraftKind(state) === 'vtol') {
    if (state.leftNacellePivot) state.leftNacellePivot.rotation[tiltAxis] = tiltRad;
    if (state.rightNacellePivot) state.rightNacellePivot.rotation[tiltAxis] = tiltRad;
  }
  if(state.authoritativeFlight){
    const snapshot=state.authoritativeFlight;
    const age=Math.min(.25,Math.max(0,(performance.now()-state.authoritativeReceivedAt)/1000));
    const angle=snapshot.rotorAngleRad+snapshot.rotorRpm*Math.PI/30*age;
    state.engineRunning=snapshot.rotorRpm>0;
    state.rotorSpool=snapshot.rotorRpm/900;
    if(state.rotorRigs?.length){
      for(const rotor of state.rotorRigs)rotor.object.quaternion.copy(rotor.baseQuaternion).multiply(ROTOR_SPIN_QUATERNION.setFromAxisAngle(rotor.axisVector,angle*rotor.direction));
    }else{
      const axis=state.definition.nacelles?.rotorAxis??'z';
      if(state.leftRotorMesh)state.leftRotorMesh.rotation[axis]=angle;
      if(state.rightRotorMesh)state.rightRotorMesh.rotation[axis]=-angle;
    }
    state.rotorSpinAngle=angle;
    const headingOffset=THREE.MathUtils.degToRad(Number(state.definition.headingOffsetDeg)||0);
    const q=VISUAL_QUATERNION.setFromAxisAngle(LOCAL_UP,state.headingRad+headingOffset);
    VISUAL_AXIS.set(Math.cos(state.headingRad),Math.sin(state.headingRad),0);
    q.premultiply(VISUAL_ROTATION.setFromAxisAngle(VISUAL_AXIS,snapshot.pitchRad));
    VISUAL_AXIS.set(-Math.sin(state.headingRad),Math.cos(state.headingRad),0);
    q.premultiply(VISUAL_ROTATION.setFromAxisAngle(VISUAL_AXIS,snapshot.rollRad));
    state.group.quaternion.copy(q);
    return;
  }
  const defaultRotorResponseSeconds = Number.isFinite(
    state.definition.nacelles?.rotorResponseSeconds,
  )
    ? Math.max(0.05, state.definition.nacelles.rotorResponseSeconds)
    : 3.5;
  const engineResponse = 1 - Math.exp(
    -Math.max(0, dt) / defaultRotorResponseSeconds,
  );
  state.engineSpool += ((state.engineRunning ? 1 : 0) - state.engineSpool) * engineResponse;

  if (state.rotorRigs?.length > 0) {
    for (const rotor of state.rotorRigs) {
      const targetVelocity = state.engineRunning ? rotor.nominalVelocity : 0;
      const response = 1 - Math.exp(-Math.max(0, dt) / rotor.responseSeconds);
      rotor.angularVelocity += (targetVelocity - rotor.angularVelocity) * response;
      if (!state.engineRunning && Math.abs(rotor.angularVelocity) < 1e-4) {
        rotor.angularVelocity = 0;
      }
      rotor.angle = (
        rotor.angle + rotor.angularVelocity * Math.max(0, dt)
      ) % (Math.PI * 2);
      // Compose local-axis spin onto the GLB's authored orientation. Directly
      // assigning an Euler component destroys non-trivial base quaternions
      // (notably the Black Hornet tail rotor).
      rotor.object.quaternion
        .copy(rotor.baseQuaternion)
        .multiply(ROTOR_SPIN_QUATERNION.setFromAxisAngle(
          rotor.axisVector,
          rotor.angle * rotor.direction,
        ));
    }
    state.rotorSpinAngle = state.rotorRigs[0].angle;
    state.rotorAngularVelocity = state.rotorRigs[0].angularVelocity;
    state.rotorSpool = aircraftRotorSpool(state);
  } else if (aircraftKind(state) !== 'fixed-wing') {
    const rotorAxis = ['x', 'y', 'z'].includes(state.definition.nacelles?.rotorAxis)
      ? state.definition.nacelles.rotorAxis
      : 'z';
    const rotorSpeedRpm = Number.isFinite(state.definition.nacelles?.rotorSpeedRpm)
      ? state.definition.nacelles.rotorSpeedRpm
      : 397;
    const targetRotorVelocity = state.engineRunning
      ? rotorSpeedRpm * Math.PI * 2 / 60
      : 0;
    const rotorResponse = 1 - Math.exp(
      -Math.max(0, dt) / defaultRotorResponseSeconds,
    );
    state.rotorAngularVelocity += (
      targetRotorVelocity - state.rotorAngularVelocity
    ) * rotorResponse;
    if (!state.engineRunning && Math.abs(state.rotorAngularVelocity) < 1e-4) {
      state.rotorAngularVelocity = 0;
    }
    state.rotorSpool = aircraftRotorSpool(state);
    state.rotorSpinAngle = (
      state.rotorSpinAngle + state.rotorAngularVelocity * Math.max(0, dt)
    ) % (Math.PI * 2);
    if (state.leftRotorMesh) state.leftRotorMesh.rotation[rotorAxis] = state.rotorSpinAngle;
    if (state.rightRotorMesh) state.rightRotorMesh.rotation[rotorAxis] = -state.rotorSpinAngle;
  } else {
    state.rotorAngularVelocity = 0;
    state.rotorSpinAngle = 0;
    state.rotorSpool = 0;
  }

  const headingOffset = THREE.MathUtils.degToRad(Number(state.definition.headingOffsetDeg) || 0);
  const quaternion = VISUAL_QUATERNION.setFromAxisAngle(
    LOCAL_UP,
    state.headingRad + headingOffset,
  );
  if (Math.abs(state.pitchRad) > 0.001) {
    VISUAL_AXIS.set(Math.cos(state.headingRad), Math.sin(state.headingRad), 0);
    quaternion.premultiply(VISUAL_ROTATION.setFromAxisAngle(VISUAL_AXIS, state.pitchRad));
  }
  if (Math.abs(state.rollRad) > 0.001) {
    VISUAL_AXIS.set(-Math.sin(state.headingRad), Math.cos(state.headingRad), 0);
    quaternion.premultiply(VISUAL_ROTATION.setFromAxisAngle(VISUAL_AXIS, state.rollRad));
  }
  state.group.quaternion.copy(quaternion);
}

export function setupAircraftModelParts(state, model, log = () => {}) {
  const parts = state.definition.parts ?? {};
  const leftNames = new Set(Array.isArray(parts.leftNacelle) ? parts.leftNacelle : []);
  const rightNames = new Set(Array.isArray(parts.rightNacelle) ? parts.rightNacelle : []);
  const leftRotorName = typeof parts.leftRotor === 'string' ? parts.leftRotor : null;
  const rightRotorName = typeof parts.rightRotor === 'string' ? parts.rightRotor : null;
  const modelSize = new THREE.Vector3();
  new THREE.Box3().setFromObject(model).getSize(modelSize);
  const modelMax = Math.max(modelSize.x, modelSize.y, modelSize.z);
  const left = [];
  const right = [];
  let leftRotor = null;
  let rightRotor = null;
  model.traverse(object => {
    if (leftNames.has(object.name)) left.push(object);
    if (rightNames.has(object.name)) right.push(object);
    if (!object.isMesh) return;
    if (object.name === leftRotorName) leftRotor = object;
    if (object.name === rightRotorName) rightRotor = object;
  });
  model.updateWorldMatrix(true, true);
  const isSeparate = candidate => {
    const bounds = new THREE.Box3();
    const geometryBounds = new THREE.Box3();
    candidate.traverse(object => {
      if (!object.isMesh || object === leftRotor || object === rightRotor) return;
      if (object.geometry.boundingBox == null) object.geometry.computeBoundingBox();
      geometryBounds.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld);
      bounds.union(geometryBounds);
    });
    if (bounds.isEmpty()) return false;
    const size = new THREE.Vector3();
    bounds.getSize(size);
    return Math.max(size.x, size.y, size.z) / Math.max(modelMax, 0.001) <= 0.5;
  };
  const validLeft = left.filter(isSeparate);
  const validRight = right.filter(isSeparate);
  if ((left.length || right.length) && !(validLeft.length || validRight.length)) {
    log('aircraft.parts.nacelles-material-merged', {
      id: state.id,
      left: left.length,
      right: right.length,
    }, 'warn');
  }
  const distinctRotors = leftRotor != null && rightRotor != null && leftRotor !== rightRotor;
  const distinctNacelles = validLeft.length === 1 && validRight.length === 1
    && validLeft[0] !== validRight[0];
  state.leftNacellePivot = distinctNacelles ? validLeft[0] : null;
  state.rightNacellePivot = distinctNacelles ? validRight[0] : null;
  state.leftRotorMesh = distinctRotors ? leftRotor : null;
  state.rightRotorMesh = distinctRotors ? rightRotor : null;
  if (
    !distinctRotors
    && !Array.isArray(state.definition.rotors)
    && aircraftKind(state) !== 'fixed-wing'
  ) {
    log('aircraft.parts.rotors-unavailable', {
      id: state.id,
      leftRotor: leftRotor?.name ?? null,
      rightRotor: rightRotor?.name ?? null,
      aliased: leftRotor != null && leftRotor === rightRotor,
    }, 'warn');
  }
  const configuredRotors = Array.isArray(state.definition.rotors)
    ? state.definition.rotors
    : [];
  const objectsByName = new Map();
  model.traverse(object => objectsByName.set(object.name, object));
  state.rotorRigs = configuredRotors.flatMap(config => {
    const object = objectsByName.get(config.name);
    if (object == null) {
      log('aircraft.parts.rotor-missing', {
        id: state.id,
        name: config.name,
      }, 'warn');
      return [];
    }
    const speedRpm = Number(config.speedRpm);
    const axis = ['x', 'y', 'z'].includes(config.axis) ? config.axis : 'z';
    return [{
      object,
      axis,
      axisVector: ROTOR_LOCAL_AXES[axis],
      direction: config.direction === -1 ? -1 : 1,
      nominalVelocity: speedRpm * Math.PI * 2 / 60,
      responseSeconds: Math.max(0.05, Number(config.responseSeconds) || 0.5),
      baseQuaternion: object.quaternion.clone(),
      angle: 0,
      angularVelocity: 0,
    }];
  });
  return {
    leftCandidates: left.length,
    rightCandidates: right.length,
    leftRotor: state.leftRotorMesh?.name ?? null,
    rightRotor: state.rightRotorMesh?.name ?? null,
    rotorAxis: state.definition.nacelles?.rotorAxis ?? 'z',
    nacelleAnimationAvailable: distinctNacelles,
    rotorAnimationAvailable: state.rotorRigs.length > 0 || distinctRotors,
    configuredRotors: configuredRotors.length,
    resolvedRotors: state.rotorRigs.length || (distinctRotors ? 2 : 0),
    rotorPath: state.rotorRigs.length > 0 ? 'configured-local-axis' : 'v22-dedicated',
    rotorAxes: state.rotorRigs.map(rotor => rotor.axis),
  };
}
