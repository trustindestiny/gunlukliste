/*
  Günlük Liste service worker.
  - Supabase'e giden hiçbir isteğe DOKUNMAZ (bulut eşitlemesi doğrudan ağdan yapılır).
  - Uygulama dosyaları için "önce ağ" kullanır: internet varken her açılışta en güncel sürüm gelir,
    eski sürümün bir bilgisayarda takılı kalması engellenir. İnternet yoksa son kopya açılır.
*/
const CACHE = 'gunlukliste-shell-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './mobile-print.js', './vendor/html2canvas-1.4.1.min.js', './vendor/jspdf-2.5.2.umd.min.js', './icons/icon-192.png', './icons/icon-512.png'];
const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Supabase (veritabanı, canlı bağlantı) ve diğer dış adresler: hiç müdahale etme.
  if (url.hostname.endsWith('supabase.co') || url.hostname.endsWith('supabase.in')) return;

  // Sürümü sabit Supabase kütüphanesi: önbellekten ver (çevrimdışı açılış için).
  if (req.url.startsWith(SUPABASE_JS)) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res;
      }))
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Uygulama dosyaları: önce ağ, olmazsa önbellek.
  event.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});
