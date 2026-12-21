const RING_CIRCUMFERENCE = 2 * Math.PI * 88; // 552.92
const PILL_CIRCUMFERENCE = 2 * Math.PI * 15.5; // 97.39

const ICONS = {
  play: '<svg class="ico" viewBox="0 0 16 16"><path d="M4.5 3.2L12.8 8l-8.3 4.8V3.2z" fill="currentColor"/></svg>',
  pause: '<svg class="ico" viewBox="0 0 16 16"><rect x="4" y="3.2" width="2.8" height="9.6" rx="1" fill="currentColor"/><rect x="9.2" y="3.2" width="2.8" height="9.6" rx="1" fill="currentColor"/></svg>',
  playXs: '<svg class="ico-xs" viewBox="0 0 16 16"><path d="M4.5 3.2L12.8 8l-8.3 4.8V3.2z" fill="currentColor"/></svg>',
  pauseXs: '<svg class="ico-xs" viewBox="0 0 16 16"><rect x="4" y="3.2" width="2.8" height="9.6" rx="1" fill="currentColor"/><rect x="9.2" y="3.2" width="2.8" height="9.6" rx="1" fill="currentColor"/></svg>',
  volOn: '<svg class="ico-sm" viewBox="0 0 16 16"><path d="M2.5 6.2h2.6l3.4-2.8v9.2L5.1 9.8H2.5V6.2z" fill="currentColor"/><path d="M10.8 5.6a3.5 3.5 0 0 1 0 4.8M12.6 3.9a6 6 0 0 1 0 8.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  volOff: '<svg class="ico-sm" viewBox="0 0 16 16"><path d="M2.5 6.2h2.6l3.4-2.8v9.2L5.1 9.8H2.5V6.2z" fill="currentColor"/><path d="M10.6 6l3.2 4M13.8 6l-3.2 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  volOnXs: '<svg class="ico-xs" viewBox="0 0 16 16"><path d="M2.5 6.2h2.6l3.4-2.8v9.2L5.1 9.8H2.5V6.2z" fill="currentColor"/><path d="M10.8 5.6a3.5 3.5 0 0 1 0 4.8M12.6 3.9a6 6 0 0 1 0 8.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  volOffXs: '<svg class="ico-xs" viewBox="0 0 16 16"><path d="M2.5 6.2h2.6l3.4-2.8v9.2L5.1 9.8H2.5V6.2z" fill="currentColor"/><path d="M10.6 6l3.2 4M13.8 6l-3.2 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
};

function getLocalDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getYesterdayDateKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

const DEFAULT_SHELVES = [
  { id: 'shelf-physics', name: 'Physics', color: '#38bdf8', items: [] },
  { id: 'shelf-hardware', name: 'Hardware / ESP32', color: '#34d399', items: [] },
  { id: 'shelf-research', name: 'Research & Poster', color: '#c084fc', items: [] },
];

const DEFAULT_AUDIO_GROUPS = [
  { id: 'aud-default', name: 'Study Playlist', color: '#818cf8', folderPath: '', tracks: [] },
];

const DEFAULT_TASK_CATEGORIES = [
  { id: 'study', name: 'Study', color: '#38bdf8' },
  { id: 'tasks', name: 'Tasks', color: '#818cf8' },
  { id: 'projects', name: 'Projects', color: '#34d399' },
];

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

const ISLAND_SIZE_PRESETS = [
  { id: 's', label: 'S', scale: 0.82 },
  { id: 'm', label: 'M', scale: 1.00 },
  { id: 'l', label: 'L', scale: 1.18 },
  { id: 'xl', label: 'XL', scale: 1.32 },
];

const CLOCK_SIZE_PRESETS = [
  { id: 'xs', label: 'XS', scale: 0.74 },
  { id: 's', label: 'S', scale: 0.88 },
  { id: 'm', label: 'M', scale: 1.00 },
  { id: 'l', label: 'L', scale: 1.25 },
  { id: 'xl', label: 'XL', scale: 1.50 },
];

const state = {
  // View mode: 'expanded' | 'compact' | 'clock'
  viewMode: 'compact',
  alwaysOnTop: true,
  clockCorner: 'top-right',

  // Timer & Unlimited Flip-Clock Stopwatch
  timerType: 'countdown', // 'countdown' | 'stopwatch'
  presetId: 'builtin-focus',
  mode: 'focus',
  label: 'Pomodoro',
  durationSecs: 25 * 60,
  remainingSecs: 25 * 60,
  stopwatchSecs: 0,
  running: false,
  autoCycle: false,
  cycleCount: 0,
  customTimers: [],

  // Daily Stats
  todayDate: getLocalDateKey(),
  todayMinutes: 0,
  todaySessions: 0,
  streakDays: 0,
  lastStudyDate: '',

  // Study Shelves (Hold & Drop IN & OUT)
  shelves: JSON.parse(JSON.stringify(DEFAULT_SHELVES)),
  activeShelfId: 'shelf-physics',

  // Audio Decks + Multi-Shelf Audio Groups
  islandAudioDeck: 'local',
  pcMedia: {
    running: false, playing: false, activeSessionId: '', appId: '',
    title: '', artist: '', display: '', position: 0, duration: 0, canSeek: false, sessions: [],
  },
  audioMixer: { masterVolume: 100, masterMuted: false, apps: [] },
  audioGroups: JSON.parse(JSON.stringify(DEFAULT_AUDIO_GROUPS)),
  activeAudioGroupId: 'aud-default',
  localTracks: [],
  localIndex: -1,
  playingTrack: null,
  localPlaying: false,
  localVolume: 80,
  localMuted: false,
  localLoop: 'all',
  soundVolumes: { rain: 0.55, brown: 0.45, ocean: 0.45, fire: 0.45, chill: 0.45, space: 0.4 },
  ambienceMasterVolume: 100,
  ambienceMuted: false,

  // STEM Tools & Study Clips
  calcDeg: true,
  calcAns: 0,
  calcHistory: [],
  clipSlots: [],

  // Tasks (with Categories & Subtasks) & Notes
  taskCategories: JSON.parse(JSON.stringify(DEFAULT_TASK_CATEGORIES)),
  activeTaskCat: 'all',
  tasks: [],
  pinnedTaskId: null,
  notes: '',

  // Settings
  settings: {
    theme: 'obsidian',
    opacity: 0.96,
    clockOpacity: 0.78,
    clockCorner: 'top-right',
    islandScale: 1,
    clockScale: 1,
    savedIslandSizes: [],
    savedClockSizes: [],
    dailyGoalMinutes: 120,
    startMode: 'last',
    closeAction: 'ask',
    alwaysOnTop: true,
    pcAudioBridgeEnabled: false,
    autoMinimizeOnFocus: false,
    perfMode: false,
    lastViewMode: 'compact',
    hotkeysVersion: 9,
    hotkeys: { ...DEFAULT_HOTKEYS },
  },
};

// Runtime state
let timerTickHandle = null;
let timerTargetMs = 0;
let stopwatchAnchorMs = 0;
let lastFlipH = '', lastFlipM = '', lastFlipS = '';
let audioCtx = null;
const activeSounds = {};
const localAudio = new Audio();
let isSeekingPc = false;
let pcSeekLockUntil = 0;
let isSeekingLocal = false;
let isDraggingMasterVol = false;
let restoreViewAfterDialog = null;
let shelfModalMode = 'new-shelf';
let chosenShelfColor = '#38bdf8';
let isInternalShelfDrag = false;
let recordingHotkeyKey = null;
let toastTimer = null;
let noteSaveTimer = null;
let volThrottleTimer = null;

// =========================================================
// DOM REFERENCES
// =========================================================
const cornerClock = document.getElementById('corner-clock');
const cornerDot = document.getElementById('corner-dot');
const cornerModeTag = document.getElementById('corner-mode-tag');
const cornerLiveTime = document.getElementById('corner-live-time');
const cornerFlipClock = document.getElementById('corner-flip-clock');
const cornerPlayBtn = document.getElementById('corner-play-btn');
const cornerResetBtn = document.getElementById('corner-reset-btn');
const cornerSnapBtn = document.getElementById('corner-snap-btn');
const cornerSizeBtn = document.getElementById('corner-size-btn');
const cornerIslandBtn = document.getElementById('corner-island-btn');
const cornerHubBtn = document.getElementById('corner-hub-btn');

const compactPill = document.getElementById('compact-pill');
const pillTime = document.getElementById('pill-time');
const pillTask = document.getElementById('pill-task');
const pillProgress = document.getElementById('pill-progress');
const islandDot = document.getElementById('island-dot');
const islandClock = document.getElementById('island-clock');
const islandBattery = document.getElementById('island-battery');
const batteryPct = document.getElementById('battery-pct');
const batteryFillRect = document.getElementById('battery-fill-rect');
const batteryBoltSvg = document.getElementById('battery-bolt-svg');
const pillPlayBtn = document.getElementById('pill-play-btn');
const pillResetBtn = document.getElementById('pill-reset-btn');
const pillSkipBtn = document.getElementById('pill-skip-btn');
const pillSizeBtn = document.getElementById('pill-size-btn');
const pillClockBtn = document.getElementById('pill-clock-btn');
const pillDrawBtn = document.getElementById('pill-draw-btn');
const pillExpandBtn = document.getElementById('pill-expand-btn');
const pillHideBtn = document.getElementById('pill-hide-btn');
const pillCloseBtn = document.getElementById('pill-close-btn');
const islandAudioModeBtn = document.getElementById('island-audio-mode-btn');
const mediaEq = document.getElementById('media-eq');
const islandMediaTitle = document.getElementById('island-media-title');
const islandPrevBtn = document.getElementById('island-prev-btn');
const islandPlayMediaBtn = document.getElementById('island-play-media-btn');
const islandNextBtn = document.getElementById('island-next-btn');
const islandMuteBtn = document.getElementById('island-mute-btn');
const islandVolumeSlider = document.getElementById('island-volume-slider');

const appShell = document.getElementById('app-shell');
const statusDot = document.getElementById('status-dot');
const todayBadge = document.getElementById('today-badge');
const streakBadge = document.getElementById('streak-badge');
const pinBtn = document.getElementById('pin-btn');
const cornerModeBtn = document.getElementById('corner-mode-btn');
const compactBtn = document.getElementById('compact-btn');
const settingsBtn = document.getElementById('settings-btn');
const hideBtn = document.getElementById('hide-btn');
const closeBtn = document.getElementById('close-btn');
const opacitySlider = document.getElementById('opacity-slider');
const shelfCountPill = document.getElementById('shelf-count-pill');
const audioLiveDot = document.getElementById('audio-live-dot');
const toastEl = document.getElementById('toast');

// Focus Tab
const modeCountdownBtn = document.getElementById('mode-countdown-btn');
const modeStopwatchBtn = document.getElementById('mode-stopwatch-btn');
const modeAnalyticsBtn = document.getElementById('mode-analytics-btn');
const focusSubjectSelect = document.getElementById('focus-subject-select');
const analyticsStage = document.getElementById('analytics-stage');
const anSessionsEl = document.getElementById('an-sessions');
const anTotalEl = document.getElementById('an-total');
const anWeekEl = document.getElementById('an-week');
const anHeatmapEl = document.getElementById('an-heatmap');
const anHoverInfoEl = document.getElementById('an-hover-info');
const anSubjectsEl = document.getElementById('an-subjects');
const anExportCsvBtn = document.getElementById('an-export-csv-btn');
const anExportMdBtn = document.getElementById('an-export-md-btn');
const autoCycleWrap = document.getElementById('auto-cycle-wrap');
const autoCycleCheck = document.getElementById('auto-cycle-check');
const openCustomTimerBtn = document.getElementById('open-custom-timer-btn');
const countdownPresetsArea = document.getElementById('countdown-presets-area');
const builtinPresetsEl = document.getElementById('builtin-presets');
const customPresetsWrap = document.getElementById('custom-presets-wrap');
const customPresetsList = document.getElementById('custom-presets-list');
const countdownStage = document.getElementById('countdown-stage');
const flipclockStage = document.getElementById('flipclock-stage');
const flipHh = document.getElementById('flip-hh');
const flipMm = document.getElementById('flip-mm');
const flipSs = document.getElementById('flip-ss');
const flipSessionMeta = document.getElementById('flip-session-meta');
const modeLabel = document.getElementById('mode-label');
const timerDisplay = document.getElementById('timer-display');
const timerRing = document.getElementById('timer-ring');
const sessionCounter = document.getElementById('session-counter');
const nudgeRow = document.getElementById('nudge-row');
const resetBtn = document.getElementById('reset-btn');
const startBtn = document.getElementById('start-btn');
const skipBtn = document.getElementById('skip-btn');
const launchCornerClockBtn = document.getElementById('launch-corner-clock-btn');
const launchIslandBtn = document.getElementById('launch-island-btn');
const toggleHudOptsBtn = document.getElementById('toggle-hud-opts-btn');
const hudOptsDrawer = document.getElementById('hud-opts-drawer');
const pinnedGoalText = document.getElementById('pinned-goal-text');
const completePinnedBtn = document.getElementById('complete-pinned-btn');
const dailyGoalFill = document.getElementById('daily-goal-fill');

// Shelves Tab
const tabShelves = document.getElementById('tab-shelves');
const shelfTabsList = document.getElementById('shelf-tabs-list');
const newShelfBtn = document.getElementById('new-shelf-btn');
const shelfDropzone = document.getElementById('shelf-dropzone');
const shelfAddFilesBtn = document.getElementById('shelf-add-files-btn');
const shelfAddFolderBtn = document.getElementById('shelf-add-folder-btn');
const shelfAddUrlBtn = document.getElementById('shelf-add-url-btn');
const shelfPasteClipBtn = document.getElementById('shelf-paste-clip-btn');
const activeShelfMeta = document.getElementById('active-shelf-meta');
const shelfExportMdBtn = document.getElementById('shelf-export-md-btn');
const shelfDeleteBtn = document.getElementById('shelf-delete-btn');
const shelfItemsList = document.getElementById('shelf-items-list');

// Audio Tab
const hubMediaSource = document.getElementById('hub-media-source');
const hubMediaStatus = document.getElementById('hub-media-status');
const pcBridgeQuickBtn = document.getElementById('pc-bridge-quick-btn');
const refreshAudioBtn = document.getElementById('refresh-audio-btn');
const mediaSessionsBar = document.getElementById('media-sessions-bar');
const hubMediaTitle = document.getElementById('hub-media-title');
const hubMediaArtist = document.getElementById('hub-media-artist');
const pcSeekSlider = document.getElementById('pc-seek-slider');
const pcTimeCur = document.getElementById('pc-time-cur');
const pcTimeDur = document.getElementById('pc-time-dur');
const pcPrevBtn = document.getElementById('pc-prev-btn');
const pcRewBtn = document.getElementById('pc-rew-btn');
const pcPlayBtn = document.getElementById('pc-play-btn');
const pcFwdBtn = document.getElementById('pc-fwd-btn');
const pcNextBtn = document.getElementById('pc-next-btn');
const masterMuteBtn = document.getElementById('master-mute-btn');
const masterVolSlider = document.getElementById('master-vol-slider');
const masterVolPct = document.getElementById('master-vol-pct');
const appMixerList = document.getElementById('app-mixer-list');

const audioGroupsList = document.getElementById('audio-groups-list');
const linkAudioFolderBtn = document.getElementById('link-audio-folder-btn');
const newAudioGroupBtn = document.getElementById('new-audio-group-btn');
const localGroupBadge = document.getElementById('local-group-badge');
const rescanAudioFolderBtn = document.getElementById('rescan-audio-folder-btn');
const openAudioFolderBtn = document.getElementById('open-audio-folder-btn');
const deleteAudioGroupBtn = document.getElementById('delete-audio-group-btn');
const localFolderBar = document.getElementById('local-folder-bar');
const addLocalAudioBtn = document.getElementById('add-local-audio-btn');
const localLoopBtn = document.getElementById('local-loop-btn');
const localTrackTitle = document.getElementById('local-track-title');
const localTrackSub = document.getElementById('local-track-sub');
const localSeekSlider = document.getElementById('local-seek-slider');
const localTimeCur = document.getElementById('local-time-cur');
const localTimeDur = document.getElementById('local-time-dur');
const localPrevBtn = document.getElementById('local-prev-btn');
const localRewBtn = document.getElementById('local-rew-btn');
const localPlayBtn = document.getElementById('local-play-btn');
const localFwdBtn = document.getElementById('local-fwd-btn');
const localNextBtn = document.getElementById('local-next-btn');
const localMuteBtn = document.getElementById('local-mute-btn');
const localVolSlider = document.getElementById('local-vol-slider');
const localVolPct = document.getElementById('local-vol-pct');
const localPlaylistEl = document.getElementById('local-playlist');
const ambienceStopAllBtn = document.getElementById('ambience-stop-all-btn');

// STEM Tools Tab
const shelfPopoutBtn = document.getElementById('shelf-popout-btn');
const toolShelfBtn = document.getElementById('tool-shelf-btn');
const toolMinicalcBtn = document.getElementById('tool-minicalc-btn');
const toolWhiteboardBtn = document.getElementById('tool-whiteboard-btn');
const toolSpotlightBtn = document.getElementById('tool-spotlight-btn');
const toolNotesBtn = document.getElementById('tool-notes-btn');
const tasksPopoutBtn = document.getElementById('tasks-popout-btn');
const toolPeriodicBtn = document.getElementById('tool-periodic-btn');
const calcGraphBtn = document.getElementById('calc-graph-btn');

const calcAngleBtn = document.getElementById('calc-angle-btn');
const calcGuideBtn = document.getElementById('calc-guide-btn');
const calcClearHistBtn = document.getElementById('calc-clear-hist-btn');
const calcCompForm = document.getElementById('calc-comp-form');
const calcCompInput = document.getElementById('calc-comp-input');
const calcCompResult = document.getElementById('calc-comp-result');
const calcCopyBtn = document.getElementById('calc-copy-btn');
const calcHistoryEl = document.getElementById('calc-history');

const captureClipSlotBtn = document.getElementById('capture-clip-slot-btn');
const clipSlotsList = document.getElementById('clip-slots-list');

// Tasks & Notes
const taskCatsList = document.getElementById('task-cats-list');
const newTaskCatBtn = document.getElementById('new-task-cat-btn');
const taskForm = document.getElementById('task-form');
const taskInput = document.getElementById('task-input');
const taskCatSelect = document.getElementById('task-cat-select');
const tasksFilterLabel = document.getElementById('tasks-filter-label');
const taskList = document.getElementById('task-list');
const taskCountPill = document.getElementById('task-count-pill');
const tasksProgressText = document.getElementById('tasks-progress-text');
const tasksProgressFill = document.getElementById('tasks-progress-fill');
const clearDoneTasksBtn = document.getElementById('clear-done-tasks-btn');
const scratchpad = document.getElementById('scratchpad');
const notesCount = document.getElementById('notes-count');
const notesSaved = document.getElementById('notes-saved');
const notesStampBtn = document.getElementById('notes-stamp-btn');
const notesPreviewToggleBtn = document.getElementById('notes-preview-toggle-btn');
const scratchpadPreview = document.getElementById('scratchpad-preview');
const notesCopyBtn = document.getElementById('notes-copy-btn');

// Dialogs
const timerDialog = document.getElementById('timer-dialog');
const closeTimerDialogBtn = document.getElementById('close-timer-dialog-btn');
const cancelTimerDialogBtn = document.getElementById('cancel-timer-dialog-btn');
const customTimerForm = document.getElementById('custom-timer-form');
const customHoursInput = document.getElementById('custom-hours');
const customMinutesInput = document.getElementById('custom-minutes');
const customSecondsInput = document.getElementById('custom-seconds');
const customLabelInput = document.getElementById('custom-label');
const customTimerError = document.getElementById('custom-timer-error');
const applyManualTimerBtn = document.getElementById('apply-manual-timer-btn');

const shelfModalDialog = document.getElementById('shelf-modal-dialog');
const shelfModalTitle = document.getElementById('shelf-modal-title');
const closeShelfModalBtn = document.getElementById('close-shelf-modal-btn');
const cancelShelfModalBtn = document.getElementById('cancel-shelf-modal-btn');
const shelfModalForm = document.getElementById('shelf-modal-form');
const shelfModalLabel1 = document.getElementById('shelf-modal-label1');
const shelfModalInput1 = document.getElementById('shelf-modal-input1');
const shelfModalField2 = document.getElementById('shelf-modal-field2');
const shelfModalInput2 = document.getElementById('shelf-modal-input2');
const shelfColorRow = document.getElementById('shelf-color-row');
const submitShelfModalBtn = document.getElementById('submit-shelf-modal-btn');

