import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, memoryStorage } from './helpers/dom.js';
import { STORAGE_KEY } from '../js/store.js';
import { emptyResume } from '../js/model.js';
import { exportJson } from '../js/io.js';
import { sampleResume } from '../js/sample.js';

function blankStorage() {
  return memoryStorage({ [STORAGE_KEY]: JSON.stringify(emptyResume()) });
}

test('first visit shows the example resume and offers a blank start', () => {
  const { $, app, click } = setup();
  assert.equal($('#page h1').textContent, 'Sara Malik');
  assert.match($('#toast').textContent, /example resume/);
  assert.match($('#save-status').textContent, /Example resume/);
  click($('#toast button'));
  assert.equal(app.state.basics.name, '');
  assert.match($('#page').textContent, /Start with your name/);
});

test('saved resume is loaded on return', () => {
  const storage = memoryStorage({ [STORAGE_KEY]: exportJson(sampleResume()) });
  const { $, app } = setup({ storage });
  assert.equal(app.state.basics.label, 'Full-Stack Developer');
  assert.equal($('#save-status').textContent, 'Loaded your saved resume');
  assert.equal($('#toast').hidden, true);
});

test('typing updates the preview and is saved', () => {
  const storage = blankStorage();
  const { $, type } = setup({ storage });
  type('#f-basics-name', 'Ayesha Khan');
  type('#f-basics-email', 'ayesha@example.com');
  type('#f-basics-summary', 'Backend developer who likes clean APIs.');
  assert.equal($('#page h1').textContent, 'Ayesha Khan');
  assert.equal($('#page .contact a').getAttribute('href'), 'mailto:ayesha@example.com');
  assert.equal($('[data-counter="basics.summary"]').textContent, '6 words');
  const saved = JSON.parse(storage.getItem(STORAGE_KEY));
  assert.equal(saved.basics.name, 'Ayesha Khan');
  assert.equal($('#save-status').textContent, 'Saved in this browser');
});

test('add, fill, reorder and remove experience entries', () => {
  const { $, $$, app, type, click, document } = setup({ storage: blankStorage() });
  click('[data-action="add"][data-list="work"]');
  assert.equal(app.state.work.length, 1);
  assert.ok($('[data-panel="work"]').open, 'panel opens');
  assert.equal(document.activeElement.id, 'f-work-0-position', 'focus moves to the new entry');

  type('#f-work-0-position', 'Developer');
  type('#f-work-0-name', 'First Co');
  type('#f-work-0-highlights', '- Built a thing\n\n- Cut costs by 10%');
  assert.deepEqual(app.state.work[0].highlights, ['Built a thing', 'Cut costs by 10%']);
  assert.equal($('[data-legend="work.0"]').textContent, 'Experience 1: Developer at First Co');

  click('[data-action="add"][data-list="work"]');
  type('#f-work-1-position', 'Intern');
  assert.equal($$('#page .section-work .entry').length, 2);

  click('[data-action="move-up"][data-list="work"][data-index="1"]');
  assert.deepEqual(app.state.work.map((w) => w.position), ['Intern', 'Developer']);
  assert.equal($('#f-work-0-position').value, 'Intern');
  assert.equal($('[data-action="move-up"][data-index="0"][data-list="work"]').disabled, true);

  click('[data-action="remove"][data-list="work"][data-index="0"]');
  assert.deepEqual(app.state.work.map((w) => w.position), ['Developer']);
  assert.match($('#toast').textContent, /Removed Experience 1: Intern/);
  click($('#toast button'));
  assert.equal(app.state.work.length, 2, 'undo from the toast brings it back');
});

test('comma lists and dates are stored in the right shape', () => {
  const { app, type, click } = setup({ storage: blankStorage() });
  click('[data-action="add"][data-list="skills"]');
  type('#f-skills-0-keywords', 'Python, SQL ,  Docker,');
  assert.deepEqual(app.state.skills[0].keywords, ['Python', 'SQL', 'Docker']);
  click('[data-action="add"][data-list="education"]');
  type('#f-education-0-endDate', '2027-06');
  assert.equal(app.state.education[0].endDate, '2027-06');
});

test('profile links can be added', () => {
  const { $, app, type, click } = setup({ storage: blankStorage() });
  type('#f-basics-name', 'Name');
  click('[data-action="add"][data-list="basics.profiles"]');
  type('#f-basics-profiles-0-url', 'github.com/someone');
  assert.equal(app.state.basics.profiles.length, 1);
  assert.equal($('#page .contact a').getAttribute('href'), 'https://github.com/someone');
});

test('undo and redo with buttons and keyboard', () => {
  const { $, app, type, click, window, document } = setup({ storage: blankStorage() });
  assert.equal($('#btn-undo').disabled, true);
  type('#f-basics-name', 'One');
  type('#f-basics-name', 'Two');
  assert.equal($('#btn-undo').disabled, false);
  click('#btn-undo');
  assert.equal(app.state.basics.name, 'One');
  assert.equal($('#f-basics-name').value, 'One', 'form follows undo');
  click('#btn-redo');
  assert.equal(app.state.basics.name, 'Two');

  document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  assert.equal(app.state.basics.name, 'One');
  document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true }));
  assert.equal(app.state.basics.name, 'Two');

  // Inside a text field the browser's own undo is left alone.
  $('#f-basics-name').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  assert.equal(app.state.basics.name, 'Two');
});

test('typing quickly is grouped into one undo step', async () => {
  const { $, app, window } = setup({ storage: blankStorage() });
  const input = $('#f-basics-name');
  for (const v of ['A', 'Al', 'Ali']) {
    input.value = v;
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  }
  input.dispatchEvent(new window.Event('change', { bubbles: true }));
  app.undo();
  assert.equal(app.state.basics.name, '');
});

