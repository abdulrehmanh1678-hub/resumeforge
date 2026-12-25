// Builds the editing form as an HTML string from the resume.
//
// Every input carries a data-path that points into the resume, plus a
// data-kind that says how to read its value back ("text", "lines" for one
// bullet per line, or "list" for comma-separated values). The app listens
// for input events on the whole form, so no per-field wiring is needed.

import { SECTION_LABELS, TEMPLATES, PAGE_SIZES, settingsOf } from './model.js';
import { escapeHtml as e, wordCount } from './format.js';

function idFor(path) {
  return `f-${path.replace(/[^a-zA-Z0-9]+/g, '-')}`;
}

function field({ path, label, value = '', type = 'text', kind = 'text', hint = '', autocomplete = '', wide = false, rows = 3, placeholder = '' }) {
  const id = idFor(path);
  const hintId = hint ? `${id}-hint` : '';
  const shown = kind === 'lines' ? value.join('\n') : kind === 'list' ? value.join(', ') : value;
  const common = `id="${id}" name="${e(path)}" data-path="${e(path)}" data-kind="${kind}"${hintId ? ` aria-describedby="${hintId}"` : ''}${placeholder ? ` placeholder="${e(placeholder)}"` : ''}`;
  const control = type === 'textarea'
    ? `<textarea ${common} rows="${rows}" spellcheck="true">${e(shown)}</textarea>`
    : `<input ${common} type="${type}" value="${e(shown)}"${autocomplete ? ` autocomplete="${autocomplete}"` : ''}${type === 'text' ? ' spellcheck="true"' : ''}>`;
  return `<div class="field${wide ? ' field-wide' : ''}">
  <label for="${id}">${e(label)}</label>
  ${control}
  ${hint ? `<p class="hint" id="${hintId}">${e(hint)}</p>` : ''}
</div>`;
}

const LIST_CONFIG = {
  'basics.profiles': {
    noun: 'link',
    fields: (p, item) => [
      field({ path: `${p}.network`, label: 'Site', value: item.network, placeholder: 'GitHub' }),
      field({ path: `${p}.url`, label: 'URL', value: item.url, type: 'url', placeholder: 'https://github.com/you' }),
    ],
    label: (item) => item.network || item.url,
  },
  work: {
    noun: 'experience',
    fields: (p, item) => [
      field({ path: `${p}.position`, label: 'Job title', value: item.position, autocomplete: 'organization-title' }),
      field({ path: `${p}.name`, label: 'Company', value: item.name, autocomplete: 'organization' }),
      field({ path: `${p}.location`, label: 'Location', value: item.location, placeholder: 'City or Remote' }),
      field({ path: `${p}.url`, label: 'Company website', value: item.url, type: 'url' }),
      field({ path: `${p}.startDate`, label: 'Start', value: item.startDate, type: 'month' }),
      field({ path: `${p}.endDate`, label: 'End', value: item.endDate, type: 'month', hint: 'Leave empty if you still work here.' }),
      field({ path: `${p}.summary`, label: 'Short description (optional)', value: item.summary, type: 'textarea', rows: 2, wide: true }),
      field({ path: `${p}.highlights`, label: 'Achievements, one per line', value: item.highlights, type: 'textarea', kind: 'lines', rows: 5, wide: true, hint: 'Start with a verb and add a number: "Cut build time by 40%".' }),
    ],
    label: (item) => [item.position, item.name].filter(Boolean).join(' at '),
  },
  projects: {
    noun: 'project',
    fields: (p, item) => [
      field({ path: `${p}.name`, label: 'Project name', value: item.name }),
      field({ path: `${p}.url`, label: 'Link', value: item.url, type: 'url' }),
      field({ path: `${p}.startDate`, label: 'Start', value: item.startDate, type: 'month' }),
      field({ path: `${p}.endDate`, label: 'End', value: item.endDate, type: 'month', hint: 'Leave empty if ongoing.' }),
      field({ path: `${p}.description`, label: 'One-line description', value: item.description, wide: true }),
      field({ path: `${p}.highlights`, label: 'Highlights, one per line', value: item.highlights, type: 'textarea', kind: 'lines', rows: 3, wide: true }),
      field({ path: `${p}.keywords`, label: 'Technologies, comma separated', value: item.keywords, kind: 'list', wide: true }),
    ],
    label: (item) => item.name,
  },
  education: {
    noun: 'education',
    fields: (p, item) => [
      field({ path: `${p}.institution`, label: 'School or university', value: item.institution, wide: true }),
      field({ path: `${p}.studyType`, label: 'Degree', value: item.studyType, placeholder: 'BSc' }),
      field({ path: `${p}.area`, label: 'Field of study', value: item.area, placeholder: 'Computer Science' }),
      field({ path: `${p}.startDate`, label: 'Start', value: item.startDate, type: 'month' }),
      field({ path: `${p}.endDate`, label: 'End (or expected)', value: item.endDate, type: 'month' }),
      field({ path: `${p}.location`, label: 'Location', value: item.location }),
      field({ path: `${p}.score`, label: 'Grade (optional)', value: item.score, placeholder: 'GPA 3.6 / 4.0' }),
      field({ path: `${p}.courses`, label: 'Relevant courses, comma separated', value: item.courses, kind: 'list', wide: true }),
    ],
    label: (item) => [item.studyType, item.area].filter(Boolean).join(', ') || item.institution,
  },
  skills: {
    noun: 'skill group',
    fields: (p, item) => [
      field({ path: `${p}.name`, label: 'Group name', value: item.name, placeholder: 'Languages' }),
      field({ path: `${p}.level`, label: 'Level (optional)', value: item.level, placeholder: 'Advanced' }),
      field({ path: `${p}.keywords`, label: 'Skills, comma separated', value: item.keywords, kind: 'list', wide: true, placeholder: 'Python, SQL, Docker' }),
    ],
    label: (item) => item.name || item.keywords.slice(0, 3).join(', '),
  },
  certificates: {
    noun: 'certification',
    fields: (p, item) => [
      field({ path: `${p}.name`, label: 'Certification', value: item.name, wide: true }),
      field({ path: `${p}.issuer`, label: 'Issuer', value: item.issuer }),
      field({ path: `${p}.date`, label: 'Date', value: item.date, type: 'month' }),
      field({ path: `${p}.url`, label: 'Verification link (optional)', value: item.url, type: 'url', wide: true }),
    ],
    label: (item) => item.name,
  },
  languages: {
    noun: 'language',
    fields: (p, item) => [
      field({ path: `${p}.language`, label: 'Language', value: item.language }),
      field({ path: `${p}.fluency`, label: 'Fluency', value: item.fluency, placeholder: 'Native, Fluent, Basic' }),
    ],
    label: (item) => item.language,
  },
};

