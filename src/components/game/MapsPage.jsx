import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { Skull, Users } from "lucide-react";
import { BASE, SIZE_LABEL, releasedOf, mapById, mapPath, matchupMaps, heroBySlug, setById, setNameOf, setPath, villainByMap } from "./data";
import { BackButton, Chip, Img, NotFoundNote, PillTabs, SearchBox, Section, Select, Toolbar } from "./ui";
import { HeroRow } from "./HeroesPage";

import { useQueryState } from "@/components/game/uiHelpers";
export function MapCard({ map }) {
  const v = villainByMap.get(map.id);
  return (
    <Link to={mapPath(map.id)} className="group block cursor-pointer rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 text-left transition hover:-translate-y-1 hover:border-amber-400/60 hover:shadow-xl hover:shadow-amber-500/10">
      <h4 className="text-xl font-black text-zinc-50">{map.title}</h4>
      <p className="mt-0.5 text-sm font-semibold text-zinc-400">{setNameOf(map.setId)}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Chip><Users className="size-3.5" aria-hidden="true" />{map.players}</Chip>
        {v && <Chip tone="purple"><Skull className="size-3.5" aria-hidden="true" />{v.name}</Chip>}
      </div>
      <div className="mt-3 overflow-hidden rounded-lg border-4 border-black bg-black" style={{ aspectRatio: `${map.width} / ${map.height}` }}>
        <Img src={`${BASE}maps/${map.file}`} alt={map.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
      </div>
    </Link>
  );
}

function MapDetail({ map }) {
  const villain = villainByMap.get(map.id);
  const setHeroes = (setById.get(map.setId)?.heroes || []).map((slug) => heroBySlug.get(slug)).filter(Boolean);
  const spots = [...map.spots.map((s) => ({ ...s, label: s.n })), ...(map.villain ? [{ ...map.villain, label: 5, villain: true }] : [])];
  return (
    <div className="space-y-6">
      <BackButton fallback="/game/maps">Back</BackButton>
      <div>
        <h2 className="text-3xl font-black text-zinc-50 sm:text-4xl">{map.title}</h2>
        <Link to={setPath(map.setId)} className="mt-1 inline-block cursor-pointer text-sm font-bold text-amber-400 underline-offset-4 hover:underline">{setNameOf(map.setId)}</Link>
        <div className="mt-3 flex flex-wrap gap-2">
            {villain && <Chip tone="purple"><Skull className="size-3.5" aria-hidden="true" />Adventure · {villain.name}</Chip>}
        </div>
      </div>
      {map.info && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:max-w-3xl">
            {[["Players", map.players], ["Zones", map.info.zones], ["Spaces", map.info.spaces], ["Size", SIZE_LABEL[map.size][0].replace(" maps", "")], ["Move center", map.info.moveCenter], ["Ranged center", map.info.rangedCenter]].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-zinc-700 bg-zinc-900/80 px-2 py-1.5 text-center">
                <p className="text-sm font-extrabold leading-tight text-amber-300">{v}</p>
                <p className="text-[10px] font-semibold uppercase leading-tight tracking-wide text-zinc-400">{k}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="relative overflow-hidden rounded-2xl border-4 border-black bg-black shadow-xl shadow-black/40" style={{ aspectRatio: `${map.width} / ${map.height}` }}>
        <img src={`${BASE}maps/${map.file}`} alt={`${map.title} map`} className="block w-full" />
        {spots.map((s) => (
          <span key={s.label} className={`pointer-events-none absolute grid size-[4.5%] min-h-6 min-w-6 -translate-x-1/2 -translate-y-1/2 rotate-45 place-items-center border-2 border-white shadow-lg ${s.villain ? "bg-fuchsia-600" : "bg-emerald-500"}`} style={{ left: `${(s.x / map.width) * 100}%`, top: `${(s.y / map.height) * 100}%` }}>
            <span className="-rotate-45 text-sm font-black text-white">{s.label}</span>
          </span>
        ))}
      </div>
      <p className="text-sm text-zinc-400">Green diamonds are the start spaces (1–{map.spots.length}){villain ? "; the purple diamond is the villain's space (5)." : "."}</p>
      {setHeroes.length > 0 && (
        <Section title="Heroes in this set" hint={setNameOf(map.setId)}>
          <div className="grid gap-5 lg:grid-cols-2">{setHeroes.map((h) => <HeroRow key={h.slug} hero={h} />)}</div>
        </Section>
      )}
    </div>
  );
}

function MapGroups({ list }) {
  return ["small", "medium", "large"].map((size) => {
    const items = list.filter((m) => m.size === size);
    if (!items.length) return null;
    return (
      <Section key={size} title={SIZE_LABEL[size][0]} hint={SIZE_LABEL[size][1]}>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{items.map((m) => <MapCard key={m.id} map={m} />)}</div>
      </Section>
    );
  });
}

export function MapList() {
  const [q, setQ] = useQueryState("q");
  const [size, setSize] = useQueryState("size", "all");
  const [sort, setSort] = useQueryState("sort", "name");
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...matchupMaps]
      .filter((m) => (size === "all" || m.size === size) && (!t || m.title.toLowerCase().includes(t) || setNameOf(m.setId).toLowerCase().includes(t)))
      .sort((a, b) => (sort === "new" ? releasedOf(b.setId).localeCompare(releasedOf(a.setId)) || a.title.localeCompare(b.title) : sort === "old" ? releasedOf(a.setId).localeCompare(releasedOf(b.setId)) || a.title.localeCompare(b.title) : sort === "set" ? setNameOf(a.setId).localeCompare(setNameOf(b.setId)) || a.title.localeCompare(b.title) : a.title.localeCompare(b.title)));
  }, [q, size, sort]);
  return (
    <div className="space-y-6">
      <Toolbar count={list.length} noun="maps">
        <SearchBox value={q} onChange={setQ} placeholder="Search map" />
        <Select value={sort} onChange={setSort} label="Sort">
          <option value="name">Sort: name</option>
          <option value="new">Sort: newest release</option>
          <option value="old">Sort: oldest release</option>
          <option value="set">Sort: set</option>
        </Select>
        <PillTabs value={size} onChange={setSize} options={[["all", "All sizes"], ["small", "Small"], ["medium", "Medium"], ["large", "Large"]]} />
      </Toolbar>
      <MapGroups list={list} />
      {!list.length && <p className="py-10 text-center text-zinc-400">No maps match.</p>}
    </div>
  );
}

export function MapPage() {
  const { id } = useParams();
  const map = mapById.get(id);
  return map ? <MapDetail key={map.id} map={map} /> : <NotFoundNote to="/game/maps">There is no map called “{id}”.</NotFoundNote>;
}
