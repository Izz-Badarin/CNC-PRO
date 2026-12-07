import type { Part, PartMaterial, Settings } from "../types";
import { defaultPlyId, plyMaterialById } from "./defaults";

/* ================= types ================= */

export interface PlacedPart {
  part: Part;
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
}

export function nestingPartKey(part: Pick<Part, "cabId" | "name" | "w" | "h" | "material" | "matId" | "thickness">): string {
  return [part.cabId, part.name, part.w, part.h, part.material, part.matId ?? "", part.thickness].join("|");
}

export function nestingMaterialGroupKey(part: Pick<Part, "material" | "matId">, S?: Settings): string {
  const matId = part.material === "plywood"
    ? part.matId ?? (S ? defaultPlyId(S) : "def")
    : part.matId ?? "def";
  return `${part.material}@${matId}`;
}

export function grainAxisOnSheet(part: Pick<Part, "grain">, rotated: boolean): "X" | "Y" | "none" {
  if (!part.grain) return "none";
  return rotated ? "Y" : "X";
}

export interface Offcut {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Sheet {
  index: number;
  key: string;
  material: PartMaterial;
  /** plywood group: the user plywood material id this sheet is cut from (null for mdf/back) */
  matId: string | null;
  thickness: number;
  /** real sheet size for THIS sheet (plywood/back 2440×1220 · MDF per Settings.mdfSheet) */
  sheetW: number;
  sheetH: number;
  placed: PlacedPart[];
  offcuts: Offcut[];
  util: number;
  usedArea: number;
  strategy: string;
}

export interface UnplacedPart {
  name: string;
  cabName: string;
  w: number;
  h: number;
  material: PartMaterial;
  thickness: number;
  reason: string;
}

export interface NestGroup {
  key: string;
  material: PartMaterial;
  /** Physical sheet edge used for the origin-side clamp clearance. */
  clampAxis?: "X" | "Y";
  /** plywood group: the user plywood material id (null for mdf/back) */
  matId: string | null;
  thickness: number;
  sheets: Sheet[];
  partCount: number;
  totalArea: number;
  avgUtil: number;
  unplaced: number;
  unplacedParts: UnplacedPart[];
  strategy: string;
}

interface Item {
  part: Part;
  w: number;
  h: number;
  canRotate: boolean;
}

interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Rotate a hole coordinate if the part was rotated 90° CW: (x,y) -> (y, w - x) */
export function rotPoint(x: number, y: number, w: number): [number, number] {
  return [y, w - x];
}

/** Map a part-local bottom-left feature coordinate to SVG-local top-down coordinates. */
export function placedFeaturePoint(pp: PlacedPart, x: number, y: number): [number, number] {
  if (pp.rotated) {
    const [rotatedX, rotatedY] = rotPoint(x, y, pp.part.w);
    return [rotatedX, pp.h - rotatedY];
  }
  return [x, pp.h - y];
}

/** outline of a placed part in sheet-local coordinates */
export function placedOutline(pp: PlacedPart): [number, number][] {
  const p = pp.part;
  const base: [number, number][] =
    p.shape === "poly" && p.outline.length > 2
      ? p.outline
      : [
          [0, 0],
          [p.w, 0],
          [p.w, p.h],
          [0, p.h],
        ];
  return pp.rotated ? base.map(([x, y]) => rotPoint(x, y, p.w)) : base;
}

/** real sheet size for a material: plywood & veneer back are ALWAYS 2440×1220;
 *  MDF follows the user's choice (3050×1220 or 2440×1220). With "auto" the MDF
 *  parts are SPLIT per part (see groupParts): tall parts that only fit the big
 *  board nest on 3050×1220, everything else on 2440×1220. */
export function sheetDimsFor(material: PartMaterial, S: Settings): { w: number; h: number } {
  if (material === "mdf" && S.mdfSheet === "3050x1220") return { w: 3050, h: 1220 };
  return { w: S.sheetW, h: S.sheetH };
}

/** sheet-size tag suffix for MDF-auto groups that nest on the 3050×1220 board */
export const SHEET_3050_TAG = "@3050";

/** resolve the real board size for a nest group key (honors the MDF-auto tag) */
export function dimsForGroup(key: string, S: Settings): { w: number; h: number } {
  const segs = key.split("@");
  if (segs[0] === "mdf" && segs[3] === "3050") return { w: 3050, h: 1220 };
  return sheetDimsFor(segs[0] as PartMaterial, S);
}

export const NEST_ORIGIN_EDGE_CLEARANCE = 25;
export const NEST_OTHER_EDGE_CLEARANCE = 4;

export function nestSheetEdgeMargins(
  margin: number,
  partClearance: number,
  origin: Settings["cncSimulation"]["origin"],
  clampAxis: "X" | "Y" = "X",
): { left: number; right: number; bottom: number; top: number } {
  const otherMargin = Math.max(0, margin, NEST_OTHER_EDGE_CLEARANCE);
  const clampMargin = Math.max(NEST_ORIGIN_EDGE_CLEARANCE, 15 + Math.max(0, partClearance));
  if (clampAxis === "Y") {
    return {
      left: otherMargin,
      right: otherMargin,
      bottom: origin.includes("bottom") ? Math.max(otherMargin, clampMargin) : otherMargin,
      top: origin.includes("top") ? Math.max(otherMargin, clampMargin) : otherMargin,
    };
  }
  return {
    left: origin.includes("left") ? Math.max(otherMargin, clampMargin) : otherMargin,
    right: origin.includes("right") ? Math.max(otherMargin, clampMargin) : otherMargin,
    bottom: otherMargin,
    top: otherMargin,
  };
}

function transposeOrigin(origin: Settings["cncSimulation"]["origin"]): Settings["cncSimulation"]["origin"] {
  if (origin === "bottom-left") return "bottom-left";
  if (origin === "bottom-right") return "top-left";
  if (origin === "top-left") return "bottom-right";
  return "top-right";
}

function sheetEdgeMargins(S?: Settings) {
  const origin = S?.cncSimulation?.origin ?? "bottom-left";
  const margin = Math.max(0, S?.sheetMargin ?? 10);
  return nestSheetEdgeMargins(margin, S?.partClearance ?? 0, origin);
}

function usableSheetSize(width: number, height: number, S?: Settings) {
  const edges = sheetEdgeMargins(S);
  return { width: width - edges.left - edges.right, height: height - edges.bottom - edges.top };
}

function applySheetEdgeOffsets(sheets: Sheet[], S: Settings) {
  const edges = sheetEdgeMargins(S);
  sheets.forEach((sheet) => {
    const dx = edges.left - S.sheetMargin;
    const dy = edges.bottom - S.sheetMargin;
    sheet.placed = sheet.placed.map((placed) => ({ ...placed, x: placed.x + dx, y: placed.y + dy }));
    sheet.offcuts = sheet.offcuts.map((offcut) => ({ ...offcut, x: offcut.x + dx, y: offcut.y + dy }));
  });
}

/* ================= scoring ================= */

/**
 * Lower unplaced wins, then fewer sheets. With equal sheet counts, prefer
 * the largest reusable offcut first, then fewer separate remnants and more
 * total reusable area. This favors a single useful leftover over scattered
 * scraps without sacrificing the overall sheet count.
 */
type Score = [number, number, number, number, number, number[]];

/**
 * utilizations straight from usedArea (Sheet.util is only finalized AFTER the
 * candidate comparison, so it must never feed the score)
 */
function scoreOf(unplaced: number, sheets: Sheet[], sheetArea: number): Score {
  const utils = sheets.map((s) => s.usedArea / sheetArea).sort((a, b) => b - a);
  const offcuts = sheets.flatMap((sheet) => sheet.offcuts);
  return [
    unplaced,
    sheets.length,
    offcuts.reduce((area, offcut) => Math.max(area, offcut.w * offcut.h), 0),
    -offcuts.length,
    offcuts.reduce((area, offcut) => area + offcut.w * offcut.h, 0),
    utils,
  ];
}

/**
 * SAFETY NET — a layout is only ever accepted if it is geometrically valid.
 * Any candidate whose parts overlap or fall outside the sheet is discarded,
 * so a buggy heuristic can never reach the user's sheet.
 */
export function layoutIsValid(sheets: Sheet[], SW: number, SH: number): boolean {
  const EPS = 0.01;
  for (const s of sheets) {
    const p = s.placed;
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      if (a.x < -EPS || a.y < -EPS || a.x + a.w > SW + EPS || a.y + a.h > SH + EPS) return false;
      for (let j = i + 1; j < p.length; j++) {
        const b = p[j];
        // axis-aligned overlap test (touching edges are fine)
        if (a.x + a.w > b.x + EPS && b.x + b.w > a.x + EPS && a.y + a.h > b.y + EPS && b.y + b.h > a.y + EPS) return false;
      }
    }
  }
  return true;
}

