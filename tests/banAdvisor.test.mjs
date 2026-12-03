import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adviseOpponentBan, adviseSelfBan, explainBan } from '../src/lib/banAdvisor.js';

const mine = ['a', 'b', 'c'];
const theirs = ['x', 'y', 'z'];
// x crushes my team, y and z are weak against it.
const rates = { x: 20, y: 70, z: 60 };
// The real index is bidirectional: store both perspectives.
const index = new Map(mine.flatMap(m => theirs.flatMap(t => [
  [`${m}|${t}`, { games: 10, wins: rates[t] / 10 }],
  [`${t}|${m}`, { games: 10, wins: 10 - rates[t] / 10 }],
])));

test('opponent ban advice puts the most dangerous hero first and explains it', () => {
  const rows = adviseOpponentBan(index, mine, theirs);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].slug, 'x');
  assert.equal(rows[0].rank, 1);
  assert.equal(rows[0].kind, 'opponent-ban');
  assert.ok(rows[0].threat > 70);
  assert.ok(rows[0].gain > 0);
  assert.equal(rows[0].coverage, '3/3');
  const lines = explainBan(rows[0], new Map([['x', 'X-Man']]));
  assert.ok(lines.some(l => l.includes('X-Man')));
});

test('self ban advice flags the liability hero first', () => {
  const w = { a: 2, b: 7, c: 6 };
  const idx = new Map(theirs.flatMap(t => mine.flatMap(m => [[m + '|' + t, { games: 10, wins: w[m] }], [t + '|' + m, { games: 10, wins: 10 - w[m] }]])));
  const rows = adviseSelfBan(idx, mine, theirs);
  assert.equal(rows[0].slug, 'a');
  assert.equal(rows[0].kind, 'self-ban');
  assert.equal(rows[0].exposure, 20);
  assert.ok(rows[0].worst);
});

test('missing data does not crash and is reported as neutral', () => {
  const rows = adviseOpponentBan(new Map(), mine, theirs);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].threat, null);
  assert.deepEqual(explainBan({ kind: 'opponent-ban', slug: 'x', score: null, gain: null, threat: null, toughest: null }), ['Not enough matchup data. Treated as neutral.']);
});

import { enrichOpponentBan, enrichSelfBan, confidence } from '../src/lib/banAdvisor.js';
import { recommendOpponentBans } from '../src/lib/draftStrategy.js';

test('enrich keeps the ranking order of the existing recommender', () => {
  const base = recommendOpponentBans(index, mine, theirs);
  const rows = enrichOpponentBan(index, base, mine);
  assert.deepEqual(rows.map(r => r.slug), base.map(r => r.slug));
  assert.equal(rows[0].rank, 1);
  assert.equal(confidence(rows[0]), 'medium');
  assert.equal(confidence({ kind: 'self-ban', exposureGames: 0 }), 'none');
  assert.equal(enrichSelfBan(index, [{ slug: 'a', score: 50 }], theirs)[0].kind, 'self-ban');
});

import { previewMyBan } from '../src/lib/banAdvisor.js';

test('previewMyBan assumes the opponent has not acted and matches the unconditional ranking', () => {
  const cross = previewMyBan(index, 'cross', mine, theirs);
  assert.deepEqual(cross.map(r => r.slug), adviseOpponentBan(index, mine, theirs, false).map(r => r.slug));
  assert.equal(cross[0].kind, 'opponent-ban');
  const self = previewMyBan(index, 'self', mine, theirs);
  assert.deepEqual(self.map(r => r.slug), adviseSelfBan(index, mine, theirs, false).map(r => r.slug));
  assert.deepEqual(previewMyBan(index, 'pick', mine, theirs), []);
});
