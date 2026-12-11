const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlayAPI', {
  onInit: (cb) => ipcRenderer.on('overlay-init', (_e, data) => cb(data)),
  close: () => ipcRenderer.send('overlay-close'),
  setPrefs: (prefs) => ipcRenderer.send('overlay-set-prefs', prefs),
  setInteractMode: (enabled) => ipcRenderer.send('overlay-set-interact', Boolean(enabled)),
  setInteractiveRects: (rects) => ipcRenderer.send('overlay-set-rects', rects),
  saveAnnotation: (payload) => ipcRenderer.invoke('overlay-save-annotation', payload),
});
