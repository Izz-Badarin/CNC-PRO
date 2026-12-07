// tests/toolpath.validation.test.ts
import assert from "node:assert/strict";

// src/lib/atcTools.ts
var ATC_TDB_TOOL_LIBRARY_ID = "atc-tools-tdb-v1";
var ATC_OPERATION_TOOLING_RULES_ID = "atc-t3-clear-t4-cut-t5-clamp-drill-v3";
var ATC_T3_LINEAR_CLEAR_TOOL_NUMBER = 3;
var ATC_T3_LINEAR_CLEAR_DEPTH = 8;
var ATC_T4_CUT_TOOL_NUMBER = 4;
var ATC_T5_CLAMP_DRILL_TOOL_NUMBER = 5;
var ATC_SHELF_DRAWER_HOLE_DEPTH = 12;
var ATC_DRAWER_SLOT_DEPTH = 10;
var ATC_DEFAULT_STEPOVER_PERCENT = 40;
var ATC_MM_PER_SECOND_TO_MM_PER_MINUTE = 60;
var ATC_TOOL_LIBRARY = [
  { toolNumber: 1, name: "End Mill 3mm", diameter: 3, sourceValue: 13, sourceStepOverMm: 1.2, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 2, name: "End Mill 12.7 mm", diameter: 12.7, sourceValue: 5, sourceStepOverMm: 3.175, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 200, sourcePlungeRateMmPerSec: 70, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 3, name: "End Mill 6 mm", diameter: 6, sourceValue: 12, sourceStepOverMm: 2.4, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 4, name: "End Mill 4mm", diameter: 4, sourceValue: 13, sourceStepOverMm: 1.6, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 5, name: "End Mill 5. mm", diameter: 5, sourceValue: 13, sourceStepOverMm: 2, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 6, name: "End Mill 6 mm", diameter: 6, sourceValue: 12, sourceStepOverMm: 2.4, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 7, name: "1/2X6X21 R1.6", diameter: 6, sourceValue: 5, sourceStepOverMm: 2.4, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 70, sourceDescription: "BIT TO MAKE CURVED" },
  { toolNumber: 8, name: "Roundover 9.525mm", diameter: 9.525, sourceValue: 5, sourceStepOverMm: 0.667, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 80, sourcePlungeRateMmPerSec: 40, sourceDescription: "An example Roundover tool. Edit the parameters to suit the tool you are using." },
  { toolNumber: 9, name: "Ball Nose 6 mm", diameter: 6, sourceValue: 6, sourceStepOverMm: 0.72, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "Ball nosed tools are generally used for 3D Finish Machining, some V-carve applications and occasionally for roughing." },
  { toolNumber: 10, name: "End Mill 19.05 mm", diameter: 19.05, sourceValue: 6, sourceStepOverMm: 6.668, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 100, sourcePlungeRateMmPerSec: 50, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 11, name: "V-Bit 32 mm 90 degree", diameter: 32, sourceValue: 7, sourceStepOverMm: 8, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 70, sourcePlungeRateMmPerSec: 40, sourceDescription: "V-Bit tools are generally used for engraving V-style letters and for clearing backgrounds." },
  { toolNumber: 12, name: "HAND 38", diameter: 38, sourceValue: 25, sourceStepOverMm: 13.3, sourceSpindleSpeedRpm: 15e3, sourceFeedRateMmPerSec: 100, sourcePlungeRateMmPerSec: 50 }
];
function createSyntecAtcProfile(id) {
  const tools = ATC_TOOL_LIBRARY.map((tool) => ({
    ...tool,
    kind: tool.toolNumber === ATC_T5_CLAMP_DRILL_TOOL_NUMBER ? "drill" : "router",
    enabled: tool.toolNumber === ATC_T3_LINEAR_CLEAR_TOOL_NUMBER || tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER || tool.toolNumber === ATC_T5_CLAMP_DRILL_TOOL_NUMBER,
    maxStepDown: tool.sourceValue ?? 0,
    stepOverPercent: tool.sourceStepOverMm != null ? tool.sourceStepOverMm / tool.diameter * 100 : ATC_DEFAULT_STEPOVER_PERCENT,
    spindleSpeed: tool.sourceSpindleSpeedRpm ?? 0,
    feedRate: (tool.sourceFeedRateMmPerSec ?? 0) * ATC_MM_PER_SECOND_TO_MM_PER_MINUTE,
    plungeRate: (tool.sourcePlungeRateMmPerSec ?? 0) * ATC_MM_PER_SECOND_TO_MM_PER_MINUTE
  }));
  const firstTool = tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER);
  return {
    id,
    name: "Syntec ATC \xB7 ATC TOOLS.tdb",
    controller: "syntec-atc",
    toolLibraryId: ATC_TDB_TOOL_LIBRARY_ID,
    operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
    spindleSpeed: firstTool.spindleSpeed,
    spindleSpeedConfigured: firstTool.spindleSpeed > 0,
    toolDiameter: firstTool.diameter,
    maxStepDown: firstTool.maxStepDown,
    feedRate: firstTool.feedRate,
    plungeRate: firstTool.plungeRate,
    rapidRate: 0,
    tools,
    activeCutToolNumber: ATC_T4_CUT_TOOL_NUMBER,
    activeDrillToolNumber: ATC_T5_CLAMP_DRILL_TOOL_NUMBER
  };
}

