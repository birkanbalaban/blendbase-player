(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassRequestGate = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create() {
    let current = 0;
    return {
      begin() { current += 1; return current; },
      isCurrent(token) { return token === current; },
      invalidate() { current += 1; }
    };
  }
  return { create };
});
