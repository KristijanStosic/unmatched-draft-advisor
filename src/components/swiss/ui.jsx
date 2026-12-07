import { useEffect, useState } from "react";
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

/* A row of buttons that switch between views. */
export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {tabs.map(([key, text]) => (
        <Button key={key} type="button" role="tab" aria-selected={value === key} size="sm" variant={value === key ? "outline" : "default"} className="cursor-pointer" onClick={() => onChange(key)}>
          {text}
        </Button>
      ))}
    </div>
  );
}

/* A red button that asks "Click again to confirm" before doing anything destructive (window.confirm is not available everywhere). */
export function ConfirmButton({ label, confirmLabel = "Click again to confirm", onConfirm, disabled, title, tone = "red", className = "" }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <Button type="button" size="sm" disabled={disabled} title={title} onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}
      className={`cursor-pointer ${tone === "amber" ? `text-zinc-950 ${armed ? "bg-amber-300 hover:bg-amber-200" : "bg-amber-500 hover:bg-amber-400"}` : `text-white ${armed ? "bg-red-600 hover:bg-red-500" : "bg-red-800 hover:bg-red-600"}`} ${className}`}>
      {armed ? confirmLabel : label}
    </Button>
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
