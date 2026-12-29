// Offline-Start: App-Dateien zuerst aus dem Netz, ohne Verbindung aus dem Cache.
// Alle Apps unter benediktcohaupt.github.io teilen sich den Speicher: nur eigene Caches (pp-app-) löschen.
// Bei JEDER Änderung die Version hochzählen, sonst sehen Geräte die alte App.
const APP = 'pp-app-v11';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(['./', 'index.html', 'manifest.webmanifest', 'icon-192.png?v=1', 'icon-180.png?v=1'])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('pp-app-') && k !== APP).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(APP).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.open(APP).then(c => c.match(req).then(r => r || c.match('index.html')))));
});

// Gieß-Mitteilung vom GitHub-Zeitplan
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const title = String(d.title || 'Pflanzen gießen').slice(0, 80);
  const body = String(d.body || 'Heute brauchen Pflanzen Wasser.').slice(0, 240);
  e.waitUntil(self.registration.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'giessen', data: { url: './?tab=water' } }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if (c.url.startsWith(self.registration.scope)) { return c.focus().then(() => c.navigate(url)).catch(() => self.clients.openWindow(url)); } }
    return self.clients.openWindow(url);
  }));
});
