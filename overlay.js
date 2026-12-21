const bgCanvas = document.getElementById('bg-canvas');
const drawCanvas = document.getElementById('draw-canvas');
const bgCtx = bgCanvas.getContext('2d');
const ctx = drawCanvas.getContext('2d');
const committed = document.createElement('canvas');
const cctx = committed.getContext('2d');

const dock = document.getElementById('dock');
const textBox = document.getElementById('text-box');
const cursorRing = document.getElementById('cursor-ring');
const toastEl = document.getElementById('toast');
const sizeSlider = document.getElementById('size-slider');
const sizeDot = document.getElementById('size-dot');
const undoBtn = document.getElementById('undo-btn');
const redoBtn = document.getElementById('redo-btn');
const gridBtn = document.getElementById('grid-btn');
const modeDrawBtn = document.getElementById('mode-draw-btn');
const modeInteractBtn = document.getElementById('mode-interact-btn');

// Color Wheel Studio DOM
const wheelTrigger = document.getElementById('wheel-trigger');
const wheelTriggerCore = document.getElementById('wheel-trigger-core');
const colorPopover = document.getElementById('color-popover');
const wheelStage = document.getElementById('wheel-stage');
const wheelCanvas = document.getElementById('wheel-canvas');
const wheelCtx = wheelCanvas.getContext('2d');
const wheelKnob = document.getElementById('wheel-knob');
const cpPreviewFill = document.getElementById('cp-preview-fill');
const cpValGrad = document.getElementById('cp-val-grad');
const cpValSlider = document.getElementById('cp-val-slider');
const cpValPct = document.getElementById('cp-val-pct');
const cpAlphaGrad = document.getElementById('cp-alpha-grad');
const cpAlphaSlider = document.getElementById('cp-alpha-slider');
const cpAlphaPct = document.getElementById('cp-alpha-pct');
const cpHex = document.getElementById('cp-hex');
const cpR = document.getElementById('cp-r');
const cpG = document.getElementById('cp-g');
const cpB = document.getElementById('cp-b');
const cpRecentList = document.getElementById('cp-recent-list');

let dpr = 1;
let cssW = window.innerWidth;
let cssH = window.innerHeight;

let boardMode = 'transparent'; // 'transparent' | 'white' | 'dark'
let showGrid = false;
let interactMode = false;
let tool = 'pen';
let color = '#38bdf8';
let alpha = 1.0; // 0.1 .. 1.0
let hsv = { h: 199, s: 0.77, v: 0.97 };
let recentColors = ['#38bdf8', '#fb7185', '#34d399', '#fbbf24', '#c084fc'];
let width = 5;

let strokes = [];
let redoStack = [];
let current = null;
let drawing = false;
let textAnchor = null;
let toastTimer = null;

// ---------------------------------------------------------------
// Color Conversion Helpers (HSV <-> RGB <-> HEX)
// ---------------------------------------------------------------
function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }

function hsvToRgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

