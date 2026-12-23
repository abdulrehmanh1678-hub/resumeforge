import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeResume, extractKeywords, matchJobDescription, tokenize, ACTION_VERBS } from '../js/ats.js';
import { emptyResume } from '../js/model.js';
import { sampleResume } from '../js/sample.js';

const byId = (result) => Object.fromEntries(result.checks.map((c) => [c.id, c]));

test('blank resume scores low with clear fixes', () => {
  const result = analyzeResume(emptyResume());
  const c = byId(result);
  assert.ok(result.score < 40, `score ${result.score}`);
  assert.equal(c.name.level, 'fail');
  assert.equal(c.email.level, 'fail');
  assert.equal(c.experience.level, 'fail');
  assert.equal(c.skills.level, 'warn');
  assert.equal(c.bullets, undefined, 'bullet checks need experience first');
});

test('sample resume scores high and flags the first-person summary', () => {
  const result = analyzeResume(sampleResume());
  const c = byId(result);
  assert.ok(result.score >= 90, `score ${result.score}`);
  assert.equal(c['action-verbs'].level, 'pass');
  assert.equal(c.metrics.level, 'pass');
  assert.equal(c.pronouns.level, 'warn');
});

test('score is always between 0 and 100', () => {
  for (const r of [emptyResume(), sampleResume()]) {
    const { score } = analyzeResume(r);
    assert.ok(score >= 0 && score <= 100);
  }
});

test('weak phrases, missing verbs and missing numbers are reported', () => {
  const r = sampleResume();
  r.work[0].highlights = ['Responsible for the website', 'worked on bugs', 'the team liked my code'];
  r.work[1].highlights = [];
  r.projects[0].highlights = [];
  const c = byId(analyzeResume(r));
  assert.equal(c['action-verbs'].level, 'warn');
  assert.match(c['action-verbs'].message, /0%/);
  assert.equal(c.metrics.level, 'warn');
  assert.equal(c['weak-phrases'].level, 'warn');
  assert.match(c['weak-phrases'].message, /responsible for/);
  assert.equal(c.pronouns.level, 'warn');
});

test('invalid email, reversed dates, long bullets and incomplete jobs are reported', () => {
  const r = sampleResume();
  r.basics.email = 'sara@';
  r.work[1].startDate = '2023-05';
  r.work[1].endDate = '2022-01';
  r.work[0].highlights.push(`Built ${'a very long sentence '.repeat(12)}`);
  r.work.push({ name: '', position: 'Intern', location: '', url: '', startDate: '', endDate: '', summary: '', highlights: [] });
  const c = byId(analyzeResume(r));
  assert.equal(c.email.level, 'fail');
  assert.match(c.email.message, /incomplete/);
  assert.equal(c.dates.level, 'fail');
  assert.equal(c['bullet-length'].level, 'warn');
  assert.equal(c['work-details'].level, 'warn');
  assert.match(c['work-details'].message, /1 experience entry/);
});

test('long summaries and very long resumes get a length warning', () => {
  const r = sampleResume();
  r.basics.summary = 'word '.repeat(120);
  r.work[0].highlights = Array.from({ length: 60 }, (_, i) => `Built feature number ${i} for a large customer base across many regions`);
  const c = byId(analyzeResume(r));
  assert.equal(c.summary.level, 'warn');
  assert.equal(c.length.level, 'warn');
  assert.match(c.length.message, /two pages/);
});

test('action verb list is lower case and includes common verbs', () => {
  for (const v of ['led', 'built', 'reduced', 'designed']) assert.ok(ACTION_VERBS.has(v));
  for (const v of ACTION_VERBS) assert.equal(v, v.toLowerCase());
});

test('tokenize keeps technical terms intact', () => {
  assert.deepEqual(tokenize('C++, C#, Node.js and CI/CD.'), ['c++', 'c#', 'node.js', 'and', 'ci/cd']);
});

test('extractKeywords ranks by frequency and drops filler words', () => {
  const k = extractKeywords('We are hiring. Python, Python and SQL. Strong experience with Python and Docker. 5 years.');
  assert.equal(k[0], 'python');
  assert.ok(k.includes('sql') && k.includes('docker'));
  for (const filler of ['we', 'are', 'hiring', 'strong', 'experience', 'years', '5']) {
    assert.equal(k.includes(filler), false, filler);
  }
  assert.equal(extractKeywords('one two three four', 2).length, 2);
});

test('matchJobDescription finds matched and missing terms with whole-word matching', () => {
  const jd = 'Frontend role: React, TypeScript, GraphQL, Kubernetes. Java is a plus. Node.js and AWS.';
  const m = matchJobDescription(sampleResume(), jd);
  for (const t of ['react', 'typescript', 'node.js', 'aws']) assert.ok(m.matched.includes(t), t);
  for (const t of ['graphql', 'kubernetes', 'java']) assert.ok(m.missing.includes(t), t);
  assert.ok(!m.matched.includes('java'), 'java must not match javascript');
  assert.equal(m.score, Math.round((m.matched.length / m.keywords.length) * 100));
});

test('matchJobDescription with no text returns an empty result', () => {
  assert.deepEqual(matchJobDescription(sampleResume(), '   '), { keywords: [], matched: [], missing: [], score: 0 });
});
