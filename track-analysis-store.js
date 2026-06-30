(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassTrackAnalysisStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STORAGE_KEY = 'sg_track_analysis_v1';
  const VERSION = 2;
  const caches = new WeakMap();

  function read(storage) {
    if (!storage || (typeof storage !== 'object' && typeof storage !== 'function')) return {};
    if (caches.has(storage)) return caches.get(storage);
    let cache = {};
    try {
      const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) cache = parsed;
    } catch (_) {}
    caches.set(storage, cache);
    return cache;
  }

  function isComplete(value, analyzer) {
    if (!value || value.analysisStatus !== 'complete') return false;
    const moodBar = Array.isArray(value.moodBar) ? value.moodBar : analyzer?.decodeMoodBar?.(value.moodBar);
    return Array.isArray(moodBar) && moodBar.length === 1000;
  }

  function apply(storage, track, analyzer) {
    if (!track?.id) return track;
    const cached = read(storage)[track.id];
    if (!isComplete(cached, analyzer)) return track;
    Object.assign(track, cached, { moodBar: analyzer.decodeMoodBar(cached.moodBar), analysisStatus: 'complete' });
    return track;
  }

  function save(storage, track, analyzer) {
    if (!track?.id || !isComplete(track, analyzer)) return false;
    const cache = read(storage);
    cache[track.id] = {
      version: VERSION,
      bpm: track.bpm ?? null,
      bpmConfidence: track.bpmConfidence || 0,
      key: track.key ?? null,
      keyConfidence: track.keyConfidence || 0,
      keyType: track.keyType || null,
      loudnessDb: track.loudnessDb,
      peakDb: track.peakDb,
      gainDb: track.gainDb,
      moodBar: analyzer.encodeMoodBar(track.moodBar),
      analysisStatus: 'complete',
      analyzedAt: Date.now()
    };
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(cache));
      return true;
    } catch (_) {
      delete cache[track.id];
      return false;
    }
  }

  function has(storage, trackId, analyzer) {
    return isComplete(read(storage)[trackId], analyzer);
  }

  function clearMemory(storage) {
    if (storage && (typeof storage === 'object' || typeof storage === 'function')) caches.delete(storage);
  }

  return { STORAGE_KEY, VERSION, read, apply, save, has, isComplete, clearMemory };
});
