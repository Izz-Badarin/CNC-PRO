import type { Cabinet, PanelItem, Settings } from "../types";
import { validateSettings } from "./defaults";
import { allPartsMerged, generateCabinetParts, validateCabinet, type CutListOverrides, type GrainOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "./model";
import { sheetDimsFor } from "./nesting";
import { cutoutGeometryIssues } from "./cutoutChecks";

export interface ProductionIssue {
  level: "error" | "warning";
  area: string;
  message: string;
  targetTab?: "settings" | "edit" | "cut" | "nest" | "drill";
  cabinetId?: string;
}

export interface ProductionSummary {
  blocking: number;
  warningCount: number;
  state: "ready" | "warning" | "blocked";
  label: string;
}

export function summarizeProductionIssues(issues: ProductionIssue[]): ProductionSummary {
  const blocking = issues.filter((issue) => issue.level === "error").length;
  const warningCount = issues.filter((issue) => issue.level === "warning").length;
  if (blocking > 0) return { blocking, warningCount, state: "blocked", label: `${blocking} blocking issue${blocking === 1 ? "" : "s"}` };
  if (warningCount > 0) return { blocking, warningCount, state: "warning", label: `${warningCount} warning${warningCount === 1 ? "" : "s"}` };
  return { blocking, warningCount, state: "ready", label: "Ready" };
}

/** Gather the existing geometry/settings checks into one pre-export report. */
export function collectProductionIssues(
  cabinets: Cabinet[],
  settings: Settings,
  panels: PanelItem[] = [],
  sizeOverride: SizeOverrides = {},
  grain: GrainOverrides = {},
  rotation: RotationOverrides = {},
  skipNest: SkipNestOverrides = {},
  cutListOverrides: CutListOverrides = {},
): ProductionIssue[] {
  const issues: ProductionIssue[] = [];
  const activeMachine = settings.machineProfiles?.find((profile) => profile.id === settings.activeMachineProfileId);
  const activeToolDiameter = activeMachine?.toolDiameter ?? settings.bitDiameter;
  for (const issue of validateSettings(settings)) {
    issues.push({ level: issue.level, area: "Settings", message: issue.message, targetTab: "settings" });
  }
  for (const cabinet of cabinets) {
    for (const issue of validateCabinet(cabinet, settings)) {
      issues.push({
        level: issue.level === "err" ? "error" : "warning",
        area: cabinet.name,
        message: issue.msg,
        targetTab: "edit",
        cabinetId: cabinet.id,
      });
    }
    const baseParts = generateCabinetParts(cabinet, settings);
    for (const cutout of cabinet.cutouts ?? []) {
      const target = baseParts.find(
        (part) =>
          part.name === cutout.partName &&
          Math.abs(part.w - cutout.partW) < 0.05 &&
          Math.abs(part.h - cutout.partH) < 0.05,
      );
      if (!target) {
        issues.push({
          level: "error",
          area: cabinet.name,
          message: `Cutout "${cutout.label || cutout.id}" targets a panel that no longer exists (${cutout.partName} ${cutout.partW}×${cutout.partH}mm).`,
          targetTab: "drill",
          cabinetId: cabinet.id,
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
  if (settings.sheetMargin < settings.bitDiameter / 2) {
    issues.push({
      level: "warning",
      area: "Nesting",
      message: `Sheet edge margin (${settings.sheetMargin}mm) is less than half the router bit diameter (${settings.bitDiameter / 2}mm).`,
      targetTab: "settings",
    });
  }
  if (settings.partClearance < settings.bitDiameter) {
    issues.push({
      level: "warning",
      area: "Nesting",
      message: `Part clearance (${settings.partClearance}mm) is less than the router bit diameter (${settings.bitDiameter}mm).`,
      targetTab: "settings",
    });
  }

  const generatedParts = allPartsMerged(cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides);
  for (const part of generatedParts) {
    const area = `${part.cabName} · ${part.name}`;
    if (!Number.isFinite(part.w) || !Number.isFinite(part.h) || part.w <= 0 || part.h <= 0) {
      issues.push({
        level: "error",
        area,
        message: "Generated part dimensions must be finite values greater than zero.",
        targetTab: part.cabId.startsWith("panel:") ? "cut" : "edit",
        cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : undefined,
      });
      continue;
    }
    if (!Number.isInteger(part.qty) || part.qty < 1) {
      issues.push({
        level: "error",
        area,
        message: "Generated part quantity must be a positive whole number.",
        targetTab: part.cabId.startsWith("panel:") ? "cut" : "edit",
        cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : undefined,
      });
    }
    if (!part.reference && !part.skipNest) {
      const canRotate = !settings.grainLock && !part.grain && !part.noRotate;
      const fits = (sheetW: number, sheetH: number) =>
        (part.w <= sheetW && part.h <= sheetH) || (canRotate && part.h <= sheetW && part.w <= sheetH);
      let sheet = sheetDimsFor(part.material, settings);
      if (part.material === "mdf" && settings.mdfSheet === "auto" && !fits(sheet.w - 2 * settings.sheetMargin, sheet.h - 2 * settings.sheetMargin)) {
        const large = { w: 3050, h: 1220 };
        if (fits(large.w - 2 * settings.sheetMargin, large.h - 2 * settings.sheetMargin)) sheet = large;
      }
      if (!fits(sheet.w - 2 * settings.sheetMargin, sheet.h - 2 * settings.sheetMargin)) {
        issues.push({
          level: "warning",
          area,
          message: `${Math.round(part.w)}×${Math.round(part.h)}mm part cannot fit the configured ${sheet.w}×${sheet.h}mm sheet with the current edge margin and rotation/grain rules.`,
          targetTab: "nest",
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : undefined,
        });
      }
    }
    if (part.reference) continue;
    for (const hole of part.holes) {
      const radius = hole.dia / 2;
      if (
        !Number.isFinite(hole.x) ||
        !Number.isFinite(hole.y) ||
        !Number.isFinite(hole.dia) ||
        !Number.isFinite(hole.depth) ||
        hole.dia <= 0 ||
        hole.depth <= 0 ||
        hole.x - radius < -0.01 ||
        hole.y - radius < -0.01 ||
        hole.x + radius > part.w + 0.01 ||
        hole.y + radius > part.h + 0.01
      ) {
        issues.push({
          level: "error",
          area,
          message: `${hole.kind} drilling hole (${hole.x}, ${hole.y}) Ø${hole.dia}mm is invalid or intersects the part edge (${part.w}×${part.h}mm).`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : undefined,
        });
      }
    }
    for (const groove of part.grooves) {
      if (
        !Number.isFinite(groove.x1) ||
        !Number.isFinite(groove.y1) ||
        !Number.isFinite(groove.x2) ||
        !Number.isFinite(groove.y2) ||
        !Number.isFinite(groove.width) ||
        groove.width <= 0 ||
        Math.min(groove.x1, groove.x2) < -0.01 ||
        Math.max(groove.x1, groove.x2) > part.w + 0.01 ||
        Math.min(groove.y1, groove.y2) < -0.01 ||
        Math.max(groove.y1, groove.y2) > part.h + 0.01
      ) {
        issues.push({
          level: "error",
          area,
          message: `Groove geometry is invalid or extends outside the ${part.w}×${part.h}mm part.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : undefined,
        });
      }
    }
    for (const cutout of part.cutouts ?? []) {
      const dimensions =
        cutout.shape === "circle"
          ? { left: cutout.x - (cutout.diameter ?? 0) / 2, right: cutout.x + (cutout.diameter ?? 0) / 2, bottom: cutout.y - (cutout.diameter ?? 0) / 2, top: cutout.y + (cutout.diameter ?? 0) / 2, valid: Number.isFinite(cutout.diameter) && (cutout.diameter ?? 0) > 0 }
          : { left: cutout.x, right: cutout.x + (cutout.width ?? 0), bottom: cutout.y, top: cutout.y + (cutout.height ?? 0), valid: Number.isFinite(cutout.width) && Number.isFinite(cutout.height) && (cutout.width ?? 0) > 0 && (cutout.height ?? 0) > 0 };
      if (
        !["rect", "circle"].includes(cutout.shape) ||
        !Number.isFinite(cutout.x) ||
        !Number.isFinite(cutout.y) ||
        !dimensions.valid ||
        dimensions.left < -0.01 ||
        dimensions.bottom < -0.01 ||
        dimensions.right > part.w + 0.01 ||
        dimensions.top > part.h + 0.01
      ) {
        issues.push({
          level: "error",
          area,
          message: `Cutout "${cutout.label || cutout.id}" has invalid dimensions or extends outside the ${part.w}×${part.h}mm panel.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : undefined,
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
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : undefined,
        });
      }
      if (edgeClearance < activeToolDiameter / 2) {
        issues.push({
          level: "warning",
          area,
          message: `Cutout "${cutout.label || cutout.id}" is only ${Math.max(0, edgeClearance).toFixed(1)}mm from the panel edge; keep at least ${activeToolDiameter / 2}mm for the router bit.`,
          targetTab: "drill",
          cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : undefined,
        });
      }
    }
    for (const message of cutoutGeometryIssues(part)) {
      issues.push({
        level: "error",
        area,
        message,
        targetTab: "drill",
        cabinetId: cabinets.some((cabinet) => cabinet.id === part.cabId) ? part.cabId : undefined,
      });
    }
  }
  const overrideCount = Object.keys(sizeOverride).length;
  if (overrideCount > 0) {
    issues.push({
      level: "warning",
      area: "Cut sizing",
      message: `${overrideCount} nest-only size override${overrideCount === 1 ? " is" : "s are"} active; sheet sizes can differ from 3D geometry and drilling.`,
      targetTab: "cut",
    });
  }
  return issues;
}
