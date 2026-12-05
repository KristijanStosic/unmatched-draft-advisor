import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Swords,
  Search,
  BarChart3,
  CheckCheck,
  Menu,
  X,
  Users,
  Dices,
  Layers3,
  Map as MapIcon,
  Scale,
  Shuffle,
  ChevronDown,
  Wrench,
  BookOpen,
  Skull,
  Ghost,
} from "lucide-react";
import RandomMapGenerator from "@/components/RandomMapGenerator";
import MatchupGenerator from "@/components/MatchupGenerator";
import GameInfo from "@/components/GameInfo";
import RandomHeroGenerator from "@/components/RandomHeroGenerator";
import DeckTracker from "@/components/DeckTracker";
import HeroCard from "@/components/HeroCard";
import RosterPanel from "@/components/RosterPanel";
import StatisticsDialog from "@/components/StatisticsDialog";
import DraftFlow from "@/components/DraftFlow";
import MatchupExplorer from "@/components/MatchupExplorer";
import { parseMatchupCsv, parseOverallWinRatesCsv } from "@/lib/csvParser";
import { buildMatchupIndex, analyzePool } from "@/lib/draftAnalysis";
import { loadRoster, saveRoster, clearRoster } from "@/lib/storage";

const MATCHUPS_FILE = "hero-matchups-unmatched.csv";
const OVERALL_FILE = "hero-win-rates-unmatched.csv";

// Header navigation: items are grouped. On desktop every group is a dropdown,
// on phones the hamburger panel lists the groups one under another.
const GAME_TEXT = {
  "game-heroes": ["Heroes", "Every hero with HP, move, attack type, sidekick and special ability."],
  "game-maps": ["Maps", "All boards with their start spaces. Adventure boards also show the villain space."],
  "game-sets": ["Sets", "Every set with its heroes, plus the villains, minions and maps of Adventures sets."],
  "game-villains": ["Villains", "Adventure villains: health by player count, win and lose conditions and mechanics."],
  "game-minions": ["Minions", "Adventure minions with their card lists."],
};

function NavGroup({ label, icon: Icon, active = false, open, onToggle, children }) {
  return (
    <div role="group" aria-label={label} data-nav-group className="relative">
      <p className="mb-1 px-1 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase md:hidden">
        {label}
      </p>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={onToggle}
        className={`hidden min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-1.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-amber-300 md:inline-flex ${
          active || open
            ? "border-amber-400/60 bg-amber-400/15 text-amber-200"
            : "border-zinc-700/60 bg-zinc-900/60 text-zinc-200 hover:bg-zinc-800"
        }`}
      >
        <Icon className="size-4" aria-hidden="true" />
        {label}
        <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      <div
        className={`flex flex-col gap-1 rounded-xl border border-zinc-700/60 bg-zinc-900/60 p-1 md:absolute md:top-full md:right-0 md:z-40 md:mt-2 md:min-w-56 md:border-zinc-600 md:bg-zinc-900 md:p-1.5 md:shadow-2xl md:shadow-black/50 ${open ? "md:flex" : "md:hidden"}`}
      >
        {children}
      </div>
    </div>
  );
}

