import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Crosshair,
  FileDown,
  FilePlus2,
  FolderDown,
  FolderOpen,
  Layers2,
  Link2,
  LayoutList,
  Move3d,
  Package,
  PencilRuler,
  Save,
  Settings2,
  Zap,
  HardDrive,
  AlertTriangle,
  LogOut,
  UserRound,
  Cpu,
  ChevronDown,
} from "lucide-react";
import type { Cabinet, ColumnSpec, Customer, PanelItem, ProjectInfo, Settings, User } from "./types";
import { normalizeBomCurrency, sanitizeBomUnitCosts } from "./lib/bomCosting";
import {
  DEFAULT_SETTINGS,
  PROJECT_TYPES,
  SETTINGS_VERSION,
  builtinLibrary,
  duplicateCabinet,
  makeCabinet,
  migrateCabinet,
  migratePanel,
  migrateSettings,
  nextCopyName,
  type LibraryItem,
} from "./lib/defaults";
import { allParts, drillOps, type CutListOverrides, type GrainOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "./lib/model";
import { download, readProjectFile } from "./lib/export";
import { buildShareUrl, clearShareParam, decodeProject, shareParamFromUrl } from "./lib/share";
import { findLatestPersistedKey, loadRaw, saveRaw, rotateBackups, idbSet, idbGet, storageInfo, safeParse, listBackups } from "./lib/storage";
import { createUser, deleteUser, ensureActiveUser, listUsers, renameUser, setActiveUserId, userStorageKey } from "./lib/users";
import { collectProductionIssues, summarizeProductionIssues, type ProductionIssue } from "./lib/preflight";
import { useDebounced } from "./lib/useDebounced";
import { Btn } from "./components/ui";
import { OfflineBadge } from "./components/OfflineBadge";
import { UserSelectModal, SKIP_USER_GATE_KEY } from "./components/UserSelectModal";
import { ProjectTab } from "./tabs/ProjectTab";
import { EditTab } from "./tabs/EditTab";
import { View3DTab } from "./tabs/View3DTab";
import { View2DTab } from "./tabs/View2DTab";
import { CutListTab } from "./tabs/CutListTab";
import { NestingTab } from "./tabs/NestingTab";
import { DrillTab } from "./tabs/DrillTab";
import { CncTab } from "./tabs/CncTab";
import { DxfTab } from "./tabs/DxfTab";
import { SettingsTab } from "./tabs/SettingsTab";
import { BomTab } from "./tabs/BomTab";
import { PlanTab } from "./tabs/PlanTab";

type TabId = "project" | "edit" | "view3d" | "view2d" | "plan" | "cut" | "nest" | "drill" | "cnc" | "dxf" | "bom" | "settings";

const EMPTY_PANELS: PanelItem[] = [];

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: "project", label: "Project", icon: <LayoutList size={15} /> },
  { id: "edit", label: "Edit Cabinet", icon: <PencilRuler size={15} /> },
  { id: "view3d", label: "3D View", icon: <Move3d size={15} /> },
  { id: "view2d", label: "Front View", icon: <Layers2 size={15} /> },
  { id: "plan", label: "Plan View", icon: <LayoutList size={15} /> },
  { id: "cut", label: "Cut List", icon: <LayoutList size={15} /> },
  { id: "nest", label: "Nesting", icon: <Package size={15} /> },
  { id: "drill", label: "Drilling", icon: <Crosshair size={15} /> },
  { id: "cnc", label: "CNC Sim", icon: <Cpu size={15} /> },
  { id: "dxf", label: "DXF Export", icon: <FolderDown size={15} /> },
  { id: "bom", label: "BOM / Hardware", icon: <Package size={15} /> },
  { id: "settings", label: "Settings", icon: <Settings2 size={15} /> },
];

const LS_KEY = `cnc-cabinet-designer-pro-v${SETTINGS_VERSION}`;
/** pre-user-era key — adopted once into the "Default" user (kept as a backup) */

interface PersistState {
  settings: Settings;
  cabinets: Cabinet[];
  project: ProjectInfo;
  customers: Customer[];
  library: LibraryItem[];
  grain: GrainOverrides;
  rotation: RotationOverrides;
  skipNest: SkipNestOverrides;
  sizeOverride: SizeOverrides;
  cutListOverrides: CutListOverrides;
}

const defaultProject = (): ProjectInfo => ({
  name: "Untitled Project",
  type: PROJECT_TYPES[0],
  customerId: null,
  status: "draft",
  notes: "",
  bomCurrency: "USD",
  bomUnitCosts: {},
  panels: [],
});

/** force every loaded panel to finite numbers (3D-blank defense, see migratePanel) */
const sanitizeProject = (p: ProjectInfo): ProjectInfo => ({
  ...p,
  bomCurrency: normalizeBomCurrency(p.bomCurrency),
  bomUnitCosts: sanitizeBomUnitCosts(p.bomUnitCosts),
  panels: (p.panels ?? []).map(migratePanel),
});

function demoCabinets(settings: Settings = DEFAULT_SETTINGS): Cabinet[] {
  return [
    makeCabinet("base", 600, 720, 560, "Base-01", settings),
    makeCabinet("wall", 800, 720, 350, "Wall-01", settings),
    makeCabinet("custom", 900, 720, 560, "Custom-01", settings),
  ];
}

