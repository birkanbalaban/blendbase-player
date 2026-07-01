(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassPlaylistFile = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function normalizePath(value) {
    let path = String(value || '').trim();
    if (/^file:/i.test(path)) {
      try { path = decodeURIComponent(new URL(path).pathname); } catch (_) {}
    }
    const prefix = /^[A-Za-z]:/.test(path) ? path.slice(0, 2) : path.startsWith('/') ? '/' : '';
    const parts = path.replace(/\\/g, '/').split('/');
    const result = [];
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') result.pop();
      else result.push(part);
    }
    return (prefix + (prefix && prefix !== '/' ? '/' : '') + result.join('/')).toLowerCase();
  }

  function dirname(path) {
    const normalized = String(path || '').replace(/\\/g, '/');
    return normalized.slice(0, Math.max(0, normalized.lastIndexOf('/')));
  }

  function basename(path) {
    return normalizePath(path).split('/').pop() || '';
  }

  function resolveEntryPath(entry, playlistPath) {
    if (/^(?:[A-Za-z]:[\\/]|[\\/]{1,2}|file:)/i.test(entry)) return normalizePath(entry);
    return normalizePath(`${dirname(playlistPath)}/${entry}`);
  }

  function parse(text) {
    return String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line && !line.startsWith('#'));
  }

  function match(entries, tracks, playlistPath = '') {
    const localTracks = (tracks || []).filter(track => track?.src === 'local' && track.filePath);
    const byPath = new Map(localTracks.map(track => [normalizePath(track.filePath), track]));
    const byName = new Map();
    for (const track of localTracks) {
      const name = basename(track.filePath);
      const group = byName.get(name) || [];
      group.push(track);
      byName.set(name, group);
    }
    const trackIds = [];
    const missing = [];
    for (const entry of entries || []) {
      const exact = byPath.get(resolveEntryPath(entry, playlistPath));
      const candidates = byName.get(basename(entry)) || [];
      const track = exact || (candidates.length === 1 ? candidates[0] : null);
      if (track && !trackIds.includes(track.id)) trackIds.push(track.id);
      else if (!track) missing.push(entry);
    }
    return { trackIds, missing };
  }

  function serialize(tracks) {
    const lines = ['#EXTM3U'];
    for (const track of tracks || []) {
      if (!track?.filePath) continue;
      lines.push(`#EXTINF:${Number.isFinite(track.secs) ? Math.floor(track.secs) : -1},${track.artist || 'Unknown Artist'} - ${track.title || basename(track.filePath)}`);
      lines.push(String(track.filePath).replace(/\r|\n/g, ''));
    }
    return lines.join('\n') + '\n';
  }

  return { normalizePath, dirname, basename, resolveEntryPath, parse, match, serialize };
});
