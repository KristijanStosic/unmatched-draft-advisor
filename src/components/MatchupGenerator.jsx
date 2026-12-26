import HeroName from "@/components/HeroName";
import { avatarSmall, mapSmall } from "@/lib/thumbs";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, Dices, Eye, Scale, Skull, Swords, TriangleAlert, Users } from "lucide-react";
import { heroColor } from "@/lib/heroColor";
import MatchupRating from "@/components/MatchupRating";
import setsData from "@/data/sets.json";
import matchupMaps from "@/data/matchupMaps.json";
import adventureData from "@/data/adventure.json";
import {
  FAIR_MAX, FAIR_MIN, MAX_PLAYERS, TEAM_SPOTS, adventureMaps, chosenMaps, fairPairs, heroPool, mapGroups, mapsFor, pickAdventure,
  pickMatchupMap, pickOneVsOne, pickTwoVsTwo, placements, setsWithHeroes,
} from "@/lib/randomMatchup";

const GENERATE_MS = 600;
const pct = (n) => (n == null ? "N/A" : `${n.toFixed(1)}%`);
const MODES = [
  { id: "1v1", label: "1 v 1", spots: 2 },
  { id: "2v2", label: "2 v 2", spots: 4 },
  { id: "adventure", label: "Adventure", spots: 4 },
];

