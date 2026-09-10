import { Vector3 } from 'three';

const direction = new Vector3();
const target = new Vector3();

export function applyFlightCameraOrientation(camera, { east, north, up }, {
  yaw, pitch, bank, lookYawOffset,
}) {
  // Side peeks start from level forward pitch, preserving the stored pose.
  const viewPitch = lookYawOffset === 0 ? pitch : 0;
  const cp = Math.cos(viewPitch);
  direction.set(0, 0, 0)
    .addScaledVector(east, -Math.sin(yaw) * cp)
    .addScaledVector(north, Math.cos(yaw) * cp)
    .addScaledVector(up, Math.sin(viewPitch))
    .normalize();
  camera.up.copy(up).applyAxisAngle(direction, bank);
  camera.lookAt(target.copy(camera.position).add(direction));
  // Turn the head inside the banked cockpit, around its local up axis.
  camera.rotateY(lookYawOffset);
}
