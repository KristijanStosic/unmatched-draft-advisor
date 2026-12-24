import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { BASE, adventure, heroBySlug, matchupMaps, monthYear, setById, setPath, sets } from "./data";
import { BackButton, Chip, NotFoundNote, SearchBox, Section, Select, Toolbar } from "./ui";
import { HeroRow } from "./HeroesPage";
import { MapCard } from "./MapsPage";

import { useQueryState } from "@/components/game/uiHelpers";
export function SetBox({ set, className = "", imgClass = "" }) {
  return set.image ? (
    <img src={`${BASE}${set.image}`} alt={set.name} loading="lazy" className={`object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.65)] ${imgClass}`} />
  ) : (
    <div className={`grid aspect-square place-items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-900 text-center text-sm font-bold text-zinc-500 ${className}`}>Box art coming soon</div>
  );
}

export function SetList() {
  const [q, setQ] = useQueryState("q");
  const [sort, setSort] = useQueryState("sort", "new");
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return sets
      .filter((s) => !t || s.name.toLowerCase().includes(t) || s.heroes.some((h) => (heroBySlug.get(h)?.name || "").toLowerCase().includes(t)))
      .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "old" ? a.released.localeCompare(b.released) || a.name.localeCompare(b.name) : b.released.localeCompare(a.released) || a.name.localeCompare(b.name)));
  }, [q, sort]);
  return (
    <div className="space-y-6">
      <Toolbar count={list.length} noun="sets">
        <SearchBox value={q} onChange={setQ} placeholder="Search set" />
        <Select value={sort} onChange={setSort} label="Sort">
          <option value="new">Newest first</option>
          <option value="old">Oldest first</option>
          <option value="name">Name</option>
        </Select>
      </Toolbar>
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 pt-4 md:grid-cols-3 xl:grid-cols-4">
        {list.map((s) => (
          <Link key={s.id} to={setPath(s.id)} className="group flex cursor-pointer flex-col items-center gap-3 text-center">
            <SetBox set={s} imgClass="aspect-square w-full max-w-[16rem] transition duration-300 group-hover:-translate-y-2 group-hover:scale-105" className="w-full max-w-[16rem]" />
            <span className="text-lg font-black leading-tight text-zinc-50 group-hover:text-amber-300">{s.name}</span>
            <span className="text-sm font-semibold text-zinc-400">{monthYear(s.released)} · {s.heroes.length} {s.heroes.length === 1 ? "hero" : "heroes"}</span>
          </Link>
        ))}
      </div>
      {!list.length && <p className="py-10 text-center text-zinc-400">No sets match.</p>}
    </div>
  );
}

function SetDetail({ set }) {
  const hs = set.heroes.map((slug) => heroBySlug.get(slug)).filter(Boolean);
  const ms = matchupMaps.filter((m) => m.setId === set.id).sort((a, b) => a.title.localeCompare(b.title));
  const adv = adventure.sets?.[set.id];
  return (
    <div className="space-y-8">
      <BackButton fallback="/game/sets">Back</BackButton>
      <div className="grid items-center gap-8 sm:grid-cols-[18rem_1fr]">
        <div className="flex justify-center"><SetBox set={set} imgClass="aspect-square w-64 sm:w-72" className="w-64 sm:w-72" /></div>
        <div className="space-y-4">
          <h2 className="text-3xl font-black text-zinc-50 sm:text-4xl">{set.name}</h2>
          <div className="flex flex-wrap gap-2">
            <Chip tone="amber">Released {monthYear(set.released)}</Chip>
            <Chip>{hs.length} {hs.length === 1 ? "hero" : "heroes"}</Chip>
            <Chip>{ms.length} {ms.length === 1 ? "map" : "maps"}</Chip>
            {adv && <Chip tone="purple">Adventure set</Chip>}
          </div>
          <p className="mt-1 text-sm text-zinc-400 text-justify">{set.description}</p>
        </div>
      </div>

      <Section title="Heroes">
        <div className="grid gap-5 lg:grid-cols-2">{hs.map((h) => <HeroRow key={h.slug} hero={h} />)}</div>
      </Section>

      {ms.length > 0 && (
        <Section title="Maps">
          <div className="grid gap-5 sm:grid-cols-2">{ms.map((m) => <MapCard key={m.id} map={m} />)}</div>
        </Section>
      )}
    </div>
  );
}

export function SetPage() {
  const { id } = useParams();
  const set = setById.get(id);
  return set ? <SetDetail key={set.id} set={set} /> : <NotFoundNote to="/game/sets">There is no set called “{id}”.</NotFoundNote>;
}
