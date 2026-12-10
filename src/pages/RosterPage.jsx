import { useMemo, useState } from "react";
import { CheckCheck, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import HeroCard from "@/components/HeroCard";
import RosterPanel from "@/components/RosterPanel";

import { useAppData } from "@/context/appDataContext";
export default function RosterPage() {
  const { heroes, roster, selected, allSelected, isSaved, isLoading, toggleHero, toggleAll, save, reset } = useAppData();
  const [search, setSearch] = useState("");
  const rosterSet = useMemo(() => new Set(roster), [roster]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return heroes.filter((h) => h.name.toLowerCase().includes(term));
  }, [heroes, search]);

  if (isLoading && !heroes.length) return <div className="p-10 text-center text-zinc-400">Loading CSV data...</div>;

  return (
    <>
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Available heroes</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button className="cursor-pointer" variant="outline" onClick={toggleAll} disabled={heroes.length === 0}>
              {allSelected ? <X className="mr-2 h-4 w-4" /> : <CheckCheck className="mr-2 h-4 w-4" />}
              {allSelected ? "Deselect All" : "Select All"}
            </Button>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search heroes..." className="border-zinc-700 bg-zinc-900 pl-9" />
            </div>
          </div>
        </div>
        {filtered.length ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 2xl:grid-cols-12">
            {filtered.map((hero) => (
              <HeroCard key={hero.slug} hero={hero} mode="roster" isSelected={rosterSet.has(hero.slug)} onToggle={toggleHero} />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-zinc-800 p-8 text-center text-zinc-400">No heroes to show.</div>
        )}
      </section>
      <Separator className="bg-zinc-800" />
      <RosterPanel heroes={selected} onRemove={toggleHero} onSave={save} onReset={reset} isSaved={isSaved} />
    </>
  );
}