const settingsDialog = document.getElementById('settings-dialog');
const closeSettingsDialogBtn = document.getElementById('close-settings-dialog-btn');
const doneSettingsBtn = document.getElementById('done-settings-btn');
const clockOpacitySlider = document.getElementById('clock-opacity-slider');
const clockOpacityVal = document.getElementById('clock-opacity-val');
const dailyGoalInput = document.getElementById('daily-goal-input');
const startModeSelect = document.getElementById('start-mode-select');
const closeActionSelect = document.getElementById('close-action-select');
const startupToggle = document.getElementById('startup-toggle');
const pcBridgeToggle = document.getElementById('pc-bridge-toggle');
const bridgeStatusPill = document.getElementById('bridge-status-pill');
const autoMinFocusToggle = document.getElementById('auto-min-focus-toggle');
const perfModeToggle = document.getElementById('perf-mode-toggle');
const resetPositionsBtn = document.getElementById('reset-positions-btn');
const exportBackupBtn = document.getElementById('export-backup-btn');
const importBackupBtn = document.getElementById('import-backup-btn');
const hkButtons = {
  shelf: document.getElementById('hk-shelf'),
  calc: document.getElementById('hk-calc'),
  periodic: document.getElementById('hk-periodic'),
  whiteboard: document.getElementById('hk-whiteboard'),
  island: document.getElementById('hk-island'),
  clock: document.getElementById('hk-clock'),
  notes: document.getElementById('hk-notes'),
  spotlight: document.getElementById('hk-spotlight'),
};
let hotkeyStatusCache = {};
let focusSubView = 'timer';
let studySessionsCache = [];
let notesPreviewActive = false;
const islandScaleSlider = document.getElementById('island-scale-slider');
const islandSizeVal = document.getElementById('island-size-val');
const saveIslandSizeBtn = document.getElementById('save-island-size-btn');
const islandSizeChips = document.getElementById('island-size-chips');
const clockScaleSlider = document.getElementById('clock-scale-slider');
const clockSizeVal = document.getElementById('clock-size-val');
const saveClockSizeBtn = document.getElementById('save-clock-size-btn');
const clockSizeChips = document.getElementById('clock-size-chips');
const focusClockSizes = document.getElementById('focus-clock-sizes');
const resetHotkeysBtn = document.getElementById('reset-hotkeys-btn');
const clearHotkeysBtn = document.getElementById('clear-hotkeys-btn');
const portableBadge = document.getElementById('portable-badge');
const portablePathText = document.getElementById('portable-path-text');
const openDataDirBtn = document.getElementById('open-data-dir-btn');
const openCapturesDirBtn = document.getElementById('open-captures-dir-btn');
const appVersionLabel = document.getElementById('app-version-label');

const closeDialog = document.getElementById('close-dialog');
const closeDialogMessage = document.getElementById('close-dialog-message');
const closeCancelBtn = document.getElementById('close-cancel-btn');
const closeTrayBtn = document.getElementById('close-tray-btn');
const closeQuitBtn = document.getElementById('close-quit-btn');

// =========================================================
// UTILITIES
// =========================================================
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
}

function syncSlider(el) {
  if (!el) return;
  el.style.setProperty('--attr-min', el.min === '' ? '0' : el.min);
  el.style.setProperty('--attr-max', el.max === '' ? '100' : el.max);
  el.style.setProperty('--control-value', el.value);
}

function syncAllSliders() {
  document.querySelectorAll('input[type="range"].glass-slider').forEach(syncSlider);
}

function formatTimerClock(totalSecs, forceHours = false) {
  const safe = Math.max(0, Math.floor(totalSecs));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0 || forceHours) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatShortDuration(totalSecs) {
  const safe = Math.max(0, Math.floor(totalSecs));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  if (m > 0 && s > 0) return `${m}m ${s}s`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

function formatMediaTime(secs) {
  const safe = Math.max(0, Math.floor(Number(secs) || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatAppName(raw = '') {
  if (!raw) return 'Media';
  const lower = raw.toLowerCase();
  if (lower.includes('spotify')) return 'Spotify';
  if (lower.includes('chrome')) return 'Chrome';
  if (lower.includes('msedgewebview2')) return 'Player';
  if (lower.includes('msedge') || lower.includes('edge')) return 'Edge';
  if (lower.includes('brave')) return 'Brave';
  if (lower.includes('firefox')) return 'Firefox';
  if (lower.includes('vlc')) return 'VLC';
  const clean = raw.replace(/\.exe$/i, '').split(/[\\!]/).pop();
  return clean.length > 14 ? clean.slice(0, 14) : clean || 'Media';
}

function getSourceBadgeClass(appId = '') {
  const lower = appId.toLowerCase();
  if (lower.includes('spotify')) return 'spotify';
  if (lower.includes('chrome') || lower.includes('brave') || lower.includes('edge') || lower.includes('firefox')) return 'browser';
  return '';
}

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

// Cursor-reactive liquid glass highlight
if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  document.addEventListener('pointermove', (e) => {
    const surface = state.viewMode === 'compact' ? compactPill : state.viewMode === 'clock' ? cornerClock : appShell;
    const rect = surface.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    surface.style.setProperty('--mx', `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
    surface.style.setProperty('--my', `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
  });
}

// Fallback light-dismiss for browsers without <dialog closedby>
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, d) => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  document.querySelectorAll('dialog[closedby="any"]').forEach((dlg) => {
    let downOut = false;
    dlg.addEventListener('pointerdown', (e) => { downOut = outside(e, dlg); });
    dlg.addEventListener('pointerup', (e) => { if (downOut && outside(e, dlg)) dlg.close(); });
  });
}

// =========================================================
// PERSISTENCE
// =========================================================
function buildPersistPayload() {
  return {
    todayDate: state.todayDate,
    todayMinutes: state.todayMinutes,
    todaySessions: state.todaySessions,
    streakDays: state.streakDays,
    lastStudyDate: state.lastStudyDate,
    customTimers: state.customTimers,
    autoCycle: state.autoCycle,
    shelves: state.shelves,
    activeShelfId: state.activeShelfId,
    clipSlots: state.clipSlots,
    taskCategories: state.taskCategories,
    activeTaskCat: state.activeTaskCat,
    tasks: state.tasks,
    pinnedTaskId: state.pinnedTaskId,
    notes: state.notes,
    audioGroups: state.audioGroups.map((g) => ({
      id: g.id,
      name: g.name,
      color: g.color || '#818cf8',
      folderPath: g.folderPath || '',
      tracks: g.folderPath
        ? []
        : (g.tracks || []).map(({ id, name, ext, filePath }) => ({ id, name, ext, filePath })),
    })),
    activeAudioGroupId: state.activeAudioGroupId,
    localVolume: state.localVolume,
    localLoop: state.localLoop,
    soundVolumes: state.soundVolumes,
    settings: {
      ...state.settings,
      hotkeysVersion: 5,
      alwaysOnTop: state.alwaysOnTop,
      lastViewMode: state.viewMode,
      clockCorner: state.clockCorner,
    },
  };
}

function persist(sync = false) {
  const payload = buildPersistPayload();
  return sync ? window.studyAPI.saveStateSync(payload) : window.studyAPI.saveState(payload);
}

function checkDayRollover() {
  const today = getLocalDateKey();
  if (state.todayDate !== today) {
    state.todayDate = today;
    state.todayMinutes = 0;
    state.todaySessions = 0;
    if (state.lastStudyDate !== today && state.lastStudyDate !== getYesterdayDateKey()) {
      state.streakDays = 0;
    }
    persist();
  }
}

function recordStudyMinutes(mins) {
  if (mins <= 0) return;
  checkDayRollover();
  const today = getLocalDateKey();
  if (state.lastStudyDate !== today) {
    state.streakDays = state.lastStudyDate === getYesterdayDateKey() ? (state.streakDays || 0) + 1 : 1;
    state.lastStudyDate = today;
  }
  state.todayMinutes += mins;
  state.todaySessions += 1;
  persist();
}

// =========================================================
// VIEW MODES (EXPANDED / COMPACT ISLAND / CORNER VIDEO CLOCK)
// =========================================================
function getActiveSurfaceEl() {
  if (state.viewMode === 'compact') return compactPill;
  if (state.viewMode === 'clock') return cornerClock;
  return appShell;
}

function clampViewScale(mode, val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 1;
  if (mode === 'clock') return Math.max(0.65, Math.min(1.75, Math.round(n * 100) / 100));
  if (mode === 'compact') return Math.max(0.70, Math.min(1.45, Math.round(n * 100) / 100));
  return 1;
}

function getAllSizePresets(mode) {
  const builtin = mode === 'clock' ? CLOCK_SIZE_PRESETS : ISLAND_SIZE_PRESETS;
  const saved = mode === 'clock' ? (state.settings.savedClockSizes || []) : (state.settings.savedIslandSizes || []);
  return [
    ...builtin.map((p) => ({ ...p, builtin: true })),
    ...saved.map((p) => ({ ...p, builtin: false })),
  ];
}

function getActiveSizeLabel(mode) {
  const cur = mode === 'clock' ? (state.settings.clockScale || 1) : (state.settings.islandScale || 1);
  const all = getAllSizePresets(mode);
  const match = all.find((p) => Math.abs(p.scale - cur) < 0.015);
  return match ? match.label : `${Math.round(cur * 100)}%`;
}

function applyViewScaleUI() {
  if (state.viewMode === 'compact') {
    document.documentElement.style.zoom = String(state.settings.islandScale || 1);
  } else if (state.viewMode === 'clock') {
    document.documentElement.style.zoom = String(state.settings.clockScale || 1);
  } else {
    document.documentElement.style.zoom = '1';
  }
  if (pillSizeBtn) pillSizeBtn.textContent = getActiveSizeLabel('compact');
  if (cornerSizeBtn) cornerSizeBtn.textContent = getActiveSizeLabel('clock');
}

function renderSizeChipsFor(mode, container) {
  if (!container) return;
  const cur = mode === 'clock' ? (state.settings.clockScale || 1) : (state.settings.islandScale || 1);
  const presets = getAllSizePresets(mode);
  container.innerHTML = '';

  presets.forEach((p) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `size-chip${Math.abs(p.scale - cur) < 0.015 ? ' active' : ''}`;
    chip.title = `${p.label} (${Math.round(p.scale * 100)}%)`;

    const txt = document.createElement('span');
    txt.textContent = p.builtin ? `${p.label} ${Math.round(p.scale * 100)}%` : p.label;
    chip.appendChild(txt);

    if (!p.builtin) {
      const del = document.createElement('span');
      del.className = 'size-chip-del';
      del.textContent = '×';
      del.title = 'Remove saved size';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (mode === 'clock') {
          state.settings.savedClockSizes = (state.settings.savedClockSizes || []).filter((x) => x.id !== p.id);
        } else {
          state.settings.savedIslandSizes = (state.settings.savedIslandSizes || []).filter((x) => x.id !== p.id);
        }
        persist();
        syncSizeControlsUI();
        showToast('Saved size removed');
      });
      chip.appendChild(del);
    }

    chip.addEventListener('click', () => {
      setViewScale(mode, p.scale, { notifyMain: true });
      showToast(`${mode === 'clock' ? 'Corner Clock' : 'Dynamic Island'} size: ${p.label} (${Math.round(p.scale * 100)}%)`);
    });
    container.appendChild(chip);
  });
}

function syncSizeControlsUI() {
  const iscale = clampViewScale('compact', state.settings.islandScale ?? 1);
  const cscale = clampViewScale('clock', state.settings.clockScale ?? 1);
  if (islandScaleSlider) {
    islandScaleSlider.value = String(iscale);
    syncSlider(islandScaleSlider);
  }
  if (islandSizeVal) islandSizeVal.textContent = `${Math.round(iscale * 100)}%`;
  if (clockScaleSlider) {
    clockScaleSlider.value = String(cscale);
    syncSlider(clockScaleSlider);
  }
  if (clockSizeVal) clockSizeVal.textContent = `${Math.round(cscale * 100)}%`;

  renderSizeChipsFor('compact', islandSizeChips);
  renderSizeChipsFor('clock', clockSizeChips);
  renderSizeChipsFor('clock', focusClockSizes);
  applyViewScaleUI();
}

function setViewScale(mode, rawScale, { notifyMain = true } = {}) {
  const next = clampViewScale(mode, rawScale);
  if (mode === 'clock') state.settings.clockScale = next;
  else state.settings.islandScale = next;

  syncSizeControlsUI();
  if (notifyMain) window.studyAPI.setViewScale(mode, next);
  persist();
}

function saveCurrentSizePreset(mode) {
  const cur = clampViewScale(mode, mode === 'clock' ? state.settings.clockScale : state.settings.islandScale);
  const pct = Math.round(cur * 100);
  const listKey = mode === 'clock' ? 'savedClockSizes' : 'savedIslandSizes';
  const existing = getAllSizePresets(mode);
  if (existing.some((p) => Math.abs(p.scale - cur) < 0.01)) {
    showToast(`${pct}% is already in your presets`);
    return;
  }
  const list = Array.isArray(state.settings[listKey]) ? state.settings[listKey] : [];
  list.push({ id: `sz-${Date.now()}`, label: `${pct}%`, scale: cur });
  state.settings[listKey] = list.slice(-8);
  persist();
  syncSizeControlsUI();
  showToast(`Saved ${mode === 'clock' ? 'Corner Clock' : 'Dynamic Island'} size (${pct}%)`);
}

function cycleSizePreset(mode) {
  const cur = clampViewScale(mode, mode === 'clock' ? state.settings.clockScale : state.settings.islandScale);
  const presets = getAllSizePresets(mode).slice().sort((a, b) => a.scale - b.scale);
  let idx = presets.findIndex((p) => p.scale > cur + 0.015);
  if (idx < 0) idx = 0;
  const next = presets[idx];
  setViewScale(mode, next.scale, { notifyMain: true });
}

function setViewMode(mode, notifyMain = true) {
  const safe = ['expanded', 'compact', 'clock'].includes(mode) ? mode : 'compact';
  state.viewMode = safe;
  appShell.classList.toggle('hidden', safe !== 'expanded');
  compactPill.classList.toggle('hidden', safe !== 'compact');
  cornerClock.classList.toggle('hidden', safe !== 'clock');
  applyViewScaleUI();

  const activeSurface = getActiveSurfaceEl();
  activeSurface.classList.remove('anim-enter', 'anim-exit');
  void activeSurface.offsetWidth;
  activeSurface.classList.add('anim-enter');

  if (notifyMain) {
    window.studyAPI.setViewMode(safe);
  }
  updateTimerUI();
  updateIslandAudioBar();
}

function expandTemporarilyForDialog() {
  if (state.viewMode !== 'expanded') {
    restoreViewAfterDialog = state.viewMode;
    setViewMode('expanded');
  }
}

function maybeRestoreViewAfterDialog() {
  if (restoreViewAfterDialog) {
    const prev = restoreViewAfterDialog;
    restoreViewAfterDialog = null;
    setViewMode(prev);
  }
}

function applyTheme(theme) {
  const safe = ['obsidian', 'prism', 'mist', 'emerald'].includes(theme) ? theme : 'obsidian';
  state.settings.theme = safe;
  document.documentElement.dataset.theme = safe;
  document.querySelectorAll('.theme-swatch').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeChoice === safe);
  });
  // Force immediate repaint of sliders, audio deck badges, and ALL open pop-out windows
  syncAllSliders();
  updateIslandAudioBar();
  updatePcMediaUI();
  if (window.studyAPI?.setTheme) window.studyAPI.setTheme(safe);
}

// =========================================================
// WEB AUDIO (CHIMES + OFFLINE SOUNDSCAPES)
// =========================================================
function ensureAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playChime() {
  try {
    const ctx = ensureAudioCtx();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.1;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.15, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.88);
    });
  } catch {}
}

function playTaskDoneSound(allDone = false) {
  try {
    const ctx = ensureAudioCtx();
    (allDone ? [587.33, 783.99, 987.77, 1174.66] : [659.25, 987.77]).forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.065;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  } catch {}
}

function getEffectiveAmbienceScale() {
  return state.ambienceMuted ? 0 : Math.max(0, Math.min(1, state.ambienceMasterVolume / 100));
}

function createNoiseSoundscape(type, initialVol) {
  const ctx = ensureAudioCtx();
  const bufferSize = ctx.sampleRate * 5;
  const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    if (type === 'rain') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.04;
        b6 = w * 0.115926;
      }
    } else if (type === 'brown' || type === 'ocean') {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const w = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * w) / 1.02;
        out[i] = lastOut * 2.2;
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const w = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.03 * w) / 1.03;
        const pop = Math.random() > 0.9993 ? (Math.random() * 0.55 - 0.275) : 0;
        out[i] = lastOut * 1.8 + pop;
      }
    }
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = type === 'rain' ? 1850 : type === 'brown' ? 320 : type === 'ocean' ? 540 : 950;

  const gain = ctx.createGain();
  const baseMult = type === 'rain' ? 0.65 : type === 'brown' ? 0.55 : type === 'ocean' ? 0.5 : 0.6;
  let currentVol = initialVol;
  gain.gain.value = currentVol * baseMult * getEffectiveAmbienceScale();

  let lfo = null;
  if (type === 'ocean') {
    lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.13;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
  }

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();

  return {
    stop: () => { try { source.stop(); } catch {} try { if (lfo) lfo.stop(); } catch {} },
    setVolume: (v) => { currentVol = Math.max(0, Math.min(1, v)); gain.gain.value = currentVol * baseMult * getEffectiveAmbienceScale(); },
    refreshMaster: () => { gain.gain.value = currentVol * baseMult * getEffectiveAmbienceScale(); },
  };
}

const SOUND_STREAMS = {
  chill: 'https://ice2.somafm.com/groovesalad-128-mp3',
  space: 'https://ice2.somafm.com/dronezone-128-mp3',
};

function createAmbientDroneFallback(key, initialVol) {
  const ctx = ensureAudioCtx();
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc1.type = 'sine';
  osc2.type = 'triangle';
  osc1.frequency.value = key === 'chill' ? 174 : 110;
  osc2.frequency.value = key === 'chill' ? 261.63 : 164.81;
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  let currentVol = initialVol;
  gain.gain.value = currentVol * 0.1 * getEffectiveAmbienceScale();
  osc1.connect(filter); osc2.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  osc1.start(); osc2.start();
  return {
    stop: () => { try { osc1.stop(); osc2.stop(); } catch {} },
    setVolume: (v) => { currentVol = Math.max(0, Math.min(1, v)); gain.gain.value = currentVol * 0.1 * getEffectiveAmbienceScale(); },
    refreshMaster: () => { gain.gain.value = currentVol * 0.1 * getEffectiveAmbienceScale(); },
  };
}

function createStreamAudio(key, btn, initialVol) {
  const audio = new Audio();
  audio.crossOrigin = 'anonymous';
  audio.preload = 'none';
  audio.src = SOUND_STREAMS[key];
  let stopped = false, fallback = null, currentVol = initialVol;
  audio.volume = currentVol * getEffectiveAmbienceScale();
  if (btn) btn.textContent = '...';

  const switchToFallback = () => {
    if (stopped || fallback) return;
    audio.pause(); audio.src = '';
    fallback = createAmbientDroneFallback(key, currentVol);
    if (btn) btn.textContent = 'Offline';
  };
  const timeoutId = setTimeout(switchToFallback, 5000);
  const onPlaying = () => { clearTimeout(timeoutId); if (!stopped && btn) btn.textContent = 'Live'; };
  const onError = () => { clearTimeout(timeoutId); switchToFallback(); };
  audio.addEventListener('playing', onPlaying);
  audio.addEventListener('error', onError);
  audio.play().catch(() => { clearTimeout(timeoutId); switchToFallback(); });

  return {
    stop: () => {
      stopped = true; clearTimeout(timeoutId);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('error', onError);
      audio.pause(); audio.src = '';
      if (fallback) fallback.stop();
    },
    setVolume: (v) => {
      currentVol = Math.max(0, Math.min(1, v));
      if (fallback) fallback.setVolume(currentVol);
      else audio.volume = currentVol * getEffectiveAmbienceScale();
    },
    refreshMaster: () => {
      if (fallback) fallback.refreshMaster();
      else audio.volume = currentVol * getEffectiveAmbienceScale();
    },
  };
}

function toggleAmbienceSound(key) {
  const btn = document.querySelector(`.sound-toggle[data-sound="${key}"]`);
  const card = btn?.closest('.sound-card');
  const slider = document.querySelector(`.sound-slider[data-sound="${key}"]`);
  const vol = Number(slider?.value ?? state.soundVolumes[key] ?? 0.5);

  if (activeSounds[key]) {
    activeSounds[key].stop();
    delete activeSounds[key];
    if (btn) btn.textContent = 'Off';
    card?.classList.remove('playing');
  } else {
    card?.classList.add('playing');
    if (key === 'chill' || key === 'space') {
      activeSounds[key] = createStreamAudio(key, btn, vol);
    } else {
      activeSounds[key] = createNoiseSoundscape(key, vol);
      if (btn) btn.textContent = 'On';
    }
    if (!state.pcMedia.playing && !state.localPlaying) state.islandAudioDeck = 'ambience';
  }
  syncAmbienceUI();
  updateIslandAudioBar();
}

function stopAllAmbience() { Object.keys(activeSounds).forEach((k) => toggleAmbienceSound(k)); }
function syncAmbienceUI() {
  ambienceStopAllBtn.classList.toggle('hidden', Object.keys(activeSounds).length === 0);
  updateAudioLiveIndicator();
}
function updateAudioLiveIndicator() {
  const anyPlaying = state.pcMedia.playing || state.localPlaying || Object.keys(activeSounds).length > 0;
  audioLiveDot.classList.toggle('hidden', !anyPlaying);
}

// =========================================================
// TIMER & UNLIMITED FLIP-CLOCK STOPWATCH ENGINE
// =========================================================
function getPinnedTask() {
  return state.tasks.find((t) => t.id === state.pinnedTaskId && !t.done) ||
    state.tasks.find((t) => t.id === state.pinnedTaskId) ||
    state.tasks.find((t) => !t.done) || null;
}

function reportTimerStateToMain() {
  if (window.studyAPI && typeof window.studyAPI.reportTimerState === 'function') {
    window.studyAPI.reportTimerState({ running: Boolean(state.running) });
  }
}

function stopTimerIntervalOnly() {
  const wasRunning = state.running;
  state.running = false;
  if (timerTickHandle) { clearInterval(timerTickHandle); timerTickHandle = null; }
  if (wasRunning) reportTimerStateToMain();
}