// src/lib/defaults.ts
var uid = () => Math.random().toString(36).slice(2, 10);
var DEFAULT_PLY_ID = "ply-default";
var DEFAULT_PLY_COLOR = "#b78a58";
var DOMICILE_PROFILE_ID = "domicile-standard";
var DEFAULT_DRAWER_PROFILE_ID = DOMICILE_PROFILE_ID;
var DEFAULT_MACHINE_PROFILE_ID = "generic-router-estimate";
function defaultMachineTools(toolDiameter = 4, maxStepDown = 3, feedRate = 2400, plungeRate = 600) {
  return Array.from({ length: 12 }, (_, index) => {
    const toolNumber = index + 1;
    if (toolNumber === 1) return { toolNumber, name: "End mill", kind: "router", enabled: true, diameter: toolDiameter, maxStepDown, stepOverPercent: 40, spindleSpeed: 0, feedRate, plungeRate };
    if (toolNumber === 2) return { toolNumber, name: "Drill bit", kind: "drill", enabled: true, diameter: 4.9, maxStepDown: 3, stepOverPercent: 40, spindleSpeed: 0, feedRate: 1200, plungeRate: 400 };
    return { toolNumber, name: "", kind: "router", enabled: false, diameter: 4, maxStepDown: 3, stepOverPercent: 40, spindleSpeed: 0, feedRate: 2400, plungeRate: 600, passDepth: 3 };
  });
}
var defaultMachineProfiles = () => [
  createSyntecAtcProfile(DEFAULT_MACHINE_PROFILE_ID)
];
var STOCK_PLY_NAME = "Default Polyboard";
var PLY_WHITE = "#f2f1ed";
var defaultPlyMaterials = () => [
  { id: DEFAULT_PLY_ID, name: "Plywood White", color: PLY_WHITE, opacity: 1, solid: true },
  { id: "ply-grain", name: "Plywood (grain)", color: DEFAULT_PLY_COLOR, opacity: 1 }
];
var AVAILABLE_DRAWER_DEPTHS = [25, 30, 35, 40, 45, 50];
var DEFAULT_SLIDE_HOLE_PATTERNS = {
  "25": [39, 71, 167, 231],
  "30": [39, 71, 167, 231],
  "35": [39, 71, 167, 231],
  "40": [39, 71, 167, 263],
  "45": [39, 71, 167, 263],
  "50": [39, 71, 263, 341],
  // kitchen-mode drawers use a dedicated industry pattern (always 50cm slide)
  kitchen: [38, 61, 261.5, 294.5]
};
var PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS = {
  "25": [39, 71, 125, 217],
  "30": [39, 71, 150, 267],
  "35": [39, 71, 175, 317],
  "40": [39, 71, 200, 367],
  "45": [39, 71, 225, 417],
  "50": [39, 71, 250, 467]
};
var LEGACY_SHARED_SLIDE_HOLE_PATTERN = [39, 71, 167, 231];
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
  const savedMachineProfiles = Array.isArray(raw?.machineProfiles) ? raw.machineProfiles : defaultMachineProfiles();
  const defaultAtcProfile = createSyntecAtcProfile("atc-migration-default");
  base.machineProfiles = savedMachineProfiles.filter((profile2) => profile2 && typeof profile2.id === "string").map((profile2) => {
    const legacySyntecAtcPreset = profile2.controller === "syntec-atc" && profile2.name === "Syntec ATC \xB7 ATC TOOLS.tdb" && !profile2.tools?.some((tool) => typeof tool.sourceDescription === "string" || Number.isFinite(tool.sourceValue));
    const importedAtcToolLibrary = profile2.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID || profile2.name === "Syntec ATC \xB7 ATC TOOLS.tdb";
    const migrateToTdbTools = !importedAtcToolLibrary;
    const initializeReferenceToolData = !profile2.tools?.length || profile2.tools.some((tool) => !Number.isFinite(tool.stepOverPercent) || !Number.isFinite(tool.spindleSpeed));
    const initializeAtcTooling = profile2.operationToolingId !== ATC_OPERATION_TOOLING_RULES_ID;
    const savedProfileName = typeof profile2.name === "string" && profile2.name.trim() ? profile2.name.trim() : "Machine profile";
    const tools = Array.from({ length: 12 }, (_, index) => {
      const toolNumber = index + 1;
      const savedTool = Array.isArray(profile2.tools) ? profile2.tools.find((tool) => tool.toolNumber === toolNumber) : void 0;
      const sourceTool = ATC_TOOL_LIBRARY.find((tool) => tool.toolNumber === toolNumber);
      const fallback = defaultAtcProfile.tools[index];
      return {
        ...fallback,
        ...!migrateToTdbTools ? savedTool ?? {} : {},
        toolNumber,
        name: sourceTool?.name ?? fallback.name,
        kind: toolNumber === ATC_T5_CLAMP_DRILL_TOOL_NUMBER ? "drill" : "router",
        enabled: migrateToTdbTools ? fallback.enabled : initializeAtcTooling && [
          ATC_T3_LINEAR_CLEAR_TOOL_NUMBER,
          ATC_T4_CUT_TOOL_NUMBER,
          ATC_T5_CLAMP_DRILL_TOOL_NUMBER
        ].includes(toolNumber) ? true : typeof savedTool?.enabled === "boolean" ? savedTool.enabled : fallback.enabled,
        diameter: sourceTool?.diameter ?? fallback.diameter,
        sourceDescription: sourceTool?.sourceDescription,
        sourceValue: sourceTool?.sourceValue,
        sourceStepOverMm: sourceTool?.sourceStepOverMm,
        sourceSpindleSpeedRpm: sourceTool?.sourceSpindleSpeedRpm,
        sourceFeedRateMmPerSec: sourceTool?.sourceFeedRateMmPerSec,
        sourcePlungeRateMmPerSec: sourceTool?.sourcePlungeRateMmPerSec,
        maxStepDown: legacySyntecAtcPreset || migrateToTdbTools || initializeReferenceToolData ? fallback.maxStepDown : savedTool && Number.isFinite(savedTool.maxStepDown) && savedTool.maxStepDown > 0 ? savedTool.maxStepDown : fallback.maxStepDown,
        stepOverPercent: initializeReferenceToolData || !savedTool || !Number.isFinite(savedTool.stepOverPercent) ? fallback.stepOverPercent : savedTool.stepOverPercent,
        spindleSpeed: initializeReferenceToolData || !savedTool || !Number.isFinite(savedTool.spindleSpeed) ? fallback.spindleSpeed : savedTool.spindleSpeed,
        feedRate: legacySyntecAtcPreset || migrateToTdbTools || initializeReferenceToolData ? fallback.feedRate : savedTool && Number.isFinite(savedTool.feedRate) && savedTool.feedRate > 0 ? savedTool.feedRate : fallback.feedRate,
        plungeRate: legacySyntecAtcPreset || migrateToTdbTools || initializeReferenceToolData ? fallback.plungeRate : savedTool && Number.isFinite(savedTool.plungeRate) && savedTool.plungeRate > 0 ? savedTool.plungeRate : fallback.plungeRate,
        passDepth: 0
      };
    });
    const activeCutToolNumber = tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER)?.toolNumber ?? tools.find((tool) => tool.enabled && tool.kind === "router")?.toolNumber ?? 1;
    const requestedDrillTool = tools.find(
      (tool) => !initializeAtcTooling && tool.toolNumber === profile2.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
    );
    const activeDrillToolNumber = requestedDrillTool?.toolNumber ?? tools.find((tool) => tool.enabled && tool.toolNumber === ATC_T5_CLAMP_DRILL_TOOL_NUMBER)?.toolNumber ?? 0;
    return {
      ...profile2,
      id: profile2.id || uid(),
      name: migrateToTdbTools && (savedProfileName === "GRBL router" || savedProfileName === "Generic router (estimate only)") ? "Syntec ATC \xB7 ATC TOOLS.tdb" : savedProfileName,
      controller: "syntec-atc",
      toolLibraryId: ATC_TDB_TOOL_LIBRARY_ID,
      operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
      spindleSpeedConfigured: initializeReferenceToolData ? defaultAtcProfile.spindleSpeedConfigured : !migrateToTdbTools && profile2.spindleSpeedConfigured === true,
      spindleSpeed: initializeReferenceToolData ? defaultAtcProfile.spindleSpeed : !migrateToTdbTools && profile2.spindleSpeedConfigured === true && Number.isFinite(profile2.spindleSpeed) && profile2.spindleSpeed > 0 ? profile2.spindleSpeed : 0,
      toolDiameter: defaultAtcProfile.toolDiameter,
      maxStepDown: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile2.maxStepDown) ? profile2.maxStepDown : 0,
      feedRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile2.feedRate) ? profile2.feedRate : 0,
      plungeRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile2.plungeRate) ? profile2.plungeRate : 0,
      rapidRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile2.rapidRate) ? profile2.rapidRate : 0,
      tools,
      activeCutToolNumber,
      activeDrillToolNumber
    };
  }).map((profile2) => {
    const firstTool = profile2.tools.find((tool) => tool.toolNumber === profile2.activeCutToolNumber);
    return {
      ...profile2,
      toolDiameter: firstTool.diameter,
      maxStepDown: firstTool.maxStepDown,
      feedRate: firstTool.feedRate,
      plungeRate: firstTool.plungeRate
    };
  });
  const savedCncSimulation = raw?.cncSimulation;
  const cncDefaults = DEFAULT_SETTINGS.cncSimulation;
  const positiveCncValue = (value, fallback) => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
  base.cncSimulation = {
    safeZ: positiveCncValue(savedCncSimulation?.safeZ, cncDefaults.safeZ),
    origin: savedCncSimulation?.origin === "bottom-right" || savedCncSimulation?.origin === "top-left" || savedCncSimulation?.origin === "top-right" ? savedCncSimulation.origin : cncDefaults.origin,
    grooveDepth: positiveCncValue(savedCncSimulation?.grooveDepth, cncDefaults.grooveDepth),
    tabCount: typeof savedCncSimulation?.tabCount === "number" && Number.isInteger(savedCncSimulation.tabCount) && savedCncSimulation.tabCount >= 2 ? savedCncSimulation.tabCount : cncDefaults.tabCount,
    tabWidth: positiveCncValue(savedCncSimulation?.tabWidth, cncDefaults.tabWidth),
    tabThickness: positiveCncValue(savedCncSimulation?.tabThickness, cncDefaults.tabThickness),
    playbackSpeed: positiveCncValue(savedCncSimulation?.playbackSpeed, cncDefaults.playbackSpeed),
    showToolEnvelope: typeof savedCncSimulation?.showToolEnvelope === "boolean" ? savedCncSimulation.showToolEnvelope : cncDefaults.showToolEnvelope,
    showTabMarkers: typeof savedCncSimulation?.showTabMarkers === "boolean" ? savedCncSimulation.showTabMarkers : cncDefaults.showTabMarkers
  };
  for (const profile2 of base.machineProfiles) {
    let activeCutTool = profile2.tools.find(
      (tool) => tool.toolNumber === profile2.activeCutToolNumber && tool.enabled && tool.kind === "router"
    );
    if (!activeCutTool) {
      activeCutTool = profile2.tools.find((tool) => tool.enabled && tool.kind === "router");
      if (!activeCutTool) {
        activeCutTool = profile2.tools.find((tool) => tool.toolNumber === 1);
        const defaultRouter = defaultMachineTools(profile2.toolDiameter, profile2.maxStepDown, profile2.feedRate, profile2.plungeRate)[0];
        Object.assign(activeCutTool, defaultRouter);
      }
      profile2.activeCutToolNumber = activeCutTool.toolNumber;
    }
    let activeDrillTool = profile2.activeDrillToolNumber === 0 ? void 0 : profile2.tools.find(
      (tool) => tool.toolNumber === profile2.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
    );
    if (profile2.activeDrillToolNumber !== 0 && !activeDrillTool) {
      activeDrillTool = profile2.tools.find((tool) => tool.toolNumber === 2 && tool.toolNumber !== activeCutTool.toolNumber);
      if (!activeDrillTool) {
        activeDrillTool = profile2.tools.find((tool) => tool.toolNumber !== activeCutTool.toolNumber);
      }
      const defaultDrill = defaultMachineTools()[1];
      Object.assign(activeDrillTool, defaultDrill);
      profile2.activeDrillToolNumber = activeDrillTool.toolNumber;
    }
    const firstTool = profile2.tools.find((tool) => tool.toolNumber === 1);
    profile2.toolDiameter = firstTool.diameter;
    profile2.maxStepDown = firstTool.maxStepDown;
    profile2.feedRate = firstTool.feedRate;
    profile2.plungeRate = firstTool.plungeRate;
  }
  if (!base.machineProfiles.length) base.machineProfiles = defaultMachineProfiles();
  if (!base.machineProfiles.some((profile2) => profile2.id === base.activeMachineProfileId)) {
    base.activeMachineProfileId = base.machineProfiles[0].id;
  }
  base.toolpathValidationRecords = Array.isArray(raw?.toolpathValidationRecords) ? raw.toolpathValidationRecords.filter(
    (record2) => !!record2 && typeof record2.id === "string" && typeof record2.jobName === "string" && typeof record2.partKey === "string" && typeof record2.geometrySignature === "string" && typeof record2.profileId === "string" && Number.isFinite(record2.appCutDistanceMm) && Number.isFinite(record2.appEstimatedSeconds) && Number.isFinite(record2.referenceCutDistanceMm) && Number.isFinite(record2.referenceSeconds) && typeof record2.recordedAt === "string"
  ) : [];
  if (raw?.drawerBottomThk == null) base.drawerBottomThk = base.backThk;
  if (raw?.kitchenDrawerBoxThk == null) base.kitchenDrawerBoxThk = base.bodyThk;
  const patArr = raw?.slideHolePattern;
  const savedPatterns = raw?.slideHolePatterns;
  if ((!savedPatterns || typeof savedPatterns !== "object" || Array.isArray(savedPatterns)) && Array.isArray(patArr) && patArr.length) {
    base.slideHolePatterns = Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((k) => [String(k), patArr.map(Number)]));
  }
  base.slideHolePatterns = normalizeSlidePatterns(base.slideHolePatterns);
  const lengthKeys = AVAILABLE_DRAWER_DEPTHS.map(String);
  const legacyPatternRepeatedForEveryLength = !Array.isArray(patArr) && lengthKeys.every(
    (key) => JSON.stringify(base.slideHolePatterns[key]) === JSON.stringify(LEGACY_SHARED_SLIDE_HOLE_PATTERN)
  );
  if (legacyPatternRepeatedForEveryLength) {
    for (const key of lengthKeys) base.slideHolePatterns[key] = [...DEFAULT_SLIDE_HOLE_PATTERNS[key]];
  }
  for (const key of lengthKeys) {
    if (JSON.stringify(base.slideHolePatterns[key]) === JSON.stringify(PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS[key])) {
      base.slideHolePatterns[key] = [...DEFAULT_SLIDE_HOLE_PATTERNS[key]];
    }
  }
  base.drawerProfiles = normalizeDrawerProfiles(raw?.drawerProfiles ?? [{
    ...domicileProfile(),
    holePatterns: Object.fromEntries(AVAILABLE_DRAWER_DEPTHS.map((cm) => [String(cm), [...base.slideHolePatterns[String(cm)]]]))
  }]);
  if (!base.drawerProfiles.some((p) => p.id === base.defaultDrawerProfileId && !p.archived)) {
    base.defaultDrawerProfileId = DOMICILE_PROFILE_ID;
  }
  const domicile = base.drawerProfiles.find((profile2) => profile2.id === DOMICILE_PROFILE_ID);
  if (domicile) {
    const profilePatternsAreSame = lengthKeys.every((key) => {
      const current = domicile.parametersByLength?.[key]?.holePatternX ?? domicile.holePatterns[key];
      const first = domicile.parametersByLength?.[lengthKeys[0]]?.holePatternX ?? domicile.holePatterns[lengthKeys[0]];
      return JSON.stringify(current) === JSON.stringify(first);
    });
    base.drawerProfiles = base.drawerProfiles.map((profile2) => {
      if (profile2.id !== DOMICILE_PROFILE_ID) return profile2;
      let holePatterns = profile2.holePatterns;
      let parametersByLength = profile2.parametersByLength ?? {};
      let changed = false;
      for (const cm of AVAILABLE_DRAWER_DEPTHS) {
        const key = String(cm);
        const current = profile2.parametersByLength?.[key]?.holePatternX ?? profile2.holePatterns[key];
        const untouchedDefault = JSON.stringify(current) === JSON.stringify(DEFAULT_SLIDE_HOLE_PATTERNS[key]) || JSON.stringify(current) === JSON.stringify(PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS[key]);
        const duplicateLegacyPattern = profilePatternsAreSame && JSON.stringify(base.slideHolePatterns[key]) !== JSON.stringify(current);
        if (untouchedDefault && JSON.stringify(current) !== JSON.stringify(base.slideHolePatterns[key]) || duplicateLegacyPattern) {
          if (!changed) holePatterns = { ...profile2.holePatterns };
          if (!changed) parametersByLength = { ...parametersByLength };
          holePatterns[key] = [...base.slideHolePatterns[key]];
          parametersByLength[key] = { ...parametersByLength[key] ?? {}, holePatternX: [...base.slideHolePatterns[key]] };
          changed = true;
        }
      }
      return changed ? { ...profile2, holePatterns, parametersByLength } : profile2;
    });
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
  drawerBottomThk: 5,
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
  sheetMargin: 4.1,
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
  drawerSideHeightDeduct: 50,
  drawerFrontBackHeightDeduct: 25,
  drawerSideMinHeight: 60,
  drawerFrontBackMinHeight: 40,
  drawerBoxMinWidth: 100,
  drawerBoxMinDepth: 50,
  drawerGrooveMinLength: 20,
  drawerBottomWidthExtra: 18,
  drawerCornerHoleOffset: 7,
  drawerCornerHoleDiameter: 6,
  kitchenDrawerBottomWidthDeduct: 108,
  kitchenDrawerBackWidthDeduct: 120,
  kitchenDrawerHiddenExtra: 50,
  kitchenDrawerBottomDepthDeduct: 5,
  kitchenDrawerMinWidth: 120,
  kitchenDrawerMinDepth: 60,
  kitchenDrawerBottomThicknessRatio: 0.8,
  kitchenDrawerBoxThk: 16.5,
  kitchenDrawerBottomYOffset: 34,
  kitchenDrawerBackMaxHeight: 120,
  kitchenDrawerBackYOffset: 80,
  kitchenDrawerBackInset: 10,
  kitchenDrawerBackHeightThreshold: 200,
  kitchenDrawerBackHeightShort: 68,
  kitchenDrawerBackHeightTall: 183,
  // drawer slide HARDWARE profiles — DOMICILE ships built in (unverified/local)
  drawerProfiles: defaultDrawerProfiles(),
  defaultDrawerProfileId: DEFAULT_DRAWER_PROFILE_ID,
  // BOM waste / loss allowance — every net BOM qty gets an "order" qty on top
  bomWastePct: 10,
  machineProfiles: defaultMachineProfiles(),
  activeMachineProfileId: DEFAULT_MACHINE_PROFILE_ID,
  cncSimulation: {
    safeZ: 50,
    origin: "bottom-left",
    grooveDepth: 6,
    tabCount: 4,
    tabWidth: 12,
    tabThickness: 2,
    playbackSpeed: 1,
    showToolEnvelope: true,
    showTabMarkers: true
  },
  toolpathValidationRecords: []
};
function wastePctOf(S) {
  const v = Number(S?.bomWastePct);
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 10;
}
var DRAWER_HOLE_PATTERNS = {
  25: [39, 71, 167, 231],
  30: [39, 71, 167, 231],
  35: [39, 71, 167, 231],
  40: [39, 71, 167, 263],
  45: [39, 71, 167, 263],
  50: [39, 71, 263, 341]
};
function getDrawerHolePattern(slideDepthCm) {
  const d = Math.round(slideDepthCm);
  if (DRAWER_HOLE_PATTERNS[d]) return DRAWER_HOLE_PATTERNS[d];
  const lower = [...AVAILABLE_DRAWER_DEPTHS].reverse().find((x) => x <= d);
  return DRAWER_HOLE_PATTERNS[lower ?? AVAILABLE_DRAWER_DEPTHS[0]];
}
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
  const normalizeLengthValues = (values) => {
    if (!values || typeof values !== "object" || Array.isArray(values)) return {};
    return Object.fromEntries(
      Object.entries(values).map(([key, value]) => [String(posInt(key)), Number(value)]).filter(([key, value]) => key !== "0" && Number.isFinite(value) && value >= 0)
    );
  };
  const rawParameters = p?.parametersByLength && typeof p.parametersByLength === "object" ? p.parametersByLength : {};
  const parameterKeys = [
    "drawerThk",
    "drawerBottomThk",
    "drawerSideHeightDeduct",
    "drawerFrontBackHeightDeduct",
    "drawerSideMinHeight",
    "drawerFrontBackMinHeight",
    "drawerBoxMinWidth",
    "drawerBoxMinDepth",
    "drawerGrooveMinLength",
    "drawerBottomWidthExtra",
    "drawerCornerHoleOffset",
    "drawerCornerHoleDiameter",
    "hiddenFrontDeduct",
    "hiddenFrontInset",
    "slideHoleDiameter",
    "grooveWidth",
    "grooveFromBottom",
    "grooveShorter",
    "drawerHoleYStart",
    "drawerHoleYStep",
    "kitchenHoleYStart",
    "kitchenHoleLastOffset",
    "drawerBoxFrontDeduct",
    "drawerBoxBackDeduct",
    "drawerBoxHiddenExtra",
    "drawerBoxDepthFix",
    "kitchenDrawerBottomWidthDeduct",
    "kitchenDrawerBackWidthDeduct",
    "kitchenDrawerHiddenExtra",
    "kitchenDrawerBottomDepthDeduct",
    "kitchenDrawerMinWidth",
    "kitchenDrawerMinDepth",
    "kitchenDrawerBottomThicknessRatio",
    "kitchenDrawerBoxThk",
    "kitchenDrawerBottomYOffset",
    "kitchenDrawerBackMaxHeight",
    "kitchenDrawerBackYOffset",
    "kitchenDrawerBackInset",
    "kitchenDrawerBackHeightThreshold",
    "kitchenDrawerBackHeightShort",
    "kitchenDrawerBackHeightTall"
  ];
  const parametersByLength = Object.fromEntries(Object.entries(rawParameters).flatMap(([rawKey, rawValue]) => {
    const key = String(posInt(rawKey));
    if (key === "0" || !rawValue || typeof rawValue !== "object") return [];
    const values = rawValue;
    const params = {};
    for (const field of parameterKeys) {
      const value = Number(values[field]);
      if (values[field] != null && Number.isFinite(value) && value >= 0) params[field] = value;
    }
    const pattern = values.holePatternX;
    if (Array.isArray(pattern)) {
      const cleanPattern = pattern.map(Number).filter((value) => Number.isFinite(value) && value > 0);
      if (cleanPattern.length) params.holePatternX = cleanPattern;
    }
    return Object.keys(params).length ? [[key, params]] : [];
  }));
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
    boxBackDeductByLength: normalizeLengthValues(p?.boxBackDeductByLength),
    boxDepthFixByLength: normalizeLengthValues(p?.boxDepthFixByLength),
    parametersByLength,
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
var SETTINGS_META = [
  { key: "bodyThk", label: "Body / box plywood thickness", unit: "mm", group: "Materials" },
  { key: "mdfThk", label: "MDF door & drawer front thickness", unit: "mm", group: "Materials" },
  { key: "backThk", label: "Back panel thickness", unit: "mm", group: "Materials" },
  { key: "glassThk", label: "Glass / aluminum front thickness", unit: "mm", group: "Materials" },
  { key: "drawerThk", label: "Drawer box side thickness", unit: "mm", group: "Materials" },
  { key: "hiddenFrontDeduct", label: "Hidden drawer front deduction (57 new / 90 legacy)", unit: "mm", group: "Construction" },
  { key: "hiddenFrontInset", label: "Hidden drawer front inlay depth", unit: "mm", group: "Construction" },
  { key: "bitDiameter", label: "Router bit diameter", unit: "mm", group: "Drilling" },
  { key: "holeDiameter", label: "Shelf pin hole diameter", unit: "mm", group: "Drilling" },
  { key: "slideHoleDiameter", label: "Drawer slide hole diameter", unit: "mm", group: "Drilling" },
  { key: "grooveWidth", label: "Drawer groove width", unit: "mm", group: "Drilling" },
  { key: "grooveFromBottom", label: "Groove distance from bottom", unit: "mm", group: "Drilling" },
  { key: "grooveShorter", label: "Groove shorter than slider by", unit: "mm", group: "Drilling" },
  { key: "slotWidth", label: "Linear slot width (side panels)", unit: "mm", group: "Drilling" },
  { key: "slotFromFront", label: "Linear slot center from front edge", unit: "mm", group: "Drilling" },
  { key: "drawerHoleYStart", label: "First drawer slide-hole Y (from bottom)", unit: "mm", group: "Drilling" },
  { key: "drawerHoleYStep", label: "Drawer slide-hole Y step", unit: "mm", group: "Drilling" },
  { key: "kitchenHoleYStart", label: "Kitchen drawer \u2014 first slide-hole Y (from bottom)", unit: "mm", group: "Kitchen drawer" },
  { key: "kitchenHoleLastOffset", label: "Kitchen drawer \u2014 last slide-hole offset", unit: "mm", group: "Kitchen drawer" },
  { key: "drawerBoxFrontDeduct", label: "Drawer box width \u2212 front (divider)", unit: "mm", group: "Drilling" },
  { key: "drawerBoxBackDeduct", label: "Drawer box width \u2212 back", unit: "mm", group: "Drilling" },
  { key: "drawerBoxHiddenExtra", label: "Drawer box width \u2212 extra (hidden)", unit: "mm", group: "Drilling" },
  { key: "drawerBoxDepthFix", label: "Drawer box depth = slide \u2212 offset", unit: "mm", group: "Drilling" },
  { key: "drawerBottomThk", label: "Drawer bottom sheet thickness", unit: "mm", group: "Drawer construction" },
  { key: "drawerSideHeightDeduct", label: "Drawer side height deduction from front", unit: "mm", group: "Drawer construction" },
  { key: "drawerFrontBackHeightDeduct", label: "Drawer front/back height deduction from side", unit: "mm", group: "Drawer construction" },
  { key: "drawerSideMinHeight", label: "Minimum drawer side height", unit: "mm", group: "Drawer construction" },
  { key: "drawerFrontBackMinHeight", label: "Minimum drawer front/back height", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxMinWidth", label: "Minimum drawer box width", unit: "mm", group: "Drawer construction" },
  { key: "drawerBoxMinDepth", label: "Minimum drawer box depth", unit: "mm", group: "Drawer construction" },
  { key: "drawerGrooveMinLength", label: "Minimum drawer groove length", unit: "mm", group: "Drawer construction" },
  { key: "drawerBottomWidthExtra", label: "Drawer bottom width extra", unit: "mm", group: "Drawer construction" },
  { key: "drawerCornerHoleOffset", label: "Drawer connector hole inset", unit: "mm", group: "Drawer construction" },
  { key: "drawerCornerHoleDiameter", label: "Drawer connector hole diameter", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomWidthDeduct", label: "Kitchen drawer bottom width deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackWidthDeduct", label: "Kitchen drawer back width deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerHiddenExtra", label: "Kitchen hidden drawer extra width deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomDepthDeduct", label: "Kitchen drawer bottom depth deduction", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerMinWidth", label: "Minimum kitchen drawer width", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerMinDepth", label: "Minimum kitchen drawer depth", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomThicknessRatio", label: "Kitchen drawer bottom thickness ratio", unit: "ratio", group: "Drawer construction" },
  { key: "kitchenDrawerBoxThk", label: "Kitchen drawer box thickness", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBottomYOffset", label: "Kitchen drawer bottom vertical position", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackMaxHeight", label: "Maximum kitchen drawer back height", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackYOffset", label: "Kitchen drawer back vertical position", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackInset", label: "Kitchen drawer back depth inset", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackHeightThreshold", label: "Kitchen drawer back height threshold", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackHeightShort", label: "Kitchen drawer back height below threshold", unit: "mm", group: "Drawer construction" },
  { key: "kitchenDrawerBackHeightTall", label: "Kitchen drawer back height above threshold", unit: "mm", group: "Drawer construction" },
  { key: "dividerDeduct", label: "Vertical divider height deduction", unit: "mm", group: "Construction" },
  { key: "shelfGapMin", label: "Shelf gap minimum", unit: "mm", group: "Shelf system" },
  { key: "shelfGapMax", label: "Shelf gap maximum", unit: "mm", group: "Shelf system" },
  { key: "shelfGapTarget", label: "Shelf gap target", unit: "mm", group: "Shelf system" },
  { key: "shelfIncrease", label: "Shelf width shaving", unit: "mm", group: "Shelf system" },
  { key: "shelfFrontSetback", label: "Shelf front setback", unit: "mm", group: "Shelf system" },
  { key: "shelfHoleCenter", label: "Pin column offset from edges", unit: "mm", group: "Shelf system" },
  { key: "shelfHoleSpacing", label: "Pin hole spacing", unit: "mm", group: "Shelf system" },
  { key: "shelfHolesPerSide", label: "Pin holes per shelf position", unit: "n", group: "Shelf system" },
  { key: "kickHeight", label: "Toe kick height", unit: "mm", group: "Construction" },
  { key: "kickDepth", label: "Toe kick recess depth", unit: "mm", group: "Construction" },
  { key: "doorGap", label: "Front reveal gap", unit: "mm", group: "Construction" },
  { key: "sheetMargin", label: "Sheet edge margin", unit: "mm", group: "Nesting" },
  { key: "partClearance", label: "Part clearance (kerf)", unit: "mm", group: "Nesting" },
  { key: "maxSheets", label: "Max sheets per material", unit: "n", group: "Nesting" },
  { key: "timeBudget", label: "Optimizer time budget", unit: "s/group", group: "Nesting" },
  { key: "sheetFullThreshold", label: "Sheet full threshold (0\u20131)", unit: "ratio", group: "Nesting" },
  { key: "minOffcut", label: "Min offcut dimension", unit: "mm", group: "Nesting" },
  { key: "bomWastePct", label: "BOM waste / loss allowance (net \u2192 order qty)", unit: "%", group: "BOM" }
];
function validateSettings(settings) {
  const issues = [];
  const machineProfileIds = /* @__PURE__ */ new Set();
  for (const profile2 of settings.machineProfiles ?? []) {
    const usesImportedTdb = profile2.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID;
    let hasUnsetTdbMachineData = false;
    if (!profile2.id || machineProfileIds.has(profile2.id)) {
      issues.push({ level: "error", message: "Machine/tool profile ids must be present and unique." });
    }
    machineProfileIds.add(profile2.id);
    if (!profile2.name.trim()) issues.push({ level: "error", message: "Machine/tool profile names cannot be empty." });
    for (const [label, value] of [
      ["tool diameter", profile2.toolDiameter],
      ["maximum step-down", profile2.maxStepDown],
      ["cutting feed", profile2.feedRate],
      ["plunge feed", profile2.plungeRate],
      ["rapid feed", profile2.rapidRate]
    ]) {
      if (!Number.isFinite(value) || value <= 0) {
        const unsetTdbValue = usesImportedTdb && label !== "tool diameter" && Number.isFinite(value) && value === 0;
        if (unsetTdbValue) hasUnsetTdbMachineData = true;
        else issues.push({ level: "error", message: `${profile2.name}: ${label} must be a finite value greater than zero.` });
      }
    }
    if (!Number.isFinite(profile2.spindleSpeed) || profile2.spindleSpeed < 0 || profile2.spindleSpeedConfigured && profile2.spindleSpeed <= 0) {
      issues.push({ level: "error", message: `${profile2.name}: spindle speed must be a finite, non-negative value.` });
    }
    if (profile2.tools.length !== 12 || new Set(profile2.tools.map((tool) => tool.toolNumber)).size !== 12) {
      issues.push({ level: "error", message: `${profile2.name}: configure all twelve unique tool slots (T1\u2013T12).` });
    }
    for (const tool of profile2.tools) {
      if (!Number.isInteger(tool.toolNumber) || tool.toolNumber < 1 || tool.toolNumber > 12) {
        issues.push({ level: "error", message: `${profile2.name}: tool numbers must be from T1 to T12.` });
      }
      if (tool.enabled && !tool.name.trim()) issues.push({ level: "error", message: `${profile2.name}: enabled T${tool.toolNumber} needs a name.` });
      if (tool.enabled) {
        for (const [label, value] of [
          ["diameter", tool.diameter],
          ["maximum step-down", tool.maxStepDown],
          ["spindle speed", tool.spindleSpeed],
          ["cut feed", tool.feedRate],
          ["plunge feed", tool.plungeRate]
        ]) {
          if (!Number.isFinite(value) || value <= 0) {
            const unsetTdbValue = usesImportedTdb && label !== "diameter" && Number.isFinite(value) && value === 0;
            if (unsetTdbValue) hasUnsetTdbMachineData = true;
            else issues.push({ level: "error", message: `${profile2.name} T${tool.toolNumber}: ${label} must be a finite value greater than zero.` });
          }
        }
        if (!Number.isFinite(tool.stepOverPercent) || tool.stepOverPercent <= 0 || tool.stepOverPercent > 100) {
          issues.push({ level: "error", message: `${profile2.name} T${tool.toolNumber}: stepover must be greater than zero and at most 100% of cutter diameter.` });
        }
      }
    }
    if (hasUnsetTdbMachineData) {
      issues.push({
        level: "warning",
        message: `${profile2.name}: some tool feeds or the rapid rate are still unset; confirm them from the machine before CNC export.`
      });
    }
    if (!profile2.tools.some((tool) => tool.toolNumber === profile2.activeCutToolNumber && tool.enabled && tool.kind === "router")) {
      issues.push({ level: "error", message: `${profile2.name}: active cutting tool must be an enabled router tool.` });
    }
    if (profile2.activeDrillToolNumber !== 0 && !profile2.tools.some((tool) => tool.toolNumber === profile2.activeDrillToolNumber && tool.enabled && tool.kind === "drill")) {
      issues.push({ level: "error", message: `${profile2.name}: active drill tool must be enabled and configured as a drill.` });
    }
  }
  if (!(settings.machineProfiles ?? []).some((profile2) => profile2.id === settings.activeMachineProfileId)) {
    issues.push({ level: "error", message: "Select a valid active machine/tool profile." });
  }
  for (const meta of SETTINGS_META) {
    const value = settings[meta.key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      issues.push({ level: "error", message: `${meta.label} must be a finite number.` });
    } else if (value < 0) {
      issues.push({ level: "error", message: `${meta.label} cannot be negative.` });
    }
  }
  if (settings.sheetFullThreshold < 0 || settings.sheetFullThreshold > 1) {
    issues.push({ level: "error", message: "Sheet full threshold must be between 0 and 1." });
  }
  if (settings.shelfGapMin > settings.shelfGapMax) {
    issues.push({ level: "error", message: "Minimum shelf gap cannot exceed maximum shelf gap." });
  }
  if (settings.shelfGapTarget < settings.shelfGapMin || settings.shelfGapTarget > settings.shelfGapMax) {
    issues.push({ level: "warning", message: "Shelf gap target is outside the configured minimum/maximum range." });
  }
  for (const lengthCm of AVAILABLE_DRAWER_DEPTHS) {
    const key = String(lengthCm);
    const pattern = settings.slideHolePatterns?.[key];
    if (!Array.isArray(pattern) || pattern.length === 0) {
      issues.push({ level: "warning", message: `${lengthCm * 10}mm slide has no Settings hole pattern; drilling will use its geometric fallback.` });
      continue;
    }
    const invalid = pattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= lengthCm * 10);
    if (invalid.length) {
      issues.push({ level: "error", message: `${lengthCm * 10}mm slide hole positions must be positive and less than the slide length (${invalid.join(", ")}mm are invalid).` });
    }
    if (new Set(pattern).size !== pattern.length) {
      issues.push({ level: "error", message: `${lengthCm * 10}mm slide hole pattern contains duplicate positions.` });
    }
  }
  const kitchenPattern = settings.slideHolePatterns?.kitchen ?? [];
  const invalidKitchen = kitchenPattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= 500);
  if (invalidKitchen.length) {
    issues.push({ level: "error", message: `Kitchen slide hole positions must be positive and less than 500mm (${invalidKitchen.join(", ")}mm are invalid).` });
  }
  if (new Set(kitchenPattern).size !== kitchenPattern.length) {
    issues.push({ level: "error", message: "Kitchen slide hole pattern contains duplicate positions." });
  }
  return issues;
}

