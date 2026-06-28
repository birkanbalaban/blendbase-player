(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassAudioAnalyzer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const KEY_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MAJOR = [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
  const MINOR = [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
  const BARK_LIMITS = [100, 200, 300, 400, 510, 630, 770, 920, 1080, 1270, 1480, 1720, 2000, 2320, 2700, 3150, 3700, 4400, 5300, 6400, 7700, 9500, 12000, 15500];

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

  function sampleMoodWindows(samples, segmentCount, windowSize = 256, sampleRate = 44100) {
    if (!samples?.length) return new Float32Array();
    const segments = Math.max(1, Math.trunc(segmentCount || Math.ceil(samples.length / sampleRate * 10)));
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

  function fftMagnitudes(samples) {
    const size = samples.length;
    const real = new Float64Array(size);
    const imag = new Float64Array(size);
    for (let i = 0; i < size; i++) real[i] = samples[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / Math.max(1, size - 1)));
    for (let i = 1, j = 0; i < size; i++) {
      let bit = size >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        [real[i], real[j]] = [real[j], real[i]];
        [imag[i], imag[j]] = [imag[j], imag[i]];
      }
    }
    for (let length = 2; length <= size; length <<= 1) {
      const angle = -2 * Math.PI / length;
      const wLengthR = Math.cos(angle), wLengthI = Math.sin(angle);
      for (let start = 0; start < size; start += length) {
        let wr = 1, wi = 0;
        for (let offset = 0; offset < length / 2; offset++) {
          const even = start + offset, odd = even + length / 2;
          const tr = real[odd] * wr - imag[odd] * wi;
          const ti = real[odd] * wi + imag[odd] * wr;
          real[odd] = real[even] - tr;
          imag[odd] = imag[even] - ti;
          real[even] += tr;
          imag[even] += ti;
          const nextWr = wr * wLengthR - wi * wLengthI;
          wi = wr * wLengthI + wi * wLengthR;
          wr = nextWr;
        }
      }
    }
    return Array.from({ length: size / 2 }, (_, i) => real[i] * real[i] + imag[i] * imag[i]);
  }

  function normalizeMoodChannel(frames, channel) {
    const values = frames.map(frame => frame[channel]);
    let minimum = Math.min(...values), maximum = Math.max(...values);
    const inner = values.filter(value => value !== minimum && value !== maximum);
    if (!inner.length) {
      const delta = maximum - minimum || 1;
      for (const frame of frames) frame[channel] = Math.max(0, Math.min(1, (frame[channel] - minimum) / delta));
      return;
    }
    const average = inner.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
    const upper = inner.filter(value => value > average);
    const lower = inner.filter(value => value <= average);
    const upperAverage = upper.reduce((sum, value) => sum + value, 0) / Math.max(1, upper.length) || average;
    const lowerAverage = lower.reduce((sum, value) => sum + value, 0) / Math.max(1, lower.length) || average;
    const farUpper = inner.filter(value => value > upperAverage);
    const farLower = inner.filter(value => value < lowerAverage);
    const farUpperAverage = farUpper.reduce((sum, value) => sum + value, 0) / Math.max(1, farUpper.length) || average;
    const farLowerAverage = farLower.reduce((sum, value) => sum + value, 0) / Math.max(1, farLower.length) || average;
    minimum = Math.max(average + (lowerAverage - average) * 2, farLowerAverage);
    maximum = Math.min(average + (upperAverage - average) * 2, farUpperAverage);
    const delta = maximum - minimum || 1;
    for (const frame of frames) frame[channel] = Math.max(0, Math.min(1, (frame[channel] - minimum) / delta));
  }

  function estimateMoodBar(windows, sampleRate, windowSize = 256, outputWidth = 1000) {
    const size = Math.max(64, Math.trunc(windowSize));
    const count = Math.floor((windows?.length || 0) / size);
    if (!count || !sampleRate) return [];
    const frames = [];
    for (let segment = 0; segment < count; segment++) {
      const samples = windows.subarray(segment * size, (segment + 1) * size);
      const magnitudes = fftMagnitudes(samples);
      const bark = new Array(BARK_LIMITS.length).fill(0);
      let barkBand = 0;
      for (let band = 0; band < magnitudes.length; band++) {
        const frequency = sampleRate / 2 * band / magnitudes.length;
        while (barkBand < BARK_LIMITS.length - 1 && frequency >= BARK_LIMITS[barkBand]) barkBand++;
        bark[barkBand] += magnitudes[band];
      }
      const rgb = [0, 0, 0];
      for (let band = 0; band < bark.length; band++) rgb[Math.floor(band * 3 / bark.length)] += bark[band] * bark[band];
      frames.push(rgb.map(Math.sqrt));
    }
    for (let channel = 0; channel < 3; channel++) normalizeMoodChannel(frames, channel);
    const width = Math.max(1, Math.trunc(outputWidth));
    return Array.from({ length: width }, (_, index) => {
      const start = Math.floor(index * frames.length / width);
      const end = Math.max(start + 1, Math.floor((index + 1) * frames.length / width));
      const color = [0, 0, 0];
      for (let frame = start; frame < Math.min(end, frames.length); frame++) {
        for (let channel = 0; channel < 3; channel++) color[channel] += frames[frame][channel] * 255;
      }
      return color.map(value => Math.round(value / Math.max(1, Math.min(end, frames.length) - start)));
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
