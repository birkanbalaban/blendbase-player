const test = require('node:test');
const assert = require('node:assert/strict');
const Policy = require('../playback-error-policy');

test('accepts errors only from the currently loaded source', () => {
  assert.equal(Policy.isCurrent('a', 'a'), true);
  assert.equal(Policy.isCurrent('old', 'new'), false);
  assert.equal(Policy.isCurrent('', 'new'), false);
});

test('finds the next available non-failed queue track', () => {
  const queue = { trackIds:['a','missing','b','c'], position:0 };
  const tracks = [{ id:'a' }, { id:'b' }, { id:'c' }];
  assert.deepEqual(Policy.nextPlayable(queue, tracks, ['a','b']), { trackId:'c', position:3 });
});

test('wraps only for repeat-all and stops when every track failed', () => {
  const queue = { trackIds:['a','b','c'], position:2 };
  const tracks = queue.trackIds.map(id => ({ id }));
  assert.equal(Policy.nextPlayable(queue, tracks, ['c'], false), null);
  assert.deepEqual(Policy.nextPlayable(queue, tracks, ['c'], true), { trackId:'a', position:0 });
  assert.equal(Policy.nextPlayable(queue, tracks, ['a','b','c'], true), null);
});