function trimOffcutsToUsableSheet(sheets: Sheet[], width: number, height: number, minSide: number) {
  sheets.forEach((sheet) => {
    sheet.offcuts = sheet.offcuts.flatMap((offcut) => {
      const left = Math.max(0, offcut.x);
      const bottom = Math.max(0, offcut.y);
      const right = Math.min(width, offcut.x + offcut.w);
      const top = Math.min(height, offcut.y + offcut.h);
      const clipped = { x: left, y: bottom, w: right - left, h: top - bottom };
      return clipped.w >= minSide && clipped.h >= minSide ? [clipped] : [];
    });
  });
}

function attachLargestOffcut(sheets: Sheet[], freeFinal: FreeRect[][] | undefined, width: number, height: number, minSide: number) {
  if (!freeFinal) return;
  sheets.forEach((sheet, index) => {
    const largest = (freeFinal[index] ?? [])
      .filter((rect) => rect.w >= minSide && rect.h >= minSide)
      .reduce<FreeRect | undefined>((best, rect) => !best || rect.w * rect.h > best.w * best.h ? rect : best, undefined);
    sheet.offcuts = largest ? [{ ...largest }] : [];
  });
  trimOffcutsToUsableSheet(sheets, width, height, minSide);
}

/** a beats b: fewer unplaced → fewer sheets → earlier sheets fuller first */
const better = (a: Score, b: Score): boolean => {
  if (a[0] !== b[0]) return a[0] < b[0];
  if (a[1] !== b[1]) return a[1] < b[1];
  for (const index of [2, 3, 4] as const) if (a[index] !== b[index]) return a[index] > b[index];
  const ua = a[5], ub = b[5];
  const n = Math.min(ua.length, ub.length);
  for (let i = 0; i < n; i++) if (ua[i] !== ub[i]) return ua[i] > ub[i];
  return ua.length > ub.length; // equal so far → the fuller set of sheets wins
};

function refineSheetRemnants(
  sheets: Sheet[],
  itemsIn: Item[],
  SW: number,
  SH: number,
  packW: number,
  packH: number,
  clr: number,
  allowRot: boolean,
  minOffcut: number,
): boolean {
  const itemsByPart = new Map<Part, Item[]>();
  itemsIn.forEach((item) => {
    const items = itemsByPart.get(item.part) ?? [];
    items.push(item);
    itemsByPart.set(item.part, items);
  });
  let improved = false;
  for (const sheet of sheets) {
    if (sheet.placed.length === 0 || sheet.placed.length > 24) continue;
    const sheetItems = sheet.placed.map((placed) => {
      const item = itemsByPart.get(placed.part)?.shift();
      if (!item) throw new Error(`Missing nesting item for ${placed.part.name} while refining sheet remnants`);
      return item;
    });
    let bestArea = sheet.offcuts.reduce((area, offcut) => Math.max(area, offcut.w * offcut.h), 0);
    let bestPlacement: PlacedPart[] | null = null;
    let bestOffcuts: Offcut[] | null = null;
    for (const heur of REMNANT_HEURISTICS) {
      for (let seed = 1; seed <= randomMaxRectsTrials(sheetItems.length); seed++) {
        const result = maxRectsPack(sheetItems, packW, packH, "area_desc", heur, allowRot, clr, 1, minOffcut, seed, 10);
        if (result.unplaced.length || result.sheets.length !== 1) continue;
        attachLargestOffcut(result.sheets, result.freeFinal, SW, SH, minOffcut);
        const candidate = result.sheets[0];
        if (!candidate || !layoutIsValid(result.sheets, SW, SH)) continue;
        const offcut = candidate.offcuts[0];
        if (!offcut) continue;
        const overlapsPart = candidate.placed.some((placed) =>
          offcut.x < placed.x + placed.w && placed.x < offcut.x + offcut.w &&
          offcut.y < placed.y + placed.h && placed.y < offcut.y + offcut.h,
        );
        if (overlapsPart) continue;
        const area = offcut.w * offcut.h;
        if (area > bestArea) {
          bestArea = area;
          bestPlacement = candidate.placed;
          bestOffcuts = candidate.offcuts;
          improved = true;
        }
      }
    }
    if (bestPlacement && bestOffcuts) {
      sheet.placed = bestPlacement;
      sheet.offcuts = bestOffcuts;
    }
  }
  return improved;
}

/* ================= sort strategies ================= */

