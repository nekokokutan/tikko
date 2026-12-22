const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bar', {
  on: (fn) => ipcRenderer.on('bar', (_e, s) => fn(s)),
  pause: () => ipcRenderer.send('bar-pause'),
  open: () => ipcRenderer.send('bar-open'),
  list: () => ipcRenderer.send('bar-list'),
});
