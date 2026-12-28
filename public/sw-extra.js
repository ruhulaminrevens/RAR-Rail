// Added to the generated service worker (see vite.config.ts), before it fetches or saves any file.

// While a new version is going live, the server can answer a request for a new script with the HTML start page.
// Saving that as the script leaves the app blank, so such an answer counts as "not found": the install stops,
// the version already on the device stays, and the browser tries again on the next visit.
const isPage = (pathname) => !/\.\w+$/.test(pathname) || pathname.endsWith('.html');
const isWrongFile = (url, response) => {
  const { origin, pathname } = new URL(url, self.location.origin);
  return (
    origin === self.location.origin &&
    !pathname.startsWith('/api/') &&
    !isPage(pathname) &&
    (response.headers.get('content-type') || '').startsWith('text/html')
  );
};
const originalFetch = self.fetch.bind(self);
self.fetch = async (input, init) => {
  const response = await originalFetch(input, init);
  return isWrongFile(input instanceof Request ? input.url : input, response) ? new Response(null, { status: 404 }) : response;
};

// Caches used before this check existed may hold such files. Remove them, and reopen windows that were showing a broken app.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      let broken = false;
      for (const name of await caches.keys()) {
        if (!name.startsWith('workbox-precache-') && name !== 'assets') continue;
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          const saved = await cache.match(request);
          if (saved && isWrongFile(request.url, saved)) broken = true;
        }
        await caches.delete(name);
      }
      if (!broken) return;
      await self.clients.claim();
      const windows = await self.clients.matchAll({ type: 'window' });
      // Not awaited: the new pages wait for this worker to finish activating
      for (const client of windows) client.navigate(client.url).catch(() => {});
    })(),
  );
});

// Shows alerts sent by the RAR Rail server.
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
