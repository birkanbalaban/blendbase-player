const test = require('node:test');
const assert = require('node:assert/strict');
const State = require('../library-state');

test('favorites toggle without duplicates', () => {
  assert.deepEqual(State.toggleFavorite(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(State.toggleFavorite(['a', 'b'], 'a'), ['b']);
});

test('history keeps the newest unique play and caps at 100', () => {
  const history = Array.from({ length: 100 }, (_, i) => ({ trackId: `t${i}`, playedAt: 100 - i }));
  const next = State.addHistory(history, 't50', 999);
  assert.equal(next.length, 100);
  assert.deepEqual(next[0], { trackId: 't50', playedAt: 999 });
  assert.equal(next.filter(item => item.trackId === 't50').length, 1);
});