export function listConfig(listPath) {
  return LIST_CONFIG[listPath];
}

/** The heading shown for one list item, e.g. "Experience 2: Engineer at Acme". */
export function itemLabel(listPath, item, index) {
  const cfg = LIST_CONFIG[listPath];
  const noun = cfg.noun.charAt(0).toUpperCase() + cfg.noun.slice(1);
  const detail = cfg.label(item);
  return `${noun} ${index + 1}${detail ? `: ${detail}` : ''}`;
}

function listEditor(listPath, items) {
  const cfg = LIST_CONFIG[listPath];
  const rows = items.map((item, i) => {
    const p = `${listPath}.${i}`;
    const label = itemLabel(listPath, item, i);
    const btn = (action, text, disabled = false) => `<button type="button" class="btn btn-small btn-quiet" data-action="${action}" data-list="${listPath}" data-index="${i}" aria-label="${e(`${text}: ${label}`)}"${disabled ? ' disabled' : ''}>${text}</button>`;
    return `<fieldset class="item" data-item="${p}">
  <legend><span data-legend="${p}">${e(label)}</span></legend>
  <div class="item-tools">
    ${btn('move-up', 'Move up', i === 0)}
    ${btn('move-down', 'Move down', i === items.length - 1)}
    ${btn('remove', 'Remove')}
  </div>
  <div class="grid">${cfg.fields(p, item).join('')}</div>
</fieldset>`;
  });
  return `<div class="list" data-list-root="${listPath}">
  ${rows.join('')}
  <button type="button" class="btn btn-add" data-action="add" data-list="${listPath}">+ Add ${e(cfg.noun)}</button>
</div>`;
}

function panel(id, title, body, open, count) {
  const badge = typeof count === 'number' ? ` <span class="count" aria-label="${count} ${count === 1 ? 'item' : 'items'}">${count}</span>` : '';
  return `<details class="panel" data-panel="${id}"${open ? ' open' : ''}>
  <summary><span class="panel-title">${e(title)}</span>${badge}</summary>
  <div class="panel-body">${body}</div>
</details>`;
}

