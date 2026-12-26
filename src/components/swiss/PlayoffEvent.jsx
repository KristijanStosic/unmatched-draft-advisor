import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { usePersistedState } from "@/lib/usePersistedState";
import * as K from "@/lib/swiss/knockout";
import { importEventInto, importStage, updateEventIn, deleteEventIn } from "@/lib/swiss/playoffStore";
import PlayoffOverview from "./PlayoffOverview";
import PlayInView from "./PlayInView";
import PlayoffBracket from "./PlayoffBracket";
import RoundDates from "./RoundDates";
import PlayoffResult from "./PlayoffResult";
import PlayoffMatchDialog from "./PlayoffMatchDialog";
import PlayoffSettings from "./PlayoffSettings";
import { Btn, ConfirmButton, Message, Tabs } from "./ui";

/* One event: the play-in, the play-off and (for the admin) the settings. `edit(fn)` changes the data (a draft until it is saved). */
export default function PlayoffEvent({ event, canEdit, edit, tablesOf, heroes, maps, onBack, requirement }) {
  const [tab, setTab] = usePersistedState("swiss-playoff-tab", "overview");
  const [open, setOpen] = useState(null); // { kind, id } of the match in the dialog
  const [notes, setNotes] = useState([]);
  const [error, setError] = useState("");
  const result = useMemo(() => (event.playoff ? K.finalResult(event.playoff) : null), [event.playoff]);
  const shownTab = (!canEdit && tab === "settings") || (tab === "result" && !result) ? "playin" : tab;

  const playin = useMemo(() => (event.playin ? K.resolve(event.playin) : null), [event.playin]);
  const playoff = useMemo(() => (event.playoff ? K.resolve(event.playoff) : null), [event.playoff]);
  const places = useMemo(() => (event.playin ? K.playInPlaces(event.playin) : null), [event.playin]);
  const champion = event.playoff ? K.champion(event.playoff) : null;
  const lineupOk = K.lineupConfirmed(event), playinOk = K.playInConfirmed(event);
  const blocked = requirement && !requirement.ok; // the community wants more tournaments before the play-in / play-off may start
  const playinDone = event.playin ? K.isComplete(event.playin) : false;
  const openMatch = open ? (open.kind === "playin" ? playin : playoff)?.flatMap((r) => r.matches).find((m) => m.id === open.id) ?? null : null;

  const change = (fn) => edit((d) => updateEventIn(d, event.id, fn));
  const withNotes = (fn) => { const found = fn(event); setNotes(found.notes ?? []); change((e) => fn(e).event); };
  const guard = (fn) => { try { fn(); setError(""); } catch (e) { setError(e.message); } };

  const startPlayIn = () => guard(() => { K.startPlayIn(event); change((e) => K.startPlayIn(e)); setTab("playin"); });
  const startPlayOff = () => guard(() => { K.startPlayOff(event); change((e) => K.startPlayOff(e)); setTab("playoff"); });
  const drop = (kind) => { change((e) => K.deleteStage(e, kind)); setOpen(null); };

  const onGames = (games) => {
    const stage = K.eventStage(event, open.kind);
    const r = K.setGames(stage, open.id, games);
    setNotes(r.cleared ? [`${r.cleared} later match${r.cleared > 1 ? "es were" : " was"} cleared because the players changed.`] : []);
    change((e) => { const n = K.withStage(e, open.kind, K.setGames(K.eventStage(e, open.kind), open.id, games).stage); return open.kind === "playin" ? K.confirmPlayInResult(n, false) : n; });
  };
  const onHeroes = (side, list) => change((e) => K.withStage(e, open.kind, K.setHeroes(K.eventStage(e, open.kind), open.id, side, list).stage));
  const onOpen = (kind) => (id) => {
    setOpen({ kind, id });
    if (!canEdit) return;
    // a player usually brings the same heroes again: fill them in from his previous match (he can change them)
    const stage = K.eventStage(event, kind);
    const m = K.matchesOf(stage).find((x) => x.id === id);
    if (!m?.ready || m.heroes.a.length || m.heroes.b.length || m.games.length) return;
    const a = K.previousHeroes(stage, id, "a"), b = K.previousHeroes(stage, id, "b");
    if (a.length) onHeroesFor(kind, id, "a", a);
    if (b.length) onHeroesFor(kind, id, "b", b);
  };
  const onHeroesFor = (kind, id, side, list) => change((e) => K.withStage(e, kind, K.setHeroes(K.eventStage(e, kind), id, side, list).stage));

  const tabs = [["overview", "Overview"], ["playin", "Play-in"], ["playoff", "Play-off"], ...(result ? [["result", "Final result"]] : []), ...(canEdit ? [["settings", "Settings"]] : [])];
  const status = !event.playin && !event.playoff && !lineupOk ? "Line-up not confirmed" : champion ? `Champion: ${champion.name}` : event.playoff ? "Play-off in progress" : event.playin ? (playinDone ? (playinOk ? "Play-in confirmed" : "Play-in finished")  : "Play-in in progress") : "Not started";

  return (
    <div className="mt-8 space-y-5 rounded-2xl border border-amber-400/25 bg-zinc-950/40 p-4 sm:p-5">
      <Btn type="button" onClick={onBack} className="gap-1.5"><ArrowLeft className="size-4" aria-hidden="true" /> All play-in / play-off events</Btn>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-xl font-bold">{event.name}</h2>
        <span className="rounded-full bg-zinc-800 px-3 py-0.5 text-sm text-zinc-300">{status}</span>
        <span className="text-sm text-zinc-500">{event.groups.map((g) => g.name).join(" · ")}</span>
      </div>
      <Message>{error}</Message>
      <Tabs label="Play-in and play-off" value={shownTab} onChange={setTab} tabs={tabs} />

      {shownTab === "overview" && (
        <PlayoffOverview event={event} canEdit={canEdit} confirmed={lineupOk} locked={!!event.playin || !!event.playoff}
          onConfirm={() => change((e) => K.confirmLineup(e, true))} onUndo={() => change((e) => K.confirmLineup(e, false))}
          onPlayIn={(gi, on) => change((e) => { const g = [0, 1].map((i) => K.hasPlayIn(e.settings, i)); g[gi] = on; return K.updateSettings(e, { playInGroups: g, playIn: g.some(Boolean) }).event; })}
          onNext={() => setTab(event.settings.playIn ? "playin" : "playoff")} />
      )}

      {shownTab === "playin" && (
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">
            {event.settings.playIn
              ? `Places ${K.playInFrom(event.settings)}–${K.playInFrom(event.settings) + 3} of ${event.groups.map((g, i) => K.hasPlayIn(event.settings, i) ? K.tagOf(event, i) : null).filter(Boolean).join(" and ")} play for the last 2 play-off spots of their group. Every match is first to ${event.settings.playInWin} won games. These games do not count in the overall standings.`
              : "The play-in is switched off for this event (Settings)."}
          </p>
          {event.settings.playIn && !event.playin && (
            canEdit ? <div className="flex flex-wrap items-center gap-3"><Btn type="button" primary disabled={blocked || !lineupOk} onClick={startPlayIn}>Start the play-in</Btn><span className={`text-sm ${blocked || !lineupOk ? "text-amber-300" : "text-zinc-500"}`}>{blocked ? requirement.text : !lineupOk ? "Confirm the line-up in the Overview tab first." : "The players are the ones confirmed in the Overview tab."}</span></div>
              : <p className="text-zinc-400">The play-in has not started yet.</p>
          )}
          {canEdit && event.playin && playinDone && !event.playoff && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
              {playinOk
                ? <><span>✓ The play-in result is confirmed. The play-off can start.</span><Btn type="button" primary className="ml-auto" onClick={() => setTab("playoff")}>Next: Play-off →</Btn><Btn type="button" variant="ghost" onClick={() => change((e) => K.confirmPlayInResult(e, false))}>Undo confirmation</Btn></>
                : <><span>The play-in is played. Check the result, then confirm it to unlock the play-off.</span><Btn type="button" primary className="ml-auto" onClick={() => change((e) => K.confirmPlayInResult(e, true))}>✓ Confirm the play-in result</Btn></>}
            </div>
          )}
          {event.playin && <RoundDates rounds={playin} canEdit={canEdit} groups={[0, 1].filter((gi) => K.hasPlayIn(event.settings, gi)).map((gi) => ({ gi, tag: K.tagOf(event, gi) }))} onChange={(i, d, gi) => change((e) => K.withStage(e, "playin", K.setRoundDate(e.playin, i, d, gi)))} />}
          {event.playin && <PlayInView event={event} rounds={playin} places={places} onOpen={onOpen("playin")} canEdit={canEdit} />}
          {canEdit && event.playin && <ConfirmButton label="Delete play-in" confirmLabel="Click again: delete the play-in (and the play-off)" onConfirm={() => drop("playin")} />}
        </div>
      )}

      {shownTab === "playoff" && (
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">{event.settings.bracketSize} players, {K.quotaOf(event.settings)} from each group. Every match is first to {event.settings.playOffWin} won games (up to {K.maxGames(event.settings.playOffWin)}), the final first to {event.settings.finalWin}. The number in front of a name is the place in his group.</p>
          {!event.playoff && (
            canEdit ? (
              <div className="flex flex-wrap items-center gap-3">
                <Btn type="button" primary disabled={event.settings.playIn ? !playinOk : (blocked || !lineupOk)} onClick={startPlayOff}>Start the play-off</Btn>
                {event.settings.playIn && !playinOk && <span className="text-sm text-zinc-500">{!event.playin ? "Confirm the line-up and play the play-in first." : !playinDone ? "Finish the play-in first." : "Confirm the play-in result first."}</span>}
                {!event.settings.playIn && !lineupOk && <span className="text-sm text-amber-300">Confirm the line-up in the Overview tab first.</span>}
                {!event.settings.playIn && blocked && <span className="text-sm text-amber-300">{requirement.text}</span>}
              </div>
            ) : <p className="text-zinc-400">The play-off has not started yet.</p>
          )}
          {event.playoff && <RoundDates rounds={playoff} canEdit={canEdit} onChange={(i, d) => change((e) => K.withStage(e, "playoff", K.setRoundDate(e.playoff, i, d)))} />}
          {event.playoff && <PlayoffBracket event={event} rounds={playoff} onOpen={onOpen("playoff")} canEdit={canEdit} champion={champion} />}
          {canEdit && event.playoff && <ConfirmButton label="Delete play-off" confirmLabel="Click again: delete the play-off" onConfirm={() => drop("playoff")} />}
        </div>
      )}

      {shownTab === "result" && result && (
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">The play-off is finished. The players who went out in the same round share their places.</p>
          <PlayoffResult event={event} result={result} />
        </div>
      )}

      {shownTab === "settings" && canEdit && (
        <PlayoffSettings event={event} notes={notes}
          onSettings={(patch) => { setNotes(K.updateSettings(event, patch).notes); change((e) => K.updateSettings(e, patch).event); }}
          onTag={(gi, tag) => change((e) => K.setGroupTag(e, gi, tag))} onName={(name) => change((e) => K.renameEvent(e, name))}
          onMove={(id, gi, place) => withNotes((e) => K.movePlayer(e, id, gi, place))} onRename={(id, name) => { K.renamePlayer(event, id, name); change((e) => K.renamePlayer(e, id, name)); }}
          onRemove={(id) => withNotes((e) => K.removePlayer(e, id))} onAdd={(name, gi) => { K.addPlayer(event, { name, group: gi }); withNotes((e) => K.addPlayer(e, { name, group: gi })); }}
          onReset={() => withNotes((e) => K.resetPlayers(e, tablesOf(e)))}
          onImportEvent={(text) => { const next = importEventInto(event, text); change(() => next); }}
          onImportStage={(kind, text) => { const next = importStage(event, text, kind); change(() => next); }}
          onDelete={() => { edit((d) => deleteEventIn(d, event.id)); onBack(); }} />
      )}

      <PlayoffMatchDialog event={event} m={openMatch} heroes={heroes} maps={maps} canEdit={canEdit} onClose={() => setOpen(null)} onGames={onGames} onHeroes={onHeroes} />
    </div>
  );
}
