import type { CncController, MachineToolProfile, Part } from "../types";
import { nestSheetEdgeMargins, type Sheet, type PlacedPart } from "./nesting";
import { generateToolpaths, validateToolpathSetup, type Toolpath, type ToolpathSetup } from "./toolpath";
import {
  ATC_OPERATION_TOOLING_RULES_ID,
  ATC_T5_CLAMP_DRILL_TOOL_NUMBER,
  ATC_T5_CLAMP_HOLE_DEPTH,
} from "./atcTools";

const CNC_CLAMP_HOLE_EDGE_CLEARANCE = 10;

export interface CncProgramOptions {
  grooveDepth: number;
  tabCount: number;
  tabWidth: number;
  tabThickness: number;
  toolNumber?: number;
  startNodesByPart?: Record<number, number>;
}

export interface CncProgramResult {
  program: string;
  issues: string[];
}

export interface CncSheetOptions extends CncProgramOptions {
  sheetMargin: number;
  partOrder?: number[];
  screwHoles?: { x: number; y: number; diameter: number; depth: number; toolNumber: number }[];
  requireClampHoles?: boolean;
  screwHolePartClearance?: number;
}

function controllerName(controller: CncController): string {
  if (controller === "grbl") return "GRBL";
  if (controller === "mach3") return "Mach3";
  if (controller === "linuxcnc") return "LinuxCNC";
  if (controller === "artcam-atc") return "ArtCAM ATC reference";
  return "Syntec-MM-Arcs-ATC";
}

export function cncProgramExtension(controller: CncController): ".nc" | ".TXT" {
  return controller === "syntec-atc" || controller === "artcam-atc" ? ".TXT" : ".nc";
}

export function cncProgramFormatLabel(controller: CncController): string {
  if (controller === "syntec-atc") return "Syntec-MM-Arcs-ATC (*.TXT)";
  if (controller === "artcam-atc") return "ArtCAM ATC reference · one tool (*.TXT)";
  return `${controllerName(controller)} (*.nc)`;
}

function safeComment(value: string): string {
  return value.replace(/[()\r\n]/g, " ").replace(/[^\x20-\x7E]/g, "?").trim().slice(0, 100);
}

function number(value: number): string {
  return Number(value.toFixed(3)).toString();
}

function artcamNumber(value: number): string {
  return value.toFixed(4);
}

function contourPoints(path: Toolpath): [number, number][] {
  if (path.center && path.radius != null) {
    if (path.radius <= 0) return [path.center];
    const segments = Math.max(48, Math.ceil(Math.PI * 2 * path.radius / 2));
    return Array.from({ length: segments + 1 }, (_, index) => {
      const angle = (index / segments) * Math.PI * 2;
      return [path.center![0] + Math.cos(angle) * path.radius!, path.center![1] + Math.sin(angle) * path.radius!];
    });
  }
  const points = path.points ?? [];
  if (path.closed && points.length > 2) return [...points, points[0]];
  return points;
}

function pathDepth(part: Part, path: Toolpath, options: CncProgramOptions): number {
  if (Number.isFinite(path.depth)) return path.depth!;
  if (path.kind === "hole") {
    const index = Number(path.id.slice("hole-".length).split("-")[0]);
    return part.holes[index]?.depth ?? 0;
  }
  if (path.kind === "groove") return options.grooveDepth;
  return part.thickness;
}

function xyAtOrigin(
  [x, y]: [number, number],
  setup: ToolpathSetup,
  stockLeft: number,
  stockBottom: number,
): [number, number] {
  const localX = x - stockLeft;
  const localY = y - stockBottom;
  return [
    setup.origin.includes("right") ? setup.stockWidth - localX : localX,
    setup.origin.includes("top") ? setup.stockHeight - localY : localY,
  ];
}

function pathLength(points: [number, number][]): number {
  return points.slice(1).reduce((sum, point, index) => sum + Math.hypot(point[0] - points[index][0], point[1] - points[index][1]), 0);
}

function cumulativeDistances(points: [number, number][]): number[] {
  const distances = [0];
  for (let index = 1; index < points.length; index++) {
    distances.push(distances[index - 1] + Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]));
  }
  return distances;
}

export function conventionalCutPoints(
  path: Toolpath,
  points: [number, number][],
  origin: ToolpathSetup["origin"],
): [number, number][] {
  if (!path.closed || path.kind === "groove" || points.length < 3) return points;
  const [firstX, firstY] = points[0];
  const [lastX, lastY] = points[points.length - 1];
  const contour = points.length > 3 && Math.hypot(firstX - lastX, firstY - lastY) < 1e-8
    ? points.slice(0, -1)
    : points;
  const area = contour.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = contour[(index + 1) % contour.length];
    return sum + x * nextY - nextX * y;
  }, 0) / 2;
  if (Math.abs(area) < 1e-8) return points;

  const machineDirection = path.kind === "profile" ? -1 : 1;
  const originMirrorsDirection = origin.includes("right") !== origin.includes("top");
  const desiredDirection = machineDirection * (originMirrorsDirection ? -1 : 1);
  if (Math.sign(area) === desiredDirection) return points;

  const reversed = [contour[0], ...contour.slice(1).reverse()];
  if (contour.length !== points.length) reversed.push(contour[0]);
  return reversed;
}

