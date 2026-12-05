import { Children, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronRight, Heart, Footprints, Swords, Crosshair, Skull, Users, X, Search, Map as MapIcon } from "lucide-react";
import heroData from "@/data/heroes.json";
import sets from "@/data/sets.json";
import matchupMaps from "@/data/matchupMaps.json";
import adventure from "@/data/adventure.json";
import npcData from "@/data/npcs.json";

const BASE = import.meta.env.BASE_URL;
const heroBySlug = new Map(heroData.map((h) => [h.slug, h]));
const npcById = new Map([...adventure.villains, ...adventure.minions].map((n) => [n.id, n]));
const setById = new Map(sets.map((s) => [s.id, s]));
const mapById = new Map(matchupMaps.map((m) => [m.id, m]));
const villainByMap = new Map(adventure.villains.map((v) => [v.map, v]));

const monthYear = (r) => {
  const [y, m] = r.split("-").map(Number);
  return new Date(y, m - 1).toLocaleString("en", { month: "short", year: "numeric" });
};
const setNameOf = (id) => setById.get(id)?.name || id;

const inputCls =
  "h-10 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100 outline-none focus:border-amber-400";

function Chip({ children, tone = "zinc", className = "", solid = false, big = false }) {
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

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex flex-1 flex-col items-center rounded-xl border border-zinc-700 bg-zinc-900/80 px-3 py-2">
      <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
        <Icon className="size-3.5" aria-hidden="true" /> {label}
      </span>
      <span className="text-xl font-extrabold text-amber-300">{value ?? "–"}</span>
    </div>
  );
}

function AttackChip({ type, solid = false, big = false }) {
  if (!type) return null;
  const ranged = /range/i.test(type);
  return (
    <Chip tone={ranged ? "purple" : "red"} solid={solid} big={big}>
      {ranged ? <Crosshair className="size-3.5" aria-hidden="true" /> : <Swords className="size-3.5" aria-hidden="true" />}
      {ranged ? "Ranged" : "Melee"}
    </Chip>
  );
}

function Modal({ onClose, children, label }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={label}>
      <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl border border-zinc-700 bg-zinc-950 shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 cursor-pointer rounded-full border border-zinc-600 bg-zinc-900/90 p-2 text-zinc-200 hover:bg-zinc-800">
          <X className="size-4" aria-hidden="true" />
        </button>
        {children}
      </div>
    </div>
  );
}

function Img({ src, alt, className = "", fallback }) {
  const [bad, setBad] = useState(false);
  if (bad || !src) return <div className={`flex items-center justify-center bg-zinc-800 text-3xl font-black text-zinc-500 ${className}`}>{fallback ?? alt?.[0]}</div>;
  return <img src={src} alt={alt} loading="lazy" onError={() => setBad(true)} className={className} />;
}

function Toolbar({ children, count, noun }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3">
      {children}
      <span className="ml-auto text-sm text-zinc-400">{count} {noun}</span>
    </div>
  );
}

function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
      <input className={`${inputCls} w-full pl-9`} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