function startTimer() {
  if (state.running) return;
  if (focusSubView === 'analytics') {
    focusSubView = 'timer';
    syncTimerModeVisibility();
  }
  if (state.timerType === 'countdown' && state.remainingSecs <= 0) state.remainingSecs = state.durationSecs;
  state.running = true;
  reportTimerStateToMain();
  if (state.timerType === 'countdown') {
    timerTargetMs = Date.now() + state.remainingSecs * 1000;
  } else {
    stopwatchAnchorMs = Date.now() - state.stopwatchSecs * 1000;
  }

  timerTickHandle = setInterval(() => {
    if (!state.running) return;
    if (state.timerType === 'countdown') {
      const left = Math.max(0, Math.ceil((timerTargetMs - Date.now()) / 1000));
      if (left !== state.remainingSecs) {
        state.remainingSecs = left;
        updateTimerUI();
      }
      if (left <= 0) completeSession(true);
    } else {
      const elapsed = Math.floor((Date.now() - stopwatchAnchorMs) / 1000);
      if (elapsed !== state.stopwatchSecs) {
        state.stopwatchSecs = elapsed;
        updateTimerUI();
      }
    }
  }, 250);
  updateTimerUI();

  if (state.settings.autoMinimizeOnFocus && state.viewMode === 'expanded') {
    setTimeout(() => {
      if (state.running && state.viewMode === 'expanded') switchViewMode('compact');
    }, 180);
  }
}

function pauseTimer() {
  if (!state.running) return;
  if (state.timerType === 'countdown') {
    state.remainingSecs = Math.max(0, Math.ceil((timerTargetMs - Date.now()) / 1000));
  } else {
    state.stopwatchSecs = Math.floor((Date.now() - stopwatchAnchorMs) / 1000);
  }
  stopTimerIntervalOnly();
  updateTimerUI();
}

function toggleTimer() { if (state.running) pauseTimer(); else startTimer(); }

function resetTimer() {
  stopTimerIntervalOnly();
  if (state.timerType === 'countdown') state.remainingSecs = state.durationSecs;
  else state.stopwatchSecs = 0;
  updateTimerUI();
}

function nudgeTimer(deltaSecs) {
  if (state.timerType !== 'countdown') return;
  const nextRem = Math.max(10, state.remainingSecs + deltaSecs);
  const diff = nextRem - state.remainingSecs;
  state.remainingSecs = nextRem;
  if (state.remainingSecs > state.durationSecs) state.durationSecs = state.remainingSecs;
  if (state.running) timerTargetMs += diff * 1000;
  updateTimerUI();
}

function selectTimerPreset({ id, mode, secs, label }) {
  stopTimerIntervalOnly();
  state.timerType = 'countdown';
  state.presetId = id;
  state.mode = mode === 'break' ? 'break' : 'focus';
  state.durationSecs = Math.max(5, Math.round(secs));
  state.remainingSecs = state.durationSecs;
  state.label = label || (state.mode === 'break' ? 'Break' : 'Focus');
  syncTimerModeVisibility();
  updateTimerUI();
}

function completeSession(naturalFinish = false) {
  let elapsedSecs = 0;
  if (state.timerType === 'stopwatch') {
    elapsedSecs = state.running ? Math.floor((Date.now() - stopwatchAnchorMs) / 1000) : state.stopwatchSecs;
  } else {
    elapsedSecs = naturalFinish ? state.durationSecs : Math.max(0, state.durationSecs - state.remainingSecs);
  }
  stopTimerIntervalOnly();

  if (!naturalFinish && elapsedSecs < 30 && (state.mode === 'focus' || state.timerType === 'stopwatch')) {
    showToast('Study for at least 30s before logging a session.');
    updateTimerUI();
    return;
  }

  if (state.mode === 'focus' || state.timerType === 'stopwatch') {
    const loggedMins = Math.max(1, Math.round(elapsedSecs / 60));
    recordStudyMinutes(loggedMins);
    state.cycleCount += 1;
    const subj = (focusSubjectSelect && focusSubjectSelect.value) || 'General';
    if (window.studyAPI.saveStudySession) {
      window.studyAPI.saveStudySession({
        mode: state.timerType === 'stopwatch' ? 'stopwatch' : 'pomodoro',
        subject: subj,
        label: state.label || (state.timerType === 'stopwatch' ? 'Flip Clock' : 'Pomodoro'),
        durationSec: Math.max(30, elapsedSecs),
        endedAt: Date.now(),
      }).then((list) => {
        if (Array.isArray(list)) { studySessionsCache = list; if (focusSubView === 'analytics') renderAnalytics(); }
      }).catch(() => {});
    }
    window.studyAPI.notify('StudyFlow Session Logged', `Great work! +${loggedMins}m (${subj}) logged.`);
    showToast(`+${loggedMins}m (${subj}) logged!`);
  } else {
    window.studyAPI.notify('Break Finished', 'Ready to jump back into focus?');
    showToast('Break finished!');
  }

  playChime();

  if (state.timerType === 'stopwatch') {
    state.stopwatchSecs = 0;
  } else if (state.autoCycle) {
    if (state.mode === 'focus') {
      const isLong = state.cycleCount > 0 && state.cycleCount % 4 === 0;
      selectTimerPreset({
        id: isLong ? 'builtin-long' : 'builtin-short',
        mode: 'break',
        secs: isLong ? 15 * 60 : 5 * 60,
        label: isLong ? 'Long Rest' : 'Short Break',
      });
    } else {
      selectTimerPreset({ id: 'builtin-focus', mode: 'focus', secs: 25 * 60, label: 'Pomodoro' });
    }
    return;
  } else {
    state.remainingSecs = state.durationSecs;
  }
  updateTimerUI();
}

function triggerFlipAnim(el, newVal, prevVal) {
  if (!el) return;
  el.textContent = newVal;
  if (newVal !== prevVal) {
    el.classList.remove('tick');
    void el.offsetWidth;
    el.classList.add('tick');
  }
}

function syncTimerModeVisibility() {
  const isAn = focusSubView === 'analytics';
  const isSw = !isAn && state.timerType === 'stopwatch';
  modeCountdownBtn.classList.toggle('active', !isAn && !isSw);
  modeStopwatchBtn.classList.toggle('active', isSw);
  if (modeAnalyticsBtn) modeAnalyticsBtn.classList.toggle('active', isAn);
  if (analyticsStage) analyticsStage.classList.toggle('hidden', !isAn);
  countdownPresetsArea.classList.toggle('hidden', isAn || isSw);
  countdownStage.classList.toggle('hidden', isAn || isSw);
  nudgeRow.classList.toggle('hidden', isAn || isSw);
  if (autoCycleWrap) autoCycleWrap.classList.toggle('hidden', isAn || isSw);
  flipclockStage.classList.toggle('hidden', isAn || !isSw);
  const ctrlRow = document.querySelector('#tab-focus .timer-controls');
  if (ctrlRow) ctrlRow.classList.toggle('hidden', isAn);
  const hudCard = document.querySelector('#tab-focus .video-hud-card');
  if (hudCard) hudCard.classList.toggle('hidden', isAn);
  const pinnedCard = document.querySelector('#tab-focus .pinned-goal-card');
  if (pinnedCard) pinnedCard.classList.toggle('hidden', isAn);
  syncSubjectDropdown();

  document.querySelectorAll('#builtin-presets .preset-chip').forEach((chip) => {
    chip.classList.toggle('active', !isAn && !isSw && chip.dataset.presetId === state.presetId);
  });
  document.querySelectorAll('#custom-presets-list .saved-timer-chip').forEach((chip) => {
    chip.classList.toggle('active', !isAn && !isSw && chip.dataset.presetId === state.presetId);
  });
}

function syncSubjectDropdown() {
  if (!focusSubjectSelect) return;
  const prev = focusSubjectSelect.value || 'General';
  const names = ['General', ...state.shelves.map((s) => s.name).filter((n) => n && n !== 'General')];
  const unique = [...new Set(names)];
  focusSubjectSelect.innerHTML = '';
  unique.forEach((n) => {
    const o = document.createElement('option');
    o.value = n; o.textContent = n;
    focusSubjectSelect.appendChild(o);
  });
  focusSubjectSelect.value = unique.includes(prev) ? prev : 'General';
  if (typeof syncGlassSelect === 'function') syncGlassSelect(focusSubjectSelect);
}

