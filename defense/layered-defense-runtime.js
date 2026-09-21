import {applyEquipmentState,installEquipmentLights} from '../equipment-presentation.js';
import * as THREE from 'three';
import {defenseStatusText} from './status-text.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { normalizeLayeredDefenseConfig } from './layered-defense-config.js';
import { LayeredDefenseSimulation } from './layered-defense-simulation.js';
import { vehicleLatLonToLocal } from '../terrain-vehicle.js';
import { createDraggablePanel } from '../draggable-panel.js';
import { createTerrainDefenseEquipment } from './defense-equipment.ts';
import {createInfrastructurePresentation} from '../infrastructure-presentation.ts';

const TARGET_TERMINAL_SECONDS = 3;

function colorOf(value, fallback = 0xffffff) {
  return new THREE.Color(value ?? fallback);
}

function setLocalPosition(object, value) {
  object.position.set(value.x, value.y, value.z);
}

function disposeObject(root) {
  root.traverse(object => {
    object.geometry?.dispose?.();
    if (Array.isArray(object.material)) object.material.forEach(material => material.dispose?.());
    else object.material?.dispose?.();
  });
}

function createRadarDish() {
  return createTerrainDefenseEquipment('defense-radar');
}

function createLauncher(layer) {
  const type=layer.kind==='laser'?'laser':['upper-tier','middle-tier','point-defense'].includes(layer.id)?layer.id:'middle-tier';
  return createTerrainDefenseEquipment(`defense-${type}`);
}

function createFallbackTarget(kind) {
  const material = new THREE.MeshStandardMaterial({
    color: kind === 'ballistic' ? 0xcbd4dd : 0x444b50,
    roughness: 0.55,
    emissive: kind === 'ballistic' ? 0x4b1600 : 0x000000,
    emissiveIntensity: kind === 'ballistic' ? 0.7 : 0,
  });
  if (kind === 'ballistic') {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 18, 12), material);
    body.rotation.x = Math.PI / 2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(2.2, 7, 12), material);
    nose.position.y = 12.5;
    nose.rotation.x = -Math.PI / 2;
    group.add(body, nose);
    return group;
  }
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(2.5, 12, 8), material);
  body.rotation.x = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(18, 3, 0.8), material);
  group.add(body, wing);
  return group;
}

function createHud(title) {
  if (typeof document === 'undefined') return null;
  const root=document.createElement('section');root.dataset.terrainDefenseHud='true';
  root.style.cssText='position:fixed;right:14px;bottom:18px;z-index:1100;width:min(350px,calc(100vw - 28px));padding:9px 12px;box-sizing:border-box;border:1px solid #718598;border-radius:7px;background:#10202ef5;color:#d8f3ff;font:12px/1.45 monospace;pointer-events:auto';
  const header=document.createElement('div');header.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px';
  const heading=document.createElement('strong');heading.textContent=title;
  const toggle=document.createElement('button');toggle.dataset.defenseToggle='true';toggle.setAttribute('aria-controls','layered-defense-details');header.append(heading,toggle);
  const alertSummary=document.createElement('div');alertSummary.dataset.defenseAlerts='true';alertSummary.textContent='Connecting';alertSummary.style.cssText='font-size:11px;color:#b9cbd9;margin-top:3px';
  const body=document.createElement('div');body.id='layered-defense-details';body.style.cssText='max-height:40vh;overflow:auto;overscroll-behavior:contain;margin-top:8px';
  const status=document.createElement('pre');status.style.cssText='margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit';status.textContent=title;
  const controls=document.createElement('div');controls.style.cssText='display:flex;flex-wrap:wrap;gap:5px;margin-top:8px';
  body.append(status,controls);root.append(header,alertSummary,body);document.body.append(root);
  const drag=createDraggablePanel({panel:root,handle:header,storageKey:'atlantis-panel:layered-defense'});
  let expanded=false;
  function render(){body.hidden=!expanded;toggle.textContent=expanded?'Collapse':'Expand';toggle.setAttribute('aria-expanded',String(expanded));}
  toggle.onclick=()=>{expanded=!expanded;render();};
  header.onclick=event=>{if(event.target.closest('button')||drag.consumeClick())return;expanded=!expanded;render();};
  render();return {root,status,controls,drag,alertSummary};
}

