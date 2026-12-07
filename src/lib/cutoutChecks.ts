import type { CutoutGeometry, Groove, Hole, Part } from "../types";

type Bounds = { left: number; right: number; bottom: number; top: number };
type Circle = { x: number; y: number; radius: number };

function cutoutBounds(cutout: CutoutGeometry): Bounds {
  if (cutout.shape === "circle") {
    const radius = (cutout.diameter ?? 0) / 2;
    return { left: cutout.x - radius, right: cutout.x + radius, bottom: cutout.y - radius, top: cutout.y + radius };
  }
  return {
    left: cutout.x,
    right: cutout.x + (cutout.width ?? 0),
    bottom: cutout.y,
    top: cutout.y + (cutout.height ?? 0),
  };
}

function overlaps(a: Bounds, b: Bounds): boolean {
  return a.left < b.right - 0.01 && a.right > b.left + 0.01 && a.bottom < b.top - 0.01 && a.top > b.bottom + 0.01;
}

function circleIntersectsBounds(circle: Circle, bounds: Bounds): boolean {
  const nearestX = Math.max(bounds.left, Math.min(circle.x, bounds.right));
  const nearestY = Math.max(bounds.bottom, Math.min(circle.y, bounds.top));
  return Math.hypot(circle.x - nearestX, circle.y - nearestY) < circle.radius - 0.01;
}

function cutoutIntersectsHole(cutout: CutoutGeometry, hole: Hole): boolean {
  const holeCircle = { x: hole.x, y: hole.y, radius: hole.dia / 2 };
  if (cutout.shape === "circle") {
    return Math.hypot(cutout.x - holeCircle.x, cutout.y - holeCircle.y) < (cutout.diameter ?? 0) / 2 + holeCircle.radius - 0.01;
  }
  return circleIntersectsBounds(holeCircle, cutoutBounds(cutout));
}

function grooveBounds(groove: Groove): Bounds {
  return {
    left: Math.min(groove.x1, groove.x2),
    right: Math.max(groove.x1, groove.x2),
    bottom: Math.min(groove.y1, groove.y2),
    top: Math.max(groove.y1, groove.y2),
  };
}

function pointInPolygon(x: number, y: number, polygon: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function cutoutFitsPolygon(cutout: CutoutGeometry, outline: [number, number][]): boolean {
  if (outline.length < 3) return false;
  if (cutout.shape === "circle") {
    const radius = (cutout.diameter ?? 0) / 2;
    return pointInPolygon(cutout.x, cutout.y, outline) &&
      outline.every(([x, y], i) => {
        const [nx, ny] = outline[(i + 1) % outline.length];
        return distanceToSegment(cutout.x, cutout.y, x, y, nx, ny) >= radius - 0.01;
      });
  }
  const bounds = cutoutBounds(cutout);
  const corners: [number, number][] = [
    [bounds.left, bounds.bottom],
    [bounds.right, bounds.bottom],
    [bounds.right, bounds.top],
    [bounds.left, bounds.top],
  ];
  if (!corners.every(([x, y]) => pointInPolygon(x, y, outline))) return false;
  const intersects = (a: [number, number], b: [number, number], c: [number, number], d: [number, number]) => {
    const cross = (p: [number, number], q: [number, number], r: [number, number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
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

export function cutoutGeometryIssues(part: Part): string[] {
  const cutouts = part.cutouts ?? [];
  const issues: string[] = [];
  for (let i = 0; i < cutouts.length; i++) {
    const cutout = cutouts[i];
    const name = cutout.label || cutout.id;
    if (part.shape === "poly" && !cutoutFitsPolygon(cutout, part.outline)) {
      issues.push(`Cutout "${name}" does not fit entirely within the shaped panel outline.`);
    }
    for (const hole of part.holes) {
      if (cutoutIntersectsHole(cutout, hole)) {
        issues.push(`Cutout "${name}" intersects a ${hole.kind} drilling hole (Ø${hole.dia}mm).`);
      }
    }
    for (const groove of part.grooves) {
      if (overlaps(cutoutBounds(cutout), grooveBounds(groove))) {
        issues.push(`Cutout "${name}" intersects a ${groove.kind === "slot" ? "slot" : "groove"}.`);
      }
    }
    for (let j = i + 1; j < cutouts.length; j++) {
      const other = cutouts[j];
      let intersects: boolean;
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