function renderAnalytics() {
  if (!anHeatmapEl || !anSubjectsEl) return;
  const list = Array.isArray(studySessionsCache) ? studySessionsCache : [];
  const totalSec = list.reduce((s, x) => s + (Number(x.durationSec) || 0), 0);
  const weekCutoff = Date.now() - 7 * 86400000;
  const weekSec = list.filter((x) => (Number(x.endedAt) || 0) >= weekCutoff).reduce((s, x) => s + (Number(x.durationSec) || 0), 0);
  const fmtDur = (sec) => {
    const m = Math.round(sec / 60);
    return m >= 60 ? `${(m / 60).toFixed(1)}h` : `${m}m`;
  };
  anSessionsEl.textContent = String(list.length);
  anTotalEl.textContent = fmtDur(totalSec);
  anWeekEl.textContent = fmtDur(weekSec);

  const byDate = {};
  list.forEach((x) => { if (x.date) byDate[x.date] = (byDate[x.date] || 0) + (Number(x.durationSec) || 0); });
  const cell = 13, gap = 3, cols = 12, rows = 7;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${cols * (cell + gap) - gap} ${rows * (cell + gap) - gap}`);
  svg.setAttribute('class', 'an-heatmap-svg');
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today); d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const mins = Math.round((byDate[key] || 0) / 60);
    const idx = 83 - i;
    const c = Math.floor(idx / 7);
    const r = idx % 7;
    const lvl = mins === 0 ? 0 : mins < 25 ? 1 : mins < 60 ? 2 : mins < 120 ? 3 : 4;
    const rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('x', String(c * (cell + gap)));
    rect.setAttribute('y', String(r * (cell + gap)));
    rect.setAttribute('width', String(cell));
    rect.setAttribute('height', String(cell));
    rect.setAttribute('rx', '3');
    rect.setAttribute('class', `hm-cell hm-${lvl}`);
    rect.addEventListener('mouseenter', () => { if (anHoverInfoEl) anHoverInfoEl.textContent = `${key}: ${mins}m`; });
    svg.appendChild(rect);
  }
  anHeatmapEl.innerHTML = '';
  anHeatmapEl.appendChild(svg);

  anSubjectsEl.innerHTML = '';
  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'an-empty';
    empty.textContent = 'No completed sessions yet — finish a Pomodoro or log a Flip Clock session to see your breakdown.';
    anSubjectsEl.appendChild(empty);
    return;
  }
  const bySubj = {};
  list.forEach((x) => { const k = x.subject || 'General'; bySubj[k] = (bySubj[k] || 0) + (Number(x.durationSec) || 0); });
  const sorted = Object.entries(bySubj).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxSec = sorted[0][1] || 1;
  sorted.forEach(([subj, sec]) => {
    const row = document.createElement('div'); row.className = 'an-subj-row';
    const meta = document.createElement('div'); meta.className = 'an-subj-meta';
    const nEl = document.createElement('span'); nEl.textContent = subj;
    const vEl = document.createElement('strong'); vEl.textContent = fmtDur(sec);
    meta.append(nEl, vEl);
    const track = document.createElement('div'); track.className = 'an-subj-track';
    const fill = document.createElement('div'); fill.className = 'an-subj-fill';
    fill.style.width = `${Math.max(4, Math.round((sec / maxSec) * 100))}%`;
    track.appendChild(fill);
    row.append(meta, track);
    anSubjectsEl.appendChild(row);
  });
}

function renderCustomTimers() {
  customPresetsList.innerHTML = '';
  customPresetsWrap.classList.toggle('hidden', state.customTimers.length === 0);
  state.customTimers.forEach((t) => {
    const chip = document.createElement('div');
    chip.className = `saved-timer-chip${t.mode === 'break' ? ' is-break' : ''}${state.presetId === t.id && state.timerType === 'countdown' ? ' active' : ''}`;
    chip.dataset.presetId = t.id;
    chip.setAttribute('role', 'button');
    chip.tabIndex = 0;

    const dot = document.createElement('span');
    dot.className = 'chip-dot';
    const lbl = document.createElement('span');
    lbl.textContent = `${formatShortDuration(t.secs)} ${t.label}`;
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'saved-timer-del';
    del.textContent = '×';
    del.title = 'Delete saved timer';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      state.customTimers = state.customTimers.filter((x) => x.id !== t.id);
      if (state.presetId === t.id) state.presetId = 'manual';
      persist();
      renderCustomTimers();
      showToast(`Removed "${t.label}"`);
    });

    const activate = () => selectTimerPreset(t);
    chip.addEventListener('click', activate);
    chip.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
    chip.append(dot, lbl, del);
    customPresetsList.appendChild(chip);
  });
}

function updateTimerUI() {
  checkDayRollover();
  const isSw = state.timerType === 'stopwatch';
  const displaySecs = isSw ? state.stopwatchSecs : state.remainingSecs;
  const formatted = formatTimerClock(displaySecs, isSw);

  // Hub Countdown Display
  timerDisplay.textContent = formatTimerClock(state.remainingSecs, false);
  timerDisplay.classList.toggle('compact-digits', timerDisplay.textContent.length > 5);

  // Hub Unlimited Flip-Clock Stopwatch Cards
  const swH = String(Math.floor(state.stopwatchSecs / 3600)).padStart(2, '0');
  const swM = String(Math.floor((state.stopwatchSecs % 3600) / 60)).padStart(2, '0');
  const swS = String(state.stopwatchSecs % 60).padStart(2, '0');
  triggerFlipAnim(flipHh, swH, lastFlipH);
  triggerFlipAnim(flipMm, swM, lastFlipM);
  triggerFlipAnim(flipSs, swS, lastFlipS);
  lastFlipH = swH; lastFlipM = swM; lastFlipS = swS;

  // Compact Island & Transparent Corner Video Clock
  pillTime.textContent = formatted;
  cornerFlipClock.textContent = formatted;
  cornerModeTag.textContent = isSw ? 'FLIP CLOCK' : (state.label || 'FOCUS').toUpperCase().slice(0, 10);
  cornerDot.classList.toggle('running', state.running);
  cornerPlayBtn.innerHTML = state.running ? ICONS.pauseXs : ICONS.playXs;

  let dashFraction = 0;
  if (isSw) {
    dashFraction = 1 - ((state.stopwatchSecs % 60) / 60);
  } else if (state.durationSecs > 0) {
    dashFraction = Math.max(0, Math.min(1, (state.durationSecs - state.remainingSecs) / state.durationSecs));
  }
  timerRing.style.strokeDashoffset = RING_CIRCUMFERENCE * dashFraction;
  pillProgress.style.strokeDashoffset = PILL_CIRCUMFERENCE * dashFraction;

  modeLabel.textContent = (state.label || 'FOCUS').toUpperCase();
  startBtn.textContent = state.running
    ? 'Pause'
    : isSw
      ? (state.stopwatchSecs > 0 ? 'Resume Clock' : 'Start Flip Clock')
      : state.remainingSecs < state.durationSecs
        ? 'Resume'
        : state.mode === 'break'
          ? 'Start Break'
          : 'Start Focus';

  pillPlayBtn.innerHTML = state.running ? ICONS.pause : ICONS.play;
  statusDot.classList.toggle('running', state.running);
  islandDot.classList.toggle('running', state.running);

  const goal = Math.max(15, Number(state.settings.dailyGoalMinutes) || 120);
  todayBadge.textContent = `${state.todayMinutes}m today`;
  sessionCounter.textContent = `${state.todaySessions} session${state.todaySessions === 1 ? '' : 's'} • ${state.todayMinutes}/${goal}m`;
  flipSessionMeta.textContent = `${state.todayMinutes}m studied today • Goal ${goal}m • Unlimited count`;
  dailyGoalFill.style.width = `${Math.min(100, Math.round((state.todayMinutes / goal) * 100))}%`;

  if (state.streakDays > 0) {
    streakBadge.textContent = `${state.streakDays}d streak`;
    streakBadge.classList.remove('hidden');
  } else {
    streakBadge.classList.add('hidden');
  }

  const activeTask = getPinnedTask();
  if (activeTask) {
    const subs = Array.isArray(activeTask.subtasks) ? activeTask.subtasks : [];
    const subDone = subs.filter((s) => s.done).length;
    pinnedGoalText.textContent = subs.length > 0 ? `${activeTask.title} (${subDone}/${subs.length})` : activeTask.title;
  } else {
    pinnedGoalText.textContent = 'Select or add a task to pin here';
  }
  completePinnedBtn.classList.toggle('hidden', !activeTask || activeTask.done);
  pillTask.textContent = activeTask ? activeTask.title : (isSw ? 'Unlimited Flip Clock' : state.label);
}

// =========================================================
// HOLD & DROP STUDY SHELVES (MULTI-SHELF + WORKSPACE + EXPORT)
// =========================================================
function getActiveShelf() {
  let shelf = state.shelves.find((s) => s.id === state.activeShelfId);
  if (!shelf && state.shelves.length > 0) {
    shelf = state.shelves[0];
    state.activeShelfId = shelf.id;
  }
  return shelf || null;
}

function addItemsToActiveShelf(newItems) {
  const shelf = getActiveShelf();
  if (!shelf || !newItems.length) return;
  let added = 0;
  for (const item of newItems) {
    const dup = item.filePath && shelf.items.some((x) => x.filePath === item.filePath);
    if (!dup) {
      shelf.items.unshift(item);
      added++;
    }
  }
  if (added > 0) {
    persist();
    renderShelves();
    showToast(`Added ${added} item${added === 1 ? '' : 's'} to "${shelf.name}"`);
  } else {
    showToast('Already in this shelf');
  }
}

async function handleDropDataTransfer(dt) {
  if (!dt) return;
  // 1. Local files / folders dropped from Explorer or Desktop
  if (dt.files && dt.files.length > 0) {
    const paths = [];
    for (const f of Array.from(dt.files)) {
      const p = window.studyAPI.getPathForFile(f);
      if (p) paths.push(p);
    }
    if (paths.length > 0) {
      const inspected = await window.studyAPI.inspectDroppedPaths(paths);
      addItemsToActiveShelf(inspected);
      return;
    }
  }

  // 2. Dropped URL from browser address bar or link
  const uri = (dt.getData('text/uri-list') || '').split(/\r?\n/).find((l) => l && !l.startsWith('#'));
  const plain = (dt.getData('text/plain') || '').trim();
  const maybeUrl = uri || (/^https?:\/\/\S+$/i.test(plain) ? plain : '');

  if (maybeUrl) {
    let label = maybeUrl;
    try { label = new URL(maybeUrl).hostname.replace(/^www\./, ''); } catch {}
    addItemsToActiveShelf([{
      id: `url-${Date.now()}`,
      kind: 'url',
      name: label,
      ext: 'LINK',
      url: maybeUrl,
      addedAt: Date.now(),
    }]);
    return;
  }

  // 3. Dropped highlighted text / equation / citation snippet
  if (plain) {
    const firstLine = plain.split(/\r?\n/)[0].slice(0, 48);
    addItemsToActiveShelf([{
      id: `note-${Date.now()}`,
      kind: 'snippet',
      name: firstLine || 'Text Clip',
      ext: 'CLIP',
      content: plain,
      addedAt: Date.now(),
    }]);
  }
}

function getExtBadgeClass(item) {
  if (item.kind === 'folder') return 'folder';
  if (item.kind === 'url') return 'url';
  if (item.kind === 'snippet') return 'note';
  if ((item.ext || '').toUpperCase() === 'PDF') return 'pdf';
  return '';
}

function renderShelves() {
  const totalItems = state.shelves.reduce((acc, s) => acc + (s.items?.length || 0), 0);
  shelfCountPill.textContent = String(totalItems);

  shelfTabsList.innerHTML = '';
  state.shelves.forEach((s) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `shelf-tab-chip${s.id === state.activeShelfId ? ' active' : ''}`;
    btn.style.setProperty('--shelf-color', s.color || '#38bdf8');

    const dot = document.createElement('span');
    dot.className = 'shelf-color-dot-sm';
    const txt = document.createElement('span');
    txt.textContent = `${s.name} (${s.items.length})`;
    btn.append(dot, txt);
    btn.addEventListener('click', () => {
      state.activeShelfId = s.id;
      persist();
      renderShelves();
    });
    shelfTabsList.appendChild(btn);
  });

  const active = getActiveShelf();
  shelfItemsList.innerHTML = '';
  if (!active) return;

  activeShelfMeta.textContent = `${active.name} • ${active.items.length} item${active.items.length === 1 ? '' : 's'}`;
  shelfDeleteBtn.disabled = state.shelves.length <= 1;

  if (active.items.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = `Drop PDFs, lecture notes, code folders, links, or text quotes into "${active.name}".`;
    shelfItemsList.appendChild(empty);
    return;
  }

  active.items.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'shelf-item-card';
    li.draggable = true;

    const grip = document.createElement('span');
    grip.className = 'shelf-drag-grip';
    grip.textContent = '⋮⋮';
    grip.title = 'Drag out to Explorer, Chrome, Discord, Word...';

    li.addEventListener('dragstart', (e) => {
      if ((item.kind === 'file' || item.kind === 'folder') && item.filePath) {
        e.preventDefault();
        window.studyAPI.startFileDrag([item.filePath]);
      } else if (item.kind === 'url' && item.url) {
        isInternalShelfDrag = true;
        e.dataTransfer.effectAllowed = 'copyLink';
        e.dataTransfer.setData('text/uri-list', item.url);
        e.dataTransfer.setData('text/plain', item.url);
      } else if (item.kind === 'snippet') {
        isInternalShelfDrag = true;
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/plain', item.content || item.name || '');
      }
    });
    li.addEventListener('dragend', () => { isInternalShelfDrag = false; });

    const badge = document.createElement('span');
    badge.className = `file-ext-badge ${getExtBadgeClass(item)}`.trim();
    badge.textContent = (item.ext || item.kind || 'FILE').slice(0, 6);

    const meta = document.createElement('div');
    meta.className = 'shelf-item-meta';
    const nameEl = document.createElement('div');
    nameEl.className = 'shelf-item-name';
    nameEl.textContent = item.name;
    const subEl = document.createElement('div');
    subEl.className = 'shelf-item-sub';
    subEl.textContent = item.kind === 'snippet'
      ? item.content.slice(0, 80)
      : item.kind === 'url'
        ? item.url
        : `${formatFileSize(item.size)}${item.size ? ' • ' : ''}${item.filePath || ''}`;
    meta.append(nameEl, subEl);

    const actions = document.createElement('div');
    actions.className = 'shelf-item-actions';

    if (item.filePath) {
      const locBtn = document.createElement('button');
      locBtn.type = 'button';
      locBtn.className = 'task-action-btn';
      locBtn.title = 'Show in Folder';
      locBtn.textContent = '↗';
      locBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.studyAPI.showInFolder(item.filePath);
      });
      actions.appendChild(locBtn);
    }

    if (state.shelves.length > 1) {
      const mvBtn = document.createElement('button');
      mvBtn.type = 'button';
      mvBtn.className = 'task-action-btn';
      mvBtn.title = 'Move to next shelf';
      mvBtn.textContent = '⇄';
      mvBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const curIdx = state.shelves.findIndex((s) => s.id === active.id);
        const nextShelf = state.shelves[(curIdx + 1) % state.shelves.length];
        active.items = active.items.filter((x) => x.id !== item.id);
        nextShelf.items.unshift(item);
        persist();
        renderShelves();
        showToast(`Moved to "${nextShelf.name}"`);
      });
      actions.appendChild(mvBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'task-action-btn';
    delBtn.title = 'Remove from shelf';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      active.items = active.items.filter((x) => x.id !== item.id);
      persist();
      renderShelves();
    });
    actions.appendChild(delBtn);

    li.addEventListener('click', async () => {
      if (item.kind === 'snippet') {
        await window.studyAPI.writeClipboardText(item.content || '');
        showToast('Snippet copied to clipboard');
      } else if (item.kind === 'url') {
        const r = await window.studyAPI.openExternalUrl(item.url);
        if (!r?.ok) showToast(r?.error || 'Could not open URL');
      } else if (item.filePath) {
        const r = await window.studyAPI.openPath(item.filePath);
        if (!r?.ok) showToast(r?.error || 'Could not open file');
      }
    });

    li.append(grip, badge, meta, actions);
    shelfItemsList.appendChild(li);
  });
}

function wireDropTarget(el) {
  if (!el) return;
  let depth = 0;
  el.addEventListener('dragenter', (e) => {
    if (isInternalShelfDrag) return;
    e.preventDefault();
    depth++;
    el.classList.add('drag-over');
  });
  el.addEventListener('dragover', (e) => {
    if (isInternalShelfDrag) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  });
  el.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) el.classList.remove('drag-over');
  });
  el.addEventListener('drop', async (e) => {
    e.preventDefault();
    depth = 0;
    el.classList.remove('drag-over');
    if (isInternalShelfDrag) return;
    await handleDropDataTransfer(e.dataTransfer);
  });
}

// Prevent Electron window navigation if a file is dropped slightly outside targets
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => e.preventDefault());

// =========================================================
// AUDIO CONTROL CENTER (FIXED 1-CLICK SEEK + MIXER + LOCAL)
// =========================================================
function syncPcBridgeUI() {
  const on = Boolean(state.settings.pcAudioBridgeEnabled);
  if (pcBridgeToggle) pcBridgeToggle.checked = on;
  if (pcBridgeQuickBtn) {
    pcBridgeQuickBtn.textContent = on ? 'Bridge: On' : 'Bridge: Off';
    pcBridgeQuickBtn.classList.toggle('accent-pill', on);
  }
}

async function applyPcBridgeSetting(want) {
  const next = Boolean(want);
  state.settings.pcAudioBridgeEnabled = next;
  syncPcBridgeUI();
  const res = await window.studyAPI.setPcBridgeEnabled(next);
  if (!res?.ok) {
    state.settings.pcAudioBridgeEnabled = !next;
    syncPcBridgeUI();
    showToast('Could not update PC Media Bridge');
    return;
  }
  if (!next) {
    state.pcMedia = {
      running: false, playing: false, activeSessionId: '', appId: '',
      title: '', artist: '', display: '', position: 0, duration: 0, canSeek: false, sessions: [],
    };
    state.audioMixer = { masterVolume: 100, masterMuted: false, apps: [] };
    if (state.islandAudioDeck === 'pc') state.islandAudioDeck = 'local';
  }
  updatePcMediaUI();
  updateAudioMixerUI();
  updateIslandAudioBar();
  showToast(next ? 'PC Media & App Mixer enabled' : 'Course-Safe Mode: PC Bridge turned off');
}

function updatePcMediaUI() {
  const m = state.pcMedia;
  const bridgeOn = Boolean(state.settings.pcAudioBridgeEnabled);
  const label = formatAppName(m.appId);
  const badgeCls = getSourceBadgeClass(m.appId);

  syncPcBridgeUI();

  if (!bridgeOn) {
    hubMediaSource.textContent = 'PC Media';
    hubMediaSource.className = 'media-source';
    hubMediaStatus.textContent = 'Safe Mode';
    hubMediaTitle.textContent = 'Course-Safe Mode Active (Bridge Off)';
    hubMediaArtist.textContent = 'My Audio & Ambience run 100% offline • Click Bridge: Off above if you need PC controls';
    pcPlayBtn.innerHTML = ICONS.play;
    mediaSessionsBar.innerHTML = '';
    mediaSessionsBar.classList.add('hidden');
    pcSeekSlider.disabled = true;
    pcSeekSlider.value = '0';
    syncSlider(pcSeekSlider);
    pcTimeCur.textContent = '0:00';
    pcTimeDur.textContent = '0:00';
    updateAudioLiveIndicator();
    updateIslandAudioBar();
    return;
  }

  hubMediaSource.textContent = m.running ? label : 'PC Media';
  hubMediaSource.className = `media-source ${m.running ? badgeCls : ''}`.trim();
  hubMediaStatus.textContent = m.running ? (m.playing ? 'Playing' : 'Paused') : 'Idle';

  hubMediaTitle.textContent = m.running ? (m.title || m.display || `${label} Media`) : 'No media playing on PC';
  hubMediaArtist.textContent = m.running
    ? (m.artist || `${label} • ${m.playing ? 'Playing' : 'Paused'}`)
    : 'Open Spotify, YouTube, Brave, Chrome, or VLC';
  pcPlayBtn.innerHTML = m.playing ? ICONS.pause : ICONS.play;

  mediaSessionsBar.innerHTML = '';
  if (m.sessions.length > 1) {
    mediaSessionsBar.classList.remove('hidden');
    m.sessions.forEach((s) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `session-chip${s.id === m.activeSessionId ? ' active' : ''}`;
      btn.textContent = `${formatAppName(s.id)}${s.playing ? ' • Live' : ''}`;
      btn.addEventListener('click', () => window.studyAPI.mediaSelectSession(s.id));
      mediaSessionsBar.appendChild(btn);
    });
  } else {
    mediaSessionsBar.classList.add('hidden');
  }

  const hasTimeline = m.running && m.duration > 0;
  pcSeekSlider.disabled = !(hasTimeline && m.canSeek);
  // Protect against stale poll snapping slider back right after user seeks!
  if (!isSeekingPc && Date.now() >= pcSeekLockUntil) {
    pcSeekSlider.max = String(hasTimeline ? m.duration : 100);
    pcSeekSlider.value = String(hasTimeline ? Math.min(m.position, m.duration) : 0);
    syncSlider(pcSeekSlider);
    pcTimeCur.textContent = formatMediaTime(hasTimeline ? m.position : 0);
    pcTimeDur.textContent = formatMediaTime(hasTimeline ? m.duration : 0);
  }

  updateAudioLiveIndicator();
  updateIslandAudioBar();
}

function updateAudioMixerUI() {
  const { masterVolume, masterMuted, apps } = state.audioMixer;
  if (!isDraggingMasterVol) {
    masterVolSlider.value = String(masterVolume);
    syncSlider(masterVolSlider);
  }
  masterVolPct.textContent = masterMuted ? 'Muted' : `${masterVolume}%`;
  masterMuteBtn.innerHTML = masterMuted ? ICONS.volOff : ICONS.volOn;
  masterMuteBtn.classList.toggle('muted', masterMuted);

  appMixerList.innerHTML = '';
  if (!state.settings.pcAudioBridgeEnabled) {
    const empty = document.createElement('div');
    empty.className = 'mixer-empty';
    empty.textContent = 'Course-Safe Mode active (0 background PowerShell processes). Turn on Bridge above to control external app volumes.';
    appMixerList.appendChild(empty);
    return;
  }
  if (!apps || apps.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'mixer-empty';
    empty.textContent = 'Play audio in any app (Browser, Spotify, VLC) to adjust per-app volume here.';
    appMixerList.appendChild(empty);
  } else {
    apps.forEach((appItem) => {
      const row = document.createElement('div');
      row.className = 'mixer-row';

      const muteBtn = document.createElement('button');
      muteBtn.type = 'button';
      muteBtn.className = `icon-btn-sm${appItem.muted ? ' muted' : ''}`;
      muteBtn.innerHTML = appItem.muted ? ICONS.volOff : ICONS.volOn;
      muteBtn.addEventListener('click', () => {
        appItem.muted = !appItem.muted;
        window.studyAPI.setAppMute({ pid: appItem.pid, processName: appItem.processName, muted: appItem.muted });
        updateAudioMixerUI();
      });

      const nameEl = document.createElement('span');
      nameEl.className = 'mixer-app-name';
      nameEl.textContent = formatAppName(appItem.processName);

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.className = 'glass-slider';
      slider.min = '0';
      slider.max = '100';
      slider.step = '1';
      slider.value = String(appItem.volume);
      syncSlider(slider);

      const pct = document.createElement('span');
      pct.className = 'vol-readout';
      pct.textContent = appItem.muted ? 'Off' : `${appItem.volume}%`;

      slider.addEventListener('input', () => {
        const val = Number(slider.value);
        appItem.volume = val;
        appItem.muted = false;
        pct.textContent = `${val}%`;
        syncSlider(slider);
        clearTimeout(volThrottleTimer);
        volThrottleTimer = setTimeout(() => {
          window.studyAPI.setAppVolume({ pid: appItem.pid, processName: appItem.processName, volume: val });
        }, 40);
      });

      row.append(muteBtn, nameEl, slider, pct);
      appMixerList.appendChild(row);
    });
  }
  updateIslandAudioBar();
}

function getActiveAudioGroup() {
  let grp = state.audioGroups.find((g) => g.id === state.activeAudioGroupId);
  if (!grp && state.audioGroups.length > 0) {
    grp = state.audioGroups[0];
    state.activeAudioGroupId = grp.id;
  }
  return grp || null;
}

function syncActiveAudioGroupRef() {
  const grp = getActiveAudioGroup();
  state.localTracks = grp ? (grp.tracks || []) : [];
  if (state.playingTrack) {
    const idx = state.localTracks.findIndex((t) => t.filePath === state.playingTrack.filePath);
    state.localIndex = idx;
  } else {
    state.localIndex = state.localTracks.length > 0 ? 0 : -1;
  }
}

function applyLocalAudioVolume() {
  localAudio.volume = state.localMuted ? 0 : Math.max(0, Math.min(1, state.localVolume / 100));
  localVolSlider.value = String(state.localVolume);
  syncSlider(localVolSlider);
  localVolPct.textContent = state.localMuted ? 'Muted' : `${state.localVolume}%`;
  localMuteBtn.innerHTML = state.localMuted ? ICONS.volOff : ICONS.volOn;
  localMuteBtn.classList.toggle('muted', state.localMuted);
}

function loadLocalTrack(index, autoPlay = false) {
  syncActiveAudioGroupRef();
  if (state.localTracks.length === 0 || index < 0) {
    state.localIndex = -1;
    state.playingTrack = null;
    state.localPlaying = false;
    localAudio.pause();
    localAudio.src = '';
    updateLocalPlayerUI();
    return;
  }
  const safeIdx = ((index % state.localTracks.length) + state.localTracks.length) % state.localTracks.length;
  state.localIndex = safeIdx;
  const track = state.localTracks[safeIdx];
  state.playingTrack = track;
  localAudio.src = track.fileUrl;
  localAudio.load();
  applyLocalAudioVolume();
  if (autoPlay) {
    localAudio.play().then(() => {
      state.localPlaying = true;
      state.islandAudioDeck = 'local';
      updateLocalPlayerUI();
    }).catch(() => showToast('Could not play this audio file'));
  }
  updateLocalPlayerUI();
}

function toggleLocalPlay() {
  syncActiveAudioGroupRef();
  if (state.localTracks.length === 0) {
    const grp = getActiveAudioGroup();
    if (grp?.folderPath) showToast('No audio files found in this folder');
    else addLocalAudioBtn.click();
    return;
  }
  if (!state.playingTrack || !localAudio.src) {
    loadLocalTrack(0, true);
    return;
  }
  if (localAudio.paused) {
    localAudio.play().then(() => { state.localPlaying = true; state.islandAudioDeck = 'local'; updateLocalPlayerUI(); }).catch(() => {});
  } else {
    localAudio.pause(); state.localPlaying = false; updateLocalPlayerUI();
  }
}

function renderAudioGroups() {
  audioGroupsList.innerHTML = '';
  state.audioGroups.forEach((grp) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `shelf-tab-chip${grp.id === state.activeAudioGroupId ? ' active' : ''}`;
    btn.style.setProperty('--shelf-color', grp.color || '#818cf8');

    const dot = document.createElement('span');
    dot.className = 'shelf-color-dot-sm';
    const txt = document.createElement('span');
    const prefix = grp.folderPath ? '📁 ' : '';
    txt.textContent = `${prefix}${grp.name} (${(grp.tracks || []).length})`;
    btn.append(dot, txt);
    btn.addEventListener('click', () => {
      state.activeAudioGroupId = grp.id;
      syncActiveAudioGroupRef();
      persist();
      updateLocalPlayerUI();
    });
    audioGroupsList.appendChild(btn);
  });

  const active = getActiveAudioGroup();
  const isFolder = Boolean(active?.folderPath);
  localGroupBadge.textContent = active ? active.name : 'My Audio';
  rescanAudioFolderBtn.classList.toggle('hidden', !isFolder);
  openAudioFolderBtn.classList.toggle('hidden', !isFolder);
  addLocalAudioBtn.classList.toggle('hidden', isFolder);
  deleteAudioGroupBtn.disabled = state.audioGroups.length <= 1;

  if (isFolder) {
    localFolderBar.textContent = `Linked Folder: ${active.folderPath}`;
    localFolderBar.title = active.folderPath;
    localFolderBar.classList.remove('hidden');
  } else {
    localFolderBar.classList.add('hidden');
  }
}

function updateLocalPlayerUI() {
  syncActiveAudioGroupRef();
  const grp = getActiveAudioGroup();
  const track = state.playingTrack || state.localTracks[state.localIndex] || null;
  localTrackTitle.textContent = track ? track.name : `Empty shelf: ${grp?.name || 'My Audio'}`;
  localTrackSub.textContent = track
    ? `${track.ext || 'AUDIO'} • ${state.localIndex >= 0 ? `Track ${state.localIndex + 1} of ${state.localTracks.length}` : 'Playing from another shelf'}`
    : (grp?.folderPath ? 'No supported audio files found in this folder' : 'Click "+ Folder" to link a music folder or "+ Files" to add tracks');
  localPlayBtn.innerHTML = state.localPlaying ? ICONS.pause : ICONS.play;
  localLoopBtn.textContent = ({ all: 'Loop: All', one: 'Loop: One', off: 'Loop: Off' })[state.localLoop] || 'Loop: All';

  const dur = Number.isFinite(localAudio.duration) ? localAudio.duration : 0;
  localSeekSlider.disabled = !state.playingTrack || dur <= 0;
  if (!isSeekingLocal) {
    localSeekSlider.max = String(dur > 0 ? dur : 100);
    localSeekSlider.value = String(dur > 0 ? localAudio.currentTime : 0);
    syncSlider(localSeekSlider);
    localTimeCur.textContent = formatMediaTime(localAudio.currentTime || 0);
    localTimeDur.textContent = formatMediaTime(dur);
  }
  renderAudioGroups();
  renderLocalPlaylist();
  updateAudioLiveIndicator();
  updateIslandAudioBar();
}

function renderLocalPlaylist() {
  localPlaylistEl.innerHTML = '';
  const grp = getActiveAudioGroup();
  const isFolder = Boolean(grp?.folderPath);

  if (state.localTracks.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-state';
    li.textContent = isFolder
      ? 'No MP3/WAV/M4A/OGG/FLAC files inside this linked folder. Click Refresh after adding files.'
      : 'Click "+ Folder" to link an entire Windows audio folder, or "+ Files" to add tracks to this shelf.';
    localPlaylistEl.appendChild(li);
    return;
  }

  state.localTracks.forEach((track, idx) => {
    const isPlayingThis = state.playingTrack && state.playingTrack.filePath === track.filePath;
    const li = document.createElement('li');
    li.className = `playlist-item${isPlayingThis ? ' active' : ''}`;
    li.addEventListener('click', () => loadLocalTrack(idx, true));

    const name = document.createElement('span');
    name.className = 'playlist-name';
    name.textContent = `${isPlayingThis && state.localPlaying ? '▶ ' : `${idx + 1}. `}${track.name}`;
    const ext = document.createElement('span');
    ext.className = 'playlist-ext';
    ext.textContent = track.ext || 'AUD';
    li.append(name, ext);

    if (!isFolder) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'task-action-btn';
      del.textContent = '×';
      del.title = 'Remove from shelf';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        grp.tracks.splice(idx, 1);
        if (isPlayingThis) loadLocalTrack(grp.tracks.length ? Math.min(idx, grp.tracks.length - 1) : -1, false);
        persist();
        updateLocalPlayerUI();
      });
      li.appendChild(del);
    }

    localPlaylistEl.appendChild(li);
  });
}

function updateIslandAudioBar() {
  const deck = state.islandAudioDeck;
  if (deck === 'local') {
    const grp = getActiveAudioGroup();
    const track = state.playingTrack || state.localTracks[state.localIndex];
    islandAudioModeBtn.textContent = (grp?.name || 'My Audio').slice(0, 12);
    islandAudioModeBtn.className = 'media-source local no-drag';
    islandMediaTitle.textContent = track ? track.name : 'Click Play to add audio';
    mediaEq.classList.toggle('playing', state.localPlaying);
    islandPlayMediaBtn.innerHTML = state.localPlaying ? ICONS.pauseXs : ICONS.playXs;
    islandMuteBtn.innerHTML = state.localMuted ? ICONS.volOffXs : ICONS.volOnXs;
    islandMuteBtn.classList.toggle('muted', state.localMuted);
    islandVolumeSlider.value = String(state.localVolume);
    syncSlider(islandVolumeSlider);
    return;
  }
  if (deck === 'ambience') {
    const keys = Object.keys(activeSounds);
    const names = { rain: 'Rain', brown: 'Brown Noise', ocean: 'Ocean', fire: 'Fireplace', chill: 'Chill Beats', space: 'Deep Space' };
    islandAudioModeBtn.textContent = 'Ambience';
    islandAudioModeBtn.className = 'media-source ambience no-drag';
    islandMediaTitle.textContent = keys.length ? keys.map((k) => names[k] || k).join(' + ') : 'Click Play for Gentle Rain';
    mediaEq.classList.toggle('playing', keys.length > 0 && !state.ambienceMuted);
    islandPlayMediaBtn.innerHTML = keys.length > 0 ? ICONS.pauseXs : ICONS.playXs;
    islandMuteBtn.innerHTML = state.ambienceMuted ? ICONS.volOffXs : ICONS.volOnXs;
    islandMuteBtn.classList.toggle('muted', state.ambienceMuted);
    islandVolumeSlider.value = String(state.ambienceMasterVolume);
    syncSlider(islandVolumeSlider);
    return;
  }
  const m = state.pcMedia;
  if (!state.settings.pcAudioBridgeEnabled) {
    islandAudioModeBtn.textContent = 'PC (Off)';
    islandAudioModeBtn.className = 'media-source no-drag';
    islandMediaTitle.textContent = 'Safe Mode — Click badge for My Audio / Ambience';
    mediaEq.classList.remove('playing');
    islandPlayMediaBtn.innerHTML = ICONS.playXs;
    islandMuteBtn.innerHTML = ICONS.volOnXs;
    islandMuteBtn.classList.remove('muted');
    return;
  }
  const label = m.running ? formatAppName(m.appId) : 'PC Media';
  islandAudioModeBtn.textContent = label;
  islandAudioModeBtn.className = `media-source ${m.running ? getSourceBadgeClass(m.appId) : ''} no-drag`.trim();
  islandMediaTitle.textContent = m.running ? (m.display || m.title || `${label} • ${m.playing ? 'Playing' : 'Paused'}`) : 'No active PC media';
  mediaEq.classList.toggle('playing', m.running && m.playing);
  islandPlayMediaBtn.innerHTML = m.playing ? ICONS.pauseXs : ICONS.playXs;
  islandMuteBtn.innerHTML = state.audioMixer.masterMuted ? ICONS.volOffXs : ICONS.volOnXs;
  islandMuteBtn.classList.toggle('muted', state.audioMixer.masterMuted);
  if (!isDraggingMasterVol) {
    islandVolumeSlider.value = String(state.audioMixer.masterVolume);
    syncSlider(islandVolumeSlider);
  }
}

// =========================================================
// STEM TOOLS: QUICK SOLVER HISTORY & MULTI-SLOT CLIPBOARD
// =========================================================
function renderCalcHistory() {
  calcHistoryEl.innerHTML = '';
  if (state.calcHistory.length === 0) {
    const wrap = document.createElement('div');
    wrap.className = 'calc-empty-prompt';
    const lbl = document.createElement('span');
    lbl.className = 'calc-empty-lbl';
    lbl.textContent = 'Quick Try — click to solve or graph';
    const chips = document.createElement('div');
    chips.className = 'calc-empty-chips';
    [
      { expr: '1/x + x = 5 => x^2 + 1/x^2', graph: false },
      { expr: 'factor(360)', graph: false },
      { expr: '25 C to K', graph: false },
      { expr: 'f(x) = 3x', graph: true },
    ].forEach((ex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'calc-try-chip';
      btn.textContent = ex.expr;
      btn.addEventListener('click', () => {
        calcCompInput.value = ex.expr;
        if (ex.graph) {
          window.studyAPI.openCalcWindow({ expr: ex.expr, mode: 'graph' });
        } else {
          calcCompForm.requestSubmit();
        }
      });
      chips.appendChild(btn);
    });
    wrap.append(lbl, chips);
    calcHistoryEl.appendChild(wrap);
    return;
  }
  state.calcHistory.slice(0, 6).forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'calc-hist-row';
    const ex = document.createElement('span');
    ex.className = 'calc-hist-expr';
    ex.textContent = entry.expr;
    const res = document.createElement('span');
    res.className = 'calc-hist-res';
    res.textContent = `= ${entry.result}`;
    row.append(ex, res);
    row.addEventListener('click', () => {
      calcCompInput.value = entry.expr;
      calcCompResult.textContent = entry.full || entry.result;
      calcCompInput.focus();
    });
    calcHistoryEl.appendChild(row);
  });
}

// Multi-Slot Study Clipboard
function renderClipSlots() {
  clipSlotsList.innerHTML = '';
  if (state.clipSlots.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'Copy an equation, code block, or quote, then click "+ Capture Clipboard" to save multiple clips side by side.';
    clipSlotsList.appendChild(empty);
    return;
  }
  state.clipSlots.forEach((slot, idx) => {
    const row = document.createElement('div');
    row.className = 'clip-slot-row';
    const num = document.createElement('span');
    num.className = 'clip-slot-num';
    num.textContent = `#${idx + 1}`;
    const txt = document.createElement('span');
    txt.className = 'clip-slot-text';
    txt.textContent = slot.text.replace(/\s+/g, ' ');
    txt.title = slot.text;
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'task-action-btn';
    del.textContent = '×';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      state.clipSlots = state.clipSlots.filter((c) => c.id !== slot.id);
      persist();
      renderClipSlots();
    });
    row.addEventListener('click', async () => {
      await window.studyAPI.writeClipboardText(slot.text);
      showToast(`Copied Slot #${idx + 1}`);
    });
    row.append(num, txt, del);
    clipSlotsList.appendChild(row);
  });
}

