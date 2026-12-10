import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import KeepAlive, { PageFallback } from "@/components/layout/KeepAlive";

import { analyzePool } from "@/lib/draftAnalysis";
import { pageFor } from "@/lib/navigation";
import RosterPage from "@/pages/RosterPage";
import DraftPage from "@/pages/DraftPage";
import NotFoundPage from "@/pages/NotFoundPage";
import { TOOL_PAGES } from "@/pages/toolPages";

import { useAppData } from "@/context/appDataContext";
const GameRoutes = lazy(() => import("@/components/game/GameRoutes"));
const StatisticsDialog = lazy(() => import("@/components/StatisticsDialog"));
const MatchupExplorer = lazy(() => import("@/components/MatchupExplorer"));

const APP_NAME = "Unmatched Draft Assistant";

/* true from the first time `value` is true onwards: lets a dialog load its code on first open only. */
function useOnceTrue(value) {
  const [seen, setSeen] = useState(value);
  if (value && !seen) setSeen(true);
  return seen;
}

export default function AppLayout() {
  const { pathname } = useLocation();
  const { heroes, allHeroes, matchups, overall, index, validRoster, draftBans, error } = useAppData();
  const [statsOpen, setStatsOpen] = useState(false);
  const [statsMode, setStatsMode] = useState("roster");
  const [matchupsOpen, setMatchupsOpen] = useState(false);
  const statsLoaded = useOnceTrue(statsOpen);
  const matchupsLoaded = useOnceTrue(matchupsOpen);

  const page = pageFor(pathname);
  const isGame = pathname.startsWith("/game");
  const rosterStats = useMemo(
    () => (statsLoaded ? analyzePool(heroes, validRoster, index) : null),
    [statsLoaded, heroes, validRoster, index],
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  useEffect(() => {
    document.title = page ? `${page.title} · ${APP_NAME}` : APP_NAME;
  }, [page]);

  const keepAlivePaths = new Set(TOOL_PAGES.map((tool) => tool.path));

  return (
    <>
      <div className="app-shell min-h-screen text-zinc-100">
        <Header
          onOpenStats={() => {
            setStatsMode("overall");
            setStatsOpen(true);
          }}
          onOpenMatchups={() => setMatchupsOpen(true)}
        />
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
          {page && (
            <section className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">{page.title}</h2>
                <p className="mt-1 text-sm text-zinc-400">{page.description}</p>
              </div>
              {!isGame && (
                <div className="flex gap-2">
                  <Badge variant="outline">{heroes.length} heroes</Badge>
                  <Badge variant="outline">{matchups.length} matchups</Badge>
                </div>
              )}
            </section>
          )}
          {error && (
            <div role="alert" className="rounded-lg border border-red-900 bg-red-950/50 p-4 text-sm text-red-300">
              {error}
            </div>
          )}
          {TOOL_PAGES.map(({ path, Component }) => (
            <KeepAlive key={path} active={pathname === path}>
              <Component />
            </KeepAlive>
          ))}
          {!keepAlivePaths.has(pathname) && (
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<RosterPage />} />
                <Route path="/draft" element={<DraftPage />} />
                <Route path="/game/*" element={<GameRoutes />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          )}
        </main>
        {matchupsLoaded && (
          <Suspense fallback={null}>
            <MatchupExplorer available={validRoster} banned={draftBans} open={matchupsOpen} onOpenChange={setMatchupsOpen} heroes={allHeroes} index={index} />
          </Suspense>
        )}
        {statsLoaded && (
          <Suspense fallback={null}>
            <StatisticsDialog
              key={`${statsMode}-${statsOpen}`}
              open={statsOpen}
              onOpenChange={setStatsOpen}
              initialMode={statsMode}
              heroes={heroes}
              rosterStats={rosterStats}
              overallStats={overall}
            />
          </Suspense>
        )}
      </div>
      <Footer />
    </>
  );
}
