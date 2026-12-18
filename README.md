# 📖 신구약 성경읽기 v1.3.0

개역한글(1961, Public Domain) 66권 전체를 오프라인에서 읽는 **PWA(설치형 웹앱)**입니다.
휴대폰 세로 화면에 맞춘 읽기 화면, 365일 통독표, 소리 내어 읽기(기기 내장 음성 + **무료 AI 음성** + **Google Cloud AI 음성**, 배속 0.6x~2.0x),
자동 스크롤, 형광펜·북마크·묵상 메모, 본문 검색, 내 성경 파일 불러오기(기기 로컬 저장), 백업/복원을 담았습니다.

---

## 1. 설치와 실행

- **웹 호스팅**(GitHub Pages, Vercel 등 HTTPS 주소)에 올리면 첫 방문 때 서비스 워커가
  앱 전체(본문 포함)를 캐시해 **인터넷 없이도** 열립니다.
- Android Chrome: 주소창 메뉴 → **홈 화면에 추가** (또는 설치 배너)
- iPhone Safari: 공유 → **홈 화면에 추가**
- 한 번 열어 두면 비행기 모드에서도 읽기·검색·통독표·메모가 모두 동작합니다.
- 추후 GitHub + Vercel 배포 → Bubblewrap TWA로 `APK` 빌드(주소창 없는 앱)로 이어 갈 수 있도록
  `manifest.json`(standalone, 아이콘 192/512/maskable), `sw.js`, `vercel.json`을 갖추었습니다.

---

## 2. 주요 기능

| 기능 | 설명 |
|---|---|
| **목차 & 빠른 이동** | 구약(39권)/신약(27권) 탭, 책을 누르면 장 그리드가 펼쳐짐. 이전 장/다음 장 버튼, 좌우 스와이프, ←/→ 키, 하단 내비게이션 |
| **읽기 화면** | 글자 크기 9단계(15~30px), 줄간격 5단계, 라이트/세피아/다크 테마, 절 번호 표시, 절 단위 터치 선택 |
| **내 성경 불러오기** | JSON·TXT 성경 파일을 파싱해 **IndexedDB(이 기기)에만** 저장. 상단 번역본 칩에서 `개역한글 ↔ 내 번역본` 전환. 외부 전송 없음 |
| **통독 체크 & 365일 통독표** | 장마다 읽음 완료 체크, 구약/신약/전체 진행률, 1~365일차 분량(하루 3~4장) 바로 열기·완료 체크, 오늘 일차 표시 |
| **소리 내어 읽기** | **음성 엔진 선택**: ① 기기 내장 음성(Web Speech API · 오프라인) ② **무료 AI 음성**(카드·API 키 불필요 · 한국어 Neural 낭독 · 온라인) ③ **Google Cloud AI 음성**(Neural2 / WaveNet · 온라인). 절 단위 하이라이트·자동 스크롤, 재생/일시정지/정지, 배속 **0.6x~2.0x**(11단계), 다음 장 자동 넘김(기본 켜짐), WakeLock으로 화면 꺼짐 방지 |
| **무료 AI 음성 (v1.3.0)** | 설정에서 **무료 AI 음성**을 고르면 **카드 등록·가입·API 키 없이** 바로 목소리(선희 · 여성 차분한 낭독 / 인준 · 남성 차분한 낭독 / 현수 · 남성 다국어 낭독)를 선택하고 **미리 듣기** 후 본문을 들을 수 있습니다. Cloudflare Worker(`https://bible-tts.pws72580491.workers.dev`)가 Edge ReadAloud TTS로 절 단위 MP3를 합성해 돌려주며, 합성 음성은 Google AI 음성과 같은 IndexedDB 캐시(LRU 300절)에 저장되고 다음 절을 미리 요청(prefetch)합니다. 오류(400/429/5xx·네트워크) 시 알기 쉬운 안내 후 정지 |
| **Google Cloud AI 음성** | 설정에서 Google Cloud API 키(`type=password`, 보기/숨기기 토글, **localStorage에만 저장**)와 한국어 AI 목소리(ko-KR-Neural2-A/B/C, ko-KR-Wavenet-A/B/C/D)를 고르고 **미리 듣기**. 절을 합성한 MP3는 IndexedDB(`korea-bible-db` → `tts_audio`)에 **최근 300절 LRU 캐시**되어 같은 절·목소리·배속은 API를 다시 호출하지 않음(설정에서 「AI 음성 캐시 비우기」). 다음 절 1개를 미리 요청(prefetch)해 공백 최소화. 키 미입력·400/403/429·네트워크 오류 시 알기 쉬운 안내 후 정지 |
| **상단 바 듣기 버튼** | 읽기 화면 상단 헤더의 🔊 듣기 버튼으로 스크롤 없이 바로 현재 장 재생/일시정지 |
| **음성(목소리) 선택** | 기기에 설치된 한국어 음성 목록을 불러와 설정에서 고르고 **미리 듣기**. 고른 voiceURI는 localStorage(`kb.settings.v1`)에 저장 |
| **자동 스크롤** | 소리 없이 눈으로 읽을 때 읽기 화면 오른쪽 아래 「자동 스크롤」 버튼으로 시작·일시정지·정지, 속도 0.5x~3.0x 조절. 장 끝에서 정지하거나 다음 장으로 이어서 넘어가기(설정), 듣기 중 현재 절 따라가기 ON/OFF(기본 ON) |
| **북마크 · 형광펜 · 메모** | 절을 탭해 형광펜 4색, 북마크, 짧은 묵상 메모 저장 → 보관함에서 모아보기·삭제·바로 이동 |
| **본문 검색** | 현재 번역본 전체에서 키워드 검색(구약/신약/권별 필터), 결과 탭 시 해당 장·절로 이동 |
| **백업/복원** | 읽음 기록·북마크·형광펜·메모·설정을 JSON 파일로 내보내기/불러오기(합치기) |