// =========================================================
// TASKS (CATEGORIES + AUTO-COMPLETING NESTED SUBTASKS) & NOTES
// =========================================================
function getCategoryById(catId) {
  return state.taskCategories.find((c) => c.id === catId) || state.taskCategories[0] || { id: 'study', name: 'Study', color: '#38bdf8' };
}

function renderTaskCategories() {
  if (!taskCatsList || !taskCatSelect) return;
  taskCatsList.innerHTML = '';

  // "All" pill first
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `shelf-tab-chip${state.activeTaskCat === 'all' ? ' active' : ''}`;
  allBtn.style.setProperty('--shelf-color', '#38bdf8');
  allBtn.innerHTML = `<span class="shelf-color-dot-sm"></span><span>All (${state.tasks.length})</span>`;
  allBtn.addEventListener('click', () => {
    state.activeTaskCat = 'all';
    persist();
    renderTasks();
  });
  taskCatsList.appendChild(allBtn);

  state.taskCategories.forEach((cat) => {
    const count = state.tasks.filter((t) => (t.categoryId || state.taskCategories[0]?.id) === cat.id).length;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `shelf-tab-chip${state.activeTaskCat === cat.id ? ' active' : ''}`;
    btn.style.setProperty('--shelf-color', cat.color || '#818cf8');

    const dot = document.createElement('span');
    dot.className = 'shelf-color-dot-sm';
    const lbl = document.createElement('span');
    lbl.textContent = `${cat.name} (${count})`;
    btn.append(dot, lbl);

    if (state.taskCategories.length > 1 && !['study', 'tasks'].includes(cat.id)) {
      const x = document.createElement('span');
      x.className = 'cat-del-x';
      x.textContent = '×';
      x.title = `Delete "${cat.name}"`;
      x.addEventListener('click', (e) => {
        e.stopPropagation();
        const fallbackId = state.taskCategories.find((c) => c.id !== cat.id)?.id || 'study';
        state.tasks.forEach((t) => { if (t.categoryId === cat.id) t.categoryId = fallbackId; });
        state.taskCategories = state.taskCategories.filter((c) => c.id !== cat.id);
        if (state.activeTaskCat === cat.id) state.activeTaskCat = 'all';
        persist();
        renderTasks();
        showToast(`Removed category "${cat.name}"`);
      });
      btn.appendChild(x);
    }

    btn.addEventListener('click', () => {
      state.activeTaskCat = cat.id;
      persist();
      renderTasks();
    });
    taskCatsList.appendChild(btn);
  });

  // Sync category dropdown on Add Task form
  const prevVal = taskCatSelect.value;
  taskCatSelect.innerHTML = '';
  state.taskCategories.forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat.id;
    opt.textContent = cat.name;
    opt.dataset.color = cat.color || '#38bdf8';
    taskCatSelect.appendChild(opt);
  });
  if (state.activeTaskCat !== 'all' && state.taskCategories.some((c) => c.id === state.activeTaskCat)) {
    taskCatSelect.value = state.activeTaskCat;
  } else if (state.taskCategories.some((c) => c.id === prevVal)) {
    taskCatSelect.value = prevVal;
  } else if (state.taskCategories[0]) {
    taskCatSelect.value = state.taskCategories[0].id;
  }
  syncGlassSelect(taskCatSelect);
}

function renderTasks(focusSubtaskTaskId = null) {
  renderTaskCategories();
  taskList.innerHTML = '';

  const allUndone = state.tasks.filter((t) => !t.done).length;
  taskCountPill.textContent = String(allUndone);

  const visibleTasks = state.activeTaskCat === 'all'
    ? state.tasks
    : state.tasks.filter((t) => (t.categoryId || state.taskCategories[0]?.id) === state.activeTaskCat);

  const total = visibleTasks.length;
  const doneCount = visibleTasks.filter((t) => t.done).length;
  const activeCatObj = state.activeTaskCat === 'all' ? null : getCategoryById(state.activeTaskCat);
  if (tasksFilterLabel) tasksFilterLabel.textContent = activeCatObj ? `${activeCatObj.name} Progress` : 'All Tasks';
  tasksProgressText.textContent = `${doneCount} / ${total}`;
  tasksProgressFill.style.width = total > 0 ? `${Math.round((doneCount / total) * 100)}%` : '0%';
  clearDoneTasksBtn.classList.toggle('hidden', doneCount === 0);

  if (total === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = activeCatObj ? `No tasks in "${activeCatObj.name}" yet.` : 'No tasks yet.';
    taskList.appendChild(empty);
    return;
  }

  visibleTasks.forEach((task) => {
    if (!Array.isArray(task.subtasks)) task.subtasks = [];
    const cat = getCategoryById(task.categoryId);
    const subTotal = task.subtasks.length;
    const subDone = task.subtasks.filter((s) => s.done).length;
    const showSubs = Boolean(task.expanded) || focusSubtaskTaskId === task.id;

    const li = document.createElement('li');
    li.className = `task-item has-subs${task.done ? ' done' : ''}${task.id === state.pinnedTaskId ? ' pinned' : ''}`;

    const mainRow = document.createElement('div');
    mainRow.className = 'task-main-row';

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'task-check';
    cb.checked = task.done;
    cb.addEventListener('change', () => {
      task.done = cb.checked;
      if (task.subtasks.length > 0) {
        if (task.done) task.subtasks.forEach((st) => { st.done = true; });
        else if (task.subtasks.every((st) => st.done)) task.subtasks.forEach((st) => { st.done = false; });
      }
      if (task.done) playTaskDoneSound(visibleTasks.every((t) => t.done));
      persist(); renderTasks(); updateTimerUI();
    });

    const span = document.createElement('span');
    span.className = 'task-title';
    span.textContent = task.title;
    span.addEventListener('dblclick', () => {
      const editInput = document.createElement('input');
      editInput.type = 'text';
      editInput.className = 'task-edit-input';
      editInput.value = task.title;
      editInput.maxLength = 90;
      const commit = () => {
        const nv = editInput.value.trim();
        if (nv) task.title = nv;
        persist(); renderTasks(); updateTimerUI();
      };
      editInput.addEventListener('blur', commit);
      editInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') renderTasks();
      });
      mainRow.replaceChild(editInput, span);
      editInput.focus(); editInput.select();
    });

    mainRow.append(cb, span);

    if (state.activeTaskCat === 'all' && cat) {
      const catBadge = document.createElement('span');
      catBadge.className = 'task-cat-badge';
      catBadge.style.setProperty('--tcat', cat.color || '#38bdf8');
      catBadge.textContent = cat.name;
      mainRow.appendChild(catBadge);
    }

    if (subTotal > 0) {
      const progBtn = document.createElement('button');
      progBtn.type = 'button';
      progBtn.className = `sub-prog-pill${subDone === subTotal ? ' all-done' : ''}`;
      progBtn.textContent = `${subDone}/${subTotal} ${showSubs ? '▾' : '▸'}`;
      progBtn.title = 'Toggle subtasks';
      progBtn.addEventListener('click', () => {
        task.expanded = !task.expanded;
        renderTasks();
      });
      mainRow.appendChild(progBtn);
    }

    const addSubBtn = document.createElement('button');
    addSubBtn.type = 'button';
    addSubBtn.className = 'task-action-btn';
    addSubBtn.textContent = '+';
    addSubBtn.title = 'Add subtask';
    addSubBtn.addEventListener('click', () => {
      task.expanded = true;
      renderTasks(task.id);
    });

    const pinTaskBtn = document.createElement('button');
    pinTaskBtn.type = 'button';
    pinTaskBtn.className = 'task-action-btn';
    pinTaskBtn.textContent = task.id === state.pinnedTaskId ? '★' : '☆';
    pinTaskBtn.title = 'Pin as Active Goal';
    pinTaskBtn.addEventListener('click', () => {
      state.pinnedTaskId = state.pinnedTaskId === task.id ? null : task.id;
      persist(); renderTasks(); updateTimerUI();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'task-action-btn';
    delBtn.textContent = '×';
    delBtn.title = 'Delete task';
    delBtn.addEventListener('click', () => {
      state.tasks = state.tasks.filter((t) => t.id !== task.id);
      if (state.pinnedTaskId === task.id) state.pinnedTaskId = null;
      persist(); renderTasks(); updateTimerUI();
    });

    mainRow.append(addSubBtn, pinTaskBtn, delBtn);
    li.appendChild(mainRow);

    // Nested Subtasks Box
    if (showSubs) {
      const subBox = document.createElement('div');
      subBox.className = 'subtasks-box';

      task.subtasks.forEach((st) => {
        const sRow = document.createElement('div');
        sRow.className = `subtask-row${st.done ? ' done' : ''}`;

        const scb = document.createElement('input');
        scb.type = 'checkbox';
        scb.className = 'subtask-check';
        scb.checked = st.done;
        scb.addEventListener('change', () => {
          st.done = scb.checked;
          // Auto-complete parent task when ALL subtasks are completed!
          if (task.subtasks.length > 0 && task.subtasks.every((x) => x.done)) {
            if (!task.done) {
              task.done = true;
              playTaskDoneSound(true);
              showToast(`All subtasks done — completed "${task.title}"!`);
            }
          } else if (task.done) {
            task.done = false;
          }
          persist(); renderTasks(); updateTimerUI();
        });

        const stTitle = document.createElement('span');
        stTitle.className = 'subtask-title';
        stTitle.textContent = st.title;

        const stDel = document.createElement('button');
        stDel.type = 'button';
        stDel.className = 'task-action-btn';
        stDel.textContent = '×';
        stDel.title = 'Remove subtask';
        stDel.addEventListener('click', () => {
          task.subtasks = task.subtasks.filter((x) => x.id !== st.id);
          if (task.subtasks.length > 0 && task.subtasks.every((x) => x.done) && !task.done) {
            task.done = true;
            playTaskDoneSound(true);
          }
          persist(); renderTasks(); updateTimerUI();
        });

        sRow.append(scb, stTitle, stDel);
        subBox.appendChild(sRow);
      });

      const subForm = document.createElement('form');
      subForm.className = 'subtask-add-form';
      const subInp = document.createElement('input');
      subInp.type = 'text';
      subInp.className = 'subtask-add-input';
      subInp.placeholder = 'Subtask...';
      subInp.maxLength = 80;
      const subSubmit = document.createElement('button');
      subSubmit.type = 'submit';
      subSubmit.className = 'subtask-add-btn';
      subSubmit.textContent = '+ Add';
      subForm.append(subInp, subSubmit);
      subForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const stText = subInp.value.trim();
        if (!stText) return;
        task.subtasks.push({ id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, title: stText, done: false });
        if (task.done) task.done = false;
        task.expanded = true;
        persist();
        renderTasks(task.id);
        updateTimerUI();
      });
      subBox.appendChild(subForm);
      li.appendChild(subBox);

      if (focusSubtaskTaskId === task.id) {
        setTimeout(() => subInp.focus(), 10);
      }
    }

    taskList.appendChild(li);
  });
}

function updateNotesCounter() {
  const words = scratchpad.value.trim() ? scratchpad.value.trim().split(/\s+/).length : 0;
  notesCount.textContent = `${words} word${words === 1 ? '' : 's'}`;
}

// =========================================================
// CLOSE LIFECYCLE
// =========================================================
function handleCloseRequest() {
  const pref = state.settings.closeAction || 'ask';
  if (pref === 'tray') { window.studyAPI.hideWindow(); return; }
  if (pref === 'quit') { persist(true).finally(() => window.studyAPI.quitApp()); return; }

  const activeNotes = [];
  if (state.running) activeNotes.push(`Timer (${formatTimerClock(state.timerType === 'stopwatch' ? state.stopwatchSecs : state.remainingSecs, state.timerType === 'stopwatch')})`);
  if (state.localPlaying || Object.keys(activeSounds).length > 0) activeNotes.push('Study audio');

  closeDialogMessage.textContent = activeNotes.length
    ? `Currently active: ${activeNotes.join(', ')}. Hide to system tray to keep running, or quit completely.`
    : 'Hide StudyFlow to the system tray (click tray icon anytime to reopen), or quit completely.';

  expandTemporarilyForDialog();
  if (!closeDialog.open) closeDialog.showModal();
}

// =========================================================
// EVENT WIRING
// =========================================================

// Main Tabs
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    document.getElementById(`tab-${tab.dataset.tab}`)?.classList.add('active');
    if (tab.dataset.tab === 'audio') window.studyAPI.refreshAudio();
  });
});

// Audio Subtabs
document.querySelectorAll('.subtab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.subtab').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.subtab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`audio-sub-${btn.dataset.subtab}`)?.classList.add('active');
    if (btn.dataset.subtab === 'pc') window.studyAPI.refreshAudio();
  });
});

// Tools Subtabs
document.querySelectorAll('.tool-subtab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tool-subtab').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tool-sub-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tool-sub-${btn.dataset.toolSub}`)?.classList.add('active');
  });
});

// Tasks / Notes Subtabs
document.querySelectorAll('.tn-subtab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tn-subtab').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tn-sub-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tn-sub-${btn.dataset.tnSub}`)?.classList.add('active');
  });
});

// View Mode Switchers (Expanded / Compact Island / Transparent Corner Video Clock)
compactBtn.addEventListener('click', () => setViewMode('compact'));
cornerModeBtn.addEventListener('click', () => setViewMode('clock'));
pillExpandBtn.addEventListener('click', () => setViewMode('expanded'));
pillClockBtn.addEventListener('click', () => setViewMode('clock'));
pillDrawBtn.addEventListener('click', () => window.studyAPI.openScreenOverlay());
cornerIslandBtn.addEventListener('click', () => setViewMode('compact'));
cornerHubBtn.addEventListener('click', () => setViewMode('expanded'));
launchCornerClockBtn.addEventListener('click', () => setViewMode('clock'));
if (launchIslandBtn) launchIslandBtn.addEventListener('click', () => setViewMode('compact'));
if (toggleHudOptsBtn && hudOptsDrawer) {
  toggleHudOptsBtn.addEventListener('click', () => {
    const opening = hudOptsDrawer.classList.contains('hidden');
    hudOptsDrawer.classList.toggle('hidden', !opening);
    toggleHudOptsBtn.textContent = opening ? 'Size ▴' : 'Size ▾';
    toggleHudOptsBtn.setAttribute('aria-expanded', String(opening));
  });
}

document.querySelectorAll('[data-launch-corner]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.clockCorner = btn.dataset.launchCorner;
    setViewMode('clock');
    setTimeout(() => window.studyAPI.snapWindowCorner(state.clockCorner), 30);
  });
});

cornerSnapBtn.addEventListener('click', () => {
  const order = ['top-right', 'bottom-right', 'bottom-left', 'top-left'];
  state.clockCorner = order[(order.indexOf(state.clockCorner) + 1) % order.length];
  window.studyAPI.snapWindowCorner(state.clockCorner);
});

if (cornerSizeBtn) cornerSizeBtn.addEventListener('click', () => cycleSizePreset('clock'));
if (pillSizeBtn) pillSizeBtn.addEventListener('click', () => cycleSizePreset('compact'));

// Live Ctrl + Mouse Wheel resizing on both Dynamic Island Pill & Corner Video Clock
compactPill.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.04 : -0.04;
  setViewScale('compact', (state.settings.islandScale || 1) + delta);
}, { passive: false });

cornerClock.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.05 : -0.05;
  setViewScale('clock', (state.settings.clockScale || 1) + delta);
}, { passive: false });

hideBtn.addEventListener('click', () => window.studyAPI.hideWindow());
pillHideBtn.addEventListener('click', () => window.studyAPI.hideWindow());
closeBtn.addEventListener('click', handleCloseRequest);
pillCloseBtn.addEventListener('click', handleCloseRequest);

pinBtn.addEventListener('click', () => {
  state.alwaysOnTop = !state.alwaysOnTop;
  pinBtn.classList.toggle('active', state.alwaysOnTop);
  pinBtn.title = state.alwaysOnTop ? 'Always on Top (On)' : 'Always on Top (Off)';
  window.studyAPI.setAlwaysOnTop(state.alwaysOnTop);
  persist();
});

opacitySlider.addEventListener('input', () => {
  state.settings.opacity = Number(opacitySlider.value);
  syncSlider(opacitySlider);
  window.studyAPI.setOpacity(state.settings.opacity);
  persist();
});

// Timer & Flip Stopwatch Events
modeCountdownBtn.addEventListener('click', () => {
  focusSubView = 'timer';
  if (state.timerType !== 'countdown') {
    stopTimerIntervalOnly();
    state.timerType = 'countdown';
  }
  syncTimerModeVisibility();
  updateTimerUI();
});

modeStopwatchBtn.addEventListener('click', () => {
  focusSubView = 'timer';
  if (state.timerType !== 'stopwatch') {
    stopTimerIntervalOnly();
    state.timerType = 'stopwatch';
  }
  syncTimerModeVisibility();
  updateTimerUI();
});

if (modeAnalyticsBtn) {
  modeAnalyticsBtn.addEventListener('click', async () => {
    focusSubView = 'analytics';
    syncTimerModeVisibility();
    if (window.studyAPI.loadStudySessions) {
      const list = await window.studyAPI.loadStudySessions();
      if (Array.isArray(list)) studySessionsCache = list;
    }
    renderAnalytics();
  });
}
if (anExportCsvBtn) anExportCsvBtn.addEventListener('click', async () => {
  const res = await window.studyAPI.exportAnalyticsReport('csv');
  if (res?.ok) showToast('Analytics exported as CSV');
});
if (anExportMdBtn) anExportMdBtn.addEventListener('click', async () => {
  const res = await window.studyAPI.exportAnalyticsReport('md');
  if (res?.ok) showToast('Analytics exported as Markdown');
});

autoCycleCheck.addEventListener('change', () => {
  state.autoCycle = autoCycleCheck.checked;
  persist();
  showToast(state.autoCycle ? 'Pomodoro Auto-Cycle enabled' : 'Pomodoro Auto-Cycle off');
});

builtinPresetsEl.querySelectorAll('.preset-chip').forEach((chip) => {
  chip.addEventListener('click', () => selectTimerPreset({
    id: chip.dataset.presetId, mode: chip.dataset.mode, secs: Number(chip.dataset.secs), label: chip.dataset.label,
  }));
});

