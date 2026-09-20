import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import {
  buildingSourceLabel,
  buildingReviewBasis,
  cycleBuildingIndex,
  normalizeBuildingInventory,
  resolveBuildingModelUrl,
} from './buildings/building-review-model.js';
import { createCatalogBuildingModel, hasCatalogBlueprint } from './buildings/catalog-wip.ts';
import {AUTHORED_MODEL_OVERRIDES} from './buildings/authored-model-overrides.ts';
import {fitReviewBounds} from './buildings/review-camera-framing.js';
import { createSurveyedBuildingModel } from './buildings/surveyed-building.js';
import { reviewCameraClipping } from './buildings/review-camera-clipping.js';
import { applyArchitecturalSurfaces } from './buildings/architectural-surfaces.js';

const proceduralModules = import.meta.glob('./buildings/generated/*.ts', { eager: true });

const ui = {
  viewport: document.querySelector('#viewport'),
  select: document.querySelector('#building'),
  previous: document.querySelector('#previous'),
  next: document.querySelector('#next'),
  position: document.querySelector('#position'),
  status: document.querySelector('#statusBadge'),
  authority: document.querySelector('#authorityBadge'),
  modelId: document.querySelector('#modelId'),
  source: document.querySelector('#source'),
  facts: document.querySelector('#facts'),
  message: document.querySelector('#message'),
  missing: document.querySelector('#missing'),
  rotate: document.querySelector('#rotate'),
  resetCamera: document.querySelector('#resetCamera'),
  colorVariant: document.querySelector('#colorVariant'),
  authoredOnly: document.querySelector('#authoredOnly'),
  completion: document.querySelector('#completion'),
  workbench: document.querySelector('#workbench'),
  surveyBasis: document.querySelector('#surveyBasis'),
  reviewAngle: document.querySelector('#reviewAngle'),
  reviewShadows: document.querySelector('#reviewShadows'),
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
ui.viewport.appendChild(renderer.domElement);
ui.reviewShadows.addEventListener('change', () => {
  renderer.shadowMap.enabled = ui.reviewShadows.checked;
  scene.traverse(object => {
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material) material.needsUpdate = true;
    }
  });
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x081019);
scene.fog = new THREE.Fog(0x081019, 85, 310);
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.01, 3000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;

try {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
} catch (error) {
  console.warn('Building preview environment unavailable', error);
}

