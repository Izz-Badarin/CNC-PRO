import assert from "node:assert/strict";
import { AVAILABLE_DRAWER_DEPTHS, DEFAULT_SETTINGS, makeCabinet, migrateSettings, validateSettings } from "../src/lib/defaults";
import {
  ATC_DRAWER_SLOT_DEPTH,
  ATC_SHELF_DRAWER_HOLE_DEPTH,
  ATC_OPERATION_TOOLING_RULES_ID,
  ATC_T3_LINEAR_CLEAR_DEPTH,
  ATC_T3_LINEAR_CLEAR_TOOL_NUMBER,
  ATC_T5_CLAMP_HOLE_DEPTH,
  createSyntecAtcProfile,
  ATC_TDB_CATALOG_GROUPS,
  ATC_TOOL_LIBRARY,
  ATC_TDB_GROUP_NOTES,
} from "../src/lib/atcTools";
import {
  canMoveCncPart,
  cncProgramExtension,
  cncProgramFormatLabel,
  cncProfileStartNodePoints,
  cncRestoreProfileStartNodePoints,
  cncSheetClampHoleLocations,
  cncSheetDefaultStartNodes,
  cncSheetPartOrder,
  conventionalCutPoints,
  generateCncProgram,
  generateCncSheetProgram,
  generateCncSheetToolpaths,
} from "../src/lib/gcode";
import { nestParts, NEST_ORIGIN_EDGE_CLEARANCE, NEST_OTHER_EDGE_CLEARANCE, type Sheet } from "../src/lib/nesting";
import type { Part } from "../src/types";
import { generateCabinetParts, mergePieces, rotatePartManual, rotatePartOnce } from "../src/lib/model";
import { estimatePartToolpath, generateToolpaths, type Toolpath, type ToolpathSetup } from "../src/lib/toolpath";
import { createZipArchive } from "../src/lib/zip";

const profile = {
  ...DEFAULT_SETTINGS.machineProfiles[0],
  controller: "grbl" as const,
  toolLibraryId: undefined,
  operationToolingId: undefined,
  activeCutToolNumber: 1,
  activeDrillToolNumber: 2,
  spindleSpeed: 12000,
  spindleSpeedConfigured: true,
  rapidRate: 3000,
  tools: DEFAULT_SETTINGS.machineProfiles[0].tools.map((tool) => tool.toolNumber === 1
    ? { ...tool, enabled: true, diameter: 4, maxStepDown: 3, spindleSpeed: 12000, feedRate: 900, plungeRate: 250 }
    : tool.toolNumber === 2
      ? { ...tool, name: "Test drill", kind: "drill" as const, enabled: true, diameter: 4.9, maxStepDown: 3, spindleSpeed: 12000, feedRate: 500, plungeRate: 150 }
      : tool),
};
const part: Part = {
  cabId: "gcode-test",
  cabName: "Post test",
  name: "Panel",
  w: 100,
  h: 50,
  qty: 1,
  material: "plywood",
  thickness: 9,
  band: {},
  holes: [{ x: 50, y: 25, dia: 4.9, depth: 6, kind: "shelf" }],
  grooves: [{ x1: 20, y1: 35, x2: 80, y2: 35, width: 8, kind: "slot" }],
  cutouts: [],
  shape: "rect",
  outline: [],
  grain: false,
  note: "",
};
const setup: ToolpathSetup = {
  stockWidth: 150,
  stockHeight: 100,
  stockThickness: 9,
  safeZ: 10,
  origin: "bottom-left",
  clamps: [{ id: "center-hold-down", x: 40, y: 10, width: 10, height: 10 }],
};
const windingArea = (points: [number, number][]) => points.reduce((sum, [x, y], index) => {
  const [nextX, nextY] = points[(index + 1) % points.length];
  return sum + x * nextY - nextX * y;
}, 0) / 2;
const windingFixture = [[0, 0], [10, 0], [10, 8], [0, 8]] as [number, number][];
for (const origin of ["bottom-left", "bottom-right", "top-left", "top-right"] as const) {
  const mirrored = origin.includes("right") !== origin.includes("top");
  const profilePath: Toolpath = { id: "profile", kind: "profile", points: windingFixture, closed: true, toolNumber: 1, toolDiameter: 4 };
  const innerPath: Toolpath = { ...profilePath, id: "cutout", kind: "cutout" };
  const profilePoints = conventionalCutPoints(profilePath, windingFixture, origin);
  const innerPoints = conventionalCutPoints(innerPath, windingFixture, origin);
  assert.equal(profilePoints[0], windingFixture[0], `${origin} conventional profile direction preserves its selected start point`);
  assert.equal(Math.sign(windingArea(profilePoints)) * (mirrored ? -1 : 1), -1, `${origin} external profile runs clockwise in machine coordinates`);
  assert.equal(Math.sign(windingArea(innerPoints)) * (mirrored ? -1 : 1), 1, `${origin} internal contour runs counter-clockwise in machine coordinates`);
}
const options = { grooveDepth: 6, tabCount: 4, tabWidth: 10, tabThickness: 2 };

const grbl = generateCncProgram(part, profile, setup, options);
assert.deepEqual(grbl.issues, [], "valid setup produces a machine program");
assert.deepEqual(
  generateToolpaths(part, profile).find((path) => path.kind === "profile")?.points,
  [[-2, -2], [102, -2], [102, 52], [-2, 52]],
  "outside profile centerline is offset outward by half the configured 4 mm cutter diameter",
);
assert.ok(grbl.program.startsWith("(CNC-PRO GRBL program)"), "GRBL post is selected from the active profile");
assert.ok(grbl.program.includes("G21\nG90\nG17\nG94\nG54"), "program explicitly sets metric absolute XY-plane feed-per-minute mode and work offset");
assert.ok(grbl.program.includes("M0 (Install T1"), "GRBL uses a manual tool-change pause");
assert.ok(grbl.program.includes("M0 (Install T2"), "drilling uses the configured drill tool slot");
assert.ok(grbl.program.includes("S12000 M3"), "program uses the configured spindle speed");
assert.ok(grbl.program.includes("Z-9"), "outer profile cuts to full part thickness");
assert.ok(grbl.program.includes("Z-7"), "final contour pass raises Z across holding tabs");
assert.ok(grbl.program.includes("(groove: groove-0-pass-1)"), "groove lanes are included in the program");
assert.ok(grbl.program.includes("(hole: hole-0)"), "drilling operation is included in the program");
assert.ok(grbl.program.endsWith("M5\nG0 Z10\nM30\n%"), "program stops spindle, retracts and ends");

