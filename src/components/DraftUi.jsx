import { Check, Ban, Crown, ShieldOff, Sparkles, TriangleAlert, Trophy, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { confidence, explainBan } from "@/lib/banAdvisor";

const pct = (n) => (n == null ? "N/A" : `${n.toFixed(1)}%`);

/* ── Phase stepper ─────────────────────────────────────────── */

const PHASE_META = {
  pre: { label: "Pre-bans", Icon: Ban },
  pick: { label: "Picks", Icon: Users },
  cross: { label: "Opponent ban", Icon: ShieldOff },
  self: { label: "Self ban", Icon: Crown },
  done: { label: "Final", Icon: Trophy },
};

// Which stages exist for a format, in order.
// eslint-disable-next-line react-refresh/only-export-components
export function stagesFor({ preBans, hasPostBans }) {
  return [
    ...(preBans > 0 ? ["pre"] : []),
    "pick",
    ...(hasPostBans ? ["cross", "self"] : []),
    "done",
  ];
}

export function PhaseStepper({ stages, phase }) {
  // Arsenal-style picking phases count as "pick".
  const current = ["arsenal", "barsenal"].includes(phase) ? "pick" : phase;
  const currentIndex = stages.indexOf(current);
  return (
    <ol aria-label="Draft progress" className="flex items-start">
      {stages.map((stage, i) => {
        const { label, Icon } = PHASE_META[stage];
        const done = i < currentIndex || (stage === "done" && current === "done");
        const active = i === currentIndex && !done;
        return (
          <li key={stage} aria-current={active ? "step" : undefined} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <div className="flex w-full items-center">
              <span className={`h-0.5 flex-1 ${i === 0 ? "opacity-0" : i <= currentIndex ? "bg-amber-400/70" : "bg-zinc-700"}`} />
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                  done
                    ? "border-emerald-400 bg-emerald-400 text-zinc-950"
                    : active
                      ? "turn-pulse border-amber-300 bg-amber-400 text-zinc-950"
                      : "border-zinc-600 bg-zinc-900 text-zinc-400"
                }`}
              >
                {done ? <Check className="size-4" aria-hidden="true" /> : <Icon className="size-4" aria-hidden="true" />}
              </span>
              <span className={`h-0.5 flex-1 ${i === stages.length - 1 ? "opacity-0" : i < currentIndex ? "bg-amber-400/70" : "bg-zinc-700"}`} />
            </div>
            <span className={`px-1 text-center text-[11px] leading-tight font-semibold sm:text-xs ${active ? "text-amber-300" : done ? "text-emerald-300" : "text-zinc-500"}`}>
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ── Turn banner ───────────────────────────────────────────── */

export function TurnBanner({ who, title, hint, done }) {
  const tone = done
    ? "border-emerald-400/40 from-emerald-500/20 to-emerald-500/5"
    : who === "me"
      ? "border-emerald-400/40 from-emerald-500/20 to-emerald-500/5"
      : "border-rose-400/40 from-rose-500/20 to-rose-500/5";
  const badge = done || who === "me" ? "bg-emerald-400 text-zinc-950" : "bg-rose-400 text-zinc-950";
  return (
    <div role="status" className={`flex flex-wrap items-center gap-3 rounded-xl border bg-linear-to-r p-3 ${tone}`}>
      <span className={`rounded-full px-3 py-1 text-xs font-black tracking-wider uppercase ${badge}`}>
        {done ? "Done" : who === "me" ? "Your turn" : "Opponent's turn"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-zinc-50">{title}</p>
        {hint && <p className="text-sm text-zinc-300">{hint}</p>}
      </div>
    </div>
  );
}

/* ── Ban advisor ───────────────────────────────────────────── */

const CONFIDENCE = {
  high: { text: "Strong data", cls: "border-emerald-500/50 bg-emerald-500/15 text-emerald-200" },
  medium: { text: "Moderate data", cls: "border-amber-500/50 bg-amber-500/15 text-amber-200" },
  low: { text: "Limited data", cls: "border-orange-500/50 bg-orange-500/15 text-orange-200" },
  none: { text: "No data", cls: "border-zinc-600 bg-zinc-800 text-zinc-300" },
};

function ConfidenceBadge({ row }) {
  const { text, cls } = CONFIDENCE[confidence(row)];
  return <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{text}</span>;
}

function Thumb({ hero, className = "" }) {
  return hero?.image ? (
    <img src={hero.image} alt="" className={`object-cover ${className}`} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
  ) : (
    <div className={`bg-zinc-800 ${className}`} />
  );
}

/**
 * Shows the best ban up front, with the reasoning, followed by the runner-ups.
 *   advice   – rows from enrichOpponentBan / enrichSelfBan (already ranked)
 *   mine     – true when the advice is for the user, false when it predicts the opponent
 */
export function BanAdvisor({ advice, heroes, names, kind, mine, onChoose, selectable, preview = false }) {
  if (!advice.length) return null;
  const bySlug = new Map(heroes.map((h) => [h.slug, h]));
  const [best, ...rest] = advice;
  const hero = bySlug.get(best.slug);
  const isCross = kind === "cross";
  const title = preview
    ? isCross ? "Your best ban (preview)" : "Your best self-ban (preview)"
    : mine
    ? isCross ? "Best hero to ban" : "Best hero to self-ban"
    : isCross ? "Opponent's likely ban (your heroes at risk)" : "Opponent's likely self-ban";
  const verb = isCross ? "Ban" : "Self-ban";
  const spread = Math.max(...advice.map((r) => r.score ?? 0)) - Math.min(...advice.map((r) => r.score ?? 0));
  const lines = explainBan(best, names);

  return (
    <section aria-label={title} className={`overflow-hidden rounded-2xl border bg-linear-to-br ${mine ? "border-amber-400/50 from-amber-400/15 via-zinc-900 to-zinc-900" : "border-rose-400/40 from-rose-500/10 via-zinc-900 to-zinc-900"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-700/60 px-4 py-2.5">
        <h3 className="flex items-center gap-2 text-sm font-bold tracking-wide text-zinc-50 uppercase">
          <Sparkles className={`size-4 ${mine ? "text-amber-300" : "text-rose-300"}`} aria-hidden="true" />
          {title}
        </h3>
        <ConfidenceBadge row={best} />
      </div>

      {preview && (
        <p className="flex gap-2 border-b border-zinc-700/60 bg-amber-400/10 px-4 py-2 text-xs text-amber-100">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
          The opponent hasn’t chosen yet. This assumes their worst-case reply, so it holds whichever hero they pick and may improve once you record their choice.
        </p>
      )}
      <div className="flex flex-col gap-4 p-4 sm:flex-row">
        <div className="relative mx-auto w-36 shrink-0 sm:mx-0 sm:w-40">
          <Thumb hero={hero} className="aspect-3/4 w-full rounded-xl ring-2 ring-amber-300/70" />
          <span className="absolute -top-2 -left-2 flex size-8 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-zinc-950 shadow-lg">1</span>
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-2xl font-black text-zinc-50">{names.get(best.slug) ?? best.slug}</p>
            <p className="text-sm text-zinc-400">
              Projected final WR after this ban: <strong className="text-lg text-amber-300 tabular-nums">{pct(best.score)}</strong>
            </p>
          </div>
          <ul className="space-y-1.5 text-sm text-zinc-200">
            {lines.map((line) => (
              <li key={line} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />{line}</li>
            ))}
          </ul>
          {advice.length > 1 && spread < 1 && (
            <p className="flex gap-2 rounded-lg bg-zinc-800/80 p-2 text-xs text-zinc-300">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
              All options score almost the same, so this ban won't change the outcome much.
            </p>
          )}
          {selectable && (
            <Button size="lg" className="h-10 cursor-pointer gap-2 px-4 font-bold" onClick={() => onChoose(best.slug)}>
              <Ban className="size-4" aria-hidden="true" /> {verb} {names.get(best.slug) ?? best.slug}
            </Button>
          )}
        </div>
      </div>

      {rest.length > 0 && (
        <div className="border-t border-zinc-700/60 bg-zinc-950/30 px-4 py-3">
          <p className="mb-2 text-xs font-semibold tracking-wide text-zinc-400 uppercase">Other options</p>
          <ol className="space-y-1.5">
            {rest.map((row) => {
              const h = bySlug.get(row.slug);
              const width = row.score == null ? 0 : Math.max(4, Math.min(100, row.score));
              return (
                <li key={row.slug}>
                  <button
                    type="button"
                    disabled={!selectable}
                    onClick={() => onChoose(row.slug)}
                    className="flex w-full items-center gap-3 rounded-lg border border-transparent bg-zinc-900/70 p-2 text-left transition-colors enabled:cursor-pointer enabled:hover:border-amber-400/50 enabled:hover:bg-zinc-800"
                  >
                    <span className="w-5 text-center text-xs font-bold text-zinc-400">{row.rank}</span>
                    <Thumb hero={h} className="h-10 w-8 shrink-0 rounded" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-zinc-100">{names.get(row.slug) ?? row.slug}</span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-zinc-700">
                        <span className="block h-full rounded-full bg-amber-400/80" style={{ width: `${width}%` }} />
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-bold text-zinc-50 tabular-nums">{pct(row.score)}</span>
                      {row.gain != null && (
                        <span className={`block text-[11px] tabular-nums ${row.gain >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                          {row.gain >= 0 ? "+" : ""}{row.gain.toFixed(1)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-[11px] leading-snug text-zinc-500">
            Score = worst-case WR of the final team if this hero is banned. Missing matchup data is treated as 50% in this simulation. These are statistics, not guarantees.
          </p>
        </div>
      )}
    </section>
  );
}
