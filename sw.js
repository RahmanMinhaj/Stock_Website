// ============================================
// BEML Service Worker — Cache-First Strategy
// ফাইলটি সার্ভারের রুটে রাখুন: /sw.js
// ============================================

const CACHE_NAME = 'beml-cache-v1';

// প্রথমবার ক্যাশ হবে এই ফাইলগুলো
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/BEM_favicon.ico',
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=DM+Sans:wght@400;500&display=swap'
];

// ===== INSTALL: প্রি-ক্যাশ =====
self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(PRECACHE_URLS).catch(function(err) {
        console.warn('Pre-cache partial fail (OK):', err);
      });
    })
  );
});

// ===== ACTIVATE: পুরোনো cache মুছুন =====
self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE_NAME; })
            .map(function(k) { return caches.delete(k); })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

// ===== FETCH: Cache-first, তারপর Network =====
self.addEventListener('fetch', function(event) {
  var req = event.request;

  // শুধু GET request ক্যাশ করুন
  if (req.method !== 'GET') return;

  // Chrome extension বা non-http বাদ দিন
  if (!req.url.startsWith('http')) return;

  event.respondWith(
    caches.match(req).then(function(cached) {
      if (cached) {
        // ক্যাশ থেকে সরাসরি দিন, পাশাপাশি background-এ আপডেট করুন
        var fetchPromise = fetch(req).then(function(networkResp) {
          if (networkResp && networkResp.status === 200) {
            caches.open(CACHE_NAME).then(function(cache) {
              cache.put(req, networkResp.clone());
            });
          }
          return networkResp;
        }).catch(function() {});
        return cached;
      }

      // ক্যাশে নেই — নেটওয়ার্ক থেকে আনুন এবং ক্যাশ করুন
      return fetch(req).then(function(response) {
        if (!response || response.status !== 200 || response.type === 'opaque') {
          return response;
        }
        var toCache = response.clone();
        caches.open(CACHE_NAME).then(function(cache) {
          cache.put(req, toCache);
        });
        return response;
      }).catch(function() {
        // Offline fallback — HTML পেলে মূল পেজ দিন
        if (req.headers.get('accept') && req.headers.get('accept').includes('text/html')) {
          return caches.match('/') || caches.match('/index.html');
        }
      });
    })
  );
});
