import { useEffect, useMemo, useRef, useState } from "react";
import { CornerUpRight, Crosshair, FileSpreadsheet, Download, Move, Plus, Minus, RotateCcw, RotateCw, Trash2, Pencil, Wrench, Play, Pause, ChevronDown, ChevronUp } from "lucide-react";
import type { Cabinet, CabinetCutout, HoleKind, PanelItem, Part, Settings, ToolpathValidationRecord } from "../types";
import { HOLE_COLOR, MATERIAL_LABEL } from "../types";
import { allParts, drillOps, generateCabinetParts, glassDoorRefs, type GrainOverrides, type RotationOverrides } from "../lib/model";
import { download, downloadRaw, drillingCsv } from "../lib/export";
import { Btn, Chip, Empty, Stat } from "../components/ui";
import { useDebounced } from "../lib/useDebounced";
import { uid } from "../lib/defaults";
import { alignedCutoutFits, alignedCutoutPosition, type CutoutHorizontalAlign, type CutoutVerticalAlign } from "../lib/cutouts";
import { estimatePartToolpath, formatEstimate, generateToolpaths, relativeDifferencePercent, toolpathGeometrySignature, validateToolpathSetup, type Toolpath, type ToolpathSetup, type WorkOrigin } from "../lib/toolpath";
import { cncProgramExtension, cncProgramFormatLabel, generateCncProgram } from "../lib/gcode";

