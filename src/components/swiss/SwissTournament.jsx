import { useMemo, useRef, useState } from "react";
import { usePersistedState } from "@/lib/usePersistedState";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import matchupMaps from "@/data/matchupMaps.json";
import { groupVariants } from "@/lib/heroGroups";
import { addCommunity, applyCommunity, communityView, deleteCommunity, emptyData, updateCommunity, addAdjustment, undoAdjustment, setSkipDates, addPlayer, syncPlayers, deleteSavedPlayer, ensurePlayers, renameEverywhere, setPairingDetails, addGroup, addMatch, deleteMatch, updateMatch, setMatchPoints, addTournament, deleteGroup, deleteTournament, exportPlayersJson, importIntoGroup, importJson, knownPlayers, loadData, renameGroup, saveData, setGroupColumns, setGroupUsePoints, setGroupTiebreakers, updateTournament } from "@/lib/swiss/store";
import { BONUS_LABEL } from "@/lib/swiss/awards";
import CloudBar from "./CloudBar";
import CommunitySettings from "./CommunitySettings";
import GroupView, { NewTournament } from "./GroupView";
import TournamentView from "./TournamentView";
import PlayersPanel from "./PlayersPanel";
import useCloudSync from "./useCloudSync";
import useOneDay from "./useOneDay";
import usePlayoff from "./usePlayoff";
import PlayoffSection from "./PlayoffSection";
import { addOneDay, deleteOneDay, exportOneDay, importOneDay, renameInOneDay, updateOneDay } from "@/lib/swiss/oneDay";

import { deleteCommunityEvents, eventsOf } from "@/lib/swiss/playoffStore";
import { applyCommunityFile, exportCommunity, readCommunity } from "@/lib/swiss/communityFile";
import { BackLink, Btn, ConfirmButton, Message, Panel, Tabs } from "./ui";

import { download } from "@/components/swiss/uiHelpers";
import { fmtDate } from "@/components/swiss/format";
const MAPS = [...matchupMaps].sort((a, b) => a.name.localeCompare(b.name));

/* Swiss tournaments: communities (each with its own groups, players and play-in / play-off) and one-day tournaments.
   Saved in this browser, and online when Firebase is set up; Export / Import move it to a file. */
