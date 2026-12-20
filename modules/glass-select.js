(function (root) {
  'use strict';

  let injected = false;
  function injectStyles() {
    if (injected || typeof document === 'undefined') return;
    injected = true;
    const style = document.createElement('style');
    style.id = 'sf-glass-select-styles';
    style.textContent = `
      .sf-gs-wrap { position: relative; display: inline-flex; width: 100%; min-width: 0; }
      .sf-gs-trigger {
        width: 100%; min-width: 0; height: 28px; padding: 0 24px 0 9px;
        border-radius: 8px; border: 1px solid var(--border, var(--border-shell, rgba(255,255,255,0.16)));
        background: var(--input-bg, rgba(5, 9, 20, 0.78));
        color: var(--text, var(--text-main, #f8fafc));
        font-size: 11px; font-weight: 600; font-family: inherit;
        text-align: left; cursor: pointer; display: flex; align-items: center;
        overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
        transition: border-color 0.14s ease, background 0.14s ease;
      }
      .sf-gs-trigger:hover { border-color: var(--accent, #38bdf8); }
      .sf-gs-trigger.open { border-color: var(--accent, #38bdf8); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent, #38bdf8) 28%, transparent); }
      .sf-gs-caret {
        position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
        pointer-events: none; font-size: 9px; color: var(--muted, var(--text-muted, #94a3b8));
        transition: transform 0.15s ease;
      }
      .sf-gs-trigger.open + .sf-gs-caret { transform: translateY(-50%) rotate(180deg); color: var(--accent, #38bdf8); }
      .sf-gs-menu {
        position: fixed; z-index: 99999; min-width: 130px; max-height: 230px; overflow-y: auto;
        padding: 4px; border-radius: 11px;
        background: rgba(12, 18, 36, 0.97);
        border: 1px solid rgba(255, 255, 255, 0.18);
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
        display: none; flex-direction: column; gap: 2px;
      }
      html[data-theme="prism"] .sf-gs-menu {
        background: rgba(24, 16, 46, 0.97); border-color: rgba(196, 181, 253, 0.25);
      }
      html[data-theme="emerald"] .sf-gs-menu {
        background: rgba(8, 28, 25, 0.97); border-color: rgba(110, 231, 183, 0.25);
      }
      html[data-theme="mist"] .sf-gs-menu {
        background: rgba(248, 250, 252, 0.98); border-color: rgba(15, 23, 42, 0.16);
        box-shadow: 0 12px 28px rgba(15, 23, 42, 0.18);
      }
      body.perf-mode .sf-gs-menu { backdrop-filter: none; -webkit-backdrop-filter: none; }
      .sf-gs-menu.open { display: flex; }
      .sf-gs-opt {
        padding: 6px 9px; border-radius: 7px; border: none; background: transparent;
        color: var(--text, var(--text-main, #f8fafc));
        font-size: 11px; font-weight: 600; font-family: inherit;
        text-align: left; cursor: pointer; white-space: nowrap;
        overflow: hidden; text-overflow: ellipsis;
        transition: background 0.1s ease, color 0.1s ease;
      }
      .sf-gs-opt:hover, .sf-gs-opt.focused {
        background: color-mix(in srgb, var(--accent, #38bdf8) 22%, transparent);
      }
      .sf-gs-opt.selected {
        background: color-mix(in srgb, var(--accent, #38bdf8) 28%, transparent);
        color: var(--accent, #38bdf8); font-weight: 800;
      }
      html[data-theme="mist"] .sf-gs-opt { color: #0f172a; }
      .sf-gs-menu::-webkit-scrollbar { width: 4px; }
      .sf-gs-menu::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.35); border-radius: 999px; }
    `;
    document.head.appendChild(style);
  }

  let activeMenu = null;
  let activeClose = null;

  function closeActive() {
    if (activeClose) {
      const fn = activeClose;
      activeClose = null;
      activeMenu = null;
      fn();
    }
  }

  function enhance(selectEl, opts = {}) {
    if (!selectEl) return null;
    injectStyles();
    if (selectEl.__sfGlass) {
      selectEl.__sfGlass.sync();
      return selectEl.__sfGlass;
    }

    selectEl.style.display = 'none';
    const wrap = document.createElement('div');
    wrap.className = 'sf-gs-wrap';
    if (opts.width) wrap.style.width = opts.width;
    if (opts.className) wrap.classList.add(opts.className);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'sf-gs-trigger';
    if (opts.height) trigger.style.height = opts.height;
    if (selectEl.title) trigger.title = selectEl.title;

    const caret = document.createElement('span');
    caret.className = 'sf-gs-caret';
    caret.textContent = '▾';

    const menu = document.createElement('div');
    menu.className = 'sf-gs-menu';
    menu.setAttribute('role', 'listbox');

    wrap.append(trigger, caret);
    selectEl.parentNode.insertBefore(wrap, selectEl.nextSibling);
    document.body.appendChild(menu);

    let isOpen = false;
    let focusIdx = -1;

    function syncLabel() {
      const opt = selectEl.options[selectEl.selectedIndex] || selectEl.options[0];
      trigger.textContent = opt ? opt.textContent : '';
    }

    function buildMenu() {
      menu.innerHTML = '';
      focusIdx = selectEl.selectedIndex;
      Array.from(selectEl.options).forEach((opt, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `sf-gs-opt${idx === selectEl.selectedIndex ? ' selected' : ''}`;
        b.textContent = opt.textContent;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          selectEl.selectedIndex = idx;
          syncLabel();
          close();
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        });
        menu.appendChild(b);
      });
    }

    function positionMenu() {
      const r = trigger.getBoundingClientRect();
      menu.style.minWidth = `${Math.max(110, r.width)}px`;
      menu.style.left = `${Math.max(6, Math.min(window.innerWidth - Math.max(130, r.width) - 6, r.left))}px`;
      const estH = Math.min(230, selectEl.options.length * 30 + 10);
      const flipUp = r.bottom + 4 + estH > window.innerHeight - 8 && r.top - 4 - estH > 8;
      if (flipUp) {
        menu.style.top = 'auto';
        menu.style.bottom = `${window.innerHeight - r.top + 4}px`;
      } else {
        menu.style.bottom = 'auto';
        menu.style.top = `${r.bottom + 4}px`;
      }
    }

    function close() {
      if (!isOpen) return;
      isOpen = false;
      trigger.classList.remove('open');
      menu.classList.remove('open');
      if (activeMenu === menu) { activeMenu = null; activeClose = null; }
    }

    function open() {
      closeActive();
      buildMenu();
      positionMenu();
      isOpen = true;
      trigger.classList.add('open');
      menu.classList.add('open');
      activeMenu = menu;
      activeClose = close;
    }

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isOpen) close();
      else open();
    });

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!isOpen) { open(); return; }
        const optsEls = menu.querySelectorAll('.sf-gs-opt');
        if (!optsEls.length) return;
        focusIdx = (focusIdx + (e.key === 'ArrowDown' ? 1 : -1) + optsEls.length) % optsEls.length;
        optsEls.forEach((el, i) => el.classList.toggle('focused', i === focusIdx));
        optsEls[focusIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && isOpen && focusIdx >= 0) {
        e.preventDefault();
        selectEl.selectedIndex = focusIdx;
        syncLabel();
        close();
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    const destroy = () => {
      close();
      wrap.remove();
      menu.remove();
      selectEl.style.display = '';
      delete selectEl.__sfGlass;
    };

    const api = { sync: syncLabel, destroy, close, wrap, trigger };
    selectEl.__sfGlass = api;
    syncLabel();
    return api;
  }

  document.addEventListener('click', () => closeActive());
  window.addEventListener('resize', () => closeActive());

  root.StudyFlowGlassSelect = { enhance, closeAll: closeActive };
})(typeof globalThis !== 'undefined' ? globalThis : this);
