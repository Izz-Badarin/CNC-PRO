import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet, duplicateCabinet, migrateSettings } from "../src/lib/defaults";
import { assignDrawerProfile } from "../src/lib/drawerHardware";
import { drawerBoxDims, generateCabinetParts, resolveSlidePatternX } from "../src/lib/model";
import type { DrawerSpec, Settings } from "../src/types";

const settings: Settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
const profile = settings.drawerProfiles[0];
profile.boxBackDeduct = 60;
profile.boxDepthFix = 9;
profile.holePatterns["35"] = [40, 100, 300];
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
assert.equal(drawerBoxDims(600, drawer, settings).boxD, 341);
assert.deepEqual(resolveSlidePatternX(drawer, false, settings), [40, 100, 300]);
profile.holePatterns["35"][0] = 99;
profile.boxBackDeduct = 80;
profile.boxDepthFix = 20;
assert.deepEqual(resolveSlidePatternX(drawer, false, settings), [40, 100, 300], "assigned pattern detached from library");
assert.equal(drawerBoxDims(600, drawer, settings).boxD, 341, "assigned depth stays pinned");
assert.equal(backWidth(settings), 600 - settings.drawerBoxFrontDeduct - 60, "cut-list width stays pinned");
const reloaded = JSON.parse(JSON.stringify(cab));
assert.deepEqual(duplicateCabinet(reloaded).rows[0].columns[0].drawers[0].profileSnapshot, drawer.profileSnapshot);
assert.deepEqual(resolveSlidePatternX(reloaded.rows[0].columns[0].drawers[0], false, migrateSettings(settings)), [40, 100, 300]);
const legacy = { ...drawer, ...assignDrawerProfile("", settings) };
assert.deepEqual(resolveSlidePatternX(legacy, false, settings), settings.slideHolePatterns["35"], "unassigned drawers retain legacy drilling");
assert.equal(drawerBoxDims(600, legacy, settings).boxD, 350 - settings.drawerBoxDepthFix);
assert.deepEqual(resolveSlidePatternX({ ...drawer, holePatternX: [50, 150] }, false, settings), [50, 150], "manual override wins");
console.log("PASS hardware: cut-list width, frozen patterns/deductions, save/duplicate, legacy behavior, manual override");
