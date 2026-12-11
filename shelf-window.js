const shell = document.getElementById('shell');
const shelfTabs = document.getElementById('shelf-tabs');
const itemsList = document.getElementById('items-list');
const searchInput = document.getElementById('search-input');
const itemCount = document.getElementById('item-count');
const statusMsg = document.getElementById('status-msg');
const dropOverlayTitle = document.getElementById('drop-overlay-title');
const newShelfForm = document.getElementById('new-shelf-form');
const newShelfInput = document.getElementById('new-shelf-input');

const PALETTE = ['#38bdf8', '#34d399', '#c084fc', '#fbbf24', '#fb7185', '#818cf8'];

let shelves = [];
let activeShelfId = '';
let selectedItemId = '';
let visibleItems = [];
let isInternalDrag = false;
let statusTimer = null;

function notify(msg) {
  statusMsg.textContent = msg;
  statusMsg.classList.add('live');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    statusMsg.textContent = 'Drag IN/OUT • Esc';
    statusMsg.classList.remove('live');
  }, 1900);
}

function getActiveShelf() {
  let s = shelves.find((x) => x.id === activeShelfId);
  if (!s && shelves.length) { s = shelves[0]; activeShelfId = s.id; }
  return s || null;
}

function formatSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function compactPath(fp) {
  if (!fp) return '';
  const parts = fp.replace(/\//g, '\\').split('\\').filter(Boolean);
  if (parts.length <= 2) return fp;
  return `${parts[0]}\\…\\${parts[parts.length - 2]}`;
}

function badgeClass(item) {
  if (item.kind === 'folder') return 'folder';
  if (item.kind === 'url') return 'url';
  if (item.kind === 'snippet') return 'note';
  if ((item.ext || '').toUpperCase() === 'PDF') return 'pdf';
  return '';
}

function badgeLabel(item) {
  if (item.kind === 'folder') return 'DIR';
  if (item.kind === 'url') return 'URL';
  if (item.kind === 'snippet') return 'CLIP';
  return (item.ext || 'FILE').slice(0, 4).toUpperCase();
}

async function saveAndRender() {
  await window.popoutAPI.saveShelves({ shelves, activeShelfId });
  render();
}

function addItems(newItems) {
  const shelf = getActiveShelf();
  if (!shelf || !newItems.length) return;
  let added = 0;
  for (const item of newItems) {
    const dup = item.filePath && shelf.items.some((x) => x.filePath === item.filePath);
    if (!dup) { shelf.items.unshift(item); added++; }
  }
  if (added > 0) {
    selectedItemId = shelf.items[0].id;
    saveAndRender();
    notify(`Pinned ${added} item${added === 1 ? '' : 's'}`);
  } else {
    notify('Already in shelf');
  }
}

async function openItem(item) {
  if (!item) return;
  if (item.kind === 'snippet') {
    await window.popoutAPI.copyText(item.content || '');
    notify('Clip copied');
  } else if (item.kind === 'url') {
    const r = await window.popoutAPI.openExternalUrl(item.url);
    notify(r?.ok ? 'Opened link' : (r?.error || 'Could not open URL'));
  } else if (item.filePath) {
    const r = await window.popoutAPI.openPath(item.filePath);
    notify(r?.ok ? `Opened ${item.name}` : (r?.error || 'File not found'));
  }
}

function removeItem(itemId) {
  const shelf = getActiveShelf();
  if (!shelf) return;
  shelf.items = shelf.items.filter((x) => x.id !== itemId);
  if (selectedItemId === itemId) selectedItemId = shelf.items[0]?.id || '';
  saveAndRender();
  notify('Removed');
}

function render() {
  const active = getActiveShelf();
  shell.style.setProperty('--shelf-accent', active?.color || '#38bdf8');
  if (dropOverlayTitle) dropOverlayTitle.textContent = `Drop to pin in ${active?.name || 'Shelf'}`;

  shelfTabs.innerHTML = '';
  shelves.forEach((s) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `shelf-tab${s.id === activeShelfId ? ' active' : ''}`;
    btn.style.setProperty('--c', s.color || '#38bdf8');
    const dot = document.createElement('span');
    dot.className = 'dot';
    const label = document.createElement('span');
    label.textContent = s.name;
    const cnt = document.createElement('span');
    cnt.className = 'cnt';
    cnt.textContent = String((s.items || []).length);
    btn.append(dot, label, cnt);
    btn.addEventListener('click', () => {
      activeShelfId = s.id;
      selectedItemId = '';
      saveAndRender();
    });
    shelfTabs.appendChild(btn);
  });

  itemsList.innerHTML = '';
  if (!active) return;

  const q = searchInput.value.trim().toLowerCase();
  visibleItems = (active.items || []).filter((item) => {
    if (!q) return true;
    return (
      (item.name || '').toLowerCase().includes(q) ||
      (item.ext || '').toLowerCase().includes(q) ||
      (item.content || '').toLowerCase().includes(q) ||
      (item.url || '').toLowerCase().includes(q)
    );
  });

  const total = (active.items || []).length;
  itemCount.textContent = q ? `${visibleItems.length}/${total} in ${active.name}` : `${total} item${total === 1 ? '' : 's'}`;

  if (visibleItems.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.innerHTML = q
      ? '<strong>No matches</strong><span>Try another keyword</span>'
      : '<strong>Drop files, links or text</strong><span>Drag items out to any app</span>';
    itemsList.appendChild(li);
    return;
  }

  visibleItems.forEach((item) => {
    const li = document.createElement('li');
    li.className = `item-card${item.id === selectedItemId ? ' selected' : ''}`;
    li.dataset.id = item.id;
    li.draggable = true;

    li.addEventListener('dragstart', (e) => {
      if ((item.kind === 'file' || item.kind === 'folder') && item.filePath) {
        e.preventDefault();
        window.popoutAPI.startFileDrag(item.filePath);
      } else if (item.kind === 'url' && item.url) {
        isInternalDrag = true;
        e.dataTransfer.effectAllowed = 'copyLink';
        e.dataTransfer.setData('text/uri-list', item.url);
        e.dataTransfer.setData('text/plain', item.url);
      } else if (item.kind === 'snippet') {
        isInternalDrag = true;
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/plain', item.content || item.name || '');
      }
    });
    li.addEventListener('dragend', () => { isInternalDrag = false; });

    const grip = document.createElement('span');
    grip.className = 'grip';
    grip.textContent = '⋮⋮';
    grip.title = 'Drag out to any app';

    const badge = document.createElement('span');
    badge.className = `ext-badge ${badgeClass(item)}`.trim();
    badge.textContent = badgeLabel(item);

    const meta = document.createElement('div');
    meta.className = 'item-meta';
    const nameEl = document.createElement('div');
    nameEl.className = 'item-name';
    nameEl.textContent = item.name;
    const subEl = document.createElement('div');
    subEl.className = 'item-sub';
    subEl.textContent = item.kind === 'snippet'
      ? (item.content || '').replace(/\s+/g, ' ').slice(0, 64)
      : item.kind === 'url'
        ? (item.url || '').replace(/^https?:\/\//i, '')
        : `${formatSize(item.size)}${item.size ? ' • ' : ''}${compactPath(item.filePath || '')}`;
    meta.append(nameEl, subEl);

    const actions = document.createElement('div');
    actions.className = 'item-actions';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'mini-act';
    openBtn.textContent = item.kind === 'snippet' ? '⧉' : '▸';
    openBtn.title = item.kind === 'snippet' ? 'Copy clip' : 'Open';
    openBtn.addEventListener('click', (e) => { e.stopPropagation(); openItem(item); });
    actions.appendChild(openBtn);

    if (item.filePath) {
      const locBtn = document.createElement('button');
      locBtn.type = 'button';
      locBtn.className = 'mini-act';
      locBtn.textContent = '↗';
      locBtn.title = 'Show in Explorer';
      locBtn.addEventListener('click', (e) => { e.stopPropagation(); window.popoutAPI.showInFolder(item.filePath); });
      actions.appendChild(locBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'mini-act del';
    delBtn.textContent = '×';
    delBtn.title = 'Remove';
    delBtn.addEventListener('click', (e) => { e.stopPropagation(); removeItem(item.id); });
    actions.appendChild(delBtn);

    li.addEventListener('click', () => {
      selectedItemId = item.id;
      itemsList.querySelectorAll('.item-card').forEach((c) => c.classList.toggle('selected', c.dataset.id === item.id));
    });
    li.addEventListener('dblclick', () => openItem(item));

    li.append(grip, badge, meta, actions);
    itemsList.appendChild(li);
  });
}

// Drag & Drop IN anywhere on the Quick Shelf Pop-Out
let dragDepth = 0;
document.addEventListener('dragenter', (e) => {
  if (isInternalDrag) return;
  e.preventDefault();
  dragDepth++;
  shell.classList.add('drag-over');
});
document.addEventListener('dragover', (e) => {
  if (isInternalDrag) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
});
document.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) shell.classList.remove('drag-over');
});
document.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragDepth = 0;
  shell.classList.remove('drag-over');
  if (isInternalDrag || !e.dataTransfer) return;

  const dt = e.dataTransfer;
  if (dt.files && dt.files.length > 0) {
    const paths = Array.from(dt.files).map((f) => window.popoutAPI.getPathForFile(f)).filter(Boolean);
    if (paths.length) {
      const items = await window.popoutAPI.inspectDroppedPaths(paths);
      addItems(items);
      return;
    }
  }
  const uri = (dt.getData('text/uri-list') || '').split(/\r?\n/).find((l) => l && !l.startsWith('#'));
  const plain = (dt.getData('text/plain') || '').trim();
  const maybeUrl = uri || (/^https?:\/\/\S+$/i.test(plain) ? plain : '');
  if (maybeUrl) {
    let label = maybeUrl;
    try { label = new URL(maybeUrl).hostname.replace(/^www\./, ''); } catch {}
    addItems([{ id: `url-${Date.now()}`, kind: 'url', name: label, ext: 'LINK', url: maybeUrl, addedAt: Date.now() }]);
  } else if (plain) {
    addItems([{ id: `note-${Date.now()}`, kind: 'snippet', name: plain.split(/\r?\n/)[0].slice(0, 44) || 'Clip', ext: 'CLIP', content: plain, addedAt: Date.now() }]);
  }
});

