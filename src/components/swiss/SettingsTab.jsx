import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEFAULT_POINTS, TIEBREAKERS, maxRounds, pointsOf, suggestedRounds } from "@/lib/swiss/engine";
import { checkRounds, matchesCsv, standingsCsv } from "@/lib/swiss/store";
import TiebreakerEditor from "./TiebreakerEditor";
import { ConfirmButton, Field, Message, Panel, download, fileName } from "./ui";

export default function SettingsTab({ t, onChange, onDelete, heroName, mapName }) {
  const [name, setName] = useState(t.name);
  const [rounds, setRounds] = useState(t.roundsTotal ?? "");
  const [newPlayer, setNewPlayer] = useState("");
  const [message, setMessage] = useState({ kind: "error", text: "" });
  const started = t.rounds.length > 0;
  const say = (text, kind = "error") => setMessage({ kind, text });

  const saveGeneral = (event) => {
    event.preventDefault();
    if (!name.trim()) return say("Give the tournament a name.");
    const checked = checkRounds(rounds, t.players.length, t.allowRematch);
    if (checked.error) return say(checked.error);
    if (checked.rounds && checked.rounds < t.rounds.length) return say(`${t.rounds.length} rounds are already created.`);
    onChange((tour) => ({ ...tour, name: name.trim(), roundsTotal: checked.rounds }));
    say("Saved.", "ok");
  };
  const taken = (value, except) => t.players.some((p) => p.id !== except && p.name.toLowerCase() === value.trim().toLowerCase());
  const rename = (id, value) => {
    if (!value.trim() || taken(value, id)) return say("Every player needs a different name.");
    onChange((tour) => ({ ...tour, players: tour.players.map((p) => (p.id === id ? { ...p, name: value.trim() } : p)) }));
    say("");
  };
  const addPlayer = (event) => {
    event.preventDefault();
    if (!newPlayer.trim()) return;
    if (taken(newPlayer)) return say("That name is already in the tournament.");
    onChange((tour) => ({ ...tour, players: [...tour.players, { id: crypto.randomUUID(), name: newPlayer.trim() }] }));
    setNewPlayer("");
    say("");
  };
  const removePlayer = (id) => onChange((tour) => ({ ...tour, players: tour.players.filter((p) => p.id !== id) }));

  const set = (list) => onChange((tour) => ({ ...tour, tiebreakers: list }));

  return (
    <div className="space-y-5">
      <Message kind={message.kind}>{message.text}</Message>
      <Panel>
        <form onSubmit={saveGeneral} className="flex flex-wrap items-end gap-3">
          <Field label="Tournament name" className="min-w-52 flex-1"><Input value={name} onChange={(e) => setName(e.target.value)} className="border-zinc-700 bg-zinc-950" /></Field>
          <Field label="Number of rounds" hint={`Empty = automatic (${suggestedRounds(t.players.length)} for ${t.players.length} players). ${t.allowRematch ? "Rematches are allowed." : `At most ${maxRounds(t.players.length)}.`}`}>
            <Input type="number" min={1} value={rounds} placeholder="Automatic" onChange={(e) => setRounds(e.target.value)} className="w-36 border-zinc-700 bg-zinc-950" />
          </Field>
          <Button type="submit" className="cursor-pointer">Save</Button>
        </form>
      </Panel>

      <Panel className="space-y-3">
        <h3 className="font-semibold">Points</h3>
        <p className="text-sm text-zinc-400">Points are recalculated at once. A bye round counts as nothing while the rounds are played. The game in the bye playoff replaces it; only a bye that is not replaced by such a game (a single bye player, or the odd one out of the playoff) gets the bye points, once the table is final.</p>
        <div className="flex flex-wrap gap-3">
          {[["win", "Win"], ["loss", "Loss"], ["bye", "Bye"]].map(([key, label]) => (
            <PointsBox key={`${key}-${pointsOf(t)[key]}`} label={label} value={pointsOf(t)[key]} onSave={(v) => onChange((tour) => ({ ...tour, points: { ...pointsOf(tour), [key]: v } }))} />
          ))}
          <Button type="button" variant="ghost" className="cursor-pointer self-end" onClick={() => onChange((tour) => ({ ...tour, points: { ...DEFAULT_POINTS } }))}>Reset to 2 / 1 / 0.5</Button>
        </div>
        <label className="flex cursor-pointer items-start gap-2 text-sm text-zinc-300">
          <input type="checkbox" className="mt-0.5 size-4 cursor-pointer accent-amber-400" checked={Boolean(t.allowRematch)} onChange={(e) => onChange((tour) => ({ ...tour, allowRematch: e.target.checked }))} />
          <span>Allow rematches <span className="text-zinc-500">— for entering a tournament that was already played. Automatic pairing still avoids rematches when it can.</span></span>
        </label>
      </Panel>

      <Panel className="space-y-3">
        <h3 className="font-semibold">Tie-breakers</h3>
        <TiebreakerEditor catalog={TIEBREAKERS} value={t.tiebreakers} onChange={set} intro="Players with equal points are ordered by the checked tie-breakers, from the top one down. The standings update at once." />
      </Panel>

      <Panel className="space-y-3">
        <h3 className="font-semibold">Players ({t.players.length})</h3>
        {started && <p className="text-sm text-zinc-400">Players can be renamed. Adding or removing players is only possible before round 1.</p>}
        <ul className="grid gap-2 sm:grid-cols-2">
          {t.players.map((p) => (
            <li key={p.id} className="flex gap-2">
              <PlayerName key={p.name} value={p.name} onSave={(v) => rename(p.id, v)} />
              {!started && <Button type="button" size="icon" variant="ghost" className="cursor-pointer" aria-label={`Remove ${p.name}`} disabled={t.players.length <= 2} onClick={() => removePlayer(p.id)}><X className="size-4" /></Button>}
            </li>
          ))}
        </ul>
        {!started && (
          <form onSubmit={addPlayer} className="flex gap-2">
            <Input aria-label="New player" placeholder="New player name" value={newPlayer} onChange={(e) => setNewPlayer(e.target.value)} className="max-w-64 border-zinc-700 bg-zinc-950" />
            <Button type="submit" className="cursor-pointer" disabled={!newPlayer.trim()}>Add player</Button>
          </form>
        )}
      </Panel>

      <Panel className="flex flex-wrap items-center gap-2">
        <h3 className="mr-2 font-semibold">Export</h3>
        <Button type="button" size="sm" className="cursor-pointer" onClick={() => download(`${fileName(t.name)}-matches.csv`, matchesCsv(t, { heroName, mapName }))}>Games CSV</Button>
        <Button type="button" size="sm" className="cursor-pointer" onClick={() => download(`${fileName(t.name)}-standings.csv`, standingsCsv(t))}>Standings CSV</Button>
        <ConfirmButton label="Delete tournament" onConfirm={onDelete} className="ml-auto" />
      </Panel>
    </div>
  );
}

/* A name box that saves when you leave it or press Enter. */
function PlayerName({ value, onSave }) {
  const [text, setText] = useState(value);
  const commit = () => { if (text.trim() !== value) onSave(text); };
  return <Input aria-label={`Player ${value}`} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="border-zinc-700 bg-zinc-950" />;
}

/* A points box; saves a valid number when you leave it. */
function PointsBox({ label, value, onSave }) {
  const [text, setText] = useState(String(value));
  const commit = () => { const n = Number(text); if (text.trim() !== "" && Number.isFinite(n) && n >= 0) { if (n !== value) onSave(n); } else setText(String(value)); };
  return (
    <Field label={label}>
      <Input type="number" min={0} step={0.5} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="w-24 border-zinc-700 bg-zinc-950" />
    </Field>
  );
}
