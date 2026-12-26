import { useMemo, useState } from "react";
import { usePersistedState } from "@/lib/usePersistedState";
import { Input } from "@/components/ui/input";
import { TIEBREAKERS } from "@/lib/swiss/engine";
import { GROUP_COLUMNS, exportGroupJson, exportTournamentsJson, groupColumns, groupGames, groupStandings, groupTiebreakers, parseNames, statusOf } from "@/lib/swiss/store";
import MatchesTab from "./MatchesTab";
import PlayerDialog from "./PlayerDialog";
import OverallTable from "./OverallTable";
import AwardsTab from "./AwardsTab";
import TiebreakerEditor from "./TiebreakerEditor";
import { maxRounds, suggestedRounds } from "@/lib/swiss/engine";
import { BackLink, Btn, ConfirmButton, Field, FileButton, Message, Panel, Tabs } from "./ui";
import { fmtDate } from "./format";
import { download, fileName } from "./uiHelpers";

export function NewTournament({ onCreate, known }) {
  const [name, setName] = useState("");
  const [date, setDate] = useState(() => new Date().toLocaleDateString("sv-SE"));
  const [players, setPlayers] = useState("");
  const [rounds, setRounds] = useState("");
  const [error, setError] = useState("");
  const [played, setPlayed] = useState(false);
  const [playoff, setPlayoff] = useState(true);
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
      onCreate({ name, playerNames: players, roundsInput: rounds, allowRematch: played, usePlayoff: playoff, date });
      setName(""); setPlayers(""); setRounds(""); setError(""); setPlayed(false);
    } catch (e) { setError(e.message); }
  };
  return (
    <Panel>
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_1.4fr_auto] md:items-start">
        <div className="space-y-3">
          <Field label="Tournament name"><Input value={name} onChange={(e) => setName(e.target.value)} className="border-zinc-700 bg-zinc-950" /></Field>
          <Field label="Date played"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border-zinc-700 bg-zinc-950" /></Field>
          <Field label="Number of rounds" hint={hint}><Input type="number" min={1} value={rounds} placeholder="Automatic" onChange={(e) => setRounds(e.target.value)} className="border-zinc-700 bg-zinc-950" /></Field>
        </div>
        <Field label={`Players, one per line (${count})`}>
          <textarea rows={5} value={players} onChange={(e) => setPlayers(e.target.value)} className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm" />
        </Field>
        <Btn type="submit" primary className="md:mt-6">Create tournament</Btn>
        {known.length > 0 && (
          <div className="space-y-2 md:col-span-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-zinc-300">Players who played before ({known.length}) — click to add or remove</span>
              <Input aria-label="Find a player" placeholder="Find a player…" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-48 border-zinc-700 bg-zinc-950" />
              <Btn type="button" onClick={() => addKnown(known.filter((k) => k.inGroup))} disabled={!known.some((k) => k.inGroup)}>Add this group&apos;s players</Btn>
              <Btn type="button" onClick={() => addKnown(known)}>Add all</Btn>
            </div>
            <ul className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
              {shown.map((k) => (
                <li key={k.name}>
                  <button type="button" aria-pressed={chosen.has(k.name.toLowerCase())} onClick={() => toggleKnown(k.name)} title={`${k.games} games in ${k.tournaments} ${k.tournaments === 1 ? "tournament" : "tournaments"}`}
                    className={`rounded-full border px-3 py-0.5 text-sm transition-colors ${chosen.has(k.name.toLowerCase()) ? "border-amber-400 bg-amber-400/20 text-amber-200" : "border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500"}`}>
                    {k.name}
                  </button>
                </li>
              ))}
              {!shown.length && <li className="text-sm text-zinc-500">No player matches.</li>}
            </ul>
          </div>
        )}
        <label className="flex items-start gap-2 text-sm text-zinc-300 md:col-span-3">
          <input type="checkbox" className="mt-0.5 size-4 accent-amber-400" checked={played} onChange={(e) => setPlayed(e.target.checked)} />
          <span>Entering a tournament that was already played <span className="text-zinc-500">— allows rematches and any number of rounds, so you can edit every pairing by hand.</span></span>
        </label>
        <label className="flex items-start gap-2 text-sm text-zinc-300 md:col-span-3">
          <input type="checkbox" className="mt-0.5 size-4 accent-amber-400" checked={playoff} onChange={(e) => setPlayoff(e.target.checked)} />
          <span>Bye playoff at the end <span className="text-zinc-500">— with an odd number of players, those who had a bye play each other after the last round. Off: the final table is calculated right after the last round and a bye is worth the bye points.</span></span>
        </label>
      </form>
      <Message>{error}</Message>
    </Panel>
  );
}

