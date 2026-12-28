/* Shows notifications sent by the server, and brings the app forward when one is tapped. */
self.addEventListener('push', e => {
  const n = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(n.title || 'prpht', { body: n.body || '' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(open => (open[0] ? open[0].focus() : clients.openWindow('./'))),
  );
});