const cncSheet: Sheet = {
  index: 0,
  key: "plywood@9@def",
  material: "plywood",
  matId: null,
  thickness: 9,
  sheetW: 320,
  sheetH: 160,
  placed: [
    { part, x: 0, y: 0, w: part.w, h: part.h, rotated: false },
    { part: { ...part, name: "Panel 2", holes: [], grooves: [] }, x: 150, y: 0, w: part.w, h: part.h, rotated: false },
    { part, x: 250, y: 35, w: part.h, h: part.w, rotated: true },
  ],
  offcuts: [],
  util: 0.2,
  usedArea: 10000,
  strategy: "test",
};
const sheetSetup: ToolpathSetup = {
  stockWidth: cncSheet.sheetW,
  stockHeight: cncSheet.sheetH,
  stockThickness: cncSheet.thickness,
  safeZ: 10,
  origin: "bottom-left",
  clamps: [{ id: "sheet-clamp", x: 200, y: 100, width: 20, height: 20 }],
};
const sheetToolpaths = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth);
assert.deepEqual(sheetToolpaths.find((path) => path.id === "part-3-hole-0")?.center, [285, 95], "rotated board holes are transformed into their nested sheet coordinates");
assert.deepEqual(sheetToolpaths.find((path) => path.id === "part-1-hole-0")?.center, [60, 35], "unrotated board holes keep their nested sheet location including margin");
assert.deepEqual(
  sheetToolpaths.filter((path) => path.kind === "profile").map((path) => path.id),
  ["part-3-part-profile", "part-2-part-profile", "part-1-part-profile"],
  "sheet toolpaths use the origin-relative part order",
);
const reorderedToolpaths = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth, [2, 0, 1]);
assert.deepEqual(reorderedToolpaths[0].id, "part-3-hole-0", "custom part order begins with the requested board's drilling operations");
const globalOperationOrder = reorderedToolpaths.map((path) => ({ hole: 0, groove: 1, cutout: 2, profile: 3 }[path.kind]));
assert.deepEqual(globalOperationOrder, [...globalOperationOrder].sort((a, b) => a - b), "all sheet holes run before slots, cutouts, and outside profiles");
assert.ok(reorderedToolpaths.findIndex((path) => path.id === "part-3-part-profile") > reorderedToolpaths.findIndex((path) => path.id === "part-3-hole-0"), "nested board holes are drilled before releasing the board profile");
assert.deepEqual(reorderedToolpaths.find((path) => path.id === "part-3-hole-0")?.center, [285, 95], "changing machining order does not move a rotated board's nested hole");
assert.deepEqual(reorderedToolpaths.find((path) => path.id === "part-1-hole-0")?.center, [60, 35], "changing machining order does not move an unrotated board's nested hole");
const baselineStart = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth, [], { 0: 0 })
  .find((path) => path.id === "part-1-part-profile")?.points;
const selectedStart = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth, [], { 0: 2 })
  .find((path) => path.id === "part-1-part-profile")?.points;
assert.ok(baselineStart?.length && selectedStart?.length, "sheet profiles expose selectable start nodes");
assert.deepEqual(cncProfileStartNodePoints([[0, 0], [4, 0], [4, 2], [0, 2]]), [
  [0, 0], [2, 0], [4, 0], [4, 1], [4, 2], [2, 2], [0, 2], [0, 1],
], "closed profiles expose both vertex and edge-midpoint nodes");
assert.deepEqual(
  cncRestoreProfileStartNodePoints([[2, 0], [4, 0], [4, 1], [4, 2], [2, 2], [0, 2], [0, 1], [0, 0]], 1),
  [[0, 0], [2, 0], [4, 0], [4, 1], [4, 2], [2, 2], [0, 2], [0, 1]],
  "selected starts preserve canonical clickable point indices after the path rotates",
);
assert.equal(baselineStart?.length, 8, "rectangular sheet profiles include four vertex nodes and four midpoint nodes");
assert.deepEqual(selectedStart?.[0], baselineStart?.[2], "selecting a different start node changes the first profile cut point");
assert.deepEqual(selectedStart?.slice(1), [...baselineStart!.slice(3), ...baselineStart!.slice(0, 2)], "the profile path continues around the closed contour from the selected start node");
const midpointStart = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth, [], { 0: 1 })
  .find((path) => path.id === "part-1-part-profile")?.points;
assert.deepEqual(midpointStart?.[0], baselineStart?.[1], "the selected profile start can be at an edge midpoint");
assert.deepEqual(cncSheetPartOrder(cncSheet), [2, 1, 0], "default order cuts farthest from the sheet origin first and ends with the nearest part");
assert.deepEqual(cncSheetDefaultStartNodes(cncSheet, profile, 10, [2, 1, 0]), {
  0: 6,
  1: 6,
  2: 2,
}, "last part and parts near Y0 start at the lower-right corner, with rotated boards mapped to the matching sheet corner");
const finalPartProfile = generateCncSheetToolpaths(cncSheet, profile, 10, options.grooveDepth, [2, 1, 0], { 0: 0 })
  .find((path) => path.id === "part-1-part-profile");
assert.deepEqual(finalPartProfile?.points?.[0], [8, 62], "last part ignores an incompatible saved start and begins at the X0-side corner farthest from Y0");
const clampOrderSheet: Sheet = {
  ...cncSheet,
  placed: [
    { ...cncSheet.placed[0], x: 250, y: 450 },
    { ...cncSheet.placed[1], x: 35, y: 300 },
    { ...cncSheet.placed[2], x: 300, y: 25 },
  ],
};
const clampAwareOrder = cncSheetPartOrder(clampOrderSheet, [[12.5, 310], [12.5, 480]], 10);
assert.deepEqual(clampAwareOrder, [0, 1, 2], "parts are ordered by distance from X0/Y0 regardless of clamp-hole proximity");
const referenceSequenceSheet: Sheet = {
  ...cncSheet,
  index: 2,
  sheetH: 800,
  placed: [
    { ...cncSheet.placed[0], x: 500, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 400, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 300, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 600, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 200, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 700, y: 600, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 700, y: 200, w: 80, h: 100 },
    { ...cncSheet.placed[0], x: 200, y: 200, w: 80, h: 100 },
  ],
};
assert.deepEqual(
  cncSheetPartOrder(referenceSequenceSheet, [[205, 205]], 10),
  [5, 3, 0, 6, 1, 2, 4, 7],
  "sheet order progresses from the farthest part to the part nearest X0/Y0",
);
const referenceSequenceSheet1 = { ...referenceSequenceSheet, index: 0, placed: referenceSequenceSheet.placed.slice(0, 5) };
const referenceSequenceSheet2 = { ...referenceSequenceSheet, index: 1, placed: referenceSequenceSheet.placed.slice(0, 4) };
assert.deepEqual(cncSheetPartOrder(referenceSequenceSheet1, [[510, 610]], 10), [3, 0, 1, 2, 4], "all sheets end with the part nearest X0/Y0");
assert.deepEqual(cncSheetPartOrder(referenceSequenceSheet2, [[510, 610]], 10), [3, 0, 1, 2], "all sheets use the same origin-relative order");
assert.equal(
  cncSheetPartOrder({ ...referenceSequenceSheet1, placed: referenceSequenceSheet1.placed.slice(0, 3) }, [[510, 610]], 10).at(-1),
  2,
  "the last-numbered part is nearest to X0/Y0",
);
const sameOrderParts: Sheet = {
  ...cncSheet,
  placed: [
    { ...cncSheet.placed[0], x: 300, y: 400, w: 100, h: 100 },
    { ...cncSheet.placed[1], x: 400, y: 300, w: 50, h: 50 },
  ],
};
assert.deepEqual(cncSheetPartOrder(sameOrderParts), [1, 0], "smaller parts are cut first when origin distance ties");
const nestedClampSheet = nestParts([part], DEFAULT_SETTINGS)[0].sheets[0];
const nestedPart = nestedClampSheet.placed[0];
const nestedLeft = DEFAULT_SETTINGS.sheetMargin + nestedPart.x;
const nestedBottom = DEFAULT_SETTINGS.sheetMargin + nestedPart.y;
assert.ok(nestedLeft >= NEST_ORIGIN_EDGE_CLEARANCE, "Nesting reserves 25mm from X0 for clamp holes");
assert.ok(nestedBottom >= Math.max(DEFAULT_SETTINGS.sheetMargin, NEST_OTHER_EDGE_CLEARANCE), "Nesting keeps Y0 at its configured minimum when clamping uses only X0");
assert.ok(nestedClampSheet.sheetW - DEFAULT_SETTINGS.sheetMargin - nestedPart.x - nestedPart.w >= NEST_OTHER_EDGE_CLEARANCE, "the opposite X edge keeps at least 4mm clearance");
assert.ok(nestedClampSheet.sheetH - DEFAULT_SETTINGS.sheetMargin - nestedPart.y - nestedPart.h >= NEST_OTHER_EDGE_CLEARANCE, "the opposite Y edge keeps at least 4mm clearance");
assert.equal(nestedLeft, NEST_ORIGIN_EDGE_CLEARANCE, "Nesting starts at the X0 clamp clearance instead of centering the part");
assert.equal(nestedBottom, Math.max(DEFAULT_SETTINGS.sheetMargin, NEST_OTHER_EDGE_CLEARANCE), "Nesting starts at the minimum Y0 clearance instead of centering the part");
const clampLocations = cncSheetClampHoleLocations(
  nestedClampSheet,
  DEFAULT_SETTINGS.sheetMargin,
  5,
  Math.max(5, DEFAULT_SETTINGS.partClearance),
  "bottom-left",
  "X",
);
assert.ok(clampLocations.length >= 3, "at least three clamping holes are placed along the selected X0 edge");
assert.ok(clampLocations.every(([x, y]) => x >= 12.5 && x <= nestedClampSheet.sheetW - 12.5 && y >= 12.5 && y <= nestedClampSheet.sheetH - 12.5), "clamping holes keep the 10mm tool-edge clearance from sheet boundaries");
assert.ok(clampLocations.every(([x]) => x === 12.5), "clamping holes use only the selected X0 edge");
const yEdgeClampLocations = cncSheetClampHoleLocations(nestedClampSheet, DEFAULT_SETTINGS.sheetMargin, 5, Math.max(5, DEFAULT_SETTINGS.partClearance), "bottom-left", "Y");
assert.ok(yEdgeClampLocations.every(([, y]) => y === 12.5), "Y-axis nesting puts all clamp holes on the single Y0 edge");
const noClampSpace = {
  ...nestedClampSheet,
  sheetW: 120,
  sheetH: 80,
  placed: [{ part: { ...part, w: 120, h: 80 }, x: 0, y: 0, w: 120, h: 80, rotated: false }],
};
assert.equal(cncSheetClampHoleLocations(noClampSpace, 0).length, 0, "no clamp holes are proposed if the sheet has no origin-side clearance");
const screwHoles = [
  ...clampLocations.map(([x, y]) => ({ x, y, diameter: 5, depth: ATC_T5_CLAMP_HOLE_DEPTH, toolNumber: 5 })),
];
const screwHolePaths = generateCncSheetToolpaths(
  nestedClampSheet,
  profile,
  DEFAULT_SETTINGS.sheetMargin,
  options.grooveDepth,
  [],
  {},
  screwHoles,
);
assert.deepEqual(screwHolePaths.slice(0, 4).map((path) => path.id), [
  "sheet-screw-hole-1", "sheet-screw-hole-2", "sheet-screw-hole-3", "sheet-screw-hole-4",
], "sheet screw holes are emitted before board operations");
assert.deepEqual(screwHolePaths[0].center, clampLocations[0], "clamping-hole preview uses the generated edge-space coordinate");
const verifiedScrewProfile = {
  ...profile,
  tools: profile.tools.map((tool) => tool.toolNumber === 5
    ? { ...tool, enabled: true, kind: "drill" as const, diameter: 5, maxStepDown: 3, feedRate: 500, plungeRate: 150 }
    : tool),
};
const screwSheet: Sheet = {
  ...cncSheet,
  placed: [{ part: { ...part, holes: [], grooves: [] }, x: 25, y: 25, w: part.w, h: part.h, rotated: false }],
};
const localScrewHoles = cncSheetClampHoleLocations(screwSheet, 20, 5, 5, "bottom-left")
  .map(([x, y]) => ({ x, y, diameter: 5, depth: ATC_T5_CLAMP_HOLE_DEPTH, toolNumber: 5 }));