/* The settings of one group: its name, a backup file of its data, and deleting it. */
function GroupSettings({ group, onRename, onDelete, onImport }) {
  const [name, setName] = useState(group.name);
  const changed = name.trim() && name.trim() !== group.name;
  return (
    <div className="space-y-4">
      <Panel className="space-y-3">
        <h3 className="font-semibold">Name</h3>
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (changed) onRename(name.trim()); }}>
          <Input aria-label="Group name" value={name} onChange={(e) => setName(e.target.value)} className="w-full max-w-xs border-zinc-700 bg-zinc-950" />
          <Btn type="submit" primary disabled={!changed}>Save name</Btn>
        </form>
      </Panel>
      {onImport && (
        <Panel className="space-y-3">
          <h3 className="font-semibold">Import / export</h3>
          <p className="text-sm text-zinc-400">Backup of this group only. Importing adds the games and tournaments of the file that are not in the group yet and never overwrites what is already here.</p>
          <div className="flex flex-wrap items-center gap-2">
            <Btn type="button" onClick={() => download(`${fileName(group.name)}-group-data.json`, exportGroupJson(group), "application/json")}>Export group data</Btn>
            <FileButton label="Import group data" title="Adds the games and tournaments of an exported group file that are not in this group yet. Nothing that is already here is overwritten." onText={onImport} />
          </div>
          <p className="text-sm text-zinc-400">One tournament: adds a tournament exported earlier from its own page, also a deleted one (a tournament that is already in the group is not overwritten).</p>
          <div className="flex flex-wrap items-center gap-2">
            <FileButton label="Import tournament (JSON)" title="Restore a tournament from its exported file, e.g. one that was deleted" onText={onImport} />
          </div>
          <p className="text-sm text-zinc-400">Only the tournaments (all of them in one file, without the single games):</p>
          <div className="flex flex-wrap items-center gap-2">
            <Btn type="button" disabled={!group.tournaments.length} onClick={() => download(`${fileName(group.name)}-tournaments.json`, exportTournamentsJson(group), "application/json")}>Export all tournaments</Btn>
            <FileButton label="Import all tournaments" title="Adds the tournaments of an exported tournaments file that are not in this group yet. Nothing that is already here is overwritten." onText={onImport} />
          </div>
        </Panel>
      )}
      <Panel className="flex flex-wrap items-center gap-3">
        <span className="mr-auto text-sm text-zinc-400">Deleting the group removes its {group.tournaments.length} tournaments and all its games.</span>
        <ConfirmButton label="Delete group" confirmLabel={`Click again: delete ${group.tournaments.length} tournaments`} onConfirm={onDelete} />
      </Panel>
    </div>
  );
}

