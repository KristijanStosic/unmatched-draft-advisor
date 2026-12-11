import HeroName from "@/components/HeroName";
import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { withCustomMatchup } from "@/lib/draftScoring";
import { Card, Note, NumField } from "./fields";

const describe = (r) => (r ? `${r.wr.toFixed(1)}%${r.games != null ? ` over ${r.games} games` : ""}` : "no data");

/* Math mode: change a matchup's win rate or games. Custom matchups replace the loaded data while math mode is on. */
export default function MatchupsPanel({ heroes, custom, setCustom, loadedWr, nameOf }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [wr, setWr] = useState(50);
  const [games, setGames] = useState(20);
  const [message, setMessage] = useState({ kind: "", text: "" });
  const slugOf = (name) => heroes.find((h) => h.name.toLowerCase() === name.trim().toLowerCase())?.slug;
  const sa = slugOf(a);
  const sb = slugOf(b);
  const loaded = sa && sb && sa !== sb ? loadedWr(sa, sb) : null;

  const lookUp = () => {
    if (loaded) { setWr(Math.round(loaded.wr * 100) / 100); setGames(loaded.games); }
  };
  const save = () => {
    try {
      if (!sa || !sb) throw new Error("Type both heroes (pick them from the suggestions).");
      setCustom(withCustomMatchup(custom, { a: sa, b: sb, wr, games }));
      setMessage({ kind: "ok", text: `Saved ${nameOf(sa)} vs ${nameOf(sb)}. Generate or score again to use it.` });
    } catch (e) {
      setMessage({ kind: "error", text: e.message });
    }
  };

  return (
    <div className="space-y-4">
      <Note>Change a matchup&apos;s win rate or number of games, or add one that is not in the data. Custom matchups replace the loaded data in math mode only. Generate or score again to see the effect.</Note>
      <Card className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm"><span className="block text-zinc-300">Hero A</span>
            <Input list="matchup-heroes" value={a} onChange={(e) => setA(e.target.value)} placeholder="Type a hero…" className="w-52 border-zinc-700 bg-zinc-900" /></label>
          <span className="pb-2 font-bold text-zinc-400">vs</span>
          <label className="space-y-1 text-sm"><span className="block text-zinc-300">Hero B</span>
            <Input list="matchup-heroes" value={b} onChange={(e) => setB(e.target.value)} placeholder="Type a hero…" className="w-52 border-zinc-700 bg-zinc-900" /></label>
          <datalist id="matchup-heroes">{heroes.map((h) => <option key={h.slug} value={h.name} />)}</datalist>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <NumField label="Hero A win rate %" value={wr} onChange={setWr} min={0} max={100} />
          <NumField label="Games played" value={games} onChange={setGames} min={0} int />
          <Button type="button" variant="outline" className="cursor-pointer" disabled={!loaded} onClick={lookUp}>Look up</Button>
          <Button type="button" className="cursor-pointer" onClick={save}>Save matchup</Button>
        </div>
        {sa && sb && sa !== sb && <p className="text-sm text-zinc-400">Loaded data: {describe(loaded)}</p>}
        {message.text && <p role="alert" className={`text-sm ${message.kind === "error" ? "text-amber-400" : "text-emerald-400"}`}>{message.text}</p>}
      </Card>
      <div className="flex items-center gap-2">
        <h3 className="text-lg font-bold">Custom matchups ({custom.length})</h3>
        <Button type="button" size="sm" variant="ghost" className="ml-auto cursor-pointer" disabled={!custom.length} onClick={() => setCustom([])}>Remove all</Button>
      </div>
      {!custom.length && <p className="text-sm text-zinc-500">None yet — the loaded data is used as it is.</p>}
      <ul className="space-y-1">
        {custom.map((m) => (
          <li key={`${m.a}|${m.b}`} className="flex flex-wrap items-center gap-x-3 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-sm">
            <span className="flex flex-wrap items-center gap-x-2 font-semibold"><HeroName slug={m.a} name={nameOf(m.a)} /><span className="font-normal text-zinc-500">vs</span><HeroName slug={m.b} name={nameOf(m.b)} /></span>
            <span>{describe(m)}</span>
            <span className="text-zinc-500">(loaded: {describe(loadedWr(m.a, m.b))})</span>
            <Button type="button" size="icon" variant="ghost" className="ml-auto cursor-pointer" aria-label="Remove matchup" onClick={() => setCustom(custom.filter((x) => x !== m))}><X className="size-4" /></Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
