import { useEffect, useMemo, useRef, useState, type PointerEvent as PointerEventType } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Cpu, Download, Play, Pause, RotateCcw, Minus, Maximize2, ZoomIn, Eye, EyeOff, Clipboard, Check, Search, SkipBack, SkipForward, X } from "lucide-react";
import type { Cabinet, CncController, PanelItem, Settings } from "../types";
import { allPartsMerged, type CutListOverrides, type GrainOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "../lib/model";
import { DEFAULT_SETTINGS, partMatName } from "../lib/defaults";
import { NEST_ORIGIN_EDGE_CLEARANCE, NEST_OTHER_EDGE_CLEARANCE, runNesting, placedOutline, type NestRunProgress, type PlacedPart, type Sheet } from "../lib/nesting";
import { canMoveCncPart, cncProfileStartNodePoints, cncProgramExtension, cncProgramFormatLabel, cncRestoreProfileStartNodePoints, cncSheetClampHoleLocations, cncSheetDefaultStartNodes, cncSheetPartOrder, conventionalCutPoints, generateCncSheetProgram, generateCncSheetToolpaths } from "../lib/gcode";
import { ATC_OPERATION_TOOLING_RULES_ID, ATC_T5_CLAMP_HOLE_DEPTH } from "../lib/atcTools";
import { toolpathGeometrySignature, type Toolpath, type ToolpathSetup, type WorkOrigin } from "../lib/toolpath";
import { downloadBlob, downloadRaw } from "../lib/export";
import { Btn, Empty } from "../components/ui";

const EMPTY_NEST_PROGRESS: NestRunProgress = { running: false, phase: "Waiting to nest", done: 0, total: 0, groups: [] };
const PATH_COLORS: Record<Toolpath["kind"], string> = {
  profile: "#fb923c",
  cutout: "#c084fc",
  hole: "#ef4444",
  groove: "#ef4444",
};
const CUT_SWEEP_COLOR = "#22c55e";
const RAPID_COLOR = "#22c55e";

function partStartPreferenceKey(part: Sheet["placed"][number]["part"]): string {
  return `${part.name.trim().toLowerCase()}|${toolpathGeometrySignature(part)}`;
}

function partStartSimilarityPreferenceKey(part: Sheet["placed"][number]["part"]): string {
  const profileNodeCount = part.shape === "poly" ? part.outline.length : 4;
  return `${part.name.trim().toLowerCase()}|${part.shape}|${profileNodeCount}`;
}
function toolpathPoints(path: Toolpath): [number, number][] {
  if (path.center && path.radius != null) {
    if (path.radius <= 0) return [path.center];
    return Array.from({ length: 49 }, (_, index) => {
      const angle = (index / 48) * Math.PI * 2;
      return [path.center![0] + Math.cos(angle) * path.radius!, path.center![1] + Math.sin(angle) * path.radius!];
    });
  }
  const points = path.points ?? [];
  return path.closed && points.length > 2 ? [...points, points[0]] : points;
}

function hasRenderableToolpath(path: Toolpath): boolean {
  const points = toolpathPoints(path);
  return points.length > 0 && points.every((point) =>
    Array.isArray(point) && point.length >= 2 && Number.isFinite(point[0]) && Number.isFinite(point[1]),
  );
}

function pathLength(path: Toolpath): number {
  const points = toolpathPoints(path);
  return points.slice(1).reduce(
    (sum, point, index) => sum + Math.hypot(point[0] - points[index][0], point[1] - points[index][1]), 0,
  );
}

interface BackplotMove {
  kind: "rapid" | "cut";
  points: [number, number][];
  operationIndex: number;
  passNumber: number;
}

interface BackplotState {
  moves: BackplotMove[];
  completed: BackplotMove[];
  activeMove: BackplotMove | null;
  activePoints: [number, number][];
  position: [number, number] | null;
  activeOperationIndex: number;
  activePassNumber: number;
  totalDistance: number;
  traveledDistance: number;
  operationProgress: number[];
  lineProgress: number[];
  completedLineCount: number;
}

function pointAtDistance(points: [number, number][], distance: number): [number, number] {
  let remaining = distance;
  for (let index = 1; index < points.length; index++) {
    const start = points[index - 1];
    const end = points[index];
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (remaining <= length || index === points.length - 1) {
      const ratio = length === 0 ? 0 : Math.min(1, remaining / length);
      return [start[0] + (end[0] - start[0]) * ratio, start[1] + (end[1] - start[1]) * ratio];
    }
    remaining -= length;
  }
  return points.at(-1) ?? [0, 0];
}

function partialPoints(points: [number, number][], distance: number): [number, number][] {
  if (points.length < 2) return points;
  let remaining = Math.max(0, distance);
  const result = [points[0]];
  for (let index = 1; index < points.length; index++) {
    const start = points[index - 1];
    const end = points[index];
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (remaining >= length) {
      result.push(end);
      remaining -= length;
      continue;
    }
    const ratio = length === 0 ? 0 : remaining / length;
    result.push([start[0] + (end[0] - start[0]) * ratio, start[1] + (end[1] - start[1]) * ratio]);
    break;
  }
  return result;
}

function buildBackplot(paths: Toolpath[], progress: number, startPoint: [number, number], passCounts: number[], origin: WorkOrigin): BackplotState {
  const moves: BackplotMove[] = [];
  let previous = startPoint;
  paths.forEach((path, operationIndex) => {
    const points = conventionalCutPoints(path, toolpathPoints(path), origin);
    if (!points.length) return;
    if (Math.hypot(previous[0] - points[0][0], previous[1] - points[0][1]) > 0.01) {
      moves.push({ kind: "rapid", points: [previous, points[0]], operationIndex, passNumber: 1 });
    }
    const passCount = Math.max(1, passCounts[operationIndex] ?? 1);
    for (let pass = 1; pass <= passCount; pass++) {
      if (points.length > 1 || (path.kind === "hole" && path.radius === 0)) {
        moves.push({ kind: "cut", points, operationIndex, passNumber: pass });
      }
      previous = points.at(-1) ?? previous;
      if (pass < passCount && Math.hypot(previous[0] - points[0][0], previous[1] - points[0][1]) > 0.01) {
        moves.push({ kind: "rapid", points: [previous, points[0]], operationIndex, passNumber: pass + 1 });
      }
    }
  });
  const lengths = moves.map((move) => pathLength({ points: move.points, closed: false, kind: "profile", id: "", toolNumber: 0, toolDiameter: 0 }));
  const totalDistance = lengths.reduce((sum, length) => sum + length, 0);
  const traveledDistance = totalDistance * Math.max(0, Math.min(100, progress)) / 100;
  const operationProgress: number[] = [];
  const lineProgress: number[] = [];
  let distanceBeforeMove = 0;
  moves.forEach((move) => {
    if (move.kind === "cut" && operationProgress[move.operationIndex] == null) {
      operationProgress[move.operationIndex] = totalDistance > 0 ? (distanceBeforeMove / totalDistance) * 100 : 0;
    }
    for (let pointIndex = 1; pointIndex < move.points.length; pointIndex++) {
      const start = move.points[pointIndex - 1];
      const end = move.points[pointIndex];
      const segmentLength = Math.hypot(end[0] - start[0], end[1] - start[1]);
      if (segmentLength > 0 && totalDistance > 0) {
        lineProgress.push(((distanceBeforeMove + segmentLength) / totalDistance) * 100);
        distanceBeforeMove += segmentLength;
      }
    }
  });
  let remaining = traveledDistance;
  let position: [number, number] | null = moves[0]?.points[0] ?? null;
  let activeMove: BackplotMove | null = moves[0] ?? null;
  let activePoints = position ? [position] : [];
  const completed: BackplotMove[] = [];
  let activeOperationIndex = moves[0]?.operationIndex ?? 0;
  let activePassNumber = moves[0]?.passNumber ?? 1;
  for (let index = 0; index < moves.length; index++) {
    const move = moves[index];
    const length = lengths[index];
    if (length === 0 && remaining > 1e-7) continue;
    if (length > 0 && remaining >= length - 1e-7) {
      completed.push(move);
      remaining = Math.max(0, remaining - length);
      position = move.points.at(-1) ?? position;
      activeMove = moves[index + 1] ?? move;
      activePoints = activeMove === move ? move.points : [position, activeMove.points[0]];
      activeOperationIndex = activeMove.operationIndex;
      activePassNumber = activeMove.passNumber;
      continue;
    }
    activeMove = move;
    activeOperationIndex = move.operationIndex;
    activePassNumber = move.passNumber;
    activePoints = partialPoints(move.points, remaining);
    position = pointAtDistance(move.points, remaining);
    break;
  }
  if (progress >= 100 && moves.length) {
    const last = moves.at(-1)!;
    position = last.points.at(-1) ?? position;
    activeMove = last;
    activeOperationIndex = last.operationIndex;
    activePassNumber = last.passNumber;
    activePoints = last.points;
    completed.splice(0, completed.length, ...moves);
  }
  const completedLineCount = lineProgress.findIndex((lineEnd) => lineEnd > progress + 1e-7);
  return {
    moves, completed, activeMove, activePoints, position, activeOperationIndex, activePassNumber,
    totalDistance, traveledDistance, operationProgress, lineProgress,
    completedLineCount: completedLineCount < 0 ? lineProgress.length : completedLineCount,
  };
}

function toolpathPassCount(path: Toolpath, sheet: Sheet, grooveDepth: number, profile: NonNullable<Settings["machineProfiles"]>[number]): number {
  const tool = profile.tools.find((candidate) => candidate.toolNumber === path.toolNumber);
  const depth = path.depth ?? (path.kind === "groove" ? grooveDepth : sheet.thickness);
  return tool && tool.maxStepDown > 0 ? Math.max(1, Math.ceil(depth / tool.maxStepDown)) : 0;
}

function outlineForSheet(placed: PlacedPart, margin: number): [number, number][] {
  return placedOutline(placed).map(([x, y]) => [x + placed.x + margin, y + placed.y + margin]);
}

export function CncTab({
  cabinets,
  settings,
  setSettings,
  grain = {},
  panels = [],
  rotation = {},
  skipNest = {},
  sizeOverride = {},
  cutListOverrides = {},
}: {
  cabinets: Cabinet[];
  settings: Settings;
  setSettings: (settings: Settings) => void;
  grain?: GrainOverrides;
  panels?: PanelItem[];
  rotation?: RotationOverrides;
  skipNest?: SkipNestOverrides;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
}) {
  const parts = useMemo(
    () => allPartsMerged(cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides),
    [cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides],
  );
  const [nestProgress, setNestProgress] = useState<NestRunProgress>(EMPTY_NEST_PROGRESS);
  const [nestError, setNestError] = useState<string | null>(null);
  const [groupKey, setGroupKey] = useState("");
  const [sheetIndex, setSheetIndex] = useState(0);
  const [runId, setRunId] = useState(0);
  const [query, setQuery] = useState("");
  const [partSearch, setPartSearch] = useState("");
  const [partTarget, setPartTarget] = useState<{ groupKey: string; sheetIndex: number; partIndex: number } | null>(null);
  const [startNodePreferences, setStartNodePreferences] = useState<Record<string, number>>({});
  const profile = settings.machineProfiles?.find((item) => item.id === settings.activeMachineProfileId) ?? settings.machineProfiles?.[0];
  const cncMargin = settings.sheetMargin;
  const cncNestingSettings = settings;
  const clampAxis = settings.nestDirection === "Y" ? "Y" : "X";

  useEffect(() => {
    let cancelled = false;
    setNestError(null);
    setNestProgress((current) => ({ ...current, running: true, phase: "Preparing project boards…", done: 0 }));
    void runNesting(parts, cncNestingSettings, (progress) => {
      if (!cancelled) setNestProgress((current) => ({ ...progress, groups: current.groups }));
    }, () => cancelled).then((groups) => {
      if (!cancelled) {
        setNestProgress({ running: false, phase: "Nesting complete", done: groups.length, total: groups.length, groups });
      }
    }).catch((error: unknown) => {
      if (!cancelled) {
        setNestError(`Could not calculate sheet nesting: ${error instanceof Error ? error.message : String(error)}`);
        setNestProgress({ ...EMPTY_NEST_PROGRESS, phase: "Nesting failed" });
      }
    });
    return () => { cancelled = true; };
  }, [parts, settings, runId]);

  const groups = nestProgress.groups;
  const filteredGroups = groups.filter((group) =>
    !query.trim() || `${partMatName(settings, { material: group.material, matId: group.matId })} ${group.thickness}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const partSearchResults = useMemo(() => {
    const needle = partSearch.trim().toLowerCase();
    if (!needle) return [];
    return groups.flatMap((group) => group.sheets.flatMap((sheet) => sheet.placed.flatMap((placed, partIndex) =>
      `${placed.part.name} ${placed.part.cabName}`.toLowerCase().includes(needle)
        ? [{ groupKey: group.key, sheetIndex: sheet.index, partIndex, part: placed.part, group }]
        : [],
    ))).slice(0, 12);
  }, [groups, partSearch]);
  const activeGroup = filteredGroups.find((group) => group.key === groupKey) ?? filteredGroups[0] ?? null;
  const activeSheet = activeGroup?.sheets[sheetIndex] ?? activeGroup?.sheets[0] ?? null;
  const activeSheetIndex = activeGroup?.sheets[sheetIndex] ? sheetIndex : 0;

  useEffect(() => {
    if (filteredGroups.some((group) => group.key === groupKey)) return;
    if (filteredGroups[0]) {
      setGroupKey(filteredGroups[0].key);
      setSheetIndex(0);
    } else {
      setGroupKey("");
      setSheetIndex(0);
    }
  }, [filteredGroups, groupKey]);

  if (!parts.length) {
    return <div className="card p-5"><Empty title="No project boards" sub="Add cabinets or raw panels before generating nested sheets for CNC simulation." icon={<Cpu size={26} />} /></div>;
  }

  return (
    <div className="card p-5 anim-rise">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="card-h"><Cpu size={17} className="text-amber-400" /> Sheet CNC Simulation &amp; G-code</h2>
          <p className="hint mt-1">Generate nesting, cut all holes first, then slots/grooves, then internal cutouts and outside profiles. White part boundaries stay distinct from orange profiles and red holes/slots; a green dashed line shows the bit moving through the air. Start, pause, or step through each XY move line-by-line in either the sheet or full-screen view.</p>
        </div>
        <Btn size="sm" onClick={() => setRunId((value) => value + 1)} disabled={nestProgress.running}>
          <RotateCcw size={12} /> {nestProgress.running ? `${nestProgress.phase}` : "Recalculate sheets"}
        </Btn>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <label className="text-[10px] text-ink-400">Material / thickness group
          <select className="inp mt-1 !py-1.5 text-[11px]" value={activeGroup?.key ?? ""} onChange={(event) => { setGroupKey(event.target.value); setSheetIndex(0); }}>
            {filteredGroups.map((group) => (
              <option key={group.key} value={group.key}>
                {partMatName(settings, { material: group.material, matId: group.matId })} · {group.thickness}mm · {group.sheets.length} sheet(s)
              </option>
            ))}
          </select>
        </label>
        <label className="text-[10px] text-ink-400">Find material
          <input className="inp mt-1 !py-1.5 text-[11px]" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Material name" />
        </label>
      </div>
      <div className="mt-3 max-w-2xl">
        <label className="flex items-center gap-2 text-[11px] text-ink-300">
          <Search size={14} className="shrink-0 text-cyan-300" />
          <span className="sr-only">Find a cabinet part on a CNC nesting sheet</span>
          <input
            className="inp !py-1.5 text-[11px]"
            value={partSearch}
            onChange={(event) => {
              setPartSearch(event.target.value);
              setPartTarget(null);
            }}
            placeholder="Find part or cabinet across all cabinets"
            aria-label="Find a part or cabinet across all CNC sheets"
          />
        </label>
        {partSearch.trim() && (
          <div className="mt-1 max-h-52 overflow-auto rounded-lg border border-white/[0.08] bg-[#090e16] p-1" role="listbox" aria-label="Matching parts on CNC sheets">
            {partSearchResults.length ? partSearchResults.map(({ groupKey: resultGroupKey, sheetIndex: resultSheetIndex, partIndex, part, group }) => (
              <button
                type="button"
                key={`${resultGroupKey}:${resultSheetIndex}:${partIndex}`}
                role="option"
                aria-selected={partTarget?.groupKey === resultGroupKey && partTarget.sheetIndex === resultSheetIndex && partTarget.partIndex === partIndex}
                className="block w-full rounded px-2 py-1.5 text-left text-[10px] text-ink-200 hover:bg-cyan-400/[0.08]"
                onClick={() => {
                  setPartTarget({ groupKey: resultGroupKey, sheetIndex: resultSheetIndex, partIndex });
                  setGroupKey(resultGroupKey);
                  setSheetIndex(resultSheetIndex);
                  setQuery("");
                }}
              >
                <span className="font-semibold">{part.name}</span>
                <span className="text-ink-400"> · {part.cabName} · {partMatName(settings, { material: group.material, matId: group.matId })} {group.thickness}mm · Sheet {resultSheetIndex + 1}</span>
              </button>
            )) : <p className="px-2 py-1.5 text-[10px] text-ink-400">No matching parts on the calculated sheets.</p>}
          </div>
        )}
      </div>

      {nestError && <p className="mt-3 rounded-lg border border-red-400/25 bg-red-400/[0.06] p-3 text-[11px] text-red-200" role="alert">{nestError}</p>}
      {nestProgress.running && (
        <div className="mt-3 rounded-lg border border-cyan-400/20 bg-cyan-400/[0.04] p-3 text-[10px] text-cyan-100" role="status">
          {nestProgress.phase} · {nestProgress.done}/{nestProgress.total || "…"} material groups
        </div>
      )}
      {activeGroup && activeSheet && profile && (
        <SheetCncSimulation
          key={`${activeGroup.key}:${runId}:${profile.id}:${profile.controller}`}
          sheet={activeSheet}
          allSheets={activeGroup.sheets}
          activeSheetIndex={activeSheetIndex}
          onSheetIndexChange={setSheetIndex}
          profile={profile}
          unplacedCount={activeGroup.unplaced}
          nestingRunning={nestProgress.running}
          clampAxis={activeGroup.clampAxis ?? clampAxis}
          margin={cncMargin}
          partClearance={settings.partClearance}
          settings={settings}
          setSettings={setSettings}
          groupKey={activeGroup.key}
          focusPartIndex={partTarget?.groupKey === activeGroup.key && partTarget.sheetIndex === activeSheetIndex ? partTarget.partIndex : null}
          startNodePreferences={startNodePreferences}
          onRememberStartNode={(key, node) => setStartNodePreferences((current) => ({ ...current, [key]: node }))}
        />
      )}
      {!nestProgress.running && (!activeGroup || !activeSheet) && !nestError && (
        <div className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/[0.04] p-4 text-[11px] text-amber-100">
          {profile ? "No nested sheet is available for this project." : "Add a CNC machine/tool profile in Settings → Workshop to simulate and export G-code."}
        </div>
      )}
      {activeGroup && activeSheet && (
        <div className="mt-3 grid gap-2 text-[10px] text-ink-300 sm:grid-cols-4">
          <span>Sheet: <b className="text-ink-100">{activeSheet.sheetW} × {activeSheet.sheetH} × {activeSheet.thickness} mm</b></span>
          <span>Boards on sheet: <b className="text-ink-100">{activeSheet.placed.length}</b></span>
          <span>Utilization: <b className="text-amber-200">{(activeSheet.util * 100).toFixed(1)}%</b></span>
          <span>Unplaced in group: <b className={activeGroup.unplaced ? "text-red-300" : "text-emerald-300"}>{activeGroup.unplaced}</b></span>
        </div>
      )}
      <p className="mt-3 text-[9px] leading-relaxed text-amber-100/65">
        CNC nesting matches the origin-packed placements and sheet sizes in the Nesting tab. Parts start at the selected origin-side clearance; usable rectangular offcuts are kept together for reuse. Each standard drawer side uses its selected slide type's nominal length and slide-groove axis, carried through part and nesting rotations, so grooves may look horizontal on some boards and vertical on others while still following their own slider. Export is blocked if the full 6mm T3 cutter envelope would leave the sheet or cut a neighboring part. Saved part geometry and Nesting/DXF remain unchanged. Keep at least {NEST_ORIGIN_EDGE_CLEARANCE}mm on one selected X0- or Y0-side edge for T5 clamp holes; the other three edges need only {NEST_OTHER_EDGE_CLEARANCE}mm or the configured sheet margin. Verify the sheet seal, screw locations, tooling, stock, spindle RPM, and work origin before air-running the Syntec program. This is not a certified 3D machine simulator.
      </p>
    </div>
  );
}

function SheetCncSimulation({
  sheet,
  allSheets,
  activeSheetIndex,
  onSheetIndexChange,
  profile,
  unplacedCount,
  nestingRunning,
  clampAxis,
  margin,
  partClearance,
  settings,
  setSettings,
  groupKey,
  focusPartIndex,
  startNodePreferences,
  onRememberStartNode,
}: {
  sheet: Sheet;
  allSheets: Sheet[];
  activeSheetIndex: number;
  onSheetIndexChange: (index: number) => void;
  profile: NonNullable<Settings["machineProfiles"]>[number];
  unplacedCount: number;
  nestingRunning: boolean;
  clampAxis: "X" | "Y";
  margin: number;
  partClearance: number;
  settings: Settings;
  setSettings: (settings: Settings) => void;
  groupKey: string;
  focusPartIndex: number | null;
  startNodePreferences: Record<string, number>;
  onRememberStartNode: (key: string, node: number) => void;
}) {
  const [safeZ, setSafeZ] = useState(() => settings.cncSimulation.safeZ > sheet.thickness
    ? settings.cncSimulation.safeZ
    : Math.max(DEFAULT_SETTINGS.cncSimulation.safeZ, sheet.thickness + 1));
  const [origin, setOrigin] = useState<WorkOrigin>(settings.cncSimulation.origin);
  const [screwHolesEnabled, setScrewHolesEnabled] = useState(true);
  const screwHoleDepth = ATC_T5_CLAMP_HOLE_DEPTH;
  const [screwDrillVerified, setScrewDrillVerified] = useState(true);
  const [grooveDepth, setGrooveDepth] = useState(settings.cncSimulation.grooveDepth);
  const [tabCount, setTabCount] = useState(settings.cncSimulation.tabCount);
  const [tabWidth, setTabWidth] = useState(settings.cncSimulation.tabWidth);
  const [tabThickness, setTabThickness] = useState(settings.cncSimulation.tabThickness);
  const [partOrderBySheet, setPartOrderBySheet] = useState<Record<number, number[]>>({});
  const [layoutBySheet, setLayoutBySheet] = useState<Record<number, Record<number, { x: number; y: number }>>>({});
  const partLayout = layoutBySheet[sheet.index] ?? {};
  const placedSheet = useMemo(() => ({
    ...sheet,
    placed: sheet.placed.map((placed, index) => partLayout[index] ? { ...placed, ...partLayout[index] } : placed),
  }), [sheet, partLayout]);
  const screwHoles = useMemo(() => screwHolesEnabled
    ? cncSheetClampHoleLocations(placedSheet, margin, 5, Math.max(5, partClearance), origin, clampAxis).map(([x, y]) => ({
      x, y, diameter: 5, depth: screwHoleDepth, toolNumber: 5,
    }))
    : [], [screwHolesEnabled, placedSheet, margin, partClearance, origin, clampAxis, screwHoleDepth]);
  const defaultPartOrder = useMemo(
    () => cncSheetPartOrder(placedSheet, screwHoles.map((hole) => [hole.x, hole.y]), margin),
    [placedSheet, screwHoles, margin],
  );
  const partOrder = partOrderBySheet[sheet.index] ?? defaultPartOrder;
  const defaultStartNodes = useMemo(
    () => cncSheetDefaultStartNodes(placedSheet, profile, margin, partOrder),
    [placedSheet, profile, margin, partOrder],
  );
  const lastPartIndex = partOrder.at(-1);
  const startNodesByPart = useMemo(() => Object.fromEntries(placedSheet.placed.map((placed, index) => [
    index,
    index === lastPartIndex
      ? defaultStartNodes[index] ?? 0
      : startNodePreferences[`${groupKey}:${partStartPreferenceKey(placed.part)}`] ??
        startNodePreferences[`${groupKey}:similar:${partStartSimilarityPreferenceKey(placed.part)}`] ??
        defaultStartNodes[index] ?? 0,
  ])), [placedSheet, groupKey, startNodePreferences, defaultStartNodes, lastPartIndex]);
  const cutSequenceByPart = useMemo(
    () => new Map(partOrder.map((partIndex, orderIndex) => [partIndex, orderIndex + 1])),
    [partOrder],
  );
  const cncProfile = profile;
  const [spindleRpm, setSpindleRpm] = useState(profile.spindleSpeed);
  const [rpmVerified, setRpmVerified] = useState(profile.spindleSpeedConfigured);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(settings.cncSimulation.playbackSpeed);
  const [zoom, setZoom] = useState(1);
  const [fullSheetOpen, setFullSheetOpen] = useState(false);
  const [fullSheetZoom, setFullSheetZoom] = useState(1);
  const sheetSvgRef = useRef<SVGSVGElement>(null);
  const fullSheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sheet = sheetSvgRef.current;
    if (!sheet) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setZoom((value) => Math.min(4, Math.max(0.4, Number((value * (event.deltaY < 0 ? 1.1 : 1 / 1.1)).toFixed(2)))));
    };
    sheet.addEventListener("wheel", onWheel, { passive: false });
    return () => sheet.removeEventListener("wheel", onWheel);
  }, []);
  const [focusBoard, setFocusBoard] = useState<number | null>(null);
  useEffect(() => {
    setFocusBoard(focusPartIndex);
  }, [sheet.index, focusPartIndex]);
  const [showToolEnvelope, setShowToolEnvelope] = useState(settings.cncSimulation.showToolEnvelope);
  const [showTabMarkers, setShowTabMarkers] = useState(settings.cncSimulation.showTabMarkers);
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [codeSearch, setCodeSearch] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [toolFilter, setToolFilter] = useState<number | "all">("all");
  const [visibleKinds, setVisibleKinds] = useState<Record<Toolpath["kind"], boolean>>({
    profile: true,
    cutout: true,
    hole: true,
    groove: true,
  });
  const [placementMessage, setPlacementMessage] = useState("");
  const [batchExportMessage, setBatchExportMessage] = useState("");
  const [batchAcknowledged, setBatchAcknowledged] = useState(false);
  useEffect(() => {
    if (!Number.isFinite(safeZ) || safeZ <= sheet.thickness) {
      setSafeZ(Math.max(DEFAULT_SETTINGS.cncSimulation.safeZ, sheet.thickness + 1));
      setAcknowledged(false);
      setBatchAcknowledged(false);
    }
  }, [safeZ, sheet.thickness]);
  const dragState = useRef<{ index: number; pointerId: number; clientX: number; clientY: number; x: number; y: number; moved: boolean } | null>(null);
  const profileSignature = JSON.stringify(profile);
  const paths = useMemo(() => generateCncSheetToolpaths(placedSheet, profile, margin, grooveDepth, partOrder, startNodesByPart, screwHoles), [placedSheet, profile, margin, grooveDepth, partOrder, startNodesByPart, screwHoles]);
  const toolNumbers = [...new Set(paths.map((path) => path.toolNumber))].sort((a, b) => a - b);
  const invalidPaths = paths.filter((path) => !hasRenderableToolpath(path));
  const visiblePaths = paths.filter((path) => hasRenderableToolpath(path)).filter((path) => {
    const ownerIndex = Number(path.id.match(/^part-(\d+)-/)?.[1] ?? 0) - 1;
    return visibleKinds[path.kind] && (path.id.startsWith("sheet-screw-hole-") || focusBoard === null || ownerIndex === focusBoard) &&
      (toolFilter === "all" || path.toolNumber === toolFilter);
  });
  const simulationPaths = visiblePaths;
  const setup: ToolpathSetup = {
    stockWidth: placedSheet.sheetW,
    stockHeight: placedSheet.sheetH,
    stockThickness: placedSheet.thickness,
    safeZ,
    origin,
    clamps: [],
  };
  const configuredProfile = {
    ...cncProfile,
    spindleSpeed: spindleRpm,
    spindleSpeedConfigured: rpmVerified,
    tools: cncProfile.tools.map((tool) => ({ ...tool, spindleSpeed: spindleRpm })),
  };
  const postController: CncController = "syntec-atc";
  const postProfile = { ...configuredProfile, controller: postController };
  const options = {
    grooveDepth, tabCount, tabWidth, tabThickness, sheetMargin: margin, partOrder,
    startNodesByPart,
    screwHoles,
    requireClampHoles: screwHolesEnabled,
    screwHolePartClearance: Math.max(5, partClearance),
  };
  const generatedCnc = generateCncSheetProgram(placedSheet, postProfile, setup, options, unplacedCount);
  const screwToolIssues = screwHolesEnabled && !screwDrillVerified
    ? ["Confirm T5 is physically installed as the Ø5mm screw drill before exporting."]
    : [];
  const cnc = nestingRunning
    ? { program: "", issues: ["Nesting is recalculating; wait for the sheet layout to finish before exporting."] }
    : invalidPaths.length
    ? { program: "", issues: [...generatedCnc.issues, `Backplot blocked: invalid geometry in ${invalidPaths.map((path) => path.id).join(", ")}.`] }
    : screwToolIssues.length
    ? { program: "", issues: [...new Set([...generatedCnc.issues, ...screwToolIssues])] }
    : generatedCnc;
  const startPoint: [number, number] = [origin.includes("right") ? sheet.sheetW : 0, origin.includes("top") ? sheet.sheetH : 0];
  const simulationPassCounts = simulationPaths.map((path) => toolpathPassCount(path, placedSheet, grooveDepth, cncProfile));
  const backplot = buildBackplot(simulationPaths, progress, startPoint, simulationPassCounts, origin);
  const toolPosition = backplot.position;
  const activeOperation = simulationPaths[backplot.activeOperationIndex] ?? null;
  const cutTool = cncProfile.tools.find((tool) => tool.toolNumber === cncProfile.activeCutToolNumber);
  const activeTool = activeOperation
    ? cncProfile.tools.find((tool) => tool.toolNumber === activeOperation.toolNumber)
    : cutTool;
  const displayWidthScale = 2.5;
  const scale = Math.min(560 / sheet.sheetH, 900 / sheet.sheetW);
  const sheetX = (1400 - sheet.sheetH * scale * displayWidthScale) / 2;
  const sheetY = (1000 - sheet.sheetW * scale) / 2;
  const sx = (y: number) => sheetX + y * scale * displayWidthScale;
  const sy = (x: number) => sheetY + (sheet.sheetW - x) * scale;
  const originX = sx(origin.includes("top") ? sheet.sheetH : 0);
  const originY = sy(origin.includes("right") ? sheet.sheetW : 0);
  const totalCutLength = visiblePaths.reduce((sum, path) => sum + pathLength(path), 0);
  const totalPasses = simulationPassCounts.reduce((sum, count) => sum + count, 0);
  const canEstimateCutTime = simulationPaths.length > 0 && simulationPaths.every((path, index) => {
    const tool = profile.tools.find((candidate) => candidate.toolNumber === path.toolNumber);
    return tool && Number.isFinite(tool.feedRate) && tool.feedRate > 0 && simulationPassCounts[index] > 0;
  });
  const estimatedCutSeconds = canEstimateCutTime ? simulationPaths.reduce((sum, path, index) => {
    const tool = profile.tools.find((candidate) => candidate.toolNumber === path.toolNumber)!;
    return sum + (pathLength(path) * simulationPassCounts[index] / tool.feedRate) * 60;
  }, 0) : null;
  const usedTools = [...new Set(simulationPaths.map((path) => path.toolNumber))].sort((a, b) => a - b);
  const operationAt = (index: number) => {
    const targetProgress = backplot.operationProgress[index];
    if (targetProgress != null) {
      setPlaying(false);
      setProgress(targetProgress);
    }
  };
  const stepLine = (direction: -1 | 1) => {
    const targetLine = direction > 0
      ? backplot.completedLineCount
      : backplot.completedLineCount - 2;
    setPlaying(false);
    setProgress(targetLine >= 0 ? backplot.lineProgress[targetLine] ?? 100 : 0);
  };
  const copyProgram = async () => {
    try {
      await navigator.clipboard.writeText(cnc.program);
      setCopyMessage("Program copied to clipboard.");
    } catch (error) {
      setCopyMessage(`Copy failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  const codeLines = cnc.program.split(/\r?\n/);
  const matchingCodeLines = codeLines
    .map((text, index) => ({ text, index }))
    .filter(({ text }) => !codeSearch.trim() || text.toLowerCase().includes(codeSearch.trim().toLowerCase()));
  const tabMarkers = showTabMarkers && tabCount > 0
    ? visiblePaths.filter((path) => path.closed && path.kind !== "hole").flatMap((path) => {
      const points = toolpathPoints(path);
      const length = pathLength(path);
      const markerCount = Math.min(24, Math.max(0, Math.floor(tabCount)));
      return Array.from({ length: markerCount }, (_, index) => ({
        id: `${path.id}-tab-${index + 1}`,
        point: pointAtDistance(points, ((index + 0.5) * length) / markerCount),
      }));
    })
    : [];
  const field = (label: string, value: number, onChange: (value: number) => void, min = 0.1, step = 1) => (
    <label className="text-[9.5px] text-ink-400">{label}
      <input className="inp mt-1 !py-1 text-[10px]" type="number" min={min} step={step} value={value}
        onChange={(event) => { onChange(event.target.value === "" ? 0 : Number(event.target.value)); setAcknowledged(false); setBatchAcknowledged(false); }} />
    </label>
  );
  const movePart = (index: number, offset: -1 | 1) => {
    setPartOrderBySheet((allOrders) => {
      const current = allOrders[sheet.index] ?? defaultPartOrder;
      const position = current.indexOf(index);
      const target = position + offset;
      if (position < 0 || target < 0 || target >= current.length) return allOrders;
      const next = [...current];
      [next[position], next[target]] = [next[target], next[position]];
      return { ...allOrders, [sheet.index]: next };
    });
    setAcknowledged(false);
    setBatchAcknowledged(false);
    setProgress(0);
    setPlaying(false);
  };
  const restoreNestOrder = () => {
    setPartOrderBySheet((current) => {
      const next = { ...current };
      delete next[sheet.index];
      return next;
    });
    setAcknowledged(false);
    setBatchAcknowledged(false);
    setProgress(0);
    setPlaying(false);
  };
  const setPartStartNode = (partIndex: number, nodeIndex: number) => {
    const placed = placedSheet.placed[partIndex];
    if (!placed) return;
    onRememberStartNode(`${groupKey}:${partStartPreferenceKey(placed.part)}`, nodeIndex);
    onRememberStartNode(`${groupKey}:similar:${partStartSimilarityPreferenceKey(placed.part)}`, nodeIndex);
    setAcknowledged(false);
    setBatchAcknowledged(false);
    setProgress(0);
    setPlaying(false);
  };
  const setPartPlacement = (partIndex: number, x: number, y: number) => {
    if (!canMoveCncPart(placedSheet, partIndex, x, y, margin, partClearance, origin, clampAxis)) {
      setPlacementMessage("That position is outside the sheet or overlaps another part. Placement unchanged.");
      return false;
    }
    setLayoutBySheet((current) => ({
      ...current,
      [sheet.index]: { ...(current[sheet.index] ?? {}), [partIndex]: { x, y } },
    }));
    setPlacementMessage("");
    setAcknowledged(false);
    setBatchAcknowledged(false);
    setProgress(0);
    setPlaying(false);
    return true;
  };
  const restoreNestLayout = () => {
    setLayoutBySheet((current) => {
      const next = { ...current };
      delete next[sheet.index];
      return next;
    });
    setPlacementMessage("Restored the original origin-packed nesting positions.");
    setAcknowledged(false);
    setBatchAcknowledged(false);
    setProgress(0);
    setPlaying(false);
  };
  const beginPartDrag = (event: PointerEventType<SVGGElement>, partIndex: number) => {
    const placed = placedSheet.placed[partIndex];
    dragState.current = { index: partIndex, pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, x: placed.x, y: placed.y, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const updatePartDrag = (event: PointerEventType<SVGGElement>) => {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const svg = event.currentTarget.ownerSVGElement;
    const bounds = svg?.getBoundingClientRect();
    if (!bounds || !scale) return;
    const dx = -(event.clientY - drag.clientY) * (1000 / bounds.height) / (scale * zoom);
    const dy = (event.clientX - drag.clientX) * (1400 / bounds.width) / (scale * displayWidthScale * zoom);
    if (!drag.moved && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) >= 8) {
      drag.moved = true;
      setFocusBoard(drag.index);
      setPlacementMessage("Drag the selected board. It will only move if sheet bounds and part clearance remain valid.");
    }
    if (!drag.moved) return;
    setPartPlacement(drag.index, drag.x + dx, drag.y - dy);
  };
  const endPartDrag = (event: PointerEventType<SVGGElement>) => {
    const drag = dragState.current;
    if (drag?.pointerId !== event.pointerId) return;
    dragState.current = null;
    if (!drag.moved) {
      const nextFocus = focusBoard === drag.index ? null : drag.index;
      setFocusBoard(nextFocus);
      setPlacementMessage(nextFocus === null
        ? "Showing the whole sheet."
        : `Focused board ${drag.index + 1}; click it again or show the whole sheet to return to the default view.`);
    }
  };
  const saveTabSettings = () => {
    setSettings({
      ...settings,
      cncSimulation: { safeZ, origin, grooveDepth, tabCount, tabWidth, tabThickness, playbackSpeed, showToolEnvelope, showTabMarkers },
    });
    setBatchExportMessage("CNC tab settings saved for this browser profile.");
  };
  const exportAllSheets = () => {
    if (nestingRunning) {
      setBatchExportMessage("Batch export is blocked while nesting recalculates.");
      return;
    }
    const files: { name: string; content: string }[] = [];
    const issues: string[] = [];
    const usedNames = new Set<string>();
    for (const candidate of allSheets) {
      const candidateLayout = layoutBySheet[candidate.index] ?? {};
      const candidateSheet: Sheet = {
        ...candidate,
        placed: candidate.placed.map((placed, index) => candidateLayout[index] ? { ...placed, ...candidateLayout[index] } : placed),
      };
      const candidateStarts = Object.fromEntries(candidateSheet.placed.flatMap((placed, index) => {
        const node = startNodePreferences[`${groupKey}:${partStartPreferenceKey(placed.part)}`] ??
          startNodePreferences[`${groupKey}:similar:${partStartSimilarityPreferenceKey(placed.part)}`];
        return node == null ? [] : [[index, node]];
      }));
      const candidateScrewHoles = screwHolesEnabled
        ? cncSheetClampHoleLocations(candidateSheet, margin, 5, Math.max(5, partClearance), origin, clampAxis).map(([x, y]) => ({
          x, y, diameter: 5, depth: screwHoleDepth, toolNumber: 5,
        }))
        : [];
      const candidateOrder = partOrderBySheet[candidate.index] ??
        cncSheetPartOrder(candidateSheet, candidateScrewHoles.map((hole) => [hole.x, hole.y]), margin);
      const candidateOptions = {
        ...options,
        partOrder: candidateOrder,
        startNodesByPart: candidateStarts,
        screwHoles: candidateScrewHoles,
      };
      const result = generateCncSheetProgram(
        candidateSheet,
        postProfile,
        { ...setup, stockWidth: candidate.sheetW, stockHeight: candidate.sheetH, stockThickness: candidate.thickness, clamps: [] },
        candidateOptions,
        unplacedCount,
      );
      if (result.issues.length) {
        issues.push(`Sheet ${candidate.index + 1}: ${result.issues.join(" ")}`);
        continue;
      }
      const baseName = `${sheet.material}-${sheet.thickness}mm-sheet-${candidate.index + 1}-${postController}`
        .replace(/[^\w.-]+/g, "_");
      let filename = `${baseName}${cncProgramExtension(postController)}`;
      let counter = 2;
      while (usedNames.has(filename)) filename = `${baseName}-${counter++}${cncProgramExtension(postController)}`;
      usedNames.add(filename);
      files.push({ name: filename, content: result.program });
    }
    if (issues.length) {
      setBatchExportMessage(`Export blocked: ${issues.slice(0, 3).join(" · ")}${issues.length > 3 ? ` · and ${issues.length - 3} more issue(s)` : ""}`);
      return;
    }
    if (!files.length) {
      setBatchExportMessage("No toolpaths were found on the sheets in this material group.");
      return;
    }
    try {
      files.forEach(({ name, content }) => downloadBlob(name, new Blob([content], { type: "text/plain;charset=utf-8" })));
      setBatchExportMessage(`Started ${files.length} separate CNC file downloads. If prompted, allow multiple downloads in your browser.`);
    } catch (error) {
      setBatchExportMessage(`Batch export failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  useEffect(() => {
    if (!playing) return;
    if (progress >= 100) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setProgress((value) => Math.min(100, value + 0.5 * playbackSpeed)), 35);
    return () => window.clearTimeout(timer);
  }, [playing, progress, playbackSpeed]);

  useEffect(() => {
    if (!fullSheetOpen || !sheetSvgRef.current || !fullSheetRef.current) return;
    const zoomedSvg = sheetSvgRef.current.cloneNode(true) as SVGSVGElement;
    const { width: viewWidth, height: viewHeight } = zoomedSvg.viewBox.baseVal;
    const fitSheet = () => {
      const scroller = fullSheetRef.current?.parentElement;
      if (!scroller || !viewWidth || !viewHeight) return;
      const availableWidth = Math.max(1, scroller.clientWidth - 16);
      const availableHeight = Math.max(1, scroller.clientHeight - 16);
      const fitWidth = Math.min(availableWidth / viewWidth, availableHeight / viewHeight) * viewWidth;
      zoomedSvg.style.width = `${fitWidth * fullSheetZoom}px`;
    };
    fitSheet();
    zoomedSvg.style.height = "auto";
    zoomedSvg.style.maxWidth = "none";
    fullSheetRef.current.replaceChildren(zoomedSvg);
    window.addEventListener("resize", fitSheet);
    return () => window.removeEventListener("resize", fitSheet);
  }, [fullSheetOpen, fullSheetZoom]);

  useEffect(() => {
    if (!fullSheetOpen) return;
    const sourceOverlay = sheetSvgRef.current?.querySelector("[data-simulation-overlay]");
    const previewOverlay = fullSheetRef.current?.querySelector("[data-simulation-overlay]");
    if (sourceOverlay && previewOverlay) previewOverlay.replaceWith(sourceOverlay.cloneNode(true));
  }, [fullSheetOpen, fullSheetZoom, progress]);

  useEffect(() => {
    if (!fullSheetOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullSheetOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [fullSheetOpen]);

  useEffect(() => {
    setAcknowledged(false);
    setSpindleRpm(profile.spindleSpeed);
    setRpmVerified(profile.spindleSpeedConfigured);
  }, [profileSignature]);

  const toggleKind = (kind: Toolpath["kind"]) => {
    if (kind === "profile" && !visibleKinds.profile && toolFilter !== "all") setToolFilter("all");
    setVisibleKinds((current) => ({ ...current, [kind]: !current[kind] }));
  };
  const totalOperations = simulationPaths.length;
  const currentOperationIndex = activeOperation ? backplot.activeOperationIndex + 1 : 0;
  const zoomTransform = `translate(${700 * (1 - zoom)} ${500 * (1 - zoom)}) scale(${zoom})`;

  return (
    <section className="mt-4 rounded-xl border border-white/[0.07] bg-[#090e16] p-3" aria-label="Full sheet CNC simulation">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
        <div>
          <div className="text-[12px] font-semibold text-ink-100">{sheet.material.toUpperCase()} · {sheet.thickness}mm · Sheet {sheet.index + 1}</div>
          <span className="text-[9px] text-ink-400">{profile.name} · output post: {cncProgramFormatLabel(postController)}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-md border border-white/[0.07] bg-white/[0.025] px-2 py-1 text-[9px] text-ink-300">{sheet.placed.length} boards</span>
          <span className="rounded-md border border-amber-400/20 bg-amber-400/[0.05] px-2 py-1 text-[9px] text-amber-200">{(sheet.util * 100).toFixed(1)}% used</span>
          <span className={`rounded-md border px-2 py-1 text-[9px] ${cnc.issues.length ? "border-red-400/20 bg-red-400/[0.05] text-red-200" : "border-emerald-400/20 bg-emerald-400/[0.05] text-emerald-200"}`}>
            {cnc.issues.length ? `${cnc.issues.length} checks blocked` : "Ready to review"}
          </span>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {field("Safe Z (mm)", safeZ, setSafeZ, sheet.thickness + 0.1, 0.1)}
        <label className="text-[9.5px] text-ink-400">Actual spindle RPM
          <input className="inp mt-1 !py-1 text-[10px]" type="number" min="1" step="100" value={spindleRpm}
            onChange={(event) => {
              setSpindleRpm(event.target.value === "" ? 0 : Number(event.target.value));
              setRpmVerified(false);
              setAcknowledged(false);
              setBatchAcknowledged(false);
            }} />
        </label>
        {field("Groove depth (mm)", grooveDepth, setGrooveDepth)}
        {field("Tabs / contour", tabCount, setTabCount, 2)}
        {field("Tab width (mm)", tabWidth, setTabWidth)}
        {field("Tab thickness (mm)", tabThickness, setTabThickness)}
        <label className="text-[9.5px] text-ink-400">Work origin
          <select className="inp mt-1 !py-1 text-[10px]" value={origin} onChange={(event) => { setOrigin(event.target.value as WorkOrigin); setAcknowledged(false); setBatchAcknowledged(false); }}>
            <option value="bottom-left">Bottom left</option><option value="bottom-right">Bottom right</option>
            <option value="top-left">Top left</option><option value="top-right">Top right</option>
          </select>
        </label>
      </div>
      <p className="mt-1 text-[8.5px] text-ink-500">Safe Z defaults to 50mm and must be above this sheet&apos;s {sheet.thickness}mm thickness. Adjust it as needed, then save CNC tab settings.</p>
      {profile.operationToolingId === ATC_OPERATION_TOOLING_RULES_ID && (
        <p className="mt-2 rounded-md border border-cyan-400/15 bg-cyan-400/[0.035] px-2.5 py-2 text-[9px] text-cyan-100/85">
          Tool assignment: T3 linear-clears grooves to 8 mm; T4 cuts profiles, slots drawer grooves to 10 mm, and area-clears shelf/drawer holes to 12 mm; T5 is reserved for Ø5 mm sheet-clamping holes at 6 mm depth. Set feed, plunge, and step-down from verified machine data in Settings → Workshop.
        </p>
      )}
      <label className="mt-2 flex items-start gap-2 text-[9px] leading-relaxed text-amber-100/85">
        <input type="checkbox" className="chk mt-0.5 !h-3 !w-3" checked={rpmVerified}
          disabled={!Number.isFinite(spindleRpm) || spindleRpm <= 0}
          onChange={(event) => { setRpmVerified(event.target.checked); setAcknowledged(false); setBatchAcknowledged(false); }} />
        I verified this RPM against the actual machine/controller setup. Do not use an assumed value.
      </label>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/[0.06] bg-black/10 px-2.5 py-2">
        <span className="text-[9px] text-ink-400">Save safe Z, origin, groove depth, tabs, playback speed, and display toggles as CNC tab defaults.</span>
        <Btn size="sm" variant="ghost" onClick={saveTabSettings}>Save CNC tab settings</Btn>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[9.5px] text-ink-400">
        <span>Edge offsets: {NEST_ORIGIN_EDGE_CLEARANCE}mm on one X0/Y0 edge; {NEST_OTHER_EDGE_CLEARANCE}mm or configured margin on the other three · Nest strategy: {sheet.strategy}</span>
      </div>
      <div className="mt-2 grid gap-2 rounded-md border border-white/[0.06] bg-black/10 p-2 sm:grid-cols-[minmax(0,1fr)_180px]">
        <label className="flex items-start gap-2 text-[9px] leading-relaxed text-cyan-100/85">
          <input type="checkbox" className="chk mt-0.5 !h-3 !w-3" checked={screwHolesEnabled}
            onChange={(event) => { setScrewHolesEnabled(event.target.checked); setAcknowledged(false); setBatchAcknowledged(false); }} />
          Add at least 3 Ø5mm T5 clamping holes along one X0/Y0 edge near the last-cut part (more where they fit; red markers; fixed depth: {ATC_T5_CLAMP_HOLE_DEPTH}mm; no spoilboard penetration).
        </label>
        {screwHolesEnabled && (
          <label className="sm:col-span-2 flex items-start gap-2 text-[9px] leading-relaxed text-amber-100/85">
            <input type="checkbox" className="chk mt-0.5 !h-3 !w-3" checked={screwDrillVerified}
              onChange={(event) => { setScrewDrillVerified(event.target.checked); setAcknowledged(false); setBatchAcknowledged(false); }} />
            I physically verified T5 is installed as the Ø5mm drill. The source TDB calls T5 an end mill; export stays blocked until this machine-specific drill assignment is confirmed and T5 feed/step-down are configured.
          </label>
        )}
      </div>
      <div className="mt-3 grid gap-2 rounded-lg border border-white/[0.06] bg-black/10 p-2 sm:grid-cols-[minmax(0,1fr)_120px_120px_auto] sm:items-end">
        <label className="text-[9px] text-ink-400">Rearrange part · drag on sheet or edit position
          <select className="inp mt-1 !py-1 text-[10px]" value={focusBoard ?? 0}
            onChange={(event) => setFocusBoard(Number(event.target.value))} aria-label="Select part to rearrange">
            {placedSheet.placed.map((placed, index) => <option key={`${placed.part.name}-${index}`} value={index}>{placed.part.name}</option>)}
          </select>
        </label>
        {(() => {
          const selected = placedSheet.placed[focusBoard ?? 0];
          return (
            <>
              <label className="text-[9px] text-ink-400">X position (mm)
                <input className="inp mt-1 !py-1 text-[10px]" type="number" step="0.1" value={selected?.x ?? 0}
                  onChange={(event) => setPartPlacement(focusBoard ?? 0, Number(event.target.value), selected?.y ?? 0)} />
              </label>
              <label className="text-[9px] text-ink-400">Y position (mm)
                <input className="inp mt-1 !py-1 text-[10px]" type="number" step="0.1" value={selected?.y ?? 0}
                  onChange={(event) => setPartPlacement(focusBoard ?? 0, selected?.x ?? 0, Number(event.target.value))} />
              </label>
              <Btn size="sm" variant="ghost" onClick={restoreNestLayout}>Restore nesting</Btn>
            </>
          );
        })()}
      </div>
      {placementMessage && <p className="mt-1 text-[9px] text-cyan-100/80" role="status">{placementMessage}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-t-lg border border-white/[0.06] bg-[#0b111b] px-2 py-1.5">
        <div className="flex flex-wrap gap-1">
          {Object.entries(PATH_COLORS).map(([kind, color]) => (
            <button type="button" key={kind} aria-pressed={visibleKinds[kind as Toolpath["kind"]]}
              onClick={() => toggleKind(kind as Toolpath["kind"])}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[9px] capitalize transition-colors ${visibleKinds[kind as Toolpath["kind"]] ? "border-white/[0.08] bg-white/[0.035] text-ink-200" : "border-white/[0.04] text-ink-500"}`}>
              <i className="inline-block w-3 border-t-2" style={{ borderColor: color }} />{kind === "profile" ? "Profile paths" : kind}
            </button>
          ))}
          <button type="button" aria-pressed={focusBoard !== null}
            onClick={() => setFocusBoard(null)}
            className={`rounded-md border px-2 py-1 text-[9px] transition-colors ${focusBoard !== null ? "border-cyan-400/25 bg-cyan-400/[0.08] text-cyan-200" : "border-white/[0.08] text-ink-300"}`}>
            {focusBoard === null ? "Whole sheet (default)" : "Show whole sheet"}
          </button>
          <button type="button" onClick={() => setVisibleKinds({ profile: true, cutout: true, hole: true, groove: true })}
            className="rounded-md border border-white/[0.08] px-2 py-1 text-[9px] text-ink-300">Show all paths</button>
          <label className="flex items-center gap-1 text-[9px] text-ink-400">
            Tool
            <select className="inp !w-auto !py-1 text-[9px]" value={toolFilter}
              onChange={(event) => setToolFilter(event.target.value === "all" ? "all" : Number(event.target.value))}
              aria-label="Filter by CNC tool">
              <option value="all">All</option>
              {toolNumbers.map((tool) => <option key={tool} value={tool}>T{tool}</option>)}
            </select>
          </label>
        </div>
        <div className="flex items-center gap-1">
          <Btn size="sm" variant="ghost" title="Previous sheet" disabled={activeSheetIndex <= 0} onClick={() => onSheetIndexChange(Math.max(0, activeSheetIndex - 1))}><ChevronLeft size={14} /></Btn>
          <div className="min-w-[90px] text-center font-mono text-[10px] text-ink-200">
            Sheet {activeSheetIndex + 1} / {allSheets.length}
          </div>
          <Btn size="sm" variant="ghost" title="Next sheet" disabled={activeSheetIndex >= allSheets.length - 1} onClick={() => onSheetIndexChange(Math.min(allSheets.length - 1, activeSheetIndex + 1))}><ChevronRight size={14} /></Btn>
          <Btn size="sm" variant="ghost" title="Zoom out" ariaLabel="Zoom out" disabled={zoom <= 0.4} onClick={() => setZoom((value) => Math.max(0.4, Number((value - 0.15).toFixed(2))))}><Minus size={13} /></Btn>
          <span className="min-w-[34px] text-center font-mono text-[9px] text-ink-300">{Math.round(zoom * 100)}%</span>
          <Btn size="sm" variant="ghost" title="Zoom in" ariaLabel="Zoom in" disabled={zoom >= 4} onClick={() => setZoom((value) => Math.min(4, Number((value + 0.15).toFixed(2))))}><ZoomIn size={13} /></Btn>
          <input
            type="range"
            min={40}
            max={400}
            step={5}
            value={Math.round(zoom * 100)}
            onChange={(event) => setZoom(Number(event.target.value) / 100)}
            className="h-1 w-16 cursor-pointer accent-amber-400"
            aria-label="CNC simulation zoom"
            title="Adjust simulation zoom"
          />
          <Btn size="sm" variant="ghost" title="Fit sheet" ariaLabel="Fit sheet" onClick={() => setZoom(1)}><Maximize2 size={12} /></Btn>
          <Btn size="sm" variant="ghost" title="Magnify full sheet" onClick={() => { setPlaying(false); setFullSheetZoom(1); setFullSheetOpen(true); }}><Eye size={12} /> Full sheet</Btn>
        </div>
      </div>
      <p className="px-2 py-1 text-[9px] text-ink-400">
        Portrait sheet view · visual sheet width is stretched 2.5×; X increases upward and Y to the right. White edges are part boundaries; red paths are holes/slots and orange paths are profiles. Green dashed lines are rapid moves in air. Display scaling does not change dimensions, coordinates, or G-code.
      </p>
      <svg
        ref={sheetSvgRef}
        viewBox="0 0 1400 1000"
        className="mx-auto block h-auto w-full max-w-[min(1400px,90vw)] rounded-b-lg border-x border-b border-white/[0.06] bg-[#060a10]"
        role="img"
        aria-label={`Portrait toolpath simulation for sheet ${sheet.index + 1}, visually widened 2.5 times; X increases upward, Y increases rightward`}
      >
        <defs><marker id="start-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5 Z" fill={PATH_COLORS.profile} /></marker></defs>
        <g transform={zoomTransform}>
        <rect x={sheetX} y={sheetY} width={sheet.sheetH * scale * displayWidthScale} height={sheet.sheetW * scale} fill="#162233" stroke="#94a3b8" strokeWidth="1.5" />
        <text x={sheetX + 6} y={sheetY - 6} fill="#94a3b8" fontSize="8">{sheet.sheetH} × {sheet.sheetW} mm · portrait view</text>
        {placedSheet.placed.map((placed, index) => {
          const outline = outlineForSheet(placed, margin);
          const polygon = outline.map(([x, y]) => `${sx(y)},${sy(x)}`).join(" ");
          const isFocused = focusBoard === null || focusBoard === index;
          const cutSequence = cutSequenceByPart.get(index) ?? index + 1;
          const centerX = sx(placed.y + margin + placed.h / 2);
          const centerY = sy(placed.x + margin + placed.w / 2);
          const badgeWidth = Math.max(19, String(cutSequence).length * 7 + 7);
          const visualBoardWidth = placed.h * scale * displayWidthScale;
          const visualBoardHeight = placed.w * scale;
          return (
            <g key={`${placed.part.name}-${index}`} role="button" tabIndex={0} aria-label={`Toggle focus for board ${index + 1}: ${placed.part.name}`}
              onPointerDown={(event) => beginPartDrag(event, index)}
              onPointerMove={updatePartDrag}
              onPointerUp={endPartDrag}
              onPointerCancel={endPartDrag}
              onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setFocusBoard((current) => current === index ? null : index); } }}
              style={{ cursor: "grab", touchAction: "none" }}>
              <polygon points={polygon} fill={focusBoard === index ? "#334155" : "#17212e"} fillOpacity={focusBoard === index ? 0.46 : 0.28}
                stroke="#f8fafc" strokeWidth={focusBoard === index ? "2.2" : "1.7"} opacity={isFocused ? 1 : 0.35} />
              <title>{`Cut ${cutSequence} · ${placed.part.name} · ${placed.w} × ${placed.h}mm`}</title>
              <g pointerEvents="none" opacity={isFocused ? 1 : 0.35}>
                <rect x={centerX - badgeWidth / 2} y={centerY - 17} width={badgeWidth} height="16" rx="4" fill="#111827" stroke="#fbbf24" strokeWidth="1" />
                <text x={centerX} y={centerY - 6} fill="#fcd34d" fontSize="9" fontWeight="700" textAnchor="middle">
                  {String(cutSequence).padStart(2, "0")}
                </text>
              </g>
              {visualBoardWidth >= 70 && visualBoardHeight >= 24 && (
                <text x={centerX} y={centerY + 10} fill={isFocused ? "#f8fafc" : "#8390a3"} fontSize="9" fontWeight="600" textAnchor="middle" pointerEvents="none">
                  {placed.part.name.slice(0, Math.max(4, Math.floor(visualBoardWidth / 6)))}
                </text>
              )}
            </g>
          );
        })}
        {visiblePaths.map((path) => {
          const isSheetClampHole = path.id.startsWith("sheet-screw-hole-");
          const color = isSheetClampHole ? "#ef4444" : PATH_COLORS[path.kind];
          const ownerIndex = Number(path.id.match(/^part-(\d+)-/)?.[1] ?? 0) - 1;
          const dimmed = !isSheetClampHole && focusBoard !== null && focusBoard !== ownerIndex;
          const pathTransform = `matrix(${scale * displayWidthScale} 0 0 ${-scale} ${sheetX} ${sheetY + sheet.sheetW * scale})`;
          if (path.center && path.radius === 0) {
            return (
              <g key={path.id} transform={pathTransform} opacity={dimmed ? 0.12 : 0.95}>
                {showToolEnvelope && <circle cx={path.center[1]} cy={path.center[0]} r={path.toolDiameter / 2 + 0.8}
                  fill={CUT_SWEEP_COLOR} fillOpacity="0.22" stroke="#86efac" strokeWidth="0.35" />}
                <circle cx={path.center[1]} cy={path.center[0]} r={showToolEnvelope ? path.toolDiameter / 2 : 1.2 / scale}
                  fill={color} fillOpacity="0.92" stroke={color} strokeWidth={showToolEnvelope ? 0.45 : 1.2}>
                  <title>{`${isSheetClampHole ? "T5 sheet clamp hole" : `T${path.toolNumber} ${path.kind}`} · ${path.id} · X${path.center[0].toFixed(2)} Y${path.center[1].toFixed(2)} mm`}</title>
                </circle>
              </g>
            );
          }
          if (path.center && path.radius != null && path.radius > 0) {
            return (
              <g key={path.id} transform={pathTransform} opacity={dimmed ? 0.12 : 0.9}>
                {showToolEnvelope && <circle cx={path.center[1]} cy={path.center[0]} r={path.radius + path.toolDiameter / 2}
                  fill="none" stroke={CUT_SWEEP_COLOR} strokeOpacity="0.3" strokeWidth={path.toolDiameter} />}
                <circle cx={path.center[1]} cy={path.center[0]} r={path.radius}
                  fill="none" stroke={color} strokeWidth={showToolEnvelope ? "0.7" : 1.2 / scale}>
                  <title>T{path.toolNumber} {path.kind} · {path.id}</title>
                </circle>
              </g>
            );
          }
          const points = toolpathPoints(path);
          if (showToolEnvelope && points.length > 1) {
            return (
              <g key={path.id} transform={pathTransform}
                opacity={dimmed ? 0.12 : 0.9}>
                <polyline points={points.map(([x, y]) => `${y},${x}`).join(" ")}
                  fill="none" stroke={CUT_SWEEP_COLOR} strokeOpacity="0.2" strokeWidth={path.toolDiameter} strokeLinejoin="round" strokeLinecap="round" />
                <polyline points={points.map(([x, y]) => `${y},${x}`).join(" ")}
                  fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
                  <title>T{path.toolNumber} {path.kind} · {path.id}</title>
                </polyline>
              </g>
            );
          }
          return <polyline key={path.id} points={points.map(([x, y]) => `${sx(y)},${sy(x)}`).join(" ")}
            fill="none" stroke={color} strokeWidth="1.5" opacity={dimmed ? 0.12 : 0.9} strokeLinejoin="round" strokeLinecap="round"><title>T{path.toolNumber} {path.kind} · {path.id}</title></polyline>;
        })}
        {paths.filter((path) => visibleKinds.profile && path.kind === "profile" && path.points?.length && (toolFilter === "all" || path.toolNumber === toolFilter)).map((path) => {
          const ownerIndex = Number(path.id.match(/^part-(\d+)-/)?.[1] ?? 0) - 1;
          const isLastPart = ownerIndex === lastPartIndex;
          const requestedNode = startNodesByPart[ownerIndex] ?? 0;
          const points = path.closed
            ? cncProfileStartNodePoints(cncRestoreProfileStartNodePoints(path.points!, requestedNode))
            : path.points!;
          const selectedNode = ((Math.trunc(requestedNode) % points.length) + points.length) % points.length;
          const start = points[selectedNode];
          const next = points[(selectedNode + 1) % points.length] ?? start;
          const showNodes = focusBoard === ownerIndex;
          const showStart = focusBoard === null || focusBoard === ownerIndex;
          return (
            <g key={`start-${path.id}`}>
              {showStart && <>
                <line x1={sx(start[1])} y1={sy(start[0])} x2={sx(start[1] + (next[1] - start[1]) * 0.35)} y2={sy(start[0] + (next[0] - start[0]) * 0.35)}
                  stroke={PATH_COLORS.profile} strokeWidth="2" markerEnd="url(#start-arrow)" pointerEvents="none" />
                <circle cx={sx(start[1])} cy={sy(start[0])} r="5" fill={PATH_COLORS.profile} stroke="#fff7ed" strokeWidth="1.5" pointerEvents="none">
                  <title>{`Board ${ownerIndex + 1} first cut point · Node ${selectedNode + 1} · X${start[0].toFixed(2)} Y${start[1].toFixed(2)} mm`}</title>
                </circle>
                <text x={sx(start[1]) + 6} y={sy(start[0]) - 5} fill="#86efac" fontSize="7" pointerEvents="none">START</text>
              </>}
              {showNodes && points.map((point, nodeIndex) => {
                if (isLastPart && nodeIndex !== selectedNode) return null;
                return (
                  <circle key={`node-${nodeIndex}`} cx={sx(point[1])} cy={sy(point[0])}
                    r={nodeIndex === selectedNode ? 4.5 : 3.2}
                    fill={nodeIndex === selectedNode ? PATH_COLORS.profile : "#0f172a"}
                    stroke={nodeIndex === selectedNode ? "#fff7ed" : "#fbbf24"} strokeWidth="1.3"
                    className={isLastPart ? "cursor-default" : "cursor-pointer"}
                    role={isLastPart ? undefined : "button"} tabIndex={isLastPart ? -1 : 0}
                    aria-label={isLastPart ? `Final board start fixed at X0-side, far from Y0 · node ${nodeIndex + 1}` : `Set board ${ownerIndex + 1} start node ${nodeIndex + 1}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => { event.stopPropagation(); if (!isLastPart) setPartStartNode(ownerIndex, nodeIndex); }}
                    onKeyDown={(event) => { if (!isLastPart && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); event.stopPropagation(); setPartStartNode(ownerIndex, nodeIndex); } }}>
                    <title>{isLastPart
                      ? `Final board fixed start · X${point[0].toFixed(2)} Y${point[1].toFixed(2)} mm`
                      : `Node ${nodeIndex + 1} · X${point[0].toFixed(2)} Y${point[1].toFixed(2)} mm · click to use as start`}</title>
                  </circle>
                );
              })}
            </g>
          );
        })}
        {tabMarkers.map(({ id, point }) => (
          <circle key={id} cx={sx(point[1])} cy={sy(point[0])} r="3" fill="#060a10" stroke="#22d3ee" strokeWidth="1.5">
            <title>Holding tab {id.slice(id.lastIndexOf("-tab-") + 5)} · preview location only</title>
          </circle>
        ))}
        <g data-simulation-overlay>
          {backplot.completed.map((move, index) => move.points.length > 1 && (
            <polyline key={`done-${index}`} points={move.points.map(([x, y]) => `${sx(y)},${sy(x)}`).join(" ")}
              fill="none"
              stroke={move.kind === "rapid" ? RAPID_COLOR : PATH_COLORS[simulationPaths[move.operationIndex]?.kind ?? "profile"]}
              strokeWidth={move.kind === "cut" ? 2.5 : 1.8}
              strokeDasharray={move.kind === "rapid" ? "4 4" : undefined}
              strokeLinejoin="round" strokeLinecap="round" opacity={move.kind === "cut" ? 0.95 : 0.8} />
          ))}
          {backplot.activeMove && backplot.activePoints.length > 1 && (
            <polyline points={backplot.activePoints.map(([x, y]) => `${sx(y)},${sy(x)}`).join(" ")}
              fill="none"
              stroke={backplot.activeMove.kind === "rapid" ? RAPID_COLOR : PATH_COLORS[simulationPaths[backplot.activeMove.operationIndex]?.kind ?? "profile"]}
              strokeWidth={backplot.activeMove.kind === "cut" ? 3.2 : 2}
              strokeDasharray={backplot.activeMove.kind === "rapid" ? "4 4" : undefined}
              strokeLinejoin="round" strokeLinecap="round" />
          )}
          {toolPosition && <circle cx={sx(toolPosition[1])} cy={sy(toolPosition[0])} r={Math.max(3, (activeTool?.diameter ?? 4) * scale / 2)} fill="#fbbf24" stroke="#111827" strokeWidth="1.5" />}
        </g>
        <path d={`M ${originX} ${originY} l 0 ${origin.includes("right") ? 14 : -14} M ${originX} ${originY} l ${origin.includes("top") ? -14 : 14} 0`}
          stroke="#ef4444" strokeWidth="3" strokeLinecap="square" />
        <circle cx={originX} cy={originY} r="2" fill="#ef4444" />
        <text x={originX + (origin.includes("top") ? -18 : 18)} y={originY + (origin.includes("right") ? 11 : -8)}
          fill="#f87171" fontSize="7" fontWeight="700" textAnchor={origin.includes("top") ? "end" : "start"}>MACHINE ZERO</text>
        <text x={originX + (origin.includes("top") ? -18 : 18)} y={originY + (origin.includes("right") ? 20 : -17)}
          fill="#fca5a5" fontSize="7" textAnchor={origin.includes("top") ? "end" : "start"}>X0 Y0</text>
        </g>
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Btn size="sm" onClick={() => { if (progress >= 100) setProgress(0); setPlaying((value) => !value); }}>
          {playing ? <Pause size={11} /> : <Play size={11} />} {playing ? "Pause full-sheet simulation" : "Simulate full sheet"}
        </Btn>
        <Btn size="sm" variant="ghost" onClick={() => { setPlaying(false); setProgress(0); }}>Reset</Btn>
        <Btn size="sm" variant="ghost" title="Previous simulation line" aria-label="Previous simulation line"
          disabled={backplot.completedLineCount <= 0} onClick={() => stepLine(-1)}><SkipBack size={11} /> Previous line</Btn>
        <Btn size="sm" variant="ghost" title="Next simulation line" aria-label="Next simulation line"
          disabled={backplot.completedLineCount >= backplot.lineProgress.length} onClick={() => stepLine(1)}><SkipForward size={11} /> Next line</Btn>
        <span className="rounded-md border border-white/[0.06] px-2 py-1 text-[9px] text-ink-300" aria-live="polite">
          Line {backplot.completedLineCount} / {backplot.lineProgress.length}
        </span>
        <Btn size="sm" variant="ghost" title="Previous operation" disabled={currentOperationIndex <= 1} onClick={() => operationAt(Math.max(0, currentOperationIndex - 2))}><SkipBack size={11} /> Previous op</Btn>
        <Btn size="sm" variant="ghost" title="Next operation" disabled={currentOperationIndex >= totalOperations} onClick={() => operationAt(Math.min(totalOperations - 1, currentOperationIndex))}><SkipForward size={11} /> Next op</Btn>
        <label className="flex items-center gap-1.5 text-[9px] text-ink-400">
          Playback
          <select className="inp !w-auto !py-1 text-[9px]" value={playbackSpeed} onChange={(event) => setPlaybackSpeed(Number(event.target.value))} aria-label="Simulation speed">
            <option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option><option value="8">8×</option>
          </select>
        </label>
        <label className="flex min-w-[160px] flex-1 items-center gap-2 text-[9px] text-ink-400">
          Complete sheet progress
          <input className="w-full accent-amber-400" type="range" min="0" max="100" step="0.1" value={progress}
            onChange={(event) => { setPlaying(false); setProgress(Number(event.target.value)); }} aria-label="Full sheet toolpath progress" />
          {Math.round(progress)}%
        </label>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md border border-white/[0.06] bg-black/15 px-2.5 py-2 text-[9px] text-ink-400">
          Current operation <b className="ml-1 text-ink-100">{activeOperation ? `${currentOperationIndex}/${totalOperations} · ${activeOperation.kind}` : "None visible"}</b>
          {backplot.activeMove?.kind === "cut" && <span className="ml-1 text-ink-500">· pass {backplot.activePassNumber}/{simulationPassCounts[backplot.activeOperationIndex]}</span>}
        </div>
        <div className="rounded-md border border-white/[0.06] bg-black/15 px-2.5 py-2 text-[9px] text-ink-400">
          Active tool <b className="ml-1 text-cyan-200">{activeOperation ? `T${activeOperation.toolNumber} · Ø${activeOperation.toolDiameter}mm` : `T${toolNumbers.join(", T")}`}</b>
          {activeOperation?.depth != null && <span className="ml-1 text-ink-500">· depth {activeOperation.depth}mm</span>}
        </div>
        <div className="rounded-md border border-white/[0.06] bg-black/15 px-2.5 py-2 text-[9px] text-ink-400">
          Travel <b className="ml-1 text-ink-100">{(backplot.traveledDistance / 1000).toFixed(2)} / {(backplot.totalDistance / 1000).toFixed(2)} m</b>
        </div>
        <div className="rounded-md border border-white/[0.06] bg-black/15 px-2.5 py-2 font-mono text-[9px] text-ink-400">
          {toolPosition ? `X ${toolPosition[0].toFixed(1)} · Y ${toolPosition[1].toFixed(1)} mm` : "Tool position unavailable"}
          <span className="ml-1 text-ink-500">· {backplot.activeMove?.kind === "rapid" ? "rapid" : "cut"}</span>
        </div>
        <div className="rounded-md border border-white/[0.06] bg-black/15 px-2.5 py-2 text-[9px] text-ink-400">
          Path length <b className="ml-1 text-ink-100">{(totalCutLength / 1000).toFixed(2)} m</b>
          <span className="ml-1 text-ink-500">· {totalPasses} depth passes</span>
        </div>
        <div className="rounded-md border border-white/[0.06] bg-black/15 px-2.5 py-2 text-[9px] text-ink-400">
          Tools <b className="ml-1 text-ink-100">{usedTools.map((tool) => `T${tool}`).join(", ") || "none"}</b>
          <span className="ml-1 text-ink-500">· {Math.max(0, usedTools.length - 1)} changes</span>
        </div>
        <div className="rounded-md border border-white/[0.06] bg-black/15 px-2.5 py-2 text-[9px] text-ink-400">
          Estimated cutting <b className="ml-1 text-ink-100">{estimatedCutSeconds == null ? "Set feeds / step-down" : `${Math.floor(estimatedCutSeconds / 60)}m ${Math.round(estimatedCutSeconds % 60)}s`}</b>
          <span className="ml-1 text-ink-500">· excludes rapids and tool changes</span>
        </div>
        <div className="rounded-md border border-white/[0.06] bg-black/15 px-2.5 py-2 text-[9px] text-ink-400">
          Operations <b className="ml-1 text-ink-100">{totalOperations} shown · {paths.length} total</b>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={showToolEnvelope} onClick={() => setShowToolEnvelope((value) => !value)}
          className="rounded-md border border-white/[0.08] px-2 py-1 text-[9px] text-ink-300">
          {showToolEnvelope ? "Cutter envelope on" : "Centerline view"}
        </button>
        <button type="button" aria-pressed={showTabMarkers} onClick={() => setShowTabMarkers((value) => !value)}
          className="rounded-md border border-white/[0.08] px-2 py-1 text-[9px] text-ink-300">
          {showTabMarkers ? `Tab markers on · ${Math.min(24, Math.max(0, Math.floor(tabCount)))} per contour` : "Tab markers off"}
        </button>
        <span className="text-[8.5px] text-ink-500">White = part boundary · red = holes, slots and clamp holes · orange = profile · green dashed = bit moving in air · translucent green = cutter sweep · cyan = holding tabs</span>
      </div>
      <div className="mt-3 rounded-lg border border-white/[0.06] bg-black/10">
        <div className="flex items-center justify-between px-3 py-2">
          <div>
            <span className="text-[10px] font-semibold text-ink-200">Cut order · {partOrder.length} parts</span>
            <span className="ml-2 text-[9px] text-ink-500">Parts are cut farthest from X0/Y0 first; the part nearest X0/Y0 is last. Smaller parts go first when their origin distance ties. Start points follow the selected order and Y0 edge; closed profiles retain configured holding tabs on the final pass. Use the arrows to adjust the numbered order.</span>
          </div>
          <Btn size="sm" variant="ghost" onClick={restoreNestOrder}>Restore machine order</Btn>
        </div>
        <div className="max-h-44 overflow-auto border-t border-white/[0.05]">
          {partOrder.map((partIndex, orderIndex) => {
            const placed = placedSheet.placed[partIndex];
            const prefix = `part-${partIndex + 1}-`;
            const boardPaths = paths.filter((path) => path.id.startsWith(prefix));
            const toolsForBoard = [...new Set(boardPaths.map((path) => path.toolNumber))].sort((a, b) => a - b);
            const profilePath = boardPaths.find((path) => path.kind === "profile");
            const nodeCount = profilePath?.points?.length
              ? cncProfileStartNodePoints(profilePath.points).length
              : 0;
            const selectedNode = (startNodesByPart[partIndex] ?? 0) % Math.max(1, nodeCount);
            return (
              <div key={`${placed.part.name}-${partIndex}`}
                className={`grid grid-cols-[30px_minmax(0,1fr)_auto_auto] items-center gap-2 border-t border-white/[0.04] px-3 py-1.5 first:border-0 ${focusBoard === partIndex ? "bg-cyan-400/[0.07]" : "hover:bg-white/[0.025]"}`}>
                <span className="font-mono text-[9px] text-amber-300">{String(orderIndex + 1).padStart(2, "0")}</span>
                <button type="button" onClick={() => setFocusBoard((current) => current === partIndex ? null : partIndex)}
                  aria-pressed={focusBoard === partIndex} className="min-w-0 text-left">
                <span className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="block truncate text-[9.5px] font-medium text-ink-200">{placed.part.name}</span>
                  {orderIndex === partOrder.length - 1 && <span className="shrink-0 rounded border border-red-400/25 bg-red-400/[0.06] px-1 py-0.5 text-[7px] text-red-200">LAST · CLAMP SIDE</span>}
                </span>
                <span className="block text-[8.5px] text-ink-500">{placed.w} × {placed.h}mm{placed.rotated ? " · rotated" : ""} · {placed.part.thickness}mm thick</span>
                </span>
                </button>
                <span className="flex items-center gap-1.5">
                  <span className="flex flex-col gap-0.5 text-[8px] text-ink-400">
                    <span>{boardPaths.length} ops · {toolsForBoard.map((tool) => `T${tool}`).join(", ")}</span>
                    {nodeCount > 0 && <span>{orderIndex === partOrder.length - 1
                      ? `Start: Node ${selectedNode + 1} · fixed at X0-side, far from Y0`
                      : `Start: Node ${selectedNode + 1} · vertices and edge midpoints · click a node`}</span>}
                  </span>
                  {focusBoard === partIndex ? <Eye size={11} className="text-cyan-300" /> : <EyeOff size={11} className="text-ink-600" />}
                </span>
                <span className="flex">
                  <Btn size="sm" variant="ghost" disabled={orderIndex === 0} title={`Cut ${placed.part.name} earlier`} aria-label={`Move ${placed.part.name} earlier`} onClick={() => movePart(partIndex, -1)}><ChevronUp size={12} /></Btn>
                  <Btn size="sm" variant="ghost" disabled={orderIndex === partOrder.length - 1} title={`Cut ${placed.part.name} later`} aria-label={`Move ${placed.part.name} later`} onClick={() => movePart(partIndex, 1)}><ChevronDown size={12} /></Btn>
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[9px] text-ink-400">
        <span><i className="mr-1 inline-block h-2 w-3 border border-white" />White part boundary</span>
        <span><i className="mr-1 inline-block w-3 border-t-2 border-orange-400" />Orange profile cut</span>
        <span><i className="mr-1 inline-block w-3 border-t-2 border-red-500" />Red holes / slots{ screwHolesEnabled ? " / clamp holes" : ""}</span>
        <span><i className="mr-1 inline-block w-3 border-t-2 border-dashed border-green-500" />Green dashed air move</span>
        <span><i className="mr-1 inline-block h-3 w-4 rounded border border-amber-400 text-center align-middle font-mono leading-[10px] text-amber-300">01</i>Profile cut order</span>
      </div>
      {fullSheetOpen && createPortal(
        <div className="fixed inset-0 z-[120] flex flex-col bg-[#070b12]/95 p-3 backdrop-blur-sm sm:p-5"
          role="dialog" aria-modal="true" aria-label={`Magnified CNC sheet ${sheet.index + 1}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0a0f18] p-2.5">
            <div className="text-sm font-semibold text-ink-100">
              {sheet.material.toUpperCase()} · {sheet.thickness}mm · Sheet {sheet.index + 1} · {sheet.sheetW} × {sheet.sheetH} mm
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => {
                if (progress >= 100) {
                  setProgress(0);
                  setPlaying(true);
                } else {
                  setPlaying((value) => !value);
                }
              }} className="rounded border border-white/15 p-2 text-ink-200 hover:text-white"
                aria-label={playing ? "Pause full-screen simulation" : "Play full-screen simulation"}>
                {playing ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <button type="button" onClick={() => { setPlaying(false); setProgress(0); }}
                className="rounded border border-white/15 p-2 text-ink-200 hover:text-white" aria-label="Reset full-screen simulation">
                <RotateCcw size={16} />
              </button>
              <button type="button" onClick={() => stepLine(-1)} disabled={backplot.completedLineCount <= 0}
                className="rounded border border-white/15 p-2 text-ink-200 disabled:opacity-40" aria-label="Previous simulation line">
                <SkipBack size={16} />
              </button>
              <button type="button" onClick={() => stepLine(1)} disabled={backplot.completedLineCount >= backplot.lineProgress.length}
                className="rounded border border-white/15 p-2 text-ink-200 disabled:opacity-40" aria-label="Next simulation line">
                <SkipForward size={16} />
              </button>
              <span className="whitespace-nowrap text-xs text-ink-300" aria-live="polite">
                Line {backplot.completedLineCount}/{backplot.lineProgress.length}
              </span>
              <button type="button" onClick={() => setFullSheetZoom((value) => Math.max(1, value - 0.25))} disabled={fullSheetZoom <= 1}
                className="rounded border border-white/15 p-2 text-ink-200 disabled:opacity-40" aria-label="Zoom out full sheet"><Minus size={16} /></button>
              <span className="min-w-12 text-center text-xs text-ink-300">{Math.round(fullSheetZoom * 100)}%</span>
              <button type="button" onClick={() => setFullSheetZoom((value) => Math.min(4, value + 0.25))} disabled={fullSheetZoom >= 4}
                className="rounded border border-white/15 p-2 text-ink-200 hover:text-white" aria-label="Zoom in full sheet"><ZoomIn size={16} /></button>
              <button type="button" onClick={() => setFullSheetZoom(1)} className="rounded border border-white/15 px-2 py-2 text-xs text-ink-300">Fit</button>
              <button type="button" onClick={() => setFullSheetOpen(false)} className="rounded border border-white/15 p-2 text-ink-200 hover:text-white" aria-label="Close magnified CNC sheet">
                <X size={16} />
              </button>
            </div>
          </div>
          <label className="mb-2 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0a0f18] px-3 py-2 text-[10px] text-ink-300">
            Simulation progress
            <input className="min-w-0 flex-1 accent-amber-400" type="range" min="0" max="100" step="0.1" value={progress}
              onChange={(event) => { setPlaying(false); setProgress(Number(event.target.value)); }}
              aria-label="Full-screen CNC simulation progress" />
            {Math.round(progress)}%
          </label>
          <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-white/10 bg-[#0a0f18] p-2">
            <div ref={fullSheetRef} className="min-h-full min-w-full" />
          </div>
        </div>,
        document.body,
      )}
      <details className="mt-3 rounded-lg border border-white/[0.06] bg-black/10">
        <summary className="cursor-pointer px-3 py-2 text-[10px] font-semibold text-ink-200">
          Operation navigator · {visiblePaths.length} toolpaths · select a row to jump simulation
        </summary>
        <div className="max-h-56 overflow-auto border-t border-white/[0.05]">
          {simulationPaths.map((path, index) => {
            const depth = path.depth ?? (path.kind === "groove" ? grooveDepth : sheet.thickness);
            const passCount = toolpathPassCount(path, sheet, grooveDepth, profile);
            const isActive = index === backplot.activeOperationIndex;
            const boardName = path.id.match(/^part-\d+-/)?.[0] ?? "";
            return (
              <button type="button" key={path.id} onClick={() => operationAt(index)}
                aria-pressed={isActive}
                className={`grid w-full grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2 border-t border-white/[0.04] px-3 py-1.5 text-left first:border-0 ${isActive ? "bg-amber-400/[0.08]" : "hover:bg-white/[0.025]"}`}>
                <span className="font-mono text-[8.5px] text-ink-500">{String(index + 1).padStart(2, "0")}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[9px] text-ink-200">{path.kind.toUpperCase()} · {path.id.replace(boardName, `Board ${Number(boardName.match(/\d+/)?.[0] ?? 0)} · `)}</span>
                  <span className="block text-[8px] text-ink-500">Ø{path.toolDiameter}mm tool · {depth}mm target depth · {passCount ? `${passCount} passes` : "step-down not configured"}</span>
                </span>
                <span className="font-mono text-[8px] text-ink-400">{pathLength(path).toFixed(0)}mm</span>
              </button>
            );
          })}
          {!visiblePaths.length && <p className="p-3 text-[9px] text-ink-500">No operations match the current board and path visibility filters.</p>}
        </div>
      </details>
      <details className="mt-3 rounded-md border border-white/[0.07] bg-black/10 p-2">
        <summary className="cursor-pointer text-[10px] font-semibold text-ink-300">Syntec machine program · {cncProgramFormatLabel(postController)}</summary>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[9px] text-ink-400">{paths.length} operations · coordinates are relative to the full sheet and selected work origin</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded border border-cyan-400/20 px-2 py-1 text-[9px] text-cyan-100">Syntec ATC · TDB tools only</span>
            <Btn size="sm" variant="ghost" disabled={!cnc.program} onClick={() => setShowLineNumbers((value) => !value)}>
              {showLineNumbers ? "Hide line numbers" : "Show line numbers"}
            </Btn>
            <Btn size="sm" variant="ghost" disabled={!cnc.program} onClick={() => void copyProgram()}>
              {copyMessage.startsWith("Program copied") ? <Check size={11} /> : <Clipboard size={11} />} Copy code
            </Btn>
          <Btn size="sm" disabled={!cnc.program || !acknowledged} title={cnc.issues[0] ?? "Download selected sheet G-code"} onClick={() => {
            const filename = `${sheet.material}-${sheet.thickness}mm-sheet-${sheet.index + 1}-${postController}`.replace(/[^\w.-]+/g, "_");
            downloadRaw(`${filename}${cncProgramExtension(postController)}`, cnc.program, "text/plain");
          }}><Download size={11} /> Download this sheet</Btn>
          <Btn size="sm" variant="ghost" disabled={!batchAcknowledged} title="Package validated toolpaths for every sheet in the selected material/thickness group"
            onClick={exportAllSheets}><Download size={11} /> Download {allSheets.length} sheet files</Btn>
          </div>
        </div>
        {cnc.program && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[8.5px] text-ink-500">
            <span>{codeLines.length} lines · {new TextEncoder().encode(cnc.program).length.toLocaleString()} bytes · {cncProgramExtension(postController)} output{codeSearch.trim() ? ` · showing ${matchingCodeLines.length} matching lines only` : ""}</span>
            <label className="flex items-center gap-1.5">
              <Search size={11} />
              <input className="inp !w-44 !py-1 text-[9px]" type="search" value={codeSearch}
                onChange={(event) => setCodeSearch(event.target.value)} placeholder="Find text in program" aria-label="Find text in G-code" />
              {codeSearch && <span>{matchingCodeLines.length} matching lines</span>}
            </label>
          </div>
        )}
        {copyMessage && <p className={`mt-1 text-[9px] ${copyMessage.startsWith("Copy failed") ? "text-red-300" : "text-emerald-300"}`} role="status">{copyMessage}</p>}
        {cnc.issues.length > 0 && (
          <div className="mt-2 space-y-1" role="alert" aria-label="Sheet G-code export checks">
            {cnc.issues.map((message) => <p key={message} className="text-[9.5px] text-red-300">BLOCKED · {message}</p>)}
          </div>
        )}
        <label className="mt-2 flex items-start gap-2 text-[9px] leading-relaxed text-amber-100/80">
          <input type="checkbox" className="chk mt-0.5 !h-3 !w-3" checked={batchAcknowledged}
            onChange={(event) => setBatchAcknowledged(event.target.checked)} />
          I checked every sheet layout, vacuum hold-down area, and sheet screw-hole location. Batch export stops if any sheet fails a CNC setup check.
        </label>
        <p className="mt-1 text-[8.5px] text-ink-500">The ZIP contains one Syntec ATC .TXT machine file for every sheet in this material/thickness group.</p>
        {batchExportMessage && <p className={`mt-1 text-[9px] ${batchExportMessage.startsWith("Export blocked") ? "text-red-300" : "text-cyan-100/80"}`} role="status">{batchExportMessage}</p>}
        {spindleRpm !== profile.spindleSpeed && <p className="mt-2 text-[9px] text-cyan-100/80">Temporary RPM override only; saved machine settings are unchanged. Confirm exact Syntec controller firmware and machine spindle setting before use.</p>}
        <label className="mt-2 flex items-start gap-2 text-[9px] leading-relaxed text-amber-100/80">
          <input type="checkbox" className="chk mt-0.5 !h-3 !w-3" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
          I verified the Syntec post, sheet placement, work offset, physical tool numbers, vacuum seal and screw-hole locations; I will backplot and air-run this sheet before cutting.
        </label>
        {cnc.program
          ? <pre className="mt-2 max-h-80 overflow-auto whitespace-pre rounded bg-black/30 p-2 font-mono text-[9px] leading-relaxed text-emerald-100" aria-label="Sheet G-code preview; search filters preview only">
            {matchingCodeLines.length ? matchingCodeLines.map(({ text, index }) => {
              const searchIndex = codeSearch.trim() ? text.toLowerCase().indexOf(codeSearch.trim().toLowerCase()) : -1;
              const activeCodeLine = activeOperation != null && text.includes(`(${activeOperation.kind}: ${activeOperation.id})`);
              return (
                <span key={index} className={`block ${activeCodeLine ? "bg-amber-400/15 text-amber-100" : ""}`}>
                  {showLineNumbers && <span className="mr-3 inline-block w-8 select-none text-right text-ink-600">{index + 1}</span>}
                  {searchIndex >= 0
                    ? <>{text.slice(0, searchIndex)}<mark className="bg-amber-300/30 text-amber-100">{text.slice(searchIndex, searchIndex + codeSearch.trim().length)}</mark>{text.slice(searchIndex + codeSearch.trim().length)}</>
                    : text}
                </span>
              );
            }) : <span className="text-amber-200">No G-code lines match “{codeSearch}”.</span>}
          </pre>
          : <p className="mt-2 text-[9px] text-ink-400">The complete sheet program appears when all CNC setup and tool verification checks pass.</p>}
        <p className="mt-2 text-[8.5px] leading-relaxed text-amber-100/65">This backplot animates planned XY cutting and rapid moves, tab markers, and target depths. It does not model real machine kinematics, physical Z-axis motion, fixtures, deflection, material behavior, or controller-specific limits. Time is a feed-rate estimate, not a cycle-time guarantee.</p>
      </details>
    </section>
  );
}
