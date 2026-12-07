import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp,
  ClipboardPaste,
  Columns3,
  DoorClosed,
  DoorOpen,
  Layers,
  Library,
  PencilRuler,
  Plus,
  Rows3,
  SquareMousePointer,
  Trash2,
  ChevronDown,
  ChevronUp,
  Copy,
  RefreshCw,
  Check,
} from "lucide-react";
import type { Cabinet, ColumnSpec, CoverPanel, DrawerSpec, DoorSpec, RowSpec, Settings } from "../types";
import { AVAILABLE_DRAWER_DEPTHS, duplicateCabinet, HINGE_BRANDS, mkColumn, mkDoor, mkDrawer, nextCopyName, plyMaterialById, plyMaterialsOf, recommendedShelves, resolveDrawerProfile, selectableDrawerProfiles, shelfGap, slideDepthForCabinet, TYPE_META, uid, type LibraryItem } from "../lib/defaults";
import { boxHeight, carcassDepth, columnFaceWidth, columnHasDrawers, columnLayout, coverPanelDims, coverSpanWidth, doorDims, drawerBank, drawerSettingsFor, effectiveHingeCount, generateCabinetParts, isCorner, isNotched, kickH, railShelfYs, stackOn, stackedHeights, validateCabinet } from "../lib/model";
import { assignDrawerProfile } from "../lib/drawerHardware";
import { appendStackedBox, manualShelfPositions, remainingSectionHeight, removeStackedBox, resizeRowsToTarget, splitColumnIntoRows, splitRowsAcrossBoxes } from "../lib/editCabinet";
/* English-only labels */
const L: Record<string, string> = {
  noCabinets: "No cabinets yet",
  edit: "Edit Cabinet",
  cabinetName: "Cabinet name",
  width: "Width",
  height: "Height",
  depth: "Depth",
  qty: "Qty",
  toeKick: "Toe kick",
  fronts: "MDF fronts",
  back: "Back panel",
  carcassDepth: "Carcass depth",
  rows: "Sections / Rows",
  addRow: "Add section",
  addColumn: "Add column",
  subSection: "Sub-sections",
  addSub: "Add sub-section",
  subHint: "Sub-sections support drawers, shelves and fixed panels — the door belongs to the parent section.",
  shelves: "Shelves",
  drawers: "Drawers",
  drawer: "Drawer",
  hidden: "Hidden",
  door: "Door",
  open: "No door",
  fixed: "Fixed panel",
  auto: "Auto",
  even: "Even",
  gap: "gap",
  sum: "Σ",
  kitchenMode: "Kitchen Mode",
  openDoors: "Open doors",
  closeDoors: "Close doors",
  openDrawers: "Open drawers",
  closeDrawers: "Close drawers",
  dimensions: "Dimensions",
};
const t = (_l: string, k: string) => L[k] ?? k;
import { Btn, Chip, Field, Num } from "../components/ui";
import { ThreeCanvas } from "../components/ThreeCanvas";
import { LayerToggles } from "../components/LayerToggles";
import type { CabinetViewer } from "../three/scene";

const isLastDrawerSelected = (drawers: DrawerSpec[], index: number) =>
  drawers.some((drawer) => drawer.isLastDrawer !== undefined)
    ? drawers[index]?.isLastDrawer === true
    : index === drawers.length - 1;
const selectLastDrawer = (drawers: DrawerSpec[], id: string, selected: boolean) =>
  drawers.map((drawer) => ({ ...drawer, isLastDrawer: selected && drawer.id === id }));

const FRONTS = [
  { v: "open", l: "No door" },
  { v: "mdf-left", l: "MDF Left" },
  { v: "mdf-right", l: "MDF Right" },
  { v: "mdf-double", l: "MDF Double" },
  { v: "glass-left", l: "Glass Left" },
  { v: "glass-right", l: "Glass Right" },
  { v: "glass-double", l: "Glass Double" },
  { v: "sliding", l: "Sliding" },
  { v: "drawers", l: "Drawers" },
  { v: "fixed", l: "Fixed panel" },
];

/** door choices available as a cover over hidden drawers */
const HIDDEN_DOORS = [
  { v: "open", l: "No door" },
  { v: "mdf-left", l: "MDF Left" },
  { v: "mdf-right", l: "MDF Right" },
  { v: "mdf-double", l: "MDF Double" },
  { v: "glass-left", l: "Glass Left" },
  { v: "glass-right", l: "Glass Right" },
  { v: "glass-double", l: "Glass Double" },
  { v: "sliding", l: "Sliding" },
];

/** map a column back to the picker value — single doors split by swing side (rule C) */
const frontOf = (c: ColumnSpec) =>
  c.fixed
    ? "fixed"
    : c.drawers.length > 0
      ? "drawers"
      : c.door
        ? c.door.type === "sliding"
          ? "sliding"
          : `${c.door.material}-${c.door.type === "double" ? "double" : c.door.swing === "right" ? "right" : "left"}`
        : "open";

/** build a door spec from a picker value (left/right = single + swing) */
const doorFromFront = (v: string, S: Settings): DoorSpec => {
  if (v === "sliding") return mkDoor("sliding", { swing: "left", material: "mdf", mdfThk: S.mdfThk });
  const parts = v.split("-");
  const mat = (parts[0] === "glass" ? "glass" : "mdf") as DoorSpec["material"];
  const kind = parts[1] ?? "left";
  const type: DoorSpec["type"] = kind === "double" ? "double" : "single";
  const swing: DoorSpec["swing"] = kind === "right" ? "right" : "left";
  return mkDoor(type, { swing, material: mat, mdfThk: S.mdfThk });
};

function updateDrawerSlides(columns: ColumnSpec[], slideDepthCm: number): ColumnSpec[] {
  return columns.map((column) => ({
    ...column,
    drawers: column.drawers.map((drawer) => ({ ...drawer, slideDepthCm })),
    ...(column.rows
      ? { rows: column.rows.map((row) => ({ ...row, columns: updateDrawerSlides(row.columns, slideDepthCm) })) }
      : {}),
    ...(column.sub ? { sub: updateDrawerSlides(column.sub, slideDepthCm) } : {}),
  }));
}

function hasDrawerSlideDepth(columns: ColumnSpec[], slideDepthCm: number): boolean {
  return columns.some((column) =>
    column.drawers.some((drawer) => drawer.slideDepthCm !== slideDepthCm) ||
    (column.rows ?? []).some((row) => hasDrawerSlideDepth(row.columns, slideDepthCm)) ||
    (column.sub ?? []).some((sub) => hasDrawerSlideDepth([sub], slideDepthCm)),
  );
}

/** divide the row height equally between n drawers (auto split until edited manually).
 *  `slideCm` — slide depth auto-picked from the cabinet's carcass depth (rounds DOWN). */
function splitDrawers(n: number, rowH: number, keep: DrawerSpec[] = [], slideCm?: number): DrawerSpec[] {
  const count = Math.max(1, Math.round(n));
  const base = Math.floor(rowH / count);
  return Array.from({ length: count }, (_, i) => {
    const h = i === count - 1 ? rowH - base * (count - 1) : base;
    const prev = keep[i];
    return prev ? { ...prev, frontHeight: h } : mkDrawer(h, slideCm ? { slideDepthCm: slideCm } : undefined);
  });
}

