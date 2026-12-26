import { cleanData } from "./store.js";
import { cleanPlayoff } from "./playoffStore.js";

export const COMMUNITY_KIND = "swiss-community";

/** One community as a file: the community, its groups (with tournaments and games), players and play-in / play-off events. */
export function exportCommunity(whole, communityId, playoffData) {
  const community = whole.communities.find((c) => c.id === communityId);
  if (!community) throw new Error("This community does not exist.");
  return JSON.stringify({
    kind: COMMUNITY_KIND, version: 1, exportedAt: new Date().toISOString(), community,
    groups: whole.groups.filter((g) => g.communityId === communityId),
    players: whole.players.filter((p) => p.communityId === communityId),
    playoff: { version: 1, events: (playoffData?.events ?? []).filter((e) => e.communityId === communityId) },
  }, null, 2);
}

/** Reads a community file. Returns what it holds and whether a community with the same id already exists (it would be replaced). */
export function readCommunity(whole, source) {
  let raw;
  try { raw = JSON.parse(source); } catch { throw new Error("This is not a valid community file."); }
  if (raw?.kind !== COMMUNITY_KIND || !raw.community) throw new Error("This is not a community file (export it from the Settings tab of a community).");
  const one = cleanData({ communities: [raw.community], groups: raw.groups, players: raw.players });
  const community = one.communities[0];
  if (!community) throw new Error("The file has no valid community.");
  const events = cleanPlayoff(raw.playoff ?? {}).events.map((e) => ({ ...e, communityId: community.id }));
  const replaces = whole.communities.some((c) => c.id === community.id);
  const taken = new Set(whole.groups.filter((g) => g.communityId !== community.id).map((g) => g.id));
  if (one.groups.some((g) => taken.has(g.id))) throw new Error("A group of this file already exists in another community, so it can not be imported.");
  return { community, groups: one.groups, players: one.players, events, replaces };
}

/** Puts a read community into the data (replacing the one with the same id) and its events into the play-off data. */
export function applyCommunityFile(whole, playoffData, read) {
  let { community } = read;
  const others = whole.communities.filter((c) => c.id !== community.id);
  if (others.some((c) => c.name.trim().toLowerCase() === community.name.trim().toLowerCase())) community = { ...community, name: `${community.name} (imported)` };
  const data = {
    ...whole,
    communities: read.replaces ? whole.communities.map((c) => (c.id === community.id ? community : c)) : [...whole.communities, community],
    groups: [...whole.groups.filter((g) => g.communityId !== community.id), ...read.groups],
    players: [...whole.players.filter((p) => p.communityId !== community.id), ...read.players],
  };
  const playoff = { ...playoffData, events: [...read.events, ...playoffData.events.filter((e) => e.communityId !== community.id)] };
  return { data, playoff, community };
}

/** Reads a community file to be imported INTO an existing community: the community keeps its own id, name, date and settings, and everything else of it (groups, players, play-in / play-off) is taken from the file. */
export function readCommunityInto(whole, community, source) {
  let raw;
  try { raw = JSON.parse(source); } catch { throw new Error("This is not a valid community file."); }
  if (raw?.kind !== COMMUNITY_KIND || !raw.community) throw new Error("This is not a community file (export it from the Settings tab of a community).");
  const mine = (list) => (Array.isArray(list) ? list : []).map((x) => ({ ...x, communityId: community.id }));
  return readCommunity(whole, JSON.stringify({ ...raw, community: { ...raw.community, ...community }, groups: mine(raw.groups), players: mine(raw.players) }));
}
