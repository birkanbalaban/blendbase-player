const CALLBACK_ORIGIN = 'http://127.0.0.1';

function isAuthCallbackRequest(request) {
  if (!request || (request.method !== 'GET' && request.method !== 'HEAD')) return false;
  try {
    return new URL(request.url || '/', CALLBACK_ORIGIN).pathname === '/callback';
  } catch (_) {
    return false;
  }
}

function createAuthCallbackHandler(callbackHtml) {
  return (request, response) => {
    if (!isAuthCallbackRequest(request)) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end('Not found');
      return;
    }

    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    });
    response.end(request.method === 'HEAD' ? undefined : callbackHtml);
  };
}

module.exports = { isAuthCallbackRequest, createAuthCallbackHandler };
