import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GROUP_COLUMNS, GROUP_TIEBREAKERS, groupStandings, groupTiebreakers, parseNames, statusOf } from "@/lib/swiss/store";
import TiebreakerEditor from "./TiebreakerEditor";
import { maxRounds, suggestedRounds } from "@/lib/swiss/engine";
import { ConfirmButton, Field, Message, Panel, Tabs, fmt } from "./ui";

function NewTournament({ onCreate, known }) {
  const [name, setName] = useState("");
  const [players, setPlayers] = useState("");
  const [rounds, setRounds] = useState("");
  const [error, setError] = useState("");
  const [played, setPlayed] = useState(false);
  const [filter, setFilter] = useState("");
  const count = parseNames(players).length;
  const hint = count >= 2 && !rounds.trim() ? `Automatic: ${suggestedRounds(count)} rounds for ${count} players.` : count >= 2 ? played ? "Rematches are allowed." : `At most ${maxRounds(count)} rounds.` : "";
  const chosen = new Set(parseNames(players).map((n) => n.toLowerCase()));
  const setNames = (names) => setPlayers(names.join("\n"));
  const toggleKnown = (name) => {
    const current = parseNames(players);
    setNames(chosen.has(name.toLowerCase()) ? current.filter((n) => n.toLowerCase() !== name.toLowerCase()) : [...current, name]);
  };
  const addKnown = (list) => setNames(parseNames([...parseNames(players), ...list.map((k) => k.name)].join("\n")));
  const shown = known.filter((k) => k.name.toLowerCase().includes(filter.trim().toLowerCase()));
  const submit = (event) => {
    event.preventDefault();
    try {
      onCreate({ name, playerNames: players, roundsInput: rounds, allowRematch: played });
      setName(""); setPlayers(""); setRounds(""); setError(""); setPlayed(false);
    } catch (e) { setError(e.message); }
  };
  return (
    <Panel>
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_1.4fr_auto] md:items-start">
        <div className="space-y-3">
          <Field label="Tournament name"><Input value={name} onChange={(e) => setName(e.target.value)} className="border-zinc-700 bg-zinc-950" /></Field>
          <Field label="Number of rounds" hint={hint}><Input type="number" min={1} value={rounds} placeholder="Automatic" onChange={(e) => setRounds(e.target.value)} className="border-zinc-700 bg-zinc-950" /></Field>
        </div>
        <Field label={`Players, one per line (${count})`}>
          <textarea rows={5} value={players} onChange={(e) => setPlayers(e.target.value)} className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm" />
        </Field>
        <Button type="submit" className="cursor-pointer bg-amber-500 text-zinc-950 hover:bg-amber-400 md:mt-6">Create tournament</Button>
        {known.length > 0 && (
          <div className="space-y-2 md:col-span-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-zinc-300">Players who played before ({known.length}) — click to add or remove</span>
              <Input aria-label="Find a player" placeholder="Find a player…" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-48 border-zinc-700 bg-zinc-950" />
              <Button type="button" size="sm" className="cursor-pointer" onClick={() => addKnown(known.filter((k) => k.inGroup))} disabled={!known.some((k) => k.inGroup)}>Add this group&apos;s players</Button>
              <Button type="button" size="sm" className="cursor-pointer" onClick={() => addKnown(known)}>Add all</Button>
            </div>
            <ul className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
              {shown.map((k) => (
                <li key={k.name}>
                  <button type="button" aria-pressed={chosen.has(k.name.toLowerCase())} onClick={() => toggleKnown(k.name)} title={`${k.games} games in ${k.tournaments} ${k.tournaments === 1 ? "tournament" : "tournaments"}`}
                    className={`cursor-pointer rounded-full border px-3 py-0.5 text-sm transition-colors ${chosen.has(k.name.toLowerCase()) ? "border-amber-400 bg-amber-400/20 text-amber-200" : "border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500"}`}>
                    {k.name}
                  </button>
                </li>
              ))}
              {!shown.length && <li className="text-sm text-zinc-500">No player matches.</li>}
            </ul>
          </div>
        )}
        <label className="flex cursor-pointer items-start gap-2 text-sm text-zinc-300 md:col-span-3">
          <input type="checkbox" className="mt-0.5 size-4 cursor-pointer accent-amber-400" checked={played} onChange={(e) => setPlayed(e.target.checked)} />
          <span>Entering a tournament that was already played <span className="text-zinc-500">— allows rematches and any number of rounds, so you can edit every pairing by hand.</span></span>
        </label>
      </form>
      <Message>{error}</Message>
    </Panel>
  );
}

