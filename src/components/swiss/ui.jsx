import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export const SELECT = "w-full min-w-0 rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm text-zinc-100";

export const Panel = ({ children, className = "" }) => (
  <section className={`rounded-xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5 ${className}`}>{children}</section>
);

export const Field = ({ label, hint, children, className = "" }) => (
  <label className={`grid gap-1.5 text-sm text-zinc-300 ${className}`}>
    {label}
    {children}
    {hint && <span className="text-xs text-zinc-500">{hint}</span>}
  </label>
);

export const Message = ({ kind = "error", children }) =>
  children ? <p role={kind === "error" ? "alert" : "status"} className={`text-sm ${kind === "error" ? "text-rose-300" : "text-emerald-300"}`}>{children}</p> : null;

const SECONDARY = "border-zinc-700 bg-zinc-800 text-zinc-100 hover:bg-zinc-700";
const PRIMARY = "border-amber-200/30 bg-[#e8bd52] font-semibold text-zinc-900 shadow-sm hover:bg-[#f2cd72]";
const SELECTED = "border-amber-400/60 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25";
const DANGER = "border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20";

/* The buttons of the Swiss tool: grey by default, soft gold for the one main action (primary), amber outline for the chosen one (selected). */
export function Btn({ primary, selected, variant, className = "", ...props }) {
  const look = variant === "ghost" || variant === "link" ? "" : primary ? PRIMARY : selected ? SELECTED : SECONDARY;
  return <Button variant={variant} size="sm" {...props} className={`cursor-pointer ${look} ${className}`} />;
}

/* Back link above a page heading. */
export const BackLink = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className="inline-flex w-fit cursor-pointer items-center gap-1 text-sm text-zinc-400 hover:text-zinc-100">
    <ArrowLeft className="size-4" aria-hidden="true" /> {children}
  </button>
);

/* Views to switch between, drawn as tabs with an underline on the open one. */
export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-x-1 border-b border-zinc-800">
      {tabs.map(([key, text]) => (
        <button key={key} type="button" role="tab" aria-selected={value === key} onClick={() => onChange(key)}
          className={`-mb-px cursor-pointer border-b-2 px-3.5 py-2 text-sm font-medium transition-colors ${value === key ? "border-amber-400 text-amber-200" : "border-transparent text-zinc-400 hover:text-zinc-100"}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

/* A button that asks "Click again to confirm" before doing anything final (window.confirm is not available everywhere). Red for deleting, gold for finishing. */
export function ConfirmButton({ label, confirmLabel = "Click again to confirm", onConfirm, disabled, title, tone = "red", className = "" }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);
  const look = tone === "amber" ? (armed ? "bg-[#f6d57f] text-zinc-900" : "") : armed ? "border-red-500 bg-red-600 text-white hover:bg-red-500" : DANGER;
  return (
    <Btn type="button" primary={tone === "amber"} disabled={disabled} title={title} onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}
      className={`${tone === "amber" ? "" : DANGER} ${look} ${className}`}>
      {armed ? confirmLabel : label}
    </Btn>
  );
}

export function download(filename, content, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([type.startsWith("text/csv") ? `﻿${content}` : content], { type }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fileName = (text) => text.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase() || "tournament";
export const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
