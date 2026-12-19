// Lưu app vào bộ nhớ đệm để mở được khi không có mạng. Đổi CACHE khi cập nhật phiên bản.
const CACHE = 'so-chi-tieu-v1.5.1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'vendor/exceljs.min.js',
  'icons/icon-v2-192.png', 'icons/icon-v2-512.png', 'icons/apple-touch-icon-v2.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Trang chính và mã app: có mạng thì lấy bản mới nhất, mất mạng thì dùng bản đã lưu
  const url = new URL(e.request.url);
  if (e.request.mode === 'navigate' || /\/(app\.js|style\.css|manifest\.webmanifest)$/.test(url.pathname)) {
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
