// Distances on a map. A map graph is { nodes: [[x, y], ...], edges: [[a, b], ...], zones: [[zoneId, ...], ...] }
// (node indexes are 0-based; a node can belong to two or three zones when its circle is split).
// Data lives in src/data/mapGraphs.json (generated from the map images, see scripts/README).

const UNREACHABLE = Infinity;

/** Steps between every pair of spaces (breadth-first search from each space). */
export function stepDistances(graph) {
  const n = graph.nodes.length;
  const adj = Array.from({ length: n }, () => []);
  for (const [a, b] of graph.edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj.map((_, start) => {
    const dist = new Array(n).fill(UNREACHABLE);
    dist[start] = 0;
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      for (const next of adj[queue[i]]) {
        if (dist[next] === UNREACHABLE) {
          dist[next] = dist[queue[i]] + 1;
          queue.push(next);
        }
      }
    }
    return dist;
  });
}

/**
 * Moves a ranged hero standing on `from` needs before it can hit a figure on `to`:
 * the steps to the nearest space that shares a zone with `to`.
 */
export function rangedDistances(graph, steps = stepDistances(graph)) {
  const n = graph.nodes.length;
  const members = new Map();
  graph.zones.forEach((zones, i) => zones.forEach((z) => members.set(z, [...(members.get(z) || []), i])));
  return steps.map((row) =>
    Array.from({ length: n }, (_, to) => Math.min(...graph.zones[to].flatMap((z) => members.get(z).map((u) => row[u])))),
  );
}

/** The space(s) from which the farthest space is closest, and that largest distance. */
export function centerOf(matrix) {
  const worst = matrix.map((row) => Math.max(...row));
  const value = Math.min(...worst);
  return { value, spaces: worst.flatMap((w, i) => (w === value ? [i] : [])) };
}

export function analyse(graph) {
  const steps = stepDistances(graph);
  const ranged = rangedDistances(graph, steps);
  return { steps, ranged, move: centerOf(steps), rangedCenter: centerOf(ranged) };
}

/**
 * Applies hand corrections from src/data/mapGraphOverrides.json: { "<map id>": { "add": [[3, 7]], "remove": [[4, 9]] } }
 * with space numbers as shown on the map's "Connections" view (1-based).
 */
export function withOverrides(graph, override) {
  if (!graph || !override) return graph;
  const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const drop = new Set((override.remove || []).map(([a, b]) => key(a - 1, b - 1)));
  const keep = graph.edges.map((edge, i) => ({ edge, path: graph.paths?.[i] })).filter(({ edge }) => !drop.has(key(...edge)));
  const have = new Set(keep.map(({ edge }) => key(...edge)));
  for (const [a, b] of override.add || []) {
    if (!have.has(key(a - 1, b - 1))) keep.push({ edge: [a - 1, b - 1], path: null });
  }
  return { ...graph, edges: keep.map((k) => k.edge), paths: keep.map((k) => k.path) };
}
