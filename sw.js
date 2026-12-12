/* Math Wiz Aya — service worker (app shell + offline pages) */
const VERSION = 'mwa-pwa-v13';
const CORE = [
  '/', '/index.html', '/portal.html', '/lessons.html', '/courses.html',
  '/quiz.js', '/pwa.js', '/manifest.json',
  '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png',
  '/favicon-16.png', '/favicon-32.png', '/favicon.ico'
];

function timeout(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    const save = (async () => {
      await Promise.all(CORE.map(async (url) => {
        try { await cache.add(new Request(url, { cache: 'reload' })); } catch (e) { /* one missing file must not break install */ }
      }));
    })();
    /* A slow file must never hold the new version hostage: after 10 s we go live
       with whatever is saved and the rest fills in from normal use. */
    await Promise.race([save, timeout(10000)]);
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

/* Navigations: hand back the saved page immediately and refresh it in the background.
   Waiting on the network (the old code waited up to 5 s) left the app on a blank screen
   on a slow phone connection. */
async function navigationResponse(event, request) {
  const cache = await caches.open(VERSION);
  const url = new URL(request.url);
  /* One saved shell serves every query string on the same path. */
  const key = url.origin + url.pathname;

  /* no-store: the browser's own HTTP cache must not hand us a stale page again. */
  const refresh = fetch(request, { cache: 'no-store' }).then((response) => {
    if (response && response.ok) cache.put(key, response.clone());
    return response;
  }).catch(() => null);

  const cached = (await cache.match(key)) ||
    (await cache.match(url.pathname)) ||
    (await cache.match('/index.html'));

  if (cached) {
    event.waitUntil(refresh);
    return cached;
  }

  /* First ever visit, nothing saved yet: give the network a short, fixed window. */
  const fresh = await Promise.race([refresh, timeout(6000).then(() => null)]);
  if (fresh) return fresh;
  return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>ميس آية</title><body style="margin:0;font-family:system-ui,Arial;background:#fbf9ff;color:#1b1340;'
    + 'display:flex;align-items:center;justify-content:center;height:100vh;text-align:center">'
    + '<div><h1 style="font-size:22px">تعذر تحميل الصفحة</h1>'
    + '<p style="color:#5a5480">اتأكد من الإنترنت وجرب تاني.</p>'
    + '<button onclick="location.reload()" style="background:#2b1a7a;color:#fff;border:0;border-radius:30px;'
    + 'padding:12px 26px;font-size:16px;font-weight:800">إعادة المحاولة</button></div></body></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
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
    event.respondWith(navigationResponse(event, request));
  } else {
    event.respondWith(staleWhileRevalidate(request));
  }
});
