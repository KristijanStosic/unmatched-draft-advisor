import { tagOf } from "@/lib/swiss/knockout";
import { fmtDate } from "./format";

/* Boxes of matches and the mirrored bracket of the play-off. Everything is worked out by `resolve` of the engine; this only draws it. */

const SEED = ["bg-sky-600 text-white", "bg-[#c25b6e] text-white"]; // group 0 blue, group 1 red, like the printed bracket
const SEED_DIM = ["bg-sky-900/60 text-sky-300/70", "bg-rose-900/60 text-rose-300/70"];

function Row({ player, event, score, won, lost, started }) {
  if (!player) return <div className="flex h-8 items-center gap-2 bg-zinc-900/60 px-2 text-sm text-zinc-500"><span className="size-5 shrink-0 rounded bg-zinc-800" aria-hidden="true" />To be decided</div>;
  return (
    <div className={`flex h-8 items-center gap-2 px-2 text-sm ${won ? "bg-emerald-500/20" : "bg-zinc-800/80"}`}>
      <span className={`flex size-5 shrink-0 items-center justify-center rounded text-[11px] font-bold ${lost ? SEED_DIM[player.group] : SEED[player.group]}`} title={`Place ${player.place} of ${tagOf(event, player.group)}`}>{player.place}</span>
      <span className={`min-w-0 flex-1 truncate font-semibold ${won ? "text-emerald-300" : lost ? "text-zinc-500" : "text-zinc-100"}`} title={player.name}>
        {player.name} <span className="text-[11px] font-normal text-zinc-500">({tagOf(event, player.group)})</span>
      </span>
      {started && <span className={`w-5 shrink-0 text-right text-base font-bold tabular-nums ${won ? "text-emerald-300" : "text-zinc-400"}`}>{score}</span>}
    </div>
  );
}

/* One match as a clickable box (the admin enters games in it, everybody else sees them). `label` is the small heading. */
export function MatchBox({ m, event, label, onOpen, canEdit, className = "" }) {
  const started = m.games.length > 0;
  const aWon = m.winner && m.winner === m.playerA, bWon = m.winner && m.winner === m.playerB;
  const open = m.ready && (canEdit || started);
  // a finished match needs no text: the score and the green name say it
  const status = m.winner ? "" : started ? `In progress ${m.score.a}–${m.score.b}` : m.ready ? (canEdit ? "Click to enter" : "") : "Waiting for the earlier matches";
  const warn = m.stale || m.problems.length > 0;
  return (
    <button type="button" disabled={!open} onClick={() => onOpen(m.id)}
      className={`w-52 shrink-0 overflow-hidden rounded-lg border text-left shadow-sm transition-colors ${m.winner ? "border-emerald-500/40" : m.ready ? "border-zinc-600" : "border-zinc-800 opacity-70"} ${open ? "cursor-pointer hover:border-amber-400/70" : "cursor-default"} ${className}`}>
      <span className="flex items-center justify-between gap-2 bg-zinc-950 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-amber-300/90 uppercase"><span className="truncate">{label}</span>{warn && <span className="text-amber-400" title={m.stale ? "The players changed after this was entered" : "Hero rule broken"}>⚠</span>}</span>
      <Row player={m.playerA} event={event} score={m.score.a} won={aWon} lost={bWon} started={started} />
      <Row player={m.playerB} event={event} score={m.score.b} won={bWon} lost={aWon} started={started} />
      {status && <span className="block truncate bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-400">{status}</span>}
    </button>
  );
}

/* The lines that join two matches to the match they feed. */
function Join({ dir }) {
  const left = dir === "left";
  const line = "absolute border-zinc-600";
  return (
    <div className="relative w-6 shrink-0" aria-hidden="true">
      <span className={`${line} top-1/4 ${left ? "left-0" : "right-0"} w-1/2 border-t`} />
      <span className={`${line} top-3/4 ${left ? "left-0" : "right-0"} w-1/2 border-t`} />
      <span className={`${line} top-1/4 h-1/2 ${left ? "left-1/2 border-l" : "right-1/2 border-r"}`} />
      <span className={`${line} top-1/2 ${left ? "right-0" : "left-0"} w-1/2 border-t`} />
    </div>
  );
}

