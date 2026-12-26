import { useMemo, useState } from "react";
import { MATCHUP_RATINGS, matchupRating } from "@/lib/matchupRating";
import { heroBarStyle } from "@/lib/heroColor";
import { heroPoolMatchups } from "@/lib/matchupExplorer";

const MIN_GAMES = 4; // fewer games than this is "Unknown" in the rating, so it counts as little data
const pct = (n) => `${n.toFixed(1)}%`;

function Row({ row }) {
  return (
    <li className="flex items-center gap-3 rounded-lg px-1 py-1.5 hover:bg-zinc-900">
      <img src={row.opponent.image} alt="" loading="lazy" className="size-11 shrink-0 rounded-full border border-zinc-700 object-cover" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate font-semibold">{row.opponent.name}</span>
          <span className="shrink-0 text-lg font-bold tabular-nums">{pct(row.rate)}</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-zinc-800" role="img" aria-label={`${pct(row.rate)} win rate over ${row.games} games`}>
          <div className="h-full rounded-full" style={{ ...heroBarStyle(row.opponent), width: `${Math.max(2, row.rate)}%` }} />
        </div>
        <p className="mt-0.5 text-xs text-zinc-500">{row.games} {row.games === 1 ? "game" : "games"}</p>
      </div>
    </li>
  );
}

/* Hero A alone: every opponent with data, grouped by rating (Counter, Favoured, … Nightmare). Results with too few games are tucked away behind a button. */
export default function HeroMatchupList({ hero, heroes, index }) {
  const [little, setLittle] = useState(false);
  const rows = useMemo(() => heroPoolMatchups(heroes, index, hero.slug, heroes.map((h) => h.slug)).filter((r) => r.games != null), [heroes, index, hero.slug]);
  const solid = rows.filter((r) => r.games >= MIN_GAMES), thin = rows.filter((r) => r.games < MIN_GAMES);
  const groups = MATCHUP_RATINGS.slice(0, 7).map((rating) => ({ rating, rows: solid.filter((r) => matchupRating(r.rate, r.games).label === rating.label) })).filter((g) => g.rows.length);
  return (
    <section className="space-y-5" aria-label={`${hero.name} matchups`}>
      <h3 className="text-center text-xl font-bold">{hero.name} matchups</h3>
      {groups.length > 0 && (
        <div className="relative space-y-5 pl-9">
          <span aria-hidden="true" className="absolute top-3 bottom-0 left-[7px] w-0.5 rounded-full bg-zinc-700" />
          {groups.map(({ rating, rows: list }) => (
            <div key={rating.label} className="space-y-1">
              <h4 className="relative flex items-center gap-2 text-base font-semibold">
                <span aria-hidden="true" className={`absolute top-1/2 -left-9 size-4 -translate-y-1/2 rounded-full border-2 bg-zinc-950 ${rating.color.split(" ").find((c) => c.startsWith("border-"))}`} />
                <span aria-hidden="true" className="absolute top-1/2 -left-5 h-0.5 w-4 -translate-y-1/2 bg-zinc-700" />
                <span className={`rounded border px-2 py-0.5 text-sm ${rating.color}`}>{rating.label}</span>
                <span className="text-xs font-normal text-zinc-500">{rating.range} · {list.length}</span>
              </h4>
              <ul>{list.map((r) => <Row key={r.opponent.slug} row={r} />)}</ul>
            </div>
          ))}
        </div>
      )}
      {!groups.length && <p className="text-sm text-zinc-400">No matchup with {MIN_GAMES}+ games recorded for this hero.</p>}
      {thin.length > 0 && (
        <div className="space-y-1">
          <button type="button" onClick={() => setLittle((v) => !v)} aria-expanded={little} className="cursor-pointer rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-amber-300 hover:bg-zinc-900">
            {little ? `Hide ${thin.length} with little data` : `Show ${thin.length} with little data`}
          </button>
          {little && (
            <>
              <p className="text-xs text-zinc-500">Fewer than {MIN_GAMES} games: the result is not reliable and has no rating.</p>
              <ul>{thin.map((r) => <Row key={r.opponent.slug} row={r} />)}</ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
