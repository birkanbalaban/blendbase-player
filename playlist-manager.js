(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassPlaylists = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STORAGE_KEY = 'sg_playlists_v1';

  function normalizeTrackIds(tracks) {
    if (!Array.isArray(tracks)) return [];
    return [...new Set(tracks.map(track => typeof track === 'string' ? track : track?.id).filter(Boolean))];
  }

  function normalizePlaylist(value) {
    if (!value || typeof value !== 'object') return null;
    const name = String(value.name || '').trim();
    if (!name) return null;
    const type = value.type === 'smart' ? 'smart' : 'manual';
    return {
      id: String(value.id || `pl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`),
      name,
      description: String(value.description || '').trim(),
      art: String(value.art || ''),
      type,
      smartRules: type === 'smart' && value.smartRules && typeof value.smartRules === 'object' ? value.smartRules : null,
      trackIds: type === 'smart' ? [] : normalizeTrackIds(value.trackIds || value.tracks),
      createdAt: Number(value.createdAt) || Date.now(),
      updatedAt: Number(value.updatedAt) || Date.now()
    };
  }

  function load(storage) {
    try {
      const parsed = JSON.parse(storage?.getItem?.(STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.map(normalizePlaylist).filter(Boolean) : [];
    } catch (_) {
      return [];
    }
  }

  function save(storage, playlists) {
    const normalized = (Array.isArray(playlists) ? playlists : []).map(normalizePlaylist).filter(Boolean);
    storage?.setItem?.(STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  }

  function create(playlists, name, now = Date.now()) {
    const cleanName = String(name || '').trim();
    if (!cleanName) throw new Error('Playlist name is required');
    const playlist = { id: `pl_${now}_${Math.random().toString(36).slice(2, 8)}`, name: cleanName, description: '', art: '', type: 'manual', smartRules: null, trackIds: [], createdAt: now, updatedAt: now };
    return { playlists: [...playlists, playlist], playlist };
  }

  function remove(playlists, playlistId) {
    return playlists.filter(playlist => playlist.id !== playlistId);
  }

  function addTrack(playlists, playlistId, trackId, now = Date.now()) {
    let changed = false;
    const next = playlists.map(playlist => {
      if (playlist.id !== playlistId || playlist.type === 'smart' || playlist.trackIds.includes(trackId)) return playlist;
      changed = true;
      return { ...playlist, trackIds: [...playlist.trackIds, trackId], updatedAt: now };
    });
    return { playlists: next, changed, addedTrackIds: changed ? [trackId] : [] };
  }

  function addTracks(playlists, playlistId, trackIds, now = Date.now()) {
    const additions = normalizeTrackIds(trackIds);
    let added = 0;
    let addedTrackIds = [];
    const next = playlists.map(playlist => {
      if (playlist.id !== playlistId) return playlist;
      if (playlist.type === 'smart') return playlist;
      const existing = new Set(playlist.trackIds);
      const unique = [];
      for (const trackId of additions) {
        if (existing.has(trackId)) continue;
        existing.add(trackId);
        unique.push(trackId);
      }
      if (!unique.length) return playlist;
      added = unique.length;
      addedTrackIds = unique;
      return { ...playlist, trackIds: [...playlist.trackIds, ...unique], updatedAt: now };
    });
    return { playlists: next, added, addedTrackIds };
  }

  function removeTrack(playlists, playlistId, trackId, now = Date.now()) {
    return playlists.map(playlist => playlist.id === playlistId
      ? (playlist.type === 'smart' ? playlist : { ...playlist, trackIds: playlist.trackIds.filter(id => id !== trackId), updatedAt: now })
      : playlist);
  }

  function clearTracks(playlists, playlistId, now = Date.now()) {
    let removed = 0;
    const next = playlists.map(playlist => {
      if (playlist.id !== playlistId || playlist.type === 'smart' || !playlist.trackIds.length) return playlist;
      removed = playlist.trackIds.length;
      return { ...playlist, trackIds: [], updatedAt: now };
    });
    return { playlists: next, removed };
  }

  function update(playlists, playlistId, changes, now = Date.now()) {
    const name = String(changes?.name || '').trim();
    if (!name) throw new Error('Playlist name is required');
    return playlists.map(playlist => playlist.id === playlistId ? {
      ...playlist,
      name,
      description: String(changes.description || '').trim(),
      art: Object.prototype.hasOwnProperty.call(changes || {}, 'art') ? String(changes.art || '') : String(playlist.art || ''),
      type: changes.type === 'smart' ? 'smart' : (changes.type === 'manual' ? 'manual' : (playlist.type || 'manual')),
      smartRules: changes.type === 'smart' || playlist.type === 'smart' ? (changes.smartRules || playlist.smartRules || null) : null,
      trackIds: changes.type === 'smart' ? [] : playlist.trackIds,
      updatedAt: now
    } : playlist);
  }

  function movePlaylist(playlists, fromPlaylistId, toPlaylistId) {
    const from = playlists.findIndex(playlist => playlist.id === fromPlaylistId);
    const to = playlists.findIndex(playlist => playlist.id === toPlaylistId);
    if (from < 0 || to < 0 || from === to) return playlists;
    const next = [...playlists];
    const [playlist] = next.splice(from, 1);
    next.splice(to, 0, playlist);
    return next;
  }

  function moveTrack(playlists, playlistId, fromTrackId, toTrackId, now = Date.now()) {
    return playlists.map(playlist => {
      if (playlist.id !== playlistId) return playlist;
      if (playlist.type === 'smart') return playlist;
      const from = playlist.trackIds.indexOf(fromTrackId);
      const to = playlist.trackIds.indexOf(toTrackId);
      if (from < 0 || to < 0 || from === to) return playlist;
      const trackIds = [...playlist.trackIds];
      const [trackId] = trackIds.splice(from, 1);
      trackIds.splice(to, 0, trackId);
      return { ...playlist, trackIds, updatedAt: now };
    });
  }

  function resolveTracks(playlist, tracks) {
    const byId = new Map(tracks.map(track => [track.id, track]));
    return (playlist?.trackIds || []).map(id => byId.get(id)).filter(Boolean);
  }

  return { STORAGE_KEY, load, save, create, remove, addTrack, addTracks, removeTrack, clearTracks, update, moveTrack, movePlaylist, resolveTracks, normalizePlaylist };
});