scene.add(new THREE.HemisphereLight(0xd9ecff, 0x27323c, 0.75));
const sun = new THREE.DirectionalLight(0xfff1dc, 3.1);
sun.position.set(35, 55, 24);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -65;
sun.shadow.camera.right = 65;
sun.shadow.camera.top = 65;
sun.shadow.camera.bottom = -65;
sun.shadow.camera.far = 200;
sun.shadow.normalBias = 0.025;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x8bb9df, 0.35);
fill.position.set(-28, 18, -24);
scene.add(fill);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(180, 96),
  new THREE.MeshStandardMaterial({ color: 0x162431, roughness: 0.92, metalness: 0.03 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const grid = new THREE.GridHelper(100, 50, 0x466477, 0x263b4a);
grid.position.y = 0.012;
scene.add(grid);

const loader = new GLTFLoader();
const gltfCache = new Map();
const PALETTES = [null, 0xb83d36, 0x347fa6, 0xd1a92d, 0x438267, 0xd9d4c7];
let inventory;
let surveyBases = {};
let mcpCatalog = null;
let rows = [];
let selectedIndex = 0;
let currentRoot = null;
let currentModelRadius = 1;
let currentRow = null;
let loadToken = 0;
let autoRotate = false;
ui.surveyBasis.checked = buildingReviewBasis(location.search) === 'survey';

function setMessage(text, error = false) {
  ui.message.textContent = text;
  ui.message.classList.toggle('error', error);
}

function disposeCurrent() {
  if (!currentRoot) return;
  scene.remove(currentRoot);
  currentRoot.traverse(object => {
    object.geometry?.dispose?.();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach(material => material?.dispose?.());
  });
  currentRoot = null;
}

function cloneLoadedScene(source) {
  const root = source.clone(true);
  root.traverse(object => {
    if (!object.isMesh) return;
    object.geometry = object.geometry.clone();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const cloned = materials.map(material => material?.clone?.() ?? material);
    object.material = Array.isArray(object.material) ? cloned : cloned[0];
  });
  return root;
}

function createProceduralWip(row) {
  const module = proceduralModules[`./buildings/generated/${row.modelId}.ts`];
  const factory = AUTHORED_MODEL_OVERRIDES[row.modelId] || (module && Object.entries(module).find(([name, value]) => /^create.*Model$/.test(name) && typeof value === 'function')?.[1]);
  const root = factory
    ? factory({ castShadow: true, receiveShadow: true, textureSize: 1024, textureAnisotropy: renderer.capabilities.getMaxAnisotropy() })
    : hasCatalogBlueprint(row.modelId)
      ? createCatalogBuildingModel(row.modelId, { castShadow: true, receiveShadow: true })
      : null;
  if (!root) return null;
  if (['blockout', 'structural-pass', 'form-refinement'].includes(row.currentPass)) root.traverse(object => {
    if (!object.isMesh || !object.material) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      const spec = material.userData?.sculptMaterial;
      if (spec?.baseColor && material.color) material.color.set(spec.baseColor);
      for (const key of ['map', 'roughnessMap', 'normalMap', 'aoMap', 'bumpMap', 'displacementMap']) {
        if (key in material) material[key] = null;
      }
      material.needsUpdate = true;
    }
  });
  root.userData.inventoryPreview = 'live-procedural-wip';
  return root;
}

function hasVisibleModel(row) {
  return Boolean(resolveBuildingModelUrl(row, mcpCatalog) || proceduralModules[`./buildings/generated/${row.modelId}.ts`] || hasCatalogBlueprint(row.modelId));
}

async function loadScene(url) {
  if (!gltfCache.has(url)) {
    gltfCache.set(url, loader.loadAsync(url).then(gltf => gltf.scene));
  }
  return cloneLoadedScene(await gltfCache.get(url));
}

function createMissingPlaceholder() {
  const group = new THREE.Group();
  group.name = 'Missing_Building_Model_Placeholder';
  const geometry = new THREE.BoxGeometry(12, 6, 8);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry),
    new THREE.LineBasicMaterial({ color: 0xff7048, transparent: true, opacity: 0.68 }),
  );
  edges.position.y = 3;
  group.add(edges);
  const points = [
    new THREE.Vector3(-6, 0, -4), new THREE.Vector3(6, 6, 4),
    new THREE.Vector3(-6, 6, 4), new THREE.Vector3(6, 0, -4),
    new THREE.Vector3(-6, 0, 4), new THREE.Vector3(6, 6, -4),
    new THREE.Vector3(-6, 6, -4), new THREE.Vector3(6, 0, 4),
  ];
  group.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: 0xff3d32, transparent: true, opacity: 0.48 }),
  ));
  return group;
}

function placeOnGround(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return box;
  const center = box.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;
  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root);
}

function fitCamera(root) {
  const captureOnly=new URLSearchParams(location.search).get('capture')==='1';
  if(captureOnly)document.querySelector('#panel').style.display='none';
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z, 1);
  scene.fog.near = radius * 4;
  scene.fog.far = radius * 12;
  controls.target.copy(center);
  const directions={'front-right':[1,.62,1],'front-left':[-1,.4,1],rear:[-1,.5,-1],front:[0,.08,1.25]};
  const direction=directions[ui.reviewAngle.value];
  const panelWidth = document.querySelector('#panel').getBoundingClientRect().right;
  const usableWidth=!captureOnly&&innerWidth>800?innerWidth-panelWidth-30:innerWidth;
  camera.position.copy(fitReviewBounds(box,new THREE.Vector3(...direction),camera.fov,usableWidth/innerHeight));
  camera.near = Math.max(0.01, radius / 1000);
  camera.far = Math.max(600, radius * 80);
  camera.updateProjectionMatrix();
  if (!captureOnly && innerWidth > 800) camera.setViewOffset(innerWidth, innerHeight, -panelWidth/2, 0, innerWidth, innerHeight);
  else camera.clearViewOffset();
  controls.update();
}

function inspect(root) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const materials = new Set();
  // This origin-centred bound remains valid while the model auto-rotates.
  currentModelRadius = Math.max(1, size.length() / 2 + box.getCenter(new THREE.Vector3()).length());
  const shadowExtent = Math.max(5, currentModelRadius * 1.25);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -shadowExtent;
  sun.shadow.camera.right = sun.shadow.camera.top = shadowExtent;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.needsUpdate = true;
  let meshes = 0;
  let triangles = 0;
  root.traverse(object => {
    if (!object.isMesh) return;
    meshes += 1;
    object.castShadow = object.userData.castShadow !== false;
    object.receiveShadow = true;
    triangles += Math.floor((object.geometry.index?.count ?? object.geometry.attributes.position?.count ?? 0) / 3);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!material) continue;
      materials.add(material.name || '(unnamed)');
      if (material.color && material.userData.authoredColor == null) {
        material.userData.authoredColor = `#${material.color.getHexString()}`;
      }
    }
  });
  return {
    meshes,
    triangles,
    materials: [...materials].sort(),
    dimensions: `${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} m`,
  };
}

