import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

/* A select that shows a small picture before each name. `options`: [{ value, label, image?, fallback? }]; the option with
   value "" is the "nothing chosen" entry. Long lists get a search box. Works with mouse, touch and keyboard (↑ ↓ Enter Esc). */
function Thumb({ option, wide }) {
  /* `fail` remembers which image failed and what it fell back to; it only counts while it belongs to the current image, so no effect is needed to reset it. */
  const [fail, setFail] = useState({ image: null, src: null });
  const src = fail.image === option.image ? fail.src : option.image;
  if (!option.image) return <span className={`${wide ? "w-8" : "w-6"} h-6 shrink-0`} aria-hidden="true" />;
  return (
    <img src={src} alt="" loading="lazy" aria-hidden="true"
      onError={() => setFail({ image: option.image, src: option.fallback && src !== option.fallback ? option.fallback : "" })}
      className={`h-6 shrink-0 rounded object-cover ${wide ? "w-9" : "w-6"} ${src ? "" : "invisible"}`} />
  );
}

export default function ImagePicker({ options, value, onChange, label, className = "", wide = false, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const listId = useId();
  const selected = options.find((o) => o.value === (value ?? "")) ?? options[0];
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.value === "" || o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);
  const searchable = options.length > 12;

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const openList = () => {
    if (disabled) return;
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === (value ?? ""))));
    setOpen(true);
  };
  const choose = (o) => { onChange(o.value); setOpen(false); root.current?.querySelector("button")?.focus(); };
  const onKey = (e) => {
    if (e.key === "Escape") { setOpen(false); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(shown.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter" && shown[active]) { e.preventDefault(); choose(shown[active]); }
  };
  useEffect(() => {
    if (open) root.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  return (
    <div ref={root} className={`relative min-w-0 ${className}`} onKeyDown={open ? onKey : undefined}>
      <button type="button" role="combobox" aria-label={label} aria-expanded={open} aria-controls={listId} aria-haspopup="listbox" disabled={disabled}
        onClick={(e) => { e.stopPropagation(); if (open) setOpen(false); else openList(); }}
        onKeyDown={(e) => { if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); openList(); } }}
        className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-md border border-zinc-700 bg-zinc-950 px-2 text-left text-sm text-zinc-100 hover:border-amber-400/60 disabled:cursor-not-allowed disabled:opacity-50">
        {selected && selected.value !== "" ? <Thumb option={selected} wide={wide} /> : null}
        <span className={`min-w-0 flex-1 truncate ${selected?.value === "" ? "text-zinc-500" : ""}`}>{selected?.label ?? ""}</span>
        <ChevronDown className={`size-4 shrink-0 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div onClick={(e) => { e.preventDefault(); e.stopPropagation(); }} className="absolute left-0 z-40 mt-1 w-full min-w-56 rounded-lg border border-zinc-700 bg-zinc-900 p-1 shadow-2xl">
          {searchable && (
            <input autoFocus value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); }} placeholder="Search…" aria-label={`Search ${label ?? "options"}`}
              className="mb-1 h-8 w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 text-sm text-zinc-100 outline-none focus:border-amber-400/60" />
          )}
          <ul id={listId} role="listbox" aria-label={label} className="max-h-72 overflow-y-auto">
            {shown.map((o, i) => (
              <li key={o.value} role="option" aria-selected={o.value === (value ?? "")} data-active={i === active}
                onMouseEnter={() => setActive(i)} onClick={(e) => { e.preventDefault(); e.stopPropagation(); choose(o); }}
                className={`flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm ${i === active ? "bg-zinc-800" : ""} ${o.value === "" ? "text-zinc-500" : "text-zinc-100"}`}>
                {o.value !== "" ? <Thumb option={o} wide={wide} /> : <span className={wide ? "w-9" : "w-6"} aria-hidden="true" />}
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.value === (value ?? "") && <Check className="size-4 shrink-0 text-amber-300" aria-hidden="true" />}
              </li>
            ))}
            {!shown.length && <li className="px-2 py-2 text-sm text-zinc-500">Nothing found.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
