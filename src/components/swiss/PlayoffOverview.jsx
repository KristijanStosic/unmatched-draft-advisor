import * as K from "@/lib/swiss/knockout";
import { Btn, Message } from "./ui";

const STATUS = {
  direct: { label: "Straight to the play-off", row: "border-emerald-500/30 bg-emerald-500/10", badge: "bg-emerald-600 text-white" },
  playin: { label: "Plays the play-in", row: "border-amber-400/40 bg-amber-400/10", badge: "bg-amber-400 text-zinc-950" },
  out: { label: "Out", row: "border-zinc-800 bg-zinc-900/50 text-zinc-500", badge: "bg-zinc-700 text-zinc-300" },
};

/* Step 1: both groups at a glance (taken from the overall standings), who goes straight to the play-off and who plays the play-in. The admin confirms it, then the play-in can start. */
export default function PlayoffOverview({ event, canEdit, confirmed, locked, onConfirm, onUndo, onNext, onPlayIn }) {
  const lists = K.lineup(event), problems = K.lineupProblems(event), s = event.settings;
  const count = (list, st) => list.filter((p) => p.status === st).length;
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-400">
        {s.playIn
          ? `In a group with a play-in, places 1–${K.playInFrom(s) - 1} go straight to the play-off and places ${K.playInFrom(s)}–${K.playInFrom(s) + 3} play the play-in for the last 2 spots. A group without a play-in sends its first ${K.quotaOf(s)} straight to the play-off.`
          : `The first ${K.quotaOf(s)} of each group go to the play-off (the play-in is switched off).`}{" "}
        The order comes from the overall standings of the groups (including confirmed bonus points).
      </p>
      <ul className="flex flex-wrap items-center gap-2 text-xs">
        {Object.entries(STATUS).filter(([k]) => k !== "playin" || s.playIn).map(([k, v]) => <li key={k} className={`rounded-full px-3 py-1 font-semibold ${v.badge}`}>{v.label}</li>)}
      </ul>
      {canEdit && s.playIn && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm">
          <span className="font-semibold text-zinc-200">Who plays the play-in?</span>
          {[0, 1].map((gi) => (
            <label key={gi} className="flex items-center gap-2 text-zinc-200">
              <input type="checkbox" className="size-4 accent-amber-400" checked={K.hasPlayIn(s, gi)} onChange={(e) => onPlayIn(gi, e.target.checked)} /> {K.tagOf(event, gi)}
            </label>
          ))}
          <span className="text-xs text-zinc-500">{locked ? "The play-in / play-off is already built: changing this builds it again (games between the same two players stay; a play-off that can not be built any more is removed)." : confirmed ? "Changing it asks for a new confirmation of the line-up." : "Tick the groups that play it. Unticking both switches the play-in off (it comes back with the Play-in box in Settings)."}</span>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {lists.map((list, gi) => (
          <section key={gi} className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900 p-3">
            <h4 className="flex flex-wrap items-baseline gap-2 font-semibold">
              <span className={`rounded px-2 py-0.5 text-xs font-bold text-white ${gi ? "bg-[#c25b6e]" : "bg-sky-600"}`}>{K.tagOf(event, gi)}</span>
              {event.groups[gi].name}
              <span className="ml-auto text-xs font-normal text-zinc-400">{count(list, "direct")} direct{K.hasPlayIn(s, gi) ? ` · ${count(list, "playin")} in play-in` : ""} · {count(list, "out")} out</span>
            </h4>
            <ol className="space-y-1">
              {list.map((p) => (
                <li key={p.pid} className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${STATUS[p.status].row}`}>
                  <span className="w-6 text-right tabular-nums text-zinc-400">{p.place}.</span>
                  <span className="min-w-0 truncate font-semibold">{p.name}</span>
                  <span className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS[p.status].badge}`}>{p.status === "direct" ? "Play-off" : p.status === "playin" ? "Play-in" : "Out"}</span>
                </li>
              ))}
              {!list.length && <li className="text-sm text-zinc-500">No players.</li>}
            </ol>
          </section>
        ))}
      </div>
      {problems.map((t) => <Message key={t}>{t}</Message>)}
      {confirmed ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
          <span>✓ The line-up is confirmed.</span>
          <Btn type="button" primary className="ml-auto" onClick={onNext}>{s.playIn ? "Next: Play-in →" : "Next: Play-off →"}</Btn>
          {canEdit && !locked && <Btn type="button" variant="ghost" onClick={onUndo}>Undo confirmation</Btn>}
        </div>
      ) : canEdit ? (
        <div className="flex flex-wrap items-center gap-3">
          <Btn type="button" primary disabled={problems.length > 0} onClick={onConfirm}>✓ Confirm the line-up</Btn>
          <span className="text-sm text-zinc-500">Wrong players? Fix them in Settings first. The next step opens after the confirmation.</span>
        </div>
      ) : <p className="text-sm text-zinc-400">The line-up has not been confirmed yet.</p>}
    </div>
  );
}
