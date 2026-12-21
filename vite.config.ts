import react from '@vitejs/plugin-react'
import { readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { type Plugin, defineConfig } from 'vite'

/** Every file under `dir`, as site paths ("/icons/icon-192.png"). */
function filesIn(dir: string, root = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? filesIn(path, root) : ['/' + relative(root, path).split('\\').join('/')]
  })
}

/**
 * Writes sw.js for offline use: it caches every file of this build when the
 * app is first opened, and drops the previous build's cache. No dependencies.
 */
function serviceWorker(base: string): Plugin {
  return {
    name: 'smartloadr-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      // Site paths under the base, e.g. /smartloadr/assets/index.js on GitHub Pages.
      const at = (p: string) => base + p.replace(/^\//, '')
      const files = [
        base,
        ...Object.keys(bundle).map(at),
        ...filesIn('public').filter((f) => !f.startsWith('/brand/')).map(at),
      ]
      const version = Date.now().toString(36)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `// Generated at build time (vite.config.ts). Caches this build for offline use.
const CACHE = 'smartloadr-${version}';
const FILES = ${JSON.stringify([...new Set(files)], null, 2)};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('smartloadr-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Pages: try the network for the newest version, fall back to the cached app offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match(${JSON.stringify(base)}, { ignoreSearch: true, ignoreVary: true })));
    return;
  }
  // Built files never change under the same name: cache first.
  // ignoreVary: module scripts send an Origin header the cached copies were fetched without.
  e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req)));
});
`,
      })
    },
  }
}

/**
 * Where the app is served from: "/" locally. The GitHub Pages build sets
 * BASE_PATH=/smartloadr/ (see .github/workflows/deploy.yml).
 */
const base = process.env.BASE_PATH || '/'

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [react(), serviceWorker(base)],
})
