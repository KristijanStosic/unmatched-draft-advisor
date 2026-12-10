import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

export const inputCls =
  "h-10 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100 outline-none focus:border-amber-400";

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
