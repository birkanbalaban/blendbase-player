(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.SonicGlassSettings = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DEFAULTS = Object.freeze({
    crossfadeEnabled: true,
    manualCrossfadeEnabled: true,
    crossfadeSeconds: 5,
    rememberLastView: true,
    restoreLastTrack: true,
    autoPlayOnLaunch: false,
    lastView: 'library',
    lastTrackId: '',
    lastTrackIdx: 0,
    lastTrackProgress: 0,
    lastWasPlaying: false,
  });

  const VALID_VIEWS = new Set([
    'library',
    'albums',
    'artists',
    'playlists',
    'local',
    'spotify',
    'soundcloud',
    'settings',
  ]);

  const STORAGE_KEYS = {
    crossfadeEnabled: 'sg_crossfade_enabled',
    manualCrossfadeEnabled: 'sg_manual_crossfade_enabled',
    crossfadeSeconds: 'sg_crossfade_seconds',
    rememberLastView: 'sg_remember_last_view',
    restoreLastTrack: 'sg_restore_last_track',
    autoPlayOnLaunch: 'sg_auto_play_on_launch',
    lastView: 'sg_last_view',
    lastTrackId: 'sg_last_track_id',
    lastTrackIdx: 'sg_last_track_idx',
    lastTrackProgress: 'sg_last_track_progress',
    lastWasPlaying: 'sg_last_was_playing',
  };

  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function toBoolean(value, fallback) {
    if (typeof value === 'boolean') return value;
    if (value === 'true') return true;
    if (value === 'false') return false;
    return fallback;
  }

  function toNumber(value, fallback, min, max) {
    if (value === null || value === undefined || value === '') return fallback;
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
  }

  function toInteger(value, fallback, min, max) {
    if (value === null || value === undefined || value === '') return fallback;
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    const int = Math.trunc(parsed);
    return Math.min(max, Math.max(min, int));
  }

  function toView(value, fallback) {
    return typeof value === 'string' && VALID_VIEWS.has(value) ? value : fallback;
  }

  function normalizeSettings(input = {}) {
    const raw = isPlainObject(input) ? input : {};
    const restoreLastTrack = toBoolean(raw.restoreLastTrack, DEFAULTS.restoreLastTrack);
    const autoPlayOnLaunch = restoreLastTrack
      ? toBoolean(raw.autoPlayOnLaunch, DEFAULTS.autoPlayOnLaunch)
      : false;

    return {
      crossfadeEnabled: toBoolean(raw.crossfadeEnabled, DEFAULTS.crossfadeEnabled),
      manualCrossfadeEnabled: toBoolean(raw.manualCrossfadeEnabled, DEFAULTS.manualCrossfadeEnabled),
      crossfadeSeconds: toNumber(raw.crossfadeSeconds, DEFAULTS.crossfadeSeconds, 1, 15),
      rememberLastView: toBoolean(raw.rememberLastView, DEFAULTS.rememberLastView),
      restoreLastTrack,
      autoPlayOnLaunch,
      lastView: toView(raw.lastView, DEFAULTS.lastView),
      lastTrackId: typeof raw.lastTrackId === 'string' ? raw.lastTrackId : DEFAULTS.lastTrackId,
      lastTrackIdx: toInteger(raw.lastTrackIdx, DEFAULTS.lastTrackIdx, 0, Number.MAX_SAFE_INTEGER),
      lastTrackProgress: toNumber(raw.lastTrackProgress, DEFAULTS.lastTrackProgress, 0, 0.999),
      lastWasPlaying: toBoolean(raw.lastWasPlaying, DEFAULTS.lastWasPlaying),
    };
  }

  function readSettings(storage) {
    const raw = {};
    for (const [key, storageKey] of Object.entries(STORAGE_KEYS)) {
      raw[key] = storage?.getItem?.(storageKey);
    }
    return normalizeSettings(raw);
  }

  function writeSettings(storage, settings) {
    const normalized = normalizeSettings(settings);
    if (!storage?.setItem) return normalized;

    storage.setItem(STORAGE_KEYS.crossfadeEnabled, String(normalized.crossfadeEnabled));
    storage.setItem(STORAGE_KEYS.manualCrossfadeEnabled, String(normalized.manualCrossfadeEnabled));
    storage.setItem(STORAGE_KEYS.crossfadeSeconds, String(normalized.crossfadeSeconds));
    storage.setItem(STORAGE_KEYS.rememberLastView, String(normalized.rememberLastView));
    storage.setItem(STORAGE_KEYS.restoreLastTrack, String(normalized.restoreLastTrack));
    storage.setItem(STORAGE_KEYS.autoPlayOnLaunch, String(normalized.autoPlayOnLaunch));
    storage.setItem(STORAGE_KEYS.lastView, normalized.lastView);
    storage.setItem(STORAGE_KEYS.lastTrackId, normalized.lastTrackId);
    storage.setItem(STORAGE_KEYS.lastTrackIdx, String(normalized.lastTrackIdx));
    storage.setItem(STORAGE_KEYS.lastTrackProgress, String(normalized.lastTrackProgress));
    storage.setItem(STORAGE_KEYS.lastWasPlaying, String(normalized.lastWasPlaying));
    return normalized;
  }

  function resolveStartupContext(settings, tracks) {
    const normalized = normalizeSettings(settings);
    const list = Array.isArray(tracks) ? tracks : [];

    let trackIdx = 0;
    if (normalized.restoreLastTrack && list.length > 0) {
      trackIdx = toInteger(normalized.lastTrackIdx, 0, 0, list.length - 1);
      if (normalized.lastTrackId) {
        const matchIdx = list.findIndex(track => track && track.id === normalized.lastTrackId);
        if (matchIdx >= 0) trackIdx = matchIdx;
      }
    }

    return {
      view: normalized.rememberLastView ? normalized.lastView : DEFAULTS.lastView,
      trackIdx,
      progress: normalized.restoreLastTrack ? normalized.lastTrackProgress : 0,
      shouldAutoPlay: Boolean(normalized.restoreLastTrack && normalized.autoPlayOnLaunch && normalized.lastWasPlaying),
      restoreTrack: normalized.restoreLastTrack,
    };
  }

  return {
    DEFAULTS,
    STORAGE_KEYS,
    VALID_VIEWS,
    normalizeSettings,
    readSettings,
    writeSettings,
    resolveStartupContext,
  };
});
