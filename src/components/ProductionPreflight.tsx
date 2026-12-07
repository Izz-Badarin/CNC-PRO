import { AlertTriangle, CheckCircle2, ChevronDown, CircleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { ProductionIssue } from "../lib/preflight";
import { Btn, Chip } from "./ui";

export function ProductionPreflight({
  issues,
  onNavigate,
}: {
  issues: ProductionIssue[];
  onNavigate?: (issue: ProductionIssue) => void;
}) {
  const errors = issues.filter((issue) => issue.level === "error");
  const warnings = issues.filter((issue) => issue.level === "warning");
  const [open, setOpen] = useState(errors.length > 0);
  useEffect(() => {
    if (errors.length > 0) setOpen(true);
  }, [errors.length]);

  return (
    <section className="my-4 border-y border-white/[0.07] py-3" aria-label="Production preflight">
      <button
        type="button"
        className="flex w-full flex-wrap items-center gap-2 text-left"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {errors.length ? <CircleAlert size={16} className="text-red-300" /> : warnings.length ? <AlertTriangle size={16} className="text-amber-300" /> : <CheckCircle2 size={16} className="text-emerald-300" />}
        <span className="text-[12.5px] font-semibold text-ink-100">Production preflight</span>
        <Chip tone={errors.length ? "red" : warnings.length ? "amber" : "green"}>
          {errors.length ? `${errors.length} blocking` : warnings.length ? `${warnings.length} warning${warnings.length === 1 ? "" : "s"}` : "ready"}
        </Chip>
        <span className="sr-only" role={errors.length ? "alert" : "status"} aria-live={errors.length ? "assertive" : "polite"}>
          {errors.length ? `${errors.length} blocking production issues` : warnings.length ? `${warnings.length} production warnings` : "Production preflight ready"}
        </span>
        {warnings.length > 0 && errors.length > 0 && <span className="text-[10.5px] text-amber-300">{warnings.length} warning{warnings.length === 1 ? "" : "s"}</span>}
        <ChevronDown size={14} className={`ml-auto text-ink-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-3">
          {issues.length === 0 ? (
            <p className="text-[11px] text-emerald-200">No settings, part-size, sheet-fit, drilling, groove, panel-cutout, or cabinet-geometry issues found.</p>
          ) : (
            <ul className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {issues.map((issue, index) => (
                <li key={`${issue.area}-${issue.message}-${index}`} className="flex flex-wrap items-start gap-x-2 gap-y-1 text-[11px] leading-snug">
                  <Chip tone={issue.level === "error" ? "red" : "amber"} className="mt-0.5 shrink-0">{issue.level === "error" ? "ERROR" : "WARN"}</Chip>
                  <span className="min-w-0 flex-1 text-ink-200"><b>{issue.area}:</b> {issue.message}</span>
                  {issue.targetTab && onNavigate && (
                    <Btn
                      size="sm"
                      className="!px-2 !py-1 text-[10px]"
                      onClick={() => onNavigate(issue)}
                      aria-label={`Open ${issue.targetTab} to review ${issue.area}`}
                    >
                      Open {issue.targetTab === "settings" ? "settings" : issue.targetTab === "edit" ? "cabinet editor" : issue.targetTab === "cut" ? "cut list" : issue.targetTab === "nest" ? "nesting" : "drilling"}
                    </Btn>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
