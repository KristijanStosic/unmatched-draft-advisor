/** Fisher-Yates shuffle of a copy of `list`. `random` returns a number in [0, 1). */
export function shuffle(list, random = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const tierName = (index) => `Tier ${index < 26 ? String.fromCharCode(65 + index) : index + 1}`;

/**
 * Draws players * 2 different heroes from `pool` and splits them evenly into `tierCount` tiers
 * (the first tiers get one more hero when the number does not divide evenly).
 * Returns { tiers: [{ name, heroes }], wanted, drawn }.
 */
export function generateTiers({ pool, players, tierCount, random = Math.random }) {
  const wanted = Math.max(0, Math.floor(players)) * 2;
  const picked = shuffle(pool, random).slice(0, wanted);
  const count = Math.max(1, Math.min(Math.floor(tierCount) || 1, picked.length || 1));
  const base = Math.floor(picked.length / count);
  const extra = picked.length % count;
  let start = 0;
  const tiers = Array.from({ length: count }, (_, i) => {
    const size = base + (i < extra ? 1 : 0);
    const heroes = picked.slice(start, start + size).sort((a, b) => a.name.localeCompare(b.name));
    start += size;
    return { name: tierName(i), heroes };
  });
  return { tiers, wanted, drawn: picked.length };
}