/* Dropdown with every set (expandable) and its heroes as checkboxes. */
function SetPicker({ sets, selected, onChange, names, imageOf, label = "Sets & heroes", unit = "heroes" }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(() => new Set());
  const root = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const total = sets.reduce((s, set) => s + set.heroes.length, 0);
  const allSlugs = useMemo(() => [...new Set(sets.flatMap((s) => s.heroes))], [sets]);
  const toggleHeroes = (slugs, on) => {
    const next = new Set(selected);
    slugs.forEach((s) => (on ? next.add(s) : next.delete(s)));
    onChange(next);
  };
  const toggleExpanded = (id) => setExpanded((old) => {
    const next = new Set(old);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-full cursor-pointer items-center gap-3 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm font-semibold hover:border-amber-400/60"
      >
        <span className="truncate">{label}</span>
        <span className="ml-auto shrink-0 whitespace-nowrap text-amber-300">{allSlugs.filter((s) => selected.has(s)).length}/{allSlugs.length} {unit}</span>
        <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute left-0 z-30 mt-1 w-full min-w-72 rounded-xl border border-zinc-700 bg-zinc-900 p-2 shadow-2xl">
          <div className="mb-2 flex gap-2">
            <Button type="button" size="sm" variant="outline" className="cursor-pointer" onClick={() => toggleHeroes(allSlugs, true)}>Select all</Button>
            <Button type="button" size="sm" variant="outline" className="cursor-pointer" onClick={() => toggleHeroes(allSlugs, false)}>Clear</Button>
            <span className="ml-auto self-center text-xs text-zinc-500">{sets.length} sets · {total} entries</span>
          </div>
          <ul className="max-h-96 space-y-1 overflow-y-auto pr-1">
            {sets.map((set) => {
              const chosen = set.heroes.filter((s) => selected.has(s)).length;
              const all = chosen === set.heroes.length;
              const isOpen = expanded.has(set.id);
              return (
                <li key={set.id} className="rounded-lg bg-zinc-950/60">
                  <div className="flex items-center gap-2 p-1.5">
                    <button type="button" aria-label={`${isOpen ? "Collapse" : "Expand"} ${set.name}`} aria-expanded={isOpen}
                      className="cursor-pointer rounded p-1 text-zinc-400 hover:text-amber-300" onClick={() => toggleExpanded(set.id)}>
                      {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                    </button>
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={all}
                        ref={(el) => { if (el) el.indeterminate = chosen > 0 && !all; }}
                        onChange={(e) => toggleHeroes(set.heroes, e.target.checked)}
                        className="size-4 accent-amber-400"
                      />
                      <span className="truncate">{set.name}</span>
                    </label>
                    <span className="text-xs text-zinc-500 tabular-nums">{chosen}/{set.heroes.length}</span>
                  </div>
                  {isOpen && (
                    <ul className="space-y-0.5 pb-1.5 pl-9">
                      {set.heroes.map((slug) => (
                        <li key={slug}>
                          <label className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-0.5 text-sm text-zinc-300 hover:bg-zinc-800">
                            <input type="checkbox" checked={selected.has(slug)} onChange={(e) => toggleHeroes([slug], e.target.checked)} className="size-4 accent-amber-400" />
                            {imageOf && <img src={imageOf(slug)} alt="" loading="lazy" aria-hidden="true" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} className="h-6 w-6 shrink-0 rounded object-cover" />}
                            {names.get(slug) ?? slug}
                          </label>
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

const BASE = import.meta.env.BASE_URL;

// Square avatars live in public/avatars/<slug>.jpg; the full card art is the fallback.
function Portrait({ hero, className = "", style }) {
  if (!hero) return <div className={`bg-zinc-800 ${className}`} style={style} />;
  return (
    <img
      src={avatarSmall(hero.slug)}
      alt={hero.name}
      loading="lazy"
      className={`object-cover object-top ${className}`}
      style={style}
      onError={(e) => {
        if (e.currentTarget.dataset.fallback) { e.currentTarget.style.visibility = "hidden"; return; }
        e.currentTarget.dataset.fallback = "1";
        e.currentTarget.src = hero.image;
      }}
    />
  );
}


const initials = (name) => name.split(/[\s&]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

// Villains and minions: public/adventure/villains|minions/<id>.jpg, initials until the image exists.
function NpcPortrait({ npc, kind, className = "" }) {
  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-zinc-800 font-black text-zinc-300 ${className}`}>
      <span aria-hidden="true">{initials(npc.name)}</span>
      <img
        src={`${BASE}adventure/${kind}s/${npc.id}.jpg`}
        alt={npc.name}
        loading="lazy"
        className="absolute inset-0 size-full object-cover object-top"
        onError={(e) => { e.currentTarget.style.display = "none"; }}
      />
    </div>
  );
}

/* The map with the heroes sitting on start spaces 1-4 (and, in Adventure, the villain and minions). */
function MapBoard({ map, items, bySlug, npcs = [] }) {
  const spots = new Map(map.spots.map((s) => [s.n, s]));
  return (
    <div
      className="relative w-full overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950 shadow-xl shadow-black/30"
      style={{ aspectRatio: `${map.width} / ${map.height}` }}
    >
      <img src={`${BASE}maps/${map.file}`} alt={`${map.name} map`} className="block w-full" />
      {items.map(({ n, slug, side }) => {
        const spot = spots.get(n);
        if (!spot) return null;
        const hero = bySlug.get(slug);
        const hc = heroColor(hero, side === "a" ? "#34d399" : "#fb7185");
        return (
          // Outer box only positions (centre on the start space); the inner box animates.
          <div
            key={n}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${(spot.x / map.width) * 100}%`, top: `${(spot.y / map.height) * 100}%`, width: "10.5%" }}
          >
            <div className="matchup-token relative" style={{ animationDelay: `${n * 90}ms` }}>
              <div className="aspect-square rounded-full p-[4%] shadow-xl" style={{ backgroundImage: hc.gradient, boxShadow: `0 10px 28px -6px color-mix(in srgb, ${hc.main} 65%, transparent)` }}>
                <div className="size-full overflow-hidden rounded-full border-2 border-zinc-950/80 bg-zinc-900">
                  <Portrait hero={hero} className="size-full" />
                </div>
              </div>
              {/* Start space: a black diamond beside the token (on the other side near the right edge), edge in the colour of the hero */}
              <span
                aria-label={`Start space ${n}`}
                className={`pointer-events-none absolute top-1/2 flex aspect-square w-[44%] -translate-y-1/2 rotate-45 items-center justify-center rounded-[4px] border-[3px] border-solid bg-zinc-950 shadow-lg shadow-black/60 ${spot.x / map.width > 0.7 ? "right-full mr-[4%]" : "left-full ml-[4%]"}`}
                style={{ borderColor: hc.main }}
              >
                <span className="-rotate-45 text-[11px] font-black text-white sm:text-base md:text-xl">{n}</span>
              </span>
              {/* Name in a speech bubble (below the token when it sits near the top edge) */}
              <span
                className={`pointer-events-none absolute left-1/2 z-10 w-max max-w-[170%] -translate-x-1/2 rounded-lg border px-1.5 py-0.5 text-center text-[10px] leading-tight font-bold shadow-lg shadow-black/50 sm:text-xs md:px-2 md:text-sm ${spot.y / map.height < 0.22 ? "top-full mt-1" : "bottom-full mb-1"}`}
                style={{ borderColor: hc.light, backgroundColor: `color-mix(in srgb, ${hc.main} 35%, #09090b)`, color: "#fff" }}
              >
                {hero?.name ?? slug}
                <span aria-hidden="true" style={{ borderColor: hc.light, backgroundColor: `color-mix(in srgb, ${hc.main} 35%, #09090b)` }} className={`absolute left-1/2 size-2 -translate-x-1/2 rotate-45 border ${spot.y / map.height < 0.22 ? "-top-1 border-r-0 border-b-0" : "-bottom-1 border-t-0 border-l-0"}`} />
              </span>
            </div>
          </div>
        );
      })}
      {npcs.map(({ key, kind, npc, x, y }) => {
        const villain = kind === "villain";
        return (
          <div
            key={key}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${(x / map.width) * 100}%`, top: `${(y / map.height) * 100}%`, width: villain ? "12%" : "9.5%" }}
          >
            <div className="matchup-token relative" style={{ animationDelay: villain ? "0ms" : "350ms" }}>
              <div className={`aspect-square rounded-full bg-linear-to-br p-[4%] shadow-xl ${villain ? "from-fuchsia-200 via-purple-500 to-indigo-800 shadow-purple-600/60" : "from-amber-200 via-orange-500 to-red-800 shadow-orange-600/50"}`}>
                <NpcPortrait npc={npc} kind={kind} className="size-full rounded-full border-2 border-zinc-950/80 text-sm sm:text-xl" />
              </div>
              {villain && (
                <span aria-label="Villain space 5" className={`pointer-events-none absolute top-1/2 flex aspect-square w-[40%] -translate-y-1/2 rotate-45 items-center justify-center rounded-[4px] border-[3px] border-fuchsia-400 bg-zinc-950 shadow-lg shadow-black/60 ${x / map.width > 0.7 ? "right-full mr-[4%]" : "left-full ml-[4%]"}`}>
                  <span className="-rotate-45 text-[11px] font-black text-white sm:text-base md:text-xl">5</span>
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* 1 v 1 under the map: names, games played, reveal button, split win-rate bar. */
function OneVsOne({ match, fair, bySlug }) {
  const [revealed, setRevealed] = useState(false);
  const a = bySlug.get(match.a);
  const b = bySlug.get(match.b);
  const data = match.data;
  const rateA = data ? data.rate : null;
  const rateB = data ? 100 - data.rate : null;
  const ca = heroColor(a, "#34d399"), cb = heroColor(b, "#fb7185");
  return (
    <div className="space-y-4 rounded-xl border border-zinc-700 bg-zinc-900/80 p-4 text-center">
      <h3 className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xl font-black sm:text-3xl">
        <span className="flex items-center gap-2 text-white">
          <Portrait hero={a} className="size-9 rounded-full border-2 sm:size-12" style={{ borderColor: ca.main }} />{a?.name ?? match.a}
        </span>
        <span className="text-sm font-bold text-zinc-500 uppercase">vs</span>
        <span className="flex items-center gap-2 text-white">
          {b?.name ?? match.b}<Portrait hero={b} className="size-9 rounded-full border-2 sm:size-12" style={{ borderColor: cb.main }} />
        </span>
      </h3>
      <p className="text-sm text-zinc-300">
        {data ? <><strong className="tabular-nums text-zinc-50">{data.games}</strong> games played</> : "No games recorded for this matchup"}
        {fair && <span className="ml-2 inline-block rounded-full border border-emerald-500/50 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">Fair matchup · {FAIR_MIN}–{FAIR_MAX}%</span>}
      </p>
      {!revealed ? (
        <Button type="button" variant="outline" className="cursor-pointer gap-2 border-amber-400/60 font-semibold text-amber-200" onClick={() => setRevealed(true)}>
          <Eye className="size-4" aria-hidden="true" /> Reveal win rates
        </Button>
      ) : data ? (
        <div className="mx-auto w-full max-w-2xl space-y-2">
          <div className="flex justify-between text-sm font-bold tabular-nums sm:text-base">
            <span className="flex items-center gap-2 text-white">{a && <HeroName slug={a.slug} name={a.name} fallback={a.image} size={24} />} {pct(rateA)}</span>
            <span className="flex items-center gap-2 text-white">{pct(rateB)} {b && <HeroName slug={b.slug} name={b.name} fallback={b.image} size={24} />}</span>
          </div>
          <div role="img" aria-label={`${a?.name} ${pct(rateA)}, ${b?.name} ${pct(rateB)}`} className="flex h-4 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full transition-[width] duration-700 ease-out" style={{ backgroundImage: ca.gradient, width: `${rateA}%` }} />
            <div className="h-full transition-[width] duration-700 ease-out" style={{ backgroundImage: cb.gradient, width: `${rateB}%` }} />
          </div>
          <MatchupRating rate={rateA} games={data.games} />
        </div>
      ) : (
        <p className="text-sm text-zinc-400">There is no win-rate data for this matchup.</p>
      )}
    </div>
  );
}

function TeamCard({ title, side, slugs, bySlug, spots }) {
  return (
    <div className={`rounded-xl border p-3 ${side === "a" ? "border-emerald-500/40 bg-emerald-500/5" : "border-rose-500/40 bg-rose-500/5"}`}>
      <h3 className={`mb-2 text-sm font-bold uppercase tracking-wide ${side === "a" ? "text-emerald-300" : "text-rose-300"}`}>{title}</h3>
      <ul className="space-y-2">
        {slugs.map((slug, i) => (
          <li key={slug} className="flex items-center gap-3">
            <Portrait hero={bySlug.get(slug)} className="h-14 w-11 rounded-md border-2" style={{ borderColor: heroColor(bySlug.get(slug)).main }} />
            <div className="min-w-0">
              <p className="truncate font-semibold">{bySlug.get(slug)?.name ?? slug}</p>
              <p className="text-xs text-zinc-400">Start space {spots[i]}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AdventureTeams({ result, bySlug }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wide text-emerald-300 uppercase"><Users className="size-4" aria-hidden="true" /> Party team</h3>
        <ul className="space-y-2">
          {result.heroes.map((slug, i) => (
            <li key={slug} className="flex items-center gap-3">
              <Portrait hero={bySlug.get(slug)} className="size-12 rounded-full border-2" style={{ borderColor: heroColor(bySlug.get(slug)).main }} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{bySlug.get(slug)?.name ?? slug}</p>
                <p className="text-xs text-zinc-400">Player {i + 1} · start space {i + 1}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl border border-purple-500/40 bg-purple-500/5 p-3">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wide text-purple-300 uppercase"><Skull className="size-4" aria-hidden="true" /> Villain team</h3>
        <ul className="space-y-2">
          <li className="flex items-center gap-3">
            <NpcPortrait npc={result.villain} kind="villain" className="size-12 rounded-full border-2 border-purple-400 text-sm" />
            <div className="min-w-0">
              <p className="truncate font-bold">{result.villain.name}</p>
              <p className="text-xs text-zinc-400">Villain · space 5</p>
            </div>
          </li>
          {result.minions.map((m) => (
            <li key={m.id} className="flex items-center gap-3">
              <NpcPortrait npc={m} kind="minion" className="size-12 rounded-full border-2 border-orange-400 text-sm" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{m.name}</p>
                <p className="text-xs text-zinc-400">Minion · next to the villain</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function MatchupGenerator({ heroes, index, isLoading }) {
  const [mode, setMode] = useState("1v1");
  const [fair, setFair] = useState(false);
  const [players, setPlayers] = useState(2);
  const [selected, setSelected] = useState(null); // null = everything (until the user changes it)
  const [selectedMaps, setSelectedMaps] = useState(null); // same idea for the map pool
  const [result, setResult] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const bySlug = useMemo(() => new Map(heroes.map((h) => [h.slug, h])), [heroes]);
  const names = useMemo(() => new Map(heroes.map((h) => [h.slug, h.name])), [heroes]);
  const sets = useMemo(() => setsWithHeroes(setsData, heroes.map((h) => h.slug)), [heroes]);
  const allSlugs = useMemo(() => new Set(sets.flatMap((s) => s.heroes)), [sets]);
  const chosen = selected ?? allSlugs;
  const pool = useMemo(() => heroPool(sets, chosen), [sets, chosen]);
  const spotsNeeded = MODES.find((m) => m.id === mode).spots;
  const adventure = mode === "adventure";
  const groups = useMemo(() => mapGroups(setsData, matchupMaps), []);
  const mapNames = useMemo(() => new Map(matchupMaps.map((m) => [m.id, m.name])), []);
  const mapFiles = useMemo(() => new Map(matchupMaps.map((m) => [m.id, m.file])), []);
  const allMapIds = useMemo(() => new Set(matchupMaps.map((m) => m.id)), []);
  const chosenMapIds = selectedMaps ?? allMapIds;
  const mapPool = useMemo(() => chosenMaps(matchupMaps, chosenMapIds), [chosenMapIds]);
  const usableMaps = adventure ? adventureMaps(mapPool) : mapsFor(mapPool, spotsNeeded);
  const fairCount = useMemo(() => (mode === "1v1" && fair ? fairPairs(pool, index).length : 0), [mode, fair, pool, index]);

  const problem = isLoading ? "Loading hero data…"
    : mode === "1v1" && pool.length < 2 ? "Select at least 2 heroes."
    : mode === "2v2" && pool.length < 4 ? "Select at least 4 heroes for a 2 v 2."
    : adventure && pool.length < players ? `Select at least ${players} hero${players === 1 ? "" : "es"} for ${players} player${players === 1 ? "" : "s"}.`
    : !usableMaps.length ? (mapPool.length === matchupMaps.length ? "No map with enough start spaces is available yet." : adventure ? "Select at least one Adventure map in the map pool." : `Select at least one map with ${spotsNeeded} start spaces in the map pool.`)
    : mode === "1v1" && fair && fairCount === 0 ? `No ${FAIR_MIN}–${FAIR_MAX}% matchup exists in this selection. Add more heroes or turn off Fair matchup.`
    : "";

  function generate() {
    if (problem || generating) return;
    setGenerating(true);
    setMessage("");
    timer.current = setTimeout(() => {
      if (adventure) {
        const game = pickAdventure({ pool, players, villains: adventureData.villains, minions: adventureData.minions, maps: mapPool });
        setResult(game ? { mode, game, map: game.map, id: Date.now() } : null);
        setGenerating(false);
        return;
      }
      const map = pickMatchupMap(mapPool, spotsNeeded);
      const match = mode === "1v1" ? pickOneVsOne(pool, index, { fair }) : pickTwoVsTwo(pool);
      setResult(match && map ? { mode, fair, match, map, id: Date.now() } : null);
      setGenerating(false);
    }, GENERATE_MS);
  }

  const shown = result && result.mode === mode ? result : null;

  return (
    <section className="space-y-5">
      <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div role="group" aria-label="Matchup type" className="flex gap-1 rounded-xl border border-zinc-700/60 bg-zinc-950 p-1">
            {MODES.map((m) => (
              <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => { setMode(m.id); setMessage(""); }}
                className={`cursor-pointer rounded-lg px-4 py-1.5 text-sm font-bold transition-colors ${mode === m.id ? "bg-amber-400 text-zinc-950" : "text-zinc-300 hover:bg-zinc-800"}`}>
                {m.label}
              </button>
            ))}
          </div>
          {mode === "1v1" && (
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm font-semibold">
              <input type="checkbox" checked={fair} onChange={(e) => setFair(e.target.checked)} className="size-4 accent-amber-400" />
              <Scale className="size-4 text-amber-300" aria-hidden="true" />
              Fair matchup <span className="font-normal text-zinc-400">({FAIR_MIN}–{FAIR_MAX}%)</span>
            </label>
          )}
          {adventure && (
            <div role="group" aria-label="Number of players" className="flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 p-1 pl-3 text-sm font-semibold">
              <Users className="size-4 text-amber-300" aria-hidden="true" /> Players
              {Array.from({ length: MAX_PLAYERS }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" aria-pressed={players === n} onClick={() => setPlayers(n)}
                  className={`size-8 cursor-pointer rounded-md text-sm font-bold transition-colors ${players === n ? "bg-amber-400 text-zinc-950" : "text-zinc-300 hover:bg-zinc-800"}`}>{n}</button>
              ))}
            </div>
          )}
          <Button type="button" size="lg" onClick={generate} disabled={Boolean(problem) || generating} aria-busy={generating}
            className="ml-auto h-10 cursor-pointer gap-2 border border-amber-400 bg-amber-400 px-6 font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-50">
            {generating ? <><span className="map-spinner" aria-hidden="true" /> Generating…</> : <><Dices className="size-4" aria-hidden="true" /> Generate</>}
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <SetPicker sets={sets} selected={chosen} onChange={setSelected} names={names} imageOf={(slug) => avatarSmall(slug)} />
          <SetPicker sets={groups} selected={chosenMapIds} onChange={setSelectedMaps} names={mapNames} imageOf={(id) => mapSmall(mapFiles.get(id))} label="Maps" unit="maps" />
        </div>
        <p className="text-xs text-zinc-400">
          {pool.length} heroes in the pool · {usableMaps.length} map{usableMaps.length === 1 ? "" : "s"} {adventure ? "with a villain space" : `with ${spotsNeeded} start spaces`}
          {mode === "1v1" && fair && pool.length > 1 ? ` · ${fairCount} fair pairing${fairCount === 1 ? "" : "s"} available` : ""}
        </p>
        {problem && (
          <p role="alert" className="flex gap-2 text-sm text-amber-300"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{problem}</p>
        )}
        {message && <p role="status" className="text-sm text-amber-300">{message}</p>}
      </div>

      <div aria-live="polite">
        {generating && (
          <div role="status" className="rounded-xl border border-amber-400/40 bg-zinc-900/70 p-8 text-center">
            <span className="map-spinner map-spinner-lg" aria-hidden="true" />
            <p className="mt-3 font-semibold text-amber-300">Drawing {adventure ? "an adventure" : mode === "1v1" ? "a 1 v 1 matchup" : "a 2 v 2 matchup"}…</p>
          </div>
        )}
        {!generating && shown && (
          <article key={shown.id} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-xl font-bold"><Swords className="size-5 text-amber-300" aria-hidden="true" /> {shown.map.name}</h3>
              <Button type="button" variant="outline" className="cursor-pointer gap-2" onClick={generate} disabled={Boolean(problem)}><Dices className="size-4" aria-hidden="true" /> Reroll</Button>
            </div>
            {shown.mode === "adventure" ? (
              <>
                <MapBoard
                  map={shown.map}
                  items={shown.game.heroes.map((slug, i) => ({ n: i + 1, slug, side: "a" }))}
                  npcs={[
                    { key: "villain", kind: "villain", npc: shown.game.villain, x: shown.map.villain.x, y: shown.map.villain.y },
                    ...shown.game.minions.map((m) => ({ key: m.id, kind: "minion", npc: m, x: m.x, y: m.y })),
                  ]}
                  bySlug={bySlug}
                />
                <AdventureTeams result={shown.game} bySlug={bySlug} />
              </>
            ) : (
              <MapBoard map={shown.map} items={placements(shown.match, shown.mode)} bySlug={bySlug} />
            )}
            {shown.mode === "adventure" ? null : shown.mode === "1v1" ? (
              <OneVsOne key={shown.id} match={shown.match} fair={shown.fair} bySlug={bySlug} />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <TeamCard title="Team A" side="a" slugs={shown.match.a} bySlug={bySlug} spots={TEAM_SPOTS.a} />
                <TeamCard title="Team B" side="b" slugs={shown.match.b} bySlug={bySlug} spots={TEAM_SPOTS.b} />
              </div>
            )}
          </article>
        )}
        {!generating && !shown && !problem && (
          <p className="rounded-xl border border-dashed border-zinc-700 p-8 text-center text-sm text-zinc-400">Choose sets and press Generate to draw a matchup (or an Adventure) on a map.</p>
        )}
      </div>
    </section>
  );
}