function rgbToHsv(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function hexToRgb(hex) {
  let clean = String(hex || '').trim().replace(/^#/, '');
  if (clean.length === 3) clean = clean.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

// ---------------------------------------------------------------
// Interactive HSV Color Wheel Renderer
// ---------------------------------------------------------------
function renderColorWheel() {
  const size = wheelCanvas.width;
  const rad = size / 2;
  const img = wheelCtx.createImageData(size, size);
  const data = img.data;
  const val = hsv.v;
  for (let y = 0; y < size; y++) {
    const dy = y - rad;
    for (let x = 0; x < size; x++) {
      const dx = x - rad;
      const dist = Math.hypot(dx, dy);
      if (dist > rad) continue;
      let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (ang < 0) ang += 360;
      const sat = Math.min(1, dist / rad);
      const { r, g, b } = hsvToRgb(ang, sat, val);
      const idx = (y * size + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = dist > rad - 1.5 ? Math.round(Math.max(0, rad - dist) * 170) : 255;
    }
  }
  wheelCtx.putImageData(img, 0, 0);
}

function syncColorStudioUI(skipHex = false, skipRgb = false) {
  const { r, g, b } = hsvToRgb(hsv.h, hsv.s, hsv.v);
  const hex = rgbToHex(r, g, b);
  color = hex;

  // Position reticle knob on 176x176 wheel
  const cssRad = 88;
  const aRad = (hsv.h * Math.PI) / 180;
  const kx = cssRad + Math.cos(aRad) * hsv.s * (cssRad - 4);
  const ky = cssRad + Math.sin(aRad) * hsv.s * (cssRad - 4);
  wheelKnob.style.left = `${kx}px`;
  wheelKnob.style.top = `${ky}px`;
  wheelKnob.style.background = hex;

  const fullHue = hsvToRgb(hsv.h, hsv.s, 1);
  const fullHueHex = rgbToHex(fullHue.r, fullHue.g, fullHue.b);
  cpValGrad.style.background = `linear-gradient(90deg, #000000, ${fullHueHex})`;
  cpValSlider.value = String(Math.round(hsv.v * 100));
  cpValPct.textContent = `${Math.round(hsv.v * 100)}%`;

  cpAlphaGrad.style.background = `linear-gradient(90deg, rgba(${r},${g},${b},0), rgba(${r},${g},${b},1))`;
  cpAlphaSlider.value = String(Math.round(alpha * 100));
  cpAlphaPct.textContent = `${Math.round(alpha * 100)}%`;

  cpPreviewFill.style.background = `rgba(${r}, ${g}, ${b}, ${alpha})`;
  wheelTriggerCore.style.background = `rgba(${r}, ${g}, ${b}, ${alpha})`;

  if (!skipHex) cpHex.value = hex;
  if (!skipRgb) {
    cpR.value = String(r);
    cpG.value = String(g);
    cpB.value = String(b);
  }

  document.querySelectorAll('.swatch').forEach((sw) => {
    sw.classList.toggle('active', sw.dataset.color.toLowerCase() === hex.toLowerCase());
  });
  if (textAnchor) {
    textBox.style.color = hex;
    textBox.style.opacity = String(alpha);
  }
  updateSizePreview();
}

function pushRecentColor(hex) {
  const up = hex.toUpperCase();
  recentColors = [up, ...recentColors.filter((c) => c.toUpperCase() !== up)].slice(0, 6);
  renderRecentColors();
}

function renderRecentColors() {
  cpRecentList.innerHTML = '';
  recentColors.forEach((hex) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cp-recent-dot';
    btn.style.background = hex;
    btn.title = hex;
    btn.addEventListener('click', () => setColor(hex));
    cpRecentList.appendChild(btn);
  });
}

function positionColorPopover() {
  const dr = dock.getBoundingClientRect();
  const pw = 266, ph = 368;
  const triggerRect = wheelTrigger.getBoundingClientRect();
  let left = triggerRect.left + triggerRect.width / 2 - pw / 2;
  left = clamp(left, 10, cssW - pw - 10);
  let top = dr.bottom + 10;
  if (top + ph > cssH - 10) top = Math.max(10, dr.top - ph - 10);
  colorPopover.style.left = `${Math.round(left)}px`;
  colorPopover.style.top = `${Math.round(top)}px`;
}

function toggleColorPopover(forceOpen) {
  const next = typeof forceOpen === 'boolean' ? forceOpen : !colorPopover.classList.contains('open');
  colorPopover.classList.toggle('open', next);
  wheelTrigger.classList.toggle('open', next);
  if (next) {
    renderColorWheel();
    syncColorStudioUI();
    positionColorPopover();
  }
  reportInteractiveRects();
}

// ---------------------------------------------------------------
// Interactive Rect Reporting (for Windows Click-Through Interact Mode)
// ---------------------------------------------------------------
function reportInteractiveRects() {
  const rects = [];
  const dr = dock.getBoundingClientRect();
  rects.push({ x: dr.left, y: dr.top, width: dr.width, height: dr.height });
  if (colorPopover.classList.contains('open')) {
    const pr = colorPopover.getBoundingClientRect();
    rects.push({ x: pr.left, y: pr.top, width: pr.width, height: pr.height });
  }
  if (snipActions.style.display !== 'none') {
    const sr = snipActions.getBoundingClientRect();
    rects.push({ x: sr.left, y: sr.top, width: sr.width, height: sr.height });
  }
  window.overlayAPI.setInteractiveRects(rects);
}

function setInteractMode(enabled) {
  interactMode = Boolean(enabled);
  dock.classList.toggle('interact-mode', interactMode);
  modeDrawBtn.classList.toggle('active', !interactMode);
  modeInteractBtn.classList.toggle('interact-active', interactMode);

  if (interactMode) {
    commitText();
    toggleColorPopover(false);
    cursorRing.style.display = 'none';
    drawCanvas.style.cursor = 'default';
    if (boardMode !== 'transparent') {
      setBoard('transparent', false);
    } else {
      drawBoard(bgCtx, false);
    }
    reportInteractiveRects();
    window.overlayAPI.setInteractMode(true);
    toast('Control PC active — click Draw anytime to write');
  } else {
    window.overlayAPI.setInteractMode(false);
    drawBoard(bgCtx, false);
    updateCursorRingSize();
    toast('Drawing mode');
  }
}

// ---------------------------------------------------------------
// Canvas setup & board rendering
// ---------------------------------------------------------------
function resizeAll(w, h, ratio) {
  cssW = w;
  cssH = h;
  dpr = ratio || window.devicePixelRatio || 1;
  [bgCanvas, drawCanvas, committed].forEach((c) => {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  });
  [bgCtx, ctx, cctx].forEach((c) => c.setTransform(dpr, 0, 0, dpr, 0, 0));
  drawBoard(bgCtx, false);
  rebuildCommitted();
  refreshLive();
  reportInteractiveRects();
}

function drawBoard(context, forExport) {
  context.clearRect(0, 0, cssW, cssH);
  if (boardMode === 'white' && !interactMode) {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, cssW, cssH);
  } else if (boardMode === 'dark' && !interactMode) {
    context.fillStyle = '#0b1020';
    context.fillRect(0, 0, cssW, cssH);
  } else if (!forExport && !interactMode) {
    // Ultra-subtle tint keeps the transparent window receiving mouse clicks without dimming video
    context.fillStyle = 'rgba(0, 0, 0, 0.008)';
    context.fillRect(0, 0, cssW, cssH);
  }
  if (showGrid) {
    const step = 32;
    context.save();
    context.lineWidth = 1;
    context.strokeStyle = boardMode === 'white' && !interactMode
      ? 'rgba(15, 23, 42, 0.10)'
      : boardMode === 'dark' && !interactMode
        ? 'rgba(255, 255, 255, 0.08)'
        : 'rgba(148, 163, 184, 0.25)';
    context.beginPath();
    for (let x = 0.5; x < cssW; x += step) { context.moveTo(x, 0); context.lineTo(x, cssH); }
    for (let y = 0.5; y < cssH; y += step) { context.moveTo(0, y); context.lineTo(cssW, y); }
    context.stroke();
    context.restore();
  }
}

// ---------------------------------------------------------------
// Stroke rendering (supports per-stroke Opacity/Alpha!)
// ---------------------------------------------------------------
function fontSizeFor(w) { return Math.round(14 + w * 2); }

function drawArrow(c, x1, y1, x2, y2, w) {
  const head = Math.max(12, w * 3.2);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2 - Math.cos(ang) * head * 0.6, y2 - Math.sin(ang) * head * 0.6);
  c.stroke();
  c.beginPath();
  c.moveTo(x2, y2);
  c.lineTo(x2 - head * Math.cos(ang - Math.PI / 6), y2 - head * Math.sin(ang - Math.PI / 6));
  c.lineTo(x2 - head * Math.cos(ang + Math.PI / 6), y2 - head * Math.sin(ang + Math.PI / 6));
  c.closePath();
  c.fill();
}

function traceSmooth(c, pts) {
  c.beginPath();
  if (pts.length === 1) {
    c.arc(pts[0].x, pts[0].y, c.lineWidth / 2, 0, Math.PI * 2);
    c.fill();
    return;
  }
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    c.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  c.lineTo(last.x, last.y);
  c.stroke();
}

function renderStroke(c, s) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const strokeAlpha = typeof s.alpha === 'number' ? s.alpha : 1;

  if (s.tool === 'eraser') {
    c.globalCompositeOperation = 'destination-out';
    c.strokeStyle = '#000';
    c.fillStyle = '#000';
    c.lineWidth = s.width * 3;
    traceSmooth(c, s.points);
  } else if (s.tool === 'pen') {
    c.globalAlpha = strokeAlpha;
    c.strokeStyle = s.color;
    c.fillStyle = s.color;
    c.lineWidth = s.width;
    traceSmooth(c, s.points);
  } else if (s.tool === 'highlight') {
    c.globalAlpha = strokeAlpha * 0.36;
    c.strokeStyle = s.color;
    c.fillStyle = s.color;
    c.lineWidth = s.width * 3;
    c.lineCap = 'butt';
    traceSmooth(c, s.points);
  } else if (s.tool === 'text') {
    c.globalAlpha = strokeAlpha;
    const size = fontSizeFor(s.width);
    c.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
    c.textBaseline = 'top';
    c.fillStyle = s.color;
    const lh = size * 1.25;
    s.text.split('\n').forEach((line, i) => {
      const tx = s.x1;
      const ty = s.y1 + i * lh;
      if (s.outline) {
        c.lineWidth = 3;
        c.strokeStyle = 'rgba(0, 0, 0, 0.5)';
        c.strokeText(line, tx, ty);
      }
      c.fillText(line, tx, ty);
    });
  } else {
    c.globalAlpha = strokeAlpha;
    c.strokeStyle = s.color;
    c.fillStyle = s.color;
    c.lineWidth = s.width;
    if (s.tool === 'line') {
      c.beginPath(); c.moveTo(s.x1, s.y1); c.lineTo(s.x2, s.y2); c.stroke();
    } else if (s.tool === 'arrow') {
      drawArrow(c, s.x1, s.y1, s.x2, s.y2, s.width);
    } else if (s.tool === 'rect') {
      c.strokeRect(s.x1, s.y1, s.x2 - s.x1, s.y2 - s.y1);
    } else if (s.tool === 'circle') {
      const rx = (s.x2 - s.x1) / 2;
      const ry = (s.y2 - s.y1) / 2;
      c.beginPath();
      c.ellipse(s.x1 + rx, s.y1 + ry, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
      c.stroke();
    }
  }
  c.restore();
}

function rebuildCommitted() {
  cctx.save();
  cctx.setTransform(1, 0, 0, 1, 0, 0);
  cctx.clearRect(0, 0, committed.width, committed.height);
  cctx.restore();
  for (const s of strokes) renderStroke(cctx, s);
}

function refreshLive() {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
  ctx.drawImage(committed, 0, 0);
  ctx.restore();
  if (current) renderStroke(ctx, current);
}

function updateHistoryButtons() {
  undoBtn.disabled = strokes.length === 0;
  redoBtn.disabled = redoStack.length === 0;
}

const MAX_HISTORY = 40;
const snipBox = document.getElementById('snip-box');
const snipActions = document.getElementById('snip-actions');
let snipStart = null;
let snipRect = null;
let snipDataUrl = '';
let snipBusy = false;

function cancelSnip() {
  snipStart = null;
  snipRect = null;
  snipDataUrl = '';
  snipBox.style.display = 'none';
  snipActions.style.display = 'none';
  reportInteractiveRects();
}

async function finalizeSnipRegion(rect) {
  if (!rect || rect.w < 12 || rect.h < 12 || snipBusy) { cancelSnip(); return; }
  snipBusy = true;
  snipRect = rect;
  try {
    const cap = await window.overlayAPI.captureActiveDisplay();
    if (!cap || !cap.ok || !cap.dataUrl) { toast('Screen capture failed'); cancelSnip(); return; }
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = cap.dataUrl; });
    const sx = Math.round(rect.x * dpr);
    const sy = Math.round(rect.y * dpr);
    const sw = Math.round(rect.w * dpr);
    const sh = Math.round(rect.h * dpr);
    const out = document.createElement('canvas');
    out.width = Math.max(1, sw);
    out.height = Math.max(1, sh);
    const octx = out.getContext('2d');
    const ratioX = img.naturalWidth / Math.max(1, drawCanvas.width);
    const ratioY = img.naturalHeight / Math.max(1, drawCanvas.height);
    octx.drawImage(img, sx * ratioX, sy * ratioY, sw * ratioX, sh * ratioY, 0, 0, sw, sh);
    if (boardMode !== 'transparent') {
      octx.save();
      octx.setTransform(dpr, 0, 0, dpr, -sx, -sy);
      drawBoard(octx, true);
      octx.restore();
    }
    octx.drawImage(committed, sx, sy, sw, sh, 0, 0, sw, sh);
    snipDataUrl = out.toDataURL('image/png');
    snipBox.style.display = 'block';
    snipBox.style.left = `${rect.x}px`;
    snipBox.style.top = `${rect.y}px`;
    snipBox.style.width = `${rect.w}px`;
    snipBox.style.height = `${rect.h}px`;
    snipActions.style.display = 'inline-flex';
    const actTop = rect.y + rect.h + 8 + 44 > cssH ? Math.max(8, rect.y - 46) : rect.y + rect.h + 8;
    const actLeft = Math.max(8, Math.min(cssW - 320, rect.x));
    snipActions.style.left = `${actLeft}px`;
    snipActions.style.top = `${actTop}px`;
    reportInteractiveRects();
  } catch {
    toast('Snip error');
    cancelSnip();
  } finally {
    snipBusy = false;
  }
}

