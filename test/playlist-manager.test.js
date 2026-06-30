const test = require('node:test');
const assert = require('node:assert/strict');
const Playlists = require('../playlist-manager');

test('creates, adds, deduplicates and removes tracks', () => {
  const created = Playlists.create([], 'Warm Up', 10);
  let state = Playlists.addTrack(created.playlists, created.playlist.id, 't1', 11);
  assert.deepEqual(state.addedTrackIds, ['t1']);
  state = Playlists.addTrack(state.playlists, created.playlist.id, 't1', 12);
  assert.deepEqual(state.addedTrackIds, []);
  assert.deepEqual(state.playlists[0].trackIds, ['t1']);
  assert.deepEqual(Playlists.removeTrack(state.playlists, created.playlist.id, 't1', 13)[0].trackIds, []);
});

test('adds multiple dropped tracks while preserving source order', () => {
  const created = Playlists.create([], 'Drop Target', 10);
  let state = Playlists.addTrack(created.playlists, created.playlist.id, 'existing', 11);
  const dropped = Playlists.addTracks(state.playlists, created.playlist.id, ['a', 'existing', 'b', 'a'], 12);

  assert.equal(dropped.added, 2);
  assert.deepEqual(dropped.addedTrackIds, ['a', 'b']);
  assert.deepEqual(dropped.playlists[0].trackIds, ['existing', 'a', 'b']);
  assert.equal(Playlists.addTracks(dropped.playlists, 'missing', ['c'], 13).added, 0);
});

test('clears manual playlist contents without deleting the playlist', () => {
  const manual = { id:'manual', name:'Set', type:'manual', trackIds:['a','b'], updatedAt:1 };
  const smart = { id:'smart', name:'Rules', type:'smart', trackIds:[], smartRules:{ match:'all', terms:[] }, updatedAt:1 };
  const cleared = Playlists.clearTracks([manual, smart], 'manual', 20);
  assert.equal(cleared.removed, 2);
  assert.deepEqual(cleared.playlists[0].trackIds, []);
  assert.equal(cleared.playlists[0].updatedAt, 20);
  const ignored = Playlists.clearTracks(cleared.playlists, 'smart', 30);
  assert.equal(ignored.removed, 0);
  assert.strictEqual(ignored.playlists[1], smart);
});

test('loads legacy object tracks and survives invalid storage', () => {
  const storage = { getItem: () => JSON.stringify([{ id:'p1', name:'Set', tracks:[{id:'a'}, {id:'a'}, {id:'b'}] }]) };
  assert.deepEqual(Playlists.load(storage)[0].trackIds, ['a', 'b']);
  assert.deepEqual(Playlists.load({ getItem: () => '{bad' }), []);
});

test('migrates manual playlists and keeps smart playlists read only', () => {
  const legacy = Playlists.normalizePlaylist({ id: 'old', name: 'Legacy', tracks: [{ id: 'a' }] });
  assert.equal(legacy.type, 'manual');
  assert.deepEqual(legacy.trackIds, ['a']);
  const smart = Playlists.normalizePlaylist({ id: 'smart', name: 'Smart', type: 'smart', trackIds: ['a'], smartRules: { match: 'all', terms: [] } });
  assert.equal(smart.type, 'smart');
  assert.deepEqual(smart.trackIds, []);
  assert.equal(Playlists.addTrack([smart], 'smart', 'b').changed, false);
  assert.deepEqual(Playlists.removeTrack([smart], 'smart', 'a'), [smart]);
  const mixRules = { kind:'harmonicMix', seedPlaylistId:'old', strategy:'harmonic', limit:30 };
  const mix = Playlists.normalizePlaylist({ id:'mix', name:'Harmonic', type:'smart', smartRules:mixRules });
  assert.deepEqual(mix.smartRules, mixRules);
});

test('updates playlist metadata and reorders tracks', () => {
  const playlist = { id: 'p1', name: 'Old', description: '', art: '', trackIds: ['a', 'b', 'c'], createdAt: 1, updatedAt: 1 };
  const updated = Playlists.update([playlist], 'p1', { name: 'Night Set', description: 'Late session' }, 20);
  assert.equal(updated[0].name, 'Night Set');
  assert.equal(updated[0].description, 'Late session');
  assert.deepEqual(Playlists.moveTrack(updated, 'p1', 'c', 'a', 21)[0].trackIds, ['c', 'a', 'b']);
});

test('clears playlist art and reorders the playlist collection', () => {
  const first = { id: 'p1', name: 'First', description: '', art: 'data:image/jpeg;base64,old', trackIds: [], createdAt: 1, updatedAt: 1 };
  const second = { id: 'p2', name: 'Second', description: '', art: '', trackIds: [], createdAt: 2, updatedAt: 2 };
  const third = { id: 'p3', name: 'Third', description: '', art: '', trackIds: [], createdAt: 3, updatedAt: 3 };
  const updated = Playlists.update([first, second, third], 'p1', { name: 'First', description: '', art: '' }, 10);

  assert.equal(updated[0].art, '');
  assert.deepEqual(Playlists.movePlaylist(updated, 'p3', 'p1').map(playlist => playlist.id), ['p3', 'p1', 'p2']);
  assert.strictEqual(Playlists.movePlaylist(updated, 'missing', 'p1'), updated);
});
