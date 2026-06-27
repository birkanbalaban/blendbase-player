(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassLibraryState = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const FAVORITES_KEY = 'sg_favorites_v1';
  const HISTORY_KEY = 'sg_history_v1';

  function parse(storage, key, fallback) {
    try { return JSON.parse(storage?.getItem?.(key) || JSON.stringify(fallback)); }
    catch (_) { return fallback; }
  }

  function loadFavorites(storage) {
    const values = parse(storage, FAVORITES_KEY, []);
    return [...new Set(Array.isArray(values) ? values.filter(id => typeof id === 'string' && id) : [])];
  }

  function toggleFavorite(ids, trackId) {
    return ids.includes(trackId) ? ids.filter(id => id !== trackId) : [...ids, trackId];
  }

  function loadHistory(storage) {
    const values = parse(storage, HISTORY_KEY, []);
    return Array.isArray(values) ? values.filter(item => item && typeof item.trackId === 'string' && Number.isFinite(item.playedAt)).slice(0, 100) : [];
  }

  function addHistory(history, trackId, playedAt = Date.now()) {
    return [{ trackId, playedAt }, ...history.filter(item => item.trackId !== trackId)].slice(0, 100);
  }

  function save(storage, favorites, history) {
    storage?.setItem?.(FAVORITES_KEY, JSON.stringify(favorites));
    storage?.setItem?.(HISTORY_KEY, JSON.stringify(history));
  }

  return { FAVORITES_KEY, HISTORY_KEY, loadFavorites, toggleFavorite, loadHistory, addHistory, save };
});