document.getElementById('snip-copy-btn').addEventListener('click', () => {
  if (snipDataUrl) window.overlayAPI.copySnipPng(snipDataUrl);
  cancelSnip();
});
document.getElementById('snip-shelf-btn').addEventListener('click', () => {
  if (snipDataUrl) window.overlayAPI.saveSnipToShelf(snipDataUrl, 'Whiteboard-Snip');
  cancelSnip();
});
document.getElementById('snip-saveas-btn').addEventListener('click', () => {
  if (snipDataUrl) window.overlayAPI.saveSnipAs(snipDataUrl);
  cancelSnip();
});
document.getElementById('snip-cancel-btn').addEventListener('click', cancelSnip);

function commitStroke(s) {
  strokes.push(s);
  if (strokes.length > MAX_HISTORY) {
    strokes.shift();
    rebuildCommitted();
  } else {
    renderStroke(cctx, s);
  }
  redoStack = [];
  refreshLive();
  updateHistoryButtons();
}

function undo() {
  commitText();
  const s = strokes.pop();
  if (!s) return;
  redoStack.push(s);
  rebuildCommitted();
  refreshLive();
  updateHistoryButtons();
}

function redo() {
  const s = redoStack.pop();
  if (!s) return;
  strokes.push(s);
  renderStroke(cctx, s);
  refreshLive();
  updateHistoryButtons();
}

