import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type ProceduralModelOptions = {
  wireframe?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  textureSize?: number;
  textureAnisotropy?: number;
  qualityPriority?: 'reference-fidelity' | 'balanced';
};

export type ProceduralModelRuntime = {
  nodes: Record<string, THREE.Object3D>;
  meshes: Record<string, THREE.Mesh>;
  sockets: Record<string, THREE.Object3D>;
  colliders: Record<string, unknown>;
  destructionGroups: Record<string, THREE.Object3D[]>;
};

type SculptMaterialSpec = Record<string, any>;

// bevelEnabled defaults to true on THREE.ExtrudeGeometry and rounds every
// corner — sharp/pointed profiles (blades, fork tines, spikes) need
// bevelEnabled: false plus lineTo()-only path segments near the tip, since a
// curve command cannot produce a true converging point.
function buildExtrudeShape(points: [number, number][], holes?: [number, number][][]): THREE.Shape {
  const shape = new THREE.Shape();
  if (points.length > 0) {
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      shape.lineTo(points[i][0], points[i][1]);
    }
  }
  // Cutouts (e.g. an oval wire-cutter hole) as THREE.Path added to shape.holes —
  // dep-free boolean subtraction via the tessellator, no CSG library needed.
  for (const loop of holes ?? []) {
    if (loop.length < 3) continue;
    const path = new THREE.Path();
    path.moveTo(loop[0][0], loop[0][1]);
    for (let i = 1; i < loop.length; i += 1) path.lineTo(loop[i][0], loop[i][1]);
    path.closePath();
    shape.holes.push(path);
  }
  return shape;
}

// Build an N-gon oval loop (for hole authoring from a compact {cx,cy,rx,ry} descriptor).
function ovalLoop(cx: number, cy: number, rx: number, ry: number, seg = 24): [number, number][] {
  const loop: [number, number][] = [];
  for (let i = 0; i < seg; i += 1) {
    const a = (i / seg) * Math.PI * 2;
    loop.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return loop;
}

function buildExtrudeGeometry(profile: { points: [number, number][]; depth: number; holes?: [number, number][][]; ovalHoles?: { cx: number; cy: number; rx: number; ry: number }[] }): THREE.ExtrudeGeometry {
  const holes = [...(profile.holes ?? []), ...((profile.ovalHoles ?? []).map((o) => ovalLoop(o.cx, o.cy, o.rx, o.ry)))];
  const shape = buildExtrudeShape(profile.points, holes);
  return new THREE.ExtrudeGeometry(shape, {
    depth: profile.depth,
    bevelEnabled: false,
    steps: 1,
  });
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function readLayerNumber(value: unknown, keys: string[], fallback: number): number {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of keys) {
      if (typeof record[key] === 'number') return record[key] as number;
    }
  }
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = /^#[0-9a-f]{3}$/i.test(hex)
    ? '#' + hex.slice(1).split('').map((part) => part + part).join('')
    : hex;
  const value = /^#[0-9a-f]{6}$/i.test(normalized) ? Number.parseInt(normalized.slice(1), 16) : 0x8a7a5f;
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function materialPalette(spec: SculptMaterialSpec): string[] {
  const palette = spec.colorVariation?.palette;
  if (Array.isArray(palette) && palette.length > 0) return palette.filter((value) => typeof value === 'string');
  const secondary = spec.albedo?.secondary;
  const colors = [spec.baseColor ?? spec.color ?? spec.albedo?.dominant, ...(Array.isArray(secondary) ? secondary : [])];
  return colors.filter((value): value is string => typeof value === 'string' && value.startsWith('#'));
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothCurve(value: number): number {
  return value * value * (3 - 2 * value);
}

function periodicHash(x: number, y: number, seed: number, periodX: number, periodY: number): number {
  const wrappedX = ((x % periodX) + periodX) % periodX;
  const wrappedY = ((y % periodY) + periodY) % periodY;
  let value = Math.imul(wrappedX + seed * 17, 374761393) ^ Math.imul(wrappedY + seed * 31, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function periodicValueNoise(u: number, v: number, seed: number, periodX: number, periodY: number): number {
  const x = u * periodX;
  const y = v * periodY;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = smoothCurve(x - x0);
  const ty = smoothCurve(y - y0);
  const a = periodicHash(x0, y0, seed, periodX, periodY);
  const b = periodicHash(x0 + 1, y0, seed, periodX, periodY);
  const c = periodicHash(x0, y0 + 1, seed, periodX, periodY);
  const d = periodicHash(x0 + 1, y0 + 1, seed, periodX, periodY);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, tx), THREE.MathUtils.lerp(c, d, tx), ty);
}

type SurfaceBand = {
  frequency: number;
  amplitude: number;
  stretchX: number;
  stretchY: number;
  ridge: boolean;
};

function surfaceBands(spec: SculptMaterialSpec): SurfaceBand[] {
  const source = Array.isArray(spec.surfaceFrequencyBands) ? spec.surfaceFrequencyBands : [];
  const parsed = source.flatMap((item: unknown) => {
    if (!item || typeof item !== 'object') return [];
    const band = item as Record<string, unknown>;
    const frequency = typeof band.frequency === 'number' ? band.frequency : 0;
    const amplitude = typeof band.amplitude === 'number' ? band.amplitude : 0;
    if (frequency <= 0 || amplitude <= 0) return [];
    const stretch = Array.isArray(band.stretch) ? band.stretch : [1, 1];
    const description = `${String(band.pattern ?? '')} ${String(band.role ?? '')}`.toLowerCase();
    return [{
      frequency,
      amplitude,
      stretchX: typeof stretch[0] === 'number' ? Math.max(0.1, stretch[0]) : 1,
      stretchY: typeof stretch[1] === 'number' ? Math.max(0.1, stretch[1]) : 1,
      ridge: /(ridge|groove|grain|fiber|striated|crack)/.test(description),
    }];
  });
  return parsed.length > 0 ? parsed : [
    { frequency: 2, amplitude: 0.42, stretchX: 1, stretchY: 1, ridge: false },
    { frequency: 12, amplitude: 0.22, stretchX: 1, stretchY: 1, ridge: false },
    { frequency: 56, amplitude: 0.08, stretchX: 1, stretchY: 1, ridge: false },
  ];
}

function sampleSurface(u: number, v: number, bands: SurfaceBand[], seed: number): number {
  let value = 0;
  let weight = 0;
  for (let index = 0; index < bands.length; index += 1) {
    const band = bands[index];
    const periodX = Math.max(1, Math.round(band.frequency * band.stretchX));
    const periodY = Math.max(1, Math.round(band.frequency * band.stretchY));
    let sample = periodicValueNoise(u, v, seed + index * 1013, periodX, periodY);
    if (band.ridge) sample = 1 - Math.abs(sample * 2 - 1);
    value += sample * band.amplitude;
    weight += band.amplitude;
  }
  return weight > 0 ? clamp01(value / weight) : 0.5;
}

function mixPalette(colors: [number, number, number][], value: number): [number, number, number] {
  if (colors.length === 1) return colors[0];
  const scaled = clamp01(value) * (colors.length - 1);
  const index = Math.min(colors.length - 2, Math.floor(scaled));
  const mix = scaled - index;
  const a = colors[index];
  const b = colors[index + 1];
  return [
    Math.round(THREE.MathUtils.lerp(a[0], b[0], mix)),
    Math.round(THREE.MathUtils.lerp(a[1], b[1], mix)),
    Math.round(THREE.MathUtils.lerp(a[2], b[2], mix)),
  ];
}

type ColorGradientStop = { offset: number; color: string };
type ColorGradientSpec = {
  type: 'linear' | 'radial';
  axis: [number, number];
  stops: ColorGradientStop[];
};

function parseRgba(value: string): [number, number, number] {
  const match = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(value);
  if (!match) return [138, 122, 95];
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

// Analytical per-pixel gradient sample. The extraction schema's colorGradient carries
// exact rgba(...) stop colors (see extract_part_color_recipe.py), so this samples the
// same trend directly in JS math rather than round-tripping through a Canvas 2D
// createLinearGradient/createRadialGradient object — same visual result, and it composes
// directly with the existing noise/height-correlated colorVariation blend below.
function sampleColorGradient(gradient: ColorGradientSpec, u: number, v: number): [number, number, number] {
  const stops = gradient.stops.length >= 2 ? gradient.stops : [{ offset: 0, color: 'rgba(138,122,95,1)' }, { offset: 1, color: 'rgba(138,122,95,1)' }];
  let t: number;
  if (gradient.type === 'radial') {
    const [cx, cy] = gradient.axis;
    const dx = u - cx;
    const dy = v - cy;
    const maxRadius = Math.max(0.001, Math.hypot(Math.max(cx, 1 - cx), Math.max(cy, 1 - cy)));
    t = clamp01(Math.hypot(dx, dy) / maxRadius);
  } else {
    const [ax, ay] = gradient.axis;
    const projection = (u - 0.5) * ax + (v - 0.5) * ay;
    const maxProjection = 0.5 * (Math.abs(ax) + Math.abs(ay)) || 0.5;
    t = clamp01(projection / maxProjection + 0.5);
  }
  const scaled = t * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.max(0, Math.floor(scaled)));
  const mix = scaled - index;
  const a = parseRgba(stops[index].color);
  const b = parseRgba(stops[index + 1].color);
  return [
    THREE.MathUtils.lerp(a[0], b[0], mix),
    THREE.MathUtils.lerp(a[1], b[1], mix),
    THREE.MathUtils.lerp(a[2], b[2], mix),
  ];
}

function writePixel(data: Uint8ClampedArray, offset: number, red: number, green: number, blue: number): void {
  data[offset] = Math.max(0, Math.min(255, Math.round(red)));
  data[offset + 1] = Math.max(0, Math.min(255, Math.round(green)));
  data[offset + 2] = Math.max(0, Math.min(255, Math.round(blue)));
  data[offset + 3] = 255;
}

function makeCanvas(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function createMapTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  spec: SculptMaterialSpec,
  options: ProceduralModelOptions,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  const projection = spec.textureProjection && typeof spec.textureProjection === 'object' ? spec.textureProjection : {};
  const repeat = Array.isArray(projection.repeat) ? projection.repeat : [2, 2];
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(
    typeof repeat[0] === 'number' ? repeat[0] : 2,
    typeof repeat[1] === 'number' ? repeat[1] : 2,
  );
  texture.anisotropy = Math.max(1, Math.round(options.textureAnisotropy ?? projection.anisotropy ?? 8));
  texture.needsUpdate = true;
  return texture;
}

type ProceduralTextureSet = {
  albedo: THREE.Texture;
  roughness: THREE.Texture;
  height: THREE.Texture;
  normal: THREE.Texture;
  ao: THREE.Texture;
  source: 'reference-pixel-extraction' | 'procedural';
};

function referenceMapUrl(spec: SculptMaterialSpec, channel: string): string | null {
  const reference = spec.referencePbr;
  if (!reference || typeof reference !== 'object') return null;
  if (reference.usable === false) return null;
  const confidence = typeof reference.confidence === 'number'
    ? reference.confidence
    : (typeof reference.estimatedFidelity === 'number' ? reference.estimatedFidelity : 0);
  const threshold = typeof reference.targetThreshold === 'number' ? reference.targetThreshold : 0.7;
  if (confidence < threshold) return null;
  const maps = reference.maps;
  if (!maps || typeof maps !== 'object') return null;
  const map = (maps as Record<string, unknown>)[channel];
  if (!map || typeof map !== 'object') return null;
  const record = map as Record<string, unknown>;
  const url = typeof record.url === 'string' && record.url.trim() ? record.url : record.path;
  return typeof url === 'string' && url.trim() ? url : null;
}

function createLoadedMapTexture(
  url: string,
  colorSpace: THREE.ColorSpace,
  spec: SculptMaterialSpec,
  options: ProceduralModelOptions,
): THREE.Texture {
  const texture = new THREE.TextureLoader().load(url);
  const projection = spec.textureProjection && typeof spec.textureProjection === 'object' ? spec.textureProjection : {};
  const repeat = Array.isArray(projection.repeat) ? projection.repeat : [1, 1];
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(
    typeof repeat[0] === 'number' ? repeat[0] : 1,
    typeof repeat[1] === 'number' ? repeat[1] : 1,
  );
  texture.anisotropy = Math.max(1, Math.round(options.textureAnisotropy ?? projection.anisotropy ?? 8));
  texture.needsUpdate = true;
  return texture;
}

function makeReferenceTextureSet(spec: SculptMaterialSpec, options: ProceduralModelOptions): ProceduralTextureSet | null {
  const albedo = referenceMapUrl(spec, 'albedo');
  const roughness = referenceMapUrl(spec, 'roughness');
  const height = referenceMapUrl(spec, 'height');
  const normal = referenceMapUrl(spec, 'normal');
  const ao = referenceMapUrl(spec, 'ao');
  if (!albedo || !roughness || !height || !normal || !ao) return null;
  return {
    albedo: createLoadedMapTexture(albedo, THREE.SRGBColorSpace, spec, options),
    roughness: createLoadedMapTexture(roughness, THREE.NoColorSpace, spec, options),
    height: createLoadedMapTexture(height, THREE.NoColorSpace, spec, options),
    normal: createLoadedMapTexture(normal, THREE.NoColorSpace, spec, options),
    ao: createLoadedMapTexture(ao, THREE.NoColorSpace, spec, options),
    source: 'reference-pixel-extraction',
  };
}

function makeProceduralTextureSet(
  id: string,
  spec: SculptMaterialSpec,
  options: ProceduralModelOptions,
): ProceduralTextureSet | null {
  if (typeof document === 'undefined') return null;
  const qualityFirst = (options.qualityPriority ?? 'reference-fidelity') === 'reference-fidelity';
  const requested = options.textureSize ?? spec.textureResolution;
  const requestedSize = typeof requested === 'number' && Number.isFinite(requested)
    ? requested
    : (qualityFirst ? 1024 : 512);
  const size = Math.max(256, Math.min(2048, 2 ** Math.round(Math.log2(requestedSize))));
  const canvases = {
    albedo: makeCanvas(size),
    roughness: makeCanvas(size),
    height: makeCanvas(size),
    normal: makeCanvas(size),
    ao: makeCanvas(size),
  };
  const contexts = {
    albedo: canvases.albedo.getContext('2d'),
    roughness: canvases.roughness.getContext('2d'),
    height: canvases.height.getContext('2d'),
    normal: canvases.normal.getContext('2d'),
    ao: canvases.ao.getContext('2d'),
  };
  if (!contexts.albedo || !contexts.roughness || !contexts.height || !contexts.normal || !contexts.ao) return null;
  const images = {
    albedo: contexts.albedo.createImageData(size, size),
    roughness: contexts.roughness.createImageData(size, size),
    height: contexts.height.createImageData(size, size),
    normal: contexts.normal.createImageData(size, size),
    ao: contexts.ao.createImageData(size, size),
  };
  const seed = hashString(id);
  const bands = surfaceBands(spec);
  const heightField = new Float32Array(size * size);
  const roughnessField = new Float32Array(size * size);
  const palette = materialPalette(spec);
  const fallback = typeof spec.baseColor === 'string' ? spec.baseColor : '#8A7A5F';
  const colors = (palette.length >= 2 ? palette : [fallback, '#6E614B', '#A08F70']).map(hexToRgb);
  const baseRoughness = clamp01(readLayerNumber(spec.roughness, ['base'], 0.76));
  const roughnessVariation = clamp01(readLayerNumber(spec.roughness, ['variation'], 0.18));
  const colorAmplitude = clamp01(readLayerNumber(spec.colorVariation, ['amplitude', 'variation'], 0.18));
  const heightCorrelation = clamp01(readLayerNumber(spec.colorVariation, ['heightCorrelation'], 0.3));
  const colorGradient: ColorGradientSpec | undefined = spec.colorGradient;
  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const index = y * size + x;
      const height = sampleSurface(u, v, bands, seed + 101);
      const roughNoise = sampleSurface(u, v, bands, seed + 7001);
      const colorNoise = sampleSurface(u, v, bands, seed + 15013);
      heightField[index] = height;
      roughnessField[index] = clamp01(baseRoughness + (roughNoise - 0.5) * roughnessVariation * 2);
      let color: [number, number, number];
      if (colorGradient) {
        // Evidence-derived spatial gradient (Plan 1.3 Workstream C) takes priority
        // over the noise-based palette blend below — it is a measured trend, not a guess.
        color = sampleColorGradient(colorGradient, u, v);
      } else {
        const paletteValue = clamp01(
          0.5 + (colorNoise - 0.5) * colorAmplitude * 2 + (height - 0.5) * heightCorrelation
        );
        color = mixPalette(colors, paletteValue);
      }
      writePixel(images.albedo.data, index * 4, color[0], color[1], color[2]);
    }
  }
  const normalStrength = Math.max(0.05, readLayerNumber(spec.normal, ['strength', 'amplitude'], 0.35));
  const aoStrength = clamp01(readLayerNumber(spec.ambientOcclusion, ['cavityStrength', 'strength'], 0.35));
  for (let y = 0; y < size; y += 1) {
    const up = ((y - 1 + size) % size) * size;
    const down = ((y + 1) % size) * size;
    for (let x = 0; x < size; x += 1) {
      const left = (x - 1 + size) % size;
      const right = (x + 1) % size;
      const index = y * size + x;
      const center = heightField[index];
      const dx = (heightField[y * size + right] - heightField[y * size + left]) * normalStrength * 6;
      const dy = (heightField[down + x] - heightField[up + x]) * normalStrength * 6;
      const inverseLength = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const normalX = -dx * inverseLength;
      const normalY = -dy * inverseLength;
      const normalZ = inverseLength;
      const neighborAverage = (
        heightField[y * size + left] + heightField[y * size + right]
        + heightField[up + x] + heightField[down + x]
      ) * 0.25;
      const cavity = Math.max(0, neighborAverage - center);
      const ao = clamp01(1 - aoStrength * (cavity * 12 + (1 - center) * 0.16));
      const offset = index * 4;
      const heightByte = center * 255;
      const roughnessByte = roughnessField[index] * 255;
      writePixel(images.height.data, offset, heightByte, heightByte, heightByte);
      writePixel(images.roughness.data, offset, roughnessByte, roughnessByte, roughnessByte);
      writePixel(
        images.normal.data, offset,
        (normalX * 0.5 + 0.5) * 255,
        (normalY * 0.5 + 0.5) * 255,
        (normalZ * 0.5 + 0.5) * 255,
      );
      writePixel(images.ao.data, offset, ao * 255, ao * 255, ao * 255);
    }
  }
  contexts.albedo.putImageData(images.albedo, 0, 0);
  contexts.roughness.putImageData(images.roughness, 0, 0);
  contexts.height.putImageData(images.height, 0, 0);
  contexts.normal.putImageData(images.normal, 0, 0);
  contexts.ao.putImageData(images.ao, 0, 0);
  return {
    albedo: createMapTexture(canvases.albedo, THREE.SRGBColorSpace, spec, options),
    roughness: createMapTexture(canvases.roughness, THREE.NoColorSpace, spec, options),
    height: createMapTexture(canvases.height, THREE.NoColorSpace, spec, options),
    normal: createMapTexture(canvases.normal, THREE.NoColorSpace, spec, options),
    ao: createMapTexture(canvases.ao, THREE.NoColorSpace, spec, options),
    source: 'procedural',
  };
}

