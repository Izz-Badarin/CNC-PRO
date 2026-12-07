import type { MachineToolProfile, MachineToolSlot, Part } from "../types";
import { cutoutGeometryIssues } from "./cutoutChecks";
import {
  ATC_OPERATION_TOOLING_RULES_ID,
  ATC_DRAWER_SLOT_DEPTH,
  ATC_SHELF_DRAWER_HOLE_DEPTH,
  ATC_T3_LINEAR_CLEAR_DEPTH,
  ATC_T3_LINEAR_CLEAR_TOOL_NUMBER,
  ATC_T4_CUT_TOOL_NUMBER,
} from "./atcTools";

export type ToolpathKind = "profile" | "cutout" | "hole" | "groove";

export interface Toolpath {
  id: string;
  kind: ToolpathKind;
  points?: [number, number][];
  center?: [number, number];
  radius?: number;
  closed: boolean;
  toolNumber: number;
  toolDiameter: number;
  depth?: number;
}

export interface ClampZone {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type WorkOrigin = "bottom-left" | "bottom-right" | "top-left" | "top-right";

export interface ToolpathSetup {
  stockWidth: number;
  stockHeight: number;
  stockThickness: number;
  safeZ: number;
  origin: WorkOrigin;
  clamps: ClampZone[];
}

export interface ToolpathIssue {
  level: "error" | "warning";
  message: string;
}

export interface ToolpathEstimate {
  cuttingDistanceMm: number;
  plungeDistanceMm: number;
  rapidDistanceMm: number;
  estimatedSeconds: number;
  passes: number;
}

export function toolpathGeometrySignature(part: Part): string {
  return JSON.stringify({
    w: part.w,
    h: part.h,
    thickness: part.thickness,
    shape: part.shape,
    outline: part.outline,
    holes: part.holes.map(({ x, y, dia, depth, kind }) => ({ x, y, dia, depth, kind })),
    grooves: part.grooves.map(({ x1, y1, x2, y2, width, kind }) => ({ x1, y1, x2, y2, width, kind })),
    cutouts: (part.cutouts ?? []).map(({ shape, x, y, width, height, diameter }) => ({ shape, x, y, width, height, diameter })),
  });
}

export function relativeDifferencePercent(actual: number, reference: number): number | null {
  if (!Number.isFinite(actual) || !Number.isFinite(reference) || reference <= 0) return null;
  return ((actual - reference) / reference) * 100;
}

const distance = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function stepoverPercent(tool: MachineToolSlot): number {
  return Number.isFinite(tool.stepOverPercent) && tool.stepOverPercent > 0
    ? Math.min(tool.stepOverPercent, 100)
    : 40;
}

function selectedTool(profile: MachineToolProfile, toolNumber: number, kind: MachineToolSlot["kind"]): MachineToolSlot {
  const tool = profile.tools?.find((candidate) => candidate.toolNumber === toolNumber && candidate.enabled && candidate.kind === kind)
    ?? profile.tools?.find((candidate) => candidate.enabled && candidate.kind === kind);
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
    plungeRate: profile.plungeRate,
  };
}

function toolAssignments(input: number | MachineToolProfile, drillToolDiameter?: number) {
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
      rapidRate: 6000,
      tools: [],
      activeCutToolNumber: 1,
      activeDrillToolNumber: 2,
    } as MachineToolProfile;
    return {
      profile,
      cutTool: selectedTool(profile, 1, "router"),
      drillTool: { ...selectedTool(profile, 2, "router"), diameter: drillToolDiameter ?? input },
    };
  }
  const atcCutTool = input.operationToolingId === ATC_OPERATION_TOOLING_RULES_ID
    ? input.tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER)
    : undefined;
  return {
    profile: input,
    cutTool: atcCutTool ?? selectedTool(input, input.activeCutToolNumber, "router"),
    drillTool: input.activeDrillToolNumber === 0
      ? selectedTool(input, input.activeCutToolNumber, "router")
      : selectedTool(input, input.activeDrillToolNumber, "drill"),
  };
}