function NavItem({ icon: Icon, active = false, onClick, children, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-start gap-2 rounded-lg px-3 py-1.5 text-left text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-amber-300 md:min-h-9 ${
        active
          ? "bg-amber-400 text-zinc-950 shadow-sm shadow-black/20"
          : "text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50"
      }`}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {children}
    </button>
  );
}

export default function App() {
  const [heroes, setHeroes] = useState([]);
  const [matchups, setMatchups] = useState([]);
  const [overall, setOverall] = useState(new Map());
  const [roster, setRoster] = useState(loadRoster);
  const [screen, setScreen] = useState("roster");
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState(null);
  const navigationToggle = useRef(null);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isSaved, setIsSaved] = useState(true);
  const [statsOpen, setStatsOpen] = useState(false);
  const [matchupsOpen, setMatchupsOpen] = useState(false);
  const [draftBans, setDraftBans] = useState([]);
  const [statsMode, setStatsMode] = useState("roster");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const paths = [MATCHUPS_FILE, OVERALL_FILE].map(
          (name) => `${import.meta.env.BASE_URL}data/${name}`,
        );
        const responses = await Promise.all(
          paths.map((path) => fetch(path, { cache: "no-store" })),
        );
        if (!responses[0].ok || !responses[1].ok)
          throw new Error("Nedostaje jedan od CSV fajlova u public/data.");
        const [matchText, overallText] = await Promise.all(
          responses.map((response) => response.text()),
        );
        const parsed = parseMatchupCsv(matchText);
        const parsedOverall = parseOverallWinRatesCsv(overallText);
        if (active) {
          setHeroes(parsed.heroes);
          setMatchups(parsed.matchups);
          setOverall(parsedOverall);
        }
      } catch (e) {
        if (active) setError(e.message);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const available = useMemo(() => new Set(heroes.map((h) => h.slug)), [heroes]);
  const selected = useMemo(
    () => heroes.filter((h) => roster.includes(h.slug)),
    [heroes, roster],
  );
  const validRoster = useMemo(
    () => roster.filter((slug) => available.has(slug)),
    [roster, available],
  );
  const index = useMemo(() => buildMatchupIndex(matchups), [matchups]);
  const rosterStats = useMemo(
    () => analyzePool(heroes, validRoster, index),
    [heroes, validRoster, index],
  );
  const filtered = useMemo(
    () =>
      heroes.filter((h) =>
        h.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [heroes, search],
  );

  function toggleHero(slug) {
    setRoster((old) =>
      old.includes(slug) ? old.filter((s) => s !== slug) : [...old, slug],
    );
    setIsSaved(false);
  }
  const allHeroesSelected =
    heroes.length > 0 && validRoster.length === heroes.length;
  // Toggle: select every hero, or clear the roster when everyone is already selected.
  function toggleAllHeroes() {
    setRoster(allHeroesSelected ? [] : heroes.map((hero) => hero.slug));
    setIsSaved(false);
  }

  function save() {
    if (saveRoster(roster)) {
      setIsSaved(true);
      setError("");
    } else setError("Roster nije sačuvan.");
  }
  function reset() {
    if (!window.confirm("Resetovati ceo roster?")) return;
    if (clearRoster()) {
      setRoster([]);
      setIsSaved(true);
    } else setError("Roster nije moguće obrisati.");
  }
  function showStats(mode) {
    setStatsMode(mode);
    setStatsOpen(true);
  }

  function selectScreen(nextScreen) {
    setScreen(nextScreen);
    if (nextScreen !== "hero-generator") setSearch("");
    if (navigationOpen) navigationToggle.current?.focus();
    setNavigationOpen(false);
    setOpenGroup(null);
  }
  const toggleGroup = (name) => setOpenGroup((current) => (current === name ? null : name));
  useEffect(() => {
    if (!openGroup) return undefined;
    const close = (event) => {
      if (!event.target.closest?.("[data-nav-group]")) setOpenGroup(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [openGroup]);

  return (
    <>
      <div className="app-shell min-h-screen text-zinc-100">
        <header
          className="sticky top-0 z-20 border-b border-zinc-700/70 bg-zinc-950/80 shadow-lg shadow-black/10 backdrop-blur-md"
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            setOpenGroup(null);
            if (!navigationOpen) return;
            setNavigationOpen(false);
            navigationToggle.current?.focus();
          }}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 md:gap-4 md:py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-linear-to-br from-amber-300 to-orange-500 text-zinc-950 shadow-md shadow-amber-500/20">
                <Swords className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-xl font-black tracking-wider text-zinc-50">
                  UNMATCHED
                </h1>
                <p className="text-xs font-medium text-amber-300/90">
                  Draft Assistant
                </p>
              </div>
            </div>
            <Button
              ref={navigationToggle}
              type="button"
              variant="outline"
              className="h-11 w-11 md:hidden"
              aria-label={navigationOpen ? "Close menu" : "Open menu"}
              aria-expanded={navigationOpen}
              aria-controls="header-navigation"
              onClick={() => setNavigationOpen((open) => !open)}
            >
              {navigationOpen ? (
                <X aria-hidden="true" />
              ) : (
                <Menu aria-hidden="true" />
              )}
            </Button>
            <div
              id="header-navigation"
              className={`${navigationOpen ? "flex" : "hidden"} max-h-[calc(100dvh-4rem)] w-full flex-col gap-4 overflow-y-auto md:flex md:max-h-none md:w-full md:flex-row md:items-center md:justify-start md:overflow-visible lg:w-auto lg:flex-1 lg:justify-end`}
            >
              <nav
                aria-label="Navigation"
                className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-center md:gap-2"
              >
                <NavGroup label="Draft" icon={Swords} active={["roster", "simulator"].includes(screen)} open={openGroup === "Draft"} onToggle={() => toggleGroup("Draft")}>
                  <NavItem
                    icon={Users}
                    active={screen === "roster"}
                    onClick={() => selectScreen("roster")}
                  >
                    Roster
                  </NavItem>
                  <NavItem
                    icon={Swords}
                    active={screen === "simulator"}
                    onClick={() => selectScreen("simulator")}
                  >
                    Draft Simulator
                  </NavItem>
                </NavGroup>
                <NavGroup label="Tools" icon={Wrench} active={["maps", "matchup-generator", "hero-generator", "deck-tracker"].includes(screen)} open={openGroup === "Tools"} onToggle={() => toggleGroup("Tools")}>
                  <NavItem
                    icon={MapIcon}
                    active={screen === "maps"}
                    onClick={() => selectScreen("maps")}
                    label="Random Map Generator"
                  >
                    Random Maps
                  </NavItem>
                  <NavItem
                    icon={Shuffle}
                    active={screen === "matchup-generator"}
                    onClick={() => selectScreen("matchup-generator")}
                    label="Random Matchup Generator"
                  >
                    Random Matchups
                  </NavItem>
                  <NavItem
                    icon={Dices}
                    active={screen === "hero-generator"}
                    onClick={() => selectScreen("hero-generator")}
                    label="Random Hero Generator"
                  >
                    Random Heroes
                  </NavItem>
                  <NavItem
                    icon={Layers3}
                    active={screen === "deck-tracker"}
                    onClick={() => selectScreen("deck-tracker")}
                    label="Deck Tracker"
                  >
                    Deck Tracker
                  </NavItem>
                </NavGroup>
                <NavGroup label="Game" icon={BookOpen} active={screen.startsWith("game-")} open={openGroup === "Game"} onToggle={() => toggleGroup("Game")}>
                  <NavItem icon={Users} active={screen === "game-heroes"} onClick={() => selectScreen("game-heroes")}>
                    Heroes
                  </NavItem>
                  <NavItem icon={MapIcon} active={screen === "game-maps"} onClick={() => selectScreen("game-maps")}>
                    Maps
                  </NavItem>
                  <NavItem icon={Layers3} active={screen === "game-sets"} onClick={() => selectScreen("game-sets")}>
                    Sets
                  </NavItem>
                  <NavItem icon={Skull} active={screen === "game-villains"} onClick={() => selectScreen("game-villains")}>
                    Villains
                  </NavItem>
                  <NavItem icon={Ghost} active={screen === "game-minions"} onClick={() => selectScreen("game-minions")}>
                    Minions
                  </NavItem>
                </NavGroup>
                <NavGroup label="Statistics" icon={BarChart3} open={openGroup === "Statistics"} onToggle={() => toggleGroup("Statistics")}>
                  <NavItem
                    icon={BarChart3}
                    label="Overall Statistics"
                    onClick={() => {
                      setNavigationOpen(false);
                      setOpenGroup(null);
                      showStats("overall");
                    }}
                  >
                    Statistics
                  </NavItem>
                  <NavItem
                    icon={Scale}
                    label="Matchup Explorer"
                    onClick={() => {
                      setNavigationOpen(false);
                      setOpenGroup(null);
                      setMatchupsOpen(true);
                    }}
                  >
                    Matchups
                  </NavItem>
                </NavGroup>
              </nav>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">
                {screen.startsWith("game-")
                  ? GAME_TEXT[screen][0]
                  : screen === "matchup-generator"
                  ? "Random Matchup Generator"
                  : screen === "hero-generator"
                  ? "Random Hero Generator"
                  : screen === "deck-tracker"
                    ? "Deck Tracker"
                    : screen === "maps"
                      ? "Random Map Generator"
                      : screen === "roster"
                        ? "Heroes database"
                        : "Draft Simulator"}
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                {screen.startsWith("game-")
                  ? GAME_TEXT[screen][1]
                  : screen === "matchup-generator"
                  ? "Draw a random 1 v 1 or 2 v 2 from chosen sets and see it on the map."
                  : screen === "hero-generator"
                  ? "Build tiers and draw heroes without repeats."
                  : screen === "deck-tracker"
                    ? "Track card copies and discard piles for a selected hero."
                    : screen === "maps"
                      ? "Generate random maps for every table. Maps may repeat between tables."
                      : screen === "roster"
                        ? "Choose heroes and save your roster"
                        : "Choose 4, 5 or 6 heroes per player, with pre-bans inside the simulator."}
              </p>
            </div>
            {!screen.startsWith("game-") && (
              <div className="flex gap-2">
                <Badge variant="outline">{heroes.length} heroes</Badge>
                <Badge variant="outline">{matchups.length} matchups</Badge>
              </div>
            )}
          </section>
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-900 bg-red-950/50 p-4 text-sm text-red-300"
            >
              {error}
            </div>
          )}
          {/* Keep generated tables mounted while switching between screens. */}
          <div hidden={screen !== "maps"}>
            <RandomMapGenerator />
          </div>
          <div hidden={screen !== "matchup-generator"}>
            <MatchupGenerator heroes={heroes} index={index} isLoading={isLoading} />
          </div>
          <div hidden={screen !== "hero-generator"}>
            <RandomHeroGenerator heroes={heroes} isLoading={isLoading} />
          </div>
          <div hidden={screen !== "deck-tracker"}>
            <DeckTracker heroes={heroes} isLoading={isLoading} />
          </div>
          {screen.startsWith("game-") ? (
            <GameInfo section={screen} />
          ) : screen === "maps" ||
          screen === "matchup-generator" ||
          screen === "hero-generator" ||
          screen === "deck-tracker" ? null : screen === "simulator" ? (
            <DraftFlow
              onBannedChange={setDraftBans}
              heroes={heroes}
              available={validRoster}
              index={index}
              overall={overall}
            />
          ) : isLoading && !heroes.length ? (
            <div className="p-10 text-center text-zinc-400">
              Loading CSV data...
            </div>
          ) : (
            <>
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-bold">Available heroes</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      className="cursor-pointer"
                      variant="outline"
                      onClick={toggleAllHeroes}
                      disabled={heroes.length === 0}
                    >
                      {allHeroesSelected ? (
                        <X className="mr-2 h-4 w-4" />
                      ) : (
                        <CheckCheck className="mr-2 h-4 w-4" />
                      )}
                      {allHeroesSelected ? "Deselect All" : "Select All"}
                    </Button>
                    <div className="relative w-full sm:w-64">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                      <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search heroes..."
                        className="border-zinc-700 bg-zinc-900 pl-9"
                      />
                    </div>
                  </div>
                </div>
                {filtered.length ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 2xl:grid-cols-12">
                    {filtered.map((hero) => (
                      <HeroCard
                        key={hero.slug}
                        hero={hero}
                        mode="roster"
                        isSelected={roster.includes(hero.slug)}
                        onToggle={toggleHero}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-zinc-800 p-8 text-center text-zinc-400">
                    No heroes to show.
                  </div>
                )}
              </section>
              <Separator className="bg-zinc-800" />
              <RosterPanel
                heroes={selected}
                onRemove={toggleHero}
                onSave={save}
                onReset={reset}
                isSaved={isSaved}
                onStatistics={() => showStats("roster")}
              />
            </>
          )}
        </main>
        <MatchupExplorer
          available={validRoster}
          banned={draftBans}
          open={matchupsOpen}
          onOpenChange={setMatchupsOpen}
          heroes={heroes}
          index={index}
        />
        <StatisticsDialog
          key={`${statsMode}-${statsOpen}`}
          open={statsOpen}
          onOpenChange={setStatsOpen}
          initialMode={statsMode}
          heroes={heroes}
          rosterStats={rosterStats}
          overallStats={overall}
        />
      </div>

      <footer className="border-t border-zinc-800 bg-zinc-950 px-4 py-6 text-center text-xs leading-5 text-zinc-400">
        <div className="mx-auto max-w-4xl">
          <p>
            UMDA is an unofficial fan project, made for personal use and
            practices. Unmatched and all related art and trademarks belong to{" "}
            <a
              href="https://restorationgames.com/"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-amber-300 underline underline-offset-2 hover:text-amber-200"
            >
              Restoration Games.
            </a>
          </p>

          <p>
            Data rights are retained by{" "}
            <a
              href="https://tabletopleague.com"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-amber-300 underline underline-offset-2 hover:text-amber-200"
            >
              Tabletop League
            </a>
            . Statistics may be used free of charge for personal, community, and
            other non-commercial purposes.
          </p>
        </div>
      </footer>
    </>
  );
}
