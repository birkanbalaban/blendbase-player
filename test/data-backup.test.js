const test = require('node:test');
const assert = require('node:assert/strict');
const Backup = require('../data-backup');

function createStorage(initial = {}, failKey = '') {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem(key, value) {
      if (key === failKey) throw new Error('quota exceeded');
      values.set(key, String(value));
    },
    removeItem: key => values.delete(key),
    values
  };
}

test('exports portable data while excluding tokens and unknown keys', () => {
  const storage = createStorage({
    sg_playlists_v1: '[{"id":"p1"}]',
    sg_playback_stats_v1: '{"t1":{"playCount":2}}',
    sg_volume: '0.7',
    sg_spotify_token: 'secret-token',
    sg_sc_token: 'another-secret',
    unrelated: 'ignore-me'
  });
  const backup = Backup.create(storage, '2026-06-27T12:00:00.000Z');

  assert.equal(backup.format, Backup.FORMAT);
  assert.equal(backup.entries.sg_volume, '0.7');
  assert.equal(backup.entries.sg_playback_stats_v1, '{"t1":{"playCount":2}}');
  assert.equal(backup.entries.sg_spotify_token, undefined);
  assert.equal(backup.entries.sg_sc_token, undefined);
  assert.equal(backup.entries.unrelated, undefined);
});

test('parses supported backups and discards injected keys', () => {
  const parsed = Backup.parse(JSON.stringify({
    format: Backup.FORMAT,
    version: 1,
    createdAt: 'now',
    entries: { sg_favorites_v1: '["t1"]', sg_spotify_token: 'do-not-import' }
  }));

  assert.deepEqual(parsed.entries, { sg_favorites_v1: '["t1"]' });
  assert.throws(() => Backup.parse('{bad'), /valid JSON/);
  assert.throws(() => Backup.parse(JSON.stringify({ format: Backup.FORMAT, version: 99, entries: {} })), /Unsupported/);
});

test('restores an exact snapshot without changing secrets', () => {
  const storage = createStorage({ sg_volume: '0.2', sg_eq_preset: 'Rock', sg_spotify_token: 'keep-secret' });
  Backup.restore(storage, JSON.stringify({
    format: Backup.FORMAT,
    version: 1,
    entries: { sg_volume: '0.9' }
  }));

  assert.equal(storage.getItem('sg_volume'), '0.9');
  assert.equal(storage.getItem('sg_eq_preset'), null);
  assert.equal(storage.getItem('sg_spotify_token'), 'keep-secret');
});

test('rolls back every portable key when restore fails', () => {
  const storage = createStorage({ sg_volume: '0.2', sg_eq_preset: 'Flat' }, 'sg_eq_gains');
  const backup = {
    format: Backup.FORMAT,
    version: 1,
    entries: { sg_volume: '0.8', sg_eq_gains: '[1,2,3]' }
  };

  assert.throws(() => Backup.restore(storage, backup), /quota exceeded/);
  assert.equal(storage.getItem('sg_volume'), '0.2');
  assert.equal(storage.getItem('sg_eq_preset'), 'Flat');
});