// Toolbar buttons
document.getElementById('add-files-btn').addEventListener('click', async () => {
  const picked = await window.popoutAPI.pickShelfFiles();
  addItems(picked || []);
});
document.getElementById('add-folder-btn').addEventListener('click', async () => {
  const folder = await window.popoutAPI.pickShelfFolder();
  if (folder) addItems([folder]);
});
document.getElementById('paste-clip-btn').addEventListener('click', async () => {
  const txt = (await window.popoutAPI.readClipboardText()).trim();
  if (!txt) { notify('Clipboard empty'); return; }
  if (/^https?:\/\/\S+$/i.test(txt)) {
    let label = txt;
    try { label = new URL(txt).hostname.replace(/^www\./, ''); } catch {}
    addItems([{ id: `url-${Date.now()}`, kind: 'url', name: label, ext: 'LINK', url: txt, addedAt: Date.now() }]);
  } else {
    addItems([{ id: `note-${Date.now()}`, kind: 'snippet', name: txt.split(/\r?\n/)[0].slice(0, 44) || 'Clip', ext: 'CLIP', content: txt, addedAt: Date.now() }]);
  }
});
document.getElementById('launch-all-btn').addEventListener('click', async () => {
  const shelf = getActiveShelf();
  if (!shelf || !shelf.items.length) { notify('Shelf is empty'); return; }
  const r = await window.popoutAPI.launchShelfWorkspace(shelf.items);
  notify(`Launched ${r?.launched || 0} item${r?.launched === 1 ? '' : 's'}`);
});

