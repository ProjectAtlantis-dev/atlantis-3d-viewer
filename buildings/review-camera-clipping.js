/** Tighten depth precision without clipping any geometry inside the origin-centred bound. */
export function reviewCameraClipping(cameraDistance, modelRadius) {
  if (!Number.isFinite(cameraDistance) || cameraDistance < 0 || !Number.isFinite(modelRadius) || modelRadius <= 0) {
    throw new RangeError('Camera distance and model radius must be finite and non-negative (radius > 0)');
  }
  return {
    near: Math.max(0.005, cameraDistance - modelRadius * 1.25),
    far: Math.max(100, cameraDistance + modelRadius * 6),
  };
}
