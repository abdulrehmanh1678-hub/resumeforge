// Import and export of resume files.

import { normalizeResume, SCHEMA_VERSION } from './model.js';

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

/** Pretty JSON in the JSON Resume format, with ResumeForge settings in meta. */
export function exportJson(resume, now = new Date()) {
  const doc = {
    $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
    ...resume,
    meta: { ...resume.meta, version: SCHEMA_VERSION, lastModified: now.toISOString() },
  };
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/**
 * Parses an imported file. Accepts ResumeForge files and standard JSON Resume
 * files. Throws an Error with a message that is safe to show to the user.
 */
export function parseImport(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('The file is empty.');
  if (text.length > MAX_IMPORT_BYTES) throw new Error('The file is too large to be a resume (over 2 MB).');
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('The file does not look like a resume.');
  }
  const known = ['basics', 'work', 'education', 'skills', 'projects', 'certificates', 'languages'];
  if (!known.some((key) => key in data)) {
    throw new Error('The file does not look like a resume. Expected a JSON Resume file.');
  }
  return normalizeResume(data);
}