function offsetPolygon(points: [number, number][], offset: number): [number, number][] | null {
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
    const nx = (orientation * dy) / length;
    const ny = (-orientation * dx) / length;
    return { point: [point[0] + nx * offset, point[1] + ny * offset] as [number, number], dx, dy };
  });
  if (edges.some((edge) => edge === null)) return null;
  const output: [number, number][] = [];
  for (let i = 0; i < edges.length; i++) {
    const previous = edges[(i + edges.length - 1) % edges.length]!;
    const current = edges[i]!;
    const determinant = previous.dx * current.dy - previous.dy * current.dx;
    if (Math.abs(determinant) < 1e-8) return null;
    const qx = current.point[0] - previous.point[0];
    const qy = current.point[1] - previous.point[1];
    const t = (qx * current.dy - qy * current.dx) / determinant;
    output.push([previous.point[0] + t * previous.dx, previous.point[1] + t * previous.dy]);
  }
  return output;
}

function rectanglePath(x: number, y: number, width: number, height: number, offset: number): [number, number][] | null {
  if (![x, y, width, height, offset].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  const w = width + offset * 2;
  const h = height + offset * 2;
  if (w <= 0 || h <= 0) return null;
  return [[x - offset, y - offset], [x + width + offset, y - offset], [x + width + offset, y + height + offset], [x - offset, y + height + offset]];
}

function pathsForGroove(part: Part, grooveIndex: number, toolRadius: number, stepOverPercent: number): Omit<Toolpath, "toolNumber" | "toolDiameter">[] {
  const groove = part.grooves[grooveIndex];
  const horizontal = Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
  const toolDiameter = toolRadius * 2;
  if (groove.width < toolDiameter) return [];
  const laneSpacing = toolDiameter * Math.min(stepOverPercent, 100) / 100;
  const passCount = Math.max(1, Math.ceil((groove.width - toolDiameter) / laneSpacing) + 1);
  const lineOffsets = Array.from({ length: passCount }, (_, index) =>
    passCount === 1 ? 0 : -groove.width / 2 + toolRadius + (index * (groove.width - toolDiameter)) / (passCount - 1),
  );
  if (horizontal) {
    const left = Math.min(groove.x1, groove.x2) + toolRadius;
    const right = Math.max(groove.x1, groove.x2) - toolRadius;
    const centerY = (groove.y1 + groove.y2) / 2;
    return right > left ? lineOffsets.map((offset, index) => ({
      id: `groove-${grooveIndex}-pass-${index + 1}`,
      kind: "groove",
      points: [[left, centerY + offset], [right, centerY + offset]],
      closed: false,
    })) : [];
  }
  const bottom = Math.min(groove.y1, groove.y2) + toolRadius;
  const top = Math.max(groove.y1, groove.y2) - toolRadius;
  const centerX = (groove.x1 + groove.x2) / 2;
  return top > bottom ? lineOffsets.map((offset, index) => ({
    id: `groove-${grooveIndex}-pass-${index + 1}`,
    kind: "groove",
    points: [[centerX + offset, bottom], [centerX + offset, top]],
    closed: false,
  })) : [];
}

export function generateToolpaths(part: Part, toolInput: number | MachineToolProfile, drillToolDiameter?: number): Toolpath[] {
  const { cutTool, drillTool } = toolAssignments(toolInput, drillToolDiameter);
  const toolDiameter = cutTool.diameter;
  if (!Number.isFinite(toolDiameter) || toolDiameter <= 0 || !Number.isFinite(drillTool.diameter) || drillTool.diameter <= 0) return [];
  const atcTooling = typeof toolInput !== "number" && toolInput.operationToolingId === ATC_OPERATION_TOOLING_RULES_ID;
  const t3ClearTool = atcTooling
    ? toolInput.tools.find((tool) => tool.toolNumber === ATC_T3_LINEAR_CLEAR_TOOL_NUMBER)
    : undefined;
  const t4CutTool = atcTooling
    ? toolInput.tools.find((tool) => tool.toolNumber === ATC_T4_CUT_TOOL_NUMBER)
    : undefined;
  const radius = toolDiameter / 2;
  const boundary = part.shape === "poly" && part.outline.length >= 3
    ? offsetPolygon(part.outline, radius)
    : rectanglePath(0, 0, part.w, part.h, radius);
  const paths: Toolpath[] = [];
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
    const assignedHoleTool = atcTooling
      ? t4CutTool ?? cutTool
      : drillTool.kind === "drill" && Math.abs(hole.dia - drillTool.diameter) <= 0.1
        ? drillTool
        : drillTool.kind === "router" ? drillTool : cutTool;
    const holeDepth = atcTooling && (hole.kind === "shelf" || hole.kind === "slide")
      ? ATC_SHELF_DRAWER_HOLE_DEPTH
      : hole.depth;
    if (assignedHoleTool.kind === "drill" && Math.abs(hole.dia - assignedHoleTool.diameter) <= 0.1) {
      paths.push({
        id: `hole-${index}`,
        kind: "hole",
        center: [hole.x, hole.y],
        radius: 0,
        closed: false,
        toolNumber: assignedHoleTool.toolNumber,
        toolDiameter: assignedHoleTool.diameter,
        depth: holeDepth,
      });
      return;
    }
    const holeTool = assignedHoleTool;
    const pathRadius = (hole.dia - holeTool.diameter) / 2;
    if (pathRadius > 0) {
      const laneSpacing = holeTool.diameter * stepoverPercent(holeTool) / 100;
      let ring = 1;
      for (let radius = pathRadius; radius > 0.1; radius -= laneSpacing) {
        paths.push({
          id: `hole-${index}-ring-${ring++}`,
          kind: "hole",
          center: [hole.x, hole.y],
          radius,
          closed: true,
          toolNumber: holeTool.toolNumber,
          toolDiameter: holeTool.diameter,
          depth: holeDepth,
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
        depth: holeDepth,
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
        depth: holeDepth,
      });
    }
  });
  part.grooves.forEach((groove, index) => {
    const grooveTool = atcTooling
      ? groove.kind === "slot" ? t4CutTool ?? cutTool : t3ClearTool ?? cutTool
      : cutTool;
    const grooveRadius = grooveTool.diameter / 2;
    paths.push(...pathsForGroove(part, index, grooveRadius, stepoverPercent(grooveTool)).map((path) => ({
      ...path,
      toolNumber: grooveTool.toolNumber,
      toolDiameter: grooveTool.diameter,
      ...(atcTooling && groove.kind === "slot" ? { depth: ATC_DRAWER_SLOT_DEPTH } : {}),
      ...(atcTooling && groove.kind !== "slot" ? { depth: ATC_T3_LINEAR_CLEAR_DEPTH } : {}),
    })));
  });
  return paths;
}

