const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('popoutAPI', {
  closeSelf: () => ipcRenderer.send('popout-close-self'),
  resizeSelf: (width, height) => ipcRenderer.send('popout-resize-self', { width, height }),
  copyText: (text) => ipcRenderer.invoke('write-clipboard-text', text),
  readClipboardText: () => ipcRenderer.invoke('read-clipboard-text'),
  onThemeSync: (cb) => ipcRenderer.on('popout-theme', (_e, theme) => cb(theme)),
  onInitData: (cb) => ipcRenderer.on('popout-init', (_e, data) => cb(data)),
  focusInput: (cb) => ipcRenderer.on('popout-focus', () => cb()),

  // Quick Calculator Guide & Live Try-Example Bridge
  openCalcGuide: () => ipcRenderer.invoke('open-calc-guide'),
  sendCalcExample: (expr) => ipcRenderer.send('calc-try-example', expr),
  onCalcTryExample: (cb) => ipcRenderer.on('calc-try-example', (_e, expr) => cb(expr)),

  // Quick Study Shelf Pop-Out APIs (Full Drag IN & Drag OUT + Live Sync)
  getPathForFile: (file) => {
    try { return webUtils.getPathForFile(file); } catch { return file?.path || ''; }
  },
  loadShelves: () => ipcRenderer.invoke('shelf-get-state'),
  saveShelves: (payload) => ipcRenderer.invoke('shelf-save-state', payload),
  onShelvesSynced: (cb) => ipcRenderer.on('shelves-synced', (_e, payload) => cb(payload)),
  inspectDroppedPaths: (paths) => ipcRenderer.invoke('inspect-dropped-paths', paths),
  pickShelfFiles: () => ipcRenderer.invoke('pick-shelf-files'),
  pickShelfFolder: () => ipcRenderer.invoke('pick-shelf-folder'),
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  showInFolder: (p) => ipcRenderer.send('show-in-folder', p),
  openExternalUrl: (url) => ipcRenderer.invoke('open-external-url', url),
  launchShelfWorkspace: (items) => ipcRenderer.invoke('launch-shelf-workspace', items),
  startFileDrag: (filePath) => ipcRenderer.send('start-file-drag', filePath),
});
