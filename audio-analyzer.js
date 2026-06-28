(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassAudioAnalyzer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const KEY_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MAJOR = [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
  const MINOR = [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];

  function estimateBpmDetails(samples, sampleRate) {
    const hop = Math.max(1, Math.round(sampleRate / 200));
    const envelope = [];
    for (let i = 0; i < samples.length; i += hop) {
      let energy = 0;
      for (let j = i; j < Math.min(i + hop, samples.length); j++) energy += samples[j] * samples[j];
      envelope.push(Math.sqrt(energy / hop));
    }
    const onset = envelope.map((value, i) => Math.max(0, value - (envelope[i - 1] ?? value)));
    const rate = sampleRate / hop;
    let bestBpm = 0, bestScore = -Infinity;
    const scores = [];
    for (let bpm = 70; bpm <= 190; bpm++) {
      const lag = Math.round(rate * 60 / bpm);
      let score = 0;
      for (let i = lag; i < onset.length; i++) score += onset[i] * onset[i - lag];
      scores.push(score);
      if (score > bestScore) { bestScore = score; bestBpm = bpm; }
    }
    if (!(bestScore > 0)) return { bpm: null, confidence: 0 };
    const sorted = [...scores].sort((a, b) => b - a);
    const comparison = sorted[Math.min(4, sorted.length - 1)] || 0;
    const confidence = Math.max(0, Math.min(1, (bestScore - comparison) / bestScore));
    return { bpm: bestBpm, confidence };
  }

  function estimateBpm(samples, sampleRate) {
    return estimateBpmDetails(samples, sampleRate).bpm;
  }

  function goertzel(samples, sampleRate, frequency) {
    const step = Math.max(1, Math.floor(samples.length / (sampleRate * 12)));
    const omega = 2 * Math.PI * frequency / (sampleRate / step);
    const coeff = 2 * Math.cos(omega);
    let s0 = 0, s1 = 0, s2 = 0;
    for (let i = 0; i < samples.length; i += step) { s0 = samples[i] + coeff * s1 - s2; s2 = s1; s1 = s0; }
    return Math.max(0, s1 * s1 + s2 * s2 - coeff * s1 * s2);
  }

  function estimateKey(samples, sampleRate) {
    const chroma = new Array(12).fill(0);
    for (let midi = 36; midi <= 83; midi++) {
      const frequency = 440 * Math.pow(2, (midi - 69) / 12);
      chroma[midi % 12] += Math.log1p(goertzel(samples, sampleRate, frequency));
    }
    const mean = chroma.reduce((a, b) => a + b, 0) / chroma.length;
    if (!Number.isFinite(mean) || mean === 0) return null;
    let best = { score: -Infinity, root: 0, mode: 'major' };
    let secondScore = -Infinity;
    for (let root = 0; root < 12; root++) {
      for (const [mode, profile] of [['major', MAJOR], ['minor', MINOR]]) {
        let score = 0;
        for (let i = 0; i < 12; i++) score += chroma[(i + root) % 12] * profile[i];
        if (score > best.score) { secondScore = best.score; best = { score, root, mode }; }
        else if (score > secondScore) secondScore = score;
      }
    }
    const confidence = Math.max(0, Math.min(1, (best.score - secondScore) / Math.max(1, Math.abs(best.score))));
    return { name: KEY_NAMES[best.root] + (best.mode === 'minor' ? 'm' : ''), root: best.root, mode: best.mode, confidence };
  }

  function estimateLoudness(samples, targetDb = -14) {
    let sum = 0, count = 0, peak = 0;
    for (let i = 0; i < samples.length; i++) {
      const value = samples[i];
      sum += value * value;
      peak = Math.max(peak, Math.abs(value));
      count++;
    }
    const rms = Math.sqrt(sum / Math.max(1, count));
    const loudnessDb = rms > 0 ? 20 * Math.log10(rms) : -Infinity;
    const gainDb = Number.isFinite(loudnessDb) ? Math.max(-12, Math.min(12, targetDb - loudnessDb)) : 0;
    return { loudnessDb, peakDb: peak > 0 ? 20 * Math.log10(peak) : -Infinity, gainDb };
  }

  function sampleMoodWindows(samples, segmentCount = 120, windowSize = 2048) {
    if (!samples?.length) return new Float32Array();
    const segments = Math.max(1, Math.trunc(segmentCount));
    const size = Math.max(64, Math.trunc(windowSize));
    const output = new Float32Array(segments * size);
    for (let segment = 0; segment < segments; segment++) {
      const center = Math.floor((segment + 0.5) * samples.length / segments);
      const start = Math.max(0, Math.min(samples.length - size, center - Math.floor(size / 2)));
      const source = samples.subarray(start, Math.min(samples.length, start + size));
      output.set(source, segment * size);
    }
    return output;
  }

  function estimateMoodBar(windows, sampleRate, windowSize = 2048) {
    const size = Math.max(64, Math.trunc(windowSize));
    const count = Math.floor((windows?.length || 0) / size);
    if (!count || !sampleRate) return [];
    const bands = [[80, 120, 200], [400, 800, 1600], [3000, 3500, 6000]];
    const values = [];
    let maxRms = 0;
    for (let segment = 0; segment < count; segment++) {
      const samples = windows.subarray(segment * size, (segment + 1) * size);
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      const rms = Math.sqrt(sum / samples.length);
      const energies = bands.map(frequencies => frequencies.reduce((total, frequency) => {
        if (frequency >= sampleRate / 2) return total;
        return total + goertzel(samples, sampleRate, frequency) / (samples.length * samples.length);
      }, 0));
      maxRms = Math.max(maxRms, rms);
      values.push({ energies, rms });
    }
    return values.map(({ energies, rms }) => {
      const brightness = maxRms ? Math.sqrt(rms / maxRms) : 0;
      const total = energies.reduce((sum, value) => sum + value, 0);
      return energies.map(value => Math.round(18 + 237 * brightness * Math.sqrt(value / Math.max(total, 1e-12))));
    });
  }

  function encodeMoodBar(colors) {
    if (!Array.isArray(colors)) return '';
    return colors.filter(color => Array.isArray(color) && color.length === 3).map(color => color.map(value => {
      const byte = Math.max(0, Math.min(255, Math.round(Number(value) || 0)));
      return byte.toString(16).padStart(2, '0');
    }).join('')).join('');
  }

  function decodeMoodBar(value) {
    if (Array.isArray(value)) return value.filter(color => Array.isArray(color) && color.length === 3);
    if (typeof value !== 'string' || value.length % 6 !== 0 || !/^[0-9a-f]*$/i.test(value)) return [];
    const colors = [];
    for (let offset = 0; offset < value.length; offset += 6) {
      colors.push([0, 2, 4].map(channel => parseInt(value.slice(offset + channel, offset + channel + 2), 16)));
    }
    return colors;
  }

  function analyze(samples, sampleRate, moodWindows, moodWindowSize) {
    if (!samples?.length || !sampleRate) throw new Error('Audio samples and sample rate are required');
    const bpm = estimateBpmDetails(samples, sampleRate);
    const result = { bpm: bpm.bpm, bpmConfidence: bpm.confidence, key: estimateKey(samples, sampleRate), ...estimateLoudness(samples) };
    if (moodWindows?.length) result.moodBar = estimateMoodBar(moodWindows, sampleRate, moodWindowSize);
    return result;
  }

  return { analyze, estimateBpm, estimateBpmDetails, estimateKey, estimateLoudness, sampleMoodWindows, estimateMoodBar, encodeMoodBar, decodeMoodBar };
});
