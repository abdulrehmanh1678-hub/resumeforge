// Resume checks ("ATS readiness") and job description keyword matching.
//
// Everything here is a plain function over the resume data, so it is fast,
// works offline and is easy to test. The checks are heuristics, written as
// suggestions rather than rules.

import { isEmail, isRangeReversed, wordCount } from './format.js';
import { toPlainText } from './render.js';

export const ACTION_VERBS = new Set(`
accelerated achieved adapted administered advised analyzed analysed architected arranged assembled
assessed audited automated balanced boosted budgeted built calculated championed clarified coached
collaborated completed composed conceived conducted configured consolidated constructed consulted
contributed converted coordinated created cut debugged decreased defined delivered deployed designed
developed devised diagnosed directed documented doubled drafted drove earned edited eliminated enabled
engineered enhanced established evaluated executed expanded expedited facilitated finalized fixed
forecasted formulated founded generated grew guided halved handled headed identified implemented
improved increased influenced initiated innovated inspected installed instituted instructed integrated
introduced invented investigated launched led lowered maintained managed mapped maximized measured
mentored merged migrated minimized modeled modelled modernized monitored motivated negotiated
optimized orchestrated organized organised oversaw owned partnered performed pioneered planned
presented prioritized processed produced programmed promoted proposed prototyped published raised
rebuilt recommended reconciled recruited redesigned reduced refactored refined reorganized replaced
reported researched resolved restructured revamped reviewed revised saved scaled scheduled secured
shipped simplified solved spearheaded standardized streamlined strengthened structured supervised
supported surpassed taught tested tracked trained transformed translated tripled troubleshot tuned
unified upgraded validated visualized wrote
`.trim().split(/\s+/));

const WEAK_PHRASES = ['responsible for', 'worked on', 'helped with', 'duties included', 'tasked with', 'in charge of'];
const PRONOUN_RE = /\b(I|me|my|mine|myself)\b/;
const NUMBER_RE = /\d|%|\$|£|€|₹/;

function allBullets(resume) {
  return [
    ...resume.work.flatMap((w) => w.highlights),
    ...resume.projects.flatMap((p) => p.highlights),
  ];
}

function firstWord(text) {
  const m = String(text).trim().toLowerCase().match(/^[a-z]+/);
  return m ? m[0] : '';
}

