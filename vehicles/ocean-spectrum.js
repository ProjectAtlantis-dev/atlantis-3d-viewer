export const OCEAN_WATERLINE_M = 0.5;

// Independent, deterministic fjord spectrum. Long bands move geometry; short
// bands shape the per-pixel normal and foam without requiring dense vertices.
export const OCEAN_WAVES = Object.freeze([
  Object.freeze({ direction: [0.82, 0.57], wavelengthM: 180, amplitudeM: 0.48, phase: 0.2, geometric: true }),
  Object.freeze({ direction: [0.34, 0.94], wavelengthM: 92, amplitudeM: 0.25, phase: 1.7, geometric: true }),
  Object.freeze({ direction: [-0.42, 0.91], wavelengthM: 43, amplitudeM: 0.12, phase: 3.1, geometric: true }),
  Object.freeze({ direction: [0.96, -0.28], wavelengthM: 18, amplitudeM: 0.052, phase: 4.6, geometric: false }),
  Object.freeze({ direction: [-0.76, -0.65], wavelengthM: 7.5, amplitudeM: 0.022, phase: 2.4, geometric: false }),
]);

export function sampleOceanSurface(x, y, timeSeconds, amplitudeScale = 1) {
  let height = OCEAN_WATERLINE_M;
  let slopeX = 0;
  let slopeY = 0;
  for (const wave of OCEAN_WAVES) {
    const length = Math.hypot(wave.direction[0], wave.direction[1]) || 1;
    const dx = wave.direction[0] / length;
    const dy = wave.direction[1] / length;
    const k = (Math.PI * 2) / wave.wavelengthM;
    const omega = Math.sqrt(9.81 * k);
    const angle = (x * dx + y * dy) * k + timeSeconds * omega + wave.phase;
    const amplitude = wave.amplitudeM * amplitudeScale;
    height += Math.sin(angle) * amplitude;
    const derivative = Math.cos(angle) * amplitude * k;
    slopeX += derivative * dx;
    slopeY += derivative * dy;
  }
  return { height, slopeX, slopeY };
}
