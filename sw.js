// Clinica Digital · cache offline (app shell + mappe)
const V = 'lm-shell-v2';
const SHELL = ['labmap/app.css?v=1', 'labmap/app.js?v=1', 'labmap/data.js?v=1', 'labmap-lite-6bad9d/', 'labmap-pro-856c03/',
  'labmap/icons/lite-192.png', 'labmap/icons/pro-192.png', 'pediamap/app.css?v=1', 'pediamap/app.js?v=1', 'pediamap/data.js?v=1', 'pediamap/farmaci.js?v=1', 'pediamap-lite-4e7c21/', 'pediamap-pro-b93f58/'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lm-shell') && k !== V).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.startsWith('/api/')) return;
  if ((u.pathname.includes('/labmap/mappe/') || u.pathname.includes('/pediamap/pagine/'))) {
    e.respondWith(caches.open('lm-maps-v1').then(async c => { const k = new URL(u.pathname.slice(1), self.registration.scope).href; const r = await c.match(k) || await c.match(e.request); if (r) return r; const n = await fetch(e.request); if (n.ok) c.put(k, n.clone()); return n; }));
    return;
  }
  // network-first per HTML/JS (aggiornamenti), cache se offline
  e.respondWith(fetch(e.request).then(r => { if (r.ok && (u.origin === location.origin || u.host.includes('fonts.g'))) { const cl = r.clone(); caches.open(V).then(c => c.put(e.request, cl)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: false }).then(r => r || caches.match(u.pathname))));
});
