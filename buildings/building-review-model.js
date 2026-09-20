export function buildingReviewBasis(search) {
  return new URLSearchParams(search).get('basis') === 'survey' ? 'survey' : 'authored';
}

export function normalizeBuildingInventory(payload) {
  if (!payload || payload.schemaVersion !== 1 || !Array.isArray(payload.models)) {
    throw new Error('building inventory schemaVersion 1 with models[] is required');
  }
  const seen = new Set();
  const models = payload.models.map((row, sourceIndex) => {
    const modelId = String(row?.modelId ?? '').trim();
    if (!modelId || seen.has(modelId)) {
      throw new Error(`invalid or duplicate building modelId: ${modelId || '(empty)'}`);
    }
    seen.add(modelId);
    return {
      ...row,
      modelId,
      count: Number.isInteger(row.count) && row.count >= 0 ? row.count : 0,
      priority: Number.isFinite(row.priority) ? row.priority : 10_000 + sourceIndex,
      status: String(row.status || 'reference-needed'),
      sourceIndex,
    };
  });
  models.sort((a, b) => a.priority - b.priority || a.sourceIndex - b.sourceIndex);
  return { ...payload, models };
}

export function resolveBuildingModelUrl(row, mcpCatalog = null) {
  const authoritative = mcpCatalog?.models?.[row?.modelId]?.glb;
  if (typeof authoritative === 'string' && authoritative.trim()) return authoritative.trim();
  return typeof row?.viewerUrl === 'string' && row.viewerUrl.trim()
    ? row.viewerUrl.trim()
    : null;
}

export function cycleBuildingIndex(index, delta, count) {
  if (!Number.isInteger(count) || count <= 0) return -1;
  const current = Number.isFinite(index) ? Math.trunc(index) : 0;
  const step = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return ((current + step) % count + count) % count;
}

export function buildingSourceLabel(source = {}) {
  if (source.use) return `Use: ${source.use}`;
  if (source.type) return `Type: ${source.type}`;
  if (source.inference) return `Inferred family: ${source.inference}`;
  if (source.curated) return 'Curated assignment only';
  return 'No source mapping';
}
