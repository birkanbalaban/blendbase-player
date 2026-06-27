const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('secureStore', {
  get: key => ipcRenderer.invoke('secure-store:get', key),
  set: (key, value) => ipcRenderer.invoke('secure-store:set', key, value),
  remove: key => ipcRenderer.invoke('secure-store:remove', key)
});

contextBridge.exposeInMainWorld('windowControls', {
  setMiniMode: enabled => ipcRenderer.invoke('window:set-mini', Boolean(enabled))
});
