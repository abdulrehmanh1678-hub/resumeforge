import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml, formatDate, formatRange, isRangeReversed, safeUrl, displayUrl, isEmail, telHref,
  splitLines, splitList, joinLocation, fileName, wordCount,
} from '../js/format.js';

test('escapeHtml escapes every HTML special character', () => {
  assert.equal(escapeHtml(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(escapeHtml(null), '');
});

test('formatDate handles years, months and invalid input', () => {
  assert.equal(formatDate('2023-01'), 'Jan 2023');
  assert.equal(formatDate('2023-12-31'), 'Dec 2023');
  assert.equal(formatDate('2023'), '2023');
  assert.equal(formatDate(''), '');
  assert.equal(formatDate('soon'), '');
});

test('formatRange covers ongoing, single and same-month ranges', () => {
  assert.equal(formatRange('2020-01', '2021-06'), 'Jan 2020 – Jun 2021');
  assert.equal(formatRange('2020-01', ''), 'Jan 2020 – Present');
  assert.equal(formatRange('2020-01', '', 'Now'), 'Jan 2020 – Now');
  assert.equal(formatRange('', '2021-06'), 'Jun 2021');
  assert.equal(formatRange('2021-06', '2021-06'), 'Jun 2021');
  assert.equal(formatRange('', ''), '');
});

test('isRangeReversed compares partial dates', () => {
  assert.equal(isRangeReversed('2021-05', '2020-01'), true);
  assert.equal(isRangeReversed('2021', '2021-03'), false);
  assert.equal(isRangeReversed('2021-03', '2021'), true);
  assert.equal(isRangeReversed('2021-03', ''), false);
});

test('safeUrl allows web links, adds https to bare domains and blocks scripts', () => {
  assert.equal(safeUrl('https://example.com/me'), 'https://example.com/me');
  assert.equal(safeUrl('example.com'), 'https://example.com');
  assert.equal(safeUrl('github.com/someone'), 'https://github.com/someone');
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('JaVaScRiPt:alert(1)'), '');
  assert.equal(safeUrl('data:text/html,hi'), '');
  assert.equal(safeUrl('not a url'), '');
  assert.equal(safeUrl('me@example.com'), '');
  assert.equal(safeUrl(''), '');
});

test('displayUrl strips scheme, www and trailing slash', () => {
  assert.equal(displayUrl('https://www.example.com/me/'), 'example.com/me');
  assert.equal(displayUrl('example.com'), 'example.com');
});

test('isEmail and telHref validate contact details', () => {
  assert.equal(isEmail('a.b@example.co'), true);
  assert.equal(isEmail('a@b'), false);
  assert.equal(isEmail('a b@example.com'), false);
  assert.equal(telHref('+1 (555) 010-0000'), 'tel:+15550100000');
  assert.equal(telHref('123'), '');
});

test('splitLines removes bullet markers and blank lines', () => {
  assert.deepEqual(splitLines('- one\n\n• two\r\n3. three\n  * four  \n'), ['one', 'two', 'three', 'four']);
  assert.deepEqual(splitLines('-5% costs'), ['-5% costs']);
});

test('splitList splits on commas, semicolons and new lines', () => {
  assert.deepEqual(splitList('Python, SQL;Docker\n Git ,,'), ['Python', 'SQL', 'Docker', 'Git']);
});

test('joinLocation, fileName and wordCount', () => {
  assert.equal(joinLocation({ city: 'Lahore', region: 'Pakistan' }), 'Lahore, Pakistan');
  assert.equal(joinLocation({ city: '', region: 'Remote' }), 'Remote');
  assert.equal(joinLocation(null), '');
  assert.equal(fileName('José  O’Brien!', 'json'), 'jose-o-brien-resume.json');
  assert.equal(fileName('', 'pdf'), 'my-resume.pdf');
  assert.equal(wordCount('  two   words '), 2);
  assert.equal(wordCount(''), 0);
});