document.getElementById('toggle-new-shelf-btn').addEventListener('click', () => {
  newShelfForm.classList.toggle('hidden');
  if (!newShelfForm.classList.contains('hidden')) {
    newShelfInput.value = '';
    newShelfInput.focus();
  }
});
document.getElementById('cancel-new-shelf-btn').addEventListener('click', () => newShelfForm.classList.add('hidden'));
newShelfForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = newShelfInput.value.trim();
  if (!name) return;
  const s = { id: `shelf-${Date.now()}`, name, color: PALETTE[shelves.length % PALETTE.length], items: [] };
  shelves.push(s);
  activeShelfId = s.id;
  newShelfForm.classList.add('hidden');
  saveAndRender();
  notify(`Created "${name}"`);
});

searchInput.addEventListener('input', render);
document.getElementById('close-btn').addEventListener('click', () => window.popoutAPI.closeSelf());

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!newShelfForm.classList.contains('hidden')) { newShelfForm.classList.add('hidden'); return; }
    window.popoutAPI.closeSelf();
    return;
  }
  if (document.activeElement === newShelfInput) return;

  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && visibleItems.length) {
    e.preventDefault();
    const idx = visibleItems.findIndex((x) => x.id === selectedItemId);
    const nextIdx = e.key === 'ArrowDown'
      ? (idx < 0 ? 0 : Math.min(visibleItems.length - 1, idx + 1))
      : (idx <= 0 ? 0 : idx - 1);
    selectedItemId = visibleItems[nextIdx].id;
    itemsList.querySelectorAll('.item-card').forEach((c) => {
      const isSel = c.dataset.id === selectedItemId;
      c.classList.toggle('selected', isSel);
      if (isSel) c.scrollIntoView({ block: 'nearest' });
    });
    return;
  }

  const selected = visibleItems.find((x) => x.id === selectedItemId);
  if (e.key === 'Enter' && selected && document.activeElement !== searchInput) {
    e.preventDefault();
    openItem(selected);
  } else if (e.key === 'Delete' && selected && document.activeElement !== searchInput) {
    e.preventDefault();
    removeItem(selected.id);
  }
});

async function refreshFromMain() {
  const data = await window.popoutAPI.loadShelves();
  if (data && Array.isArray(data.shelves)) {
    shelves = data.shelves;
    activeShelfId = data.activeShelfId || shelves[0]?.id || '';
    render();
  }
}

window.popoutAPI.onShelvesSynced((data) => {
  if (data && Array.isArray(data.shelves)) {
    shelves = data.shelves;
    if (data.activeShelfId) activeShelfId = data.activeShelfId;
    render();
  }
});

window.popoutAPI.focusInput(() => {
  refreshFromMain();
  searchInput.focus();
  searchInput.select();
});

refreshFromMain();
