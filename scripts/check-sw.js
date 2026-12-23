// Fails when a file the app needs is missing from the service worker's
// offline cache list, so an offline visitor never gets a broken app.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const listed = new Set([...sw.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]));

const needed = ['index.html', 'favicon.svg', 'manifest.webmanifest'];
for (const dir of ['js', 'css']) {
  for (const name of readdirSync(join(root, dir))) needed.push(`${dir}/${name}`);
}

const missing = needed.filter((file) => !listed.has(file));
const extra = [...listed].filter((file) => file && !needed.includes(file));
if (missing.length || extra.length) {
  if (missing.length) console.error(`Missing from sw.js FILES: ${missing.join(', ')}`);
  if (extra.length) console.error(`Listed in sw.js but not found: ${extra.join(', ')}`);
  process.exit(1);
}
console.log(`sw.js caches all ${needed.length} app files.`);
