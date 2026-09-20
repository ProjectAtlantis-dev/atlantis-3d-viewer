export function vehicleAssetStateEndpoint(vehicleId, gameId = 'default') {
  const normalizedGameId = String(gameId).trim() || 'default';
  return `/api/asset/${encodeURIComponent(vehicleId)}?gameId=${encodeURIComponent(normalizedGameId)}`;
}
