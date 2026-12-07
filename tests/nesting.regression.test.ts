import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, defaultPlyId, makeCabinet } from "../src/lib/defaults";
import { nestingCsv } from "../src/lib/export";
import { generateCabinetParts, generatePanelParts } from "../src/lib/model";
import { grainAxisOnSheet, layoutIsValid, nestingPartKey, nestingMaterialGroupKey, nestParts, nestSheetEdgeMargins, NEST_ORIGIN_EDGE_CLEARANCE, NEST_OTHER_EDGE_CLEARANCE, placedFeaturePoint, runNesting, type NestRunProgress } from "../src/lib/nesting";
import type { Part, Settings } from "../src/types";

const settings: Settings = {
  ...DEFAULT_SETTINGS,
  sheetW: 2440,
  sheetH: 1220,
  sheetMargin: 4.1,
  partClearance: 4.1,
  maxSheets: 10,
  nestDirection: "X",
};

function part(name: string, w: number, h: number, noRotate = false): Part {
  return {
    cabId: "nest-regression",
    cabName: "Nesting regression",
    name,
    w,
    h,
    qty: 1,
    material: "plywood",
    thickness: 16.5,
    band: {},
    holes: [],
    grooves: [],
    shape: "rect",
    outline: [],
    grain: false,
    noRotate,
    note: "",
  };
}

function withBackgroundTimerThrottle<T>(run: () => Promise<T>): Promise<T> {
  const originalSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = new Proxy(originalSetTimeout, {
    apply(target, thisArg, args) {
      args[1] = Math.max(Number(args[1]) || 0, 100);
      return Reflect.apply(target, thisArg, args);
    },
  });
  return run().finally(() => {
    globalThis.setTimeout = originalSetTimeout;
  });
}

assert.equal(nestingPartKey(part("Shelf", 600, 400)), nestingPartKey(part("Shelf", 600, 400)), "the same cabinet part has a stable locator key");
assert.notEqual(nestingPartKey(part("Shelf", 600, 400)), nestingPartKey({ ...part("Shelf", 600, 400), cabId: "another-cabinet" }), "identical part names in different cabinets remain distinguishable");
const defaultPlywoodCabinet = makeCabinet("base", 600, 720, 560, "Default plywood cabinet");
const defaultPlywoodPart = generateCabinetParts(defaultPlywoodCabinet, settings).find((candidate) => candidate.name === "Side panel L");
assert.ok(defaultPlywoodPart, "default-plywood cabinet part exists");
const defaultPlywoodRawPart = generatePanelParts([{
  id: "raw-default-plywood",
  name: "Added plywood panel",
  w: 400,
  h: 300,
  thk: settings.bodyThk,
  material: "plywood",
  matId: null,
}], settings)[0];
assert.equal(defaultPlywoodRawPart.matId, defaultPlyId(settings), "added panel with default plywood resolves to the same material id as cabinet parts");
const legacyDefaultPlywoodPart = { ...defaultPlywoodRawPart, cabId: "panel:legacy-default", matId: undefined };
assert.equal(
  nestingMaterialGroupKey(legacyDefaultPlywoodPart, settings),
  nestingMaterialGroupKey(defaultPlywoodPart, settings),
  "legacy added panels without a material id resolve to the active default plywood nesting group",
);
const mixedDefaultPlywoodGroup = nestParts([defaultPlywoodPart, defaultPlywoodRawPart], settings);
assert.equal(mixedDefaultPlywoodGroup.length, 1, "same default plywood and thickness from cabinets and added panels share one nesting group");
assert.equal(
  mixedDefaultPlywoodGroup[0].sheets.reduce((count, sheet) => count + sheet.placed.length, 0),
  2,
  "added default-plywood panel is nested alongside a cabinet part",
);
const legacyMixedDefaultPlywoodGroup = nestParts([defaultPlywoodPart, legacyDefaultPlywoodPart], settings);
assert.equal(legacyMixedDefaultPlywoodGroup.length, 1, "legacy added default-plywood panels share the active default material nesting group");
assert.equal(legacyMixedDefaultPlywoodGroup[0].partCount, 2, "legacy default panel is included in the cabinet's default-plywood nest");

