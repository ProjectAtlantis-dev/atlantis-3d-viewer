export function normalizeTerrainStartupAssets(payload) {
  if (payload == null || typeof payload !== 'object') {
    throw new TypeError('asset catalog response must be an object');
  }
  if (typeof payload.source !== 'string' || payload.source.trim() === '') {
    throw new TypeError('asset catalog source must be a non-empty string');
  }
  if (!Number.isInteger(payload.schemaVersion)) {
    throw new TypeError('asset catalog schemaVersion must be an integer');
  }
  const definition = payload.vehicle_definition;
  if (definition == null || typeof definition !== 'object') {
    throw new TypeError('asset catalog vehicle_definition must be an object');
  }
  for (const key of ['realLengthM', 'tireDiameterM', 'altOffsetM']) {
    if (!Number.isFinite(definition[key])) {
      throw new TypeError(`asset catalog vehicle_definition.${key} must be finite`);
    }
  }
  if (typeof definition.url !== 'string' || definition.url.trim() === '') {
    throw new TypeError('asset catalog vehicle_definition.url must be a non-empty string');
  }
  if (!Array.isArray(payload.vehicle_instances) || payload.vehicle_instances.length === 0) {
    throw new TypeError('asset catalog must contain at least one vehicle instance');
  }
  const vehicleInstances = payload.vehicle_instances.map((value, index) => {
    if (value == null || typeof value !== 'object') {
      throw new TypeError(`asset catalog vehicle_instances[${index}] must be an object`);
    }
    if (typeof value.id !== 'string' || value.id.trim() === '') {
      throw new TypeError(`asset catalog vehicle_instances[${index}].id must be non-empty`);
    }
    for (const key of ['lat', 'lon', 'headingDeg', 'z']) {
      if (!Number.isFinite(value[key])) {
        throw new TypeError(`asset catalog vehicle_instances[${index}].${key} must be finite`);
      }
    }
    if (typeof value.headlightsOn !== 'boolean') {
      throw new TypeError(
        `asset catalog vehicle_instances[${index}].headlightsOn must be boolean`,
      );
    }
    return { ...value };
  });
  const infrastructure = payload.owned_infrastructure;
  if (infrastructure !== undefined && (!Array.isArray(infrastructure) || infrastructure.some(asset =>
    !asset || typeof asset.id !== 'string' || !asset.id || typeof asset.modelId !== 'string' || !asset.modelId))) {
    throw new TypeError('asset catalog owned_infrastructure must contain registered structure identities');
  }
  const extensions = {};
  for (const key of ['vehicle_definitions', 'building_definition', 'defense_definition']) {
    if (!(key in payload)) continue;
    const value = payload[key];
    if (value == null || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError(`asset catalog ${key} must be an object`);
    }
    extensions[key] = { ...value };
  }
  return {
    source: payload.source,
    schemaVersion: payload.schemaVersion,
    vehicle_definition: { ...definition },
    vehicle_instances: vehicleInstances,
    ...(infrastructure === undefined ? {} : {owned_infrastructure: infrastructure.map(asset => ({...asset}))}),
    ...(payload.simulation_snapshot ? {simulation_snapshot:payload.simulation_snapshot} : {}),
    ...extensions,
  };
}

export async function loadTerrainStartupAssets({
  endpoint,
  headers = {},
  timeoutMs = 1500,
  bootLog = () => {},
  fetchImpl = (...args) => fetch(...args),
  AbortControllerImpl = globalThis.AbortController,
  setTimeoutImpl = (...args) => globalThis.setTimeout(...args),
  clearTimeoutImpl = handle => globalThis.clearTimeout(handle),
} = {}) {
  try {
    const controller = typeof AbortControllerImpl === 'function'
      ? new AbortControllerImpl()
      : null;
    const timeoutHandle = controller != null
      ? setTimeoutImpl(() => controller.abort(new Error(`Asset startup request timed out after ${timeoutMs} ms`)), timeoutMs)
      : null;
    const response = await fetchImpl(endpoint, {
      cache: 'no-store',
      headers,
      redirect: 'error',
      signal: controller?.signal,
    }).finally(() => {
      if (timeoutHandle != null) clearTimeoutImpl(timeoutHandle);
    });
    if (!response.ok) {
      let serverMessage = '';
      if (typeof response.json === 'function') {
        try {
          const errorPayload = await response.json();
          serverMessage = typeof errorPayload?.message === 'string'
            ? `: ${errorPayload.message}`
            : '';
        } catch (_) {
          // A proxy failure may not have a JSON response body.
        }
      }
      throw new Error(`GET ${endpoint} failed (HTTP ${response.status})${serverMessage}`);
    }

    const payload = await response.json();
    const normalized = normalizeTerrainStartupAssets(payload);
    bootLog('assets.fetch.ok', {
      endpoint,
      status: response.status,
      source: normalized.source,
      schemaVersion: normalized.schemaVersion,
      vehicleCount: normalized.vehicle_instances.length,
    });
    return normalized;
  } catch (error) {
    const details = {
      endpoint,
      timeoutMs,
      timedOut: error?.name === 'AbortError',
      error: error?.message ?? String(error),
    };
    bootLog('assets.fetch.failed', details, 'error');
    console.error('[ASSETS] startup failed', details);
    if (error?.message?.startsWith(`GET ${endpoint} failed`)) throw error;
    throw new Error(`GET ${endpoint} failed: ${details.error}`, { cause: error });
  }
}