nudgeRow.querySelectorAll('.nudge-chip').forEach((b) => b.addEventListener('click', () => nudgeTimer(Number(b.dataset.delta))));
startBtn.addEventListener('click', toggleTimer);
pillPlayBtn.addEventListener('click', toggleTimer);
cornerPlayBtn.addEventListener('click', toggleTimer);
resetBtn.addEventListener('click', resetTimer);
pillResetBtn.addEventListener('click', resetTimer);
cornerResetBtn.addEventListener('click', resetTimer);
skipBtn.addEventListener('click', () => completeSession(false));
pillSkipBtn.addEventListener('click', () => completeSession(false));

completePinnedBtn.addEventListener('click', () => {
  const t = getPinnedTask();
  if (!t) return;
  t.done = true;
  playTaskDoneSound(state.tasks.every((x) => x.done));
  persist(); renderTasks(); updateTimerUI();
  showToast(`Completed "${t.title}"`);
});

// Custom / Manual Timer Dialog
function openCustomTimerDialog() {
  customTimerError.classList.add('hidden');
  customHoursInput.value = String(Math.floor(state.durationSecs / 3600));
  customMinutesInput.value = String(Math.floor((state.durationSecs % 3600) / 60));
  customSecondsInput.value = String(state.durationSecs % 60);
  customLabelInput.value = '';
  timerDialog.showModal();
}
openCustomTimerBtn.addEventListener('click', openCustomTimerDialog);
timerDisplay.addEventListener('click', () => { if (state.timerType === 'countdown') openCustomTimerDialog(); });
closeTimerDialogBtn.addEventListener('click', () => timerDialog.close());
cancelTimerDialogBtn.addEventListener('click', () => timerDialog.close());

document.querySelectorAll('.quick-dur-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const mins = Number(chip.dataset.mins);
    customHoursInput.value = String(Math.floor(mins / 60));
    customMinutesInput.value = String(mins % 60);
    customSecondsInput.value = '0';
  });
});

function readCustomTimerForm() {
  const h = Math.max(0, Math.min(24, Math.floor(Number(customHoursInput.value) || 0)));
  const m = Math.max(0, Math.min(59, Math.floor(Number(customMinutesInput.value) || 0)));
  const s = Math.max(0, Math.min(59, Math.floor(Number(customSecondsInput.value) || 0)));
  const totalSecs = h * 3600 + m * 60 + s;
  const mode = document.querySelector('input[name="custom-mode"]:checked')?.value || 'focus';
  const label = customLabelInput.value.trim() || (mode === 'break' ? 'Custom Break' : 'Manual Focus');
  return { totalSecs, mode, label };
}

applyManualTimerBtn.addEventListener('click', () => {
  const { totalSecs, mode, label } = readCustomTimerForm();
  if (totalSecs < 5) { customTimerError.textContent = 'Enter at least 5 seconds.'; customTimerError.classList.remove('hidden'); return; }
  selectTimerPreset({ id: 'manual', mode, secs: totalSecs, label });
  timerDialog.close();
  showToast(`Manual timer: ${formatShortDuration(totalSecs)}`);
});

customTimerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const { totalSecs, mode, label } = readCustomTimerForm();
  if (totalSecs < 5) { customTimerError.textContent = 'Enter at least 5 seconds.'; customTimerError.classList.remove('hidden'); return; }
  const preset = { id: `custom-${Date.now()}`, mode, secs: totalSecs, label };
  state.customTimers.push(preset);
  persist(); renderCustomTimers(); selectTimerPreset(preset);
  timerDialog.close();
  showToast(`Saved "${label}"`);
});

// Study Shelves Events (Drop anywhere on Shelves tab or Dynamic Island)
wireDropTarget(tabShelves);
wireDropTarget(compactPill);

shelfAddFilesBtn.addEventListener('click', async () => {
  const picked = await window.studyAPI.pickShelfFiles();
  addItemsToActiveShelf(picked);
});

shelfAddFolderBtn.addEventListener('click', async () => {
  const folder = await window.studyAPI.pickShelfFolder();
  if (folder) addItemsToActiveShelf([folder]);
});

shelfPasteClipBtn.addEventListener('click', async () => {
  const txt = (await window.studyAPI.readClipboardText()).trim();
  if (!txt) { showToast('Clipboard is empty'); return; }
  if (/^https?:\/\/\S+$/i.test(txt)) {
    let host = txt;
    try { host = new URL(txt).hostname.replace(/^www\./, ''); } catch {}
    addItemsToActiveShelf([{ id: `url-${Date.now()}`, kind: 'url', name: host, ext: 'LINK', url: txt, addedAt: Date.now() }]);
  } else {
    addItemsToActiveShelf([{ id: `note-${Date.now()}`, kind: 'snippet', name: txt.split(/\r?\n/)[0].slice(0, 44) || 'Clip', ext: 'CLIP', content: txt, addedAt: Date.now() }]);
  }
});

newShelfBtn.addEventListener('click', () => {
  shelfModalMode = 'new-shelf';
  shelfModalTitle.textContent = 'Create Study Shelf';
  shelfModalLabel1.textContent = 'Shelf Name';
  shelfModalInput1.placeholder = 'e.g. Physics, ESP32 Project, Math';
  shelfModalInput1.value = '';
  shelfModalField2.classList.add('hidden');
  shelfColorRow.classList.remove('hidden');
  submitShelfModalBtn.textContent = 'Create';
  shelfModalDialog.showModal();
});

shelfAddUrlBtn.addEventListener('click', () => {
  shelfModalMode = 'add-url';
  shelfModalTitle.textContent = 'Pin Study Link to Shelf';
  shelfModalLabel1.textContent = 'Title (optional)';
  shelfModalInput1.placeholder = 'e.g. NotebookLM, Lecture Playlist';
  shelfModalInput1.value = '';
  shelfModalField2.classList.remove('hidden');
  shelfModalInput2.value = '';
  shelfColorRow.classList.add('hidden');
  submitShelfModalBtn.textContent = 'Add Link';
  shelfModalDialog.showModal();
});

shelfColorRow.querySelectorAll('.shelf-color-dot').forEach((dot) => {
  dot.addEventListener('click', () => {
    chosenShelfColor = dot.dataset.scolor;
    shelfColorRow.querySelectorAll('.shelf-color-dot').forEach((d) => d.classList.toggle('active', d === dot));
  });
});

closeShelfModalBtn.addEventListener('click', () => shelfModalDialog.close());
cancelShelfModalBtn.addEventListener('click', () => shelfModalDialog.close());

shelfModalForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (shelfModalMode === 'new-shelf') {
    const name = shelfModalInput1.value.trim();
    if (!name) return;
    const shelf = { id: `shelf-${Date.now()}`, name, color: chosenShelfColor, items: [] };
    state.shelves.push(shelf);
    state.activeShelfId = shelf.id;
    persist(); renderShelves();
    shelfModalDialog.close();
    showToast(`Created shelf "${name}"`);
  } else if (shelfModalMode === 'new-audio-group') {
    const name = shelfModalInput1.value.trim();
    if (!name) return;
    const grp = { id: `aud-${Date.now()}`, name, color: chosenShelfColor, folderPath: '', tracks: [] };
    state.audioGroups.push(grp);
    state.activeAudioGroupId = grp.id;
    syncActiveAudioGroupRef();
    persist(); updateLocalPlayerUI();
    shelfModalDialog.close();
    showToast(`Created audio shelf "${name}"`);
  } else if (shelfModalMode === 'new-task-cat') {
    const name = shelfModalInput1.value.trim();
    if (!name) return;
    const cat = { id: `cat-${Date.now()}`, name, color: chosenShelfColor };
    state.taskCategories.push(cat);
    state.activeTaskCat = cat.id;
    persist(); renderTasks();
    shelfModalDialog.close();
    showToast(`Created category "${name}"`);
  } else {
    const rawUrl = shelfModalInput2.value.trim();
    if (!rawUrl) return;
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let title = shelfModalInput1.value.trim();
    if (!title) { try { title = new URL(normalized).hostname.replace(/^www\./, ''); } catch { title = normalized; } }
    addItemsToActiveShelf([{ id: `url-${Date.now()}`, kind: 'url', name: title, ext: 'LINK', url: normalized, addedAt: Date.now() }]);
    shelfModalDialog.close();
  }
});

shelfExportMdBtn.addEventListener('click', async () => {
  const active = getActiveShelf();
  if (!active || !active.items.length) { showToast('Shelf is empty'); return; }
  const res = await window.studyAPI.exportShelfMarkdown(active);
  showToast(res?.ok ? `Exported "${active.name}.md"` : (res?.error || 'Export failed'));
});

shelfDeleteBtn.addEventListener('click', () => {
  if (state.shelves.length <= 1) return;
  const active = getActiveShelf();
  if (!active) return;
  state.shelves = state.shelves.filter((s) => s.id !== active.id);
  state.activeShelfId = state.shelves[0].id;
  persist(); renderShelves();
  showToast(`Deleted shelf "${active.name}"`);
});

// Audio Events (FIXED 1-Click Seek!)
if (pcBridgeQuickBtn) {
  pcBridgeQuickBtn.addEventListener('click', () => applyPcBridgeSetting(!state.settings.pcAudioBridgeEnabled));
}
refreshAudioBtn.addEventListener('click', () => {
  if (!state.settings.pcAudioBridgeEnabled) {
    showToast('Course-Safe Mode: enable Bridge first if you need PC Media');
    return;
  }
  window.studyAPI.refreshAudio();
  showToast('Audio refreshed');
});
pcPlayBtn.addEventListener('click', () => window.studyAPI.mediaCommand({ action: 'PLAY_PAUSE' }));
pcPrevBtn.addEventListener('click', () => window.studyAPI.mediaCommand({ action: 'PREV' }));
pcNextBtn.addEventListener('click', () => window.studyAPI.mediaCommand({ action: 'NEXT' }));
pcRewBtn.addEventListener('click', () => {
  const next = Math.max(0, state.pcMedia.position - 10);
  state.pcMedia.position = next;
  pcSeekLockUntil = Date.now() + 1200;
  pcSeekSlider.value = String(next);
  syncSlider(pcSeekSlider);
  pcTimeCur.textContent = formatMediaTime(next);
  window.studyAPI.mediaCommand({ action: 'SEEK_DELTA', delta: -10 });
});
pcFwdBtn.addEventListener('click', () => {
  const next = Math.min(state.pcMedia.duration || 99999, state.pcMedia.position + 10);
  state.pcMedia.position = next;
  pcSeekLockUntil = Date.now() + 1200;
  pcSeekSlider.value = String(next);
  syncSlider(pcSeekSlider);
  pcTimeCur.textContent = formatMediaTime(next);
  window.studyAPI.mediaCommand({ action: 'SEEK_DELTA', delta: 10 });
});

pcSeekSlider.addEventListener('pointerdown', () => { isSeekingPc = true; });
pcSeekSlider.addEventListener('input', () => {
  isSeekingPc = true;
  syncSlider(pcSeekSlider);
  pcTimeCur.textContent = formatMediaTime(Number(pcSeekSlider.value));
});
pcSeekSlider.addEventListener('change', () => {
  const targetSecs = Number(pcSeekSlider.value);
  isSeekingPc = false;
  pcSeekLockUntil = Date.now() + 1400;
  state.pcMedia.position = targetSecs;
  syncSlider(pcSeekSlider);
  pcTimeCur.textContent = formatMediaTime(targetSecs);
  window.studyAPI.mediaCommand({ action: 'SEEK', seconds: targetSecs });
});
window.addEventListener('pointerup', () => {
  if (isSeekingPc) isSeekingPc = false;
  if (isSeekingLocal) isSeekingLocal = false;
  if (isDraggingMasterVol) isDraggingMasterVol = false;
});

masterMuteBtn.addEventListener('click', () => {
  state.audioMixer.masterMuted = !state.audioMixer.masterMuted;
  window.studyAPI.setMasterMute(state.audioMixer.masterMuted);
  updateAudioMixerUI();
});
masterVolSlider.addEventListener('pointerdown', () => { isDraggingMasterVol = true; });
masterVolSlider.addEventListener('input', () => {
  const val = Number(masterVolSlider.value);
  state.audioMixer.masterVolume = val;
  state.audioMixer.masterMuted = false;
  syncSlider(masterVolSlider);
  masterVolPct.textContent = `${val}%`;
  updateIslandAudioBar();
  clearTimeout(volThrottleTimer);
  volThrottleTimer = setTimeout(() => window.studyAPI.setMasterVolume(val), 40);
});

linkAudioFolderBtn.addEventListener('click', async () => {
  const picked = await window.studyAPI.pickAudioFolder();
  if (!picked || !picked.folderPath) return;
  const existing = state.audioGroups.find((g) => g.folderPath && g.folderPath.toLowerCase() === picked.folderPath.toLowerCase());
  if (existing) {
    existing.tracks = picked.tracks || [];
    state.activeAudioGroupId = existing.id;
    syncActiveAudioGroupRef();
    persist(); updateLocalPlayerUI();
    showToast(`Refreshed "${existing.name}" (${existing.tracks.length} audio files)`);
    return;
  }
  const grp = {
    id: `aud-${Date.now()}`,
    name: picked.folderName,
    color: '#38bdf8',
    folderPath: picked.folderPath,
    tracks: picked.tracks || [],
  };
  state.audioGroups.push(grp);
  state.activeAudioGroupId = grp.id;
  syncActiveAudioGroupRef();
  persist(); updateLocalPlayerUI();
  showToast(`Linked folder "${grp.name}" (${grp.tracks.length} tracks)`);
});

newAudioGroupBtn.addEventListener('click', () => {
  shelfModalMode = 'new-audio-group';
  shelfModalTitle.textContent = 'Create Audio Shelf';
  shelfModalLabel1.textContent = 'Audio Group Name';
  shelfModalInput1.placeholder = 'e.g. Quran, Lo-Fi Beats, Lectures';
  shelfModalInput1.value = '';
  shelfModalField2.classList.add('hidden');
  shelfColorRow.classList.remove('hidden');
  submitShelfModalBtn.textContent = 'Create';
  shelfModalDialog.showModal();
});

rescanAudioFolderBtn.addEventListener('click', async () => {
  const grp = getActiveAudioGroup();
  if (!grp?.folderPath) return;
  const res = await window.studyAPI.scanAudioFolder(grp.folderPath);
  grp.tracks = res?.tracks || [];
  syncActiveAudioGroupRef();
  updateLocalPlayerUI();
  showToast(`Found ${grp.tracks.length} audio file${grp.tracks.length === 1 ? '' : 's'} in "${grp.name}"`);
});

openAudioFolderBtn.addEventListener('click', () => {
  const grp = getActiveAudioGroup();
  if (grp?.folderPath) window.studyAPI.openPath(grp.folderPath);
});

deleteAudioGroupBtn.addEventListener('click', () => {
  if (state.audioGroups.length <= 1) return;
  const grp = getActiveAudioGroup();
  if (!grp) return;
  state.audioGroups = state.audioGroups.filter((g) => g.id !== grp.id);
  state.activeAudioGroupId = state.audioGroups[0].id;
  syncActiveAudioGroupRef();
  persist(); updateLocalPlayerUI();
  showToast(`Removed audio shelf "${grp.name}"`);
});

addLocalAudioBtn.addEventListener('click', async () => {
  const grp = getActiveAudioGroup();
  if (!grp || grp.folderPath) return;
  const picked = await window.studyAPI.selectAudioFiles();
  if (!picked?.length) return;
  const existing = new Set((grp.tracks || []).map((t) => t.filePath));
  const added = picked.filter((t) => !existing.has(t.filePath));
  if (added.length) {
    const startIdx = grp.tracks.length;
    grp.tracks.push(...added);
    syncActiveAudioGroupRef();
    persist();
    if (!state.playingTrack) loadLocalTrack(startIdx, true);
    else updateLocalPlayerUI();
    showToast(`Added ${added.length} track${added.length === 1 ? '' : 's'} to "${grp.name}"`);
  }
});
localPlayBtn.addEventListener('click', toggleLocalPlay);
localPrevBtn.addEventListener('click', () => loadLocalTrack(state.localIndex - 1, true));
localNextBtn.addEventListener('click', () => loadLocalTrack(state.localIndex + 1, true));
localRewBtn.addEventListener('click', () => { if (Number.isFinite(localAudio.duration)) { localAudio.currentTime = Math.max(0, localAudio.currentTime - 10); updateLocalPlayerUI(); } });
localFwdBtn.addEventListener('click', () => { if (Number.isFinite(localAudio.duration)) { localAudio.currentTime = Math.min(localAudio.duration, localAudio.currentTime + 10); updateLocalPlayerUI(); } });
localLoopBtn.addEventListener('click', () => {
  const order = ['all', 'one', 'off'];
  state.localLoop = order[(order.indexOf(state.localLoop) + 1) % order.length];
  persist(); updateLocalPlayerUI();
});
localSeekSlider.addEventListener('pointerdown', () => { isSeekingLocal = true; });
localSeekSlider.addEventListener('input', () => {
  isSeekingLocal = true;
  syncSlider(localSeekSlider);
  localTimeCur.textContent = formatMediaTime(Number(localSeekSlider.value));
});
localSeekSlider.addEventListener('change', () => {
  isSeekingLocal = false;
  if (Number.isFinite(localAudio.duration)) localAudio.currentTime = Number(localSeekSlider.value);
});
localMuteBtn.addEventListener('click', () => { state.localMuted = !state.localMuted; applyLocalAudioVolume(); updateIslandAudioBar(); });
localVolSlider.addEventListener('input', () => {
  state.localVolume = Number(localVolSlider.value);
  state.localMuted = false;
  applyLocalAudioVolume(); updateIslandAudioBar(); persist();
});
localAudio.addEventListener('timeupdate', () => {
  if (!isSeekingLocal && Number.isFinite(localAudio.duration) && localAudio.duration > 0) {
    localSeekSlider.max = String(localAudio.duration);
    localSeekSlider.value = String(localAudio.currentTime);
    syncSlider(localSeekSlider);
    localTimeCur.textContent = formatMediaTime(localAudio.currentTime);
    localTimeDur.textContent = formatMediaTime(localAudio.duration);
  }
});
localAudio.addEventListener('loadedmetadata', () => updateLocalPlayerUI());
localAudio.addEventListener('pause', () => { state.localPlaying = false; updateLocalPlayerUI(); });
localAudio.addEventListener('play', () => { state.localPlaying = true; updateLocalPlayerUI(); });
localAudio.addEventListener('ended', () => {
  if (state.localLoop === 'one') { localAudio.currentTime = 0; localAudio.play().catch(() => {}); }
  else if (state.localLoop === 'all' && state.localTracks.length) loadLocalTrack(state.localIndex + 1, true);
  else { state.localPlaying = false; updateLocalPlayerUI(); }
});

document.querySelectorAll('.sound-toggle').forEach((b) => b.addEventListener('click', () => toggleAmbienceSound(b.dataset.sound)));
document.querySelectorAll('.sound-slider').forEach((s) => s.addEventListener('input', () => {
  const k = s.dataset.sound, v = Number(s.value);
  state.soundVolumes[k] = v; syncSlider(s);
  if (activeSounds[k]) activeSounds[k].setVolume(v);
  persist();
}));
ambienceStopAllBtn.addEventListener('click', stopAllAmbience);

// Dynamic Island Audio Bar Events
islandAudioModeBtn.addEventListener('click', () => {
  const order = state.settings.pcAudioBridgeEnabled ? ['pc', 'local', 'ambience'] : ['local', 'ambience'];
  const curIdx = order.indexOf(state.islandAudioDeck);
  state.islandAudioDeck = order[(curIdx + 1) % order.length];
  updateIslandAudioBar();
  showToast(`Audio deck: ${({ pc: 'PC Media', local: 'My Audio', ambience: 'Ambience' })[state.islandAudioDeck]}`);
});
islandPlayMediaBtn.addEventListener('click', () => {
  if (state.islandAudioDeck === 'local') toggleLocalPlay();
  else if (state.islandAudioDeck === 'ambience') { if (Object.keys(activeSounds).length) stopAllAmbience(); else toggleAmbienceSound('rain'); }
  else window.studyAPI.mediaCommand({ action: 'PLAY_PAUSE' });
});
islandPrevBtn.addEventListener('click', () => {
  if (state.islandAudioDeck === 'local') loadLocalTrack(state.localIndex - 1, true);
  else if (state.islandAudioDeck === 'ambience') {
    const order = ['rain', 'brown', 'ocean', 'fire', 'chill', 'space'];
    const cur = Object.keys(activeSounds)[0];
    stopAllAmbience();
    toggleAmbienceSound(order[cur ? (order.indexOf(cur) - 1 + order.length) % order.length : 0]);
  } else window.studyAPI.mediaCommand({ action: 'PREV' });
});
islandNextBtn.addEventListener('click', () => {
  if (state.islandAudioDeck === 'local') loadLocalTrack(state.localIndex + 1, true);
  else if (state.islandAudioDeck === 'ambience') {
    const order = ['rain', 'brown', 'ocean', 'fire', 'chill', 'space'];
    const cur = Object.keys(activeSounds)[0];
    stopAllAmbience();
    toggleAmbienceSound(order[cur ? (order.indexOf(cur) + 1) % order.length : 0]);
  } else window.studyAPI.mediaCommand({ action: 'NEXT' });
});
islandMuteBtn.addEventListener('click', () => {
  if (state.islandAudioDeck === 'local') { state.localMuted = !state.localMuted; applyLocalAudioVolume(); updateIslandAudioBar(); }
  else if (state.islandAudioDeck === 'ambience') { state.ambienceMuted = !state.ambienceMuted; Object.values(activeSounds).forEach((s) => s.refreshMaster()); updateIslandAudioBar(); }
  else { state.audioMixer.masterMuted = !state.audioMixer.masterMuted; window.studyAPI.setMasterMute(state.audioMixer.masterMuted); updateAudioMixerUI(); }
});
islandVolumeSlider.addEventListener('pointerdown', () => { if (state.islandAudioDeck === 'pc') isDraggingMasterVol = true; });
islandVolumeSlider.addEventListener('input', () => {
  const val = Number(islandVolumeSlider.value);
  syncSlider(islandVolumeSlider);
  if (state.islandAudioDeck === 'local') { state.localVolume = val; state.localMuted = false; applyLocalAudioVolume(); persist(); }
  else if (state.islandAudioDeck === 'ambience') { state.ambienceMasterVolume = val; state.ambienceMuted = false; Object.values(activeSounds).forEach((s) => s.refreshMaster()); updateIslandAudioBar(); }
  else {
    state.audioMixer.masterVolume = val; state.audioMixer.masterMuted = false;
    masterVolSlider.value = String(val); syncSlider(masterVolSlider); masterVolPct.textContent = `${val}%`;
    clearTimeout(volThrottleTimer);
    volThrottleTimer = setTimeout(() => window.studyAPI.setMasterVolume(val), 40);
  }
});

