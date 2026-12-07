import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { allPartsMerged, partToggleId } from "../src/lib/model";
import { collectProductionIssues, summarizeProductionIssues } from "../src/lib/preflight";
import type { PanelItem, Settings } from "../src/types";

const settings: Settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
const cabinet = makeCabinet("base", 600, 720, 560, "Preflight cabinet");
const clean = collectProductionIssues([], settings);
assert.equal(clean.filter((issue) => issue.level === "error").length, 0, "valid cabinet/settings have no blocking issues");
const validCabinetReport = collectProductionIssues([cabinet], settings);
assert.equal(validCabinetReport.filter((issue) => issue.level === "error").length, 0, "generated parts and drilling pass on a valid cabinet");

const invalidCabinet = structuredClone(cabinet);
invalidCabinet.rows[0].h -= 20;
const badSettings = { ...settings, slideHolePatterns: { ...settings.slideHolePatterns, "30": [20, 20, 400] } };
const panel: PanelItem = { id: "bad-panel", name: "Bad panel", w: 0, h: 300, thk: 0, material: "mdf", grain: false, layout: null };
const report = collectProductionIssues([invalidCabinet], badSettings, [panel], { part: { w: 500, h: 300 } });
assert.ok(report.some((issue) => issue.level === "error" && issue.area === "Preflight cabinet"), "cabinet geometry errors enter report");
assert.ok(report.some((issue) => issue.level === "error" && issue.area === "Settings"), "settings errors enter report");
assert.ok(report.some((issue) => issue.level === "error" && issue.area === "Bad panel"), "invalid raw panels enter report");
assert.ok(report.some((issue) => issue.level === "warning" && issue.area === "Cut sizing"), "nest-only overrides enter report as warnings");
assert.equal(report.find((issue) => issue.level === "error" && issue.area === "Preflight cabinet")?.targetTab, "edit", "cabinet geometry issues link to the cabinet editor");
assert.equal(report.find((issue) => issue.level === "error" && issue.area === "Preflight cabinet")?.cabinetId, cabinet.id, "cabinet issues retain the exact cabinet identity");
assert.equal(report.find((issue) => issue.level === "error" && issue.area === "Settings")?.targetTab, "settings", "settings issues link to settings");
assert.equal(report.find((issue) => issue.level === "error" && issue.area === "Bad panel")?.targetTab, "cut", "raw panel issues link to the cut list");
assert.equal(report.find((issue) => issue.level === "warning" && issue.area === "Cut sizing")?.targetTab, "cut", "nest-only size override issues link to the cut list");
const summary = summarizeProductionIssues(report);
assert.equal(summary.blocking, 4, "project summary counts blocking issues across all sources");
assert.equal(summary.warningCount, 2, "project summary includes the cut-sizing and unverified Syntec setup warnings separately");
assert.equal(summary.state, "blocked", "project summary marks multi-issue projects as blocked");

const oversizedPanel: PanelItem = { id: "oversized", name: "Oversized panel", w: 1500, h: 1300, thk: 16, material: "plywood", grain: false, layout: null };
const oversizedReport = collectProductionIssues([], settings, [oversizedPanel]);
assert.ok(oversizedReport.some((issue) => issue.level === "warning" && issue.area.includes("Oversized panel") && issue.message.includes("cannot fit")), "parts that cannot fit a sheet are reported before nesting");
assert.equal(oversizedReport.find((issue) => issue.area.includes("Oversized panel"))?.targetTab, "nest", "sheet-fit warnings link to nesting");

const rotatablePanel: PanelItem = { id: "preflight-rotation", name: "Rotatable panel", w: 2430, h: 1190, thk: 16, material: "plywood", grain: false, layout: null };
assert.ok(!collectProductionIssues([], settings, [rotatablePanel]).some((issue) => issue.area.includes("Rotatable panel") && issue.message.includes("cannot fit")),
  "sheet-fit preflight allows a part that fits after rotation");
const lockedRotatablePanel = { ...rotatablePanel, grain: true };
const lockedRotatableIssues = collectProductionIssues([], settings, [lockedRotatablePanel]);
assert.ok(lockedRotatableIssues.some((issue) => issue.area.includes("Rotatable panel") && issue.targetTab === "nest"),
  `sheet-fit preflight respects grain locks passed from the project state: ${JSON.stringify(lockedRotatableIssues)}`);
const skippedPanelKey = partToggleId(allPartsMerged([], settings, {}, [rotatablePanel])[0]);
assert.ok(!collectProductionIssues([], settings, [rotatablePanel], {}, {}, {}, { [skippedPanelKey]: true }).some((issue) => issue.area.includes("Rotatable panel") && issue.message.includes("cannot fit")),
  "sheet-fit preflight ignores parts explicitly skipped from nesting");

const badHoleCabinet = structuredClone(cabinet);
badHoleCabinet.rows[0].columns[0].drawers[0].holePatternX = [39, 71, 600];
const badHoleReport = collectProductionIssues([badHoleCabinet], settings);
assert.ok(badHoleReport.some((issue) => issue.level === "error" && issue.message.includes("drilling hole") && issue.message.includes("intersects the part edge")), "drilling holes that cross a part edge block preflight");
assert.equal(badHoleReport.find((issue) => issue.message.includes("drilling hole"))?.targetTab, "drill", "invalid drilling issues link to the drilling workflow");

const tightClearance = collectProductionIssues([], { ...settings, partClearance: settings.bitDiameter / 2 });
assert.ok(tightClearance.some((issue) => issue.level === "warning" && issue.area === "Nesting" && issue.message.includes("less than the router bit diameter")), "unsafe cutter clearance is warned before nesting");

console.log("PASS preflight: settings, cabinet geometry, generated holes/grooves, sheet fit, and nesting clearance");
