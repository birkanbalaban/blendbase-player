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