// STEM Tools Pop-Out Launchers & Inline Smart Solver
if (shelfPopoutBtn) shelfPopoutBtn.addEventListener('click', () => window.studyAPI.openShelfWindow());
toolShelfBtn.addEventListener('click', () => window.studyAPI.openShelfWindow());
toolMinicalcBtn.addEventListener('click', () => window.studyAPI.openCalcWindow());
toolPeriodicBtn.addEventListener('click', () => window.studyAPI.openPeriodicWindow());
toolWhiteboardBtn.addEventListener('click', () => window.studyAPI.openScreenOverlay());
if (toolSpotlightBtn) toolSpotlightBtn.addEventListener('click', () => window.studyAPI.openSpotlightWindow());
if (toolNotesBtn) toolNotesBtn.addEventListener('click', () => window.studyAPI.openNotesWindow && window.studyAPI.openNotesWindow('tasks'));
if (tasksPopoutBtn) tasksPopoutBtn.addEventListener('click', () => {
  const activeSub = document.querySelector('.tn-subtab.active')?.dataset?.tnSub || 'tasks';
  if (window.studyAPI.openNotesWindow) window.studyAPI.openNotesWindow(activeSub);
});
if (calcGraphBtn) calcGraphBtn.addEventListener('click', () => {
  const expr = (calcCompInput.value || '').trim();
  window.studyAPI.openCalcWindow(expr ? { expr, mode: 'graph' } : { mode: 'graph' });
});

calcAngleBtn.addEventListener('click', () => {
  state.calcDeg = !state.calcDeg;
  calcAngleBtn.textContent = state.calcDeg ? 'DEG' : 'RAD';
});

calcGuideBtn.addEventListener('click', () => window.studyAPI.openCalcGuide());
calcClearHistBtn.addEventListener('click', () => {
  state.calcHistory = [];
  calcCompResult.textContent = '= 0';
  renderCalcHistory();
  showToast('Calculator history cleared');
});

document.querySelectorAll('.const-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const ins = chip.dataset.ins;
    if (ins.includes('=') || ins.startsWith('int(') || ins.startsWith('diff(')) {
      calcCompInput.value = ins;
      calcCompForm.requestSubmit();
      return;
    }
    const s = calcCompInput.selectionStart ?? calcCompInput.value.length;
    calcCompInput.setRangeText(ins, s, calcCompInput.selectionEnd ?? s, 'end');
    calcCompInput.focus();
  });
});

calcCompForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const expr = calcCompInput.value.trim();
  if (!expr) return;
  try {
    const out = window.StudyFlowCalc.solveSmartInput(expr, { deg: state.calcDeg, ans: state.calcAns });
    if (typeof out.numeric === 'number' && Number.isFinite(out.numeric)) state.calcAns = out.numeric;
    const fullText = out.lines.join('\n');
    calcCompResult.textContent = fullText;
    state.calcHistory.unshift({ expr, result: out.primary, full: fullText });
    state.calcHistory = state.calcHistory.slice(0, 12);
    renderCalcHistory();
  } catch (err) {
    calcCompResult.textContent = `Err: ${err.message}`;
  }
});

calcCopyBtn.addEventListener('click', async () => {
  await window.studyAPI.writeClipboardText(calcCompResult.textContent || '');
  showToast('Result copied');
});

// Multi-Slot Clipboard & OCR Actions
captureClipSlotBtn.addEventListener('click', async () => {
  const txt = (await window.studyAPI.readClipboardText()).trim();
  if (!txt) { showToast('Clipboard is empty'); return; }
  state.clipSlots.unshift({ id: `clip-${Date.now()}`, text: txt });
  state.clipSlots = state.clipSlots.slice(0, 12);
  persist(); renderClipSlots();
  showToast('Captured into Study Clipboard');
});

// Tasks & Notes
newTaskCatBtn.addEventListener('click', () => {
  shelfModalMode = 'new-task-cat';
  shelfModalTitle.textContent = 'New Task Category';
  shelfModalLabel1.textContent = 'Category Name';
  shelfModalInput1.placeholder = 'Study, Homework, Personal...';
  shelfModalInput1.value = '';
  shelfModalField2.classList.add('hidden');
  shelfColorRow.classList.remove('hidden');
  submitShelfModalBtn.textContent = 'Create';
  shelfModalDialog.showModal();
});

taskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;
  const catId = taskCatSelect.value || state.taskCategories[0]?.id || 'study';
  const newTask = { id: `${Date.now()}`, title, done: false, categoryId: catId, subtasks: [], expanded: false };
  state.tasks.unshift(newTask);
  if (!state.pinnedTaskId) state.pinnedTaskId = newTask.id;
  taskInput.value = '';
  persist(); renderTasks(); updateTimerUI();
});
clearDoneTasksBtn.addEventListener('click', () => {
  if (state.activeTaskCat === 'all') {
    state.tasks = state.tasks.filter((t) => !t.done);
  } else {
    state.tasks = state.tasks.filter((t) => !(t.done && (t.categoryId || state.taskCategories[0]?.id) === state.activeTaskCat));
  }
  if (!state.tasks.some((t) => t.id === state.pinnedTaskId)) state.pinnedTaskId = null;
  persist(); renderTasks(); updateTimerUI();
});
scratchpad.addEventListener('input', () => {
  state.notes = scratchpad.value;
  updateNotesCounter();
  notesSaved.textContent = 'Saving...';
  clearTimeout(noteSaveTimer);
  noteSaveTimer = setTimeout(() => { persist(); notesSaved.textContent = 'Saved'; }, 300);
});
function renderSafeMarkdownPreview() {
  if (!scratchpadPreview) return;
  if (window.StudyFlowMarkdown) {
    window.StudyFlowMarkdown.renderMarkdownToDOM(scratchpad.value || '', scratchpadPreview, {
      onToggleCheckbox: (lineIdx, checked) => {
        const all = scratchpad.value.split(/\r?\n/);
        if (all[lineIdx] !== undefined) {
          all[lineIdx] = all[lineIdx].replace(/\[([ xX])\]/, checked ? '[x]' : '[ ]');
          scratchpad.value = all.join('\n');
          scratchpad.dispatchEvent(new Event('input'));
          renderSafeMarkdownPreview();
        }
      },
    });
    return;
  }
  scratchpadPreview.textContent = scratchpad.value || '';
}

function insertNoteTimestamp() {
  let stamp;
  if (state.running) {
    const secs = state.timerType === 'stopwatch' ? state.stopwatchSecs : Math.max(0, state.durationSecs - state.remainingSecs);
    const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
    stamp = h > 0
      ? `[${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}] `
      : `[${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}] `;
  } else {
    stamp = `[${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}] `;
  }
  const s = scratchpad.selectionStart ?? scratchpad.value.length;
  const pre = s > 0 && scratchpad.value[s - 1] !== '\n' ? '\n' : '';
  scratchpad.setRangeText(`${pre}${stamp}`, s, scratchpad.selectionEnd ?? s, 'end');
  scratchpad.dispatchEvent(new Event('input'));
  scratchpad.focus();
}

notesStampBtn.addEventListener('click', insertNoteTimestamp);
if (notesPreviewToggleBtn && scratchpadPreview) {
  notesPreviewToggleBtn.addEventListener('click', () => {
    notesPreviewActive = !notesPreviewActive;
    notesPreviewToggleBtn.textContent = notesPreviewActive ? 'Edit' : 'Preview';
    scratchpad.classList.toggle('hidden', notesPreviewActive);
    scratchpadPreview.classList.toggle('hidden', !notesPreviewActive);
    if (notesPreviewActive) renderSafeMarkdownPreview();
    else scratchpad.focus();
  });
}
scratchpad.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
    e.preventDefault();
    insertNoteTimestamp();
  }
});
notesCopyBtn.addEventListener('click', async () => {
  if (!scratchpad.value.trim()) { showToast('Notes are empty'); return; }
  await window.studyAPI.writeClipboardText(scratchpad.value);
  showToast('Notes copied');
});

// Click-to-Record Hotkey Helpers
function formatAccelDisplay(accel) {
  if (!accel) return 'Disabled';
  return String(accel).replace(/CommandOrControl/g, 'Ctrl');
}

function syncHotkeyUI() {
  const hk = state.settings.hotkeys || {};
  for (const [key, btn] of Object.entries(hkButtons)) {
    if (!btn) continue;
    const isRec = recordingHotkeyKey === key;
    const val = hk[key] || '';
    const st = hotkeyStatusCache[key];
    const hasConflict = Boolean(!isRec && val && st && st.ok === false);
    btn.classList.toggle('recording', isRec);
    btn.classList.toggle('disabled', !isRec && !val);
    btn.classList.toggle('conflict', hasConflict);
    btn.title = hasConflict ? '⚠ Shortcut is already claimed by another Windows app — click to rebind' : 'Click to record shortcut';
    btn.textContent = isRec ? 'Press shortcut...' : (hasConflict ? `⚠ ${formatAccelDisplay(val)}` : formatAccelDisplay(val));
  }
  const tileMap = [
    [toolShelfBtn, hk.shelf],
    [toolMinicalcBtn, hk.calc],
    [toolPeriodicBtn, hk.periodic],
    [toolWhiteboardBtn, hk.whiteboard],
    [toolSpotlightBtn, hk.spotlight],
  ];
  for (const [tile, accel] of tileMap) {
    const tag = tile?.querySelector('.tool-hk-tag');
    if (tag) tag.textContent = accel ? formatAccelDisplay(accel) : 'No Key';
  }
}

function keyEventToAccelerator(e) {
  const mods = [];
  if (e.ctrlKey || e.metaKey) mods.push('CommandOrControl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');

  const modCodes = new Set(['ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight']);
  if (modCodes.has(e.code)) {
    const preview = mods.map((m) => (m === 'CommandOrControl' ? 'Ctrl' : m)).join('+');
    return { pending: true, preview: preview ? `${preview}+...` : 'Press shortcut...' };
  }

  let mainKey = '';
  if (/^Digit([0-9])$/.test(e.code)) mainKey = e.code.slice(5);
  else if (/^Key([A-Z])$/.test(e.code)) mainKey = e.code.slice(3);
  else if (/^F([1-9]|1[0-2])$/.test(e.code)) mainKey = e.code;
  else if (/^Numpad([0-9])$/.test(e.code)) mainKey = `num${e.code.slice(6)}`;
  else {
    const special = {
      Space: 'Space', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
      Backquote: '`', Slash: '/', Backslash: '\\', Period: '.', Comma: ',', Semicolon: ';',
      ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
      Home: 'Home', End: 'End', Insert: 'Insert', PageUp: 'PageUp', PageDown: 'PageDown',
    };
    mainKey = special[e.code] || '';
  }

  if (!mainKey) return { invalid: true };
  if (mods.length === 0 && !/^F([1-9]|1[0-2])$/.test(mainKey)) return { invalid: true };
  return { accel: [...mods, mainKey].join('+') };
}

async function applyAndSaveHotkeys(nextHotkeys, toastLabel = '') {
  state.settings.hotkeys = { ...nextHotkeys };
  state.settings.hotkeysVersion = 9;
  const status = await window.studyAPI.setCustomHotkeys(state.settings.hotkeys);
  hotkeyStatusCache = status || {};
  persist();
  syncHotkeyUI();
  const failed = Object.entries(hotkeyStatusCache).filter(([, v]) => v && v.bound && !v.ok).map(([k]) => k);
  if (failed.length) showToast(`Shortcut conflict: ${failed.join(', ')}`);
  else if (toastLabel) showToast(toastLabel);
}

function updateBridgeStatusPill(st) {
  if (!bridgeStatusPill) return;
  if (!st || !st.enabled) {
    bridgeStatusPill.textContent = 'Off (Course-Safe)';
    bridgeStatusPill.className = 'bridge-pill';
  } else if (st.disabledByCrash) {
    bridgeStatusPill.textContent = 'Auto-paused (errors)';
    bridgeStatusPill.className = 'bridge-pill warn';
  } else if (st.ready) {
    bridgeStatusPill.textContent = 'Connected';
    bridgeStatusPill.className = 'bridge-pill ok';
  } else if (st.running) {
    bridgeStatusPill.textContent = 'Starting...';
    bridgeStatusPill.className = 'bridge-pill';
  } else {
    bridgeStatusPill.textContent = 'Standby';
    bridgeStatusPill.className = 'bridge-pill';
  }
}

// Settings & Close Dialog Events
settingsBtn.addEventListener('click', async () => {
  const info = await window.studyAPI.getAppInfo();
  clockOpacitySlider.value = String(state.settings.clockOpacity ?? 0.78);
  syncSlider(clockOpacitySlider);
  clockOpacityVal.textContent = `${Math.round(Number(clockOpacitySlider.value) * 100)}%`;
  dailyGoalInput.value = String(state.settings.dailyGoalMinutes || 120);
  startModeSelect.value = state.settings.startMode || 'last';
  closeActionSelect.value = state.settings.closeAction || 'ask';
  syncGlassSelect(startModeSelect);
  syncGlassSelect(closeActionSelect);
  startupToggle.checked = Boolean(info?.openAtLogin);
  if (pcBridgeToggle) pcBridgeToggle.checked = Boolean(state.settings.pcAudioBridgeEnabled);
  if (autoCycleCheck) autoCycleCheck.checked = Boolean(state.autoCycle);
  if (autoMinFocusToggle) autoMinFocusToggle.checked = Boolean(state.settings.autoMinimizeOnFocus);
  if (perfModeToggle) perfModeToggle.checked = Boolean(state.settings.perfMode);
  if (info?.hotkeyStatus) hotkeyStatusCache = info.hotkeyStatus;
  if (info?.bridgeStatus) updateBridgeStatusPill(info.bridgeStatus);

  recordingHotkeyKey = null;
  syncHotkeyUI();
  syncSizeControlsUI();

  portableBadge.textContent = info?.isPortable ? 'Portable Mode' : 'Installed Mode';
  portableBadge.className = `status-pill ${info?.isPortable ? 'on' : 'off'}`;
  portablePathText.textContent = info?.dataDir || '';
  appVersionLabel.textContent = `StudyFlow v${info?.version || '1.0.0'}`;
  settingsDialog.showModal();
});
closeSettingsDialogBtn.addEventListener('click', () => { recordingHotkeyKey = null; settingsDialog.close(); });
doneSettingsBtn.addEventListener('click', () => { recordingHotkeyKey = null; settingsDialog.close(); });
settingsDialog.addEventListener('close', () => { recordingHotkeyKey = null; syncHotkeyUI(); });

document.querySelectorAll('.settings-tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.setTab || 'appearance';
    if (target !== 'hotkeys') recordingHotkeyKey = null;
    document.querySelectorAll('.settings-tab-btn').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('.settings-pane').forEach((p) => {
      p.classList.toggle('hidden', p.id !== `set-pane-${target}`);
    });
  });
});

for (const [key, btn] of Object.entries(hkButtons)) {
  if (!btn) continue;
  btn.addEventListener('click', () => {
    recordingHotkeyKey = recordingHotkeyKey === key ? null : key;
    syncHotkeyUI();
  });
}

document.querySelectorAll('.hk-clear-one').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const key = btn.dataset.hkClear;
    if (!key) return;
    recordingHotkeyKey = null;
    await applyAndSaveHotkeys({ ...state.settings.hotkeys, [key]: '' }, 'Hotkey disabled');
  });
});

document.addEventListener('keydown', async (e) => {
  if (!recordingHotkeyKey) return;
  e.preventDefault();
  e.stopPropagation();

  const activeKey = recordingHotkeyKey;
  if (e.code === 'Escape') {
    recordingHotkeyKey = null;
    syncHotkeyUI();
    return;
  }
  if (e.code === 'Backspace' || e.code === 'Delete') {
    recordingHotkeyKey = null;
    await applyAndSaveHotkeys({ ...state.settings.hotkeys, [activeKey]: '' }, 'Hotkey cleared');
    return;
  }

  const parsed = keyEventToAccelerator(e);
  if (parsed.pending) {
    if (hkButtons[activeKey]) hkButtons[activeKey].textContent = parsed.preview;
    return;
  }
  if (parsed.invalid) {
    showToast('Include Ctrl, Alt, or Shift (or use F1–F12)');
    return;
  }

  recordingHotkeyKey = null;
  const next = { ...state.settings.hotkeys };
  // Clear duplicate if another action already used the same shortcut
  for (const k of Object.keys(next)) {
    if (k !== activeKey && next[k] === parsed.accel) next[k] = '';
  }
  next[activeKey] = parsed.accel;
  await applyAndSaveHotkeys(next, `Shortcut set: ${formatAccelDisplay(parsed.accel)}`);
}, true);

document.querySelectorAll('.theme-swatch').forEach((b) => b.addEventListener('click', () => {
  applyTheme(b.dataset.themeChoice);
  persist();
}));

clockOpacitySlider.addEventListener('input', () => {
  const val = Number(clockOpacitySlider.value);
  state.settings.clockOpacity = val;
  syncSlider(clockOpacitySlider);
  clockOpacityVal.textContent = `${Math.round(val * 100)}%`;
  window.studyAPI.setClockOpacity(val);
  persist();
});

if (islandScaleSlider) {
  islandScaleSlider.addEventListener('input', () => {
    setViewScale('compact', Number(islandScaleSlider.value));
  });
}
if (saveIslandSizeBtn) saveIslandSizeBtn.addEventListener('click', () => saveCurrentSizePreset('compact'));

if (clockScaleSlider) {
  clockScaleSlider.addEventListener('input', () => {
    setViewScale('clock', Number(clockScaleSlider.value));
  });
}
if (saveClockSizeBtn) saveClockSizeBtn.addEventListener('click', () => saveCurrentSizePreset('clock'));

dailyGoalInput.addEventListener('change', () => {
  state.settings.dailyGoalMinutes = Math.max(15, Math.min(720, Number(dailyGoalInput.value) || 120));
  dailyGoalInput.value = String(state.settings.dailyGoalMinutes);
  persist(); updateTimerUI();
});
startModeSelect.addEventListener('change', () => { state.settings.startMode = startModeSelect.value; persist(); });
closeActionSelect.addEventListener('change', () => { state.settings.closeAction = closeActionSelect.value; persist(); });
startupToggle.addEventListener('change', async () => {
  const res = await window.studyAPI.setOpenAtLogin(startupToggle.checked);
  if (!res?.ok) { startupToggle.checked = !startupToggle.checked; showToast('Could not update startup setting'); }
  else showToast(startupToggle.checked ? 'Will start quietly in System Tray with Windows' : 'Removed from startup');
});

if (pcBridgeToggle) {
  pcBridgeToggle.addEventListener('change', () => applyPcBridgeSetting(pcBridgeToggle.checked));
}

if (autoMinFocusToggle) {
  autoMinFocusToggle.addEventListener('change', () => {
    state.settings.autoMinimizeOnFocus = autoMinFocusToggle.checked;
    persist();
    showToast(autoMinFocusToggle.checked ? 'Auto-Minimize on Focus Start enabled' : 'Auto-Minimize off');
  });
}
if (perfModeToggle) {
  perfModeToggle.addEventListener('change', async () => {
    state.settings.perfMode = perfModeToggle.checked;
    document.body.classList.toggle('perf-mode', state.settings.perfMode);
    if (window.studyAPI.setPerfMode) await window.studyAPI.setPerfMode(state.settings.perfMode);
    persist();
    showToast(state.settings.perfMode ? 'Battery Saver mode enabled' : 'Full Liquid Glass blur restored');
  });
}
if (resetPositionsBtn) resetPositionsBtn.addEventListener('click', () => {
  window.studyAPI.resetAllWindowPositions();
  showToast('All window positions reset to primary display');
});
if (exportBackupBtn) exportBackupBtn.addEventListener('click', async () => {
  const res = await window.studyAPI.exportFullBackup();
  if (res?.ok) showToast('Full backup exported (.json)');
  else if (!res?.canceled) showToast(`Backup failed: ${res?.error || 'error'}`);
});
if (importBackupBtn) importBackupBtn.addEventListener('click', async () => {
  const res = await window.studyAPI.importFullBackup();
  if (res?.ok) { showToast('Backup restored — reloading...'); setTimeout(() => location.reload(), 500); }
  else if (!res?.canceled) showToast(`Import failed: ${res?.error || 'error'}`);
});

resetHotkeysBtn.addEventListener('click', async () => {
  recordingHotkeyKey = null;
  await applyAndSaveHotkeys({ ...DEFAULT_HOTKEYS }, 'Restored default shortcuts');
});

