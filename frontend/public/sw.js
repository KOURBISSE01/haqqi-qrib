const VERSION = 'haqqi-qrib-v12';
const SHELL_CACHE = `${VERSION}-shell`;
const API_CACHE = `${VERSION}-api`;
const SHELL = [
  '/', '/index.html', '/favicon.svg', '/manifest.webmanifest',
  '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png',
  '/favicon-32.png', '/favicon-48.png',
];

async function precacheShell() {
  const cache = await caches.open(SHELL_CACHE);
  await cache.addAll(SHELL);
  try {
    const response = await fetch('/index.html');
    const html = await response.text();
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
    if (assets.length > 0) await cache.addAll(assets);
  } catch {
    // Les assets seront mis en cache à la première visite en ligne.
  }
}

self.addEventListener('install', event => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => !key.startsWith(VERSION)).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    throw new Error('offline');
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/services') || url.pathname.startsWith('/mvp/letters/')) {
    event.respondWith(networkFirst(request, API_CACHE));
    return;
  }

  if (url.pathname.startsWith('/icon-') || url.pathname.startsWith('/logo-') || url.pathname === '/apple-touch-icon.png' || url.pathname.startsWith('/favicon')) {
    event.respondWith(caches.match(request, { ignoreVary: true }).then(cached => cached || fetch(request).then(response => {
      if (response.ok) caches.open(SHELL_CACHE).then(cache => cache.put(request, response.clone()));
      return response;
    })));
    return;
  }

  if (url.pathname.startsWith('/cases') || url.pathname.startsWith('/models') || url.pathname.startsWith('/mediators') || url.pathname.startsWith('/shares') || url.pathname.startsWith('/participants') || url.pathname.startsWith('/proposals') || url.pathname.startsWith('/actions') || url.pathname.startsWith('/voice') || url.pathname.startsWith('/mvp/analyze') || url.pathname.startsWith('/models')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, SHELL_CACHE).catch(async () => {
      const cache = await caches.open(SHELL_CACHE);
      return cache.match('/index.html');
    }));
    return;
  }

  event.respondWith(caches.match(request, { ignoreVary: true }).then(cached => cached || fetch(request).then(response => {
    if (response.ok) caches.open(SHELL_CACHE).then(cache => cache.put(request, response.clone()));
    return response;
  })));
});
