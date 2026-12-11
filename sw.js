/* Math Wiz Aya — service worker (app shell + offline pages) */
const VERSION = 'mwa-pwa-v5';
const CORE = [
  '/', '/index.html', '/portal.html', '/lessons.html', '/courses.html',
  '/quiz.js', '/pwa.js', '/manifest.json',
  '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png',
  '/favicon-16.png', '/favicon-32.png', '/favicon.ico'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(CORE.map(async (url) => {
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (e) { /* one missing file must not break install */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function timeout(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await Promise.race([
      fetch(request),
      timeout(5000).then(() => Promise.reject(new Error('timeout')))
    ]);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch (e) {
    const url = new URL(request.url);
    return (await cache.match(request)) ||
      (await cache.match(url.pathname)) ||
      (await cache.match('/index.html')) ||
      new Response('<h1 dir="rtl">لا يوجد اتصال بالإنترنت</h1>', {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  const network = fetch(request).then((response) => {
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => null);
  return cached || (await network) || new Response('', { status: 504 });
}

async function cacheFirstExternal(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response) cache.put(request, response.clone());
    return response;
  } catch (e) {
    return new Response('', { status: 504 });
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    /* only the Supabase JS library is worth keeping, so the portal opens offline */
    if (url.hostname === 'cdn.jsdelivr.net') event.respondWith(cacheFirstExternal(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
  } else {
    event.respondWith(staleWhileRevalidate(request));
  }
});
