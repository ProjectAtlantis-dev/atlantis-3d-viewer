# Layered defense simulation module

This folder is an independent gameplay system. It does not own the renderer or
start its own animation loop. `terrain-application.js` registers it with the
shared simulation scheduler, which calls:

- `init()` once after scene configuration
- `fixedUpdate({ dt })` for deterministic tracking and engagements
- `frameUpdate({ dt })` for animation and visual synchronization
- `dispose()` during application teardown

## Authority modes

`defense_definition.authority.mode` selects the owner of gameplay state.
`local` keeps the deterministic browser simulation for isolated development and
tests. `remote` (the configured application default) makes the browser a
read-only presentation client for the MCP-supervised headless service. In
remote mode, the viewer polls canonical snapshots, extrapolates presentation by
at most 250 ms, and never advances targets, construction, or intercepts.

Strategic actions use MCP tools under `Terrain.Simulation`: start the service,
reset/configure a game, place a site, spawn a target, and authorize an
intercept. The terrain sidecar proxies only snapshots, keeping the simulation
bearer token outside the browser.

The four fictionalized layers model the game roles of upper-tier ballistic
defense, a flexible middle tier, short-range point defense, and a final
directed-energy layer. Values in `assetserver/assets_metadata.json` are gameplay
parameters, not real system performance data.

The HUD includes a construction palette. Select a layer, then click loaded
terrain to place it; Escape cancels placement. Cost, construction time, budget,
and site limits live in `defense_definition.build`. A new site is visualized as
under construction and cannot detect or engage targets until its build timer
completes. Each built site contributes its own radar and finite launcher
inventory to the shared defense network.

Targets are configured in `defense_definition.targetCatalog` and scenario waves
in `defense_definition.scenario.spawns`. The Shahed-style target uses its baked
`propeller_spin` and `cruise_wobble` clips. If the propeller clip is absent, the
runtime rotates the named propeller node as a fallback.

Local-mode runtime inspection is available from the browser console:

```js
takramDebug.defense.getSnapshot()
takramDebug.defense.resetScenario()
takramDebug.defense.beginPlacement('point-defense')
takramDebug.defense.placeLayerAt('directed-energy', [1200, -800, 20])
takramDebug.defense.spawnTarget({
  catalogId: 'shahed',
  start: [-5000, 3000, 700],
  destination: [0, 0, 35],
  speedMps: 70,
})
```

In remote mode use `takramDebug.defense.getAuthorityStatus()` and
`takramDebug.defense.getSnapshot()` for read-only diagnosis.
