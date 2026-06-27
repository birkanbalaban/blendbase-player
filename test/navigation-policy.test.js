const test = require('node:test');
const assert = require('node:assert/strict');
const { isAllowedAuthPopup, isAllowedAuthNavigation } = require('../navigation-policy');

test('allows only the expected Spotify and SoundCloud authorization entry points', () => {
  assert.equal(isAllowedAuthPopup('https://accounts.spotify.com/authorize?client_id=abc'), true);
  assert.equal(isAllowedAuthPopup('https://secure.soundcloud.com/authorize?client_id=abc'), true);
  assert.equal(isAllowedAuthPopup('https://accounts.spotify.com/api/token'), false);
  assert.equal(isAllowedAuthPopup('https://secure.soundcloud.com/oauth/token'), false);
  assert.equal(isAllowedAuthPopup('https://accounts.spotify.com.evil.example/authorize'), false);
  assert.equal(isAllowedAuthPopup('javascript:alert(1)'), false);
  assert.equal(isAllowedAuthPopup('file:///tmp/index.html'), false);
});

test('keeps auth popup navigation on HTTPS or the loopback callback', () => {
  assert.equal(isAllowedAuthNavigation('https://accounts.spotify.com/tr/login'), true);
  assert.equal(isAllowedAuthNavigation('https://accounts.google.com/o/oauth2/auth'), true);
  assert.equal(isAllowedAuthNavigation('http://localhost:8888/callback?code=abc'), true);
  assert.equal(isAllowedAuthNavigation('http://127.0.0.1:8888/callback?code=abc'), true);
  assert.equal(isAllowedAuthNavigation('http://localhost:8888/callback-extra'), false);
  assert.equal(isAllowedAuthNavigation('http://example.com/callback'), false);
  assert.equal(isAllowedAuthNavigation('file:///etc/passwd'), false);
  assert.equal(isAllowedAuthNavigation('data:text/html,unsafe'), false);
});
