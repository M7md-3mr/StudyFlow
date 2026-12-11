const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('studyAPI', {
  // Persistence & Portable / Installed App Info
  loadState: () => ipcRenderer.invoke('load-state'),
  saveState: (data) => ipcRenderer.invoke('save-state', data),
  saveStateSync: (data) => ipcRenderer.invoke('save-state-sync', data),
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),
  setOpenAtLogin: (enabled) => ipcRenderer.invoke('set-open-at-login', enabled),
  setCustomHotkeys: (hotkeys) => ipcRenderer.invoke('set-custom-hotkeys', hotkeys),
  openDataFolder: () => ipcRenderer.send('open-data-folder'),
  openCapturesFolder: () => ipcRenderer.send('open-captures-folder'),

  // Window Lifecycle & 3 View Modes (expanded / compact / clock)
  setAlwaysOnTop: (flag) => ipcRenderer.send('set-always-on-top', flag),
  setOpacity: (value) => ipcRenderer.send('set-opacity', value),
  setClockOpacity: (value) => ipcRenderer.send('set-clock-opacity', value),
  setViewMode: (mode) => ipcRenderer.send('set-view-mode', mode),
  setViewScale: (mode, scale) => ipcRenderer.send('set-view-scale', { mode, scale }),
  snapWindowCorner: (corner) => ipcRenderer.send('snap-window-corner', corner),
  hideWindow: () => ipcRenderer.send('hide-window'),
  quitApp: () => ipcRenderer.send('quit-app'),
  notify: (title, body) => ipcRenderer.send('show-notification', { title, body }),

  // Main -> Renderer Events
  onSwitchView: (cb) => ipcRenderer.on('switch-view-from-main', (_e, mode) => cb(mode)),
  onAlwaysOnTopChanged: (cb) => ipcRenderer.on('always-on-top-changed', (_e, flag) => cb(flag)),
  onStartupChanged: (cb) => ipcRenderer.on('startup-changed', (_e, enabled) => cb(enabled)),
  onWindowVisibility: (cb) => ipcRenderer.on('window-visibility', (_e, data) => cb(data)),
  onRequestCloseFromOS: (cb) => ipcRenderer.on('request-close-from-os', () => cb()),
  onWhiteboardSaved: (cb) => ipcRenderer.on('whiteboard-saved', (_e, info) => cb(info)),
  onShelvesSynced: (cb) => ipcRenderer.on('shelves-synced', (_e, payload) => cb(payload)),
  onTrayTimerAction: (cb) => ipcRenderer.on('tray-timer-action', (_e, action) => cb(action)),
  reportTimerState: (info) => ipcRenderer.send('timer-state-changed', info),

  // Clipboard (Multi-Slot Study Clipboard)
  readClipboardText: () => ipcRenderer.invoke('read-clipboard-text'),
  writeClipboardText: (text) => ipcRenderer.invoke('write-clipboard-text', text),

  // Hold & Drop Study Shelves
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return file?.path || '';
    }
  },
  inspectDroppedPaths: (paths) => ipcRenderer.invoke('inspect-dropped-paths', paths),
  pickShelfFiles: () => ipcRenderer.invoke('pick-shelf-files'),
  pickShelfFolder: () => ipcRenderer.invoke('pick-shelf-folder'),
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  showInFolder: (p) => ipcRenderer.send('show-in-folder', p),
  openExternalUrl: (url) => ipcRenderer.invoke('open-external-url', url),
  launchShelfWorkspace: (items) => ipcRenderer.invoke('launch-shelf-workspace', items),
  exportShelfMarkdown: (shelf) => ipcRenderer.invoke('export-shelf-markdown', shelf),

  // Screen Whiteboard & Floating Pop-Out Windows
  openScreenOverlay: () => ipcRenderer.invoke('open-screen-overlay'),
  openShelfWindow: () => ipcRenderer.invoke('open-shelf-window'),
  openCalcWindow: (opts) => ipcRenderer.invoke('open-calc-window', opts),
  openCalcGuide: () => ipcRenderer.invoke('open-calc-guide'),
  openPeriodicWindow: () => ipcRenderer.invoke('open-periodic-window'),
  startFileDrag: (filePath) => ipcRenderer.send('start-file-drag', filePath),

  // External Windows Media & Per-App Audio Mixer
  mediaCommand: (payload) => ipcRenderer.send('media-command', payload),
  mediaSelectSession: (sessionId) => ipcRenderer.send('media-select-session', sessionId),
  onMediaUpdate: (cb) => ipcRenderer.on('media-update', (_e, data) => cb(data)),
  setPcBridgeEnabled: (enabled) => ipcRenderer.invoke('set-pc-bridge-enabled', enabled),
  onPcBridgeChanged: (cb) => ipcRenderer.on('pc-bridge-changed', (_e, enabled) => cb(enabled)),
  refreshAudio: () => ipcRenderer.send('audio-refresh'),
  setMasterVolume: (volume) => ipcRenderer.send('audio-set-master-volume', volume),
  setMasterMute: (muted) => ipcRenderer.send('audio-set-master-mute', muted),
  setAppVolume: (payload) => ipcRenderer.send('audio-set-app-volume', payload),
  setAppMute: (payload) => ipcRenderer.send('audio-set-app-mute', payload),
  onAudioMixerUpdate: (cb) => ipcRenderer.on('audio-mixer-update', (_e, data) => cb(data)),

  // Local Audio Files & Linked Audio Folders
  selectAudioFiles: () => ipcRenderer.invoke('select-audio-files'),
  pickAudioFolder: () => ipcRenderer.invoke('pick-audio-folder'),
  scanAudioFolder: (folderPath) => ipcRenderer.invoke('scan-audio-folder', folderPath),
  validateAudioFiles: (tracks) => ipcRenderer.invoke('validate-audio-files', tracks),
});
