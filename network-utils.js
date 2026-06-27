(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassNetwork = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  async function fetchWithTimeout(fetchImpl, input, init = {}, timeoutMs = 15000) {
    if (typeof fetchImpl !== 'function') throw new TypeError('fetch implementation is required');
    const controller = new AbortController();
    const externalSignal = init.signal;
    const abortFromExternal = () => controller.abort(externalSignal.reason);
    if (externalSignal) {
      if (externalSignal.aborted) abortFromExternal();
      else externalSignal.addEventListener('abort', abortFromExternal, { once: true });
    }
    const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs);
    try {
      return await fetchImpl(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener?.('abort', abortFromExternal);
    }
  }

  function friendlyError(error) {
    if (error?.name === 'TimeoutError' || (error?.name === 'AbortError' && /timed out/i.test(error.message || ''))) return 'Request timed out';
    if (error?.name === 'AbortError') return 'Request cancelled';
    return error?.message || 'Network request failed';
  }

  return { fetchWithTimeout, friendlyError };
});
