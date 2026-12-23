// Saves the resume in the browser's localStorage. Nothing leaves the device.

import { normalizeResume } from './model.js';

export const STORAGE_KEY = 'resumeforge:resume:v1';

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // Some browsers throw when storage is disabled.
  }
}

export function createStore(storage = defaultStorage(), key = STORAGE_KEY) {
  return {
    get available() {
      return storage !== null;
    },

    /** Returns the saved resume, or null when there is none or it is unreadable. */
    load() {
      if (!storage) return null;
      let raw;
      try {
        raw = storage.getItem(key);
      } catch {
        return null;
      }
      if (raw === null) return null;
      try {
        return normalizeResume(JSON.parse(raw));
      } catch {
        // Keep the unreadable copy so nothing is silently lost.
        try {
          storage.setItem(`${key}:corrupt`, raw);
        } catch { /* ignore */ }
        return null;
      }
    },

    /** Saves the resume. Returns { ok: true } or { ok: false, reason }. */
    save(resume) {
      if (!storage) return { ok: false, reason: 'unavailable' };
      try {
        storage.setItem(key, JSON.stringify(resume));
        return { ok: true };
      } catch (err) {
        const quota = err && (err.name === 'QuotaExceededError' || err.code === 22);
        return { ok: false, reason: quota ? 'quota' : 'error' };
      }
    },

    clear() {
      if (!storage) return;
      try {
        storage.removeItem(key);
      } catch { /* ignore */ }
    },
  };
}
