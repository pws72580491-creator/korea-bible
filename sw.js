/* 서비스 워커 — 오프라인 캐시 (신구약 성경읽기 v1.7.7) */
'use strict';

const VERSION = 'v1.7.7';
const CACHE_NAME = 'korea-bible-' + VERSION;

// 앱 셸 전체를 설치 시 미리 캐시한다.
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './data/krv.json',
  './js/books.js',
  './js/store.js',
  './js/parser.js',
  './js/plan.js',
  './js/rj-plan.js',
  './js/tts.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/favicon-64.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL.map(function (url) { return new Request(url, { cache: 'reload' }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf('korea-bible-') === 0 && k !== CACHE_NAME) return caches.delete(k);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (event) {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  event.respondWith(function () {
    return caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached; // 캐시 우선(오프라인에서도 즉시 동작)
        return fetch(req).then(function (resp) {
          if (resp && resp.ok && resp.type === 'basic') {
            try { cache.put(req, resp.clone()); } catch (e) {}
          }
          return resp;
        }).catch(function (err) {
          // 오프라인이고 캐시에 없는 페이지 이동 요청이면 앱 셸(index.html)로
          if (req.mode === 'navigate') {
            return cache.match('./index.html').then(function (idx) {
              if (idx) return idx;
              throw err;
            });
          }
          throw err;
        });
      });
    });
  }());
});
