import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { Footprints, Heart } from "lucide-react";
import { BASE, releasedOf, heroBg, heroBySlug, heroData, heroPath, heroTitle, setById, setNameOf, setPath } from "./data";
import { AttackChip, BackButton, Chip, Img, NotFoundNote, PillTabs, SearchBox, Section, Select, Toolbar } from "./ui";
import { DECKS, CARD_TYPES } from "@/data/decks";
import { compareDeckCards } from "@/data/deckModel";
import SetFilter from "./SetFilter";
import SidekickAvatars from "./Sidekicks";
import { useSidekickLabel } from "./useSidekickLabel";
import matchupMaps from "@/data/matchupMaps.json";
import { MapCard } from "./MapsPage";
import HeroTokens from "./HeroTokens";
import TiltCard from "./TiltCard";
import { hasTokens } from "@/lib/heroTokens";
import manifest from "@/data/sidekickImages.json";
import { findSidekickImages } from "@/lib/sidekicks";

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
              <Chip solid big><Footprints className="size-4" aria-hidden="true" />Move {hero.move}</Chip>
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

function SidekickCount({ name }) {
  const count = useMemo(() => findSidekickImages(name, manifest).length, [name]);
  return count > 1 ? <>{count}x{" "}</> : null;
}

function SidekickName({ name }) {
  return <span className="ml-1">{useSidekickLabel(name)}</span>;
}

/* The hero's whole deck as a plain list of cards (not the tracker): the number of copies sits in the top right corner of each card. */
function DeckList({ slug }) {
  const cards = useMemo(() => {
    const deck = DECKS[slug];
    if (!deck) return [];
    return [...deck.cards].sort((a, b) => CARD_TYPES.indexOf(a.type) - CARD_TYPES.indexOf(b.type) || compareDeckCards(a, b));
  }, [slug]);
  if (!cards.length) return <p className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 text-zinc-300">The deck of this hero has not been added yet.</p>;
  const total = cards.reduce((sum, card) => sum + card.copies, 0);
  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-400">{total} cards ({cards.length} different). The number in the corner is how many copies are in the deck.</p>
      <div className="grid grid-cols-2 gap-5 p-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
        {cards.map((card) => (
          <TiltCard key={card.id}>
          <figure className="relative overflow-hidden rounded-lg bg-zinc-900 shadow-lg shadow-black/40 transition-shadow duration-150 group-hover:shadow-2xl group-hover:shadow-black/80">
            <img src={`${BASE}${card.image}`} alt={card.title} loading="lazy" decoding="async" className="aspect-63/88 w-full object-cover" />
            <figcaption className="sr-only">{card.title}, {card.copies} {card.copies === 1 ? "copy" : "copies"}</figcaption>
            <span aria-hidden="true" className="absolute right-1.5 top-1.5 min-w-7 rounded-full bg-zinc-950/85 px-2 py-0.5 text-center text-sm font-black text-amber-300 ring-1 ring-white/20">×{card.copies}</span>
          </figure>
          </TiltCard>
        ))}
      </div>
    </div>
  );
}

function HeroDetail({ hero }) {
  const hasDeck = Boolean(DECKS[hero.slug]);
  const [tabParam, setTab] = useQueryState("tab", hasDeck ? "deck" : "ability");
  const tab = tabParam === "deck" || tabParam === "ability" ? tabParam : hasDeck ? "deck" : "ability";
  const setMaps = matchupMaps.filter((m) => m.setId === hero.setId).sort((a, b) => a.title.localeCompare(b.title));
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

      <PillTabs value={tab} onChange={setTab} options={[["deck", "Deck"], ["ability", "Ability"]]} />

      {tab === "deck" && <DeckList slug={hero.slug} />}

      {tab === "ability" && (
        <div style={heroBg(hero.color)} className="flex flex-col items-center gap-4 rounded-3xl p-5 shadow-xl shadow-black/40 sm:p-8">
          {hero.ability?.text && (
            <div className="w-full max-w-xl rounded-2xl border-2 border-white/25 bg-black/35 px-5 py-4 text-center shadow-lg shadow-black/30">
              {hero.ability.name && <h3 className="text-lg font-bold text-white">{hero.ability.name}</h3>}
              <p className="mt-1 font-semibold leading-relaxed text-white/90 whitespace-pre-line" lang="en">{hero.ability.text}</p>
            </div>
          )}
          <HeroTokens slug={hero.slug} />
          {hero.sidekick && (
            <div className="flex w-full max-w-xl flex-wrap items-center justify-center gap-x-5 gap-y-3 rounded-2xl border-2 border-white/25 bg-black/35 px-5 py-4 shadow-lg shadow-black/30">
              <SidekickAvatars name={hero.sidekick.name} size="lg" max={Infinity} />
              <div className="flex flex-col items-center gap-2 sm:items-start">
                <span className="text-xl font-black text-white"><SidekickCount name={hero.sidekick.name} />{hero.sidekick.name}</span>
                <div className="flex flex-wrap justify-center gap-2">
                  <AttackChip type={hero.sidekick.attack} />
                  <Chip solid><Heart className="size-3.5 fill-rose-400 text-rose-400" aria-hidden="true" />{hero.sidekick.hp}</Chip>
                </div>
              </div>
            </div>
          )}
          {!hero.ability?.text && !hero.sidekick && !hasTokens(hero.slug) && <p className="text-white/80">No ability published yet.</p>}
        </div>
      )}

      {siblings.length > 0 && (
        <Section title="More heroes from this set">
          <div className="grid gap-5 lg:grid-cols-2">{siblings.map((h) => <HeroRow key={h.slug} hero={h} />)}</div>
        </Section>
      )}

      {setMaps.length > 0 && (
        <Section title="More maps from this set">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{setMaps.map((m) => <MapCard key={m.id} map={m} />)}</div>
        </Section>
      )}
    </div>
  );
}

function HeroList() {
  const [q, setQ] = useQueryState("q");
  const [setId, setSetId] = useQueryState("set", "all");
  const [attack, setAttack] = useQueryState("attack", "all");
  const [sort, setSort] = useQueryState("sort", "new");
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