function pathLength(path: Toolpath): number {
  if (path.center && path.radius != null) return Math.PI * 2 * path.radius;
  const points = path.points ?? [];
  const segments = points.slice(1).reduce((sum, point, index) => sum + distance(points[index], point), 0);
  return segments + (path.closed && points.length > 2 ? distance(points[points.length - 1], points[0]) : 0);
}

function pathBounds(path: Toolpath, expansion: number): { left: number; right: number; bottom: number; top: number } | null {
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
    top: Math.max(...points.map(([, y]) => y)) + expansion,
  };
}

function pointRectDistance(x: number, y: number, rect: { left: number; right: number; bottom: number; top: number }): number {
  return Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.bottom - y, 0, y - rect.top));
}

function segmentsIntersect(a: [number, number], b: [number, number], c: [number, number], d: [number, number]): boolean {
  const cross = (p: [number, number], q: [number, number], r: [number, number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  return abC * abD < 0 && cdA * cdB < 0;
}

function pointSegmentDistance(point: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared));
  return Math.hypot(point[0] - (a[0] + t * dx), point[1] - (a[1] + t * dy));
}

function segmentRectDistance(a: [number, number], b: [number, number], rect: { left: number; right: number; bottom: number; top: number }): number {
  const corners: [number, number][] = [[rect.left, rect.bottom], [rect.right, rect.bottom], [rect.right, rect.top], [rect.left, rect.top]];
  if (
    (a[0] >= rect.left && a[0] <= rect.right && a[1] >= rect.bottom && a[1] <= rect.top) ||
    (b[0] >= rect.left && b[0] <= rect.right && b[1] >= rect.bottom && b[1] <= rect.top) ||
    corners.some((corner, index) => segmentsIntersect(a, b, corner, corners[(index + 1) % corners.length]))
  ) return 0;
  return Math.min(
    pointRectDistance(a[0], a[1], rect),
    pointRectDistance(b[0], b[1], rect),
    ...corners.map((corner) => pointSegmentDistance(corner, a, b)),
  );
}

