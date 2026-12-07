import { useEffect, useMemo, useState } from "react";
import { allPartsMerged, bandingByMaterial, columnFaceWidth, columnLayout, doorDims, effectiveHingeCount, glassDoorRefs, kickH, stackOn, stackedHeights, columnHasDrawers, type CutListOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "../lib/model";
import { nestParts } from "../lib/nesting";
import { bomOrderQty, plyMaterialById, wastePctOf } from "../lib/defaults";
import type { Cabinet, Customer, PanelItem, ProjectInfo, Settings } from "../types";
import { Btn, Chip } from "../components/ui";
import { bomReportHtml, download, openPrintWindow } from "../lib/export";
import { explodedReportHtml } from "../lib/explodedReport";
import { captureAllCabinetShots, type CabShots } from "../lib/cabShots";
import { FileText, FileSpreadsheet, Printer, Camera, Layers, PackageOpen, Loader2 } from "lucide-react";
import { bomCostKey, formatBomMoney, normalizeBomCurrency } from "../lib/bomCosting";

interface Props {
  cabinets: Cabinet[];
  settings: Settings;
  panels?: PanelItem[];
  /** grain overrides — affect nesting, hence the sheet counts */
  grain?: Record<string, boolean>;
  /** cut-list manual 90° rotations — every quantity below reflects them */
  rotation?: RotationOverrides;
  project?: ProjectInfo | null;
  setProject: (project: ProjectInfo) => void;
  customers?: Customer[] | null;
  skipNest?: SkipNestOverrides;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
}

interface BomRow {
  category: string;
  item: string;
  qty: number;
  unit: string;
  note?: string;
}

export function BomTab({ cabinets, settings, panels = [], grain = {}, rotation = {}, skipNest = {}, sizeOverride = {}, cutListOverrides = {}, project = null, setProject, customers = null }: Props) {
  const [lastScreenshot, setLastScreenshot] = useState<string | null>(null);
  /** automatic ISO/front/left/exploded photos per cabinet — captured headlessly on demand */
  const [autoPhotos, setAutoPhotos] = useState(true);
  const [capturing, setCapturing] = useState<{ done: number; total: number } | null>(null);
  const [currencyDraft, setCurrencyDraft] = useState(project?.bomCurrency ?? "USD");
  const wastePct = wastePctOf(settings);
  const currency = normalizeBomCurrency(project?.bomCurrency);

  useEffect(() => setCurrencyDraft(project?.bomCurrency ?? "USD"), [project?.bomCurrency]);

  // reads the overall 3D PNG captured in 3D View (E1)
  useEffect(() => {
    try {
      const s = localStorage.getItem("cnc-last-3d-png");
      if (s) setLastScreenshot(s);
    } catch {}
  }, []);

  const bom = useMemo(() => {
    const rows: BomRow[] = [];
    let hinges = 0, railMm = 0;
    // shelf PINS are hardware: 4 per shelf (2 per side), independent of how many
    // holes are drilled — the Drilling tab keeps the hole-op count (e.g. 132)
    const allForPins = allPartsMerged(cabinets, settings, grain, panels, rotation, {}, {}, cutListOverrides);
    const totalShelves = allForPins.filter((p) => p.name.startsWith("Shelf")).reduce((a, p) => a + p.qty, 0);
    const shelfPins = totalShelves * 4;
    const slides: Record<number, number> = {};
    const materials: Record<string, number> = {};
    // veneer back area tracked PER PLYWOOD MATERIAL — the back follows the
    // cabinet's plywood (matId), so the BOM gets one line per back material
    const backArea: Record<string, number> = {};
    const addArea = (p: { material: string; matId?: string | null; w: number; h: number; qty: number }) => {
      const m = p.material === "plywood" ? (p.matId ?? "plywood") : p.material === "back" ? `back:${p.matId ?? "def"}` : p.material;
      materials[m] = (materials[m] ?? 0) + (p.w / 1000) * (p.h / 1000) * p.qty;
      if (p.material === "back") backArea[m] = (backArea[m] ?? 0) + (p.w / 1000) * (p.h / 1000) * p.qty;
    };
    allPartsMerged([], settings, grain, panels, rotation, {}, {}, cutListOverrides).forEach(addArea);
    cabinets.forEach((cab) => {
      allPartsMerged([cab], settings, grain, [], rotation, {}, {}, cutListOverrides).forEach(addArea);
      // HINGES are counted ONCE, from the door definitions below (loop + full
      // door). drillOps() is NOT used for the BOM count — its hinge cups are
      // the same cups the door loop counts, so adding both doubled the BOM
      // (14 doors × 2 hinges showed 56 instead of 28).
      const qty = cab.qty ?? 1;
      const kick = kickH(cab, settings);
      const fullSpan = (stackOn(cab) ? stackedHeights(cab).reduce((a, h) => a + h, 0) : cab.height) - kick;
      // a cabinet-level full door (stacked cabinets) suppresses EVERY
      // per-column door — exactly like the part generator — so the BOM must
      // not count the suppressed per-column hinges. Fixed panels and columns
      // with visible drawers also have no door in the model.
      const fullDoorActive = stackOn(cab) && !!cab.fullDoor && cab.fullDoor !== "off";
      cab.rows.forEach((row) => {
        const lays = columnLayout(cab, row, settings);
        row.columns.forEach((col, ci) => {
          if (col.door && !col.fixed && !fullDoorActive) {
            const allHidden = col.drawers.length > 0 && col.drawers.every((dr) => dr.hidden);
            if (!columnHasDrawers(col) || allHidden) {
              const lay = lays.find((l) => l.col.id === col.id) ?? lays[ci];
              const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lay, settings);
              const dd = doorDims(faceW, col.door.full ? fullSpan : row.h, col.door, settings);
              hinges += qty * dd.count * effectiveHingeCount(col.door, dd.h);
            }
          }
          col.drawers.forEach((dr) => {
            const cm = Math.round(dr.slideDepthCm);
            slides[cm] = (slides[cm] ?? 0) + qty;
          });
          if (col.rail && col.rail !== "off") {
            // hanging rails are sold BY THE METER: each rail spans the column's
            // clear width (lays[ci].w), a "double" rail is 2 rails, × cabinet qty
            const rails = col.rail === "double" ? 2 : 1;
            railMm += rails * (cab.qty ?? 1) * (lays[ci]?.w ?? cab.width - 2 * settings.bodyThk);
          }
        });
      });
      if (fullDoorActive) {
        // the full door counts exactly like genCabinetFullDoor
        const raw = cab.fullDoor as string;
        const fdSuffix = raw.includes("-") ? raw.split("-")[1] : "";
        const fdType = fdSuffix === "double" ? "double" : fdSuffix === "left" || fdSuffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
        const fdSpec: any = { type: fdType, style: "overlay", swing: fdSuffix === "right" ? "right" : "left", material: raw.startsWith("glass") ? "glass" : "mdf", mdfThk: settings.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: true, hingeCount: cab.fullDoorHinges };
        const dd = doorDims(cab.width, fullSpan, fdSpec, settings);
        hinges += qty * dd.count * effectiveHingeCount(fdSpec, dd.h);
      }
    });
    const sheetCount: Record<string, number> = {};
    // sheet counts reflect the CURRENT cutting batch: skipped parts and
    // nest-only size overrides are honored exactly like the Nesting tab.
    // (The material-area lines above still count every part — a part cut
    // outside the nesting batch still consumes board.)
    nestParts(allPartsMerged(cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides), settings).forEach((g) => {
      const k = `${g.material}@${g.matId ?? "def"}`;
      sheetCount[k] = (sheetCount[k] ?? 0) + g.sheets.length;
    });
    const plyMats = settings.plyMaterials ?? [];
    if (plyMats.length > 0) {
      plyMats.forEach((pm) => {
        const area = materials[pm.id] ?? 0;
        if (area > 0) rows.push({category:"Materials",item:`${pm.name} (2440×1220)`,qty:sheetCount[`plywood@${pm.id}`] ?? 0,unit:"sheets",note:`${area.toFixed(2)} m² · ${pm.solid ? "solid" : "grain"} · nesting`});
      });
    } else {
      const a = materials["plywood"] ?? 0;
      if (a>0) rows.push({category:"Materials",item:"Plywood (2440×1220)",qty:Math.ceil(a/(2.44*1.22)),unit:"sheets",note:`${a.toFixed(2)} m²`});
    }
    if (materials["mdf"]) rows.push({category:"Materials",item:`MDF (${settings.mdfSheet})`,qty:sheetCount["mdf@def"] ?? Math.ceil(materials["mdf"]/(settings.mdfSheet==="3050x1220"?3.05*1.22:2.44*1.22)),unit:"sheets",note:`${materials["mdf"].toFixed(2)} m² · nesting`});
    // every veneer back material gets its own row, named after the plywood it
    // follows — sheet count from the actual nesting output (back@<plyId>)
    Object.entries(backArea).sort((a, b) => b[1] - a[1]).forEach(([key, area]) => {
      const mid = key.slice("back:".length);
      const pm = plyMaterialById(settings, mid === "def" ? null : mid);
      rows.push({category:"Materials",item:`Veneer back — ${pm.name} (2440×1220)`,qty:sheetCount[`back@${mid}`] ?? Math.ceil(area/(2.44*1.22)),unit:"sheets",note:`${area.toFixed(2)} m² · follows ${pm.name} · nesting`});
    });
    bandingByMaterial(cabinets, settings, grain, panels, rotation).forEach((b) => {
      rows.push({category:"Materials",item:`Edge banding — ${b.material}`,qty:Math.round(b.meters*10)/10,unit:"m",note:`${b.mm.toFixed(0)} mm`});
    });
    // Glass doors are PURCHASED hardware (aluminium + glass) — they are listed
    // in the BOM ONLY. They never become a cut part, so the cut list, nesting
    // and every DXF stay glass-free. One row per leaf (size included), counted
    // from the same reference list the Drilling tab shows, × cabinet qty.
    const cabQty = new Map(cabinets.map((c) => [c.id, c.qty ?? 1]));
    const glassAgg: Record<string, { qty: number; w: number; h: number }> = {};
    glassDoorRefs(cabinets, settings).forEach((g) => {
      const key = g.name.replace(" (reference)", "");
      const cur = (glassAgg[key] ??= { qty: 0, w: g.w, h: g.h });
      cur.qty += cabQty.get(g.cabId) ?? 1;
    });
    Object.entries(glassAgg).forEach(([name, { qty, w, h }]) => {
      // name already reads "Glass door" / "Glass full door L" etc.
      rows.push({
        category: "Hardware",
        item: `${name} · ${w}×${h}`,
        qty,
        unit: "pcs",
        note: "purchased (alu + glass) · NOT cut · NOT in DXF · Ø35 hinge cups are drilled in the glass at the positions shown in Drilling",
      });
    });
    if (hinges>0) rows.push({category:"Hardware",item:"Hinges — Universal 35mm",qty:hinges,unit:"pcs",note:"Ø35 cup bored in the door only · auto: <900→2 · 900-1799→3 · 1800-2399→4 · 2400-2999→5 · ≥3000→6 · 140mm from ends"});
    Object.keys(slides).map(Number).sort((a, b) => a - b).forEach((cm) => {
      if (slides[cm] > 0) rows.push({category:"Hardware",item:`Drawer slides ${cm}0mm`,qty:slides[cm],unit:"pairs",note:"1 pair per drawer, by real drawer depth"});
    });
    if (railMm>0) rows.push({category:"Hardware",item:"Hanging rails",qty:Math.round((railMm/1000)*10)/10,unit:"m",note:"ordered per meter · each rail spans the column width · suits/dresses"});
    if (shelfPins>0) rows.push({category:"Hardware",item:"Shelf pins (32mm)",qty:shelfPins,unit:"pcs",note:`${totalShelves} shelves ×4`});
    return rows;
  }, [cabinets, settings, panels, grain, rotation, skipNest, sizeOverride, cutListOverrides]);

  const exportCsv = () => {
    const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const h = ["Category", "Item", "Net qty", `Order qty (+${wastePct}% waste)`, "Unit", "Unit cost", "Extended cost", "Currency", "Note"].map(csvCell).join(",");
    const l = bom.map((r) => {
      const cost = project?.bomUnitCosts?.[bomCostKey(r.category, r.item, r.unit)];
      const lineTotal = Number.isFinite(cost) ? bomOrderQty(r.qty, r.unit, r.item, wastePct) * cost! : "";
      return [r.category, r.item, r.qty, bomOrderQty(r.qty, r.unit, r.item, wastePct), r.unit, cost ?? "", lineTotal, currency, r.note ?? ""].map(csvCell).join(",");
    });
    download("bom.csv", [h,...l].join("\n"), "text/csv");
  };
  const exportHtml = () => {
    const escape = (value: string) => value.replace(/[<>&'"]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&#39;", '"': "&quot;" }[char]!));
    const rows = bom.map((r) => {
      const cost = project?.bomUnitCosts?.[bomCostKey(r.category, r.item, r.unit)];
      const lineTotal = Number.isFinite(cost) ? bomOrderQty(r.qty, r.unit, r.item, wastePct) * cost! : null;
      return `<tr><td>${escape(r.category)}</td><td>${escape(r.item)}</td><td>${r.qty}</td><td><b>${bomOrderQty(r.qty, r.unit, r.item, wastePct)}</b></td><td>${escape(r.unit)}</td><td>${cost == null ? "" : formatBomMoney(cost, currency)}</td><td>${lineTotal == null ? "" : formatBomMoney(lineTotal, currency)}</td><td>${escape(r.note ?? "")}</td></tr>`;
    }).join("");
    const total = bom.reduce((sum, r) => {
      const cost = project?.bomUnitCosts?.[bomCostKey(r.category, r.item, r.unit)];
      return sum + (Number.isFinite(cost) ? bomOrderQty(r.qty, r.unit, r.item, wastePct) * cost! : 0);
    }, 0);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>BOM</title><style>body{font-family:Arial,sans-serif;padding:20px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:6px 10px;text-align:left}th{background:#eee}.num{text-align:right}</style></head><body><h1>Bill of Materials</h1><p>Order = net + ${wastePct}% waste only for edge banding, shelf pins and hinges — all other items are ordered at the exact net quantity. Cost estimate covers priced material/hardware only; labor and taxes are excluded.</p><table><thead><tr><th>Category</th><th>Item</th><th>Net</th><th>Order (+${wastePct}%)</th><th>Unit</th><th>Unit cost</th><th>Extended cost</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table><h2>Priced materials & hardware subtotal: ${formatBomMoney(total, currency)}</h2></body></html>`;
    download("bom.html", html, "text/html");
  };

  const fullReport = (print = false) => {
    let shot: string | null = lastScreenshot;
    try {
      const s = localStorage.getItem("cnc-last-3d-png");
      if (s) shot = s;
    } catch {}
    const html = bomReportHtml(cabinets, settings, panels, grain, project, customers ?? undefined, { screenshotDataUrl: shot }, rotation, skipNest, sizeOverride);
    if (print) openPrintWindow(html);
    else download(`BOM-Report-${(project?.name || "project").replace(/[^\w\-]+/g, "_")}.html`, html, "text/html");
  };

  /** New O - exploded per-cabinet report: each cabinet gets its own pages
   *  (exploded schematic, open-door view, drilling map, panel size table, hardware).
   *  With “auto photos” on, ISO/front/left pictures of every cabinet are
   *  captured headlessly first — no user screenshots needed. */
  const explodedReport = async (print = false) => {
    if (capturing) return;
    let shot: string | null = lastScreenshot;
    try {
      const s = localStorage.getItem("cnc-last-3d-png");
      if (s) shot = s;
    } catch {}
    let auto: Record<string, CabShots> | undefined;
    if (autoPhotos && cabinets.length > 0) {
      try {
        setCapturing({ done: 0, total: cabinets.length });
        auto = await captureAllCabinetShots(cabinets, settings, {
          onProgress: (done, total) => setCapturing({ done, total }),
        });
      } catch {
        auto = undefined;
      } finally {
        setCapturing(null);
      }
    }
    const html = explodedReportHtml(cabinets, settings, panels, grain, project, customers ?? undefined, {
      screenshotDataUrl: shot,
      autoShots: auto,
    }, rotation);
    if (print) openPrintWindow(html);
    else download(`Exploded-Report-${(project?.name || "project").replace(/[^\w\-]+/g, "_")}.html`, html, "text/html");
  };

  const bomCostTotal = bom.reduce((sum, row) => {
    const unitCost = project?.bomUnitCosts?.[bomCostKey(row.category, row.item, row.unit)];
    return sum + (Number.isFinite(unitCost) ? bomOrderQty(row.qty, row.unit, row.item, wastePct) * unitCost! : 0);
  }, 0);
  const pricedBomLines = bom.filter((row) => Number.isFinite(project?.bomUnitCosts?.[bomCostKey(row.category, row.item, row.unit)])).length;
  const setUnitCost = (key: string, rawValue: string) => {
    const costs = { ...(project?.bomUnitCosts ?? {}) };
    if (rawValue.trim() === "") {
      delete costs[key];
    } else {
      const value = Number(rawValue);
      if (!Number.isFinite(value) || value < 0) return;
      costs[key] = value;
    }
    setProject({ ...(project ?? { name: "Untitled Project", type: "", customerId: null, status: "draft", notes: "" }), bomUnitCosts: costs });
  };
  const commitCurrency = () => {
    if (!/^[A-Z]{3}$/.test(currencyDraft.trim())) {
      setCurrencyDraft(currency);
      return;
    }
    setProject({ ...(project ?? { name: "Untitled Project", type: "", customerId: null, status: "draft", notes: "" }), bomCurrency: currencyDraft.trim().toUpperCase() });
  };

  return (
    <div className="space-y-4 anim-rise">
      <div className="card p-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="card-h"><FileText size={17} className="text-amber-400" /> Bill of Materials & Hardware</h2>
            <p className="hint mt-1">Sheet counts from nesting output (M) · slides by real depth pairs/drawer · hinges from the new rule &lt;900→2 … ≥3000→6 incl. glass/full doors (U) · handles removed (L) · glass doors listed HERE only — purchased, never in the DXF. Full multi-page report includes 3D PNG (E1) + dimensioned elevation (D2) for customer approval (O). <span className="text-amber-300">Net</span> = real quantity · <span className="text-emerald-300">Order</span> = net + {wastePct}% waste/loss (Settings → BOM) — what to actually buy.</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Btn size="sm" onClick={exportCsv}><FileSpreadsheet size={14} /> CSV</Btn>
            <Btn size="sm" variant="ok" onClick={exportHtml}><Printer size={14} /> Simple HTML</Btn>
            <Btn size="sm" variant="warn" onClick={() => fullReport(true)} title="Multi-page customer report — cover, 3D screenshot (E1), front elevation D2, cabinets, BOM, cut list by material, nesting, banding"><FileText size={14} /> Full Report (print)</Btn>
            <Btn size="sm" onClick={() => fullReport(false)} title="Save multi-page BOM report as HTML file"><FileText size={14} /> Save Full Report</Btn>
            <Btn size="sm" variant="ok" onClick={() => void explodedReport(true)} title="Exploded per-cabinet report - each cabinet gets its own pages: exploded view, open-door view, drilling map, panel size table and hardware">
              {capturing ? <Loader2 size={14} className="animate-spin" /> : <Layers size={14} />} {capturing ? `Capturing ${capturing.done}/${capturing.total}…` : "Exploded Per-Cab (print)"}
            </Btn>
            <Btn size="sm" onClick={() => void explodedReport(false)} title="Save the exploded per-cabinet report as one offline HTML file">
              {capturing ? <Loader2 size={14} className="animate-spin" /> : <PackageOpen size={14} />} {capturing ? `Capturing ${capturing.done}/${capturing.total}…` : "Save Exploded Report"}
            </Btn>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-2 py-1 text-[11.5px] text-ink-300" title="Capture ISO / front / left / EXPLODED photos of every cabinet automatically (no screenshots needed) and embed them in the Exploded Report — cabinet only, no panels">
              <input type="checkbox" className="chk" checked={autoPhotos} onChange={(e) => setAutoPhotos(e.target.checked)} />
              <Camera size={13} className="text-cyan-300" /> Auto ISO / front / left / exploded photos
            </label>
          </div>
        </div>
        {lastScreenshot && (
          <div className="mt-3 flex items-center gap-2">
            <Chip tone="green"><Camera size={12} /> 3D screenshot ready — {Math.round(lastScreenshot.length/1024)} KB · will be included in Full Report</Chip>
            <Btn size="sm" variant="danger" onClick={() => { try{ localStorage.removeItem("cnc-last-3d-png"); }catch{}; setLastScreenshot(null); }}>Clear screenshot</Btn>
          </div>
        )}
        {!lastScreenshot && (
          <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2 text-[11.5px] text-amber-200/90">
            <Camera size={12} className="inline mr-1 -mt-0.5" /> No 3D screenshot yet — go to <b>3D View</b> → click <b>PNG</b>. It saves automatically and will be embedded in the Full Report (O).
          </div>
        )}
        <div className="mt-2 rounded-lg border border-cyan-400/20 bg-cyan-400/[0.05] px-3 py-2 text-[11.5px] text-cyan-200/90">
          <PackageOpen size={12} className="inline mr-1 -mt-0.5" /> <b>Exploded Per-Cabinet Report</b> - every cabinet gets its own pages: big 3D photos (ISO / front / left / <b>exploded</b>), fixed 2D exploded schematic, <b>interactive assemble⇄explode diagram</b>, open-door view (real hinge counts), drilling map, panel size table and hardware.
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
        <table className="tbl w-full">
          <caption className="sr-only">BOM quantities, editable unit prices, and estimated extended cost</caption>
          <thead className="bg-ink-900/80 text-ink-300"><tr><th scope="col">Category</th><th scope="col">Item</th><th scope="col" className="!text-right" title="Real (net) quantity">Net</th><th scope="col" className="!text-right" title={`Order = net + ${wastePct}% waste ONLY for edge banding, shelf pins and hinges; all other items are ordered at the exact net (Settings → BOM)`}>Order (+{wastePct}%)</th><th scope="col">Unit</th><th scope="col">Unit cost</th><th scope="col">Extended cost</th><th scope="col">Note</th></tr></thead>
          <tbody>{bom.map((r,i) => {
            const key = bomCostKey(r.category, r.item, r.unit);
            const unitCost = project?.bomUnitCosts?.[key];
            const ordered = bomOrderQty(r.qty, r.unit, r.item, wastePct);
            return <tr key={i} className="border-t border-white/[0.04] hover:bg-ink-900/40"><td className="text-ink-400">{r.category}</td><td>{r.item}</td><td className="!text-right font-mono text-ink-300">{r.qty}</td><td className="!text-right font-mono font-semibold text-emerald-300">{ordered}</td><td className="text-ink-400">{r.unit}</td><td><input type="number" min="0" step="0.01" inputMode="decimal" aria-label={`Unit cost for ${r.item}`} className="inp w-28 !px-2 !py-1 text-right font-mono" value={unitCost ?? ""} onChange={(event) => setUnitCost(key, event.target.value)} /></td><td className="!text-right font-mono text-ink-200">{unitCost == null ? "—" : formatBomMoney(ordered * unitCost, currency)}</td><td className="text-ink-500 text-[11px]">{r.note??""}</td></tr>;
          })}</tbody>
        </table>
      </div>
      <div className="card flex flex-wrap items-center justify-between gap-4 p-4">
        <div>
          <h3 className="text-[13px] font-semibold text-ink-100">Materials & hardware estimate</h3>
          <p className="mt-1 text-[11px] text-ink-400">{pricedBomLines} of {bom.length} BOM lines priced · based on order quantities · excludes labor, tax, and overhead.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-[11px] text-ink-400" htmlFor="bom-currency">Currency</label>
          <input id="bom-currency" className="inp w-20 uppercase" aria-label="Currency code" maxLength={3} value={currencyDraft} onChange={(event) => setCurrencyDraft(event.target.value.toUpperCase())} onBlur={commitCurrency} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
          <strong className="text-lg font-bold text-emerald-300">{formatBomMoney(bomCostTotal, currency)}</strong>
        </div>
      </div>
    </div>
  );
}
