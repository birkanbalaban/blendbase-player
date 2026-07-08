const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('secureStore', {
  get: key => ipcRenderer.invoke('secure-store:get', key),
  set: (key, value) => ipcRenderer.invoke('secure-store:set', key, value),
  remove: key => ipcRenderer.invoke('secure-store:remove', key)
});

contextBridge.exposeInMainWorld('windowControls', {
  setMiniMode: enabled => ipcRenderer.invoke('window:set-mini', Boolean(enabled)),
  setOpacity: opacity => ipcRenderer.send('window:set-opacity', Number(opacity))
});

contextBridge.exposeInMainWorld('fileSystem', {
  getPathForFile: file => {
    try { return webUtils.getPathForFile(file); }
    catch (_) { return ''; }
  },
  showInFolder: filePath => ipcRenderer.invoke('file:show-in-folder', filePath)
});
