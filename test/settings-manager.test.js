const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const settingsPath = path.join(__dirname, '..', 'settings-manager.js');
const settingsUrl = pathToFileURL(settingsPath).href;

async function loadSettings() {
  const mod = await import(settingsUrl + `?t=${Date.now()}`);
  return mod.default || mod;
}

function createStorage(seed = {}) {
  const store = new Map(Object.entries(seed));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

test('normalizeSettings clamps invalid persisted values', async () => {
  const settings = await loadSettings();
  const normalized = settings.normalizeSettings({
    crossfadeSeconds: '99',
    crossfadeEnabled: 'false',
    manualCrossfadeEnabled: 'true',
    rememberLastView: 'true',
    restoreLastTrack: 'true',
    autoPlayOnLaunch: 'true',
    lastView: 'not-a-view',
    lastTrackIdx: '-4',
    lastTrackProgress: '5',
    lastWasPlaying: 'true',
  });

  assert.equal(normalized.crossfadeSeconds, 15);
  assert.equal(normalized.crossfadeEnabled, false);
  assert.equal(normalized.manualCrossfadeEnabled, true);
  assert.equal(normalized.rememberLastView, true);
  assert.equal(normalized.restoreLastTrack, true);
  assert.equal(normalized.autoPlayOnLaunch, true);
  assert.equal(normalized.lastView, 'library');
  assert.equal(normalized.lastTrackIdx, 0);
  assert.equal(normalized.lastTrackProgress, 0.999);
});

test('empty storage preserves numeric defaults', async () => {
  const settings = await loadSettings();
  const restored = settings.readSettings(createStorage());

  assert.equal(restored.crossfadeSeconds, settings.DEFAULTS.crossfadeSeconds);
  assert.equal(restored.lastTrackIdx, settings.DEFAULTS.lastTrackIdx);
  assert.equal(restored.lastTrackProgress, settings.DEFAULTS.lastTrackProgress);
});

test('writeSettings and readSettings preserve audio startup prefs', async () => {
  const settings = await loadSettings();
  const storage = createStorage();

  settings.writeSettings(storage, {
    crossfadeEnabled: true,
    manualCrossfadeEnabled: false,
    crossfadeSeconds: 7.5,
    rememberLastView: false,
    restoreLastTrack: true,
    autoPlayOnLaunch: true,
    lastView: 'artists',
    lastTrackId: 'track-123',
    lastTrackIdx: 4,
    lastTrackProgress: 0.42,
    lastWasPlaying: true,
  });

  const restored = settings.readSettings(storage);
  assert.equal(restored.crossfadeEnabled, true);
  assert.equal(restored.manualCrossfadeEnabled, false);
  assert.equal(restored.crossfadeSeconds, 7.5);
  assert.equal(restored.rememberLastView, false);
  assert.equal(restored.restoreLastTrack, true);
  assert.equal(restored.autoPlayOnLaunch, true);
  assert.equal(restored.lastView, 'artists');
  assert.equal(restored.lastTrackId, 'track-123');
  assert.equal(restored.lastTrackIdx, 4);
  assert.equal(restored.lastTrackProgress, 0.42);
  assert.equal(restored.lastWasPlaying, true);
});

test('resolveStartupContext maps saved settings to startup behavior', async () => {
  const settings = await loadSettings();
  const context = settings.resolveStartupContext({
    rememberLastView: true,
    restoreLastTrack: true,
    autoPlayOnLaunch: true,
    lastView: 'artists',
    lastTrackId: 'b',
    lastTrackIdx: 1,
    lastTrackProgress: 0.73,
    lastWasPlaying: true,
  }, [
    { id: 'a' },
    { id: 'b' },
    { id: 'c' },
  ]);

  assert.equal(context.view, 'artists');
  assert.equal(context.trackIdx, 1);
  assert.equal(context.progress, 0.73);
  assert.equal(context.shouldAutoPlay, true);
  assert.equal(context.restoreTrack, true);
});

test('older settings default manual-skip crossfade to enabled', async () => {
  const settings = await loadSettings();
  const restored = settings.readSettings(createStorage({ sg_crossfade_enabled: 'false' }));

  assert.equal(restored.crossfadeEnabled, false);
  assert.equal(restored.manualCrossfadeEnabled, true);
});
