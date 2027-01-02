const V = 'app-23a76c5bb4', SHELL = ["./","style.css","manifest.webmanifest","fonts/barlow-condensed-latin-600-normal.woff2","fonts/barlow-condensed-latin-700-normal.woff2","zxing_reader.wasm","js/app.js","js/src-C4P2DKOD.js","js/player-LC4B42ZE.js","js/scan-7W4QDAI7.js","js/snap-3G3VRZAR.js","js/read-ICI6Q3DR.js","js/chunk-ADUJS5J4.js","js/chunk-L2QPP5IX.js","js/chunk-JVHWUGXG.js"]
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('app-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return
  // 3D files, the picture reader and each food list never change, so keep each one after its first use. The rest comes from the saved app.
  if (['3d/', 'ocr/', 'food/'].some(d => u.pathname.startsWith(new URL(d, self.registration.scope).pathname))) return e.respondWith(caches.open('3d-1').then(async c => { const hit = await c.match(u.pathname); if (hit) return hit; const r = await fetch(e.request); if (r.ok) { if (u.pathname.includes('/food/')) for (const k of await c.keys()) if (new URL(k.url).pathname.includes('/food/')) c.delete(k); c.put(u.pathname, r.clone()) } return r }))
  e.respondWith(caches.match(e.request.mode === 'navigate' ? self.registration.scope : e.request).then(hit => hit || fetch(e.request)))
})
self.addEventListener('push', e => { let m = {}; try { m = e.data.json() } catch {} e.waitUntil(self.registration.showNotification(m.title || 'Rest is up', { body: m.body || '', tag: 'rest', renotify: true, icon: 'icons/192.png?lime' })) })
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(c => c[0] ? c[0].focus() : self.clients.openWindow(self.registration.scope))) })
