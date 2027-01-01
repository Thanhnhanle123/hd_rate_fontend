self.addEventListener('push', event => {
  const payload = event.data ? event.data.json() : {}
  event.waitUntil(
    self.registration.showNotification(payload.title || 'HD Rate Pro', {
      body: payload.body || 'Bạn có cập nhật mới.',
      icon: '/assets/app-icon.svg',
      badge: '/assets/app-icon.svg',
      data: { url: payload.url || '/#notifications' }
    })
  )
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const target = new URL(
    event.notification.data?.url || '/#notifications',
    self.location.origin
  )
  if (target.origin !== self.location.origin) return
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(
      async clients => {
        const client = clients.find(
          item => new URL(item.url).origin === self.location.origin
        )
        if (client) {
          await client.focus()
          await client.navigate(target.href)
          return
        }
        await self.clients.openWindow(target.href)
      }
    )
  )
})