function pointAtDistance(points: [number, number][], distance: number): [number, number] {
  let remaining = distance;
  for (let index = 1; index < points.length; index++) {
    const start = points[index - 1];
    const end = points[index];
    const segmentLength = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (remaining <= segmentLength || index === points.length - 1) {
      const ratio = segmentLength === 0 ? 0 : Math.min(1, remaining / segmentLength);
      return [start[0] + (end[0] - start[0]) * ratio, start[1] + (end[1] - start[1]) * ratio];
    }
    remaining -= segmentLength;
  }
  return points[points.length - 1];
}

function contourBreaks(points: [number, number][], tabCount: number, tabWidth: number): number[] {
  const length = pathLength(points);
  const breaks = new Set<number>([0, length]);
  let travelled = 0;
  for (let index = 1; index < points.length; index++) {
    travelled += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
    breaks.add(travelled);
  }
  for (let index = 0; index < tabCount; index++) {
    const center = ((index + 0.5) * length) / tabCount;
    breaks.add(Math.max(0, center - tabWidth / 2));
    breaks.add(Math.min(length, center + tabWidth / 2));
  }
  return [...breaks].sort((a, b) => a - b);
}

export function generateCncProgram(
  part: Part,
  profile: MachineToolProfile,
  setup: ToolpathSetup,
  options: CncProgramOptions,
): CncProgramResult {
  const paths = generateToolpaths(part, profile);
  const issues = validateToolpathSetup(part, profile, setup, paths)
    .filter((issue) => issue.level === "error")
    .map((issue) => issue.message);
  const cutTool = profile.tools?.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  const drillTool = profile.activeDrillToolNumber === 0
    ? undefined
    : profile.tools?.find((tool) => tool.toolNumber === profile.activeDrillToolNumber);
  if (profile.controller !== "grbl" && profile.controller !== "mach3" && profile.controller !== "linuxcnc" && profile.controller !== "syntec-atc" && profile.controller !== "artcam-atc") {
    issues.push("Choose a supported CNC post-processor in Settings → Workshop.");
  }
  if (!cutTool?.enabled || cutTool.kind !== "router") issues.push("The active cutting tool must be enabled and configured as a router/end mill.");
  if (profile.activeDrillToolNumber !== 0 && (!drillTool?.enabled || drillTool.kind !== "drill")) {
    issues.push("The active drilling tool must be enabled and configured as a drill, or disable the drill assignment to route holes with the cutter.");
  }
  for (const [label, tool] of [["cutter", cutTool], ...(drillTool ? [["drill", drillTool] as const] : [])] as const) {
    if (tool && [tool.diameter, tool.maxStepDown, tool.feedRate, tool.plungeRate].some((value) => !Number.isFinite(value) || value <= 0)) {
      issues.push(`The active ${label} must have positive finite diameter, step-down, cutting feed, and plunge feed values.`);
    }
  }
  part.holes.forEach((hole, index) => {
    const holePath = paths.find((path) => path.id === `hole-${index}` || path.id.startsWith(`hole-${index}-`));
    const holeDepth = holePath?.depth ?? hole.depth;
    if (!Number.isFinite(holeDepth) || holeDepth <= 0 || holeDepth > part.thickness) {
      issues.push(`Hole ${index + 1} depth must be greater than zero and no deeper than the part.`);
    }
    const holeTool = holePath ? profile.tools.find((tool) => tool.toolNumber === holePath.toolNumber) : undefined;
    if (holeTool?.kind === "drill" && Math.abs(hole.dia - holeTool.diameter) > 0.1) {
      issues.push(`Hole ${index + 1} is Ø${number(hole.dia)}mm but T${holeTool.toolNumber} is Ø${number(holeTool.diameter)}mm; direct drilling will not create the specified diameter.`);
    }
    if (holeTool?.kind === "router" && holeTool.diameter >= hole.dia) {
      issues.push(`Hole ${index + 1} is too small to area-clear with T${holeTool.toolNumber} (Ø${number(holeTool.diameter)}mm).`);
    }
  });
  if (part.grooves.length > 0 && profile.operationToolingId !== ATC_OPERATION_TOOLING_RULES_ID &&
    (!Number.isFinite(options.grooveDepth) || options.grooveDepth <= 0 || options.grooveDepth > part.thickness)) {
    issues.push("Groove depth must be greater than zero and no deeper than the part thickness.");
  }
  if (!Number.isInteger(options.tabCount) || options.tabCount < 2) issues.push("Use at least two holding tabs on each closed contour.");
  if (!Number.isFinite(options.tabWidth) || options.tabWidth <= 0) issues.push("Tab width must be greater than zero.");
  if (!Number.isFinite(options.tabThickness) || options.tabThickness <= 0 || options.tabThickness >= part.thickness) {
    issues.push("Tab thickness must be greater than zero and less than the part thickness.");
  }
  if (profile.controller === "artcam-atc") {
    if (!Number.isInteger(options.toolNumber)) issues.push("Select one tool for the ArtCAM-reference single-tool file.");
    else if (!profile.tools.some((tool) => tool.toolNumber === options.toolNumber && tool.enabled)) {
      issues.push(`T${options.toolNumber} must be an enabled tool in the active machine profile.`);
    }
    if (!paths.some((path) => path.toolNumber === options.toolNumber)) issues.push(`No part operations use T${options.toolNumber ?? "(selected tool)"}.`);
    if (setup.safeZ <= setup.stockThickness) issues.push("ArtCAM-reference safe Z must be above the sheet top surface (stock thickness).");
  }
  if (profile.controller === "syntec-atc" && setup.safeZ <= setup.stockThickness) {
    issues.push("Syntec safe Z must be above the sheet top surface (stock thickness) because this post uses bottom-referenced Z.");
  }
  for (const path of paths.filter((candidate) => candidate.closed && candidate.kind !== "hole")) {
    const length = pathLength(contourPoints(path));
    if (options.tabCount > 0 && options.tabWidth * options.tabCount >= length) {
      issues.push(`${path.id}: tab width/count exceed the contour length.`);
    }
    if (options.tabWidth <= path.toolDiameter) {
      issues.push(`${path.id}: holding tab width must exceed the ${number(path.toolDiameter)}mm cutter diameter.`);
    }
  }
  for (const issue of validateToolpathSetup(part, profile, setup, paths)) {
    if (issue.level === "warning" && issue.message.startsWith("Clamp ") && issue.message.includes("extends outside")) {
      issues.push(issue.message);
    }
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)] };

  const outputPaths = profile.controller === "artcam-atc"
    ? paths.filter((path) => path.toolNumber === options.toolNumber)
    : paths;
  return renderProgram(part, profile, setup, options, outputPaths, (part.w - setup.stockWidth) / 2, (part.h - setup.stockHeight) / 2);
}

