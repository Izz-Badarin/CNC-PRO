import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, DEFAULT_SLIDE_HOLE_PATTERNS, DOMICILE_PROFILE_ID, makeCabinet, duplicateCabinet, migrateSettings, profileSignature, slideDepthForCabinet, updateSlideHolePattern, validateSettings, validateDrawerProfile } from "../src/lib/defaults";
import { assignDrawerProfile } from "../src/lib/drawerHardware";
import { carcassDepth, drawerBoxDims, drawerSettingsFor, effectiveDrawerHoleY, generateCabinetParts, drillOps, resolveSlidePatternX } from "../src/lib/model";
import type { DrawerSpec, Settings } from "../src/types";

const settings: Settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
assert.equal(validateSettings(settings).filter((issue) => issue.level === "error").length, 0, "default settings pass validation");
assert.deepEqual(
  Object.fromEntries([25, 30, 35, 40, 45, 50].map((cm) => [String(cm), DEFAULT_SLIDE_HOLE_PATTERNS[String(cm)]])),
  {
    "25": [39, 71, 167, 231],
    "30": [39, 71, 167, 231],
    "35": [39, 71, 167, 231],
    "40": [39, 71, 167, 263],
    "45": [39, 71, 167, 263],
    "50": [39, 71, 263, 341],
  },
  "default slide-hole patterns match the drawer reference",
);
const invalidSettings = { ...settings, shelfGapMin: 400, slideHolePatterns: { ...settings.slideHolePatterns, "30": [39, 39, 400] } };
assert.ok(validateSettings(invalidSettings).some((issue) => issue.message.includes("Minimum shelf gap")), "invalid shelf range is detected");
assert.ok(validateSettings(invalidSettings).some((issue) => issue.message.includes("duplicate positions")), "duplicate slide holes are detected");
assert.ok(validateSettings(invalidSettings).some((issue) => issue.message.includes("less than the slide length")), "out-of-length slide holes are detected");
const legacySettings = migrateSettings({ backThk: 8, bodyThk: 19 });
assert.equal(legacySettings.drawerBottomThk, 8, "legacy drawer bottoms continue following back thickness");
assert.equal(legacySettings.kitchenDrawerBoxThk, 19, "legacy kitchen drawer boxes continue following body thickness");
const previousPatterns = {
  "25": [39, 71, 125, 217],
  "30": [39, 71, 150, 267],
  "35": [39, 71, 175, 317],
  "40": [39, 71, 200, 367],
  "45": [39, 71, 225, 417],
  "50": [39, 71, 250, 467],
};
const migratedPreviousDefaults = migrateSettings({
  ...DEFAULT_SETTINGS,
  slideHolePatterns: previousPatterns,
  drawerProfiles: [{
    ...settings.drawerProfiles[0],
    holePatterns: previousPatterns,
    parametersByLength: Object.fromEntries(Object.entries(previousPatterns).map(([key, holePatternX]) => [key, { holePatternX }])),
  }],
});
assert.deepEqual(migratedPreviousDefaults.slideHolePatterns["25"], [39, 71, 167, 231], "previous built-in settings migrate to the new drawer defaults");
assert.deepEqual(migratedPreviousDefaults.drawerProfiles[0].parametersByLength?.["50"]?.holePatternX, [39, 71, 263, 341], "previous built-in profile drills migrate to the new drawer defaults");
const distinctSavedPatterns = {
  ...DEFAULT_SETTINGS.slideHolePatterns,
  "30": [30, 60, 120, 270],
  "50": [50, 90, 300, 440],
};
const migratedDistinctPatterns = migrateSettings({
  ...DEFAULT_SETTINGS,
  slideHolePatterns: distinctSavedPatterns,
  slideHolePattern: [39, 71, 150, 267],
} as any);
assert.deepEqual(migratedDistinctPatterns.slideHolePatterns["30"], distinctSavedPatterns["30"], "stale legacy hole pattern cannot overwrite saved 30cm values");
assert.deepEqual(migratedDistinctPatterns.slideHolePatterns["50"], distinctSavedPatterns["50"], "stale legacy hole pattern cannot overwrite saved 50cm values");
assert.deepEqual(resolveSlidePatternX({ slideDepthCm: 50, profileId: DOMICILE_PROFILE_ID }, false, migratedDistinctPatterns), distinctSavedPatterns["50"], "migration reconnects untouched DOMICILE patterns to saved Settings values");
const repeatedPattern = [41, 79, 159, 223];
const repeatedPatterns = Object.fromEntries([25, 30, 35, 40, 45, 50].map((cm) => [String(cm), repeatedPattern]));
const preservedRepeatedSettings = migrateSettings({
  ...DEFAULT_SETTINGS,
  slideHolePatterns: repeatedPatterns,
});
assert.deepEqual(preservedRepeatedSettings.slideHolePatterns["25"], repeatedPattern, "custom settings shared across lengths survive migration");
assert.deepEqual(preservedRepeatedSettings.slideHolePatterns["50"], repeatedPattern, "migration preserves repeated custom patterns at every length");
const legacySinglePattern = migrateSettings({ slideHolePattern: repeatedPattern } as any);
assert.deepEqual(legacySinglePattern.slideHolePatterns["35"], repeatedPattern, "legacy single-pattern projects retain their saved drill positions");
const legacySharedPattern = [39, 71, 167, 231];
const legacySharedPatterns = Object.fromEntries([25, 30, 35, 40, 45, 50].map((cm) => [String(cm), legacySharedPattern]));
const repeatedProfile = {
  ...settings.drawerProfiles[0],
  holePatterns: legacySharedPatterns,
  parametersByLength: Object.fromEntries([25, 30, 35, 40, 45, 50].map((cm) => [String(cm), { holePatternX: legacySharedPattern }])),
};
const migratedLegacySharedPattern = migrateSettings({
  ...DEFAULT_SETTINGS,
  slideHolePatterns: legacySharedPatterns,
  drawerProfiles: [repeatedProfile],
});
assert.deepEqual(migratedLegacySharedPattern.slideHolePatterns["40"], DEFAULT_SLIDE_HOLE_PATTERNS["40"], "old shared built-in pattern migrates to the 400mm drilling pattern");
assert.deepEqual(migratedLegacySharedPattern.drawerProfiles[0].parametersByLength?.["50"]?.holePatternX, DEFAULT_SLIDE_HOLE_PATTERNS["50"], "profile editor migrates the old shared pattern for 500mm slides");
assert.deepEqual(resolveSlidePatternX({ slideDepthCm: 45, profileId: DOMICILE_PROFILE_ID }, false, migratedLegacySharedPattern), DEFAULT_SLIDE_HOLE_PATTERNS["45"], "built-in profile resolves its length-specific drilling pattern after migration");
for (const cm of [25, 30, 35, 40, 45, 50]) {
  const migrationCabinet = makeCabinet("base", 600, 720, 560, `Migrated ${cm}cm slide`);
  migrationCabinet.rows[0].columns[0].drawers = [{
    id: `migrated-${cm}`,
    frontHeight: 200,
    hidden: false,
    slideDepthCm: cm,
    profileId: DOMICILE_PROFILE_ID,
  }];
  migrationCabinet.rows[0].columns[0].door = null;
  const expectedPattern = DEFAULT_SLIDE_HOLE_PATTERNS[String(cm)];
  assert.deepEqual(
    resolveSlidePatternX(migrationCabinet.rows[0].columns[0].drawers[0], false, migratedLegacySharedPattern),
    expectedPattern,
    `${cm * 10}mm slide resolves the migrated profile's drilling positions`,
  );
  assert.equal(
    drillOps([migrationCabinet], migratedLegacySharedPattern).filter((op) => op.type === "slide").length,
    expectedPattern.length * 2,
    `${cm * 10}mm slide generates holes on both cabinet sides`,
  );
}
const repairedRepeatedProfile = migrateSettings({
  ...DEFAULT_SETTINGS,
  slideHolePatterns: distinctSavedPatterns,
  drawerProfiles: [{
    ...settings.drawerProfiles[0],
    holePatterns: repeatedPatterns,
    parametersByLength: Object.fromEntries([25, 30, 35, 40, 45, 50].map((cm) => [String(cm), { holePatternX: repeatedPattern }])),
  }],
});
assert.deepEqual(repairedRepeatedProfile.drawerProfiles[0].parametersByLength?.["30"]?.holePatternX, distinctSavedPatterns["30"], "repeated DOMICILE profile values are replaced with the saved per-length values");
assert.deepEqual(resolveSlidePatternX({ slideDepthCm: 50, profileId: DOMICILE_PROFILE_ID }, false, repairedRepeatedProfile), distinctSavedPatterns["50"], "repaired profile uses each slide length's own pattern");
const synchronizedPattern = updateSlideHolePattern(settings, "50", [50, 90, 300, 440]);
assert.deepEqual(synchronizedPattern.slideHolePatterns["50"], [50, 90, 300, 440], "Settings retains the edited per-length pattern");
assert.deepEqual(resolveSlidePatternX({ slideDepthCm: 50, profileId: DOMICILE_PROFILE_ID }, false, synchronizedPattern), [50, 90, 300, 440], "assigned DOMICILE drawer uses the Settings table pattern");
assert.deepEqual(synchronizedPattern.slideHolePatterns["30"], settings.slideHolePatterns["30"], "editing one slide length leaves the others unchanged");
const globalDeductions = { ...DEFAULT_SETTINGS, drawerBoxBackDeduct: 51, drawerBoxDepthFix: 10 };
const globalSettingsDrawer = { id: "settings-drawer", frontHeight: 200, hidden: false, slideDepthCm: 50, profileId: DOMICILE_PROFILE_ID };
assert.equal(drawerSettingsFor(globalSettingsDrawer, globalDeductions).drawerBoxBackDeduct, 51, "assigned baseline profile inherits changed global back deduction");
assert.equal(drawerSettingsFor(globalSettingsDrawer, globalDeductions).drawerBoxDepthFix, 10, "assigned baseline profile inherits changed global depth offset");
const shelfSettings = { ...settings, shelfGapMin: 100, shelfGapMax: 200, shelfGapTarget: 150 };
const defaultWall = makeCabinet("wall", 600, 720, 350, "Wall default");
const customWall = makeCabinet("wall", 600, 720, 350, "Wall custom", shelfSettings);
assert.notEqual(defaultWall.rows[0].columns[0].shelves, customWall.rows[0].columns[0].shelves, "active settings change default cabinet row layout");
const profile = settings.drawerProfiles[0];
profile.boxBackDeduct = 60;
profile.boxDepthFix = 9;
profile.boxBackDeductByLength = { "40": 62, "50": 65 };
profile.boxDepthFixByLength = { "40": 7, "50": 10 };
profile.holePatterns["35"] = [40, 100, 300];
profile.parametersByLength = {
  "40": { drawerThk: 18, drawerBottomThk: 4, grooveWidth: 6.2, grooveFromBottom: 16, drawerHoleYStart: 74, slideHoleDiameter: 5.2, drawerBoxFrontDeduct: 36 },
  "50": { drawerThk: 15, grooveWidth: 5.5, drawerHoleYStart: 82, slideHoleDiameter: 5.5, holePatternX: [50, 160, 260, 440] },
};
const invalidProfile = { ...profile, parametersByLength: { ...profile.parametersByLength, "40": { holePatternX: [50, 50, 405] } } };
assert.ok(validateDrawerProfile(invalidProfile).some((issue) => issue.message.includes("duplicate positions")), "duplicate profile holes are detected");
assert.ok(validateDrawerProfile(invalidProfile).some((issue) => issue.message.includes("below 400mm")), "profile holes outside the selected slide are detected");
const drawer: DrawerSpec = { id: "test", frontHeight: 220, hidden: false, slideDepthCm: 35,
  ...assignDrawerProfile(profile.id, settings) };
