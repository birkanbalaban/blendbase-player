(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassTrackMetadata = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STORAGE_KEY = 'sg_track_metadata_v1';
  const FIELDS = ['title', 'artist', 'album', 'year', 'genre', 'trackNumber'];

  function normalize(input = {}) {
    const result = {};
    for (const field of FIELDS) result[field] = String(input[field] || '').trim();
    result.title = result.title || 'Unknown Title';
    result.artist = result.artist || 'Unknown Artist';
    return result;
  }

  function load(storage) {
    try {
      const parsed = JSON.parse(storage?.getItem?.(STORAGE_KEY) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_) { return {}; }
  }

  function apply(track, overrides) {
    const value = overrides?.[track.id];
    return value ? Object.assign(track, normalize({ ...track, ...value })) : track;
  }

  function save(storage, overrides, trackId, metadata) {
    const next = { ...overrides, [trackId]: normalize(metadata) };
    storage?.setItem?.(STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  return { STORAGE_KEY, FIELDS, normalize, load, apply, save };
});
