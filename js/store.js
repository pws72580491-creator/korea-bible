/* 저장소 계층 — 설정·읽음(장별 횟수·연도별 횟수·날짜별 횟수)·표시·이어 듣기 위치(구약·신약 별도 v1.7.0)·장별 재생 절 누적·Google TTS 월간 사용량(로컬스토리지) + 내 성경 파일(IndexedDB, 기기 로컬 전용)
   신구약 성경읽기 v1.8.2 */
/* v1.8.2: 버전 표기 1.8.2 (저장소 동작 변경 없음 — 보관함 메모 날짜 표시는 app.js·style.css)
/* v1.8.1: 버전 표기 1.8.1 (저장소 동작 변경 없음 — 대조 화면 스타일만 다듬음)
   v1.8.0: 버전 표기 1.8.0 (저장소 동작 변경 없음 — 성경 대조 설정은 app.js 가 kb.settings.v1 에 함께 저장)
   v1.7.10: 버전 표기 1.7.10 (저장소 동작 변경 없음)
   v1.7.9: (1) BStore.isPersistent() — localStorage 를 쓸 수 없어 메모리 폴백으로 동작하는지 노출 (앱이 시작 때 경고 안내)
             (2) storage 이벤트로 다른 탭의 읽음 기록 변경 시 캐시 무효화 · saveReadMap() 전에 저장소의 최신 readMap 과 3방향 장별 병합(count·years·days max)으로 다중 탭 덮어쓰기 방지 · setReadMap(map, force) 롤백용 강제 저장
           v1.7.8: 버전 표기 1.7.8 (저장소 동작 변경 없음) — v1.7.7: rawSet 실패(저장 공간 초과 등) 여부를 lastSaveOk 로 노출 · 저장 실패 시 incrementRead/decrementRead 는 메모리 상태를 저장 전으로 되돌림 */
