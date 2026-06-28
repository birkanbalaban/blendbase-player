const test = require('node:test');
const assert = require('node:assert/strict');
const Analyzer = require('../audio-analyzer');

test('estimates tempo from a synthetic click track', () => {
  const rate = 8000, bpm = 120, samples = new Float32Array(rate * 12);
  for (let beat = 0; beat < 24; beat++) {
    const start = Math.round(beat * rate * 60 / bpm);
    for (let i = 0; i < 120; i++) samples[start + i] = Math.exp(-i / 20);
  }
  assert.ok(Math.abs(Analyzer.estimateBpm(samples, rate) - bpm) <= 2);
  const result = Analyzer.analyze(samples, rate);
  assert.ok(result.bpmConfidence >= 0 && result.bpmConfidence <= 1);
});

test('estimates loudness and bounded normalization gain', () => {
  const samples = Float32Array.from({ length: 8000 }, (_, i) => 0.1 * Math.sin(i / 10));
  const result = Analyzer.estimateLoudness(samples);
  assert.ok(result.loudnessDb < 0);
  assert.ok(result.gainDb >= -12 && result.gainDb <= 12);
});

test('builds a Clementine-style Bark spectrum mood bar', () => {
  const rate = 16000;
  const low = Float32Array.from({ length: rate }, (_, i) => 0.5 * Math.sin(2 * Math.PI * 120 * i / rate));
  const high = Float32Array.from({ length: rate }, (_, i) => 0.5 * Math.sin(2 * Math.PI * 3500 * i / rate));
  const source = new Float32Array(rate * 2);
  source.set(low, 0);
  source.set(high, rate);
  const windows = Analyzer.sampleMoodWindows(source, 20, 256, rate);
  const mood = Analyzer.estimateMoodBar(windows, rate, 256);

  assert.equal(mood.length, 1000);
  assert.ok(mood[100][0] > mood[100][2], 'low-frequency region should be red dominant');
  assert.ok(mood[900][2] > mood[100][2], 'high-frequency region should carry more blue energy');
  assert.ok(mood.flat().every(value => Number.isInteger(value) && value >= 0 && value <= 255));
  const encoded = Analyzer.encodeMoodBar(mood);
  assert.equal(encoded.length, mood.length * 6);
  assert.deepEqual(Analyzer.decodeMoodBar(encoded), mood);
  assert.deepEqual(Analyzer.decodeMoodBar(mood), mood);
});
