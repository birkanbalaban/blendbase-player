(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassCrossfade = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function isEnabled(transitionMode, settings) {
    if (transitionMode === 'auto') return Boolean(settings?.crossfade);
    if (transitionMode === 'manual') return Boolean(settings?.manual_crossfade);
    return false;
  }

  return { isEnabled };
});
