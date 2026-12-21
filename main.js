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
  expanded: { width: 468, height: 744 },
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

const STARTUP_ARGS = ['--startup'];
const isLaunchedAtStartup = process.argv.includes('--startup') || process.argv.includes('--hidden');

// Single-instance guard prevents JSON lock contention & duplicate global hotkeys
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
let spotlightWindow = null;
let notesWindow = null;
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
let perfMode = false;
let isQuitting = false;
let isTransitioningVisibility = false;
let isTimerRunning = false;
let pcAudioBridgeEnabled = false;
let targetOpacity = 0.96;
let clockOpacity = 0.78;

// Hardened single persistent NDJSON bridge worker
let bridgeWorker = null;
let bridgeReady = false;
let bridgePollMode = 'idle';
let bridgeRestartCount = 0;
let bridgeDisabledByCrash = false;
let bridgeIdleTimer = null;
let bridgeReqSeq = 1;
const bridgePending = new Map();
const BRIDGE_MAX_RESTARTS = 3;
const BRIDGE_IDLE_SHUTDOWN_MS = 2 * 60 * 1000;
let shutdownAckResolve = null;

const popoutHibernateTimers = new Map();
let overlayHibernateTimer = null;
const POPOUT_IDLE_DESTROY_MS = 4 * 60 * 1000;
let cachedDragIcon = null;

const DEFAULT_HOTKEYS = {
  shelf: 'CommandOrControl+Shift+1',
  calc: 'CommandOrControl+Shift+2',
  periodic: 'CommandOrControl+Shift+3',
  whiteboard: 'CommandOrControl+Shift+4',
  island: 'CommandOrControl+Shift+5',
  clock: 'CommandOrControl+Shift+6',
  notes: 'CommandOrControl+Shift+7',
  spotlight: 'CommandOrControl+Shift+Space',
};
let lastHotkeyStatus = {};
let lastAppliedHotkeys = { ...DEFAULT_HOTKEYS };

const DEFAULT_SHELVES_FALLBACK = [
  { id: 'shelf-physics', name: 'Physics', color: '#38bdf8', items: [] },
  { id: 'shelf-hardware', name: 'Hardware / ESP32', color: '#34d399', items: [] },
  { id: 'shelf-research', name: 'Research & Poster', color: '#c084fc', items: [] },
];

const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac', '.opus', '.webm']);

// Portable vs Installed storage
let dataDir = '';
let dataFilePath = '';
let sessionsFilePath = '';
let capturesDir = '';
let exportsDir = '';
let shelfAssetsDir = '';
let isPortableStorage = false;
let cachedState = null;
let cachedSessions = null;
let saveDebounceTimer = null;

// =========================================================
// CRASH-SAFE ATOMIC PERSISTENCE & 3-COPY ROLLING BACKUPS
// =========================================================
function sleepSync(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // Tiny bounded backoff for transient Windows AV/indexer EPERM/EBUSY rename locks
  }
}

function rotateBackups(filePath, maxCopies = 3) {
  try {
    if (!fs.existsSync(filePath)) return;
    // Validate current file before rotating it into .bak.1 so bad bytes never overwrite good backups
    try {
      JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
      return;
    }
    for (let i = maxCopies; i >= 2; i--) {
      const prev = `${filePath}.bak.${i - 1}`;
      const next = `${filePath}.bak.${i}`;
      if (fs.existsSync(prev)) {
        try { fs.copyFileSync(prev, next); } catch {}
      }
    }
    try { fs.copyFileSync(filePath, `${filePath}.bak.1`); } catch {}
  } catch {}
}

function atomicWriteJson(filePath, data, opts = {}) {
  if (!filePath) return false;
  const rotate = opts.rotateBackups !== false;
  const json = JSON.stringify(data, null, 2);
  const tmpPath = `${filePath}.tmp`;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    if (rotate) rotateBackups(filePath, 3);

    const fd = fs.openSync(tmpPath, 'w');
    try {
      fs.writeFileSync(fd, json, 'utf8');
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }

    const backoffs = [30, 55, 80];
    let lastErr = null;
    for (let attempt = 0; attempt <= backoffs.length; attempt++) {
      try {
        fs.renameSync(tmpPath, filePath);
        return true;
      } catch (err) {
        lastErr = err;
        if (err && (err.code === 'EPERM' || err.code === 'EBUSY' || err.code === 'EACCES') && attempt < backoffs.length) {
          sleepSync(backoffs[attempt]);
          continue;
        }
        break;
      }
    }
    // Clean up failed temp file and try direct write as last resort
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch {}
    if (lastErr) {
      fs.writeFileSync(filePath, json, 'utf8');
      return true;
    }
    return false;
  } catch (err) {
    console.error('Atomic write failed:', filePath, err.message);
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch {}
    return false;
  }
}

function readJsonWithRecovery(filePath, fallback = null) {
  if (!filePath) return fallback;
  const candidates = [filePath, `${filePath}.bak.1`, `${filePath}.bak.2`, `${filePath}.bak.3`];
  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    try {
      if (!fs.existsSync(cand)) continue;
      const parsed = JSON.parse(fs.readFileSync(cand, 'utf8'));
      if (i > 0) {
        console.warn(`[StudyFlow] Recovered ${path.basename(filePath)} from backup ${path.basename(cand)}`);
        atomicWriteJson(filePath, parsed, { rotateBackups: false });
      }
      return parsed;
    } catch {
      // Try next backup copy
    }
  }
  return fallback;
}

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
      sessionsFilePath = path.join(dataDir, 'study-sessions.json');
      capturesDir = path.join(dataDir, 'Captures');
      exportsDir = path.join(dataDir, 'Exports');
      shelfAssetsDir = path.join(dataDir, 'Shelf-Assets');
      fs.mkdirSync(capturesDir, { recursive: true });
      fs.mkdirSync(exportsDir, { recursive: true });
      fs.mkdirSync(shelfAssetsDir, { recursive: true });
      isPortableStorage = cand.portable;
      break;
    } catch {
      // Fall back to userData if read-only
    }
  }

  // Backward-compatible migration from AppData if portable folder is empty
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
  cachedState = readJsonWithRecovery(dataFilePath, null);
  return cachedState;
}

function writeDataNow(data) {
  cachedState = data;
  atomicWriteJson(dataFilePath, data, { rotateBackups: true });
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
  if (cachedState) writeDataNow(cachedState);
}

function loadStudySessions() {
  if (Array.isArray(cachedSessions)) return cachedSessions;
  const parsed = readJsonWithRecovery(sessionsFilePath, []);
  cachedSessions = Array.isArray(parsed) ? parsed : [];
  return cachedSessions;
}

