const test = require('node:test');
const assert = require('node:assert/strict');
const Stats = require('../playback-stats');

test('counts a play once at half the track or four minutes', () => {
  let result = Stats.advance({ t1: Stats.normalizeEntry({ dateAdded: 1 }, 1) }, Stats.createSession('t1'), 99, 200, 10);
  assert.equal(result.counted, false);
  result = Stats.advance(result.stats, result.session, 100, 200, 11);
  assert.equal(result.stats.t1.playCount, 1);
  result = Stats.advance(result.stats, result.session, 199, 200, 12);
  assert.equal(result.stats.t1.playCount, 1);
  assert.equal(Stats.threshold(1000), 240);
});

test('counts an early manual transition as a skip and survives storage', () => {
  const result = Stats.finish({}, Stats.createSession('t1'), { currentTime: 0, duration: 200, manual: true, now: 20 });
  assert.equal(result.stats.t1.skipCount, 1);
  const values = new Map();
  const storage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
  Stats.save(storage, result.stats);
  assert.deepEqual(Stats.load(storage), result.stats);
});

test('adds a stable dateAdded only for unseen tracks', () => {
  const first = Stats.ensureTracks({}, [{ id: 'a' }, { id: 'b' }], 100);
  const second = Stats.ensureTracks(first.stats, [{ id: 'a' }], 200);
  assert.equal(first.changed, true);
  assert.equal(second.changed, false);
  assert.equal(second.stats.a.dateAdded, 100);
});