test('design settings change template, colour, paper size and sections', () => {
  const { $, app, click, type, window } = setup();
  const modern = $('input[name="template"][value="modern"]');
  modern.checked = true;
  modern.dispatchEvent(new window.Event('change', { bubbles: true }));
  app.flush();
  assert.match($('#page article').className, /tpl-modern/);

  type('#f-accent', '#aa3300');
  assert.equal($('#page').style.getPropertyValue('--accent'), '#aa3300');

  const size = $('#f-page-size');
  size.value = 'Letter';
  size.dispatchEvent(new window.Event('change', { bubbles: true }));
  app.flush();
  assert.equal($('#page').className, 'page size-letter');

  const projects = $('[data-action="toggle-section"][data-key="projects"]');
  projects.checked = false;
  projects.dispatchEvent(new window.Event('change', { bubbles: true }));
  app.flush();
  assert.equal($('#page .section-projects'), null);

  click('[data-action="section-up"][data-key="skills"]');
  assert.deepEqual(app.state.meta.resumeforge.sectionOrder.slice(3, 5), ['skills', 'education']);
});

test('resume check and job match update live', () => {
  const { $, type, window } = setup({ storage: blankStorage() });
  assert.match($('#checks').textContent, /Add your full name/);
  type('#f-basics-name', 'Test Person');
  assert.doesNotMatch($('#checks').textContent, /Add your full name/);
  assert.ok($('.score-ring').style.getPropertyValue('--score'));

  const jd = $('#job-description');
  jd.value = 'Looking for Kubernetes and Terraform skills.';
  jd.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.match($('#match').textContent, /kubernetes/);
  assert.match($('#match').textContent, /Missing/);
});

test('export JSON, Markdown and plain text', async () => {
  const { $, click, downloads, window } = setup();
  click('[data-command="export-json"]');
  assert.equal(downloads.at(-1).fileName, 'sara-malik-resume.json');
  assert.equal(JSON.parse(await downloads.at(-1).text()).basics.name, 'Sara Malik');

  click('[data-command="export-md"]');
  assert.equal(downloads.at(-1).fileName, 'sara-malik-resume.md');

  let copied = '';
  Object.defineProperty(window.navigator, 'clipboard', { value: { writeText: async (t) => { copied = t; } }, configurable: true });
  click('[data-command="copy-text"]');
  await new Promise((r) => setTimeout(r, 0));
  assert.match(copied, /^SARA MALIK/);
  assert.match($('#toast').textContent, /Copied/);

  Object.defineProperty(window.navigator, 'clipboard', { value: { writeText: async () => { throw new Error('denied'); } }, configurable: true });
  click('[data-command="copy-text"]');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(downloads.at(-1).fileName, 'sara-malik-resume.txt');
});

test('import replaces the resume and reports bad files', async () => {
  const { $, app, window } = setup();
  const good = new window.File([JSON.stringify({ basics: { name: 'Imported Person' }, work: [] })], 'me.json', { type: 'application/json' });
  await app.importFile(good);
  app.flush();
  assert.equal(app.state.basics.name, 'Imported Person');
  assert.equal($('#f-basics-name').value, 'Imported Person');
  assert.match($('#toast').textContent, /Imported me\.json/);

  const bad = new window.File(['not json'], 'bad.json');
  await app.importFile(bad);
  assert.match($('#toast').textContent, /Could not import bad\.json: The file is not valid JSON/);
  assert.equal(app.state.basics.name, 'Imported Person');

  app.undo();
  assert.equal(app.state.basics.name, 'Sara Malik', 'import can be undone');
});

test('new and example resumes ask before replacing work', () => {
  let asked = 0;
  let answer = false;
  const { app, click } = setup({ confirm: () => { asked++; return answer; } });
  click('[data-command="new"]');
  assert.equal(asked, 1);
  assert.equal(app.state.basics.name, 'Sara Malik', 'cancel keeps the resume');
  answer = true;
  app.state.meta.resumeforge.template = 'compact';
  click('[data-command="new"]');
  assert.equal(app.state.basics.name, '');
  click('[data-command="sample"]');
  assert.equal(asked, 2, 'no question when the resume is blank');
  assert.equal(app.state.basics.name, 'Sara Malik');
});

test('print uses the person\'s name as the PDF title and restores it', () => {
  const { click, window, document } = setup();
  const before = document.title;
  click('[data-command="print"]');
  assert.equal(window.printed, 1);
  assert.equal(document.title, 'Sara Malik - Resume');
  window.dispatchEvent(new window.Event('afterprint'));
  assert.equal(document.title, before);
});

test('view tabs switch panes for small screens', () => {
  const { $, click, document } = setup();
  click('[data-view="preview"]');
  assert.equal(document.body.dataset.view, 'preview');
  assert.equal($('[data-view="preview"]').getAttribute('aria-pressed'), 'true');
  assert.equal($('[data-view="edit"]').getAttribute('aria-pressed'), 'false');
});

test('works when browser storage is turned off', () => {
  const { $, type } = setup({ storage: null });
  assert.match($('#save-status').textContent, /storage is off/);
  type('#f-basics-name', 'Still Works');
  assert.equal($('#page h1').textContent, 'Still Works');
  assert.match($('#save-status').textContent, /Not saved/);
});

test('pressing Enter in a field does not submit the form', () => {
  const { $, window } = setup();
  const ev = new window.Event('submit', { bubbles: true, cancelable: true });
  $('#resume-form').dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true);
});