function appendStudySession(session) {
  if (!session || typeof session !== 'object') return loadStudySessions();
  const list = loadStudySessions();
  const durSec = Math.max(1, Math.round(Number(session.durationSec) || 0));
  const entry = {
    id: String(session.id || `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    mode: session.mode === 'stopwatch' ? 'stopwatch' : 'pomodoro',
    subject: String(session.subject || 'General').slice(0, 64),
    label: String(session.label || '').slice(0, 120),
    durationSec: durSec,
    endedAt: Number(session.endedAt) || Date.now(),
    date: String(session.date || new Date(Number(session.endedAt) || Date.now()).toISOString().slice(0, 10)),
  };
  list.push(entry);
  if (list.length > 5000) list.splice(0, list.length - 5000);
  cachedSessions = list;
  atomicWriteJson(sessionsFilePath, list, { rotateBackups: true });
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('study-sessions-updated', list);
  }
  return list;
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

// =========================================================
// MULTI-MONITOR / HIGH-DPI BOUNDS CLAMPING & FAILSAFE
// =========================================================
function clampBoundsToVisibleDisplay(bounds) {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay() || displays[0];
  const rawW = Math.max(120, Math.round(Number(bounds?.width) || 320));
  const rawH = Math.max(80, Math.round(Number(bounds?.height) || 200));
  const rawX = Number.isFinite(Number(bounds?.x)) ? Math.round(Number(bounds.x)) : primary.workArea.x + 24;
  const rawY = Number.isFinite(Number(bounds?.y)) ? Math.round(Number(bounds.y)) : primary.workArea.y + 24;

  // Choose display with largest intersection area; fallback to nearest display
  let bestDisplay = primary;
  let bestArea = 0;
  for (const d of displays) {
    const wa = d.workArea;
    const ix = Math.max(0, Math.min(rawX + rawW, wa.x + wa.width) - Math.max(rawX, wa.x));
    const iy = Math.max(0, Math.min(rawY + rawH, wa.y + wa.height) - Math.max(rawY, wa.y));
    const area = ix * iy;
    if (area > bestArea) {
      bestArea = area;
      bestDisplay = d;
    }
  }
  if (bestArea === 0) {
    bestDisplay = screen.getDisplayNearestPoint({ x: rawX + Math.round(rawW / 2), y: rawY + Math.round(rawH / 2) }) || primary;
  }

  const area = bestDisplay.workArea;
  const width = Math.min(rawW, Math.max(120, area.width - 12));
  const height = Math.min(rawH, Math.max(80, area.height - 12));
  const x = Math.max(area.x, Math.min(rawX, area.x + area.width - width));
  const y = Math.max(area.y, Math.min(rawY, area.y + area.height - height));
  return { x, y, width, height };
}

function clampToWorkArea(x, y, width, height) {
  const b = clampBoundsToVisibleDisplay({ x, y, width, height });
  return { x: b.x, y: b.y };
}

function reclampAllVisibleWindows() {
  const wins = [mainWindow, shelfWindow, calcWindow, calcGuideWindow, periodicWindow, spotlightWindow, notesWindow];
  for (const w of wins) {
    if (!w || w.isDestroyed() || !w.isVisible()) continue;
    const cur = w.getBounds();
    const next = clampBoundsToVisibleDisplay(cur);
    if (next.x !== cur.x || next.y !== cur.y || next.width !== cur.width || next.height !== cur.height) {
      const wasResizable = w.isResizable();
      w.setResizable(true);
      w.setBounds(next);
      w.setResizable(wasResizable);
    }
  }
}

function resetAllWindowPositions() {
  const primary = screen.getPrimaryDisplay().workArea;
  const existing = readData() || {};
  const size = getScaledViewSize(viewMode);
  const cx = primary.x + Math.round((primary.width - size.width) / 2);
  const cy = primary.y + Math.max(12, Math.round((primary.height - size.height) * (viewMode === 'compact' ? 0.04 : 0.14)));

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setResizable(true);
    mainWindow.setBounds({ x: cx, y: cy, width: size.width, height: size.height });
    mainWindow.setResizable(false);
    showWindowSmooth();
  }
  scheduleSave({
    windowPos: { x: cx, y: cy },
    windowPosExpanded: null,
    windowPosCompact: null,
    windowPosClock: null,
    settings: { ...(existing.settings || {}), clockCorner: 'top-right' },
  });
  for (const kind of ['shelf', 'calc', 'calcGuide', 'periodic', 'spotlight', 'notes']) {
    const w = getPopoutRef(kind);
    if (w && !w.isDestroyed() && w.isVisible()) positionPopout(w, kind, true);
  }
}

function getEffectiveTargetOpacity() {
  return viewMode === 'clock' ? clockOpacity : targetOpacity;
}

function animateWindowOpacity(from, to, durationMs, onDone) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    if (onDone) onDone();
    return;
  }
  if (perfMode) {
    mainWindow.setOpacity(Math.max(0, Math.min(1, to)));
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
  try { mainWindow.webContents.setBackgroundThrottling(!needActive); } catch {}
}

// =========================================================
// HARDENED SINGLE PERSISTENT NDJSON POWERSHELL BRIDGE
// =========================================================
function emitBridgeStatus(extra = {}) {
  const status = {
    enabled: pcAudioBridgeEnabled,
    running: Boolean(bridgeWorker),
    ready: bridgeReady,
    disabledByCrash: bridgeDisabledByCrash,
    restarts: bridgeRestartCount,
    ...extra,
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('bridge-status-changed', status);
  }
  return status;
}

function cancelBridgeIdleShutdown() {
  if (bridgeIdleTimer) {
    clearTimeout(bridgeIdleTimer);
    bridgeIdleTimer = null;
  }
}

function rejectAllBridgePending(reason) {
  for (const [id, entry] of bridgePending.entries()) {
    clearTimeout(entry.timer);
    entry.resolve({ ok: false, error: reason || 'Bridge stopped' });
    bridgePending.delete(id);
  }
}

function killWorkerTree(worker) {
  if (!worker) return;
  const pid = worker.pid;
  try { worker.kill(); } catch {}
  if (process.platform === 'win32' && pid) {
    try {
      spawn('taskkill.exe', ['/PID', String(pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
    } catch {}
  }
}

function scheduleBridgeIdleShutdown() {
  cancelBridgeIdleShutdown();
  if (!bridgeWorker) return;
  bridgeIdleTimer = setTimeout(() => {
    bridgeIdleTimer = null;
    if (!bridgeWorker || isQuitting) return;
    if (bridgePending.size > 0) return;
    const visible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized());
    if (pcAudioBridgeEnabled && visible && viewMode !== 'clock') return;
    stopWindowsBridgeImmediate();
  }, BRIDGE_IDLE_SHUTDOWN_MS);
}

function syncBridgePollMode() {
  if (process.platform !== 'win32') return;
  if (!pcAudioBridgeEnabled) {
    if (bridgeWorker) {
      sendBridgeCommand({ cmd: 'SET_POLL_MODE', payload: { mode: 'idle', mediaEnabled: false } });
      scheduleBridgeIdleShutdown();
    }
    return;
  }
  if (bridgeDisabledByCrash) return;
  const visible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized());
  const needsLiveMedia = visible && viewMode !== 'clock';
  if (needsLiveMedia) {
    cancelBridgeIdleShutdown();
    if (!bridgeWorker) startWindowsBridge();
    bridgePollMode = 'active';
    sendBridgeCommand({ cmd: 'SET_POLL_MODE', payload: { mode: 'active', mediaEnabled: true } });
  } else if (bridgeWorker) {
    bridgePollMode = 'idle';
    sendBridgeCommand({ cmd: 'SET_POLL_MODE', payload: { mode: 'idle', mediaEnabled: false } });
    scheduleBridgeIdleShutdown();
  }
}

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
  bridgePollMode = 'idle';
  bridgeReady = false;
  const worker = bridgeWorker;
  if (!worker) {
    emitBridgeStatus();
    return;
  }
  bridgeWorker = null;
  rejectAllBridgePending('Bridge stopped');
  try {
    if (worker.stdin && worker.stdin.writable) {
      worker.stdin.write(`${JSON.stringify({ id: '', cmd: 'SHUTDOWN', payload: {} })}\n`);
      worker.stdin.end();
    }
  } catch {}
  setTimeout(() => killWorkerTree(worker), 450);
  emitBridgeStatus();
}

function startWindowsBridge() {
  if (process.platform !== 'win32') return false;
  if (bridgeWorker) return true;
  if (!pcAudioBridgeEnabled || bridgeDisabledByCrash) return false;

  let scriptPath;
  try {
    scriptPath = resolveBridgeScriptPath();
  } catch (err) {
    console.error('Could not locate windows-bridge.ps1:', err);
    return false;
  }

  try {
    bridgeWorker = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', scriptPath],
      {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        env: { ...process.env, STUDYFLOW_SELF_PID: String(process.pid) },
      }
    );
  } catch (err) {
    console.error('Failed to spawn PowerShell bridge:', err);
    bridgeWorker = null;
    emitBridgeStatus();
    return false;
  }

  bridgeReady = false;
  const spawnedWorker = bridgeWorker;
  let stdoutBuffer = '';

  spawnedWorker.stdout.on('data', (chunk) => {
    stdoutBuffer += chunk.toString('utf8');
    const lines = stdoutBuffer.split(/\r?\n/);
    stdoutBuffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { continue; }

      if (msg.type === 'BRIDGE_READY') {
        bridgeReady = true;
        bridgeRestartCount = 0;
        const visible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized());
        const mediaOn = pcAudioBridgeEnabled && visible && viewMode !== 'clock';
        bridgePollMode = mediaOn ? 'active' : 'idle';
        sendBridgeCommand({ cmd: 'SET_POLL_MODE', payload: { mode: bridgePollMode, mediaEnabled: mediaOn } });
        emitBridgeStatus();
        continue;
      }

      if (msg.type === 'SHUTDOWN_OK') {
        if (shutdownAckResolve) { shutdownAckResolve(); shutdownAckResolve = null; }
        continue;
      }

      // NDJSON request-response ack
      if (typeof msg.id === 'string' && msg.id && bridgePending.has(msg.id)) {
        const entry = bridgePending.get(msg.id);
        bridgePending.delete(msg.id);
        clearTimeout(entry.timer);
        entry.resolve({ ok: Boolean(msg.ok), data: msg.data, error: msg.error || '' });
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

  spawnedWorker.stderr.on('data', (chunk) => {
    const errText = chunk.toString('utf8').trim();
    if (errText) console.error('[Bridge stderr]', errText);
  });

  spawnedWorker.on('exit', () => {
    if (bridgeWorker === spawnedWorker) {
      bridgeWorker = null;
      bridgeReady = false;
      bridgePollMode = 'idle';
    }
    rejectAllBridgePending('Bridge exited');
    if (shutdownAckResolve) { shutdownAckResolve(); shutdownAckResolve = null; }

    const stillNeeds = Boolean(pcAudioBridgeEnabled && mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && viewMode !== 'clock');
    if (!isQuitting && stillNeeds) {
      if (bridgeRestartCount < BRIDGE_MAX_RESTARTS) {
        bridgeRestartCount++;
        const backoffMs = Math.min(8000, 900 * Math.pow(2, bridgeRestartCount - 1));
        setTimeout(() => { if (!isQuitting && pcAudioBridgeEnabled) startWindowsBridge(); }, backoffMs);
      } else {
        bridgeDisabledByCrash = true;
      }
    }
    emitBridgeStatus();
  });

  emitBridgeStatus();
  return true;
}

function sendBridgeCommand(payload) {
  if (!pcAudioBridgeEnabled) return false;
  if (!bridgeWorker && payload?.cmd !== 'SHUTDOWN' && payload?.type !== 'SHUTDOWN') {
    cancelBridgeIdleShutdown();
    if (!startWindowsBridge()) return false;
  }
  if (bridgeWorker && bridgeWorker.stdin && bridgeWorker.stdin.writable) {
    try {
      const normalized = payload.cmd
        ? { id: payload.id || '', cmd: payload.cmd, payload: payload.payload || {} }
        : { id: payload.id || '', cmd: payload.type, payload };
      bridgeWorker.stdin.write(`${JSON.stringify(normalized)}\n`);
      return true;
    } catch (err) {
      console.error('Bridge write failed:', err);
    }
  }
  return false;
}

function sendBridgeRequest(cmd, payload = {}, timeoutMs = 3500) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve({ ok: false, error: 'Windows only' });
    if (!bridgeWorker && !startWindowsBridge()) {
      return resolve({ ok: false, error: 'Windows bridge unavailable' });
    }
    const id = `r-${bridgeReqSeq++}`;
    const timer = setTimeout(() => {
      if (bridgePending.has(id)) {
        bridgePending.delete(id);
        resolve({ ok: false, error: `Bridge timeout (${cmd})` });
      }
    }, Math.max(400, timeoutMs));
    bridgePending.set(id, { resolve, timer });
    const ok = sendBridgeCommand({ id, cmd, payload });
    if (!ok) {
      clearTimeout(timer);
      bridgePending.delete(id);
      resolve({ ok: false, error: 'Bridge write failed' });
    }
  });
}

// =========================================================
// MAIN WINDOW VISIBILITY, MODES & SCALING
// =========================================================
function showWindowSmooth() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const bounds = mainWindow.getBounds();
  const clamped = clampBoundsToVisibleDisplay(bounds);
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
  animateWindowOpacity(mainWindow.getOpacity(), 0, perfMode ? 0 : 140, () => {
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

  if (corner === 'top-left') { x = area.x + pad; y = area.y + pad; }
  else if (corner === 'bottom-left') { x = area.x + pad; y = area.y + area.height - bounds.height - pad; }
  else if (corner === 'bottom-right') { x = area.x + area.width - bounds.width - pad; y = area.y + area.height - bounds.height - pad; }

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
  if (mode === 'compact') return { width: Math.round(base.width * islandScale), height: Math.round(base.height * islandScale) };
  if (mode === 'clock') return { width: Math.round(base.width * clockScale), height: Math.round(base.height * clockScale) };
  return { ...base };
}

function applyViewScale(mode, rawScale) {
  if (mode !== 'compact' && mode !== 'clock') return;
  const nextScale = clampScale(mode, rawScale);
  if (mode === 'compact') islandScale = nextScale;
  else clockScale = nextScale;

  const saved = readData() || {};
  scheduleSave({ settings: { ...(saved.settings || {}), islandScale, clockScale } });

  if (!mainWindow || mainWindow.isDestroyed() || viewMode !== mode) return;
  const target = getScaledViewSize(mode);
  const prev = mainWindow.getBounds();
  let nextX = prev.x;
  let nextY = prev.y;

  if (mode === 'compact') {
    nextX = prev.x + Math.round(prev.width / 2) - Math.round(target.width / 2);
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
    pos = clampToWorkArea(centerX - Math.round(target.width / 2), prevBounds.y, target.width, target.height);
  }

  mainWindow.setResizable(true);
  mainWindow.setBounds({ x: pos.x, y: pos.y, width: target.width, height: target.height });
  mainWindow.setResizable(false);
  if (!isTransitioningVisibility) mainWindow.setOpacity(getEffectiveTargetOpacity());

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
  if (!wasVisible && modeChanged) setTimeout(() => showWindowSmooth(), 35);
  else showWindowSmooth();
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
  perfMode = settings.perfMode === true;

  const startPref = settings.startMode || 'last';
  if (['expanded', 'compact', 'clock'].includes(startPref)) viewMode = startPref;
  else if (['expanded', 'compact', 'clock'].includes(settings.lastViewMode)) viewMode = settings.lastViewMode;
  else viewMode = 'compact';

  const primary = screen.getPrimaryDisplay().workArea;
  const initSize = getScaledViewSize(viewMode);
  const defaultX = viewMode === 'clock'
    ? primary.x + primary.width - initSize.width - 12
    : primary.x + Math.round((primary.width - initSize.width) / 2);
  const defaultY = primary.y + 10;

  const savedPos = saved[getPosKeyForMode(viewMode)] || saved.windowPos;
  const startX = typeof savedPos?.x === 'number' ? savedPos.x : defaultX;
  const startY = typeof savedPos?.y === 'number' ? savedPos.y : defaultY;
  const clamped = clampBoundsToVisibleDisplay({ x: startX, y: startY, width: initSize.width, height: initSize.height });

  mainWindow = new BrowserWindow({
    width: clamped.width,
    height: clamped.height,
    x: clamped.x,
    y: clamped.y,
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
// INDEPENDENT FLOATING POP-OUT WINDOWS
// =========================================================
function getPopoutRef(kind) {
  if (kind === 'calc') return calcWindow;
  if (kind === 'calcGuide') return calcGuideWindow;
  if (kind === 'periodic') return periodicWindow;
  if (kind === 'shelf') return shelfWindow;
  if (kind === 'spotlight') return spotlightWindow;
  if (kind === 'notes') return notesWindow;
  return null;
}

function setPopoutRef(kind, win) {
  if (kind === 'calc') calcWindow = win;
  else if (kind === 'calcGuide') calcGuideWindow = win;
  else if (kind === 'periodic') periodicWindow = win;
  else if (kind === 'shelf') shelfWindow = win;
  else if (kind === 'spotlight') spotlightWindow = win;
  else if (kind === 'notes') notesWindow = win;
}

function getActiveTheme() {
  return readData()?.settings?.theme || 'obsidian';
}

function getPopoutPrefs() {
  return { theme: getActiveTheme(), perfMode };
}

function broadcastPopoutPrefs() {
  const prefs = getPopoutPrefs();
  for (const kind of ['shelf', 'calc', 'calcGuide', 'periodic', 'spotlight', 'notes']) {
    const w = getPopoutRef(kind);
    if (w && !w.isDestroyed()) {
      w.webContents.send('popout-theme', prefs.theme);
      w.webContents.send('popout-prefs', prefs);
    }
  }
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('overlay-prefs', prefs);
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('perf-mode-changed', perfMode);
  }
}

const POPOUT_SPECS = {
  shelf: { file: 'shelf-window.html', width: 404, height: 420, minWidth: 320, minHeight: 300, topRatio: 0.22 },
  calc: { file: 'calc-window.html', width: 520, height: 224, minWidth: 420, minHeight: 196, topRatio: 0.14 },
  calcGuide: { file: 'calc-guide.html', width: 760, height: 590, minWidth: 560, minHeight: 420, topRatio: 0.5 },
  periodic: { file: 'periodic-window.html', width: 656, height: 500, minWidth: 620, minHeight: 470, topRatio: 0.5 },
  spotlight: { file: 'spotlight-window.html', width: 590, height: 430, minWidth: 480, minHeight: 280, topRatio: 0.18 },
  notes: { file: 'notes-window.html', width: 416, height: 486, minWidth: 340, minHeight: 340, topRatio: 0.2 },
};

function positionPopout(win, kind, forceCenter = false) {
  const spec = POPOUT_SPECS[kind];
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor) || screen.getPrimaryDisplay();
  const area = display.workArea;
  const b = win.getBounds();
  const desiredW = kind === 'calc' && !forceCenter ? (b.width || spec.width) : spec.width;
  const desiredH = kind === 'calc' && !forceCenter ? (b.height || spec.height) : spec.height;
  const w = Math.min(desiredW, area.width - 16);
  const h = Math.min(desiredH, area.height - 16);
  const x = area.x + Math.round((area.width - w) / 2);
  const y = area.y + Math.round((area.height - h) * spec.topRatio);
  const clamped = clampBoundsToVisibleDisplay({ x, y, width: w, height: h });
  const wasResizable = Boolean(spec.resizable);
  win.setResizable(true);
  win.setBounds(clamped);
  win.setResizable(wasResizable);
}

function cancelPopoutHibernation(kind) {
  const t = popoutHibernateTimers.get(kind);
  if (t) { clearTimeout(t); popoutHibernateTimers.delete(kind); }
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
  try {
    win.webContents.send('popout-visibility', { visible: false });
    win.webContents.setBackgroundThrottling(true);
  } catch {}
  schedulePopoutHibernation(kind);
}

function createPopoutWindow(kind, showWhenReady, onReadyCallback = null) {
  cancelPopoutHibernation(kind);
  const spec = POPOUT_SPECS[kind];
  const win = new BrowserWindow({
    width: spec.width,
    height: spec.height,
    minWidth: spec.minWidth,
    minHeight: spec.minHeight,
    show: false,
    frame: false,
    transparent: true,
    resizable: Boolean(spec.resizable),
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
  win.__readyCb = onReadyCallback;
  win.__shownAt = 0;
  setPopoutRef(kind, win);

  win.loadFile(path.join(__dirname, spec.file));
  win.webContents.once('did-finish-load', () => {
    if (win.isDestroyed()) return;
    win.__ready = true;
    const prefs = getPopoutPrefs();
    win.webContents.send('popout-theme', prefs.theme);
    win.webContents.send('popout-prefs', prefs);
    if (win.__pendingShow) revealPopout(win, kind);
    if (typeof win.__readyCb === 'function') {
      const cb = win.__readyCb;
      win.__readyCb = null;
      cb(win);
    }
  });

  if (kind === 'spotlight') {
    win.on('blur', () => {
      if (!win.isDestroyed() && win.isVisible() && Date.now() - (win.__shownAt || 0) > 120) {
        hidePopoutClean(win, kind);
      }
    });
  }

  win.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      hidePopoutClean(win, kind);
    }
  });
  win.on('hide', () => {
    if (!isQuitting && !win.isDestroyed()) {
      try {
        win.webContents.send('popout-visibility', { visible: false });
        win.webContents.setBackgroundThrottling(true);
      } catch {}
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
  win.__shownAt = Date.now();
  try { win.webContents.setBackgroundThrottling(false); } catch {}
  positionPopout(win, kind);
  const prefs = getPopoutPrefs();
  win.webContents.send('popout-theme', prefs.theme);
  win.webContents.send('popout-prefs', prefs);
  win.webContents.send('popout-visibility', { visible: true });
  win.setAlwaysOnTop(true, 'screen-saver');
  if (win.isMinimized()) win.restore();
  win.show();
  win.moveTop();
  win.focus();
  win.webContents.send('popout-focus');
}

function openPopoutWindow(kind, opts = {}, onReadyCallback = null) {
  if (!POPOUT_SPECS[kind]) return;
  let win = getPopoutRef(kind);
  if (win && !win.isDestroyed()) {
    if (opts.toggle && win.isVisible()) {
      hidePopoutClean(win, kind);
      return;
    }
    if (win.__ready) {
      revealPopout(win, kind);
      if (typeof onReadyCallback === 'function') onReadyCallback(win);
    } else {
      win.__pendingShow = true;
      win.__readyCb = onReadyCallback;
    }
    return;
  }
  createPopoutWindow(kind, true, onReadyCallback);
}

// =========================================================
// GLOBAL HOTKEYS + CONFLICT DIAGNOSTICS
// =========================================================
function resolveEffectiveHotkeys(savedSettings = {}) {
  const src = (savedSettings.hotkeys && typeof savedSettings.hotkeys === 'object') ? savedSettings.hotkeys : {};
  const ver = Number(savedSettings.hotkeysVersion || 0);
  const out = {};
  for (const [k, defVal] of Object.entries(DEFAULT_HOTKEYS)) {
    if (ver >= 9 && Object.prototype.hasOwnProperty.call(src, k)) {
      out[k] = String(src[k] || '').trim();
    } else if (ver >= 8 && k !== 'notes' && Object.prototype.hasOwnProperty.call(src, k)) {
      out[k] = String(src[k] || '').trim();
    } else if (ver >= 7 && k !== 'spotlight' && k !== 'notes' && Object.prototype.hasOwnProperty.call(src, k)) {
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
  lastAppliedHotkeys = { ...DEFAULT_HOTKEYS, ...hotkeys };
  const status = {};
  const map = {
    shelf: () => openPopoutWindow('shelf', { toggle: true }),
    calc: () => openPopoutWindow('calc', { toggle: true }),
    periodic: () => openPopoutWindow('periodic', { toggle: true }),
    whiteboard: () => toggleScreenOverlay(),
    island: () => toggleMainViewMode('compact'),
    clock: () => toggleMainViewMode('clock'),
    notes: () => openPopoutWindow('notes', { toggle: true }),
    spotlight: () => openPopoutWindow('spotlight', { toggle: true }),
  };

  for (const [key, handler] of Object.entries(map)) {
    const accel = typeof lastAppliedHotkeys[key] === 'string' ? lastAppliedHotkeys[key].trim() : '';
    if (!accel) {
      status[key] = { bound: '', ok: true, conflict: false };
      continue;
    }
    try {
      const ok = globalShortcut.register(accel, handler);
      status[key] = { bound: accel, ok, conflict: !ok };
    } catch {
      status[key] = { bound: accel, ok: false, conflict: true };
    }
  }

  lastHotkeyStatus = status;
  return status;
}

// =========================================================
// LAZY SCREEN WHITEBOARD (CURSOR-DISPLAY + IMAGE SNIP)
// =========================================================
function cancelOverlayHibernation() {
  if (overlayHibernateTimer) { clearTimeout(overlayHibernateTimer); overlayHibernateTimer = null; }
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
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()) || screen.getPrimaryDisplay();
  const b = display.bounds;
  const overlayH = Math.max(100, b.height - 1);
  overlayWindow = new BrowserWindow({
    x: b.x,
    y: b.y,
    width: b.width,
    height: overlayH,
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
    win.webContents.send('overlay-prefs', getPopoutPrefs());
    if (win.__pendingShow) revealOverlay();
  });
  win.on('close', (e) => {
    if (!isQuitting) { e.preventDefault(); hideOverlayClean(); }
  });
  win.on('closed', () => {
    cancelOverlayHibernation();
    if (overlayWindow === win) overlayWindow = null;
  });
  return win;
}

function stopOverlayInteractPoll() {
  if (overlayCursorPoll) { clearInterval(overlayCursorPoll); overlayCursorPoll = null; }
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
    if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) overlayWindow.focus();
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
  const overlayH = Math.max(100, height - 1);
  const scale = display.scaleFactor || 1;
  overlayDisplayInfo = {
    id: display.id, x, y, width, height, scale,
    physX: Math.round(x * scale), physY: Math.round(y * scale),
    physW: Math.round(width * scale), physH: Math.round(height * scale),
  };
  // 1px shorter bottom edge prevents DWM fullscreen occlusion (keeps YouTube MPO video visible)
  win.setBounds({ x, y, width, height: overlayH });
  const saved = readData() || {};
  win.webContents.send('overlay-prefs', getPopoutPrefs());
  win.webContents.send('overlay-init', {
    width, height: overlayH, scaleFactor: scale, displayId: display.id,
    theme: getActiveTheme(),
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
  if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) hideOverlayClean();
  else openScreenOverlay();
}

// =========================================================
// WINDOWS STARTUP & SYSTEM TRAY
// =========================================================
function getStartupTargetExe() {
  return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
}

function hasSilentStartupEntry() {
  try {
    return Boolean(app.getLoginItemSettings({ path: getStartupTargetExe(), args: STARTUP_ARGS }).openAtLogin);
  } catch { return false; }
}

function getOpenAtLoginStatus() {
  try {
    const targetExe = getStartupTargetExe();
    if (app.getLoginItemSettings({ path: targetExe, args: STARTUP_ARGS }).openAtLogin) return true;
    return Boolean(app.getLoginItemSettings({ path: targetExe }).openAtLogin);
  } catch { return false; }
}

function setOpenAtLoginSafe(enabled) {
  const want = Boolean(enabled);
  try {
    const targetExe = getStartupTargetExe();
    if (want) app.setLoginItemSettings({ openAtLogin: true, path: targetExe, args: STARTUP_ARGS });
    else {
      app.setLoginItemSettings({ openAtLogin: false, path: targetExe, args: STARTUP_ARGS });
      app.setLoginItemSettings({ openAtLogin: false, path: targetExe });
    }
    const existing = readData() || {};
    scheduleSave({
      settings: { ...(existing.settings || {}), openAtLogin: want, startupInitialized: true, startupTrayOnlyMigrated: true },
    });
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('startup-changed', want);
    rebuildTrayMenu();
    return { ok: true, openAtLogin: want };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function sendTrayTimerAction(action) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('tray-timer-action', action);
}

function openViewFromTray(targetMode) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const wasVisible = mainWindow.isVisible() && !mainWindow.isMinimized();
  const modeChanged = viewMode !== targetMode;
  applyViewModeResize(targetMode, { fromHotkey: targetMode !== 'expanded' });
  mainWindow.webContents.send('switch-view-from-main', targetMode);
  if (!wasVisible && modeChanged) setTimeout(() => showWindowSmooth(), 35);
  else showWindowSmooth();
}

function rebuildTrayMenu() {
  if (!tray || tray.isDestroyed()) return;
  const openAtLogin = getOpenAtLoginStatus();
  const isWinVisible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized());
  const template = [
    { label: isWinVisible ? 'Hide StudyFlow to Tray' : 'Show StudyFlow', click: () => toggleVisibility() },
    { type: 'separator' },
    { label: isTimerRunning ? 'Pause Timer' : 'Start Timer', click: () => sendTrayTimerAction('toggle') },
    { label: 'Reset Timer', click: () => sendTrayTimerAction('reset') },
    { type: 'separator' },
    { label: 'Open View', enabled: false },
    { label: '  Full Study Hub', type: 'radio', checked: viewMode === 'expanded', click: () => openViewFromTray('expanded') },
    { label: '  Dynamic Island Pill (Ctrl+Shift+5)', type: 'radio', checked: viewMode === 'compact', click: () => openViewFromTray('compact') },
    { label: '  Corner Video Clock (Ctrl+Shift+6)', type: 'radio', checked: viewMode === 'clock', click: () => openViewFromTray('clock') },
    { type: 'separator' },
    { label: 'Quick Tools', enabled: false },
    { label: '  Universal Spotlight (Ctrl+Shift+Space)', click: () => openPopoutWindow('spotlight', {}) },
    { label: '  Quick Study Shelf (Ctrl+Shift+1)', click: () => openPopoutWindow('shelf', {}) },
    { label: '  Quick Tasks & Notes (Ctrl+Shift+7)', click: () => openPopoutWindow('notes', {}) },
    { label: '  Quick Calculator (Ctrl+Shift+2)', click: () => openPopoutWindow('calc', {}) },
    { label: '  Calculator Guide (F1)', click: () => openPopoutWindow('calcGuide', {}) },
    { label: '  Periodic Table 118 (Ctrl+Shift+3)', click: () => openPopoutWindow('periodic', {}) },
    { label: '  Screen Whiteboard (Ctrl+Shift+4)', click: () => openScreenOverlay() },
    { type: 'separator' },
    { label: 'Reset All Window Positions', click: () => resetAllWindowPositions() },
    {
      label: 'Always on Top', type: 'checkbox', checked: isAlwaysOnTop,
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
    { label: 'Start with Windows (Tray)', type: 'checkbox', checked: openAtLogin, click: (item) => setOpenAtLoginSafe(item.checked) },
    { label: isPortableStorage ? 'Open Portable Data Folder' : 'Open Data Folder', click: () => { if (dataDir) shell.openPath(dataDir); } },
    { type: 'separator' },
    { label: 'Quit StudyFlow', click: () => performCleanQuit() },
  ];
  tray.setContextMenu(Menu.buildFromTemplate(template));
}

function createTray() {
  tray = new Tray(createAppIcon(16));
  tray.setToolTip('StudyFlow v1.1.0 — Right-click for Tools & Quit');
  rebuildTrayMenu();
  tray.on('click', () => toggleVisibility());
}

// =========================================================
// CLEAN SHUTDOWN (RELEASE KEYS + KILL WORKER TREE)
// =========================================================
async function performCleanQuit() {
  if (isQuitting) return;
  isQuitting = true;
  flushPendingSave();
  globalShortcut.unregisterAll();

  stopOverlayInteractPoll();
  cancelOverlayHibernation();
  cancelBridgeIdleShutdown();
  for (const kind of ['shelf', 'calc', 'calcGuide', 'periodic', 'spotlight', 'notes']) cancelPopoutHibernation(kind);
  for (const w of [overlayWindow, calcWindow, calcGuideWindow, periodicWindow, shelfWindow, spotlightWindow, notesWindow]) {
    if (w && !w.isDestroyed()) w.destroy();
  }
  overlayWindow = null; calcWindow = null; calcGuideWindow = null;
  periodicWindow = null; shelfWindow = null; spotlightWindow = null; notesWindow = null;

  const fadePromise = new Promise((resolve) => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
      mainWindow.webContents.send('window-visibility', { visible: false });
      animateWindowOpacity(mainWindow.getOpacity(), 0, perfMode ? 0 : 120, () => {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
        resolve();
      });
    } else resolve();
  });

  const bridgePromise = new Promise((resolve) => {
    if (bridgeWorker && bridgeWorker.stdin && bridgeWorker.stdin.writable) {
      const timeout = setTimeout(() => { shutdownAckResolve = null; resolve(); }, 550);
      shutdownAckResolve = () => { clearTimeout(timeout); resolve(); };
      sendBridgeCommand({ cmd: 'SHUTDOWN', payload: {} });
    } else resolve();
  });

  await Promise.all([fadePromise, bridgePromise]);
  if (bridgeWorker) {
    killWorkerTree(bridgeWorker);
    bridgeWorker = null;
  }
  rejectAllBridgePending('App quitting');
  if (tray && !tray.isDestroyed()) { tray.destroy(); tray = null; }
  app.exit(0);
}

// Helper to save base64 PNG to Shelf-Assets and attach to active shelf
function appendPngDataUrlToActiveShelf(dataUrl, suggestedName = 'Snip') {
  const base64 = String(dataUrl || '').replace(/^data:image\/png;base64,/, '');
  if (!base64) return { ok: false, error: 'Empty image data' };
  const buf = Buffer.from(base64, 'base64');
  const safeBase = String(suggestedName || 'Snip').replace(/[<>:"/\\|?*\s]+/g, '-').slice(0, 48) || 'Snip';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `${safeBase}-${stamp}.png`;
  fs.mkdirSync(shelfAssetsDir, { recursive: true });
  const filePath = path.join(shelfAssetsDir, fileName);
  fs.writeFileSync(filePath, buf);

  const saved = readData() || {};
  const shelves = Array.isArray(saved.shelves) && saved.shelves.length > 0
    ? JSON.parse(JSON.stringify(saved.shelves))
    : JSON.parse(JSON.stringify(DEFAULT_SHELVES_FALLBACK));
  const activeShelfId = saved.activeShelfId && shelves.some((s) => s.id === saved.activeShelfId)
    ? saved.activeShelfId
    : shelves[0].id;
  const target = shelves.find((s) => s.id === activeShelfId) || shelves[0];
  if (!Array.isArray(target.items)) target.items = [];
  const item = {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'file',
    name: fileName,
    ext: 'PNG',
    filePath,
    size: buf.length,
    addedAt: Date.now(),
  };
  target.items.unshift(item);
  scheduleSave({ shelves, activeShelfId });
  for (const w of [mainWindow, shelfWindow]) {
    if (w && !w.isDestroyed()) w.webContents.send('shelves-synced', { shelves, activeShelfId });
  }
  return { ok: true, filePath, item, shelfName: target.name };
}

// =========================================================
// APP BOOT & IPC REGISTRATION
// =========================================================
app.on('second-instance', (_event, commandLine = []) => {
  if (Array.isArray(commandLine) && (commandLine.includes('--startup') || commandLine.includes('--hidden'))) return;
  showWindowSmooth();
});

app.whenReady().then(() => {
  if (!gotSingleInstanceLock) return;
  if (process.platform === 'win32') app.setAppUserModelId('com.studyflow.widget');

  resolveDataStorage();

  createWindow();
  createTray();

  screen.on('display-removed', reclampAllVisibleWindows);
  screen.on('display-metrics-changed', reclampAllVisibleWindows);

  // Course-Safe default: only spawn PowerShell bridge at boot if user explicitly enabled it.
  if (pcAudioBridgeEnabled && !isLaunchedAtStartup && viewMode !== 'clock') {
    startWindowsBridge();
  }

  const savedInit = readData() || {};
  const initHotkeys = resolveEffectiveHotkeys(savedInit.settings || {});
  applyCustomHotkeys(initHotkeys);
  if (Number(savedInit?.settings?.hotkeysVersion || 0) < 9) {
    scheduleSave({
      settings: { ...(savedInit.settings || {}), hotkeys: initHotkeys, hotkeysVersion: 9 },
    });
  }

  function broadcastTasksNotesSync(payload, senderId = -1) {
    for (const win of [mainWindow, notesWindow]) {
      if (win && !win.isDestroyed() && win.webContents.id !== senderId) {
        win.webContents.send('tasks-notes-synced', payload);
      }
    }
  }

  if (app.isPackaged) {
    if (!isPortableStorage && savedInit?.settings?.startupInitialized !== true) setOpenAtLoginSafe(true);
    else if (!isPortableStorage && savedInit?.settings?.openAtLogin === true && !hasSilentStartupEntry()) setOpenAtLoginSafe(true);
    else if (getOpenAtLoginStatus() && !hasSilentStartupEntry()) setOpenAtLoginSafe(true);
  }

  function broadcastShelvesSync(shelves, activeShelfId, senderId = -1) {
    const payload = { shelves, activeShelfId };
    for (const win of [mainWindow, shelfWindow]) {
      if (win && !win.isDestroyed() && win.webContents.id !== senderId) {
        win.webContents.send('shelves-synced', payload);
      }
    }
  }

  // Pop-Out Windows IPC
  ipcMain.handle('open-shelf-window', () => { openPopoutWindow('shelf', {}); return { ok: true }; });
  ipcMain.handle('open-calc-window', (_e, opts) => {
    openPopoutWindow('calc', {}, (win) => {
      if (opts && (opts.expr || opts.mode)) win.webContents.send('calc-try-example', opts);
    });
    return { ok: true };
  });
  ipcMain.handle('open-calc-guide', () => { openPopoutWindow('calcGuide', {}); return { ok: true }; });
  ipcMain.on('open-calc-guide', () => openPopoutWindow('calcGuide', {}));
  ipcMain.handle('open-spotlight-window', () => { openPopoutWindow('spotlight', {}); return { ok: true }; });
  ipcMain.handle('open-notes-window', (_e, tab) => {
    openPopoutWindow('notes', {}, (win) => {
      if (tab) win.webContents.send('notes-switch-subtab', String(tab));
    });
    return { ok: true };
  });
  ipcMain.handle('notes-get-state', () => {
    const saved = readData() || {};
    return {
      tasks: Array.isArray(saved.tasks) ? saved.tasks : [],
      taskCategories: Array.isArray(saved.taskCategories) ? saved.taskCategories : undefined,
      activeTaskCat: typeof saved.activeTaskCat === 'string' ? saved.activeTaskCat : 'all',
      pinnedTaskId: saved.pinnedTaskId ?? null,
      notes: typeof saved.notes === 'string' ? saved.notes : String(saved.scratchpad || ''),
    };
  });
  ipcMain.handle('notes-save-state', (event, payload = {}) => {
    const patch = {};
    if (Array.isArray(payload.tasks)) patch.tasks = payload.tasks;
    if (Array.isArray(payload.taskCategories)) patch.taskCategories = payload.taskCategories;
    if (typeof payload.activeTaskCat === 'string') patch.activeTaskCat = payload.activeTaskCat;
    if (payload.pinnedTaskId !== undefined) patch.pinnedTaskId = payload.pinnedTaskId;
    if (typeof payload.notes === 'string') patch.notes = payload.notes;
    if (Object.keys(patch).length > 0) {
      scheduleSave(patch);
      broadcastTasksNotesSync(patch, event.sender.id);
    }
    return true;
  });
  ipcMain.handle('open-periodic-window', (_e, symbolOrZ) => {
    openPopoutWindow('periodic', {}, (win) => {
      if (symbolOrZ) win.webContents.send('periodic-select-element', String(symbolOrZ));
    });
    return { ok: true };
  });
  ipcMain.handle('popout-get-prefs', () => getPopoutPrefs());
  ipcMain.on('open-hub-tab', (_e, tab) => {
    openViewFromTray('expanded');
    if (mainWindow && !mainWindow.isDestroyed() && tab) {
      setTimeout(() => mainWindow.webContents.send('switch-hub-tab', String(tab)), 60);
    }
  });
  ipcMain.on('calc-try-example', (_e, payload) => {
    const expr = typeof payload === 'string' ? payload : String(payload?.expr || '');
    const mode = typeof payload === 'object' && payload?.mode ? String(payload.mode) : '';
    openPopoutWindow('calc', {}, (win) => {
      win.webContents.send('calc-try-example', mode ? { expr, mode } : expr);
    });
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
    const nextH = Math.max(140, Math.round(Number(height) || b.height));
    const centerX = b.x + Math.round(b.width / 2);
    const clamped = clampBoundsToVisibleDisplay({ x: centerX - Math.round(nextW / 2), y: b.y, width: nextW, height: nextH });
    const wasResizable = win.isResizable();
    win.setResizable(true);
    win.setBounds(clamped);
    win.setResizable(wasResizable);
  });

  // Calculator persistent curves/history
  ipcMain.handle('calc-load-persist', () => {
    const saved = readData() || {};
    return {
      graphCurves: Array.isArray(saved.calcGraphCurves) ? saved.calcGraphCurves : [],
      vars: (saved.calcVars && typeof saved.calcVars === 'object') ? saved.calcVars : {},
      angleMode: saved.calcAngleMode || 'DEG',
      numFmt: saved.calcNumFmt || 'STD',
      fracMode: saved.calcFracMode || 'DEC',
    };
  });
  ipcMain.handle('calc-save-persist', (_e, payload) => {
    if (!payload || typeof payload !== 'object') return false;
    const patch = {};
    if (Array.isArray(payload.graphCurves)) patch.calcGraphCurves = payload.graphCurves.slice(0, 12);
    if (payload.vars && typeof payload.vars === 'object') patch.calcVars = payload.vars;
    if (payload.angleMode) patch.calcAngleMode = payload.angleMode;
    if (payload.numFmt) patch.calcNumFmt = payload.numFmt;
    if (payload.fracMode) patch.calcFracMode = payload.fracMode;
    scheduleSave(patch);
    return true;
  });

  // Study Shelves Two-Way Live Sync + Missing Item Helpers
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
  ipcMain.handle('shelf-check-paths', (_e, paths) => {
    if (!Array.isArray(paths)) return {};
    const map = {};
    for (const p of paths) {
      if (typeof p === 'string' && p) {
        try { map[p] = fs.existsSync(p); } catch { map[p] = false; }
      }
    }
    return map;
  });
  ipcMain.handle('shelf-relocate-path', async (event, itemId) => {
    const callerWin = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    if (!callerWin || callerWin.isDestroyed()) return null;
    const wasTop = callerWin.isAlwaysOnTop();
    if (wasTop) callerWin.setAlwaysOnTop(false);
    try {
      const res = await dialog.showOpenDialog(callerWin, {
        title: 'Relocate Missing Shelf File or Folder',
        properties: ['openFile', 'openDirectory'],
      });
      if (res.canceled || !res.filePaths?.length) return null;
      const fp = res.filePaths[0];
      const st = fs.statSync(fp);
      const isDir = st.isDirectory();
      return {
        itemId,
        filePath: fp,
        name: path.basename(fp) || fp,
        kind: isDir ? 'folder' : 'file',
        ext: isDir ? 'FOLDER' : (path.extname(fp).replace('.', '').toUpperCase() || 'FILE'),
        size: isDir ? 0 : st.size,
      };
    } catch {
      return null;
    } finally {
      if (wasTop && !callerWin.isDestroyed()) callerWin.setAlwaysOnTop(true, 'screen-saver');
    }
  });
  ipcMain.handle('save-image-to-shelf', (_e, payload) => {
    return appendPngDataUrlToActiveShelf(payload?.dataUrl, payload?.name || 'Graph');
  });

  // Native Multi-Item Drag-OUT (Electron 41 startDrag signature: { file, files, icon })
  ipcMain.on('start-file-drag', (event, rawInput) => {
    const list = Array.isArray(rawInput) ? rawInput : (typeof rawInput === 'string' ? [rawInput] : []);
    const valid = [];
    const seen = new Set();
    for (const fp of list) {
      if (!fp || typeof fp !== 'string' || seen.has(fp)) continue;
      seen.add(fp);
      try { if (fs.existsSync(fp)) valid.push(fp); } catch {}
    }
    if (valid.length === 0) return;
    try {
      if (!cachedDragIcon) cachedDragIcon = createAppIcon(32);
      event.sender.startDrag({ file: valid[0], files: valid, icon: cachedDragIcon });
    } catch (err) {
      console.error('Native startDrag failed:', err);
    }
  });

  // Persistence, Full Backup Export/Import & App Info
  ipcMain.handle('load-state', () => readData());
  ipcMain.handle('save-state', (event, data) => {
    scheduleSave(data);
    if (data?.settings?.theme || typeof data?.settings?.perfMode === 'boolean') {
      if (typeof data?.settings?.perfMode === 'boolean') perfMode = data.settings.perfMode;
      broadcastPopoutPrefs();
    }
    if (data && Array.isArray(data.shelves)) {
      broadcastShelvesSync(data.shelves, data.activeShelfId, event.sender.id);
    }
    if (data && (Array.isArray(data.tasks) || Array.isArray(data.taskCategories) || typeof data.notes === 'string' || data.pinnedTaskId !== undefined || typeof data.activeTaskCat === 'string')) {
      const tnPatch = {};
      if (Array.isArray(data.tasks)) tnPatch.tasks = data.tasks;
      if (Array.isArray(data.taskCategories)) tnPatch.taskCategories = data.taskCategories;
      if (typeof data.activeTaskCat === 'string') tnPatch.activeTaskCat = data.activeTaskCat;
      if (data.pinnedTaskId !== undefined) tnPatch.pinnedTaskId = data.pinnedTaskId;
      if (typeof data.notes === 'string') tnPatch.notes = data.notes;
      broadcastTasksNotesSync(tnPatch, event.sender.id);
    }
    return true;
  });
  ipcMain.handle('save-state-sync', (event, data) => {
    const existing = readData() || {};
    writeDataNow({ ...existing, ...data });
    if (data && Array.isArray(data.shelves)) {
      broadcastShelvesSync(data.shelves, data.activeShelfId, event.sender.id);
    }
    if (data && (Array.isArray(data.tasks) || Array.isArray(data.taskCategories) || typeof data.notes === 'string' || data.pinnedTaskId !== undefined || typeof data.activeTaskCat === 'string')) {
      const tnPatch = {};
      if (Array.isArray(data.tasks)) tnPatch.tasks = data.tasks;
      if (Array.isArray(data.taskCategories)) tnPatch.taskCategories = data.taskCategories;
      if (typeof data.activeTaskCat === 'string') tnPatch.activeTaskCat = data.activeTaskCat;
      if (data.pinnedTaskId !== undefined) tnPatch.pinnedTaskId = data.pinnedTaskId;
      if (typeof data.notes === 'string') tnPatch.notes = data.notes;
      broadcastTasksNotesSync(tnPatch, event.sender.id);
    }
    return true;
  });

  ipcMain.handle('export-full-backup', async (event) => {
    const callerWin = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const wasTop = callerWin?.isAlwaysOnTop?.() || false;
    if (wasTop) callerWin.setAlwaysOnTop(false);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      const res = await dialog.showSaveDialog(callerWin, {
        title: 'Export Full StudyFlow Backup',
        defaultPath: `StudyFlow-Backup-${stamp}.json`,
        filters: [{ name: 'JSON Backup', extensions: ['json'] }],
      });
      if (res.canceled || !res.filePath) return { ok: false, canceled: true };
      const bundle = {
        schema: 'studyflow-backup-v1',
        version: app.getVersion(),
        exportedAt: new Date().toISOString(),
        state: readData() || {},
        studySessions: loadStudySessions(),
      };
      const ok = atomicWriteJson(res.filePath, bundle, { rotateBackups: false });
      return { ok, filePath: res.filePath };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      if (wasTop && callerWin && !callerWin.isDestroyed()) callerWin.setAlwaysOnTop(true, 'screen-saver');
    }
  });

  ipcMain.handle('import-full-backup', async (event) => {
    const callerWin = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const wasTop = callerWin?.isAlwaysOnTop?.() || false;
    if (wasTop) callerWin.setAlwaysOnTop(false);
    try {
      const res = await dialog.showOpenDialog(callerWin, {
        title: 'Import StudyFlow Backup (.json)',
        properties: ['openFile'],
        filters: [{ name: 'JSON Backup', extensions: ['json'] }],
      });
      if (res.canceled || !res.filePaths?.length) return { ok: false, canceled: true };
      const parsed = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8'));
      if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'Invalid backup JSON.' };

      // Accept either v1 bundle or legacy raw studyflow-data.json
      const nextState = parsed.state && typeof parsed.state === 'object' ? parsed.state : parsed;
      writeDataNow(nextState);
      if (Array.isArray(parsed.studySessions)) {
        cachedSessions = parsed.studySessions;
        atomicWriteJson(sessionsFilePath, cachedSessions, { rotateBackups: true });
      }
      if (Array.isArray(nextState.shelves)) {
        broadcastShelvesSync(nextState.shelves, nextState.activeShelfId);
      }
      broadcastPopoutPrefs();
      return { ok: true, state: nextState };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      if (wasTop && callerWin && !callerWin.isDestroyed()) callerWin.setAlwaysOnTop(true, 'screen-saver');
    }
  });

  ipcMain.handle('get-app-info', () => ({
    version: app.getVersion(),
    isPortable: isPortableStorage,
    dataDir,
    capturesDir,
    exportsDir,
    viewMode,
    islandScale,
    clockScale,
    perfMode,
    alwaysOnTop: isAlwaysOnTop,
    openAtLogin: getOpenAtLoginStatus(),
    windowVisible: Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized()),
    pcAudioBridgeEnabled,
    hotkeyStatus: lastHotkeyStatus,
    bridgeStatus: {
      enabled: pcAudioBridgeEnabled,
      running: Boolean(bridgeWorker),
      ready: bridgeReady,
      disabledByCrash: bridgeDisabledByCrash,
      restarts: bridgeRestartCount,
    },
  }));

  ipcMain.handle('get-hotkey-status', () => lastHotkeyStatus);
  ipcMain.handle('get-bridge-status', () => ({
    enabled: pcAudioBridgeEnabled,
    running: Boolean(bridgeWorker),
    ready: bridgeReady,
    disabledByCrash: bridgeDisabledByCrash,
    restarts: bridgeRestartCount,
  }));

  ipcMain.on('set-theme', (_e, theme) => {
    const safe = ['obsidian', 'prism', 'mist', 'emerald'].includes(theme) ? theme : 'obsidian';
    const existing = readData() || {};
    scheduleSave({ settings: { ...(existing.settings || {}), theme: safe } });
    broadcastPopoutPrefs();
  });

  ipcMain.handle('set-perf-mode', (_e, enabled) => {
    perfMode = Boolean(enabled);
    const existing = readData() || {};
    scheduleSave({ settings: { ...(existing.settings || {}), perfMode } });
    broadcastPopoutPrefs();
    return { ok: true, perfMode };
  });

  ipcMain.handle('set-pc-bridge-enabled', (_e, enabled) => {
    pcAudioBridgeEnabled = Boolean(enabled);
    bridgeDisabledByCrash = false;
    bridgeRestartCount = 0;
    const existing = readData() || {};
    scheduleSave({ settings: { ...(existing.settings || {}), pcAudioBridgeEnabled } });
    if (pcAudioBridgeEnabled) {
      syncBridgePollMode();
      sendBridgeCommand({ cmd: 'GET_AUDIO', payload: {} });
    } else {
      stopWindowsBridgeImmediate();
    }
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('pc-bridge-changed', pcAudioBridgeEnabled);
    emitBridgeStatus();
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
  ipcMain.on('reset-all-window-positions', () => resetAllWindowPositions());
  ipcMain.on('hide-window', () => hideWindowSmooth());
  ipcMain.on('quit-app', () => performCleanQuit());
  ipcMain.on('show-notification', (_e, { title, body }) => {
    if (Notification.isSupported()) new Notification({ title, body, icon: createAppIcon(64) }).show();
  });

  // Clipboard helpers
  ipcMain.handle('read-clipboard-text', () => clipboard.readText() || '');
  ipcMain.handle('write-clipboard-text', (_e, text) => { clipboard.writeText(String(text ?? '')); return true; });
  ipcMain.handle('copy-png-dataurl', (_e, dataUrl) => {
    try {
      const base64 = String(dataUrl || '').replace(/^data:image\/png;base64,/, '');
      if (!base64) return { ok: false, error: 'Empty image' };
      const img = nativeImage.createFromBuffer(Buffer.from(base64, 'base64'));
      clipboard.writeImage(img);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  // Spotlight Index (3 sources ONLY — NO Formula Vault!)
  ipcMain.handle('spotlight-get-index', () => {
    const saved = readData() || {};
    const shelves = Array.isArray(saved.shelves) ? saved.shelves : [];
    const tasks = Array.isArray(saved.tasks) ? saved.tasks : [];
    const scratchpad = String(saved.notes || saved.scratchpad || '');
    return { shelves, tasks, scratchpad };
  });

  // Study Analytics Sessions IPC
  ipcMain.handle('study-sessions-load', () => loadStudySessions());
  ipcMain.handle('study-sessions-append', (_e, session) => appendStudySession(session));
  ipcMain.handle('study-sessions-export', async (event, { format = 'md' }) => {
    const sessions = loadStudySessions();
    const callerWin = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const wasTop = callerWin?.isAlwaysOnTop?.() || false;
    if (wasTop) callerWin.setAlwaysOnTop(false);
    try {
      const ext = format === 'csv' ? 'csv' : 'md';
      const stamp = new Date().toISOString().slice(0, 10);
      const res = await dialog.showSaveDialog(callerWin, {
        title: `Export Study Analytics (${ext.toUpperCase()})`,
        defaultPath: `StudyFlow-Analytics-${stamp}.${ext}`,
        filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
      });
      if (res.canceled || !res.filePath) return { ok: false, canceled: true };

      if (ext === 'csv') {
        const rows = ['Date,Subject,Mode,DurationSeconds,DurationMinutes,Label'];
        for (const s of sessions) {
          const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
          rows.push([s.date, esc(s.subject), s.mode, s.durationSec, (s.durationSec / 60).toFixed(1), esc(s.label)].join(','));
        }
        fs.writeFileSync(res.filePath, rows.join('\n'), 'utf8');
      } else {
        const bySubj = {};
        let totalSec = 0;
        for (const s of sessions) {
          totalSec += Number(s.durationSec) || 0;
          bySubj[s.subject] = (bySubj[s.subject] || 0) + (Number(s.durationSec) || 0);
        }
        const lines = [
          `# StudyFlow Analytics Report`,
          `_Generated ${new Date().toLocaleString()}_`,
          '',
          `- **Total Sessions:** ${sessions.length}`,
          `- **Total Focus Time:** ${(totalSec / 3600).toFixed(2)} hours (${Math.round(totalSec / 60)} min)`,
          '',
          '## Time by Subject',
          '',
          '| Subject | Minutes | Hours |',
          '| :--- | ---: | ---: |',
        ];
        Object.entries(bySubj).sort((a, b) => b[1] - a[1]).forEach(([subj, sec]) => {
          lines.push(`| ${subj} | ${Math.round(sec / 60)} | ${(sec / 3600).toFixed(2)} |`);
        });
        fs.writeFileSync(res.filePath, lines.join('\n'), 'utf8');
      }
      shell.showItemInFolder(res.filePath);
      return { ok: true, filePath: res.filePath };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      if (wasTop && callerWin && !callerWin.isDestroyed()) callerWin.setAlwaysOnTop(true, 'screen-saver');
    }
  });

  // Study Shelves file pickers & Markdown export (NO Launch All!)
  ipcMain.handle('inspect-dropped-paths', (_e, filePaths) => {
    if (!Array.isArray(filePaths)) return [];
    const results = [];
    for (const fp of filePaths) {
      if (!fp || typeof fp !== 'string') continue;
      try {
        const st = fs.statSync(fp);
        const isDir = st.isDirectory();
        results.push({
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind: isDir ? 'folder' : 'file',
          name: path.basename(fp) || fp,
          ext: isDir ? 'FOLDER' : (path.extname(fp).replace('.', '').toUpperCase() || 'FILE'),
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
      const res = await dialog.showOpenDialog(callerWin, { title: 'Add Study Files to Shelf', properties: ['openFile', 'multiSelections'] });
      if (res.canceled || !res.filePaths?.length) return [];
      return res.filePaths.map((fp) => {
        let size = 0;
        try { size = fs.statSync(fp).size; } catch {}
        return {
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind: 'file', name: path.basename(fp),
          ext: path.extname(fp).replace('.', '').toUpperCase() || 'FILE',
          filePath: fp, size, addedAt: Date.now(),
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
      const res = await dialog.showOpenDialog(callerWin, { title: 'Pin Study Folder to Shelf', properties: ['openDirectory'] });
      if (res.canceled || !res.filePaths?.length) return null;
      const fp = res.filePaths[0];
      return {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: 'folder', name: path.basename(fp) || fp, ext: 'FOLDER',
        filePath: fp, size: 0, addedAt: Date.now(),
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
    } catch { return { ok: false, error: 'Invalid URL' }; }
  });

  // Relative ./assets/... image links for Markdown Shelf export
  ipcMain.handle('export-shelf-markdown', async (_e, shelf) => {
    if (!shelf || !shelf.name) return { ok: false, error: 'Invalid shelf' };
    try {
      const safeName = shelf.name.replace(/[<>:"/\\|?*]+/g, '-').trim() || 'Study-Shelf';
      const stamp = new Date().toISOString().slice(0, 10);
      const bundleDir = path.join(exportsDir, `${safeName}-${stamp}`);
      const assetsDir = path.join(bundleDir, 'assets');
      fs.mkdirSync(bundleDir, { recursive: true });

      const lines = [`# ${shelf.name}`, `_Exported from StudyFlow v${app.getVersion()} on ${new Date().toLocaleString()}_`, ''];
      const imgExts = new Set(['PNG', 'JPG', 'JPEG', 'WEBP', 'GIF', 'BMP']);
      for (const item of shelf.items || []) {
        if (item.kind === 'snippet') {
          lines.push(`## ${item.name || 'Note Snippet'}`, '', item.content || '', '');
        } else if (item.kind === 'url') {
          lines.push(`- **Link**: [${item.name || item.url}](${item.url})`);
        } else if (item.filePath) {
          if (imgExts.has((item.ext || '').toUpperCase()) && fs.existsSync(item.filePath)) {
            fs.mkdirSync(assetsDir, { recursive: true });
            const destName = path.basename(item.filePath);
            const destImg = path.join(assetsDir, destName);
            try { fs.copyFileSync(item.filePath, destImg); } catch {}
            lines.push(`### ${item.name}`, '', `![${item.name}](./assets/${encodeURIComponent(destName)})`, '');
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

  // Local Audio Files & Linked Audio Folders
  ipcMain.handle('select-audio-files', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return [];
    const wasTop = isAlwaysOnTop;
    if (wasTop) mainWindow.setAlwaysOnTop(false);
    try {
      const res = await dialog.showOpenDialog(mainWindow, {
        title: 'Choose Study Audio Files',
        properties: ['openFile', 'multiSelections'],
        filters: [{ name: 'Audio Files', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'opus', 'webm'] }, { name: 'All Files', extensions: ['*'] }],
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
      if (!fs.statSync(folderPath).isDirectory()) return [];
      return fs.readdirSync(folderPath, { withFileTypes: true })
        .filter((ent) => ent.isFile() && AUDIO_EXTS.has(path.extname(ent.name).toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
        .slice(0, 500)
        .map((ent) => {
          const fp = path.join(folderPath, ent.name);
          return {
            id: `f-${Buffer.from(fp).toString('base64').slice(0, 20)}`,
            name: path.basename(ent.name, path.extname(ent.name)),
            ext: path.extname(ent.name).replace('.', '').toUpperCase(),
            filePath: fp,
            fileUrl: pathToFileURL(fp).href,
          };
        });
    } catch { return []; }
  }

  ipcMain.handle('pick-audio-folder', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return null;
    const wasTop = isAlwaysOnTop;
    if (wasTop) mainWindow.setAlwaysOnTop(false);
    try {
      const res = await dialog.showOpenDialog(mainWindow, { title: 'Link Audio Folder as Shelf Group', properties: ['openDirectory'] });
      if (res.canceled || !res.filePaths?.length) return null;
      const folderPath = res.filePaths[0];
      return { folderPath, folderName: path.basename(folderPath) || folderPath, tracks: scanAudioFolderSync(folderPath) };
    } finally {
      if (wasTop && mainWindow && !mainWindow.isDestroyed()) mainWindow.setAlwaysOnTop(true, 'screen-saver');
    }
  });

  ipcMain.handle('scan-audio-folder', (_e, folderPath) => ({
    ok: Boolean(folderPath && fs.existsSync(folderPath)),
    folderPath,
    tracks: scanAudioFolderSync(folderPath),
  }));

  ipcMain.handle('validate-audio-files', (_e, tracks) => {
    if (!Array.isArray(tracks)) return [];
    return tracks
      .filter((t) => t && typeof t.filePath === 'string' && fs.existsSync(t.filePath))
      .map((t) => ({ ...t, fileUrl: pathToFileURL(t.filePath).href }));
  });

  // Screen Whiteboard & Image-Only Region Snip (NO OCR)
  ipcMain.handle('open-screen-overlay', () => openScreenOverlay());
  ipcMain.on('overlay-close', () => hideOverlayClean());
  ipcMain.on('overlay-set-interact', (_e, enabled) => setOverlayInteractMode(Boolean(enabled)));
  ipcMain.on('overlay-set-rects', (_e, rects) => { if (Array.isArray(rects)) overlayInteractiveRects = rects; });
  ipcMain.on('overlay-set-prefs', (_e, prefs) => {
    const existing = readData() || {};
    const next = { ...(existing.settings || {}) };
    if (prefs && ['transparent', 'white', 'dark'].includes(prefs.boardMode)) next.whiteboardMode = prefs.boardMode;
    if (prefs && typeof prefs.boardGrid === 'boolean') next.whiteboardGrid = prefs.boardGrid;
    scheduleSave({ settings: next });
  });

  ipcMain.handle('overlay-capture-display', async () => {
    try {
      const info = overlayDisplayInfo;
      const display = (info && screen.getAllDisplays().find((d) => d.id === info.id)) || screen.getPrimaryDisplay();
      const scale = display.scaleFactor || 1;
      const thumbW = Math.round(display.bounds.width * scale);
      const thumbH = Math.round(display.bounds.height * scale);
      if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();
      await new Promise((r) => setTimeout(r, 45));
      const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: thumbW, height: thumbH } });
      if (overlayWindow && !overlayWindow.isDestroyed()) {
        overlayWindow.show();
        overlayWindow.moveTop();
        overlayWindow.focus();
      }
      const match = sources.find((s) => String(s.display_id) === String(display.id)) || sources[0];
      if (!match || match.thumbnail.isEmpty()) return { ok: false, error: 'Screen capture unavailable' };
      return { ok: true, dataUrl: match.thumbnail.toDataURL(), scaleFactor: scale, width: thumbW, height: thumbH };
    } catch (err) {
      if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.show();
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('overlay-copy-snip', (_e, { dataUrl }) => {
    try {
      const base64 = String(dataUrl || '').replace(/^data:image\/png;base64,/, '');
      const img = nativeImage.createFromBuffer(Buffer.from(base64, 'base64'));
      clipboard.writeImage(img);
      if (Notification.isSupported()) new Notification({ title: 'Snip copied to clipboard', body: 'Ready to paste (Ctrl+V).', icon: createAppIcon(64) }).show();
      hideOverlayClean();
      return { ok: true };
    } catch (err) { return { ok: false, error: err.message }; }
  });

  ipcMain.handle('overlay-snip-to-shelf', (_e, { dataUrl, name }) => {
    try {
      const res = appendPngDataUrlToActiveShelf(dataUrl, name || 'Snip');
      if (res.ok && Notification.isSupported()) {
        new Notification({ title: `Saved to Shelf: ${res.shelfName}`, body: res.item.name, icon: createAppIcon(64) }).show();
      }
      hideOverlayClean();
      return res;
    } catch (err) { return { ok: false, error: err.message }; }
  });

  ipcMain.handle('overlay-save-snip-as', async (_e, { dataUrl }) => {
    try {
      const base64 = String(dataUrl || '').replace(/^data:image\/png;base64,/, '');
      const buf = Buffer.from(base64, 'base64');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const wasVisible = overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible();
      if (wasVisible) overlayWindow.setAlwaysOnTop(false);
      const res = await dialog.showSaveDialog({
        title: 'Save Region Snip as PNG',
        defaultPath: path.join(capturesDir, `StudyFlow-Snip-${stamp}.png`),
        filters: [{ name: 'PNG Image', extensions: ['png'] }],
      });
      if (wasVisible && overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.setAlwaysOnTop(true, 'screen-saver');
      if (res.canceled || !res.filePath) return { ok: false, canceled: true };
      fs.writeFileSync(res.filePath, buf);
      clipboard.writeImage(nativeImage.createFromBuffer(buf));
      hideOverlayClean();
      return { ok: true, filePath: res.filePath };
    } catch (err) { return { ok: false, error: err.message }; }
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
      if (Notification.isSupported()) new Notification({ title: 'Whiteboard saved & copied', body: path.basename(filePath), icon: createAppIcon(64) }).show();
      hideOverlayClean();
      return { ok: true, filePath };
    } catch (err) { return { ok: false, error: err.message }; }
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
    if (typeof payload === 'string') sendBridgeCommand({ cmd: 'MEDIA_CMD', payload: { action: payload } });
    else if (payload && typeof payload === 'object') sendBridgeCommand({ cmd: 'MEDIA_CMD', payload });
  });
  ipcMain.on('media-select-session', (_e, sessionId) => {
    sendBridgeCommand({ cmd: 'MEDIA_SELECT', payload: { sessionId: String(sessionId || '') } });
  });
  ipcMain.on('audio-refresh', () => {
    if (pcAudioBridgeEnabled && mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
      sendBridgeCommand({ cmd: 'GET_AUDIO', payload: {} });
    }
  });
  ipcMain.on('audio-set-master-volume', (_e, volume) => {
    sendBridgeCommand({ cmd: 'SET_MASTER_VOLUME', payload: { volume: Math.max(0, Math.min(100, Math.round(Number(volume) || 0))) } });
  });
  ipcMain.on('audio-set-master-mute', (_e, muted) => {
    sendBridgeCommand({ cmd: 'SET_MASTER_MUTE', payload: { muted: Boolean(muted) } });
  });
  ipcMain.on('audio-set-app-volume', (_e, { pid, processName, volume }) => {
    sendBridgeCommand({
      cmd: 'SET_APP_VOLUME',
      payload: { pid: Number(pid) || 0, processName: String(processName || ''), volume: Math.max(0, Math.min(100, Math.round(Number(volume) || 0))) },
    });
  });
  ipcMain.on('audio-set-app-mute', (_e, { pid, processName, muted }) => {
    sendBridgeCommand({
      cmd: 'SET_APP_MUTE',
      payload: { pid: Number(pid) || 0, processName: String(processName || ''), muted: Boolean(muted) },
    });
  });
});

app.on('before-quit', (e) => {
  if (!isQuitting) {
    e.preventDefault();
    performCleanQuit();
  }
});

app.on('will-quit', () => {
  if (bridgeWorker) {
    killWorkerTree(bridgeWorker);
    bridgeWorker = null;
  }
});
