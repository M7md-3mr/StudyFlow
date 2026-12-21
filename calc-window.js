(() => {
  'use strict';

  const api = window.popoutAPI;
  const Calc = window.StudyFlowCalc;
  const Units = window.StudyFlowUnits;
  const GrapherMod = window.StudyFlowGrapher;

  const exprInput = document.getElementById('expr-input');
  const resVal = document.getElementById('res-val');
  const resSub = document.getElementById('res-sub');
  const ansLabel = document.getElementById('ans-label');
  const angleBtn = document.getElementById('angle-btn');
  const fmtBtn = document.getElementById('fmt-btn');
  const fracBtn = document.getElementById('frac-btn');
  const unitsBtn = document.getElementById('units-btn');
  const graphBtn = document.getElementById('graph-btn');
  const historyBtn = document.getElementById('history-btn');
  const unitsDrawer = document.getElementById('units-drawer');
  const historyDrawer = document.getElementById('history-drawer');
  const graphPanel = document.getElementById('graph-panel');
  const histList = document.getElementById('hist-list');

  let angleMode = 'DEG';
  let numFmt = 'STD';
  let fracMode = 'DEC';
  let ans = 0;
  let vars = {};
  let history = [];
  let activePanel = 'none'; // 'none' | 'units' | 'history' | 'graph'
  let lastResultText = '';
  let activeUnitCat = Units.UNIT_CATEGORIES[0].id;
  let grapher = null;

  function applyPrefs(prefs) {
    if (!prefs) return;
    if (prefs.theme) document.documentElement.setAttribute('data-theme', prefs.theme);
    if (typeof prefs.perfMode === 'boolean') document.body.classList.toggle('perf-mode', prefs.perfMode);
    if (grapher) grapher.render();
  }

  function setPanel(next) {
    activePanel = activePanel === next ? 'none' : next;
    unitsDrawer.classList.toggle('hidden', activePanel !== 'units');
    historyDrawer.classList.toggle('hidden', activePanel !== 'history');
    graphPanel.classList.toggle('hidden', activePanel !== 'graph');
    unitsBtn.classList.toggle('active', activePanel === 'units');
    graphBtn.classList.toggle('active', activePanel === 'graph');
    historyBtn.classList.toggle('active', activePanel === 'history');

    if (activePanel === 'graph') {
      api.resizeSelf(820, 580);
      ensureGrapher();
      setTimeout(() => grapher.render(), 40);
    } else if (activePanel === 'units') {
      api.resizeSelf(540, 324);
    } else if (activePanel === 'history') {
      api.resizeSelf(540, 370);
      renderHistory();
    } else {
      api.resizeSelf(520, 224);
    }
  }

  function savePersist() {
    if (!api.calcSavePersist) return;
    api.calcSavePersist({
      graphCurves: grapher ? grapher.exportCurves() : [],
      vars,
      angleMode,
      numFmt,
      fracMode,
    });
  }

  function evaluateNow(pushHistory = false) {
    const raw = exprInput.value.trim();
    if (!raw) {
      resVal.textContent = 'Ready';
      resVal.classList.remove('err');
      resSub.textContent = 'Try: 1/x+x=5 => x^2+1/x^2 • factor(360) • 25 C to K';
      lastResultText = '';
      return;
    }
    const r = Calc.evaluate(raw, { angleMode, numFmt, fracMode, ans, vars });
    if (!r.ok) {
      resVal.textContent = r.error || 'Error';
      resVal.classList.add('err');
      resSub.textContent = 'Press F1 for complete syntax guide';
      lastResultText = '';
      return;
    }
    resVal.classList.remove('err');
    resVal.textContent = r.display;
    resSub.textContent = r.sub || '';
    lastResultText = r.display;

    if (typeof r.value === 'number' && Number.isFinite(r.value)) {
      ans = r.value;
      ansLabel.textContent = `Ans = ${Calc.formatNumber(ans, { numFmt, fracMode })}`;
    }
    if (r.assigned) savePersist();
    if (pushHistory && raw) {
      history.unshift({ expr: raw, res: r.display });
      if (history.length > 60) history.pop();
      if (activePanel === 'history') renderHistory();
    }
  }

  function renderHistory() {
    histList.innerHTML = '';
    if (!history.length) {
      const li = document.createElement('li');
      li.className = 'hist-item';
      li.textContent = 'No calculations yet.';
      histList.appendChild(li);
      return;
    }
    history.forEach((h) => {
      const li = document.createElement('li');
      li.className = 'hist-item';
      const e = document.createElement('span'); e.className = 'hist-expr'; e.textContent = h.expr;
      const r = document.createElement('span'); r.className = 'hist-res'; r.textContent = `= ${h.res}`;
      li.append(e, r);
      li.addEventListener('click', () => {
        exprInput.value = h.expr;
        evaluateNow(false);
        exprInput.focus();
      });
      histList.appendChild(li);
    });
  }

  // --- Units Converter Drawer ---
  const unitCatsEl = document.getElementById('unit-cats');
  const unitFromSel = document.getElementById('unit-from');
  const unitToSel = document.getElementById('unit-to');
  const unitValInp = document.getElementById('unit-val');
  const unitOutEl = document.getElementById('unit-out');

  function computeUnitDrawer() {
    try {
      const r = Units.convert(Number(unitValInp.value || 0), unitFromSel.value, unitToSel.value);
      unitOutEl.textContent = r.formatted;
    } catch (err) {
      unitOutEl.textContent = err.message;
    }
  }
  function renderUnitSelectors() {
    const cat = Units.UNIT_CATEGORIES.find((c) => c.id === activeUnitCat) || Units.UNIT_CATEGORIES[0];
    unitFromSel.innerHTML = '';
    unitToSel.innerHTML = '';
    cat.units.forEach((u, idx) => {
      const o1 = document.createElement('option'); o1.value = u; o1.textContent = u;
      const o2 = document.createElement('option'); o2.value = u; o2.textContent = u;
      if (idx === 1) o2.selected = true;
      unitFromSel.appendChild(o1); unitToSel.appendChild(o2);
    });
    if (window.StudyFlowGlassSelect) {
      window.StudyFlowGlassSelect.enhance(unitFromSel);
      window.StudyFlowGlassSelect.enhance(unitToSel);
    }
    computeUnitDrawer();
  }
  function renderUnitCats() {
    unitCatsEl.innerHTML = '';
    Units.UNIT_CATEGORIES.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pill${c.id === activeUnitCat ? ' active' : ''}`;
      btn.textContent = c.label;
      btn.addEventListener('click', () => { activeUnitCat = c.id; renderUnitCats(); renderUnitSelectors(); });
      unitCatsEl.appendChild(btn);
    });
  }
  unitValInp.addEventListener('input', computeUnitDrawer);
  unitFromSel.addEventListener('change', computeUnitDrawer);
  unitToSel.addEventListener('change', computeUnitDrawer);
  document.getElementById('units-copy-btn').addEventListener('click', () => api.copyText(unitOutEl.textContent));

  // --- Pro Grapher Integration ---
  const graphExprInp = document.getElementById('graph-expr');
  const curvePillsEl = document.getElementById('curve-pills');
  const coordsEl = document.getElementById('graph-coords');
  const snapEl = document.getElementById('graph-snap');

  function renderCurvePills() {
    if (!grapher) return;
    curvePillsEl.innerHTML = '';
    grapher.getCurves().forEach((c) => {
      const pill = document.createElement('span');
      pill.className = `curve-pill${c.visible ? '' : ' off'}`;
      const dot = document.createElement('span');
      dot.className = 'curve-dot';
      dot.style.background = c.color;
      dot.title = 'Toggle visibility';
      dot.addEventListener('click', () => { grapher.toggleCurve(c.id); renderCurvePills(); });
      const txt = document.createElement('span'); txt.textContent = c.expr;
      const x = document.createElement('span'); x.className = 'curve-x'; x.textContent = '✕';
      x.addEventListener('click', () => { grapher.removeCurve(c.id); renderCurvePills(); });
      pill.append(dot, txt, x);
      curvePillsEl.appendChild(pill);
    });
  }

  function ensureGrapher() {
    if (grapher) return grapher;
    grapher = GrapherMod.createGrapher(document.getElementById('graph-canvas'), {
      getAngleMode: () => angleMode,
      onHover: (x, y) => { coordsEl.textContent = `(${x.toFixed(2)}, ${y.toFixed(2)})`; },
      onSnapSelect: (sp) => { snapEl.textContent = `${sp.kind}: (${sp.x.toFixed(3)}, ${sp.y.toFixed(3)})`; },
      onCurvesChange: () => { savePersist(); },
    });
    return grapher;
  }

  function addGraphExpr(raw) {
    ensureGrapher();
    const res = grapher.addCurve(raw);
    if (!res.ok) {
      snapEl.textContent = `Graph error: ${res.error}`;
      return false;
    }
    renderCurvePills();
    return true;
  }

  document.getElementById('graph-add-btn').addEventListener('click', () => {
    if (addGraphExpr(graphExprInp.value.trim())) graphExprInp.value = '';
  });
  graphExprInp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && addGraphExpr(graphExprInp.value.trim())) graphExprInp.value = '';
  });
  document.getElementById('graph-clear-btn').addEventListener('click', () => {
    if (grapher) { grapher.clearCurves(); renderCurvePills(); }
  });

  let d1On = false, d2On = false, intOn = false, piOn = false;
  document.getElementById('g-d1').addEventListener('click', (e) => { d1On = !d1On; e.target.classList.toggle('active', d1On); ensureGrapher().setShowDeriv(d1On); });
  document.getElementById('g-d2').addEventListener('click', (e) => { d2On = !d2On; e.target.classList.toggle('active', d2On); ensureGrapher().setShowDeriv2(d2On); });
  document.getElementById('g-int').addEventListener('click', (e) => { intOn = !intOn; e.target.classList.toggle('active', intOn); ensureGrapher().setShowIntegral(intOn, -2, 2); });
  document.getElementById('g-pi').addEventListener('click', (e) => { piOn = !piOn; e.target.classList.toggle('active', piOn); ensureGrapher().setPiAxis(piOn); });
  document.getElementById('g-fit').addEventListener('click', () => ensureGrapher().autoFitY());
  document.getElementById('g-reset').addEventListener('click', () => ensureGrapher().resetView());
  document.getElementById('g-copy-png').addEventListener('click', async () => {
    ensureGrapher();
    const url = grapher.toPngDataUrl();
    const res = api.copyPngDataUrl ? await api.copyPngDataUrl(url) : { ok: false };
    snapEl.textContent = res?.ok ? 'Graph PNG copied to clipboard!' : 'Copy PNG failed';
  });
  document.getElementById('g-save-shelf').addEventListener('click', async () => {
    ensureGrapher();
    const res = await api.saveImageToShelf({ dataUrl: grapher.toPngDataUrl(), name: 'Graph' });
    snapEl.textContent = res?.ok ? `Saved to "${res.shelfName}"!` : 'Save failed';
  });

  // Toolbar Wires
  angleBtn.addEventListener('click', () => {
    angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
    angleBtn.textContent = angleMode;
    savePersist();
    evaluateNow(false);
    if (grapher) grapher.render();
  });
  fmtBtn.addEventListener('click', () => {
    numFmt = numFmt === 'STD' ? 'SCI' : numFmt === 'SCI' ? 'ENG' : 'STD';
    fmtBtn.textContent = numFmt;
    savePersist();
    evaluateNow(false);
  });
  fracBtn.addEventListener('click', () => {
    fracMode = fracMode === 'DEC' ? 'FRAC' : 'DEC';
    fracBtn.textContent = fracMode;
    savePersist();
    evaluateNow(false);
  });
  unitsBtn.addEventListener('click', () => setPanel('units'));
  graphBtn.addEventListener('click', () => setPanel('graph'));
  historyBtn.addEventListener('click', () => setPanel('history'));
  document.getElementById('guide-btn').addEventListener('click', () => api.openCalcGuide());
  document.getElementById('close-btn').addEventListener('click', () => api.closeSelf());
  document.getElementById('clear-hist-btn').addEventListener('click', () => { history = []; renderHistory(); });
  document.getElementById('solve-btn').addEventListener('click', () => evaluateNow(true));
  document.getElementById('copy-btn').addEventListener('click', async () => {
    if (lastResultText) { await api.copyText(lastResultText); resSub.textContent = 'Copied to clipboard!'; }
  });
  document.getElementById('plot-current-btn').addEventListener('click', () => {
    const raw = exprInput.value.trim();
    if (!raw) return;
    if (activePanel !== 'graph') setPanel('graph');
    if (addGraphExpr(raw)) graphExprInp.value = '';
  });

  exprInput.addEventListener('input', () => evaluateNow(false));
  exprInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      evaluateNow(true);
      if (e.shiftKey && lastResultText) api.copyText(lastResultText);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'F1') { e.preventDefault(); api.openCalcGuide(); }
    else if (e.key === 'Escape') {
      if (activePanel !== 'none') setPanel('none');
      else api.closeSelf();
    }
  });

  // External Bridges (from Guide Try-> or Spotlight)
  api.onCalcTryExample((payload) => {
    const expr = typeof payload === 'string' ? payload : String(payload?.expr || '');
    const mode = typeof payload === 'object' ? payload?.mode : '';
    if (mode === 'graph') {
      if (activePanel !== 'graph') setPanel('graph');
      addGraphExpr(expr);
    } else {
      exprInput.value = expr;
      evaluateNow(true);
      exprInput.focus();
    }
  });
  api.onThemeSync((theme) => {
    document.documentElement.setAttribute('data-theme', theme || 'obsidian');
    if (grapher) grapher.render();
  });
  api.onPrefsSync((prefs) => {
    applyPrefs(prefs);
    if (grapher) grapher.render();
  });
  api.focusInput(() => setTimeout(() => exprInput.focus(), 40));

  async function init() {
    renderUnitCats();
    renderUnitSelectors();
    if (api.getPopoutState) applyPrefs(await api.getPopoutState());
    if (api.calcLoadPersist) {
      const p = await api.calcLoadPersist();
      if (p) {
        angleMode = p.angleMode || 'DEG'; angleBtn.textContent = angleMode;
        numFmt = p.numFmt || 'STD'; fmtBtn.textContent = numFmt;
        fracMode = p.fracMode || 'DEC'; fracBtn.textContent = fracMode;
        if (p.vars) vars = p.vars;
        if (Array.isArray(p.graphCurves) && p.graphCurves.length > 0) {
          ensureGrapher().loadCurves(p.graphCurves);
          renderCurvePills();
        }
      }
    }
    exprInput.focus();
  }
  init();
})();
