// Turns a resume into HTML for the preview and print, and into plain text or
// Markdown for pasting into job portals.
//
// The HTML is deliberately simple: one column in reading order, real headings,
// real lists and no text inside images, so applicant tracking systems (ATS)
// can parse the printed PDF. Templates only change the stylesheet.

import { SECTION_LABELS, settingsOf, visibleSections, isBlank } from './model.js';
import {
  escapeHtml as e,
  formatDate,
  formatRange,
  safeUrl,
  displayUrl,
  isEmail,
  telHref,
  joinLocation,
} from './format.js';

function link(href, text) {
  return href ? `<a href="${e(href)}">${e(text)}</a>` : e(text);
}

function bullets(items) {
  if (!items || items.length === 0) return '';
  return `<ul class="bullets">${items.map((item) => `<li>${e(item)}</li>`).join('')}</ul>`;
}

function contactItems(basics) {
  const items = [];
  const location = joinLocation(basics.location);
  if (location) items.push(e(location));
  if (basics.email) {
    items.push(isEmail(basics.email) ? link(`mailto:${basics.email.trim()}`, basics.email.trim()) : e(basics.email));
  }
  if (basics.phone) items.push(link(telHref(basics.phone), basics.phone.trim()));
  if (basics.url) items.push(link(safeUrl(basics.url), displayUrl(basics.url)));
  for (const p of basics.profiles) {
    const href = safeUrl(p.url);
    const text = href ? displayUrl(p.url) : [p.network, p.username].filter(Boolean).join(': ');
    if (text) items.push(link(href, text));
  }
  return items;
}

function header(basics) {
  const contacts = contactItems(basics);
  return `<header class="resume-header">
  <div class="resume-id">
    ${basics.name ? `<h1 class="name">${e(basics.name)}</h1>` : ''}
    ${basics.label ? `<p class="label">${e(basics.label)}</p>` : ''}
  </div>
  ${contacts.length ? `<ul class="contact">${contacts.map((c) => `<li>${c}</li>`).join('')}</ul>` : ''}
</header>`;
}

function entry({ title, subtitle, dates, place, body }) {
  return `<div class="entry">
  <div class="entry-head">
    <h3 class="entry-title">${title}</h3>
    ${dates ? `<span class="entry-dates">${e(dates)}</span>` : ''}
  </div>
  ${subtitle || place ? `<div class="entry-sub">${subtitle ? `<span class="entry-org">${subtitle}</span>` : ''}${place ? `<span class="entry-place">${e(place)}</span>` : ''}</div>` : ''}
  ${body}
</div>`;
}

const sections = {
  summary(resume) {
    const text = resume.basics.summary.trim();
    return text ? `<p class="summary">${e(text)}</p>` : '';
  },

  work(resume) {
    return resume.work.map((w) => entry({
      title: e(w.position || w.name),
      subtitle: w.position && w.name ? link(safeUrl(w.url), w.name) : '',
      dates: formatRange(w.startDate, w.endDate),
      place: w.location,
      body: `${w.summary ? `<p>${e(w.summary)}</p>` : ''}${bullets(w.highlights)}`,
    })).join('');
  },

  projects(resume) {
    return resume.projects.map((p) => entry({
      title: link(safeUrl(p.url), p.name),
      subtitle: '',
      dates: formatRange(p.startDate, p.endDate),
      place: '',
      body: `${p.description ? `<p>${e(p.description)}</p>` : ''}${bullets(p.highlights)}${
        p.keywords.length ? `<p class="keywords"><span class="keywords-label">Tech:</span> ${e(p.keywords.join(', '))}</p>` : ''}`,
    })).join('');
  },

  education(resume) {
    return resume.education.map((ed) => {
      const degree = [ed.studyType, ed.area].filter(Boolean).join(', ');
      return entry({
        title: e(degree || ed.institution),
        subtitle: degree && ed.institution ? e(ed.institution) : '',
        dates: formatRange(ed.startDate, ed.endDate, 'Present'),
        place: ed.location,
        body: `${ed.score ? `<p>${e(ed.score)}</p>` : ''}${
          ed.courses.length ? `<p class="keywords"><span class="keywords-label">Courses:</span> ${e(ed.courses.join(', '))}</p>` : ''}`,
      });
    }).join('');
  },

  skills(resume) {
    const rows = resume.skills
      .filter((s) => s.name || s.keywords.length)
      .map((s) => {
        const name = s.name ? `<strong class="skill-name">${e(s.name)}${s.level ? ` (${e(s.level)})` : ''}:</strong> ` : '';
        return `<li>${name}${e(s.keywords.join(', '))}</li>`;
      });
    return rows.length ? `<ul class="skills">${rows.join('')}</ul>` : '';
  },

  certificates(resume) {
    const rows = resume.certificates
      .filter((c) => c.name)
      .map((c) => {
        const meta = [c.issuer, formatDate(c.date)].filter(Boolean).join(', ');
        return `<li>${link(safeUrl(c.url), c.name)}${meta ? ` <span class="muted">— ${e(meta)}</span>` : ''}</li>`;
      });
    return rows.length ? `<ul class="plain-list">${rows.join('')}</ul>` : '';
  },

  languages(resume) {
    const rows = resume.languages
      .filter((l) => l.language)
      .map((l) => `${e(l.language)}${l.fluency ? ` (${e(l.fluency)})` : ''}`);
    return rows.length ? `<p class="languages">${rows.join(' · ')}</p>` : '';
  },
};

