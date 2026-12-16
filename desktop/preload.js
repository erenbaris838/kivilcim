const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('kvDesktop', {
  toggleFullscreen: () => ipcRenderer.send('fullscreen'),
  isFullscreen: () => ipcRenderer.sendSync('is-fullscreen'),
  quit: () => ipcRenderer.send('quit')
});
