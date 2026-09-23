"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// tests/drawerHardware.regression.test.ts
var import_strict = __toESM(require("node:assert/strict"), 1);

// src/lib/defaults.ts
var uid = () => Math.random().toString(36).slice(2, 10);
var DEFAULT_PLY_ID = "ply-default";
var DEFAULT_PLY_COLOR = "#b78a58";
var DOMICILE_PROFILE_ID = "domicile-standard";
var DEFAULT_DRAWER_PROFILE_ID = DOMICILE_PROFILE_ID;
var STOCK_PLY_NAME = "Default Polyboard";
var PLY_WHITE = "#f2f1ed";
var defaultPlyMaterials = () => [
  { id: DEFAULT_PLY_ID, name: "Plywood White", color: PLY_WHITE, opacity: 1, solid: true },
  { id: "ply-grain", name: "Plywood (grain)", color: DEFAULT_PLY_COLOR, opacity: 1 }
];
function plyMaterialsOf(S) {
  return Array.isArray(S.plyMaterials) && S.plyMaterials.length ? S.plyMaterials : defaultPlyMaterials();
}
function defaultPlyId(S) {
  return plyMaterialById(S, S.defaultPlyId).id;
}
function plyMaterialById(S, id) {
  const lib = plyMaterialsOf(S);
  if (id) {
    const hit = lib.find((m) => m.id === id);
    if (hit) return hit;
  }
  const def = lib.find((m) => m.id === S.defaultPlyId);
  return def ?? lib[0];
}
var plyMaterialOf = (S, cab2) => plyMaterialById(S, cab2.matId);
var AVAILABLE_DRAWER_DEPTHS = [25, 30, 35, 40, 45, 50];
var DEFAULT_SLIDE_HOLE_PATTERNS = {
  "25": [39, 71, 125, 217],
  "30": [39, 71, 150, 267],
  "35": [39, 71, 175, 317],
  "40": [39, 71, 200, 367],
  "45": [39, 71, 225, 417],
  "50": [39, 71, 250, 467],
  // kitchen-mode drawers use a dedicated industry pattern (always 50cm slide)
  kitchen: [38, 61, 261.5, 294.5]
};
function normalizeSlidePatterns(p) {
  const out = {};
  for (const k of [...AVAILABLE_DRAWER_DEPTHS.map(String), "kitchen"]) {
    const arr = p?.[k];
    out[k] = Array.isArray(arr) && arr.length ? arr.map(Number) : [...DEFAULT_SLIDE_HOLE_PATTERNS[k]];
  }
  return out;
}
function migrateSettings(raw) {
  const base = { ...DEFAULT_SETTINGS, ...raw ?? {} };
  const patArr = raw?.slideHolePattern;
  if (Array.isArray(patArr) && patArr.length) {
    base.slideHolePatterns = Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((k) => [String(k), patArr.map(Number)]));
  }
  base.slideHolePatterns = normalizeSlidePatterns(base.slideHolePatterns);
  base.drawerProfiles = normalizeDrawerProfiles(raw?.drawerProfiles ?? [{
    ...domicileProfile(),
    holePatterns: Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((cm) => [String(cm), [...base.slideHolePatterns[String(cm)]]]))
  }]);
  if (!base.drawerProfiles.some((p) => p.id === base.defaultDrawerProfileId && !p.archived)) {
    base.defaultDrawerProfileId = DOMICILE_PROFILE_ID;
  }
  base.sheetW = 2440;
  base.sheetH = 1220;
  if (base.mdfSheet !== "3050x1220" && base.mdfSheet !== "2440x1220") base.mdfSheet = "auto";
  const savedLib = Array.isArray((raw ?? {}).plyMaterials) ? (raw ?? {}).plyMaterials : null;
  const lib = (savedLib && savedLib.length ? savedLib : defaultPlyMaterials()).map((m) => ({
    id: m.id || uid(),
    name: (m.name || "Plywood").trim(),
    color: /^#[0-9a-fA-F]{6}$/.test(m.color || "") ? m.color : DEFAULT_PLY_COLOR,
    opacity: Math.min(1, Math.max(0.05, Number(m.opacity) || 1)),
    solid: m.solid === true,
    grainRot: m.grainRot === 90 ? 90 : 0
  }));
  for (const m of lib) {
    if (m.id === DEFAULT_PLY_ID && m.name === STOCK_PLY_NAME && m.color === DEFAULT_PLY_COLOR && !m.solid) {
      m.name = "Plywood White";
      m.color = PLY_WHITE;
      m.solid = true;
    }
  }
  base.plyMaterials = lib;
  base.defaultPlyId = lib.some((m) => m.id === base.defaultPlyId) ? base.defaultPlyId : lib[0].id;
  base.bomWastePct = wastePctOf(base);
  return base;
}
var DEFAULT_SETTINGS = {
  bodyThk: 16.5,
  mdfThk: 19,
  backThk: 5,
  glassThk: 19,
  // glass / aluminum door front thickness (deducted from carcass depth)
  drawerThk: 16.5,
  bitDiameter: 4,
  holeDiameter: 4.9,
  slideHoleDiameter: 4.9,
  shelfGapMin: 300,
  shelfGapMax: 350,
  shelfGapTarget: 325,
  shelfIncrease: 0.5,
  shelfFrontSetback: 5,
  shelfHoleCenter: 39,
  shelfHoleSpacing: 32,
  shelfHolesPerSide: 3,
  kickHeight: 100,
  kickDepth: 50,
  doorGap: 3,
  dividerDeduct: 33,
  grooveWidth: 5.7,
  grooveFromBottom: 12,
  grooveShorter: 20,
  slotWidth: 18,
  slotFromFront: 80,
  sheetW: 2440,
  // locked: plywood / veneer-back sheets are always 2440 × 1220
  sheetH: 1220,
  mdfSheet: "auto",
  bandMarkers: true,
  railSuitsH: 1100,
  railDressesH: 1750,
  railDouble1: 1e3,
  railDouble2: 2e3,
  railShelfGap: 60,
  railShelfMinGap: 250,
  /* ---- hinge boring (universal 35mm hinge — cups bored in the DOOR) ---- */
  hingeCupDiameter: 35,
  // universal hinge — 35mm cup bored in the DOOR (never the side panels)
  hingeCupDepth: 12.5,
  // standard cup depth
  hingeCupEdge: 21.5,
  // cup CENTER distance from the hinge-side door edge
  mdfFinish: "white",
  // MDF doors/covers default to white (no edge banding)
  glassColor: "#bcd8e8",
  glassOpacity: 0.32,
  frameColor: "#c9ccd4",
  sheetMargin: 10,
  partClearance: 4.1,
  maxSheets: 50,
  timeBudget: 8,
  sheetFullThreshold: 0.9,
  grainLock: false,
  nestFrom: "bottom left",
  nestDirection: "X",
  minOffcut: 300,
  colorPlywood: DEFAULT_PLY_COLOR,
  colorMdf: "#d8d4ca",
  colorBack: "#a08a6a",
  colorKick: "#b78a58",
  // matches plywood by default
  colorEdge: "#f5b33c",
  opacityPlywood: 1,
  opacityMdf: 1,
  opacityBack: 1,
  opacityKick: 1,
  hiddenFrontDeduct: 57,
  hiddenFrontInset: 30,
  kickInNesting: true,
  clampHoles: true,
  plyMaterials: defaultPlyMaterials(),
  defaultPlyId: DEFAULT_PLY_ID,
  // drawer drilling & box (formerly hardcoded)
  slideHolePatterns: DEFAULT_SLIDE_HOLE_PATTERNS,
  drawerHoleYStart: 60,
  drawerHoleYStep: 55,
  // kitchen drawers use their own hole-height rule (industry pattern)
  kitchenHoleYStart: 75,
  kitchenHoleLastOffset: 55,
  drawerBoxFrontDeduct: 33,
  drawerBoxBackDeduct: 49,
  drawerBoxHiddenExtra: 50,
  drawerBoxDepthFix: 7,
  // drawer slide HARDWARE profiles — DOMICILE ships built in (unverified/local)
  drawerProfiles: defaultDrawerProfiles(),
  defaultDrawerProfileId: DEFAULT_DRAWER_PROFILE_ID,
  // BOM waste / loss allowance — every net BOM qty gets an "order" qty on top
  bomWastePct: 10
};
function wastePctOf(S) {
  const v = Number(S?.bomWastePct);
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 10;
}
var DRAWER_HOLE_PATTERNS = {
  25: [39, 71, 125, 217],
  30: [39, 71, 150, 267],
  35: [39, 71, 175, 317],
  40: [39, 71, 200, 367],
  45: [39, 71, 225, 417],
  50: [39, 71, 250, 467]
};
var FIRST_DRAWER_HOLE_HEIGHT = 60;
var DRAWER_HEIGHT_INCREMENT = 55;
function getDrawerHolePattern(slideDepthCm) {
  const d = Math.round(slideDepthCm);
  if (DRAWER_HOLE_PATTERNS[d]) return DRAWER_HOLE_PATTERNS[d];
  const lower = [...AVAILABLE_DRAWER_DEPTHS].reverse().find((x) => x <= d);
  return DRAWER_HOLE_PATTERNS[lower ?? AVAILABLE_DRAWER_DEPTHS[0]];
}
var KITCHEN_SLIDE_CM = 50;
var KITCHEN_SLIDE_PATTERN = [38, 61, 261.5, 294.5];
var KITCHEN_FIRST_HOLE_Y = 75;
var KITCHEN_LAST_DRAWER_OFFSET = 55;
function domicileProfile() {
  return {
    id: DOMICILE_PROFILE_ID,
    brand: "DOMICILE",
    model: "DOMICILE Local Ball-Bearing",
    lengthsCm: [...AVAILABLE_DRAWER_DEPTHS],
    holePatterns: Object.fromEntries(
      AVAILABLE_DRAWER_DEPTHS.map((d) => [String(d), [...DEFAULT_SLIDE_HOLE_PATTERNS[String(d)] ?? getDrawerHolePattern(d)]])
    ),
    verified: false,
    notes: "Local brand baseline \u2014 numbers come from the project per-depth table, NOT a manufacturer drawing. Measure the slide you actually buy, correct the patterns, then tick Verified and record the source."
  };
}
function defaultDrawerProfiles() {
  return [domicileProfile()];
}
var posInt = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
function migrateDrawerProfile(p, fallbackId) {
  const lengths = Array.from(new Set((Array.isArray(p?.lengthsCm) ? p.lengthsCm : []).map(posInt).filter((n) => n > 0))).sort((a, b) => a - b);
  const raw = p?.holePatterns && typeof p.holePatterns === "object" ? p.holePatterns : {};
  const holePatterns = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = posInt(k);
    const arr = Array.isArray(v) ? v.map(Number).filter((n) => Number.isFinite(n) && n > 0) : [];
    if (key > 0 && arr.length) holePatterns[String(key)] = arr;
  }
  const back = Number(p?.boxBackDeduct);
  const depthFix = Number(p?.boxDepthFix);
  return {
    id: typeof p?.id === "string" && p.id.trim() ? p.id : fallbackId ?? uid(),
    brand: String(p?.brand ?? "").trim() || "DOMICILE",
    model: String(p?.model ?? "").trim() || "Unnamed slide",
    lengthsCm: lengths.length ? lengths : [...AVAILABLE_DRAWER_DEPTHS],
    holePatterns,
    verified: p?.verified === true,
    source: String(p?.source ?? "").trim() || void 0,
    boxBackDeduct: p?.boxBackDeduct != null && Number.isFinite(back) && back >= 0 ? back : void 0,
    boxDepthFix: p?.boxDepthFix != null && Number.isFinite(depthFix) && depthFix >= 0 ? depthFix : void 0,
    notes: String(p?.notes ?? "").trim() || void 0,
    archived: p?.archived === true
  };
}
function normalizeDrawerProfiles(list) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const p = migrateDrawerProfile(raw);
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  if (!out.some((p) => p.id === DOMICILE_PROFILE_ID)) out.unshift(domicileProfile());
  return out;
}
function resolveDrawerProfile(id, S) {
  const list = normalizeDrawerProfiles(S?.drawerProfiles);
  return list.find((p) => p.id === id) ?? list.find((p) => p.id === S?.defaultDrawerProfileId) ?? list.find((p) => p.id === DOMICILE_PROFILE_ID) ?? list[0];
}
function profileSignature(p) {
  if (!p) return "";
  const lens = [...p.lengthsCm].sort((a, b) => a - b);
  const pats = lens.map((l) => `${l}:${(p.holePatterns[String(l)] ?? []).join(",")}`);
  return `b${p.boxBackDeduct ?? "-"}|d${p.boxDepthFix ?? "-"}|${pats.join("|")}`;
}
var DOOR_GAP_BETWEEN_DOUBLE = 3;
var doorHingeCount = (doorH) => doorH < 900 ? 2 : doorH < 1800 ? 3 : doorH < 2400 ? 4 : doorH < 3e3 ? 5 : 6;
var mkColumn = (p) => ({
  id: uid(),
  width: 0,
  shelves: 0,
  door: null,
  drawers: [],
  drawerAlign: "bottom",
  // drawer bank sits at the section bottom unless changed
  ...p
});
var TYPE_META = {
  custom: { label: "Custom Cabinet", desc: "Blank cabinet \u2014 configure everything", dims: [600, 720, 560], kick: true, kitchen: false },
  base: { label: "Base Unit", desc: "Floor unit with toe kick", dims: [600, 720, 560], kick: true, kitchen: true },
  wall: { label: "Wall Unit", desc: "No kick, wall hung", dims: [600, 720, 350], kick: false, kitchen: true },
  tall: { label: "Tall Unit", desc: "Pantry / oven housing", dims: [600, 2100, 560], kick: true, kitchen: true },
  cornerBase: { label: "Corner Base", desc: "5-sided pentagon footprint", dims: [900, 720, 900], kick: true, kitchen: true },
  cornerWall: { label: "Corner Wall", desc: "5-sided, wall hung", dims: [700, 720, 700], kick: false, kitchen: true },
  baseDoorFixed: { label: "Base + Door & Fixed", desc: "Door over fixed panel", dims: [600, 720, 560], kick: true, kitchen: false },
  L: { label: "L Cabinet", desc: "Side panels notched at top-front corner", dims: [600, 720, 560], kick: true, kitchen: true },
  C: { label: "C Cabinet", desc: "Side panels with top + mid notches", dims: [600, 720, 560], kick: true, kitchen: true }
};
var DEFAULT_CUTS = {
  lCutW: 27,
  lCutH: 58,
  cCutW: 27,
  cCutTopH: 58,
  cCutMidH: 75,
  cCutOffsetFromBottom: 290
};
function shelfGap(H, n, S) {
  return (H - n * S.bodyThk) / (n + 1);
}
function recommendedShelves(H, S) {
  let bestN = -1;
  let bestScore = Infinity;
  for (let n = 0; n < 30; n++) {
    const gap = shelfGap(H, n, S);
    if (gap >= S.shelfGapMin && gap <= S.shelfGapMax) {
      const sc = Math.abs(gap - S.shelfGapTarget);
      if (sc < bestScore) {
        bestScore = sc;
        bestN = n;
      }
    }
  }
  if (bestN >= 0) return bestN;
  for (let n = 0; n < 30; n++) {
    const gap = shelfGap(H, n, S);
    if (gap >= S.shelfGapMin - 25 && gap <= S.shelfGapMax + 25) {
      const sc = Math.abs(gap - S.shelfGapTarget) * 2;
      if (sc < bestScore) {
        bestScore = sc;
        bestN = n;
      }
    }
  }
  if (bestN >= 0) return bestN;
  if (H >= 400) {
    let fb = 1, fbScore = Infinity;
    for (let n = 1; n < 30; n++) {
      const sc = Math.abs(shelfGap(H, n, S) - S.shelfGapTarget);
      if (sc < fbScore) {
        fbScore = sc;
        fb = n;
      }
    }
    return fb;
  }
  return 0;
}
var row = (h, cols) => ({ id: uid(), h, columns: cols });
function defaultRows(type, height, width, S = DEFAULT_SETTINGS) {
  void width;
  const kick = TYPE_META[type].kick ? S.kickHeight : 0;
  const BH = height - kick;
  const shel = (H) => recommendedShelves(H, S);
  if (BH < 300) return [row(Math.max(80, BH), [mkColumn()])];
  switch (type) {
    case "custom":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "wall":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "base":
    case "L":
    case "C":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "tall": {
      const lower = Math.round(BH * 0.62);
      return [
        row(lower, [mkColumn({ shelves: shel(lower) })]),
        row(BH - lower, [mkColumn({ shelves: shel(BH - lower) })])
      ];
    }
    case "cornerBase":
    case "cornerWall":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "baseDoorFixed": {
      const fixed = Math.min(200, Math.round(BH * 0.24));
      return [row(fixed, [mkColumn()]), row(BH - fixed, [mkColumn({ shelves: Math.max(1, shel(BH - fixed)) })])];
    }
  }
}
function makeCabinet(type, w, h, d, name) {
  const meta = TYPE_META[type];
  void meta;
  const W = Math.max(120, Math.round(w));
  const H = Math.max(120, Math.round(h));
  const D = Math.max(100, Math.round(d));
  return {
    id: uid(),
    name: name.trim() || meta.label,
    type,
    width: W,
    height: H,
    depth: D,
    qty: 1,
    isKitchen: false,
    // kitchen mode is OFF until the user turns it on
    hasToeKick: false,
    // toe kick is OFF until the user enables it
    hasFronts: false,
    // MDF fronts are OFF until the user adds a door / enables a front
    hasBack: true,
    rows: defaultRows(type, H, W),
    ...DEFAULT_CUTS
  };
}
var reId = (c) => ({
  ...c,
  id: uid(),
  rows: c.rows.map((r) => ({
    ...r,
    id: uid(),
    columns: r.columns.map((col) => ({
      ...col,
      id: uid(),
      door: col.door ? { ...col.door } : null,
      drawers: col.drawers.map((d) => ({ ...d, id: uid() }))
    }))
  }))
});
var duplicateCabinet = (c, name) => ({
  ...reId(c),
  name: name ?? nextCopyName(c.name),
  qty: 1
});
function nextCopyName(name, taken = []) {
  const m = name.match(/^(.*?)(\d+)(\D*)$/);
  const build = (n2) => {
    if (!m) return `${name}-${n2}`;
    const pad = m[2].length;
    return `${m[1]}${String(n2).padStart(pad, "0")}${m[3]}`;
  };
  let n = m ? parseInt(m[2], 10) + 1 : 2;
  const used = new Set(taken);
  let out = build(n);
  while (used.has(out)) out = build(++n);
  return out;
}