export function renderSection(resume, key) {
  const body = sections[key](resume);
  if (!body) return '';
  return `<section class="resume-section section-${key}" aria-labelledby="rs-${key}">
  <h2 id="rs-${key}">${SECTION_LABELS[key]}</h2>
  ${body}
</section>`;
}

/** Renders the whole resume as an HTML string. All user text is escaped. */
export function renderResume(resume) {
  const settings = settingsOf(resume);
  const cls = `resume tpl-${settings.template}`;
  if (isBlank(resume)) {
    return `<article class="${cls} is-empty"><p class="resume-empty">Your resume preview appears here. Start with your name on the left.</p></article>`;
  }
  const body = visibleSections(resume).map((key) => renderSection(resume, key)).join('');
  return `<article class="${cls}">${header(resume.basics)}${body}</article>`;
}

// ----- Plain text and Markdown ---------------------------------------------

function textSections(resume, md) {
  const h = (title) => (md ? `## ${title}` : title.toUpperCase());
  const bullet = md ? '- ' : '• ';
  const out = [];

  for (const key of visibleSections(resume)) {
    const lines = [];
    if (key === 'summary' && resume.basics.summary.trim()) {
      lines.push(resume.basics.summary.trim());
    }
    if (key === 'work') {
      for (const w of resume.work) {
        const title = [w.position, w.name].filter(Boolean).join(md ? ' — ' : ', ');
        const meta = [w.location, formatRange(w.startDate, w.endDate)].filter(Boolean).join(' | ');
        lines.push(md ? `### ${title}` : title);
        if (meta) lines.push(md ? `*${meta}*` : meta);
        if (w.summary) lines.push(w.summary);
        for (const hl of w.highlights) lines.push(bullet + hl);
        lines.push('');
      }
    }
    if (key === 'projects') {
      for (const p of resume.projects) {
        const url = safeUrl(p.url);
        lines.push(md ? `### ${url ? `[${p.name}](${url})` : p.name}` : p.name + (url ? ` (${displayUrl(p.url)})` : ''));
        const dates = formatRange(p.startDate, p.endDate);
        if (dates) lines.push(md ? `*${dates}*` : dates);
        if (p.description) lines.push(p.description);
        for (const hl of p.highlights) lines.push(bullet + hl);
        if (p.keywords.length) lines.push(`Tech: ${p.keywords.join(', ')}`);
        lines.push('');
      }
    }
    if (key === 'education') {
      for (const ed of resume.education) {
        const degree = [ed.studyType, ed.area].filter(Boolean).join(', ');
        const title = [degree, ed.institution].filter(Boolean).join(md ? ' — ' : ', ');
        lines.push(md ? `### ${title}` : title);
        const meta = [ed.location, formatRange(ed.startDate, ed.endDate)].filter(Boolean).join(' | ');
        if (meta) lines.push(md ? `*${meta}*` : meta);
        if (ed.score) lines.push(ed.score);
        if (ed.courses.length) lines.push(`Courses: ${ed.courses.join(', ')}`);
        lines.push('');
      }
    }
    if (key === 'skills') {
      for (const s of resume.skills) {
        if (!s.name && !s.keywords.length) continue;
        const name = s.name ? `${s.name}${s.level ? ` (${s.level})` : ''}: ` : '';
        lines.push(bullet + (md && name ? `**${name.trim()}** ` : name) + s.keywords.join(', '));
      }
    }
    if (key === 'certificates') {
      for (const c of resume.certificates) {
        if (!c.name) continue;
        const meta = [c.issuer, formatDate(c.date)].filter(Boolean).join(', ');
        lines.push(bullet + c.name + (meta ? ` — ${meta}` : ''));
      }
    }
    if (key === 'languages') {
      const langs = resume.languages.filter((l) => l.language)
        .map((l) => l.language + (l.fluency ? ` (${l.fluency})` : ''));
      if (langs.length) lines.push(langs.join(', '));
    }

    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    if (lines.length) out.push([h(SECTION_LABELS[key]), '', ...lines].join('\n'));
  }
  return out;
}

function textHeader(resume, md) {
  const b = resume.basics;
  const contact = [joinLocation(b.location), b.email.trim(), b.phone.trim(), b.url && displayUrl(b.url),
    ...b.profiles.map((p) => (p.url ? displayUrl(p.url) : [p.network, p.username].filter(Boolean).join(': ')))]
    .filter(Boolean)
    .join(' | ');
  const lines = [];
  if (b.name) lines.push(md ? `# ${b.name}` : b.name.toUpperCase());
  if (b.label) lines.push(md ? `**${b.label}**` : b.label);
  if (contact) lines.push(contact);
  return lines.join(md ? '\n\n' : '\n');
}

/** Plain text in reading order, ready to paste into an application form. */
export function toPlainText(resume) {
  return [textHeader(resume, false), ...textSections(resume, false)].filter(Boolean).join('\n\n') + '\n';
}

export function toMarkdown(resume) {
  return [textHeader(resume, true), ...textSections(resume, true)].filter(Boolean).join('\n\n') + '\n';
}