function placedPoint(placed: PlacedPart, margin: number, [x, y]: [number, number]): [number, number] {
  const local: [number, number] = placed.rotated ? [y, placed.part.w - x] : [x, y];
  return [placed.x + margin + local[0], placed.y + margin + local[1]];
}

export function cncProfileStartNodePoints(points: [number, number][]): [number, number][] {
  if (points.length < 2) return points;
  return points.flatMap((point, index) => {
    const next = points[(index + 1) % points.length];
    return [point, [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2] as [number, number]];
  });
}

export function cncRestoreProfileStartNodePoints(
  rotatedPoints: [number, number][],
  selectedNode: number,
): [number, number][] {
  if (!rotatedPoints.length || !Number.isFinite(selectedNode)) return rotatedPoints;
  const offset = ((Math.trunc(selectedNode) % rotatedPoints.length) + rotatedPoints.length) % rotatedPoints.length;
  return rotatedPoints.map((_, index) =>
    rotatedPoints[(index - offset + rotatedPoints.length) % rotatedPoints.length],
  );
}

export function cncSheetPartOrder(
  sheet: Sheet,
  _clampHoles: [number, number][] = [],
  margin = 0,
): number[] {
  if (!sheet.placed.length) return [];
  const parts = sheet.placed.map((placed, index) => ({
    index,
    originDistance: Math.hypot(placed.x + margin, placed.y + margin),
    area: placed.w * placed.h,
    x: placed.x,
    y: placed.y,
  }));
  return parts
    .sort((a, b) =>
      b.originDistance - a.originDistance ||
      a.area - b.area ||
      b.y - a.y || b.x - a.x || a.index - b.index,
    )
    .map((placed) => placed.index);
}

export function cncSheetDefaultStartNodes(
  sheet: Sheet,
  profile: MachineToolProfile,
  margin: number,
  partOrder: number[],
): Record<number, number> {
  const minY0Distance = Math.min(...sheet.placed.map((placed) => placed.y + margin));
  const y0Band = Math.max(25, Math.min(50, sheet.sheetH * 0.02));
  const lastPartIndex = partOrder.at(-1);
  return Object.fromEntries(sheet.placed.flatMap((placed, index) => {
    const profilePath = generateToolpaths(placed.part, profile)
      .find((path) => path.kind === "profile" && path.closed && path.points?.length);
    if (!profilePath?.points) return [];
    const nodes = cncProfileStartNodePoints(profilePath.points);
    const placedNodes = nodes.map((point) => placedPoint(placed, margin, point));
    const minX = Math.min(...placedNodes.map(([x]) => x));
    const minY = Math.min(...placedNodes.map(([, y]) => y));
    const maxY = Math.max(...placedNodes.map(([, y]) => y));
    const useLowerRight = index === lastPartIndex || placed.y + margin <= minY0Distance + y0Band;
    const target: [number, number] = [minX, useLowerRight ? maxY : minY];
    let nodeIndex = 0;
    for (let node = 1; node < placedNodes.length; node++) {
      const currentDistance = Math.hypot(placedNodes[node][0] - target[0], placedNodes[node][1] - target[1]);
      const selectedDistance = Math.hypot(placedNodes[nodeIndex][0] - target[0], placedNodes[nodeIndex][1] - target[1]);
      if (currentDistance < selectedDistance) nodeIndex = node;
    }
    return [[index, nodeIndex]];
  }));
}

