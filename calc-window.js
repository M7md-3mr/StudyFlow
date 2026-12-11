const input = document.getElementById('calc-input');
const out = document.getElementById('calc-out');
const degBtn = document.getElementById('deg-btn');
const histBtn = document.getElementById('hist-btn');
const clearHistBtn = document.getElementById('clear-hist-btn');
const guideBtn = document.getElementById('guide-btn');
const histPanel = document.getElementById('hist-panel');
const histTitle = document.getElementById('hist-title');
const histList = document.getElementById('hist-list');
const histClearInnerBtn = document.getElementById('hist-clear-inner-btn');

const STORAGE_KEY = 'studyflow_quickcalc_history_v5';
const BASE_W = 500;
const BASE_H = 204;
const HIST_EXTRA_H = 228;

let useDeg = true;
let lastAns = 0;
let historyOpen = false;
let lastLineCount = 1;
let history = [];
let histIdx = -1;

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  if (Array.isArray(saved)) history = saved.slice(0, 60);
} catch {}

function saveHistory() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 60))); } catch {}
}

function updateWindowSize() {
  const extraOut = Math.max(0, Math.min(4, lastLineCount - 2)) * 19;
  const h = BASE_H + extraOut + (historyOpen ? HIST_EXTRA_H : 0);
  window.popoutAPI.resizeSelf(BASE_W, h);
}

function setOutput(text, cls = '') {
  out.className = `out ${cls}`.trim();
  out.textContent = text;
}

function renderHistory() {
  histBtn.textContent = history.length ? `History (${history.length})` : 'History';
  histBtn.classList.toggle('active', historyOpen);
  histPanel.classList.toggle('hidden', !historyOpen);
  histTitle.textContent = `Calculation History (${history.length})`;

  histList.innerHTML = '';
  if (history.length === 0) {
    histList.innerHTML = '<div class="hist-empty">No history yet</div>';
    return;
  }

  history.forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'hist-row';
    const left = document.createElement('div');
    left.className = 'hist-left';
    const ex = document.createElement('div');
    ex.className = 'hist-expr';
    ex.textContent = entry.expr;
    const res = document.createElement('div');
    res.className = 'hist-res';
    res.textContent = entry.primary;
    left.append(ex, res);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await window.popoutAPI.copyText(entry.full || entry.primary);
      copyBtn.textContent = 'Copied';
      setTimeout(() => { copyBtn.textContent = 'Copy'; }, 900);
    });

    row.addEventListener('click', () => {
      input.value = entry.expr;
      setOutput(entry.full || entry.primary);
      lastLineCount = (entry.full || entry.primary).split('\n').length;
      updateWindowSize();
      input.focus();
    });

    row.append(left, copyBtn);
    histList.appendChild(row);
  });
}

function clearAllHistory() {
  history = [];
  histIdx = -1;
  lastAns = 0;
  saveHistory();
  input.value = '';
  setOutput('= 0', 'muted');
  lastLineCount = 1;
  renderHistory();
  updateWindowSize();
  input.focus();
}

function solve() {
  const raw = input.value.trim();
  if (!raw) return;
  try {
    const res = window.StudyFlowCalc.solveSmartInput(raw, { deg: useDeg, ans: lastAns });
    if (typeof res.numeric === 'number' && Number.isFinite(res.numeric)) lastAns = res.numeric;
    const full = res.lines.join('\n');
    setOutput(full);
    lastLineCount = res.lines.length;
    updateWindowSize();

    if (!history.length || history[0].expr !== raw || history[0].full !== full) {
      history.unshift({ expr: raw, primary: res.primary, full, ts: Date.now() });
      history = history.slice(0, 60);
      saveHistory();
    }
    histIdx = -1;
    renderHistory();
  } catch (err) {
    setOutput(`Error: ${err.message}`, 'err');
    lastLineCount = 1;
    updateWindowSize();
  }
}

document.getElementById('calc-form').addEventListener('submit', (e) => {
  e.preventDefault();
  solve();
});

input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' && history.length) {
    e.preventDefault();
    histIdx = Math.min(history.length - 1, histIdx + 1);
    input.value = history[histIdx].expr;
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    histIdx = Math.max(-1, histIdx - 1);
    input.value = histIdx >= 0 ? history[histIdx].expr : '';
  }
});

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const ins = chip.dataset.ins;
    const s = input.selectionStart ?? input.value.length;
    const e = input.selectionEnd ?? s;
    input.setRangeText(ins, s, e, 'end');
    if (chip.dataset.caret) {
      const p = s + Number(chip.dataset.caret);
      input.setSelectionRange(p, p);
    }
    input.focus();
  });
});

degBtn.addEventListener('click', () => {
  useDeg = !useDeg;
  degBtn.textContent = useDeg ? 'DEG' : 'RAD';
  input.focus();
});

histBtn.addEventListener('click', () => {
  historyOpen = !historyOpen;
  renderHistory();
  updateWindowSize();
});

clearHistBtn.addEventListener('click', clearAllHistory);
histClearInnerBtn.addEventListener('click', clearAllHistory);
guideBtn.addEventListener('click', () => {
  window.popoutAPI.openCalcGuide().catch(() => {});
});

document.getElementById('copy-btn').addEventListener('click', async () => {
  const txt = out.classList.contains('muted') ? '' : out.textContent;
  if (!txt) return;
  await window.popoutAPI.copyText(txt);
  const b = document.getElementById('copy-btn');
  b.textContent = 'Copied';
  setTimeout(() => { b.textContent = 'Copy'; }, 1000);
});

document.getElementById('close-btn').addEventListener('click', () => window.popoutAPI.closeSelf());
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.popoutAPI.closeSelf();
  else if (e.key === 'F1') {
    e.preventDefault();
    window.popoutAPI.openCalcGuide().catch(() => {});
  }
});

window.popoutAPI.onCalcTryExample((expr) => {
  if (!expr) return;
  input.value = expr;
  solve();
  input.focus();
});

window.popoutAPI.onInitData(() => {});
window.popoutAPI.focusInput(() => {
  input.focus();
  input.select();
});

renderHistory();
input.focus();
