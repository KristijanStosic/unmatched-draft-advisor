import { tagOf, hasPlayIn, matchDate } from "@/lib/swiss/knockout";
import { MatchBox } from "./PlayoffBracket";
import { fmtDate } from "./format";

/* The play-in of both groups: per group two matches in the first round and the decider for the second spot. */
export default function PlayInView({ event, rounds, places, onOpen, canEdit }) {
  const from = event.playin.from;
  const all = rounds.flatMap((r) => r.matches);
  const dateOf = new Map(rounds.flatMap((r) => r.matches.map((m) => [m.id, matchDate(r, m)])));
  const label = (m) => (m.tag === "top" ? `Places ${from} vs ${from + 1}` : m.tag === "low" ? `Places ${from + 2} vs ${from + 3}` : `Decider · place ${from + 1}`) + (dateOf.get(m.id) ? ` · ${fmtDate(dateOf.get(m.id))}` : "");
  return (
    <div className="space-y-6">
      {[0, 1].filter((gi) => hasPlayIn(event.settings, gi)).map((gi) => {
        const mine = all.filter((m) => m.group === gi);
        const top = mine.find((m) => m.tag === "top"), low = mine.find((m) => m.tag === "low"), decider = mine.find((m) => m.tag === "decider");
        const name = (p) => p?.name ?? "to be decided";
        return (
          <section key={gi} className="space-y-2">
            <h4 className="flex flex-wrap items-baseline gap-x-3 font-semibold">
              <span className={`rounded px-2 py-0.5 text-sm text-white ${gi === 0 ? "bg-sky-600" : "bg-[#c25b6e]"}`}>{tagOf(event, gi)}</span>
              <span className="text-sm font-normal text-zinc-400">Place {from}: <b className={places[gi][from] ? "text-emerald-300" : "text-zinc-500"}>{name(places[gi][from])}</b> · Place {from + 1}: <b className={places[gi][from + 1] ? "text-emerald-300" : "text-zinc-500"}>{name(places[gi][from + 1])}</b></span>
            </h4>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4 overflow-x-auto pb-2">
              <div className="flex flex-col gap-3">
                <MatchBox m={top} event={event} label={label(top)} onOpen={onOpen} canEdit={canEdit} />
                <MatchBox m={low} event={event} label={label(low)} onOpen={onOpen} canEdit={canEdit} />
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden w-10 border-t border-dashed border-zinc-600 sm:block" aria-hidden="true" />
                <MatchBox m={decider} event={event} label={label(decider)} onOpen={onOpen} canEdit={canEdit} />
              </div>
              <p className="max-w-56 text-xs text-zinc-500">The winner of the first match keeps place {from}. The loser plays the winner of the second match for place {from + 1}. The loser of the second match is out.</p>
            </div>
          </section>
        );
      })}
    </div>
  );
}
