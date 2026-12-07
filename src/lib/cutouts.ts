import type { CutoutGeometry, Part } from "../types";

export type CutoutHorizontalAlign = "manual" | "left" | "center" | "right";
export type CutoutVerticalAlign = "manual" | "bottom" | "center" | "top";

export interface CutoutPositionInput {
  panelW: number;
  panelH: number;
  shape: CutoutGeometry["shape"];
  width: number;
  height: number;
  diameter: number;
  inset: number;
  x: number;
  y: number;
  horizontal: CutoutHorizontalAlign;
  vertical: CutoutVerticalAlign;
}

export function alignedCutoutPosition(input: CutoutPositionInput): { x: number; y: number } {
  const { panelW, panelH, shape, width, height, diameter, inset, horizontal, vertical } = input;
  const radius = shape === "circle" ? diameter / 2 : 0;
  const footprintW = shape === "circle" ? diameter : width;
  const footprintH = shape === "circle" ? diameter : height;
  const x =
    horizontal === "left"
      ? inset + radius
      : horizontal === "center"
        ? (panelW - footprintW) / 2 + radius
        : horizontal === "right"
          ? panelW - inset - (shape === "circle" ? radius : width)
          : input.x;
  const y =
    vertical === "bottom"
      ? inset + radius
      : vertical === "center"
        ? (panelH - footprintH) / 2 + radius
        : vertical === "top"
          ? panelH - inset - (shape === "circle" ? radius : height)
          : input.y;
  return { x, y };
}

export function alignedCutoutFits(input: CutoutPositionInput): boolean {
  const { panelW, panelH, shape, width, height, diameter } = input;
  const { x, y } = alignedCutoutPosition(input);
  const radius = shape === "circle" ? diameter / 2 : 0;
  const halfW = shape === "circle" ? radius : 0;
  const halfH = shape === "circle" ? radius : 0;
  const left = shape === "circle" ? x - halfW : x;
  const right = shape === "circle" ? x + halfW : x + width;
  const bottom = shape === "circle" ? y - halfH : y;
  const top = shape === "circle" ? y + halfH : y + height;
  return (
    Number.isFinite(left) &&
    Number.isFinite(right) &&
    Number.isFinite(bottom) &&
    Number.isFinite(top) &&
    left >= 0 &&
    bottom >= 0 &&
    right <= panelW &&
    top <= panelH
  );
}

export function fitCutoutPosition(part: Pick<Part, "w" | "h">, input: Omit<CutoutPositionInput, "panelW" | "panelH">): boolean {
  return alignedCutoutFits({ ...input, panelW: part.w, panelH: part.h });
}