export function renderEditor(resume, openPanels = new Set(['basics'])) {
  const b = resume.basics;
  const basics = `<div class="grid">
  ${field({ path: 'basics.name', label: 'Full name', value: b.name, autocomplete: 'name', wide: true })}
  ${field({ path: 'basics.label', label: 'Headline', value: b.label, placeholder: 'Frontend Developer', hint: 'The job title you want, or your current one.', wide: true })}
  ${field({ path: 'basics.email', label: 'Email', value: b.email, type: 'email', autocomplete: 'email' })}
  ${field({ path: 'basics.phone', label: 'Phone', value: b.phone, type: 'tel', autocomplete: 'tel' })}
  ${field({ path: 'basics.location.city', label: 'City', value: b.location.city, autocomplete: 'address-level2' })}
  ${field({ path: 'basics.location.region', label: 'Region or country', value: b.location.region, autocomplete: 'country-name' })}
  ${field({ path: 'basics.url', label: 'Website or portfolio', value: b.url, type: 'url', autocomplete: 'url', wide: true })}
</div>
<h3 class="sub-heading">Profile links</h3>
${listEditor('basics.profiles', b.profiles)}`;

  const words = wordCount(b.summary);
  const summary = `${field({ path: 'basics.summary', label: 'Professional summary', value: b.summary, type: 'textarea', rows: 5, wide: true, hint: '2–4 sentences: who you are, your strongest skills and what you want next.' })}
<p class="counter" data-counter="basics.summary" aria-live="polite">${words} ${words === 1 ? 'word' : 'words'}</p>`;

  const panels = [
    panel('basics', 'Personal details', basics, openPanels.has('basics')),
    panel('summary', 'Summary', summary, openPanels.has('summary')),
  ];
  for (const key of ['work', 'projects', 'education', 'skills', 'certificates', 'languages']) {
    panels.push(panel(key, SECTION_LABELS[key], listEditor(key, resume[key]), openPanels.has(key), resume[key].length));
  }
  return panels.join('\n');
}

export function renderDesign(resume) {
  const s = settingsOf(resume);
  const templates = TEMPLATES.map((t) => `<label class="choice">
  <input type="radio" name="template" value="${t.id}" data-path="meta.resumeforge.template" data-kind="text"${t.id === s.template ? ' checked' : ''}>
  <span class="choice-body"><span class="choice-swatch swatch-${t.id}" aria-hidden="true"></span><span class="choice-name">${t.name}</span><span class="choice-desc">${t.description}</span></span>
</label>`).join('');

  const order = s.sectionOrder.map((key, i) => {
    const hidden = s.hiddenSections.includes(key);
    const name = SECTION_LABELS[key];
    return `<li class="order-row">
  <label class="check"><input type="checkbox" data-action="toggle-section" data-key="${key}"${hidden ? '' : ' checked'}> ${name}</label>
  <span class="order-tools">
    <button type="button" class="btn btn-small btn-quiet" data-action="section-up" data-key="${key}" aria-label="Move ${name} up"${i === 0 ? ' disabled' : ''}>↑</button>
    <button type="button" class="btn btn-small btn-quiet" data-action="section-down" data-key="${key}" aria-label="Move ${name} down"${i === s.sectionOrder.length - 1 ? ' disabled' : ''}>↓</button>
  </span>
</li>`;
  }).join('');

  return `<fieldset class="design-group">
  <legend>Template</legend>
  <div class="choices">${templates}</div>
</fieldset>
<div class="grid">
  <div class="field">
    <label for="f-accent">Accent colour</label>
    <input id="f-accent" type="color" value="${e(s.accent)}" data-path="meta.resumeforge.accent" data-kind="text">
    <p class="hint">Used by the Modern template. Dark colours print best.</p>
  </div>
  <div class="field">
    <label for="f-page-size">Paper size</label>
    <select id="f-page-size" data-path="meta.resumeforge.pageSize" data-kind="text">
      ${PAGE_SIZES.map((p) => `<option value="${p}"${p === s.pageSize ? ' selected' : ''}>${p}</option>`).join('')}
    </select>
  </div>
</div>
<fieldset class="design-group">
  <legend>Sections</legend>
  <p class="hint">Untick a section to hide it. Use the arrows to change the order.</p>
  <ul class="order-list">${order}</ul>
</fieldset>`;
}