function clearAll() {
  commitText();
  if (!strokes.length) return;
  strokes = [];
  redoStack = [];
  current = null;
  rebuildCommitted();
  refreshLive();
  updateHistoryButtons();
  toast('Board cleared');
}

// ---------------------------------------------------------------
// UI state helpers
// ---------------------------------------------------------------
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1700);
}

function updateSizePreview() {
  const d = Math.max(3, Math.min(20, tool === 'text' ? fontSizeFor(width) / 2 : width));
  sizeDot.style.width = `${d}px`;
  sizeDot.style.height = `${d}px`;
  sizeDot.style.background = tool === 'eraser' ? '#94a3b8' : color;
  sizeDot.style.opacity = tool === 'eraser' ? '1' : String(alpha);
  sizeDot.style.boxShadow = '0 0 0 1px rgba(255,255,255,0.35)';
  updateCursorRingSize();
}

function updateCursorRingSize() {
  if (interactMode) {
    drawCanvas.style.cursor = 'default';
    cursorRing.style.display = 'none';
    return;
  }
  const base = tool === 'eraser' ? width * 3 : tool === 'highlight' ? width * 3 : width;
  const d = Math.max(8, base);
  cursorRing.style.width = `${d}px`;
  cursorRing.style.height = `${d}px`;
  drawCanvas.style.cursor = tool === 'text' ? 'text' : 'none';
  if (tool === 'text') cursorRing.style.display = 'none';
}

