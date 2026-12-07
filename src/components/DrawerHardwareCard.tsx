import { useState } from "react";
import { AlertTriangle, BadgeCheck, Copy, Download, Plus, Trash2, Upload, Wrench } from "lucide-react";
import type { DrawerLengthParameters, DrawerSlideProfile, Settings } from "../types";
import { AVAILABLE_DRAWER_DEPTHS, DOMICILE_PROFILE_ID, migrateDrawerProfile, normalizeDrawerProfiles, uid, updateSlideHolePattern, validateDrawerProfile } from "../lib/defaults";
import { Btn, Chip, Field, Num } from "./ui";

/** every profile in the library, DOMICILE guaranteed present */
const listOf = (S: Settings) => normalizeDrawerProfiles(S.drawerProfiles);
const LENGTH_PARAMETER_FIELDS: { key: Exclude<keyof DrawerLengthParameters, "holePatternX" | "drawerBoxBackDeduct" | "drawerBoxDepthFix">; label: string }[] = [
  { key: "drawerThk", label: "Box side thickness" },
  { key: "drawerBottomThk", label: "Drawer bottom sheet thickness" },
  { key: "drawerSideHeightDeduct", label: "Side height deduction" },
  { key: "drawerFrontBackHeightDeduct", label: "Front/back height deduction" },
  { key: "drawerSideMinHeight", label: "Minimum side height" },
  { key: "drawerFrontBackMinHeight", label: "Minimum front/back height" },
  { key: "drawerBoxMinWidth", label: "Minimum box width" },
  { key: "drawerBoxMinDepth", label: "Minimum box depth" },
  { key: "drawerBoxFrontDeduct", label: "Box front width deduction" },
  { key: "drawerBoxHiddenExtra", label: "Hidden box extra deduction" },
  { key: "drawerGrooveMinLength", label: "Minimum groove length" },
  { key: "drawerBottomWidthExtra", label: "Bottom width extra" },
  { key: "drawerCornerHoleOffset", label: "Connector hole inset" },
  { key: "drawerCornerHoleDiameter", label: "Connector hole diameter" },
  { key: "hiddenFrontDeduct", label: "Hidden MDF front deduction" },
  { key: "hiddenFrontInset", label: "Hidden MDF front inset" },
  { key: "slideHoleDiameter", label: "Slide-hole diameter" },
  { key: "grooveWidth", label: "Bottom groove width" },
  { key: "grooveFromBottom", label: "Groove from side bottom" },
  { key: "grooveShorter", label: "Groove shorter than side" },
  { key: "drawerHoleYStart", label: "First slide-hole Y" },
  { key: "drawerHoleYStep", label: "Slide-hole Y step" },
  { key: "kitchenHoleYStart", label: "Kitchen first slide-hole Y" },
  { key: "kitchenHoleLastOffset", label: "Kitchen last slide-hole offset" },
  { key: "kitchenDrawerBottomWidthDeduct", label: "Kitchen bottom width deduction" },
  { key: "kitchenDrawerBackWidthDeduct", label: "Kitchen back width deduction" },
  { key: "kitchenDrawerHiddenExtra", label: "Kitchen hidden extra deduction" },
  { key: "kitchenDrawerBottomDepthDeduct", label: "Kitchen bottom depth deduction" },
  { key: "kitchenDrawerMinWidth", label: "Kitchen minimum width" },
  { key: "kitchenDrawerMinDepth", label: "Kitchen minimum depth" },
  { key: "kitchenDrawerBottomThicknessRatio", label: "Kitchen bottom thickness ratio" },
  { key: "kitchenDrawerBoxThk", label: "Kitchen drawer box thickness" },
  { key: "kitchenDrawerBottomYOffset", label: "Kitchen bottom vertical position" },
  { key: "kitchenDrawerBackHeightThreshold", label: "Kitchen back height threshold" },
  { key: "kitchenDrawerBackHeightShort", label: "Kitchen short back height" },
  { key: "kitchenDrawerBackHeightTall", label: "Kitchen tall back height" },
  { key: "kitchenDrawerBackMaxHeight", label: "Kitchen back maximum height" },
  { key: "kitchenDrawerBackYOffset", label: "Kitchen back vertical position" },
  { key: "kitchenDrawerBackInset", label: "Kitchen back depth inset" },
];

