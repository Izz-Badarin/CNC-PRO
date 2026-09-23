import { useState } from "react";
import { Copy, Layers, Plus, Trash2, X } from "lucide-react";
import type { PanelItem, Settings } from "../types";
import { DEFAULT_PLY_ID, plyMaterialsOf, uid } from "../lib/defaults";
import { Btn, Chip, Num } from "./ui";

/** compact material encoding for one table cell: plywood | mdf:white | mdf:oak | back */
type MatKey = "plywood" | "mdf:white" | "mdf:oak" | "back";

const MAT_LABEL: Record<MatKey, string> = {
  plywood: "Plywood",
  "mdf:white": "MDF white",
  "mdf:oak": "MDF oak",
  back: "Veneer back",
};

/** material key → PanelItem fields (MDF oak is banded + grain-locked by default) */
const fromMatKey = (key: MatKey): Pick<PanelItem, "material" | "finish" | "matId"> => {
  if (key === "mdf:white") return { material: "mdf", finish: "white", matId: undefined };
  if (key === "mdf:oak") return { material: "mdf", finish: "oak", matId: undefined };
  if (key === "back") return { material: "back", finish: undefined, matId: undefined };
  return { material: "plywood", finish: undefined, matId: null };
};

export interface PanelPackRow {
  id: string;
  name: string;
  w: number;
  h: number;
  /** 0 = auto (project thickness for the chosen material) */
  thk: number;
  mat: MatKey;
  /** plywood material id — null = project default plywood */
  matId: string | null;
  /** how many identical pieces to cut */
  pack: number;
  grain: boolean;
}

const blank = (): PanelPackRow => ({
  id: uid(),
  name: "",
  w: 400,
  h: 300,
  thk: 0,
  mat: "mdf:oak",
  matId: null,
  pack: 1,
  grain: true,
});

/** Validate before creating anything: a pack is an all-or-nothing operation. */
export const rowOk = (r: PanelPackRow) =>
  Number.isFinite(r.w) && r.w >= 10 && Number.isFinite(r.h) && r.h >= 10 &&
  Number.isFinite(r.thk) && r.thk >= 0 && Number.isSafeInteger(r.pack) && r.pack >= 1;

export function createPanelPack(rows: PanelPackRow[], startIndex: number): PanelItem[] {
  if (!rows.length || rows.some((r) => !rowOk(r))) throw new Error("Correct invalid panel rows before creating the pack.");
  return rows.map((r, i) => ({
    id: uid(),
    name: r.name.trim() || `Panel-${String(startIndex + i + 1).padStart(2, "0")}`,
    w: r.w,
    h: r.h,
    thk: r.thk,
    ...fromMatKey(r.mat),
    matId: r.mat === "plywood" ? r.matId : undefined,
    grain: r.mat === "mdf:white" ? false : r.grain,
    pack: r.pack,
    layout: null,
  }));
}

/**
 * Popup table for entering a whole PACK of raw panels at once — the panel
 * counterpart of the cabinet pack dialog. Every valid row becomes one PanelItem
 * (carrying its `pack` quantity) and flows into the cut list, nesting, DXF and BOM.
 */
