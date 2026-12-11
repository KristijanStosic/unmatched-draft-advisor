import { TIEBREAKERS } from "@/lib/swiss/engine";

import { fmt } from "@/components/swiss/uiHelpers";
const show = (key, v) => (TIEBREAKERS[key].percent ? `${(v * 100).toFixed(1)}%` : fmt(v));

const th = "px-2 py-2 text-left font-medium text-zinc-400";
const td = "px-2 py-2";

/* Standings of one tournament, with the tie-breakers in the tournament's order. */
export default function StandingsTable({ rows, tiebreakers }) {
  return (
    <>
    <ol className="space-y-2 md:hidden">
      {rows.map((r) => (
        <li key={r.id} className={`rounded-xl border border-zinc-800 p-3 ${r.rank === 1 && r.games.length + r.byes > 0 ? "bg-amber-400/10" : "bg-zinc-900"}`}>
          <div className="flex items-center gap-3">
            <span className="w-8 text-lg font-bold tabular-nums text-zinc-300">{r.rank}{r.tied ? "=" : ""}</span>
            <span className="min-w-0 flex-1 break-words text-base font-semibold">{r.name}</span>
            <span className="text-xl font-bold tabular-nums text-amber-300">{fmt(r.points)}<span className="ml-1 text-xs font-normal text-zinc-500">pts</span></span>
          </div>
          <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1.5 text-sm">
            <div title="Wins - losses (byes)"><dt className="text-xs text-zinc-500">W-L</dt><dd className="tabular-nums text-zinc-200">{r.wins}-{r.losses}{r.byes ? ` (+${r.byes} bye)` : ""}</dd></div>
            {tiebreakers.map((key) => <div key={key} title={TIEBREAKERS[key].help}><dt className="text-xs text-zinc-500">{TIEBREAKERS[key].label}</dt><dd className="tabular-nums text-zinc-200">{show(key, r.values[key])}</dd></div>)}
          </dl>
        </li>
      ))}
    </ol>
    <div className="hidden overflow-x-auto rounded-xl border border-zinc-800 md:block">
      <table className="w-full min-w-136 text-sm">
        <thead className="border-b border-zinc-800 bg-zinc-900/80">
          <tr>
            <th className={th}>#</th><th className={th}>Player</th><th className={th}>Pts</th><th className={th} title="Wins - losses (byes)">W-L</th>
            {tiebreakers.map((key) => <th key={key} className={th} title={TIEBREAKERS[key].help}>{TIEBREAKERS[key].label}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800">
          {rows.map((r) => (
            <tr key={r.id} className={r.rank === 1 && r.games.length + r.byes > 0 ? "bg-amber-400/10" : ""}>
              <td className={`${td} tabular-nums text-zinc-300`}>{r.rank}{r.tied ? "=" : ""}</td>
              <td className={`${td} font-semibold`}>
                {r.name}
              </td>
              <td className={`${td} font-bold text-amber-300 tabular-nums`}>{fmt(r.points)}</td>
              <td className={`${td} tabular-nums text-zinc-300`}>{r.wins}-{r.losses}{r.byes ? ` (+${r.byes} bye)` : ""}</td>
              {tiebreakers.map((key) => <td key={key} className={`${td} tabular-nums text-zinc-300`}>{show(key, r.values[key])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
