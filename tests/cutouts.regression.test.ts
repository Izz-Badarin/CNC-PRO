import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet, migrateCabinet, migrateSettings, sameConfig, validateSettings } from "../src/lib/defaults";
import { buildDxfForSheet } from "../src/lib/dxf";
import { projectJson, readProjectFile } from "../src/lib/export";
import { allParts, canonicalPartId, generateCabinetParts } from "../src/lib/model";
import { collectProductionIssues } from "../src/lib/preflight";
import { alignedCutoutFits, alignedCutoutPosition } from "../src/lib/cutouts";
import { cutoutGeometryIssues } from "../src/lib/cutoutChecks";
import { estimatePartToolpath, generateToolpaths, validateToolpathSetup, type ToolpathSetup } from "../src/lib/toolpath";
import type { Cabinet, Part, Settings } from "../src/types";

const settings: Settings = { ...DEFAULT_SETTINGS, clampHoles: false };
const cabinet = makeCabinet("base", 600, 720, 560, "Cutout test");
const alignInput = {
  panelW: 600,
  panelH: 500,
  shape: "rect" as const,
  width: 120,
  height: 80,
  diameter: 60,
  inset: 20,
  x: 40,
  y: 30,
};
assert.deepEqual(
  alignedCutoutPosition({ ...alignInput, horizontal: "center", vertical: "center" }),
  { x: 240, y: 210 },
  "center alignment centers the entire rectangular opening",
);
assert.deepEqual(
  alignedCutoutPosition({ ...alignInput, horizontal: "right", vertical: "top" }),
  { x: 460, y: 400 },
  "right/top alignment applies the requested edge inset",
);
assert.deepEqual(
  alignedCutoutPosition({ ...alignInput, shape: "circle", horizontal: "left", vertical: "bottom" }),
  { x: 50, y: 50 },
  "circle alignment positions its full diameter inside the inset",
);
assert.equal(
  alignedCutoutFits({ ...alignInput, horizontal: "right", vertical: "top" }),
  true,
  "aligned cutout fits when its dimensions plus inset fit the panel",
);
assert.equal(
  alignedCutoutFits({ ...alignInput, horizontal: "right", vertical: "top", inset: 500 }),
  false,
  "alignment rejects an inset that pushes the cutout outside the panel",
);
const bottom = generateCabinetParts(cabinet, settings).find((part) => part.name === "Bottom");
assert.ok(bottom, "base cabinet has a bottom panel");
cabinet.cutouts = [
  {
    id: "sink",
    partName: bottom.name,
    partW: bottom.w,
    partH: bottom.h,
    shape: "rect",
    x: 220,
    y: 180,
    width: 120,
    height: 80,
    label: "Sink",
  },
  {
    id: "waste",
    partName: bottom.name,
    partW: bottom.w,
    partH: bottom.h,
    shape: "circle",
    x: 100,
    y: 100,
    diameter: 50,
    label: "Waste",
  },
];

const parts = allParts([cabinet], settings);
const partWithCutouts = parts.find((part) => part.name === "Bottom");
assert.equal(partWithCutouts?.cutouts?.length, 2, "cutouts attach to the chosen generated panel");
assert.deepEqual(migrateCabinet(structuredClone(cabinet)).cutouts, cabinet.cutouts, "cabinet migration preserves cutout definitions");
const sameCutoutConfig: Cabinet = { ...structuredClone(cabinet), id: "another-id", name: "Renamed cabinet" };
assert.equal(sameConfig(cabinet, sameCutoutConfig), true, "cutout ids do not prevent identical cabinets from grouping");
sameCutoutConfig.cutouts![0].x += 1;
assert.equal(sameConfig(cabinet, sameCutoutConfig), false, "cabinets with different cutout geometry are not merged");

const cutListId = canonicalPartId(partWithCutouts!);
const manuallyRotated = allParts([cabinet], settings, {}, [], { [cutListId]: true }).find((part) => part.name === "Bottom");
assert.ok(manuallyRotated, "cutout panel remains in the part list after manual rotation");
const rotatedCircle = manuallyRotated.cutouts?.find((cutout) => cutout.id === "waste");
assert.equal(rotatedCircle?.x, 100, "circle center X transforms with a 90 degree part rotation");
assert.equal(rotatedCircle?.y, bottom.w - 100, "circle center Y transforms with a 90 degree part rotation");
const rotatedRect = manuallyRotated.cutouts?.find((cutout) => cutout.id === "sink");
assert.deepEqual(
  rotatedRect && { x: rotatedRect.x, y: rotatedRect.y, width: rotatedRect.width, height: rotatedRect.height },
  { x: 180, y: bottom.w - 340, width: 80, height: 120 },
  "rectangular cutout transforms its full bounds through a 90 degree rotation",
);