const screwProgram = generateCncSheetProgram(
  screwSheet,
  verifiedScrewProfile,
  { ...sheetSetup, clamps: [] },
  {
    ...options,
    sheetMargin: 20,
    screwHoles: localScrewHoles,
    requireClampHoles: true,
    screwHolePartClearance: 5,
  },
);
assert.deepEqual(screwProgram.issues, [], "verified T5 Ø5mm screw drilling does not require clamp zones");
assert.equal((screwProgram.program.match(/\(hole: sheet-screw-hole-/g) ?? []).length, localScrewHoles.length, "Syntec/GRBL sheet program includes every available clamp hole");
assert.ok(screwProgram.program.includes("Z-6"), "T5 clamping holes cut to the fixed 6mm depth");
assert.ok(generateCncSheetProgram(screwSheet, verifiedScrewProfile, { ...sheetSetup, clamps: [] }, {
  ...options, sheetMargin: 20, screwHoles: localScrewHoles.map((hole) => ({ ...hole, depth: 7 })),
}).issues.some((issue) => issue.includes("must be 6mm deep")), "T5 clamping-hole export rejects any depth other than 6mm");
assert.ok(generateCncSheetProgram(screwSheet, verifiedScrewProfile, { ...sheetSetup, clamps: [] }, {
  ...options, sheetMargin: 20, screwHoles: localScrewHoles.slice(0, 2), requireClampHoles: true,
}).issues.some((issue) => issue.includes("At least 3 clamp holes")), "clamp export requires at least three holes when clamping is enabled");
assert.ok(generateCncSheetProgram({ ...screwSheet, thickness: 6 }, verifiedScrewProfile, { ...sheetSetup, stockThickness: 6, clamps: [] }, {
  ...options, sheetMargin: 20, screwHoles: localScrewHoles,
}).issues.some((issue) => issue.includes("must not pass through")), "T5 clamp drilling is prevented from breaking through a 6mm sheet");
const unverifiedScrewProfile = {
  ...profile,
  tools: profile.tools.map((tool) => tool.toolNumber === 5 ? { ...tool, enabled: false } : tool),
};
assert.ok(generateCncSheetProgram(
  screwSheet,
  unverifiedScrewProfile,
  { ...sheetSetup, clamps: [] },
  { ...options, sheetMargin: 20, screwHoles: localScrewHoles },
).issues.some((issue) => issue.includes("requires an enabled T5 drill")), "screw-hole output blocks unless T5 is an enabled Ø5mm drill");
assert.equal(canMoveCncPart(cncSheet, 0, 15, 15, 10, 4), true, "part rearrangement accepts a clear in-bounds placement respecting the origin-side margin");
assert.equal(canMoveCncPart(cncSheet, 0, 15, 0, 10, 4), true, "rearrangement does not impose a 25mm reserve on the non-clamp Y0 edge");
assert.equal(canMoveCncPart(cncSheet, 0, 10, 15, 10, 4), false, "rearrangement preserves the 25mm clearance on the selected X0 clamp edge");
assert.equal(canMoveCncPart(cncSheet, 0, 155, 10, 10, 4), false, "part rearrangement rejects overlaps with other boards");
assert.equal(canMoveCncPart(cncSheet, 0, 210, 10, 10, 4), false, "part rearrangement rejects positions beyond the sheet margin");
const cutoutSheet: Sheet = {
  ...cncSheet,
  placed: [{
    ...cncSheet.placed[0],
    part: { ...part, cutouts: [{ id: "window", shape: "rect", x: 30, y: 20, width: 20, height: 10 }] },
  }],
};
const cutoutOrder = generateCncSheetToolpaths(cutoutSheet, profile, 10, options.grooveDepth).map((path) => path.kind);
assert.deepEqual(cutoutOrder, ["hole", "groove", "groove", "groove", "groove", "cutout", "profile"], "internal cutouts follow holes and all slot lanes but remain before the outer part profile");
const sheetProgram = generateCncSheetProgram(cncSheet, profile, sheetSetup, { ...options, sheetMargin: 10 });
assert.deepEqual(sheetProgram.issues, [], "valid setup generates G-code for the complete nested sheet");
assert.ok(["part-1-part-profile", "part-2-part-profile", "part-3-part-profile"].every((id) => sheetProgram.program.includes(id)), "sheet G-code includes profile toolpaths for every placed board");
assert.ok(sheetProgram.program.includes("G0 X8 Y62") && sheetProgram.program.includes("G0 X158 Y62") && sheetProgram.program.includes("G0 X258 Y43"), "sheet G-code uses origin-aware start corners for normal and rotated boards");
assert.equal((sheetProgram.program.match(/\(profile: part-/g) ?? []).length, 3, "sheet G-code cuts only the placed board profiles, not an outer sheet profile");
const reorderedProgram = generateCncSheetProgram(cncSheet, profile, sheetSetup, { ...options, sheetMargin: 10, partOrder: [2, 0, 1] });
assert.deepEqual(reorderedProgram.issues, [], "custom part order retains the same sheet export validations");
assert.ok(reorderedProgram.program.indexOf("(profile: part-3-part-profile)") < reorderedProgram.program.indexOf("(profile: part-1-part-profile)"), "sheet G-code follows the operator-selected board order");
assert.ok(reorderedProgram.program.includes("part-3-hole-0") && reorderedProgram.program.includes("G0 X285 Y95"), "selected board order still emits the hole at the rotated board's original nest coordinate");
assert.ok(reorderedProgram.program.indexOf("(hole: part-3-hole-0)") < reorderedProgram.program.indexOf("(profile: part-3-part-profile)"), "nested hole drilling precedes the board's outside profile cut");
assert.ok(reorderedProgram.program.indexOf("(hole: part-") < reorderedProgram.program.indexOf("(groove: part-") &&
  reorderedProgram.program.indexOf("(groove: part-") < reorderedProgram.program.indexOf("(profile: part-"),
"sheet G-code completes every hole before any slot, and all slots before outside profiles");
const artcamSheet = generateCncSheetProgram(
  cncSheet,
  { ...profile, controller: "artcam-atc" },
  { ...sheetSetup, safeZ: 20 },
  { ...options, sheetMargin: 10, partOrder: [2, 0, 1], toolNumber: 1 },
);
assert.deepEqual(artcamSheet.issues, [], "ArtCAM-reference sheet export validates a single selected tool");
assert.ok(artcamSheet.program.includes("(profile: part-3-part-profile)") && artcamSheet.program.includes("G0 X258.0000 Y43.0000"), "single-tool sheet output applies the origin-aware rotated start corner");
assert.ok(!artcamSheet.program.includes("(hole: part-") && !artcamSheet.program.includes("T2"), "single-tool sheet output excludes operations assigned to other tools");
assert.ok(generateCncSheetProgram(cncSheet, { ...profile, controller: "artcam-atc" }, { ...sheetSetup, safeZ: 5 }, { ...options, sheetMargin: 10, toolNumber: 1 }).issues.some((issue) => issue.includes("safe Z must be above")), "ArtCAM-reference sheet export blocks an unsafe clearance height");
assert.ok(generateCncSheetProgram(cncSheet, { ...profile, controller: "artcam-atc" }, { ...sheetSetup, safeZ: 20, stockThickness: 10 }, { ...options, sheetMargin: 10, toolNumber: 1 }).issues.some((issue) => issue.includes("stock thickness must match")), "ArtCAM-reference sheet export blocks inconsistent bottom-Z stock thickness");
const syntecSheet = generateCncSheetProgram(
  cncSheet,
  { ...profile, controller: "syntec-atc" },
  { ...sheetSetup, safeZ: 50 },
  { ...options, sheetMargin: 10 },
);
assert.deepEqual(syntecSheet.issues, [], "Syntec sheet output accepts a safe clearance above its bottom-referenced stock");
assert.ok(syntecSheet.program.includes("Z0.0000") && !syntecSheet.program.includes("Z-9"), "Syntec sheet output uses four-decimal positive bottom-referenced Z");
assert.ok(generateCncSheetProgram(
  cncSheet,
  { ...profile, controller: "syntec-atc" },
  { ...sheetSetup, safeZ: 5 },
  { ...options, sheetMargin: 10 },
).issues.some((issue) => issue.includes("safe Z must be above")), "Syntec sheet export blocks a clearance below the stock top");
assert.ok(generateCncSheetProgram(
  cncSheet,
  { ...profile, controller: "syntec-atc" },
  { ...sheetSetup, safeZ: 50, stockThickness: 10 },
  { ...options, sheetMargin: 10 },
).issues.some((issue) => issue.includes("stock thickness must match")), "Syntec sheet export blocks inconsistent bottom-Z stock thickness");
assert.deepEqual(generateCncSheetProgram(cncSheet, profile, { ...sheetSetup, clamps: [] }, { ...options, sheetMargin: 10 }).issues, [], "vacuum sheet G-code does not require modeled clamp zones");
assert.ok(generateCncSheetProgram(cncSheet, profile, sheetSetup, { ...options, sheetMargin: 10 }, 1).issues.some((issue) => issue.includes("remain unplaced")), "sheet G-code is blocked when nesting leaves parts unplaced");
const zip = createZipArchive([{ name: "sheet-1.nc", content: sheetProgram.program }, { name: "sheet-2.nc", content: reorderedProgram.program }]);
assert.equal(new DataView(zip.buffer, zip.byteOffset, zip.byteLength).getUint32(0, true), 0x04034b50, "all-sheet export produces a valid ZIP local-file header");
assert.equal(new DataView(zip.buffer, zip.byteOffset + zip.length - 22, 22).getUint32(0, true), 0x06054b50, "all-sheet ZIP contains a valid end-of-directory record");
assert.ok(new TextDecoder().decode(zip).includes("sheet-1.nc") && new TextDecoder().decode(zip).includes("sheet-2.nc"), "all-sheet ZIP includes a separate CNC file for each sheet");
assert.throws(() => createZipArchive([{ name: "../unsafe.nc", content: "G90" }]), /Invalid CNC archive filename/, "ZIP exporter rejects path traversal filenames");

const bottomRight = generateCncProgram(part, { ...profile, controller: "linuxcnc" }, { ...setup, origin: "bottom-right" }, options);
assert.deepEqual(bottomRight.issues, [], "LinuxCNC output accepts a valid origin/setup");
assert.ok(bottomRight.program.startsWith("(CNC-PRO LinuxCNC program)"), "LinuxCNC post is selected");
assert.ok(bottomRight.program.includes("T1 M6"), "LinuxCNC uses its tool-change syntax");
assert.ok(bottomRight.program.includes("G0 X127 Y23"), "bottom-right work origin transforms the toolpath into stock coordinates");

const mach3 = generateCncProgram(part, { ...profile, controller: "mach3" }, setup, options);
assert.ok(mach3.program.startsWith("(CNC-PRO Mach3 program)"), "Mach3 post is selected");
assert.ok(mach3.program.includes("T2 M6"), "Mach3 uses its tool-change syntax");

assert.deepEqual(ATC_TOOL_LIBRARY.map(({ toolNumber, name, diameter, sourceValue }) => [toolNumber, name, diameter, sourceValue]), [
  [1, "End Mill 3mm", 3, 13],
  [2, "End Mill 12.7 mm", 12.7, 5],
  [3, "End Mill 6 mm", 6, 12],
  [4, "End Mill 4mm", 4, 13],
  [5, "End Mill 5. mm", 5, 13],
  [6, "End Mill 6 mm", 6, 12],
  [7, "1/2X6X21 R1.6", 6, 5],
  [8, "Roundover 9.525mm", 9.525, 5],
  [9, "Ball Nose 6 mm", 6, 6],
  [10, "End Mill 19.05 mm", 19.05, 6],
  [11, "V-Bit 32 mm 90 degree", 32, 7],
  [12, "HAND 38", 38, 25],
], "the ATC tool preset imports all twelve source names, diameters and source step-down values");
assert.deepEqual(
  ATC_TOOL_LIBRARY.map((tool) => [
    tool.toolNumber,
    tool.sourceStepOverMm,
    tool.sourceSpindleSpeedRpm,
    tool.sourceFeedRateMmPerSec,
    tool.sourcePlungeRateMmPerSec,
  ]),
  [
    [1, 1.2, 15000, 60, 40],
    [2, 3.175, 15000, 200, 70],
    [3, 2.4, 15000, 60, 40],
    [4, 1.6, 15000, 60, 40],
    [5, 2, 15000, 60, 40],
    [6, 2.4, 15000, 60, 40],
    [7, 2.4, 15000, 150, 70],
    [8, 0.667, 15000, 80, 40],
    [9, 0.72, 15000, 60, 40],
    [10, 6.668, 15000, 100, 50],
    [11, 8, 15000, 70, 40],
    [12, 13.3, 15000, 100, 50],
  ],
  "all twelve tool slots load stepover, spindle, feed and plunge values from the TDB",
);
assert.ok(ATC_TOOL_LIBRARY.every((tool) => tool.sourceDescription || tool.toolNumber === 12), "TDB tool descriptions are imported where the source provides them");
assert.equal(ATC_TDB_GROUP_NOTES, "No notes", "the ATC group's note field is imported");
assert.deepEqual(ATC_TDB_CATALOG_GROUPS, ["Metric Tools", "Inch Tools", "Jewellery Tools"], "the other top-level TDB catalog groups are recorded");

const syntecProfile = createSyntecAtcProfile("syntec-test");
assert.equal(syntecProfile.tools[0].feedRate, 3600, "TDB feed in mm/sec is converted to internal mm/min");
assert.equal(syntecProfile.tools[0].maxStepDown, 13, "the TDB numeric field is used as the maximum step-down");
assert.deepEqual(
  [syntecProfile.tools[3].maxStepDown, syntecProfile.tools[3].stepOverPercent, syntecProfile.tools[3].feedRate, syntecProfile.tools[3].plungeRate],
  [13, 40, 3600, 2400],
  "T4 matches the reference screenshot: 13 mm step-down, 40% stepover, and converted 60/40 mm/sec feed rates",
);
assert.deepEqual(
  [syntecProfile.tools[4].maxStepDown, syntecProfile.tools[4].stepOverPercent, syntecProfile.tools[4].feedRate, syntecProfile.tools[4].plungeRate],
  [13, 40, 3600, 2400],
  "T5 matches the reference screenshot while retaining the fixed 6 mm clamp-hole depth",
);
assert.deepEqual([syntecProfile.spindleSpeed, syntecProfile.spindleSpeedConfigured], [15000, true], "the reference spindle speed is loaded into the Syntec preset");
assert.equal(syntecProfile.rapidRate, 0, "the source file does not invent a rapid rate");
assert.equal(syntecProfile.operationToolingId, ATC_OPERATION_TOOLING_RULES_ID, "the imported ATC preset enables the Syntec operation-tooling map");
assert.equal(syntecProfile.tools[2].enabled, true, "T3 is enabled for linear-clear grooves");
assert.equal(syntecProfile.tools[3].enabled, true, "T4 is enabled for its explicit area-clear operations");
assert.equal(syntecProfile.tools[4].enabled && syntecProfile.tools[4].kind, "drill", "T5 is assigned as the machine-specific screw drill");
assert.equal(syntecProfile.tools[3].spindleSpeed, 15000, "T4 spindle RPM is loaded from the tool database");
assert.ok(Math.abs(syntecProfile.tools[7].stepOverPercent - (0.667 / 9.525) * 100) < 1e-8, "T8 stepover percent is derived from the exact TDB lane spacing");
const drawerSide: Part = {
  ...part,
  name: "Drawer side R1 #1",
  w: 293,
  h: 300,
  drawerSlideLengthMm: 300,
  drawerSlideAxis: "x",
  holes: [{ x: 20, y: 30, dia: 5, depth: 6, kind: "slide" }],
  grooves: [{ x1: 10, y1: 12, x2: 283, y2: 17.7, width: 5.7 }],
};
const drawerSideSheet: Sheet = {
  ...cncSheet,
  sheetW: 800,
  sheetH: 500,
  placed: [{ part: drawerSide, x: 0, y: 0, w: drawerSide.w, h: drawerSide.h, rotated: false }],
};
assert.equal(generateToolpaths(drawerSide, syntecProfile).filter((path) => path.kind === "groove").length, 0,
  "part-level machining is unchanged; drawer-specific groove extension is confined to CNC sheet simulation");
const drawerSheetPaths = generateCncSheetToolpaths(drawerSideSheet, syntecProfile, 10, options.grooveDepth);
const drawerSheetGroove = drawerSheetPaths.find((path) => path.id === "part-1-groove-0-pass-1");
assert.deepEqual(drawerSheetGroove?.points, [[9.5, 24.85], [303.5, 24.85]],
  "CNC sheet simulation uses the full selected 300mm slide length along its modeled slide axis");
assert.deepEqual([
  Math.abs(drawerSheetGroove!.points![1][0] - drawerSheetGroove!.points![0][0]) + drawerSheetGroove!.toolDiameter,
  (drawerSheetGroove!.points![0][0] + drawerSheetGroove!.points![1][0]) / 2 - 10,
], [300, 146.5], "the cutter envelope matches the selected slide length and remains centered");
assert.ok(Math.abs(drawerSheetGroove!.points![0][1] - 10 - 14.85) < 1e-8,
  "the groove remains centered at the modeled across-axis position");
assert.deepEqual([drawerSheetGroove?.toolNumber, drawerSheetGroove?.depth], [ATC_T3_LINEAR_CLEAR_TOOL_NUMBER, ATC_T3_LINEAR_CLEAR_DEPTH],
  "drawer-side grooves use the enabled T3 linear-clear setup and its configured depth");
assert.deepEqual(drawerSide.grooves, [{ x1: 10, y1: 12, x2: 283, y2: 17.7, width: 5.7 }],
  "CNC-only groove adjustments do not change the stored part, Nesting, or DXF geometry");
assert.equal(mergePieces([drawerSide, { ...drawerSide, drawerSlideLengthMm: 310 }]).length, 2,
  "parts with identical board geometry but different slide lengths are not merged into one CNC operation");
const rotatedDrawerSheet = {
  ...drawerSideSheet,
  placed: [{ part: drawerSide, x: 50, y: 60, w: drawerSide.h, h: drawerSide.w, rotated: true }],
};
assert.deepEqual(
  generateCncSheetToolpaths(rotatedDrawerSheet, syntecProfile, 10, options.grooveDepth)
    .find((path) => path.id === "part-1-groove-0-pass-1")?.points,
  [[74.85, 363.5], [74.85, 69.5]],
  "rotated drawer sides keep the full selected slide groove on its original axis",
);
const depthFixByLength = Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((length, index) => [String(length), 4 + index * 2]));
const slideSettings = {
  ...DEFAULT_SETTINGS,
  drawerProfiles: DEFAULT_SETTINGS.drawerProfiles.map((drawerProfile) => drawerProfile.id === DEFAULT_SETTINGS.defaultDrawerProfileId
    ? { ...drawerProfile, boxDepthFixByLength: depthFixByLength }
    : drawerProfile),
};
for (const slideLengthCm of AVAILABLE_DRAWER_DEPTHS) {
  const drawerCabinet = makeCabinet("base", 600, 720, 560, `Drawer slide ${slideLengthCm} regression`);
  drawerCabinet.rows[0].columns[0].drawers = [{
    id: `slide-${slideLengthCm}`,
    frontHeight: 220,
    hidden: false,
    slideDepthCm: slideLengthCm,
    profileId: slideSettings.defaultDrawerProfileId,
  }];
  drawerCabinet.rows[0].columns[0].door = null;
  const generatedSide = generateCabinetParts(drawerCabinet, slideSettings)
    .find((candidate) => candidate.name.includes("Drawer side"));
  assert.ok(generatedSide, `${slideLengthCm}cm hardware produces drawer sides`);
  assert.equal(generatedSide.drawerSlideLengthMm, slideLengthCm * 10,
    `${slideLengthCm}cm drawer side carries its selected nominal slide length into CNC machining`);
  assert.equal(generatedSide.w, slideLengthCm * 10 - depthFixByLength[String(slideLengthCm)],
    `${slideLengthCm}cm slide generates its profile-adjusted drawer-side depth`);
    assert.equal(generatedSide.drawerSlideAxis, "x",
      `${slideLengthCm}cm slide groove starts on the generated drawer-depth axis`);
    const cutListSide = rotatePartOnce(generatedSide);
    assert.equal(cutListSide.drawerSlideAxis, "y",
      `${slideLengthCm}cm slide groove axis follows the cut-list part rotation`);
    assert.equal(rotatePartManual(cutListSide).drawerSlideAxis, "x",
      `${slideLengthCm}cm slide groove axis follows a manual part rotation`);
    for (const nestRotated of [false, true]) {
      const slideSideLength = cutListSide.drawerSlideAxis === "x" ? cutListSide.w : cutListSide.h;
      const sheetAxis = (cutListSide.drawerSlideAxis === "x" ? 0 : 1) ^ Number(nestRotated);
      const slideSheet: Sheet = {
        ...drawerSideSheet,
        placed: [{
          part: cutListSide,
          x: 100,
          y: 100,
          w: nestRotated ? cutListSide.h : cutListSide.w,
          h: nestRotated ? cutListSide.w : cutListSide.h,
          rotated: nestRotated,
        }],
      };
      const slidePath = generateCncSheetToolpaths(slideSheet, syntecProfile, 10, options.grooveDepth)
        .find((path) => path.id === "part-1-groove-0-pass-1");
      assert.ok(slidePath?.points, `${slideLengthCm}cm slide generates a CNC groove centerline`);
      const axisStart = Math.min(slidePath.points[0][sheetAxis], slidePath.points[1][sheetAxis]) - 100 - 10;
      const axisEnd = Math.max(slidePath.points[0][sheetAxis], slidePath.points[1][sheetAxis]) - 100 - 10;
      assert.equal(axisEnd - axisStart + slidePath.toolDiameter, slideLengthCm * 10,
        `${slideLengthCm}cm CNC groove cutter envelope matches the selected slide length`);
      assert.equal((axisStart + axisEnd) / 2, slideSideLength / 2,
        `${slideLengthCm}cm CNC groove is centered on the drawer side along the slide axis`);
    }
  }
  const interferingDrawerSheet = {
    ...drawerSideSheet,
    placed: [
      drawerSideSheet.placed[0],
      { part: { ...part, name: "Neighboring panel", holes: [], grooves: [] }, x: 296, y: 0, w: 100, h: 100, rotated: false },
    ],
  };
  const drawerSheetProgramResult = generateCncSheetProgram(
    interferingDrawerSheet,
    { ...syntecProfile, rapidRate: 6000 },
    { ...setup, stockWidth: interferingDrawerSheet.sheetW, stockHeight: interferingDrawerSheet.sheetH, stockThickness: interferingDrawerSheet.thickness, safeZ: 50, clamps: [] },
    { ...options, sheetMargin: 10, tabWidth: 12, tabThickness: 2 },
  );
  assert.ok(drawerSheetProgramResult.issues.some((issue) => issue.includes("selected slide groove cutter envelope would cut neighboring part")),
    "sheet export blocks a full-length selected-slide groove if its cutter envelope overlaps another part");
const unconfiguredSyntec = generateCncProgram(part, syntecProfile, setup, options);
assert.equal(unconfiguredSyntec.program, "", "the imported preset cannot emit a program before its rapid rate is configured");
const sourceRatePart = { ...part, thickness: 18 };
const sourceRateSetup = { ...setup, stockThickness: 18 };
const sourceRateProgram = generateCncProgram(sourceRatePart, { ...createSyntecAtcProfile("source-rates"), rapidRate: 6000 }, { ...sourceRateSetup, safeZ: 50 }, options);
assert.deepEqual(sourceRateProgram.issues, [], "TDB rates are sufficient for a checked program when the missing rapid rate is set");
assert.ok(sourceRateProgram.program.includes("M3 S15000"), "tool start uses the selected T4 spindle RPM from the TDB");
assert.ok(sourceRateProgram.program.includes("F3600") && sourceRateProgram.program.includes("F2400"), "Syntec G-code emits mm/min-converted feed and plunge values for G94");
syntecProfile.spindleSpeed = 12000;
syntecProfile.spindleSpeedConfigured = true;
syntecProfile.rapidRate = 6000;
syntecProfile.tools[0] = { ...syntecProfile.tools[0], maxStepDown: 3, feedRate: 900, plungeRate: 250 };
syntecProfile.tools[2] = { ...syntecProfile.tools[2], maxStepDown: 2, feedRate: 350, plungeRate: 200 };
syntecProfile.tools[3] = { ...syntecProfile.tools[3], maxStepDown: 2, feedRate: 700, plungeRate: 200 };
syntecProfile.tools[4] = { ...syntecProfile.tools[4], maxStepDown: 3, feedRate: 500, plungeRate: 150 };
syntecProfile.maxStepDown = 3;
syntecProfile.feedRate = 900;
syntecProfile.plungeRate = 250;
assert.deepEqual(
  validateSettings({ ...DEFAULT_SETTINGS, machineProfiles: [syntecProfile], activeMachineProfileId: syntecProfile.id })
    .filter((issue) => issue.message.startsWith(syntecProfile.name)),
  [],
  "a Syntec profile with its configured machine drill is valid for holes and router-milled area-clear paths",
);
const migratedSyntec = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [syntecProfile],
  activeMachineProfileId: syntecProfile.id,
});
assert.equal(migratedSyntec.machineProfiles[0].controller, "syntec-atc", "migration preserves Syntec post selection");
const migratedCncDefaults = migrateSettings({ ...DEFAULT_SETTINGS, cncSimulation: undefined }).cncSimulation;
assert.equal(migratedCncDefaults.safeZ, DEFAULT_SETTINGS.cncSimulation.safeZ, "older projects receive safe default CNC tab settings");
assert.equal(DEFAULT_SETTINGS.cncSimulation.safeZ, 50, "new CNC setups default to the Syntec post's 50 mm safe Z");
const savedCncSettings = migrateSettings({
  ...DEFAULT_SETTINGS,
  cncSimulation: { ...DEFAULT_SETTINGS.cncSimulation, safeZ: 25, origin: "top-right", playbackSpeed: 2 },
}).cncSimulation;
assert.deepEqual([savedCncSettings.safeZ, savedCncSettings.origin, savedCncSettings.playbackSpeed], [25, "top-right", 2], "saved CNC tab settings survive project migration");
const migratedArtcam = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [{ ...profile, id: "artcam-migration", name: "Legacy machine", controller: "artcam-atc" }],
  activeMachineProfileId: "artcam-migration",
});
assert.equal(migratedArtcam.machineProfiles[0].controller, "syntec-atc", "legacy post profiles migrate to the only supported Syntec output");
assert.equal(migratedArtcam.machineProfiles[0].tools[0].name, "End Mill 3mm", "migrated profiles use only names from the ATC TDB");
assert.equal(migratedArtcam.machineProfiles[0].tools[1].kind, "router", "migrated profiles do not fabricate a non-TDB drill slot");
assert.equal(migratedArtcam.machineProfiles[0].tools[1].feedRate, 12000, "legacy tool feed loads from its TDB record");
assert.equal(migratedSyntec.machineProfiles[0].toolLibraryId, "atc-tools-tdb-v1", "migration marks the Syntec profile as sourced from the TDB library");
assert.equal(migratedSyntec.machineProfiles[0].activeDrillToolNumber, 5, "migration assigns the machine-specific T5 clamp drill");
assert.equal(migratedSyntec.machineProfiles[0].operationToolingId, ATC_OPERATION_TOOLING_RULES_ID, "migration records the current operation-tooling map");
assert.equal(migratedSyntec.machineProfiles[0].tools[8].sourceDescription, ATC_TOOL_LIBRARY[8].sourceDescription, "migration adds missing source descriptions to a saved ATC profile");
const migratedLegacyTooling = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [{
    ...syntecProfile,
    operationToolingId: "atc-t3-clear-t4-cut-t5-drill-v2",
    activeCutToolNumber: 1,
    activeDrillToolNumber: 0,
    tools: syntecProfile.tools.map((tool) => tool.toolNumber === 3 || tool.toolNumber === 5
      ? { ...tool, enabled: false, kind: "router" as const }
      : tool),
  }],
  activeMachineProfileId: syntecProfile.id,
}).machineProfiles[0];
assert.equal(migratedLegacyTooling.operationToolingId, ATC_OPERATION_TOOLING_RULES_ID, "saved profiles migrate from the previous Syntec operation map");
assert.equal(migratedLegacyTooling.activeCutToolNumber, 4, "migration pins the active cutting tool to T4");
assert.deepEqual(
  migratedLegacyTooling.tools.slice(2, 5).map((tool) => [tool.enabled, tool.kind]),
  [[true, "router"], [true, "router"], [true, "drill"]],
  "migration enables T3/T4 and applies the machine-specific T5 drill role",
);
assert.equal(migratedLegacyTooling.activeDrillToolNumber, 5, "legacy profiles select T5 for sheet hold-down drilling");
const legacyAtcProfile = {
  ...syntecProfile,
  spindleSpeed: 0,
  spindleSpeedConfigured: false,
  rapidRate: 6000,
  tools: syntecProfile.tools.map(({ sourceDescription: _description, sourceValue: _value, stepOverPercent: _stepOverPercent, ...tool }) => ({
    ...tool,
    maxStepDown: 3,
    feedRate: 2400,
    plungeRate: 600,
  })),
};
const repairedAtcProfile = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [legacyAtcProfile],
  activeMachineProfileId: legacyAtcProfile.id,
}).machineProfiles[0];
assert.equal(repairedAtcProfile.tools[8].sourceValue, 6, "migration restores other source numeric values to an existing ATC profile");
assert.equal(repairedAtcProfile.tools[0].feedRate, 3600, "migration loads T1 feed from the TDB for an older saved preset");
assert.equal(repairedAtcProfile.tools[3].maxStepDown, 13, "migration replaces stale T4 step-down with the tool-edit reference value");
assert.equal(repairedAtcProfile.tools[3].feedRate, 3600, "migration applies the reference T4 feed to older tool profiles");
assert.equal(repairedAtcProfile.tools[3].plungeRate, 2400, "migration applies the reference T4 plunge to older tool profiles");
assert.equal(repairedAtcProfile.tools[3].stepOverPercent, 40, "migration initializes missing stepover settings from the reference");
assert.equal(repairedAtcProfile.spindleSpeed, 15000, "migration applies the reference spindle speed to older tool profiles");
assert.equal(repairedAtcProfile.tools[6].feedRate, 9000, "migration loads T7 feed from the TDB for an older saved preset");
assert.equal(repairedAtcProfile.rapidRate, 0, "migration clears the guessed rapid rate from an older generated ATC preset");
assert.equal(repairedAtcProfile.tools[3].enabled, true, "migration enables T4 once for the imported ATC operation map");
const syntecPart: Part = {
  ...part,
  thickness: 16.5,
  holes: [
    { ...part.holes[0], depth: 6 },
    { ...part.holes[0], x: 75, y: 10, dia: 5, depth: 6, kind: "hinge" },
  ],
  grooves: [
    { ...part.grooves[0], kind: "slot" },
    { ...part.grooves[0], x1: 20, y1: 20, x2: 80, y2: 20, kind: "linear" },
  ],
};
const syntecSetup = { ...setup, stockThickness: 16.5, safeZ: 50, clamps: [] };
const syntecPaths = generateToolpaths(syntecPart, syntecProfile);
assert.ok(syntecPaths.some((path) => path.id.startsWith("hole-0-") && path.toolNumber === 4 && path.depth === ATC_SHELF_DRAWER_HOLE_DEPTH), "T4 area-clears shelf holes to the configured 12 mm depth");
assert.deepEqual(
  generateToolpaths({
    ...syntecPart,
    holes: [{ ...syntecPart.holes[0], dia: 12 }],
  }, syntecProfile).filter((path) => path.id.startsWith("hole-0-ring-")).map((path) => path.radius)
    .map((radius, index) => Math.abs((radius ?? 0) - [4, 2.4, 0.8][index]) < 1e-8),
  [true, true, true],
  "T4 concentric area-clear lanes use 40% of its 4 mm diameter as the maximum stepover",
);
assert.ok(syntecPaths.filter((path) => path.kind === "hole").every((path) => path.toolNumber === 4), "T5 is reserved for sheet clamping and never machines part holes");
assert.ok(syntecPaths.some((path) => path.id.startsWith("groove-0-") && path.toolNumber === 4 && path.depth === ATC_DRAWER_SLOT_DEPTH), "T4 cuts drawer slots to the configured 10 mm depth");
assert.ok(syntecPaths.some((path) => path.id.startsWith("groove-1-") && path.toolNumber === ATC_T3_LINEAR_CLEAR_TOOL_NUMBER && path.depth === ATC_T3_LINEAR_CLEAR_DEPTH), "T3 linear-clears non-slot grooves to 8 mm");
assert.ok(
  generateToolpaths(syntecPart, { ...syntecProfile, activeCutToolNumber: 3 })
    .find((path) => path.kind === "profile")?.toolNumber === 4,
  "Syntec outside profiles stay assigned to T4 even if a legacy profile selected another active cutter",
);
const normalAtcEstimate = estimatePartToolpath(syntecPart, syntecProfile);
const slowerT3Estimate = estimatePartToolpath(syntecPart, {
  ...syntecProfile,
  tools: syntecProfile.tools.map((tool) => tool.toolNumber === 3 ? { ...tool, feedRate: 100 } : tool),
});
assert.ok(slowerT3Estimate.estimatedSeconds > normalAtcEstimate.estimatedSeconds, "toolpath estimates use T3's own configured feed for linear clearing");
assert.ok(generateCncProgram(part, syntecProfile, setup, options).issues.some((issue) => issue.includes("no deeper than the part thickness")), "12 mm holes and 10 mm slots are blocked when the panel is too thin");
const syntec = generateCncProgram(syntecPart, syntecProfile, syntecSetup, options);
assert.deepEqual(syntec.issues, [], "Syntec ATC profile can mill holes with the configured end mill and valid setup");
assert.ok(syntec.program.startsWith("(Panel)\n(STOCK) (X=150.000, Y=100.000, Z=16.500)"), "Syntec output declares stock and matches the supplied post header");
assert.ok(syntec.program.includes("G90 G80 G54\nT4\n(TOOL NUMBER:4) (End Mill 4mm)\nG43 H4"), "Syntec tool start matches the supplied T/G43 post sequence");
assert.ok(syntec.program.includes("G0 Z50.0000\nM5\nG49\nT3\n(TOOL NUMBER:3) (End Mill 6 mm)\nG43 H3"), "Syntec tool changes retract, stop the spindle, cancel the offset and select the next tool");
assert.ok(syntec.program.includes("Z4.5000") && syntec.program.includes("Z6.5000"), "Syntec output uses positive bottom-referenced depth coordinates");
assert.ok(!syntec.program.includes("T4 M6") && !syntec.program.includes("T0 M6") && !syntec.program.includes("T2 M6"), "Syntec output never emits unsupported M6 or invented tool changes");
assert.ok(syntec.program.includes("G3 X") && syntec.program.includes(" I") && syntec.program.includes(" J"), "Syntec post emits circular paths as I/J arcs");
assert.ok(!syntec.program.includes("G21") && !syntec.program.endsWith("%") && syntec.program.endsWith("G0 Z50.0000\nM5\nM30"), "Syntec output follows the post's unit/header and ending conventions");
assert.ok(generateCncProgram(syntecPart, syntecProfile, { ...syntecSetup, safeZ: 10 }, options).issues.some((issue) => issue.includes("safe Z must be above")), "Syntec output blocks a clearance below the stock top");
const mirroredSyntec = generateCncProgram(syntecPart, syntecProfile, { ...syntecSetup, origin: "top-left" }, options);
assert.ok(mirroredSyntec.program.includes("G3 X"), "internal arcs keep the conventional counter-clockwise direction with mirrored work origins");
assert.ok(mirroredSyntec.program.includes("(Cut direction: conventional; external profiles CW, internal contours CCW)"), "program documents its conventional milling direction");
assert.equal(cncProgramExtension("syntec-atc"), ".TXT", "Syntec export uses the requested TXT extension");
assert.equal(cncProgramFormatLabel("syntec-atc"), "Syntec-MM-Arcs-ATC (*.TXT)", "Syntec format label matches the machine format");
assert.equal(cncProgramExtension("grbl"), ".nc", "existing posts retain the NC extension");