function usePopover() {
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

const triggerCls = "flex h-10 cursor-pointer items-center justify-between gap-3 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm font-semibold text-zinc-100 transition hover:border-amber-400/60 focus-visible:border-amber-400 focus-visible:outline-none";
const panelCls = "absolute left-0 z-30 mt-1 rounded-xl border border-zinc-700 bg-zinc-900 p-2 shadow-2xl shadow-black/60";

/* Drop-in replacement for <select><option/></select>, styled like the rest of the app. */
function Select({ value, onChange, children, label }) {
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

/* Set filter for the heroes list: same look as the Random Matchups picker (expandable sets with their heroes). */
function SetFilter({ value, onChange, onOpenHero }) {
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
                          <button type="button" onClick={() => { setOpen(false); onOpenHero(slug); }} className="flex w-full cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-left text-sm text-zinc-300 hover:bg-zinc-800 hover:text-amber-300">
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

/* ------------------------------------------------- shared building blocks */

function BackButton({ onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-semibold text-zinc-200 transition hover:border-amber-400 hover:text-amber-300">
      <ArrowLeft className="size-4" aria-hidden="true" /> {children}
    </button>
  );
}

function PillTabs({ value, onChange, options }) {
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

function Section({ title, hint, children }) {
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

/* ------------------------------------------------------------------ Heroes */

const heroBg = (c) => ({ backgroundImage: `linear-gradient(105deg, ${c} 0%, ${c} 38%, color-mix(in srgb, ${c} 55%, #0a0a0b) 100%)` });

function HeroRow({ hero, onOpen }) {
  const known = hero.hp != null;
  return (
    <button type="button" onClick={() => onOpen(hero.slug)} style={heroBg(hero.color)} className="group relative h-40 w-full cursor-pointer rounded-2xl text-left shadow-lg shadow-black/40 transition hover:-translate-y-1 hover:shadow-xl">
      <div className="relative flex h-full flex-col justify-center gap-2 py-4 pl-5 pr-36 sm:pl-7 sm:pr-44">
        <div className="flex flex-wrap gap-2">
          {known ? (
            <>
              <AttackChip type={hero.attack} solid />
              <Chip solid><Heart className="size-3.5 fill-rose-400 text-rose-400" aria-hidden="true" />{hero.hp}</Chip>
              <Chip solid><Footprints className="size-3.5" aria-hidden="true" />{hero.move}</Chip>
            </>
          ) : (
            <Chip solid>Stats not published yet</Chip>
          )}
        </div>
        <h3 className="text-2xl font-black leading-tight text-white drop-shadow sm:text-3xl">{heroTitle(hero)}</h3>
        {hero.sidekick && <p className="text-sm font-semibold text-white/80">and {hero.sidekick.name}</p>}
        <p className="text-xs font-semibold text-white/60">{setNameOf(hero.setId)}</p>
      </div>
      <Img src={`${BASE}avatars/${hero.slug}.jpg`} alt="" className="absolute right-4 top-1/2 size-28 -translate-y-1/2 rounded-2xl object-cover shadow-xl shadow-black/50 ring-2 ring-white/25 transition duration-300 group-hover:scale-105 sm:right-6 sm:size-32" />
    </button>
  );
}

/* "Medusa & Harpies" -> "Medusa"; the sidekick is shown on its own line. */
function heroTitle(h) {
  return h.sidekick && h.name.includes(" & ") ? h.name.split(" & ")[0] : h.name;
}

function HeroPage({ hero, onBack, go }) {
  const siblings = heroData.filter((h) => h.setId === hero.setId && h.slug !== hero.slug);
  return (
    <div className="space-y-8">
      <BackButton onClick={onBack}>Back</BackButton>
      <div style={heroBg(hero.color)} className="relative overflow-visible rounded-3xl p-6 shadow-xl shadow-black/40 sm:p-10">
        <div className="relative grid items-center gap-6 sm:grid-cols-[1fr_16rem]">
          <div className="order-2 space-y-4 sm:order-1">
            <h2 className="text-4xl font-black leading-tight text-white drop-shadow sm:text-5xl">{heroTitle(hero)}</h2>
            {hero.sidekick && <p className="text-lg font-semibold text-white/85">and {hero.sidekick.name}</p>}
            <button type="button" onClick={() => go("set", hero.setId)} className="cursor-pointer text-sm font-bold text-white/70 underline-offset-4 hover:text-white hover:underline">{setNameOf(hero.setId)}</button>
            <div className="flex flex-wrap gap-2">
              {hero.hp != null && (
                <>
                  <AttackChip type={hero.attack} solid big />
                  <Chip solid big><Heart className="size-4 fill-rose-400 text-rose-400" aria-hidden="true" />{hero.hp} HP</Chip>
                  <Chip solid big><Footprints className="size-4" aria-hidden="true" />Move {hero.move}</Chip>
                </>
              )}
              {hero.artist && hero.artist !== "-" && <Chip solid big>Art: {hero.artist}</Chip>}
            </div>
          </div>
          <div className="order-1 flex justify-center sm:order-2">
            <Img src={`${BASE}avatars/${hero.slug}.jpg`} alt={hero.name} className="aspect-square w-52 rounded-3xl object-cover shadow-2xl shadow-black/60 ring-2 ring-white/25 sm:w-64" />
          </div>
        </div>
      </div>

      {hero.hp == null && <p className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 text-zinc-300">Stats and abilities for this hero have not been published yet.</p>}

      {hero.ability?.text && (
        <Section title="Special ability" hint={hero.ability.name}>
          <p className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 text-justify leading-relaxed text-zinc-200 hyphens-auto" lang="en">{hero.ability.text}</p>
        </Section>
      )}

      {hero.sidekick && (
        <Section title="Sidekick">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
            <span className="text-xl font-black text-zinc-50">{hero.sidekick.name}</span>
            <AttackChip type={hero.sidekick.attack} />
            <Chip><Heart className="size-3.5 fill-rose-400 text-rose-400" aria-hidden="true" />{hero.sidekick.hp} HP</Chip>
          </div>
        </Section>
      )}

      {siblings.length > 0 && (
        <Section title="More from this set">
          <div className="grid gap-5 lg:grid-cols-2">{siblings.map((h) => <HeroRow key={h.slug} hero={h} onOpen={(slug) => go("hero", slug)} />)}</div>
        </Section>
      )}
    </div>
  );
}

function Heroes({ go }) {
  const [q, setQ] = useState("");
  const [setId, setSetId] = useState("all");
  const [attack, setAttack] = useState("all");
  const [sort, setSort] = useState("name");
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return heroData
      .filter((h) => (setId === "all" || h.setId === setId) && (attack === "all" || (h.attack && (attack === "ranged") === /range/i.test(h.attack))) && (!t || h.name.toLowerCase().includes(t) || setNameOf(h.setId).toLowerCase().includes(t)))
      .sort((a, b) => (sort === "hp" ? (b.hp ?? -1) - (a.hp ?? -1) : sort === "move" ? (b.move ?? -1) - (a.move ?? -1) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name)));
  }, [q, setId, attack, sort]);
  return (
    <div className="space-y-6">
      <Toolbar count={list.length} noun="heroes">
        <SearchBox value={q} onChange={setQ} placeholder="Search hero" />
        <SetFilter value={setId} onChange={setSetId} onOpenHero={(slug) => go("hero", slug)} />
        <Select value={attack} onChange={setAttack} label="Attack type">
          <option value="all">Melee &amp; ranged</option>
          <option value="melee">Melee</option>
          <option value="ranged">Ranged</option>
        </Select>
        <Select value={sort} onChange={setSort} label="Sort">
          <option value="name">Sort: name</option>
          <option value="hp">Sort: HP</option>
          <option value="move">Sort: move</option>
        </Select>
      </Toolbar>
      <div className="grid gap-5 lg:grid-cols-2">{list.map((h) => <HeroRow key={h.slug} hero={h} onOpen={(slug) => go("hero", slug)} />)}</div>
      {!list.length && <p className="py-10 text-center text-zinc-400">No heroes match these filters.</p>}
    </div>
  );
}

/* -------------------------------------------------------------------- Maps */

const SIZE_LABEL = { small: ["Small maps", "1v1"], medium: ["Medium maps", "2–4 players"], large: ["Large maps", "2–5 players"] };

function MapCard({ map, onOpen }) {
  const v = villainByMap.get(map.id);
  return (
    <button type="button" onClick={() => onOpen(map.id)} className="group cursor-pointer rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 text-left transition hover:-translate-y-1 hover:border-amber-400/60 hover:shadow-xl hover:shadow-amber-500/10">
      <h4 className="text-xl font-black text-zinc-50">{map.title}</h4>
      <p className="mt-0.5 text-sm font-semibold text-zinc-400">{setNameOf(map.setId)}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Chip><Users className="size-3.5" aria-hidden="true" />{map.players}</Chip>
        <Chip tone="amber">{map.spots.length} start spaces</Chip>
        {v && <Chip tone="purple"><Skull className="size-3.5" aria-hidden="true" />{v.name}</Chip>}
      </div>
      <div className="mt-3 overflow-hidden rounded-lg border-4 border-black bg-black" style={{ aspectRatio: `${map.width} / ${map.height}` }}>
        <Img src={`${BASE}maps/${map.file}`} alt={map.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
      </div>
    </button>
  );
}

function MapPage({ map, onBack, go }) {
  const villain = villainByMap.get(map.id);
  const setHeroes = (setById.get(map.setId)?.heroes || []).map((slug) => heroBySlug.get(slug)).filter(Boolean);
  const spots = [...map.spots.map((s) => ({ ...s, label: s.n })), ...(map.villain ? [{ ...map.villain, label: 5, villain: true }] : [])];
  return (
    <div className="space-y-6">
      <BackButton onClick={onBack}>Back</BackButton>
      <div>
        <h2 className="text-3xl font-black text-zinc-50 sm:text-4xl">{map.title}</h2>
        <button type="button" onClick={() => go("set", map.setId)} className="mt-1 cursor-pointer text-sm font-bold text-amber-400 underline-offset-4 hover:underline">{setNameOf(map.setId)}</button>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip tone="amber">{map.spots.length} start spaces</Chip>
          {villain && <Chip tone="purple"><Skull className="size-3.5" aria-hidden="true" />Adventure · {villain.name}</Chip>}
        </div>
      </div>
      {map.info && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {[["Players", map.players], ["Zones", map.info.zones], ["Spaces", map.info.spaces], ["Size", SIZE_LABEL[map.size][0].replace(" maps", "")], ["Move center", map.info.moveCenter], ["Ranged center", map.info.rangedCenter], ["Hard cutoffs", map.info.hardCutoffs]].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-zinc-700 bg-zinc-900/80 px-3 py-3 text-center">
                <p className="text-xl font-extrabold text-amber-300">{v}</p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">{k}</p>
              </div>
            ))}
          </div>
          {map.info.illustrator && <p className="text-sm text-zinc-400">Illustrated by <span className="font-semibold text-zinc-200">{map.info.illustrator}</span></p>}
        </div>
      )}
      <div className="relative overflow-hidden rounded-2xl border-4 border-black bg-black shadow-xl shadow-black/40" style={{ aspectRatio: `${map.width} / ${map.height}` }}>
        <img src={`${BASE}maps/${map.file}`} alt={`${map.title} map`} className="block w-full" />
        {spots.map((s) => (
          <span key={s.label} className={`absolute grid size-[4.5%] min-h-6 min-w-6 -translate-x-1/2 -translate-y-1/2 rotate-45 place-items-center border-2 border-white shadow-lg ${s.villain ? "bg-fuchsia-600" : "bg-emerald-500"}`} style={{ left: `${(s.x / map.width) * 100}%`, top: `${(s.y / map.height) * 100}%` }}>
            <span className="-rotate-45 text-sm font-black text-white">{s.label}</span>
          </span>
        ))}
      </div>
      <p className="text-sm text-zinc-400">Green diamonds are the start spaces (1–{map.spots.length}){villain ? "; the purple diamond is the villain's space (5)." : "."}</p>
      {setHeroes.length > 0 && (
        <Section title="Heroes in this set" hint={setNameOf(map.setId)}>
          <div className="grid gap-5 lg:grid-cols-2">{setHeroes.map((h) => <HeroRow key={h.slug} hero={h} onOpen={(slug) => go("hero", slug)} />)}</div>
        </Section>
      )}
    </div>
  );
}

function MapGroups({ list, onOpen }) {
  return ["small", "medium", "large"].map((size) => {
    const items = list.filter((m) => m.size === size);
    if (!items.length) return null;
    return (
      <Section key={size} title={SIZE_LABEL[size][0]} hint={SIZE_LABEL[size][1]}>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{items.map((m) => <MapCard key={m.id} map={m} onOpen={onOpen} />)}</div>
      </Section>
    );
  });
}

function MapsView({ go }) {
  const [q, setQ] = useState("");
  const [size, setSize] = useState("all");
  const [sort, setSort] = useState("name");
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...matchupMaps]
      .filter((m) => (size === "all" || m.size === size) && (!t || m.title.toLowerCase().includes(t) || setNameOf(m.setId).toLowerCase().includes(t)))
      .sort((a, b) => (sort === "set" ? setNameOf(a.setId).localeCompare(setNameOf(b.setId)) || a.title.localeCompare(b.title) : a.title.localeCompare(b.title)));
  }, [q, size, sort]);
  return (
    <div className="space-y-6">
      <Toolbar count={list.length} noun="maps">
        <SearchBox value={q} onChange={setQ} placeholder="Search map" />
        <Select value={sort} onChange={setSort} label="Sort">
          <option value="name">Sort: name</option>
          <option value="set">Sort: set</option>
        </Select>
        <PillTabs value={size} onChange={setSize} options={[["all", "All sizes"], ["small", "Small"], ["medium", "Medium"], ["large", "Large"]]} />
      </Toolbar>
      <MapGroups list={list} onOpen={(id) => go("map", id)} />
      {!list.length && <p className="py-10 text-center text-zinc-400">No maps match.</p>}
    </div>
  );
}

