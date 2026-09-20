# Greenland simulation viewer integration

Paired MCP branch: `artic-simulation` in `ProjectAtlantis-dev/atlantis-mcp-server`.

This branch contains viewer source, reusable building/habitat/vehicle models, textures, asset catalogs, and review pages; simulation snapshot presentation; owner-scoped fleet table; object action forms; map/object target selection; and authenticated viewer session renewal.

Vehicle and map coordinates share the terrain EPSG:3413 frame. Ground models contact the displayed terrain LOD; navigation and mission state remain server-owned. Grid convergence is applied to headings and normals. The terrain mesh and stitching implementation remains upstream's.

The browser sends explicitly selected actions and parameters to the MCP Terrain HTTP gateway. UUID ownership, available actions, missions, routes, return destinations, and persistence are implemented in the paired MCP branch. Not every displayed model has an operational controller; Patria AMV and Black Hornet/Osprey VTOL have server controllers.

## Checkout and run

Reusable models and textures are included. New GLB exports use Git LFS; install Git LFS and run `git lfs pull` after checkout. Live UUID assignments, owner records and saved world state are excluded. Follow the main README and pinned `./setup`, then use `FLASK_PROXY_TARGET=http://127.0.0.1:5184 npm run dev` for the paired local Terrain service. Obtain a scoped viewer URL with `Terrain/Viewer/link`.

## Validation

The viewer production build passed. Targeted coordinates, vehicle registry, aircraft animation, viewer access and fleet tests passed (22 tests). Live browser checks verified owner fleet persistence across reload, target parameters, explicit Run dispatch, and ground contact. The complete viewer suite is not green: `terrain-buildings-runtime.test.js` hits a Node model-loading failure for a relative GLB URL. Build and branch preparation checks are recorded in the delivery report.

This branch includes existing integration source and subsequent live fixes. It is a review branch, not a claim that the full investor demo or every aircraft/boat controller is complete.
