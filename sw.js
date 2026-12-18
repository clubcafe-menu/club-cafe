// Miniatures versionnées en cache, requêtes réseau prioritaires pour les prix et les fichiers du site.
importScripts('./js/thumbnails.js');
const CACHE = "club-cafe-v44";
const ASSETS = [
  "./",
  "./index.html",
  "./favicon.ico",
  "./images/icon-192.png",
  "./images/apple-touch-icon.png",
  "./manifest.webmanifest",
  "./css/style.css",
  "./css/components.css",
  "./css/controls.css",
  "./css/layout.css",
  "./css/allergens.css",
  "./css/feedback.css",
  "./css/welcome.css",
  "./images/logo.png",
  "./js/data.js",
  "./js/snapshot.js",
  "./js/sheet-core.js",
  "./js/sheet.js",
  "./js/allergens.js",
  "./js/thumbnails.js",
  "./js/media.js",
  "./js/catalog.js",
  "./js/detail.js",
  "./js/favorites.js",
  "./js/search.js",
  "./js/navigation.js",
  "./js/storefront.js",
  "./js/app.js",
  "./js/feedback.js",
  "./js/welcome.js",
  "./js/install.js",
  "./images/icon-512.png"
];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(ASSETS.map(path => new Request(path, {cache:'reload'})));
  await warm(cache, self.CC_HOME_PREVIEWS || []);
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('club-cafe-') && k !== CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
})()));

async function remember(cache, req, response) {
  if (!response.ok || response.type !== 'basic') return;
  try { await cache.put(req, response); } catch { /* Quota atteint, conserver l'accès réseau. */ }
}

async function warm(cache, paths) {
  // Les miniatures sont facultatives et leur nom contient l’empreinte de la photo.
  await Promise.allSettled(paths.map(async path => {
    const req = new Request(new URL(path, self.registration.scope));
    if (await cache.match(req)) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(req, { cache: 'force-cache', signal:controller.signal });
      await remember(cache, req, response);
    } finally { clearTimeout(timeout); }
  }));
}

// La feuille publiée peut changer la sélection après l’installation.
self.addEventListener('message', event => {
  if (event.data?.type !== 'home' || !Array.isArray(event.data.paths)) return;
  const paths = event.data.paths.filter(p => /^images\/thumbs\/[a-f0-9]{16}\.webp$/.test(p)).slice(0,40);
  event.waitUntil(caches.open(CACHE).then(cache => warm(cache,paths)));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin ||
      !url.href.startsWith(self.registration.scope) || url.pathname.endsWith('/sw.js')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const thumb = /\/thumbs\/[a-f0-9]{16}\.webp$/.test(url.pathname);
    if (thumb) {
      const hit = await cache.match(req);
      if (hit) return hit;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), req.destination === 'image' ? 4500 : 8000);
    let response;
    try {
      response = await fetch(req, {cache:thumb ? 'default' : 'no-cache', signal:controller.signal});
      if (response.ok) {
        event.waitUntil(remember(cache, req, response.clone()));
        return response;
      }
    } catch { /* Hors ligne ou serveur injoignable. */ }
    finally { clearTimeout(timeout); }
    return (await cache.match(req, {ignoreSearch:true})) ||
      (req.mode === 'navigate' && await cache.match('./index.html')) || response || Response.error();
  })());
});
