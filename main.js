const {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  Tray,
  Menu,
  nativeImage,
  globalShortcut,
  Notification,
  dialog,
  shell,
  clipboard,
  desktopCapturer,
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');
const { spawn } = require('child_process');

const VIEW_SIZES = {
  expanded: { width: 464, height: 736 },
  compact: { width: 596, height: 118 },
  clock: { width: 252, height: 104 },
};

function clampScale(mode, val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 1;
  if (mode === 'clock') return Math.max(0.65, Math.min(1.75, Math.round(n * 100) / 100));
  if (mode === 'compact') return Math.max(0.70, Math.min(1.45, Math.round(n * 100) / 100));
  return 1;
}

// Startup-silent flag: when Windows launches StudyFlow at login with --startup,
// keep mainWindow hidden in System Tray so tools open on demand via hotkeys.
const STARTUP_ARGS = ['--startup'];
const isLaunchedAtStartup = process.argv.includes('--startup') || process.argv.includes('--hidden');

// Enforce single instance so re-opening reveals the existing window
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let mainWindow = null;
let overlayWindow = null;
let calcWindow = null;
let calcGuideWindow = null;
let periodicWindow = null;
let shelfWindow = null;
let overlayDisplayInfo = null;
let overlayInteractMode = false;
let overlayInteractiveRects = [];
let overlayCursorPoll = null;
let overlayIgnoreState = false;
let tray = null;
let isAlwaysOnTop = true;
let viewMode = 'compact'; // 'expanded' | 'compact' | 'clock'
let islandScale = 1;
let clockScale = 1;
let isQuitting = false;
let isTransitioningVisibility = false;
let isTimerRunning = false;
let pcAudioBridgeEnabled = false;
let targetOpacity = 0.96;
let clockOpacity = 0.78;
let bridgeWorker = null;
let bridgePollMode = '';
let bridgeRestartCount = 0;
let bridgeIdleTimer = null;
const BRIDGE_IDLE_SHUTDOWN_MS = 2 * 60 * 1000; // Stop PowerShell bridge after 2 min hidden in Tray (~90 MB saved)
let shutdownAckResolve = null;
const pendingCaptureRequests = new Map();
const popoutHibernateTimers = new Map();
let overlayHibernateTimer = null;
const POPOUT_IDLE_DESTROY_MS = 4 * 60 * 1000; // Destroy hidden unused pop-outs after 4 min to free Chromium RAM
let cachedDragIcon = null;

const DEFAULT_HOTKEYS = {
  shelf: 'CommandOrControl+Shift+1',
  calc: 'CommandOrControl+Shift+2',
  periodic: 'CommandOrControl+Shift+3',
  whiteboard: 'CommandOrControl+Shift+4',
  island: 'CommandOrControl+Shift+5',
  clock: 'CommandOrControl+Shift+6',
};

const DEFAULT_SHELVES_FALLBACK = [
  { id: 'shelf-physics', name: 'Physics', color: '#38bdf8', items: [] },
  { id: 'shelf-hardware', name: 'Hardware / ESP32', color: '#34d399', items: [] },
  { id: 'shelf-research', name: 'Research & Poster', color: '#c084fc', items: [] },
];

const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac', '.opus', '.webm']);

// Portable vs Installed storage
let dataDir = '';
let dataFilePath = '';
let capturesDir = '';
let exportsDir = '';
let isPortableStorage = false;
let cachedState = null;
let saveDebounceTimer = null;

function resolveDataStorage() {
  const candidates = [];
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    candidates.push({ dir: path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'StudyFlow-Data'), portable: true });
  } else if (!app.isPackaged) {
    candidates.push({ dir: path.join(__dirname, 'StudyFlow-Data'), portable: true });
  }
  candidates.push({ dir: app.getPath('userData'), portable: false });

  for (const cand of candidates) {
    try {
      fs.mkdirSync(cand.dir, { recursive: true });
      const probe = path.join(cand.dir, `.probe-${process.pid}`);
      fs.writeFileSync(probe, 'ok', 'utf8');
      fs.unlinkSync(probe);
      dataDir = cand.dir;
      dataFilePath = path.join(dataDir, 'studyflow-data.json');
      capturesDir = path.join(dataDir, 'Captures');
      exportsDir = path.join(dataDir, 'Exports');
      fs.mkdirSync(capturesDir, { recursive: true });
      fs.mkdirSync(exportsDir, { recursive: true });
      isPortableStorage = cand.portable;
      break;
    } catch {
      // Fall back to userData if read-only
    }
  }

  // Auto-migrate legacy AppData state into portable folder on first run
  try {
    const legacyPath = path.join(app.getPath('userData'), 'studyflow-data.json');
    if (dataFilePath !== legacyPath && !fs.existsSync(dataFilePath) && fs.existsSync(legacyPath)) {
      fs.copyFileSync(legacyPath, dataFilePath);
    }
  } catch (err) {
    console.error('State migration skipped:', err);
  }
}

function readData() {
  if (cachedState) return cachedState;
  try {
    if (dataFilePath && fs.existsSync(dataFilePath)) {
      cachedState = JSON.parse(fs.readFileSync(dataFilePath, 'utf8'));
      return cachedState;
    }
  } catch (err) {
    console.error('Failed to read state:', err);
  }
  return null;
}

