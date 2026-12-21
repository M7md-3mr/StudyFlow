const { contextBridge, ipcRenderer, webUtils } = require('electron');

function safeOn(channel, cb) {
  if (typeof cb !== 'function') return () => {};
  const listener = (_e, data) => cb(data);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('studyAPI', {
  // Persistence, Atomic Backups & App Info
  loadState: () => ipcRenderer.invoke('load-state'),
  saveState: (data) => ipcRenderer.invoke('save-state', data),
  saveStateSync: (data) => ipcRenderer.invoke('save-state-sync', data),
  exportFullBackup: () => ipcRenderer.invoke('export-full-backup'),
  importFullBackup: () => ipcRenderer.invoke('import-full-backup'),
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),
  setOpenAtLogin: (enabled) => ipcRenderer.invoke('set-open-at-login', enabled),
  setCustomHotkeys: (hotkeys) => ipcRenderer.invoke('set-custom-hotkeys', hotkeys),
  getHotkeyStatus: () => ipcRenderer.invoke('get-hotkey-status'),
  setPerfMode: (enabled) => ipcRenderer.invoke('set-perf-mode', Boolean(enabled)),
  setTheme: (theme) => ipcRenderer.send('set-theme', theme),
  openDataFolder: () => ipcRenderer.send('open-data-folder'),
  openCapturesFolder: () => ipcRenderer.send('open-captures-folder'),

  // Window Lifecycle & 3 View Modes (expanded / compact / clock)
  setAlwaysOnTop: (flag) => ipcRenderer.send('set-always-on-top', flag),
  setOpacity: (value) => ipcRenderer.send('set-opacity', value),
  setClockOpacity: (value) => ipcRenderer.send('set-clock-opacity', value),
  setViewMode: (mode) => ipcRenderer.send('set-view-mode', mode),
  setViewScale: (mode, scale) => ipcRenderer.send('set-view-scale', { mode, scale }),
  snapWindowCorner: (corner) => ipcRenderer.send('snap-window-corner', corner),
  resetAllWindowPositions: () => ipcRenderer.send('reset-all-window-positions'),
  hideWindow: () => ipcRenderer.send('hide-window'),
  quitApp: () => ipcRenderer.send('quit-app'),
  notify: (title, body) => ipcRenderer.send('show-notification', { title, body }),

  // Main -> Renderer Events (dedup-safe unsubscribe returned)
  onSwitchView: (cb) => safeOn('switch-view-from-main', cb),
  onSwitchHubTab: (cb) => safeOn('switch-hub-tab', cb),
  onAlwaysOnTopChanged: (cb) => safeOn('always-on-top-changed', cb),
  onStartupChanged: (cb) => safeOn('startup-changed', cb),
  onWindowVisibility: (cb) => safeOn('window-visibility', cb),
  onRequestCloseFromOS: (cb) => safeOn('request-close-from-os', () => cb()),
  onWhiteboardSaved: (cb) => safeOn('whiteboard-saved', cb),
  onShelvesSynced: (cb) => safeOn('shelves-synced', cb),
  onTrayTimerAction: (cb) => safeOn('tray-timer-action', cb),
  onPerfModeChanged: (cb) => safeOn('perf-mode-changed', cb),
  onBridgeStatus: (cb) => safeOn('bridge-status-changed', cb),
  onStudySessionsUpdated: (cb) => safeOn('study-sessions-updated', cb),
  onTasksNotesSynced: (cb) => safeOn('tasks-notes-synced', cb),
  reportTimerState: (info) => ipcRenderer.send('timer-state-changed', info),

  // Clipboard (Multi-Slot Study Clipboard)
  readClipboardText: () => ipcRenderer.invoke('read-clipboard-text'),
  writeClipboardText: (text) => ipcRenderer.invoke('write-clipboard-text', text),

  // Hold & Drop Study Shelves (Multi-Select, Batch Drag IN/OUT, NO Launch All)
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return file?.path || '';
    }
  },
  inspectDroppedPaths: (paths) => ipcRenderer.invoke('inspect-dropped-paths', paths),
  checkShelfPaths: (paths) => ipcRenderer.invoke('shelf-check-paths', paths),
  relocateShelfPath: (itemId) => ipcRenderer.invoke('shelf-relocate-path', itemId),
  pickShelfFiles: () => ipcRenderer.invoke('pick-shelf-files'),
  pickShelfFolder: () => ipcRenderer.invoke('pick-shelf-folder'),
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  showInFolder: (p) => ipcRenderer.send('show-in-folder', p),
  openExternalUrl: (url) => ipcRenderer.invoke('open-external-url', url),
  exportShelfMarkdown: (shelf) => ipcRenderer.invoke('export-shelf-markdown', shelf),
  saveImageToShelf: (payload) => ipcRenderer.invoke('save-image-to-shelf', payload),
  startFileDrag: (filePaths) => ipcRenderer.send('start-file-drag', filePaths),

  // Study Analytics Sessions
  loadStudySessions: () => ipcRenderer.invoke('study-sessions-load'),
  saveStudySession: (session) => ipcRenderer.invoke('study-sessions-append', session),
  exportAnalyticsReport: (format, payload) => ipcRenderer.invoke('study-sessions-export', { format, payload }),

  // Screen Whiteboard & Floating Pop-Out Windows
  openScreenOverlay: () => ipcRenderer.invoke('open-screen-overlay'),
  openShelfWindow: () => ipcRenderer.invoke('open-shelf-window'),
  openCalcWindow: (opts) => ipcRenderer.invoke('open-calc-window', opts),
  openCalcGuide: () => ipcRenderer.invoke('open-calc-guide'),
  openPeriodicWindow: (symbolOrZ) => ipcRenderer.invoke('open-periodic-window', symbolOrZ),
  openSpotlightWindow: () => ipcRenderer.invoke('open-spotlight-window'),
  openNotesWindow: (tab) => ipcRenderer.invoke('open-notes-window', tab),

  // External Windows Media & Per-App Audio Mixer
  mediaCommand: (payload) => ipcRenderer.send('media-command', payload),
  mediaSelectSession: (sessionId) => ipcRenderer.send('media-select-session', sessionId),
  onMediaUpdate: (cb) => safeOn('media-update', cb),
  setPcBridgeEnabled: (enabled) => ipcRenderer.invoke('set-pc-bridge-enabled', enabled),
  getBridgeStatus: () => ipcRenderer.invoke('get-bridge-status'),
  onPcBridgeChanged: (cb) => safeOn('pc-bridge-changed', cb),
  refreshAudio: () => ipcRenderer.send('audio-refresh'),
  setMasterVolume: (volume) => ipcRenderer.send('audio-set-master-volume', volume),
  setMasterMute: (muted) => ipcRenderer.send('audio-set-master-mute', muted),
  setAppVolume: (payload) => ipcRenderer.send('audio-set-app-volume', payload),
  setAppMute: (payload) => ipcRenderer.send('audio-set-app-mute', payload),
  onAudioMixerUpdate: (cb) => safeOn('audio-mixer-update', cb),

  // Local Audio Files & Linked Audio Folders
  selectAudioFiles: () => ipcRenderer.invoke('select-audio-files'),
  pickAudioFolder: () => ipcRenderer.invoke('pick-audio-folder'),
  scanAudioFolder: (folderPath) => ipcRenderer.invoke('scan-audio-folder', folderPath),
  validateAudioFiles: (tracks) => ipcRenderer.invoke('validate-audio-files', tracks),
});