const featurePart: Part = {
  ...part("Drawer side", 600, 400),
  holes: [{ x: 25, y: 30, dia: 5, depth: 12, kind: "slide" }],
  grooves: [
    { x1: 20, y1: 35, x2: 580, y2: 35, width: 8, kind: "drawer" },
    { x1: 100, y1: 0, x2: 100, y2: 400, width: 6, kind: "slot" },
  ],
  cutouts: [{ id: "drawer-access", shape: "circle", x: 300, y: 200, diameter: 40 }],
  grain: true,
};
const featureSheet = nestParts([featurePart], settings)[0].sheets[0];
assert.deepEqual(featureSheet.placed[0].part, featurePart, "nesting preserves drawer holes, grooves, and cutouts for CNC output");
const featurePlacement = featureSheet.placed[0];
assert.deepEqual(placedFeaturePoint(featurePlacement, 25, 30), [25, featurePart.h - 30],
  "unrotated feature coordinates map from model bottom-left to the sheet's top-down view");
const rotatedFeaturePlacement = { ...featurePlacement, w: featurePart.h, h: featurePart.w, rotated: true };
assert.deepEqual(placedFeaturePoint(rotatedFeaturePlacement, 25, 30), [30, 25],
  "rotated feature coordinates map consistently into the rotated part's sheet bounds");
assert.deepEqual(placedFeaturePoint(featurePlacement, 20, 35), [20, featurePart.h - 35],
  "linear slot endpoints use the same bottom-left to top-down coordinate transform as holes");
assert.deepEqual(placedFeaturePoint(featurePlacement, 100, 400), [100, 0],
  "full-height linear slots map their upper endpoint to the top edge of the Nesting preview");
assert.ok(featureSheet.offcuts.length > 0, "nesting reports reusable full-size rectangular offcuts");
for (const offcut of featureSheet.offcuts) {
  assert.ok(offcut.w >= settings.minOffcut && offcut.h >= settings.minOffcut, "saved offcuts meet the configured minimum dimensions");
  assert.ok(offcut.x + offcut.w + settings.sheetMargin <= featureSheet.sheetW + 0.01, "offcuts stay within the physical sheet width");
  assert.ok(offcut.y + offcut.h + settings.sheetMargin <= featureSheet.sheetH + 0.01, "offcuts stay within the physical sheet height");
  assert.ok(featureSheet.placed.every((placed) =>
    offcut.x + offcut.w <= placed.x || placed.x + placed.w <= offcut.x ||
    offcut.y + offcut.h <= placed.y || placed.y + placed.h <= offcut.y,
  ), "each reported offcut is a non-overlapping rectangular stock region");
}

// Six cut rectangles read from OptiNest1/NestingMap20.dxf. The reference
// layout used 4.1 mm edge gaps; CNC nesting reserves 25 mm on one origin-side edge.
const referenceBatch = [
  ...Array.from({ length: 4 }, (_, i) => part(`575x847-${i + 1}`, 575, 847)),
  ...Array.from({ length: 2 }, (_, i) => part(`585x616.5-${i + 1}`, 585, 616.5)),
];
const referenceLayout = nestParts(referenceBatch, settings)[0];
assert.ok(referenceLayout, "reference batch produces a material group");
assert.equal(referenceLayout.unplaced, 0, "all reference parts are placed within the configured sheet limit");
assert.equal(referenceLayout.sheets.reduce((count, sheet) => count + sheet.placed.length, 0), referenceBatch.length, "all reference parts appear on the output sheets");
const physicalReferenceSheets = referenceLayout.sheets.map((sheet) => ({
  ...sheet,
  placed: sheet.placed.map((placed) => ({ ...placed, x: placed.x + settings.sheetMargin, y: placed.y + settings.sheetMargin })),
}));
assert.ok(
  layoutIsValid(physicalReferenceSheets, settings.sheetW, settings.sheetH),
  "reference batch stays inside the physical sheet",
);
for (const sheet of physicalReferenceSheets) {
  for (let i = 0; i < sheet.placed.length; i++) {
    const placed = sheet.placed[i];
    assert.ok(placed.x >= NEST_ORIGIN_EDGE_CLEARANCE, "parts preserve the selected X0-side clamp-hole clearance");
    assert.ok(placed.y >= NEST_OTHER_EDGE_CLEARANCE, "the other origin-side edge keeps only the configured margin");
    assert.ok(settings.sheetW - placed.x - placed.w >= NEST_OTHER_EDGE_CLEARANCE, "parts preserve the opposite X edge clearance");
    assert.ok(settings.sheetH - placed.y - placed.h >= NEST_OTHER_EDGE_CLEARANCE, "parts preserve the opposite Y edge clearance");
    for (let j = i + 1; j < sheet.placed.length; j++) {
      const a = placed;
      const b = sheet.placed[j];
      const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0);
      const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h), 0);
      assert.ok(
        gapX + 0.01 >= settings.partClearance || gapY + 0.01 >= settings.partClearance,
        `${a.part.name} and ${b.part.name} retain ${settings.partClearance} mm cutter clearance`,
      );
    }
  }
}