export default function GroupView({ canEdit = true, showAwards = false, onSkipDates, onApplyBonus, onUndoBonus, group, known, heroes, maps, onAddMatch, onUpdateMatch, onDeleteMatch, onMatchPoints, onRenamePlayer, onUpdatePairing, onTiebreakers, onUsePoints, onColumns, onBack, onOpen, onCreate, onImportTournament, onRename, onDelete }) {
  const [chosenTab, setTab] = usePersistedState("swiss-group-tab", "tournaments");
  const tab = (canEdit || !["tournaments", "settings"].includes(chosenTab)) && (showAwards || chosenTab !== "awards") ? chosenTab : "total"; // viewers get the games and the overall standings only
  const [player, setPlayer] = useState(null);
  const total = useMemo(() => groupStandings(group), [group]);
  const shown = Object.keys(GROUP_COLUMNS).filter((k) => groupColumns(group).includes(k));
  const hasTies = total.rows.some((r) => r.tied);
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <BackLink onClick={onBack}>All groups</BackLink>
        <h2 className="text-xl font-bold">{group.name}</h2>
      </div>
      <Tabs label="Group" value={tab} onChange={setTab} tabs={[...(canEdit ? [["tournaments", `Tournaments (${group.tournaments.length})`]] : []), ["matches", `Matches (${groupGames(group).length})`], ["total", "Overall standings"], ...(showAwards ? [["awards", "Awards"]] : []), ...(canEdit ? [["settings", "Settings"]] : [])]} />

      {tab === "tournaments" && (
        <div className="space-y-4">
          <NewTournament onCreate={onCreate} known={known} />
          {!group.tournaments.length && <p className="text-zinc-400">No tournaments in this group yet.</p>}
          <ul className="grid gap-3 md:grid-cols-2">
            {[...group.tournaments].sort((a, b) => (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0)).map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => onOpen(t.id)} className="w-full rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-left transition-colors hover:border-amber-400/60">
                  <span className="block text-lg font-bold">{t.name}</span>
                  <span className="text-sm text-zinc-400">{t.players.length} players · {statusOf(t)}{t.createdAt ? ` · ${fmtDate(new Date(t.createdAt).toLocaleDateString("sv-SE"))}` : ""}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "settings" && canEdit && <GroupSettings key={group.id} group={group} onRename={onRename} onDelete={onDelete} onImport={onImportTournament} />}

      {tab === "awards" && showAwards && <AwardsTab group={group} onPlayer={setPlayer} onSkipDates={onSkipDates} onApplyBonus={onApplyBonus} onUndoBonus={onUndoBonus} />}

      {tab === "matches" && (
        <MatchesTab canEdit={canEdit} group={group} known={known} heroes={heroes} maps={maps} onAdd={onAddMatch} onUpdate={onUpdateMatch} onDelete={onDeleteMatch} onUpdatePairing={onUpdatePairing} onPoints={onMatchPoints} />
      )}

      {tab === "total" && (
        <div className="space-y-3">
          <OverallTable group={group} rows={total.rows} onPlayer={setPlayer} />
          {canEdit && <details open={hasTies || undefined} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
            <summary className="cursor-pointer font-semibold">Columns and tie-breakers of this table{hasTies ? " (some players share a place)" : ""}</summary>
            <fieldset className="mt-3 space-y-2">
              <legend className="text-sm text-zinc-400">Columns shown. This only changes what you see; the order of the table comes from Points and the checked tie-breakers below; a checked tie-breaker's column is always shown.</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {Object.keys(GROUP_COLUMNS).map((k) => (
                  <label key={k} title={GROUP_COLUMNS[k].help} className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-amber-400" checked={shown.includes(k)} onChange={() => onColumns(Object.keys(GROUP_COLUMNS).filter((c) => (c === k ? !shown.includes(k) : shown.includes(c))))} />{GROUP_COLUMNS[k].label}</label>
                ))}
              </div>
            </fieldset>
            <div className="mt-4"><TiebreakerEditor catalog={TIEBREAKERS} value={groupTiebreakers(group)} onChange={onTiebreakers} pointsOn={group.usePoints !== false} onPointsChange={onUsePoints} intro="The same tie-breakers as in a tournament, counted over all tournaments of the group. Players with equal total points are ordered by the checked ones, from the top down." /></div>
          </details>}
        </div>
      )}
      <PlayerDialog canEdit={canEdit} group={group} name={player} known={known} heroes={heroes} maps={maps} onClose={() => setPlayer(null)}
        onRename={(from, to) => { onRenamePlayer(from, to); setPlayer(to.trim()); }} onUpdateMatch={onUpdateMatch} onDeleteMatch={onDeleteMatch} onUpdatePairing={onUpdatePairing} />
    </div>
  );
}
