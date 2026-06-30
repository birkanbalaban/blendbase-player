const test = require('node:test');
const assert = require('node:assert/strict');
const Queue = require('../analysis-queue');

test('deduplicates jobs and processes one analysis at a time', async () => {
  const calls = [];
  let running = 0, maximum = 0;
  const queue = Queue.create(async id => {
    calls.push(id);
    running++;
    maximum = Math.max(maximum, running);
    await new Promise(resolve => setTimeout(resolve, 5));
    running--;
    return id;
  });
  const first = queue.enqueue('a');
  assert.strictEqual(queue.enqueue('a'), first);
  await Promise.all([first, queue.enqueue('b')]);
  assert.deepEqual(calls, ['a', 'b']);
  assert.equal(maximum, 1);
});

test('prioritizes the currently requested track and skips completed work', async () => {
  const calls = [];
  const complete = new Set(['cached']);
  const queue = Queue.create(async id => { calls.push(id); return true; }, id => complete.has(id));
  await Promise.all([
    queue.enqueue('first'),
    queue.enqueue('later'),
    queue.enqueue('now', { priority: 'high' }),
    queue.enqueue('cached')
  ]);
  assert.deepEqual(calls, ['now', 'first', 'later']);
});