const sheet12Parts = [
  part("Sheet 12 panel 1", 495, 592),
  ...Array.from({ length: 2 }, (_, i) => part(`Sheet 12 shelf ${i + 1}`, 666.5, 290)),
  ...Array.from({ length: 4 }, (_, i) => part(`Sheet 12 side ${i + 1}`, 650, 295)),
  part("Sheet 12 panel 2", 495, 342),
  ...Array.from({ length: 3 }, (_, i) => part(`Sheet 12 drawer back ${i + 1}`, 580, 183)),
  part("Sheet 12 narrow back 1", 183, 480),
  part("Sheet 12 narrow back 2", 580, 68),
];
const sheet12Layout = nestParts(sheet12Parts, settings)[0];
assert.equal(sheet12Layout.unplaced, 0, "all Sheet 12 reference parts fit");
assert.equal(sheet12Layout.sheets.length, 1, "Sheet 12 reference parts remain on one sheet");
assert.equal(sheet12Layout.sheets[0]?.offcuts.length, 1, "the optimizer reports one consolidated rectangular offcut for Sheet 12");
assert.ok(
  (sheet12Layout.sheets[0]?.offcuts[0].w ?? 0) * (sheet12Layout.sheets[0]?.offcuts[0].h ?? 0) >= 300 * 300,
  "the Sheet 12 remnant is a useful rectangle rather than scattered slivers",
);
assert.ok(
  sheet12Layout.sheets[0]?.placed.every((placed) =>
    sheet12Layout.sheets[0]?.offcuts.every((offcut) =>
      offcut.x + offcut.w <= placed.x || placed.x + placed.w <= offcut.x ||
      offcut.y + offcut.h <= placed.y || placed.y + placed.h <= offcut.y,
    ),
  ),
  "the Sheet 12 rectangular offcut does not overlap any placed part",
);

const liveSheet12Parts = [
  part("Sheet 12 shelf", 666.5, 290),
  ...Array.from({ length: 4 }, (_, i) => part(`Sheet 12 side ${i + 1}`, 650, 295)),
  ...Array.from({ length: 3 }, (_, i) => part(`Sheet 12 drawer back ${i + 1}`, 183, 780)),
  part("Sheet 12 short drawer back", 183, 580),
];
const liveSheet12Layout = nestParts(liveSheet12Parts, settings)[0];
assert.equal(liveSheet12Layout.unplaced, 0, "all currently displayed Sheet 12 parts fit");
assert.equal(liveSheet12Layout.sheets.length, 1, "currently displayed Sheet 12 parts remain on one sheet");
const liveSheet12Offcut = liveSheet12Layout.sheets[0]?.offcuts[0];
assert.ok(liveSheet12Offcut, "the current Sheet 12 layout reports a rectangular remnant");
assert.ok(liveSheet12Offcut.w * liveSheet12Offcut.h >= 1_200_000, "remnant-aware multistart search finds a large Sheet 12 offcut");
assert.ok(
  liveSheet12Layout.sheets[0]?.placed.every((placed) =>
    liveSheet12Offcut.x + liveSheet12Offcut.w <= placed.x || placed.x + placed.w <= liveSheet12Offcut.x ||
    liveSheet12Offcut.y + liveSheet12Offcut.h <= placed.y || placed.y + placed.h <= liveSheet12Offcut.y,
  ),
  "the larger Sheet 12 offcut does not overlap any part",
);

