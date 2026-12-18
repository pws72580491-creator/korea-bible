/* 소리 내어 읽기 — Web Speech API(TTS) + 화면 켜짐 유지(WakeLock) + 한국어 음성(목소리) 선택
   신구약 성경읽기 v1.1.0 */
(function (root) {
  'use strict';

  var synth = root.speechSynthesis || null;
  var supported = !!(synth && typeof root.SpeechSynthesisUtterance !== 'undefined');

  var items = [];       // [{ v: 절번호, text: '…' }]
  var idx = -1;         // 현재 절 인덱스
  var gen = 0;          // 취소 세대 — 이전 콜백 무시용
  var playing = false;
  var paused = false;
  var rate = 1.0;
  var errStreak = 0;
  var wakelock = null;
  var handlers = {};

  // ── 음성(목소리) 목록 ───────────────────────────────────────────────
  var voices = [];            // 기기에 설치된 한국어 음성 (선호 순 정렬)
  var selectedVoiceURI = '';  // 사용자가 고른 voiceURI ('' = 자동 선택)
  var voicesAttached = false;
  var previewUtter = null;
  var PREVIEW_TEXT = '여호와는 나의 목자시니 내가 부족함이 없으리로다';

  function emit() {
    if (handlers.onState) { try { handlers.onState(); } catch (e) {} }
  }
  function emitVoices() {
    if (handlers.onVoices) {
      try { handlers.onVoices(voices.slice()); } catch (e) {}
    }
  }

  // ── WakeLock ────────────────────────────────────────────────────────
  function acquireWake() {
    try {
      if (root.navigator && root.navigator.wakeLock && !wakelock) {
        root.navigator.wakeLock.request('screen').then(function (lock) {
          wakelock = lock;
          try {
            lock.addEventListener('release', function () { if (wakelock === lock) wakelock = null; });
          } catch (e) {}
        }).catch(function () { /* 배터리 절약 모드 등에서는 거부될 수 있음 */ });
      }
    } catch (e) {}
  }
  function releaseWake() {
    try { if (wakelock) wakelock.release(); } catch (e) {}
    wakelock = null;
  }
  try {
    if (root.document && root.document.addEventListener) {
      root.document.addEventListener('visibilitychange', function () {
        if (root.document.visibilityState === 'visible' && playing && !paused && !wakelock) acquireWake();
      });
    }
  } catch (e) {}

  // ── 음성 고르기 ──────────────────────────────────────────────────────
  function isKorean(v) { return !!(v && /^ko([-_]|$)/i.test(v.lang || '')); }
  function voiceKey(v) { return v ? String(v.voiceURI || v.name || '') : ''; }

  // 고음질·한국어(KR)·기기 내장 음성을 앞쪽으로 정렬
  function voiceScore(v) {
    var s = 0;
    var name = String(v.name || '');
    if (/ko[-_]KR/i.test(v.lang || '')) s += 4;
    if (/natural|premium|neural|enhanced|고품질|고음질|향상|프리미엄/i.test(name)) s += 3;
    if (/google/i.test(name)) s += 2;
    if (v.localService) s += 1;
    return s;
  }

  function refreshVoices() {
    if (!supported) { voices = []; return voices; }
    try {
      var all = synth.getVoices() || [];
      var ko = [];
      for (var i = 0; i < all.length; i++) if (isKorean(all[i])) ko.push(all[i]);
      ko.sort(function (a, b) {
        var d = voiceScore(b) - voiceScore(a);
        if (d) return d;
        return String(a.name || '').localeCompare(String(b.name || ''));
      });
      voices = ko;
    } catch (e) { voices = []; }
    return voices;
  }

  function getVoices() {
    if (!voices.length) refreshVoices();
    return voices.slice();
  }

  function onVoicesChanged() {
    refreshVoices();
    emitVoices();
  }

  function bindVoices() {
    if (!supported || voicesAttached) return;
    voicesAttached = true;
    try {
      if (synth.addEventListener) synth.addEventListener('voiceschanged', onVoicesChanged);
      else if ('onvoiceschanged' in synth) synth.onvoiceschanged = onVoicesChanged;
    } catch (e) {}
  }

  function findVoiceByURI(uri) {
    if (!uri || !supported) return null;
    try {
      var all = synth.getVoices() || [];
      for (var i = 0; i < all.length; i++) if (voiceKey(all[i]) === uri) return all[i];
    } catch (e) {}
    return null;
  }

  // 자동 선택: 사용자가 고른 음성이 있으면 그것, 없으면 한국어 음성 중 고음질 우선
  function pickVoice(uri) {
    try {
      var chosen = findVoiceByURI(uri || selectedVoiceURI);
      if (chosen) return chosen;
      var ko = refreshVoices();
      return ko[0] || null;
    } catch (e) { return null; }
  }

  function makeUtterance(text, voiceUri, useRate) {
    var u = new root.SpeechSynthesisUtterance(text);
    var v = pickVoice(voiceUri);
    if (v) u.voice = v;
    u.lang = (v && v.lang) || 'ko-KR';
    u.rate = Math.max(0.5, Math.min(2, useRate != null ? useRate : rate));
    u.pitch = 1;
    return u;
  }

  // ── 본문 읽기 ────────────────────────────────────────────────────────
  function speakFrom(i) {
    if (!playing || paused) return;
    if (i >= items.length) {
      playing = false; paused = false; idx = -1;
      releaseWake();
      emit();
      if (handlers.onEnd) { try { handlers.onEnd(); } catch (e) {} }
      return;
    }
    idx = i;
    var myGen = gen;
    var text = items[i].text;
    try {
      var u = makeUtterance(text, selectedVoiceURI, rate);
      u.onstart = function () {
        if (myGen !== gen) return;
        errStreak = 0;
        emit();
        if (handlers.onVerse) { try { handlers.onVerse(i, items[i]); } catch (e) {} }
      };
      u.onend = function () {
        if (myGen !== gen || !playing || paused) return;
        speakFrom(i + 1);
      };
      u.onerror = function (ev) {
        if (myGen !== gen || !playing || paused) return;
        var err = ev && ev.error ? ev.error : 'error';
        if (err === 'interrupted' || err === 'canceled') return;
        errStreak++;
        if (handlers.onError) { try { handlers.onError(err); } catch (e) {} }
        if (errStreak >= 5) {
          stop();
          return;
        }
        // 이 절은 건너뛰고 다음 절 시도
        var nextGen = ++gen;
        setTimeout(function () { if (nextGen === gen && playing && !paused) speakFrom(i + 1); }, 200);
      };
      synth.speak(u);
      emit();
    } catch (e) {
      stop();
      if (handlers.onError) { try { handlers.onError(String(e && e.message || e)); } catch (e2) {} }
    }
  }

  function start(list, startIndex, opts) {
    if (!supported) return false;
    opts = opts || {};
    stopSilent();
    items = (list || []).filter(function (x) { return x && String(x.text || '').trim(); });
    if (!items.length) return false;
    idx = Math.max(0, Math.min(items.length - 1, startIndex || 0));
    playing = true; paused = false; errStreak = 0;
    if (opts.rate) rate = Math.max(0.5, Math.min(2, opts.rate));
    acquireWake();
    gen++;
    previewUtter = null;
    try { synth.cancel(); } catch (e) {}
    // cancel 직후 일부 브라우저에서 바로 speak 가 무시되는 문제 회피용 짧은 지연
    var myGen = gen;
    setTimeout(function () {
      if (myGen === gen && playing && !paused) speakFrom(idx);
    }, 60);
    emit();
    return true;
  }

  function stopSilent() {
    gen++;
    previewUtter = null;
    try { if (synth) synth.cancel(); } catch (e) {}
    playing = false; paused = false; idx = -1;
  }

  function stop() {
    stopSilent();
    releaseWake();
    emit();
  }

  function pause() {
    if (!playing || paused) return;
    paused = true;
    gen++;
    previewUtter = null;
    try { synth.cancel(); } catch (e) {}
    releaseWake();
    emit();
  }

  function resume() {
    if (!playing || !paused) return;
    paused = false;
    acquireWake();
    gen++;
    var myGen = gen;
    var at = idx;
    setTimeout(function () { if (myGen === gen && playing && !paused) speakFrom(at); }, 60);
    emit();
  }

  function toggle() {
    if (!playing) return;
    if (paused) resume(); else pause();
  }

  function setRate(r) {
    r = Math.round(Number(r) * 10) / 10;
    if (!(r >= 0.5 && r <= 2)) return;
    var changed = r !== rate;
    rate = r;
    if (changed && playing && !paused) {
      // 듣는 중 배속을 바꾸면 현재 절부터 새 배속으로 다시 읽는다
      gen++;
      var myGen = gen, at = idx;
      try { synth.cancel(); } catch (e) {}
      setTimeout(function () { if (myGen === gen && playing && !paused) speakFrom(at); }, 60);
    }
    emit();
  }

  // ── 음성 미리 듣기 ───────────────────────────────────────────────────
  function preview(voiceUri, previewRate) {
    if (!supported) return false;
    try {
      if (playing && !paused) pause();   // 본문 듣기 중이면 잠시 멈추고 미리 듣기
      previewUtter = null;
      try { synth.cancel(); } catch (e) {}
      var u = makeUtterance(PREVIEW_TEXT, voiceUri || selectedVoiceURI, previewRate != null ? previewRate : 1.0);
      previewUtter = u;
      u.onstart = function () { errStreak = 0; };
      u.onend = function () { if (previewUtter === u) previewUtter = null; };
      u.onerror = function () { if (previewUtter === u) previewUtter = null; };
      setTimeout(function () {
        if (previewUtter !== u) return;
        try { synth.speak(u); } catch (e) { previewUtter = null; }
      }, 60);
      return true;
    } catch (e) { return false; }
  }

  function current() { return { index: idx, item: items[idx] || null, total: items.length }; }

  function init(h) {
    handlers = h || {};
    if (supported) {
      bindVoices();
      refreshVoices();
      if (voices.length) emitVoices();
    }
  }

  root.BTTS = {
    isSupported: function () { return supported; },
    init: init,
    start: start,
    stop: stop,
    pause: pause,
    resume: resume,
    toggle: toggle,
    setRate: setRate,
    current: current,
    getRate: function () { return rate; },
    isPlaying: function () { return playing; },
    isPaused: function () { return paused; },
    items: function () { return items; },
    // 음성(목소리) 선택
    getVoices: getVoices,
    refreshVoices: refreshVoices,
    setVoice: function (uri) { selectedVoiceURI = uri ? String(uri) : ''; },
    getVoice: function () { return selectedVoiceURI; },
    preview: preview
  };
})(typeof window !== 'undefined' ? window : globalThis);
