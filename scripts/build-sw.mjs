import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, posix } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EXCLUDE = new Set(['sw.js', 'package.json', 'README.md', '.DS_Store']);
const EXCLUDE_DIRS = new Set(['scripts', 'node_modules', '.git']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') || EXCLUDE.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (!EXCLUDE_DIRS.has(name)) walk(full, out);
    } else {
      out.push(relative(ROOT, full).split('\\').join(posix.sep));
    }
  }
  return out.sort();
}

const files = walk(ROOT);
const hash = createHash('sha256');
for (const f of files) {
  hash.update(f);
  hash.update(readFileSync(join(ROOT, f)));
}
const cacheName = `inksign-${hash.digest('hex').slice(0, 12)}`;
const assetList = ['./', ...files];

const swSource = `// 由 scripts/build-sw.mjs 自动生成
const CACHE_NAME = ${JSON.stringify(cacheName)};
const ASSETS = ${JSON.stringify(assetList)};

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('inksign-') && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then(res => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.open(CACHE_NAME).then(c => c.match(event.request, { ignoreSearch: true })).then(r => r || Response.error()))
  );
});
`;

writeFileSync(join(ROOT, 'sw.js'), swSource, 'utf8');
console.log(`Generated sw.js (${cacheName}) with ${assetList.length} cached files.`);
