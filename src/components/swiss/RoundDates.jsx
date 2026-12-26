import { Input } from "@/components/ui/input";
import { fmtDate } from "./format";

const LABEL = (r) => (r.name === "Final" ? "Final and third place" : r.name);
const TAG = ["bg-sky-600", "bg-[#c25b6e]"];

/* The day every round was played. Each round can have its own date; the admin edits them, everybody sees them.
   With `groups` ([{ gi, tag }]) every round has one date per group (the play-in of the two groups is played on different days). */
export default function RoundDates({ rounds, canEdit, onChange, groups = null }) {
  const dateOf = (r, gi) => (gi === null ? r.date : r.dates?.[gi] || r.date) || "";
  const slots = groups ?? [{ gi: null, tag: "" }];
  if (!canEdit && !rounds.some((r) => slots.some((g) => dateOf(r, g.gi)))) return null;
  return (
    <section aria-label="Dates of the rounds" className="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
      <h4 className="mb-2 text-sm font-semibold text-zinc-300">When it was played</h4>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {rounds.flatMap((r, i) => slots.map(({ gi, tag }) => {
          const label = gi === null ? LABEL(r) : `${LABEL(r)} · ${tag}`;
          const value = dateOf(r, gi);
          return (
            <li key={`${r.name}-${i}-${gi}`} className="grid gap-1 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2">
              <span className="flex items-center gap-2 text-xs text-zinc-400">
                {gi !== null && <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${TAG[gi]}`}>{tag}</span>}
                {LABEL(r)}
              </span>
              {canEdit
                ? <Input type="date" value={value} aria-label={`Date of ${label}`} onChange={(e) => onChange(i, e.target.value, gi)} className="h-9 border-zinc-700 bg-zinc-950" />
                : <span className={`text-sm font-semibold ${value ? "text-zinc-100" : "text-zinc-600"}`}>{value ? fmtDate(value) : "—"}</span>}
            </li>
          );
        }))}
      </ul>
    </section>
  );
}