export function PanelPackDialog({
  open,
  onClose,
  onAdd,
  settings,
  startIndex,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (panels: PanelItem[]) => void;
  settings: Settings;
  startIndex: number;
}) {
  const [rows, setRows] = useState<PanelPackRow[]>([blank(), blank(), blank()]);

  if (!open) return null;

  const plys = plyMaterialsOf(settings);
  const patch = (id: string, p: Partial<PanelPackRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));

  const ready = rows.filter(rowOk);
  const skipped = rows.length - ready.length;
  const totalPieces = ready.reduce((a, r) => a + Math.round(r.pack), 0);

  const autoThk = (r: PanelPackRow) =>
    r.mat === "plywood" ? settings.bodyThk : r.mat === "back" ? settings.backThk : settings.mdfThk;

  const submit = () => {
    if (skipped > 0 || rows.length === 0) return;
    onAdd(createPanelPack(rows, startIndex));
    setRows([blank(), blank(), blank()]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={onClose} />
      <div className="card anim-rise relative z-10 flex max-h-[88vh] w-full max-w-[1020px] flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="card-h"><Layers size={17} className="text-amber-400" /> Add Pack of Panels</h2>
            <p className="hint mt-1">
              Enter the sizes and quantities — every row becomes a standalone cut panel (no cabinet needed).
              Thickness <b>0</b> follows the project thickness for that material.
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink-400 hover:bg-white/5 hover:text-ink-100" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-auto rounded-xl border border-white/[0.07]">
          <table className="tbl w-full min-w-[940px]">
            <thead className="sticky top-0 z-10 bg-ink-900">
              <tr>
                <th className="w-8">#</th>
                <th>Name (optional)</th>
                <th className="!text-right w-[86px]">W (mm)</th>
                <th className="!text-right w-[86px]">H (mm)</th>
                <th className="!text-right w-[90px]">Thk (mm)</th>
                <th className="w-[120px]">Material</th>
                <th className="w-[160px]">Plywood / finish</th>
                <th className="!text-right w-[70px]">Qty</th>
                <th className="w-[60px]">Grain</th>
                <th className="w-[72px]"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className={rowOk(r) ? "" : "bg-red-500/5"}>
                  <td className="text-ink-500">{i + 1}</td>
                  <td>
                    <input
                      className="inp !px-2 !py-1 text-[12.5px]"
                      value={r.name}
                      placeholder={`Panel-${String(startIndex + i + 1).padStart(2, "0")}`}
                      onChange={(e) => patch(r.id, { name: e.target.value })}
                    />
                  </td>
                  <td><Num className="!px-2 !py-1 !text-right" value={r.w} onChange={(v) => patch(r.id, { w: v })} /></td>
                  <td><Num className="!px-2 !py-1 !text-right" value={r.h} onChange={(v) => patch(r.id, { h: v })} /></td>
                  <td>
                    <Num className="!px-2 !py-1 !text-right" value={r.thk} onChange={(v) => patch(r.id, { thk: Math.max(0, v) })} />
                    <div className="text-right text-[9.5px] text-ink-500">{r.thk > 0 ? "mm" : `auto ${autoThk(r)}`}</div>
                  </td>
                  <td>
                    <select
                      className="inp !px-2 !py-1 text-[12.5px]"
                      value={r.mat}
                      onChange={(e) => {
                        const mat = e.target.value as MatKey;
                        // switching material re-points the dependent fields
                        patch(r.id, { mat, matId: mat === "plywood" ? (r.matId ?? null) : null, grain: mat !== "mdf:white" });
                      }}
                    >
                      {(Object.keys(MAT_LABEL) as MatKey[]).map((k) => (
                        <option key={k} value={k}>{MAT_LABEL[k]}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {r.mat === "plywood" ? (
                      <select
                        className="inp !px-2 !py-1 text-[11.5px]"
                        value={r.matId ?? DEFAULT_PLY_ID}
                        onChange={(e) => patch(r.id, { matId: e.target.value === DEFAULT_PLY_ID ? null : e.target.value })}
                      >
                        {plys.map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-[10.5px] text-ink-500">
                        {r.mat === "back" ? "project veneer back" : r.mat === "mdf:oak" ? "oak veneer · banded" : "white · no banding"}
                      </span>
                    )}
                  </td>
                  <td><Num className="!px-2 !py-1 !text-right" value={r.pack} onChange={(v) => patch(r.id, { pack: Math.max(1, Math.round(v)) })} /></td>
                  <td className="text-center">
                    <input
                      type="checkbox"
                      className="chk !h-3.5 !w-3.5"
                      checked={r.mat === "mdf:white" ? false : r.grain}
                      disabled={r.mat === "mdf:white"}
                      onChange={(e) => patch(r.id, { grain: e.target.checked })}
                      title={r.mat === "mdf:white" ? "White MDF is matt — no grain, no banding" : "Grain lock — no rotation during nesting"}
                    />
                  </td>
                  <td>
                    <div className="flex gap-1">
                      <Btn
                        size="sm"
                        title="Duplicate row"
                        onClick={() =>
                          setRows((rs) => {
                            const k = rs.findIndex((x) => x.id === r.id);
                            return [...rs.slice(0, k + 1), { ...r, id: uid(), name: "" }, ...rs.slice(k + 1)];
                          })
                        }
                      >
                        <Copy size={11} />
                      </Btn>
                      <Btn size="sm" variant="danger" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.id !== r.id) : rs))}>
                        <Trash2 size={11} />
                      </Btn>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Btn size="sm" onClick={() => setRows((rs) => [...rs, blank()])}>
              <Plus size={13} /> Add row
            </Btn>
            <Btn size="sm" onClick={() => setRows((rs) => [...rs, { ...(rs.at(-1) ?? blank()), id: uid(), name: "" }])}>
              <Copy size={13} /> Duplicate last
            </Btn>
            <Btn size="sm" onClick={() => setRows([blank(), blank(), blank()])}>Reset</Btn>
            <Chip tone="amber">{ready.length} line{ready.length === 1 ? "" : "s"}</Chip>
            <Chip tone="green">{totalPieces} piece{totalPieces === 1 ? "" : "s"}</Chip>
            {skipped > 0 && <Chip tone="red">{skipped} invalid row{skipped === 1 ? "" : "s"} — correct sizes, thickness and whole-piece quantities before creating</Chip>}
          </div>
          <div className="flex gap-2">
            <Btn onClick={onClose}>Cancel</Btn>
            <Btn variant="ok" onClick={submit} disabled={ready.length === 0 || skipped > 0}>
              <Plus size={15} /> Create {ready.length} panel{ready.length === 1 ? "" : "s"}
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

