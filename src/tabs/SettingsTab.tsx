import { Plus, RotateCcw, Save, Settings2, Palette, Trash2, MoveVertical, Sparkles, HardDrive, ShieldCheck, WifiOff, Download, Trash, Upload, Users as UsersIcon, UserRound, Search, X, ChevronDown, CircleCheck, CircleAlert, Wrench, Check, Pencil } from "lucide-react";
import { useState, useEffect, useRef, type FormEvent } from "react";
import type { MachineToolProfile, MachineToolSlot, PlywoodMaterial, Settings, User } from "../types";
import { DEFAULT_SETTINGS, AVAILABLE_DRAWER_DEPTHS, SETTINGS_META, plyMaterialsOf, uid, SETTINGS_VERSION, updateSlideHolePattern, validateSettings } from "../lib/defaults";
import { Btn, Chip, Field, Num } from "../components/ui";
import { storageInfo, listBackups, loadRaw, saveRaw, safeParse, rotateBackups } from "../lib/storage";
import { userStorageKey } from "../lib/users";
import { UserSelectModal } from "../components/UserSelectModal";
import { DrawerHardwareCard } from "../components/DrawerHardwareCard";
import { ATC_MM_PER_SECOND_TO_MM_PER_MINUTE, ATC_OPERATION_TOOLING_RULES_ID, ATC_T4_CUT_TOOL_NUMBER, ATC_TDB_CATALOG_GROUPS, ATC_TDB_GROUP_NOTES, ATC_TDB_TOOL_LIBRARY_ID, createSyntecAtcProfile } from "../lib/atcTools";

const MATERIALS: { color: keyof Settings; opacity: keyof Settings; label: string }[] = [
  { color: "colorPlywood", opacity: "opacityPlywood", label: "Plywood / carcass" },
  { color: "colorMdf", opacity: "opacityMdf", label: "MDF fronts" },
  { color: "colorBack", opacity: "opacityBack", label: "Back panel" },
  { color: "colorKick", opacity: "opacityKick", label: "Toe kick" },
];

