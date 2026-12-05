import { Children, useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, ChevronDown, Crosshair, Search, Swords } from "lucide-react";

export const inputCls =
  "h-10 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100 outline-none focus:border-amber-400";

export function Chip({ children, tone = "zinc", className = "", solid = false, big = false }) {
  const tones = {
    zinc: "border-zinc-700 bg-zinc-800/70 text-zinc-200",
    amber: "border-amber-500/50 bg-amber-500/10 text-amber-300",
    green: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    purple: "border-purple-500/50 bg-purple-500/10 text-purple-300",
    red: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border font-semibold ${big ? "px-3.5 py-1.5 text-sm" : "px-2.5 py-1 text-xs"} ${solid ? "border-black/10 bg-black/35 text-white backdrop-blur-sm" : tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function AttackChip({ type, big = false }) {
  if (!type) return null;
  const ranged = /range/i.test(type);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border font-semibold ${big ? "px-3.5 py-1.5 text-sm" : "px-2.5 py-1 text-xs"} ${ranged ? "border-sky-300/60 bg-sky-300/25 text-sky-100" : "border-red-400/60 bg-red-500/30 text-red-100"}`}>
      {ranged ? <Crosshair className="size-3.5" aria-hidden="true" /> : <Swords className="size-3.5" aria-hidden="true" />}
      {ranged ? "Ranged" : "Melee"}
    </span>
  );
}

export function Img({ src, alt, className = "", fallback }) {
  const [bad, setBad] = useState(false);
  if (bad || !src) return <div className={`flex items-center justify-center bg-zinc-800 text-3xl font-black text-zinc-500 ${className}`}>{fallback ?? alt?.[0]}</div>;
  return <img src={src} alt={alt} loading="lazy" onError={() => setBad(true)} className={className} />;
}

export function Toolbar({ children, count, noun }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3">
      {children}
      <span className="ml-auto text-sm text-zinc-400">{count} {noun}</span>
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
      <input className={`${inputCls} w-full pl-9`} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

export function usePopover() {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return { open, setOpen, root };
}

export const triggerCls = "flex h-10 cursor-pointer items-center justify-between gap-3 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm font-semibold text-zinc-100 transition hover:border-amber-400/60 focus-visible:border-amber-400 focus-visible:outline-none";
export const panelCls = "absolute left-0 z-30 mt-1 rounded-xl border border-zinc-700 bg-zinc-900 p-2 shadow-2xl shadow-black/60";

/* Drop-in replacement for <select><option/></select>, styled like the rest of the app. */
export function Select({ value, onChange, children, label }) {
  const { open, setOpen, root } = usePopover();
  const options = Children.toArray(children).map((c) => [c.props.value, c.props.children]);
  const current = options.find(([v]) => v === value);
  return (
    <div ref={root} className="relative">
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen((v) => !v)} className={`${triggerCls} min-w-40`}>
        <span className="truncate">{current?.[1]}</span>
        <ChevronDown className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className={`${panelCls} max-h-80 min-w-full space-y-0.5 overflow-y-auto`}>
          {options.map(([v, text]) => (
            <li key={v} role="option" aria-selected={v === value}>
              <button type="button" onClick={() => { onChange(v); setOpen(false); }} className={`flex w-full cursor-pointer items-center justify-between gap-6 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium transition ${v === value ? "bg-amber-400/15 text-amber-300" : "text-zinc-200 hover:bg-zinc-800"}`}>
                {text}
                {v === value && <Check className="size-4" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* Back goes to the page the visitor came from; a link opened directly falls back to the section list. */
export function BackButton({ fallback, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <button type="button" onClick={() => (location.key !== "default" ? navigate(-1) : navigate(fallback))} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-semibold text-zinc-200 transition hover:border-amber-400 hover:text-amber-300">
      <ArrowLeft className="size-4" aria-hidden="true" /> {children}
    </button>
  );
}

export function PillTabs({ value, onChange, options }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-full border border-zinc-700 bg-zinc-900 p-1" role="tablist">
      {options.map(([v, label]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} onClick={() => onChange(v)} className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-bold transition ${value === v ? "bg-amber-400 text-zinc-950" : "text-zinc-300 hover:text-white"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Section({ title, hint, children }) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-baseline gap-2 text-xl font-black text-zinc-50">
        {title}
        {hint && <span className="text-sm font-semibold text-zinc-400">{hint}</span>}
      </h3>
      {children}
    </section>
  );
}

/* A list filter that lives in the address bar (?q=...), so Back restores it and links can be shared. */
export function useQueryState(key, fallback = "") {
  const [params, setParams] = useSearchParams();
  const value = params.get(key) ?? fallback;
  const update = useCallback(
    (next) =>
      setParams(
        (old) => {
          const copy = new URLSearchParams(old);
          if (!next || next === fallback) copy.delete(key);
          else copy.set(key, next);
          return copy;
        },
        { replace: true },
      ),
    [key, fallback, setParams],
  );
  return [value, update];
}

export function NotFoundNote({ to, children }) {
  return (
    <div className="space-y-4 py-10 text-center">
      <p className="text-zinc-300">{children}</p>
      <Link to={to} className="inline-block rounded-full border border-zinc-700 px-4 py-2 text-sm font-semibold text-amber-300 hover:border-amber-400">Back to the list</Link>
    </div>
  );
}