const SORTS: Record<string, (a: Item, b: Item) => number> = {
  height_desc: (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
  height_width: (a, b) => b.h - a.h || b.w - a.w,
  area_desc: (a, b) => b.w * b.h - a.w * a.h,
  width_desc: (a, b) => b.w - a.w || b.h - a.h,
  max_side: (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h),
  perimeter: (a, b) => 2 * (b.w + b.h) - 2 * (a.w + a.h),
};

const SHELF_SORTS = ["height_desc", "height_width", "area_desc", "width_desc", "max_side", "perimeter"];
const MR_SORTS = ["area_desc", "height_desc", "width_desc", "perimeter"];
const FFD_SORTS = ["area_desc", "height_desc", "max_side"];
const MR_HEUR = ["BAF", "BSSF", "BLSF", "WSSF"] as const;
const REMNANT_HEURISTICS = ["BAF", "BSSF", "BLSF"] as const;
const GUILLOTINE_SPLITS = ["SAS", "SLAS"] as const;

function randomMaxRectsTrials(itemCount: number): number {
  if (itemCount <= 100) return 512;
  if (itemCount <= 250) return 256;
  return 128;
}

function seededShuffle(itemsIn: Item[], seed: number): Item[] {
  const items = [...itemsIn];
  let state = (seed * 9127 + 27) | 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/* ================= shelf packing (OptiNest style) ================= */

function shelfPack(
  itemsIn: Item[],
  SW: number,
  SH: number,
  sortKey: string,
  allowRot: boolean,
  clr: number,
  maxSheets: number,
): { sheets: Sheet[]; unplaced: Item[] } {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const sheets: Sheet[] = [];
  let sheet = newShell(sheets.length);
  let cursorX = 0;
  let cursorY = 0;
  let shelfH = 0;
  let usedY = 0;
  const unplaced: Item[] = [];

  const newSheet = () => {
    finalizeShelfSheet(sheet, SW, SH);
    sheets.push(sheet);
    sheet = newShell(sheets.length);
    cursorX = 0;
    cursorY = 0;
    shelfH = 0;
    usedY = 0;
  };
  const flushShelf = () => {
    if (cursorX > 0) {
      cursorY += shelfH + clr;
      usedY = Math.max(usedY, cursorY);
      cursorX = 0;
      shelfH = 0;
    }
  };

  for (const it of items) {
    // a part whose grain is locked can never be rotated, regardless of the global flag
    const canRot = allowRot && it.canRotate;
    const opts: { w: number; h: number; rot: boolean }[] = [];
    if (it.w <= SW && it.h <= SH) opts.push({ w: it.w, h: it.h, rot: false });
    if (canRot && it.h <= SW && it.w <= SH && it.w !== it.h) opts.push({ w: it.h, h: it.w, rot: true });
    opts.sort((a, b) => a.h - b.h);
    let placed = false;
    for (let guard = 0; guard < 400 && !placed; guard++) {
      for (const o of opts) {
        if (cursorX + o.w <= SW && (shelfH === 0 || o.h <= shelfH)) {
          sheet.placed.push({ part: it.part, x: cursorX, y: cursorY, w: o.w, h: o.h, rotated: o.rot });
          sheet.usedArea += it.w * it.h;
          cursorX += o.w + clr;
          shelfH = Math.max(shelfH, o.h);
          placed = true;
          break;
        }
      }
      if (placed) break;
      flushShelf();
      if (usedY > SH || (cursorX === 0 && shelfH === 0 && sheet.placed.length > 0)) {
        if (sheets.length + 1 >= maxSheets) {
          unplaced.push(it);
          placed = true;
          break;
        }
        newSheet();
      }
    }
    if (!placed) unplaced.push(it);
  }
  // second pass: fill gaps in existing shelves with small unplaced pieces
  for (let i = unplaced.length - 1; i >= 0; i--) {
    const it = unplaced[i];
    const canRot2 = allowRot && it.canRotate;
    const opts: { w: number; h: number; rot: boolean }[] = [{ w: it.w, h: it.h, rot: false }];
    if (canRot2 && it.w !== it.h) opts.push({ w: it.h, h: it.w, rot: true });
    outer: for (const s of sheets) {
      // find shelf gaps: approximate by scanning right edge of each y-band
      const bands = new Map<number, { h: number; right: number }>();
      s.placed.forEach((p) => {
        const b = bands.get(p.y) ?? { h: 0, right: 0 };
        b.h = Math.max(b.h, p.h);
        b.right = Math.max(b.right, p.x + p.w);
        bands.set(p.y, b);
      });
      for (const [by, b] of bands) {
        for (const o of opts) {
          if (o.h <= b.h && b.right + clr + o.w <= SW) {
            s.placed.push({ part: it.part, x: b.right + clr, y: by, w: o.w, h: o.h, rotated: o.rot });
            s.usedArea += it.w * it.h;
            b.right += clr + o.w;
            unplaced.splice(i, 1);
            break outer;
          }
        }
      }
    }
  }
  finalizeShelfSheet(sheet, SW, SH);
  sheets.push(sheet);
  return { sheets, unplaced };
}

/**
 * Split the free-rect list after placing a w×h part at the bottom-left corner
 * of `at`. Shared by MaxRects and the FFD variant — placement keeps a
 * disjoint, complete free-rect description (with containment pruning), so the
 * geometry stays exact and can never overlap.
 */
function splitFreeRects(freeRects: FreeRect[], w: number, h: number, at: FreeRect, minSide = 30) {
  const rx = at.x;
  const ry = at.y;
  const next: FreeRect[] = [];
  for (const fr of freeRects) {
    if (fr.x >= rx + w || fr.x + fr.w <= rx || fr.y >= ry + h || fr.y + fr.h <= ry) {
      next.push(fr);
      continue;
    }
    // right
    if (fr.x + fr.w > rx + w) next.push({ x: rx + w, y: fr.y, w: fr.x + fr.w - (rx + w), h: fr.h });
    // top
    if (fr.y + fr.h > ry + h) next.push({ x: fr.x, y: ry + h, w: fr.w, h: fr.y + fr.h - (ry + h) });
    // left
    if (fr.x < rx) next.push({ x: fr.x, y: fr.y, w: rx - fr.x, h: fr.h });
    // bottom
    if (fr.y < ry) next.push({ x: fr.x, y: fr.y, w: fr.w, h: ry - fr.y });
  }
  // prune contained / too small
  const pruned: FreeRect[] = [];
  for (let i = 0; i < next.length; i++) {
    const a = next[i];
    if (a.w < minSide || a.h < minSide) continue;
    let contained = false;
    for (let j = 0; j < next.length; j++) {
      if (i === j) continue;
      const b = next[j];
      if (a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h) {
        contained = true;
        break;
      }
    }
    if (!contained) pruned.push(a);
  }
  freeRects.length = 0;
  freeRects.push(...pruned);
}

/* ================= MaxRects packing ================= */

function maxRectsPack(
  itemsIn: Item[],
  SW: number,
  SH: number,
  sortKey: string,
  heur: (typeof MR_HEUR)[number],
  allowRot: boolean,
  clr: number,
  maxSheets: number,
  minOff: number,
  shuffleSeed = 0,
  minFreeSide = 30,
): { sheets: Sheet[]; unplaced: Item[]; freeFinal: FreeRect[][] } {
  const items = shuffleSeed ? seededShuffle(itemsIn, shuffleSeed) : [...itemsIn].sort(SORTS[sortKey]);
  const unplaced: Item[] = [];
  /** every sheet stays OPEN so later small parts can fill earlier gaps — saves material */
  const open: { sheet: Sheet; free: FreeRect[] }[] = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];

  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate;
    const opts = canRot && it.w !== it.h ? [false, true] : [false];
    let best: { si: number; rect: FreeRect; w: number; h: number; rot: boolean; score: number } | null = null;

    for (let si = 0; si < open.length; si++) {
      for (const fr of open[si].free) {
        for (const rot of opts) {
          const w = rot ? ph : pw;
          const h = rot ? pw : ph;
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          let score: number;
          if (heur === "BAF") score = fr.w * fr.h - w * h;
          else if (heur === "BSSF") score = Math.min(fr.w - w, fr.h - h);
          else if (heur === "WSSF") score = Math.min(fr.w - w, fr.h - h) * 1000 + Math.max(fr.w - w, fr.h - h);
          else score = Math.max(fr.w - w, fr.h - h);
          // prefer filling earlier (already opened) sheets
          score += si * 0.0001;
          if (!best || score < best.score) best = { si, rect: fr, w, h, rot, score };
        }
      }
    }

    if (!best) {
      if (open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      const fits = pw <= SW && ph <= SH;
      const fitsRot = canRot && ph <= SW && pw <= SH;
      if (!fits && !fitsRot) {
        unplaced.push(it);
        continue;
      }
      const rot = !fits && fitsRot;
      const shell = { sheet: newShell(open.length), free: [{ x: 0, y: 0, w: SW, h: SH }] };
      open.push(shell);
      const w = rot ? ph : pw;
      const h = rot ? pw : ph;
      place(it, w, h, rot, shell.free[0], shell.sheet);
      splitFree(shell.free, w, h, shell.free[0]);
      continue;
    }
    const tgt = open[best.si];
    place(it, best.w, best.h, best.rot, best.rect, tgt.sheet);
    splitFree(tgt.free, best.w, best.h, best.rect);
  }

  const sheets = open.map((o) => o.sheet);
  const freeFinal = open.map((o) => o.free.filter((f) => f.w >= minOff && f.h >= minOff));
  return { sheets, unplaced, freeFinal };

  function place(it: Item, w: number, h: number, rot: boolean, fr: FreeRect, s: Sheet) {
    s.placed.push({ part: it.part, x: fr.x, y: fr.y, w: w - clr, h: h - clr, rotated: rot });
    s.usedArea += it.w * it.h;
  }
  function splitFree(freeRects: FreeRect[], w: number, h: number, at: FreeRect) {
    splitFreeRects(freeRects, w, h, at, minFreeSide);
  }
}

/* ================= FFD (fill-first) MaxRects =================
 * The classic "keep every sheet full before the next one opens" behaviour the
 * shop wants: items are processed largest-first and each one is placed on the
 * OLDEST sheet where it still fits (first-fit), never jumping to sheet N+1
 * while sheet N still has a hole for it. Inside a sheet the worst-short-side-
 * fit rectangle wins (tight fits close gaps, loose ones are kept for later),
 * ties broken by the smallest long-side leftover, then top-left position.
 * Sheets stay open afterwards, so SMALL pieces still back-fill every earlier
 * gap — sheet 1 is only ever closed with nothing left that fits in it.
 */
function maxRectsFFD(
  itemsIn: Item[],
  SW: number,
  SH: number,
  sortKey: string,
  allowRot: boolean,
  clr: number,
  maxSheets: number,
): { sheets: Sheet[]; unplaced: Item[]; freeFinal: FreeRect[][] } {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const unplaced: Item[] = [];
  const open: { sheet: Sheet; free: FreeRect[] }[] = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];

  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && it.w !== it.h;
    let best: { si: number; rect: FreeRect; w: number; h: number; rot: boolean } | null = null;
    let bestSS = Infinity; // short-side leftover (lower = tighter)
    let bestLS = Infinity; // long-side leftover (tie-break)

    // FIRST sheet that fits wins — sheets are tried in opening order
    for (let si = 0; si < open.length && !best; si++) {
      const free = open[si].free;
      for (const fr of free) {
        const opts: { w: number; h: number; rot: boolean }[] = [{ w: pw, h: ph, rot: false }];
        if (canRot) opts.push({ w: ph, h: pw, rot: true });
        for (const o of opts) {
          if (o.w > fr.w + 1e-6 || o.h > fr.h + 1e-6) continue;
          // WSSF: smallest short-side leftover, then smallest long-side
          // leftover, then top-left — keeps the sheet's perimeter tidy
          const ss = Math.min(fr.w - o.w, fr.h - o.h);
          const ls = Math.max(fr.w - o.w, fr.h - o.h);
          if (
            ss < bestSS ||
            (ss === bestSS &&
              (ls < bestLS || (ls === bestLS && (fr.x < (best?.rect.x ?? 0) || (fr.x === (best?.rect.x ?? 0) && fr.y < (best?.rect.y ?? 0))))))
          ) {
            best = { si, rect: fr, w: o.w, h: o.h, rot: o.rot };
            bestSS = ss;
            bestLS = ls;
          }
        }
      }
    }

    if (!best) {
      const fits = pw <= SW && ph <= SH;
      const fitsRot = canRot && ph <= SW && pw <= SH;
      if ((!fits && !fitsRot) || open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      open.push({ sheet: newShell(open.length), free: [{ x: 0, y: 0, w: SW, h: SH }] });
      const rot = !fits;
      const w = rot ? ph : pw;
      const h = rot ? pw : ph;
      open[open.length - 1].sheet.placed.push({ part: it.part, x: 0, y: 0, w: w - clr, h: h - clr, rotated: rot });
      open[open.length - 1].sheet.usedArea += it.w * it.h;
      splitFreeRects(open[open.length - 1].free, w, h, { x: 0, y: 0, w: SW, h: SH }, 30);
      continue;
    }

    const tgt = open[best.si];
    tgt.sheet.placed.push({ part: it.part, x: best.rect.x, y: best.rect.y, w: best.w - clr, h: best.h - clr, rotated: best.rot });
    tgt.sheet.usedArea += it.w * it.h;
    splitFreeRects(tgt.free, best.w, best.h, best.rect, 30);
  }

  return {
    sheets: open.map((o) => o.sheet),
    unplaced,
    freeFinal: open.map((o) => o.free),
  };
}

