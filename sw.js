/* Tabia'S Sound · Control de Stock — service worker del modo sin conexión (16/12/2026).
   Guarda la página y las librerías para que la app abra sin internet.
   - La página (index.html): primero la red; si no hay, la última copia guardada.
   - Librerías y fuentes de CDN (versiones fijas): primero la copia guardada.
   - Los datos (Supabase) NO pasan por acá: los maneja la app (copia local + cola). */
const VERSION = 'stock-shell-v1';
const SHELL = ['./', './index.html', './favicon-64.png', './icon-192.png', './apple-touch-icon.png'];
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('stock-shell-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  // Página: red primero, copia si no hay red
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) { const cp = res.clone(); caches.open(VERSION).then((c) => c.put('./index.html', cp)); }
        return res;
      }).catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }
  // Librerías y fuentes: copia primero
  if (CDN.test(url)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); }
        return res;
      }))
    );
    return;
  }
  // Íconos de la propia app
  if (url.startsWith(self.registration.scope) && /\.(png|ico|svg)$/.test(url)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});
