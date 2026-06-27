(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassLocalLibrary = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DB_NAME = 'sonicglass-library';
  const STORE_NAME = 'handles';
  const DIRECTORY_KEY = 'music-directory';
  const AUDIO_PATTERN = /\.(mp3|flac|wav|ogg|aac|m4a|opus)$/i;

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

  return { DB_NAME, STORE_NAME, DIRECTORY_KEY, AUDIO_PATTERN, saveDirectoryHandle, getDirectoryHandle, clearDirectoryHandle, getPermission, collectAudioFiles };
});
