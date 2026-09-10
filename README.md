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

Start with **Git, Bash, and Node.js 22+ with npm**, then:

```bash
git clone https://github.com/ProjectAtlantis-dev/atlantis-3d-viewer.git
cd atlantis-3d-viewer
./runViteServer
```

The script installs dependencies, fetches the pinned Takram rendering libraries,
and starts the development server. Keep this terminal open while you explore.

Start the terrain server’s **Terrain → Server** service on port **5180**,
following its
[setup instructions](https://github.com/ProjectAtlantis-dev/atlantis-mcp-server#quick-start).
The viewer connects to it automatically through the local development server.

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

Terrain and imagery fill in as they arrive. The coverage atlas is useful for
seeing which areas already have data.

## Coming back later

With the terrain server running, start the viewer with:

```bash
npm run dev
```

For development, `npm test` runs the tests and `npm run build` creates a production
build in `dist/`.

## Credits

Built with [Three.js](https://github.com/mrdoob/three.js) and
[Takram’s atmosphere and cloud rendering](https://github.com/takram-design-engineering/three-geospatial).
Viewer code is available under the [MIT license](LICENSE).
