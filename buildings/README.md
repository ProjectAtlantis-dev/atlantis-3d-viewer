# Greenland building models

The authoritative viewer fields are `buildingType` (`bygningsty`) and
`buildingUse` (`bygningsbr`). Exact source use wins over top-level type. Every
known value resolves to a distinct `modelId` in `building-archetypes.js`.

Model families may share implementation primitives, materials, and instancing
code, but never final model identity. For example, a school, hospital, church,
transformer station, and sports hall have separate model slots even if two use
the same low-level wall or roof generator.

`Uspecificeret` is not synonymous with residential. Those records remain in
the `unclassified` family and select neutral footprint-derived forms. A human
or later classifier may set `buildingFamily` and `buildingArchetype` as a
curated override.

Color is instance data. `buildingAppearance()` hashes the durable asset ID to
choose a stable wall and roof palette entry, so repeated buildings do not look
cloned and every multiplayer client renders the same choice. A sampled aerial
roof color overrides only the roof; it never paints all walls from a roof
pixel.

The detailed yellow house under `work/greenland_assets` is the accepted asset
for the curated `small-house-yellow` model only. It is not a fallback for
unspecified buildings or other residential forms. `catalog-wip.ts` keeps 38
other distinct type/family blockouts continuously visible while they are being
refined, and childcare retains its independent img2threejs factory. Review
exports live under `public/models/buildings/review/`; they do not become the
runtime `glb` merely because an export exists.

## Terrain placement integration (2026-09-20)

`terrain-authored-models.js` now connects the same authored factories and childcare
override used by the inventory preview to the terrain building layer. The curated
yellow house loads from its existing GLB. It is never assigned to every residence.
The server transports source type/use (including nested sourceProperties) and any
explicit model assignment in both its building records and binary response header.

Nearby placements use detailed models; the default budget is 48 within 600m.
Both values are configurable on createTerrainBuildingsRuntime. Remaining buildings
retain explicitly labelled surveyed distance geometry, not an invented replacement.
Unknown source uses are reported as unresolved rather than guessed as houses.
Unclassified footprints select the inventory's neutral form models, with provenance
retained. A longest-edge-oriented footprint bound places each model, with uniform
plan scaling to preserve authored proportions. This is type-based representation,
not a surveyed reconstruction of the actual building. Detailed and coarse geometry
are mutually exclusive for each placement. Asset identity remains the source ID.

The viewer debug API getBuildingPresentationStatus reports detailed/surveyed counts
and unresolved model IDs. This integration was coded with the test pass deferred at
the user's request; visual placement and performance still require review.

### Replacement policy correction

Every loaded building now uses the authored inventory, selected by source use/type
or an explicit curated model assignment. Removed the 48-building/600m restriction
and surveyed-distance fallback. Unspecified buildings use the authored neutral
footprint-form inventory; their actual use remains unknown. Unknown model IDs are
reported explicitly in presentation status and never silently rendered as dataset
extrusions. Server range queries no longer omit small buildings at distance.

Rendering batches the authored models by model ID and 400m spatial cells using
InstancedMesh, preserving source asset IDs per instance for picking. Templates own
shared geometry/materials; scene disposal releases instance buffers only. Distance
affects frustum culling, not model identity. This supersedes the previous LOD policy.
