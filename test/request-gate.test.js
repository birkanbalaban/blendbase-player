const test = require('node:test');
const assert = require('node:assert/strict');
const RequestGate = require('../request-gate');

test('only the latest asynchronous request remains current', () => {
  const gate = RequestGate.create();
  const first = gate.begin();
  const second = gate.begin();
  assert.equal(gate.isCurrent(first), false);
  assert.equal(gate.isCurrent(second), true);
  gate.invalidate();
  assert.equal(gate.isCurrent(second), false);
});