export function generateCncSheetToolpaths(
  sheet: Sheet,
  profile: MachineToolProfile,
  margin: number,
  grooveDepth: number,
  partOrder?: number[],
  startNodesByPart: Record<number, number> = {},
  screwHoles: CncSheetOptions["screwHoles"] = [],
): Toolpath[] {
  const indexes = Array.from({ length: sheet.placed.length }, (_, index) => index);
  const requestedOrder = partOrder ?? cncSheetPartOrder(sheet);
  const orderIndexes = [...new Set(requestedOrder.filter((index) => Number.isInteger(index) && index >= 0 && index < indexes.length))];
  const orderedIndexes = [...orderIndexes, ...indexes.filter((index) => !orderIndexes.includes(index))];
  const defaultStartNodes = cncSheetDefaultStartNodes(sheet, profile, margin, orderedIndexes);
  const lastPartIndex = orderedIndexes.at(-1);
  const partRanks = new Map(orderedIndexes.map((index, rank) => [index, rank]));
  const operationPriority: Record<Toolpath["kind"], number> = { hole: 0, groove: 1, cutout: 2, profile: 3 };
  const partPaths = orderedIndexes.flatMap((index) => {
    const placed = sheet.placed[index];
    const cncPart = drawerSlideGrooveForCnc(placed.part, profile);
    return generateToolpaths(cncPart, profile)
      .map((path, operationIndex) => ({ path, operationIndex }))
      .map(({ path, operationIndex }) => {
        const requestedNode = index === lastPartIndex
          ? defaultStartNodes[index] ?? 0
          : startNodesByPart[index] ?? defaultStartNodes[index] ?? 0;
        const profilePoints = path.kind === "profile" && path.closed && path.points?.length
          ? cncProfileStartNodePoints(path.points)
          : path.points;
        const pointCount = profilePoints?.length ?? 0;
        const nodeIndex = pointCount && Number.isFinite(requestedNode)
          ? ((Math.trunc(requestedNode) % pointCount) + pointCount) % pointCount
          : 0;
        const points = path.kind === "profile" && path.closed && profilePoints?.length
          ? profilePoints.map((_, pointIndex) => profilePoints[(pointIndex + nodeIndex) % profilePoints.length])
          : path.points;
        return {
          path: {
            ...path,
            id: `part-${index + 1}-${path.id}`,
            ...(path.center ? { center: placedPoint(placed, margin, path.center) } : {}),
            ...(points ? { points: points.map((point) => placedPoint(placed, margin, point)) } : {}),
            depth: path.depth ?? (path.kind === "groove" ? grooveDepth : placed.part.thickness),
          },
          operationIndex,
          partIndex: index,
        };
      });
    
  }).sort((a, b) =>
    operationPriority[a.path.kind] - operationPriority[b.path.kind] ||
    (partRanks.get(a.partIndex) ?? 0) - (partRanks.get(b.partIndex) ?? 0) ||
    a.operationIndex - b.operationIndex,
  ).map(({ path }) => path);
  const screwHolePaths: Toolpath[] = (screwHoles ?? []).map((hole, index) => ({
    id: `sheet-screw-hole-${index + 1}`,
    kind: "hole",
    center: [hole.x, hole.y],
    radius: 0,
    closed: false,
    toolNumber: hole.toolNumber,
    toolDiameter: hole.diameter,
    depth: hole.depth,
  }));
  return [...screwHolePaths, ...partPaths];
}

function drawerSlideGrooveForCnc(part: Part, profile: MachineToolProfile): Part {
  const slideLength = part.drawerSlideLengthMm;
  if (typeof slideLength !== "number" || !Number.isFinite(slideLength) || slideLength <= 0 || !part.grooves.length) return part;
  const drawerGrooveTool = profile.tools.find((tool) => tool.toolNumber === 3);
  return {
    ...part,
    grooves: part.grooves.map((groove) => {
      if (groove.kind === "slot") return groove;
      const horizontal = part.drawerSlideAxis
        ? part.drawerSlideAxis === "x"
        : Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
      const sideLength = horizontal ? part.w : part.h;
      if (sideLength <= 0) return groove;
      const grooveLength = slideLength;
      const acrossOffset = horizontal
        ? (Math.min(groove.y1, groove.y2) + Math.max(groove.y1, groove.y2)) / 2
        : (Math.min(groove.x1, groove.x2) + Math.max(groove.x1, groove.x2)) / 2;
      const start = (sideLength - grooveLength) / 2;
      const end = start + grooveLength;
      const width = Math.max(groove.width, drawerGrooveTool?.diameter ?? 6);
      if (horizontal) {
        return {
          ...groove,
          x1: start,
          y1: acrossOffset - width / 2,
          x2: end,
          y2: acrossOffset + width / 2,
          width,
        };
      }
      return {
        ...groove,
        x1: acrossOffset - width / 2,
        y1: start,
        x2: acrossOffset + width / 2,
        y2: end,
        width,
      };
    }),
  };
}

export function cncSheetClampHoleLocations(
  sheet: Sheet,
  margin: number,
  diameter = 5,
  partClearance = 5,
  origin: ToolpathSetup["origin"] = "bottom-left",
  clampAxis: "X" | "Y" = "X",
): [number, number][] {
  if (!sheet.placed.length || ![margin, diameter, partClearance].every(Number.isFinite) || margin < 0 || diameter <= 0 || partClearance < 0) return [];
  const holeRadius = diameter / 2;
  const edgeSafe = holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE;
  const sideX = origin.includes("left") ? edgeSafe : sheet.sheetW - edgeSafe;
  const sideY = origin.includes("bottom") ? edgeSafe : sheet.sheetH - edgeSafe;
  const candidates: [number, number][] = [];
  const positionsAlong = (length: number) => {
    const start = edgeSafe;
    const end = length - edgeSafe;
    if (end < start) return [];
    const intervals = Math.max(2, Math.ceil((end - start) / 250));
    return Array.from({ length: intervals + 1 }, (_, index) => start + (end - start) * index / intervals);
  };
  if (clampAxis === "X") positionsAlong(sheet.sheetH).forEach((y) => candidates.push([sideX, y]));
  else positionsAlong(sheet.sheetW).forEach((x) => candidates.push([x, sideY]));
  const validHole = ([x, y]: [number, number]) => sheet.placed.every((placed) => {
    const left = placed.x + margin;
    const right = left + placed.w;
    const bottom = placed.y + margin;
    const top = bottom + placed.h;
    const dx = Math.max(left - x, 0, x - right);
    const dy = Math.max(bottom - y, 0, y - top);
    return Math.hypot(dx, dy) >= holeRadius + partClearance;
  });
  const holes: [number, number][] = [];
  for (const candidate of candidates) {
    if (!validHole(candidate) || holes.some(([x, y]) => Math.hypot(x - candidate[0], y - candidate[1]) < 30)) continue;
    holes.push(candidate);
  }
  return holes;
}

