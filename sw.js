/* 서비스 워커 — 오프라인 캐시 (신구약 성경읽기 v1.8.2) */
'use strict';

const VERSION = 'v1.8.2';
const CACHE_NAME = 'korea-bible-' + VERSION;
// v1.8.2: 셸 캐시 이름만 korea-bible-v1.8.2 로 올린다 — 데이터 캐시(korea-bible-data-v1)는 분리 유지
// v1.8.1: 셸 캐시 이름만 korea-bible-v1.8.1 로 올린다 — 데이터 캐시(korea-bible-data-v1)는 분리 유지
// v1.8.0: 셸 캐시 이름만 korea-bible-v1.8.0 으로 올린다 — 데이터 캐시(korea-bible-data-v1)는 분리 유지
// v1.7.10: 셸 캐시 이름만 korea-bible-v1.7.10 으로 올린다 — 데이터 캐시(korea-bible-data-v1)는 분리 유지
// v1.7.9: 본문 데이터(4.3MB)는 앱 버전과 분리된 데이터 전용 캐시에 둔다 — 앱 버전이 올라도 있으면 그대로 재사용한다
const DATA_CACHE_NAME = 'korea-bible-data-v1';
const DATA_PATH = './data/krv.json';

// 앱 셸(필수) — 설치 시 cache:'reload' 로 새 버전을 받는다.
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './js/books.js',
  './js/store.js',
  './js/parser.js',
  './js/plan.js',
  './js/rj-plan.js',
  './js/tts.js',
  './js/app.js'
];

// 아이콘 등 비필수 자산 — 하나하나 따로 받아 개별 실패가 전체 설치를 깨지 않게 한다
const OPTIONAL_ASSETS = [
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
      return cache.addAll(APP_SHELL.map(function (url) { return new Request(url, { cache: 'reload' }); })).then(function () {
        return Promise.all(OPTIONAL_ASSETS.map(function (url) {
          return cache.add(new Request(url, { cache: 'reload' })).catch(function () { return null; });
        }));
      });
    }).then(function () {
      // 데이터 캐시: 이미 받아 둔 본문이 있으면 그대로 재사용하고, 없을 때만 새로 받는다
      return caches.open(DATA_CACHE_NAME).then(function (dcache) {
        return dcache.match(DATA_PATH, { ignoreSearch: true }).then(function (have) {
          if (have) return null;
          return dcache.add(new Request(DATA_PATH, { cache: 'reload' })).catch(function () { return null; });
        });
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        // 이전 앱 셸 캐시만 정리하고 데이터 캐시(korea-bible-data-v1)는 남긴다
        if (k.indexOf('korea-bible-') === 0 && k !== CACHE_NAME && k !== DATA_CACHE_NAME) return caches.delete(k);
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

  // 본문 데이터는 데이터 전용 캐시에서 꺼내고, 없으면 받아서 저장한다
  if (/\/data\/krv\.json$/.test(url.pathname)) {
    event.respondWith(
      caches.open(DATA_CACHE_NAME).then(function (dcache) {
        return dcache.match(req, { ignoreSearch: true }).then(function (cached) {
          if (cached) return cached;
          return fetch(req).then(function (resp) {
            if (resp && resp.ok && resp.type === 'basic') {
              try { dcache.put(req, resp.clone()); } catch (e) {}
            }
            return resp;
          });
        });
      })
    );
    return;
  }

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
