const AUTH_POPUPS = Object.freeze([
  { origin: 'https://accounts.spotify.com', path: '/authorize' },
  { origin: 'https://secure.soundcloud.com', path: '/authorize' }
]);

function isAllowedAuthPopup(rawUrl) {
  try {
    const url = new URL(rawUrl);
    return AUTH_POPUPS.some(rule => url.origin === rule.origin && url.pathname === rule.path);
  } catch (_) {
    return false;
  }
}

function isAllowedAuthNavigation(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol === 'https:') return true;
    return url.protocol === 'http:'
      && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
      && url.port === '8888'
      && url.pathname === '/callback';
  } catch (_) {
    return false;
  }
}

module.exports = { AUTH_POPUPS, isAllowedAuthPopup, isAllowedAuthNavigation };
