# senseBox Wiring Designer

A browser editor for drawing wiring diagrams with senseBox components. Built with React, Vite and TypeScript. It runs entirely in the browser: there is no server or account, and drawings are saved in the browser's local storage.

## Getting started

Requires Node.js 20.19+ (22 recommended).

```bash
npm install
npm run dev          # start the editor at http://localhost:5173
```

| Command             | What it does                                                  |
| ------------------- | ------------------------------------------------------------- |
| `npm run dev`       | Development server with hot reload                            |
| `npm test`          | Run all tests once (`npm run test:watch` to keep watching)    |
| `npm run typecheck` | TypeScript check of app, tests and config                     |
| `npm run build`     | Typecheck, validate the component catalog, build into `dist/` |
| `npm run preview`   | Serve the production build locally                            |
| `npm run format`    | Format all files with Prettier (`format:check` only checks)   |

## Deployment

Every push to `main` is built and deployed to GitHub Pages by [.github/workflows/deploy.yml](.github/workflows/deploy.yml). The workflow sets `BASE_PATH` (e.g. `/senseBox-wiring/`) so assets load from the Pages URL; locally the app runs at `/`. In the repository settings, set **Pages → Source** to **GitHub Actions**.

## Project structure

```
src/
  catalog/            One JSON file per built-in component  ← add components here
  core/               Plain TypeScript: data model and rules (no React, fully tested)
    model.ts            Types, connector kinds, categories, geometry
    catalog.ts          Loads src/catalog/*.component.json at build time
    componentFile.ts    Component file format: validation, ZIP download, import
    connections.ts      Cable rules: one cable per port, no I²C loops
    mounting.ts         Plugs: components attached directly to a socket (BLE-Bee, USB-C cable)
    wiring.ts           Wire colors and cable paths
    annotations.ts      Text and arrow annotations, grid snapping
    drawingLibrary.ts   "My drawings": several diagrams saved in the browser
    storage.ts          localStorage for custom components
    files.ts, zipArchive.ts   File helpers
  canvas/             The SVG drawing surface and what is drawn on it
  panels/             Top bar, component library, toolbar, inspector (right sidebar)
  dialogs/            Component editor, drawing library, help
  hooks/              Undo/redo history, pan & zoom
  export/             SVG / PNG export
  App.tsx             Holds the editor state and connects everything
public/
  components/         Component images, named <component-id>.png
  brand/, fonts/      senseBox logo and BrixSlab font
tests/                Vitest tests for src/core and the catalog
```

A good place to start reading is `src/core/model.ts` (the data types), then `src/App.tsx` (what the editor does with them).

## Adding a component

Components are data, not code. Each one is a JSON file in `src/catalog/` plus an optional image in `public/components/`. The catalog is discovered automatically, so there is no list to update.

### The easy way: use the editor

1. In the app, choose **Add your own**. Upload a top-down image, select the board with a rectangle or freeform outline, enter its real size in millimeters, and place the connectors.
2. Click **Download component**. You get a ZIP containing:
   - `src/catalog/<id>.component.json`
   - `public/components/<id>.png` (and `<id>-back.png` for two-sided boards)
3. Extract the ZIP at the repository root, rename the ID if you like (file names, `id` and image path must match), then run `npm test` and commit.

### By hand

Create `src/catalog/my-sensor.component.json`:

```json
{
  "format": "sensebox-component",
  "version": 1,
  "component": {
    "id": "my-sensor",
    "name": "My Sensor",
    "category": "sensors",
    "width": 25,
    "height": 25,
    "color": "#438343",
    "illustration": "sensor",
    "image": "components/my-sensor.png",
    "imageFrame": { "width": 2000, "height": 2000, "x": 250, "y": 220, "cropWidth": 1450, "cropHeight": 1450 },
    "description": "Shown under “About this component”.",
    "connectors": [
      {
        "id": "i2c",
        "label": "I²C / Qwiic · Left",
        "kind": "i2c",
        "x": 0,
        "y": 0.5,
        "direction": "left",
        "standard": "Qwiic"
      },
      {
        "id": "i2c-out",
        "label": "I²C / Qwiic · Right",
        "kind": "i2c",
        "x": 1,
        "y": 0.5,
        "direction": "right",
        "standard": "Qwiic"
      }
    ]
  }
}
```