### 내 성경 파일로 불러올 수 있는 형식

**TXT** — 아래 흔한 한국어 성경 텍스트 형식을 모두 인식합니다.

```
창세기 1:1 태초에 하나님이 천지를 창조하시니라
창1:2 땅이 혼돈하고 공허하며
창세기 1장 3절 하나님이 가라사대 빛이 있으라
1 사무엘상 1:1 에브라임 산지에 ...
삼상 1:2 그에게 두 아내가 있으니 ...

=== 출애굽기 ===
1장
1 야곱의 아들들의 이름은 이러하니
2 르우벤과 시므온과
```

- `창1:1 …`, `창세기 1:1 …`, `1:1 …` (앞에 책 표제가 있을 때), `창세기 1장 1절 …`, `1 …` (앞에 `창세기` / `1장` 표제가 있을 때)
- 책 표제: `창세기`, `# 창세기`, `[창세기]`, `=== 창세기 ===`, `창세기 1장`
- 인코딩: UTF-8 / EUC-KR(CP949) / UTF-16 자동 감지

**JSON** — 아래 구조를 모두 인식합니다.
- `{"books":[{"name":"창세기","chapters":[["절1","절2"], …]}]}` (이 앱의 `data/krv.json` 형식)
- `{"book":"창세기","chapters":[{"chapter":1,"verses":[{"verse":1,"text":"…"}]}]}`
- `[{"book":"창세기","chapter":1,"verse":1,"text":"…"}, …]` (JSONL 포함)
- `{"창세기":{"1":{"1":"…","2":"…"}}}`

> ⚠️ **저작권 안내**: 개역한글(1961)은 저작재산권 보호기간이 만료되어 자유롭게 사용할 수 있으나,
> 개역개정 등 다른 번역본은 저작권이 있습니다. **정당하게 소유·이용 권한이 있는 파일만 개인적으로**
> 불러오세요. 불러온 파일은 기기 밖으로 나가지 않습니다.