const artcamProfile = {
  ...syntecProfile,
  controller: "artcam-atc" as const,
  tools: syntecProfile.tools.map((tool) => tool.toolNumber === 4 ? { ...tool, maxStepDown: 12 } : tool),
};
const artcamSetup = { ...syntecSetup, safeZ: 50 };
const artcam = generateCncProgram(syntecPart, artcamProfile, artcamSetup, { ...options, toolNumber: 4 });
assert.deepEqual(artcam.issues, [], "ArtCAM-reference post generates a selected, configured single-tool file");
assert.ok(artcam.program.startsWith("(CNC-PRO ArtCAM ATC reference program - single tool)\n(STOCK) (X=150.000, Y=100.000, Z=16.500)"), "ArtCAM-reference header declares stock dimensions");
assert.ok(artcam.program.includes("G90 G80 G54\nT4\nG43 H4"), "ArtCAM-reference header matches the sample's work-offset and tool-length sequence");
assert.ok(artcam.program.includes("(TOOL NUMBER:4)") && !artcam.program.includes("T1 M6"), "ArtCAM-reference file uses one selected tool without an unsupported M6");
assert.ok(artcam.program.includes("G1 Z4.5000") && artcam.program.includes("G1 Z6.5000"), "depths are converted from top-down depth to bottom-referenced positive Z");
assert.ok(!artcam.program.includes("Z8.5000"), "ArtCAM-reference slot paths are not interrupted by profile holding tabs");
assert.ok(artcam.program.includes("G3 X") && artcam.program.includes(" I") && artcam.program.includes(" J"), "ArtCAM-reference output uses four-decimal circular I/J arcs");
assert.ok(artcam.program.endsWith("M5\nG0 Z50.0000\nM30") && !artcam.program.endsWith("%"), "ArtCAM-reference ending stops spindle and omits the sample's unverified fixed park");
assert.deepEqual(generateCncProgram(syntecPart, artcamProfile, artcamSetup, options).program, "", "ArtCAM-reference output is blocked until a tool is selected");
assert.ok(generateCncProgram(syntecPart, artcamProfile, { ...artcamSetup, safeZ: 10 }, { ...options, toolNumber: 4 }).issues.some((issue) => issue.includes("safe Z must be above")), "ArtCAM-reference output blocks clearance below the stock top");
assert.equal(cncProgramExtension("artcam-atc"), ".TXT", "ArtCAM-reference export uses the sample TXT extension");
assert.equal(cncProgramFormatLabel("artcam-atc"), "ArtCAM ATC reference · one tool (*.TXT)", "ArtCAM-reference output is explicitly identified as single-tool");