function Seg({ options, value, onChange }: { options: { v: string; l: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-ink-600/70 bg-ink-900/90 p-0.5 gap-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-all ${value === o.v ? "bg-amber-glow text-ink-950 font-semibold" : "text-ink-300 hover:text-ink-100"}`}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function EditTab({
  cabinets,
  settings,
  selectedId,
  setSelectedId,
  updateCabinet,
  clipboard,
  setClipboard,
  onDuplicate,
  setLibrary,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  selectedId: string | null;
  setSelectedId: (id: string) => void;
  updateCabinet: (id: string, fn: (c: Cabinet) => Cabinet) => void;
  clipboard: { kind: "column"; col: ColumnSpec } | null;
  setClipboard: (v: { kind: "column"; col: ColumnSpec } | null) => void;
  onDuplicate?: (id: string) => void;
  /** rule C2 — "Save as template" writes the cabinet into the project library */
  setLibrary?: (fn: (l: LibraryItem[]) => LibraryItem[]) => void;
}) {
  const cab = cabinets.find((c) => c.id === selectedId) ?? cabinets[0] ?? null;
  useEffect(() => {
    if (!cab?.isKitchen) return;
    const slideDepthCm = slideDepthForCabinet(carcassDepth(cab, settings), true);
    if (!cab.rows.some((row) => hasDrawerSlideDepth(row.columns, slideDepthCm))) return;
    updateCabinet(cab.id, (current) => ({
      ...current,
      rows: current.rows.map((row) => ({ ...row, columns: updateDrawerSlides(row.columns, slideDepthCm) })),
    }));
  }, [cab, settings, updateCabinet]);
  const viewer = useRef<CabinetViewer | null>(null);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [drawersOpen, setDrawersOpen] = useState(false);
  const [showDims, setShowDims] = useState(true);
  const [layers, setLayers] = useState<Record<string, boolean>>({});
  const [templateOpen, setTemplateOpen] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [history, setHistory] = useState<{ past: Cabinet[]; future: Cabinet[] }>({ past: [], future: [] });
  /** stacked-boxes view: which box's rows are shown / targeted by Add & Even ("all" = every box) */
  const [boxSel, setBoxSel] = useState<"all" | number>("all");
  const single = useMemo(() => (cab ? [cab] : []), [cab]);
  const issues = useMemo(() => (cab ? validateCabinet(cab, settings) : []), [cab, settings]);
  const health = useMemo(() => {
    const errors = issues.filter((v) => v.level === "err").length;
    const warnings = issues.filter((v) => v.level === "warn").length;
    if (errors > 0) return { label: "Needs review", tone: "red" as const };
    if (warnings > 0) return { label: "Watch list", tone: "amber" as const };
    return { label: "Healthy", tone: "green" as const };
  }, [issues]);
  const cloneCabinet = (source: Cabinet): Cabinet => JSON.parse(JSON.stringify(source));
  const runCabinetUpdate = (mutator: (c: Cabinet) => Cabinet) => {
    if (!cab) return;
    const before = cloneCabinet(cab);
    setHistory((prev) => ({ ...prev, past: [...prev.past, before], future: [] }));
    updateCabinet(cab.id, mutator);
  };
  const undoCabinet = () => {
    if (!cab || history.past.length === 0) return;
    const previous = history.past[history.past.length - 1];
    setHistory((prev) => ({ past: prev.past.slice(0, -1), future: [cloneCabinet(cab), ...prev.future] }));
    updateCabinet(cab.id, () => cloneCabinet(previous));
  };
  const redoCabinet = () => {
    if (!cab || history.future.length === 0) return;
    const next = history.future[0];
    setHistory((prev) => ({ past: [...prev.past, cloneCabinet(cab)], future: prev.future.slice(1) }));
    updateCabinet(cab.id, () => cloneCabinet(next));
  };
  const applyPreset = (preset: "drawers" | "shelves" | "tall" | "split") => {
    runCabinetUpdate((c) => {
      const BH = boxHeight(c, settings);
      const baseColumn = mkColumn({ shelves: preset === "shelves" ? recommendedShelves(BH, settings) : 0 });
      if (preset === "drawers") {
        const autoSlide = slideDepthForCabinet(carcassDepth(c, settings), c.isKitchen);
        return {
          ...c,
          isKitchen: c.isKitchen || true,
          rows: [{ ...c.rows[0], id: uid(), h: BH, columns: [{ ...baseColumn, id: uid(), drawers: splitDrawers(2, BH, [], autoSlide), shelves: 0 }] }],
        };
      }
      if (preset === "tall") {
        const lower = Math.round(BH * 0.62);
        return {
          ...c,
          rows: [
            { id: uid(), h: lower, columns: [mkColumn({ shelves: recommendedShelves(lower, settings) })] },
            { id: uid(), h: BH - lower, columns: [mkColumn({ shelves: recommendedShelves(BH - lower, settings) })] },
          ],
        };
      }
      if (preset === "split") {
        const top = Math.round(BH / 2);
        return {
          ...c,
          stack: [top, BH - top],
          rows: splitRowsAcrossBoxes(c.rows, [top, BH - top]),
        };
      }
      return {
        ...c,
        rows: [{ ...c.rows[0], id: uid(), h: BH, columns: [mkColumn({ shelves: recommendedShelves(BH, settings) })] }],
      };
    });
  };
  const fixRowTotals = () => {
    setRows((rs) => {
      if (!stacked) {
        const n = rs.length || 1;
        const base = Math.floor(BH / n);
        return rs.map((r, i) => ({ ...r, h: i === n - 1 ? BH - base * (n - 1) : base }));
      }
      const targets = boxView === "all" ? heights.map((_, bi) => boxTargetOf(bi)) : [boxTargetOf(boxView)];
      const next = [...rs];
      targets.forEach((target, ti) => {
        const idx = next.map((r, i) => ((r.box ?? 0) === ti ? i : -1)).filter((i) => i >= 0);
        if (!idx.length) return;
        const base = Math.floor(target / idx.length);
        idx.forEach((i, ki) => {
          next[i] = { ...next[i], h: ki === idx.length - 1 ? target - base * (idx.length - 1) : base };
        });
      });
      return next;
    });
  };
  const autoFitShelves = () => {
    setRows((rs) => rs.map((r) => ({
      ...r,
      columns: r.columns.map((col) => ({
        ...col,
        shelves: Math.max(0, Math.round(recommendedShelves(Math.max(0, r.h - (col.drawers.length ? drawerBank(col, r.h, settings).h : 0)), settings))),
      })),
    })));
  };
  const lang = "en";

  if (!cab) return <div className="card p-10 anim-rise text-center text-ink-300">{t(lang, "noCabinets")}</div>;

  const BH = boxHeight(cab, settings);
  const rowSum = cab.rows.reduce((a, r) => a + r.h, 0);
  const parts = generateCabinetParts(cab, settings);

  /* ---- stacked boxes: per-box row targets ---- */
  const stacked = stackOn(cab);
  const heights = stackedHeights(cab);
  /** the height rows of box `bi` must fill: box height minus the toe kick (box 1 only) */
  const boxTargetOf = (bi: number) => Math.max(0, (heights[bi] ?? 0) - (bi === 0 ? kickH(cab, settings) : 0));
  const boxSumOf = (bi: number) => cab.rows.filter((r) => (r.box ?? 0) === bi).reduce((a, r) => a + r.h, 0);
  /** clamped view state — falls back to "all" if the selected box no longer exists */
  const boxView: "all" | number = boxSel !== "all" && (boxSel as number) >= Math.max(1, heights.length) ? "all" : boxSel;
  const appendBoxResult = stacked ? appendStackedBox(cab) : null;
  const addRowBox = stacked ? (boxView === "all" ? 0 : boxView as number) : 0;
  const addRowTarget = stacked ? boxTargetOf(addRowBox) : BH;
  const addRowUsed = stacked ? boxSumOf(addRowBox) : rowSum;
  const addRowRemaining = remainingSectionHeight(addRowTarget, [addRowUsed]);
  const addRowDisabled = addRowRemaining < 1;
  const evenBoxes = stacked ? (boxView === "all" ? heights.map((_, boxIndex) => boxIndex) : [boxView as number]) : [0];
  const canEvenSplit = evenBoxes.every((boxIndex) => {
    const count = cab.rows.filter((row) => !stacked || (row.box ?? 0) === boxIndex).length || 1;
    return (stacked ? boxTargetOf(boxIndex) : BH) >= count;
  });

  const setRows = (fn: (rows: RowSpec[]) => RowSpec[]) => updateCabinet(cab.id, (c) => ({ ...c, rows: fn(c.rows) }));
  const patchCovers = (fn: (cs: CoverPanel[]) => CoverPanel[]) => updateCabinet(cab.id, (c) => ({ ...c, covers: fn(c.covers ?? []) }));
  const patchCol = (rid: string, cid: string, patch: Partial<ColumnSpec>) =>
    setRows((rs) => rs.map((r) => (r.id === rid ? { ...r, columns: r.columns.map((c) => (c.id === cid ? { ...c, ...patch } : c)) } : r)));
  const patchDoor = (rid: string, cid: string, patch: Partial<DoorSpec>) =>
    setRows((rs) =>
      rs.map((r) => (r.id === rid ? { ...r, columns: r.columns.map((c) => (c.id === cid && c.door ? { ...c, door: { ...c.door, ...patch } } : c)) } : r)),
    );
  const patchDrawer = (rid: string, cid: string, did: string, patch: Partial<DrawerSpec>) =>
    setRows((rs) =>
      rs.map((r) =>
        r.id === rid
          ? { ...r, columns: r.columns.map((c) => (c.id === cid ? { ...c, drawers: c.drawers.map((d) => (d.id === did ? { ...d, ...patch } : d)) } : c)) }
          : r,
      ),
    );

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(420px,500px)_minmax(0,1fr)] anim-rise">
      <div className="min-w-0 space-y-4 pb-6">
        <nav aria-label="Edit cabinet sections" className="xl:sticky xl:top-[72px] z-20 flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-ink-950/95 p-2 shadow-lg backdrop-blur">
          <span className="px-1 text-[10px] font-semibold uppercase tracking-wide text-ink-500">Jump to</span>
          <a href="#edit-cabinet-setup" className="shrink-0 rounded-md px-2 py-1.5 text-[11px] text-ink-300 transition-colors hover:bg-white/[0.07] hover:text-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70">Setup</a>
          {!isCorner(cab.type) && <a href="#edit-stacked-boxes" className="shrink-0 rounded-md px-2 py-1.5 text-[11px] text-ink-300 transition-colors hover:bg-white/[0.07] hover:text-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70">Boxes</a>}
          <a href="#edit-cover-panels" className="shrink-0 rounded-md px-2 py-1.5 text-[11px] text-ink-300 transition-colors hover:bg-white/[0.07] hover:text-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70">Covers</a>
          {isNotched(cab.type) && <a href="#edit-notches" className="shrink-0 rounded-md px-2 py-1.5 text-[11px] text-ink-300 transition-colors hover:bg-white/[0.07] hover:text-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70">Notches</a>}
          <a href="#edit-sections" className="shrink-0 rounded-md px-2 py-1.5 text-[11px] text-ink-300 transition-colors hover:bg-white/[0.07] hover:text-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70">Sections</a>
          {issues.length > 0 && <a href="#edit-validation" className="shrink-0 rounded-md px-2 py-1.5 text-[11px] text-amber-300 transition-colors hover:bg-amber-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70">Review</a>}
        </nav>
        <div id="edit-cabinet-setup" className="card scroll-mt-28 p-4">
          {/* large Kitchen Mode toggle sits before the cabinet name field */}
          <button
            onClick={() => updateCabinet(cab.id, (c) => {
              if (c.isKitchen) return { ...c, isKitchen: false };
              const slideDepthCm = slideDepthForCabinet(carcassDepth(c, settings), true);
              return {
                ...c,
                isKitchen: true,
                rows: c.rows.map((row) => ({ ...row, columns: updateDrawerSlides(row.columns, slideDepthCm) })),
              };
            })}
            className={`mb-4 flex w-full items-center justify-between rounded-xl border px-4 py-3 transition-all ${
              cab.isKitchen
                ? "border-emerald-400/50 bg-gradient-to-r from-emerald-400/20 to-emerald-500/10 shadow-[0_4px_20px_-8px_rgba(52,211,153,0.6)]"
                : "border-white/[0.08] bg-ink-900/70 hover:border-white/20"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span className={`text-lg ${cab.isKitchen ? "" : "grayscale opacity-60"}`}>🍳</span>
              <span className="text-left">
                <span className={`block font-display text-[14px] font-bold ${cab.isKitchen ? "text-emerald-200" : "text-ink-200"}`}>
                  {t(lang, "kitchenMode")}
                </span>
                <span className="block text-[10.5px] text-ink-400">auto: 450mm at 460–500mm carcass depth, 500mm above · shared hole pattern · no hidden drawers</span>
              </span>
            </span>
            <span
              className={`relative h-7 w-14 shrink-0 rounded-full transition-colors ${cab.isKitchen ? "bg-emerald-500" : "bg-ink-600"}`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${cab.isKitchen ? "left-8" : "left-1"}`}
              />
            </span>
          </button>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Chip tone={health.tone}>{health.label}</Chip>
            <Chip tone={issues.filter((v) => v.level === "err").length > 0 ? "red" : "green"}>{issues.filter((v) => v.level === "err").length} err</Chip>
            <Chip tone={issues.filter((v) => v.level === "warn").length > 0 ? "amber" : "green"}>{issues.filter((v) => v.level === "warn").length} warn</Chip>
            <div className="ml-auto flex gap-1.5">
              <Btn size="sm" variant="ghost" disabled={history.past.length === 0} onClick={undoCabinet}>Undo</Btn>
              <Btn size="sm" variant="ghost" disabled={history.future.length === 0} onClick={redoCabinet}>Redo</Btn>
            </div>
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            <Btn size="sm" onClick={() => applyPreset("drawers")}>Preset: drawers</Btn>
            <Btn size="sm" onClick={() => applyPreset("shelves")}>Preset: shelves</Btn>
            <Btn size="sm" onClick={() => applyPreset("tall")}>Preset: tall</Btn>
            <Btn size="sm" onClick={() => applyPreset("split")}>Preset: split</Btn>
            <Btn size="sm" variant="ok" onClick={fixRowTotals}>Fix totals</Btn>
            <Btn size="sm" onClick={autoFitShelves}>Auto shelves</Btn>
          </div>
          <Field label={t(lang, "edit") + " — " + t(lang, "cabinetName")}>
            <div className="flex gap-2">
              <select className="inp flex-1" value={cab.id} onChange={(e) => setSelectedId(e.target.value)}>
                {cabinets.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} — {c.width}×{c.height}×{c.depth}</option>
                ))}
              </select>
              {onDuplicate && (
                <Btn
                  title={`Duplicate — next unit number (${nextCopyName(cab.name, cabinets.map((c) => c.name))})`}
                  onClick={() => onDuplicate(cab.id)}
                >
                  <Copy size={14} /> Duplicate
                </Btn>
              )}
              {setLibrary && (
                <Btn
                  title="Save this cabinet as a reusable template — it goes to the Project tab library, where it can be added to any project"
                  onClick={() => { setTemplateName(`${cab.name} template`); setTemplateOpen(true); }}
                >
                  <Library size={14} /> Save as template
                </Btn>
              )}
            </div>
          </Field>
          {setLibrary && templateOpen && (
            <form
              className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.04] p-2"
              onSubmit={(event) => {
                event.preventDefault();
                const name = templateName.trim();
                if (!name) return;
                setLibrary((items) => [...items, { id: uid(), name, cabinet: duplicateCabinet(cab, cab.name) }]);
                setTemplateOpen(false);
                setTemplateName("");
              }}
            >
              <input
                autoFocus
                className="inp min-w-[180px] flex-1 !py-1.5 text-[12px]"
                aria-label="Template name"
                maxLength={80}
                value={templateName}
                onChange={(event) => setTemplateName(event.target.value)}
              />
              <Btn type="submit" size="sm" variant="ok" disabled={!templateName.trim()}><Check size={12} /> Save template</Btn>
              <button type="button" className="rounded-lg px-2.5 py-1.5 text-[12px] text-ink-400 hover:bg-white/[0.05] hover:text-ink-100" onClick={() => { setTemplateOpen(false); setTemplateName(""); }}>Cancel</button>
            </form>
          )}
          <Field label="Rename this cabinet" className="mt-3">
            <input className="inp" value={cab.name} onChange={(e) => updateCabinet(cab.id, (c) => ({ ...c, name: e.target.value }))} />
          </Field>
          <div className="grid grid-cols-4 gap-3 mt-4">
            <Field label={t(lang, "width") + " mm"}><Num min={120} value={cab.width} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, width: Math.max(120, Math.round(v)) }))} /></Field>
            <Field label={t(lang, "height") + " mm"}><Num min={120} value={cab.height} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, height: Math.max(120, Math.round(v)) }))} /></Field>
            <Field label={t(lang, "depth") + " mm"}><Num min={50} value={cab.depth} onChange={(v) => updateCabinet(cab.id, (c) => {
              const depth = Math.max(50, Math.round(v));
              const updated = { ...c, depth };
              if (!c.isKitchen) return updated;
              const nextAutoSlide = slideDepthForCabinet(carcassDepth(updated, settings), true);
              return {
                ...updated,
                rows: updated.rows.map((row) => ({ ...row, columns: updateDrawerSlides(row.columns, nextAutoSlide) })),
              };
            })} /></Field>
            <Field label={t(lang, "qty")}><Num value={cab.qty} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, qty: Math.max(1, Math.round(v)) }))} /></Field>
          </div>
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <Chip tone="cyan">{TYPE_META[cab.type].label}</Chip>
            <Chip>box H {Math.round(BH)}mm</Chip>
            <Chip tone={Math.abs(rowSum - BH) < 1 ? "green" : "red"}>rows Σ {Math.round(rowSum)}mm</Chip>
            <Chip tone="amber">{parts.reduce((a, p) => a + p.qty, 0)} parts</Chip>
          </div>

          {/* construction options */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {([
              ["hasToeKick", t(lang, "toeKick"), `${settings.kickHeight}mm · off by default`],
              ["hasFronts", t(lang, "fronts"), "doors · drawer fronts"],
              ["hasBack", t(lang, "back"), `${settings.backThk}mm`],
            ] as const).map(([key, label, sub]) => (
              <label
                key={key}
                className={`flex cursor-pointer flex-col gap-0.5 rounded-lg border px-2.5 py-2 transition-colors ${
                  cab[key] !== false ? "border-amber-400/30 bg-amber-400/[0.07]" : "border-white/[0.06] bg-ink-900/60"
                }`}
              >
                <span className="flex items-center gap-1.5 text-[12px] text-ink-100">
                  <input
                    type="checkbox"
                    className="chk"
                    checked={cab[key] !== false}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      updateCabinet(cab.id, (current) => ({
                        ...current,
                        [key]: checked,
                        ...(key === "hasToeKick" ? {
                          rows: resizeRowsToTarget(
                            current.rows,
                            current.height - (checked && TYPE_META[current.type].kick ? settings.kickHeight : 0),
                          ),
                        } : {}),
                      }));
                    }}
                  />
                  {label}
                </span>
                <span className="text-[10px] text-ink-400 pl-6">{sub}</span>
              </label>
            ))}
          </div>
          {/* back material — per cabinet: veneer sheet (default) or the cabinet's own plywood board */}
          {cab.hasBack !== false && (
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              <span className="text-[10.5px] text-ink-400">Back material:</span>
              <Seg
                options={[
                  { v: "veneer", l: `Veneer ${settings.backThk}mm` },
                  { v: "plywood", l: `Plywood ${settings.bodyThk}mm` },
                ]}
                value={cab.backMaterial === "plywood" ? "plywood" : "veneer"}
                onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, backMaterial: v as Cabinet["backMaterial"] }))}
              />
              <span className="text-[10px] text-ink-500">
                {cab.backMaterial === "plywood"
                  ? "cut from the cabinet plywood board · nests with the carcass parts"
                  : "thin veneer back sheet · follows the cabinet plywood"}
              </span>
            </div>
          )}
          {/* plywood material — same thickness, different color/name; set in Settings → Plywood materials */}
          <Field label="Plywood material" className="mt-3">
            <div className="flex items-center gap-2">
              <select
                className="inp"
                value={cab.matId ?? ""}
                onChange={(e) => updateCabinet(cab.id, (c) => ({ ...c, matId: e.target.value || null }))}
              >
                <option value="">Default — {plyMaterialById(settings, null).name}</option>
                {plyMaterialsOf(settings).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              {cab.matId && <Chip tone="cyan"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: plyMaterialById(settings, cab.matId).color }} /></Chip>}
            </div>
          </Field>
          {/* linear slot in the side panels (glass panel / track) */}
          <Field label="Linear slot (side panels)" className="mt-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Seg
                options={[{ v: "none", l: "Off" }, { v: "left", l: "Left" }, { v: "right", l: "Right" }, { v: "both", l: "Both" }]}
                value={cab.slot ?? "none"}
                onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, slot: v as Cabinet["slot"] }))}
              />
              {(cab.slot ?? "none") !== "none" && (
                <>
                  <Chip tone="cyan">{settings.slotWidth}mm × full height · {(cab.slotFromFront ?? settings.slotFromFront)}mm from front</Chip>
                  <Num className="!w-[72px] !py-1 !px-2" value={cab.slotFromFront ?? settings.slotFromFront} onChange={(v)=> updateCabinet(cab.id,(c)=> ({...c, slotFromFront: Math.max(10,Math.round(v))}))} />
                  <span className="text-[10px] text-ink-500">mm from front (0=global)</span>
                  {(cab.slotFromFront!=null) && <Btn size="sm" variant="ghost" onClick={()=> updateCabinet(cab.id,(c)=> ({...c, slotFromFront: null}))}>Reset</Btn>}
                </>
              )}
            </div>
          </Field>
          <p className="hint mt-2">
            Slot width global (Settings → Drilling), distance editable here per cabinet (80mm default) or globally in Settings. Skipped on corner / notched.
          </p>
          <p className="hint mt-2">
            {t(lang, "carcassDepth")}: <span className="text-amber-300 font-mono">{Math.round(carcassDepth(cab, settings))}mm</span> (overall {cab.depth} − front − back)
          </p>
        </div>

        {/* stacked boxes — separate boxes bolted on top of each other */}
        {!isCorner(cab.type) && (
          <div id="edit-stacked-boxes" className="card scroll-mt-28 p-4">
            <div className="flex items-center justify-between">
              <h3 className="card-h text-[14px]"><Layers size={15} className="text-amber-400" /> Stacked boxes</h3>
              <Btn
                size="sm"
                variant={stackOn(cab) ? "danger" : "ok"}
                onClick={() =>
                  updateCabinet(cab.id, (c) => {
                    if (stackOn(c)) return { ...c, stack: null, rows: c.rows.map((r) => ({ ...r, box: undefined })) };
                    const kickH2 = c.hasToeKick && TYPE_META[c.type].kick ? settings.kickHeight : 0;
                    const stack = [Math.round(c.height / 2), c.height - Math.round(c.height / 2)];
                    const boxHeights = stack.map((h, i) => (i === 0 ? Math.max(0, h - kickH2) : h));
                    const rows = splitRowsAcrossBoxes(c.rows, boxHeights);
                    return { ...c, stack, rows };
                  })
                }
              >
                {stackOn(cab) ? "Turn off" : "Split into boxes"}
              </Btn>
            </div>
            {stackOn(cab) ? (
              <>
                <p className="hint mt-2">
                  The cabinet is built as SEPARATE boxes bolted on top of each other — each box gets its own 2 side panels,
                  top and bottom (+ back). Rows are assigned to boxes below. A door marked <b>Full height</b> spans all boxes.
                </p>
                <div className="mt-3 space-y-2">
                  {stackedHeights(cab).map((bh, bi) => {
                    const target = bi === 0 ? bh - (cab.hasToeKick ? settings.kickHeight : 0) : bh;
                    const bsum = cab.rows.filter((r) => (r.box ?? 0) === bi).reduce((a, r) => a + r.h, 0);
                    const isLast = bi === stackedHeights(cab).length - 1;
                    return (
                      <div key={bi} className="flex items-center gap-2 flex-wrap rounded-lg border border-white/[0.06] bg-ink-900/50 px-2 py-1.5">
                        <span className="font-mono text-[11px] text-ink-400 w-16">Box {bi + 1}</span>
                        <Num
                          className="!w-[86px] !py-1 !px-2"
                          value={bh}
                          onChange={(v) => {
                            const clamped = Math.max(0, Math.round(v));
                            const arr = stackedHeights(cab).map((x, i) => (i === bi ? clamped : x));
                            const lastIdx = arr.length - 1;
                            if (!isLast && arr.length >= 2) {
                              // auto-calculate the last box so Σ = cabinet height
                              const sumOthers = arr.reduce((a, x, i) => (i === lastIdx ? a : a + x), 0);
                              arr[lastIdx] = Math.max(0, Math.round(cab.height) - sumOthers);
                            }
                            updateCabinet(cab.id, (c) => ({ ...c, stack: arr }));
                          }}
                        />
                        <span className="text-[11px] text-ink-500">mm</span>
                        {bi === 0 && cab.hasToeKick && <Chip>incl. {settings.kickHeight}mm kick</Chip>}
                        {isLast && <span className="text-[10px] text-ink-500">auto</span>}
                        <Chip tone={Math.abs(bsum - target) < 1 ? "green" : "amber"}>rows {Math.round(bsum)}/{Math.round(target)}</Chip>
                        {stackedHeights(cab).length > 2 && (
                          <Btn
                            size="sm"
                            variant="danger"
                            className="ml-auto"
                            title="Remove this box and merge its rows into the box below"
                            onClick={() => {
                              const result = removeStackedBox(cab, bi);
                              if (result.cabinet) {
                                updateCabinet(cab.id, () => result.cabinet!);
                                setBoxSel("all");
                              }
                            }}
                          >
                            <Trash2 size={11} />
                          </Btn>
                        )}
                      </div>
                    );
                  })}
                </div>
                {stackedHeights(cab).length < 5 && (
                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    <Btn
                      size="sm"
                      disabled={!appendBoxResult?.cabinet}
                      title={appendBoxResult?.reason ?? "Move the final section into a new top box while preserving section heights."}
                      onClick={() => {
                        if (!appendBoxResult?.cabinet) return;
                        updateCabinet(cab.id, () => appendBoxResult.cabinet!);
                        setBoxSel("all");
                      }}
                    >
                      <Plus size={13} /> Add box
                    </Btn>
                    {appendBoxResult?.reason && <span className="text-[10.5px] text-ink-500">{appendBoxResult.reason}</span>}
                  </div>
                )}
              </>
            ) : (
              <p className="hint mt-2">
                Off — one normal carcass with shared side panels. Turn on to build e.g. a 2000mm + 800mm wardrobe as two
                separate bolted boxes, each with its own side panels, top and bottom.
              </p>
            )}
            {stackOn(cab) && (
              <div className="mt-3 rounded-lg border border-amber-400/25 bg-amber-400/[0.05] px-3 py-2 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11.5px] text-amber-200 font-semibold">Doors cover the whole cabinet (all boxes):</span>
                  <select
                    className="inp !w-[170px] !py-1 text-[12px]"
                    value={cab.fullDoor ?? "off"}
                    onChange={(e)=> updateCabinet(cab.id,(c)=> ({...c, fullDoor: (e.target.value==="off"? null : e.target.value) as Cabinet["fullDoor"]}))}
                  >
                    <option value="off">Per section</option>
                    <option value="mdf-left">MDF Left</option>
                    <option value="mdf-right">MDF Right</option>
                    <option value="mdf-double">MDF Double</option>
                    <option value="glass-left">Glass Left</option>
                    <option value="glass-right">Glass Right</option>
                    <option value="glass-double">Glass Double</option>
                    <option value="mdf">MDF (auto)</option>
                    <option value="glass">Glass (auto)</option>
                  </select>
                  {cab.fullDoor && cab.fullDoor !== "off" && (
                    <>
                      <span className="text-[10.5px] text-ink-400">Hinges:</span>
                      <select
                        className="inp !w-[86px] !py-1 !px-1.5 text-[11px]"
                        title="Hinge Auto: <900→2, 900-1799→3, 1800-2399→4, 2400-2999→5, ≥3000→6 · cups 140mm from ends"
                        value={cab.fullDoorHinges ?? ""}
                        onChange={(e) =>
                          updateCabinet(cab.id, (c) => ({ ...c, fullDoorHinges: e.target.value ? Number(e.target.value) : undefined }))
                        }
                      >
                        <option value="">Auto</option>
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                      <Chip tone={cab.fullDoorHinges ? "cyan" : "green"}>
                        {(() => {
                          const BH2 = cab.height - (cab.hasToeKick ? settings.kickHeight : 0);
                          const auto = BH2 < 900 ? 2 : BH2 < 1800 ? 3 : BH2 < 2400 ? 4 : BH2 < 3000 ? 5 : 6;
                          return cab.fullDoorHinges ? `${cab.fullDoorHinges} hinges` : `Auto — ${auto} hinges`;
                        })()} · one long door
                      </Chip>
                    </>
                  )}
                </div>
                {cab.fullDoor && cab.fullDoor !== "off" && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10.5px] text-ink-400">Full door W×H auto:</span>
                    <Chip tone="cyan">{(() => { const BH2 = cab.height - (cab.hasToeKick ? settings.kickHeight : 0); return `${Math.round(cab.width - 2*settings.doorGap)} × ${Math.round(BH2 - 2*settings.doorGap)}mm`; })()}</Chip>
                    <span className="text-[10.5px] text-ink-400">Override H:</span>
                    <Num className="!w-[74px] !py-1 !px-2" min={0} value={cab.fullDoorHOverride ?? 0} onChange={(v)=> updateCabinet(cab.id,(c)=> ({...c, fullDoorHOverride: v>0? Math.round(v): null}))} />
                    <span className="text-[10.5px] text-ink-400">W:</span>
                    <Num className="!w-[74px] !py-1 !px-2" min={0} value={cab.fullDoorWOverride ?? 0} onChange={(v)=> updateCabinet(cab.id,(c)=> ({...c, fullDoorWOverride: v>0? Math.round(v): null}))} />
                    <span className="text-[10px] text-ink-500">0 = auto</span>
                  </div>
                )}
                <p className="text-[10.5px] text-ink-400 leading-snug">
                  Picked here, this door replaces the section doors below — shows in 3D as real panel with hinge line & swing. No doors = suppressed. Universal 35mm hinges, cups only in door.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ---- cover panels (L / R / T / B) ---- */}
        <div id="edit-cover-panels" className="card scroll-mt-28 p-4">
          <h3 className="card-h text-[14px]"><Layers size={15} className="text-amber-400" /> Cover panels</h3>
          <p className="hint mt-1">
            Decorative finish panels attached OUTSIDE the cabinet — full height (floor → top) and full depth (front → back) by
            default. Real parts: cut list, nesting and DXF. Rendered in 2D + 3D.
          </p>
          <div className="flex gap-1.5 mt-3 flex-wrap">
            {(["L", "R", "T", "B"] as const).map((side) => {
              const exists = (cab.covers ?? []).some((cv) => cv.side === side);
              const label = side === "L" ? "⟨ Left" : side === "R" ? "Right ⟩" : side === "T" ? "⌃ Top" : "⌄ Bottom";
              return (
                <Btn
                  key={side}
                  size="sm"
                  disabled={exists}
                  title={exists ? `A ${side} cover already exists` : `Add a ${side} cover panel`}
                  onClick={() =>
                    patchCovers((cs) => [
                      ...cs,
                      {
                        id: uid(),
                        side,
                        // T/B: span the cabinet + any L/R covers (auto minimum,
                        // centered); L/R: full depth × full height.
                        w: side === "T" || side === "B" ? coverSpanWidth(cab, settings, cs) : cab.depth,
                        h: side === "T" || side === "B" ? cab.depth : cab.height,
                        thk: 0, // 0 = auto (ply 16.5 / MDF 19)
                        mat: "mdf",
                      },
                    ])
                  }
                >
                  <Plus size={12} /> {label}
                </Btn>
              );
            })}
          </div>
          {(cab.covers ?? []).length > 0 && (
            <div className="mt-3 space-y-2">
              {(cab.covers ?? []).map((cv) => (
                <div key={cv.id} className="flex items-center gap-2 flex-wrap rounded-lg border border-white/[0.06] bg-ink-900/50 px-2 py-1.5">
                  <Chip tone="cyan">{cv.side === "L" ? "Left" : cv.side === "R" ? "Right" : cv.side === "T" ? "Top" : "Bottom"}</Chip>
                  <Num
                    className="!w-[74px] !py-1 !px-2"
                    value={cv.w}
                    onChange={(v) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, w: Math.round(v) } : x)))}
                  />
                  <span className="text-[10.5px] text-ink-500">× </span>
                  <Num
                    className="!w-[74px] !py-1 !px-2"
                    value={cv.h}
                    onChange={(v) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, h: Math.round(v) } : x)))}
                  />
                  <Num
                    className="!w-[64px] !py-1 !px-2"
                    value={cv.thk ?? 0}
                    onChange={(v) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, thk: Math.round(v) } : x)))}
                    min={0}
                  />
                  <span className="text-[10.5px] text-ink-500" title={cv.thk > 0 ? "mm" : "0 = auto — plywood 16.5mm / MDF 19mm"}>
                    {cv.thk > 0 ? "mm" : "auto"}
                  </span>
                  <Seg
                    options={[{ v: "mdf", l: "MDF" }, { v: "plywood", l: "Plywood" }]}
                    value={cv.mat ?? "mdf"}
                    onChange={(v) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, mat: v as CoverPanel["mat"] } : x)))}
                  />
                  {cv.mat === "mdf" && (
                    <Seg
                      options={[{ v: "white", l: "White" }, { v: "oak", l: "Oak" }]}
                      value={cv.finish ?? settings.mdfFinish ?? "white"}
                      onChange={(v) => patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, finish: v as CoverPanel["finish"] } : x)))}
                    />
                  )}
                  {cv.mat === "plywood" && (
                    <select
                      className="inp !w-[150px] !py-1 !px-1.5 text-[11px]"
                      title="Plywood material for this cover panel — any material from Settings → materials"
                      value={cv.matId ?? ""}
                      onChange={(e) =>
                        patchCovers((cs) => cs.map((x) => (x.id === cv.id ? { ...x, matId: e.target.value || null } : x)))
                      }
                    >
                      <option value="">Default — {plyMaterialById(settings, null).name}</option>
                      {plyMaterialsOf(settings).map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  )}
                  <Chip tone={cv.mat === "plywood" || (cv.finish ?? settings.mdfFinish ?? "white") === "oak" ? "amber" : "slate"}>
                    {cv.mat === "plywood"
                      ? `plywood · banded`
                      : (cv.finish ?? settings.mdfFinish ?? "white") === "oak"
                        ? "oak · banded"
                        : "white MDF · no banding"}
                  </Chip>
                  <Chip tone="amber">
                    {(() => {
                      const dims = coverPanelDims(cab, settings, cv);
                      const tB = cv.side === "T" || cv.side === "B";
                      return `${Math.round(dims.w * 10) / 10} × ${Math.round(dims.h * 10) / 10} × ${cv.thk > 0 ? `${cv.thk}mm` : `auto (${cv.mat === "plywood" ? settings.bodyThk : settings.mdfThk}mm)`}${tB && dims.w > cv.w ? ` · spans cabinet + L/R (min ${Math.round(coverSpanWidth(cab, settings))})` : ""}`;
                    })()}
                  </Chip>
                  <Btn
                    size="sm"
                    variant="danger"
                    className="ml-auto"
                    onClick={() => patchCovers((cs) => cs.filter((x) => x.id !== cv.id))}
                  >
                    <Trash2 size={11} />
                  </Btn>
                </div>
              ))}
            </div>
          )}
        </div>

        {isNotched(cab.type) && (
          <div id="edit-notches" className="card scroll-mt-28 p-4">
            <h3 className="card-h text-[14px]">◱ {cab.type} notch — side panel cut-outs</h3>
            <p className="hint mt-1">
              {cab.type === "L"
                ? "Rectangular notch removed from the TOP-FRONT corner of both side panels."
                : "TWO notches on both side panels: top-front corner and mid-panel."}
            </p>
            <div className="grid grid-cols-2 gap-3 mt-3">
              {cab.type === "L" ? (
                <>
                  <Field label="Notch width lCutW (mm)"><Num value={cab.lCutW} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, lCutW: v }))} /></Field>
                  <Field label="Notch height lCutH (mm)"><Num value={cab.lCutH} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, lCutH: v }))} /></Field>
                </>
              ) : (
                <>
                  <Field label="Notch width cCutW (mm)"><Num value={cab.cCutW} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, cCutW: v }))} /></Field>
                  <Field label="Top notch height cCutTopH (mm)"><Num value={cab.cCutTopH} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, cCutTopH: v }))} /></Field>
                  <Field label="Mid notch height cCutMidH (mm)"><Num value={cab.cCutMidH} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, cCutMidH: v }))} /></Field>
                  <Field label="Mid offset from floor (mm)"><Num value={cab.cCutOffsetFromBottom} onChange={(v) => updateCabinet(cab.id, (c) => ({ ...c, cCutOffsetFromBottom: v }))} /></Field>
                </>
              )}
            </div>
          </div>
        )}

        <div id="edit-sections" className="card scroll-mt-28 p-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="card-h text-[14px]"><Rows3 size={15} className="text-amber-400" /> {t(lang, "rows")}</h3>
            <div className="flex gap-1.5 flex-wrap items-center">
              {stacked && (
                <Seg
                  options={[{ v: "all", l: "All" }, ...heights.map((_, bi) => ({ v: String(bi), l: `Box ${bi + 1}` }))]}
                  value={String(boxView)}
                  onChange={(v) => setBoxSel(v === "all" ? "all" : Number(v))}
                />
              )}
              <Btn
                size="sm"
                disabled={!canEvenSplit}
                title={!canEvenSplit ? "There is not enough height to give each section at least 1mm." : "Split rows evenly (per box on stacked cabinets)"}
                onClick={() =>
                  setRows((rs) => {
                    if (!stacked) {
                      const n = rs.length || 1;
                      const base = Math.floor(BH / n);
                      return rs.map((r, i) => ({ ...r, h: i === n - 1 ? BH - base * (n - 1) : base }));
                    }
                    // stacked: even-split each targeted box independently against its own height
                    const next = [...rs];
                    const boxes = boxView === "all" ? heights.map((_, bi) => bi) : [boxView as number];
                    boxes.forEach((bi) => {
                      const idx = next.map((r, i) => ((r.box ?? 0) === bi ? i : -1)).filter((i) => i >= 0);
                      if (idx.length === 0) return;
                      const n = idx.length;
                      const target = boxTargetOf(bi);
                      const base = Math.floor(target / n);
                      idx.forEach((i, k) => {
                        next[i] = { ...next[i], h: k === n - 1 ? target - base * (n - 1) : base };
                      });
                    });
                    return next;
                  })
                }
              >
                <ArrowDownUp size={13} /> Even
              </Btn>
              <Btn
                size="sm"
                variant="ok"
                disabled={addRowDisabled}
                title={addRowDisabled ? "This box has no remaining height for another section." : stacked ? `Add a section to the selected box — ${Math.round(addRowRemaining)}mm remaining` : "Add a section"}
                onClick={() =>
                  setRows((rs) => {
                    if (!stacked) return [...rs, { id: uid(), h: addRowRemaining, columns: [mkColumn({ shelves: 1 })] }];
                    return [...rs, { id: uid(), h: addRowRemaining, box: addRowBox, columns: [mkColumn({ shelves: 1 })] }];
                  })
                }
              >
                <Plus size={13} /> {t(lang, "addRow")}
              </Btn>
            </div>
          </div>
          <p className="hint mt-2">
            Rows bottom → top. The section divider is auto-emitted and always present.
            {stacked && " Add / Even target the selected box — a row's height defaults to ITS BOX's remaining height, not the whole cabinet."}
          </p>
          {stacked && (
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              {heights.map((_, bi) => {
                const sum = boxSumOf(bi);
                const tgt = boxTargetOf(bi);
                const ok = Math.abs(sum - tgt) < 1;
                return (
                  <Chip key={bi} tone={ok ? "green" : "red"}>
                    Box {bi + 1} Σ {Math.round(sum)}/{Math.round(tgt)}mm
                  </Chip>
                );
              })}
            </div>
          )}

          <div className="mt-3 space-y-3">
            {cab.rows.map((r, ri) => {
              if (boxView !== "all" && (r.box ?? 0) !== boxView) return null; // box-tab filter
              const lays = columnLayout(cab, r, settings);
              return (
                <div key={r.id} className="rounded-xl border border-white/[0.08] bg-ink-900/60 p-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-ink-400 w-8">
                      {stacked ? `R${cab.rows.filter((x) => (x.box ?? 0) === (r.box ?? 0)).indexOf(r) + 1}` : `R${ri + 1}`}
                    </span>
                    <div className="w-[92px]"><Num min={1} value={r.h} onChange={(v) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, h: Math.max(1, v) } : x)))} /></div>
                    <span className="text-[11px] text-ink-500">mm tall</span>
                    {stackOn(cab) && (
                      <select
                        className="inp !w-[76px] !py-1 !px-1.5 text-[11px]"
                        title="Which stacked box this row belongs to"
                        value={r.box ?? 0}
                        onChange={(e) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, box: Number(e.target.value) } : x)))}
                      >
                        {stackedHeights(cab).map((_, bi) => (
                          <option key={bi} value={bi}>Box {bi + 1}</option>
                        ))}
                      </select>
                    )}
                    <Chip>gap {Math.round(shelfGap(r.h, Math.max(1, r.columns[0]?.shelves ?? 0), settings))}mm</Chip>
                    <Btn size="sm" onClick={() => setRows((rs) => rs.map((x) => x.id === r.id ? { ...x, columns: [...x.columns, mkColumn({ shelves: 1 })] } : x))}>
                      <Columns3 size={13} /> {t(lang, "addColumn")}
                    </Btn>
                    <Btn size="sm" variant="default" title="Duplicate this row" onClick={() => setRows((rs) => {
                      const index = rs.findIndex((x) => x.id === r.id);
                      if (index < 0) return rs;
                      const duplicate = {
                        ...r,
                        id: uid(),
                        columns: r.columns.map((c) => ({
                          ...c,
                          id: uid(),
                          drawers: c.drawers.map((d) => ({ ...d, id: uid() })),
                          rows: c.rows ? c.rows.map((sr) => ({ ...sr, id: uid(), columns: sr.columns.map((sc) => ({ ...sc, id: uid(), drawers: sc.drawers.map((d2) => ({ ...d2, id: uid() })) })) })) : undefined,
                        })),
                      };
                      return [...rs.slice(0, index + 1), duplicate, ...rs.slice(index + 1)];
                    })}><Copy size={11} /> duplicate</Btn>
                    <Btn size="sm" variant="danger" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}><Trash2 size={13} /></Btn>
                  </div>


                  <div className="mt-2.5 space-y-2.5">
                    {r.columns.map((col, ci) => {
                      const lay = lays[ci];
                      const hasDr = columnHasDrawers(col);
                      return (
                        <ColumnEditor
                          key={col.id}
                          col={col}
                          ci={ci}
                          ri={ri}
                          r={r}
                          cab={cab}
                          lay={lay}
                          settings={settings}
                          hasDr={hasDr}
                          clipboard={clipboard}
                          setClipboard={setClipboard}
                          patchCol={patchCol}
                          patchDoor={patchDoor}
                          patchDrawer={patchDrawer}
                          setRows={setRows}
                          updateCabinet={updateCabinet}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {cab.rows.length === 0 && <div className="text-xs text-ink-400 py-3 text-center">No rows — add one above.</div>}
          </div>
        </div>

        {issues.length > 0 && (
          <div id="edit-validation" className="card scroll-mt-28 p-4 border-amber-500/20">
            <h3 className="card-h text-[13px] text-amber-300">Validation</h3>
            <ul className="mt-2 space-y-1.5">
              {issues.map((v, i) => (
                <li key={i} className="text-xs flex gap-2 items-start">
                  <Chip tone={v.level === "err" ? "red" : "amber"}>{v.level === "err" ? "ERR" : "WARN"}</Chip>
                  <span className="text-ink-200 pt-0.5">{v.msg}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="card p-4 min-w-0 xl:sticky xl:top-[84px] h-fit">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="card-h text-[14px]"><PencilRuler size={15} className="text-amber-400" /> {cab.name} — 360°</h3>
          <div className="flex gap-1.5">
            <Btn size="sm" onClick={() => viewer.current?.setView("iso")}>Iso</Btn>
            <Btn size="sm" onClick={() => viewer.current?.setView("front")}>Front</Btn>
            <Btn size="sm" onClick={() => viewer.current?.setView("side")}>Side</Btn>
          </div>
        </div>
        <p className="hint mt-1.5">Drag = rotate · Scroll = zoom · Right-drag = pan</p>
        <div className="mt-3">
          <div className="resize-y overflow-auto rounded-xl border border-white/[0.07] bg-[#0a0f18] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="relative h-[clamp(360px,58vh,700px)] min-h-[360px] w-full">
              <ThreeCanvas
                cabinets={single}
                settings={settings}
                quality="light"
                showDims={showDims}
                doorsOpen={doorsOpen}
                drawersOpen={drawersOpen}
                onReady={(v) => (viewer.current = v)}
                className="h-full w-full"
              />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          <Btn size="sm" variant={doorsOpen ? "ok" : "default"} onClick={() => setDoorsOpen(!doorsOpen)}>
            {doorsOpen ? <DoorOpen size={14} /> : <DoorClosed size={14} />} {doorsOpen ? t(lang, "closeDoors") : t(lang, "openDoors")}
          </Btn>
          <Btn size="sm" variant={drawersOpen ? "ok" : "default"} onClick={() => setDrawersOpen(!drawersOpen)}>
            <SquareMousePointer size={14} /> {drawersOpen ? t(lang, "closeDrawers") : t(lang, "openDrawers")}
          </Btn>
          <label className="flex items-center gap-2 text-[12px] text-ink-200 ml-1 cursor-pointer">
            <input type="checkbox" className="chk" checked={showDims} onChange={(e) => setShowDims(e.target.checked)} /> {t(lang, "dimensions")}
          </label>
        </div>
        <hr className="sep" />
        <h4 className="field-label !mb-2 flex items-center gap-1.5"><Layers size={12} /> Visibility</h4>
        <LayerToggles vis={layers} onChange={(k, v) => { setLayers((s) => ({ ...s, [k]: v })); viewer.current?.setLayer(k, v); }} />
      </div>
    </div>
  );
}

/* ============== column editor ============== */

function ColumnEditor({
  col,
  ci,
  r,
  cab,
  lay,
  ri,
  settings,
  hasDr,
  clipboard,
  setClipboard,
  patchCol,
  patchDoor,
  patchDrawer,
  setRows,
  updateCabinet,
}: {
  col: ColumnSpec;
  ci: number;
  ri: number;
  r: RowSpec;
  cab: Cabinet;
  lay: ReturnType<typeof columnLayout>[number] | undefined;
  settings: Settings;
  hasDr: boolean;
  clipboard: { kind: "column"; col: ColumnSpec } | null;
  setClipboard: (v: { kind: "column"; col: ColumnSpec } | null) => void;
  patchCol: (rid: string, cid: string, patch: Partial<ColumnSpec>) => void;
  patchDoor: (rid: string, cid: string, patch: Partial<DoorSpec>) => void;
  patchDrawer: (rid: string, cid: string, did: string, patch: Partial<DrawerSpec>) => void;
  setRows: (fn: (rows: RowSpec[]) => RowSpec[]) => void;
  updateCabinet: (id: string, fn: (c: Cabinet) => Cabinet) => void;
}) {
  const lang = "en";
  // slide depth auto-picked from THIS cabinet's carcass depth:
  // carcass − 15mm (1.5cm) → nearest available slide that fits, rounding DOWN (never up)
  const autoSlideCm = slideDepthForCabinet(carcassDepth(cab, settings), cab.isKitchen);
  const [showSub, setShowSub] = useState(false);
  void ri;
  // sub-sections are only relevant when the column holds a hidden (inner) drawer
  const hasHidden = !cab.isKitchen && col.drawers.some((d) => d.hidden);
  // when a column is split into sub-rows, the sub-rows own the content
  const isSplit = (col.rows ?? []).length > 0;
  // drawers sit at the bank position (bottom / top / custom); shelves fill the zone left over
  const bank = drawerBank(col, r.h, settings);
  const aboveBank = col.drawerAlign !== "top";
  const shelfZoneH = Math.max(0, aboveBank ? r.h - bank.y - bank.h : bank.y);
  const manualShelfYs = manualShelfPositions(shelfZoneH, col.shelves, col.shelfPositions ?? []);
  const shelfGapNow = col.shelves > 0 ? Math.round(shelfGap(shelfZoneH, col.shelves, settings)) : 0;
  // door W×H (rule F) + auto hinge count (rule E) — same math as the model
  const BH = boxHeight(cab, settings);
  const faceW = !lay || r.columns.length === 1 ? cab.width : columnFaceWidth(cab, lay, settings);
  const leafH = col.door ? (col.door.full ? BH : r.h) : 0;
  const doorDim = col.door ? doorDims(faceW, leafH, col.door, settings) : null;
  const autoHinges = col.door ? effectiveHingeCount(col.door, leafH) : 0;
  // shelves above the rail (rule D) — auto preview count / manual Y list
  const railH = col.railHeight ?? (col.rail === "suits" ? settings.railSuitsH : col.rail === "dresses" ? settings.railDressesH : settings.railDouble1);
  const railMode = col.railShelfMode ?? "auto";
  const autoRailYs = col.railShelf ? railShelfYs({ ...col, railShelfMode: "auto" }, settings, r.h) : [];
  const manualRailCount = Math.max(1, Math.round(col.railShelfCount ?? (col.shelfPositions?.length || 1)));
  const manualRailYs = manualShelfPositions(Math.max(0, r.h - railH), manualRailCount, (col.shelfPositions ?? []).slice(0, manualRailCount));
  return (
    <div className="rounded-lg border border-white/[0.06] bg-ink-850/70 p-2.5">
      <div className="flex items-center gap-2 flex-wrap">
        {r.columns.length > 1 && <Chip tone="cyan">C{ci + 1}</Chip>}
        <label className="flex items-center gap-1 text-[11px] text-ink-400">
          W
          <Num className="!w-[74px] !py-1 !px-2" value={col.width} onChange={(v) => patchCol(r.id, col.id, { width: Math.max(0, v) })} />
        </label>
        <Chip>{Math.round(lay?.w ?? 0)}mm</Chip>
        <select className="inp !w-[112px] !py-1 text-[12px]" value={frontOf(col)} disabled={isSplit} title={isSplit ? "Section contents are managed by its nested rows below" : undefined}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "fixed") {
              patchCol(r.id, col.id, { fixed: true, door: null, drawers: [] });
              updateCabinet(cab.id, (c) => ({ ...c, hasFronts: true }));
            } else if (v === "drawers") patchCol(r.id, col.id, { fixed: false, door: null, drawers: col.drawers.length ? col.drawers : splitDrawers(1, r.h, [], autoSlideCm) });
            else if (v === "open") patchCol(r.id, col.id, { fixed: false, door: null, drawers: [] });
            else {
              // adding a door explicitly enables MDF fronts on this cabinet
              // (rule C — Left / Right / Double / Sliding, material picked below)
              patchCol(r.id, col.id, { fixed: false, door: doorFromFront(v, settings), drawers: [] });
              updateCabinet(cab.id, (c) => ({ ...c, hasFronts: true }));
            }
          }}>
          {FRONTS.map((f) => <option key={f.v} value={f.v}>{f.l}</option>)}
        </select>
        {hasHidden && (
          <button className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:text-amber-200" onClick={() => setShowSub((v) => !v)}>
            {showSub ? <ChevronUp size={12} /> : <ChevronDown size={12} />} {t(lang, "subSection")}{col.sub?.length ? ` (${col.sub.length})` : ""}
          </button>
        )}
        {/* single split control — pick the direction, one click */}
        <div className="inline-flex items-center gap-1 rounded-lg border border-ink-600/70 bg-ink-900/90 p-0.5">
          <span className="px-1.5 text-[10.5px] text-ink-400">Split</span>
          <button
            title="Split this section into stacked rows"
            onClick={() => patchCol(r.id, col.id, (col.rows ?? []).length > 0
              ? { rows: [...(col.rows ?? []), { id: uid(), h: 100, columns: [mkColumn()] }] }
              : splitColumnIntoRows(col, uid))}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-200 transition-all hover:bg-amber-glow hover:text-ink-950"
          >
            <Rows3 size={11} /> by row{col.rows?.length ? ` (${col.rows.length})` : ""}
          </button>
          <button
            title="Split this section into side-by-side columns"
            onClick={() => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, columns: [...x.columns, mkColumn()] } : x)))}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-200 transition-all hover:bg-amber-glow hover:text-ink-950"
          >
            <Columns3 size={11} /> by column
          </button>
        </div>
        {r.columns.length > 1 && (
          <Btn size="sm" variant="danger" onClick={() => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, columns: x.columns.filter((c) => c.id !== col.id) } : x)))}>
            <Trash2 size={11} />
          </Btn>
        )}
        <Btn size="sm" title="Copy this column" onClick={() => setClipboard({ kind: "column", col: { ...col, id: uid() } })}>
          <Copy size={11} />
        </Btn>
        {clipboard && (
          <Btn size="sm" variant="ok" title="Paste column" onClick={() => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, columns: [...x.columns, { ...clipboard.col, id: uid() }] } : x)))}>
            <ClipboardPaste size={11} />
          </Btn>
        )}
      </div>

      {/* shelves can coexist with drawers — shelves on top, drawers below */}
      <div className={`flex items-center gap-2 mt-2 flex-wrap ${isSplit ? "hidden" : ""}`}>
        <label className="flex items-center gap-1.5 text-[11px] text-ink-300">
          {t(lang, "shelves")}
          <Num className="!w-[62px] !py-1 !px-2" value={col.shelves} onChange={(v) => patchCol(r.id, col.id, { shelves: Math.max(0, Math.round(v)) })} />
        </label>
        <Btn size="sm" onClick={() => patchCol(r.id, col.id, { shelves: recommendedShelves(shelfZoneH, settings) })}>{t(lang, "auto")}</Btn>
        {col.shelves > 0 && shelfZoneH > 20 && (
          <Chip tone={shelfGapNow >= settings.shelfGapMin && shelfGapNow <= settings.shelfGapMax ? "green" : "amber"}>
            {t(lang, "gap")} {shelfGapNow}mm
          </Chip>
        )}
        {col.shelves > 0 && <Chip>{(Math.max(0, lay?.w ?? 0) - settings.shelfIncrease).toFixed(0)}mm</Chip>}
        {hasDr && col.shelves > 0 && <Chip tone="cyan">{aboveBank ? "shelves above · drawers below" : "shelves below · drawers top"} · +splitter</Chip>}
      </div>

      {hasDr && (
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10.5px] text-ink-400">Bank position:</span>
            <Seg
              options={[{ v: "bottom", l: "Bottom" }, { v: "top", l: "Top" }, { v: "custom", l: "Custom" }]}
              value={col.drawerAlign ?? "bottom"}
              onChange={(v) => patchCol(r.id, col.id, { drawerAlign: v as ColumnSpec["drawerAlign"] })}
            />
            {(col.drawerAlign ?? "bottom") === "custom" && (
              <Num
                className="!w-[72px] !py-1 !px-2"
                value={col.drawerOffsetY ?? 0}
                onChange={(v) => patchCol(r.id, col.id, { drawerOffsetY: Math.max(0, Math.round(v)) })}
              />
            )}
            <Chip tone={shelfZoneH > 20 ? "green" : "amber"}>
              bank {Math.round(bank.y)}→{Math.round(bank.y + bank.h)}mm{col.shelves > 0 ? ` · shelf zone ${Math.round(shelfZoneH)}mm` : ""}
            </Chip>
          </div>
          <p className="text-[10.5px] text-sky-300/85 leading-snug">
            Slide holes are laid out <b>from the bank bottom</b> — Y offset is measured from the bottom of the drawer bank.
            {cab.isKitchen
              ? " The checked “Last” drawer uses the final-drawer offset; uncheck it to calculate that drawer in the regular sequence."
              : ` Auto: first ${settings.drawerHoleYStart}mm, then +${settings.drawerHoleYStep}mm. You can override it per drawer.`}
          </p>
          {col.drawers.map((d, di) => {
            const effectiveDrawerSettings = drawerSettingsFor(d, settings, cab.isKitchen);
            const boxBackDeduct = d.boxBackDeductOverride ?? effectiveDrawerSettings.drawerBoxBackDeduct;
            const boxDepthFix = d.boxDepthFixOverride ?? effectiveDrawerSettings.drawerBoxDepthFix;
            const duplicateDrawer = () => patchCol(r.id, col.id, { drawers: [...col.drawers, { ...d, id: uid(), frontHeight: d.frontHeight, isLastDrawer: undefined, yOffset: d.yOffset, holePatternX: d.holePatternX ? [...d.holePatternX] : undefined }] });
            return (
            <div key={d.id} className="flex items-center gap-1.5 text-[11px] text-ink-300 flex-wrap">
              <span className="font-mono text-ink-500 w-4">{di + 1}</span>
              <Num className="!w-[72px] !py-1 !px-2" value={d.frontHeight} onChange={(v) => patchDrawer(r.id, col.id, d.id, { frontHeight: v })} />
              {!cab.isKitchen && (
                <label className="flex items-center gap-1 cursor-pointer rounded-md border border-white/[0.07] px-1.5 py-0.5" title="Hidden — inner drawer behind a door">
                  <input type="checkbox" className="chk !h-3 !w-3" checked={d.hidden} onChange={(e) => patchDrawer(r.id, col.id, d.id, { hidden: e.target.checked })} />
                  {t(lang, "hidden")}
                </label>
              )}
              {cab.isKitchen && (
                <label
                  className={`flex items-center gap-1 cursor-pointer rounded-md border px-1.5 py-0.5 ${
                    isLastDrawerSelected(col.drawers, di) ? "border-amber-400/40 bg-amber-400/10 text-amber-200" : "border-white/[0.07]"
                  }`}
                  title="Use the kitchen final-drawer hole offset for this drawer. Selecting it makes other drawers use the regular sequence."
                >
                  <input
                    type="checkbox"
                    className="chk !h-3 !w-3"
                    checked={isLastDrawerSelected(col.drawers, di)}
                    onChange={(e) => patchCol(r.id, col.id, { drawers: selectLastDrawer(col.drawers, d.id, e.target.checked) })}
                  />
                  Last drawer
                </label>
              )}
              <select
                className="inp !w-[86px] !py-1 !px-1.5 text-[11px]"
                value={cab.isKitchen ? autoSlideCm : d.slideDepthCm}
                onChange={(e) => patchDrawer(r.id, col.id, d.id, { slideDepthCm: parseInt(e.target.value) })}
                disabled={cab.isKitchen}
                title={cab.isKitchen ? "Kitchen slide length is automatic from carcass depth (460–500mm: 450mm; over 500mm: 500mm)" : "Slide depth — the X hole pattern follows this depth"}
              >
                {AVAILABLE_DRAWER_DEPTHS.map((cm) => <option key={cm} value={cm}>{cm * 10}mm</option>)}
              </select>
              {/* slide HARDWARE brand → model for THIS drawer. Empty = per-length
                  Settings → Drilling pattern. */}
              {(() => {
                const prof = d.profileId
                  ? settings.drawerProfiles?.find((profile) => profile.id === d.profileId)
                    ?? (d.profileSnapshot?.id === d.profileId ? d.profileSnapshot : resolveDrawerProfile(d.profileId, settings))
                  : undefined;
                const slideLength = Math.round(d.slideDepthCm);
                const lengthKey = String(cab.isKitchen && (slideLength === 45 || slideLength === 50) ? 50 : slideLength);
                const pat = prof
                  ? prof.parametersByLength?.[lengthKey]?.holePatternX ?? prof.holePatterns[lengthKey]
                  : settings.slideHolePatterns?.[lengthKey];
                const opts = selectableDrawerProfiles(settings.drawerProfiles ?? []);
                if (d.profileId && prof && !opts.some((p) => p.id === d.profileId)) opts.push(prof);
                const missing = !!d.profileId && (!pat || !pat.length);
                return (
                  <>
                    <select
                      className={`inp !w-[170px] !py-1 !px-1.5 text-[11px] ${missing ? "!border-amber-400/60" : ""}`}
                      value={d.profileId ?? ""}
                      onChange={(e) =>
                        patchDrawer(r.id, col.id, d.id, assignDrawerProfile(e.target.value, settings))
                      }
                      title={
                        prof
                          ? `${prof.brand} ${prof.model}${prof.verified ? "" : " (UNVERIFIED)"}\n` +
                            `Hole X for ${Math.round(d.slideDepthCm * 10)}mm: ${pat?.length ? pat.join(", ") : "no pattern — falls back to Settings → Drilling"}\n` +
                            (prof.source ? `Source: ${prof.source}\n` : "") +
                            (prof.notes ?? "")
                          : `Legacy Settings drilling table\nHole X for ${Math.round(d.slideDepthCm * 10)}mm: ${pat?.length ? pat.join(", ") : "no pattern"}`
                      }
                    >
                      <option value="">Legacy · Settings drilling table</option>
                      {opts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.brand} · {p.model}{p.verified ? "" : " ⚠"}
                        </option>
                      ))}
                    </select>
                  </>
                );
              })()}
              {cab.isKitchen && <Chip tone="green">Auto {autoSlideCm * 10}mm</Chip>}
              {/* per-drawer slide-hole X override (mm from the front edge,
                  comma-separated) — empty = follow the slide-depth pattern */}
              <input
                key={`${d.id}-hx`}
                type="text"
                className="inp !w-[150px] !py-1 !px-2 font-mono text-[11px]"
                placeholder="auto"
                defaultValue={(d.holePatternX ?? []).join(", ")}
                onBlur={(e) => {
                  const vals = e.target.value.split(/[,\s]+/).map((s) => parseFloat(s)).filter((v) => Number.isFinite(v) && v > 0);
                  patchDrawer(r.id, col.id, d.id, { holePatternX: vals.length ? vals : undefined });
                  e.target.value = vals.length ? vals.join(", ") : "";
                }}
                title={`Custom slide-hole X positions in mm from the front edge (e.g. 39, 71, 167, 263) — empty uses the ${Math.round(d.slideDepthCm * 10)}mm slide pattern`}
              />
              <input
                type="number"
                className="inp !w-[74px] !py-1 !px-1.5 text-[11px]"
                aria-label={`Drawer ${di + 1} box back deduction in millimeters`}
                title={`Per-drawer override. Blank inherits ${boxBackDeduct}mm from the selected slide profile or Settings.`}
                placeholder={String(boxBackDeduct)}
                value={d.boxBackDeductOverride ?? ""}
                onChange={(e) => patchDrawer(r.id, col.id, d.id, { boxBackDeductOverride: e.target.value === "" ? undefined : Math.round(Number(e.target.value)) })}
              />
              <input
                type="number"
                className="inp !w-[74px] !py-1 !px-1.5 text-[11px]"
                aria-label={`Drawer ${di + 1} box depth offset in millimeters`}
                title={`Per-drawer override. Blank inherits ${boxDepthFix}mm from the selected slide profile or Settings.`}
                placeholder={String(boxDepthFix)}
                value={d.boxDepthFixOverride ?? ""}
                onChange={(e) => patchDrawer(r.id, col.id, d.id, { boxDepthFixOverride: e.target.value === "" ? undefined : Math.round(Number(e.target.value)) })}
              />
              {/* MDF fronts are opt-in for EVERY drawer (hidden or not) */}
              <label
                className={`flex items-center gap-1 cursor-pointer rounded-md border px-1.5 py-0.5 ${
                  d.frontMdf ? "border-amber-400/40 bg-amber-400/10 text-amber-200" : "border-white/[0.07]"
                }`}
                title={`No MDF front is generated unless enabled · inlaid ${settings.hiddenFrontInset}mm inside`}
              >
                <input
                  type="checkbox"
                  className="chk !h-3 !w-3"
                  checked={!!d.frontMdf}
                  onChange={(e) => patchDrawer(r.id, col.id, d.id, { frontMdf: e.target.checked })}
                />
                Front MDF
              </label>
              <Btn size="sm" title="Duplicate this drawer" onClick={duplicateDrawer}><Copy size={11} /></Btn>
              <Btn size="sm" variant="danger" onClick={() => patchCol(r.id, col.id, { drawers: col.drawers.filter((x) => x.id !== d.id) })}><Trash2 size={11} /></Btn>
            </div>
            );
          })}
          <div className="flex items-center justify-between pt-0.5 gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <Btn size="sm" title="Add another drawer and keep the current bank balanced" onClick={() => patchCol(r.id, col.id, { drawers: splitDrawers(col.drawers.length + 1, r.h, col.drawers, autoSlideCm) })}>
                <Plus size={11} /> {t(lang, "drawer")}
              </Btn>
              <Btn
                size="sm"
                title="Duplicate the drawer above"
                onClick={() => {
                  const source = col.drawers[col.drawers.length - 1];
                  if (!source) return;
                  patchCol(r.id, col.id, {
                    drawers: [
                      ...col.drawers,
                      {
                        ...source,
                        id: uid(),
                        frontHeight: source.frontHeight,
                        isLastDrawer: undefined,
                        yOffset: source.yOffset,
                        holePatternX: source.holePatternX ? [...source.holePatternX] : undefined,
                        profileSnapshot: source.profileSnapshot ? { ...source.profileSnapshot } : undefined,
                      },
                    ],
                  });
                }}
              >
                <Copy size={11} /> duplicate
              </Btn>
            </div>
            <Btn size="sm" title="Divide the row height equally" onClick={() => patchCol(r.id, col.id, { drawers: splitDrawers(col.drawers.length, r.h, col.drawers, autoSlideCm) })}>
              <ArrowDownUp size={11} /> {t(lang, "even")}
            </Btn>
            <Btn size="sm" title="Reset drawer heights to the current section size" onClick={() => patchCol(r.id, col.id, { drawers: col.drawers.map((d, index) => ({ ...d, frontHeight: Math.max(40, Math.round(r.h / Math.max(1, col.drawers.length || 1))), id: index === 0 ? d.id : uid() })) })}>
              <RefreshCw size={11} /> reset
            </Btn>
            <Chip tone={Math.abs(col.drawers.reduce((a, d) => a + d.frontHeight, 0) - r.h) < 20 ? "green" : "amber"}>
              {t(lang, "sum")} {Math.round(col.drawers.reduce((a, d) => a + d.frontHeight, 0))}/{Math.round(r.h)}
            </Chip>
          </div>
        </div>
      )}

      {/* ---- shelf placement (auto even gap · or manual Y) + hanging rail ---- */}
      {col.shelves > 0 && (
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10.5px] text-ink-400">Shelves:</span>
            <Seg
              options={[{ v: "auto", l: "Auto" }, { v: "manual", l: "Manual Y" }]}
              value={col.shelfMode ?? "auto"}
              onChange={(v) =>
                patchCol(r.id, col.id, {
                  shelfMode: v as ColumnSpec["shelfMode"],
                  shelfPositions:
                    v === "manual"
                      ? manualShelfPositions(shelfZoneH, col.shelves, col.shelfPositions ?? [])
                      : col.shelfPositions ?? [],
                })
              }
            />
            <Chip tone="green">{col.shelves > 1 ? `${col.shelves} shelves` : "1 shelf"} · zone {Math.round(shelfZoneH)}mm</Chip>
          </div>
          {(col.shelfMode ?? "auto") === "manual" && (
            <div className="space-y-1">
              {manualShelfYs.slice(0, col.shelves).map((y, yi) => (
                <div key={yi} className="flex items-center gap-1.5 text-[11px] text-ink-300">
                  <span className="font-mono text-ink-500 w-4">{yi + 1}</span>
                  <Num
                    className="!w-[72px] !py-1 !px-2"
                    value={y}
                    onChange={(v) => {
                      const arr = manualShelfPositions(shelfZoneH, col.shelves, col.shelfPositions ?? []);
                      arr[yi] = Math.max(0, Math.min(Math.round(v), Math.round(shelfZoneH)));
                      patchCol(r.id, col.id, { shelfPositions: arr });
                    }}
                  />
                  <span className="text-ink-500">mm from bottom</span>
                  <span className="text-[9.5px] text-ink-600" title="Y is measured to the CENTER of the middle shelf-pin hole (the row of 3 holes)">(Y = middle hole center)</span>
                  <Btn size="sm" variant="ghost" title="Place at top" onClick={() => {
                    const arr = manualShelfPositions(shelfZoneH, col.shelves, col.shelfPositions ?? []);
                    arr[yi] = Math.round(shelfZoneH);
                    patchCol(r.id, col.id, { shelfPositions: arr });
                  }}>▲ top</Btn>
                  <Btn size="sm" variant="ghost" title="Place at bottom" onClick={() => {
                    const arr = manualShelfPositions(shelfZoneH, col.shelves, col.shelfPositions ?? []);
                    arr[yi] = 0;
                    patchCol(r.id, col.id, { shelfPositions: arr });
                  }}>▼ bottom</Btn>
                </div>
              ))}
              <p className="text-[10.5px] text-sky-300/85 leading-snug">
                Type the Y of each shelf in mm measured from the <b>bottom of this section</b>. Pin holes are drilled at each Y
                (2 columns × {Math.max(1, Math.round(settings.shelfHolesPerSide))} pins per side, {settings.shelfHoleSpacing}mm apart).
              </p>
            </div>
          )}
        </div>
      )}

      {/* ---- decorative MDF back panel (niche back) ---- */}
      <div className="mt-2 flex items-center gap-2 flex-wrap">
        <span className="text-[10.5px] text-ink-400">Niche back:</span>
        <Seg
          options={[{ v: "off", l: "Off" }, { v: "on", l: "MDF back" }]}
          value={col.mdfBack ? "on" : "off"}
          onChange={(v) => patchCol(r.id, col.id, { mdfBack: v === "on" })}
        />
        {col.mdfBack && (
          <>
            <Num
              className="!w-[72px] !py-1 !px-2"
              value={col.mdfBackThk || settings.mdfThk}
              onChange={(v) => patchCol(r.id, col.id, { mdfBackThk: Math.max(6, Math.round(v)) })}
            />
            <span className="text-[10.5px] text-ink-400">mm thk</span>
            <Chip tone="amber">real MDF part · in front of the back panel</Chip>
          </>
        )}
      </div>

      {/* ---- hanging rail (suits / dresses) ---- */}
      <div className="mt-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10.5px] text-ink-400">Hanging:</span>
          <Seg
            options={[{ v: "off", l: "Off" }, { v: "suits", l: "Suits" }, { v: "dresses", l: "Dresses" }, { v: "double", l: "Double" }]}
            value={col.rail ?? "off"}
            onChange={(v) => patchCol(r.id, col.id, { rail: v as ColumnSpec["rail"] })}
          />
          {col.rail && col.rail !== "off" && (
            <>
              <Chip tone="amber">
                {col.rail === "suits" ? `suits rail` : col.rail === "dresses" ? `dresses rail` : `double rail`}
              </Chip>
              <Num
                className="!w-[86px] !py-1 !px-2"
                value={col.railHeight ?? (col.rail === "dresses" ? settings.railDressesH : settings.railSuitsH)}
                onChange={(v) => patchCol(r.id, col.id, { railHeight: Math.max(0, Math.round(v)) })}
              />
              <span className="text-[10.5px] text-ink-400">mm height</span>
              <label className="flex items-center gap-1.5 cursor-pointer rounded-md border border-white/10 px-2 py-1 text-[11px]" title="Add shelves directly above the rail — Auto: max count with every gap ≥ the min gap from Settings; Manual: exact Y positions">
                <input type="checkbox" className="chk !h-3 !w-3" checked={!!col.railShelf} onChange={(e) => patchCol(r.id, col.id, { railShelf: e.target.checked })} />
                <span className={col.railShelf ? "text-amber-200" : "text-ink-300"}>Shelf above</span>
              </label>
              {!!col.railShelf && (
                <>
                  <Seg
                    options={[{ v: "auto", l: "Auto" }, { v: "manual", l: "Manual Y" }]}
                    value={railMode}
                    onChange={(v) => patchCol(r.id, col.id, { railShelfMode: v as "auto" | "manual" })}
                  />
                  {railMode === "auto" ? (
                    <Chip tone="green">
                      auto: {autoRailYs.length} shelf{autoRailYs.length === 1 ? "" : "s"} · gaps ≥ {settings.railShelfMinGap}mm
                    </Chip>
                  ) : (
                    <>
                      <span title="Number of shelves above the rail (manual mode)" className="inline-flex">
                        <Num
                          className="!w-[58px] !py-1 !px-2"
                          min={1}
                          max={10}
                          value={manualRailCount}
                          onChange={(v) => {
                            const n = Math.max(1, Math.round(v));
                            const prev = (col.shelfPositions ?? []).slice(0, manualRailCount);
                            const space = Math.max(0, r.h - railH);
                            patchCol(r.id, col.id, {
                              railShelfCount: n,
                              shelfPositions: Array.from({ length: n }, (_, k) => prev[k] ?? railH + (space * (k + 1)) / (n + 1)),
                            });
                          }}
                        />
                      </span>
                      <span className="text-[10.5px] text-ink-400">shelves</span>
                    </>
                  )}
                </>
              )}
              {railMode === "manual" && !!col.railShelf && (
                <div className="w-full pl-5 space-y-1">
                  {manualRailYs.map((y, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-ink-500 w-8">Y{i + 1}</span>
                      <Num
                        className="!w-[74px] !py-0.5 !px-2"
                        min={0}
                        value={Math.round(y)}
                        onChange={(v) =>
                          patchCol(r.id, col.id, {
                            shelfPositions: manualRailYs.map((yy, k) => (k === i ? Math.max(0, Math.round(v)) : yy)),
                          })
                        }
                      />
                      <span className="text-[10px] text-ink-400">
                        mm from bottom · gap {Math.round(y - (i === 0 ? railH : manualRailYs[i - 1]))}mm
                        {Math.round(y - (i === 0 ? railH : manualRailYs[i - 1])) < settings.railShelfMinGap ? (
                          <span className="text-red-300/90"> (tight)</span>
                        ) : null}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {col.door && !hasDr && (
        <div className="mt-2 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Seg options={[{ v: "overlay", l: "Overlay" }, { v: "inset", l: "Inset" }]} value={col.door.style} onChange={(v) => patchDoor(r.id, col.id, { style: v as DoorSpec["style"] })} />
            {col.door.type === "single" && (
              <Seg options={[{ v: "left", l: "Hinge L" }, { v: "right", l: "Hinge R" }]} value={col.door.swing} onChange={(v) => patchDoor(r.id, col.id, { swing: v as DoorSpec["swing"] })} />
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Seg
              options={[{ v: "mdf", l: "MDF" }, { v: "poly", l: "Plywood" }, { v: "glass", l: "Glass / Alu" }]}
              value={col.door.material}
              onChange={(v) => patchDoor(r.id, col.id, { material: v as DoorSpec["material"] })}
            />
            {col.door.material === "mdf" && (
              <Seg
                options={[{ v: "white", l: "White" }, { v: "oak", l: "Oak" }]}
                value={col.door.finish ?? settings.mdfFinish ?? "white"}
                onChange={(v) => patchDoor(r.id, col.id, { finish: v as DoorSpec["finish"] })}
              />
            )}
            {/* MDF thickness comes from the system defaults — no manual override */}
            <Chip>{col.door.material === "glass" ? "Glass + aluminum — no cut part" : col.door.material === "mdf" ? `MDF ${settings.mdfThk}mm` : `Plywood ${settings.bodyThk}mm`}</Chip>
            {col.door.type !== "sliding" && (
              <select className="inp !w-[170px] !py-1 text-[11px]" value={col.door.hingeBrand} onChange={(e) => patchDoor(r.id, col.id, { hingeBrand: e.target.value })}>
                {HINGE_BRANDS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10.5px] text-ink-400">W×H auto:</span>
            <span title="Computed door size — width from the column opening, height from the section">
              <Chip tone="cyan">{doorDim ? `${doorDim.count === 2 ? `2× ` : ""}${Math.round(doorDim.wAuto)} × ${Math.round(doorDim.hAuto)}mm` : "—"}</Chip>
            </span>
            <span className="text-[10.5px] text-ink-400">Actual:</span>
            <Chip tone="amber">{doorDim ? `${Math.round(doorDim.w)} × ${Math.round(doorDim.h)}mm${(col.door.wOverride||col.door.hOverride)?" (override)":" (auto)"}` : "—"}</Chip>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10.5px] text-ink-400">Override W:</span>
            <Num className="!w-[74px] !py-1 !px-2" min={0} value={col.door.wOverride ?? 0} onChange={(v)=> patchDoor(r.id,col.id,{ wOverride: v>0? Math.round(v): undefined })} />
            <span className="text-[10.5px] text-ink-400">H:</span>
            <Num
              className="!w-[74px] !py-1 !px-2"
              min={0}
              value={col.door.hOverride ?? 0}
              onChange={(v) => patchDoor(r.id, col.id, { hOverride: v > 0 ? Math.round(v) : undefined })}
            />
            <span className="text-[10px] text-ink-500">mm · 0 = auto</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10.5px] text-ink-400">Hinges:</span>
            <select
              className="inp !w-[86px] !py-1 !px-1.5 text-[11px]"
              title="Number of universal 35mm hinges — Auto: <900→2 · 900-1799→3 · 1800-2399→4 · 2400-2999→5 · ≥3000→6. Cups 140mm from top & bottom."
              value={col.door.hingeCount ?? ""}
              onChange={(e) => patchDoor(r.id, col.id, { hingeCount: e.target.value ? Number(e.target.value) : undefined })}
            >
              <option value="">Auto</option>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
            <Chip tone={col.door.hingeCount ? "cyan" : "green"}>
              {col.door.hingeCount ? `${col.door.hingeCount} hinges · manual` : `Auto — ${autoHinges} hinges`}
            </Chip>
            {col.door.material === "mdf" && (
              <Chip tone={(col.door.finish ?? settings.mdfFinish ?? "white") === "oak" ? "amber" : "slate"}>
                {(col.door.finish ?? settings.mdfFinish ?? "white") === "oak" ? "oak · banded" : "white · no banding"}
              </Chip>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <label
              className="flex items-center gap-1.5 cursor-pointer rounded-md border px-2 py-1 text-[11px]"
              title="One long door spanning the WHOLE cabinet height (all rows / all stacked boxes) instead of just this row"
            >
              <input type="checkbox" className="chk !h-3 !w-3" checked={!!col.door.full} onChange={(e) => patchDoor(r.id, col.id, { full: e.target.checked })} />
              <span className={col.door.full ? "text-amber-200" : "text-ink-300"}>Full height</span>
            </label>
            {col.door.full && (
              <Chip tone="amber">spans the whole cabinet — one long door part{stackOn(cab) ? " across all boxes" : ""}</Chip>
            )}
          </div>
        </div>
      )}

      {/* column → row split: stacked sub-rows, each splittable into columns again */}
      {(col.rows ?? []).length > 0 && (
        <div className="mt-2.5 rounded-md border border-cyan-400/25 bg-cyan-400/[0.05] p-2 space-y-1.5">
          <div className="flex items-center gap-2">
            <Chip tone="cyan">column → rows</Chip>
            <span className="text-[10.5px] text-ink-400">heights are relative shares of this column</span>
          </div>
          {(col.rows ?? []).map((sr, sri) => {
            const setSubRows = (fn: (rows: RowSpec[]) => RowSpec[]) => patchCol(r.id, col.id, { rows: fn(col.rows ?? []) });
            return (
              <div key={sr.id} className="rounded border border-white/[0.06] bg-ink-850/70 p-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10.5px] text-ink-500 w-9">R{sri + 1}</span>
                  <Num
                    className="!w-[70px] !py-1 !px-2"
                    value={sr.h}
                    onChange={(v) => setSubRows((rs) => rs.map((x) => (x.id === sr.id ? { ...x, h: Math.max(1, v) } : x)))}
                  />
                  <Btn
                    size="sm"
                    title="Split this sub-row into columns"
                    onClick={() => setSubRows((rs) => rs.map((x) => (x.id === sr.id ? { ...x, columns: [...x.columns, mkColumn()] } : x)))}
                  >
                    <Columns3 size={11} /> col
                  </Btn>
                  <Chip>{sr.columns.length} col</Chip>
                  <Btn size="sm" variant="danger" className="ml-auto" onClick={() => setSubRows((rs) => rs.filter((x) => x.id !== sr.id))}>
                    <Trash2 size={10} />
                  </Btn>
                </div>
                <div className="mt-1.5 space-y-1">
                  {sr.columns.map((sc, sci) => {
                    const patchSubCol = (patch: Partial<ColumnSpec>) =>
                      setSubRows((rs) =>
                        rs.map((x) => (x.id === sr.id ? { ...x, columns: x.columns.map((y) => (y.id === sc.id ? { ...y, ...patch } : y)) } : x)),
                      );
                    const k = sc.fixed ? "fixed" : sc.drawers.length > 0 ? "drawers" : sc.door ? "door" : sc.shelves > 0 ? "shelves" : "open";
                    return (
                      <div key={sc.id} className="flex items-center gap-1.5 text-[11px] text-ink-300 flex-wrap">
                        <span className="font-mono text-ink-500 w-8">C{sci + 1}</span>
                        <Num className="!w-[62px] !py-1 !px-2" value={sc.width} onChange={(v) => patchSubCol({ width: Math.max(0, v) })} />
                        <select
                          className="inp !w-[100px] !py-1 !px-1.5 text-[11px]"
                          value={k}
                          onChange={(e) => {
                            const v = e.target.value;
                            if (v === "open") patchSubCol({ fixed: false, door: null, drawers: [], shelves: 0 });
                            else if (v === "shelves") patchSubCol({ fixed: false, door: null, drawers: [], shelves: 1 });
                            else if (v === "drawers") patchSubCol({ fixed: false, door: null, shelves: 0, drawers: [mkDrawer(180, { slideDepthCm: autoSlideCm })] });
                            else if (v === "fixed") patchSubCol({ fixed: true, door: null, drawers: [], shelves: 0 });
                            else patchSubCol({ fixed: false, drawers: [], door: mkDoor("single", { mdfThk: settings.mdfThk }) });
                          }}
                        >
                          <option value="open">None (empty)</option>
                          <option value="shelves">Shelves</option>
                          <option value="drawers">Drawer</option>
                          <option value="door">Door</option>
                          <option value="fixed">Fixed</option>
                        </select>
                        {k === "shelves" && (
                          <Num className="!w-[52px] !py-1 !px-2" value={sc.shelves} onChange={(v) => patchSubCol({ shelves: Math.max(0, Math.round(v)) })} />
                        )}
                        {sr.columns.length > 1 && (
                          <Btn
                            size="sm"
                            variant="danger"
                            onClick={() => setSubRows((rs) => rs.map((x) => (x.id === sr.id ? { ...x, columns: x.columns.filter((y) => y.id !== sc.id) } : x)))}
                          >
                            <Trash2 size={10} />
                          </Btn>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* hidden drawer → splitter above it, then empty space or shelves */}
      {hasHidden && (
        <div className="mt-2 rounded-md border border-cyan-400/25 bg-cyan-400/[0.05] p-2 space-y-1.5">
          <label className="flex items-center gap-1.5 text-[11px] text-ink-200 cursor-pointer">
            <input
              type="checkbox"
              className="chk !h-3.5 !w-3.5"
              checked={!!col.splitter}
              onChange={(e) => patchCol(r.id, col.id, { splitter: e.target.checked, splitterShelves: e.target.checked ? col.splitterShelves ?? 0 : 0 })}
            />
            Splitter above the drawer
          </label>
          {col.splitter && (
            <div className="flex items-center gap-2 flex-wrap pl-5">
              <span className="text-[10.5px] text-ink-400">Space above:</span>
              <Seg
                options={[{ v: "none", l: "None (empty)" }, { v: "shelves", l: "Shelves" }]}
                value={(col.splitterShelves ?? 0) > 0 ? "shelves" : "none"}
                onChange={(v) => patchCol(r.id, col.id, { splitterShelves: v === "shelves" ? Math.max(1, col.splitterShelves ?? 1) : 0 })}
              />
              {(col.splitterShelves ?? 0) > 0 && (
                <Num
                  className="!w-[58px] !py-1 !px-2"
                  value={col.splitterShelves ?? 1}
                  onChange={(v) => patchCol(r.id, col.id, { splitterShelves: Math.max(1, Math.round(v)) })}
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* hidden drawer → the inner box sits inside the cabinet, so an MDF door can cover it */}
      {hasHidden && (
        <div className="mt-2 flex items-center gap-2 flex-wrap rounded-md border border-amber-400/25 bg-amber-400/[0.06] p-2">
          <span className="text-[10.5px] text-amber-200/90">{t(lang, "hidden")} → {t(lang, "door")}</span>
          <select
            className="inp !w-[128px] !py-1 !px-1.5 text-[11px]"
            value={col.door ? frontOf(col) : "open"}
            onChange={(e) => {
              const v = e.target.value;
              patchCol(r.id, col.id, { door: v === "open" ? null : { ...doorFromFront(v, settings), material: "mdf" } });
            }}
          >
            {HIDDEN_DOORS.map((o) => (
              <option key={o.v} value={o.v}>{o.l}</option>
            ))}
          </select>
          {col.door && <Chip tone="green">MDF {settings.mdfThk}mm</Chip>}
        </div>
      )}

      {/* sub-sections — drawers / shelves / fixed panels (no doors) */}
      {showSub && (
        <div className="mt-2.5 rounded-md border border-white/[0.05] bg-ink-900/60 p-2 space-y-1.5">
          <p className="text-[10.5px] text-ink-400">{t(lang, "subHint")}</p>
          {(col.sub ?? []).map((sub, si) => {
            const setSub = (patch: Partial<ColumnSpec>) =>
              patchCol(r.id, col.id, { sub: (col.sub ?? []).map((x) => (x.id === sub.id ? { ...x, ...patch } : x)) });
            const kind = sub.fixed ? "fixed" : sub.drawers.length > 0 ? "drawers" : sub.shelves > 0 ? "shelves" : "open";
            return (
              <div key={sub.id} className="rounded border border-white/[0.05] bg-ink-850/70 p-1.5">
                <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
                  <span className="font-mono text-ink-500 w-9">C{ci + 1}.{si + 1}</span>
                  <select
                    className="inp !w-[104px] !py-1 !px-1.5 text-[11px]"
                    value={kind}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "open") setSub({ fixed: false, door: null, drawers: [], shelves: 0 });
                      else if (v === "shelves") setSub({ fixed: false, door: null, drawers: [], shelves: 1 });
                      else if (v === "drawers") setSub({ fixed: false, door: null, shelves: 0, drawers: [mkDrawer(Math.max(120, Math.round(r.h / Math.max(1, (col.sub ?? []).length))), { slideDepthCm: autoSlideCm })] });
                      else setSub({ fixed: true, door: null, drawers: [], shelves: 0 });
                    }}
                  >
                    <option value="open">{t(lang, "open")}</option>
                    <option value="shelves">{t(lang, "shelves")}</option>
                    <option value="drawers">{t(lang, "drawers")}</option>
                    <option value="fixed">{t(lang, "fixed")}</option>
                  </select>
                  {kind === "shelves" && (
                    <>
                      <Num className="!w-[58px] !py-1 !px-2" value={sub.shelves} onChange={(v) => setSub({ shelves: Math.max(0, Math.round(v)) })} />
                      <Btn
                        size="sm"
                        title="Auto shelf count for this sub-section"
                        onClick={() => setSub({ shelves: recommendedShelves(r.h / Math.max(1, (col.sub ?? []).length), settings) })}
                      >
                        {t(lang, "auto")}
                      </Btn>
                      <Chip>
                        {t(lang, "gap")}{" "}
                        {Math.round(shelfGap(r.h / Math.max(1, (col.sub ?? []).length), Math.max(1, sub.shelves), settings))}mm
                      </Chip>
                      <Chip>{Math.round(Math.max(0, (lay?.w ?? 0) - settings.shelfIncrease))}mm</Chip>
                    </>
                  )}
                  <Btn size="sm" variant="danger" className="ml-auto" onClick={() => patchCol(r.id, col.id, { sub: (col.sub ?? []).filter((x) => x.id !== sub.id) })}>
                    <Trash2 size={10} />
                  </Btn>
                </div>
                {kind === "drawers" && (
                  <div className="mt-1.5 space-y-1">
                    {sub.drawers.map((d, di) => (
                      <div key={d.id} className="flex items-center gap-1.5 text-[11px] text-ink-300">
                        <span className="font-mono text-ink-500 w-4">{di + 1}</span>
                        <Num className="!w-[70px] !py-1 !px-2" value={d.frontHeight} onChange={(v) => setSub({ drawers: sub.drawers.map((x) => (x.id === d.id ? { ...x, frontHeight: v } : x)) })} />
                        {!cab.isKitchen && (
                          <label className="flex items-center gap-1 cursor-pointer rounded-md border border-white/[0.07] px-1.5 py-0.5">
                            <input type="checkbox" className="chk !h-3 !w-3" checked={d.hidden} onChange={(e) => setSub({ drawers: sub.drawers.map((x) => (x.id === d.id ? { ...x, hidden: e.target.checked } : x)) })} />
                            {t(lang, "hidden")}
                          </label>
                        )}
                        {cab.isKitchen && (
                          <label
                            className={`flex items-center gap-1 cursor-pointer rounded-md border px-1.5 py-0.5 ${
                              isLastDrawerSelected(sub.drawers, di) ? "border-amber-400/40 bg-amber-400/10 text-amber-200" : "border-white/[0.07]"
                            }`}
                            title="Use the kitchen final-drawer hole offset for this drawer. Selecting it makes other drawers use the regular sequence."
                          >
                            <input
                              type="checkbox"
                              className="chk !h-3 !w-3"
                              checked={isLastDrawerSelected(sub.drawers, di)}
                              onChange={(e) => setSub({ drawers: selectLastDrawer(sub.drawers, d.id, e.target.checked) })}
                            />
                            Last drawer
                          </label>
                        )}
                        <select
                          className="inp !w-[80px] !py-1 !px-1.5 text-[11px]"
                          value={cab.isKitchen ? autoSlideCm : d.slideDepthCm}
                          onChange={(e) => setSub({ drawers: sub.drawers.map((x) => (x.id === d.id ? { ...x, slideDepthCm: parseInt(e.target.value) } : x)) })}
                          disabled={cab.isKitchen}
                          title={cab.isKitchen ? "Kitchen slide length is automatic from carcass depth (460–500mm: 450mm; over 500mm: 500mm)" : "Slide depth — the X hole pattern follows this depth"}
                        >
                          {AVAILABLE_DRAWER_DEPTHS.map((cm) => <option key={cm} value={cm}>{cm * 10}mm</option>)}
                        </select>
                        <label
                          className={`flex items-center gap-1 cursor-pointer rounded-md border px-1.5 py-0.5 ${
                            d.frontMdf ? "border-amber-400/40 bg-amber-400/10 text-amber-200" : "border-white/[0.07]"
                          }`}
                          title="No MDF front unless enabled"
                        >
                          <input
                            type="checkbox"
                            className="chk !h-3 !w-3"
                            checked={!!d.frontMdf}
                            onChange={(e) => setSub({ drawers: sub.drawers.map((x) => (x.id === d.id ? { ...x, frontMdf: e.target.checked } : x)) })}
                          />
                          Front MDF
                        </label>
                        <Btn size="sm" variant="danger" onClick={() => setSub({ drawers: sub.drawers.filter((x) => x.id !== d.id) })}><Trash2 size={10} /></Btn>
                      </div>
                    ))}
                    <Btn size="sm" onClick={() => setSub({ drawers: [...sub.drawers, mkDrawer(sub.drawers.at(-1)?.frontHeight ?? 180, { slideDepthCm: autoSlideCm })] })}>
                      <Plus size={10} /> {t(lang, "drawer")}
                    </Btn>
                  </div>
                )}
              </div>
            );
          })}
          <Btn size="sm" onClick={() => patchCol(r.id, col.id, { sub: [...(col.sub ?? []), mkColumn({ shelves: 1 })] })}>
            <Plus size={11} /> {t(lang, "addSub")}
          </Btn>
        </div>
      )}
    </div>
  );
}
