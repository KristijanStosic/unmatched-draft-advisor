import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { byePlayers, byesSettled, pointsOf, standings } from "@/lib/swiss/engine";
import { canFinish, statusOf } from "@/lib/swiss/store";
import RoundsTab from "./RoundsTab";
import SettingsTab from "./SettingsTab";
import StandingsTable from "./StandingsTable";
import { ConfirmButton, Tabs } from "./ui";

export default function TournamentView({ group, t, onBack, onChange, onDelete, heroes, maps }) {
  const [tab, setTab] = useState("rounds");
  const [upTo, setUpTo] = useState(null);
  const shownRound = Math.min(upTo ?? t.rounds.length, t.rounds.length);
  const rows = useMemo(() => standings(t, shownRound), [t, shownRound]);
  const pendingByes = byePlayers(t).length > 0 && !byesSettled(t, shownRound);
  const heroName = (slug) => heroes.find((h) => h.slug === slug)?.name ?? slug;
  const mapName = (id) => maps.find((m) => m.id === id)?.name ?? id;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" className="cursor-pointer" onClick={onBack}><ArrowLeft className="size-4" aria-hidden="true" /> {group.name}</Button>
        <h2 className="text-xl font-bold">{t.name}</h2>
        <span className={`rounded-full px-3 py-0.5 text-sm ${t.finished ? "bg-emerald-500/20 text-emerald-300" : "bg-zinc-800 text-zinc-300"}`}>{statusOf(t)}</span>
        {t.finished ? (
          <Button type="button" size="sm" className="ml-auto cursor-pointer" onClick={() => onChange((tour) => ({ ...tour, finished: false }))}>Reopen tournament</Button>
        ) : (
          <ConfirmButton tone="amber" label="Finish tournament" confirmLabel="Click again to finish" className="ml-auto" disabled={!canFinish(t)}
            title={canFinish(t) ? "" : "Enter every result first"} onConfirm={() => { onChange((tour) => ({ ...tour, finished: true })); setTab("standings"); setUpTo(null); }} />
        )}
      </div>
      <Tabs label="Tournament" value={tab} onChange={setTab} tabs={[["rounds", "Rounds"], ["standings", "Standings"], ["settings", "Players & settings"]]} />
      {tab === "rounds" && <RoundsTab t={t} onChange={onChange} heroes={heroes} maps={maps} />}
      {tab === "standings" && (
        <div className="space-y-3">
          {t.rounds.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-zinc-400">Standings after</span>
              {t.rounds.map((r, i) => (
                <Button key={r.id} type="button" size="sm" aria-pressed={shownRound === i + 1} variant={shownRound === i + 1 ? "outline" : "default"} className="cursor-pointer" onClick={() => setUpTo(i + 1)}>{t.rounds[i].kind ? "Bye playoff" : `Round ${i + 1}`}</Button>
              ))}
            </div>
          )}
          <StandingsTable rows={rows} tiebreakers={t.tiebreakers} />
          {rows.some((r) => r.tied) && <p className="text-sm text-zinc-400">A place with “=” is shared: those players are equal on points and every tie-breaker. Switch on more tie-breakers in Players &amp; settings to separate them.</p>}
          {pendingByes && <p className="text-sm text-amber-300/90">The bye rounds count as nothing for now: the players who had a bye play each other after the last round, and the final table is recalculated with that result.</p>}
          <p className="text-sm text-zinc-500">Only games with a result count. Win {pointsOf(t).win}, loss {pointsOf(t).loss}, bye {pointsOf(t).bye}.</p>
        </div>
      )}
      {tab === "settings" && <SettingsTab key={t.id} t={t} onChange={onChange} onDelete={onDelete} heroName={heroName} mapName={mapName} />}
    </div>
  );
}