function setTool(t) {
  if (interactMode) setInteractMode(false);
  commitText();
  tool = t;
  document.querySelectorAll('#tool-group [data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
  updateSizePreview();
}

function setColor(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return;
  hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
  renderColorWheel();
  syncColorStudioUI();
}

function setBoard(mode, persist = true) {
  if (mode !== 'transparent' && interactMode) setInteractMode(false);
  boardMode = mode;
  document.querySelectorAll('[data-board]').forEach((b) => b.classList.toggle('active', b.dataset.board === mode));
  if (mode === 'white' && color.toLowerCase() === '#ffffff') setColor('#0f172a');
  if (mode === 'dark' && color.toLowerCase() === '#0f172a') setColor('#ffffff');
  drawBoard(bgCtx, false);
  gridBtn.classList.toggle('active', showGrid);
  if (persist) window.overlayAPI.setPrefs({ boardMode: mode, boardGrid: showGrid });
}

function setGrid(on) {
  showGrid = on;
  gridBtn.classList.toggle('active', on);
  drawBoard(bgCtx, false);
  window.overlayAPI.setPrefs({ boardMode, boardGrid: showGrid });
}

// ---------------------------------------------------------------
// Color Wheel Studio Interactions
// ---------------------------------------------------------------
function pickFromWheelEvent(e) {
  const rect = wheelStage.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = e.clientX - cx;
  const dy = e.clientY - cy;
  const rad = rect.width / 2;
  let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (ang < 0) ang += 360;
  hsv.h = ang;
  hsv.s = Math.min(1, Math.hypot(dx, dy) / rad);
  syncColorStudioUI();
}

let pickingWheel = false;
wheelStage.addEventListener('pointerdown', (e) => {
  pickingWheel = true;
  wheelStage.setPointerCapture(e.pointerId);
  pickFromWheelEvent(e);
});
wheelStage.addEventListener('pointermove', (e) => {
  if (pickingWheel) pickFromWheelEvent(e);
});
wheelStage.addEventListener('pointerup', () => {
  if (pickingWheel) {
    pickingWheel = false;
    pushRecentColor(color);
  }
});

cpValSlider.addEventListener('input', () => {
  hsv.v = clamp(Number(cpValSlider.value) / 100, 0, 1);
  renderColorWheel();
  syncColorStudioUI();
});
cpValSlider.addEventListener('change', () => pushRecentColor(color));

cpAlphaSlider.addEventListener('input', () => {
  alpha = clamp(Number(cpAlphaSlider.value) / 100, 0.1, 1);
  syncColorStudioUI();
});

cpHex.addEventListener('input', () => {
  const rgb = hexToRgb(cpHex.value);
  if (!rgb) return;
  hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
  renderColorWheel();
  syncColorStudioUI(true, false);
});
cpHex.addEventListener('change', () => {
  const rgb = hexToRgb(cpHex.value);
  if (rgb) { pushRecentColor(rgbToHex(rgb.r, rgb.g, rgb.b)); }
  syncColorStudioUI();
});

function onRgbFieldInput() {
  const r = clamp(Number(cpR.value) || 0, 0, 255);
  const g = clamp(Number(cpG.value) || 0, 0, 255);
  const b = clamp(Number(cpB.value) || 0, 0, 255);
  hsv = rgbToHsv(r, g, b);
  renderColorWheel();
  syncColorStudioUI(false, true);
}
[cpR, cpG, cpB].forEach((el) => {
  el.addEventListener('input', onRgbFieldInput);
  el.addEventListener('change', () => pushRecentColor(color));
});

wheelTrigger.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleColorPopover();
});
document.getElementById('cp-close-btn').addEventListener('click', () => toggleColorPopover(false));
colorPopover.addEventListener('pointerenter', () => { cursorRing.style.display = 'none'; });