const layoutSheet = parts.length
  ? (await import("../src/lib/nesting")).nestParts(parts, settings).flatMap((group) => group.sheets).find((sheet) => sheet.placed.some((placed) => placed.part.name === "Bottom"))
  : undefined;
assert.ok(layoutSheet, "cutout panel participates in nesting");
const dxf = buildDxfForSheet(layoutSheet!, false, { bandMarkers: false });
assert.ok(dxf.includes("0\nCIRCLE\n8\nCUTOUTS\n"), "DXF writes circular openings on the dedicated CUTOUTS layer");
assert.ok(dxf.includes("0\nLINE\n8\nCUTOUTS\n"), "DXF writes rectangular openings on the dedicated CUTOUTS layer");

const dxfPart: Part = {
  ...partWithCutouts!,
  name: "Rotated circle",
  w: 200,
  h: 100,
  grain: false,
  noRotate: false,
  holes: [],
  grooves: [],
  cutouts: [{ id: "rot-circle", shape: "circle", x: 50, y: 30, diameter: 20 }],
};
const rotatedSheetDxf = buildDxfForSheet(
  {
    index: 0,
    key: "cutout-rotation",
    material: "plywood",
    matId: null,
    thickness: 16,
    sheetW: 2440,
    sheetH: 1220,
    placed: [{ part: dxfPart, x: 0, y: 0, w: 100, h: 200, rotated: true }],
    offcuts: [],
    util: 0,
    usedArea: 0,
    strategy: "test",
  },
  false,
);
assert.ok(rotatedSheetDxf.includes("10\n30\n20\n150\n"), "DXF rotates cutout centers with the placed part");

const validReport = collectProductionIssues([cabinet], settings);
assert.ok(!validReport.some((issue) => issue.level === "error" && issue.message.includes("cutout")), "valid panel cutouts pass production preflight");
const invalidCabinet: Cabinet = structuredClone(cabinet);
invalidCabinet.cutouts![0].x = -5;
const invalidReport = collectProductionIssues([invalidCabinet], settings);
assert.ok(invalidReport.some((issue) => issue.level === "error" && issue.message.includes("extends outside")), "out-of-bounds cutouts block production preflight");
const edgeCabinet: Cabinet = structuredClone(cabinet);
edgeCabinet.cutouts![0].x = 0;
const edgeReport = collectProductionIssues([edgeCabinet], settings);
assert.ok(edgeReport.some((issue) => issue.level === "warning" && issue.message.includes("panel edge") && issue.message.includes("router bit")), "cutouts close to an edge warn before export");
const narrowCutoutCabinet: Cabinet = structuredClone(cabinet);
narrowCutoutCabinet.cutouts![0].width = 2;
const narrowCutoutReport = collectProductionIssues([narrowCutoutCabinet], settings);
assert.ok(narrowCutoutReport.some((issue) => issue.level === "error" && issue.message.includes("too small for the active")), "cutouts too narrow for the active tool block production preflight");

const staleCabinet: Cabinet = structuredClone(cabinet);
staleCabinet.cutouts![0].partW += 20;
const staleReport = collectProductionIssues([staleCabinet], settings);
assert.ok(staleReport.some((issue) => issue.level === "error" && issue.message.includes("no longer exists")), "cutouts whose panel dimensions changed block production preflight");