export function createLayeredDefenseRuntime({
  config: rawConfig,
  terrainRoot,
  camera,
  renderer,
  raycaster = new THREE.Raycaster(),
  getPlacementCamera = () => camera,
  requestRender = () => {},
  bootLog = () => {},
  loader = new GLTFLoader(),
  anchorLat = null,
  anchorLon = null,
  onOpenControls = null,
  renderInfrastructure = true,
} = {}) {
  if (terrainRoot == null) throw new TypeError('terrainRoot is required');
  const config = normalizeLayeredDefenseConfig(rawConfig);
  const group = new THREE.Group();
  group.name = 'layered-defense-system';
  group.visible = config.enabled;
  const siteGroup = new THREE.Group();
  siteGroup.name = 'layered-defense-sites';
  const targetGroup = new THREE.Group();
  targetGroup.name = 'layered-defense-targets';
  const interceptorGroup = new THREE.Group();
  interceptorGroup.name = 'layered-defense-interceptors';
  const effectGroup = new THREE.Group();
  effectGroup.name = 'layered-defense-effects';
  group.add(siteGroup, targetGroup, interceptorGroup, effectGroup);
  const infrastructurePresentation=renderInfrastructure?createInfrastructurePresentation(group,p=>authorityScenePosition(p)):null;

  const targetVisuals = new Map();
  const engagementVisuals = new Map();
  const terminalAt = new Map();
  const effects = [];
  const constructionSites = [];
  const builtSiteRoots = new Map();
  const authoritativeSiteRoots = new Map();
  const radarDishes = [];
  const templates = new Map();
  let hud = null;
  let scenarioElapsed = 0;
  let scenarioIndex = 0;
  let scenarioFinishedAt = null;
  let initialized = false;
  let disposed = false;
  let buildCredits = Number(config.build.startingCredits) || 0;
  let placementLayerId = null;
  let placementPreview = null;
  let builtSiteSequence = 1;
  let authoritativeSnapshot = null;
  let authoritativeReceivedAt = 0;
  let authorityError = null;
  const authoritativeTargetStatuses = new Map();
  const remoteAuthority = config.authority.mode === 'remote';
  let authorityOrigin = null;

  function authorityScenePosition(position) {
    if (authorityOrigin == null || !Number.isFinite(anchorLat) || !Number.isFinite(anchorLon)) {
      return { x: position.x, y: position.y, z: position.z };
    }
    const offset = vehicleLatLonToLocal(
      authorityOrigin.latitude,
      authorityOrigin.longitude,
      anchorLat,
      anchorLon,
    );
    return {
      x: offset.x + position.x,
      y: offset.y + position.y,
      z: (Number(authorityOrigin.altitudeM) || 0) + position.z,
    };
  }

  const simulation = new LayeredDefenseSimulation(config, {
    onEvent(event) {
      if (event.type === 'target-intercepted') {
        terminalAt.set(event.targetId, simulation.timeSeconds);
        createInterceptEffect(event.position, event.layerId);
      } else if (event.type === 'target-leaked') {
        terminalAt.set(event.targetId, simulation.timeSeconds);
      }
      bootLog(`defense.${event.type}`, event);
      requestRender();
    },
  });

  function createSiteVisual(site, { preview = false } = {}) {
    const siteRoot = new THREE.Group();
    siteRoot.name = `defense-site-${site.id}`;
    siteRoot.position.fromArray(site.position);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(75, 82, 3, 24),
      new THREE.MeshStandardMaterial({ color: 0x3d4b45, roughness: 0.9 }),
    );
    pad.rotation.x = Math.PI / 2;
    pad.position.z = -1.5;
    const radar = createRadarDish();
    radar.position.set(0, -35, 0);
    if(site.bankAssets?.radar){radar.userData.instanceId=site.bankAssets.radar.id;installEquipmentLights(radar.children[0]);}
    if (!preview) radarDishes.push({dish:radar.getObjectByName('radar-azimuth'),siteId:site.id,bankOwned:Boolean(site.bankAssets?.radar)});
    siteRoot.add(pad, radar);
    for (const layer of site.layers) {
      const launcher = createLauncher(layer);
      if(site.bankAssets?.['launcher-'+layer.id]){launcher.userData.instanceId=site.bankAssets['launcher-'+layer.id].id;installEquipmentLights(launcher.children[0]);}
      launcher.position.fromArray(layer.launcherOffset);
      siteRoot.add(launcher);
    }
    if (preview) setSiteOpacity(siteRoot, 0.38);
    return siteRoot;
  }

  function setSiteOpacity(siteRoot, opacity) {
    siteRoot.traverse(object => {
      if (object.material == null) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        material.transparent = opacity < 1;
        material.opacity = opacity;
        material.depthWrite = opacity >= 1;
      }
    });
  }

  function buildSites() {
    for (const site of config.sites) siteGroup.add(createSiteVisual(site));
  }

  function syncAuthoritativeSites(sites) {
    const liveIds = new Set();
    for (const site of sites ?? []) {
      liveIds.add(site.id);
      let siteRoot = authoritativeSiteRoots.get(site.id);
      if (siteRoot == null) {
        const visualSite = {
          id: site.id,
          bankAssets:site.bankAssets,
          position: (() => {
            const position = authorityScenePosition(site.position ?? { x: 0, y: 0, z: 0 });
            return [position.x, position.y, position.z];
          })(),
          sensor: { rangeM: site.sensorRangeM ?? 15000, antennaHeightM: 20 },
          layers: (site.layers ?? []).map((layer, index) => ({
            ...layer,
            targetTypes: layer.targetKinds ?? ['drone'],
            launcherOffset: [index * 35 - ((site.layers?.length ?? 1) - 1) * 17.5, 35, 3],
            color: layer.color ?? config.sites.flatMap(item => item.layers).find(item => item.id === layer.id)?.color,
          })),
        };
        siteRoot = createSiteVisual(visualSite);
        authoritativeSiteRoots.set(site.id, siteRoot);
        siteGroup.add(siteRoot);
      }
      setSiteOpacity(siteRoot, site.readiness === 'deployed' ? 1 : 0.4);
    }
    for (const [id, siteRoot] of authoritativeSiteRoots) {
      if (liveIds.has(id)) continue;
      siteGroup.remove(siteRoot);
      disposeObject(siteRoot);
      authoritativeSiteRoots.delete(id);
    }
  }

  function layerTemplate(layerId) {
    return config.sites.flatMap(site => site.layers).find(layer => layer.id === layerId) ?? null;
  }

  function buildCost(layerId) {
    return (Number(config.build.sensorCost) || 0)
      + (Number(config.build.layerCosts?.[layerId]) || 0);
  }

  function makeBuiltSite(layerId, position) {
    const templateSite = config.sites[0];
    const templateLayer = layerTemplate(layerId);
    if (templateSite == null || templateLayer == null) return null;
    const id = `built-${layerId}-${builtSiteSequence++}`;
    return {
      id,
      label: `${templateLayer.label} ${builtSiteSequence - 1}`,
      position: [position.x, position.y, position.z],
      sensor: { ...templateSite.sensor },
      layers: [{ ...templateLayer, launcherOffset: [0, 28, 3] }],
    };
  }

  function placeLayerAt(layerId, positionValue) {
    if (!config.build.enabled) return { ok: false, reason: 'building-disabled' };
    if (constructionSites.length + builtSiteRoots.size >= Number(config.build.maxBuiltSites || 12)) {
      return { ok: false, reason: 'site-limit' };
    }
    const position = Array.isArray(positionValue)
      ? new THREE.Vector3().fromArray(positionValue)
      : new THREE.Vector3(positionValue?.x ?? 0, positionValue?.y ?? 0, positionValue?.z ?? 0);
    const site = makeBuiltSite(layerId, position);
    if (site == null) return { ok: false, reason: 'unknown-layer' };
    const cost = buildCost(layerId);
    if (buildCredits < cost) return { ok: false, reason: 'insufficient-credits', cost, credits: buildCredits };
    buildCredits -= cost;
    const totalSeconds = Math.max(0.1, Number(config.build.layerBuildSeconds?.[layerId]) || 10);
    const siteRoot = createSiteVisual(site);
    setSiteOpacity(siteRoot, 0.35);
    siteGroup.add(siteRoot);
    constructionSites.push({ site, siteRoot, layerId, elapsedSeconds: 0, totalSeconds, cost });
    bootLog('defense.site-construction.started', { siteId: site.id, layerId, cost, totalSeconds });
    requestRender();
    return { ok: true, siteId: site.id, layerId, cost, buildSeconds: totalSeconds };
  }

  function cancelPlacement() {
    placementLayerId = null;
    if (placementPreview != null) {
      siteGroup.remove(placementPreview);
      disposeObject(placementPreview);
      placementPreview = null;
    }
    renderer?.domElement?.style?.removeProperty('cursor');
  }

  function beginPlacement(layerId) {
    const template = layerTemplate(layerId);
    if (template == null) return false;
    cancelPlacement();
    placementLayerId = layerId;
    const site = makeBuiltSite(layerId, new THREE.Vector3());
    // Preview ids are never registered and do not consume the site sequence.
    builtSiteSequence -= 1;
    placementPreview = createSiteVisual(site, { preview: true });
    placementPreview.visible = false;
    siteGroup.add(placementPreview);
    if (renderer?.domElement?.style != null) renderer.domElement.style.cursor = 'crosshair';
    return true;
  }

  function terrainPointFromPointer(event) {
    const canvas = renderer?.domElement;
    const placementCamera = getPlacementCamera?.();
    if (canvas == null || placementCamera == null) return null;
    const rect = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const terrainMeshes = [];
    terrainRoot.traverse(object => {
      if (object.isMesh && object.userData?.tileId) terrainMeshes.push(object);
    });
    raycaster.setFromCamera(pointer, placementCamera);
    const hit = raycaster.intersectObjects(terrainMeshes, false)[0];
    if (hit == null) return null;
    terrainRoot.updateWorldMatrix(true, false);
    return terrainRoot.worldToLocal(hit.point.clone());
  }

  function onPlacementMove(event) {
    if (placementLayerId == null || placementPreview == null) return;
    const point = terrainPointFromPointer(event);
    placementPreview.visible = point != null;
    if (point != null) placementPreview.position.copy(point);
    requestRender();
  }

  function onPlacementClick(event) {
    if (placementLayerId == null) return;
    const point = terrainPointFromPointer(event);
    if (point == null) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const layerId = placementLayerId;
    cancelPlacement();
    placeLayerAt(layerId, point);
  }

  function onPlacementKey(event) {
    if (event.code === 'Escape' && placementLayerId != null) cancelPlacement();
  }

  function setupBuildControls() {
    if (hud == null || !config.build.enabled || remoteAuthority) return;
    const uniqueLayers = new Map();
    for (const site of config.sites) {
      for (const layer of site.layers) uniqueLayers.set(layer.id, layer);
    }
    for (const layer of uniqueLayers.values()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${layer.label} (${buildCost(layer.id)})`;
      button.style.cssText = [
        'border:1px solid rgba(160,220,255,.45)', 'border-radius:4px',
        'background:#132838', 'color:#d8f3ff', 'padding:4px 6px',
        'font:11px ui-monospace,SFMono-Regular,Menlo,monospace', 'cursor:pointer',
      ].join(';');
      button.addEventListener('click', () => beginPlacement(layer.id));
      hud.controls.appendChild(button);
    }
  }

  function loadTemplate(catalogId, definition) {
    if (typeof definition.modelUrl !== 'string' || definition.modelUrl === '') return Promise.resolve();
    return new Promise(resolve => {
      loader.load(definition.modelUrl, gltf => {
        const source = gltf.scene;
        const bounds = new THREE.Box3().setFromObject(source);
        const size = bounds.getSize(new THREE.Vector3());
        const longest = Math.max(size.x, size.y, size.z, 0.001);
        const scale = (Number(definition.realLengthM) || longest) / longest;
        templates.set(catalogId, {
          source,
          animations: gltf.animations ?? [],
          scale,
          definition,
        });
        bootLog('defense.target-model.loaded', {
          catalogId,
          url: definition.modelUrl,
          clips: (gltf.animations ?? []).map(clip => clip.name),
        });
        resolve();
      }, undefined, error => {
        bootLog('defense.target-model.error', {
          catalogId,
          url: definition.modelUrl,
          message: error?.message ?? String(error),
        }, 'warn');
        resolve();
      });
    });
  }

  function createTargetVisual(target) {
    const wrapper = new THREE.Group();
    wrapper.name = `defense-target-${target.id}`;
    const definition = config.targetCatalog[target.catalogId] ?? {};
    const template = templates.get(target.catalogId);
    let model;
    let mixer = null;
    let propeller = null;
    let manualPropeller = false;
    if (template != null) {
      model = template.source.clone(true);
      model.scale.setScalar(template.scale);
      mixer = new THREE.AnimationMixer(model);
      const available = new Set(template.animations.map(clip => clip.name));
      const desired = Array.isArray(definition.flightAnimations)
        ? definition.flightAnimations
        : [];
      for (const name of desired) {
        const clip = THREE.AnimationClip.findByName(template.animations, name);
        if (clip != null) mixer.clipAction(clip).setLoop(THREE.LoopRepeat, Infinity).play();
      }
      propeller = model.getObjectByName(definition.propellerNode ?? 'propeller');
      manualPropeller = propeller != null && !available.has('propeller_spin');
    } else {
      model = createFallbackTarget(target.kind);
    }
    wrapper.add(model);
    targetGroup.add(wrapper);
    const visual = {
      wrapper,
      model,
      mixer,
      propeller,
      manualPropeller,
      ownsResources: template == null,
      forward: new THREE.Vector3().fromArray(definition.modelForward ?? [0, 1, 0]).normalize(),
    };
    targetVisuals.set(target.id, visual);
    return visual;
  }

  function removeTargetVisual(visual) {
    visual.mixer?.stopAllAction();
    targetGroup.remove(visual.wrapper);
    // GLTF clones share immutable geometry/material resources with the loaded
    // template. Disposing one clone would break later scenario waves.
    if (visual.ownsResources) disposeObject(visual.wrapper);
  }

  function createInterceptEffect(position, layerId) {
    const layer = config.sites.flatMap(site => site.layers).find(candidate => candidate.id === layerId);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 10),
      new THREE.MeshBasicMaterial({
        color: colorOf(layer?.color, 0xffaa55),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    setLocalPosition(mesh, position);
    effectGroup.add(mesh);
    effects.push({ mesh, age: 0, duration: 0.7 });
  }

  function spawnConfiguredTarget(spawn) {
    const definition = config.targetCatalog[spawn.catalogId] ?? {};
    return simulation.spawnTarget({
      ...spawn,
      kind: spawn.kind ?? definition.kind ?? 'drone',
      label: spawn.label ?? definition.label ?? spawn.catalogId,
    });
  }

  function resetScenario() {
    for (const visual of targetVisuals.values()) {
      removeTargetVisual(visual);
    }
    for (const visual of engagementVisuals.values()) {
      interceptorGroup.remove(visual);
      disposeObject(visual);
    }
    targetVisuals.clear();
    engagementVisuals.clear();
    terminalAt.clear();
    simulation.targets.clear();
    simulation.engagements.clear();
    simulation.timeSeconds = 0;
    simulation.stats = { launched: 0, intercepted: 0, leaked: 0, missed: 0 };
    for (const layer of simulation.layers) {
      layer.inventory = layer.config.inventory;
      layer.cooldownSeconds = 0;
      layer.shotsByTarget.clear();
    }
    scenarioElapsed = 0;
    scenarioIndex = 0;
    scenarioFinishedAt = null;
    requestRender();
  }

  function updateScenario(dt) {
    scenarioElapsed += dt;
    const spawns = config.scenario.spawns;
    while (scenarioIndex < spawns.length && scenarioElapsed >= Number(spawns[scenarioIndex].atSeconds || 0)) {
      spawnConfiguredTarget(spawns[scenarioIndex]);
      scenarioIndex += 1;
    }
    if (scenarioIndex >= spawns.length) {
      const active = Array.from(simulation.targets.values()).some(target => target.status === 'active');
      if (!active && scenarioFinishedAt == null) scenarioFinishedAt = scenarioElapsed;
      const restartDelay = Number(config.scenario.restartDelaySeconds) || 8;
      if (config.scenario.loop && scenarioFinishedAt != null && scenarioElapsed - scenarioFinishedAt >= restartDelay) {
        resetScenario();
      }
    }
  }

  function updateConstruction(dt) {
    for (let index = constructionSites.length - 1; index >= 0; index -= 1) {
      const construction = constructionSites[index];
      construction.elapsedSeconds += dt;
      const progress = Math.min(1, construction.elapsedSeconds / construction.totalSeconds);
      setSiteOpacity(construction.siteRoot, 0.35 + progress * 0.65);
      construction.siteRoot.scale.z = 0.35 + progress * 0.65;
      if (progress < 1) continue;
      construction.siteRoot.scale.set(1, 1, 1);
      setSiteOpacity(construction.siteRoot, 1);
      simulation.addSite(construction.site);
      builtSiteRoots.set(construction.site.id, construction.siteRoot);
      constructionSites.splice(index, 1);
      bootLog('defense.site-construction.completed', {
        siteId: construction.site.id,
        layerId: construction.layerId,
      });
    }
  }

  function fixedUpdate({ dt }) {
    if (!config.enabled || disposed) return;
    if (remoteAuthority) return;
    updateConstruction(dt);
    updateScenario(dt);
    simulation.update(dt);
  }

  function syncTargetVisuals(snapshot, dt) {
    const liveIds = new Set();
    for (const target of snapshot.targets) {
      liveIds.add(target.id);
      const visual = targetVisuals.get(target.id) ?? createTargetVisual(target);
      setLocalPosition(visual.wrapper, target.position);
      const velocity = new THREE.Vector3(target.velocity.x, target.velocity.y, target.velocity.z);
      if (velocity.lengthSq() > 0.01) {
        velocity.normalize();
        visual.wrapper.quaternion.setFromUnitVectors(visual.forward, velocity);
      }
      visual.mixer?.update(dt);
      if (visual.manualPropeller) visual.propeller.rotation.z += dt * 34;
      visual.wrapper.visible = target.status === 'active';
      if (target.status !== 'active' && snapshot.timeSeconds - (terminalAt.get(target.id) ?? 0) > TARGET_TERMINAL_SECONDS) {
        removeTargetVisual(visual);
        targetVisuals.delete(target.id);
      }
    }
    for (const [id, visual] of targetVisuals) {
      if (!liveIds.has(id)) {
        removeTargetVisual(visual);
        targetVisuals.delete(id);
      }
    }
  }

  function syncEngagementVisuals(snapshot) {
    const activeIds = new Set();
    for (const engagement of snapshot.engagements) {
      activeIds.add(engagement.id);
      const target = snapshot.targets.find(candidate => candidate.id === engagement.targetId);
      if (engagement.kind === 'laser') {
        if (target == null) continue;
        let line = engagementVisuals.get(engagement.id);
        if (line == null) {
          line = new THREE.Line(
            new THREE.BufferGeometry(),
            new THREE.LineBasicMaterial({
              color: colorOf(engagement.color, 0xff405f),
              transparent: true,
              opacity: 0.9,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            }),
          );
          line.name = `defense-laser-${engagement.id}`;
          engagementVisuals.set(engagement.id, line);
          interceptorGroup.add(line);
        }
        line.geometry.setFromPoints([
          new THREE.Vector3(engagement.position.x, engagement.position.y, engagement.position.z),
          new THREE.Vector3(target.position.x, target.position.y, target.position.z),
        ]);
      } else {
        let interceptor = engagementVisuals.get(engagement.id);
        if (interceptor == null) {
          interceptor = new THREE.Mesh(
            new THREE.SphereGeometry(7, 10, 8),
            new THREE.MeshBasicMaterial({
              color: colorOf(engagement.color, 0xffdd88),
              toneMapped: false,
            }),
          );
          interceptor.name = `defense-interceptor-${engagement.id}`;
          engagementVisuals.set(engagement.id, interceptor);
          interceptorGroup.add(interceptor);
        }
        setLocalPosition(interceptor, engagement.position);
      }
    }
    for (const [id, visual] of engagementVisuals) {
      if (!activeIds.has(id)) {
        interceptorGroup.remove(visual);
        disposeObject(visual);
        engagementVisuals.delete(id);
      }
    }
  }

  function updateEffects(dt) {
    for (let index = effects.length - 1; index >= 0; index -= 1) {
      const effect = effects[index];
      effect.age += dt;
      const t = effect.age / effect.duration;
      effect.mesh.scale.setScalar(20 + t * 220);
      effect.mesh.material.opacity = Math.max(0, 0.9 * (1 - t));
      if (t >= 1) {
        effectGroup.remove(effect.mesh);
        disposeObject(effect.mesh);
        effects.splice(index, 1);
      }
    }
  }

  function updateHud(snapshot) {
    if (hud == null) return;
    const alerts=snapshot.targets.filter(t=>t.status==='active'&&t.trackQuality>0&&!snapshot.engagements.some(e=>e.targetId===t.id&&e.status==='active')).length;
    const engagements=snapshot.engagements.filter(e=>e.status==='active').length;
    hud.alertSummary.textContent=authorityError?'Offline: '+authorityError:`${alerts} radar alerts · ${engagements} engagements`;
    hud.status.textContent = defenseStatusText(snapshot, {
      remoteAuthority, authorityError, title: config.hud.title,
      construction: !remoteAuthority && config.build.enabled ? {credits:buildCredits,count:constructionSites.length} : null,
    });
  }

  function frameUpdate({ dt }) {
    if (!config.enabled || disposed) return;
    const snapshot = remoteAuthority ? presentationSnapshot() : simulation.getSnapshot();
    if (snapshot == null) {
      if (hud != null) hud.status.textContent = `${config.hud.title}\nauthority ${authorityError == null ? 'connecting' : `offline: ${authorityError}`}`;
      return;
    }
    syncTargetVisuals(snapshot, dt);
    syncEngagementVisuals(snapshot);
    updateEffects(dt);
    for (const {dish,siteId,bankOwned} of radarDishes) {
      if(bankOwned)continue;
      if (!remoteAuthority) dish.rotation.y += dt * 0.7;
      else if (!authorityError && snapshot.defenseSensors?.some(sensor=>sensor.siteId===siteId&&sensor.operational)) dish.rotation.y = snapshot.timeSeconds * 0.7;
    }
    updateHud(snapshot);
  }

  async function init() {
    if (initialized || disposed) return;
    initialized = true;
    terrainRoot.add(group);
    if (!remoteAuthority) buildSites();
    if (config.hud.enabled) hud = createHud(config.hud.title);
    setupBuildControls();
    if(remoteAuthority&&hud&&onOpenControls){const button=document.createElement('button');button.textContent='Send test incoming';button.dataset.defenseIncoming='true';button.onclick=onOpenControls;hud.controls.append(button);}
    renderer?.domElement?.addEventListener('pointermove', onPlacementMove);
    renderer?.domElement?.addEventListener('click', onPlacementClick, true);
    globalThis.window?.addEventListener?.('keydown', onPlacementKey);
    await Promise.all(Object.entries(config.targetCatalog).map(
      ([catalogId, definition]) => loadTemplate(catalogId, definition),
    ));
    bootLog('defense.ready', {
      sites: config.sites.length,
      layers: simulation.layers.length,
      scenarioTargets: config.scenario.spawns.length,
      authority: config.authority.mode,
    });
    requestRender();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    infrastructurePresentation?.dispose();
    cancelPlacement();
    renderer?.domElement?.removeEventListener('pointermove', onPlacementMove);
    renderer?.domElement?.removeEventListener('click', onPlacementClick, true);
    globalThis.window?.removeEventListener?.('keydown', onPlacementKey);
    hud?.drag?.dispose();
    hud?.root?.remove();
    hud = null;
    terrainRoot.remove(group);
    disposeObject(group);
    targetVisuals.clear();
    engagementVisuals.clear();
    effects.length = 0;
    authoritativeTargetStatuses.clear();
    authoritativeSiteRoots.clear();
  }

  function applyAuthoritativeSnapshot(source) {
    if (!remoteAuthority) throw new Error('runtime is configured for local authority');
    if (source?.protocol !== 'atlantis-simulation-v1' || !Array.isArray(source.targets)) {
      throw new TypeError('invalid authoritative simulation snapshot');
    }
    authorityOrigin = source.origin ?? null;
    const layerColors = new Map(config.sites.flatMap(site => site.layers).map(layer => [layer.id, layer.color]));
    const snapshot = {
      ...source,
      timeSeconds: Number(source.timeSeconds) || 0,
      stats: { launched: 0, intercepted: 0, leaked: 0, missed: 0, ...(source.statistics ?? {}) },
      targets: source.targets.map(target => ({ ...target, position: { ...target.position }, velocity: { ...target.velocity } })),
      engagements: (source.engagements ?? []).map(engagement => ({
        ...engagement,
        position: { ...engagement.position },
        velocity: { ...engagement.velocity },
        color: engagement.color ?? layerColors.get(engagement.layerId),
      })),
      layers: (source.sites ?? []).flatMap(site => (site.layers ?? []).map(layer => ({ ...layer, siteId: site.id, readiness: site.readiness }))),
    };
    for (const target of snapshot.targets) {
      const previous = authoritativeTargetStatuses.get(target.id);
      if (previous === 'active' && target.status === 'intercepted') {
        const engagement = [...(source.engagements ?? [])].find(item => item.targetId === target.id);
        createInterceptEffect(authorityScenePosition(target.position), engagement?.layerId);
      }
      if (target.status !== 'active' && !terminalAt.has(target.id)) terminalAt.set(target.id, snapshot.timeSeconds);
      authoritativeTargetStatuses.set(target.id, target.status);
    }
    authoritativeSnapshot = snapshot;
    infrastructurePresentation?.sync(snapshot.infrastructure??[]);
    syncAuthoritativeSites(snapshot.sites);
    const equipment=new Map((snapshot.infrastructure??[]).filter(e=>e.presentation==='defense-site').map(e=>[e.id,e]));
    for(const root of authoritativeSiteRoots.values())root.traverse(object=>{const entity=equipment.get(object.userData.instanceId);if(entity)applyEquipmentState(object.children[0],entity.equipmentState);});
    authoritativeReceivedAt = globalThis.performance?.now?.() ?? Date.now();
    authorityError = null;
    requestRender();
  }

  function presentationSnapshot() {
    if (authoritativeSnapshot == null) return null;
    const now = globalThis.performance?.now?.() ?? Date.now();
    const ageSeconds = Math.min(0.25, Math.max(0, (now - authoritativeReceivedAt) / 1000));
    const extrapolate = entity => {
      const age = entity.status === 'active' ? ageSeconds : 0;
      return {
        ...entity,
        position: authorityScenePosition({
          x: entity.position.x + (Number(entity.velocity?.x) || 0) * age,
          y: entity.position.y + (Number(entity.velocity?.y) || 0) * age,
          z: entity.position.z + (Number(entity.velocity?.z) || 0) * age,
        }),
      };
    };
    return {
      ...authoritativeSnapshot,
      timeSeconds: authoritativeSnapshot.timeSeconds + ageSeconds,
      targets: authoritativeSnapshot.targets.map(extrapolate),
      engagements: authoritativeSnapshot.engagements.map(extrapolate),
    };
  }

  return {
    name: 'layered-defense',
    config,
    group,
    simulation,
    init,
    fixedUpdate,
    frameUpdate,
    spawnTarget: remoteAuthority
      ? () => ({ ok: false, reason: 'server-authoritative' })
      : spawnConfiguredTarget,
    beginPlacement: remoteAuthority ? () => false : beginPlacement,
    cancelPlacement,
    placeLayerAt: remoteAuthority
      ? () => ({ ok: false, reason: 'server-authoritative' })
      : placeLayerAt,
    getBuildState: () => ({
      credits: buildCredits,
      placingLayerId: placementLayerId,
      construction: constructionSites.map(item => ({
        siteId: item.site.id,
        layerId: item.layerId,
        progress: item.elapsedSeconds / item.totalSeconds,
      })),
      builtSiteIds: Array.from(builtSiteRoots.keys()),
    }),
    isActive: () => config.enabled && !disposed,
    resetScenario: remoteAuthority
      ? () => ({ ok: false, reason: 'server-authoritative' })
      : resetScenario,
    getSnapshot: () => remoteAuthority ? authoritativeSnapshot : simulation.getSnapshot(),
    applyAuthoritativeSnapshot,
    setAuthorityError: message => { authorityError = String(message); },
    setVisible: visible => { group.visible = Boolean(visible); },
    dispose,
  };
}
