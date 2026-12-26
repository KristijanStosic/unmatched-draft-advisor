import MatchupRating, { MatchupLegend } from '@/components/MatchupRating';
import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { matchup } from "@/lib/draftStrategy";
import { groupVariants, heroLabel } from "@/lib/heroGroups";
import HeroName from "@/components/HeroName";
import ImagePicker from "@/components/ImagePicker";
import { heroImage } from "@/lib/pickerOptions";
import { avatarFull } from "@/lib/thumbs";
import HeroMatchupList from "@/components/HeroMatchupList";
import { heroBarStyle } from "@/lib/heroColor";
import { closeMatchups, heroPoolMatchups, teamMatchups } from "@/lib/matchupExplorer";

const pct = (n) => (n == null ? "N/A" : `${n.toFixed(1)}%`);
const heroOpts = (list, placeholder) => [{ value: "", label: placeholder }, ...list.map((h) => ({ value: h.slug, label: heroLabel(h), image: heroImage(h), fallback: h.image }))];
const LETTERS = "ABCDEF";
const selectClass =
  "w-full rounded border border-zinc-700 bg-zinc-950 p-2 text-sm";

export default function MatchupExplorer({ open, onOpenChange, heroes, index, available, banned }) {
  const [poolHero, setPoolHero] = useState("");
  const poolHeroes = useMemo(
    () => groupVariants(
      heroes
        .filter((hero) => {
          const family = hero.parent || hero.slug;
          return (available.includes(hero.slug) || available.includes(family)) && !banned.includes(hero.slug) && !banned.includes(family);
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
    ),
    [heroes, available, banned],
  );
  const selectedHero = poolHeroes.find((hero) => hero.slug === poolHero);
  const poolRows = useMemo(
    () => heroPoolMatchups(heroes, index, poolHero, available, banned),
    [heroes, index, poolHero, available, banned],
  );
  const [mode, setMode] = useState("pair");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const size = mode === "team3" ? 3 : 2; // heroes per side in the team modes
  const [teams, setTeams] = useState({ 2: ["", "", "", ""], 3: ["", "", "", "", "", ""] });
  const team = teams[size];
  const setSlot = (i, v) => setTeams((all) => ({ ...all, [size]: all[size].map((x, j) => (j === i ? v : x)) }));
  const teamRows = useMemo(
    () => teamMatchups(index, team.slice(0, size), team.slice(size)),
    [index, team, size],
  );
  const teamFull = team.every(Boolean) && new Set(team).size === size * 2;
  const heroOf = (slug) => heroes.find((h) => h.slug === slug);
  const [filterHero, setFilterHero] = useState("");
  const [minimum, setMinimum] = useState(1);
  const [search, setSearch] = useState("");
  const [gamesSort, setGamesSort] = useState(""); // "": closest to 50-50 first (default) | "desc" | "asc" by games played
  const sorted = useMemo(
    () => groupVariants([...heroes].sort((a, b) => a.name.localeCompare(b.name))),
    [heroes],
  );
  const a = heroes.find((h) => h.slug === first),
    b = heroes.find((h) => h.slug === second);
  const data =
    a && b && first !== second ? matchup(index, first, second) : null;
  const rows = useMemo(
    () => closeMatchups(sorted, index, filterHero, minimum),
    [sorted, index, filterHero, minimum],
  );
  const found = rows.filter((r) =>
    `${r.a.name} ${r.b.name}`.toLowerCase().includes(search.toLowerCase()),
  );
  // Stable sort: equal games keep the "closest to 50-50" order.
  const shown = gamesSort ? [...found].sort((x, y) => (gamesSort === "desc" ? y.games - x.games : x.games - y.games)) : found;
  const nextSort = { "": "desc", desc: "asc", asc: "" }[gamesSort];
  const SortIcon = gamesSort === "desc" ? ArrowDown : gamesSort === "asc" ? ArrowUp : ArrowUpDown;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-amber-900/50 bg-zinc-900 text-zinc-100 sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Matchup Explorer</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {[
            ["pair", "Hero vs Hero"],
            ["team", "2 vs 2"],
            ["team3", "3 vs 3"],
            ["pool", "Hero vs Available Pool"],
            ["close", "Close matchups · 45–55%"],
          ].map(([value, title]) => (
            <Button
              className="hover:cursor-pointer"
              key={value}
              variant={mode === value ? "default" : "outline"}
              onClick={() => setMode(value)}
            >
              {title}
            </Button>
          ))}
        </div>
        {mode === "pair" ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["Hero A", first, setFirst, second],
                ["Hero B", second, setSecond, first],
              ].map(([title, value, setValue, exclude]) => (
                <label key={title} className="space-y-1 text-sm">
                  <span>{title}</span>
                  <ImagePicker label={title} options={heroOpts(sorted.filter((h) => h.slug !== exclude), "Choose a hero")} value={value} onChange={setValue} />
                </label>
              ))}
            </div>
            {a && b ? (() => {
              const rateA = data?.rate ?? null, rateB = data ? 100 - data.rate : null;
              const lead = data ? (rateA > rateB ? "a" : rateB > rateA ? "b" : "") : "";
              return (
                <div className="space-y-4 rounded-lg border border-amber-900/50 bg-zinc-950 p-4">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    {[[a, "a"], [b, "b"]].map(([hero, side]) => (
                      <div key={hero.slug} className={`flex flex-col items-center gap-2 text-center ${side === "b" ? "order-3" : ""}`}>
                        <img src={avatarFull(hero.slug)} alt={hero.name} onError={(e) => { if (!e.currentTarget.dataset.fallback) { e.currentTarget.dataset.fallback = "1"; e.currentTarget.src = hero.image; } }} className="size-24 rounded-full border-4 border-zinc-700 object-cover sm:size-32" />
                        <p className="text-lg font-bold">{hero.name}</p>
                      </div>
                    ))}
                    <span className="order-2 flex size-12 items-center justify-center rounded-full bg-zinc-800 text-sm font-bold text-zinc-300">vs</span>
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    {[["a", rateA, a], ["b", rateB, b]].map(([side, rate, hero]) => (
                      <div key={side} className={side === "b" ? "text-right" : ""}>
                        <p className={`font-extrabold tabular-nums leading-none ${lead === side ? "text-5xl text-zinc-50 sm:text-6xl" : "text-3xl text-zinc-400 sm:text-4xl"}`}>{pct(rate)}</p>
                        <div className={`mt-2 flex ${side === "b" ? "justify-end" : ""}`}><MatchupRating rate={rate} games={data?.games} /></div>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5" role="img" aria-label={data ? `${a.name} ${pct(rateA)}, ${b.name} ${pct(rateB)}` : "No data"}>
                    <div className="h-3 rounded-full" style={{ ...heroBarStyle(a), width: `${data ? rateA : 50}%`, opacity: data ? 1 : 0.25 }} />
                    <div className="h-3 rounded-full" style={{ ...heroBarStyle(b), width: `${data ? rateB : 50}%`, opacity: data ? 1 : 0.25 }} />
                  </div>
                  <div className="rounded-lg bg-zinc-900 p-3 text-center">
                    <p className="flex items-baseline justify-center gap-2"><span className="text-2xl font-bold">{data ? data.games : 0}</span><span className="text-base text-zinc-200">Games</span></p>
                    <p className="text-sm text-zinc-300">{data ? `${a.name}: ${data.wins} wins · ${b.name}: ${data.games - data.wins} wins` : "No recorded matchup data."}</p>
                  </div>
                </div>
              );
            })() : a ? (
              <HeroMatchupList hero={a} heroes={heroes} index={index} />
            ) : (
              <p className="text-sm text-zinc-400">
                Choose a hero to see all its matchups, or two different heroes to see their head-to-head results.
              </p>
            )}
          </div>
        ) : (mode === "team" || mode === "team3") ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {[team.slice(0, size), team.slice(size)].map((side, col) => (
                <div key={col} className="space-y-3">
                  {side.map((slot, k) => {
                    const i = col * size + k;
                    const title = `Hero ${LETTERS[i]}`;
                    return (
                      <label key={title} className="block space-y-1 text-sm">
                        <span>{title}</span>
                        <ImagePicker label={title} options={heroOpts(sorted.filter((h) => !team.some((t, j) => j !== i && t === h.slug)), "Choose a hero")} value={slot} onChange={(v) => setSlot(i, v)} />
                      </label>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-amber-900/50 bg-zinc-950 p-3">
              {[Array.from({ length: size }, (_, i) => i), Array.from({ length: size }, (_, i) => size + i)].map((side, k) => (
                <div key={k} className={`flex justify-center gap-2 ${k === 1 ? "order-3" : ""}`}>
                  {side.map((i) => {
                    const h = heroOf(team[i]);
                    return (
                      <div key={i} className={`${size === 3 ? "w-20" : "w-24"} text-center`}>
                        {h ? <img src={h.image} alt={h.name} className="mx-auto h-28 rounded object-contain" />
                          : <div className="mx-auto flex h-28 w-20 items-center justify-center rounded border border-dashed border-zinc-700 text-xs text-zinc-500">{LETTERS[i]}</div>}
                        <p className="mt-1 text-xs font-semibold">{h ? h.name : `Hero ${LETTERS[i]}`}</p>
                      </div>
                    );
                  })}
                </div>
              ))}
              <span className="order-2 text-lg font-bold text-amber-300">VS</span>
            </div>
            {teamRows.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-700 text-left">
                      <th className="p-2">Matchup</th>
                      <th className="p-2 text-right">Left WR</th>
                      <th className="p-2 text-right">Right WR</th>
                      <th className="p-2 text-right">Games</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamRows.map((r) => (
                      <tr key={`${r.a}|${r.b}`} className="border-b border-zinc-800">
                        <td className="p-2"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><HeroName slug={r.a} name={heroOf(r.a).name} fallback={heroOf(r.a).image} /><span className="text-zinc-500">vs</span><HeroName slug={r.b} name={heroOf(r.b).name} fallback={heroOf(r.b).image} /></div></td>
                        <td className="p-2 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <span className="text-amber-300">{pct(r.rate)}</span>
                            <MatchupRating rate={r.rate} games={r.games} />
                          </div>
                        </td>
                        <td className="p-2 text-right text-amber-300">{pct(r.rate == null ? null : 100 - r.rate)}</td>
                        <td className="p-2 text-right">{r.games ?? "N/A"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {!teamFull && <p className="text-sm text-zinc-400">{`Choose ${size * 2} different heroes: ${LETTERS.slice(0, size).split("").join(", ")} on the left, ${LETTERS.slice(size, size * 2).split("").join(", ")} on the right.`} Matchups appear as soon as a pair is chosen.</p>}
          </div>
        ) : mode === "pool" ? (
          <section className="space-y-4" aria-label="Hero vs Available Pool">
            <h2 className="text-lg font-semibold">Hero vs Available Pool</h2>
            <label className="block space-y-1 text-sm">
              <span>Selected hero</span>
              <ImagePicker label="Selected hero" options={heroOpts(poolHeroes, "Choose a hero")} value={selectedHero ? poolHero : ""} onChange={setPoolHero} />
            </label>
            <p className="text-sm text-zinc-400">
              Opponents come from Available Heroes in your roster, excluding draft bans and the selected hero.
              Sorted by the selected hero's WR, highest first; missing results appear last as N/A.
            </p>
            {selectedHero ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-700 text-left">
                        <th scope="col" className="p-2">Opponent</th>
                        <th scope="col" className="p-2 text-right"><span className="inline-flex items-center gap-2"><HeroName slug={selectedHero.slug} name={selectedHero.name} fallback={selectedHero.image} />WR</span></th>
                        <th scope="col" className="p-2 text-right">Opponent WR</th>
                        <th scope="col" className="p-2 text-right">Games</th>
                      </tr>
                    </thead>
                    <tbody>
                      {poolRows.map((row) => (
                        <tr key={row.opponent.slug} className="border-b border-zinc-800">
                          <td className="p-2"><HeroName slug={row.opponent.slug} name={row.opponent.name} fallback={row.opponent.image} /></td>
                          <td className="p-2 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <span className="text-amber-300">{pct(row.rate)}</span>
                              <MatchupRating rate={row.rate} games={row.games} />
                            </div>
                          </td>
                          <td className="p-2 text-right text-amber-300">{pct(row.oppositeRate)}</td>
                          <td className="p-2 text-right">{row.games ?? "N/A"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!poolRows.length && <p className="text-sm text-zinc-400">No other available heroes. Select heroes in Roster or adjust draft bans.</p>}
              </>
            ) : <p className="text-sm text-zinc-400">Choose a hero to see results against the available pool.</p>}
          </section>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-zinc-400">
              <span className="mr-2 inline-flex rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-xs text-slate-200">Balanced range</span>
              Both heroes have a WR between 45% and 55%, inclusive. Sorted
              closest to 50–50 first, then by games played. Missing data is
              excluded. Results with fewer than 4 games remain Unknown; see the legend.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-sm">
                <span>Hero</span>
                <ImagePicker label="Hero" options={heroOpts(sorted, "All heroes")} value={filterHero} onChange={setFilterHero} />
              </label>
              <label className="space-y-1 text-sm">
                <span>Search matchup</span>
                <input
                  className={selectClass}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Hero name..."
                />
              </label>
              <label className="space-y-1 text-sm">
                <span>Minimum games</span>
                <input
                  className={selectClass}
                  type="number"
                  min="1"
                  step="1"
                  value={minimum}
                  onChange={(e) =>
                    setMinimum(
                      Math.max(1, Math.floor(Number(e.target.value) || 1)),
                    )
                  }
                />
              </label>
            </div>
            <p className="text-sm text-amber-300">
              {shown.length} close matchups
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-700 text-left">
                    <th className="p-2">Hero A</th>
                    <th className="p-2 text-right">WR A</th>
                    <th className="p-2">Hero B</th>
                    <th className="p-2 text-right">WR B</th>
                    <th className="p-2 text-right" aria-sort={gamesSort === "desc" ? "descending" : gamesSort === "asc" ? "ascending" : "none"}>
                      <button
                        type="button"
                        onClick={() => setGamesSort(nextSort)}
                        title={gamesSort === "desc" ? "Most games first. Click for fewest first" : gamesSort === "asc" ? "Fewest games first. Click to go back to the default order" : "Click to sort by games, most first"}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded px-1 font-semibold hover:text-amber-300 ${gamesSort ? "text-amber-300" : ""}`}
                      >
                        Games <SortIcon className="size-3.5" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="p-2">
                      <span className="sr-only">View pair</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr
                      key={`${r.a.slug}|${r.b.slug}`}
                      className="border-b border-zinc-800"
                    >
                      <td className="p-2"><HeroName slug={r.a.slug} name={r.a.name} fallback={r.a.image} /></td>
                      <td className="p-2 text-right text-amber-300">
                        {pct(r.rate)}
                      </td>
                      <td className="p-2"><HeroName slug={r.b.slug} name={r.b.name} fallback={r.b.image} /></td>
                      <td className="p-2 text-right text-amber-300">
                        {pct(r.oppositeRate)}
                      </td>
                      <td className="p-2 text-right">{r.games}</td>
                      <td className="p-2">
                        <button
                          className="text-amber-300 underline"
                          onClick={() => {
                            setFirst(r.a.slug);
                            setSecond(r.b.slug);
                            setMode("pair");
                          }}
                          aria-label={`View ${r.a.name} vs ${r.b.name}`}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!shown.length && (
              <p className="text-sm text-zinc-400">
                No close matchups match these filters.
              </p>
            )}
          </div>
        )}
        <MatchupLegend />
        <p className="text-xs text-zinc-500">
          {mode === "pool"
            ? "Uses the current roster pool without banned opponents."
            : "Uses all heroes in the currently loaded Matchups CSV, independently of your roster and draft bans."}
          {" "}Small game counts can give less reliable estimates.
        </p>
      </DialogContent>
    </Dialog>
  );
}
