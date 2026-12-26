import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, X, RotateCcw, Eye, EyeOff, Undo2, ChevronDown, ChevronUp } from "lucide-react";
import { usePersistedState } from "@/lib/usePersistedState";
import ImagePicker from "@/components/ImagePicker";
import { heroPickerOptions } from "@/lib/pickerOptions";
import { avatarSmall } from "@/lib/thumbs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DECKS, trackedHeroSlugs } from "@/data/decks";
import { ANY_OWNER, compareDeckCards } from "@/data/deckModel";
import { animateLayout, readPositions } from "@/lib/cardMotion";

// Card width in px for the Scale slider: sm, md (the usual size), lg.
const CARD_WIDTHS = [150, 185, 240];
const SCALE_LABELS = ["sm", "md", "lg"];

const CARD_TYPE_ORDER = ["attack", "versatile", "defense", "scheme"];
const CARD_TYPE_LABELS = {
  attack: "Attack",
  versatile: "Versatile",
  defense: "Defense",
  scheme: "Scheme",
};

function imagePath(path) {
  return `${import.meta.env.BASE_URL}${path}`;
}

function FilterChip({ active, onClick, children, count }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition-colors ${
        active
          ? "border-amber-300 bg-amber-400 text-zinc-950"
          : "border-zinc-600 bg-zinc-900 text-zinc-200 hover:border-amber-400"
      }`}
    >
      {children}
      {count !== undefined && (
        <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? "bg-zinc-950/20" : "bg-zinc-700"}`}>{count}</span>
      )}
    </button>
  );
}

