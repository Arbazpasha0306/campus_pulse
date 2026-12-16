/* CampusPulse Service Worker: App-Shell Cache, Safe Offline API Fallback & Web Push */

const CACHE_VERSION = 'v2';
const APP_SHELL_CACHE = `campuspulse-shell-${CACHE_VERSION}`;
const API_OFFLINE_CACHE = `campuspulse-offline-api-${CACHE_VERSION}`;

const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

const OFFLINE_API_PATHS = new Set([
  '/api/timetable',
  '/api/timetable/calendar',
  '/api/events/my-registrations',
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== APP_SHELL_CACHE && k !== API_OFFLINE_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'CLEAR_OFFLINE_CACHE') {
    event.waitUntil(caches.delete(API_OFFLINE_CACHE));
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never cache sensitive auth endpoints or mutations
  if (url.pathname.startsWith('/api/auth/')) return;

  // Network-First with Offline Cache Fallback for safe read-only student views
  if (OFFLINE_API_PATHS.has(url.pathname)) {
    const cacheKey = new Request(url.origin + url.pathname + url.search);
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(API_OFFLINE_CACHE).then((cache) => cache.put(cacheKey, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(cacheKey);
          if (cached) return cached;
          return new Response(
            JSON.stringify({
              success: false,
              error: { code: 'OFFLINE', message: 'Offline and no cached copy available' },
            }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        })
    );
    return;
  }

  // Only handle same-origin navigation & static shell assets below
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedIndex = await caches.match('/index.html');
        return cachedIndex || caches.match('/');
      })
    );
    return;
  }

  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.json' ||
    url.pathname === '/favicon.svg'
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const clone = response.clone();
              caches.open(APP_SHELL_CACHE).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});

/* Phase 4 Web Push & Notification Click Handlers */
self.addEventListener('push', (event) => {
  let payload = {
    title: 'CampusPulse',
    body: 'You have a new campus update.',
    tag: 'campuspulse-notification',
    linkUrl: '/',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: payload.tag || 'campuspulse-notification',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { linkUrl: payload.linkUrl || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.linkUrl || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