export function SettingsTab({
  settings,
  setSettings,
  onSaveSettings,
  users,
  activeUserId,
  onSwitchUser,
  onCreateUser,
  onRenameUser,
  onDeleteUser,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  onSaveSettings?: () => { ok: boolean; error?: string };
  /** optional user management — rendered when provided by App */
  users?: User[];
  activeUserId?: string;
  onSwitchUser?: (id: string) => boolean | void;
  onCreateUser?: (name: string) => boolean | void;
  onRenameUser?: (id: string, name: string) => void;
  onDeleteUser?: (id: string) => void;
}) {
  const [patDepth, setPatDepth] = useState("50");
  const [search, setSearch] = useState("");
  const [activeSection, setActiveSection] = useState("build");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ Materials: true });
  const [saveResult, setSaveResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [resetGroupArmed, setResetGroupArmed] = useState<string | null>(null);
  const [resetAllArmed, setResetAllArmed] = useState(false);
  const groups = [...new Set(SETTINGS_META.map((m) => m.group))];
  const activeUser = users?.find((user) => user.id === activeUserId);
  const settingsIssues = validateSettings(settings);
  const blockingIssues = settingsIssues.filter((issue) => issue.level === "error");
  const groupId = (g: string) => `settings-group-${g.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const sections = [
    { id: "build", label: "Build", icon: <Settings2 size={14} /> },
    { id: "slides", label: "Drawer slides", icon: <Wrench size={14} /> },
    { id: "appearance", label: "Appearance", icon: <Palette size={14} /> },
    { id: "workshop", label: "Workshop", icon: <MoveVertical size={14} /> },
    ...(users ? [{ id: "accounts", label: "Users & storage", icon: <UsersIcon size={14} /> }] : []),
  ];

  const save = () => {
    if (blockingIssues.length) {
      setSaveResult({ ok: false, message: `Fix ${blockingIssues.length} invalid setting${blockingIssues.length === 1 ? "" : "s"} before saving.` });
      return;
    }
    setSettings({ ...settings });
    try {
      if (onSaveSettings) {
        const result = onSaveSettings();
        if (!result.ok) throw new Error(result.error || "Browser storage rejected the save.");
      } else if (activeUserId) {
        const key = userStorageKey(activeUserId, SETTINGS_VERSION);
        const blob = safeParse<any>(loadRaw(key)) ?? {};
        const result = saveRaw(key, JSON.stringify({ ...blob, settings }));
        if (!result.ok) throw new Error(result.error || "Browser storage rejected the save.");
      }
      setSaveResult({ ok: true, message: "Saved to this browser" });
    } catch (error) {
      setSaveResult({ ok: false, message: `Save failed: ${String((error as Error)?.message || error)}` });
    }
    window.setTimeout(() => setSaveResult(null), 5000);
  };

  const num = (k: keyof Settings) => (typeof settings[k] === "number" ? (settings[k] as number) : 0);
  const pct = (k: keyof Settings) => Math.round(((settings[k] as number) ?? 1) * 100);

  /* ---- plywood material library ---- */
  const patchPly = (id: string, p: Partial<PlywoodMaterial>) =>
    setSettings({ ...settings, plyMaterials: plyMaterialsOf(settings).map((m) => (m.id === id ? { ...m, ...p } : m)) });
  const addPly = () => {
    const lib = plyMaterialsOf(settings);
    setSettings({
      ...settings,
      plyMaterials: [
        ...lib,
        { id: uid(), name: `Plywood ${lib.length + 1}`, color: lib[0]?.color ?? "#b78a58", opacity: 1 },
      ],
    });
  };
  const removePly = (id: string) => {
    const lib = plyMaterialsOf(settings).filter((m) => m.id !== id);
    if (!lib.length) return;
    const defaultPlyId = settings.defaultPlyId === id ? lib[0].id : settings.defaultPlyId;
    setSettings({ ...settings, plyMaterials: lib, defaultPlyId });
  };
  const patchMachineProfile = (id: string, patch: Partial<MachineToolProfile>) =>
    setSettings({ ...settings, machineProfiles: settings.machineProfiles.map((profile) => profile.id === id ? { ...profile, ...patch } : profile) });
  const patchMachineTool = (profileId: string, toolNumber: number, patch: Partial<MachineToolSlot>) =>
    setSettings({
      ...settings,
      machineProfiles: settings.machineProfiles.map((profile) => {
        if (profile.id !== profileId) return profile;
        const tools = profile.tools.map((tool) => tool.toolNumber === toolNumber ? { ...tool, ...patch } : tool);
        const updatedTool = tools.find((tool) => tool.toolNumber === toolNumber)!;
        if ((patch.enabled === false || patch.kind) &&
          (!tools.some((tool) => tool.enabled && tool.kind === "router") ||
            (profile.activeDrillToolNumber !== 0 && !tools.some((tool) => tool.enabled && tool.kind === "drill")))) {
          return profile;
        }
        return {
          ...profile,
          tools,
          ...(toolNumber === 1 ? {
            toolDiameter: updatedTool.diameter,
            maxStepDown: updatedTool.maxStepDown,
            feedRate: updatedTool.feedRate,
            plungeRate: updatedTool.plungeRate,
          } : {}),
          ...(toolNumber === profile.activeCutToolNumber && patch.spindleSpeed !== undefined
            ? {
              spindleSpeed: updatedTool.spindleSpeed,
              spindleSpeedConfigured: Number.isFinite(updatedTool.spindleSpeed) && updatedTool.spindleSpeed > 0,
            }
            : {}),
          ...(patch.enabled === false && profile.activeCutToolNumber === toolNumber
            ? { activeCutToolNumber: tools.find((tool) => tool.enabled && tool.kind === "router" && tool.toolNumber !== toolNumber)?.toolNumber ?? toolNumber }
            : {}),
          ...(patch.enabled === false && profile.activeDrillToolNumber === toolNumber
            ? { activeDrillToolNumber: tools.find((tool) => tool.enabled && tool.kind === "drill" && tool.toolNumber !== toolNumber)?.toolNumber ?? 0 }
            : {}),
          ...(patch.kind === "drill" && profile.activeCutToolNumber === toolNumber
            ? { activeCutToolNumber: tools.find((tool) => tool.enabled && tool.kind === "router")?.toolNumber ?? toolNumber }
            : {}),
          ...(patch.kind === "router" && profile.activeDrillToolNumber === toolNumber
            ? { activeDrillToolNumber: tools.find((tool) => tool.enabled && tool.kind === "drill")?.toolNumber ?? 0 }
            : {}),
        };
      }),
    });
  const addSyntecAtcProfile = () => {
    const profile = createSyntecAtcProfile(uid());
    setSettings({ ...settings, machineProfiles: [...settings.machineProfiles, profile], activeMachineProfileId: profile.id });
  };
  const removeMachineProfile = (id: string) => {
    const profiles = settings.machineProfiles.filter((profile) => profile.id !== id);
    if (!profiles.length) return;
    setSettings({
      ...settings,
      machineProfiles: profiles,
      activeMachineProfileId: settings.activeMachineProfileId === id ? profiles[0].id : settings.activeMachineProfileId,
    });
  };

  const restoreGroupDefaults = (group: string) => {
    const numericDefaults = Object.fromEntries(
      SETTINGS_META.filter((meta) => meta.group === group).map((meta) => [meta.key, DEFAULT_SETTINGS[meta.key]]),
    );
    const additionalDefaults: Partial<Settings> = {};
    if (group === "Materials") additionalDefaults.mdfFinish = DEFAULT_SETTINGS.mdfFinish;
    if (group === "Nesting") Object.assign(additionalDefaults, {
      grainLock: DEFAULT_SETTINGS.grainLock,
      kickInNesting: DEFAULT_SETTINGS.kickInNesting,
      nestFrom: DEFAULT_SETTINGS.nestFrom,
      nestDirection: DEFAULT_SETTINGS.nestDirection,
      mdfSheet: DEFAULT_SETTINGS.mdfSheet,
      bandMarkers: DEFAULT_SETTINGS.bandMarkers,
    });
    if (group === "Drilling") additionalDefaults.slideHolePatterns = DEFAULT_SETTINGS.slideHolePatterns;
    const restored = { ...settings, ...numericDefaults, ...additionalDefaults };
    if (group === "Drilling") {
      let drillingSettings = restored;
      for (const depth of AVAILABLE_DRAWER_DEPTHS) {
        const key = String(depth);
        drillingSettings = updateSlideHolePattern(drillingSettings, key, DEFAULT_SETTINGS.slideHolePatterns[key]);
      }
      drillingSettings = updateSlideHolePattern(drillingSettings, "kitchen", DEFAULT_SETTINGS.slideHolePatterns.kitchen);
      setSettings(drillingSettings);
    } else {
      setSettings(restored);
    }
    setResetGroupArmed(null);
  };

  return (
    <div className="anim-rise max-w-[1280px] space-y-3">
      <div className="card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="card-h"><Settings2 size={17} className="text-amber-400" /> Shop settings</h2>
            <p className="hint mt-1">Machine rules, materials and output preferences. Changes apply immediately and auto-save for the active user.</p>
            {activeUser && <Chip tone="cyan" className="mt-2">Active settings: {activeUser.name}</Chip>}
            {settingsIssues.length > 0 && (
              <div className={`mt-2 max-w-2xl rounded-lg border px-3 py-2 text-[11px] ${blockingIssues.length ? "border-red-400/25 bg-red-400/[0.05] text-red-200" : "border-amber-400/20 bg-amber-400/[0.04] text-amber-200"}`} role={blockingIssues.length ? "alert" : "status"}>
                <b>{blockingIssues.length ? `${blockingIssues.length} setting error${blockingIssues.length === 1 ? "" : "s"}` : `${settingsIssues.length} setting warning${settingsIssues.length === 1 ? "" : "s"}`}</b>
                <ul className="mt-1 space-y-0.5">
                  {settingsIssues.slice(0, 3).map((issue, index) => <li key={`${issue.message}-${index}`}>{issue.message}</li>)}
                </ul>
                {settingsIssues.length > 3 && <div className="mt-1 text-[10px]">and {settingsIssues.length - 3} more</div>}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {saveResult && (
              <span className={`inline-flex items-center gap-1.5 text-[11px] ${saveResult.ok ? "text-emerald-300" : "text-red-300"}`} role="status">
                {saveResult.ok ? <CircleCheck size={14} /> : <CircleAlert size={14} />}
                {saveResult.message}
              </span>
            )}
            <Btn variant="ok" onClick={save} disabled={blockingIssues.length > 0} title={blockingIssues.length ? "Correct settings errors before saving" : "Save the active user's settings and project now"}><Save size={14} /> Save now</Btn>
          </div>
        </div>

      </div>

      <div className="card p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[210px] flex-1 sm:max-w-[300px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              className="inp !py-1.5 !pl-9 !pr-8 text-[12px]"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (e.target.value.trim()) setActiveSection("build");
              }}
              placeholder="Search parameters..."
              aria-label="Search settings parameters"
            />
            {search && <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-400 hover:text-ink-100" onClick={() => setSearch("")} aria-label="Clear search"><X size={13} /></button>}
          </div>
          <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto" role="tablist" aria-label="Settings categories">
            {sections.map((section, index) => (
              <button
                key={section.id}
                id={`settings-tab-${section.id}`}
                type="button"
                role="tab"
                aria-selected={activeSection === section.id}
                aria-controls={`settings-panel-${section.id}`}
                tabIndex={activeSection === section.id ? 0 : -1}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-[11.5px] font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${activeSection === section.id ? "border-amber-400/40 bg-amber-400/15 text-amber-100" : "border-transparent text-ink-400 hover:border-white/[0.06] hover:bg-white/[0.03] hover:text-ink-100"}`}
                onClick={() => {
                  setActiveSection(section.id);
                  setSearch("");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onKeyDown={(event) => {
                  const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                  if (!step) return;
                  event.preventDefault();
                  const nextIndex = (index + step + sections.length) % sections.length;
                  const next = sections[nextIndex];
                  setActiveSection(next.id);
                  setSearch("");
                  document.getElementById(`settings-tab-${next.id}`)?.focus();
                }}
              >
                {section.icon}{section.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {activeSection === "build" && <div id="settings-panel-build" role="tabpanel" aria-labelledby="settings-tab-build" tabIndex={0} className="card p-4 sm:p-5 focus:outline-none">
        {/* ---- plywood material library ---- */}
        {!search.trim() && (
        <div id="settings-plywood" className="mt-5 scroll-mt-24 rounded-xl border border-white/[0.07] p-4">
          <div className="text-[11px] uppercase tracking-[0.16em] font-semibold text-amber-300/90 mb-1">
            Plywood materials
          </div>
          <p className="hint">
            All {num("bodyThk")}mm plywood — same thickness, different name/color. Pick one per cabinet in Edit Cabinet;
            the <b>Default</b> is used for new cabinets and any drawer boxes / kicks. <b>Solid</b> renders as a flat
            laminated color (e.g. white melamine) · <b>Grain</b> shows the wood-grain texture.
          </p>
          <div className="mt-3 space-y-2">
            {plyMaterialsOf(settings).map((m) => (
              <div key={m.id} className="flex items-center gap-2 flex-wrap rounded-lg border border-white/[0.06] bg-ink-900/50 px-2 py-1.5">
                <label className="flex items-center gap-1.5 text-[11.5px] text-ink-300 cursor-pointer" title="New / unspecified cabinets use this plywood">
                  <input type="radio" className="chk" checked={settings.defaultPlyId === m.id} onChange={() => setSettings({ ...settings, defaultPlyId: m.id })} />
                  Default
                </label>
                <input
                  className="inp !w-[170px] !py-1 !px-2 text-[12px]"
                  value={m.name}
                  onChange={(e) => patchPly(m.id, { name: e.target.value })}
                />
                <input
                  type="color"
                  className="h-6 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                  value={m.color}
                  title="3D render color"
                  onChange={(e) => patchPly(m.id, { color: e.target.value })}
                />
                <span className="flex overflow-hidden rounded-md border border-white/10" title="Solid = flat laminated color · Grain = wood texture">
                  <button
                    type="button"
                    className={`px-2 py-0.5 text-[10.5px] font-medium ${!m.solid ? "bg-amber-400/90 text-ink-950" : "bg-ink-900 text-ink-400 hover:text-ink-200"}`}
                    onClick={() => patchPly(m.id, { solid: false })}
                  >
                    Grain
                  </button>
                  <button
                    type="button"
                    className={`px-2 py-0.5 text-[10.5px] font-medium ${m.solid ? "bg-amber-400/90 text-ink-950" : "bg-ink-900 text-ink-400 hover:text-ink-200"}`}
                    onClick={() => patchPly(m.id, { solid: true })}
                  >
                    Solid
                  </button>
                </span>
                {!m.solid && (
                  <span className="flex overflow-hidden rounded-md border border-white/10" title="Wood grain direction in the 3D view">
                    <button
                      type="button"
                      className={`px-2 py-0.5 text-[10.5px] font-medium ${m.grainRot !== 90 ? "bg-cyan-400/90 text-ink-950" : "bg-ink-900 text-ink-400 hover:text-ink-200"}`}
                      onClick={() => patchPly(m.id, { grainRot: 0 })}
                    >
                      0°
                    </button>
                    <button
                      type="button"
                      className={`px-2 py-0.5 text-[10.5px] font-medium ${m.grainRot === 90 ? "bg-cyan-400/90 text-ink-950" : "bg-ink-900 text-ink-400 hover:text-ink-200"}`}
                      onClick={() => patchPly(m.id, { grainRot: 90 })}
                    >
                      90°
                    </button>
                  </span>
                )}
                <Num
                  className="!w-[62px] !py-1 !px-2"
                  value={m.opacity * 100}
                  min={5}
                  max={100}
                  step={5}
                  onChange={(v) => patchPly(m.id, { opacity: Math.min(1, Math.max(0.05, v / 100)) })}
                />
                <span className="text-[11px] text-ink-400">% opacity</span>
                {plyMaterialsOf(settings).length > 1 && (
                  <Btn size="sm" variant="danger" className="ml-auto" onClick={() => removePly(m.id)}>
                    <Trash2 size={11} /> Remove
                  </Btn>
                )}
              </div>
            ))}
          </div>
          <Btn size="sm" onClick={addPly} className="mt-2">
            <Plus size={13} /> Add plywood material
          </Btn>
        </div>
        )}

        {groups.map((g) => {
          const query = search.trim().toLowerCase();
          const matchingSettings = SETTINGS_META.filter((m) => m.group === g && (!query || `${m.label} ${m.unit} ${m.group}`.toLowerCase().includes(query)));
          if (query && matchingSettings.length === 0) return null;
          return (
          <details
            key={g}
            id={groupId(g)}
            className="group mt-3 scroll-mt-24 border-b border-white/[0.07] pb-2"
            open={query ? true : openGroups[g] === true}
            onToggle={(e) => {
              const isOpen = e.currentTarget.open;
              setOpenGroups((prev) => ({ ...prev, [g]: isOpen }));
            }}
          >
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-3 hover:bg-white/[0.025] [&::-webkit-details-marker]:hidden">
              <ChevronDown size={15} className="shrink-0 text-amber-300 transition-transform group-open:rotate-180" />
              <span className="font-display text-[13px] font-semibold text-ink-100">{g}</span>
              <span className="font-mono text-[10px] text-ink-500">{matchingSettings.length} parameters</span>
            </summary>
            {!query && (
              <div className="flex items-center justify-between gap-2 px-2 pb-2">
                <span className="text-[10px] text-ink-500">Section defaults are independent from other settings.</span>
                <div className="flex items-center gap-1.5">
                  {resetGroupArmed === g && <button type="button" className="rounded-md px-2 py-1 text-[10px] text-ink-400 hover:bg-white/[0.04]" onClick={() => setResetGroupArmed(null)}>Cancel</button>}
                  <button
                    type="button"
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] ${resetGroupArmed === g ? "border-red-400/30 text-red-200 hover:bg-red-400/10" : "border-white/[0.07] text-ink-400 hover:text-ink-200"}`}
                    onClick={() => resetGroupArmed === g ? restoreGroupDefaults(g) : setResetGroupArmed(g)}
                  >
                    <RotateCcw size={10} /> {resetGroupArmed === g ? "Confirm reset" : "Restore section"}
                  </button>
                </div>
              </div>
            )}
            <div className="grid gap-x-7 gap-y-1 px-2 pb-3 sm:grid-cols-2">
              {matchingSettings.map((m) => (
                <label key={m.key} className="flex min-w-0 items-center justify-between gap-3 border-b border-white/[0.035] py-2">
                  <span className="min-w-0 text-[12px] leading-snug text-ink-200">
                    {m.label}<span className="ml-1.5 font-mono text-[10px] text-ink-500">{m.unit}</span>
                  </span>
                  <Num className="!w-[112px] shrink-0 !py-1.5 text-right text-[12px]" value={num(m.key)} onChange={(v) => setSettings({ ...settings, [m.key]: v })} />
                </label>
              ))}
              {!query && g === "Nesting" && (
                <>
                  <Field label="Grain lock">
                    <label className="flex items-center gap-2 inp !py-2 cursor-pointer text-[13px] text-ink-200">
                      <input type="checkbox" className="chk" checked={settings.grainLock} onChange={(e) => setSettings({ ...settings, grainLock: e.target.checked })} />
                      No rotation
                    </label>
                  </Field>
                  <Field label="Toe kick in nesting">
                    <label className="flex items-center gap-2 inp !py-2 cursor-pointer text-[13px] text-ink-200">
                      <input type="checkbox" className="chk" checked={settings.kickInNesting !== false} onChange={(e) => setSettings({ ...settings, kickInNesting: e.target.checked })} />
                      Include toe kick parts
                    </label>
                  </Field>
                  <Field label="Nesting from">
                    <select className="inp" value={settings.nestFrom} onChange={(e) => setSettings({ ...settings, nestFrom: e.target.value as Settings["nestFrom"] })}>
                      {["bottom left", "top left", "bottom right", "top right"].map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Nesting direction">
                    <select className="inp" value={settings.nestDirection} onChange={(e) => setSettings({ ...settings, nestDirection: e.target.value as Settings["nestDirection"] })}>
                      <option value="X">X (horizontal shelves)</option>
                      <option value="Y">Y (transposed, vertical sheets)</option>
                    </select>
                  </Field>
                  <Field label="MDF sheet size">
                    <select className="inp" value={settings.mdfSheet} onChange={(e) => setSettings({ ...settings, mdfSheet: e.target.value as Settings["mdfSheet"] })}>
                      <option value="3050x1220">3050 × 1220 (long doors fit)</option>
                      <option value="2440x1220">2440 × 1220</option>
                    </select>
                  </Field>
                  <Field label="Edge arrows (banding) in DXF">
                    <label className="flex items-center gap-2 inp !py-2 cursor-pointer text-[13px] text-ink-200">
                      <input type="checkbox" className="chk" checked={settings.bandMarkers !== false} onChange={(e) => setSettings({ ...settings, bandMarkers: e.target.checked })} />
                      Draw edge-banding triangle arrows
                    </label>
                  </Field>
                </>
              )}
              {!query && g === "Drilling" && (
                <Field label={`Drawer slide-hole X pattern — ${patDepth === "kitchen" ? "Kitchen" : patDepth + "cm"} (mm from front)`}>
                  <div className="flex gap-2">
                    <select
                      className="inp !w-[104px] shrink-0"
                      value={patDepth}
                      onChange={(e) => setPatDepth(e.target.value)}
                      title="Slide depth to edit"
                    >
                      {AVAILABLE_DRAWER_DEPTHS.map((d) => (
                        <option key={d} value={d}>{d} cm</option>
                      ))}
                      <option value="kitchen">Kitchen</option>
                    </select>
                    <input
                      className="inp flex-1"
                      value={(settings.slideHolePatterns?.[patDepth] ?? []).join(", ")}
                      onChange={(e) => {
                        const nums = (e.target.value.match(/\d+(\.\d+)?/g) ?? []).map((n) => parseFloat(n));
                        setSettings(updateSlideHolePattern(settings, patDepth, nums));
                      }}
                      placeholder="39, 71, 167, 231"
                    />
                  </div>
                  <p className="hint mt-1 text-[11px]">
                    This table drives drawers using “Legacy · Settings drilling table” and stays synchronized with the built-in DOMICILE profile. Other slide profiles keep their own per-length patterns.
                  </p>
                </Field>
              )}
              {!query && g === "Drilling" && (
                <>
                  <Field label="Linear slot from front (global, mm)">
                    <Num value={settings.slotFromFront} onChange={(v)=> setSettings({...settings, slotFromFront: Math.max(10,Math.round(v))})} />
                  </Field>
                  <p className="hint mt-1 text-[12px] bg-white/[0.03] rounded-md px-3 py-2 col-span-full">
                    Hinges: universal 35mm — the Ø35 cup is bored in the DOOR, never in the plywood, and is never exported to DXF.
                    Shelf pins Ø{settings.holeDiameter}mm · slide holes Ø{settings.slideHoleDiameter}mm · linear slot {settings.slotWidth}mm wide @ {settings.slotFromFront}mm from front (editable per cabinet too).
                  </p>
                </>
              )}
              {!query && g === "Materials" && (
                <Field label="Default MDF finish (doors & covers)">
                  <div className="flex gap-2">
                    {(["white", "oak"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        className={`flex-1 rounded-lg px-2 py-1.5 text-[12px] font-semibold capitalize transition-colors ${
                          (settings.mdfFinish ?? "white") === f ? (f === "oak" ? "bg-amber-400 text-ink-950" : "bg-slate-300 text-ink-950") : "bg-ink-900 text-ink-300 hover:text-ink-100"
                        }`}
                        onClick={() => setSettings({ ...settings, mdfFinish: f })}
                      >
                        {f === "oak" ? "Oak (banded)" : "White (no banding)"}
                      </button>
                    ))}
                  </div>
                </Field>
              )}
            </div>
          </details>
        );
        })}
        {search.trim() && groups.every((g) => !SETTINGS_META.some((m) => m.group === g && `${m.label} ${m.unit} ${m.group}`.toLowerCase().includes(search.trim().toLowerCase()))) && (
          <div className="py-8 text-center text-[12px] text-ink-400">No numeric settings match “{search}”. Try a label such as “shelf” or “drawer”.</div>
        )}

        <hr className="sep" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="hint">Settings are saved locally for this browser and active user.</p>
          <div className="flex items-center gap-1.5">
            {resetAllArmed && <Btn size="sm" variant="ghost" onClick={() => setResetAllArmed(false)}>Cancel</Btn>}
            <Btn variant="danger" onClick={() => {
              if (!resetAllArmed) setResetAllArmed(true);
              else { setSettings({ ...DEFAULT_SETTINGS }); setResetAllArmed(false); }
            }}><RotateCcw size={15} /> {resetAllArmed ? "Confirm restore" : "Restore all defaults"}</Btn>
          </div>
        </div>
      </div>}

      {/* per-material colour + opacity */}
      {activeSection === "appearance" && <div id="settings-panel-appearance" role="tabpanel" aria-labelledby="settings-tab-appearance" tabIndex={0} className="space-y-3 focus:outline-none">
      <div id="settings-appearance" className="card scroll-mt-24 p-5">
        <h2 className="card-h"><Palette size={17} className="text-amber-400" /> Material colours &amp; opacity</h2>
        <p className="hint mt-1">
          Each material has its own colour and opacity. Lower the opacity of a material to look inside the cabinet.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 mt-5">
          {MATERIALS.map((m) => (
            <div key={m.color} className="rounded-xl border border-white/[0.07] bg-ink-900/60 p-3.5">
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={String(settings[m.color])}
                  onChange={(e) => setSettings({ ...settings, [m.color]: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-ink-100">{m.label}</div>
                  <input
                    className="w-full bg-transparent border-0 outline-none font-mono text-[11px] text-ink-400"
                    value={String(settings[m.color])}
                    onChange={(e) => setSettings({ ...settings, [m.color]: e.target.value })}
                  />
                </div>
                <span className="font-mono text-[12px] text-amber-300">{pct(m.opacity)}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={pct(m.opacity)}
                onChange={(e) => setSettings({ ...settings, [m.opacity]: parseInt(e.target.value) / 100 })}
                className="w-full accent-amber-500 cursor-pointer mt-2.5"
              />
              <div className="flex gap-1.5 mt-2">
                {[100, 60, 30].map((p) => (
                  <Btn key={p} size="sm" onClick={() => setSettings({ ...settings, [m.opacity]: p / 100 })}>{p}%</Btn>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex gap-2">
          <Btn
            size="sm"
            onClick={() => setSettings({ ...settings, opacityPlywood: 1, opacityMdf: 1, opacityBack: 1, opacityKick: 1 })}
          >
            All solid
          </Btn>
          <Btn
            size="sm"
            onClick={() => setSettings({ ...settings, opacityPlywood: 0.35, opacityMdf: 0.25, opacityBack: 0.3, opacityKick: 0.35 })}
          >
            X-ray view
          </Btn>
          <Btn
            size="sm"
            title="Hide the fronts so the interior is visible"
            onClick={() => setSettings({ ...settings, opacityPlywood: 1, opacityMdf: 0.15, opacityBack: 1, opacityKick: 1 })}
          >
            See through fronts
          </Btn>
        </div>

        <div className="mt-4">
          <Field label="Edge banding colour">
            <div className="flex items-center gap-2 inp !py-1.5 max-w-[260px]">
              <input
                type="color"
                value={settings.colorEdge}
                onChange={(e) => setSettings({ ...settings, colorEdge: e.target.value })}
                className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              <input
                className="flex-1 bg-transparent border-0 outline-none font-mono text-[12px] text-ink-100"
                value={settings.colorEdge}
                onChange={(e) => setSettings({ ...settings, colorEdge: e.target.value })}
              />
            </div>
          </Field>
        </div>
      </div>
      <div id="settings-glass" className="card scroll-mt-24 p-5">
        <h2 className="card-h"><Sparkles size={17} className="text-amber-400" /> Glass door appearance</h2>
        <p className="hint mt-1">Used by the 3D view and 2D front view for Glass / Alu doors, which produce no cut part.</p>
        <div className="grid gap-4 sm:grid-cols-3 mt-4">
          <Field label="Glass colour">
            <div className="flex items-center gap-2 inp !py-1.5">
              <input type="color" value={settings.glassColor} onChange={(e) => setSettings({ ...settings, glassColor: e.target.value })} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0" />
              <input className="flex-1 bg-transparent border-0 outline-none font-mono text-[12px] text-ink-100" value={settings.glassColor} onChange={(e) => setSettings({ ...settings, glassColor: e.target.value })} />
            </div>
          </Field>
          <Field label="Glass opacity">
            <Num className="!w-full" value={Math.round(settings.glassOpacity * 100)} min={5} max={100} step={5} onChange={(v) => setSettings({ ...settings, glassOpacity: Math.min(1, Math.max(0.05, v / 100)) })} />
            <span className="text-[11px] text-ink-400">%</span>
          </Field>
          <Field label="Aluminium frame colour">
            <div className="flex items-center gap-2 inp !py-1.5">
              <input type="color" value={settings.frameColor} onChange={(e) => setSettings({ ...settings, frameColor: e.target.value })} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0" />
              <input className="flex-1 bg-transparent border-0 outline-none font-mono text-[12px] text-ink-100" value={settings.frameColor} onChange={(e) => setSettings({ ...settings, frameColor: e.target.value })} />
            </div>
          </Field>
        </div>
      </div>
      </div>}

      {activeSection === "slides" && (
        <div id="settings-panel-slides" role="tabpanel" aria-labelledby="settings-tab-slides" tabIndex={0} className="scroll-mt-24 focus:outline-none"><DrawerHardwareCard settings={settings} setSettings={setSettings} /></div>
      )}

      {activeSection === "workshop" && <div id="settings-panel-workshop" role="tabpanel" aria-labelledby="settings-tab-workshop" tabIndex={0} className="space-y-3 focus:outline-none">
      <div className="card scroll-mt-24 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="card-h"><Wrench size={17} className="text-amber-400" /> CNC tool profiles</h2>
            <p className="hint mt-1">Used only for the visual toolpath preview and rough time estimate. These values do not configure or certify a CNC controller.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Btn size="sm" onClick={addSyntecAtcProfile}><Plus size={13} /> Add Syntec ATC profile</Btn>
          </div>
        </div>
        <label className="mt-4 block max-w-sm text-[11px] text-ink-400">
          Active preview profile
          <select className="inp mt-1 !py-1.5" value={settings.activeMachineProfileId} onChange={(event) => setSettings({ ...settings, activeMachineProfileId: event.target.value })}>
            {settings.machineProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </select>
        </label>
        <div className="mt-3 space-y-3">
          {settings.machineProfiles.map((profile) => (
            <div key={profile.id} className={`rounded-lg border p-3 ${profile.id === settings.activeMachineProfileId ? "border-amber-400/30 bg-amber-400/[0.04]" : "border-white/[0.07]"}`}>
              <div className="flex items-center gap-2">
                <input className="inp min-w-0 flex-1 !py-1.5 text-[12px]" aria-label="Machine profile name" value={profile.name} onChange={(event) => patchMachineProfile(profile.id, { name: event.target.value })} />
                <Btn size="sm" variant="danger" disabled={settings.machineProfiles.length <= 1} onClick={() => removeMachineProfile(profile.id)} title="Remove profile"><Trash2 size={12} /></Btn>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-4">
                <label className="text-[10px] text-ink-400">Machine file format
                  <input className="inp mt-1 !py-1.5 text-[11px]" value="Syntec ATC · .TXT" aria-label="CNC controller post-processor" readOnly />
                </label>
                <label className="text-[10px] text-ink-400">Active cutter tool
                  {profile.operationToolingId === ATC_OPERATION_TOOLING_RULES_ID ? (
                    <input className="inp mt-1 !py-1.5 text-[11px]" value={`T${ATC_T4_CUT_TOOL_NUMBER} · Fixed for Syntec cutting`} readOnly />
                  ) : (
                    <select className="inp mt-1 !py-1.5 text-[11px]" value={profile.activeCutToolNumber} onChange={(event) => patchMachineProfile(profile.id, { activeCutToolNumber: Number(event.target.value) })}>
                      {profile.tools.filter((tool) => tool.enabled && tool.kind === "router").map((tool) => <option key={tool.toolNumber} value={tool.toolNumber}>T{tool.toolNumber} · {tool.name} · Ø{tool.diameter}mm</option>)}
                    </select>
                  )}
                </label>
                <label className="text-[10px] text-ink-400">Hole operations
                  <input className="inp mt-1 !py-1.5 text-[11px]" value={profile.operationToolingId === ATC_OPERATION_TOOLING_RULES_ID ? "T4 for parts · T5 clamp-only" : "Route with active TDB cutter"} readOnly />
                </label>
                <label className="text-[10px] text-ink-400">Rapid rate (mm/min)
                  <input className="inp mt-1 !py-1.5 text-[11px]" type="number" min="0.1" step="0.1" value={profile.rapidRate} onChange={(event) => patchMachineProfile(profile.id, { rapidRate: event.target.value === "" ? 0 : Number(event.target.value) })} />
                </label>
                <label className="text-[10px] text-ink-400">Fallback spindle speed (RPM)
                  <input className="inp mt-1 !py-1.5 text-[11px]" type="number" min="1" step="100" value={profile.spindleSpeed}
                    onChange={(event) => {
                      const spindleSpeed = event.target.value === "" ? 0 : Number(event.target.value);
                      patchMachineProfile(profile.id, { spindleSpeed, spindleSpeedConfigured: Number.isFinite(spindleSpeed) && spindleSpeed > 0 });
                    }} />
                </label>
              </div>
              <div className="mt-3 overflow-x-auto">
                {profile.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID && (
                  <p className="mb-2 text-[10px] text-ink-400">
                    Source group: <b>ATC TOOLS</b> · group notes: {ATC_TDB_GROUP_NOTES}. Other library groups in the same file: {ATC_TDB_CATALOG_GROUPS.join(", ")}.
                    The TDB tool records contain per-tool step-down, stepover, spindle, feed and plunge values; rates below are displayed in mm/sec.
                  </p>
                )}
                <table className="w-full min-w-[1020px] text-left text-[10px]">
                  <thead className="text-[9px] uppercase tracking-wide text-ink-500">
                    <tr><th className="py-1.5">Tool</th><th>Use</th><th>Name</th><th>TDB description</th><th>Path type</th><th>Ø mm</th><th>TDB step-down*</th><th>Step-down mm</th><th>Step-over % / mm</th><th>Spindle RPM</th><th>Feed mm/sec</th><th>Plunge mm/sec</th></tr>
                  </thead>
                  <tbody>
                    {profile.tools.map((tool) => (
                      <tr key={tool.toolNumber} className={`border-t border-white/[0.05] ${tool.enabled ? "text-ink-200" : "text-ink-500"}`}>
                        <td className="py-1.5 font-mono font-semibold text-amber-300">T{tool.toolNumber}</td>
                        <td><input type="checkbox" className="chk !h-3 !w-3" checked={tool.enabled} aria-label={`Enable tool T${tool.toolNumber}`} onChange={(event) => patchMachineTool(profile.id, tool.toolNumber, { enabled: event.target.checked })} /></td>
                        <td><input className="inp !py-1 text-[10px]" aria-label={`T${tool.toolNumber} name`} value={tool.name} readOnly /></td>
                        <td className="max-w-64 text-[9px] text-ink-400" title={tool.sourceDescription}>{tool.sourceDescription ?? "—"}</td>
                        <td>{tool.kind === "drill" ? "Drill path" : "Router path"}</td>
                        <td className="font-mono text-ink-400">{tool.diameter}</td>
                        <td className="font-mono text-ink-400">{tool.sourceValue ?? "—"}</td>
                        {([
                          ["maxStepDown", tool.maxStepDown],
                          ["stepOverPercent", tool.stepOverPercent],
                          ["spindleSpeed", tool.spindleSpeed],
                          ["feedRate", tool.feedRate],
                          ["plungeRate", tool.plungeRate],
                        ] as const).map(([key, value]) => (
                          <td key={key}>
                            {(() => {
                              const isLinearRate = key === "feedRate" || key === "plungeRate";
                              const displayValue = isLinearRate ? value / ATC_MM_PER_SECOND_TO_MM_PER_MINUTE : value;
                              return (
                            <input className="inp w-24 !py-1 text-[10px]" type="number"
                              min={key === "stepOverPercent" ? 1 : 0.1}
                              max={key === "stepOverPercent" ? 100 : undefined}
                              step={key === "stepOverPercent" ? 1 : key === "spindleSpeed" ? 100 : 0.1}
                              aria-label={`T${tool.toolNumber} ${key}`} value={displayValue}
                              onChange={(event) => {
                                const nextValue = event.target.value === "" ? 0 : Number(event.target.value);
                                patchMachineTool(profile.id, tool.toolNumber, {
                                  [key]: isLinearRate ? nextValue * ATC_MM_PER_SECOND_TO_MM_PER_MINUTE : nextValue,
                                });
                              }} />
                              );
                            })()}
                            {key === "stepOverPercent" && (
                              <span className="block text-[9px] text-ink-500">{(tool.diameter * tool.stepOverPercent / 100).toFixed(2)} mm</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {profile.toolLibraryId === ATC_TDB_TOOL_LIBRARY_ID && (
                  <p className="mt-1 text-[9px] text-ink-500">
                    *TDB source step-down is read-only metadata; step-over is configurable as a percentage of cutter diameter.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
        <p className="hint mt-3">Only the 12 slots in ATC TOOLS.tdb are available. Source name, diameter, step-down, stepover, spindle RPM, feed and plunge settings are loaded for each tool; step-down, stepover, RPM, feed and plunge can be edited. Feed and plunge are shown in mm/sec like the Syntec tool editor; generated G-code converts them to mm/min for G94. T4 is 4 mm with 13 mm step-down, 40% stepover (1.6 mm), 15,000 RPM and 60/40 mm/sec feed/plunge. T5 is 5 mm with 13 mm step-down, 40% (2 mm), 15,000 RPM and 60/40 mm/sec; it remains reserved only for Ø5 mm sheet-clamping holes at a fixed 6 mm depth and is never assigned to part holes. T3 linear-clears non-slot grooves to 8 mm; T4 cuts profiles, drawer slots (10 mm), and shelf/drawer holes (12 mm). Special tool shapes such as roundover, ball-nose, and V-bit are not modeled as shaped geometry in the simulator. The app preserves the source values from ATC TOOLS.tdb; verify all settings against the physical tools/machine and backplot/air-run before cutting.</p>
      </div>
      {/* ---- hanging rail heights (suits / dresses) ---- */}
      <div id="settings-rails" className="card scroll-mt-24 p-5">
        <h2 className="card-h"><MoveVertical size={17} className="text-amber-400" /> Hanging rail heights</h2>
        <p className="hint mt-1">
          Center height of the rail measured from the <b>section bottom</b> (the row the rail lives in). The rail is hardware — no cut part is generated.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 mt-4">
          <Field label="Suits rail height (mm)">
            <Num className="!w-full" value={settings.railSuitsH} onChange={(v) => setSettings({ ...settings, railSuitsH: Math.max(0, Math.round(v)) })} />
          </Field>
          <Field label="Dresses rail height (mm)">
            <Num className="!w-full" value={settings.railDressesH} onChange={(v) => setSettings({ ...settings, railDressesH: Math.max(0, Math.round(v)) })} />
          </Field>
          <Field label="Double rail — lower (mm)">
            <Num className="!w-full" value={settings.railDouble1} onChange={(v) => setSettings({ ...settings, railDouble1: Math.max(0, Math.round(v)) })} />
          </Field>
          <Field label="Double rail — upper (mm)">
            <Num className="!w-full" value={settings.railDouble2} onChange={(v) => setSettings({ ...settings, railDouble2: Math.max(0, Math.round(v)) })} />
          </Field>
          <Field label="Auto shelves above rail — min gap (mm)">
            <Num className="!w-full" value={settings.railShelfMinGap} onChange={(v) => setSettings({ ...settings, railShelfMinGap: Math.max(50, Math.round(v)) })} />
          </Field>
        </div>
        <p className="hint mt-3">
          AUTO mode (default) fits as many shelves above the rail as possible while keeping EVERY gap — rail → shelf, shelf → shelf and shelf → top — at
          least this value, then spaces them evenly. MANUAL mode in a column's editor sets exact Y positions.
        </p>
      </div>

      <div id="settings-rules" className="card scroll-mt-24 p-5">
        <h2 className="card-h text-[14px]">📐 Panel size rules</h2>
        <ul className="mt-3 space-y-1.5 text-[12.5px] text-ink-300 font-mono">
          <li>• Carcass depth <span className="text-amber-300">D = depth − front thk − back thk</span></li>
          <li>• Side panel L / R <span className="text-amber-300">D × box height</span> (mirrored)</li>
          <li>• Top / Bottom / Row section <span className="text-amber-300">(width − 2×{settings.bodyThk}) × D</span></li>
          <li>• Shelf <span className="text-amber-300">column width − {settings.shelfIncrease} × (D − {settings.shelfFrontSetback})</span></li>
          <li>• Vertical divider <span className="text-amber-300">D × (row height − {settings.dividerDeduct})</span></li>
          <li>• Hidden drawer front <span className="text-amber-300">section width − {settings.hiddenFrontDeduct}</span>, inlaid {settings.hiddenFrontInset}mm</li>
          <li>• Drawer box (standard) <span className="text-amber-300">outer W − 33 − 49</span> · (hidden) <span className="text-amber-300">− 50 more</span></li>
          <li>• Drawer groove <span className="text-amber-300">{settings.grooveWidth}mm × (slider − {settings.grooveShorter}mm), {settings.grooveFromBottom}mm from bottom</span></li>
          <li>• Shelf pins <span className="text-amber-300">Ø{settings.holeDiameter}</span> · slide holes <span className="text-amber-300">Ø{settings.slideHoleDiameter}</span></li>
          <li>• Hanging rail: <span className="text-amber-300">2× Ø{settings.bitDiameter} pilot</span> per rail (one per rail end, at rail center height)</li>
          <li>• Hinge auto: <span className="text-amber-300">&lt;900→2 · 900-1799→3 · 1800-2399→4 · 2400-2999→5 · ≥3000→6</span> · cups 140mm from top &amp; bottom</li>
          <li>• Cover thickness: <span className="text-amber-300">0 = auto</span> (plywood {settings.bodyThk}mm / MDF {settings.mdfThk}mm)</li>
          <li>• New cabinets: <span className="text-amber-300">600 × 720 × 560</span>, toe kick OFF, MDF fronts OFF</li>
          <li>• Cut list: span panels + backs keep <span className="text-amber-300">grain along the length</span>, every other piece is <span className="text-amber-300">rotated once (L↔W)</span>, then grain lock applies</li>
        </ul>
      </div>
      </div>}

      {activeSection === "accounts" && <div id="settings-panel-accounts" role="tabpanel" aria-labelledby="settings-tab-accounts" tabIndex={0} className="space-y-3 focus:outline-none">
      {users && activeUserId && onSwitchUser && onCreateUser && onRenameUser && onDeleteUser && (
        <div id="settings-users" className="scroll-mt-24">
          <UsersCard
            users={users}
            activeUserId={activeUserId}
            settings={settings}
            onSwitchUser={onSwitchUser}
            onCreateUser={onCreateUser}
            onRenameUser={onRenameUser}
            onDeleteUser={onDeleteUser}
          />
        </div>
      )}

      <div id="settings-storage" className="scroll-mt-24"><OfflineStoragePanel userId={activeUserId} onSaveCurrent={onSaveSettings} /></div>
      </div>}
    </div>
  );
}

/** user management card — per-user settings/projects + raw storage export & import */
function UsersCard({
  users,
  activeUserId,
  settings,
  onSwitchUser,
  onCreateUser,
  onRenameUser,
  onDeleteUser,
}: {
  users: User[];
  activeUserId: string;
  settings: Settings;
  onSwitchUser: (id: string) => boolean | void;
  onCreateUser: (name: string) => boolean | void;
  onRenameUser: (id: string, name: string) => void;
  onDeleteUser: (id: string) => void;
}) {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameName, setRenameName] = useState("");
  const [renameError, setRenameError] = useState("");
  const [deleteCandidate, setDeleteCandidate] = useState<string | null>(null);
  const active = users.find((u) => u.id === activeUserId);

  const saveRename = (event: FormEvent) => {
    event.preventDefault();
    const name = renameName.trim();
    if (!name) { setRenameError("Enter a user name."); return; }
    if (users.some((user) => user.id !== renameId && user.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setRenameError("A user with this name already exists.");
      return;
    }
    if (renameId) onRenameUser(renameId, name);
    setRenameId(null);
    setRenameError("");
  };

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="card-h"><UsersIcon size={17} className="text-amber-400" /> Users</h2>
        <Btn size="sm" onClick={() => setSwitcherOpen(true)}><UserRound size={13} /> Switch user</Btn>
      </div>
      <p className="hint mt-1">
        Every user keeps their <b>own settings, cabinets, projects, customers and library</b> on this device. Switching users loads that user's
        saved data — changing a setting saves it to the <b>active user</b>.
      </p>
      <div className="mt-3 space-y-1.5">
        {users.map((u) => {
          const isActive = u.id === activeUserId;
          const savedSettings = isActive
            ? settings
            : safeParse<{ settings?: Partial<Settings> }>(loadRaw(userStorageKey(u.id, SETTINGS_VERSION)))?.settings;
          const profileCount = savedSettings?.drawerProfiles?.length ?? 0;
          const lengthCount = savedSettings?.drawerProfiles?.reduce((count, profile) => count + (profile.lengthsCm?.length ?? 0), 0) ?? 0;
          const ini =
            u.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => (w[0] ?? "").toUpperCase())
              .join("") || "?";
          return (
            <div key={u.id} className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 ${isActive ? "border-amber-400/40 bg-amber-400/10" : "border-white/[0.06] bg-ink-900/60"}`}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 to-amber-600 font-display text-[12px] font-bold text-ink-950">{ini}</span>
              <div className="min-w-0 flex-1">
                {renameId === u.id ? (
                  <form onSubmit={saveRename} className="flex min-w-0 items-center gap-1.5">
                    <input
                      autoFocus
                      className="inp !py-1 !px-2 text-[12px]"
                      aria-label={`Rename ${u.name}`}
                      value={renameName}
                      maxLength={48}
                      onChange={(e) => { setRenameName(e.target.value); setRenameError(""); }}
                    />
                    <button type="submit" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-glow text-ink-950" aria-label="Save user name" title="Save"><Check size={14} /></button>
                    <button type="button" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-400 hover:bg-white/[0.05]" aria-label="Cancel rename" title="Cancel" onClick={() => { setRenameId(null); setRenameError(""); }}><X size={14} /></button>
                    {renameError && <span className="text-[10px] text-red-300" role="alert">{renameError}</span>}
                  </form>
                ) : (
                  <>
                    <div className={`truncate text-[13px] font-semibold ${isActive ? "text-amber-200" : "text-ink-100"}`}>{u.name}</div>
                    <div className="font-mono text-[10px] text-ink-400">
                      {savedSettings ? `${savedSettings.bodyThk ?? "?"}mm board · ${profileCount} slide profiles · ${lengthCount} lengths` : "No saved setup yet"}
                      {!isActive && ` · last used ${new Date(u.lastActive).toLocaleDateString()}`}
                    </div>
                  </>
                )}
              </div>
              {isActive ? (
                <span className="rounded-md bg-amber-400/15 px-2 py-0.5 text-[10.5px] font-semibold text-amber-300">Active</span>
              ) : (
                <Btn size="sm" onClick={() => onSwitchUser(u.id)} title={`Open ${u.name}'s data`}>Open</Btn>
              )}
              <Btn
                size="sm"
                title={`Rename ${u.name}`}
                onClick={() => { setRenameId(u.id); setRenameName(u.name); setRenameError(""); setDeleteCandidate(null); }}
              >
                <Pencil size={12} /> Rename
              </Btn>
              {deleteCandidate === u.id && <span className="text-[10px] text-red-200">Deletes this user’s saved data.</span>}
              <Btn
                size="sm"
                variant="danger"
                title={`Delete ${u.name} and its saved data`}
                onClick={() => {
                  if (deleteCandidate === u.id) { onDeleteUser(u.id); setDeleteCandidate(null); }
                  else { setDeleteCandidate(u.id); setRenameId(null); }
                }}
              >
                <Trash2 size={12} /> {deleteCandidate === u.id ? "Confirm" : "Delete"}
              </Btn>
              {deleteCandidate === u.id && <Btn size="sm" variant="ghost" onClick={() => setDeleteCandidate(null)}>Cancel</Btn>}
            </div>
          );
        })}
      </div>
      <Btn size="sm" className="mt-3" onClick={() => setSwitcherOpen(true)}>
        <Plus size={13} /> New user
      </Btn>
      <UserSelectModal
        open={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        users={users}
        activeUserId={activeUserId}
        onSelect={(id) => onSwitchUser(id)}
        onCreate={(name) => onCreateUser(name)}
      />
      <div className="mt-4 flex gap-2 flex-wrap">
        <Btn size="sm" title="Download this user's raw saved data as .json" onClick={() => exportRawStorage(active?.name ?? "user", activeUserId)}>
          <Download size={12} /> Export this user's storage
        </Btn>
        <Btn size="sm" title="Import a previously exported user-storage .json — replaces the active user's saved data" onClick={() => importRef.current?.click()}>
          <Upload size={12} /> Import storage backup
        </Btn>
        <input
          ref={importRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importRawStorage(f, activeUserId, active?.name ?? "user");
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}

/** export only the ACTIVE user's raw storage blob */
function exportRawStorage(userName: string, activeUserId: string) {
  try {
    const data = loadRaw(userStorageKey(activeUserId, SETTINGS_VERSION));
    if (!data) {
      alert("No saved data found for this user yet.");
      return;
    }
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cnc-user-${userName.replace(/[^\w\- ]+/g, "")}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch {}
}

/** import a previously exported user-storage backup into the ACTIVE user */
function importRawStorage(f: File, activeUserId: string, userName: string) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result ?? ""));
      if (!data || typeof data !== "object" || (!data.settings && !data.cabinets && !data.project)) {
        alert("This file doesn't look like a CNC-PRO storage backup (expected settings / cabinets / project).");
        return;
      }
      if (!confirm(`Import this backup into "${userName}"'s storage? Their current saved data will be replaced.`)) return;
      const res = saveRaw(userStorageKey(activeUserId, SETTINGS_VERSION), JSON.stringify(data));
      if (!res.ok) {
        alert(`Import failed: ${res.error}`);
        return;
      }
      alert(`Imported into "${userName}". Reloading…`);
      window.location.reload();
    } catch (err) {
      alert("Could not read the backup file: " + (err as Error).message);
    }
  };
  reader.readAsText(f);
}

function OfflineStoragePanel({ userId, onSaveCurrent }: { userId?: string; onSaveCurrent?: () => { ok: boolean; error?: string } }) {
  const [info, setInfo] = useState(() => storageInfo());
  const [backs, setBacks] = useState(() => listBackups(SETTINGS_VERSION, userId));
  const [restoreCandidate, setRestoreCandidate] = useState<string | null>(null);
  const [restoreMessage, setRestoreMessage] = useState("");
  const [log, setLog] = useState(() => {
    try {
      return localStorage.getItem("cnc-error-log") || "";
    } catch {
      return "";
    }
  });
  useEffect(() => {
    const id = setInterval(() => {
      setInfo(storageInfo());
      setBacks(listBackups(SETTINGS_VERSION, userId));
      try {
        setLog(localStorage.getItem("cnc-error-log") || "");
      } catch {}
    }, 3000);
    return () => clearInterval(id);
  }, []);
  const userBackupPrefix = userId ? `cnc-backup-v${SETTINGS_VERSION}-u-${userId}-` : "";
  const restorableBackups = userId ? backs.filter((backup) => backup.key.startsWith(userBackupPrefix)) : backs;
  const clearableBackups = userId ? restorableBackups : backs;
  const restoreBackup = (backupKey: string) => {
    const raw = loadRaw(backupKey);
    const data = safeParse<Record<string, unknown>>(raw);
    if (!raw || !data || !(data.settings || data.cabinets || data.project)) {
      setRestoreMessage("This backup cannot be read as a CNC-PRO project.");
      return;
    }
    const saved = onSaveCurrent?.();
    if (saved && !saved.ok) {
      setRestoreMessage(`Restore stopped because the current state could not be saved: ${saved.error || "storage unavailable"}`);
      return;
    }
    const currentKey = userId ? userStorageKey(userId, SETTINGS_VERSION) : `cnc-cabinet-designer-pro-v${SETTINGS_VERSION}`;
    const current = loadRaw(currentKey);
    if (current && userId) rotateBackups(SETTINGS_VERSION, current, userId);
    const result = saveRaw(currentKey, raw);
    if (!result.ok) {
      setRestoreMessage(`Restore failed: ${result.error || "browser storage rejected the backup"}`);
      return;
    }
    window.location.reload();
  };
  return (
    <div className="card p-5 border-amber-400/20">
      <h2 className="card-h"><HardDrive size={17} className="text-amber-400" /> Offline & Plane Mode — Storage Diagnostics</h2>
      <p className="hint mt-1">100% offline — no CDN, no fonts, no cloud. Works file://, PWA, plane mode. Auto-migration, quota handling, IndexedDB fallback, backup rotation.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/[0.07] bg-ink-900/60 p-3">
          <div className="text-[11px] uppercase tracking-wide text-ink-400">LocalStorage used</div>
          <div className="mt-1 font-mono text-[18px] font-bold text-amber-300">{Math.round(info.used / 1024)} KB</div>
          <div className="text-[11px] text-ink-400">{info.percent}% of ~5MB • {info.count} keys</div>
          <div className="mt-2 h-1.5 rounded-full bg-ink-700 overflow-hidden"><div className={`h-full ${info.percent > 85 ? "bg-red-400" : info.percent > 70 ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${Math.min(100, info.percent)}%` }} /></div>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-ink-900/60 p-3">
          <div className="text-[11px] uppercase tracking-wide text-ink-400">Offline mode</div>
          <div className="mt-1 flex items-center gap-2">
            {typeof navigator !== "undefined" && !navigator.onLine ? <WifiOff size={16} className="text-amber-300" /> : <ShieldCheck size={16} className="text-emerald-400" />}
            <span className="font-mono text-[13px] text-ink-100">{location.protocol === "file:" ? "FILE:// SINGLE-FILE" : typeof navigator !== "undefined" && navigator.onLine ? "ONLINE (but offline-ready)" : "OFFLINE / PLANE MODE"}</span>
          </div>
          <div className="text-[11px] text-ink-400 mt-1">SW: {"serviceWorker" in navigator ? (location.protocol === "file:" ? "N/A file:// (single-file works)" : "supported — v18 offline cache") : "not supported"}</div>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-ink-900/60 p-3">
          <div className="text-[11px] uppercase tracking-wide text-ink-400">Backups (last 5 kept)</div>
          <div className="mt-1 font-mono text-[13px] text-ink-100">{userId ? restorableBackups.length : backs.length} backups</div>
          <div className="text-[11px] text-ink-400">Auto every 60s • rotation • IndexedDB fallback</div>
          <div className="mt-2 flex gap-1.5 flex-wrap">
            {(userId ? restorableBackups : backs).slice(0, 3).map((b) => (
              <span key={b.key} className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-mono text-ink-400">{b.date.slice(0, 19)} {Math.round(b.size / 1024)}KB</span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-white/[0.06] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[12px] font-semibold text-ink-200">Restore this user’s backup</div>
            <div className="text-[10.5px] text-ink-500">Restoring saves the current state as a recovery point first.</div>
          </div>
          {restoreMessage && <span className="text-[10.5px] text-red-300" role="alert">{restoreMessage}</span>}
        </div>
        {restorableBackups.length ? (
          <div className="mt-2 space-y-1">
            {restorableBackups.map((backup) => (
              <div key={backup.key} className="flex items-center justify-between gap-2 rounded-md bg-ink-900/60 px-2.5 py-1.5">
                <span className="min-w-0 truncate font-mono text-[10.5px] text-ink-300">{backup.date} · {Math.max(1, Math.round(backup.size / 1024))} KB</span>
                <div className="flex shrink-0 items-center gap-1">
                  {restoreCandidate === backup.key && <Btn size="sm" variant="ghost" onClick={() => setRestoreCandidate(null)}>Cancel</Btn>}
                  <Btn
                    size="sm"
                    variant={restoreCandidate === backup.key ? "warn" : "default"}
                    onClick={() => {
                      if (restoreCandidate === backup.key) restoreBackup(backup.key);
                      else { setRestoreMessage(""); setRestoreCandidate(backup.key); }
                    }}
                  >
                    {restoreCandidate === backup.key ? "Confirm restore" : "Restore"}
                  </Btn>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-[11px] text-ink-500">No backups exist for this user yet.</p>
        )}
      </div>

      <div className="mt-4 flex gap-2 flex-wrap">
        <Btn size="sm" onClick={() => { setInfo(storageInfo()); setBacks(listBackups(SETTINGS_VERSION, userId)); }}><HardDrive size={12} /> Refresh</Btn>
        <Btn size="sm" variant="danger" disabled={!clearableBackups.length} onClick={() => {
          if (!confirm(`Clear ${clearableBackups.length} backup${clearableBackups.length === 1 ? "" : "s"} for this user? Current project stays.`)) return;
          clearableBackups.forEach((b) => { try { localStorage.removeItem(b.key); } catch {} });
          setBacks(listBackups(SETTINGS_VERSION, userId));
        }}><Trash size={12} /> Clear backups</Btn>
        <Btn size="sm" onClick={() => {
          try {
            const data = loadRaw(userId ? userStorageKey(userId, SETTINGS_VERSION) : `cnc-cabinet-designer-pro-v${SETTINGS_VERSION}`);
            if (!data) { alert("No saved project found"); return; }
            const blob = new Blob([data], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `cnc-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
          } catch {}
        }}><Download size={12} /> Export raw storage</Btn>
        <Btn size="sm" onClick={() => {
          try {
            localStorage.removeItem("cnc-error-log");
            setLog("");
          } catch {}
        }}>Clear error log</Btn>
      </div>

      {log && (
        <div className="mt-4 rounded-lg border border-red-400/20 bg-red-400/[0.04] p-3">
          <div className="text-[11px] uppercase tracking-wide text-red-300 mb-1">Error log (last 20KB, plane-mode debug)</div>
          <pre className="max-h-[120px] overflow-auto text-[10px] font-mono text-red-200/80 whitespace-pre-wrap">{log.slice(-3000)}</pre>
        </div>
      )}

      <div className="mt-4 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] text-ink-400 leading-relaxed">
        <b className="text-ink-200">Plane mode checklist:</b> No external URLs in build (verified) • Worker inline blob works file:// • Textures procedural canvas • Downloads via Blob+fallback • Hash share links offline • 3D PNG screenshot in localStorage for BOM report • Drag-drop .json works offline • PWA manifest v2 with shortcuts • SW v2 cache-first + navigation fallback • Beforeunload dirty guard • Backup rotation + IndexedDB fallback when quota full.
      </div>
    </div>
  );
}
