(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassPlaybackStats = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STORAGE_KEY = 'sg_playback_stats_v1';

  function normalizeEntry(value, dateAdded = Date.now()) {
    return {
      playCount: Math.max(0, Math.trunc(Number(value?.playCount) || 0)),
      skipCount: Math.max(0, Math.trunc(Number(value?.skipCount) || 0)),
      lastPlayed: Math.max(0, Number(value?.lastPlayed) || 0),
      dateAdded: Math.max(0, Number(value?.dateAdded) || dateAdded)
    };
  }

  function load(storage) {
    try {
      const parsed = JSON.parse(storage?.getItem?.(STORAGE_KEY) || '{}');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      return Object.fromEntries(Object.entries(parsed).filter(([id]) => id).map(([id, value]) => [id, normalizeEntry(value)]));
    } catch (_) { return {}; }
  }

  function save(storage, stats) {
    const normalized = Object.fromEntries(Object.entries(stats || {}).filter(([id]) => id).map(([id, value]) => [id, normalizeEntry(value)]));
    storage?.setItem?.(STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  }

  function ensureTracks(stats, tracks, now = Date.now()) {
    const next = { ...(stats || {}) };
    let changed = false;
    for (const track of tracks || []) {
      if (!track?.id || next[track.id]) continue;
      next[track.id] = normalizeEntry(null, now);
      changed = true;
    }
    return { stats: next, changed };
  }

  function createSession(trackId) {
    return { trackId: String(trackId || ''), counted: false, skipped: false };
  }

  function threshold(duration) {
    const seconds = Math.max(0, Number(duration) || 0);
    return Math.min(seconds * 0.5, 240);
  }

  function advance(stats, session, currentTime, duration, now = Date.now()) {
    if (!session?.trackId || session.counted || !(Number(duration) > 0) || !(Number(currentTime) >= threshold(duration))) return { stats, session, counted: false };
    const entry = normalizeEntry(stats?.[session.trackId]);
    return {
      stats: { ...(stats || {}), [session.trackId]: { ...entry, playCount: entry.playCount + 1, lastPlayed: now } },
      session: { ...session, counted: true },
      counted: true
    };
  }

  function finish(stats, session, options = {}) {
    const progressed = advance(stats, session, options.currentTime, options.duration, options.now);
    if (!options.manual || progressed.session?.counted || progressed.session?.skipped || !(Number(options.duration) > 0)) return { ...progressed, skipped: false };
    const trackId = progressed.session.trackId;
    const entry = normalizeEntry(progressed.stats?.[trackId]);
    return {
      stats: { ...(progressed.stats || {}), [trackId]: { ...entry, skipCount: entry.skipCount + 1 } },
      session: { ...progressed.session, skipped: true },
      counted: progressed.counted,
      skipped: true
    };
  }

  return { STORAGE_KEY, normalizeEntry, load, save, ensureTracks, createSession, threshold, advance, finish };
});
