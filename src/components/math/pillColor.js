// Colour of a matchup pill in the ranking.
export function pillColor(matchup, scoring, criteria) {
  if (matchup.wr == null) return "#52525b";
  if (scoring === "tiers") {
    const hit = [...criteria].sort((a, b) => b.threshold - a.threshold).find((c) => matchup.wr >= c.threshold);
    return hit?.color ?? "#52525b";
  }
  return matchup.pts > 0 ? "#199A17" : matchup.pts < 0 ? "#D20707" : "#52525b";
}
