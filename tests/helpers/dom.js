// Loads index.html into jsdom and starts the app against fake storage.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { createApp } from '../../js/app.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(/<script[^>]*src="js\/main\.js"[^>]*><\/script>/, '');

export function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data,
  };
}

export function setup({ storage = memoryStorage(), confirm = () => true } = {}) {
  const dom = new JSDOM(html, { pretendToBeVisual: true, url: 'https://example.test/' });
  const { window } = dom;
  window.confirm = confirm;
  window.print = () => { window.printed = (window.printed || 0) + 1; };
  const downloads = [];
  window.URL.createObjectURL = (blob) => {
    downloads.push(blob);
    return `blob:${downloads.length}`;
  };
  window.URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = function click() {
    downloads[downloads.length - 1].fileName = this.download;
  };
  const app = createApp({ document: window.document, window, storage });
  const $ = (sel) => window.document.querySelector(sel);
  const $$ = (sel) => [...window.document.querySelectorAll(sel)];

  function type(selector, value) {
    const el = typeof selector === 'string' ? $(selector) : selector;
    if (!el) throw new Error(`No element for ${selector}`);
    el.value = value;
    el.dispatchEvent(new window.Event('input', { bubbles: true }));
    el.dispatchEvent(new window.Event('change', { bubbles: true }));
    app.flush();
  }

  function click(selector) {
    const el = typeof selector === 'string' ? $(selector) : selector;
    if (!el) throw new Error(`No element for ${selector}`);
    el.click();
    app.flush();
  }

  return { dom, window, document: window.document, app, storage, downloads, $, $$, type, click };
}
