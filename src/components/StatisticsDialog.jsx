import HeroName from "@/components/HeroName";
import { useState } from "react";
import { groupVariants, heroLabel } from "@/lib/heroGroups";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const fmt = (value) => (value == null ? "N/A" : `${value.toFixed(1)}%`);

export default function StatisticsDialog({
  open,
  onOpenChange,
  initialMode = "roster",
  heroes,
  rosterStats,
  overallStats,
}) {
  const [mode, setMode] = useState(initialMode);
  const [sort, setSort] = useState({ key: "winRate", dir: "desc" });
  // First click on a column sorts it from the largest value, the next one reverses it.
  const sortBy = (key) => setSort((old) => (old.key === key ? { key, dir: old.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" }));
  const heroMap = new Map(heroes.map((h) => [h.slug, h]));
  const unsorted =
    mode === "overall"
      ? [...overallStats.values()]
          .map((item) => ({
            ...item,
            image:
              heroMap.get(item.slug)?.image ||
              `${import.meta.env.BASE_URL}card-back-images/${item.parent || item.slug}.jpg`,
          }))
      : mode === "roster"
        ? rosterStats
        : [];
  const rows = groupVariants([...unsorted].sort((a, b) => {
    const x = a[sort.key], y = b[sort.key];
    if (x == null || y == null) return (x == null) - (y == null) || a.name.localeCompare(b.name);
    return (sort.dir === "desc" ? y - x : x - y) || (b.games ?? 0) - (a.games ?? 0) || a.name.localeCompare(b.name);
  }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-amber-900/50 bg-zinc-800 text-zinc-100 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Hero Statistics</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {[
            ["overall", "Overall WR"],
            ["roster", "Roster WR"],
          ].map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={mode === key ? "default" : "outline"}
              onClick={() => {
                setMode(key);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <p className="text-xs text-zinc-400">
          {mode === "overall"
            ? "Overall statistics all heroes from  the roster"
            : mode === "roster"
              ? "Results against all heroes withtout influence of bans."
              : "Results against all heroes that are not banned."}
        </p>
        <div className="overflow-x-auto rounded-lg border border-zinc-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-900 text-white-400">
              <tr>
                <th className="p-2">#</th>
                <th className="p-2">Hero</th>
                {[["winRate", "WR"], ["games", "Games"]].map(([key, label]) => (
                  <th key={key} className="p-2 text-right" aria-sort={sort.key === key ? (sort.dir === "desc" ? "descending" : "ascending") : "none"}>
                    <button type="button" onClick={() => sortBy(key)} className="inline-flex cursor-pointer items-center gap-1 rounded px-1 font-semibold hover:text-amber-300">
                      {label}
                      {sort.key !== key ? <ArrowUpDown className="size-3.5 opacity-50" aria-hidden="true" /> : sort.dir === "desc" ? <ArrowDown className="size-3.5 text-amber-300" aria-hidden="true" /> : <ArrowUp className="size-3.5 text-amber-300" aria-hidden="true" />}
                    </button>
                  </th>
                ))}
                <th className="p-2 text-right">Coverage</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((h, i) => (
                <tr key={h.slug} className="border-t border-zinc-800 hover:bg-zinc-900">
                  <td className="p-2 text-zinc-500">{i + 1}</td>
                  <td className={`p-2 font-medium ${h.parent ? "pl-6 text-zinc-300" : ""}`}><HeroName slug={h.slug} name={heroLabel(h)} fallback={h.image} /></td>
                  <td
                    className={`p-2 text-right font-semibold ${h.winRate >= 55 ? "text-emerald-400" : ""}`}
                  >
                    {fmt(h.winRate)}
                  </td>
                  <td className="p-2 text-right">{h.games}</td>
                  <td className="p-2 text-right text-zinc-400">
                    {h.possible == null ? "—" : `${h.covered}/${h.possible}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
