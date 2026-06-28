(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassDataBackup = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const FORMAT = 'sonicglass-data-backup';
  const VERSION = 1;
  const MAX_BYTES = 32 * 1024 * 1024;
  const STORAGE_KEYS = Object.freeze([
    'sg_playlists_v1',
    'sg_favorites_v1',
    'sg_history_v1',
    'sg_playback_stats_v1',
    'sg_track_metadata_v1',
    'sg_track_analysis_v1',
    'sg_queue_v1',
    'sg_crossfade_enabled',
    'sg_manual_crossfade_enabled',
    'sg_crossfade_seconds',
    'sg_remember_last_view',
    'sg_restore_last_track',
    'sg_auto_play_on_launch',
    'sg_last_view',
    'sg_last_track_id',
    'sg_last_track_idx',
    'sg_last_track_progress',
    'sg_last_was_playing',
    'sg_volume',
    'sg_viz_on',
    'sg_eq_enabled',
    'sg_eq_preamp',
    'sg_eq_preset',
    'sg_eq_gains',
    'sg_normalization',
    'sg_fade_pause_seconds',
    'sg_spotify_id',
    'sg_sc_id',
    'sg_sp_redirect'
  ]);
  const ALLOWED_KEYS = new Set(STORAGE_KEYS);

  function create(storage, createdAt = new Date().toISOString()) {
    const entries = {};
    for (const key of STORAGE_KEYS) {
      const value = storage?.getItem?.(key);
      if (typeof value === 'string') entries[key] = value;
    }
    return { format: FORMAT, version: VERSION, createdAt: String(createdAt), entries };
  }

  function serialize(storage, createdAt) {
    return JSON.stringify(create(storage, createdAt), null, 2);
  }

  function parse(text) {
    if (typeof text !== 'string' || !text.trim()) throw new Error('Backup file is empty');
    if (new TextEncoder().encode(text).byteLength > MAX_BYTES) throw new Error('Backup file is too large');

    let value;
    try { value = JSON.parse(text); }
    catch (_) { throw new Error('Backup file is not valid JSON'); }
    if (!value || value.format !== FORMAT || value.version !== VERSION) throw new Error('Unsupported SonicGlass backup');
    if (!value.entries || typeof value.entries !== 'object' || Array.isArray(value.entries)) throw new Error('Backup data is missing');

    const entries = {};
    for (const [key, entryValue] of Object.entries(value.entries)) {
      if (ALLOWED_KEYS.has(key) && typeof entryValue === 'string') entries[key] = entryValue;
    }
    return { format: FORMAT, version: VERSION, createdAt: String(value.createdAt || ''), entries };
  }

  function restore(storage, backup) {
    if (!storage?.setItem || !storage?.removeItem) throw new Error('Storage is unavailable');
    const normalized = typeof backup === 'string' ? parse(backup) : parse(JSON.stringify(backup));
    const previous = new Map(STORAGE_KEYS.map(key => [key, storage.getItem(key)]));

    try {
      for (const key of STORAGE_KEYS) storage.removeItem(key);
      for (const [key, value] of Object.entries(normalized.entries)) storage.setItem(key, value);
    } catch (error) {
      for (const key of STORAGE_KEYS) {
        const oldValue = previous.get(key);
        if (oldValue === null) storage.removeItem(key);
        else storage.setItem(key, oldValue);
      }
      throw error;
    }
    return normalized;
  }

  return { FORMAT, VERSION, MAX_BYTES, STORAGE_KEYS, create, serialize, parse, restore };
});
