import HeroName from "@/components/HeroName";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { GENERATORS, createContext, tallyRosters } from "@/lib/draftGenerators";
import { Card, Note, NumField } from "./fields";

const COLORS = ["#4FABF8", "#57DB1C", "#F8B84F", "#F85A5A", "#B07CF8", "#a1a1aa"];
const SORTS = { rate: "Pick rate", name: "Name", strength: "Hero strength", games: "Games played", disagree: "Generators disagree" };
const SLICE_MS = 40; // work per step so the page stays responsive
const pct = (x) => `${(x * 100).toFixed(1)}%`;

const Choice = ({ label, options, current, onPick }) => (
  <div className="flex flex-wrap items-center gap-1">
    <span className="mr-1 text-sm text-zinc-400">{label}</span>
    {options.map(([value, text]) => <Button key={String(value)} type="button" size="sm" variant={current === value ? "default" : "outline"} aria-pressed={current === value} className="cursor-pointer" onClick={() => onPick(value)}>{text}</Button>)}
  </div>
);


/* Math mode: run generators many times and chart how often each hero is picked. */
export default function DistributionPanel({ pool, mandatory = [], defaultCount, scorer, nameOf }) {
  const [picked, setPicked] = useState(() => new Set(GENERATORS.map((g) => g.name)));
  const [count, setCount] = useState(defaultCount);
  const [runs, setRuns] = useState(1000);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [view, setView] = useState({ sort: "rate", sortGen: null, desc: true, mode: "rate", limit: 0 });
  const stopRef = useRef(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const names = GENERATORS.map((g) => g.name).filter((n) => picked.has(n));

  const run = () => {
    setError("");
    if (!names.length) return setError("Select at least one generator.");
    if (mandatory.length > count) return setError(`Too many mandatory heroes: ${mandatory.length} for ${count} places.`);
    if (pool.length < count) return setError(`Not enough heroes in the include and mandatory lists (need ${count}, have ${pool.length}).`);
    const ctx = createContext(scorer, pool, count, Math.random, mandatory);
    const counts = Object.fromEntries(names.map((n) => [n, Object.fromEntries(pool.map((h) => [h, 0]))]));
    const done = Object.fromEntries(names.map((n) => [n, 0]));
    const started = performance.now();
    let at = 0;
    stopRef.current = false;
    setRunning(true);
    setResult(null);
    const finish = (stopped) => {
      setRunning(false);
      const ran = names.filter((n) => done[n] > 0);
      setStatus(`${stopped ? "Stopped" : "Done"} after ${((performance.now() - started) / 1000).toFixed(1)} s — ${names.map((n) => `${n}: ${done[n].toLocaleString()} rosters`).join(", ")}`);
      if (!ran.length) return;
      const rate = Object.fromEntries(ran.map((n) => [n, Object.fromEntries(pool.map((h) => [h, counts[n][h] / done[n]]))]));
      const strength = {};
      const games = {};
      for (const h of pool) {
        let pts = 0, total = 0, n = 0;
        for (const o of pool) {
          const found = o !== h && scorer.getWr(h, o);
          if (!found) continue;
          pts += scorer.matchupPoints(found.wr, found.games, "linear");
          total += found.games || 0;
          n += 1;
        }
        strength[h] = n ? pts / n : 0;
        games[h] = total;
      }
      setResult({ generators: ran, runs: { ...done }, rate, strength, games, uniform: count / pool.length });
      setView((v) => ({ ...v, sortGen: ran.includes(v.sortGen) ? v.sortGen : ran[0] }));
    };
    const step = () => {
      if (stopRef.current) return finish(true);
      const deadline = performance.now() + SLICE_MS;
      while (at < names.length && performance.now() < deadline) {
        const name = names[at];
        const batch = Math.min(25, runs - done[name]);
        tallyRosters(GENERATORS.find((g) => g.name === name), ctx, batch, counts[name]);
        done[name] += batch;
        if (done[name] >= runs) at += 1;
      }
      if (at < names.length) {
        setStatus(`Running ${names[at]}: ${done[names[at]].toLocaleString()} / ${runs.toLocaleString()} rosters…`);
        timer.current = setTimeout(step, 0);
      } else finish(false);
    };
    timer.current = setTimeout(step, 0);
  };
  const stop = () => { stopRef.current = true; };

  const rows = useMemo(() => {
    if (!result) return [];
    const { generators } = result;
    const key = {
      rate: (h) => result.rate[view.sortGen]?.[h] ?? 0,
      name: (h) => nameOf(h).toLowerCase(),
      strength: (h) => result.strength[h],
      games: (h) => result.games[h],
      disagree: (h) => { const r = generators.map((g) => result.rate[g][h]); return Math.max(...r) - Math.min(...r); },
    }[view.sort];
    const sorted = pool.slice().sort((a, b) => {
      const x = key(a), y = key(b);
      const c = typeof x === "string" ? x.localeCompare(y) : x - y;
      return (view.desc ? -c : c) || nameOf(a).localeCompare(nameOf(b));
    });
    return view.limit ? sorted.slice(0, view.limit) : sorted;
  }, [result, view, pool, nameOf]);

  const stats = result?.generators.map((g) => {
    const rates = pool.map((h) => result.rate[g][h]);
    const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
    return { g, never: rates.filter((x) => x === 0).length, min: Math.min(...rates), max: Math.max(...rates), std: Math.sqrt(rates.reduce((a, x) => a + (x - mean) ** 2, 0) / rates.length) };
  });
  const diff = view.mode === "diff";
  const top = result ? Math.max(...rows.flatMap((h) => result.generators.map((g) => Math.abs(diff ? result.rate[g][h] - result.uniform : result.rate[g][h]))), 1e-9) : 1;
  return (
    <div className="space-y-4">
      <Note>Runs the selected generators many times and shows how often each hero ends up in the roster. Uses the Include list of the Generator page and the settings from the Scoring tab.</Note>
      <Card className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Generators">
          {GENERATORS.map((g, i) => (
            <Button key={g.name} type="button" size="sm" variant={picked.has(g.name) ? "default" : "outline"} aria-pressed={picked.has(g.name)} className="cursor-pointer"
              onClick={() => setPicked((old) => { const next = new Set(old); next.has(g.name) ? next.delete(g.name) : next.add(g.name); return next; })}>
              <span className="mr-1 inline-block size-2.5 rounded-sm" style={{ background: COLORS[i] }} />{g.name}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <NumField label="Heroes per roster" value={count} onChange={setCount} min={2} max={200} int />
          <NumField label="Rosters per generator" value={runs} onChange={setRuns} min={10} max={100000} int />
          <Button type="button" className="cursor-pointer" onClick={run} disabled={running}>Run</Button>
          <Button type="button" variant="outline" className="cursor-pointer" onClick={stop} disabled={!running}>Stop</Button>
        </div>
        {status && <p className="text-sm text-zinc-400">{status}</p>}
        {error && <p role="alert" className="text-sm text-amber-400">{error}</p>}
      </Card>

      {result && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-lg text-left text-sm">
              <thead className="text-zinc-400"><tr>{["Generator", "Rosters", "Never picked", "Least picked", "Most picked", "Std dev of pick rate"].map((h) => <th key={h} className="pr-4 pb-2 font-normal">{h}</th>)}</tr></thead>
              <tbody>{stats.map((s) => (
                <tr key={s.g}><td className="pr-4"><span className="mr-2 inline-block size-2.5 rounded-sm" style={{ background: COLORS[GENERATORS.findIndex((g) => g.name === s.g)] }} />{s.g}</td>
                  <td className="pr-4">{result.runs[s.g].toLocaleString()}</td><td className="pr-4">{s.never}</td><td className="pr-4">{pct(s.min)}</td><td className="pr-4">{pct(s.max)}</td><td>{pct(s.std)}</td></tr>
              ))}</tbody>
            </table>
            <p className="mt-3 text-sm text-zinc-400">Uniform pick rate would be {pct(result.uniform)} per hero.</p>
          </Card>
          <div className="space-y-2">
            <Choice label="Sort by" options={Object.entries(SORTS)} current={view.sort} onPick={(sort) => setView({ ...view, sort })} />
            {view.sort === "rate" && result.generators.length > 1 && <Choice label="Pick rate of" options={result.generators.map((g) => [g, g])} current={view.sortGen} onPick={(sortGen) => setView({ ...view, sortGen })} />}
            <Choice label="Order" options={[[true, "↓ High first"], [false, "↑ Low first"]]} current={view.desc} onPick={(desc) => setView({ ...view, desc })} />
            <Choice label="Show" options={[["rate", "Pick rate"], ["diff", "Vs uniform"]]} current={view.mode} onPick={(mode) => setView({ ...view, mode })} />
            <Choice label="Rows" options={[[0, "All"], [10, "10"], [20, "20"]]} current={view.limit} onPick={(limit) => setView({ ...view, limit })} />
          </div>
          <ul className="space-y-2">
            {rows.map((h) => (
              <li key={h} className="grid grid-cols-[8rem_1fr] items-center gap-3 text-sm sm:grid-cols-[12rem_1fr]">
                <HeroName slug={h} name={nameOf(h)} size={20} />
                <div className="space-y-0.5">
                  {result.generators.map((g) => {
                    const v = diff ? result.rate[g][h] - result.uniform : result.rate[g][h];
                    return (
                      <div key={g} className="flex items-center gap-2" title={`${g}: ${diff && v > 0 ? "+" : ""}${pct(v)}`}>
                        <div className="h-2 rounded-sm" style={{ width: `${Math.max(0.5, (Math.abs(v) / top) * 80)}%`, background: COLORS[GENERATORS.findIndex((x) => x.name === g)], opacity: v < 0 ? 0.55 : 1 }} />
                        <span className="text-xs text-zinc-400 tabular-nums">{diff && v > 0 ? "+" : ""}{pct(v)}</span>
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