/* ================= guillotine packing (OptiNest style) =================
 * Free rectangles are kept DISJOINT by construction: placing a part splits its
 * host rectangle into exactly two non-overlapping remainders. This is both the
 * cutting model real panel saws use and structurally incapable of producing
 * overlaps, unlike MaxRects which needs careful pruning.
 *
 * Two split rules are tried:
 *   SAS  – split along the shorter axis  (keeps a wide strip above)
 *   SLAS – split along the longer axis   (keeps a tall strip beside)
 * plus a "merge free rects" pass that recombines neighbouring offcuts so long
 * thin leftovers become usable again — the main waste saver.
 */
type GuillotineSplit = "SAS" | "SLAS";

function guillotinePack(
  itemsIn: Item[],
  SW: number,
  SH: number,
  sortKey: string,
  split: GuillotineSplit,
  allowRot: boolean,
  clr: number,
  maxSheets: number,
  minOff: number,
): { sheets: Sheet[]; unplaced: Item[]; freeFinal: FreeRect[][] } {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const unplaced: Item[] = [];
  const open: { sheet: Sheet; free: FreeRect[] }[] = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];

  /** recombine adjacent free rectangles that share a full edge */
  const mergeFree = (free: FreeRect[]) => {
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) {
        const a = free[i];
        const b = free[j];
        // side by side, same height
        if (Math.abs(a.y - b.y) < 0.01 && Math.abs(a.h - b.h) < 0.01) {
          if (Math.abs(a.x + a.w - b.x) < 0.01) { a.w += b.w; free.splice(j, 1); i = -1; break; }
          if (Math.abs(b.x + b.w - a.x) < 0.01) { a.x = b.x; a.w += b.w; free.splice(j, 1); i = -1; break; }
        }
        // stacked, same width
        if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.w - b.w) < 0.01) {
          if (Math.abs(a.y + a.h - b.y) < 0.01) { a.h += b.h; free.splice(j, 1); i = -1; break; }
          if (Math.abs(b.y + b.h - a.y) < 0.01) { a.y = b.y; a.h += b.h; free.splice(j, 1); i = -1; break; }
        }
      }
    }
  };

  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && it.w !== it.h;

    // best short-side fit across every open sheet (fills earlier sheets first)
    let best: { si: number; fi: number; w: number; h: number; rot: boolean; score: number } | null = null;
    for (let si = 0; si < open.length; si++) {
      const free = open[si].free;
      for (let fi = 0; fi < free.length; fi++) {
        const fr = free[fi];
        const opts: [number, number, boolean][] = [[pw, ph, false]];
        if (canRot) opts.push([ph, pw, true]);
        for (const [w, h, rot] of opts) {
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          // best short side leftover, tie-break on area, then earlier sheet
          const score = Math.min(fr.w - w, fr.h - h) * 1000 + (fr.w * fr.h - w * h) * 0.001 + si;
          if (!best || score < best.score) best = { si, fi, w, h, rot, score };
        }
      }
    }

    if (!best) {
      const fits = pw <= SW && ph <= SH;
      const fitsRot = canRot && ph <= SW && pw <= SH;
      if ((!fits && !fitsRot) || open.length >= maxSheets) {
        unplaced.push(it);
        continue;
      }
      open.push({ sheet: newShell(open.length), free: [{ x: 0, y: 0, w: SW, h: SH }] });
      best = { si: open.length - 1, fi: 0, w: fits ? pw : ph, h: fits ? ph : pw, rot: !fits, score: 0 };
    }

    const tgt = open[best.si];
    const fr = tgt.free[best.fi];
    tgt.sheet.placed.push({ part: it.part, x: fr.x, y: fr.y, w: best.w - clr, h: best.h - clr, rotated: best.rot });
    tgt.sheet.usedArea += it.w * it.h;

    // --- guillotine split into two DISJOINT remainders ---
    const restW = fr.w - best.w; // strip to the right of the part
    const restH = fr.h - best.h; // strip above the part
    const horizontal = split === "SAS" ? restW <= restH : restW > restH;
    const next: FreeRect[] = [];
    if (horizontal) {
      // right piece spans only the part's height; top piece spans full width
      if (restW > 0) next.push({ x: fr.x + best.w, y: fr.y, w: restW, h: best.h });
      if (restH > 0) next.push({ x: fr.x, y: fr.y + best.h, w: fr.w, h: restH });
    } else {
      // right piece spans full height; top piece spans only the part's width
      if (restW > 0) next.push({ x: fr.x + best.w, y: fr.y, w: restW, h: fr.h });
      if (restH > 0) next.push({ x: fr.x, y: fr.y + best.h, w: best.w, h: restH });
    }
    tgt.free.splice(best.fi, 1, ...next);
    // drop slivers that can never hold a part, then recombine neighbours
    for (let i = tgt.free.length - 1; i >= 0; i--) {
      if (tgt.free[i].w < 20 || tgt.free[i].h < 20) tgt.free.splice(i, 1);
    }
    mergeFree(tgt.free);
  }

  return {
    sheets: open.map((o) => o.sheet),
    unplaced,
    freeFinal: open.map((o) => o.free.filter((f) => f.w >= minOff && f.h >= minOff)),
  };
}

