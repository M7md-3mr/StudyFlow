const search = document.getElementById('guide-search');
const pills = document.querySelectorAll('.nav-pill');
const sections = document.querySelectorAll('.section');

let activeCat = 'all';

function applyFilter() {
  const q = search.value.trim().toLowerCase();
  sections.forEach((sec) => {
    const catOk = activeCat === 'all' || sec.dataset.cat === activeCat;
    const rows = sec.querySelectorAll('.ex-row');
    const consts = sec.querySelectorAll('.const-item');
    const cards = sec.querySelectorAll('.ref-card');

    if (!q) {
      rows.forEach((r) => { r.style.display = ''; });
      consts.forEach((c) => { c.style.display = ''; });
      cards.forEach((c) => { c.style.display = ''; });
      sec.classList.toggle('hidden', !catOk);
      return;
    }

    const headMatches = (sec.querySelector('.sec-title')?.textContent || '').toLowerCase().includes(q)
      || (sec.querySelector('.sec-desc')?.textContent || '').toLowerCase().includes(q);
    let anyChild = false;
    rows.forEach((r) => {
      const m = headMatches || r.textContent.toLowerCase().includes(q);
      r.style.display = m ? '' : 'none';
      if (m) anyChild = true;
    });
    consts.forEach((c) => {
      const m = headMatches || c.textContent.toLowerCase().includes(q);
      c.style.display = m ? '' : 'none';
      if (m) anyChild = true;
    });
    cards.forEach((c) => {
      const m = headMatches || c.textContent.toLowerCase().includes(q);
      c.style.display = m ? '' : 'none';
      if (m) anyChild = true;
    });

    sec.classList.toggle('hidden', !(catOk && (headMatches || anyChild)));
  });
}

pills.forEach((p) => {
  p.addEventListener('click', () => {
    activeCat = p.dataset.cat;
    pills.forEach((b) => b.classList.toggle('active', b === p));
    applyFilter();
  });
});

search.addEventListener('input', applyFilter);

document.querySelectorAll('.try-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const expr = btn.dataset.try;
    if (!expr) return;
    window.popoutAPI.sendCalcExample(expr);
    const prev = btn.textContent;
    btn.textContent = 'Sent ✓';
    setTimeout(() => { btn.textContent = prev; }, 900);
  });
});

document.querySelectorAll('[data-copy]').forEach((el) => {
  el.addEventListener('click', async () => {
    const txt = el.dataset.copy;
    if (!txt) return;
    await window.popoutAPI.copyText(txt);
    if (el.classList.contains('cpy-btn')) {
      const prev = el.textContent;
      el.textContent = '✓';
      setTimeout(() => { el.textContent = prev; }, 850);
    } else {
      const valEl = el.querySelector('.const-val');
      if (valEl) {
        const prev = valEl.textContent;
        valEl.textContent = 'Copied ✓';
        setTimeout(() => { valEl.textContent = prev; }, 850);
      }
    }
  });
});

document.getElementById('guide-close').addEventListener('click', () => window.popoutAPI.closeSelf());
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.popoutAPI.closeSelf();
});

window.popoutAPI.focusInput(() => {
  search.focus();
  search.select();
});
