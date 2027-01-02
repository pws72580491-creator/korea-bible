/* 소리 내어 읽기 — 기기 내장 Web Speech API(TTS) + 무료 AI 음성(Edge TTS 중계 Worker) + Google Cloud Text-to-Speech API + WakeLock
   - 음성 엔진: 'device' (기기 내장 · 오프라인) / 'edge' (무료 AI 음성 · 카드·API 키 불필요 · 온라인) / 'google' (Google Cloud AI 음성 · 온라인)
   - AI 음성(edge·google) 모드: 절 단위 합성(MP3) → IndexedDB 캐시(LRU 300절) → Audio 재생, 다음 절 1개 선요청(prefetch)
   - v1.3.1: 절이 시작될 때마다 이어 듣기 위치(BStore.setTtsResume → localStorage kb.ttsResume.v1)를 저장
   - v1.5.3: Google Cloud TTS 월간 안전 상한 카운터(localStorage kb_google_tts_usage) · 상한 도달/할당량·인증·결제·서버·네트워크 오류 시 무료 AI 음성(bible-tts) 자동 전환
   - v1.5.4: 백그라운드·외부 일시정지 상태 동기화 — audio.onpause/onplay 외부 일시정지·재개 감지, visibilitychange 복귀 시 상태 보정, resume 시 종료된 절 처리
   - v1.5.6: (1) AI 음성 배속 이중 적용 제거 — 합성은 항상 1.0 배속(SYNTH_RATE)으로 요청하고 재생은 audio.playbackRate 로만 조절, 캐시 키에서 배속 제거(배속을 바꿔도 같은 캐시를 재사용하고 즉시 반영)
             (2) 캐시 키에 번역본(chapterVer) 포함 — 개역한글 ↔ 내 번역본 전환 시 옛 번역본 음성 재사용 방지 (키 형식 'g|<번역본>|책:장:절|목소리' · 'e|<번역본>|책:장:절|목소리')
             (3) Google TTS 자동 전환 구분 — 월 안전 상한('limit')과 인증·결제·할당량 오류(401·402·403·429, 'error')만 이번 달 지속(localStorage 저장),
                 네트워크·5xx 같은 일시적 오류는 이번 듣기에서만 무료 AI 음성으로 우회(저장 안 함)하고 다음 듣기 때 Google 재시도. retryGoogle() 로 지속 우회만 해제(글자 수 유지)
             (4) 이번 듣기에서 실제 재생을 시작한 절 수(played/total)를 onEnd(stats) 로 전달 — 장 전체를 재생해야 자동 읽음 +1 (v1.6.1: 100% 기준으로 상향 · 마지막 절만 들은 경우 제외)
   - v1.5.7: (1) AI 음성 캐시 키(gKey·eKey) 끝에 절 본문 텍스트 해시(textHash, djb2) 추가 — 같은 번역본 id 라도 본문이 바뀌면 옛 캐시 음성을 재사용하지 않음
             (2) 재생 배속을 audio.playbackRate 와 함께 audio.defaultPlaybackRate 에도 설정 — 모바일 브라우저가 재생 시작·로드 때 배속을 1.0 으로 되돌리는 문제 방지
             (3) setApiKey() 로 Google API 키가 바뀌면 인증·결제·할당량 오류('error') 우회와 세션 우회를 자동 해제해 새 키로 다시 시도 — 이번 달 글자 수(chars)와 월 안전 상한('limit') 우회는 유지
   - v1.5.8: (1) 받는 중인 선요청(prefetch)을 일시정지 중에도 보관 — 일시정지 후 바로 재개해도 같은 절을 두 번 요청하지 않음(Google TTS 글자 수 이중 차감 방지), 일시정지 중 실패한 요청은 비움
             (2) resume() 에서 미리 듣기(preview) 오디오를 먼저 멈추고(겹침 방지), 일시정지 전 요청의 콜백은 gen++ 로 무시해 같은 절이 두 번 시작되지 않음
   - v1.5.9: 버전 표기 1.5.9 (음성 기능 변경 없음)
   - v1.6.0: 버전 표기 1.6.0 (음성 기능 변경 없음 — 리딩지져스 45주 통독표만 추가)
   - v1.6.1: 자동 읽음 기준을 100%로 상향 (READ_MIN_RATIO 1.0 · playedCount >= total),
             이어 듣기로 나눠 들어도 합산하도록 장별 실제 재생 절을 localStorage kb.ttsPlayed.v1 에 누적(BStore.ttsPlayedGet/Add/Clear, 번역본 ver 안전장치)
   - v1.6.2: 버전 표기 1.6.2 (음성 기능 변경 없음 — 상단 스피커 대신 왼쪽 아래 「자동 읽기」 플로팅 버튼 #tts-fab)
   - v1.6.3: 음성 중단 원인 전부 수정 + 백그라운드 보강 (감사 B1~B10)
             B1 fetch 타임아웃·AbortController (Google 9초 · 무료 AI 음성 22초, fetch + 본문 파싱까지) → 시간 초과 err.code='timeout', stop()/절 이동 시 즉시 중단(err.code='aborted')
             B2 일시 오류 재시도 (Google 1회 600ms 후 우회 · 무료 AI 음성 2회 0.8s/2.2s 후 안내) — 일시정지 중 실패한 요청은 재시도하지 않고 버림(v1.5.8 유지)
             B3 절마다 new Audio() 대신 단일 <audio> 재사용 + ObjectURL 은 새 소스를 넣은 뒤 해제 + MediaSession(제목·앨범·아트워크·재생 상태·play/pause/stop/이전·다음 절)
             B4 잘린 응답(JSON 파싱 실패)·손상 base64·빈 audioContent·HTTP 400/404 는 이번 듣기만 무료 AI 음성으로 우회 (깨진 응답 하나로 Google 영구 차단하지 않음)
             B5 play() AbortError 는 사용자 일시정지와 구분해 1회 재시도, 그래도 거부되면 실제 일시정지 상태로 표시
             B6 재생 오류(onerror) 난 캐시 음성은 BStore.ttsDel 로 삭제하고 같은 절을 한 번 새로 받아 재시도
             B7 미리 듣기 실패는 'preview-' 접두사 오류로 알리고 본문 듣기 위치(ttsPos)를 지우지 않으며, 미리 듣기 때문에 멈춘 본문 듣기를 이어 준다
             B8 keepSessionFallback: 장 자동 넘김(start 재호출)은 이번 듣기의 일시 우회를 유지 (수동 듣기·API 키 변경만 해제)
             B9 Google 글자 수 사용량은 유효한 audioContent 를 받은 뒤에만 기록
             B10 visibilitychange 복귀 워치독 — '듣는 중'인데 오디오·요청이 멈춰 있으면 현재 절부터 복구, 외부 일시정지는 paused 로 정확히 표시하고 자동으로 빼앗지 않음
             + 2~3절(최대 3절) 미리 받기(순차) · Google 선요청 실패 시 경계를 기다리지 않고 바로 우회로 이어 받기
   - v1.6.4: 음성 진행률 콜백 onProgress(ratio 0~1, { index, item, currentTime, duration, engine })
             · AI 음성(edge·google): 단일 <audio> 의 timeupdate + 재생 중 120ms 진행률 타이머(일시정지·정지·종료·오류·절 전환 시 즉시 중단, duration 이 유한하고 0보다 클 때만)
             · 기기 내장 음성: utter.onboundary(charIndex/글자수) 또는 200ms 추정 타이머(글자수 ÷ (5.5자/초 × 배속))
   - v1.6.7: 외부 검수 13건 중 음성 관련 수정
             (1) Google 400 응답 본문에 API_KEY_INVALID / "API key not valid" 가 있으면 일시 오류(무료 AI 음성 우회)가 아니라
                 키 오류('google-key')로 알리고 "Google API 키를 확인해 주세요" 로 안내
             (2) 미리 듣기가 멈춰 둔 본문 듣기를 되살릴 때는 previewPausedMain === true 일 때만(사용자가 이미 직접 일시정지한 경우는 건드리지 않음)
             (3) 기기 내장 음성이 5회 연속 오류로 정지할 때 조용히 멈추지 않고 'device-stopped' 오류로 알림
             (4) loadAudioSafe — 실제로 요청한 엔진·목소리의 캐시 키와 응답 키가 일치할 때만 BStore.ttsPut (Google 실패 → 무료 AI 음성 우회 경쟁 시 잘못된 키 캐시 방지)
             (5) ko-KR-Wavenet-B 성별 표기 남성 → 여성 (Google Cloud 공식 목소리 목록 FEMALE)
   - v1.7.7: (1) 정지·일시정지 직전에 요청한 WakeLock 이 늦게 도착해도 즉시 해제하고 wakelock 에 저장하지 않는다(세대 토큰 wakeSeq)
             (2) 무료 AI 음성 재생 실패 안내 문구의 중복 단어 오타 제거 ('무료 AI 음성을 재생하지 못했습니다 · 다시 시도해 주세요')
   - v1.7.8: 버전 표기 1.7.8 (음성 기능 변경 없음)
   - v1.7.9: (1) seekVerse() 에서 abortAllRequests() 직후 clearPrefetch() 로 중단된 선요청 약속을 버리고,
               cloudPlayFrom() 에서도 재사용한 선요청 약속이 aborted 이면 같은 절을 새로 요청해 조용히 멈추는 것을 막는다(이중 방어)
             (2) 미리 듣기 정상 종료 시(previewSucceeded) 미리 듣기 때문에 멈춰 둔 본문 듣기(previewPausedMain)를 resume() 으로 이어 준다 — 연속 미리 듣기에서는 이미 true 인 플래그를 유지
             (3) Google Cloud TTS 요청을 ?key= URL 쿼리 대신 X-Goog-Api-Key HTTP 헤더로 전송 (키가 주소·로그에 남지 않음)
   - v1.8.2: 버전 표기 1.8.2 (음성 기능 변경 없음 — 보관함 메모 날짜 표시)
   - v1.8.1: 버전 표기 1.8.1 (음성 기능 변경 없음 — 대조 화면 스타일만 다듬음)
   - v1.8.0: 버전 표기 1.8.0 (음성 기능 변경 없음 — TTS 는 주 역본만 읽으므로 성경 대조 비교 본문은 읽지 않는다)
   - v1.7.10: 버전 표기 1.7.10 (음성 기능 변경 없음)
   신구약 성경읽기 v1.8.2 */
