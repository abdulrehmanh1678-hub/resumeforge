// Structural accessibility checks on the rendered app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers/dom.js';
import { renderEditor, renderDesign } from '../js/editor.js';
import { renderResume } from '../js/render.js';
import { renderChecks, renderMatch } from '../js/insights.js';
import { analyzeResume, matchJobDescription } from '../js/ats.js';

function openEverything(env) {
  // Add one item to every list so every kind of field is rendered.
  for (const list of ['basics.profiles', 'work', 'projects', 'education', 'skills', 'certificates', 'languages']) {
    env.click(`[data-action="add"][data-list="${list}"]`);
  }
}

test('every form control has a label', () => {
  const env = setup();
  openEverything(env);
  const { $$, document } = env;
  const controls = $$('input:not([type="hidden"]), textarea, select');
  assert.ok(controls.length > 80, `found ${controls.length} controls`);
  for (const el of controls) {
    const labelled = (el.id && document.querySelector(`label[for="${el.id}"]`))
      || el.closest('label')
      || el.getAttribute('aria-label')
      || el.hidden;
    assert.ok(labelled, `control without label: ${el.outerHTML.slice(0, 120)}`);
  }
});

test('ids are unique', () => {
  const env = setup();
  openEverything(env);
  const ids = env.$$('[id]').map((el) => el.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dupes, []);
});

test('every button has an accessible name and a type', () => {
  const env = setup();
  openEverything(env);
  for (const btn of env.$$('button')) {
    const name = (btn.getAttribute('aria-label') || btn.textContent).trim();
    assert.ok(name, `button without a name: ${btn.outerHTML}`);
    assert.equal(btn.getAttribute('type'), 'button', `button should not submit: ${btn.outerHTML.slice(0, 80)}`);
  }
});

test('item buttons say which item they act on', () => {
  const env = setup();
  const btn = env.$('[data-action="remove"][data-list="work"][data-index="0"]');
  assert.equal(btn.getAttribute('aria-label'), 'Remove: Experience 1: Software Engineer at Northwind Logistics');
});

test('section counts read as English', () => {
  const env = setup();
  const labels = env.$$('.count').map((el) => el.getAttribute('aria-label'));
  assert.ok(labels.includes('1 item') && labels.includes('2 items'), labels.join(', '));
  assert.ok(!labels.includes('1 items'));
});

test('hints are linked to their fields', () => {
  const env = setup();
  for (const el of env.$$('[aria-describedby]')) {
    for (const id of el.getAttribute('aria-describedby').split(/\s+/)) {
      assert.ok(env.document.getElementById(id), `missing description ${id}`);
    }
  }
});

test('page has a language, a title, landmarks and one top-level heading in the preview', () => {
  const { document, $$ } = setup();
  assert.equal(document.documentElement.lang, 'en');
  assert.ok(document.title.length > 0);
  assert.ok(document.querySelector('main'));
  assert.ok(document.querySelector('header'));
  assert.equal($$('#page h1').length, 1);
  assert.ok(document.querySelector('.skip-link[href="#pane-edit"]'));
  assert.equal(document.querySelector('#save-status').getAttribute('aria-live'), 'polite');
});

test('page sets a strict content security policy', () => {
  const { document } = setup();
  const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  assert.match(csp, /script-src 'self'/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
});

test('rendered HTML has no inline style attributes (the CSP would block them)', () => {
  const env = setup();
  openEverything(env);
  const r = env.app.state;
  // Styles set from script through the CSSOM are allowed, so check the markup
  // the renderers produce rather than the live DOM.
  const html = renderEditor(r, new Set(['basics', 'work'])) + renderDesign(r) + renderResume(r)
    + renderChecks(analyzeResume(r)) + renderMatch(matchJobDescription(r, 'python sql'));
  assert.doesNotMatch(html, /\sstyle="/);
});
