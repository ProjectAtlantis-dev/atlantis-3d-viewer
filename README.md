# Atlantis terrain viewer

Explore Greenland’s fjords, glaciers, and coastal towns in your browser. Atlantis
brings together real elevation data, aerial imagery, buildings, animated water,
and volumetric clouds in an interactive 3D landscape.

[![Mountains and sunlit water near Narsaq in the Atlantis viewer. Click to watch the flight.](docs/media/narsaq.jpg)](docs/media/narsaq.mp4)

**[Watch a flight near Narsaq · 32 seconds](docs/media/narsaq.mp4)**

[![An ice-filled Greenland fjord surrounded by mountains, rendered in Atlantis.](docs/media/greenland-fjord.png)](docs/media/greenland-fjord.png)

## Take a look around

- Fly through the landscape or switch to an overhead map.
- Explore terrain that streams and refines as you move, with WebGL and WebGPU renderers.
- Open the coverage atlas to see available terrain and your current position and heading.

## Run locally

The viewer works with the
[Atlantis MCP terrain server](https://github.com/ProjectAtlantis-dev/atlantis-mcp-server).
The server provides terrain, imagery, and building data; this repository provides
the browser experience. You’ll need both running to explore.

### 1. Set up data access

You’ll need a **free Dataforsyningen account and webservice/API token** for the
imagery service. Register at [Dataforsyningen](https://dataforsyningen.dk/), sign
in, and open the user menu. Choose **“Administrer token til webservices og API’er”**
and then **“Opret ny token”**. See the
[official token guide](https://confluence.kds.dk/display/MYD/Log+ind+og+Token)
for the full steps.

In your **MCP server checkout**, create
`python-server/dynamic_functions/Terrain/.env` with:

```dotenv
DATAFORSYNINGEN_TOKEN=your-token-here
```

For GTK50 coastline downloads, also add your Dataforsyningen account login to
the same file:

```dotenv
DATAFORSYNINGEN_FTP_USER=your-account-email
DATAFORSYNINGEN_FTP_PASS=your-account-password
```

`server/start` loads this file and requires a nonblank token before opening the
terrain HTTP service, including when you already have cached terrain.

### 2. Start the terrain services

Start the MCP server following its
[setup instructions](https://github.com/ProjectAtlantis-dev/atlantis-mcp-server#quick-start).
Then open the **Terrain** folder in the MCP interface and run these functions
in order:

1. `database/start` — start the terrain database.
2. `server/start` — start the viewer’s terrain HTTP service on port **5180**.
3. `asset/start` — start the asset catalog for buildings and other assets.

The viewer connects to the terrain service automatically through the local
development server.

### 3. Start the viewer

With **Git, Bash, and Node.js 22+ with npm** installed, run:

```bash
git clone https://github.com/ProjectAtlantis-dev/atlantis-3d-viewer.git
cd atlantis-3d-viewer
./runViteServer
```

The script installs dependencies, fetches the pinned Takram rendering libraries,
and starts the development server. Keep this terminal open while you explore.
Setup and initial data downloads need an internet connection.

Then open **[the viewer](http://localhost:5173)** or
**[the coverage atlas](http://localhost:5173/coverage.html)**.

## Your first flight

Use the **Greenland town** field in the HUD to choose a starting point. The
**Scene settings** panel lets you adjust the view as you explore.

| Control | Action |
| --- | --- |
| Drag the mouse | Look around |
| W / S or ↑ / ↓ | Fly forward / backward |
| Q / Z | Move up / down |
| M | Switch between flight and map views |
| Map: right-drag / mouse wheel | Pan / zoom |

**Give a new area a little time to load.** Terrain, imagery, and settlement data
are downloaded on demand from their providers. The server stores acquired data
in local databases for reuse on later visits; new areas and finer detail may
still need downloads. The coverage atlas helps you see which areas already
have data.

## If the viewer cannot connect

Check that all three Terrain startup functions have run, and use `server/status`
to check the HTTP service on port **5180**. A missing-token error means the
Terrain `.env` file needs to be configured before running `server/start` again.

If your terrain server uses another address, set the viewer’s proxy target when
starting it:

```bash
FLASK_PROXY_TARGET=http://127.0.0.1:5180 npm run dev
```

Replace the address with your server’s HTTP address. The viewer uses port
**5173** by default; you can set `VITE_PORT` if that port is already in use.

## Coming back later

With the terrain server running, start the viewer with:

```bash
npm run dev
```

For development, `npm test` runs the tests and `npm run build` creates a production
build in `dist/`.

## Data and credits

- Elevation comes primarily from [ArcticDEM](https://www.pgc.umn.edu/data/arcticdem/),
  with [Copernicus GLO-30](https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model)
  as a fallback.
- Imagery is served by [Dataforsyningen](https://dataforsyningen.dk/).
  Contains data from Klimadatastyrelsen; see its
  [terms of use](https://dataforsyningen.dk/vilkaar).
- Coastline masks use Klimadatastyrelsen’s **Åbent Land Grønland 1:50,000**
  vector dataset.
- **Contains data from Asiaq, Greenland Survey.** Building footprints come from
  its Teknisk Grundkort settlement maps via
  [Asiaq Kortforsyning](https://kortforsyning.asiaq.gl/). See
  [Asiaq’s terms of use](https://www.asiaq.gl/wp-content/uploads/2026/04/EN_Terms_of_use_for_Asiaq_geodata.pdf).
- Rock and cliff detail uses [Poly Haven](https://polyhaven.com/) materials.
  The [material credits](public/textures/polyhaven/README.md) list the included
  textures and their CC0 license.

Built with [Three.js](https://github.com/mrdoob/three.js) and
[Takram’s atmosphere and cloud rendering](https://github.com/takram-design-engineering/three-geospatial).
Viewer code is available under the [MIT license](LICENSE); source datasets have
their own terms linked above.
