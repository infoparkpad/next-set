const V = 'app-f0084a9fdd', SHELL = ["/","/style.css","/manifest.webmanifest","/fonts/barlow-condensed-latin-600-normal.woff2","/fonts/barlow-condensed-latin-700-normal.woff2","/zxing_reader.wasm","/js/app.js","/js/player-KCTVQFB7.js","/js/scan-HN5FG4G7.js"]
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== '3d-1').map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return
  // 3D files never change, so keep each one after its first use. The rest comes from the saved app.
  if (u.pathname.startsWith('/3d/')) return e.respondWith(caches.open('3d-1').then(async c => { const hit = await c.match(u.pathname); if (hit) return hit; const r = await fetch(e.request); if (r.ok) c.put(u.pathname, r.clone()); return r }))
  e.respondWith(caches.match(e.request.mode === 'navigate' ? '/' : e.request).then(hit => hit || fetch(e.request)))
})
