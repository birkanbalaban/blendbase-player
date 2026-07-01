const test = require('node:test');
const assert = require('node:assert/strict');
const PlaylistFile = require('../playlist-file');

test('parses M3U comments, BOM and path entries', () => {
  assert.deepEqual(PlaylistFile.parse('\uFEFF#EXTM3U\n#EXTINF:120,Artist - Song\nMusic/Song.mp3\r\n\n'), ['Music/Song.mp3']);
});

test('matches exact and unique relative playlist paths without guessing duplicates', () => {
  const tracks = [
    { id:'a', src:'local', filePath:'/Music/Set/a.mp3' },
    { id:'b1', src:'local', filePath:'/Music/One/same.mp3' },
    { id:'b2', src:'local', filePath:'/Music/Two/same.mp3' }
  ];
  assert.deepEqual(PlaylistFile.match(['Set/a.mp3', 'same.mp3', 'missing.flac'], tracks, '/Music/list.m3u'), {
    trackIds:['a'],
    missing:['same.mp3', 'missing.flac']
  });
});

test('serializes local tracks as extended M3U', () => {
  const text = PlaylistFile.serialize([{ filePath:'/Music/a.flac', secs:65.9, artist:'A', title:'Song' }]);
  assert.equal(text, '#EXTM3U\n#EXTINF:65,A - Song\n/Music/a.flac\n');
});