function createSculptMaterial(id: string, spec: SculptMaterialSpec, options: ProceduralModelOptions): THREE.MeshPhysicalMaterial {
  const textures = makeReferenceTextureSet(spec, options) ?? makeProceduralTextureSet(id, spec, options);
  const material = new THREE.MeshPhysicalMaterial({
    // Base color is the calibrated material tint; maps add local variation rather than replacing it with white.
    color: new THREE.Color(typeof spec.baseColor === 'string' ? spec.baseColor : '#8A7A5F'),
    roughness: textures ? 1 : clamp01(readLayerNumber(spec.roughness, ['base'], 0.76)),
    metalness: clamp01(readLayerNumber(spec.metalness, ['base'], 0.0)),
    clearcoat: clamp01(readLayerNumber(spec.clearcoat, ['base', 'amount'], 0)),
    clearcoatRoughness: clamp01(readLayerNumber(spec.clearcoatRoughness, ['base'], 0.25)),
    transmission: clamp01(readLayerNumber(spec.transmission, ['base', 'amount'], 0)),
    ior: Math.max(1, readLayerNumber(spec.ior, ['base', 'value'], 1.5)),
    thickness: Math.max(0, readLayerNumber(spec.thickness, ['base', 'amount'], 0)),
    attenuationDistance: Math.max(0.001, readLayerNumber(spec.attenuationDistance, ['base', 'value'], Infinity)),
    attenuationColor: new THREE.Color(typeof spec.attenuationColor === 'string' ? spec.attenuationColor : '#ffffff'),
    sheen: clamp01(readLayerNumber(spec.sheen, ['base', 'amount'], 0)),
    sheenColor: new THREE.Color(typeof spec.sheenColor === 'string' ? spec.sheenColor : '#ffffff'),
    sheenRoughness: clamp01(readLayerNumber(spec.sheenRoughness, ['base'], 1.0)),
    iridescence: clamp01(readLayerNumber(spec.iridescence, ['base', 'amount'], 0)),
    iridescenceIOR: Math.max(1, readLayerNumber(spec.iridescenceIOR, ['base', 'value'], 1.3)),
    anisotropy: clamp01(readLayerNumber(spec.anisotropy, ['base', 'amount'], 0)),
    anisotropyRotation: readLayerNumber(spec.anisotropy, ['rotation'], 0),
    specularIntensity: clamp01(readLayerNumber(spec.specularIntensity, ['base'], 1.0)),
    specularColor: new THREE.Color(typeof spec.specularColor === 'string' ? spec.specularColor : '#ffffff'),
    emissive: new THREE.Color(typeof spec.emissive === 'string' ? spec.emissive : '#000000'),
    emissiveIntensity: Math.max(0, readLayerNumber(spec.emissiveIntensity, ['base'], 1.0)),
    opacity: clamp01(readLayerNumber(spec.opacity, ['base'], 1)),
    transparent: readLayerNumber(spec.transmission, ['base', 'amount'], 0) > 0 || readLayerNumber(spec.opacity, ['base'], 1) < 1,
    alphaTest: Math.max(0, readLayerNumber(spec.alpha, ['cutoff', 'alphaTest'], 0)),
    wireframe: options.wireframe ?? false,
    side: spec.doubleSided === true ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (textures) {
    material.map = textures.albedo;
    material.roughnessMap = textures.roughness;
    material.normalMap = textures.normal;
    material.normalScale.setScalar(Math.max(0.05, readLayerNumber(spec.normal, ['strength', 'amplitude'], 0.35)));
    material.aoMap = textures.ao;
    material.aoMap.channel = 0;
    material.aoMapIntensity = readLayerNumber(spec.ambientOcclusion, ['cavityStrength', 'strength'], 0.35);
    const bumpScale = Math.max(0, readLayerNumber(spec.bump, ['amplitude', 'strength'], 0));
    if (bumpScale > 0) {
      material.bumpMap = textures.height;
      material.bumpScale = bumpScale;
    }
    const displacementScale = Math.max(0, readLayerNumber(spec.displacement, ['amplitude', 'strength'], 0));
    if (displacementScale > 0) {
      material.displacementMap = textures.height;
      material.displacementScale = displacementScale;
      material.displacementBias = -displacementScale * 0.5;
    }
  }
  material.envMapIntensity = readLayerNumber(spec, ['envMapIntensity'], 0.8);
  material.userData.sculptMaterial = spec;
  material.userData.proceduralMapsIndependent = true;
  material.userData.pbrTextureSource = textures?.source ?? 'flat-fallback';
  material.userData.referencePbr = spec.referencePbr ?? null;
  material.needsUpdate = true;
  return material;
}

type AttachmentEndpoint = {
  start: THREE.Vector3;
  midpoint: THREE.Vector3;
  quaternion: THREE.Quaternion;
  length: number;
  baseRadius: number;
  endRadius: number;
};

function readVector3(value: unknown, fallback: [number, number, number]): THREE.Vector3 {
  if (Array.isArray(value) && value.length === 3 && value.every((item) => typeof item === 'number')) {
    return new THREE.Vector3(value[0], value[1], value[2]);
  }
  return new THREE.Vector3(fallback[0], fallback[1], fallback[2]);
}

function readNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function makeAttachmentEndpoint(attachment: unknown): AttachmentEndpoint | null {
  if (!attachment || typeof attachment !== 'object') return null;
  const record = attachment as Record<string, unknown>;
  const start = readVector3(record.localStart, [0, 0, 0]);
  const end = readVector3(record.localEnd, [0, 1, 0]);
  const delta = end.clone().sub(start);
  const length = delta.length();
  if (length <= 0.0001) return null;
  const direction = delta.clone().normalize();
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  const baseRadius = Math.max(0.005, readNumber(record.baseRadius, 0.06));
  const endRadius = Math.max(0.003, readNumber(record.endRadius, baseRadius * 0.55));
  return {
    start,
    midpoint: delta.multiplyScalar(0.5),
    quaternion,
    length,
    baseRadius,
    endRadius,
  };
}

// Generated from ObjectSculptSpec target: Naasut-inspired Greenland childcare facility
// Sculpt build pass: optimization-pass
// This factory is intentionally pass-gated. Finish browser screenshot review before unlocking deeper passes.
export function createNaasutInspiredGreenlandChildcareFacilityModel(options: ProceduralModelOptions = {}): THREE.Group {
  const root = new THREE.Group();
  root.name = "Naasut-inspired Greenland childcare facility";
  root.userData.reconstructionEvidence = {"itemFamily": null, "subtype": null, "componentAdapter": null, "route": null, "exactnessTier": null, "referenceCamera": {"solved": false, "fovDegrees": 40.0, "aspect": 1.0, "orientation": {"yaw": 0.0, "pitch": 0.0, "roll": 0.0}, "positionHint": [0.0, 0.0, 3.0], "note": "For likeness work, solve the reference camera (forge/stage1_intake/solve_camera_pose.py) so the review render aligns with the photo and the reference can be projected. Confirm by overlay review."}, "approximationNotes": []};

  const materialMap: Record<string, THREE.Material> = {};
  materialMap["coated-metal"] = createSculptMaterial(
    "coated-metal",
    {"id": "coated-metal", "name": "Building_Wall_Primary", "type": "standard", "shaderModel": "MeshStandardMaterial", "baseColor": "#1B1E22", "color": "#1B1E22", "albedo": {"dominant": "#1B1E22", "secondary": ["#050609", "#1B1E22", "#354047"]}, "colorVariation": {"palette": ["#050609", "#1B1E22", "#354047"], "pattern": "subtle-world-space-noise", "amplitude": 0.06, "heightCorrelation": 0.1}, "textureResolution": 2048, "textureProjection": {"mode": "box", "repeat": [3, 2], "anisotropy": 8, "texelDensityIntent": "stable world-scale architectural surface detail"}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.18, "role": "regional value and weathering variation"}, {"id": "meso", "frequency": 14.0, "amplitude": 0.09, "role": "boards, panels, joints, and shallow relief"}, {"id": "micro", "frequency": 64.0, "amplitude": 0.035, "role": "grazing-light highlight breakup"}], "roughness": {"base": 0.42, "variation": 0.14, "map": "independent-reference-or-procedural-field", "localResponse": "higher in seams and weathered contact zones"}, "metalness": {"base": 0.12, "variation": 0.0}, "normal": {"pattern": "independent-height-derived", "strength": 0.22, "scale": 24.0, "space": "tangent"}, "ambientOcclusion": {"cavityStrength": 0.25, "contactShadowBias": 0.35, "notes": "independent AO in seams and intersections"}, "wear": {"edgeWear": 0.02, "scratches": [], "chips": []}, "dirt": {"amount": 0.02, "cavityBias": 0.45, "color": "#25282A"}, "localOverrides": [{"id": "timber-and-metal-zones", "region": "fascias, piers, and deep opening surrounds", "albedo": "#1B1E22", "roughness": 0.42, "evidenceRef": "facade-zone"}, {"id": "panel-seams-and-fasteners", "region": "vertical panel module boundaries", "roughness": 0.5, "aoStrength": 0.28, "evidenceRef": "facade-zone"}], "shaderNotes": ["Use independent PBR channels; never reuse albedo as roughness, normal, height, or AO."], "referencePbr": {"version": "1", "sourceImage": "asset-sources/greenland-childcare/pbr-v2/coated-metal/source-albedo.png", "extractor": "img2threejs/extract_pbr_evidence.py", "method": "single-image reference-derived inference", "verdict": "pass", "usable": true, "confidence": 0.86, "estimatedFidelity": 0.86, "targetThreshold": 0.7, "hardLimit": "single-image PBR extraction is an estimate; 70%+ extraction confidence still needs render screenshot review", "maps": {"albedo": {"path": "asset-sources/greenland-childcare/pbr-v2/coated-metal/source-albedo.png", "url": "/building-models/greenland-childcare/pbr-v2/coated-metal/source-albedo.png", "channel": "albedo", "source": "reference-pixel-extraction"}, "roughness": {"path": "asset-sources/greenland-childcare/pbr-v2/coated-metal/maps/coated-metal_roughness.png", "url": "/building-models/greenland-childcare/pbr-v2/coated-metal/maps/coated-metal_roughness.png", "channel": "roughness", "source": "reference-pixel-extraction"}, "height": {"path": "asset-sources/greenland-childcare/pbr-v2/coated-metal/maps/coated-metal_height.png", "url": "/building-models/greenland-childcare/pbr-v2/coated-metal/maps/coated-metal_height.png", "channel": "height", "source": "reference-pixel-extraction"}, "normal": {"path": "asset-sources/greenland-childcare/pbr-v2/coated-metal/maps/coated-metal_normal.png", "url": "/building-models/greenland-childcare/pbr-v2/coated-metal/maps/coated-metal_normal.png", "channel": "normal", "source": "reference-pixel-extraction"}, "ao": {"path": "asset-sources/greenland-childcare/pbr-v2/coated-metal/maps/coated-metal_ao.png", "url": "/building-models/greenland-childcare/pbr-v2/coated-metal/maps/coated-metal_ao.png", "channel": "ao", "source": "reference-pixel-extraction"}}}},
    options
  );
  materialMap["timber"] = createSculptMaterial(
    "timber",
    {"id": "timber", "name": "Building_Wall_Secondary", "type": "standard", "shaderModel": "MeshStandardMaterial", "baseColor": "#8B7160", "color": "#8B7160", "albedo": {"dominant": "#8B7160", "secondary": ["#5A624E", "#8B7160", "#CFBBAA"]}, "colorVariation": {"palette": ["#5A624E", "#8B7160", "#CFBBAA"], "pattern": "subtle-world-space-noise", "amplitude": 0.06, "heightCorrelation": 0.1}, "textureResolution": 2048, "textureProjection": {"mode": "box", "repeat": [3, 12], "anisotropy": 8, "texelDensityIntent": "stable world-scale architectural surface detail"}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.18, "role": "regional value and weathering variation"}, {"id": "meso", "frequency": 14.0, "amplitude": 0.09, "role": "boards, panels, joints, and shallow relief"}, {"id": "micro", "frequency": 64.0, "amplitude": 0.035, "role": "grazing-light highlight breakup"}], "roughness": {"base": 0.72, "variation": 0.18, "map": "independent-reference-or-procedural-field", "localResponse": "higher in seams and weathered contact zones"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "horizontal-board-grain", "strength": 0.32, "scale": 24.0, "space": "tangent"}, "ambientOcclusion": {"cavityStrength": 0.25, "contactShadowBias": 0.35, "notes": "independent AO in seams and intersections"}, "wear": {"edgeWear": 0.08, "scratches": [], "chips": []}, "dirt": {"amount": 0.06, "cavityBias": 0.45, "color": "#25282A"}, "localOverrides": [{"id": "board-courses", "region": "horizontal facade boards", "roughness": 0.78, "lineSpacingMeters": 0.16, "evidenceRef": "facade-zone"}], "shaderNotes": ["Use independent PBR channels; never reuse albedo as roughness, normal, height, or AO."], "referencePbr": {"version": "1", "sourceImage": "asset-sources/greenland-childcare/pbr-v2/timber/source-albedo.png", "extractor": "img2threejs/extract_pbr_evidence.py", "method": "single-image reference-derived inference", "verdict": "pass", "usable": true, "confidence": 0.86, "estimatedFidelity": 0.86, "targetThreshold": 0.7, "hardLimit": "single-image PBR extraction is an estimate; 70%+ extraction confidence still needs render screenshot review", "maps": {"albedo": {"path": "asset-sources/greenland-childcare/pbr-v2/timber/source-albedo.png", "url": "/building-models/greenland-childcare/pbr-v2/timber/source-albedo.png", "channel": "albedo", "source": "reference-pixel-extraction"}, "roughness": {"path": "asset-sources/greenland-childcare/pbr-v2/timber/maps/timber_roughness.png", "url": "/building-models/greenland-childcare/pbr-v2/timber/maps/timber_roughness.png", "channel": "roughness", "source": "reference-pixel-extraction"}, "height": {"path": "asset-sources/greenland-childcare/pbr-v2/timber/maps/timber_height.png", "url": "/building-models/greenland-childcare/pbr-v2/timber/maps/timber_height.png", "channel": "height", "source": "reference-pixel-extraction"}, "normal": {"path": "asset-sources/greenland-childcare/pbr-v2/timber/maps/timber_normal.png", "url": "/building-models/greenland-childcare/pbr-v2/timber/maps/timber_normal.png", "channel": "normal", "source": "reference-pixel-extraction"}, "ao": {"path": "asset-sources/greenland-childcare/pbr-v2/timber/maps/timber_ao.png", "url": "/building-models/greenland-childcare/pbr-v2/timber/maps/timber_ao.png", "channel": "ao", "source": "reference-pixel-extraction"}}}},
    options
  );
  materialMap["roof"] = createSculptMaterial(
    "roof",
    {"id": "roof", "name": "Building_Roof", "type": "standard", "shaderModel": "MeshStandardMaterial", "baseColor": "#2A323B", "color": "#2A323B", "albedo": {"dominant": "#2A323B", "secondary": ["#11161B", "#2A323B", "#5E6E80"]}, "colorVariation": {"palette": ["#11161B", "#2A323B", "#5E6E80"], "pattern": "subtle-world-space-noise", "amplitude": 0.06, "heightCorrelation": 0.1}, "textureResolution": 2048, "textureProjection": {"mode": "box", "repeat": [4, 1], "anisotropy": 8, "texelDensityIntent": "stable world-scale architectural surface detail"}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.18, "role": "regional value and weathering variation"}, {"id": "meso", "frequency": 14.0, "amplitude": 0.09, "role": "boards, panels, joints, and shallow relief"}, {"id": "micro", "frequency": 64.0, "amplitude": 0.035, "role": "grazing-light highlight breakup"}], "roughness": {"base": 0.34, "variation": 0.12, "map": "independent-reference-or-procedural-field", "localResponse": "higher in seams and weathered contact zones"}, "metalness": {"base": 0.28, "variation": 0.0}, "normal": {"pattern": "standing-seam-directional", "strength": 0.34, "scale": 24.0, "space": "tangent"}, "ambientOcclusion": {"cavityStrength": 0.25, "contactShadowBias": 0.35, "notes": "independent AO in seams and intersections"}, "wear": {"edgeWear": 0.02, "scratches": [], "chips": []}, "dirt": {"amount": 0.02, "cavityBias": 0.45, "color": "#25282A"}, "localOverrides": [{"id": "eave-weathering", "region": "lower 0.3 m of roof planes", "roughness": 0.46, "dirtAmount": 0.08, "streak": "downslope", "evidenceRef": "roof-zone"}], "shaderNotes": ["Use independent PBR channels; never reuse albedo as roughness, normal, height, or AO."], "referencePbr": {"version": "1", "sourceImage": "asset-sources/greenland-childcare/pbr-v2/roof/source-albedo.png", "extractor": "img2threejs/extract_pbr_evidence.py", "method": "single-image reference-derived inference", "verdict": "pass", "usable": true, "confidence": 0.86, "estimatedFidelity": 0.86, "targetThreshold": 0.7, "hardLimit": "single-image PBR extraction is an estimate; 70%+ extraction confidence still needs render screenshot review", "maps": {"albedo": {"path": "asset-sources/greenland-childcare/pbr-v2/roof/source-albedo.png", "url": "/building-models/greenland-childcare/pbr-v2/roof/source-albedo.png", "channel": "albedo", "source": "reference-pixel-extraction"}, "roughness": {"path": "asset-sources/greenland-childcare/pbr-v2/roof/maps/roof_roughness.png", "url": "/building-models/greenland-childcare/pbr-v2/roof/maps/roof_roughness.png", "channel": "roughness", "source": "reference-pixel-extraction"}, "height": {"path": "asset-sources/greenland-childcare/pbr-v2/roof/maps/roof_height.png", "url": "/building-models/greenland-childcare/pbr-v2/roof/maps/roof_height.png", "channel": "height", "source": "reference-pixel-extraction"}, "normal": {"path": "asset-sources/greenland-childcare/pbr-v2/roof/maps/roof_normal.png", "url": "/building-models/greenland-childcare/pbr-v2/roof/maps/roof_normal.png", "channel": "normal", "source": "reference-pixel-extraction"}, "ao": {"path": "asset-sources/greenland-childcare/pbr-v2/roof/maps/roof_ao.png", "url": "/building-models/greenland-childcare/pbr-v2/roof/maps/roof_ao.png", "channel": "ao", "source": "reference-pixel-extraction"}}}},
    options
  );
  materialMap["deck"] = createSculptMaterial(
    "deck",
    {"id": "deck", "name": "Building_Deck", "type": "standard", "shaderModel": "MeshStandardMaterial", "baseColor": "#948680", "color": "#948680", "albedo": {"dominant": "#948680", "secondary": ["#534743", "#948680", "#C0B7B2"]}, "colorVariation": {"palette": ["#534743", "#948680", "#C0B7B2"], "pattern": "subtle-world-space-noise", "amplitude": 0.06, "heightCorrelation": 0.1}, "textureResolution": 2048, "textureProjection": {"mode": "box", "repeat": [6, 2], "anisotropy": 8, "texelDensityIntent": "stable world-scale architectural surface detail"}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.18, "role": "regional value and weathering variation"}, {"id": "meso", "frequency": 14.0, "amplitude": 0.09, "role": "boards, panels, joints, and shallow relief"}, {"id": "micro", "frequency": 64.0, "amplitude": 0.035, "role": "grazing-light highlight breakup"}], "roughness": {"base": 0.82, "variation": 0.18, "map": "independent-reference-or-procedural-field", "localResponse": "higher in seams and weathered contact zones"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "weathered-linear-boards", "strength": 0.3, "scale": 24.0, "space": "tangent"}, "ambientOcclusion": {"cavityStrength": 0.25, "contactShadowBias": 0.35, "notes": "independent AO in seams and intersections"}, "wear": {"edgeWear": 0.12, "scratches": [], "chips": []}, "dirt": {"amount": 0.08, "cavityBias": 0.45, "color": "#25282A"}, "localOverrides": [{"id": "step-edge-wear", "region": "deck and step nosings", "roughness": 0.7, "fadedMask": 0.18, "evidenceRef": "deck-zone"}], "shaderNotes": ["Use independent PBR channels; never reuse albedo as roughness, normal, height, or AO."], "referencePbr": {"version": "1", "sourceImage": "asset-sources/greenland-childcare/pbr-v2/deck/source-albedo.png", "extractor": "img2threejs/extract_pbr_evidence.py", "method": "single-image reference-derived inference", "verdict": "pass", "usable": true, "confidence": 0.86, "estimatedFidelity": 0.86, "targetThreshold": 0.7, "hardLimit": "single-image PBR extraction is an estimate; 70%+ extraction confidence still needs render screenshot review", "maps": {"albedo": {"path": "asset-sources/greenland-childcare/pbr-v2/deck/source-albedo.png", "url": "/building-models/greenland-childcare/pbr-v2/deck/source-albedo.png", "channel": "albedo", "source": "reference-pixel-extraction"}, "roughness": {"path": "asset-sources/greenland-childcare/pbr-v2/deck/maps/deck_roughness.png", "url": "/building-models/greenland-childcare/pbr-v2/deck/maps/deck_roughness.png", "channel": "roughness", "source": "reference-pixel-extraction"}, "height": {"path": "asset-sources/greenland-childcare/pbr-v2/deck/maps/deck_height.png", "url": "/building-models/greenland-childcare/pbr-v2/deck/maps/deck_height.png", "channel": "height", "source": "reference-pixel-extraction"}, "normal": {"path": "asset-sources/greenland-childcare/pbr-v2/deck/maps/deck_normal.png", "url": "/building-models/greenland-childcare/pbr-v2/deck/maps/deck_normal.png", "channel": "normal", "source": "reference-pixel-extraction"}, "ao": {"path": "asset-sources/greenland-childcare/pbr-v2/deck/maps/deck_ao.png", "url": "/building-models/greenland-childcare/pbr-v2/deck/maps/deck_ao.png", "channel": "ao", "source": "reference-pixel-extraction"}}}},
    options
  );
  materialMap["glass"] = createSculptMaterial(
    "glass",
    {"id": "glass", "name": "Building_Glass", "type": "standard", "shaderModel": "MeshPhysicalMaterial", "baseColor": "#487087", "color": "#487087", "albedo": {"dominant": "#487087", "secondary": ["#171A1D", "#487087", "#809B9D"]}, "colorVariation": {"palette": ["#171A1D", "#487087", "#809B9D"], "pattern": "subtle-world-space-noise", "amplitude": 0.06, "heightCorrelation": 0.1}, "textureResolution": 2048, "textureProjection": {"mode": "uv", "repeat": [1, 1], "anisotropy": 8, "texelDensityIntent": "stable world-scale architectural surface detail"}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.18, "role": "regional value and weathering variation"}, {"id": "meso", "frequency": 14.0, "amplitude": 0.09, "role": "boards, panels, joints, and shallow relief"}, {"id": "micro", "frequency": 64.0, "amplitude": 0.035, "role": "grazing-light highlight breakup"}], "roughness": {"base": 0.12, "variation": 0.04, "map": "independent-reference-or-procedural-field", "localResponse": "higher in seams and weathered contact zones"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "independent-height-derived", "strength": 0.03, "scale": 24.0, "space": "tangent"}, "ambientOcclusion": {"cavityStrength": 0.25, "contactShadowBias": 0.35, "notes": "independent AO in seams and intersections"}, "wear": {"edgeWear": 0.02, "scratches": [], "chips": []}, "dirt": {"amount": 0.02, "cavityBias": 0.45, "color": "#25282A"}, "localOverrides": [{"id": "sky-and-building-reflections", "region": "courtyard glazing", "roughness": 0.08, "evidenceRef": "facade-zone"}], "shaderNotes": ["Use independent PBR channels; never reuse albedo as roughness, normal, height, or AO."], "referencePbr": {"version": "1", "sourceImage": "asset-sources/greenland-childcare/material-zones/glass.png", "extractor": "img2threejs/extract_pbr_evidence.py", "method": "single-image reference-derived inference", "verdict": "pass", "usable": true, "confidence": 0.86, "estimatedFidelity": 0.86, "targetThreshold": 0.7, "hardLimit": "single-image PBR extraction is an estimate; 70%+ extraction confidence still needs render screenshot review", "maps": {"albedo": {"path": "asset-sources/greenland-childcare/pbr/glass/glass_albedo.png", "url": "/building-models/greenland-childcare/pbr/glass/glass_albedo.png", "channel": "albedo", "source": "reference-pixel-extraction"}, "roughness": {"path": "asset-sources/greenland-childcare/pbr/glass/glass_roughness.png", "url": "/building-models/greenland-childcare/pbr/glass/glass_roughness.png", "channel": "roughness", "source": "reference-pixel-extraction"}, "height": {"path": "asset-sources/greenland-childcare/pbr/glass/glass_height.png", "url": "/building-models/greenland-childcare/pbr/glass/glass_height.png", "channel": "height", "source": "reference-pixel-extraction"}, "normal": {"path": "asset-sources/greenland-childcare/pbr/glass/glass_normal.png", "url": "/building-models/greenland-childcare/pbr/glass/glass_normal.png", "channel": "normal", "source": "reference-pixel-extraction"}, "ao": {"path": "asset-sources/greenland-childcare/pbr/glass/glass_ao.png", "url": "/building-models/greenland-childcare/pbr/glass/glass_ao.png", "channel": "ao", "source": "reference-pixel-extraction"}}}, "transparent": true, "opacity": 0.48, "transmission": 0.32},
    options
  );
  materialMap["galvanized"] = createSculptMaterial(
    "galvanized",
    {"id": "galvanized", "name": "Building_Roof_Safety", "type": "standard", "shaderModel": "MeshStandardMaterial", "baseColor": "#A7B0B6", "color": "#A7B0B6", "albedo": {"dominant": "#A7B0B6", "secondary": ["#7D888F", "#A7B0B6", "#D4DADF"]}, "colorVariation": {"palette": ["#7D888F", "#A7B0B6", "#D4DADF"], "pattern": "subtle-world-space-noise", "amplitude": 0.06, "heightCorrelation": 0.1}, "textureResolution": 2048, "textureProjection": {"mode": "box", "repeat": [2.0, 2.0], "anisotropy": 8, "texelDensityIntent": "stable world-scale architectural surface detail"}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.18, "role": "regional value and weathering variation"}, {"id": "meso", "frequency": 14.0, "amplitude": 0.09, "role": "boards, panels, joints, and shallow relief"}, {"id": "micro", "frequency": 64.0, "amplitude": 0.035, "role": "grazing-light highlight breakup"}], "roughness": {"base": 0.3, "variation": 0.05, "map": "independent-reference-or-procedural-field", "localResponse": "higher in seams and weathered contact zones"}, "metalness": {"base": 0.82, "variation": 0.0}, "normal": {"pattern": "independent-height-derived", "strength": 0.04, "scale": 24.0, "space": "tangent"}, "ambientOcclusion": {"cavityStrength": 0.25, "contactShadowBias": 0.35, "notes": "independent AO in seams and intersections"}, "wear": {"edgeWear": 0.02, "scratches": [], "chips": []}, "dirt": {"amount": 0.02, "cavityBias": 0.45, "color": "#25282A"}, "localOverrides": [{"id": "rail-contact-darkening", "region": "stanchion intersections", "aoStrength": 0.3, "evidenceRef": "roof-zone"}], "shaderNotes": ["Use independent PBR channels; never reuse albedo as roughness, normal, height, or AO."], "qualityTier": "utility"},
    options
  );
  materialMap["concrete"] = createSculptMaterial(
    "concrete",
    {"id": "concrete", "name": "Building_Foundation", "type": "standard", "shaderModel": "MeshStandardMaterial", "baseColor": "#70767A", "color": "#70767A", "albedo": {"dominant": "#70767A", "secondary": ["#565B5E", "#70767A", "#8E9497"]}, "colorVariation": {"palette": ["#565B5E", "#70767A", "#8E9497"], "pattern": "subtle-world-space-noise", "amplitude": 0.06, "heightCorrelation": 0.1}, "textureResolution": 2048, "textureProjection": {"mode": "box", "repeat": [2.0, 2.0], "anisotropy": 8, "texelDensityIntent": "stable world-scale architectural surface detail"}, "surfaceFrequencyBands": [{"id": "macro", "frequency": 2.0, "amplitude": 0.18, "role": "regional value and weathering variation"}, {"id": "meso", "frequency": 14.0, "amplitude": 0.09, "role": "boards, panels, joints, and shallow relief"}, {"id": "micro", "frequency": 64.0, "amplitude": 0.035, "role": "grazing-light highlight breakup"}], "roughness": {"base": 0.9, "variation": 0.08, "map": "independent-reference-or-procedural-field", "localResponse": "higher in seams and weathered contact zones"}, "metalness": {"base": 0.0, "variation": 0.0}, "normal": {"pattern": "independent-height-derived", "strength": 0.22, "scale": 24.0, "space": "tangent"}, "ambientOcclusion": {"cavityStrength": 0.25, "contactShadowBias": 0.35, "notes": "independent AO in seams and intersections"}, "wear": {"edgeWear": 0.02, "scratches": [], "chips": []}, "dirt": {"amount": 0.02, "cavityBias": 0.45, "color": "#25282A"}, "localOverrides": [{"id": "ground-contact-stain", "region": "lower plinth edge", "dirtAmount": 0.12, "cavityBias": 0.7, "evidenceRef": "facade-zone"}], "shaderNotes": ["Use independent PBR channels; never reuse albedo as roughness, normal, height, or AO."], "qualityTier": "utility"},
    options
  );

  const nodes: Record<string, THREE.Object3D> = { root };
  const meshes: Record<string, THREE.Mesh> = {};
  const sockets: Record<string, THREE.Object3D> = {};
  const colliders: Record<string, unknown> = {};
  const destructionGroups: Record<string, THREE.Object3D[]> = {};

  const attachment_campus_foundation_0 = null;
  const endpoint_campus_foundation_0 = makeAttachmentEndpoint(attachment_campus_foundation_0);
  const node_campus_foundation_0 = new THREE.Group();
  node_campus_foundation_0.name = "Campus foundation and courtyard plinth__pivot";
  if (endpoint_campus_foundation_0) {
    node_campus_foundation_0.position.copy(endpoint_campus_foundation_0.start);
    node_campus_foundation_0.rotation.set(0, 0, 0);
    node_campus_foundation_0.scale.set(1, 1, 1);
  } else {
    node_campus_foundation_0.position.set(0.0, 0.225, 0.0);
    node_campus_foundation_0.rotation.set(0.0, 0.0, 0.0);
    node_campus_foundation_0.scale.set(34.0, 0.45, 24.0);
  }
  node_campus_foundation_0.userData.sculptComponent = {"id": "campus-foundation", "name": "Campus foundation and courtyard plinth", "level": "macro", "role": "static-part", "importance": 0.72, "confidence": 0.62, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A rigid stepped concrete base is visible below the timber deck and connected wings.", "geometryDescriptor": {"topologyIntent": "A rigid stepped concrete base is visible below the timber deck and connected wings.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 34, "height": 0.45, "depth": 24, "units": "meters", "confidence": 0.68}, "transform": {"position": [0, 0.225, 0], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "campus-foundation", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "concrete"}}, "material": "concrete", "materialLayers": ["concrete"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(112, 118, 122, 1.0)", "secondaryAlbedo": "rgba(142, 148, 151, 1.0)", "materialClass": "stone", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "plinth-step", "type": "seam", "placement": "courtyard perimeter", "geometryEffect": "0.2 m height transition", "confidence": 0.7}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_campus_foundation_0.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "campus-foundation", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "concrete"}};
  (nodes["root"] ?? root).add(node_campus_foundation_0);
  nodes["campus-foundation"] = node_campus_foundation_0;
  const mesh_campus_foundation_0Geometry = endpoint_campus_foundation_0
    ? new THREE.CylinderGeometry(endpoint_campus_foundation_0.endRadius, endpoint_campus_foundation_0.baseRadius, endpoint_campus_foundation_0.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_campus_foundation_0 = new THREE.Mesh(
    mesh_campus_foundation_0Geometry,
    materialMap["concrete"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_campus_foundation_0.name = "Campus foundation and courtyard plinth";
  if (endpoint_campus_foundation_0) {
    mesh_campus_foundation_0.position.copy(endpoint_campus_foundation_0.midpoint);
    mesh_campus_foundation_0.quaternion.copy(endpoint_campus_foundation_0.quaternion);
  }
  mesh_campus_foundation_0.castShadow = options.castShadow ?? true;
  mesh_campus_foundation_0.receiveShadow = options.receiveShadow ?? true;
  mesh_campus_foundation_0.userData.sculptComponent = {"id": "campus-foundation", "name": "Campus foundation and courtyard plinth", "level": "macro", "role": "static-part", "importance": 0.72, "confidence": 0.62, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A rigid stepped concrete base is visible below the timber deck and connected wings.", "geometryDescriptor": {"topologyIntent": "A rigid stepped concrete base is visible below the timber deck and connected wings.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 34, "height": 0.45, "depth": 24, "units": "meters", "confidence": 0.68}, "transform": {"position": [0, 0.225, 0], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "campus-foundation", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "concrete"}}, "material": "concrete", "materialLayers": ["concrete"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(112, 118, 122, 1.0)", "secondaryAlbedo": "rgba(142, 148, 151, 1.0)", "materialClass": "stone", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "plinth-step", "type": "seam", "placement": "courtyard perimeter", "geometryEffect": "0.2 m height transition", "confidence": 0.7}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_campus_foundation_0.add(mesh_campus_foundation_0);
  meshes["campus-foundation"] = mesh_campus_foundation_0;
  colliders["campus-foundation"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["campus-foundation"] ??= [];
  destructionGroups["campus-foundation"].push(node_campus_foundation_0);

  const attachment_foreground_classroom_wing_1 = null;
  const endpoint_foreground_classroom_wing_1 = makeAttachmentEndpoint(attachment_foreground_classroom_wing_1);
  const node_foreground_classroom_wing_1 = new THREE.Group();
  node_foreground_classroom_wing_1.name = "Long low courtyard classroom wing__pivot";
  if (endpoint_foreground_classroom_wing_1) {
    node_foreground_classroom_wing_1.position.copy(endpoint_foreground_classroom_wing_1.start);
    node_foreground_classroom_wing_1.rotation.set(0, 0, 0);
    node_foreground_classroom_wing_1.scale.set(1, 1, 1);
  } else {
    node_foreground_classroom_wing_1.position.set(2.0, 2.0, 7.5);
    node_foreground_classroom_wing_1.rotation.set(0.0, 0.0, 0.0);
    node_foreground_classroom_wing_1.scale.set(27.0, 3.5, 4.8);
  }
  node_foreground_classroom_wing_1.userData.sculptComponent = {"id": "foreground-classroom-wing", "name": "Long low courtyard classroom wing", "level": "macro", "role": "static-part", "importance": 1.0, "confidence": 0.82, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "The photographed primary mass is a long rigid rectilinear one-storey wing.", "geometryDescriptor": {"topologyIntent": "The photographed primary mass is a long rigid rectilinear one-storey wing.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 27, "height": 3.5, "depth": 4.8, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 2.0, 7.5], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "foreground-classroom-wing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}}, "material": "coated-metal", "materialLayers": ["coated-metal"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(27, 30, 34, 1.0)", "secondaryAlbedo": "rgba(53, 64, 71, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_foreground_classroom_wing_1.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "foreground-classroom-wing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}};
  (nodes["root"] ?? root).add(node_foreground_classroom_wing_1);
  nodes["foreground-classroom-wing"] = node_foreground_classroom_wing_1;
  const mesh_foreground_classroom_wing_1Geometry = endpoint_foreground_classroom_wing_1
    ? new THREE.CylinderGeometry(endpoint_foreground_classroom_wing_1.endRadius, endpoint_foreground_classroom_wing_1.baseRadius, endpoint_foreground_classroom_wing_1.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_foreground_classroom_wing_1 = new THREE.Mesh(
    mesh_foreground_classroom_wing_1Geometry,
    materialMap["coated-metal"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_foreground_classroom_wing_1.name = "Long low courtyard classroom wing";
  if (endpoint_foreground_classroom_wing_1) {
    mesh_foreground_classroom_wing_1.position.copy(endpoint_foreground_classroom_wing_1.midpoint);
    mesh_foreground_classroom_wing_1.quaternion.copy(endpoint_foreground_classroom_wing_1.quaternion);
  }
  mesh_foreground_classroom_wing_1.castShadow = options.castShadow ?? true;
  mesh_foreground_classroom_wing_1.receiveShadow = options.receiveShadow ?? true;
  mesh_foreground_classroom_wing_1.userData.sculptComponent = {"id": "foreground-classroom-wing", "name": "Long low courtyard classroom wing", "level": "macro", "role": "static-part", "importance": 1.0, "confidence": 0.82, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "The photographed primary mass is a long rigid rectilinear one-storey wing.", "geometryDescriptor": {"topologyIntent": "The photographed primary mass is a long rigid rectilinear one-storey wing.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 27, "height": 3.5, "depth": 4.8, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 2.0, 7.5], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "foreground-classroom-wing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}}, "material": "coated-metal", "materialLayers": ["coated-metal"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(27, 30, 34, 1.0)", "secondaryAlbedo": "rgba(53, 64, 71, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_foreground_classroom_wing_1.add(mesh_foreground_classroom_wing_1);
  meshes["foreground-classroom-wing"] = mesh_foreground_classroom_wing_1;
  colliders["foreground-classroom-wing"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["foreground-classroom-wing"] ??= [];
  destructionGroups["foreground-classroom-wing"].push(node_foreground_classroom_wing_1);

  const attachment_rear_two_storey_wing_2 = null;
  const endpoint_rear_two_storey_wing_2 = makeAttachmentEndpoint(attachment_rear_two_storey_wing_2);
  const node_rear_two_storey_wing_2 = new THREE.Group();
  node_rear_two_storey_wing_2.name = "Rear two-storey learning wing__pivot";
  if (endpoint_rear_two_storey_wing_2) {
    node_rear_two_storey_wing_2.position.copy(endpoint_rear_two_storey_wing_2.start);
    node_rear_two_storey_wing_2.rotation.set(0, 0, 0);
    node_rear_two_storey_wing_2.scale.set(1, 1, 1);
  } else {
    node_rear_two_storey_wing_2.position.set(-5.5, 2.85, -6.3);
    node_rear_two_storey_wing_2.rotation.set(0.0, 0.0, 0.0);
    node_rear_two_storey_wing_2.scale.set(17.0, 4.8, 5.0);
  }
  node_rear_two_storey_wing_2.userData.sculptComponent = {"id": "rear-two-storey-wing", "name": "Rear two-storey learning wing", "level": "macro", "role": "static-part", "importance": 0.92, "confidence": 0.72, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A rigid two-level rear volume is visible across the courtyard behind the lower wing.", "geometryDescriptor": {"topologyIntent": "A rigid two-level rear volume is visible across the courtyard behind the lower wing.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 17, "height": 4.8, "depth": 5.0, "units": "meters", "confidence": 0.68}, "transform": {"position": [-5.5, 2.85, -6.3], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-two-storey-wing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "timber"}}, "material": "timber", "materialLayers": ["timber"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(139, 113, 96, 1.0)", "secondaryAlbedo": "rgba(207, 187, 170, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_rear_two_storey_wing_2.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-two-storey-wing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "timber"}};
  (nodes["root"] ?? root).add(node_rear_two_storey_wing_2);
  nodes["rear-two-storey-wing"] = node_rear_two_storey_wing_2;
  const mesh_rear_two_storey_wing_2Geometry = endpoint_rear_two_storey_wing_2
    ? new THREE.CylinderGeometry(endpoint_rear_two_storey_wing_2.endRadius, endpoint_rear_two_storey_wing_2.baseRadius, endpoint_rear_two_storey_wing_2.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_rear_two_storey_wing_2 = new THREE.Mesh(
    mesh_rear_two_storey_wing_2Geometry,
    materialMap["timber"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_rear_two_storey_wing_2.name = "Rear two-storey learning wing";
  if (endpoint_rear_two_storey_wing_2) {
    mesh_rear_two_storey_wing_2.position.copy(endpoint_rear_two_storey_wing_2.midpoint);
    mesh_rear_two_storey_wing_2.quaternion.copy(endpoint_rear_two_storey_wing_2.quaternion);
  }
  mesh_rear_two_storey_wing_2.castShadow = options.castShadow ?? true;
  mesh_rear_two_storey_wing_2.receiveShadow = options.receiveShadow ?? true;
  mesh_rear_two_storey_wing_2.userData.sculptComponent = {"id": "rear-two-storey-wing", "name": "Rear two-storey learning wing", "level": "macro", "role": "static-part", "importance": 0.92, "confidence": 0.72, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A rigid two-level rear volume is visible across the courtyard behind the lower wing.", "geometryDescriptor": {"topologyIntent": "A rigid two-level rear volume is visible across the courtyard behind the lower wing.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 17, "height": 4.8, "depth": 5.0, "units": "meters", "confidence": 0.68}, "transform": {"position": [-5.5, 2.85, -6.3], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-two-storey-wing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "timber"}}, "material": "timber", "materialLayers": ["timber"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(139, 113, 96, 1.0)", "secondaryAlbedo": "rgba(207, 187, 170, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_rear_two_storey_wing_2.add(mesh_rear_two_storey_wing_2);
  meshes["rear-two-storey-wing"] = mesh_rear_two_storey_wing_2;
  colliders["rear-two-storey-wing"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["rear-two-storey-wing"] ??= [];
  destructionGroups["rear-two-storey-wing"].push(node_rear_two_storey_wing_2);

  const attachment_return_wing_3 = null;
  const endpoint_return_wing_3 = makeAttachmentEndpoint(attachment_return_wing_3);
  const node_return_wing_3 = new THREE.Group();
  node_return_wing_3.name = "Courtyard return wing__pivot";
  if (endpoint_return_wing_3) {
    node_return_wing_3.position.copy(endpoint_return_wing_3.start);
    node_return_wing_3.rotation.set(0, 0, 0);
    node_return_wing_3.scale.set(1, 1, 1);
  } else {
    node_return_wing_3.position.set(-15.0, 2.0, 1.0);
    node_return_wing_3.rotation.set(0.0, 0.0, 0.0);
    node_return_wing_3.scale.set(5.2, 3.5, 15.0);
  }
  node_return_wing_3.userData.sculptComponent = {"id": "return-wing", "name": "Courtyard return wing", "level": "macro", "role": "static-part", "importance": 0.88, "confidence": 0.66, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A rigid perpendicular wing closes the photographed left side of the courtyard.", "geometryDescriptor": {"topologyIntent": "A rigid perpendicular wing closes the photographed left side of the courtyard.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 5.2, "height": 3.5, "depth": 15, "units": "meters", "confidence": 0.68}, "transform": {"position": [-15, 2.0, 1], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "return-wing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}}, "material": "coated-metal", "materialLayers": ["coated-metal"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(27, 30, 34, 1.0)", "secondaryAlbedo": "rgba(53, 64, 71, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_return_wing_3.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "return-wing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}};
  (nodes["root"] ?? root).add(node_return_wing_3);
  nodes["return-wing"] = node_return_wing_3;
  const mesh_return_wing_3Geometry = endpoint_return_wing_3
    ? new THREE.CylinderGeometry(endpoint_return_wing_3.endRadius, endpoint_return_wing_3.baseRadius, endpoint_return_wing_3.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_return_wing_3 = new THREE.Mesh(
    mesh_return_wing_3Geometry,
    materialMap["coated-metal"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_return_wing_3.name = "Courtyard return wing";
  if (endpoint_return_wing_3) {
    mesh_return_wing_3.position.copy(endpoint_return_wing_3.midpoint);
    mesh_return_wing_3.quaternion.copy(endpoint_return_wing_3.quaternion);
  }
  mesh_return_wing_3.castShadow = options.castShadow ?? true;
  mesh_return_wing_3.receiveShadow = options.receiveShadow ?? true;
  mesh_return_wing_3.userData.sculptComponent = {"id": "return-wing", "name": "Courtyard return wing", "level": "macro", "role": "static-part", "importance": 0.88, "confidence": 0.66, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A rigid perpendicular wing closes the photographed left side of the courtyard.", "geometryDescriptor": {"topologyIntent": "A rigid perpendicular wing closes the photographed left side of the courtyard.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 5.2, "height": 3.5, "depth": 15, "units": "meters", "confidence": 0.68}, "transform": {"position": [-15, 2.0, 1], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "return-wing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}}, "material": "coated-metal", "materialLayers": ["coated-metal"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(27, 30, 34, 1.0)", "secondaryAlbedo": "rgba(53, 64, 71, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_return_wing_3.add(mesh_return_wing_3);
  meshes["return-wing"] = mesh_return_wing_3;
  colliders["return-wing"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["return-wing"] ??= [];
  destructionGroups["return-wing"].push(node_return_wing_3);

  const attachment_roof_lantern_4 = null;
  const endpoint_roof_lantern_4 = makeAttachmentEndpoint(attachment_roof_lantern_4);
  const node_roof_lantern_4 = new THREE.Group();
  node_roof_lantern_4.name = "Raised glazed roof lantern__pivot";
  if (endpoint_roof_lantern_4) {
    node_roof_lantern_4.position.copy(endpoint_roof_lantern_4.start);
    node_roof_lantern_4.rotation.set(0, 0, 0);
    node_roof_lantern_4.scale.set(1, 1, 1);
  } else {
    node_roof_lantern_4.position.set(-4.5, 6.5, -5.8);
    node_roof_lantern_4.rotation.set(0.0, 0.0, 0.0);
    node_roof_lantern_4.scale.set(7.6, 1.35, 3.7);
  }
  node_roof_lantern_4.userData.sculptComponent = {"id": "roof-lantern", "name": "Raised glazed roof lantern", "level": "macro", "role": "static-part", "importance": 0.9, "confidence": 0.86, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "The central raised daylight volume is a faceted rigid glazed assembly beneath a dark cap.", "geometryDescriptor": {"topologyIntent": "The central raised daylight volume is a faceted rigid glazed assembly beneath a dark cap.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 7.6, "height": 1.35, "depth": 3.7, "units": "meters", "confidence": 0.68}, "transform": {"position": [-4.5, 6.5, -5.8], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "roof-lantern", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}}, "material": "glass", "materialLayers": ["glass"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(72, 112, 135, 1.0)", "secondaryAlbedo": "rgba(128, 155, 157, 1.0)", "materialClass": "glass", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "glazed-band", "type": "gloss", "placement": "four lantern elevations", "materialEffect": "low-roughness dark glazing", "confidence": 0.9}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_roof_lantern_4.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "roof-lantern", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}};
  (nodes["root"] ?? root).add(node_roof_lantern_4);
  nodes["roof-lantern"] = node_roof_lantern_4;
  const mesh_roof_lantern_4Geometry = endpoint_roof_lantern_4
    ? new THREE.CylinderGeometry(endpoint_roof_lantern_4.endRadius, endpoint_roof_lantern_4.baseRadius, endpoint_roof_lantern_4.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_roof_lantern_4 = new THREE.Mesh(
    mesh_roof_lantern_4Geometry,
    materialMap["glass"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_roof_lantern_4.name = "Raised glazed roof lantern";
  if (endpoint_roof_lantern_4) {
    mesh_roof_lantern_4.position.copy(endpoint_roof_lantern_4.midpoint);
    mesh_roof_lantern_4.quaternion.copy(endpoint_roof_lantern_4.quaternion);
  }
  mesh_roof_lantern_4.castShadow = options.castShadow ?? true;
  mesh_roof_lantern_4.receiveShadow = options.receiveShadow ?? true;
  mesh_roof_lantern_4.userData.sculptComponent = {"id": "roof-lantern", "name": "Raised glazed roof lantern", "level": "macro", "role": "static-part", "importance": 0.9, "confidence": 0.86, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "The central raised daylight volume is a faceted rigid glazed assembly beneath a dark cap.", "geometryDescriptor": {"topologyIntent": "The central raised daylight volume is a faceted rigid glazed assembly beneath a dark cap.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 7.6, "height": 1.35, "depth": 3.7, "units": "meters", "confidence": 0.68}, "transform": {"position": [-4.5, 6.5, -5.8], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "roof-lantern", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}}, "material": "glass", "materialLayers": ["glass"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(72, 112, 135, 1.0)", "secondaryAlbedo": "rgba(128, 155, 157, 1.0)", "materialClass": "glass", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "glazed-band", "type": "gloss", "placement": "four lantern elevations", "materialEffect": "low-roughness dark glazing", "confidence": 0.9}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_roof_lantern_4.add(mesh_roof_lantern_4);
  meshes["roof-lantern"] = mesh_roof_lantern_4;
  colliders["roof-lantern"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["roof-lantern"] ??= [];
  destructionGroups["roof-lantern"].push(node_roof_lantern_4);

  const attachment_foreground_roof_5 = null;
  const endpoint_foreground_roof_5 = makeAttachmentEndpoint(attachment_foreground_roof_5);
  const node_foreground_roof_5 = new THREE.Group();
  node_foreground_roof_5.name = "Foreground truncated standing-seam roof__pivot";
  if (endpoint_foreground_roof_5) {
    node_foreground_roof_5.position.copy(endpoint_foreground_roof_5.start);
    node_foreground_roof_5.rotation.set(0, 0, 0);
    node_foreground_roof_5.scale.set(1, 1, 1);
  } else {
    node_foreground_roof_5.position.set(-11.5, 3.5, 7.5);
    node_foreground_roof_5.rotation.set(0.0, 1.5708, 0.0);
    node_foreground_roof_5.scale.set(1.0, 1.0, 1.0);
  }
  node_foreground_roof_5.userData.sculptComponent = {"id": "foreground-roof", "name": "Foreground truncated standing-seam roof", "level": "macro", "role": "static-part", "importance": 1.0, "confidence": 0.86, "primitive": "extrude", "topologyClass": "assembled-solid", "topologyRationale": "A faceted extruded roof profile has countable planar faces and a truncated ridge.", "geometryDescriptor": {"topologyIntent": "truncated gable prism matching the photographed steep roof section", "profile2D": {"points": [[-2.5, 0], [2.5, 0], [1.45, 2.35], [-1.45, 2.35]], "depth": 27}, "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.03, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale standing-seam coordinates", "normalStrategy": "hard roof-plane normals with chamfered edges"}, "parent": null, "attachment": null, "dimensions": {"width": 27, "height": 2.4, "depth": 5.0, "units": "meters", "confidence": 0.68}, "transform": {"position": [-11.5, 3.5, 7.5], "rotation": [0, 1.5708, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "foreground-roof", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}}, "material": "roof", "materialLayers": ["roof"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(42, 50, 59, 1.0)", "secondaryAlbedo": "rgba(94, 110, 128, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "roof-level-hierarchy", "type": "ridge", "placement": "raised above low connecting eave band", "geometryEffect": "2.35 m truncated rise", "confidence": 0.9}, {"id": "standing-seam-ribs", "type": "ridge", "placement": "downslope across every visible plane", "geometryEffect": "0.025 m raised ribs", "confidence": 0.98}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_foreground_roof_5.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "foreground-roof", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}};
  (nodes["root"] ?? root).add(node_foreground_roof_5);
  nodes["foreground-roof"] = node_foreground_roof_5;
  const mesh_foreground_roof_5Geometry = endpoint_foreground_roof_5
    ? new THREE.CylinderGeometry(endpoint_foreground_roof_5.endRadius, endpoint_foreground_roof_5.baseRadius, endpoint_foreground_roof_5.length, 32, 12)
    : buildExtrudeGeometry({"points": [[-2.5, 0], [2.5, 0], [1.45, 2.35], [-1.45, 2.35]], "depth": 27});
  const mesh_foreground_roof_5 = new THREE.Mesh(
    mesh_foreground_roof_5Geometry,
    materialMap["roof"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_foreground_roof_5.name = "Foreground truncated standing-seam roof";
  if (endpoint_foreground_roof_5) {
    mesh_foreground_roof_5.position.copy(endpoint_foreground_roof_5.midpoint);
    mesh_foreground_roof_5.quaternion.copy(endpoint_foreground_roof_5.quaternion);
  }
  mesh_foreground_roof_5.castShadow = options.castShadow ?? true;
  mesh_foreground_roof_5.receiveShadow = options.receiveShadow ?? true;
  mesh_foreground_roof_5.userData.sculptComponent = {"id": "foreground-roof", "name": "Foreground truncated standing-seam roof", "level": "macro", "role": "static-part", "importance": 1.0, "confidence": 0.86, "primitive": "extrude", "topologyClass": "assembled-solid", "topologyRationale": "A faceted extruded roof profile has countable planar faces and a truncated ridge.", "geometryDescriptor": {"topologyIntent": "truncated gable prism matching the photographed steep roof section", "profile2D": {"points": [[-2.5, 0], [2.5, 0], [1.45, 2.35], [-1.45, 2.35]], "depth": 27}, "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.03, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale standing-seam coordinates", "normalStrategy": "hard roof-plane normals with chamfered edges"}, "parent": null, "attachment": null, "dimensions": {"width": 27, "height": 2.4, "depth": 5.0, "units": "meters", "confidence": 0.68}, "transform": {"position": [-11.5, 3.5, 7.5], "rotation": [0, 1.5708, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "foreground-roof", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}}, "material": "roof", "materialLayers": ["roof"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(42, 50, 59, 1.0)", "secondaryAlbedo": "rgba(94, 110, 128, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "roof-level-hierarchy", "type": "ridge", "placement": "raised above low connecting eave band", "geometryEffect": "2.35 m truncated rise", "confidence": 0.9}, {"id": "standing-seam-ribs", "type": "ridge", "placement": "downslope across every visible plane", "geometryEffect": "0.025 m raised ribs", "confidence": 0.98}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_foreground_roof_5.add(mesh_foreground_roof_5);
  meshes["foreground-roof"] = mesh_foreground_roof_5;
  colliders["foreground-roof"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["foreground-roof"] ??= [];
  destructionGroups["foreground-roof"].push(node_foreground_roof_5);

  const attachment_rear_roof_6 = null;
  const endpoint_rear_roof_6 = makeAttachmentEndpoint(attachment_rear_roof_6);
  const node_rear_roof_6 = new THREE.Group();
  node_rear_roof_6.name = "Rear wing truncated roof__pivot";
  if (endpoint_rear_roof_6) {
    node_rear_roof_6.position.copy(endpoint_rear_roof_6.start);
    node_rear_roof_6.rotation.set(0, 0, 0);
    node_rear_roof_6.scale.set(1, 1, 1);
  } else {
    node_rear_roof_6.position.set(-14.0, 5.25, -6.3);
    node_rear_roof_6.rotation.set(0.0, 1.5708, 0.0);
    node_rear_roof_6.scale.set(1.0, 1.0, 1.0);
  }
  node_rear_roof_6.userData.sculptComponent = {"id": "rear-roof", "name": "Rear wing truncated roof", "level": "macro", "role": "static-part", "importance": 0.86, "confidence": 0.76, "primitive": "extrude", "topologyClass": "assembled-solid", "topologyRationale": "The rear roof is a second rigid truncated prism, taller than the low courtyard roof.", "geometryDescriptor": {"topologyIntent": "rear truncated gable prism", "profile2D": {"points": [[-2.55, 0], [2.55, 0], [1.45, 2.25], [-1.45, 2.25]], "depth": 17}, "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.03, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale standing-seam coordinates", "normalStrategy": "hard roof-plane normals"}, "parent": null, "attachment": null, "dimensions": {"width": 17, "height": 2.3, "depth": 5.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [-14.0, 5.25, -6.3], "rotation": [0, 1.5708, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-roof", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}}, "material": "roof", "materialLayers": ["roof"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(42, 50, 59, 1.0)", "secondaryAlbedo": "rgba(94, 110, 128, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_rear_roof_6.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-roof", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}};
  (nodes["root"] ?? root).add(node_rear_roof_6);
  nodes["rear-roof"] = node_rear_roof_6;
  const mesh_rear_roof_6Geometry = endpoint_rear_roof_6
    ? new THREE.CylinderGeometry(endpoint_rear_roof_6.endRadius, endpoint_rear_roof_6.baseRadius, endpoint_rear_roof_6.length, 32, 12)
    : buildExtrudeGeometry({"points": [[-2.55, 0], [2.55, 0], [1.45, 2.25], [-1.45, 2.25]], "depth": 17});
  const mesh_rear_roof_6 = new THREE.Mesh(
    mesh_rear_roof_6Geometry,
    materialMap["roof"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_rear_roof_6.name = "Rear wing truncated roof";
  if (endpoint_rear_roof_6) {
    mesh_rear_roof_6.position.copy(endpoint_rear_roof_6.midpoint);
    mesh_rear_roof_6.quaternion.copy(endpoint_rear_roof_6.quaternion);
  }
  mesh_rear_roof_6.castShadow = options.castShadow ?? true;
  mesh_rear_roof_6.receiveShadow = options.receiveShadow ?? true;
  mesh_rear_roof_6.userData.sculptComponent = {"id": "rear-roof", "name": "Rear wing truncated roof", "level": "macro", "role": "static-part", "importance": 0.86, "confidence": 0.76, "primitive": "extrude", "topologyClass": "assembled-solid", "topologyRationale": "The rear roof is a second rigid truncated prism, taller than the low courtyard roof.", "geometryDescriptor": {"topologyIntent": "rear truncated gable prism", "profile2D": {"points": [[-2.55, 0], [2.55, 0], [1.45, 2.25], [-1.45, 2.25]], "depth": 17}, "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.03, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale standing-seam coordinates", "normalStrategy": "hard roof-plane normals"}, "parent": null, "attachment": null, "dimensions": {"width": 17, "height": 2.3, "depth": 5.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [-14.0, 5.25, -6.3], "rotation": [0, 1.5708, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-roof", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}}, "material": "roof", "materialLayers": ["roof"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(42, 50, 59, 1.0)", "secondaryAlbedo": "rgba(94, 110, 128, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_rear_roof_6.add(mesh_rear_roof_6);
  meshes["rear-roof"] = mesh_rear_roof_6;
  colliders["rear-roof"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["rear-roof"] ??= [];
  destructionGroups["rear-roof"].push(node_rear_roof_6);

  const attachment_return_roof_7 = null;
  const endpoint_return_roof_7 = makeAttachmentEndpoint(attachment_return_roof_7);
  const node_return_roof_7 = new THREE.Group();
  node_return_roof_7.name = "Return-wing steep roof__pivot";
  if (endpoint_return_roof_7) {
    node_return_roof_7.position.copy(endpoint_return_roof_7.start);
    node_return_roof_7.rotation.set(0, 0, 0);
    node_return_roof_7.scale.set(1, 1, 1);
  } else {
    node_return_roof_7.position.set(-15.0, 3.5, -6.5);
    node_return_roof_7.rotation.set(0.0, 0.0, 0.0);
    node_return_roof_7.scale.set(1.0, 1.0, 1.0);
  }
  node_return_roof_7.userData.sculptComponent = {"id": "return-roof", "name": "Return-wing steep roof", "level": "macro", "role": "static-part", "importance": 0.82, "confidence": 0.7, "primitive": "extrude", "topologyClass": "assembled-solid", "topologyRationale": "The return roof is a rigid steep prism perpendicular to the foreground wing.", "geometryDescriptor": {"topologyIntent": "return-wing truncated gable prism", "profile2D": {"points": [[-2.65, 0], [2.65, 0], [1.45, 2.3], [-1.45, 2.3]], "depth": 15}, "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.03, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale standing-seam coordinates", "normalStrategy": "hard roof-plane normals"}, "parent": null, "attachment": null, "dimensions": {"width": 5.3, "height": 2.35, "depth": 15.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [-15, 3.5, -6.5], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "return-roof", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}}, "material": "roof", "materialLayers": ["roof"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(42, 50, 59, 1.0)", "secondaryAlbedo": "rgba(94, 110, 128, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_return_roof_7.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "return-roof", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}};
  (nodes["root"] ?? root).add(node_return_roof_7);
  nodes["return-roof"] = node_return_roof_7;
  const mesh_return_roof_7Geometry = endpoint_return_roof_7
    ? new THREE.CylinderGeometry(endpoint_return_roof_7.endRadius, endpoint_return_roof_7.baseRadius, endpoint_return_roof_7.length, 32, 12)
    : buildExtrudeGeometry({"points": [[-2.65, 0], [2.65, 0], [1.45, 2.3], [-1.45, 2.3]], "depth": 15});
  const mesh_return_roof_7 = new THREE.Mesh(
    mesh_return_roof_7Geometry,
    materialMap["roof"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_return_roof_7.name = "Return-wing steep roof";
  if (endpoint_return_roof_7) {
    mesh_return_roof_7.position.copy(endpoint_return_roof_7.midpoint);
    mesh_return_roof_7.quaternion.copy(endpoint_return_roof_7.quaternion);
  }
  mesh_return_roof_7.castShadow = options.castShadow ?? true;
  mesh_return_roof_7.receiveShadow = options.receiveShadow ?? true;
  mesh_return_roof_7.userData.sculptComponent = {"id": "return-roof", "name": "Return-wing steep roof", "level": "macro", "role": "static-part", "importance": 0.82, "confidence": 0.7, "primitive": "extrude", "topologyClass": "assembled-solid", "topologyRationale": "The return roof is a rigid steep prism perpendicular to the foreground wing.", "geometryDescriptor": {"topologyIntent": "return-wing truncated gable prism", "profile2D": {"points": [[-2.65, 0], [2.65, 0], [1.45, 2.3], [-1.45, 2.3]], "depth": 15}, "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.03, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale standing-seam coordinates", "normalStrategy": "hard roof-plane normals"}, "parent": null, "attachment": null, "dimensions": {"width": 5.3, "height": 2.35, "depth": 15.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [-15, 3.5, -6.5], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "return-roof", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}}, "material": "roof", "materialLayers": ["roof"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(42, 50, 59, 1.0)", "secondaryAlbedo": "rgba(94, 110, 128, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "blockout"};
  node_return_roof_7.add(mesh_return_roof_7);
  meshes["return-roof"] = mesh_return_roof_7;
  colliders["return-roof"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["return-roof"] ??= [];
  destructionGroups["return-roof"].push(node_return_roof_7);

  const attachment_lantern_cap_8 = null;
  const endpoint_lantern_cap_8 = makeAttachmentEndpoint(attachment_lantern_cap_8);
  const node_lantern_cap_8 = new THREE.Group();
  node_lantern_cap_8.name = "Dark sloped lantern cap__pivot";
  if (endpoint_lantern_cap_8) {
    node_lantern_cap_8.position.copy(endpoint_lantern_cap_8.start);
    node_lantern_cap_8.rotation.set(0, 0, 0);
    node_lantern_cap_8.scale.set(1, 1, 1);
  } else {
    node_lantern_cap_8.position.set(-4.5, 7.3, -5.8);
    node_lantern_cap_8.rotation.set(0.0, 0.0, 0.0);
    node_lantern_cap_8.scale.set(7.9, 0.28, 4.0);
  }
  node_lantern_cap_8.userData.sculptComponent = {"id": "lantern-cap", "name": "Dark sloped lantern cap", "level": "meso", "role": "static-part", "importance": 0.72, "confidence": 0.78, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A thin rigid dark cap closes the raised glazed lantern and remains distinct from its glass band.", "geometryDescriptor": {"topologyIntent": "A thin rigid dark cap closes the raised glazed lantern and remains distinct from its glass band.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 7.9, "height": 0.28, "depth": 4.0, "units": "meters", "confidence": 0.68}, "transform": {"position": [-4.5, 7.3, -5.8], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "lantern-cap", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}}, "material": "roof", "materialLayers": ["roof"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(42, 50, 59, 1.0)", "secondaryAlbedo": "rgba(94, 110, 128, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_lantern_cap_8.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "lantern-cap", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}};
  (nodes["root"] ?? root).add(node_lantern_cap_8);
  nodes["lantern-cap"] = node_lantern_cap_8;
  const mesh_lantern_cap_8Geometry = endpoint_lantern_cap_8
    ? new THREE.CylinderGeometry(endpoint_lantern_cap_8.endRadius, endpoint_lantern_cap_8.baseRadius, endpoint_lantern_cap_8.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_lantern_cap_8 = new THREE.Mesh(
    mesh_lantern_cap_8Geometry,
    materialMap["roof"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_lantern_cap_8.name = "Dark sloped lantern cap";
  if (endpoint_lantern_cap_8) {
    mesh_lantern_cap_8.position.copy(endpoint_lantern_cap_8.midpoint);
    mesh_lantern_cap_8.quaternion.copy(endpoint_lantern_cap_8.quaternion);
  }
  mesh_lantern_cap_8.castShadow = options.castShadow ?? true;
  mesh_lantern_cap_8.receiveShadow = options.receiveShadow ?? true;
  mesh_lantern_cap_8.userData.sculptComponent = {"id": "lantern-cap", "name": "Dark sloped lantern cap", "level": "meso", "role": "static-part", "importance": 0.72, "confidence": 0.78, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A thin rigid dark cap closes the raised glazed lantern and remains distinct from its glass band.", "geometryDescriptor": {"topologyIntent": "A thin rigid dark cap closes the raised glazed lantern and remains distinct from its glass band.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 7.9, "height": 0.28, "depth": 4.0, "units": "meters", "confidence": 0.68}, "transform": {"position": [-4.5, 7.3, -5.8], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "lantern-cap", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "roof"}}, "material": "roof", "materialLayers": ["roof"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(42, 50, 59, 1.0)", "secondaryAlbedo": "rgba(94, 110, 128, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_lantern_cap_8.add(mesh_lantern_cap_8);
  meshes["lantern-cap"] = mesh_lantern_cap_8;
  colliders["lantern-cap"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["lantern-cap"] ??= [];
  destructionGroups["lantern-cap"].push(node_lantern_cap_8);

  const attachment_metal_facade_zones_9 = null;
  const endpoint_metal_facade_zones_9 = makeAttachmentEndpoint(attachment_metal_facade_zones_9);
  const node_metal_facade_zones_9 = new THREE.Group();
  node_metal_facade_zones_9.name = "Dark coated facade panels and deep surrounds__pivot";
  if (endpoint_metal_facade_zones_9) {
    node_metal_facade_zones_9.position.copy(endpoint_metal_facade_zones_9.start);
    node_metal_facade_zones_9.rotation.set(0, 0, 0);
    node_metal_facade_zones_9.scale.set(1, 1, 1);
  } else {
    node_metal_facade_zones_9.position.set(2.0, 3.0, 9.94);
    node_metal_facade_zones_9.rotation.set(0.0, 0.0, 0.0);
    node_metal_facade_zones_9.scale.set(27.05, 1.15, 0.12);
  }
  node_metal_facade_zones_9.userData.sculptComponent = {"id": "metal-facade-zones", "name": "Dark coated facade panels and deep surrounds", "level": "meso", "role": "static-part", "importance": 0.9, "confidence": 0.96, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Rigid sheet cladding forms planar fascias, piers, and projecting opening surrounds.", "geometryDescriptor": {"topologyIntent": "Rigid sheet cladding forms planar fascias, piers, and projecting opening surrounds.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 27.05, "height": 1.15, "depth": 0.12, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 3.0, 9.94], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "metal-facade-zones", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}}, "material": "coated-metal", "materialLayers": ["coated-metal"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(27, 30, 34, 1.0)", "secondaryAlbedo": "rgba(53, 64, 71, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_metal_facade_zones_9.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "metal-facade-zones", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}};
  (nodes["root"] ?? root).add(node_metal_facade_zones_9);
  nodes["metal-facade-zones"] = node_metal_facade_zones_9;
  const mesh_metal_facade_zones_9Geometry = endpoint_metal_facade_zones_9
    ? new THREE.CylinderGeometry(endpoint_metal_facade_zones_9.endRadius, endpoint_metal_facade_zones_9.baseRadius, endpoint_metal_facade_zones_9.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_metal_facade_zones_9 = new THREE.Mesh(
    mesh_metal_facade_zones_9Geometry,
    materialMap["coated-metal"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_metal_facade_zones_9.name = "Dark coated facade panels and deep surrounds";
  if (endpoint_metal_facade_zones_9) {
    mesh_metal_facade_zones_9.position.copy(endpoint_metal_facade_zones_9.midpoint);
    mesh_metal_facade_zones_9.quaternion.copy(endpoint_metal_facade_zones_9.quaternion);
  }
  mesh_metal_facade_zones_9.castShadow = options.castShadow ?? true;
  mesh_metal_facade_zones_9.receiveShadow = options.receiveShadow ?? true;
  mesh_metal_facade_zones_9.userData.sculptComponent = {"id": "metal-facade-zones", "name": "Dark coated facade panels and deep surrounds", "level": "meso", "role": "static-part", "importance": 0.9, "confidence": 0.96, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Rigid sheet cladding forms planar fascias, piers, and projecting opening surrounds.", "geometryDescriptor": {"topologyIntent": "Rigid sheet cladding forms planar fascias, piers, and projecting opening surrounds.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 27.05, "height": 1.15, "depth": 0.12, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 3.0, 9.94], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "metal-facade-zones", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}}, "material": "coated-metal", "materialLayers": ["coated-metal"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(27, 30, 34, 1.0)", "secondaryAlbedo": "rgba(53, 64, 71, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_metal_facade_zones_9.add(mesh_metal_facade_zones_9);
  meshes["metal-facade-zones"] = mesh_metal_facade_zones_9;
  colliders["metal-facade-zones"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["metal-facade-zones"] ??= [];
  destructionGroups["metal-facade-zones"].push(node_metal_facade_zones_9);

  const attachment_timber_facade_zones_10 = null;
  const endpoint_timber_facade_zones_10 = makeAttachmentEndpoint(attachment_timber_facade_zones_10);
  const node_timber_facade_zones_10 = new THREE.Group();
  node_timber_facade_zones_10.name = "Horizontal natural timber facade bands__pivot";
  if (endpoint_timber_facade_zones_10) {
    node_timber_facade_zones_10.position.copy(endpoint_timber_facade_zones_10.start);
    node_timber_facade_zones_10.rotation.set(0, 0, 0);
    node_timber_facade_zones_10.scale.set(1, 1, 1);
  } else {
    node_timber_facade_zones_10.position.set(2.0, 1.1, 9.96);
    node_timber_facade_zones_10.rotation.set(0.0, 0.0, 0.0);
    node_timber_facade_zones_10.scale.set(26.9, 1.05, 0.1);
  }
  node_timber_facade_zones_10.userData.sculptComponent = {"id": "timber-facade-zones", "name": "Horizontal natural timber facade bands", "level": "meso", "role": "static-part", "importance": 0.9, "confidence": 0.98, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Rigid horizontal boards form shallow planar infill zones between dark piers.", "geometryDescriptor": {"topologyIntent": "Rigid horizontal boards form shallow planar infill zones between dark piers.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 26.9, "height": 1.05, "depth": 0.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 1.1, 9.96], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "timber-facade-zones", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "timber"}}, "material": "timber", "materialLayers": ["timber"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(139, 113, 96, 1.0)", "secondaryAlbedo": "rgba(207, 187, 170, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_timber_facade_zones_10.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "timber-facade-zones", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "timber"}};
  (nodes["root"] ?? root).add(node_timber_facade_zones_10);
  nodes["timber-facade-zones"] = node_timber_facade_zones_10;
  const mesh_timber_facade_zones_10Geometry = endpoint_timber_facade_zones_10
    ? new THREE.CylinderGeometry(endpoint_timber_facade_zones_10.endRadius, endpoint_timber_facade_zones_10.baseRadius, endpoint_timber_facade_zones_10.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_timber_facade_zones_10 = new THREE.Mesh(
    mesh_timber_facade_zones_10Geometry,
    materialMap["timber"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_timber_facade_zones_10.name = "Horizontal natural timber facade bands";
  if (endpoint_timber_facade_zones_10) {
    mesh_timber_facade_zones_10.position.copy(endpoint_timber_facade_zones_10.midpoint);
    mesh_timber_facade_zones_10.quaternion.copy(endpoint_timber_facade_zones_10.quaternion);
  }
  mesh_timber_facade_zones_10.castShadow = options.castShadow ?? true;
  mesh_timber_facade_zones_10.receiveShadow = options.receiveShadow ?? true;
  mesh_timber_facade_zones_10.userData.sculptComponent = {"id": "timber-facade-zones", "name": "Horizontal natural timber facade bands", "level": "meso", "role": "static-part", "importance": 0.9, "confidence": 0.98, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Rigid horizontal boards form shallow planar infill zones between dark piers.", "geometryDescriptor": {"topologyIntent": "Rigid horizontal boards form shallow planar infill zones between dark piers.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 26.9, "height": 1.05, "depth": 0.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 1.1, 9.96], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "timber-facade-zones", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "timber"}}, "material": "timber", "materialLayers": ["timber"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(139, 113, 96, 1.0)", "secondaryAlbedo": "rgba(207, 187, 170, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_timber_facade_zones_10.add(mesh_timber_facade_zones_10);
  meshes["timber-facade-zones"] = mesh_timber_facade_zones_10;
  colliders["timber-facade-zones"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["timber-facade-zones"] ??= [];
  destructionGroups["timber-facade-zones"].push(node_timber_facade_zones_10);

  const attachment_glazing_system_11 = null;
  const endpoint_glazing_system_11 = makeAttachmentEndpoint(attachment_glazing_system_11);
  const node_glazing_system_11 = new THREE.Group();
  node_glazing_system_11.name = "Recessed varied-height courtyard glazing__pivot";
  if (endpoint_glazing_system_11) {
    node_glazing_system_11.position.copy(endpoint_glazing_system_11.start);
    node_glazing_system_11.rotation.set(0, 0, 0);
    node_glazing_system_11.scale.set(1, 1, 1);
  } else {
    node_glazing_system_11.position.set(2.0, 1.85, 10.02);
    node_glazing_system_11.rotation.set(0.0, 0.0, 0.0);
    node_glazing_system_11.scale.set(22.8, 2.4, 0.08);
  }
  node_glazing_system_11.userData.sculptComponent = {"id": "glazing-system", "name": "Recessed varied-height courtyard glazing", "level": "meso", "role": "static-part", "importance": 1.0, "confidence": 0.97, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Individual glass panes are thin rigid sheets recessed into box-like dark reveals.", "geometryDescriptor": {"topologyIntent": "Individual glass panes are thin rigid sheets recessed into box-like dark reveals.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 22.8, "height": 2.4, "depth": 0.08, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 1.85, 10.02], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "glazing-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}}, "material": "glass", "materialLayers": ["glass"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(72, 112, 135, 1.0)", "secondaryAlbedo": "rgba(128, 155, 157, 1.0)", "materialClass": "glass", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "deep-opening-reveals", "type": "bevel", "placement": "heads, jambs, and sills", "geometryEffect": "0.22 m visible recess", "confidence": 0.98}, {"id": "glazing-cadence", "type": "seam", "placement": "varied bay widths across courtyard elevation", "geometryEffect": "mullions split full-height and child-height panes", "confidence": 0.97}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_glazing_system_11.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "glazing-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}};
  (nodes["root"] ?? root).add(node_glazing_system_11);
  nodes["glazing-system"] = node_glazing_system_11;
  const mesh_glazing_system_11Geometry = endpoint_glazing_system_11
    ? new THREE.CylinderGeometry(endpoint_glazing_system_11.endRadius, endpoint_glazing_system_11.baseRadius, endpoint_glazing_system_11.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_glazing_system_11 = new THREE.Mesh(
    mesh_glazing_system_11Geometry,
    materialMap["glass"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_glazing_system_11.name = "Recessed varied-height courtyard glazing";
  if (endpoint_glazing_system_11) {
    mesh_glazing_system_11.position.copy(endpoint_glazing_system_11.midpoint);
    mesh_glazing_system_11.quaternion.copy(endpoint_glazing_system_11.quaternion);
  }
  mesh_glazing_system_11.castShadow = options.castShadow ?? true;
  mesh_glazing_system_11.receiveShadow = options.receiveShadow ?? true;
  mesh_glazing_system_11.userData.sculptComponent = {"id": "glazing-system", "name": "Recessed varied-height courtyard glazing", "level": "meso", "role": "static-part", "importance": 1.0, "confidence": 0.97, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Individual glass panes are thin rigid sheets recessed into box-like dark reveals.", "geometryDescriptor": {"topologyIntent": "Individual glass panes are thin rigid sheets recessed into box-like dark reveals.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 22.8, "height": 2.4, "depth": 0.08, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 1.85, 10.02], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "glazing-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}}, "material": "glass", "materialLayers": ["glass"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(72, 112, 135, 1.0)", "secondaryAlbedo": "rgba(128, 155, 157, 1.0)", "materialClass": "glass", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "deep-opening-reveals", "type": "bevel", "placement": "heads, jambs, and sills", "geometryEffect": "0.22 m visible recess", "confidence": 0.98}, {"id": "glazing-cadence", "type": "seam", "placement": "varied bay widths across courtyard elevation", "geometryEffect": "mullions split full-height and child-height panes", "confidence": 0.97}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_glazing_system_11.add(mesh_glazing_system_11);
  meshes["glazing-system"] = mesh_glazing_system_11;
  colliders["glazing-system"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["glazing-system"] ??= [];
  destructionGroups["glazing-system"].push(node_glazing_system_11);

  const attachment_door_system_12 = null;
  const endpoint_door_system_12 = makeAttachmentEndpoint(attachment_door_system_12);
  const node_door_system_12 = new THREE.Group();
  node_door_system_12.name = "Glazed courtyard door assemblies__pivot";
  if (endpoint_door_system_12) {
    node_door_system_12.position.copy(endpoint_door_system_12.start);
    node_door_system_12.rotation.set(0, 0, 0);
    node_door_system_12.scale.set(1, 1, 1);
  } else {
    node_door_system_12.position.set(4.0, 1.45, 10.08);
    node_door_system_12.rotation.set(0.0, 0.0, 0.0);
    node_door_system_12.scale.set(1.05, 2.2, 0.1);
  }
  node_door_system_12.userData.sculptComponent = {"id": "door-system", "name": "Glazed courtyard door assemblies", "level": "meso", "role": "static-part", "importance": 0.84, "confidence": 0.93, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Doors are rigid framed planar assemblies integrated into the glazing bays.", "geometryDescriptor": {"topologyIntent": "Doors are rigid framed planar assemblies integrated into the glazing bays.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 1.05, "height": 2.2, "depth": 0.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [4, 1.45, 10.08], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "door-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}}, "material": "glass", "materialLayers": ["glass"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(72, 112, 135, 1.0)", "secondaryAlbedo": "rgba(128, 155, 157, 1.0)", "materialClass": "glass", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "visible-hardware", "type": "fastener", "placement": "hinges and narrow pull handles", "geometryEffect": "raised metal micro-parts", "confidence": 0.91}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_door_system_12.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "door-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}};
  (nodes["root"] ?? root).add(node_door_system_12);
  nodes["door-system"] = node_door_system_12;
  const mesh_door_system_12Geometry = endpoint_door_system_12
    ? new THREE.CylinderGeometry(endpoint_door_system_12.endRadius, endpoint_door_system_12.baseRadius, endpoint_door_system_12.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_door_system_12 = new THREE.Mesh(
    mesh_door_system_12Geometry,
    materialMap["glass"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_door_system_12.name = "Glazed courtyard door assemblies";
  if (endpoint_door_system_12) {
    mesh_door_system_12.position.copy(endpoint_door_system_12.midpoint);
    mesh_door_system_12.quaternion.copy(endpoint_door_system_12.quaternion);
  }
  mesh_door_system_12.castShadow = options.castShadow ?? true;
  mesh_door_system_12.receiveShadow = options.receiveShadow ?? true;
  mesh_door_system_12.userData.sculptComponent = {"id": "door-system", "name": "Glazed courtyard door assemblies", "level": "meso", "role": "static-part", "importance": 0.84, "confidence": 0.93, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Doors are rigid framed planar assemblies integrated into the glazing bays.", "geometryDescriptor": {"topologyIntent": "Doors are rigid framed planar assemblies integrated into the glazing bays.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 1.05, "height": 2.2, "depth": 0.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [4, 1.45, 10.08], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "door-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}}, "material": "glass", "materialLayers": ["glass"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(72, 112, 135, 1.0)", "secondaryAlbedo": "rgba(128, 155, 157, 1.0)", "materialClass": "glass", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "visible-hardware", "type": "fastener", "placement": "hinges and narrow pull handles", "geometryEffect": "raised metal micro-parts", "confidence": 0.91}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_door_system_12.add(mesh_door_system_12);
  meshes["door-system"] = mesh_door_system_12;
  colliders["door-system"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["door-system"] ??= [];
  destructionGroups["door-system"].push(node_door_system_12);

  const attachment_snow_retention_system_13 = null;
  const endpoint_snow_retention_system_13 = makeAttachmentEndpoint(attachment_snow_retention_system_13);
  const node_snow_retention_system_13 = new THREE.Group();
  node_snow_retention_system_13.name = "Three-row galvanized snow-retention rails__pivot";
  if (endpoint_snow_retention_system_13) {
    node_snow_retention_system_13.position.copy(endpoint_snow_retention_system_13.start);
    node_snow_retention_system_13.rotation.set(0, 0, 0);
    node_snow_retention_system_13.scale.set(1, 1, 1);
  } else {
    node_snow_retention_system_13.position.set(2.0, 4.35, 9.6);
    node_snow_retention_system_13.rotation.set(0.0, 0.0, 0.0);
    node_snow_retention_system_13.scale.set(27.0, 0.035, 0.035);
  }
  node_snow_retention_system_13.userData.sculptComponent = {"id": "snow-retention-system", "name": "Three-row galvanized snow-retention rails", "level": "meso", "role": "static-part", "importance": 1.0, "confidence": 0.99, "primitive": "box", "topologyClass": "surface-relief", "topologyRationale": "The center rail is a rigid galvanized bar; two parallel rails and dense brackets are emitted by authored repetition systems.", "geometryDescriptor": {"topologyIntent": "The center rail is a rigid galvanized bar; two parallel rails and dense brackets are emitted by authored repetition systems.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 27, "height": 0.035, "depth": 0.035, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 4.35, 9.6], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "snow-retention-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "galvanized"}}, "material": "galvanized", "materialLayers": ["galvanized"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(167, 176, 182, 1.0)", "secondaryAlbedo": "rgba(212, 218, 223, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "snow-retention-rails", "type": "ridge", "placement": "three parallel rows along visible eaves", "geometryEffect": "three slender rails with repeated brackets", "confidence": 0.99}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_snow_retention_system_13.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "snow-retention-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "galvanized"}};
  (nodes["root"] ?? root).add(node_snow_retention_system_13);
  nodes["snow-retention-system"] = node_snow_retention_system_13;
  const mesh_snow_retention_system_13Geometry = endpoint_snow_retention_system_13
    ? new THREE.CylinderGeometry(endpoint_snow_retention_system_13.endRadius, endpoint_snow_retention_system_13.baseRadius, endpoint_snow_retention_system_13.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_snow_retention_system_13 = new THREE.Mesh(
    mesh_snow_retention_system_13Geometry,
    materialMap["galvanized"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_snow_retention_system_13.name = "Three-row galvanized snow-retention rails";
  if (endpoint_snow_retention_system_13) {
    mesh_snow_retention_system_13.position.copy(endpoint_snow_retention_system_13.midpoint);
    mesh_snow_retention_system_13.quaternion.copy(endpoint_snow_retention_system_13.quaternion);
  }
  mesh_snow_retention_system_13.castShadow = options.castShadow ?? true;
  mesh_snow_retention_system_13.receiveShadow = options.receiveShadow ?? true;
  mesh_snow_retention_system_13.userData.sculptComponent = {"id": "snow-retention-system", "name": "Three-row galvanized snow-retention rails", "level": "meso", "role": "static-part", "importance": 1.0, "confidence": 0.99, "primitive": "box", "topologyClass": "surface-relief", "topologyRationale": "The center rail is a rigid galvanized bar; two parallel rails and dense brackets are emitted by authored repetition systems.", "geometryDescriptor": {"topologyIntent": "The center rail is a rigid galvanized bar; two parallel rails and dense brackets are emitted by authored repetition systems.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 27, "height": 0.035, "depth": 0.035, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 4.35, 9.6], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "snow-retention-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "galvanized"}}, "material": "galvanized", "materialLayers": ["galvanized"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(167, 176, 182, 1.0)", "secondaryAlbedo": "rgba(212, 218, 223, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "snow-retention-rails", "type": "ridge", "placement": "three parallel rows along visible eaves", "geometryEffect": "three slender rails with repeated brackets", "confidence": 0.99}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_snow_retention_system_13.add(mesh_snow_retention_system_13);
  meshes["snow-retention-system"] = mesh_snow_retention_system_13;
  colliders["snow-retention-system"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["snow-retention-system"] ??= [];
  destructionGroups["snow-retention-system"].push(node_snow_retention_system_13);

  const attachment_deck_system_14 = null;
  const endpoint_deck_system_14 = makeAttachmentEndpoint(attachment_deck_system_14);
  const node_deck_system_14 = new THREE.Group();
  node_deck_system_14.name = "Upper timber courtyard deck__pivot";
  if (endpoint_deck_system_14) {
    node_deck_system_14.position.copy(endpoint_deck_system_14.start);
    node_deck_system_14.rotation.set(0, 0, 0);
    node_deck_system_14.scale.set(1, 1, 1);
  } else {
    node_deck_system_14.position.set(2.0, 0.57, 10.95);
    node_deck_system_14.rotation.set(0.0, 0.0, 0.0);
    node_deck_system_14.scale.set(27.0, 0.24, 2.1);
  }
  node_deck_system_14.userData.sculptComponent = {"id": "deck-system", "name": "Upper timber courtyard deck", "level": "meso", "role": "static-part", "importance": 0.9, "confidence": 0.94, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "The upper deck is a rigid boarded platform directly beneath the courtyard openings.", "geometryDescriptor": {"topologyIntent": "The upper deck is a rigid boarded platform directly beneath the courtyard openings.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 27, "height": 0.24, "depth": 2.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 0.57, 10.95], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "deck-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "deck"}}, "material": "deck", "materialLayers": ["deck"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(148, 134, 128, 1.0)", "secondaryAlbedo": "rgba(192, 183, 178, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "offset-step-tiers", "type": "bevel", "placement": "three broad descending levels", "geometryEffect": "0.14 m risers with projecting nosings", "confidence": 0.98}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_deck_system_14.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "deck-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "deck"}};
  (nodes["root"] ?? root).add(node_deck_system_14);
  nodes["deck-system"] = node_deck_system_14;
  const mesh_deck_system_14Geometry = endpoint_deck_system_14
    ? new THREE.CylinderGeometry(endpoint_deck_system_14.endRadius, endpoint_deck_system_14.baseRadius, endpoint_deck_system_14.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_deck_system_14 = new THREE.Mesh(
    mesh_deck_system_14Geometry,
    materialMap["deck"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_deck_system_14.name = "Upper timber courtyard deck";
  if (endpoint_deck_system_14) {
    mesh_deck_system_14.position.copy(endpoint_deck_system_14.midpoint);
    mesh_deck_system_14.quaternion.copy(endpoint_deck_system_14.quaternion);
  }
  mesh_deck_system_14.castShadow = options.castShadow ?? true;
  mesh_deck_system_14.receiveShadow = options.receiveShadow ?? true;
  mesh_deck_system_14.userData.sculptComponent = {"id": "deck-system", "name": "Upper timber courtyard deck", "level": "meso", "role": "static-part", "importance": 0.9, "confidence": 0.94, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "The upper deck is a rigid boarded platform directly beneath the courtyard openings.", "geometryDescriptor": {"topologyIntent": "The upper deck is a rigid boarded platform directly beneath the courtyard openings.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 27, "height": 0.24, "depth": 2.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 0.57, 10.95], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "deck-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "deck"}}, "material": "deck", "materialLayers": ["deck"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(148, 134, 128, 1.0)", "secondaryAlbedo": "rgba(192, 183, 178, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "offset-step-tiers", "type": "bevel", "placement": "three broad descending levels", "geometryEffect": "0.14 m risers with projecting nosings", "confidence": 0.98}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_deck_system_14.add(mesh_deck_system_14);
  meshes["deck-system"] = mesh_deck_system_14;
  colliders["deck-system"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["deck-system"] ??= [];
  destructionGroups["deck-system"].push(node_deck_system_14);

  const attachment_deck_middle_tier_15 = null;
  const endpoint_deck_middle_tier_15 = makeAttachmentEndpoint(attachment_deck_middle_tier_15);
  const node_deck_middle_tier_15 = new THREE.Group();
  node_deck_middle_tier_15.name = "Middle offset courtyard deck tier__pivot";
  if (endpoint_deck_middle_tier_15) {
    node_deck_middle_tier_15.position.copy(endpoint_deck_middle_tier_15.start);
    node_deck_middle_tier_15.rotation.set(0, 0, 0);
    node_deck_middle_tier_15.scale.set(1, 1, 1);
  } else {
    node_deck_middle_tier_15.position.set(0.6, 0.38, 12.42);
    node_deck_middle_tier_15.rotation.set(0.0, 0.0, 0.0);
    node_deck_middle_tier_15.scale.set(23.5, 0.22, 1.1);
  }
  node_deck_middle_tier_15.userData.sculptComponent = {"id": "deck-middle-tier", "name": "Middle offset courtyard deck tier", "level": "meso", "role": "static-part", "importance": 0.82, "confidence": 0.92, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A second rigid platform projects unevenly beyond the upper deck, matching the photographed stepped edge.", "geometryDescriptor": {"topologyIntent": "A second rigid platform projects unevenly beyond the upper deck, matching the photographed stepped edge.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 23.5, "height": 0.22, "depth": 1.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [0.6, 0.38, 12.42], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "deck-middle-tier", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "deck"}}, "material": "deck", "materialLayers": ["deck"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(148, 134, 128, 1.0)", "secondaryAlbedo": "rgba(192, 183, 178, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_deck_middle_tier_15.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "deck-middle-tier", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "deck"}};
  (nodes["root"] ?? root).add(node_deck_middle_tier_15);
  nodes["deck-middle-tier"] = node_deck_middle_tier_15;
  const mesh_deck_middle_tier_15Geometry = endpoint_deck_middle_tier_15
    ? new THREE.CylinderGeometry(endpoint_deck_middle_tier_15.endRadius, endpoint_deck_middle_tier_15.baseRadius, endpoint_deck_middle_tier_15.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_deck_middle_tier_15 = new THREE.Mesh(
    mesh_deck_middle_tier_15Geometry,
    materialMap["deck"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_deck_middle_tier_15.name = "Middle offset courtyard deck tier";
  if (endpoint_deck_middle_tier_15) {
    mesh_deck_middle_tier_15.position.copy(endpoint_deck_middle_tier_15.midpoint);
    mesh_deck_middle_tier_15.quaternion.copy(endpoint_deck_middle_tier_15.quaternion);
  }
  mesh_deck_middle_tier_15.castShadow = options.castShadow ?? true;
  mesh_deck_middle_tier_15.receiveShadow = options.receiveShadow ?? true;
  mesh_deck_middle_tier_15.userData.sculptComponent = {"id": "deck-middle-tier", "name": "Middle offset courtyard deck tier", "level": "meso", "role": "static-part", "importance": 0.82, "confidence": 0.92, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A second rigid platform projects unevenly beyond the upper deck, matching the photographed stepped edge.", "geometryDescriptor": {"topologyIntent": "A second rigid platform projects unevenly beyond the upper deck, matching the photographed stepped edge.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 23.5, "height": 0.22, "depth": 1.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [0.6, 0.38, 12.42], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "deck-middle-tier", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "deck"}}, "material": "deck", "materialLayers": ["deck"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(148, 134, 128, 1.0)", "secondaryAlbedo": "rgba(192, 183, 178, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_deck_middle_tier_15.add(mesh_deck_middle_tier_15);
  meshes["deck-middle-tier"] = mesh_deck_middle_tier_15;
  colliders["deck-middle-tier"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["deck-middle-tier"] ??= [];
  destructionGroups["deck-middle-tier"].push(node_deck_middle_tier_15);

  const attachment_deck_lower_tier_16 = null;
  const endpoint_deck_lower_tier_16 = makeAttachmentEndpoint(attachment_deck_lower_tier_16);
  const node_deck_lower_tier_16 = new THREE.Group();
  node_deck_lower_tier_16.name = "Lower broad courtyard step__pivot";
  if (endpoint_deck_lower_tier_16) {
    node_deck_lower_tier_16.position.copy(endpoint_deck_lower_tier_16.start);
    node_deck_lower_tier_16.rotation.set(0, 0, 0);
    node_deck_lower_tier_16.scale.set(1, 1, 1);
  } else {
    node_deck_lower_tier_16.position.set(5.0, 0.2, 13.36);
    node_deck_lower_tier_16.rotation.set(0.0, 0.0, 0.0);
    node_deck_lower_tier_16.scale.set(12.5, 0.18, 0.85);
  }
  node_deck_lower_tier_16.userData.sculptComponent = {"id": "deck-lower-tier", "name": "Lower broad courtyard step", "level": "meso", "role": "static-part", "importance": 0.78, "confidence": 0.9, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "The broad lower step creates the visible offset descent into the gravel courtyard.", "geometryDescriptor": {"topologyIntent": "The broad lower step creates the visible offset descent into the gravel courtyard.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 12.5, "height": 0.18, "depth": 0.85, "units": "meters", "confidence": 0.68}, "transform": {"position": [5.0, 0.2, 13.36], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "deck-lower-tier", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "deck"}}, "material": "deck", "materialLayers": ["deck"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(148, 134, 128, 1.0)", "secondaryAlbedo": "rgba(192, 183, 178, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_deck_lower_tier_16.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "deck-lower-tier", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "deck"}};
  (nodes["root"] ?? root).add(node_deck_lower_tier_16);
  nodes["deck-lower-tier"] = node_deck_lower_tier_16;
  const mesh_deck_lower_tier_16Geometry = endpoint_deck_lower_tier_16
    ? new THREE.CylinderGeometry(endpoint_deck_lower_tier_16.endRadius, endpoint_deck_lower_tier_16.baseRadius, endpoint_deck_lower_tier_16.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_deck_lower_tier_16 = new THREE.Mesh(
    mesh_deck_lower_tier_16Geometry,
    materialMap["deck"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_deck_lower_tier_16.name = "Lower broad courtyard step";
  if (endpoint_deck_lower_tier_16) {
    mesh_deck_lower_tier_16.position.copy(endpoint_deck_lower_tier_16.midpoint);
    mesh_deck_lower_tier_16.quaternion.copy(endpoint_deck_lower_tier_16.quaternion);
  }
  mesh_deck_lower_tier_16.castShadow = options.castShadow ?? true;
  mesh_deck_lower_tier_16.receiveShadow = options.receiveShadow ?? true;
  mesh_deck_lower_tier_16.userData.sculptComponent = {"id": "deck-lower-tier", "name": "Lower broad courtyard step", "level": "meso", "role": "static-part", "importance": 0.78, "confidence": 0.9, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "The broad lower step creates the visible offset descent into the gravel courtyard.", "geometryDescriptor": {"topologyIntent": "The broad lower step creates the visible offset descent into the gravel courtyard.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 12.5, "height": 0.18, "depth": 0.85, "units": "meters", "confidence": 0.68}, "transform": {"position": [5.0, 0.2, 13.36], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "deck-lower-tier", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "deck"}}, "material": "deck", "materialLayers": ["deck"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(148, 134, 128, 1.0)", "secondaryAlbedo": "rgba(192, 183, 178, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_deck_lower_tier_16.add(mesh_deck_lower_tier_16);
  meshes["deck-lower-tier"] = mesh_deck_lower_tier_16;
  colliders["deck-lower-tier"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["deck-lower-tier"] ??= [];
  destructionGroups["deck-lower-tier"].push(node_deck_lower_tier_16);

  const attachment_rear_upper_glazing_17 = null;
  const endpoint_rear_upper_glazing_17 = makeAttachmentEndpoint(attachment_rear_upper_glazing_17);
  const node_rear_upper_glazing_17 = new THREE.Group();
  node_rear_upper_glazing_17.name = "Rear wing upper glazing band__pivot";
  if (endpoint_rear_upper_glazing_17) {
    node_rear_upper_glazing_17.position.copy(endpoint_rear_upper_glazing_17.start);
    node_rear_upper_glazing_17.rotation.set(0, 0, 0);
    node_rear_upper_glazing_17.scale.set(1, 1, 1);
  } else {
    node_rear_upper_glazing_17.position.set(-5.0, 3.65, -3.76);
    node_rear_upper_glazing_17.rotation.set(0.0, 0.0, 0.0);
    node_rear_upper_glazing_17.scale.set(13.8, 1.25, 0.08);
  }
  node_rear_upper_glazing_17.userData.sculptComponent = {"id": "rear-upper-glazing", "name": "Rear wing upper glazing band", "level": "meso", "role": "static-part", "importance": 0.74, "confidence": 0.78, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A recessed horizontal row of upper classroom windows is visible across the left rear courtyard elevation.", "geometryDescriptor": {"topologyIntent": "A recessed horizontal row of upper classroom windows is visible across the left rear courtyard elevation.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 13.8, "height": 1.25, "depth": 0.08, "units": "meters", "confidence": 0.68}, "transform": {"position": [-5.0, 3.65, -3.76], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-upper-glazing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}}, "material": "glass", "materialLayers": ["glass"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(72, 112, 135, 1.0)", "secondaryAlbedo": "rgba(128, 155, 157, 1.0)", "materialClass": "glass", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_rear_upper_glazing_17.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-upper-glazing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}};
  (nodes["root"] ?? root).add(node_rear_upper_glazing_17);
  nodes["rear-upper-glazing"] = node_rear_upper_glazing_17;
  const mesh_rear_upper_glazing_17Geometry = endpoint_rear_upper_glazing_17
    ? new THREE.CylinderGeometry(endpoint_rear_upper_glazing_17.endRadius, endpoint_rear_upper_glazing_17.baseRadius, endpoint_rear_upper_glazing_17.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_rear_upper_glazing_17 = new THREE.Mesh(
    mesh_rear_upper_glazing_17Geometry,
    materialMap["glass"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_rear_upper_glazing_17.name = "Rear wing upper glazing band";
  if (endpoint_rear_upper_glazing_17) {
    mesh_rear_upper_glazing_17.position.copy(endpoint_rear_upper_glazing_17.midpoint);
    mesh_rear_upper_glazing_17.quaternion.copy(endpoint_rear_upper_glazing_17.quaternion);
  }
  mesh_rear_upper_glazing_17.castShadow = options.castShadow ?? true;
  mesh_rear_upper_glazing_17.receiveShadow = options.receiveShadow ?? true;
  mesh_rear_upper_glazing_17.userData.sculptComponent = {"id": "rear-upper-glazing", "name": "Rear wing upper glazing band", "level": "meso", "role": "static-part", "importance": 0.74, "confidence": 0.78, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A recessed horizontal row of upper classroom windows is visible across the left rear courtyard elevation.", "geometryDescriptor": {"topologyIntent": "A recessed horizontal row of upper classroom windows is visible across the left rear courtyard elevation.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 13.8, "height": 1.25, "depth": 0.08, "units": "meters", "confidence": 0.68}, "transform": {"position": [-5.0, 3.65, -3.76], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-upper-glazing", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "glass"}}, "material": "glass", "materialLayers": ["glass"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(72, 112, 135, 1.0)", "secondaryAlbedo": "rgba(128, 155, 157, 1.0)", "materialClass": "glass", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_rear_upper_glazing_17.add(mesh_rear_upper_glazing_17);
  meshes["rear-upper-glazing"] = mesh_rear_upper_glazing_17;
  colliders["rear-upper-glazing"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["rear-upper-glazing"] ??= [];
  destructionGroups["rear-upper-glazing"].push(node_rear_upper_glazing_17);

  const attachment_rear_timber_band_18 = null;
  const endpoint_rear_timber_band_18 = makeAttachmentEndpoint(attachment_rear_timber_band_18);
  const node_rear_timber_band_18 = new THREE.Group();
  node_rear_timber_band_18.name = "Rear wing timber spandrel band__pivot";
  if (endpoint_rear_timber_band_18) {
    node_rear_timber_band_18.position.copy(endpoint_rear_timber_band_18.start);
    node_rear_timber_band_18.rotation.set(0, 0, 0);
    node_rear_timber_band_18.scale.set(1, 1, 1);
  } else {
    node_rear_timber_band_18.position.set(-5.0, 2.25, -3.72);
    node_rear_timber_band_18.rotation.set(0.0, 0.0, 0.0);
    node_rear_timber_band_18.scale.set(14.2, 0.72, 0.1);
  }
  node_rear_timber_band_18.userData.sculptComponent = {"id": "rear-timber-band", "name": "Rear wing timber spandrel band", "level": "meso", "role": "static-part", "importance": 0.68, "confidence": 0.82, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Warm horizontal timber boards form the photographed spandrel below the rear glazing.", "geometryDescriptor": {"topologyIntent": "Warm horizontal timber boards form the photographed spandrel below the rear glazing.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 14.2, "height": 0.72, "depth": 0.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [-5.0, 2.25, -3.72], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-timber-band", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "timber"}}, "material": "timber", "materialLayers": ["timber"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(139, 113, 96, 1.0)", "secondaryAlbedo": "rgba(207, 187, 170, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_rear_timber_band_18.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-timber-band", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "timber"}};
  (nodes["root"] ?? root).add(node_rear_timber_band_18);
  nodes["rear-timber-band"] = node_rear_timber_band_18;
  const mesh_rear_timber_band_18Geometry = endpoint_rear_timber_band_18
    ? new THREE.CylinderGeometry(endpoint_rear_timber_band_18.endRadius, endpoint_rear_timber_band_18.baseRadius, endpoint_rear_timber_band_18.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_rear_timber_band_18 = new THREE.Mesh(
    mesh_rear_timber_band_18Geometry,
    materialMap["timber"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_rear_timber_band_18.name = "Rear wing timber spandrel band";
  if (endpoint_rear_timber_band_18) {
    mesh_rear_timber_band_18.position.copy(endpoint_rear_timber_band_18.midpoint);
    mesh_rear_timber_band_18.quaternion.copy(endpoint_rear_timber_band_18.quaternion);
  }
  mesh_rear_timber_band_18.castShadow = options.castShadow ?? true;
  mesh_rear_timber_band_18.receiveShadow = options.receiveShadow ?? true;
  mesh_rear_timber_band_18.userData.sculptComponent = {"id": "rear-timber-band", "name": "Rear wing timber spandrel band", "level": "meso", "role": "static-part", "importance": 0.68, "confidence": 0.82, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "Warm horizontal timber boards form the photographed spandrel below the rear glazing.", "geometryDescriptor": {"topologyIntent": "Warm horizontal timber boards form the photographed spandrel below the rear glazing.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 14.2, "height": 0.72, "depth": 0.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [-5.0, 2.25, -3.72], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "rear-timber-band", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "timber"}}, "material": "timber", "materialLayers": ["timber"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(139, 113, 96, 1.0)", "secondaryAlbedo": "rgba(207, 187, 170, 1.0)", "materialClass": "wood", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_rear_timber_band_18.add(mesh_rear_timber_band_18);
  meshes["rear-timber-band"] = mesh_rear_timber_band_18;
  colliders["rear-timber-band"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["rear-timber-band"] ??= [];
  destructionGroups["rear-timber-band"].push(node_rear_timber_band_18);

  const attachment_flower_screen_system_19 = null;
  const endpoint_flower_screen_system_19 = makeAttachmentEndpoint(attachment_flower_screen_system_19);
  const node_flower_screen_system_19 = new THREE.Group();
  node_flower_screen_system_19.name = "Perforated Greenlandic flower facade screens__pivot";
  if (endpoint_flower_screen_system_19) {
    node_flower_screen_system_19.position.copy(endpoint_flower_screen_system_19.start);
    node_flower_screen_system_19.rotation.set(0, 0, 0);
    node_flower_screen_system_19.scale.set(1, 1, 1);
  } else {
    node_flower_screen_system_19.position.set(12.2, 2.0, 10.11);
    node_flower_screen_system_19.rotation.set(0.0, 0.0, 0.0);
    node_flower_screen_system_19.scale.set(1.0, 1.0, 1.0);
  }
  node_flower_screen_system_19.userData.sculptComponent = {"id": "flower-screen-system", "name": "Perforated Greenlandic flower facade screens", "level": "meso", "role": "static-part", "importance": 1.0, "confidence": 0.99, "primitive": "extrude", "topologyClass": "conforming-shell", "topologyRationale": "A thin aluminium plate uses actual tessellated oval cutouts arranged as flower heads, stems, and leaves rather than a painted motif.", "geometryDescriptor": {"topologyIntent": "perforated botanical aluminium screen", "profile2D": {"points": [[-1.1, -1.35], [1.1, -1.35], [1.1, 1.35], [-1.1, 1.35]], "depth": 0.04, "ovalHoles": [{"cx": 0.0, "cy": 0.55, "rx": 0.13, "ry": 0.13}, {"cx": 0.0, "cy": 0.82, "rx": 0.09, "ry": 0.18}, {"cx": 0.0, "cy": 0.28, "rx": 0.09, "ry": 0.18}, {"cx": 0.27, "cy": 0.55, "rx": 0.18, "ry": 0.09}, {"cx": -0.27, "cy": 0.55, "rx": 0.18, "ry": 0.09}, {"cx": 0.19, "cy": 0.74, "rx": 0.11, "ry": 0.14}, {"cx": -0.19, "cy": 0.74, "rx": 0.11, "ry": 0.14}, {"cx": 0.19, "cy": 0.36, "rx": 0.11, "ry": 0.14}, {"cx": -0.19, "cy": 0.36, "rx": 0.11, "ry": 0.14}, {"cx": -0.55, "cy": -0.35, "rx": 0.1, "ry": 0.1}, {"cx": -0.55, "cy": -0.12, "rx": 0.08, "ry": 0.15}, {"cx": -0.35, "cy": -0.35, "rx": 0.14, "ry": 0.08}, {"cx": -0.75, "cy": -0.35, "rx": 0.14, "ry": 0.08}, {"cx": 0.55, "cy": -0.52, "rx": 0.11, "ry": 0.11}, {"cx": 0.55, "cy": -0.27, "rx": 0.08, "ry": 0.16}, {"cx": 0.76, "cy": -0.52, "rx": 0.14, "ry": 0.08}, {"cx": 0.34, "cy": -0.52, "rx": 0.14, "ry": 0.08}, {"cx": -0.2, "cy": -0.85, "rx": 0.1, "ry": 0.22}, {"cx": 0.12, "cy": -0.98, "rx": 0.18, "ry": 0.08}, {"cx": 0.34, "cy": -0.78, "rx": 0.16, "ry": 0.08}]}, "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.01, "segments": 1}, "deformationStack": [], "uvStrategy": "planar facade UVs", "normalStrategy": "hard plate normals and cutout edges"}, "parent": null, "attachment": null, "dimensions": {"width": 2.2, "height": 2.7, "depth": 0.04, "units": "meters", "confidence": 0.68}, "transform": {"position": [12.2, 2.0, 10.11], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "flower-screen-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}}, "material": "coated-metal", "materialLayers": ["coated-metal"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(27, 30, 34, 1.0)", "secondaryAlbedo": "rgba(53, 64, 71, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "botanical-perforations", "type": "hole", "placement": "large flower and leaf silhouettes at several scales", "geometryEffect": "four observed circular hole diameters organized into botanical contours", "confidence": 0.99}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_flower_screen_system_19.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "flower-screen-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}};
  (nodes["root"] ?? root).add(node_flower_screen_system_19);
  nodes["flower-screen-system"] = node_flower_screen_system_19;
  const mesh_flower_screen_system_19Geometry = endpoint_flower_screen_system_19
    ? new THREE.CylinderGeometry(endpoint_flower_screen_system_19.endRadius, endpoint_flower_screen_system_19.baseRadius, endpoint_flower_screen_system_19.length, 32, 12)
    : buildExtrudeGeometry({"points": [[-1.1, -1.35], [1.1, -1.35], [1.1, 1.35], [-1.1, 1.35]], "depth": 0.04, "ovalHoles": [{"cx": 0.0, "cy": 0.55, "rx": 0.13, "ry": 0.13}, {"cx": 0.0, "cy": 0.82, "rx": 0.09, "ry": 0.18}, {"cx": 0.0, "cy": 0.28, "rx": 0.09, "ry": 0.18}, {"cx": 0.27, "cy": 0.55, "rx": 0.18, "ry": 0.09}, {"cx": -0.27, "cy": 0.55, "rx": 0.18, "ry": 0.09}, {"cx": 0.19, "cy": 0.74, "rx": 0.11, "ry": 0.14}, {"cx": -0.19, "cy": 0.74, "rx": 0.11, "ry": 0.14}, {"cx": 0.19, "cy": 0.36, "rx": 0.11, "ry": 0.14}, {"cx": -0.19, "cy": 0.36, "rx": 0.11, "ry": 0.14}, {"cx": -0.55, "cy": -0.35, "rx": 0.1, "ry": 0.1}, {"cx": -0.55, "cy": -0.12, "rx": 0.08, "ry": 0.15}, {"cx": -0.35, "cy": -0.35, "rx": 0.14, "ry": 0.08}, {"cx": -0.75, "cy": -0.35, "rx": 0.14, "ry": 0.08}, {"cx": 0.55, "cy": -0.52, "rx": 0.11, "ry": 0.11}, {"cx": 0.55, "cy": -0.27, "rx": 0.08, "ry": 0.16}, {"cx": 0.76, "cy": -0.52, "rx": 0.14, "ry": 0.08}, {"cx": 0.34, "cy": -0.52, "rx": 0.14, "ry": 0.08}, {"cx": -0.2, "cy": -0.85, "rx": 0.1, "ry": 0.22}, {"cx": 0.12, "cy": -0.98, "rx": 0.18, "ry": 0.08}, {"cx": 0.34, "cy": -0.78, "rx": 0.16, "ry": 0.08}]});
  const mesh_flower_screen_system_19 = new THREE.Mesh(
    mesh_flower_screen_system_19Geometry,
    materialMap["coated-metal"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_flower_screen_system_19.name = "Perforated Greenlandic flower facade screens";
  if (endpoint_flower_screen_system_19) {
    mesh_flower_screen_system_19.position.copy(endpoint_flower_screen_system_19.midpoint);
    mesh_flower_screen_system_19.quaternion.copy(endpoint_flower_screen_system_19.quaternion);
  }
  mesh_flower_screen_system_19.castShadow = options.castShadow ?? true;
  mesh_flower_screen_system_19.receiveShadow = options.receiveShadow ?? true;
  mesh_flower_screen_system_19.userData.sculptComponent = {"id": "flower-screen-system", "name": "Perforated Greenlandic flower facade screens", "level": "meso", "role": "static-part", "importance": 1.0, "confidence": 0.99, "primitive": "extrude", "topologyClass": "conforming-shell", "topologyRationale": "A thin aluminium plate uses actual tessellated oval cutouts arranged as flower heads, stems, and leaves rather than a painted motif.", "geometryDescriptor": {"topologyIntent": "perforated botanical aluminium screen", "profile2D": {"points": [[-1.1, -1.35], [1.1, -1.35], [1.1, 1.35], [-1.1, 1.35]], "depth": 0.04, "ovalHoles": [{"cx": 0.0, "cy": 0.55, "rx": 0.13, "ry": 0.13}, {"cx": 0.0, "cy": 0.82, "rx": 0.09, "ry": 0.18}, {"cx": 0.0, "cy": 0.28, "rx": 0.09, "ry": 0.18}, {"cx": 0.27, "cy": 0.55, "rx": 0.18, "ry": 0.09}, {"cx": -0.27, "cy": 0.55, "rx": 0.18, "ry": 0.09}, {"cx": 0.19, "cy": 0.74, "rx": 0.11, "ry": 0.14}, {"cx": -0.19, "cy": 0.74, "rx": 0.11, "ry": 0.14}, {"cx": 0.19, "cy": 0.36, "rx": 0.11, "ry": 0.14}, {"cx": -0.19, "cy": 0.36, "rx": 0.11, "ry": 0.14}, {"cx": -0.55, "cy": -0.35, "rx": 0.1, "ry": 0.1}, {"cx": -0.55, "cy": -0.12, "rx": 0.08, "ry": 0.15}, {"cx": -0.35, "cy": -0.35, "rx": 0.14, "ry": 0.08}, {"cx": -0.75, "cy": -0.35, "rx": 0.14, "ry": 0.08}, {"cx": 0.55, "cy": -0.52, "rx": 0.11, "ry": 0.11}, {"cx": 0.55, "cy": -0.27, "rx": 0.08, "ry": 0.16}, {"cx": 0.76, "cy": -0.52, "rx": 0.14, "ry": 0.08}, {"cx": 0.34, "cy": -0.52, "rx": 0.14, "ry": 0.08}, {"cx": -0.2, "cy": -0.85, "rx": 0.1, "ry": 0.22}, {"cx": 0.12, "cy": -0.98, "rx": 0.18, "ry": 0.08}, {"cx": 0.34, "cy": -0.78, "rx": 0.16, "ry": 0.08}]}, "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.01, "segments": 1}, "deformationStack": [], "uvStrategy": "planar facade UVs", "normalStrategy": "hard plate normals and cutout edges"}, "parent": null, "attachment": null, "dimensions": {"width": 2.2, "height": 2.7, "depth": 0.04, "units": "meters", "confidence": 0.68}, "transform": {"position": [12.2, 2.0, 10.11], "rotation": [0, 0, 0], "scale": [1, 1, 1]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "flower-screen-system", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}}, "material": "coated-metal", "materialLayers": ["coated-metal"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(27, 30, 34, 1.0)", "secondaryAlbedo": "rgba(53, 64, 71, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [{"id": "botanical-perforations", "type": "hole", "placement": "large flower and leaf silhouettes at several scales", "geometryEffect": "four observed circular hole diameters organized into botanical contours", "confidence": 0.99}], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_flower_screen_system_19.add(mesh_flower_screen_system_19);
  meshes["flower-screen-system"] = mesh_flower_screen_system_19;
  colliders["flower-screen-system"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["flower-screen-system"] ??= [];
  destructionGroups["flower-screen-system"].push(node_flower_screen_system_19);

  const attachment_facade_transom_20 = null;
  const endpoint_facade_transom_20 = makeAttachmentEndpoint(attachment_facade_transom_20);
  const node_facade_transom_20 = new THREE.Group();
  node_facade_transom_20.name = "Continuous courtyard window transom__pivot";
  if (endpoint_facade_transom_20) {
    node_facade_transom_20.position.copy(endpoint_facade_transom_20.start);
    node_facade_transom_20.rotation.set(0, 0, 0);
    node_facade_transom_20.scale.set(1, 1, 1);
  } else {
    node_facade_transom_20.position.set(2.0, 2.55, 10.13);
    node_facade_transom_20.rotation.set(0.0, 0.0, 0.0);
    node_facade_transom_20.scale.set(22.8, 0.065, 0.1);
  }
  node_facade_transom_20.userData.sculptComponent = {"id": "facade-transom", "name": "Continuous courtyard window transom", "level": "micro", "role": "static-part", "importance": 0.62, "confidence": 0.9, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A slender rigid dark rail divides upper and lower glazing proportions across the photographed facade.", "geometryDescriptor": {"topologyIntent": "A slender rigid dark rail divides upper and lower glazing proportions across the photographed facade.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 22.8, "height": 0.065, "depth": 0.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 2.55, 10.13], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "facade-transom", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}}, "material": "coated-metal", "materialLayers": ["coated-metal"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(27, 30, 34, 1.0)", "secondaryAlbedo": "rgba(53, 64, 71, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_facade_transom_20.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "facade-transom", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}};
  (nodes["root"] ?? root).add(node_facade_transom_20);
  nodes["facade-transom"] = node_facade_transom_20;
  const mesh_facade_transom_20Geometry = endpoint_facade_transom_20
    ? new THREE.CylinderGeometry(endpoint_facade_transom_20.endRadius, endpoint_facade_transom_20.baseRadius, endpoint_facade_transom_20.length, 32, 12)
    : new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
  const mesh_facade_transom_20 = new THREE.Mesh(
    mesh_facade_transom_20Geometry,
    materialMap["coated-metal"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_facade_transom_20.name = "Continuous courtyard window transom";
  if (endpoint_facade_transom_20) {
    mesh_facade_transom_20.position.copy(endpoint_facade_transom_20.midpoint);
    mesh_facade_transom_20.quaternion.copy(endpoint_facade_transom_20.quaternion);
  }
  mesh_facade_transom_20.castShadow = options.castShadow ?? true;
  mesh_facade_transom_20.receiveShadow = options.receiveShadow ?? true;
  mesh_facade_transom_20.userData.sculptComponent = {"id": "facade-transom", "name": "Continuous courtyard window transom", "level": "micro", "role": "static-part", "importance": 0.62, "confidence": 0.9, "primitive": "box", "topologyClass": "assembled-solid", "topologyRationale": "A slender rigid dark rail divides upper and lower glazing proportions across the photographed facade.", "geometryDescriptor": {"topologyIntent": "A slender rigid dark rail divides upper and lower glazing proportions across the photographed facade.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 22.8, "height": 0.065, "depth": 0.1, "units": "meters", "confidence": 0.68}, "transform": {"position": [2, 2.55, 10.13], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "facade-transom", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "coated-metal"}}, "material": "coated-metal", "materialLayers": ["coated-metal"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(27, 30, 34, 1.0)", "secondaryAlbedo": "rgba(53, 64, 71, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_facade_transom_20.add(mesh_facade_transom_20);
  meshes["facade-transom"] = mesh_facade_transom_20;
  colliders["facade-transom"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["facade-transom"] ??= [];
  destructionGroups["facade-transom"].push(node_facade_transom_20);

  const attachment_door_pull_handle_21 = null;
  const endpoint_door_pull_handle_21 = makeAttachmentEndpoint(attachment_door_pull_handle_21);
  const node_door_pull_handle_21 = new THREE.Group();
  node_door_pull_handle_21.name = "Galvanized courtyard door pull__pivot";
  if (endpoint_door_pull_handle_21) {
    node_door_pull_handle_21.position.copy(endpoint_door_pull_handle_21.start);
    node_door_pull_handle_21.rotation.set(0, 0, 0);
    node_door_pull_handle_21.scale.set(1, 1, 1);
  } else {
    node_door_pull_handle_21.position.set(4.32, 1.45, 10.2);
    node_door_pull_handle_21.rotation.set(0.0, 0.0, 0.0);
    node_door_pull_handle_21.scale.set(0.045, 0.48, 0.045);
  }
  node_door_pull_handle_21.userData.sculptComponent = {"id": "door-pull-handle", "name": "Galvanized courtyard door pull", "level": "micro", "role": "static-part", "importance": 0.58, "confidence": 0.9, "primitive": "cylinder", "topologyClass": "assembled-solid", "topologyRationale": "A narrow raised vertical metal pull makes the glazed door assembly legible at close range.", "geometryDescriptor": {"topologyIntent": "A narrow raised vertical metal pull makes the glazed door assembly legible at close range.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 0.045, "height": 0.48, "depth": 0.045, "units": "meters", "confidence": 0.68}, "transform": {"position": [4.32, 1.45, 10.2], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "door-pull-handle", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "galvanized"}}, "material": "galvanized", "materialLayers": ["galvanized"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(167, 176, 182, 1.0)", "secondaryAlbedo": "rgba(212, 218, 223, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_door_pull_handle_21.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "door-pull-handle", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "galvanized"}};
  (nodes["root"] ?? root).add(node_door_pull_handle_21);
  nodes["door-pull-handle"] = node_door_pull_handle_21;
  const mesh_door_pull_handle_21Geometry = endpoint_door_pull_handle_21
    ? new THREE.CylinderGeometry(endpoint_door_pull_handle_21.endRadius, endpoint_door_pull_handle_21.baseRadius, endpoint_door_pull_handle_21.length, 32, 12)
    : new THREE.CylinderGeometry(0.5, 0.5, 1, 48, 16);
  const mesh_door_pull_handle_21 = new THREE.Mesh(
    mesh_door_pull_handle_21Geometry,
    materialMap["galvanized"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_door_pull_handle_21.name = "Galvanized courtyard door pull";
  if (endpoint_door_pull_handle_21) {
    mesh_door_pull_handle_21.position.copy(endpoint_door_pull_handle_21.midpoint);
    mesh_door_pull_handle_21.quaternion.copy(endpoint_door_pull_handle_21.quaternion);
  }
  mesh_door_pull_handle_21.castShadow = options.castShadow ?? true;
  mesh_door_pull_handle_21.receiveShadow = options.receiveShadow ?? true;
  mesh_door_pull_handle_21.userData.sculptComponent = {"id": "door-pull-handle", "name": "Galvanized courtyard door pull", "level": "micro", "role": "static-part", "importance": 0.58, "confidence": 0.9, "primitive": "cylinder", "topologyClass": "assembled-solid", "topologyRationale": "A narrow raised vertical metal pull makes the glazed door assembly legible at close range.", "geometryDescriptor": {"topologyIntent": "A narrow raised vertical metal pull makes the glazed door assembly legible at close range.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 0.045, "height": 0.48, "depth": 0.045, "units": "meters", "confidence": 0.68}, "transform": {"position": [4.32, 1.45, 10.2], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "door-pull-handle", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "galvanized"}}, "material": "galvanized", "materialLayers": ["galvanized"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(167, 176, 182, 1.0)", "secondaryAlbedo": "rgba(212, 218, 223, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_door_pull_handle_21.add(mesh_door_pull_handle_21);
  meshes["door-pull-handle"] = mesh_door_pull_handle_21;
  colliders["door-pull-handle"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["door-pull-handle"] ??= [];
  destructionGroups["door-pull-handle"].push(node_door_pull_handle_21);

  const attachment_roof_vent_stack_22 = null;
  const endpoint_roof_vent_stack_22 = makeAttachmentEndpoint(attachment_roof_vent_stack_22);
  const node_roof_vent_stack_22 = new THREE.Group();
  node_roof_vent_stack_22.name = "Roof ventilation stack__pivot";
  if (endpoint_roof_vent_stack_22) {
    node_roof_vent_stack_22.position.copy(endpoint_roof_vent_stack_22.start);
    node_roof_vent_stack_22.rotation.set(0, 0, 0);
    node_roof_vent_stack_22.scale.set(1, 1, 1);
  } else {
    node_roof_vent_stack_22.position.set(5.2, 6.15, 6.5);
    node_roof_vent_stack_22.rotation.set(0.0, 0.0, 0.0);
    node_roof_vent_stack_22.scale.set(0.32, 0.78, 0.32);
  }
  node_roof_vent_stack_22.userData.sculptComponent = {"id": "roof-vent-stack", "name": "Roof ventilation stack", "level": "micro", "role": "static-part", "importance": 0.54, "confidence": 0.88, "primitive": "cylinder", "topologyClass": "assembled-solid", "topologyRationale": "The reference includes a short capped metal ventilation stack above the foreground roof line.", "geometryDescriptor": {"topologyIntent": "The reference includes a short capped metal ventilation stack above the foreground roof line.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 0.32, "height": 0.78, "depth": 0.32, "units": "meters", "confidence": 0.68}, "transform": {"position": [5.2, 6.15, 6.5], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "roof-vent-stack", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "galvanized"}}, "material": "galvanized", "materialLayers": ["galvanized"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(167, 176, 182, 1.0)", "secondaryAlbedo": "rgba(212, 218, 223, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_roof_vent_stack_22.userData.actionProfile = {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "roof-vent-stack", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "galvanized"}};
  (nodes["root"] ?? root).add(node_roof_vent_stack_22);
  nodes["roof-vent-stack"] = node_roof_vent_stack_22;
  const mesh_roof_vent_stack_22Geometry = endpoint_roof_vent_stack_22
    ? new THREE.CylinderGeometry(endpoint_roof_vent_stack_22.endRadius, endpoint_roof_vent_stack_22.baseRadius, endpoint_roof_vent_stack_22.length, 32, 12)
    : new THREE.CylinderGeometry(0.5, 0.5, 1, 48, 16);
  const mesh_roof_vent_stack_22 = new THREE.Mesh(
    mesh_roof_vent_stack_22Geometry,
    materialMap["galvanized"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  mesh_roof_vent_stack_22.name = "Roof ventilation stack";
  if (endpoint_roof_vent_stack_22) {
    mesh_roof_vent_stack_22.position.copy(endpoint_roof_vent_stack_22.midpoint);
    mesh_roof_vent_stack_22.quaternion.copy(endpoint_roof_vent_stack_22.quaternion);
  }
  mesh_roof_vent_stack_22.castShadow = options.castShadow ?? true;
  mesh_roof_vent_stack_22.receiveShadow = options.receiveShadow ?? true;
  mesh_roof_vent_stack_22.userData.sculptComponent = {"id": "roof-vent-stack", "name": "Roof ventilation stack", "level": "micro", "role": "static-part", "importance": 0.54, "confidence": 0.88, "primitive": "cylinder", "topologyClass": "assembled-solid", "topologyRationale": "The reference includes a short capped metal ventilation stack above the foreground roof line.", "geometryDescriptor": {"topologyIntent": "The reference includes a short capped metal ventilation stack above the foreground roof line.", "edgeTreatment": {"type": "chamfer", "bevelRadius": 0.025, "segments": 2}, "deformationStack": [], "uvStrategy": "world-scale architectural UVs", "normalStrategy": "area-weighted vertex normals with authored hard edges"}, "parent": null, "attachment": null, "dimensions": {"width": 0.32, "height": 0.78, "depth": 0.32, "units": "meters", "confidence": 0.68}, "transform": {"position": [5.2, 6.15, 6.5], "rotation": [0, 0, 0]}, "actionProfile": {"animationRole": "static-part", "pivot": {"mode": "component-origin", "localPosition": [0, 0, 0], "axis": [0, 1, 0], "confidence": 0.9}, "transformChannels": {"translate": true, "rotate": true, "scale": true, "bend": false, "twist": false, "detach": false, "visibility": true, "materialState": true}, "sockets": [], "collider": {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"}, "constraints": [], "destruction": {"breakable": false, "fractureGroup": "roof-vent-stack", "seamRefs": [], "detachableFragments": [], "breakImpulse": 0.0, "debrisMaterial": "galvanized"}}, "material": "galvanized", "materialLayers": ["galvanized"], "colorMaterialRecipe": {"dominantAlbedo": "rgba(167, 176, 182, 1.0)", "secondaryAlbedo": "rgba(212, 218, 223, 1.0)", "materialClass": "metal", "materialClassConfidence": 0.85}, "deformations": [], "joints": [], "seams": [], "localFeatures": [], "surfaceDetail": {"macroRoughness": 0.08, "microRoughness": 0.04, "bumpAmplitude": 0.012, "normalPattern": "material-driven", "displacementPattern": "none", "occlusionPattern": "seam-and-contact AO", "edgeWearPattern": "reference-limited", "notes": "surface detail is controlled by the assigned material"}, "evidenceRefs": ["courtyard-three-quarter"], "details": [], "fidelityTier": "structural-pass"};
  node_roof_vent_stack_22.add(mesh_roof_vent_stack_22);
  meshes["roof-vent-stack"] = mesh_roof_vent_stack_22;
  colliders["roof-vent-stack"] = {"type": "box", "offset": [0, 0, 0], "scale": [1, 1, 1], "isTrigger": false, "notes": "runtime proxy, never use the visual mesh as a collider"};
  destructionGroups["roof-vent-stack"] ??= [];
  destructionGroups["roof-vent-stack"].push(node_roof_vent_stack_22);

  // repetition system: roof-standing-seams (InstancedMesh, linear-authored, count=54, level=meso)
  {
    const parent = nodes["foreground-roof"] ?? root;
    const geo = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const mat = materialMap["roof"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 });
    const scl = [0.025, 2.58, 0.025];
    const axis = new THREE.Vector3(0.0, 0.0, 1.0).normalize();
    const origin = new THREE.Vector3(-1.97, 1.16, 13.25);
    const authoredRotation = new THREE.Euler(0.0, 0.0, -0.42);
    const radius = 0.0;
    const spacing = 0.5;
    const spacingPattern = [];
    const seed = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const perp = new THREE.Vector3().crossVectors(axis, seed).normalize();
    // One InstancedMesh = one draw call for all repeated parts (teeth/fasteners/spokes),
    // replacing the former per-instance Mesh clone loop (real-time perf principle).
    const cluster = new THREE.InstancedMesh(geo, mat, 54);
    const _m = new THREE.Matrix4();
    const _p = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(scl[0], scl[1], scl[2]);
    const placementMode = "linear-authored";
    const offsets: number[] = new Array(54).fill(0);
    if (placementMode !== 'radial' && placementMode !== 'radial-authored') {
      let cursor = 0;
      for (let i = 1; i < 54; i++) {
        const step = spacingPattern.length > 0
          ? Number(spacingPattern[(i - 1) % spacingPattern.length])
          : spacing;
        cursor += Number.isFinite(step) ? step : spacing;
        offsets[i] = cursor;
      }
      const centerOffset = (offsets[0] + offsets[54 - 1]) * 0.5;
      for (let i = 0; i < offsets.length; i++) offsets[i] -= centerOffset;
    }
    for (let i = 0; i < 54; i++) {
      if (placementMode === 'radial' || placementMode === 'radial-authored') {
        const ang = ((0.0) + (i * 360) / 54) * Math.PI / 180;
        const dir = perp.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        _p.copy(origin).addScaledVector(dir, radius);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      } else {
        _p.copy(origin).addScaledVector(axis, offsets[i]);
        _q.setFromEuler(authoredRotation);
      }
      _m.compose(_p, _q, _s);
      cluster.setMatrixAt(i, _m);
    }
    cluster.instanceMatrix.needsUpdate = true;
    cluster.castShadow = options.castShadow ?? true;
    cluster.receiveShadow = options.receiveShadow ?? true;
    cluster.name = "roof-standing-seams";
    // Component pivot nodes carry their primitive dimensions as scale. Repetition
    // coordinates and instanceScale are already authored in metres, so cancel only
    // the inherited parent scale while preserving its position and rotation.
    cluster.scale.set(
      Math.abs(parent.scale.x) > 1e-6 ? 1 / parent.scale.x : 1,
      Math.abs(parent.scale.y) > 1e-6 ? 1 / parent.scale.y : 1,
      Math.abs(parent.scale.z) > 1e-6 ? 1 / parent.scale.z : 1,
    );
    parent.add(cluster);
  }

  // repetition system: snow-parallel-rails (InstancedMesh, linear-authored, count=2, level=meso)
  {
    const parent = nodes["snow-retention-system"] ?? root;
    const geo = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const mat = materialMap["galvanized"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 });
    const scl = [27.0, 0.035, 0.035];
    const axis = new THREE.Vector3(0.0, 1.0, 0.0).normalize();
    const origin = new THREE.Vector3(0.0, 0.0, 0.0);
    const authoredRotation = new THREE.Euler(0.0, 0.0, 0.0);
    const radius = 0.0;
    const spacing = 0.18;
    const spacingPattern = [];
    const seed = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const perp = new THREE.Vector3().crossVectors(axis, seed).normalize();
    // One InstancedMesh = one draw call for all repeated parts (teeth/fasteners/spokes),
    // replacing the former per-instance Mesh clone loop (real-time perf principle).
    const cluster = new THREE.InstancedMesh(geo, mat, 2);
    const _m = new THREE.Matrix4();
    const _p = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(scl[0], scl[1], scl[2]);
    const placementMode = "linear-authored";
    const offsets: number[] = new Array(2).fill(0);
    if (placementMode !== 'radial' && placementMode !== 'radial-authored') {
      let cursor = 0;
      for (let i = 1; i < 2; i++) {
        const step = spacingPattern.length > 0
          ? Number(spacingPattern[(i - 1) % spacingPattern.length])
          : spacing;
        cursor += Number.isFinite(step) ? step : spacing;
        offsets[i] = cursor;
      }
      const centerOffset = (offsets[0] + offsets[2 - 1]) * 0.5;
      for (let i = 0; i < offsets.length; i++) offsets[i] -= centerOffset;
    }
    for (let i = 0; i < 2; i++) {
      if (placementMode === 'radial' || placementMode === 'radial-authored') {
        const ang = ((0.0) + (i * 360) / 2) * Math.PI / 180;
        const dir = perp.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        _p.copy(origin).addScaledVector(dir, radius);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      } else {
        _p.copy(origin).addScaledVector(axis, offsets[i]);
        _q.setFromEuler(authoredRotation);
      }
      _m.compose(_p, _q, _s);
      cluster.setMatrixAt(i, _m);
    }
    cluster.instanceMatrix.needsUpdate = true;
    cluster.castShadow = options.castShadow ?? true;
    cluster.receiveShadow = options.receiveShadow ?? true;
    cluster.name = "snow-parallel-rails";
    // Component pivot nodes carry their primitive dimensions as scale. Repetition
    // coordinates and instanceScale are already authored in metres, so cancel only
    // the inherited parent scale while preserving its position and rotation.
    cluster.scale.set(
      Math.abs(parent.scale.x) > 1e-6 ? 1 / parent.scale.x : 1,
      Math.abs(parent.scale.y) > 1e-6 ? 1 / parent.scale.y : 1,
      Math.abs(parent.scale.z) > 1e-6 ? 1 / parent.scale.z : 1,
    );
    parent.add(cluster);
  }

  // repetition system: snow-rail-stanchions (InstancedMesh, linear-authored, count=42, level=meso)
  {
    const parent = nodes["snow-retention-system"] ?? root;
    const geo = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const mat = materialMap["galvanized"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 });
    const scl = [0.035, 0.32, 0.035];
    const axis = new THREE.Vector3(1.0, 0.0, 0.0).normalize();
    const origin = new THREE.Vector3(0.0, 0.05, 0.0);
    const authoredRotation = new THREE.Euler(0.0, 0.0, 0.0);
    const radius = 0.0;
    const spacing = 0.65;
    const spacingPattern = [];
    const seed = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const perp = new THREE.Vector3().crossVectors(axis, seed).normalize();
    // One InstancedMesh = one draw call for all repeated parts (teeth/fasteners/spokes),
    // replacing the former per-instance Mesh clone loop (real-time perf principle).
    const cluster = new THREE.InstancedMesh(geo, mat, 42);
    const _m = new THREE.Matrix4();
    const _p = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(scl[0], scl[1], scl[2]);
    const placementMode = "linear-authored";
    const offsets: number[] = new Array(42).fill(0);
    if (placementMode !== 'radial' && placementMode !== 'radial-authored') {
      let cursor = 0;
      for (let i = 1; i < 42; i++) {
        const step = spacingPattern.length > 0
          ? Number(spacingPattern[(i - 1) % spacingPattern.length])
          : spacing;
        cursor += Number.isFinite(step) ? step : spacing;
        offsets[i] = cursor;
      }
      const centerOffset = (offsets[0] + offsets[42 - 1]) * 0.5;
      for (let i = 0; i < offsets.length; i++) offsets[i] -= centerOffset;
    }
    for (let i = 0; i < 42; i++) {
      if (placementMode === 'radial' || placementMode === 'radial-authored') {
        const ang = ((0.0) + (i * 360) / 42) * Math.PI / 180;
        const dir = perp.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        _p.copy(origin).addScaledVector(dir, radius);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      } else {
        _p.copy(origin).addScaledVector(axis, offsets[i]);
        _q.setFromEuler(authoredRotation);
      }
      _m.compose(_p, _q, _s);
      cluster.setMatrixAt(i, _m);
    }
    cluster.instanceMatrix.needsUpdate = true;
    cluster.castShadow = options.castShadow ?? true;
    cluster.receiveShadow = options.receiveShadow ?? true;
    cluster.name = "snow-rail-stanchions";
    // Component pivot nodes carry their primitive dimensions as scale. Repetition
    // coordinates and instanceScale are already authored in metres, so cancel only
    // the inherited parent scale while preserving its position and rotation.
    cluster.scale.set(
      Math.abs(parent.scale.x) > 1e-6 ? 1 / parent.scale.x : 1,
      Math.abs(parent.scale.y) > 1e-6 ? 1 / parent.scale.y : 1,
      Math.abs(parent.scale.z) > 1e-6 ? 1 / parent.scale.z : 1,
    );
    parent.add(cluster);
  }

  // repetition system: facade-mullions (InstancedMesh, cadence-authored, count=22, level=meso)
  {
    const parent = nodes["glazing-system"] ?? root;
    const geo = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const mat = materialMap["coated-metal"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 });
    const scl = [0.055, 2.4, 0.08];
    const axis = new THREE.Vector3(1.0, 0.0, 0.0).normalize();
    const origin = new THREE.Vector3(0.0, 0.0, 0.08);
    const authoredRotation = new THREE.Euler(0.0, 0.0, 0.0);
    const radius = 0.0;
    const spacing = 1.0;
    const spacingPattern = [0.75, 1.2, 0.55, 1.45];
    const seed = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const perp = new THREE.Vector3().crossVectors(axis, seed).normalize();
    // One InstancedMesh = one draw call for all repeated parts (teeth/fasteners/spokes),
    // replacing the former per-instance Mesh clone loop (real-time perf principle).
    const cluster = new THREE.InstancedMesh(geo, mat, 22);
    const _m = new THREE.Matrix4();
    const _p = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(scl[0], scl[1], scl[2]);
    const placementMode = "cadence-authored";
    const offsets: number[] = new Array(22).fill(0);
    if (placementMode !== 'radial' && placementMode !== 'radial-authored') {
      let cursor = 0;
      for (let i = 1; i < 22; i++) {
        const step = spacingPattern.length > 0
          ? Number(spacingPattern[(i - 1) % spacingPattern.length])
          : spacing;
        cursor += Number.isFinite(step) ? step : spacing;
        offsets[i] = cursor;
      }
      const centerOffset = (offsets[0] + offsets[22 - 1]) * 0.5;
      for (let i = 0; i < offsets.length; i++) offsets[i] -= centerOffset;
    }
    for (let i = 0; i < 22; i++) {
      if (placementMode === 'radial' || placementMode === 'radial-authored') {
        const ang = ((0.0) + (i * 360) / 22) * Math.PI / 180;
        const dir = perp.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        _p.copy(origin).addScaledVector(dir, radius);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      } else {
        _p.copy(origin).addScaledVector(axis, offsets[i]);
        _q.setFromEuler(authoredRotation);
      }
      _m.compose(_p, _q, _s);
      cluster.setMatrixAt(i, _m);
    }
    cluster.instanceMatrix.needsUpdate = true;
    cluster.castShadow = options.castShadow ?? true;
    cluster.receiveShadow = options.receiveShadow ?? true;
    cluster.name = "facade-mullions";
    // Component pivot nodes carry their primitive dimensions as scale. Repetition
    // coordinates and instanceScale are already authored in metres, so cancel only
    // the inherited parent scale while preserving its position and rotation.
    cluster.scale.set(
      Math.abs(parent.scale.x) > 1e-6 ? 1 / parent.scale.x : 1,
      Math.abs(parent.scale.y) > 1e-6 ? 1 / parent.scale.y : 1,
      Math.abs(parent.scale.z) > 1e-6 ? 1 / parent.scale.z : 1,
    );
    parent.add(cluster);
  }

  // repetition system: rear-window-mullions (InstancedMesh, linear-authored, count=10, level=meso)
  {
    const parent = nodes["rear-upper-glazing"] ?? root;
    const geo = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const mat = materialMap["coated-metal"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 });
    const scl = [0.045, 1.25, 0.055];
    const axis = new THREE.Vector3(1.0, 0.0, 0.0).normalize();
    const origin = new THREE.Vector3(0.0, 0.0, 0.06);
    const authoredRotation = new THREE.Euler(0.0, 0.0, 0.0);
    const radius = 0.0;
    const spacing = 1.35;
    const spacingPattern = [];
    const seed = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const perp = new THREE.Vector3().crossVectors(axis, seed).normalize();
    // One InstancedMesh = one draw call for all repeated parts (teeth/fasteners/spokes),
    // replacing the former per-instance Mesh clone loop (real-time perf principle).
    const cluster = new THREE.InstancedMesh(geo, mat, 10);
    const _m = new THREE.Matrix4();
    const _p = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(scl[0], scl[1], scl[2]);
    const placementMode = "linear-authored";
    const offsets: number[] = new Array(10).fill(0);
    if (placementMode !== 'radial' && placementMode !== 'radial-authored') {
      let cursor = 0;
      for (let i = 1; i < 10; i++) {
        const step = spacingPattern.length > 0
          ? Number(spacingPattern[(i - 1) % spacingPattern.length])
          : spacing;
        cursor += Number.isFinite(step) ? step : spacing;
        offsets[i] = cursor;
      }
      const centerOffset = (offsets[0] + offsets[10 - 1]) * 0.5;
      for (let i = 0; i < offsets.length; i++) offsets[i] -= centerOffset;
    }
    for (let i = 0; i < 10; i++) {
      if (placementMode === 'radial' || placementMode === 'radial-authored') {
        const ang = ((0.0) + (i * 360) / 10) * Math.PI / 180;
        const dir = perp.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        _p.copy(origin).addScaledVector(dir, radius);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      } else {
        _p.copy(origin).addScaledVector(axis, offsets[i]);
        _q.setFromEuler(authoredRotation);
      }
      _m.compose(_p, _q, _s);
      cluster.setMatrixAt(i, _m);
    }
    cluster.instanceMatrix.needsUpdate = true;
    cluster.castShadow = options.castShadow ?? true;
    cluster.receiveShadow = options.receiveShadow ?? true;
    cluster.name = "rear-window-mullions";
    // Component pivot nodes carry their primitive dimensions as scale. Repetition
    // coordinates and instanceScale are already authored in metres, so cancel only
    // the inherited parent scale while preserving its position and rotation.
    cluster.scale.set(
      Math.abs(parent.scale.x) > 1e-6 ? 1 / parent.scale.x : 1,
      Math.abs(parent.scale.y) > 1e-6 ? 1 / parent.scale.y : 1,
      Math.abs(parent.scale.z) > 1e-6 ? 1 / parent.scale.z : 1,
    );
    parent.add(cluster);
  }

  // repetition system: lantern-mullions (InstancedMesh, linear-authored, count=8, level=meso)
  {
    const parent = nodes["roof-lantern"] ?? root;
    const geo = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const mat = materialMap["coated-metal"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 });
    const scl = [0.045, 1.2, 0.055];
    const axis = new THREE.Vector3(1.0, 0.0, 0.0).normalize();
    const origin = new THREE.Vector3(0.0, 0.0, 1.9);
    const authoredRotation = new THREE.Euler(0.0, 0.0, 0.0);
    const radius = 0.0;
    const spacing = 0.9;
    const spacingPattern = [];
    const seed = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const perp = new THREE.Vector3().crossVectors(axis, seed).normalize();
    // One InstancedMesh = one draw call for all repeated parts (teeth/fasteners/spokes),
    // replacing the former per-instance Mesh clone loop (real-time perf principle).
    const cluster = new THREE.InstancedMesh(geo, mat, 8);
    const _m = new THREE.Matrix4();
    const _p = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(scl[0], scl[1], scl[2]);
    const placementMode = "linear-authored";
    const offsets: number[] = new Array(8).fill(0);
    if (placementMode !== 'radial' && placementMode !== 'radial-authored') {
      let cursor = 0;
      for (let i = 1; i < 8; i++) {
        const step = spacingPattern.length > 0
          ? Number(spacingPattern[(i - 1) % spacingPattern.length])
          : spacing;
        cursor += Number.isFinite(step) ? step : spacing;
        offsets[i] = cursor;
      }
      const centerOffset = (offsets[0] + offsets[8 - 1]) * 0.5;
      for (let i = 0; i < offsets.length; i++) offsets[i] -= centerOffset;
    }
    for (let i = 0; i < 8; i++) {
      if (placementMode === 'radial' || placementMode === 'radial-authored') {
        const ang = ((0.0) + (i * 360) / 8) * Math.PI / 180;
        const dir = perp.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        _p.copy(origin).addScaledVector(dir, radius);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      } else {
        _p.copy(origin).addScaledVector(axis, offsets[i]);
        _q.setFromEuler(authoredRotation);
      }
      _m.compose(_p, _q, _s);
      cluster.setMatrixAt(i, _m);
    }
    cluster.instanceMatrix.needsUpdate = true;
    cluster.castShadow = options.castShadow ?? true;
    cluster.receiveShadow = options.receiveShadow ?? true;
    cluster.name = "lantern-mullions";
    // Component pivot nodes carry their primitive dimensions as scale. Repetition
    // coordinates and instanceScale are already authored in metres, so cancel only
    // the inherited parent scale while preserving its position and rotation.
    cluster.scale.set(
      Math.abs(parent.scale.x) > 1e-6 ? 1 / parent.scale.x : 1,
      Math.abs(parent.scale.y) > 1e-6 ? 1 / parent.scale.y : 1,
      Math.abs(parent.scale.z) > 1e-6 ? 1 / parent.scale.z : 1,
    );
    parent.add(cluster);
  }

  // repetition system: door-hinges (InstancedMesh, paired-vertical, count=6, level=micro)
  {
    const parent = nodes["door-system"] ?? root;
    const geo = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const mat = materialMap["galvanized"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 });
    const scl = [0.04, 0.12, 0.025];
    const axis = new THREE.Vector3(0.0, 1.0, 0.0).normalize();
    const origin = new THREE.Vector3(0.0, 0.0, 0.0);
    const authoredRotation = new THREE.Euler(0.0, 0.0, 0.0);
    const radius = 0.0;
    const spacing = 0.62;
    const spacingPattern = [];
    const seed = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const perp = new THREE.Vector3().crossVectors(axis, seed).normalize();
    // One InstancedMesh = one draw call for all repeated parts (teeth/fasteners/spokes),
    // replacing the former per-instance Mesh clone loop (real-time perf principle).
    const cluster = new THREE.InstancedMesh(geo, mat, 6);
    const _m = new THREE.Matrix4();
    const _p = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(scl[0], scl[1], scl[2]);
    const placementMode = "paired-vertical";
    const offsets: number[] = new Array(6).fill(0);
    if (placementMode !== 'radial' && placementMode !== 'radial-authored') {
      let cursor = 0;
      for (let i = 1; i < 6; i++) {
        const step = spacingPattern.length > 0
          ? Number(spacingPattern[(i - 1) % spacingPattern.length])
          : spacing;
        cursor += Number.isFinite(step) ? step : spacing;
        offsets[i] = cursor;
      }
      const centerOffset = (offsets[0] + offsets[6 - 1]) * 0.5;
      for (let i = 0; i < offsets.length; i++) offsets[i] -= centerOffset;
    }
    for (let i = 0; i < 6; i++) {
      if (placementMode === 'radial' || placementMode === 'radial-authored') {
        const ang = ((0.0) + (i * 360) / 6) * Math.PI / 180;
        const dir = perp.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        _p.copy(origin).addScaledVector(dir, radius);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      } else {
        _p.copy(origin).addScaledVector(axis, offsets[i]);
        _q.setFromEuler(authoredRotation);
      }
      _m.compose(_p, _q, _s);
      cluster.setMatrixAt(i, _m);
    }
    cluster.instanceMatrix.needsUpdate = true;
    cluster.castShadow = options.castShadow ?? true;
    cluster.receiveShadow = options.receiveShadow ?? true;
    cluster.name = "door-hinges";
    // Component pivot nodes carry their primitive dimensions as scale. Repetition
    // coordinates and instanceScale are already authored in metres, so cancel only
    // the inherited parent scale while preserving its position and rotation.
    cluster.scale.set(
      Math.abs(parent.scale.x) > 1e-6 ? 1 / parent.scale.x : 1,
      Math.abs(parent.scale.y) > 1e-6 ? 1 / parent.scale.y : 1,
      Math.abs(parent.scale.z) > 1e-6 ? 1 / parent.scale.z : 1,
    );
    parent.add(cluster);
  }

  // repetition system: timber-board-lines (InstancedMesh, linear-authored, count=7, level=micro)
  {
    const parent = nodes["timber-facade-zones"] ?? root;
    const geo = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const mat = materialMap["coated-metal"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 });
    const scl = [26.9, 0.012, 0.018];
    const axis = new THREE.Vector3(0.0, 1.0, 0.0).normalize();
    const origin = new THREE.Vector3(0.0, 0.0, 0.06);
    const authoredRotation = new THREE.Euler(0.0, 0.0, 0.0);
    const radius = 0.0;
    const spacing = 0.16;
    const spacingPattern = [];
    const seed = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const perp = new THREE.Vector3().crossVectors(axis, seed).normalize();
    // One InstancedMesh = one draw call for all repeated parts (teeth/fasteners/spokes),
    // replacing the former per-instance Mesh clone loop (real-time perf principle).
    const cluster = new THREE.InstancedMesh(geo, mat, 7);
    const _m = new THREE.Matrix4();
    const _p = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(scl[0], scl[1], scl[2]);
    const placementMode = "linear-authored";
    const offsets: number[] = new Array(7).fill(0);
    if (placementMode !== 'radial' && placementMode !== 'radial-authored') {
      let cursor = 0;
      for (let i = 1; i < 7; i++) {
        const step = spacingPattern.length > 0
          ? Number(spacingPattern[(i - 1) % spacingPattern.length])
          : spacing;
        cursor += Number.isFinite(step) ? step : spacing;
        offsets[i] = cursor;
      }
      const centerOffset = (offsets[0] + offsets[7 - 1]) * 0.5;
      for (let i = 0; i < offsets.length; i++) offsets[i] -= centerOffset;
    }
    for (let i = 0; i < 7; i++) {
      if (placementMode === 'radial' || placementMode === 'radial-authored') {
        const ang = ((0.0) + (i * 360) / 7) * Math.PI / 180;
        const dir = perp.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        _p.copy(origin).addScaledVector(dir, radius);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      } else {
        _p.copy(origin).addScaledVector(axis, offsets[i]);
        _q.setFromEuler(authoredRotation);
      }
      _m.compose(_p, _q, _s);
      cluster.setMatrixAt(i, _m);
    }
    cluster.instanceMatrix.needsUpdate = true;
    cluster.castShadow = options.castShadow ?? true;
    cluster.receiveShadow = options.receiveShadow ?? true;
    cluster.name = "timber-board-lines";
    // Component pivot nodes carry their primitive dimensions as scale. Repetition
    // coordinates and instanceScale are already authored in metres, so cancel only
    // the inherited parent scale while preserving its position and rotation.
    cluster.scale.set(
      Math.abs(parent.scale.x) > 1e-6 ? 1 / parent.scale.x : 1,
      Math.abs(parent.scale.y) > 1e-6 ? 1 / parent.scale.y : 1,
      Math.abs(parent.scale.z) > 1e-6 ? 1 / parent.scale.z : 1,
    );
    parent.add(cluster);
  }

  // repetition system: metal-panel-joints (InstancedMesh, linear-authored, count=18, level=micro)
  {
    const parent = nodes["metal-facade-zones"] ?? root;
    const geo = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const mat = materialMap["galvanized"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 });
    const scl = [0.012, 1.1, 0.018];
    const axis = new THREE.Vector3(1.0, 0.0, 0.0).normalize();
    const origin = new THREE.Vector3(0.0, 0.0, 0.07);
    const authoredRotation = new THREE.Euler(0.0, 0.0, 0.0);
    const radius = 0.0;
    const spacing = 1.5;
    const spacingPattern = [];
    const seed = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const perp = new THREE.Vector3().crossVectors(axis, seed).normalize();
    // One InstancedMesh = one draw call for all repeated parts (teeth/fasteners/spokes),
    // replacing the former per-instance Mesh clone loop (real-time perf principle).
    const cluster = new THREE.InstancedMesh(geo, mat, 18);
    const _m = new THREE.Matrix4();
    const _p = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(scl[0], scl[1], scl[2]);
    const placementMode = "linear-authored";
    const offsets: number[] = new Array(18).fill(0);
    if (placementMode !== 'radial' && placementMode !== 'radial-authored') {
      let cursor = 0;
      for (let i = 1; i < 18; i++) {
        const step = spacingPattern.length > 0
          ? Number(spacingPattern[(i - 1) % spacingPattern.length])
          : spacing;
        cursor += Number.isFinite(step) ? step : spacing;
        offsets[i] = cursor;
      }
      const centerOffset = (offsets[0] + offsets[18 - 1]) * 0.5;
      for (let i = 0; i < offsets.length; i++) offsets[i] -= centerOffset;
    }
    for (let i = 0; i < 18; i++) {
      if (placementMode === 'radial' || placementMode === 'radial-authored') {
        const ang = ((0.0) + (i * 360) / 18) * Math.PI / 180;
        const dir = perp.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        _p.copy(origin).addScaledVector(dir, radius);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      } else {
        _p.copy(origin).addScaledVector(axis, offsets[i]);
        _q.setFromEuler(authoredRotation);
      }
      _m.compose(_p, _q, _s);
      cluster.setMatrixAt(i, _m);
    }
    cluster.instanceMatrix.needsUpdate = true;
    cluster.castShadow = options.castShadow ?? true;
    cluster.receiveShadow = options.receiveShadow ?? true;
    cluster.name = "metal-panel-joints";
    // Component pivot nodes carry their primitive dimensions as scale. Repetition
    // coordinates and instanceScale are already authored in metres, so cancel only
    // the inherited parent scale while preserving its position and rotation.
    cluster.scale.set(
      Math.abs(parent.scale.x) > 1e-6 ? 1 / parent.scale.x : 1,
      Math.abs(parent.scale.y) > 1e-6 ? 1 / parent.scale.y : 1,
      Math.abs(parent.scale.z) > 1e-6 ? 1 / parent.scale.z : 1,
    );
    parent.add(cluster);
  }

  // repetition system: deck-board-joints (InstancedMesh, linear-authored, count=40, level=micro)
  {
    const parent = nodes["deck-system"] ?? root;
    const geo = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const mat = materialMap["coated-metal"] ?? new THREE.MeshStandardMaterial({ color: 0x888888 });
    const scl = [0.012, 0.012, 2.05];
    const axis = new THREE.Vector3(1.0, 0.0, 0.0).normalize();
    const origin = new THREE.Vector3(0.0, 0.13, 0.0);
    const authoredRotation = new THREE.Euler(0.0, 0.0, 0.0);
    const radius = 0.0;
    const spacing = 0.68;
    const spacingPattern = [];
    const seed = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const perp = new THREE.Vector3().crossVectors(axis, seed).normalize();
    // One InstancedMesh = one draw call for all repeated parts (teeth/fasteners/spokes),
    // replacing the former per-instance Mesh clone loop (real-time perf principle).
    const cluster = new THREE.InstancedMesh(geo, mat, 40);
    const _m = new THREE.Matrix4();
    const _p = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _s = new THREE.Vector3(scl[0], scl[1], scl[2]);
    const placementMode = "linear-authored";
    const offsets: number[] = new Array(40).fill(0);
    if (placementMode !== 'radial' && placementMode !== 'radial-authored') {
      let cursor = 0;
      for (let i = 1; i < 40; i++) {
        const step = spacingPattern.length > 0
          ? Number(spacingPattern[(i - 1) % spacingPattern.length])
          : spacing;
        cursor += Number.isFinite(step) ? step : spacing;
        offsets[i] = cursor;
      }
      const centerOffset = (offsets[0] + offsets[40 - 1]) * 0.5;
      for (let i = 0; i < offsets.length; i++) offsets[i] -= centerOffset;
    }
    for (let i = 0; i < 40; i++) {
      if (placementMode === 'radial' || placementMode === 'radial-authored') {
        const ang = ((0.0) + (i * 360) / 40) * Math.PI / 180;
        const dir = perp.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        _p.copy(origin).addScaledVector(dir, radius);
        _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      } else {
        _p.copy(origin).addScaledVector(axis, offsets[i]);
        _q.setFromEuler(authoredRotation);
      }
      _m.compose(_p, _q, _s);
      cluster.setMatrixAt(i, _m);
    }
    cluster.instanceMatrix.needsUpdate = true;
    cluster.castShadow = options.castShadow ?? true;
    cluster.receiveShadow = options.receiveShadow ?? true;
    cluster.name = "deck-board-joints";
    // Component pivot nodes carry their primitive dimensions as scale. Repetition
    // coordinates and instanceScale are already authored in metres, so cancel only
    // the inherited parent scale while preserving its position and rotation.
    cluster.scale.set(
      Math.abs(parent.scale.x) > 1e-6 ? 1 / parent.scale.x : 1,
      Math.abs(parent.scale.y) > 1e-6 ? 1 / parent.scale.y : 1,
      Math.abs(parent.scale.z) > 1e-6 ? 1 / parent.scale.z : 1,
    );
    parent.add(cluster);
  }

  root.userData.sculptRuntime = { nodes, meshes, sockets, colliders, destructionGroups } satisfies ProceduralModelRuntime;
  root.userData.lookDevTargets = {"qualityPriority": "reference-fidelity", "materialPass": {"albedoPaletteRequired": true, "roughnessVariationRequired": true, "normalOrBumpRequired": true, "localOverridesRequired": true, "minimumTextureResolution": 1024, "preferredTextureResolution": 2048, "independentMapChannels": ["albedo", "roughness", "height", "normal", "ambient-occlusion"], "requiredSurfaceFrequencyBands": ["macro", "meso", "micro"], "geometryReliefRequiredWhenSilhouetteAffected": true, "referencePbrExtraction": {"requiredWhenSourceImagePresent": true, "targetThreshold": 0.7, "stopOnLowConfidence": true, "script": "forge/stage1_intake/extract_pbr_evidence.py", "acceptedLimitation": "single-image extraction is reference-derived inference, not exact photogrammetry"}, "mustAvoid": ["single flat albedo per material", "uniform roughness", "albedo texture reused as roughness/height/normal/AO", "single-frequency random noise", "plastic-looking smooth bark, stone, cloth, foliage, or aged material", "local color/detail described only in prose without material masks", "claiming exact PBR recovery when confidence is below the target threshold"]}, "lightingPass": {"requiredTerms": ["key light", "fill light", "rim or environment light", "exposure", "tone mapping", "background", "contact shadow"], "mustAvoid": ["ambient-only lighting", "flat value range", "missing contact shadow", "reference lighting copied without separating material readability"]}, "screenshotReview": ["Compare albedo palette and local color zones.", "Compare roughness/normal/bump response under light.", "Compare cavity dirt, edge wear, stains, moss, scratches, or other local masks.", "Compare key/fill/rim structure, exposure, tone mapping, background, and contact shadows.", "Capture a neutral-light render to verify material readability without reference lighting.", "Capture a grazing-light close-up to expose flat normals, uniform roughness, tiling, and plastic highlights.", "Capture a reference-matched render from the same camera framing as the source."]};
  root.userData.actionReadiness = {
    note: 'Use root.userData.sculptRuntime.nodes for transforms, sockets for attachments, colliders for physics proxies, and destructionGroups for breakable sets.',
  };
  return root;
}

export function createNaasutInspiredGreenlandChildcareFacilityLookDevLights(
  mode: 'neutral' | 'grazing' | 'reference' = 'neutral',
): THREE.Group {
  const lights = new THREE.Group();
  lights.name = "Naasut-inspired Greenland childcare facility look-dev lights";
  const hemi = new THREE.HemisphereLight(
    mode === 'reference' ? 0xfff0d6 : 0xf2f4ff,
    0x363b42,
    mode === 'grazing' ? 0.28 : mode === 'reference' ? 0.72 : 0.85,
  );
  lights.add(hemi);
  const key = new THREE.DirectionalLight(
    mode === 'reference' ? 0xffcf8a : 0xfff4e8,
    mode === 'grazing' ? 4.2 : mode === 'reference' ? 2.6 : 2.15,
  );
  if (mode === 'grazing') key.position.set(7.5, 1.1, 4.0);
  else if (mode === 'reference') key.position.set(-4.5, 7.5, 5.0);
  else key.position.set(-4.0, 6.0, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.bias = -0.00025;
  key.shadow.normalBias = 0.018;
  key.shadow.radius = 7;
  key.shadow.blurSamples = 24;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 30;
  key.shadow.camera.left = -2.6;
  key.shadow.camera.right = 2.6;
  key.shadow.camera.top = 2.6;
  key.shadow.camera.bottom = -2.6;
  key.shadow.camera.updateProjectionMatrix();
  lights.add(key);
  const fill = new THREE.DirectionalLight(0xa8c4ff, mode === 'grazing' ? 0.12 : 0.42);
  fill.position.set(4.0, 3.0, 3.5);
  lights.add(fill);
  const rim = new THREE.DirectionalLight(0xfff1c4, mode === 'grazing' ? 0.28 : 0.85);
  rim.position.set(0.5, 4.5, -6.0);
  lights.add(rim);
  lights.userData.reviewMode = mode;
  lights.userData.lightingFromPhoto = [{"role": "key light", "direction": "upper front-right", "color": "cool daylight #DDEEFF", "intensity": 3.0, "shadow": "crisp but not hard", "evidenceRef": "courtyard-three-quarter"}, {"role": "fill light", "direction": "sky hemisphere", "color": "pale blue #B8D8EE", "intensity": 1.1, "environment": "open Arctic sky"}, {"role": "rim/environment light", "direction": "rear-left sky", "color": "neutral #F2F4F5", "intensity": 0.7, "exposure": 1.0, "toneMapping": "ACES Filmic", "background": "clear pale-blue sky", "contactShadow": "soft ground and deck contact shadows enabled"}];
  lights.userData.lookDevTargets = {"qualityPriority": "reference-fidelity", "materialPass": {"albedoPaletteRequired": true, "roughnessVariationRequired": true, "normalOrBumpRequired": true, "localOverridesRequired": true, "minimumTextureResolution": 1024, "preferredTextureResolution": 2048, "independentMapChannels": ["albedo", "roughness", "height", "normal", "ambient-occlusion"], "requiredSurfaceFrequencyBands": ["macro", "meso", "micro"], "geometryReliefRequiredWhenSilhouetteAffected": true, "referencePbrExtraction": {"requiredWhenSourceImagePresent": true, "targetThreshold": 0.7, "stopOnLowConfidence": true, "script": "forge/stage1_intake/extract_pbr_evidence.py", "acceptedLimitation": "single-image extraction is reference-derived inference, not exact photogrammetry"}, "mustAvoid": ["single flat albedo per material", "uniform roughness", "albedo texture reused as roughness/height/normal/AO", "single-frequency random noise", "plastic-looking smooth bark, stone, cloth, foliage, or aged material", "local color/detail described only in prose without material masks", "claiming exact PBR recovery when confidence is below the target threshold"]}, "lightingPass": {"requiredTerms": ["key light", "fill light", "rim or environment light", "exposure", "tone mapping", "background", "contact shadow"], "mustAvoid": ["ambient-only lighting", "flat value range", "missing contact shadow", "reference lighting copied without separating material readability"]}, "screenshotReview": ["Compare albedo palette and local color zones.", "Compare roughness/normal/bump response under light.", "Compare cavity dirt, edge wear, stains, moss, scratches, or other local masks.", "Compare key/fill/rim structure, exposure, tone mapping, background, and contact shadows.", "Capture a neutral-light render to verify material readability without reference lighting.", "Capture a grazing-light close-up to expose flat normals, uniform roughness, tiling, and plastic highlights.", "Capture a reference-matched render from the same camera framing as the source."]};
  return lights;
}

// PBR materials (clearcoat/iridescence/transmission/anisotropy) need an environment
// map to visually behave as intended — call this once per renderer and assign the
// result to scene.environment before rendering. No external HDR asset required.
export function createNaasutInspiredGreenlandChildcareFacilityEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return texture;
}

// Plan 1.3 §3.2 — auto-framing by bounding box. The Divine Eye can only compare a
// render to the reference if the object is FRAMED consistently (an object framed
// differently scores as wrong even when its shape is right). This positions the camera
// deterministically from the object's bounding box so it fills the frame at a stable
// margin, and sets near/far to the object scale. Call after adding the model to the
// scene, and again on resize (after updating camera.aspect).
export function frameNaasutInspiredGreenlandChildcareFacilityCamera(
  camera: THREE.PerspectiveCamera,
  object: THREE.Object3D,
  options: { margin?: number; azimuthDeg?: number; elevationDeg?: number } = {},
): void {
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const margin = options.margin ?? 1.15;
  const maxDim = Math.max(size.x, size.y, size.z) * margin;
  const fov = (camera.fov * Math.PI) / 180;
  // distance so the largest object dimension fits vertically in the frame
  const distance = (maxDim / 2) / Math.tan(fov / 2);
  const az = ((options.azimuthDeg ?? 0) * Math.PI) / 180;
  const el = ((options.elevationDeg ?? 0) * Math.PI) / 180;
  const dir = new THREE.Vector3(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    Math.cos(az) * Math.cos(el),
  );
  camera.position.copy(center).addScaledVector(dir, distance);
  camera.near = Math.max(0.01, distance - maxDim);
  camera.far = distance + maxDim * 2;
  camera.lookAt(center);
  camera.updateProjectionMatrix();
}

// Plan 1.3 §3.2c — PRESENTATION composer (DOF + bloom). CRITICAL (R-POSTFX): this is
// for the showcase/hero render ONLY. The Divine Eye's EVALUATION render MUST use a
// plain renderer with NO composer — bloom blows highlights and DOF blurs edges, which
// would corrupt the deterministic IoU/DCD/edge/blowout signals. Enable dof/bloom ONLY
// when the reference photo actually exhibits them (detect_reference_effects.py authorizes).
export function createNaasutInspiredGreenlandChildcareFacilityPresentationComposer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: { dof?: boolean; bloom?: boolean; bloomStrength?: number; dofFocus?: number; dofAperture?: number } = {},
): EffectComposer {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (options.dof) {
    composer.addPass(new BokehPass(scene, camera, {
      focus: options.dofFocus ?? 10.0,
      aperture: options.dofAperture ?? 0.0002,
      maxblur: 0.01,
    }));
  }
  if (options.bloom) {
    const size = new THREE.Vector2();
    renderer.getSize(size);
    composer.addPass(new UnrealBloomPass(size, options.bloomStrength ?? 0.4, 0.4, 0.85));
  }
  return composer;
}

export function configureNaasutInspiredGreenlandChildcareFacilityRenderer(renderer: THREE.WebGLRenderer): void {
  // Load-bearing for view-dependent finishes (anodized / Doppler): without ACES + sRGB
  // the environment reflection reads flat/washed instead of a believable metal response.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}

export function createNaasutInspiredGreenlandChildcareFacilityInspectControls(
  camera: THREE.Camera,
  domElement: HTMLElement,
): OrbitControls {
  // View-dependent finishes only read correctly once the user orbits — their color
  // comes from the environment reflection, not albedo, so free rotation matters here.
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.minDistance = 1.0;
  controls.maxDistance = 8.0;
  controls.autoRotate = false;
  return controls;
}