// src/lib/drawerHardware.ts
function assignDrawerProfile(id, settings2) {
  if (!id) return { profileId: void 0, profileSnapshot: void 0, pinnedProfileId: void 0, pinnedProfileSig: void 0 };
  const profile2 = resolveDrawerProfile(id, settings2);
  const snapshot = JSON.parse(JSON.stringify(profile2));
  snapshot.boxBackDeduct = profile2.boxBackDeduct ?? settings2.drawerBoxBackDeduct;
  snapshot.boxDepthFix = profile2.boxDepthFix ?? settings2.drawerBoxDepthFix;
  return { profileId: profile2.id, profileSnapshot: snapshot, pinnedProfileId: profile2.id, pinnedProfileSig: profileSignature(profile2) };
}

// src/lib/model.ts
var hasKick = (c, S) => {
  if (typeof c === "string") return TYPE_META[c].kick;
  void S;
  return c.hasToeKick === true && TYPE_META[c.type].kick;
};
var kickH = (c, S) => hasKick(c) ? S.kickHeight : 0;
var backThkOf = (c, S) => c.hasBack !== false && c.backMaterial === "plywood" ? S.bodyThk : S.backThk;
var carcassDepth = (c, S) => Math.max(40, c.depth - (c.hasFronts !== false ? frontThk(c, S) : 0) - (c.hasBack !== false ? backThkOf(c, S) : 0));
function frontThk(c, S) {
  for (const r of c.rows) for (const col of r.columns) if (col.door) {
    const d = col.door;
    if (d.material === "glass") return S.glassThk;
    return d.material === "mdf" ? d.mdfThk || S.mdfThk : S.bodyThk;
  }
  return S.mdfThk;
}
var isCorner = (t) => t === "cornerBase" || t === "cornerWall";
var isNotched = (t) => t === "L" || t === "C";
var stackOn = (c) => Array.isArray(c.stack) && c.stack.length >= 2 && c.stack.every((h) => h > 0);
var stackedHeights = (c) => stackOn(c) ? c.stack : [];
function sidePanelOutline(cab2, BH, depth) {
  const D = depth ?? cab2.depth;
  if (cab2.type === "L") {
    const cw = Math.min(Math.max(0, cab2.lCutW), D - 10);
    const ch = Math.min(Math.max(0, cab2.lCutH), BH - 10);
    if (cw <= 0 || ch <= 0) return rectOutline(D, BH);
    return [
      [0, 0],
      [D, 0],
      [D, BH - ch],
      [D - cw, BH - ch],
      [D - cw, BH],
      [0, BH]
    ];
  }
  if (cab2.type === "C") {
    const cw = Math.min(Math.max(0, cab2.cCutW), D - 10);
    const th = Math.min(Math.max(0, cab2.cCutTopH), BH - 10);
    const mh = Math.max(0, cab2.cCutMidH);
    const m0 = Math.max(0, cab2.cCutOffsetFromBottom);
    const m1 = Math.min(m0 + mh, BH - th - 10);
    if (cw <= 0) return rectOutline(D, BH);
    const pts = [[0, 0], [D, 0]];
    if (mh > 0 && m1 > m0) pts.push([D, m0], [D - cw, m0], [D - cw, m1], [D, m1]);
    if (th > 0) pts.push([D, BH - th], [D - cw, BH - th], [D - cw, BH]);
    else pts.push([D, BH]);
    pts.push([0, BH]);
    return pts;
  }
  return rectOutline(D, BH);
}
var rectOutline = (w, h) => [
  [0, 0],
  [w, 0],
  [w, h],
  [0, h]
];
var pentagonOutline = (w, h, K) => [
  [0, 0],
  [w, 0],
  [w, K],
  [K, h],
  [0, h]
];
var mirrorOutline = (pts, w) => pts.map(([x, y]) => [w - x, y]).reverse();
function columnLayoutIn(innerW, cols, S) {
  const T = S.bodyThk;
  const n = cols.length;
  if (n === 0) return [];
  const dividers = (n - 1) * T;
  const avail = Math.max(40, innerW - dividers);
  const fixed = cols.reduce((a, c) => a + (c.width > 0 ? c.width : 0), 0);
  const flexCount = cols.filter((c) => c.width <= 0).length;
  const flexW = flexCount > 0 ? Math.max(40, (avail - fixed) / flexCount) : 0;
  let x = 0;
  return cols.map((c, i) => {
    const w = c.width > 0 ? c.width : flexW;
    const item = { col: c, x, w, first: i === 0, last: i === n - 1 };
    x += w + T;
    return item;
  });
}
function columnLayout(cab2, row2, S) {
  return columnLayoutIn(cab2.width - 2 * S.bodyThk, row2.columns ?? [], S);
}
function coverThk(cv, S) {
  const mat = cv.mat ?? "mdf";
  return Number.isFinite(cv.thk) && cv.thk > 0 ? cv.thk : mat === "mdf" ? S.mdfThk : S.bodyThk;
}
var coverW0 = (cab2, cv) => Number.isFinite(cv.w) && cv.w > 0 ? cv.w : cv.side === "T" || cv.side === "B" ? cab2.width : cab2.depth;
var coverH0 = (cab2, cv) => Number.isFinite(cv.h) && cv.h > 0 ? cv.h : cv.side === "T" || cv.side === "B" ? cab2.depth : cab2.height;
var coverLeftThk = (cab2, S, covers = cab2.covers ?? []) => {
  const l = covers.find((c) => c.side === "L");
  return l ? coverThk(l, S) : 0;
};
var coverRightThk = (cab2, S, covers = cab2.covers ?? []) => {
  const r = covers.find((c) => c.side === "R");
  return r ? coverThk(r, S) : 0;
};
var coverSpanWidth = (cab2, S, covers = cab2.covers ?? []) => Math.round((cab2.width + coverLeftThk(cab2, S, covers) + coverRightThk(cab2, S, covers)) * 10) / 10;
function coverPanelDims(cab2, S, cv, covers = cab2.covers ?? []) {
  const thk = coverThk(cv, S);
  const w0 = coverW0(cab2, cv);
  const w = cv.side === "T" || cv.side === "B" ? Math.max(Math.max(5, w0), coverSpanWidth(cab2, S, covers)) : Math.max(5, w0);
  return { w: Math.round(w * 10) / 10, h: Math.max(5, Math.round(coverH0(cab2, cv) * 10) / 10), thk };
}
function columnFaceWidth(_cab, lay, S) {
  const T = S.bodyThk;
  return lay.w + (lay.first ? T : T / 2) + (lay.last ? T : T / 2);
}
function drawerProfileOf(dr, S) {
  if (dr.profileId && dr.profileSnapshot?.id === dr.profileId) return dr.profileSnapshot;
  return resolveDrawerProfile(dr.profileId, S);
}
function drawerBoxDims(faceW, drawer2, S) {
  const slideMm = drawer2.slideDepthCm * 10;
  const prof = drawerProfileOf(drawer2, S);
  const backDeduct = (drawer2.profileId ? prof.boxBackDeduct : void 0) ?? S.drawerBoxBackDeduct;
  const depthFix = (drawer2.profileId ? prof.boxDepthFix : void 0) ?? S.drawerBoxDepthFix;
  const boxW = Math.max(100, faceW - S.bodyThk - backDeduct - (drawer2.hidden ? S.drawerBoxHiddenExtra : 0));
  const boxD = Math.max(50, slideMm - depthFix);
  const sideH = Math.max(60, drawer2.frontHeight - 50);
  const fbH = Math.max(40, sideH - 25);
  return { slideMm, boxW, boxD, sideH, fbH, backDeduct, profile: prof };
}
function drawerHoleHeights(drawers, S) {
  const yStart = S.drawerHoleYStart ?? FIRST_DRAWER_HOLE_HEIGHT;
  const yStep = S.drawerHoleYStep ?? DRAWER_HEIGHT_INCREMENT;
  let cum = 0;
  return drawers.map((d, i) => {
    const y = i === 0 ? yStart : yStep + cum;
    cum += d.frontHeight;
    return y;
  });
}
function kitchenHoleHeights(drawers, S) {
  const n = drawers.length;
  const start = S.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y;
  const last = S.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET;
  let cum = 0;
  return drawers.map((d, i) => {
    const y = i === 0 ? start : i === n - 1 ? cum + last : start + cum;
    cum += d.frontHeight;
    return y;
  });
}
function autoDrawerHoleY(drawers, isKitchen, i, S) {
  const ys = isKitchen ? kitchenHoleHeights(drawers, S) : drawerHoleHeights(drawers, S);
  return ys[Math.min(i, Math.max(0, ys.length - 1))];
}
function effectiveDrawerHoleY(dr, drawers, isKitchen, i, S) {
  return typeof dr.yOffset === "number" && Number.isFinite(dr.yOffset) ? dr.yOffset : autoDrawerHoleY(drawers, isKitchen, i, S);
}
function drawerBank(col, rowH, S) {
  const h = col.drawers.reduce((a, d) => a + d.frontHeight, 0);
  if (h <= 0) return { y: 0, h: 0 };
  void S;
  const align = col.drawerAlign ?? "bottom";
  const maxY = Math.max(0, rowH - h);
  const y = align === "top" ? maxY : align === "custom" ? Math.min(Math.max(0, col.drawerOffsetY ?? 0), maxY) : 0;
  return { y, h };
}
function resolveSlidePatternX(dr, isKitchen, S) {
  if (dr.holePatternX && dr.holePatternX.length) return dr.holePatternX;
  const dCm = Math.round(dr.slideDepthCm);
  if (dr.profileId) {
    const pat = drawerProfileOf(dr, S).holePatterns[String(dCm)];
    if (pat && pat.length) return pat;
  }
  const pats = normalizeSlidePatterns(S.slideHolePatterns);
  if (isKitchen && dCm === KITCHEN_SLIDE_CM) return pats["kitchen"] ?? KITCHEN_SLIDE_PATTERN;
  return pats[String(dCm)] ?? getDrawerHolePattern(dCm);
}
function doorDims(faceW, rowH, door, S) {
  const hAuto = door.style === "inset" ? rowH - 2 * (S.bodyThk + S.doorGap) : rowH - 2 * S.doorGap;
  const h = door.hOverride && door.hOverride > 0 ? Math.max(50, door.hOverride) : hAuto;
  const insetTotal = faceW - 2 * (S.bodyThk + S.doorGap);
  const overlayTotal = faceW - 2 * S.doorGap;
  const totalAuto = door.style === "inset" ? insetTotal : overlayTotal;
  const leafWAutoSingle = totalAuto;
  const leafWAutoDouble = (totalAuto - DOOR_GAP_BETWEEN_DOUBLE) / 2;
  const leafWAutoSliding = leafWAutoDouble + 20;
  const applyWOverride = (autoW) => door.wOverride && door.wOverride > 0 ? Math.max(50, door.wOverride) : autoW;
  if (door.style === "inset") {
    if (door.type === "double" || door.type === "sliding") {
      const autoW = door.type === "sliding" ? leafWAutoSliding : leafWAutoDouble;
      return { w: applyWOverride(autoW), h, count: 2, wAuto: autoW, hAuto };
    }
    return { w: applyWOverride(leafWAutoSingle), h, count: 1, wAuto: leafWAutoSingle, hAuto };
  }
  if (door.type === "double") return { w: applyWOverride(leafWAutoDouble), h, count: 2, wAuto: leafWAutoDouble, hAuto };
  if (door.type === "sliding") return { w: applyWOverride(leafWAutoSliding), h, count: 2, wAuto: leafWAutoSliding, hAuto };
  return { w: applyWOverride(leafWAutoSingle), h, count: 1, wAuto: leafWAutoSingle, hAuto };
}
function doorMaterial(door, S) {
  if (door.material === "glass") return { mat: "mdf", thk: S.glassThk };
  return door.material === "mdf" ? { mat: "mdf", thk: S.mdfThk } : { mat: "plywood", thk: S.bodyThk };
}
function effectiveHingeCount(door, leafH) {
  return door.type === "sliding" ? 0 : Math.max(1, Math.min(6, door.hingeCount ?? doorHingeCount(leafH)));
}
var mdfBanded = (S, finish) => (finish ?? S.mdfFinish) === "oak";
var mdfBand = (S, finish) => mdfBanded(S, finish) ? { top: true, bottom: true, left: true, right: true } : {};
var columnHasDrawers = (c) => c.drawers.length > 0;
function generateCabinetParts(cab2, S) {
  const T = S.bodyThk;
  const parts = [];
  const cabinetPly = plyMaterialOf(S, cab2);
  const mk = (p) => {
    const part = {
      cabId: cab2.id,
      // cut list shows the cabinet size appended to the name (e.g. Base-01_600x720)
      cabName: `${cab2.name}_${Math.round(cab2.width)}x${Math.round(cab2.height)}`,
      qty: 1,
      band: {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      grain: p.material === "plywood",
      note: "",
      ...p,
      // every plywood part carries the cabinet's plywood material id (same
      // thickness — the material only differs in name/color) so the cut list,
      // nesting and DXF can group them per material. An explicit p.matId wins
      // (the toe kick uses it to always come from the DEFAULT plywood).
      matId: p.matId !== void 0 ? p.matId : p.material === "plywood" ? cabinetPly.id : void 0,
      w: Math.max(5, Math.round(p.w * 10) / 10),
      h: Math.max(5, Math.round(p.h * 10) / 10)
    };
    parts.push(part);
    return part;
  };
  if (isCorner(cab2.type)) buildCorner(cab2, S, mk, T);
  else if (stackOn(cab2)) buildStackedBody(cab2, S, mk, T);
  else buildBody(cab2, S, mk, T);
  (cab2.covers ?? []).forEach((cv) => {
    const mat = cv.mat ?? "mdf";
    const dims = coverPanelDims(cab2, S, cv);
    const thk = dims.thk;
    const w = dims.w;
    const h = dims.h;
    const label = cv.side === "L" ? "Left" : cv.side === "R" ? "Right" : cv.side === "T" ? "Top" : "Bottom";
    const tB = cv.side === "T" || cv.side === "B";
    const finish = mat === "mdf" ? cv.finish ?? S.mdfFinish : "white";
    const matId = mat === "plywood" ? cv.matId ?? plyMaterialOf(S, cab2).id : void 0;
    const matName = mat === "mdf" ? finish === "oak" ? `MDF oak ${thk}mm` : `MDF white ${thk}mm` : `plywood ${thk}mm`;
    const spanNote = tB ? ` \xB7 spans cabinet ${Math.round(cab2.width)} + L/R covers \u2192 ${Math.round(w)} (centered)` : "";
    mk({
      name: `Cover panel ${label}`,
      w,
      h,
      material: mat,
      thickness: thk,
      matId,
      band: mat === "plywood" ? { top: true, bottom: true, left: true, right: true } : mdfBand(S, finish),
      grain: mat === "plywood" || finish === "oak",
      noRotate: tB,
      note: `cover ${label.toLowerCase()} \xB7 ${matName}${spanNote} \xB7 ${mat === "plywood" || finish === "oak" ? "banding: LWLW" : "white MDF \xB7 no banding"}`
    });
  });
  if (cab2.qty > 1) parts.forEach((p) => p.qty *= cab2.qty);
  return parts;
}
function fullDoorColumns(cab2) {
  const cols = /* @__PURE__ */ new Set();
  cab2.rows.forEach((r) => {
    r.columns.forEach((c, ci) => {
      if (c.door && c.door.full) cols.add(ci);
    });
  });
  return cols;
}
function buildBody(cab2, S, mk, T) {
  const kick = kickH(cab2, S);
  const BH = cab2.height - kick;
  const cabinetPly = plyMaterialOf(S, cab2);
  const W = cab2.width;
  const D = carcassDepth(cab2, S);
  const insideW = W - 2 * T;
  const notch = isNotched(cab2.type);
  const outline = sidePanelOutline(cab2, BH, D);
  const sideL = mk({
    name: "Side panel L",
    w: D,
    h: BH,
    material: "plywood",
    thickness: T,
    band: { right: true },
    note: notch ? `${cab2.type} notched \xB7 banding: front` : "banding: front"
  });
  const sideR = mk({
    name: "Side panel R",
    w: D,
    h: BH,
    material: "plywood",
    thickness: T,
    band: { left: true },
    note: notch ? `${cab2.type} notched \xB7 mirrored \xB7 banding: front` : "mirrored \xB7 banding: front"
  });
  if (notch) {
    sideL.shape = "poly";
    sideL.outline = outline;
    sideR.shape = "poly";
    sideR.outline = mirrorOutline(outline, D);
  }
  const slot = cab2.slot ?? "none";
  const slotFromFront = cab2.slotFromFront != null && cab2.slotFromFront > 0 ? cab2.slotFromFront : S.slotFromFront;
  if (slot !== "none" && !notch) {
    const sw = Math.max(6, S.slotWidth);
    const cx = D - Math.max(sw, slotFromFront);
    const x1 = cx - sw / 2;
    const x2 = cx + sw / 2;
    if (x1 > 8 && x2 < D - 8) {
      const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
      targets.forEach((sp) => {
        const isR = sp === sideR;
        sp.grooves.push({ x1: isR ? D - x2 : x1, y1: 0, x2: isR ? D - x1 : x2, y2: sp.h, width: sw, kind: "slot" });
        sp.note = `${sp.note} \xB7 slot ${sw}mm @ ${Math.round(slotFromFront)}mm from front${isR ? " (mirrored)" : ""}`;
      });
    }
  }
  mk({ name: "Top", w: insideW, h: D, material: "plywood", thickness: T, band: { top: true }, note: "banding: front", noRotate: true });
  mk({ name: "Bottom", w: insideW, h: D, material: "plywood", thickness: T, band: { top: true }, note: "banding: front", noRotate: true });
  if (kick > 0 && S.kickInNesting !== false) {
    mk({ name: "Toe kick front", w: insideW, h: S.kickHeight, material: "plywood", thickness: T, matId: defaultPlyId(S) });
    mk({
      name: "Toe kick side",
      w: Math.max(20, D - S.kickDepth),
      h: S.kickHeight,
      qty: 2,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S),
      note: "full-depth side"
    });
  }
  if (cab2.hasBack !== false) {
    const plyBack = cab2.backMaterial === "plywood";
    const backT = plyBack ? T : S.backThk;
    mk({
      name: "Back",
      // oriented LONG side along the grain (Length): tall backs span the sheet
      // length, wide backs stay wide — either way the locked grain runs along
      // the length and the part fits the 2440×1220 board whenever possible
      w: Math.max(W - 2, BH - 2),
      h: Math.min(W - 2, BH - 2),
      material: plyBack ? "plywood" : "back",
      thickness: backT,
      matId: cabinetPly.id,
      // oak rule: a back cut from a grain-visible plywood locks its grain like
      // every other grain part (white/solid boards stay free to rotate)
      grain: cabinetPly.solid !== true,
      noRotate: true,
      note: plyBack ? `full cabinet back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}` : `full cabinet back \xB7 follows ${cabinetPly.name} \xB7 ${S.backThk}mm${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}`
    });
  }
  const fullDoorCols = fullDoorColumns(cab2);
  let y0 = 0;
  cab2.rows.forEach((row2, ri) => {
    const lays = columnLayout(cab2, row2, S);
    if (ri > 0)
      mk({
        name: `Row section R${ri}/R${ri + 1}`,
        w: insideW,
        h: D,
        material: "plywood",
        thickness: T,
        band: { top: true },
        note: "row divider \xB7 banding: front",
        noRotate: true
      });
    lays.forEach((lay, ci) => {
      if (lay.last) return;
      const dv = mk({
        name: `Vertical divider R${ri + 1}C${ci + 1}`,
        w: D,
        h: Math.max(20, row2.h - S.dividerDeduct),
        material: "plywood",
        thickness: T,
        band: { right: true },
        note: `side depth \xD7 row \u2212 ${S.dividerDeduct}mm \xB7 banding: front`
      });
      lay.divider = dv;
    });
    lays.forEach((lay, ci) => {
      const faceW = lays.length === 1 ? W : columnFaceWidth(cab2, lay, S);
      const tag = lays.length > 1 ? ` R${ri + 1}C${ci + 1}` : ` R${ri + 1}`;
      buildColumn(cab2, S, mk, lay, faceW, row2.h, y0, tag, {
        L: sideL,
        R: sideR,
        first: lay.first,
        last: lay.last,
        dividerL: ci > 0 ? lays[ci - 1].divider ?? null : null,
        dividerR: lay.divider ?? null,
        rowY: y0,
        fullH: BH,
        suppressDoor: fullDoorCols.has(ci)
      });
    });
    y0 += row2.h;
  });
}
function buildStackedBody(cab2, S, mk, T) {
  const kick = kickH(cab2, S);
  const cabinetPly = plyMaterialOf(S, cab2);
  const W = cab2.width;
  const D = carcassDepth(cab2, S);
  const insideW = W - 2 * T;
  const heights = stackedHeights(cab2);
  const fullH = heights.reduce((a, h) => a + h, 0) - kick;
  const slot = cab2.slot ?? "none";
  const fullDoorCols = fullDoorColumns(cab2);
  const cabDoor = cab2.fullDoor && cab2.fullDoor !== "off";
  heights.forEach((bh, bi) => {
    const bKick = bi === 0 ? kick : 0;
    const bH = Math.max(40, bh - bKick);
    const bTag = ` B${bi + 1}`;
    const sideL = mk({
      name: `Side panel L${bTag}`,
      w: D,
      h: bH,
      material: "plywood",
      thickness: T,
      band: { right: true },
      note: `box ${bi + 1} \xB7 banding: front`
    });
    const sideR = mk({
      name: `Side panel R${bTag}`,
      w: D,
      h: bH,
      material: "plywood",
      thickness: T,
      band: { left: true },
      note: `box ${bi + 1} \xB7 mirrored \xB7 banding: front`
    });
    const slotFromFront2 = cab2.slotFromFront != null && cab2.slotFromFront > 0 ? cab2.slotFromFront : S.slotFromFront;
    if (slot !== "none") {
      const sw = Math.max(6, S.slotWidth);
      const cx = D - Math.max(sw, slotFromFront2);
      const x1 = cx - sw / 2;
      const x2 = cx + sw / 2;
      if (x1 > 8 && x2 < D - 8) {
        const targets = slot === "left" ? [sideL] : slot === "right" ? [sideR] : [sideL, sideR];
        targets.forEach((sp) => {
          const isR = sp === sideR;
          sp.grooves.push({ x1: isR ? D - x2 : x1, y1: 0, x2: isR ? D - x1 : x2, y2: sp.h, width: sw, kind: "slot" });
          sp.note = `${sp.note} \xB7 slot ${sw}mm @ ${Math.round(slotFromFront2)}mm from front${isR ? " (mirrored)" : ""}`;
        });
      }
    }
    mk({ name: `Top${bTag}`, w: insideW, h: D, material: "plywood", thickness: T, band: { top: true }, note: `box ${bi + 1} \xB7 banding: front`, noRotate: true });
    mk({ name: `Bottom${bTag}`, w: insideW, h: D, material: "plywood", thickness: T, band: { top: true }, note: `box ${bi + 1} \xB7 banding: front`, noRotate: true });
    if (bi === 0 && bKick > 0 && S.kickInNesting !== false) {
      mk({ name: "Toe kick front", w: insideW, h: S.kickHeight, material: "plywood", thickness: T, matId: defaultPlyId(S) });
      mk({
        name: "Toe kick side",
        w: Math.max(20, D - S.kickDepth),
        h: S.kickHeight,
        qty: 2,
        material: "plywood",
        thickness: T,
        matId: defaultPlyId(S),
        note: "full-depth side"
      });
    }
    if (cab2.hasBack !== false) {
      const plyBack = cab2.backMaterial === "plywood";
      const backT = plyBack ? T : S.backThk;
      mk({
        name: `Back${bTag}`,
        w: Math.max(W - 2, bH - 2),
        h: Math.min(W - 2, bH - 2),
        material: plyBack ? "plywood" : "back",
        thickness: backT,
        matId: cabinetPly.id,
        grain: cabinetPly.solid !== true,
        noRotate: true,
        note: plyBack ? `box ${bi + 1} back \xB7 PLYWOOD ${backT}mm \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}` : `box ${bi + 1} back \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}`
      });
    }
    const rows = cab2.rows.map((r, i) => ({ r, i })).filter(({ r }) => (r.box ?? 0) === bi);
    let y0 = 0;
    rows.forEach(({ r, i }, idx) => {
      const lays = columnLayout(cab2, r, S);
      if (idx > 0)
        mk({
          name: `Row section R${i + 1}/R${i + 2}`,
          w: insideW,
          h: D,
          material: "plywood",
          thickness: T,
          band: { top: true },
          note: `box ${bi + 1} row divider \xB7 banding: front`,
          noRotate: true
        });
      lays.forEach((lay, ci) => {
        if (lay.last) return;
        const dv = mk({
          name: `Vertical divider R${i + 1}C${ci + 1}${bTag}`,
          w: D,
          h: Math.max(20, r.h - S.dividerDeduct),
          material: "plywood",
          thickness: T,
          band: { right: true },
          note: `side depth \xD7 row \u2212 ${S.dividerDeduct}mm \xB7 banding: front`
        });
        lay.divider = dv;
      });
      lays.forEach((lay, ci) => {
        const faceW = lays.length === 1 ? W : columnFaceWidth(cab2, lay, S);
        const tag = `${bTag} R${i + 1}${lays.length > 1 ? `C${ci + 1}` : ""}`;
        buildColumn(cab2, S, mk, lay, faceW, r.h, y0, tag, {
          L: sideL,
          R: sideR,
          first: lay.first,
          last: lay.last,
          dividerL: ci > 0 ? lays[ci - 1].divider ?? null : null,
          dividerR: lay.divider ?? null,
          rowY: y0,
          fullH,
          suppressDoor: fullDoorCols.has(ci),
          suppressAllDoors: cabDoor ? true : void 0
        });
      });
      y0 += r.h;
    });
  });
  if (cabDoor) genCabinetFullDoor(S, mk, cab2);
}
function buildColumn(cab2, S, mk, lay, faceW, rowH, y0, tag, sides) {
  const T = S.bodyThk;
  const col = lay.col;
  const D = carcassDepth(cab2, S);
  const hasDr = columnHasDrawers(col);
  const rowY = sides.rowY ?? 0;
  const nested = col.rows ?? [];
  if (nested.length > 0) {
    const total = nested.reduce((a, r) => a + r.h, 0) || 1;
    let sy = y0;
    nested.forEach((sub, si) => {
      const subH = sub.h / total * rowH;
      if (si > 0)
        mk({
          name: `Sub row divider${tag}.${si}`,
          w: lay.w,
          h: D,
          material: "plywood",
          thickness: T,
          band: { top: true },
          note: "column \u2192 row divider \xB7 banding: front",
          grain: true,
          noRotate: true
        });
      const subLays = columnLayoutIn(lay.w, sub.columns, S);
      subLays.forEach((sl, sci) => {
        if (!sl.last)
          mk({
            name: `Sub col divider${tag}.${si + 1}C${sci + 1}`,
            w: D,
            h: Math.max(20, subH - S.dividerDeduct),
            material: "plywood",
            thickness: T,
            band: { right: true },
            note: "row \u2192 column divider \xB7 banding: front",
            grain: true
          });
        const subFaceW = subLays.length === 1 ? lay.w : sl.w + T;
        buildColumn(cab2, S, mk, sl, subFaceW, subH, sy, `${tag}.${si + 1}${subLays.length > 1 ? `C${sci + 1}` : ""}`, {
          L: sides.L,
          R: sides.R,
          first: sides.first && sl.first,
          last: sides.last && sl.last,
          dividerL: sides.dividerL,
          dividerR: sides.dividerR,
          rowY: sy
        });
      });
      sy += subH;
    });
    return;
  }
  const drillLeft = (x, y, dia, kind) => {
    if (sides.first) sides.L.holes.push({ x, y, dia, depth: 12, kind });
    else if (sides.dividerL) sides.dividerL.holes.push({ x, y: clamp(y - rowY, 8, sides.dividerL.h - 8), dia, depth: 12, kind });
  };
  const drillRight = (x, y, dia, kind) => {
    if (sides.last) sides.R.holes.push({ x: D - x, y, dia, depth: 12, kind });
    else if (sides.dividerR) sides.dividerR.holes.push({ x: D - x, y: clamp(y - rowY, 8, sides.dividerR.h - 8), dia, depth: 12, kind });
  };
  const bank = hasDr ? drawerBank(col, rowH, S) : { y: 0, h: 0 };
  const aboveBank = col.drawerAlign !== "top";
  const shelfZoneY = y0 + (aboveBank ? bank.y + bank.h : 0);
  const shelfZoneH = Math.max(0, aboveBank ? rowH - bank.y - bank.h : bank.y);
  if (col.shelves > 0 && shelfZoneH > 20) {
    const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
    const positions = manual ? (col.shelfPositions ?? []).slice(0, col.shelves).map((y) => clamp(y, 4, shelfZoneH - 4)) : Array.from({ length: col.shelves }, (_, k) => shelfZoneH * (k + 1) / (col.shelves + 1));
    const gap = manual ? 0 : shelfGap(shelfZoneH, col.shelves, S);
    mk({
      name: `Shelf${tag}`,
      w: lay.w - S.shelfIncrease,
      h: D - S.shelfFrontSetback,
      qty: col.shelves,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: manual ? `manual Y: ${positions.map((y) => Math.round(y)).join(", ")}mm${hasDr ? aboveBank ? " \xB7 above drawers" : " \xB7 below drawers" : ""} \xB7 banding: front` : `gap ~${Math.round(gap)}mm${hasDr ? aboveBank ? " \xB7 above drawers" : " \xB7 below drawers" : ""} \xB7 banding: front`,
      grain: true,
      noRotate: true
    });
    const n = Math.max(1, Math.round(S.shelfHolesPerSide));
    for (let k = 0; k < col.shelves; k++) {
      const sy = shelfZoneY + positions[k];
      for (let j = 0; j < n; j++) {
        const yy = clamp(sy + (j - (n - 1) / 2) * S.shelfHoleSpacing, S.bodyThk + 4, sides.L.h - S.bodyThk - 4);
        [S.shelfHoleCenter, D - S.shelfHoleCenter].forEach((x) => {
          drillLeft(x, yy, S.holeDiameter, "shelf");
          drillRight(x, yy, S.holeDiameter, "shelf");
        });
      }
    }
  }
  if (hasDr && shelfZoneH > 20 && (col.shelves > 0 || col.splitter))
    mk({
      name: `Drawer splitter${tag}`,
      w: lay.w,
      h: D,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: `${aboveBank ? "separates the drawers from the space above" : "separates the drawers from the space below"} \xB7 banding: front`,
      grain: true,
      noRotate: true
    });
  if (hasDr && col.splitter && (col.splitterShelves ?? 0) > 0 && shelfZoneH > 20) {
    const n = Math.max(1, Math.round(col.splitterShelves ?? 0));
    const manual = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
    const positions = manual ? (col.shelfPositions ?? []).slice(0, n).map((y) => clamp(y, 4, shelfZoneH - 4)) : Array.from({ length: n }, (_, k) => shelfZoneH * (k + 1) / (n + 1));
    mk({
      name: `Shelf above splitter${tag}`,
      w: lay.w - S.shelfIncrease,
      h: D - S.shelfFrontSetback,
      qty: n,
      material: "plywood",
      thickness: T,
      band: { top: true },
      note: manual ? `above drawer splitter \xB7 manual Y: ${positions.map((y) => Math.round(y)).join(", ")}mm \xB7 banding: front` : `above the drawer splitter \xB7 gap ~${Math.round(shelfGap(shelfZoneH, n, S))}mm \xB7 banding: front`,
      grain: true,
      noRotate: true
    });
    const per = Math.max(1, Math.round(S.shelfHolesPerSide));
    for (let k = 0; k < n; k++) {
      const sy = shelfZoneY + positions[k];
      for (let j = 0; j < per; j++) {
        const yy = clamp(sy + (j - (per - 1) / 2) * S.shelfHoleSpacing, S.bodyThk + 4, sides.L.h - S.bodyThk - 4);
        [S.shelfHoleCenter, D - S.shelfHoleCenter].forEach((x) => {
          drillLeft(x, yy, S.holeDiameter, "shelf");
          drillRight(x, yy, S.holeDiameter, "shelf");
        });
      }
    }
  }
  if (hasDr) {
    col.drawers.forEach((dr0, i) => {
      const dr = cab2.isKitchen ? { ...dr0, hidden: false } : dr0;
      const pattern = resolveSlidePatternX(dr, cab2.isKitchen, S);
      const y = clamp(y0 + bank.y + effectiveDrawerHoleY(dr, col.drawers, cab2.isKitchen, i, S), 12, sides.L.h - 12);
      pattern.forEach((p) => {
        const xL = D - p;
        drillLeft(xL, y, S.slideHoleDiameter, "slide");
        drillRight(xL, y, S.slideHoleDiameter, "slide");
      });
      if (cab2.isKitchen) genKitchenDrawer(S, mk, dr, faceW, tag, i);
      else genStandardDrawer(S, mk, dr, faceW, tag, i, cab2.width, lay.w, cab2);
    });
  }
  const subs = col.sub ?? [];
  if (subs.length > 0) {
    const subH = rowH / subs.length;
    subs.forEach((sub, si) => {
      const stag = `${tag}.${si + 1}`;
      if (sub.drawers.length > 0) {
        const subBank = drawerBank(sub, subH, S);
        sub.drawers.forEach((dr, di) => {
          const d2 = cab2.isKitchen ? { ...dr, hidden: false } : dr;
          const pattern = resolveSlidePatternX(d2, cab2.isKitchen, S);
          const ySub = clamp(y0 + si * subH + subBank.y + effectiveDrawerHoleY(d2, sub.drawers, cab2.isKitchen, di, S), 12, sides.L.h - 12);
          pattern.forEach((p) => {
            const xL = D - p;
            drillLeft(xL, ySub, S.slideHoleDiameter, "slide");
            drillRight(xL, ySub, S.slideHoleDiameter, "slide");
          });
          if (cab2.isKitchen) genKitchenDrawer(S, mk, d2, lay.w, stag, di);
          else genStandardDrawer(S, mk, d2, lay.w, stag, di, void 0, void 0, cab2);
        });
      } else if (sub.fixed) {
        mk({
          name: `Fixed panel${stag}`,
          w: lay.w - 2 * S.doorGap,
          h: subH - S.doorGap,
          material: "mdf",
          thickness: S.mdfThk,
          band: mdfBand(S),
          grain: false,
          note: mdfBanded(S) ? "sub-section MDF oak \xB7 banding: LWLW" : "sub-section MDF white \xB7 no banding"
        });
      } else if (sub.shelves > 0) {
        mk({
          name: `Shelf${stag}`,
          w: lay.w - S.shelfIncrease,
          h: D - S.shelfFrontSetback,
          qty: sub.shelves,
          material: "plywood",
          thickness: T,
          band: { top: true },
          grain: true,
          noRotate: true,
          note: "sub-section shelf \xB7 banding: front"
        });
      }
      if (si < subs.length - 1)
        mk({
          name: `Sub divider${stag}`,
          w: lay.w,
          h: D,
          material: "plywood",
          thickness: T,
          band: { top: true },
          note: "sub-section divider \xB7 banding: front",
          noRotate: true
        });
    });
  }
  const allHidden = hasDr && col.drawers.every((d) => d.hidden);
  const suppressed = sides.suppressAllDoors === true || !!sides.suppressDoor && col.door && !col.door.full;
  if (col.door && !col.fixed && (!hasDr || allHidden) && !suppressed)
    genDoor(S, mk, col.door, faceW, col.door.full && sides.fullH ? sides.fullH : rowH, tag);
  if (col.fixed)
    mk({
      name: `Fixed panel${tag}`,
      w: faceW - 2 * S.doorGap,
      h: rowH - S.doorGap,
      material: "mdf",
      thickness: S.mdfThk,
      band: mdfBand(S),
      grain: false,
      note: mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"
    });
  if (col.mdfBack) {
    const thk = Math.max(6, col.mdfBackThk || S.mdfThk);
    mk({
      name: `MDF back panel${tag}`,
      w: faceW,
      h: rowH,
      material: "mdf",
      thickness: thk,
      band: {},
      grain: false,
      note: `niche back \xB7 ${thk}mm \xB7 mounted in front of the back panel (no banding)`
    });
  }
  const rail = col.rail ?? "off";
  if (rail !== "off") {
    const rh0 = col.railHeight ?? (rail === "suits" ? S.railSuitsH : rail === "dresses" ? S.railDressesH : S.railDouble1);
    const railHeights = rail === "double" ? [rh0, S.railDouble2] : [rh0];
    const railCenterX = D / 2;
    railHeights.forEach((ry) => {
      const yy = clamp(y0 + ry, 8, sides.L.h - 8);
      drillLeft(railCenterX, yy, S.bitDiameter, "shelf");
      drillRight(railCenterX, yy, S.bitDiameter, "shelf");
    });
  }
  if (rail !== "off" && col.railShelf) {
    const ys = railShelfYs(col, S, rowH);
    if (ys.length > 0) {
      const mode = col.railShelfMode ?? "auto";
      mk({
        name: `Shelf above rail${tag}`,
        w: lay.w - S.shelfIncrease,
        h: D - S.shelfFrontSetback,
        qty: ys.length,
        material: "plywood",
        thickness: T,
        band: { top: true },
        note: mode === "manual" ? `above ${rail} rail \xB7 manual Y: ${ys.map((y) => Math.round(y)).join(", ")}mm \xB7 banding: front` : `above ${rail} rail \xB7 auto ${ys.length} shelf${ys.length > 1 ? "s" : ""} (first @ rail +${Math.round(Math.max(10, Math.min(150, S.railShelfGap || 60)))}mm, rest \u2265 ${Math.max(50, S.railShelfMinGap || 250)}mm) \xB7 banding: front`,
        grain: true,
        noRotate: true
      });
      const n = Math.max(1, Math.round(S.shelfHolesPerSide));
      for (const y of ys) {
        for (let j = 0; j < n; j++) {
          const yy = clamp(y0 + y + (j - (n - 1) / 2) * S.shelfHoleSpacing, S.bodyThk + 4, y0 + rowH - S.bodyThk - 4);
          [S.shelfHoleCenter, D - S.shelfHoleCenter].forEach((x) => {
            drillLeft(x, yy, S.holeDiameter, "shelf");
            drillRight(x, yy, S.holeDiameter, "shelf");
          });
        }
      }
    }
  }
}
function railShelfYs(col, S, rowH) {
  const rail = col.rail ?? "off";
  if (rail === "off" || !col.railShelf) return [];
  const rh = col.railHeight ?? (rail === "suits" ? S.railSuitsH : rail === "dresses" ? S.railDressesH : S.railDouble1);
  const space = Math.max(0, rowH - rh);
  const lo = rh + 10;
  const hi = Math.max(lo, rowH - 10);
  if ((col.railShelfMode ?? "auto") === "manual" && (col.shelfPositions?.length ?? 0) > 0) {
    const count = Math.max(1, Math.round(col.railShelfCount ?? (col.shelfPositions?.length ?? 1)));
    return (col.shelfPositions ?? []).slice(0, count).map((y) => clamp(y, lo, hi));
  }
  const firstGap = Math.max(10, Math.min(150, S.railShelfGap || 60));
  if (space < firstGap + 40) return [];
  const firstY = Math.min(rh + firstGap, hi);
  const rest = Math.max(0, rowH - firstY);
  const minGap = Math.max(50, S.railShelfMinGap || 250);
  let extras = Math.max(0, Math.floor(rest / minGap) - 1);
  if (extras === 0 && rest >= minGap * 1.5) extras = 1;
  const n = 1 + extras;
  if (n === 1) return [firstY];
  return Array.from({ length: n }, (_, k) => k === 0 ? firstY : firstY + rest * k / n);
}
var clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
function genStandardDrawer(S, mk, dr, faceW, tag, i, cabOuterW, sectionW, cab2) {
  const { boxD, sideH, fbH, slideMm, backDeduct } = drawerBoxDims(faceW, dr, S);
  const dt = S.drawerThk;
  const label = dr.hidden ? "Hidden drawer" : "Drawer";
  const secW = sectionW ?? faceW;
  const outerW = cabOuterW ?? faceW;
  if (dr.frontMdf) {
    if (dr.hidden) {
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: Math.max(60, secW - S.hiddenFrontDeduct),
        h: dr.frontHeight - S.doorGap,
        material: "mdf",
        thickness: S.mdfThk,
        band: mdfBand(S),
        grain: false,
        note: `inlaid ${S.hiddenFrontInset}mm inside \xB7 section width \u2212 ${S.hiddenFrontDeduct} \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
      });
    } else {
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: faceW - 2 * S.doorGap,
        h: dr.frontHeight - S.doorGap,
        material: "mdf",
        thickness: S.mdfThk,
        band: mdfBand(S),
        grain: false,
        note: `overlay front \xB7 ${slideMm}mm slide \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
      });
    }
  }
  const grooveLen = Math.max(20, boxD - S.grooveShorter);
  const gInset = (boxD - grooveLen) / 2;
  const side = mk({
    name: `${label} side${tag} #${i + 1}`,
    w: boxD,
    h: sideH,
    qty: 2,
    material: "plywood",
    thickness: dt,
    band: { top: true },
    note: `groove ${S.grooveWidth}mm \xD7 ${Math.round(grooveLen)}mm (slider ${Math.round(boxD)}mm \u2212 ${S.grooveShorter}) @ ${S.grooveFromBottom}mm from bottom`
  });
  const gy = S.grooveFromBottom;
  side.grooves.push({ x1: gInset, y1: gy, x2: gInset + grooveLen, y2: gy + S.grooveWidth, width: S.grooveWidth });
  const fbW = Math.max(60, outerW - S.drawerBoxFrontDeduct - backDeduct - (dr.hidden ? S.drawerBoxHiddenExtra : 0));
  const back = mk({
    name: `${label} box back${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width \u2212 ${S.drawerBoxFrontDeduct} \u2212 ${backDeduct}${dr.hidden ? ` \u2212 ${S.drawerBoxHiddenExtra} (hidden)` : ""}`
  });
  back.holes.push({ x: 7, y: 7, dia: 6, depth: dt, kind: "shelf" });
  back.holes.push({ x: fbW - 7, y: 7, dia: 6, depth: dt, kind: "shelf" });
  mk({
    name: `${label} box front${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width \u2212 33 \u2212 49${dr.hidden ? " \u2212 50 (hidden)" : ""}`
  });
  const cabinetPly = cab2 ? plyMaterialOf(S, cab2) : plyMaterialById(S, null);
  const botW = fbW + 18;
  mk({
    name: `${label} bottom${tag} #${i + 1}`,
    w: botW,
    h: boxD,
    material: "back",
    thickness: S.backThk,
    matId: cabinetPly.id,
    grain: cabinetPly.solid !== true,
    note: `veneer drawer bottom \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}`
  });
}
function genKitchenDrawer(S, mk, dr, faceW, tag, i) {
  const label = dr.hidden ? "Hidden kitchen drawer" : "Kitchen drawer";
  const slideCm = Math.round(dr.slideDepthCm ?? KITCHEN_SLIDE_CM);
  if (dr.frontMdf)
    mk({
      name: `${label} front${tag} #${i + 1}`,
      w: faceW - 2 * S.doorGap,
      h: dr.frontHeight - S.doorGap,
      material: "mdf",
      thickness: S.mdfThk,
      band: mdfBand(S),
      grain: false,
      note: `${dr.hidden ? `inlaid ${S.hiddenFrontInset}mm inside` : "overlay front"} \xB7 kitchen \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
    });
  mk({
    name: `${label} bottom${tag} #${i + 1}`,
    w: Math.max(120, faceW - 108 - (dr.hidden ? 50 : 0)),
    h: Math.max(60, slideCm * 10 - 5),
    material: "plywood",
    thickness: S.bodyThk,
    grain: false,
    note: `${slideCm * 10}mm slide (by chosen depth)`
  });
  mk({
    name: `${label} back${tag} #${i + 1}`,
    w: Math.max(120, faceW - 120 - (dr.hidden ? 50 : 0)),
    h: dr.frontHeight <= 200 ? 68 : 183,
    material: "plywood",
    thickness: S.bodyThk
  });
}
function genCabinetFullDoor(S, mk, cab2) {
  const fd = cab2.fullDoor;
  if (!fd || fd === "off") return;
  const kick = kickH(cab2, S);
  const BH = cab2.height - kick;
  const raw = fd;
  const isGlass = raw.startsWith("glass");
  const suffix = raw.includes("-") ? raw.split("-")[1] : "";
  const type = suffix === "double" ? "double" : suffix === "left" || suffix === "right" ? "single" : cab2.width > 620 ? "double" : "single";
  const swing = suffix === "right" ? "right" : "left";
  const door = {
    type,
    style: "overlay",
    swing,
    material: isGlass ? "glass" : "mdf",
    finish: S.mdfFinish,
    mdfThk: S.mdfThk,
    hingeBrand: "Universal 35mm",
    hasHandle: true,
    handlePos: "center",
    full: true,
    hingeCount: cab2.fullDoorHinges,
    hOverride: cab2.fullDoorHOverride != null && cab2.fullDoorHOverride > 0 ? cab2.fullDoorHOverride : void 0,
    wOverride: cab2.fullDoorWOverride != null && cab2.fullDoorWOverride > 0 ? cab2.fullDoorWOverride : void 0
  };
  genDoor(S, mk, door, cab2.width, BH, " CABINET");
}
function hingeCupYs(dh, nHinges) {
  const ys = [];
  const cupIn = dh >= 300 ? 140 : Math.max(20, Math.round(dh * 0.25));
  for (let k = 0; k < nHinges; k++) ys.push(nHinges === 1 ? dh / 2 : cupIn + k * (dh - 2 * cupIn) / (nHinges - 1));
  return ys;
}
function genDoor(S, mk, door, faceW, rowH, tag) {
  if (door.material === "glass") return;
  const { w: dw, h: dh, count } = doorDims(faceW, rowH, door, S);
  const { mat, thk } = doorMaterial(door, S);
  const matNote = door.material === "mdf" ? `MDF ${thk}mm` : `Plywood ${thk}mm`;
  const fullNote = door.full ? " \xB7 FULL HEIGHT (spans all boxes)" : "";
  const finish = door.material === "mdf" ? door.finish ?? S.mdfFinish : "white";
  const band = door.material === "mdf" ? mdfBand(S, finish) : { top: true, bottom: true, left: true, right: true };
  const finishNote = door.material === "mdf" ? finish === "oak" ? " \xB7 MDF oak \xB7 banding: LWLW" : " \xB7 MDF white \xB7 no banding" : " \xB7 banding: LWLW";
  const nHinges = effectiveHingeCount(door, dh);
  const cupYs = hingeCupYs(dh, nHinges);
  const cupX = (j) => {
    const hingedLeft = count === 1 ? door.swing === "left" : j === 0;
    return hingedLeft ? S.hingeCupEdge : dw - S.hingeCupEdge;
  };
  const grain = mat === "plywood" || mat === "mdf" && finish === "oak";
  for (let j = 0; j < count; j++) {
    const nm = door.type === "sliding" ? `Sliding door${tag} #${j + 1}` : `Door${tag}${count === 2 ? j === 0 ? " L" : " R" : ""}`;
    const holes = cupYs.map((y) => ({ x: cupX(j), y, dia: S.hingeCupDiameter, depth: S.hingeCupDepth, kind: "hinge" }));
    mk({
      name: nm,
      w: dw,
      h: dh,
      material: mat,
      thickness: thk,
      band,
      grain,
      holes,
      note: `${door.style} \xB7 ${matNote}${nHinges ? ` \xB7 ${nHinges}\xD7 Universal 35mm hinge \xD8${S.hingeCupDiameter} cup` : " \xB7 sliding track"}${finishNote}${fullNote}`
    });
  }
}
function buildCorner(cab2, S, mk, T) {
  const kick = kickH(cab2, S);
  const BH = cab2.height - kick;
  const W = cab2.width;
  const D = cab2.depth;
  const K = Math.min(220, Math.round(Math.min(W, D) * 0.32));
  const Ld = Math.round(Math.hypot(W - K, D - K));
  mk({ name: "Back panel R (wall)", w: W, h: BH, material: "plywood", thickness: T, band: { top: true } });
  mk({ name: "Back panel L (wall)", w: D, h: BH, material: "plywood", thickness: T, band: { top: true } });
  const bot = mk({ name: "Bottom (pentagon)", w: W, h: D, material: "plywood", thickness: T, grain: false, note: "5-sided" });
  bot.shape = "poly";
  bot.outline = pentagonOutline(W, D, K);
  if (cab2.type === "cornerWall") {
    const top = mk({ name: "Top (pentagon)", w: W, h: D, material: "plywood", thickness: T, grain: false, note: "5-sided" });
    top.shape = "poly";
    top.outline = pentagonOutline(W, D, K);
  }
  if (kick) {
    mk({
      name: "Toe kick front",
      w: Ld - 20,
      h: S.kickHeight,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S),
      note: "no banding \u2014 matches standard kick"
    });
    mk({
      name: "Toe kick side",
      w: Math.max(20, D - S.kickDepth),
      h: S.kickHeight,
      qty: 2,
      material: "plywood",
      thickness: T,
      matId: defaultPlyId(S),
      note: "full-depth side"
    });
  }
  cab2.rows.forEach((row2, ri) => {
    const col = row2.columns[0];
    if (!col) return;
    if (col.shelves > 0 && !columnHasDrawers(col)) {
      const sh = mk({
        name: `Corner shelf R${ri + 1}`,
        w: W - 2 * T - 4,
        h: D - 2 * T - 4,
        qty: col.shelves,
        material: "plywood",
        thickness: T,
        grain: false,
        note: "5-sided"
      });
      sh.shape = "poly";
      sh.outline = pentagonOutline(sh.w, sh.h, K);
    }
    if (col.door) genDoor(S, mk, col.door, Ld, row2.h, ` R${ri + 1}`);
    if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, Ld, ` R${ri + 1}`, i, void 0, void 0, cab2));
  });
}