function pathHitsClamp(path: Toolpath, clamp: ClampZone, toolRadius: number): boolean {
  const rect = { left: clamp.x, right: clamp.x + clamp.width, bottom: clamp.y, top: clamp.y + clamp.height };
  if (path.center && path.radius != null) {
    const minDistance = pointRectDistance(path.center[0], path.center[1], rect);
    const maxDistance = Math.max(
      ...[
        [rect.left, rect.bottom],
        [rect.right, rect.bottom],
        [rect.right, rect.top],
        [rect.left, rect.top],
      ].map(([x, y]) => Math.hypot(path.center![0] - x, path.center![1] - y)),
    );
    return minDistance <= path.radius + toolRadius && maxDistance >= Math.max(0, path.radius - toolRadius);
  }
  const points = path.points ?? [];
  const segments: (readonly [[number, number], [number, number]])[] = points.slice(1).map((point, index) => [points[index], point]);
  if (path.closed && points.length > 2) segments.push([points[points.length - 1], points[0]]);
  return segments.some(([a, b]) => segmentRectDistance(a, b, rect) <= toolRadius);
}

export function validateToolpathSetup(part: Part, profile: MachineToolProfile, setup: ToolpathSetup, paths = generateToolpaths(part, profile)): ToolpathIssue[] {
  const issues: ToolpathIssue[] = [];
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
    ["safe Z", setup.safeZ],
  ] as const;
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
    const spindleSpeed = tool.spindleSpeed > 0
      ? tool.spindleSpeed
      : profile.spindleSpeedConfigured ? profile.spindleSpeed : 0;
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
    const pathTool = holePaths.length ? profile.tools?.find((tool) => tool.toolNumber === holePaths[0].toolNumber) : undefined;
    const holeTool = pathTool ?? (drillTool.kind === "drill" ? drillTool : cutTool);
    if (holeTool.kind === "drill") {
      if (holeTool.diameter > hole.dia) issues.push({ level: "error", message: `T${holeTool.toolNumber} drill Ø${holeTool.diameter}mm is larger than the ${hole.kind} hole Ø${hole.dia}mm.` });
      else if (Math.abs(hole.dia - holeTool.diameter) > 0.1) issues.push({ level: "warning", message: `${hole.kind} hole Ø${hole.dia}mm differs from T${holeTool.toolNumber} drill Ø${holeTool.diameter}mm; check the intended drilling strategy.` });
    } else if (holeTool.diameter >= hole.dia) {
      issues.push({ level: "error", message: `T${holeTool.toolNumber} router Ø${holeTool.diameter}mm cannot clear the ${hole.kind} hole Ø${hole.dia}mm.` });
    }
    if (holePaths.some((path) => path.depth != null && path.depth > part.thickness)) {
      issues.push({ level: "error", message: `The ${hole.kind} hole depth exceeds the part thickness.` });
    }
  });
  (part.cutouts ?? []).forEach((cutout) => {
    const tooSmall = cutout.shape === "circle"
      ? (cutout.diameter ?? 0) <= cutTool.diameter
      : Math.min(cutout.width ?? 0, cutout.height ?? 0) <= cutTool.diameter;
    if (tooSmall) issues.push({ level: "error", message: `Cutout "${cutout.label || cutout.id}" is too small for T${cutTool.toolNumber} (Ø${cutTool.diameter}mm).` });
  });
  part.grooves.forEach((groove, index) => {
    const groovePath = paths.find((path) => path.id.startsWith(`groove-${index}-`));
    const grooveTool = groovePath ? profile.tools?.find((tool) => tool.toolNumber === groovePath.toolNumber) : undefined;
    const tool = grooveTool ?? cutTool;
    if (groove.width < tool.diameter) issues.push({ level: "error", message: `${groove.kind === "slot" ? "Slot" : "Groove"} width ${groove.width}mm is smaller than T${tool.toolNumber} (Ø${tool.diameter}mm).` });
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
    for (const clamp of setup.clamps) {
      if (![clamp.x, clamp.y, clamp.width, clamp.height].every(Number.isFinite) || clamp.width <= 0 || clamp.height <= 0) {
        issues.push({ level: "error", message: "Clamp zones must have finite coordinates and positive width/height." });
        break;
      }
      const clampRight = clamp.x + clamp.width;
      const clampTop = clamp.y + clamp.height;
      if (clamp.x < stockLeft || clamp.y < stockBottom || clampRight > stockLeft + setup.stockWidth || clampTop > stockBottom + setup.stockHeight) {
        issues.push({ level: "warning", message: `Clamp "${clamp.id}" extends outside the configured stock area.` });
      }
      if (pathHitsClamp(path, clamp, path.toolDiameter / 2)) {
        issues.push({ level: "error", message: `T${path.toolNumber} ${path.kind} cutter sweep may hit clamp "${clamp.id}".` });
      }
    }
  }
  return issues;
}

