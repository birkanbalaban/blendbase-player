(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassAnalysisQueue = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create(run, isComplete = () => false) {
    const pending = [];
    const queued = new Set();
    const promises = new Map();
    let active = false;

    async function drain() {
      if (active) return;
      active = true;
      while (pending.length) {
        const job = pending.shift();
        queued.delete(job.id);
        if (isComplete(job.id)) { job.resolve(true); promises.delete(job.id); continue; }
        try { job.resolve(await run(job.id)); }
        catch (error) { job.reject(error); }
        finally { promises.delete(job.id); }
      }
      active = false;
    }

    function enqueue(id, options = {}) {
      if (!id || isComplete(id)) return Promise.resolve(true);
      if (promises.has(id)) return promises.get(id);
      let resolve, reject;
      const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
      promises.set(id, promise);
      const job = { id, resolve, reject };
      if (options.priority === 'high') pending.unshift(job); else pending.push(job);
      queued.add(id);
      queueMicrotask(drain);
      return promise;
    }

    function enqueueMany(ids, options) {
      return [...new Set(ids || [])].map(id => enqueue(id, options));
    }

    return { enqueue, enqueueMany, isQueued: id => queued.has(id) || promises.has(id), size: () => pending.length + (active ? 1 : 0) };
  }

  return { create };
});
