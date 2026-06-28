const test = require('node:test');
const assert = require('node:assert/strict');
const Crossfade = require('../crossfade-policy');

test('keeps automatic and manual-skip crossfade modes independent', () => {
  assert.equal(Crossfade.isEnabled('auto', { crossfade: true, manual_crossfade: false }), true);
  assert.equal(Crossfade.isEnabled('manual', { crossfade: true, manual_crossfade: false }), false);
  assert.equal(Crossfade.isEnabled('auto', { crossfade: false, manual_crossfade: true }), false);
  assert.equal(Crossfade.isEnabled('manual', { crossfade: false, manual_crossfade: true }), true);
  assert.equal(Crossfade.isEnabled('direct', { crossfade: true, manual_crossfade: true }), false);
  assert.equal(Crossfade.isEnabled('restore', { crossfade: true, manual_crossfade: true }), false);
});
