import { useState } from "react";
import { Children, cloneElement, Fragment, isValidElement, useId, type ReactNode } from "react";
import { Inbox } from "lucide-react";
import { cn } from "../utils/cn";

export function Btn({
  children,
  onClick,
  variant = "default",
  size = "md",
  className,
  title,
  disabled,
  type = "button",
  ariaLabel,
  ariaPressed,
  ariaExpanded,
  ariaControls,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "default" | "primary" | "ok" | "warn" | "danger" | "ghost";
  size?: "sm" | "md";
  className?: string;
  title?: string;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  ariaLabel?: string;
  ariaPressed?: boolean;
  ariaExpanded?: boolean;
  ariaControls?: string;
}) {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_8px_18px_-10px_rgba(15,23,42,0.8)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070b12] disabled:opacity-40 disabled:pointer-events-none select-none";
  const sizes = { sm: "px-2.5 py-1.5 text-[12px]", md: "px-4 py-2 text-[13px]" };
  const variants = {
    default: "bg-ink-700 text-ink-100 hover:bg-ink-600 border border-white/[0.06]",
    primary:
      "bg-gradient-to-b from-amber-300 to-amber-500 text-ink-950 font-semibold shadow-[0_4px_16px_-4px_rgba(245,179,60,0.5)] hover:brightness-110",
    ok: "bg-gradient-to-b from-emerald-400 to-emerald-600 text-emerald-950 font-semibold hover:brightness-110 shadow-[0_4px_16px_-6px_rgba(52,211,153,0.5)]",
    warn: "bg-gradient-to-b from-orange-400 to-orange-600 text-orange-950 font-semibold hover:brightness-110",
    danger: "bg-ink-700 text-red-300 border border-red-500/30 hover:bg-red-500/15",
    ghost: "text-ink-300 hover:text-ink-100 hover:bg-white/5",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      aria-expanded={ariaExpanded}
      aria-controls={ariaControls}
      disabled={disabled}
      className={cn(base, sizes[size], variants[variant], className)}
    >
      {children}
    </button>
  );
}

function countFormControls(node: ReactNode): number {
  let count = 0;
  Children.forEach(node, (child) => {
    if (!isValidElement<Record<string, unknown>>(child)) return;
    if (child.type === Num || (typeof child.type === "string" && ["input", "select", "textarea"].includes(child.type))) {
      count++;
    } else if (typeof child.type === "string" || child.type === Fragment) {
      count += countFormControls(child.props.children as ReactNode);
    }
  });
  return count;
}

function labelFormControl(node: ReactNode, id: string, labelId: string, descriptionId?: string): ReactNode {
  return Children.map(node, (child) => {
    if (!isValidElement<Record<string, unknown>>(child)) return child;
    if (child.type === Num || (typeof child.type === "string" && ["input", "select", "textarea"].includes(child.type))) {
      return cloneElement(child, {
        id: (child.props.id as string | undefined) ?? id,
        "aria-labelledby": (child.props["aria-labelledby"] as string | undefined) ?? labelId,
        "aria-describedby": (child.props["aria-describedby"] as string | undefined) ?? descriptionId,
      });
    }
    if (typeof child.type === "string" || child.type === Fragment) {
      return cloneElement(child, {}, labelFormControl(child.props.children as ReactNode, id, labelId, descriptionId));
    }
    return child;
  });
}

export function Field({
  label,
  children,
  className,
  description,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  description?: string;
}) {
  const fieldId = useId();
  const labelId = `${fieldId}-label`;
  const descriptionId = description ? `${fieldId}-description` : undefined;
  const hasSingleControl = countFormControls(children) === 1;
  const labeledChildren = hasSingleControl ? labelFormControl(children, fieldId, labelId) : children;
  return (
    <div className={className}>
      <label id={labelId} htmlFor={hasSingleControl ? fieldId : undefined} className="field-label">{label}</label>
      {description && <span id={descriptionId} className="mb-1 block text-[10px] text-ink-400">{description}</span>}
      {labeledChildren}
    </div>
  );
}

export function Num({
  value,
  onChange,
  min,
  max,
  step = 1,
  className,
  id,
  name,
  disabled,
  required,
  "aria-labelledby": ariaLabelledBy,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  "aria-labelledby"?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
}) {
  // Draft typing: while the user edits, the raw text is kept locally so clearing
  // the field does NOT immediately write 0 into the cabinet (which used to fire
  // re-nesting / validation on garbage mid-typing). Valid numbers commit live;
  // an empty/invalid draft reverts to the previous value on blur.
  const [draft, setDraft] = useState<string | null>(null);
  const canonical = Number.isFinite(value) ? String(Math.round(value * 100) / 100) : "0";
  return (
    <input
      type="number"
      id={id}
      name={name}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      required={required}
      inputMode="decimal"
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      aria-invalid={draft !== null && draft.trim() !== "" && !Number.isFinite(Number(draft))}
      className={cn("inp", className)}
      value={draft !== null ? draft : canonical}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const v = parseFloat(raw);
        // commit only complete numbers — an empty box or a lone "-" stays local
        if (raw.trim() !== "" && Number.isFinite(v)) onChange(v);
      }}
      onBlur={() => {
        if (draft !== null) {
          const v = parseFloat(draft);
          if (!Number.isFinite(v)) onChange(value); // restore the previous value
          setDraft(null);
        }
      }}
    />
  );
}

export function Chip({ children, tone = "slate", className }: { children: ReactNode; tone?: "slate" | "amber" | "green" | "red" | "cyan"; className?: string }) {
  const tones = {
    slate: "bg-white/[0.05] text-ink-200 border-white/[0.07]",
    amber: "bg-amber-400/10 text-amber-300 border-amber-400/25",
    green: "bg-emerald-400/10 text-emerald-300 border-emerald-400/25",
    red: "bg-red-400/10 text-red-300 border-red-400/25",
    cyan: "bg-cyan-400/10 text-cyan-300 border-cyan-400/25",
  };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium font-mono", tones[tone], className)}>
      {children}
    </span>
  );
}

export function Empty({ title, sub, icon }: { title: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
      <div className="rounded-2xl border border-white/[0.07] bg-ink-800/70 p-4 text-ink-400">{icon ?? <Inbox size={26} />}</div>
      <div className="font-display text-sm font-semibold text-ink-200 mt-1">{title}</div>
      {sub && <div className="text-xs text-ink-400 max-w-[300px]">{sub}</div>}
    </div>
  );
}

export function Stat({ label, value, unit, tone }: { label: string; value: string; unit?: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-900/70 px-3.5 py-2.5 min-w-[110px]">
      <div className="text-[10px] uppercase tracking-[0.14em] text-ink-400 font-semibold">{label}</div>
      <div className="font-mono text-lg font-semibold mt-0.5" style={tone ? { color: tone } : undefined}>
        {value}
        {unit && <span className="text-[11px] text-ink-400 ml-1">{unit}</span>}
      </div>
    </div>
  );
}