const whiteBoardParts = [
  ["Side panel L", 1520, 300, 1, false],
  ["Side panel R", 1520, 300, 1, false],
  ["Top", 867, 300, 1, true],
  ["Bottom", 867, 300, 1, true],
  ["Shelf R1", 866.5, 295, 6, true],
  ["Side panel L", 1520, 520, 1, false],
  ["Side panel R", 1520, 520, 1, false],
  ["Top", 767, 520, 1, true],
  ["Bottom", 767, 520, 1, true],
  ["Shelf R1", 766.5, 515, 4, true],
  ["Side panel L", 930, 380, 2, false],
  ["Side panel R", 930, 380, 2, false],
  ["Top", 607, 380, 2, true],
  ["Bottom", 607, 380, 2, true],
  ["Shelf R1", 606.5, 375, 8, true],
  ["Side panel L", 2100, 520, 1, false],
  ["Side panel R", 2100, 520, 1, false],
  ["Top", 767, 520, 1, true],
  ["Bottom", 767, 520, 1, true],
  ["Kitchen drawer bottom R1 #1", 495, 692, 1, false],
  ["Kitchen drawer back R1 #1", 183, 680, 1, true],
  ["Kitchen drawer bottom R1 #2", 495, 692, 1, false],
  ["Kitchen drawer back R1 #2", 183, 680, 1, true],
  ["Kitchen drawer bottom R1 #3", 495, 692, 1, false],
  ["Kitchen drawer back R1 #3", 183, 680, 1, true],
  ["Kitchen drawer bottom R1 #4", 495, 692, 1, false],
  ["Kitchen drawer back R1 #4", 183, 680, 1, true],
  ["Kitchen drawer bottom R1 #5", 495, 692, 1, false],
  ["Kitchen drawer back R1 #5", 183, 680, 1, true],
  ["Row section", 767, 520, 1, true],
  ["Shelf R2", 766.5, 515, 2, true],
].map(([name, w, h, qty, noRotate]) => ({
  ...part(String(name), Number(w), Number(h), Boolean(noRotate)),
  qty: Number(qty),
  matId: settings.defaultPlyId,
}));
const whiteBoardLayout = nestParts(whiteBoardParts, settings)[0];
const whiteCabinetParts = generateCabinetParts(makeCabinet("base", 600, 720, 560, "White solid board"), settings)
  .filter((generatedPart) => generatedPart.material === "plywood");
assert.ok(whiteCabinetParts.length > 0 && whiteCabinetParts.every((generatedPart) => !generatedPart.grain),
  "white solid Polyboard parts do not inherit a false wood-grain lock");
assert.ok(whiteBoardLayout, "white solid Polyboard parts produce a layout");
assert.equal(whiteBoardLayout.partCount, 51, "white Polyboard regression fixture contains all 51 project parts");
assert.equal(whiteBoardLayout.unplaced, 0, "white Polyboard parts all fit");
assert.equal(whiteBoardLayout.sheets.length, 7, "multi-start packing fits the real 51-part Polyboard job on seven configured sheets");
assert.ok(whiteBoardLayout.sheets.some((sheet) => sheet.placed.some((placed) => placed.rotated)),
  "white solid Polyboard uses grain-free rotations to close sheet gaps");
for (const sheet of whiteBoardLayout.sheets) {
  for (let i = 0; i < sheet.placed.length; i++) {
    const placed = sheet.placed[i];
    assert.ok(placed.x >= NEST_ORIGIN_EDGE_CLEARANCE - settings.sheetMargin - 0.01, "solid-board rotation retains the clamp edge reserve");
    assert.ok(placed.x + placed.w <= sheet.sheetW - NEST_OTHER_EDGE_CLEARANCE + 0.01, "solid-board rotation stays within the far sheet edge");
    assert.ok(placed.y >= -0.01 && placed.y + placed.h <= sheet.sheetH - NEST_OTHER_EDGE_CLEARANCE + 0.01, "solid-board rotation stays within sheet height");
    for (let j = i + 1; j < sheet.placed.length; j++) {
      const other = sheet.placed[j];
      const gapX = Math.max(other.x - (placed.x + placed.w), placed.x - (other.x + other.w), 0);
      const gapY = Math.max(other.y - (placed.y + placed.h), placed.y - (other.y + other.h), 0);
      assert.ok(gapX + 0.01 >= settings.partClearance || gapY + 0.01 >= settings.partClearance,
        "seven-sheet white Polyboard layout preserves cutter clearance");
    }
  }
}

