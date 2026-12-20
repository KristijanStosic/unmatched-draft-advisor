import { useMemo, useRef, useState } from "react";
import { usePersistedState } from "@/lib/usePersistedState";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import matchupMaps from "@/data/matchupMaps.json";
import { groupVariants } from "@/lib/heroGroups";
import { setSkipDates, addPlayer, syncPlayers, deleteSavedPlayer, ensurePlayers, renameEverywhere, setPairingDetails, addGroup, addMatch, deleteMatch, updateMatch, setMatchPoints, addTournament, deleteGroup, deleteTournament, exportPlayersJson, importIntoGroup, importJson, knownPlayers, loadData, renameGroup, saveData, setGroupColumns, setGroupUsePoints, setGroupTiebreakers, updateTournament } from "@/lib/swiss/store";
import CloudBar from "./CloudBar";
import GroupView, { NewTournament } from "./GroupView";
import TournamentView from "./TournamentView";
import PlayersPanel from "./PlayersPanel";
import useCloudSync from "./useCloudSync";
import useOneDay from "./useOneDay";
import { addOneDay, deleteOneDay, exportOneDay, importOneDay, renameInOneDay, updateOneDay } from "@/lib/swiss/oneDay";

import { Btn, Message, Panel, Tabs } from "./ui";

import { download } from "@/components/swiss/uiHelpers";
import { fmtDate } from "@/components/swiss/format";
const MAPS = [...matchupMaps].sort((a, b) => a.name.localeCompare(b.name));

