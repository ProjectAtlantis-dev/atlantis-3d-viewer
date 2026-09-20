const EPSILON = 1e-6;

function clone3(value) {
  return { x: Number(value?.[0] ?? value?.x ?? 0), y: Number(value?.[1] ?? value?.y ?? 0), z: Number(value?.[2] ?? value?.z ?? 0) };
}

function add3(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function sub3(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function scale3(value, scale) {
  return { x: value.x * scale, y: value.y * scale, z: value.z * scale };
}

function length3(value) {
  return Math.hypot(value.x, value.y, value.z);
}

function distance3(a, b) {
  return length3(sub3(a, b));
}

function normalized3(value) {
  const length = length3(value);
  return length > EPSILON ? scale3(value, 1 / length) : { x: 0, y: 0, z: 0 };
}

function deterministicRoll(key) {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 0xffffffff;
}

function targetPositionAt(target, progress) {
  const t = Math.max(0, Math.min(1, progress));
  const base = add3(target.start, scale3(sub3(target.destination, target.start), t));
  if (target.kind === 'ballistic') {
    base.z += 4 * target.apexM * t * (1 - t);
    return base;
  }
  if (target.weaveM > 0) {
    const route = sub3(target.destination, target.start);
    const lateral = normalized3({ x: -route.y, y: route.x, z: 0 });
    const wave = Math.sin(t * target.weaveCycles * Math.PI * 2) * target.weaveM;
    return add3(base, scale3(lateral, wave));
  }
  return base;
}

function targetVelocityAt(target, progress) {
  const sample = 0.0005;
  const before = targetPositionAt(target, Math.max(0, progress - sample));
  const after = targetPositionAt(target, Math.min(1, progress + sample));
  const span = Math.max(EPSILON, Math.min(1, progress + sample) - Math.max(0, progress - sample));
  return scale3(sub3(after, before), 1 / (target.durationSeconds * span));
}

export class LayeredDefenseSimulation {
  constructor(config, { onEvent = () => {} } = {}) {
    this.config = config;
    this.onEvent = onEvent;
    this.timeSeconds = 0;
    this.nextTargetId = 1;
    this.nextEngagementId = 1;
    this.targets = new Map();
    this.engagements = new Map();
    this.sites = [];
    this.layers = [];
    this.events = [];
    this.stats = { launched: 0, intercepted: 0, leaked: 0, missed: 0 };
    for (const siteConfig of config.sites) this.addSite(siteConfig, { emit: false });
  }

  emit(type, details = {}) {
    const event = { type, timeSeconds: this.timeSeconds, ...details };
    this.events.push(event);
    this.onEvent(event);
  }

  drainEvents() {
    return this.events.splice(0, this.events.length);
  }

  addSite(siteConfig, { emit = true } = {}) {
    if (siteConfig == null || typeof siteConfig !== 'object') {
      throw new TypeError('defense site config must be an object');
    }
    const id = String(siteConfig.id ?? `site-${this.sites.length + 1}`);
    if (this.sites.some(site => site.id === id)) throw new Error(`defense site already exists: ${id}`);
    const sitePosition = clone3(siteConfig.position);
    const site = {
      ...siteConfig,
      id,
      position: sitePosition,
      sensor: { ...siteConfig.sensor },
    };
    this.sites.push(site);
    for (const layerConfig of siteConfig.layers ?? []) {
      this.layers.push({
        config: layerConfig,
        siteId: id,
        sitePosition,
        position: add3(sitePosition, clone3(layerConfig.launcherOffset)),
        inventory: layerConfig.inventory,
        cooldownSeconds: 0,
        shotsByTarget: new Map(),
      });
    }
    this.layers.sort((a, b) => a.config.priority - b.config.priority);
    if (emit) this.emit('site-operational', { siteId: id });
    return id;
  }

  removeSite(siteId) {
    const index = this.sites.findIndex(site => site.id === siteId);
    if (index < 0) return false;
    this.sites.splice(index, 1);
    const removedLayerIds = new Set(
      this.layers.filter(layer => layer.siteId === siteId).map(layer => layer.config.id),
    );
    this.layers = this.layers.filter(layer => layer.siteId !== siteId);
    for (const [id, engagement] of this.engagements) {
      if (engagement.siteId === siteId) this.engagements.delete(id);
    }
    this.emit('site-removed', { siteId, layerIds: Array.from(removedLayerIds) });
    return true;
  }

  spawnTarget(spec = {}) {
    const start = clone3(spec.start);
    const destination = clone3(spec.destination);
    const directDistance = Math.max(1, distance3(start, destination));
    const speedMps = Math.max(1, Number(spec.speedMps) || 75);
    const durationSeconds = Math.max(
      0.1,
      Number(spec.durationSeconds) || directDistance / speedMps,
    );
    const id = String(spec.id ?? `target-${this.nextTargetId++}`);
    const target = {
      id,
      catalogId: String(spec.catalogId ?? 'unknown'),
      kind: String(spec.kind ?? 'drone'),
      label: String(spec.label ?? spec.catalogId ?? id),
      start,
      destination,
      position: { ...start },
      velocity: { x: 0, y: 0, z: 0 },
      durationSeconds,
      elapsedSeconds: 0,
      apexM: Math.max(0, Number(spec.apexM) || 0),
      weaveM: Math.max(0, Number(spec.weaveM) || 0),
      weaveCycles: Math.max(0, Number(spec.weaveCycles) || 0),
      trackQuality: 0,
      trackedAtSeconds: null,
      status: 'active',
      interceptedBy: null,
    };
    target.velocity = targetVelocityAt(target, 0);
    this.targets.set(id, target);
    this.emit('target-spawned', { targetId: id, catalogId: target.catalogId, kind: target.kind });
    return id;
  }

  targetIsDetected(target, dt) {
    let detected = false;
    let buildSeconds = Infinity;
    for (const site of this.sites) {
      const range = distance3(target.position, site.position);
      // Radio horizon approximation: both antenna and target altitude extend
      // line of sight. Local terrain occlusion can be added by the host later.
      const earthRadiusM = 6_371_000;
      const antennaHeightM = Math.max(0, Number(site.sensor.antennaHeightM) || 0);
      const targetHeightM = Math.max(0, target.position.z);
      const horizonM = Math.sqrt(2 * earthRadiusM * antennaHeightM)
        + Math.sqrt(2 * earthRadiusM * targetHeightM);
      const effectiveRangeM = Math.min(site.sensor.rangeM, horizonM);
      if (range <= effectiveRangeM && target.position.z >= site.sensor.minAltitudeM) {
        detected = true;
        buildSeconds = Math.min(buildSeconds, site.sensor.trackBuildSeconds);
      }
    }
    const previous = target.trackQuality;
    target.trackQuality = detected
      ? Math.min(1, previous + dt / Math.max(0.01, buildSeconds))
      : Math.max(0, previous - dt * 0.5);
    if (previous < 1 && target.trackQuality >= 1) {
      target.trackedAtSeconds = this.timeSeconds;
      this.emit('track-established', { targetId: target.id, kind: target.kind });
    }
    return detected;
  }

  layerEligible(layer, target) {
    const config = layer.config;
    if (layer.cooldownSeconds > 0 || layer.inventory <= 0 || target.trackQuality < 1) return false;
    if (this.timeSeconds - (target.trackedAtSeconds ?? this.timeSeconds) < config.reactionSeconds) return false;
    const concurrent = Array.from(this.engagements.values())
      .filter(engagement => engagement.layerId === config.id && engagement.siteId === layer.siteId)
      .length;
    if (concurrent >= config.maxConcurrent) return false;
    if (!config.targetTypes.includes(target.kind)) return false;
    const shots = layer.shotsByTarget.get(target.id) ?? 0;
    if (shots >= config.maxShotsPerTarget) return false;
    const range = distance3(layer.position, target.position);
    return range >= config.minRangeM
      && range <= config.maxRangeM
      && target.position.z >= config.minAltitudeM
      && target.position.z <= config.maxAltitudeM;
  }

  targetHasEngagement(targetId) {
    for (const engagement of this.engagements.values()) {
      if (engagement.targetId === targetId) return true;
    }
    return false;
  }

  assignEngagements() {
    const defendedPoint = clone3(this.config.defendedPoint);
    const candidates = Array.from(this.targets.values())
      .filter(target => target.status === 'active' && target.trackQuality >= 1 && !this.targetHasEngagement(target.id))
      .sort((a, b) => distance3(a.position, defendedPoint) - distance3(b.position, defendedPoint));
    for (const target of candidates) {
      const layer = this.layers.find(candidate => this.layerEligible(candidate, target));
      if (layer == null) continue;
      const config = layer.config;
      const id = `engagement-${this.nextEngagementId++}`;
      const shotNumber = (layer.shotsByTarget.get(target.id) ?? 0) + 1;
      layer.shotsByTarget.set(target.id, shotNumber);
      layer.cooldownSeconds = config.reloadSeconds;
      if (Number.isFinite(layer.inventory)) layer.inventory -= 1;
      const engagement = {
        id,
        kind: config.kind,
        targetId: target.id,
        layerId: config.id,
        siteId: layer.siteId,
        position: { ...layer.position },
        velocity: { x: 0, y: 0, z: 0 },
        dwellSeconds: 0,
        shotNumber,
        color: config.color,
        layer,
      };
      this.engagements.set(id, engagement);
      this.stats.launched += 1;
      this.emit('engagement-started', {
        engagementId: id,
        targetId: target.id,
        layerId: config.id,
        kind: config.kind,
      });
    }
  }

  resolveEngagement(engagement, target) {
    const config = engagement.layer.config;
    const succeeds = deterministicRoll(
      `${target.id}:${config.id}:${engagement.shotNumber}`,
    ) <= config.effectiveness;
    this.engagements.delete(engagement.id);
    if (succeeds) {
      target.status = 'intercepted';
      target.interceptedBy = config.id;
      this.stats.intercepted += 1;
      for (const [otherId, other] of this.engagements) {
        if (other.targetId === target.id) this.engagements.delete(otherId);
      }
      this.emit('target-intercepted', {
        targetId: target.id,
        engagementId: engagement.id,
        layerId: config.id,
        position: { ...target.position },
      });
    } else {
      this.stats.missed += 1;
      this.emit('engagement-missed', {
        targetId: target.id,
        engagementId: engagement.id,
        layerId: config.id,
      });
    }
  }

  updateEngagements(dt) {
    for (const engagement of Array.from(this.engagements.values())) {
      const target = this.targets.get(engagement.targetId);
      if (target == null || target.status !== 'active') {
        this.engagements.delete(engagement.id);
        continue;
      }
      const config = engagement.layer.config;
      if (engagement.kind === 'laser') {
        const range = distance3(engagement.position, target.position);
        if (range > config.maxRangeM * 1.08) {
          this.engagements.delete(engagement.id);
          continue;
        }
        engagement.dwellSeconds += dt;
        if (engagement.dwellSeconds >= config.dwellSeconds) {
          this.resolveEngagement(engagement, target);
        }
        continue;
      }

      const range = distance3(engagement.position, target.position);
      const leadSeconds = Math.min(2.5, range / config.interceptorSpeedMps);
      const aimPoint = add3(target.position, scale3(target.velocity, leadSeconds));
      engagement.velocity = scale3(
        normalized3(sub3(aimPoint, engagement.position)),
        config.interceptorSpeedMps,
      );
      engagement.position = add3(engagement.position, scale3(engagement.velocity, dt));
      if (distance3(engagement.position, target.position) <= config.fuseRadiusM) {
        this.resolveEngagement(engagement, target);
      } else if (distance3(engagement.position, engagement.layer.position) > config.maxRangeM * 1.35) {
        this.engagements.delete(engagement.id);
        this.stats.missed += 1;
        this.emit('engagement-missed', {
          targetId: target.id,
          engagementId: engagement.id,
          layerId: config.id,
        });
      }
    }
  }

  updateTargets(dt) {
    for (const target of this.targets.values()) {
      if (target.status !== 'active') continue;
      target.elapsedSeconds += dt;
      const progress = target.elapsedSeconds / target.durationSeconds;
      target.position = targetPositionAt(target, progress);
      target.velocity = targetVelocityAt(target, Math.min(1, progress));
      this.targetIsDetected(target, dt);
      if (progress >= 1) {
        target.status = 'leaked';
        this.stats.leaked += 1;
        for (const [engagementId, engagement] of this.engagements) {
          if (engagement.targetId === target.id) this.engagements.delete(engagementId);
        }
        this.emit('target-leaked', { targetId: target.id, position: { ...target.position } });
      }
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.timeSeconds += dt;
    for (const layer of this.layers) {
      layer.cooldownSeconds = Math.max(0, layer.cooldownSeconds - dt);
    }
    this.updateTargets(dt);
    this.updateEngagements(dt);
    this.assignEngagements();
  }

  getSnapshot() {
    return {
      timeSeconds: this.timeSeconds,
      stats: { ...this.stats },
      targets: Array.from(this.targets.values()).map(target => ({
        id: target.id,
        catalogId: target.catalogId,
        kind: target.kind,
        label: target.label,
        status: target.status,
        trackQuality: target.trackQuality,
        position: { ...target.position },
        velocity: { ...target.velocity },
        interceptedBy: target.interceptedBy,
      })),
      engagements: Array.from(this.engagements.values()).map(engagement => ({
        id: engagement.id,
        kind: engagement.kind,
        targetId: engagement.targetId,
        layerId: engagement.layerId,
        siteId: engagement.siteId,
        color: engagement.color,
        dwellSeconds: engagement.dwellSeconds,
        position: { ...engagement.position },
      })),
      layers: this.layers.map(layer => ({
        id: layer.config.id,
        siteId: layer.siteId,
        inventory: layer.inventory,
        cooldownSeconds: layer.cooldownSeconds,
      })),
    };
  }
}