export function DrillTab({
  cabinets,
  settings,
  setSettings,
  grain = {},
  panels = [],
  rotation = {},
  updateCabinet,
  focusCabinetId = null,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  setSettings: (settings: Settings) => void;
  grain?: GrainOverrides;
  panels?: PanelItem[];
  rotation?: RotationOverrides;
  updateCabinet: (id: string, fn: (cabinet: Cabinet) => Cabinet) => void;
  focusCabinetId?: string | null;
}) {
  const dCabinets = useDebounced(cabinets, 180);
  const dSettings = useDebounced(settings, 180);
  // cut parts with holes/grooves + glass-door REFERENCE entries (rule H —
  // dashed "not drilled"; never in the CSV). Cut-list manual 90° rotations
  // are included, so the coordinates match the nested DXF exactly.
  const parts = useMemo(
    () =>
      allParts(dCabinets, dSettings, grain, panels, rotation)
        .filter((p) => p.holes.length > 0 || p.grooves.length > 0 || (p.cutouts?.length ?? 0) > 0)
        .concat(glassDoorRefs(dCabinets, dSettings).filter((p) => p.holes.length > 0)),
    [dCabinets, dSettings, grain, panels, rotation]
  );
  const ops = useMemo(() => drillOps(dCabinets, dSettings, grain, panels, rotation), [dCabinets, dSettings, grain, panels, rotation]);
  const [sel, setSel] = useState(0);
  /** cabinet filter (rule G) — "all" or a single cabinet id */
  const [cabSel, setCabSel] = useState("all");
  /** selection by part identity — editing cabinets reorders the list but the
   * preview keeps showing the SAME part (index is only a keyboard-nav fallback). */
  const [selKey, setSelKey] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [dimMode, setDimMode] = useState<"chain" | "datum">("datum");
  const [grid32, setGrid32] = useState(false);
  const [toolpathExpanded, setToolpathExpanded] = useState(false);
  const [cutoutExpanded, setCutoutExpanded] = useState(true);
  /** hidden hole kinds in the preview (filters rebuild the dimension chains) */
  const [hide, setHide] = useState<HoleKind[]>([]);
  const [showGrooves, setShowGrooves] = useState(true);
  const [cutoutCabinetId, setCutoutCabinetId] = useState(cabinets[0]?.id ?? "");
  const [cutoutTargetKey, setCutoutTargetKey] = useState("");
  const [cutoutShape, setCutoutShape] = useState<"rect" | "circle">("rect");
  const [cutoutX, setCutoutX] = useState(50);
  const [cutoutY, setCutoutY] = useState(50);
  const [cutoutWidth, setCutoutWidth] = useState(100);
  const [cutoutHeight, setCutoutHeight] = useState(100);
  const [cutoutDiameter, setCutoutDiameter] = useState(80);
  const [cutoutLabel, setCutoutLabel] = useState("");
  const [editingCutoutId, setEditingCutoutId] = useState<string | null>(null);
  const [cutoutHorizontalAlign, setCutoutHorizontalAlign] = useState<CutoutHorizontalAlign>("manual");
  const [cutoutVerticalAlign, setCutoutVerticalAlign] = useState<CutoutVerticalAlign>("manual");
  const [cutoutInset, setCutoutInset] = useState(25);
  useEffect(() => {
    if (cabinets.length > 0 && !cabinets.some((cabinet) => cabinet.id === cutoutCabinetId)) {
      setCutoutCabinetId(cabinets[0].id);
      setCutoutTargetKey("");
      setEditingCutoutId(null);
    }
  }, [cabinets, cutoutCabinetId]);
  useEffect(() => {
    if (!focusCabinetId || !cabinets.some((cabinet) => cabinet.id === focusCabinetId)) return;
    setCutoutCabinetId(focusCabinetId);
    setCabSel(focusCabinetId);
    setCutoutTargetKey("");
    setEditingCutoutId(null);
  }, [cabinets, focusCabinetId]);
  const partKey = (p: Part) => `${p.cabId}|${p.cabName}|${p.name}`;
  const cutoutCabinet = cabinets.find((cabinet) => cabinet.id === cutoutCabinetId) ?? cabinets[0] ?? null;
  const cutoutTargets = useMemo(() => {
    if (!cutoutCabinet) return [];
    const seen = new Set<string>();
    return generateCabinetParts(cutoutCabinet, settings)
      .filter((part) => part.material !== "glass")
      .filter((part) => {
        const key = JSON.stringify([part.name, part.w, part.h]);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [cutoutCabinet, settings]);
  const targetKey = (part: Pick<Part, "name" | "w" | "h">) => JSON.stringify([part.name, part.w, part.h]);
  const cutoutTarget = cutoutTargets.find((part) => targetKey(part) === cutoutTargetKey) ?? cutoutTargets[0] ?? null;
  const cutoutPosition = alignedCutoutPosition({
    panelW: cutoutTarget?.w ?? 0,
    panelH: cutoutTarget?.h ?? 0,
    shape: cutoutShape,
    width: cutoutWidth,
    height: cutoutHeight,
    diameter: cutoutDiameter,
    inset: cutoutInset,
    x: cutoutX,
    y: cutoutY,
    horizontal: cutoutHorizontalAlign,
    vertical: cutoutVerticalAlign,
  });
  const cutoutPositionFits = !!cutoutTarget && alignedCutoutFits({
    panelW: cutoutTarget.w,
    panelH: cutoutTarget.h,
    shape: cutoutShape,
    width: cutoutWidth,
    height: cutoutHeight,
    diameter: cutoutDiameter,
    inset: cutoutInset,
    x: cutoutX,
    y: cutoutY,
    horizontal: cutoutHorizontalAlign,
    vertical: cutoutVerticalAlign,
  });
  const cutoutFormValid =
    Number.isFinite(cutoutPosition.x) &&
    Number.isFinite(cutoutPosition.y) &&
    cutoutPositionFits &&
    (cutoutShape === "circle"
      ? Number.isFinite(cutoutDiameter) && cutoutDiameter > 0
      : Number.isFinite(cutoutWidth) && cutoutWidth > 0 && Number.isFinite(cutoutHeight) && cutoutHeight > 0) &&
    Number.isFinite(cutoutInset) &&
    cutoutInset >= 0;

  if (cabinets.length === 0) {
    return (
      <div className="card p-4 anim-rise">
        <Empty title="No drilling data" sub="Drilling operations appear once cabinets exist: 32mm shelf pins, hinge cups, slide holes and drawer grooves." icon={<Crosshair size={26} />} />
      </div>
    );
  }

  const holeOps = ops.filter((o) => o.x >= 0);
  const count = (k: HoleKind) => holeOps.filter((o) => o.type === k).length;
  // fall back to "all" if the picked cabinet was deleted
  const cabSelEff = cabSel !== "all" && !dCabinets.some((c) => c.id === cabSel) ? "all" : cabSel;
  const needle = q.trim().toLowerCase();
  const drilledParts = parts.filter(
    (p) => (cabSelEff === "all" || p.cabId === cabSelEff) && (!needle || `${p.cabName} ${p.name}`.toLowerCase().includes(needle))
  );
  const idxByKey = drilledParts.findIndex((p) => partKey(p) === selKey);
  const cur: Part | null =
    (idxByKey >= 0 ? drilledParts[idxByKey] : null) ?? drilledParts[Math.min(sel, drilledParts.length - 1)] ?? null;
  const activeMachineProfile = settings.machineProfiles?.find((profile) => profile.id === settings.activeMachineProfileId) ?? settings.machineProfiles?.[0];
  const activeCutTool = activeMachineProfile?.tools?.find((tool) => tool.toolNumber === activeMachineProfile.activeCutToolNumber && tool.enabled && tool.kind === "router");
  const activeDrillTool = activeMachineProfile?.activeDrillToolNumber
    ? activeMachineProfile.tools?.find((tool) => tool.toolNumber === activeMachineProfile.activeDrillToolNumber && tool.enabled && tool.kind === "drill")
    : undefined;
  const activeMachineProfileValid = !!activeMachineProfile &&
    !!activeCutTool && (activeMachineProfile.activeDrillToolNumber === 0 || !!activeDrillTool) &&
    [activeCutTool.diameter, activeCutTool.maxStepDown, activeCutTool.feedRate, activeCutTool.plungeRate,
      ...(activeDrillTool ? [activeDrillTool.diameter, activeDrillTool.maxStepDown, activeDrillTool.feedRate, activeDrillTool.plungeRate] : []),
      activeMachineProfile.rapidRate]
      .every((value) => Number.isFinite(value) && value > 0);
  const toolpathEstimate = cur && activeMachineProfileValid && activeMachineProfile ? estimatePartToolpath(cur, activeMachineProfile) : null;
  const partToolNumbers = cur && activeMachineProfile
    ? [...new Set(generateToolpaths(cur, activeMachineProfile).map((path) => path.toolNumber))]
    : [];
  const activeGeometrySignature = cur ? toolpathGeometrySignature(cur) : "";
  const matchedValidationRecords = cur && activeMachineProfile
    ? (settings.toolpathValidationRecords ?? []).filter((record) =>
      record.partKey === partKey(cur) &&
      record.geometrySignature === activeGeometrySignature &&
      record.profileId === activeMachineProfile.id,
    )
    : [];
  const saveValidationRecord = (record: ToolpathValidationRecord) => {
    setSettings({ ...settings, toolpathValidationRecords: [record, ...(settings.toolpathValidationRecords ?? [])] });
  };
  const deleteValidationRecord = (id: string) => {
    setSettings({ ...settings, toolpathValidationRecords: (settings.toolpathValidationRecords ?? []).filter((record) => record.id !== id) });
  };
  const curIdx = cur ? drilledParts.indexOf(cur) : -1;
  const selectIdx = (i: number) => {
    const p = drilledParts[Math.max(0, Math.min(i, drilledParts.length - 1))];
    if (p) {
      setSel(drilledParts.indexOf(p));
      setSelKey(partKey(p));
    }
  };
  /** filtered view of the current part (hidden kinds + grooves off) */
  const curShown: Part | null = cur
    ? { ...cur, holes: cur.holes.filter((h) => !hide.includes(h.kind)), grooves: showGrooves ? cur.grooves : [] }
    : null;

  const toggleHide = (k: HoleKind) => setHide((hs) => (hs.includes(k) ? hs.filter((x) => x !== k) : [...hs, k]));
  const kindsPresent = (cur?.holes.map((h) => h.kind) ?? []) as HoleKind[];
  /** L/R mirroring hint — slide-hole patterns are mirrored between the pair */
  const sideHint = (() => {
    if (!cur || !cur.holes.some((h) => h.kind === "slide")) return null;
    if (/left|\bL\b|panel L/i.test(cur.name)) return "LEFT panel — drill as shown · RIGHT is mirrored";
    if (/right|\bR\b|panel R/i.test(cur.name)) return "RIGHT panel — drill as shown · LEFT is mirrored";
    return "L/R pair — the opposite panel is mirrored";
  })();
  const addCutout = () => {
    if (!cutoutCabinet || !cutoutTarget || !cutoutFormValid) return;
    const cutout: CabinetCutout = {
      id: editingCutoutId ?? uid(),
      partName: cutoutTarget.name,
      partW: cutoutTarget.w,
      partH: cutoutTarget.h,
      shape: cutoutShape,
      x: cutoutPosition.x,
      y: cutoutPosition.y,
      ...(cutoutShape === "circle" ? { diameter: cutoutDiameter } : { width: cutoutWidth, height: cutoutHeight }),
      ...(cutoutLabel.trim() ? { label: cutoutLabel.trim() } : {}),
    };
    updateCabinet(cutoutCabinet.id, (cabinet) => ({
      ...cabinet,
      cutouts: editingCutoutId
        ? (cabinet.cutouts ?? []).map((existing) => (existing.id === editingCutoutId ? cutout : existing))
        : [...(cabinet.cutouts ?? []), cutout],
    }));
    setCutoutLabel("");
    setEditingCutoutId(null);
  };
  const removeCutout = (id: string) => {
    if (!cutoutCabinet) return;
    updateCabinet(cutoutCabinet.id, (cabinet) => ({ ...cabinet, cutouts: (cabinet.cutouts ?? []).filter((cutout) => cutout.id !== id) }));
    if (editingCutoutId === id) setEditingCutoutId(null);
  };
  const editCutout = (cutout: CabinetCutout) => {
    setEditingCutoutId(cutout.id);
    setCutoutTargetKey(JSON.stringify([cutout.partName, cutout.partW, cutout.partH]));
    setCutoutShape(cutout.shape);
    setCutoutX(cutout.x);
    setCutoutY(cutout.y);
    setCutoutWidth(cutout.width ?? 100);
    setCutoutHeight(cutout.height ?? 100);
    setCutoutDiameter(cutout.diameter ?? 80);
    setCutoutLabel(cutout.label ?? "");
    setCutoutHorizontalAlign("manual");
    setCutoutVerticalAlign("manual");
  };

  return (
    <div className="card p-5 anim-rise">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="card-h"><Crosshair size={17} className="text-amber-400" /> Drilling Operations</h2>
          <p className="hint mt-1">
            Shelf pins Ø{settings.holeDiameter}mm ({settings.shelfHolesPerSide}/side at {settings.shelfHoleCenter}mm offset) · rail-bracket
            pilots Ø{settings.bitDiameter}mm (2 per rail) · drawer slide patterns on mirrored L/R sides · {settings.grooveWidth}mm drawer
            grooves · {settings.slotWidth}mm linear slots. Glass doors appear as <b className="text-cyan-300">dashed REFERENCE entries</b>
            (not drilled). Datum dimensions measure every hole from the panel edges — hover a hole for its exact position.
          </p>
        </div>
        <Btn size="sm" onClick={() => download("drilling.csv", drillingCsv(cabinets, settings, grain, panels, rotation), "text/csv")}>
          <FileSpreadsheet size={14} /> Drilling CSV ({holeOps.length} rows)
        </Btn>
      </div>

      <div className="flex gap-2.5 mt-4 flex-wrap">
        <Stat label="Total holes" value={String(holeOps.length)} tone="#f5b33c" />
        <Stat label="Shelf pins" value={String(count("shelf"))} tone="#f5b33c" />
        <Stat label="Slide holes" value={String(count("slide"))} tone="#38bdf8" />
        <Stat label="Grooves" value={String(ops.filter((o) => o.type === "groove").length)} tone="#f0abfc" />
        <Stat label="Panel cutouts" value={String(allParts(dCabinets, dSettings, grain, panels, rotation).reduce((total, part) => total + (part.cutouts?.length ?? 0) * part.qty, 0))} tone="#fb923c" />
      </div>

      <section className="mt-5 rounded-xl border border-orange-400/20 bg-orange-400/[0.035] p-4" aria-label="Panel cutout editor">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-[13px] font-semibold text-ink-100">Panel cutouts</h3>
            <p className="mt-1 text-[11px] text-ink-400">Add sink, hob, grommet, or vent openings in panel-local mm. Coordinates start at the panel’s lower-left; matching identical panels receive the same cutout.</p>
          </div>
          <div className="flex items-center gap-2">
            <Chip tone="amber">DXF layer: CUTOUTS</Chip>
            <button
              type="button"
              className="rounded-lg border border-white/[0.1] px-2.5 py-1.5 text-[11px] text-ink-200 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70"
              aria-expanded={cutoutExpanded}
              aria-controls="panel-cutout-content"
              onClick={() => setCutoutExpanded((expanded) => !expanded)}
            >
              {cutoutExpanded ? <><ChevronUp size={13} className="mr-1 inline" />Minimize</> : <><ChevronDown size={13} className="mr-1 inline" />Open cutouts</>}
            </button>
          </div>
        </div>
        <div id="panel-cutout-content" hidden={!cutoutExpanded}>
          {cutoutCabinet && (
            <>
            <div className="mt-3">
              <span className="text-[10px] text-ink-400">Cabinet</span>
              <div className="mt-1 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Choose cabinet for panel cutouts">
                {cabinets.map((cabinet) => {
                  const selected = cabinet.id === cutoutCabinet.id;
                  return (
                    <button
                      key={cabinet.id}
                      type="button"
                      aria-pressed={selected}
                      title={`${cabinet.name} · ${cabinet.width} × ${cabinet.height} × ${cabinet.depth} mm`}
                      onClick={() => {
                        setCutoutCabinetId(cabinet.id);
                        setCutoutTargetKey("");
                        setEditingCutoutId(null);
                      }}
                      className={`shrink-0 rounded-lg border px-3 py-1.5 text-[11px] transition-colors ${
                        selected
                          ? "border-orange-300/50 bg-orange-400/15 font-semibold text-orange-100"
                          : "border-white/[0.08] bg-ink-950/40 text-ink-300 hover:border-white/20 hover:text-white"
                      }`}
                    >
                      {cabinet.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-[10px] text-ink-400">Panel
                <select className="inp mt-1 !py-1.5 text-[11px]" value={cutoutTarget ? targetKey(cutoutTarget) : ""} onChange={(event) => setCutoutTargetKey(event.target.value)} disabled={!cutoutTargets.length}>
                  {cutoutTargets.map((part) => <option key={targetKey(part)} value={targetKey(part)}>{part.name} · {part.w}×{part.h} mm</option>)}
                </select>
              </label>
              <label className="text-[10px] text-ink-400">Opening shape
                <select className="inp mt-1 !py-1.5 text-[11px]" value={cutoutShape} onChange={(event) => setCutoutShape(event.target.value as "rect" | "circle")}>
                  <option value="rect">Rectangle</option>
                  <option value="circle">Circle</option>
                </select>
              </label>
              <label className="text-[10px] text-ink-400">Label (optional)
                <input className="inp mt-1 !py-1.5 text-[11px]" value={cutoutLabel} onChange={(event) => setCutoutLabel(event.target.value)} placeholder="Sink opening" />
              </label>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <NumberField label="X mm" value={cutoutPosition.x} onChange={(value) => { setCutoutX(value); setCutoutHorizontalAlign("manual"); }} min={0} disabled={cutoutHorizontalAlign !== "manual"} />
              <NumberField label="Y mm" value={cutoutPosition.y} onChange={(value) => { setCutoutY(value); setCutoutVerticalAlign("manual"); }} min={0} disabled={cutoutVerticalAlign !== "manual"} />
              {cutoutShape === "circle" ? (
                <NumberField label="Diameter mm" value={cutoutDiameter} onChange={setCutoutDiameter} min={0.1} />
              ) : (
                <>
                  <NumberField label="Width mm" value={cutoutWidth} onChange={setCutoutWidth} min={0.1} />
                  <NumberField label="Height mm" value={cutoutHeight} onChange={setCutoutHeight} min={0.1} />
                </>
              )}
              <div className="flex items-end">
                <Btn size="sm" variant="ok" onClick={addCutout} disabled={!cutoutTarget || !cutoutFormValid}>
                  {editingCutoutId ? <Pencil size={13} /> : <Plus size={13} />} {editingCutoutId ? "Save cutout" : "Add cutout"}
                </Btn>
                {editingCutoutId && <Btn size="sm" onClick={() => setEditingCutoutId(null)}>Cancel</Btn>}
              </div>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-[10px] text-ink-400">Horizontal align
                <select className="inp mt-1 !py-1.5 text-[11px]" value={cutoutHorizontalAlign} onChange={(event) => setCutoutHorizontalAlign(event.target.value as CutoutHorizontalAlign)}>
                  <option value="manual">Manual X</option>
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </label>
              <label className="text-[10px] text-ink-400">Vertical align
                <select className="inp mt-1 !py-1.5 text-[11px]" value={cutoutVerticalAlign} onChange={(event) => setCutoutVerticalAlign(event.target.value as CutoutVerticalAlign)}>
                  <option value="manual">Manual Y</option>
                  <option value="bottom">Bottom</option>
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                </select>
              </label>
              <NumberField label="Edge inset mm" value={cutoutInset} onChange={setCutoutInset} min={0} disabled={cutoutHorizontalAlign === "center" && cutoutVerticalAlign === "center"} />
              <div className="flex items-end text-[10px] text-ink-400">
                Aligned position: X {cutoutPosition.x.toFixed(1)} · Y {cutoutPosition.y.toFixed(1)} mm
              </div>
            </div>
            {!cutoutFormValid && <p className="mt-2 text-[11px] text-red-200">Check the opening dimensions, alignment inset, and position; the complete opening must fit inside the selected panel.</p>}
            {!cutoutTargets.length && <p className="mt-2 text-[11px] text-amber-200">This cabinet has no rectangular cut panels available for cutouts.</p>}
            <div className="mt-3 space-y-1.5">
              {(cutoutCabinet.cutouts ?? []).map((cutout) => (
                <div key={cutout.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-white/[0.06] bg-ink-950/40 px-2.5 py-2 text-[10.5px]">
                  <span className="font-semibold text-orange-200">{cutout.label || (cutout.shape === "circle" ? "Circle cutout" : "Rectangular cutout")}</span>
                  <span className="text-ink-300">{cutout.partName} · {cutout.shape === "circle" ? `Ø${cutout.diameter}` : `${cutout.width}×${cutout.height}`} mm at X{cutout.x}, Y{cutout.y}</span>
                  <div className="ml-auto flex items-center gap-1">
                    <button type="button" className="rounded p-1 text-ink-400 hover:bg-white/10 hover:text-amber-200" onClick={() => editCutout(cutout)} aria-label={`Edit ${cutout.label || "cutout"}`} title="Edit cutout"><Pencil size={13} /></button>
                    <button type="button" className="rounded p-1 text-ink-400 hover:bg-white/10 hover:text-red-300" onClick={() => removeCutout(cutout.id)} aria-label={`Remove ${cutout.label || "cutout"}`} title="Remove cutout"><Trash2 size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
            </>
          )}
        </div>
      </section>

      <div
        className="grid gap-5 mt-6 xl:grid-cols-[2fr_3fr] outline-none"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            selectIdx(curIdx + 1);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            selectIdx(curIdx - 1);
          }
        }}
      >
        <div className="min-w-0">
          <div className="mb-2 space-y-2">
            <div
              className="flex gap-1.5 overflow-x-auto pb-1"
              role="tablist"
              aria-label="Filter drilling parts by cabinet"
              onKeyDown={(event) => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                event.preventDefault();
                const cabinetTabs = ["all", ...dCabinets.map((cabinet) => cabinet.id)];
                const currentIndex = cabinetTabs.indexOf(cabSelEff);
                const nextIndex = event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? cabinetTabs.length - 1
                    : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + cabinetTabs.length) % cabinetTabs.length;
                const nextCabinet = cabinetTabs[nextIndex];
                setCabSel(nextCabinet);
                Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
                  .find((tab) => tab.dataset.cabinetTab === nextCabinet)
                  ?.focus();
              }}
            >
              {[
                { id: "all", name: `All cabinets (${dCabinets.length})` },
                ...dCabinets.map((cabinet) => ({ id: cabinet.id, name: cabinet.name })),
              ].map((cabinet) => {
                const selected = cabinet.id === cabSelEff;
                return (
                  <button
                    key={cabinet.id}
                    type="button"
                    role="tab"
                    id={`drill-cabinet-tab-${cabinet.id}`}
                    data-cabinet-tab={cabinet.id}
                    aria-selected={selected}
                    aria-controls="drilling-parts-panel"
                    tabIndex={selected ? 0 : -1}
                    title={`Show drilling parts for ${cabinet.name}`}
                    onClick={() => setCabSel(cabinet.id)}
                    className={`shrink-0 rounded-lg border px-3 py-1.5 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 ${
                      selected
                        ? "border-amber-300/50 bg-amber-400/15 font-semibold text-amber-100"
                        : "border-white/[0.08] bg-ink-950/40 text-ink-300 hover:border-white/20 hover:text-white"
                    }`}
                  >
                    {cabinet.name}
                  </button>
                );
              })}
            </div>
            <input
              className="inp !py-1.5 text-[12px] w-full"
              placeholder="Search parts… (cabinet or part name)"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div id="drilling-parts-panel" role="tabpanel" aria-labelledby={`drill-cabinet-tab-${cabSelEff}`} className="overflow-x-auto rounded-xl border border-white/[0.07]">
          <table className="tbl w-full min-w-[520px]">
            <thead className="bg-ink-900/80">
              <tr>
                <th>Part</th><th>Material</th><th className="!text-right">Size</th>
                <th className="!text-right text-amber-300">Pins</th>
                <th className="!text-right text-sky-300">Slide</th>
                <th className="!text-right">Groove</th><th className="!text-right">Qty</th>
              </tr>
            </thead>
            <tbody
              className="bg-ink-850/60"
              onClick={(e) => {
                const tr = (e.target as HTMLElement).closest("tr[data-i]") as HTMLElement | null;
                if (tr) selectIdx(parseInt(tr.dataset.i!, 10));
              }}
            >
              {drilledParts.map((p, i) => (
                <tr key={p.cabId + p.name + i} data-i={i} className={`cursor-pointer ${i === curIdx ? "bg-amber-400/[0.07]" : ""}`}>
                  <td>
                    <span className="text-ink-300">{p.cabName} · </span>
                    {p.name}
                    {p.reference && (
                      <span className="ml-1.5 rounded border border-dashed border-cyan-400/50 px-1 text-[9px] font-semibold text-cyan-300 align-middle">
                        REF
                      </span>
                    )}
                  </td>
                  <td className="text-ink-300">
                    {MATERIAL_LABEL[p.material]}
                    {p.reference ? "" : ` ${p.thickness}`}
                  </td>
                  <td className="!text-right font-mono">{p.w}×{p.h}</td>
                  <td className="!text-right font-mono text-amber-300">{p.holes.filter((h) => h.kind === "shelf").length || "—"}</td>
                  <td className="!text-right font-mono text-sky-300">{p.holes.filter((h) => h.kind === "slide").length || "—"}</td>
                  <td className="!text-right font-mono text-fuchsia-300">{p.grooves.length || "—"}</td>
                  <td className="!text-right font-mono text-amber-300">{p.qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {drilledParts.length === 0 && (
            <p className="hint mt-2">No parts match “{q}”.</p>
          )}
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-[#0a0f18] p-4 h-fit min-w-0">
          <div className="text-[11px] text-ink-300 font-mono mb-2">
            {cur ? `${cur.cabName} · ${cur.name} — ${cur.w}×${cur.h}` : "select a part"}
          </div>
          {cur?.reference && (
            <div className="mb-2 rounded-md border border-dashed border-cyan-400/40 bg-cyan-400/[0.05] px-2.5 py-1.5 text-[11px] leading-relaxed text-cyan-100/90">
              <Crosshair size={10} className="mr-1 inline -mt-0.5" />
              <b>REFERENCE — NOT DRILLED.</b> Glass door hinge-cup positions (dashed). The glass is drilled on the glass line at these exact
              X/Y values — nothing is drilled in the cabinet here.
            </div>
          )}
          {sideHint && (
            <div className="mb-2 rounded-md border border-amber-400/25 bg-amber-400/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-amber-100">
              {sideHint}
            </div>
          )}
          {cur && (cur.holes.some((h) => h.kind === "slide") || /drawer/i.test(cur.name)) && (
            <div className="mb-2 rounded-md border border-sky-400/25 bg-sky-400/[0.06] px-2.5 py-1.5 text-[11px] leading-relaxed text-sky-100/90">
              <Crosshair size={10} className="mr-1 inline -mt-0.5" />
              <b>Slide holes follow the slide length from the marked FRONT edge</b> — the L/R panels mirror the pattern. Y is measured upward from the panel bottom (0). Ø{settings.slideHoleDiameter}mm · pattern offsets (mm from front):
              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5">
                {Object.entries(settings.slideHolePatterns ?? {}).map(([depth, pat]) => (
                  <span key={depth} className="font-mono text-[10.5px]">
                    <b className="text-sky-300">{depth}cm</b> → {pat.join(", ")}
                  </span>
                ))}
              </div>
            </div>
          )}
          {cur && <PartDrillPreview part={curShown!} dimMode={dimMode} grid32={grid32} />}
          {cur && (
            <div className="flex items-center gap-2 flex-wrap mt-2">
              <span className="text-[10.5px] text-ink-400">Dims:</span>
              <Seg options={[{ v: "datum", l: "From datum" }, { v: "chain", l: "Chain" }]} value={dimMode} onChange={(v) => setDimMode(v as "chain" | "datum")} />
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-ink-300" title="Overlay a 32mm system grid (shelf-pin columns)">
                <input type="checkbox" className="chk !h-3 !w-3" checked={grid32} onChange={(e) => setGrid32(e.target.checked)} />
                32mm grid
              </label>
            </div>
          )}
          {cur && kindsPresent.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap mt-2">
              <span className="text-[10.5px] text-ink-400">Show:</span>
              {[...new Set(kindsPresent)].map((k) => (
                <button
                  key={k}
                  onClick={() => toggleHide(k)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10.5px] ${hide.includes(k) ? "border-white/10 text-ink-500 line-through" : "border-white/20 text-ink-200"}`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: HOLE_COLOR[k] }} /> {k}
                </button>
              ))}
              {cur.grooves.length > 0 && (
                <button
                  onClick={() => setShowGrooves((s) => !s)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10.5px] ${!showGrooves ? "border-white/10 text-ink-500 line-through" : "border-white/20 text-ink-200"}`}
                >
                  <span className="h-2 w-2 rounded-full bg-fuchsia-400" /> groove
                </button>
              )}
            </div>
          )}
          <div className="flex gap-3 mt-2 flex-wrap">
            {(Object.keys(HOLE_COLOR) as HoleKind[]).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5 text-[11px] text-ink-300">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: HOLE_COLOR[k] }} /> {k}
              </span>
            ))}
            <Chip tone="slate">groove — line</Chip>
          </div>
          {cur && !cur.reference && (
            <section className="mt-3 overflow-hidden rounded-lg border border-amber-400/20 bg-amber-400/[0.035]" aria-label="CNC toolpath preview and program export">
              <button
                type="button"
                className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-amber-400/[0.04]"
                aria-expanded={toolpathExpanded}
                aria-controls="drill-toolpath-content"
                onClick={() => setToolpathExpanded((expanded) => !expanded)}
              >
                <span className="flex items-center gap-2 text-[11px] font-semibold text-amber-200">
                  <Wrench size={13} />
                  CNC toolpath{activeMachineProfile ? ` · ${activeMachineProfile.name}` : ""}
                  {toolpathEstimate && <span className="font-normal text-ink-300">· {formatEstimate(toolpathEstimate.estimatedSeconds)}</span>}
                </span>
                <span className="flex items-center gap-1 text-[10px] text-amber-100/80">
                  {toolpathExpanded ? "Minimize" : "Open"}
                  {toolpathExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </span>
              </button>
              <div id="drill-toolpath-content" hidden={!toolpathExpanded} className="border-t border-amber-400/15 p-3">
                {activeMachineProfile && toolpathEstimate ? (
                  <>
                    <div className="flex flex-wrap gap-1.5 font-mono text-[9px]">
                      {partToolNumbers.map((toolNumber) => {
                        const tool = activeMachineProfile.tools.find((candidate) => candidate.toolNumber === toolNumber);
                        return tool ? <Chip key={toolNumber} tone={toolNumber === activeMachineProfile.activeCutToolNumber ? "amber" : "cyan"}>
                          T{tool.toolNumber} · {tool.name} · Ø{tool.diameter}mm
                        </Chip> : null;
                      })}
                    </div>
                    <ToolpathPreview
                      key={`${partKey(cur)}:${cur.w}x${cur.h}:${activeMachineProfile.id}:${activeMachineProfile.activeCutToolNumber}:${activeMachineProfile.activeDrillToolNumber}`}
                      part={cur}
                      profile={activeMachineProfile}
                      validationRecords={matchedValidationRecords}
                      onSaveValidation={saveValidationRecord}
                      onDeleteValidation={deleteValidationRecord}
                    />
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] text-ink-300 sm:grid-cols-4">
                      <span>Rough time: <b className="text-amber-200">{formatEstimate(toolpathEstimate.estimatedSeconds)}</b></span>
                      <span>Cut distance: <b>{(toolpathEstimate.cuttingDistanceMm / 1000).toFixed(2)}m</b></span>
                      <span>Passes: <b>{toolpathEstimate.passes}</b></span>
                      <span>Part tools: <b>{partToolNumbers.map((toolNumber) => `T${toolNumber}`).join(" + ") || "none"}</b></span>
                    </div>
                    <p className="mt-2 text-[9.5px] leading-relaxed text-amber-100/70">
                      Time and distance are rough estimates. T5 is reserved for 6mm-deep sheet-clamping holes; it is not used for part holes. G-code export is a separate, selected-panel program; it excludes lead-ins, ramping, fixture geometry, material-specific tuning, and machine-specific settings.
                    </p>
                  </>
                ) : (
                  <p className="rounded-md border border-amber-400/20 bg-amber-400/[0.04] px-2.5 py-2 text-[10px] text-amber-100" role="status">
                    {activeMachineProfile
                      ? "Toolpath preview is unavailable until the active profile has finite, positive tool and feed values."
                      : "Select a machine profile with configured tools and feed values to generate a toolpath preview."}
                  </p>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export function ToolpathPreview({
  part,
  profile,
  validationRecords,
  onSaveValidation,
  onDeleteValidation,
}: {
  part: Part;
  profile: NonNullable<Settings["machineProfiles"]>[number];
  validationRecords: ToolpathValidationRecord[];
  onSaveValidation: (record: ToolpathValidationRecord) => void;
  onDeleteValidation: (id: string) => void;
}) {
  const cutTool = profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber) ?? profile.tools[0];
  const [stockWidth, setStockWidth] = useState(part.w + Math.max(50, cutTool.diameter * 2));
  const [stockHeight, setStockHeight] = useState(part.h + Math.max(50, cutTool.diameter * 2));
  const [stockThickness, setStockThickness] = useState(part.thickness);
  const [safeZ, setSafeZ] = useState(10);
  const [origin, setOrigin] = useState<WorkOrigin>("bottom-left");
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [passIndex, setPassIndex] = useState(1);
  const [validationJobName, setValidationJobName] = useState("");
  const [referenceCutDistance, setReferenceCutDistance] = useState(0);
  const [referenceCycleSeconds, setReferenceCycleSeconds] = useState(0);
  const [grooveDepth, setGrooveDepth] = useState(6);
  const [tabCount, setTabCount] = useState(4);
  const [tabWidth, setTabWidth] = useState(12);
  const [tabThickness, setTabThickness] = useState(2);
  const [programAcknowledged, setProgramAcknowledged] = useState(false);
  const stock: ToolpathSetup = { stockWidth, stockHeight, stockThickness, safeZ, origin, clamps: [] };
  const paths = generateToolpaths(part, profile);
  const issues = validateToolpathSetup(part, profile, stock, paths);
  const cncProgram = generateCncProgram(part, profile, stock, { grooveDepth, tabCount, tabWidth, tabThickness });
  const passCount = Math.max(1, Math.ceil(part.thickness / cutTool.maxStepDown));
  const currentDepth = Math.min(passIndex * cutTool.maxStepDown, part.thickness);
  const toolPosition = pointAlongToolpaths(paths, progress);
  const estimate = estimatePartToolpath(part, profile);
  const canRecordValidation = !!validationJobName.trim() &&
    Number.isFinite(referenceCutDistance) && referenceCutDistance > 0 &&
    Number.isFinite(referenceCycleSeconds) && referenceCycleSeconds > 0;
  const saveValidation = () => {
    if (!canRecordValidation) return;
    onSaveValidation({
      id: uid(),
      jobName: validationJobName.trim(),
      partKey: `${part.cabId}|${part.cabName}|${part.name}`,
      geometrySignature: toolpathGeometrySignature(part),
      profileId: profile.id,
      appCutDistanceMm: estimate.cuttingDistanceMm,
      appEstimatedSeconds: estimate.estimatedSeconds,
      referenceCutDistanceMm: referenceCutDistance,
      referenceSeconds: referenceCycleSeconds,
      recordedAt: new Date().toISOString(),
    });
    setValidationJobName("");
    setReferenceCutDistance(0);
    setReferenceCycleSeconds(0);
  };
  useEffect(() => {
    if (!playing) return;
    if (progress >= 100) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setProgress((value) => Math.min(100, value + 1)), 100);
    return () => window.clearTimeout(timer);
  }, [playing, progress]);
  const toolWidth = cutTool.diameter;
  const scale = Math.min(320 / Math.max(stockWidth, 1), 140 / Math.max(stockHeight, 1));
  const stockLeft = (part.w - stockWidth) / 2;
  const stockBottom = (part.h - stockHeight) / 2;
  const stockX = (360 - stockWidth * scale) / 2;
  const stockY = (180 - stockHeight * scale) / 2;
  const sx = (x: number) => stockX + (x - stockLeft) * scale;
  const sy = (y: number) => stockY + (stockBottom + stockHeight - y) * scale;
  const ox = origin.includes("right") ? stockX + stockWidth * scale : stockX;
  const oy = origin.includes("top") ? stockY : stockY + stockHeight * scale;
  const pathColor: Record<Toolpath["kind"], string> = { profile: "#f87171", cutout: "#fb923c", hole: "#38bdf8", groove: "#e879f9" };
  const numField = (label: string, value: number, onChange: (value: number) => void, min: number | null = 0.1) => (
    <label className="text-[9.5px] text-ink-400">
      {label}
      <input className="inp mt-1 !py-1 text-[10px]" type="number" {...(min == null ? {} : { min })} step="1" value={value}
        onChange={(event) => onChange(event.target.value === "" ? 0 : Number(event.target.value))} />
    </label>
  );
  return (
    <div className="mt-2 rounded-lg border border-white/[0.06] bg-[#090e16] p-2.5">
      <div className="text-[9px] font-semibold uppercase tracking-wide text-ink-400">Simulation setup · dimensions in mm</div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {numField("Stock width", stockWidth, setStockWidth)}
        {numField("Stock height", stockHeight, setStockHeight)}
        {numField("Stock thickness", stockThickness, setStockThickness)}
        {numField("Safe Z", safeZ, setSafeZ)}
        <label className="text-[9.5px] text-ink-400">
          Work origin
          <select className="inp mt-1 !py-1 text-[10px]" value={origin} onChange={(event) => setOrigin(event.target.value as WorkOrigin)}>
            <option value="bottom-left">Bottom left</option>
            <option value="bottom-right">Bottom right</option>
            <option value="top-left">Top left</option>
            <option value="top-right">Top right</option>
          </select>
        </label>
      </div>
      <p className="mt-2 text-[9px] text-cyan-100/75">Vacuum hold-down selected. Fixture clearance zones are not required or simulated here; verify the physical setup before running a program.</p>
      <svg viewBox="0 0 360 180" className="mt-2 block h-auto w-full rounded-md bg-[#060a10]" role="img" aria-label="Cutter-center toolpath simulation on the configured stock">
        <rect x={stockX} y={stockY} width={stockWidth * scale} height={stockHeight * scale} fill="#162233" stroke="#64748b" strokeWidth="1.2" />
        {part.shape === "poly" && part.outline.length > 2
          ? <polygon points={part.outline.map(([x, y]) => `${sx(x)},${sy(y)}`).join(" ")} fill="none" stroke="#cbd5e1" strokeDasharray="3 2" strokeWidth="0.8" />
          : <rect x={sx(0)} y={sy(part.h)} width={part.w * scale} height={part.h * scale} fill="none" stroke="#cbd5e1" strokeDasharray="3 2" strokeWidth="0.8" />}
        {paths.map((path) => {
          const color = pathColor[path.kind];
          const centerlineWidth = Math.max(0.65, path.toolDiameter * scale);
          if (path.center && path.radius != null) {
            return (
              <g key={path.id}>
                <title>T{path.toolNumber} · {path.kind} · Ø{path.toolDiameter}mm</title>
                <circle cx={sx(path.center[0])} cy={sy(path.center[1])} r={path.radius * scale} fill={path.kind === "hole" ? "rgba(56,189,248,0.12)" : "none"} stroke={color} strokeWidth={centerlineWidth} strokeDasharray={path.kind === "hole" ? "2 1" : undefined} />
                {path.kind === "hole" && <circle cx={sx(path.center[0])} cy={sy(path.center[1])} r="1" fill={color} />}
              </g>
            );
          }
          const points = path.points ?? [];
          const pathPoints = points.map(([x, y]) => `${sx(x)},${sy(y)}`).join(" ");
          return (
            <g key={path.id}>
              <title>T{path.toolNumber} · {path.kind} · Ø{path.toolDiameter}mm</title>
              {path.closed
                ? <polygon points={pathPoints} fill="none" stroke={color} strokeWidth={centerlineWidth} />
                : <polyline points={pathPoints} fill="none" stroke={color} strokeWidth={centerlineWidth} />}
            </g>
          );
        })}
        {toolPosition && <circle cx={sx(toolPosition[0])} cy={sy(toolPosition[1])} r={Math.max(2, toolWidth * scale / 2)} fill="#fbbf24" stroke="#111827" strokeWidth="1" />}
        <circle cx={ox} cy={oy} r="2.5" fill="#fbbf24" />
        <path d={`M ${ox} ${oy} l ${origin.includes("right") ? -12 : 12} 0 M ${ox} ${oy} l 0 ${origin.includes("top") ? 12 : -12}`} stroke="#fbbf24" strokeWidth="1" />
        <text x={ox + (origin.includes("right") ? -14 : 14)} y={oy + (origin.includes("top") ? 20 : -8)} fill="#fbbf24" fontSize="7" textAnchor={origin.includes("right") ? "end" : "start"}>X0 Y0</text>
      </svg>
      <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[9px] text-ink-400 sm:grid-cols-4">
        <span><i className="mr-1 inline-block w-3 border-t border-dashed border-slate-300" />Part boundary</span>
        <span><i className="mr-1 inline-block w-3 border-t border-red-400" />Outside profile</span>
        <span><i className="mr-1 inline-block w-3 border-t border-sky-400" />Hole</span>
        <span><i className="mr-1 inline-block w-3 border-t border-orange-400" />Cutout</span>
        <span><i className="mr-1 inline-block w-3 border-t border-fuchsia-400" />Groove</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Btn size="sm" onClick={() => { if (progress >= 100) setProgress(0); setPlaying((value) => !value); }}>
          {playing ? <Pause size={11} /> : <Play size={11} />} {playing ? "Pause" : "Simulate"}
        </Btn>
        <Btn size="sm" variant="ghost" onClick={() => { setPlaying(false); setProgress(0); }}>Reset</Btn>
        <label className="flex min-w-[140px] flex-1 items-center gap-2 text-[9px] text-ink-400">
          Path progress
          <input className="w-full accent-amber-400" type="range" min="0" max="100" value={progress}
            onChange={(event) => { setPlaying(false); setProgress(Number(event.target.value)); }} aria-label="Toolpath progress" />
          {progress}%
        </label>
      </div>
      <label className="mt-2 flex items-center gap-2 text-[9.5px] text-ink-400">
        Profile pass depth: {currentDepth.toFixed(1)} / {part.thickness}mm · pass {passIndex} of {passCount}
        <input className="min-w-[90px] flex-1 accent-amber-400" type="range" min="1" max={passCount} value={Math.min(passIndex, passCount)}
          onChange={(event) => setPassIndex(Number(event.target.value))} aria-label="Profile depth pass" />
      </label>
      <details className="mt-3 rounded-md border border-white/[0.07] bg-black/10 p-2">
        <summary className="cursor-pointer text-[10px] font-semibold text-ink-300">Compare with trusted CAM / shop results</summary>
        <p className="mt-1 text-[9px] leading-relaxed text-ink-400">
          Enter measurements from a verified CAM simulation or completed job for this exact part geometry and active tool profile. This records a comparison in the project; it does not certify the simulator.
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <label className="text-[9.5px] text-ink-400">
            Job / test name
            <input className="inp mt-1 !py-1 text-[10px]" value={validationJobName} maxLength={80}
              onChange={(event) => setValidationJobName(event.target.value)} placeholder="e.g. side panel CAM job" />
          </label>
          {numField("CAM cut distance (mm)", referenceCutDistance, setReferenceCutDistance)}
          {numField("CAM cycle time (sec)", referenceCycleSeconds, setReferenceCycleSeconds)}
          <Btn size="sm" disabled={!canRecordValidation} onClick={saveValidation}>Save comparison</Btn>
        </div>
        {validationRecords.length > 0 && (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[9px]">
              <thead className="text-ink-500">
                <tr><th className="py-1">Reference</th><th>Cut distance Δ (app / CAM)</th><th>Cycle time Δ (app / CAM)</th><th>Recorded</th><th /></tr>
              </thead>
              <tbody>
                {validationRecords.map((record) => {
                  const cutDelta = relativeDifferencePercent(record.appCutDistanceMm, record.referenceCutDistanceMm);
                  const timeDelta = relativeDifferencePercent(record.appEstimatedSeconds, record.referenceSeconds);
                  return (
                    <tr key={record.id} className="border-t border-white/[0.05] text-ink-300">
                      <td className="py-1">{record.jobName}</td>
                      <td>{cutDelta == null ? "—" : `${cutDelta > 0 ? "+" : ""}${cutDelta.toFixed(1)}% · ${record.appCutDistanceMm.toFixed(0)} / ${record.referenceCutDistanceMm.toFixed(0)}mm`}</td>
                      <td>{timeDelta == null ? "—" : `${timeDelta > 0 ? "+" : ""}${timeDelta.toFixed(1)}% · ${record.appEstimatedSeconds.toFixed(0)} / ${record.referenceSeconds.toFixed(0)}s`}</td>
                      <td>{new Date(record.recordedAt).toLocaleDateString()}</td>
                      <td className="text-right"><button className="text-red-300 hover:text-red-200" aria-label={`Remove comparison ${record.jobName}`} onClick={() => onDeleteValidation(record.id)}><Trash2 size={12} /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </details>
      <div className="mt-2 space-y-1" role="status" aria-label="Toolpath simulation checks">
        {issues.map((issue, index) => (
          <p key={`${issue.message}-${index}`} className={`text-[9.5px] ${issue.level === "error" ? "text-red-300" : "text-amber-200"}`}>
            {issue.level === "error" ? "BLOCKED · " : "CHECK · "}{issue.message}
          </p>
        ))}
        {!issues.some((issue) => issue.level === "error") && issues.every((issue) => issue.level !== "warning") && (
          <p className="text-[9.5px] text-emerald-300">Configured paths fit the modeled stock. Verify the real vacuum and workholding setup before cutting.</p>
        )}
      </div>
      <div className="mt-3 rounded-md border border-sky-400/20 bg-sky-400/[0.035] p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-semibold text-sky-200">Syntec machine program · {cncProgramFormatLabel("syntec-atc")}</div>
            <p className="mt-0.5 text-[9px] text-ink-400">Exports one selected panel as metric G-code. Grooves use the depth below; closed contours retain holding tabs.</p>
          </div>
          <Btn size="sm" disabled={!cncProgram.program || !programAcknowledged}
            title={!cncProgram.program ? "Resolve program checks below" : !programAcknowledged ? "Confirm the machine setup and prove-out checklist" : "Download the selected-panel CNC program"}
            onClick={() => {
              const filename = `${part.name}-syntec-atc`.replace(/[^\w.-]+/g, "_");
              downloadRaw(`${filename}${cncProgramExtension("syntec-atc")}`, cncProgram.program, "text/plain");
            }}>
            <Download size={11} /> Download {cncProgramExtension(profile.controller)}
          </Btn>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {numField("Groove depth (mm)", grooveDepth, setGrooveDepth)}
          {numField("Tabs per contour", tabCount, setTabCount)}
          {numField("Tab width (mm)", tabWidth, setTabWidth)}
          {numField("Tab thickness (mm)", tabThickness, setTabThickness)}
        </div>
        {cncProgram.issues.length > 0 && (
          <div className="mt-2 space-y-1" role="alert" aria-label="CNC program export checks">
            {cncProgram.issues.map((message) => <p key={message} className="text-[9.5px] text-red-300">BLOCKED · {message}</p>)}
          </div>
        )}
        <label className="mt-2 flex items-start gap-2 text-[9px] leading-relaxed text-amber-100/80">
          <input type="checkbox" className="chk mt-0.5 !h-3 !w-3" checked={programAcknowledged} onChange={(event) => setProgramAcknowledged(event.target.checked)} />
          I verified the Syntec post, TDB tool numbers, material, work offset and hold-down setup; I will air-run the program and check clearances before cutting.
        </label>
        <p className="mt-2 text-[8.5px] leading-relaxed text-amber-100/65">
          This is provisional Syntec controller-style G-code, not machine-certified output. Confirm the arc and ATC tool-change syntax against your machine's post manual, then backplot and air-run the downloaded file before cutting. Tabs retain closed cutouts and the outer profile for manual finishing.
        </p>
        <details className="mt-2 rounded-md border border-white/[0.07] bg-black/20 p-2">
          <summary className="cursor-pointer text-[10px] font-semibold text-ink-300">View generated G-code</summary>
          {cncProgram.program
            ? <pre className="mt-2 max-h-80 overflow-auto whitespace-pre rounded bg-black/30 p-2 font-mono text-[9px] leading-relaxed text-emerald-100" aria-label="Generated G-code preview">{cncProgram.program}</pre>
            : <p className="mt-2 text-[9px] text-red-300">G-code preview is blocked until all checks above are resolved.</p>}
        </details>
      </div>
    </div>
  );
}

function pointAlongToolpaths(paths: Toolpath[], progress: number): [number, number] | null {
  const pathPoints = paths.map((path) => {
    if (path.center && path.radius != null) {
      return Array.from({ length: 49 }, (_, index): [number, number] => {
        const angle = (index / 48) * Math.PI * 2;
        return [path.center![0] + Math.cos(angle) * path.radius!, path.center![1] + Math.sin(angle) * path.radius!];
      });
    }
    const points = path.points ?? [];
    return path.closed && points.length > 2 ? [...points, points[0]] : points;
  }).filter((points) => points.length > 1);
  const totalLength = pathPoints.reduce((total, points) =>
    total + points.slice(1).reduce((length, point, index) => length + Math.hypot(point[0] - points[index][0], point[1] - points[index][1]), 0), 0);
  if (totalLength <= 0) return null;
  let remaining = (totalLength * Math.max(0, Math.min(100, progress))) / 100;
  for (const points of pathPoints) {
    for (let index = 1; index < points.length; index++) {
      const start = points[index - 1];
      const end = points[index];
      const segmentLength = Math.hypot(end[0] - start[0], end[1] - start[1]);
      if (remaining <= segmentLength || index === points.length - 1) {
        const ratio = segmentLength === 0 ? 0 : Math.min(1, remaining / segmentLength);
        return [start[0] + (end[0] - start[0]) * ratio, start[1] + (end[1] - start[1]) * ratio];
      }
      remaining -= segmentLength;
    }
  }
  return pathPoints[pathPoints.length - 1]?.at(-1) ?? null;
}

const r2 = (n: number) => (Math.round(n * 10) / 10).toString();

/** small segmented control (same style as EditTab) */
function NumberField({ label, value, onChange, min, disabled = false }: { label: string; value: number; onChange: (value: number) => void; min: number; disabled?: boolean }) {
  return (
    <label className="text-[10px] text-ink-400">
      {label}
      <input
        className="inp mt-1 !py-1.5 text-[11px]"
        type="number"
        min={min}
        step="0.1"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value === "" ? 0 : Number(event.target.value))}
      />
    </label>
  );
}

function Seg({ options, value, onChange }: { options: { v: string; l: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-ink-600/70 bg-ink-900/90 p-0.5 gap-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={`rounded-md px-2 py-0.5 text-[11px] transition-colors ${value === o.v ? "bg-amber-400 text-ink-950 font-semibold" : "text-ink-300 hover:text-ink-100"}`}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

const DIM_COLOR = "#5c7291";

/** uppercase letters for dim symbols — wraps to "A1" style past Z */
const symLetter = (i: number) => String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : "");

/** horizontal dimension line with extension lines + arrowheads + centered symbol letter */
function HDim({ x1, x2, y, frame, sym }: { x1: number; x2: number; y: number; frame: number; sym: string }) {
  const a = Math.min(x1, x2);
  const b = Math.max(x1, x2);
  const mid = (a + b) / 2;
  const t = 3;
  return (
    <g stroke={DIM_COLOR} strokeWidth="0.9" fill="none">
      <line x1={a} y1={frame} x2={a} y2={y} />
      <line x1={b} y1={frame} x2={b} y2={y} />
      <line x1={a} y1={y - t} x2={a} y2={y + t} />
      <line x1={b} y1={y - t} x2={b} y2={y + t} />
      <line x1={a} y1={y} x2={b} y2={y} />
      <path d={`M ${a} ${y} L ${a + 6} ${y - 3} M ${a} ${y} L ${a + 6} ${y + 3}`} />
      <path d={`M ${b} ${y} L ${b - 6} ${y - 3} M ${b} ${y} L ${b - 6} ${y + 3}`} />
      <circle cx={mid} cy={y} r={5.5} fill="#0a0f18" stroke={DIM_COLOR} strokeWidth="0.9" />
      <text x={mid} y={y + 3} fill="#a9bddb" fontSize="8.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
        {sym}
      </text>
    </g>
  );
}

/** vertical dimension line with extension lines + arrowheads + centered symbol letter */
function VDim({ y1, y2, x, frame, sym }: { y1: number; y2: number; x: number; frame: number; sym: string }) {
  const a = Math.min(y1, y2);
  const b = Math.max(y1, y2);
  const mid = (a + b) / 2;
  const t = 3;
  return (
    <g stroke={DIM_COLOR} strokeWidth="0.9" fill="none">
      <line x1={frame} y1={a} x2={x} y2={a} />
      <line x1={frame} y1={b} x2={x} y2={b} />
      <line x1={x - t} y1={a} x2={x + t} y2={a} />
      <line x1={x - t} y1={b} x2={x + t} y2={b} />
      <line x1={x} y1={a} x2={x} y2={b} />
      <path d={`M ${x} ${a} L ${x - 3} ${a + 6} M ${x} ${a} L ${x + 3} ${a + 6}`} />
      <path d={`M ${x} ${b} L ${x - 3} ${b - 6} M ${x} ${b} L ${x + 3} ${b - 6}`} />
      <circle cx={x} cy={mid} r={5.5} fill="#0a0f18" stroke={DIM_COLOR} strokeWidth="0.9" />
      <text x={x} y={mid + 3} fill="#a9bddb" fontSize="8.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
        {sym}
      </text>
    </g>
  );
}

function PartDrillPreview({ part, dimMode, grid32 }: { part: Part; dimMode: "chain" | "datum"; grid32: boolean }) {
  const isRef = !!part.reference; // rule H — dashed, "not drilled"
  const [rot, setRot] = useState(0); // viewing rotation: 0 / 90 / 180 / 270 degrees
  const [hover, setHover] = useState<{ X: number; Y: number; kind: string; dia: number } | null>(null);
  const vw = 360;
  const vh = 360;
  const leftBand = 60; // cleared space on the left for vertical dims + key
  const bottomBand = 56; // cleared space on the bottom for horizontal dims
  const top = 16;
  const right = 14;

  const ox = leftBand;
  const oy = top;
  // rotation is only for VIEWING — the part keeps its real w×h; we rotate the
  // coordinate frame in 90° steps (0/90/180/270) so any panel can be inspected
  // at any angle. CW formulas (x,y) real → (X,Y) rotated:
  //   90°  → (y, w-x)   180° → (w-x, h-y)   270° → (h-y, x)
  const effW = rot === 90 || rot === 270 ? part.h : part.w;
  const effH = rot === 90 || rot === 270 ? part.w : part.h;
  const mX = (x: number, y: number): number => {
    if (rot === 90) return y;
    if (rot === 180) return part.w - x;
    if (rot === 270) return part.h - y;
    return x;
  };
  const mY = (x: number, y: number): number => {
    if (rot === 90) return part.w - x;
    if (rot === 180) return part.h - y;
    if (rot === 270) return x;
    return y;
  };
  const sc = Math.min((vw - ox - right) / effW, (vh - oy - bottomBand) / effH);
  const w = effW * sc;
  const h = effH * sc;
  const sx = (x: number) => ox + x * sc;
  const sy = (y: number) => oy + h - y * sc;

  // holes & grooves mapped into the (possibly rotated) local frame
  const holesM = part.holes.map((hl) => ({ X: mX(hl.x, hl.y), Y: mY(hl.x, hl.y), kind: hl.kind, dia: hl.dia }));
  const groovesM = part.grooves.map((g) => ({
    X1: mX(g.x1, g.y1),
    Y1: mY(g.x1, g.y1),
    X2: mX(g.x2, g.y2),
    Y2: mY(g.x2, g.y2),
  }));
  const cutoutsM = (part.cutouts ?? []).map((cutout) => {
    if (cutout.shape === "circle") {
      return { id: cutout.id, shape: cutout.shape, cx: mX(cutout.x, cutout.y), cy: mY(cutout.x, cutout.y), diameter: cutout.diameter ?? 0, label: cutout.label };
    }
    const width = cutout.width ?? 0;
    const height = cutout.height ?? 0;
    const corners = [
      [cutout.x, cutout.y],
      [cutout.x + width, cutout.y],
      [cutout.x + width, cutout.y + height],
      [cutout.x, cutout.y + height],
    ].map(([x, y]) => ({ x: mX(x, y), y: mY(x, y) }));
    return { id: cutout.id, shape: cutout.shape, points: corners, label: cutout.label };
  });

  const slideM = holesM.filter((hl) => hl.kind === "slide");
  const rotateEdge = (edge: NonNullable<Part["drawerSlideFrontEdge"]>) =>
    ({ top: "right", right: "bottom", bottom: "left", left: "top" } as const)[edge];
  let frontEdge = part.drawerSlideFrontEdge ?? null;
  for (let turn = 0; frontEdge && turn < rot / 90; turn++) frontEdge = rotateEdge(frontEdge);
  if (!frontEdge && slideM.length) {
    const xs = [...new Set(slideM.map((h) => h.X))];
    const ys = [...new Set(slideM.map((h) => h.Y))];
    if (xs.length > 1 && Math.min(...xs) < 60) frontEdge = "left";
    else if (ys.length > 1 && Math.min(...ys) < 60) frontEdge = "bottom";
    else if (ys.length > 1 && Math.max(...ys) > effH - 60) frontEdge = "top";
    else if (xs.length > 1 && Math.max(...xs) > effW - 60) frontEdge = "right";
  }

  // unique hole column (x) and row (y) positions — used to build dimension chains
  const cols = [...new Set(holesM.map((hl) => hl.X))].sort((a, b) => a - b);
  const rows = [...new Set(holesM.map((hl) => hl.Y))].sort((a, b) => a - b);

  // horizontal segments: chain = left edge → each column → right edge ·
  // datum = each column measured from the LEFT edge (absolute, how the CNC drills)
  const hSegs: { a: number; b: number }[] = [];
  const hx = [0, ...cols, effW];
  if (dimMode === "datum") {
    cols.forEach((c) => hSegs.push({ a: 0, b: c }));
    hSegs.push({ a: 0, b: effW }); // overall width
  } else {
    for (let i = 0; i + 1 < hx.length; i++) if (hx[i + 1] - hx[i] > 0.1) hSegs.push({ a: hx[i], b: hx[i + 1] });
  }
  // vertical segments: chain = bottom edge → each row → top edge · datum = from bottom
  const vSegs: { a: number; b: number }[] = [];
  const vy = [0, ...rows, effH];
  if (dimMode === "datum") {
    rows.forEach((r) => vSegs.push({ a: 0, b: r }));
    vSegs.push({ a: 0, b: effH }); // overall height
  } else {
    for (let i = 0; i + 1 < vy.length; i++) if (vy[i + 1] - vy[i] > 0.1) vSegs.push({ a: vy[i], b: vy[i + 1] });
  }

  // assign ONE symbol per unique dimension VALUE (a map key) — segments that
  // measure the same distance share the same letter (A, B, C…)
  const segs: { a: number; b: number; orient: "H" | "V" }[] = [
    ...hSegs.map((d) => ({ ...d, orient: "H" as const })),
    ...vSegs.map((d) => ({ ...d, orient: "V" as const })),
  ];
  const valToSym = new Map<number, string>();
  for (const s of segs) {
    const v = Math.round((s.b - s.a) * 10) / 10;
    if (!valToSym.has(v)) valToSym.set(v, symLetter(valToSym.size));
  }
  const symOf = (a: number, b: number) => valToSym.get(Math.round((b - a) * 10) / 10)!;
  const hDims = hSegs.map((d) => ({ ...d, sym: symOf(d.a, d.b) }));
  const vDims = vSegs.map((d) => ({ ...d, sym: symOf(d.a, d.b) }));
  const legend = [...valToSym.entries()].map(([val, sym]) => ({
    sym,
    val,
    hasH: segs.some((s) => s.orient === "H" && Math.round((s.b - s.a) * 10) / 10 === val),
    hasV: segs.some((s) => s.orient === "V" && Math.round((s.b - s.a) * 10) / 10 === val),
  }));

  const compactSlideDimensions = frontEdge === "bottom" && slideM.length > 0 && hDims.length <= 4;
  const hStep = Math.min(compactSlideDimensions ? 10 : 13, (bottomBand - 18) / Math.max(1, hDims.length));
  const hDimOffset = compactSlideDimensions ? 2 : 10;
  const bottomFrontMarkerOffset = compactSlideDimensions ? hDimOffset + hDims.length * hStep + 5 : 5;
  const vStep = Math.min(13, (leftBand - 16) / Math.max(1, vDims.length));

  // --- zoom & pan state ------------------------------------------------------
  // Single atomic state: zoom/pan are updated together so coordinates always
  // derive from the SAME scale. (Previously tx/ty were set inside the scale
  // updater — that calls setState from within another setState updater, which
  // throws under StrictMode and blanked the whole app.)
  const [view, setView] = useState({ scale: 1, tx: 0, ty: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  /** zoom by factor keeping the point (px,py) stationary — atomic & idempotent */
  const zoomTo = (scale: number, px: number, py: number) =>
    setView((v) => {
      const ns = Math.min(8, Math.max(0.5, scale));
      const k = ns / v.scale;
      return { scale: ns, tx: px - k * (px - v.tx), ty: py - k * (py - v.ty) };
    });
  const zoomAt = (factor: number, px: number, py: number) => setView((v) => {
    const ns = Math.min(8, Math.max(0.5, v.scale * factor));
    const k = ns / v.scale;
    return { scale: ns, tx: px - k * (px - v.tx), ty: py - k * (py - v.ty) };
  });
  const reset = () => setView({ scale: 1, tx: 0, ty: 0 });

  const onWheel = (e: React.WheelEvent) => {
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - rect.left, e.clientY - rect.top);
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button === 0) {
      drag.current = { x: e.clientX, y: e.clientY };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    // capture the delta OUTSIDE the state updater — reading a ref inside an
    // updater runs during the render phase and can throw if the ref flipped to
    // null in between (StrictMode also double-invokes updaters).
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    drag.current = { x: e.clientX, y: e.clientY };
    setView((v) => ({ ...v, tx: v.tx + dx, ty: v.ty + dy }));
  };
  const onPointerUp = () => (drag.current = null);

  // --- dimension key box: draggable + snap-to-corner -------------------------
  type KeyCorner = "tl" | "tr" | "br" | "bl";
  const [keyCorner, setKeyCorner] = useState<KeyCorner>("tl");
  const [keyPos, setKeyPos] = useState<{ x: number; y: number } | null>(null);
  const keyRef = useRef<HTMLDivElement>(null);
  const keyDrag = useRef<{ dx: number; dy: number } | null>(null);

  const KEY_NEXT: Record<KeyCorner, KeyCorner> = { tl: "tr", tr: "br", br: "bl", bl: "tl" };
  const cycleKeyCorner = () => {
    setKeyPos(null);
    setKeyCorner((c) => KEY_NEXT[c]);
  };
  const onKeyPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return; // let corner button handle its own click
    if (e.button !== 0) return;
    const el = keyRef.current;
    const parent = wrapRef.current;
    if (!el || !parent) return;
    const er = el.getBoundingClientRect();
    const pr = parent.getBoundingClientRect();
    keyDrag.current = { dx: e.clientX - er.left, dy: e.clientY - er.top };
    setKeyPos({ x: er.left - pr.left, y: er.top - pr.top });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onKeyPointerMove = (e: React.PointerEvent) => {
    if (!keyDrag.current || !wrapRef.current) return;
    const pr = wrapRef.current.getBoundingClientRect();
    setKeyPos({ x: e.clientX - pr.left - keyDrag.current.dx, y: e.clientY - pr.top - keyDrag.current.dy });
  };
  const onKeyPointerUp = () => (keyDrag.current = null);

  const keyStyle: React.CSSProperties = keyPos
    ? { left: keyPos.x, top: keyPos.y }
    : keyCorner === "tr"
      ? { right: 6, top: 6 }
      : keyCorner === "br"
        ? { right: 6, bottom: 6 }
        : keyCorner === "bl"
          ? { left: 6, bottom: 6 }
          : { left: 6, top: 6 };

  return (
    <div className="relative w-full overflow-hidden rounded-lg bg-[#0a0f18]" style={{ touchAction: "none" }}>
      {/* dimension symbol key — movable anywhere + snap-to-corner button */}
      {legend.length > 0 && (
        <div
          ref={keyRef}
          className="absolute z-20 select-none rounded border border-white/10 bg-black/65 px-2 py-1.5 font-mono text-[9.5px] leading-4 text-ink-300 shadow-lg"
          style={keyStyle}
          onPointerDown={onKeyPointerDown}
          onPointerMove={onKeyPointerMove}
          onPointerUp={onKeyPointerUp}
          onPointerLeave={onKeyPointerUp}
        >
          <div className="mb-1 flex cursor-grab items-center gap-1.5 text-[8px] uppercase tracking-wide text-ink-400 active:cursor-grabbing">
            <Move size={10} className="text-ink-500" />
            <span className="flex-1">Dimensions</span>
            <button
              className="rounded p-0.5 text-ink-400 hover:bg-white/10 hover:text-white"
              onClick={cycleKeyCorner}
              title="Move to opposite corner"
            >
              <CornerUpRight size={11} />
            </button>
          </div>
          {legend.map((l) => (
            <div key={l.sym}>
              <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#5c7291] text-[8px] text-[#a9bddb]">
                {l.sym}
              </span>{" "}
              <span className="text-[#a9bddb]">{r2(l.val)}</span>
              <span className="text-ink-500">mm</span>
              <span className="ml-1 text-[9px] text-cyan-400/80">{l.hasH ? "↔" : ""}</span>
              <span className="ml-1 text-[9px] text-fuchsia-300/80">{l.hasV ? "↕" : ""}</span>
            </div>
          ))}
        </div>
      )}

      {/* zoom/pan surface */}
      <div
        ref={wrapRef}
        className="w-full cursor-grab active:cursor-grabbing"
        style={{ touchAction: "none" }}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        <svg
          viewBox={`0 0 ${vw} ${vh}`}
          className="mx-auto block w-full h-auto max-w-[720px]"
          style={{ transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`, transformOrigin: "0 0" }}
        >
          <rect x={ox} y={oy} width={w} height={h} fill="#101a2a" stroke="#3d5878" strokeWidth="1.4" />
          {grid32 && (
            <g>
              {Array.from({ length: Math.floor(effW / 32) }, (_, i) => (i + 1) * 32).map((gx) => (
                <line key={`gx${gx}`} x1={sx(gx)} y1={oy} x2={sx(gx)} y2={oy + h} stroke="#22d3ee" strokeWidth="0.5" strokeDasharray="1.5 3" opacity="0.55" />
              ))}
              {Array.from({ length: Math.floor(effH / 32) }, (_, i) => (i + 1) * 32).map((gy) => (
                <line key={`gy${gy}`} x1={ox} y1={sy(gy)} x2={ox + w} y2={sy(gy)} stroke="#22d3ee" strokeWidth="0.5" strokeDasharray="1.5 3" opacity="0.55" />
              ))}
            </g>
          )}
          {holesM.map((hl, i) => (
            <circle
              key={i}
              cx={sx(hl.X)}
              cy={sy(hl.Y)}
              r={Math.max(2.5, (hl.dia / 2) * sc)}
              fill="none"
              stroke={HOLE_COLOR[hl.kind]}
              strokeWidth="1.4"
              strokeDasharray={isRef ? "3 2.5" : undefined}
              opacity={isRef ? 0.85 : 1}
              onMouseEnter={() => setHover({ X: hl.X, Y: hl.Y, kind: hl.kind, dia: hl.dia })}
              onMouseLeave={() => setHover(null)}
              style={{ cursor: "crosshair" }}
            />
          ))}
          {groovesM.map((g, i) => (
            <line
              key={i}
              x1={sx(g.X1)}
              y1={sy(g.Y1)}
              x2={sx(g.X2)}
              y2={sy(g.Y2)}
              stroke="#f0abfc"
              strokeWidth="2.6"
            />
          ))}
          {cutoutsM.map((cutout) =>
            cutout.shape === "circle" ? (
              <circle
                key={cutout.id}
                cx={sx(cutout.cx ?? 0)}
                cy={sy(cutout.cy ?? 0)}
                r={Math.max(1, ((cutout.diameter ?? 0) / 2) * sc)}
                fill="rgba(251,146,60,0.12)"
                stroke="#fb923c"
                strokeWidth="1.8"
              >
                {cutout.label && <title>{cutout.label}</title>}
              </circle>
            ) : (
              <polygon
                key={cutout.id}
                points={(cutout.points ?? []).map(({ x, y }) => `${sx(x)},${sy(y)}`).join(" ")}
                fill="rgba(251,146,60,0.12)"
                stroke="#fb923c"
                strokeWidth="1.8"
              >
                {cutout.label && <title>{cutout.label}</title>}
              </polygon>
            ),
          )}

          {/* FRONT edge marker — the edge slide holes are measured from */}
          {frontEdge === "left" && (
            <g>
              <line x1={ox - 5} y1={oy + h} x2={ox - 5} y2={oy} stroke="#f5b33c" strokeWidth="1.6" />
              <path d={`M ${ox - 5} ${oy} l -3.5 7 M ${ox - 5} ${oy} l 3.5 7`} stroke="#f5b33c" strokeWidth="1.6" fill="none" />
              <text x={ox - 9} y={oy + h / 2} fill="#f5b33c" fontSize="9" fontWeight="700" textAnchor="middle" transform={`rotate(-90 ${ox - 9} ${oy + h / 2})`}>
                FRONT
              </text>
            </g>
          )}
          {frontEdge === "bottom" && (
            <g>
              <line x1={ox} y1={oy + h + bottomFrontMarkerOffset} x2={ox + w} y2={oy + h + bottomFrontMarkerOffset} stroke="#f5b33c" strokeWidth="1.6" />
              <path d={`M ${ox + w} ${oy + h + bottomFrontMarkerOffset} l -7 -3.5 M ${ox + w} ${oy + h + bottomFrontMarkerOffset} l -7 3.5`} stroke="#f5b33c" strokeWidth="1.6" fill="none" />
              <text x={ox + w} y={oy + h + bottomFrontMarkerOffset + 12} fill="#f5b33c" fontSize="9" fontWeight="700" textAnchor="end">
                FRONT
              </text>
            </g>
          )}
          {frontEdge === "top" && (
            <g>
              <line x1={ox} y1={oy - 5} x2={ox + w} y2={oy - 5} stroke="#f5b33c" strokeWidth="1.6" />
              <path d={`M ${ox} ${oy - 5} l 7 -3.5 M ${ox} ${oy - 5} l 7 3.5`} stroke="#f5b33c" strokeWidth="1.6" fill="none" />
              <text x={ox} y={oy - 9} fill="#f5b33c" fontSize="9" fontWeight="700">
                FRONT
              </text>
            </g>
          )}
          {frontEdge === "right" && (
            <g>
              <line x1={ox + w + 5} y1={oy + h} x2={ox + w + 5} y2={oy} stroke="#f5b33c" strokeWidth="1.6" />
              <path d={`M ${ox + w + 5} ${oy + h} l -3.5 -7 M ${ox + w + 5} ${oy + h} l 3.5 -7`} stroke="#f5b33c" strokeWidth="1.6" fill="none" />
              <text x={ox + w + 9} y={oy + h / 2} fill="#f5b33c" fontSize="9" fontWeight="700" textAnchor="middle" transform={`rotate(90 ${ox + w + 9} ${oy + h / 2})`}>
                FRONT
              </text>
            </g>
          )}

          {/* horizontal dimensions (symbol letters) below the panel */}
          {hDims.map((d, i) => (
            <HDim key={`h${i}`} x1={sx(d.a)} x2={sx(d.b)} y={oy + h + hDimOffset + i * hStep} frame={oy + h} sym={d.sym} />
          ))}
          {/* vertical dimensions (symbol letters) on the left of the panel */}
          {vDims.map((d, i) => (
            <VDim key={`v${i}`} y1={sy(d.a)} y2={sy(d.b)} x={ox - 10 - i * vStep} frame={ox} sym={d.sym} />
          ))}

          <text x={ox + w / 2} y={oy - 7} fill={isRef ? "#7dd3fc" : "#7d8ea6"} fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
            {effW} mm{rot > 0 ? ` · ${rot}°` : ""}
            {isRef ? " · REFERENCE — NOT DRILLED" : ""}
          </text>
          <text x={ox + w + 18} y={oy + h / 2} fill="#7d8ea6" fontSize="10" fontFamily="JetBrains Mono, monospace" transform={`rotate(90 ${ox + w + 18} ${oy + h / 2})`}>
            {effH} mm
          </text>
        </svg>
      </div>

      {/* zoom controls — bottom right */}
      <div className="absolute bottom-1.5 right-1.5 z-10 flex items-center gap-1 rounded-lg border border-white/[0.07] bg-black/55 px-1.5 py-1">
        <button
          className={`rounded p-1 hover:bg-white/10 hover:text-white ${rot ? "text-amber-300" : "text-ink-300"}`}
          onClick={() => {
            setRot((r) => (r + 90) % 360);
            reset();
          }}
          title="Rotate the panel 90° (view only — the real part dimensions are unchanged)"
        >
          <RotateCw size={13} />
        </button>
        {rot > 0 && (
          <span className="min-w-[24px] text-center font-mono text-[10px] text-amber-300">{rot}°</span>
        )}
        <button
          className="rounded p-1 text-ink-300 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          disabled={view.scale <= 0.5}
          onClick={() => zoomAt(1 / 1.25, wrapRef.current ? wrapRef.current.clientWidth / 2 : 0, wrapRef.current ? wrapRef.current.clientHeight / 2 : 0)}
          title="Zoom out"
          aria-label="Zoom out"
        >
          <Minus size={13} />
        </button>
        <button className="rounded p-1 text-ink-300 hover:bg-white/10 hover:text-white" onClick={reset} title="Reset zoom & pan" aria-label="Reset zoom and pan">
          <RotateCcw size={13} />
        </button>
        <button
          className="rounded p-1 text-ink-300 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          disabled={view.scale >= 8}
          onClick={() => zoomAt(1.25, wrapRef.current ? wrapRef.current.clientWidth / 2 : 0, wrapRef.current ? wrapRef.current.clientHeight / 2 : 0)}
          title="Zoom in"
          aria-label="Zoom in"
        >
          <Plus size={13} />
        </button>
        <input
          type="range"
          min={50}
          max={800}
          step={10}
          value={Math.round(view.scale * 100)}
          onChange={(event) => zoomTo(Number(event.target.value) / 100, wrapRef.current ? wrapRef.current.clientWidth / 2 : 0, wrapRef.current ? wrapRef.current.clientHeight / 2 : 0)}
          className="h-1 w-16 cursor-pointer accent-amber-400"
          aria-label="Preview zoom"
          title="Adjust preview zoom"
        />
        <span className="min-w-[38px] text-center font-mono text-[10px] text-ink-300">{Math.round(view.scale * 100)}%</span>
      </div>

      {/* per-hole readout */}
      <div className="mt-1.5 h-5 font-mono text-[10.5px] text-ink-200">
        {hover ? (
          <span className="text-amber-200">✛ X {r2(hover.X)} · Y {r2(hover.Y)} · Ø{hover.dia}mm · {hover.kind}</span>
        ) : (
          <span className="text-ink-500">hover a hole for its exact X / Y position</span>
        )}
      </div>
    </div>
  );
}
