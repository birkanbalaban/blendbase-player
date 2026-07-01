(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassPlaybackError = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function isCurrent(eventTrackId, loadedTrackId) {
    return Boolean(eventTrackId && loadedTrackId && eventTrackId === loadedTrackId);
  }

  function nextPlayable(queue, tracks, failedTrackIds, repeatAll = false) {
    const ids = Array.isArray(queue?.trackIds) ? queue.trackIds : [];
    if (!ids.length || !Number.isInteger(queue.position)) return null;
    const failed = new Set(failedTrackIds || []);
    const available = new Set((tracks || []).map(track => track?.id).filter(Boolean));
    const maxSteps = repeatAll ? ids.length : Math.max(0, ids.length - queue.position - 1);
    for (let step = 1; step <= maxSteps; step++) {
      const position = repeatAll ? (queue.position + step) % ids.length : queue.position + step;
      const trackId = ids[position];
      if (available.has(trackId) && !failed.has(trackId)) return { trackId, position };
    }
    return null;
  }

  return { isCurrent, nextPlayable };
});
