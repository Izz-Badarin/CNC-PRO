import { memo, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CircleStop, FileSpreadsheet, Maximize2, Minus, Package, PackageOpen, Play, Plus, Printer, Search, TriangleAlert, X, ZoomIn, ZoomOut } from "lucide-react";
import type { Cabinet, PanelItem, Settings } from "../types";
import { MATERIAL_LABEL } from "../types";
import { allPartsMerged, partToggleId, type CutListOverrides, type GrainOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "../lib/model";
import { partMatName, plyMaterialById } from "../lib/defaults";
import { NEST_ORIGIN_EDGE_CLEARANCE, NEST_OTHER_EDGE_CLEARANCE, runNesting, nestingPartKey, nestingMaterialGroupKey, partColor, placedFeaturePoint, placedOutline, grainAxisOnSheet, type NestGroup, type NestRunProgress, type PlacedPart, type Sheet } from "../lib/nesting";
import NestWorker from "../lib/nesting.worker?worker&inline";
import { buildDxf, buildDxfFromSheets, dxfFileDefs, plyGroupMatch } from "../lib/dxf";
import { download, downloadRaw, nestingCsv } from "../lib/export";
import { Btn, Chip, Empty, Stat } from "../components/ui";

export function NestingTab({
  cabinets,
  settings,
  grain = {},
  setSettings,
  panels = [],
  setCutListOverrides,
  rotation = {},
  skipNest = {},
  sizeOverride = {},
  cutListOverrides = {},
}: {
  cabinets: Cabinet[];
  settings: Settings;
  grain?: GrainOverrides;
  setSettings?: (s: Settings) => void;
  panels?: PanelItem[];
  setCutListOverrides?: (fn: (overrides: CutListOverrides) => CutListOverrides) => void;
  rotation?: RotationOverrides;
  skipNest?: SkipNestOverrides;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
}) {
  // cut-list manual 90° rotations are part of the input — nesting packs the
  // rotated pieces exactly as the cut list shows them
  const parts = useMemo(
    () => allPartsMerged(cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides),
    [cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides],
  );
  // nesting must re-run when ANY manufacturing input changes — not just
  // name/size/qty. Holes, grooves, material ids, grain, skip flags and banding
  // all land on the sheet (DXF clamp holes are computed from placements), so a
  // drilling or material change with identical part rectangles used to leave a
  // STALE layout on screen and in the selected-sheets DXF export.
  const partsSig = useMemo(
    () =>
      parts
        .map(
          (p) =>
            `${p.name}:${p.w}x${p.h}:${p.qty}:${p.material}:${p.matId ?? ""}:${p.thickness ?? ""}:${p.grain ? 1 : 0}:${p.noRotate ? 1 : 0}:${p.skipNest ? 1 : 0}:${p.band ? Object.values(p.band).filter(Boolean).length : 0}:${p.holes.length}:${p.grooves.length}:${(p.cutouts ?? []).map((c) => `${c.id},${c.shape},${c.x},${c.y},${c.width ?? ""},${c.height ?? ""},${c.diameter ?? ""},${c.label ?? ""}`).join(";")}`,
        )
        .join("|"),
    [parts],
  );
  const [prog, setProg] = useState<NestRunProgress>({ running: false, phase: "Idle", done: 0, total: 0, groups: [] });
  const stopRef = useRef(false);
  const workerRef = useRef<Worker | null>(null);
  const timer = useRef<number | null>(null);
  /** per-sheet (per-board) DXF selection — declared BEFORE the early return so
   *  React hook order never changes between empty and populated projects */
  const [selSheets, setSelSheets] = useState<Set<string>>(new Set());
  const [printError, setPrintError] = useState<string | null>(null);
  const [partSearch, setPartSearch] = useState("");
  const [partTarget, setPartTarget] = useState<{
    key: string;
    material: (typeof parts)[number]["material"];
    matId: string | null;
    thickness: number;
  } | null>(null);
  const [targetSheetKey, setTargetSheetKey] = useState<string | null>(null);

  /* ---- rule N — nest ONE MATERIAL at a time (faster budget, cleaner DXF) ---- */
  const groupKeyOf = (p: (typeof parts)[number]) => nestingMaterialGroupKey(p, settings);
  const matGroups = useMemo(() => {
    const m = new Map<string, { material: (typeof parts)[number]["material"]; matId: string | null; count: number }>();
    parts.forEach((p) => {
      const k = groupKeyOf(p);
      const e = m.get(k) ?? { material: p.material, matId: p.matId ?? null, count: 0 };
      e.count += p.qty;
      m.set(k, e);
    });
    return [...m.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parts]);
  const [matSel, setMatSel] = useState("all");
  const matSelEff = matSel !== "all" && !matGroups.some(([k]) => k === matSel) ? "all" : matSel;
  const nestedParts = matSelEff === "all" ? parts : parts.filter((p) => groupKeyOf(p) === matSelEff);
  const addedPanelParts = parts.filter((part) => part.cabId.startsWith("panel:"));
  const partSearchResults = partSearch.trim()
    ? parts.filter((part) => `${part.name} ${part.cabName}`.toLowerCase().includes(partSearch.trim().toLowerCase())).slice(0, 10)
    : [];
  useEffect(() => {
    if (!partTarget || prog.running) return;
    const group = prog.groups.find((candidate) =>
      candidate.material === partTarget.material &&
      candidate.matId === partTarget.matId &&
      candidate.thickness === partTarget.thickness &&
      candidate.sheets.some((sheet) => sheet.placed.some((placed) => nestingPartKey(placed.part) === partTarget.key)),
    );
    const sheet = group?.sheets.find((candidate) => candidate.placed.some((placed) => nestingPartKey(placed.part) === partTarget.key));
    if (!group || !sheet) return;
    const key = `${group.key}#${sheet.index}`;
    setTargetSheetKey(key);
    document.getElementById(`nesting-sheet-${encodeURIComponent(key)}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [partTarget, prog.groups, prog.running]);
  const groupLabel = (k: string) => {
    const [mat, mid] = k.split("@");
    if (mat === "plywood") {
      const m = plyMaterialById(settings, mid === "def" ? null : mid);
      return m ? m.name : "Plywood";
    }
    if (mat === "back") {
      // veneer back follows the cabinet plywood — show its board name
      return partMatName(settings, { material: "back", matId: mid === "def" ? null : mid });
    }
    return MATERIAL_LABEL[mat as keyof typeof MATERIAL_LABEL];
  };

  const exportDxf = (labels: boolean) => {
    let n = 0;
    const defs = dxfFileDefs(settings);
    // one-material mode → export ONLY that material's file. Plywood AND
    // veneer-back map through the shared rule-J match (the "def" group
    // belongs to the project-default file — same rule as buildDxf).
    const defsToExport =
      matSelEff === "all"
        ? defs
        : defs.filter((d) => {
            const [mat, mid] = matSelEff.split("@");
            if (d.material !== mat) return false;
            if (mat === "plywood" || mat === "back") return plyGroupMatch({ matId: mid === "def" ? null : mid }, d.matId, settings.defaultPlyId);
            return true;
          });
    defsToExport.forEach((d) => {
      const dxf = buildDxf(cabinets, settings, d.material, labels, grain, d.matId, panels, rotation, skipNest, sizeOverride);
      if (dxf.includes("LINE")) {
        downloadRaw(`${d.filename}${labels ? "" : "_nolabel"}.dxf`, dxf);
        n++;
      }
    });
    return n;
  };

  type Mode = "labels" | "nolabel" | "none";
  const finish = (mode: Mode, stopped: boolean) => {
    if (stopped) {
      setProg((p) => ({ ...p, running: false, phase: "Stopped — keeping current best" }));
      return;
    }
    if (mode !== "none") {
      const n = exportDxf(mode === "labels");
      setProg((p) => ({ ...p, phase: `${p.phase} · exported ${n} DXF file(s)${mode === "nolabel" ? " (no labels)" : ""}` }));
    }
  };

  const start = (mode: Mode = "none") => {
    stopRef.current = false;
    setProg({ running: true, phase: "Starting…", done: 0, total: 0, groups: [] });
    const run = (pp: typeof nestedParts) => runNesting(pp, settings, setProg, () => stopRef.current).then(() => finish(mode, stopRef.current));
    // preferred path: Web Worker (UI never freezes — the optimizer runs off-thread)
    try {
      const w = new NestWorker();
      workerRef.current = w;
      w.onmessage = (e: MessageEvent) => {
        const m = e.data as { type: string; p?: NestRunProgress; message?: string };
        if (m.type === "progress" && m.p) setProg(m.p);
        else if (m.type === "done") {
          w.terminate();
          workerRef.current = null;
          finish(mode, stopRef.current);
        } else if (m.type === "error") {
          w.terminate();
          workerRef.current = null;
          // fall back to the in-thread engine
          void run(nestedParts);
        }
      };
      w.onerror = () => {
        w.terminate();
        workerRef.current = null;
        void run(nestedParts);
      };
      w.postMessage({ type: "run", parts: nestedParts, settings });
      return;
    } catch {
      workerRef.current = null;
    }
    // fallback: in-thread async engine (yields between strategies)
    void run(nestedParts);
  };

  // auto-run when parts (or the selected material) change (debounced)
  useEffect(() => {
    if (nestedParts.length === 0) return;
    stopRef.current = true;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => start("none"), 450);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      const w = workerRef.current;
      if (w) {
        w.postMessage({ type: "stop" });
        window.setTimeout(() => w.terminate(), 300);
        workerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partsSig, matSelEff, settings]);

  if (cabinets.length === 0 && panels.length === 0) {
    return (
      <div className="card p-4 anim-rise">
        <Empty title="Nothing to nest" sub="Add cabinets (or raw panels), then generate optimized sheet layouts with live progress and offcut detection." icon={<PackageOpen size={26} />} />
      </div>
    );
  }

  const groups = prog.groups;
  const sheetsTotal = groups.reduce((a, g) => a + g.sheets.length, 0);
  const avgUtil = groups.length ? groups.reduce((a, g) => a + g.avgUtil, 0) / groups.length : 0;
  const unplaced = groups.reduce((a, g) => a + g.unplaced, 0);
  const strategyProgress = prog.strategyTotal
    ? (prog.strategyDone ?? 0) / prog.strategyTotal
    : 0;
  const pct = prog.running
    ? prog.total
      ? Math.min(99, Math.round(((prog.done + strategyProgress) / prog.total) * 100))
      : 8
    : groups.length > 0
      ? 100
      : 0;

  /* ---- per-sheet (per-board) DXF selection ---- */
  const sheetKey = (g: NestGroup, s: Sheet) => `${g.key}#${s.index}`;
  const allSheetKeys = groups.flatMap((g) => g.sheets.map((s) => sheetKey(g, s)));
  const selectedRefs = groups.flatMap((g) =>
    g.sheets.filter((s) => selSheets.has(sheetKey(g, s))).map((sheet) => ({ key: g.key, sheet })),
  );
  const previewRefs = groups.flatMap((g) =>
    g.sheets.map((sheet) => ({
      key: sheetKey(g, sheet),
      sheet,
      label: `${groupLabel(g.key)} · ${g.thickness}mm`,
    })),
  );
  const offcutInventory = groups.flatMap((group) => group.sheets.flatMap((sheet) =>
    sheet.offcuts.map((offcut) => ({ group, sheet, offcut })),
  ));
  const rankedOffcuts = [...offcutInventory].sort((a, b) => b.offcut.w * b.offcut.h - a.offcut.w * a.offcut.h);
  const reusableOffcutArea = offcutInventory.reduce((area, item) => area + item.offcut.w * item.offcut.h, 0);
  const largestOffcut = rankedOffcuts[0]?.offcut;
  const exportOffcutInventory = () => {
    const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const rows = [
      ["Material", "Thickness (mm)", "Source sheet", "Sheet width (mm)", "Sheet height (mm)", "Left (mm)", "Bottom (mm)", "Width (mm)", "Height (mm)", "Area (m2)"],
      ...offcutInventory.map(({ group, sheet, offcut }) => [
        groupLabel(group.key),
        group.thickness,
        sheet.index + 1,
        sheet.sheetW,
        sheet.sheetH,
        Math.round((settings.sheetMargin + offcut.x) * 10) / 10,
        Math.round((settings.sheetMargin + offcut.y) * 10) / 10,
        Math.round(offcut.w * 10) / 10,
        Math.round(offcut.h * 10) / 10,
        (offcut.w * offcut.h / 1e6).toFixed(3),
      ]),
    ];
    download("reusable_offcuts.csv", rows.map((row) => row.map(csvCell).join(",")).join("\r\n"), "text/csv");
  };
  const toggleSheet = (key: string) =>
    setSelSheets((prev) => {
      const n = new Set(prev);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  const setAllSheets = (on: boolean) => setSelSheets(new Set(on ? allSheetKeys : []));
  const exportSelected = (labels: boolean) => {
    if (!selectedRefs.length) return;
    const dxf = buildDxfFromSheets(selectedRefs, settings, labels);
    downloadRaw(`nested_selected${labels ? "" : "_nolabel"}.dxf`, dxf);
    setProg((p) => ({ ...p, phase: `Exported ${selectedRefs.length} selected sheet(s) to DXF${labels ? "" : " (no labels)"}.` }));
  };
  const openSheetsPdf = (refs: typeof previewRefs, title: string) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setPrintError("The PDF page was blocked by the browser. Allow pop-ups for this app and try again.");
      return;
    }

    const drawings = new Map(
      Array.from(document.querySelectorAll<SVGSVGElement>(".nest-sheet-card svg[data-nesting-sheet-key]"))
        .map((svg) => [svg.dataset.nestingSheetKey ?? "", svg.outerHTML] as const),
    );
    const escapeHtml = (value: string) =>
      value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
    const pages = refs.map((ref) => {
      const drawing = drawings.get(ref.key);
      if (!drawing) return null;
      const sheetW = ref.sheet.sheetW || settings.sheetW;
      const sheetH = ref.sheet.sheetH || settings.sheetH;
      return `<section class="sheet-page">
        <header><strong>${escapeHtml(ref.label)}</strong><span>Sheet ${ref.sheet.index + 1} · ${sheetW} × ${sheetH} mm · ${(ref.sheet.util * 100).toFixed(1)}% utilization · ${ref.sheet.placed.length} parts</span></header>
        <div class="drawing">${drawing}</div>
      </section>`;
    });
    if (pages.some((page) => page === null)) {
      printWindow.close();
      setPrintError("Some sheet drawings are not ready yet. Wait for nesting to finish, then try again.");
      return;
    }

    setPrintError(null);
    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
      <html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
      <style>
        @page { size: landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        html, body { margin: 0; background: #fff; color: #172033; font: 10pt "Segoe UI", Arial, sans-serif; }
        .toolbar { position: sticky; top: 0; z-index: 1; display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 18px; background: #111827; color: #fff; }
        .toolbar button { border: 0; border-radius: 6px; background: #f5b33c; padding: 8px 14px; color: #111827; font-weight: 700; cursor: pointer; }
        .sheet-page { display: flex; flex-direction: column; width: 100%; height: calc(100vh - 16mm); break-after: page; page-break-after: always; overflow: hidden; }
        .sheet-page:last-child { break-after: auto; page-break-after: auto; }
        .sheet-page header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 0 0 4mm; color: #172033; }
        .sheet-page header span { color: #526078; font-size: 9pt; }
        .drawing { display: flex; flex: 1; min-height: 0; align-items: center; justify-content: center; overflow: hidden; border: 1px solid #cbd5e1; }
        .drawing svg { display: block; width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: contain; }
        @media print {
          .toolbar { display: none; }
          .sheet-page { height: calc(100vh - 16mm); }
          .drawing { border: 0; }
          svg { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        }
      </style></head>
      <body><div class="toolbar"><span>${escapeHtml(title)} · One sheet per page. Choose “Save as PDF” in the print dialog.</span><button onclick="window.print()">Print / Save as PDF</button></div>
      ${pages.join("")}
      <script>window.addEventListener("load",()=>setTimeout(()=>window.print(),300),{once:true});</script>
      </body></html>`);
    printWindow.document.close();
  };
  return (
    <div className="card p-5 anim-rise">
      {parts.some((p) => p.sizeOverride) && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-[12px] text-amber-200">
          <TriangleAlert size={15} className="mt-0.5 shrink-0 text-amber-400" />
          <span>
            <b>Nest-only size overrides active.</b> Some parts are cut at edited sizes that <b>don't match the 3D model</b> — nesting and DXF
            use the overridden Length/Width, while the 3D cabinet and drilling stay on the real geometry. Verify before cutting.
          </span>
        </div>
      )}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="card-h"><Package size={17} className="text-amber-400" /> Nesting Optimization — Sheet Layouts</h2>
          <p className="hint mt-1">
            Shelf packing · MaxRects (BAF/BSSF/BLSF/WSSF) with randomized fill search · guillotine saw patterns with offcut merging · every layout overlap-verified · clearance {settings.partClearance}mm · margin{" "}
            {settings.sheetMargin}mm · budget {settings.timeBudget}s/material · from "{settings.nestFrom}" · direction {settings.nestDirection}
            {settings.grainLock ? " · grain locked (no rotation)" : ""}
            {parts.some((p) => p.note.includes("manual 90°")) ? " · cut-list 90° rotations applied" : ""}
          </p>
          <p className="hint mt-1">
            Machine origin {settings.cncSimulation.origin}: reserve {NEST_ORIGIN_EDGE_CLEARANCE}mm on one X0- or Y0-side edge for clamp holes; the other three edges need only {NEST_OTHER_EDGE_CLEARANCE}mm or the configured sheet margin.{" "}
            Parts are packed from the selected machine-origin clearances (not centered) to keep reusable offcuts together; DXF clamp holes are then placed in free areas. CNC and DXF use these same part positions.
          </p>
        </div>
        <div className="flex gap-2">
          {prog.running ? (
            <Btn size="sm" variant="danger" onClick={() => {
              stopRef.current = true;
              const w = workerRef.current;
              if (w) {
                w.postMessage({ type: "stop" });
                // give the worker a moment to flush its best result, then stop it
                window.setTimeout(() => {
                  if (workerRef.current === w) {
                    w.terminate();
                    workerRef.current = null;
                    setProg((p) => ({ ...p, running: false, phase: "Stopped — keeping current best" }));
                  }
                }, 400);
              }
            }}>
              <CircleStop size={14} /> Stop (keep best)
            </Btn>
          ) : (
            <>
              <Btn size="sm" variant="ok" onClick={() => start("labels")} title="Optimize sheets and save DXF output">
                <Play size={14} /> Generate nesting + DXF
              </Btn>
              <Btn size="sm" variant="ok" onClick={() => start("nolabel")} title="Optimize and export DXF without part text — fastest for CNC">
                <Play size={14} /> Generate nesting (no label) + DXF
              </Btn>
              <Btn size="sm" onClick={() => start("none")}>Optimize only</Btn>
            </>
          )}
          <Btn size="sm" onClick={() => download("nesting.csv", nestingCsv(cabinets, settings, panels, grain, rotation, skipNest, sizeOverride, cutListOverrides), "text/csv")}>
            <FileSpreadsheet size={14} /> Nesting CSV
          </Btn>
        </div>
      </div>

      {setCutListOverrides && (
        <section className="mt-3 max-w-2xl rounded-xl border border-amber-400/25 bg-amber-400/[0.04] p-3" aria-label="Existing nesting part quantities">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-ink-100">Existing added panels</span>
            <span className="text-[10px] text-ink-400">Adjust quantities without adding new panels</span>
          </div>
          {addedPanelParts.length > 0 ? (
            <div className="max-h-52 space-y-1.5 overflow-y-auto">
              {addedPanelParts.map((part) => {
                const quantity = Math.max(1, Math.round(part.qty));
                const id = partToggleId(part);
                return (
                  <div key={id} className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5 py-2">
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-medium text-ink-100">{part.name}</div>
                      <div className="text-[10px] text-ink-400">
                        {part.cabName} · {part.w} × {part.h} mm · {partMatName(settings, { material: part.material, matId: part.matId ?? null })} · {part.thickness} mm
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5" aria-label={`${part.name} quantity`}>
                      <button
                        type="button"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 text-ink-200 hover:bg-white/[0.08] disabled:opacity-40"
                        aria-label={`Decrease ${part.name} quantity`}
                        title="Decrease quantity"
                        disabled={quantity <= 1}
                        onClick={() => setCutListOverrides((current) => ({ ...current, [id]: { ...current[id], qty: quantity - 1 } }))}
                      >
                        <Minus size={12} />
                      </button>
                      <span className="w-7 text-center text-[12px] font-semibold tabular-nums text-ink-100" aria-live="polite">{quantity}</span>
                      <button
                        type="button"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 text-ink-200 hover:bg-white/[0.08]"
                        aria-label={`Increase ${part.name} quantity`}
                        title="Increase quantity"
                        onClick={() => setCutListOverrides((current) => ({ ...current, [id]: { ...current[id], qty: quantity + 1 } }))}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[10.5px] text-ink-400">No panels have been added to this project yet.</p>
          )}
        </section>
      )}

      {/* rule N — nest one material at a time */}
      {matGroups.length > 1 && (
        <div className="mt-3 flex items-center gap-2 flex-wrap">
          <span className="text-[11.5px] text-ink-400">Nest material:</span>
          <select
            className="inp !w-[240px] !py-1.5 text-[12px]"
            value={matSelEff}
            onChange={(e) => setMatSel(e.target.value)}
            title="Nest and export ONE material at a time — the optimizer spends its full time budget on a single board size, and DXF export covers only that material"
          >
            <option value="all">All materials ({parts.reduce((a, p) => a + p.qty, 0)} parts)</option>
            {matGroups.map(([k, e]) => (
              <option key={k} value={k}>
                {groupLabel(k)} {e.count} parts
              </option>
            ))}
          </select>
          {matSelEff !== "all" && (
            <Chip tone="cyan">
              nesting {nestedParts.reduce((a, p) => a + p.qty, 0)} parts · {groupLabel(matSelEff)}
            </Chip>
          )}
        </div>
      )}
      <div className="mt-3 max-w-2xl">
        <label className="flex items-center gap-2 text-[11px] text-ink-300">
          <Search size={14} className="shrink-0 text-cyan-300" />
          <span className="sr-only">Find a cabinet part on a nesting sheet</span>
          <input
            className="inp !py-1.5 text-[11px]"
            value={partSearch}
            onChange={(event) => {
              setPartSearch(event.target.value);
              setPartTarget(null);
              setTargetSheetKey(null);
            }}
            placeholder="Find part or cabinet across all cabinets"
            aria-label="Find a part or cabinet across all nesting sheets"
          />
        </label>
        {partSearch.trim() && (
          <div className="mt-1 max-h-52 overflow-auto rounded-lg border border-white/[0.08] bg-[#090e16] p-1" role="listbox" aria-label="Matching parts">
            {partSearchResults.length ? partSearchResults.map((part) => {
              const key = nestingPartKey(part);
              return (
                <button
                  type="button"
                  key={key}
                  role="option"
                  aria-selected={partTarget?.key === key}
                  className="block w-full rounded px-2 py-1.5 text-left text-[10px] text-ink-200 hover:bg-cyan-400/[0.08]"
                  onClick={() => {
                    setPartTarget({
                      key,
                      material: part.material,
                      matId: part.matId ?? null,
                      thickness: part.thickness,
                    });
                    setMatSel(groupKeyOf(part));
                    setTargetSheetKey(null);
                  }}
                >
                  <span className="font-semibold">{part.name}</span>
                  <span className="text-ink-400"> · {part.cabName} · {partMatName(settings, { material: part.material, matId: part.matId ?? null })} {part.thickness}mm · {part.w}×{part.h} mm</span>
                </button>
              );
            }) : <p className="px-2 py-1.5 text-[10px] text-ink-400">No matching parts.</p>}
          </div>
        )}
        {partTarget && targetSheetKey && (
          <p className="mt-1 text-[10px] text-cyan-200" role="status">
            Located in {partMatName(settings, { material: partTarget.material, matId: partTarget.matId })} {partTarget.thickness}mm · Sheet {Number(targetSheetKey.split("#")[1]) + 1}
          </p>
        )}
      </div>

      {/* quick-access toe kick toggle */}
      {setSettings && (
        <label
          className={`mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[12.5px] transition-colors ${
            settings.kickInNesting !== false
              ? "border-amber-400/35 bg-amber-400/[0.08] text-amber-100"
              : "border-white/[0.07] bg-ink-900/60 text-ink-300"
          }`}
        >
          <input
            type="checkbox"
            className="chk"
            checked={settings.kickInNesting !== false}
            onChange={(e) => setSettings({ ...settings, kickInNesting: e.target.checked })}
          />
          Include Toe Kick Parts
          <span className="text-[10.5px] text-ink-400">(toe kick front + sides in the nesting output)</span>
        </label>
      )}

      {/* quick-access clamping-hole toggle */}
      {setSettings && (
        <label
          className={`ml-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[12.5px] transition-colors ${
            settings.clampHoles !== false
              ? "border-cyan-400/35 bg-cyan-400/[0.08] text-cyan-100"
              : "border-white/[0.07] bg-ink-900/60 text-ink-300"
          }`}
        >
          <input
            type="checkbox"
            className="chk"
            checked={settings.clampHoles !== false}
            onChange={(e) => setSettings({ ...settings, clampHoles: e.target.checked })}
          />
          Clamping Holes
          <span className="text-[10.5px] text-ink-400">(10mm vacuum clamps in sheet free areas on DXF)</span>
        </label>
      )}

      {/* quick-access edge-arrow (banding markers) toggle */}
      {setSettings && (
        <label
          className={`ml-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[12.5px] transition-colors ${
            settings.bandMarkers !== false
              ? "border-emerald-400/35 bg-emerald-400/[0.08] text-emerald-100"
              : "border-white/[0.07] bg-ink-900/60 text-ink-300"
          }`}
          title="Edge-banding arrows: 3 small triangle arrowheads per banded edge on the BANDING layer — uncheck to export DXF without them"
        >
          <input
            type="checkbox"
            className="chk"
            checked={settings.bandMarkers !== false}
            onChange={(e) => setSettings({ ...settings, bandMarkers: e.target.checked })}
          />
          Edge Arrows
          <span className="text-[10.5px] text-ink-400">(edge-banding triangle arrows on the DXF BANDING layer)</span>
        </label>
      )}

      {/* progress */}
      <div className="mt-4">
        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-700">
            <div
              className={`h-full rounded-full transition-all duration-300 ${prog.running ? "bg-gradient-to-r from-amber-400 to-amber-500" : "bg-emerald-500"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="font-mono text-[11px] text-ink-300 w-10 text-right">{pct}%</span>
        </div>
        <div className="mt-1.5 text-[12px] text-ink-300 flex items-center gap-2">
          {prog.running && <span className="h-2 w-2 rounded-full bg-amber-400 pulse-dot" />}
          {prog.phase}
        </div>
      </div>

      <div className="flex gap-2.5 mt-4 flex-wrap">
        <Stat label="Sheets" value={String(sheetsTotal)} tone="#f5b33c" />
        <Stat label="Material groups" value={String(groups.length)} />
        <Stat label="Avg utilization" value={`${(avgUtil * 100).toFixed(1)}%`} tone="#6ee7b7" />
        <Stat
          label="Waste"
          value={(
            (sheetsTotal * settings.sheetW * settings.sheetH - groups.reduce((a, g) => a + g.totalArea, 0)) / 1e6
          ).toFixed(2)}
          unit="m²"
          tone="#fb7185"
        />
        {unplaced > 0 && <Stat label="Unplaced parts" value={String(unplaced)} tone="#fb7185" />}
      </div>

      {/* per-board DXF selection */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Btn size="sm" variant="ok" disabled={selectedRefs.length === 0} onClick={() => exportSelected(true)}>
          <Package size={13} /> Export selected sheet{selectedRefs.length === 1 ? "" : "s"} ({selectedRefs.length}) DXF
        </Btn>
        <Btn size="sm" disabled={selectedRefs.length === 0} onClick={() => exportSelected(false)}>
          No labels
        </Btn>
        <Btn size="sm" onClick={() => setAllSheets(true)}>Select all</Btn>
        <Btn size="sm" onClick={() => setAllSheets(false)}>Clear</Btn>
        <span className="mx-1 hidden h-6 border-l border-white/10 sm:inline-block" />
        <Btn size="sm" onClick={() => openSheetsPdf(previewRefs, "Nesting sheets")} disabled={previewRefs.length === 0} title="Open every sheet in a separate print-ready page">
          <Printer size={14} /> All sheets · PDF
        </Btn>
        <Btn size="sm" onClick={() => openSheetsPdf(previewRefs.filter((ref) => selSheets.has(ref.key)), "Selected nesting sheets")} disabled={selectedRefs.length === 0} title="Open only selected sheets in a separate print-ready page">
          <Printer size={14} /> Selected · PDF ({selectedRefs.length})
        </Btn>
        <Btn size="sm" variant="ok" onClick={exportOffcutInventory} disabled={offcutInventory.length === 0} title="Download a stock list of all full-sized, non-overlapping rectangular remnants">
          <FileSpreadsheet size={13} /> Reusable offcuts · CSV ({offcutInventory.length})
        </Btn>
        <span className="text-[11px] text-ink-400">
          PDF opens in a new tab; choose “Save as PDF” to download. Each sheet gets its own page. Offcut CSV is a keep-for-later inventory.
        </span>
      </div>
      {offcutInventory.length > 0 && (
        <section className="mt-4 overflow-hidden rounded-xl border border-emerald-400/20 bg-emerald-400/[0.035]" aria-label="Reusable offcut inventory">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-emerald-100">Reusable offcuts · current nesting</h3>
              <p className="mt-0.5 text-[11px] text-ink-400">Ranked largest first. Dimensions are the cuttable rectangle; confirm grain and edge condition before reusing.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Stat label="Remnants" value={String(offcutInventory.length)} tone="#6ee7b7" />
              <Stat label="Total area" value={(reusableOffcutArea / 1e6).toFixed(2)} unit="m²" tone="#6ee7b7" />
              {largestOffcut && (
                <Stat label="Largest" value={`${Math.round(largestOffcut.w)}×${Math.round(largestOffcut.h)}`} unit="mm" tone="#6ee7b7" />
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl w-full min-w-[700px]">
              <thead className="bg-ink-900/70">
                <tr>
                  <th>Material</th>
                  <th>Source sheet</th>
                  <th className="!text-right">Remnant size</th>
                  <th className="!text-right">Area</th>
                  <th className="!text-right">Origin position</th>
                </tr>
              </thead>
              <tbody className="bg-ink-850/40">
                {rankedOffcuts.map(({ group, sheet, offcut }, index) => (
                  <tr key={`${group.key}#${sheet.index}#${index}`}>
                    <td>{groupLabel(group.key)} <span className="text-ink-400">{group.thickness}mm</span></td>
                    <td className="text-ink-300">Sheet {sheet.index + 1}</td>
                    <td className="!text-right font-mono">{offcut.w.toFixed(1)}×{offcut.h.toFixed(1)} mm</td>
                    <td className="!text-right font-mono">{(offcut.w * offcut.h / 1e6).toFixed(3)} m²</td>
                    <td className="!text-right font-mono text-ink-300">{(settings.sheetMargin + offcut.x).toFixed(1)}, {(settings.sheetMargin + offcut.y).toFixed(1)} mm</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {printError && (
        <p role="alert" className="mt-2 text-[12px] text-red-300">{printError}</p>
      )}

      {/* dedicated Unplaced Parts panel */}
      {unplaced > 0 && (
        <div className="mt-5 rounded-xl border border-red-400/30 bg-red-400/[0.06] p-4">
          <div className="flex items-center gap-2 mb-2.5">
            <TriangleAlert size={16} className="text-red-300" />
            <span className="font-display text-sm font-semibold text-red-200">Unplaced parts — {unplaced}</span>
            <Chip tone="red">not nested on any sheet</Chip>
          </div>
          <div className="overflow-x-auto rounded-lg border border-white/[0.07]">
            <table className="tbl w-full min-w-[620px]">
              <thead className="bg-ink-900/80">
                <tr>
                  <th>Cabinet</th><th>Part</th><th>Material</th>
                  <th className="!text-right">Size</th><th>Why it could not be placed</th>
                </tr>
              </thead>
              <tbody className="bg-ink-850/60">
                {groups.flatMap((g) => g.unplacedParts.map((u) => ({ ...u, matId: g.matId }))).map((u, i) => (
                  <tr key={i}>
                    <td className="text-ink-300">{u.cabName}</td>
                    <td>{u.name}</td>
                    <td className="text-ink-300">{u.material === "back" ? partMatName(settings, { material: "back", matId: u.matId }) : MATERIAL_LABEL[u.material]} {u.thickness}</td>
                    <td className="!text-right font-mono">{u.w}×{u.h}</td>
                    <td className="text-[12px] text-red-200/90">{u.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {groups.map((g) => (
        <GroupView
          key={g.key}
          g={g}
          S={settings}
          selected={selSheets}
          onToggle={toggleSheet}
          sheetKey={(s) => sheetKey(g, s)}
          targetSheetKey={targetSheetKey}
          targetPartKey={partTarget?.key ?? null}
        />
      ))}
    </div>
  );
}

function GroupView({
  g,
  S,
  selected,
  onToggle,
  sheetKey,
  targetSheetKey,
  targetPartKey,
}: {
  g: NestGroup;
  S: Settings;
  selected: Set<string>;
  onToggle: (k: string) => void;
  sheetKey: (s: Sheet) => string;
  targetSheetKey: string | null;
  targetPartKey: string | null;
}) {
  return (
    <div className="mt-7">
      <div className="flex items-center gap-2 mb-2.5 flex-wrap">
        {g.material === "plywood" && <span className="inline-block h-3 w-3 rounded-full" style={{ background: plyMaterialById(S, g.matId).color }} />}
        {g.material === "back" && <span className="inline-block h-3 w-3 rounded-full opacity-70" style={{ background: plyMaterialById(S, g.matId).color }} />}
        <span className="font-display text-sm font-semibold">
          {g.material === "plywood"
            ? plyMaterialById(S, g.matId).name
            : g.material === "back"
              ? partMatName(S, { material: "back", matId: g.matId })
              : MATERIAL_LABEL[g.material]}{" "}
          — {g.thickness}mm
        </span>
        <Chip tone="amber">{g.sheets.length} sheet{g.sheets.length > 1 ? "s" : ""}</Chip>
        <Chip>{g.partCount} parts</Chip>
        <Chip tone="green">{(g.totalArea / 1e6).toFixed(2)} m² net</Chip>
        <Chip tone="cyan">{g.strategy}</Chip>
        {g.unplaced > 0 && <Chip tone="red">{g.unplaced} unplaced</Chip>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {g.sheets.map((s) => {
          const k = sheetKey(s);
          return (
            <SheetView
              key={s.index}
              sheet={s}
              S={S}
              selected={selected.has(k)}
              onToggle={() => onToggle(k)}
              sheetKey={k}
              highlighted={targetSheetKey === k}
              targetPartKey={targetSheetKey === k ? targetPartKey : null}
            />
          );
        })}
      </div>
    </div>
  );
}

/** mirror placements for the "nest from" setting (display coordinates: y grows downward like SVG) */
function mirrorForDisplay(pp: PlacedPart, useW: number, useH: number, from: Settings["nestFrom"]): PlacedPart {
  let { x, y } = pp;
  if (from.includes("right")) x = useW - x - pp.w;
  if (from.includes("bottom")) y = useH - y - pp.h;
  return { ...pp, x, y };
}

const SheetView = memo(function SheetView({
  sheet,
  S,
  selected,
  onToggle,
  sheetKey,
  highlighted,
  targetPartKey,
}: {
  sheet: Sheet;
  S: Settings;
  selected: boolean;
  onToggle: () => void;
  sheetKey?: string;
  highlighted: boolean;
  targetPartKey: string | null;
}) {
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const sheetSvgRef = useRef<SVGSVGElement>(null);
  const zoomedSheetRef = useRef<HTMLDivElement>(null);
  const m = 26;
  // per-sheet size (plywood 2440×1220 · MDF possibly 3050×1220)
  const SW = sheet.sheetW || S.sheetW;
  const SH = sheet.sheetH || S.sheetH;
  const useW = SW - 2 * S.sheetMargin;
  const useH = SH - 2 * S.sheetMargin;
  const vw = SW + m * 2;
  const vh = SH + m * 2 + 30;
  const gridX: number[] = [];
  for (let x = 200; x < SW; x += 200) gridX.push(x);
  const gridY: number[] = [];
  for (let y = 200; y < SH; y += 200) gridY.push(y);

  const placed = sheet.placed.map((p) => mirrorForDisplay(p, useW, useH, S.nestFrom));
  const offcuts = sheet.offcuts.map((o) => {
    let { x, y } = o;
    if (S.nestFrom.includes("right")) x = useW - x - o.w;
    if (S.nestFrom.includes("bottom")) y = useH - y - o.h;
    return { ...o, x, y };
  });

  useEffect(() => {
    if (!zoomOpen || !sheetSvgRef.current || !zoomedSheetRef.current) return;
    const zoomedSvg = sheetSvgRef.current.cloneNode(true) as SVGSVGElement;
    zoomedSvg.style.width = `${zoom * 100}%`;
    zoomedSvg.style.height = "auto";
    zoomedSheetRef.current.replaceChildren(zoomedSvg);
  }, [zoomOpen, zoom]);

  useEffect(() => {
    if (!zoomOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setZoomOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [zoomOpen]);

  return (
    <>
      <div
        id={sheetKey ? `nesting-sheet-${encodeURIComponent(sheetKey)}` : undefined}
        className={`nest-sheet-card relative cursor-pointer rounded-xl border p-2 transition-colors ${
          highlighted ? "border-cyan-300 bg-cyan-400/[0.06] ring-2 ring-cyan-400/60" : selected ? "border-amber-400/70 bg-amber-400/[0.04]" : "border-white/[0.07] bg-[#0a0f18] hover:border-white/[0.16]"
        }`}
        onClick={onToggle}
        title={selected ? "Selected — click to unmark" : "Click to select this board for DXF export"}
      >
        <div
          className={`absolute left-3 top-3 z-10 flex h-5 w-5 items-center justify-center rounded border text-[11px] font-bold ${
            selected ? "border-amber-400 bg-amber-400 text-ink-950" : "border-white/30 bg-black/60 text-transparent"
          }`}
        >
          ✓
        </div>
        <button type="button" onClick={(event) => { event.stopPropagation(); setZoomOpen(true); }}
          className="absolute right-3 top-3 z-10 flex h-7 w-7 items-center justify-center rounded border border-white/20 bg-black/75 text-ink-200 hover:border-amber-400 hover:text-amber-200"
          aria-label={`Magnify sheet ${sheet.index + 1}`} title="Magnify sheet">
          <Maximize2 size={14} />
        </button>
        <svg
          ref={sheetSvgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          width={vw}
          height={vh}
          className="block h-auto w-full"
          fontFamily="JetBrains Mono, monospace"
          data-nesting-sheet-key={sheetKey}
        >
        <rect x="0" y="0" width={vw} height={vh} fill="#0a0f18" />
        {gridX.map((x) => (
          <g key={x}>
            <line x1={m + x} y1={m} x2={m + x} y2={m + SH} stroke="#152238" strokeWidth="1" />
            <text x={m + x} y={m - 6} fill="#33465f" fontSize="9" textAnchor="middle">{x}</text>
          </g>
        ))}
        {gridY.map((y) => (
          <g key={y}>
            <line x1={m} y1={m + y} x2={m + SW} y2={m + y} stroke="#152238" strokeWidth="1" />
            <text x={m - 5} y={m + y + 3} fill="#33465f" fontSize="9" textAnchor="end">{y}</text>
          </g>
        ))}
        {/* sheet board outline only */}
        <rect x={m} y={m} width={SW} height={SH} fill="none" stroke="#3d5878" strokeWidth="1.6" />
        {/* offcuts */}
        {offcuts.map((o, i) => (
          <rect key={i} x={m + S.sheetMargin + o.x} y={m + S.sheetMargin + o.y} width={o.w} height={o.h} fill="rgba(52,211,153,0.06)" stroke="#34d399" strokeDasharray="7 5" strokeWidth="1.2" />
        ))}
        {/* parts */}
        {placed.map((pp, i) => {
          const cx = m + S.sheetMargin + pp.x;
          const cy = m + S.sheetMargin + pp.y;
          const pts = pp.part.shape === "poly" ? placedOutline(pp) : null;
          const label = pp.part.name.replace(/ \(row.*\)/, "");
          const isTargetPart = targetPartKey !== null && nestingPartKey(pp.part) === targetPartKey;
          const grainAxis = grainAxisOnSheet(pp.part, pp.rotated);
          const axisSize = grainAxis === "X" ? pp.w : pp.h;
          const arrowLength = Math.min(axisSize * 0.62, 180);
          const arrowHead = Math.min(7, arrowLength * 0.22);
          const grainX1 = grainAxis === "X" ? cx + (pp.w - arrowLength) / 2 : cx + pp.w / 2;
          const grainX2 = grainAxis === "X" ? cx + (pp.w + arrowLength) / 2 : cx + pp.w / 2;
          const grainY1 = grainAxis === "Y" ? cy + (pp.h - arrowLength) / 2 : cy + pp.h / 2;
          const grainY2 = grainAxis === "Y" ? cy + (pp.h + arrowLength) / 2 : cy + pp.h / 2;
          return (
            <g key={i}>
              {pts ? (
                <polygon points={pts.map(([px, py]) => `${cx + px},${cy + py}`).join(" ")} fill={isTargetPart ? "rgba(34,211,238,0.28)" : `${partColor(pp.part)}26`} stroke={isTargetPart ? "#22d3ee" : partColor(pp.part)} strokeWidth={isTargetPart ? "4" : "1.3"} />
              ) : (
                <rect x={cx} y={cy} width={pp.w} height={pp.h} fill={isTargetPart ? "rgba(34,211,238,0.28)" : `${partColor(pp.part)}26`} stroke={isTargetPart ? "#22d3ee" : partColor(pp.part)} strokeWidth={isTargetPart ? "4" : "1.3"} />
              )}
              {pp.part.holes.map((h, hi) => {
                const [hx, hy] = placedFeaturePoint(pp, h.x, h.y);
                return (
                  <circle key={hi} cx={cx + hx} cy={cy + hy} r={Math.max(3.2, h.dia / 2)} fill="rgba(245,179,60,0.12)" stroke="#f5b33c" strokeWidth="1.8" opacity="0.95">
                    <title>{`${h.kind} hole · Ø${h.dia} mm`}</title>
                  </circle>
                );
              })}
              {pp.part.grooves.map((groove, gi) => {
                const [x1, y1] = placedFeaturePoint(pp, groove.x1, groove.y1);
                const [x2, y2] = placedFeaturePoint(pp, groove.x2, groove.y2);
                const isSlot = groove.kind === "slot";
                const color = isSlot ? "#e879f9" : "#38bdf8";
                return (
                  <line
                    key={`groove-${gi}`}
                    x1={cx + x1}
                    y1={cy + y1}
                    x2={cx + x2}
                    y2={cy + y2}
                    stroke={color}
                    strokeWidth={Math.max(5, groove.width)}
                    strokeLinecap="round"
                    opacity="0.9"
                  >
                    <title>{`${isSlot ? "Linear slot" : "Drawer groove"} · ${groove.width} mm wide`}</title>
                  </line>
                );
              })}
              {(pp.part.cutouts ?? []).map((cutout) => {
                if (cutout.shape === "circle") {
                  const [x, y] = placedFeaturePoint(pp, cutout.x, cutout.y);
                  return <circle key={cutout.id} cx={cx + x} cy={cy + y} r={(cutout.diameter ?? 0) / 2} fill="rgba(251,146,60,0.12)" stroke="#fb923c" strokeWidth="2"><title>{cutout.label || "Panel cutout"}</title></circle>;
                }
                const width = cutout.width ?? 0;
                const height = cutout.height ?? 0;
                const points = [
                  placedFeaturePoint(pp, cutout.x, cutout.y),
                  placedFeaturePoint(pp, cutout.x + width, cutout.y),
                  placedFeaturePoint(pp, cutout.x + width, cutout.y + height),
                  placedFeaturePoint(pp, cutout.x, cutout.y + height),
                ];
                return <polygon key={cutout.id} points={points.map(([x, y]) => `${cx + x},${cy + y}`).join(" ")} fill="rgba(251,146,60,0.12)" stroke="#fb923c" strokeWidth="2"><title>{cutout.label || "Panel cutout"}</title></polygon>;
              })}
              {grainAxis !== "none" && arrowLength >= 14 && (
                <g aria-label={`Grain axis ${grainAxis} along part length`} pointerEvents="none" opacity="0.95">
                  <line x1={grainX1} y1={grainY1} x2={grainX2} y2={grainY2} stroke="#a3e635" strokeWidth="2.4" />
                  {grainAxis === "X" ? (
                    <>
                      <path d={`M ${grainX1 + arrowHead} ${grainY1 - arrowHead / 2} L ${grainX1} ${grainY1} L ${grainX1 + arrowHead} ${grainY1 + arrowHead / 2}`} fill="none" stroke="#a3e635" strokeWidth="2.4" />
                      <path d={`M ${grainX2 - arrowHead} ${grainY2 - arrowHead / 2} L ${grainX2} ${grainY2} L ${grainX2 - arrowHead} ${grainY2 + arrowHead / 2}`} fill="none" stroke="#a3e635" strokeWidth="2.4" />
                    </>
                  ) : (
                    <>
                      <path d={`M ${grainX1 - arrowHead / 2} ${grainY1 + arrowHead} L ${grainX1} ${grainY1} L ${grainX1 + arrowHead / 2} ${grainY1 + arrowHead}`} fill="none" stroke="#a3e635" strokeWidth="2.4" />
                      <path d={`M ${grainX2 - arrowHead / 2} ${grainY2 - arrowHead} L ${grainX2} ${grainY2} L ${grainX2 + arrowHead / 2} ${grainY2 - arrowHead}`} fill="none" stroke="#a3e635" strokeWidth="2.4" />
                    </>
                  )}
                </g>
              )}
              <text x={cx + pp.w / 2} y={cy + pp.h / 2 - 5} fill="#dbe2ec" fontSize={Math.min(24, Math.max(11, pp.w / 16))} textAnchor="middle" style={{ userSelect: "none" }}>
                {label}
              </text>
              <text x={cx + pp.w / 2} y={cy + pp.h / 2 + Math.min(20, Math.max(12, pp.w / 18))} fill="#7d8ea6" fontSize={Math.min(20, Math.max(10, pp.w / 20))} textAnchor="middle" style={{ userSelect: "none" }}>
                {pp.part.w}×{pp.part.h}{pp.rotated ? " ↻" : ""} · {pp.part.cabName}
              </text>
            </g>
          );
        })}
        <text x={m} y={vh - 10} fill="#f5b33c" fontSize="13" fontWeight="700">
          Sheet {sheet.index + 1} · util {(sheet.util * 100).toFixed(1)}% · {sheet.placed.length} parts
          {sheet.offcuts.length > 0 ? ` · ${sheet.offcuts.length} offcut${sheet.offcuts.length > 1 ? "s" : ""}` : ""}
        </text>
        {sheet.placed.some((pp) => pp.part.grain) && (
          <text x={m + SW} y={vh - 10} fill="#a3e635" fontSize="11" textAnchor="end">
            Green arrows = grain axis along part length
          </text>
        )}
        </svg>
      </div>
      {zoomOpen && createPortal(
        <div className="fixed inset-0 z-[100] flex flex-col bg-[#070b12]/95 p-3 backdrop-blur-sm sm:p-5" role="dialog" aria-modal="true" aria-label={`Magnified sheet ${sheet.index + 1}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0a0f18] p-2.5">
            <div className="text-sm font-semibold text-ink-100">Sheet {sheet.index + 1} · {SW} × {SH} mm</div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setZoom((value) => Math.max(1, value - 0.25))} disabled={zoom <= 1}
                className="rounded border border-white/15 p-2 text-ink-200 disabled:opacity-40" aria-label="Zoom out">
                <ZoomOut size={16} />
              </button>
              <span className="min-w-12 text-center text-xs text-ink-300">{Math.round(zoom * 100)}%</span>
              <button type="button" onClick={() => setZoom((value) => Math.min(4, value + 0.25))} disabled={zoom >= 4}
                className="rounded border border-white/15 p-2 text-ink-200 disabled:opacity-40" aria-label="Zoom in">
                <ZoomIn size={16} />
              </button>
              <button type="button" onClick={() => setZoom(1)} className="rounded border border-white/15 px-2 py-2 text-xs text-ink-300">Fit</button>
              <button type="button" onClick={() => setZoomOpen(false)} className="rounded border border-white/15 p-2 text-ink-200 hover:text-white" aria-label="Close magnified sheet">
                <X size={16} />
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-white/10 bg-[#0a0f18] p-2">
            <div ref={zoomedSheetRef} className="min-h-full min-w-full" />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
});
