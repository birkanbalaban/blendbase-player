const test = require('node:test');
const assert = require('node:assert/strict');
const Tokens = require('../oauth-token-manager');

test('normalizes token responses and preserves rotating refresh tokens', () => {
  const first = Tokens.fromResponse({ access_token: 'a', refresh_token: 'r1', expires_in: 3600 }, {}, 1000);
  const refreshed = Tokens.fromResponse({ access_token: 'b', expires_in: 1800 }, first, 2000);
  assert.equal(refreshed.refreshToken, 'r1');
  assert.equal(refreshed.expiresAt, 1802000);
});

test('refresh timing and API status classification are deterministic', () => {
  const record = { accessToken: 'a', expiresAt: 100000 };
  assert.equal(Tokens.needsRefresh(record, 30000, 60000), false);
  assert.equal(Tokens.needsRefresh(record, 40000, 60000), true);
  assert.equal(Tokens.classifyStatus(401), 'unauthorized');
  assert.equal(Tokens.classifyStatus(429), 'rate_limited');
  assert.equal(Tokens.classifyStatus(503), 'server_error');
});
