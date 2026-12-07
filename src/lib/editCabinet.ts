import type { Cabinet, ColumnSpec, RowSpec } from "../types";
import { stackOn, stackedHeights } from "./model";

export type AppendStackedBoxResult =
  | { cabinet: Cabinet; reason?: never }
  | { cabinet?: never; reason: string };

/** Move the last complete section into a new top box while preserving every box height. */
export function appendStackedBox(cabinet: Cabinet): AppendStackedBoxResult {
  if (!stackOn(cabinet)) return { reason: "Split the cabinet into boxes first." };
  const heights = stackedHeights(cabinet);
  const lastBoxIndex = heights.length - 1;
  const lastBoxRows = cabinet.rows.filter((row) => (row.box ?? 0) === lastBoxIndex);
  if (lastBoxRows.length < 2) {
    return { reason: "The top box needs at least two sections so one can move into the new box." };
  }

  const movedRow = lastBoxRows[lastBoxRows.length - 1];
  const newBoxHeight = movedRow.h;
  const remainingHeight = heights[lastBoxIndex] - newBoxHeight;
  if (!Number.isFinite(newBoxHeight) || newBoxHeight <= 0 || remainingHeight <= 0) {
    return { reason: "The top section cannot be separated into a valid box." };
  }

  const nextHeights = [...heights];
  nextHeights[lastBoxIndex] = remainingHeight;
  nextHeights.push(newBoxHeight);
  const nextBoxIndex = nextHeights.length - 1;
  return {
    cabinet: {
      ...cabinet,
      stack: nextHeights,
      rows: cabinet.rows.map((row) => row.id === movedRow.id ? { ...row, box: nextBoxIndex } : row),
    },
  };
}

/** Remove a stacked box by merging its height and rows into the box below. */
export function removeStackedBox(cabinet: Cabinet, boxIndex: number): AppendStackedBoxResult {
  if (!stackOn(cabinet)) return { reason: "The cabinet is not split into boxes." };
  const heights = stackedHeights(cabinet);
  if (heights.length <= 2) return { reason: "A stacked cabinet must keep at least two boxes." };
  if (!Number.isInteger(boxIndex) || boxIndex < 0 || boxIndex >= heights.length) {
    return { reason: "That box no longer exists." };
  }

  const mergeTargetBeforeRemoval = boxIndex === 0 ? 1 : boxIndex - 1;
  const mergeTarget = boxIndex === 0 ? 0 : boxIndex - 1;
  const nextHeights = [...heights];
  nextHeights[mergeTargetBeforeRemoval] += nextHeights[boxIndex];
  nextHeights.splice(boxIndex, 1);
  const rows = cabinet.rows.map((row) => {
    const currentBox = row.box ?? 0;
    if (currentBox === boxIndex) return { ...row, box: mergeTarget };
    if (currentBox > boxIndex) return { ...row, box: currentBox - 1 };
    return row;
  });
  return { cabinet: { ...cabinet, stack: nextHeights, rows } };
}

export function remainingSectionHeight(targetHeight: number, rowHeights: number[]): number {
  const total = rowHeights.reduce((sum, height) => sum + height, 0);
  return Math.max(0, targetHeight - total);
}

/** Split a row across stacked-box targets so each box gets the height it needs. */
export function splitRowsAcrossBoxes<T extends { id: string; h: number; box?: number }>(rows: T[], boxHeights: number[]): T[] {
  if (!boxHeights.length) return rows.map((row) => ({ ...row }));
  const out: T[] = [];
  let boxIndex = 0;
  let boxUsed = 0;
  for (const row of rows) {
    let remaining = row.h;
    while (remaining > 0 && boxIndex < boxHeights.length) {
      const room = Math.max(0, boxHeights[boxIndex] - boxUsed);
      const take = Math.min(remaining, room || 0);
      if (take <= 0) {
        boxIndex += 1;
        boxUsed = 0;
        continue;
      }
      out.push({ ...row, id: `${row.id}-box${boxIndex}-${out.length}`, h: take, box: boxIndex });
      remaining -= take;
      boxUsed += take;
      if (boxUsed >= boxHeights[boxIndex] - 0.5) {
        boxIndex += 1;
        boxUsed = 0;
      }
    }
    if (remaining > 0) {
      out.push({ ...row, id: `${row.id}-over-${out.length}`, h: remaining, box: Math.max(0, boxHeights.length - 1) });
    }
  }
  return out;
}

/** Manual shelf / rail Y positions, initialised in the section height when the user switches to manual placement. */
export function manualShelfPositions(totalHeight: number, shelfCount: number, existing: number[] = []): number[] {
  const count = Math.max(0, Math.round(shelfCount));
  if (count === 0) return [];
  const limit = Math.max(0, Math.round(totalHeight));
  return Array.from({ length: count }, (_, index) => {
    const prev = existing[index];
    if (typeof prev === "number" && Number.isFinite(prev)) return Math.max(0, Math.min(Math.round(prev), limit));
    return Math.round(limit * (index + 1) / (count + 1));
  });
}

/** Adjust rows bottom-up so their sum matches the new carcass target without negative heights. */
export function resizeRowsToTarget<T extends { h: number }>(rows: T[], targetHeight: number): T[] {
  if (!rows.length) return rows;
  const target = Math.max(rows.length, Math.round(targetHeight));
  const next = rows.map((row) => ({ ...row }));
  let delta = target - next.reduce((sum, row) => sum + row.h, 0);
  if (delta > 0) {
    next[0].h += delta;
    return next;
  }
  for (let index = 0; index < next.length && delta < 0; index++) {
    const removable = Math.max(0, next[index].h - 1);
    const take = Math.min(removable, -delta);
    next[index].h -= take;
    delta += take;
  }
  if (delta < 0) {
    const total = next.reduce((sum, row) => sum + row.h, 0);
    let remaining = target;
    next.forEach((row, index) => {
      row.h = index === next.length - 1 ? remaining : Math.max(1, Math.floor((row.h / total) * target));
      remaining -= row.h;
    });
  }
  return next;
}

/** Move existing column contents into the first nested row before activating row splitting. */
export function splitColumnIntoRows(column: ColumnSpec, makeId: () => string): Partial<ColumnSpec> {
  const contentColumn: ColumnSpec = {
    ...column,
    id: makeId(),
    rows: undefined,
  };
  const emptyColumn: ColumnSpec = {
    id: makeId(),
    width: 0,
    shelves: 0,
    door: null,
    drawers: [],
    drawerAlign: "bottom",
  };
  const rows: RowSpec[] = [
    { id: makeId(), h: 100, columns: [contentColumn] },
    { id: makeId(), h: 100, columns: [emptyColumn] },
  ];
  return {
    rows,
    shelves: 0,
    door: null,
    drawers: [],
    fixed: false,
    sub: undefined,
    splitter: false,
    splitterShelves: 0,
    rail: "off",
    railShelf: false,
    mdfBack: false,
  };
}