// src/lib/cutoutChecks.ts
function cutoutBounds(cutout) {
  if (cutout.shape === "circle") {
    const radius = (cutout.diameter ?? 0) / 2;
    return { left: cutout.x - radius, right: cutout.x + radius, bottom: cutout.y - radius, top: cutout.y + radius };
  }
  return {
    left: cutout.x,
    right: cutout.x + (cutout.width ?? 0),
    bottom: cutout.y,
    top: cutout.y + (cutout.height ?? 0)
  };
}
function overlaps(a, b) {
  return a.left < b.right - 0.01 && a.right > b.left + 0.01 && a.bottom < b.top - 0.01 && a.top > b.bottom + 0.01;
}
function circleIntersectsBounds(circle, bounds) {
  const nearestX = Math.max(bounds.left, Math.min(circle.x, bounds.right));
  const nearestY = Math.max(bounds.bottom, Math.min(circle.y, bounds.top));
  return Math.hypot(circle.x - nearestX, circle.y - nearestY) < circle.radius - 0.01;
}
function cutoutIntersectsHole(cutout, hole) {
  const holeCircle = { x: hole.x, y: hole.y, radius: hole.dia / 2 };
  if (cutout.shape === "circle") {
    return Math.hypot(cutout.x - holeCircle.x, cutout.y - holeCircle.y) < (cutout.diameter ?? 0) / 2 + holeCircle.radius - 0.01;
  }
  return circleIntersectsBounds(holeCircle, cutoutBounds(cutout));
}
function grooveBounds(groove) {
  return {
    left: Math.min(groove.x1, groove.x2),
    right: Math.max(groove.x1, groove.x2),
    bottom: Math.min(groove.y1, groove.y2),
    top: Math.max(groove.y1, groove.y2)
  };
}
function pointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function cutoutFitsPolygon(cutout, outline) {
  if (outline.length < 3) return false;
  if (cutout.shape === "circle") {
    const radius = (cutout.diameter ?? 0) / 2;
    return pointInPolygon(cutout.x, cutout.y, outline) && outline.every(([x, y], i) => {
      const [nx, ny] = outline[(i + 1) % outline.length];
      return distanceToSegment(cutout.x, cutout.y, x, y, nx, ny) >= radius - 0.01;
    });
  }
  const bounds = cutoutBounds(cutout);
  const corners = [
    [bounds.left, bounds.bottom],
    [bounds.right, bounds.bottom],
    [bounds.right, bounds.top],
    [bounds.left, bounds.top]
  ];
  if (!corners.every(([x, y]) => pointInPolygon(x, y, outline))) return false;
  const intersects = (a, b, c, d) => {
    const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const abC = cross(a, b, c);
    const abD = cross(a, b, d);
    const cdA = cross(c, d, a);
    const cdB = cross(c, d, b);
    return abC * abD < -0.01 && cdA * cdB < -0.01;
  };
  for (let i = 0; i < outline.length; i++) {
    const edgeA = outline[i];
    const edgeB = outline[(i + 1) % outline.length];
    if (corners.some((corner, j) => intersects(corner, corners[(j + 1) % corners.length], edgeA, edgeB))) return false;
  }
  return true;
}
function cutoutGeometryIssues(part) {
  const cutouts = part.cutouts ?? [];
  const issues = [];
  for (let i = 0; i < cutouts.length; i++) {
    const cutout = cutouts[i];
    const name = cutout.label || cutout.id;
    if (part.shape === "poly" && !cutoutFitsPolygon(cutout, part.outline)) {
      issues.push(`Cutout "${name}" does not fit entirely within the shaped panel outline.`);
    }
    for (const hole of part.holes) {
      if (cutoutIntersectsHole(cutout, hole)) {
        issues.push(`Cutout "${name}" intersects a ${hole.kind} drilling hole (\xD8${hole.dia}mm).`);
      }
    }
    for (const groove of part.grooves) {
      if (overlaps(cutoutBounds(cutout), grooveBounds(groove))) {
        issues.push(`Cutout "${name}" intersects a ${groove.kind === "slot" ? "slot" : "groove"}.`);
      }
    }
    for (let j = i + 1; j < cutouts.length; j++) {
      const other = cutouts[j];
      let intersects;
      if (cutout.shape === "circle" && other.shape === "circle") {
        intersects = Math.hypot(cutout.x - other.x, cutout.y - other.y) < ((cutout.diameter ?? 0) + (other.diameter ?? 0)) / 2 - 0.01;
      } else if (cutout.shape === "circle") {
        intersects = circleIntersectsBounds({ x: cutout.x, y: cutout.y, radius: (cutout.diameter ?? 0) / 2 }, cutoutBounds(other));
      } else if (other.shape === "circle") {
        intersects = circleIntersectsBounds({ x: other.x, y: other.y, radius: (other.diameter ?? 0) / 2 }, cutoutBounds(cutout));
      } else {
        intersects = overlaps(cutoutBounds(cutout), cutoutBounds(other));
      }
      if (intersects) issues.push(`Cutouts "${name}" and "${other.label || other.id}" overlap.`);
    }
  }
  return issues;
}