/* One hero's deck tracker: played cards, filters, Reset deck (all copies back) and Clear (close this tracker). */
function HeroDeck({ selectedHero, onClear, onBack, scale }) {
  const [filtersOpen, setFiltersOpen] = usePersistedState("deck-filters-open", false); // the filter panel can be collapsed
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [hidePlayed, setHidePlayed] = useState(false);
  const gridRef = useRef(null);
  const layoutBefore = useRef(null); // card positions captured right before a change
  const captureLayout = (actedId = null) => {
    if (gridRef.current) layoutBefore.current = { actedId, positions: readPositions(gridRef.current) };
  };
  // Played cards are kept in memory only: a refresh or closing the tab starts every deck fresh.
  const [played, setPlayed] = useState({});
  const deck = DECKS[selectedHero.slug] ?? null;
  const cards = useMemo(() => {
    if (!deck) return [];
    return deck.cards
      .map((card) => ({ ...card, played: played[card.id] ?? 0 }))
      .sort((a, b) => {
        const typeOrder = CARD_TYPE_ORDER.indexOf(a.type) - CARD_TYPE_ORDER.indexOf(b.type);
        return typeOrder || Number(a.played === a.copies) - Number(b.played === b.copies) || compareDeckCards(a, b);
      });
  }, [deck, played]);
  const total = deck?.cards.reduce((sum, card) => sum + card.copies, 0) ?? 0;
  const playedTotal = cards.reduce((sum, card) => sum + card.played, 0);
  useLayoutEffect(() => {
    const before = layoutBefore.current;
    layoutBefore.current = null;
    if (before && gridRef.current) animateLayout(gridRef.current, before);
  }, [played]);
  const characters = deck?.characters ?? [];
  // Show the character filter as soon as the deck has at least one named character
  // (a hero without a sidekick, like Liz Sherman, still gets its own chip).
  const hasOwners = characters.some(({ id }) => id !== ANY_OWNER);
  const characterName = new Map(characters.map(({ id, name }) => [id, name]));
  const leftBy = (key, value) =>
    cards.filter((card) => card[key] === value).reduce((sum, card) => sum + card.copies - card.played, 0);
  const visibleCards = cards.filter(
    (card) =>
      (ownerFilter === "all" || card.owner === ownerFilter) &&
      (typeFilter === "all" || card.type === typeFilter) &&
      (!hidePlayed || card.played < card.copies),
  );
  const filtersActive = ownerFilter !== "all" || typeFilter !== "all" || hidePlayed;
  const typesInDeck = CARD_TYPE_ORDER.filter((type) => cards.some((card) => card.type === type));

  function updateCard(card, direction) {
    const current = played[card.id] ?? 0;
    const next = Math.max(0, Math.min(card.copies, current + direction));
    if (next === current) return;
    captureLayout(card.id);
    setPlayed((state) => ({ ...state, [card.id]: next }));
  }

  function resetDeck() {
    captureLayout();
    setPlayed({});
  }

  // One compact row right above the cards: the hero's avatar and name on the left, the buttons on the right.
  const titleRow = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <img src={avatarSmall(selectedHero.slug)} alt="" onError={(e) => { if (!e.currentTarget.dataset.fallback) { e.currentTarget.dataset.fallback = "1"; e.currentTarget.src = selectedHero.image; } }} className="size-9 shrink-0 rounded-lg object-cover" />
        <h3 className="truncate text-lg font-bold">{selectedHero.name}</h3>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {onBack && (
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="mr-1 size-4" /> Choose hero
          </Button>
        )}
        {deck && (
          <Button variant="outline" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
            {filtersOpen ? <ChevronUp className="mr-1 size-4" /> : <ChevronDown className="mr-1 size-4" />} Filters
          </Button>
        )}
        <Button variant="outline" onClick={onClear}>
          <X className="mr-1 size-4" /> Clear
        </Button>
        {deck && (
          <Button variant="outline" onClick={resetDeck}>
            <RotateCcw className="mr-1 size-4" /> Reset deck
          </Button>
        )}
      </div>
    </div>
  );

  return (
      <section className="space-y-5">
        {!deck && (
          <>
            {titleRow}
            <p className="text-sm text-zinc-400">Card images for this hero have not been added yet.</p>
          </>
        )}

        {deck && (
          <>
            <div className="grid grid-cols-3 gap-3 sm:max-w-xl">
              {[["Total", total], ["Played", playedTotal], ["Left", total - playedTotal]].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-center">
                  <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">{label}</p>
                  <p className="mt-1 text-2xl font-black text-amber-300">{value}</p>
                </div>
              ))}
            </div>
            {filtersOpen && <div className="space-y-3 rounded-xl border border-zinc-700 bg-zinc-900/80 p-3">
              {hasOwners && (
                <div role="group" aria-label="Filter by character" className="flex flex-wrap items-center gap-2">
                  <span className="w-20 text-xs font-semibold tracking-wide text-zinc-400 uppercase">Character</span>
                  <FilterChip active={ownerFilter === "all"} onClick={() => setOwnerFilter("all")}>All</FilterChip>
                  {characters.map(({ id, name }) => (
                    <FilterChip key={id} active={ownerFilter === id} onClick={() => setOwnerFilter(id)} count={leftBy("owner", id)}>
                      {name}
                    </FilterChip>
                  ))}
                </div>
              )}
              <div role="group" aria-label="Filter by card type" className="flex flex-wrap items-center gap-2">
                <span className="w-20 text-xs font-semibold tracking-wide text-zinc-400 uppercase">Type</span>
                <FilterChip active={typeFilter === "all"} onClick={() => setTypeFilter("all")}>All</FilterChip>
                {typesInDeck.map((type) => (
                  <FilterChip key={type} active={typeFilter === type} onClick={() => setTypeFilter(type)} count={leftBy("type", type)}>
                    {CARD_TYPE_LABELS[type]}
                  </FilterChip>
                ))}
                <Button variant="outline" size="sm" className="ml-auto cursor-pointer" aria-pressed={hidePlayed} onClick={() => setHidePlayed((v) => !v)}>
                  {hidePlayed ? <Eye className="mr-1 size-4" /> : <EyeOff className="mr-1 size-4" />}
                  {hidePlayed ? "Show played" : "Hide played"}
                </Button>
              </div>
              <p className="text-xs text-zinc-400">
                Showing {visibleCards.length} of {cards.length} cards. Numbers on the chips are copies still in the deck.
              </p>
            </div>}
            {visibleCards.length === 0 && (
              <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 p-6 text-center">
                <p className="text-zinc-300">No cards match these filters.</p>
                {filtersActive && (
                  <Button variant="outline" className="mt-3 cursor-pointer" onClick={() => { setOwnerFilter("all"); setTypeFilter("all"); setHidePlayed(false); }}>
                    Clear filters
                  </Button>
                )}
              </div>
            )}
            {titleRow}
            <div ref={gridRef} className="relative grid gap-2" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_WIDTHS[scale]}px, 1fr))` }}>
              {visibleCards.map((card) => {
                const remaining = card.copies - card.played;
                const exhausted = remaining === 0;
                return (
                  <article
                    key={card.id}
                    data-flip-id={card.id}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      updateCard(card, -1);
                    }}
                    className={`relative overflow-hidden rounded-lg border bg-zinc-900 shadow-md transition duration-300 ${exhausted ? "order-last border-zinc-800 opacity-45 grayscale" : "border-zinc-700 hover:z-10 hover:scale-105 hover:border-amber-400 hover:shadow-xl hover:shadow-amber-400/20"}`}
                  >
                    {/* Tap / left click sends one copy to the discard pile. */}
                    <button
                      type="button"
                      aria-disabled={exhausted}
                      aria-label={`${card.title}${hasOwners ? `, ${characterName.get(card.owner)}` : ""}. ${remaining} of ${card.copies} copies left. Play one copy.`}
                      onClick={() => updateCard(card, 1)}
                      className={`block w-full text-left outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${exhausted ? "cursor-default" : "cursor-pointer"}`}
                    >
                      <img src={imagePath(card.image)} alt={card.title} loading="lazy" decoding="async" className="aspect-63/88 w-full object-cover" />
                    </button>
                    <div className="pointer-events-none absolute right-2.5 top-3 rounded-full border-2 border-amber-200 bg-zinc-950 px-2.5 py-1 text-sm font-black text-amber-200 shadow-lg">
                      {remaining} / {card.copies}
                    </div>
                    {/* {hasOwners && (
                      <span className={`absolute bottom-2 left-2 max-w-[80%] truncate rounded-full px-2 py-0.5 text-[11px] font-bold shadow ${card.owner === ANY_OWNER ? "bg-zinc-950/85 text-zinc-200" : "bg-amber-400 text-zinc-950"}`}>
                        {characterName.get(card.owner)}
                      </span>
                    )} */}
                    {exhausted && <div className="animate-in fade-in zoom-in-90 pointer-events-none absolute inset-0 flex items-center justify-center bg-zinc-950/55 duration-500"><span className="rounded-full border border-zinc-300 bg-zinc-950/90 px-3 py-1 text-sm font-black uppercase tracking-wider text-zinc-100">Played</span></div>}
                    {/* Touch-friendly "return one copy" (replaces right click on phones). */}
                    {card.played > 0 && (
                      <button
                        type="button"
                        aria-label={`Return one copy of ${card.title} to the deck`}
                        title="Return one copy"
                        onClick={() => updateCard(card, -1)}
                        className="absolute right-3 bottom-3 z-10 flex size-8 cursor-pointer items-center justify-center rounded-full border-2 border-emerald-300 bg-zinc-950 text-emerald-300 shadow-lg transition-colors outline-none hover:bg-emerald-400 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-amber-300"
                      >
                        <Undo2 className="size-5" aria-hidden="true" />
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>
  );
}

export default function DeckTracker({ heroes, isLoading }) {
  const [selectedSlug, setSelectedSlug] = useState("");
  const [scale, setScale] = usePersistedState("deck-tracker-scale", 1); // 0 = sm, 1 = md, 2 = lg
  const [secondSlug, setSecondSlug] = useState(""); // an optional second tracker, shown under the first one
  const [search, setSearch] = useState("");
  const [onlyWithDecks, setOnlyWithDecks] = useState(false);
  const selectedHero = heroes.find(({ slug }) => slug === selectedSlug);
  const secondHero = heroes.find(({ slug }) => slug === secondSlug);
  const heroOptions = useMemo(() => heroPickerOptions(heroes, "— add a second hero —"), [heroes]);

  const filteredHeroes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return heroes.filter(
      ({ name, slug }) =>
        name.toLowerCase().includes(query) && (!onlyWithDecks || trackedHeroSlugs.has(slug)),
    );
  }, [heroes, search, onlyWithDecks]);

  function chooseHero(slug) {
    // Opening a hero always starts from a full deck (HeroDeck is created fresh); Clear brings back the list of all heroes.
    setSelectedSlug(slug);
    setSecondSlug("");
    setSearch(""); // the hero search box always starts empty when returning to the list
  }

  if (selectedHero) {
    return (
      <div className="space-y-8">
        <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/80 p-4">
          <p className="text-sm text-zinc-400">Tap or click a card to send one copy to discard. Use the green return button on the card (or right click) to bring one copy back.</p>
          <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
            <label className="grid w-48 gap-1 text-xs font-semibold text-zinc-300">
              <span>Scale</span>
              <input type="range" min={0} max={2} step={1} value={scale} onChange={(e) => setScale(Number(e.target.value))} aria-valuetext={SCALE_LABELS[scale]} className="w-full cursor-pointer accent-amber-400" />
              <span className="flex justify-between text-[11px] font-normal uppercase text-zinc-400" aria-hidden="true">
                {SCALE_LABELS.map((label, i) => <span key={label} className={i === scale ? "font-bold text-amber-300" : ""}>{label}</span>)}
              </span>
            </label>
            <div className="grid w-64 max-w-full gap-1 text-xs font-semibold text-zinc-300">
              <span>Second hero <span className="font-normal text-zinc-400">(its deck appears under the first)</span></span>
              <ImagePicker options={heroOptions} value={secondSlug} onChange={setSecondSlug} label="Second hero" wide={false} />
            </div>
          </div>
        </div>
        <HeroDeck key={selectedHero.slug} scale={scale} selectedHero={selectedHero} onClear={() => chooseHero("")} onBack={() => chooseHero("")} />
        {secondHero && <HeroDeck key={`second-${secondHero.slug}`} scale={scale} selectedHero={secondHero} onClear={() => setSecondSlug("")} />}
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4">
        <h3 className="text-lg font-bold">Choose a hero</h3>
        <p className="mt-1 text-sm text-zinc-400">Choose a hero to track every copy in their deck.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Input className="max-w-md border-zinc-700 bg-zinc-950" value={search} onChange={(event) => setSearch(event.target.value)} autoFocus placeholder="Search heroes..." />
          <FilterChip active={onlyWithDecks} onClick={() => setOnlyWithDecks((v) => !v)} count={trackedHeroSlugs.size}>
            Only heroes with decks
          </FilterChip>
        </div>
      </div>
      {isLoading ? <p className="text-zinc-400">Loading heroes…</p> : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10">
          {filteredHeroes.map((hero) => {
            const deckAvailable = trackedHeroSlugs.has(hero.slug);
            return (
              <button key={hero.slug} type="button" onClick={() => chooseHero(hero.slug)} className={`group relative cursor-pointer overflow-hidden rounded-lg border bg-zinc-900 text-left transition hover:border-amber-400 ${deckAvailable ? "border-amber-400/60" : "border-zinc-800 opacity-70"}`}>
                <img src={hero.image} alt="" className="aspect-3/4 w-full object-cover" loading="lazy" />
                {/* {deckAvailable && <span className="absolute top-1 right-1 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-zinc-950">DECK</span>} */}
                <span className="block truncate px-2 py-2 text-center text-xs font-semibold text-zinc-100">{hero.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
