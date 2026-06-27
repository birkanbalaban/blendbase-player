const test = require('node:test');
const assert = require('node:assert/strict');

test('ID3 writer produces a v2.3 tag with editable frames', async () => {
  const { ID3Writer } = await import('browser-id3-writer');
  const writer = new ID3Writer(new ArrayBuffer(256));
  writer.setFrame('TIT2', 'Edited Title').setFrame('TPE1', ['Edited Artist']).setFrame('TBPM', 128);
  writer.addTag();
  const bytes = new Uint8Array(writer.arrayBuffer);
  assert.equal(String.fromCharCode(...bytes.slice(0, 3)), 'ID3');
  assert.equal(bytes[3], 3);
  assert.ok(writer.arrayBuffer.byteLength > 256);
});
