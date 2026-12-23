// Formatting helpers shared by the preview, the exporters and the editor.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/** "2023-01" -> "Jan 2023", "2023" -> "2023", "" -> "". */
export function formatDate(value) {
  if (!value) return '';
  const [year, month] = String(value).split('-');
  if (!/^\d{4}$/.test(year)) return '';
  const m = Number(month);
  return m >= 1 && m <= 12 ? `${MONTHS[m - 1]} ${year}` : year;
}

/**
 * Formats a date range. An entry with a start but no end is ongoing, which is
 * how the JSON Resume schema marks a current job.
 */
export function formatRange(start, end, ongoingLabel = 'Present') {
  const a = formatDate(start);
  const b = formatDate(end);
  if (a && b) return a === b ? a : `${a} – ${b}`;
  if (a) return `${a} – ${ongoingLabel}`;
  return b;
}

/** Compares two partial ISO dates; returns true when end is before start. */
export function isRangeReversed(start, end) {
  if (!start || !end) return false;
  const pad = (d) => (d + '-01-01').slice(0, 10);
  return pad(end) < pad(start);
}

/**
 * Returns a link target that is safe to put in an href, or '' when the value
 * cannot be made safe. Bare domains get https:// added.
 */
export function safeUrl(value) {
  const s = String(value ?? '').trim();
  if (!s || /\s/.test(s)) return '';
  if (/^https?:\/\/[^/]+\.[^/]+/i.test(s) || /^https?:\/\/localhost/i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return ''; // javascript:, data:, and friends
  if (/^[^/@]+\.[a-z]{2,}([/?#].*)?$/i.test(s)) return `https://${s}`;
  return '';
}

/** "https://www.example.com/me/" -> "example.com/me" */
export function displayUrl(value) {
  return String(value ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value ?? '').trim());
}

/** Turns phone text into a tel: target, or '' if it has too few digits. */
export function telHref(value) {
  const s = String(value ?? '').trim();
  const digits = s.replace(/[^\d+]/g, '');
  return digits.replace(/\D/g, '').length >= 6 ? `tel:${digits}` : '';
}

/** Splits textarea input into bullet lines, dropping list markers and blanks. */
export function splitLines(text) {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•‣▪]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);
}

/** Splits comma (or semicolon) separated input into a list. */
export function splitList(text) {
  return String(text ?? '')
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function joinLocation(location) {
  if (!location) return '';
  return [location.city, location.region].map((s) => (s || '').trim()).filter(Boolean).join(', ');
}

/** Builds a safe file name like "jane-doe-resume.json". */
export function fileName(name, ext) {
  const slug = String(name ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${slug || 'my'}-resume.${ext}`;
}

export function wordCount(text) {
  const words = String(text ?? '').trim().match(/\S+/g);
  return words ? words.length : 0;
}
