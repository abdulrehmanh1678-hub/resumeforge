import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyResume, emptyItem, normalizeResume, normalizeSettings, isBlank, visibleSections,
  SECTION_KEYS, ITEM_FIELDS, DEFAULT_ACCENT,
} from '../js/model.js';
import { sampleResume } from '../js/sample.js';

test('emptyResume is blank and already normalized', () => {
  const r = emptyResume();
  assert.equal(isBlank(r), true);
  assert.deepEqual(normalizeResume(r), r);
});

test('emptyItem has every field of its section', () => {
  for (const section of Object.keys(ITEM_FIELDS)) {
    const item = emptyItem(section);
    assert.deepEqual(Object.keys(item), Object.keys(ITEM_FIELDS[section]));
  }
  assert.throws(() => emptyItem('nope'), /Unknown section/);
});

test('normalizeResume rejects non-objects', () => {
  for (const bad of [null, 1, 'x', [], undefined]) {
    assert.throws(() => normalizeResume(bad), TypeError);
  }
});

test('normalizeResume coerces types and drops unknown fields', () => {
  const r = normalizeResume({
    basics: { name: 42, email: { evil: true }, extra: 'drop me', location: 'not an object' },
    work: [{ name: 'Acme', position: 'Dev', highlights: ['  one ', '', 7, null, 'two'], startDate: '2020-13', endDate: '2021-02', bogus: 1 }, 'junk', null],
    skills: 'not a list',
  });
  assert.equal(r.basics.name, '42');
  assert.equal(r.basics.email, '');
  assert.equal(r.basics.extra, undefined);
  assert.deepEqual(r.basics.location, { city: '', region: '' });
  assert.equal(r.work.length, 1);
  assert.deepEqual(r.work[0].highlights, ['one', '7', 'two']);
  assert.equal(r.work[0].startDate, '', 'invalid month is dropped');
  assert.equal(r.work[0].endDate, '2021-02');
  assert.equal(r.work[0].bogus, undefined);
  assert.deepEqual(r.skills, []);
});

test('normalizeResume accepts standard JSON Resume files, including older field names', () => {
  const r = normalizeResume({
    basics: { name: 'A', website: 'https://a.example', location: { city: 'Lahore', countryCode: 'PK' } },
    work: [{ company: 'Old Co', website: 'https://old.example', position: 'Dev', startDate: '2019' }],
  });
  assert.equal(r.basics.url, 'https://a.example');
  assert.deepEqual(r.basics.location, { city: 'Lahore', region: 'PK' });
  assert.equal(r.work[0].name, 'Old Co');
  assert.equal(r.work[0].url, 'https://old.example');
  assert.equal(r.work[0].startDate, '2019');
});

test('normalizeResume caps long strings and long lists', () => {
  const r = normalizeResume({
    basics: { name: 'x'.repeat(10000) },
    skills: Array.from({ length: 500 }, () => ({ name: 's' })),
  });
  assert.equal(r.basics.name.length, 5000);
  assert.equal(r.skills.length, 100);
});

test('normalizeSettings fills defaults and repairs section order', () => {
  assert.equal(normalizeSettings(null).accent, DEFAULT_ACCENT);
  const s = normalizeSettings({
    template: 'modern', accent: '#ABCDEF', pageSize: 'Letter',
    sectionOrder: ['skills', 'skills', 'nope', 'work'], hiddenSections: ['languages', 'bad'],
  });
  assert.equal(s.template, 'modern');
  assert.equal(s.accent, '#abcdef');
  assert.equal(s.pageSize, 'Letter');
  assert.deepEqual(s.sectionOrder.slice(0, 2), ['skills', 'work']);
  assert.deepEqual([...s.sectionOrder].sort(), [...SECTION_KEYS].sort());
  assert.deepEqual(s.hiddenSections, ['languages']);
  const bad = normalizeSettings({ template: 'fancy', accent: 'red', pageSize: 'A3' });
  assert.equal(bad.template, 'classic');
  assert.equal(bad.accent, DEFAULT_ACCENT);
  assert.equal(bad.pageSize, 'A4');
});

test('visibleSections follows order and hides hidden sections', () => {
  const r = emptyResume();
  r.meta.resumeforge.sectionOrder = ['education', ...SECTION_KEYS.filter((k) => k !== 'education')];
  r.meta.resumeforge.hiddenSections = ['summary'];
  const v = visibleSections(r);
  assert.equal(v[0], 'education');
  assert.equal(v.includes('summary'), false);
});

test('isBlank ignores settings but notices any content', () => {
  const r = emptyResume();
  r.meta.resumeforge.template = 'modern';
  assert.equal(isBlank(r), true);
  r.languages.push({ language: 'English', fluency: '' });
  assert.equal(isBlank(r), false);
});

test('the sample resume is valid and complete', () => {
  const s = sampleResume();
  assert.deepEqual(normalizeResume(s), s);
  for (const key of ['work', 'projects', 'education', 'skills', 'certificates', 'languages']) {
    assert.ok(s[key].length > 0, `${key} has content`);
  }
  assert.match(s.basics.email, /@example\.com$/);
});
