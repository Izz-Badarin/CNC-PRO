import { useEffect, useMemo, useState } from "react";
import { FileDown, FolderDown, Layers, PackageOpen } from "lucide-react";
import type { Cabinet, PanelItem, PartMaterial, Settings } from "../types";
import { buildDxf, dxfFileDefs, plyGroupMatch } from "../lib/dxf";
import { allPartsMerged, type CutListOverrides, type GrainOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "../lib/model";
import { nestParts } from "../lib/nesting";
import { downloadRaw } from "../lib/export";
import { Btn, Empty, Stat } from "../components/ui";
import { ProductionPreflight } from "../components/ProductionPreflight";
import { collectProductionIssues, type ProductionIssue } from "../lib/preflight";

const TONE: Record<PartMaterial, "ok" | "warn" | "default"> = {
  plywood: "ok",
  mdf: "warn",
  back: "default",
  glass: "default",
};

export function DxfTab({
  cabinets,
  settings,
  grain = {},
  setSettings,
  panels = [],
  rotation = {},
  skipNest = {},
  sizeOverride = {},
  cutListOverrides = {},
  onNavigateToIssue,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  grain?: GrainOverrides;
  setSettings?: (s: Settings) => void;
  panels?: PanelItem[];
  rotation?: RotationOverrides;
  skipNest?: SkipNestOverrides;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
  onNavigateToIssue?: (issue: ProductionIssue) => void;
}) {
  const defs = useMemo(() => dxfFileDefs(settings), [settings]);
  // cut-list manual 90° rotations are part of the input — the DXF nests the
  // rotated pieces exactly as the cut list shows them
  const parts = useMemo(
    () => allPartsMerged(cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides),
    [cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides],
  );
  const groups = useMemo(() => nestParts(parts, settings), [parts, settings]);
  const hasOverride = parts.some((p) => p.sizeOverride);
  const [preview, setPreview] = useState<string>("");
  const [allowInvalidExport, setAllowInvalidExport] = useState(false);
  const preflightIssues = useMemo(
    () => collectProductionIssues(cabinets, settings, panels, sizeOverride, grain, rotation, skipNest, cutListOverrides),
    [cabinets, settings, panels, sizeOverride, grain, rotation, skipNest, cutListOverrides],
  );
  const blockingIssues = preflightIssues.filter((issue) => issue.level === "error");
  const blockingFingerprint = blockingIssues.map((issue) => `${issue.area}:${issue.message}`).join("|");
  const exportBlocked = blockingIssues.length > 0 && !allowInvalidExport;
  useEffect(() => setAllowInvalidExport(false), [blockingFingerprint]);

  if (cabinets.length === 0 && panels.length === 0) {
    return (
      <div className="card p-4 anim-rise">
        <Empty title="Nothing to export" sub="Add cabinets (or raw panels), then export nested DXF sheets ready for your CAM pipeline." icon={<PackageOpen size={26} />} />
      </div>
    );
  }

  const matStats = (mat: PartMaterial, matId?: string | null) => {
    // plywood AND veneer-back use the shared rule-J match (default "def"
    // group → project-default file) — keeps the table in sync with buildDxf
    const gs = groups.filter((g) => {
      if (g.material !== mat) return false;
      if (mat === "plywood" || mat === "back") return plyGroupMatch(g, matId, settings.defaultPlyId);
      return true;
    });
    const sheets = gs.reduce((a, g) => a + g.sheets.length, 0);
    const parts = gs.reduce((a, g) => a + g.partCount, 0);
    const util = gs.length ? gs.reduce((a, g) => a + g.avgUtil, 0) / gs.length : 0;
    const thks = gs.map((g) => g.thickness).join(" / ");
    return { sheets, parts, util, thks };
  };

  const doExport = (mat: PartMaterial | null, labels: boolean, matId?: string | null) => {
    if (exportBlocked) {
      setPreview("DXF export is blocked by preflight errors. Review the report or explicitly allow export after checking the issues.");
      return;
    }
    if (mat === null) {
      let made = 0;
      const skipped: string[] = [];
      defs.forEach((d) => {
        const st = matStats(d.material, d.matId);
        if (st.sheets === 0) {
          skipped.push(d.title); // a 0-sheet DXF is just a header — it opens EMPTY
          return;
        }
        downloadRaw(`${d.filename}${labels ? "" : "_nolabel"}.dxf`, buildDxf(cabinets, settings, d.material, labels, grain, d.matId, panels, rotation, skipNest, sizeOverride));
        made++;
      });
      setPreview(
        `Exported ${made} DXF file(s)${labels ? "" : " without labels"}${skipped.length ? ` · skipped ${skipped.length} empty file(s): ${skipped.join(", ")}` : ""}.`,
      );
      return;
    }
    const def = defs.find((d) => d.material === mat && d.matId === (matId ?? null))!;
    const st = matStats(mat, def.matId);
    if (st.sheets === 0) {
      setPreview(`Nothing to cut from ${def.title} — the file was skipped (a 0-sheet DXF opens empty).`);
      return;
    }
    const name = `${def.filename}${labels ? "" : "_nolabel"}.dxf`;
    downloadRaw(name, buildDxf(cabinets, settings, mat, labels, grain, def.matId, panels, rotation, skipNest, sizeOverride));
    setPreview(
      `Exported ${name} — ${st.sheets} sheet(s), ${st.parts} parts, avg util ${(st.util * 100).toFixed(1)}%${labels ? "" : " (no labels)"}.`,
    );
  };

  return (
    <div className="card p-5 anim-rise">
      {hasOverride && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-[12px] text-amber-200">
          <Layers size={15} className="mt-0.5 shrink-0 text-amber-400" />
          <span>
            <b>Nest-only size overrides active.</b> Some exported parts are cut at edited sizes that <b>don't match the 3D model</b> — these
            sheets reflect the overridden Length/Width, not the cabinet geometry. Verify before cutting.
          </span>
        </div>
      )}
      <h2 className="card-h"><FolderDown size={17} className="text-amber-400" /> DXF Export — Flat Layout ({defs.length} files by material)</h2>
      <ProductionPreflight issues={preflightIssues} onNavigate={onNavigateToIssue} />
      {blockingIssues.length > 0 && (
        <label className="mb-3 flex cursor-pointer items-start gap-2 rounded-lg border border-red-400/20 bg-red-400/[0.04] p-2.5 text-[11px] text-red-100">
          <input type="checkbox" className="chk mt-0.5" checked={allowInvalidExport} onChange={(e) => setAllowInvalidExport(e.target.checked)} />
          I reviewed the blocking issues and want to export anyway
        </label>
      )}
      <div className="mt-3 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.05] px-4 py-3 text-[12.5px] text-cyan-200/90">
        <span className="font-semibold">Layers:</span> CUT · CLAMP_HOLES · SHELF_HOLES · SLIDE_HOLES · DRAWER_GROOVE · SHEET · LABEL
        {settings.bandMarkers !== false ? " · BANDING (edge arrows ON)" : ""}.
        Units mm, AutoCAD R12-compatible (LINE / CIRCLE / TEXT). Sheets tiled N columns × 5 rows. 10mm clamping holes are added in free areas
        (≥300mm apart). Ø35 hinge cups stay out of the DXF. Glass doors are listed in the BOM only — they are not exported here.
      </div>

      {/* quick-access edge-arrow (banding markers) toggle — choose per export */}
      {setSettings && (
        <label
          className={`mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[12.5px] transition-colors ${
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
          <span className="text-[10.5px] text-ink-400">(edge-banding triangle arrows on the BANDING layer — saved to your settings)</span>
        </label>
      )}

      <div className="flex gap-2 mt-5 flex-wrap">
        {defs.map((d) => (
          <Btn key={d.filename} variant={TONE[d.material]} disabled={exportBlocked} title={exportBlocked ? "Resolve preflight errors or check the reviewed override" : undefined} onClick={() => doExport(d.material, true, d.matId)}>
            <FileDown size={15} /> {d.title} DXF
          </Btn>
        ))}
        <Btn disabled={exportBlocked} title={exportBlocked ? "Resolve preflight errors or check the reviewed override" : undefined} onClick={() => doExport(null, true)}>
          <Layers size={15} /> All {defs.length} files
        </Btn>
      </div>
      <div className="flex gap-2 mt-2 flex-wrap">
        {defs.map((d) => (
          <Btn key={d.filename + "nl"} size="sm" variant={TONE[d.material]} disabled={exportBlocked} title={exportBlocked ? "Resolve preflight errors or check the reviewed override" : undefined} onClick={() => doExport(d.material, false, d.matId)}>
            {d.title} (no labels)
          </Btn>
        ))}
        <Btn size="sm" disabled={exportBlocked} title={exportBlocked ? "Resolve preflight errors or check the reviewed override" : undefined} onClick={() => doExport(null, false)}>
          All {defs.length} (no labels)
        </Btn>
      </div>

      <div className="flex gap-2.5 mt-6 flex-wrap">
        {groups.map((g) => (
          <Stat
            key={g.key}
            label={g.key}
            value={`${g.sheets.length}`}
            unit={`sheet(s) · ${(g.avgUtil * 100).toFixed(0)}% util`}
            tone={g.material === "mdf" ? "#fbbf24" : g.material === "back" ? "#94a3b8" : "#6ee7b7"}
          />
        ))}
      </div>

      {preview && (
        <div className="mt-4 rounded-xl border border-emerald-400/25 bg-emerald-400/[0.06] px-4 py-3 text-[12.5px] text-emerald-200">
          {preview}
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-xl border border-white/[0.07]">
        <table className="tbl w-full min-w-[560px]">
          <thead className="bg-ink-900/80">
            <tr><th>File</th><th>Contents</th><th className="!text-right">Sheets</th><th className="!text-right">Parts</th><th className="!text-right">Avg util</th></tr>
          </thead>
          <tbody className="bg-ink-850/60">
            {defs.map((d) => {
              const st = matStats(d.material, d.matId);
              return (
                <tr key={d.filename}>
                  <td className="font-mono text-amber-300">{d.filename}.dxf</td>
                  <td className="text-ink-300">
                    {d.title} {st.thks ? `${st.thks}mm` : ""}
                    {d.material === "plywood" ? " — carcass, shelves, kicks, drawer boxes" : d.material === "mdf" ? " — doors & drawer fronts" : " — back panels & drawer bottoms"}
                  </td>
                  <td className="!text-right font-mono">{st.sheets}</td>
                  <td className="!text-right font-mono">{st.parts}</td>
                  <td className="!text-right font-mono text-emerald-300">{st.sheets ? `${(st.util * 100).toFixed(1)}%` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