function applyColorVariant() {
  if (!currentRoot) return;
  const selected = Number(ui.colorVariant.value);
  const tint = PALETTES[selected];
  currentRoot.traverse(object => {
    if (!object.isMesh) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!material?.color || !/^Building_(Wall_Primary|Wall_Secondary|Trim)$/.test(material.name)) continue;
      const authored = material.userData.authoredColor;
      if (!tint || !authored) material.color.set(authored || 0xffffff);
      else {
        material.color.setHex(tint);
        if (material.name === 'Building_Wall_Secondary') material.color.offsetHSL(0, -0.08, 0.08);
        if (material.name === 'Building_Trim') material.color.multiplyScalar(0.42);
      }
      material.needsUpdate = true;
    }
  });
}

function renderFacts(row, stats, url) {
  const definitions = [
    ['occurrences', row.count.toLocaleString()],
    ['priority', String(row.priority)],
    ['GLB', url || 'missing'],
    ['dimensions', stats?.dimensions || '—'],
    ['meshes', stats ? String(stats.meshes) : '—'],
    ['triangles', stats ? stats.triangles.toLocaleString() : '—'],
    ['materials', stats ? stats.materials.join(', ') : '—'],
  ];
  ui.facts.replaceChildren(...definitions.flatMap(([term, detail]) => {
    const dt = document.createElement('dt'); dt.textContent = term;
    const dd = document.createElement('dd'); dd.textContent = detail;
    return [dt, dd];
  }));
}

function updateUrl(modelId) {
  const url = new URL(location.href);
  url.searchParams.set('model', modelId);
  url.searchParams.set('basis',ui.surveyBasis.checked?'survey':'authored');
  history.replaceState(null, '', url);
}

async function showSelected({ resetView = true } = {}) {
  const row = rows[selectedIndex];
  if (!row) return;
  const token = ++loadToken;
  currentRow = row;
  ui.select.value = row.modelId;
  ui.position.textContent = `${selectedIndex + 1} / ${rows.length}`;
  ui.status.textContent = row.status;
  ui.status.className = `badge ${row.status}`;
  ui.modelId.textContent = row.modelId;
  ui.source.textContent = buildingSourceLabel(row.source);
  updateUrl(row.modelId);
  const url = resolveBuildingModelUrl(row, mcpCatalog);
  ui.workbench.hidden = !row.workbenchUrl;
  if (row.workbenchUrl) ui.workbench.href = row.workbenchUrl;
  disposeCurrent();
  const survey = ui.surveyBasis.checked && surveyBases[row.modelId];
  if(survey){
    ui.workbench.href=`/building-sculpt-review.html?model=${encodeURIComponent(row.modelId)}&basis=survey&pass=surface-pass`;
    ui.workbench.hidden=false;
    currentRoot=createSurveyedBuildingModel(survey);
    scene.add(currentRoot);
    placeOnGround(currentRoot);
    const stats=inspect(currentRoot);
    renderFacts(row,stats,`Dataset: ${survey.id}`);
    ui.missing.hidden=true;
    if(resetView) fitCamera(currentRoot);
    setMessage(`Real outline and edge heights · ${survey.id} · dataset massing, NOT the authored model`);
    return;
  }
  const proceduralWip = url ? null : createProceduralWip(row);
  ui.missing.hidden = Boolean(url || proceduralWip);
  renderFacts(row, null, url);
  if (!url) {
    if (proceduralWip) {
      await applyArchitecturalSurfaces(proceduralWip);
      if(token!==loadToken){
        proceduralWip.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
        return;
      }
      currentRoot = proceduralWip;
      scene.add(currentRoot);
      placeOnGround(currentRoot);
      const stats = inspect(currentRoot);
      renderFacts(row, stats, 'live procedural WIP');
      if (resetView) fitCamera(currentRoot);
      setMessage(`Live in-progress model · ${stats.meshes} meshes · ${stats.triangles.toLocaleString()} triangles · not accepted`);
      return;
    }
    currentRoot = createMissingPlaceholder();
    scene.add(currentRoot);
    placeOnGround(currentRoot);
    if (resetView) fitCamera(currentRoot);
    setMessage('Catalog identity exists; no GLB has passed into review yet.');
    return;
  }
  setMessage(`Loading ${url}…`);
  try {
    const root = await loadScene(url);
    if (token !== loadToken) return;
    currentRoot = root;
    scene.add(root);
    placeOnGround(root);
    const stats = inspect(root);
    applyColorVariant();
    renderFacts(row, stats, url);
    if (resetView) fitCamera(root);
    setMessage(`Loaded reviewed asset · ${stats.meshes} meshes · ${stats.triangles.toLocaleString()} triangles`);
  } catch (error) {
    if (token !== loadToken) return;
    currentRoot = createMissingPlaceholder();
    scene.add(currentRoot);
    placeOnGround(currentRoot);
    if (resetView) fitCamera(currentRoot);
    ui.missing.hidden = false;
    renderFacts(row, null, url);
    setMessage(`GLB failed to load: ${error?.message || error}`, true);
  }
}

