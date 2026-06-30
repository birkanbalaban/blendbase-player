const test = require('node:test');
const assert = require('node:assert/strict');
const Store = require('../track-analysis-store');
const Analyzer = require('../audio-analyzer');

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    value: key => values.get(key)
  };
}

test('stores compact moodbars and hydrates a recreated track', () => {
  const target = storage();
  const moodBar = Array.from({ length: 1000 }, (_, index) => [index % 256, 80, 120]);
  const analyzed = { id: 'local/song.mp3', bpm: 124, key: 'Am', moodBar, analysisStatus: 'complete' };
  assert.equal(Store.save(target, analyzed, Analyzer), true);

  const encoded = JSON.parse(target.value(Store.STORAGE_KEY))['local/song.mp3'];
  assert.equal(encoded.version, Store.VERSION);
  assert.equal(encoded.moodBar.length, 6000);
  const recreated = Store.apply(target, { id: 'local/song.mp3', title: 'Song' }, Analyzer);
  assert.equal(recreated.bpm, 124);
  assert.equal(recreated.key, 'Am');
  assert.deepEqual(recreated.moodBar, moodBar);
});

test('hydrates valid legacy records and ignores incomplete records', () => {
  const moodBar = Array.from({ length: 1000 }, () => [1, 2, 3]);
  const target = storage({
    [Store.STORAGE_KEY]: JSON.stringify({
      legacy: { bpm: 100, key: 'C', moodBar: Analyzer.encodeMoodBar(moodBar), analysisStatus: 'complete' },
      pending: { bpm: 110, moodBar: '', analysisStatus: 'analyzing' }
    })
  });
  assert.equal(Store.apply(target, { id: 'legacy' }, Analyzer).bpm, 100);
  assert.deepEqual(Store.apply(target, { id: 'pending' }, Analyzer), { id: 'pending' });
});

test('marks null BPM and key results complete when mood analysis succeeded', () => {
  const target = storage();
  const track = { id: 'silence', bpm: null, key: null, moodBar: Array.from({ length: 1000 }, () => [0, 0, 0]), analysisStatus: 'complete' };
  assert.equal(Store.isComplete(track, Analyzer), true);
  assert.equal(Store.save(target, track, Analyzer), true);
  assert.equal(Store.has(target, 'silence', Analyzer), true);
});
