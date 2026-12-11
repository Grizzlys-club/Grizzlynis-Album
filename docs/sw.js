// Service Worker nur fuer Mitteilungen (kein Zwischenspeicher, keine Daten).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Echte Push-Mitteilung vom Club-Server (auch wenn die App zu ist)
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Grizzlys Album', body: e.data ? e.data.text() : '' }; }
  const title = String(d.title || 'Grizzlys Album').slice(0, 80);
  e.waitUntil(self.registration.showNotification(title, {
    body: String(d.body || '').slice(0, 200), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
    tag: String(d.tag || 'grz'), renotify: true, data: { route: /^[a-z]{2,12}$/.test(d.route || '') ? d.route : 'home' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const route = (e.notification.data && e.notification.data.route) || 'home';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) { c.postMessage({ type: 'nav', route }); return c.focus(); }
    return self.clients.openWindow('./#' + route);
  }));
});