/* -------------------------------------------------------------------- Sets */

function SetBox({ set, className = "", imgClass = "" }) {
  return set.image ? (
    <img src={`${BASE}${set.image}`} alt={set.name} loading="lazy" className={`object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.65)] ${imgClass}`} />
  ) : (
    <div className={`grid aspect-square place-items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-900 text-center text-sm font-bold text-zinc-500 ${className}`}>Box art coming soon</div>
  );
}

function SetsView({ go }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("new");
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return sets
      .filter((s) => !t || s.name.toLowerCase().includes(t) || s.heroes.some((h) => (heroBySlug.get(h)?.name || "").toLowerCase().includes(t)))
      .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "old" ? a.released.localeCompare(b.released) || a.name.localeCompare(b.name) : b.released.localeCompare(a.released) || a.name.localeCompare(b.name)));
  }, [q, sort]);
  return (
    <div className="space-y-6">
      <Toolbar count={list.length} noun="sets">
        <SearchBox value={q} onChange={setQ} placeholder="Search set" />
        <Select value={sort} onChange={setSort} label="Sort">
          <option value="new">Newest first</option>
          <option value="old">Oldest first</option>
          <option value="name">Name</option>
        </Select>
      </Toolbar>
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 pt-4 md:grid-cols-3 xl:grid-cols-4">
        {list.map((s) => (
          <button key={s.id} type="button" onClick={() => go("set", s.id)} className="group flex cursor-pointer flex-col items-center gap-3 text-center">
            <SetBox set={s} imgClass="aspect-square w-full max-w-[16rem] transition duration-300 group-hover:-translate-y-2 group-hover:scale-105" className="w-full max-w-[16rem]" />
            <span className="text-lg font-black leading-tight text-zinc-50 group-hover:text-amber-300">{s.name}</span>
            <span className="text-sm font-semibold text-zinc-400">{monthYear(s.released)} · {s.heroes.length} {s.heroes.length === 1 ? "hero" : "heroes"}</span>
          </button>
        ))}
      </div>
      {!list.length && <p className="py-10 text-center text-zinc-400">No sets match.</p>}
    </div>
  );
}

