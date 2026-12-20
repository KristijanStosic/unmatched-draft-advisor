import { useEffect, useMemo, useState } from "react";
import { usePersistedState } from "@/lib/usePersistedState";
import { byePlayers, byesSettled, pointsOf, standings } from "@/lib/swiss/engine";
import { canFinish, statusOf } from "@/lib/swiss/store";
import RoundsTab from "./RoundsTab";
import SettingsTab from "./SettingsTab";
import StandingsTable from "./StandingsTable";
import { BackLink, Btn, ConfirmButton, Tabs } from "./ui";

export default function TournamentView({ group, t: saved, onBack, onChange: onSave, onDelete, onImportTournament, heroes, maps }) {
  const [tab, setTab] = usePersistedState("swiss-tournament-tab", "rounds");
  const [upTo, setUpTo] = useState(null);
  // Everything done inside the tournament (rounds, results, settings) is a draft until "Save tournament" is clicked.
  // The draft is also kept in this browser, so a refresh does not lose it.
  const draftKey = `unmatched-swiss-draft-${saved.id}`;
  const [draft, setDraftState] = useState(() => { try { const r = JSON.parse(localStorage.getItem(draftKey)); return r?.id === saved.id ? r : null; } catch { return null; } });
  const t = draft ?? saved;
  const dirty = draft !== null;
  const keepDraft = (next) => { setDraftState(next); try { if (next) localStorage.setItem(draftKey, JSON.stringify(next)); else localStorage.removeItem(draftKey); } catch { /* storage blocked: the draft lives in memory only */ } };
  const onChange = (fn) => keepDraft(fn(t));
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const saveDraft = () => { const next = draft; onSave(() => next); keepDraft(null); };
  const shownRound = Math.min(upTo ?? t.rounds.length, t.rounds.length);
  const rows = useMemo(() => standings(t, shownRound), [t, shownRound]);
  const pendingByes = byePlayers(t).length > 0 && !byesSettled(t, shownRound);
  const heroName = (slug) => heroes.find((h) => h.slug === slug)?.name ?? slug;
  const mapName = (id) => maps.find((m) => m.id === id)?.name ?? id;

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <BackLink onClick={onBack}>{group.name}</BackLink>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-xl font-bold">{t.name}</h2>
        <span className={`rounded-full px-3 py-0.5 text-sm ${t.finished ? "bg-emerald-500/20 text-emerald-300" : "bg-zinc-800 text-zinc-300"}`}>{statusOf(t)}</span>
        {t.finished ? (
          <Btn type="button" className="ml-auto cursor-pointer" onClick={() => onChange((tour) => ({ ...tour, finished: false }))}>Reopen tournament</Btn>
        ) : (
          <ConfirmButton tone="amber" label="Finish tournament" confirmLabel="Click again to finish" className="ml-auto" disabled={!canFinish(t)}
            title={canFinish(t) ? "" : "Enter every result first"} onConfirm={() => { onChange((tour) => ({ ...tour, finished: true })); setTab("standings"); setUpTo(null); }} />
        )}
      </div>
      </div>
      {dirty && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          <span className="mr-auto">Not saved yet: results and changes in this tournament are only a draft (kept in this browser) until you save the tournament. They do not count in the group yet.</span>
          <Btn type="button" primary onClick={saveDraft}>Save tournament</Btn>
          <ConfirmButton label="Discard changes" confirmLabel="Click again: discard all unsaved changes" onConfirm={() => keepDraft(null)} />
        </div>
      )}
      <Tabs label="Tournament" value={tab} onChange={setTab} tabs={[["rounds", "Rounds"], ["standings", "Standings"], ["settings", "Players & settings"]]} />
      {tab === "rounds" && <RoundsTab t={t} onChange={onChange} heroes={heroes} maps={maps} />}
      {tab === "standings" && (
        <div className="space-y-3">
          {t.rounds.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-zinc-400">Standings after</span>
              {t.rounds.map((r, i) => (
                <Btn key={r.id} type="button" aria-pressed={shownRound === i + 1} selected={shownRound === i + 1} onClick={() => setUpTo(i + 1)}>{t.rounds[i].kind ? "Bye playoff" : `Round ${i + 1}`}</Btn>
              ))}
            </div>
          )}
          <StandingsTable rows={rows} tiebreakers={t.tiebreakers} />
          {rows.some((r) => r.tied) && <p className="text-sm text-zinc-400">A place with “=” is shared: those players are equal on points and every tie-breaker. Switch on more tie-breakers in Players &amp; settings to separate them.</p>}
          {pendingByes && <p className="text-sm text-amber-300/90">{t.usePlayoff === false ? "The bye rounds count as nothing for now: once the last round is played, each bye is worth the bye points and the final table is recalculated." : "The bye rounds count as nothing for now: the players who had a bye play each other after the last round, and the final table is recalculated with that result."}</p>}
          <p className="text-sm text-zinc-500">Only games with a result count. Win {pointsOf(t).win}, loss {pointsOf(t).loss}, bye {pointsOf(t).bye}.</p>
        </div>
      )}
      {tab === "settings" && <SettingsTab key={t.id} group={group} onImportTournament={onImportTournament} t={t} onChange={onChange} onDelete={onDelete} heroName={heroName} mapName={mapName} />}
    </div>
  );
}
