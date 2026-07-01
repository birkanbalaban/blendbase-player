(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassLocalLibrary = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DB_NAME = 'sonicglass-library';
  const STORE_NAME = 'handles';
  const DIRECTORY_KEY = 'music-directory';
  const FILES_KEY = 'music-files';
  const SNAPSHOT_KEY = 'library-snapshot-v1';
  const MISSING_KEY = 'library-missing-v1';
  const AUDIO_EXTENSIONS = Object.freeze(['mp3','flac','wav','aiff','aif','ogg','aac','m4a','opus']);
  const AUDIO_PATTERN = new RegExp(`\\.(${AUDIO_EXTENSIONS.join('|')})$`, 'i');

  function openDatabase(indexedDBRef) {
    return new Promise((resolve, reject) => {
      const request = indexedDBRef.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function withStore(indexedDBRef, mode, action) {
    const db = await openDatabase(indexedDBRef);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const request = action(tx.objectStore(STORE_NAME));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => db.close();
    });
  }

  function saveDirectoryHandle(indexedDBRef, handle) {
    return withStore(indexedDBRef, 'readwrite', store => store.put(handle, DIRECTORY_KEY));
  }

  function getDirectoryHandle(indexedDBRef) {
    return withStore(indexedDBRef, 'readonly', store => store.get(DIRECTORY_KEY));
  }

  function clearDirectoryHandle(indexedDBRef) {
    return withStore(indexedDBRef, 'readwrite', store => store.delete(DIRECTORY_KEY));
  }

  function saveFileHandles(indexedDBRef, handles) {
    return withStore(indexedDBRef, 'readwrite', store => store.put(Array.isArray(handles) ? handles : [], FILES_KEY));
  }

  async function getFileHandles(indexedDBRef) {
    const handles = await withStore(indexedDBRef, 'readonly', store => store.get(FILES_KEY));
    return Array.isArray(handles) ? handles : [];
  }

  function clearFileHandles(indexedDBRef) {
    return withStore(indexedDBRef, 'readwrite', store => store.delete(FILES_KEY));
  }

  function saveSnapshot(indexedDBRef, snapshot) {
    return withStore(indexedDBRef, 'readwrite', store => store.put(normalizeSnapshot(snapshot), SNAPSHOT_KEY));
  }

  async function getSnapshot(indexedDBRef) {
    return normalizeSnapshot(await withStore(indexedDBRef, 'readonly', store => store.get(SNAPSHOT_KEY)));
  }

  function normalizeMissingPaths(paths) {
    return [...new Set((Array.isArray(paths) ? paths : []).filter(path => typeof path === 'string' && path))].sort();
  }

  function updateMissingPaths(previous, changes) {
    const missing = new Set(normalizeMissingPaths(previous));
    for (const path of changes?.removed || []) missing.add(path);
    for (const kind of ['added','updated','unchanged']) for (const path of changes?.[kind] || []) missing.delete(path);
    return [...missing].sort();
  }

  function saveMissingPaths(indexedDBRef, paths) {
    return withStore(indexedDBRef, 'readwrite', store => store.put(normalizeMissingPaths(paths), MISSING_KEY));
  }

  async function getMissingPaths(indexedDBRef) {
    return normalizeMissingPaths(await withStore(indexedDBRef, 'readonly', store => store.get(MISSING_KEY)));
  }

  function normalizeSnapshot(snapshot) {
    if (!Array.isArray(snapshot)) return [];
    return snapshot
      .filter(item => item && typeof item.path === 'string' && item.path)
      .map(item => ({
        path: item.path,
        size: Number.isFinite(item.size) ? item.size : 0,
        lastModified: Number.isFinite(item.lastModified) ? item.lastModified : 0
      }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  function snapshotEntries(entries) {
    return normalizeSnapshot((entries || []).map(entry => ({
      path: entry.groupName ? `${entry.groupName}/${entry.path}` : entry.path,
      size: entry.file?.size,
      lastModified: entry.file?.lastModified
    })));
  }

  function diffSnapshots(previous, current) {
    const before = new Map(normalizeSnapshot(previous).map(item => [item.path, item]));
    const after = new Map(normalizeSnapshot(current).map(item => [item.path, item]));
    const result = { added: [], updated: [], removed: [], unchanged: [] };
    for (const [path, item] of after) {
      const old = before.get(path);
      if (!old) result.added.push(path);
      else if (old.size !== item.size || old.lastModified !== item.lastModified) result.updated.push(path);
      else result.unchanged.push(path);
    }
    for (const path of before.keys()) if (!after.has(path)) result.removed.push(path);
    return result;
  }

  async function mergeFileHandles(existing, additions) {
    const result = [...(existing || [])];
    for (const handle of additions || []) {
      if (!handle || handle.kind !== 'file') continue;
      let duplicate = false;
      for (const current of result) {
        try {
          if (current === handle || await current.isSameEntry?.(handle)) { duplicate = true; break; }
        } catch (_) {}
      }
      if (!duplicate) result.push(handle);
    }
    return result;
  }

  async function getPermission(handle, request = false) {
    if (!handle) return 'missing';
    const options = { mode: 'read' };
    let state = await handle.queryPermission(options);
    if (state !== 'granted' && request) state = await handle.requestPermission(options);
    return state;
  }

  async function collectAudioFiles(directoryHandle, prefix = '') {
    const entries = [];
    for await (const [name, handle] of directoryHandle.entries()) {
      const path = prefix ? `${prefix}/${name}` : name;
      try {
        if (handle.kind === 'directory') entries.push(...await collectAudioFiles(handle, path));
        else if (handle.kind === 'file' && AUDIO_PATTERN.test(name)) entries.push({ file: await handle.getFile(), handle, path });
      } catch (_) {
        // A single unreadable entry must not abort the rest of the library scan.
      }
    }
    return entries.sort((a, b) => a.path.localeCompare(b.path));
  }

  function isAudioFileName(name) {
    return AUDIO_PATTERN.test(String(name || ''));
  }

  return { DB_NAME, STORE_NAME, DIRECTORY_KEY, FILES_KEY, SNAPSHOT_KEY, MISSING_KEY, AUDIO_EXTENSIONS, AUDIO_PATTERN, isAudioFileName, saveDirectoryHandle, getDirectoryHandle, clearDirectoryHandle, saveFileHandles, getFileHandles, clearFileHandles, saveSnapshot, getSnapshot, normalizeSnapshot, snapshotEntries, diffSnapshots, normalizeMissingPaths, updateMissingPaths, saveMissingPaths, getMissingPaths, mergeFileHandles, getPermission, collectAudioFiles };
});