/**
 * Settings → Drawer hardware.
 *
 * The library of drawer-slide HARDWARE: the local DOMICILE baseline (editable —
 * correct it against the slide you actually buy) plus any other brand/model you
 * add, including documented manufacturer profiles. Each profile owns its own
 * hole pattern per slide length, so two brands at the same 45cm depth can drill
 * differently.
 *
 * `verified` is never assumed: a profile stays flagged UNVERIFIED until you tick
 * it AND record where the numbers came from.
 */
export function DrawerHardwareCard({
  settings,
  setSettings,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
}) {
  const list = listOf(settings);
  const [openId, setOpenId] = useState<string>(settings.defaultDrawerProfileId ?? DOMICILE_PROFILE_ID);
  const [peek, setPeek] = useState("");

  const commit = (profiles: DrawerSlideProfile[]) =>
    setSettings({ ...settings, drawerProfiles: normalizeDrawerProfiles(profiles) });

  const patchProfile = (id: string, p: Partial<DrawerSlideProfile>) =>
    commit(list.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const addProfile = (from?: DrawerSlideProfile) => {
    const base = from ?? migrateDrawerProfile({ brand: "DOMICILE", model: "New slide model" });
    const p: DrawerSlideProfile = {
      ...base,
      id: uid(),
      model: from ? `${base.model} (copy)` : "New slide model",
      // a copy never inherits "verified" — new numbers must be re-confirmed
      verified: false,
      source: undefined,
      archived: false,
    };
    commit([...list, p]);
    setOpenId(p.id);
  };

  const removeProfile = (id: string) => {
    const rest = list.filter((p) => p.id !== id);
    if (!rest.length) return;
    if (!confirm("Delete this slide profile? Drawers using it fall back to the project default.")) return;
    const defaultDrawerProfileId = settings.defaultDrawerProfileId === id ? rest[0].id : settings.defaultDrawerProfileId;
    setSettings({ ...settings, drawerProfiles: normalizeDrawerProfiles(rest), defaultDrawerProfileId });
  };

  /** per-length pattern editing: "39, 71, 263, 341" ↔ number[] */
  const setLengthPattern = (profile: DrawerSlideProfile, lenCm: number, raw: string) => {
    const vals = raw.split(/[,\s]+/).map((s) => parseFloat(s)).filter((v) => Number.isFinite(v) && v > 0);
    if (profile.id === DOMICILE_PROFILE_ID) {
      setSettings(updateSlideHolePattern(settings, String(lenCm), vals));
      return;
    }
    const holePatterns = { ...profile.holePatterns };
    const key = String(lenCm);
    const parametersByLength = { ...(profile.parametersByLength ?? {}), [key]: { ...(profile.parametersByLength?.[key] ?? {}) } };
    if (vals.length) holePatterns[String(lenCm)] = vals;
    else delete holePatterns[key];
    if (vals.length) parametersByLength[key].holePatternX = vals;
    else delete parametersByLength[key].holePatternX;
    const updatedParameters = Object.keys(parametersByLength[key]).length
      ? parametersByLength
      : Object.fromEntries(Object.entries(parametersByLength).filter(([entryKey]) => entryKey !== key));
    patchProfile(profile.id, { holePatterns, parametersByLength: updatedParameters });
  };

  const setLengthDeduction = (
    profile: DrawerSlideProfile,
    lenCm: number,
    field: "boxBackDeductByLength" | "boxDepthFixByLength",
    raw: string,
  ) => {
    const values = { ...(profile[field] ?? {}) };
    const value = Number(raw);
    if (raw !== "" && Number.isFinite(value) && value >= 0) values[String(lenCm)] = Math.round(value);
    else delete values[String(lenCm)];
    const parameterKey = field === "boxBackDeductByLength" ? "drawerBoxBackDeduct" : "drawerBoxDepthFix";
    const parametersByLength = { ...(profile.parametersByLength ?? {}), [String(lenCm)]: { ...(profile.parametersByLength?.[String(lenCm)] ?? {}) } };
    if (raw !== "" && Number.isFinite(value) && value >= 0) parametersByLength[String(lenCm)][parameterKey] = Math.round(value);
    else delete parametersByLength[String(lenCm)][parameterKey];
    const updatedParameters = Object.keys(parametersByLength[String(lenCm)]).length ? parametersByLength : Object.fromEntries(Object.entries(parametersByLength).filter(([key]) => key !== String(lenCm)));
    patchProfile(profile.id, field === "boxBackDeductByLength"
      ? { boxBackDeductByLength: values, parametersByLength: updatedParameters }
      : { boxDepthFixByLength: values, parametersByLength: updatedParameters });
  };

  const setLengthParameter = (
    profile: DrawerSlideProfile,
    lenCm: number,
    field: (typeof LENGTH_PARAMETER_FIELDS)[number]["key"],
    raw: string,
  ) => {
    const parametersByLength = { ...(profile.parametersByLength ?? {}), [String(lenCm)]: { ...(profile.parametersByLength?.[String(lenCm)] ?? {}) } };
    const value = Number(raw);
    if (raw !== "" && Number.isFinite(value) && value >= 0) parametersByLength[String(lenCm)][field] = value;
    else delete parametersByLength[String(lenCm)][field];
    const updatedParameters = Object.keys(parametersByLength[String(lenCm)]).length ? parametersByLength : Object.fromEntries(Object.entries(parametersByLength).filter(([key]) => key !== String(lenCm)));
    patchProfile(profile.id, { parametersByLength: updatedParameters });
  };

  const exportJson = () => {
    try {
      const blob = new Blob([JSON.stringify(list, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `drawer-slide-profiles-${list.length}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      alert("Export failed.");
    }
  };

  const importJson = (file: File) => {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const raw = JSON.parse(String(fr.result));
        const arr = Array.isArray(raw) ? raw : [raw];
        const incoming = arr.map((p) => ({ ...migrateDrawerProfile(p), verified: false })).filter((p) => p.holePatterns && Object.keys(p.holePatterns).length);
        if (!incoming.length) { alert("No usable slide profiles found in that file."); return; }
        const have = new Set(list.map((p) => p.id));
        const merged = [...list, ...incoming.map((p) => (have.has(p.id) ? { ...p, id: uid() } : p))];
        commit(merged);
        alert(`Imported ${incoming.length} slide profile${incoming.length === 1 ? "" : "s"}. Everything imported starts as UNVERIFIED — confirm the numbers before cutting.`);
      } catch {
        alert("That file is not a valid drawer-slide profile JSON.");
      }
    };
    fr.readAsText(file);
  };

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="card-h"><Wrench size={17} className="text-amber-400" /> Drawer hardware — slide profiles</h2>
          <p className="hint mt-1">
            One entry per slide <b>brand + model</b>. Each profile carries its own hole pattern for every slide length, so different
            hardware drills differently at the same depth. Assign a profile in <b>Edit Cabinet</b>; edits here update assigned drawers
            immediately. Drawers without a profile use the per-length Settings drilling table. <b>DOMICILE</b> is an unverified local baseline.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Btn size="sm" onClick={() => addProfile()}><Plus size={13} /> New profile</Btn>
          <Btn size="sm" onClick={exportJson}><Download size={13} /> Export</Btn>
          <label className="btn cursor-pointer" title="Import profiles from a JSON file — imported items start UNVERIFIED">
            <Upload size={12} /> Import
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importJson(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      <div className="mt-4">
        <Field label="Library preferred profile (does not change existing drawers)">
          <select
            className="inp"
            value={settings.defaultDrawerProfileId}
            onChange={(e) => setSettings({ ...settings, defaultDrawerProfileId: e.target.value })}
          >
            {list.map((p) => (
              <option key={p.id} value={p.id}>
                {p.brand} · {p.model}{p.archived ? " (archived)" : ""}{p.verified ? "" : " — unverified"}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="mt-4 space-y-2">
        {list.map((p) => {
          const open = openId === p.id;
          const profileIssues = validateDrawerProfile(p);
          const profileErrors = profileIssues.filter((issue) => issue.level === "error");
          const profileWarnings = profileIssues.filter((issue) => issue.level === "warning");
          return (
            <div key={p.id} className="rounded-xl border border-white/[0.07] overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenId(open ? "" : p.id)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-white/[0.03]"
              >
                <span className="font-semibold text-[13px] text-ink-100">{p.brand} · {p.model}</span>
                <Chip tone={p.verified ? "green" : "amber"}>
                  {p.verified ? <><BadgeCheck size={11} /> verified</> : <><AlertTriangle size={11} /> unverified</>}
                </Chip>
                <Chip>{p.lengthsCm.length} lengths</Chip>
                {profileErrors.length > 0 && <Chip tone="red">{profileErrors.length} errors</Chip>}
                {profileWarnings.length > 0 && <Chip tone="amber">{profileWarnings.length} warnings</Chip>}
                {p.archived && <Chip tone="red">archived</Chip>}
                {settings.defaultDrawerProfileId === p.id && <Chip tone="cyan">default</Chip>}
                <span className="ml-auto text-[10.5px] text-ink-500">{open ? "close" : "edit"}</span>
              </button>

              {open && (
                <div className="border-t border-white/[0.06] p-3 space-y-3 bg-ink-950/40">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Brand">
                      <input className="inp" value={p.brand} onChange={(e) => patchProfile(p.id, { brand: e.target.value })} />
                    </Field>
                    <Field label="Model / series">
                      <input className="inp" value={p.model} onChange={(e) => patchProfile(p.id, { model: e.target.value })} />
                    </Field>
                    <Field label="Default box width back deduction (mm), used when a slide length has no value">
                      <input
                        className="inp"
                        type="number"
                        value={p.boxBackDeduct ?? ""}
                        placeholder="settings"
                        onChange={(e) => patchProfile(p.id, { boxBackDeduct: e.target.value ? Math.round(+e.target.value) : undefined })}
                      />
                    </Field>
                    <Field label="Default box depth offset (mm), used when a slide length has no value">
                      <input
                        className="inp"
                        type="number"
                        value={p.boxDepthFix ?? ""}
                        placeholder="settings"
                        onChange={(e) => patchProfile(p.id, { boxDepthFix: e.target.value ? Math.round(+e.target.value) : undefined })}
                      />
                    </Field>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase tracking-[0.16em] font-semibold text-amber-300/90 mb-1">
                      Slide lengths included
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {AVAILABLE_DRAWER_DEPTHS.map((cm) => {
                        const on = p.lengthsCm.includes(cm);
                        return (
                          <button
                            key={cm}
                            type="button"
                            onClick={() =>
                              patchProfile(p.id, {
                                lengthsCm: on ? p.lengthsCm.filter((x) => x !== cm) : [...p.lengthsCm, cm].sort((a, b) => a - b),
                              })
                            }
                            className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                              on ? "border-amber-400/50 bg-amber-400/15 text-amber-200" : "border-white/[0.07] text-ink-400 hover:text-ink-100"
                            }`}
                          >
                            {cm * 10}mm
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase tracking-[0.16em] font-semibold text-amber-300/90 mb-1">
                      Per-length drilling and drawer-box dimensions (mm)
                    </div>
                    <div className="hidden sm:grid sm:grid-cols-[62px_minmax(0,1fr)_100px_100px] gap-2 mb-1 text-[10px] text-ink-500">
                      <span>Slide</span><span>Hole X from front</span><span>Back deduction</span><span>Depth offset</span>
                    </div>
                    <div className="space-y-1.5">
                      {p.lengthsCm.map((cm) => (
                        <div key={cm} className="grid grid-cols-[48px_minmax(0,1fr)] sm:grid-cols-[62px_minmax(0,1fr)_100px_100px] gap-2 items-center">
                          <span className="font-mono text-[11px] text-ink-400">{cm * 10}mm</span>
                          <input
                            className="inp font-mono text-[11.5px] !py-1 !px-2"
                            key={`${p.id}-${cm}`}
                            defaultValue={(p.parametersByLength?.[String(cm)]?.holePatternX ?? p.holePatterns[String(cm)] ?? []).join(", ")}
                            placeholder="39, 71, …"
                            onBlur={(e) => setLengthPattern(p, cm, e.target.value)}
                          />
                          <input
                            className="inp !py-1 !px-2 text-[11px]"
                            type="number"
                            min="0"
                            aria-label={`${cm * 10}mm slide box back deduction`}
                            title="Box width back deduction for this slide length. Blank uses the profile default, then Settings."
                            placeholder={String(p.boxBackDeduct ?? settings.drawerBoxBackDeduct)}
                            value={p.parametersByLength?.[String(cm)]?.drawerBoxBackDeduct ?? p.boxBackDeductByLength?.[String(cm)] ?? ""}
                            onChange={(e) => setLengthDeduction(p, cm, "boxBackDeductByLength", e.target.value)}
                          />
                          <input
                            className="inp !py-1 !px-2 text-[11px]"
                            type="number"
                            min="0"
                            aria-label={`${cm * 10}mm slide box depth offset`}
                            title="Box depth = slide length minus this offset. Blank uses the profile default, then Settings."
                            placeholder={String(p.boxDepthFix ?? settings.drawerBoxDepthFix)}
                            value={p.parametersByLength?.[String(cm)]?.drawerBoxDepthFix ?? p.boxDepthFixByLength?.[String(cm)] ?? ""}
                            onChange={(e) => setLengthDeduction(p, cm, "boxDepthFixByLength", e.target.value)}
                          />
                          <details className="col-span-full rounded-md border border-white/[0.05] bg-black/10 px-2.5 py-1.5">
                            <summary className="cursor-pointer text-[10.5px] font-medium text-ink-300 hover:text-amber-200">
                              More drawer parameters · {cm * 10} mm slide
                            </summary>
                            <div className="mt-2 grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3">
                              {LENGTH_PARAMETER_FIELDS.map((field) => {
                                const configured = p.parametersByLength?.[String(cm)]?.[field.key];
                                const fallback = Number(settings[field.key]);
                                return (
                                  <label key={field.key} className="flex min-w-0 items-center justify-between gap-2 border-b border-white/[0.035] py-1.5">
                                    <span className="text-[10.5px] leading-snug text-ink-300">{field.label}</span>
                                    <input
                                      type="number"
                                      className="inp !w-[84px] shrink-0 !py-1 !px-1.5 text-right text-[11px]"
                                      aria-label={`${cm * 10}mm slide ${field.label}`}
                                      placeholder={Number.isFinite(fallback) ? String(fallback) : "default"}
                                      value={typeof configured === "number" ? configured : ""}
                                      onChange={(e) => setLengthParameter(p, cm, field.key, e.target.value)}
                                    />
                                  </label>
                                );
                              })}
                            </div>
                            <p className="mt-2 text-[10px] text-ink-500">Blank fields use the active user’s global setting. These values are saved with this slide profile and length.</p>
                          </details>
                        </div>
                      ))}
                    </div>
                    <p className="hint mt-1.5">
                      Measured from the <b>front edge of the side panel</b> — the same reference the drilling and the validation use.
                      Leave a line empty to fall back to Settings → Drilling for that length.
                    </p>
                    {profileIssues.length > 0 && (
                      <div className={`mt-2 rounded-md border p-2 text-[10.5px] ${profileErrors.length ? "border-red-400/25 bg-red-400/[0.04] text-red-200" : "border-amber-400/20 bg-amber-400/[0.04] text-amber-200"}`} role={profileErrors.length ? "alert" : "status"}>
                        <ul className="space-y-0.5">
                          {profileIssues.slice(0, 6).map((issue, index) => <li key={`${issue.message}-${index}`}>{issue.message}</li>)}
                        </ul>
                        {profileIssues.length > 6 && <div className="mt-1">and {profileIssues.length - 6} more</div>}
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-white/[0.07] p-2.5 space-y-2">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="chk mt-0.5"
                        checked={p.verified}
                        onChange={(e) =>
                          patchProfile(p.id, {
                            verified: e.target.checked,
                            // unticking verification must also drop the claim about the source
                            source: e.target.checked ? p.source : undefined,
                          })
                        }
                      />
                      <span className="text-[12px] text-ink-200">
                        <b>Verified against official documentation</b> — tick ONLY when every number above came from the
                        manufacturer's own drawing or installation manual. Local / measured slides stay unticked.
                      </span>
                    </label>
                    <Field label="Source (document URL, manual title + page or revision)">
                      <input
                        className="inp"
                        value={p.source ?? ""}
                        placeholder="e.g. technical manual, p. 42, rev. 2024-03"
                        disabled={!p.verified}
                        onChange={(e) => patchProfile(p.id, { source: e.target.value })}
                      />
                    </Field>
                    {!p.verified && (
                      <p className="hint !text-amber-300/90">
                        Unverified profiles still drill — the cabinet editor and the validation both flag them.
                      </p>
                    )}
                  </div>

                  <Field label="Notes">
                    <textarea
                      className="inp !h-[68px] resize-y text-[12px]"
                      value={p.notes ?? ""}
                      placeholder="e.g. side-mount ball-bearing, 12.5mm side clearance, box 16mm particle board"
                      onChange={(e) => patchProfile(p.id, { notes: e.target.value })}
                    />
                  </Field>

                  <div className="flex gap-2 flex-wrap">
                    <Btn size="sm" onClick={() => addProfile(p)}><Copy size={12} /> Duplicate</Btn>
                    <Btn size="sm" onClick={() => patchProfile(p.id, { archived: !p.archived })}>
                      {p.archived ? "Un-archive" : "Archive"}
                    </Btn>
                    <Btn size="sm" onClick={() => setSettings({ ...settings, defaultDrawerProfileId: p.id })}>
                      Make default
                    </Btn>
                    <Btn size="sm" variant="danger" onClick={() => removeProfile(p.id)} disabled={list.length < 2}>
                      <Trash2 size={12} /> Delete
                    </Btn>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 rounded-xl border border-white/[0.07] p-3">
        <Field label="Compare profiles for one slide length (mm)">
          <div className="flex flex-wrap items-center gap-3">
            <Num className="!w-[110px] shrink-0" value={Number(peek) || 0} onChange={(v) => setPeek(String(Math.max(0, Math.round(v))))} />
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-ink-300">
              {Number(peek) > 0 ? (
                list
                  .filter((p) => !p.archived)
                  .map((p) => {
                    const pat = p.holePatterns[String(Number(peek) / 10)];
                    return (
                      <span key={p.id}>
                        <span className="text-ink-500">{p.brand}:</span>{" "}
                        {pat && pat.length ? pat.join(" · ") : <span className="text-ink-500">→ Settings table</span>}
                      </span>
                    );
                  })
              ) : (
                <span className="text-ink-500">Enter a slide length (e.g. 450) to compare every profile side by side.</span>
              )}
            </div>
          </div>
        </Field>
      </div>
    </div>
  );
}