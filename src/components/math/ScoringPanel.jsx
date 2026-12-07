import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_SETTINGS, MAX_TIERS, TIER_COLORS, defaultSettings } from "@/lib/draftScoring";
import { Card, Note, NumField, Section } from "./fields";

const D = DEFAULT_SETTINGS;

/* Math mode: change the maths. Settings only apply while math mode is on. */
export default function ScoringPanel({ settings, setSettings }) {
  const set = (patch) => setSettings((old) => ({ ...old, ...patch }));
  const setTier = (i, patch) => set({ criteria: settings.criteria.map((c, k) => (k === i ? { ...c, ...patch } : c)) });
  const reset = (keys) => set(Object.fromEntries(keys.map((k) => [k, defaultSettings()[k]])));

  return (
    <div className="space-y-6">
      <Note>Change the maths and generate again to see what happens. These settings are only used in math mode; everyone else always gets the defaults.</Note>

      <section className="space-y-3">
        <Section>Sale&apos;s scoring — win-rate tiers</Section>
        <Note>Used by Sale&apos;s generator and when splitting with Sale&apos;s scoring. Each tier is a minimum win rate and the points awarded. Tiers are checked from the highest win rate down; the first one the win rate meets wins. Anything below the lowest tier scores 0.</Note>
        <div className="space-y-2">
          {settings.criteria.map((c, i) => (
            <div key={i} className="flex flex-wrap items-end gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
              <NumField label="Win rate ≥ (%)" value={c.threshold} onChange={(v) => setTier(i, { threshold: v })} min={0} max={100} width="w-24" />
              <NumField label="Points" value={c.pts} onChange={(v) => setTier(i, { pts: v })} min={-1000} max={1000} width="w-24" />
              <div className="space-y-1 text-sm">
                <span className="block text-zinc-300">Colour</span>
                <div className="flex flex-wrap gap-1" role="group" aria-label="Tier colour">
                  {TIER_COLORS.map(([name, hex]) => (
                    <button key={hex} type="button" title={name} aria-label={name} aria-pressed={c.color === hex} onClick={() => setTier(i, { color: hex })}
                      className={`size-6 cursor-pointer rounded border-2 ${c.color === hex ? "border-white" : "border-transparent"}`} style={{ background: hex }} />
                  ))}
                </div>
              </div>
              <Button type="button" size="icon" variant="ghost" className="ml-auto cursor-pointer" aria-label="Remove tier" onClick={() => set({ criteria: settings.criteria.filter((_, k) => k !== i) })}><X className="size-4" /></Button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" className="cursor-pointer" disabled={settings.criteria.length >= MAX_TIERS}
            onClick={() => set({ criteria: [...settings.criteria, { threshold: 0, pts: 0, color: "#4FABF8" }] })}><Plus className="size-4" /> Add tier</Button>
          <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={() => reset(["criteria", "confMinGames", "confCoeff", "salesAttempts"])}>Reset to default</Button>
        </div>
        <Card className="space-y-3">
          <Note>Confidence modifier: if a matchup has fewer than X games, multiply its points by coefficient Y (0–1). Y = 0 ignores low-sample matchups.</Note>
          <div className="flex flex-wrap items-end gap-4">
            <NumField label="Min games (X)" value={settings.confMinGames} onChange={(v) => set({ confMinGames: v })} min={1} max={100} int />
            <NumField label="Coefficient (Y)" value={settings.confCoeff} onChange={(v) => set({ confCoeff: v })} min={0} max={1} />
            <NumField label="Drafts Sale's compares" value={settings.salesAttempts} onChange={(v) => set({ salesAttempts: v })} min={1} int hint={`default ${D.salesAttempts.toLocaleString()}: more = more balanced, less random`} />
          </div>
        </Card>
      </section>

      <section className="space-y-3">
        <Section>Komarica&apos;s scoring — linear</Section>
        <Note>Used by Komarica&apos;s and Fair-enough, by Pure random / MBMP / Land of Unknown to split their tiers. A matchup is worth (win rate − 50%) / A points, times games / (games + B).</Note>
        <Card className="space-y-3">
          <div className="flex flex-wrap items-end gap-4">
            <NumField label="Win-rate % per point (A)" value={settings.linearPpPerPoint} onChange={(v) => set({ linearPpPerPoint: v })} min={0.01} hint="10: 60% → +1, 40% → −1" />
            <NumField label="Imaginary 50/50 games (B)" value={settings.priorGames} onChange={(v) => set({ priorGames: v })} min={0} hint="5: 5 games count half" />
            <NumField label="Drafts Komarica's compares" value={settings.komaricaAttempts} onChange={(v) => set({ komaricaAttempts: v })} min={1} int hint={`default ${D.komaricaAttempts}: keeps the 2nd most balanced`} />
          </div>
          <Note>Fair-enough: draws random drafts and keeps the first one that is more balanced than this share of random drafts.</Note>
          <div className="flex flex-wrap items-end gap-4">
            <NumField label="More balanced than (%)" value={settings.fairPercent} onChange={(v) => set({ fairPercent: v })} min={0} max={99.99} hint={`default ${D.fairPercent}: higher = more balanced`} />
            <NumField label="Max drafts tried" value={settings.fairMaxAttempts} onChange={(v) => set({ fairMaxAttempts: v })} min={1} int hint="then the most balanced one seen" />
          </div>
        </Card>
        <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={() => reset(["linearPpPerPoint", "priorGames", "komaricaAttempts", "fairPercent", "fairMaxAttempts"])}>Reset to default</Button>
      </section>

      <section className="space-y-3">
        <Section>MBMP and Land of Unknown</Section>
        <Note>MBMP (most balanced, most played): every matchup between 40% and 60% is worth log(1 + games), times the bonus between 45% and 55%; the draft with the highest total wins. Land of Unknown: the draft with the fewest games between its heroes wins.</Note>
        <Card>
          <div className="flex flex-wrap items-end gap-4">
            <NumField label="Drafts MBMP compares" value={settings.mbmpAttempts} onChange={(v) => set({ mbmpAttempts: v })} min={1} int hint={`default ${D.mbmpAttempts}`} />
            <NumField label="MBMP 45–55% bonus (×)" value={settings.mbmpCoreBonus} onChange={(v) => set({ mbmpCoreBonus: v })} min={0} hint={`default ${D.mbmpCoreBonus}: 1 = no bonus`} />
            <NumField label="Drafts Land of Unknown compares" value={settings.unknownAttempts} onChange={(v) => set({ unknownAttempts: v })} min={1} int hint={`default ${D.unknownAttempts}`} />
          </div>
        </Card>
        <Button type="button" size="sm" variant="ghost" className="cursor-pointer" onClick={() => reset(["mbmpAttempts", "mbmpCoreBonus", "unknownAttempts"])}>Reset to default</Button>
      </section>
    </div>
  );
}
