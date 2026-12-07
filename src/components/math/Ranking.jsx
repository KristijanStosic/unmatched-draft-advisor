/* Math mode: the full ranking, every hero with its points and, opened up, each matchup that makes them. */
export function pillColor(matchup, scoring, criteria) {
  if (matchup.wr == null) return "#52525b";
  if (scoring === "tiers") {
    const hit = [...criteria].sort((a, b) => b.threshold - a.threshold).find((c) => matchup.wr >= c.threshold);
    return hit?.color ?? "#52525b";
  }
  return matchup.pts > 0 ? "#199A17" : matchup.pts < 0 ? "#D20707" : "#52525b";
}

export default function Ranking({ scored, scoring, criteria, nameOf }) {
  return (
    <ol className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-950/60">
      {scored.map(({ hero, points, matchups }, i) => (
        <li key={hero} className="p-3">
          <details>
            <summary className="flex cursor-pointer items-baseline gap-3">
              <span className="w-7 text-right text-sm text-zinc-500">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{nameOf(hero)}</span>
              <span className="tabular-nums text-amber-300">{points.toFixed(2)}</span>
            </summary>
            <ul className="mt-2 flex flex-wrap gap-1.5 pl-10">
              {matchups.map((m) => (
                <li key={m.opp} className="rounded px-2 py-0.5 text-xs text-white" style={{ background: pillColor(m, scoring, criteria) }}
                  title={m.wr == null ? "no data" : `${m.wr.toFixed(1)}% over ${m.games ?? "?"} games`}>
                  {nameOf(m.opp)} {m.wr == null ? "—" : `${m.wr.toFixed(0)}%`} · {m.pts > 0 ? "+" : ""}{m.pts.toFixed(2)}
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ol>
  );
}