// ---------------------------------------------------------------
// Text tool
// ---------------------------------------------------------------
function layoutTextBox() {
  const size = fontSizeFor(width);
  const lines = textBox.value.split('\n');
  const m = document.createElement('canvas').getContext('2d');
  m.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  const maxW = Math.max(...lines.map((l) => m.measureText(l || ' ').width));
  textBox.style.fontSize = `${size}px`;
  textBox.style.width = `${Math.max(140, Math.ceil(maxW) + 22)}px`;
  textBox.style.height = `${Math.ceil(lines.length * size * 1.25) + 12}px`;
}

function openTextBox(x, y) {
  commitText();
  const lx = Math.min(x, cssW - 180);
  const ly = Math.min(y, cssH - 60);
  textAnchor = { x: lx, y: ly };
  textBox.value = '';
  textBox.style.left = `${lx}px`;
  textBox.style.top = `${ly}px`;
  textBox.style.color = color;
  textBox.style.opacity = String(alpha);
  textBox.style.display = 'block';
  layoutTextBox();
  setTimeout(() => textBox.focus(), 0);
}

function commitText() {
  if (!textAnchor) return;
  const val = textBox.value.replace(/\s+$/, '');
  const anchor = textAnchor;
  textAnchor = null;
  textBox.style.display = 'none';
  textBox.value = '';
  if (val) {
    commitStroke({
      tool: 'text', color, alpha, width, text: val,
      x1: anchor.x + 5.5, y1: anchor.y + 5.5, outline: boardMode === 'transparent',
    });
  }
}

function cancelText() {
  textAnchor = null;
  textBox.style.display = 'none';
  textBox.value = '';
}

textBox.addEventListener('input', layoutTextBox);
textBox.addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitText(); }
  else if (e.key === 'Escape') { e.preventDefault(); cancelText(); }
});
textBox.addEventListener('blur', () => commitText());

// ---------------------------------------------------------------
// Pointer drawing
// ---------------------------------------------------------------
function constrain(s, shift) {
  if (!shift) return;
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  if (s.tool === 'line' || s.tool === 'arrow') {
    const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    const len = Math.hypot(dx, dy);
    s.x2 = s.x1 + Math.cos(ang) * len;
    s.y2 = s.y1 + Math.sin(ang) * len;
  } else if (s.tool === 'rect' || s.tool === 'circle') {
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    s.x2 = s.x1 + Math.sign(dx || 1) * m;
    s.y2 = s.y1 + Math.sign(dy || 1) * m;
  }
}

drawCanvas.addEventListener('mousedown', (e) => e.preventDefault());

