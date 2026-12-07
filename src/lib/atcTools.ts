import type { MachineToolProfile, MachineToolSlot } from "../types";

export const ATC_TDB_CATALOG_GROUPS = ["Metric Tools", "Inch Tools", "Jewellery Tools"] as const;
export const ATC_TDB_GROUP_NOTES = "No notes";
export const ATC_TDB_TOOL_LIBRARY_ID = "atc-tools-tdb-v1";
export const ATC_OPERATION_TOOLING_RULES_ID = "atc-t3-clear-t4-cut-t5-clamp-drill-v3";
export const ATC_T3_LINEAR_CLEAR_TOOL_NUMBER = 3;
export const ATC_T3_LINEAR_CLEAR_DEPTH = 8;
export const ATC_T4_CUT_TOOL_NUMBER = 4;
export const ATC_T5_CLAMP_DRILL_TOOL_NUMBER = 5;
export const ATC_T5_CLAMP_HOLE_DEPTH = 6;
export const ATC_SHELF_DRAWER_HOLE_DEPTH = 12;
export const ATC_DRAWER_SLOT_DEPTH = 10;
export const ATC_DEFAULT_STEPOVER_PERCENT = 40;
export const ATC_MM_PER_SECOND_TO_MM_PER_MINUTE = 60;

/** Tool setup values transcribed from the ATC TOOLS.tdb records (rates are mm/sec). */
export const ATC_TOOL_LIBRARY: ReadonlyArray<Pick<MachineToolSlot,
  "toolNumber" | "name" | "diameter" | "sourceDescription" | "sourceValue" |
  "sourceStepOverMm" | "sourceSpindleSpeedRpm" | "sourceFeedRateMmPerSec" | "sourcePlungeRateMmPerSec"
>> = [
  { toolNumber: 1, name: "End Mill 3mm", diameter: 3, sourceValue: 13, sourceStepOverMm: 1.2, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 2, name: "End Mill 12.7 mm", diameter: 12.7, sourceValue: 5, sourceStepOverMm: 3.175, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 200, sourcePlungeRateMmPerSec: 70, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 3, name: "End Mill 6 mm", diameter: 6, sourceValue: 12, sourceStepOverMm: 2.4, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 4, name: "End Mill 4mm", diameter: 4, sourceValue: 13, sourceStepOverMm: 1.6, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 5, name: "End Mill 5. mm", diameter: 5, sourceValue: 13, sourceStepOverMm: 2, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 6, name: "End Mill 6 mm", diameter: 6, sourceValue: 12, sourceStepOverMm: 2.4, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 7, name: "1/2X6X21 R1.6", diameter: 6, sourceValue: 5, sourceStepOverMm: 2.4, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 150, sourcePlungeRateMmPerSec: 70, sourceDescription: "BIT TO MAKE CURVED" },
  { toolNumber: 8, name: "Roundover 9.525mm", diameter: 9.525, sourceValue: 5, sourceStepOverMm: 0.667, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 80, sourcePlungeRateMmPerSec: 40, sourceDescription: "An example Roundover tool. Edit the parameters to suit the tool you are using." },
  { toolNumber: 9, name: "Ball Nose 6 mm", diameter: 6, sourceValue: 6, sourceStepOverMm: 0.72, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 60, sourcePlungeRateMmPerSec: 40, sourceDescription: "Ball nosed tools are generally used for 3D Finish Machining, some V-carve applications and occasionally for roughing." },
  { toolNumber: 10, name: "End Mill 19.05 mm", diameter: 19.05, sourceValue: 6, sourceStepOverMm: 6.668, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 100, sourcePlungeRateMmPerSec: 50, sourceDescription: "End mill can be used for Roughing, Area Clearance, Cutouts, Inlays and Profiling" },
  { toolNumber: 11, name: "V-Bit 32 mm 90 degree", diameter: 32, sourceValue: 7, sourceStepOverMm: 8, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 70, sourcePlungeRateMmPerSec: 40, sourceDescription: "V-Bit tools are generally used for engraving V-style letters and for clearing backgrounds." },
  { toolNumber: 12, name: "HAND 38", diameter: 38, sourceValue: 25, sourceStepOverMm: 13.3, sourceSpindleSpeedRpm: 15000, sourceFeedRateMmPerSec: 100, sourcePlungeRateMmPerSec: 50 },
];

export function createSyntecAtcProfile(id: string): MachineToolProfile {
  const tools: MachineToolSlot[] = ATC_TOOL_LIBRARY.map((tool) => ({
    ...tool,
    kind: tool.toolNumber === ATC_T5_CLAMP_DRILL_TOOL_NUMBER ? "drill" : "router",
    enabled: tool.toolNumber === ATC_T3_LINEAR_CLEAR_TOOL_NUMBER ||
      tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER ||
      tool.toolNumber === ATC_T5_CLAMP_DRILL_TOOL_NUMBER,
    maxStepDown: tool.sourceValue ?? 0,
    stepOverPercent: tool.sourceStepOverMm != null ? tool.sourceStepOverMm / tool.diameter * 100 : ATC_DEFAULT_STEPOVER_PERCENT,
    spindleSpeed: tool.sourceSpindleSpeedRpm ?? 0,
    feedRate: (tool.sourceFeedRateMmPerSec ?? 0) * ATC_MM_PER_SECOND_TO_MM_PER_MINUTE,
    plungeRate: (tool.sourcePlungeRateMmPerSec ?? 0) * ATC_MM_PER_SECOND_TO_MM_PER_MINUTE,
  }));
  const firstTool = tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER)!;
  return {
    id,
    name: "Syntec ATC · ATC TOOLS.tdb",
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
    activeDrillToolNumber: ATC_T5_CLAMP_DRILL_TOOL_NUMBER,
  };
}