---

## 3. 파일 구성

```
index.html          앱 셸 (읽기·목차·통독·검색·보관함·설정 시트)
style.css           테마(라이트/세피아/다크)와 반응형 스타일
manifest.json       PWA 매니페스트 (이름 신구약 성경읽기 / 단축명 성경읽기 / standalone)
sw.js               서비스 워커 — 앱 셸·본문 오프라인 캐시 (korea-bible-v1.3.0)
vercel.json         Vercel 배포용 캐시 헤더
data/krv.json       성경전서 개역한글판 66권 1,189장 31,101절 (경량 구조)
js/books.js         66권 메타데이터 + 책 별칭(약어·영문) 테이블
js/store.js         localStorage(설정·읽음·표시) + IndexedDB(내 성경 파일 · AI 음성 캐시 tts_audio, DB v2)
js/parser.js        내 성경 파일 파서 (JSON/JSONL/TXT)
js/plan.js          365일 통독표 생성 (1,189장 고른 분배)
js/tts.js           Web Speech API TTS + 무료 AI 음성(Edge TTS Worker) + Google Cloud TTS(합성·캐시·prefetch·Audio 재생) + WakeLock
js/app.js           UI 컨트롤러 전체
icons/              icon-192 / icon-512 / icon-maskable-512 / apple-touch-icon / favicon
```

### `data/krv.json` 구조

```json
{
  "format": "korea-bible-krv-v1",
  "version": "krv-1961",
  "translation": "개역한글",
  "attribution": "성경전서 개역한글판 (대한성서공회, 1961) — 저작재산권 보호기간 만료(Public Domain)",
  "books": [
    { "id": 1, "code": "GEN", "name": "창세기", "abbr": "창", "testament": "OT",
      "chapters": [ ["태초에 하나님이 천지를 창조하시니라", "땅이 혼돈하고 …"], … ] }
  ]
}
```
장은 배열, 절은 0번 인덱스가 1절인 문자열 배열입니다(절 번호 키를 없애 크기를 줄임).

---

## 4. 데이터 출처 · 라이선스

- **본문**: 성경전서 개역한글판 (대한성서공회, 1961) — 저작재산권 보호기간 만료(Public Domain, 2012~).
  인격권(동일성유지권)에 따라 본문은 임의로 변경하지 않았습니다.
- **수집 데이터**: `https://github.com/crizin/bible-db` 의 `data/krv/krv_holybible.jsonl`
  (holybible.or.kr 수집분, 66권 / 1,189장 / 31,101절). 원문 그대로 변환만 하였습니다.
- 성경 본문의 저작권은 대한성서공회 및 원 저작권자에게 있으며, 앱 정보 화면에 출처를 표시했습니다.

---

## 5. 배포 메모 (선택)

- **Vercel**: 이 폴더를 GitHub 저장소에 올리고 Import 하면 주소가 바로 생성됩니다.
  서비스 워커는 루트(`/sw.js`)에 있어야 하므로 폴더 구조를 그대로 저장소 루트에 두세요.
- **TWA APK(Bubblewrap)**: `manifest.json`의 `start_url`(./index.html), `scope`(./),
  아이콘 512·maskable, `display: standalone`이 준비되어 있습니다.
  `assetlinks.json`은 배포 도메인과 서명 키 SHA-256이 정해지면 기존 Deliv APK 빌드 절차와
  같은 방식으로 추가하면 됩니다.
- 버전을 올릴 때는 `sw.js`의 `VERSION`과 `CACHE_NAME`을 함께 올려야 새 파일이 캐시됩니다.
  (현재 `v1.3.0` — `manifest.json`의 `version`, 설정 화면 정보의 `v1.3.0`, `js/app.js`의 `APP_VERSION`도 함께 표기)

---

## 6. 무료 AI 음성 사용법 (v1.3.0)