/* A match and, in front of it, the two matches it comes from (recursively). dir "left": the earlier rounds are on the left; "right": mirrored. */
function Tree({ m, byId, event, onOpen, canEdit, dir, label }) {
  const kids = ["a", "b"].map((s) => (m[s].win ? byId.get(m[s].win) : null)).filter(Boolean);
  const box = <div className="flex items-center py-1.5"><MatchBox m={m} event={event} label={label(m)} onOpen={onOpen} canEdit={canEdit} /></div>;
  const column = kids.length === 2 && (
    <div className="flex flex-col">{kids.map((k) => <Tree key={k.id} m={k} byId={byId} event={event} onOpen={onOpen} canEdit={canEdit} dir={dir} label={label} />)}</div>
  );
  return (
    <div className="flex items-stretch">
      {dir === "left" ? <>{column}{column && <Join dir="left" />}{box}</> : <>{box}{column && <Join dir="right" />}{column}</>}
    </div>
  );
}

/* The whole play-off: the left half, the final with the champion in the middle, the right half mirrored. */
export default function PlayoffBracket({ event, rounds, onOpen, canEdit, champion }) {
  const all = rounds.flatMap((r) => r.matches);
  const byId = new Map(all.map((m) => [m.id, m]));
  const roundOf = new Map(rounds.flatMap((r) => r.matches.map((m) => [m.id, r.name])));
  const dateOf = new Map(rounds.flatMap((r) => r.matches.map((m) => [m.id, r.date])));
  const label = (m) => `${m.tag === "third" ? "Third place" : roundOf.get(m.id)}${dateOf.get(m.id) ? ` · ${fmtDate(dateOf.get(m.id))}` : ""}`;
  const final = all.find((m) => m.tag === "final"), third = all.find((m) => m.tag === "third");
  const kids = ["a", "b"].map((s) => (final[s].win ? byId.get(final[s].win) : null));
  const stub = <span className="w-6 shrink-0 self-center border-t border-zinc-600" aria-hidden="true" />;
  return (
    <div className="overflow-x-auto pb-3">
      <div className="mx-auto flex w-max items-stretch">
        {kids[0] && <><Tree m={kids[0]} byId={byId} event={event} onOpen={onOpen} canEdit={canEdit} dir="left" label={label} />{stub}</>}
        <div className="flex flex-col items-center justify-center gap-4 px-1">
          <MatchBox m={final} event={event} label={label(final)} onOpen={onOpen} canEdit={canEdit} className="border-amber-400/50" />
          <div className={`flex w-52 flex-col items-center gap-1 rounded-lg border px-3 py-3 text-center ${champion ? "border-amber-400 bg-amber-400/10" : "border-zinc-800 bg-zinc-900/60"}`}>
            <span className={champion ? "text-5xl leading-none" : "text-4xl leading-none opacity-30 grayscale"} aria-hidden="true">🏆</span>
            {champion && <span className="text-[11px] font-bold tracking-widest text-amber-200/80 uppercase">Champion</span>}
            <span className={`text-lg font-bold tracking-wide ${champion ? "text-amber-300" : "text-sm tracking-widest text-zinc-500 uppercase"}`}>{champion ? champion.name : "Champion"}</span>
            {champion && <span className="text-xs text-zinc-400">{tagOf(event, champion.group)}</span>}
          </div>
          {third && <MatchBox m={third} event={event} label={label(third)} onOpen={onOpen} canEdit={canEdit} />}
        </div>
        {kids[1] && <>{stub}<Tree m={kids[1]} byId={byId} event={event} onOpen={onOpen} canEdit={canEdit} dir="right" label={label} /></>}
      </div>
    </div>
  );
}
