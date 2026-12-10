import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { BASE, heroBySlug, heroData, heroPath, setNameOf, sets } from "./data";
import { Img } from "./ui";

import { panelCls, triggerCls, usePopover } from "@/components/game/uiHelpers";
/* Set filter for the heroes list: same look as the Random Matchups picker (expandable sets with their heroes). */
export default function SetFilter({ value, onChange }) {
  const navigate = useNavigate();
  const { open, setOpen, root } = usePopover();
  const [expanded, setExpanded] = useState(() => new Set());
  const toggle = (id) => setExpanded((old) => { const n = new Set(old); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const ordered = useMemo(() => [...sets].sort((a, b) => a.name.localeCompare(b.name)), []);
  return (
    <div ref={root} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`${triggerCls} w-full min-w-56`}>
        <span className="truncate">Sets &amp; heroes · <span className="text-amber-300">{value === "all" ? "All sets" : setNameOf(value)}</span></span>
        <ChevronDown className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div className={`${panelCls} w-[min(24rem,calc(100vw-2rem))]`}>
          <div className="mb-2 flex items-center gap-2">
            <button type="button" onClick={() => { onChange("all"); setOpen(false); }} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${value === "all" ? "border-amber-400 bg-amber-400/15 text-amber-300" : "border-zinc-700 text-zinc-200 hover:border-amber-400/60"}`}>All sets</button>
            <span className="ml-auto text-xs text-zinc-500">{sets.length} sets · {heroData.length} heroes</span>
          </div>
          <ul className="max-h-96 space-y-1 overflow-y-auto pr-1">
            {ordered.map((set) => {
              const isOpen = expanded.has(set.id);
              const active = value === set.id;
              return (
                <li key={set.id} className="rounded-lg bg-zinc-950/60">
                  <div className="flex items-center gap-2 p-1.5">
                    <button type="button" aria-label={`${isOpen ? "Collapse" : "Expand"} ${set.name}`} aria-expanded={isOpen} onClick={() => toggle(set.id)} className="cursor-pointer rounded p-1 text-zinc-400 hover:text-amber-300">
                      {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                    </button>
                    <button type="button" onClick={() => { onChange(set.id); setOpen(false); }} className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-sm font-medium ${active ? "text-amber-300" : "text-zinc-100 hover:text-white"}`}>
                      <span className="truncate">{set.name}</span>
                      {active && <Check className="size-4 shrink-0" aria-hidden="true" />}
                    </button>
                    <span className="text-xs tabular-nums text-zinc-500">{set.heroes.length}</span>
                  </div>
                  {isOpen && (
                    <ul className="space-y-0.5 pb-1.5 pl-9">
                      {set.heroes.map((slug) => (
                        <li key={slug}>
                          <button type="button" onClick={() => { setOpen(false); navigate(heroPath(slug)); }} className="flex w-full cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-left text-sm text-zinc-300 hover:bg-zinc-800 hover:text-amber-300">
                            <Img src={`${BASE}avatars/${slug}.jpg`} alt="" className="size-6 shrink-0 rounded-full object-cover" />
                            {heroBySlug.get(slug)?.name ?? slug}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