1. **설정 → 소리 내어 읽기 → 음성 엔진**에서 **무료 AI 음성**을 고릅니다. 카드 등록·가입·API 키가 전혀 필요 없습니다(인터넷 연결만 필요).
2. **한국어 AI 목소리**에서 `선희 · 여성 차분한 낭독`(ko-KR-SunHiNeural), `인준 · 남성 차분한 낭독`(ko-KR-InJoonNeural), `현수 · 남성 다국어 낭독`(ko-KR-HyunsuMultilingualNeural) 중 하나를 고르고 「미리 듣기」로 확인합니다.
3. 듣기를 시작하면 앱이 Cloudflare Worker(`https://bible-tts.pws72580491.workers.dev/tts`)에 `POST { text, voice, rate }`를 보내고, Worker가 Microsoft Edge ReadAloud TTS로 합성한 MP3(`audio/mpeg`, CORS `*`)를 돌려줍니다. 배속(0.6x~2.0x)은 `rate` 배수로 전달되어 합성 속도에 반영됩니다.
4. 합성 결과는 기기 IndexedDB(`korea-bible-db` > `tts_audio`, 키 `e|책:장:절|목소리|배속`, 최근 300절 LRU)에 캐시되어 같은 절·목소리·배속은 다시 요청하지 않습니다. 다음 절 1개를 미리 요청(prefetch)하고, 절 하이라이트·오토 스크롤·다음 장 자동 넘김·WakeLock은 다른 엔진과 동일하게 동작합니다. 설정의 「AI 음성 캐시 비우기」로 비울 수 있습니다.
5. Worker 응답 오류(400/429/5xx·네트워크·빈 응답) 시 알기 쉬운 안내를 띄우고 정지하며, 안내에 따라 기기 내장 음성으로 바꿀 수 있습니다.

> Worker 소스는 `bible-tts` Cloudflare Worker(ES Module)로, Edge ReadAloud WebSocket 프로토콜과 시간 기반 `Sec-MS-GEC` v2 토큰을 Worker 안에서 처리합니다. 카드 없이 쓰는 공개 무료 중계이므로 호출량이 많으면 Edge 쪽에서 일시 제한될 수 있습니다.

---

## 7. Google Cloud AI 음성 사용법 (v1.2.0)

1. [Google Cloud Console](https://console.cloud.google.com/)에서 프로젝트를 만들고 **Cloud Text-to-Speech API**를 사용 설정합니다.
2. **API 및 서비스 → 사용자 인증 정보**에서 API 키를 발급합니다(웹 앱에서 부를 수 있도록 HTTP 리퍼러 제한을 두는 것을 권장합니다).
3. 앱 **설정 → 소리 내어 읽기 → 음성 엔진**에서 **Google Cloud AI 음성**을 고르고, **Google Cloud API 키**를 입력한 뒤 **한국어 AI 목소리**를 선택합니다. 「미리 듣기」로 소리를 확인하세요.
4. 듣기를 시작하면 절 단위로 `https://texttospeech.googleapis.com/v1/text:synthesize?key=…`에 `{ input:{text}, voice:{languageCode:'ko-KR', name}, audioConfig:{audioEncoding:'MP3', speakingRate} }` 형식으로 요청합니다.
5. 합성 결과는 기기 IndexedDB(`korea-bible-db` > `tts_audio`, 최근 300절 LRU)에 캐시되어 같은 절·목소리·배속은 다시 호출하지 않습니다. 설정의 「AI 음성 캐시 비우기」로 비울 수 있습니다.
6. API 키는 **이 기기의 localStorage(`kb.settings.v1`)에만** 저장되고 Google TTS API 호출 외에는 어디로도 전송되지 않으며, 백업 JSON에도 포함되지 않습니다. 키가 없거나 400/403/429 오류가 나면 안내 메시지를 띄우고 정지합니다.

> Google Cloud TTS 무료 사용량은 월 100만 자(Standard/Neural2/WaveNet 기준)이며, 초과분은 유료입니다. 캐시가 같은 절 재청취 비용을 줄여 줍니다.
