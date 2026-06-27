const test = require('node:test');
const assert = require('node:assert/strict');
const Library = require('../local-library-store');

function directory(entries) {
  return { kind: 'directory', async *entries() { for (const entry of entries) yield entry; } };
}

test('recursively collects supported audio files in stable path order', async () => {
  const root = directory([
    ['cover.jpg', { kind: 'file', getFile: async () => ({ name: 'cover.jpg' }) }],
    ['Disc 2', directory([['b.flac', { kind: 'file', getFile: async () => ({ name: 'b.flac' }) }]])],
    ['a.mp3', { kind: 'file', getFile: async () => ({ name: 'a.mp3' }) }]
  ]);
  const files = await Library.collectAudioFiles(root);
  assert.deepEqual(files.map(entry => entry.path), ['a.mp3', 'Disc 2/b.flac']);
});

test('permission helper only requests permission when explicitly allowed', async () => {
  let requested = 0;
  const handle = { queryPermission: async () => 'prompt', requestPermission: async () => { requested++; return 'granted'; } };
  assert.equal(await Library.getPermission(handle, false), 'prompt');
  assert.equal(await Library.getPermission(handle, true), 'granted');
  assert.equal(requested, 1);
});

test('skips unreadable entries without aborting the directory scan', async () => {
  const root = directory([
    ['broken.mp3', { kind: 'file', getFile: async () => { throw new Error('permission lost'); } }],
    ['ok.wav', { kind: 'file', getFile: async () => ({ name: 'ok.wav' }) }]
  ]);
  const files = await Library.collectAudioFiles(root);
  assert.deepEqual(files.map(entry => entry.path), ['ok.wav']);
});
