const grid = document.getElementById('pt-grid');
const search = document.getElementById('pt-search');
const copyBtn = document.getElementById('d-copy');
const legendRow = document.getElementById('legend-row');
const tempUnitBtn = document.getElementById('temp-unit-btn');
const modeBtns = document.querySelectorAll('.mode-btn');
const heroEl = document.getElementById('el-hero');
const pinTag = document.getElementById('d-pin');

const FAMILY_LEGEND = [
  ['am', 'Alkali', 'cat-am'],
  ['ae', 'Alk. Earth', 'cat-ae'],
  ['tm', 'Transition', 'cat-tm'],
  ['pm', 'Post-Tr.', 'cat-pm'],
  ['mt', 'Metalloid', 'cat-mt'],
  ['nm', 'Nonmetal', 'cat-nm'],
  ['hl', 'Halogen', 'cat-hl'],
  ['ng', 'Noble', 'cat-ng'],
  ['ln', 'Lanthan.', 'cat-ln'],
  ['ac', 'Actinide', 'cat-ac'],
];
const PHASE_LEGEND = [
  ['Solid', 'Solid (STP)', 'phase-Solid'],
  ['Liquid', 'Liquid (STP)', 'phase-Liquid'],
  ['Gas', 'Gas (STP)', 'phase-Gas'],
];
const BLOCK_LEGEND = [
  ['s', 's-block', 'blk-s'],
  ['p', 'p-block', 'blk-p'],
  ['d', 'd-block', 'blk-d'],
  ['f', 'f-block', 'blk-f'],
];

let selected = null;
let pinnedZ = null;
let colorMode = 'family'; // 'family' | 'phase' | 'block'
let activeLegendKey = null;
let useKelvin = false;

function formatTemp(valC) {
  if (valC === null || valC === undefined) return '—';
  if (useKelvin) {
    const k = valC + 273.15;
    return `${Number.isInteger(k) ? k : k.toFixed(1)} K`;
  }
  return `${valC} °C`;
}

function getCellClass(el) {
  if (colorMode === 'phase') return `phase-${el.phase}`;
  if (colorMode === 'block') return `blk-${el.block}`;
  return `cat-${el.cat}`;
}

function showElement(el) {
  if (!el) return;
  selected = el;
  heroEl.className = `el-hero ${getCellClass(el)}`;
  document.getElementById('d-z').textContent = String(el.z);
  document.getElementById('d-blk').textContent = el.block;
  document.getElementById('d-sym').textContent = el.sym;
  document.getElementById('d-mass-mini').textContent = el.mass;
  document.getElementById('d-name').textContent = el.name;
  document.getElementById('d-cat').textContent = el.catName;

  const phaseEl = document.getElementById('d-phase');
  phaseEl.textContent = el.phase;
  phaseEl.className = `mini-chip ${el.phase.toLowerCase()}`;

  document.getElementById('d-loc').textContent = `P${el.period} • G${el.group} • ${el.year}`;
  document.getElementById('d-val').textContent = el.valence;
  document.getElementById('d-en').textContent = el.en;
  document.getElementById('d-ie').textContent = el.ie1 ? `${el.ie1} kJ/mol` : '—';
  document.getElementById('d-rad').textContent = el.radius ? `${el.radius} pm` : '—';
  document.getElementById('d-mp').textContent = formatTemp(el.mpC);
  document.getElementById('d-bp').textContent = formatTemp(el.bpC);
  document.getElementById('d-den').textContent = el.density || '—';
  document.getElementById('d-sh').textContent = el.shellsStr || '—';
  const cfgEl = document.getElementById('d-cfg');
  cfgEl.innerHTML = '';
  const parts = String(el.config || '').split(/([1-7][spdf]\d+)/g);
  parts.forEach((part) => {
    const m = part.match(/^([1-7][spdf])(\d+)$/);
    if (m) {
      cfgEl.appendChild(document.createTextNode(m[1]));
      const sup = document.createElement('sup');
      sup.textContent = m[2];
      sup.style.fontSize = '8px';
      cfgEl.appendChild(sup);
    } else if (part) {
      cfgEl.appendChild(document.createTextNode(part));
    }
  });
  document.getElementById('d-uses').textContent = el.uses || '—';

  pinTag.classList.toggle('show', pinnedZ === el.z);
  grid.querySelectorAll('.pt-cell').forEach((c) => c.classList.toggle('active', Number(c.dataset.z) === el.z));
}

function applyFilters() {
  const q = search.value.trim().toLowerCase();
  let first = null;
  window.StudyFlowSTEM.ELEMENTS.forEach((el) => {
    const textOk = !q
      || el.sym.toLowerCase() === q
      || el.name.toLowerCase().includes(q)
      || String(el.z) === q
      || el.catName.toLowerCase().includes(q)
      || el.phase.toLowerCase() === q
      || `${el.block}-block` === q
      || (el.uses || '').toLowerCase().includes(q);

    let legOk = true;
    if (activeLegendKey) {
      if (colorMode === 'phase') legOk = el.phase === activeLegendKey;
      else if (colorMode === 'block') legOk = el.block === activeLegendKey;
      else legOk = el.cat === activeLegendKey;
    }

    const ok = textOk && legOk;
    const c = grid.querySelector(`.pt-cell[data-z="${el.z}"]`);
    if (c) c.classList.toggle('dim', !ok);
    if (ok && !first) first = el;
  });
  if ((q || activeLegendKey) && first) {
    pinnedZ = null;
    showElement(first);
  }
}

