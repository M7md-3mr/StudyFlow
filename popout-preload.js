const { contextBridge, ipcRenderer, webUtils } = require('electron');

function safeOn(channel, cb) {
  if (typeof cb !== 'function') return () => {};
  const listener = (_e, data) => cb(data);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('popoutAPI', {
  closeSelf: () => ipcRenderer.send('popout-close-self'),
  resizeSelf: (width, height) => ipcRenderer.send('popout-resize-self', { width, height }),
  copyText: (text) => ipcRenderer.invoke('write-clipboard-text', text),
  copyPngDataUrl: (dataUrl) => ipcRenderer.invoke('copy-png-dataurl', dataUrl),
  readClipboardText: () => ipcRenderer.invoke('read-clipboard-text'),
  onThemeSync: (cb) => safeOn('popout-theme', cb),
  onPrefsSync: (cb) => safeOn('popout-prefs', cb),
  onVisibilityChange: (cb) => safeOn('popout-visibility', cb),
  onInitData: (cb) => safeOn('popout-init', cb),
  focusInput: (cb) => safeOn('popout-focus', () => cb()),
  getPopoutState: () => ipcRenderer.invoke('popout-get-prefs'),

  // Quick Calculator Guide & Live Try-Example / Graph Bridge
  openCalcGuide: () => ipcRenderer.invoke('open-calc-guide'),
  sendCalcExample: (expr, opts) => ipcRenderer.send('calc-try-example', { expr, ...(opts || {}) }),
  onCalcTryExample: (cb) => safeOn('calc-try-example', cb),
  saveImageToShelf: (payload) => ipcRenderer.invoke('save-image-to-shelf', payload),
  calcLoadPersist: () => ipcRenderer.invoke('calc-load-persist'),
  calcSavePersist: (payload) => ipcRenderer.invoke('calc-save-persist', payload),

  // Periodic Table Pin Bridge
  openPeriodicElement: (symbolOrZ) => ipcRenderer.invoke('open-periodic-window', symbolOrZ),
  onPeriodicSelectElement: (cb) => safeOn('periodic-select-element', cb),

  // Quick Study Shelf Pop-Out APIs (Multi-Select, Batch Drag IN/OUT, NO Launch All)
  getPathForFile: (file) => {
    try { return webUtils.getPathForFile(file); } catch { return file?.path || ''; }
  },
  loadShelves: () => ipcRenderer.invoke('shelf-get-state'),
  saveShelves: (payload) => ipcRenderer.invoke('shelf-save-state', payload),
  onShelvesSynced: (cb) => safeOn('shelves-synced', cb),
  inspectDroppedPaths: (paths) => ipcRenderer.invoke('inspect-dropped-paths', paths),
  checkShelfPaths: (paths) => ipcRenderer.invoke('shelf-check-paths', paths),
  relocateShelfPath: (itemId) => ipcRenderer.invoke('shelf-relocate-path', itemId),
  pickShelfFiles: () => ipcRenderer.invoke('pick-shelf-files'),
  pickShelfFolder: () => ipcRenderer.invoke('pick-shelf-folder'),
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  showInFolder: (p) => ipcRenderer.send('show-in-folder', p),
  openExternalUrl: (url) => ipcRenderer.invoke('open-external-url', url),
  startFileDrag: (filePaths) => ipcRenderer.send('start-file-drag', filePaths),

  // Spotlight Index & Quick Launch
  spotlightGetIndex: () => ipcRenderer.invoke('spotlight-get-index'),
  openCalcWithExpr: (expr) => ipcRenderer.send('calc-try-example', { expr }),
  openHubTab: (tab) => ipcRenderer.send('open-hub-tab', tab),

  // Floating Quick Tasks & Notes Pop-Out (Bidirectional Live Sync)
  openNotesWindow: (tab) => ipcRenderer.invoke('open-notes-window', tab),
  loadTasksNotes: () => ipcRenderer.invoke('notes-get-state'),
  saveTasksNotes: (payload) => ipcRenderer.invoke('notes-save-state', payload),
  onTasksNotesSynced: (cb) => safeOn('tasks-notes-synced', cb),
  onNotesSwitchSubtab: (cb) => safeOn('notes-switch-subtab', cb),
});
