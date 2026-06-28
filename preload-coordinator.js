(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassPreload = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create() {
    return { generation: 0, status: 'idle', trackId: '', src: '' };
  }

  function isEligible(options = {}) {
    return !options.autoCrossfade && options.repeat !== 'one' && !options.shuffle && ['local','demo'].includes(options.nextTrack?.src) && Boolean(options.src);
  }

  function begin(state, trackId, src) {
    return { generation: (state?.generation || 0) + 1, status: 'loading', trackId: String(trackId || ''), src: String(src || '') };
  }

  function ready(state, generation) {
    if (!state || state.generation !== generation || state.status !== 'loading') return state;
    return { ...state, status: 'ready' };
  }

  function cancel(state) {
    return { generation: (state?.generation || 0) + 1, status: 'idle', trackId: '', src: '' };
  }

  function canUse(state, trackId, src, options = {}) {
    return options.transitionMode === 'auto' && !options.autoCrossfade && state?.status === 'ready' && state.trackId === trackId && state.src === src;
  }

  return { create, isEligible, begin, ready, cancel, canUse };
});
