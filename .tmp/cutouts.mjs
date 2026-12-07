var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/lib/atcTools.ts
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
var ATC_TDB_TOOL_LIBRARY_ID, ATC_OPERATION_TOOLING_RULES_ID, ATC_T3_LINEAR_CLEAR_TOOL_NUMBER, ATC_T3_LINEAR_CLEAR_DEPTH, ATC_T4_CUT_TOOL_NUMBER, ATC_T5_CLAMP_DRILL_TOOL_NUMBER, ATC_SHELF_DRAWER_HOLE_DEPTH, ATC_DRAWER_SLOT_DEPTH, ATC_DEFAULT_STEPOVER_PERCENT, ATC_MM_PER_SECOND_TO_MM_PER_MINUTE, ATC_TOOL_LIBRARY;
var init_atcTools = __esm({
  "src/lib/atcTools.ts"() {
    "use strict";
    ATC_TDB_TOOL_LIBRARY_ID = "atc-tools-tdb-v1";
    ATC_OPERATION_TOOLING_RULES_ID = "atc-t3-clear-t4-cut-t5-clamp-drill-v3";
    ATC_T3_LINEAR_CLEAR_TOOL_NUMBER = 3;
    ATC_T3_LINEAR_CLEAR_DEPTH = 8;
    ATC_T4_CUT_TOOL_NUMBER = 4;
    ATC_T5_CLAMP_DRILL_TOOL_NUMBER = 5;
    ATC_SHELF_DRAWER_HOLE_DEPTH = 12;
    ATC_DRAWER_SLOT_DEPTH = 10;
    ATC_DEFAULT_STEPOVER_PERCENT = 40;
    ATC_MM_PER_SECOND_TO_MM_PER_MINUTE = 60;
    ATC_TOOL_LIBRARY = [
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
  }
});

// src/lib/defaults.ts
function defaultMachineTools(toolDiameter = 4, maxStepDown = 3, feedRate = 2400, plungeRate = 600) {
  return Array.from({ length: 12 }, (_, index) => {
    const toolNumber = index + 1;
    if (toolNumber === 1) return { toolNumber, name: "End mill", kind: "router", enabled: true, diameter: toolDiameter, maxStepDown, stepOverPercent: 40, spindleSpeed: 0, feedRate, plungeRate };
    if (toolNumber === 2) return { toolNumber, name: "Drill bit", kind: "drill", enabled: true, diameter: 4.9, maxStepDown: 3, stepOverPercent: 40, spindleSpeed: 0, feedRate: 1200, plungeRate: 400 };
    return { toolNumber, name: "", kind: "router", enabled: false, diameter: 4, maxStepDown: 3, stepOverPercent: 40, spindleSpeed: 0, feedRate: 2400, plungeRate: 600, passDepth: 3 };
  });
}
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
  base.machineProfiles = savedMachineProfiles.filter((profile) => profile && typeof profile.id === "string").map((profile) => {
    const legacySyntecAtcPreset = profile.controller === "syntec-atc" && profile.name === "Syntec ATC \xB7 ATC TOOLS.tdb" && !profile.tools?.some((tool) => typeof tool.sourceDescription === "string" || Number.isFinite(tool.sourceValue));
    const importedAtcToolLibrary = profile.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID || profile.name === "Syntec ATC \xB7 ATC TOOLS.tdb";
    const migrateToTdbTools = !importedAtcToolLibrary;
    const initializeReferenceToolData = !profile.tools?.length || profile.tools.some((tool) => !Number.isFinite(tool.stepOverPercent) || !Number.isFinite(tool.spindleSpeed));
    const initializeAtcTooling = profile.operationToolingId !== ATC_OPERATION_TOOLING_RULES_ID;
    const savedProfileName = typeof profile.name === "string" && profile.name.trim() ? profile.name.trim() : "Machine profile";
    const tools = Array.from({ length: 12 }, (_, index) => {
      const toolNumber = index + 1;
      const savedTool = Array.isArray(profile.tools) ? profile.tools.find((tool) => tool.toolNumber === toolNumber) : void 0;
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
      (tool) => !initializeAtcTooling && tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
    );
    const activeDrillToolNumber = requestedDrillTool?.toolNumber ?? tools.find((tool) => tool.enabled && tool.toolNumber === ATC_T5_CLAMP_DRILL_TOOL_NUMBER)?.toolNumber ?? 0;
    return {
      ...profile,
      id: profile.id || uid(),
      name: migrateToTdbTools && (savedProfileName === "GRBL router" || savedProfileName === "Generic router (estimate only)") ? "Syntec ATC \xB7 ATC TOOLS.tdb" : savedProfileName,
      controller: "syntec-atc",
      toolLibraryId: ATC_TDB_TOOL_LIBRARY_ID,
      operationToolingId: ATC_OPERATION_TOOLING_RULES_ID,
      spindleSpeedConfigured: initializeReferenceToolData ? defaultAtcProfile.spindleSpeedConfigured : !migrateToTdbTools && profile.spindleSpeedConfigured === true,
      spindleSpeed: initializeReferenceToolData ? defaultAtcProfile.spindleSpeed : !migrateToTdbTools && profile.spindleSpeedConfigured === true && Number.isFinite(profile.spindleSpeed) && profile.spindleSpeed > 0 ? profile.spindleSpeed : 0,
      toolDiameter: defaultAtcProfile.toolDiameter,
      maxStepDown: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.maxStepDown) ? profile.maxStepDown : 0,
      feedRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.feedRate) ? profile.feedRate : 0,
      plungeRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.plungeRate) ? profile.plungeRate : 0,
      rapidRate: legacySyntecAtcPreset || migrateToTdbTools ? 0 : Number.isFinite(profile.rapidRate) ? profile.rapidRate : 0,
      tools,
      activeCutToolNumber,
      activeDrillToolNumber
    };
  }).map((profile) => {
    const firstTool = profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
    return {
      ...profile,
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
  for (const profile of base.machineProfiles) {
    let activeCutTool = profile.tools.find(
      (tool) => tool.toolNumber === profile.activeCutToolNumber && tool.enabled && tool.kind === "router"
    );
    if (!activeCutTool) {
      activeCutTool = profile.tools.find((tool) => tool.enabled && tool.kind === "router");
      if (!activeCutTool) {
        activeCutTool = profile.tools.find((tool) => tool.toolNumber === 1);
        const defaultRouter = defaultMachineTools(profile.toolDiameter, profile.maxStepDown, profile.feedRate, profile.plungeRate)[0];
        Object.assign(activeCutTool, defaultRouter);
      }
      profile.activeCutToolNumber = activeCutTool.toolNumber;
    }
    let activeDrillTool = profile.activeDrillToolNumber === 0 ? void 0 : profile.tools.find(
      (tool) => tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill"
    );
    if (profile.activeDrillToolNumber !== 0 && !activeDrillTool) {
      activeDrillTool = profile.tools.find((tool) => tool.toolNumber === 2 && tool.toolNumber !== activeCutTool.toolNumber);
      if (!activeDrillTool) {
        activeDrillTool = profile.tools.find((tool) => tool.toolNumber !== activeCutTool.toolNumber);
      }
      const defaultDrill = defaultMachineTools()[1];
      Object.assign(activeDrillTool, defaultDrill);
      profile.activeDrillToolNumber = activeDrillTool.toolNumber;
    }
    const firstTool = profile.tools.find((tool) => tool.toolNumber === 1);
    profile.toolDiameter = firstTool.diameter;
    profile.maxStepDown = firstTool.maxStepDown;
    profile.feedRate = firstTool.feedRate;
    profile.plungeRate = firstTool.plungeRate;
  }
  if (!base.machineProfiles.length) base.machineProfiles = defaultMachineProfiles();
  if (!base.machineProfiles.some((profile) => profile.id === base.activeMachineProfileId)) {
    base.activeMachineProfileId = base.machineProfiles[0].id;
  }
  base.toolpathValidationRecords = Array.isArray(raw?.toolpathValidationRecords) ? raw.toolpathValidationRecords.filter(
    (record) => !!record && typeof record.id === "string" && typeof record.jobName === "string" && typeof record.partKey === "string" && typeof record.geometrySignature === "string" && typeof record.profileId === "string" && Number.isFinite(record.appCutDistanceMm) && Number.isFinite(record.appEstimatedSeconds) && Number.isFinite(record.referenceCutDistanceMm) && Number.isFinite(record.referenceSeconds) && typeof record.recordedAt === "string"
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
  const domicile = base.drawerProfiles.find((profile) => profile.id === DOMICILE_PROFILE_ID);
  if (domicile) {
    const profilePatternsAreSame = lengthKeys.every((key) => {
      const current = domicile.parametersByLength?.[key]?.holePatternX ?? domicile.holePatterns[key];
      const first = domicile.parametersByLength?.[lengthKeys[0]]?.holePatternX ?? domicile.holePatterns[lengthKeys[0]];
      return JSON.stringify(current) === JSON.stringify(first);
    });
    base.drawerProfiles = base.drawerProfiles.map((profile) => {
      if (profile.id !== DOMICILE_PROFILE_ID) return profile;
      let holePatterns = profile.holePatterns;
      let parametersByLength = profile.parametersByLength ?? {};
      let changed = false;
      for (const cm of AVAILABLE_DRAWER_DEPTHS) {
        const key = String(cm);
        const current = profile.parametersByLength?.[key]?.holePatternX ?? profile.holePatterns[key];
        const untouchedDefault = JSON.stringify(current) === JSON.stringify(DEFAULT_SLIDE_HOLE_PATTERNS[key]) || JSON.stringify(current) === JSON.stringify(PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS[key]);
        const duplicateLegacyPattern = profilePatternsAreSame && JSON.stringify(base.slideHolePatterns[key]) !== JSON.stringify(current);
        if (untouchedDefault && JSON.stringify(current) !== JSON.stringify(base.slideHolePatterns[key]) || duplicateLegacyPattern) {
          if (!changed) holePatterns = { ...profile.holePatterns };
          if (!changed) parametersByLength = { ...parametersByLength };
          holePatterns[key] = [...base.slideHolePatterns[key]];
          parametersByLength[key] = { ...parametersByLength[key] ?? {}, holePatternX: [...base.slideHolePatterns[key]] };
          changed = true;
        }
      }
      return changed ? { ...profile, holePatterns, parametersByLength } : profile;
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
function wastePctOf(S) {
  const v = Number(S?.bomWastePct);
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 10;
}
function getDrawerHolePattern(slideDepthCm) {
  const d = Math.round(slideDepthCm);
  if (DRAWER_HOLE_PATTERNS[d]) return DRAWER_HOLE_PATTERNS[d];
  const lower = [...AVAILABLE_DRAWER_DEPTHS].reverse().find((x) => x <= d);
  return DRAWER_HOLE_PATTERNS[lower ?? AVAILABLE_DRAWER_DEPTHS[0]];
}
function findNearestDrawerDepth(depthMm) {
  const cm = depthMm / 10;
  for (let i = AVAILABLE_DRAWER_DEPTHS.length - 1; i >= 0; i--) if (AVAILABLE_DRAWER_DEPTHS[i] <= cm) return AVAILABLE_DRAWER_DEPTHS[i];
  return AVAILABLE_DRAWER_DEPTHS[0];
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
function validateDrawerProfile(profile) {
  const issues = [];
  for (const lengthCm of profile.lengthsCm) {
    const key = String(lengthCm);
    const maxMm = lengthCm * 10;
    const pattern = profile.parametersByLength?.[key]?.holePatternX ?? profile.holePatterns[key];
    if (!Array.isArray(pattern) || pattern.length === 0) {
      issues.push({ level: "warning", lengthCm, message: `${maxMm}mm slide has no profile hole pattern and will use the project drilling table.` });
      continue;
    }
    const invalid = pattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= maxMm);
    if (invalid.length) {
      issues.push({ level: "error", lengthCm, message: `${maxMm}mm profile hole positions must be positive and below ${maxMm}mm (${invalid.join(", ")}mm are invalid).` });
    }
    if (new Set(pattern).size !== pattern.length) {
      issues.push({ level: "error", lengthCm, message: `${maxMm}mm profile hole pattern contains duplicate positions.` });
    }
    if (pattern.some((position, index) => index > 0 && position <= pattern[index - 1])) {
      issues.push({ level: "warning", lengthCm, message: `${maxMm}mm profile hole positions are not in increasing order.` });
    }
    const depthOffset = profile.parametersByLength?.[key]?.drawerBoxDepthFix ?? profile.boxDepthFixByLength?.[key] ?? profile.boxDepthFix;
    if (depthOffset !== void 0 && depthOffset >= maxMm) {
      issues.push({ level: "warning", lengthCm, message: `${maxMm}mm box depth offset leaves no usable drawer depth.` });
    }
  }
  for (const key of Object.keys(profile.holePatterns)) {
    if (!profile.lengthsCm.includes(Number(key))) {
      issues.push({ level: "warning", message: `Hole pattern for ${Number(key) * 10}mm is stored but that slide length is not enabled in this profile.` });
    }
  }
  return issues;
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
  const pats = lens.map((l) => {
    const key = String(l);
    const pattern = `${l}:${(p.holePatterns[key] ?? []).join(",")}`;
    const back = p.boxBackDeductByLength?.[key];
    const depth = p.boxDepthFixByLength?.[key];
    const legacyDimensions = back === void 0 && depth === void 0 ? "" : `:b${back ?? "-"}:d${depth ?? "-"}`;
    const configured = p.parametersByLength?.[key];
    const parameterDimensions = configured && Object.keys(configured).length ? `:p${JSON.stringify(configured)}` : "";
    return `${pattern}${legacyDimensions}${parameterDimensions}`;
  });
  return `b${p.boxBackDeduct ?? "-"}|d${p.boxDepthFix ?? "-"}|${pats.join("|")}`;
}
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
function defaultRows(type, height, width, S = DEFAULT_SETTINGS) {
  void width;
  const kick = TYPE_META[type].kick ? S.kickHeight : 0;
  const BH = height - kick;
  const shel = (H) => recommendedShelves(H, S);
  if (BH < 300) return [row(Math.max(80, BH), [mkColumn()])];
  switch (type) {
    case "custom":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "doorBase":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)), door: mkDoor("double") })])];
    case "sinkBase":
      return [row(BH, [mkColumn({ door: mkDoor("double") })])];
    case "cooktopBase": {
      const top = Math.round(BH * 0.2);
      const middle = Math.round(BH * 0.34);
      const drawers = [top, middle, BH - top - middle].map((frontHeight) => mkDrawer(frontHeight, { frontMdf: true }));
      return [row(BH, [mkColumn({ drawers })])];
    }
    case "wall":
      return [row(BH, [mkColumn({ shelves: Math.max(2, shel(BH)) })])];
    case "openWall":
      return [row(BH, [mkColumn({ shelves: Math.max(2, shel(BH)) })])];
    case "base": {
      const top = Math.round(BH * 0.22);
      const middle = Math.round(BH * 0.34);
      const bottom2 = BH - top - middle;
      const drawers = [top, middle, bottom2].map((frontHeight) => mkDrawer(frontHeight, { frontMdf: true }));
      return [row(BH, [mkColumn({ drawers })])];
    }
    case "L":
    case "C":
      return [row(BH, [mkColumn({ shelves: Math.max(1, shel(BH)) })])];
    case "tall": {
      const scale = Math.min(1, BH / 1600);
      const drawerHeights = [300, 300, 600].map((v) => Math.round(v * scale));
      const microwaveH = Math.round(1600 * scale) - drawerHeights.reduce((sum, v) => sum + v, 0);
      const zones = [
        row(drawerHeights[0], [mkColumn({ drawers: [mkDrawer(drawerHeights[0], { frontMdf: true })] })]),
        row(drawerHeights[1], [mkColumn({ drawers: [mkDrawer(drawerHeights[1], { frontMdf: true })] })]),
        row(drawerHeights[2], [mkColumn()]),
        row(microwaveH, [mkColumn()])
      ];
      const storageH = BH - drawerHeights.reduce((sum, v) => sum + v, 0) - microwaveH;
      if (storageH > 0) zones.push(row(storageH, [mkColumn({ shelves: shel(storageH) })]));
      return zones;
    }
    case "fridgeHousing": {
      const applianceH = Math.min(1800, BH);
      const storageH = BH - applianceH;
      const zones = [row(applianceH, [mkColumn()])];
      if (storageH > 0) zones.push(row(storageH, [mkColumn({ shelves: shel(storageH) })]));
      return zones;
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
function makeCabinet(type, w, h, d, name, settings2 = DEFAULT_SETTINGS) {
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
    hasFronts: ["base", "tall", "doorBase", "sinkBase", "cooktopBase"].includes(type),
    hasBack: true,
    // New cabinets start with toe kicks OFF, so the first row set must fill the
    // full cabinet height. The Edit tab resizes rows when a kick is enabled.
    rows: defaultRows(type, H, W, { ...settings2, kickHeight: 0 }),
    ...DEFAULT_CUTS
  };
}
function migrateCabinet(c) {
  const legacy = c;
  const cleanCol = (c2) => ({
    ...c2,
    width: Number.isFinite(c2.width) ? c2.width : 0,
    // 0 = flex
    shelves: Math.max(0, Math.round(finite(c2.shelves, 0))),
    drawers: (c2.drawers ?? []).map((d) => ({ ...d, frontHeight: finite(d.frontHeight, 120) }))
  });
  const rows = (legacy.rows ?? []).map((r3) => {
    const base = r3.columns ? r3 : {
      id: r3.id ?? uid(),
      h: r3.h ?? 300,
      columns: [mkColumn({ shelves: r3.shelves ?? 0, door: r3.door ?? null, drawers: r3.drawers ?? [], fixed: r3.fixed })]
    };
    return { ...base, h: finite(base.h, 300), columns: (base.columns ?? []).map(cleanCol) };
  });
  const out = {
    ...DEFAULT_CUTS,
    ...c,
    // non-finite core dimensions → safe defaults (a NaN cabinet blanks 3D)
    width: finite(c.width, 600),
    height: finite(c.height, 720),
    depth: finite(c.depth, 560),
    qty: Math.max(1, Math.round(finite(c.qty, 1))),
    isKitchen: c.isKitchen ?? false,
    // kept inline-true only if the user explicitly enabled it — legacy cabinets
    // without the field must behave as "toe kick OFF" so nothing shows by default.
    hasToeKick: c.hasToeKick === true,
    rows,
    // drop corrupt placements — a NaN layout/plan would poison 3D camera framing
    layout: finiteLayout(c.layout),
    plan: c.plan && Number.isFinite(c.plan.x) && Number.isFinite(c.plan.z) ? { x: c.plan.x, z: c.plan.z } : null
  };
  if (!Number.isFinite(out.slotFromFront)) delete out.slotFromFront;
  if (out.stack) out.stack = out.stack.map((h) => finite(h, 400));
  return out;
}
function validateSettings(settings2) {
  const issues = [];
  const machineProfileIds = /* @__PURE__ */ new Set();
  for (const profile of settings2.machineProfiles ?? []) {
    const usesImportedTdb = profile.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID;
    let hasUnsetTdbMachineData = false;
    if (!profile.id || machineProfileIds.has(profile.id)) {
      issues.push({ level: "error", message: "Machine/tool profile ids must be present and unique." });
    }
    machineProfileIds.add(profile.id);
    if (!profile.name.trim()) issues.push({ level: "error", message: "Machine/tool profile names cannot be empty." });
    for (const [label, value] of [
      ["tool diameter", profile.toolDiameter],
      ["maximum step-down", profile.maxStepDown],
      ["cutting feed", profile.feedRate],
      ["plunge feed", profile.plungeRate],
      ["rapid feed", profile.rapidRate]
    ]) {
      if (!Number.isFinite(value) || value <= 0) {
        const unsetTdbValue = usesImportedTdb && label !== "tool diameter" && Number.isFinite(value) && value === 0;
        if (unsetTdbValue) hasUnsetTdbMachineData = true;
        else issues.push({ level: "error", message: `${profile.name}: ${label} must be a finite value greater than zero.` });
      }
    }
    if (!Number.isFinite(profile.spindleSpeed) || profile.spindleSpeed < 0 || profile.spindleSpeedConfigured && profile.spindleSpeed <= 0) {
      issues.push({ level: "error", message: `${profile.name}: spindle speed must be a finite, non-negative value.` });
    }
    if (profile.tools.length !== 12 || new Set(profile.tools.map((tool) => tool.toolNumber)).size !== 12) {
      issues.push({ level: "error", message: `${profile.name}: configure all twelve unique tool slots (T1\u2013T12).` });
    }
    for (const tool of profile.tools) {
      if (!Number.isInteger(tool.toolNumber) || tool.toolNumber < 1 || tool.toolNumber > 12) {
        issues.push({ level: "error", message: `${profile.name}: tool numbers must be from T1 to T12.` });
      }
      if (tool.enabled && !tool.name.trim()) issues.push({ level: "error", message: `${profile.name}: enabled T${tool.toolNumber} needs a name.` });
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
            else issues.push({ level: "error", message: `${profile.name} T${tool.toolNumber}: ${label} must be a finite value greater than zero.` });
          }
        }
        if (!Number.isFinite(tool.stepOverPercent) || tool.stepOverPercent <= 0 || tool.stepOverPercent > 100) {
          issues.push({ level: "error", message: `${profile.name} T${tool.toolNumber}: stepover must be greater than zero and at most 100% of cutter diameter.` });
        }
      }
    }
    if (hasUnsetTdbMachineData) {
      issues.push({
        level: "warning",
        message: `${profile.name}: some tool feeds or the rapid rate are still unset; confirm them from the machine before CNC export.`
      });
    }
    if (!profile.tools.some((tool) => tool.toolNumber === profile.activeCutToolNumber && tool.enabled && tool.kind === "router")) {
      issues.push({ level: "error", message: `${profile.name}: active cutting tool must be an enabled router tool.` });
    }
    if (profile.activeDrillToolNumber !== 0 && !profile.tools.some((tool) => tool.toolNumber === profile.activeDrillToolNumber && tool.enabled && tool.kind === "drill")) {
      issues.push({ level: "error", message: `${profile.name}: active drill tool must be enabled and configured as a drill.` });
    }
  }
  if (!(settings2.machineProfiles ?? []).some((profile) => profile.id === settings2.activeMachineProfileId)) {
    issues.push({ level: "error", message: "Select a valid active machine/tool profile." });
  }
  for (const meta of SETTINGS_META) {
    const value = settings2[meta.key];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      issues.push({ level: "error", message: `${meta.label} must be a finite number.` });
    } else if (value < 0) {
      issues.push({ level: "error", message: `${meta.label} cannot be negative.` });
    }
  }
  if (settings2.sheetFullThreshold < 0 || settings2.sheetFullThreshold > 1) {
    issues.push({ level: "error", message: "Sheet full threshold must be between 0 and 1." });
  }
  if (settings2.shelfGapMin > settings2.shelfGapMax) {
    issues.push({ level: "error", message: "Minimum shelf gap cannot exceed maximum shelf gap." });
  }
  if (settings2.shelfGapTarget < settings2.shelfGapMin || settings2.shelfGapTarget > settings2.shelfGapMax) {
    issues.push({ level: "warning", message: "Shelf gap target is outside the configured minimum/maximum range." });
  }
  for (const lengthCm of AVAILABLE_DRAWER_DEPTHS) {
    const key = String(lengthCm);
    const pattern = settings2.slideHolePatterns?.[key];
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
  const kitchenPattern = settings2.slideHolePatterns?.kitchen ?? [];
  const invalidKitchen = kitchenPattern.filter((position) => !Number.isFinite(position) || position <= 0 || position >= 500);
  if (invalidKitchen.length) {
    issues.push({ level: "error", message: `Kitchen slide hole positions must be positive and less than 500mm (${invalidKitchen.join(", ")}mm are invalid).` });
  }
  if (new Set(kitchenPattern).size !== kitchenPattern.length) {
    issues.push({ level: "error", message: "Kitchen slide hole pattern contains duplicate positions." });
  }
  return issues;
}
var uid, DEFAULT_PLY_ID, DEFAULT_PLY_COLOR, DOMICILE_PROFILE_ID, DEFAULT_DRAWER_PROFILE_ID, DEFAULT_MACHINE_PROFILE_ID, defaultMachineProfiles, STOCK_PLY_NAME, PLY_WHITE, defaultPlyMaterials, plyMaterialOf, AVAILABLE_DRAWER_DEPTHS, DEFAULT_SLIDE_HOLE_PATTERNS, PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS, LEGACY_SHARED_SLIDE_HOLE_PATTERN, DEFAULT_SETTINGS, DEFAULT_SLIDE_CM, DRAWER_HOLE_PATTERNS, FIRST_DRAWER_HOLE_HEIGHT, DRAWER_HEIGHT_INCREMENT, KITCHEN_SLIDE_CM, KITCHEN_SLIDE_PATTERN, KITCHEN_FIRST_HOLE_Y, KITCHEN_LAST_DRAWER_OFFSET, posInt, DOOR_GAP_BETWEEN_DOUBLE, HINGE_BRANDS, doorHingeCount, mkDoor, mkDrawer, mkColumn, TYPE_META, DEFAULT_CUTS, row, stripDraw, stripCol, stripRow, stripIds, sameConfig, finite, finiteLayout, SETTINGS_META, SETTINGS_VERSION;
var init_defaults = __esm({
  "src/lib/defaults.ts"() {
    "use strict";
    init_atcTools();
    uid = () => Math.random().toString(36).slice(2, 10);
    DEFAULT_PLY_ID = "ply-default";
    DEFAULT_PLY_COLOR = "#b78a58";
    DOMICILE_PROFILE_ID = "domicile-standard";
    DEFAULT_DRAWER_PROFILE_ID = DOMICILE_PROFILE_ID;
    DEFAULT_MACHINE_PROFILE_ID = "generic-router-estimate";
    defaultMachineProfiles = () => [
      createSyntecAtcProfile(DEFAULT_MACHINE_PROFILE_ID)
    ];
    STOCK_PLY_NAME = "Default Polyboard";
    PLY_WHITE = "#f2f1ed";
    defaultPlyMaterials = () => [
      { id: DEFAULT_PLY_ID, name: "Plywood White", color: PLY_WHITE, opacity: 1, solid: true },
      { id: "ply-grain", name: "Plywood (grain)", color: DEFAULT_PLY_COLOR, opacity: 1 }
    ];
    plyMaterialOf = (S, cab) => plyMaterialById(S, cab.matId);
    AVAILABLE_DRAWER_DEPTHS = [25, 30, 35, 40, 45, 50];
    DEFAULT_SLIDE_HOLE_PATTERNS = {
      "25": [39, 71, 167, 231],
      "30": [39, 71, 167, 231],
      "35": [39, 71, 167, 231],
      "40": [39, 71, 167, 263],
      "45": [39, 71, 167, 263],
      "50": [39, 71, 263, 341],
      // kitchen-mode drawers use a dedicated industry pattern (always 50cm slide)
      kitchen: [38, 61, 261.5, 294.5]
    };
    PREVIOUS_DEFAULT_SLIDE_HOLE_PATTERNS = {
      "25": [39, 71, 125, 217],
      "30": [39, 71, 150, 267],
      "35": [39, 71, 175, 317],
      "40": [39, 71, 200, 367],
      "45": [39, 71, 225, 417],
      "50": [39, 71, 250, 467]
    };
    LEGACY_SHARED_SLIDE_HOLE_PATTERN = [39, 71, 167, 231];
    DEFAULT_SETTINGS = {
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
    DEFAULT_SLIDE_CM = 50;
    DRAWER_HOLE_PATTERNS = {
      25: [39, 71, 167, 231],
      30: [39, 71, 167, 231],
      35: [39, 71, 167, 231],
      40: [39, 71, 167, 263],
      45: [39, 71, 167, 263],
      50: [39, 71, 263, 341]
    };
    FIRST_DRAWER_HOLE_HEIGHT = 60;
    DRAWER_HEIGHT_INCREMENT = 55;
    KITCHEN_SLIDE_CM = 50;
    KITCHEN_SLIDE_PATTERN = [38, 61, 261.5, 294.5];
    KITCHEN_FIRST_HOLE_Y = 75;
    KITCHEN_LAST_DRAWER_OFFSET = 55;
    posInt = (v) => {
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    DOOR_GAP_BETWEEN_DOUBLE = 3;
    HINGE_BRANDS = ["Blum Clip Top", "Blum Clip Top Blumotion", "Universal 35mm"];
    doorHingeCount = (doorH) => doorH < 900 ? 2 : doorH < 1800 ? 3 : doorH < 2400 ? 4 : doorH < 3e3 ? 5 : 6;
    mkDoor = (type = "single", p) => ({
      type,
      style: "overlay",
      swing: "left",
      material: "mdf",
      mdfThk: DEFAULT_SETTINGS.mdfThk,
      hingeBrand: HINGE_BRANDS[0],
      hasHandle: true,
      handlePos: "top",
      ...p
    });
    mkDrawer = (frontHeight = 200, p) => ({
      id: uid(),
      frontHeight,
      hidden: false,
      slideDepthCm: DEFAULT_SLIDE_CM,
      frontMdf: false,
      // MDF fronts are opt-in for every drawer
      ...p
    });
    mkColumn = (p) => ({
      id: uid(),
      width: 0,
      shelves: 0,
      door: null,
      drawers: [],
      drawerAlign: "bottom",
      // drawer bank sits at the section bottom unless changed
      ...p
    });
    TYPE_META = {
      custom: { label: "Custom Cabinet", desc: "Blank cabinet \u2014 configure everything", dims: [600, 720, 560], kick: true, kitchen: false },
      base: { label: "Base Unit", desc: "Floor unit with toe kick", dims: [600, 720, 560], kick: true, kitchen: true },
      doorBase: { label: "Door Base", desc: "Floor unit with double doors and shelf", dims: [600, 720, 560], kick: true, kitchen: true },
      sinkBase: { label: "Sink Base", desc: "Double-door floor unit with clear interior", dims: [900, 720, 560], kick: true, kitchen: true },
      cooktopBase: { label: "Cooktop Drawer Base", desc: "Shallow top drawer and two deep drawers", dims: [800, 720, 560], kick: true, kitchen: true },
      wall: { label: "Wall Unit", desc: "No kick, wall hung", dims: [600, 720, 350], kick: false, kitchen: true },
      openWall: { label: "Open Wall Shelves", desc: "Wall-mounted open shelving", dims: [600, 720, 350], kick: false, kitchen: true },
      tall: { label: "Tall Unit", desc: "Pantry / oven housing", dims: [600, 2100, 560], kick: true, kitchen: true },
      fridgeHousing: { label: "Refrigerator Housing", desc: "Full-height appliance opening with top storage", dims: [900, 2100, 650], kick: true, kitchen: true },
      cornerBase: { label: "Corner Base", desc: "5-sided pentagon footprint", dims: [900, 720, 900], kick: true, kitchen: true },
      cornerWall: { label: "Corner Wall", desc: "5-sided, wall hung", dims: [700, 720, 700], kick: false, kitchen: true },
      baseDoorFixed: { label: "Base + Door & Fixed", desc: "Door over fixed panel", dims: [600, 720, 560], kick: true, kitchen: false },
      L: { label: "L Cabinet", desc: "Side panels notched at top-front corner", dims: [600, 720, 560], kick: true, kitchen: true },
      C: { label: "C Cabinet", desc: "Side panels with top + mid notches", dims: [600, 720, 560], kick: true, kitchen: true }
    };
    DEFAULT_CUTS = {
      lCutW: 27,
      lCutH: 58,
      cCutW: 27,
      cCutTopH: 58,
      cCutMidH: 75,
      cCutOffsetFromBottom: 290
    };
    row = (h, cols) => ({ id: uid(), h, columns: cols });
    stripDraw = (d) => ({
      frontHeight: d.frontHeight,
      hidden: d.hidden,
      slideDepthCm: d.slideDepthCm,
      ...d.isLastDrawer !== void 0 ? { isLastDrawer: d.isLastDrawer } : {},
      frontMdf: !!d.frontMdf,
      // manual Y override + per-drawer slide-hole X override survive duplication /
      // library saves (undefined / empty collapse away in JSON)
      ...d.yOffset != null ? { yOffset: d.yOffset } : {},
      ...d.holePatternX?.length ? { holePatternX: [...d.holePatternX] } : {}
    });
    stripCol = (col) => ({
      width: col.width,
      shelves: col.shelves,
      fixed: !!col.fixed,
      door: col.door ? {
        ...col.door,
        hingeCount: col.door.hingeCount ?? null,
        finish: col.door.finish ?? null
      } : null,
      drawers: col.drawers.map(stripDraw),
      splitter: !!col.splitter,
      splitterShelves: col.splitterShelves,
      drawerAlign: col.drawerAlign ?? "bottom",
      drawerOffsetY: col.drawerOffsetY,
      shelfMode: col.shelfMode ?? "auto",
      shelfPositions: col.shelfPositions ?? null,
      rail: col.rail ?? "off",
      railHeight: col.railHeight ?? null,
      railShelf: !!col.railShelf,
      railShelfCount: col.railShelfCount ?? null,
      mdfBack: !!col.mdfBack,
      mdfBackThk: col.mdfBackThk ?? null,
      // nested geometry must be captured too, or structurally different cabinets
      // would wrongly be considered "the same config" and folded together
      rows: (col.rows ?? []).map(stripRow),
      sub: (col.sub ?? []).map(stripCol)
    });
    stripRow = (r3) => ({ h: r3.h, columns: r3.columns.map(stripCol) });
    stripIds = (c) => ({
      type: c.type,
      width: c.width,
      height: c.height,
      depth: c.depth,
      isKitchen: c.isKitchen,
      hasToeKick: c.hasToeKick,
      hasFronts: c.hasFronts,
      hasBack: c.hasBack,
      matId: c.matId ?? null,
      lCutW: c.lCutW,
      lCutH: c.lCutH,
      cCutW: c.cCutW,
      cCutTopH: c.cCutTopH,
      cCutMidH: c.cCutMidH,
      cCutOffsetFromBottom: c.cCutOffsetFromBottom,
      stack: c.stack ?? null,
      fullDoor: c.fullDoor ?? null,
      fullDoorHinges: c.fullDoorHinges ?? null,
      slot: c.slot ?? "none",
      cutouts: (c.cutouts ?? []).map(({ id: _id, ...cutout }) => cutout),
      covers: (c.covers ?? []).map((cv) => ({
        side: cv.side,
        w: cv.w,
        h: cv.h,
        thk: cv.thk,
        mat: cv.mat,
        finish: cv.finish ?? null,
        matId: cv.matId ?? null
      })),
      rows: c.rows.map(stripRow)
    });
    sameConfig = (a, b) => JSON.stringify(stripIds(a)) === JSON.stringify(stripIds(b));
    finite = (v, fb) => typeof v === "number" && Number.isFinite(v) ? v : fb;
    finiteLayout = (l) => l && typeof l === "object" && Number.isFinite(l.x) && Number.isFinite(l.y) ? { x: l.x, y: l.y } : null;
    SETTINGS_META = [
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
    SETTINGS_VERSION = 14;
  }
});

// src/lib/nesting.ts
var nesting_exports = {};
__export(nesting_exports, {
  NEST_ORIGIN_EDGE_CLEARANCE: () => NEST_ORIGIN_EDGE_CLEARANCE,
  NEST_OTHER_EDGE_CLEARANCE: () => NEST_OTHER_EDGE_CLEARANCE,
  SHEET_3050_TAG: () => SHEET_3050_TAG,
  dimsForGroup: () => dimsForGroup,
  grainAxisOnSheet: () => grainAxisOnSheet,
  layoutIsValid: () => layoutIsValid,
  nestParts: () => nestParts,
  nestSheetEdgeMargins: () => nestSheetEdgeMargins,
  nestingMaterialGroupKey: () => nestingMaterialGroupKey,
  nestingPartKey: () => nestingPartKey,
  partColor: () => partColor,
  placedFeaturePoint: () => placedFeaturePoint,
  placedOutline: () => placedOutline,
  rotPoint: () => rotPoint,
  runNesting: () => runNesting,
  sheetDimsFor: () => sheetDimsFor
});
function nestingPartKey(part) {
  return [part.cabId, part.name, part.w, part.h, part.material, part.matId ?? "", part.thickness].join("|");
}
function nestingMaterialGroupKey(part, S) {
  const matId = part.material === "plywood" ? part.matId ?? (S ? defaultPlyId(S) : "def") : part.matId ?? "def";
  return `${part.material}@${matId}`;
}
function grainAxisOnSheet(part, rotated) {
  if (!part.grain) return "none";
  return rotated ? "Y" : "X";
}
function rotPoint(x, y, w) {
  return [y, w - x];
}
function placedFeaturePoint(pp, x, y) {
  if (pp.rotated) {
    const [rotatedX, rotatedY] = rotPoint(x, y, pp.part.w);
    return [rotatedX, pp.h - rotatedY];
  }
  return [x, pp.h - y];
}
function placedOutline(pp) {
  const p = pp.part;
  const base = p.shape === "poly" && p.outline.length > 2 ? p.outline : [
    [0, 0],
    [p.w, 0],
    [p.w, p.h],
    [0, p.h]
  ];
  return pp.rotated ? base.map(([x, y]) => rotPoint(x, y, p.w)) : base;
}
function sheetDimsFor(material, S) {
  if (material === "mdf" && S.mdfSheet === "3050x1220") return { w: 3050, h: 1220 };
  return { w: S.sheetW, h: S.sheetH };
}
function dimsForGroup(key, S) {
  const segs = key.split("@");
  if (segs[0] === "mdf" && segs[3] === "3050") return { w: 3050, h: 1220 };
  return sheetDimsFor(segs[0], S);
}
function nestSheetEdgeMargins(margin, partClearance, origin, clampAxis = "X") {
  const otherMargin = Math.max(0, margin, NEST_OTHER_EDGE_CLEARANCE);
  const clampMargin = Math.max(NEST_ORIGIN_EDGE_CLEARANCE, 15 + Math.max(0, partClearance));
  if (clampAxis === "Y") {
    return {
      left: otherMargin,
      right: otherMargin,
      bottom: origin.includes("bottom") ? Math.max(otherMargin, clampMargin) : otherMargin,
      top: origin.includes("top") ? Math.max(otherMargin, clampMargin) : otherMargin
    };
  }
  return {
    left: origin.includes("left") ? Math.max(otherMargin, clampMargin) : otherMargin,
    right: origin.includes("right") ? Math.max(otherMargin, clampMargin) : otherMargin,
    bottom: otherMargin,
    top: otherMargin
  };
}
function transposeOrigin(origin) {
  if (origin === "bottom-left") return "bottom-left";
  if (origin === "bottom-right") return "top-left";
  if (origin === "top-left") return "bottom-right";
  return "top-right";
}
function sheetEdgeMargins(S) {
  const origin = S?.cncSimulation?.origin ?? "bottom-left";
  const margin = Math.max(0, S?.sheetMargin ?? 10);
  return nestSheetEdgeMargins(margin, S?.partClearance ?? 0, origin);
}
function usableSheetSize(width, height, S) {
  const edges = sheetEdgeMargins(S);
  return { width: width - edges.left - edges.right, height: height - edges.bottom - edges.top };
}
function applySheetEdgeOffsets(sheets, S) {
  const edges = sheetEdgeMargins(S);
  sheets.forEach((sheet) => {
    const dx = edges.left - S.sheetMargin;
    const dy = edges.bottom - S.sheetMargin;
    sheet.placed = sheet.placed.map((placed) => ({ ...placed, x: placed.x + dx, y: placed.y + dy }));
    sheet.offcuts = sheet.offcuts.map((offcut) => ({ ...offcut, x: offcut.x + dx, y: offcut.y + dy }));
  });
}
function scoreOf(unplaced, sheets, sheetArea) {
  const utils = sheets.map((s) => s.usedArea / sheetArea).sort((a, b) => b - a);
  const offcuts = sheets.flatMap((sheet) => sheet.offcuts);
  return [
    unplaced,
    sheets.length,
    offcuts.reduce((area, offcut) => Math.max(area, offcut.w * offcut.h), 0),
    -offcuts.length,
    offcuts.reduce((area, offcut) => area + offcut.w * offcut.h, 0),
    utils
  ];
}
function layoutIsValid(sheets, SW, SH) {
  const EPS = 0.01;
  for (const s of sheets) {
    const p = s.placed;
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      if (a.x < -EPS || a.y < -EPS || a.x + a.w > SW + EPS || a.y + a.h > SH + EPS) return false;
      for (let j = i + 1; j < p.length; j++) {
        const b = p[j];
        if (a.x + a.w > b.x + EPS && b.x + b.w > a.x + EPS && a.y + a.h > b.y + EPS && b.y + b.h > a.y + EPS) return false;
      }
    }
  }
  return true;
}
function trimOffcutsToUsableSheet(sheets, width, height, minSide) {
  sheets.forEach((sheet) => {
    sheet.offcuts = sheet.offcuts.flatMap((offcut) => {
      const left = Math.max(0, offcut.x);
      const bottom2 = Math.max(0, offcut.y);
      const right = Math.min(width, offcut.x + offcut.w);
      const top = Math.min(height, offcut.y + offcut.h);
      const clipped = { x: left, y: bottom2, w: right - left, h: top - bottom2 };
      return clipped.w >= minSide && clipped.h >= minSide ? [clipped] : [];
    });
  });
}
function attachLargestOffcut(sheets, freeFinal, width, height, minSide) {
  if (!freeFinal) return;
  sheets.forEach((sheet, index) => {
    const largest = (freeFinal[index] ?? []).filter((rect) => rect.w >= minSide && rect.h >= minSide).reduce((best, rect) => !best || rect.w * rect.h > best.w * best.h ? rect : best, void 0);
    sheet.offcuts = largest ? [{ ...largest }] : [];
  });
  trimOffcutsToUsableSheet(sheets, width, height, minSide);
}
function refineSheetRemnants(sheets, itemsIn, SW, SH, packW, packH, clr, allowRot, minOffcut) {
  const itemsByPart = /* @__PURE__ */ new Map();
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
    let bestPlacement = null;
    let bestOffcuts = null;
    for (const heur of REMNANT_HEURISTICS) {
      for (let seed = 1; seed <= randomMaxRectsTrials(sheetItems.length); seed++) {
        const result = maxRectsPack(sheetItems, packW, packH, "area_desc", heur, allowRot, clr, 1, minOffcut, seed, 10);
        if (result.unplaced.length || result.sheets.length !== 1) continue;
        attachLargestOffcut(result.sheets, result.freeFinal, SW, SH, minOffcut);
        const candidate = result.sheets[0];
        if (!candidate || !layoutIsValid(result.sheets, SW, SH)) continue;
        const offcut = candidate.offcuts[0];
        if (!offcut) continue;
        const overlapsPart = candidate.placed.some(
          (placed) => offcut.x < placed.x + placed.w && placed.x < offcut.x + offcut.w && offcut.y < placed.y + placed.h && placed.y < offcut.y + offcut.h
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
function randomMaxRectsTrials(itemCount) {
  if (itemCount <= 100) return 512;
  if (itemCount <= 250) return 256;
  return 128;
}
function seededShuffle(itemsIn, seed) {
  const items = [...itemsIn];
  let state = seed * 9127 + 27 | 0;
  const random = () => {
    state = Math.imul(state, 1664525) + 1013904223 | 0;
    return (state >>> 0) / 4294967296;
  };
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
function shelfPack(itemsIn, SW, SH, sortKey, allowRot, clr, maxSheets) {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const sheets = [];
  let sheet = newShell(sheets.length);
  let cursorX = 0;
  let cursorY = 0;
  let shelfH = 0;
  let usedY = 0;
  const unplaced = [];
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
    const canRot = allowRot && it.canRotate;
    const opts = [];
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
      if (usedY > SH || cursorX === 0 && shelfH === 0 && sheet.placed.length > 0) {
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
  for (let i = unplaced.length - 1; i >= 0; i--) {
    const it = unplaced[i];
    const canRot2 = allowRot && it.canRotate;
    const opts = [{ w: it.w, h: it.h, rot: false }];
    if (canRot2 && it.w !== it.h) opts.push({ w: it.h, h: it.w, rot: true });
    outer: for (const s of sheets) {
      const bands = /* @__PURE__ */ new Map();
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
function splitFreeRects(freeRects, w, h, at, minSide = 30) {
  const rx = at.x;
  const ry = at.y;
  const next = [];
  for (const fr of freeRects) {
    if (fr.x >= rx + w || fr.x + fr.w <= rx || fr.y >= ry + h || fr.y + fr.h <= ry) {
      next.push(fr);
      continue;
    }
    if (fr.x + fr.w > rx + w) next.push({ x: rx + w, y: fr.y, w: fr.x + fr.w - (rx + w), h: fr.h });
    if (fr.y + fr.h > ry + h) next.push({ x: fr.x, y: ry + h, w: fr.w, h: fr.y + fr.h - (ry + h) });
    if (fr.x < rx) next.push({ x: fr.x, y: fr.y, w: rx - fr.x, h: fr.h });
    if (fr.y < ry) next.push({ x: fr.x, y: fr.y, w: fr.w, h: ry - fr.y });
  }
  const pruned = [];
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
function maxRectsPack(itemsIn, SW, SH, sortKey, heur, allowRot, clr, maxSheets, minOff, shuffleSeed = 0, minFreeSide = 30) {
  const items = shuffleSeed ? seededShuffle(itemsIn, shuffleSeed) : [...itemsIn].sort(SORTS[sortKey]);
  const unplaced = [];
  const open = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];
  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate;
    const opts = canRot && it.w !== it.h ? [false, true] : [false];
    let best = null;
    for (let si = 0; si < open.length; si++) {
      for (const fr of open[si].free) {
        for (const rot of opts) {
          const w = rot ? ph : pw;
          const h = rot ? pw : ph;
          if (w > fr.w + 1e-6 || h > fr.h + 1e-6) continue;
          let score;
          if (heur === "BAF") score = fr.w * fr.h - w * h;
          else if (heur === "BSSF") score = Math.min(fr.w - w, fr.h - h);
          else if (heur === "WSSF") score = Math.min(fr.w - w, fr.h - h) * 1e3 + Math.max(fr.w - w, fr.h - h);
          else score = Math.max(fr.w - w, fr.h - h);
          score += si * 1e-4;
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
  function place(it, w, h, rot, fr, s) {
    s.placed.push({ part: it.part, x: fr.x, y: fr.y, w: w - clr, h: h - clr, rotated: rot });
    s.usedArea += it.w * it.h;
  }
  function splitFree(freeRects, w, h, at) {
    splitFreeRects(freeRects, w, h, at, minFreeSide);
  }
}
function maxRectsFFD(itemsIn, SW, SH, sortKey, allowRot, clr, maxSheets) {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const unplaced = [];
  const open = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];
  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && it.w !== it.h;
    let best = null;
    let bestSS = Infinity;
    let bestLS = Infinity;
    for (let si = 0; si < open.length && !best; si++) {
      const free = open[si].free;
      for (const fr of free) {
        const opts = [{ w: pw, h: ph, rot: false }];
        if (canRot) opts.push({ w: ph, h: pw, rot: true });
        for (const o of opts) {
          if (o.w > fr.w + 1e-6 || o.h > fr.h + 1e-6) continue;
          const ss = Math.min(fr.w - o.w, fr.h - o.h);
          const ls = Math.max(fr.w - o.w, fr.h - o.h);
          if (ss < bestSS || ss === bestSS && (ls < bestLS || ls === bestLS && (fr.x < (best?.rect.x ?? 0) || fr.x === (best?.rect.x ?? 0) && fr.y < (best?.rect.y ?? 0)))) {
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
      if (!fits && !fitsRot || open.length >= maxSheets) {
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
    freeFinal: open.map((o) => o.free)
  };
}
function guillotinePack(itemsIn, SW, SH, sortKey, split, allowRot, clr, maxSheets, minOff) {
  const items = [...itemsIn].sort(SORTS[sortKey]);
  const unplaced = [];
  const open = [{ sheet: newShell(0), free: [{ x: 0, y: 0, w: SW, h: SH }] }];
  const mergeFree = (free) => {
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) {
        const a = free[i];
        const b = free[j];
        if (Math.abs(a.y - b.y) < 0.01 && Math.abs(a.h - b.h) < 0.01) {
          if (Math.abs(a.x + a.w - b.x) < 0.01) {
            a.w += b.w;
            free.splice(j, 1);
            i = -1;
            break;
          }
          if (Math.abs(b.x + b.w - a.x) < 0.01) {
            a.x = b.x;
            a.w += b.w;
            free.splice(j, 1);
            i = -1;
            break;
          }
        }
        if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.w - b.w) < 0.01) {
          if (Math.abs(a.y + a.h - b.y) < 0.01) {
            a.h += b.h;
            free.splice(j, 1);
            i = -1;
            break;
          }
          if (Math.abs(b.y + b.h - a.y) < 0.01) {
            a.y = b.y;
            a.h += b.h;
            free.splice(j, 1);
            i = -1;
            break;
          }
        }
      }
    }
  };
  for (const it of items) {
    const pw = it.w + clr;
    const ph = it.h + clr;
    const canRot = allowRot && it.canRotate && it.w !== it.h;
    let best = null;
    for (let si = 0; si < open.length; si++) {
      const free = open[si].free;
      for (let fi = 0; fi < free.length; fi++) {
        const fr2 = free[fi];
        const opts = [[pw, ph, false]];
        if (canRot) opts.push([ph, pw, true]);
        for (const [w, h, rot] of opts) {
          if (w > fr2.w + 1e-6 || h > fr2.h + 1e-6) continue;
          const score = Math.min(fr2.w - w, fr2.h - h) * 1e3 + (fr2.w * fr2.h - w * h) * 1e-3 + si;
          if (!best || score < best.score) best = { si, fi, w, h, rot, score };
        }
      }
    }
    if (!best) {
      const fits = pw <= SW && ph <= SH;
      const fitsRot = canRot && ph <= SW && pw <= SH;
      if (!fits && !fitsRot || open.length >= maxSheets) {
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
    const restW = fr.w - best.w;
    const restH = fr.h - best.h;
    const horizontal = split === "SAS" ? restW <= restH : restW > restH;
    const next = [];
    if (horizontal) {
      if (restW > 0) next.push({ x: fr.x + best.w, y: fr.y, w: restW, h: best.h });
      if (restH > 0) next.push({ x: fr.x, y: fr.y + best.h, w: fr.w, h: restH });
    } else {
      if (restW > 0) next.push({ x: fr.x + best.w, y: fr.y, w: restW, h: fr.h });
      if (restH > 0) next.push({ x: fr.x, y: fr.y + best.h, w: best.w, h: restH });
    }
    tgt.free.splice(best.fi, 1, ...next);
    for (let i = tgt.free.length - 1; i >= 0; i--) {
      if (tgt.free[i].w < 20 || tgt.free[i].h < 20) tgt.free.splice(i, 1);
    }
    mergeFree(tgt.free);
  }
  return {
    sheets: open.map((o) => o.sheet),
    unplaced,
    freeFinal: open.map((o) => o.free.filter((f) => f.w >= minOff && f.h >= minOff))
  };
}
function newShell(index) {
  return { index, key: "", material: "plywood", matId: null, thickness: 0, sheetW: 0, sheetH: 0, placed: [], offcuts: [], util: 0, usedArea: 0, strategy: "" };
}
function finalizeShelfSheet(sheet, SW, SH) {
  sheet.util = sheet.usedArea / (SW * SH);
}
function noValidNestGroup(items, key, S) {
  const [mat, thk, mid] = key.split("@");
  return {
    key,
    material: mat,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: [],
    partCount: items.length,
    totalArea: items.reduce((area, item) => area + item.w * item.h, 0),
    avgUtil: 0,
    unplaced: items.length,
    unplacedParts: toUnplaced(items, S),
    strategy: "no-valid-layout"
  };
}
function nestGroupSync(items, key, S) {
  const { width: SW, height: SH } = usableSheetSize(S.sheetW, S.sheetH, S);
  const clr = S.partClearance || S.bitDiameter * 1.05;
  const packW = SW + clr;
  const packH = SH + clr;
  const allowRot = !S.grainLock;
  const sheetArea = SW * SH;
  const candidates = [];
  const push = (res, strategy) => {
    attachLargestOffcut(res.sheets, res.freeFinal, SW, SH, S.minOffcut);
    trimOffcutsToUsableSheet(res.sheets, SW, SH, S.minOffcut);
    if (!layoutIsValid(res.sheets, SW, SH)) return;
    const sc = scoreOf(res.unplaced.length, res.sheets, sheetArea);
    candidates.push({ sheets: res.sheets, unplaced: res.unplaced.length, unplacedItems: res.unplaced, score: sc, strategy });
  };
  const rotOpts = allowRot ? [true, false] : [false];
  for (const rot of rotOpts) {
    for (const sort of SHELF_SORTS) {
      const res = shelfPack(items, packW, packH, sort, rot, clr, S.maxSheets);
      push(res, `shelf/${sort}${rot ? "+rot" : ""}`);
    }
  }
  for (const rot of rotOpts) {
    for (const sort of MR_SORTS) {
      for (const heur of MR_HEUR) {
        const res = maxRectsPack(items, packW, packH, sort, heur, rot, clr, S.maxSheets, S.minOffcut);
        push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `maxrects/${sort}/${heur}${rot ? "+rot" : ""}`);
      }
    }
  }
  for (const rot of rotOpts) {
    for (const sort of MR_SORTS) {
      for (const sp of GUILLOTINE_SPLITS) {
        const res = guillotinePack(items, packW, packH, sort, sp, rot, clr, S.maxSheets, S.minOffcut);
        push({ sheets: res.sheets, unplaced: res.unplaced, freeFinal: res.freeFinal }, `guillotine/${sort}/${sp}${rot ? "+rot" : ""}`);
      }
    }
  }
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
    s.material = mat;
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
    material: mat,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: best.sheets,
    partCount: items.length,
    totalArea,
    avgUtil: best.sheets.length ? best.sheets.reduce((a, s) => a + s.util, 0) / best.sheets.length : 0,
    unplaced: best.unplaced,
    unplacedParts: toUnplaced(best.unplacedItems, S),
    strategy: best.strategy
  };
}
function groupParts(parts2, S) {
  const groups = /* @__PURE__ */ new Map();
  const pool = parts2.filter((p) => p.skipNest !== true);
  const dims24 = usableSheetSize(2440, 1220, S);
  const dims30 = usableSheetSize(3050, 1220, S);
  const uw24 = dims24.width, uh = dims24.height, uw30 = dims30.width;
  const fits = (w, h, UW, UH, locked) => w <= UW + 1e-6 && h <= UH + 1e-6 || !locked && h <= UW + 1e-6 && w <= UH + 1e-6;
  pool.forEach((p) => {
    const [, materialId] = nestingMaterialGroupKey(p, S).split("@");
    let key = `${p.material}@${p.thickness}@${materialId}`;
    if (S && p.material === "mdf" && S.mdfSheet === "auto") {
      const locked = !!p.grain;
      if (!fits(p.w, p.h, uw24, uh, locked) && fits(p.w, p.h, uw30, uh, locked)) key += SHEET_3050_TAG;
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  });
  return groups;
}
function expand(parts2, S) {
  const items = [];
  parts2.forEach((p) => {
    const solidPlywood = p.material === "plywood" && plyMaterialById(S, p.matId ?? null).solid === true;
    for (let i = 0; i < p.qty; i++) {
      items.push({
        part: p,
        w: p.w,
        h: p.h,
        canRotate: !p.grain && (solidPlywood || !p.noRotate)
      });
    }
  });
  return items;
}
function untransposeGroup(g) {
  g.sheets.forEach((s) => {
    s.placed = s.placed.map((p) => ({ ...p, x: p.y, y: p.x, w: p.h, h: p.w }));
    s.offcuts = s.offcuts.map((o) => ({ ...o, x: o.y, y: o.x, w: o.h, h: o.w }));
  });
}
function fitsInDirection(items, dims, S, direction) {
  const transposed = direction === "Y";
  const frameSettings = transposed ? {
    ...S,
    sheetW: dims.h,
    sheetH: dims.w,
    cncSimulation: { ...S.cncSimulation, origin: transposeOrigin(S.cncSimulation.origin) }
  } : { ...S, sheetW: dims.w, sheetH: dims.h };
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
function chooseNestDirection(items, dims, S) {
  const alternate = S.nestDirection === "X" ? "Y" : "X";
  const preferredFits = fitsInDirection(items, dims, S, S.nestDirection);
  const alternateFits = fitsInDirection(items, dims, S, alternate);
  return alternateFits > preferredFits ? alternate : S.nestDirection;
}
function nestParts(parts2, S) {
  const out = [];
  groupParts(parts2, S).forEach((plist, key) => {
    const dims = dimsForGroup(key, S);
    let items = expand(plist, S);
    const direction = chooseNestDirection(items, dims, S);
    const S2 = { ...S, sheetW: dims.w, sheetH: dims.h };
    if (direction === "Y") {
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
async function runNesting(parts2, S, onProgress, shouldStop) {
  const groups = [];
  const entries = [...groupParts(parts2, S).entries()];
  const total = entries.length;
  let done = 0;
  for (const [key, plist] of entries) {
    if (shouldStop()) break;
    onProgress({ running: true, phase: `Optimizing ${key} \u2026`, done, total, groups: [...groups] });
    await yield0();
    let items = expand(plist, S);
    const dims = dimsForGroup(key, S);
    const direction = chooseNestDirection(items, dims, S);
    const S2 = { ...S, sheetW: dims.w, sheetH: dims.h };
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
        phase: `Optimizing ${key} \u2014 testing layout ${strategyDone}/${strategyTotal}`,
        done,
        total,
        strategyDone,
        strategyTotal,
        groups: [...groups]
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
    onProgress({ running: true, phase: `Finished ${key} \u2014 ${g.sheets.length} sheet(s), ${(g.avgUtil * 100).toFixed(1)}% util (${g.strategy})`, done, total, groups: [...groups] });
    await yield0();
  }
  onProgress({ running: false, phase: "Done", done, total, groups: [...groups] });
  return groups;
}
async function nestGroupBudget(itemsIn, key, S, shouldStop, onStrategy) {
  const started = Date.now();
  const budgetMs = Math.max(300, S.timeBudget * 1e3);
  const { width: SW, height: SH } = usableSheetSize(S.sheetW, S.sheetH, S);
  const clr = S.partClearance || S.bitDiameter * 1.05;
  const packW = SW + clr;
  const packH = SH + clr;
  const allowRot = !S.grainLock;
  const sheetArea = SW * SH;
  const plan = [];
  const toRunResult = (result, strategy) => {
    attachLargestOffcut(result.sheets, result.freeFinal, SW, SH, S.minOffcut);
    return {
      sheets: result.sheets,
      unplaced: result.unplaced.length,
      unplacedItems: result.unplaced,
      freeFinal: result.freeFinal,
      score: scoreOf(result.unplaced.length, result.sheets, sheetArea),
      strategy
    };
  };
  const rotOpts = allowRot ? [true, false] : [false];
  const primaryRotation = rotOpts[0];
  plan.push(() => {
    const r3 = shelfPack(itemsIn, packW, packH, "area_desc", primaryRotation, clr, S.maxSheets);
    return toRunResult(r3, `shelf/area_desc${primaryRotation ? "+rot" : ""}`);
  });
  plan.push(() => {
    const r3 = maxRectsPack(itemsIn, packW, packH, "area_desc", "WSSF", primaryRotation, clr, S.maxSheets, S.minOffcut);
    return toRunResult(r3, `maxrects/area_desc/WSSF${primaryRotation ? "+rot" : ""}`);
  });
  for (let seed = 1; seed <= randomMaxRectsTrials(itemsIn.length); seed++) {
    plan.push(() => {
      const r3 = maxRectsPack(itemsIn, packW, packH, "area_desc", "WSSF", allowRot, clr, S.maxSheets, S.minOffcut, seed, 10);
      return toRunResult(r3, `maxrects/multistart-wssf/${seed}`);
    });
  }
  for (const rot of rotOpts) {
    for (const sort of SHELF_SORTS)
      plan.push(() => {
        const r3 = shelfPack(itemsIn, packW, packH, sort, rot, clr, S.maxSheets);
        return toRunResult(r3, `shelf/${sort}${rot ? "+rot" : ""}`);
      });
    for (const sort of MR_SORTS)
      for (const heur of MR_HEUR)
        plan.push(() => {
          const r3 = maxRectsPack(itemsIn, packW, packH, sort, heur, rot, clr, S.maxSheets, S.minOffcut);
          return toRunResult(r3, `maxrects/${sort}/${heur}${rot ? "+rot" : ""}`);
        });
    for (const sort of MR_SORTS)
      for (const sp of GUILLOTINE_SPLITS)
        plan.push(() => {
          const r3 = guillotinePack(itemsIn, packW, packH, sort, sp, rot, clr, S.maxSheets, S.minOffcut);
          return toRunResult(r3, `guillotine/${sort}/${sp}${rot ? "+rot" : ""}`);
        });
    for (const sort of FFD_SORTS)
      plan.push(() => {
        const r3 = maxRectsFFD(itemsIn, packW, packH, sort, rot, clr, S.maxSheets);
        return toRunResult(r3, `ffd/${sort}${rot ? "+rot" : ""}`);
      });
  }
  let best = null;
  let lastYieldAt = started;
  for (let index = 0; index < plan.length; index++) {
    if (shouldStop() || Date.now() - started >= budgetMs) break;
    onStrategy(index + 1, plan.length);
    const step = plan[index];
    const res = step();
    const shouldYield = (index + 1) % 16 === 0 || Date.now() - lastYieldAt >= 50;
    trimOffcutsToUsableSheet(res.sheets, SW, SH, S.minOffcut);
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
    s.material = mat;
    s.matId = mid && mid !== "def" ? mid : null;
    s.thickness = parseFloat(thk);
    s.index = idx;
    s.strategy = best.strategy;
    s.util = s.usedArea / sheetArea;
  });
  applySheetEdgeOffsets(best.sheets, S);
  return {
    key,
    material: mat,
    matId: mid && mid !== "def" ? mid : null,
    thickness: parseFloat(thk),
    sheets: best.sheets,
    partCount: itemsIn.length,
    totalArea: itemsIn.reduce((a, i) => a + i.w * i.h, 0),
    avgUtil: best.sheets.length ? best.sheets.reduce((a, s) => a + s.util, 0) / best.sheets.length : 0,
    unplaced: best.unplaced,
    unplacedParts: toUnplaced(best.unplacedItems, S),
    strategy: best.strategy
  };
}
function partColor(p) {
  if (p.name.startsWith("Door") || p.name.startsWith("Drawer front") || p.name.startsWith("Kitchen drawer front") || p.name.startsWith("Fixed") || p.name.startsWith("Sliding") || p.name.startsWith("Glass")) return "#7dd3fc";
  if (p.name.includes("drawer") || p.name.includes("Drawer")) return "#f0abfc";
  if (p.name.startsWith("Back")) return "#94a3b8";
  if (p.name.toLowerCase().includes("shelf")) return "#6ee7b7";
  if (p.name.toLowerCase().includes("kick")) return "#fbbf24";
  return "#f5b33c";
}
var SHEET_3050_TAG, NEST_ORIGIN_EDGE_CLEARANCE, NEST_OTHER_EDGE_CLEARANCE, better, SORTS, SHELF_SORTS, MR_SORTS, FFD_SORTS, MR_HEUR, REMNANT_HEURISTICS, GUILLOTINE_SPLITS, toUnplaced, yield0;
var init_nesting = __esm({
  "src/lib/nesting.ts"() {
    "use strict";
    init_defaults();
    SHEET_3050_TAG = "@3050";
    NEST_ORIGIN_EDGE_CLEARANCE = 25;
    NEST_OTHER_EDGE_CLEARANCE = 4;
    better = (a, b) => {
      if (a[0] !== b[0]) return a[0] < b[0];
      if (a[1] !== b[1]) return a[1] < b[1];
      for (const index of [2, 3, 4]) if (a[index] !== b[index]) return a[index] > b[index];
      const ua = a[5], ub = b[5];
      const n = Math.min(ua.length, ub.length);
      for (let i = 0; i < n; i++) if (ua[i] !== ub[i]) return ua[i] > ub[i];
      return ua.length > ub.length;
    };
    SORTS = {
      height_desc: (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
      height_width: (a, b) => b.h - a.h || b.w - a.w,
      area_desc: (a, b) => b.w * b.h - a.w * a.h,
      width_desc: (a, b) => b.w - a.w || b.h - a.h,
      max_side: (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h),
      perimeter: (a, b) => 2 * (b.w + b.h) - 2 * (a.w + a.h)
    };
    SHELF_SORTS = ["height_desc", "height_width", "area_desc", "width_desc", "max_side", "perimeter"];
    MR_SORTS = ["area_desc", "height_desc", "width_desc", "perimeter"];
    FFD_SORTS = ["area_desc", "height_desc", "max_side"];
    MR_HEUR = ["BAF", "BSSF", "BLSF", "WSSF"];
    REMNANT_HEURISTICS = ["BAF", "BSSF", "BLSF"];
    GUILLOTINE_SPLITS = ["SAS", "SLAS"];
    toUnplaced = (items = [], S) => items.map((it) => {
      const maxSide = Math.max(it.w, it.h);
      const usable = usableSheetSize(S.sheetW, S.sheetH, S);
      const sheetMax = Math.max(usable.width, usable.height);
      const reason = maxSide > sheetMax ? `too large for the sheet (${Math.round(maxSide)}mm > ${Math.round(sheetMax)}mm)` : it.part.grain ? "no space left with grain locked (rotation not allowed)" : "sheet limit reached \u2014 increase max sheets";
      return {
        name: it.part.name,
        cabName: it.part.cabName,
        w: it.part.w,
        h: it.part.h,
        material: it.part.material,
        thickness: it.part.thickness,
        reason
      };
    });
    yield0 = () => new Promise((r3) => setTimeout(r3, 0));
  }
});

// tests/cutouts.regression.test.ts
init_defaults();
import assert from "node:assert/strict";

// src/lib/dxf.ts
init_nesting();

// src/lib/model.ts
init_defaults();
init_defaults();
var hasKick = (c, S) => {
  if (typeof c === "string") return TYPE_META[c].kick;
  void S;
  return c.hasToeKick === true && TYPE_META[c.type].kick;
};
var kickH = (c, S) => hasKick(c) ? S.kickHeight : 0;
var boxHeight = (c, S) => c.height - kickH(c, S);
var backThkOf = (c, S) => c.hasBack !== false && c.backMaterial === "plywood" ? S.bodyThk : S.backThk;
var carcassDepth = (c, S) => Math.max(40, c.depth - (c.hasFronts !== false ? frontThk(c, S) : 0) - (c.hasBack !== false ? backThkOf(c, S) : 0));
function frontThk(c, S) {
  for (const r3 of c.rows) for (const col of r3.columns) if (col.door) {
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
var stackTotal = (c) => stackedHeights(c).reduce((a, h) => a + h, 0);
var bandStr = (b) => [b.top && "T", b.bottom && "B", b.left && "L", b.right && "R"].filter(Boolean).join(",") || "\u2014";
function partId(p) {
  return `${p.cabId}|${p.name}|${Math.round(p.w * 10)}x${Math.round(p.h * 10)}|${p.material}|${p.thickness}|${cutoutSignature(p)}`;
}
function canonicalPartId(p) {
  const a = Math.round(Math.min(p.w, p.h) * 10);
  const b = Math.round(Math.max(p.w, p.h) * 10);
  return `${p.cabId}|${p.name}|${a}x${b}|${p.material}|${p.thickness}|h${p.holes.length}g${p.grooves.length}|${cutoutSignature(p)}`;
}
function partToggleId(p) {
  return p.canonicalId ?? canonicalPartId(p);
}
function sidePanelOutline(cab, BH, depth) {
  const D = depth ?? cab.depth;
  if (cab.type === "L") {
    const cw = Math.min(Math.max(0, cab.lCutW), D - 10);
    const ch = Math.min(Math.max(0, cab.lCutH), BH - 10);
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
  if (cab.type === "C") {
    const cw = Math.min(Math.max(0, cab.cCutW), D - 10);
    const th = Math.min(Math.max(0, cab.cCutTopH), BH - 10);
    const mh = Math.max(0, cab.cCutMidH);
    const m0 = Math.max(0, cab.cCutOffsetFromBottom);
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
function columnLayout(cab, row2, S) {
  return columnLayoutIn(cab.width - 2 * S.bodyThk, row2.columns ?? [], S);
}
function coverThk(cv, S) {
  const mat = cv.mat ?? "mdf";
  return Number.isFinite(cv.thk) && cv.thk > 0 ? cv.thk : mat === "mdf" ? S.mdfThk : S.bodyThk;
}
var coverW0 = (cab, cv) => Number.isFinite(cv.w) && cv.w > 0 ? cv.w : cv.side === "T" || cv.side === "B" ? cab.width : cab.depth;
var coverH0 = (cab, cv) => Number.isFinite(cv.h) && cv.h > 0 ? cv.h : cv.side === "T" || cv.side === "B" ? cab.depth : cab.height;
var coverLeftThk = (cab, S, covers = cab.covers ?? []) => {
  const l = covers.find((c) => c.side === "L");
  return l ? coverThk(l, S) : 0;
};
var coverRightThk = (cab, S, covers = cab.covers ?? []) => {
  const r3 = covers.find((c) => c.side === "R");
  return r3 ? coverThk(r3, S) : 0;
};
var coverSpanWidth = (cab, S, covers = cab.covers ?? []) => Math.round((cab.width + coverLeftThk(cab, S, covers) + coverRightThk(cab, S, covers)) * 10) / 10;
function coverPanelDims(cab, S, cv, covers = cab.covers ?? []) {
  const thk = coverThk(cv, S);
  const w0 = coverW0(cab, cv);
  const w = cv.side === "T" || cv.side === "B" ? Math.max(Math.max(5, w0), coverSpanWidth(cab, S, covers)) : Math.max(5, w0);
  return { w: Math.round(w * 10) / 10, h: Math.max(5, Math.round(coverH0(cab, cv) * 10) / 10), thk };
}
function columnFaceWidth(_cab, lay, S) {
  const T = S.bodyThk;
  return lay.w + (lay.first ? T : T / 2) + (lay.last ? T : T / 2);
}
function drawerProfileOf(dr, S) {
  if (dr.profileId) {
    const liveProfile = S.drawerProfiles?.find((profile) => profile.id === dr.profileId);
    if (liveProfile) return liveProfile;
    if (dr.profileSnapshot?.id === dr.profileId) return dr.profileSnapshot;
  }
  return resolveDrawerProfile(dr.profileId, S);
}
function drawerSettingsFor(drawer, S, isKitchen = false) {
  const profile = drawerProfileOf(drawer, S);
  const length = Math.round(drawer.slideDepthCm);
  const sharedKitchenLength = isKitchen && (length === 45 || length === 50);
  const key = String(sharedKitchenLength ? 50 : length);
  const params = sharedKitchenLength ? { ...profile.parametersByLength?.["45"], ...profile.parametersByLength?.["50"] } : profile.parametersByLength?.[key] ?? {};
  const pattern = drawer.profileId ? params.holePatternX : void 0;
  return {
    ...S,
    ...params,
    drawerBoxBackDeduct: params.drawerBoxBackDeduct ?? profile.boxBackDeductByLength?.[key] ?? profile.boxBackDeduct ?? S.drawerBoxBackDeduct,
    drawerBoxDepthFix: params.drawerBoxDepthFix ?? profile.boxDepthFixByLength?.[key] ?? profile.boxDepthFix ?? S.drawerBoxDepthFix,
    slideHolePatterns: pattern ? { ...S.slideHolePatterns, [key]: pattern } : S.slideHolePatterns
  };
}
function drawerBoxDims(faceW, drawer, S) {
  const drawerSettings = drawerSettingsFor(drawer, S);
  const slideMm = drawer.slideDepthCm * 10;
  const prof = drawerProfileOf(drawer, S);
  const backDeduct = drawer.boxBackDeductOverride ?? drawerSettings.drawerBoxBackDeduct;
  const depthFix = drawer.boxDepthFixOverride ?? drawerSettings.drawerBoxDepthFix;
  const boxW = Math.max(drawerSettings.drawerBoxMinWidth, faceW - S.bodyThk - backDeduct - (drawer.hidden ? drawerSettings.drawerBoxHiddenExtra : 0));
  const boxD = Math.max(drawerSettings.drawerBoxMinDepth, slideMm - depthFix);
  const sideH = Math.max(drawerSettings.drawerSideMinHeight, drawer.frontHeight - drawerSettings.drawerSideHeightDeduct);
  const fbH = Math.max(drawerSettings.drawerFrontBackMinHeight, sideH - drawerSettings.drawerFrontBackHeightDeduct);
  return { slideMm, boxW, boxD, sideH, fbH, backDeduct, profile: prof };
}
function drawerHoleHeights(drawers, S) {
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S) : S;
    const yStart = drawerSettings.drawerHoleYStart ?? FIRST_DRAWER_HOLE_HEIGHT;
    const yStep = drawerSettings.drawerHoleYStep ?? DRAWER_HEIGHT_INCREMENT;
    const y = i === 0 ? yStart : yStep + cum;
    cum += d.frontHeight;
    return y;
  });
}
function kitchenHoleHeights(drawers, S) {
  const n = drawers.length;
  const hasManualLast = drawers.some((d) => d.isLastDrawer !== void 0);
  const lastIndex = hasManualLast ? drawers.findIndex((d) => d.isLastDrawer === true) : n - 1;
  let cum = 0;
  return drawers.map((d, i) => {
    const drawerSettings = d.slideDepthCm ? drawerSettingsFor(d, S, true) : S;
    const start = drawerSettings.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y;
    const last = drawerSettings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET;
    const y = i === lastIndex ? cum + last : i === 0 ? start : start + cum;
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
  const key = String(dCm);
  if (dr.profileId) {
    const profile = drawerProfileOf(dr, S);
    let profileKey = key;
    if (isKitchen && (dCm === 45 || dCm === 50)) {
      profileKey = profile.parametersByLength?.["50"]?.holePatternX || profile.holePatterns["50"] ? "50" : "45";
    }
    const pat = profile.parametersByLength?.[profileKey]?.holePatternX ?? profile.holePatterns[profileKey];
    if (pat && pat.length) return pat;
  }
  const pats = normalizeSlidePatterns(S.slideHolePatterns);
  if (isKitchen && (dCm === 45 || dCm === KITCHEN_SLIDE_CM)) return pats["kitchen"] ?? KITCHEN_SLIDE_PATTERN;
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
function generateCabinetParts(cab, S) {
  const T = S.bodyThk;
  const parts2 = [];
  const cabinetPly = plyMaterialOf(S, cab);
  const mk = (p) => {
    const partPly = p.material === "plywood" ? plyMaterialById(S, p.matId ?? cabinetPly.id) : null;
    const part = {
      cabId: cab.id,
      // cut list shows the cabinet size appended to the name (e.g. Base-01_600x720)
      cabName: `${cab.name}_${Math.round(cab.width)}x${Math.round(cab.height)}`,
      qty: 1,
      band: {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      note: "",
      ...p,
      // every plywood part carries the cabinet's plywood material id (same
      // thickness — the material only differs in name/color) so the cut list,
      // nesting and DXF can group them per material. An explicit p.matId wins
      // (the toe kick uses it to always come from the DEFAULT plywood).
      matId: p.matId !== void 0 ? p.matId : p.material === "plywood" ? cabinetPly.id : void 0,
      grain: p.material === "plywood" ? partPly?.solid !== true && (p.grain ?? true) : p.grain ?? false,
      w: Math.max(5, Math.round(p.w * 10) / 10),
      h: Math.max(5, Math.round(p.h * 10) / 10)
    };
    parts2.push(part);
    return part;
  };
  if (isCorner(cab.type)) buildCorner(cab, S, mk, T);
  else if (stackOn(cab)) buildStackedBody(cab, S, mk, T);
  else buildBody(cab, S, mk, T);
  (cab.covers ?? []).forEach((cv) => {
    const mat = cv.mat ?? "mdf";
    const dims = coverPanelDims(cab, S, cv);
    const thk = dims.thk;
    const w = dims.w;
    const h = dims.h;
    const label = cv.side === "L" ? "Left" : cv.side === "R" ? "Right" : cv.side === "T" ? "Top" : "Bottom";
    const tB = cv.side === "T" || cv.side === "B";
    const finish = mat === "mdf" ? cv.finish ?? S.mdfFinish : "white";
    const matId = mat === "plywood" ? cv.matId ?? plyMaterialOf(S, cab).id : void 0;
    const matName = mat === "mdf" ? finish === "oak" ? `MDF oak ${thk}mm` : `MDF white ${thk}mm` : `plywood ${thk}mm`;
    const spanNote = tB ? ` \xB7 spans cabinet ${Math.round(cab.width)} + L/R covers \u2192 ${Math.round(w)} (centered)` : "";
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
  for (const part of parts2) {
    const cutouts = (cab.cutouts ?? []).filter(
      (cutout) => cutout.partName === part.name && Math.abs(cutout.partW - part.w) < 0.05 && Math.abs(cutout.partH - part.h) < 0.05
    );
    if (cutouts.length) {
      part.cutouts = cutouts.map(({ id, shape, x, y, width, height, diameter, label }) => ({
        id,
        shape,
        x,
        y,
        width,
        height,
        diameter,
        label
      }));
    }
  }
  if (cab.qty > 1) parts2.forEach((p) => p.qty *= cab.qty);
  return parts2;
}
function fullDoorColumns(cab) {
  const cols = /* @__PURE__ */ new Set();
  cab.rows.forEach((r3) => {
    r3.columns.forEach((c, ci) => {
      if (c.door && c.door.full) cols.add(ci);
    });
  });
  return cols;
}
function buildBody(cab, S, mk, T) {
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const cabinetPly = plyMaterialOf(S, cab);
  const W = cab.width;
  const D = carcassDepth(cab, S);
  const insideW = W - 2 * T;
  const notch = isNotched(cab.type);
  const outline = sidePanelOutline(cab, BH, D);
  const sideL = mk({
    name: "Side panel L",
    w: D,
    h: BH,
    material: "plywood",
    thickness: T,
    band: { right: true },
    note: notch ? `${cab.type} notched \xB7 banding: front` : "banding: front"
  });
  const sideR = mk({
    name: "Side panel R",
    w: D,
    h: BH,
    material: "plywood",
    thickness: T,
    band: { left: true },
    note: notch ? `${cab.type} notched \xB7 mirrored \xB7 banding: front` : "mirrored \xB7 banding: front"
  });
  if (notch) {
    sideL.shape = "poly";
    sideL.outline = outline;
    sideR.shape = "poly";
    sideR.outline = mirrorOutline(outline, D);
  }
  const slot = cab.slot ?? "none";
  const slotFromFront = cab.slotFromFront != null && cab.slotFromFront > 0 ? cab.slotFromFront : S.slotFromFront;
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
  if (cab.hasBack !== false) {
    const plyBack = cab.backMaterial === "plywood";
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
  const fullDoorCols = fullDoorColumns(cab);
  let y0 = 0;
  cab.rows.forEach((row2, ri) => {
    const lays = columnLayout(cab, row2, S);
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
      const faceW = lays.length === 1 ? W : columnFaceWidth(cab, lay, S);
      const tag = lays.length > 1 ? ` R${ri + 1}C${ci + 1}` : ` R${ri + 1}`;
      buildColumn(cab, S, mk, lay, faceW, row2.h, y0, tag, {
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
function buildStackedBody(cab, S, mk, T) {
  const kick = kickH(cab, S);
  const cabinetPly = plyMaterialOf(S, cab);
  const W = cab.width;
  const D = carcassDepth(cab, S);
  const insideW = W - 2 * T;
  const heights = stackedHeights(cab);
  const fullH = heights.reduce((a, h) => a + h, 0) - kick;
  const slot = cab.slot ?? "none";
  const fullDoorCols = fullDoorColumns(cab);
  const cabDoor = cab.fullDoor && cab.fullDoor !== "off";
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
    const slotFromFront2 = cab.slotFromFront != null && cab.slotFromFront > 0 ? cab.slotFromFront : S.slotFromFront;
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
    if (cab.hasBack !== false) {
      const plyBack = cab.backMaterial === "plywood";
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
    const rows = cab.rows.map((r3, i) => ({ r: r3, i })).filter(({ r: r3 }) => (r3.box ?? 0) === bi);
    let y0 = 0;
    rows.forEach(({ r: r3, i }, idx) => {
      const lays = columnLayout(cab, r3, S);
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
          h: Math.max(20, r3.h - S.dividerDeduct),
          material: "plywood",
          thickness: T,
          band: { right: true },
          note: `side depth \xD7 row \u2212 ${S.dividerDeduct}mm \xB7 banding: front`
        });
        lay.divider = dv;
      });
      lays.forEach((lay, ci) => {
        const faceW = lays.length === 1 ? W : columnFaceWidth(cab, lay, S);
        const tag = `${bTag} R${i + 1}${lays.length > 1 ? `C${ci + 1}` : ""}`;
        buildColumn(cab, S, mk, lay, faceW, r3.h, y0, tag, {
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
      y0 += r3.h;
    });
  });
  if (cabDoor) genCabinetFullDoor(S, mk, cab);
}
function buildColumn(cab, S, mk, lay, faceW, rowH, y0, tag, sides) {
  const T = S.bodyThk;
  const col = lay.col;
  const D = carcassDepth(cab, S);
  const hasDr = columnHasDrawers(col);
  const rowY = sides.rowY ?? 0;
  const nested = col.rows ?? [];
  if (nested.length > 0) {
    const total = nested.reduce((a, r3) => a + r3.h, 0) || 1;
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
        buildColumn(cab, S, mk, sl, subFaceW, subH, sy, `${tag}.${si + 1}${subLays.length > 1 ? `C${sci + 1}` : ""}`, {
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
    const part = sides.first ? sides.L : sides.dividerL;
    if (!part) return;
    part.holes.push({ x, y: sides.first ? y : clamp(y - rowY, 8, part.h - 8), dia, depth: 12, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = "right";
  };
  const drillRight = (x, y, dia, kind) => {
    const part = sides.last ? sides.R : sides.dividerR;
    if (!part) return;
    part.holes.push({ x: D - x, y: sides.last ? y : clamp(y - rowY, 8, part.h - 8), dia, depth: 12, kind });
    if (kind === "slide") part.drawerSlideFrontEdge = "left";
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
      const dr = cab.isKitchen ? { ...dr0, hidden: false } : dr0;
      const drawerSettings = drawerSettingsFor(dr, S, cab.isKitchen);
      const pattern = resolveSlidePatternX(dr, cab.isKitchen, drawerSettings);
      const y = clamp(y0 + bank.y + effectiveDrawerHoleY(dr, col.drawers, cab.isKitchen, i, S), 12, sides.L.h - 12);
      pattern.forEach((p) => {
        const xL = D - p;
        drillLeft(xL, y, drawerSettings.slideHoleDiameter, "slide");
        drillRight(xL, y, drawerSettings.slideHoleDiameter, "slide");
      });
      if (cab.isKitchen) genKitchenDrawer(drawerSettings, mk, dr, faceW, tag, i);
      else genStandardDrawer(drawerSettings, mk, dr, faceW, tag, i, cab.width, lay.w, cab);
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
          const d2 = cab.isKitchen ? { ...dr, hidden: false } : dr;
          const drawerSettings = drawerSettingsFor(d2, S, cab.isKitchen);
          const pattern = resolveSlidePatternX(d2, cab.isKitchen, drawerSettings);
          const ySub = clamp(y0 + si * subH + subBank.y + effectiveDrawerHoleY(d2, sub.drawers, cab.isKitchen, di, S), 12, sides.L.h - 12);
          pattern.forEach((p) => {
            const xL = D - p;
            drillLeft(xL, ySub, drawerSettings.slideHoleDiameter, "slide");
            drillRight(xL, ySub, drawerSettings.slideHoleDiameter, "slide");
          });
          if (cab.isKitchen) genKitchenDrawer(drawerSettings, mk, d2, lay.w, stag, di);
          else genStandardDrawer(drawerSettings, mk, d2, lay.w, stag, di, void 0, void 0, cab);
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
function genStandardDrawer(S, mk, dr, faceW, tag, i, cabOuterW, sectionW, cab) {
  const drawerSettings = drawerSettingsFor(dr, S);
  const { boxD, sideH, fbH, slideMm, backDeduct } = drawerBoxDims(faceW, dr, drawerSettings);
  const dt = drawerSettings.drawerThk;
  const label = dr.hidden ? "Hidden drawer" : "Drawer";
  const secW = sectionW ?? faceW;
  const outerW = cabOuterW ?? faceW;
  if (dr.frontMdf) {
    if (dr.hidden) {
      mk({
        name: `${label} front${tag} #${i + 1}`,
        w: Math.max(60, secW - drawerSettings.hiddenFrontDeduct),
        h: dr.frontHeight - S.doorGap,
        material: "mdf",
        thickness: S.mdfThk,
        band: mdfBand(S),
        grain: false,
        note: `inlaid ${drawerSettings.hiddenFrontInset}mm inside \xB7 section width \u2212 ${drawerSettings.hiddenFrontDeduct} \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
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
  const grooveLen = Math.max(drawerSettings.drawerGrooveMinLength, boxD - drawerSettings.grooveShorter);
  const gInset = (boxD - grooveLen) / 2;
  const side = mk({
    name: `${label} side${tag} #${i + 1}`,
    w: boxD,
    h: sideH,
    drawerSlideLengthMm: slideMm,
    drawerSlideAxis: "x",
    qty: 2,
    material: "plywood",
    thickness: dt,
    band: { top: true },
    note: `groove ${drawerSettings.grooveWidth}mm \xD7 ${Math.round(grooveLen)}mm (slider ${Math.round(boxD)}mm \u2212 ${drawerSettings.grooveShorter}) @ ${drawerSettings.grooveFromBottom}mm from bottom`
  });
  const gy = drawerSettings.grooveFromBottom;
  side.grooves.push({ x1: gInset, y1: gy, x2: gInset + grooveLen, y2: gy + drawerSettings.grooveWidth, width: drawerSettings.grooveWidth });
  const fbW = Math.max(drawerSettings.drawerBoxMinWidth, outerW - drawerSettings.drawerBoxFrontDeduct - backDeduct - (dr.hidden ? drawerSettings.drawerBoxHiddenExtra : 0));
  const back = mk({
    name: `${label} box back${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width \u2212 ${drawerSettings.drawerBoxFrontDeduct} \u2212 ${backDeduct}${dr.hidden ? ` \u2212 ${drawerSettings.drawerBoxHiddenExtra} (hidden)` : ""}`
  });
  back.holes.push({ x: drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: dt, kind: "shelf" });
  back.holes.push({ x: fbW - drawerSettings.drawerCornerHoleOffset, y: drawerSettings.drawerCornerHoleOffset, dia: drawerSettings.drawerCornerHoleDiameter, depth: dt, kind: "shelf" });
  mk({
    name: `${label} box front${tag} #${i + 1}`,
    w: fbW,
    h: fbH,
    material: "plywood",
    thickness: dt,
    note: `outer width \u2212 ${drawerSettings.drawerBoxFrontDeduct} \u2212 ${backDeduct}${dr.hidden ? ` \u2212 ${drawerSettings.drawerBoxHiddenExtra} (hidden)` : ""}`
  });
  const cabinetPly = cab ? plyMaterialOf(S, cab) : plyMaterialById(S, null);
  const botW = fbW + drawerSettings.drawerBottomWidthExtra;
  mk({
    name: `${label} bottom${tag} #${i + 1}`,
    w: botW,
    h: boxD,
    material: "back",
    thickness: drawerSettings.drawerBottomThk,
    matId: cabinetPly.id,
    grain: cabinetPly.solid !== true,
    note: `veneer drawer bottom \xB7 follows ${cabinetPly.name}${cabinetPly.solid !== true ? " \xB7 grain locked" : ""}`
  });
}
function genKitchenDrawer(S, mk, dr, faceW, tag, i) {
  const drawerSettings = drawerSettingsFor(dr, S, true);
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
      note: `${dr.hidden ? `inlaid ${drawerSettings.hiddenFrontInset}mm inside` : "overlay front"} \xB7 kitchen \xB7 ${mdfBanded(S) ? "MDF oak \xB7 banding: LWLW" : "MDF white \xB7 no banding"}`
    });
  mk({
    name: `${label} bottom${tag} #${i + 1}`,
    w: Math.max(drawerSettings.kitchenDrawerMinWidth, faceW - drawerSettings.kitchenDrawerBottomWidthDeduct - (dr.hidden ? drawerSettings.kitchenDrawerHiddenExtra : 0)),
    h: Math.max(drawerSettings.kitchenDrawerMinDepth, slideCm * 10 - drawerSettings.kitchenDrawerBottomDepthDeduct),
    material: "plywood",
    thickness: drawerSettings.kitchenDrawerBoxThk,
    grain: false,
    note: `${slideCm * 10}mm slide (by chosen depth)`
  });
  mk({
    name: `${label} back${tag} #${i + 1}`,
    w: Math.max(drawerSettings.kitchenDrawerMinWidth, faceW - drawerSettings.kitchenDrawerBackWidthDeduct - (dr.hidden ? drawerSettings.kitchenDrawerHiddenExtra : 0)),
    h: dr.frontHeight <= drawerSettings.kitchenDrawerBackHeightThreshold ? drawerSettings.kitchenDrawerBackHeightShort : drawerSettings.kitchenDrawerBackHeightTall,
    material: "plywood",
    thickness: drawerSettings.kitchenDrawerBoxThk
  });
}
function genCabinetFullDoor(S, mk, cab) {
  const fd = cab.fullDoor;
  if (!fd || fd === "off") return;
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const raw = fd;
  const isGlass = raw.startsWith("glass");
  const suffix = raw.includes("-") ? raw.split("-")[1] : "";
  const type = suffix === "double" ? "double" : suffix === "left" || suffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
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
    hingeCount: cab.fullDoorHinges,
    hOverride: cab.fullDoorHOverride != null && cab.fullDoorHOverride > 0 ? cab.fullDoorHOverride : void 0,
    wOverride: cab.fullDoorWOverride != null && cab.fullDoorWOverride > 0 ? cab.fullDoorWOverride : void 0
  };
  genDoor(S, mk, door, cab.width, BH, " CABINET");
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
function buildCorner(cab, S, mk, T) {
  const kick = kickH(cab, S);
  const BH = cab.height - kick;
  const W = cab.width;
  const D = cab.depth;
  const K = Math.min(220, Math.round(Math.min(W, D) * 0.32));
  const Ld = Math.round(Math.hypot(W - K, D - K));
  mk({ name: "Back panel R (wall)", w: W, h: BH, material: "plywood", thickness: T, band: { top: true } });
  mk({ name: "Back panel L (wall)", w: D, h: BH, material: "plywood", thickness: T, band: { top: true } });
  const bot = mk({ name: "Bottom (pentagon)", w: W, h: D, material: "plywood", thickness: T, grain: false, note: "5-sided" });
  bot.shape = "poly";
  bot.outline = pentagonOutline(W, D, K);
  if (cab.type === "cornerWall") {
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
  cab.rows.forEach((row2, ri) => {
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
    if (columnHasDrawers(col)) col.drawers.forEach((dr, i) => genStandardDrawer(S, mk, dr, Ld, ` R${ri + 1}`, i, void 0, void 0, cab));
  });
}
function partKey(p) {
  const hs = p.holes.map((h) => `${r2(h.x)},${r2(h.y)},${r2(h.dia)},${h.kind}`).join(";");
  const gs = p.grooves.map((g) => `${r2(g.x1)},${r2(g.y1)},${r2(g.x2)},${r2(g.y2)}`).join(";");
  const ol = p.outline.map(([x, y]) => `${r2(x)},${r2(y)}`).join(";");
  const cs = cutoutSignature(p);
  return [p.name, p.cabName, r2(p.w), r2(p.h), p.material, p.matId ?? "", p.thickness, p.shape, ol, bandStr(p.band), p.note, hs, gs, cs, p.drawerSlideLengthMm ?? "", p.drawerSlideAxis ?? "", p.drawerSlideFrontEdge ?? ""].join("|");
}
var r2 = (n) => Math.round(n * 100) / 100;
var cutoutSignature = (p) => (p.cutouts ?? []).map((c) => `${c.shape},${r2(c.x)},${r2(c.y)},${r2(c.width ?? 0)},${r2(c.height ?? 0)},${r2(c.diameter ?? 0)},${c.label ?? ""}`).join(";");
function mergePieces(parts2) {
  const map = /* @__PURE__ */ new Map();
  parts2.forEach((p) => {
    const k = partKey(p);
    const ex = map.get(k);
    if (ex) ex.qty += p.qty;
    else map.set(k, { ...p });
  });
  return [...map.values()];
}
function rotate90(p, noteSuffix) {
  const w = p.w;
  const rot = ([x, y]) => [y, w - x];
  const rotateCutout = (cutout) => {
    if (cutout.shape === "circle") {
      const [x, y] = rot([cutout.x, cutout.y]);
      return { ...cutout, x, y };
    }
    const width = cutout.width ?? 0;
    const height = cutout.height ?? 0;
    const corners = [
      rot([cutout.x, cutout.y]),
      rot([cutout.x + width, cutout.y]),
      rot([cutout.x + width, cutout.y + height]),
      rot([cutout.x, cutout.y + height])
    ];
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    return {
      ...cutout,
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys)
    };
  };
  return {
    ...p,
    w: p.h,
    h: p.w,
    drawerSlideAxis: p.drawerSlideAxis ? p.drawerSlideAxis === "x" ? "y" : "x" : void 0,
    drawerSlideFrontEdge: p.drawerSlideFrontEdge ? { top: "right", right: "bottom", bottom: "left", left: "top" }[p.drawerSlideFrontEdge] : void 0,
    band: { top: p.band.left, right: p.band.top, bottom: p.band.right, left: p.band.bottom },
    holes: p.holes.map((h) => {
      const [x, y] = rot([h.x, h.y]);
      return { ...h, x, y };
    }),
    grooves: p.grooves.map((g) => {
      const [x1, y1] = rot([g.x1, g.y1]);
      const [x2, y2] = rot([g.x2, g.y2]);
      return { ...g, x1: Math.min(x1, x2), y1: Math.min(y1, y2), x2: Math.max(x1, x2), y2: Math.max(y1, y2) };
    }),
    cutouts: p.cutouts?.map(rotateCutout),
    outline: p.outline.length > 2 ? p.outline.map(rot) : p.outline,
    note: p.note ? `${p.note} \xB7 ${noteSuffix}` : noteSuffix
  };
}
function rotatePartOnce(p) {
  if (p.noRotate) return p;
  return rotate90(p, "rotated 90\xB0");
}
function rotatePartManual(p) {
  return rotate90(p, "manual 90\xB0");
}
function applyGrain(parts2, S, ov = {}) {
  return parts2.map((p) => {
    const id = partId(p);
    const cid = canonicalPartId(p);
    const locked = id in ov ? ov[id] : cid in ov ? ov[cid] : S.grainLock ? true : p.grain;
    return { ...p, grain: locked };
  });
}
function applyManualRotation(parts2, rot = {}) {
  if (!rot || Object.keys(rot).length === 0) return parts2;
  return parts2.map((p) => rot[canonicalPartId(p)] ? rotatePartManual(p) : p);
}
function generatePanelParts(panels, S) {
  const out = [];
  const usedNumbers = /* @__PURE__ */ new Set();
  for (const pn of panels ?? []) {
    if (!pn || !(pn.w > 0) || !(pn.h > 0)) continue;
    const mat = pn.material ?? "plywood";
    const autoThk = mat === "mdf" ? S.mdfThk : mat === "back" ? S.backThk : S.bodyThk;
    const thk = pn.thk > 0 ? Math.round(pn.thk * 10) / 10 : autoThk;
    const finish = mat === "mdf" ? pn.finish ?? S.mdfFinish : "white";
    const grain = pn.grain ?? (mat === "plywood" ? plyMaterialById(S, pn.matId ?? null).solid !== true : finish === "oak");
    const baseName = (pn.name || "Panel").trim() || "Panel";
    let numLabel = "";
    const n = Math.round(pn.number ?? 0);
    if (Number.isFinite(n) && n > 0) {
      let label = `P${n}`;
      for (let i = 0; usedNumbers.has(label); i++) label = `P${n}-${String.fromCharCode(65 + i)}`;
      usedNumbers.add(label);
      numLabel = label;
    }
    const pack = Math.max(1, Math.round(pn.pack ?? 1));
    const note = mat === "mdf" ? `raw panel \xB7 MDF ${thk}mm \xB7 ${finish === "oak" ? "oak \xB7 banding: LWLW" : "white \xB7 no banding"}` : mat === "back" ? `raw panel \xB7 veneer ${thk}mm` : `raw panel \xB7 plywood ${thk}mm \xB7 banding: LWLW`;
    out.push({
      cabId: `panel:${pn.id}`,
      cabName: "Panel",
      name: numLabel ? `${numLabel} \xB7 ${baseName}` : baseName,
      w: Math.max(5, Math.round(pn.w * 10) / 10),
      h: Math.max(5, Math.round(pn.h * 10) / 10),
      qty: pack,
      material: mat,
      thickness: thk,
      // Resolve an unspecified panel material to the same concrete project
      // default id used by cabinet parts, so they share a nesting group.
      matId: mat === "plywood" ? pn.matId ?? defaultPlyId(S) : void 0,
      band: mat === "plywood" ? { top: true, bottom: true, left: true, right: true } : mat === "mdf" ? mdfBand(S, finish) : {},
      holes: [],
      grooves: [],
      shape: "rect",
      outline: [],
      grain,
      note: pack > 1 ? `${note} \xB7 pack \xD7${pack}` : note
    });
  }
  return out;
}
function allParts(cabs, S, ov = {}, panels = [], rot = {}, skip = {}, size = {}) {
  const panelParts = generatePanelParts(panels, S).map(rotatePartOnce);
  const rotated = cabs.flatMap((c) => generateCabinetParts(c, S)).map(rotatePartOnce);
  const out = applyGrain(applyManualRotation([...panelParts, ...rotated], rot), S, ov);
  if (Object.keys(skip).length === 0 && Object.keys(size).length === 0) return out;
  return out.map((p) => {
    let q = { ...p, canonicalId: canonicalPartId(p) };
    const cid = partToggleId(q);
    if (skip[cid]) q = { ...q, skipNest: true };
    const so = size[cid];
    if (so && Number.isFinite(so.w) && so.w > 0 && Number.isFinite(so.h) && so.h > 0) {
      q = { ...q, w: so.w, h: so.h, sizeOverride: { w: so.w, h: so.h } };
    }
    return q;
  });
}
function allPartsMerged(cabs, S, ov = {}, panels = [], rot = {}, skip = {}, size = {}, cutList = {}) {
  const merged = mergePieces(allParts(cabs, S, ov, panels, rot, skip, size));
  if (Object.keys(skip).length === 0 && Object.keys(size).length === 0 && Object.keys(cutList).length === 0) return merged;
  return merged.map((p) => {
    let q = p;
    const cid = partToggleId(p);
    if (skip[cid]) q = { ...q, skipNest: true };
    const so = size[cid];
    if (so && Number.isFinite(so.w) && so.w > 0 && Number.isFinite(so.h) && so.h > 0) {
      q = { ...q, w: so.w, h: so.h, sizeOverride: { w: so.w, h: so.h } };
    }
    const cut = cutList[cid];
    if (cut) {
      q = {
        ...q,
        ...cut.number !== void 0 ? { partNumber: cut.number } : {},
        ...Number.isFinite(cut.qty) ? { qty: Math.max(1, Math.round(cut.qty)) } : {}
      };
    }
    return q;
  });
}
function validateCabinet(c, S) {
  const out = [];
  const BH = boxHeight(c, S);
  const sum = c.rows.reduce((a, r3) => a + r3.h, 0);
  if (stackOn(c)) {
    const heights = stackedHeights(c);
    if (Math.abs(stackTotal(c) - c.height) > 0.5)
      out.push({ level: "err", msg: `Boxes \u03A3 ${Math.round(stackTotal(c))}mm \u2260 cabinet height ${Math.round(c.height)}mm` });
    heights.forEach((bh, bi) => {
      const bsum = c.rows.filter((r3) => (r3.box ?? 0) === bi).reduce((a, r3) => a + r3.h, 0);
      const target = bi === 0 ? bh - kickH(c, S) : bh;
      if (Math.abs(bsum - target) > 0.5)
        out.push({
          level: "err",
          msg: `Box ${bi + 1}: rows \u03A3 ${Math.round(bsum)}mm \u2260 box ${Math.round(target)}mm = ${Math.round(Math.abs(target - bsum))}mm ${bsum < target ? "missing" : "over"}`
        });
    });
    if (c.rows.some((r3) => (r3.box ?? 0) >= heights.length))
      out.push({ level: "err", msg: "A row is assigned to a box that no longer exists" });
  } else if (Math.abs(sum - BH) > 0.5) {
    const diff = Math.round(Math.abs(BH - sum));
    const dir = sum < BH ? "missing" : "over";
    out.push({ level: "err", msg: `Row heights \u03A3 ${Math.round(sum)}mm \u2260 box height ${Math.round(BH)}mm = ${diff}mm ${dir}` });
  }
  if (c.width <= 0 || c.height <= 0) out.push({ level: "err", msg: "Dimensions must be greater than zero" });
  if (c.depth < 50) out.push({ level: "err", msg: "Cabinet depth must be at least 50mm" });
  if (c.rows.length === 0) out.push({ level: "warn", msg: "No rows defined \u2014 empty carcass" });
  if (stackOn(c) && isCorner(c.type))
    out.push({ level: "err", msg: "Stacked boxes are not supported on corner cabinets" });
  else if (stackOn(c) && isNotched(c.type))
    out.push({ level: "warn", msg: "Stacked boxes drop the L/C side notch \u2014 use one box" });
  if (isNotched(c.type)) {
    if (c.type === "L" && (c.lCutW <= 0 || c.lCutH <= 0)) out.push({ level: "warn", msg: "L notch is zero \u2014 panel will be a plain rectangle" });
    if (c.type === "C" && c.cCutOffsetFromBottom + c.cCutMidH > BH - c.cCutTopH)
      out.push({ level: "warn", msg: "C mid notch overlaps the top notch \u2014 it will be clipped" });
  }
  if ((c.slot ?? "none") !== "none" && (isCorner(c.type) || isNotched(c.type)))
    out.push({ level: "warn", msg: "Linear slot is skipped on corner / notched side panels" });
  c.rows.forEach((r3, i) => {
    const lays = columnLayout(c, r3, S);
    const used = lays.reduce((a, l) => a + l.w, 0) + Math.max(0, lays.length - 1) * S.bodyThk;
    if (lays.length > 1 && used > c.width - 2 * S.bodyThk + 1)
      out.push({ level: "err", msg: `Row ${i + 1}: columns \u03A3 ${Math.round(used)}mm exceed inner width ${Math.round(c.width - 2 * S.bodyThk)}mm` });
    lays.forEach((lay, ci) => {
      const col = lay.col;
      const label = lays.length > 1 ? `Row ${i + 1} col ${ci + 1}` : `Row ${i + 1}`;
      const faceW = lays.length === 1 ? c.width : columnFaceWidth(c, lay, S);
      if (columnHasDrawers(col)) {
        const fh = col.drawers.reduce((a, d) => a + d.frontHeight, 0);
        if (Math.abs(fh - r3.h) > 20) out.push({ level: "warn", msg: `${label}: drawer fronts \u03A3${Math.round(fh)}mm vs row ${Math.round(r3.h)}mm` });
        col.drawers.forEach((d, di) => {
          if (d.slideDepthCm * 10 > c.depth) out.push({ level: "warn", msg: `${label}: ${d.slideDepthCm * 10}mm slide deeper than cabinet (${c.depth}mm)` });
          if (d.profileId) {
            const prof = drawerProfileOf(d, S);
            const lengthCm = Math.round(d.slideDepthCm);
            const profileIssues = validateDrawerProfile(prof).filter((issue) => issue.lengthCm === lengthCm);
            for (const issue of profileIssues) {
              out.push({
                level: issue.level === "error" ? "err" : "warn",
                msg: `${label}: drawer ${di + 1} \u2014 ${prof.brand} ${prof.model}: ${issue.message}`
              });
            }
            if (!prof.verified) {
              out.push({ level: "warn", msg: `${label}: drawer ${di + 1} uses UNVERIFIED profile "${prof.brand} ${prof.model}" \u2014 verify against the manufacturer drawing` });
            }
            const live = S.drawerProfiles?.find((p) => p.id === d.profileId);
            if (d.pinnedProfileSig && live && d.pinnedProfileSig !== profileSignature(live)) {
              out.push({ level: "warn", msg: `${label}: drawer ${di + 1} \u2014 library profile "${prof.brand} ${prof.model}" changed since assignment; this drawer now uses the updated configuration.` });
            }
          }
        });
        {
          const Dv = carcassDepth(c, S);
          const bkV = drawerBank(col, r3.h, S);
          col.drawers.forEach((d, di) => {
            const pat = resolveSlidePatternX(d, c.isKitchen, S);
            const bad = pat.filter((v) => !Number.isFinite(v) || v < 0);
            if (bad.length) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X has invalid values (${bad.join(", ")}) \u2014 check Settings \u2192 Drilling` });
            const maxX = Math.max(...pat);
            if (Number.isFinite(maxX) && maxX > Dv) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide-hole X ${maxX}mm exceeds carcass depth ${Math.round(Dv)}mm \u2014 holes would miss the panel` });
            const hy = bkV.y + effectiveDrawerHoleY(d, col.drawers, c.isKitchen, di, S);
            if (hy > r3.h - 12) out.push({ level: "warn", msg: `${label}: drawer ${di + 1} slide holes at Y ${Math.round(hy)}mm fall outside the row (${Math.round(r3.h)}mm)` });
          });
        }
        if (findNearestDrawerDepth(c.depth) < 25) out.push({ level: "warn", msg: `${label}: too shallow for any slide` });
      } else if (col.door && !col.fixed) {
        const { w: dw, h: dh } = doorDims(faceW, r3.h, col.door, S);
        if (dw < 130) out.push({ level: "warn", msg: `${label}: door leaf ${Math.round(dw)}mm wide (too narrow)` });
        if (dw > 620) out.push({ level: "warn", msg: `${label}: door leaf ${Math.round(dw)}mm wide (consider double)` });
        if (dh >= 900 && doorHingeCount(dh) < 3) out.push({ level: "warn", msg: `${label}: tall door needs 3 hinges` });
      }
      if (!columnHasDrawers(col) && col.shelves > 0) {
        const gap = shelfGap(r3.h, col.shelves, S);
        if (gap < S.shelfGapMin - 25 || gap > S.shelfGapMax + 25)
          out.push({ level: "warn", msg: `${label}: shelf gap ${Math.round(gap)}mm outside ${S.shelfGapMin}\u2013${S.shelfGapMax}mm` });
      }
    });
  });
  return out;
}

// src/lib/dxf.ts
init_defaults();
var holeLayer = (kind) => kind === "shelf" ? "SHELF_HOLES" : kind === "hinge" ? "HINGE_HOLES" : "SLIDE_HOLES";
var isDrawerBoxPart = (p) => /drawer/i.test(p.name) && !/front/i.test(p.name);
var esc = (s) => s.replace(/[^\x20-\x7E]/g, "?");
var line = (l, x1, y1, x2, y2) => `0
LINE
8
${l}
10
${r(x1)}
20
${r(y1)}
30
0
11
${r(x2)}
21
${r(y2)}
31
0
`;
var circle = (l, x, y, rad) => `0
CIRCLE
8
${l}
10
${r(x)}
20
${r(y)}
30
0
40
${r(rad)}
`;
var text = (l, x, y, h, t) => `0
TEXT
8
${l}
10
${r(x)}
20
${r(y)}
30
0
40
${r(h)}
1
${esc(t)}
`;
var r = (n) => (Math.round(n * 1e3) / 1e3).toString();
function buildDxfForSheet(sheet, labels, opts) {
  let e = "";
  const ox = 0;
  sheet.placed.forEach((pp) => {
    const { x, y, part } = pp;
    if (part.material === "glass" || part.reference) return;
    const pts = placedOutline(pp);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      e += line("CUT", ox + x + a[0], y + a[1], ox + x + b[0], y + b[1]);
    }
    part.holes.forEach((hl) => {
      if (hl.kind === "hinge") return;
      const [hx, hy] = pp.rotated ? rotPoint(hl.x, hl.y, part.w) : [hl.x, hl.y];
      e += circle(holeLayer(hl.kind), ox + x + hx, y + hy, hl.dia / 2);
    });
    part.grooves.forEach((gr) => {
      const layer = gr.kind === "slot" ? "SLOT" : "DRAWER_GROOVE";
      const corners = [
        [gr.x1, gr.y1],
        [gr.x2, gr.y1],
        [gr.x2, gr.y2],
        [gr.x1, gr.y2]
      ].map((c) => pp.rotated ? rotPoint(c[0], c[1], part.w) : [c[0], c[1]]);
      for (let i = 0; i < 4; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % 4];
        e += line(layer, ox + x + a[0], y + a[1], ox + x + b[0], y + b[1]);
      }
    });
    (part.cutouts ?? []).forEach((cutout) => {
      const mapPoint = (px, py) => pp.rotated ? rotPoint(px, py, part.w) : [px, py];
      if (cutout.shape === "circle") {
        const dia = cutout.diameter;
        if (!Number.isFinite(cutout.x) || !Number.isFinite(cutout.y) || !Number.isFinite(dia) || !dia || dia <= 0) return;
        const [cx, cy] = mapPoint(cutout.x, cutout.y);
        e += circle("CUTOUTS", ox + x + cx, y + cy, dia / 2);
        return;
      }
      const width = cutout.width;
      const height = cutout.height;
      if (!Number.isFinite(cutout.x) || !Number.isFinite(cutout.y) || !Number.isFinite(width) || !Number.isFinite(height) || !width || !height || width <= 0 || height <= 0) return;
      const corners = [
        mapPoint(cutout.x, cutout.y),
        mapPoint(cutout.x + width, cutout.y),
        mapPoint(cutout.x + width, cutout.y + height),
        mapPoint(cutout.x, cutout.y + height)
      ];
      for (let i = 0; i < corners.length; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % corners.length];
        e += line("CUTOUTS", ox + x + a[0], y + a[1], ox + x + b[0], y + b[1]);
      }
    });
    if ((opts?.bandMarkers ?? true) && part.shape === "rect" && !isDrawerBoxPart(part)) {
      const b = part.band;
      const phys = pp.rotated ? { top: b.left, right: b.top, bottom: b.right, left: b.bottom } : { top: b.top, right: b.right, bottom: b.bottom, left: b.left };
      const W = pp.w;
      const H = pp.h;
      const ins = 8;
      const len = 25;
      const half = 7;
      const step = 60;
      const tri = (px, py, dx, dy) => {
        const bx = px - dx * len;
        const by = py - dy * len;
        const ox2 = -dy * half;
        const oy = dx * half;
        e += line("BANDING", px, py, bx + ox2, by + oy);
        e += line("BANDING", bx + ox2, by + oy, bx - ox2, by - oy);
        e += line("BANDING", bx - ox2, by - oy, px, py);
      };
      const arrows = (edge) => {
        const horizontal = edge === "top" || edge === "bottom";
        const span = horizontal ? W : H;
        const n = span >= 2 * step + 40 ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const p = span / 2 + (i - (n - 1) / 2) * step;
          if (edge === "top") tri(ox + x + p, y + H - ins, 0, 1);
          else if (edge === "bottom") tri(ox + x + p, y + ins, 0, -1);
          else if (edge === "left") tri(ox + x + ins, y + p, -1, 0);
          else tri(ox + x + W - ins, y + p, 1, 0);
        }
      };
      if (phys.top) arrows("top");
      if (phys.bottom) arrows("bottom");
      if (phys.left) arrows("left");
      if (phys.right) arrows("right");
    }
    if (labels) {
      const pw = pp.w;
      const ph = pp.h;
      const lines = [
        part.cabName,
        part.name,
        `${part.w} x ${part.h}${pp.rotated ? " R90" : ""}`
      ].filter(Boolean);
      const pad = Math.min(6, pw * 0.04, ph * 0.04);
      const avail = Math.max(4, pw - 2 * pad);
      const longest = lines.reduce((a, s) => Math.max(a, s.length), 1);
      let size = Math.min(avail / (0.62 * longest), (ph - 2 * pad) / (lines.length * 1.5), 14);
      size = Math.max(1.6, size);
      const tx = ox + x + pad;
      const top = y + ph / 2 + (lines.length - 1) * size * 1.4 / 2;
      lines.forEach((ln, i) => {
        e += text("LABEL", tx, top - i * size * 1.4 - size / 2, size, ln);
      });
    }
  });
  return e;
}

// src/lib/export.ts
init_nesting();
init_defaults();
function projectJson(cabs, S, project, customers, library, grain, rotation, skipNest, sizeOverride, cutListOverrides) {
  return JSON.stringify({ version: SETTINGS_VERSION, settings: S, cabinets: cabs, project, customers, library, grain, rotation, skipNest, sizeOverride, cutListOverrides }, null, 2);
}
async function readProjectFile(file) {
  const text2 = await file.text();
  const data = JSON.parse(text2);
  if (Array.isArray(data)) return { cabinets: data };
  if (data.cabinets)
    return {
      cabinets: data.cabinets,
      settings: data.settings,
      project: data.project,
      customers: data.customers,
      library: data.library,
      grain: data.grain,
      rotation: data.rotation,
      // cut-list overrides are part of the saved project — dropping them made
      // skipped parts re-appear in nesting and size edits vanish on reopen
      skipNest: data.skipNest && typeof data.skipNest === "object" ? data.skipNest : {},
      sizeOverride: data.sizeOverride && typeof data.sizeOverride === "object" ? data.sizeOverride : {},
      cutListOverrides: data.cutListOverrides && typeof data.cutListOverrides === "object" ? data.cutListOverrides : {}
    };
  throw new Error("Invalid project file");
}

// src/lib/preflight.ts
init_defaults();
init_nesting();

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
function circleIntersectsBounds(circle2, bounds) {
  const nearestX = Math.max(bounds.left, Math.min(circle2.x, bounds.right));
  const nearestY = Math.max(bounds.bottom, Math.min(circle2.y, bounds.top));
  return Math.hypot(circle2.x - nearestX, circle2.y - nearestY) < circle2.radius - 0.01;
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
    const cross = (p, q, r3) => (q[0] - p[0]) * (r3[1] - p[1]) - (q[1] - p[1]) * (r3[0] - p[0]);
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

// src/lib/preflight.ts
function collectProductionIssues(cabinets, settings2, panels = [], sizeOverride = {}, grain = {}, rotation = {}, skipNest = {}, cutListOverrides = {}) {
  const issues = [];
  const activeMachine = settings2.machineProfiles?.find((profile) => profile.id === settings2.activeMachineProfileId);
  const activeToolDiameter = activeMachine?.toolDiameter ?? settings2.bitDiameter;
  for (const issue of validateSettings(settings2)) {
    issues.push({ level: issue.level, area: "Settings", message: issue.message, targetTab: "settings" });
  }
  for (const cabinet2 of cabinets) {
    for (const issue of validateCabinet(cabinet2, settings2)) {
      issues.push({
        level: issue.level === "err" ? "error" : "warning",
        area: cabinet2.name,
        message: issue.msg,
        targetTab: "edit",
        cabinetId: cabinet2.id
      });
    }
    const baseParts = generateCabinetParts(cabinet2, settings2);
    for (const cutout of cabinet2.cutouts ?? []) {
      const target = baseParts.find(
        (part) => part.name === cutout.partName && Math.abs(part.w - cutout.partW) < 0.05 && Math.abs(part.h - cutout.partH) < 0.05
      );
      if (!target) {
        issues.push({
          level: "error",
          area: cabinet2.name,
          message: `Cutout "${cutout.label || cutout.id}" targets a panel that no longer exists (${cutout.partName} ${cutout.partW}\xD7${cutout.partH}mm).`,
          targetTab: "drill",
          cabinetId: cabinet2.id
        });
      }
    }
  }
  for (const panel of panels) {
    if (!Number.isFinite(panel.w) || !Number.isFinite(panel.h) || panel.w <= 0 || panel.h <= 0) {
      issues.push({ level: "error", area: panel.name, message: "Panel length and width must be finite values greater than zero.", targetTab: "cut" });
    }
    if (panel.pack != null && (!Number.isFinite(panel.pack) || panel.pack < 1)) {
      issues.push({ level: "error", area: panel.name, message: "Panel pack quantity must be at least one.", targetTab: "cut" });
    }
  }
  if (settings2.sheetMargin < settings2.bitDiameter / 2) {
    issues.push({
      level: "warning",
      area: "Nesting",
      message: `Sheet edge margin (${settings2.sheetMargin}mm) is less than half the router bit diameter (${settings2.bitDiameter / 2}mm).`,
      targetTab: "settings"
    });
  }
  if (settings2.partClearance < settings2.bitDiameter) {
    issues.push({
      level: "warning",
      area: "Nesting",
      message: `Part clearance (${settings2.partClearance}mm) is less than the router bit diameter (${settings2.bitDiameter}mm).`,
      targetTab: "settings"
    });
  }
  const generatedParts = allPartsMerged(cabinets, settings2, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides);
  for (const part of generatedParts) {
    const area = `${part.cabName} \xB7 ${part.name}`;
    if (!Number.isFinite(part.w) || !Number.isFinite(part.h) || part.w <= 0 || part.h <= 0) {
      issues.push({
        level: "error",
        area,
        message: "Generated part dimensions must be finite values greater than zero.",
        targetTab: part.cabId.startsWith("panel:") ? "cut" : "edit",
        cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
      });
      continue;
    }
    if (!Number.isInteger(part.qty) || part.qty < 1) {
      issues.push({
        level: "error",
        area,
        message: "Generated part quantity must be a positive whole number.",
        targetTab: part.cabId.startsWith("panel:") ? "cut" : "edit",
        cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
      });
    }
    if (!part.reference && !part.skipNest) {
      const canRotate = !settings2.grainLock && !part.grain && !part.noRotate;
      const fits = (sheetW, sheetH) => part.w <= sheetW && part.h <= sheetH || canRotate && part.h <= sheetW && part.w <= sheetH;
      let sheet = sheetDimsFor(part.material, settings2);
      if (part.material === "mdf" && settings2.mdfSheet === "auto" && !fits(sheet.w - 2 * settings2.sheetMargin, sheet.h - 2 * settings2.sheetMargin)) {
        const large = { w: 3050, h: 1220 };
        if (fits(large.w - 2 * settings2.sheetMargin, large.h - 2 * settings2.sheetMargin)) sheet = large;
      }
      if (!fits(sheet.w - 2 * settings2.sheetMargin, sheet.h - 2 * settings2.sheetMargin)) {
        issues.push({
          level: "warning",
          area,
          message: `${Math.round(part.w)}\xD7${Math.round(part.h)}mm part cannot fit the configured ${sheet.w}\xD7${sheet.h}mm sheet with the current edge margin and rotation/grain rules.`,
          targetTab: "nest",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
      }
    }
    if (part.reference) continue;
    for (const hole of part.holes) {
      const radius = hole.dia / 2;
      if (!Number.isFinite(hole.x) || !Number.isFinite(hole.y) || !Number.isFinite(hole.dia) || !Number.isFinite(hole.depth) || hole.dia <= 0 || hole.depth <= 0 || hole.x - radius < -0.01 || hole.y - radius < -0.01 || hole.x + radius > part.w + 0.01 || hole.y + radius > part.h + 0.01) {
        issues.push({
          level: "error",
          area,
          message: `${hole.kind} drilling hole (${hole.x}, ${hole.y}) \xD8${hole.dia}mm is invalid or intersects the part edge (${part.w}\xD7${part.h}mm).`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
      }
    }
    for (const groove of part.grooves) {
      if (!Number.isFinite(groove.x1) || !Number.isFinite(groove.y1) || !Number.isFinite(groove.x2) || !Number.isFinite(groove.y2) || !Number.isFinite(groove.width) || groove.width <= 0 || Math.min(groove.x1, groove.x2) < -0.01 || Math.max(groove.x1, groove.x2) > part.w + 0.01 || Math.min(groove.y1, groove.y2) < -0.01 || Math.max(groove.y1, groove.y2) > part.h + 0.01) {
        issues.push({
          level: "error",
          area,
          message: `Groove geometry is invalid or extends outside the ${part.w}\xD7${part.h}mm part.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
      }
    }
    for (const cutout of part.cutouts ?? []) {
      const dimensions = cutout.shape === "circle" ? { left: cutout.x - (cutout.diameter ?? 0) / 2, right: cutout.x + (cutout.diameter ?? 0) / 2, bottom: cutout.y - (cutout.diameter ?? 0) / 2, top: cutout.y + (cutout.diameter ?? 0) / 2, valid: Number.isFinite(cutout.diameter) && (cutout.diameter ?? 0) > 0 } : { left: cutout.x, right: cutout.x + (cutout.width ?? 0), bottom: cutout.y, top: cutout.y + (cutout.height ?? 0), valid: Number.isFinite(cutout.width) && Number.isFinite(cutout.height) && (cutout.width ?? 0) > 0 && (cutout.height ?? 0) > 0 };
      if (!["rect", "circle"].includes(cutout.shape) || !Number.isFinite(cutout.x) || !Number.isFinite(cutout.y) || !dimensions.valid || dimensions.left < -0.01 || dimensions.bottom < -0.01 || dimensions.right > part.w + 0.01 || dimensions.top > part.h + 0.01) {
        issues.push({
          level: "error",
          area,
          message: `Cutout "${cutout.label || cutout.id}" has invalid dimensions or extends outside the ${part.w}\xD7${part.h}mm panel.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
        continue;
      }
      const edgeClearance = Math.min(dimensions.left, dimensions.bottom, part.w - dimensions.right, part.h - dimensions.top);
      const minOpeningWidth = cutout.shape === "circle" ? cutout.diameter ?? 0 : Math.min(cutout.width ?? 0, cutout.height ?? 0);
      if (minOpeningWidth <= activeToolDiameter) {
        issues.push({
          level: "error",
          area,
          message: `Cutout "${cutout.label || cutout.id}" is too small for the active ${activeToolDiameter}mm tool to follow its full outline.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
      }
      if (edgeClearance < activeToolDiameter / 2) {
        issues.push({
          level: "warning",
          area,
          message: `Cutout "${cutout.label || cutout.id}" is only ${Math.max(0, edgeClearance).toFixed(1)}mm from the panel edge; keep at least ${activeToolDiameter / 2}mm for the router bit.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
        });
      }
    }
    for (const message of cutoutGeometryIssues(part)) {
      issues.push({
        level: "error",
        area,
        message,
        targetTab: "drill",
        cabinetId: cabinets.some((cabinet2) => cabinet2.id === part.cabId) ? part.cabId : void 0
      });
    }
  }
  const overrideCount = Object.keys(sizeOverride).length;
  if (overrideCount > 0) {
    issues.push({
      level: "warning",
      area: "Cut sizing",
      message: `${overrideCount} nest-only size override${overrideCount === 1 ? " is" : "s are"} active; sheet sizes can differ from 3D geometry and drilling.`,
      targetTab: "cut"
    });
  }
  return issues;
}

// src/lib/cutouts.ts
function alignedCutoutPosition(input) {
  const { panelW, panelH, shape, width, height, diameter, inset, horizontal, vertical } = input;
  const radius = shape === "circle" ? diameter / 2 : 0;
  const footprintW = shape === "circle" ? diameter : width;
  const footprintH = shape === "circle" ? diameter : height;
  const x = horizontal === "left" ? inset + radius : horizontal === "center" ? (panelW - footprintW) / 2 + radius : horizontal === "right" ? panelW - inset - (shape === "circle" ? radius : width) : input.x;
  const y = vertical === "bottom" ? inset + radius : vertical === "center" ? (panelH - footprintH) / 2 + radius : vertical === "top" ? panelH - inset - (shape === "circle" ? radius : height) : input.y;
  return { x, y };
}
function alignedCutoutFits(input) {
  const { panelW, panelH, shape, width, height, diameter } = input;
  const { x, y } = alignedCutoutPosition(input);
  const radius = shape === "circle" ? diameter / 2 : 0;
  const halfW = shape === "circle" ? radius : 0;
  const halfH = shape === "circle" ? radius : 0;
  const left = shape === "circle" ? x - halfW : x;
  const right = shape === "circle" ? x + halfW : x + width;
  const bottom2 = shape === "circle" ? y - halfH : y;
  const top = shape === "circle" ? y + halfH : y + height;
  return Number.isFinite(left) && Number.isFinite(right) && Number.isFinite(bottom2) && Number.isFinite(top) && left >= 0 && bottom2 >= 0 && right <= panelW && top <= panelH;
}

// src/lib/toolpath.ts
init_atcTools();
var distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function stepoverPercent(tool) {
  return Number.isFinite(tool.stepOverPercent) && tool.stepOverPercent > 0 ? Math.min(tool.stepOverPercent, 100) : 40;
}
function selectedTool(profile, toolNumber, kind) {
  const tool = profile.tools?.find((candidate) => candidate.toolNumber === toolNumber && candidate.enabled && candidate.kind === kind) ?? profile.tools?.find((candidate) => candidate.enabled && candidate.kind === kind);
  if (tool) return tool;
  return {
    toolNumber,
    name: kind === "drill" ? "Drill" : "Router tool",
    kind,
    enabled: true,
    diameter: profile.toolDiameter,
    maxStepDown: profile.maxStepDown,
    stepOverPercent: 40,
    spindleSpeed: profile.spindleSpeed,
    feedRate: profile.feedRate,
    plungeRate: profile.plungeRate
  };
}
function toolAssignments(input, drillToolDiameter) {
  if (typeof input === "number") {
    const profile = {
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
      profile,
      cutTool: selectedTool(profile, 1, "router"),
      drillTool: { ...selectedTool(profile, 2, "router"), diameter: drillToolDiameter ?? input }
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
  const bottom2 = Math.min(groove.y1, groove.y2) + toolRadius;
  const top = Math.max(groove.y1, groove.y2) - toolRadius;
  const centerX = (groove.x1 + groove.x2) / 2;
  return top > bottom2 ? lineOffsets.map((offset, index) => ({
    id: `groove-${grooveIndex}-pass-${index + 1}`,
    kind: "groove",
    points: [[centerX + offset, bottom2], [centerX + offset, top]],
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
  const cross = (p, q, r3) => (q[0] - p[0]) * (r3[1] - p[1]) - (q[1] - p[1]) * (r3[0] - p[0]);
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
function pathHitsClamp(path, clamp2, toolRadius) {
  const rect = { left: clamp2.x, right: clamp2.x + clamp2.width, bottom: clamp2.y, top: clamp2.y + clamp2.height };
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
function validateToolpathSetup(part, profile, setup, paths = generateToolpaths(part, profile)) {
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
  const { cutTool, drillTool } = toolAssignments(profile);
  const positiveValues = [
    [`T${cutTool.toolNumber} cutter diameter`, cutTool.diameter],
    [`T${cutTool.toolNumber} maximum step-down`, cutTool.maxStepDown],
    [`T${cutTool.toolNumber} cut feed`, cutTool.feedRate],
    [`T${cutTool.toolNumber} plunge feed`, cutTool.plungeRate],
    [`T${drillTool.toolNumber} drill diameter`, drillTool.diameter],
    [`T${drillTool.toolNumber} drill step-down`, drillTool.maxStepDown],
    [`T${drillTool.toolNumber} drill feed`, drillTool.feedRate],
    [`T${drillTool.toolNumber} drill plunge feed`, drillTool.plungeRate],
    ["rapid rate", profile.rapidRate],
    ["stock width", setup.stockWidth],
    ["stock height", setup.stockHeight],
    ["stock thickness", setup.stockThickness],
    ["safe Z", setup.safeZ]
  ];
  for (const [label, value] of positiveValues) {
    if (!Number.isFinite(value) || value <= 0) issues.push({ level: "error", message: `${label} must be a finite value greater than zero.` });
  }
  const toolNumbersUsed = new Set(paths.map((path) => path.toolNumber));
  for (const toolNumber of toolNumbersUsed) {
    const tool = profile.tools?.find((candidate) => candidate.toolNumber === toolNumber);
    if (!tool && profile.tools?.length) {
      issues.push({ level: "error", message: `T${toolNumber} is assigned to a toolpath but is missing from the machine profile.` });
      continue;
    }
    if (!tool) continue;
    if (!tool.enabled) issues.push({ level: "error", message: `T${toolNumber} is assigned to a toolpath but is disabled in the machine profile.` });
    if ([tool.diameter, tool.maxStepDown, tool.feedRate, tool.plungeRate].some((value) => !Number.isFinite(value) || value <= 0)) {
      issues.push({ level: "error", message: `T${toolNumber} must have positive finite diameter, step-down, cutting feed, and plunge feed values.` });
    }
    const spindleSpeed = tool.spindleSpeed > 0 ? tool.spindleSpeed : profile.spindleSpeedConfigured ? profile.spindleSpeed : 0;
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
  if (setup.stockThickness + 0.01 < part.thickness) {
    issues.push({ level: "error", message: `Stock thickness (${setup.stockThickness}mm) is less than the part cutting depth (${part.thickness}mm).` });
  }
  if (!paths.some((path) => path.kind === "profile")) {
    issues.push({ level: "error", message: "The part outline cannot be offset into a valid cutter path." });
  }
  part.holes.forEach((hole, holeIndex) => {
    const holePaths = paths.filter((path) => path.id === `hole-${holeIndex}` || path.id.startsWith(`hole-${holeIndex}-`));
    const pathTool = holePaths.length ? profile.tools?.find((tool) => tool.toolNumber === holePaths[0].toolNumber) : void 0;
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
    const grooveTool = groovePath ? profile.tools?.find((tool2) => tool2.toolNumber === groovePath.toolNumber) : void 0;
    const tool = grooveTool ?? cutTool;
    if (groove.width < tool.diameter) issues.push({ level: "error", message: `${groove.kind === "slot" ? "Slot" : "Groove"} width ${groove.width}mm is smaller than T${tool.toolNumber} (\xD8${tool.diameter}mm).` });
  });
  const stockLeft = (part.w - setup.stockWidth) / 2;
  const stockBottom = (part.h - setup.stockHeight) / 2;
  for (const path of paths) {
    const swept = pathBounds(path, path.toolDiameter / 2);
    if (swept && (swept.left < stockLeft - 0.01 || swept.right > stockLeft + setup.stockWidth + 0.01 || swept.bottom < stockBottom - 0.01 || swept.top > stockBottom + setup.stockHeight + 0.01)) {
      issues.push({ level: "error", message: `The ${path.kind} cutter path does not fit inside the configured stock.` });
      break;
    }
    if (!swept) continue;
    for (const clamp2 of setup.clamps) {
      if (![clamp2.x, clamp2.y, clamp2.width, clamp2.height].every(Number.isFinite) || clamp2.width <= 0 || clamp2.height <= 0) {
        issues.push({ level: "error", message: "Clamp zones must have finite coordinates and positive width/height." });
        break;
      }
      const clampRight = clamp2.x + clamp2.width;
      const clampTop = clamp2.y + clamp2.height;
      if (clamp2.x < stockLeft || clamp2.y < stockBottom || clampRight > stockLeft + setup.stockWidth || clampTop > stockBottom + setup.stockHeight) {
        issues.push({ level: "warning", message: `Clamp "${clamp2.id}" extends outside the configured stock area.` });
      }
      if (pathHitsClamp(path, clamp2, path.toolDiameter / 2)) {
        issues.push({ level: "error", message: `T${path.toolNumber} ${path.kind} cutter sweep may hit clamp "${clamp2.id}".` });
      }
    }
  }
  return issues;
}
function estimatePartToolpath(part, profile) {
  const { cutTool, drillTool } = toolAssignments(profile);
  const paths = generateToolpaths(part, profile);
  const toolForPath = (path) => profile.tools.find((tool) => tool.toolNumber === path.toolNumber) ?? (path.toolNumber === drillTool.toolNumber ? drillTool : cutTool);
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
  const rapidSeconds = rapidDistanceMm / profile.rapidRate * 60;
  const passes = paths.reduce((sum, path) => sum + passesForPath(path), 0) * part.qty;
  return { cuttingDistanceMm, plungeDistanceMm, rapidDistanceMm, estimatedSeconds: cuttingSeconds + plungeSeconds + rapidSeconds, passes };
}

// tests/cutouts.regression.test.ts
var settings = { ...DEFAULT_SETTINGS, clampHoles: false };
var cabinet = makeCabinet("base", 600, 720, 560, "Cutout test");
var alignInput = {
  panelW: 600,
  panelH: 500,
  shape: "rect",
  width: 120,
  height: 80,
  diameter: 60,
  inset: 20,
  x: 40,
  y: 30
};
assert.deepEqual(
  alignedCutoutPosition({ ...alignInput, horizontal: "center", vertical: "center" }),
  { x: 240, y: 210 },
  "center alignment centers the entire rectangular opening"
);
assert.deepEqual(
  alignedCutoutPosition({ ...alignInput, horizontal: "right", vertical: "top" }),
  { x: 460, y: 400 },
  "right/top alignment applies the requested edge inset"
);
assert.deepEqual(
  alignedCutoutPosition({ ...alignInput, shape: "circle", horizontal: "left", vertical: "bottom" }),
  { x: 50, y: 50 },
  "circle alignment positions its full diameter inside the inset"
);
assert.equal(
  alignedCutoutFits({ ...alignInput, horizontal: "right", vertical: "top" }),
  true,
  "aligned cutout fits when its dimensions plus inset fit the panel"
);
assert.equal(
  alignedCutoutFits({ ...alignInput, horizontal: "right", vertical: "top", inset: 500 }),
  false,
  "alignment rejects an inset that pushes the cutout outside the panel"
);
var bottom = generateCabinetParts(cabinet, settings).find((part) => part.name === "Bottom");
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
    label: "Sink"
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
    label: "Waste"
  }
];
var parts = allParts([cabinet], settings);
var partWithCutouts = parts.find((part) => part.name === "Bottom");
assert.equal(partWithCutouts?.cutouts?.length, 2, "cutouts attach to the chosen generated panel");
assert.deepEqual(migrateCabinet(structuredClone(cabinet)).cutouts, cabinet.cutouts, "cabinet migration preserves cutout definitions");
var sameCutoutConfig = { ...structuredClone(cabinet), id: "another-id", name: "Renamed cabinet" };
assert.equal(sameConfig(cabinet, sameCutoutConfig), true, "cutout ids do not prevent identical cabinets from grouping");
sameCutoutConfig.cutouts[0].x += 1;
assert.equal(sameConfig(cabinet, sameCutoutConfig), false, "cabinets with different cutout geometry are not merged");
var cutListId = canonicalPartId(partWithCutouts);
var manuallyRotated = allParts([cabinet], settings, {}, [], { [cutListId]: true }).find((part) => part.name === "Bottom");
assert.ok(manuallyRotated, "cutout panel remains in the part list after manual rotation");
var rotatedCircle = manuallyRotated.cutouts?.find((cutout) => cutout.id === "waste");
assert.equal(rotatedCircle?.x, 100, "circle center X transforms with a 90 degree part rotation");
assert.equal(rotatedCircle?.y, bottom.w - 100, "circle center Y transforms with a 90 degree part rotation");
var rotatedRect = manuallyRotated.cutouts?.find((cutout) => cutout.id === "sink");
assert.deepEqual(
  rotatedRect && { x: rotatedRect.x, y: rotatedRect.y, width: rotatedRect.width, height: rotatedRect.height },
  { x: 180, y: bottom.w - 340, width: 80, height: 120 },
  "rectangular cutout transforms its full bounds through a 90 degree rotation"
);
var layoutSheet = parts.length ? (await Promise.resolve().then(() => (init_nesting(), nesting_exports))).nestParts(parts, settings).flatMap((group) => group.sheets).find((sheet) => sheet.placed.some((placed) => placed.part.name === "Bottom")) : void 0;
assert.ok(layoutSheet, "cutout panel participates in nesting");
var dxf = buildDxfForSheet(layoutSheet, false, { bandMarkers: false });
assert.ok(dxf.includes("0\nCIRCLE\n8\nCUTOUTS\n"), "DXF writes circular openings on the dedicated CUTOUTS layer");
assert.ok(dxf.includes("0\nLINE\n8\nCUTOUTS\n"), "DXF writes rectangular openings on the dedicated CUTOUTS layer");
var dxfPart = {
  ...partWithCutouts,
  name: "Rotated circle",
  w: 200,
  h: 100,
  grain: false,
  noRotate: false,
  holes: [],
  grooves: [],
  cutouts: [{ id: "rot-circle", shape: "circle", x: 50, y: 30, diameter: 20 }]
};
var rotatedSheetDxf = buildDxfForSheet(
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
    strategy: "test"
  },
  false
);
assert.ok(rotatedSheetDxf.includes("10\n30\n20\n150\n"), "DXF rotates cutout centers with the placed part");
var validReport = collectProductionIssues([cabinet], settings);
assert.ok(!validReport.some((issue) => issue.level === "error" && issue.message.includes("cutout")), "valid panel cutouts pass production preflight");
var invalidCabinet = structuredClone(cabinet);
invalidCabinet.cutouts[0].x = -5;
var invalidReport = collectProductionIssues([invalidCabinet], settings);
assert.ok(invalidReport.some((issue) => issue.level === "error" && issue.message.includes("extends outside")), "out-of-bounds cutouts block production preflight");
var edgeCabinet = structuredClone(cabinet);
edgeCabinet.cutouts[0].x = 0;
var edgeReport = collectProductionIssues([edgeCabinet], settings);
assert.ok(edgeReport.some((issue) => issue.level === "warning" && issue.message.includes("panel edge") && issue.message.includes("router bit")), "cutouts close to an edge warn before export");
var narrowCutoutCabinet = structuredClone(cabinet);
narrowCutoutCabinet.cutouts[0].width = 2;
var narrowCutoutReport = collectProductionIssues([narrowCutoutCabinet], settings);
assert.ok(narrowCutoutReport.some((issue) => issue.level === "error" && issue.message.includes("too small for the active")), "cutouts too narrow for the active tool block production preflight");
var staleCabinet = structuredClone(cabinet);
staleCabinet.cutouts[0].partW += 20;
var staleReport = collectProductionIssues([staleCabinet], settings);
assert.ok(staleReport.some((issue) => issue.level === "error" && issue.message.includes("no longer exists")), "cutouts whose panel dimensions changed block production preflight");
var geometryBase = {
  ...partWithCutouts,
  w: 600,
  h: 600,
  shape: "rect",
  outline: [],
  holes: [{ x: 100, y: 100, dia: 20, depth: 10, kind: "shelf" }],
  grooves: [{ x1: 300, y1: 300, x2: 400, y2: 310, width: 10, kind: "slot" }],
  cutouts: [
    { id: "rect-a", shape: "rect", x: 80, y: 80, width: 60, height: 60 },
    { id: "circle-a", shape: "circle", x: 120, y: 120, diameter: 30 },
    { id: "groove-crossing", shape: "rect", x: 350, y: 305, width: 40, height: 40 }
  ]
};
var geometryIssues = cutoutGeometryIssues(geometryBase);
assert.ok(geometryIssues.some((message) => message.includes("rect-a") && message.includes("circle-a")), "rectangle-circle cutout overlaps are detected");
assert.ok(geometryIssues.some((message) => message.includes("rect-a") && message.includes("drilling hole")), "cutout-drill collisions are detected");
assert.ok(geometryIssues.some((message) => message.includes("groove-crossing") && message.includes("slot")), "cutout-groove collisions are detected");
var rectOverlapPart = {
  ...geometryBase,
  holes: [],
  grooves: [],
  cutouts: [
    { id: "rect-1", shape: "rect", x: 200, y: 200, width: 40, height: 40 },
    { id: "rect-2", shape: "rect", x: 230, y: 220, width: 40, height: 40 }
  ]
};
assert.ok(cutoutGeometryIssues(rectOverlapPart).some((message) => message.includes("rect-1") && message.includes("rect-2")), "rectangle-rectangle cutout overlaps are detected");
var circleOverlapPart = {
  ...geometryBase,
  holes: [],
  grooves: [],
  cutouts: [
    { id: "circle-1", shape: "circle", x: 250, y: 250, diameter: 40 },
    { id: "circle-2", shape: "circle", x: 275, y: 250, diameter: 20 }
  ]
};
assert.ok(cutoutGeometryIssues(circleOverlapPart).some((message) => message.includes("circle-1") && message.includes("circle-2")), "circle-circle cutout overlaps are detected");
var circleHolePart = {
  ...geometryBase,
  grooves: [],
  cutouts: [{ id: "circle-over-hole", shape: "circle", x: 100, y: 100, diameter: 20 }]
};
assert.ok(cutoutGeometryIssues(circleHolePart).some((message) => message.includes("drilling hole")), "circular cutouts are checked against drill holes");
var collisionPreflightCabinet = structuredClone(cabinet);
var drilledTarget = generateCabinetParts(collisionPreflightCabinet, settings).find((part) => part.holes.length > 0);
assert.ok(drilledTarget?.holes[0], "collision preflight fixture has a drilled panel");
collisionPreflightCabinet.cutouts.push({
  id: "hole-collision",
  partName: drilledTarget.name,
  partW: drilledTarget.w,
  partH: drilledTarget.h,
  shape: "circle",
  x: drilledTarget.holes[0].x,
  y: drilledTarget.holes[0].y,
  diameter: 10
});
assert.ok(
  collectProductionIssues([collisionPreflightCabinet], settings).some((issue) => issue.level === "error" && issue.message.includes("intersects a") && issue.message.includes("drilling hole")),
  "production preflight blocks a cutout that collides with drilling"
);
var polygonPart = {
  ...geometryBase,
  shape: "poly",
  outline: [[0, 0], [100, 0], [100, 100], [60, 100], [60, 60], [0, 60]],
  holes: [],
  grooves: [],
  cutouts: [{ id: "in-notch", shape: "rect", x: 10, y: 70, width: 10, height: 10 }]
};
assert.ok(cutoutGeometryIssues(polygonPart).some((message) => message.includes("shaped panel outline")), "cutouts outside a concave panel outline are blocked");
var migratedMachineSettings = migrateSettings({ bodyThk: 18 });
assert.equal(migratedMachineSettings.machineProfiles.length, 1, "legacy settings receive a default machine/tool profile");
assert.equal(migratedMachineSettings.activeMachineProfileId, migratedMachineSettings.machineProfiles[0].id, "legacy settings select the migrated default profile");
var invalidMachineSettings = {
  ...settings,
  machineProfiles: [{ ...settings.machineProfiles[0], feedRate: 0 }]
};
assert.ok(validateSettings(invalidMachineSettings).some((issue) => issue.level === "warning" && issue.message.includes("tool feeds")), "missing machine rates are warned until explicitly configured");
var estimate = estimatePartToolpath(partWithCutouts, settings.machineProfiles[0]);
assert.ok(estimate.estimatedSeconds > 0 && estimate.cuttingDistanceMm > 0 && estimate.rapidDistanceMm > 0, "toolpath preview provides a nonzero rough time and distance estimate");
var simulatedPart = {
  ...partWithCutouts,
  w: 200,
  h: 100,
  thickness: 18,
  qty: 1,
  shape: "rect",
  outline: [],
  holes: [{ x: 100, y: 50, dia: 20, depth: 12, kind: "shelf" }],
  grooves: [{ x1: 20, y1: 30, x2: 80, y2: 35, width: 10 }],
  cutouts: [{ id: "sim-rect", shape: "rect", x: 120, y: 20, width: 40, height: 30 }]
};
var simulationPaths = generateToolpaths(simulatedPart, 10);
assert.deepEqual(simulationPaths.find((path) => path.kind === "profile")?.points?.[0], [-5, -5], "outside part profile is offset by one tool radius");
assert.deepEqual(simulationPaths.find((path) => path.kind === "cutout")?.points?.[0], [125, 25], "internal rectangular cutouts offset inward by one tool radius");
assert.equal(simulationPaths.find((path) => path.kind === "hole")?.radius, 5, "hole path centerline compensates for cutter radius");
assert.deepEqual(simulationPaths.find((path) => path.kind === "groove")?.points, [[25, 32.5], [75, 32.5]], "groove centerline compensates for end radius");
var simulationSetup = {
  stockWidth: 220,
  stockHeight: 120,
  stockThickness: 18,
  safeZ: 10,
  origin: "bottom-left",
  clamps: []
};
var setupIssues = validateToolpathSetup(simulatedPart, { ...settings.machineProfiles[0], toolDiameter: 10 }, simulationSetup, simulationPaths);
assert.ok(!setupIssues.some((issue) => issue.message.includes("No clamp zones")), "vacuum hold-down does not require modeled clamp zones");
var clampedSetup = { ...simulationSetup, clamps: [{ id: "near-hole", x: 95, y: 45, width: 10, height: 10 }] };
assert.ok(validateToolpathSetup(simulatedPart, { ...settings.machineProfiles[0], toolDiameter: 10 }, clampedSetup, simulationPaths).some((issue) => issue.message.includes('hit clamp "near-hole"')), "tool sweep checks configured clamp keep-outs");
var undersizedStockSetup = { ...simulationSetup, stockWidth: 206 };
assert.ok(validateToolpathSetup(simulatedPart, { ...settings.machineProfiles[0], toolDiameter: 10 }, undersizedStockSetup, simulationPaths).some((issue) => issue.message.includes("does not fit inside")), "outside-profile path must fit within stock");
var shallowStockSetup = { ...simulationSetup, stockThickness: 12 };
assert.ok(validateToolpathSetup(simulatedPart, { ...settings.machineProfiles[0], toolDiameter: 10 }, shallowStockSetup, simulationPaths).some((issue) => issue.message.includes("less than the part cutting depth")), "stock thickness must accommodate the cutting depth");
var intersectingPart = {
  ...simulatedPart,
  grooves: [{ x1: 95, y1: 45, x2: 105, y2: 55, width: 10 }],
  holes: [...simulatedPart.holes, { x: 102, y: 50, dia: 12, depth: 8, kind: "shelf" }]
};
assert.ok(
  validateToolpathSetup(intersectingPart, { ...settings.machineProfiles[0], toolDiameter: 4 }, simulationSetup).some((issue) => issue.message.includes("intersects a groove cutter path")),
  "drilling and groove operation collisions are surfaced in the simulation"
);
var validationRecord = {
  id: "shop-cam-check",
  jobName: "Trusted CAM sample",
  partKey: "test",
  geometrySignature: "geometry",
  profileId: settings.activeMachineProfileId,
  appCutDistanceMm: 1e3,
  appEstimatedSeconds: 100,
  referenceCutDistanceMm: 950,
  referenceSeconds: 120,
  recordedAt: "2026-11-04T00:00:00.000Z"
};
var json = projectJson([cabinet], { ...settings, toolpathValidationRecords: [validationRecord] });
var loaded = await readProjectFile(new File([json], "cutouts-project.json", { type: "application/json" }));
assert.deepEqual(loaded.cabinets[0]?.cutouts, cabinet.cutouts, "portable project save/open round-trip preserves cutouts");
assert.deepEqual(loaded.settings.machineProfiles, settings.machineProfiles, "portable project round-trip preserves machine profiles");
assert.deepEqual(loaded.settings.toolpathValidationRecords, [validationRecord], "portable project round-trip preserves CAM validation records");
console.log("PASS cutouts: alignment, panel attachment, rotation, DXF, preflight, migration, and project round-trip");