for (const origin of ["bottom-left", "bottom-right", "top-left", "top-right"] as const) {
  for (const nestDirection of ["X", "Y"] as const) {
    const originSettings = {
      ...settings,
      nestDirection,
      cncSimulation: { ...settings.cncSimulation, origin },
    };
    const sheet = nestParts([part(`${origin}-${nestDirection}`, 100, 100)], originSettings)[0].sheets[0];
    const placed = sheet.placed[0];
    const expectedMargins = nestSheetEdgeMargins(settings.sheetMargin, settings.partClearance, origin, nestDirection);
    const left = placed.x + settings.sheetMargin;
    const bottom = placed.y + settings.sheetMargin;
    assert.ok(left >= expectedMargins.left, `${origin} ${nestDirection}: selected clamp edge keeps its required X clearance`);
    assert.ok(bottom >= expectedMargins.bottom, `${origin} ${nestDirection}: selected clamp edge keeps its required Y clearance`);
    assert.ok(Math.abs(left - expectedMargins.left) < 0.01,
      `${origin} ${nestDirection}: parts start at the origin-side X clearance rather than being centered`);
    assert.ok(Math.abs(bottom - expectedMargins.bottom) < 0.01,
      `${origin} ${nestDirection}: parts start at the origin-side Y clearance rather than being centered`);
  }
}

const lockedParts = [{ ...part("locked-orientation", 700, 1300, true), grain: true }];
const locked = nestParts(lockedParts, { ...settings, maxSheets: 1 })[0];
assert.equal(locked.unplaced, 1, "a noRotate part is not turned to fit the sheet");
const grainPlySettings: Settings = {
  ...settings,
  plyMaterials: [...settings.plyMaterials, { id: "nest-grain-ply", name: "Grain plywood", color: "#b78a58", opacity: 1 }],
};
const lockedGrainSpan = nestParts([{
  ...part("grain-span", 700, 1300, true),
  matId: "nest-grain-ply",
}], { ...grainPlySettings, maxSheets: 1 })[0];
assert.equal(lockedGrainSpan.unplaced, 1, "grain-bearing span parts remain orientation-locked");
const lockedY = nestParts(lockedParts, { ...settings, maxSheets: 1, nestDirection: "Y" })[0];
assert.deepEqual(
  [lockedY.unplacedParts[0]?.w, lockedY.unplacedParts[0]?.h],
  [700, 1300],
  "unplaced part dimensions are restored to the original orientation for Y-direction nesting",
);

const rotatable = nestParts([part("rotatable", 700, 1300)], { ...settings, maxSheets: 1 })[0];
assert.equal(rotatable.unplaced, 0, "an unlocked part can rotate to fit the sheet");
assert.equal(rotatable.sheets[0].placed[0].rotated, true, "rotatable placement records its rotation");

const nearSheetLength = { ...part("near-sheet-length", 100, 2430), qty: 2 };
const nearSheetLengthGroup = nestParts([nearSheetLength], { ...settings, maxSheets: 1 })[0];
assert.equal(nearSheetLengthGroup.unplaced, 0, "long panels fit by reserving clamp clearance on the short sheet axis");
assert.equal(nearSheetLengthGroup.clampAxis, "Y", "the nesting group reports its effective clamp-clearance axis");
assert.equal(nearSheetLengthGroup.sheets[0]?.placed.length, 2, "both long panels fit on one sheet with configured part clearance");
assert.ok(
  nearSheetLengthGroup.sheets[0]?.placed.every((placed) => placed.rotated && placed.w === 2430 && placed.h === 100),
  "transpose fallback restores physical panel orientation for CNC and DXF geometry",
);
assert.ok(
  layoutIsValid(
    nearSheetLengthGroup.sheets.map((sheet) => ({
      ...sheet,
      placed: sheet.placed.map((placed) => ({
        ...placed,
        x: placed.x + settings.sheetMargin,
        y: placed.y + settings.sheetMargin,
      })),
    })),
    settings.sheetW,
    settings.sheetH,
  ),
  "long panels stay inside physical sheet edges after transposed nesting",
);

assert.equal(grainAxisOnSheet({ grain: true }, false), "X", "unrotated grain follows the part length along sheet X");
assert.equal(grainAxisOnSheet({ grain: true }, true), "Y", "rotated grain follows the part length along sheet Y");
assert.equal(grainAxisOnSheet({ grain: false }, false), "none", "parts without locked grain have no grain axis");
assert.ok(nestingCsv([], settings).includes('"Grain axis on sheet"'), "nesting CSV includes a grain-axis column");

