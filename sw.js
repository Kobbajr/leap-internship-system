const CACHE = 'leap-static-v15';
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
  '/Image/founder-lim-kok-wing.jpg?v=2',
  '/Image/leap-guide.mp4'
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

  const range = request.headers.get('range');
  if (range) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (!cached) return fetch(request);
        return cached.arrayBuffer().then((buffer) => {
          const parts = /bytes=(\d*)-(\d*)/.exec(range) || [],
            start = parts[1] ? parseInt(parts[1], 10) : 0,
            end = Math.min(parts[2] ? parseInt(parts[2], 10) : buffer.byteLength - 1, buffer.byteLength - 1);
          if (start >= buffer.byteLength || end < start) return fetch(request);
          return new Response(buffer.slice(start, end + 1), {
            status: 206,
            statusText: 'Partial Content',
            headers: {
              'Content-Type': cached.headers.get('Content-Type') || 'application/octet-stream',
              'Content-Range': `bytes ${start}-${end}/${buffer.byteLength}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': String(end - start + 1),
            },
          });
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok && response.status !== 206) {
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
