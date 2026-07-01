const test = require('node:test');
const assert = require('node:assert/strict');
const Health = require('../library-health');

test('classifies persistent and track-level library issues', () => {
  const issues = Health.inspect([
    { id:'a', src:'local', title:'Broken', filePath:'/Music/a.mp3', playbackStatus:'error', analysisStatus:'error', art:'' },
    { id:'b', src:'local', title:'Healthy', analysisStatus:'complete', art:'cover' },
    { id:'remote', src:'spotify', title:'Remote', analysisStatus:'idle', art:'' }
  ], ['/Music/missing.flac']);
  assert.deepEqual(Health.summarize(issues), { missing:1, playback:1, analysis:1, artwork:1, total:4 });
  assert.equal(issues.some(issue => issue.trackId === 'remote'), false);
});

test('deduplicates missing paths', () => {
  assert.equal(Health.inspect([], ['a.mp3', 'a.mp3']).length, 1);
});
