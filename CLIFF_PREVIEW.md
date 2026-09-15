# Cliff material preview

Open `http://localhost:5173/?cliff=12-1380-792` with the terrain server running.
This is the area from the old graft regression tests; its identity as the
Circus Lake cliff still needs confirmation. Replace the tile ID to assign a
different area. An optional `&tile=13-2761-1584` frames a smaller tile at startup.

The selected tile and its descendants receive an explicit rock mask for
rendering, without fetching classification. Slope and direction still select
the cliff faces. The mask does not affect vegetation or rock scatter.

Scene settings opens automatically. Use **cliff texture** for an imagery-only
comparison at the same camera position. Adjust **cliff repeat m**, **cliff
relief**, **cliff all directions**, and **detail fade m** to evaluate the existing
Marble Rock 03 albedo and normal maps. Preview sessions default to a 1500 m
fade distance; saved scene settings take precedence.

The `cliff` assignment stays in the URL across reloads. Open `/` to leave the
preview. The mask uses tile boundaries, so edges of the manually assigned area
can be visible; it is intended for evaluating the cliff interior before adding
classifier coverage and boundary blending.
