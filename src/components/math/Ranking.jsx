import HeroName from "@/components/HeroName";
import { ChevronRight } from "lucide-react";
import { pillColor } from "@/components/math/pillColor";

/* Math mode: the full ranking, every hero with its points and, opened up, each matchup that makes them. */
export default function Ranking({ scored, scoring, criteria, nameOf }) {
  return (
    <ol className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-950/60">
      {scored.map(({ hero, points, matchups }, i) => (
        <li key={hero} className="p-3">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-md transition-colors hover:bg-zinc-800/50 [&::-webkit-details-marker]:hidden">
              <span className="w-7 text-right text-sm text-zinc-500">{i + 1}</span>
              <HeroName slug={hero} name={nameOf(hero)} size={24} className="flex-1" nameClassName="font-semibold" />
              <span className="tabular-nums text-amber-300">{points.toFixed(2)}</span>
              <ChevronRight className="size-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-90" aria-hidden="true" />
            </summary>
            <ul className="mt-2 flex flex-wrap gap-1.5 pl-10">
              {matchups.map((m) => (
                <li key={m.opp} className="rounded px-2 py-0.5 text-xs text-white" style={{ background: pillColor(m, scoring, criteria) }}
                  title={m.wr == null ? "no data" : `${m.wr.toFixed(1)}% over ${m.games ?? "?"} games`}>
                  <HeroName slug={m.opp} name={nameOf(m.opp)} size={16} className="gap-1 align-middle" /> {m.wr == null ? "—" : `${m.wr.toFixed(0)}%`} · {m.pts > 0 ? "+" : ""}{m.pts.toFixed(2)}
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ol>
  );
}
