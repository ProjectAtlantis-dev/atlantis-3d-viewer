import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createCatalogBuildingModel, hasCatalogBlueprint } from './buildings/catalog-wip.ts';
import { createSurveyedBuildingModel } from './buildings/surveyed-building.js';
import { applyArchitecturalSurfaces } from './buildings/architectural-surfaces.js';
import {AUTHORED_MODEL_OVERRIDES} from './buildings/authored-model-overrides.ts';

const modules = import.meta.glob('./buildings/generated/*.ts', { eager: true });
const params = new URLSearchParams(location.search);
const modelId = params.get('model') || 'greenland-childcare';
const modulePath = `./buildings/generated/${modelId}.ts`;
const factoryModule = modules[modulePath];
const ui = {
  viewport: document.querySelector('#viewport'),
  title: document.querySelector('#title'),
  status: document.querySelector('#status'),
  view: document.querySelector('#view'),
  reset: document.querySelector('#reset'),
  export: document.querySelector('#export'),
  reference: document.querySelector('#reference'),
};

if (params.get('review') === '1') document.body.classList.add('review-only');
const factoryEntry = AUTHORED_MODEL_OVERRIDES[modelId] ? ['authoredModelOverride',AUTHORED_MODEL_OVERRIDES[modelId]] : factoryModule
  ? Object.entries(factoryModule).find(([name, value]) => /^create.*Model$/.test(name) && typeof value === 'function')
  : hasCatalogBlueprint(modelId)
    ? ['createCatalogBuildingModel', (options) => createCatalogBuildingModel(modelId, options)]
    : null;
if (!factoryEntry) throw new Error(`No published sculpt factory or catalog blueprint for ${modelId}`);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
ui.viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc8d8e2);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();
scene.add(new THREE.HemisphereLight(0xeaf7ff, 0x44505a, 1.25));
const key = new THREE.DirectionalLight(0xfff4e8, 3.2);
key.position.set(35, 50, 30);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
scene.add(key);
const fill = new THREE.DirectionalLight(0x9fc9e5, 0.75);
fill.position.set(-30, 20, -20);
scene.add(fill);

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.01, 2500);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enabled = false;
window.__interactive = false;
renderer.domElement.addEventListener('pointerdown', () => {
  window.__interactive = true;
  controls.enabled = true;
}, { once: true });

let model;
if(params.get('basis')==='survey'){
  const response=await fetch('/building-survey-bases.json',{cache:'no-store'});
  if(!response.ok) throw new Error(`survey bases HTTP ${response.status}`);
  const record=(await response.json()).models[modelId];
  if(!record) throw new Error(`No surveyed example for ${modelId}`);
  model=createSurveyedBuildingModel(record);
}else model = factoryEntry[1]({ castShadow: true, receiveShadow: true, textureSize: 1024, textureAnisotropy: renderer.capabilities.getMaxAnisotropy() });
const reviewPass = params.get('pass') || 'blockout';
if (reviewPass === 'blockout') {
  const clay = new THREE.MeshStandardMaterial({ color: 0x788891, roughness: 0.82, metalness: 0.0 });
  model.traverse(object => {
    if (object.isMesh) object.material = clay;
  });
} else if (['structural-pass', 'form-refinement'].includes(reviewPass)) {
  // Structural review must expose geometry and zoning without texture extraction
  // noise. Keep each authored material's base color/response, but defer image maps
  // to the material and surface gates.
  model.traverse(object => {
    if (!object.isMesh || !object.material) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      const spec = material.userData?.sculptMaterial;
      if (spec?.baseColor && material.color) material.color.set(spec.baseColor);
      if (typeof spec?.roughness === 'number') material.roughness = spec.roughness;
      for (const key of ['map', 'roughnessMap', 'normalMap', 'aoMap', 'bumpMap', 'displacementMap']) {
        if (key in material) material[key] = null;
      }
      material.needsUpdate = true;
    }
  });
}
if(params.get('basis')!=='survey' && !['blockout','structural-pass','form-refinement'].includes(reviewPass)) await applyArchitecturalSurfaces(model);
scene.add(model);
model.updateMatrixWorld(true);
const box = new THREE.Box3().setFromObject(model);
const center = box.getCenter(new THREE.Vector3());
const size = box.getSize(new THREE.Vector3());
const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: 0xaebdc3, roughness: 0.94 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = box.min.y - 0.01;
ground.receiveShadow = true;
scene.add(ground);

const viewDirections = {
  match: new THREE.Vector3(0.62, 0.16, 1.0),
  wide: new THREE.Vector3(1.2, 0.68, 1.0),
  roof: new THREE.Vector3(0.65, 1.25, 0.8),
  facade: new THREE.Vector3(0.18, 0.04, 1.0),
  side: new THREE.Vector3(1.4, 0.35, 0.05),
};

function setView(name) {
  const direction = (viewDirections[name] || viewDirections.match).clone().normalize();
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const fitHeightDistance = size.y / (2 * Math.tan(fov / 2));
  const fitWidthDistance = size.x / (2 * Math.tan(fov / 2) * camera.aspect);
  const distanceMultiplier = name === 'match' ? 1.35 : name === 'facade' ? 0.52 : 1.55;
  const distance = Math.max(fitHeightDistance, fitWidthDistance, size.z) * distanceMultiplier;
  const target = params.get('basis')==='survey' ? center : name === 'match'
    ? new THREE.Vector3(-4.0, 2.65, 1.3)
    : name === 'facade'
      ? new THREE.Vector3(5.5, 2.0, 9.6)
      : center;
  camera.position.copy(target).addScaledVector(direction, distance);
  camera.near = Math.max(0.01, distance / 1000);
  camera.far = distance * 30;
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  controls.target.copy(target);
  controls.update();
  window.__interactive = false;
  controls.enabled = false;
}

window.setReviewView = setView;
setView(params.get('view') || 'match');
ui.title.textContent = modelId;
ui.reference.src = `/building-models/${modelId}/reference.jpg`;
ui.status.textContent = `${reviewPass} · ${factoryEntry[0]} · ${size.x.toFixed(1)} × ${size.y.toFixed(1)} × ${size.z.toFixed(1)} m`;
ui.view.value = params.get('view') || 'match';
ui.view.addEventListener('change', () => setView(ui.view.value));
ui.reset.addEventListener('click', () => setView(ui.view.value));

async function exportReviewGlb() {
  ui.status.textContent = `exporting ${modelId} review GLB…`;
  const exporter = new GLTFExporter();
  const payload = await exporter.parseAsync(model, {
    binary: true,
    trs: true,
    onlyVisible: true,
    maxTextureSize: 2048,
  });
  const blob = new Blob([payload], { type: 'model/gltf-binary' });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = `${modelId}-review.glb`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1500);
  ui.status.textContent = `exported ${modelId}-review.glb · still requires reviewer acceptance`;
  return blob.size;
}

window.exportReviewGlb = exportReviewGlb;
ui.export.addEventListener('click', () => exportReviewGlb().catch(error => {
  ui.status.textContent = `export failed: ${error?.message || error}`;
}));
if (params.get('export') === '1') {
  setTimeout(() => exportReviewGlb().catch(error => {
    ui.status.textContent = `export failed: ${error?.message || error}`;
  }), 2500);
}

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (!window.__interactive) setView(ui.view.value);
});

function animate() {
  requestAnimationFrame(animate);
  if (window.__interactive) controls.update();
  renderer.render(scene, camera);
  window.__ready = true;
}
animate();
