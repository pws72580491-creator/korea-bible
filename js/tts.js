/* 소리 내어 읽기 — Web Speech API(TTS) + 화면 켜짐 유지(WakeLock) */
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

  function emit() {
    if (handlers.onState) { try { handlers.onState(); } catch (e) {} }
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
  function pickVoice() {
    try {
      var voices = synth.getVoices() || [];
      var ko = voices.filter(function (v) { return /^ko([-_]|$)/i.test(v.lang || ''); });
      if (!ko.length) return null;
      // 한국어 음성 중 기본 음질(로컬 서비스)을 우선
      var local = ko.filter(function (v) { return v.localService; });
      var pool = local.length ? local : ko;
      var kr = pool.filter(function (v) { return /ko[-_]KR/i.test(v.lang); });
      return (kr.length ? kr : pool)[0] || null;
    } catch (e) { return null; }
  }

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
      var u = new root.SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR';
      var v = pickVoice();
      if (v) u.voice = v;
      u.rate = Math.max(0.5, Math.min(2, rate));
      u.pitch = 1;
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
    if (opts.rate) rate = opts.rate;
    acquireWake();
    gen++;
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

  function current() { return { index: idx, item: items[idx] || null, total: items.length }; }

  function init(h) {
    handlers = h || {};
    if (supported) {
      try { synth.getVoices(); } catch (e) {}
      try { synth.addEventListener('voiceschanged', function () { /* pickVoice 가 매번 조회 */ }); } catch (e) {}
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
    items: function () { return items; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
