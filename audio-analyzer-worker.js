importScripts('audio-analyzer.js');

self.onmessage = event => {
  const { jobId, samples, sampleRate } = event.data;
  try {
    const result = self.SonicGlassAudioAnalyzer.analyze(new Float32Array(samples), sampleRate);
    self.postMessage({ jobId, result });
  } catch (error) {
    self.postMessage({ jobId, error: error.message || String(error) });
  }
};
