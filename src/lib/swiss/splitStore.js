/* The Swiss data is kept online in separate collections that point to each other:
     swissGroups/{groupId}        the group (games outside tournaments, settings) and `tournamentIds`, the order of its tournaments
     swissTournaments/{id}        one tournament, with `groupId` of the group it belongs to
     swissPlayers/{id}            one saved player
     swissMeta/main               names taken off the players list on purpose
     swissCommunities/{id}        one community (groups, players and play-offs point to it with `communityId`)
   These pure functions turn the one combined data object (what the app uses) into those documents and back. */

export const COLLECTIONS = { groups: "swissGroups", tournaments: "swissTournaments", players: "swissPlayers", meta: "swissMeta", communities: "swissCommunities" };
const META_ID = "main";

/** [{ path, json, groupId? }] for every document of the data. */
export function splitData(data) {
  const docs = [];
  for (const g of data.groups ?? []) {
    const { tournaments = [], ...group } = g;
    docs.push({ path: `${COLLECTIONS.groups}/${g.id}`, json: JSON.stringify({ ...group, tournamentIds: tournaments.map((t) => t.id) }) });
    for (const t of tournaments) docs.push({ path: `${COLLECTIONS.tournaments}/${t.id}`, json: JSON.stringify({ ...t, groupId: g.id }), groupId: g.id });
  }
  for (const c of data.communities ?? []) docs.push({ path: `${COLLECTIONS.communities}/${c.id}`, json: JSON.stringify(c) });
  for (const p of data.players ?? []) docs.push({ path: `${COLLECTIONS.players}/${p.id}`, json: JSON.stringify(p) });
  docs.push({ path: `${COLLECTIONS.meta}/${META_ID}`, json: JSON.stringify({ removedPlayers: data.removedPlayers ?? [] }) });
  return docs;
}

const parse = (json) => { try { return JSON.parse(json); } catch { return null; } };

/** The combined data object from the documents of the four collections: { groups, tournaments, players, meta }, each a list of { id, json }. */
export function joinData({ groups = [], tournaments = [], players = [], meta = [], communities = [] }) {
  const byGroup = new Map();
  for (const { id, json } of tournaments) {
    const t = parse(json);
    if (!t || typeof t.groupId !== "string") continue;
    const { groupId, ...tournament } = t;
    if (!byGroup.has(groupId)) byGroup.set(groupId, new Map());
    byGroup.get(groupId).set(tournament.id ?? id, tournament);
  }
  const out = [];
  for (const { json } of groups) {
    const g = parse(json);
    if (!g) continue;
    const { tournamentIds = [], ...group } = g;
    const mine = byGroup.get(group.id) ?? new Map();
    const ordered = tournamentIds.filter((id) => mine.has(id)).map((id) => mine.get(id));
    for (const [id, t] of mine) if (!tournamentIds.includes(id)) ordered.push(t); // a tournament added by another save
    out.push({ ...group, tournaments: ordered });
  }
  return {
    version: 1,
    communities: communities.map(({ json }) => parse(json)).filter(Boolean).sort((a, b) => String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? ""))),
    groups: out,
    players: players.map(({ json }) => parse(json)).filter(Boolean),
    removedPlayers: parse(meta.find((d) => d.id === META_ID)?.json)?.removedPlayers ?? [],
  };
}