export function estimatePartToolpath(part: Part, profile: MachineToolProfile): ToolpathEstimate {
  const { cutTool, drillTool } = toolAssignments(profile);
  const paths = generateToolpaths(part, profile);
  const toolForPath = (path: Toolpath) =>
    profile.tools.find((tool) => tool.toolNumber === path.toolNumber) ??
    (path.toolNumber === drillTool.toolNumber ? drillTool : cutTool);
  const depthForPath = (path: Toolpath) => path.depth ?? (path.kind === "hole"
    ? part.holes[Number(path.id.slice("hole-".length).split("-")[0])]?.depth ?? 0
    : part.thickness);
  const passesForPath = (path: Toolpath) => Math.max(1, Math.ceil(depthForPath(path) / toolForPath(path).maxStepDown));
  const cuttingDistanceMm = paths.reduce((sum, path) => sum + pathLength(path) * passesForPath(path), 0) * part.qty;
  const plungeDistanceMm = paths.reduce((sum, path) =>
    sum + (path.kind === "hole" && path.radius === 0 ? depthForPath(path) * passesForPath(path) : 0), 0) * part.qty;
  const operationCount = paths.length;
  const rapidDistanceMm = Math.max(0, operationCount - 1) * Math.hypot(part.w, part.h) * part.qty;
  const cuttingSeconds = paths.reduce((sum, path) => {
    const tool = toolForPath(path);
    return sum + (pathLength(path) * passesForPath(path) * part.qty) / tool.feedRate * 60;
  }, 0);
  const plungeSeconds = paths.reduce((sum, path) => {
    if (path.kind !== "hole" || path.radius !== 0) return sum;
    const tool = toolForPath(path);
    return sum + (depthForPath(path) * passesForPath(path) * part.qty) / tool.plungeRate * 60;
  }, 0);
  const rapidSeconds = rapidDistanceMm / profile.rapidRate * 60;
  const passes = paths.reduce((sum, path) => sum + passesForPath(path), 0) * part.qty;
  return { cuttingDistanceMm, plungeDistanceMm, rapidDistanceMm, estimatedSeconds: cuttingSeconds + plungeSeconds + rapidSeconds, passes };
}

export function formatEstimate(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "Unavailable";
  if (seconds < 60) return `${seconds.toFixed(0)} sec`;
  const minutes = Math.round(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes} min`;
}