function pct(part, whole) {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

const WEIGHTS = { high: 3, medium: 2, low: 1 };

/**
 * Runs every check and returns a score from 0 to 100 plus the list of checks.
 * Each check has a level: "pass", "warn" or "fail".
 */
export function analyzeResume(resume) {
  const checks = [];
  const add = (id, weight, level, message) => checks.push({ id, weight, level, message });
  const b = resume.basics;

  add('name', 'high', b.name.trim() ? 'pass' : 'fail',
    b.name.trim() ? 'Your name is at the top.' : 'Add your full name so recruiters know whose resume it is.');

  if (!b.email.trim()) add('email', 'high', 'fail', 'Add an email address. Recruiters need a way to reach you.');
  else if (!isEmail(b.email)) add('email', 'high', 'fail', 'The email address looks incomplete. Check it for typos.');
  else add('email', 'high', 'pass', 'Email address looks valid.');

  add('phone', 'low', b.phone.trim() ? 'pass' : 'warn',
    b.phone.trim() ? 'Phone number included.' : 'Consider adding a phone number.');

  const summaryWords = wordCount(b.summary);
  if (summaryWords === 0) add('summary', 'medium', 'warn', 'Add a 2–4 sentence summary of who you are and what you are looking for.');
  else if (summaryWords > 90) add('summary', 'medium', 'warn', `Your summary has ${summaryWords} words. Aim for under 90 so it is read in full.`);
  else add('summary', 'medium', 'pass', 'Summary is a good length.');

  const hasExperience = resume.work.length > 0 || resume.projects.length > 0;
  add('experience', 'high', hasExperience ? 'pass' : 'fail',
    hasExperience ? 'Experience or projects included.' : 'Add work experience or projects. This is the section recruiters read most.');

  const incompleteJobs = resume.work.filter((w) => !w.position.trim() || !w.name.trim() || !w.startDate);
  if (resume.work.length) {
    add('work-details', 'medium', incompleteJobs.length ? 'warn' : 'pass', incompleteJobs.length
      ? `${incompleteJobs.length} experience ${incompleteJobs.length === 1 ? 'entry is' : 'entries are'} missing a job title, company or start date.`
      : 'Every experience entry has a title, company and start date.');
  }

  const reversed = [...resume.work, ...resume.projects, ...resume.education]
    .filter((x) => isRangeReversed(x.startDate, x.endDate));
  if (reversed.length) {
    add('dates', 'high', 'fail', `${reversed.length} ${reversed.length === 1 ? 'entry ends' : 'entries end'} before ${reversed.length === 1 ? 'it starts' : 'they start'}. Check the dates.`);
  } else if (hasExperience || resume.education.length) {
    add('dates', 'high', 'pass', 'Dates are in order.');
  }

  const items = allBullets(resume);
  if (hasExperience) {
    if (items.length === 0) {
      add('bullets', 'medium', 'warn', 'Add bullet points under your experience. Recruiters scan bullets, not paragraphs.');
    } else {
      const verbs = pct(items.filter((t) => ACTION_VERBS.has(firstWord(t))).length, items.length);
      add('action-verbs', 'medium', verbs >= 60 ? 'pass' : 'warn', verbs >= 60
        ? `${verbs}% of bullets start with an action verb.`
        : `Only ${verbs}% of bullets start with an action verb such as "Built", "Led" or "Reduced". Aim for most of them.`);

      const numbers = pct(items.filter((t) => NUMBER_RE.test(t)).length, items.length);
      add('metrics', 'medium', numbers >= 30 ? 'pass' : 'warn', numbers >= 30
        ? `${numbers}% of bullets include a number. Results are easy to see.`
        : `${numbers}% of bullets include a number. Add results such as "cut load time by 40%" where you can.`);

      const long = items.filter((t) => t.length > 200).length;
      add('bullet-length', 'low', long ? 'warn' : 'pass', long
        ? `${long} ${long === 1 ? 'bullet is' : 'bullets are'} over 200 characters. Split or trim ${long === 1 ? 'it' : 'them'}.`
        : 'Bullets are short enough to scan.');
    }
  }

  const prose = [b.summary, ...items, ...resume.work.map((w) => w.summary)].join('\n');
  const weak = WEAK_PHRASES.filter((p) => prose.toLowerCase().includes(p));
  if (prose.trim()) {
    add('weak-phrases', 'low', weak.length ? 'warn' : 'pass', weak.length
      ? `Replace "${weak[0]}" with what you achieved, starting with a verb.`
      : 'No weak filler phrases found.');
    add('pronouns', 'low', PRONOUN_RE.test(prose) ? 'warn' : 'pass', PRONOUN_RE.test(prose)
      ? 'Resumes usually leave out "I", "me" and "my". Start bullets with the verb instead.'
      : 'No first-person pronouns.');
  }

  const skillCount = resume.skills.reduce((n, s) => n + s.keywords.length, 0);
  add('skills', 'medium', skillCount >= 5 ? 'pass' : 'warn', skillCount >= 5
    ? `${skillCount} skills listed.`
    : 'List at least 5 skills. ATS filters often search for exact skill names.');

  add('education', 'low', resume.education.length ? 'pass' : 'warn',
    resume.education.length ? 'Education included.' : 'Add your education, even if it is in progress.');

  const words = wordCount(toPlainText(resume));
  if (words > 900) add('length', 'low', 'warn', `About ${words} words. That likely runs past two pages; trim older or less relevant items.`);
  else if (words < 150) add('length', 'low', 'warn', `About ${words} words. Add more detail about what you have done.`);
  else add('length', 'low', 'pass', `About ${words} words, a good length.`);

  let earned = 0;
  let possible = 0;
  for (const c of checks) {
    const w = WEIGHTS[c.weight];
    possible += w;
    if (c.level === 'pass') earned += w;
    else if (c.level === 'warn') earned += w / 2;
  }
  const score = possible === 0 ? 0 : Math.round((earned / possible) * 100);
  return { score, checks };
}

// ----- Job description keyword matching ------------------------------------

const STOPWORDS = new Set(`
a about above across after again against all also am an and any are as at be because been before being
below between both but by can could did do does doing down during each either etc every few for from
further get had has have having he her here hers him his how however i if in into is it its itself just
like make may me more most must my no nor not now of off on once only or other our ours out over own per
please plus same she should so some such than that the their theirs them then there these they this
those through to too under until up upon us very via was we were what when where which while who whom
why will with within without would you your yours
ability able across apply applicant applicants candidate candidates company day days degree desired
environment equal etc excellent experience experienced familiarity good great high highly ideal
including job join knowledge looking new opportunity plus position preferred related required
requirements responsibilities role skills strong team teams understanding using well work working
year years based help ensure key provide support world class best fast paced
hiring hire seeking seek want wants build building write writing create creating develop developing
senior junior mid level minimum least bonus nice must-have successful passionate self-starter
responsible duties include includes various multiple etc. day-to-day
`.trim().split(/\s+/));

// Keeps tokens such as "c++", "c#", "node.js" and "ci/cd" intact.
const TOKEN_RE = /[a-z0-9][a-z0-9+#./-]*[a-z0-9+#]|[a-z0-9]/g;

export function tokenize(text) {
  return (String(text ?? '').toLowerCase().match(TOKEN_RE) || [])
    .map((t) => t.replace(/[./-]+$/, ''))
    .filter(Boolean);
}

/** Returns the most frequent meaningful terms in a job description. */
export function extractKeywords(text, limit = 25) {
  const counts = new Map();
  const firstSeen = new Map();
  tokenize(text).forEach((token, i) => {
    if (STOPWORDS.has(token) || /^\d+$/.test(token) || token.length < 2) return;
    counts.set(token, (counts.get(token) || 0) + 1);
    if (!firstSeen.has(token)) firstSeen.set(token, i);
  });
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || firstSeen.get(a[0]) - firstSeen.get(b[0]))
    .slice(0, limit)
    .map(([term]) => term);
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Compares a job description with the resume. Returns which important terms
 * already appear in the resume and which are missing.
 */
export function matchJobDescription(resume, jobText, limit = 25) {
  const keywords = extractKeywords(jobText, limit);
  const haystack = toPlainText(resume).toLowerCase();
  const matched = [];
  const missing = [];
  for (const k of keywords) {
    const re = new RegExp(`(^|[^a-z0-9+#])${escapeRegExp(k)}($|[^a-z0-9+#])`);
    (re.test(haystack) ? matched : missing).push(k);
  }
  const score = keywords.length ? Math.round((matched.length / keywords.length) * 100) : 0;
  return { keywords, matched, missing, score };
}
