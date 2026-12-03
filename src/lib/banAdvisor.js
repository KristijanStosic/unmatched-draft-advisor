import { matchup, recommendOpponentBans, recommendSelfBans } from "./draftStrategy.js";

// Average WR of `hero` against every hero in `against`. Missing data is skipped
// (not treated as 50%), so the UI can show how much of the number is real data.
function averageRate(index, hero, against) {
  let games = 0;
  let wins = 0;
  let covered = 0;
  for (const other of against) {
    const data = matchup(index, hero, other);
    if (!data) continue;
    games += data.games;
    wins += data.wins;
    covered++;
  }
  return { rate: games ? (wins / games) * 100 : null, games, covered, possible: against.length };
}

// Worst single matchup for `hero` vs. `against` (lowest WR with at least one game).
function worstMatchup(index, hero, against) {
  let worst = null;
  for (const other of against) {
    const data = matchup(index, hero, other);
    if (data && (!worst || data.rate < worst.rate)) worst = { slug: other, ...data };
  }
  return worst;
}

function bestMatchup(index, hero, against) {
  let best = null;
  for (const other of against) {
    const data = matchup(index, hero, other);
    if (data && (!best || data.rate > best.rate)) best = { slug: other, ...data };
  }
  return best;
}

const meanScore = (rows) => {
  const scores = rows.map((r) => r.score).filter(Number.isFinite);
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
};

/**
 * Enrich already-ranked opponent-ban rows (from recommendOpponentBans).
 *   rows       – ranked rows; each `slug` is the hero that would be banned
 *   banTeam    – the heroes of the player who is banning (the ones being threatened)
 * Extra fields: threat (banned hero's avg WR vs banTeam), toughest (banTeam hero it beats most),
 * gain (projected score vs. the average alternative).
 */
export function enrichOpponentBan(index, rows, banTeam) {
  const avg = meanScore(rows);
  return rows.map((row, i) => {
    const vs = averageRate(index, row.slug, banTeam);
    return {
      ...row,
      rank: i + 1,
      kind: "opponent-ban",
      threat: vs.rate,
      threatGames: vs.games,
      coverage: `${vs.covered}/${vs.possible}`,
      toughest: bestMatchup(index, row.slug, banTeam),
      gain: row.score != null && avg != null ? row.score - avg : null,
    };
  });
}

/**
 * Enrich already-ranked self-ban rows (from recommendSelfBans).
 *   rows    – ranked rows; each `slug` is the hero that would be self-banned
 *   against – opposing heroes it would face
 * Extra fields: exposure (its avg WR vs `against`; low = liability), worst (hardest opposing hero), gain.
 */
export function enrichSelfBan(index, rows, against) {
  const avg = meanScore(rows);
  return rows.map((row, i) => {
    const vs = averageRate(index, row.slug, against);
    return {
      ...row,
      rank: i + 1,
      kind: "self-ban",
      exposure: vs.rate,
      exposureGames: vs.games,
      coverage: `${vs.covered}/${vs.possible}`,
      worst: worstMatchup(index, row.slug, against),
      gain: row.score != null && avg != null ? row.score - avg : null,
    };
  });
}

/** Convenience wrappers that compute the ranking and enrich it in one go. */
export function adviseOpponentBan(index, mine, theirs, opponentAlreadyBanned = false) {
  return enrichOpponentBan(index, recommendOpponentBans(index, mine, theirs, opponentAlreadyBanned), mine);
}
export function adviseSelfBan(index, mine, theirs, opponentAlreadySelfBanned = false) {
  return enrichSelfBan(index, recommendSelfBans(index, mine, theirs, opponentAlreadySelfBanned), theirs);
}

/**
 * My own ban advice while the opponent still has to act (e.g. I am the Follower).
 * Nothing about their choice is known yet, so the ranking assumes the worst reply
 * from them (opponentAlready... = false): it stays valid whichever hero they ban,
 * and can only improve once their real choice is recorded.
 *   phase – "cross" (ban an opponent hero) or "self" (ban one of mine)
 */
export function previewMyBan(index, phase, mine, theirs) {
  if (phase === "cross") return adviseOpponentBan(index, mine, theirs, false);
  if (phase === "self") return adviseSelfBan(index, mine, theirs, false);
  return [];
}

/** How trustworthy the numbers behind a row are. */
export function confidence(row) {
  const games = row.kind === "opponent-ban" ? row.threatGames : row.exposureGames;
  if (!games) return "none";
  return games >= 40 ? "high" : games >= 15 ? "medium" : "low";
}

// Structured explanation the UI turns into a sentence. Keeping it data-only makes it testable.
export function explainBan(row, names = new Map()) {
  const name = (slug) => names.get(slug) ?? slug;
  if (!row) return null;
  const lines = [];
  if (row.kind === "opponent-ban") {
    if (row.threat != null)
      lines.push(`${name(row.slug)} wins ${row.threat.toFixed(1)}% against your heroes (${row.threatGames} games).`);
    if (row.toughest)
      lines.push(`Hardest on ${name(row.toughest.slug)}: ${row.toughest.rate.toFixed(1)}% WR over ${row.toughest.games} games.`);
  } else {
    if (row.exposure != null)
      lines.push(`${name(row.slug)} has ${row.exposure.toFixed(1)}% WR against the opponent's team (${row.exposureGames} games).`);
    if (row.worst)
      lines.push(`Struggles most against ${name(row.worst.slug)}: ${row.worst.rate.toFixed(1)}% over ${row.worst.games} games.`);
  }
  if (row.score != null) lines.push(`Projected worst-case final WR after this ban: ${row.score.toFixed(1)}%.`);
  if (row.gain != null && Math.abs(row.gain) >= 0.05)
    lines.push(`${row.gain >= 0 ? "+" : ""}${row.gain.toFixed(1)} pts vs. the average alternative.`);
  if (!lines.length) lines.push("Not enough matchup data. Treated as neutral.");
  return lines;
}
