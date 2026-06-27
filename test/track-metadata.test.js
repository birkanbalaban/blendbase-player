const test = require('node:test');
const assert = require('node:assert/strict');
const Metadata = require('../track-metadata');

test('normalizes editable metadata and preserves safe fallbacks', () => {
  assert.deepEqual(Metadata.normalize({ title: '  Song ', artist: '', album: ' Set ' }), {
    title: 'Song', artist: 'Unknown Artist', album: 'Set', year: '', genre: '', trackNumber: ''
  });
});

test('saves and reapplies metadata overrides by stable track id', () => {
  const values = {};
  const storage = { setItem: (key, value) => { values[key] = value; }, getItem: key => values[key] };
  const next = Metadata.save(storage, {}, 'local_a.mp3', { title: 'Edited', artist: 'Artist' });
  const track = Metadata.apply({ id: 'local_a.mp3', title: 'Original', artist: 'Old' }, next);
  assert.equal(track.title, 'Edited');
  assert.equal(Metadata.load(storage)['local_a.mp3'].artist, 'Artist');
});
