# 🪚 CNC Cabinet Designer Pro

**Professional cabinet design software for CNC workshops — 100% offline.**

Design cabinets visually, get instant cut lists, automatic sheet **nesting**,
drilling patterns, hardware BOM and **DXF export** — all running locally in
your browser. No internet, no cloud, no accounts: wood textures are generated
procedurally, projects autosave to your browser, and every export is produced
on your machine.

---

## ✨ Features

| Area | What you get |
|---|---|
| 🧱 **Cabinet editor** | Base / wall / tall / corner / L / C cabinets, rows ↔ columns split to any depth, drawers, doors (single / double / sliding, overlay / inset), cover panels, adjustable shelves |
| 🧊 **3D view** | Real-time Three.js preview with procedural wood textures, doors, drawers and hardware |
| 📐 **2D views** | Front elevation and top-down plan views |
| ✂️ **Cut list** | Automatic part list with dimensions, material, thickness and edge banding |
| 📦 **Nesting** | Sheet optimization (runs in a Web Worker), respecting grain and rotation locks, packing from the selected origin-side clearance instead of centering parts, preserving a reserved clamp-hole edge, preferring layouts with large reusable rectangular offcuts, exporting an offcut inventory CSV, showing grain direction, checking fit and cutter clearance, and searching across cabinets to locate and highlight parts |
| 🎯 **Drilling** | Drill operations for hinges (Ø35 cup holes), drawer slides and fittings; editable panel cutouts, collision preflight, toolpath preview and selected-panel Syntec ATC `.TXT` export using the ATC TDB tool slots |
| 🧰 **CNC Sim** | Nest the current project, machine all holes before slots/grooves, then internal cutouts and outside profiles; click any profile node to set its start point and reuse that preference on matching parts on later sheets, reserve one origin-side edge for clamp holes while keeping the other edges tight, drag/reposition parts without overlap, reorder board priority, and backplot with selectable operations, tool filters, screw-hole previews, tabs, feed-time estimates, and saved CNC-tab settings. Search across cabinets to jump to and focus a part on its sheet. Export one checked Syntec ATC `.TXT` file or a ZIP of files for every sheet in the selected material/thickness group. |
| 💾 **DXF export** | Export parts as DXF files, including panel openings on a dedicated `CUTOUTS` layer |
| 🔩 **BOM / Hardware** | Bill of materials with editable project-specific unit prices, order-quantity extended costs, currency-aware subtotals and priced CSV/HTML/full-report exports |
| 📕 **Shop reports** | Full multi-page customer report (cover, 3D shot, dimensioned elevation, cut list, nesting, approval line) + **exploded per-cabinet report** — exploded view, open-door view, drilling map, panel size table and hardware for every cabinet, printable A4 |
| ⚙️ **Settings** | Sheet sizes, plywood/MDF materials, thicknesses, Syntec ATC CNC profiles using the 12 read-only tool definitions from `ATC TOOLS.tdb`, verified machine feeds/RPM, and shop defaults |

The CNC interface uses the T1–T12 slot definitions and per-tool setup from the supplied `ATC TOOLS.tdb` and emits Syntec ATC `.TXT` files. Tool names, diameters, descriptions, step-downs, stepovers, spindle RPM, feed and plunge values are loaded from the tool records. The settings table displays feed/plunge in mm/sec like the Syntec tool editor; generated G-code converts them to mm/min under `G94`. The TDB step-down values for T4/T5 are 13 mm; their 40% stepovers are 1.6/2 mm. T3 linear-clears non-slot grooves at 8 mm, T4 cuts profiles and drawer slots at 10 mm and area-clears shelf/drawer holes at 12 mm. In CNC sheet simulation only, each standard drawer side uses the full nominal length of its selected slide and its slide-groove axis, carried through part and nesting rotations. Thus grooves may look horizontal on some boards and vertical on others while still following their own slider. Export is blocked if the cutter envelope would leave the sheet or cut a neighboring part. Saved part and DXF geometry are unchanged. Step-over controls clearing-lane spacing, not a single profile contour. The TDB does not give a sheet rapid rate, so that remains unset until configured. T5 is reserved only for Ø5 mm sheet-clamping holes, fixed at 6 mm depth and never used for part holes. The TDB describes T5 as an end mill; this machine-specific drill role does not alter its source record, and export requires operator confirmation of the physical T5 drill.

Nesting reserves at least 25 mm on one machine-origin edge (X0 or Y0) for clamp holes, packs parts from that origin-side clearance without centering, and uses the configured sheet margin or a 4 mm minimum on the other three edges. Equal-sheet layouts prefer large reusable rectangular offcuts and provide a CSV inventory. DXF vacuum clamp holes are placed afterward in free areas, while CNC clamp holes use the reserved edge. Nesting previews, CNC, and DXF use the same origin-packed placements and sheet counts. CNC sheets use vacuum hold-down without modeled clamp zones. The CNC cut order moves from parts farthest from X0/Y0 toward the nearest part, which is always numbered last; smaller parts go first when their distance to the origin ties. By default, the last part and parts near the Y0 edge start at the lower-right bottom corner; other parts start at the lower-left bottom corner, making the final profile edge land nearest X0/Y0. These defaults account for nesting rotations, and manually selected profile starts remain in effect. All sheet programs can be downloaded as separate `.TXT` files instead of a ZIP. The Syntec post is provisional: confirm its syntax against the exact controller/post manual, then backplot and air-run each file before cutting.
| 📁 **Projects** | Autosave to browser storage, portable full-project files (Save/Open), user backup/restore, share links and production preflight checks |

