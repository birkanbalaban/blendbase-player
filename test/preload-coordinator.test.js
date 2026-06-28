const test = require('node:test');
const assert = require('node:assert/strict');
const Preload = require('../preload-coordinator');

test('preloads only deterministic local or demo transitions without crossfade', () => {
  assert.equal(Preload.isEligible({ autoCrossfade: false, repeat: 'none', shuffle: false, nextTrack: { src: 'local' }, src: 'blob:a' }), true);
  assert.equal(Preload.isEligible({ autoCrossfade: true, repeat: 'none', shuffle: false, nextTrack: { src: 'local' }, src: 'blob:a' }), false);
  assert.equal(Preload.isEligible({ autoCrossfade: false, repeat: 'one', shuffle: false, nextTrack: { src: 'local' }, src: 'blob:a' }), false);
  assert.equal(Preload.isEligible({ autoCrossfade: false, repeat: 'none', shuffle: true, nextTrack: { src: 'local' }, src: 'blob:a' }), false);
  assert.equal(Preload.isEligible({ autoCrossfade: false, repeat: 'none', shuffle: false, nextTrack: { src: 'sc' }, src: 'https://stream' }), false);
});

test('rejects stale readiness events and uses only exact automatic transitions', () => {
  const loading = Preload.begin(Preload.create(), 'b', 'blob:b');
  assert.equal(Preload.ready(loading, loading.generation - 1).status, 'loading');
  const ready = Preload.ready(loading, loading.generation);
  assert.equal(Preload.canUse(ready, 'b', 'blob:b', { transitionMode: 'auto', autoCrossfade: false }), true);
  assert.equal(Preload.canUse(ready, 'b', 'blob:b', { transitionMode: 'manual', autoCrossfade: false }), false);
  assert.equal(Preload.canUse(ready, 'b', 'blob:b', { transitionMode: 'auto', autoCrossfade: true }), false);
  assert.equal(Preload.canUse(Preload.cancel(ready), 'b', 'blob:b', { transitionMode: 'auto', autoCrossfade: false }), false);
});
