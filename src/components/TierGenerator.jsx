import { memo, useCallback, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Shuffle } from "lucide-react";
import HeroCard from "@/components/HeroCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GENERATORS, generateRoster, splitTiers } from "@/lib/draftGenerators";
import { DEFAULT_SETTINGS, createScorer, customMap, defaultSettings } from "@/lib/draftScoring";
import DistributionPanel from "@/components/math/DistributionPanel";
import MatchupsPanel from "@/components/math/MatchupsPanel";
import Ranking from "@/components/math/Ranking";
import ScoringPanel from "@/components/math/ScoringPanel";
import ScorerPanel from "@/components/math/ScorerPanel";

const MATH_PASSWORD = "Unmatched <3";
const MATH_TABS = [["generator", "Generator"], ["scorer", "Draft Scorer"], ["scoring", "Scoring"], ["matchups", "Matchups"], ["distribution", "Distribution"]];
const GRID = "grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] auto-rows-max content-start gap-2";

/* A whole-number field you can empty and retype (a type="number" field with min cannot be cleared comfortably).
   While it is empty the last valid value stays in use; leaving the field puts that value back. */
function NumberField({ label, value, onChange, min = 1, max }) {
  const [text, setText] = useState(String(value));
  const edit = (raw) => {
    const digits = raw.replace(/\D+/g, "").slice(0, String(max).length);
    setText(digits);
    if (digits !== "" && Number(digits) >= min) onChange(Math.min(max, Number(digits)));
  };
  return (
    <label className="space-y-1 text-sm">
      <span className="block text-zinc-300">{label}</span>
      <Input type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={text} onChange={(e) => edit(e.target.value)}
        onFocus={(e) => e.target.select()} onBlur={() => setText(String(value))} className="w-28 border-zinc-700 bg-zinc-900" />
    </label>
  );
}

/* A box of hero cards; clicking a card selects it, the arrows between the boxes move the selected ones. */
const HeroBox = memo(function HeroBox({ title, letter, tone, heroes, selected, onToggle, onSelectAll, onClear }) {
  return (
    <section aria-label={`${title} heroes`} className="flex min-w-0 flex-1 flex-col rounded-xl border border-zinc-800 bg-zinc-950/60">
      <header className="flex flex-wrap items-center gap-2 border-b border-zinc-800 p-3">
        <span className={`grid size-7 place-items-center rounded-md text-sm font-black ${tone}`} aria-hidden="true">{letter}</span>
        <h2 className="font-bold">{title}</h2>
        <span className="text-sm text-zinc-400">{heroes.length} heroes</span>
        <div className="ml-auto flex gap-1">
          <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={onSelectAll} disabled={!heroes.length}>Select all</Button>
          <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={onClear} disabled={!heroes.some((h) => selected.has(h.slug))}>Clear</Button>
        </div>
      </header>
      <div className={`${GRID} max-h-112 min-h-40 overflow-y-auto p-3`}>
        {heroes.map((hero) => (
          <HeroCard key={hero.slug} hero={hero} isSelected={selected.has(hero.slug)} onToggle={onToggle} />
        ))}
        {!heroes.length && <p className="col-span-full p-4 text-center text-sm text-zinc-500">No heroes here.</p>}
      </div>
    </section>
  );
});

