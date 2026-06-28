importScripts('audio-analyzer.js');

self.onmessage = event => {
  const { jobId, samples, sampleRate, moodSamples, moodWindowSize } = event.data;
  try {
    const moodWindows = moodSamples ? new Float32Array(moodSamples) : null;
    const result = self.SonicGlassAudioAnalyzer.analyze(new Float32Array(samples), sampleRate, moodWindows, moodWindowSize);
    self.postMessage({ jobId, result });
  } catch (error) {
    self.postMessage({ jobId, error: error.message || String(error) });
  }
};