/* ================= shared helpers ================= */

function newShell(index: number) {
  return { index, key: "", material: "plywood" as PartMaterial, matId: null, thickness: 0, sheetW: 0, sheetH: 0, placed: [] as PlacedPart[], offcuts: [] as Offcut[], util: 0, usedArea: 0, strategy: "" };
}

function finalizeShelfSheet(sheet: Sheet, SW: number, SH: number) {
  sheet.util = sheet.usedArea / (SW * SH);
}

/* ================= group runner (sync, best-of strategies) ================= */

interface RunResult {
  sheets: Sheet[];
  unplaced: number;
  unplacedItems?: Item[];
  freeFinal?: FreeRect[][];
  score: Score;
  strategy: string;
}

const toUnplaced = (items: Item[] = [], S: Settings): UnplacedPart[] =>
  items.map((it) => {
    const maxSide = Math.max(it.w, it.h);
    const usable = usableSheetSize(S.sheetW, S.sheetH, S);
    const sheetMax = Math.max(usable.width, usable.height);
    const reason =
      maxSide > sheetMax
        ? `too large for the sheet (${Math.round(maxSide)}mm > ${Math.round(sheetMax)}mm)`
        : it.part.grain
          ? "no space left with grain locked (rotation not allowed)"
          : "sheet limit reached — increase max sheets";
    return {
      name: it.part.name,
      cabName: it.part.cabName,
      w: it.part.w,
      h: it.part.h,
      material: it.part.material,
      thickness: it.part.thickness,
      reason,
    };
  });

