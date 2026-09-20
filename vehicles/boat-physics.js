import * as THREE from 'three';
import { sampleOceanSurface } from './ocean-spectrum.js';

export const BOAT_DEFAULTS = Object.freeze({
  maxSpeedMs: 18,
  reverseMaxSpeedMs: 5,
  accelMs2: 4.5,
  drag: 0.32,
  rudderTurnRadS2: 0.9,
  yawDamping: 1.05,
  swayDamping: 1.6,
  waveAmplitudeM: 0.32,
  heightSmoothing: 3.5,
  rotationSmoothing: 2.8,
  tiltAmount: 0.72,
  wakeWidthM: 3.2,
});

/** Boats may cross ocean terrain at or below the rendered water surface, not land. */
export function boatCanOccupyTerrainHeight(
  terrainHeight,
  waterSurfaceHeight = 0.5,
  shorelineClearanceM = 0.2,
) {
  if (!Number.isFinite(terrainHeight)) return true;
  return terrainHeight <= waterSurfaceHeight + shorelineClearanceM;
}

function finite(config, key) {
  return Number.isFinite(config?.[key]) ? config[key] : BOAT_DEFAULTS[key];
}

/** Marine surge/sway/yaw integration. Heading 0 faces local +Y (north). */
export function stepBoatDrive(state, input, dt, config = {}) {
  const step = Math.min(0.1, Math.max(0, Number(dt) || 0));
  const drive = Math.max(-1, Math.min(1, Number(input?.drive) || 0));
  const steer = Math.max(-1, Math.min(1, Number(input?.steer) || 0));
  const maxSpeed = Math.max(0.1, finite(config, 'maxSpeedMs'));
  const reverseMax = Math.max(0.1, finite(config, 'reverseMaxSpeedMs'));
  const speed = Number(state?.speed) || 0;
  const sway = Number(state?.swaySpeed) || 0;
  const yawRate = Number(state?.yawRate) || 0;

  const surgeAccel = drive * finite(config, 'accelMs2')
    - finite(config, 'drag') * speed
    + sway * yawRate;
  let nextSpeed = speed + surgeAccel * step;
  nextSpeed = Math.max(-reverseMax, Math.min(maxSpeed, nextSpeed));

  // Rudder authority follows dynamic pressure and reverses while going astern.
  const flow = nextSpeed / maxSpeed;
  const rudderMoment = steer * finite(config, 'rudderTurnRadS2')
    * flow * Math.abs(flow);
  const nextYawRate = yawRate
    + (rudderMoment - finite(config, 'yawDamping') * yawRate) * step;
  const nextSway = sway
    + (-nextSpeed * nextYawRate - finite(config, 'swayDamping') * sway) * step;
  const currentHeading = Number.isFinite(state?.headingRad)
    ? state.headingRad
    : (Number(state?.heading) || 0);
  const heading = currentHeading + nextYawRate * step;

  const forwardX = -Math.sin(heading);
  const forwardY = Math.cos(heading);
  const rightX = Math.cos(heading);
  const rightY = Math.sin(heading);
  return {
    heading,
    speed: nextSpeed,
    swaySpeed: nextSway,
    yawRate: nextYawRate,
    deltaX: (nextSpeed * forwardX + nextSway * rightX) * step,
    deltaY: (nextSpeed * forwardY + nextSway * rightY) * step,
  };
}

/** Analytic surface used for five-point buoyancy under the animated normal-map ocean. */
export function sampleBoatWater(x, y, timeSeconds, config = {}) {
  const configuredAmplitude = Math.max(0, finite(config, 'waveAmplitudeM'));
  // BOAT_DEFAULTS.waveAmplitudeM=0.32 corresponds to the authored ocean's
  // nominal spectrum; tuning scales the shared surface rather than inventing
  // a second wave field under the hull.
  return sampleOceanSurface(
    x,
    y,
    timeSeconds,
    configuredAmplitude / BOAT_DEFAULTS.waveAmplitudeM,
  ).height;
}

/** Five samples: center, bow, stern, port and starboard. */
export function sampleBoatBuoyancy({ x, y, heading, lengthM, widthM, timeSeconds, config }) {
  const fx = -Math.sin(heading);
  const fy = Math.cos(heading);
  const rx = Math.cos(heading);
  const ry = Math.sin(heading);
  const halfLength = Math.max(1, lengthM * 0.38);
  const halfWidth = Math.max(0.5, widthM * 0.38);
  const sample = (ox, oy) => sampleBoatWater(x + ox, y + oy, timeSeconds, config);
  const center = sample(0, 0);
  const bow = sample(fx * halfLength, fy * halfLength);
  const stern = sample(-fx * halfLength, -fy * halfLength);
  const starboard = sample(rx * halfWidth, ry * halfWidth);
  const port = sample(-rx * halfWidth, -ry * halfWidth);
  const tilt = Math.max(0, Math.min(1, finite(config, 'tiltAmount')));
  // Plane normal from the longitudinal and lateral height gradients.
  const dzForward = (bow - stern) / (halfLength * 2);
  const dzRight = (starboard - port) / (halfWidth * 2);
  const normal = new THREE.Vector3(
    -(fx * dzForward + rx * dzRight) * tilt,
    -(fy * dzForward + ry * dzRight) * tilt,
    1,
  ).normalize();
  return { height: center, normal, samples: { center, bow, stern, port, starboard } };
}

export function createBoatWakeRuntime(terrainRoot) {
  const pool = [];
  const geometry = new THREE.CircleGeometry(1, 12);
  const material = new THREE.MeshBasicMaterial({
    color: 0xd9f5ff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const group = new THREE.Group();
  group.name = 'patrol-boat-wakes';
  group.renderOrder = 18;
  terrainRoot.add(group);
  for (let index = 0; index < 72; index += 1) {
    const mesh = new THREE.Mesh(geometry, material.clone());
    mesh.visible = false;
    mesh.userData.age = 0;
    mesh.userData.life = 0;
    group.add(mesh);
    pool.push(mesh);
  }
  let cursor = 0;

  function emit(entry) {
    if (!entry?.loaded || Math.abs(entry.speed) < 0.7) return;
    const now = performance.now();
    if (now - (entry.lastWakeAt ?? 0) < 90) return;
    entry.lastWakeAt = now;
    const wake = pool[cursor++ % pool.length];
    const stern = Math.max(2, entry.bodyLengthM * 0.42);
    wake.position.set(
      entry.group.position.x + Math.sin(entry.headingRad) * stern,
      entry.group.position.y - Math.cos(entry.headingRad) * stern,
      0.54,
    );
    wake.scale.setScalar(Math.max(0.8, finite(entry.definition.boat, 'wakeWidthM') * 0.32));
    wake.material.opacity = 0.4;
    wake.userData.age = 0;
    wake.userData.life = 3.4;
    wake.visible = true;
  }

  function update(dt, entries) {
    for (const entry of entries) emit(entry);
    for (const wake of pool) {
      if (!wake.visible) continue;
      wake.userData.age += dt;
      const t = wake.userData.age / wake.userData.life;
      if (t >= 1) {
        wake.visible = false;
        continue;
      }
      const scale = wake.scale.x + dt * 1.25;
      wake.scale.setScalar(scale);
      wake.material.opacity = 0.4 * (1 - t) * (1 - t);
    }
  }

  return { group, update };
}
