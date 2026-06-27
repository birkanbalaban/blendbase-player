const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { isAuthCallbackRequest, createAuthCallbackHandler } = require('../auth-callback-server');

test('accepts only GET or HEAD requests for the exact callback path', () => {
  assert.equal(isAuthCallbackRequest({ method: 'GET', url: '/callback?code=abc&state=123' }), true);
  assert.equal(isAuthCallbackRequest({ method: 'HEAD', url: '/callback' }), true);
  assert.equal(isAuthCallbackRequest({ method: 'GET', url: '/callback-extra' }), false);
  assert.equal(isAuthCallbackRequest({ method: 'POST', url: '/callback' }), false);
  assert.equal(isAuthCallbackRequest({ method: 'GET', url: 'http://[' }), false);
});

test('serves callback HTML with no-store headers and rejects other paths', async () => {
  const server = http.createServer(createAuthCallbackHandler(Buffer.from('<h1>Connected</h1>')));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();

  try {
    const success = await fetch(`http://127.0.0.1:${port}/callback?code=abc`);
    assert.equal(success.status, 200);
    assert.equal(success.headers.get('cache-control'), 'no-store');
    assert.equal(success.headers.get('x-content-type-options'), 'nosniff');
    assert.match(success.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal(await success.text(), '<h1>Connected</h1>');

    const missing = await fetch(`http://127.0.0.1:${port}/callback-extra`);
    assert.equal(missing.status, 404);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