// src/lib/toolpath.ts
function toolpathGeometrySignature(part) {
  return JSON.stringify({
    w: part.w,
    h: part.h,
    thickness: part.thickness,
    shape: part.shape,
    outline: part.outline,
    holes: part.holes.map(({ x, y, dia, depth, kind }) => ({ x, y, dia, depth, kind })),
    grooves: part.grooves.map(({ x1, y1, x2, y2, width, kind }) => ({ x1, y1, x2, y2, width, kind })),
    cutouts: (part.cutouts ?? []).map(({ shape, x, y, width, height, diameter }) => ({ shape, x, y, width, height, diameter }))
  });
}
function relativeDifferencePercent(actual, reference) {
  if (!Number.isFinite(actual) || !Number.isFinite(reference) || reference <= 0) return null;
  return (actual - reference) / reference * 100;
}
var distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function stepoverPercent(tool) {
  return Number.isFinite(tool.stepOverPercent) && tool.stepOverPercent > 0 ? Math.min(tool.stepOverPercent, 100) : 40;
}
function selectedTool(profile2, toolNumber, kind) {
  const tool = profile2.tools?.find((candidate) => candidate.toolNumber === toolNumber && candidate.enabled && candidate.kind === kind) ?? profile2.tools?.find((candidate) => candidate.enabled && candidate.kind === kind);
  if (tool) return tool;
  return {
    toolNumber,
    name: kind === "drill" ? "Drill" : "Router tool",
    kind,
    enabled: true,
    diameter: profile2.toolDiameter,
    maxStepDown: profile2.maxStepDown,
    stepOverPercent: 40,
    spindleSpeed: profile2.spindleSpeed,
    feedRate: profile2.feedRate,
    plungeRate: profile2.plungeRate
  };
}
function toolAssignments(input, drillToolDiameter) {
  if (typeof input === "number") {
    const profile2 = {
      id: "legacy",
      name: "Legacy tool",
      controller: "grbl",
      spindleSpeed: 0,
      spindleSpeedConfigured: false,
      toolDiameter: input,
      maxStepDown: 3,
      feedRate: 2400,
      plungeRate: 600,
      rapidRate: 6e3,
      tools: [],
      activeCutToolNumber: 1,
      activeDrillToolNumber: 2
    };
    return {
      profile: profile2,
      cutTool: selectedTool(profile2, 1, "router"),
      drillTool: { ...selectedTool(profile2, 2, "router"), diameter: drillToolDiameter ?? input }
    };
  }
  const atcCutTool = input.operationToolingId === ATC_OPERATION_TOOLING_RULES_ID ? input.tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER) : void 0;
  return {
    profile: input,
    cutTool: atcCutTool ?? selectedTool(input, input.activeCutToolNumber, "router"),
    drillTool: input.activeDrillToolNumber === 0 ? selectedTool(input, input.activeCutToolNumber, "router") : selectedTool(input, input.activeDrillToolNumber, "drill")
  };
}
function offsetPolygon(points, offset) {
  if (points.length < 3 || !points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))) return null;
  const area = points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0) / 2;
  if (Math.abs(area) < 0.01) return null;
  const orientation = area > 0 ? 1 : -1;
  const edges = points.map((point, index) => {
    const next = points[(index + 1) % points.length];
    const dx = next[0] - point[0];
    const dy = next[1] - point[1];
    const length = Math.hypot(dx, dy);
    if (length < 0.01) return null;
    const nx = orientation * dy / length;
    const ny = -orientation * dx / length;
    return { point: [point[0] + nx * offset, point[1] + ny * offset], dx, dy };
  });
  if (edges.some((edge) => edge === null)) return null;
  const output = [];
  for (let i = 0; i < edges.length; i++) {
    const previous = edges[(i + edges.length - 1) % edges.length];
    const current = edges[i];
    const determinant = previous.dx * current.dy - previous.dy * current.dx;
    if (Math.abs(determinant) < 1e-8) return null;
    const qx = current.point[0] - previous.point[0];
    const qy = current.point[1] - previous.point[1];
    const t = (qx * current.dy - qy * current.dx) / determinant;
    output.push([previous.point[0] + t * previous.dx, previous.point[1] + t * previous.dy]);
  }
  return output;
}
function rectanglePath(x, y, width, height, offset) {
  if (![x, y, width, height, offset].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  const w = width + offset * 2;
  const h = height + offset * 2;
  if (w <= 0 || h <= 0) return null;
  return [[x - offset, y - offset], [x + width + offset, y - offset], [x + width + offset, y + height + offset], [x - offset, y + height + offset]];
}
function pathsForGroove(part, grooveIndex, toolRadius, stepOverPercent) {
  const groove = part.grooves[grooveIndex];
  const horizontal = Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
  const toolDiameter = toolRadius * 2;
  if (groove.width < toolDiameter) return [];
  const laneSpacing = toolDiameter * Math.min(stepOverPercent, 100) / 100;
  const passCount = Math.max(1, Math.ceil((groove.width - toolDiameter) / laneSpacing) + 1);
  const lineOffsets = Array.from(
    { length: passCount },
    (_, index) => passCount === 1 ? 0 : -groove.width / 2 + toolRadius + index * (groove.width - toolDiameter) / (passCount - 1)
  );
  if (horizontal) {
    const left = Math.min(groove.x1, groove.x2) + toolRadius;
    const right = Math.max(groove.x1, groove.x2) - toolRadius;
    const centerY = (groove.y1 + groove.y2) / 2;
    return right > left ? lineOffsets.map((offset, index) => ({
      id: `groove-${grooveIndex}-pass-${index + 1}`,
      kind: "groove",
      points: [[left, centerY + offset], [right, centerY + offset]],
      closed: false
    })) : [];
  }
  const bottom = Math.min(groove.y1, groove.y2) + toolRadius;
  const top = Math.max(groove.y1, groove.y2) - toolRadius;
  const centerX = (groove.x1 + groove.x2) / 2;
  return top > bottom ? lineOffsets.map((offset, index) => ({
    id: `groove-${grooveIndex}-pass-${index + 1}`,
    kind: "groove",
    points: [[centerX + offset, bottom], [centerX + offset, top]],
    closed: false
  })) : [];
}
function generateToolpaths(part, toolInput, drillToolDiameter) {
  const { cutTool, drillTool } = toolAssignments(toolInput, drillToolDiameter);
  const toolDiameter = cutTool.diameter;
  if (!Number.isFinite(toolDiameter) || toolDiameter <= 0 || !Number.isFinite(drillTool.diameter) || drillTool.diameter <= 0) return [];
  const atcTooling = typeof toolInput !== "number" && toolInput.operationToolingId === ATC_OPERATION_TOOLING_RULES_ID;
  const t3ClearTool = atcTooling ? toolInput.tools.find((tool) => tool.toolNumber === ATC_T3_LINEAR_CLEAR_TOOL_NUMBER) : void 0;
  const t4CutTool = atcTooling ? toolInput.tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER) : void 0;
  const radius = toolDiameter / 2;
  const boundary = part.shape === "poly" && part.outline.length >= 3 ? offsetPolygon(part.outline, radius) : rectanglePath(0, 0, part.w, part.h, radius);
  const paths = [];
  if (boundary) paths.push({ id: "part-profile", kind: "profile", points: boundary, closed: true, toolNumber: cutTool.toolNumber, toolDiameter });
  for (const cutout of part.cutouts ?? []) {
    if (cutout.shape === "circle") {
      const pathRadius = (cutout.diameter ?? 0) / 2 - radius;
      if (pathRadius > 0) paths.push({ id: `cutout-${cutout.id}`, kind: "cutout", center: [cutout.x, cutout.y], radius: pathRadius, closed: true, toolNumber: cutTool.toolNumber, toolDiameter });
    } else {
      const points = rectanglePath(cutout.x, cutout.y, cutout.width ?? 0, cutout.height ?? 0, -radius);
      if (points) paths.push({ id: `cutout-${cutout.id}`, kind: "cutout", points, closed: true, toolNumber: cutTool.toolNumber, toolDiameter });
    }
  }
  part.holes.forEach((hole, index) => {
    const assignedHoleTool = atcTooling ? t4CutTool ?? cutTool : drillTool.kind === "drill" && Math.abs(hole.dia - drillTool.diameter) <= 0.1 ? drillTool : drillTool.kind === "router" ? drillTool : cutTool;
    const holeDepth = atcTooling && (hole.kind === "shelf" || hole.kind === "slide") ? ATC_SHELF_DRAWER_HOLE_DEPTH : hole.depth;
    if (assignedHoleTool.kind === "drill" && Math.abs(hole.dia - assignedHoleTool.diameter) <= 0.1) {
      paths.push({
        id: `hole-${index}`,
        kind: "hole",
        center: [hole.x, hole.y],
        radius: 0,
        closed: false,
        toolNumber: assignedHoleTool.toolNumber,
        toolDiameter: assignedHoleTool.diameter,
        depth: holeDepth
      });
      return;
    }
    const holeTool = assignedHoleTool;
    const pathRadius = (hole.dia - holeTool.diameter) / 2;
    if (pathRadius > 0) {
      const laneSpacing = holeTool.diameter * stepoverPercent(holeTool) / 100;
      let ring = 1;
      for (let radius2 = pathRadius; radius2 > 0.1; radius2 -= laneSpacing) {
        paths.push({
          id: `hole-${index}-ring-${ring++}`,
          kind: "hole",
          center: [hole.x, hole.y],
          radius: radius2,
          closed: true,
          toolNumber: holeTool.toolNumber,
          toolDiameter: holeTool.diameter,
          depth: holeDepth
        });
      }
      paths.push({
        id: `hole-${index}-center`,
        kind: "hole",
        center: [hole.x, hole.y],
        radius: 0,
        closed: false,
        toolNumber: holeTool.toolNumber,
        toolDiameter: holeTool.diameter,
        depth: holeDepth
      });
    } else {
      paths.push({
        id: `hole-${index}`,
        kind: "hole",
        center: [hole.x, hole.y],
        radius: 0,
        closed: false,
        toolNumber: holeTool.toolNumber,
        toolDiameter: holeTool.diameter,
        depth: holeDepth
      });
    }
  });
  part.grooves.forEach((groove, index) => {
    const grooveTool = atcTooling ? groove.kind === "slot" ? t4CutTool ?? cutTool : t3ClearTool ?? cutTool : cutTool;
    const grooveRadius = grooveTool.diameter / 2;
    paths.push(...pathsForGroove(part, index, grooveRadius, stepoverPercent(grooveTool)).map((path) => ({
      ...path,
      toolNumber: grooveTool.toolNumber,
      toolDiameter: grooveTool.diameter,
      ...atcTooling && groove.kind === "slot" ? { depth: ATC_DRAWER_SLOT_DEPTH } : {},
      ...atcTooling && groove.kind !== "slot" ? { depth: ATC_T3_LINEAR_CLEAR_DEPTH } : {}
    })));
  });
  return paths;
}
function pathLength(path) {
  if (path.center && path.radius != null) return Math.PI * 2 * path.radius;
  const points = path.points ?? [];
  const segments = points.slice(1).reduce((sum, point, index) => sum + distance(points[index], point), 0);
  return segments + (path.closed && points.length > 2 ? distance(points[points.length - 1], points[0]) : 0);
}
function pathBounds(path, expansion) {
  if (path.center && path.radius != null) {
    const radius = path.radius + expansion;
    return { left: path.center[0] - radius, right: path.center[0] + radius, bottom: path.center[1] - radius, top: path.center[1] + radius };
  }
  const points = path.points ?? [];
  if (!points.length) return null;
  return {
    left: Math.min(...points.map(([x]) => x)) - expansion,
    right: Math.max(...points.map(([x]) => x)) + expansion,
    bottom: Math.min(...points.map(([, y]) => y)) - expansion,
    top: Math.max(...points.map(([, y]) => y)) + expansion
  };
}
function pointRectDistance(x, y, rect) {
  return Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.bottom - y, 0, y - rect.top));
}
function segmentsIntersect(a, b, c, d) {
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  return abC * abD < 0 && cdA * cdB < 0;
}
function pointSegmentDistance(point, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared));
  return Math.hypot(point[0] - (a[0] + t * dx), point[1] - (a[1] + t * dy));
}
function segmentRectDistance(a, b, rect) {
  const corners = [[rect.left, rect.bottom], [rect.right, rect.bottom], [rect.right, rect.top], [rect.left, rect.top]];
  if (a[0] >= rect.left && a[0] <= rect.right && a[1] >= rect.bottom && a[1] <= rect.top || b[0] >= rect.left && b[0] <= rect.right && b[1] >= rect.bottom && b[1] <= rect.top || corners.some((corner, index) => segmentsIntersect(a, b, corner, corners[(index + 1) % corners.length]))) return 0;
  return Math.min(
    pointRectDistance(a[0], a[1], rect),
    pointRectDistance(b[0], b[1], rect),
    ...corners.map((corner) => pointSegmentDistance(corner, a, b))
  );
}
function pathHitsClamp(path, clamp, toolRadius) {
  const rect = { left: clamp.x, right: clamp.x + clamp.width, bottom: clamp.y, top: clamp.y + clamp.height };
  if (path.center && path.radius != null) {
    const minDistance = pointRectDistance(path.center[0], path.center[1], rect);
    const maxDistance = Math.max(
      ...[
        [rect.left, rect.bottom],
        [rect.right, rect.bottom],
        [rect.right, rect.top],
        [rect.left, rect.top]
      ].map(([x, y]) => Math.hypot(path.center[0] - x, path.center[1] - y))
    );
    return minDistance <= path.radius + toolRadius && maxDistance >= Math.max(0, path.radius - toolRadius);
  }
  const points = path.points ?? [];
  const segments = points.slice(1).map((point, index) => [points[index], point]);
  if (path.closed && points.length > 2) segments.push([points[points.length - 1], points[0]]);
  return segments.some(([a, b]) => segmentRectDistance(a, b, rect) <= toolRadius);
}
function validateToolpathSetup(part, profile2, setup2, paths = generateToolpaths(part, profile2)) {
  const issues = [];
  for (const message of cutoutGeometryIssues(part)) issues.push({ level: "error", message });
  for (let i = 0; i < part.holes.length; i++) {
    for (let j = i + 1; j < part.holes.length; j++) {
      const a = part.holes[i];
      const b = part.holes[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < (a.dia + b.dia) / 2 - 0.01) {
        issues.push({ level: "error", message: `${a.kind} and ${b.kind} drilling holes overlap; their cutter sweeps collide.` });
      }
    }
    const hole = part.holes[i];
    for (const groove of part.grooves) {
      const bounds = { left: Math.min(groove.x1, groove.x2), right: Math.max(groove.x1, groove.x2), bottom: Math.min(groove.y1, groove.y2), top: Math.max(groove.y1, groove.y2) };
      const nearestX = Math.max(bounds.left, Math.min(hole.x, bounds.right));
      const nearestY = Math.max(bounds.bottom, Math.min(hole.y, bounds.top));
      if (Math.hypot(hole.x - nearestX, hole.y - nearestY) < hole.dia / 2 - 0.01) {
        issues.push({ level: "error", message: `${hole.kind} drilling hole intersects a ${groove.kind === "slot" ? "slot" : "groove"} cutter path.` });
      }
    }
  }
  for (let i = 0; i < part.grooves.length; i++) {
    const a = part.grooves[i];
    const aBounds = { left: Math.min(a.x1, a.x2), right: Math.max(a.x1, a.x2), bottom: Math.min(a.y1, a.y2), top: Math.max(a.y1, a.y2) };
    for (let j = i + 1; j < part.grooves.length; j++) {
      const b = part.grooves[j];
      const bBounds = { left: Math.min(b.x1, b.x2), right: Math.max(b.x1, b.x2), bottom: Math.min(b.y1, b.y2), top: Math.max(b.y1, b.y2) };
      if (aBounds.left < bBounds.right && aBounds.right > bBounds.left && aBounds.bottom < bBounds.top && aBounds.top > bBounds.bottom) {
        issues.push({ level: "error", message: `${a.kind === "slot" ? "Slot" : "Groove"} and ${b.kind === "slot" ? "slot" : "groove"} cutter sweeps intersect.` });
      }
    }
  }
  const { cutTool, drillTool } = toolAssignments(profile2);
  const positiveValues = [
    [`T${cutTool.toolNumber} cutter diameter`, cutTool.diameter],
    [`T${cutTool.toolNumber} maximum step-down`, cutTool.maxStepDown],
    [`T${cutTool.toolNumber} cut feed`, cutTool.feedRate],
    [`T${cutTool.toolNumber} plunge feed`, cutTool.plungeRate],
    [`T${drillTool.toolNumber} drill diameter`, drillTool.diameter],
    [`T${drillTool.toolNumber} drill step-down`, drillTool.maxStepDown],
    [`T${drillTool.toolNumber} drill feed`, drillTool.feedRate],
    [`T${drillTool.toolNumber} drill plunge feed`, drillTool.plungeRate],
    ["rapid rate", profile2.rapidRate],
    ["stock width", setup2.stockWidth],
    ["stock height", setup2.stockHeight],
    ["stock thickness", setup2.stockThickness],
    ["safe Z", setup2.safeZ]
  ];
  for (const [label, value] of positiveValues) {
    if (!Number.isFinite(value) || value <= 0) issues.push({ level: "error", message: `${label} must be a finite value greater than zero.` });
  }
  const toolNumbersUsed = new Set(paths.map((path) => path.toolNumber));
  for (const toolNumber of toolNumbersUsed) {
    const tool = profile2.tools?.find((candidate) => candidate.toolNumber === toolNumber);
    if (!tool && profile2.tools?.length) {
      issues.push({ level: "error", message: `T${toolNumber} is assigned to a toolpath but is missing from the machine profile.` });
      continue;
    }
    if (!tool) continue;
    if (!tool.enabled) issues.push({ level: "error", message: `T${toolNumber} is assigned to a toolpath but is disabled in the machine profile.` });
    if ([tool.diameter, tool.maxStepDown, tool.feedRate, tool.plungeRate].some((value) => !Number.isFinite(value) || value <= 0)) {
      issues.push({ level: "error", message: `T${toolNumber} must have positive finite diameter, step-down, cutting feed, and plunge feed values.` });
    }
    const spindleSpeed = tool.spindleSpeed > 0 ? tool.spindleSpeed : profile2.spindleSpeedConfigured ? profile2.spindleSpeed : 0;
    if (!Number.isFinite(spindleSpeed) || spindleSpeed <= 0) {
      issues.push({ level: "error", message: `T${toolNumber} must have a positive finite spindle RPM from its TDB record or machine profile.` });
    }
    if (!Number.isFinite(tool.stepOverPercent) || tool.stepOverPercent <= 0 || tool.stepOverPercent > 100) {
      issues.push({ level: "error", message: `T${toolNumber} stepover must be greater than zero and at most 100% of cutter diameter.` });
    }
  }
  for (const path of paths) {
    if (path.depth != null && (!Number.isFinite(path.depth) || path.depth <= 0 || path.depth > part.thickness)) {
      issues.push({ level: "error", message: `${path.kind} toolpath depth must be greater than zero and no deeper than the part thickness (${part.thickness}mm).` });
    }
  }
  if (setup2.stockThickness + 0.01 < part.thickness) {
    issues.push({ level: "error", message: `Stock thickness (${setup2.stockThickness}mm) is less than the part cutting depth (${part.thickness}mm).` });
  }
  if (!paths.some((path) => path.kind === "profile")) {
    issues.push({ level: "error", message: "The part outline cannot be offset into a valid cutter path." });
  }
  part.holes.forEach((hole, holeIndex) => {
    const holePaths = paths.filter((path) => path.id === `hole-${holeIndex}` || path.id.startsWith(`hole-${holeIndex}-`));
    const pathTool = holePaths.length ? profile2.tools?.find((tool) => tool.toolNumber === holePaths[0].toolNumber) : void 0;
    const holeTool = pathTool ?? (drillTool.kind === "drill" ? drillTool : cutTool);
    if (holeTool.kind === "drill") {
      if (holeTool.diameter > hole.dia) issues.push({ level: "error", message: `T${holeTool.toolNumber} drill \xD8${holeTool.diameter}mm is larger than the ${hole.kind} hole \xD8${hole.dia}mm.` });
      else if (Math.abs(hole.dia - holeTool.diameter) > 0.1) issues.push({ level: "warning", message: `${hole.kind} hole \xD8${hole.dia}mm differs from T${holeTool.toolNumber} drill \xD8${holeTool.diameter}mm; check the intended drilling strategy.` });
    } else if (holeTool.diameter >= hole.dia) {
      issues.push({ level: "error", message: `T${holeTool.toolNumber} router \xD8${holeTool.diameter}mm cannot clear the ${hole.kind} hole \xD8${hole.dia}mm.` });
    }
    if (holePaths.some((path) => path.depth != null && path.depth > part.thickness)) {
      issues.push({ level: "error", message: `The ${hole.kind} hole depth exceeds the part thickness.` });
    }
  });
  (part.cutouts ?? []).forEach((cutout) => {
    const tooSmall = cutout.shape === "circle" ? (cutout.diameter ?? 0) <= cutTool.diameter : Math.min(cutout.width ?? 0, cutout.height ?? 0) <= cutTool.diameter;
    if (tooSmall) issues.push({ level: "error", message: `Cutout "${cutout.label || cutout.id}" is too small for T${cutTool.toolNumber} (\xD8${cutTool.diameter}mm).` });
  });
  part.grooves.forEach((groove, index) => {
    const groovePath = paths.find((path) => path.id.startsWith(`groove-${index}-`));
    const grooveTool = groovePath ? profile2.tools?.find((tool2) => tool2.toolNumber === groovePath.toolNumber) : void 0;
    const tool = grooveTool ?? cutTool;
    if (groove.width < tool.diameter) issues.push({ level: "error", message: `${groove.kind === "slot" ? "Slot" : "Groove"} width ${groove.width}mm is smaller than T${tool.toolNumber} (\xD8${tool.diameter}mm).` });
  });
  const stockLeft = (part.w - setup2.stockWidth) / 2;
  const stockBottom = (part.h - setup2.stockHeight) / 2;
  for (const path of paths) {
    const swept = pathBounds(path, path.toolDiameter / 2);
    if (swept && (swept.left < stockLeft - 0.01 || swept.right > stockLeft + setup2.stockWidth + 0.01 || swept.bottom < stockBottom - 0.01 || swept.top > stockBottom + setup2.stockHeight + 0.01)) {
      issues.push({ level: "error", message: `The ${path.kind} cutter path does not fit inside the configured stock.` });
      break;
    }
    if (!swept) continue;
    for (const clamp of setup2.clamps) {
      if (![clamp.x, clamp.y, clamp.width, clamp.height].every(Number.isFinite) || clamp.width <= 0 || clamp.height <= 0) {
        issues.push({ level: "error", message: "Clamp zones must have finite coordinates and positive width/height." });
        break;
      }
      const clampRight = clamp.x + clamp.width;
      const clampTop = clamp.y + clamp.height;
      if (clamp.x < stockLeft || clamp.y < stockBottom || clampRight > stockLeft + setup2.stockWidth || clampTop > stockBottom + setup2.stockHeight) {
        issues.push({ level: "warning", message: `Clamp "${clamp.id}" extends outside the configured stock area.` });
      }
      if (pathHitsClamp(path, clamp, path.toolDiameter / 2)) {
        issues.push({ level: "error", message: `T${path.toolNumber} ${path.kind} cutter sweep may hit clamp "${clamp.id}".` });
      }
    }
  }
  return issues;
}
function estimatePartToolpath(part, profile2) {
  const { cutTool, drillTool } = toolAssignments(profile2);
  const paths = generateToolpaths(part, profile2);
  const toolForPath = (path) => profile2.tools.find((tool) => tool.toolNumber === path.toolNumber) ?? (path.toolNumber === drillTool.toolNumber ? drillTool : cutTool);
  const depthForPath = (path) => path.depth ?? (path.kind === "hole" ? part.holes[Number(path.id.slice("hole-".length).split("-")[0])]?.depth ?? 0 : part.thickness);
  const passesForPath = (path) => Math.max(1, Math.ceil(depthForPath(path) / toolForPath(path).maxStepDown));
  const cuttingDistanceMm = paths.reduce((sum, path) => sum + pathLength(path) * passesForPath(path), 0) * part.qty;
  const plungeDistanceMm = paths.reduce((sum, path) => sum + (path.kind === "hole" && path.radius === 0 ? depthForPath(path) * passesForPath(path) : 0), 0) * part.qty;
  const operationCount = paths.length;
  const rapidDistanceMm = Math.max(0, operationCount - 1) * Math.hypot(part.w, part.h) * part.qty;
  const cuttingSeconds = paths.reduce((sum, path) => {
    const tool = toolForPath(path);
    return sum + pathLength(path) * passesForPath(path) * part.qty / tool.feedRate * 60;
  }, 0);
  const plungeSeconds = paths.reduce((sum, path) => {
    if (path.kind !== "hole" || path.radius !== 0) return sum;
    const tool = toolForPath(path);
    return sum + depthForPath(path) * passesForPath(path) * part.qty / tool.plungeRate * 60;
  }, 0);
  const rapidSeconds = rapidDistanceMm / profile2.rapidRate * 60;
  const passes = paths.reduce((sum, path) => sum + passesForPath(path), 0) * part.qty;
  return { cuttingDistanceMm, plungeDistanceMm, rapidDistanceMm, estimatedSeconds: cuttingSeconds + plungeSeconds + rapidSeconds, passes };
}