drawCanvas.addEventListener('pointerdown', (e) => {
  if (interactMode || e.button !== 0) return;
  if (colorPopover.classList.contains('open')) {
    toggleColorPopover(false);
    return;
  }
  if (tool === 'snip') {
    cancelSnip();
    snipStart = { x: e.clientX, y: e.clientY };
    drawCanvas.setPointerCapture(e.pointerId);
    snipBox.style.display = 'block';
    snipBox.style.left = `${e.clientX}px`;
    snipBox.style.top = `${e.clientY}px`;
    snipBox.style.width = '0px';
    snipBox.style.height = '0px';
    return;
  }
  if (tool === 'text') {
    openTextBox(e.clientX, e.clientY);
    return;
  }
  commitText();
  drawCanvas.setPointerCapture(e.pointerId);
  drawing = true;
  if (['pen', 'highlight', 'eraser'].includes(tool)) {
    current = { tool, color, alpha, width, points: [{ x: e.clientX, y: e.clientY }] };
  } else {
    current = { tool, color, alpha, width, x1: e.clientX, y1: e.clientY, x2: e.clientX, y2: e.clientY };
  }
  refreshLive();
});

drawCanvas.addEventListener('pointermove', (e) => {
  if (interactMode) return;
  if (tool === 'snip') {
    if (!snipStart) return;
    const x = Math.min(snipStart.x, e.clientX);
    const y = Math.min(snipStart.y, e.clientY);
    const w = Math.abs(e.clientX - snipStart.x);
    const h = Math.abs(e.clientY - snipStart.y);
    snipBox.style.left = `${x}px`;
    snipBox.style.top = `${y}px`;
    snipBox.style.width = `${w}px`;
    snipBox.style.height = `${h}px`;
    return;
  }
  if (tool !== 'text' && !document.hidden) {
    cursorRing.style.display = 'block';
    cursorRing.style.left = `${e.clientX}px`;
    cursorRing.style.top = `${e.clientY}px`;
  }
  if (!drawing || !current) return;
  if (current.points) {
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (events.length ? events : [e])) {
      const last = current.points[current.points.length - 1];
      if (Math.hypot(ev.clientX - last.x, ev.clientY - last.y) >= 0.8) {
        current.points.push({ x: ev.clientX, y: ev.clientY });
      }
    }
  } else {
    current.x2 = e.clientX;
    current.y2 = e.clientY;
    constrain(current, e.shiftKey);
  }
  refreshLive();
});

function finishStroke() {
  if (!drawing || !current) return;
  drawing = false;
  const s = current;
  current = null;
  const tiny = !s.points && Math.hypot(s.x2 - s.x1, s.y2 - s.y1) < 3;
  if (tiny) { refreshLive(); return; }
  commitStroke(s);
}

drawCanvas.addEventListener('pointerup', (e) => {
  if (tool === 'snip' && snipStart) {
    const x = Math.min(snipStart.x, e.clientX);
    const y = Math.min(snipStart.y, e.clientY);
    const w = Math.abs(e.clientX - snipStart.x);
    const h = Math.abs(e.clientY - snipStart.y);
    snipStart = null;
    finalizeSnipRegion({ x, y, w, h });
    return;
  }
  finishStroke();
});
drawCanvas.addEventListener('pointercancel', finishStroke);
drawCanvas.addEventListener('pointerleave', () => { cursorRing.style.display = 'none'; });
dock.addEventListener('pointerenter', () => { cursorRing.style.display = 'none'; });

// ---------------------------------------------------------------
// Save
// ---------------------------------------------------------------
async function saveBoard() {
  commitText();
  toggleColorPopover(false);
  const out = document.createElement('canvas');
  out.width = drawCanvas.width;
  out.height = drawCanvas.height;
  const octx = out.getContext('2d');
  octx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBoard(octx, true);
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.drawImage(committed, 0, 0);
  await window.overlayAPI.saveAnnotation({ dataUrl: out.toDataURL('image/png'), copyToClipboard: true });
}

// ---------------------------------------------------------------
// Dock wiring
// ---------------------------------------------------------------
modeDrawBtn.addEventListener('click', () => setInteractMode(false));
modeInteractBtn.addEventListener('click', () => setInteractMode(true));