// tests/drawerHardware.regression.test.ts
var settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
var profile = settings.drawerProfiles[0];
profile.boxBackDeduct = 60;
profile.boxDepthFix = 9;
profile.holePatterns["35"] = [40, 100, 300];
var drawer = {
  id: "test",
  frontHeight: 220,
  hidden: false,
  slideDepthCm: 35,
  ...assignDrawerProfile(profile.id, settings)
};
var cab = makeCabinet("base", 600, 720, 560, "Hardware regression");
cab.rows[0].columns[0].drawers = [drawer];
cab.rows[0].columns[0].door = null;
var backWidth = (s) => {
  const part = generateCabinetParts(cab, s).find((p) => p.name.includes("box back"));
  import_strict.default.ok(part, "drawer back exists");
  return part.w;
};
import_strict.default.equal(
  backWidth(settings),
  600 - settings.drawerBoxFrontDeduct - 60,
  "generated back uses hardware width deduction"
);
import_strict.default.equal(drawerBoxDims(600, drawer, settings).boxD, 341);
import_strict.default.deepEqual(resolveSlidePatternX(drawer, false, settings), [40, 100, 300]);
profile.holePatterns["35"][0] = 99;
profile.boxBackDeduct = 80;
profile.boxDepthFix = 20;
import_strict.default.deepEqual(resolveSlidePatternX(drawer, false, settings), [40, 100, 300], "assigned pattern detached from library");
import_strict.default.equal(drawerBoxDims(600, drawer, settings).boxD, 341, "assigned depth stays pinned");
import_strict.default.equal(backWidth(settings), 600 - settings.drawerBoxFrontDeduct - 60, "cut-list width stays pinned");
var reloaded = JSON.parse(JSON.stringify(cab));
import_strict.default.deepEqual(duplicateCabinet(reloaded).rows[0].columns[0].drawers[0].profileSnapshot, drawer.profileSnapshot);
import_strict.default.deepEqual(resolveSlidePatternX(reloaded.rows[0].columns[0].drawers[0], false, migrateSettings(settings)), [40, 100, 300]);
var legacy = { ...drawer, ...assignDrawerProfile("", settings) };
import_strict.default.deepEqual(resolveSlidePatternX(legacy, false, settings), settings.slideHolePatterns["35"], "unassigned drawers retain legacy drilling");
import_strict.default.equal(drawerBoxDims(600, legacy, settings).boxD, 350 - settings.drawerBoxDepthFix);
import_strict.default.deepEqual(resolveSlidePatternX({ ...drawer, holePatternX: [50, 150] }, false, settings), [50, 150], "manual override wins");
console.log("PASS hardware: cut-list width, frozen patterns/deductions, save/duplicate, legacy behavior, manual override");