/** parse one persisted project blob into app state (null when absent/corrupt) */
function parsePersisted(raw: string | null): PersistState | null {
  if (!raw) return null;
  try {
    const data = safeParse<any>(raw);
    if (!data) return null;
    const saved: LibraryItem[] = Array.isArray(data.library) ? data.library.filter((l: LibraryItem) => !l.builtin) : [];
    return {
      settings: migrateSettings(data.settings),
      cabinets: (Array.isArray(data.cabinets) ? data.cabinets : []).map(migrateCabinet),
      project: sanitizeProject({ ...defaultProject(), ...(data.project ?? {}) }),
      customers: Array.isArray(data.customers) ? data.customers : [],
      library: [...builtinLibrary(migrateSettings(data.settings)), ...saved],
      grain: data.grain && typeof data.grain === "object" ? data.grain : {},
      rotation: data.rotation && typeof data.rotation === "object" ? data.rotation : {},
      skipNest: data.skipNest && typeof data.skipNest === "object" ? data.skipNest : {},
      sizeOverride: data.sizeOverride && typeof data.sizeOverride === "object" ? data.sizeOverride : {},
      cutListOverrides: data.cutListOverrides && typeof data.cutListOverrides === "object" ? data.cutListOverrides : {},
    };
  } catch {
    return null;
  }
}

/** the state a brand-new user (or brand-new install) starts with */
const freshState = (): PersistState => ({
  settings: { ...DEFAULT_SETTINGS },
  cabinets: demoCabinets(),
  project: defaultProject(),
  customers: [],
  library: builtinLibrary(DEFAULT_SETTINGS),
  grain: {},
  rotation: {},
  skipNest: {},
  sizeOverride: {},
  cutListOverrides: {},
});

/** load ONE user's project blob — per-user key only, no cross-user fallback */
function loadPersistedForUser(userId: string): PersistState {
  const raw = loadRaw(userStorageKey(userId, SETTINGS_VERSION));
  if (raw) {
    const parsed = parsePersisted(raw);
    if (parsed) return parsed;
    // corrupt blob — keep a recoverable copy BEFORE falling back to demo data
    // (autosave would otherwise overwrite the only evidence of the project)
    try {
      rotateBackups(SETTINGS_VERSION, raw, `corrupt-${userId}`);
    } catch {}
  }
  return freshState();
}

