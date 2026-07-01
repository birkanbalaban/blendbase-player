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
    ['master.aiff', { kind: 'file', getFile: async () => ({ name: 'master.aiff' }) }],
    ['a.mp3', { kind: 'file', getFile: async () => ({ name: 'a.mp3' }) }]
  ]);
  const files = await Library.collectAudioFiles(root);
  assert.deepEqual(files.map(entry => entry.path), ['a.mp3', 'Disc 2/b.flac', 'master.aiff']);
});

test('recognizes supported individual audio formats', () => {
  for (const name of ['track.mp3','track.flac','track.wav','track.aiff','track.aif','track.ogg','track.aac','track.m4a','track.opus']) assert.equal(Library.isAudioFileName(name), true);
  assert.equal(Library.isAudioFileName('cover.jpg'), false);
});

test('merges persistent file handles without duplicating the same entry', async () => {
  const first = { kind:'file', name:'a.mp3', isSameEntry: async other => other?.token === 1, token:1 };
  const duplicate = { kind:'file', name:'a.mp3', token:1 };
  const second = { kind:'file', name:'b.aiff', token:2 };
  const merged = await Library.mergeFileHandles([first], [duplicate, second]);
  assert.deepEqual(merged, [first, second]);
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

test('builds stable snapshots and reports library changes', () => {
  const before = Library.snapshotEntries([
    { path:'Album/a.mp3', groupName:'Music', file:{ size:10, lastModified:1 } },
    { path:'old.flac', groupName:'Music', file:{ size:20, lastModified:2 } }
  ]);
  const after = Library.snapshotEntries([
    { path:'Album/a.mp3', groupName:'Music', file:{ size:11, lastModified:3 } },
    { path:'new.aiff', groupName:'Music', file:{ size:30, lastModified:4 } }
  ]);
  assert.deepEqual(Library.diffSnapshots(before, after), {
    added:['Music/new.aiff'],
    updated:['Music/Album/a.mp3'],
    removed:['Music/old.flac'],
    unchanged:[]
  });
});

test('normalizes malformed persisted snapshots', () => {
  assert.deepEqual(Library.normalizeSnapshot([
    null,
    { path:'b.mp3', size:'bad', lastModified:2 },
    { path:'a.mp3', size:1, lastModified:1 },
    { size:4 }
  ]), [
    { path:'a.mp3', size:1, lastModified:1 },
    { path:'b.mp3', size:0, lastModified:2 }
  ]);
});

test('keeps unresolved missing paths until they reappear', () => {
  const first = Library.updateMissingPaths([], { removed:['old.mp3'], added:[], updated:[], unchanged:[] });
  assert.deepEqual(first, ['old.mp3']);
  assert.deepEqual(Library.updateMissingPaths(first, { removed:['gone.flac'], added:['old.mp3'], updated:[], unchanged:[] }), ['gone.flac']);
});
