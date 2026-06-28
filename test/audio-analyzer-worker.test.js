const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('worker protocol returns analysis for transferred samples', () => {
  const messages = [];
  const context = vm.createContext({ Float32Array, Math, console });
  context.self = context;
  context.postMessage = message => messages.push(message);
  context.importScripts = file => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'audio-analyzer-worker.js'), 'utf8'), context, { filename: 'audio-analyzer-worker.js' });

  const sampleRate = 8000;
  const samples = new Float32Array(sampleRate * 3);
  for (let i = 0; i < samples.length; i++) samples[i] = 0.1 * Math.sin(2 * Math.PI * 440 * i / sampleRate);
  const moodSamples = context.SonicGlassAudioAnalyzer.sampleMoodWindows(samples, 4, 512);
  context.self.onmessage({ data: { jobId: 7, samples: samples.buffer, sampleRate, moodSamples: moodSamples.buffer, moodWindowSize: 512 } });

  assert.equal(messages[0].jobId, 7);
  assert.equal(messages[0].error, undefined);
  assert.ok(Number.isFinite(messages[0].result.loudnessDb));
  assert.equal(messages[0].result.moodBar.length, 1000);
});