// tests/toolpath.validation.test.ts
var profile = {
  ...DEFAULT_SETTINGS.machineProfiles[0],
  operationToolingId: void 0,
  activeCutToolNumber: 1,
  activeDrillToolNumber: 2,
  toolDiameter: 4,
  maxStepDown: 6,
  feedRate: 1e3,
  plungeRate: 300,
  rapidRate: 3e3,
  tools: DEFAULT_SETTINGS.machineProfiles[0].tools.map((tool) => tool.toolNumber === 1 ? { ...tool, enabled: true, diameter: 4, maxStepDown: 6, feedRate: 1e3, plungeRate: 300 } : tool.toolNumber === 2 ? { ...tool, kind: "drill", enabled: true, diameter: 4.9, maxStepDown: 3, feedRate: 1200, plungeRate: 400 } : tool)
};
function fixture(overrides = {}) {
  return {
    cabId: "validation",
    cabName: "Validation fixtures",
    name: "Panel",
    w: 100,
    h: 50,
    qty: 1,
    material: "plywood",
    thickness: 12,
    band: {},
    holes: [],
    grooves: [],
    cutouts: [],
    shape: "rect",
    outline: [],
    grain: false,
    note: "",
    ...overrides
  };
}
var plainPanel = fixture();
var plainPaths = generateToolpaths(plainPanel, profile.toolDiameter);
assert.equal(plainPaths.length, 1, "plain rectangular panel generates one profile path");
assert.deepEqual(plainPaths[0].points, [[-2, -2], [102, -2], [102, 52], [-2, 52]], "rectangular perimeter includes outside tool radius");
assert.equal(estimatePartToolpath(plainPanel, profile).cuttingDistanceMm, 632, "estimated path length is perimeter times depth passes");
var opsPanel = fixture({
  holes: [{ x: 20, y: 20, dia: 12, depth: 8, kind: "shelf" }],
  grooves: [{ x1: 20, y1: 35, x2: 80, y2: 35, width: 8, kind: "slot" }],
  cutouts: [
    { id: "round", shape: "circle", x: 70, y: 20, diameter: 20 },
    { id: "square", shape: "rect", x: 40, y: 10, width: 20, height: 15 }
  ]
});
var opPaths = generateToolpaths(opsPanel, profile.toolDiameter);
assert.deepEqual(
  opPaths.map((path) => path.kind),
  ["profile", "cutout", "cutout", "hole", "hole", "hole", "hole", "groove", "groove", "groove", "groove"],
  "area-clear holes and wide grooves receive parallel paths at the configured 40% stepover"
);
assert.equal(opPaths.find((path) => path.id === "cutout-round")?.radius, 8, "round cutout centerline radius is compensated");
assert.deepEqual(opPaths.find((path) => path.id === "cutout-square")?.points?.[0], [42, 12], "rectangular cutout path offsets inward");
assert.ok(
  opPaths.filter((path) => path.id.startsWith("hole-0-ring-")).map((path) => path.radius).every((radius, index) => radius != null && Math.abs(radius - [4, 2.4, 0.8][index]) < 1e-8),
  "concentric pocket lanes are spaced by 40% of the cutter diameter"
);
assert.ok(opPaths.some((path) => path.id === "hole-0-center" && path.radius === 0), "router-bored holes clear the center instead of leaving a plug");
var groovePaths = opPaths.filter((path) => path.kind === "groove");
var grooveStarts = groovePaths.map((path) => path.points?.[0]);
assert.ok(grooveStarts.every((point) => point?.[0] === 22), "slot lanes start with radius compensation");
assert.ok(groovePaths.every((path) => path.points?.[1]?.[0] === 78), "slot lanes end with radius compensation");
assert.ok(
  grooveStarts.slice(1).every((point, index) => point && grooveStarts[index] && point[1] - grooveStarts[index][1] <= 4 * 0.4 + 1e-8),
  "slot lane spacing never exceeds the configured 40% of cutter diameter"
);
var assignedPaths = generateToolpaths(opsPanel, profile);
assert.ok(assignedPaths.filter((path) => path.kind !== "hole").every((path) => path.toolNumber === 1), "router operations use the active T1 cutter");
assert.ok(assignedPaths.filter((path) => path.kind === "hole").every((path) => path.toolNumber === 1), "oversized holes are pocketed with the router tool instead of the smaller drill");
assert.ok(assignedPaths.some((path) => path.id === "hole-0-center"), "router pocket includes a center-clearing pass");
var shelfPinPaths = generateToolpaths(fixture({ holes: [{ x: 20, y: 20, dia: 4.9, depth: 8, kind: "shelf" }] }), profile);
assert.equal(shelfPinPaths.find((path) => path.kind === "hole")?.toolNumber, 2, "matching shelf-pin hole uses the active T2 drill");
assert.equal(shelfPinPaths.find((path) => path.kind === "hole")?.toolDiameter, 4.9, "drill paths carry the configured drill diameter");
assert.equal(shelfPinPaths.find((path) => path.kind === "hole")?.radius, 0, "drill paths represent a plunge point rather than a cutter-center circle");
var shapedPart = fixture({
  shape: "poly",
  outline: [[0, 0], [100, 0], [100, 40], [40, 40], [40, 80], [0, 80]],
  w: 100,
  h: 80
});
var shapedProfile = generateToolpaths(shapedPart, profile.toolDiameter).find((path) => path.kind === "profile");
assert.deepEqual(shapedProfile?.points, [[-2, -2], [102, -2], [102, 42], [42, 42], [42, 82], [-2, 82]], "concave shaped perimeter offsets around inside corners");
var setup = {
  stockWidth: 110,
  stockHeight: 60,
  stockThickness: 12,
  safeZ: 10,
  origin: "bottom-left",
  clamps: []
};
assert.ok(!validateToolpathSetup(plainPanel, profile, setup, plainPaths).some((issue) => issue.message.includes("clamp")), "vacuum hold-down does not require or warn about modeled clamps");
assert.ok(
  validateToolpathSetup(plainPanel, profile, { ...setup, clamps: [{ id: "edge", x: 99, y: 20, width: 5, height: 10 }] }, plainPaths).some((issue) => issue.level === "error" && issue.message.includes('hit clamp "edge"')),
  "cutter sweep detects a clamp in its path"
);
assert.ok(
  !validateToolpathSetup(plainPanel, profile, { ...setup, clamps: [{ id: "clear", x: 45, y: 20, width: 10, height: 10 }] }, plainPaths).some((issue) => issue.message.includes('hit clamp "clear"')),
  "path bounds do not falsely flag a clamp that is inside the panel and clear of the actual edge path"
);
assert.ok(
  validateToolpathSetup(plainPanel, profile, { ...setup, stockWidth: 103 }, plainPaths).some((issue) => issue.level === "error" && issue.message.includes("does not fit inside")),
  "tool radius is included in stock-edge clearance"
);
var signature = toolpathGeometrySignature(opsPanel);
assert.equal(signature, toolpathGeometrySignature({ ...opsPanel, cabName: "Renamed job", cabId: "another-cab" }), "geometry signature ignores cabinet identity and labels");
assert.notEqual(signature, toolpathGeometrySignature({ ...opsPanel, w: opsPanel.w + 1 }), "geometry signature changes when machining dimensions change");
assert.equal(relativeDifferencePercent(110, 100), 10, "CAM comparison reports percent deviation from reference");
assert.equal(relativeDifferencePercent(90, 100), -10, "CAM comparison reports negative deviation from reference");
assert.equal(relativeDifferencePercent(100, 0), null, "CAM comparison handles invalid zero reference");
var record = {
  id: "real-cam-sample",
  jobName: "Imported trusted CAM sample",
  partKey: "validation|Validation fixtures|Panel",
  geometrySignature: signature,
  profileId: profile.id,
  appCutDistanceMm: 1e3,
  appEstimatedSeconds: 100,
  referenceCutDistanceMm: 950,
  referenceSeconds: 120,
  recordedAt: "2026-11-04T00:00:00.000Z"
};
var migrated = migrateSettings({ toolpathValidationRecords: [record] });
assert.deepEqual(migrated.toolpathValidationRecords, [record], "trusted CAM comparison records survive settings migration");
assert.deepEqual(migrateSettings({ bodyThk: 18 }).toolpathValidationRecords, [], "legacy projects receive an empty comparison history");
assert.equal(migrated.machineProfiles[0].tools.length, 12, "default profile provides all twelve numbered tool slots");
assert.equal(migrated.machineProfiles[0].controller, "syntec-atc", "the default CNC post is Syntec ATC only");
assert.equal(migrated.machineProfiles[0].tools[0].name, "End Mill 3mm", "T1 name comes from the ATC TDB");
assert.equal(migrated.machineProfiles[0].tools[1].kind, "router", "T2 stays the TDB router tool, not a fabricated drill");
assert.equal(migrated.machineProfiles[0].tools[1].diameter, 12.7, "T2 diameter comes from the ATC TDB");
assert.equal(migrated.machineProfiles[0].tools[4].kind, "drill", "T5 has the machine-specific screw-drill role while retaining its source record");
assert.equal(migrated.machineProfiles[0].activeDrillToolNumber, 5, "T5 is selected for optional sheet hold-down holes");
assert.equal(migrated.machineProfiles[0].spindleSpeed, 15e3, "default Syntec profile adopts the spindle speed in the tool-edit reference");
assert.equal(migrated.machineProfiles[0].spindleSpeedConfigured, true, "reference spindle RPM is available for the Syntec preset");
var legacyProfile = {
  id: "legacy-machine",
  name: "Legacy machine",
  toolDiameter: 6,
  maxStepDown: 2,
  feedRate: 1800,
  plungeRate: 450,
  rapidRate: 5e3
};
var migratedLegacyProfile = migrateSettings({ machineProfiles: [legacyProfile] }).machineProfiles[0];
assert.deepEqual(
  [migratedLegacyProfile.tools[0].diameter, migratedLegacyProfile.tools[0].maxStepDown, migratedLegacyProfile.tools[0].feedRate, migratedLegacyProfile.tools[0].plungeRate],
  [3, 13, 3600, 2400],
  "legacy profile values are replaced with source TDB geometry and machine rates"
);
assert.equal(migratedLegacyProfile.controller, "syntec-atc", "legacy profiles migrate to the only supported output format");
assert.equal(migratedLegacyProfile.toolLibraryId, "atc-tools-tdb-v1", "migrated profiles use only the ATC TDB tool library");
var legacyRpmProfile = { ...legacyProfile, spindleSpeed: 18e3 };
var migratedUnverifiedRpm = migrateSettings({ machineProfiles: [legacyRpmProfile] }).machineProfiles[0];
assert.equal(migratedUnverifiedRpm.spindleSpeed, 15e3, "legacy estimated RPM is replaced by the spindle speed in the Syntec reference");
var profileWithoutDrill = {
  ...DEFAULT_SETTINGS.machineProfiles[0],
  tools: DEFAULT_SETTINGS.machineProfiles[0].tools.map((tool) => tool.toolNumber === 5 ? { ...tool, kind: "router" } : tool)
};
var repairedProfileSettings = migrateSettings({
  ...DEFAULT_SETTINGS,
  machineProfiles: [profileWithoutDrill],
  activeMachineProfileId: profileWithoutDrill.id
});
assert.equal(repairedProfileSettings.machineProfiles[0].tools[4].kind, "drill", "migration restores T5's machine-specific drill role");
assert.equal(repairedProfileSettings.machineProfiles[0].tools[1].name, "End Mill 12.7 mm", "saved custom tool names are replaced by the TDB definition");
assert.equal(repairedProfileSettings.machineProfiles[0].activeDrillToolNumber, 5, "T5 is selected for machine-specific hold-down drilling");
assert.ok(
  !validateSettings(repairedProfileSettings).some((issue) => issue.message.includes("active drill tool must be enabled")),
  "migrated profiles retain the configured T5 drill role"
);
console.log("PASS toolpath validation fixtures: rectangle, concave profile, cutouts, holes, grooves, stock/clamp clearance, CAM comparison, migration");
