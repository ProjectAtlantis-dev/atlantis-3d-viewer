# Atlantis terrain viewer

Open the viewer in your browser at **http://localhost:5173**.

To start it locally, install Git, Bash, and Node.js 22+ with npm, then run:

```bash
git clone git@github.com:ProjectAtlantis-dev/atlantis-3d-viewer.git
cd atlantis-3d-viewer
./runViteServer
```

The script installs dependencies and starts the viewer. Keep it running while
using the browser. The Atlantis terrain server must also be running.

After setup, you can start the viewer without reinstalling dependencies:

```bash
npm run dev
```

The coverage atlas is at http://localhost:5173/coverage.html.
