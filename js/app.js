/* 신구약 성경읽기 v1.8.2 — app.js (UI 컨트롤러) */
(function () {
  'use strict';

  var BM = window.BookMeta;
  var Store = window.BStore;
  var Parser = window.BParser;
  var Plan = window.BPlan;
  var RJ = window.BRJPlan;           // v1.6.0: 리딩지져스 45주 성경통독표 (주 6일 · 일요일 휴식)
  var TTS = window.BTTS;

  var APP_VERSION = '1.8.2';
  var FS_STEPS = [15, 16, 17, 18, 19, 21, 23, 26, 30];   // 글자 크기 9단계
  var LH_STEPS = [1.5, 1.7, 1.9, 2.1, 2.3];               // 줄간격 5단계
  var THEME_COLORS = { light: '#fbfaf6', sepia: '#f4ecd8', sage: '#eef2ec', dark: '#12151b', espresso: '#1e1a16' };
  var RATE_STEPS = [0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.5, 1.7, 2.0];  // 읽기 배속 0.6x~2.0x
  var GOOGLE_DEFAULT_VOICE = 'ko-KR-Neural2-A';         // Google Cloud TTS 기본 한국어 목소리
  var EDGE_DEFAULT_VOICE = 'ko-KR-SunHiNeural';         // 무료 AI 음성 기본 한국어 목소리 (v1.3.0)
  var AS_SPEEDS = [0.5, 0.75, 1.0, 1.5, 2.0, 3.0];    // 자동 스크롤 속도 단계
  var AS_BASE_PX = 42;                                  // 자동 스크롤 1.0x 기준 초당 픽셀
  var AS_BOTTOM_WAIT_MS = 10000;                        // v1.5.1: 장 끝에 도달한 뒤 다음 장으로 넘어가기 전 대기(10초)
  var AS_START_WAIT_MS = 10000;                         // v1.5.2: 새 장 맨 위에서 자동 스크롤을 시작하기 전 대기(10초)
  var HL_COLORS = ['yellow', 'green', 'blue', 'pink'];
  var VIEW_TITLES = { library: '성경 목차', plan: '365일 통독표', search: '본문 검색', marks: '보관함' };
  var SEARCH_LIMIT = 150;

  // v1.5.0: 무료 오픈 라이선스(SIL OFL 1.1) 본문 글꼴 6종 — 고른 글꼴만 지연 로드한다
  var DEFAULT_FONT = 'gowun-batang';                     // 기본 글꼴
  var FONT_SAMPLE = '여호와는 나의 목자시니';              // 글꼴 카드 미리보기 문구
  var FONT_OPTIONS = [
    {
      id: 'gowun-batang', name: '고운바탕', desc: '따뜻하고 눈이 편한 바탕체',
      stack: '"Gowun Batang", "Nanum Myeongjo", "AppleMyungjo", "Batang", "바탕", "Gungsuh", Georgia, serif',
      family: 'Gowun Batang', google: 'Gowun+Batang:wght@400;700'
    },
    {
      id: 'noto-serif', name: 'Noto Serif KR', desc: '정갈한 기본 명조체',
      stack: '"Noto Serif KR", "Nanum Myeongjo", "AppleMyungjo", "Batang", "바탕", "Gungsuh", Georgia, serif',
      family: 'Noto Serif KR', google: 'Noto+Serif+KR:wght@400;700'
    },
    {
      id: 'maruburi', name: '마루부리', desc: '또렷한 화면용 명조',
      stack: '"MaruBuri", "Nanum Myeongjo", "AppleMyungjo", "Batang", "바탕", "Gungsuh", Georgia, serif',
      family: 'MaruBuri', preconnect: 'https://hangeul.pstatic.net',
      fontFace: '@font-face{font-family:"MaruBuri";font-style:normal;font-weight:400;font-display:swap;src:url(https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-Regular.woff2) format("woff2")}' +
        '@font-face{font-family:"MaruBuri";font-style:normal;font-weight:700;font-display:swap;src:url(https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-Bold.woff2) format("woff2")}'
    },
    {
      id: 'pretendard', name: 'Pretendard', desc: '깔끔하고 읽기 쉬운 고딕',
      stack: '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "돋움", sans-serif',
      family: 'Pretendard Variable', preconnect: 'https://cdn.jsdelivr.net',
      href: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css'
    },
    {
      id: 'gowun-dodum', name: '고운돋움', desc: '부드러운 돋움체',
      stack: '"Gowun Dodum", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "돋움", sans-serif',
      family: 'Gowun Dodum', google: 'Gowun+Dodum'
    },
    {
      id: 'system', name: '시스템 기본', desc: '기기 기본 글꼴 그대로',
      stack: '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "돋움", sans-serif'
    }
  ];
  var FONT_BY_ID = {};
  FONT_OPTIONS.forEach(function (f) { FONT_BY_ID[f.id] = f; });

  var DEFAULTS = {
    translation: 'krv',            // 'krv' | 'custom'
    activeCustomId: null,
    fontSize: 18,
    lineHeight: 1.9,
    theme: 'light',
    fontFamily: DEFAULT_FONT,      // v1.5.0: 본문 글꼴 (무료 오픈 라이선스 6종)
    ttsRate: 1.0,
    ttsAutoNext: true,
    ttsVoice: '',                  // 선택한 음성 voiceURI ('' = 자동)
    ttsAutoScroll: true,           // 듣기 중 현재 절 따라가기
    ttsEngine: 'device',           // 'device' (기기 내장) | 'edge' (무료 AI 음성) | 'google' (Google Cloud AI 음성)
    ttsGoogleVoice: 'ko-KR-Neural2-A', // Google Cloud TTS 한국어 목소리
    ttsApiKey: '',                 // Google Cloud API 키 (localStorage에만 저장)
    ttsEdgeVoice: 'ko-KR-SunHiNeural', // 무료 AI 음성 한국어 목소리 (v1.3.0)
    autoScrollNext: false,         // 자동 스크롤: 장 끝 도달 시 다음 장으로
    autoScrollSpeed: 1.0,          // 자동 스크롤 속도 (0.5~3.0x)
    lastPos: { b: 1, c: 1 },
    // v1.7.0: 구약(OT)·신약(NT) 각각의 「이어서 읽기」 위치 { OT: { b, c } | null, NT: { b, c } | null }
    //   장을 열 때마다(수동 이동·듣기 자동 넘김 모두) 그 책의 약속 자리를 갱신한다. lastPos 는 전역 마지막 위치로 그대로 유지한다
    lastByTestament: { OT: null, NT: null },
    planStart: null,
    planMode: '365',               // v1.6.0: '365' (365일 통독표) | 'readingjesus' (리딩지져스 45주)
    rjStart: null,                 // v1.6.0: 리딩지져스 45주 시작일 ('YYYY-MM-DD') — 처음 전환할 때 오늘 날짜로 설정
    // v1.6.7: 「오늘부터 다시 시작」을 누른 시각(ms) — 이 시각 이후에 읽은 장(last >= 기준 시각)만 그 계획의 완료로 체크한다.
    //          비어 있으면(기존 사용자·업그레이드) 기존대로 읽은 적이 있는 장(count >= 1)을 완료로 본다.
    planResetAt: null,             // 365일 통독표 다시 시작 기준 시각 (ms)
    rjResetAt: null,               // 리딩지져스 45주 다시 시작 기준 시각 (ms)
    // v1.8.0: 성경 대조 — 읽기 화면 각 절 아래에 비교 역본을 작고 차분하게 함께 보여 준다 (기본 꺼짐)
    compareEnabled: false,         // 켜고 끄기 토글
    compareId: ''                  // 비교 역본 id ('krv' | 불러온 개인 번역본 id)
  };

  var settings = loadSettings();
  var marksMap = Store.load(Store.KEYS.marks, {}) || {};
  var customMeta = Store.load(Store.KEYS.customMeta, []) || [];
  if (!Array.isArray(customMeta)) customMeta = [];
  if (!settings.planStart) { settings.planStart = Plan.todayStr(); saveSettings(); }

  var KRV = null;                 // { books:[{id,code,name,abbr,testament,chapters}] }
  var canonicalChapters = [];     // [{b,c}] 1189
  var totals = { ot: 0, nt: 0, all: 0 };
  var planDays = null;            // 365일 통독표 (365일차)
  var rjDays = null;              // v1.6.0: 리딩지져스 45주 통독표 (270일차)

  var current = { b: 1, c: 1 };
  var activeView = 'reader';
  var customCache = {};           // id → { id, name, books, byId }
  var chapterVerses = [];         // 현재 장 [{v, text}]
  var selectedVerse = 0;
  var sheetNoteDirty = false;
  var sheetCtx = { b: 0, c: 0, v: 0 };   // v1.5.6: 절 시트가 열린 장·절 — 듣기 자동 넘김으로 장이 바뀌어도 시트 내용·메모를 보존
  var overlayBackGuard = false;            // v1.6.9: 오버레이 기록 항목을 직접 되돌릴 때 생기는 popstate 한 번 무시
  var overlayGuardPushed = false;          // v1.6.9: 최초 진입(앱 기록 항목 1개)에서 오버레이를 위해 쌓은 kbOverlay 항목 사용 중
  var overlayClosingFromPopstate = false;  // v1.7.7: popstate(뒤로 가기)로 오버레이를 닫는 중 — releaseOverlayHistory 가 history.back() 을 또 부르지 않게 한다
  var appHistoryDepth = 0;                 // v1.6.9: 현재 장 뒤에 남아 있는 앱 장 이동 기록 항목 수 (최초 진입 0)
  var readerDirty = false;               // v1.5.6: 읽기 화면 밖에서 번역본이 바뀌면 true → 읽기 화면 복귀 시 다시 그림

  var libTestament = 'OT';
  var openBookId = 0;
  var libSlideTimer = 0;          // v1.6.5: 목차 구약↔신약 전환 슬라이드 애니메이션 정리 타이머
  var marksTab = 'bm';

  var searchState = { q: '', testament: 'ALL', book: 0, results: [], total: 0 };
  var ttsPos = null;              // { b, c } — 지금 읽고 있는 장
  var autoScroll = { active: false, paused: false, overlayPaused: false, raf: 0, lastTs: 0, pos: 0,
                     waiting: false, waitKind: '', waitTimer: 0, waitTick: 0, waitEnd: 0, waitRemain: 0, waitNext: null };
                     // waitKind: 'bottom' = v1.5.1 장 끝 10초 대기 · 'start' = v1.5.2 새 장 시작 10초 대기
                     // v1.7.7: overlayPaused = 오버레이(절 시트·설정·번역본·글꼴)가 열려 있는 동안의 일시정지 (사용자의 수동 paused 와 구분)

  // ══════════════════════════════════════════════════════════════════
  // 유틸
  // ══════════════════════════════════════════════════════════════════
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function svgIcon(name, cls) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ico' + (cls ? ' ' + cls : ''));
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.appendChild(use);
    return svg;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  // v1.6.0: 'YYYY-MM-DD' 형식이면서 실제 존재하는 날짜인지 (예 '2026-99-99' 거부)
  function isValidDateStr(s) {
    if (typeof s !== 'string') return false;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  function fmtComma(n) {
    var v = Math.floor(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function fmtDate(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate());
  }
  // v1.7.7: 저장 실패 안내 — store.js 의 save()/rawSet() 이 false(저장 공간 초과 QuotaExceededError 등)를 돌려주면
  //   "저장 공간이 부족해 저장하지 못했습니다" 토스트로 분명히 알리고, 같은 동작의 성공 토스트("저장했습니다" 등)는 띄우지 않는다.
  var SAVE_FAIL_MSG = '저장 공간이 부족해 저장하지 못했습니다';
  function notifySaveFailed() {
    var t = $('toast');
    // 잇달아 실패해도 같은 안내가 깜빡이지 않게 이미 떠 있는 실패 안내는 그대로 둔다
    if (t && !t.hidden && t.textContent === SAVE_FAIL_MSG) return;
    toast(SAVE_FAIL_MSG, 3400);
  }
  function saveOk(ok) { if (!ok) notifySaveFailed(); return !!ok; }
  // v1.7.7: 읽음 횟수처럼 store.js 내부에서 저장하는 함수(BStore.incrementRead 등)의 마지막 저장 성공 여부
  function lastStoreSaveOk() { return (typeof Store.lastSaveOk === 'function') ? !!Store.lastSaveOk() : true; }
  function saveSettings() { return saveOk(Store.save(Store.KEYS.settings, settings)); }
  function saveMarks() { return saveOk(Store.save(Store.KEYS.marks, marksMap)); }
  function saveCustomMeta() { return saveOk(Store.save(Store.KEYS.customMeta, customMeta)); }

  function loadSettings() {
    var s = Store.load(Store.KEYS.settings, {}) || {};
    var out = {};
    Object.keys(DEFAULTS).forEach(function (k) {
      out[k] = s[k] !== undefined && s[k] !== null ? s[k] : DEFAULTS[k];
    });
    if (!(out.fontSize >= FS_STEPS[0] && out.fontSize <= FS_STEPS[FS_STEPS.length - 1])) out.fontSize = 18;
    if (LH_STEPS.indexOf(Number(out.lineHeight)) === -1) out.lineHeight = 1.9;
    out.lineHeight = Number(out.lineHeight);
    if (!THEME_COLORS[out.theme]) out.theme = 'light';
    if (!FONT_BY_ID[out.fontFamily]) out.fontFamily = DEFAULT_FONT;
    if (!(out.ttsRate >= 0.5 && out.ttsRate <= 2)) out.ttsRate = 1.0;
    if (typeof out.ttsAutoNext !== 'boolean') out.ttsAutoNext = true;
    if (typeof out.ttsVoice !== 'string') out.ttsVoice = '';
    if (typeof out.ttsAutoScroll !== 'boolean') out.ttsAutoScroll = true;
    if (out.ttsEngine !== 'google' && out.ttsEngine !== 'edge') out.ttsEngine = 'device';
    if (typeof out.ttsApiKey !== 'string') out.ttsApiKey = '';
    if (!isValidGoogleVoice(out.ttsGoogleVoice)) out.ttsGoogleVoice = GOOGLE_DEFAULT_VOICE;
    if (!isValidEdgeVoice(out.ttsEdgeVoice)) out.ttsEdgeVoice = EDGE_DEFAULT_VOICE;
    if (typeof out.autoScrollNext !== 'boolean') out.autoScrollNext = false;
    if (!(out.autoScrollSpeed >= 0.5 && out.autoScrollSpeed <= 3)) out.autoScrollSpeed = 1.0;
    if (!out.lastPos || !(out.lastPos.b >= 1 && out.lastPos.b <= 66)) out.lastPos = { b: 1, c: 1 };
    out.lastByTestament = normalizeLastByTestament(out.lastByTestament);   // v1.7.0: 구약·신약 별도 「이어서 읽기」 위치
    if (out.translation !== 'custom') out.translation = 'krv';
    if (out.planMode !== 'readingjesus') out.planMode = '365';
    if (!isValidDateStr(out.rjStart)) out.rjStart = null;
    if (!(typeof out.planResetAt === 'number' && isFinite(out.planResetAt) && out.planResetAt > 0)) out.planResetAt = null;
    if (!(typeof out.rjResetAt === 'number' && isFinite(out.rjResetAt) && out.rjResetAt > 0)) out.rjResetAt = null;
    if (typeof out.compareEnabled !== 'boolean') out.compareEnabled = false;   // v1.8.0: 성경 대조 (기본 꺼짐)
    if (typeof out.compareId !== 'string') out.compareId = '';
    return out;
  }

  var toastTimer = null;
  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, ms || 2200);
  }

  // ══════════════════════════════════════════════════════════════════
  // 번역본 · 본문 접근
  // ══════════════════════════════════════════════════════════════════
  function isKrv() { return settings.translation !== 'custom' || !settings.activeCustomId; }
  function activeTranslationName() {
    if (isKrv()) return '개역한글';
    var rec = customCache[settings.activeCustomId];
    if (rec) return rec.name;
    var meta = customMeta.filter(function (m) { return m.id === settings.activeCustomId; })[0];
    return meta ? meta.name : '내 번역본';
  }
  function currentlyCustomId() { return isKrv() ? null : settings.activeCustomId; }
  // v1.5.6: AI 음성 캐시 키에 넣는 번역본 식별자 — 개역한글 'krv' · 내 번역본 'c-<불러온 파일 id>'
  function translationKey() { return isKrv() ? 'krv' : ('c-' + settings.activeCustomId); }

  // ══════════════════════════════════════════════════════════════════
  // v1.8.0: 성경 대조 — 역본 id 도우미 · 설정 조정
  //   · 비교 대상은 내장 개역한글('krv') 또는 기기에 불러온 개인 번역본 id
  //   · 비교 역본은 언제나 현재 읽는 주 역본과 달라야 한다
  // ══════════════════════════════════════════════════════════════════
  function activeTransId() { return isKrv() ? 'krv' : settings.activeCustomId; }
  function transExistsById(id) {
    if (id === 'krv') return true;
    return !!id && customMeta.some(function (m) { return m.id === id; });
  }
  function transNameById(id) {
    if (id === 'krv') return '개역한글';
    var rec = customCache[id];
    if (rec) return rec.name;
    var meta = customMeta.filter(function (m) { return m.id === id; })[0];
    return meta ? meta.name : '';
  }
  function availableTransIds() {
    var ids = ['krv'];
    customMeta.forEach(function (m) { ids.push(m.id); });
    return ids;
  }
  function otherTransIds() {
    var act = activeTransId();
    return availableTransIds().filter(function (id) { return id !== act; });
  }
  // 지금 유효하게 대조 중인 비교 역본 id (꺼짐 · 주 역본과 같음 · 없는 역본이면 null)
  function compareTargetId() {
    if (!settings.compareEnabled) return null;
    var cid = settings.compareId;
    if (!cid || cid === activeTransId() || !transExistsById(cid)) return null;
    return cid;
  }
  function compareActive() { return compareTargetId() !== null; }
  // v1.8.0: 설정을 지금 주 역본 · 보유 역본 목록에 맞춘다.
  //   - 켜져 있는데 비교 역본이 없거나 주 역본과 같아지면 다른 역본으로 자동 전환
  //     (주 역본이 개역한글이면 첫 개인 역본, 개인 역본이면 개역한글)
  //   - 다른 역본이 하나도 없으면 대조를 안전하게 끈다
  function reconcileCompareSettings() {
    var changed = false;
    if (settings.compareId && !transExistsById(settings.compareId)) {
      settings.compareId = '';
      changed = true;
    }
    if (!settings.compareEnabled) return { changed: changed, compareId: null };
    var act = activeTransId();
    var cid = settings.compareId;
    if (!cid || cid === act || !transExistsById(cid)) {
      var others = availableTransIds().filter(function (id) { return id !== act; });
      if (!others.length) {
        settings.compareEnabled = false;
        if (settings.compareId !== '') { settings.compareId = ''; changed = true; }
        return { changed: true, compareId: null };
      }
      cid = (act !== 'krv' && others.indexOf('krv') >= 0) ? 'krv' : others[0];
      settings.compareId = cid;
      changed = true;
    }
    return { changed: changed, compareId: cid };
  }
  // 번역본 id 의 장 본문 배열 — undefined = 아직 불러오지 않음, null = 이 역본에 그 장 없음
  function transChapterTexts(id, b, c) {
    if (id === 'krv') {
      var bk = KRV && KRV.books[b - 1];
      return bk ? (bk.chapters[c - 1] || null) : null;
    }
    var rec = customCache[id];
    if (!rec) return undefined;
    var cb = rec.byId[b];
    return cb ? (cb.chapters[c - 1] || null) : null;
  }
  // 번역본 id 의 절 본문 — undefined = 아직 불러오지 않음, null = 이 역본에 그 절 없음/빈 절
  function transVerseText(id, b, c, v) {
    var t = transChapterTexts(id, b, c);
    if (t === undefined) return undefined;
    if (!t) return null;
    var s = t[v - 1];
    return (typeof s === 'string' && s.trim()) ? s : null;
  }

  function prepRecord(rec) {
    rec.byId = {};
    (rec.books || []).forEach(function (b) { rec.byId[b.id] = b; });
    return rec;
  }

  function loadCustom(id) {
    return new Promise(function (resolve, reject) {
      if (customCache[id]) { resolve(customCache[id]); return; }
      Store.getBible(id).then(function (rec) {
        if (!rec) { reject(new Error('저장된 번역본을 찾지 못했습니다.')); return; }
        // v1.7.9: 불러오는 사이 삭제된 번역본이면 캐시에 다시 넣지 않고 거부한다
        if (!customMeta.some(function (m) { return m.id === id; })) { reject(new Error('삭제된 번역본입니다.')); return; }
        customCache[id] = prepRecord(rec);
        resolve(customCache[id]);
      }).catch(reject);
    });
  }

  function getChapterTexts(b, c) {
    if (isKrv()) {
      var bk = KRV.books[b - 1];
      return bk ? bk.chapters[c - 1] || null : null;
    }
    var rec = customCache[settings.activeCustomId];
    if (!rec) return null;
    var cb = rec.byId[b];
    return cb ? (cb.chapters[c - 1] || null) : null;
  }
  function activeHasChapter(b, c) {
    var t = getChapterTexts(b, c);
    if (!t) return false;
    for (var i = 0; i < t.length; i++) if (t[i]) return true;
    return false;
  }
  function canonicalCount(b) { var bk = KRV.books[b - 1]; return bk ? bk.chapters.length : 0; }
  function bookName(b) { return BM.BY_ID[b] ? BM.BY_ID[b].name : ('책 ' + b); }
  function refStr(b, c, v) { return bookName(b) + ' ' + c + (v ? ':' + v : '') + (v ? '절' : '장'); }
  function shortRef(b, c, v) { return bookName(b) + ' ' + c + ':' + v; }

  function adjacent(b, c, delta) {
    var i = chapterIndex(b, c);
    if (i < 0) return null;
    var j = i + delta;
    if (j < 0 || j >= canonicalChapters.length) return null;
    return canonicalChapters[j];
  }
  function chapterIndex(b, c) {
    var bk = KRV.books[b - 1]; if (!bk) return -1;
    var base = 0;
    for (var i = 0; i < b - 1; i++) base += KRV.books[i].chapters.length;
    if (c < 1 || c > bk.chapters.length) return -1;
    return base + c - 1;
  }

  // ══════════════════════════════════════════════════════════════════
  // 읽음 기록 · 회독(몇 독) · 진행률 (v1.4.0: Store 가 읽음 데이터를 관리)
  // ══════════════════════════════════════════════════════════════════
  function rkey(b, c) { return b + ':' + c; }
  function isRead(b, c) { return Store.getChapterReadCount(b, c) > 0; }
  function readCount(b, c) { return Store.getChapterReadCount(b, c); }

  // ══════════════════════════════════════════════════════════════════
  // v1.7.0: 구약(OT)·신약(NT) 각각의 「이어서 읽기」 위치
  //  - kb.settings.v1 의 lastByTestament: { OT: { b, c } | null, NT: { b, c } | null }
  //  - 기존 settings.lastPos 는 마지막으로 연 장(전역)으로 그대로 둔다
  //  - 아직 약속별 위치가 없는(업그레이드 직후) 약속은
  //     ① 마지막으로 연 장(lastPos)이 그 약속이면 그 장,
  //     ② 아니면 그 약속에서 지금 회독 기준으로 다음에 읽을 장
  //        (약속 안 장들의 최소 읽은 횟수와 같은 첫 장 — 아무것도 읽지 않았으면 창세기 1장 · 마태복음 1장)
  // ══════════════════════════════════════════════════════════════════
  function testamentOfBook(b) { return (parseInt(b, 10) || 1) <= 39 ? 'OT' : 'NT'; }
  function normPos(b, c) {
    b = parseInt(b, 10); c = parseInt(c, 10);
    if (!(b >= 1 && b <= 66)) return null;
    var max = Store.CANON_CHAPTERS[b - 1] || 0;
    if (!(c >= 1 && c <= max)) return null;
    return { b: b, c: c };
  }
  function normalizeLastByTestament(raw) {
    var out = { OT: null, NT: null };
    if (!raw || typeof raw !== 'object') return out;
    ['OT', 'NT'].forEach(function (T) {
      var v = raw[T];
      if (!v || typeof v !== 'object') return;
      var p = normPos(v.b, v.c);
      if (p && testamentOfBook(p.b) === T) out[T] = p;
    });
    return out;
  }
  // 그 약속에서 다음에 읽을 장 — 약속 안 장들의 읽은 횟수 최솟값과 같은 첫 장
  function nextReadingPosition(T) {
    var lo = T === 'OT' ? 1 : 40, hi = T === 'OT' ? 39 : 66;
    var b, c, n, min = Infinity;
    for (b = lo; b <= hi && min !== 0; b++) {
      n = Store.CANON_CHAPTERS[b - 1];
      for (c = 1; c <= n; c++) {
        var cnt = readCount(b, c);
        if (cnt < min) min = cnt;
        if (min === 0) break;
      }
    }
    if (!isFinite(min)) min = 0;
    for (b = lo; b <= hi; b++) {
      n = Store.CANON_CHAPTERS[b - 1];
      for (c = 1; c <= n; c++) {
        if (readCount(b, c) === min) return { b: b, c: c };
      }
    }
    return T === 'OT' ? { b: 1, c: 1 } : { b: 40, c: 1 };
  }
  function continuePosFor(T) {
    if (T !== 'OT' && T !== 'NT') T = 'OT';
    var saved = settings.lastByTestament && settings.lastByTestament[T];
    if (saved) { var sp = normPos(saved.b, saved.c); if (sp) return sp; }
    var lp = settings.lastPos ? normPos(settings.lastPos.b, settings.lastPos.c) : null;
    if (lp && testamentOfBook(lp.b) === T) return lp;
    return nextReadingPosition(T);
  }
  function rememberTestamentPosition(b, c) {
    if (!settings.lastByTestament) settings.lastByTestament = { OT: null, NT: null };
    settings.lastByTestament[testamentOfBook(b)] = { b: b, c: c };
  }
  function computeProgress() {
    if (!KRV) return { ot: 0, nt: 0, all: 0, otTotal: 0, ntTotal: 0, total: 0 };
    var map = Store.getReadMap();
    var ot = 0, nt = 0;
    for (var i = 0; i < canonicalChapters.length; i++) {
      var it = canonicalChapters[i];
      var ent = map[it.b + ':' + it.c];
      if (!ent || !(ent.count > 0)) continue;
      if (it.b <= 39) ot++; else nt++;
    }
    return { ot: ot, nt: nt, all: ot + nt, otTotal: totals.ot, ntTotal: totals.nt, total: totals.all };
  }
  function pct(n, d) { return d ? Math.round(n / d * 1000) / 10 : 0; }

  // v1.5.5: 상단 진행 막대(#global-progress)는 전체 1,189장이 아니라
  // 지금 읽고 있는 책의 장 진행률(현재 장 / 그 책의 전체 장 수)을 보여 준다.
  // (예: 누가복음 1장 → 1/24 = 4.2%, 12장 → 50%, 24장 → 100%)
  function computeBookProgress(b, c) {
    if (!KRV) return { b: 1, c: 1, total: 0, pc: 0, name: '' };
    b = clamp(parseInt(b, 10) || 1, 1, KRV.books.length);
    var total = canonicalCount(b);
    c = total ? clamp(parseInt(c, 10) || 1, 1, total) : 1;
    var pc = total ? clamp(pct(c, total), 0, 100) : 0;
    return { b: b, c: c, total: total, pc: pc, name: bookName(b) };
  }

  function updateGlobalProgress() {
    if (!KRV) return;
    var bp = computeBookProgress(current.b, current.c);
    var fill = $('global-progress');
    if (!fill) return;
    fill.style.width = bp.pc + '%';
    var line = fill.parentElement;
    var label = bp.name + ' ' + bp.c + ' / ' + bp.total + '장 (' + bp.pc + '%)';
    line.setAttribute('title', label);
    line.setAttribute('aria-valuenow', String(bp.pc));
    line.setAttribute('aria-valuetext', label);
    line.setAttribute('aria-label', bp.name + ' 장 진행률');
    fill.setAttribute('data-book', String(bp.b));
    fill.setAttribute('data-chapter', String(bp.c));
    fill.setAttribute('data-total', String(bp.total));
    fill.setAttribute('data-percent', String(bp.pc));
  }

  function progressCardHTML(title) {
    var p = computeProgress();
    var rs = Store.getReadingStats(new Date().getFullYear());
    var rsPct = Plan.yearRoundPct ? Plan.yearRoundPct(rs) : pct(rs.yearCurrentRoundDone, rs.totalChapters);
    function row(cls, name, n, total) {
      var pc = pct(n, total);
      return '<div class="pg-row ' + cls + '"><span class="pg-name">' + name + '</span>' +
        '<div class="pg-bar"><span class="pg-fill" style="width:' + pc + '%"></span></div>' +
        '<span class="pg-num">' + n + ' / ' + total + '장 (' + pc + '%)</span></div>';
    }
    return '<div class="pc-title">' + esc(title) + '</div>' +
      '<div class="read-stats" data-year="' + rs.year + '">' +
        '<div class="rs-line rs-year-text" data-testid="rs-year">' + esc(Plan.yearRoundText(rs)) + '</div>' +
        '<div class="rs-bar"><span style="width:' + rsPct + '%"></span></div>' +
        '<div class="rs-line rs-total-text" data-testid="rs-total">' + esc(Plan.totalRoundText(rs)) + '</div>' +
        '<div class="rs-line rs-year-total-text" data-testid="rs-year-total">' + esc(Plan.yearReadsText(rs)) + '</div>' +
        '<div class="rs-line rs-week-total-text" data-testid="rs-week-total">' + esc(Plan.weekReadsText(rs)) +
          ' <span class="rs-week-range" title="월요일~일요일 기준 · ' + esc(rs.weekStart || '') + ' ~ ' + esc(rs.weekEnd || '') + '">(월~일)</span></div>' +
      '</div>' +
      row('ot', '구약', p.ot, p.otTotal) +
      row('nt', '신약', p.nt, p.ntTotal) +
      row('all', '전체', p.all, p.total);
  }

  // ══════════════════════════════════════════════════════════════════
  // 테마 · 글자 크기 · 줄간격 적용
  // ══════════════════════════════════════════════════════════════════
  function applyAppearance() {
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.style.setProperty('--fs', settings.fontSize + 'px');
    document.documentElement.style.setProperty('--lh', String(settings.lineHeight));
    applyFontFamily();
    var meta = $('meta-theme');
    if (meta) meta.setAttribute('content', THEME_COLORS[settings.theme] || '#fbfaf6');
  }

  // ── 본문 글꼴 6종 (v1.5.0) ─────────────────────────────────────────
  // 고른 글꼴의 CSS만 동적으로 <link>/<style> 삽입하고, 나머지는 불러오지 않는다.
  // 모든 웹폰트는 font-display: swap + 시스템 폰트 폴백이라 로딩 중·오프라인에서도 바로 읽힌다.
  function activeFont() { return FONT_BY_ID[settings.fontFamily] || FONT_BY_ID[DEFAULT_FONT]; }

  function addFontPreconnect(href, cors) {
    if (!href || document.querySelector('link[data-kb-preconnect="' + href + '"]')) return;
    var l = document.createElement('link');
    l.rel = 'preconnect';
    l.href = href;
    if (cors) l.crossOrigin = 'anonymous';
    l.setAttribute('data-kb-preconnect', href);
    document.head.appendChild(l);
  }

  function preloadFontFace(f) {
    if (!f || !f.family || !document.fonts || !document.fonts.load) return;
    try { document.fonts.load('16px "' + f.family + '"', FONT_SAMPLE).catch(function () {}); } catch (e) {}
  }

  function ensureFontLoaded(f) {
    if (!f || !f.family || f.id === 'system') return;  // 시스템 기본은 외부 로드 없음
    if (document.getElementById('kb-font-' + f.id)) return;
    // 오프라인이면 기기 기본 글꼴로 보여 주고, 다시 온라인이 될 때 불러온다(불필요한 실패 요청 방지)
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (f.google) {
      // Google Fonts (css2 · display=swap · woff2 unicode-range 서브셋)
      addFontPreconnect('https://fonts.googleapis.com', false);
      addFontPreconnect('https://fonts.gstatic.com', true);
      var link = document.createElement('link');
      link.id = 'kb-font-' + f.id;
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=' + f.google + '&display=swap';
      link.setAttribute('data-font', f.id);
      link.addEventListener('load', function () { preloadFontFace(f); });
      document.head.appendChild(link);
    } else if (f.fontFace) {
      // 자체 @font-face 선언 (네이버 마루부리 woff2 · hangeul.pstatic.net)
      addFontPreconnect(f.preconnect, true);
      var st = document.createElement('style');
      st.id = 'kb-font-' + f.id;
      st.setAttribute('data-font', f.id);
      st.textContent = f.fontFace;
      document.head.appendChild(st);
      preloadFontFace(f);
    } else if (f.href) {
      // 외부 스타일시트 (Pretendard variable dynamic subset · jsDelivr)
      addFontPreconnect(f.preconnect, true);
      var sheet = document.createElement('link');
      sheet.id = 'kb-font-' + f.id;
      sheet.rel = 'stylesheet';
      sheet.href = f.href;
      sheet.setAttribute('data-font', f.id);
      sheet.addEventListener('load', function () { preloadFontFace(f); });
      document.head.appendChild(sheet);
    }
  }

  function applyFontFamily() {
    var f = activeFont();
    document.documentElement.style.setProperty('--font-read', f.stack);
    document.documentElement.setAttribute('data-font', f.id);
    ensureFontLoaded(f);
    syncFontUI();
  }

  function renderFontGrid(box) {
    if (!box) return;
    box.textContent = '';
    FONT_OPTIONS.forEach(function (f) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'font-opt';
      btn.setAttribute('data-font', f.id);
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      btn.setAttribute('aria-label', f.name + ' (' + f.desc + ')');
      var top = el('span', 'font-opt-top');
      top.appendChild(el('span', 'font-opt-name', f.name));
      if (f.id === DEFAULT_FONT) top.appendChild(el('span', 'font-opt-badge', '기본'));
      btn.appendChild(top);
      btn.appendChild(el('span', 'font-opt-desc', f.desc));
      var sample = el('span', 'font-opt-sample', FONT_SAMPLE);
      sample.style.fontFamily = f.stack;
      btn.appendChild(sample);
      var chk = el('span', 'font-opt-check');
      chk.appendChild(svgIcon('check'));
      btn.appendChild(chk);
      box.appendChild(btn);
    });
  }

  function syncFontUI() {
    var cur = activeFont();
    ['font-grid-settings', 'font-grid-quick'].forEach(function (gid) {
      var box = $(gid);
      if (!box) return;
      var opts = box.querySelectorAll('.font-opt');
      for (var i = 0; i < opts.length; i++) {
        var on = opts[i].getAttribute('data-font') === cur.id;
        opts[i].classList.toggle('active', on);
        opts[i].setAttribute('aria-checked', on ? 'true' : 'false');
      }
    });
    var val = $('st-font-val');
    if (val) val.textContent = cur.name;
    var ql = $('btn-font-quick-label');
    if (ql) ql.textContent = cur.name;
    var qb = $('btn-font-quick');
    if (qb) qb.setAttribute('aria-label', '본문 글꼴 바꾸기 (현재: ' + cur.name + ')');
  }

  function setFontFamily(id) {
    if (!FONT_BY_ID[id]) return;
    var changed = settings.fontFamily !== id;
    settings.fontFamily = id;
    var saved = saveSettings();
    applyFontFamily();
    if (changed && saved) toast('본문 글꼴: ' + FONT_BY_ID[id].name);
  }

  // ══════════════════════════════════════════════════════════════════
  // 뷰 전환 · 앱바
  // ══════════════════════════════════════════════════════════════════
  function showView(name) {
    if (!VIEW_TITLES[name] && name !== 'reader') name = 'reader';
    if (name !== 'reader') ttsScrollHalt();   // v1.7.3: 다른 탭으로 가면 진행 중인 rAF 글라이드를 즉시 멈춘다
    if (name !== 'reader' && autoScroll.active) stopAutoScroll();
    if (name !== 'reader') immersiveShow();   // v1.7.1: 읽기 탭을 벗어나면 하단 메뉴를 항상 보인다
    var prevView = activeView;
    activeView = name;
    document.body.classList.toggle('reading-view', name === 'reader');
    var views = document.querySelectorAll('.view');
    for (var i = 0; i < views.length; i++) views[i].classList.toggle('active', views[i].dataset.view === name);
    var bns = document.querySelectorAll('.bn-btn');
    for (var j = 0; j < bns.length; j++) bns[j].classList.toggle('active', bns[j].dataset.view === name);
    if (name === 'library') renderLibrary();
    else if (name === 'plan') renderPlan();
    else if (name === 'search') { updateSearchSub(); populateSearchBooks(); }
    else if (name === 'marks') renderMarks();
    else if (name === 'reader') {
      // v1.5.6: 다른 탭에서 바꾼 번역본을 읽기 화면에 반영하고, 통독표·목차에서 바꾼 읽음 배지도 맞춘다
      if (readerDirty) { readerDirty = false; renderReader({ keepScroll: true }); }
      else { updateFooter(); updateListenButtons(); updateGlobalProgress(); }
      // v1.6.9: 다른 탭을 보는 사이 장 자동 넘김이 일어난 뒤 돌아오면 현재 듣는 절을 바로 화면에 맞춘다
      if (prevView !== 'reader' && settings.ttsAutoScroll && TTS.isPlaying() && ttsPos &&
          ttsPos.b === current.b && ttsPos.c === current.c) {
        var tcur = TTS.current();
        if (tcur && tcur.item) {
          var tve = document.getElementById('verse-' + current.b + '-' + current.c + '-' + tcur.item.v);
          if (tve) { tve.classList.add('tts-current'); ttsScrollOnVerse(tve, tcur.index); }
        }
      }
      // v1.7.1: 듣기·자동 스크롤 중 읽기 탭으로 돌아오면 하단 메뉴를 먼저 보여 주고 5초 뒤 다시 숨긴다 (실행 중이 아니면 그대로 보인다)
      immersiveShow();
      immersiveArmRehide();
    }
    updateAppbar();
  }

  function updateAppbar() {
    var title;
    if (activeView === 'reader') title = bookName(current.b) + ' ' + current.c + '장';
    else if (activeView === 'plan') title = planMode() === 'readingjesus' ? '리딩지져스 45주' : '365일 통독표';
    else title = VIEW_TITLES[activeView] || '신구약 성경읽기';
    $('appbar-title').textContent = title;
    updateTransChip();
  }
  // v1.8.1: 상단 번역본 칩 — 대조가 켜져 있으면 「주 역본 | 비교 역본 (대조)」 (예: 개역한글 | 현대어성경 (대조))
  //   · 이름 부분(.tcl-main)만 말줄임하고 「(대조)」(.tcl-mode)는 끝까지 남겨 긴 이름도 앱바가 깨지지 않는다
  function updateTransChip() {
    var lbl = $('trans-chip-label');
    if (!lbl) return;
    lbl.textContent = '';
    var cid = compareTargetId();
    if (!cid) { lbl.appendChild(el('span', 'tcl-main', activeTranslationName())); return; }
    lbl.appendChild(el('span', 'tcl-main', activeTranslationName() + ' | ' + transNameById(cid)));
    lbl.appendChild(document.createTextNode(' '));
    lbl.appendChild(el('span', 'tcl-mode', '(대조)'));
  }

  // ══════════════════════════════════════════════════════════════════
  // 읽기 화면
  // ══════════════════════════════════════════════════════════════════
  function vkey(b, c, v) { return b + ':' + c + ':' + v; }
  function getMark(b, c, v) { return marksMap[vkey(b, c, v)] || null; }

  function applyMarkToEl(e, b, c, v) {
    var m = getMark(b, c, v);
    e.classList.remove('hl-yellow', 'hl-green', 'hl-blue', 'hl-pink');
    var flags = e.querySelector('.vflags');
    flags.textContent = '';
    if (m) {
      if (m.hl && HL_COLORS.indexOf(m.hl) >= 0) e.classList.add('hl-' + m.hl);
      if (m.bm) flags.appendChild(svgIcon('bookmark', 'flag-bm'));
      // v1.7.10: 묵상 메모는 보관함 > 메모 탭에서만 보인다 — 읽기 화면 절 옆 메모 아이콘(.flag-note)은 표시하지 않는다
    }
    // v1.7.10: 읽기 화면 절 표시(.vflags)는 북마크가 있을 때만 연다 (메모만 있는 절은 숨김)
    flags.hidden = !(m && m.bm);
    var old = e.querySelector('.vnote');
    if (old) old.remove();
    // v1.7.10: 절 아래 메모 미리보기(.vnote)는 읽기 화면에 그리지 않는다 (메모 내용은 보관함 > 메모 탭에서 확인·수정)
  }

  function refreshVerseEl(b, c, v) {
    if (b !== current.b || c !== current.c) return;
    var e = document.getElementById('verse-' + b + '-' + c + '-' + v);
    if (e) applyMarkToEl(e, b, c, v);
  }

  // ══════════════════════════════════════════════════════════════════
  // v1.8.0: 읽기 화면 절 아래 위·아래 대조 (.vcompare)
  //   · 주 역본 본문은 그대로 두고, 켜져 있을 때만 각 절 바로 아래에 비교 역본 1개를 작고 차분하게 덧붙인다
  //   · v1.8.1: 절마다 반복되던 역본 이름 라벨(.vcompare-label)과 왼쪽 세로선을 없애고, 들여쓴 회색 본문만 표시
  //     (두 역본 이름은 상단 번역본 칩 「주 역본 | 비교 역본 (대조)」에 이미 나온다. 절 시트의 전체 역본 비교 라벨은 그대로)
  //   · 비교 역본에 그 절이 없으면 빈 박스를 만들지 않고 조용히 생략한다
  //   · 개인 번역본은 IndexedDB 에서 비동기로 불러오며 세대 토큰(compareSeq)으로 늦은 응답을 막는다
  // ══════════════════════════════════════════════════════════════════
  var compareSeq = 0;
  function renderCompare() {
    var article = $('reader');
    if (!article) return;
    var seq = ++compareSeq;
    var olds = article.querySelectorAll('.vcompare');
    if (olds.length) {
      for (var i = 0; i < olds.length; i++) olds[i].remove();
      ttsScrollInvalidateGeom();
    }
    var cid = compareTargetId();
    if (!cid || !KRV) return;
    var b = current.b, c = current.c;
    function apply(texts, tid) {
      if (!texts) return;
      var added = 0;
      for (var j = 0; j < chapterVerses.length; j++) {
        var vv = chapterVerses[j].v;
        var t = texts[vv - 1];
        if (typeof t !== 'string' || !t.trim()) continue;
        var ve = document.getElementById('verse-' + b + '-' + c + '-' + vv);
        if (!ve || ve.querySelector('.vcompare')) continue;
        var box = el('span', 'vcompare');
        box.dataset.trans = tid;
        box.appendChild(el('span', 'vcompare-text', t));
        ve.appendChild(box);
        added++;
      }
      if (added) ttsScrollInvalidateGeom();
    }
    if (cid === 'krv') {
      var kbk = KRV.books[b - 1];
      apply(kbk ? (kbk.chapters[c - 1] || null) : null, 'krv');
      return;
    }
    var rec = customCache[cid];
    if (rec) {
      apply(transChapterTexts(cid, b, c), cid);
      return;
    }
    loadCustom(cid).then(function (rec2) {
      // 세대 토큰 · 장 · 대조 상태를 다시 확인 — 그 사이 장을 옮기거나 대조를 끄고 바꾼 뒤 늦게 온 응답은 버린다
      if (seq !== compareSeq) return;
      if (current.b !== b || current.c !== c) return;
      if (compareTargetId() !== cid) return;
      apply(transChapterTexts(cid, b, c), cid);
    }).catch(function () { /* 불러오지 못한 비교 역본은 조용히 생략 */ });
  }

  // v1.8.0: 설정 변경 직후 비교 상태를 맞추고 화면(칩 · 읽기 화면 · 메뉴)을 갱신한다
  function applyCompareChange() {
    updateAppbar();
    renderCompare();
    renderCompareMenu();
    if ($('verse-sheet') && !$('verse-sheet').hidden) renderSheetCompare();
  }
  function setCompareEnabled(on) {
    if (on) {
      var others = otherTransIds();
      if (!others.length) {
        settings.compareEnabled = false;
        settings.compareId = '';
        var savedNo = saveSettings();
        applyCompareChange();
        if (savedNo) toast('번역본(JSON)을 불러오면 대조할 수 있어요', 2600);
        return false;
      }
      settings.compareEnabled = true;
      if (!settings.compareId || settings.compareId === activeTransId() || !transExistsById(settings.compareId)) {
        settings.compareId = (activeTransId() !== 'krv' && others.indexOf('krv') >= 0) ? 'krv' : others[0];
      }
      var savedOn = saveSettings();
      applyCompareChange();
      if (savedOn) toast('성경 대조를 켰습니다 · 비교: ' + transNameById(settings.compareId), 2600);
      return true;
    }
    settings.compareEnabled = false;
    var savedOff = saveSettings();
    applyCompareChange();
    if (savedOff) toast('성경 대조를 껐습니다');
    return true;
  }
  function setCompareId(id) {
    if (!id) return false;
    if (!transExistsById(id)) { toast('불러온 성경 파일이 없습니다'); renderCompareMenu(); return false; }
    if (id === activeTransId()) { toast('지금 읽는 역본과 다른 역본을 골라 주세요'); renderCompareMenu(); return false; }
    settings.compareId = id;
    settings.compareEnabled = true;
    var saved = saveSettings();
    applyCompareChange();
    if (saved) toast('성경 대조: ' + activeTranslationName() + ' ↔ ' + transNameById(id), 2600);
    return true;
  }

  function renderReader(opts) {
    opts = opts || {};
    ttsScrollReset();   // v1.6.4: 절 요소를 새로 그리므로 진행률 스크롤 상태를 정리한다
    var b = current.b, c = current.c;
    var article = $('reader');
    article.textContent = '';
    var scrollBox = $('reader-scroll');

    var texts = getChapterTexts(b, c);
    var hasAny = activeHasChapter(b, c);

    // 표제
    var head = el('header', 'chapter-head');
    head.appendChild(el('div', 'chapter-book', bookName(b)));
    head.appendChild(el('h1', 'chapter-title', c + '장'));
    var count = 0;
    if (hasAny) { for (var k = 0; k < texts.length; k++) if (texts[k]) count++; }
    head.appendChild(el('div', 'chapter-meta', activeTranslationName() + (hasAny ? ' · ' + count + '절' : '')));
    head.appendChild(el('div', 'chapter-rule'));
    article.appendChild(head);

    chapterVerses = [];
    if (!hasAny) {
      var nc = el('div', 'notice-card');
      nc.appendChild(el('div', 'nc-title', '이 장의 본문이 없습니다'));
      nc.appendChild(el('div', 'nc-msg',
        '「' + activeTranslationName() + '」에는 ' + bookName(b) + ' ' + c + '장 본문이 들어 있지 않습니다.' +
        (isKrv() ? '' : '\n기본 개역한글에는 이 장이 있습니다.')));
      var btn = el('button', 'primary-btn', isKrv() ? '다른 장 보기' : '개역한글에서 보기');
      btn.type = 'button';
      btn.addEventListener('click', function () {
        if (isKrv()) showView('library');
        else setTranslation('krv');
      });
      nc.appendChild(btn);
      article.appendChild(nc);
    } else {
      var frag = document.createDocumentFragment();
      for (var i = 0; i < texts.length; i++) {
        var t = texts[i];
        if (!t) continue;
        var v = i + 1;
        chapterVerses.push({ v: v, text: t });
        var ve = el('div', 'verse');
        ve.id = 'verse-' + b + '-' + c + '-' + v;
        ve.dataset.v = String(v);
        ve.setAttribute('role', 'button');
        ve.setAttribute('tabindex', '0');
        // v1.5.6: aria-label(v + '절')이 절 본문을 덮어써 화면 낭독기가 "1절"만 읽던 문제 수정 —
        //          화면의 절 번호는 낭독기에서 숨기고, 앞에 읽어 줄 "N절 "을 sr-only 로 넣어 본문까지 읽게 한다
        var vnum = el('span', 'vnum', String(v));
        vnum.setAttribute('aria-hidden', 'true');
        ve.appendChild(vnum);
        var flags = el('span', 'vflags');
        flags.hidden = true;
        ve.appendChild(flags);
        ve.appendChild(el('span', 'sr-only', v + '절 '));
        ve.appendChild(el('span', 'vtext', t));
        applyMarkToEl(ve, b, c, v);
        (function (vv) {
          ve.addEventListener('click', function () { openVerseSheet(vv); });
          ve.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openVerseSheet(vv); }
          });
        })(v);
        frag.appendChild(ve);
      }
      article.appendChild(frag);
    }

    updateFooter();
    updateAppbar();
    updateGlobalProgress();
    renderCompare();   // v1.8.0: 대조가 켜져 있으면 각 절 아래에 비교 역본을 덧붙인다 (꺼져 있으면 아무것도 않 함)

    // 스크롤 위치 · 대상 절로 이동
    if (opts.verse) {
      var target = document.getElementById('verse-' + b + '-' + c + '-' + opts.verse);
      if (target) {
        requestAnimationFrame(function () {
          target.scrollIntoView({ block: 'center' });
          target.classList.add('target-flash');
          setTimeout(function () { target.classList.remove('target-flash'); }, 1900);
        });
      } else {
        scrollBox.scrollTop = 0;
      }
    } else if (opts.keepScroll !== true) {
      scrollBox.scrollTop = 0;
    }

    // 소리 듣기 중 같은 장을 다시 그린 경우 현재 절 표시 복원
    if (TTS.isPlaying() && ttsPos && ttsPos.b === b && ttsPos.c === c) {
      var cur = TTS.current();
      if (cur && cur.item) {
        var ce = document.getElementById('verse-' + b + '-' + c + '-' + cur.item.v);
        if (ce) ce.classList.add('tts-current');
      }
    }
    updateListenButtons();
  }

  function updateFooter() {
    var b = current.b, c = current.c;
    var prev = adjacent(b, c, -1), next = adjacent(b, c, 1);
    var bp = $('btn-prev'), bn = $('btn-next');
    bp.disabled = !prev;
    bn.disabled = !next;
    var cnt = readCount(b, c);
    var read = cnt > 0;
    var toggle = $('btn-read-toggle');
    toggle.setAttribute('aria-pressed', read ? 'true' : 'false');
    toggle.setAttribute('aria-label', read ? ('읽음 ' + cnt + '회 · 누르면 1회 취소') : '읽음 체크 (이 장을 읽었어요)');
    $('read-toggle-label').textContent = read ? ('읽음 (' + cnt + '회)') : '읽음 체크';
    var ctl = $('read-count-ctl');
    if (ctl) ctl.hidden = !read;
    var minus = $('btn-read-minus');
    if (minus) minus.disabled = cnt <= 0;
    $('foot-ref').textContent = activeTranslationName() + ' · ' + bookName(b) + ' ' + c + '장' +
      (next ? '' : ' · 마지막 장');
  }

  // 읽음(횟수)이 바뀌었을 때 보고 있는 화면의 표시를 한 번에 갱신
  function refreshAfterReadChange() {
    updateFooter();
    updateGlobalProgress();
    if (activeView === 'library') renderLibrary();
    if (activeView === 'plan') renderPlan();
  }

  function openChapter(b, c, opts) {
    opts = opts || {};
    if (!KRV) return;
    b = clamp(parseInt(b, 10) || 1, 1, 66);
    c = clamp(parseInt(c, 10) || 1, 1, canonicalCount(b));
    if (!opts.keepTts) stopTts();
    if (!opts.keepAutoScroll) stopAutoScroll();
    // v1.5.6: 시트에 저장하지 않은 메모가 있으면 버리지 않고 저장한 뒤 닫는다 (skipSave=true → false).
    //          opts.keepSheet(듣기 자동 넘김)이면 열려 있는 메모 편집 시트를 그대로 둔다 (시트는 sheetCtx 로 자기 장·절을 기억).
    if (!opts.keepSheet) closeVerseSheet(false);
    current = { b: b, c: c };
    settings.lastPos = { b: b, c: c };
    rememberTestamentPosition(b, c);   // v1.7.0: 구약·신약 각각의 「이어서 읽기」 위치 갱신 (수동 이동·듣기 자동 넘김 모두 여기를 지난다)
    saveSettings();
    // v1.5.6: opts.noView — 검색·목차·통독표·보관함을 보는 중에 듣기 자동 넘김이 일어나도 화면(view)을 빼앗지 않는다
    if (opts.noView) {
      if (activeView === 'reader') updateAppbar();
    } else if (activeView !== 'reader') showView('reader');
    else updateAppbar();
    renderReader(opts);
    if (opts.push !== false) {
      try {
        // v1.6.3: 자동 장 넘김(replace:true)은 히스토리를 새로 쌓지 않고 현재 항목의 주소만 바꾼다
        // v1.6.7: 다른 탭을 보며 자동 넘김(noView)이 일어난 경우에도 주소 해시를 새 장으로 맞춘다 —
        //          새로고침해도 옛 장이 아니라 지금 듣는 장이 열리게 (히스토리는 쌓지 않는다)
        // v1.7.8: 오버레이가 열린 채 자동 장 넘김 등으로 주소만 바꿀 때는 뒤로 가기 보호 표시(kbOverlay)를 유지한다
        if ((opts.replace || opts.noView) && history.replaceState) {
          var hstate = { b: b, c: c };
          if (anyOverlayOpen() && history.state && history.state.kbOverlay) hstate.kbOverlay = true;
          history.replaceState(hstate, '', '#' + b + '-' + c);
        }
        else { history.pushState({ b: b, c: c }, '', '#' + b + '-' + c); appHistoryDepth++; }
      } catch (e) {}
    } else if (opts.replace) {
      // v1.7.0: 목차 「이어서 읽기」처럼 히스토리는 쌓지 않고 다른 장을 열 때는 현재 항목의 주소만 바꾼다
      //          (새로고침해도 방금 연 장이 열리게)
      try { if (history.replaceState) history.replaceState({ b: b, c: c }, '', '#' + b + '-' + c); } catch (e) {}
    }
  }

  // 읽음 버튼: 0회 → 1회 체크 · 1회 → 취소(0회) · 2회 이상 → 실수로 지우지 않게 안내
  function toggleReadCurrent() {
    var b = current.b, c = current.c;
    var before = readCount(b, c);
    if (before === 0) {
      var n = Store.incrementRead(b, c);
      refreshAfterReadChange();
      if (!lastStoreSaveOk()) { notifySaveFailed(); return; }   // v1.7.7: 저장 실패 — 성공 안내는 띄우지 않는다
      toast('「' + bookName(b) + ' ' + c + '장」 읽음 (' + n + '회)');
      return;
    }
    if (before === 1) {
      Store.decrementRead(b, c);
      refreshAfterReadChange();
      if (!lastStoreSaveOk()) { notifySaveFailed(); return; }   // v1.7.7
      toast('「' + bookName(b) + ' ' + c + '장」 읽음 표시를 해제했습니다');
      return;
    }
    toast('이미 ' + before + '회 읽은 장입니다 · − / +1회 버튼으로 조절하세요', 2600);
  }

  // 「+1회」 — 한 번 더 읽음(회독) 추가
  function addReadCurrent() {
    var b = current.b, c = current.c;
    var n = Store.incrementRead(b, c);
    refreshAfterReadChange();
    if (!lastStoreSaveOk()) { notifySaveFailed(); return; }   // v1.7.7
    toast('「' + bookName(b) + ' ' + c + '장」 읽음 (' + n + '회)');
  }

  // 「−」 — 읽은 횟수 1회 줄이기 (0이 되면 읽음 해제)
  function subtractReadCurrent() {
    var b = current.b, c = current.c;
    var before = readCount(b, c);
    if (before <= 0) return;
    var n = Store.decrementRead(b, c);
    refreshAfterReadChange();
    if (!lastStoreSaveOk()) { notifySaveFailed(); return; }   // v1.7.7
    toast(n > 0 ? ('「' + bookName(b) + ' ' + c + '장」 읽음 (' + n + '회)') : ('「' + bookName(b) + ' ' + c + '장」 읽음 표시를 해제했습니다'));
  }

  // ══════════════════════════════════════════════════════════════════
  // 절 동작 시트 (형광펜 · 북마크 · 메모 · 듣기 · 복사)
  // ══════════════════════════════════════════════════════════════════
  function setMarkField(b, c, v, field, value) {
    var k = vkey(b, c, v);
    var prev = marksMap[k];   // v1.7.8: 저장 실패에 대비해 변경 전 표시를 복사해 둔다
    var m = prev ? Object.assign({}, prev) : {};
    if (value) m[field] = value; else delete m[field];
    // v1.8.2: 메모를 기록·수정한 시각(noteAt)은 note 필드가 바뀔 때만 갱신한다.
    //   북마크(bm)·형광펜(hl)만 바꿀 때는 기존 noteAt 을 절대 덮어쓰지 않는다.
    if (field === 'note') {
      if (value) m.noteAt = Date.now();
      else delete m.noteAt;
    }
    // v1.8.2: 남는 표시(북마크·형광펜·메모)가 없으면 항목을 통째로 지운다 — 메모만 있던 절의 메모를 지웠을 때 t 만 남는 빈 항목 방지
    var hasMark = !!m.bm || !!m.hl || (typeof m.note === 'string' && m.note.length > 0);
    if (!hasMark) delete marksMap[k];
    else { m.t = Date.now(); marksMap[k] = m; }
    var saved = saveMarks();   // v1.7.7: 실패하면 saveMarks → saveOk 가 안내한다
    if (!saved) { if (prev) marksMap[k] = prev; else delete marksMap[k]; }   // v1.7.8: 저장 실패 — 화면을 실제 저장 상태로 되돌린다
    refreshVerseEl(b, c, v);
    return saved;
  }
  function removeWholeMark(b, c, v) {
    var k = vkey(b, c, v), prev = marksMap[k];
    delete marksMap[k];
    var saved = saveMarks();
    if (!saved && prev) marksMap[k] = prev;   // v1.7.8: 저장 실패 — 삭제를 되돌려 화면과 실제 저장 상태를 맞춘다
    refreshVerseEl(b, c, v);
    if (saved) memoDraftClear(b, c, v);   // v1.6.7: 표시를 지우면 임시 초안도 함께 지운다 (v1.7.8: 저장에 성공했을 때만)
    return saved;
  }

  // ══════════════════════════════════════════════════════════════════
  // v1.6.7: 묵상 메모 초안 — 저장하거나 시트를 닫기 전에 앱이 종료돼도 입력 중인 메모를 잃지 않는다
  //   localStorage kb.memoDraft.v1: { 'b:c:v': { text, ts } } — 절마다 하나.
  //   입력이 멈추면 300ms 뒤 저장하고, 메모를 저장하거나 본래 내용으로 되돌리면 지운다.
  // ══════════════════════════════════════════════════════════════════
  var MEMO_DRAFT_KEY = 'kb.memoDraft.v1';
  var MEMO_DRAFT_DEBOUNCE_MS = 300;
  var memoDraftTimer = 0;
  var memoDraftMap = loadMemoDrafts();

  function loadMemoDrafts() {
    var raw = Store.load(MEMO_DRAFT_KEY, {});
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (k) {
      if (!/^\d{1,2}:\d{1,3}:\d{1,3}$/.test(k)) return;
      var v = raw[k];
      if (!v || typeof v !== 'object' || typeof v.text !== 'string') return;
      out[k] = { text: v.text.slice(0, 5000), ts: Number(v.ts) || 0 };
    });
    return out;
  }
  function saveMemoDrafts() {
    if (Object.keys(memoDraftMap).length) Store.save(MEMO_DRAFT_KEY, memoDraftMap);
    else Store.remove(MEMO_DRAFT_KEY);
  }
  function memoDraftGet(b, c, v) {
    var d = memoDraftMap[vkey(b, c, v)];
    return (d && typeof d.text === 'string') ? d.text : null;
  }
  function memoDraftSet(b, c, v, text) {
    var k = vkey(b, c, v);
    var t = String(text == null ? '' : text).slice(0, 5000);
    var exist = (getMark(b, c, v) || {}).note || '';
    if (t === exist) {
      if (memoDraftMap[k]) { delete memoDraftMap[k]; saveMemoDrafts(); }
      return;
    }
    memoDraftMap[k] = { text: t, ts: Date.now() };
    saveMemoDrafts();
  }
  function memoDraftClear(b, c, v) {
    var k = vkey(b, c, v);
    if (memoDraftMap[k]) { delete memoDraftMap[k]; saveMemoDrafts(); }
  }
  // 앱이 백그라운드로 가거나 닫히기 직전 — 디바운스 중인 초안을 바로 저장한다
  function memoDraftFlush() {
    if (!memoDraftTimer) return;
    clearTimeout(memoDraftTimer);
    memoDraftTimer = 0;
    var ctx = sheetCtx;
    var ta = $('vs-note');
    if (ctx && ctx.b && ctx.c && ctx.v && ta && !$('verse-sheet').hidden) memoDraftSet(ctx.b, ctx.c, ctx.v, ta.value);
  }

  function openVerseSheet(v) {
    var b = current.b, c = current.c;
    var texts = getChapterTexts(b, c);
    var text = texts && texts[v - 1] ? texts[v - 1] : '';
    if (!text) return;
    // v1.5.6: 시트가 열린 장·절을 따로 기억한다 (듣기 자동 넘김으로 current 가 바뀌어도 메모가 새 장에 저장되지 않게)
    selectedVerse = v;
    sheetCtx = { b: b, c: c, v: v };
    var all = document.querySelectorAll('.verse.selected');
    for (var i = 0; i < all.length; i++) all[i].classList.remove('selected');
    var ve = document.getElementById('verse-' + b + '-' + c + '-' + v);
    if (ve) ve.classList.add('selected');

    $('vs-ref').textContent = shortRef(b, c, v);
    $('vs-trans').textContent = activeTranslationName();
    $('vs-preview').textContent = text;
    var savedNote = (getMark(b, c, v) || {}).note || '';
    var draft = memoDraftGet(b, c, v);
    // v1.6.7: 저장 전에 남긴 초안이 있으면 그 내용을 되살린다 (임시 저장된 변경임을 표시)
    var restored = draft != null && draft !== savedNote;
    $('vs-note').value = restored ? draft : savedNote;
    $('vs-note-status').textContent = restored ? '임시 저장된 초안 · 저장되지 않음' : '';
    sheetNoteDirty = restored;
    updateSheetUI();
    renderSheetCompare();   // v1.8.0: 시트 안 「역본 대조」 영역 — 불러온 모든 역본의 해당 절을 나란히 보여 준다
    $('verse-sheet').hidden = false;
    overlayMarkOpen('verse-sheet');   // v1.7.7: 연 순서 스택
    immersiveOverlayOpened();   // v1.7.1: 오버레이가 열리면 하단 메뉴를 보이고 재숨김 타이머를 취소한다
    pushOverlayHistory();
  }

  function updateSheetUI() {
    var m = getMark(sheetCtx.b, sheetCtx.c, sheetCtx.v) || {};
    var sw = document.querySelectorAll('#vs-swatches .swatch');
    for (var i = 0; i < sw.length; i++) {
      var h = sw[i].dataset.hl;
      sw[i].classList.toggle('active', !!h && m.hl === h);
    }
    var bm = $('vs-bm');
    bm.classList.toggle('on', !!m.bm);
    $('vs-bm-label').textContent = m.bm ? '북마크됨' : '북마크';
  }

  // ══════════════════════════════════════════════════════════════════
  // v1.8.0: 절 시트 전체 역본 비교 (#vs-compare)
  //   · 불러온 역본이 개역한글뿐이면 한 줄 안내만 보여 주고 접이식을 숨긴다
  //   · 역본이 2개 이상이면 접이식 「역본 대조」 — 현재 읽는 역본을 맨 위에 두고 나머지를 모두 나란히
  //   · 시트를 여닫거나 다른 절로 빠르게 옮겨도 늦게 온 응답이 다른 절을 덮지 않도록 세대 토큰(sheetCompareSeq)으로 막는다
  // ══════════════════════════════════════════════════════════════════
  var sheetCompareSeq = 0;
  function renderSheetCompare() {
    var details = $('vs-compare'), empty = $('vs-compare-empty'), list = $('vs-compare-list'), countEl = $('vs-compare-count');
    if (!details || !list) return;
    var seq = ++sheetCompareSeq;
    var b = sheetCtx.b, c = sheetCtx.c, v = sheetCtx.v;
    if (!b || !c || !v) return;
    var hasCustom = customMeta.length > 0;
    if (!hasCustom) {
      details.hidden = true;
      if (empty) { empty.hidden = false; empty.textContent = '다른 번역본을 불러오면 여기서 한눈에 대조할 수 있어요'; }
      list.textContent = '';
      return;
    }
    details.hidden = false;
    if (empty) empty.hidden = true;
    var act = activeTransId();
    var ids = availableTransIds();
    var ordered = [act].concat(ids.filter(function (x) { return x !== act; }));
    if (countEl) countEl.textContent = ordered.length + '개 역본';
    list.textContent = '';
    ordered.forEach(function (id) {
      var item = el('div', 'vs-compare-item' + (id === act ? ' current' : ''));
      var head = el('div', 'vs-compare-head');
      head.appendChild(el('span', 'vs-compare-name', transNameById(id)));
      if (id === act) head.appendChild(el('span', 'vs-compare-cur', '현재 읽는 역본'));
      item.appendChild(head);
      var textEl = el('div', 'vs-compare-text');
      var txt = transVerseText(id, b, c, v);
      if (txt !== undefined) {
        if (txt === null) { textEl.classList.add('missing'); textEl.textContent = '이 역본에는 해당 절이 없습니다'; }
        else textEl.textContent = txt;
      } else {
        textEl.classList.add('loading');
        textEl.textContent = '불러오는 중…';
        loadCustom(id).then(function () {
          if (seq !== sheetCompareSeq) return;
          if ($('verse-sheet').hidden) return;
          if (sheetCtx.b !== b || sheetCtx.c !== c || sheetCtx.v !== v) return;
          var t2 = transVerseText(id, b, c, v);
          textEl.classList.remove('loading');
          if (t2 === null || t2 === undefined) { textEl.classList.add('missing'); textEl.textContent = '이 역본에는 해당 절이 없습니다'; }
          else { textEl.textContent = t2; }
        }).catch(function () {
          if (seq !== sheetCompareSeq) return;
          textEl.classList.remove('loading');
          textEl.classList.add('missing');
          textEl.textContent = '이 역본에는 해당 절이 없습니다';
        });
      }
      item.appendChild(textEl);
      list.appendChild(item);
    });
  }

  function commitSheetNote(silent) {
    var b = sheetCtx.b, c = sheetCtx.c, v = sheetCtx.v;
    if (!v || !b) return;
    if (memoDraftTimer) { clearTimeout(memoDraftTimer); memoDraftTimer = 0; }
    var val = $('vs-note').value.trim();
    var exist = (getMark(b, c, v) || {}).note || '';
    if (val === exist) {
      sheetNoteDirty = false;
      memoDraftClear(b, c, v);   // v1.6.7: 저장된 내용과 같아졌으면 초안을 지운다
      $('vs-note-status').textContent = '';
      return;
    }
    var saved = setMarkField(b, c, v, 'note', val);
    if (!saved) {
      // v1.7.7: 저장 실패 — 입력한 메모를 잃지 않게 초안을 그대로 두고, '저장됨' 표시·성공 토스트는 띄우지 않는다 (실패 토스트는 saveMarks 가 이미 띄움)
      // v1.7.8: 화면은 저장 전 메모로 되돌아갔으므로 입력 중인 내용을 임시 초안에 남겨 둔다 (디바운스가 아직 저장하지 않은 경우 포함)
      memoDraftSet(b, c, v, $('vs-note').value);
      sheetNoteDirty = true;
      $('vs-note-status').textContent = '저장하지 못했습니다';
      return;
    }
    sheetNoteDirty = false;
    memoDraftClear(b, c, v);     // v1.6.7: 저장(또는 메모 지우기)이 끝나면 초안을 지운다
    $('vs-note-status').textContent = val ? '저장됨' : '메모 삭제됨';
    if (!silent) toast(val ? '메모를 저장했습니다' : '메모를 지웠습니다');
  }

  function closeVerseSheet(skipSave) {
    var ov = $('verse-sheet');
    if (ov.hidden) return;
    sheetCompareSeq++;   // v1.8.0: 시트를 닫으면 진행 중인 비교 역본 불러오기 응답을 무효화한다
    // v1.5.6: 시트를 닫을 때 저장하지 않은 메모는 버리지 않고 조용히 저장한다 (아래 skipSave 는 호환용으로만 남김)
    if (sheetNoteDirty) commitSheetNote(true);
    ov.hidden = true;
    overlayMarkClosed('verse-sheet');   // v1.7.7
    var all = document.querySelectorAll('.verse.selected');
    for (var i = 0; i < all.length; i++) all[i].classList.remove('selected');
    selectedVerse = 0;
    sheetCtx = { b: 0, c: 0, v: 0 };
    releaseOverlayHistory();
    immersiveOverlayClosed();   // v1.7.1: 닫은 뒤에도 실행 중이면 5초 보인 뒤 다시 숨긴다
  }

  // ══════════════════════════════════════════════════════════════════
  // 소리 내어 읽기 (TTS)
  // ══════════════════════════════════════════════════════════════════
  function startTtsForChapter(startVerse, ttsOpts) {
    ttsOpts = ttsOpts || {};
    if (settings.ttsEngine === 'google') {
      // v1.6.9: 월 안전 상한·오류로 이미 무료 AI 음성(edge)으로 자동 전환 중이면 API 키가 없어도 재생을 막지 않는다
      var effEngine = (TTS.getGoogleUsage ? TTS.getGoogleUsage().effectiveEngine : 'google');
      if (effEngine === 'google' && !String(settings.ttsApiKey || '').trim()) {
        toast('Google Cloud API 키를 먼저 입력해 주세요 (설정 → 소리 내어 읽기)', 3200);
        return false;
      }
      if (effEngine === 'google' && !TTS.isGoogleSupported()) { toast('이 브라우저에서는 Google AI 음성 재생을 지원하지 않습니다.'); return false; }
      if (effEngine === 'edge' && !TTS.isEdgeSupported()) { toast('이 브라우저에서는 무료 AI 음성 재생을 지원하지 않습니다.'); return false; }
    } else if (settings.ttsEngine === 'edge') {
      // 무료 AI 음성 — 카드·API 키 없이 바로 재생 (인터넷 연결만 필요)
      if (!TTS.isEdgeSupported()) { toast('이 브라우저에서는 무료 AI 음성 재생을 지원하지 않습니다.'); return false; }
    } else if (!TTS.isSupported()) {
      toast('이 브라우저에서는 소리 내어 읽기를 지원하지 않습니다.'); return false;
    }
    if (!chapterVerses.length) { toast('읽을 본문이 없습니다.'); return false; }
    stopAutoScroll();
    var idx = 0;
    if (startVerse) {
      for (var i = 0; i < chapterVerses.length; i++) {
        if (chapterVerses[i].v >= startVerse) { idx = i; break; }
      }
    }
    ttsPos = { b: current.b, c: current.c };
    var ok = TTS.start(chapterVerses, idx, {
      rate: settings.ttsRate, book: current.b, chapter: current.c, ver: translationKey(),
      // v1.6.3: MediaSession 제목·앨범용 이름 · 장 자동 넘김은 일시 우회를 유지(B8)
      bookName: bookName(current.b), translationName: activeTranslationName(),
      keepSessionFallback: ttsOpts.keepSessionFallback === true
    });
    if (!ok) { ttsPos = null; toast('읽을 본문이 없습니다.'); return false; }
    updateTtsBar();
    return true;
  }

  function startTtsFromVerse(v) {
    // v1.5.6: 「여기서 듣기」로 시트를 닫을 때 저장하지 않은 메모를 버리지 않고 저장한다.
    //          듣기 자동 넘김으로 화면의 장이 이미 바뀐 뒤라면 시트가 열린 장으로 돌아가서 그 절부터 듣는다.
    var ctxB = sheetCtx.b || current.b, ctxC = sheetCtx.c || current.c;
    closeVerseSheet(false);
    if (ctxB !== current.b || ctxC !== current.c) openChapter(ctxB, ctxC, { verse: v });
    startTtsForChapter(v);
  }

  // ── 이어 듣기 (v1.3.1) ──────────────────────────────────────────────
  // 마지막으로 듣던 절을 기억해 두었다가, 같은 장에서 듣기를 다시 누르면 그 절부터 이어 듣는다.
  function saveTtsPosition() {
    if (!Store.setTtsResume || !ttsPos) return;
    var cur = TTS.current();
    if (!cur || !cur.item) return;
    Store.setTtsResume({ book: ttsPos.b, chapter: ttsPos.c, verse: cur.item.v, ts: Date.now() });
  }

  // 저장된 이어 듣기 위치가 지금 보고 있는 장과 같고, 실제 있는 절이며 2절 이상이면 그 절 번호를 돌려준다
  function resumeVerseFor(b, c) {
    if (!Store.getTtsResume) return 0;
    var r = Store.getTtsResume(b);   // v1.7.0: 구약·신약 각각 저장된 이어 듣기 위치 (getTtsResume(book))
    if (!r || r.book !== b || r.chapter !== c) return 0;
    if (!(r.verse > 1)) return 0;
    for (var i = 0; i < chapterVerses.length; i++) {
      if (chapterVerses[i].v === r.verse) return r.verse;
    }
    return 0;
  }

  function clearTtsResumeFor(b, c) {
    if (!Store.clearTtsResume) return;
    var r = Store.getTtsResume ? Store.getTtsResume(b) : null;
    if (!r || (r.book === b && r.chapter === c)) Store.clearTtsResume(b);   // v1.7.0: 그 약속(구약/신약)의 이어 듣기 위치만 지운다
  }

  // 상단·하단 듣기 버튼: 이어 듣기 위치가 있으면 그 절부터, 없으면 1절부터
  function startTtsFromListenButton() {
    var verse = resumeVerseFor(current.b, current.c);
    var ok = startTtsForChapter(verse);
    if (ok && verse > 1) toast(verse + '절부터 이어서 듣습니다');
    return ok;
  }

  // 듣기 바 「1절」 버튼: 지금 듣던 장을 1절부터 다시 시작
  function restartTtsFromFirst() {
    if (!TTS.isPlaying() && !TTS.isPaused()) return;
    var pos = ttsPos || current;
    if (pos.b !== current.b || pos.c !== current.c) openChapter(pos.b, pos.c, { keepTts: true });
    if (Store.clearTtsResume) Store.clearTtsResume(pos.b);   // v1.7.0: 그 약속(구약/신약) 자리만 지운다
    if (startTtsForChapter(0)) toast('1절부터 다시 듣습니다');
  }

  function stopTts() {
    if (TTS.isPlaying() || TTS.isPaused()) {
      saveTtsPosition();   // 정지 직전의 마지막 절을 이어 듣기 위치로 유지 (v1.3.1)
      TTS.stop();
    }
    ttsPos = null;
    ttsScrollReset();   // v1.6.4
    updateTtsBar();
  }

  function updateListenButtons() {
    var btn = $('btn-listen');
    var active = TTS.isPlaying() && ttsPos && ttsPos.b === current.b && ttsPos.c === current.c;
    var paused = !!(active && TTS.isPaused());
    btn.classList.toggle('playing', !!active);
    var label = btn.querySelector('span');
    var use = btn.querySelector('use');
    if (active) {
      label.textContent = paused ? '계속 듣기' : '일시정지';
      use.setAttribute('href', paused ? '#i-play' : '#i-pause');
    } else {
      label.textContent = '듣기';
      use.setAttribute('href', '#i-volume');
    }
    // 상단 바 듣기 버튼은 v1.6.2에서 제거되어 이제 updateListenButtons는 하단 「듣기」 버튼 상태만 맞춘다
    var top = $('btn-listen-top');
    if (top) {
      // (호환용 — 해당 요소가 없으면 실행되지 않는다)
      top.classList.toggle('playing', !!active);
      top.classList.toggle('paused', paused);
      var tuse = top.querySelector('use');
      if (tuse) tuse.setAttribute('href', active ? (paused ? '#i-play' : '#i-pause') : '#i-volume');
      top.setAttribute('aria-pressed', active ? 'true' : 'false');
      top.setAttribute('aria-label', active ? (paused ? '계속 듣기' : '일시정지') : '듣기');
      top.setAttribute('title', active ? (paused ? '계속 듣기' : '일시정지') : '듣기');
    }
  }

  function rateIndex(r) {
    var best = 0, diff = Infinity;
    for (var i = 0; i < RATE_STEPS.length; i++) {
      var d = Math.abs(RATE_STEPS[i] - Number(r));
      if (d < diff) { diff = d; best = i; }
    }
    return best;
  }

  function updateTtsBar() {
    var bar = $('tts-bar');
    var playing = TTS.isPlaying();
    document.body.classList.toggle('tts-active', playing);
    if (!playing) {
      bar.hidden = true;
      var cs = document.querySelectorAll('.verse.tts-current');
      for (var i = 0; i < cs.length; i++) cs[i].classList.remove('tts-current');
      updateListenButtons();
      return;
    }
    bar.hidden = false;
    var cur = TTS.current();
    var pos = ttsPos || current;
    var paused = TTS.isPaused();
    $('tts-title').textContent = (paused ? '일시정지됨 · ' : '듣는 중 · ') + bookName(pos.b) + ' ' + pos.c + ':' + (cur.item ? cur.item.v : '?') + '절';
    $('tts-sub').textContent = cur.total ? ((cur.index + 1) + ' / ' + cur.total + '절' + (settings.ttsAutoNext ? ' · 다음 장 자동 넘김' : '')) : '';
    var use = $('tts-pause').querySelector('use');
    use.setAttribute('href', paused ? '#i-play' : '#i-pause');
    $('tts-rate').textContent = Number(settings.ttsRate).toFixed(1) + 'x';
    var ri = rateIndex(settings.ttsRate);
    var down = $('tts-rate-down'), up = $('tts-rate-up');
    if (down) down.disabled = ri <= 0;
    if (up) up.disabled = ri >= RATE_STEPS.length - 1;
    updateListenButtons();
  }

  // ══════════════════════════════════════════════════════════════════
  // v1.6.4: 긴 절 — 음성 진행률에 맞춰 부드럽게 내리기
  //  - 화면(읽기 영역)보다 긴 절은 맨 윗부분을 상단 앱바 아래(topBound)에 맞춰 시작하고,
  //    음성 진행률(0~1)에 따라 절 아랫부분이 듣기 바(#tts-bar) 위에 드러날 때까지 화면을 내린다.
  //  - 진행률 0~8% 는 맨 위에서 머물고, 8%~88% 구간에서 부드럽게(완만한 S자) 내리며, 88%~100% 는 맨 아래에서 머문다.
  //  - v1.6.6: 화면보다 짧은 절은 실제 보이는 읽기 영역(상단 앱바 아래 ~ 듣기 바/하단 내비 위)의 정가운데에 맞추고
  //    진행률로는 움직이지 않는다. scrollIntoView({block:'center'}) 는 듣기 바가 덮는 아래쪽까지 포함한
  //    스크롤 컨테이너 중심으로 스크롤해 절이 듣기 바 쪽으로 치우쳤다.
  //  - 듣는 동안 사용자가 직접 스크롤하면(터치·휠·포인터) 그 절에서는 자동 스크롤을 멈추고 다음 절에서 다시 켠다.
  //  - 설정.ttsAutoScroll OFF · 일시정지 · 읽기 화면이 아닐 때는 움직이지 않는다.
  // ══════════════════════════════════════════════════════════════════
  var TTS_SCROLL_TOP_MARGIN = 14;        // 상단 앱바 아래 숨 쉴 여백(px)
  var TTS_SCROLL_BOTTOM_MARGIN = 14;     // 듣기 바·하단 내비 위 숨 쉴 여백(px)
  var TTS_SCROLL_HOLD_START = 0.08;      // 진행률 0~8%: 맨 위에서 머문다
  var TTS_SCROLL_HOLD_END = 0.88;        // 진행률 88%~100%: 맨 아래에서 머문다
  // v1.7.3: 60fps 연속 글라이드 — 진행률 알림(120~250ms 간격)이 올 때마다 scrollTop 을 한 번에 점프시키면
  //   뚝뚝 끊겨 보여서, requestAnimationFrame 루프가 매 프레임 조금씩(시간 기반 지수 평활 + 샘플 사이 완만한 선형 예측)
  //   목표 위치로 옮긴다. 오버슈트 없음 · [0, maxTop] 클램프 · 소수점 누적(정수 px 만 받는 기기에서도 계단 현상 방지).
  // v1.7.6: 0.25초마다 느껴지던 미세한 끊김(멈칫) 수정 — 평활 시간상수를 늘리고, 예측 시간을 알림 간격(약 250ms + 지터)보다
  //   길게 잡고, 기하(경계·절 높이)를 캐시하며, 소수점 지원 측정을 루프 재시작마다 되풀이하지 않는다.
  var TTS_SCROLL_TAU_MS = 160;           // v1.7.6: 80→160 — 알림 도착 시각이 흔들려도 속도가 확 빨라졌다 느려지지 않고 일정하게 흐른다
  var TTS_SCROLL_PREDICT_MS = 320;       // v1.7.6: 140→320 — 250ms 간격(지터 220~280ms 포함)에서도 다음 알림이 오기 전에 예측이 끊기지 않는다
  var TTS_SCROLL_PREDICT_FACTOR = 0.9;   // 예측은 최근 속도의 90% 만 — 실제 샘플이 뒤따라와도 뒤로 돌아가지 않게
  var TTS_SCROLL_MAX_RATE = 0.00025;     // ratio/ms 상한 — 뒤로 탐색·큰 점프(탐색)는 예측하지 않는다
  var TTS_SCROLL_RATE_GAP_MS = 600;      // v1.7.6: 400→600 — 일시적 지연으로 샘플 사이가 조금 벌어져도 속도를 0으로 초기화하지 않는다
  var TTS_SCROLL_EPS = 0.05;             // px — 목표와 이만큼 가까우면 정착한 것으로 본다
  var TTS_SCROLL_MAX_SPEED = 2.0;         // px/ms 상한(2000px/s) — 절이 크게 바뀔 때도 한 프레임에 튀지 않고 빠르게 미끄러지듯
  var TTS_SCROLL_RESTART_GAP = 0.6;       // px — 정착한 뒤 이보다 작은 차이면 다시 굴리지 않는다 (정수 px 로 반올림되는 기기에서 0.5px 오르내림 방지)
  var TTS_SCROLL_GEOM_SETTLE_MS = 700;    // v1.7.6: 경계가 바뀐 뒤(몰입 모드 전환 .28s 애니메이션·화면 회전) 안정될 때까지는 알림마다 다시 잰다
  var ttsScroll = {
    active: false, verse: -1, el: null, manual: false, lastRatio: -1,
    raf: 0, lastTs: 0, pos: 0, goal: 0, anchorTop: 0, maxScroll: 0, maxTop: 0,
    ratio: -1, ratioTs: 0, rate: 0,
    geomKey: '', geomBox: null, geomValid: false, geomSettleUntil: 0, bounds: null, verseHeight: 0,
    intOnly: false, fracChecked: false, fracBox: null, accum: 0, lastWritten: 0,
    behaviorSaved: false, behaviorBox: null, prevBehavior: null
  };

  function ttsScrollBox() {
    var box = $('reader-scroll');
    if (box) return box;
    return document.scrollingElement || document.documentElement;
  }
  function ttsScrollIsDoc(box) {
    return box === document.scrollingElement || box === document.documentElement || box === document.body;
  }
  function ttsScrollGet(box) {
    return ttsScrollIsDoc(box) ? (window.pageYOffset || document.documentElement.scrollTop || 0) : (box.scrollTop || 0);
  }
  function ttsScrollMaxTop(box) {
    if (ttsScrollIsDoc(box)) {
      var doc = document.documentElement || document.body;
      var vh = window.innerHeight || doc.clientHeight || 0;
      return Math.max(0, (doc.scrollHeight || 0) - vh);
    }
    return Math.max(0, (box.scrollHeight || 0) - (box.clientHeight || 0));
  }
  function ttsScrollSet(box, top, smooth) {
    top = Math.max(0, Math.round(top));
    if (smooth) {
      try {
        if (typeof box.scrollTo === 'function') box.scrollTo({ top: top, behavior: 'smooth' });
        else if (ttsScrollIsDoc(box)) window.scrollTo(0, top);
        else box.scrollTop = top;
      } catch (e) {
        try { if (ttsScrollIsDoc(box)) window.scrollTo(0, top); else box.scrollTop = top; } catch (e2) {}
      }
      return;
    }
    if (ttsScrollIsDoc(box)) {
      try { window.scrollTo({ top: top, behavior: 'instant' }); }
      catch (e) { try { window.scrollTo(0, top); } catch (e2) {} }
      return;
    }
    // .reader-scroll 에는 CSS scroll-behavior:smooth 가 걸려 있다 — 진행률을 따라가는 동안에는 잠시 꺼서
    // 브라우저의 부드러운 스크롤 애니메이션 큐와 싸우지 않고 즉시 그 위치에 맞춘다.
    var prev = null;
    try { prev = box.style.scrollBehavior; box.style.scrollBehavior = 'auto'; } catch (e) {}
    try { box.scrollTop = top; } catch (e) {}
    try { box.style.scrollBehavior = prev == null ? '' : prev; } catch (e) {}
  }
  // ══════════════════════════════════════════════════════════════════
  // v1.7.3: 60fps 연속 글라이드(rAF) — 진행률에 맞춰 scrollTop 을 매 프레임 조금씩 옮긴다
  //  · ttsScrollOnProgress 는 목표(goal)·최근 진행률 속도만 갱신하고 루프를 깨운다 (v1.7.6: 기준 기하 anchorTop·maxScroll·maxTop·bounds 는 캐시)
  //  · 루프는 active && !manual && ttsScrollAllowed() && !ttsScrollOverlayOpen() 인 동안만 돈다
  //  · 일시정지·정지·절 변경·오버레이 열림·탭 이동·화면 숨김·사용자 터치·ttsScrollReset() 에서는 즉시 rAF 를 끊는다
  //  · v1.7.6: 평활 TAU 160ms · 예측 최대 320ms · 정지 감시 간격 600ms · fracChecked 재측정 없음 · 기하 캐시
  // ══════════════════════════════════════════════════════════════════
  function ttsScrollNow() {
    try { if (window.performance && performance.now) return performance.now(); } catch (e) {}
    return Date.now();
  }
  function ttsScrollReducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  // 진행률 0~1 → 이동 비율 0~1 (8%~88% 구간 S자, 그 밖은 위·아래에서 머문다 — v1.6.4 그대로)
  function ttsScrollCurve(ratio) {
    if (ratio <= TTS_SCROLL_HOLD_START) return 0;
    if (ratio >= TTS_SCROLL_HOLD_END) return 1;
    var t = (ratio - TTS_SCROLL_HOLD_START) / (TTS_SCROLL_HOLD_END - TTS_SCROLL_HOLD_START);
    return t * t * (3 - 2 * t);
  }
  // 진행률 r 일 때의 절대 scrollTop 목표 — 절 윗줄이 topBound 에 오는 기준점(anchorTop) + 최대로 내려갈 양(maxScroll) * 커브
  function ttsScrollTopFor(r) {
    var top = ttsScroll.anchorTop + ttsScroll.maxScroll * ttsScrollCurve(r);
    if (top < 0) top = 0; else if (top > ttsScroll.maxTop) top = ttsScroll.maxTop;
    return top;
  }
  // 루프가 도는 동안에는 scroll-behavior 를 'auto' 로 잠가 둔다 (매 프레임 토글하지 않는다). 끝날 때 원래 인라인 값으로 되돌린다
  function ttsScrollHoldBehavior(box) {
    if (ttsScroll.behaviorSaved) return;
    try {
      ttsScroll.prevBehavior = box.style.scrollBehavior;
      box.style.scrollBehavior = 'auto';
      ttsScroll.behaviorBox = box;
      ttsScroll.behaviorSaved = true;
    } catch (e) {}
  }
  function ttsScrollRestoreBehavior() {
    if (!ttsScroll.behaviorSaved) return;
    try { if (ttsScroll.behaviorBox) ttsScroll.behaviorBox.style.scrollBehavior = ttsScroll.prevBehavior == null ? '' : ttsScroll.prevBehavior; } catch (e) {}
    ttsScroll.behaviorSaved = false;
    ttsScroll.behaviorBox = null;
    ttsScroll.prevBehavior = null;
  }
  // rAF 루프만 멈춘다 (상태는 그대로 — 일시정지·오버레이·탭 이동 뒤 다시 이어 갈 수 있게)
  function ttsScrollHalt() {
    if (ttsScroll.raf) { try { cancelAnimationFrame(ttsScroll.raf); } catch (e) {} ttsScroll.raf = 0; }
    ttsScrollRestoreBehavior();
    ttsScroll.lastTs = 0;
  }
  // 한 프레임 쓰기 — 소수점 scrollTop 을 받아들이면 소수점 그대로, 정수 px 만 받는 기기면 소수점을 모아 1px 씩 옮긴다
  function ttsScrollWrite(box, top) {
    if (top < 0) top = 0; else if (top > ttsScroll.maxTop) top = ttsScroll.maxTop;
    var w = top;
    if (ttsScroll.intOnly) {
      // accum = 지금 프레임이 원하는 소수점 위치 − 마지막으로 쓴 정수 px. 1px 넘게 벌어졌을 때만 그만큼 옮긴다
      ttsScroll.accum = top - ttsScroll.lastWritten;
      var step = 0;
      if (ttsScroll.accum >= 1) step = Math.floor(ttsScroll.accum);
      else if (ttsScroll.accum <= -1) step = Math.ceil(ttsScroll.accum);
      if (step !== 0) { ttsScroll.lastWritten += step; ttsScroll.accum = top - ttsScroll.lastWritten; }
      w = ttsScroll.lastWritten;
    } else {
      w = Math.round(top * 100) / 100;
      ttsScroll.lastWritten = w;
    }
    try {
      if (ttsScrollIsDoc(box)) window.scrollTo(0, w);
      else box.scrollTop = w;
    } catch (e) {}
    // v1.7.6: 소수점 지원 여부는 박스/세션마다 한 번만 확인한다 (루프가 다시 켜질 때마다 scrollTop 을 되읽어 재측정하지 않는다)
    if (!ttsScroll.intOnly && (!ttsScroll.fracChecked || ttsScroll.fracBox !== box) && Math.abs(w - Math.round(w)) > 0.02) {
      // 소수점 쓰기를 한 번 해 보고, 그대로 돌아오지 않으면(정수 px 만 받는 기기) 소수점 누적 모드로 전환한다
      ttsScroll.fracChecked = true;
      ttsScroll.fracBox = box;
      try {
        var got = ttsScrollGet(box);
        if (Math.abs(got - w) > 0.05) { ttsScroll.intOnly = true; ttsScroll.accum = 0; ttsScroll.lastWritten = Math.round(got); }
      } catch (e) {}
    }
  }
  function ttsScrollFrame() {
    ttsScroll.raf = 0;
    if (!ttsScroll.active || ttsScroll.manual || !ttsScroll.el) { ttsScrollHalt(); return; }
    if (!ttsScroll.el.isConnected || !ttsScroll.el.parentNode) { ttsScrollReset(); return; }
    if (!ttsScrollAllowed() || ttsScrollOverlayOpen() || document.visibilityState === 'hidden') { ttsScrollHalt(); return; }
    var box = ttsScrollBox();
    var now = ttsScrollNow();
    var dt = ttsScroll.lastTs ? Math.min(100, Math.max(0, now - ttsScroll.lastTs)) : 16;
    ttsScroll.lastTs = now;
    var goal = ttsScroll.goal;
    var since = 0, predActive = false;
    // 최근 진행률 샘플 사이를 완만하게 선형 예측 — 커브가 88% 에서 멈추고 예측은 90%·최대 320ms 라 오버슈트하지 않는다
    if (ttsScroll.rate > 0 && ttsScroll.ratio >= 0) {
      since = now - ttsScroll.ratioTs;
      if (since < 0) since = 0;
      var hz = since > TTS_SCROLL_PREDICT_MS ? TTS_SCROLL_PREDICT_MS : since;
      var rp = ttsScroll.ratio + ttsScroll.rate * hz * TTS_SCROLL_PREDICT_FACTOR;
      if (rp > 1) rp = 1;
      if (rp > ttsScroll.ratio) { goal = ttsScrollTopFor(rp); predActive = true; }
    }
    // 시간(dt)에 독립적인 지수 평활 — 프레임이 빨라도 느려도 같은 속도로 따라간다
    var step = (goal - ttsScroll.pos) * (1 - Math.exp(-dt / TTS_SCROLL_TAU_MS));
    var maxStep = TTS_SCROLL_MAX_SPEED * dt;
    if (step > maxStep) step = maxStep; else if (step < -maxStep) step = -maxStep;
    var next = ttsScroll.pos + step;
    if (!predActive && Math.abs(goal - next) < TTS_SCROLL_EPS) next = goal;
    ttsScroll.pos = next;
    ttsScrollWrite(box, next);
    // v1.7.6: 예측 구간(since < TTS_SCROLL_PREDICT_MS = 320ms)이 열려 있는 동안에는 목표가 조금씩 앞으로 나아가므로
    //   한 프레임의 잔여 거리(goal - next)가 작아도 루프를 끊지 않는다 — 연속 재생 중에는 하나의 rAF 루프가 이어진다.
    //   (일시정지·정지·절 변경·오버레이·탭 이동·화면 숨김·사용자 터치는 위쪽 검사와 ttsScrollHalt() 에서 즉시 끊는다)
    var remaining = goal - next;
    var moving = Math.abs(remaining) > 0.01;
    var predicting = predActive && since < TTS_SCROLL_PREDICT_MS && (ttsScroll.rate > 0 || remaining > 0.01);
    if (moving || predicting) ttsScroll.raf = requestAnimationFrame(ttsScrollFrame);
    else ttsScrollHalt();   // 목표에 정착 — 다음 진행률 알림이 오면 다시 켠다
  }
  // v1.7.1: 안전 영역(홈 인디케이터 등) 아래 여백(px) — :root 의 --safe-b(env(safe-area-inset-bottom)) 값을 읽는다
  function safeAreaBottom() {
    try {
      var n = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-b'));
      return isFinite(n) && n > 0 ? n : 0;
    } catch (e) { return 0; }
  }
  // 읽기 영역의 보이는 경계 — 상단 앱바(+진행 막대) 아래 ~ 듣기 바(#tts-bar, 없으면 하단 내비) 위
  // v1.7.1: 몰입 모드(하단 메뉴가 숨겨진 동안)에는 화면 맨 아래(안전 영역 위 16px)까지 읽기 영역으로 쓴다
  function ttsScrollBounds() {
    var top = 0;
    var appbar = $('appbar');
    if (appbar) { var ar = appbar.getBoundingClientRect(); if (ar.height > 0) top = ar.bottom; }
    var pl = document.querySelector('.progress-line');
    if (pl) { var pr = pl.getBoundingClientRect(); if (pr.height > 0 && pr.bottom > top) top = pr.bottom; }
    top += TTS_SCROLL_TOP_MARGIN;
    var vh = window.innerHeight || document.documentElement.clientHeight || 844;
    var bottom;
    if (immersiveIsHidden()) {
      bottom = vh - safeAreaBottom() - IMMERSIVE_BOTTOM_MARGIN;
    } else {
      bottom = vh;
      var nav = $('bottom-nav');
      if (nav) { var nr = nav.getBoundingClientRect(); if (nr.height > 0 && nr.top < bottom) bottom = nr.top; }
      var bar = $('tts-bar');
      if (bar && !bar.hidden) { var br = bar.getBoundingClientRect(); if (br.height > 0 && br.top < bottom) bottom = br.top; }
      bottom -= TTS_SCROLL_BOTTOM_MARGIN;
    }
    return { top: top, bottom: bottom, visibleHeight: Math.max(80, bottom - top) };
  }
  function ttsScrollOverlayOpen() {
    try { return !!document.querySelector('.overlay:not([hidden])'); } catch (e) { return false; }
  }
  // v1.7.6: 기하 캐시 키 — 이 값이 그대로면 ttsScrollBounds()·getBoundingClientRect() 를 다시 부르지 않는다.
  //   화면 크기·몰입 모드 숨김 상태·글꼴/줄간격/글꼴 종류/번역본·본문 글꼴 로딩 상태·스크롤 박스가 바뀐 경우에만 다시 잰다.
  function ttsScrollGeomKey(box) {
    var fsStatus = '';
    try { fsStatus = (document.fonts && document.fonts.status) || ''; } catch (e) {}
    return [
      ttsScrollIsDoc(box) ? 'doc' : (box.id || 'box'),
      window.innerWidth || 0, window.innerHeight || 0,
      immersiveIsHidden() ? 'ih' : 'is',
      settings.fontSize, settings.lineHeight, settings.fontFamily, settings.translation || '',
      compareActive() ? ('cmp:' + compareTargetId()) : 'cmp-off',   // v1.8.0: 대조 켜짐/비교 역본이 바뀌면 절 높이가 달라지므로 기하 캐시를 다시 잰다
      (document.body && document.body.className) || '', fsStatus
    ].join('|');
  }
  // v1.7.6: 경계(bounds)·절 높이·기준점(anchorTop)·최대 스크롤(maxScroll·maxTop)을 한 번에 재고 캐시에 넣는다
  //   — 매 진행률 알림(250ms)마다 레이아웃을 강제로 다시 계산하던 getBoundingClientRect 4~5회 호출을 없앤다
  function ttsScrollMeasure(ve, box) {
    if (!ve || !box) return null;
    var b = ttsScrollBounds();
    var rect = ve.getBoundingClientRect();
    var height = rect.height;
    var cur = ttsScrollGet(box);
    var maxTop = ttsScrollMaxTop(box);
    ttsScroll.bounds = b;
    ttsScroll.verseHeight = height;
    ttsScroll.anchorTop = cur + (rect.top - b.top);   // 절 윗줄이 topBound 에 오는 scrollTop
    ttsScroll.maxScroll = Math.max(0, height - b.visibleHeight);
    ttsScroll.maxTop = maxTop;
    ttsScroll.geomBox = box;
    var key = ttsScrollGeomKey(box);
    // v1.7.6: 몰입 모드 전환 등으로 기하 상태가 바뀌었으면 경계가 안정될 때까지 잠시 더 잰다
    //   (듣기 바·하단 메뉴는 transform .28s 애니메이션으로 움직여 그 도중에 잰 값은 최종 위치와 다를 수 있다)
    if (ttsScroll.geomKey && key !== ttsScroll.geomKey) ttsScroll.geomSettleUntil = ttsScrollNow() + TTS_SCROLL_GEOM_SETTLE_MS;
    ttsScroll.geomKey = key;
    ttsScroll.geomValid = true;
    return { b: b, rect: rect, height: height, cur: cur, maxTop: maxTop };
  }
  // v1.7.6: 절이 바뀌지 않은 동안 기하가 낡았는지 — 낡았을 때만 다시 잰다
  function ttsScrollGeomStale(box) {
    if (!ttsScroll.geomValid || ttsScroll.geomBox !== box) return true;
    if (ttsScroll.geomKey !== ttsScrollGeomKey(box)) return true;
    if (ttsScroll.geomSettleUntil && ttsScrollNow() < ttsScroll.geomSettleUntil) return true;   // 경계가 바뀐 직후의 안정 구간
    return false;
  }
  // v1.7.6: 화면 크기·방향이 바뀌면 캐시한 기하를 버린다 (다음 진행률 알림에서 다시 잰다)
  function ttsScrollInvalidateGeom() {
    ttsScroll.geomValid = false;
    ttsScroll.geomKey = '';
  }
  function ttsScrollReset() {
    ttsScrollHalt();   // v1.7.3: rAF 루프도 즉시 끊는다
    ttsScroll.active = false;
    ttsScroll.verse = -1;
    ttsScroll.el = null;
    ttsScroll.manual = false;
    ttsScroll.lastRatio = -1;
    ttsScroll.ratio = -1;
    ttsScroll.ratioTs = 0;
    ttsScroll.rate = 0;
    ttsScroll.goal = 0;
    ttsScroll.pos = 0;
    ttsScroll.accum = 0;
    // v1.7.6: 기하 캐시와 소수점 지원 측정을 무효화한다 — 절·세션·박스가 바뀔 때 한 번만 다시 잰다
    ttsScroll.geomValid = false;
    ttsScroll.geomKey = '';
    ttsScroll.geomBox = null;
    ttsScroll.geomSettleUntil = 0;
    ttsScroll.bounds = null;
    ttsScroll.verseHeight = 0;
    ttsScroll.fracChecked = false;
    ttsScroll.fracBox = null;
  }
  function ttsScrollAllowed() {
    return !!(settings.ttsAutoScroll && activeView === 'reader' && TTS.isPlaying() && !TTS.isPaused());
  }
  // 절이 시작될 때(onVerse) — 긴 절이면 맨 윗부분을 topBound 에 맞추고, 짧은 절이면 보이는 읽기 영역 정가운데로
  function ttsScrollOnVerse(ve, i) {
    ttsScrollReset();
    if (!ve || !settings.ttsAutoScroll || activeView !== 'reader') return;
    var box = ttsScrollBox();
    var g = ttsScrollMeasure(ve, box);   // v1.7.6: 여기서 잰 기하를 이 절이 끝날 때까지 캐시로 재사용한다
    if (!g) return;
    var b = g.b, rect = g.rect, height = g.height, cur = g.cur;
    if (!(height > b.visibleHeight)) {
      // v1.6.6: 화면보다 짧은 절은 실제 보이는 읽기 영역의 정가운데에 맞춘다 (진행률로는 움직이지 않는다)
      //  - 상단 앱바 아래(b.top) ~ 듣기 바(#tts-bar, 없으면 하단 내비) 위(b.bottom)의 중간이 보이는 중심
      //  - 지금 scrollTop 기준으로 절의 세로 중간을 그 중심에 오게 하는 만큼만 스크롤한다 (부드럽게)
      var visibleCenter = (b.top + b.bottom) / 2;
      var targetShort = cur + (rect.top + height / 2) - visibleCenter;
      targetShort = Math.max(0, Math.min(g.maxTop, targetShort));
      ttsScrollSet(box, targetShort, true);
      return;
    }
    var target = Math.max(0, Math.min(g.maxTop, ttsScroll.anchorTop));   // 절의 맨 윗줄이 topBound 에 오도록 (가운데 정렬은 위·아래를 모두 잘라 낸다)
    ttsScrollSet(box, target, true);         // 절이 바뀐 처음 이동만 부드럽게
    ttsScroll.active = true;
    ttsScroll.verse = i;
    ttsScroll.el = ve;
    ttsScroll.manual = false;
    ttsScroll.lastRatio = 0;
    ttsScroll.goal = target;                 // v1.7.3: 진행률 루프가 출발할 기준 목표
    ttsScroll.pos = target;
  }
  // 음성 진행률(0~1) — 긴 절을 읽는 속도에 맞춰 내린다
  // v1.7.3: scrollTop 을 바로 점프시키지 않고 목표 위치(goal)·기준 기하·최근 진행률 속도만 갱신하고 rAF 루프를 깨운다
  // v1.7.6: 기하(anchorTop·maxScroll·maxTop·bounds)는 캐시를 재사용하고, 낡았을 때(절 시작 · resize/orientationchange · 글꼴/몰입 상태 변화)만 다시 잰다
  function ttsScrollOnProgress(ratio) {
    if (!ttsScroll.active || ttsScroll.manual || !ttsScroll.el) return;
    if (!ttsScrollAllowed()) return;
    if (ttsScrollOverlayOpen()) return;      // 설정·절 시트 등 오버레이가 열려 있으면 움직이지 않는다
    var ve = ttsScroll.el;
    if (!ve.isConnected || !ve.parentNode) { ttsScrollReset(); return; }
    ratio = Number(ratio);
    if (!isFinite(ratio)) return;
    if (ratio < 0) ratio = 0; else if (ratio > 1) ratio = 1;
    ttsScroll.lastRatio = ratio;
    var box = ttsScrollBox();
    if (ttsScrollGeomStale(box)) {
      // v1.7.6: 절 시작 이후 처음으로 기하가 낡았을 때만 다시 잰다 — anchorTop 은 지금 스크롤 위치와 무관하게 같은 값이 나온다
      if (!ttsScrollMeasure(ve, box)) return;
    }
    var b = ttsScroll.bounds;
    var height = ttsScroll.verseHeight;
    if (!(height > b.visibleHeight)) return;   // 짧은 절은 진행률로 움직이지 않는다 (v1.6.6 정가운데 유지)
    var maxScroll = ttsScroll.maxScroll;
    if (!(maxScroll > 0)) return;
    // 최근 진행률 샘플의 속도(ratio/ms) — 샘플 사이 선형 예측에만 쓴다
    var now = ttsScrollNow();
    if (ttsScroll.ratio >= 0 && now > ttsScroll.ratioTs && (now - ttsScroll.ratioTs) <= TTS_SCROLL_RATE_GAP_MS) {
      var inst = (ratio - ttsScroll.ratio) / (now - ttsScroll.ratioTs);
      if (inst >= 0 && inst <= TTS_SCROLL_MAX_RATE) ttsScroll.rate = ttsScroll.rate > 0 ? ttsScroll.rate * 0.5 + inst * 0.5 : inst;
      else ttsScroll.rate = 0;               // 뒤로 탐색·큰 점프(탐색)는 예측하지 않는다
    } else {
      ttsScroll.rate = 0;
    }
    ttsScroll.ratio = ratio;
    ttsScroll.ratioTs = now;
    var target = ttsScrollTopFor(ratio);
    ttsScroll.goal = target;
    if (ttsScrollReducedMotion()) {
      // 움직임 줄이기 설정: 연속 글라이드 없이 그 위치로 바로 옮긴다
      ttsScrollHalt();
      ttsScroll.pos = target;
      ttsScroll.lastWritten = target;
      ttsScrollSet(box, target, false);
      return;
    }
    if (!ttsScroll.raf) {
      // 루프가 멈춰 있었으면 지금 실제 위치에서 다시 출발한다
      //  - 최근 속도만큼 앞을 내다본 위치(lead)가 지금 위치와 0.6px 미만으로 가깝다면 굳이 다시 켜지 않는다
      //    (정수 px 로 반올림되는 기기에서 목표의 소수부가 0.5 근처일 때 1px 오르내리기를 막는다)
      //  - v1.7.6: fracChecked 는 여기서 되돌리지 않는다 — 소수점 지원 여부는 박스/세션당 한 번만 잰다
      var cur = ttsScrollGet(box);
      var lead = target;
      if (ttsScroll.rate > 0) {
        var rLead = ratio + ttsScroll.rate * TTS_SCROLL_PREDICT_MS * TTS_SCROLL_PREDICT_FACTOR;
        if (rLead > 1) rLead = 1;
        if (rLead > ratio) lead = ttsScrollTopFor(rLead);
      }
      var gap = ttsScroll.intOnly ? TTS_SCROLL_RESTART_GAP : 0.05;
      if (Math.abs(lead - cur) < gap && Math.abs(target - cur) < gap) return;
      ttsScroll.pos = cur;
      ttsScroll.lastWritten = cur;
      ttsScroll.accum = 0;
      ttsScroll.lastTs = 0;
      ttsScrollHoldBehavior(box);
      ttsScroll.raf = requestAnimationFrame(ttsScrollFrame);
    }
  }
  // 진행률 알림이 와도 지금 보고 있는 긴 절이 아닌 다른 절의 늦은 알림은 무시한다
  function ttsScrollOnProgressForVerse(ratio, info) {
    if (!ttsScroll.active) return;
    if (info && typeof info.index === 'number' && info.index !== ttsScroll.verse) return;
    ttsScrollOnProgress(ratio);
  }
  // 사용자가 직접 스크롤하려는 손짓(터치·휠·포인터)이 오면 그 절에서는 자동 스크롤을 멈춘다 — 다음 절 onVerse 에서 다시 켜진다
  function bindTtsScrollYield() {
    var box = $('reader-scroll');
    if (!box || !box.addEventListener) return;
    function yieldByUser() {
      if (ttsScroll.active && !ttsScroll.manual) { ttsScroll.manual = true; ttsScrollHalt(); }   // v1.7.3: rAF 도 즉시 끊는다
    }
    try { box.addEventListener('touchstart', yieldByUser, { passive: true }); } catch (e) { box.addEventListener('touchstart', yieldByUser, false); }
    try { box.addEventListener('wheel', yieldByUser, { passive: true }); } catch (e) { box.addEventListener('wheel', yieldByUser, false); }
    try { box.addEventListener('pointerdown', yieldByUser, { passive: true }); } catch (e) { box.addEventListener('pointerdown', yieldByUser, false); }
    // v1.7.6: 화면 크기·방향이 바뀌면 캐시한 기하를 버린다 — 다음 진행률 알림에서 새 경계로 다시 잰다
    try { window.addEventListener('resize', ttsScrollInvalidateGeom, { passive: true }); } catch (e) { try { window.addEventListener('resize', ttsScrollInvalidateGeom, false); } catch (e2) {} }
    try { window.addEventListener('orientationchange', ttsScrollInvalidateGeom, { passive: true }); } catch (e) { try { window.addEventListener('orientationchange', ttsScrollInvalidateGeom, false); } catch (e2) {} }
  }

  function initTts() {
    TTS.init({
      onVerse: function (i, item) {
        if (!ttsPos) return;
        var cs = document.querySelectorAll('.verse.tts-current');
        for (var k = 0; k < cs.length; k++) cs[k].classList.remove('tts-current');
        var ve = document.getElementById('verse-' + ttsPos.b + '-' + ttsPos.c + '-' + item.v);
        if (ve) {
          ve.classList.add('tts-current');
        }
        updateTtsBar();   // v1.6.4: 듣기 바를 먼저 보이게 해야 긴 절 스크롤의 보이는 영역(아래 경계)을 정확히 잡는다
        // v1.6.4: 긴 절은 윗부분을 topBound 에 맞춰 시작하고 음성 진행률을 따라 내린다 (v1.6.6: 짧은 절은 보이는 영역 정가운데로)
        if (ve) ttsScrollOnVerse(ve, i);
        else ttsScrollReset();
      },
      // v1.6.4: 음성 진행률(0~1) — 긴 절이면 읽는 속도에 맞춰 부드럽게 내린다
      onProgress: function (ratio, info) { ttsScrollOnProgressForVerse(ratio, info); },
      onState: function () {
        updateTtsBar();
        if (!TTS.isPlaying()) ttsScrollReset();   // v1.6.4: 정지되면 진행률 스크롤 상태도 정리
        else if (TTS.isPaused()) ttsScrollHalt(); // v1.7.3: 일시정지 → 진행 중인 rAF 글라이드 즉시 중단
        immersiveSync();                          // v1.7.1: 재생·재개 → 하단 메뉴 숨김 · 일시정지·정지 → 보임
      },
      onVoices: function () { refreshVoiceSelect(); },
      onUsage: function () { refreshGoogleUsageUI(); },
      onFallback: function (info) {
        // v1.5.3: Google Cloud TTS 안전 상한 도달/오류 → 재생을 멈추지 않고 무료 AI 음성으로 자동 전환
        // v1.5.6: 'transient' = 네트워크·5xx 일시 오류 — 이번 듣기에서만 우회하고 다음 듣기 때 Google 재시도
        var reason = info && info.reason;
        toast(reason === 'transient'
          ? 'Google 음성 연결이 잠시 불안정해 이번 듣기 동안 무료 AI 음성으로 이어서 재생합니다 (다음 듣기 때 Google 다시 시도)'
          : (reason === 'error'
            ? 'Google 음성 연결 오류로 무료 AI 음성으로 자동 전환합니다'
            : 'Google 무료 안전 상한에 도달해 무료 AI 음성으로 자동 전환합니다'), 5200);
        refreshGoogleUsageUI();
      },
      onError: function (err) {
        var code = String(err || '');
        if (code === 'device-stopped') {
          // v1.6.7: 기기 내장 음성이 5회 연속 오류로 멈췄을 때 조용히 끝나지 않게 안내한다
          ttsPos = null;
          updateTtsBar();
          toast(TTS.errorMessage ? TTS.errorMessage(code) : '기기 내장 음성으로 읽지 못해 멈췄습니다', 4500);
          console.warn('[TTS]', code);
          return;
        }
        if (/^preview-/.test(code)) {
          // v1.6.3 (B7): 설정의 「미리 듣기」 실패는 알림만 한다 — 듣고 있던 장·절(ttsPos)를 지우지 않아
          //              하이라이트·장 자동 넘김·100% 완독 판정이 그대로 이어진다. 멈춰 둔 본문 듣기는 TTS 가 이어 준다.
          var pmsg = TTS.errorMessage ? TTS.errorMessage(code) : '미리 듣기를 재생하지 못했습니다 · 다시 시도해 주세요';
          toast(pmsg, 4500);
          console.warn('[AI TTS preview]', code);
          return;
        }
        if (err && /^(google|edge)-/.test(code)) {
          // AI 음성 오류(키 누락 · 400/403/429/5xx · 네트워크 등) — 알기 쉬운 안내 후 깔끔히 정지
          var msg = TTS.errorMessage ? TTS.errorMessage(code) : 'AI 음성 오류가 발생했습니다';
          ttsPos = null;
          updateTtsBar();
          toast(msg, 4500);
          console.warn('[AI TTS]', code);
          return;
        }
        if (err === 'not-allowed' || err === 'audio-busy' || err === 'synthesis-unavailable' || err === 'language-unavailable') {
          console.warn('[TTS]', err);
        }
      },
      onEnd: function (stats) {
        // 현재 장을 끝까지 읽음 → 다음 장 자동 넘김
        // v1.4.0: 마지막 절까지 다 들었을 때(onEnd)만 자동으로 읽음 +1.
        // 중간에 ⏹ 정지·일시정지는 TTS 가 onEnd 를 부르지 않으므로 체크되지 않는다.
        // v1.6.1: 그 장 전체 절을 100% 실제로 재생했을 때만 읽음 +1 (TTS READ_MIN_RATIO 1.0).
        //          이어 듣기로 나눠 들은 절도 TTS 가 장별 누적(kb.ttsPlayed.v1)과 합산해 stats.played/total/counted 로 넘긴다.
        //          마지막 절만 듣거나 일부만 들어 100% 미만이면 읽음 횟수를 올리지 않고 누적 기록은 유지한다 (나중에 빠진 절을 채울 수 있게).
        if (!ttsPos) { updateTtsBar(); return; }
        var from = ttsPos;
        var total = stats && stats.total ? stats.total : 0;
        var playedN = stats && stats.played != null ? stats.played : total;
        var counted = stats ? !!stats.counted : true;
        var newCount = 0, readNote = '', readSaved = true;
        if (counted) {
          newCount = Store.incrementRead(from.b, from.c);
          readSaved = lastStoreSaveOk();   // v1.7.7: 저장 공간 부족 등으로 저장하지 못했으면 성공 안내 대신 실패 안내를 띄운다
          // v1.6.1: 100% 를 채워 읽음 +1 이 완료되면 그 장의 누적 재생 기록을 비운다 (다음 회독은 0%부터 새로 샌다)
          if (Store.ttsPlayedClear) Store.ttsPlayedClear(from.b, from.c);
          readNote = '「' + bookName(from.b) + ' ' + from.c + '장」 읽음 (' + newCount + '회)';
        } else {
          readNote = '「' + bookName(from.b) + ' ' + from.c + '장」 ' + playedN + '/' + total + '절만 들어 읽음 횟수는 올리지 않았습니다';
        }
        if (!readSaved) readNote = '';
        if (!settings.ttsAutoNext) {
          // 한 장을 끝까지 다 들었으면 이어 듣기 위치를 지운다 (다음엔 1절부터) — v1.3.1
          clearTtsResumeFor(from.b, from.c);
          ttsPos = null;
          updateTtsBar();
          refreshAfterReadChange();   // 읽음 횟수·진도 즉시 갱신
          toast(!readSaved ? SAVE_FAIL_MSG : (counted ? ('이 장을 다 읽었습니다 · ' + readNote) : readNote), (counted && readSaved) ? 2600 : 3600);
          return;
        }
        var next = adjacent(from.b, from.c, 1);
        var tries = 0;
        while (next && tries < 5 && !activeHasChapter(next.b, next.c)) { next = adjacent(next.b, next.c, 1); tries++; }
        if (!next) {
          clearTtsResumeFor(from.b, from.c);
          ttsPos = null;
          updateTtsBar();
          refreshAfterReadChange();
          toast(!readSaved ? SAVE_FAIL_MSG : (counted ? ('마지막 장까지 다 읽었습니다 · ' + readNote) : readNote), 2600);
          return;
        }
        // v1.5.6: 검색·목차·통독표·보관함을 보고 있으면 화면을 빼앗지 않고 듣기(내부 장·진행 막대·미니 플레이어)만 다음 장으로 넘긴다
        var stayView = activeView !== 'reader';
        var keepSheet = !$('verse-sheet').hidden;   // 메모 편집 중이면 시트와 입력 내용을 그대로 둔다
        // v1.7.0: 이 장을 100% 다 들었으면 그 약속(구약/신약)의 이어 듣기 위치를 지운다 — 다음에 그 약속에서는 1절부터.
        //          다음 장이 다른 약속(말라기→마태복음)이어도 완독한 장의 마지막 절이 그 약속 자리에 남지 않게 한다
        if (counted) clearTtsResumeFor(from.b, from.c);
        // v1.6.3: 자동 장 넘김은 히스토리를 쌓지 않고 현재 항목 주소만 바꾼다(replace:true) · 이번 듣기의 일시 우회를 유지한 채 다음 장을 시작(B8)
        openChapter(next.b, next.c, { keepTts: true, noView: stayView, keepSheet: keepSheet, replace: true });
        refreshAfterReadChange();   // 화면 헤더·진도 표시 즉시 갱신
        if (chapterVerses.length) {
          // 자동 넘김으로 다음 장 1절이 시작되면 이어 듣기 위치도 새 장 1절로 갱신된다
          if (Store.setTtsResume) Store.setTtsResume({ book: next.b, chapter: next.c, verse: 1, ts: Date.now() });
          startTtsForChapter(0, { keepSessionFallback: true });
          toast(!readSaved ? SAVE_FAIL_MSG : (readNote + ' · ' + bookName(next.b) + ' ' + next.c + '장으로 넘어갑니다'), 2600);
        }
        else { ttsPos = null; updateTtsBar(); toast(!readSaved ? SAVE_FAIL_MSG : readNote, 2600); }
      }
    });
  }

  // ══════════════════════════════════════════════════════════════════
  // 자동 스크롤 (소리 없이 눈으로 읽을 때)
  // ══════════════════════════════════════════════════════════════════
  function asSpeedLabel(v) {
    var n = Number(v);
    return (n === Math.round(n) ? n.toFixed(1) : String(n)) + 'x';
  }
  function asSpeedIndex(v) {
    var best = 0, diff = Infinity;
    for (var i = 0; i < AS_SPEEDS.length; i++) {
      var d = Math.abs(AS_SPEEDS[i] - Number(v));
      if (d < diff) { diff = d; best = i; }
    }
    return best;
  }
  // v1.6.7: 자동 스크롤 중에도 화면이 꺼지지 않게 WakeLock 을 요청한다.
  //   TTS(js/tts.js)의 WakeLock 과 별개의 sentinel 을 쓰므로 자동 스크롤을 멈춰도 듣기 중인 화면 꺼짐 방지는 건드리지 않는다
  //   (OS 가 백그라운드에서 해제하면 release 이벤트로 비우고, 화면에 돌아오면 visibilitychange 에서 다시 요청한다).
  // v1.7.5: 안드로이드 완전 설치형(성경읽기 Pro)의 WebView 는 navigator.wakeLock 을 지원하지 않거나 거부하므로,
  //   KBNative.setKeepScreenOn(true/false) 로 네이티브 FLAG_KEEP_SCREEN_ON 을 함께 켜고 끈다(일반 브라우저에서는 아무 일도 하지 않음).
  var asKeepScreenOn = false;
  function asNativeKeepScreen(on) {
    on = !!on;
    if (asKeepScreenOn === on) return;
    try {
      if (window.KBNative && typeof window.KBNative.setKeepScreenOn === 'function') {
        window.KBNative.setKeepScreenOn(on);
        asKeepScreenOn = on;
      }
    } catch (e) {}
  }
  var asWakeLock = null;
  var asWakeSeq = 0;   // v1.7.7: WakeLock 요청 세대 — 정지·일시정지 뒤 늦게 도착한 lock 을 then 안에서 해제하기 위한 토큰
  function asWakeShouldHold() {
    return !!(autoScroll.active && !autoScroll.paused && !autoScroll.overlayPaused && document.visibilityState !== 'hidden');
  }
  function asWakeRequest() {
    try {
      if (!autoScroll.active || autoScroll.paused || autoScroll.overlayPaused) return;
      asNativeKeepScreen(true);   // v1.7.5: 네이티브 화면 켜짐 유지(자동 스크롤 진행 중일 때만)
      if (asWakeLock) return;
      if (!(navigator.wakeLock && typeof navigator.wakeLock.request === 'function')) return;
      var seq = asWakeSeq;
      navigator.wakeLock.request('screen').then(function (lock) {
        // v1.7.7: 요청이 끝나기 전에 정지·일시정지·오버레이·화면 숨김이 되었으면 즉시 해제하고 asWakeLock 에 저장하지 않는다
        if (!asWakeShouldHold() || seq !== asWakeSeq || asWakeLock) { try { if (lock && lock.release) lock.release(); } catch (e) {} return; }
        asWakeLock = lock;
        try { lock.addEventListener('release', function () { if (asWakeLock === lock) asWakeLock = null; }); } catch (e) {}
      }).catch(function () { /* 배터리 절약 모드 등에서는 거부될 수 있음 */ });
    } catch (e) {}
  }
  function asWakeRelease() {
    asWakeSeq++;   // v1.7.7: 진행 중인 요청이 늦게 도착해도 then 안에서 해제되게 한다
    asNativeKeepScreen(false);   // v1.7.5: 네이티브 화면 켜짐 유지 해제
    var lock = asWakeLock;
    asWakeLock = null;
    try { if (lock && typeof lock.release === 'function') lock.release(); } catch (e) {}
  }

  // v1.7.7: 오버레이(절 시트·설정·번역본·글꼴)가 열려 있는 동안 자동 스크롤을 일시정지한다.
  //   사용자가 직접 누른 일시정지(autoScroll.paused)와 구분되는 overlayPaused 를 쓴다 — 오버레이가 모두 닫히면
  //   사용자가 수동 일시정지하지 않은 경우에만 이어 간다 (장 끝·새 장 시작 대기 카운트다운도 멈춰 둔다).
  function autoScrollOverlayHold() {
    if (!autoScroll.active || autoScroll.overlayPaused) return;
    autoScroll.overlayPaused = true;
    cancelAnimationFrame(autoScroll.raf);
    autoScroll.raf = 0;
    autoScroll.lastTs = 0;
    if (autoScroll.waiting && !autoScroll.paused) autoScrollHoldWait();   // 수동 일시정지 중이면 이미 대기 시각을 멈춰 둔 상태 그대로 둔다
    asWakeRelease();
    updateAutoScrollUI();
  }
  function autoScrollOverlayResume() {
    if (!autoScroll.overlayPaused) return;
    autoScroll.overlayPaused = false;
    if (!autoScroll.active) { updateAutoScrollUI(); return; }
    // 사용자가 직접 일시정지해 둔 상태라면 닫아도 임의로 다시 시작하지 않는다
    if (autoScroll.paused || anyOverlayOpen()) { updateAutoScrollUI(); return; }
    var box = $('reader-scroll');
    autoScroll.pos = box ? box.scrollTop : 0;
    autoScroll.lastTs = 0;
    cancelAnimationFrame(autoScroll.raf);
    autoScroll.raf = 0;
    if (autoScroll.waiting) {
      autoScrollResumeWait();
      if (!autoScroll.waiting) autoScroll.raf = requestAnimationFrame(autoScrollTick);
    } else {
      autoScroll.raf = requestAnimationFrame(autoScrollTick);
    }
    asWakeRequest();
    updateAutoScrollUI();
  }
  function autoScrollOverlaySync() {
    if (!autoScroll.active) return;
    if (anyOverlayOpen()) autoScrollOverlayHold();
    else autoScrollOverlayResume();
  }

  function autoScrollMax(box) { return Math.max(0, box.scrollHeight - box.clientHeight); }

  function autoScrollWaitRemainingMs() {
    if (!autoScroll.waiting) return 0;
    if (autoScroll.paused) return Math.max(0, autoScroll.waitRemain);
    return Math.max(0, autoScroll.waitEnd - Date.now());
  }

  function updateAutoScrollUI() {
    var active = autoScroll.active;
    document.body.classList.toggle('autoscroll-active', active);
    var bar = $('as-bar');
    if (bar) bar.hidden = !active;
    var fab = $('as-fab');
    if (fab) fab.hidden = active;
    immersiveSync();   // v1.7.1: 자동 스크롤 실행 중(!paused) → 하단 메뉴 숨김 · 일시정지·정지 → 보임
    if (!active) return;
    var paused = autoScroll.paused;
    var titleEl = $('as-title'), subEl = $('as-sub');
    if (autoScroll.waiting) {
      // v1.5.1: 장 끝에서 다음 장으로 넘어가기 전 10초 대기 · v1.5.2: 새 장 맨 위에서 스크롤 시작 전 10초 대기 — 남은 초를 보여 준다
      var remSec = Math.max(0, Math.ceil(autoScrollWaitRemainingMs() / 1000));
      if (autoScroll.waitKind === 'start') {
        if (paused) {
          titleEl.textContent = '자동 스크롤 일시정지됨';
          subEl.textContent = '시작 대기 · ' + remSec + '초 남음';
        } else {
          titleEl.textContent = remSec + '초 뒤 스크롤 시작';
          subEl.textContent = bookName(current.b) + ' ' + current.c + '장 · ' + asSpeedLabel(settings.autoScrollSpeed);
        }
      } else {
        var nxt = autoScroll.waitNext;
        var nextLabel = nxt ? (bookName(nxt.b) + ' ' + nxt.c + '장') : '다음 장';
        if (paused) {
          titleEl.textContent = '자동 스크롤 일시정지됨';
          subEl.textContent = '장 끝 대기 · ' + remSec + '초 남음';
        } else {
          titleEl.textContent = '장 끝 · ' + remSec + '초 뒤 다음 장';
          subEl.textContent = nextLabel + '으로 · ' + asSpeedLabel(settings.autoScrollSpeed);
        }
      }
    } else {
      titleEl.textContent = paused ? '자동 스크롤 일시정지됨' : '자동 스크롤 중';
      subEl.textContent = asSpeedLabel(settings.autoScrollSpeed) + (settings.autoScrollNext ? ' · 장 끝 10초 뒤 다음 장으로' : ' · 장 끝에서 멈춤');
    }
    $('as-speed-val').textContent = asSpeedLabel(settings.autoScrollSpeed);
    var use = $('as-pause').querySelector('use');
    if (use) use.setAttribute('href', paused ? '#i-play' : '#i-pause');
    $('as-pause').setAttribute('aria-label', paused ? '자동 스크롤 계속' : '자동 스크롤 일시정지');
    $('as-pause').setAttribute('aria-pressed', paused ? 'false' : 'true');
    var si = asSpeedIndex(settings.autoScrollSpeed);
    $('as-slower').disabled = si <= 0;
    $('as-faster').disabled = si >= AS_SPEEDS.length - 1;
  }

  function autoScrollTick(ts) {
    if (!autoScroll.active || autoScroll.paused || autoScroll.overlayPaused || autoScroll.waiting || anyOverlayOpen()) return;
    var box = $('reader-scroll');
    if (!box) { stopAutoScroll(); return; }
    if (!autoScroll.lastTs) autoScroll.lastTs = ts;
    var dt = Math.min(0.1, Math.max(0, (ts - autoScroll.lastTs) / 1000));
    autoScroll.lastTs = ts;
    var st = box.scrollTop;
    // 사용자가 손으로 스크롤했으면 그 위치에서 이어 간다
    if (Math.abs(st - autoScroll.pos) > 3) autoScroll.pos = st;
    var max = autoScrollMax(box);
    autoScroll.pos += AS_BASE_PX * Number(settings.autoScrollSpeed) * dt;
    if (autoScroll.pos >= max) {
      box.scrollTop = max;
      autoScroll.pos = max;
      autoScrollReachedBottom();
      return;
    }
    box.scrollTop = autoScroll.pos;
    autoScroll.raf = requestAnimationFrame(autoScrollTick);
  }

  // 다음에 넘어갈 수 있는 장(본문이 있는 가장 가까운 다음 장)
  function autoScrollNextChapter() {
    var next = adjacent(current.b, current.c, 1);
    var tries = 0;
    while (next && tries < 5 && !activeHasChapter(next.b, next.c)) { next = adjacent(next.b, next.c, 1); tries++; }
    return next;
  }

  function autoScrollClearWait() {
    if (autoScroll.waitTimer) { clearTimeout(autoScroll.waitTimer); autoScroll.waitTimer = 0; }
    if (autoScroll.waitTick) { clearInterval(autoScroll.waitTick); autoScroll.waitTick = 0; }
    autoScroll.waiting = false;
    autoScroll.waitKind = '';
    autoScroll.waitEnd = 0;
    autoScroll.waitRemain = 0;
    autoScroll.waitNext = null;
  }

  function autoScrollStartWaitTimer(ms) {
    if (autoScroll.waitTimer) { clearTimeout(autoScroll.waitTimer); autoScroll.waitTimer = 0; }
    autoScroll.waitTimer = setTimeout(function () {
      autoScroll.waitTimer = 0;
      if (autoScroll.waitKind === 'start') autoScrollFinishStartWait();
      else autoScrollAdvanceAfterWait();
    }, Math.max(0, ms));
    if (!autoScroll.waitTick) {
      autoScroll.waitTick = setInterval(function () {
        if (!autoScroll.active || !autoScroll.waiting) { autoScrollClearWait(); return; }
        if (!autoScroll.paused && !autoScroll.overlayPaused) updateAutoScrollUI();
      }, 250);
    }
  }

  // v1.5.1: 장 끝 도달 → 10초 대기(카운트다운) 후 다음 장으로
  function autoScrollBeginWait(next) {
    if (!autoScroll.active || autoScroll.paused || autoScroll.overlayPaused) return;
    cancelAnimationFrame(autoScroll.raf);
    autoScroll.raf = 0;
    autoScroll.lastTs = 0;
    autoScrollClearWait();
    autoScroll.waiting = true;
    autoScroll.waitKind = 'bottom';
    autoScroll.waitNext = next ? { b: next.b, c: next.c } : null;
    autoScroll.waitRemain = AS_BOTTOM_WAIT_MS;
    autoScroll.waitEnd = Date.now() + AS_BOTTOM_WAIT_MS;
    autoScrollStartWaitTimer(AS_BOTTOM_WAIT_MS);
    updateAutoScrollUI();
    toast('「' + bookName(current.b) + ' ' + current.c + '장」 끝에 도달했습니다 · ' + Math.round(AS_BOTTOM_WAIT_MS / 1000) + '초 뒤 다음 장으로 넘어갑니다', 2600);
  }

  // v1.5.2: 새 장 맨 위(scrollTop = 0)에서 10초 대기(카운트다운) 후 자동 스크롤을 시작
  function autoScrollBeginStartWait() {
    if (!autoScroll.active) return;
    cancelAnimationFrame(autoScroll.raf);
    autoScroll.raf = 0;
    autoScroll.lastTs = 0;
    autoScrollClearWait();
    autoScroll.waiting = true;
    autoScroll.waitKind = 'start';
    autoScroll.waitNext = null;
    autoScroll.pos = 0;
    autoScroll.waitRemain = AS_START_WAIT_MS;
    autoScroll.waitEnd = Date.now() + AS_START_WAIT_MS;
    autoScrollStartWaitTimer(AS_START_WAIT_MS);
    updateAutoScrollUI();
    toast('「' + bookName(current.b) + ' ' + current.c + '장」 맨 위에서 ' + Math.round(AS_START_WAIT_MS / 1000) + '초 뒤 자동 스크롤을 시작합니다', 2600);
  }

  // 새 장 시작 대기 만료 → 맨 위에서 자동 스크롤 시작
  function autoScrollFinishStartWait() {
    autoScrollClearWait();
    if (!autoScroll.active || autoScroll.paused || autoScroll.overlayPaused || anyOverlayOpen()) return;   // 대기 중 정지·일시정지·오버레이 열림이면 시작하지 않는다
    var box = $('reader-scroll');
    if (!box) { stopAutoScroll(); return; }
    autoScroll.pos = box.scrollTop;
    autoScroll.lastTs = 0;
    cancelAnimationFrame(autoScroll.raf);
    autoScroll.raf = requestAnimationFrame(autoScrollTick);
    asWakeRequest();   // v1.6.7: 시작 대기 뒤 스크롤 시작 시점에도 WakeLock 확인
    updateAutoScrollUI();
    toast('자동 스크롤을 시작합니다 (' + asSpeedLabel(settings.autoScrollSpeed) + ')');
  }

  // 일시정지: 남은 대기 시간을 기억하고 타이머를 멈춘다
  function autoScrollHoldWait() {
    if (!autoScroll.waiting) return;
    if (autoScroll.waitTimer) { clearTimeout(autoScroll.waitTimer); autoScroll.waitTimer = 0; }
    if (autoScroll.waitTick) { clearInterval(autoScroll.waitTick); autoScroll.waitTick = 0; }
    autoScroll.waitRemain = Math.max(0, autoScroll.waitEnd - Date.now());
    autoScroll.waitEnd = Date.now() + autoScroll.waitRemain;
  }

  // 일시정지 해제: 남은 시간만큼 다시 대기
  function autoScrollResumeWait() {
    if (!autoScroll.waiting || !autoScroll.active) return;
    if (autoScroll.waitKind !== 'start') {
      var next = autoScrollNextChapter();
      if (!next) { autoScrollClearWait(); return; }
      autoScroll.waitNext = { b: next.b, c: next.c };
    }
    var ms = Math.max(0, autoScroll.waitRemain);
    autoScroll.waitEnd = Date.now() + ms;
    autoScrollStartWaitTimer(ms);
  }

  function autoScrollAdvanceAfterWait() {
    // v1.7.7: 오버레이가 열려 있으면 장을 넘기지 않고 대기 상태를 유지한다 (닫히면 남은 대기부터 이어 센다)
    if (anyOverlayOpen()) {
      if (autoScroll.active) {
        if (!autoScroll.overlayPaused) autoScrollOverlaySync();
        if (autoScroll.waiting && !autoScroll.paused) autoScrollHoldWait();
      }
      return;
    }
    autoScrollClearWait();
    if (!autoScroll.active || autoScroll.paused) return;   // 대기 중 정지·일시정지되면 넘어가지 않는다
    var next = autoScrollNextChapter();
    if (!next) {
      var hasNext = !!adjacent(current.b, current.c, 1);
      stopAutoScroll();
      toast(hasNext ? '이 장 끝에 도달해 자동 스크롤을 멈췄습니다' : '마지막 장 끝에 도달해 자동 스크롤을 멈췄습니다');
      return;
    }
    openChapter(next.b, next.c, { keepAutoScroll: true });
    if (!autoScroll.active) return;   // 넘어가는 사이에 정지되었으면 재개하지 않는다
    autoScroll.pos = 0;
    autoScroll.lastTs = 0;
    cancelAnimationFrame(autoScroll.raf);
    autoScroll.raf = 0;
    // v1.5.2: 새 장으로 넘어온 직후 바로 내리지 않고 맨 위에서 10초 대기(카운트다운) 후 시작
    autoScrollBeginStartWait();
  }

  function autoScrollReachedBottom() {
    if (!autoScroll.active) return;
    if (autoScroll.waiting) return;
    if (settings.autoScrollNext) {
      var next = autoScrollNextChapter();
      if (next) {
        autoScrollBeginWait(next);
        return;
      }
    }
    var hasNext = !!adjacent(current.b, current.c, 1);
    stopAutoScroll();
    toast(hasNext ? '이 장 끝에 도달해 자동 스크롤을 멈췄습니다' : '마지막 장 끝에 도달해 자동 스크롤을 멈췄습니다');
  }

  function startAutoScroll() {
    if (activeView !== 'reader') showView('reader');
    if (TTS.isPlaying() || TTS.isPaused()) stopTts();
    var box = $('reader-scroll');
    if (!box) return;
    autoScroll.active = true;
    autoScroll.paused = false;
    autoScroll.overlayPaused = false;
    autoScrollClearWait();
    // 픽셀 단위 자동 스크롤이 브라우저의 부드러운 스크롤 애니메이션과 겹치지 않게 한다
    try { box.style.scrollBehavior = 'auto'; } catch (e) {}
    autoScroll.pos = box.scrollTop;
    autoScroll.lastTs = 0;
    if (anyOverlayOpen()) { autoScrollOverlayHold(); return; }   // v1.7.7: 오버레이 뒤에서는 시작하지 않는다
    updateAutoScrollUI();
    asWakeRequest();   // v1.6.7: 자동 스크롤 중 화면 꺼짐 방지
    cancelAnimationFrame(autoScroll.raf);
    autoScroll.raf = requestAnimationFrame(autoScrollTick);
    toast('자동 스크롤을 시작합니다 (' + asSpeedLabel(settings.autoScrollSpeed) + ')');
  }

  function pauseAutoScroll(force) {
    if (!autoScroll.active) return;
    var next = typeof force === 'boolean' ? force : !autoScroll.paused;
    if (next === autoScroll.paused) { updateAutoScrollUI(); return; }
    autoScroll.paused = next;
    cancelAnimationFrame(autoScroll.raf);
    autoScroll.raf = 0;
    if (next) {
      asWakeRelease();   // v1.6.7: 일시정지하면 자동 스크롤의 WakeLock 해제 (TTS 의 WakeLock 과 별개)
      // 일시정지: 장 끝 대기 중이면 남은 시간을 멈춰 둔다
      if (autoScroll.waiting && !autoScroll.overlayPaused) autoScrollHoldWait();
    } else if (autoScroll.overlayPaused || anyOverlayOpen()) {
      // v1.7.7: 오버레이가 열려 있으면 수동 일시정지를 풀어도 오버레이 뒤에서 스크롤을 시작하지 않는다
      if (!autoScroll.overlayPaused) { autoScroll.overlayPaused = true; if (autoScroll.waiting) autoScrollHoldWait(); }
    } else {
      asWakeRequest();   // v1.6.7: 다시 시작하면 WakeLock 재요청
      var box = $('reader-scroll');
      if (autoScroll.waiting && (autoScroll.waitKind === 'start' || (box && box.scrollTop >= autoScrollMax(box) - 4))) {
        // 장 끝 대기(바닥) 또는 새 장 시작 대기: 남은 시간만큼 이어서 센다
        autoScroll.pos = box ? box.scrollTop : 0;
        autoScroll.lastTs = 0;
        autoScrollResumeWait();
        if (!autoScroll.waiting) autoScroll.raf = requestAnimationFrame(autoScrollTick);
      } else {
        // 위로 스크롤했거나 장 끝이 아니면 대기 없이 그 자리에서 다시 내려간다
        autoScrollClearWait();
        autoScroll.pos = box ? box.scrollTop : 0;
        autoScroll.lastTs = 0;
        autoScroll.raf = requestAnimationFrame(autoScrollTick);
      }
    }
    updateAutoScrollUI();
  }

  function stopAutoScroll() {
    autoScroll.active = false;
    autoScroll.paused = false;
    autoScroll.overlayPaused = false;
    asWakeRelease();   // v1.6.7: 자동 스크롤 정지 → 이 자동 스크롤의 WakeLock 해제
    autoScrollClearWait();
    if (autoScroll.raf) cancelAnimationFrame(autoScroll.raf);
    autoScroll.raf = 0;
    autoScroll.lastTs = 0;
    autoScroll.pos = 0;
    document.body.classList.remove('autoscroll-active');
    var box = $('reader-scroll');
    if (box) { try { box.style.scrollBehavior = ''; } catch (e) {} }
    var bar = $('as-bar');
    if (bar) bar.hidden = true;
    var fab = $('as-fab');
    if (fab) fab.hidden = false;
    immersiveSync();   // v1.7.1: 자동 스크롤 정지 → 하단 메뉴 보임
  }

  function stepAutoScrollSpeed(dir) {
    var i = clamp(asSpeedIndex(settings.autoScrollSpeed) + dir, 0, AS_SPEEDS.length - 1);
    var v = AS_SPEEDS[i];
    if (v === settings.autoScrollSpeed) return;
    settings.autoScrollSpeed = v;
    var saved = saveSettings();
    updateAutoScrollUI();
    if (saved) toast('자동 스크롤 속도 ' + asSpeedLabel(v));
  }

  // ══════════════════════════════════════════════════════════════════
  // v1.7.1: 몰입 모드 — 자동 읽기(TTS)·자동 스크롤 중 하단 메뉴 자동 숨김
  //  · 실행 중이면 body.reading-view.immersive-chrome 으로 #bottom-nav·#tts-bar·#as-bar·#tts-fab·#as-fab 를
  //    부드럽게 내려 숨긴다 (상단 앱바는 그대로 — 책·장·번역본·Aa 는 읽을 수 있게 남는다)
  //  · 숨김 상태에서 읽기 영역을 누르면 하단 컨트롤이 바로 나타나고, 그 첫 터치는 메뉴를 드러내는 데만 쓴다
  //    (절 강조·묵상 메모 시트가 실수로 열리지 않는다). 메뉴가 보인 뒤에는 평소처럼 절을 누르면 시트가 열린다.
  //  · 메뉴를 드러낸 뒤에도 실행 중이면 5초 뒤 다시 숨기며, 하단 메뉴·바 안을 누르는 동안에는 5초를 다시 센다
  //  · 일시정지·정지·끝, 오버레이(절 시트·설정·번역본·글꼴) 열림, 다른 탭으로 이동하면 항상 메뉴를 보인다
  //  · 읽기 탭을 벗어난 뒤에는 CSS 범위(body.reading-view)와 이 상태가 함께 막아 다른 탭에서는 늘 하단 메뉴가 보인다
  // ══════════════════════════════════════════════════════════════════
  var IMMERSIVE_REHIDE_MS = 5000;        // 메뉴를 드러낸 뒤 다시 숨기기까지
  var IMMERSIVE_BOTTOM_MARGIN = 16;      // 하단 메뉴가 없을 때 읽기 영역 아래 숨 쉴 여백(px)
  var immersive = { hidden: false, timer: 0 };

  // 자동 읽기(재생 중 · 일시정지 아님) 또는 자동 스크롤(실행 중 · 일시정지 아님)이 읽기 화면에서 돌고 있는가
  function immersiveRunning() {
    if (activeView !== 'reader') return false;
    if (TTS.isPlaying() && !TTS.isPaused()) return true;
    if (autoScroll.active && !autoScroll.paused && !autoScroll.overlayPaused) return true;
    return false;
  }
  function immersiveIsHidden() {
    return immersive.hidden && activeView === 'reader' && document.body.classList.contains('immersive-chrome');
  }
  function immersiveClearTimer() {
    if (immersive.timer) { clearTimeout(immersive.timer); immersive.timer = 0; }
  }
  // 하단 메뉴 보이기 — 재숨김 타이머도 함께 취소한다
  function immersiveShow() {
    immersiveClearTimer();
    if (!immersive.hidden && !document.body.classList.contains('immersive-chrome')) return;
    immersive.hidden = false;
    document.body.classList.remove('immersive-chrome');
  }
  // 하단 메뉴 숨기기 — 실행 중이고 오버레이가 없을 때만
  function immersiveHideNow() {
    if (!immersiveRunning() || ttsScrollOverlayOpen()) { immersiveShow(); return; }
    immersiveClearTimer();
    immersive.hidden = true;
    document.body.classList.add('immersive-chrome');
  }
  // 메뉴가 보이는 동안(드러낸 직후) 실행 중이면 5초 뒤 다시 숨긴다
  function immersiveArmRehide() {
    immersiveClearTimer();
    if (immersive.hidden || !immersiveRunning() || ttsScrollOverlayOpen()) return;
    immersive.timer = setTimeout(function () {
      immersive.timer = 0;
      if (!immersiveRunning() || ttsScrollOverlayOpen()) return;   // 그 사이 멈췄거나 오버레이가 열렸으면 그대로 보인다
      immersive.hidden = true;
      document.body.classList.add('immersive-chrome');
    }, IMMERSIVE_REHIDE_MS);
  }
  // 상태가 바뀔 때(시작·재개·일시정지·정지·탭 전환) — 실행 중이면 숨기고 아니면 보인다
  function immersiveSync() {
    if (!immersiveRunning() || ttsScrollOverlayOpen()) { immersiveShow(); return; }
    if (immersive.timer) return;      // 사용자가 방금 드러낸 메뉴 — 재숨김 5초가 도는 동안은 그대로 둔다
    immersiveHideNow();
  }
  // 사용자가 읽기 영역을 눌렀을 때: 숨김 상태면 메뉴를 드러내고 true(그 첫 터치는 메뉴만 보여 준다)
  function immersiveReveal() {
    if (!immersiveIsHidden()) return false;
    immersiveShow();
    // v1.7.1: 메뉴를 드러내는 데 쓴 터치는 스크롤 손짓이 아니므로, 방금 pointerdown 이 멈춰 둔 긴 절 진행률 따라가기(ttsScroll.manual)를 풀어 준다.
    //          그러면 다음 진행률 알림부터 좁아진 보이는 영역(듣기 바 위)에 맞게 긴 절 아랫부분이 다시 맞추져 듣기 바에 가리지 않는다.
    if (ttsScroll.active && ttsScroll.manual) ttsScroll.manual = false;
    immersiveArmRehide();
    return true;
  }
  // 하단 메뉴·바 안을 누르는 동안에는 재숨김 5초를 다시 센다
  function immersiveInteraction() {
    if (!immersiveRunning() || ttsScrollOverlayOpen()) return;
    if (immersive.timer) immersiveArmRehide();
  }
  // 오버레이(절 시트·설정·번역본·글꼴)가 열리면 즉시 보인다 · 닫혀도 실행 중이면 5초 뒤 다시 숨긴다
  function immersiveOverlayOpened() {
    ttsScrollHalt();   // v1.7.3: 오버레이가 열리면 진행 중인 rAF 글라이드를 즉시 멈춘다 (닫힌 뒤 다음 진행률 알림에서 다시 이어 간다)
    immersiveShow();
  }
  function immersiveOverlayClosed() {
    immersiveShow();
    immersiveArmRehide();
  }
  // 읽기 영역 캡처 단계 — 숨김 상태의 첫 터치는 하단 메뉴를 드러내는 데만 쓰고 절 시트로 보내지 않는다
  //  (장 끝의 이전/다음·듣기·읽음 버튼은 예외로 그대로 동작). 드래그·스와이프는 click 이 나오지 않으므로 그대로 스크롤·장 넘김된다.
  function onReaderTapForImmersive(e) {
    if (!immersiveIsHidden()) return;
    var t = e.target;
    var foot = (t && t.closest) ? t.closest('.chapter-foot') : null;
    if (foot) { immersiveReveal(); return; }
    if (e.preventDefault) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    immersiveReveal();
  }

  // ══════════════════════════════════════════════════════════════════
  // 목차
  // ══════════════════════════════════════════════════════════════════
  function renderLibrary() {
    var p = computeProgress();
    $('library-progress').innerHTML = progressCardHTML('통독 진행률');

    var cont = $('btn-continue');
    cont.textContent = '';
    // v1.7.0: 지금 보고 있는 목차 탭(구약/신약)의 「이어서 읽기」 위치 — 탭·좌우 스와이프로 전환하면 카드도 함께 바뀐다
    var cp = continuePosFor(libTestament);
    cont.dataset.b = String(cp.b);
    cont.dataset.c = String(cp.c);
    cont.dataset.t = libTestament;
    var cwrap = el('span');
    cwrap.appendChild(el('span', '', '이어서 읽기 · ' + bookName(cp.b) + ' ' + cp.c + '장'));
    var curCnt = readCount(cp.b, cp.c);
    cwrap.appendChild(el('span', 'cb-sub', activeTranslationName() + ' · ' + (curCnt > 0 ? '읽음 ' + curCnt + '회' : '아직 읽지 않음')));
    cont.appendChild(cwrap);
    cont.appendChild(svgIcon('chev-right'));

    var tabs = $('lib-tabs').querySelectorAll('button');
    for (var i = 0; i < tabs.length; i++) {
      var tabOn = tabs[i].dataset.t === libTestament;
      tabs[i].classList.toggle('active', tabOn);
      tabs[i].setAttribute('aria-selected', tabOn ? 'true' : 'false');   // v1.6.5: 스와이프 전환도 탭 상태와 동기화
    }

    var list = $('library-list');
    list.textContent = '';
    var frag = document.createDocumentFragment();
    KRV.books.forEach(function (bk) {
      var isOt = bk.testament === 'OT';
      if ((libTestament === 'OT') !== isOt) return;
      var total = bk.chapters.length;
      var readN = 0, multiN = 0;
      for (var c = 1; c <= total; c++) { var rc = readCount(bk.id, c); if (rc > 0) readN++; if (rc >= 2) multiN++; }
      var bookMeta = total + '장 · 읽음 ' + readN + '장' + (multiN ? ' · 2회 이상 ' + multiN + '장' : '');

      var item = el('div', 'book-item');
      item.dataset.book = String(bk.id);
      var row = el('button', 'book-row');
      row.type = 'button';
      row.setAttribute('aria-expanded', openBookId === bk.id ? 'true' : 'false');
      row.appendChild(el('span', 'book-abbr', bk.abbr));
      var info = el('span', 'book-info');
      info.appendChild(el('span', 'book-name', bk.name));
      info.appendChild(el('span', 'book-meta', bookMeta));
      var mini = el('div', 'book-mini');
      var span = el('span'); span.style.width = (total ? Math.round(readN / total * 100) : 0) + '%';
      mini.appendChild(span);
      info.appendChild(mini);
      row.appendChild(info);
      var right = el('span', 'book-right');
      right.appendChild(el('span', 'book-count', readN + '/' + total));
      var caret = svgIcon('chev-right', 'book-caret');
      right.appendChild(caret);
      row.appendChild(right);
      row.addEventListener('click', function () {
        openBookId = (openBookId === bk.id) ? 0 : bk.id;
        renderLibrary();
        if (openBookId === bk.id) {
          var opened = document.querySelector('.book-item[data-book="' + bk.id + '"]');
          if (opened && opened.scrollIntoView) opened.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      });
      item.appendChild(row);

      if (openBookId === bk.id) {
        item.classList.add('open');
        var grid = el('div', 'chapter-grid');
        for (var ch = 1; ch <= total; ch++) {
          var cnt = readCount(bk.id, ch);
          var cb = el('button', 'ch-btn', String(ch));
          cb.type = 'button';
          if (cnt > 0) cb.classList.add('read');
          if (cnt >= 2) cb.classList.add('multi');
          if (current.b === bk.id && current.c === ch) cb.classList.add('current');
          if (!activeHasChapter(bk.id, ch)) cb.classList.add('missing');
          if (cnt > 0) cb.dataset.count = String(cnt);
          if (cnt >= 2) {
            // 2회 이상 읽은 장은 작은 숫자 배지로 횟수를 보여준다
            var badge = el('span', 'ch-badge', cnt > 99 ? '99+' : String(cnt));
            cb.appendChild(badge);
          }
          cb.setAttribute('aria-label', bk.name + ' ' + ch + '장' + (cnt > 0 ? ' (읽음 ' + cnt + '회)' : ''));
          (function (bb, cc) {
            cb.addEventListener('click', function () { openChapter(bb, cc); });
          })(bk.id, ch);
          grid.appendChild(cb);
        }
        item.appendChild(grid);
      }
      frag.appendChild(item);
    });
    list.appendChild(frag);
  }

  // ── v1.6.5: 목차 구약(OT) ↔ 신약(NT) 전환 — 탭 버튼·좌우 스와이프 공용 ──
  function switchLibTestament(next, slide, opts) {
    if (next !== 'OT' && next !== 'NT') return false;
    var changed = next !== libTestament;
    if (!changed && !(opts && opts.force)) return false;
    libTestament = next;
    openBookId = 0;
    if (changed) playLibSlide(next);
    renderLibrary();
    if (slide && changed) {
      // 목록 깊이까지 내려가 있었다면 탭 막대와 새 목록 처음이 보이도록 되돌린다
      var view = $('view-library'), tabsEl = $('lib-tabs');
      if (view && tabsEl) {
        var delta = tabsEl.getBoundingClientRect().top - view.getBoundingClientRect().top;
        if (delta < 0) {
          try { view.scrollTo({ top: Math.max(0, view.scrollTop + delta - 8), behavior: 'smooth' }); }
          catch (e) { view.scrollTop = Math.max(0, view.scrollTop + delta - 8); }
        }
      }
    }
    return true;
  }
  function playLibSlide(next) {
    var list = $('library-list');
    if (!list) return;
    list.classList.remove('slide-from-right', 'slide-from-left');
    void list.offsetWidth;   // 애니메이션 재시작을 위해 강제 reflow
    // OT → NT(왼쪽으로 스와이프)는 오른쪽에서, NT → OT는 왼쪽에서 새 목록이 들어온다
    list.classList.add(next === 'NT' ? 'slide-from-right' : 'slide-from-left');
    clearTimeout(libSlideTimer);
    libSlideTimer = setTimeout(function () {
      try { list.classList.remove('slide-from-right', 'slide-from-left'); } catch (e) {}
    }, 400);
  }

  // ══════════════════════════════════════════════════════════════════
  // 통독표 — 365일 통독표 · 리딩지져스 45주 (v1.6.0)
  // ══════════════════════════════════════════════════════════════════
  var WD_KO = ['일', '월', '화', '수', '목', '금', '토'];

  function planMode() { return settings.planMode === 'readingjesus' ? 'readingjesus' : '365'; }
  function activeDays() { return planMode() === 'readingjesus' ? rjDays : planDays; }
  function activeTotalDays() { return planMode() === 'readingjesus' ? RJ.TOTAL_DAYS : Plan.TOTAL_DAYS; }
  function ensureRjStart() {
    // 리딩지져스 시작일은 처음 전환할 때 오늘 날짜로 정해지고, 「오늘부터 다시 시작」으로 바꿀 수 있다. (365일 시작일은 건드리지 않음)
    if (!settings.rjStart) { settings.rjStart = Plan.todayStr(); saveSettings(); }
  }
  function todayDayNumber() {
    // v1.6.0: 리딩지져스 45주는 일요일을 빼고 하루에 1일차씩 (일요일에는 직전 토요일 일차 그대로)
    if (planMode() === 'readingjesus') return RJ.dayNumberFor(settings.rjStart);
    return Plan.dayNumberFor(settings.planStart);
  }
  function itemsForDay(d) { return activeDays()[d - 1].items; }
  // v1.6.7: 통독표 체크 상태 — 「오늘부터 다시 시작」 기준 시각(ms)과 통독표별 수동 체크/해제 표시
  //   365일 planResetAt · 리딩지져스 rjResetAt (없으면 0 = 기존 동작)
  var PLAN_CHECKS_KEY = 'kb.planChecks.v1';   // { plan: { 'b:c': { v: true|false, t: ms } }, rj: {…} } — 통독표별 수동 표시
  var planChecks = loadPlanChecks();
  function loadPlanChecks() {
    var raw = Store.load(PLAN_CHECKS_KEY, {});
    var out = { plan: {}, rj: {} };
    ['plan', 'rj'].forEach(function (p) {
      var m = (raw && raw[p] && typeof raw[p] === 'object' && !Array.isArray(raw[p])) ? raw[p] : {};
      Object.keys(m).forEach(function (k) {
        if (!/^\d{1,2}:\d{1,3}$/.test(k)) return;
        var e = m[k];
        if (!e || typeof e !== 'object') return;
        var t = Number(e.t);
        if (!(t > 0 && isFinite(t))) return;
        out[p][k] = { v: e.v === true, t: Math.floor(t) };
      });
    });
    return out;
  }
  function savePlanChecks() { return saveOk(Store.save(PLAN_CHECKS_KEY, planChecks)); }
  function planCheckBucket() { return planMode() === 'readingjesus' ? 'rj' : 'plan'; }
  function activePlanResetAt() {
    var v = planMode() === 'readingjesus' ? settings.rjResetAt : settings.planResetAt;
    return (typeof v === 'number' && isFinite(v) && v > 0) ? v : 0;
  }
  // 이 계획에서 그 장을 '완료'로 볼지 — 다시 시작 기준 시각이 있으면 그 이후에 읽은 장(last >= 기준 시각)만 완료.
  //   통독표에서 직접 체크·해제한 표시(planChecks)가 마지막 읽음보다 나중이면 그 표시를 따른다.
  //   기준 시각이 없으면(기존 사용자·업그레이드) 예전처럼 읽은 적(count>0)이 있으면 완료로 보아 체크가 사라지지 않는다.
  function isPlanDone(b, c) {
    if (Store.getChapterReadCount(b, c) <= 0) return false;
    var resetAt = activePlanResetAt();
    if (!resetAt) return true;
    var readAt = Store.getChapterLastRead(b, c);
    var ex = planChecks[planCheckBucket()][b + ':' + c];
    if (ex && ex.t >= resetAt && ex.t > readAt) return ex.v === true;
    return readAt >= resetAt;
  }
  function dayLabelText(d) {
    if (planMode() === 'readingjesus' && rjDays && rjDays[d - 1]) {
      var e = rjDays[d - 1];
      return e.week + '주 ' + e.dayOfWeek + '일차';
    }
    return d + '일차';
  }
  function dayAllRead(d) {
    var items = itemsForDay(d);
    for (var i = 0; i < items.length; i++) if (!isPlanDone(items[i].b, items[i].c)) return false;
    return true;
  }
  function dayReadCount(d) {
    var items = itemsForDay(d), n = 0;
    for (var i = 0; i < items.length; i++) if (isPlanDone(items[i].b, items[i].c)) n++;
    return n;
  }
  function fmtShortDate(d) {
    return d ? ((d.getMonth() + 1) + '.' + d.getDate() + '(' + WD_KO[d.getDay()] + ')') : '';
  }

  function renderPlan() {
    var mode = planMode();
    var isRj = mode === 'readingjesus';
    // 헤더 · 전환 세그먼트(365일 통독표 / 리딩지져스 45주)
    if ($('plan-heading')) $('plan-heading').textContent = isRj ? '리딩지져스 45주' : '365일 통독표';
    if ($('plan-sub')) $('plan-sub').textContent = isRj
      ? '리딩지져스 45주 성경통독표 — 1권 창세기부터 6권 요한계시록까지, 주 6일(일요일 휴식·보충일)로 45주 동안 1,189장을 읽습니다.'
      : '창세기부터 요한계시록까지 1,189장을 365일에 고르게 나눈 계획입니다.';
    var seg = $('plan-mode-tabs');
    if (seg) {
      var sbs = seg.querySelectorAll('button[data-mode]');
      for (var i = 0; i < sbs.length; i++) {
        var on = sbs[i].dataset.mode === mode;
        sbs[i].classList.toggle('active', on);
        sbs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      }
    }
    var view = $('view-plan');
    if (view) view.setAttribute('aria-label', isRj ? '리딩지져스 45주 통독표' : '365일 통독표');
    $('plan-progress').innerHTML = progressCardHTML('통독 진행률');
    if (isRj) { ensureRjStart(); renderRjPlan(); }
    else renderPlan365();
  }

  function renderPlan365() {
    var n = Plan.dayNumberFor(settings.planStart);
    var box = $('plan-today');
    box.textContent = '';
    if (n >= 1 && n <= Plan.TOTAL_DAYS) {
      var items = planDays[n - 1].items;
      box.appendChild(el('div', 'pt-day', '오늘은 ' + n + '일차 · ' + fmtDate(Date.now())));
      box.appendChild(el('div', 'pt-range', Plan.label(items)));
      var btns = el('div', 'row-btns');
      var go = el('button', 'primary-btn small', '오늘 분량 읽기');
      go.type = 'button';
      go.addEventListener('click', function () { openChapter(items[0].b, items[0].c); });
      btns.appendChild(go);
      var done = dayAllRead(n);
      var tg = el('button', 'secondary-btn', done ? '오늘 분량 읽음 해제' : '오늘 분량 완료 체크');
      tg.type = 'button';
      tg.addEventListener('click', function () { toggleDay(n); });
      btns.appendChild(tg);
      box.appendChild(btns);
    } else if (n < 1) {
      box.appendChild(el('div', 'pt-day', '통독 시작 전'));
      box.appendChild(el('div', 'pt-note', '시작일(' + settings.planStart + ')부터 1일차가 시작됩니다.'));
    } else {
      box.appendChild(el('div', 'pt-day', '365일 통독 완료 기간'));
      box.appendChild(el('div', 'pt-note', '시작일로부터 365일이 지났습니다. 「오늘부터 다시 시작」으로 새 계획을 시작할 수 있습니다.'));
    }

    $('plan-start-label').textContent = '시작일 ' + settings.planStart + (n >= 1 && n <= 365 ? ' · 오늘 ' + n + '일차' : '');

    var list = $('plan-list');
    list.textContent = '';
    var frag = document.createDocumentFragment();
    for (var d = 1; d <= Plan.TOTAL_DAYS; d++) {
      var it = planDays[d - 1].items;
      var row = el('div', 'plan-row');
      row.dataset.day = String(d);
      if (d === n) row.classList.add('today');
      if (dayAllRead(d)) row.classList.add('done');
      var chk = el('button', 'plan-check');
      chk.type = 'button';
      chk.dataset.day = String(d);
      chk.setAttribute('aria-label', d + '일차 완료 체크');
      chk.setAttribute('aria-pressed', dayAllRead(d) ? 'true' : 'false');
      var box2 = el('span', 'box');
      box2.appendChild(svgIcon('check'));
      chk.appendChild(box2);
      row.appendChild(chk);

      var body = el('button', 'plan-body');
      body.type = 'button';
      body.dataset.day = String(d);
      var dayLine = el('span', 'plan-day', d + '일차');
      if (d === n) { var badge = el('span', 'today-badge', '오늘'); dayLine.appendChild(badge); }
      body.appendChild(dayLine);
      body.appendChild(el('span', 'plan-range', Plan.label(it)));
      body.appendChild(el('span', 'plan-meta', ' ' + it.length + '장 · ' + (dayReadCount(d)) + '/' + it.length + '장 읽음'));
      row.appendChild(body);
      frag.appendChild(row);
    }
    list.appendChild(frag);
  }

  // 일요일 휴식·보충일의 '가까운 일차' — 직전(토요일) 일차가 밀렸으면 그 일차, 아니면 다음 일차(월요일)
  function rjTargetDay(n) {
    if (n >= 1 && n <= RJ.TOTAL_DAYS && !dayAllRead(n)) return n;
    if (n + 1 >= 1 && n + 1 <= RJ.TOTAL_DAYS) return n + 1;
    if (n >= 1 && n <= RJ.TOTAL_DAYS) return n;
    return n < 1 ? 1 : 0;
  }

  function renderRjPlan() {
    var n = RJ.dayNumberFor(settings.rjStart);
    var now = new Date();
    var restDay = RJ.isRestDay(now);
    var inRange = n >= 1 && n <= RJ.TOTAL_DAYS;
    var box = $('plan-today');
    box.textContent = '';

    if (inRange && restDay) {
      // 주일(휴식·보충일) — 오늘의 일차는 직전 토요일 그대로, 가장 가까운 일차를 안내한다
      box.appendChild(el('div', 'pt-day', '오늘은 주일 휴식·보충일이에요 (놓친 분량을 읽거나 다음 날을 미리 볼 수 있어요)'));
      var td = rjTargetDay(n);
      if (td) {
        var te = rjDays[td - 1];
        box.appendChild(el('div', 'pt-range', (td === n ? '지난 ' : '다음 ') + te.week + '주 ' + te.dayOfWeek + '일차 · ' + Plan.label(te.items)));
        box.appendChild(el('div', 'pt-note', te.lesson + ' · ' + te.title + ' · ' + te.items.length + '장 · ' + dayReadCount(td) + '/' + te.items.length + '장 읽음' + (dayAllRead(td) ? ' (완료)' : '')));
        var rbtns = el('div', 'row-btns');
        var rgo = el('button', 'primary-btn small', te.week + '주 ' + te.dayOfWeek + '일차 읽기');
        rgo.type = 'button';
        rgo.addEventListener('click', function () { openChapter(te.items[0].b, te.items[0].c); });
        rbtns.appendChild(rgo);
        var rdone = dayAllRead(td);
        var rtg = el('button', 'secondary-btn', rdone ? (dayLabelText(td) + ' 읽음 해제') : (dayLabelText(td) + ' 완료 체크'));
        rtg.type = 'button';
        rtg.addEventListener('click', function () { toggleDay(td); });
        rbtns.appendChild(rtg);
        box.appendChild(rbtns);
      }
    } else if (inRange) {
      var entry = rjDays[n - 1];
      box.appendChild(el('div', 'pt-day', '오늘은 ' + entry.week + '주 ' + entry.dayOfWeek + '일차 (' + entry.lesson + ' · ' + entry.title + ') · ' + fmtDate(Date.now())));
      box.appendChild(el('div', 'pt-range', Plan.label(entry.items)));
      box.appendChild(el('div', 'pt-note', entry.items.length + '장 · ' + dayReadCount(n) + '/' + entry.items.length + '장 읽음'));
      var btns = el('div', 'row-btns');
      var go = el('button', 'primary-btn small', '오늘 분량 읽기');
      go.type = 'button';
      go.addEventListener('click', function () { openChapter(entry.items[0].b, entry.items[0].c); });
      btns.appendChild(go);
      var done = dayAllRead(n);
      var tg = el('button', 'secondary-btn', done ? '오늘 분량 읽음 해제' : '오늘 분량 완료 체크');
      tg.type = 'button';
      tg.addEventListener('click', function () { toggleDay(n); });
      btns.appendChild(tg);
      box.appendChild(btns);
    } else if (n < 1) {
      var startD = RJ.parseDate(settings.rjStart);
      var firstD = RJ.firstReadingDate(settings.rjStart);
      if (startD && startD.getDay() === 0 && Plan.todayStr(startD) === Plan.todayStr(now)) {
        // 시작일이 오늘(일요일)인 경우
        box.appendChild(el('div', 'pt-day', '오늘은 일요일(휴식·보충일)입니다'));
        if (firstD) {
          box.appendChild(el('div', 'pt-note', '다가오는 월요일(' + Plan.todayStr(firstD) + ')부터 1주 1일차 (' + rjDays[0].lesson + ' · ' + rjDays[0].title + ')가 시작됩니다.'));
          var fbtns = el('div', 'row-btns');
          var fgo = el('button', 'primary-btn small', '1주 1일차 미리 읽기');
          fgo.type = 'button';
          var fIt = rjDays[0].items;
          fgo.addEventListener('click', function () { openChapter(fIt[0].b, fIt[0].c); });
          fbtns.appendChild(fgo);
          box.appendChild(fbtns);
        }
      } else {
        box.appendChild(el('div', 'pt-day', '리딩지져스 45주 시작 전'));
        var note = '시작일(' + settings.rjStart + ')부터 1일차가 시작됩니다.';
        if (startD && startD.getDay() === 0 && firstD) {
          note = '시작일(' + settings.rjStart + ')은 일요일(휴식·보충일)이라 다가오는 월요일(' + Plan.todayStr(firstD) + ')부터 1일차가 시작됩니다.';
        }
        box.appendChild(el('div', 'pt-note', note));
      }
    } else {
      box.appendChild(el('div', 'pt-day', '리딩지져스 45주 완료 기간'));
      box.appendChild(el('div', 'pt-note', '시작일로부터 45주(270일차)가 지났습니다. 「오늘부터 다시 시작」으로 새 계획을 시작할 수 있습니다.'));
    }

    var startLabel = '시작일 ' + settings.rjStart;
    if (inRange) {
      if (restDay) startLabel += ' · 오늘은 주일 휴식·보충일 (' + n + '/' + RJ.TOTAL_DAYS + '일차까지 진행)';
      else startLabel += ' · 오늘 ' + n + '일차 (' + rjDays[n - 1].week + '주 ' + rjDays[n - 1].dayOfWeek + '일차 · ' + n + '/' + RJ.TOTAL_DAYS + ')';
    } else if (n < 1) startLabel += ' · 시작 전';
    else startLabel += ' · 45주 완료';
    $('plan-start-label').textContent = startLabel;

    var list = $('plan-list');
    list.textContent = '';
    var frag = document.createDocumentFragment();

    // 인트로 안내 카드 (목록 맨 위)
    var intro = el('div', 'card rj-intro');
    intro.setAttribute('data-testid', 'rj-intro');
    intro.appendChild(el('div', 'rj-intro-title', '인트로 · ' + RJ.INTRO.lesson + ' · ' + RJ.INTRO.title));
    intro.appendChild(el('div', 'rj-intro-text', RJ.INTRO.text));
    frag.appendChild(intro);

    var cur = (!restDay && inRange) ? n : 0;
    var lastWeek = 0;
    for (var d = 1; d <= RJ.TOTAL_DAYS; d++) {
      var e = rjDays[d - 1];
      if (e.week !== lastWeek) {
        lastWeek = e.week;
        var head = el('div', 'rj-week-head');
        head.dataset.week = String(e.week);
        head.setAttribute('data-testid', 'rj-week-head');
        head.appendChild(el('span', 'rj-week-title', e.week + '주 · ' + e.lesson + ' · ' + e.title));
        var wDone = 0;
        for (var k = (e.week - 1) * RJ.DAYS_PER_WEEK + 1; k <= e.week * RJ.DAYS_PER_WEEK; k++) if (dayAllRead(k)) wDone++;
        if (wDone === RJ.DAYS_PER_WEEK) head.classList.add('all-done');
        head.appendChild(el('span', 'rj-week-done', wDone + ' / ' + RJ.DAYS_PER_WEEK + '일'));
        frag.appendChild(head);
      }
      var it = e.items;
      var row = el('div', 'plan-row rj-row');
      row.dataset.day = String(d);
      row.dataset.week = String(e.week);
      row.dataset.wd = String(e.dayOfWeek);
      if (d === cur) row.classList.add('today');
      if (dayAllRead(d)) row.classList.add('done');
      var chk = el('button', 'plan-check');
      chk.type = 'button';
      chk.dataset.day = String(d);
      chk.setAttribute('aria-label', e.week + '주 ' + e.dayOfWeek + '일차 완료 체크');
      chk.setAttribute('aria-pressed', dayAllRead(d) ? 'true' : 'false');
      var cbox = el('span', 'box');
      cbox.appendChild(svgIcon('check'));
      chk.appendChild(cbox);
      row.appendChild(chk);

      var body = el('button', 'plan-body');
      body.type = 'button';
      body.dataset.day = String(d);
      var dayLine = el('span', 'plan-day', e.dayOfWeek + '일차');
      var dd = RJ.dateForDay(settings.rjStart, d);
      if (dd) dayLine.appendChild(el('span', 'rj-date', ' · ' + fmtShortDate(dd)));
      if (d === cur) { var badge = el('span', 'today-badge', '오늘'); dayLine.appendChild(badge); }
      body.appendChild(dayLine);
      body.appendChild(el('span', 'plan-range', Plan.label(it)));
      body.appendChild(el('span', 'plan-meta', ' ' + it.length + '장 · ' + dayReadCount(d) + '/' + it.length + '장 읽음'));
      row.appendChild(body);
      frag.appendChild(row);
    }
    list.appendChild(frag);
  }

  function setPlanMode(mode) {
    mode = mode === 'readingjesus' ? 'readingjesus' : '365';
    if (planMode() === mode) { renderPlan(); return; }
    settings.planMode = mode;
    if (mode === 'readingjesus') ensureRjStart();
    var saved = saveSettings();
    renderPlan();
    if (activeView === 'plan') updateAppbar();
    var v = $('view-plan');
    if (v) v.scrollTop = 0;
    if (saved) toast(mode === 'readingjesus'
      ? '리딩지져스 45주 통독표로 전환했습니다 (주 6일 · 일요일 휴식)'
      : '365일 통독표로 전환했습니다');
  }

  function toggleDay(d) {
    var items = itemsForDay(d);
    var lbl = dayLabelText(d);
    var all = dayAllRead(d);
    var resetAt = activePlanResetAt();
    if (all) {
      if (resetAt) {
        // v1.6.7: 다시 시작한 계획에서 체크 해제 — 이 계획의 체크 표시만 지우고 읽은 횟수(회독·연간·주간 장수)는 줄이지 않는다
        var bucketOff = planChecks[planCheckBucket()];
        var tsOff = Date.now();
        items.forEach(function (it) {
          if (isPlanDone(it.b, it.c)) bucketOff[it.b + ':' + it.c] = { v: false, t: tsOff };
        });
        var offPlanSaved = savePlanChecks();
        renderPlan();
        updateGlobalProgress();
        if (activeView === 'reader') updateFooter();
        if (!offPlanSaved) return;   // v1.7.7: 저장 실패 — 성공 안내는 띄우지 않는다 (savePlanChecks 가 이미 실패 토스트를 띄움)
        toast(lbl + ' 읽음 표시를 해제했습니다 (읽은 횟수는 그대로)');
        return;
      }
      // (기존 v1.5.6) 기준 시각이 없을 때 — clearRead 로 누적 횟수를 통째로 지우지 않고, 장마다 1회씩만 줄인다 (누적 기록 보존).
      //          2회 이상 누적된 장이 있으면 1회만 줄어 계속 읽음 상태로 남으므로 먼저 확인한다.
      var multi = 0;
      for (var k = 0; k < items.length; k++) {
        if (Store.getChapterReadCount(items[k].b, items[k].c) > 1) multi++;
      }
      if (multi > 0) {
        var ok = window.confirm(lbl + ' 장 중 ' + multi + '장은 2회 이상 읽은 기록이 있습니다.\n' +
          '읽음 표시를 해제하면 이 날의 장마다 읽은 횟수를 1회씩 줄입니다 (누적 횟수는 지우지 않습니다).\n계속할까요?');
        if (!ok) return;
      }
      var offSaved = true;
      items.forEach(function (it) {
        if (Store.getChapterReadCount(it.b, it.c) > 0) { Store.decrementRead(it.b, it.c); if (!lastStoreSaveOk()) offSaved = false; }
      });
      renderPlan();
      updateGlobalProgress();
      if (activeView === 'reader') updateFooter();
      var stillRead = dayAllRead(d);
      var remain = 0;
      items.forEach(function (it) { if (Store.getChapterReadCount(it.b, it.c) > 0) remain++; });
      if (!offSaved) { notifySaveFailed(); return; }   // v1.7.7
      toast(stillRead
        ? (lbl + ' 읽음 횟수를 1회씩 줄였습니다 (누적 기록이 남아 계속 읽음 상태)')
        : (remain > 0
          ? (lbl + ' 읽음 표시를 해제했습니다 · ' + remain + '장은 누적 기록이 남아 읽음 상태')
          : (lbl + ' 읽음 표시를 해제했습니다')));
      return;
    }
    var bucketOn = resetAt ? planChecks[planCheckBucket()] : null;
    var tsOn = Date.now();
    var onSaved = true;
    items.forEach(function (it) {
      if (isPlanDone(it.b, it.c)) return;
      if (Store.getChapterReadCount(it.b, it.c) === 0) { Store.incrementRead(it.b, it.c); if (!lastStoreSaveOk()) onSaved = false; }
      // v1.6.7: 다시 시작 전에 읽은 기록이 있는 장 — 횟수는 늘리지 않고 이번 계획의 완료 표시만 한다
      else if (bucketOn) bucketOn[it.b + ':' + it.c] = { v: true, t: tsOn };
    });
    if (bucketOn && !savePlanChecks()) onSaved = false;
    renderPlan();
    updateGlobalProgress();
    if (activeView === 'reader') updateFooter();
    if (!onSaved) { notifySaveFailed(); return; }   // v1.7.7
    toast(lbl + '(' + items.length + '장)를 읽음으로 표시했습니다');
  }

  function scrollToPlanDay(d) {
    var row = document.querySelector('.plan-row[data-day="' + d + '"]');
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  // ══════════════════════════════════════════════════════════════════
  // 검색
  // ══════════════════════════════════════════════════════════════════
  function updateSearchSub() {
    $('search-sub').textContent = '「' + activeTranslationName() + '」 전체에서 찾습니다.';
  }

  function populateSearchBooks() {
    var sel = $('search-book');
    var keep = searchState.book;
    sel.textContent = '';
    var all = el('option', '', '전체 권'); all.value = '0';
    sel.appendChild(all);
    var og1 = document.createElement('optgroup'); og1.label = '구약';
    var og2 = document.createElement('optgroup'); og2.label = '신약';
    KRV.books.forEach(function (b) {
      if (searchState.testament === 'OT' && b.testament !== 'OT') return;
      if (searchState.testament === 'NT' && b.testament !== 'NT') return;
      var o = el('option', '', b.name); o.value = String(b.id);
      (b.testament === 'OT' ? og1 : og2).appendChild(o);
    });
    if (og1.children.length) sel.appendChild(og1);
    if (og2.children.length) sel.appendChild(og2);
    var found = Array.prototype.some.call(sel.options, function (o) { return o.value === String(keep); });
    sel.value = found ? String(keep) : '0';
    searchState.book = parseInt(sel.value, 10) || 0;
  }

  function doSearch() {
    var q = $('search-input').value.trim();
    searchState.q = q;
    var box = $('search-results');
    var info = $('search-info');
    box.textContent = '';
    if (!q) {
      searchState.results = []; searchState.total = 0;
      info.textContent = '검색어를 입력하세요.';
      return;
    }
    var ql = q.toLowerCase();
    var results = [];
    var total = 0;
    KRV.books.forEach(function (bk) {
      if (searchState.testament === 'OT' && bk.testament !== 'OT') return;
      if (searchState.testament === 'NT' && bk.testament !== 'NT') return;
      if (searchState.book && bk.id !== searchState.book) return;
      var maxCh = bk.chapters.length;
      for (var c = 1; c <= maxCh; c++) {
        var texts = getChapterTexts(bk.id, c);
        if (!texts) continue;
        for (var i = 0; i < texts.length; i++) {
          var t = texts[i];
          if (!t) continue;
          if (t.toLowerCase().indexOf(ql) !== -1) {
            total++;
            if (results.length < SEARCH_LIMIT) results.push({ b: bk.id, c: c, v: i + 1, text: t });
          }
        }
      }
    });
    searchState.results = results;
    searchState.total = total;
    info.textContent = '「' + q + '」 검색 결과 ' + total + '건' + (total > results.length ? ' (처음 ' + results.length + '건 표시)' : '');
    if (!total) {
      box.appendChild(el('div', 'empty-state', '검색 결과가 없습니다.\n다른 검색어로 찾아보세요.'));
      return;
    }
    var frag = document.createDocumentFragment();
    results.forEach(function (r) {
      var btn = el('button', 'result');
      btn.type = 'button';
      btn.dataset.b = String(r.b); btn.dataset.c = String(r.c); btn.dataset.v = String(r.v);
      btn.appendChild(el('div', 'result-ref', shortRef(r.b, r.c, r.v)));
      var tx = el('div', 'result-text');
      appendHighlighted(tx, r.text, q);
      btn.appendChild(tx);
      btn.addEventListener('click', function () { openChapter(r.b, r.c, { verse: r.v }); });
      frag.appendChild(btn);
    });
    box.appendChild(frag);
  }

  function appendHighlighted(container, text, q) {
    if (!q) { container.textContent = text; return; }
    var lower = text.toLowerCase(), ql = q.toLowerCase();
    var from = 0, idx;
    while ((idx = lower.indexOf(ql, from)) !== -1) {
      if (idx > from) container.appendChild(document.createTextNode(text.slice(from, idx)));
      var m = document.createElement('mark');
      m.textContent = text.slice(idx, idx + q.length);
      container.appendChild(m);
      from = idx + q.length;
    }
    if (from < text.length) container.appendChild(document.createTextNode(text.slice(from)));
  }

  // ══════════════════════════════════════════════════════════════════
  // 보관함 (북마크 · 형광펜 · 메모)
  // ══════════════════════════════════════════════════════════════════
  function markCounts() {
    var c = { bm: 0, hl: 0, note: 0 };
    Object.keys(marksMap).forEach(function (k) {
      var m = marksMap[k]; if (!m) return;
      if (m.bm) c.bm++; if (m.hl) c.hl++; if (m.note) c.note++;
    });
    return c;
  }
  function updateMarkCounts() {
    var c = markCounts();
    $('cnt-bm').textContent = c.bm;
    $('cnt-hl').textContent = c.hl;
    $('cnt-note').textContent = c.note;
  }

  function verseTextFor(b, c, v) {
    var t = getChapterTexts(b, c);
    if (t && t[v - 1]) return t[v - 1];
    var kb = KRV.books[b - 1];
    if (kb && kb.chapters[c - 1] && kb.chapters[c - 1][v - 1]) return kb.chapters[c - 1][v - 1];
    return '';
  }

  // v1.8.2: 메모 기록일 표시 — 기기 로컬 시간 YYYY.MM.DD. 유효한 양수 시각이 없으면 빈 문자열(1970.01.01 금지)
  function formatMarkDate(ts) {
    var n = Number(ts);
    if (!(n > 0 && isFinite(n))) return '';
    var d = new Date(n);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate());
  }

  function renderMarks() {
    updateMarkCounts();
    var tabs = $('marks-tabs').querySelectorAll('button');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('active', tabs[i].dataset.t === marksTab);

    var list = $('marks-list');
    list.textContent = '';
    var entries = [];
    Object.keys(marksMap).forEach(function (k) {
      var p = k.split(':');
      var b = +p[0], c = +p[1], v = +p[2];
      var m = marksMap[k];
      if (!m || !(b >= 1 && b <= 66) || !(v >= 1)) return;
      if (marksTab === 'bm' && !m.bm) return;
      if (marksTab === 'hl' && !m.hl) return;
      if (marksTab === 'note' && !m.note) return;
      entries.push({ b: b, c: c, v: v, m: m });
    });
    entries.sort(function (a, z) {
      var ta = a.m.t || 0, tz = z.m.t || 0;
      if (tz !== ta) return tz - ta;
      return (a.b - z.b) || (a.c - z.c) || (a.v - z.v);
    });
    if (!entries.length) {
      var msg = marksTab === 'bm' ? '북마크한 절이 아직 없습니다.' : marksTab === 'hl' ? '형광펜으로 표시한 절이 아직 없습니다.' : '묵상 메모를 남긴 절이 아직 없습니다.';
      list.appendChild(el('div', 'empty-state', msg + '\n읽기 화면에서 절을 눌러 추가해 보세요.'));
      return;
    }
    var frag = document.createDocumentFragment();
    entries.forEach(function (en) {
      var item = el('div', 'mark-item');
      var main = el('button', 'mark-main');
      main.type = 'button';
      var ref = el('div', 'mark-ref', shortRef(en.b, en.c, en.v));
      if (en.m.hl) { var dot = el('span', 'mark-dot ' + en.m.hl); ref.appendChild(dot); }
      // v1.8.2: 보관함 > 메모 탭 — 메모를 기록한 날짜(YYYY.MM.DD). noteAt 이 없는 예전 메모는 m.t 로 대체
      if (marksTab === 'note' && en.m.note) {
        var noteTs = en.m.noteAt || en.m.t;
        var noteDate = formatMarkDate(noteTs);
        if (noteDate) ref.appendChild(el('span', 'mark-date', noteDate));
      }
      main.appendChild(ref);
      main.appendChild(el('div', 'mark-text', verseTextFor(en.b, en.c, en.v)));
      if (en.m.note) main.appendChild(el('div', 'mark-note', en.m.note));
      main.addEventListener('click', function () { openChapter(en.b, en.c, { verse: en.v }); });
      item.appendChild(main);
      var del = el('button', 'mark-del');
      del.type = 'button';
      del.setAttribute('aria-label', '삭제');
      del.appendChild(svgIcon('trash'));
      del.addEventListener('click', function () {
        // v1.7.5: 실수로 메모·형광펜·북마크가 한 번에 지워지지 않도록 확인을 받는다 (취소하면 그대로 보존)
        var ref = shortRef(en.b, en.c, en.v);
        var ask = en.m.note
          ? '「' + ref + '」의 표시와 메모를 삭제할까요?'
          : '「' + ref + '」 표시를 삭제할까요?';
        if (!window.confirm(ask)) return;
        var removed = removeWholeMark(en.b, en.c, en.v);
        renderMarks();
        if (removed) toast(ref + ' 표시를 삭제했습니다');   // v1.7.7: 저장 실패 시 성공 안내 생략
      });
      item.appendChild(del);
      frag.appendChild(item);
    });
    list.appendChild(frag);
  }

  // ══════════════════════════════════════════════════════════════════
  // 번역본 전환 · 내 성경 파일
  // ══════════════════════════════════════════════════════════════════
  function refreshTranslationUI() {
    updateAppbar();
    updateSearchSub();
    updateFooter();
    if (activeView === 'library') renderLibrary();
    if (activeView === 'marks') renderMarks();
    if (searchState.q) doSearch();
  }

  function applyTranslationChange() {
    // v1.8.0: 주 역본이 바뀌어 비교 역본과 겹치면 다른 역본으로 자동 전환하거나 대조를 끈다
    var cmp = reconcileCompareSettings();
    if (cmp.changed) saveSettings();
    // v1.5.6: 읽기 화면 밖(목차 등)에서 번역본을 바꾸면 readerDirty 를 세워 두었다가 읽기 화면으로 돌아올 때 다시 그린다
    readerDirty = true;
    if (activeView === 'reader') { renderReader({ keepScroll: false }); readerDirty = false; }
    else if (activeView === 'library') renderLibrary();
    else if (activeView === 'search') { updateSearchSub(); if (searchState.q) doSearch(); }
    else if (activeView === 'marks') renderMarks();
    else if (activeView === 'plan') renderPlan();
    refreshTranslationUI();
    renderCustomList();
    updateTtsBar();
    renderCompareMenu();
  }

  var translationSeq = 0;         // v1.7.9: 번역본 전환 세대 — 늦게 끝난 옛 요청이 최신 선택·삭제를 덮어쓰지 않게
  var translationPending = null;  // v1.7.9: { seq, id } — 지금 불러오는 중인 번역본 (로딩 중 삭제 판별용)

  function setTranslation(mode, customId) {
    var mySeq = ++translationSeq;   // v1.7.9: 새 선택마다 세대를 올려 이전 로딩 요청을 무효화한다
    if (mode === 'krv') {
      translationPending = null;
      stopTts();
      if (TTS.clearPrefetch) TTS.clearPrefetch();   // v1.5.6: 번역본이 바뀌면 옛 번역본의 선요청(prefetch)을 버린다
      settings.translation = 'krv';
      var savedKrv = saveSettings();
      applyTranslationChange();
      if (savedKrv) toast('개역한글로 바꿨습니다');
      return Promise.resolve();
    }
    var id = customId || settings.activeCustomId;
    if (!id) { toast('불러온 성경 파일이 없습니다'); return Promise.resolve(); }
    if (!customMeta.some(function (m) { return m.id === id; })) { toast('불러온 성경 파일이 없습니다'); return Promise.resolve(); }
    translationPending = { seq: mySeq, id: id };
    return loadCustom(id).then(function () {
      // v1.7.9: 그 사이 다른 번역본을 골랐거나 삭제됐으면 늦게 끝난 이 요청은 반영하지 않는다
      if (mySeq !== translationSeq) return;
      if (translationPending && translationPending.seq === mySeq) translationPending = null;
      if (!customMeta.some(function (m) { return m.id === id; })) return;   // 로딩 중 삭제된 번역본은 재활성화하지 않는다
      // v1.7.9: 전환이 확정되는 시점에 구 번역본 듣기를 멈춰 새 번역본과 섞이지 않게 한다
      stopTts();
      if (TTS.clearPrefetch) TTS.clearPrefetch();
      settings.translation = 'custom';
      settings.activeCustomId = id;
      var savedCustom = saveSettings();
      applyTranslationChange();
      if (savedCustom) toast('「' + activeTranslationName() + '」으로 바꿨습니다');
    }).catch(function (err) {
      if (mySeq !== translationSeq) return;
      if (translationPending && translationPending.seq === mySeq) translationPending = null;
      toast('번역본을 불러오지 못했습니다: ' + (err && err.message ? err.message : String(err)));
    });
  }

  function openTransModal() {
    var list = $('trans-list');
    list.textContent = '';
    var krvItem = el('button', 'trans-item' + (isKrv() ? ' active' : ''));
    krvItem.type = 'button';
    var ki = el('div');
    ki.innerHTML = '<div class="ti-name">개역한글 <span class="trans-badge">기본</span></div>' +
      '<div class="ti-meta">성경전서 개역한글판 · 66권 1,189장 31,101절 · Public Domain</div>';
    krvItem.appendChild(ki);
    var kc = svgIcon('check', 'ti-check'); krvItem.appendChild(kc);
    krvItem.addEventListener('click', function () { setTranslation('krv'); closeTransModal(); });
    list.appendChild(krvItem);

    customMeta.forEach(function (m) {
      var active = !isKrv() && settings.activeCustomId === m.id;
      var it = el('button', 'trans-item' + (active ? ' active' : ''));
      it.type = 'button';
      var info = el('div');
      var nm = el('div', 'ti-name', m.name);
      info.appendChild(nm);
      info.appendChild(el('div', 'ti-meta', (m.stats ? m.stats.books + '권 ' + m.stats.chapters + '장 ' + m.stats.verses + '절' : '') + ' · ' + fmtDate(m.importedAt) + ' 불러옴'));
      it.appendChild(info);
      it.appendChild(svgIcon('check', 'ti-check'));
      it.addEventListener('click', function () { setTranslation('custom', m.id); closeTransModal(); });
      list.appendChild(it);
    });
    renderCompareMenu();   // v1.8.0: 번역본 시트 안 「성경 대조」 토글 · 비교 역본 선택
    $('trans-modal').hidden = false;
    overlayMarkOpen('trans-modal');   // v1.7.7: 연 순서 스택
    immersiveOverlayOpened();
    pushOverlayHistory();
  }
  function closeTransModal() { $('trans-modal').hidden = true; overlayMarkClosed('trans-modal'); releaseOverlayHistory(); immersiveOverlayClosed(); }

  // v1.8.0: 번역본 시트 안 「성경 대조」 영역 — 켜고 끄기 토글 + 비교 역본 선택
  //   · 불러온 개인 번역본이 없으면 토글을 눌렀을 때 친절하게 안내하고, 아래 「내 성경 파일 불러오기」로 이동할 수 있다
  //   · 비교 역본 목록에는 지금 주 역본으로 읽는 역본을 제외한다 (중복 대조 방지)
  function renderCompareMenu() {
    var cb = $('tc-enabled'), sel = $('tc-pick'), row = $('tc-pick-row'), empty = $('tc-empty'), sub = $('tc-sub');
    if (!cb || !sel) return;
    var others = otherTransIds();
    if (!others.length) {
      cb.checked = false;
      cb.disabled = false;
      if (row) row.hidden = true;
      if (empty) empty.hidden = false;
      if (sub) sub.textContent = '읽기 화면에 고른 비교 역본을 절 아래에 작게 함께 보여 줍니다.';
      sel.textContent = '';
      return;
    }
    cb.disabled = false;
    cb.checked = compareActive();
    if (row) row.hidden = false;
    if (empty) empty.hidden = true;
    if (sub) sub.textContent = '읽기 화면에 고른 비교 역본을 절 아래에 작게 함께 보여 줍니다.';
    sel.textContent = '';
    others.forEach(function (id) {
      var o = document.createElement('option');
      o.value = id;
      o.textContent = transNameById(id) + (id === 'krv' ? ' (기본)' : '');
      sel.appendChild(o);
    });
    var cur = compareTargetId();
    if (cur && others.indexOf(cur) >= 0) sel.value = cur;
    else if (settings.compareId && others.indexOf(settings.compareId) >= 0) sel.value = settings.compareId;
    else sel.value = others[0];
  }

  function readFileText(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('파일을 읽지 못했습니다.')); };
      reader.onload = function () {
        try {
          var buf = reader.result;
          var u8 = new Uint8Array(buf);
          if (u8.length >= 2 && u8[0] === 0xFF && u8[1] === 0xFE) { resolve(new TextDecoder('utf-16le').decode(buf)); return; }
          if (u8.length >= 2 && u8[0] === 0xFE && u8[1] === 0xFF) { resolve(new TextDecoder('utf-16be').decode(buf)); return; }
          var utf8 = new TextDecoder('utf-8').decode(buf);
          var bad = (utf8.match(/\uFFFD/g) || []).length;
          if (bad > 0) {
            try {
              var euckr = new TextDecoder('euc-kr').decode(buf);
              if ((euckr.match(/\uFFFD/g) || []).length < bad) { resolve(euckr); return; }
            } catch (e) {}
          }
          if (utf8.charCodeAt(0) === 0xFEFF) utf8 = utf8.slice(1);
          resolve(utf8);
        } catch (e) { reject(e); }
      };
      reader.readAsArrayBuffer(file);
    });
  }

  function showImportResult(parts, isErr) {
    var box = $('st-import-result');
    box.textContent = '';
    box.className = 'import-result' + (isErr ? ' err' : '');
    parts.forEach(function (p) {
      if (typeof p === 'string') box.appendChild(document.createTextNode(p));
      else box.appendChild(p);
    });
    box.hidden = false;
  }

  function importBibleFile(file) {
    if (!file) return;
    showImportResult(['성경 파일을 읽고 분석하는 중…'], false);
    readFileText(file).then(function (text) {
      var res = Parser.parse(text, file.name);
      if (!res.ok) {
        showImportResult(['불러오지 못했습니다: ' + res.error], true);
        toast('성경 파일을 불러오지 못했습니다');
        return null;
      }
      var id = 'c_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      var record = { id: id, name: res.name, importedAt: Date.now(), fileName: file.name, stats: res.stats, books: res.books };
      return Store.putBible(record).then(function () {
        customCache[id] = prepRecord(record);
        customMeta.push({ id: id, name: res.name, importedAt: record.importedAt, fileName: file.name, stats: res.stats });
        var metaSaved = saveCustomMeta();
        var b = document.createElement('b'); b.textContent = '「' + res.name + '」';
        var parts = [b, ' 저장 완료 — ' + res.stats.books + '권 ' + res.stats.chapters + '장 ' + res.stats.verses + '절\n이 기기(IndexedDB)에만 저장됩니다. AI 음성(무료 AI 음성·Google Cloud AI 음성)으로 들을 때는 낭독할 절의 본문만 해당 음성 서버로 합성 요청됩니다(기기 내장 음성은 전송 없음).'];
        if (res.warnings && res.warnings.length) parts.push('\n참고: ' + res.warnings.slice(0, 3).join(' / '));
        showImportResult(parts, false);
        if (metaSaved) toast('내 성경으로 저장했습니다 (' + res.stats.verses + '절)');   // v1.7.7: 설정 저장 실패 시 성공 안내 생략
        renderCustomList();
        return setTranslation('custom', id);
      });
    }).catch(function (err) {
      showImportResult(['불러오지 못했습니다: ' + (err && err.message ? err.message : String(err))], true);
      toast('성경 파일을 불러오지 못했습니다');
    });
  }

  function renderCustomList() {
    var box = $('st-custom-list');
    if (!box) return;
    box.textContent = '';
    if (!customMeta.length) {
      box.appendChild(el('div', 'hint', '아직 불러온 성경 파일이 없습니다.'));
      return;
    }
    var activeId = currentlyCustomId();
    customMeta.forEach(function (m) {
      var isAct = activeId === m.id;
      var item = el('div', 'custom-item' + (isAct ? ' active' : ''));
      var info = el('div', 'custom-info');
      info.appendChild(el('div', 'custom-name', m.name));
      info.appendChild(el('div', 'custom-meta',
        (m.stats ? m.stats.books + '권 · ' + m.stats.chapters + '장 · ' + m.stats.verses + '절' : '') + ' · ' + fmtDate(m.importedAt)));
      item.appendChild(info);
      var use = el('button', 'custom-use', isAct ? '사용 중' : '사용');
      use.type = 'button';
      use.addEventListener('click', function () {
        if (isAct) return;
        setTranslation('custom', m.id);
      });
      item.appendChild(use);
      var del = el('button', 'custom-del');
      del.type = 'button';
      del.setAttribute('aria-label', '삭제');
      del.appendChild(svgIcon('trash'));
      del.addEventListener('click', function () {
        if (!window.confirm('「' + m.name + '」 파일을 이 기기에서 삭제할까요?')) return;
        // v1.7.9: 이 번역본을 불러오는 중이었다면 그 요청을 무효화한다 — 늦게 끝나도 삭제된 번역본이 재활성화되지 않게
        if (translationPending && translationPending.id === m.id) { translationPending = null; translationSeq++; }
        // v1.5.8: 사용 중인 번역본을 지우면 그 본문을 읽던 듣기도 멈춘다
        if (settings.activeCustomId === m.id && !isKrv()) {
          stopTts();
          if (TTS.clearPrefetch) TTS.clearPrefetch();
        }
        Store.deleteBible(m.id).catch(function () {});
        delete customCache[m.id];
        customMeta = customMeta.filter(function (x) { return x.id !== m.id; });
        var metaDelSaved = saveCustomMeta();
        // v1.8.0: 비교 역본으로 고른 번역본이 삭제되면 대조를 안전하게 끈다 (다른 역본으로 바꾸지 않고 해제)
        if (settings.compareId === m.id) {
          settings.compareEnabled = false;
          settings.compareId = '';
          if (!saveSettings()) metaDelSaved = false;
        }
        if (settings.activeCustomId === m.id) {
          settings.activeCustomId = null;
          settings.translation = 'krv';
          if (!saveSettings()) metaDelSaved = false;
          applyTranslationChange();
        } else {
          var cmpAfterDel = reconcileCompareSettings();
          if (cmpAfterDel.changed) { if (!saveSettings()) metaDelSaved = false; }
          updateAppbar();
          renderCompare();
          renderCustomList();
          renderCompareMenu();
        }
        if (!$('verse-sheet').hidden) renderSheetCompare();
        if (metaDelSaved) toast('「' + m.name + '」을(를) 삭제했습니다');   // v1.7.7: 저장 실패 시 성공 안내 생략
      });
      item.appendChild(del);
      box.appendChild(item);
    });
  }

  // ══════════════════════════════════════════════════════════════════
  // 설정 시트
  // ══════════════════════════════════════════════════════════════════
  function fsIndex() {
    var best = 0, bestDiff = Infinity;
    for (var i = 0; i < FS_STEPS.length; i++) {
      var d = Math.abs(FS_STEPS[i] - settings.fontSize);
      if (d < bestDiff) { bestDiff = d; best = i; }
    }
    return best;
  }
  function renderFsUI() {
    $('st-fs-val').textContent = settings.fontSize + 'px';
    var dots = $('st-fs-dots');
    dots.textContent = '';
    var idx = fsIndex();
    for (var i = 0; i < FS_STEPS.length; i++) {
      var b = document.createElement('i');
      b.style.height = (8 + i * 2.5) + 'px';
      if (i <= idx) b.className = 'on';
      dots.appendChild(b);
    }
  }
  function setFontSizeIdx(idx) {
    idx = clamp(idx, 0, FS_STEPS.length - 1);
    settings.fontSize = FS_STEPS[idx];
    saveSettings();
    applyAppearance();
    renderFsUI();
  }
  function setLineHeight(v) {
    v = Number(v);
    if (LH_STEPS.indexOf(v) === -1) return;
    settings.lineHeight = v;
    saveSettings();
    applyAppearance();
    syncSettingsUI();
  }
  function setTheme(t) {
    if (!THEME_COLORS[t]) return;
    settings.theme = t;
    saveSettings();
    applyAppearance();
    syncSettingsUI();
  }
  function setRate(r) {
    r = Math.round(Number(r) * 10) / 10;
    if (!(r >= 0.5 && r <= 2)) return;
    settings.ttsRate = r;
    saveSettings();
    TTS.setRate(r);
    $('st-rate').value = String(r);
    if ($('st-rate').selectedIndex === -1) { $('st-rate').value = String(RATE_STEPS[rateIndex(r)]); }
    updateTtsBar();
  }

  function stepRate(dir) {
    var i = clamp(rateIndex(settings.ttsRate) + dir, 0, RATE_STEPS.length - 1);
    var next = RATE_STEPS[i];
    if (next === settings.ttsRate) return;
    setRate(next);
    toast('읽기 배속 ' + next.toFixed(1) + 'x');
  }

  // ── 음성(목소리) 선택 ───────────────────────────────────────────────
  function refreshVoiceSelect() {
    var sel = $('st-voice');
    if (!sel) return;
    var list = TTS.getVoices();
    var keep = sel.value || settings.ttsVoice || '';
    sel.textContent = '';
    var auto = document.createElement('option');
    auto.value = '';
    auto.textContent = '자동 선택 (기기 기본 한국어 음성)';
    sel.appendChild(auto);
    var found = false;
    list.forEach(function (v) {
      var uri = v.voiceURI || v.name || '';
      var o = document.createElement('option');
      o.value = uri;
      o.textContent = (v.name || '한국어 음성') + ' · ' + (v.lang || 'ko') + (v.localService ? '' : ' · 온라인');
      if (uri === keep) found = true;
      sel.appendChild(o);
    });
    if (!list.length) {
      var none = document.createElement('option');
      none.value = '';
      none.disabled = true;
      none.textContent = '한국어 음성이 아직 감지되지 않았습니다';
      sel.appendChild(none);
    }
    sel.value = found ? keep : '';
    var hint = $('st-voice-hint');
    if (hint) {
      if (!TTS.isSupported()) {
        hint.textContent = '이 브라우저에서는 소리 내어 읽기(Web Speech API)를 지원하지 않습니다.';
      } else if (!list.length) {
        hint.textContent = '기기에 설치된 한국어 음성이 감지되지 않았습니다. 음성 데이터를 설치하면 목록에 나타납니다.';
      } else {
        var cur = list.filter(function (v) { return (v.voiceURI || v.name) === sel.value; })[0];
        hint.textContent = '한국어 음성 ' + list.length + '개 감지됨 · ' +
          (cur ? '선택: ' + cur.name : '자동 선택: ' + list[0].name + ' (' + (list[0].lang || 'ko') + ')');
      }
    }
  }

  function selectVoice(uri) {
    settings.ttsVoice = uri ? String(uri) : '';
    var saved = saveSettings();
    TTS.setVoice(settings.ttsVoice);
    refreshVoiceSelect();
    var list = TTS.getVoices();
    var cur = list.filter(function (v) { return (v.voiceURI || v.name) === settings.ttsVoice; })[0];
    if (saved) toast(cur ? '음성을 선택했습니다: ' + cur.name : '음성을 자동 선택으로 되돌렸습니다');
  }

  function previewVoice() {
    if (!TTS.isSupported()) { toast('이 브라우저에서는 미리 듣기를 지원하지 않습니다.'); return; }
    var sel = $('st-voice');
    var uri = sel ? sel.value : settings.ttsVoice;
    if (!TTS.preview(uri, settings.ttsRate)) { toast('미리 듣기를 재생하지 못했습니다.'); return; }
    var list = TTS.getVoices();
    var cur = list.filter(function (v) { return (v.voiceURI || v.name) === uri; })[0];
    toast('미리 듣기 · ' + (cur ? cur.name : '자동 선택 음성'));
  }

  // ── 음성 엔진 · Google Cloud AI 음성 설정 (v1.2.0) ──────────────────
  function isValidGoogleVoice(name) {
    var list = TTS.GOOGLE_VOICES || [];
    for (var i = 0; i < list.length; i++) if (list[i].name === String(name || '')) return true;
    return false;
  }

  function refreshGoogleVoiceSelect() {
    var sel = $('st-google-voice');
    if (!sel) return;
    if (!sel.options.length) {
      var list = TTS.GOOGLE_VOICES || [];
      for (var i = 0; i < list.length; i++) {
        var o = document.createElement('option');
        o.value = list[i].name;
        o.textContent = list[i].label;
        sel.appendChild(o);
      }
    }
    var want = isValidGoogleVoice(settings.ttsGoogleVoice) ? settings.ttsGoogleVoice : GOOGLE_DEFAULT_VOICE;
    sel.value = want;
    var cur = (TTS.GOOGLE_VOICES || []).filter(function (v) { return v.name === want; })[0];
    var ghint = $('st-google-hint');
    if (ghint) {
      ghint.textContent = (cur ? '선택: ' + cur.label + ' · ' : '') +
        'Google Cloud TTS API로 절 단위 합성해 재생합니다(인터넷 필요). 이번 달 무료 안전 상한 또는 인증·결제·할당량 오류(401·402·403·429)가 나면 이번 달 동안 무료 AI 음성으로 자동 전환하고, 네트워크·서버 오류(5xx)는 이번 듣기에서만 우회한 뒤 다음 듣기 때 다시 시도합니다.';
    }
    refreshGoogleUsageUI();
  }

  // ── Google Cloud TTS 월간 사용량 표시 (v1.5.3) ────────────────────────
  function googleUsageLine(info) {
    if (!info) return '';
    var text = '이번 달 사용: ' + fmtComma(info.used) + '자 / 안전 상한 ' + fmtComma(info.cap) + '자 (초과 시 무료 AI 음성 자동 전환)';
    if (info.fallback) {
      text += ' · 지금 무료 AI 음성으로 자동 전환 중';
      if (info.fallbackReason === 'error') text += ' (Google 인증·결제·할당량 오류)';
    } else if (info.sessionFallback) {
      text += ' · 이번 듣기에서만 무료 AI 음성으로 우회 중 (다음 듣기 때 Google 다시 시도)';
    }
    return text;
  }
  function refreshGoogleUsageUI() {
    var el = $('st-google-usage');
    if (!el || !TTS.getGoogleUsage) return;
    var info = TTS.getGoogleUsage(settings.ttsGoogleVoice);
    el.textContent = googleUsageLine(info);
    el.classList.toggle('fallback', !!(info.fallback || info.sessionFallback));
    // v1.5.6: 인증·결제·할당량 오류로 이번 달 지속 우회 중일 때만 「Google 음성 다시 시도」 버튼을 보인다
    var retry = $('st-google-retry');
    if (retry) retry.hidden = !(info.fallback && info.fallbackReason === 'error');
  }
  // v1.5.6: 이번 달 지속 우회(인증·결제·할당량 오류)만 해제 — 이번 달 사용 글자 수는 그대로 둔다
  function retryGoogleUI() {
    if (!TTS.retryGoogle) return;
    TTS.retryGoogle();
    refreshGoogleUsageUI();
    toast('Google 음성 자동 전환을 해제했습니다 · 이번 달 사용량은 그대로이며 다음 듣기 때 Google 음성으로 다시 시도합니다', 3600);
  }
  function resetGoogleUsageUI() {
    if (!TTS.resetGoogleUsage) return;
    var info = TTS.getGoogleUsage(settings.ttsGoogleVoice);
    var msg = '이 기기에 기록된 이번 달 Google TTS 사용 글자 수(' + fmtComma(info.used) + '자)와 자동 전환 상태를 초기화할까요?\n(실제 Google Cloud 할당량은 그대로이며, 이 기기의 표시만 0자로 되돌립니다.)';
    if (!window.confirm(msg)) return;
    TTS.resetGoogleUsage();
    refreshGoogleUsageUI();
    toast('이번 달 Google TTS 사용량 표시를 초기화했습니다');
  }

  function isValidEdgeVoice(name) {
    var list = TTS.EDGE_VOICES || [];
    for (var i = 0; i < list.length; i++) if (list[i].name === String(name || '')) return true;
    return false;
  }

  function refreshEdgeVoiceSelect() {
    var sel = $('st-edge-voice');
    if (!sel) return;
    if (!sel.options.length) {
      var list = TTS.EDGE_VOICES || [];
      for (var i = 0; i < list.length; i++) {
        var o = document.createElement('option');
        o.value = list[i].name;
        o.textContent = list[i].label;
        sel.appendChild(o);
      }
    }
    var want = isValidEdgeVoice(settings.ttsEdgeVoice) ? settings.ttsEdgeVoice : EDGE_DEFAULT_VOICE;
    sel.value = want;
    var cur = (TTS.EDGE_VOICES || []).filter(function (v) { return v.name === want; })[0];
    var ehint = $('st-edge-hint');
    if (ehint) {
      ehint.textContent = (cur ? '선택: ' + cur.label + ' · ' : '') +
        '무료 AI 음성은 카드·가입·API 키 없이 바로 들을 수 있는 한국어 Neural 목소리입니다(인터넷 필요). 미리 듣기로 목소리를 확인한 뒤 본문 듣기를 시작하세요.';
    }
  }

  function applyEngineUI() {
    var eng = settings.ttsEngine === 'google' ? 'google' : (settings.ttsEngine === 'edge' ? 'edge' : 'device');
    var seg = $('st-engine');
    if (seg) {
      var btns = seg.querySelectorAll('button');
      for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('active', btns[i].dataset.engine === eng);
    }
    var gbox = $('st-google-box'), dbox = $('st-device-box'), ebox = $('st-edge-box');
    if (gbox) gbox.hidden = eng !== 'google';
    if (ebox) ebox.hidden = eng !== 'edge';
    if (dbox) dbox.hidden = eng !== 'device';
    var keyInput = $('st-google-key');
    if (keyInput && document.activeElement !== keyInput) keyInput.value = settings.ttsApiKey || '';
    refreshGoogleVoiceSelect();
    refreshEdgeVoiceSelect();
    if (eng === 'google' || eng === 'edge') updateGoogleCacheCount();
  }

  function setTtsEngine(eng) {
    if (eng !== 'device' && eng !== 'edge' && eng !== 'google') return;
    if (settings.ttsEngine === eng) { applyEngineUI(); return; }
    settings.ttsEngine = eng;
    var saved = saveSettings();
    if (TTS.isPlaying() || TTS.isPaused()) stopTts();
    TTS.setEngine(eng);
    applyEngineUI();
    var msg = eng === 'google' ? 'Google Cloud AI 음성으로 바꿨습니다'
      : (eng === 'edge' ? '무료 AI 음성으로 바꿨습니다 (카드·API 키 불필요)' : '기기 내장 음성으로 바꿨습니다');
    if (saved) toast(msg);
  }

  function setGoogleVoice(name) {
    if (!isValidGoogleVoice(name)) return;
    settings.ttsGoogleVoice = name;
    var saved = saveSettings();
    TTS.setGoogleVoice(name);
    refreshGoogleVoiceSelect();
    var cur = (TTS.GOOGLE_VOICES || []).filter(function (v) { return v.name === name; })[0];
    if (saved) toast('AI 목소리를 선택했습니다: ' + (cur ? cur.name : name));
  }

  function setGoogleApiKey(val) {
    var k = String(val || '').trim();
    if (settings.ttsApiKey === k) return;
    settings.ttsApiKey = k;
    saveSettings();
    TTS.setApiKey(k);
  }

  function toggleGoogleKeyVisible() {
    var inp = $('st-google-key');
    var btn = $('st-google-key-toggle');
    if (!inp) return;
    var show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    if (btn) {
      btn.textContent = show ? '숨기기' : '보기';
      btn.setAttribute('aria-label', show ? 'API 키 숨기기' : 'API 키 보기');
      btn.setAttribute('aria-pressed', show ? 'true' : 'false');
      btn.classList.toggle('on', show);
    }
  }

  function previewGoogleVoice() {
    // v1.6.9: 월 안전 상한·오류로 무료 AI 음성 자동 전환 중이면 API 키가 없어도 미리 듣기(무료 AI 음성)를 허용
    var eff = (TTS.getGoogleUsage ? TTS.getGoogleUsage().effectiveEngine : 'google');
    if (eff === 'google') {
      if (!TTS.isGoogleSupported()) { toast('이 브라우저에서는 Google AI 음성 재생을 지원하지 않습니다.'); return; }
      if (!String(settings.ttsApiKey || '').trim()) { toast('Google Cloud API 키를 먼저 입력해 주세요'); return; }
    } else if (eff === 'edge' && !TTS.isEdgeSupported()) {
      toast('이 브라우저에서는 무료 AI 음성 재생을 지원하지 않습니다.'); return;
    }
    var sel = $('st-google-voice');
    var name = sel && sel.value ? sel.value : settings.ttsGoogleVoice;
    if (!isValidGoogleVoice(name)) name = GOOGLE_DEFAULT_VOICE;
    TTS.setGoogleVoice(name);
    if (!TTS.preview(name, settings.ttsRate)) { toast('미리 듣기를 재생하지 못했습니다'); return; }
    if (eff === 'edge') { toast('미리 듣기 · 무료 AI 음성 (Google 자동 전환 중)'); return; }
    var cur = (TTS.GOOGLE_VOICES || []).filter(function (v) { return v.name === name; })[0];
    toast('미리 듣기 · ' + (cur ? cur.name : name));
  }

  // ── 무료 AI 음성 설정 (v1.3.0) — 카드·API 키 불필요 ──────────────────
  function setEdgeVoice(name) {
    if (!isValidEdgeVoice(name)) return;
    settings.ttsEdgeVoice = name;
    var saved = saveSettings();
    TTS.setEdgeVoice(name);
    refreshEdgeVoiceSelect();
    var cur = (TTS.EDGE_VOICES || []).filter(function (v) { return v.name === name; })[0];
    if (saved) toast('AI 목소리를 선택했습니다: ' + (cur ? cur.label : name));
  }

  function previewEdgeVoice() {
    if (!TTS.isEdgeSupported()) { toast('이 브라우저에서는 무료 AI 음성 재생을 지원하지 않습니다.'); return; }
    var sel = $('st-edge-voice');
    var name = sel && sel.value ? sel.value : settings.ttsEdgeVoice;
    if (!isValidEdgeVoice(name)) name = EDGE_DEFAULT_VOICE;
    TTS.setEdgeVoice(name);
    if (!TTS.preview(name, settings.ttsRate)) { toast('미리 듣기를 재생하지 못했습니다'); return; }
    var cur = (TTS.EDGE_VOICES || []).filter(function (v) { return v.name === name; })[0];
    toast('미리 듣기 · ' + (cur ? cur.label : name));
  }

  function updateGoogleCacheCount(after) {
    var els = [$('st-google-cache-count'), $('st-edge-cache-count')];
    function setText(text) {
      for (var i = 0; i < els.length; i++) if (els[i]) els[i].textContent = text;
    }
    if (!Store.ttsCount) { setText('캐시를 사용할 수 없습니다'); return; }
    Store.ttsCount().then(function (n) {
      var num = Number(n) || 0;
      setText('캐시된 절 ' + num + '개 / 최대 ' + (Store.TTS_MAX || 300) + '절');
      if (typeof after === 'function') after(num);
    }).catch(function () { setText('캐시된 절 0개'); });
  }

  function clearGoogleCache() {
    if (!Store.ttsClear) { toast('캐시를 비울 수 없습니다'); return; }
    Store.ttsClear().then(function () {
      if (TTS.clearPrefetch) TTS.clearPrefetch();
      updateGoogleCacheCount();
      toast('AI 음성 캐시를 비웠습니다');
    }).catch(function (err) {
      toast('캐시를 비우지 못했습니다: ' + (err && err.message ? err.message : err));
    });
  }

  function syncSettingsUI() {
    syncFontUI();
    renderFsUI();
    var lhBtns = $('st-lh').querySelectorAll('button');
    for (var i = 0; i < lhBtns.length; i++) lhBtns[i].classList.toggle('active', Number(lhBtns[i].dataset.lh) === settings.lineHeight);
    var thBtns = $('st-theme').querySelectorAll('button');
    for (var j = 0; j < thBtns.length; j++) thBtns[j].classList.toggle('active', thBtns[j].dataset.theme === settings.theme);
    $('st-rate').value = String(settings.ttsRate);
    if ($('st-rate').selectedIndex === -1) { $('st-rate').value = String(RATE_STEPS[rateIndex(settings.ttsRate)]); }
    $('st-autonext').checked = !!settings.ttsAutoNext;
    $('st-tts-autoscroll').checked = !!settings.ttsAutoScroll;
    $('st-as-next').checked = !!settings.autoScrollNext;
    refreshVoiceSelect();
    applyEngineUI();
    if (settings.ttsEngine === 'device' && !TTS.isSupported()) {
      $('st-tts-hint').textContent = '이 브라우저에서는 소리 내어 읽기(Web Speech API)를 지원하지 않습니다.';
    }
  }

  function openSettings() {
    syncSettingsUI();
    renderCustomList();
    $('st-import-result').hidden = true;
    $('settings-modal').hidden = false;
    overlayMarkOpen('settings-modal');   // v1.7.7: 연 순서 스택
    immersiveOverlayOpened();
    var sheet = $('settings-modal').querySelector('.sheet');
    if (sheet) sheet.scrollTop = 0;
    pushOverlayHistory();
  }
  function closeSettings() { $('settings-modal').hidden = true; overlayMarkClosed('settings-modal'); releaseOverlayHistory(); immersiveOverlayClosed(); }

  // 읽기 화면 아래 「글꼴」 빠른 선택 시트 (v1.5.0)
  function openFontSheet() {
    syncFontUI();
    $('font-modal').hidden = false;
    overlayMarkOpen('font-modal');   // v1.7.7: 연 순서 스택
    immersiveOverlayOpened();
    var sheet = $('font-modal').querySelector('.sheet');
    if (sheet) sheet.scrollTop = 0;
    pushOverlayHistory();
  }
  function closeFontSheet() { $('font-modal').hidden = true; overlayMarkClosed('font-modal'); releaseOverlayHistory(); immersiveOverlayClosed(); }

  // v1.6.9: 오버레이를 열 때 같은 주소의 히스토리 항목(kbOverlay)을 하나 쌓는다 —
  //   앱을 처음 열어 히스토리가 한 항목뿐이어도 Android 뒤로 가기가 앱을 벗어나지 않고 오버레이를 닫는다.
  function anyOverlayOpen() {
    var ids = ['settings-modal', 'trans-modal', 'font-modal', 'verse-sheet'];
    for (var i = 0; i < ids.length; i++) {
      var ov = $(ids[i]);
      if (ov && !ov.hidden) return true;
    }
    return false;
  }
  function pushOverlayHistory() {
    autoScrollOverlaySync();   // v1.7.7: 오버레이가 열리면 자동 스크롤을 일시정지한다
    try {
      if (!window.history || !history.pushState) return;
      if (history.state && history.state.kbOverlay) return;
      // v1.6.9: 뒤에 앱 장 이동 기록 항목이 있으면 기존 뒤로 가기 방식(그 항목을 pop)으로 오버레이를 닫는다
      if (appHistoryDepth > 0) return;
      history.pushState({ b: current.b, c: current.c, kbOverlay: true }, '', '#' + current.b + '-' + current.c);
      overlayGuardPushed = true;
    } catch (e) {}
  }
  function releaseOverlayHistory() {
    autoScrollOverlaySync();   // v1.7.7: 모든 오버레이가 닫히면 자동 스크롤을 이어 간다(수동 일시정지 중이면 재개 안 함)
    if (anyOverlayOpen()) return;
    if (!overlayGuardPushed) return;
    overlayGuardPushed = false;
    // v1.7.7: popstate(뒤로 가기)로 오버레이를 닫는 중에는 그 뒤로 가기가 이미 기록 항목을 되돌렸으므로 history.back() 을 또 부르지 않는다
    if (overlayClosingFromPopstate) return;
    try {
      if (!window.history || !history.back || !history.state || !history.state.kbOverlay) return;
      overlayBackGuard = true;
      history.back();
    } catch (e) { overlayBackGuard = false; }
  }

  // v1.7.7: 연 순서 스택 — 가장 나중에 연 오버레이부터 뒤로 가기로 닫는다 (설정 → 글꼴 두 겹이면 뒤로 가기 한 번에 글꼴이 먼저 닫힌다)
  var overlayOpenStack = [];
  function overlayMarkOpen(id) {
    var i = overlayOpenStack.indexOf(id);
    if (i >= 0) overlayOpenStack.splice(i, 1);
    overlayOpenStack.push(id);
  }
  function overlayMarkClosed(id) {
    var i = overlayOpenStack.indexOf(id);
    if (i >= 0) overlayOpenStack.splice(i, 1);
  }
  function closeOverlayById(id) {
    if (id === 'settings-modal') { if (!$('settings-modal').hidden) { closeSettings(); return true; } }
    else if (id === 'trans-modal') { if (!$('trans-modal').hidden) { closeTransModal(); return true; } }
    else if (id === 'font-modal') { if (!$('font-modal').hidden) { closeFontSheet(); return true; } }
    else if (id === 'verse-sheet') { if (!$('verse-sheet').hidden) { closeVerseSheet(false); return true; } }
    return false;
  }

  // v1.6.7: Android 뒤로 가기(popstate) — 열려 있는 시트·모달이 있으면 장을 바꾸지 않고 그것만 닫는다.
  //   가장 위(나중에 열린) 오버레이부터 닫는다. 열린 오버레이가 없을 때는 기존처럼 장을 이동한다.
  function closeTopOverlay() {
    for (var i = overlayOpenStack.length - 1; i >= 0; i--) {
      if (closeOverlayById(overlayOpenStack[i])) return true;
    }
    // 스택이 비었는데도 열려 있는 오버레이가 있으면 기존 우선순위로 닫는다 (안전망)
    var order = ['settings-modal', 'trans-modal', 'font-modal', 'verse-sheet'];
    for (var j = 0; j < order.length; j++) {
      if (closeOverlayById(order[j])) return true;
    }
    return false;
  }

  // ══════════════════════════════════════════════════════════════════
  // 백업 / 복원
  // ══════════════════════════════════════════════════════════════════
  // v1.7.2: 설치형 앱(네이티브 브리지) 환경인가 — bridge.js 가 blob 다운로드 클릭을 가로채 KBNative.saveTextFile 로 저장하고,
  //   저장 성공·실패 토스트도 네이티브(MainActivity)가 결과에 맞게 띄우므로 웹 exportBackup 은 완료 토스트를 띄우지 않는다.
  //   (일반 브라우저에서는 KBNative 가 없으므로 지금까지처럼 「내보냈습니다」 토스트를 띄운다)
  function isNativeBackupBridge() {
    try {
      var N = window.KBNative;
      if (!N) return false;
      return typeof N.saveTextFile === 'function' || typeof N.saveText === 'function';
    } catch (e) { return false; }
  }
  function exportBackup() {
    var data = {
      app: 'KoreaBible',
      version: 2,
      exportedAt: new Date().toISOString(),
      settings: {
        fontSize: settings.fontSize,
        lineHeight: settings.lineHeight,
        theme: settings.theme,
        fontFamily: settings.fontFamily,
        ttsRate: settings.ttsRate,
        ttsAutoNext: settings.ttsAutoNext,
        ttsVoice: settings.ttsVoice,
        ttsAutoScroll: settings.ttsAutoScroll,
        ttsEngine: settings.ttsEngine,
        ttsGoogleVoice: settings.ttsGoogleVoice,
        ttsEdgeVoice: settings.ttsEdgeVoice,
        // ttsApiKey는 백업 파일에 포함하지 않는다 (키는 이 기기의 localStorage에만)
        autoScrollNext: settings.autoScrollNext,
        autoScrollSpeed: settings.autoScrollSpeed,
        // v1.7.0: 구약·신약 각각의 「이어서 읽기」 위치 { OT: { b, c } | null, NT: { b, c } | null }
        lastByTestament: {
          OT: settings.lastByTestament && settings.lastByTestament.OT ? { b: settings.lastByTestament.OT.b, c: settings.lastByTestament.OT.c } : null,
          NT: settings.lastByTestament && settings.lastByTestament.NT ? { b: settings.lastByTestament.NT.b, c: settings.lastByTestament.NT.c } : null
        },
        // v1.8.0: 성경 대조 설정 (비교 역본 id 가 이 기기에 없으면 복원 후 안전하게 조정된다)
        compareEnabled: !!settings.compareEnabled,
        compareId: typeof settings.compareId === 'string' ? settings.compareId : ''
      },
      plan: { start: settings.planStart, mode: settings.planMode, rjStart: settings.rjStart, resetAt: settings.planResetAt, rjResetAt: settings.rjResetAt },   // v1.6.0: 통독표 모드·리딩지져스 시작일 · v1.6.7: 다시 시작 기준 시각 (기존 start 는 그대로)
      read: Store.cloneReadMap(),   // v1.4.0: { count, years, last } · v1.5.9: days(날짜별 읽은 횟수) 포함 — 읽은 횟수·연도별·날짜별 기록 포함
      marks: marksMap,
      // v1.6.9: 통독표 수동 체크/해제 표시(kb.planChecks.v1) — 「오늘부터 다시 시작」 뒤 수동 체크한 날짜가 복원 후에도 유지되게
      planChecks: { plan: Object.assign({}, planChecks.plan), rj: Object.assign({}, planChecks.rj) },
      // v1.7.2: 이어 듣기 위치(kb.ttsResume.v1) — 구약·신약 별도 위치(byTest.OT/NT)와 마지막 위치. 없으면 null.
      //   (‘내 성경’ 원본 파일(IndexedDB)은 기존대로 백업에 포함하지 않는다)
      ttsResume: (Store.getTtsResumeRaw ? Store.getTtsResumeRaw() : null)
    };
    var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    var d = new Date();
    var fname = '성경읽기_백업_' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '_' + pad2(d.getHours()) + pad2(d.getMinutes()) + '.json';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
    // v1.7.2: 네이티브 브리지에서는 bridge.js → KBNative.saveTextFile 저장이 끝난 뒤 네이티브가 토스트를 띄운다
    if (!isNativeBackupBridge()) {
      toast('백업 파일을 내보냈습니다 (' + Object.keys(Store.getReadMap()).length + '장 읽음 · ' + Object.keys(marksMap).length + '개 표시)');
    }
  }

  function importBackupFile(file) {
    if (!file) return;
    readFileText(file).then(function (text) {
      var data;
      try { data = JSON.parse(text); } catch (e) { throw new Error('JSON 형식이 아닙니다.'); }
      if (!data || typeof data !== 'object' || (data.app !== 'KoreaBible' && !data.read && !data.marks)) {
        throw new Error('이 앱의 백업 파일이 아닙니다.');
      }
      var inRead = (data.read && typeof data.read === 'object') ? data.read : {};
      var inMarks = (data.marks && typeof data.marks === 'object') ? data.marks : {};
      // v1.6.9: 통독표 수동 체크 표시 — 있으면 같은 규칙으로 검증해 반영, 예전 백업에는 없어도 정상 동작
      var inPlanChecksRaw = (data.planChecks && typeof data.planChecks === 'object' && !Array.isArray(data.planChecks)) ? data.planChecks : null;
      var inPlanChecks = null;
      if (inPlanChecksRaw) {
        inPlanChecks = { plan: null, rj: null };
        ['plan', 'rj'].forEach(function (p) {
          var src = inPlanChecksRaw[p];
          if (!src || typeof src !== 'object' || Array.isArray(src)) return;
          var clean = {};
          Object.keys(src).forEach(function (k) {
            if (!/^\d{1,2}:\d{1,3}$/.test(k)) return;
            var parts = k.split(':'), b = +parts[0], c = +parts[1];
            if (!(b >= 1 && b <= 66 && c >= 1 && c <= canonicalCount(b))) return;
            var ent = src[k];
            if (!ent || typeof ent !== 'object') return;
            var t = Number(ent.t);
            if (!(t > 0 && isFinite(t))) return;
            clean[k] = { v: ent.v === true, t: Math.floor(t) };
          });
          inPlanChecks[p] = clean;
        });
      }
      var readN = 0, markN = 0;
      Object.keys(inRead).forEach(function (k) {
        if (!/^\d{1,2}:\d{1,3}$/.test(k)) return;
        var p = k.split(':'), b = +p[0], c = +p[1];
        if (b >= 1 && b <= 66 && c >= 1 && c <= canonicalCount(b) && Store.normalizeReadEntry(inRead[k])) { readN++; }
      });
      Object.keys(inMarks).forEach(function (k) {
        if (!/^\d{1,2}:\d{1,3}:\d{1,3}$/.test(k)) return;
        var p = k.split(':'), b = +p[0], c = +p[1], v = +p[2];
        if (b >= 1 && b <= 66 && c >= 1 && c <= canonicalCount(b) && v >= 1 && v <= 300) markN++;
      });
      var msg = '백업 파일을 불러옵니다.\n읽음 ' + readN + '장 · 표시 ' + markN + '개\n\n기존 기록에 합칩니다(표시는 같은 절이면 백업 내용으로 덮어쓰고, 읽은 횟수는 장별·연도별로 더 많은 쪽을 유지합니다). 계속할까요?';
      if (!window.confirm(msg)) return;
      // v1.4.0: 새 형식({count, years})과 옛 형식(숫자 timestamp) 모두 정규화해 병합한다
      // v1.5.6: 예전 백업을 불러와도 이미 기록된 높은 읽은 횟수가 낮은 값으로 덮이지 않도록 연도별 최댓값으로 합친다
      var mergedRead = Store.cloneReadMap();
      Object.keys(inRead).forEach(function (k) {
        if (!/^\d{1,2}:\d{1,3}$/.test(k)) return;
        var p = k.split(':'), b = +p[0], c = +p[1];
        if (!(b >= 1 && b <= 66 && c >= 1 && c <= canonicalCount(b))) return;
        var ent = Store.normalizeReadEntry(inRead[k]);
        if (!ent) return;
        var cur = mergedRead[k];
        if (!cur) { mergedRead[k] = ent; return; }
        var years = {};
        Object.keys(cur.years || {}).forEach(function (y) { years[y] = cur.years[y] || 0; });
        Object.keys(ent.years || {}).forEach(function (y) {
          if ((ent.years[y] || 0) > (years[y] || 0)) years[y] = ent.years[y];
        });
        var cnt = 0;
        Object.keys(years).forEach(function (y) { if (years[y] > 0) cnt += years[y]; else delete years[y]; });
        // v1.5.9: 날짜별 기록(days)도 날짜별 최댓값으로 합칩니다 — 백업에 없던 날짜는 유지, 옛 백업(days 없음)도 오류 없이 병합
        var days = {};
        Object.keys(cur.days || {}).forEach(function (d) {
          var n = Math.floor(Number(cur.days[d]));
          if (n > 0 && /^\d{4}-\d{2}-\d{2}$/.test(d)) days[d] = n;
        });
        Object.keys(ent.days || {}).forEach(function (d) {
          var n = Math.floor(Number(ent.days[d]));
          if (n > (days[d] || 0) && /^\d{4}-\d{2}-\d{2}$/.test(d)) days[d] = n;
        });
        mergedRead[k] = { count: cnt, years: years, last: Math.max(cur.last || 0, ent.last || 0), days: days };
      });
      // v1.7.9: 복원 전 상태 스냅샷 — 어느 한 저장이라도 실패하면 메모리·저장소를 이 상태로 되돌린다 (부분 적용 방지)
      var backupSnap = {
        read: Store.cloneReadMap(),
        marks: JSON.parse(JSON.stringify(marksMap || {})),
        settings: JSON.parse(JSON.stringify(settings || {})),
        planChecks: JSON.parse(JSON.stringify(planChecks || { plan: {}, rj: {} })),
        customMeta: JSON.parse(JSON.stringify(customMeta || []))
      };
      Store.setReadMap(mergedRead);
      var readBackupSaved = lastStoreSaveOk();   // v1.7.7: 읽음 기록 저장 성공 여부
      var restoredNotes = [];   // v1.7.8: 백업에서 메모를 되살린 절 — 모든 저장에 성공하면 그 절의 옛 초안을 지운다
      Object.keys(inMarks).forEach(function (k) {
        if (!/^\d{1,2}:\d{1,3}:\d{1,3}$/.test(k)) return;
        var p = k.split(':'), b = +p[0], c = +p[1], v = +p[2];
        if (!(b >= 1 && b <= 66 && c >= 1 && c <= canonicalCount(b) && v >= 1 && v <= 300)) return;
        var m = inMarks[k];
        if (!m || typeof m !== 'object') return;
        var clean = {};
        if (m.bm) clean.bm = true;
        if (m.hl && HL_COLORS.indexOf(m.hl) >= 0) clean.hl = m.hl;
        if (typeof m.note === 'string' && m.note.trim()) clean.note = m.note.slice(0, 5000);
        // v1.8.2: 메모 기록일(noteAt) 보존 — 유효한 양수 숫자만, 없으면 m.t 로 대체 (예전 백업 호환)
        if (clean.note) {
          var na = Number(m.noteAt);
          if (isFinite(na) && na > 0) clean.noteAt = Math.floor(na);
          else { var mt = Number(m.t); if (isFinite(mt) && mt > 0) clean.noteAt = Math.floor(mt); }
        }
        if (Object.keys(clean).length) {
          // 기존 표시를 필드 단위로 유지하며 백업 값으로 덮어쓴다
          var merged = {};
          var ex = marksMap[k];
          if (ex && typeof ex === 'object') merged = Object.assign({}, ex);
          Object.keys(clean).forEach(function (f) { merged[f] = clean[f]; });
          if (clean.note && !clean.noteAt) delete merged.noteAt;   // v1.8.2: 시각 없는 새 메모에 예전 noteAt 을 남기지 않는다 (m.t 로 표시)
          merged.t = m.t || Date.now();
          marksMap[k] = merged;
          if (clean.note) restoredNotes.push([b, c, v]);
        }
      });
      if (data.settings && typeof data.settings === 'object') {
        var s = data.settings;
        if (FS_STEPS.indexOf(Number(s.fontSize)) !== -1) settings.fontSize = Number(s.fontSize);
        if (LH_STEPS.indexOf(Number(s.lineHeight)) !== -1) settings.lineHeight = Number(s.lineHeight);
        if (THEME_COLORS[s.theme]) settings.theme = s.theme;
        if (FONT_BY_ID[s.fontFamily]) settings.fontFamily = s.fontFamily;
        if (s.ttsRate >= 0.5 && s.ttsRate <= 2) settings.ttsRate = Number(s.ttsRate);
        if (typeof s.ttsAutoNext === 'boolean') settings.ttsAutoNext = s.ttsAutoNext;
        if (typeof s.ttsVoice === 'string') settings.ttsVoice = s.ttsVoice;
        if (typeof s.ttsAutoScroll === 'boolean') settings.ttsAutoScroll = s.ttsAutoScroll;
        if (s.ttsEngine === 'google' || s.ttsEngine === 'device' || s.ttsEngine === 'edge') settings.ttsEngine = s.ttsEngine;
        if (isValidGoogleVoice(s.ttsGoogleVoice)) settings.ttsGoogleVoice = s.ttsGoogleVoice;
        if (isValidEdgeVoice(s.ttsEdgeVoice)) settings.ttsEdgeVoice = s.ttsEdgeVoice;
        if (typeof s.autoScrollNext === 'boolean') settings.autoScrollNext = s.autoScrollNext;
        if (s.autoScrollSpeed >= 0.5 && s.autoScrollSpeed <= 3) settings.autoScrollSpeed = Number(s.autoScrollSpeed);
        if (typeof s.compareEnabled === 'boolean') settings.compareEnabled = s.compareEnabled;   // v1.8.0: 성경 대조
        if (typeof s.compareId === 'string') settings.compareId = s.compareId;
        // v1.7.0: 구약·신약 별도 「이어서 읽기」 위치 — 백업에 있으면 검증해 반영하고, 없는 예전 백업은 지금 값을 그대로 둔다
        if (s.lastByTestament && typeof s.lastByTestament === 'object') {
          ['OT', 'NT'].forEach(function (T) {
            var rawPos = s.lastByTestament[T];
            if (!rawPos || typeof rawPos !== 'object') return;
            var npBackup = normPos(rawPos.b, rawPos.c);
            if (npBackup && testamentOfBook(npBackup.b) === T) settings.lastByTestament[T] = npBackup;
          });
        }
      }
      // v1.8.0: 백업에서 되살린 대조 설정을 이 기기의 보유 역본에 맞춘다 (없는 비교 역본이면 자동 전환 또는 끔)
      reconcileCompareSettings();
      var planResetFromBackup = { plan: false, rj: false };
      if (data.plan && typeof data.plan === 'object') {
        // v1.6.0: 기존 백업(plan.start 만)과 새 백업(plan.mode · plan.rjStart) 모두 호환 — 실제 존재하는 날짜만 반영
        if (isValidDateStr(data.plan.start)) settings.planStart = data.plan.start;
        if (data.plan.mode === 'readingjesus' || data.plan.mode === '365') settings.planMode = data.plan.mode;
        if (isValidDateStr(data.plan.rjStart)) settings.rjStart = data.plan.rjStart;
        // v1.6.7: 다시 시작 기준 시각(선택) — 양수 ms 만 반영, 없거나 잘못된 백업은 기존 값 유지
        // v1.6.9: 새 백업에 planChecks 가 있으면 그 표시를 살리고, 예전 백업처럼 planChecks 가 없을 때만 그 계획의 수동 표시를 비운다
        if (typeof data.plan.resetAt === 'number' && isFinite(data.plan.resetAt) && data.plan.resetAt > 0) {
          settings.planResetAt = data.plan.resetAt;
          planResetFromBackup.plan = true;
          if (!inPlanChecks || !inPlanChecks.plan) planChecks.plan = {};
        }
        if (typeof data.plan.rjResetAt === 'number' && isFinite(data.plan.rjResetAt) && data.plan.rjResetAt > 0) {
          settings.rjResetAt = data.plan.rjResetAt;
          planResetFromBackup.rj = true;
          if (!inPlanChecks || !inPlanChecks.rj) planChecks.rj = {};
        }
      }
      if (inPlanChecks) {
        ['plan', 'rj'].forEach(function (p) {
          if (!inPlanChecks[p]) return;
          if (planResetFromBackup[p]) { planChecks[p] = inPlanChecks[p]; return; }
          // 다시 시작 기준 시각이 없는 백업이면 기존 표시를 유지한 채 최신 시각 항목으로 합친다
          Object.keys(inPlanChecks[p]).forEach(function (k) {
            var ent = inPlanChecks[p][k], cur = planChecks[p][k];
            if (!cur || ent.t >= cur.t) planChecks[p][k] = ent;
          });
        });
      }
      // v1.7.9: 저장 결과를 전부 확인한다 — 하나라도 실패하면 복원 전 스냅샷으로 롤백하고 성공 안내·초안 정리를 하지 않는다
      var backupSaved = readBackupSaved;
      if (!saveSettings()) backupSaved = false;
      if (!saveMarks()) backupSaved = false;
      if (!savePlanChecks()) backupSaved = false;
      if (!backupSaved) {
        rollbackBackupRestore(backupSnap);
        toast('백업 복원을 저장하지 못해 이전 상태로 되돌렸습니다', 3400);
        return;
      }
      // v1.7.8: 백업의 메모를 되살린 절의 옛 임시 초안을 지운다 (모든 저장에 성공했을 때만)
      restoredNotes.forEach(function (r) { memoDraftClear(r[0], r[1], r[2]); });
      // v1.7.2: 이어 듣기 위치(kb.ttsResume.v1) — 백업에 있으면 검증해 더 최근 위치로 합치고, 없는 예전 백업은 지금 값을 그대로 둔다
      var resumeRestored = false;
      if (Object.prototype.hasOwnProperty.call(data, 'ttsResume') && Store.restoreTtsResumeFromBackup) {
        try { resumeRestored = !!Store.restoreTtsResumeFromBackup(data.ttsResume); } catch (e) { resumeRestored = false; }
      }
      TTS.setRate(settings.ttsRate);
      TTS.setVoice(settings.ttsVoice);
      if (TTS.getEngine() !== settings.ttsEngine) stopTts();   // v1.5.8
      TTS.setEngine(settings.ttsEngine);
      TTS.setApiKey(settings.ttsApiKey);
      TTS.setGoogleVoice(settings.ttsGoogleVoice);
      TTS.setEdgeVoice(settings.ttsEdgeVoice);
      applyAppearance();
      syncSettingsUI();
      updateAppbar();
      // v1.5.8: 다른 화면에서 복원해도 읽기 화면의 형광펜·메모가 갱신되게 한다
      if (activeView !== 'reader') readerDirty = true;
      if (activeView === 'reader') renderReader({ keepScroll: true });
      else if (activeView === 'library') renderLibrary();
      else if (activeView === 'plan') renderPlan();
      else if (activeView === 'marks') renderMarks();
      refreshAfterReadChange();
      if (backupSaved) toast('복원 완료: 읽음 ' + readN + '장 · 표시 ' + markN + '개' + (resumeRestored ? ' · 이어 듣기 위치 포함' : ''));
    }).catch(function (err) {
      toast('복원하지 못했습니다: ' + (err && err.message ? err.message : err));
    });
  }

  // v1.7.9: 백업 복원이 중간에 실패했을 때 메모리와 저장소를 복원 전 스냅샷으로 되돌린다 (성공 토스트·초안 정리 없음)
  function rollbackBackupRestore(snap) {
    if (!snap) return;
    try { Store.setReadMap(snap.read, true); } catch (e) {}
    marksMap = snap.marks;
    Object.keys(settings).forEach(function (k) { delete settings[k]; });
    Object.keys(snap.settings).forEach(function (k) { settings[k] = snap.settings[k]; });
    planChecks = snap.planChecks;
    customMeta = snap.customMeta;
    // 이미 저장돼 버린 키가 있으면 옛 값으로 덮어써 저장소도 되돌린다 (best-effort — 저장 공간 부족이면 실패할 수 있음)
    try { Store.save(Store.KEYS.marks, marksMap); } catch (e) {}
    try { Store.save(Store.KEYS.settings, settings); } catch (e) {}
    try { Store.save(PLAN_CHECKS_KEY, planChecks); } catch (e) {}
    try { Store.save(Store.KEYS.customMeta, customMeta); } catch (e) {}
    try {
      applyAppearance();
      syncSettingsUI();
      updateAppbar();
      if (activeView !== 'reader') readerDirty = true;
      if (activeView === 'reader') renderReader({ keepScroll: true });
      else if (activeView === 'library') renderLibrary();
      else if (activeView === 'plan') renderPlan();
      else if (activeView === 'marks') renderMarks();
      refreshAfterReadChange();
    } catch (e) {}
  }

  // ══════════════════════════════════════════════════════════════════
  // 이벤트 연결
  // ══════════════════════════════════════════════════════════════════
  function bindEvents() {
    // 상단 · 하단 내비
    $('btn-menu').addEventListener('click', function () { showView('library'); });
    $('btn-search-top').addEventListener('click', function () { showView('search'); setTimeout(function () { $('search-input').focus(); }, 60); });
    $('btn-settings-top').addEventListener('click', openSettings);
    $('btn-translation').addEventListener('click', openTransModal);

    var bns = document.querySelectorAll('.bn-btn');
    for (var i = 0; i < bns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () { showView(btn.dataset.view); });
      })(bns[i]);
    }

    // 읽기 하단
    $('btn-prev').addEventListener('click', function () { var p = adjacent(current.b, current.c, -1); if (p) openChapter(p.b, p.c); });
    $('btn-next').addEventListener('click', function () { var n = adjacent(current.b, current.c, 1); if (n) openChapter(n.b, n.c); });
    $('btn-read-toggle').addEventListener('click', toggleReadCurrent);
    $('btn-read-plus').addEventListener('click', addReadCurrent);
    $('btn-read-minus').addEventListener('click', subtractReadCurrent);
    $('btn-listen').addEventListener('click', function () {
      if (TTS.isPlaying() && ttsPos && ttsPos.b === current.b && ttsPos.c === current.c) {
        TTS.toggle();
        return;
      }
      startTtsFromListenButton();
    });
    // v1.6.2: 왼쪽 아래 「자동 읽기」 플로팅 버튼 — 상단 스피커(제거됨) 대신 현재 장 듣기/이어 듣기를 시작한다
    var ttsFab = $('tts-fab');
    if (ttsFab) ttsFab.addEventListener('click', function () {
      if (activeView !== 'reader') {
        showView('reader');
        updateListenButtons();
      }
      if (TTS.isPlaying() && ttsPos && ttsPos.b === current.b && ttsPos.c === current.c) {
        TTS.toggle();
        return;
      }
      startTtsFromListenButton();
    });

    // 자동 스크롤 (소리 없이 읽기)
    $('as-fab').addEventListener('click', startAutoScroll);
    $('as-pause').addEventListener('click', function () { pauseAutoScroll(); });
    $('as-stop').addEventListener('click', stopAutoScroll);
    $('as-slower').addEventListener('click', function () { stepAutoScrollSpeed(-1); });
    $('as-faster').addEventListener('click', function () { stepAutoScrollSpeed(1); });

    // v1.7.1: 몰입 모드 — 읽기 영역 첫 터치(캡처 단계)로 하단 메뉴를 드러내고 절 시트로 보내지 않는다 · 하단 메뉴·바 안 누르면 재숨김 5초를 다시 센다
    $('reader-scroll').addEventListener('click', onReaderTapForImmersive, true);
    ['bottom-nav', 'tts-bar', 'as-bar', 'tts-fab', 'as-fab'].forEach(function (id) {
      var node = $(id);
      if (!node) return;
      node.addEventListener('pointerdown', immersiveInteraction, true);
      try { node.addEventListener('touchstart', immersiveInteraction, { passive: true, capture: true }); }
      catch (e) { node.addEventListener('touchstart', immersiveInteraction, true); }
      node.addEventListener('click', immersiveInteraction, true);
    });
    // v1.5.1: 장 끝 10초 대기 중에 위로 스크롤하면 대기를 취소하고 그 위치에서 다시 자동 스크롤
    // v1.5.2: 새 장 시작 대기 중에 아래로 스크롤하면(의미 있는 이동) 대기를 풀고 그 위치에서 자동 스크롤 시작
    $('reader-scroll').addEventListener('scroll', function () {
      if (!autoScroll.active || !autoScroll.waiting) return;
      var box = $('reader-scroll');
      if (!box) return;
      if (autoScroll.waitKind === 'start') {
        if (box.scrollTop <= 20) return;   // 맨 위(scrollTop 0) 유지 중이면 대기 계속
        autoScrollClearWait();
        autoScroll.pos = box.scrollTop;
        autoScroll.lastTs = 0;
        if (!autoScroll.paused && !autoScroll.overlayPaused) {
          cancelAnimationFrame(autoScroll.raf);
          autoScroll.raf = requestAnimationFrame(autoScrollTick);
        }
        updateAutoScrollUI();
        toast('아래로 스크롤해서 시작 대기를 건너뛰고 이 위치에서 자동 스크롤을 시작합니다');
        return;
      }
      if (box.scrollTop >= autoScrollMax(box) - 4) return;   // 아직 바닥이면 대기 유지
      autoScrollClearWait();
      autoScroll.pos = box.scrollTop;
      autoScroll.lastTs = 0;
      if (!autoScroll.paused && !autoScroll.overlayPaused) {
        cancelAnimationFrame(autoScroll.raf);
        autoScroll.raf = requestAnimationFrame(autoScrollTick);
      }
      updateAutoScrollUI();
      toast('위로 스크롤해서 다음 장 대기를 취소했습니다 · 이 위치에서 자동 스크롤을 이어갑니다');
    }, { passive: true });

    // 스와이프 (읽기 화면)
    var scrollBox = $('reader-scroll');
    var touch = null;
    scrollBox.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { touch = null; return; }
      touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
    }, { passive: true });
    scrollBox.addEventListener('touchend', function (e) {
      if (!touch) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - touch.x, dy = t.clientY - touch.y, dt = Date.now() - touch.t;
      touch = null;
      if (dt > 700 || Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      if (dx < 0) { var n = adjacent(current.b, current.c, 1); if (n) openChapter(n.b, n.c); }
      else { var p = adjacent(current.b, current.c, -1); if (p) openChapter(p.b, p.c); }
    }, { passive: true });

    // 키보드 ←/→ (읽기 화면, 입력 중 아닐 때)
    document.addEventListener('keydown', function (e) {
      if (activeView !== 'reader') return;
      var tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (!$('verse-sheet').hidden || !$('settings-modal').hidden || !$('trans-modal').hidden || !$('font-modal').hidden) return;
      if (e.key === 'ArrowRight') { var n = adjacent(current.b, current.c, 1); if (n) openChapter(n.b, n.c); }
      else if (e.key === 'ArrowLeft') { var p = adjacent(current.b, current.c, -1); if (p) openChapter(p.b, p.c); }
    });

    // 절 시트
    $('vs-close').addEventListener('click', function () { closeVerseSheet(false); });
    $('verse-sheet').addEventListener('click', function (e) { if (e.target === $('verse-sheet')) closeVerseSheet(false); });
    $('vs-swatches').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.swatch') : null;
      if (!btn) return;
      // v1.5.6: 시트가 열린 장·절(sheetCtx)을 기준으로 동작 — 듣기 자동 넘김으로 장이 바뀌어도 같은 절에 적용
      var b = sheetCtx.b, c = sheetCtx.c, v = sheetCtx.v;
      if (!v) return;
      var color = btn.dataset.hl;
      var m = getMark(b, c, v) || {};
      if (!color) {
        if (!m.hl) return;
        setMarkField(b, c, v, 'hl', '');
      } else if (m.hl === color) {
        setMarkField(b, c, v, 'hl', ''); // 같은 색 다시 누르면 해제
      } else {
        setMarkField(b, c, v, 'hl', color);
      }
      updateSheetUI();
    });
    $('vs-bm').addEventListener('click', function () {
      var b = sheetCtx.b, c = sheetCtx.c, v = sheetCtx.v;
      if (!v) return;
      var m = getMark(b, c, v) || {};
      var wasBm = !!m.bm;   // v1.5.6: setMarkField 가 같은 객체를 직접 고치므로 토글 전 값으로 안내 문구를 정한다 (넣고/빼기 문구가 뒤집혔던 문제)
      var bmSaved = setMarkField(b, c, v, 'bm', wasBm ? '' : true);
      updateSheetUI();
      if (bmSaved) toast(wasBm ? '북마크를 해제했습니다' : '북마크에 추가했습니다');   // v1.7.7: 저장 실패 시 성공 안내 생략
    });
    $('vs-listen').addEventListener('click', function () { if (sheetCtx.v) startTtsFromVerse(sheetCtx.v); });
    $('vs-copy').addEventListener('click', function () {
      var b = sheetCtx.b, c = sheetCtx.c, v = sheetCtx.v;
      if (!v) return;
      var text = shortRef(b, c, v) + ' ' + verseTextFor(b, c, v);
      copyText(text);
    });
    $('vs-note').addEventListener('input', function () {
      sheetNoteDirty = true;
      $('vs-note-status').textContent = '저장되지 않음';
      // v1.6.7: 입력 중인 메모를 300ms 뒤 초안으로 저장한다 — 저장·시트 닫기 전에 앱이 종료돼도 잃지 않게
      if (memoDraftTimer) clearTimeout(memoDraftTimer);
      var typed = this.value;
      memoDraftTimer = setTimeout(function () {
        memoDraftTimer = 0;
        var ctx = sheetCtx;
        if (ctx && ctx.b && ctx.c && ctx.v && !$('verse-sheet').hidden) memoDraftSet(ctx.b, ctx.c, ctx.v, typed);
      }, MEMO_DRAFT_DEBOUNCE_MS);
    });
    $('vs-note-save').addEventListener('click', function () { commitSheetNote(false); });

    // TTS 바
    $('tts-restart').addEventListener('click', function () { restartTtsFromFirst(); });
    $('tts-pause').addEventListener('click', function () { TTS.toggle(); });
    $('tts-stop').addEventListener('click', function () { stopTts(); });
    $('tts-rate').addEventListener('click', function () { stepRate(1); });
    $('tts-rate-up').addEventListener('click', function () { stepRate(1); });
    $('tts-rate-down').addEventListener('click', function () { stepRate(-1); });

    // 목차
    $('btn-continue').addEventListener('click', function () {
      // v1.7.0: 지금 목차 탭(구약/신약)의 「이어서 읽기」 위치를 연다 — 카드에 보이는 장 그대로
      var cp = continuePosFor(libTestament);
      openChapter(cp.b, cp.c, { push: false, replace: true });
    });
    $('lib-tabs').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button') : null;
      if (!btn) return;
      switchLibTestament(btn.dataset.t, false, { force: true });
    });

    // v1.6.5: 목차 구약↔신약 좌우 스와이프
    //  · 왼쪽 스와이프(OT→NT) · 오른쪽 스와이프(NT→OT)만 전환(끝에서 순환 없음)
    //  · 가로 이동 |dx| >= 56px 이면서 |dx| > |dy| × 1.5 일 때만 → 세로 스크롤·탭과 충돌 없음
    //  · 화면 좌우 가장자리 24px 안에서 시작한 터치는 Android 뒤로 가기 제스처에 양보
    var libTouch = null;
    var libSwipeZone = $('view-library');
    if (libSwipeZone) {
      libSwipeZone.addEventListener('touchstart', function (e) {
        libTouch = null;
        if (activeView !== 'library') return;
        if (ttsScrollOverlayOpen()) return;
        if (!e.touches || e.touches.length !== 1) return;
        var t = e.touches[0];
        var w = window.innerWidth || document.documentElement.clientWidth || 0;
        if (t.clientX < 24 || (w && t.clientX > w - 24)) return;
        libTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
      }, { passive: true });
      libSwipeZone.addEventListener('touchmove', function (e) {
        if (!libTouch) return;
        if (!e.touches || e.touches.length !== 1 || e.touches[0].identifier !== libTouch.id) libTouch = null;
      }, { passive: true });
      libSwipeZone.addEventListener('touchend', function (e) {
        if (!libTouch) return;
        var st = libTouch;
        libTouch = null;
        if (activeView !== 'library' || ttsScrollOverlayOpen()) return;
        var t = e.changedTouches && e.changedTouches[0];
        if (!t || t.identifier !== st.id) return;
        var dx = t.clientX - st.x, dy = t.clientY - st.y;
        var adx = Math.abs(dx), ady = Math.abs(dy);
        if (adx < 56 || adx <= ady * 1.5) return;
        if (dx < 0) { if (libTestament === 'OT') switchLibTestament('NT', true); }
        else if (libTestament === 'NT') switchLibTestament('OT', true);
      }, { passive: true });
      libSwipeZone.addEventListener('touchcancel', function () { libTouch = null; }, { passive: true });
    }

    // 통독표 (365일 통독표 · 리딩지져스 45주)
    $('plan-mode-tabs').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button[data-mode]') : null;
      if (btn) setPlanMode(btn.dataset.mode);
    });
    $('plan-list').addEventListener('click', function (e) {
      var chk = e.target.closest ? e.target.closest('.plan-check') : null;
      if (chk) { toggleDay(parseInt(chk.dataset.day, 10)); return; }
      var body = e.target.closest ? e.target.closest('.plan-body') : null;
      if (body) {
        var d = parseInt(body.dataset.day, 10);
        var it = itemsForDay(d);
        if (it.length) openChapter(it[0].b, it[0].c);
      }
    });
    $('btn-plan-today').addEventListener('click', function () {
      if (planMode() === 'readingjesus') {
        var rn = todayDayNumber();
        if (rn > RJ.TOTAL_DAYS) { toast('45주 통독 기간(270일차)이 지났습니다'); return; }
        if (rn < 1) { scrollToPlanDay(1); return; }       // 시작 전이거나 시작일이 일요일인 경우 → 1일차로
        if (RJ.isRestDay(new Date())) {
          // 일요일 휴식·보충일: 가장 가까운 미완료/직전·다음 일차로 스크롤
          var target = rjTargetDay(rn);
          if (target) scrollToPlanDay(target);
          if (target && target !== rn) toast('가장 가까운 ' + dayLabelText(target) + '(으)로 이동했습니다');
          return;
        }
        scrollToPlanDay(rn);
        return;
      }
      var n = todayDayNumber();
      if (n >= 1 && n <= Plan.TOTAL_DAYS) scrollToPlanDay(n);
      else toast('오늘은 통독 기간(1~365일)이 아닙니다');
    });
    $('btn-plan-reset').addEventListener('click', function () {
      var isRj = planMode() === 'readingjesus';
      var msg = isRj
        ? '오늘을 시작일로 리딩지져스 45주를 새로 시작할까요?\n(일요일은 휴식·보충일이라 오늘이 일요일이면 다가오는 월요일부터 1일차입니다.\n오늘 이전에 읽은 장의 체크는 물리지만 읽은 횟수·회독 기록은 그대로 유지됩니다)'
        : '오늘을 1일차로 새 통독 계획을 시작할까요?\n(오늘 이전에 읽은 장의 체크는 물리지만 읽은 횟수·회독 기록은 그대로 유지됩니다)';
      if (!window.confirm(msg)) return;
      var now = Date.now();
      // v1.6.7: 다시 시작 시각을 저장 — 이 시각 이후에 읽은 장만 새 계획의 완료로 체크된다 (이전 읽음 횟수 보존)
      if (isRj) { settings.rjStart = Plan.todayStr(); settings.rjResetAt = now; planChecks.rj = {}; }
      else { settings.planStart = Plan.todayStr(); settings.planResetAt = now; planChecks.plan = {}; }
      var resetSaved = savePlanChecks();
      if (!saveSettings()) resetSaved = false;
      renderPlan();
      if (resetSaved) toast(isRj ? '오늘부터 리딩지져스 45주를 다시 시작했습니다 (읽음 횟수는 그대로)' : '오늘부터 1일차로 다시 시작했습니다 (읽음 횟수는 그대로)');
      scrollToPlanDay(1);
    });

    // 검색
    $('search-form').addEventListener('submit', function (e) { e.preventDefault(); doSearch(); });
    $('search-testament').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button') : null;
      if (!btn) return;
      searchState.testament = btn.dataset.t;
      var bs = $('search-testament').querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('active', bs[i] === btn);
      searchState.book = 0;
      populateSearchBooks();
      if (searchState.q) doSearch();
    });
    $('search-book').addEventListener('change', function () {
      searchState.book = parseInt(this.value, 10) || 0;
      if (searchState.q) doSearch();
    });

    // 보관함 탭
    $('marks-tabs').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button') : null;
      if (!btn) return;
      marksTab = btn.dataset.t;
      renderMarks();
    });

    // v1.8.0: 성경 대조 토글 · 비교 역본 선택 (번역본 시트 안)
    var tcEnabled = $('tc-enabled');
    if (tcEnabled) tcEnabled.addEventListener('change', function () { setCompareEnabled(!!this.checked); });
    var tcPick = $('tc-pick');
    if (tcPick) tcPick.addEventListener('change', function () { setCompareId(this.value); });

    // 설정 시트
    $('st-close').addEventListener('click', closeSettings);
    $('settings-modal').addEventListener('click', function (e) { if (e.target === $('settings-modal')) closeSettings(); });
    $('st-fs-down').addEventListener('click', function () { setFontSizeIdx(fsIndex() - 1); });
    $('st-fs-up').addEventListener('click', function () { setFontSizeIdx(fsIndex() + 1); });
    $('st-lh').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button') : null;
      if (btn) setLineHeight(btn.dataset.lh);
    });
    $('st-theme').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button') : null;
      if (btn) setTheme(btn.dataset.theme);
    });
    $('st-rate').addEventListener('change', function () { setRate(this.value); });
    $('st-autonext').addEventListener('change', function () {
      settings.ttsAutoNext = !!this.checked;
      saveSettings();
      updateTtsBar();
    });
    $('st-tts-autoscroll').addEventListener('change', function () {
      settings.ttsAutoScroll = !!this.checked;
      var saved = saveSettings();
      if (saved) toast(settings.ttsAutoScroll ? '듣기 중 현재 절을 따라갑니다' : '듣기 중 자동 스크롤을 껐습니다');   // v1.7.7: 저장 실패 시 성공 안내 생략
    });
    $('st-as-next').addEventListener('change', function () {
      settings.autoScrollNext = !!this.checked;
      var saved = saveSettings();
      // v1.5.2: 새 장 시작 대기 중에 옵션을 끄면 대기를 풀고 이 장 맨 위에서 바로 시작한다
      if (!settings.autoScrollNext && autoScroll.active && autoScroll.waiting && autoScroll.waitKind === 'start') {
        autoScrollClearWait();
        var asBox = $('reader-scroll');
        autoScroll.pos = asBox ? asBox.scrollTop : 0;
        autoScroll.lastTs = 0;
        if (!autoScroll.paused && !autoScroll.overlayPaused) {
          cancelAnimationFrame(autoScroll.raf);
          autoScroll.raf = requestAnimationFrame(autoScrollTick);
        }
      }
      updateAutoScrollUI();
      if (saved) toast(settings.autoScrollNext ? '자동 스크롤이 장 끝에서 10초 뒤 다음 장으로 넘어갑니다' : '자동 스크롤이 장 끝에서 멈춥니다');   // v1.7.7
    });
    // 본문 글꼴 6종 (v1.5.0) — 설정 시트와 읽기 화면 빠른 글꼴 시트
    ['font-grid-settings', 'font-grid-quick'].forEach(function (gid) {
      var grid = $(gid);
      if (!grid) return;
      grid.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.font-opt') : null;
        if (btn && btn.getAttribute('data-font')) setFontFamily(btn.getAttribute('data-font'));
      });
    });
    $('btn-font-quick').addEventListener('click', openFontSheet);
    $('font-close').addEventListener('click', closeFontSheet);
    $('font-modal').addEventListener('click', function (e) { if (e.target === $('font-modal')) closeFontSheet(); });
    window.addEventListener('online', function () { applyFontFamily(); });
    $('st-voice').addEventListener('change', function () { selectVoice(this.value); });
    $('st-voice-preview').addEventListener('click', previewVoice);
    // Google Cloud AI 음성 설정 (v1.2.0)
    $('st-engine').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button') : null;
      if (btn && btn.dataset.engine) setTtsEngine(btn.dataset.engine);
    });
    $('st-google-key').addEventListener('input', function () { setGoogleApiKey(this.value); });
    $('st-google-key').addEventListener('change', function () { setGoogleApiKey(this.value); });
    $('st-google-key-toggle').addEventListener('click', toggleGoogleKeyVisible);
    $('st-google-voice').addEventListener('change', function () { setGoogleVoice(this.value); });
    $('st-google-preview').addEventListener('click', previewGoogleVoice);
    $('st-google-cache-clear').addEventListener('click', clearGoogleCache);
    $('st-google-usage-reset').addEventListener('click', resetGoogleUsageUI);
    $('st-google-retry').addEventListener('click', retryGoogleUI);
    // 무료 AI 음성 설정 (v1.3.0)
    $('st-edge-voice').addEventListener('change', function () { setEdgeVoice(this.value); });
    $('st-edge-preview').addEventListener('click', previewEdgeVoice);
    $('st-edge-cache-clear').addEventListener('click', clearGoogleCache);
    $('st-bible-import').addEventListener('click', function () { $('st-bible-file').click(); });
    $('st-bible-file').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      if (f) importBibleFile(f);
    });
    $('st-export').addEventListener('click', exportBackup);
    $('st-import').addEventListener('click', function () { $('st-backup-file').click(); });
    $('st-backup-file').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      if (f) importBackupFile(f);
    });

    // v1.6.7: 앱이 백그라운드로 가거나 닫히기 직전에 디바운스 중인 메모 초안을 바로 저장한다
    window.addEventListener('pagehide', memoDraftFlush);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        memoDraftFlush();
        ttsScrollHalt();   // v1.7.3: 화면이 숨으면 진행 중인 rAF 글라이드를 즉시 끊는다 (돌아오면 다음 진행률 알림에서 다시 켠다)
        asWakeRelease();   // v1.6.7: 숨김 때 OS 가 해제하므로 참조를 비워 두고, 다시 보일 때 재요청한다
        return;
      }
      // v1.6.7: 화면에 돌아오면 자동 스크롤이 계속 진행 중일 때만 WakeLock 을 다시 요청한다 (TTS 는 자체적으로 요청)
      if (autoScroll.active && !autoScroll.paused && !autoScroll.overlayPaused) asWakeRequest();
    });

    // 번역본 시트
    $('trans-close').addEventListener('click', closeTransModal);
    $('trans-modal').addEventListener('click', function (e) { if (e.target === $('trans-modal')) closeTransModal(); });
    $('trans-import').addEventListener('click', function () {
      closeTransModal();
      openSettings();
      $('st-bible-file').click();
    });

    // 브라우저 뒤로/앞으로 (장 이동)
    window.addEventListener('popstate', function (ev) {
      if (!KRV) return;
      // v1.6.9: 오버레이를 닫으며 그 기록 항목을 직접 되돌린 경우(popstate 한 번)는 아무것도 하지 않는다
      if (overlayBackGuard) {
        overlayBackGuard = false;
        if (anyOverlayOpen()) { overlayGuardPushed = false; pushOverlayHistory(); }   // 그 사이 다른 오버레이가 열렸으면 다시 지켜 준다
        return;
      }
      // v1.6.7: 시트·설정·글꼴·번역본 오버레이가 열려 있으면 뒤로 가기는 먼저 그 오버레이만 닫는다 (뒤의 장이 바뀌지 않게).
      //          방금 pop 으로 되돌아간 히스토리 항목을 지금 장으로 다시 push 해 두어 다음 뒤로 가기는 정상 동작한다.
      // v1.6.9: 최초 진입에서 kbOverlay 보호 항목을 쌓아 두었다면, 그 뒤로 가기는 오버레이만 닫고 보호 항목을 다시 쌓지 않는다
      //         (앱 기록이 하나뿐인 기준 상태로 돌아가 다음 뒤로 가기는 정상적으로 앱을 벗어난다). 여러 겹이면 남은 오버레이를 위해 다시 쌓는다.
      // v1.7.7: closeTopOverlay() 안의 releaseOverlayHistory() 가 overlayGuardPushed 를 먼저 false 로 바꾸므로
      //          닫기 전에 보호 항목(kbOverlay) 사용 여부를 확보해 둔다 — 뒤로 가기 한 번이 헛도는 문제 수정.
      //          popstate 로 닫을 때는 releaseOverlayHistory() 가 history.back() 을 또 부르지 않게 overlayClosingFromPopstate 로 표시한다.
      var hadGuard = overlayGuardPushed;
      var closedOverlay = false;
      if (anyOverlayOpen()) {
        overlayClosingFromPopstate = true;
        try { closedOverlay = closeTopOverlay(); } catch (e) { closedOverlay = false; }
        overlayClosingFromPopstate = false;
      }
      if (closedOverlay) {
        overlayGuardPushed = false;
        try {
          if (window.history && history.pushState) {
            if (anyOverlayOpen()) {
              history.pushState({ b: current.b, c: current.c, kbOverlay: true }, '', '#' + current.b + '-' + current.c);
              overlayGuardPushed = true;
            } else if (!hadGuard) {
              history.pushState({ b: current.b, c: current.c }, '', '#' + current.b + '-' + current.c);
            }
          }
        } catch (e) {}
        return;
      }
      appHistoryDepth = Math.max(0, appHistoryDepth - 1);
      var st = ev.state;
      var b = st && st.b, c = st && st.c;
      if (!b) {
        var m = /^#(\d{1,2})-(\d{1,3})$/.exec(location.hash || '');
        if (m) { b = +m[1]; c = +m[2]; }
      }
      if (b && c) {
        if (activeView !== 'reader') showView('reader');
        openChapter(b, c, { push: false });
      }
    });
  }

  function copyText(text) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast('본문을 복사했습니다');
      } catch (e) { toast('복사하지 못했습니다'); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('본문을 복사했습니다'); }, fallback);
    } else fallback();
  }

  // ══════════════════════════════════════════════════════════════════
  // 시작
  // ══════════════════════════════════════════════════════════════════
  function hashPos() {
    if (!KRV) return null;
    var m = /^#(\d{1,2})-(\d{1,3})$/.exec(location.hash || '');
    if (!m) return null;
    var b = +m[1], c = +m[2];
    if (b >= 1 && b <= 66 && c >= 1 && c <= canonicalCount(b)) return { b: b, c: c };
    return null;
  }

  // v1.7.9: 다른 탭이 저장소(읽음·표시·설정·통독표·번역본 목록)를 바꿨을 때 캐시를 다시 읽어 화면을 맞춘다
  function handleExternalStorageChange(ev) {
    var key = ev && typeof ev.key === 'string' ? ev.key : null;
    var K = Store.KEYS;
    try {
      if (!key || key === K.marks) {
        marksMap = Store.load(K.marks, {}) || {};
        if (activeView === 'reader') renderReader({ keepScroll: true });
        else if (activeView === 'marks') renderMarks();
      }
      if (!key || key === K.settings) {
        var extSettings = loadSettings();
        Object.keys(settings).forEach(function (k) { delete settings[k]; });
        Object.keys(extSettings).forEach(function (k) { settings[k] = extSettings[k]; });
        applyAppearance();
        syncSettingsUI();
        updateAppbar();
        renderCompareMenu();
        if (key) {
          if (activeView === 'reader') renderReader({ keepScroll: true });
          else if (activeView === 'plan') renderPlan();
        }
      }
      if (!key || key === PLAN_CHECKS_KEY) {
        planChecks = loadPlanChecks();
        if (activeView === 'plan') renderPlan();
      }
      if (!key || key === K.customMeta) {
        customMeta = Store.load(K.customMeta, []) || [];
        if (!Array.isArray(customMeta)) customMeta = [];
        renderCustomList();
        renderCompareMenu();
      }
      if (!key || key === K.read) {
        refreshAfterReadChange();
        if (activeView === 'reader') updateFooter();
      }
    } catch (e) {}
  }

  function boot() {
    // v1.7.9: 기기 저장소(localStorage)를 쓸 수 없어 메모리로만 동작하는 환경이면 한 번 분명히 경고한다
    if (typeof Store.isPersistent === 'function' && !Store.isPersistent()) {
      toast('이 브라우저에서는 기기에 저장할 수 없어 앱을 닫으면 읽음·설정이 사라집니다', 5200);
    }
    // v1.7.9: 다른 탭의 저장소 변경 구독 — 읽음은 store.js 가 캐시를 비우고, 나머지 화면 상태는 여기서 다시 읽는다
    if (typeof Store.onStorageChange === 'function') Store.onStorageChange(handleExternalStorageChange);
    renderFontGrid($('font-grid-settings'));
    renderFontGrid($('font-grid-quick'));
    applyAppearance();
    document.body.classList.add('reading-view');
    TTS.setRate(settings.ttsRate);
    TTS.setVoice(settings.ttsVoice);
    TTS.setEngine(settings.ttsEngine);
    TTS.setApiKey(settings.ttsApiKey);
    TTS.setGoogleVoice(settings.ttsGoogleVoice);
    TTS.setEdgeVoice(settings.ttsEdgeVoice);
    initTts();
    bindTtsScrollYield();
    bindEvents();
    updateGlobalProgress();

    var loadingSub = $('loading-sub');
    fetch('data/krv.json', { cache: 'force-cache' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || !Array.isArray(data.books) || data.books.length !== 66) throw new Error('본문 데이터 형식이 올바르지 않습니다.');
      KRV = data;
      KRV.books.forEach(function (b) {
        b.testament = b.id <= 39 ? 'OT' : 'NT';
        for (var c = 1; c <= b.chapters.length; c++) canonicalChapters.push({ b: b.id, c: c });
        if (b.id <= 39) totals.ot += b.chapters.length; else totals.nt += b.chapters.length;
      });
      totals.all = totals.ot + totals.nt;
      planDays = Plan.build(KRV.books);
      rjDays = RJ.build(KRV.books);   // v1.6.0: 리딩지져스 45주 (270일차)

      // 저장된 맞춤 번역본이 있으면 먼저 불러옴
      var ready;
      if (settings.translation === 'custom' && settings.activeCustomId && customMeta.some(function (m) { return m.id === settings.activeCustomId; })) {
        ready = loadCustom(settings.activeCustomId).catch(function () {
          settings.translation = 'krv'; settings.activeCustomId = null; saveSettings();
        });
      } else {
        if (settings.translation === 'custom') { settings.translation = 'krv'; saveSettings(); }
        ready = Promise.resolve();
      }

      return ready.then(function () {
        // v1.8.0: 저장된 대조 설정을 지금 보유 역본 · 주 역본에 맞춘다
        var cmpBoot = reconcileCompareSettings();
        if (cmpBoot.changed) saveSettings();
        var start = hashPos() || settings.lastPos || { b: 1, c: 1 };
        current = { b: clamp(+start.b || 1, 1, 66), c: 1 };
        current.c = clamp(+start.c || 1, 1, canonicalCount(current.b));
        activeView = 'reader';
        renderReader({ keepScroll: false });
        updateGlobalProgress();
        // v1.5.6: 첫 화면도 history 상태({ b, c })로 replaceState 해 둔다 —
        //          다음 장으로 간 뒤 브라우저/안드로이드 뒤로가기를 누르면 popstate 가 첫 장 상태를 받아 돌아올 수 있다
        appHistoryDepth = 0;
        try {
          if (window.history && history.replaceState) history.replaceState({ b: current.b, c: current.c }, '', '#' + current.b + '-' + current.c);
        } catch (e) {}
        var loading = $('loading');
        loading.classList.add('hide');
        setTimeout(function () { loading.style.display = 'none'; }, 350);

        // 서비스 워커 등록 (PWA 오프라인)
        if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
          navigator.serviceWorker.register('./sw.js').catch(function (err) { console.warn('SW 등록 실패', err); });
        }
      });
    }).catch(function (err) {
      console.error(err);
      if (loadingSub) loadingSub.textContent = '성경 본문을 불러오지 못했습니다: ' + (err && err.message ? err.message : err) + '\n인터넷 연결을 확인한 뒤 새로고침해 주세요.';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
