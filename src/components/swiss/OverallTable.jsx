import { GROUP_COLUMNS, groupColumns, groupTiebreakers } from "@/lib/swiss/store";

import { fmt } from "@/components/swiss/uiHelpers";
const PERCENT = new Set(["winPct", "omw"]);
const cell = (key, r) => {
  if (key === "wl") return `${r.wins}-${r.losses}`;
  if (key === "points") return fmt(r.points);
  if (key === "games") return r.games;
  const v = r.values[key];
  return PERCENT.has(key) ? `${(v * 100).toFixed(1)}%` : fmt(v);
};

/* The overall (final) standings of a group: `rows` come from groupStandings, the columns from the group's settings. */
export default function OverallTable({ group, rows, onPlayer }) {
  const shown = Object.keys(GROUP_COLUMNS).filter((k) => groupColumns(group).includes(k) || groupTiebreakers(group).includes(k)); // a tie-breaker that ranks is always shown, so the order can be read from the table
  if (!rows.length) return <p className="text-zinc-400">Standings appear once a tournament in this group has a round, or a game is recorded.</p>;
  return (
    <div className="space-y-2">
      <ol className="space-y-2 md:hidden">
        {rows.map((r) => (
          <li key={r.name} className={`rounded-xl border border-zinc-800 p-3 ${r.rank === 1 ? "bg-amber-400/10" : "bg-zinc-900"}`}>
            <div className="flex items-center gap-3">
              <span className="w-8 text-lg font-bold tabular-nums text-zinc-300">{r.rank}{r.tied ? "=" : ""}</span>
              <span className="min-w-0 flex-1 text-base font-semibold">
                {onPlayer ? <button type="button" onClick={() => onPlayer(r.name)} className="cursor-pointer break-words text-left underline decoration-zinc-600 underline-offset-4">{r.name}</button> : r.name}
              </span>
              {shown.includes("points") && <span className="text-xl font-bold tabular-nums text-amber-300">{cell("points", r)}<span className="ml-1 text-xs font-normal text-zinc-500">pts</span></span>}
            </div>
            <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1.5 text-sm">
              {shown.filter((k) => k !== "points").map((k) => (
                <div key={k} title={GROUP_COLUMNS[k].help}><dt className="text-xs text-zinc-500">{GROUP_COLUMNS[k].label}</dt><dd className="tabular-nums text-zinc-200">{cell(k, r)}</dd></div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
      <div className="hidden overflow-x-auto rounded-xl border border-zinc-800 md:block">
        <table className="w-full min-w-[20rem] text-sm">
          <thead className="border-b border-zinc-800 bg-zinc-900/80 text-zinc-400">
            <tr>{[["#", ""], ["Player", ""], ...shown.map((k) => [GROUP_COLUMNS[k].label, GROUP_COLUMNS[k].help])].map(([h, help]) => <th key={h} title={help} className="px-2 py-2 text-left font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {rows.map((r) => (
              <tr key={r.name} className={r.rank === 1 ? "bg-amber-400/10" : ""}>
                <td className="px-2 py-2 tabular-nums text-zinc-300">{r.rank}{r.tied ? "=" : ""}</td>
                <td className="px-2 py-2 font-semibold">{onPlayer ? <button type="button" onClick={() => onPlayer(r.name)} title="Show all games of this player" className="cursor-pointer text-left underline decoration-zinc-600 decoration-dotted underline-offset-4 hover:text-amber-200 hover:decoration-amber-400">{r.name}</button> : r.name}</td>
                {shown.map((k) => <td key={k} className={`px-2 py-2 tabular-nums ${k === "points" ? "font-bold text-amber-300" : "text-zinc-300"}`}>{cell(k, r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-zinc-500">Points and games add up over all tournaments that have started and all games recorded outside tournaments. Equal points are separated by the tie-breakers; a place with “=” is shared. Players are matched by name. Click a player to see all their games.</p>
    </div>
  );
}
