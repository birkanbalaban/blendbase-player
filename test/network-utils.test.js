const test = require('node:test');
const assert = require('node:assert/strict');
const Network = require('../network-utils');

test('passes responses through and supplies an abort signal', async () => {
  let signal;
  const response = await Network.fetchWithTimeout(async (_url, init) => { signal = init.signal; return { ok: true }; }, '/ok', {}, 50);
  assert.equal(response.ok, true);
  assert.equal(signal.aborted, false);
});

test('aborts requests that exceed their deadline', async () => {
  const hangingFetch = (_url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
  });
  await assert.rejects(() => Network.fetchWithTimeout(hangingFetch, '/slow', {}, 5), error => error.name === 'TimeoutError');
});