function noValidNestGroup(items: Item[], key: string, S: Settings): NestGroup {
  const [mat, thk, mid] = key.split("@");
  return {
    key,
    material: mat as PartMaterial,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: [],
    partCount: items.length,
    totalArea: items.reduce((area, item) => area + item.w * item.h, 0),
    avgUtil: 0,
    unplaced: items.length,
    unplacedParts: toUnplaced(items, S),
    strategy: "no-valid-layout",
  };
}

function nestGroupSync(items: Item[], key: string, S: Settings): NestGroup {
  const { width: SW, height: SH } = usableSheetSize(S.sheetW, S.sheetH, S);
  const clr = S.partClearance || S.bitDiameter * 1.05;
  // Clearance separates adjacent parts, but should not also be required at the
  // outside of a sheet. The displayed cut geometry is validated against SW/SH.
  const packW = SW + clr;
  const packH = SH + clr;
  const allowRot = !S.grainLock;
  const sheetArea = SW * SH;

  const candidates: RunResult[] = [];
  const push = (res: { sheets: Sheet[]; unplaced: Item[]; freeFinal?: FreeRect[][] }, strategy: string) => {
    attachLargestOffcut(res.sheets, res.freeFinal, SW, SH, S.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, SW, SH, S.minOffcut);
    // never accept a geometrically invalid layout
    if (!layoutIsValid(res.sheets, SW, SH)) return;
    const sc = scoreOf(res.unplaced.length, res.sheets, sheetArea);
    candidates.push({ sheets: res.sheets, unplaced: res.unplaced.length, unplacedItems: res.unplaced, score: sc, strategy });
  };

  // phase 1: shelf packing — 6 sorts × rotation on/off
  const rotOpts = allowRot ? [true, false] : [false];
  for (const rot of rotOpts) {
    for (const sort of SHELF_SORTS) {
      const res = shelfPack(items, packW, packH, sort, rot, clr, S.maxSheets);
      push(res, `shelf/${sort}${rot ? "+rot" : ""}`);
    }
  }
  // phase 2: MaxRects — sorts × heuristics
  for (const rot of rotOpts) {
    for (const sort of MR_SORTS) {
      for (const heur of MR_HEUR) {
        const res = maxRectsPack(items, packW, packH, sort, heur, rot, clr, S.maxSheets, S.minOffcut);
        push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/${sort}/${heur}${rot ? "+rot" : ""}`);
      }
    }
  }
  // phase 3: guillotine (OptiNest-style saw patterns, with offcut merging)
  for (const rot of rotOpts) {
    for (const sort of MR_SORTS) {
      for (const sp of GUILLOTINE_SPLITS) {
        const res = guillotinePack(items, packW, packH, sort, sp, rot, clr, S.maxSheets, S.minOffcut);
        push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `guillotine/${sort}/${sp}${rot ? "+rot" : ""}`);
      }
    }
  }
  // phase 4: FFD — fill-first MaxRects: a sheet is only opened when the
  // previous one has no hole left for the current part (shop favourite)
  for (const rot of rotOpts) {
    for (const sort of FFD_SORTS) {
      const res = maxRectsFFD(items, packW, packH, sort, rot, clr, S.maxSheets);
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `ffd/${sort}${rot ? "+rot" : ""}`);
    }
  }
  const minimumSheetsByArea = Math.ceil(items.reduce((area, item) => area + item.w * item.h, 0) / sheetArea);
  if (!candidates.some((candidate) => candidate.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea)) {
    for (let seed = 1; seed <= randomMaxRectsTrials(items.length); seed++) {
      const before = candidates.length;
      const res = maxRectsPack(items, packW, packH, "area_desc", "WSSF", allowRot, clr, S.maxSheets, S.minOffcut, seed, 10);
      push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/multistart-wssf/${seed}`);
      const candidate = candidates.length > before ? candidates[candidates.length - 1] : null;
      if (candidate?.unplaced === 0 && candidate.sheets.length === minimumSheetsByArea) break;
    }
  }
  if (!candidates.length) return noValidNestGroup(items, key, S);
  let best = candidates[0];
  candidates.forEach((c) => {
    if (better(c.score, best.score)) best = c;
  });
  if (refineSheetRemnants(best.sheets, items, SW, SH, packW, packH, clr, allowRot, S.minOffcut)) {
    best.score = scoreOf(best.unplaced, best.sheets, sheetArea);
    best.strategy = `${best.strategy}+remnant`;
  }

  const [mat, thk, mid] = key.split("@");
  best.sheets.forEach((s, idx) => {
    s.key = key;
    s.material = mat as PartMaterial;
    s.matId = mid && mid !== "def" ? mid : null;
    s.thickness = parseFloat(thk);
    s.index = idx;
    s.strategy = best.strategy;
    s.util = s.usedArea / sheetArea;
  });
  applySheetEdgeOffsets(best.sheets, S);
  const totalArea = items.reduce((a, i) => a + i.w * i.h, 0);
  return {
    key,
    material: mat as PartMaterial,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: best.sheets,
    partCount: items.length,
    totalArea,
    avgUtil: best.sheets.length ? best.sheets.reduce((a, s) => a + s.util, 0) / best.sheets.length : 0,
    unplaced: best.unplaced,
    unplacedParts: toUnplaced(best.unplacedItems, S),
    strategy: best.strategy,
  };
}

