/* 저장소 계층 — 설정·읽음·표시·이어 듣기 위치(로컬스토리지) + 내 성경 파일(IndexedDB, 기기 로컬 전용)
   신구약 성경읽기 v1.3.1 */
(function (root) {
  'use strict';

  var KEYS = {
    settings: 'kb.settings.v1',
    read: 'kb.read.v1',
    marks: 'kb.marks.v1',
    plan: 'kb.plan.v1',
    customMeta: 'kb.custom.meta.v1',
    ttsResume: 'kb.ttsResume.v1'      // v1.3.1: 소리 듣기 이어 듣기 위치 { book, chapter, verse, ts }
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

  // ── IndexedDB (내 성경 번역본 + AI 음성 캐시) ─────────────────
  // v1.2.0: 버전 1 → 2 업그레이드 — 기존 'bibles' 저장소는 그대로 두고
  //         'tts_audio'(Google Cloud TTS 합성 MP3 캐시) 저장소를 새로 만든다.
  var DB_NAME = 'korea-bible-db';
  var DB_VER = 2;
  var STORE = 'bibles';
  var TTS_STORE = 'tts_audio';
  var TTS_MAX = 300;               // 최근 300절 LRU 유지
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
          if (!db.objectStoreNames.contains(TTS_STORE)) db.createObjectStore(TTS_STORE, { keyPath: 'key' });
        };
        req.onsuccess = function () {
          var db = req.result;
          try {
            // 다른 탭이 DB를 업그레이드하려 할 때 이 연결을 닫아 막히지 않게 한다
            db.onversionchange = function () { try { db.close(); } catch (e) {} dbPromise = null; };
          } catch (e) {}
          resolve(db);
        };
        req.onerror = function () { dbPromise = null; reject(req.error || new Error('IndexedDB를 열지 못했습니다.')); };
        req.onblocked = function () { reject(new Error('IndexedDB가 다른 창에서 사용 중입니다.')); };
      } catch (e) { reject(e); }
    });
    return dbPromise;
  }

  function tx(mode, fn, storeName) {
    var name = storeName || STORE;
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(name, mode);
        var store = t.objectStore(name);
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

  // ── AI 음성 캐시 (tts_audio store, LRU 최근 300절) ─────────────
  // v1.3.0: 무료 AI 음성('e|…')과 Google Cloud AI 음성('g|…')이 같은 저장소를 나눠 쓴다.
  // 레코드: { key: 'e|책:장:절|목소리|배속' 또는 'g|책:장:절|목소리|배속', blob: Blob, ts: 사용시각, text?, voice?, rate? }
  function ttsGet(key) {
    if (!key) return Promise.resolve(null);
    return tx('readonly', function (store) {
      return { __req: store.get(String(key)) };
    }, TTS_STORE).then(function (rec) {
      if (rec && rec.blob) {
        // 캐시 히트 → 최근 사용 시각 갱신 (LRU)
        rec.ts = Date.now();
        tx('readwrite', function (store2) { return { __req: store2.put(rec) }; }, TTS_STORE).catch(function () {});
      }
      return rec || null;
    });
  }

  function ttsPrune(max) {
    max = max > 0 ? max : TTS_MAX;
    return tx('readonly', function (store) {
      return { __req: store.getAll() };
    }, TTS_STORE).then(function (all) {
      if (!all || all.length <= max) return 0;
      all.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
      var remove = all.slice(0, all.length - max);
      return tx('readwrite', function (store) {
        for (var i = 0; i < remove.length; i++) {
          try { store.delete(remove[i].key); } catch (e) {}
        }
        return remove.length;
      }, TTS_STORE).then(function () { return remove.length; });
    });
  }

  function ttsPut(record) {
    if (!record || !record.key) return Promise.reject(new Error('캐시 키가 없습니다.'));
    var rec = {
      key: String(record.key),
      blob: record.blob,
      ts: Date.now()
    };
    if (record.text) rec.text = String(record.text);
    if (record.voice) rec.voice = String(record.voice);
    if (record.rate) rec.rate = record.rate;
    return tx('readwrite', function (store) {
      return { __req: store.put(rec) };
    }, TTS_STORE).then(function () {
      return ttsPrune(TTS_MAX).then(function () { return rec; });
    });
  }

  function ttsCount() {
    return tx('readonly', function (store) {
      return { __req: store.count() };
    }, TTS_STORE);
  }

  function ttsClear() {
    return tx('readwrite', function (store) {
      return { __req: store.clear() };
    }, TTS_STORE).then(function () { return true; });
  }

  function ttsPruneNow(max) { return ttsPrune(max || TTS_MAX); }

  // ── 소리 듣기 이어 듣기 위치 (v1.3.1) ─────────────────────────────
  // 마지막으로 듣던 절 { book, chapter, verse, ts } — localStorage 키 kb.ttsResume.v1
  function getTtsResume() {
    var v = load(KEYS.ttsResume, null);
    if (!v || typeof v !== 'object') return null;
    var book = parseInt(v.book, 10), chapter = parseInt(v.chapter, 10), verse = parseInt(v.verse, 10);
    if (!(book >= 1 && book <= 66) || !(chapter >= 1) || !(verse >= 1)) return null;
    return { book: book, chapter: chapter, verse: verse, ts: Number(v.ts) || 0 };
  }
  function setTtsResume(pos) {
    if (!pos) return false;
    var book = parseInt(pos.book, 10), chapter = parseInt(pos.chapter, 10), verse = parseInt(pos.verse, 10);
    if (!(book >= 1 && book <= 66) || !(chapter >= 1) || !(verse >= 1)) return false;
    return save(KEYS.ttsResume, { book: book, chapter: chapter, verse: verse, ts: Number(pos.ts) || Date.now() });
  }
  function clearTtsResume() { remove(KEYS.ttsResume); }

  root.BStore = {
    KEYS: KEYS,
    load: load,
    save: save,
    remove: remove,
    // 이어 듣기 위치 (localStorage kb.ttsResume.v1)
    getTtsResume: getTtsResume,
    setTtsResume: setTtsResume,
    clearTtsResume: clearTtsResume,
    putBible: putBible,
    getBible: getBible,
    deleteBible: deleteBible,
    listBibleIds: listBibleIds,
    // AI 음성 캐시 (IndexedDB korea-bible-db > tts_audio)
    DB_NAME: DB_NAME,
    DB_VER: DB_VER,
    TTS_STORE: TTS_STORE,
    TTS_MAX: TTS_MAX,
    ttsGet: ttsGet,
    ttsPut: ttsPut,
    ttsCount: ttsCount,
    ttsClear: ttsClear,
    ttsPrune: ttsPruneNow
  };
})(typeof window !== 'undefined' ? window : globalThis);
