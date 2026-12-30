// NuestrApp - Service Worker para caché offline PWA
// La versión se inyecta automáticamente en cada build (ver postbuild en package.json)
const CACHE_NAME = 'nuestrapp-__BUILD_DATE__';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/assets/icons/logo-playa-192.png',
  '/assets/icons/logo-playa-512.png',
];

// Instalación: cachear assets estáticos esenciales
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(STATIC_ASSETS).then(() =>
        // Guardar también los archivos de esta versión, para que abra sin conexión
        fetch('/version.json', { cache: 'no-store' })
          .then((res) => res.json())
          .then(({ archivos }) => cache.addAll(archivos.map((a) => a.url)))
          .catch(() => {})
      )
    )
  );
  self.skipWaiting();
});

// Activación: limpiar cachés viejos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: Network First para API/Firestore, Cache First para assets estáticos
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // No interceptar peticiones a Firebase/Firestore
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('fonts.g') ||
    event.request.method !== 'GET'
  ) {
    return;
  }

  // Para navegación (HTML), Network First con fallback a index.html
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match('/index.html')
      )
    );
    return;
  }

  // La versión publicada siempre se consulta en el servidor
  if (url.pathname === '/version.json') return;

  // Datos que cambian con el mismo nombre (catálogo de precios): Network First
  if (url.origin === self.location.origin && url.pathname.endsWith('.json')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Para assets estáticos: Cache First
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});