function SetPage({ set, onBack, go }) {
  const hs = set.heroes.map((slug) => heroBySlug.get(slug)).filter(Boolean);
  const ms = matchupMaps.filter((m) => m.setId === set.id).sort((a, b) => a.title.localeCompare(b.title));
  const adv = adventure.sets?.[set.id];
  return (
    <div className="space-y-8">
      <BackButton onClick={onBack}>Back</BackButton>
      <div className="grid items-center gap-8 sm:grid-cols-[18rem_1fr]">
        <div className="flex justify-center"><SetBox set={set} imgClass="aspect-square w-64 sm:w-72" className="w-64 sm:w-72" /></div>
        <div className="space-y-4">
          <h2 className="text-3xl font-black text-zinc-50 sm:text-4xl">{set.name}</h2>
          <div className="flex flex-wrap gap-2">
            <Chip tone="amber">Released {monthYear(set.released)}</Chip>
            <Chip>{hs.length} {hs.length === 1 ? "hero" : "heroes"}</Chip>
            <Chip>{ms.length} {ms.length === 1 ? "map" : "maps"}</Chip>
            {adv && <Chip tone="purple">Adventure set</Chip>}
          </div>
        </div>
      </div>

      <Section title="Heroes">
        <div className="grid gap-5 lg:grid-cols-2">{hs.map((h) => <HeroRow key={h.slug} hero={h} onOpen={(slug) => go("hero", slug)} />)}</div>
      </Section>

      {ms.length > 0 && (
        <Section title="Maps">
          <div className="grid gap-5 sm:grid-cols-2">{ms.map((m) => <MapCard key={m.id} map={m} onOpen={(id) => go("map", id)} />)}</div>
        </Section>
      )}
    </div>
  );
}

