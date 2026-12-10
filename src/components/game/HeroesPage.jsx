import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { Footprints, Heart } from "lucide-react";
import { BASE, releasedOf, heroBg, heroBySlug, heroData, heroPath, heroTitle, setById, setNameOf, setPath } from "./data";
import { AttackChip, BackButton, Chip, Img, NotFoundNote, SearchBox, Section, Select, Toolbar } from "./ui";
import SetFilter from "./SetFilter";
import SidekickAvatars from "./Sidekicks";
import { useSidekickLabel } from "./useSidekickLabel";

import { useQueryState } from "@/components/game/uiHelpers";
export function HeroRow({ hero }) {
  const known = hero.hp != null;
  return (
    <Link to={heroPath(hero.slug)} style={heroBg(hero.color)} className="group relative block min-h-40 w-full cursor-pointer rounded-2xl text-left shadow-lg shadow-black/40 transition hover:-translate-y-1 hover:shadow-xl">
      <div className="relative flex h-full flex-col justify-center gap-2 py-4 pl-5 pr-36 sm:pl-7 sm:pr-44">
        <div className="flex flex-wrap gap-2">
          {known ? (
            <>
              <AttackChip type={hero.attack} />
              <Chip solid><Heart className="size-3.5 fill-rose-400 text-rose-400" aria-hidden="true" />{hero.hp}</Chip>
            </>
          ) : (
            <Chip solid>Stats not published yet</Chip>
          )}
        </div>
        <h3 className="text-2xl font-black leading-tight text-white drop-shadow sm:text-3xl">{heroTitle(hero)}</h3>
        {hero.sidekick && (
          <p className="flex items-center text-sm font-semibold text-white/80">
            <SidekickAvatars name={hero.sidekick.name} className="mr-2.5" />and <SidekickName name={hero.sidekick.name} />
          </p>
        )}
        {setById.has(hero.setId) && <p className="text-xs font-semibold text-white/60">{setNameOf(hero.setId)}</p>}
      </div>
      <Img src={`${BASE}avatars/${hero.slug}.jpg`} alt="" className="absolute right-4 top-1/2 size-28 -translate-y-1/2 rounded-2xl object-cover shadow-xl shadow-black/50 ring-2 ring-white/25 transition duration-300 group-hover:scale-105 sm:right-6 sm:size-32" />
    </Link>
  );
}

function SidekickName({ name }) {
  return <span className="ml-1">{useSidekickLabel(name)}</span>;
}

