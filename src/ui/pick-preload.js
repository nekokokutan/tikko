const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pick', {
  on: (fn) => ipcRenderer.on('pick', (_e, s) => fn(s)),
  move: (p) => ipcRenderer.send('pick-move', p),
  click: (p) => ipcRenderer.send('pick-click', p),
  cancel: () => ipcRenderer.send('pick-cancel'),
});
