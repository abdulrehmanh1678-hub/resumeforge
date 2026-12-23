import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderResume, renderSection, toPlainText, toMarkdown } from '../js/render.js';
import { emptyResume, normalizeResume, SECTION_KEYS } from '../js/model.js';
import { sampleResume } from '../js/sample.js';

const parse = (html) => new JSDOM(`<body>${html}</body>`).window.document;

test('blank resume shows a friendly placeholder', () => {
  const html = renderResume(emptyResume());
  assert.match(html, /is-empty/);
  assert.match(html, /Start with your name/);
});

test('template is reflected in the article class', () => {
  const r = sampleResume();
  r.meta.resumeforge.template = 'compact';
  assert.match(renderResume(r), /class="resume tpl-compact"/);
});

test('sample renders every section with standard headings in order', () => {
  const doc = parse(renderResume(sampleResume()));
  const headings = [...doc.querySelectorAll('h2')].map((h) => h.textContent);
  assert.deepEqual(headings, ['Summary', 'Experience', 'Projects', 'Education', 'Skills', 'Certifications', 'Languages']);
  assert.equal(doc.querySelector('h1').textContent, 'Sara Malik');
  assert.equal(doc.querySelectorAll('.section-work .entry').length, 2);
  assert.equal(doc.querySelectorAll('.section-work li').length, 6);
  assert.match(doc.querySelector('.section-work .entry-dates').textContent, /Mar 2023 – Present/);
});

test('contact line links email, phone, website and profiles safely', () => {
  const doc = parse(renderResume(sampleResume()));
  const hrefs = [...doc.querySelectorAll('.contact a')].map((a) => a.getAttribute('href'));
  assert.deepEqual(hrefs, [
    'mailto:sara.malik@example.com',
    'tel:+15550100',
    'https://example.com',
    'https://github.com/saramalik-dev',
    'https://www.linkedin.com/in/sara-malik-dev',
  ]);
});

test('user text is escaped and dangerous links are not rendered', () => {
  const r = normalizeResume({
    basics: {
      name: '<img src=x onerror=alert(1)>',
      url: 'javascript:alert(1)',
      email: 'not-an-email"><script>',
      profiles: [{ network: 'Site', username: 'me', url: 'data:text/html,<b>' }],
    },
    work: [{ name: 'Acme', position: '<b>Boss</b>', highlights: ['<script>alert(1)</script>'], url: 'vbscript:x' }],
  });
  const html = renderResume(r);
  const doc = parse(html);
  assert.equal(doc.querySelector('img'), null);
  assert.equal(doc.querySelector('script'), null);
  assert.equal(doc.querySelector('.entry-title b'), null);
  for (const a of doc.querySelectorAll('a')) {
    assert.match(a.getAttribute('href'), /^(https?:|mailto:|tel:)/);
  }
  assert.match(doc.querySelector('h1').textContent, /<img/);
  assert.match(doc.querySelector('.contact').textContent, /Site: me/);
});

test('hidden sections and section order are respected', () => {
  const r = sampleResume();
  r.meta.resumeforge.sectionOrder = ['skills', ...SECTION_KEYS.filter((k) => k !== 'skills')];
  r.meta.resumeforge.hiddenSections = ['projects', 'languages'];
  const headings = [...parse(renderResume(r)).querySelectorAll('h2')].map((h) => h.textContent);
  assert.equal(headings[0], 'Skills');
  assert.equal(headings.includes('Projects'), false);
  assert.equal(headings.includes('Languages'), false);
});

test('empty sections are left out', () => {
  const r = emptyResume();
  r.basics.name = 'Only Name';
  r.skills.push({ name: '', level: '', keywords: [] });
  const doc = parse(renderResume(r));
  assert.equal(doc.querySelectorAll('section').length, 0);
  assert.equal(renderSection(r, 'skills'), '');
});

test('work entry without a title falls back to the company name', () => {
  const r = emptyResume();
  r.work.push({ name: 'Acme', position: '', location: '', url: '', startDate: '2020', endDate: '2021', summary: '', highlights: [] });
  const doc = parse(renderResume(r));
  assert.equal(doc.querySelector('.entry-title').textContent, 'Acme');
  assert.equal(doc.querySelector('.entry-sub'), null);
});

test('education shows degree first and courses', () => {
  const doc = parse(renderSection(sampleResume(), 'education'));
  assert.equal(doc.querySelector('.entry-title').textContent, 'BSc, Computer Science');
  assert.match(doc.body.textContent, /Courses: Data Structures/);
});

test('plain text export is in reading order with upper-case headings', () => {
  const text = toPlainText(sampleResume());
  assert.ok(text.startsWith('SARA MALIK\nFull-Stack Developer\n'));
  const order = ['SUMMARY', 'EXPERIENCE', 'PROJECTS', 'EDUCATION', 'SKILLS', 'CERTIFICATIONS', 'LANGUAGES']
    .map((h) => text.indexOf(`\n${h}\n`));
  assert.ok(order.every((i, n) => i > 0 && (n === 0 || i > order[n - 1])), 'headings in order');
  assert.match(text, /• Rebuilt the shipment tracking dashboard/);
  assert.match(text, /Tech: TypeScript, React/);
  assert.ok(!text.includes('<'), 'no HTML in plain text');
});

test('markdown export uses headings, bullets and links', () => {
  const md = toMarkdown(sampleResume());
  assert.ok(md.startsWith('# Sara Malik\n\n**Full-Stack Developer**'));
  assert.match(md, /^## Experience$/m);
  assert.match(md, /^### Software Engineer — Northwind Logistics$/m);
  assert.match(md, /^- Designed a REST API/m);
  assert.match(md, /### \[BudgetBee\]\(https:\/\/example\.com\/budgetbee\)/);
  assert.match(md, /- \*\*Languages:\*\* TypeScript/);
});

test('text exports of a blank resume are empty', () => {
  assert.equal(toPlainText(emptyResume()), '\n');
  assert.equal(toMarkdown(emptyResume()), '\n');
});
