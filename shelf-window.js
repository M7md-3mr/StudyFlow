(() => {
  'use strict';

  const api = window.popoutAPI;
  const SHELF_COLORS = ['#38bdf8', '#34d399', '#c084fc', '#fbbf24', '#f472b6', '#fb7185'];

  const shellEl = document.getElementById('shell');
  const shelfTabsEl = document.getElementById('shelf-tabs');
  const toggleNewShelfBtn = document.getElementById('toggle-new-shelf-btn');
  const newShelfForm = document.getElementById('new-shelf-form');
  const newShelfInput = document.getElementById('new-shelf-input');
  const cancelNewShelfBtn = document.getElementById('cancel-new-shelf-btn');
  const searchInput = document.getElementById('search-input');
  const itemsListEl = document.getElementById('items-list');
  const selectionBar = document.getElementById('selection-bar');
  const selCountEl = document.getElementById('sel-count');
  const removeSelectedBtn = document.getElementById('remove-selected-btn');
  const clearSelectionBtn = document.getElementById('clear-selection-btn');
  const itemCountEl = document.getElementById('item-count');
  const statusMsgEl = document.getElementById('status-msg');
  const dropOverlayTitle = document.getElementById('drop-overlay-title');

  let shelves = [];
  let activeShelfId = '';
  let selectedIds = new Set();
  let anchorItemId = null;
  let missingMap = {};
  let dragCounter = 0;
  let statusTimer = null;

  function applyPrefs(prefs) {
    if (!prefs) return;
    if (prefs.theme) document.documentElement.setAttribute('data-theme', prefs.theme);
    if (typeof prefs.perfMode === 'boolean') document.body.classList.toggle('perf-mode', prefs.perfMode);
  }

  function showStatus(msg, tone = '', duration = 2400) {
    statusMsgEl.textContent = msg;
    statusMsgEl.className = tone;
    if (statusTimer) clearTimeout(statusTimer);
    if (duration > 0) {
      statusTimer = setTimeout(() => {
        statusMsgEl.textContent = 'Ctrl/Shift Select • Drag IN/OUT';
        statusMsgEl.className = '';
      }, duration);
    }
  }

  function getActiveShelf() {
    let sh = shelves.find((s) => s.id === activeShelfId);
    if (!sh && shelves.length > 0) {
      sh = shelves[0];
      activeShelfId = sh.id;
    }
    if (sh && !Array.isArray(sh.items)) sh.items = [];
    return sh || null;
  }

  function getFilteredItems(shelf) {
    if (!shelf) return [];
    const q = (searchInput.value || '').trim().toLowerCase();
    return shelf.items.filter((it) => {
      if (!q) return true;
      return `${it.name || ''} ${it.ext || ''} ${it.filePath || ''} ${it.url || ''} ${it.content || ''}`.toLowerCase().includes(q);
    });
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function pruneSelectionToActiveShelf() {
    const sh = getActiveShelf();
    const validIds = new Set((sh?.items || []).map((it) => it.id));
    selectedIds = new Set([...selectedIds].filter((id) => validIds.has(id)));
    if (anchorItemId && !validIds.has(anchorItemId)) anchorItemId = null;
  }

  function updateSelectionBar() {
    const count = selectedIds.size;
    selectionBar.classList.toggle('hidden', count === 0);
    selCountEl.textContent = `${count} selected`;
  }

  async function refreshMissingStatus() {
    const sh = getActiveShelf();
    const paths = (sh?.items || [])
      .filter((it) => (it.kind === 'file' || it.kind === 'folder') && it.filePath)
      .map((it) => it.filePath);
    if (paths.length === 0 || !api.checkShelfPaths) {
      missingMap = {};
      return;
    }
    try {
      const res = await api.checkShelfPaths(paths);
      missingMap = res && typeof res === 'object' ? res : {};
      renderItemsOnly();
    } catch {}
  }

  async function persistShelves() {
    await api.saveShelves({ shelves, activeShelfId });
  }

  function badgeMeta(it, isMissing) {
    if (isMissing) return { cls: 'miss', txt: 'MISS' };
    if (it.kind === 'folder') return { cls: 'folder', txt: 'DIR' };
    if (it.kind === 'url') return { cls: 'url', txt: 'URL' };
    if (it.kind === 'snippet') return { cls: 'note', txt: 'TXT' };
    const ext = (it.ext || 'FILE').toUpperCase().slice(0, 4);
    return { cls: ext === 'PDF' ? 'pdf' : '', txt: ext };
  }

  function renderTabs() {
    shelfTabsEl.innerHTML = '';
    const active = getActiveShelf();
    if (active) {
      shellEl.style.setProperty('--shelf-accent', active.color || '#38bdf8');
      dropOverlayTitle.textContent = `Drop to pin to "${active.name}"`;
    }
    shelves.forEach((sh) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `shelf-tab${sh.id === activeShelfId ? ' active' : ''}`;
      btn.style.setProperty('--c', sh.color || '#38bdf8');
      const dot = document.createElement('span');
      dot.className = 'dot';
      const label = document.createElement('span');
      label.textContent = sh.name;
      const cnt = document.createElement('span');
      cnt.className = 'cnt';
      cnt.textContent = `${(sh.items || []).length}`;
      btn.append(dot, label, cnt);
      btn.addEventListener('click', () => {
        activeShelfId = sh.id;
        selectedIds.clear();
        anchorItemId = null;
        persistShelves();
        render();
        refreshMissingStatus();
      });
      shelfTabsEl.appendChild(btn);
    });
  }

  function renderItemsOnly() {
    const sh = getActiveShelf();
    pruneSelectionToActiveShelf();
    updateSelectionBar();
    const filtered = getFilteredItems(sh);
    itemCountEl.textContent = `${(sh?.items || []).length} item${(sh?.items || []).length === 1 ? '' : 's'}`;
    itemsListEl.innerHTML = '';

    if (!sh || filtered.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      const title = document.createElement('strong');
      title.textContent = searchInput.value ? 'No matching items' : 'Drop files or links here';
      const sub = document.createElement('span');
      sub.textContent = searchInput.value
        ? 'Try a different filter term'
        : 'Drag multiple files IN or OUT of Windows apps';
      empty.append(title, sub);
      itemsListEl.appendChild(empty);
      return;
    }

    filtered.forEach((it) => {
      const isLocal = (it.kind === 'file' || it.kind === 'folder') && Boolean(it.filePath);
      const isMissing = isLocal && Object.prototype.hasOwnProperty.call(missingMap, it.filePath) && missingMap[it.filePath] === false;
      const li = document.createElement('li');
      li.className = `item-card${selectedIds.has(it.id) ? ' selected' : ''}${isMissing ? ' missing' : ''}`;
      li.draggable = isLocal && !isMissing;
      li.dataset.id = it.id;

      const grip = document.createElement('span');
      grip.className = 'grip';
      grip.textContent = '⋮⋮';
      grip.title = isLocal ? 'Drag out (multi-select supported)' : '';

      const bm = badgeMeta(it, isMissing);
      const badge = document.createElement('span');
      badge.className = `ext-badge ${bm.cls}`;
      badge.textContent = bm.txt;

      const meta = document.createElement('div');
      meta.className = 'item-meta';
      const nameRow = document.createElement('div');
      nameRow.className = 'item-name-row';
      const nameEl = document.createElement('div');
      nameEl.className = 'item-name';
      nameEl.textContent = it.name || 'Untitled';
      nameRow.appendChild(nameEl);
      if (isMissing) {
        const mt = document.createElement('span');
        mt.className = 'miss-tag';
        mt.textContent = 'Missing';
        nameRow.appendChild(mt);
      }

      const subEl = document.createElement('div');
      subEl.className = 'item-sub';
      if (isMissing) subEl.textContent = `Moved/deleted • ${it.filePath}`;
      else if (it.kind === 'url') subEl.textContent = it.url || '';
      else if (it.kind === 'snippet') subEl.textContent = (it.content || '').replace(/\s+/g, ' ').slice(0, 80);
      else subEl.textContent = [formatBytes(it.size), it.filePath].filter(Boolean).join(' • ');
      meta.append(nameRow, subEl);

      const acts = document.createElement('div');
      acts.className = 'item-actions';

      if (isMissing) {
        const relocBtn = document.createElement('button');
        relocBtn.type = 'button';
        relocBtn.className = 'mini-act reloc';
        relocBtn.title = 'Relocate moved file/folder';
        relocBtn.textContent = 'Fix';
        relocBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const res = await api.relocateShelfPath(it.id);
          if (res && res.filePath) {
            it.filePath = res.filePath;
            it.name = res.name;
            it.kind = res.kind;
            it.ext = res.ext;
            it.size = res.size;
            missingMap[res.filePath] = true;
            await persistShelves();
            render();
            showStatus('Path relocated', 'live');
          }
        });
        acts.appendChild(relocBtn);
      } else if (isLocal) {
        const revealBtn = document.createElement('button');
        revealBtn.type = 'button';
        revealBtn.className = 'mini-act';
        revealBtn.title = 'Show in Explorer';
        revealBtn.textContent = '↗';
        revealBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          api.showInFolder(it.filePath);
        });
        acts.appendChild(revealBtn);
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'mini-act del';
      delBtn.title = 'Remove item';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteItemsByIds(new Set([it.id]));
      });
      acts.appendChild(delBtn);

      li.append(grip, badge, meta, acts);

      // Multi-select click handling (Click / Ctrl+Click / Shift+Click)
      li.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey) {
          if (selectedIds.has(it.id)) selectedIds.delete(it.id);
          else selectedIds.add(it.id);
          anchorItemId = it.id;
        } else if (e.shiftKey && anchorItemId) {
          const ids = filtered.map((x) => x.id);
          const a = ids.indexOf(anchorItemId);
          const b = ids.indexOf(it.id);
          if (a >= 0 && b >= 0) {
            const [lo, hi] = a <= b ? [a, b] : [b, a];
            selectedIds = new Set(ids.slice(lo, hi + 1));
          } else {
            selectedIds = new Set([it.id]);
            anchorItemId = it.id;
          }
        } else {
          selectedIds = new Set([it.id]);
          anchorItemId = it.id;
        }
        renderItemsOnly();
      });

      // Double-click opens/copies
      li.addEventListener('dblclick', () => openShelfItem(it, isMissing));

      // Native multi-item Drag OUT
      li.addEventListener('dragstart', (e) => {
        e.preventDefault();
        const activeItems = sh.items || [];
        let dragTargets;
        if (selectedIds.has(it.id) && selectedIds.size > 1) {
          dragTargets = activeItems.filter((x) => selectedIds.has(x.id));
        } else {
          dragTargets = [it];
        }
        const validPaths = [];
        let skipped = 0;
        for (const t of dragTargets) {
          const tLocal = (t.kind === 'file' || t.kind === 'folder') && Boolean(t.filePath);
          const tMissing = tLocal && Object.prototype.hasOwnProperty.call(missingMap, t.filePath) && missingMap[t.filePath] === false;
          if (tLocal && !tMissing) validPaths.push(t.filePath);
          else skipped++;
        }
        if (validPaths.length === 0) {
          showStatus('No valid local files to drag out', 'warn');
          return;
        }
        api.startFileDrag(validPaths);
        if (skipped > 0) showStatus(`Dragging ${validPaths.length} (${skipped} non-local/missing skipped)`, 'warn', 3200);
        else showStatus(`Dragging ${validPaths.length} item${validPaths.length === 1 ? '' : 's'}...`, 'live', 2000);
      });

      itemsListEl.appendChild(li);
    });
  }

  function render() {
    renderTabs();
    renderItemsOnly();
  }

  async function openShelfItem(it, isMissing) {
    if (isMissing) {
      showStatus('File moved/deleted — click Fix to relocate', 'warn');
      return;
    }
    if (it.kind === 'url' && it.url) {
      await api.openExternalUrl(it.url);
    } else if (it.kind === 'snippet') {
      await api.copyText(it.content || it.name || '');
      showStatus('Snippet copied', 'live');
    } else if (it.filePath) {
      const res = await api.openPath(it.filePath);
      if (res && !res.ok) {
        missingMap[it.filePath] = false;
        renderItemsOnly();
        showStatus(res.error || 'Could not open path', 'warn');
      }
    }
  }

  async function deleteItemsByIds(idSet) {
    const sh = getActiveShelf();
    if (!sh || idSet.size === 0) return;
    const before = sh.items.length;
    sh.items = sh.items.filter((it) => !idSet.has(it.id));
    const removed = before - sh.items.length;
    if (removed === 0) return;
    for (const id of idSet) selectedIds.delete(id);
    if (anchorItemId && idSet.has(anchorItemId)) anchorItemId = null;
    await persistShelves();
    render();
    showStatus(`Removed ${removed} item${removed === 1 ? '' : 's'}`, 'live');
  }

  // Atomic batch insert (dedupes by filePath/url)
  async function addItemsBatch(newItems) {
    const sh = getActiveShelf();
    if (!sh || !Array.isArray(newItems) || newItems.length === 0) return 0;
    const existingKeys = new Set(sh.items.map((x) => x.filePath || x.url || ''));
    const toAdd = [];
    for (const it of newItems) {
      const key = it.filePath || it.url || '';
      if (key && existingKeys.has(key)) continue;
      if (key) existingKeys.add(key);
      toAdd.push(it);
    }
    if (toAdd.length === 0) {
      showStatus('Already in this shelf', 'warn');
      return 0;
    }
    sh.items = [...toAdd, ...sh.items];
    await persistShelves();
    render();
    refreshMissingStatus();
    showStatus(`Added ${toAdd.length} item${toAdd.length === 1 ? '' : 's'}`, 'live');
    return toAdd.length;
  }

  // Toolbar Actions
  document.getElementById('add-files-btn').addEventListener('click', async () => {
    const items = await api.pickShelfFiles();
    if (items?.length) await addItemsBatch(items);
  });
  document.getElementById('add-folder-btn').addEventListener('click', async () => {
    const item = await api.pickShelfFolder();
    if (item) await addItemsBatch([item]);
  });
  document.getElementById('paste-clip-btn').addEventListener('click', async () => {
    const raw = String(await api.readClipboardText() || '').trim();
    if (!raw) { showStatus('Clipboard is empty', 'warn'); return; }
    if (/^https?:\/\//i.test(raw)) {
      let host = raw;
      try { host = new URL(raw).hostname.replace(/^www\./, ''); } catch {}
      await addItemsBatch([{
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: 'url', name: host, ext: 'URL', url: raw, addedAt: Date.now(),
      }]);
    } else {
      const firstLine = raw.split(/\r?\n/)[0].trim().slice(0, 46) || 'Text Snippet';
      await addItemsBatch([{
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: 'snippet', name: firstLine, ext: 'TXT', content: raw, addedAt: Date.now(),
      }]);
    }
  });
  document.getElementById('close-btn').addEventListener('click', () => api.closeSelf());

  removeSelectedBtn.addEventListener('click', () => deleteItemsByIds(new Set(selectedIds)));
  clearSelectionBtn.addEventListener('click', () => {
    selectedIds.clear();
    anchorItemId = null;
    renderItemsOnly();
  });

  // New Shelf Form
  toggleNewShelfBtn.addEventListener('click', () => {
    newShelfForm.classList.toggle('hidden');
    if (!newShelfForm.classList.contains('hidden')) newShelfInput.focus();
  });
  cancelNewShelfBtn.addEventListener('click', () => {
    newShelfForm.classList.add('hidden');
    newShelfInput.value = '';
  });
  newShelfForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = newShelfInput.value.trim();
    if (!name) return;
    const color = SHELF_COLORS[shelves.length % SHELF_COLORS.length];
    const created = { id: `shelf-${Date.now()}`, name, color, items: [] };
    shelves.push(created);
    activeShelfId = created.id;
    selectedIds.clear();
    newShelfInput.value = '';
    newShelfForm.classList.add('hidden');
    await persistShelves();
    render();
    showStatus(`Created "${name}"`, 'live');
  });

  searchInput.addEventListener('input', () => renderItemsOnly());

  // Multi-Item Batch Drag IN from Windows Explorer / Browser
  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    shellEl.classList.add('drag-over');
  });
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  });
  window.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter = Math.max(0, dragCounter - 1);
    if (dragCounter === 0) shellEl.classList.remove('drag-over');
  });
  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragCounter = 0;
    shellEl.classList.remove('drag-over');
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 0) {
      const paths = files.map((f) => api.getPathForFile(f)).filter(Boolean);
      if (paths.length > 0) {
        const items = await api.inspectDroppedPaths(paths);
        await addItemsBatch(items);
        return;
      }
    }
    const url = (e.dataTransfer?.getData('text/uri-list') || '').split(/\r?\n/)[0].trim();
    if (url && /^https?:\/\//i.test(url)) {
      let host = url;
      try { host = new URL(url).hostname.replace(/^www\./, ''); } catch {}
      await addItemsBatch([{
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: 'url', name: host, ext: 'URL', url, addedAt: Date.now(),
      }]);
      return;
    }
    const txt = (e.dataTransfer?.getData('text/plain') || '').trim();
    if (txt) {
      await addItemsBatch([{
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: 'snippet', name: txt.split(/\r?\n/)[0].slice(0, 46) || 'Snippet',
        ext: 'TXT', content: txt, addedAt: Date.now(),
      }]);
    }
  });

  // Keyboard shortcuts: Ctrl+A, Delete/Backspace, Esc
  window.addEventListener('keydown', (e) => {
    const inInput = document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);
    if (e.key === 'Escape') {
      if (!newShelfForm.classList.contains('hidden')) {
        newShelfForm.classList.add('hidden');
        return;
      }
      if (selectedIds.size > 0) {
        selectedIds.clear();
        anchorItemId = null;
        renderItemsOnly();
        return;
      }
      api.closeSelf();
      return;
    }
    if (inInput) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      const filtered = getFilteredItems(getActiveShelf());
      selectedIds = new Set(filtered.map((x) => x.id));
      renderItemsOnly();
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selectedIds.size > 0) {
        e.preventDefault();
        deleteItemsByIds(new Set(selectedIds));
      }
    }
  });

  // Smooth horizontal wheel scroll on shelf tabs
  shelfTabsEl.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      shelfTabsEl.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  // Sync Listeners
  api.onThemeSync((theme) => document.documentElement.setAttribute('data-theme', theme || 'obsidian'));
  api.onPrefsSync((prefs) => applyPrefs(prefs));
  api.onShelvesSynced((payload) => {
    if (payload && Array.isArray(payload.shelves)) {
      shelves = payload.shelves;
      if (payload.activeShelfId) activeShelfId = payload.activeShelfId;
      render();
      refreshMissingStatus();
    }
  });

  async function init() {
    if (api.getPopoutState) applyPrefs(await api.getPopoutState());
    const data = await api.loadShelves();
    shelves = Array.isArray(data?.shelves) ? data.shelves : [];
    activeShelfId = data?.activeShelfId || shelves[0]?.id || '';
    render();
    refreshMissingStatus();
  }
  init();
})();
