(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassQueue = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create(trackIds = [], currentId = null) {
    const ids = [...new Set(trackIds.filter(Boolean))];
    const position = currentId ? ids.indexOf(currentId) : (ids.length ? 0 : -1);
    return { trackIds: ids, position: position >= 0 ? position : (ids.length ? 0 : -1) };
  }

  function current(queue) {
    return queue.trackIds[queue.position] || null;
  }

  function playNext(queue, trackId) {
    const ids = queue.trackIds.filter((id, index) => id !== trackId || index <= queue.position);
    ids.splice(Math.max(0, queue.position + 1), 0, trackId);
    return { ...queue, trackIds: ids };
  }

  function remove(queue, index) {
    if (index < 0 || index >= queue.trackIds.length || index === queue.position) return queue;
    const ids = queue.trackIds.filter((_, i) => i !== index);
    const position = index < queue.position ? queue.position - 1 : queue.position;
    return { trackIds: ids, position };
  }

  function move(queue, from, to) {
    if (from < 0 || to < 0 || from >= queue.trackIds.length || to >= queue.trackIds.length || from === to) return queue;
    const ids = [...queue.trackIds];
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    return { trackIds: ids, position: ids.indexOf(current(queue)) };
  }

  function next(queue, options = {}) {
    if (!queue.trackIds.length) return queue;
    if (options.repeat === 'one') return queue;
    if (options.shuffle && queue.trackIds.length > 1) {
      const random = Math.max(0, Math.min(0.999999, options.random?.() ?? Math.random()));
      const offset = Math.floor(random * (queue.trackIds.length - 1)) + 1;
      const position = (queue.position + offset) % queue.trackIds.length;
      return { ...queue, position };
    }
    if (queue.position < queue.trackIds.length - 1) return { ...queue, position: queue.position + 1 };
    return options.repeat === 'all' ? { ...queue, position: 0 } : { ...queue, position: -1 };
  }

  function previous(queue) {
    if (!queue.trackIds.length) return queue;
    return { ...queue, position: queue.position > 0 ? queue.position - 1 : queue.trackIds.length - 1 };
  }

  return { create, current, playNext, remove, move, next, previous };
});
