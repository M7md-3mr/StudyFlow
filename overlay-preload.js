const { contextBridge, ipcRenderer } = require('electron');

function safeOn(channel, cb) {
  if (typeof cb !== 'function') return () => {};
  const listener = (_e, data) => cb(data);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('overlayAPI', {
  onInit: (cb) => safeOn('overlay-init', cb),
  onPrefs: (cb) => safeOn('overlay-prefs', cb),
  close: () => ipcRenderer.send('overlay-close'),
  setPrefs: (prefs) => ipcRenderer.send('overlay-set-prefs', prefs),
  setInteractMode: (enabled) => ipcRenderer.send('overlay-set-interact', Boolean(enabled)),
  setInteractiveRects: (rects) => ipcRenderer.send('overlay-set-rects', rects),
  saveAnnotation: (payload) => ipcRenderer.invoke('overlay-save-annotation', payload),
  // Image-only Region Snip (NO OCR)
  captureActiveDisplay: () => ipcRenderer.invoke('overlay-capture-display'),
  copySnipPng: (dataUrl) => ipcRenderer.invoke('overlay-copy-snip', { dataUrl }),
  saveSnipToShelf: (dataUrl, name) => ipcRenderer.invoke('overlay-snip-to-shelf', { dataUrl, name }),
  saveSnipAs: (dataUrl) => ipcRenderer.invoke('overlay-save-snip-as', { dataUrl }),
});