| Field                        | Meaning                                                                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `id`                         | Stable ID, letters, digits, `-` and `_`. Must match the file name. **Never change it once published**: saved drawings refer to it. |
| `category`                   | `controllers`, `sensors`, `displays` or `other`                                                                                    |
| `width`, `height`            | Real board size in mm. Keep the ratio equal to `cropWidth / cropHeight`, or the image is stretched.                                |
| `color`, `illustration`      | Fallback drawing if there is no image: `mcu`, `sensor`, `display` or `custom`                                                      |
| `image`                      | Optional. `components/<id>.png` (or `.jpg` / `.webp`) inside `public/`                                                             |
| `imageFrame`                 | Crop of the image in source pixels: full `width`/`height`, crop position `x`/`y`, crop size                                        |
| `imageOutline`               | Optional freeform outline (source pixels) to clip the image                                                                        |
| `back`                       | Optional back face: its own `image`, `imageFrame`, `imageOutline`                                                                  |
| `layer`                      | Optional. `"below"` draws the component behind all others, e.g. a cable whose plug goes under a board                              |
| connector `id`               | Stable, unique within the component. Saved cables refer to it.                                                                     |
| connector `kind`             | `i2c`, `digital`, `analog`, `gpio` (digital or analog), `uart`, `usb`, `xbee`, `power`, `generic`                                  |
| connector `x`, `y`           | Position as a fraction of the cropped board: `0,0` top-left, `1,1` bottom-right                                                    |
| connector `direction`        | Where the cable leaves: `left`, `right`, `top`, `bottom`                                                                           |
| connector `side`, `standard` | Optional: `front`/`back` face, and a physical connector name such as `JST`                                                         |
| connector `mount`            | Optional `true`: a plug that attaches directly to a free socket of the same kind (no cable). `direction` points into the socket    |

Then run `npm test`. The catalog tests check the format, that the file name matches the ID, that images exist and are named `<id>.png`, and that IDs are unique. The same checks run before every build.

**Plugs** (USB-C cable, BLE-Bee …): give the component a connector with `"mount": true`. It then plugs directly into a free connector of the same `kind` on another component: it is placed so the plug sits on the socket, pointing into it, and moves and rotates with that board. No cable is drawn. Clicking the plug and then a socket chooses where it goes; adding it from the library plugs it into the first free socket (the selected board first). XBee modules (`"kind": "xbee"` on a non-controller) are plugs automatically. Add `"layer": "below"` if the plug should disappear under the board, like the USB-C cable.

**New connector kinds or categories** are the one place where code changes: add them to `CONNECTOR_KINDS` or `CATEGORIES` in `src/core/model.ts`. Which kinds may connect is decided by `compatible()` in the same file.

## Features

- Click or drag components from the library onto the canvas; pan, zoom, rotate, flip two-sided boards.
- Click two compatible ports to draw a cable. Each port takes one cable. I²C cables must not form a loop (the bus is a daisy chain); other cables, such as power next to Qwiic, may run in parallel. Port colors (toggle **Ports**) show the signal type; the **Color legend** explains them.
- Cables are drawn as individual wires (black/red/green/yellow; black/red for power). Select a cable to change wire count, colors, order, or make it straight.
- Plugs (BLE-Bee, USB-C cable) attach directly to their socket and move with the board.
- Component labels: drag a label on the canvas to move it; hide it, resize it or reset its position in Properties.
- Text and arrow annotations, optional grid snapping.
- Undo/redo, Delete/Backspace, Escape to cancel.
- **My drawings**: several drawings saved in this browser; the last one reopens on reload.
- Export PNG, SVG (with embedded images and font) or editable project JSON; import JSON.
- Create, edit, download and import your own components (see above).

## Limitations

- Dimensions and connector positions are approximate, not verified footprints or pinouts. A matching connector kind does not prove two parts are electrically or mechanically compatible: check connector type, pin order and voltage.
- Cables are simple curves; they do not avoid obstacles.
- Browser storage is limited. Large custom images can fill it, so export JSON backups. Nothing is synced between devices.

## Design

The interface uses the senseBox logo, BrixSlab font and the senseBox green (#62A044), cyan (#00B4E4) and yellow (#FFDD35) from the [senseBox Design Guide](https://sensebox.de/images/pressekit/senseBox_Design-Guide.pdf). The logo in `public/brand/` comes from the [senseBox press kit](https://sensebox.de/de/pressekit).
