const test = require('node:test');
const assert = require('node:assert/strict');
const Queue = require('../queue-manager');

test('inserts play-next after current and avoids duplicate future entries', () => {
  const queue = Queue.create(['a', 'b', 'c'], 'a');
  assert.deepEqual(Queue.playNext(queue, 'c').trackIds, ['a', 'c', 'b']);
});

test('advances and honors repeat modes', () => {
  let queue = Queue.create(['a', 'b'], 'b');
  assert.equal(Queue.next(queue, { repeat: 'none' }).position, -1);
  assert.equal(Queue.next(queue, { repeat: 'all' }).position, 0);
  assert.equal(Queue.next(queue, { repeat: 'one' }).position, 1);
});

test('removing an earlier item preserves the current track', () => {
  const queue = Queue.create(['a', 'b', 'c'], 'c');
  const next = Queue.remove(queue, 0);
  assert.equal(Queue.current(next), 'c');
  assert.deepEqual(next.trackIds, ['b', 'c']);
});

test('shuffle always moves away from current without retry loops', () => {
  const queue = Queue.create(['a', 'b', 'c'], 'a');
  assert.notEqual(Queue.next(queue, { shuffle: true, random: () => 0 }).position, queue.position);
  assert.notEqual(Queue.next(queue, { shuffle: true, random: () => 0.999 }).position, queue.position);
});

test('moving queue items preserves the current track identity', () => {
  const queue = Queue.create(['a', 'b', 'c'], 'b');
  const next = Queue.move(queue, 2, 0);
  assert.deepEqual(next.trackIds, ['c', 'a', 'b']);
  assert.equal(Queue.current(next), 'b');
});
