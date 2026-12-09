self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    try {
      payload = { body: event.data ? event.data.text() : '' };
    } catch {
      payload = {};
    }
  }

  const title = payload.title || 'New Contact Query Received';
  const options = {
    body: payload.body || 'Tap to view new enquiry in ReelXpress Admin.',
    icon: payload.icon || '/brand/icon-orange.png',
    badge: payload.badge || '/brand/icon-gold-sm.webp',
    tag: payload.tag || 'reelxpress-new-enquiry',
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url: payload.url || '/admin/inquiries',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/admin/inquiries';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url && client.url.includes('/admin') && 'focus' in client) {
            return client.focus().then(() => {
              if ('navigate' in client) {
                return client.navigate(targetUrl).catch(() => client);
              }
              return client;
            });
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return null;
      })
  );
});
