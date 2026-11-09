# senseBox Wiring Designer — MVP

A local-first React + Vite + TypeScript browser editor for creating approachable wiring diagrams with senseBox components and your own Fusion top-down renderings.

## Start

Requires Node.js 20.19+ (22 recommended).

```bash
npm install
npm run dev
```

Open the URL printed by Vite (typically http://localhost:5173).

To create a production build:

```bash
npm run build
npm run preview
```

## Features

- Drag or click to place components. MCU-S2 (2.1), WS2812 LED matrix, VL53L8CX ToF and BLE-Bee (XBee module) use the supplied original PNG renderings in the library, canvas and inspector. HDC1080 also uses its supplied rendering. MCU-S3, DPS310, LTR329, OLED and button retain illustrative artwork.
- Pan/zoom/rotate components and move them freely.
- Cables overlay boards and sockets. Port colors are hidden by default; toggle **Ports** or the checkbox in the collapsible bottom-left color legend to show them. Starting a connection temporarily reveals ports. Enabled port colors and hit targets stay above cables; editor markers are omitted from image exports.
- Cables render four separate black, red, green and yellow wires, including in PNG/SVG exports. I²C modules have left/right Qwiic ports for daisy chains; the LED matrix has digital input/output ports.
- Click colored connector dots on two compatible components to make curved, automatically routed cables. Only matching connector categories (or generic) are allowed; this is **not** electrical or mechanical validation.
- Each port accepts one cable. Connections that close a loop between components are rejected, including during JSON import. Remove an existing cable to free its ports.
- Component creator: upload a top-down PNG, JPG or WebP (max 2.5 MB), specify actual width and height in mm, then add/edit connector positions on the selected component in the inspector.
- Export PNG, SVG (embedded raster images remain raster) or project JSON. Import project JSON to restore diagram and custom definitions.
- Autosave the diagram and custom component catalog to the current browser's localStorage.
- Undo/redo for placements, movements, connections and inspector edits; Delete or Backspace deletes selected item, Escape cancels connections.

## Important limitations

- **Approximate geometry**: the supplied renderings are real board artwork, but dimensions and port positions are not engineering-verified. MCU ports follow the visible sockets. Matrix and ToF rear connectors use schematic left/right-edge positions because they are hidden in the supplied top views. Other built-ins retain placeholder artwork.
- A connector kind (e.g. I²C) is not sufficient to prove connector compatibility. Verify connector manufacturer/family, pitch, orientation, pin ordering and operating voltage; Qwiic and other JST systems are not automatically interchangeable.
- Cable routing is a simple cubic Bézier, not an obstacle-avoiding wiring engine.
- Browser localStorage is space-limited; a large library of base64 PNGs can exceed limits. Keep a JSON backup. A future production app could use IndexedDB and external asset storage.
- In-editor component units are based on `scale = 3.4` screen units per millimeter; rendered PNGs must be tight, cropped top-down images to match connector positions. Connector coordinates (x,y) are normalized 0..1 measured from the PNG bounds.
- Some mobile functionality is simplified and the properties inspector is optimized for desktop.
- No server, account, backend, hardware simulation, or electrical pin-level connectivity.

## Project files

- `src/model.ts`: component/connector types, catalog, image frames and example diagram.
- BLE-Bee is listed under **Other** and sized to the MCU-S2 XBee headers. Adding one mounts it in a free slot (preferring the selected MCU). Existing modules can use **Mount in MCU-S2 XBee slot**, or connect their XBee port to a specific MCU. A mounted module follows its host position/rotation and is drawn above it without a cable. Use **Detach from XBee slot** to move it independently. Mounts persist in JSON and local storage; each slot accepts one module.
- `public/components/`: original user-supplied PNGs; image frames trim transparent margins at render time without modifying the source files.
- `src/imageExport.ts`: embeds local images in SVG/PNG exports so downloads are self-contained.
- `src/App.tsx`: editor, SVG canvas and import/export logic.
- `src/styles.css`: layout and styling.

MIT-style usage is intended for prototypes; all code in this project was generated for this request. External libraries are under their respective licenses.

Run connection-rule regression tests with `npm test`.

Component captions use fitted white backgrounds and BrixSlab Bold. BrixSlab Regular/Bold are bundled from the locally installed fonts in `public/fonts/`; exported SVG/PNG diagrams embed the label font.

Select a component and change **Label size (px)** in the inspector (8–48 px; default 13). The number field and slider update the canvas immediately. The fitted background, autosave, undo/redo, project JSON and image exports retain the chosen size.

MCU-S2 GPIO ports A, B and C accept both digital and analog connectors. They appear as **Digital / Analog** in the port legend and inspector; existing port IDs and connections are preserved.

## Interface and branding

The workspace uses the official senseBox logo, BrixSlab type and green (#62A044), cyan (#00B4E4), and yellow (#FFDD35) palette from the [senseBox Design Guide](https://sensebox.de/images/pressekit/senseBox_Design-Guide.pdf). The logo is stored locally in `public/brand/sensebox-logo.svg` from the [senseBox press kit](https://sensebox.de/de/pressekit).

The sidebar stays open: select a component, cable or annotation to edit its properties, or clear the selection to see canvas totals and a clickable list of components. Selecting items does not resize the canvas. Component information, position/dimensions and the color legend are collapsible. The library has search and a category selector; Export opens by click or keyboard. On narrow screens, the persistent sidebar sits below the canvas and the component library opens from the menu button.

## Canvas annotations and alignment

- **Snap** toggles alignment to the 22-unit grid independently of **Grid** visibility. New placements, moved components, text and arrow handles snap while enabled. Mounted BLE-Bee modules retain their exact slot alignment.
- **Text** adds a movable text annotation. Edit multiline content, size, color and white background in Properties.
- **Arrow** adds an arrow. Drag its line to move it or its selected endpoint handles to change direction and length. Properties includes color and line width.
- Canvas text is not browser-selectable while clicking or dragging; inspector text fields remain editable.
- Annotations support undo/redo, Delete, autosave, editable JSON, PNG and SVG exports. Older projects without annotations continue to load.


## Create, share and contribute components

1. Choose **Add your own**. Upload an image, use a rectangle or freeform outline to select the board, enter its real dimensions, and place/configure connectors.
2. Click **Download component** in the editor to download the current draft, or save it and use **Download component** in its Properties panel. Downloads do not require saving to browser storage.
3. The ZIP contains a `.component.json` definition and a separate image file. The definition includes dimensions, crop, freeform outline and connectors. Share it directly; another user can choose **Import component**, review it in the editor, and save it to their local library. Importing an existing ID creates a new local copy, rather than overwriting existing components.
4. To contribute it to the repository, extract the ZIP at the repository root. It places the definition in `src/catalog/<component-id>.component.json` and the image in `public/components/<component-id>.png` (or `.jpg` / `.webp`). Run `npm test` and `npm run build`, then commit both files and open a pull request. Use an image you have permission to distribute.
5. Once merged and deployed, the component is available to all users. The catalog is discovered automatically at build time; no TypeScript registry or manifest edit is needed.

Shared components live in **one versioned JSON file per component** in `src/catalog/`. The existing component IDs and connector IDs have been preserved so saved diagrams continue to work. Keep those IDs stable when updating a published component. A browser-local definition with the same ID takes precedence for that user's existing diagrams.

The file envelope is `{ "format": "sensebox-component", "version": 1, "component": { ... } }`. Width and height are in millimeters; connector `x` and `y` are fractions of the selected board's bounds (0–1). `imageFrame` and `imageOutline` use source-image pixel coordinates. A connector includes a stable `id`, display `label`, signal `kind`, cable `direction`, and optional physical `standard`. Categories and signal types match the editor's dropdowns.

Editor downloads bundle the original PNG/JPEG/WebP as a separate file in a ZIP. JSON references it as `components/<component-id>.png`, resolved from `public/` with the app's deployment base path. Crop and freeform outlines stay editable without changing the source image. **Import component** accepts these ZIP downloads and legacy self-contained JSON files with embedded images. Remote image URLs are not supported in component files.

`npm run validate:catalog` validates schemas, unique IDs, matching filenames and referenced assets; it also runs automatically before production builds. Personal components remain in browser storage until explicitly downloaded or exported with a diagram. There is no automatic GitHub upload or publishing.

## Local drawing library

Use **My drawings** in the top bar to create, open, rename, duplicate or delete circuits. Each drawing autosaves separately in this browser; the last active drawing reopens on reload. The existing single saved project migrates into this library automatically. Switching drawings clears the canvas selection and undo/redo history, so undo cannot change another circuit. Importing project JSON creates a new library entry.

Components in the personal component catalog are shared across drawings on this device. Drawings and custom components are stored locally, not synced to GitHub or other devices. Export editable project JSON to back up an individual drawing and its custom components. Clearing browser storage removes the local library.

## Cable wire configuration

Select a cable and enable **Customize wires** in Properties. Choose 1–8 wires, change individual colors, reorder or remove wires, or apply the Power and Qwiic presets. Turning customization off restores automatic colors: connections involving a power port use black and red; other cables use black, red, green and yellow. Custom wiring is saved per cable in the drawing and included in JSON, SVG and PNG exports. Straight and curved cables both support it.

## Front and back component views

The component editor has **Front view** and **Back view** tabs. Upload and crop each image independently, and add connectors while viewing the face they belong to. Dimensions are shared by both faces. The back image is optional for existing single-sided components.

Select a two-sided board on the canvas and choose **Board view → Front / Back** in Properties. Only connectors on that face can be clicked. Existing connections on the hidden face stay attached at horizontally mirrored positions when the board is flipped; rotation still applies normally. The selected face is saved per placed component, supports undo/redo, and is used in image exports.

Two-sided component ZIPs include the front image, a separate `<id>-back` image, and one JSON definition. The optional `back` object contains its own `image`, `imageFrame`, and `imageOutline`; connectors use `side: "front"` or `side: "back"` (omitting `side` means front). Keep connector IDs unique across both faces.

The supplied **senseBox eye** is included at 30 × 60 mm, using `eye_front.png` and `eye_back.png`. Front: GPIO, Qwiic, 5V output. Back: battery and USB charging/programming.

Use **Center view** beside the zoom controls to center the drawing, including cables and annotations, at the current zoom level. On an empty canvas it restores the default view.