function writeDataNow(data) {
  cachedState = data;
  if (!dataFilePath) return;
  try {
    fs.mkdirSync(path.dirname(dataFilePath), { recursive: true });
    const tmpPath = `${dataFilePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, dataFilePath);
  } catch {
    try {
      fs.writeFileSync(dataFilePath, JSON.stringify(data, null, 2), 'utf8');
    } catch (err2) {
      console.error('Failed to write state:', err2);
    }
  }
}

function scheduleSave(partialData) {
  const existing = readData() || {};
  cachedState = { ...existing, ...partialData };
  if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
  saveDebounceTimer = setTimeout(() => {
    saveDebounceTimer = null;
    writeDataNow(cachedState);
  }, 180);
}

function flushPendingSave() {
  if (saveDebounceTimer) {
    clearTimeout(saveDebounceTimer);
    saveDebounceTimer = null;
  }
  if (cachedState) {
    writeDataNow(cachedState);
  }
}

function createAppIcon(size = 32) {
  const pngPath = path.join(__dirname, 'assets', 'icon.png');
  if (fs.existsSync(pngPath)) {
    const img = nativeImage.createFromPath(pngPath);
    if (!img.isEmpty()) return img.resize({ width: size, height: size });
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <rect x="4" y="4" width="56" height="56" rx="18" fill="#0f172a"/>
    <circle cx="32" cy="32" r="19" fill="none" stroke="#38bdf8" stroke-width="5.5"/>
    <circle cx="32" cy="32" r="7" fill="#34d399"/>
  </svg>`;
  return nativeImage
    .createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`)
    .resize({ width: size, height: size });
}

function clampToWorkArea(x, y, width, height) {
  let targetDisplay = screen.getPrimaryDisplay();
  if (typeof x === 'number' && typeof y === 'number' && !Number.isNaN(x) && !Number.isNaN(y)) {
    targetDisplay = screen.getDisplayNearestPoint({ x, y }) || targetDisplay;
  }
  const area = targetDisplay.workArea;
  return {
    x: Math.max(area.x, Math.min(Math.round(x), area.x + area.width - width)),
    y: Math.max(area.y, Math.min(Math.round(y), area.y + area.height - height)),
  };
}

function getEffectiveTargetOpacity() {
  return viewMode === 'clock' ? clockOpacity : targetOpacity;
}

function animateWindowOpacity(from, to, durationMs, onDone) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    if (onDone) onDone();
    return;
  }
  const steps = Math.max(1, Math.round(durationMs / 16));
  let currentStep = 0;
  const startVal = Math.max(0, Math.min(1, from));
  const endVal = Math.max(0, Math.min(1, to));

  const timer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      clearInterval(timer);
      if (onDone) onDone();
      return;
    }
    currentStep++;
    const t = Math.min(1, currentStep / steps);
    const eased = 1 - Math.pow(1 - t, 3);
    mainWindow.setOpacity(Math.max(0, Math.min(1, startVal + (endVal - startVal) * eased)));
    if (t >= 1) {
      clearInterval(timer);
      if (onDone) onDone();
    }
  }, 16);
}

function bringMainWindowToFront() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.setOpacity(getEffectiveTargetOpacity());
  mainWindow.show();
  // Briefly assert topmost on Windows so Portable child spawn / Explorer never buries the window in taskbar
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.moveTop();
  mainWindow.focus();
  if (!isAlwaysOnTop) {
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed() && !isAlwaysOnTop) {
        mainWindow.setAlwaysOnTop(false);
      }
    }, 220);
  }
}

function syncMainBackgroundThrottling() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const visible = mainWindow.isVisible() && !mainWindow.isMinimized();
  const needActive = visible || isTimerRunning;
  try {
    mainWindow.webContents.setBackgroundThrottling(!needActive);
  } catch {}
}

function cancelBridgeIdleShutdown() {
  if (bridgeIdleTimer) {
    clearTimeout(bridgeIdleTimer);
    bridgeIdleTimer = null;
  }
}

function scheduleBridgeIdleShutdown() {
  cancelBridgeIdleShutdown();
  if (!bridgeWorker) return;
  bridgeIdleTimer = setTimeout(() => {
    bridgeIdleTimer = null;
    if (!bridgeWorker || isQuitting || pendingCaptureRequests.size > 0) return;
    const visible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized());
    if (visible && viewMode !== 'clock') return;
    const worker = bridgeWorker;
    bridgePollMode = '';
    try {
      if (worker.stdin && worker.stdin.writable) {
        worker.stdin.write(`${JSON.stringify({ type: 'SHUTDOWN' })}\n`);
      }
    } catch {}
    setTimeout(() => {
      if (bridgeWorker === worker) {
        try { worker.kill(); } catch {}
        bridgeWorker = null;
      }
    }, 1000);
  }, BRIDGE_IDLE_SHUTDOWN_MS);
}

function syncBridgePollMode() {
  if (process.platform !== 'win32') return;
  if (!pcAudioBridgeEnabled) {
    stopWindowsBridgeImmediate();
    return;
  }
  const visible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized());
  const needsLiveMedia = visible && viewMode !== 'clock';
  if (needsLiveMedia) {
    cancelBridgeIdleShutdown();
    if (!bridgeWorker) startWindowsBridge();
    if (bridgeWorker && bridgePollMode !== 'active') {
      bridgePollMode = 'active';
      sendBridgeCommand({ type: 'SET_POLL_MODE', mode: 'active' });
    }
  } else if (bridgeWorker) {
    if (bridgePollMode !== 'idle') {
      bridgePollMode = 'idle';
      sendBridgeCommand({ type: 'SET_POLL_MODE', mode: 'idle' });
    }
    scheduleBridgeIdleShutdown();
  }
}

function showWindowSmooth() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const bounds = mainWindow.getBounds();
  const clamped = clampToWorkArea(bounds.x, bounds.y, bounds.width, bounds.height);
  if (clamped.x !== bounds.x || clamped.y !== bounds.y) {
    mainWindow.setPosition(clamped.x, clamped.y);
  }

  if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
    bringMainWindowToFront();
    mainWindow.webContents.send('window-visibility', { visible: true, pulse: true });
    syncMainBackgroundThrottling();
    syncBridgePollMode();
    return;
  }

  isTransitioningVisibility = false;
  try { mainWindow.webContents.setBackgroundThrottling(false); } catch {}
  bringMainWindowToFront();
  mainWindow.webContents.send('window-visibility', { visible: true, pulse: false });
  syncMainBackgroundThrottling();
  syncBridgePollMode();
  rebuildTrayMenu();
}

function hideWindowSmooth() {
  if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible() || isTransitioningVisibility) return;
  isTransitioningVisibility = true;
  mainWindow.webContents.send('window-visibility', { visible: false });
  animateWindowOpacity(mainWindow.getOpacity(), 0, 140, () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.hide();
      mainWindow.setOpacity(getEffectiveTargetOpacity());
    }
    isTransitioningVisibility = false;
    syncMainBackgroundThrottling();
    syncBridgePollMode();
    rebuildTrayMenu();
  });
}

function toggleVisibility() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isVisible() && !mainWindow.isMinimized()) hideWindowSmooth();
  else showWindowSmooth();
}

function getPosKeyForMode(mode) {
  if (mode === 'clock') return 'windowPosClock';
  if (mode === 'expanded') return 'windowPosExpanded';
  return 'windowPosCompact';
}

function snapWindowToCorner(corner = 'top-right') {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const bounds = mainWindow.getBounds();
  const display = screen.getDisplayNearestPoint({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 });
  const area = display.workArea;
  const pad = 10;
  let x = area.x + area.width - bounds.width - pad;
  let y = area.y + pad;

  if (corner === 'top-left') {
    x = area.x + pad;
    y = area.y + pad;
  } else if (corner === 'bottom-left') {
    x = area.x + pad;
    y = area.y + area.height - bounds.height - pad;
  } else if (corner === 'bottom-right') {
    x = area.x + area.width - bounds.width - pad;
    y = area.y + area.height - bounds.height - pad;
  }

  mainWindow.setPosition(Math.round(x), Math.round(y));
  const posKey = getPosKeyForMode(viewMode);
  const existing = readData() || {};
  scheduleSave({
    [posKey]: { x: Math.round(x), y: Math.round(y) },
    settings: { ...(existing.settings || {}), clockCorner: corner },
  });
}

function getScaledViewSize(mode) {
  const base = VIEW_SIZES[mode] || VIEW_SIZES.compact;
  if (mode === 'compact') {
    return {
      width: Math.round(base.width * islandScale),
      height: Math.round(base.height * islandScale),
    };
  }
  if (mode === 'clock') {
    return {
      width: Math.round(base.width * clockScale),
      height: Math.round(base.height * clockScale),
    };
  }
  return { ...base };
}

function applyViewScale(mode, rawScale) {
  if (mode !== 'compact' && mode !== 'clock') return;
  const nextScale = clampScale(mode, rawScale);
  if (mode === 'compact') islandScale = nextScale;
  else clockScale = nextScale;

  const saved = readData() || {};
  scheduleSave({
    settings: {
      ...(saved.settings || {}),
      islandScale,
      clockScale,
    },
  });

  if (!mainWindow || mainWindow.isDestroyed() || viewMode !== mode) return;
  const target = getScaledViewSize(mode);
  const prev = mainWindow.getBounds();
  let nextX = prev.x;
  let nextY = prev.y;

  if (mode === 'compact') {
    const centerX = prev.x + Math.round(prev.width / 2);
    nextX = centerX - Math.round(target.width / 2);
  } else if (mode === 'clock') {
    const corner = saved?.settings?.clockCorner || 'top-right';
    if (corner.includes('right')) nextX = prev.x + prev.width - target.width;
    if (corner.includes('bottom')) nextY = prev.y + prev.height - target.height;
  }

  const pos = clampToWorkArea(nextX, nextY, target.width, target.height);
  mainWindow.setResizable(true);
  mainWindow.setBounds({ x: pos.x, y: pos.y, width: target.width, height: target.height });
  mainWindow.setResizable(false);
  scheduleSave({ [getPosKeyForMode(mode)]: { x: pos.x, y: pos.y } });
}

function applyViewModeResize(nextMode, opts = {}) {
  const safeMode = ['expanded', 'compact', 'clock'].includes(nextMode) ? nextMode : 'compact';
  const prevMode = viewMode;
  viewMode = safeMode;
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const target = getScaledViewSize(safeMode);
  const saved = readData() || {};
  const savedPos = saved[getPosKeyForMode(safeMode)];
  const prevBounds = mainWindow.getBounds();

  let pos;
  if (safeMode === 'clock' && !savedPos) {
    const refPt = opts.fromHotkey ? screen.getCursorScreenPoint() : { x: prevBounds.x + prevBounds.width / 2, y: prevBounds.y };
    const display = screen.getDisplayNearestPoint(refPt) || screen.getPrimaryDisplay();
    const area = display.workArea;
    const corner = saved?.settings?.clockCorner || 'top-right';
    const pad = 10;
    const x = corner.includes('left') ? area.x + pad : area.x + area.width - target.width - pad;
    const y = corner.includes('bottom') ? area.y + area.height - target.height - pad : area.y + pad;
    pos = { x: Math.round(x), y: Math.round(y) };
  } else if (safeMode === 'compact' && !savedPos) {
    const refPt = opts.fromHotkey ? screen.getCursorScreenPoint() : { x: prevBounds.x + prevBounds.width / 2, y: prevBounds.y };
    const display = screen.getDisplayNearestPoint(refPt) || screen.getPrimaryDisplay();
    const area = display.workArea;
    pos = clampToWorkArea(area.x + Math.round((area.width - target.width) / 2), area.y + 8, target.width, target.height);
  } else if (savedPos && typeof savedPos.x === 'number' && typeof savedPos.y === 'number' && (prevMode === 'clock' || safeMode === 'clock' || opts.fromHotkey)) {
    pos = clampToWorkArea(savedPos.x, savedPos.y, target.width, target.height);
  } else {
    const centerX = prevBounds.x + Math.round(prevBounds.width / 2);
    const desiredX = centerX - Math.round(target.width / 2);
    pos = clampToWorkArea(desiredX, prevBounds.y, target.width, target.height);
  }

  mainWindow.setResizable(true);
  mainWindow.setBounds({ x: pos.x, y: pos.y, width: target.width, height: target.height });
  mainWindow.setResizable(false);
  if (!isTransitioningVisibility) {
    mainWindow.setOpacity(getEffectiveTargetOpacity());
  }

  scheduleSave({
    settings: { ...(saved.settings || {}), lastViewMode: safeMode },
    [getPosKeyForMode(safeMode)]: { x: pos.x, y: pos.y },
  });
  syncBridgePollMode();
  rebuildTrayMenu();
}

function toggleMainViewMode(targetMode) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const safe = ['expanded', 'compact', 'clock'].includes(targetMode) ? targetMode : 'compact';
  const wasVisible = mainWindow.isVisible() && !mainWindow.isMinimized();
  if (wasVisible && viewMode === safe) {
    hideWindowSmooth();
    return;
  }
  const modeChanged = viewMode !== safe;
  applyViewModeResize(safe, { fromHotkey: true });
  mainWindow.webContents.send('switch-view-from-main', safe);
  if (!wasVisible && modeChanged) {
    // Allow 1 frame for the hidden renderer to swap DOM before revealing (avoids flashing full hub)
    setTimeout(() => showWindowSmooth(), 35);
  } else {
    showWindowSmooth();
  }
}

function createWindow() {
  const saved = readData() || {};
  const settings = saved.settings || {};

  if (typeof settings.alwaysOnTop === 'boolean') isAlwaysOnTop = settings.alwaysOnTop;
  if (typeof settings.opacity === 'number') targetOpacity = Math.max(0.5, Math.min(1, settings.opacity));
  if (typeof settings.clockOpacity === 'number') clockOpacity = Math.max(0.32, Math.min(1, settings.clockOpacity));
  if (typeof settings.islandScale === 'number') islandScale = clampScale('compact', settings.islandScale);
  if (typeof settings.clockScale === 'number') clockScale = clampScale('clock', settings.clockScale);
  pcAudioBridgeEnabled = settings.pcAudioBridgeEnabled === true;

  const startPref = settings.startMode || 'last';
  if (['expanded', 'compact', 'clock'].includes(startPref)) {
    viewMode = startPref;
  } else if (['expanded', 'compact', 'clock'].includes(settings.lastViewMode)) {
    viewMode = settings.lastViewMode;
  } else {
    viewMode = 'compact';
  }

  const primary = screen.getPrimaryDisplay().workArea;
  const initSize = getScaledViewSize(viewMode);
  const defaultX = viewMode === 'clock'
    ? primary.x + primary.width - initSize.width - 12
    : primary.x + Math.round((primary.width - initSize.width) / 2);
  const defaultY = primary.y + 10;

  const savedPos = saved[getPosKeyForMode(viewMode)] || saved.windowPos;
  const startX = typeof savedPos?.x === 'number' ? savedPos.x : defaultX;
  const startY = typeof savedPos?.y === 'number' ? savedPos.y : defaultY;
  const pos = clampToWorkArea(startX, startY, initSize.width, initSize.height);

  mainWindow = new BrowserWindow({
    width: initSize.width,
    height: initSize.height,
    x: pos.x,
    y: pos.y,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: false,
    alwaysOnTop: isAlwaysOnTop,
    skipTaskbar: false,
    icon: createAppIcon(64),
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  if (isAlwaysOnTop) mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setOpacity(getEffectiveTargetOpacity());

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  if (!isLaunchedAtStartup) {
    let initialShown = false;
    const revealInitial = () => {
      if (initialShown || !mainWindow || mainWindow.isDestroyed()) return;
      initialShown = true;
      showWindowSmooth();
    };
    mainWindow.once('ready-to-show', revealInitial);
    mainWindow.webContents.once('did-finish-load', () => setTimeout(revealInitial, 40));
    setTimeout(revealInitial, 900);
  } else {
    mainWindow.webContents.once('did-finish-load', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('window-visibility', { visible: false });
      }
      syncMainBackgroundThrottling();
      rebuildTrayMenu();
    });
  }

  let moveTimer = null;
  mainWindow.on('moved', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (moveTimer) clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const [x, y] = mainWindow.getPosition();
      scheduleSave({ windowPos: { x, y }, [getPosKeyForMode(viewMode)]: { x, y } });
    }, 250);
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('request-close-from-os');
      }
    }
  });
}

// =========================================================
// INDEPENDENT FLOATING POP-OUT WINDOWS (SHELF / CALC / GUIDE / PERIODIC)
// =========================================================
function getPopoutRef(kind) {
  if (kind === 'calc') return calcWindow;
  if (kind === 'calcGuide') return calcGuideWindow;
  if (kind === 'periodic') return periodicWindow;
  if (kind === 'shelf') return shelfWindow;
  return null;
}

function setPopoutRef(kind, win) {
  if (kind === 'calc') calcWindow = win;
  else if (kind === 'calcGuide') calcGuideWindow = win;
  else if (kind === 'periodic') periodicWindow = win;
  else if (kind === 'shelf') shelfWindow = win;
}

function getActiveTheme() {
  return readData()?.settings?.theme || 'obsidian';
}

const POPOUT_SPECS = {
  shelf: { file: 'shelf-window.html', width: 392, height: 396, topRatio: 0.22 },
  calc: { file: 'calc-window.html', width: 500, height: 204, topRatio: 0.14 },
  calcGuide: { file: 'calc-guide.html', width: 668, height: 540, topRatio: 0.5 },
  periodic: { file: 'periodic-window.html', width: 644, height: 492, topRatio: 0.5 },
};

function positionPopout(win, kind) {
  const spec = POPOUT_SPECS[kind];
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor) || screen.getPrimaryDisplay();
  const area = display.workArea;
  const b = win.getBounds();
  const desiredW = kind === 'calc' ? (b.width || spec.width) : spec.width;
  const desiredH = kind === 'calc' ? (b.height || spec.height) : spec.height;
  const w = Math.min(desiredW, area.width - 16);
  const h = Math.min(desiredH, area.height - 16);
  const x = area.x + Math.round((area.width - w) / 2);
  const y = area.y + Math.round((area.height - h) * spec.topRatio);
  win.setResizable(true);
  win.setBounds({ x, y, width: w, height: h });
  win.setResizable(false);
}

function cancelPopoutHibernation(kind) {
  const t = popoutHibernateTimers.get(kind);
  if (t) {
    clearTimeout(t);
    popoutHibernateTimers.delete(kind);
  }
}

function schedulePopoutHibernation(kind) {
  cancelPopoutHibernation(kind);
  const t = setTimeout(() => {
    popoutHibernateTimers.delete(kind);
    const w = getPopoutRef(kind);
    if (w && !w.isDestroyed() && !w.isVisible()) {
      w.destroy();
      setPopoutRef(kind, null);
    }
  }, POPOUT_IDLE_DESTROY_MS);
  popoutHibernateTimers.set(kind, t);
}

function hidePopoutClean(win, kind) {
  if (!win || win.isDestroyed()) return;
  win.hide();
  try { win.webContents.setBackgroundThrottling(true); } catch {}
  schedulePopoutHibernation(kind);
}

function createPopoutWindow(kind, showWhenReady) {
  cancelPopoutHibernation(kind);
  const spec = POPOUT_SPECS[kind];
  const win = new BrowserWindow({
    width: spec.width,
    height: spec.height,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    icon: createAppIcon(64),
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'popout-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.__ready = false;
  win.__pendingShow = Boolean(showWhenReady);
  setPopoutRef(kind, win);

  win.loadFile(path.join(__dirname, spec.file));
  win.webContents.once('did-finish-load', () => {
    if (win.isDestroyed()) return;
    win.__ready = true;
    if (win.__pendingShow) revealPopout(win, kind);
  });

  // Keep-alive briefly for instant toggle; hibernate & free RAM after POPOUT_IDLE_DESTROY_MS
  win.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      hidePopoutClean(win, kind);
    }
  });
  win.on('hide', () => {
    if (!isQuitting && !win.isDestroyed()) {
      try { win.webContents.setBackgroundThrottling(true); } catch {}
      schedulePopoutHibernation(kind);
    }
  });
  win.on('closed', () => {
    cancelPopoutHibernation(kind);
    if (getPopoutRef(kind) === win) setPopoutRef(kind, null);
  });
  return win;
}

function revealPopout(win, kind) {
  cancelPopoutHibernation(kind);
  win.__pendingShow = false;
  try { win.webContents.setBackgroundThrottling(false); } catch {}
  positionPopout(win, kind);
  win.webContents.send('popout-theme', getActiveTheme());
  win.setAlwaysOnTop(true, 'screen-saver');
  if (win.isMinimized()) win.restore();
  win.show();
  win.moveTop();
  win.focus();
  win.webContents.send('popout-focus');
}

function openPopoutWindow(kind, opts = {}) {
  if (!POPOUT_SPECS[kind]) return;
  let win = getPopoutRef(kind);
  if (win && !win.isDestroyed()) {
    if (opts.toggle && win.isVisible()) {
      hidePopoutClean(win, kind);
      return;
    }
    if (win.__ready) revealPopout(win, kind);
    else win.__pendingShow = true;
    return;
  }
  createPopoutWindow(kind, true);
}

// =========================================================
// GLOBAL HOTKEYS (DEFAULTS: Ctrl+Shift+1..6, CLICK-TO-RECORD)
// =========================================================
function resolveEffectiveHotkeys(savedSettings = {}) {
  const src = (savedSettings.hotkeys && typeof savedSettings.hotkeys === 'object') ? savedSettings.hotkeys : {};
  const ver = Number(savedSettings.hotkeysVersion || 0);
  const out = {};
  for (const [k, defVal] of Object.entries(DEFAULT_HOTKEYS)) {
    if (ver >= 7 && Object.prototype.hasOwnProperty.call(src, k)) {
      out[k] = String(src[k] || '').trim();
    } else if (ver >= 5 && k !== 'island' && k !== 'clock' && Object.prototype.hasOwnProperty.call(src, k)) {
      out[k] = String(src[k] || '').trim();
    } else if (src[k] && String(src[k]).trim()) {
      out[k] = String(src[k]).trim();
    } else {
      out[k] = defVal;
    }
  }
  return out;
}

function applyCustomHotkeys(hotkeys = {}) {
  globalShortcut.unregisterAll();
  const status = {};
  const map = {
    shelf: () => openPopoutWindow('shelf', { toggle: true }),
    calc: () => openPopoutWindow('calc', { toggle: true }),
    periodic: () => openPopoutWindow('periodic', { toggle: true }),
    whiteboard: () => toggleScreenOverlay(),
    island: () => toggleMainViewMode('compact'),
    clock: () => toggleMainViewMode('clock'),
  };

  for (const [key, handler] of Object.entries(map)) {
    const accel = typeof hotkeys[key] === 'string' ? hotkeys[key].trim() : '';
    if (!accel) {
      status[key] = { bound: '', ok: true };
      continue;
    }
    try {
      const ok = globalShortcut.register(accel, handler);
      status[key] = { bound: accel, ok };
    } catch {
      status[key] = { bound: accel, ok: false };
    }
  }
  return status;
}

// =========================================================
// LAZY SCREEN WHITEBOARD WITH AUTO-HIBERNATION
// =========================================================
function cancelOverlayHibernation() {
  if (overlayHibernateTimer) {
    clearTimeout(overlayHibernateTimer);
    overlayHibernateTimer = null;
  }
}

function scheduleOverlayHibernation() {
  cancelOverlayHibernation();
  overlayHibernateTimer = setTimeout(() => {
    overlayHibernateTimer = null;
    if (overlayWindow && !overlayWindow.isDestroyed() && !overlayWindow.isVisible()) {
      overlayWindow.destroy();
      overlayWindow = null;
    }
  }, POPOUT_IDLE_DESTROY_MS);
}

function createOverlayWindow() {
  cancelOverlayHibernation();
  const primary = screen.getPrimaryDisplay().bounds;
  overlayWindow = new BrowserWindow({
    x: primary.x,
    y: primary.y,
    width: primary.width,
    height: primary.height,
    show: false,
    frame: false,
    transparent: true,
    fullscreen: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'overlay-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true,
    },
  });
  const win = overlayWindow;
  win.__ready = false;
  win.__pendingShow = false;
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, 'overlay.html'));
  win.webContents.once('did-finish-load', () => {
    if (win.isDestroyed()) return;
    win.__ready = true;
    if (win.__pendingShow) revealOverlay();
  });
  win.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      hideOverlayClean();
    }
  });
  win.on('closed', () => {
    cancelOverlayHibernation();
    if (overlayWindow === win) overlayWindow = null;
  });
  return win;
}

function stopOverlayInteractPoll() {
  if (overlayCursorPoll) {
    clearInterval(overlayCursorPoll);
    overlayCursorPoll = null;
  }
  overlayInteractMode = false;
  overlayIgnoreState = false;
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    try { overlayWindow.setIgnoreMouseEvents(false); } catch {}
  }
}

function setOverlayInteractMode(enabled) {
  const want = Boolean(enabled);
  if (!want) {
    stopOverlayInteractPoll();
    if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
      overlayWindow.focus();
    }
    return;
  }
  overlayInteractMode = true;
  if (overlayCursorPoll) clearInterval(overlayCursorPoll);
  overlayCursorPoll = setInterval(() => {
    if (!overlayInteractMode || !overlayWindow || overlayWindow.isDestroyed() || !overlayWindow.isVisible()) {
      stopOverlayInteractPoll();
      return;
    }
    const pt = screen.getCursorScreenPoint();
    const ox = overlayDisplayInfo ? overlayDisplayInfo.x : 0;
    const oy = overlayDisplayInfo ? overlayDisplayInfo.y : 0;
    const rx = pt.x - ox;
    const ry = pt.y - oy;
    const pad = 6;
    const inInteractive = overlayInteractiveRects.some((r) =>
      rx >= r.x - pad && rx <= r.x + r.width + pad && ry >= r.y - pad && ry <= r.y + r.height + pad
    );
    const shouldIgnore = !inInteractive;
    if (shouldIgnore !== overlayIgnoreState) {
      overlayIgnoreState = shouldIgnore;
      try {
        overlayWindow.setIgnoreMouseEvents(shouldIgnore, shouldIgnore ? { forward: true } : undefined);
      } catch {}
    }
  }, 35);
}

function hideOverlayClean() {
  stopOverlayInteractPoll();
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.hide();
    try { overlayWindow.webContents.setBackgroundThrottling(true); } catch {}
    scheduleOverlayHibernation();
  }
}

function revealOverlay() {
  const win = overlayWindow;
  if (!win || win.isDestroyed()) return;
  cancelOverlayHibernation();
  stopOverlayInteractPoll();
  win.__pendingShow = false;
  try { win.webContents.setBackgroundThrottling(false); } catch {}
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor) || screen.getPrimaryDisplay();
  const { x, y, width, height } = display.bounds;
  const scale = display.scaleFactor || 1;
  overlayDisplayInfo = {
    x, y, width, height, scale,
    physX: Math.round(x * scale),
    physY: Math.round(y * scale),
    physW: Math.round(width * scale),
    physH: Math.round(height * scale),
  };
  win.setBounds({ x, y, width, height });
  const saved = readData() || {};
  win.webContents.send('overlay-init', {
    width,
    height,
    scaleFactor: scale,
    boardMode: saved?.settings?.whiteboardMode || 'transparent',
    boardGrid: Boolean(saved?.settings?.whiteboardGrid),
  });
  win.show();
  win.moveTop();
  win.focus();
}

function openScreenOverlay() {
  if (!overlayWindow || overlayWindow.isDestroyed()) {
    createOverlayWindow();
    overlayWindow.__pendingShow = true;
    return { ok: true };
  }
  if (overlayWindow.__ready) revealOverlay();
  else overlayWindow.__pendingShow = true;
  return { ok: true };
}

function toggleScreenOverlay() {
  if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
    hideOverlayClean();
    return;
  }
  openScreenOverlay();
}

function getStartupTargetExe() {
  return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
}

function hasSilentStartupEntry() {
  try {
    const targetExe = getStartupTargetExe();
    return Boolean(app.getLoginItemSettings({ path: targetExe, args: STARTUP_ARGS }).openAtLogin);
  } catch {
    return false;
  }
}

function getOpenAtLoginStatus() {
  try {
    const targetExe = getStartupTargetExe();
    if (app.getLoginItemSettings({ path: targetExe, args: STARTUP_ARGS }).openAtLogin) return true;
    return Boolean(app.getLoginItemSettings({ path: targetExe }).openAtLogin);
  } catch {
    return false;
  }
}

function setOpenAtLoginSafe(enabled) {
  const want = Boolean(enabled);
  try {
    const targetExe = getStartupTargetExe();
    if (want) {
      app.setLoginItemSettings({ openAtLogin: true, path: targetExe, args: STARTUP_ARGS });
    } else {
      // Clear both new (--startup) and legacy (no-args) login entries cleanly
      app.setLoginItemSettings({ openAtLogin: false, path: targetExe, args: STARTUP_ARGS });
      app.setLoginItemSettings({ openAtLogin: false, path: targetExe });
    }
    const existing = readData() || {};
    scheduleSave({
      settings: {
        ...(existing.settings || {}),
        openAtLogin: want,
        startupInitialized: true,
        startupTrayOnlyMigrated: true,
      },
    });
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('startup-changed', want);
    }
    rebuildTrayMenu();
    return { ok: true, openAtLogin: want };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// =========================================================
// SYSTEM TRAY (FIXED WINDOWS RIGHT-CLICK MENU + QUICK ACTIONS)
// =========================================================
function sendTrayTimerAction(action) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('tray-timer-action', action);
  }
}

function openViewFromTray(targetMode) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const wasVisible = mainWindow.isVisible() && !mainWindow.isMinimized();
  const modeChanged = viewMode !== targetMode;
  applyViewModeResize(targetMode, { fromHotkey: targetMode !== 'expanded' });
  mainWindow.webContents.send('switch-view-from-main', targetMode);
  if (!wasVisible && modeChanged) {
    setTimeout(() => showWindowSmooth(), 35);
  } else {
    showWindowSmooth();
  }
}

function rebuildTrayMenu() {
  if (!tray || tray.isDestroyed()) return;
  const openAtLogin = getOpenAtLoginStatus();
  const isWinVisible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized());
  const template = [
    {
      label: isWinVisible ? 'Hide StudyFlow to Tray' : 'Show StudyFlow',
      click: () => toggleVisibility(),
    },
    { type: 'separator' },
    {
      label: isTimerRunning ? 'Pause Timer' : 'Start Timer',
      click: () => sendTrayTimerAction('toggle'),
    },
    {
      label: 'Reset Timer',
      click: () => sendTrayTimerAction('reset'),
    },
    { type: 'separator' },
    {
      label: 'Open View',
      enabled: false,
    },
    {
      label: '  Full Study Hub',
      type: 'radio',
      checked: viewMode === 'expanded',
      click: () => openViewFromTray('expanded'),
    },
    {
      label: '  Dynamic Island Pill (Ctrl+Shift+5)',
      type: 'radio',
      checked: viewMode === 'compact',
      click: () => openViewFromTray('compact'),
    },
    {
      label: '  Corner Video Clock (Ctrl+Shift+6)',
      type: 'radio',
      checked: viewMode === 'clock',
      click: () => openViewFromTray('clock'),
    },
    { type: 'separator' },
    {
      label: 'Quick Tools',
      enabled: false,
    },
    {
      label: '  Quick Study Shelf (Ctrl+Shift+1)',
      click: () => openPopoutWindow('shelf'),
    },
    {
      label: '  Quick Calculator (Ctrl+Shift+2)',
      click: () => openPopoutWindow('calc'),
    },
    {
      label: '  Calculator Equations Guide',
      click: () => openPopoutWindow('calcGuide'),
    },
    {
      label: '  Periodic Table 118 (Ctrl+Shift+3)',
      click: () => openPopoutWindow('periodic'),
    },
    {
      label: '  Screen Whiteboard (Ctrl+Shift+4)',
      click: () => openScreenOverlay(),
    },
    { type: 'separator' },
    {
      label: 'Always on Top',
      type: 'checkbox',
      checked: isAlwaysOnTop,
      click: (item) => {
        isAlwaysOnTop = item.checked;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.setAlwaysOnTop(isAlwaysOnTop, isAlwaysOnTop ? 'screen-saver' : 'normal');
          mainWindow.webContents.send('always-on-top-changed', isAlwaysOnTop);
        }
        const existing = readData() || {};
        scheduleSave({ settings: { ...(existing.settings || {}), alwaysOnTop: isAlwaysOnTop } });
      },
    },
    {
      label: 'Start with Windows (Tray)',
      type: 'checkbox',
      checked: openAtLogin,
      click: (item) => setOpenAtLoginSafe(item.checked),
    },
    {
      label: isPortableStorage ? 'Open Portable Data Folder' : 'Open Data Folder',
      click: () => { if (dataDir) shell.openPath(dataDir); },
    },
    { type: 'separator' },
    {
      label: 'Quit StudyFlow',
      click: () => performCleanQuit(),
    },
  ];
  tray.setContextMenu(Menu.buildFromTemplate(template));
}

function createTray() {
  tray = new Tray(createAppIcon(16));
  tray.setToolTip('StudyFlow — Right-click for Tools & Quit');
  rebuildTrayMenu();
  // Left-click toggles main window; right-click natively opens tray context menu on Windows
  // (never call tray.setContextMenu inside a 'right-click' handler on Windows — it swallows the popup!)
  tray.on('click', () => toggleVisibility());
}

// =========================================================
// WINDOWS BRIDGE (MEDIA, AUDIO MIXER, LOCAL OCR)
// =========================================================
function resolveBridgeScriptPath() {
  const sourcePath = path.join(__dirname, 'workers', 'windows-bridge.ps1');
  if (!sourcePath.includes('.asar')) return sourcePath;
  const unpackedPath = sourcePath.replace('app.asar', 'app.asar.unpacked');
  if (fs.existsSync(unpackedPath)) return unpackedPath;
  const tempScript = path.join(os.tmpdir(), 'studyflow-windows-bridge.ps1');
  fs.writeFileSync(tempScript, fs.readFileSync(sourcePath, 'utf8'), 'utf8');
  return tempScript;
}

function stopWindowsBridgeImmediate() {
  cancelBridgeIdleShutdown();
  bridgePollMode = '';
  const worker = bridgeWorker;
  if (!worker) return;
  bridgeWorker = null;
  try {
    if (worker.stdin && worker.stdin.writable) {
      worker.stdin.write(`${JSON.stringify({ type: 'SHUTDOWN' })}\n`);
      worker.stdin.end();
    }
  } catch {}
  setTimeout(() => {
    try { if (!worker.killed) worker.kill(); } catch {}
  }, 500);
}

function sendBridgeCommand(payload) {
  if (!pcAudioBridgeEnabled) return false;
  if (!bridgeWorker && payload?.type !== 'SHUTDOWN' && payload?.type !== 'SET_POLL_MODE') {
    cancelBridgeIdleShutdown();
    startWindowsBridge();
  }
  if (bridgeWorker && bridgeWorker.stdin && bridgeWorker.stdin.writable) {
    try {
      bridgeWorker.stdin.write(`${JSON.stringify(payload)}\n`);
      return true;
    } catch (err) {
      console.error('Bridge write failed:', err);
    }
  }
  return false;
}

function startWindowsBridge() {
  if (process.platform !== 'win32' || bridgeWorker || !pcAudioBridgeEnabled) return;
  let scriptPath;
  try {
    scriptPath = resolveBridgeScriptPath();
  } catch (err) {
    console.error('Could not locate windows-bridge.ps1:', err);
    return;
  }

  bridgeWorker = spawn(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', scriptPath],
    {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      env: { ...process.env, STUDYFLOW_SELF_PID: String(process.pid) },
    }
  );

  let stdoutBuffer = '';
  bridgeWorker.stdout.on('data', (chunk) => {
    stdoutBuffer += chunk.toString('utf8');
    const lines = stdoutBuffer.split(/\r?\n/);
    stdoutBuffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { continue; }

      if (msg.type === 'SHUTDOWN_OK') {
        if (shutdownAckResolve) { shutdownAckResolve(); shutdownAckResolve = null; }
        continue;
      }

      if (msg.type === 'CAPTURE_RESULT') {
        const resolver = pendingCaptureRequests.get(msg.id);
        if (resolver) {
          pendingCaptureRequests.delete(msg.id);
          resolver(msg);
        }
        continue;
      }

      if (msg.type === 'MEDIA') {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('media-update', {
            running: Boolean(msg.running),
            playing: Boolean(msg.playing),
            activeSessionId: msg.activeSessionId || '',
            appId: msg.appId || '',
            title: msg.title || '',
            artist: msg.artist || '',
            display: msg.display || '',
            position: Number(msg.position) || 0,
            duration: Number(msg.duration) || 0,
            canSeek: Boolean(msg.canSeek),
            sessions: Array.isArray(msg.sessions) ? msg.sessions : msg.sessions ? [msg.sessions] : [],
          });
        }
        continue;
      }

      if (msg.type === 'AUDIO') {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('audio-mixer-update', {
            masterVolume: Number(msg.masterVolume ?? 100),
            masterMuted: Boolean(msg.masterMuted),
            apps: Array.isArray(msg.apps) ? msg.apps : msg.apps ? [msg.apps] : [],
          });
        }
      }
    }
  });

  bridgeWorker.stderr.on('data', (chunk) => {
    const errText = chunk.toString('utf8').trim();
    if (errText) console.error('[Bridge stderr]', errText);
  });

  bridgeWorker.on('exit', () => {
    bridgeWorker = null;
    bridgePollMode = '';
    if (shutdownAckResolve) { shutdownAckResolve(); shutdownAckResolve = null; }
    const stillNeedsBridge = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && viewMode !== 'clock');
    if (!isQuitting && stillNeedsBridge && bridgeRestartCount < 5) {
      bridgeRestartCount++;
      setTimeout(() => { if (!isQuitting) startWindowsBridge(); }, 1000 * bridgeRestartCount);
    }
  });
  // Sync initial poll mode right after spawning
  const visible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized());
  bridgePollMode = (visible && viewMode !== 'clock') ? 'active' : 'idle';
  sendBridgeCommand({ type: 'SET_POLL_MODE', mode: bridgePollMode });
}

async function performCleanQuit() {
  if (isQuitting) return;
  isQuitting = true;
  flushPendingSave();
  globalShortcut.unregisterAll();

  stopOverlayInteractPoll();
  cancelOverlayHibernation();
  cancelBridgeIdleShutdown();
  for (const kind of ['shelf', 'calc', 'calcGuide', 'periodic']) cancelPopoutHibernation(kind);
  for (const w of [overlayWindow, calcWindow, calcGuideWindow, periodicWindow, shelfWindow]) {
    if (w && !w.isDestroyed()) w.destroy();
  }
  overlayWindow = null;
  calcWindow = null;
  calcGuideWindow = null;
  periodicWindow = null;
  shelfWindow = null;

  const fadePromise = new Promise((resolve) => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
      mainWindow.webContents.send('window-visibility', { visible: false });
      animateWindowOpacity(mainWindow.getOpacity(), 0, 120, () => {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
        resolve();
      });
    } else {
      resolve();
    }
  });

  const bridgePromise = new Promise((resolve) => {
    if (bridgeWorker && bridgeWorker.stdin && bridgeWorker.stdin.writable) {
      const timeout = setTimeout(() => { shutdownAckResolve = null; resolve(); }, 600);
      shutdownAckResolve = () => { clearTimeout(timeout); resolve(); };
      sendBridgeCommand({ type: 'SHUTDOWN' });
    } else {
      resolve();
    }
  });

  await Promise.all([fadePromise, bridgePromise]);
  if (bridgeWorker) { try { bridgeWorker.kill(); } catch {} bridgeWorker = null; }
  if (tray && !tray.isDestroyed()) { tray.destroy(); tray = null; }
  app.exit(0);
}

app.on('second-instance', (_event, commandLine = []) => {
  if (Array.isArray(commandLine) && (commandLine.includes('--startup') || commandLine.includes('--hidden'))) {
    return;
  }
  showWindowSmooth();
});

app.whenReady().then(() => {
  if (!gotSingleInstanceLock) return;
  if (process.platform === 'win32') app.setAppUserModelId('com.studyflow.widget');

  resolveDataStorage();
  createWindow();
  createTray();
  // Course-Safe default: only spawn Windows PowerShell audio bridge if user explicitly enabled it.
  if (pcAudioBridgeEnabled && !isLaunchedAtStartup && viewMode !== 'clock') {
    startWindowsBridge();
  }

  const savedInit = readData() || {};
  const initHotkeys = resolveEffectiveHotkeys(savedInit.settings || {});
  applyCustomHotkeys(initHotkeys);
  if (Number(savedInit?.settings?.hotkeysVersion || 0) < 7) {
    scheduleSave({
      settings: {
        ...(savedInit.settings || {}),
        hotkeys: initHotkeys,
        hotkeysVersion: 7,
      },
    });
  }

  // Installed Setup builds enable Windows Startup (tray-only) automatically on first run;
  // also migrate existing startup entries to pass --startup so boot stays quietly in System Tray.
  if (app.isPackaged) {
    if (!isPortableStorage && savedInit?.settings?.startupInitialized !== true) {
      setOpenAtLoginSafe(true);
    } else if (getOpenAtLoginStatus() && !hasSilentStartupEntry()) {
      setOpenAtLoginSafe(true);
    }
  }

  function broadcastShelvesSync(shelves, activeShelfId, senderId = -1) {
    const payload = { shelves, activeShelfId };
    for (const win of [mainWindow, shelfWindow]) {
      if (win && !win.isDestroyed() && win.webContents.id !== senderId) {
        win.webContents.send('shelves-synced', payload);
      }
    }
  }

  // Independent Pop-Out Windows IPC
  ipcMain.handle('open-shelf-window', () => {
    openPopoutWindow('shelf', {});
    return { ok: true };
  });
  ipcMain.handle('open-calc-window', (_e, opts) => {
    openPopoutWindow('calc', opts || {});
    return { ok: true };
  });
  ipcMain.handle('open-periodic-window', () => {
    openPopoutWindow('periodic', {});
    return { ok: true };
  });
  ipcMain.handle('open-calc-guide', () => {
    openPopoutWindow('calcGuide', {});
    return { ok: true };
  });
  ipcMain.on('open-calc-guide', () => openPopoutWindow('calcGuide', {}));
  ipcMain.on('calc-try-example', (_e, expr) => {
    openPopoutWindow('calc', {});
    const sendTry = () => {
      if (calcWindow && !calcWindow.isDestroyed()) {
        calcWindow.setAlwaysOnTop(true, 'screen-saver');
        calcWindow.show();
        calcWindow.moveTop();
        calcWindow.focus();
        calcWindow.webContents.send('calc-try-example', String(expr || ''));
      }
    };
    if (calcWindow && calcWindow.__ready) sendTry();
    else setTimeout(sendTry, 220);
  });
  ipcMain.on('popout-close-self', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && !win.isDestroyed()) win.close();
  });
  ipcMain.on('popout-resize-self', (event, { width, height }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    const b = win.getBounds();
    const nextW = Math.max(240, Math.round(Number(width) || b.width));
    const nextH = Math.max(120, Math.round(Number(height) || b.height));
    const centerX = b.x + Math.round(b.width / 2);
    const pos = clampToWorkArea(centerX - Math.round(nextW / 2), b.y, nextW, nextH);
    win.setResizable(true);
    win.setBounds({ x: pos.x, y: pos.y, width: nextW, height: nextH });
    win.setResizable(false);
  });

  // Two-Way Live Sync for Study Shelves (Main Hub <-> Quick Shelf Pop-Out)
  ipcMain.handle('shelf-get-state', () => {
    const saved = readData() || {};
    const shelves = Array.isArray(saved.shelves) && saved.shelves.length > 0
      ? saved.shelves
      : JSON.parse(JSON.stringify(DEFAULT_SHELVES_FALLBACK));
    const activeShelfId = saved.activeShelfId || shelves[0].id;
    return { shelves, activeShelfId };
  });
  ipcMain.handle('shelf-save-state', (event, { shelves, activeShelfId }) => {
    if (!Array.isArray(shelves) || shelves.length === 0) return false;
    scheduleSave({ shelves, activeShelfId });
    broadcastShelvesSync(shelves, activeShelfId, event.sender.id);
    return true;
  });

  // Native Shelf Drag-OUT to Windows Explorer / Browser / Apps
  ipcMain.on('start-file-drag', (event, filePath) => {
    if (!filePath || typeof filePath !== 'string' || !fs.existsSync(filePath)) return;
    try {
      if (!cachedDragIcon) cachedDragIcon = createAppIcon(32);
      event.sender.startDrag({ file: filePath, icon: cachedDragIcon });
    } catch (err) {
      console.error('Native startDrag failed:', err);
    }
  });

  // Persistence & App Info
  ipcMain.handle('load-state', () => readData());
  ipcMain.handle('save-state', (event, data) => {
    scheduleSave(data);
    if (data && Array.isArray(data.shelves)) {
      broadcastShelvesSync(data.shelves, data.activeShelfId, event.sender.id);
    }
    return true;
  });
  ipcMain.handle('save-state-sync', (event, data) => {
    const existing = readData() || {};
    writeDataNow({ ...existing, ...data });
    if (data && Array.isArray(data.shelves)) {
      broadcastShelvesSync(data.shelves, data.activeShelfId, event.sender.id);
    }
    return true;
  });

  ipcMain.handle('get-app-info', () => {
    const openAtLogin = getOpenAtLoginStatus();
    const windowVisible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized());
    return {
      version: app.getVersion(),
      isPortable: isPortableStorage,
      dataDir,
      capturesDir,
      exportsDir,
      viewMode,
      islandScale,
      clockScale,
      alwaysOnTop: isAlwaysOnTop,
      openAtLogin,
      windowVisible,
      pcAudioBridgeEnabled,
    };
  });

  ipcMain.handle('set-pc-bridge-enabled', (_e, enabled) => {
    pcAudioBridgeEnabled = Boolean(enabled);
    const existing = readData() || {};
    scheduleSave({ settings: { ...(existing.settings || {}), pcAudioBridgeEnabled } });
    if (pcAudioBridgeEnabled) {
      syncBridgePollMode();
      sendBridgeCommand({ type: 'GET_AUDIO' });
    } else {
      stopWindowsBridgeImmediate();
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('pc-bridge-changed', pcAudioBridgeEnabled);
    }
    return { ok: true, enabled: pcAudioBridgeEnabled };
  });

  ipcMain.handle('set-open-at-login', (_e, enabled) => setOpenAtLoginSafe(enabled));

  ipcMain.handle('set-custom-hotkeys', (_e, hotkeys) => applyCustomHotkeys(hotkeys));
  ipcMain.on('open-data-folder', () => { if (dataDir) shell.openPath(dataDir); });
  ipcMain.on('open-captures-folder', () => { if (capturesDir) shell.openPath(capturesDir); });

  // Window & View Modes
  ipcMain.on('set-always-on-top', (_e, flag) => {
    isAlwaysOnTop = Boolean(flag);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setAlwaysOnTop(isAlwaysOnTop, isAlwaysOnTop ? 'screen-saver' : 'normal');
    }
    rebuildTrayMenu();
  });

  ipcMain.on('set-opacity', (_e, value) => {
    targetOpacity = Math.max(0.5, Math.min(1, Number(value) || 0.96));
    if (mainWindow && !mainWindow.isDestroyed() && !isTransitioningVisibility && viewMode !== 'clock') {
      mainWindow.setOpacity(targetOpacity);
    }
  });

  ipcMain.on('set-clock-opacity', (_e, value) => {
    clockOpacity = Math.max(0.32, Math.min(1, Number(value) || 0.78));
    if (mainWindow && !mainWindow.isDestroyed() && !isTransitioningVisibility && viewMode === 'clock') {
      mainWindow.setOpacity(clockOpacity);
    }
  });

  ipcMain.on('set-view-mode', (_e, mode) => applyViewModeResize(mode));
  ipcMain.on('set-view-scale', (_e, { mode, scale }) => applyViewScale(mode, scale));
  ipcMain.on('snap-window-corner', (_e, corner) => snapWindowToCorner(corner));
  ipcMain.on('hide-window', () => hideWindowSmooth());
  ipcMain.on('quit-app', () => performCleanQuit());

  ipcMain.on('show-notification', (_e, { title, body }) => {
    if (Notification.isSupported()) {
      new Notification({ title, body, icon: createAppIcon(64) }).show();
    }
  });

  // Clipboard helpers
  ipcMain.handle('read-clipboard-text', () => clipboard.readText() || '');
  ipcMain.handle('write-clipboard-text', (_e, text) => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });

  // Study Shelves (Hold & Drop File Hub + Workspace Launcher + Markdown Export)
  ipcMain.handle('inspect-dropped-paths', (_e, filePaths) => {
    if (!Array.isArray(filePaths)) return [];
    const results = [];
    for (const fp of filePaths) {
      if (!fp || typeof fp !== 'string') continue;
      try {
        const st = fs.statSync(fp);
        const isDir = st.isDirectory();
        const ext = isDir ? 'FOLDER' : (path.extname(fp).replace('.', '').toUpperCase() || 'FILE');
        results.push({
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind: isDir ? 'folder' : 'file',
          name: path.basename(fp),
          ext,
          filePath: fp,
          size: isDir ? 0 : st.size,
          addedAt: Date.now(),
        });
      } catch {}
    }
    return results;
  });

  ipcMain.handle('pick-shelf-files', async (event) => {
    const callerWin = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    if (!callerWin || callerWin.isDestroyed()) return [];
    const wasTop = callerWin.isAlwaysOnTop();
    if (wasTop) callerWin.setAlwaysOnTop(false);
    try {
      const res = await dialog.showOpenDialog(callerWin, {
        title: 'Add Study Files to Shelf',
        properties: ['openFile', 'multiSelections'],
      });
      if (res.canceled || !res.filePaths?.length) return [];
      return res.filePaths.map((fp) => {
        let size = 0;
        try { size = fs.statSync(fp).size; } catch {}
        return {
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind: 'file',
          name: path.basename(fp),
          ext: path.extname(fp).replace('.', '').toUpperCase() || 'FILE',
          filePath: fp,
          size,
          addedAt: Date.now(),
        };
      });
    } finally {
      if (wasTop && !callerWin.isDestroyed()) callerWin.setAlwaysOnTop(true, 'screen-saver');
    }
  });

  ipcMain.handle('pick-shelf-folder', async (event) => {
    const callerWin = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    if (!callerWin || callerWin.isDestroyed()) return null;
    const wasTop = callerWin.isAlwaysOnTop();
    if (wasTop) callerWin.setAlwaysOnTop(false);
    try {
      const res = await dialog.showOpenDialog(callerWin, {
        title: 'Pin Study Folder to Shelf',
        properties: ['openDirectory'],
      });
      if (res.canceled || !res.filePaths?.length) return null;
      const fp = res.filePaths[0];
      return {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: 'folder',
        name: path.basename(fp) || fp,
        ext: 'FOLDER',
        filePath: fp,
        size: 0,
        addedAt: Date.now(),
      };
    } finally {
      if (wasTop && !callerWin.isDestroyed()) callerWin.setAlwaysOnTop(true, 'screen-saver');
    }
  });

  ipcMain.handle('open-path', async (_e, targetPath) => {
    if (!targetPath || typeof targetPath !== 'string') return { ok: false, error: 'Invalid path' };
    if (!fs.existsSync(targetPath)) return { ok: false, error: 'File or folder no longer exists' };
    const errStr = await shell.openPath(targetPath);
    return { ok: !errStr, error: errStr || '' };
  });

  ipcMain.on('show-in-folder', (_e, targetPath) => {
    if (targetPath && fs.existsSync(targetPath)) shell.showItemInFolder(targetPath);
  });

  ipcMain.handle('open-external-url', async (_e, rawUrl) => {
    try {
      const parsed = new URL(String(rawUrl));
      if (!['http:', 'https:'].includes(parsed.protocol)) return { ok: false, error: 'Unsupported URL' };
      await shell.openExternal(parsed.href);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Invalid URL' };
    }
  });

  ipcMain.handle('launch-shelf-workspace', async (_e, items) => {
    if (!Array.isArray(items) || items.length === 0) return { launched: 0 };
    let launched = 0;
    for (const item of items) {
      if (item.kind === 'url' && item.url) {
        try {
          const parsed = new URL(item.url);
          if (['http:', 'https:'].includes(parsed.protocol)) {
            await shell.openExternal(parsed.href);
            launched++;
          }
        } catch {}
      } else if ((item.kind === 'file' || item.kind === 'folder') && item.filePath && fs.existsSync(item.filePath)) {
        const err = await shell.openPath(item.filePath);
        if (!err) launched++;
      }
      await new Promise((r) => setTimeout(r, 120));
    }
    return { launched };
  });

  ipcMain.handle('export-shelf-markdown', async (_e, shelf) => {
    if (!shelf || !shelf.name) return { ok: false, error: 'Invalid shelf' };
    try {
      const safeName = shelf.name.replace(/[<>:"/\\|?*]+/g, '-').trim() || 'Study-Shelf';
      const stamp = new Date().toISOString().slice(0, 10);
      const bundleDir = path.join(exportsDir, `${safeName}-${stamp}`);
      const imgDir = path.join(bundleDir, 'images');
      fs.mkdirSync(bundleDir, { recursive: true });

      const lines = [
        `# ${shelf.name}`,
        `_Exported from StudyFlow on ${new Date().toLocaleString()}_`,
        '',
      ];

      const imgExts = new Set(['PNG', 'JPG', 'JPEG', 'WEBP', 'GIF', 'BMP']);
      for (const item of shelf.items || []) {
        if (item.kind === 'snippet') {
          lines.push(`## ${item.name || 'Note Snippet'}`, '', item.content || '', '');
        } else if (item.kind === 'url') {
          lines.push(`- **Link**: [${item.name || item.url}](${item.url})`);
        } else if (item.filePath) {
          if (imgExts.has((item.ext || '').toUpperCase()) && fs.existsSync(item.filePath)) {
            fs.mkdirSync(imgDir, { recursive: true });
            const destImg = path.join(imgDir, path.basename(item.filePath));
            try { fs.copyFileSync(item.filePath, destImg); } catch {}
            lines.push(`### ${item.name}`, '', `![${item.name}](./images/${encodeURIComponent(path.basename(item.filePath))})`, '');
          } else {
            lines.push(`- **${item.kind === 'folder' ? 'Folder' : 'File'}**: \`${item.name}\` — \`${item.filePath}\``);
          }
        }
      }

      const mdPath = path.join(bundleDir, `${safeName}.md`);
      fs.writeFileSync(mdPath, lines.join('\n'), 'utf8');
      shell.showItemInFolder(mdPath);
      return { ok: true, mdPath };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  // Local Audio Files
  ipcMain.handle('select-audio-files', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return [];
    const wasTop = isAlwaysOnTop;
    if (wasTop) mainWindow.setAlwaysOnTop(false);
    try {
      const res = await dialog.showOpenDialog(mainWindow, {
        title: 'Choose Study Audio Files',
        properties: ['openFile', 'multiSelections'],
        filters: [
          { name: 'Audio Files', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'opus', 'webm'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      });
      if (res.canceled || !res.filePaths?.length) return [];
      return res.filePaths.map((fp) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: path.basename(fp, path.extname(fp)),
        ext: path.extname(fp).replace('.', '').toUpperCase(),
        filePath: fp,
        fileUrl: pathToFileURL(fp).href,
      }));
    } finally {
      if (wasTop && mainWindow && !mainWindow.isDestroyed()) mainWindow.setAlwaysOnTop(true, 'screen-saver');
    }
  });

  function scanAudioFolderSync(folderPath) {
    if (!folderPath || typeof folderPath !== 'string' || !fs.existsSync(folderPath)) return [];
    try {
      const st = fs.statSync(folderPath);
      if (!st.isDirectory()) return [];
      const entries = fs.readdirSync(folderPath, { withFileTypes: true });
      return entries
        .filter((ent) => ent.isFile() && AUDIO_EXTS.has(path.extname(ent.name).toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
        .slice(0, 500)
        .map((ent) => {
          const fp = path.join(folderPath, ent.name);
          const ext = path.extname(ent.name).replace('.', '').toUpperCase();
          return {
            id: `f-${Buffer.from(fp).toString('base64').slice(0, 20)}`,
            name: path.basename(ent.name, path.extname(ent.name)),
            ext,
            filePath: fp,
            fileUrl: pathToFileURL(fp).href,
          };
        });
    } catch {
      return [];
    }
  }

  ipcMain.handle('pick-audio-folder', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return null;
    const wasTop = isAlwaysOnTop;
    if (wasTop) mainWindow.setAlwaysOnTop(false);
    try {
      const res = await dialog.showOpenDialog(mainWindow, {
        title: 'Link Audio Folder as Shelf Group',
        properties: ['openDirectory'],
      });
      if (res.canceled || !res.filePaths?.length) return null;
      const folderPath = res.filePaths[0];
      const tracks = scanAudioFolderSync(folderPath);
      return {
        folderPath,
        folderName: path.basename(folderPath) || folderPath,
        tracks,
      };
    } finally {
      if (wasTop && mainWindow && !mainWindow.isDestroyed()) mainWindow.setAlwaysOnTop(true, 'screen-saver');
    }
  });

  ipcMain.handle('scan-audio-folder', (_e, folderPath) => {
    const tracks = scanAudioFolderSync(folderPath);
    return { ok: Boolean(folderPath && fs.existsSync(folderPath)), folderPath, tracks };
  });

  ipcMain.handle('validate-audio-files', (_e, tracks) => {
    if (!Array.isArray(tracks)) return [];
    return tracks
      .filter((t) => t && typeof t.filePath === 'string' && fs.existsSync(t.filePath))
      .map((t) => ({ ...t, fileUrl: pathToFileURL(t.filePath).href }));
  });

  // Instant Screen Whiteboard IPC (with Screen Interact / Pass-Through Mode)
  ipcMain.handle('open-screen-overlay', () => openScreenOverlay());

  ipcMain.on('overlay-close', () => hideOverlayClean());

  ipcMain.on('overlay-set-interact', (_e, enabled) => setOverlayInteractMode(Boolean(enabled)));

  ipcMain.on('overlay-set-rects', (_e, rects) => {
    if (Array.isArray(rects)) overlayInteractiveRects = rects;
  });

  ipcMain.on('overlay-set-prefs', (_e, prefs) => {
    const existing = readData() || {};
    const next = { ...(existing.settings || {}) };
    if (prefs && ['transparent', 'white', 'dark'].includes(prefs.boardMode)) next.whiteboardMode = prefs.boardMode;
    if (prefs && typeof prefs.boardGrid === 'boolean') next.whiteboardGrid = prefs.boardGrid;
    scheduleSave({ settings: next });
  });

  ipcMain.handle('overlay-save-annotation', (_e, { dataUrl, copyToClipboard = true }) => {
    try {
      const base64 = String(dataUrl || '').replace(/^data:image\/png;base64,/, '');
      const buf = Buffer.from(base64, 'base64');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filePath = path.join(capturesDir, `StudyFlow-Board-${stamp}.png`);
      fs.writeFileSync(filePath, buf);
      if (copyToClipboard) clipboard.writeImage(nativeImage.createFromBuffer(buf));
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('whiteboard-saved', { filePath, name: path.basename(filePath) });
      }
      if (Notification.isSupported()) {
        new Notification({ title: 'Whiteboard saved & copied', body: path.basename(filePath), icon: createAppIcon(64) }).show();
      }
      hideOverlayClean();
      return { ok: true, filePath };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.on('timer-state-changed', (_e, info) => {
    const running = Boolean(info?.running);
    if (running !== isTimerRunning) {
      isTimerRunning = running;
      syncMainBackgroundThrottling();
      rebuildTrayMenu();
    }
  });

  // Windows Media & Audio Mixer Bridge IPC
  ipcMain.on('media-command', (_e, payload) => {
    if (typeof payload === 'string') sendBridgeCommand({ type: 'MEDIA_CMD', action: payload });
    else if (payload && typeof payload === 'object') sendBridgeCommand({ type: 'MEDIA_CMD', ...payload });
  });

  ipcMain.on('media-select-session', (_e, sessionId) => {
    sendBridgeCommand({ type: 'MEDIA_SELECT', sessionId: String(sessionId || '') });
  });

  ipcMain.on('audio-refresh', () => {
    if (pcAudioBridgeEnabled && mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
      sendBridgeCommand({ type: 'GET_AUDIO' });
    }
  });

  ipcMain.on('audio-set-master-volume', (_e, volume) => {
    sendBridgeCommand({ type: 'SET_MASTER_VOLUME', volume: Math.max(0, Math.min(100, Math.round(Number(volume) || 0))) });
  });

  ipcMain.on('audio-set-master-mute', (_e, muted) => {
    sendBridgeCommand({ type: 'SET_MASTER_MUTE', muted: Boolean(muted) });
  });

  ipcMain.on('audio-set-app-volume', (_e, { pid, processName, volume }) => {
    sendBridgeCommand({
      type: 'SET_APP_VOLUME',
      pid: Number(pid) || 0,
      processName: String(processName || ''),
      volume: Math.max(0, Math.min(100, Math.round(Number(volume) || 0))),
    });
  });

  ipcMain.on('audio-set-app-mute', (_e, { pid, processName, muted }) => {
    sendBridgeCommand({
      type: 'SET_APP_MUTE',
      pid: Number(pid) || 0,
      processName: String(processName || ''),
      muted: Boolean(muted),
    });
  });
});

app.on('before-quit', (e) => {
  if (!isQuitting) {
    e.preventDefault();
    performCleanQuit();
  }
});