(function (root) {
  'use strict';

  var synth = root.speechSynthesis || null;
  var deviceSupported = !!(synth && typeof root.SpeechSynthesisUtterance !== 'undefined');
  var cloudSupported = !!(typeof root.fetch === 'function' && typeof root.Audio !== 'undefined');
  var googleSupported = cloudSupported;
  var edgeSupported = cloudSupported;

  var items = [];       // [{ v: 절번호, text: '…' }]
  var idx = -1;         // 현재 절 인덱스
  var gen = 0;          // 취소 세대 — 이전 콜백 무시용
  var playing = false;
  var paused = false;
  var rate = 1.0;
  var errStreak = 0;
  var wakelock = null;
  var wakeSeq = 0;      // v1.7.7: WakeLock 요청 세대 — 늦게 도착한 lock 이 정지·일시정지 뒤에 남지 않게 확인용
  var handlers = {};

  // ── 음성 엔진 설정 ──────────────────────────────────────────────────
  var engine = 'device';           // 'device' | 'edge' | 'google'
  var apiKey = '';                 // Google Cloud API 키 (localStorage에만 저장, 여기서만 사용)
  var googleVoice = 'ko-KR-Neural2-A';
  var GOOGLE_TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize';
  var GOOGLE_VOICES = [
    { name: 'ko-KR-Neural2-A', label: 'ko-KR-Neural2-A · 여성 · 차분한 낭독' },
    { name: 'ko-KR-Neural2-B', label: 'ko-KR-Neural2-B · 여성 · 밝은 톤' },
    { name: 'ko-KR-Neural2-C', label: 'ko-KR-Neural2-C · 남성 · 차분한 낭독' },
    { name: 'ko-KR-Wavenet-A', label: 'ko-KR-Wavenet-A · 여성 · 자연스러운 낭독' },
    { name: 'ko-KR-Wavenet-B', label: 'ko-KR-Wavenet-B · 여성 · 차분한 톤' },
    { name: 'ko-KR-Wavenet-C', label: 'ko-KR-Wavenet-C · 남성 · 밝은 톤' },
    { name: 'ko-KR-Wavenet-D', label: 'ko-KR-Wavenet-D · 남성 · 깊은 톤' }
  ];

  // ── 무료 AI 음성 (v1.3.0) — Cloudflare Worker(bible-tts) 경유 Edge ReadAloud TTS ──
  var EDGE_TTS_URL = 'https://bible-tts.pws72580491.workers.dev/tts';
  var EDGE_DEFAULT_VOICE = 'ko-KR-SunHiNeural';
  var EDGE_VOICES = [
    { name: 'ko-KR-SunHiNeural', label: '선희 · 여성 차분한 낭독' },
    { name: 'ko-KR-InJoonNeural', label: '인준 · 남성 차분한 낭독' },
    { name: 'ko-KR-HyunsuMultilingualNeural', label: '현수 · 남성 다국어 낭독' }
  ];
  var edgeVoice = EDGE_DEFAULT_VOICE;

  // ── Google Cloud TTS 월간 안전 상한 · 자동 전환 (v1.5.3) ─────────────
  // 실제 Google TTS API 를 호출할 때만 보낸 글자 수를 월별(YYYY-MM)로 기록하고,
  // 무료 한도의 88~90% 안전 상한에 도달하거나 할당량/인증/결제/서버/네트워크 오류가 나면
  // 재생을 멈추지 않고 무료 AI 음성(bible-tts)으로 즉시 우회해 같은 절부터 이어서 재생한다.
  var GOOGLE_USAGE_KEY = 'kb_google_tts_usage';
  var GOOGLE_SAFE_CAPS = { neural: 900000, wavenet: 3500000 };  // Neural2/Chirp/Studio 90% · WaveNet/Standard 87.5%
  var googleFallback = false;        // 이번 달 동안 지속되는 Google 우회 상태 (localStorage에 저장)
  var googleFallbackReason = '';     // 'limit' (월 안전 상한) | 'error' (인증·결제·할당량 오류 401·402·403·429)
  var googleSessionFallback = false; // v1.5.6: 이번 듣기에서만 쓰는 임시 우회 (네트워크·5xx 등 일시적 오류 — 저장하지 않음)
  var googleSessionReason = '';      // 'transient'
  var fallbackNoticeShown = false;   // 자동 전환 안내를 이미 보여 줬는지 (같은 세션에서 반복 방지)
  var lastUsageMonth = '';
  var googleUsageStaleMonth = false; // 저장된 기록의 달이 지난달 이하이면 true (이번 달 새 기준으로 초기화)

  function googleMonthStr(d) {
    d = d || new Date();
    var m = d.getMonth() + 1;
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : String(m));
  }
  function blankGoogleUsage() {
    return { month: googleMonthStr(), chars: { neural: 0, wavenet: 0 }, fallback: false, fallbackReason: '' };
  }
  function googleVoiceFamily(name) {
    var n = String(name || googleVoice || '');
    if (/wavenet|standard/i.test(n)) return 'wavenet';
    return 'neural';   // Neural2 · Chirp · Studio (그 밖의 이름은 더 엄격한 쪽으로)
  }
  function googleCapFor(family) {
    return family === 'wavenet' ? GOOGLE_SAFE_CAPS.wavenet : GOOGLE_SAFE_CAPS.neural;
  }
  function loadGoogleUsage() {
    var rec = null;
    try {
      if (root.BStore && typeof root.BStore.googleUsageLoad === 'function') rec = root.BStore.googleUsageLoad();
      else if (root.localStorage) rec = JSON.parse(root.localStorage.getItem(GOOGLE_USAGE_KEY) || 'null');
    } catch (e) { rec = null; }
    var month = googleMonthStr();
    var rawMonth = (rec && typeof rec === 'object' && rec.month) ? String(rec.month) : '';
    googleUsageStaleMonth = !!(rawMonth && rawMonth !== month);
    if (!rec || typeof rec !== 'object' || rec.month !== month) return blankGoogleUsage();
    var out = blankGoogleUsage();
    var ch = (rec.chars && typeof rec.chars === 'object') ? rec.chars : {};
    var n1 = Math.floor(Number(ch.neural)), n2 = Math.floor(Number(ch.wavenet));
    out.chars.neural = (n1 > 0 && isFinite(n1)) ? n1 : 0;
    out.chars.wavenet = (n2 > 0 && isFinite(n2)) ? n2 : 0;
    out.fallback = rec.fallback === true;
    out.fallbackReason = out.fallback ? (rec.fallbackReason === 'error' ? 'error' : 'limit') : '';
    return out;
  }
  function saveGoogleUsage(rec) {
    try {
      if (root.BStore && typeof root.BStore.googleUsageSave === 'function') root.BStore.googleUsageSave(rec);
      else if (root.localStorage) root.localStorage.setItem(GOOGLE_USAGE_KEY, JSON.stringify(rec));
    } catch (e) {}
    return rec;
  }
  // 저장된 이번 달 상태를 세션 플래그에 반영한다 (달이 바뀌면 자동으로 새 달 기준으로 초기화)
  function syncGoogleFallback() {
    var rec = loadGoogleUsage();
    if (googleUsageStaleMonth) {
      // 달(YYYY-MM)이 바뀌었거나 지난 달 기록만 남아 있으면 사용량·자동 전환 상태를 새 달 기준으로 초기화한다
      lastUsageMonth = rec.month;
      googleFallback = false;
      googleFallbackReason = '';
      fallbackNoticeShown = false;
      return;
    }
    if (rec.month !== lastUsageMonth) {
      lastUsageMonth = rec.month;
      fallbackNoticeShown = false;
    }
    if (rec.fallback) {
      googleFallback = true;
      googleFallbackReason = rec.fallbackReason || 'limit';
    } else {
      // v1.6.9: 저장된 지속 우회 표시가 없어도 이번 달 사용량이 이미 안전 상한에 닿았으면 Google 을 호출할 수 없으므로
      //         무료 AI 음성으로 자동 전환 중으로 본다 (API 키를 비워도 재생·미리 듣기가 막히지 않게)
      var fam = googleVoiceFamily(googleVoice);
      if ((rec.chars[fam] || 0) >= googleCapFor(fam)) {
        googleFallback = true;
        googleFallbackReason = 'limit';
      } else {
        googleFallback = false;
        googleFallbackReason = '';
      }
    }
  }
  function effectiveEngine() {
    if (engine === 'google') {
      syncGoogleFallback();
      if (googleFallback || googleSessionFallback) return 'edge';
    }
    return engine;
  }
  function clearGoogleSessionFallback() {
    googleSessionFallback = false;
    googleSessionReason = '';
  }
  function recordGoogleUsage(family, chars) {
    var rec = loadGoogleUsage();
    if (family !== 'wavenet') family = 'neural';
    var n = Math.floor(Number(chars));
    if (n > 0) rec.chars[family] = (rec.chars[family] || 0) + n;
    saveGoogleUsage(rec);
    if (handlers.onUsage) { try { handlers.onUsage(); } catch (e) {} }
    return rec;
  }
  function activateGoogleFallback(reason) {
    reason = reason === 'error' ? 'error' : 'limit';
    syncGoogleFallback();
    var was = googleFallback && googleFallbackReason === reason;
    googleFallback = true;
    googleFallbackReason = reason;
    var rec = loadGoogleUsage();
    rec.fallback = true; rec.fallbackReason = reason;
    saveGoogleUsage(rec);
    clearPrefetch();
    if (!was) {
      fallbackNoticeShown = true;
      if (handlers.onFallback) { try { handlers.onFallback({ reason: reason, to: 'edge' }); } catch (e) {} }
    }
    if (handlers.onUsage) { try { handlers.onUsage(); } catch (e) {} }
  }
  // v1.5.6: 일시적 오류(네트워크·5xx·시간 초과)는 localStorage에 저장하지 않고 이번 듣기에서만 무료 AI 음성으로 우회한다
  function activateGoogleSessionFallback(reason) {
    reason = reason || 'transient';
    var was = googleSessionFallback;
    googleSessionFallback = true;
    googleSessionReason = reason;
    clearPrefetch();
    if (!was) {
      fallbackNoticeShown = true;
      if (handlers.onFallback) { try { handlers.onFallback({ reason: 'transient', to: 'edge' }); } catch (e) {} }
    }
    if (handlers.onUsage) { try { handlers.onUsage(); } catch (e) {} }
  }
  function isGoogleLimitError(err) { return !!(err && err.code === 'safe-limit'); }
  // v1.6.7: Google 400 응답이 API 키 무효(API_KEY_INVALID · "API key not valid")일 때 — 일시 오류가 아닌 키 오류
  function isGoogleKeyError(err) {
    return !!(err && Number(err.status) === 400 && err.apiKeyInvalid === true);
  }
  // v1.5.6: 계정·인증·결제·할당량 문제(401·402·403·429) — 이번 달 동안 지속 우회(저장), 설정의 「Google 음성 다시 시도」로 해제
  function isGoogleHardError(err) {
    var st = Number((err && err.status) || 0);
    return st === 401 || st === 402 || st === 403 || st === 429;
  }
  // v1.5.6: 일시적 오류(네트워크·5xx·시간 초과) — 이번 듣기에서만 우회(저장하지 않음)
  // v1.6.3 (B4): 잘린 응답(JSON 파싱 실패)·손상 base64·빈 응답·HTTP 400/404 도 이번 듣기만 우회한다.
  //               깨진 응답 하나로 Google 이 이번 달 내내 막히지 않게 하고, 재생은 무료 AI 음성으로 이어 간다.
  //               (인증·결제·할당량 401/402/403/429 는 isGoogleHardError 가 따로 이번 달 지속 우회로 처리)
  function isGoogleTransientError(err) {
    if (!err) return false;
    if (err.code === 'network' || err.code === 'timeout' || err.code === 'parse' || err.code === 'bad-audio' || err.code === 'no-audio') return true;
    var st = Number(err.status || 0);
    return st === 400 || st === 404 || (st >= 500 && st < 600);
  }
  function isGoogleFallbackError(err) {
    return isGoogleLimitError(err) || isGoogleHardError(err) || isGoogleTransientError(err);
  }

  var PREVIEW_TEXT = '여호와는 나의 목자시니 내게 부족함이 없으리로다';
  var SYNTH_RATE = 1.0;            // v1.5.6: AI 음성 합성은 항상 1.0 배속 — 배속은 재생할 때 audio.playbackRate 로만 적용한다 (이중 적용 금지)
  var READ_MIN_RATIO = 1.0;        // v1.6.1: 자동 읽음 +1 조건 — 이 장 전체 절을 모두(이어 듣기 합산 100%) 실제로 재생했을 때 (0.8 → 1.0 상향)
  var chapterBook = 0;             // 현재 읽는 책 번호 (캐시 키용)
  var chapterNo = 0;               // 현재 읽는 장 번호 (캐시 키용)
  var chapterVer = '';             // v1.5.6: 현재 번역본 키 ('krv' | 'c-<id>') — 캐시 키용 (번역본이 다르면 다른 캐시)

  // AI 음성(edge·google) 모드 재생 상태
  var audio = null;                // 지금 재생 중인 절이 있을 때의 공유 <audio> (없으면 null)
  var audioEl = null;              // v1.6.3 (B3): 모든 절이 재사용하는 단일 <audio> 요소 — 절마다 new Audio() 하지 않는다
  var audioUrl = '';               // 지금 <audio> 에 물린 objectURL (교체·정지 때 해제)
  var audioVerse = -1;             // audio에 담긴 절 인덱스
  var audioKey = '';               // audio에 담긴 음성의 캐시 키 (재생 오류 시 그 캐시만 삭제, B6)
  var prefetch = {};               // v1.6.3: 캐시 키 → Promise<loadAudioSafe 결과> — 앞으로 최대 PREFETCH_AHEAD(3)절을 미리 받아 둔다
  var prefetchTicket = 0;          // 선요청 세대 — stop()·장 전환·절 이동 때 증가하면 이전 선요청 체인은 멈춘다
  var reqEpoch = 0;                // v1.6.3: 요청 세대 — abortAllRequests() 마다 증가, 진행 중이던 재시도 루프·백오프를 즉시 끝낸다
  var activeRequests = [];         // 진행 중인 fetchWithTimeout 레코드 (AbortController·finish 포함)
  var sleepTimers = [];            // 재시도 백오프 타이머 (중단 시 함께 정리)
  var pending = null;              // { i, since, gen } — 현재 절의 음성을 기다리는 중 (워치독 판단용)
  var lastPlayErrorRetry = { gen: -1, idx: -1 };   // v1.6.3 (B6): 이 세대에서 재생 오류로 이미 새로 받아 재시도한 절 — 같은 절을 두 번 다시 받지 않는다
  var mediaSessionReady = false;   // MediaSession 액션 핸들러 등록 여부
  var chapterBookName = '';        // MediaSession 제목용 책 이름 (start opts.bookName)
  var chapterTransName = '';       // MediaSession 앨범용 번역본 이름 (start opts.translationName)
  var previewAudio = null;
  var previewUrl = '';
  var previewGen = 0;
  var previewPausedMain = false;   // v1.6.7: 미리 듣기 시작이 실제로 재생 중이던 본문을 멈춰 두었을 때만 true (사용자가 이미 일시정지한 경우 false)

  // ── v1.6.4: 음성 진행률 콜백(onProgress) — 긴 절 자동 스크롤 동기화용 ──────
  var PROGRESS_INTERVAL_MS = 120;        // AI 음성 재생 중 진행률 알림 간격 (timeupdate 보완 — 더 매끄러운 스크롤)
  var DEVICE_PROGRESS_MS = 200;          // 기기 내장 음성 진행률 알림 간격
  var DEVICE_CHARS_PER_SEC = 5.5;        // 기기 내장 음성 1.0배속 기준 초당 글자 수 추정 (진행률 안내용)
  var progressTimer = null;              // AI 음성 진행률 타이머
  var deviceProgressTimer = null;        // 기기 내장 음성 진행률 타이머
  var deviceUtter = null;                // 지금 읽고 있는 기기 음성 utterance
  var deviceBoundarySeen = false;        // 이 절에서 onboundary(charIndex) 가 실제로 왔는지
  var deviceStartAt = 0;                 // 기기 음성 절 시작 시각 (Date.now)
  var deviceEstDur = 0;                  // 기기 음성 절 예상 길이(초)
  var progressLast = { index: -1, ratio: -1 };   // 같은 절·같은 비율의 중복 알림 억제

  // ── v1.6.3: 타임아웃·재시도·선버퍼링·워치독 설정 ──────────────────────
  var GOOGLE_TIMEOUT_MS = 9000;          // Google Cloud TTS 요청 1회 제한 (fetch + 응답 본문 파싱까지)
  var EDGE_TIMEOUT_MS = 22000;           // 무료 AI 음성 worker 요청 1회 제한 (worker 자체 재시도 최대 약 24초 → 22초에 끊고 재시도)
  var GOOGLE_RETRY_DELAYS = [600];       // Google: 일시 오류 1회 재시도(600ms) 후 무료 AI 음성으로 우회
  var EDGE_RETRY_DELAYS = [800, 2200];   // 무료 AI 음성: 일시 오류 최대 2회 재시도(0.8s → 2.2s) 후 안내와 함께 정지
  var PREFETCH_AHEAD = 3;                // 지금 절 뒤 최대 3절까지 미리 받아 둔다 (순차)
  var PLAY_ABORT_RETRY_DELAY_MS = 180;   // play() 가 AbortError 로 거부되면 이 시간 뒤 한 번 더 시도
  var STALL_RECOVER_MS = 12000;          // 화면 복귀 시 이보다 오래 진전이 없으면 현재 절부터 다시 요청 (B10 워치독)

  function clearPrefetch() {
    prefetchTicket++;
    prefetch = {};
  }

  // ── 중단·타이머 정리 (B1 / B2) ──────────────────────────────────────
  function abortedError() { var e = new Error('aborted'); e.code = 'aborted'; return e; }
  function timeoutError(ms) { var e = new Error('timeout ' + ms + 'ms'); e.code = 'timeout'; e.timeoutMs = ms; return e; }
  function newAbortController() {
    try { if (typeof root.AbortController === 'function') return new root.AbortController(); } catch (e) {}
    return null;
  }
  function untrackRequest(rec) {
    for (var i = 0; i < activeRequests.length; i++) {
      if (activeRequests[i] === rec) { activeRequests.splice(i, 1); break; }
    }
  }
  // stop()·장 전환·절 이동·워치독 복구 — 진행 중인 요청을 실제로 끊고 재시도 백오프도 함께 정리한다.
  // 끊긴 요청은 err.code='aborted' 로 끝나며 우회·재시도·오류 안내를 일으키지 않는다.
  function abortAllRequests() {
    reqEpoch++;
    var list = activeRequests.slice();
    activeRequests.length = 0;
    for (var i = 0; i < list.length; i++) {
      var rec = list[i];
      rec.userAborted = true;
      try { if (rec.ctrl) rec.ctrl.abort(); } catch (e) {}
      try { if (rec.finish) rec.finish(abortedError()); } catch (e) {}
    }
    var st = sleepTimers.slice();
    sleepTimers.length = 0;
    for (var j = 0; j < st.length; j++) {
      try { clearTimeout(st[j].timer); } catch (e) {}
      try { st[j].resolve(false); } catch (e) {}
    }
  }
  // 재시도 전 짧은 대기 — 중단되면 남은 시간을 기다리지 않고 즉시 false 로 끝난다
  function abortableSleep(ms, epoch) {
    return new Promise(function (resolve) {
      if (epoch !== reqEpoch) { resolve(false); return; }
      var entry = { timer: null, resolve: resolve };
      entry.timer = setTimeout(function () {
        var at = sleepTimers.indexOf(entry);
        if (at >= 0) sleepTimers.splice(at, 1);
        resolve(epoch === reqEpoch);
      }, ms);
      sleepTimers.push(entry);
    });
  }

  // v1.6.3 (B1): fetch 요청과 응답 본문 파싱(parse)까지 ms 안에 끝낸다. AbortController 로 실제 요청도 끊는다.
  //  - 시간 초과 → err.code='timeout' (기존 isGoogleTransientError 의 timeout 분기가 실제로 동작한다)
  //  - stop()·절 이동으로 끊은 경우 → err.code='aborted' (재시도·우회 대상 아님)
  //  - 타이머는 성공·실패·중단 어느 경우에도 finish() 안에서 반드시 해제한다
  //  - AbortController 가 없는 환경에서도 타이머가 시간 초과를 보장한다
  function fetchWithTimeout(url, init, ms, parse) {
    var ctrl = newAbortController();
    var rec = { ctrl: ctrl, userAborted: false, timedOut: false, timer: null, finish: null };
    activeRequests.push(rec);
    var opts = {};
    if (init) for (var k in init) if (Object.prototype.hasOwnProperty.call(init, k)) opts[k] = init[k];
    if (ctrl && ctrl.signal) opts.signal = ctrl.signal;
    var p = new Promise(function (resolve, reject) {
      var settled = false;
      function finish(err, val) {
        if (settled) return;
        settled = true;
        if (rec.timer != null) { try { clearTimeout(rec.timer); } catch (e) {} rec.timer = null; }
        untrackRequest(rec);
        if (err) reject(err); else resolve(val);
      }
      rec.finish = finish;
      rec.timer = setTimeout(function () {
        rec.timedOut = true;
        try { if (ctrl) ctrl.abort(); } catch (e) {}
        finish(timeoutError(ms));
      }, ms);
      var fp;
      try { fp = root.fetch(url, opts); }
      catch (e) { var fe = new Error('network'); fe.code = 'network'; fe.cause = e; finish(fe); return; }
      Promise.resolve(fp).then(function (res) {
        if (settled) return;
        if (!res || !res.ok) {
          var status = res ? Number(res.status) || 0 : 0;
          function httpErr(detail) {
            var herr = new Error('HTTP ' + (status || '?'));
            herr.status = status;
            herr.code = 'http-' + (status || '0');
            if (detail) {
              herr.body = String(detail).slice(0, 4000);
              // v1.6.7: Google 400 본문에 API 키 무효 표시가 있으면 키 오류로 구분한다 (일시 오류로 묶지 않음)
              herr.apiKeyInvalid = /API_KEY_INVALID|API key not valid|API key expired|invalid[^\n]{0,40}api[ _]key/i.test(herr.body);
            }
            return herr;
          }
          // v1.6.7: Google 400 오류는 본문을 읽어 API 키 무효(API_KEY_INVALID · "API key not valid")인지 가린다
          if (status === 400 && res && typeof res.text === 'function') {
            Promise.resolve().then(function () { return res.text(); }).then(function (txt) {
              if (settled) return;
              finish(httpErr(txt));
            }, function () {
              if (settled) return;
              finish(httpErr(''));
            });
            return;
          }
          finish(httpErr('')); return;
        }
        var parsed;
        try { parsed = parse ? parse(res) : res; }
        catch (pe) {
          if (pe && pe.code) { finish(pe); return; }
          var e1 = new Error('bad response body'); e1.code = 'parse'; e1.cause = pe; finish(e1); return;
        }
        Promise.resolve(parsed).then(function (val) {
          finish(null, { res: res, value: val });
        }, function (pe) {
          if (settled) return;
          if (pe && pe.code) { finish(pe); return; }
          var e2 = new Error('bad response body'); e2.code = 'parse'; e2.cause = pe; finish(e2);
        });
      }, function (netErr) {
        if (settled) return;
        if (rec.userAborted) { finish(abortedError()); return; }
        if (rec.timedOut) { finish(timeoutError(ms)); return; }
        var ne = new Error('network'); ne.code = 'network'; ne.cause = netErr; finish(ne);
      });
    });
    p.catch(function () {});   // 호출자가 늦게 받아도 unhandled rejection 이 나지 않게
    return p;
  }

  // ── v1.6.3 (B3): MediaSession — 잠금화면·알림 미디어 컨트롤과 제목/재생 상태 ──
  function getMediaSession() {
    try {
      if (root.navigator && root.navigator.mediaSession) return root.navigator.mediaSession;
    } catch (e) {}
    return null;
  }
  function syncMediaSession() {
    var ms = getMediaSession();
    if (!ms) return;
    try {
      if (!playing) ms.playbackState = 'none';
      else if (paused) ms.playbackState = 'paused';
      else ms.playbackState = 'playing';
    } catch (e) {}
  }
  function mediaArtwork() {
    var files = ['icons/icon-192.png', 'icons/icon-512.png'];
    var sizes = ['192x192', '512x512'];
    var out = [];
    for (var i = 0; i < files.length; i++) {
      var src = files[i];
      try {
        if (root.location && root.location.href && typeof root.URL === 'function') src = new root.URL(files[i], root.location.href).href;
      } catch (e) {}
      out.push({ src: src, sizes: sizes[i], type: 'image/png' });
    }
    return out;
  }
  // 절이 시작될 때마다 제목을 '책 장장 절절' 로 바꿔 잠금화면·알림에 보여 준다
  function updateMediaMetadata(item, i) {
    var ms = getMediaSession();
    if (!ms) return;
    try {
      var v = itemVerseNo(i);
      var label = (chapterBookName ? chapterBookName + ' ' : '') + (chapterNo ? chapterNo + '장 ' : '') + v + '절';
      var data = {
        title: label,
        artist: '신구약 성경읽기',
        album: chapterTransName || '신구약 성경읽기',
        artwork: mediaArtwork()
      };
      if (typeof root.MediaMetadata === 'function') ms.metadata = new root.MediaMetadata(data);
      else ms.metadata = data;
    } catch (e) {}
  }
  function setupMediaSession() {
    if (mediaSessionReady) return;
    var ms = getMediaSession();
    if (!ms || typeof ms.setActionHandler !== 'function') return;
    mediaSessionReady = true;
    var actions = {
      play: function () { if (playing && paused) resume(); },                    // 정확히 멈춘 절부터 재개
      pause: function () { if (playing && !paused) pause(); },
      stop: function () { if (playing) stop(); },
      previoustrack: function () { seekVerse(idx - 1); },                        // 이전 절
      nexttrack: function () { seekVerse(idx + 1); }                             // 다음 절 (마지막 절이면 다음 장)
    };
    var names = ['play', 'pause', 'stop', 'previoustrack', 'nexttrack'];
    for (var i = 0; i < names.length; i++) {
      try { ms.setActionHandler(names[i], actions[names[i]]); } catch (e) { /* 지원하지 않는 동작은 건너뜀 */ }
    }
  }

  // v1.6.3: MediaSession 이전/다음 절 — 재생 중이면 해당 절로 바로 이동한다
  function seekVerse(i) {
    if (!isCloud() || !playing) return;
    if (i < 0) i = 0;
    // 이동 전 현재 절의 진행 중·잔여 선요청은 버린다 (v1.7.9: abortAllRequests 직후 clearPrefetch 로 aborted 된 약속을 재사용하지 않게)
    gen++;
    paused = false;
    abortAllRequests();
    clearPrefetch();
    detachAudioHandlers(audioEl);
    try { if (audioEl) audioEl.pause(); } catch (e) {}
    idx = Math.max(0, Math.min(items.length, i));
    pending = null;
    prunePrefetch(idx);
    acquireWake();
    syncMediaSession();
    emit();
    cloudPlayFrom(idx);   // idx === items.length 이면 finishCloudEnd → onEnd (다음 장 자동 넘김)
  }

  // v1.5.6: 이번 듣기(start 한 번)에서 실제 재생을 시작한 절 추적 — onEnd(stats) 로 전달
  // v1.6.1: 이어 듣기로 나눠 들어도 합산하도록 장별 실제 재생 절을 BStore(kb.ttsPlayed.v1)에 누적한다
  var played = {};
  var playedCount = 0;
  var runTotal = 0;
  var lastRun = null;
  function validChapterPos() { return chapterBook >= 1 && chapterBook <= 66 && chapterNo >= 1; }
  function playedStoreReady() {
    return !!(root.BStore && typeof root.BStore.ttsPlayedGet === 'function' && typeof root.BStore.ttsPlayedAdd === 'function');
  }
  function itemVerseNo(i) {
    var it = items[i];
    if (it && it.v != null && isFinite(Number(it.v))) return Math.floor(Number(it.v));
    return i + 1;
  }
  function markPlayed(i) {
    if (!(i >= 0 && i < runTotal) || played[i]) return;
    played[i] = true; playedCount++;
    // v1.6.1: 실제 재생을 시작한 절만 장별 누적에 저장 — 중간에 멈추거나 앱을 닫아도 유지된다
    if (validChapterPos() && playedStoreReady()) {
      try { root.BStore.ttsPlayedAdd(chapterBook, chapterNo, chapterVer, runTotal, [itemVerseNo(i)]); } catch (e) {}
    }
  }
  function prevPlayedVerses() {
    var set = {};
    if (!validChapterPos() || !playedStoreReady()) return set;
    try {
      var rec = root.BStore.ttsPlayedGet(chapterBook, chapterNo, chapterVer);
      if (rec && rec.verses) {
        for (var k = 0; k < rec.verses.length; k++) {
          var n = Math.floor(Number(rec.verses[k]));
          if (n >= 1) set[n] = true;
        }
      }
    } catch (e) {}
    return set;
  }
  function endRunStats() {
    // v1.6.1: 이번 듣기 재생 절 ∪ 같은 장의 이전 듣기 누적 절 — 현재 items 에 실제 있는 절만 세어 판정한다.
    //          번역본이 바뀌면 BStore.ttsPlayedGet 이 null 을 돌려주므로 옛 번역본 누적은 쓰지 않는다.
    //          100% 를 채웠을 때만 counted=true (부동소수점 비율 대신 정수 절 수 비교).
    var prev = prevPlayedVerses();
    var seen = {}, playedUnion = 0, total = 0;
    for (var k = 0; k < items.length; k++) {
      var v = itemVerseNo(k);
      if (seen[v]) continue;
      seen[v] = true;
      total++;
      if (played[k] || prev[v]) playedUnion++;
    }
    var ratio = total > 0 ? playedUnion / total : 0;
    lastRun = {
      played: playedUnion,          // 이번 듣기 + 이전 듣기 누적 합산 절 수
      total: total,
      ratio: ratio,
      counted: total > 0 && playedUnion >= total,
      runPlayed: playedCount        // 이번 듣기에서만 재생한 절 수
    };
    return lastRun;
  }

  function clampRate(r) {
    r = Math.round(Number(r) * 10) / 10;
    if (!(r >= 0.5 && r <= 2)) r = 1.0;
    return Math.max(0.5, Math.min(2, r));
  }
  function hasBStore() { return !!(root.BStore && typeof root.BStore.ttsGet === 'function'); }

  // v1.3.1: 절이 시작될 때마다 이어 듣기 위치를 저장한다 (책·장은 start()의 opts로 받은 값)
  function noteResume(item) {
    if (!item || !(item.v >= 1)) return;
    try {
      if (root.BStore && typeof root.BStore.setTtsResume === 'function') {
        root.BStore.setTtsResume({ book: chapterBook, chapter: chapterNo, verse: item.v, ts: Date.now() });
      }
    } catch (e) {}
  }
  function isCloud() { return engine === 'edge' || engine === 'google'; }
  function isValidEdgeVoice(n) {
    for (var i = 0; i < EDGE_VOICES.length; i++) if (EDGE_VOICES[i].name === String(n || '')) return true;
    return false;
  }

  function emit() {
    if (handlers.onState) { try { handlers.onState(); } catch (e) {} }
  }
  function emitVoices() {
    if (handlers.onVoices) {
      try { handlers.onVoices(voices.slice()); } catch (e) {}
    }
  }
  function emitError(code) {
    if (handlers.onError) { try { handlers.onError(code); } catch (e) {} }
  }

  // ── v1.6.4: 음성 진행률(onProgress) ──────────────────
  function clamp01(r) {
    r = Number(r);
    if (!isFinite(r)) return 0;
    if (r < 0) return 0;
    if (r > 1) return 1;
    return r;
  }
  // onProgress(ratio, info) — ratio 는 0~1 로 제한, info = { index, item, currentTime, duration, engine }
  function emitProgress(ratio, info) {
    if (!handlers.onProgress) return;
    ratio = clamp01(ratio);
    if (info && typeof info.index === 'number') {
      if (progressLast.index === info.index && progressLast.ratio === ratio) return;
      progressLast.index = info.index;
      progressLast.ratio = ratio;
    }
    try { handlers.onProgress(ratio, info); } catch (e) {}
  }
  function stopProgressTimer() {
    if (progressTimer) { try { clearInterval(progressTimer); } catch (e) {} progressTimer = null; }
  }
  function stopDeviceProgressTimer() {
    if (deviceProgressTimer) { try { clearInterval(deviceProgressTimer); } catch (e) {} deviceProgressTimer = null; }
  }

  // ── WakeLock ────────────────────────────────────────────────────────
  // v1.7.7: 요청이 늦게 resolve 될 때 이미 정지·일시정지되었으면 즉시 해제하고 wakelock 에 저장하지 않는다 (세대 토큰 + 상태 재확인)
  function acquireWake() {
    try {
      if (root.navigator && root.navigator.wakeLock && !wakelock) {
        var seq = wakeSeq;
        root.navigator.wakeLock.request('screen').then(function (lock) {
          if (!playing || paused || seq !== wakeSeq || wakelock) {
            try { if (lock && lock.release) lock.release(); } catch (e) {}
            return;
          }
          wakelock = lock;
          try {
            lock.addEventListener('release', function () { if (wakelock === lock) wakelock = null; });
          } catch (e) {}
        }).catch(function () { /* 배터리 절약 모드 등에서는 거부될 수 있음 */ });
      }
    } catch (e) {}
  }
  function releaseWake() {
    wakeSeq++;   // v1.7.7: 진행 중인 요청이 늦게 도착해도 then 안에서 해제되게 한다
    try { if (wakelock) wakelock.release(); } catch (e) {}
    wakelock = null;
  }
  // v1.6.3 (B10): 화면에 돌아왔을 때 '듣는 중'인데 실제로는 아무것도 진행되지 않는 상태(멈춘 요청·누락된 절 넘김)면 현재 절부터 다시 이어 준다.
  //  - 사용자가 일시정지했거나 외부 오디오 포커스 상실로 pause 된 경우는 paused=true 로 표시만 하고 자동으로 빼앗지 않는다
  //  - 지금 재생 중이거나 최근(12초 안) 요청이 진행 중이면 건드리지 않는다
  function cloudWatchdog() {
    if (!isCloud() || !playing || paused) return;
    if (pending && pending.gen !== gen) pending = null;
    var a = audio;
    var haveCurrent = !!(a && audioVerse === idx);
    if (haveCurrent && !a.ended && !a.paused) return;            // 지금 소리가 나고 있다 — 정상
    if (haveCurrent && a.ended) {
      // 절이 끝났는데 다음 절로 넘어가지 못한 경우 → 다음 절부터
      gen++;
      abortAllRequests();
      clearPrefetch();
      pending = null;
      cloudPlayFrom(idx + 1);
      return;
    }
    if (haveCurrent && a.paused && !a.ended) return;             // 외부 일시정지 — 위의 v1.5.4 동기화가 paused=true 로 맞춘 상태
    // 현재 절의 오디오가 아직 없다(로드 중이거나 멈춤)
    if (pending && pending.i === idx && pending.gen === gen && (Date.now() - pending.since) < STALL_RECOVER_MS) return;
    gen++;
    abortAllRequests();
    clearPrefetch();
    pending = null;
    cloudPlayFrom(idx);
  }
  try {
    if (root.document && root.document.addEventListener) {
      root.document.addEventListener('visibilitychange', function () {
        if (root.document.visibilityState !== 'visible') return;
        // v1.5.4: Android 백그라운드에서 pause 이벤트가 누락·지연되거나 외부에서 재개된 경우 화면 복귀 시 상태를 보정
        if (isCloud() && playing && audio && audioVerse === idx) {
          if (!paused && audio.paused && !audio.ended) {
            paused = true;
            releaseWake();
            syncMediaSession();
            emit();
          } else if (paused && !audio.paused && !audio.ended) {
            paused = false;
            acquireWake();
            syncMediaSession();
            emit();
          }
        }
        if (playing && !paused && !wakelock) acquireWake();
        cloudWatchdog();
      });
    }
  } catch (e) {}

  // ── 기기 음성(목소리) 목록 ────────────────────────────────────────────
  var voices = [];            // 기기에 설치된 한국어 음성 (선호 순 정렬)
  var selectedVoiceURI = '';  // 사용자가 고른 voiceURI ('' = 자동 선택)
  var voicesAttached = false;
  var previewUtter = null;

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
    if (!deviceSupported) { voices = []; return voices; }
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
    if (!deviceSupported || voicesAttached) return;
    voicesAttached = true;
    try {
      if (synth.addEventListener) synth.addEventListener('voiceschanged', onVoicesChanged);
      else if ('onvoiceschanged' in synth) synth.onvoiceschanged = onVoicesChanged;
    } catch (e) {}
  }

  function findVoiceByURI(uri) {
    if (!uri || !deviceSupported) return null;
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

  // ── AI 음성 합성 요청 — Google Cloud TTS ────────────────────────────
  // v1.5.6: 캐시 키 = 엔진 | 번역본 | 책:장:절 | 목소리 (v1.5.7: | 절 본문 텍스트 해시 추가)
  //  - 합성은 항상 1.0 배속(SYNTH_RATE)으로 요청하고 배속은 재생할 때 audio.playbackRate 로만 적용하므로
  //    키에 배속을 넣지 않는다(배속을 바꿔도 같은 음성을 재사용하고 재생 중에도 즉시 반영).
  //  - 번역본 키(chapterVer)를 넣어 개역한글 ↔ 내 번역본을 바꾸면 같은 책·장·절이라도 새로 합성한다.
  //  - v1.5.7: 절 본문 텍스트 해시(textHash)를 넣어 같은 번역본 id 를 수정된 본문으로 다시 불러와도 옛 캐시 음성을 재사용하지 않는다.
  function textHash(t) {
    var h = 5381, s = String(t || '');
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function gKey(item) {
    return 'g|' + chapterVer + '|' + chapterBook + ':' + chapterNo + ':' + (item ? item.v : 0) + '|' + googleVoice + '|' + textHash(item && item.text);
  }

  // ── AI 음성 합성 요청 — 무료 AI 음성(bible-tts Worker) ───────────────
  function eKey(item) {
    return 'e|' + chapterVer + '|' + chapterBook + ':' + chapterNo + ':' + (item ? item.v : 0) + '|' + edgeVoice + '|' + textHash(item && item.text);
  }

  function cloudKey(item) {
    return effectiveEngine() === 'edge' ? eKey(item) : gKey(item);
  }

  function b64ToBlob(b64, mime) {
    var bin = root.atob(String(b64 || ''));
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    try { return new Blob([bytes], { type: mime || 'audio/mpeg' }); }
    catch (e) { return bytes.buffer; }
  }

  // ── AI 음성 합성 요청 — Google Cloud TTS (v1.6.3: 타임아웃·재시도·성공 후 사용량 기록) ──
  function googleRetryable(err) {
    if (!err) return false;
    if (err.code === 'aborted' || err.code === 'safe-limit') return false;
    if (err.code === 'network' || err.code === 'timeout' || err.code === 'parse' || err.code === 'bad-audio' || err.code === 'no-audio') return true;
    var st = Number(err.status || 0);
    return st === 429 || (st >= 500 && st < 600);   // 400·404 는 재시도 없이 바로 우회 (B4)
  }
  function edgeRetryable(err) {
    if (!err) return false;
    if (err.code === 'aborted') return false;
    if (err.code === 'network' || err.code === 'timeout' || err.code === 'parse' || err.code === 'no-audio' || err.code === 'bad-audio') return true;
    var st = Number(err.status || 0);
    return st === 429 || (st >= 500 && st < 600);
  }

  function googleRequestOnce(url, body, key) {
    return fetchWithTimeout(url, {
      method: 'POST',
      // v1.7.9: API 키를 URL 쿼리(?key=) 대신 X-Goog-Api-Key 헤더로 보낸다 (Google Cloud TTS v1/text:synthesize CORS 허용)
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': String(key || '') },
      body: JSON.stringify(body)
    }, GOOGLE_TIMEOUT_MS, function (res) { return res.json(); }).then(function (out) {
      var data = out && out.value;
      if (!data || !data.audioContent) {
        var e3 = new Error('empty audioContent');
        e3.code = 'no-audio';
        throw e3;
      }
      var blob;
      try { blob = b64ToBlob(data.audioContent, 'audio/mpeg'); }
      catch (decErr) {
        // v1.6.3 (B4): 손상된 base64 — 즉시 정지하지 않고 이번 듣기만 무료 AI 음성으로 우회한다
        var e4 = new Error('bad audio base64');
        e4.code = 'bad-audio';
        e4.cause = decErr;
        throw e4;
      }
      if (!blob || (typeof blob.size === 'number' && blob.size <= 0)) {
        var e5 = new Error('empty audio blob');
        e5.code = 'no-audio';
        throw e5;
      }
      return blob;
    });
  }

  function requestGoogleAudio(text, voiceName, key) {
    var s = String(text == null ? '' : text);
    var family = googleVoiceFamily(voiceName);
    var cap = googleCapFor(family);
    var usage = loadGoogleUsage();
    var used = usage.chars[family] || 0;
    if (used >= cap) {
      // 월 안전 상한 도달 — Google API 를 호출하지 않고 즉시 무료 AI 음성으로 우회하도록 알린다
      var lim = new Error('monthly safe limit reached');
      lim.code = 'safe-limit';
      lim.family = family;
      lim.used = used;
      lim.cap = cap;
      return Promise.reject(lim);
    }
    var url = GOOGLE_TTS_URL;   // v1.7.9: 키는 ?key= 쿼리가 아니라 X-Goog-Api-Key 헤더로 보낸다
    var body = {
      input: { text: s },
      voice: { languageCode: 'ko-KR', name: voiceName },
      // v1.5.6: 합성은 언제나 1.0 배속 — 재생할 때 audio.playbackRate = clampRate(rate) 로만 배속을 준다 (이중 적용 없음)
      audioConfig: { audioEncoding: 'MP3', speakingRate: SYNTH_RATE }
    };
    var epoch = reqEpoch;
    var attempt = 0;
    function run() {
      attempt++;
      return googleRequestOnce(url, body, key).then(function (blob) {
        // v1.6.3 (B9): 유효한 audioContent 를 실제로 받은 뒤에만 글자 수를 기록한다 (실패한 요청은 상한을 앞당기지 않음)
        recordGoogleUsage(family, s.length);
        return blob;
      }, function (err) {
        if (err && err.code === 'aborted') throw err;
        if (playing && paused) throw err;   // 일시정지 중 실패 — 재시도하지 않고 버림 (재개 때 새로 요청, v1.5.8 유지)
        if (attempt <= GOOGLE_RETRY_DELAYS.length && googleRetryable(err)) {
          return abortableSleep(GOOGLE_RETRY_DELAYS[attempt - 1], epoch).then(function (still) {
            if (!still) throw abortedError();
            return run();
          });
        }
        throw err;
      });
    }
    return run();
  }

  // ── AI 음성 합성 요청 — 무료 AI 음성(bible-tts Worker) (v1.6.3: 타임아웃·재시도) ──
  function edgeRequestOnce(text, voiceName) {
    var body = {
      text: String(text),
      voice: String(voiceName || EDGE_DEFAULT_VOICE),
      rate: SYNTH_RATE
    };
    return fetchWithTimeout(EDGE_TTS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }, EDGE_TIMEOUT_MS, function (res) {
      var ct = '';
      try { ct = (res.headers && res.headers.get && res.headers.get('content-type')) || ''; } catch (e) {}
      if (ct && String(ct).toLowerCase().indexOf('audio') === -1) {
        var e0 = new Error('unexpected content-type: ' + ct);
        e0.code = 'no-audio';
        throw e0;
      }
      return typeof res.blob === 'function' ? res.blob() : res.arrayBuffer().then(function (ab) {
        return new Blob([ab], { type: 'audio/mpeg' });
      });
    }).then(function (out) {
      var blob = out && out.value;
      if (!blob || !blob.size) {
        var e3 = new Error('empty audio');
        e3.code = 'no-audio';
        throw e3;
      }
      if (blob.type !== 'audio/mpeg' && typeof root.Blob === 'function') {
        try { blob = new root.Blob([blob], { type: 'audio/mpeg' }); } catch (e) {}
      }
      return blob;
    });
  }

  function requestEdgeAudio(text, voiceName) {
    var epoch = reqEpoch;
    var attempt = 0;
    function run() {
      attempt++;
      return edgeRequestOnce(text, voiceName).then(function (blob) { return blob; }, function (err) {
        if (err && err.code === 'aborted') throw err;
        if (playing && paused) throw err;   // v1.5.8: 일시정지 중 실패한 요청은 비우고 재개 때 새로 요청한다
        if (attempt <= EDGE_RETRY_DELAYS.length && edgeRetryable(err)) {
          return abortableSleep(EDGE_RETRY_DELAYS[attempt - 1], epoch).then(function (still) {
            if (!still) throw abortedError();
            return run();
          });
        }
        throw err;
      });
    }
    return run();
  }

  function googleErrorCode(err) {
    if (err && err.code === 'safe-limit') return 'google-safe-limit';
    if (isGoogleKeyError(err)) return 'google-key';
    if (err && err.status) return 'google-http-' + err.status;
    if (err && err.code === 'no-audio') return 'google-no-audio';
    if (err && err.code === 'timeout') return 'google-timeout';
    if (err && (err.code === 'parse' || err.code === 'bad-audio')) return 'google-bad-response';
    if (err && err.code === 'play') return 'google-play';
    return 'google-network';
  }

  function edgeErrorCode(err) {
    if (err && err.status) return 'edge-http-' + err.status;
    if (err && err.code === 'no-audio') return 'edge-no-audio';
    if (err && err.code === 'timeout') return 'edge-timeout';
    if (err && (err.code === 'parse' || err.code === 'bad-audio')) return 'edge-bad-response';
    if (err && err.code === 'play') return 'edge-play';
    return 'edge-network';
  }

  // 캐시 조회 → 없으면 합성 → 캐시 저장. 항상 { ok:true, blob } / { ok:false, err } 로 resolve.
  function loadAudioSafe(item, key) {
    var p;
    if (hasBStore()) {
      p = root.BStore.ttsGet(key).catch(function () { return null; });
    } else {
      p = Promise.resolve(null);
    }
    return p.then(function (rec) {
      if (rec && rec.blob) return { ok: true, blob: rec.blob, cached: true };
      var eff = effectiveEngine();
      var isEdge = eff === 'edge';
      var voice = isEdge ? edgeVoice : googleVoice;
      // v1.6.7: 실제로 음성을 요청할 때의 엔진·목소리 기준 캐시 키를 기억해 둔다
      var fetchKey = isEdge ? eKey(item) : gKey(item);
      var req = isEdge
        ? requestEdgeAudio(item.text, voice)
        : requestGoogleAudio(item.text, voice, apiKey);
      return req.then(function (blob) {
        // v1.6.7: 받는 사이 엔진이 바뀌었을 수 있다(예: Google 실패 → 무료 AI 음성 우회).
        //         응답을 실제로 만든 엔진·목소리의 키가 요청 키와 같을 때만 캐시에 저장한다 —
        //         무료 AI 음성이 Google 캐시 키(g|…) 아래 들어가는 경쟁을 막는다.
        var keyEngineOk = (isEdge && key.charAt(0) === 'e') || (!isEdge && key.charAt(0) === 'g');
        if (hasBStore() && fetchKey === key && keyEngineOk) {
          return root.BStore.ttsPut({ key: key, blob: blob, text: item.text, voice: voice, rate: SYNTH_RATE })
            .then(function () { return { ok: true, blob: blob, cached: false }; }, function () { return { ok: true, blob: blob, cached: false }; });
        }
        return { ok: true, blob: blob, cached: false };
      }, function (err) {
        return { ok: false, err: err || {}, key: key };
      });
    });
  }

  // ── <audio> 수명 주기 (v1.6.3 B3 · B5 · B6) ─────────────────────────
  function detachAudioHandlers(a) {
    if (!a) return;
    stopProgressTimer();
    try { a.onended = null; a.onerror = null; a.onplaying = null; a.onplay = null; a.onpause = null; a.ontimeupdate = null; } catch (e) {}
  }
  // 단일 <audio> 를 처음 한 번만 만들어 문서에 붙여 둔다 — 절마다 새로 만들지 않아 디코더·미디어 세션이 절 경계에서 끊기지 않는다
  function getAudioEl() {
    if (audioEl) return audioEl;
    var a = null;
    try { a = new root.Audio(); } catch (e) { a = null; }
    if (!a) { try { a = root.document.createElement('audio'); } catch (e2) { a = null; } }
    if (!a) return null;
    try { if (a.preload !== undefined) a.preload = 'auto'; } catch (e) {}
    try { if (a.setAttribute) a.setAttribute('playsinline', ''); } catch (e) {}
    try {
      if (root.document && root.document.body && !a.parentNode) {
        try { if (a.style) a.style.display = 'none'; } catch (e1) {}
        root.document.body.appendChild(a);
      }
    } catch (e) {}
    audioEl = a;
    return audioEl;
  }

  // 재생 오류가 난 캐시 음성 한 건 삭제 (B6) — 다른 캐시는 그대로 둔다
  function evictCacheKey(key) {
    if (!key) return;
    try {
      if (root.BStore && typeof root.BStore.ttsDel === 'function') {
        var pr = root.BStore.ttsDel(key);
        if (pr && typeof pr.catch === 'function') pr.catch(function () {});
      }
    } catch (e) {}
  }

  function stopAudio() {
    stopProgressTimer();   // v1.6.4: 진행률 타이머 정리
    var a = audio || audioEl;
    if (a) {
      detachAudioHandlers(a);
      try { a.pause(); } catch (e) {}
      try {
        if (a.removeAttribute) a.removeAttribute('src');
        a.src = '';
        if (a.load) a.load();
      } catch (e) {}
    }
    if (audioUrl) {
      try { root.URL.revokeObjectURL(audioUrl); } catch (e) {}
      audioUrl = '';
    }
    audio = null;
    audioVerse = -1;
    audioKey = '';
  }

  function stopPreviewAudio() {
    previewGen++;
    if (previewAudio) {
      try { previewAudio.onended = null; previewAudio.onerror = null; previewAudio.pause(); } catch (e) {}
      try { if (previewAudio.removeAttribute) previewAudio.removeAttribute('src'); previewAudio.src = ''; } catch (e) {}
      previewAudio = null;
    }
    if (previewUrl) {
      try { root.URL.revokeObjectURL(previewUrl); } catch (e) {}
      previewUrl = '';
    }
  }

  // v1.6.3: 다음 1절이 아니라 최대 PREFETCH_AHEAD(3)절을 순서대로 미리 받아 둔다.
  //  - 한 번에 한 요청(순차)이라 무료 AI 음성 worker 에 몰리지 않는다
  //  - stop()·장 전환·절 이동 시 prefetchTicket·gen 이 바뀌어 즉시 멈춘다 (진행 중 요청은 abortAllRequests 가 끊는다)
  //  - 선요청 실패는 재생 중인 절에 영향을 주지 않으며, Google 선요청이 우회 대상 오류면 절 경계를 기다리지 않고
  //    바로 우회를 켜고 같은 절을 무료 AI 음성으로 다시 선요청한다
  function prefetchAheadFrom(center) {
    if (!isCloud()) return;
    var ticket = prefetchTicket;
    var myGen = gen;
    function alive() { return ticket === prefetchTicket && myGen === gen && playing && isCloud(); }
    function step(k) {
      if (!alive() || k > PREFETCH_AHEAD) return;
      var j = center + k;
      if (j >= items.length) return;
      var item = items[j];
      if (!item) return;
      if (effectiveEngine() === 'google' && !apiKey) return;
      var key = cloudKey(item);
      if (prefetch[key]) { step(k + 1); return; }
      var isGoogleKey = key.charAt(0) === 'g';
      var p = loadAudioSafe(item, key);
      prefetch[key] = p;
      p.then(function (res) {
        if (ticket !== prefetchTicket) return;
        if (res && res.ok) {
          if (myGen === gen && playing && !paused) step(k + 1);
          return;
        }
        if (prefetch[key] === p) delete prefetch[key];
        var err = res && res.err;
        if (err && err.code === 'aborted') return;
        if (isGoogleKey && isGoogleKeyError(err)) return;   // v1.6.7: 키 오류는 본문 재생에서 'google-key' 로 안내 (우회 켜지 않음)
        if (isGoogleKey && isGoogleFallbackError(err)) {
          if (isGoogleLimitError(err)) activateGoogleFallback('limit');
          else if (isGoogleHardError(err)) activateGoogleFallback('error');
          else activateGoogleSessionFallback('transient');
          // 우회가 켜지면 effectiveEngine() 이 edge 로 바뀐다 — 같은 자리에서 새 엔진 키로 선요청을 이어 간다
          if (playing && isCloud()) prefetchAheadFrom(center);
        }
      });
    }
    step(1);
  }

  function prunePrefetch(center) {
    var keep = {};
    for (var k = center; k <= center + PREFETCH_AHEAD && k < items.length; k++) {
      if (k >= 0 && items[k]) keep[cloudKey(items[k])] = true;
    }
    var keys = [];
    for (var kk in prefetch) if (Object.prototype.hasOwnProperty.call(prefetch, kk)) keys.push(kk);
    for (var i = 0; i < keys.length; i++) if (!keep[keys[i]]) delete prefetch[keys[i]];
  }

  function failCloud(code) {
    stopSilent();
    releaseWake();
    syncMediaSession();
    emit();
    emitError(code);
  }

  function finishCloudEnd() {
    playing = false; paused = false; idx = -1; pending = null;
    gen++;
    abortAllRequests();
    clearPrefetch();
    stopAudio();
    releaseWake();
    syncMediaSession();
    emit();
    if (handlers.onEnd) { try { handlers.onEnd(endRunStats()); } catch (e) {} }
  }

  function cloudPlayFrom(i, opts) {
    opts = opts || {};
    if (!playing || paused) return;
    if (i >= items.length) { finishCloudEnd(); return; }
    var eff = effectiveEngine();
    if (eff === 'google' && !apiKey) { failCloud('google-missing-key'); return; }
    idx = i;
    var myGen = gen;
    var item = items[i];
    var key = cloudKey(item);
    var p = opts.fresh ? null : (prefetch[key] || null);
    var reused = !!p;
    if (!p) {
      p = loadAudioSafe(item, key);
      // v1.5.8: 받는 중인 요청을 보관 — 일시정지 후 바로 재개해도 같은 절을 두 번 요청하지 않는다
      // v1.6.3: 맵(prefetch[key])에 보관해 재개(resume)가 같은 약속을 다시 찾아 쓸 수 있게 한다
      prefetch[key] = p;
    }
    pending = { i: i, since: Date.now(), gen: myGen, key: key };
    p.then(function (res) {
      if (myGen !== gen || !playing) return;
      if (paused) {
        // v1.5.8: 일시정지 중 실패한 요청은 비우고(재개 때 새로 요청), 성공한 결과는 보관해 재개 때 재사용한다
        if ((!res || !res.ok) && prefetch[key] === p) delete prefetch[key];
        return;
      }
      if (!res || !res.ok) {
        if (prefetch[key] === p) delete prefetch[key];
        if (pending && pending.gen === myGen && pending.i === i) pending = null;
        var err = res && res.err;
        if (err && err.code === 'aborted') {
          // v1.7.9: 재사용한 선요청 약속이 이미 끊겨(aborted) 있었더라도 이 세대가 아직 유효하고 멈추지 않았으면 같은 절을 새로 요청해 재개한다 (이중 방어)
          if (reused && !opts.replayed) { cloudPlayFrom(i, { fresh: true, replayed: true }); }
          return;
        }
        if (eff === 'google' && isGoogleKeyError(err)) {
          // v1.6.7: API 키 무효 — 일시 오류로 우회하지 않고 키를 확인하라는 안내와 함께 정지한다
          failCloud('google-key');
          return;
        }
        if (eff === 'google' && isGoogleFallbackError(err)) {
          // 재생을 멈추지 않고 무료 AI 음성으로 같은 절부터 이어서 재생
          //  v1.5.6: 월 안전 상한('limit')과 인증·결제·할당량 오류(401·402·403·429, 'error')만 이번 달 지속 우회로 저장하고,
          //          네트워크·5xx·시간 초과·잘린 응답(B4) 같은 일시적 오류는 이번 듣기(세션)에서만 우회한다 (저장하지 않아 다음 듣기 때 Google 재시도).
          var gErr = err;
          if (isGoogleLimitError(gErr)) activateGoogleFallback('limit');
          else if (isGoogleHardError(gErr)) activateGoogleFallback('error');
          else activateGoogleSessionFallback('transient');
          cloudPlayFrom(i);
          return;
        }
        failCloud(eff === 'edge' ? edgeErrorCode(err) : googleErrorCode(err));
        return;
      }
      if (prefetch[key] === p) delete prefetch[key];
      if (pending && pending.gen === myGen && pending.i === i) pending = null;
      prefetchAheadFrom(i);
      startAudio(res.blob, i, myGen, item, key, res.cached);
    });
  }

  function startAudio(blob, i, myGen, item, key, cached) {
    if (myGen !== gen || !playing || paused) return;
    var errPlayCode = effectiveEngine() === 'edge' ? 'edge-play' : 'google-play';
    var a = getAudioEl();
    if (!a) { failCloud(errPlayCode); return; }
    detachAudioHandlers(a);
    if (audio && audio !== a) { try { audio.pause(); } catch (e) {} }
    var prevUrl = audioUrl;
    var url;
    try { url = root.URL.createObjectURL(blob); } catch (e) { failCloud(errPlayCode); return; }
    audio = a; audioVerse = i; audioKey = key || '';
    audioUrl = url; pending = null;
    try { a.src = url; } catch (e) {}
    // v1.6.3 (B3): 새 소스를 넣은 뒤에야 이전 절의 ObjectURL 을 해제한다 — 재생 중인 URL 을 먼저 끊지 않는다.
    //              캐시(IndexedDB)의 blob 자체는 건드리지 않는다.
    if (prevUrl && prevUrl !== url) { try { root.URL.revokeObjectURL(prevUrl); } catch (e) {} }
    // v1.5.6: 합성은 1.0 배속이므로 배속은 여기(재생)에서 한 번만 적용한다. preservesPitch(기본 true)로 음높이는 유지
    // v1.5.7: defaultPlaybackRate 도 함께 설정 — 일부 모바일 브라우저가 재생 시작·로드 때 playbackRate 를 1.0 으로 되돌리는 문제 방지
    try { a.defaultPlaybackRate = a.playbackRate = clampRate(rate); } catch (e) {}
    try { a.preservesPitch = true; a.mozPreservesPitch = true; a.webkitPreservesPitch = true; } catch (e) {}

    var started = false;
    var playAttempt = 0;
    // 같은 세대에서 이미 재생 오류 후 새로 받아 온 음성이면 다시 한 번 더 새로 받지 않는다 (B6)
    var errRetried = (lastPlayErrorRetry.gen === myGen && lastPlayErrorRetry.idx === i);
    function live() { return myGen === gen && playing && audio === a && audioVerse === i; }
    // v1.6.4: 현재 <audio> 재생 위치를 진행률로 알린다 — duration 이 0·NaN·Infinity 이면 알리지 않는다
    function emitAudioProgress() {
      if (!live() || paused) return;
      var d = Number(a.duration);
      if (!isFinite(d) || d <= 0) return;
      var ct = Number(a.currentTime);
      if (!isFinite(ct) || ct < 0) ct = 0;
      emitProgress(ct / d, { index: i, item: item, currentTime: ct, duration: d, engine: effectiveEngine() });
    }
    // v1.6.4: 재생 중에는 120ms 마다 한 번 더 알린다 (timeupdate 는 초당 4회 정도라 스크롤이 끊겨 보임).
    //          일시정지·정지·종료·오류·절 전환이 되면 live() 검사로 즉시 멈춘다.
    function startProgressTimer() {
      if (progressTimer) return;
      progressTimer = setInterval(function () {
        if (!live() || paused) { stopProgressTimer(); return; }
        emitAudioProgress();
      }, PROGRESS_INTERVAL_MS);
    }
    function markStart() {
      if (!live()) return;
      if (paused) {
        // v1.5.4: 알림 바·유선 이어폰 등 외부에서 재생이 다시 시작되면 일시정지 상태를 해제로 동기화
        if (a.ended) return;
        paused = false;
        acquireWake();
        startProgressTimer();
        if (!started) {
          started = true;
          errStreak = 0;
          markPlayed(i);   // v1.5.6: 이번 듣기에서 실제로 재생한 절로 기록
          noteResume(item);
          updateMediaMetadata(item, i);
          if (handlers.onVerse) { try { handlers.onVerse(i, item); } catch (e) {} }
        }
        syncMediaSession();
        emit();
        return;
      }
      if (started) { startProgressTimer(); return; }
      started = true;
      errStreak = 0;
      markPlayed(i);   // v1.5.6: 이번 듣기에서 실제로 재생한 절로 기록
      noteResume(item);
      updateMediaMetadata(item, i);
      syncMediaSession();
      emit();
      startProgressTimer();
      if (handlers.onVerse) { try { handlers.onVerse(i, item); } catch (e) {} }
    }
    // v1.6.3 (B5): play() 가 재시도 후에도 거부(자동재생·포커스 차단 등) → '듣는 중'으로 보이지 않게 실제 상태를 일시정지로 맞춘다.
    //              이어 듣기 위치와 현재 절은 그대로 두어 '계속 듣기' 한 번으로 같은 절부터 재생된다.
    function reflectPlaybackBlocked() {
      if (myGen !== gen || !playing) return;
      if (!paused) { paused = true; releaseWake(); }
      try { a.pause(); } catch (e) {}
      syncMediaSession();
      emit();
    }
    function attemptPlay() {
      if (!live() || paused) return;
      var pr = null;
      try { pr = a.play(); } catch (e) { failCloud(errPlayCode); return; }
      if (pr && typeof pr.then === 'function') {
        pr.then(function () { markStart(); }, function (e) {
          if (!live() || paused) return;   // 사용자 일시정지·정지로 인한 거부는 그대로 둔다
          if (e && e.name === 'AbortError') {
            if (playAttempt < 1) {
              playAttempt++;
              setTimeout(function () { if (live() && !paused) attemptPlay(); }, PLAY_ABORT_RETRY_DELAY_MS);
              return;
            }
            reflectPlaybackBlocked();
            return;
          }
          failCloud(errPlayCode);
        });
      } else {
        markStart();
      }
    }
    a.onplaying = markStart;
    a.onplay = markStart;
    // v1.6.4: timeupdate — 재생 위치가 움직일 때마다 진행률을 알린다 (live() 와 paused 를 확인)
    a.ontimeupdate = function () {
      if (!live() || paused) return;
      emitAudioProgress();
    };
    a.onpause = function () {
      // v1.5.4: OS/백그라운드/알림/오디오 포커스 상실로 외부에서 일시정지된 경우 UI 상태를 맞춘다
      stopProgressTimer();   // v1.6.4: 일시정지되면 진행률 타이머도 바로 멈춘다
      if (!live() || paused || a.ended) return;
      paused = true;
      releaseWake();
      syncMediaSession();
      emit();
    };
    a.onended = function () {
      if (myGen !== gen || audio !== a || audioVerse !== i) return;
      stopProgressTimer();   // v1.6.4: 절이 끝나면 진행률 타이머를 바로 멈춘다
      // 이미 다음 절(idx+1)을 받으러 들어간 상태에서 ended 가 또 들어오면 두 번 넘어가지 않는다
      if (pending && pending.gen === gen && pending.i === i + 1) return;
      pending = null;
      // v1.6.3 (B3): ObjectURL 은 다음 절의 새 소스를 넣을 때(또는 stopAudio 에서) 해제한다
      if (!playing || paused) return;
      cloudPlayFrom(i + 1);
    };
    a.onerror = function () {
      if (myGen !== gen || audio !== a || audioVerse !== i) return;
      stopProgressTimer();   // v1.6.4: 재생 오류가 나면 진행률 타이머를 멈춘다
      // v1.6.3 (B6): 재생 오류가 난 음성은 캐시에서 지우고, 같은 절을 한 번 새로 받아 다시 시도한다
      var badKey = key || '';
      if (badKey) evictCacheKey(badKey);
      if (audioKey === badKey) audioKey = '';
      if (!errRetried) {
        lastPlayErrorRetry = { gen: myGen, idx: i };
        if (playing && !paused) { cloudPlayFrom(i, { fresh: true }); return; }
      }
      failCloud(errPlayCode);
    };
    attemptPlay();
  }

  // ── 기기 내장: 본문 읽기 ─────────────────────────────────────────────
  function speakFrom(i) {
    stopDeviceProgressTimer();   // v1.6.4: 절이 바뀌면 이전 절의 진행률 타이머를 멈춘다
    deviceUtter = null;
    deviceBoundarySeen = false;
    if (!playing || paused) return;
    if (i >= items.length) {
      playing = false; paused = false; idx = -1;
      releaseWake();
      emit();
      if (handlers.onEnd) { try { handlers.onEnd(endRunStats()); } catch (e) {} }
      return;
    }
    idx = i;
    var myGen = gen;
    var text = items[i].text;
    var textLen = Math.max(1, String(text || '').length);
    var item = items[i];
    try {
      var u = makeUtterance(text, selectedVoiceURI, rate);
      deviceUtter = u;
      function deviceLive() { return myGen === gen && playing && !paused && deviceUtter === u; }
      function emitDeviceProgress(ratio, elapsedSec) {
        emitProgress(ratio, { index: i, item: item, currentTime: elapsedSec, duration: deviceEstDur, engine: 'device' });
      }
      // v1.6.4: 기기 음성은 실제 duration 이 없다 — 재생 배속과 글자 수로 예상 길이를 계산해 진행률을 추정한다.
      //          onboundary(charIndex) 가 오면 그쪽이 우선이고 이 추정 타이머는 바로 멈춘다.
      function startDeviceTimer() {
        stopDeviceProgressTimer();
        deviceEstDur = Math.max(1, textLen / (DEVICE_CHARS_PER_SEC * clampRate(rate)));
        deviceStartAt = Date.now();
        deviceProgressTimer = setInterval(function () {
          if (!deviceLive() || deviceBoundarySeen) { stopDeviceProgressTimer(); return; }
          var elapsed = Math.max(0, (Date.now() - deviceStartAt) / 1000);
          emitDeviceProgress(Math.min(0.98, elapsed / deviceEstDur), elapsed);
        }, DEVICE_PROGRESS_MS);
      }
      u.onstart = function () {
        if (myGen !== gen) return;
        errStreak = 0;
        markPlayed(i);   // v1.5.6: 이번 듣기에서 실제로 재생한 절로 기록
        noteResume(items[i]);
        emit();
        startDeviceTimer();   // v1.6.4: 절 시작부터 진행률 알림
        if (handlers.onVerse) { try { handlers.onVerse(i, items[i]); } catch (e) {} }
      };
      // v1.6.4: 단어 경계 이벤트가 오면 charIndex / 글자수 로 실제 진행률을 알린다
      u.onboundary = function (ev) {
        if (!deviceLive()) return;
        var ci = ev && typeof ev.charIndex === 'number' && isFinite(ev.charIndex) ? ev.charIndex : 0;
        deviceBoundarySeen = true;
        stopDeviceProgressTimer();
        var ratio = ci / textLen;
        if (!(deviceEstDur > 0)) deviceEstDur = Math.max(1, textLen / (DEVICE_CHARS_PER_SEC * clampRate(rate)));
        emitDeviceProgress(ratio, deviceEstDur * clamp01(ratio));
      };
      u.onend = function () {
        if (deviceUtter === u) { stopDeviceProgressTimer(); deviceUtter = null; }
        if (myGen !== gen || !playing || paused) return;
        speakFrom(i + 1);
      };
      u.onerror = function (ev) {
        if (deviceUtter === u) { stopDeviceProgressTimer(); deviceUtter = null; }
        if (myGen !== gen || !playing || paused) return;
        var err = ev && ev.error ? ev.error : 'error';
        if (err === 'interrupted' || err === 'canceled') return;
        errStreak++;
        emitError(err);
        if (errStreak >= 5) {
          stop();
          // v1.6.7: 5회 연속 오류로 기기 음성이 멈출 때 조용히 끝나지 않고 분명한 안내를 남긴다
          emitError('device-stopped');
          return;
        }
        // 이 절은 건너뛰고 다음 절 시도
        var nextGen = ++gen;
        setTimeout(function () { if (nextGen === gen && playing && !paused) speakFrom(i + 1); }, 200);
      };
      synth.speak(u);
      emit();
    } catch (e) {
      stopDeviceProgressTimer();
      stop();
      emitError(String(e && e.message || e));
    }
  }

  // ── 공개 제어 ────────────────────────────────────────────────────────
  function isSupported() {
    return isCloud() ? cloudSupported : deviceSupported;
  }

  function start(list, startIndex, opts) {
    if (!isSupported()) return false;
    opts = opts || {};
    setupMediaSession();
    stopSilent();
    items = (list || []).filter(function (x) { return x && String(x.text || '').trim(); });
    if (!items.length) return false;
    idx = Math.max(0, Math.min(items.length - 1, startIndex || 0));
    playing = true; paused = false; errStreak = 0;
    if (opts.rate) rate = clampRate(opts.rate);
    chapterBook = opts.book != null ? opts.book : 0;
    chapterNo = opts.chapter != null ? opts.chapter : 0;
    chapterVer = opts.ver != null ? String(opts.ver) : '';   // v1.5.6: 번역본별 캐시 분리
    chapterBookName = opts.bookName != null ? String(opts.bookName) : '';        // v1.6.3: MediaSession 제목용
    chapterTransName = opts.translationName != null ? String(opts.translationName) : '';   // v1.6.3: MediaSession 앨범용
    // v1.5.6: 새로 듣기를 시작할 때마다 일시적(세션) 우회를 풀어 Google 을 다시 시도한다. 이번 달 지속 우회(limit·error)는 그대로.
    // v1.6.3 (B8): 장 자동 넘김(keepSessionFallback:true)에서는 이번 듣기의 일시 우회를 그대로 유지한다 —
    //              장이 바뀔 때마다 Google 을 다시 시도해 503→우회·안내 토스트를 반복하지 않게. 수동으로 듣기를 시작할 때만 해제.
    if (!opts.keepSessionFallback) clearGoogleSessionFallback();
    played = {}; playedCount = 0; runTotal = items.length; lastRun = null;
    progressLast.index = -1; progressLast.ratio = -1;   // v1.6.4: 새 듣기에서 진행률 중복 억제 초기화
    acquireWake();
    gen++;
    var myGen = gen;

    if (isCloud()) {
      if (!cloudSupported) {
        playing = false; paused = false; idx = -1;
        releaseWake();
        emit();
        return false;
      }
      var eff = effectiveEngine();
      // v1.6.9: 월 안전 상한·오류로 무료 AI 음성(edge)으로 자동 전환 중이면 API 키가 없어도 그대로 재생한다
      if (engine === 'google' && eff === 'google' && !apiKey) {
        playing = false; paused = false; idx = -1;
        releaseWake();
        emit();
        return false;
      }
      // 이번 달 한도 초과/오류로 이미 우회 상태면 새 듣기 시작 때 한 번만 안내한다
      if (engine === 'google' && eff === 'edge' && googleFallback && !fallbackNoticeShown) {
        fallbackNoticeShown = true;
        if (handlers.onFallback) { try { handlers.onFallback({ reason: googleFallbackReason || 'limit', to: 'edge' }); } catch (e) {} }
      }
      syncMediaSession();
      emit();
      cloudPlayFrom(idx);
      return true;
    }

    previewUtter = null;
    try { synth.cancel(); } catch (e) {}
    syncMediaSession();
    // cancel 직후 일부 브라우저에서 바로 speak 가 무시되는 문제 회피용 짧은 지연
    setTimeout(function () {
      if (myGen === gen && playing && !paused) speakFrom(idx);
    }, 60);
    emit();
    return true;
  }

  function stopSilent() {
    gen++;
    previewUtter = null;
    stopProgressTimer();        // v1.6.4: 진행률 타이머 정리
    stopDeviceProgressTimer();
    deviceUtter = null;
    deviceBoundarySeen = false;
    progressLast.index = -1; progressLast.ratio = -1;
    abortAllRequests();     // v1.6.3 (B1): 진행 중인 요청·재시도 백오프를 실제로 끊는다 (err.code='aborted' → 우회·재시도 없음)
    clearPrefetch();        // v1.6.3: 앞으로 받아 두던 3절 선요청도 버린다
    pending = null;
    stopAudio();
    stopPreviewAudio();
    try { if (synth) synth.cancel(); } catch (e) {}
    playing = false; paused = false; idx = -1;
    previewPausedMain = false;
    syncMediaSession();
  }

  function stop() {
    stopSilent();
    releaseWake();
    syncMediaSession();
    emit();
  }

  function pause() {
    if (!playing || paused) return;
    paused = true;
    if (isCloud()) {
      if (audio) { try { audio.pause(); } catch (e) {} }
      stopProgressTimer();   // v1.6.4: 일시정지하면 진행률 타이머를 바로 멈춘다
      // 진행 중인 합성 요청은 paused 검사에서 재생되지 않는다
    } else {
      gen++;
      previewUtter = null;
      stopDeviceProgressTimer();   // v1.6.4
      deviceUtter = null;
      try { synth.cancel(); } catch (e) {}
    }
    releaseWake();
    syncMediaSession();
    emit();
  }

  function resume() {
    if (!playing || !paused) return;
    paused = false;
    previewPausedMain = false;   // v1.6.7: 본문을 직접 재개하면 미리 듣기 자동 재개 상태는 끝난다
    stopPreviewAudio();   // v1.5.8: 미리 듣기와 본문이 겹쳐 들리지 않게
    acquireWake();
    if (isCloud()) {
      syncMediaSession();
      emit();
      prefetchAheadFrom(idx);   // v1.6.3: 일시정지 때문에 멈췄던 3절 선요청 체인을 재개와 함께 다시 이어 간다
      if (audio && audioVerse === idx && !audio.ended) {
        var pr = null;
        try { pr = audio.play(); } catch (e) { cloudPlayFrom(idx); return; }
        if (pr && typeof pr.then === 'function') {
          pr.catch(function () { if (playing && !paused && isCloud()) cloudPlayFrom(idx); });
        }
        return;
      }
      gen++;   // v1.5.8: 일시정지 전 요청의 콜백은 무시 (같은 절이 두 번 시작되는 문제)
      cloudPlayFrom(idx);
      return;
    }
    gen++;
    var myGen = gen;
    var at = idx;
    syncMediaSession();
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
    if (changed && playing) {
      if (isCloud()) {
        // v1.5.6: 합성은 항상 1.0 배속이고 캐시 키에 배속이 없다 — 재생 중인 절과 다음 절 모두
        //          같은 음성을 audio.playbackRate = clampRate(rate) 로만 즉시 배속 조절한다 (재합성 불필요)
        if (audio) { try { audio.defaultPlaybackRate = audio.playbackRate = clampRate(rate); } catch (e) {} }
      } else if (!paused) {
        // 듣는 중 배속을 바꾸면 현재 절부터 새 배속으로 다시 읽는다
        gen++;
        var myGen = gen, at = idx;
        try { synth.cancel(); } catch (e) {}
        setTimeout(function () { if (myGen === gen && playing && !paused) speakFrom(at); }, 60);
      }
    }
    emit();
  }

  // ── 음성 미리 듣기 ───────────────────────────────────────────────────
  // v1.6.3 (B7): 미리 듣기 실패는 'preview-' 접두사 오류 코드로 알린다 — app.js 가 본문 듣기 오류와 구분해
  //              ttsPos(듣던 장·절)·자동 넘김·100% 완독 판정을 건드리지 않는다.
  //              미리 듣기 때문에 잠시 멈춰 둔 본문 듣기는 실패하면 원래대로 이어서 듣게 한다.
  function previewFailed(code) {
    // v1.6.7: 미리 듣기가 실제로 멈춰 둔 본문 듣기(previewPausedMain)만 되살린다 —
    //          사용자가 이미 직접 일시정지해 둔 본문은 미리 듣기 실패로 갑자기 재생되지 않는다.
    var resumeMain = previewPausedMain;
    previewPausedMain = false;
    emitError('preview-' + code);
    if (resumeMain && playing && paused && isCloud() && !previewAudio) resume();
  }

  // v1.7.9: 미리 듣기 정상 종료 — 미리 듣기 때문에 멈춰 둔 본문 듣기(previewPausedMain === true)를 resume() 으로 이어 준다.
  //          그 사이 사용자가 직접 정지·일시정지했거나 본문을 직접 재개했으면 previewPausedMain 이 false 라 건드리지 않는다.
  function previewSucceeded() {
    var resumeMain = previewPausedMain;
    previewPausedMain = false;
    stopPreviewAudio();
    if (resumeMain && playing && paused) resume();
  }

  // v1.7.9: 미리 듣기 시작 전에 본문 듣기 중이면 잠시 멈춘다.
  //          연속 미리 듣기에서 이미 previewPausedMain === true 이면 false 로 덮어쓰지 않고 그대로 유지한다.
  function holdMainForPreview() {
    if (previewPausedMain) return;
    if (playing && !paused) { pause(); previewPausedMain = true; }
  }

  function playPreviewBlob(blob, myGen, errCode, useRate) {
    if (myGen !== previewGen) return;
    var url;
    try { url = root.URL.createObjectURL(blob); } catch (e) { previewFailed(errCode); return; }
    previewUrl = url;
    var a = null;
    try { a = new root.Audio(); } catch (e) { a = null; }
    if (!a) { try { a = root.document.createElement('audio'); } catch (e2) { a = null; } }
    if (!a) { stopPreviewAudio(); previewFailed(errCode); return; }
    previewAudio = a;
    try { a.src = url; } catch (e) {}
    // v1.5.6: 미리 듣기도 합성은 1.0 배속이라 재생할 때 배속을 적용한다
    // v1.5.7: defaultPlaybackRate 도 함께 설정 (재생 시작·로드 때 배속이 1.0 으로 되돌아가는 문제 방지)
    try { a.defaultPlaybackRate = a.playbackRate = clampRate(useRate != null ? useRate : 1.0); } catch (e) {}
    try { a.preservesPitch = true; a.mozPreservesPitch = true; a.webkitPreservesPitch = true; } catch (e) {}
    a.onended = function () {
      // v1.7.9: 미리 듣기가 정상 종료되면 멈춰 둔 본문 듣기를 이어 준다
      if (previewAudio === a) previewSucceeded();
    };
    a.onerror = function () {
      if (previewAudio !== a || myGen !== previewGen) return;
      stopPreviewAudio();
      previewFailed(errCode);
    };
    var pr = null;
    try { pr = a.play(); } catch (e) { stopPreviewAudio(); previewFailed(errCode); return; }
    if (pr && typeof pr.then === 'function') {
      pr.catch(function () { if (previewAudio === a && myGen === previewGen) { stopPreviewAudio(); previewFailed(errCode); } });
    }
  }

  function preview(voiceUriOrName, previewRate) {
    // v1.6.9: 실제 재생 엔진(effectiveEngine) 기준 — Google 자동 전환 중이면 미리 듣기도 무료 AI 음성으로
    var eff = effectiveEngine();
    if (eff === 'edge') {
      if (!edgeSupported) return false;
      var evname = isValidEdgeVoice(voiceUriOrName) ? String(voiceUriOrName) : edgeVoice;
      var er = clampRate(previewRate != null ? previewRate : 1.0);
      try {
        holdMainForPreview();
        stopPreviewAudio();
        var emyGen = previewGen;
        requestEdgeAudio(PREVIEW_TEXT, evname).then(function (blob) {
          if (emyGen !== previewGen) return;
          playPreviewBlob(blob, emyGen, 'edge-play', er);
        }, function (err) {
          if (emyGen !== previewGen) return;
          previewFailed(edgeErrorCode(err));
        });
        return true;
      } catch (e) { return false; }
    }

    if (eff === 'google') {
      if (!apiKey) return false;
      var vname = (voiceUriOrName && /^ko-KR-/.test(String(voiceUriOrName))) ? String(voiceUriOrName) : googleVoice;
      var r = clampRate(previewRate != null ? previewRate : 1.0);
      try {
        holdMainForPreview();
        stopPreviewAudio();
        var myGen = previewGen;
        requestGoogleAudio(PREVIEW_TEXT, vname, apiKey).then(function (blob) {
          if (myGen !== previewGen) return;
          playPreviewBlob(blob, myGen, 'google-play', r);
        }, function (err) {
          if (myGen !== previewGen) return;
          previewFailed(googleErrorCode(err));
        });
        return true;
      } catch (e) { return false; }
    }

    if (!deviceSupported) return false;
    try {
      holdMainForPreview();
      stopPreviewAudio();
      previewUtter = null;
      try { synth.cancel(); } catch (e) {}
      var dGen = previewGen;
      var u = makeUtterance(PREVIEW_TEXT, voiceUriOrName || selectedVoiceURI, previewRate != null ? previewRate : 1.0);
      previewUtter = u;
      u.onstart = function () { errStreak = 0; };
      u.onend = function () {
        if (previewUtter === u) previewUtter = null;
        if (dGen !== previewGen) return;   // 이미 다른 미리 듣기·정지로 바뀐 옛 발화
        previewSucceeded();   // v1.7.9: 기기 내장 음성 미리 듣기 정상 종료 → 멈춰 둔 본문 듣기 재개
      };
      u.onerror = function () { if (previewUtter === u) previewUtter = null; };
      setTimeout(function () {
        if (previewUtter !== u) return;
        try { synth.speak(u); } catch (e) { previewUtter = null; }
      }, 60);
      return true;
    } catch (e) { return false; }
  }

  function errorMessage(code) {
    code = String(code || '');
    if (/^preview-/.test(code)) code = code.slice(8);   // v1.6.3 (B7): 미리 듣기 오류도 같은 문구로 안내
    if (code === 'edge-http-400') return '무료 AI 음성 요청 오류(400) · 잠시 후 다시 시도해 주세요';
    if (code === 'edge-http-429') return '무료 AI 음성 서버가 잠시 바쁩니다(429) · 잠시 후 다시 시도하거나 기기 내장 음성으로 바꿔 주세요';
    if (/^edge-http-5/.test(code)) return '무료 AI 음성 서버 오류(' + code.slice(-3) + ') · 잠시 후 다시 시도하거나 기기 내장 음성으로 바꿔 주세요';
    if (/^edge-http-/.test(code)) return '무료 AI 음성 요청 오류(' + code.slice(-3) + ') · 잠시 후 다시 시도해 주세요';
    if (code === 'edge-no-audio') return '무료 AI 음성이 음성을 반환하지 않았습니다 · 다시 시도해 주세요';
    if (code === 'edge-timeout') return '무료 AI 음성 응답이 너무 늦습니다 · 잠시 후 다시 시도해 주세요';
    if (code === 'edge-bad-response') return '무료 AI 음성 응답이 불완전했습니다 · 다시 시도해 주세요';
    if (code === 'edge-network') return '무료 AI 음성 서버에 연결하지 못했습니다 · 인터넷 연결을 확인해 주세요';
    if (code === 'edge-play') return '무료 AI 음성을 재생하지 못했습니다 · 다시 시도해 주세요';
    if (/^edge-/.test(code)) return '무료 AI 음성 오류 · 잠시 후 다시 시도해 주세요';

    if (code === 'google-missing-key') return 'Google Cloud API 키를 먼저 입력해 주세요 (설정 → 소리 내어 읽기)';
    if (code === 'google-key') return 'Google API 키를 확인해 주세요 · 설정 → 소리 내어 읽기에서 키를 다시 입력해 주세요';
    if (code === 'google-safe-limit') return 'Google 무료 안전 상한에 도달했습니다 · 무료 AI 음성으로 자동 전환합니다';
    if (code === 'google-http-400') return 'Google TTS 요청 오류(400) · API 키와 목소리·배속 설정을 확인해 주세요';
    if (code === 'google-http-401' || code === 'google-http-403') {
      return 'Google TTS 인증 오류(' + code.slice(-3) + ') · API 키 제한과 Text-to-Speech API 사용 설정을 확인해 주세요';
    }
    if (code === 'google-http-429') return 'Google TTS 무료 할당량을 초과했습니다(429) · 무료 AI 음성으로 자동 전환합니다';
    if (/^google-http-5/.test(code)) return 'Google TTS 서버 오류(' + code.slice(-3) + ') · 잠시 후 다시 시도해 주세요';
    if (code === 'google-no-audio') return 'Google TTS가 음성을 반환하지 않았습니다 · 다시 시도해 주세요';
    if (code === 'google-timeout') return 'Google TTS 응답이 너무 늦습니다 · 잠시 후 다시 시도해 주세요';
    if (code === 'google-bad-response') return 'Google TTS 응답이 불완전했습니다 · 다시 시도해 주세요';
    if (code === 'google-network') return 'Google TTS에 연결하지 못했습니다 · 인터넷 연결을 확인해 주세요';
    if (code === 'google-play') return 'Google TTS 음성을 재생하지 못했습니다 · 다시 시도해 주세요';
    if (code === 'device-stopped') return '기기 내장 음성으로 읽지 못해 멈췄습니다 · 다른 음성을 고르거나 설정에서 무료 AI 음성으로 바꿔 보세요';
    return 'Google TTS 오류 · 잠시 후 다시 시도해 주세요';
  }

  function current() { return { index: idx, item: items[idx] || null, total: items.length }; }

  function init(h) {
    handlers = h || {};
    setupMediaSession();   // v1.6.3 (B3): 잠금화면·알림 미디어 컨트롤 (지원하지 않는 브라우저는 조용히 건너뜀)
    if (deviceSupported) {
      bindVoices();
      refreshVoices();
      if (voices.length) emitVoices();
    }
  }

  root.BTTS = {
    isSupported: isSupported,
    isDeviceSupported: function () { return deviceSupported; },
    isGoogleSupported: function () { return googleSupported; },
    isEdgeSupported: function () { return edgeSupported; },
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
    // 음성(목소리) 선택 — 기기 내장 음성
    getVoices: getVoices,
    refreshVoices: refreshVoices,
    setVoice: function (uri) { selectedVoiceURI = uri ? String(uri) : ''; },
    getVoice: function () { return selectedVoiceURI; },
    // 음성 엔진 ('device' | 'edge' | 'google')
    setEngine: function (e) { if (e === 'device' || e === 'edge' || e === 'google') engine = e; },
    getEngine: function () { return engine; },
    // Google Cloud TTS 설정
    // v1.5.7: API 키가 바뀌면 Google 인증·결제·할당량 오류('error') 우회와 이번 듣기(세션) 우회를 자동으로 풀어 새 키로 다시 시도한다.
    //          이번 달 사용 글자 수(chars)는 그대로 두고, 월 안전 상한('limit') 우회는 해제하지 않는다.
    setApiKey: function (k) {
      var next = k ? String(k).trim() : '';
      if (next === apiKey) return;
      apiKey = next;
      clearGoogleSessionFallback();
      clearPrefetch();   // v1.6.3: 옛 키로 받아 두던 선요청은 버린다
      if (googleFallback && googleFallbackReason === 'error') {
        root.BTTS.retryGoogle();   // 지속 우회 기록만 해제(글자 수 유지) + onUsage 로 설정 화면 갱신
      } else if (handlers.onUsage) {
        try { handlers.onUsage(); } catch (e) {}
      }
    },
    getApiKey: function () { return apiKey; },
    setGoogleVoice: function (n) {
      if (!n) return;
      n = String(n);
      for (var i = 0; i < GOOGLE_VOICES.length; i++) if (GOOGLE_VOICES[i].name === n) { googleVoice = n; return; }
    },
    getGoogleVoice: function () { return googleVoice; },
    GOOGLE_VOICES: GOOGLE_VOICES.slice(),
    // Google Cloud TTS 월간 안전 상한 · 자동 전환 (v1.5.3)
    GOOGLE_USAGE_KEY: GOOGLE_USAGE_KEY,
    GOOGLE_SAFE_CAPS: GOOGLE_SAFE_CAPS,
    googleVoiceFamily: googleVoiceFamily,
    getGoogleUsage: function (voiceName) {
      var family = googleVoiceFamily(voiceName || googleVoice);
      var rec = loadGoogleUsage();
      syncGoogleFallback();
      return {
        month: rec.month,
        family: family,
        used: rec.chars[family] || 0,
        chars: { neural: rec.chars.neural, wavenet: rec.chars.wavenet },
        cap: googleCapFor(family),
        caps: { neural: GOOGLE_SAFE_CAPS.neural, wavenet: GOOGLE_SAFE_CAPS.wavenet },
        fallback: googleFallback === true,
        fallbackReason: googleFallbackReason || '',
        sessionFallback: googleSessionFallback,
        sessionFallbackReason: googleSessionReason || '',
        engine: engine,
        effectiveEngine: effectiveEngine()
      };
    },
    // v1.5.6: 이번 달 지속 우회(인증·결제·할당량 오류 등)만 해제하고 이번 달 사용 글자 수는 그대로 둔다
    retryGoogle: function () {
      clearGoogleSessionFallback();
      googleFallback = false; googleFallbackReason = ''; fallbackNoticeShown = false;
      var rec = loadGoogleUsage();
      rec.fallback = false; rec.fallbackReason = '';
      saveGoogleUsage(rec);
      clearPrefetch();
      if (handlers.onUsage) { try { handlers.onUsage(); } catch (e) {} }
      return rec;
    },
    // v1.5.6: 마지막으로 끝난 듣기의 재생 절 통계 { played, total, ratio, counted }
    getLastRun: function () { return lastRun; },
    READ_MIN_RATIO: READ_MIN_RATIO,
    SYNTH_RATE: SYNTH_RATE,
    resetGoogleUsage: function () {
      googleFallback = false; googleFallbackReason = ''; fallbackNoticeShown = false; lastUsageMonth = '';
      clearGoogleSessionFallback();
      var rec;
      try {
        if (root.BStore && typeof root.BStore.googleUsageReset === 'function') rec = root.BStore.googleUsageReset();
        else {
          if (root.localStorage) root.localStorage.removeItem(GOOGLE_USAGE_KEY);
          rec = blankGoogleUsage();
        }
      } catch (e) { rec = blankGoogleUsage(); }
      if (handlers.onUsage) { try { handlers.onUsage(); } catch (e) {} }
      return rec;
    },
    // 무료 AI 음성 설정 (v1.3.0)
    setEdgeVoice: function (n) {
      if (isValidEdgeVoice(n)) edgeVoice = String(n);
    },
    getEdgeVoice: function () { return edgeVoice; },
    EDGE_VOICES: EDGE_VOICES.slice(),
    EDGE_URL: EDGE_TTS_URL,
    PREVIEW_TEXT: PREVIEW_TEXT,
    errorMessage: errorMessage,
    clearPrefetch: clearPrefetch,
    preview: preview
  };
})(typeof window !== 'undefined' ? window : globalThis);
