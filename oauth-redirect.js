(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassOAuthRedirect = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const SPOTIFY_REDIRECT = 'http://127.0.0.1:8888/callback';
  const LEGACY_SPOTIFY_REDIRECT = 'http://localhost:8888/callback';
  const SOUNDCLOUD_REDIRECT = LEGACY_SPOTIFY_REDIRECT;

  function normalizeSpotifyRedirect(value) {
    const redirect = String(value || '').trim();
    if (!redirect || redirect === LEGACY_SPOTIFY_REDIRECT) return SPOTIFY_REDIRECT;
    return redirect;
  }

  function isAllowedCallbackOrigin(origin) {
    return origin === new URL(SPOTIFY_REDIRECT).origin || origin === new URL(SOUNDCLOUD_REDIRECT).origin;
  }

  return { SPOTIFY_REDIRECT, SOUNDCLOUD_REDIRECT, normalizeSpotifyRedirect, isAllowedCallbackOrigin };
});