const NO_COMMUNITY = emptyData();
export default function SwissTournament({ allHeroes, heroes }) {
  const [whole, setData] = useState(loadData); // every community
  const dataRef = useRef(whole);
  const [communityId, setCommunityId] = usePersistedState("swiss-open-community", null);
  const [top, setTop] = usePersistedState("swiss-top", "communities"); // communities | oneday
  const [newCommunity, setNewCommunity] = useState("");
  const [communityError, setCommunityError] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const [groupId, setGroupId] = usePersistedState("swiss-open-group", null);
  const [tournamentId, setTournamentId] = usePersistedState("swiss-open-tournament", null);
  const [newGroup, setNewGroup] = useState("");
  const [note, setNote] = useState({ kind: "ok", text: "" });
  const oneDayFile = useRef(null);
  const [section, setSection] = usePersistedState("swiss-section", "groups"); // inside a community: groups | players | playoff
  const [oneDayNote, setOneDayNote] = useState({ kind: "ok", text: "" });
  const cloud = useCloudSync({ dataRef, apply: setData });
  const oneDay = useOneDay({ client: cloud.client, signedIn: cloud.signedIn });
  const [oneDayId, setOneDayId] = usePersistedState("swiss-open-oneday", null);
  const oneDayTournament = oneDay.list.find((t) => t.id === oneDayId) ?? null; // one-day tournaments are public: everybody can open and use them
  const community = whole.communities.find((c) => c.id === communityId) ?? null;
  const data = useMemo(() => (community ? communityView(whole, community.id) : NO_COMMUNITY), [whole, community]); // the open community: its groups and players
  const allKnown = useMemo(() => knownPlayers(data, null), [data]);
  const everyone = useMemo(() => knownPlayers(whole, null), [whole]); // for one-day tournaments, outside any community
  const playerStats = useMemo(() => new Map(allKnown.map((k) => [k.name.toLowerCase(), k])), [allKnown]);
  const missingPlayers = useMemo(() => syncPlayers(data).players.length - (data.players ?? []).length, [data]);

  const heroList = useMemo(() => groupVariants([...(allHeroes?.length ? allHeroes : heroes)].sort((a, b) => a.name.localeCompare(b.name))), [allHeroes, heroes]);
  const known = useMemo(() => knownPlayers(data, groupId), [data, groupId]);
  const readOnly = cloud.enabled && !cloud.signedIn; // with online storage set up, only the signed-in admin edits
  const canEdit = !readOnly; // everybody else only sees the groups, their overall standings and the games of a player
  const playoff = usePlayoff({ client: cloud.client, signedIn: cloud.signedIn, canEdit }); // play-in / play-off: everybody sees it, the admin edits
  const sections = canEdit ? ["groups", "players", "playoff", "settings"] : ["groups", "playoff"];
  const viewSection = sections.includes(section) ? section : "groups";
  const communityEvents = community ? eventsOf(playoff.data, community.id).length : 0;
  const group = data.groups.find((g) => g.id === groupId) ?? null;
  const tournament = canEdit ? group?.tournaments.find((t) => t.id === tournamentId) ?? null : null;
  /* `fn` changes the open community (its groups and players). With { all: true } it changes the whole data (communities themselves). */
  const change = (fn, { all = false } = {}) => {
    if (readOnly) {
      const message = "Read only: sign in as admin (Online storage bar) to change data.";
      setNote({ kind: "error", text: message });
      throw new Error(message);
    }
    const current = dataRef.current;
    let next;
    if (all || !community) next = fn(current);
    else {
      const made = fn(communityView(current, community.id));
      const synced = syncPlayers(made).players.length === (made.players ?? []).length ? made : syncPlayers(made); // anybody who plays shows up in Players too
      next = applyCommunity(current, community.id, synced);
    }
    dataRef.current = next;
    setData(next);
    setSaveFailed(!saveData(next));
    cloud.changed();
  };

  const createGroup = (event) => {
    event.preventDefault();
    if (!newGroup.trim()) return;
    change((d) => addGroup(d, newGroup, community.id));
    setNewGroup("");
  };
  const createTournament = (input) => {
    let created = null;
    change((d) => { const r = addTournament(d, group.id, input); created = r.tournament; return ensurePlayers(r.data, created.players.map((p) => p.name)); });
    setTournamentId(created.id);
  };
  const createOneDay = (input) => {
    const { data: next, tournament } = addOneDay({ tournaments: oneDay.list }, input);
    oneDay.change(() => next);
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
  const createCommunity = (event) => {
    event.preventDefault();
    try {
      let created = null;
      change((d) => { const r = addCommunity(d, newCommunity); created = r.community; return r.data; }, { all: true });
      setNewCommunity(""); setCommunityError("");
      setCommunityId(created.id); setGroupId(null); setTournamentId(null); setSection("groups");
    } catch (e) { setCommunityError(e.message); }
  };
  const communityFile = useRef(null);
  const [pendingImport, setPendingImport] = useState(null); // a read community file that would replace an existing community
  const finishCommunityImport = (read) => {
    let applied = null;
    change((d) => { applied = applyCommunityFile(d, playoff.data, read); return applied.data; }, { all: true });
    playoff.edit(() => applied.playoff);
    playoff.save();
    setPendingImport(null);
    setCommunityError("");
    setNote({ kind: "ok", text: `Community "${applied.community.name}" imported (${read.groups.length} groups, ${read.players.length} players, ${read.events.length} play-in / play-off events).` });
  };
  const importCommunityFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const read = readCommunity(whole, await file.text());
      if (read.replaces) { setPendingImport(read); setCommunityError(""); } else finishCommunityImport(read);
    } catch (e) { setPendingImport(null); setCommunityError(e.message); }
  };
  const removeCommunity = () => {
    const id = community.id;
    change((d) => deleteCommunity(d, id), { all: true });
    playoff.edit((d) => deleteCommunityEvents(d, id));
    playoff.save();
    setCommunityId(null); setGroupId(null); setTournamentId(null);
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

      {!oneDayTournament && !community && (
        <div className="space-y-4">
          <Tabs label="Swiss" value={top === "oneday" ? "oneday" : "communities"} onChange={setTop} tabs={[["communities", `Communities (${whole.communities.length})`], ["oneday", `One-day tournaments (${oneDay.list.length})`]]} />
          {top !== "oneday" && (
            <Panel className="space-y-3">
              <h3 className="font-semibold">Communities ({whole.communities.length})</h3>
              <p className="text-sm text-zinc-400">A community is a separate world with its own groups, players and play-in / play-off. Open one to work in it.</p>
              {canEdit && (
                <form onSubmit={createCommunity} className="flex flex-wrap items-end gap-3">
                  <label className="grid gap-1.5 text-sm text-zinc-300">New community
                    <Input value={newCommunity} placeholder="e.g. Unmatched Srbija" onChange={(e) => setNewCommunity(e.target.value)} className="w-64 border-zinc-700 bg-zinc-950" /></label>
                  <Btn type="submit" disabled={!newCommunity.trim()}><Plus className="size-4" aria-hidden="true" /> Create community</Btn>
                  <Btn type="button" onClick={() => communityFile.current?.click()}>Import community (JSON)</Btn>
                  <input ref={communityFile} type="file" accept="application/json,.json" hidden onChange={importCommunityFile} />
                  <Message>{communityError}</Message>
                </form>
              )}
              {pendingImport && (
                <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
                  <span className="mr-auto">A community "{pendingImport.community.name}" already exists here. Importing replaces its groups, players and play-in / play-off with the ones from the file.</span>
                  <Btn type="button" primary onClick={() => finishCommunityImport(pendingImport)}>Replace it</Btn>
                  <Btn type="button" variant="ghost" onClick={() => setPendingImport(null)}>Cancel</Btn>
                </div>
              )}
              {!whole.communities.length && <p className="text-zinc-400">No communities yet.{canEdit ? " Create the first one above." : ""}</p>}
              {whole.communities.length > 0 && (
                <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {whole.communities.map((c) => {
                    const groupsIn = whole.groups.filter((g) => g.communityId === c.id).length, playersIn = whole.players.filter((p) => p.communityId === c.id).length;
                    return (
                      <li key={c.id}>
                        <button type="button" onClick={() => { setCommunityId(c.id); setGroupId(null); setTournamentId(null); }} className="w-full cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-left transition-colors hover:border-amber-400/60">
                          <span className="block text-lg font-bold">{c.name}</span>
                          <span className="text-sm text-zinc-400">{groupsIn} {groupsIn === 1 ? "group" : "groups"} · {playersIn} {playersIn === 1 ? "player" : "players"}{c.createdAt ? ` · created ${fmtDate(c.createdAt.slice(0, 10))}` : ""}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          )}
          {top === "oneday" && (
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
            <NewTournament onCreate={createOneDay} known={everyone} />
          </Panel>
            </div>
          )}
        </div>
      )}

      {!oneDayTournament && community && !group && (
        <div className="space-y-4">
          <div className="space-y-3">
            <BackLink onClick={() => setCommunityId(null)}>All communities</BackLink>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-xl font-bold">{community.name}</h2>
              {community.createdAt && <span className="text-sm text-zinc-500">created {fmtDate(community.createdAt.slice(0, 10))}</span>}
            </div>
          </div>
          <Tabs label="Community sections" value={viewSection} onChange={setSection} tabs={[["groups", `Groups (${data.groups.length})`], ["playoff", `Play-in / Play-off (${communityEvents})`], ...(canEdit ? [["players", `Players (${(data.players ?? []).length})`]] : []), ...(canEdit ? [["settings", "Settings"]] : [])]} />
          {viewSection === "groups" && (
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
          {viewSection === "playoff" && <PlayoffSection playoff={playoff} groups={data.groups} communityId={community.id} minTournaments={community.minTournaments ?? 0} canEdit={canEdit} heroes={heroList} maps={MAPS} />}
          {canEdit && viewSection === "settings" && <CommunitySettings key={community.id} community={community} groups={data.groups} onUpdate={(patch) => change((d) => updateCommunity(d, community.id, patch), { all: true })} onDelete={removeCommunity} onExport={() => download(`community-${community.name.replace(/[^\p{L}\p{N}._-]+/gu, "-")}.json`, exportCommunity(whole, community.id, playoff.data), "application/json")} />}
          {canEdit && viewSection === "players" && (
            <div className="space-y-4">
          <PlayersPanel players={data.players ?? []} stats={playerStats} missing={missingPlayers} onSync={() => change((d) => syncPlayers(d))} onAdd={(n) => change((d) => addPlayer(d, n))} onRename={(id, n) => renameEverywhereNow((data.players ?? []).find((p) => p.id === id)?.name ?? "", n)} onDelete={(id) => change((d) => deleteSavedPlayer(d, id))} onExport={() => download("swiss-players.json", exportPlayersJson(data), "application/json")} onImport={(text) => { change((d) => importJson(d, text)); setNote({ kind: "ok", text: "Players imported (only names that were not on the list were added)." }); }} />
            </div>
          )}
        </div>
      )}


      {!oneDayTournament && group && !tournament && (
        <GroupView showAwards={canEdit} onApplyBonus={(entries) => change((d) => addAdjustment(d, group.id, { label: BONUS_LABEL, entries }))} onUndoBonus={(id) => change((d) => undoAdjustment(d, group.id, id))} onSkipDates={(list) => change((d) => setSkipDates(d, group.id, list))} canEdit={canEdit} onImportTournament={importTournamentSource} group={group} known={known} heroes={heroList} maps={MAPS} onAddMatch={(m) => change((d) => ensurePlayers(addMatch(d, group.id, m), [m.a, m.b]))} onUpdateMatch={(id, m) => change((d) => updateMatch(d, group.id, id, m))} onDeleteMatch={(id) => change((d) => deleteMatch(d, group.id, id))} onRenamePlayer={renameEverywhereNow} onUpdatePairing={(tid, pid, det) => {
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