(function (root) {
  'use strict';

  var KEYS = {
    settings: 'kb.settings.v1',
    read: 'kb.read.v1',
    marks: 'kb.marks.v1',
    plan: 'kb.plan.v1',
    customMeta: 'kb.custom.meta.v1',
    ttsResume: 'kb.ttsResume.v1',     // v1.3.1: 소리 듣기 이어 듣기 위치 { book, chapter, verse, ts } · v1.7.0: byTest { OT, NT } 구약·신약 별도 위치
    ttsPlayed: 'kb.ttsPlayed.v1',     // v1.6.1: 장별 실제 재생한 절 누적 { "1:1": { ver, total, verses: [1,2,…], ts } }
    googleUsage: 'kb_google_tts_usage' // v1.5.3: Google Cloud TTS 월간 글자 수·자동 전환 상태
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

  // v1.7.2: 손상된 저장 데이터 원본 보관 — load(key) 가 JSON.parse 에 실패하면 빈 값으로 넘어가 다음 저장 때 원본을 덮어쓰게 되므로,
  //   그 전에 원본 문자열을 key + '.corrupt_backup' 에 보관한다(그 키에 이미 보관본이 있으면 덮어쓰지 않음 — 최초 1회 보존).
  var CORRUPT_BACKUP_SUFFIX = '.corrupt_backup';
  function rawGet(key) {
    try { return ls ? ls.getItem(key) : (mem[key] != null ? mem[key] : null); } catch (e) { return null; }
  }
  var lastSaveOk = true;   // v1.7.7: 마지막 rawSet 시도 성공 여부 — 저장 공간 초과 등으로 실패하면 호출부가 BStore.lastSaveOk() 로 확인해 안내한다
  function rawSet(key, value) {
    try {
      if (ls) ls.setItem(key, value); else mem[key] = value;
      lastSaveOk = true;
      return true;
    } catch (e) {
      lastSaveOk = false;
      return false;
    }
  }
  function stashCorruptRaw(key, raw) {
    try {
      var bk = key + CORRUPT_BACKUP_SUFFIX;
      var prev = rawGet(bk);
      if (prev != null && prev !== '') return false;   // 이미 보관본이 있으면 그대로 둔다 (최초 1회만 보관)
      return rawSet(bk, raw);
    } catch (e) { return false; }
  }
  function load(key, def) {
    var raw;
    try {
      raw = rawGet(key);
      if (raw == null || raw === '') return def;
      var v = JSON.parse(raw);
      return v == null ? def : v;
    } catch (e) {
      // JSON 이 깨진 경우: 원본을 key + '.corrupt_backup' 에 보관한 뒤 지금까지처럼 기본값으로 넘어간다
      if (typeof raw === 'string' && raw !== '') stashCorruptRaw(key, raw);
      return def;
    }
  }
  function save(key, value) {
    var raw = JSON.stringify(value);
    return rawSet(key, raw);
  }
  function remove(key) {
    try { if (ls) ls.removeItem(key); else delete mem[key]; } catch (e) {}
  }
  // v1.7.2: 손상 복구 여부 확인 헬퍼 — kb.read.v1 · kb.marks.v1 등 어떤 키든 key(예: BStore.KEYS.read)로 묻는다
  function hasCorruptBackup(key) {
    var v = rawGet(String(key || '') + CORRUPT_BACKUP_SUFFIX);
    return v != null && v !== '';
  }
  function getCorruptBackup(key) {
    var v = rawGet(String(key || '') + CORRUPT_BACKUP_SUFFIX);
    return (v != null && v !== '') ? v : null;
  }
  function getCorruptBackupKeys() {
    var out = [];
    Object.keys(KEYS).forEach(function (name) {
      var k = KEYS[name];
      if (hasCorruptBackup(k)) out.push(k);
    });
    return out;
  }
  function clearCorruptBackup(key) {
    remove(String(key || '') + CORRUPT_BACKUP_SUFFIX);
    return true;
  }

  // v1.7.9: localStorage 를 쓸 수 없는 환경(사생활 보호 모드·저장 차단 등)이면 ls === null 이 되어 메모리(mem)로만 동작한다.
  //   앱이 시작 때 이 값으로 "저장되지 않음" 경고를 띄울 수 있게 노출한다.
  function isPersistent() { return ls !== null; }

  // ── 읽음 기록 · 회독/연간 몇 독 (v1.4.0) ──────────────────────────
  // kb.read.v1: { "1:1": { count: 2, years: { "2026": 2, "2025": 1 }, last: 1797592764696, days: { "2026-12-25": 2 } }, … }
  //  - count: 이 장을 누적으로 읽은 횟수(정수 >= 1, 항목이 없으면 0)
  //  - years: 연도별 읽은 횟수 { "2026": n, … }  (합 = count)
  //  - days (v1.5.9): 날짜별(로컬 YYYY-MM-DD) 읽은 횟수 { "2026-12-25": n, … } — 주간(월~일) 읽은 장수 계산용
  //    · days 가 없던 v1.5.8 이하 기록은 last(마지막으로 읽은 시각)의 날짜에 최소 1장으로 자동 이전한다
  //  - v1.3.1 이하 호환: 값이 숫자(timestamp) 또는 true/불리언이면 count=1 · 그 해 1회로 자동 이전한다.
  var CANON_CHAPTERS = [
    50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31,
    12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28,
    16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5,
    3, 5, 1, 1, 1, 22
  ]; // 66권 정경 장 수 — 합계 1,189장
  var TOTAL_CHAPTERS = 1189;

  function currentYear(now) { return (now ? new Date(now) : new Date()).getFullYear(); }
  function yearOfTs(ts) {
    var n = Number(ts);
    if (!(n > 0) || !isFinite(n)) return currentYear();
    if (n > 1e9 && n < 1e10) n = n * 1000;      // 초 단위 timestamp 도 허용
    var y = new Date(n).getFullYear();
    return (y >= 1900 && y <= 2200) ? y : currentYear();
  }
  function normalizeCount(n) {
    n = Math.floor(Number(n));
    return (n > 0 && isFinite(n)) ? n : 0;
  }
  function cleanReadKey(k) {
    var m = /^(\d{1,2}):(\d{1,3})$/.exec(String(k == null ? '' : k));
    if (!m) return null;
    var b = +m[1], c = +m[2];
    if (!(b >= 1 && b <= 66)) return null;
    if (!(c >= 1 && c <= CANON_CHAPTERS[b - 1])) return null;
    return b + ':' + c;
  }
  function normalizeYears(obj, count, fallbackYear) {
    var out = {}, sum = 0;
    if (obj && typeof obj === 'object') {
      Object.keys(obj).forEach(function (k) {
        var y = parseInt(k, 10);
        var v = normalizeCount(obj[k]);
        if (y >= 1900 && y <= 2200 && v > 0) {
          var ys = String(y);
          out[ys] = (out[ys] || 0) + v;
          sum += v;
        }
      });
    }
    if (sum === 0 && count > 0) {
      out[String(fallbackYear)] = count;
      sum = count;
    }
    return { years: out, sum: sum };
  }
  // v1.5.9: 날짜별 읽은 횟수(로컬 YYYY-MM-DD) · 주간(월요일~일요일) 범위 헬퍼
  function tsToMs(ts) {
    var n = Number(ts);
    if (!(n > 0) || !isFinite(n)) return 0;
    if (n > 1e9 && n < 1e10) n = n * 1000;        // 초 단위 timestamp 도 허용
    return n;
  }
  function localDateKey(when) {
    var d;
    if (when instanceof Date) {
      d = new Date(when.getTime());
    } else if (when == null) {
      d = new Date();
    } else {
      var ms = tsToMs(when);
      if (!(ms > 0)) return '';
      d = new Date(ms);
    }
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }
  var RE_DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
  // 이번 주 범위 — 월요일 00:00 ~ 일요일 23:59 (기기 로컬 시간). keys: [월, 화, 수, 목, 금, 토, 일]
  function weekInfo(now) {
    var d;
    if (now instanceof Date) d = new Date(now.getTime());
    else if (now == null) d = new Date();
    else d = new Date(tsToMs(now) || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));     // 일요일(0)은 6일 전, 월요일(1)은 0일 전
    var keys = [];
    for (var i = 0; i < 7; i++) keys.push(localDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i)));
    return { startKey: keys[0], endKey: keys[6], keys: keys };
  }
  function normalizeDays(obj) {
    var out = {};
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      Object.keys(obj).forEach(function (k) {
        if (!RE_DATE_KEY.test(k)) return;
        var n = normalizeCount(obj[k]);
        if (n > 0) out[k] = (out[k] || 0) + n;
      });
    }
    return out;
  }

  // 옛 형식(숫자·불리언)과 새 형식({count, years, last, days})을 모두 { count, years, last, days } 로 정규화.
  // 읽음이 0이면 null.
  function normalizeReadEntry(value, year) {
    var curY = year != null && isFinite(parseInt(year, 10)) ? parseInt(year, 10) : currentYear();
    var count = 0, years = {}, last = 0, ny, days = {}, hasDaysField = false;
    if (value && typeof value === 'object' && value.days && typeof value.days === 'object' && !Array.isArray(value.days)) {
      hasDaysField = true;
      days = normalizeDays(value.days);
    }
    if (value === true) {
      count = 1; years[String(curY)] = 1; last = Date.now();
    } else if (typeof value === 'number') {
      if (!(value > 0) || !isFinite(value)) return null;
      last = value; count = 1; years[String(yearOfTs(value))] = 1;
    } else if (value && typeof value === 'object') {
      if (value.count != null) {
        count = normalizeCount(value.count);
        last = normalizeCount(value.last || value.ts || value.t || 0);
        ny = normalizeYears(value.years, count, last ? yearOfTs(last) : curY);
        years = ny.years;
        count = ny.sum;                       // years 합과 count 를 일치시킨다
      } else if (value.ts != null || value.t != null) {
        last = normalizeCount(value.ts || value.t);
        if (!last) return null;
        count = 1; years[String(yearOfTs(last))] = 1;
      } else if (value.years && typeof value.years === 'object') {
        ny = normalizeYears(value.years, 0, curY);
        years = ny.years; count = ny.sum; last = normalizeCount(value.last || 0);
      }
    }
    if (count <= 0) return null;
    if (!hasDaysField && last > 0) {
      // v1.5.9: days 가 없던 v1.5.8 이하 기록 — last(마지막으로 읽은 시각)의 날짜에 최소 1장으로 이전해
      //          업그레이드 직후 이번 주 숫자가 0으로 비지 않게 한다. (days 필드가 이미 있으면 다시 채우지 않는다)
      var lk = localDateKey(last);
      if (lk) days[lk] = Math.max(days[lk] || 0, 1);
    }
    return { count: count, years: years, last: last, days: days };
  }

  var readMap = null;
  // v1.7.9: 다중 탭 병합 기준 — 이 탭이 마지막으로 저장소와 맞춘 raw 문자열과 그때의 지도.
  //   saveReadMap() 전에 저장소의 최신 값과 3방향 병합(이 탭만 바꿈→이 탭 값, 다른 탭만 바꿈→저장소 값, 둘 다 바꿈→장별 max)을 해
  //   두 탭에서 동시에 읽음 체크를 해도 서로의 기록을 덮어쓰지 않는다.
  var syncedReadRaw = null;
  var syncedReadMap = null;
  function normalizeReadMapObject(raw) {
    var out = {}, dirty = false;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      Object.keys(raw).forEach(function (k) {
        var key = cleanReadKey(k);
        if (!key) { dirty = true; return; }
        var v = raw[k];
        var ent = normalizeReadEntry(v);
        if (!ent) { dirty = true; return; }
        if (!(v && typeof v === 'object' && typeof v.count === 'number' && v.years && typeof v.years === 'object')) dirty = true;
        if (!(v && typeof v === 'object' && v.days && typeof v.days === 'object' && !Array.isArray(v.days))) dirty = true;   // v1.5.9: days 없는 옛 기록 저장
        if (key !== k) dirty = true;
        out[key] = ent;
      });
    } else if (raw != null && typeof raw === 'object') { dirty = true; }
    return { map: out, dirty: dirty };
  }
  function mapForJson(m) { return JSON.parse(JSON.stringify(m || {})); }
  function noteReadSynced() {
    syncedReadRaw = rawGet(KEYS.read);
    syncedReadMap = mapForJson(readMap || {});
  }
  function loadReadMap() {
    if (readMap) return readMap;
    var raw = load(KEYS.read, {});
    var norm = normalizeReadMapObject(raw);
    readMap = norm.map;
    if (norm.dirty) save(KEYS.read, readMap);   // 옛 데이터 → 새 형식으로 자동 이전 저장
    noteReadSynced();
    return readMap;
  }
  // 저장소에 실제로 들어 있는 최신 읽음 지도(캐시를 건드리지 않는다) — 병합용
  function peekDiskReadMap() {
    var raw;
    try { raw = ls ? ls.getItem(KEYS.read) : (mem[KEYS.read] != null ? mem[KEYS.read] : null); } catch (e) { raw = null; }
    if (raw == null || raw === '') return { raw: raw, map: {} };
    try { return { raw: raw, map: normalizeReadMapObject(JSON.parse(raw)).map }; }
    catch (e) { return { raw: raw, map: null }; }   // 깨진 저장소 — 병합하지 않고 이 탭 값을 저장한다
  }
  function readEntryEqual(a, b) { return JSON.stringify(a || null) === JSON.stringify(b || null); }
  // 같은 장을 두 탭이 각자 바꾼 경우 — count·years(연도별)·days(날짜별) 각각 더 큰 쪽(max)을 남긴다
  function mergeReadEntryMax(a, b) {
    if (!a) return mapForJson(b);
    if (!b) return mapForJson(a);
    var years = {};
    [a.years, b.years].forEach(function (ys) {
      if (!ys || typeof ys !== 'object') return;
      Object.keys(ys).forEach(function (k) { var n = normalizeCount(ys[k]); if (n > 0) years[k] = Math.max(years[k] || 0, n); });
    });
    var sum = 0;
    Object.keys(years).forEach(function (k) { sum += years[k]; });
    var count = Math.max(normalizeCount(a.count), normalizeCount(b.count), sum);
    if (count > sum) {
      var y = String(yearOfTs(Math.max(a.last || 0, b.last || 0)));
      years[y] = (years[y] || 0) + (count - sum);
    }
    var days = {};
    [a.days, b.days].forEach(function (dm) {
      if (!dm || typeof dm !== 'object') return;
      Object.keys(dm).forEach(function (k) {
        if (!RE_DATE_KEY.test(k)) return;
        var n = normalizeCount(dm[k]);
        if (n > 0) days[k] = Math.max(days[k] || 0, n);
      });
    });
    return { count: count, years: years, last: Math.max(a.last || 0, b.last || 0), days: days };
  }
  function mergeReadMaps3(base, ours, theirs) {
    base = base || {}; ours = ours || {}; theirs = theirs || {};
    var out = {}, keys = {};
    [base, ours, theirs].forEach(function (m) { Object.keys(m).forEach(function (k) { keys[k] = true; }); });
    Object.keys(keys).forEach(function (k) {
      var b = base[k] || null, o = ours[k] || null, t = theirs[k] || null;
      var oChanged = !readEntryEqual(o, b), tChanged = !readEntryEqual(t, b);
      var pick;
      if (oChanged && !tChanged) pick = o;
      else if (!oChanged && tChanged) pick = t;
      else if (oChanged && tChanged) pick = mergeReadEntryMax(o, t);
      else pick = o;
      if (pick) out[k] = pick;
    });
    return out;
  }
  // v1.7.9: force=true 면 저장소와의 병합 없이 이 지도로 덮어쓴다 (백업 복원 실패 롤백 등)
  function saveReadMap(force) {
    var cur = loadReadMap();
    var out = cur;
    if (!force) {
      var disk = peekDiskReadMap();
      if (disk.map) {
        if (syncedReadRaw === null) {
          out = mergeReadMaps3({}, cur, disk.map);
          readMap = out;
        } else if (disk.raw !== syncedReadRaw) {
          out = mergeReadMaps3(syncedReadMap || {}, cur, disk.map);
          readMap = out;
        }
      }
    }
    var ok = save(KEYS.read, out);
    if (ok) noteReadSynced();
    return ok;
  }
  function getReadMap() { return loadReadMap(); }
  function cloneReadMap() { return JSON.parse(JSON.stringify(loadReadMap())); }
  function setReadMap(map, force) {
    var out = {};
    if (map && typeof map === 'object') {
      Object.keys(map).forEach(function (k) {
        var key = cleanReadKey(k);
        if (!key) return;
        var ent = normalizeReadEntry(map[k]);
        if (ent) out[key] = ent;
      });
    }
    readMap = out;
    saveReadMap(force === true);
    return readMap;
  }
  function getReadEntry(b, c) {
    var key = cleanReadKey(b + ':' + c);
    if (!key) return null;
    return loadReadMap()[key] || null;
  }
  function getChapterReadCount(b, c) {
    var e = getReadEntry(b, c);
    return e ? e.count : 0;
  }
  function getChapterYearReadCount(b, c, year) {
    var e = getReadEntry(b, c);
    if (!e) return 0;
    var y = String(year != null ? parseInt(year, 10) : currentYear());
    return e.years[y] || 0;
  }
  // v1.6.7: 통독표 「오늘부터 다시 시작」 기준 시각(planResetAt / rjResetAt) 이후에 읽은 장만 완료로 세기 위한 도우미.
  //   장 엔트리의 last(마지막으로 읽은 시각 — v1.4.0부터 기록·백업에도 포함)를 그대로 쓴다.
  function getChapterLastRead(b, c) {
    var e = getReadEntry(b, c);
    return e ? (e.last || 0) : 0;
  }
  // v1.7.7: 저장 실패(저장 공간 초과 등) 시 메모리 속 읽음 지도를 저장 전 상태로 되돌린다 — 화면과 저장소가 어깞나지 않게
  function snapshotReadMapState() { return JSON.parse(JSON.stringify(loadReadMap())); }
  function incrementRead(b, c, year, now) {
    var key = cleanReadKey(b + ':' + c);
    if (!key) return 0;
    var m = loadReadMap();
    var snap = snapshotReadMapState();
    var base = (now instanceof Date) ? new Date(now.getTime()) : new Date(now != null ? (tsToMs(now) || Date.now()) : Date.now());
    if (isNaN(base.getTime())) base = new Date();
    var y = String(year != null && isFinite(parseInt(year, 10)) ? parseInt(year, 10) : base.getFullYear());
    var e = m[key] || { count: 0, years: {}, last: 0, days: {} };
    e.count += 1;
    e.years[y] = (e.years[y] || 0) + 1;
    e.last = base.getTime();
    if (!e.days || typeof e.days !== 'object') e.days = {};
    var dk = localDateKey(base);
    if (dk) e.days[dk] = (e.days[dk] || 0) + 1;   // v1.5.9: 오늘(로컬 YYYY-MM-DD) 읽은 횟수 +1
    m[key] = e;
    if (!saveReadMap()) { readMap = snap; return 0; }   // v1.7.7: 저장 실패 → 되돌림 (lastSaveOk()=false)
    return e.count;
  }
  function decrementRead(b, c, year, now) {
    var key = cleanReadKey(b + ':' + c);
    if (!key) return 0;
    var m = loadReadMap();
    var e = m[key];
    if (!e || e.count <= 0) return 0;
    var snap = snapshotReadMapState();
    var y = (year != null && isFinite(parseInt(year, 10))) ? String(parseInt(year, 10)) : null;
    if (!y || !(e.years[y] > 0)) {
      // 지정한 해(없으면 가장 최근 연도)에서 1회 차감
      var ks = Object.keys(e.years).filter(function (k) { return e.years[k] > 0; }).sort();
      y = ks.length ? ks[ks.length - 1] : null;
    }
    e.count -= 1;
    if (y && e.years[y] > 0) e.years[y] -= 1;
    if (y && !(e.years[y] > 0)) delete e.years[y];
    // v1.5.9: 날짜별 기록도 1회 차감 — 오늘에 기록이 있으면 오늘, 없으면 가장 최근 기록된 날짜에서 (0이면 키 삭제)
    if (e.days && typeof e.days === 'object') {
      var todayKey = localDateKey(now != null ? now : Date.now());
      var pick = (todayKey && e.days[todayKey] > 0) ? todayKey : null;
      if (!pick) {
        var dks = Object.keys(e.days).filter(function (k) { return e.days[k] > 0; }).sort();
        if (dks.length) pick = dks[dks.length - 1];
      }
      if (pick) {
        e.days[pick] -= 1;
        if (!(e.days[pick] > 0)) delete e.days[pick];
      }
    }
    if (e.count <= 0) {
      delete m[key];
      if (!saveReadMap()) { readMap = snap; return e.count + 1; }   // v1.7.7: 저장 실패 → 되돌림
      return 0;
    }
    // years 합이 count 와 어긋나지 않게 보정
    var sum = 0;
    Object.keys(e.years).forEach(function (k) { sum += e.years[k]; });
    if (sum !== e.count) {
      if (sum > e.count) {
        var over = sum - e.count;
        Object.keys(e.years).sort().reverse().forEach(function (k) {
          if (over <= 0) return;
          var cut = Math.min(e.years[k], over);
          e.years[k] -= cut; over -= cut;
          if (e.years[k] <= 0) delete e.years[k];
        });
      } else {
        var yy = String(yearOfTs(e.last || Date.now()));
        e.years[yy] = (e.years[yy] || 0) + (e.count - sum);
      }
    }
    m[key] = e;
    if (!saveReadMap()) { readMap = snap; return e.count + 1; }   // v1.7.7: 저장 실패 → 되돌림
    return e.count;
  }
  function toggleRead(b, c, year, now) {
    var cur = getChapterReadCount(b, c);
    if (cur === 0) return incrementRead(b, c, year, now);
    return decrementRead(b, c, year, now);
  }
  function clearRead(b, c) {
    var key = cleanReadKey(b + ':' + c);
    if (!key) return false;
    var m = loadReadMap();
    if (!m[key]) return false;
    delete m[key];
    saveReadMap();
    return true;
  }
  function setReadEntry(b, c, value, year) {
    var key = cleanReadKey(b + ':' + c);
    if (!key) return null;
    var m = loadReadMap();
    var ent = normalizeReadEntry(value, year);
    if (!ent) { delete m[key]; saveReadMap(); return null; }
    m[key] = ent;
    saveReadMap();
    return ent;
  }
  // 연도별·누적 완독(몇 독) 통계. 1,189장 모두를 k번 이상 읽으면 k독.
  // v1.5.9: 이번 주(월요일 00:00 ~ 일요일 23:59, 로컬) 읽은 장수(weekTotalChapterReads)도 함께 계산한다.
  function getReadingStats(year, now) {
    var base = (now instanceof Date) ? now : new Date(now != null ? (tsToMs(now) || Date.now()) : Date.now());
    if (isNaN(base.getTime())) base = new Date();
    var y = (year != null && isFinite(parseInt(year, 10))) ? parseInt(year, 10) : base.getFullYear();
    var ys = String(y);
    var m = loadReadMap();
    var totalCompleteReads = Infinity, yearCompleteReads = Infinity;
    var yearTotalChapterReads = 0, totalChapterReads = 0, readChapters = 0, yearReadChapters = 0;
    var b, c, key, ent, cnt, yc;
    for (b = 1; b <= 66; b++) {
      for (c = 1; c <= CANON_CHAPTERS[b - 1]; c++) {
        ent = m[b + ':' + c];
        cnt = ent ? ent.count : 0;
        yc = ent ? (ent.years[ys] || 0) : 0;
        if (cnt < totalCompleteReads) totalCompleteReads = cnt;
        if (yc < yearCompleteReads) yearCompleteReads = yc;
        if (cnt > 0) readChapters++;
        if (yc > 0) yearReadChapters++;
        totalChapterReads += cnt;
        yearTotalChapterReads += yc;
      }
    }
    if (!isFinite(totalCompleteReads)) totalCompleteReads = 0;
    if (!isFinite(yearCompleteReads)) yearCompleteReads = 0;
    var currentRound = totalCompleteReads + 1;
    var yearCurrentRound = yearCompleteReads + 1;
    var currentRoundDone = 0, yearCurrentRoundDone = 0;
    for (b = 1; b <= 66; b++) {
      for (c = 1; c <= CANON_CHAPTERS[b - 1]; c++) {
        ent = m[b + ':' + c];
        if (!ent) continue;
        if (ent.count >= currentRound) currentRoundDone++;
        if ((ent.years[ys] || 0) >= yearCurrentRound) yearCurrentRoundDone++;
      }
    }
    // v1.5.9: 주간(월~일) 읽은 장수 — 장별 days 의 이번 주 합계 (같은 장을 여러 번 읽으면 그만큼 합산)
    var wk = weekInfo(base);
    var weekDays = [0, 0, 0, 0, 0, 0, 0], weekTotalChapterReads = 0;
    var rkeys = Object.keys(m);
    for (var ri = 0; ri < rkeys.length; ri++) {
      var rent = m[rkeys[ri]];
      if (!rent) continue;
      if (rent.days && typeof rent.days === 'object') {
        var dmap = rent.days;
        for (var dk in dmap) {
          if (!Object.prototype.hasOwnProperty.call(dmap, dk)) continue;
          var idx = wk.keys.indexOf(dk);
          if (idx < 0) continue;
          var dn = normalizeCount(dmap[dk]);
          if (dn > 0) { weekDays[idx] += dn; weekTotalChapterReads += dn; }
        }
      } else if (rent.last > 0) {
        // 방어: days 필드가 아예 없는 옛 엔트리 — last 가 이번 주 안이면 최소 1장
        var idx2 = wk.keys.indexOf(localDateKey(rent.last));
        if (idx2 >= 0) { weekDays[idx2] += 1; weekTotalChapterReads += 1; }
      }
    }
    return {
      year: y,
      totalChapters: TOTAL_CHAPTERS,
      totalCompleteReads: totalCompleteReads,
      currentRound: currentRound,
      currentRoundDone: currentRoundDone,
      yearCompleteReads: yearCompleteReads,
      yearCurrentRound: yearCurrentRound,
      yearCurrentRoundDone: yearCurrentRoundDone,
      yearTotalChapterReads: yearTotalChapterReads,
      totalChapterReads: totalChapterReads,
      readChapters: readChapters,
      yearReadChapters: yearReadChapters,
      weekTotalChapterReads: weekTotalChapterReads,
      weekStart: wk.startKey,
      weekEnd: wk.endKey,
      weekDays: weekDays
    };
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

  // v1.6.3: 캐시된 음성 중 재생 오류(onerror)가 난 한 건만 지운다 — 손상된 blob 이 남아
  //         같은 절을 다시 들어도 계속 실패하던 문제(B6)를 없앤다. 다른 캐시·ttsPlayed 누적은 건드리지 않는다.
  function ttsDel(key) {
    if (!key) return Promise.resolve(false);
    return tx('readwrite', function (store) {
      return { __req: store.delete(String(key)) };
    }, TTS_STORE).then(function () { return true; }, function () { return false; });
  }

  function ttsClear() {
    return tx('readwrite', function (store) {
      return { __req: store.clear() };
    }, TTS_STORE).then(function () { return true; });
  }

  function ttsPruneNow(max) { return ttsPrune(max || TTS_MAX); }

  // ── 소리 듣기 이어 듣기 위치 (v1.3.1 · v1.7.0 구약/신약 분리) ─────────
  // localStorage 키 kb.ttsResume.v1 — 한 키 안에 전역 위치와 약속별 위치를 함께 둔다:
  //   { book, chapter, verse, ts,                            ← 마지막으로 듣던 절 (전역 · 예전 버전과 같은 자리)
  //     byTest: { OT: { book, chapter, verse, ts } | null,   ← v1.7.0: 구약(1~39권)에서 마지막으로 듣던 절
  //               NT: { book, chapter, verse, ts } | null } } ← v1.7.0: 신약(40~66권)에서 마지막으로 듣던 절
  //  - getTtsResume(book): book(1~66)을 주면 그 책이 속한 약속의 위치를 돌려준다. 약속별 위치가 아직 없으면(업그레이드 직후)
  //      전역 위치가 같은 약속일 때만 그 위치를 쓴다. book 을 주지 않으면 기존처럼 전역 위치를 돌려준다.
  //  - setTtsResume(pos): 전역 위치와 그 약속 자리를 함께 새로 쓴다 (다른 약속 자리는 그대로).
  //  - clearTtsResume(book): book 이 있으면 그 약속 자리만, 없으면 전역·약속별 모두 지운다 (기존 호출 호환).
  function testamentOfBook(b) { return b <= 39 ? 'OT' : 'NT'; }
  function normalizeTtsResume(v) {
    if (!v || typeof v !== 'object') return null;
    var book = parseInt(v.book, 10), chapter = parseInt(v.chapter, 10), verse = parseInt(v.verse, 10);
    if (!(book >= 1 && book <= 66) || !(chapter >= 1) || !(chapter <= CANON_CHAPTERS[book - 1]) || !(verse >= 1)) return null;
    return { book: book, chapter: chapter, verse: verse, ts: Number(v.ts) || 0 };
  }
  function loadTtsResumeState() {
    var v = load(KEYS.ttsResume, null);
    var st = { g: null, OT: null, NT: null };
    if (!v || typeof v !== 'object') return st;
    st.g = normalizeTtsResume(v);
    if (v.byTest && typeof v.byTest === 'object') {
      var ot = normalizeTtsResume(v.byTest.OT), nt = normalizeTtsResume(v.byTest.NT);
      if (ot && testamentOfBook(ot.book) === 'OT') st.OT = ot;
      if (nt && testamentOfBook(nt.book) === 'NT') st.NT = nt;
    }
    return st;
  }
  function saveTtsResumeState(st) {
    if (!st.g && !st.OT && !st.NT) { remove(KEYS.ttsResume); return true; }
    var obj = { byTest: { OT: st.OT || null, NT: st.NT || null } };
    if (st.g) { obj.book = st.g.book; obj.chapter = st.g.chapter; obj.verse = st.g.verse; obj.ts = st.g.ts; }
    return save(KEYS.ttsResume, obj);
  }
  function getTtsResume(book) {
    var st = loadTtsResumeState();
    var b = parseInt(book, 10);
    if (b >= 1 && b <= 66) {
      var T = testamentOfBook(b);
      if (st[T]) return st[T];
      if (st.g && testamentOfBook(st.g.book) === T) return st.g;
      return null;
    }
    return st.g;
  }
  function setTtsResume(pos) {
    if (!pos) return false;
    var rec = normalizeTtsResume({ book: pos.book, chapter: pos.chapter, verse: pos.verse, ts: Number(pos.ts) || Date.now() });
    if (!rec) return false;
    var st = loadTtsResumeState();
    st.g = rec;
    st[testamentOfBook(rec.book)] = rec;
    return saveTtsResumeState(st);
  }
  function clearTtsResume(book) {
    var b = parseInt(book, 10);
    if (!(b >= 1 && b <= 66)) { remove(KEYS.ttsResume); return true; }
    var st = loadTtsResumeState();
    var T = testamentOfBook(b);
    st[T] = null;
    if (st.g && testamentOfBook(st.g.book) === T) st.g = null;
    saveTtsResumeState(st);
    return true;
  }
  // v1.7.2: 백업용 이어 듣기 위치 — 저장 형태와 같은 모양({ byTest: { OT, NT }, book, chapter, verse, ts })으로 돌려준다. 위치가 하나도 없으면 null
  function getTtsResumeRaw() {
    var st = loadTtsResumeState();
    if (!st.g && !st.OT && !st.NT) return null;
    var obj = { byTest: { OT: st.OT || null, NT: st.NT || null } };
    if (st.g) { obj.book = st.g.book; obj.chapter = st.g.chapter; obj.verse = st.g.verse; obj.ts = st.g.ts; }
    return obj;
  }
  // v1.7.2: 백업의 ttsResume 을 검증해 현재 위치와 합친다 — 전역·구약·신약 자리마다 더 최근(ts) 쪽을 남긴다.
  //   잘못된 값(없는 책·장, 약속이 다른 자리 등)은 건너뛰고, 바뀐 것이 없으면 저장하지 않는다.
  //   돌려주는 값: 이번 복원으로 위치가 바뀌었으면 true.
  function restoreTtsResumeFromBackup(src) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return false;
    var cur = loadTtsResumeState();
    var before = JSON.stringify(cur);
    var g0 = cur.g;   // 병합 전 전역 위치 — 약속별 자리 비교 기준 (아래에서 cur.g 를 바꾸기 전에 비교한다)
    var incG = normalizeTtsResume(src);
    var by = (src.byTest && typeof src.byTest === 'object' && !Array.isArray(src.byTest)) ? src.byTest : null;
    if (by) {
      ['OT', 'NT'].forEach(function (T) {
        var inc = normalizeTtsResume(by[T]);
        if (!inc || testamentOfBook(inc.book) !== T) return;
        var curEff = cur[T] || (g0 && testamentOfBook(g0.book) === T ? g0 : null);
        if (!curEff || inc.ts > curEff.ts) cur[T] = inc;
      });
    }
    if (incG && (!g0 || incG.ts > g0.ts)) cur.g = incG;
    // 전역 위치는 세 자리 중 가장 최근 ts 로 맞춘다
    var newest = cur.g;
    ['OT', 'NT'].forEach(function (T) { if (cur[T] && (!newest || cur[T].ts > newest.ts)) newest = cur[T]; });
    if (newest) cur.g = newest;
    if (JSON.stringify(cur) === before) return false;
    saveTtsResumeState(cur);
    return true;
  }

  // ── 이어 듣기 합산용 — 장별 실제 재생한 절 누적 (v1.6.1) ──────────
  // localStorage kb.ttsPlayed.v1:
  //   { "1:1": { ver: "krv", total: 31, verses: [1, 2, 3, …], ts: 1797… }, … }
  //  - 장 중간에 멈췄다가 이어 들으면 나눠 들은 절을 합쳐 장 전체(100%)를 채웠는지 판정한다.
  //  - 번역본(ver)이 다르면 절 번호·절 수가 달라질 수 있으므로 이전 누적을 쓰지 않는다(다음 기록 시 새 ver로 교체).
  //  - 100% 를 채워 자동 읽음 +1 이 완료되면 그 장의 누적을 지운다(다음 회독은 0%부터).
  var TTS_PLAYED_MAX_CHAPTERS = 200;   // 최근 200개 장까지만 보관
  function cleanChapterKey(b, c) {
    return cleanReadKey(String(b == null ? '' : b) + ':' + String(c == null ? '' : c));
  }
  function normalizeTtsPlayedMap(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (k) {
      var ck = cleanReadKey(k);
      var rec = raw[k];
      if (!ck || !rec || typeof rec !== 'object') return;
      var vs = Array.isArray(rec.verses) ? rec.verses : [];
      var seen = {}, verses = [];
      for (var i = 0; i < vs.length; i++) {
        var n = Math.floor(Number(vs[i]));
        if (n >= 1 && n <= 1000 && !seen[n]) { seen[n] = true; verses.push(n); }
      }
      verses.sort(function (x, y) { return x - y; });
      var total = Math.floor(Number(rec.total));
      out[ck] = {
        ver: rec.ver != null ? String(rec.ver) : '',
        total: (total > 0 && total <= 1000) ? total : 0,
        verses: verses,
        ts: normalizeCount(rec.ts)
      };
    });
    return out;
  }
  function loadTtsPlayedMap() { return normalizeTtsPlayedMap(load(KEYS.ttsPlayed, {})); }
  function saveTtsPlayedMap(map) {
    if (Object.keys(map).length) save(KEYS.ttsPlayed, map);
    else remove(KEYS.ttsPlayed);
    return map;
  }
  function ttsPlayedGet(b, c, ver) {
    var key = cleanChapterKey(b, c);
    if (!key) return null;
    var rec = loadTtsPlayedMap()[key];
    if (!rec) return null;
    var want = ver != null ? String(ver) : '';
    if (String(rec.ver || '') !== want) return null;   // 다른 번역본 기록은 쓰지 않는다
    return { ver: rec.ver, total: rec.total, verses: rec.verses.slice(), ts: rec.ts };
  }
  function ttsPlayedAdd(b, c, ver, total, verses) {
    var key = cleanChapterKey(b, c);
    if (!key) return null;
    var add;
    if (Array.isArray(verses)) add = verses;
    else if (verses != null && isFinite(Number(verses))) add = [verses];
    else add = [];
    var want = ver != null ? String(ver) : '';
    var totalN = Math.floor(Number(total));
    if (!(totalN > 0 && totalN <= 1000)) totalN = 0;
    var map = loadTtsPlayedMap();
    var rec = map[key];
    var changed = false;
    if (!rec || String(rec.ver || '') !== want) {
      // 다른 번역본(또는 처음) → 새 기록으로 시작
      rec = { ver: want, total: totalN, verses: [], ts: 0 };
      changed = true;
    }
    var seen = {};
    for (var i = 0; i < rec.verses.length; i++) seen[rec.verses[i]] = true;
    for (var j = 0; j < add.length; j++) {
      var n = Math.floor(Number(add[j]));
      if (n >= 1 && n <= 1000 && !seen[n]) { seen[n] = true; rec.verses.push(n); changed = true; }
    }
    rec.verses.sort(function (x, y) { return x - y; });
    if (totalN && rec.total !== totalN) { rec.total = totalN; changed = true; }
    rec.ts = Date.now();
    map[key] = rec;
    // 최근 TTS_PLAYED_MAX_CHAPTERS 개 장만 유지 (오래된 기록부터 정리)
    var keys = Object.keys(map);
    if (keys.length > TTS_PLAYED_MAX_CHAPTERS) {
      keys.sort(function (x, y) { return (map[x].ts || 0) - (map[y].ts || 0); });
      var cut = keys.length - TTS_PLAYED_MAX_CHAPTERS;
      for (var q = 0; q < cut; q++) delete map[keys[q]];
      changed = true;
    }
    if (changed) saveTtsPlayedMap(map);
    return { ver: rec.ver, total: rec.total, verses: rec.verses.slice(), ts: rec.ts };
  }
  function ttsPlayedClear(b, c) {
    var key = cleanChapterKey(b, c);
    if (!key) return false;
    var raw = load(KEYS.ttsPlayed, null);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    if (!Object.prototype.hasOwnProperty.call(raw, key)) return false;
    delete raw[key];
    saveTtsPlayedMap(normalizeTtsPlayedMap(raw));
    return true;
  }
  function ttsPlayedClearAll() { remove(KEYS.ttsPlayed); return true; }

  // ── Google Cloud TTS 월간 사용량 · 자동 전환 상태 (v1.5.3) ──────────
  // localStorage kb_google_tts_usage:
  //   { month: 'YYYY-MM', chars: { neural: 0, wavenet: 0 }, fallback: false, fallbackReason: '' }
  //  - neural  : Neural2 · Chirp · Studio 계열 — 월 안전 상한 900,000자 (무료 100만 자의 90%)
  //  - wavenet : WaveNet · Standard 계열      — 월 안전 상한 3,500,000자 (무료 400만 자의 87.5%)
  //  - 달(YYYY-MM)이 바뀌면 사용량과 자동 전환 상태를 새 달 기준으로 자동 초기화한다.
  var GOOGLE_TTS_CAPS = { neural: 900000, wavenet: 3500000 };
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function googleUsageMonth(now) {
    var d = now ? new Date(now) : new Date();
    return d.getFullYear() + '-' + two(d.getMonth() + 1);
  }
  function normalizeGoogleUsage(raw) {
    var month = googleUsageMonth();
    var out = { month: month, chars: { neural: 0, wavenet: 0 }, fallback: false, fallbackReason: '' };
    if (!raw || typeof raw !== 'object') return out;
    if (raw.month !== month) return out;   // 달이 바뀌면 새 달 기준으로 초기화
    var ch = (raw.chars && typeof raw.chars === 'object') ? raw.chars : {};
    var n1 = Math.floor(Number(ch.neural)), n2 = Math.floor(Number(ch.wavenet));
    out.chars.neural = (n1 > 0 && isFinite(n1)) ? n1 : 0;
    out.chars.wavenet = (n2 > 0 && isFinite(n2)) ? n2 : 0;
    out.fallback = raw.fallback === true;
    out.fallbackReason = out.fallback ? (raw.fallbackReason === 'error' ? 'error' : 'limit') : '';
    return out;
  }
  function googleUsageLoad() {
    return normalizeGoogleUsage(load(KEYS.googleUsage, null));
  }
  function googleUsageSave(rec) {
    var norm = normalizeGoogleUsage(rec);
    save(KEYS.googleUsage, norm);
    return norm;
  }
  function googleUsageAdd(family, n) {
    var rec = googleUsageLoad();
    if (family !== 'wavenet') family = 'neural';
    n = Math.floor(Number(n));
    if (!(n > 0)) return rec;
    rec.chars[family] += n;
    return googleUsageSave(rec);
  }
  function googleUsageSetFallback(reason) {
    var rec = googleUsageLoad();
    rec.fallback = true;
    rec.fallbackReason = reason === 'error' ? 'error' : 'limit';
    return googleUsageSave(rec);
  }
  function googleUsageReset() {
    remove(KEYS.googleUsage);
    return googleUsageLoad();
  }

  // v1.7.9: 다른 탭의 저장소 변경(storage 이벤트) — 읽음 기록 캐시를 버리고, 앱(app.js)이 표시·설정 등을 다시 읽을 수 있게 알린다
  var storageListeners = [];
  function onStorageChange(fn) { if (typeof fn === 'function') storageListeners.push(fn); }
  function handleStorageEvent(ev) {
    var key = ev && typeof ev.key === 'string' ? ev.key : null;
    if (!key || key === KEYS.read) {
      readMap = null;
      syncedReadRaw = null;
      syncedReadMap = null;
    }
    for (var i = 0; i < storageListeners.length; i++) {
      try { storageListeners[i]({ key: key, newValue: (ev && ev.newValue != null) ? ev.newValue : null }); } catch (e) {}
    }
  }
  try { if (root.addEventListener) root.addEventListener('storage', handleStorageEvent); } catch (e) {}

  root.BStore = {
    KEYS: KEYS,
    load: load,
    save: save,
    remove: remove,
    lastSaveOk: function () { return lastSaveOk; },   // v1.7.7: 마지막 저장(rawSet) 성공 여부
    isPersistent: isPersistent,                        // v1.7.9: localStorage 사용 가능 여부 (false = 메모리 폴백 — 닫으면 기록 사라짐)
    onStorageChange: onStorageChange,                  // v1.7.9: 다른 탭 변경 알림 구독
    // 읽음 횟수 · 연도별 기록 · 몇 독 통계 (v1.4.0)
    CANON_CHAPTERS: CANON_CHAPTERS,
    TOTAL_CHAPTERS: TOTAL_CHAPTERS,
    normalizeReadEntry: normalizeReadEntry,
    localDateKey: localDateKey,
    weekInfo: weekInfo,
    getReadMap: getReadMap,
    cloneReadMap: cloneReadMap,
    setReadMap: setReadMap,
    saveReadMap: saveReadMap,
    getReadEntry: getReadEntry,
    getChapterReadCount: getChapterReadCount,
    getChapterYearReadCount: getChapterYearReadCount,
    getChapterLastRead: getChapterLastRead,       // v1.6.7: 장별 마지막으로 읽은 시각(ms) — 통독표 다시 시작 기준 비교용
    incrementRead: incrementRead,
    decrementRead: decrementRead,
    toggleRead: toggleRead,
    clearRead: clearRead,
    setReadEntry: setReadEntry,
    getReadingStats: getReadingStats,
    // 이어 듣기 위치 (localStorage kb.ttsResume.v1 · v1.7.0: byTest 로 구약/신약 별도 저장, getTtsResume(book)·clearTtsResume(book) 선택 인자)
    getTtsResume: getTtsResume,
    setTtsResume: setTtsResume,
    clearTtsResume: clearTtsResume,
    testamentOfBook: testamentOfBook,
    getTtsResumeRaw: getTtsResumeRaw,                    // v1.7.2: 백업 내보내기용 이어 듣기 위치(byTest OT/NT 포함, 없으면 null)
    restoreTtsResumeFromBackup: restoreTtsResumeFromBackup,   // v1.7.2: 백업의 ttsResume 검증·병합(더 최근 위치 유지)
    // v1.7.2: 손상된 저장 데이터 원본 보관 — load() 가 JSON.parse 실패 시 key + '.corrupt_backup' 에 최초 1회 보관
    CORRUPT_BACKUP_SUFFIX: CORRUPT_BACKUP_SUFFIX,
    hasCorruptBackup: hasCorruptBackup,
    getCorruptBackup: getCorruptBackup,
    getCorruptBackupKeys: getCorruptBackupKeys,
    clearCorruptBackup: clearCorruptBackup,
    // 이어 듣기 합산용 장별 재생 절 누적 (localStorage kb.ttsPlayed.v1, v1.6.1)
    TTS_PLAYED_MAX_CHAPTERS: TTS_PLAYED_MAX_CHAPTERS,
    ttsPlayedGet: ttsPlayedGet,
    ttsPlayedAdd: ttsPlayedAdd,
    ttsPlayedClear: ttsPlayedClear,
    ttsPlayedClearAll: ttsPlayedClearAll,
    // Google Cloud TTS 월간 사용량·자동 전환 상태 (localStorage kb_google_tts_usage, v1.5.3)
    GOOGLE_TTS_CAPS: GOOGLE_TTS_CAPS,
    googleUsageMonth: googleUsageMonth,
    googleUsageLoad: googleUsageLoad,
    googleUsageSave: googleUsageSave,
    googleUsageAdd: googleUsageAdd,
    googleUsageSetFallback: googleUsageSetFallback,
    googleUsageReset: googleUsageReset,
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
    ttsDel: ttsDel,        // v1.6.3: 재생 오류가 난 캐시 음성 한 건 삭제 (js/tts.js onerror → 재요청)
    ttsPrune: ttsPruneNow
  };
})(typeof window !== 'undefined' ? window : globalThis);