const cab = makeCabinet("base", 600, 720, 560, "Hardware regression");
cab.rows[0].columns[0].drawers = [drawer];
cab.rows[0].columns[0].door = null;
const backWidth = (s: Settings) => {
  const part = generateCabinetParts(cab, s).find((p) => p.name.includes("box back"));
  assert.ok(part, "drawer back exists");
  return part.w;
};
assert.equal(backWidth(settings), 600 - settings.drawerBoxFrontDeduct - 60,
  "generated back uses hardware width deduction");
assert.equal(slideDepthForCabinet(501, true), 50, "kitchen carcass deeper than 500mm uses a 500mm slide");
assert.equal(slideDepthForCabinet(500, true), 45, "500mm kitchen carcass uses a 450mm slide");
assert.equal(slideDepthForCabinet(460, true), 45, "460mm kitchen carcass uses a 450mm slide");
const overallDepth500Kitchen = makeCabinet("base", 600, 720, 500, "500mm Kitchen");
overallDepth500Kitchen.isKitchen = true;
assert.equal(
  slideDepthForCabinet(carcassDepth(overallDepth500Kitchen, settings), true),
  45,
  "500mm overall-depth kitchen case automatically selects a 450mm slide",
);
assert.equal(drawerBoxDims(600, drawer, settings).boxD, 341);
assert.deepEqual(resolveSlidePatternX(drawer, false, settings), [40, 100, 300]);
const drawer40 = { ...drawer, slideDepthCm: 40, ...assignDrawerProfile(profile.id, settings) };
const drawer50 = { ...drawer, slideDepthCm: 50, ...assignDrawerProfile(profile.id, settings) };
const kitchenDrawer45 = { ...drawer, slideDepthCm: 45 };
const kitchenDrawer50 = { ...drawer, slideDepthCm: 50 };
assert.deepEqual(
  resolveSlidePatternX(kitchenDrawer45, true, settings),
  resolveSlidePatternX(kitchenDrawer50, true, settings),
  "kitchen 450mm and 500mm slides share one hole pattern",
);
assert.deepEqual(
  resolveSlidePatternX({ ...kitchenDrawer45, profileId: profile.id }, true, settings),
  resolveSlidePatternX({ ...kitchenDrawer50, profileId: profile.id }, true, settings),
  "profile-backed kitchen 450mm and 500mm slides share the 500mm pattern",
);
const kitchenSlideCoordinates = (slideDepthCm: number) => {
  const kitchenCabinet = makeCabinet("base", 600, 720, 560, `Kitchen slide ${slideDepthCm}`);
  kitchenCabinet.isKitchen = true;
  kitchenCabinet.rows[0].columns[0].door = null;
  kitchenCabinet.rows[0].columns[0].drawers = [{ ...kitchenDrawer45, id: `kitchen-slide-${slideDepthCm}`, slideDepthCm }];
  return drillOps([kitchenCabinet], settings)
    .filter((operation) => operation.type === "slide")
    .map(({ part, x, y, dia }) => [part, x, y, dia])
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
};
assert.deepEqual(
  kitchenSlideCoordinates(45),
  kitchenSlideCoordinates(50),
  "generated kitchen slide holes are identical for the 450mm and 500mm slides",
);
assert.deepEqual(
  drawerSettingsFor({ ...kitchenDrawer45, profileId: profile.id }, settings, true),
  drawerSettingsFor({ ...kitchenDrawer50, profileId: profile.id }, settings, true),
  "profile-backed kitchen 450mm and 500mm drawers share their hardware parameters",
);
const kitchenBottomDepth = (slideDepthCm: number) => {
  const kitchenCabinet = makeCabinet("base", 600, 720, 560, `Kitchen ${slideDepthCm}`);
  kitchenCabinet.isKitchen = true;
  kitchenCabinet.rows[0].columns[0].door = null;
  kitchenCabinet.rows[0].columns[0].drawers = [{ ...kitchenDrawer45, id: `kitchen-${slideDepthCm}`, slideDepthCm }];
  const bottom = generateCabinetParts(kitchenCabinet, settings).find((part) => part.name.includes("Kitchen drawer bottom"));
  assert.ok(bottom, `${slideDepthCm}mm kitchen drawer bottom is generated`);
  return bottom.h;
};
assert.equal(kitchenBottomDepth(50), 495, "500mm kitchen slide produces a 495mm bottom");
assert.equal(kitchenBottomDepth(45), 445, "450mm kitchen slide produces a 445mm bottom");
assert.equal(drawerBoxDims(600, drawer40, settings).backDeduct, 62, "40cm profile back deduction is length-specific");
assert.equal(drawerBoxDims(600, drawer40, settings).boxD, 393, "40cm profile depth offset is length-specific");
assert.equal(drawerBoxDims(600, drawer50, settings).backDeduct, 65, "50cm profile back deduction is length-specific");
assert.equal(drawerBoxDims(600, drawer50, settings).boxD, 490, "50cm profile depth offset is length-specific");
const editedDeductions = { ...settings, drawerProfiles: settings.drawerProfiles.map((item) =>
  item.id === profile.id
    ? { ...item, parametersByLength: { ...item.parametersByLength, "50": { ...item.parametersByLength?.["50"], drawerBoxBackDeduct: 51, drawerBoxDepthFix: 10 } } }
    : item,
) };
const editedProfileDrawer = { ...drawer50, boxBackDeductOverride: undefined, boxDepthFixOverride: undefined };
assert.equal(drawerSettingsFor(editedProfileDrawer, editedDeductions).drawerBoxBackDeduct, 51, "Edit Cabinet inherits the active profile's per-length back deduction");
assert.equal(drawerSettingsFor(editedProfileDrawer, editedDeductions).drawerBoxDepthFix, 10, "Edit Cabinet inherits the active profile's per-length depth offset");
assert.equal(drawerBoxDims(600, editedProfileDrawer, editedDeductions).backDeduct, 51, "generated drawer width uses the edited per-length back deduction");
assert.equal(drawerBoxDims(600, editedProfileDrawer, editedDeductions).boxD, 490, "generated drawer depth uses the edited per-length depth offset");
assert.equal(effectiveDrawerHoleY(drawer40, [drawer40], false, 0, settings), 74, "40cm slide has its own slide-hole Y start");
assert.equal(effectiveDrawerHoleY(drawer50, [drawer50], false, 0, settings), 82, "50cm slide has its own slide-hole Y start");
const kitchenStack = [
  { ...drawer, id: "kitchen-lower", frontHeight: 220 },
  { ...drawer, id: "kitchen-upper", frontHeight: 180 },
];
assert.equal(effectiveDrawerHoleY(kitchenStack[1], kitchenStack, true, 1, settings), 275, "kitchen final drawer uses the special last-drawer offset by default");
const noKitchenLast = kitchenStack.map((item) => ({ ...item, isLastDrawer: false }));
assert.equal(effectiveDrawerHoleY(noKitchenLast[1], noKitchenLast, true, 1, settings), 295, "unchecked last drawer uses the regular second-drawer sequence");
const explicitKitchenLast = kitchenStack.map((item, index) => ({ ...item, isLastDrawer: index === 0 }));
assert.equal(effectiveDrawerHoleY(explicitKitchenLast[0], explicitKitchenLast, true, 0, settings), 55, "explicit last-drawer selection moves the special offset to the selected drawer");
assert.equal(effectiveDrawerHoleY(explicitKitchenLast[1], explicitKitchenLast, true, 1, settings), 295, "other drawers keep their normal sequence when a last drawer is selected");
assert.deepEqual(resolveSlidePatternX(drawer50, false, settings), [50, 160, 260, 440], "profile per-length custom pattern wins");
const cab40 = makeCabinet("base", 600, 720, 560, "Length 40 regression");
cab40.rows[0].columns[0].drawers = [drawer40];
cab40.rows[0].columns[0].door = null;
const side40 = generateCabinetParts(cab40, settings).find((part) => part.name.includes("Drawer side"));
assert.ok(side40, "40cm drawer side exists");
assert.equal(side40.thickness, 18, "40cm profile thickness reaches the cut list");
assert.equal(side40.grooves[0].width, 6.2, "40cm profile groove reaches the cut list");
assert.equal(generateCabinetParts(cab40, settings).find((part) => part.name.includes("Drawer bottom"))?.thickness, 4, "40cm profile bottom thickness reaches the cut list");
assert.ok(drillOps([cab40], settings).filter((op) => op.type === "slide").every((op) => op.dia === 5.2), "40cm slide-hole diameter reaches drilling output");
const reloadedSettings = migrateSettings(JSON.parse(JSON.stringify(settings)));
assert.deepEqual(reloadedSettings.drawerProfiles[0].boxDepthFixByLength, { "40": 7, "50": 10 }, "length-specific box dimensions survive migration/reload");
assert.equal(reloadedSettings.drawerProfiles[0].parametersByLength?.["40"]?.drawerThk, 18, "full per-length parameters survive migration/reload");
const customizedDrawer = { ...drawer, boxBackDeductOverride: 72, boxDepthFixOverride: 14, holePatternX: [55, 155, 255], isLastDrawer: true };
assert.equal(drawerBoxDims(600, customizedDrawer, settings).backDeduct, 72, "per-drawer width deduction wins");
assert.equal(drawerBoxDims(600, customizedDrawer, settings).boxD, 336, "per-drawer depth offset wins");
assert.deepEqual(resolveSlidePatternX(customizedDrawer, false, settings), [55, 155, 255]);
profile.holePatterns["35"] = [50, 120, 240];
profile.parametersByLength["35"] = { holePatternX: [50, 120, 240] };
profile.boxBackDeduct = 80;
profile.boxDepthFix = 20;
profile.boxDepthFixByLength["50"] = 12;
assert.notEqual(profileSignature(profile), drawer.pinnedProfileSig, "per-length profile edits are detected");
assert.deepEqual(resolveSlidePatternX(drawer, false, settings), [50, 120, 240], "assigned drawers use the edited live profile pattern");
assert.equal(drawerBoxDims(600, drawer, settings).boxD, 330, "assigned drawers use the edited live depth offset");
const liveSlideYs = drillOps([cab], settings).filter((op) => op.type === "slide").map((op) => op.y);
assert.ok([50, 120, 240].every((position) => liveSlideYs.includes(position)), `edited profile hole positions reach generated drilling (${liveSlideYs.join(", ")})`);
const refreshedDrawer = { ...drawer, slideDepthCm: 50, ...assignDrawerProfile(profile.id, settings) };
assert.equal(drawerBoxDims(600, refreshedDrawer, settings).boxD, 488, "refreshed drawer gets the updated length-specific offset");
assert.equal(backWidth(settings), 600 - settings.drawerBoxFrontDeduct - 80, "cut-list dimensions follow the live profile");
const reloaded = JSON.parse(JSON.stringify(cab));
assert.deepEqual(duplicateCabinet(reloaded).rows[0].columns[0].drawers[0].profileSnapshot, drawer.profileSnapshot);
const kitchenCabinet = makeCabinet("base", 600, 720, 560, "Kitchen last drawer");
kitchenCabinet.isKitchen = true;
kitchenCabinet.rows[0].columns[0].drawers = noKitchenLast;
const kitchenSlideYs = drillOps([kitchenCabinet], settings).filter((op) => op.type === "slide").map((op) => op.y);
assert.ok(kitchenSlideYs.includes(296), `unchecked final drawer hole Y reaches drilling output (${kitchenSlideYs.join(", ")})`);
const savedDrawer = JSON.parse(JSON.stringify(customizedDrawer)) as DrawerSpec;
assert.equal(drawerBoxDims(600, savedDrawer, migrateSettings(settings)).backDeduct, 72, "per-drawer deduction survives save/reload");
assert.equal(drawerBoxDims(600, savedDrawer, migrateSettings(settings)).boxD, 336, "per-drawer depth survives save/reload");
assert.deepEqual(resolveSlidePatternX(savedDrawer, false, migrateSettings(settings)), [55, 155, 255], "per-drawer pattern survives save/reload");
assert.deepEqual(resolveSlidePatternX(reloaded.rows[0].columns[0].drawers[0], false, migrateSettings(settings)), [50, 120, 240]);
const legacy = { ...drawer, ...assignDrawerProfile("", settings) };
settings.slideHolePatterns["35"] = [70, 140, 210];
assert.deepEqual(resolveSlidePatternX(legacy, false, settings), [70, 140, 210], "unassigned drawers follow the Settings drilling table");
const legacyCab = JSON.parse(JSON.stringify(cab));
legacyCab.rows[0].columns[0].drawers = [legacy];
const legacySlideYs = drillOps([legacyCab], settings).filter((op) => op.type === "slide").map((op) => op.y);
assert.ok([70, 140, 210].every((position) => legacySlideYs.includes(position)), "Settings table positions reach generated drilling for unassigned drawers");
assert.equal(drawerBoxDims(600, legacy, settings).boxD, 330, "default profile depth offset applies when the drawer is unassigned");
assert.deepEqual(resolveSlidePatternX({ ...drawer, holePatternX: [50, 150] }, false, settings), [50, 150], "manual override wins");
console.log("PASS hardware: live profile-to-drilling connection, per-length patterns, overrides, and save/reload");