## 🚀 Quick start

### One click (Windows)

Double-click **`start-offline.bat`** — it installs dependencies on first run,
builds the app, and opens it in your default browser. After the first build it
works **fully offline, forever**.

### Manual

```sh
npm install
npm run build
```

Then open **`dist/index.html`** — or copy the whole `dist/` folder anywhere
(USB stick, shop PC) and double-click `index.html`. It is a single
self-contained file: no server, no internet required.

### Development

```sh
npm run dev        # local dev server with hot reload (http://localhost:5173)
npm run build      # production single-file build → dist/
npm run preview    # preview the production build
npm test           # geometry, nesting reference, toolpath fixtures, cutouts, drawer, and preflight regressions
npx tsc --noEmit   # strict TypeScript check
```

## 🛠️ Tech stack

- **React 19** + **TypeScript** (strict mode)
- **Vite 7** with [`vite-plugin-singlefile`](https://github.com/richardtallent/vite-plugin-singlefile) — the whole app bundles into one portable `index.html`
- **Three.js** — 3D viewer with procedurally generated wood textures
- **Tailwind CSS 4** — styling
- **Web Worker** — background nesting optimization
- Zero runtime network calls: no CDNs, no web fonts, no analytics

## 📂 Project structure

```
src/
├── App.tsx              # main app shell & tab routing
├── tabs/                # Project, Edit, 3D, 2D, Plan, Cut List,
│                        # Nesting, Drilling, DXF, BOM, Settings
├── components/          # 3D canvas, layer toggles, UI primitives
├── lib/                 # data model, nesting engine + worker,
│                        # DXF writer, export/share utilities
├── three/               # Three.js scene setup
└── types.ts             # domain types (cabinets, doors, drawers…)
tests/                   # geometry smoke tests
public/                  # icon, web manifest, service worker
dist/                    # built single-file app (portable)
```

## 📝 Notes

- **Why can't I open `index.html` in the project root?**
  That is the *source* entry file — it needs the dev server or a build.
  If opened from disk it shows a launcher button pointing to `dist/index.html`.
- **Where are my projects saved?** In your browser's local storage
  (autosaved). Use **File → Save / Open** for portable project files you can
  move between machines or browsers.
- For detailed offline setup instructions see [`README-OFFLINE.md`](README-OFFLINE.md).
- The Nesting and CNC Sim tabs each include a cabinet/part finder that jumps to the matching sheet and highlights or focuses the part. The CNC Sim preview stretches the sheet's horizontal display axis by 2.5× for visibility only; model dimensions, placements, machine coordinates, and G-code are unchanged.
- CNC Sim uses white part boundaries, orange profiles, red holes/slots/clamp holes, and green dashed rapid moves through the air. The translucent green cutter sweep remains available, and the **Full sheet** view provides fit/zoom, play/pause, line-by-line stepping, and progress controls.
- CNC profiles use the 12 tool slots in the ATC TOOLS group of `ATC TOOLS.tdb`; names, diameters, step-down, stepover, spindle RPM, feed and plunge are loaded per tool. Feed/plunge appear in Settings in mm/sec as in the TDB/tool editor; the G-code post converts them to mm/min for `G94`. T4 (Ø4 mm) is assigned to area-clearing shelf/drawer mounting holes at 12 mm depth and drawer slots at 10 mm depth; final board profiles use the fixed T4 cutter. These depths are blocked when they exceed part thickness. T5 remains reserved for Ø5 mm sheet clamp holes at 6 mm depth. Nesting reserves 25 mm on one X0- or Y0-side edge for clamp holes and packs from that origin-side clearance without centering; the other three edges use at least 4 mm or the configured sheet margin. Equal-sheet layouts prefer large reusable offcuts, also listed in the offcut inventory CSV. In CNC Sim only, each standard drawer-side slide groove follows its modeled slide axis and uses the selected nominal slide length for the 6 mm T3 cutter envelope; saved part and DXF geometry are unchanged. DXF vacuum clamp holes are placed afterward in free areas, while CNC simulation places at least three clamp holes along the reserved edge and adds more where spacing and part clearance allow. Nesting, CNC, and DXF share the same material-grouped origin-packed layout and sheet count. The sheet rapid rate is not present in the TDB and must be entered before export. The CNC Sim tab previews one full sheet at a time in a portrait view, with X increasing upward and Y rightward; selecting Bottom left places X0/Y0 at the lower-left of the view. This is display-only and does not change machine coordinates or G-code. The tab also provides a sheet-coordinate Syntec G-code preview and checked `.TXT` download. Sheet G-code includes placed-board holes, grooves, cutouts, profiles, holding tabs, and clamp holes. Vacuum workholding does not require modeled clamp zones. The Drilling tab exports one selected panel and also assumes vacuum workholding. Syntec output uses ATC tool changes and I/J circular arcs; the format is provisional and must be checked against the exact machine/post manual. Simulate/backplot and air-run every file, verify tool numbers, setup and clearances, and supervise the machine; this is not certified CAM output or a full machine-kinematics simulation.
- Toolpath fixture tests check known geometric offsets and clearances. The Drilling preview can record comparisons against trusted CAM/job measurements for the exact part geometry and active profile; those user measurements are project data and are not supplied by the built-in fixtures.

## 📄 License

Private project — © Izz Badarin. All rights reserved.
