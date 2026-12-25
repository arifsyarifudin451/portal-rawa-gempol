/* sw.js — service worker Portal SD N Rawa Gempol.
   Aset statis: cache-dulu + segarkan di latar. Navigasi: jaringan-dulu, cadangan offline.
   Permintaan ke API Google Apps Script TIDAK PERNAH di-cache. Naikkan VERSI setiap rilis. */
var VERSI = 'rg-1.0.0';
var ASET = ['./', './index.html', './admin.html', './css/app.css?v=1.0.0', './css/admin.css?v=1.0.0', './js/config.js?v=1.0.0', './js/core.js?v=1.0.0', './js/publik.js?v=1.0.0',
  './js/admin.js?v=1.0.0', './js/admin-modul.js?v=1.0.0', './js/qr.js?v=1.0.0', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/favicon.svg'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== VERSI; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/script\.google(usercontent)?\.com$/.test(url.hostname) || url.hostname.indexOf('googleusercontent.com') > -1 || url.hostname === 'drive.google.com') return;   // API & gambar Drive: langsung jaringan
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) { var c = r.clone(); caches.open(VERSI).then(function (x) { x.put(req, c); }); return r; }).catch(function () { return caches.match(req).then(function (m) { return m || caches.match(url.pathname.indexOf('admin') > -1 ? './admin.html' : './index.html'); }); }));
    return;
  }
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) || url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open(VERSI).then(function (c) {
      return c.match(req).then(function (m) {
        var jar = fetch(req).then(function (r) { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(function () { return m; });
        return m || jar;
      });
    }));
  }
});
