import { useState } from "react";
import { AlertTriangle, BadgeCheck, Copy, Download, Plus, Trash2, Upload, Wrench } from "lucide-react";
import type { DrawerSlideProfile, Settings } from "../types";
import { AVAILABLE_DRAWER_DEPTHS, DOMICILE_PROFILE_ID, migrateDrawerProfile, normalizeDrawerProfiles, uid } from "../lib/defaults";
import { Btn, Chip, Field, Num } from "./ui";

/** every profile in the library, DOMICILE guaranteed present */
const listOf = (S: Settings) => normalizeDrawerProfiles(S.drawerProfiles);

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

  /** per-length pattern editing: "39, 71, 250, 467" ↔ number[] */
  const setLengthPattern = (profile: DrawerSlideProfile, lenCm: number, raw: string) => {
    const vals = raw.split(/[,\s]+/).map((s) => parseFloat(s)).filter((v) => Number.isFinite(v) && v > 0);
    const holePatterns = { ...profile.holePatterns };
    if (vals.length) holePatterns[String(lenCm)] = vals;
    else delete holePatterns[String(lenCm)];
    patchProfile(profile.id, { holePatterns });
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
            hardware drills differently at the same depth. Drawers pick a profile in <b>Edit Cabinet</b>; drawers without one keep the
            legacy Settings drilling table. Explicit selections save a hardware snapshot. <b>DOMICILE</b> is an unverified local baseline.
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
                    <Field label="Drawer box width — extra deduction (mm), blank = settings">
                      <input
                        className="inp"
                        type="number"
                        value={p.boxBackDeduct ?? ""}
                        placeholder="settings"
                        onChange={(e) => patchProfile(p.id, { boxBackDeduct: e.target.value ? Math.round(+e.target.value) : undefined })}
                      />
                    </Field>
                    <Field label="Drawer box depth = slide − (mm), blank = settings">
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
                      Hole X positions per length (mm from the front edge)
                    </div>
                    <div className="space-y-1.5">
                      {p.lengthsCm.map((cm) => (
                        <div key={cm} className="flex items-center gap-2">
                          <span className="w-[62px] shrink-0 font-mono text-[11px] text-ink-400">{cm * 10}mm</span>
                          <input
                            className="inp flex-1 font-mono text-[11.5px] !py-1 !px-2"
                            key={`${p.id}-${cm}`}
                            defaultValue={(p.holePatterns[String(cm)] ?? []).join(", ")}
                            placeholder="39, 71, …"
                            onBlur={(e) => setLengthPattern(p, cm, e.target.value)}
                          />
                        </div>
                      ))}
                    </div>
                    <p className="hint mt-1.5">
                      Measured from the <b>front edge of the side panel</b> — the same reference the drilling and the validation use.
                      Leave a line empty to fall back to Settings → Drilling for that length.
                    </p>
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