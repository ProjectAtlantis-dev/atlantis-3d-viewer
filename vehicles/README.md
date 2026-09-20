# Vehicle presentation modules

These modules are the Three.js/WebGL presentation and direct-control client.
They do not own hosted game state or start another game loop.

`terrain-vehicle-system.js` builds a registry keyed by durable asset instance
ID. Each instance resolves a definition from the MCP viewer sidecar's
`GET /api/assets` response and dispatches to one renderer-neutral adapter:

- `terrain-vehicle-runtime.js` plus `ground-parts.js` for wheeled/tracked ground
  vehicles;
- `mobile-vehicle-runtime.js` plus `aircraft-physics.js` for VTOL, fixed-wing,
  and rotorcraft presentation/control;
- `mobile-vehicle-runtime.js` plus `boat-physics.js` for marine movement,
  buoyancy, shoreline rejection, and wakes.

The terrain application registers the registry with the shared simulation
scheduler. Map-marker and 3D clicks select the exact instance. Position saves
use `PATCH /api/asset/{id}?gameId={gameId}`; the MCP viewer sidecar persists the
asset and reports the same ID/position to the authoritative headless game.

Hosted targets, defense engagements, logistics, losses, and canonical vehicle
state remain in `atlantis-mcp-server/simulation-server`. The WebGL client only
interpolates snapshots and supplies player position reports. Local physics is
for immediate direct-control feedback and isolated development, not authority.

Vehicle models and their real-world scaling/part metadata are catalog data,
not conditionals in the application. Adding an instance therefore means
adding a catalog definition and an instance row rather than another global
vehicle variable.