export default function TierGenerator({ heroes, index, isLoading }) {
  const [excluded, setExcluded] = useState(() => new Set());
  const [selected, setSelected] = useState(() => new Set());
  const [players, setPlayers] = useState(10);
  const [perPlayer, setPerPlayer] = useState(2); // heroes each player gets
  const [tierCount, setTierCount] = useState(2);
  const [generator, setGenerator] = useState(GENERATORS[0].name);
  const [math, setMath] = useState(false); // math mode: scores, ranking and the math tabs
  const [mathTab, setMathTab] = useState("generator");
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState("");
  const [wrongPassword, setWrongPassword] = useState(false);
  const [settings, setSettings] = useState(defaultSettings);
  const [custom, setCustom] = useState([]);
  const [byScore, setByScore] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  // Outside math mode everybody gets the default maths and the loaded data as it is.
  const scorer = useMemo(() => (math ? createScorer(index, settings, customMap(custom)) : createScorer(index, DEFAULT_SETTINGS)), [index, math, settings, custom]);
  const loadedWr = useMemo(() => createScorer(index).getWr, [index]);
  const bySlug = useMemo(() => new Map(heroes.map((h) => [h.slug, h])), [heroes]);
  const current = GENERATORS.find((g) => g.name === generator);

  const include = useMemo(() => heroes.filter((h) => !excluded.has(h.slug)), [heroes, excluded]);
  const exclude = useMemo(() => heroes.filter((h) => excluded.has(h.slug)), [heroes, excluded]);

  const toggle = (slug) => setSelected((old) => { const next = new Set(old); next.has(slug) ? next.delete(slug) : next.add(slug); return next; });
  // The arrows move the selected heroes of the box they leave: right = to Exclude, left = back to Include.
  const move = (toExclude) => {
    const source = toExclude ? include : exclude;
    const moving = source.filter((h) => selected.has(h.slug)).map((h) => h.slug);
    if (!moving.length) return;
    setExcluded((old) => { const next = new Set(old); moving.forEach((slug) => (toExclude ? next.add(slug) : next.delete(slug))); return next; });
    setSelected((old) => { const next = new Set(old); moving.forEach((slug) => next.delete(slug)); return next; });
  };
  const selectAll = (list) => setSelected((old) => new Set([...old, ...list.map((h) => h.slug)]));
  const clear = (list) => setSelected((old) => { const next = new Set(old); list.forEach((h) => next.delete(h.slug)); return next; });
  const selectedIn = (list) => list.filter((h) => selected.has(h.slug)).length;

  const wanted = players * perPlayer;
  const generate = () => {
    try {
      const drawn = generateRoster({ generator, count: wanted, pool: include.map((h) => h.slug), scorer });
      setResult({ ...drawn, generator });
      setError("");
    } catch (e) {
      setResult(null);
      setError(e.message);
    }
  };
  const nameOf = useCallback((slug) => bySlug.get(slug)?.name ?? slug, [bySlug]);
  const tiers = useMemo(
    () => (result ? splitTiers(result.scored, tierCount, byScore, nameOf) : []),
    [result, tierCount, byScore, nameOf],
  );
  const unlock = (e) => {
    e.preventDefault();
    if (password.trim() !== MATH_PASSWORD) return setWrongPassword(true);
    setMath(true);
    setAsking(false);
    setPassword("");
    setWrongPassword(false);
  };
  const leaveMath = () => { setMath(false); setMathTab("generator"); };
  const copyNames = async (tier) => {
    try {
      await navigator.clipboard.writeText(tier.heroes.map((h) => nameOf(h.hero)).join("\n"));
      setCopied(tier.label);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      setCopied("");
    }
  };

  if (isLoading && !heroes.length) return <div className="p-10 text-center text-zinc-400">Loading CSV data...</div>;
  const gate = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {math ? (
        <>
          <div className="mr-auto flex flex-wrap gap-1" role="tablist" aria-label="Math mode">
            {MATH_TABS.map(([key, label]) => (
              <Button key={key} type="button" size="sm" role="tab" aria-selected={mathTab === key} variant={mathTab === key ? "default" : "outline"} className="cursor-pointer" onClick={() => setMathTab(key)}>{label}</Button>
            ))}
          </div>
          <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={leaveMath}>Leave math mode</Button>
        </>
      ) : asking ? (
        <form onSubmit={unlock} className="flex flex-wrap items-center gap-2">
          <Input type="password" autoFocus autoComplete="off" value={password} placeholder="Password" aria-label="Math mode password" aria-invalid={wrongPassword}
            onChange={(e) => { setPassword(e.target.value); setWrongPassword(false); }} className="w-44 border-zinc-700 bg-zinc-900" />
          <Button type="submit" size="sm" className="cursor-pointer">Unlock</Button>
          <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={() => { setAsking(false); setPassword(""); setWrongPassword(false); }}>Cancel</Button>
          {wrongPassword && <span role="alert" className="text-sm text-amber-400">Wrong password.</span>}
        </form>
      ) : (
        <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={() => setAsking(true)}>See math</Button>
      )}
    </div>
  );

  if (math && mathTab !== "generator") {
    return (
      <div className="space-y-6">
        {gate}
        {mathTab === "scorer" && <ScorerPanel heroes={heroes} scorer={scorer} nameOf={nameOf} />}
        {mathTab === "scoring" && <ScoringPanel settings={settings} setSettings={setSettings} />}
        {mathTab === "matchups" && <MatchupsPanel heroes={heroes} custom={custom} setCustom={setCustom} loadedWr={loadedWr} nameOf={nameOf} />}
        {mathTab === "distribution" && <DistributionPanel pool={include.map((h) => h.slug)} defaultCount={wanted} scorer={scorer} nameOf={nameOf} />}
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {gate}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
        <HeroBox title="Include" letter="I" tone="bg-emerald-500 text-zinc-950" heroes={include} selected={selected} onToggle={toggle} onSelectAll={() => selectAll(include)} onClear={() => clear(include)} />
        <div className="flex shrink-0 items-center justify-center gap-3 lg:flex-col">
          <Button type="button" variant="outline" size="icon" className="cursor-pointer" aria-label="Move selected heroes to Exclude" title="Move selected to Exclude" onClick={() => move(true)} disabled={!selectedIn(include)}>
            <ArrowRight className="size-5 max-lg:rotate-90" aria-hidden="true" />
          </Button>
          <Button type="button" variant="outline" size="icon" className="cursor-pointer" aria-label="Move selected heroes to Include" title="Move selected to Include" onClick={() => move(false)} disabled={!selectedIn(exclude)}>
            <ArrowLeft className="size-5 max-lg:rotate-90" aria-hidden="true" />
          </Button>
        </div>
        <HeroBox title="Exclude" letter="E" tone="bg-rose-500 text-zinc-950" heroes={exclude} selected={selected} onToggle={toggle} onSelectAll={() => selectAll(exclude)} onClear={() => clear(exclude)} />
      </div>

      <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Generator">
          {GENERATORS.map((g) => (
            <Button key={g.name} type="button" size="sm" variant={g.name === generator ? "default" : "outline"} aria-pressed={g.name === generator} className="cursor-pointer" onClick={() => setGenerator(g.name)}>
              {g.name}
            </Button>
          ))}
        </div>
        <p className="text-sm text-zinc-400">{current.description}</p>
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
        <NumberField label="Players" value={players} min={1} max={999} onChange={setPlayers} />
        <NumberField label="Heroes per player" value={perPlayer} min={1} max={99} onChange={setPerPlayer} />
        <NumberField label="Tiers" value={tierCount} min={1} max={99} onChange={setTierCount} />
        <p className="min-w-0 flex-1 text-sm text-zinc-400">
          {wanted} heroes ({players} players × {perPlayer}) from {include.length} included
          {include.length < wanted && <span className="font-semibold text-amber-400"> — only {include.length} available, so fewer will be drawn</span>}.
        </p>
        <Button type="button" className="cursor-pointer" onClick={generate} disabled={!include.length}>
          <Shuffle className="size-4" aria-hidden="true" /> Generate
        </Button>
      </div>

      {error && <p role="alert" className="text-sm font-semibold text-amber-400">{error}</p>}

      {result && (
        <section aria-label="Generated tiers" className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h2 className="text-lg font-bold">{result.scored.length} heroes in {tiers.length} {tiers.length === 1 ? "tier" : "tiers"} <span className="text-sm font-normal text-zinc-400">· {result.generator}</span></h2>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={byScore} onChange={(e) => setByScore(e.target.checked)} /> Order by strength</label>
          </div>
          {math && <p className="text-sm text-zinc-400">Spread (best minus worst hero): {result.spread.toFixed(2)}</p>}
          <div className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]">
            {tiers.map((tier) => (
              <div key={tier.label} className="rounded-xl border border-amber-900/50 bg-zinc-900/70 p-3">
                <h3 className="mb-3 flex items-baseline gap-2 font-bold text-amber-300">
                  {tier.label}<span className="text-sm font-normal text-zinc-400">{tier.heroes.length} heroes</span>
                  <Button type="button" size="sm" variant="ghost" className="ml-auto cursor-pointer" onClick={() => copyNames(tier)}>{copied === tier.label ? "Copied" : "Copy names"}</Button>
                </h3>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
                  {tier.heroes.map(({ hero: slug, points }) => {
                    const hero = bySlug.get(slug);
                    return (
                      <li key={slug} className="min-w-0 text-center">
                        <img src={hero?.image} alt={nameOf(slug)} className="aspect-3/4 w-full rounded-md border border-zinc-800 object-cover" />
                        <p className="mt-1 truncate text-xs font-semibold" title={nameOf(slug)}>{nameOf(slug)}</p>
                        {math && <p className="text-xs text-zinc-400">{points.toFixed(2)}</p>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          {math && <Ranking scored={result.scored} scoring={result.scoring} criteria={settings.criteria} nameOf={nameOf} />}
        </section>
      )}
    </div>
  );
}
