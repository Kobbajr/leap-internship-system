const CACHE = 'leap-static-v11';
const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/css/style.css',
  '/js/helpers.js',
  '/js/shell.js',
  '/js/student.js',
  '/js/staff.js',
  '/js/auth.js',
  '/js/config.js',
  '/js/supabase.js',
  '/js/live-data.js',
  '/js/engagement.js',
  '/js/vendor/qrcode.js',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/Image/Splashscreen_logo_transparent.png',
  '/Image/Badge_Transparent.png',
  '/Image/Badge_name.png',
  '/Image/landing-hero.jpg?v=2',
  '/Image/landing-guide.jpg',
  '/Image/landing-campus.jpg?v=2',
  '/Image/founder-lim-kok-wing.jpg?v=2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(PRECACHE.map((path) => cache.add(new Request(path, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/index.html')));
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
