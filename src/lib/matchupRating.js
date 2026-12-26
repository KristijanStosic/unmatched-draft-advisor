// Use raw WR, never the rounded display percentage. At least four games are required.
export const MATCHUP_RATINGS = [
  { label: 'Counter', range: '>75%', color: 'text-[#7be0a0] bg-[#0f2f20] border-[#2f8f5b]' },
  { label: 'Favoured', range: '>60–75%', color: 'text-[#5fd6b4] bg-[#0d2e2a] border-[#2a8c78]' },
  { label: 'Slightly Favoured', range: '>55–60%', color: 'text-[#68cfd8] bg-[#0e2d36] border-[#2b8794]' },
  { label: 'Balanced', range: '45–55%', color: 'text-[#d6dcea] bg-[#232c47] border-[#4a557a]' },
  { label: 'Slightly Losing', range: '40–<45%', color: 'text-[#f2cf6b] bg-[#3a2f12] border-[#a8862c]' },
  { label: 'Losing', range: '25–<40%', color: 'text-[#f4a56a] bg-[#3b2214] border-[#b2652f]' },
  { label: 'Nightmare', range: '<25%', color: 'text-[#f08a96] bg-[#3a1620] border-[#b24558]' },
  { label: 'Unknown', range: 'No data or fewer than 4 games', color: 'text-[#9aa3b8] bg-[#1b2038] border-[#3a4263]' },
];
export function matchupRating(rate, games) {
  if (!Number.isFinite(rate) || rate < 0 || rate > 100 || !Number.isFinite(games) || games < 4) return MATCHUP_RATINGS[7];
  return MATCHUP_RATINGS[rate > 75 ? 0 : rate > 60 ? 1 : rate > 55 ? 2 : rate >= 45 ? 3 : rate >= 40 ? 4 : rate >= 25 ? 5 : 6];
}
