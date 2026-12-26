import { tagOf } from "@/lib/swiss/knockout";

/* The end of a play-off: the podium (1st in the middle on top, 2nd on the left a bit lower, 3rd on the right lower) and everybody else below, by the round they went out in. */

const SEED = ["bg-sky-600", "bg-[#c25b6e]"];
const ordinal = (n) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

function Name({ p, event, className = "" }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <span className={`flex size-5 shrink-0 items-center justify-center rounded text-[11px] font-bold text-white ${SEED[p.group]}`} title={`Place ${p.place} of ${tagOf(event, p.group)}`}>{p.place}</span>
      <span className="truncate font-semibold">{p.name}</span>
      <span className="text-xs text-zinc-400">({tagOf(event, p.group)})</span>
    </span>
  );
}

function Step({ p, event, place, icon, tone, lift }) {
  if (!p) return <div />;
  return (
    <div className={`flex flex-col items-center ${lift}`}>
      <span className={place === 1 ? "text-6xl" : "text-4xl"} aria-hidden="true">{icon}</span>
      <div className={`mt-2 w-full max-w-60 rounded-xl border px-3 py-3 text-center ${tone}`}>
        <div className="text-xs font-bold tracking-widest uppercase">{ordinal(place)} place</div>
        <div className={`mt-1 flex justify-center ${place === 1 ? "text-xl" : "text-lg"}`}><Name p={p} event={event} /></div>
      </div>
    </div>
  );
}

export default function PlayoffResult({ event, result }) {
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-3 items-start gap-3 sm:gap-6">
        <Step p={result.second} event={event} place={2} icon="🥈" tone="border-zinc-300/50 bg-zinc-300/10 text-zinc-100" lift="mt-12" />
        <Step p={result.first} event={event} place={1} icon="🏆" tone="border-amber-400 bg-amber-400/15 text-amber-100" lift="" />
        <Step p={result.third} event={event} place={3} icon="🥉" tone="border-orange-400/60 bg-orange-400/10 text-orange-100" lift="mt-20" />
      </div>
      <div className="space-y-4">
        {result.fourth && (
          <section className="space-y-2">
            <h4 className="text-sm font-semibold text-zinc-300">4th place</h4>
            <ul className="flex flex-wrap gap-2"><li className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm"><Name p={result.fourth} event={event} /></li></ul>
          </section>
        )}
        {result.rest.map((group) => (
          <section key={group.from} className="space-y-2">
            <h4 className="text-sm font-semibold text-zinc-300">{ordinal(group.from)}–{ordinal(group.to)} place <span className="font-normal text-zinc-500">· went out in the {group.name.toLowerCase()}</span></h4>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {group.players.map((p) => <li key={p.pid || p.name} className="rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-sm"><Name p={p} event={event} /></li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
