// Added to the generated service worker (see vite.config.ts). Shows alerts sent by the RAR Rail server.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // An unreadable message still has to show something, or the browser may withdraw the permission.
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'RAR Rail', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      tag: data.tag,
      renotify: Boolean(data.tag),
      lang: 'bn',
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin);
  event.waitUntil(
    (async () => {
      if (url.origin === self.location.origin) {
        const windows = await self.clients.matchAll({ type: 'window' });
        if (windows[0]) {
          const client = await windows[0].navigate(url.href).catch(() => null);
          return (client || windows[0]).focus();
        }
      }
      return self.clients.openWindow(url.href);
    })(),
  );
});