/* Swiss tournaments in groups. Saved in this browser, and online when Firebase is set up; Export / Import move it to a file. */
export default function SwissTournament({ allHeroes, heroes }) {
  const [data, setData] = useState(loadData);
  const dataRef = useRef(data);
  const [saveFailed, setSaveFailed] = useState(false);
  const [groupId, setGroupId] = usePersistedState("swiss-open-group", null);
  const [tournamentId, setTournamentId] = usePersistedState("swiss-open-tournament", null);
  const [newGroup, setNewGroup] = useState("");
  const [note, setNote] = useState({ kind: "ok", text: "" });
  const oneDayFile = useRef(null);
  const [section, setSection] = usePersistedState("swiss-section", "groups"); // groups | players | oneday
  const [oneDayNote, setOneDayNote] = useState({ kind: "ok", text: "" });
  const cloud = useCloudSync({ dataRef, apply: setData });
  const oneDay = useOneDay({ client: cloud.client, signedIn: cloud.signedIn });
  const [oneDayId, setOneDayId] = usePersistedState("swiss-open-oneday", null);
  const oneDayTournament = oneDay.list.find((t) => t.id === oneDayId) ?? null; // one-day tournaments are public: everybody can open and use them
  const allKnown = useMemo(() => knownPlayers(data, null), [data]);
  const playerStats = useMemo(() => new Map(allKnown.map((k) => [k.name.toLowerCase(), k])), [allKnown]);
  const missingPlayers = useMemo(() => syncPlayers(data).players.length - (data.players ?? []).length, [data]);

  const heroList = useMemo(() => groupVariants([...(allHeroes?.length ? allHeroes : heroes)].sort((a, b) => a.name.localeCompare(b.name))), [allHeroes, heroes]);
  const known = useMemo(() => knownPlayers(data, groupId), [data, groupId]);
  const readOnly = cloud.enabled && !cloud.signedIn; // with online storage set up, only the signed-in admin edits
  const canEdit = !readOnly; // everybody else only sees the groups, their overall standings and the games of a player
  const group = data.groups.find((g) => g.id === groupId) ?? null;
  const tournament = canEdit ? group?.tournaments.find((t) => t.id === tournamentId) ?? null : null;
  const change = (fn) => {
    if (readOnly) {
      const message = "Read only: sign in as admin (Online storage bar) to change data.";
      setNote({ kind: "error", text: message });
      throw new Error(message);
    }
    const made = fn(dataRef.current);
    const next = syncPlayers(made).players.length === (made.players ?? []).length ? made : syncPlayers(made); // anybody who plays shows up in Players too
    dataRef.current = next;
    setData(next);
    setSaveFailed(!saveData(next));
    cloud.changed();
  };

  const createGroup = (event) => {
    event.preventDefault();
    if (!newGroup.trim()) return;
    change((d) => addGroup(d, newGroup));
    setNewGroup("");
  };
  const createTournament = (input) => {
    const { data: next, tournament: created } = addTournament(dataRef.current, group.id, input);
    change(() => ensurePlayers(next, created.players.map((p) => p.name)));
    setTournamentId(created.id);
  };
  const createOneDay = (input) => {
    const { data: next, tournament } = addOneDay({ tournaments: oneDay.list }, input);
    oneDay.change(() => next);
    if (canEdit) change((d) => ensurePlayers(d, tournament.players.map((p) => p.name)));
    setOneDayId(tournament.id);
  };
  const importOneDayFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const source = await file.text();
      const { data: next, imported } = importOneDay({ tournaments: oneDay.list }, source);
      oneDay.change(() => next);
      setOneDayNote({ kind: "ok", text: `Imported: ${imported.map((t) => t.name).join(", ")}.` });
    } catch (e) {
      setOneDayNote({ kind: "error", text: e.message });
    }
  };
  // One player, one name: a rename changes every group, the list of players and every one-day tournament.
  const renameEverywhereNow = (from, to) => {
    change((d) => renameEverywhere(d, from, to));
    const current = { tournaments: oneDay.list };
    const next = renameInOneDay(current, from, to);
    if (next !== current) oneDay.change(() => next);
  };
  const removeGroup = () => {
    change((d) => deleteGroup(d, group.id));
    setGroupId(null);
    setTournamentId(null);
  };
  const removeTournament = () => {
    change((d) => deleteTournament(d, group.id, tournament.id));
    setTournamentId(null);
  };
  const importTournamentSource = (source) => {
    try {
      const r = importIntoGroup(data, group.id, source);
      change(() => r.data);
      setNote({ kind: "ok", text: r.addedMatches || r.addedTournaments ? `Imported: ${r.addedTournaments} tournament(s) and ${r.addedMatches} game(s) added. Nothing was overwritten.` : "Nothing new to import: everything in the file is already in this group." });
    } catch (e) {
      setNote({ kind: "error", text: e.message });
    }
  };

  return (
    <div className="space-y-5">
      {saveFailed && <p role="alert" className="text-rose-300">Could not save in this browser. Use "Export group data" inside a group to keep your data.</p>}
      <CloudBar cloud={cloud} />
      {readOnly && <p role="status" className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-300">View only: groups, their overall standings and the games of each player. Sign in as admin above to see everything and to add or change data.</p>}
      {canEdit && <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-400">
        <span>{cloud.enabled ? "Also saved in this browser." : "Saved automatically in this browser."}</span>
        <Message kind={note.kind}>{note.text}</Message>
      </div>}

      {oneDayTournament && (
        <div className="space-y-3">
          <p role="status" className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">One-day tournament (outside any group). {oneDay.status.text || (cloud.enabled ? "" : "Saved in this browser.")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Btn type="button" onClick={() => download(`one-day-${oneDayTournament.name.replace(/[^\p{L}\p{N}._-]+/gu, "-")}.json`, exportOneDay(oneDayTournament), "application/json")}>Export this tournament (JSON)</Btn>
            <span className="text-sm text-zinc-500">Import it again from the one-day tournaments list.</span>
          </div>
          <TournamentView key={oneDayTournament.id} group={{ name: "One-day tournaments" }} t={oneDayTournament} heroes={heroList} maps={MAPS} onBack={() => setOneDayId(null)}
            onDelete={() => { const id = oneDayTournament.id; setOneDayId(null); oneDay.change((d) => deleteOneDay(d, id)); }}
            onChange={(fn) => oneDay.change((d) => updateOneDay(d, oneDayTournament.id, fn))} />
        </div>
      )}

      {!oneDayTournament && !group && (
        <div className="space-y-4">
          <Tabs label="Swiss sections" value={canEdit ? section : (section === "oneday" ? "oneday" : "groups")} onChange={setSection} tabs={[["groups", `Groups (${data.groups.length})`], ...(canEdit ? [["players", `Players (${(data.players ?? []).length})`]] : []), ["oneday", `One-day tournaments (${oneDay.list.length})`]]} />
          {(canEdit ? section === "groups" : section !== "oneday") && (
            <div className="space-y-4">
          {canEdit && <Panel>
            <form onSubmit={createGroup} className="flex flex-wrap items-end gap-3">
              <label className="grid gap-1.5 text-sm text-zinc-300">New group
                <Input value={newGroup} placeholder="e.g. Winter league" onChange={(e) => setNewGroup(e.target.value)} className="w-64 border-zinc-700 bg-zinc-950" /></label>
              <Btn type="submit" disabled={!newGroup.trim()}><Plus className="size-4" aria-hidden="true" /> Create group</Btn>
            </form>
          </Panel>}
          {!data.groups.length && <p className="text-zinc-400">No groups yet. A group holds several tournaments and adds their standings together.</p>}
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.groups.map((g) => (
              <li key={g.id}>
                <button type="button" onClick={() => { setGroupId(g.id); setTournamentId(null); }} className="w-full rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-left transition-colors hover:border-amber-400/60">
                  <span className="block text-lg font-bold">{g.name}</span>
                  <span className="text-sm text-zinc-400">{g.tournaments.length} {g.tournaments.length === 1 ? "tournament" : "tournaments"}</span>
                </button>
              </li>
            ))}
          </ul>
            </div>
          )}
          {canEdit && section === "players" && (
            <div className="space-y-4">
          <PlayersPanel players={data.players ?? []} stats={playerStats} missing={missingPlayers} onSync={() => change((d) => syncPlayers(d))} onAdd={(n) => change((d) => addPlayer(d, n))} onRename={(id, n) => renameEverywhereNow((data.players ?? []).find((p) => p.id === id)?.name ?? "", n)} onDelete={(id) => change((d) => deleteSavedPlayer(d, id))} onExport={() => download("swiss-players.json", exportPlayersJson(data), "application/json")} onImport={(text) => { change((d) => importJson(d, text)); setNote({ kind: "ok", text: "Players imported (only names that were not on the list were added)." }); }} />
            </div>
          )}
          {section === "oneday" && (
            <div className="space-y-4">
          <Panel className="space-y-3">
            <h3 className="font-semibold">One-day tournaments ({oneDay.list.length})</h3>
            <p className="text-sm text-zinc-400">Tournaments that stand on their own, outside any group. Everybody can create and use them, they are not part of any group or overall standings. Your changes are saved in this browser, so you can leave a tournament and come back. The admin also saves them online.</p>
            {oneDay.status.text && <Message kind={oneDay.status.kind === "error" ? "error" : "ok"}>{oneDay.status.text}</Message>}
            {oneDay.list.length > 0 && (
              <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {oneDay.list.map((t) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => setOneDayId(t.id)} className="w-full rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-left transition-colors hover:border-amber-400/60">
                      <span className="block text-base font-bold">{t.name}</span>
                      <span className="text-sm text-zinc-400">{fmtDate((t.createdAt || "").slice(0, 10))} · {t.players.length} players · {t.finished ? "finished" : "in progress"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Btn type="button" onClick={() => oneDayFile.current?.click()}>Import one-day tournament</Btn>
              <input ref={oneDayFile} type="file" accept="application/json,.json" hidden onChange={importOneDayFile} />
              <Message kind={oneDayNote.kind}>{oneDayNote.text}</Message>
            </div>
            <NewTournament onCreate={createOneDay} known={allKnown} />
          </Panel>
            </div>
          )}
        </div>
      )}

      {!oneDayTournament && group && !tournament && (
        <GroupView showAwards={canEdit} onSkipDates={(list) => change((d) => setSkipDates(d, group.id, list))} canEdit={canEdit} onImportTournament={importTournamentSource} group={group} known={known} heroes={heroList} maps={MAPS} onAddMatch={(m) => change((d) => ensurePlayers(addMatch(d, group.id, m), [m.a, m.b]))} onUpdateMatch={(id, m) => change((d) => updateMatch(d, group.id, id, m))} onDeleteMatch={(id) => change((d) => deleteMatch(d, group.id, id))} onRenamePlayer={renameEverywhereNow} onUpdatePairing={(tid, pid, det) => {
          // a tournament with unsaved changes (draft in this browser) would overwrite a changed winner when it is saved
          let draft = false;
          try { draft = localStorage.getItem(`unmatched-swiss-draft-${tid}`) !== null; } catch { /* no storage: no draft */ }
          if (draft) throw new Error("This tournament has unsaved changes. Open it and save or discard them first.");
          change((d) => setPairingDetails(d, group.id, tid, pid, det));
        }} onMatchPoints={(p) => change((d) => setMatchPoints(d, group.id, p))} onUsePoints={(on) => change((d) => setGroupUsePoints(d, group.id, on))} onColumns={(list) => change((d) => setGroupColumns(d, group.id, list))} onTiebreakers={(list) => change((d) => setGroupTiebreakers(d, group.id, list))} onBack={() => setGroupId(null)} onOpen={setTournamentId} onCreate={createTournament}
          onRename={(name) => change((d) => renameGroup(d, group.id, name))} onDelete={removeGroup} />
      )}

      {!oneDayTournament && tournament && (
        <TournamentView key={tournament.id} group={group} t={tournament} heroes={heroList} maps={MAPS} onBack={() => setTournamentId(null)} onDelete={removeTournament} onImportTournament={importTournamentSource}
          onChange={(fn) => change((d) => updateTournament(d, group.id, tournament.id, fn))} />
      )}
    </div>
  );
}
