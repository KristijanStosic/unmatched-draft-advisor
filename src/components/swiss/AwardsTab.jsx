import { useMemo, useState } from "react";
import { BONUS_LABEL, BONUS_WINS, RECORDS, bonusOverview, gameDays, recordOverview, withBonusRanking } from "@/lib/swiss/awards";
import { fmt } from "@/components/swiss/uiHelpers";
import { Btn, ConfirmButton, Panel } from "./ui";
import { fmtDate } from "./format";

const th = "px-2 py-2 text-left font-medium";
const num = "px-2 py-2 tabular-nums";

const PlayerName = ({ name, onPlayer }) => (onPlayer
  ? <button type="button" onClick={() => onPlayer(name)} className="cursor-pointer break-words text-left font-semibold underline decoration-zinc-600 underline-offset-4">{name}</button>
  : <span className="font-semibold">{name}</span>);

/* Admin only. The table is a preview; the overall standings change only when the admin confirms the bonus, and that can be undone. */
export default function AwardsTab({ group, onPlayer, onSkipDates, onApplyBonus, onUndoBonus }) {
  const [withBonus, setWithBonus] = useState(false);
  const overview = useMemo(() => bonusOverview(group), [group]);
  const records = useMemo(() => recordOverview(group), [group]);
  const days = useMemo(() => gameDays(group), [group]);
  const toggleDay = (date, counts) => onSkipDates?.(counts ? (group.skipDates ?? []).filter((d) => d !== date) : [...(group.skipDates ?? []), date]);
  const rows = withBonus ? withBonusRanking(overview.rows) : overview.rows;
  const anyBonus = overview.rows.some((r) => r.pending > 0);
  const pending = overview.rows.filter((r) => r.pending > 0);
  const pendingSum = pending.reduce((n, r) => n + r.pending, 0);
  const given = (group.adjustments ?? []).filter((a) => a.label === BONUS_LABEL);
  const anyApplied = overview.rows.some((r) => r.applied > 0);
  const hasOther = records.some((r) => r.other > 0);
  return (
    <div className="space-y-6">
      <Panel className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h3 className="text-lg font-semibold">Points{withBonus ? " with no-show bonus" : ""}</h3>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-200">
            <input type="checkbox" className="size-4" checked={withBonus} onChange={(e) => setWithBonus(e.target.checked)} />
            Add the no-show bonus
          </label>
        </div>
        <p className="text-sm text-zinc-400">
          A player who missed at least one tournament of this group gets 1 extra point for every {BONUS_WINS} wins he has. The table below is a preview: the overall standings change only after you confirm the bonus, and you can undo it.
          {" "}Games entered outside tournaments count as one tournament per date (see below). {overview.tournaments === 0 && "There is no tournament yet, so nobody has missed one."}
        </p>
        {withBonus && onApplyBonus && pending.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
            <span className="mr-auto">{pending.length} {pending.length === 1 ? "player gets" : "players get"} +{pendingSum} points in total ({pending.map((r) => `${r.name} +${r.pending}`).join(", ")}). Confirm to add them to the overall standings of this group.</span>
            <ConfirmButton tone="amber" label="Confirm: add to overall standings" confirmLabel="Click again to add the points" onConfirm={() => onApplyBonus(pending.map((r) => ({ name: r.name, points: r.pending })))} />
          </div>
        )}
        {!rows.length ? <p className="text-zinc-400">No players yet.</p> : (
          <div className="overflow-x-auto rounded-xl border border-zinc-800">
            <table className="w-full min-w-[34rem] text-sm">
              <thead className="border-b border-zinc-800 bg-zinc-900/80 text-zinc-400">
                <tr><th className={th}>#</th><th className={th}>Player</th><th className={th} title="Points of the overall standings">Points</th><th className={th}>Wins</th>
                  <th className={th} title="Tournaments of the group he played in">Played</th><th className={th} title="Tournaments of the group he missed">Missed</th><th className={th} title="One mark per tournament of the group: filled = played, empty amber = missed">Attendance</th>
                  {withBonus && <><th className={th} title={`1 point per ${BONUS_WINS} wins, only if he missed a tournament`}>{anyApplied ? "To add" : "Bonus"}</th><th className={th}>Total</th></>}</tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name} className="border-b border-zinc-800/70 last:border-0">
                    <td className={`${num} text-zinc-400`}>{r.rank}{r.tied ? "=" : ""}</td>
                    <td className="px-2 py-2"><PlayerName name={r.name} onPlayer={onPlayer} />{r.missed > 0 && <span className="ml-2 rounded bg-amber-400/15 px-1.5 py-0.5 text-xs font-semibold text-amber-300" title={`Missed ${r.missed} of ${overview.tournaments} tournaments`}>missed {r.missed}</span>}</td>
                    <td className={`${num} ${withBonus ? "" : "font-bold text-amber-300"}`}>{fmt(r.points)}</td>
                    <td className={num}>{r.wins}</td>
                    <td className={num}>{r.played}</td>
                    <td className={`${num} ${r.missed ? "text-amber-200" : "text-zinc-500"}`}>{r.missed}</td>
                    <td className="px-2 py-2"><span className="flex items-center gap-1">{r.present.map((here, i) => (
                      <span key={i} title={`${overview.names[i]}: ${here ? "played" : "missed"}`} aria-label={`${overview.names[i]}: ${here ? "played" : "missed"}`}
                        className={`inline-block size-3 rounded-full ${here ? "bg-emerald-400" : "border-2 border-amber-400 bg-transparent"}`} />
                    ))}</span></td>
                    {withBonus && <><td className={`${num} ${r.pending ? "font-semibold text-emerald-300" : "text-zinc-500"}`}>{r.pending ? `+${r.pending}` : "0"}{r.applied > 0 && <span className="ml-1 text-xs font-normal text-zinc-400" title="Already added to the overall standings">(+{r.applied} added)</span>}</td><td className={`${num} font-bold text-amber-300`}>{fmt(r.total)}</td></>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {given.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-zinc-300">Added to the overall standings</h4>
            <ul className="space-y-1.5">
              {given.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-sm">
                  <span className="font-semibold text-emerald-300">+{a.entries.reduce((n, e) => n + e.points, 0)}</span>
                  <span className="min-w-0 flex-1 text-zinc-300">{a.entries.map((e) => `${e.name} +${e.points}`).join(", ")}</span>
                  <span className="text-xs text-zinc-500">{a.createdAt ? fmtDate(a.createdAt.slice(0, 10)) : ""}</span>
                  {onUndoBonus && <ConfirmButton label="Undo" confirmLabel="Click again to take these points off" onConfirm={() => onUndoBonus(a.id)} />}
                </li>
              ))}
            </ul>
          </div>
        )}
        {withBonus && !anyBonus && rows.length > 0 && <p className="text-sm text-zinc-500">Nobody has a bonus left to add: it needs a missed tournament and at least {BONUS_WINS} wins.</p>}
      </Panel>

      {days.length > 0 && (
        <Panel className="space-y-3">
          <h3 className="text-lg font-semibold">Tournament days from games</h3>
          <p className="text-sm text-zinc-400">Tournaments that were entered only as games: all games with the same date are one tournament, and whoever played that day was there. Untick a date that was not a tournament (casual games) so nobody is marked as missing it.</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {days.map((d) => (
              <li key={d.date} className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${d.skipped ? "border-zinc-800 bg-zinc-950/40 text-zinc-500" : "border-zinc-700 bg-zinc-950/70"}`}>
                <input id={`day-${d.date}`} type="checkbox" className="size-4 shrink-0" checked={!d.skipped} disabled={!onSkipDates} onChange={(e) => toggleDay(d.date, e.target.checked)} />
                <label htmlFor={`day-${d.date}`} className="min-w-0 flex-1 cursor-pointer text-sm">
                  <span className="font-semibold text-zinc-100">{d.name}</span>
                  <span className="ml-2 text-zinc-400">{d.games.length} {d.games.length === 1 ? "game" : "games"} · {d.players.size} players</span>
                </label>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel className="space-y-3">
        <h3 className="text-lg font-semibold">Tournament results</h3>
        <p className="text-sm text-zinc-400">How many tournaments each player finished with 4-0, 3-1, 2-2, 1-3 and 0-4 (wins-losses). It follows the data as you enter results.</p>
        {!records.length ? <p className="text-zinc-400">No finished games in the tournaments yet.</p> : (
          <div className="overflow-x-auto rounded-xl border border-zinc-800">
            <table className="w-full min-w-[26rem] text-sm">
              <thead className="border-b border-zinc-800 bg-zinc-900/80 text-zinc-400">
                <tr><th className={th}>Player</th>{RECORDS.map((k) => <th key={k} className={th}>{k}</th>)}{hasOther && <th className={th} title="Another number of games, e.g. with a playoff">Other</th>}<th className={th}>Tournaments</th></tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.name} className="border-b border-zinc-800/70 last:border-0">
                    <td className="px-2 py-2"><PlayerName name={r.name} onPlayer={onPlayer} /></td>
                    {RECORDS.map((k) => <td key={k} className={`${num} ${r.counts[k] ? "font-semibold text-zinc-100" : "text-zinc-600"}`}>{r.counts[k]}</td>)}
                    {hasOther && <td className={`${num} ${r.other ? "text-zinc-200" : "text-zinc-600"}`} title={r.others.join(", ")}>{r.other}</td>}
                    <td className={`${num} text-zinc-400`}>{r.tournaments}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
