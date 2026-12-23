// Resume data model.
//
// The document follows the open JSON Resume schema (https://jsonresume.org/schema)
// so files exported from ResumeForge can be used by other JSON Resume tools and
// vice versa. ResumeForge's own settings (template, accent colour, section order)
// live under `meta.resumeforge`, which other tools ignore.

export const SCHEMA_VERSION = 1;

export const SECTION_KEYS = Object.freeze([
  'summary',
  'work',
  'projects',
  'education',
  'skills',
  'certificates',
  'languages',
]);

export const SECTION_LABELS = Object.freeze({
  summary: 'Summary',
  work: 'Experience',
  projects: 'Projects',
  education: 'Education',
  skills: 'Skills',
  certificates: 'Certifications',
  languages: 'Languages',
});

export const TEMPLATES = Object.freeze([
  { id: 'classic', name: 'Classic', description: 'Serif, centred header, timeless.' },
  { id: 'modern', name: 'Modern', description: 'Clean sans-serif with an accent colour.' },
  { id: 'compact', name: 'Compact', description: 'Dense layout that fits more on one page.' },
]);

export const PAGE_SIZES = Object.freeze(['A4', 'Letter']);

export const DEFAULT_ACCENT = '#1f5fbf';

const MAX_STRING = 5000;
const MAX_ITEMS = 100;
const DATE_RE = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;
const COLOR_RE = /^#[0-9a-f]{6}$/i;

/** Fields of each list section, with their kind. */
export const ITEM_FIELDS = Object.freeze({
  work: {
    name: 'text', position: 'text', location: 'text', url: 'text',
    startDate: 'date', endDate: 'date', summary: 'text', highlights: 'list',
  },
  projects: {
    name: 'text', description: 'text', url: 'text',
    startDate: 'date', endDate: 'date', highlights: 'list', keywords: 'list',
  },
  education: {
    institution: 'text', area: 'text', studyType: 'text', location: 'text',
    startDate: 'date', endDate: 'date', score: 'text', courses: 'list',
  },
  skills: { name: 'text', level: 'text', keywords: 'list' },
  certificates: { name: 'text', issuer: 'text', date: 'date', url: 'text' },
  languages: { language: 'text', fluency: 'text' },
  profiles: { network: 'text', username: 'text', url: 'text' },
});

export function defaultSettings() {
  return {
    template: 'classic',
    accent: DEFAULT_ACCENT,
    pageSize: 'A4',
    sectionOrder: [...SECTION_KEYS],
    hiddenSections: [],
  };
}

export function emptyItem(section) {
  const fields = ITEM_FIELDS[section];
  if (!fields) throw new Error(`Unknown section: ${section}`);
  const item = {};
  for (const [key, kind] of Object.entries(fields)) {
    item[key] = kind === 'list' ? [] : '';
  }
  return item;
}