clearHotkeysBtn.addEventListener('click', async () => {
  recordingHotkeyKey = null;
  await applyAndSaveHotkeys({ shelf: '', calc: '', periodic: '', whiteboard: '', island: '', clock: '', spotlight: '' }, 'All global hotkeys disabled');
});

openDataDirBtn.addEventListener('click', () => window.studyAPI.openDataFolder());
openCapturesDirBtn.addEventListener('click', () => window.studyAPI.openCapturesFolder());

closeCancelBtn.addEventListener('click', () => closeDialog.close());
closeDialog.addEventListener('close', () => maybeRestoreViewAfterDialog());
closeTrayBtn.addEventListener('click', () => { closeDialog.close(); maybeRestoreViewAfterDialog(); window.studyAPI.hideWindow(); });
closeQuitBtn.addEventListener('click', () => { restoreViewAfterDialog = null; closeDialog.close(); persist(true).finally(() => window.studyAPI.quitApp()); });

// Spacebar toggles timer when not typing
document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space') return;
  const tag = document.activeElement?.tagName;
  if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(tag)) return;
  if (document.querySelector('dialog[open]')) return;
  e.preventDefault();
  toggleTimer();
});

// =========================================================
// MAIN -> RENDERER IPC SUBSCRIPTIONS
// =========================================================
window.studyAPI.onSwitchView((mode) => setViewMode(mode, false));
window.studyAPI.onRequestCloseFromOS(() => handleCloseRequest());

window.studyAPI.onShelvesSynced((payload) => {
  if (payload && Array.isArray(payload.shelves)) {
    state.shelves = payload.shelves;
    if (payload.activeShelfId) state.activeShelfId = payload.activeShelfId;
    renderShelves();
  }
});

window.studyAPI.onAlwaysOnTopChanged((flag) => {
  state.alwaysOnTop = Boolean(flag);
  pinBtn.classList.toggle('active', state.alwaysOnTop);
  pinBtn.title = state.alwaysOnTop ? 'Always on Top (On)' : 'Always on Top (Off)';
});

window.studyAPI.onStartupChanged((enabled) => {
  if (startupToggle) startupToggle.checked = Boolean(enabled);
});

if (window.studyAPI.onPcBridgeChanged) {
  window.studyAPI.onPcBridgeChanged((enabled) => {
    state.settings.pcAudioBridgeEnabled = Boolean(enabled);
    syncPcBridgeUI();
  });
}

window.studyAPI.onWindowVisibility(({ visible, pulse }) => {
  document.body.classList.toggle('window-hidden', !visible);
  if (visible) startClockLoop();
  else stopClockLoop();
  const s = getActiveSurfaceEl();
  s.classList.remove('anim-enter', 'anim-exit', 'anim-pulse');
  void s.offsetWidth;
  if (!visible) s.classList.add('anim-exit');
  else if (pulse) s.classList.add('anim-pulse');
  else s.classList.add('anim-enter');
});

if (window.studyAPI.onTrayTimerAction) {
  window.studyAPI.onTrayTimerAction((action) => {
    if (action === 'toggle') toggleTimer();
    else if (action === 'reset') resetTimer();
  });
}

window.studyAPI.onWhiteboardSaved(({ name }) => {
  showToast(`Saved & copied snapshot: ${name}`);
});

window.studyAPI.onMediaUpdate((info) => {
  const wasPlaying = state.pcMedia.playing;
  const keepPosition = Date.now() < pcSeekLockUntil;
  const preservedPos = state.pcMedia.position;
  state.pcMedia = { ...state.pcMedia, ...info };
  if (keepPosition) state.pcMedia.position = preservedPos;
  if (state.pcMedia.playing && !wasPlaying && !state.localPlaying) state.islandAudioDeck = 'pc';
  updatePcMediaUI();
});

window.studyAPI.onAudioMixerUpdate((data) => {
  state.audioMixer = {
    masterVolume: Number(data.masterVolume ?? 100),
    masterMuted: Boolean(data.masterMuted),
    apps: Array.isArray(data.apps) ? data.apps : [],
  };
  updateAudioMixerUI();
});

// =========================================================
// LIVE CLOCK & BATTERY TELEMETRY
// =========================================================
let clockIntervalHandle = null;
function updateClock() {
  const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  islandClock.textContent = t;
  cornerLiveTime.textContent = t;
}
function startClockLoop() {
  updateClock();
  if (!clockIntervalHandle) {
    clockIntervalHandle = setInterval(updateClock, 1000);
  }
}
function stopClockLoop() {
  if (clockIntervalHandle) {
    clearInterval(clockIntervalHandle);
    clockIntervalHandle = null;
  }
}

async function initBattery() {
  if (!navigator.getBattery) { batteryPct.textContent = 'AC'; return; }
  try {
    const b = await navigator.getBattery();
    const render = () => {
      const pct = Math.round(b.level * 100);
      batteryPct.textContent = `${pct}%`;
      if (batteryBoltSvg) batteryBoltSvg.classList.toggle('hidden', !b.charging);
      if (batteryFillRect) batteryFillRect.setAttribute('width', String(Math.max(1, (pct / 100) * 7.6)));
      islandBattery.classList.toggle('charging', b.charging);
      islandBattery.classList.toggle('low', !b.charging && pct <= 20);
    };
    render();
    b.addEventListener('levelchange', render);
    b.addEventListener('chargingchange', render);
  } catch { batteryPct.textContent = 'AC'; }
}

// =========================================================
// CUSTOM LIQUID GLASS DROPDOWNS (THEME-MATCHED MENUS)
// =========================================================
const glassSelectRegistry = new Map();
let activeGlassDropdown = null;

function closeActiveGlassDropdown(returnFocus = false) {
  if (!activeGlassDropdown) return;
  const { trigger, menu } = activeGlassDropdown;
  trigger.classList.remove('open');
  trigger.setAttribute('aria-expanded', 'false');
  if (menu && menu.parentNode) menu.parentNode.removeChild(menu);
  activeGlassDropdown = null;
  if (returnFocus) trigger.focus();
}

function syncGlassSelect(selectEl) {
  if (!selectEl) return;
  const entry = glassSelectRegistry.get(selectEl);
  if (!entry) return;
  const { trigger, valWrap } = entry;
  const opts = Array.from(selectEl.options);
  const chosen = opts.find((o) => o.value === selectEl.value) || opts[0];
  valWrap.innerHTML = '';
  if (chosen) {
    if (chosen.dataset.color) {
      const dot = document.createElement('span');
      dot.className = 'glass-select-dot';
      dot.style.setProperty('--opt-color', chosen.dataset.color);
      valWrap.appendChild(dot);
    }
    const lbl = document.createElement('span');
    lbl.className = 'glass-select-label';
    lbl.textContent = chosen.textContent;
    valWrap.appendChild(lbl);
    trigger.title = chosen.textContent;
  }
}

function openGlassDropdown(selectEl) {
  const entry = glassSelectRegistry.get(selectEl);
  if (!entry) return;
  const { trigger } = entry;

  if (activeGlassDropdown && activeGlassDropdown.selectEl === selectEl) {
    closeActiveGlassDropdown(false);
    return;
  }
  closeActiveGlassDropdown(false);

  const opts = Array.from(selectEl.options);
  if (opts.length === 0) return;

  const menu = document.createElement('div');
  menu.className = 'glass-select-menu no-drag';
  menu.setAttribute('role', 'listbox');

  let focusIdx = Math.max(0, opts.findIndex((o) => o.value === selectEl.value));
  const optButtons = [];

  opts.forEach((opt, idx) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `glass-select-opt${opt.value === selectEl.value ? ' selected' : ''}`;
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', opt.value === selectEl.value ? 'true' : 'false');

    const left = document.createElement('span');
    left.className = 'glass-select-opt-left';
    if (opt.dataset.color) {
      const dot = document.createElement('span');
      dot.className = 'glass-select-dot';
      dot.style.setProperty('--opt-color', opt.dataset.color);
      left.appendChild(dot);
    }
    const txt = document.createElement('span');
    txt.textContent = opt.textContent;
    left.appendChild(txt);

    const chk = document.createElement('span');
    chk.className = 'glass-select-check';
    chk.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13"><path d="M3.2 8.4l3.1 3.1 6.5-6.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    item.append(left, chk);
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      const changed = selectEl.value !== opt.value;
      selectEl.value = opt.value;
      syncGlassSelect(selectEl);
      closeActiveGlassDropdown(true);
      if (changed) selectEl.dispatchEvent(new Event('change', { bubbles: true }));
    });
    item.addEventListener('mouseenter', () => {
      focusIdx = idx;
      optButtons.forEach((b, i) => b.classList.toggle('focused', i === focusIdx));
    });
    optButtons.push(item);
    menu.appendChild(item);
  });

  // Mount inside nearest top-layer <dialog> if open, else document.body
  const dlg = selectEl.closest('dialog');
  const host = dlg || document.body;
  host.appendChild(menu);

  // Smart positioning relative to containing block (<dialog> with backdrop-filter acts as fixed containing block!)
  const rect = trigger.getBoundingClientRect();
  const hostRect = dlg
    ? dlg.getBoundingClientRect()
    : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  const minW = Math.max(Math.round(rect.width), 124);
  menu.style.minWidth = `${minW}px`;
  const mRect = menu.getBoundingClientRect();

  const relLeft = rect.left - hostRect.left;
  const relTop = rect.top - hostRect.top;
  const relBottom = rect.bottom - hostRect.top;

  const spaceBelow = hostRect.height - relBottom - 10;
  const openUp = spaceBelow < mRect.height && relTop > mRect.height + 10;
  const top = openUp
    ? Math.max(8, relTop - mRect.height - 6)
    : Math.min(hostRect.height - mRect.height - 8, relBottom + 6);
  const left = Math.max(8, Math.min(relLeft, hostRect.width - mRect.width - 10));
  menu.style.top = `${Math.round(top)}px`;
  menu.style.left = `${Math.round(left)}px`;

  trigger.classList.add('open');
  trigger.setAttribute('aria-expanded', 'true');
  activeGlassDropdown = { selectEl, trigger, menu, optButtons, getFocusIdx: () => focusIdx, setFocusIdx: (n) => {
    focusIdx = (n + optButtons.length) % optButtons.length;
    optButtons.forEach((b, i) => b.classList.toggle('focused', i === focusIdx));
    optButtons[focusIdx]?.scrollIntoView({ block: 'nearest' });
  } };
}

function initGlassSelects() {
  document.querySelectorAll('select.glass-select').forEach((selectEl) => {
    if (glassSelectRegistry.has(selectEl)) return;
    const wrap = document.createElement('div');
    wrap.className = 'glass-select-wrap no-drag';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = `glass-select-trigger${selectEl.classList.contains('task-cat-sel') ? ' task-cat-sel' : ''}`;
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    if (selectEl.getAttribute('aria-label')) trigger.setAttribute('aria-label', selectEl.getAttribute('aria-label'));

    const valWrap = document.createElement('span');
    valWrap.className = 'glass-select-val';
    const chev = document.createElement('span');
    chev.className = 'glass-select-chev';
    chev.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    trigger.append(valWrap, chev);
    selectEl.parentNode.insertBefore(wrap, selectEl);
    wrap.append(selectEl, trigger);
    selectEl.classList.add('native-select-hidden');
    selectEl.tabIndex = -1;
    selectEl.setAttribute('aria-hidden', 'true');

    glassSelectRegistry.set(selectEl, { wrap, trigger, valWrap });
    syncGlassSelect(selectEl);

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      openGlassDropdown(selectEl);
    });
    selectEl.addEventListener('change', () => syncGlassSelect(selectEl));
  });

  document.addEventListener('pointerdown', (e) => {
    if (!activeGlassDropdown) return;
    if (activeGlassDropdown.menu.contains(e.target) || activeGlassDropdown.trigger.contains(e.target)) return;
    closeActiveGlassDropdown(false);
  }, true);

  document.addEventListener('keydown', (e) => {
    if (!activeGlassDropdown) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeActiveGlassDropdown(true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeGlassDropdown.setFocusIdx(activeGlassDropdown.getFocusIdx() + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeGlassDropdown.setFocusIdx(activeGlassDropdown.getFocusIdx() - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const idx = activeGlassDropdown.getFocusIdx();
      activeGlassDropdown.optButtons[idx]?.click();
    }
  }, true);

  window.addEventListener('resize', () => closeActiveGlassDropdown(false));
  document.querySelectorAll('.settings-body, .content').forEach((sc) => {
    sc.addEventListener('scroll', () => closeActiveGlassDropdown(false), { passive: true });
  });
  document.querySelectorAll('dialog').forEach((dlg) => {
    dlg.addEventListener('close', () => closeActiveGlassDropdown(false));
  });
}

// =========================================================
// BOOTSTRAP
// =========================================================
(async function init() {
  initGlassSelects();
  startClockLoop();
  initBattery();

  const [saved, appInfo] = await Promise.all([
    window.studyAPI.loadState(),
    window.studyAPI.getAppInfo(),
  ]);

  if (appInfo) {
    state.viewMode = appInfo.viewMode || 'compact';
    state.alwaysOnTop = Boolean(appInfo.alwaysOnTop);
    pinBtn.classList.toggle('active', state.alwaysOnTop);
    pinBtn.title = state.alwaysOnTop ? 'Always on Top (On)' : 'Always on Top (Off)';
    setViewMode(state.viewMode, false);
    if (appInfo.windowVisible === false) {
      document.body.classList.add('window-hidden');
      stopClockLoop();
    }
  }

  if (saved) {
    const today = getLocalDateKey();
    const yesterday = getYesterdayDateKey();
    if (saved.todayDate === today) {
      state.todayMinutes = Number(saved.todayMinutes) || 0;
      state.todaySessions = Number(saved.todaySessions) || 0;
    }
    state.lastStudyDate = saved.lastStudyDate || '';
    if (state.lastStudyDate === today || state.lastStudyDate === yesterday) {
      state.streakDays = Number(saved.streakDays) || 0;
    }
    if (Array.isArray(saved.customTimers)) state.customTimers = saved.customTimers.filter((t) => t && t.secs >= 5);
    state.autoCycle = Boolean(saved.autoCycle);
    autoCycleCheck.checked = state.autoCycle;

    if (Array.isArray(saved.shelves) && saved.shelves.length > 0) {
      state.shelves = saved.shelves;
      state.activeShelfId = saved.activeShelfId || saved.shelves[0].id;
    }
    if (Array.isArray(saved.clipSlots)) state.clipSlots = saved.clipSlots;

    if (Array.isArray(saved.taskCategories) && saved.taskCategories.length > 0) {
      state.taskCategories = saved.taskCategories;
    }
    if (saved.activeTaskCat) state.activeTaskCat = saved.activeTaskCat;
    const defCatId = state.taskCategories[0]?.id || 'study';
    state.tasks = Array.isArray(saved.tasks)
      ? saved.tasks.map((t) => ({
        ...t,
        categoryId: t.categoryId || defCatId,
        subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
        expanded: false,
      }))
      : [];
    state.pinnedTaskId = saved.pinnedTaskId || null;
    state.notes = saved.notes || '';
    scratchpad.value = state.notes;

    if (saved.soundVolumes && typeof saved.soundVolumes === 'object') {
      state.soundVolumes = { ...state.soundVolumes, ...saved.soundVolumes };
    }
    document.querySelectorAll('.sound-slider').forEach((s) => {
      if (typeof state.soundVolumes[s.dataset.sound] === 'number') s.value = String(state.soundVolumes[s.dataset.sound]);
    });

    if (typeof saved.localVolume === 'number') state.localVolume = saved.localVolume;
    if (saved.localLoop) state.localLoop = saved.localLoop;

    if (Array.isArray(saved.audioGroups) && saved.audioGroups.length > 0) {
      const hydrated = [];
      for (const g of saved.audioGroups) {
        if (!g || !g.id) continue;
        let tracks = [];
        if (g.folderPath) {
          const scanned = await window.studyAPI.scanAudioFolder(g.folderPath);
          tracks = scanned?.tracks || [];
        } else if (Array.isArray(g.tracks) && g.tracks.length > 0) {
          tracks = await window.studyAPI.validateAudioFiles(g.tracks);
        }
        hydrated.push({
          id: g.id,
          name: g.name || 'Audio Shelf',
          color: g.color || '#818cf8',
          folderPath: g.folderPath || '',
          tracks,
        });
      }
      if (hydrated.length > 0) {
        state.audioGroups = hydrated;
        state.activeAudioGroupId = saved.activeAudioGroupId || hydrated[0].id;
      }
    } else if (Array.isArray(saved.localTracks) && saved.localTracks.length > 0) {
      const migrated = await window.studyAPI.validateAudioFiles(saved.localTracks);
      state.audioGroups[0].tracks = migrated;
    }
    syncActiveAudioGroupRef();
    if (state.localTracks.length > 0) loadLocalTrack(0, false);

    if (saved.settings && typeof saved.settings === 'object') {
      const hkVer = Number(saved.settings.hotkeysVersion || 0);
      const mergedHotkeys = hkVer >= 9
        ? { ...DEFAULT_HOTKEYS, ...(saved.settings.hotkeys || {}) }
        : hkVer >= 8
          ? {
            ...DEFAULT_HOTKEYS,
            ...(saved.settings.hotkeys || {}),
            notes: saved.settings.hotkeys?.notes || DEFAULT_HOTKEYS.notes,
          }
          : hkVer >= 7
            ? {
              ...DEFAULT_HOTKEYS,
              ...(saved.settings.hotkeys || {}),
              notes: saved.settings.hotkeys?.notes || DEFAULT_HOTKEYS.notes,
              spotlight: saved.settings.hotkeys?.spotlight || DEFAULT_HOTKEYS.spotlight,
            }
            : { ...DEFAULT_HOTKEYS };
      delete mergedHotkeys.ocr;
      delete mergedHotkeys.timer;
      state.settings = {
        ...state.settings,
        ...saved.settings,
        islandScale: clampViewScale('compact', saved.settings.islandScale ?? 1),
        clockScale: clampViewScale('clock', saved.settings.clockScale ?? 1),
        savedIslandSizes: Array.isArray(saved.settings.savedIslandSizes) ? saved.settings.savedIslandSizes : [],
        savedClockSizes: Array.isArray(saved.settings.savedClockSizes) ? saved.settings.savedClockSizes : [],
        hotkeys: mergedHotkeys,
        hotkeysVersion: 9,
      };
      if (saved.settings.clockCorner) state.clockCorner = saved.settings.clockCorner;
    }
  }

  document.body.classList.toggle('perf-mode', Boolean(state.settings.perfMode));
  if (window.studyAPI.onPerfModeChanged) window.studyAPI.onPerfModeChanged((on) => {
    state.settings.perfMode = Boolean(on);
    document.body.classList.toggle('perf-mode', Boolean(on));
  });
  if (window.studyAPI.onBridgeStatus) window.studyAPI.onBridgeStatus(updateBridgeStatusPill);
  if (window.studyAPI.onStudySessionsUpdated) window.studyAPI.onStudySessionsUpdated((list) => {
    if (Array.isArray(list)) { studySessionsCache = list; if (focusSubView === 'analytics') renderAnalytics(); }
  });
  if (window.studyAPI.onTasksNotesSynced) window.studyAPI.onTasksNotesSynced((payload) => {
    if (!payload || typeof payload !== 'object') return;
    if (Array.isArray(payload.taskCategories) && payload.taskCategories.length > 0) state.taskCategories = payload.taskCategories;
    if (Array.isArray(payload.tasks)) state.tasks = payload.tasks;
    if (typeof payload.activeTaskCat === 'string') state.activeTaskCat = payload.activeTaskCat;
    if (payload.pinnedTaskId !== undefined) state.pinnedTaskId = payload.pinnedTaskId;
    if (typeof payload.notes === 'string' && document.activeElement !== scratchpad) {
      state.notes = payload.notes;
      if (scratchpad) scratchpad.value = payload.notes;
      updateNotesCounter();
      if (notesPreviewActive) renderSafeMarkdownPreview();
    }
    renderTaskCategories();
    renderTasks();
    updateTimerUI();
  });
  if (window.studyAPI.onSwitchHubTab) window.studyAPI.onSwitchHubTab((tab) => {
    const btn = document.querySelector(`.tab[data-tab="${tab}"]`);
    if (btn) btn.click();
  });
  if (window.studyAPI.getHotkeyStatus) {
    window.studyAPI.getHotkeyStatus().then((st) => { hotkeyStatusCache = st || {}; syncHotkeyUI(); }).catch(() => {});
  }
  if (window.studyAPI.loadStudySessions) {
    window.studyAPI.loadStudySessions().then((list) => { if (Array.isArray(list)) studySessionsCache = list; }).catch(() => {});
  }

  applyTheme(state.settings.theme || 'obsidian');
  opacitySlider.value = String(state.settings.opacity ?? 0.96);

  applyLocalAudioVolume();
  renderCustomTimers();
  renderShelves();
  renderClipSlots();
  renderCalcHistory();
  renderTasks();
  updateNotesCounter();
  updatePcMediaUI();
  updateAudioMixerUI();
  updateLocalPlayerUI();
  syncHotkeyUI();
  syncSizeControlsUI();
  syncGlassSelect(startModeSelect);
  syncGlassSelect(closeActionSelect);
  syncGlassSelect(taskCatSelect);
  syncTimerModeVisibility();
  updateTimerUI();
  syncAllSliders();
  syncPcBridgeUI();
  if (state.settings.pcAudioBridgeEnabled && !document.body.classList.contains('window-hidden')) {
    window.studyAPI.refreshAudio();
  }
})();
