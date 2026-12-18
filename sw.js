/* Allgemeine – Service Worker: macht die App offline nutzbar.
   Bei jeder Änderung an Dateien VERSION erhöhen, damit das Update ankommt.
   Der Spielfortschritt liegt im localStorage und ist davon nicht betroffen. */
const VERSION = 'allgemeine-v1.1.0';
const DATEIEN = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/themen.js',
  './js/app.js',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './fragen/level01.js',
  './fragen/level02.js',
  './fragen/level03.js',
  './fragen/level04.js',
  './fragen/level05.js',
  './fragen/level06.js',
  './fragen/level07.js',
  './fragen/level08.js',
  './fragen/level09.js',
  './fragen/level10.js',
  './fragen/level11.js',
  './fragen/level12.js',
  './fragen/level13.js',
  './fragen/level14.js',
  './fragen/level15.js',
  './fragen/level16.js',
  './fragen/level17.js',
  './fragen/level18.js',
  './fragen/level19.js',
  './fragen/level20.js',
  './fragen/level21.js',
  './fragen/level22.js',
  './fragen/level23.js',
  './fragen/level24.js',
  './fragen/level25.js',
  './fragen/level26.js',
  './fragen/level27.js',
  './fragen/level28.js',
  './fragen/level29.js',
  './fragen/level30.js',
  './fragen/level31.js',
  './fragen/level32.js',
  './fragen/level33.js',
  './fragen/level34.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(DATEIEN.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((treffer) => {
        if (treffer) return treffer;
        return fetch(req).then((antwort) => {
          if (antwort && antwort.ok) cache.put(req, antwort.clone());
          return antwort;
        }).catch(() => {
          if (req.mode === 'navigate') return cache.match('./index.html');
          return Response.error();
        });
      })
    )
  );
});
