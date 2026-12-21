(() => {
  'use strict';

  const api = window.popoutAPI;
  const Calc = window.StudyFlowCalc;
  const ELEMENTS = Array.isArray(window.StudyFlowSTEM?.ELEMENTS)
    ? window.StudyFlowSTEM.ELEMENTS
    : (Array.isArray(window.ELEMENTS_DATA) ? window.ELEMENTS_DATA : []);

  const inputEl = document.getElementById('sp-input');
  const resultsEl = document.getElementById('sp-results');

  let index = { shelves: [], tasks: [], scratchpad: '' };
  let items = [];
  let selectedIdx = 0;

  function applyPrefs(prefs) {
    if (!prefs) return;
    if (prefs.theme) document.documentElement.setAttribute('data-theme', prefs.theme);
    if (typeof prefs.perfMode === 'boolean') document.body.classList.toggle('perf-mode', prefs.perfMode);
  }

  function buildResults(rawQuery) {
    const q = String(rawQuery || '').trim();
    const ql = q.toLowerCase();
    const out = [];

    if (!q) {
      out.push({
        type: 'hint', badge: 'Math', badgeCls: 'math',
        title: 'Type any math, equation, chemistry, E&M, or unit conversion',
        sub: 'Examples: molar(H2SO4)  •  rpar(10, 20)  •  xCy=10; xPy=60 => x+y  •  25 C to K',
        hint: 'LIVE', run: () => inputEl.focus(),
      });
      return out;
    }

    // 1. Live Math, Equations, Combinatorics, Number Theory & Unit Conversions
    const mathRes = Calc.evaluate(q, { angleMode: 'DEG', numFmt: 'STD' });
    if (mathRes && mathRes.ok && !mathRes.empty && mathRes.display) {
      const badgeLabel = mathRes.kind === 'unit'
        ? 'Unit'
        : (mathRes.kind === 'chem' ? 'Chem' : (mathRes.kind === 'em' ? 'E&M' : 'Math'));
      out.push({
        type: 'math', badge: badgeLabel, badgeCls: 'math',
        title: mathRes.display,
        sub: mathRes.sub || `${q}`,
        hint: 'Enter: Copy • Shift: Calc',
        expr: q,
        copyVal: mathRes.display,
        run: async (shift) => {
          if (shift) api.openCalcWithExpr(q);
          else { await api.copyText(mathRes.display); api.closeSelf(); }
        },
      });
    }

    // 2. 118 Elements (data/stem-data.js)
    const elemMatches = ELEMENTS.filter((el) => {
      const z = String(el.z ?? el.number ?? '');
      const sym = String(el.sym ?? el.symbol ?? '').toLowerCase();
      const name = String(el.name || '').toLowerCase();
      return z === ql || sym === ql || sym.startsWith(ql) || name.includes(ql);
    }).slice(0, 5);
    elemMatches.forEach((el) => {
      const z = el.z ?? el.number;
      const sym = el.sym ?? el.symbol;
      const mass = el.mass ?? el.atomicMass ?? '';
      const ox = el.ox ?? el.oxidation ?? el.valence ?? '';
      const en = el.en ?? el.electronegativity ?? '—';
      out.push({
        type: 'elem', badge: `El #${z}`, badgeCls: 'elem',
        title: `${el.name} (${sym})`,
        sub: `Mass ${mass} • Ox: ${ox} • EN: ${en}`,
        hint: 'Open Table',
        run: async () => { await api.openPeriodicElement(sym); api.closeSelf(); },
      });
    });

    // 3. Personal Study Workspace: Shelves, Tasks, Quick Notes
    for (const sh of index.shelves || []) {
      for (const it of sh.items || []) {
        if (`${it.name || ''} ${sh.name || ''} ${it.ext || ''}`.toLowerCase().includes(ql)) {
          out.push({
            type: 'shelf', badge: 'Shelf', badgeCls: 'shelf',
            title: it.name || 'Untitled',
            sub: `${sh.name} • ${it.kind === 'url' ? it.url : (it.filePath || it.content || '').slice(0, 70)}`,
            hint: it.kind === 'snippet' ? 'Copy' : 'Open',
            run: async () => {
              if (it.kind === 'url' && it.url) await api.openExternalUrl(it.url);
              else if (it.kind === 'snippet') await api.copyText(it.content || '');
              else if (it.filePath) await api.openPath(it.filePath);
              api.closeSelf();
            },
          });
          if (out.length >= 14) break;
        }
      }
    }

    for (const t of index.tasks || []) {
      if (String(t.text || t.title || '').toLowerCase().includes(ql)) {
        out.push({
          type: 'task', badge: 'Task', badgeCls: 'shelf',
          title: t.text || t.title,
          sub: `${t.category || 'Study'} • ${t.done ? 'Completed' : 'Active'}`,
          hint: 'Open Tasks',
          run: () => {
            if (api.openNotesWindow) api.openNotesWindow('tasks');
            else api.openHubTab('tasks');
            api.closeSelf();
          },
        });
      }
    }

    if (index.scratchpad && index.scratchpad.toLowerCase().includes(ql)) {
      const lines = index.scratchpad.split(/\r?\n/);
      const matchLine = lines.find((l) => l.toLowerCase().includes(ql)) || '';
      if (matchLine) {
        out.push({
          type: 'note', badge: 'Note', badgeCls: 'shelf',
          title: matchLine.trim().slice(0, 70),
          sub: 'Quick Notes match',
          hint: 'Copy • Shift: Open',
          run: async (shift) => {
            if (shift && api.openNotesWindow) api.openNotesWindow('notes');
            else await api.copyText(matchLine.trim());
            api.closeSelf();
          },
        });
      }
    }

    return out.slice(0, 12);
  }

  function render() {
    items = buildResults(inputEl.value);
    if (selectedIdx >= items.length) selectedIdx = 0;
    resultsEl.innerHTML = '';
    if (items.length === 0) {
      const li = document.createElement('li');
      li.className = 'res-row';
      li.textContent = 'No matches across Math, Elements, or Workspace.';
      resultsEl.appendChild(li);
      return;
    }
    items.forEach((it, idx) => {
      const li = document.createElement('li');
      li.className = `res-row${idx === selectedIdx ? ' selected' : ''}`;
      const badge = document.createElement('span');
      badge.className = `res-badge ${it.badgeCls || ''}`;
      badge.textContent = it.badge;
      const meta = document.createElement('div'); meta.className = 'res-meta';
      const title = document.createElement('div'); title.className = 'res-title'; title.textContent = it.title;
      const sub = document.createElement('div'); sub.className = 'res-sub'; sub.textContent = it.sub || '';
      meta.append(title, sub);
      const hint = document.createElement('span'); hint.className = 'res-hint'; hint.textContent = it.hint || '';
      li.append(badge, meta, hint);
      li.addEventListener('click', (e) => it.run && it.run(e.shiftKey));
      resultsEl.appendChild(li);
    });
  }

  inputEl.addEventListener('input', () => { selectedIdx = 0; render(); });
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length) { selectedIdx = (selectedIdx + 1) % items.length; render(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) { selectedIdx = (selectedIdx - 1 + items.length) % items.length; render(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const it = items[selectedIdx];
      if (it && it.run) it.run(e.shiftKey);
    } else if (e.key === 'Escape') {
      api.closeSelf();
    }
  });

  api.onThemeSync((th) => document.documentElement.setAttribute('data-theme', th || 'obsidian'));
  api.onPrefsSync((p) => applyPrefs(p));
  api.focusInput(async () => {
    inputEl.value = '';
    selectedIdx = 0;
    if (api.spotlightGetIndex) {
      const idx = await api.spotlightGetIndex();
      if (idx) index = idx;
    }
    render();
    setTimeout(() => inputEl.focus(), 20);
  });

  (async () => {
    if (api.getPopoutState) applyPrefs(await api.getPopoutState());
    if (api.spotlightGetIndex) index = (await api.spotlightGetIndex()) || index;
    render();
    inputEl.focus();
  })();
})();
