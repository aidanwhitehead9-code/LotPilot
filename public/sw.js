const CACHE = 'lotpilot-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(clients.claim()))

self.addEventListener('fetch', event => {
  // Only cache GET requests for same-origin assets
  if (event.request.method !== 'GET') return
  event.respondWith(fetch(event.request))
})
