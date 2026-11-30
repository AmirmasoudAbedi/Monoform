const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  jellyfin: {
    request: (opts) => ipcRenderer.invoke('jellyfin:request', opts),
    download: (opts) => ipcRenderer.invoke('jellyfin:download', opts),
  },
  window: {
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close'),
    setMinimizeToTray: (enabled) =>
      ipcRenderer.send('window:set-minimize-to-tray', Boolean(enabled)),
  },
  cache: {
    wrapUrl: (kind, source, key = '') =>
      `monoform-cache://${encodeURIComponent(kind)}/?source=${encodeURIComponent(source)}&key=${encodeURIComponent(key)}`,
    getInfo: () => ipcRenderer.invoke('cache:get-info'),
    clear: () => ipcRenderer.invoke('cache:clear'),
  },
});
