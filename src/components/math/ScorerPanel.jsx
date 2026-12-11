import HeroName from "@/components/HeroName";
import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { splitTiers } from "@/lib/draftGenerators";
import Ranking from "./Ranking";
import { Card, Note } from "./fields";

const SCORINGS = { tiers: "Sale's scoring", linear: "Komarica's scoring" };

/* Math mode: build a roster by hand, score it and split it into tiers. */
export default function ScorerPanel({ heroes, scorer, nameOf }) {
  const [roster, setRoster] = useState([]);
  const [typed, setTyped] = useState("");
  const [scoring, setScoring] = useState("tiers");
  const [tiers, setTiers] = useState(2);
  const [shown, setShown] = useState(null); // the scoring used for the last "Score Roster"
  const [message, setMessage] = useState("");

  const byName = useMemo(() => new Map(heroes.map((h) => [h.name.toLowerCase(), h.slug])), [heroes]);
  const change = (next) => { setRoster(next); setShown(null); };
  const add = () => {
    const slug = byName.get(typed.trim().toLowerCase());
    if (!slug) return setMessage(typed.trim() ? `"${typed.trim()}" not found.` : "");
    if (roster.includes(slug)) return setMessage(`${nameOf(slug)} is already in the roster.`);
    setMessage("");
    setTyped("");
    change([...roster, slug]);
  };
  const score = (sc = scoring) => setShown(sc);
  // Scored again whenever the maths (scorer) changes.
  const scored = useMemo(() => (shown ? scorer.scoreRoster(roster, shown) : null), [shown, scorer, roster]);
  const split = useMemo(() => (scored ? splitTiers(scored, tiers, true, nameOf) : []), [scored, tiers, nameOf]);

  return (
    <div className="space-y-4">
      <Note>Build a roster by hand, score it and split it into tiers.</Note>
      <Card className="space-y-3">
        <div className="flex gap-2">
          <Input list="scorer-heroes" value={typed} placeholder="Type a hero name…" onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} className="border-zinc-700 bg-zinc-900" />
          <datalist id="scorer-heroes">{heroes.map((h) => <option key={h.slug} value={h.name} />)}</datalist>
          <Button type="button" className="cursor-pointer" onClick={add}>Add</Button>
        </div>
        {message && <p role="alert" className="text-sm text-amber-400">{message}</p>}
        <ul className="flex flex-wrap gap-2">
          {roster.map((slug) => (
            <li key={slug} className="flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-900 py-0.5 pr-1 pl-3 text-sm">
              <HeroName slug={slug} name={nameOf(slug)} size={20} />
              <button type="button" aria-label={`Remove ${nameOf(slug)}`} className="cursor-pointer rounded-full p-1 hover:bg-zinc-700" onClick={() => change(roster.filter((s) => s !== slug))}><X className="size-3" /></button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-zinc-400">Split using</span>
          {Object.entries(SCORINGS).map(([key, label]) => (
            <Button key={key} type="button" size="sm" variant={scoring === key ? "default" : "outline"} aria-pressed={scoring === key} className="cursor-pointer"
              onClick={() => { setScoring(key); if (shown) score(key); }}>{label}</Button>
          ))}
          <label className="ml-2 flex items-center gap-2 text-sm text-zinc-300">Tiers
            <Input type="number" min={1} max={6} value={tiers} onChange={(e) => setTiers(Math.min(6, Math.max(1, Math.floor(Number(e.target.value)) || 1)))} className="w-20 border-zinc-700 bg-zinc-900" />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" className="cursor-pointer" disabled={roster.length < 2} onClick={() => score()}>Score Roster</Button>
          <Button type="button" variant="outline" className="cursor-pointer" onClick={() => change(heroes.map((h) => h.slug))}>Score All</Button>
          <Button type="button" variant="ghost" className="cursor-pointer" onClick={() => { change([]); setMessage(""); }}>Clear All</Button>
          <span className="text-sm text-zinc-400">{roster.length} {roster.length === 1 ? "hero" : "heroes"}</span>
        </div>
      </Card>
      {scored && (
        <>
          <div className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
            {split.map((tier) => (
              <Card key={tier.label}>
                <h3 className="mb-2 font-bold text-amber-300">{tier.label} <span className="text-sm font-normal text-zinc-400">{tier.heroes.length} heroes</span></h3>
                <ul className="space-y-0.5 text-sm">{tier.heroes.map(({ hero, points }) => <li key={hero} className="flex justify-between gap-2"><HeroName slug={hero} name={nameOf(hero)} size={20} /><span className="tabular-nums text-zinc-400">{points.toFixed(2)}</span></li>)}</ul>
              </Card>
            ))}
          </div>
          <Ranking scored={scored} scoring={shown} criteria={scorer.settings.criteria} nameOf={nameOf} />
        </>
      )}
    </div>
  );
}
