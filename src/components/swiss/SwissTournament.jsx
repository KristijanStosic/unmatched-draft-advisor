import { useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import matchupMaps from "@/data/matchupMaps.json";
import { groupVariants } from "@/lib/heroGroups";
import { addGroup, addMatch, deleteMatch, updateMatch, setMatchPoints, addTournament, deleteGroup, deleteTournament, exportJson, importJson, knownPlayers, loadData, renameGroup, saveData, setGroupColumns, setGroupUsePoints, setGroupTiebreakers, updateTournament } from "@/lib/swiss/store";
import CloudBar from "./CloudBar";
import GroupView from "./GroupView";
import TournamentView from "./TournamentView";
import useCloudSync from "./useCloudSync";
import { Btn, Message, Panel, download } from "./ui";

const MAPS = [...matchupMaps].sort((a, b) => a.name.localeCompare(b.name));

/* Swiss tournaments in groups. Saved in this browser, and online when Firebase is set up; Export / Import move it to a file. */
export default function SwissTournament({ allHeroes, heroes }) {
  const [data, setData] = useState(loadData);
  const dataRef = useRef(data);
  const [saveFailed, setSaveFailed] = useState(false);
  const [groupId, setGroupId] = useState(null);
  const [tournamentId, setTournamentId] = useState(null);
  const [newGroup, setNewGroup] = useState("");
  const [note, setNote] = useState({ kind: "ok", text: "" });
  const fileInput = useRef(null);
  const cloud = useCloudSync({ dataRef, apply: setData });

  const heroList = useMemo(() => groupVariants([...(allHeroes?.length ? allHeroes : heroes)].sort((a, b) => a.name.localeCompare(b.name))), [allHeroes, heroes]);
  const known = useMemo(() => knownPlayers(data, groupId), [data, groupId]);
  const group = data.groups.find((g) => g.id === groupId) ?? null;
  const tournament = group?.tournaments.find((t) => t.id === tournamentId) ?? null;

  const change = (fn) => {
    const next = fn(dataRef.current);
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
    change(() => next);
    setTournamentId(created.id);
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
  const importFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const source = await file.text();
      change((d) => importJson(d, source));
      setNote({ kind: "ok", text: "Backup imported (groups with the same id were replaced)." });
    } catch (e) {
      setNote({ kind: "error", text: e.message });
    }
  };

  return (
    <div className="space-y-5">
      {saveFailed && <p role="alert" className="text-rose-300">Could not save in this browser. Use Export backup to keep your data.</p>}
      <CloudBar cloud={cloud} />
      <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-400">
        <span>{cloud.enabled ? "Also saved in this browser." : "Saved automatically in this browser."}</span>
        <Btn type="button" onClick={() => download("swiss-tournaments-backup.json", exportJson(data), "application/json")}>Export backup</Btn>
        <Btn type="button" onClick={() => fileInput.current?.click()}>Import backup</Btn>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importFile} />
        <Message kind={note.kind}>{note.text}</Message>
      </div>

      {!group && (
        <div className="space-y-4">
          <Panel>
            <form onSubmit={createGroup} className="flex flex-wrap items-end gap-3">
              <label className="grid gap-1.5 text-sm text-zinc-300">New group
                <Input value={newGroup} placeholder="e.g. Winter league" onChange={(e) => setNewGroup(e.target.value)} className="w-64 border-zinc-700 bg-zinc-950" /></label>
              <Btn type="submit" disabled={!newGroup.trim()}><Plus className="size-4" aria-hidden="true" /> Create group</Btn>
            </form>
          </Panel>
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

      {group && !tournament && (
        <GroupView group={group} known={known} heroes={heroList} maps={MAPS} onAddMatch={(m) => change((d) => addMatch(d, group.id, m))} onUpdateMatch={(id, m) => change((d) => updateMatch(d, group.id, id, m))} onDeleteMatch={(id) => change((d) => deleteMatch(d, group.id, id))} onMatchPoints={(p) => change((d) => setMatchPoints(d, group.id, p))} onUsePoints={(on) => change((d) => setGroupUsePoints(d, group.id, on))} onColumns={(list) => change((d) => setGroupColumns(d, group.id, list))} onTiebreakers={(list) => change((d) => setGroupTiebreakers(d, group.id, list))} onBack={() => setGroupId(null)} onOpen={setTournamentId} onCreate={createTournament}
          onRename={(name) => change((d) => renameGroup(d, group.id, name))} onDelete={removeGroup} />
      )}

      {tournament && (
        <TournamentView key={tournament.id} group={group} t={tournament} heroes={heroList} maps={MAPS} onBack={() => setTournamentId(null)} onDelete={removeTournament}
          onChange={(fn) => change((d) => updateTournament(d, group.id, tournament.id, fn))} />
      )}
    </div>
  );
}