const unrestrained = generateCncProgram(part, profile, { ...setup, clamps: [] }, options);
assert.ok(unrestrained.program.length > 0, "vacuum-held part program does not require modeled clamp zones");
assert.deepEqual(unrestrained.issues, [], "vacuum workholding does not add clamp-configuration errors");
const unsupportedPost = generateCncProgram(part, { ...profile, controller: "unsupported" as typeof profile.controller }, setup, options);
assert.equal(unsupportedPost.program, "", "unknown controller output is never guessed");
assert.ok(unsupportedPost.issues.some((issue) => issue.includes("supported CNC post-processor")), "unknown controller is explained");
const tdbToolRpm = generateCncProgram(part, { ...profile, spindleSpeedConfigured: false }, setup, options);
assert.ok(tdbToolRpm.program.includes("S12000 M3"), "a saved TDB tool RPM remains usable without the profile fallback");
const missingToolRpm = generateCncProgram(part, {
  ...profile,
  spindleSpeedConfigured: false,
  tools: profile.tools.map((tool) => tool.toolNumber === 1 ? { ...tool, spindleSpeed: 0 } : tool),
}, setup, options);
assert.equal(missingToolRpm.program, "", "program output is blocked when a used tool has no verified spindle RPM");
assert.ok(missingToolRpm.issues.some((issue) => issue.includes("T1 must have a positive finite spindle RPM")), "missing per-tool RPM is explained");
const invalidTabs = generateCncProgram(part, profile, setup, { ...options, tabCount: 1 });
assert.equal(invalidTabs.program, "", "unsafe tab configuration blocks program output");
assert.ok(invalidTabs.issues.some((issue) => issue.includes("at least two holding tabs")), "tab safety requirement is explicit");
const mismatchedDrill = generateCncProgram(
  { ...part, holes: [{ ...part.holes[0], dia: 3 }] },
  { ...profile, tools: profile.tools.map((tool) => tool.toolNumber === 2 ? { ...tool, diameter: 4 } : tool) },
  setup,
  options,
);
assert.equal(mismatchedDrill.program, "", "direct drilling blocks a bit diameter that does not match the requested hole");
assert.ok(mismatchedDrill.issues.some((issue) => issue.includes("larger than the shelf hole") || issue.includes("cannot clear the shelf hole")), "drill diameter mismatch is explained");
const tooDeepHole = generateCncProgram(part, profile, setup, options);
assert.deepEqual(tooDeepHole.issues, [], "valid hole depth remains exportable");
const invalidDepthProgram = generateCncProgram(
  { ...part, holes: [{ ...part.holes[0], depth: 10 }] },
  profile,
  setup,
  options,
);
assert.equal(invalidDepthProgram.program, "", "hole depth beyond the panel blocks program output");
assert.ok(invalidDepthProgram.issues.some((issue) => issue.includes("no deeper than the part")), "invalid drill depth is explained");
const hingeBore = generateCncProgram(
  { ...part, grooves: [], holes: [{ x: 50, y: 25, dia: 35, depth: 7, kind: "hinge" }] },
  profile,
  { ...setup, clamps: [{ id: "left-hold-down", x: 5, y: 20, width: 10, height: 10 }] },
  options,
);
assert.deepEqual(hingeBore.issues, [], "larger hinge cups route with the end mill rather than the shelf-pin drill");
assert.ok(hingeBore.program.includes("(hole: hole-0-ring-1)"), "large holes are pocketed with overlapping concentric tool lanes");
assert.ok(hingeBore.program.includes("(hole: hole-0-center)"), "large-hole pocket clears the center plug");

console.log("PASS G-code posts: GRBL, Mach3, LinuxCNC, Syntec ATC, imported tools, arcs, coordinates, multi-pass cuts/drills, tabs, and export interlocks");
