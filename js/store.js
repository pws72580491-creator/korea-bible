/* 저장소 계층 — 설정·읽음·표시(로컬스토리지) + 내 성경 파일(IndexedDB, 기기 로컬 전용) */
(function (root) {
  'use strict';

  var KEYS = {
    settings: 'kb.settings.v1',
    read: 'kb.read.v1',
    marks: 'kb.marks.v1',
    plan: 'kb.plan.v1',
    customMeta: 'kb.custom.meta.v1'
  };

  var mem = {};
  var ls = (function () {
    try {
      var t = '__kb_test__';
      root.localStorage.setItem(t, '1');
      root.localStorage.removeItem(t);
      return root.localStorage;
    } catch (e) { return null; }
  })();

  function load(key, def) {
    try {
      var raw = ls ? ls.getItem(key) : (mem[key] != null ? mem[key] : null);
      if (raw == null) return def;
      var v = JSON.parse(raw);
      return v == null ? def : v;
    } catch (e) { return def; }
  }
  function save(key, value) {
    var raw = JSON.stringify(value);
    try { if (ls) ls.setItem(key, raw); else mem[key] = raw; return true; } catch (e) { return false; }
  }
  function remove(key) {
    try { if (ls) ls.removeItem(key); else delete mem[key]; } catch (e) {}
  }

  // ── IndexedDB (내 성경 번역본 전용) ──────────────────────────────────
  var DB_NAME = 'korea-bible-db';
  var DB_VER = 1;
  var STORE = 'bibles';
  var dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      try {
        if (!root.indexedDB) { reject(new Error('이 브라우저는 IndexedDB를 지원하지 않습니다.')); return; }
        var req = root.indexedDB.open(DB_NAME, DB_VER);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error('IndexedDB를 열지 못했습니다.')); };
        req.onblocked = function () { reject(new Error('IndexedDB가 다른 창에서 사용 중입니다.')); };
      } catch (e) { reject(e); }
    });
    return dbPromise;
  }

  function tx(mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, mode);
        var store = t.objectStore(STORE);
        var result;
        try { result = fn(store); } catch (e) { reject(e); return; }
        t.oncomplete = function () { resolve(result && result.__req ? result.__req.result : result); };
        t.onerror = function () { reject(t.error || new Error('IndexedDB 저장 오류')); };
        t.onabort = function () { reject(t.error || new Error('IndexedDB 작업이 취소되었습니다.')); };
      });
    });
  }

  function putBible(record) {
    return tx('readwrite', function (store) {
      var req = store.put(record);
      return { __req: req };
    });
  }
  function getBible(id) {
    return tx('readonly', function (store) {
      return { __req: store.get(id) };
    });
  }
  function deleteBible(id) {
    return tx('readwrite', function (store) {
      var req = store.delete(id);
      return { __req: req };
    });
  }
  function listBibleIds() {
    return tx('readonly', function (store) {
      return { __req: store.getAllKeys() };
    });
  }

  root.BStore = {
    KEYS: KEYS,
    load: load,
    save: save,
    remove: remove,
    putBible: putBible,
    getBible: getBible,
    deleteBible: deleteBible,
    listBibleIds: listBibleIds
  };
})(typeof window !== 'undefined' ? window : globalThis);
