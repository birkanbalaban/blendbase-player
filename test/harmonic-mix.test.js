const test = require('node:test');
const assert = require('node:assert/strict');
const Mix = require('../harmonic-mix');

function mood(red, green, blue, movement = 0) {
  return Array.from({ length: 1000 }, (_, index) => {
    const pulse = index % 2 ? movement : 0;
    return [Math.min(255, red + pulse), Math.min(255, green + pulse), Math.min(255, blue + pulse)];
  });
}

function track(id, key, bpm, colors) {
  return { id, key, bpm, moodBar: colors, analysisStatus:'complete' };
}

const tracks = [
  track('seed', 'Am', 120, mood(35, 45, 80, 8)),
  track('neighbor', 'Em', 122, mood(38, 48, 84, 8)),
  track('parallel', 'C', 121, mood(36, 46, 82, 8)),
  track('lower', 'Dm', 118, mood(24, 32, 60, 4)),
  track('bright', 'F#', 128, mood(180, 120, 80, 20)),
  { id:'pending', key:'Am', bpm:120, moodBar:mood(30, 40, 70), analysisStatus:'analyzing' }
];

test('maps detected keys onto the Camelot wheel including enharmonic names', () => {
  assert.deepEqual(Mix.camelotForKey('Am'), { number:8, mode:'A', label:'8A' });
  assert.deepEqual(Mix.camelotForKey('C major'), { number:8, mode:'B', label:'8B' });
  assert.deepEqual(Mix.camelotForKey('G#m'), { number:1, mode:'A', label:'1A' });
  assert.deepEqual(Mix.camelotForKey('C#m'), { number:12, mode:'A', label:'12A' });
  assert.deepEqual(Mix.camelotForKey('C#'), { number:3, mode:'B', label:'3B' });
  assert.equal(Mix.camelotForKey('unknown'), null);
});

test('scores same, parallel and neighboring Camelot keys as safe transitions', () => {
  assert.equal(Mix.harmonicCompatibility({ key:'Am' }, { key:'Am' }), 1);
  assert.equal(Mix.harmonicCompatibility({ key:'Am' }, { key:'C' }), 0.94);
  assert.equal(Mix.harmonicCompatibility({ key:'Am' }, { key:'Em' }), 0.92);
  assert.ok(Mix.harmonicCompatibility({ key:'Am' }, { key:'F#' }) < 0.5);
});

test('uses only fully analyzed tracks and creates deterministic dynamic mixes', () => {
  assert.equal(Mix.isAnalyzed(tracks[0]), true);
  assert.equal(Mix.isAnalyzed(tracks.at(-1)), false);
  const rules = { kind:'harmonicMix', seedPlaylistId:'playlist-1', strategy:'harmonic', limit:4 };
  const first = Mix.resolve(tracks, rules, { seedTrackIds:['seed'] }).map(item => item.id);
  const second = Mix.resolve(tracks, rules, { seedTrackIds:['seed'] }).map(item => item.id);
  assert.deepEqual(first, second);
  assert.equal(first[0], 'seed');
  assert.ok(first.includes('neighbor'));
  assert.ok(first.includes('parallel'));
  assert.ok(!first.includes('pending'));
});

test('energy strategy begins with the calmest compatible analyzed track', () => {
  const result = Mix.resolve(tracks, { kind:'harmonicMix', seedPlaylistId:'playlist-1', strategy:'energy', limit:5 }, { seedTrackIds:['seed','neighbor'] });
  assert.equal(result[0].id, 'lower');
  assert.ok(result.length >= 3);
});

test('normalizes compact persisted mix rules and previews all choices', () => {
  const rules = Mix.normalizeRules({ seedPlaylistId:'p1', strategy:'bad', limit:999 });
  assert.deepEqual(rules, { kind:'harmonicMix', seedPlaylistId:'p1', strategy:'harmonic', limit:100 });
  assert.equal(Mix.isMixRules(rules), true);
  assert.deepEqual(Mix.preview(tracks, ['seed']).map(item => item.strategy), ['harmonic','mood','energy']);
});
