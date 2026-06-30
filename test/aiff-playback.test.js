const test = require('node:test');
const assert = require('node:assert/strict');
const Aiff = require('../aiff-playback');

test('recognizes AIFF extensions without changing other files', () => {
  assert.equal(Aiff.isAiff('track.aiff'), true);
  assert.equal(Aiff.isAiff('track.AIF'), true);
  assert.equal(Aiff.isAiff('track.flac'), false);
});

test('encodes decoded PCM channels as a playable 16-bit WAV', () => {
  const wav = Aiff.encodeWav([new Float32Array([-1, 0, 1]), new Float32Array([1, 0, -1])], 44100);
  const bytes = new Uint8Array(wav);
  assert.equal(Buffer.from(bytes.subarray(0, 4)).toString(), 'RIFF');
  assert.equal(Buffer.from(bytes.subarray(8, 12)).toString(), 'WAVE');
  assert.equal(new DataView(wav).getUint16(22, true), 2);
  assert.equal(new DataView(wav).getUint32(24, true), 44100);
  assert.equal(wav.byteLength, 44 + 3 * 2 * 2);
});

test('prepares AIFF through the decoder and leaves MP3 untouched', async () => {
  const aiff = { name:'test.aiff', arrayBuffer:async () => new ArrayBuffer(8) };
  const prepared = await Aiff.prepare(aiff, async () => ({ channelData:[new Float32Array(48000)], sampleRate:48000 }));
  assert.equal(prepared.converted, true);
  assert.equal(prepared.duration, 1);
  assert.equal(prepared.blob.type, 'audio/wav');
  const mp3 = { name:'test.mp3' };
  assert.deepEqual(await Aiff.prepare(mp3), { blob:mp3, duration:0, converted:false });
});
