(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./solver'), require('./stem-math'));
  } else {
    root.StudyFlowGrapher = factory(root.StudyFlowSolver, root.StudyFlowStemMath);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Solver, SM) {
  'use strict';

  const PALETTE = ['#38bdf8', '#34d399', '#f472b6', '#fbbf24', '#a78bfa', '#fb7185', '#22d3ee', '#4ade80'];

  function createGrapher(canvas, options = {}) {
    const ctx = canvas.getContext('2d');
    const getAngleMode = options.getAngleMode || (() => 'RAD');
    const onHover = options.onHover || (() => {});
    const onSnapSelect = options.onSnapSelect || (() => {});
    const onCurvesChange = options.onCurvesChange || (() => {});

    let xMin = -10, xMax = 10, yMin = -6.5, yMax = 6.5;
    let piAxis = false;
    let showDeriv = false;
    let showDeriv2 = false;
    let showIntegral = false;
    let intA = -2, intB = 2;
    let curves = []; // { id, expr, color, visible, parsed }
    let snapPoints = [];
    let selectedSnap = null;
    let eulerSeed = null; // { x0, y0 }
    let isLight = false;
    let dragging = false;
    let lastPt = { x: 0, y: 0 };
    let rafPending = false;
    let colorIdx = 0;

    function syncTheme() {
      const th = document.documentElement.getAttribute('data-theme') || 'obsidian';
      isLight = th === 'mist';
      return th;
    }

    function splitArgs(str) {
      const out = []; let cur = '', d = 0;
      for (const ch of str) {
        if (ch === '(' || ch === '[') d++;
        else if (ch === ')' || ch === ']') d = Math.max(0, d - 1);
        if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; }
        else cur += ch;
      }
      if (cur.trim()) out.push(cur.trim());
      return out;
    }

    const FUNC_LHS_RE = /^[a-zA-Z][a-zA-Z0-9_]*\s*\(\s*x\s*\)$/i;

    function compileCurve(rawExpr) {
      const expr = String(rawExpr || '').trim();
      if (!expr) return null;
      const evalOpts = () => ({ angleMode: getAngleMode() });

      // Parametric: param(xt, yt, t0, t1)
      const pm = expr.match(/^param\s*\(([\s\S]+)\)$/i);
      if (pm) {
        const a = splitArgs(pm[1]);
        if (a.length >= 2) {
          const xAst = Solver.parseAST(a[0]);
          const yAst = Solver.parseAST(a[1]);
          const t0 = a[2] ? Solver.evalAST(Solver.parseAST(a[2]), {}, evalOpts()) : 0;
          const t1 = a[3] ? Solver.evalAST(Solver.parseAST(a[3]), {}, evalOpts()) : 2 * Math.PI;
          return { mode: 'param', xAst, yAst, t0, t1 };
        }
      }

      // Polar: polar(rExpr, t0, t1)
      const plm = expr.match(/^polar\s*\(([\s\S]+)\)$/i);
      if (plm) {
        const a = splitArgs(plm[1]);
        if (a.length >= 1) {
          const rAst = Solver.parseAST(a[0]);
          const t0 = a[1] ? Solver.evalAST(Solver.parseAST(a[1]), {}, evalOpts()) : 0;
          const t1 = a[2] ? Solver.evalAST(Solver.parseAST(a[2]), {}, evalOpts()) : 2 * Math.PI;
          return { mode: 'polar', rAst, t0, t1 };
        }
      }

      // Slope field: slopefield(expr_xy)
      const sfm = expr.match(/^slopefield\s*\(([\s\S]+)\)$/i);
      if (sfm) {
        return { mode: 'slopefield', ast: Solver.parseAST(sfm[1]) };
      }

      // Complex roots Argand: croots(z, n)
      const crm = expr.match(/^croots\s*\(([\s\S]+)\)$/i);
      if (crm) {
        const a = splitArgs(crm[1]);
        const n = Math.max(1, Math.min(24, Math.round(Number(a[1] || 3))));
        let re = 1, im = 0;
        const zStr = String(a[0] || '1').replace(/\s+/g, '');
        if (/^[-+]?\d*\.?\d+$/.test(zStr)) re = Number(zStr);
        else {
          const zm = zStr.match(/^([-+]?\d*\.?\d+)?([+-]?\d*\.?\d*)i$/i);
          if (zm) { re = zm[1] ? Number(zm[1]) : 0; im = zm[2] === '' || zm[2] === '+' ? 1 : zm[2] === '-' ? -1 : Number(zm[2]); }
        }
        return { mode: 'argand', points: SM.croots({ re, im }, n) };
      }

      // Inequality: y <= ..., f(x) <= 2x + 1, a*x + b*y <= c
      const ineqMatch = expr.match(/^([\s\S]+?)\s*(<=|>=|<|>)\s*([\s\S]+)$/);
      if (ineqMatch) {
        const lRaw = ineqMatch[1].trim();
        const rRaw = ineqMatch[3].trim();
        const normL = FUNC_LHS_RE.test(lRaw) ? 'y' : lRaw;
        const normR = FUNC_LHS_RE.test(rRaw) ? 'y' : rRaw;
        const lhs = Solver.parseAST(normL);
        const rhs = Solver.parseAST(normR);
        return { mode: 'ineq', op: ineqMatch[2], lhs, rhs };
      }

      // Equation: y = f(x), f(x) = 3x, g(x) = sin(x), x = 2, OR implicit F(x,y) = G(x,y)
      const eqParts = expr.split('=');
      if (eqParts.length === 2) {
        const lRaw = eqParts[0].trim();
        const rRaw = eqParts[1].trim();
        if (/^y$/i.test(lRaw) || FUNC_LHS_RE.test(lRaw)) {
          return { mode: 'explicit', ast: Solver.parseAST(rRaw) };
        }
        if (/^y$/i.test(rRaw) || FUNC_LHS_RE.test(rRaw)) {
          return { mode: 'explicit', ast: Solver.parseAST(lRaw) };
        }
        const lhs = Solver.parseAST(lRaw);
        const rhs = Solver.parseAST(rRaw);
        const vars = new Set();
        Solver.collectVariables(lhs, vars);
        Solver.collectVariables(rhs, vars);
        if (vars.has('y') || /^x$/i.test(lRaw) || /^x$/i.test(rRaw)) {
          return { mode: 'implicit', lhs, rhs };
        }
        return { mode: 'explicit', ast: lhs };
      }

      return { mode: 'explicit', ast: Solver.parseAST(expr) };
    }

    function addCurve(rawExpr, color) {
      const expr = String(rawExpr || '').trim();
      if (!expr) return { ok: false, error: 'Empty expression' };
      try {
        const parsed = compileCurve(expr);
        if (!parsed) return { ok: false, error: 'Invalid expression' };
        const curve = {
          id: `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          expr,
          color: color || PALETTE[colorIdx++ % PALETTE.length],
          visible: true,
          parsed,
        };
        curves.push(curve);
        scheduleRender();
        onCurvesChange(exportCurves());
        return { ok: true, curve };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }

    function removeCurve(id) {
      curves = curves.filter((c) => c.id !== id);
      scheduleRender();
      onCurvesChange(exportCurves());
    }

    function toggleCurve(id) {
      const c = curves.find((x) => x.id === id);
      if (c) { c.visible = !c.visible; scheduleRender(); onCurvesChange(exportCurves()); }
    }

    function clearCurves() {
      curves = [];
      snapPoints = [];
      selectedSnap = null;
      eulerSeed = null;
      scheduleRender();
      onCurvesChange([]);
    }

    function exportCurves() {
      return curves.map((c) => ({ expr: c.expr, color: c.color, visible: c.visible }));
    }

    function loadCurves(list) {
      curves = [];
      if (!Array.isArray(list)) return;
      for (const item of list.slice(0, 10)) {
        try {
          const parsed = compileCurve(item.expr);
          if (parsed) {
            curves.push({
              id: `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
              expr: item.expr,
              color: item.color || PALETTE[colorIdx++ % PALETTE.length],
              visible: item.visible !== false,
              parsed,
            });
          }
        } catch {}
      }
      scheduleRender();
    }

    function sizeCanvas() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const w = Math.max(100, Math.round(rect.width * dpr));
      const h = Math.max(100, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      return { w: rect.width, h: rect.height, dpr };
    }

    const toPxX = (x, w) => ((x - xMin) / (xMax - xMin)) * w;
    const toPxY = (y, h) => h - ((y - yMin) / (yMax - yMin)) * h;
    const toWorldX = (px, w) => xMin + (px / w) * (xMax - xMin);
    const toWorldY = (py, h) => yMin + ((h - py) / h) * (yMax - yMin);

    function niceStep(range, targetTicks = 8) {
      const rough = range / targetTicks;
      const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
      const norm = rough / pow10;
      if (norm < 1.5) return 1 * pow10;
      if (norm < 3.5) return 2 * pow10;
      if (norm < 7.5) return 5 * pow10;
      return 10 * pow10;
    }

    function formatPiTick(val) {
      const k = val / Math.PI;
      if (Math.abs(k) < 1e-9) return '0';
      const num2 = Math.round(k * 2);
      if (Math.abs(k * 2 - num2) < 1e-6) {
        if (num2 % 2 === 0) {
          const m = num2 / 2;
          return m === 1 ? 'π' : m === -1 ? '-π' : `${m}π`;
        }
        return num2 === 1 ? 'π/2' : num2 === -1 ? '-π/2' : `${num2}π/2`;
      }
      return Number(val.toPrecision(3)).toString();
    }

    function evalExplicit(curve, x) {
      const angleMode = getAngleMode();
      return Solver.evalAST(curve.parsed.ast, { x }, { angleMode });
    }

    function drawGrid(w, h) {
      const th = syncTheme();
      const bg = th === 'mist'
        ? 'rgba(248, 250, 252, 0.97)'
        : th === 'prism'
          ? 'rgba(17, 11, 36, 0.95)'
          : th === 'emerald'
            ? 'rgba(5, 20, 18, 0.95)'
            : 'rgba(6, 10, 22, 0.94)';
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const gridColor = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.11)';
      const axisColor = isLight ? 'rgba(15, 23, 42, 0.55)' : 'rgba(226, 232, 240, 0.45)';
      const textColor = isLight ? '#475569' : '#94a3b8';

      const xStep = piAxis ? Math.PI / 2 : niceStep(xMax - xMin, 9);
      const yStep = niceStep(yMax - yMin, 6);

      ctx.lineWidth = 1;
      ctx.strokeStyle = gridColor;
      ctx.beginPath();
      const xStart = Math.floor(xMin / xStep) * xStep;
      for (let x = xStart; x <= xMax + xStep * 0.5; x += xStep) {
        const px = Math.round(toPxX(x, w)) + 0.5;
        ctx.moveTo(px, 0); ctx.lineTo(px, h);
      }
      const yStart = Math.floor(yMin / yStep) * yStep;
      for (let y = yStart; y <= yMax + yStep * 0.5; y += yStep) {
        const py = Math.round(toPxY(y, h)) + 0.5;
        ctx.moveTo(0, py); ctx.lineTo(w, py);
      }
      ctx.stroke();

      // Axes
      ctx.strokeStyle = axisColor;
      ctx.lineWidth = 1.4;
      const axX = toPxX(0, w), axY = toPxY(0, h);
      ctx.beginPath();
      if (axY >= 0 && axY <= h) { ctx.moveTo(0, axY); ctx.lineTo(w, axY); }
      if (axX >= 0 && axX <= w) { ctx.moveTo(axX, 0); ctx.lineTo(axX, h); }
      ctx.stroke();

      // Tick Labels
      ctx.font = '600 10px "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const labelY = Math.max(4, Math.min(h - 14, axY + 4));
      for (let x = xStart; x <= xMax + xStep * 0.5; x += xStep) {
        if (Math.abs(x) < xStep * 0.05) continue;
        const px = toPxX(x, w);
        if (px < 18 || px > w - 18) continue;
        const lbl = piAxis ? formatPiTick(x) : Number(x.toPrecision(4)).toString();
        ctx.fillText(lbl, px, labelY);
      }
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const labelX = Math.max(28, Math.min(w - 6, axX - 5));
      for (let y = yStart; y <= yMax + yStep * 0.5; y += yStep) {
        if (Math.abs(y) < yStep * 0.05) continue;
        const py = toPxY(y, h);
        if (py < 10 || py > h - 10) continue;
        ctx.fillText(Number(y.toPrecision(4)).toString(), labelX, py);
      }
    }

    function drawExplicitCurve(curve, w, h) {
      const f = (x) => evalExplicit(curve, x);
      const samples = Math.min(1200, Math.max(450, Math.round(w * 2)));
      const dx = (xMax - xMin) / samples;
      const yRange = yMax - yMin;

      // Shaded Definite Integral Area
      if (showIntegral && curve.visible) {
        const lo = Math.max(xMin, Math.min(intA, intB));
        const hi = Math.min(xMax, Math.max(intA, intB));
        if (hi > lo) {
          ctx.save();
          ctx.fillStyle = curve.color + '28';
          ctx.beginPath();
          const steps = 160;
          ctx.moveTo(toPxX(lo, w), toPxY(0, h));
          for (let i = 0; i <= steps; i++) {
            const x = lo + ((hi - lo) * i) / steps;
            const y = f(x);
            if (Number.isFinite(y) && Math.abs(y) < yRange * 20) ctx.lineTo(toPxX(x, w), toPxY(y, h));
          }
          ctx.lineTo(toPxX(hi, w), toPxY(0, h));
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      const drawFunc = (fn, color, width, dash = []) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.beginPath();
        let penDown = false;
        let prevY = NaN;
        for (let i = 0; i <= samples; i++) {
          const x = xMin + i * dx;
          const y = fn(x);
          const valid = Number.isFinite(y) && Math.abs(y) < yRange * 40;
          if (!valid) { penDown = false; prevY = NaN; continue; }
          // Asymptote & jump discontinuity break detection!
          if (penDown && Number.isFinite(prevY)) {
            const jump = Math.abs(y - prevY);
            if (jump > yRange * 0.95) {
              // Confirm steep slope / pole at midpoint
              const ym = fn(x - dx * 0.5);
              if (!Number.isFinite(ym) || Math.abs(ym - prevY) > yRange * 0.45 || Math.abs(y - ym) > yRange * 0.45) {
                penDown = false;
                // Subtle dashed asymptote indicator
                if (dash.length === 0 && Math.abs(y - prevY) > yRange * 2.5) {
                  ctx.stroke();
                  ctx.save();
                  ctx.strokeStyle = color + '48';
                  ctx.lineWidth = 1;
                  ctx.setLineDash([4, 4]);
                  ctx.beginPath();
                  const ax = toPxX(x - dx * 0.5, w);
                  ctx.moveTo(ax, 0); ctx.lineTo(ax, h);
                  ctx.stroke();
                  ctx.restore();
                  ctx.beginPath();
                }
              }
            }
          }
          const px = toPxX(x, w), py = toPxY(y, h);
          if (!penDown) { ctx.moveTo(px, py); penDown = true; }
          else ctx.lineTo(px, py);
          prevY = y;
        }
        ctx.stroke();
        ctx.restore();
      };

      drawFunc(f, curve.color, 2.2);
      if (showDeriv) drawFunc((x) => SM.diff(f, x), curve.color + 'bb', 1.4, [5, 4]);
      if (showDeriv2) drawFunc((x) => SM.diff2(f, x), curve.color + '88', 1.2, [2, 3]);

      // Collect Snap Points: y-intercept, roots, local extrema
      const y0 = f(0);
      if (0 >= xMin && 0 <= xMax && Number.isFinite(y0) && y0 >= yMin && y0 <= yMax) {
        snapPoints.push({ x: 0, y: y0, color: curve.color, kind: 'y-int' });
      }
      let pyPrev = f(xMin);
      const sCount = 260;
      const sdx = (xMax - xMin) / sCount;
      let dPrev = SM.diff(f, xMin);
      for (let i = 1; i <= sCount; i++) {
        const x = xMin + i * sdx;
        const y = f(x);
        if (Number.isFinite(pyPrev) && Number.isFinite(y) && pyPrev * y <= 0 && Math.abs(y - pyPrev) < yRange * 0.8) {
          let lo = x - sdx, hi = x;
          for (let k = 0; k < 22; k++) {
            const m = 0.5 * (lo + hi);
            const fm = f(m);
            if (fm * pyPrev <= 0) hi = m; else lo = m;
          }
          const xr = 0.5 * (lo + hi);
          if (Math.abs(f(xr)) < yRange * 0.02) snapPoints.push({ x: xr, y: 0, color: curve.color, kind: 'root' });
        }
        const dCur = SM.diff(f, x);
        if (Number.isFinite(dPrev) && Number.isFinite(dCur) && dPrev * dCur <= 0 && Math.abs(dCur - dPrev) < 1e3) {
          const xe = x - sdx * 0.5;
          const ye = f(xe);
          if (Number.isFinite(ye) && ye >= yMin && ye <= yMax) {
            snapPoints.push({ x: xe, y: ye, color: curve.color, kind: dCur < dPrev ? 'max' : 'min' });
          }
        }
        pyPrev = y; dPrev = dCur;
      }
    }

    function drawImplicit(curve, w, h) {
      const opts = { angleMode: getAngleMode() };
      const F = (x, y) => Solver.evalAST(curve.parsed.lhs, { x, y }, opts) - Solver.evalAST(curve.parsed.rhs, { x, y }, opts);
      const cols = 100, rows = 70;
      const dx = (xMax - xMin) / cols, dy = (yMax - yMin) / rows;
      ctx.save();
      ctx.strokeStyle = curve.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const x0 = xMin + i * dx, x1 = x0 + dx;
          const y0 = yMin + j * dy, y1 = y0 + dy;
          const v00 = F(x0, y0), v10 = F(x1, y0), v11 = F(x1, y1), v01 = F(x0, y1);
          if (!Number.isFinite(v00) || !Number.isFinite(v10) || !Number.isFinite(v11) || !Number.isFinite(v01)) continue;
          const pts = [];
          const interp = (a, b, va, vb) => a + (b - a) * (-va / (vb - va));
          if (v00 * v10 < 0) pts.push([interp(x0, x1, v00, v10), y0]);
          if (v10 * v11 < 0) pts.push([x1, interp(y0, y1, v10, v11)]);
          if (v11 * v01 < 0) pts.push([interp(x1, x0, v11, v01), y1]);
          if (v01 * v00 < 0) pts.push([x0, interp(y1, y0, v01, v00)]);
          if (pts.length >= 2) {
            ctx.moveTo(toPxX(pts[0][0], w), toPxY(pts[0][1], h));
            ctx.lineTo(toPxX(pts[1][0], w), toPxY(pts[1][1], h));
          }
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawInequality(curve, w, h) {
      const opts = { angleMode: getAngleMode() };
      const op = curve.parsed.op;
      const cell = 6;
      ctx.save();
      ctx.fillStyle = curve.color + '26';
      for (let py = 0; py < h; py += cell) {
        const y = toWorldY(py + cell * 0.5, h);
        for (let px = 0; px < w; px += cell) {
          const x = toWorldX(px + cell * 0.5, w);
          const l = Solver.evalAST(curve.parsed.lhs, { x, y }, opts);
          const r = Solver.evalAST(curve.parsed.rhs, { x, y }, opts);
          const ok = op === '<=' ? l <= r : op === '<' ? l < r : op === '>=' ? l >= r : l > r;
          if (ok) ctx.fillRect(px, py, cell, cell);
        }
      }
      ctx.restore();
      drawImplicit(curve, w, h);
    }

    function drawParam(curve, w, h) {
      const opts = { angleMode: getAngleMode() };
      const steps = 400;
      const { xAst, yAst, t0, t1 } = curve.parsed;
      ctx.save();
      ctx.strokeStyle = curve.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= steps; i++) {
        const t = t0 + ((t1 - t0) * i) / steps;
        const x = Solver.evalAST(xAst, { t }, opts);
        const y = Solver.evalAST(yAst, { t }, opts);
        if (!Number.isFinite(x) || !Number.isFinite(y)) { started = false; continue; }
        const px = toPxX(x, w), py = toPxY(y, h);
        if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawPolar(curve, w, h) {
      const opts = { angleMode: 'RAD' };
      const steps = 500;
      const { rAst, t0, t1 } = curve.parsed;
      ctx.save();
      ctx.strokeStyle = curve.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= steps; i++) {
        const t = t0 + ((t1 - t0) * i) / steps;
        const rad = Solver.evalAST(rAst, { t, theta: t }, opts);
        if (!Number.isFinite(rad)) { started = false; continue; }
        const x = rad * Math.cos(t), y = rad * Math.sin(t);
        const px = toPxX(x, w), py = toPxY(y, h);
        if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawSlopeField(curve, w, h) {
      const opts = { angleMode: getAngleMode() };
      const nx = 22, ny = 14;
      const seg = 11;
      ctx.save();
      ctx.strokeStyle = curve.color + 'bb';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= nx; i++) {
        for (let j = 0; j <= ny; j++) {
          const x = xMin + ((xMax - xMin) * i) / nx;
          const y = yMin + ((yMax - yMin) * j) / ny;
          const m = Solver.evalAST(curve.parsed.ast, { x, y }, opts);
          if (!Number.isFinite(m)) continue;
          const ang = Math.atan(m * ((xMax - xMin) / (yMax - yMin)) * (h / w));
          const cx = toPxX(x, w), cy = toPxY(y, h);
          ctx.moveTo(cx - seg * Math.cos(ang) * 0.5, cy + seg * Math.sin(ang) * 0.5);
          ctx.lineTo(cx + seg * Math.cos(ang) * 0.5, cy - seg * Math.sin(ang) * 0.5);
        }
      }
      ctx.stroke();
      if (eulerSeed) {
        const trace = (dir) => {
          ctx.beginPath();
          let x = eulerSeed.x0, y = eulerSeed.y0;
          const hStep = dir * ((xMax - xMin) / 220);
          ctx.moveTo(toPxX(x, w), toPxY(y, h));
          for (let k = 0; k < 240; k++) {
            const m = Solver.evalAST(curve.parsed.ast, { x, y }, opts);
            if (!Number.isFinite(m)) break;
            y += hStep * m; x += hStep;
            if (x < xMin || x > xMax || Math.abs(y) > (yMax - yMin) * 8) break;
            ctx.lineTo(toPxX(x, w), toPxY(y, h));
          }
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2.2;
          ctx.stroke();
        };
        trace(1); trace(-1);
      }
      ctx.restore();
    }

    function drawArgand(curve, w, h) {
      const pts = curve.parsed.points;
      if (!pts.length) return;
      const rad = Math.hypot(pts[0].re, pts[0].im);
      ctx.save();
      ctx.strokeStyle = curve.color + '55';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(toPxX(0, w), toPxY(0, h), Math.abs(toPxX(rad, w) - toPxX(0, w)), Math.abs(toPxY(rad, h) - toPxY(0, h)), 0, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = curve.color;
      ctx.fillStyle = curve.color;
      pts.forEach((p, i) => {
        const px = toPxX(p.re, w), py = toPxY(p.im, h);
        ctx.beginPath(); ctx.moveTo(toPxX(0, w), toPxY(0, h)); ctx.lineTo(px, py); ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py, 4.5, 0, 2 * Math.PI); ctx.fill();
        snapPoints.push({ x: p.re, y: p.im, color: curve.color, kind: `z${i}` });
      });
      ctx.restore();
    }

    function render() {
      rafPending = false;
      syncTheme();
      const { w, h, dpr } = sizeCanvas();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      snapPoints = [];

      drawGrid(w, h);
      const visible = curves.filter((c) => c.visible);
      for (const c of visible) {
        if (c.parsed.mode === 'explicit') drawExplicitCurve(c, w, h);
        else if (c.parsed.mode === 'implicit') drawImplicit(c, w, h);
        else if (c.parsed.mode === 'ineq') drawInequality(c, w, h);
        else if (c.parsed.mode === 'param') drawParam(c, w, h);
        else if (c.parsed.mode === 'polar') drawPolar(c, w, h);
        else if (c.parsed.mode === 'slopefield') drawSlopeField(c, w, h);
        else if (c.parsed.mode === 'argand') drawArgand(c, w, h);
      }

      // Curve-curve intersections for explicit curves
      const expCurves = visible.filter((c) => c.parsed.mode === 'explicit');
      for (let a = 0; a < expCurves.length; a++) {
        for (let b = a + 1; b < expCurves.length; b++) {
          const fa = (x) => evalExplicit(expCurves[a], x) - evalExplicit(expCurves[b], x);
          const steps = 180;
          const dx = (xMax - xMin) / steps;
          let prev = fa(xMin);
          for (let i = 1; i <= steps; i++) {
            const x = xMin + i * dx;
            const cur = fa(x);
            if (Number.isFinite(prev) && Number.isFinite(cur) && prev * cur <= 0 && Math.abs(cur - prev) < (yMax - yMin) * 0.8) {
              const xm = x - dx * 0.5;
              const ym = evalExplicit(expCurves[a], xm);
              if (Number.isFinite(ym) && ym >= yMin && ym <= yMax) {
                snapPoints.push({ x: xm, y: ym, color: '#ffffff', kind: 'int' });
              }
            }
            prev = cur;
          }
        }
      }

      // Deduplicate & render snap dots
      const dedup = [];
      for (const sp of snapPoints) {
        if (!dedup.some((d) => Math.hypot(d.x - sp.x, d.y - sp.y) < (xMax - xMin) * 0.015)) dedup.push(sp);
      }
      snapPoints = dedup;
      for (const sp of snapPoints) {
        const px = toPxX(sp.x, w), py = toPxY(sp.y, h);
        if (px < 0 || px > w || py < 0 || py > h) continue;
        ctx.beginPath();
        ctx.arc(px, py, selectedSnap && Math.hypot(selectedSnap.x - sp.x, selectedSnap.y - sp.y) < 1e-4 ? 5.5 : 3.4, 0, 2 * Math.PI);
        ctx.fillStyle = sp.color;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = isLight ? '#0f172a' : '#020617';
        ctx.stroke();
      }
    }

    function scheduleRender() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(render);
    }

    function resetView() { xMin = -10; xMax = 10; yMin = -6.5; yMax = 6.5; scheduleRender(); }
    function autoFitY() {
      const exp = curves.filter((c) => c.visible && c.parsed.mode === 'explicit');
      if (!exp.length) return;
      let lo = Infinity, hi = -Infinity;
      for (const c of exp) {
        for (let i = 0; i <= 120; i++) {
          const y = evalExplicit(c, xMin + ((xMax - xMin) * i) / 120);
          if (Number.isFinite(y) && Math.abs(y) < 1e4) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
        }
      }
      if (Number.isFinite(lo) && Number.isFinite(hi) && hi > lo) {
        const pad = (hi - lo) * 0.14;
        yMin = lo - pad; yMax = hi + pad;
        scheduleRender();
      }
    }

    // Mouse pan / wheel zoom / snap-dot click / Euler seed
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      const wx = toWorldX(px, rect.width), wy = toWorldY(py, rect.height);
      const hit = snapPoints.find((sp) => Math.hypot(toPxX(sp.x, rect.width) - px, toPxY(sp.y, rect.height) - py) < 9);
      if (hit) {
        selectedSnap = hit;
        onSnapSelect(hit);
        scheduleRender();
        return;
      }
      if (curves.some((c) => c.visible && c.parsed.mode === 'slopefield')) {
        eulerSeed = { x0: wx, y0: wy };
        scheduleRender();
      }
      dragging = true;
      lastPt = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      if (dragging) {
        const dx = e.clientX - lastPt.x, dy = e.clientY - lastPt.y;
        lastPt = { x: e.clientX, y: e.clientY };
        const wxShift = (dx / rect.width) * (xMax - xMin);
        const wyShift = (dy / rect.height) * (yMax - yMin);
        xMin -= wxShift; xMax -= wxShift; yMin += wyShift; yMax += wyShift;
        scheduleRender();
        return;
      }
      if (e.target === canvas) {
        const wx = toWorldX(e.clientX - rect.left, rect.width);
        const wy = toWorldY(e.clientY - rect.top, rect.height);
        onHover(wx, wy);
      }
    });
    window.addEventListener('mouseup', () => { dragging = false; });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const wx = toWorldX(e.clientX - rect.left, rect.width);
      const wy = toWorldY(e.clientY - rect.top, rect.height);
      const factor = e.deltaY > 0 ? 1.14 : 0.88;
      xMin = wx - (wx - xMin) * factor;
      xMax = wx + (xMax - wx) * factor;
      yMin = wy - (wy - yMin) * factor;
      yMax = wy + (yMax - wy) * factor;
      scheduleRender();
    }, { passive: false });

    return {
      addCurve, removeCurve, toggleCurve, clearCurves, exportCurves, loadCurves,
      getCurves: () => curves,
      render: scheduleRender,
      resetView, autoFitY,
      setPiAxis: (v) => { piAxis = Boolean(v); scheduleRender(); },
      setShowDeriv: (v) => { showDeriv = Boolean(v); scheduleRender(); },
      setShowDeriv2: (v) => { showDeriv2 = Boolean(v); scheduleRender(); },
      setShowIntegral: (v, a, b) => { showIntegral = Boolean(v); if (a !== undefined) intA = a; if (b !== undefined) intB = b; scheduleRender(); },
      toPngDataUrl: () => canvas.toDataURL('image/png'),
    };
  }

  // Pure headless compiler helper for tests/verification
  function compileExpression(rawExpr, angleMode = 'RAD') {
    const expr = String(rawExpr || '').trim();
    if (!expr) return null;
    const funcLhsRe = /^[a-zA-Z][a-zA-Z0-9_]*\s*\(\s*x\s*\)$/i;
    const eqParts = expr.split('=');
    if (eqParts.length === 2) {
      const lRaw = eqParts[0].trim();
      const rRaw = eqParts[1].trim();
      if (/^y$/i.test(lRaw) || funcLhsRe.test(lRaw)) {
        const ast = Solver.parseAST(rRaw);
        return { mode: 'explicit', evalAt: (x) => Solver.evalAST(ast, { x }, { angleMode }) };
      }
      if (/^y$/i.test(rRaw) || funcLhsRe.test(rRaw)) {
        const ast = Solver.parseAST(lRaw);
        return { mode: 'explicit', evalAt: (x) => Solver.evalAST(ast, { x }, { angleMode }) };
      }
      const lhs = Solver.parseAST(lRaw);
      const rhs = Solver.parseAST(rRaw);
      return { mode: 'implicit', evalAt: (x, y) => Solver.evalAST(lhs, { x, y }, { angleMode }) - Solver.evalAST(rhs, { x, y }, { angleMode }) };
    }
    const ast = Solver.parseAST(expr);
    return { mode: 'explicit', evalAt: (x) => Solver.evalAST(ast, { x }, { angleMode }) };
  }

  return { createGrapher, compileExpression, PALETTE };
});
