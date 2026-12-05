import test from "node:test";
import assert from "node:assert/strict";
import { analyse, centerOf, withOverrides } from "../src/lib/mapGraph.js";
import graphs from "../src/data/mapGraphs.json" with { type: "json" };
import maps from "../src/data/matchupMaps.json" with { type: "json" };

const line = { nodes: [[0, 0], [1, 0], [2, 0], [3, 0]], edges: [[0, 1], [1, 2], [2, 3]], zones: [[0], [0], [1], [1]] };

test("distances and centers on a small line", () => {
  const { steps, ranged, move, rangedCenter } = analyse(line);
  assert.equal(steps[0][3], 3);
  assert.equal(move.value, 2);
  assert.deepEqual(move.spaces, [1, 2]);
  assert.equal(ranged[0][3], 2); // needs two moves to reach the zone of space 3
  assert.equal(rangedCenter.value, 1);
});

test("overrides add and remove connections", () => {
  const g = withOverrides({ ...line, paths: [null, null, null] }, { add: [[1, 4]], remove: [[2, 3]] });
  assert.deepEqual(g.edges, [[0, 1], [2, 3], [0, 3]]);
});

test("extracted map graphs agree with the published centers", () => {
  for (const [id, graph] of Object.entries(graphs)) {
    const map = maps.find((m) => m.id === id);
    assert.equal(graph.nodes.length, map.info.spaces, `${id} spaces`);
    const { move, rangedCenter } = analyse(graph);
    assert.equal(move.value, map.info.moveCenter, `${id} move center`);
    assert.equal(rangedCenter.value, map.info.rangedCenter, `${id} ranged center`);
  }
});
