import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { BarChart3, BookOpen, ChevronDown, Dices, Layers3, Map as MapIcon, Menu, Scale, Shuffle, Swords, Trophy, Users, Wrench, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NAV_GROUPS, PAGES, pageFor } from "@/lib/navigation";

const ICONS = { users: Users, swords: Swords, map: MapIcon, shuffle: Shuffle, dices: Dices, layers: Layers3, tiers: Users, trophy: Trophy };
const GROUP_ICONS = { Draft: Swords, Tools: Wrench, Game: BookOpen, Statistics: BarChart3 };

const itemClass = (active) =>
  `inline-flex min-h-11 w-full cursor-pointer items-center justify-start gap-2 rounded-lg px-3 py-1.5 text-left text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-amber-300 md:min-h-9 ${
    active ? "bg-amber-400 text-zinc-950 shadow-sm shadow-black/20" : "text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50"
  }`;

function NavGroup({ label, active = false, open, onToggle, children }) {
  const Icon = GROUP_ICONS[label];
  return (
    <div role="group" aria-label={label} data-nav-group className="relative">
      <p className="mb-1 px-1 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase md:hidden">{label}</p>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={onToggle}
        className={`hidden min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-1.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-amber-300 md:inline-flex ${
          active || open ? "border-amber-400/60 bg-amber-400/15 text-amber-200" : "border-zinc-700/60 bg-zinc-900/60 text-zinc-200 hover:bg-zinc-800"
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

function NavButton({ icon: Icon, onClick, label, children }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={itemClass(false)}>
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {children}
    </button>
  );
}

/* The sticky top bar. Pages are real links; Statistics and Matchups open dialogs. */
export default function Header({ onOpenStats, onOpenMatchups }) {
  const { pathname } = useLocation();
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState(null);
  const navigationToggle = useRef(null);
  const activeGroup = pageFor(pathname)?.group;

  const closeMenus = () => {
    if (navigationOpen) navigationToggle.current?.focus();
    setNavigationOpen(false);
    setOpenGroup(null);
  };
  const toggleGroup = (name) => setOpenGroup((current) => (current === name ? null : name));
  const runAndClose = (action) => () => {
    setNavigationOpen(false);
    setOpenGroup(null);
    action();
  };

  useEffect(() => {
    if (!openGroup) return undefined;
    const close = (event) => {
      if (!event.target.closest?.("[data-nav-group]")) setOpenGroup(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [openGroup]);

  return (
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
        <NavLink to="/" end className="flex items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-amber-300" aria-label="Unmatched Draft Assistant, home">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-linear-to-br from-amber-300 to-orange-500 text-zinc-950 shadow-md shadow-amber-500/20">
            <Swords className="h-6 w-6" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-xl font-black tracking-wider text-zinc-50">UNMATCHED</span>
            <span className="block text-xs font-medium text-amber-300/90">Draft Assistant</span>
          </span>
        </NavLink>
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
          {navigationOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </Button>
        <div
          id="header-navigation"
          className={`${navigationOpen ? "flex" : "hidden"} max-h-[calc(100dvh-4rem)] w-full flex-col gap-4 overflow-y-auto md:flex md:max-h-none md:w-full md:flex-row md:items-center md:justify-start md:overflow-visible lg:w-auto lg:flex-1 lg:justify-end`}
        >
          <nav aria-label="Navigation" className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-center md:gap-2">
            {NAV_GROUPS.map((group) => (
              <NavGroup key={group} label={group} active={activeGroup === group} open={openGroup === group} onToggle={() => toggleGroup(group)}>
                {PAGES.filter((page) => page.group === group).map((page) => {
                  const Icon = ICONS[page.icon];
                  return (
                    <NavLink key={page.path} to={page.path} end={page.path === "/"} aria-label={page.ariaLabel} onClick={closeMenus} className={({ isActive }) => itemClass(isActive)}>
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      {page.label}
                    </NavLink>
                  );
                })}
              </NavGroup>
            ))}
            <NavGroup label="Statistics" open={openGroup === "Statistics"} onToggle={() => toggleGroup("Statistics")}>
              <NavButton icon={BarChart3} label="Overall Statistics" onClick={runAndClose(onOpenStats)}>Statistics</NavButton>
              <NavButton icon={Scale} label="Matchup Explorer" onClick={runAndClose(onOpenMatchups)}>Matchups</NavButton>
            </NavGroup>
          </nav>
        </div>
      </div>
    </header>
  );
}
