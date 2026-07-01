(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassLibraryHealth = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const KINDS = Object.freeze(['missing', 'playback', 'analysis', 'artwork']);

  function inspect(tracks, missingPaths = []) {
    const issues = [];
    for (const path of [...new Set((missingPaths || []).filter(Boolean))]) {
      issues.push({ kind:'missing', id:`missing:${path}`, title:path.split('/').pop() || path, detail:path });
    }
    for (const track of (tracks || []).filter(item => item?.src === 'local')) {
      if (track.playbackStatus === 'error') issues.push({ kind:'playback', id:`playback:${track.id}`, trackId:track.id, title:track.title, detail:track.filePath || track.fileName || 'Playback failed' });
      if (track.analysisStatus !== 'complete') issues.push({ kind:'analysis', id:`analysis:${track.id}`, trackId:track.id, title:track.title, detail:track.analysisStatus === 'error' ? 'Analysis failed' : 'Analysis pending' });
      if (!track.art) issues.push({ kind:'artwork', id:`artwork:${track.id}`, trackId:track.id, title:track.title, detail:track.album || track.fileName || 'No embedded artwork' });
    }
    return issues;
  }

  function summarize(issues) {
    const counts = Object.fromEntries(KINDS.map(kind => [kind, 0]));
    for (const issue of issues || []) if (Object.hasOwn(counts, issue?.kind)) counts[issue.kind]++;
    return { ...counts, total:Object.values(counts).reduce((sum, count) => sum + count, 0) };
  }

  return { KINDS, inspect, summarize };
});
