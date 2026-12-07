/* One entry per page of the header menu (plain data, no React). `icon` is a key of ICONS in Header.jsx;
   `title` and `description` feed the page heading. */
export const NAV_GROUPS = ["Draft", "Tools", "Game"];

export const PAGES = [
  { path: "/", group: "Draft", label: "Roster", icon: "users", title: "Heroes database", description: "Choose heroes and save your roster" },
  { path: "/draft", group: "Draft", label: "Draft Simulator", icon: "swords", title: "Draft Simulator", description: "Choose 4, 5 or 6 heroes per player, with pre-bans inside the simulator." },
  { path: "/tools/maps", group: "Tools", label: "Random Maps", ariaLabel: "Random Map Generator", icon: "map", title: "Random Map Generator", description: "Generate random maps for every table. Maps may repeat between tables." },
  { path: "/tools/matchups", group: "Tools", label: "Random Matchups", ariaLabel: "Random Matchup Generator", icon: "shuffle", title: "Random Matchup Generator", description: "Draw a random 1 v 1 or 2 v 2 from chosen sets and see it on the map." },
  { path: "/tools/heroes", group: "Tools", label: "Random Heroes", ariaLabel: "Random Hero Generator", icon: "dices", title: "Random Hero Generator", description: "Build tiers and draw heroes without repeats." },
  { path: "/tools/tiers", group: "Tools", label: "Hero Tiers", ariaLabel: "Hero Tier Generator", icon: "tiers", title: "Hero Tier Generator", description: "Include or exclude heroes, draw two heroes per player and split them into tiers." },
  { path: "/tools/swiss", group: "Tools", label: "Swiss Tournament", ariaLabel: "Swiss Tournament", icon: "trophy", title: "Swiss Tournament", description: "Run Swiss tournaments in groups: pairings, results, tie-breakers and standings." },
  { path: "/tools/deck-tracker", group: "Tools", label: "Deck Tracker", ariaLabel: "Deck Tracker", icon: "layers", title: "Deck Tracker", description: "Track card copies and discard piles for a selected hero." },
  { path: "/game/heroes", group: "Game", label: "Heroes", icon: "users", title: "Heroes", description: "Every hero with HP, move, attack type, sidekick and special ability." },
  { path: "/game/maps", group: "Game", label: "Maps", icon: "map", title: "Maps", description: "All boards with their start spaces. Adventure boards also show the villain space." },
  { path: "/game/sets", group: "Game", label: "Sets", icon: "layers", title: "Sets", description: "Every set with its heroes, plus the villains, minions and maps of Adventures sets." },
];

/* The menu entry a URL belongs to: /game/heroes/alice belongs to /game/heroes. */
export function pageFor(pathname) {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return PAGES.find((page) => page.path === clean) ?? PAGES.find((page) => page.path !== "/" && clean.startsWith(`${page.path}/`)) ?? null;
}