function renderLegend() {
  const items = colorMode === 'phase' ? PHASE_LEGEND : colorMode === 'block' ? BLOCK_LEGEND : FAMILY_LEGEND;
  legendRow.innerHTML = '';
  items.forEach(([key, label, cls]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `leg-btn${activeLegendKey === key ? ' active' : ''}`;
    btn.innerHTML = `<span class="leg-dot ${cls}"></span><span>${label}</span>`;
    btn.addEventListener('click', () => {
      activeLegendKey = activeLegendKey === key ? null : key;
      renderLegend();
      applyFilters();
    });
    legendRow.appendChild(btn);
  });
}

function updateCellColors() {
  window.StudyFlowSTEM.ELEMENTS.forEach((el) => {
    const c = grid.querySelector(`.pt-cell[data-z="${el.z}"]`);
    if (c) {
      const active = c.classList.contains('active');
      const dim = c.classList.contains('dim');
      c.className = `pt-cell ${getCellClass(el)}${active ? ' active' : ''}${dim ? ' dim' : ''}`;
    }
  });
  if (selected) heroEl.className = `el-hero ${getCellClass(selected)}`;
}

function buildGrid() {
  grid.innerHTML = '';
  const m1 = document.createElement('div');
  m1.className = 'lan-marker';
  m1.style.gridColumn = '3'; m1.style.gridRow = '6';
  m1.textContent = '57–71';
  const m2 = document.createElement('div');
  m2.className = 'lan-marker';
  m2.style.gridColumn = '3'; m2.style.gridRow = '7';
  m2.textContent = '89–103';
  grid.append(m1, m2);

  window.StudyFlowSTEM.ELEMENTS.forEach((el) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pt-cell ${getCellClass(el)}`;
    btn.dataset.z = String(el.z);
    btn.style.gridColumn = String(el.col);
    btn.style.gridRow = String(el.row);
    btn.title = `${el.z} ${el.name} (${el.mass} u) — Click to pin`;
    btn.innerHTML = `<span class="z">${el.z}</span><span class="sym">${el.sym}</span>`;
    btn.addEventListener('mouseenter', () => {
      if (pinnedZ === null) showElement(el);
    });
    btn.addEventListener('click', () => {
      pinnedZ = pinnedZ === el.z ? null : el.z;
      showElement(el);
    });
    grid.appendChild(btn);
  });

  renderLegend();
  const cu = window.StudyFlowSTEM.ELEMENTS.find((e) => e.z === 29) || window.StudyFlowSTEM.ELEMENTS[0];
  showElement(cu);
}

modeBtns.forEach((b) => {
  b.addEventListener('click', () => {
    colorMode = b.dataset.mode;
    activeLegendKey = null;
    modeBtns.forEach((x) => x.classList.toggle('active', x === b));
    updateCellColors();
    renderLegend();
    applyFilters();
  });
});

tempUnitBtn.addEventListener('click', () => {
  useKelvin = !useKelvin;
  tempUnitBtn.textContent = useKelvin ? 'K' : '°C';
  if (selected) showElement(selected);
});

search.addEventListener('input', applyFilters);

copyBtn.addEventListener('click', async () => {
  if (!selected) return;
  const e = selected;
  const text = `${e.name} (${e.sym}) | Z=${e.z} | Mass=${e.mass} u | ${e.catName} (${e.phase}, ${e.block}-block, P${e.period}/G${e.group}) | Ox=${e.valence} | EN=${e.en} | IE1=${e.ie1 || '—'} kJ/mol | r=${e.radius || '—'} pm | MP=${formatTemp(e.mpC)} | BP=${formatTemp(e.bpC)} | ρ=${e.density} | Shells=${e.shellsStr} | ${e.configPretty} | Uses: ${e.uses}`;
  await window.popoutAPI.copyText(text);
  copyBtn.textContent = 'Copied ✓';
  setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1100);
});

document.getElementById('pt-close').addEventListener('click', () => window.popoutAPI.closeSelf());
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (pinnedZ !== null) {
      pinnedZ = null;
      if (selected) showElement(selected);
      return;
    }
    window.popoutAPI.closeSelf();
  }
});

window.popoutAPI.focusInput(() => {
  search.focus();
  search.select();
});

if (window.popoutAPI.onThemeSync) {
  window.popoutAPI.onThemeSync((th) => document.documentElement.setAttribute('data-theme', th || 'obsidian'));
}
if (window.popoutAPI.onPrefsSync) {
  window.popoutAPI.onPrefsSync((p) => {
    if (p?.theme) document.documentElement.setAttribute('data-theme', p.theme);
    if (typeof p?.perfMode === 'boolean') document.body.classList.toggle('perf-mode', p.perfMode);
  });
}
if (window.popoutAPI.onPeriodicSelectElement) {
  window.popoutAPI.onPeriodicSelectElement((symOrZ) => {
    const q = String(symOrZ || '').trim().toLowerCase();
    const el = window.StudyFlowSTEM.ELEMENTS.find(
      (e) => e.sym.toLowerCase() === q || String(e.z) === q || e.name.toLowerCase() === q
    );
    if (el) {
      pinnedZ = el.z;
      showElement(el);
    }
  });
}
if (window.popoutAPI.getPopoutState) {
  window.popoutAPI.getPopoutState().then((p) => {
    if (p?.theme) document.documentElement.setAttribute('data-theme', p.theme);
    if (typeof p?.perfMode === 'boolean') document.body.classList.toggle('perf-mode', p.perfMode);
  }).catch(() => {});
}

buildGrid();
