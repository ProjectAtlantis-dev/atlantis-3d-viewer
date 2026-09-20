/**
 * Read-only presentation client for the MCP-supervised simulation.
 * Fetch scheduling may run in the viewer loop, but no gameplay advances here.
 */
export function createHeadlessDefenseClient({
  runtime,
  authority,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  bootLog = () => {},
  requestRender = () => {},
  access = null,
} = {}) {
  if (runtime == null || typeof runtime.applyAuthoritativeSnapshot !== 'function') {
    throw new TypeError('runtime with applyAuthoritativeSnapshot is required');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('fetch implementation is required');
  const pollSeconds = 1 / Math.max(1, Number(authority?.pollHz) || 10);
  const snapshotUrl = String(access?.snapshotUrl || authority?.snapshotUrl || '/api/simulation/default/snapshot');
  if (access && (!/^\/api\/simulation\/[A-Za-z0-9_-]+\/snapshot$/.test(snapshotUrl) || !access.token)) {
    throw new TypeError('Viewer access requires a scoped same-origin snapshot path and token');
  }
  let elapsed = pollSeconds;
  let requestInFlight = false;
  let disposed = false;
  let abortController = null;
  let connected = false;
  let lastError = null;
  let lastTick = null;

  async function poll() {
    if (disposed || requestInFlight) return;
    requestInFlight = true;
    abortController = new AbortController();
    try {
      const response = await fetchImpl(snapshotUrl, {
        cache: 'no-store',
        signal: abortController.signal,
        headers: { Accept: 'application/json', ...(access ? { Authorization: `Bearer ${access.token}` } : {}) },
        redirect: 'error',
      });
      if (!response.ok) throw new Error(`snapshot request failed with HTTP ${response.status}`);
      const snapshot = await response.json();
      if (snapshot?.protocol !== 'atlantis-simulation-v1') {
        throw new Error('unsupported simulation snapshot protocol');
      }
      if (access && snapshot.gameId !== access.gameId) throw new Error('snapshot game does not match viewer capability');
      runtime.applyAuthoritativeSnapshot(snapshot);
      lastTick = snapshot.tick;
      lastError = null;
      if (!connected) bootLog('defense.authority.connected', { snapshotUrl, gameId: snapshot.gameId });
      connected = true;
      requestRender();
    } catch (error) {
      if (disposed || error?.name === 'AbortError') return;
      const message = error?.message ?? String(error);
      if (message !== lastError) bootLog('defense.authority.error', { snapshotUrl, message }, 'warn');
      connected = false;
      lastError = message;
      runtime.setAuthorityError(message);
    } finally {
      requestInFlight = false;
      abortController = null;
    }
  }

  return {
    name: 'headless-defense-client',
    init() { void poll(); },
    fixedUpdate({ dt }) {
      elapsed += Number(dt) || 0;
      if (elapsed < pollSeconds) return;
      elapsed %= pollSeconds;
      void poll();
    },
    dispose() {
      disposed = true;
      abortController?.abort();
    },
    poll,
    getStatus: () => ({ connected, requestInFlight, lastError, lastTick, snapshotUrl }),
  };
}