function rebuildRows(preferredId = currentRow?.modelId) {
  const all = inventory.models;
  rows = ui.authoredOnly.checked
    ? all.filter(row => hasVisibleModel(row))
    : all;
  ui.select.replaceChildren(...rows.map(row => {
    const option = document.createElement('option');
    option.value = row.modelId;
    option.textContent = `${hasVisibleModel(row) ? '●' : '○'} ${row.modelId} (${row.count})`;
    return option;
  }));
  selectedIndex = Math.max(0, rows.findIndex(row => row.modelId === preferredId));
}

function cycle(delta) {
  selectedIndex = cycleBuildingIndex(selectedIndex, delta, rows.length);
  showSelected();
}

async function loadInventory() {
  const localResponse = await fetch('/building-inventory.json', { cache: 'no-store' });
  if (!localResponse.ok) throw new Error(`local inventory HTTP ${localResponse.status}`);
  inventory = normalizeBuildingInventory(await localResponse.json());
  const surveyResponse=await fetch('/building-survey-bases.json',{cache:'no-store'});
  if(!surveyResponse.ok) throw new Error(`survey bases HTTP ${surveyResponse.status}`);
  surveyBases=(await surveyResponse.json()).models;
  const visualResponse=await fetch('/building-visual-review.json',{cache:'no-store'});
  if(!visualResponse.ok)throw new Error(`visual assessment HTTP ${visualResponse.status}`);
  const visualReview=await visualResponse.json(),acceptedIds=new Set(visualReview.acceptedModelIds);
  const accepted=inventory.models.filter(row=>acceptedIds.has(row.modelId)).length;
  ui.completion.textContent=`User assessment: ${accepted} accepted · ${inventory.models.length-accepted} rejected · production status separate`;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1600);
    const response = await fetch('/api/assets', { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timeout);
    if (response.ok) {
      mcpCatalog = (await response.json()).building_definition ?? null;
      ui.authority.textContent = mcpCatalog ? 'MCP catalog' : 'local inventory';
    }
  } catch {
    ui.authority.textContent = 'local inventory';
  }
  const requested = new URLSearchParams(location.search).get('model');
  rebuildRows(requested);
  if (requested) selectedIndex = Math.max(0, rows.findIndex(row => row.modelId === requested));
  await showSelected();
}

ui.previous.addEventListener('click', () => cycle(-1));
ui.reviewAngle.addEventListener('change',()=>currentRoot && fitCamera(currentRoot));
ui.surveyBasis.addEventListener('change',()=>showSelected());
ui.next.addEventListener('click', () => cycle(1));
ui.select.addEventListener('change', () => {
  selectedIndex = rows.findIndex(row => row.modelId === ui.select.value);
  showSelected();
});
ui.authoredOnly.addEventListener('change', () => {
  rebuildRows();
  showSelected();
});
ui.colorVariant.addEventListener('change', applyColorVariant);
ui.rotate.addEventListener('click', () => {
  autoRotate = !autoRotate;
  ui.rotate.setAttribute('aria-pressed', String(autoRotate));
});
ui.resetCamera.addEventListener('click', () => currentRoot && fitCamera(currentRoot));
window.addEventListener('keydown', event => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
  if (event.key === 'ArrowLeft') cycle(-1);
  if (event.key === 'ArrowRight') cycle(1);
  if (event.key.toLowerCase() === 'r' && currentRoot) fitCamera(currentRoot);
});
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

let previous = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (autoRotate && currentRoot) currentRoot.rotation.y += dt * 0.28;
  controls.update();
  const clip = reviewCameraClipping(camera.position.length(), currentModelRadius);
  if (Math.abs(camera.near - clip.near) > 1e-5 || Math.abs(camera.far - clip.far) > 1e-5) {
    camera.near = clip.near;
    camera.far = clip.far;
    camera.updateProjectionMatrix();
  }
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
loadInventory().catch(error => setMessage(`Inventory failed: ${error?.message || error}`, true));
