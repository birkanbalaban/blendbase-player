const test = require('node:test');
const assert = require('node:assert/strict');
const Redirect = require('../oauth-redirect');

test('migrates the deprecated Spotify localhost callback to an IP loopback', () => {
  assert.equal(Redirect.normalizeSpotifyRedirect(''), Redirect.SPOTIFY_REDIRECT);
  assert.equal(Redirect.normalizeSpotifyRedirect('http://localhost:8888/callback'), Redirect.SPOTIFY_REDIRECT);
  assert.equal(Redirect.normalizeSpotifyRedirect('https://example.com/callback'), 'https://example.com/callback');
});

test('accepts only configured callback origins', () => {
  assert.equal(Redirect.isAllowedCallbackOrigin('http://127.0.0.1:8888'), true);
  assert.equal(Redirect.isAllowedCallbackOrigin('http://localhost:8888'), true);
  assert.equal(Redirect.isAllowedCallbackOrigin('http://example.com:8888'), false);
});