export function canMoveCncPart(
  sheet: Sheet,
  partIndex: number,
  x: number,
  y: number,
  margin: number,
  clearance: number,
  origin: ToolpathSetup["origin"] = "bottom-left",
  clampAxis: "X" | "Y" = "X",
): boolean {
  const moving = sheet.placed[partIndex];
  if (!moving || ![x, y, margin, clearance].every(Number.isFinite) || margin < 0 || clearance < 0) return false;
  const { left: leftMargin, right: rightMargin, bottom: bottomMargin, top: topMargin } =
    nestSheetEdgeMargins(margin, clearance, origin, clampAxis);
  if (x + margin < leftMargin || y + margin < bottomMargin ||
    x + moving.w + margin > sheet.sheetW - rightMargin ||
    y + moving.h + margin > sheet.sheetH - topMargin) return false;
  return sheet.placed.every((other, otherIndex) => {
    if (otherIndex === partIndex) return true;
    const separated = x + moving.w + clearance <= other.x ||
      other.x + other.w + clearance <= x ||
      y + moving.h + clearance <= other.y ||
      other.y + other.h + clearance <= y;
    return separated;
  });
}

export function generateCncSheetProgram(
  sheet: Sheet,
  profile: MachineToolProfile,
  setup: ToolpathSetup,
  options: CncSheetOptions,
  unplacedCount = 0,
): CncProgramResult {
  const issues: string[] = [];
  if (!sheet.placed.length) issues.push("The selected sheet has no placed parts.");
  if (unplacedCount > 0) issues.push(`${unplacedCount} part(s) remain unplaced in this material group; resolve nesting before generating a sheet program.`);
  if (Math.abs(setup.stockWidth - sheet.sheetW) > 0.01 || Math.abs(setup.stockHeight - sheet.sheetH) > 0.01) {
    issues.push("Simulation stock dimensions must match the selected nested sheet.");
  }
  if ((profile.controller === "artcam-atc" || profile.controller === "syntec-atc") && Math.abs(setup.stockThickness - sheet.thickness) > 0.01) {
    issues.push(`${profile.controller === "syntec-atc" ? "Syntec" : "ArtCAM-reference"} stock thickness must match the selected nested sheet for bottom-referenced Z output.`);
  }
  if (!Number.isFinite(options.sheetMargin) || options.sheetMargin < 0) issues.push("Sheet margin must be a finite non-negative value.");
  if (options.requireClampHoles && (options.screwHoles?.length ?? 0) < 3) {
    issues.push(`At least 3 clamp holes must fit along the selected X0 or Y0 edge; adjust the layout or disable clamp holes.`);
  }
  if (!Number.isInteger(options.tabCount) || options.tabCount < 2) issues.push("Use at least two holding tabs on each closed contour.");
  if (!Number.isFinite(options.tabWidth) || options.tabWidth <= 0) issues.push("Tab width must be greater than zero.");
  if (!Number.isFinite(options.tabThickness) || options.tabThickness <= 0 || options.tabThickness >= sheet.thickness) {
    issues.push("Tab thickness must be greater than zero and less than the sheet thickness.");
  }

  const activeCutTool = profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  const activeDrillTool = profile.activeDrillToolNumber === 0
    ? undefined
    : profile.tools.find((tool) => tool.toolNumber === profile.activeDrillToolNumber);
  if (!activeCutTool?.enabled || activeCutTool.kind !== "router") issues.push("The active cutting tool must be enabled and configured as a router/end mill.");
  if (profile.activeDrillToolNumber !== 0 && (!activeDrillTool?.enabled || activeDrillTool.kind !== "drill")) {
    issues.push("The active drilling tool must be enabled and configured as a drill, or disable the drill assignment to route holes with the cutter.");
  }
  if (profile.controller !== "grbl" && profile.controller !== "mach3" && profile.controller !== "linuxcnc" && profile.controller !== "syntec-atc" && profile.controller !== "artcam-atc") {
    issues.push("Choose a supported CNC post-processor in Settings → Workshop.");
  }
  if (!sheet.placed.length) return { program: "", issues: [...new Set(issues)] };
  if (profile.controller === "artcam-atc") {
    if (!Number.isInteger(options.toolNumber)) issues.push("Select one tool for the ArtCAM-reference single-tool file.");
    else if (!profile.tools.some((tool) => tool.toolNumber === options.toolNumber && tool.enabled)) {
      issues.push(`T${options.toolNumber} must be an enabled tool in the active machine profile.`);
    }
    if (setup.safeZ <= sheet.thickness) issues.push("ArtCAM-reference safe Z must be above the sheet top surface (stock thickness).");
  }
  if (profile.controller === "syntec-atc" && setup.safeZ <= sheet.thickness) {
    issues.push("Syntec safe Z must be above the sheet top surface (stock thickness) because this post uses bottom-referenced Z.");
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)] };

  const paths = generateCncSheetToolpaths(
    sheet, profile, options.sheetMargin, options.grooveDepth, options.partOrder, options.startNodesByPart, options.screwHoles,
  );
  for (const path of paths) {
    if (path.kind !== "groove" || !path.points?.length) continue;
    const ownerIndex = Number(path.id.match(/^part-(\d+)-/)?.[1]) - 1;
    const owner = sheet.placed[ownerIndex]?.part;
    if (!owner || typeof owner.drawerSlideLengthMm !== "number") continue;
    const radius = path.toolDiameter / 2;
    const minX = Math.min(...path.points.map(([x]) => x)) - radius;
    const maxX = Math.max(...path.points.map(([x]) => x)) + radius;
    const minY = Math.min(...path.points.map(([, y]) => y)) - radius;
    const maxY = Math.max(...path.points.map(([, y]) => y)) + radius;
    if (minX < 0 || minY < 0 || maxX > sheet.sheetW || maxY > sheet.sheetH) {
      issues.push(`${path.id}: selected slide groove cutter envelope extends outside the sheet; reposition the part or use a shorter slide.`);
      continue;
    }
    const collision = sheet.placed.find((placed, index) => {
      if (index === ownerIndex) return false;
      const left = placed.x + options.sheetMargin;
      const right = left + placed.w;
      const bottom = placed.y + options.sheetMargin;
      const top = bottom + placed.h;
      return minX < right && maxX > left && minY < top && maxY > bottom;
    });
    if (collision) {
      issues.push(`${path.id}: selected slide groove cutter envelope would cut neighboring part "${collision.part.name}"; move the part or use a shorter slide.`);
    }
  }
  for (const [index, hole] of (options.screwHoles ?? []).entries()) {
    if (![hole.x, hole.y, hole.diameter, hole.depth].every(Number.isFinite) || hole.diameter <= 0 ||
      hole.depth <= 0 || hole.depth > sheet.thickness) {
      issues.push(`Screw hole ${index + 1} must have finite coordinates and a positive depth no greater than the sheet thickness.`);
      continue;
    }
    if (hole.toolNumber !== ATC_T5_CLAMP_DRILL_TOOL_NUMBER) {
      issues.push(`Sheet clamping hole ${index + 1} must use T${ATC_T5_CLAMP_DRILL_TOOL_NUMBER}; T5 is reserved for clamping holes.`);
    }
    if (Math.abs(hole.depth - ATC_T5_CLAMP_HOLE_DEPTH) > 0.001) {
      issues.push(`T5 sheet clamping hole ${index + 1} must be ${ATC_T5_CLAMP_HOLE_DEPTH}mm deep.`);
    }
    if (hole.depth >= sheet.thickness) {
      issues.push(`T5 sheet clamping hole ${index + 1} must not pass through the sheet.`);
    }
    if (Math.abs(hole.diameter - 5) > 0.1) {
      issues.push(`T5 sheet clamping hole ${index + 1} must be Ø5mm.`);
    }
    const holeRadius = hole.diameter / 2;
    if (hole.x < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE ||
      sheet.sheetW - hole.x < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE ||
      hole.y < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE ||
      sheet.sheetH - hole.y < holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE) {
      issues.push(`Screw hole ${index + 1} must keep at least ${CNC_CLAMP_HOLE_EDGE_CLEARANCE}mm between the hole edge and the sheet edge.`);
    }
    const tool = profile.tools.find((candidate) => candidate.toolNumber === hole.toolNumber);
    if (!tool?.enabled || tool.kind !== "drill" || Math.abs(tool.diameter - hole.diameter) > 0.1) {
      issues.push(`Screw hole ${index + 1} requires an enabled T${hole.toolNumber} drill matching the Ø${number(hole.diameter)}mm hole.`);
    }
    for (const placed of sheet.placed) {
      const left = placed.x + options.sheetMargin;
      const right = left + placed.w;
      const bottom = placed.y + options.sheetMargin;
      const top = bottom + placed.h;
      const dx = Math.max(left - hole.x, 0, hole.x - right);
      const dy = Math.max(bottom - hole.y, 0, hole.y - top);
      const minDistance = hole.diameter / 2 + (options.screwHolePartClearance ?? 0);
      if (Math.hypot(dx, dy) < minDistance) {
        issues.push(`Screw hole ${index + 1} is too close to part "${placed.part.name}"; move the part or disable screw holes.`);
        break;
      }
    }
  }
  if (profile.controller === "artcam-atc" && !paths.some((path) => path.toolNumber === options.toolNumber)) {
    issues.push(`No sheet operations use T${options.toolNumber ?? "(selected tool)"}.`);
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)] };
  const sheetPart: Part = {
    ...sheet.placed[0].part,
    cabName: "Nested sheet",
    name: `Sheet ${sheet.index + 1}`,
    w: sheet.sheetW,
    h: sheet.sheetH,
    thickness: sheet.thickness,
    qty: 1,
    shape: "rect",
    outline: [],
    holes: [],
    grooves: [],
    cutouts: [],
  };
  for (const [index, placed] of sheet.placed.entries()) {
    const partPaths = generateToolpaths(placed.part, profile);
    const allowance = Math.max(options.sheetMargin, (activeCutTool?.diameter ?? 0) / 2) + 1;
    const localSetup: ToolpathSetup = {
      ...setup,
      stockWidth: placed.part.w + allowance * 2,
      stockHeight: placed.part.h + allowance * 2,
      stockThickness: sheet.thickness,
      clamps: [],
    };
    issues.push(...validateToolpathSetup(placed.part, profile, localSetup, partPaths)
      .filter((issue) => issue.level === "error")
      .map((issue) => `Part ${index + 1} (${placed.part.name}): ${issue.message}`));
    if (placed.part.grooves.length > 0 &&
      (!Number.isFinite(options.grooveDepth) || options.grooveDepth <= 0 || options.grooveDepth > placed.part.thickness)) {
      issues.push(`Part ${index + 1} (${placed.part.name}): groove depth must be greater than zero and no deeper than the part.`);
    }
  }
  issues.push(...validateToolpathSetup(sheetPart, profile, setup, paths)
    .filter((issue) => issue.level === "error")
    .map((issue) => issue.message));
  for (const path of paths.filter((candidate) => candidate.closed && candidate.kind !== "hole")) {
    const length = pathLength(contourPoints(path));
    if (options.tabCount > 0 && options.tabWidth * options.tabCount >= length) issues.push(`${path.id}: tab width/count exceed the contour length.`);
    if (activeCutTool && options.tabWidth <= activeCutTool.diameter) issues.push(`${path.id}: holding tab width must exceed the ${number(activeCutTool.diameter)}mm cutter diameter.`);
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)] };

  const outputPaths = profile.controller === "artcam-atc"
    ? paths.filter((path) => path.toolNumber === options.toolNumber)
    : paths;
  return renderProgram(sheetPart, profile, setup, options, outputPaths, 0, 0);
}