export default function App() {
  /* ---- multi-user bootstrap (once): adopt a legacy install into a "Default" user, then load that user ---- */
  const [boot] = useState(() => {
    const legacyRaw = loadRaw(findLatestPersistedKey(SETTINGS_VERSION) || LS_KEY) || loadRaw(LS_KEY);
    const res = ensureActiveUser(SETTINGS_VERSION, !!legacyRaw);
    if (res.migratedFromLegacy && legacyRaw && !loadRaw(userStorageKey(res.user.id, SETTINGS_VERSION))) {
      // adopt the legacy blob as this user's project — the legacy key is kept as a backup
      saveRaw(userStorageKey(res.user.id, SETTINGS_VERSION), legacyRaw);
    }
    return { user: res.user, users: res.users, state: loadPersistedForUser(res.user.id) };
  });
  const [activeUserId, setActiveUserIdState] = useState<string>(boot.user.id);
  const [users, setUsers] = useState<User[]>(boot.users);
  const [settings, setSettingsState] = useState<Settings>(boot.state.settings);
  const [cabinets, setCabinetsState] = useState<Cabinet[]>(boot.state.cabinets);
  const [project, setProjectState] = useState<ProjectInfo>(boot.state.project);
  const [customers, setCustomersState] = useState<Customer[]>(boot.state.customers);
  const [library, setLibraryState] = useState<LibraryItem[]>(boot.state.library);
  const [grain, setGrainState] = useState<GrainOverrides>(boot.state.grain);
  const [rotation, setRotationState] = useState<RotationOverrides>(boot.state.rotation);
  const [skipNest, setSkipNestState] = useState<SkipNestOverrides>(boot.state.skipNest);
  const [sizeOverride, setSizeOverrideState] = useState<SizeOverrides>(boot.state.sizeOverride);
  const [cutListOverrides, setCutListOverridesState] = useState<CutListOverrides>(boot.state.cutListOverrides);
  const panels = project.panels ?? EMPTY_PANELS;
  const setPanels = useCallback((fn: (p: PanelItem[]) => PanelItem[]) => {
    setProjectState((p) => ({ ...p, panels: fn(p.panels ?? []) }));
  }, []);
  const [tab, setTab] = useState<TabId>("project");
  const [selectedId, setSelectedId] = useState<string | null>(boot.state.cabinets[0]?.id ?? null);
  const [saveFlash, setSaveFlash] = useState(false);
  const [shareFlash, setShareFlash] = useState(false);
  const [headerRevealed, setHeaderRevealed] = useState(true);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const headerContentRef = useRef<HTMLDivElement | null>(null);
  const [headerContentHeight, setHeaderContentHeight] = useState(0);
  const headerHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(new Date());
  const [quotaWarn, setQuotaWarn] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const clearHeaderHideTimer = useCallback(() => {
    if (headerHideTimer.current) clearTimeout(headerHideTimer.current);
    headerHideTimer.current = null;
  }, []);
  const scheduleHeaderHide = useCallback(() => {
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    clearHeaderHideTimer();
    headerHideTimer.current = setTimeout(() => {
      if (!headerRef.current?.contains(document.activeElement)) setHeaderRevealed(false);
      headerHideTimer.current = null;
    }, 900);
  }, [clearHeaderHideTimer]);
  useEffect(() => {
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    headerHideTimer.current = setTimeout(() => {
      if (!headerRef.current?.contains(document.activeElement)) setHeaderRevealed(false);
      headerHideTimer.current = null;
    }, 1800);
    return clearHeaderHideTimer;
  }, [clearHeaderHideTimer]);
  useEffect(() => {
    const content = headerContentRef.current;
    if (!content) return;
    const measure = () => setHeaderContentHeight(content.scrollHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const revealFromTopEdge = (event: PointerEvent) => {
      if (event.pointerType !== "touch" && event.clientY <= 24 && window.matchMedia("(min-width: 1024px)").matches) {
        clearHeaderHideTimer();
        setHeaderRevealed(true);
      }
    };
    window.addEventListener("pointermove", revealFromTopEdge);
    return () => window.removeEventListener("pointermove", revealFromTopEdge);
  }, [clearHeaderHideTimer]);
  /** launch gate — choose / create a user before entering (skippable via checkbox) */
  const [gateOpen, setGateOpen] = useState(() => {
    try {
      return localStorage.getItem(SKIP_USER_GATE_KEY) !== "1";
    } catch {
      return true;
    }
  });
  /** true when the gate was opened from inside the app (logout / switch) — then it can be cancelled back */
  const [gateClosable, setGateClosable] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastFileRef = useRef<string | null>(null);
  const [clipboard, setClipboard] = useState<{ kind: "column"; col: ColumnSpec } | null>(null);
  const dirtyRef = useRef(false);
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, currentTab: TabId) => {
    const currentIndex = TABS.findIndex((item) => item.id === currentTab);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    const nextTab = TABS[nextIndex].id;
    setTab(nextTab);
    document.getElementById(`app-tab-${nextTab}`)?.focus();
  };

  // PWA install prompt
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // import shared project from URL hash
  useEffect(() => {
    const p = shareParamFromUrl();
    if (!p) return;
    void decodeProject(p).then((data) => {
      if (!data) return;
      if (data.settings) setSettingsState(migrateSettings(data.settings as Partial<Settings>));
      if (Array.isArray(data.cabinets)) setCabinetsState((data.cabinets as Cabinet[]).map(migrateCabinet));
      if (data.project) setProjectState(sanitizeProject({ ...defaultProject(), ...(data.project as object) }));
      if (Array.isArray(data.customers)) setCustomersState(data.customers as Customer[]);
      if (Array.isArray(data.library))
        setLibraryState([...builtinLibrary(settings), ...(data.library as LibraryItem[]).filter((l) => !l.builtin)]);
      if (data.grain && typeof data.grain === "object") setGrainState(data.grain as GrainOverrides);
      if (data.rotation && typeof data.rotation === "object") setRotationState(data.rotation as RotationOverrides);
      if (data.skipNest && typeof data.skipNest === "object") setSkipNestState(data.skipNest as SkipNestOverrides);
      if (data.sizeOverride && typeof data.sizeOverride === "object") setSizeOverrideState(data.sizeOverride as SizeOverrides);
      setCutListOverridesState(data.cutListOverrides && typeof data.cutListOverrides === "object" ? data.cutListOverrides as CutListOverrides : {});
      clearShareParam();
      alert("Shared project loaded from the link.");
    });
  }, []);

  // per-user autosave — each user's settings/project blob lives under their own key
  const userLsKey = userStorageKey(activeUserId, SETTINGS_VERSION);

  // robust autosave with quota handling, backup rotation, idb fallback
  useEffect(() => {
    dirtyRef.current = true;
    setIsDirty(true);
    const t = setTimeout(() => {
      try {
        const payload = JSON.stringify({ settings, cabinets, project, customers, library: library.filter((l) => !l.builtin), grain, rotation, skipNest, sizeOverride, cutListOverrides });
        const res = saveRaw(userLsKey, payload);
        if (!res.ok) {
          if (res.quota) {
            setQuotaWarn(`Storage full (${storageInfo().percent}%). Export your project as .json to free space. Old backups will be trimmed.`);
            // try to free oldest backups — THIS USER's backups first
            const backs = listBackups(SETTINGS_VERSION, activeUserId);
            if (backs.length > 2) {
              try {
                const oldest = backs[backs.length - 1];
                localStorage.removeItem(oldest.key);
                // retry
                const retry = saveRaw(userLsKey, payload);
                if (retry.ok) setQuotaWarn(null);
              } catch {}
            }
            // IndexedDB fallback
            void idbSet(userLsKey, payload);
          } else {
            setQuotaWarn(`Save failed: ${res.error}`);
            void idbSet(userLsKey, payload).then((ok) => {
              if (ok) setQuotaWarn("Save failed — a copy was kept in the offline fallback storage (IndexedDB).");
            });
          }
        } else {
          setQuotaWarn(null);
          // rotate backups every 10 saves or 60s
          try {
            const last = localStorage.getItem("cnc-last-backup-ts");
            const now = Date.now();
            if (!last || now - parseInt(last, 10) > 60000) {
              rotateBackups(SETTINGS_VERSION, payload, activeUserId);
              localStorage.setItem("cnc-last-backup-ts", String(now));
            }
          } catch {}
          dirtyRef.current = false;
          setIsDirty(false);
          setLastSavedAt(new Date());
        }
      } catch (e: any) {
        setQuotaWarn(`Autosave error: ${String(e?.message || e).slice(0, 200)}`);
        try {
          void idbSet(userLsKey, JSON.stringify({ settings, cabinets, project, customers, library: library.filter((l) => !l.builtin), grain, rotation, skipNest, sizeOverride, cutListOverrides }));
        } catch {}
      }
    }, 400);
    return () => clearTimeout(t);
  }, [settings, cabinets, project, customers, library, grain, rotation, skipNest, sizeOverride, cutListOverrides, userLsKey]);

  // IndexedDB recovery — when a save once failed (quota), the blob lives only
  // in the fallback store. If the localStorage blob is missing at startup,
  // restore it so the work is not silently replaced by the demo project.
  const idbRecoveredRef = useRef<string | null>(null);
  useEffect(() => {
    if (idbRecoveredRef.current === userLsKey) return;
    idbRecoveredRef.current = userLsKey;
    void (async () => {
      try {
        if (loadRaw(userLsKey)) return; // localStorage copy is fine
        const fb = await idbGet(userLsKey);
        if (!fb) return;
        const parsed = parsePersisted(fb);
        if (!parsed || parsed.cabinets.length === 0) return;
        if (saveRaw(userLsKey, fb).ok) {
          setSettingsState(parsed.settings);
          setCabinetsState(parsed.cabinets);
          setProjectState(parsed.project);
          setCustomersState(parsed.customers);
          setLibraryState(parsed.library);
          setGrainState(parsed.grain);
          setRotationState(parsed.rotation);
          setSkipNestState(parsed.skipNest);
          setSizeOverrideState(parsed.sizeOverride);
          setCutListOverridesState(parsed.cutListOverrides);
          setSelectedId(parsed.cabinets[0]?.id ?? null);
          setQuotaWarn("Recovered your project from the offline fallback storage.");
        }
      } catch {}
    })();
  }, [userLsKey]);

  // beforeunload warning if dirty and no file saved
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const setCabinets = useCallback((fn: (c: Cabinet[]) => Cabinet[]) => setCabinetsState(fn), []);
  const updateCabinet = useCallback(
    (id: string, fn: (c: Cabinet) => Cabinet) => setCabinetsState((prev) => prev.map((c) => (c.id === id ? fn(c) : c))),
    []
  );
  const setCustomers = useCallback((fn: (c: Customer[]) => Customer[]) => setCustomersState(fn), []);

  /* ---- multi-user: switch / create / rename / delete ---- */
  /** latest state snapshot for flush-on-switch (avoids stale closures) */
  const stateRef = useRef({ settings, cabinets, project, customers, library, grain, rotation, skipNest, sizeOverride, cutListOverrides });
  stateRef.current = { settings, cabinets, project, customers, library, grain, rotation, skipNest, sizeOverride, cutListOverrides };

  /** users deleted in this session — flush-on-switch must never write state
   *  back into a deleted user's blob (it used to resurrect the storage key) */
  const deletedUserIdsRef = useRef<Set<string>>(new Set());

  /** write the complete current state into the active user's blob right now */
  const saveActiveUserNow = useCallback(() => {
    if (deletedUserIdsRef.current.has(activeUserId)) return { ok: false, quota: false, error: "This user was deleted." };
    try {
      const s = stateRef.current;
      const result = saveRaw(userStorageKey(activeUserId, SETTINGS_VERSION), JSON.stringify({ ...s, library: s.library.filter((l) => !l.builtin) }));
      if (result.ok) dirtyRef.current = false;
      return result;
    } catch (error) {
      return { ok: false, quota: false, error: String((error as Error)?.message || error) };
    }
  }, [activeUserId]);
  const switchToUser = useCallback(
    (id: string) => {
      if (id === activeUserId) return true;
      const saveResult = saveActiveUserNow();
      if (!saveResult.ok && !deletedUserIdsRef.current.has(activeUserId)) {
        setActiveUserId(activeUserId, SETTINGS_VERSION);
        setUsers(listUsers(SETTINGS_VERSION));
        setQuotaWarn(`Cannot switch users because the current user's data could not be saved: ${saveResult.error || "browser storage is unavailable"}`);
        return false;
      }
      setActiveUserId(id, SETTINGS_VERSION);
      const st = loadPersistedForUser(id);
      setActiveUserIdState(id);
      setUsers(listUsers(SETTINGS_VERSION));
      setSettingsState(st.settings);
      setCabinetsState(st.cabinets);
      setProjectState(st.project);
      setCustomersState(st.customers);
      setLibraryState(st.library);
      setGrainState(st.grain);
      setRotationState(st.rotation);
      setSkipNestState(st.skipNest);
      setSizeOverrideState(st.sizeOverride);
      setCutListOverridesState(st.cutListOverrides);
      setSelectedId(st.cabinets[0]?.id ?? null);
      setTab("project");
      lastFileRef.current = null;
      dirtyRef.current = false;
      setQuotaWarn(null);
      return true;
    },
    [activeUserId, saveActiveUserNow],
  );

  const handleCreateUser = useCallback(
    (name: string) => {
      const u = createUser(name, SETTINGS_VERSION);
      setUsers(listUsers(SETTINGS_VERSION));
      return switchToUser(u.id);
    },
    [switchToUser],
  );

  const handleRenameUser = useCallback((id: string, name: string) => {
    renameUser(id, name, SETTINGS_VERSION);
    setUsers(listUsers(SETTINGS_VERSION));
  }, []);

  const handleDeleteUser = useCallback(
    (id: string) => {
      // mark deleted BEFORE any switch: the automatic flush-on-switch writes
      // the still-mounted state into the outgoing user's key, which used to
      // resurrect a just-deleted user's storage blob
      deletedUserIdsRef.current.add(id);
      deleteUser(id, SETTINGS_VERSION);
      const rest = listUsers(SETTINGS_VERSION);
      if (rest.length === 0) {
        // last user deleted — recreate a fresh "Default" (factory reset for this browser)
        const u = createUser("Default", SETTINGS_VERSION);
        setUsers(listUsers(SETTINGS_VERSION));
        switchToUser(u.id);
        return;
      }
      setUsers(rest);
      if (id === activeUserId) switchToUser(rest[0].id);
    },
    [activeUserId, switchToUser],
  );

  /** logout — persist the active user, then show the user picker (no passwords; pick another user) */
  const logout = useCallback(() => {
    const saveResult = saveActiveUserNow();
    if (!saveResult.ok) {
      setQuotaWarn(`Cannot switch users because the current user's data could not be saved: ${saveResult.error || "browser storage is unavailable"}`);
      return;
    }
    dirtyRef.current = false;
    setGateClosable(true);
    setGateOpen(true);
  }, [saveActiveUserNow]);

  const settledCabinets = useDebounced(cabinets, 180);
  const settledSettings = useDebounced(settings, 180);
  const settledPanels = useDebounced(panels, 180);
  const settledSizeOverride = useDebounced(sizeOverride, 180);
  const checksPending =
    settledCabinets !== cabinets ||
    settledSettings !== settings ||
    settledPanels !== panels ||
    settledSizeOverride !== sizeOverride;
  const projectPreflight = useMemo(
    () => summarizeProductionIssues(collectProductionIssues(settledCabinets, settledSettings, settledPanels, settledSizeOverride, grain, rotation, skipNest, cutListOverrides)),
    [settledCabinets, settledSettings, settledPanels, settledSizeOverride, grain, rotation, skipNest, cutListOverrides],
  );
  const confirmProjectAction = useCallback(
    (label: string) => {
      const currentPreflight = checksPending
        ? summarizeProductionIssues(collectProductionIssues(cabinets, settings, panels, sizeOverride, grain, rotation, skipNest, cutListOverrides))
        : projectPreflight;
      if (currentPreflight.blocking === 0) return true;
      return window.confirm(`${label} is blocked by ${currentPreflight.blocking} preflight error${currentPreflight.blocking === 1 ? "" : "s"}. Review the issues and continue anyway?`);
    },
    [cabinets, checksPending, cutListOverrides, grain, panels, projectPreflight, rotation, settings, sizeOverride, skipNest],
  );
  const navigateToProductionIssue = useCallback((issue: ProductionIssue) => {
    if (issue.cabinetId && cabinets.some((cabinet) => cabinet.id === issue.cabinetId)) {
      setSelectedId(issue.cabinetId);
    }
    if (issue.targetTab) setTab(issue.targetTab);
  }, [cabinets]);

  const stats = useMemo(() => {
    const parts = allParts(settledCabinets, settledSettings);
    const holes = drillOps(settledCabinets, settledSettings).filter((o) => o.x >= 0).length;
    return { cabs: settledCabinets.length, parts: parts.reduce((a, p) => a + p.qty, 0), holes, units: settledCabinets.reduce((a, c) => a + Math.max(1, c.qty), 0) };
  }, [settledCabinets, settledSettings]);

  const newProject = () => {
    const hasWork = cabinets.length > 0 || (project.name && project.name !== "Untitled Project") || panels.length > 0;
    if (hasWork && !window.confirm("Start a new project? Unsaved editor changes will be cleared. The current project will be kept in the browser backup history.")) return;
    // Keep a recoverable snapshot before autosave replaces the active project with
    // the blank one. This makes New safe without forcing an unexpected download.
    if (hasWork) {
      try {
        rotateBackups(SETTINGS_VERSION, JSON.stringify({ version: SETTINGS_VERSION, settings, cabinets, project, customers, library: library.filter((l) => !l.builtin), grain, rotation, skipNest, sizeOverride, cutListOverrides }), activeUserId);
      } catch {}
    }
    setCabinetsState([]);
    setProjectState(defaultProject());
    // Customers, materials/settings, and the cabinet library are shared resources;
    // keep them available in the new project.
    setGrainState({});
    setRotationState({});
    setSkipNestState({});
    setSizeOverrideState({});
    setCutListOverridesState({});
    setSelectedId(null);
    setTab("project");
    lastFileRef.current = null;
    dirtyRef.current = false;
    setIsDirty(false);
    setLastSavedAt(new Date());
  };

  const saveProject = (asNew = false) => {
    if (!confirmProjectAction("Saving this project")) return;
    // a previous filename carries ".json" — strip the EXTENSION before the
    // char filter, otherwise "foo.json" sanitizes to "foojson" and every next
    // save grows another suffix ("foojson.json", "foojsonjson.json", …)
    let name = ((lastFileRef.current ?? "").replace(/\.json$/i, "") || project.name || "cabinet-project").replace(/[^\w\- ]+/g, "").trim() || "cabinet-project";
    const untitled = !project.name || project.name.trim() === "Untitled Project";
    if (asNew || (untitled && !lastFileRef.current)) {
      const input = window.prompt(asNew ? "Save project as…" : "Name this project…", project.name && !untitled ? project.name : "cabinet-project");
      if (input === null) return;
      const trimmed = input.trim();
      if (trimmed) {
        name = trimmed.replace(/[^\w\- ]+/g, "").trim() || name;
        setProjectState((p) => ({ ...p, name: trimmed }));
      }
    }
    const fname = `${name}.json`;
    download(fname, JSON.stringify({ version: SETTINGS_VERSION, settings, cabinets, project: { ...project, name }, customers, library: library.filter((l) => !l.builtin), grain, rotation, skipNest, sizeOverride, cutListOverrides }, null, 2), "application/json");
    lastFileRef.current = fname;
    dirtyRef.current = false;
    setIsDirty(false);
    setLastSavedAt(new Date());
    setSaveFlash(true);
    setTimeout(() => setSaveFlash(false), 1400);
  };

  const shareLink = async () => {
    if (!confirmProjectAction("Sharing this project")) return;
    const url = await buildShareUrl({
      settings,
      cabinets,
      project,
      customers,
      library: library.filter((l) => !l.builtin),
      grain,
      rotation,
      skipNest,
      sizeOverride,
      cutListOverrides,
    });
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setShareFlash(true);
    setTimeout(() => setShareFlash(false), 1800);
  };

  const loadProject = async (f: File) => {
    try {
      const data = (await readProjectFile(f)) as { cabinets: Cabinet[]; settings?: Settings; project?: ProjectInfo; customers?: Customer[]; grain?: GrainOverrides; rotation?: RotationOverrides; skipNest?: SkipNestOverrides; sizeOverride?: SizeOverrides; cutListOverrides?: CutListOverrides; library?: LibraryItem[] };
      setCabinetsState((data.cabinets ?? []).map(migrateCabinet));
      setSettingsState(migrateSettings(data.settings ?? DEFAULT_SETTINGS));
      setProjectState(sanitizeProject({ ...defaultProject(), ...(data.project ?? {}) }));
      setCustomersState(data.customers ?? []);
      setGrainState((data.grain ?? {}) as GrainOverrides);
      setRotationState((data.rotation ?? {}) as RotationOverrides);
      setSkipNestState((data.skipNest ?? {}) as SkipNestOverrides);
      setSizeOverrideState((data.sizeOverride ?? {}) as SizeOverrides);
      setCutListOverridesState((data.cutListOverrides ?? {}) as CutListOverrides);
      setLibraryState([...builtinLibrary(settings), ...((data.library ?? []) as LibraryItem[]).filter((l) => !l.builtin)]);
      setSelectedId(data.cabinets?.[0]?.id ?? null);
      lastFileRef.current = f.name;
      dirtyRef.current = false;
      setIsDirty(false);
      setLastSavedAt(new Date());
    } catch (e) {
      alert("Could not load project file: " + (e as Error).message);
    }
  };

  const STATUS_TONE: Record<string, string> = {
    draft: "bg-white/[0.06] text-ink-300",
    quoted: "bg-amber-400/15 text-amber-300",
    production: "bg-cyan-400/15 text-cyan-300",
    done: "bg-emerald-400/15 text-emerald-300",
  };
  const projectHealthTone = checksPending
    ? "bg-white/[0.06] text-ink-300 border-white/10"
    : projectPreflight.state === "blocked"
      ? "bg-red-500/15 text-red-200 border-red-400/30"
      : projectPreflight.state === "warning"
        ? "bg-amber-500/15 text-amber-200 border-amber-400/30"
        : "bg-emerald-500/15 text-emerald-200 border-emerald-400/30";
  const lastSavedLabel = lastSavedAt ? lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";
  const overviewCards = [
    { label: "Project", value: project.name || "Untitled Project", icon: <LayoutList size={15} className="text-amber-300" />, tone: "from-amber-500/18 to-transparent" },
    { label: "Cabinets", value: String(cabinets.length), icon: <Box size={15} className="text-cyan-300" />, tone: "from-cyan-500/18 to-transparent" },
    { label: "Units", value: `${stats.units}`, icon: <HardDrive size={15} className="text-emerald-300" />, tone: "from-emerald-500/18 to-transparent" },
    { label: "Preflight", value: checksPending ? "Checking…" : projectPreflight.state === "blocked" ? "Blocked" : projectPreflight.state === "warning" ? "Review" : "Healthy", icon: <Zap size={15} className="text-fuchsia-300" />, tone: "from-fuchsia-500/18 to-transparent" },
  ];

  return (
    <div
      className="min-h-full flex flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f && f.name.endsWith(".json")) loadProject(f);
      }}
    >
      {/* user gate — choose / create a user at launch, or switch anytime */}
      <UserSelectModal
        open={gateOpen}
        onClose={() => {
          setGateOpen(false);
          setGateClosable(false);
        }}
        users={users}
        activeUserId={activeUserId}
        launchMode
        closable={gateClosable}
        onSelect={switchToUser}
        onCreate={handleCreateUser}
      />

      {/* drag overlay */}
      {dragOver && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-950/80 backdrop-blur-sm pointer-events-none">
          <div className="rounded-2xl border-2 border-dashed border-amber-400 bg-amber-400/10 px-10 py-12 text-center">
            <FolderOpen size={32} className="mx-auto text-amber-400 mb-3" />
            <p className="font-display font-bold text-amber-100">Drop project .json to load</p>
            <p className="text-[11px] text-ink-400 mt-1">Works fully offline — plane mode safe</p>
          </div>
        </div>
      )}

      <header className="relative z-40 border-b border-white/[0.06] bg-ink-950/90 backdrop-blur-xl lg:sticky lg:top-0">
        <div
          ref={headerRef}
          className="relative min-h-0 flex-none overflow-hidden transition-[height] duration-300 ease-in-out motion-reduce:transition-none"
          style={{
            height: !window.matchMedia("(min-width: 1024px)").matches || headerRevealed
              ? `${headerContentHeight || 1200}px`
              : "16px",
          }}
          onMouseEnter={() => {
            clearHeaderHideTimer();
            setHeaderRevealed(true);
          }}
          onMouseLeave={scheduleHeaderHide}
          onFocusCapture={() => {
            clearHeaderHideTimer();
            setHeaderRevealed(true);
          }}
          onBlurCapture={() => {
            window.setTimeout(() => {
              if (!headerRef.current?.contains(document.activeElement)) scheduleHeaderHide();
            }, 0);
          }}
        >
        {!headerRevealed && (
          <button
            type="button"
            className="absolute left-1/2 top-0 z-50 inline-flex h-4 -translate-x-1/2 items-center gap-1 rounded-b-md border border-t-0 border-amber-400/40 bg-ink-900 px-2 text-[9px] font-semibold leading-none text-amber-200 shadow-lg"
            aria-label="Show toolbar"
            onClick={() => {
              clearHeaderHideTimer();
              setHeaderRevealed(true);
            }}
          >
            <ChevronDown size={10} /> Toolbar
          </button>
        )}
        <div ref={headerContentRef} className="mx-auto max-w-[1680px] px-4 lg:px-6">
          <div className="flex flex-col gap-3 py-3">
            <div className="flex flex-col gap-2.5">
              <div className="flex w-full min-w-0 items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] sm:px-4">
                <div className="relative flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-600 shadow-[0_8px_22px_-8px_rgba(245,179,60,0.7)]">
                  <Box size={21} className="text-ink-950" strokeWidth={2.4} />
                  <span className="absolute -right-1 -bottom-1 h-2.5 w-2.5 rounded-full bg-emerald-400 border-2 border-ink-950 pulse-dot" />
                </div>
                <div className="min-w-0">
                  <h1 className="truncate font-display text-[15px] font-bold tracking-[0.08em] text-ink-100 uppercase leading-tight sm:text-base">
                    CNC <span className="text-amber-400">Cabinet Designer</span>
                  </h1>
                  <p className="mt-1 text-[11px] leading-tight text-ink-300 sm:text-xs">
                    Cabinet planning, made production-ready
                  </p>
                </div>
              </div>

              <div className="flex w-full min-w-0 max-w-full flex-wrap items-center justify-start gap-2 rounded-2xl border border-white/[0.05] bg-ink-900/45 p-2 sm:gap-2.5">
              <button
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/8 px-2.5 py-1.5 text-[12px] font-medium text-amber-100 transition-all hover:border-amber-400/40 hover:bg-amber-400/12"
                onClick={() => {
                  setGateClosable(true);
                  setGateOpen(true);
                }}
                title="Switch user — every user has their own settings & projects"
              >
                <UserRound size={14} className="text-amber-300" />
                <span className="hidden max-w-[110px] truncate xl:inline">{users.find((u) => u.id === activeUserId)?.name ?? "User"}</span>
              </button>
              <button
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-ink-900/80 px-2.5 py-1.5 text-[12px] font-medium text-ink-300 transition-colors hover:border-red-400/35 hover:text-red-200"
                onClick={logout}
                title="Log out — go back to the user picker (your data stays saved for this user)"
              >
                <LogOut size={14} />
                <span className="hidden lg:inline">Logout</span>
              </button>
              <div className="hidden xl:flex rounded-lg border border-cyan-400/15 bg-cyan-400/[0.04] px-1.5 py-1">
                <OfflineBadge />
              </div>
              <div className="hidden lg:flex items-center gap-2">
                <input
                  className="inp !w-[170px] !py-1.5 text-[12px]"
                  value={project.name}
                  onChange={(e) => setProjectState({ ...project, name: e.target.value })}
                  title="Project name"
                />
                <span className={`rounded-md px-2 py-1 text-[10.5px] font-semibold ${STATUS_TONE[project.status] ?? STATUS_TONE.draft}`}>
                  {project.status}
                </span>
              </div>
              <div className="hidden md:flex items-center gap-4 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2 font-mono text-[11px] text-ink-300">
                <span><b className="text-ink-100">{stats.units}</b> units</span>
                <span><b className="text-amber-300">{stats.parts}</b> parts</span>
                <span><b className="text-cyan-300">{stats.holes}</b> holes</span>
              </div>
              <div className="hidden lg:flex items-center gap-2">
                <span className={`rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${projectHealthTone}`}>
                  {checksPending ? "Checking…" : projectPreflight.state === "blocked" ? "Blocked" : projectPreflight.state === "warning" ? "Watch List" : "Healthy"}
                </span>
                <span role="status" aria-live="polite" className={`rounded-full border px-2 py-1 text-[10px] font-medium ${isDirty ? "border-amber-400/30 bg-amber-500/10 text-amber-200" : "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"}`}>
                  {isDirty ? "Unsaved" : `Saved ${lastSavedLabel}`}
                </span>
              </div>
              <Btn size="sm" onClick={newProject} title="Close the current project and start with a blank cabinet list">
                <FilePlus2 size={14} /> New
              </Btn>
              <Btn size="sm" variant="ok" onClick={() => saveProject(false)} title="Instant save to the same file — asks for a name first only while the project is still “Untitled Project”">
                <Save size={14} /> {saveFlash ? "Saved!" : "Save"}
              </Btn>
              <Btn size="sm" onClick={() => saveProject(true)} title="Save as a new file (asks for a name)">
                <Save size={14} /> Save As
              </Btn>
              <Btn size="sm" onClick={() => fileRef.current?.click()} title="Open a saved CNC-PRO project JSON file">
                <FolderOpen size={14} /> Open
              </Btn>
              <Btn size="sm" onClick={() => void shareLink()} title="Copy a link that opens this exact project — works offline (hash)">
                <Link2 size={14} /> {shareFlash ? "Copied!" : "Share link"}
              </Btn>
              {installPrompt && (
                <Btn
                  size="sm"
                  variant="warn"
                  onClick={async () => {
                    try {
                      installPrompt.prompt();
                      const choice = await installPrompt.userChoice;
                      if (choice.outcome === "accepted") setInstallPrompt(null);
                    } catch {}
                  }}
                  title="Install as offline PWA — works in plane mode"
                >
                  <HardDrive size={14} /> Install
                </Btn>
              )}
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) loadProject(f);
                  e.target.value = "";
                }}
              />
              </div>
            </div>
          </div>

          {quotaWarn && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[12px] text-amber-200">
              <AlertTriangle size={14} /> {quotaWarn}
              <Btn size="sm" variant="warn" onClick={() => saveProject(true)} className="ml-auto">
                Export now
              </Btn>
            </div>
          )}

          {projectPreflight.state !== "ready" && (
            <div className={`mb-3 flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-[12px] ${
              projectPreflight.blocking > 0
                ? "border-red-400/30 bg-red-500/10 text-red-100"
                : "border-amber-400/30 bg-amber-500/10 text-amber-100"
            }`}>
              <AlertTriangle size={14} className={projectPreflight.blocking > 0 ? "text-red-300" : "text-amber-300"} />
              <span className="font-medium">{projectPreflight.blocking > 0 ? "Project preflight is blocked" : "Project preflight needs review"}</span>
              {projectPreflight.blocking > 0 && <span className="text-red-200/80">{projectPreflight.blocking} blocking issue{projectPreflight.blocking === 1 ? "" : "s"}</span>}
              {projectPreflight.warningCount > 0 && <span className="text-amber-200/80">{projectPreflight.warningCount} warning{projectPreflight.warningCount === 1 ? "" : "s"}</span>}
              <span className="ml-auto text-current/80">Review before final production.</span>
              <Btn size="sm" variant={projectPreflight.blocking > 0 ? "danger" : "warn"} onClick={() => setTab("dxf")}>Review preflight</Btn>
            </div>
          )}

          <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {overviewCards.map((card) => (
              <div
                key={card.label}
                className="overview-card relative overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-900/80 px-4 py-3"
              >
                <div className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${card.tone}`} />
                <div className="relative flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-300">{card.label}</p>
                    <p className="mt-2 text-lg font-display font-semibold text-ink-50 truncate">{card.value}</p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.06] bg-ink-950/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                    {card.icon}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>

        <div className="border-t border-white/[0.06] bg-ink-950/95">
          <div className="mx-auto max-w-[1680px] px-4 lg:px-6">
            <nav role="tablist" aria-label="App sections" aria-orientation="horizontal" className="flex gap-1 overflow-x-auto pb-2 -mb-px pt-1" style={{ scrollbarWidth: "none" }}>
            {TABS.map((tb) => (
              <button
                key={tb.id}
                id={`app-tab-${tb.id}`}
                type="button"
                role="tab"
                aria-selected={tab === tb.id}
                aria-controls="app-tab-panel"
                tabIndex={tab === tb.id ? 0 : -1}
                className={`tab-btn snap-start ${tab === tb.id ? "active" : ""}`}
                onClick={() => setTab(tb.id)}
                onKeyDown={(event) => handleTabKeyDown(event, tb.id)}
              >
                {tb.icon}
                <span className="tracking-[0.08em] uppercase text-[11px]">{tb.label}</span>
              </button>
            ))}
            </nav>
          </div>
        </div>
      </header>

      <main id="app-tab-panel" role="tabpanel" aria-labelledby={`app-tab-${tab}`} tabIndex={0} className="mx-auto w-full max-w-[1680px] flex-1 px-4 lg:px-6 py-5">
        {tab === "project" && (
          <ProjectTab
            cabinets={cabinets}
            settings={settings}
            setCabinets={setCabinets}
            project={project}
            setProject={setProjectState}
            customers={customers}
            setCustomers={setCustomers}
            library={library}
            setLibrary={setLibraryState}
            panels={panels}
            setPanels={setPanels}
            onEdit={(id) => {
              setSelectedId(id);
              setTab("edit");
            }}
          />
        )}
        {tab === "edit" && (
          <EditTab
            cabinets={cabinets}
            settings={settings}
            selectedId={selectedId}
            setSelectedId={setSelectedId}
            updateCabinet={updateCabinet}
            clipboard={clipboard}
            setClipboard={setClipboard}
            onDuplicate={(id) => {
              const src = cabinets.find((c) => c.id === id);
              if (!src) return;
              const dup = duplicateCabinet(src, nextCopyName(src.name, cabinets.map((c) => c.name)));
              setCabinetsState((cs) => [...cs, dup]);
              setSelectedId(dup.id);
            }}
            setLibrary={setLibraryState}
          />
        )}
        {tab === "view3d" && <View3DTab cabinets={cabinets} settings={settings} setSettings={setSettingsState} panels={panels} />}
        {tab === "view2d" && <View2DTab cabinets={cabinets} settings={settings} setCabinets={setCabinets} panels={panels} setPanels={setPanels} />}
        {tab === "plan" && <PlanTab cabinets={cabinets} settings={settings} setCabinets={setCabinets} panels={panels} setPanels={setPanels} />}
        {tab === "cut" && <CutListTab cabinets={cabinets} settings={settings} grain={grain} setGrain={setGrainState} panels={panels} rotation={rotation} setRotation={setRotationState} skipNest={skipNest} setSkipNest={setSkipNestState} sizeOverride={sizeOverride} setSizeOverride={setSizeOverrideState} cutListOverrides={cutListOverrides} setCutListOverrides={setCutListOverridesState} onNavigateToIssue={navigateToProductionIssue} />}
        {tab === "nest" && <NestingTab cabinets={cabinets} settings={settings} grain={grain} setSettings={setSettingsState} panels={panels} rotation={rotation} skipNest={skipNest} sizeOverride={sizeOverride} cutListOverrides={cutListOverrides} setCutListOverrides={setCutListOverridesState} />}
        {tab === "drill" && <DrillTab cabinets={cabinets} settings={settings} setSettings={setSettingsState} grain={grain} panels={panels} rotation={rotation} updateCabinet={updateCabinet} focusCabinetId={selectedId} />}
        {tab === "cnc" && <CncTab cabinets={cabinets} settings={settings} setSettings={setSettingsState} grain={grain} panels={panels} rotation={rotation} skipNest={skipNest} sizeOverride={sizeOverride} cutListOverrides={cutListOverrides} />}
        {tab === "dxf" && <DxfTab cabinets={cabinets} settings={settings} grain={grain} setSettings={setSettingsState} panels={panels} rotation={rotation} skipNest={skipNest} sizeOverride={sizeOverride} cutListOverrides={cutListOverrides} onNavigateToIssue={navigateToProductionIssue} />}
        {tab === "bom" && <BomTab cabinets={cabinets} settings={settings} panels={panels} grain={grain} rotation={rotation} project={project} setProject={setProjectState} customers={customers} skipNest={skipNest} sizeOverride={sizeOverride} cutListOverrides={cutListOverrides} />}
        {tab === "settings" && (
          <SettingsTab
            settings={settings}
            setSettings={setSettingsState}
            onSaveSettings={saveActiveUserNow}
            users={users}
            activeUserId={activeUserId}
            onSwitchUser={switchToUser}
            onCreateUser={handleCreateUser}
            onRenameUser={handleRenameUser}
            onDeleteUser={handleDeleteUser}
          />
        )}
      </main>

      <footer className="border-t border-white/[0.05] py-4">
        <div className="mx-auto max-w-[1680px] px-4 lg:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-ink-500 font-mono">
          <span className="inline-flex items-center gap-1.5">
            <Zap size={11} className="text-amber-400" />
            CNC Cabinet Designer Pro v11 — offline, browser-stored • plane mode ready • PWA cached v2
          </span>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5">
              <FileDown size={11} /> R12 DXF · 39mm pin offset · MaxRects + shelf heuristics
            </span>
            <OfflineBadge />
          </div>
        </div>
      </footer>
    </div>
  );
}
