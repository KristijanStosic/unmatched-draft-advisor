import { TIEBREAKERS } from "@/lib/swiss/engine";

import { fmt } from "@/components/swiss/uiHelpers";
const show = (key, v) => (TIEBREAKERS[key].percent ? `${(v * 100).toFixed(1)}%` : fmt(v));

const th = "px-2 py-2 text-left font-medium text-zinc-400";
const td = "px-2 py-2";

/* Standings of one tournament, with the tie-breakers in the tournament's order. */
export default function StandingsTable({ rows, tiebreakers }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800">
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
  );
}