function renderProgram(
  part: Part,
  profile: MachineToolProfile,
  setup: ToolpathSetup,
  options: CncProgramOptions,
  paths: Toolpath[],
  stockLeft: number,
  stockBottom: number,
): CncProgramResult {
  const activeCutTool = profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  if (!activeCutTool) return { program: "", issues: ["The active cutting tool is not configured."] };
  const toolRuns: { toolNumber: number; paths: Toolpath[] }[] = [];
  for (const path of paths) {
    const currentRun = toolRuns.at(-1);
    if (currentRun?.toolNumber === path.toolNumber) currentRun.paths.push(path);
    else toolRuns.push({ toolNumber: path.toolNumber, paths: [path] });
  }
  const isArtcamReference = profile.controller === "artcam-atc";
  const isSyntec = profile.controller === "syntec-atc";
  const isBottomReferenced = isArtcamReference || isSyntec;
  const firstTool = toolRuns[0] && profile.tools.find((candidate) => candidate.toolNumber === toolRuns[0].toolNumber);
  if (isArtcamReference && (!options.toolNumber || toolRuns.length !== 1 || !firstTool)) {
    return { program: "", issues: ["ArtCAM-reference output requires exactly one configured tool per file."] };
  }
  const lines = isArtcamReference && firstTool
    ? [
      `(CNC-PRO ${controllerName(profile.controller)} program - single tool)`,
      `(STOCK) (X=${setup.stockWidth.toFixed(3)}, Y=${setup.stockHeight.toFixed(3)}, Z=${setup.stockThickness.toFixed(3)})`,
      `(XY work zero: ${setup.origin}; Z0: bottom of stock; verify G54 setup)`,
      `(Verify the controller, tool length offset, spindle direction, workholding and clearances before cycle start)`,
      "G90 G80 G54",
      `T${firstTool.toolNumber}`,
      `G43 H${firstTool.toolNumber}`,
      `(TOOL NUMBER:${firstTool.toolNumber}) (${firstTool.diameter.toFixed(3)} mm dia. ${safeComment(firstTool.name)})`,
      `G0 Z${artcamNumber(setup.safeZ)}`,
      `M3 S${artcamNumber(firstTool.spindleSpeed > 0 ? firstTool.spindleSpeed : profile.spindleSpeed)}`,
    ]
    : isSyntec
    ? [
      `(${safeComment(part.name)})`,
      `(STOCK) (X=${setup.stockWidth.toFixed(3)}, Y=${setup.stockHeight.toFixed(3)}, Z=${setup.stockThickness.toFixed(3)})`,
      "(XY machine-home moves omitted: verified home coordinates are not configured)",
      "G90 G80 G54",
    ]
    : [
    `(CNC-PRO ${controllerName(profile.controller)} program)`,
    `(${safeComment(part.cabName)} - ${safeComment(part.name)})`,
    `(Units: mm; XY work zero: ${setup.origin}; Z0: top of stock)`,
    `(Verify tooling, work offsets, workholding, spindle direction and clearances before cycle start)`,
    "G21",
    "G90",
    "G17",
    "G94",
    "G54",
    `G0 Z${number(setup.safeZ)}`,
  ];
  let directionCommentAdded = false;
  for (const [runIndex, { toolNumber, paths: toolPaths }] of toolRuns.entries()) {
    const tool = profile.tools.find((candidate) => candidate.toolNumber === toolNumber) ?? activeCutTool;
    const spindleSpeed = tool.spindleSpeed > 0 ? tool.spindleSpeed : profile.spindleSpeed;
    if (isArtcamReference) {
      if (toolNumber !== options.toolNumber) return { program: "", issues: ["ArtCAM-reference output cannot mix tools in one file."] };
    } else if (isSyntec) {
      if (runIndex > 0) lines.push(`G0 Z${artcamNumber(setup.safeZ)}`, "M5", "G49");
      lines.push(
        `T${toolNumber}`,
        `(TOOL NUMBER:${toolNumber}) (${safeComment(tool.name)})`,
        `G43 H${toolNumber}`,
        `G0 Z${artcamNumber(setup.safeZ)}`,
        `M3 S${Math.round(spindleSpeed)}`,
      );
    } else {
      lines.push("", `(Tool T${toolNumber}: ${safeComment(tool.name)} dia ${number(tool.diameter)} mm)`, "M5");
      if (profile.controller === "grbl") {
        lines.push(`M0 (Install T${toolNumber} - ${safeComment(tool.name)} - then resume)`);
      } else {
        lines.push(`T${toolNumber} M6`);
      }
      lines.push(`S${number(spindleSpeed)} M3`, `G4 P2`);
    }

    for (const path of toolPaths) {
      const depth = pathDepth(part, path, options);
      const stepDown = tool.maxStepDown;
      if (!Number.isFinite(depth) || depth <= 0 || !Number.isFinite(stepDown) || stepDown <= 0) {
        return { program: "", issues: [`${path.id}: operation depth and tool step-down must be positive finite values.`] };
      }
      const points = conventionalCutPoints(path, contourPoints(path), setup.origin);
      if (!points.length) continue;
      if (!directionCommentAdded) {
        lines.push("(Cut direction: conventional; external profiles CW, internal contours CCW)");
        directionCommentAdded = true;
      }
      lines.push("", `(${safeComment(path.kind)}: ${safeComment(path.id)})`);
      const passCount = Math.ceil(depth / stepDown);
      const originalDistances = cumulativeDistances(points);
      const contourLength = originalDistances[originalDistances.length - 1];
      const tabCenters = Array.from({ length: options.tabCount }, (_, index) => (index + 0.5) * contourLength / options.tabCount);

      for (let pass = 1; pass <= passCount; pass++) {
        const passDepth = Math.min(pass * stepDown, depth);
        const useTabs = path.kind !== "hole" && (!isArtcamReference || path.kind === "profile") &&
          path.closed && points.length > 2 && pass === passCount;
        const distances = useTabs ? contourBreaks(points, options.tabCount, options.tabWidth) : originalDistances;
        const passPoints = useTabs ? distances.map((distance) => pointAtDistance(points, distance)) : points;
        const xy = passPoints.map((point) => xyAtOrigin(point, setup, stockLeft, stockBottom));
        const clearanceZ = isBottomReferenced ? artcamNumber(setup.safeZ) : number(setup.safeZ);
        const cutZ = isBottomReferenced ? artcamNumber(setup.stockThickness - passDepth) : `-${number(passDepth)}`;
        const format = isBottomReferenced ? artcamNumber : number;
        lines.push(`G0 Z${clearanceZ}`, `G0 X${format(xy[0][0])} Y${format(xy[0][1])}`);
        const plungeFeed = isSyntec ? Math.round(tool.plungeRate) : format(tool.plungeRate);
        lines.push(`G1 Z${cutZ} F${plungeFeed}`);
        if (path.kind === "hole" && path.radius === 0) {
          lines.push(`G0 Z${clearanceZ}`);
          continue;
        }

        const useArc = (profile.controller === "syntec-atc" || isArtcamReference) && path.center && path.radius != null && path.radius > 0 && !useTabs;
        if (useArc) {
          const center = xyAtOrigin(path.center!, setup, stockLeft, stockBottom);
          const start = xy[0];
          const opposite = xyAtOrigin([path.center![0] - path.radius!, path.center![1]], setup, stockLeft, stockBottom);
          const clockwise = path.kind === "profile";
          const motion = clockwise ? "G2" : "G3";
          const i1 = center[0] - start[0];
          const j1 = center[1] - start[1];
          const i2 = center[0] - opposite[0];
          const j2 = center[1] - opposite[1];
          const format = isBottomReferenced ? artcamNumber : number;
          const feed = isSyntec ? Math.round(tool.feedRate) : format(tool.feedRate);
          lines.push(
            `${motion} X${format(opposite[0])} Y${format(opposite[1])} I${format(i1)} J${format(j1)} F${feed}`,
            `${motion} X${format(start[0])} Y${format(start[1])} I${format(i2)} J${format(j2)}${isSyntec ? "" : ` F${feed}`}`,
          );
        } else {
          for (let index = 1; index < xy.length; index++) {
            const point = xy[index];
            const midpoint = ((distances[index - 1] ?? 0) + (distances[index] ?? 0)) / 2;
            const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options.tabWidth / 2 + 1e-8);
            const z = inTab
              ? -Math.max(0, passDepth - options.tabThickness)
              : -passDepth;
            if (isBottomReferenced) {
              const feed = isSyntec ? Math.round(tool.feedRate) : artcamNumber(tool.feedRate);
              const move = `X${artcamNumber(point[0])} Y${artcamNumber(point[1])} Z${artcamNumber(setup.stockThickness + z)}`;
              lines.push(isSyntec && index > 1 ? move : `G1 ${move} F${feed}`);
            } else {
              lines.push(`G1 X${number(point[0])} Y${number(point[1])} Z${number(z)} F${number(tool.feedRate)}`);
            }
          }
        }
      }
      lines.push(`G0 Z${isBottomReferenced ? artcamNumber(setup.safeZ) : number(setup.safeZ)}`);
    }
  }
  if (isSyntec) {
    lines.push("", `G0 Z${artcamNumber(setup.safeZ)}`, "M5", "M30");
  } else {
    lines.push("", "M5", `G0 Z${isArtcamReference ? artcamNumber(setup.safeZ) : number(setup.safeZ)}`, "M30");
  }
  if (!isArtcamReference && !isSyntec) lines.push("%");
  return { program: lines.join("\n"), issues: [] };
}
