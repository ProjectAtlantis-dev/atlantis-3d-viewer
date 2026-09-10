import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { applyFlightCameraOrientation } from '../terrain-camera-orientation.js';

const basis = {
  east: new Vector3(1, 0, 0),
  north: new Vector3(0, 0, -1),
  up: new Vector3(0, 1, 0),
};

for (const bank of [-Math.PI / 4, Math.PI / 4]) {
  test(`side glances look toward the lowered and raised wings at bank ${bank}`, () => {
    const camera = new PerspectiveCamera();
    for (const lookYawOffset of [-Math.PI / 2, Math.PI / 2]) {
      applyFlightCameraOrientation(camera, basis, { yaw: 0, pitch: 0, bank, lookYawOffset });
      const forward = camera.getWorldDirection(new Vector3());
      assert.ok(Math.abs(forward.y - Math.sin(bank) * Math.sin(lookYawOffset)) < 1e-10);
      // At a full side glance, bank becomes elevation rather than image roll.
      const screenRight = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      assert.ok(Math.abs(screenRight.dot(basis.up)) < 1e-10);
    }
  });
}

test('glance uses the level cockpit frame and restores forward pitch on release', () => {
  const rotation = new Quaternion().setFromAxisAngle(new Vector3(1, 2, 3).normalize(), 0.7);
  const rotatedBasis = Object.fromEntries(Object.entries(basis).map(([key, value]) => [key, value.clone().applyQuaternion(rotation)]));
  const camera = new PerspectiveCamera();
  const pose = { yaw: 1.1, pitch: 0.4, bank: -0.6, lookYawOffset: 0 };
  applyFlightCameraOrientation(camera, rotatedBasis, pose);
  const original = camera.quaternion.clone();
  applyFlightCameraOrientation(camera, rotatedBasis, { ...pose, pitch: 0 });
  const cockpitUp = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const expected = camera.getWorldDirection(new Vector3()).applyAxisAngle(cockpitUp, Math.PI / 2);
  applyFlightCameraOrientation(camera, rotatedBasis, { ...pose, lookYawOffset: Math.PI / 2 });
  assert.ok(camera.getWorldDirection(new Vector3()).distanceTo(expected) < 1e-10);
  applyFlightCameraOrientation(camera, rotatedBasis, pose);
  assert.ok(camera.quaternion.angleTo(original) < 1e-7);
});

test('both side peeks ignore upward and downward pitch, including image tilt', () => {
  const camera = new PerspectiveCamera();
  for (const bank of [-0.6, 0, 0.6]) {
    for (const lookYawOffset of [-Math.PI / 2, Math.PI / 2]) {
      const pose = { yaw: 0.8, pitch: 0, bank, lookYawOffset };
      applyFlightCameraOrientation(camera, basis, pose);
      const level = camera.quaternion.clone();
      for (const pitch of [-1.2, 0.7]) {
        applyFlightCameraOrientation(camera, basis, { ...pose, pitch });
        assert.ok(camera.quaternion.angleTo(level) < 1e-7);
      }
    }
  }
});
