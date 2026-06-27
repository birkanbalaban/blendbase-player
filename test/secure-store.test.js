const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSecureStore, isAllowedKey } = require('../secure-store');

function withTempStore(run) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sonicglass-secure-store-'));
  const file = path.join(directory, 'secure-store.json');
  try { return run(file, directory); }
  finally { fs.rmSync(directory, { recursive: true, force: true }); }
}

test('accepts only known credential keys', () => {
  assert.equal(isAllowedKey('spotify_tokens'), true);
  assert.equal(isAllowedKey('soundcloud_tokens'), true);
  assert.equal(isAllowedKey('soundcloud_client_secret'), true);
  assert.equal(isAllowedKey('__proto__'), false);
  assert.equal(isAllowedKey('arbitrary'), false);
});

test('writes atomically with owner-only permissions and filters unknown data', () => withTempStore((file, directory) => {
  const store = createSecureStore(file);
  assert.equal(store.set('spotify_tokens', 'encrypted-spotify'), true);
  assert.equal(store.set('arbitrary', 'encrypted-unknown'), false);
  assert.equal(store.get('spotify_tokens'), 'encrypted-spotify');
  assert.equal(store.get('arbitrary'), null);
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.deepEqual(fs.readdirSync(directory), ['secure-store.json']);
}));

test('recovers from malformed files on the next successful write', () => withTempStore(file => {
  fs.writeFileSync(file, '{broken', { mode: 0o644 });
  const store = createSecureStore(file);
  assert.deepEqual({ ...store.read() }, {});
  assert.equal(store.set('soundcloud_client_secret', 'encrypted-secret'), true);
  assert.equal(store.get('soundcloud_client_secret'), 'encrypted-secret');
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
}));

test('keeps the previous file when the atomic rename fails', () => withTempStore((file, directory) => {
  fs.writeFileSync(file, JSON.stringify({ spotify_tokens: 'old-value' }), { mode: 0o600 });
  const failingFs = Object.create(fs);
  failingFs.renameSync = () => { throw new Error('rename failed'); };
  const store = createSecureStore(file, failingFs);

  assert.throws(() => store.set('spotify_tokens', 'new-value'), /rename failed/);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).spotify_tokens, 'old-value');
  assert.deepEqual(fs.readdirSync(directory), ['secure-store.json']);
}));