const geometryBase: Part = {
  ...partWithCutouts!,
  w: 600,
  h: 600,
  shape: "rect",
  outline: [],
  holes: [{ x: 100, y: 100, dia: 20, depth: 10, kind: "shelf" }],
  grooves: [{ x1: 300, y1: 300, x2: 400, y2: 310, width: 10, kind: "slot" }],
  cutouts: [
    { id: "rect-a", shape: "rect", x: 80, y: 80, width: 60, height: 60 },
    { id: "circle-a", shape: "circle", x: 120, y: 120, diameter: 30 },
    { id: "groove-crossing", shape: "rect", x: 350, y: 305, width: 40, height: 40 },
  ],
};
const geometryIssues = cutoutGeometryIssues(geometryBase);
assert.ok(geometryIssues.some((message) => message.includes("rect-a") && message.includes("circle-a")), "rectangle-circle cutout overlaps are detected");
assert.ok(geometryIssues.some((message) => message.includes("rect-a") && message.includes("drilling hole")), "cutout-drill collisions are detected");
assert.ok(geometryIssues.some((message) => message.includes("groove-crossing") && message.includes("slot")), "cutout-groove collisions are detected");
const rectOverlapPart: Part = {
  ...geometryBase,
  holes: [],
  grooves: [],
  cutouts: [
    { id: "rect-1", shape: "rect", x: 200, y: 200, width: 40, height: 40 },
    { id: "rect-2", shape: "rect", x: 230, y: 220, width: 40, height: 40 },
  ],
};
assert.ok(cutoutGeometryIssues(rectOverlapPart).some((message) => message.includes("rect-1") && message.includes("rect-2")), "rectangle-rectangle cutout overlaps are detected");
const circleOverlapPart: Part = {
  ...geometryBase,
  holes: [],
  grooves: [],
  cutouts: [
    { id: "circle-1", shape: "circle", x: 250, y: 250, diameter: 40 },
    { id: "circle-2", shape: "circle", x: 275, y: 250, diameter: 20 },
  ],
};
assert.ok(cutoutGeometryIssues(circleOverlapPart).some((message) => message.includes("circle-1") && message.includes("circle-2")), "circle-circle cutout overlaps are detected");
const circleHolePart: Part = {
  ...geometryBase,
  grooves: [],
  cutouts: [{ id: "circle-over-hole", shape: "circle", x: 100, y: 100, diameter: 20 }],
};
assert.ok(cutoutGeometryIssues(circleHolePart).some((message) => message.includes("drilling hole")), "circular cutouts are checked against drill holes");
const collisionPreflightCabinet: Cabinet = structuredClone(cabinet);
const drilledTarget = generateCabinetParts(collisionPreflightCabinet, settings).find((part) => part.holes.length > 0);
assert.ok(drilledTarget?.holes[0], "collision preflight fixture has a drilled panel");
collisionPreflightCabinet.cutouts!.push({
  id: "hole-collision",
  partName: drilledTarget!.name,
  partW: drilledTarget!.w,
  partH: drilledTarget!.h,
  shape: "circle",
  x: drilledTarget!.holes[0].x,
  y: drilledTarget!.holes[0].y,
  diameter: 10,
});
assert.ok(
  collectProductionIssues([collisionPreflightCabinet], settings).some((issue) => issue.level === "error" && issue.message.includes("intersects a") && issue.message.includes("drilling hole")),
  "production preflight blocks a cutout that collides with drilling",
);
const polygonPart: Part = {
  ...geometryBase,
  shape: "poly",
  outline: [[0, 0], [100, 0], [100, 100], [60, 100], [60, 60], [0, 60]],
  holes: [],
  grooves: [],
  cutouts: [{ id: "in-notch", shape: "rect", x: 10, y: 70, width: 10, height: 10 }],
};
assert.ok(cutoutGeometryIssues(polygonPart).some((message) => message.includes("shaped panel outline")), "cutouts outside a concave panel outline are blocked");

