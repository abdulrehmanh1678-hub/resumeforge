import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, STORAGE_KEY } from '../js/store.js';
import { createHistory } from '../js/history.js';
import { exportJson, parseImport, MAX_IMPORT_BYTES } from '../js/io.js';
import { emptyResume } from '../js/model.js';
import { sampleResume } from '../js/sample.js';
import { memoryStorage } from './helpers/dom.js';

test('store saves and loads a resume', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  assert.equal(store.load(), null);
  assert.deepEqual(store.save(sampleResume()), { ok: true });
  assert.deepEqual(store.load(), sampleResume());
  store.clear();
  assert.equal(store.load(), null);
});

test('store keeps a copy of unreadable data and returns null', () => {
  const storage = memoryStorage({ [STORAGE_KEY]: '{broken' });
  assert.equal(createStore(storage).load(), null);
  assert.equal(storage.getItem(`${STORAGE_KEY}:corrupt`), '{broken');
});

test('store reports a full quota and missing storage', () => {
  const full = {
    getItem: () => null,
    setItem: () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; },
    removeItem: () => {},
  };
  assert.deepEqual(createStore(full).save(emptyResume()), { ok: false, reason: 'quota' });
  const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } };
  const s = createStore(broken);
  assert.equal(s.load(), null);
  assert.deepEqual(s.save(emptyResume()), { ok: false, reason: 'error' });
  assert.doesNotThrow(() => s.clear());
  const none = createStore(null);
  assert.equal(none.available, false);
  assert.equal(none.load(), null);
  assert.deepEqual(none.save(emptyResume()), { ok: false, reason: 'unavailable' });
});

test('history undoes and redoes, skipping no-op pushes', () => {
  const h = createHistory({ n: 0 });
  assert.equal(h.canUndo, false);
  assert.equal(h.push({ n: 0 }), false);
  h.push({ n: 1 });
  h.push({ n: 2 });
  assert.deepEqual(h.undo(), { n: 1 });
  assert.deepEqual(h.undo(), { n: 0 });
  assert.equal(h.undo(), null);
  assert.deepEqual(h.redo(), { n: 1 });
  h.push({ n: 5 });
  assert.equal(h.canRedo, false, 'a new change clears redo');
  assert.equal(h.redo(), null);
});

test('history snapshots cannot be changed through the live object', () => {
  const state = { list: [1] };
  const h = createHistory(state);
  state.list.push(2);
  h.push(state);
  assert.deepEqual(h.undo(), { list: [1] });
});

test('history is capped and can be reset', () => {
  const h = createHistory(0, { limit: 3 });
  for (let i = 1; i <= 10; i++) h.push(i);
  assert.equal(h.size, 3);
  h.reset(42);
  assert.equal(h.canUndo, false);
});

test('exported JSON can be imported back unchanged', () => {
  const text = exportJson(sampleResume(), new Date('2026-01-02T03:04:05Z'));
  const doc = JSON.parse(text);
  assert.match(doc.$schema, /jsonresume/);
  assert.equal(doc.meta.lastModified, '2026-01-02T03:04:05.000Z');
  assert.deepEqual(parseImport(text), sampleResume());
});

test('parseImport explains what is wrong with a bad file', () => {
  assert.throws(() => parseImport(''), /empty/);
  assert.throws(() => parseImport('{nope'), /not valid JSON/);
  assert.throws(() => parseImport('[1,2]'), /does not look like a resume/);
  assert.throws(() => parseImport('{"hello":1}'), /JSON Resume/);
  assert.throws(() => parseImport(' '.repeat(MAX_IMPORT_BYTES + 1) + '{}'), /too large/);
});

test('parseImport accepts a byte order mark and a minimal JSON Resume file', () => {
  const r = parseImport('\uFEFF{"basics":{"name":"Ali"}}');
  assert.equal(r.basics.name, 'Ali');
  assert.equal(r.meta.resumeforge.template, 'classic');
});
