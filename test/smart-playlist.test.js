const test = require('node:test');
const assert = require('node:assert/strict');
const Smart = require('../smart-playlist');

const tracks = [
  { id: 'a', title: 'Alpha', artist: 'One', genre: 'House', year: 2024, bpm: 124, secs: 200, src: 'local' },
  { id: 'b', title: 'Beta', artist: 'Two', genre: 'Jazz', year: 2020, bpm: 90, secs: 300, src: 'local' },
  { id: 'c', title: 'Gamma', artist: 'One', genre: 'House', year: 2025, bpm: 128, secs: 180, src: 'spotify' }
];
const context = { favoriteIds: ['c'], stats: { a: { playCount: 3 }, b: { playCount: 0 }, c: { playCount: 5 } } };

test('evaluates all and any rule groups', () => {
  const all = { match: 'all', terms: [{ field: 'genre', operator: 'equals', value: 'house' }, { field: 'bpm', operator: 'between', value: 123, value2: 125 }] };
  assert.deepEqual(Smart.resolve(tracks, all, context).map(track => track.id), ['a']);
  const any = { match: 'any', terms: [{ field: 'favorite', operator: 'equals', value: true }, { field: 'playCount', operator: 'equals', value: 0 }] };
  assert.deepEqual(Smart.resolve(tracks, any, context).map(track => track.id), ['b', 'c']);
});

test('sorts and limits dynamic results', () => {
  const rules = { match: 'all', terms: [{ field: 'title', operator: 'contains', value: '' }], sort: { field: 'bpm', direction: 'desc' }, limit: 2 };
  assert.deepEqual(Smart.resolve(tracks, rules, context).map(track => track.id), ['c', 'a']);
});

test('normalizes invalid rule input to bounded defaults', () => {
  const rules = Smart.normalizeRules({ match: 'bad', terms: [{ field: 'bad', operator: 'bad' }], limit: 9999 });
  assert.equal(rules.match, 'all');
  assert.equal(rules.terms[0].field, 'title');
  assert.equal(rules.limit, 1000);
  assert.equal(Smart.normalizeRules({ terms: [{ field: 'bpm', operator: 'contains' }] }).terms[0].operator, 'equals');
});