function HpByPlayers({ hp }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-widest text-zinc-400">HP by player count</p>
      <div className="grid grid-cols-4 gap-2">
        {hp.map((v, i) => (
          <div key={i} className="rounded-xl border border-zinc-700 bg-zinc-900/80 py-2 text-center">
            <p className="text-[11px] font-semibold text-zinc-400">{i + 1}P</p>
            <p className="flex items-center justify-center gap-1 text-xl font-extrabold text-amber-300"><Heart className="size-4" aria-hidden="true" />{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function NpcView({ kind, initial = null }) {
  const villain = kind === "villains";
  const list = (npcData[kind] || []).map((n) => ({ ...adventure[kind].find((x) => x.id === n.id), ...n }));
  const [open, setOpen] = useState(() => list.find((n) => n.id === initial) || null);
  const accent = villain ? "text-purple-300" : "text-orange-300";
  return (
    <div className="space-y-4">
      <Toolbar count={list.length} noun={kind} />
      <div className={`grid gap-4 ${villain ? "lg:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-3"}`}>
        {list.map((n) => (
          <button key={n.id} type="button" onClick={() => setOpen(n)} className={`group flex cursor-pointer overflow-hidden rounded-2xl border bg-zinc-900/60 text-left transition hover:-translate-y-1 hover:shadow-xl ${villain ? "border-purple-500/40 hover:border-purple-400 hover:shadow-purple-500/20" : "border-orange-500/30 hover:border-orange-400 hover:shadow-orange-500/20"}`}>
            <Img src={`${BASE}adventure/${kind}/${n.id}.jpg`} alt={n.name} className="aspect-[3/4] w-32 shrink-0 object-cover sm:w-40" />
            <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
              <p className={`text-xs font-bold uppercase tracking-widest ${accent}`}>{setById.get(n.set)?.name}</p>
              <p className="text-lg font-black leading-tight text-zinc-50">{n.name}</p>
              {villain && (
                <div className="flex flex-wrap gap-1.5">
                  {n.difficulty && <Chip tone={n.difficulty === "Easy" ? "green" : "amber"}>{n.difficulty}</Chip>}
                  <Chip tone="amber"><Heart className="size-3" aria-hidden="true" />{n.hpByPlayers[0]}–{n.hpByPlayers[3]}</Chip>
                  {n.map && <Chip tone="green"><MapIcon className="size-3" aria-hidden="true" />{mapById.get(n.map)?.name}</Chip>}
                </div>
              )}
              <p className="line-clamp-4 text-sm text-zinc-300">{n.text}</p>
            </div>
          </button>
        ))}
      </div>
      {open && (
        <Modal onClose={() => setOpen(null)} label={open.name}>
          <div className="grid sm:grid-cols-[16rem_1fr]">
            <Img src={`${BASE}adventure/${kind}/${open.id}.jpg`} alt={open.name} className="aspect-[3/4] w-full object-cover sm:h-full" />
            <div className="space-y-4 p-5 pr-14 sm:p-6 sm:pr-14">
              <div>
                <p className={`text-xs font-bold uppercase tracking-widest ${accent}`}>{villain ? "Villain" : "Minion"} · {setById.get(open.set)?.name}</p>
                <h3 className="text-2xl font-black text-zinc-50">{open.name}</h3>
              </div>
              <p className="text-justify text-sm leading-relaxed text-zinc-200 hyphens-auto" lang="en">{open.text}</p>
              {villain && (
                <>
                  <HpByPlayers hp={open.hpByPlayers} />
                  <div className="flex flex-wrap gap-2">
                    {open.difficulty && <Chip tone={open.difficulty === "Easy" ? "green" : "amber"}>Difficulty: {open.difficulty}</Chip>}
                    {open.map && <Chip tone="green"><MapIcon className="size-3.5" aria-hidden="true" />Plays on {mapById.get(open.map)?.name}</Chip>}
                  </div>
                  {open.win && <p className="text-sm text-zinc-300"><span className="font-bold text-emerald-300">Win:</span> {open.win}</p>}
                  {open.lose && <p className="text-sm text-zinc-300"><span className="font-bold text-rose-300">Lose:</span> {open.lose}</p>}
                  {open.mechanics?.map((m) => (
                    <div key={m.title} className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-4">
                      <p className="text-xs font-bold uppercase tracking-widest text-purple-300">{m.title}</p>
                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-200">{m.text}</p>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function GameInfo(props) {
  return (
    <div className="overflow-x-clip">
      <GameInfoInner {...props} />
    </div>
  );
}

function GameInfoInner({ section }) {
  // A "view" (hero / map / set page) opened from a list or from another page; it resets when the menu section changes.
  const [view, setView] = useState(null);
  const [prev, setPrev] = useState(section);
  if (prev !== section) {
    setPrev(section);
    setView(null);
  }
  const go = (type, id) => {
    setView((v) => ({ type, id, back: v }));
    window.scrollTo({ top: 0 });
  };
  const back = () => {
    setView((v) => v?.back ?? null);
    window.scrollTo({ top: 0 });
  };

  if (view) {
    if (view.type === "hero" && heroBySlug.has(view.id)) return <HeroPage key={view.id} hero={heroBySlug.get(view.id)} onBack={back} go={go} />;
    if (view.type === "map" && mapById.has(view.id)) return <MapPage key={view.id} map={mapById.get(view.id)} onBack={back} go={go} />;
    if (view.type === "set" && setById.has(view.id)) return <SetPage key={view.id} set={setById.get(view.id)} onBack={back} go={go} />;
  }
  if (view && (view.type === "villain" || view.type === "minion")) {
    return (
      <div className="space-y-5">
        <BackButton onClick={back}>Back</BackButton>
        <NpcView key={view.id} kind={view.type === "villain" ? "villains" : "minions"} initial={view.id} />
      </div>
    );
  }
  return (
    <div>
      {section === "game-heroes" && <Heroes go={go} />}
      {section === "game-maps" && <MapsView go={go} />}
      {section === "game-sets" && <SetsView go={go} />}
      {section === "game-villains" && <NpcView kind="villains" />}
      {section === "game-minions" && <NpcView kind="minions" />}
    </div>
  );
}