export function emptyResume() {
  return {
    basics: {
      name: '',
      label: '',
      email: '',
      phone: '',
      url: '',
      summary: '',
      location: { city: '', region: '' },
      profiles: [],
    },
    work: [],
    projects: [],
    education: [],
    skills: [],
    certificates: [],
    languages: [],
    meta: { version: SCHEMA_VERSION, resumeforge: defaultSettings() },
  };
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function str(value) {
  if (typeof value === 'string') return value.slice(0, MAX_STRING);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function date(value) {
  const s = str(value).trim();
  return DATE_RE.test(s) ? s : '';
}

function list(value) {
  if (!Array.isArray(value)) return [];
  return value.map(str).map((s) => s.trim()).filter(Boolean).slice(0, MAX_ITEMS);
}

function normalizeItem(section, raw) {
  const fields = ITEM_FIELDS[section];
  const out = {};
  for (const [key, kind] of Object.entries(fields)) {
    if (kind === 'list') out[key] = list(raw[key]);
    else if (kind === 'date') out[key] = date(raw[key]);
    else out[key] = str(raw[key]);
  }
  return out;
}

function normalizeItems(section, value) {
  if (!Array.isArray(value)) return [];
  return value.filter(isObject).slice(0, MAX_ITEMS).map((item) => normalizeItem(section, item));
}

export function normalizeSettings(raw) {
  const defaults = defaultSettings();
  if (!isObject(raw)) return defaults;
  const template = TEMPLATES.some((t) => t.id === raw.template) ? raw.template : defaults.template;
  const accent = typeof raw.accent === 'string' && COLOR_RE.test(raw.accent)
    ? raw.accent.toLowerCase()
    : defaults.accent;
  const pageSize = PAGE_SIZES.includes(raw.pageSize) ? raw.pageSize : defaults.pageSize;

  const order = [];
  if (Array.isArray(raw.sectionOrder)) {
    for (const key of raw.sectionOrder) {
      if (SECTION_KEYS.includes(key) && !order.includes(key)) order.push(key);
    }
  }
  for (const key of SECTION_KEYS) if (!order.includes(key)) order.push(key);

  const hiddenSections = Array.isArray(raw.hiddenSections)
    ? SECTION_KEYS.filter((key) => raw.hiddenSections.includes(key))
    : [];

  return { template, accent, pageSize, sectionOrder: order, hiddenSections };
}

/**
 * Turns any parsed JSON value into a valid resume. Unknown fields are dropped,
 * wrong types are coerced or emptied, and lists are capped so a hostile or
 * corrupted file cannot break the app.
 */
export function normalizeResume(input) {
  if (!isObject(input)) throw new TypeError('A resume must be a JSON object.');
  const basicsIn = isObject(input.basics) ? input.basics : {};
  const locationIn = isObject(basicsIn.location) ? basicsIn.location : {};

  // JSON Resume stores "region" and "countryCode"; fall back to the country
  // code when no region is given so imported files keep their location.
  const region = str(locationIn.region) || str(locationIn.countryCode);

  const resume = {
    basics: {
      name: str(basicsIn.name),
      label: str(basicsIn.label),
      email: str(basicsIn.email),
      phone: str(basicsIn.phone),
      url: str(basicsIn.url) || str(basicsIn.website),
      summary: str(basicsIn.summary),
      location: { city: str(locationIn.city), region },
      profiles: normalizeItems('profiles', basicsIn.profiles),
    },
    work: normalizeItems('work', input.work),
    projects: normalizeItems('projects', input.projects),
    education: normalizeItems('education', input.education),
    skills: normalizeItems('skills', input.skills),
    certificates: normalizeItems('certificates', input.certificates),
    languages: normalizeItems('languages', input.languages),
    meta: {
      version: SCHEMA_VERSION,
      resumeforge: normalizeSettings(isObject(input.meta) ? input.meta.resumeforge : null),
    },
  };

  // Older JSON Resume files used "company" / "website" in work entries.
  if (Array.isArray(input.work)) {
    input.work.filter(isObject).slice(0, MAX_ITEMS).forEach((raw, i) => {
      if (!resume.work[i].name && raw.company) resume.work[i].name = str(raw.company);
      if (!resume.work[i].url && raw.website) resume.work[i].url = str(raw.website);
    });
  }
  return resume;
}

/** True when the resume has no content at all (settings are ignored). */
export function isBlank(resume) {
  const b = resume.basics;
  const basicsEmpty = !b.name && !b.label && !b.email && !b.phone && !b.url && !b.summary
    && !b.location.city && !b.location.region && b.profiles.length === 0;
  return basicsEmpty && ['work', 'projects', 'education', 'skills', 'certificates', 'languages']
    .every((key) => resume[key].length === 0);
}

export function settingsOf(resume) {
  return resume.meta.resumeforge;
}

/** Returns the visible sections, in display order. */
export function visibleSections(resume) {
  const s = settingsOf(resume);
  return s.sectionOrder.filter((key) => !s.hiddenSections.includes(key));
}

export function clone(value) {
  return structuredClone(value);
}
