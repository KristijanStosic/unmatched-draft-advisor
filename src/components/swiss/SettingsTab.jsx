import { useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { DEFAULT_POINTS, TIEBREAKERS, maxRounds, playoffRound, pointsOf, regularRounds, suggestedRounds } from "@/lib/swiss/engine";
import { checkRounds, exportTournamentJson, matchesCsv, standingsCsv } from "@/lib/swiss/store";
import TiebreakerEditor from "./TiebreakerEditor";
import { Btn, ConfirmButton, Field, FileButton, Message, Panel } from "./ui";

import { download, fileName } from "@/components/swiss/uiHelpers";
export default function SettingsTab({ group, onImportTournament, t, onChange, onDelete, heroName, mapName }) {
  const [name, setName] = useState(t.name);
  const [rounds, setRounds] = useState(t.roundsTotal ?? "");
  const playedDay = new Date(t.createdAt).toLocaleDateString("sv-SE"); // the day shown as the tournament date (YYYY-MM-DD)
  const [date, setDate] = useState(playedDay);
  const locked = Boolean(t.finished); // a finished tournament is only changed after "Reopen tournament"
  const [newPlayer, setNewPlayer] = useState("");
  const [message, setMessage] = useState({ kind: "error", text: "" });
  const started = t.rounds.length > 0;
  const say = (text, kind = "error") => setMessage({ kind, text });

  const saveGeneral = (event) => {
    event.preventDefault();
    if (!name.trim()) return say("Give the tournament a name.");
    const checked = checkRounds(rounds, t.players.length, t.allowRematch);
    if (checked.error) return say(checked.error);
    const played = regularRounds(t).length; // the bye playoff is not one of the numbered rounds
    if (checked.rounds && checked.rounds < played) return say(`${played} rounds are already created.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return say("Pick the date the tournament was played.");
    // the date is stored at noon UTC so every time zone shows the same day; an unchanged date keeps the original time
    onChange((tour) => ({ ...tour, name: name.trim(), roundsTotal: checked.rounds, ...(date !== playedDay ? { createdAt: `${date}T12:00:00.000Z` } : {}) }));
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
          <Field label="Date played"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44 border-zinc-700 bg-zinc-950" /></Field>
          <Field label="Number of rounds" hint={`Empty = automatic (${suggestedRounds(t.players.length)} for ${t.players.length} players). ${t.allowRematch ? "Rematches are allowed." : `At most ${maxRounds(t.players.length)}.`}`}>
            <Input type="number" min={1} disabled={locked} value={rounds} placeholder="Automatic" onChange={(e) => setRounds(e.target.value)} className="w-36 border-zinc-700 bg-zinc-950" />
          </Field>
          <Btn type="submit">Save</Btn>
        </form>
      </Panel>

      {locked && <p className="text-sm text-amber-300/90">This tournament is finished, so points, tie-breakers and players are locked. Use Reopen tournament to change them. The name and the date can still be changed.</p>}
      <fieldset disabled={locked} className="m-0 min-w-0 space-y-5 border-0 p-0">
      <Panel className="space-y-3">
        <h3 className="font-semibold">Points</h3>
        <p className="text-sm text-zinc-400">Points are recalculated at once. A bye round counts as nothing while the rounds are played. With the bye playoff on, the game in it replaces the bye; only a bye that is not replaced by such a game (a single bye player, or the odd one out of the playoff) gets the bye points, once the table is final. With the playoff off, every bye gets the bye points as soon as the last round is played.</p>
        <div className="flex flex-wrap gap-3">
          {[["win", "Win"], ["loss", "Loss"], ["bye", "Bye"]].map(([key, label]) => (
            <PointsBox key={`${key}-${pointsOf(t)[key]}`} label={label} value={pointsOf(t)[key]} onSave={(v) => onChange((tour) => ({ ...tour, points: { ...pointsOf(tour), [key]: v } }))} />
          ))}
          <Btn type="button" variant="ghost" className="self-end" onClick={() => onChange((tour) => ({ ...tour, points: { ...DEFAULT_POINTS } }))}>Reset to 2 / 1 / 0</Btn>
        </div>
        <label className="flex items-start gap-2 text-sm text-zinc-300">
          <input type="checkbox" className="mt-0.5 size-4 accent-amber-400" checked={Boolean(t.allowRematch)} onChange={(e) => onChange((tour) => ({ ...tour, allowRematch: e.target.checked }))} />
          <span>Allow rematches <span className="text-zinc-500">— for entering a tournament that was already played. Automatic pairing still avoids rematches when it can.</span></span>
        </label>
        <label className="flex items-start gap-2 text-sm text-zinc-300">
          <input type="checkbox" className="mt-0.5 size-4 accent-amber-400" checked={t.usePlayoff !== false} disabled={Boolean(playoffRound(t))} onChange={(e) => onChange((tour) => ({ ...tour, usePlayoff: e.target.checked }))} />
          <span>Bye playoff at the end <span className="text-zinc-500">— {playoffRound(t) ? "the playoff round already exists; delete it to switch this off." : "the players who had a bye play each other after the last round. Off: the final table is recalculated right after the last round, and a bye is worth the bye points."}</span></span>
        </label>
      </Panel>

      <Panel className="space-y-3">
        <h3 className="font-semibold">Tie-breakers</h3>
        <TiebreakerEditor catalog={TIEBREAKERS} value={t.tiebreakers} onChange={set} pointsOn={t.usePoints !== false} onPointsChange={(on) => onChange((tour) => ({ ...tour, usePoints: on }))} intro="Players with equal points are ordered by the checked tie-breakers, from the top one down. The standings update at once." />
      </Panel>

      <Panel className="space-y-3">
        <h3 className="font-semibold">Players ({t.players.length})</h3>
        {started && <p className="text-sm text-zinc-400">Players can be renamed. Adding or removing players is only possible before round 1.</p>}
        <ul className="grid gap-2 sm:grid-cols-2">
          {t.players.map((p) => (
            <li key={p.id} className="flex gap-2">
              <PlayerName key={p.name} value={p.name} onSave={(v) => rename(p.id, v)} />
              {!started && <Btn type="button" size="icon" variant="ghost" aria-label={`Remove ${p.name}`} disabled={t.players.length <= 2} onClick={() => removePlayer(p.id)}><X className="size-4" /></Btn>}
            </li>
          ))}
        </ul>
        {!started && (
          <form onSubmit={addPlayer} className="flex gap-2">
            <Input aria-label="New player" placeholder="New player name" value={newPlayer} onChange={(e) => setNewPlayer(e.target.value)} className="max-w-64 border-zinc-700 bg-zinc-950" />
            <Btn type="submit" disabled={!newPlayer.trim()}>Add player</Btn>
          </form>
        )}
      </Panel>
      </fieldset>

      <Panel className="flex flex-wrap items-center gap-2">
        <h3 className="mr-2 font-semibold">Export</h3>
        <Btn type="button" onClick={() => download(`${fileName(t.name)}-matches.csv`, matchesCsv(t, { heroName, mapName }))}>Games CSV</Btn>
        <Btn type="button" onClick={() => download(`${fileName(t.name)}-standings.csv`, standingsCsv(t))}>Standings CSV</Btn>
        {group?.id && <Btn type="button" title="All data of this tournament; it can be imported again" onClick={() => download(`${fileName(t.name)}-tournament.json`, exportTournamentJson(group, t), "application/json")}>Export tournament (JSON)</Btn>}
        {group?.id && onImportTournament && <FileButton label="Import tournament (JSON)" title="Restores a tournament file; this tournament is replaced when it has the same id" onText={onImportTournament} />}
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
