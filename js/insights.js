// HTML for the "Check" panel: the resume score and the job match results.

import { escapeHtml as e } from './format.js';

const LEVEL_TEXT = { pass: 'Good', warn: 'Suggestion', fail: 'Fix' };

export function scoreLabel(score) {
  if (score >= 85) return 'Strong';
  if (score >= 65) return 'Good';
  if (score >= 40) return 'Needs work';
  return 'Getting started';
}

export function renderChecks({ score, checks }) {
  const order = { fail: 0, warn: 1, pass: 2 };
  const sorted = [...checks].sort((a, b) => order[a.level] - order[b.level]);
  const issues = checks.filter((c) => c.level !== 'pass').length;
  return `<div class="score" role="img" aria-label="Resume score ${score} out of 100, ${scoreLabel(score)}">
  <div class="score-ring" data-score="${score}" aria-hidden="true"><span>${score}</span></div>
  <div>
    <p class="score-title">${scoreLabel(score)}</p>
    <p class="score-sub">${issues === 0 ? 'No suggestions. Nice work.' : `${issues} ${issues === 1 ? 'suggestion' : 'suggestions'} to improve`}</p>
  </div>
</div>
<ul class="checks">
  ${sorted.map((c) => `<li class="check-item level-${c.level}"><span class="check-level">${LEVEL_TEXT[c.level]}</span> ${e(c.message)}</li>`).join('')}
</ul>`;
}

export function renderMatch(result) {
  if (!result.keywords.length) {
    return '<p class="hint">Paste a job description to see which of its key terms your resume already covers.</p>';
  }
  const chips = (list, cls) => list.map((k) => `<li class="chip ${cls}">${e(k)}</li>`).join('');
  return `<p class="match-score"><strong>${result.score}%</strong> of the top ${result.keywords.length} terms appear in your resume.</p>
${result.missing.length ? `<h4 class="match-heading">Missing</h4><ul class="chips">${chips(result.missing, 'chip-missing')}</ul>
<p class="hint">Add the ones that truly describe your experience, in your skills or bullets. Don't add terms you can't back up in an interview.</p>` : ''}
${result.matched.length ? `<h4 class="match-heading">Already covered</h4><ul class="chips">${chips(result.matched, 'chip-matched')}</ul>` : ''}`;
}