function groupParts(parts: Part[], S?: Settings): Map<string, Part[]> {
  const groups = new Map<string, Part[]>();
  // drop parts the user unchecked in the cut list ("In nesting") - they stay in
  // the cut list/BOM but skip sheet packing (covers sync + Web-Worker paths)
  const pool = parts.filter((p) => p.skipNest !== true);
  // MDF "auto" usable areas (a part that fits NEITHER board stays in the 2440
  // group so it is reported unplaced with a reason instead of vanishing)
  const dims24 = usableSheetSize(2440, 1220, S);
  const dims30 = usableSheetSize(3050, 1220, S);
  const uw24 = dims24.width, uh = dims24.height, uw30 = dims30.width;
  const fits = (w: number, h: number, UW: number, UH: number, locked: boolean) =>
    (w <= UW + 1e-6 && h <= UH + 1e-6) || (!locked && h <= UW + 1e-6 && w <= UH + 1e-6);
  pool.forEach((p) => {
    // Missing plywood ids are legacy references to the project's current default.
    const [, materialId] = nestingMaterialGroupKey(p, S).split("@");
    let key = `${p.material}@${p.thickness}@${materialId}`;
    // MDF auto: tall parts that only fit the big board get their own 3050 group
    if (S && p.material === "mdf" && S.mdfSheet === "auto") {
      const locked = !!p.grain;
      if (!fits(p.w, p.h, uw24, uh, locked) && fits(p.w, p.h, uw30, uh, locked)) key += SHEET_3050_TAG;
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  });
  return groups;
}

function expand(parts: Part[], S: Settings): Item[] {
  const items: Item[] = [];
  parts.forEach((p) => {
    const solidPlywood = p.material === "plywood" && plyMaterialById(S, p.matId ?? null).solid === true;
    for (let i = 0; i < p.qty; i++) {
      items.push({
        part: p,
        w: p.w,
        h: p.h,
        canRotate: !p.grain && (solidPlywood || !p.noRotate),
      });
    }
  });
  return items;
}

/* ---- public sync API (used by DXF / cut list) ---- */

/** map one group's placements back from the transposed (nestDirection Y) frame */
function untransposeGroup(g: NestGroup) {
  g.sheets.forEach((s) => {
    s.placed = s.placed.map((p) => ({ ...p, x: p.y, y: p.x, w: p.h, h: p.w }));
    s.offcuts = s.offcuts.map((o) => ({ ...o, x: o.y, y: o.x, w: o.h, h: o.w }));
  });
}

function fitsInDirection(items: Item[], dims: { w: number; h: number }, S: Settings, direction: Settings["nestDirection"]): number {
  const transposed = direction === "Y";
  const frameSettings: Settings = transposed
    ? {
        ...S,
        sheetW: dims.h,
        sheetH: dims.w,
        cncSimulation: { ...S.cncSimulation, origin: transposeOrigin(S.cncSimulation.origin) },
      }
    : { ...S, sheetW: dims.w, sheetH: dims.h };
  const { width, height } = usableSheetSize(frameSettings.sheetW, frameSettings.sheetH, frameSettings);
  return items.reduce((count, item) => {
    const w = transposed ? item.h : item.w;
    const h = transposed ? item.w : item.h;
    const canRotate = !S.grainLock && item.canRotate && w !== h;
    const fits = w <= width && h <= height;
    const fitsRotated = canRotate && h <= width && w <= height;
    return count + (fits || fitsRotated ? 1 : 0);
  }, 0);
}

function chooseNestDirection(items: Item[], dims: { w: number; h: number }, S: Settings): Settings["nestDirection"] {
  const alternate: Settings["nestDirection"] = S.nestDirection === "X" ? "Y" : "X";
  const preferredFits = fitsInDirection(items, dims, S, S.nestDirection);
  const alternateFits = fitsInDirection(items, dims, S, alternate);
  return alternateFits > preferredFits ? alternate : S.nestDirection;
}

export function nestParts(parts: Part[], S: Settings): NestGroup[] {
  const out: NestGroup[] = [];
  groupParts(parts, S).forEach((plist, key) => {
    // per-material sheet size: plywood/back locked 2440×1220 · MDF per Settings
    // (auto splits tall parts onto 3050×1220 via dimsForGroup)
    const dims = dimsForGroup(key, S);
    let items = expand(plist, S);
    const direction = chooseNestDirection(items, dims, S);
    const S2: Settings = { ...S, sheetW: dims.w, sheetH: dims.h };
    if (direction === "Y") {
      // transpose: nest into (SH x SW) then map back
      items = items.map((i) => ({ ...i, w: i.h, h: i.w }));
      S2.sheetW = dims.h;
      S2.sheetH = dims.w;
      S2.cncSimulation = { ...S.cncSimulation, origin: transposeOrigin(S.cncSimulation.origin) };
    }
    const g = nestGroupSync(items, key, S2);
    g.clampAxis = direction;
    g.sheets.forEach((s) => {
      s.sheetW = dims.w;
      s.sheetH = dims.h;
    });
    if (direction === "Y") untransposeGroup(g);
    out.push(g);
  });
  out.sort((a, b) => a.key.localeCompare(b.key));
  return out;
}

/* ---- async API with live progress/snapshots and stop support ---- */

export interface NestRunProgress {
  running: boolean;
  phase: string;
  done: number;
  total: number;
  strategyDone?: number;
  strategyTotal?: number;
  groups: NestGroup[];
}

export async function runNesting(
  parts: Part[],
  S: Settings,
  onProgress: (p: NestRunProgress) => void,
  shouldStop: () => boolean,
): Promise<NestGroup[]> {
  const groups: NestGroup[] = [];
  const entries = [...groupParts(parts, S).entries()];
  const total = entries.length;
  let done = 0;
  for (const [key, plist] of entries) {
    if (shouldStop()) break;
    onProgress({ running: true, phase: `Optimizing ${key} …`, done, total, groups: [...groups] });
    await yield0();
    // iterative strategy evaluation with budget: run strategies one tick at a time.
    // (same transpose contract as the sync path so the UI preview, BOM counts
    // and DXF output always agree, whatever nestDirection is set)
    let items = expand(plist, S);
    const dims = dimsForGroup(key, S);
    const direction = chooseNestDirection(items, dims, S);
    const S2: Settings = { ...S, sheetW: dims.w, sheetH: dims.h };
    if (direction === "Y") {
      items = items.map((i) => ({ ...i, w: i.h, h: i.w }));
      S2.sheetW = dims.h;
      S2.sheetH = dims.w;
      S2.cncSimulation = { ...S.cncSimulation, origin: transposeOrigin(S.cncSimulation.origin) };
    }
    const g = await nestGroupBudget(items, key, S2, shouldStop, (strategyDone, strategyTotal) => {
      if (shouldStop()) return;
      onProgress({
        running: true,
        phase: `Optimizing ${key} — testing layout ${strategyDone}/${strategyTotal}`,
        done,
        total,
        strategyDone,
        strategyTotal,
        groups: [...groups],
      });
    });
    g.clampAxis = direction;
    g.sheets.forEach((s) => {
      s.sheetW = dims.w;
      s.sheetH = dims.h;
    });
    if (direction === "Y") untransposeGroup(g);
    groups.push(g);
    done++;
    onProgress({ running: true, phase: `Finished ${key} — ${g.sheets.length} sheet(s), ${(g.avgUtil * 100).toFixed(1)}% util (${g.strategy})`, done, total, groups: [...groups] });
    await yield0();
  }
  onProgress({ running: false, phase: "Done", done, total, groups: [...groups] });
  return groups;
}

/** strategy-by-strategy evaluation honoring the time budget and live best */
async function nestGroupBudget(
  itemsIn: Item[],
  key: string,
  S: Settings,
  shouldStop: () => boolean,
  onStrategy: (strategyDone: number, strategyTotal: number) => void,
): Promise<NestGroup> {
  const started = Date.now();
  const budgetMs = Math.max(300, S.timeBudget * 1000);
  const { width: SW, height: SH } = usableSheetSize(S.sheetW, S.sheetH, S);
  const clr = S.partClearance || S.bitDiameter * 1.05;
  const packW = SW + clr;
  const packH = SH + clr;
  const allowRot = !S.grainLock;
  const sheetArea = SW * SH;

  const plan: (() => RunResult)[] = [];
  const toRunResult = (
    result: { sheets: Sheet[]; unplaced: Item[]; freeFinal?: FreeRect[][] },
    strategy: string,
  ): RunResult => {
    attachLargestOffcut(result.sheets, result.freeFinal, SW, SH, S.minOffcut);
    return {
      sheets: result.sheets,
      unplaced: result.unplaced.length,
      unplacedItems: result.unplaced,
      freeFinal: result.freeFinal,
      score: scoreOf(result.unplaced.length, result.sheets, sheetArea),
      strategy,
    };
  };
  const rotOpts = allowRot ? [true, false] : [false];
  const primaryRotation = rotOpts[0];
  plan.push(() => {
    const r = shelfPack(itemsIn, packW, packH, "area_desc", primaryRotation, clr, S.maxSheets);
    return toRunResult(r, `shelf/area_desc${primaryRotation ? "+rot" : ""}`);
  });
  plan.push(() => {
    const r = maxRectsPack(itemsIn, packW, packH, "area_desc", "WSSF", primaryRotation, clr, S.maxSheets, S.minOffcut);
    return toRunResult(r, `maxrects/area_desc/WSSF${primaryRotation ? "+rot" : ""}`);
  });
  for (let seed = 1; seed <= randomMaxRectsTrials(itemsIn.length); seed++) {
    plan.push(() => {
      const r = maxRectsPack(itemsIn, packW, packH, "area_desc", "WSSF", allowRot, clr, S.maxSheets, S.minOffcut, seed, 10);
      return toRunResult(r, `maxrects/multistart-wssf/${seed}`);
    });
  }
  for (const rot of rotOpts) {
    for (const sort of SHELF_SORTS)
      plan.push(() => {
        const r = shelfPack(itemsIn, packW, packH, sort, rot, clr, S.maxSheets);
        return toRunResult(r, `shelf/${sort}${rot ? "+rot" : ""}`);
      });
    for (const sort of MR_SORTS)
      for (const heur of MR_HEUR)
        plan.push(() => {
          const r = maxRectsPack(itemsIn, packW, packH, sort, heur, rot, clr, S.maxSheets, S.minOffcut);
          return toRunResult(r, `maxrects/${sort}/${heur}${rot ? "+rot" : ""}`);
        });
    for (const sort of MR_SORTS)
      for (const sp of GUILLOTINE_SPLITS)
        plan.push(() => {
          const r = guillotinePack(itemsIn, packW, packH, sort, sp, rot, clr, S.maxSheets, S.minOffcut);
          return toRunResult(r, `guillotine/${sort}/${sp}${rot ? "+rot" : ""}`);
        });
    for (const sort of FFD_SORTS)
      plan.push(() => {
        const r = maxRectsFFD(itemsIn, packW, packH, sort, rot, clr, S.maxSheets);
        return toRunResult(r, `ffd/${sort}${rot ? "+rot" : ""}`);
      });
  }
  let best: RunResult | null = null;
  let lastYieldAt = started;
  for (let index = 0; index < plan.length; index++) {
    if (shouldStop() || Date.now() - started >= budgetMs) break;
    onStrategy(index + 1, plan.length);
    const step = plan[index];
    const res = step();
    const shouldYield = (index + 1) % 16 === 0 || Date.now() - lastYieldAt >= 50;
    trimOffcutsToUsableSheet(res.sheets, SW, SH, S.minOffcut);
    // discard any layout that is not geometrically valid
    if (!layoutIsValid(res.sheets, SW, SH)) {
      if (shouldYield) {
        await yield0();
        lastYieldAt = Date.now();
      }
      continue;
    }
    if (!best || better(res.score, best.score)) best = res;
    if (shouldYield) {
      await yield0();
      lastYieldAt = Date.now();
    }
  }
  if (!best) return noValidNestGroup(itemsIn, key, S);
  if (refineSheetRemnants(best.sheets, itemsIn, SW, SH, packW, packH, clr, allowRot, S.minOffcut)) {
    best.score = scoreOf(best.unplaced, best.sheets, sheetArea);
    best.strategy = `${best.strategy}+remnant`;
  }

  const [mat, thk, mid] = key.split("@");
  best.sheets.forEach((s, idx) => {
    s.key = key;
    s.material = mat as PartMaterial;
    s.matId = mid && mid !== "def" ? mid : null;
    s.thickness = parseFloat(thk);
    s.index = idx;
    s.strategy = best!.strategy;
    s.util = s.usedArea / sheetArea;
  });
  applySheetEdgeOffsets(best.sheets, S);
  return {
    key,
    material: mat as PartMaterial,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: best.sheets,
    partCount: itemsIn.length,
    totalArea: itemsIn.reduce((a, i) => a + i.w * i.h, 0),
    avgUtil: best.sheets.length ? best.sheets.reduce((a, s) => a + s.util, 0) / best.sheets.length : 0,
    unplaced: best.unplaced,
    unplacedParts: toUnplaced(best.unplacedItems, S),
    strategy: best.strategy,
  };
}

const yield0 = () => new Promise<void>((r) => setTimeout(r, 0));

/* ---- category colors ---- */
export function partColor(p: Part): string {
  if (p.name.startsWith("Door") || p.name.startsWith("Drawer front") || p.name.startsWith("Kitchen drawer front") || p.name.startsWith("Fixed") || p.name.startsWith("Sliding") || p.name.startsWith("Glass")) return "#7dd3fc";
  if (p.name.includes("drawer") || p.name.includes("Drawer")) return "#f0abfc";
  if (p.name.startsWith("Back")) return "#94a3b8";
  if (p.name.toLowerCase().includes("shelf")) return "#6ee7b7";
  if (p.name.toLowerCase().includes("kick")) return "#fbbf24";
  return "#f5b33c";
}