void runNesting(lockedParts, { ...settings, maxSheets: 1 }, () => {}, () => false)
  .then((groups) => {
    assert.equal(groups[0]?.unplaced, 1, "the live async optimizer respects noRotate parts too");
    return runNesting(lockedParts, { ...settings, maxSheets: 1, nestDirection: "Y" }, () => {}, () => false);
  })
  .then((groups) => {
    assert.deepEqual(
      [groups[0]?.unplacedParts[0]?.w, groups[0]?.unplacedParts[0]?.h],
      [700, 1300],
      "live Y-direction nesting restores unplaced part dimensions",
    );
    return runNesting([nearSheetLength], { ...settings, maxSheets: 1 }, () => {}, () => false);
  })
  .then((groups) => {
    assert.equal(groups[0]?.unplaced, 0, "live nesting places panels that fit after transposing the clamp-clearance axis");
    assert.equal(groups[0]?.clampAxis, "Y", "live nesting reports the effective clamp axis for CNC simulation");
    assert.ok(groups[0]?.sheets[0]?.placed.every((placed) => placed.rotated && placed.w === 2430 && placed.h === 100),
      "live nesting preserves physical part rotation when mapping transposed placements back");
    return runNesting([part("async-origin-margin", 100, 100)], settings, () => {}, () => false);
  })
  .then((groups) => {
    const asyncSheet = groups[0]?.sheets[0];
    const asyncPlaced = asyncSheet?.placed[0];
    assert.ok(asyncPlaced && asyncSheet, "the live async optimizer returns a placement");
    const asyncEdges = nestSheetEdgeMargins(settings.sheetMargin, settings.partClearance, settings.cncSimulation.origin, "X");
    assert.ok(Math.abs(asyncPlaced.x + settings.sheetMargin - asyncEdges.left) < 0.01,
      "async nesting starts parts at the origin-side X clearance without centering");
    assert.ok(Math.abs(asyncPlaced.y + settings.sheetMargin - asyncEdges.bottom) < 0.01,
      "async nesting starts parts at the origin-side Y clearance without centering");
    const progress: NestRunProgress[] = [];
    return runNesting([part("async-progress", 100, 100)], { ...settings, timeBudget: 5 }, (value) => progress.push(value), () => false)
      .then((progressGroups) => {
        assert.ok(progressGroups[0]?.sheets.length, "live nesting completes and returns sheet layouts");
        assert.ok(progress.some((value) => typeof value.strategyTotal === "number" && typeof value.strategyDone === "number"), "live optimizer reports heuristic progress instead of remaining at Starting");
        assert.equal(progress.at(-1)?.phase, "Done", "live nesting reports completion");
        return runNesting(liveSheet12Parts, { ...settings, timeBudget: 8 }, () => {}, () => false).then((groups) => {
          assert.equal(groups[0]?.sheets.length, 1, "live Sheet 12 nesting preserves the one-sheet layout");
          assert.equal(groups[0]?.sheets[0]?.offcuts.length, 1, "live nesting reports one consolidated Sheet 12 offcut");
          assert.ok(
            (groups[0]?.sheets[0]?.offcuts[0].w ?? 0) * (groups[0]?.sheets[0]?.offcuts[0].h ?? 0) >= 1_200_000,
            "live Sheet 12 nesting yields the larger rectangular remnant",
          );
          const backgroundStarted = Date.now();
          return withBackgroundTimerThrottle(() =>
            runNesting(whiteBoardParts, { ...settings, maxSheets: 50, timeBudget: 20 }, () => {}, () => false),
          ).then((groups) => {
            assert.equal(groups[0]?.sheets.length, 7, "the seven-sheet Polyboard layout is found in a background-throttled tab");
            assert.equal(groups[0]?.unplaced, 0, "background-throttled nesting places every Polyboard part");
            assert.ok(Date.now() - backgroundStarted < 5000, "background timer clamping does not waste the nesting time budget on per-strategy yields");
          });
        });
      })
      .then(() => {
        console.log("PASS nesting: seven-sheet solid-board packing, long-panel edge clearance, background-throttled search, origin clearances, cutter clearance, rotation locks, grain-axis mapping, and live strategy progress");
      });
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