document.querySelectorAll('#tool-group [data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
document.querySelectorAll('.swatch').forEach((b) => b.addEventListener('click', () => setColor(b.dataset.color)));
document.querySelectorAll('[data-board]').forEach((b) => b.addEventListener('click', () => setBoard(b.dataset.board)));
gridBtn.addEventListener('click', () => setGrid(!showGrid));
sizeSlider.addEventListener('input', () => {
  width = Number(sizeSlider.value);
  updateSizePreview();
  if (textAnchor) layoutTextBox();
});
undoBtn.addEventListener('click', undo);
redoBtn.addEventListener('click', redo);
document.getElementById('clear-btn').addEventListener('click', clearAll);
document.getElementById('save-btn').addEventListener('click', saveBoard);
document.getElementById('close-btn').addEventListener('click', () => {
  commitText();
  toggleColorPopover(false);
  window.overlayAPI.close();
});
document.getElementById('collapse-btn').addEventListener('click', (e) => {
  dock.classList.toggle('collapsed');
  if (dock.classList.contains('collapsed')) toggleColorPopover(false);
  e.currentTarget.style.transform = dock.classList.contains('collapsed') ? 'rotate(180deg)' : '';
  reportInteractiveRects();
});

// Draggable dock
(() => {
  const grip = document.getElementById('dock-grip');
  let drag = null;
  grip.addEventListener('pointerdown', (e) => {
    const r = dock.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    dock.style.transform = 'none';
    dock.style.left = `${r.left}px`;
    dock.style.top = `${r.top}px`;
    grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const r = dock.getBoundingClientRect();
    const x = Math.max(4, Math.min(cssW - r.width - 4, e.clientX - drag.dx));
    const y = Math.max(4, Math.min(cssH - r.height - 4, e.clientY - drag.dy));
    dock.style.left = `${x}px`;
    dock.style.top = `${y}px`;
    if (colorPopover.classList.contains('open')) positionColorPopover();
    reportInteractiveRects();
  });
  grip.addEventListener('pointerup', () => { drag = null; reportInteractiveRects(); });
})();

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (document.activeElement === textBox || tag === 'INPUT') {
    if (e.key === 'Escape' && tag === 'INPUT') toggleColorPopover(false);
    return;
  }
  const k = e.key.toLowerCase();
  if (e.key === 'Escape') {
    if (snipActions.style.display !== 'none' || snipStart) { cancelSnip(); return; }
    if (colorPopover.classList.contains('open')) { toggleColorPopover(false); return; }
    window.overlayAPI.close();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
  if ((e.ctrlKey || e.metaKey) && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); saveBoard(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === 'v') { setInteractMode(!interactMode); return; }
  const map = { p: 'pen', h: 'highlight', l: 'line', a: 'arrow', r: 'rect', o: 'circle', t: 'text', e: 'eraser', s: 'snip' };
  if (map[k]) { setTool(map[k]); return; }
  if (k === 'g') { setGrid(!showGrid); return; }
  if (e.key === '[') { sizeSlider.value = String(Math.max(1, width - 1)); sizeSlider.dispatchEvent(new Event('input')); }
  if (e.key === ']') { sizeSlider.value = String(Math.min(40, width + 1)); sizeSlider.dispatchEvent(new Event('input')); }
});

// ---------------------------------------------------------------
// Init from main process
// ---------------------------------------------------------------
window.overlayAPI.onInit((cfg) => {
  if (cfg?.theme) document.documentElement.setAttribute('data-theme', cfg.theme);
  interactMode = false;
  dock.classList.remove('interact-mode');
  modeDrawBtn.classList.add('active');
  modeInteractBtn.classList.remove('interact-active');
  toggleColorPopover(false);

  const mode = ['transparent', 'white', 'dark'].includes(cfg.boardMode) ? cfg.boardMode : 'transparent';
  showGrid = Boolean(cfg.boardGrid);
  const w = cfg.width || window.innerWidth;
  const h = cfg.height || window.innerHeight;
  const ratio = cfg.scaleFactor || window.devicePixelRatio || 1;
  const sizeChanged = w !== cssW || h !== cssH || ratio !== dpr || bgCanvas.width === 0 || committed.width !== Math.round(w * ratio);
  boardMode = mode;
  if (sizeChanged) resizeAll(w, h, ratio);
  setBoard(mode, false);
  setGrid(showGrid);
  window.overlayAPI.setPrefs({ boardMode, boardGrid: showGrid });
  updateSizePreview();
  updateHistoryButtons();
  reportInteractiveRects();
  window.focus();
});

window.overlayAPI.onPrefs && window.overlayAPI.onPrefs((p) => {
  if (p?.theme) document.documentElement.setAttribute('data-theme', p.theme);
  if (typeof p?.perfMode === 'boolean') document.body.classList.toggle('perf-mode', p.perfMode);
});

renderRecentColors();
renderColorWheel();
syncColorStudioUI();
resizeAll(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
updateHistoryButtons();
