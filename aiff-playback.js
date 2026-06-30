(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassAiffPlayback = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function isAiff(name) {
    return /\.(aiff|aif)$/i.test(String(name || ''));
  }

  function encodeWav(channelData, sampleRate) {
    const channels = Math.max(1, Math.min(2, channelData?.length || 0));
    const frames = channelData?.[0]?.length || 0;
    if (!channels || !frames || !Number.isFinite(sampleRate) || sampleRate <= 0) throw new Error('AIFF decoder returned no audio');
    const bytesPerSample = 2;
    const dataSize = frames * channels * bytesPerSample;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    const text = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
    text(0, 'RIFF'); view.setUint32(4, 36 + dataSize, true); text(8, 'WAVE');
    text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
    view.setUint16(22, channels, true); view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * channels * bytesPerSample, true);
    view.setUint16(32, channels * bytesPerSample, true); view.setUint16(34, 16, true);
    text(36, 'data'); view.setUint32(40, dataSize, true);
    let offset = 44;
    for (let frame = 0; frame < frames; frame++) {
      for (let channel = 0; channel < channels; channel++) {
        const value = Math.max(-1, Math.min(1, channelData[channel]?.[frame] || 0));
        view.setInt16(offset, value < 0 ? Math.round(value * 32768) : Math.round(value * 32767), true);
        offset += bytesPerSample;
      }
    }
    return buffer;
  }

  async function prepare(file, decode) {
    if (!isAiff(file?.name)) return { blob:file, duration:0, converted:false };
    if (typeof decode !== 'function') throw new Error('AIFF decoder is unavailable');
    const result = await decode(await file.arrayBuffer());
    const frames = result?.channelData?.[0]?.length || 0;
    const sampleRate = Number(result?.sampleRate) || 0;
    return {
      blob: new Blob([encodeWav(result.channelData, sampleRate)], { type:'audio/wav' }),
      duration: sampleRate ? frames / sampleRate : 0,
      converted: true
    };
  }

  return { isAiff, encodeWav, prepare };
});
