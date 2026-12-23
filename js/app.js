// Wires the page together: editing, live preview, saving, undo, import,
// export and printing. All dependencies are passed in so the whole app can
// run in tests with a fake DOM and fake storage.

import { emptyResume, emptyItem, isBlank, normalizeSettings, settingsOf } from './model.js';
import { setPath, getPath, updateList, moveItem } from './path.js';
import { splitLines, splitList, fileName, wordCount } from './format.js';
import { renderResume, toPlainText, toMarkdown } from './render.js';
import { renderEditor, renderDesign, itemLabel } from './editor.js';
import { renderChecks, renderMatch } from './insights.js';
import { analyzeResume, matchJobDescription } from './ats.js';
import { createStore } from './store.js';
import { createHistory } from './history.js';
import { exportJson, parseImport, MAX_IMPORT_BYTES } from './io.js';
import { sampleResume } from './sample.js';

const PAGE_HEIGHT_PX = { A4: 1122.5, Letter: 1056 };
const SAVE_DELAY = 300;
const HISTORY_DELAY = 700;

export function createApp({ document: doc, window: win, storage } = {}) {
  const $ = (sel) => doc.querySelector(sel);
  const els = {
    editor: $('#editor'),
    design: $('#design'),
    editPane: $('#pane-edit'),
    page: $('#page'),
    frame: $('#page-frame'),
    previewPane: $('#pane-preview'),
    pageCount: $('#page-count'),
    checks: $('#checks'),
    jd: $('#job-description'),
    match: $('#match'),
    status: $('#save-status'),
    toast: $('#toast'),
    fileInput: $('#file-import'),
    undo: $('#btn-undo'),
    redo: $('#btn-redo'),
  };

  const store = createStore(storage === undefined ? win.localStorage : storage);
  const saved = store.load();
  const firstVisit = saved === null;
  let state = saved ?? sampleResume();
  const history = createHistory(state);
  const openPanels = new Set(['basics']);

  let saveTimer = null;
  let historyTimer = null;
  let previewQueued = false;
  let toastTimer = null;

  // ----- Rendering -------------------------------------------------------

  function renderForm() {
    els.editor.innerHTML = renderEditor(state, openPanels);
    els.design.innerHTML = renderDesign(state);
  }

  function renderPreview() {
    previewQueued = false;
    const settings = settingsOf(state);
    els.page.innerHTML = renderResume(state);
    els.page.className = `page size-${settings.pageSize.toLowerCase()}`;
    els.page.style.setProperty('--accent', settings.accent);
    els.page.style.setProperty('--page-h', `${PAGE_HEIGHT_PX[settings.pageSize]}px`);

    els.checks.innerHTML = renderChecks(analyzeResume(state));
    const ring = els.checks.querySelector('.score-ring');
    if (ring) ring.style.setProperty('--score', ring.dataset.score);
    renderJobMatch();
    fitPreview();
    updateUndoButtons();
  }

  function renderJobMatch() {
    els.match.innerHTML = renderMatch(matchJobDescription(state, els.jd.value));
  }

  function schedulePreview() {
    if (previewQueued) return;
    previewQueued = true;
    const raf = win.requestAnimationFrame ? win.requestAnimationFrame.bind(win) : (fn) => win.setTimeout(fn, 16);
    raf(() => previewQueued && renderPreview());
  }

  function fitPreview() {
    const pageWidth = els.page.offsetWidth;
    const available = els.previewPane.clientWidth - 32;
    const scale = pageWidth > 0 && available > 0 ? Math.min(1, available / pageWidth) : 1;
    els.page.style.setProperty('--scale', String(scale));
    const height = els.page.offsetHeight;
    if (height > 0) els.frame.style.height = `${Math.ceil(height * scale)}px`;
    const pageHeight = PAGE_HEIGHT_PX[settingsOf(state).pageSize];
    const pages = height > 0 ? Math.max(1, Math.ceil((height - 2) / pageHeight)) : 1;
    els.pageCount.textContent = `About ${pages} ${pages === 1 ? 'page' : 'pages'}`;
  }

  function renderAll() {
    renderForm();
    renderPreview();
  }

  function updateUndoButtons() {
    els.undo.disabled = !history.canUndo && historyTimer === null;
    els.redo.disabled = !history.canRedo;
  }

  // ----- State changes ---------------------------------------------------

  function setStatus(text) {
    els.status.textContent = text;
  }

  function saveNow() {
    win.clearTimeout(saveTimer);
    saveTimer = null;
    const result = store.save(state);
    if (result.ok) setStatus('Saved in this browser');
    else if (result.reason === 'quota') setStatus('Not saved: browser storage is full. Export a JSON file to keep your work.');
    else setStatus('Not saved: browser storage is off. Export a JSON file to keep your work.');
  }

  function recordHistoryNow() {
    win.clearTimeout(historyTimer);
    historyTimer = null;
    history.push(state);
    updateUndoButtons();
  }

  /**
   * Replaces the state. `record` is "now" for one-off actions, "later" for
   * typing (so one word is one undo step, not one letter).
   */
  function commit(next, { record = 'now', form = false } = {}) {
    state = next;
    if (record === 'now') {
      recordHistoryNow();
    } else {
      win.clearTimeout(historyTimer);
      historyTimer = win.setTimeout(recordHistoryNow, HISTORY_DELAY);
    }
    setStatus('Saving…');
    win.clearTimeout(saveTimer);
    saveTimer = win.setTimeout(saveNow, SAVE_DELAY);
    if (form) renderForm();
    schedulePreview();
    updateUndoButtons();
  }

  function replaceAll(next, message) {
    recordHistoryNow();
    commit(next, { record: 'now', form: true });
    renderPreview();
    if (message) toast(message);
  }

  // ----- Toasts ----------------------------------------------------------

  function toast(message, action) {
    win.clearTimeout(toastTimer);
    els.toast.innerHTML = '';
    const text = doc.createElement('span');
    text.textContent = message;
    els.toast.append(text);
    if (action) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-small';
      btn.textContent = action.label;
      btn.addEventListener('click', () => {
        hideToast();
        action.run();
      });
      els.toast.append(btn);
    }
    els.toast.hidden = false;
    toastTimer = win.setTimeout(hideToast, action ? 8000 : 4000);
  }

  function hideToast() {
    els.toast.hidden = true;
    els.toast.innerHTML = '';
  }

  // ----- Form events -----------------------------------------------------

  function readValue(input) {
    const kind = input.dataset.kind;
    if (kind === 'lines') return splitLines(input.value);
    if (kind === 'list') return splitList(input.value);
    return input.value;
  }

  function updateLiveLabels(path) {
    const m = path.match(/^(basics\.profiles|work|projects|education|skills|certificates|languages)\.(\d+)\./);
    if (m) {
      const [, listPath, index] = m;
      const label = doc.querySelector(`[data-legend="${listPath}.${index}"]`);
      if (label) label.textContent = itemLabel(listPath, getPath(state, `${listPath}.${index}`), Number(index));
    }
    if (path === 'basics.summary') {
      const counter = doc.querySelector('[data-counter="basics.summary"]');
      const n = wordCount(state.basics.summary);
      if (counter) counter.textContent = `${n} ${n === 1 ? 'word' : 'words'}`;
    }
  }

  function onFieldInput(ev) {
    const input = ev.target;
    const path = input.dataset && input.dataset.path;
    if (!path) return;
    if (input.type === 'radio' && !input.checked) return;
    const value = readValue(input);
    if (JSON.stringify(getPath(state, path)) === JSON.stringify(value)) {
      if (ev.type === 'change' && historyTimer !== null) recordHistoryNow();
      return;
    }
    const discrete = ev.type === 'change' || ['radio', 'checkbox', 'color'].includes(input.type) || input.tagName === 'SELECT';
    commit(setPath(state, path, value), { record: discrete ? 'now' : 'later' });
    updateLiveLabels(path);
  }

  function focusLater(selector) {
    const el = doc.querySelector(selector);
    if (el && !el.disabled) el.focus();
  }

  function listSection(listPath) {
    return listPath === 'basics.profiles' ? 'profiles' : listPath;
  }

  function panelFor(listPath) {
    return listPath === 'basics.profiles' ? 'basics' : listPath;
  }

  const actions = {
    add(btn) {
      const list = btn.dataset.list;
      const index = getPath(state, list).length;
      openPanels.add(panelFor(list));
      commit(updateList(state, list, (arr) => [...arr, emptyItem(listSection(list))]), { form: true });
      focusLater(`[data-item="${list}.${index}"] input, [data-item="${list}.${index}"] textarea`);
    },
    remove(btn) {
      const list = btn.dataset.list;
      const index = Number(btn.dataset.index);
      const label = itemLabel(list, getPath(state, `${list}.${index}`), index);
      commit(updateList(state, list, (arr) => arr.filter((_, i) => i !== index)), { form: true });
      focusLater(`[data-action="add"][data-list="${list}"]`);
      toast(`Removed ${label}.`, { label: 'Undo', run: undo });
    },
    'move-up'(btn) {
      move(btn, -1);
    },
    'move-down'(btn) {
      move(btn, 1);
    },
    'toggle-section'(input) {
      const key = input.dataset.key;
      const hidden = new Set(settingsOf(state).hiddenSections);
      if (input.checked) hidden.delete(key);
      else hidden.add(key);
      commit(setPath(state, 'meta.resumeforge.hiddenSections', [...hidden]));
    },
    'section-up'(btn) {
      moveSection(btn.dataset.key, -1);
    },
    'section-down'(btn) {
      moveSection(btn.dataset.key, 1);
    },
  };

  function move(btn, delta) {
    const list = btn.dataset.list;
    const from = Number(btn.dataset.index);
    const to = from + delta;
    commit(updateList(state, list, (arr) => moveItem(arr, from, to)), { form: true });
    const action = btn.dataset.action;
    focusLater(`[data-action="${action}"][data-list="${list}"][data-index="${to}"]`);
    if (doc.activeElement === doc.body) focusLater(`[data-item="${list}.${to}"] [data-action="remove"]`);
  }

  function moveSection(key, delta) {
    const s = settingsOf(state);
    const from = s.sectionOrder.indexOf(key);
    const order = moveItem(s.sectionOrder, from, from + delta);
    commit(setPath(state, 'meta.resumeforge.sectionOrder', order), { form: true });
    focusLater(`[data-action="${delta < 0 ? 'section-up' : 'section-down'}"][data-key="${key}"]`);
    if (doc.activeElement === doc.body) focusLater(`[data-key="${key}"][data-action="toggle-section"]`);
  }

  function onEditClick(ev) {
    const target = ev.target.closest('[data-action]');
    if (!target || target.dataset.action === 'toggle-section') return;
    const fn = actions[target.dataset.action];
    if (fn) {
      ev.preventDefault();
      fn(target);
    }
  }

  function onEditChange(ev) {
    const target = ev.target;
    if (target.dataset && target.dataset.action === 'toggle-section') {
      actions['toggle-section'](target);
      return;
    }
    onFieldInput(ev);
  }

  function onPanelToggle(ev) {
    const panel = ev.target;
    if (!panel.dataset || !panel.dataset.panel) return;
    if (panel.open) openPanels.add(panel.dataset.panel);
    else openPanels.delete(panel.dataset.panel);
  }

  // ----- Toolbar actions -------------------------------------------------

  function undo() {
    if (historyTimer !== null) recordHistoryNow();
    const prev = history.undo();
    if (!prev) return;
    state = prev;
    saveNow();
    renderAll();
    toast('Undone.');
  }

  function redo() {
    const next = history.redo();
    if (!next) return;
    state = next;
    saveNow();
    renderAll();
    toast('Redone.');
  }

  function download(text, name, type) {
    const blob = new win.Blob([text], { type });
    const url = win.URL.createObjectURL(blob);
    const a = doc.createElement('a');
    a.href = url;
    a.download = name;
    a.hidden = true;
    doc.body.append(a);
    a.click();
    a.remove();
    win.setTimeout(() => win.URL.revokeObjectURL(url), 1000);
  }

  function newResume(force = false) {
    if (!force && !isBlank(state) && !win.confirm('Start a blank resume? You can undo this.')) return;
    const blank = emptyResume();
    blank.meta.resumeforge = normalizeSettings(settingsOf(state));
    replaceAll(blank, 'Started a blank resume.');
    focusLater('#f-basics-name');
  }

  function loadSample() {
    if (!isBlank(state) && !win.confirm('Replace your resume with the example? You can undo this.')) return;
    const sample = sampleResume();
    sample.meta.resumeforge = normalizeSettings(settingsOf(state));
    replaceAll(sample, 'Loaded the example resume.');
  }

  async function importFile(file) {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      toast('That file is too large to be a resume.');
      return;
    }
    try {
      const resume = parseImport(await file.text());
      replaceAll(resume, `Imported ${file.name}.`);
    } catch (err) {
      toast(`Could not import ${file.name}: ${err.message}`);
    }
  }

  async function copyText() {
    const text = toPlainText(state);
    try {
      await win.navigator.clipboard.writeText(text);
      toast('Copied as plain text. Paste it into any application form.');
    } catch {
      download(text, fileName(state.basics.name, 'txt'), 'text/plain');
      toast('Copying is blocked here, so the text was downloaded instead.');
    }
  }

  function printResume() {
    flush();
    const original = doc.title;
    if (state.basics.name) doc.title = `${state.basics.name} - Resume`;
    const restore = () => {
      doc.title = original;
      win.removeEventListener('afterprint', restore);
    };
    win.addEventListener('afterprint', restore);
    win.print();
  }

  const toolbar = {
    undo,
    redo,
    new: () => newResume(),
    sample: loadSample,
    import: () => els.fileInput.click(),
    'export-json': () => {
      download(exportJson(state), fileName(state.basics.name, 'json'), 'application/json');
      toast('Downloaded your resume as JSON. Import it here any time to keep editing.');
    },
    'export-md': () => {
      download(toMarkdown(state), fileName(state.basics.name, 'md'), 'text/markdown');
      toast('Downloaded your resume as Markdown.');
    },
    'copy-text': copyText,
    print: printResume,
  };

  function onToolbarClick(ev) {
    const btn = ev.target.closest('[data-command]');
    if (!btn) return;
    const fn = toolbar[btn.dataset.command];
    if (!fn) return;
    const menu = btn.closest('details');
    if (menu) menu.open = false;
    fn();
  }

  function isEditable(el) {
    return el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
  }

  function onKeydown(ev) {
    const mod = ev.ctrlKey || ev.metaKey;
    if (!mod) return;
    const key = ev.key.toLowerCase();
    if (key === 's') {
      ev.preventDefault();
      flush();
      toast('Your resume is saved automatically in this browser.');
      return;
    }
    if (isEditable(ev.target)) return; // Let text fields keep their own undo.
    if (key === 'z' && !ev.shiftKey) {
      ev.preventDefault();
      undo();
    } else if ((key === 'z' && ev.shiftKey) || key === 'y') {
      ev.preventDefault();
      redo();
    }
  }

  function setView(view) {
    doc.body.dataset.view = view;
    for (const btn of doc.querySelectorAll('[data-view]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.view === view));
    }
    if (view === 'preview') fitPreview();
  }

  /** Runs any pending save, history step and preview render right away. */
  function flush() {
    if (historyTimer !== null) recordHistoryNow();
    if (saveTimer !== null) saveNow();
    if (previewQueued) renderPreview();
  }

  // ----- Start -----------------------------------------------------------

  function start() {
    doc.querySelector('#resume-form').addEventListener('submit', (ev) => ev.preventDefault());
    els.editPane.addEventListener('input', onFieldInput);
    els.editPane.addEventListener('change', onEditChange);
    els.editPane.addEventListener('click', onEditClick);
    els.editPane.addEventListener('toggle', onPanelToggle, true);
    doc.querySelector('#toolbar').addEventListener('click', onToolbarClick);
    els.fileInput.addEventListener('change', () => {
      const file = els.fileInput.files && els.fileInput.files[0];
      importFile(file).finally(() => {
        els.fileInput.value = '';
      });
    });
    els.jd.addEventListener('input', renderJobMatch);
    for (const btn of doc.querySelectorAll('[data-view]')) {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    }
    doc.addEventListener('keydown', onKeydown);
    doc.addEventListener('dragover', (ev) => {
      if (ev.dataTransfer && [...ev.dataTransfer.types].includes('Files')) ev.preventDefault();
    });
    doc.addEventListener('drop', (ev) => {
      const file = ev.dataTransfer && ev.dataTransfer.files[0];
      if (!file) return;
      ev.preventDefault();
      importFile(file);
    });
    win.addEventListener('resize', fitPreview);
    win.addEventListener('beforeprint', flush);
    win.addEventListener('pagehide', flush);
    if (typeof win.ResizeObserver === 'function') {
      new win.ResizeObserver(() => fitPreview()).observe(els.previewPane);
    }

    setView('edit');
    renderAll();
    if (!store.available) {
      setStatus('Not saving: browser storage is off. Export a JSON file to keep your work.');
    } else if (firstVisit) {
      setStatus('Example resume. Your changes are saved in this browser.');
      toast('This is an example resume. Edit it, or start from a blank page.', { label: 'Start blank', run: () => newResume(true) });
    } else {
      setStatus('Loaded your saved resume');
    }
  }

  start();

  return {
    get state() {
      return state;
    },
    flush,
    undo,
    redo,
    importFile,
    commit,
    toolbar,
  };
}