function HeroDetail({ hero }) {
  const siblings = heroData.filter((h) => h.setId === hero.setId && h.slug !== hero.slug);
  return (
    <div className="space-y-8">
      <BackButton fallback="/game/heroes">Back</BackButton>
      <div style={heroBg(hero.color)} className="relative overflow-visible rounded-3xl p-6 shadow-xl shadow-black/40 sm:p-10">
        <div className="relative grid items-center gap-6 sm:grid-cols-[1fr_16rem]">
          <div className="order-2 space-y-4 sm:order-1">
            <h2 className="text-4xl font-black leading-tight text-white drop-shadow sm:text-5xl">{heroTitle(hero)}</h2>
            {hero.sidekick && (
              <p className="flex items-center text-lg font-semibold text-white/85">
                <SidekickAvatars name={hero.sidekick.name} size="lg" className="mr-3" />and <SidekickName name={hero.sidekick.name} />
              </p>
            )}
            {setById.has(hero.setId) && <Link to={setPath(hero.setId)} className="inline-block cursor-pointer text-sm font-bold text-white/70 underline-offset-4 hover:text-white hover:underline">{setNameOf(hero.setId)}</Link>}
            <div className="flex flex-wrap gap-2">
              {hero.hp != null && (
                <>
                  <AttackChip type={hero.attack} big />
                  <Chip solid big><Heart className="size-4 fill-rose-400 text-rose-400" aria-hidden="true" />{hero.hp} HP</Chip>
                  <Chip solid big><Footprints className="size-4" aria-hidden="true" />Move {hero.move}</Chip>
                </>
              )}
            </div>
          </div>
          <div className="order-1 flex justify-center sm:order-2">
            <Img src={`${BASE}avatars/${hero.slug}.jpg`} alt={hero.name} className="aspect-square w-52 rounded-3xl object-cover shadow-2xl shadow-black/60 ring-2 ring-white/25 sm:w-64" />
          </div>
        </div>
      </div>

      {hero.hp == null && <p className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 text-zinc-300">Stats and abilities for this hero have not been published yet.</p>}

      {hero.ability?.text && (
        <Section title="Special ability" hint={hero.ability.name}>
          <p className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 text-justify leading-relaxed text-zinc-200 hyphens-auto" lang="en">{hero.ability.text}</p>
        </Section>
      )}

      {hero.sidekick && (
        <Section title="Sidekick">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
            <SidekickAvatars name={hero.sidekick.name} size="lg" max={Infinity} />
            <span className="text-xl font-black text-zinc-50">{hero.sidekick.name}</span>
            <AttackChip type={hero.sidekick.attack} />
            <Chip><Heart className="size-3.5 fill-rose-400 text-rose-400" aria-hidden="true" />{hero.sidekick.hp} HP</Chip>
          </div>
        </Section>
      )}

      {siblings.length > 0 && (
        <Section title="More from this set">
          <div className="grid gap-5 lg:grid-cols-2">{siblings.map((h) => <HeroRow key={h.slug} hero={h} />)}</div>
        </Section>
      )}
    </div>
  );
}

function HeroList() {
  const [q, setQ] = useQueryState("q");
  const [setId, setSetId] = useQueryState("set", "all");
  const [attack, setAttack] = useQueryState("attack", "all");
  const [sort, setSort] = useQueryState("sort", "name");
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return heroData
      .filter((h) => (setId === "all" || h.setId === setId) && (attack === "all" || (h.attack && (attack === "ranged") === /range/i.test(h.attack))) && (!t || h.name.toLowerCase().includes(t) || setNameOf(h.setId).toLowerCase().includes(t)))
      .sort((a, b) => (sort === "new" ? releasedOf(b.setId).localeCompare(releasedOf(a.setId)) || a.name.localeCompare(b.name) : sort === "old" ? releasedOf(a.setId).localeCompare(releasedOf(b.setId)) || a.name.localeCompare(b.name) : sort === "hp" ? (b.hp ?? -1) - (a.hp ?? -1) : sort === "move" ? (b.move ?? -1) - (a.move ?? -1) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name)));
  }, [q, setId, attack, sort]);
  return (
    <div className="space-y-6">
      <Toolbar count={list.length} noun="heroes">
        <SearchBox value={q} onChange={setQ} placeholder="Search hero" />
        <SetFilter value={setId} onChange={setSetId} />
        <Select value={attack} onChange={setAttack} label="Attack type">
          <option value="all">Melee &amp; ranged</option>
          <option value="melee">Melee</option>
          <option value="ranged">Ranged</option>
        </Select>
        <Select value={sort} onChange={setSort} label="Sort">
          <option value="name">Sort: name</option>
          <option value="new">Sort: newest release</option>
          <option value="old">Sort: oldest release</option>
          <option value="hp">Sort: HP</option>
          <option value="move">Sort: move</option>
        </Select>
      </Toolbar>
      <div className="grid gap-5 lg:grid-cols-2">{list.map((h) => <HeroRow key={h.slug} hero={h} />)}</div>
      {!list.length && <p className="py-10 text-center text-zinc-400">No heroes match these filters.</p>}
    </div>
  );
}

export function HeroPage() {
  const { slug } = useParams();
  const hero = heroBySlug.get(slug);
  return hero ? <HeroDetail key={hero.slug} hero={hero} /> : <NotFoundNote to="/game/heroes">There is no hero called “{slug}”.</NotFoundNote>;
}

export { HeroList };