const migratedMachineSettings = migrateSettings({ bodyThk: 18 });
assert.equal(migratedMachineSettings.machineProfiles.length, 1, "legacy settings receive a default machine/tool profile");
assert.equal(migratedMachineSettings.activeMachineProfileId, migratedMachineSettings.machineProfiles[0].id, "legacy settings select the migrated default profile");
const invalidMachineSettings: Settings = {
  ...settings,
  machineProfiles: [{ ...settings.machineProfiles[0], feedRate: 0 }],
};
assert.ok(validateSettings(invalidMachineSettings).some((issue) => issue.level === "warning" && issue.message.includes("tool feeds")), "missing machine rates are warned until explicitly configured");
const estimate = estimatePartToolpath(partWithCutouts!, settings.machineProfiles[0]);
assert.ok(estimate.estimatedSeconds > 0 && estimate.cuttingDistanceMm > 0 && estimate.rapidDistanceMm > 0, "toolpath preview provides a nonzero rough time and distance estimate");
const simulatedPart: Part = {
  ...partWithCutouts!,
  w: 200,
  h: 100,
  thickness: 18,
  qty: 1,
  shape: "rect",
  outline: [],
  holes: [{ x: 100, y: 50, dia: 20, depth: 12, kind: "shelf" }],
  grooves: [{ x1: 20, y1: 30, x2: 80, y2: 35, width: 10 }],
  cutouts: [{ id: "sim-rect", shape: "rect", x: 120, y: 20, width: 40, height: 30 }],
};
const simulationPaths = generateToolpaths(simulatedPart, 10);
assert.deepEqual(simulationPaths.find((path) => path.kind === "profile")?.points?.[0], [-5, -5], "outside part profile is offset by one tool radius");
assert.deepEqual(simulationPaths.find((path) => path.kind === "cutout")?.points?.[0], [125, 25], "internal rectangular cutouts offset inward by one tool radius");
assert.equal(simulationPaths.find((path) => path.kind === "hole")?.radius, 5, "hole path centerline compensates for cutter radius");
assert.deepEqual(simulationPaths.find((path) => path.kind === "groove")?.points, [[25, 32.5], [75, 32.5]], "groove centerline compensates for end radius");
const simulationSetup: ToolpathSetup = {
  stockWidth: 220,
  stockHeight: 120,
  stockThickness: 18,
  safeZ: 10,
  origin: "bottom-left",
  clamps: [],
};
const setupIssues = validateToolpathSetup(simulatedPart, { ...settings.machineProfiles[0], toolDiameter: 10 }, simulationSetup, simulationPaths);
assert.ok(!setupIssues.some((issue) => issue.message.includes("No clamp zones")), "vacuum hold-down does not require modeled clamp zones");
const clampedSetup = { ...simulationSetup, clamps: [{ id: "near-hole", x: 95, y: 45, width: 10, height: 10 }] };
assert.ok(validateToolpathSetup(simulatedPart, { ...settings.machineProfiles[0], toolDiameter: 10 }, clampedSetup, simulationPaths).some((issue) => issue.message.includes('hit clamp "near-hole"')), "tool sweep checks configured clamp keep-outs");
const undersizedStockSetup = { ...simulationSetup, stockWidth: 206 };
assert.ok(validateToolpathSetup(simulatedPart, { ...settings.machineProfiles[0], toolDiameter: 10 }, undersizedStockSetup, simulationPaths).some((issue) => issue.message.includes("does not fit inside")), "outside-profile path must fit within stock");
const shallowStockSetup = { ...simulationSetup, stockThickness: 12 };
assert.ok(validateToolpathSetup(simulatedPart, { ...settings.machineProfiles[0], toolDiameter: 10 }, shallowStockSetup, simulationPaths).some((issue) => issue.message.includes("less than the part cutting depth")), "stock thickness must accommodate the cutting depth");
const intersectingPart: Part = {
  ...simulatedPart,
  grooves: [{ x1: 95, y1: 45, x2: 105, y2: 55, width: 10 }],
  holes: [...simulatedPart.holes, { x: 102, y: 50, dia: 12, depth: 8, kind: "shelf" }],
};
assert.ok(
  validateToolpathSetup(intersectingPart, { ...settings.machineProfiles[0], toolDiameter: 4 }, simulationSetup).some((issue) => issue.message.includes("intersects a groove cutter path")),
  "drilling and groove operation collisions are surfaced in the simulation",
);

const validationRecord = {
  id: "shop-cam-check",
  jobName: "Trusted CAM sample",
  partKey: "test",
  geometrySignature: "geometry",
  profileId: settings.activeMachineProfileId,
  appCutDistanceMm: 1000,
  appEstimatedSeconds: 100,
  referenceCutDistanceMm: 950,
  referenceSeconds: 120,
  recordedAt: "2026-11-04T00:00:00.000Z",
};
const json = projectJson([cabinet], { ...settings, toolpathValidationRecords: [validationRecord] });
const loaded = await readProjectFile(new File([json], "cutouts-project.json", { type: "application/json" }));
assert.deepEqual(loaded.cabinets[0]?.cutouts, cabinet.cutouts, "portable project save/open round-trip preserves cutouts");
assert.deepEqual(loaded.settings.machineProfiles, settings.machineProfiles, "portable project round-trip preserves machine profiles");
assert.deepEqual(loaded.settings.toolpathValidationRecords, [validationRecord], "portable project round-trip preserves CAM validation records");

console.log("PASS cutouts: alignment, panel attachment, rotation, DXF, preflight, migration, and project round-trip");
