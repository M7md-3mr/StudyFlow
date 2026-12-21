(() => {
  'use strict';

  const api = window.popoutAPI;
  const GS = window.StudyFlowGlassSelect;

  const tabTasksBtn = document.getElementById('tab-tasks-btn');
  const tabNotesBtn = document.getElementById('tab-notes-btn');
  const hdrTaskCnt = document.getElementById('hdr-task-cnt');
  const hdrWordCnt = document.getElementById('hdr-word-cnt');
  const closeBtn = document.getElementById('close-btn');
  const paneTasks = document.getElementById('pane-tasks');
  const paneNotes = document.getElementById('pane-notes');

  const catStrip = document.getElementById('cat-strip');
  const taskForm = document.getElementById('task-form');
  const taskInput = document.getElementById('task-input');
  const taskCatSel = document.getElementById('task-cat-sel');
  const progLabel = document.getElementById('prog-label');
  const progText = document.getElementById('prog-text');
  const progFill = document.getElementById('prog-fill');
  const clearDoneBtn = document.getElementById('clear-done-btn');
  const taskListEl = document.getElementById('task-list');

  const savedTag = document.getElementById('saved-tag');
  const previewBtn = document.getElementById('preview-btn');
  const stampBtn = document.getElementById('stamp-btn');
  const copyBtn = document.getElementById('copy-btn');
  const notesArea = document.getElementById('notes-area');
  const notesPreview = document.getElementById('notes-preview');
  const footStatus = document.getElementById('foot-status');

  const DEFAULT_CATS = [
    { id: 'study', name: 'Study', color: '#38bdf8' },
    { id: 'tasks', name: 'Tasks', color: '#818cf8' },
  ];

  let activeTab = 'tasks';
  let previewMode = false;
  let tasks = [];
  let taskCategories = [...DEFAULT_CATS];
  let activeTaskCat = 'all';
  let pinnedTaskId = null;
  let notes = '';
  let expandedSubIds = new Set();
  let saveNotesTimer = null;
  let notesDirtyAt = 0;

  function applyPrefs(prefs) {
    if (!prefs) return;
    if (prefs.theme) document.documentElement.setAttribute('data-theme', prefs.theme);
    if (typeof prefs.perfMode === 'boolean') document.body.classList.toggle('perf-mode', prefs.perfMode);
  }

  function flashStatus(msg) {
    footStatus.textContent = msg;
    setTimeout(() => { footStatus.textContent = 'Live synced with StudyFlow Hub'; }, 1800);
  }

  function switchTab(tab) {
    activeTab = tab === 'notes' ? 'notes' : 'tasks';
    tabTasksBtn.classList.toggle('active', activeTab === 'tasks');
    tabNotesBtn.classList.toggle('active', activeTab === 'notes');
    paneTasks.classList.toggle('hidden', activeTab !== 'tasks');
    paneNotes.classList.toggle('hidden', activeTab !== 'notes');
    if (activeTab === 'notes' && !previewMode) setTimeout(() => notesArea.focus(), 20);
    if (activeTab === 'tasks') setTimeout(() => taskInput.focus(), 20);
  }

  function countWords(text) {
    const trimmed = String(text || '').trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }

  function updateHeaderBadges() {
    const activeCount = tasks.filter((t) => !t.done).length;
    hdrTaskCnt.textContent = `${activeCount}`;
    hdrWordCnt.textContent = `${countWords(notes)}w`;
  }

  async function saveState(patch) {
    await api.saveTasksNotes(patch);
    savedTag.textContent = 'Saved';
  }

  function normalizeState(data) {
    if (!data || typeof data !== 'object') return;
    if (Array.isArray(data.taskCategories) && data.taskCategories.length > 0) {
      taskCategories = data.taskCategories;
    }
    if (Array.isArray(data.tasks)) tasks = data.tasks;
    if (typeof data.activeTaskCat === 'string') activeTaskCat = data.activeTaskCat;
    if (data.pinnedTaskId !== undefined) pinnedTaskId = data.pinnedTaskId;
    if (typeof data.notes === 'string') {
      const typingRecently = document.activeElement === notesArea && (Date.now() - notesDirtyAt < 1200);
      if (!typingRecently) {
        notes = data.notes;
        if (notesArea.value !== notes) notesArea.value = notes;
        if (previewMode) renderMarkdownPreview();
      }
    }
  }

  function getCategory(id) {
    return taskCategories.find((c) => c.id === id) || taskCategories[0] || DEFAULT_CATS[0];
  }

  function renderCategories() {
    catStrip.innerHTML = '';
    const allChip = document.createElement('button');
    allChip.type = 'button';
    allChip.className = `cat-chip${activeTaskCat === 'all' ? ' active' : ''}`;
    allChip.textContent = `All (${tasks.length})`;
    allChip.addEventListener('click', () => {
      activeTaskCat = 'all';
      saveState({ activeTaskCat });
      renderTasksAll();
    });
    catStrip.appendChild(allChip);

    taskCategories.forEach((cat) => {
      const count = tasks.filter((t) => (t.categoryId || t.category || 'study') === cat.id || t.category === cat.name).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-chip${activeTaskCat === cat.id ? ' active' : ''}`;
      btn.style.setProperty('--c', cat.color || '#38bdf8');
      const dot = document.createElement('span'); dot.className = 'cat-dot';
      const lbl = document.createElement('span'); lbl.textContent = `${cat.name} (${count})`;
      btn.append(dot, lbl);
      btn.addEventListener('click', () => {
        activeTaskCat = cat.id;
        saveState({ activeTaskCat });
        renderTasksAll();
      });
      catStrip.appendChild(btn);
    });

    // Update category dropdown
    const prevVal = taskCatSel.value;
    taskCatSel.innerHTML = '';
    taskCategories.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      taskCatSel.appendChild(opt);
    });
    if (activeTaskCat !== 'all' && taskCategories.some((c) => c.id === activeTaskCat)) {
      taskCatSel.value = activeTaskCat;
    } else if (prevVal && taskCategories.some((c) => c.id === prevVal)) {
      taskCatSel.value = prevVal;
    }
    if (GS) {
      if (!taskCatSel._gs) GS.enhance(taskCatSel);
      else GS.sync(taskCatSel);
    }
  }

  function taskMatchesCat(t) {
    if (activeTaskCat === 'all') return true;
    const cat = getCategory(activeTaskCat);
    return t.categoryId === activeTaskCat || t.category === activeTaskCat || (cat && t.category === cat.name);
  }

  function renderTaskList() {
    const filtered = tasks.filter(taskMatchesCat);
    const doneCount = filtered.filter((t) => t.done).length;
    const catObj = activeTaskCat === 'all' ? null : getCategory(activeTaskCat);
    progLabel.textContent = catObj ? `${catObj.name} Tasks` : 'All Tasks';
    progText.textContent = `${doneCount} / ${filtered.length}`;
    progFill.style.width = filtered.length ? `${Math.round((doneCount / filtered.length) * 100)}%` : '0%';
    clearDoneBtn.classList.toggle('hidden', !tasks.some((t) => t.done));

    taskListEl.innerHTML = '';
    if (filtered.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = activeTaskCat === 'all' ? 'No tasks yet — add your first goal above.' : 'No tasks in this category.';
      taskListEl.appendChild(empty);
      return;
    }

    filtered.forEach((t) => {
      const li = document.createElement('li');
      li.className = `task-card${pinnedTaskId === t.id ? ' pinned' : ''}`;
      const row = document.createElement('div');
      row.className = 'task-row';

      const chk = document.createElement('input');
      chk.type = 'checkbox'; chk.className = 'task-chk'; chk.checked = Boolean(t.done);
      chk.addEventListener('change', () => {
        t.done = chk.checked;
        if (Array.isArray(t.subtasks) && t.subtasks.length > 0 && t.done) {
          t.subtasks.forEach((s) => { s.done = true; });
        }
        saveState({ tasks });
        renderTasksAll();
      });

      const title = document.createElement('span');
      title.className = `task-title${t.done ? ' done' : ''}`;
      title.textContent = t.title || t.text || 'Untitled';
      title.addEventListener('click', () => {
        if (expandedSubIds.has(t.id)) expandedSubIds.delete(t.id);
        else expandedSubIds.add(t.id);
        renderTaskList();
      });

      const cat = taskCategories.find((c) => c.id === t.categoryId || c.name === t.category);
      const badge = document.createElement('span');
      badge.className = 'task-badge';
      badge.style.setProperty('--c', cat?.color || '#38bdf8');
      const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
      badge.textContent = subs.length > 0 ? `${subs.filter((s) => s.done).length}/${subs.length}` : (cat?.name || 'Task');

      const acts = document.createElement('div'); acts.className = 'task-acts';
      const subBtn = document.createElement('button');
      subBtn.type = 'button'; subBtn.className = 'mini-act'; subBtn.title = 'Add / toggle subtasks'; subBtn.textContent = '+';
      subBtn.addEventListener('click', () => {
        if (expandedSubIds.has(t.id)) expandedSubIds.delete(t.id);
        else expandedSubIds.add(t.id);
        renderTaskList();
      });

      const pinBtn = document.createElement('button');
      pinBtn.type = 'button'; pinBtn.className = `mini-act${pinnedTaskId === t.id ? ' pin-on' : ''}`;
      pinBtn.title = 'Pin as Active Goal'; pinBtn.textContent = pinnedTaskId === t.id ? '★' : '☆';
      pinBtn.addEventListener('click', () => {
        pinnedTaskId = pinnedTaskId === t.id ? null : t.id;
        saveState({ pinnedTaskId });
        renderTaskList();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.className = 'mini-act del'; delBtn.title = 'Delete task'; delBtn.textContent = '×';
      delBtn.addEventListener('click', () => {
        tasks = tasks.filter((x) => x.id !== t.id);
        if (pinnedTaskId === t.id) pinnedTaskId = null;
        saveState({ tasks, pinnedTaskId });
        renderTasksAll();
      });

      acts.append(subBtn, pinBtn, delBtn);
      row.append(chk, title, badge, acts);
      li.appendChild(row);

      if (expandedSubIds.has(t.id) || (subs.length > 0 && !t.done)) {
        const subBox = document.createElement('div');
        subBox.className = 'sub-list';
        subs.forEach((s) => {
          const sr = document.createElement('div'); sr.className = 'sub-row';
          const sc = document.createElement('input'); sc.type = 'checkbox'; sc.checked = Boolean(s.done);
          sc.addEventListener('change', () => {
            s.done = sc.checked;
            t.done = subs.length > 0 && subs.every((x) => x.done);
            saveState({ tasks });
            renderTasksAll();
          });
          const st = document.createElement('span');
          st.className = s.done ? 'done' : '';
          st.textContent = s.title || s.text || 'Subtask';
          const sd = document.createElement('button');
          sd.type = 'button'; sd.className = 'mini-act del'; sd.textContent = '×';
          sd.addEventListener('click', () => {
            t.subtasks = subs.filter((x) => x.id !== s.id);
            saveState({ tasks });
            renderTasksAll();
          });
          sr.append(sc, st, sd);
          subBox.appendChild(sr);
        });
        if (expandedSubIds.has(t.id)) {
          const addSub = document.createElement('form');
          addSub.className = 'sub-add-row';
          const sInp = document.createElement('input');
          sInp.type = 'text'; sInp.className = 'sub-inp'; sInp.placeholder = 'Add subtask...'; sInp.maxLength = 60;
          const sBtn = document.createElement('button');
          sBtn.type = 'submit'; sBtn.className = 'pill-btn accent'; sBtn.textContent = 'Add';
          addSub.append(sInp, sBtn);
          addSub.addEventListener('submit', (e) => {
            e.preventDefault();
            const txt = sInp.value.trim();
            if (!txt) return;
            if (!Array.isArray(t.subtasks)) t.subtasks = [];
            t.subtasks.push({ id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, title: txt, text: txt, done: false });
            t.done = false;
            saveState({ tasks });
            renderTasksAll();
          });
          subBox.appendChild(addSub);
        }
        li.appendChild(subBox);
      }
      taskListEl.appendChild(li);
    });
  }

  function renderTasksAll() {
    renderCategories();
    renderTaskList();
    updateHeaderBadges();
  }

  // Unified sanitized zero-XSS Markdown + offline KaTeX renderer
  function renderMarkdownPreview() {
    if (window.StudyFlowMarkdown) {
      window.StudyFlowMarkdown.renderMarkdownToDOM(notes || '', notesPreview, {
        onToggleCheckbox: (lineIdx, checked) => {
          const all = String(notes || '').split(/\r?\n/);
          if (all[lineIdx] !== undefined) {
            all[lineIdx] = all[lineIdx].replace(/^(\s*[-*]\s+\[)[ xX](\]\s+)/, `$1${checked ? 'x' : ' '}$2`);
            notes = all.join('\n');
            notesArea.value = notes;
            updateHeaderBadges();
            saveState({ notes });
            renderMarkdownPreview();
          }
        },
      });
      return;
    }
    notesPreview.textContent = notes || '';
  }

  function insertTimestamp() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const stamp = `[${hh}:${mm}] `;
    if (previewMode) {
      previewMode = false;
      previewBtn.textContent = 'Preview';
      notesArea.classList.remove('hidden');
      notesPreview.classList.add('hidden');
    }
    const s = notesArea.selectionStart ?? notesArea.value.length;
    notesArea.setRangeText(stamp, s, notesArea.selectionEnd ?? s, 'end');
    notesArea.focus();
    notesArea.dispatchEvent(new Event('input'));
  }

  // Events
  tabTasksBtn.addEventListener('click', () => switchTab('tasks'));
  tabNotesBtn.addEventListener('click', () => switchTab('notes'));
  closeBtn.addEventListener('click', () => api.closeSelf());

  catStrip.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      catStrip.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = taskInput.value.trim();
    if (!title) return;
    const catId = taskCatSel.value || (activeTaskCat !== 'all' ? activeTaskCat : (taskCategories[0]?.id || 'study'));
    const cat = getCategory(catId);
    tasks.unshift({
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title, text: title, categoryId: catId, category: cat?.name || 'Study', done: false, subtasks: [],
    });
    taskInput.value = '';
    saveState({ tasks });
    renderTasksAll();
  });

  clearDoneBtn.addEventListener('click', () => {
    tasks = tasks.filter((t) => !t.done);
    if (pinnedTaskId && !tasks.some((t) => t.id === pinnedTaskId)) pinnedTaskId = null;
    saveState({ tasks, pinnedTaskId });
    renderTasksAll();
  });

  previewBtn.addEventListener('click', () => {
    previewMode = !previewMode;
    previewBtn.textContent = previewMode ? 'Edit' : 'Preview';
    notesArea.classList.toggle('hidden', previewMode);
    notesPreview.classList.toggle('hidden', !previewMode);
    if (previewMode) renderMarkdownPreview();
    else notesArea.focus();
  });

  stampBtn.addEventListener('click', insertTimestamp);
  copyBtn.addEventListener('click', async () => {
    await api.copyText(notes || '');
    flashStatus('Notes copied to clipboard');
  });

  notesArea.addEventListener('input', () => {
    notes = notesArea.value;
    notesDirtyAt = Date.now();
    savedTag.textContent = 'Saving...';
    updateHeaderBadges();
    if (saveNotesTimer) clearTimeout(saveNotesTimer);
    saveNotesTimer = setTimeout(() => { saveNotesTimer = null; saveState({ notes }); }, 220);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { api.closeSelf(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
      e.preventDefault();
      if (activeTab !== 'notes') switchTab('notes');
      insertTimestamp();
    }
  });

  // Sync IPC
  api.getPopoutState().then(applyPrefs).catch(() => {});
  api.onThemeSync((t) => applyPrefs({ theme: t }));
  api.onPrefsSync(applyPrefs);
  api.onNotesSwitchSubtab && api.onNotesSwitchSubtab((tab) => switchTab(tab));
  api.onTasksNotesSynced && api.onTasksNotesSynced((payload) => {
    normalizeState(payload);
    renderTasksAll();
  });

  api.loadTasksNotes().then((data) => {
    normalizeState(data);
    renderTasksAll();
  }).catch(() => renderTasksAll());
})();
