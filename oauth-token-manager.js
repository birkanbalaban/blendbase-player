(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassTokens = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function fromResponse(response, previous = {}, now = Date.now()) {
    if (!response?.access_token) throw new Error('Token response is missing access_token');
    const expiresIn = Math.max(1, Number(response.expires_in) || 3600);
    return {
      accessToken: response.access_token,
      refreshToken: response.refresh_token || previous.refreshToken || '',
      expiresAt: now + expiresIn * 1000,
      scope: response.scope || previous.scope || '',
      tokenType: response.token_type || previous.tokenType || 'Bearer'
    };
  }

  function isUsable(record) {
    return Boolean(record?.accessToken && Number.isFinite(record.expiresAt));
  }

  function needsRefresh(record, now = Date.now(), skewMs = 60000) {
    return !isUsable(record) || record.expiresAt <= now + skewMs;
  }

  function classifyStatus(status) {
    if (status === 401) return 'unauthorized';
    if (status === 403) return 'forbidden';
    if (status === 429) return 'rate_limited';
    if (status >= 500) return 'server_error';
    if (status >= 400) return 'request_error';
    return 'ok';
  }

  return { fromResponse, isUsable, needsRefresh, classifyStatus };
});