export default function GroupView({ group, known, onTiebreakers, onBack, onOpen, onCreate, onRename, onDelete }) {
  const [tab, setTab] = useState("tournaments");
  const [renaming, setRenaming] = useState(null);
  const total = useMemo(() => groupStandings(group), [group]);
  const shown = GROUP_COLUMNS.filter((k) => groupTiebreakers(group).includes(k));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" className="cursor-pointer" onClick={onBack}><ArrowLeft className="size-4" aria-hidden="true" /> All groups</Button>
        {renaming === null ? (
          <>
            <h2 className="text-xl font-bold">{group.name}</h2>
            <Button type="button" size="sm" className="cursor-pointer" onClick={() => setRenaming(group.name)}>Rename</Button>
          </>
        ) : (
          <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (renaming.trim()) onRename(renaming.trim()); setRenaming(null); }}>
            <Input autoFocus aria-label="Group name" value={renaming} onChange={(e) => setRenaming(e.target.value)} className="w-56 border-zinc-700 bg-zinc-950" />
            <Button type="submit" size="sm" className="cursor-pointer">Save</Button>
            <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={() => setRenaming(null)}>Cancel</Button>
          </form>
        )}
        <ConfirmButton label="Delete group" confirmLabel={`Click again: delete ${group.tournaments.length} tournaments`} onConfirm={onDelete} className="ml-auto" />
      </div>
      <Tabs label="Group" value={tab} onChange={setTab} tabs={[["tournaments", `Tournaments (${group.tournaments.length})`], ["total", "Overall standings"]]} />

      {tab === "tournaments" && (
        <div className="space-y-4">
          <NewTournament onCreate={onCreate} known={known} />
          {!group.tournaments.length && <p className="text-zinc-400">No tournaments in this group yet.</p>}
          <ul className="grid gap-3 md:grid-cols-2">
            {group.tournaments.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => onOpen(t.id)} className="w-full cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-left transition-colors hover:border-amber-400/60">
                  <span className="block text-lg font-bold">{t.name}</span>
                  <span className="text-sm text-zinc-400">{t.players.length} players · {statusOf(t)}{t.createdAt ? ` · ${new Date(t.createdAt).toLocaleDateString()}` : ""}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "total" && (
        <div className="space-y-3">
          {total.rows.length ? (
            <>
              <div className="overflow-x-auto rounded-xl border border-zinc-800">
                <table className="w-full min-w-[20rem] text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900/80 text-zinc-400">
                    <tr>{["#", "Player", "W-L", "Pts", "Played", ...shown.map((k) => (k === "mpw" ? "Wins" : GROUP_TIEBREAKERS[k].label))].map((h) => <th key={h} className="px-2 py-2 text-left font-medium">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {total.rows.map((r) => (
                      <tr key={r.name} className={r.rank === 1 ? "bg-amber-400/10" : ""}>
                        <td className="px-2 py-2 tabular-nums text-zinc-300">{r.rank}{r.tied ? "=" : ""}</td>
                        <td className="px-2 py-2 font-semibold">{r.name}</td>
                        <td className="px-2 py-2 tabular-nums text-zinc-300">{r.wins}-{r.losses}</td>
                        <td className="px-2 py-2 font-bold text-amber-300 tabular-nums">{fmt(r.points)}</td>
                        <td className="px-2 py-2 tabular-nums text-zinc-300">{r.games}</td>
                        {shown.map((k) => <td key={k} className="px-2 py-2 tabular-nums text-zinc-300">{fmt(r.values[k])}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-sm text-zinc-500">Points and games add up over all tournaments that have started. Equal points are separated by the tie-breakers below; a place with “=” is shared. Players are matched by name.</p>
            </>
          ) : <p className="text-zinc-400">Standings appear once a tournament in this group has a round.</p>}
          <details className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
            <summary className="cursor-pointer font-semibold">Tie-breakers of this table</summary>
            <div className="mt-3"><TiebreakerEditor catalog={GROUP_TIEBREAKERS} value={groupTiebreakers(group)} onChange={onTiebreakers} intro="Players with equal total points are ordered by the checked tie-breakers, from the top one down." /></div>
          </details>
        </div>
      )}
    </div>
  );
}
