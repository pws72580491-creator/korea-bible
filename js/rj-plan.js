/* 리딩지져스 45주 성경통독표 (v1.6.0) — 1주~45주 × 주 6일(일요일 휴식·보충일) = 270일차
   원본 통독표: 리딩지져스 45주 성경통독표 (1권 창세기 ~ 6권 요한계시록, 66권·1,189장을 270일차에 한 번씩)
   · 각 주차: week(1~45) · volume(1권~6권) · lesson(교재·영상, 예 '1권 1강') · title(성경 구분, 예 '창세기1', '소선지서')
   · 각 일차: dayNumber(1~270) · week · dayOfWeek(1~6) · spec(원본 표기) · items([{ b: 책ID, c: 장 }])
   · 날짜 계산: 시작일(rjStart, 'YYYY-MM-DD')부터 일요일(getDay() === 0)을 빼고 하루에 1일차씩 증가 */
(function (root) {
  'use strict';

  var WEEKS_IN_PLAN = 45;
  var DAYS_PER_WEEK = 6;
  var TOTAL_DAYS = WEEKS_IN_PLAN * DAYS_PER_WEEK;   // 270

  var INTRO = {
    lesson: '1권 도입',
    title: '구약개관',
    text: '45주 성경통독을 시작하기 전에 구약개관을 먼저 읽거나 시청하세요.'
  };

  // 원본 표의 책 약어 → data/krv.json 책 ID
  var ABBR = {
    '창': 1, '출': 2, '레': 3, '민': 4, '신': 5, '수': 6, '삿': 7, '룻': 8,
    '삼상': 9, '삼하': 10, '왕상': 11, '왕하': 12, '대상': 13, '대하': 14,
    '스': 15, '느': 16, '에': 17, '욥': 18, '시': 19, '잠': 20, '전': 21, '아': 22,
    '사': 23, '렘': 24, '애': 25, '겔': 26, '단': 27, '호': 28, '욜': 29, '암': 30,
    '옵': 31, '욘': 32, '미': 33, '나': 34, '합': 35, '습': 36, '학': 37, '슥': 38, '말': 39,
    '마': 40, '막': 41, '눅': 42, '요': 43, '행': 44, '롬': 45, '고전': 46, '고후': 47,
    '갈': 48, '엡': 49, '빌': 50, '골': 51, '살전': 52, '살후': 53, '딤전': 54, '딤후': 55,
    '딛': 56, '몬': 57, '히': 58, '약': 59, '벧전': 60, '벧후': 61, '요일': 62,
    '요이': 63, '요삼': 64, '유': 65, '계': 66
  };

  // 원본 표 입력 — 1주~45주 × 1일차~6일차.
  // 다권 묶음 날: 원본 '욜 1-암 3' → '욜 1-3 + 암 1-3' · '옵 1-욘 4' → '옵 1 + 욘 1-4' · '나 1-합 3' → '나 1-3 + 합 1-3'
  //              '딛-몬' → '딛 1-3 + 몬 1' · '요이-요삼' → '요이 1 + 요삼 1' · '유다서' → '유 1'
  var WEEKS = [
    { week: 1, volume: '1권', lesson: '1권 1강', title: '창세기1', days: ['창 1-4', '창 5-8', '창 9-12', '창 13-16', '창 17-20', '창 21-24'] },
    { week: 2, volume: '1권', lesson: '1권 2강', title: '창세기2', days: ['창 25-28', '창 29-32', '창 33-36', '창 37-40', '창 41-45', '창 46-50'] },
    { week: 3, volume: '1권', lesson: '1권 3강', title: '출애굽기', days: ['출 1-6', '출 7-12', '출 13-19', '출 20-26', '출 27-33', '출 34-40'] },
    { week: 4, volume: '1권', lesson: '1권 4강', title: '레위기', days: ['레 1-5', '레 6-10', '레 11-15', '레 16-20', '레 21-25', '레 26-27'] },
    { week: 5, volume: '1권', lesson: '1권 5강', title: '민수기', days: ['민 1-6', '민 7-12', '민 13-18', '민 19-24', '민 25-30', '민 31-36'] },
    { week: 6, volume: '1권', lesson: '1권 6강', title: '신명기', days: ['신 1-6', '신 7-12', '신 13-18', '신 19-24', '신 25-29', '신 30-34'] },
    { week: 7, volume: '1권', lesson: '1권 7강', title: '여호수아', days: ['수 1-4', '수 5-8', '수 9-12', '수 13-16', '수 17-20', '수 21-24'] },
    { week: 8, volume: '2권', lesson: '2권 1강', title: '사사기', days: ['삿 1-4', '삿 5-8', '삿 9-12', '삿 13-16', '삿 17-21', '룻 1-4'] },
    { week: 9, volume: '2권', lesson: '2권 2강', title: '사무엘상·하1', days: ['삼상 1-5', '삼상 6-10', '삼상 11-15', '삼상 16-20', '삼상 21-25', '삼상 26-31'] },
    { week: 10, volume: '2권', lesson: '2권 3강', title: '사무엘상·하2', days: ['삼하 1-4', '삼하 5-8', '삼하 9-12', '삼하 13-16', '삼하 17-20', '삼하 21-24'] },
    { week: 11, volume: '2권', lesson: '2권 4강', title: '열왕기상·하', days: ['왕상 1-4', '왕상 5-7', '왕상 8-10', '왕상 11-14', '왕상 15-18', '왕상 19-22'] },
    { week: 12, volume: '2권', lesson: '2권 4강', title: '열왕기상·하', days: ['왕하 1-4', '왕하 5-8', '왕하 9-12', '왕하 13-16', '왕하 17-20', '왕하 21-25'] },
    { week: 13, volume: '2권', lesson: '2권 5강', title: '역대상·하', days: ['대상 1-5', '대상 6-10', '대상 11-15', '대상 16-20', '대상 21-25', '대상 26-29'] },
    { week: 14, volume: '2권', lesson: '2권 6강', title: '유배기', days: ['대하 1-6', '대하 7-12', '대하 13-18', '대하 19-24', '대하 25-30', '대하 31-36'] },
    { week: 15, volume: '2권', lesson: '2권 7강', title: '에스라·느헤미야·에스더', days: ['스 1-5', '스 6-10', '느 1-6', '느 7-13', '에 1-5', '에 6-10'] },
    { week: 16, volume: '3권', lesson: '3권 1강', title: '욥기', days: ['욥 1-7', '욥 8-14', '욥 15-21', '욥 22-28', '욥 29-35', '욥 36-42'] },
    { week: 17, volume: '3권', lesson: '3권 2강', title: '시편1', days: ['시 1-6', '시 7-12', '시 13-18', '시 19-24', '시 25-30', '시 31-36'] },
    { week: 18, volume: '3권', lesson: '3권 3강', title: '시편2', days: ['시 37-42', '시 43-48', '시 49-54', '시 55-60', '시 61-66', '시 67-72'] },
    { week: 19, volume: '3권', lesson: '3권 4강', title: '시편3', days: ['시 73-78', '시 79-84', '시 85-90', '시 91-96', '시 97-102', '시 103-109'] },
    { week: 20, volume: '3권', lesson: '3권 5강', title: '시편4', days: ['시 110-115', '시 116-120', '시 121-125', '시 126-130', '시 131-140', '시 141-150'] },
    { week: 21, volume: '3권', lesson: '3권 6강', title: '잠언', days: ['잠 1-5', '잠 6-10', '잠 11-15', '잠 16-20', '잠 21-25', '잠 26-31'] },
    { week: 22, volume: '3권', lesson: '3권 7강', title: '전도서·아가', days: ['전 1-3', '전 4-6', '전 7-9', '전 10-12', '아 1-4', '아 5-8'] },
    { week: 23, volume: '4권', lesson: '4권 1강', title: '이사야', days: ['사 1-5', '사 6-10', '사 11-15', '사 16-20', '사 21-25', '사 26-30'] },
    { week: 24, volume: '4권', lesson: '4권 1강', title: '이사야', days: ['사 31-36', '사 37-42', '사 43-48', '사 49-54', '사 55-60', '사 61-66'] },
    { week: 25, volume: '4권', lesson: '4권 2강', title: '예레미야', days: ['렘 1-5', '렘 6-10', '렘 11-15', '렘 16-20', '렘 21-25', '렘 26-30'] },
    { week: 26, volume: '4권', lesson: '4권 2강', title: '예레미야', days: ['렘 31-35', '렘 36-40', '렘 41-45', '렘 46-50', '렘 51-52', '애 1-5'] },
    { week: 27, volume: '4권', lesson: '4권 3강', title: '에스겔', days: ['겔 1-4', '겔 5-8', '겔 9-12', '겔 13-16', '겔 17-20', '겔 21-24'] },
    { week: 28, volume: '4권', lesson: '4권 3강', title: '에스겔', days: ['겔 25-28', '겔 29-32', '겔 33-36', '겔 37-40', '겔 41-44', '겔 45-48'] },
    { week: 29, volume: '4권', lesson: '4권 4강', title: '다니엘', days: ['단 1-4', '단 5-8', '단 9-12', '호 1-5', '호 6-10', '호 11-14'] },
    { week: 30, volume: '4권', lesson: '4권 5강', title: '소선지서', days: ['욜 1-3 + 암 1-3', '암 4-9', '옵 1 + 욘 1-4', '미 1-7', '나 1-3 + 합 1-3', '습 1-3'] },
    { week: 31, volume: '4권', lesson: '4권 5강', title: '소선지서', days: ['학 1-2', '슥 1-5', '슥 6-10', '슥 11-14', '말 1-2', '말 3-4'] },
    { week: 32, volume: '5권', lesson: '5권 1강', title: '복음서1', days: ['마 1-3', '마 4-6', '마 7-9', '마 10-12', '마 13-15', '마 16-18'] },
    { week: 33, volume: '5권', lesson: '5권 2강', title: '복음서2', days: ['마 19-21', '마 22-24', '마 25-28', '막 1-5', '막 6-10', '막 11-16'] },
    { week: 34, volume: '5권', lesson: '5권 3강', title: '복음서3', days: ['눅 1-4', '눅 5-8', '눅 9-12', '눅 13-16', '눅 17-20', '눅 21-24'] },
    { week: 35, volume: '5권', lesson: '5권 4강', title: '복음서4', days: ['요 1-4', '요 5-8', '요 9-12', '요 13-16', '요 17-19', '요 20-21'] },
    { week: 36, volume: '5권', lesson: '5권 5강', title: '사도행전1', days: ['행 1-3', '행 4-5', '행 6-8', '행 9-10', '행 11-13', '행 14-15'] },
    { week: 37, volume: '5권', lesson: '5권 6강', title: '사도행전2', days: ['행 16-18', '행 19-20', '행 21-22', '행 23-24', '행 25-26', '행 27-28'] },
    { week: 38, volume: '5권', lesson: '5권 7강', title: '로마서', days: ['롬 1-3', '롬 4-6', '롬 7-8', '롬 9-11', '롬 12-14', '롬 15-16'] },
    { week: 39, volume: '6권', lesson: '6권 1강', title: '바울 서신1', days: ['고전 1-4', '고전 5-8', '고전 9-12', '고전 13-16', '고후 1-3', '고후 4-6'] },
    { week: 40, volume: '6권', lesson: '6권 2강', title: '바울 서신2', days: ['고후 7-9', '고후 10-13', '갈 1-6', '엡 1-3', '엡 4-6', '빌 1-4'] },
    { week: 41, volume: '6권', lesson: '6권 3강', title: '바울 서신3', days: ['골 1-4', '살전 1-5', '살후 1-3', '딤전 1-6', '딤후 1-4', '딛 1-3 + 몬 1'] },
    { week: 42, volume: '6권', lesson: '6권 4강', title: '일반 서신1(히브리서)', days: ['히 1-3', '히 4-6', '히 7-9', '히 10-13', '약 1-3', '약 4-5'] },
    { week: 43, volume: '6권', lesson: '6권 5강', title: '일반 서신2(요한일서)', days: ['벧전 1-5', '벧후 1-3', '요일 1-3', '요일 4-5', '요이 1 + 요삼 1', '유 1'] },
    { week: 44, volume: '6권', lesson: '6권 6강', title: '요한계시록1', days: ['계 1', '계 2-3', '계 4-5', '계 6-7', '계 8-9', '계 10-11'] },
    { week: 45, volume: '6권', lesson: '6권 7강', title: '요한계시록2', days: ['계 12-13', '계 14-15', '계 16-17', '계 18-19', '계 20-21', '계 22'] }
  ];

  function expandSpec(spec, byId) {
    var out = [];
    String(spec).split('+').forEach(function (part) {
      var m = /^\s*(\S+?)\s+(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(part);
      if (!m) throw new Error('rj-plan: 잘못된 표기 "' + part + '" (' + spec + ')');
      var id = ABBR[m[1]];
      if (!id) throw new Error('rj-plan: 알 수 없는 책 약어 "' + m[1] + '" (' + spec + ')');
      var a = Number(m[2]), z = m[3] ? Number(m[3]) : a;
      var bk = byId ? byId[id] : null;
      var maxCh = bk ? bk.chapters.length : z;
      if (a < 1 || z < a || z > maxCh) throw new Error('rj-plan: 장 범위 오류 ' + spec + ' (' + m[1] + ' ' + a + '-' + z + ', 최대 ' + maxCh + '장)');
      for (var c = a; c <= z; c++) out.push({ b: id, c: c });
    });
    return out;
  }

  // 270일차 배열을 만든다. krvBooks(선택)를 넘기면 장 범위를 실제 본문 장 수와 대조한다.
  function build(krvBooks) {
    var byId = null;
    if (krvBooks && krvBooks.length) {
      byId = {};
      krvBooks.forEach(function (b) { byId[b.id] = b; });
    }
    var days = [];
    var dn = 0;
    WEEKS.forEach(function (w) {
      w.days.forEach(function (spec, i) {
        dn += 1;
        var items = expandSpec(spec, byId);
        days.push({
          day: dn,              // 1~270 (기존 365일 통독표와 같은 인덱스 접근용)
          dayNumber: dn,
          week: w.week,
          dayOfWeek: i + 1,     // 1일차~6일차
          volume: w.volume,
          lesson: w.lesson,
          title: w.title,
          spec: spec,
          items: items
        });
      });
    });
    return days;
  }

  // ── 날짜 계산 (주 6일 · 일요일 휴식) ────────────────────────────────
  function parseDate(s) {
    if (typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
    var dt = new Date(y, mo, d);
    dt.setHours(0, 0, 0, 0);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
    return dt;
  }
  function startOfDay(when) {
    var t = when ? new Date(when.getTime ? when.getTime() : when) : new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }
  function firstReadingDate(startDate) {
    var s = parseDate(startDate);
    if (!s) return null;
    while (s.getDay() === 0) s.setDate(s.getDate() + 1);   // 시작일이 일요일이면 다음 월요일이 1일차
    return s;
  }
  // 시작일부터 오늘까지(둘 다 포함) **일요일을 뺀 날 수** = 오늘의 일차.
  //   · 시작 전·잘못된 날짜 → 0
  //   · 시작일이 월요일이면 월=1 … 토=6, 일요일은 늘지 않음(직전 토요일의 6이 그대로), 다음 월=7(2주 1일차)
  //   · 시작일이 일요일이면 그날은 0(휴식), 다음 월요일=1
  //   · 270일차 다음 평일부터는 271 이상 → 45주 완료 기간
  function dayNumberFor(startDate, now) {
    var s = parseDate(startDate);
    if (!s) return 0;
    var t = startOfDay(now);
    if (t < s) return 0;
    var n = 0;
    var cur = new Date(s.getTime());
    while (cur <= t) {
      if (cur.getDay() !== 0) n += 1;
      cur.setDate(cur.getDate() + 1);
    }
    return n;
  }
  // n일차의 날짜 (일요일 건너뜀). 1~270 밖이면 null.
  function dateForDay(startDate, dayNumber) {
    var n = Math.floor(Number(dayNumber));
    if (!(n >= 1) || n > TOTAL_DAYS) return null;
    var d = firstReadingDate(startDate);
    if (!d) return null;
    var count = 1;
    while (count < n) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0) count += 1;
    }
    return new Date(d.getTime());
  }
  function isRestDay(when) {
    var d = when ? new Date(when.getTime ? when.getTime() : when) : new Date();
    return d.getDay() === 0;
  }

  function weekInfo(weekNo) {
    for (var i = 0; i < WEEKS.length; i++) if (WEEKS[i].week === weekNo) return WEEKS[i];
    return null;
  }

  root.BRJPlan = {
    TOTAL_DAYS: TOTAL_DAYS,
    WEEKS_IN_PLAN: WEEKS_IN_PLAN,
    DAYS_PER_WEEK: DAYS_PER_WEEK,
    INTRO: INTRO,
    ABBR: ABBR,
    weeks: WEEKS,
    build: build,
    weekInfo: weekInfo,
    parseDate: parseDate,
    firstReadingDate: firstReadingDate,
    dayNumberFor: dayNumberFor,
    dateForDay: dateForDay,
    isRestDay: isRestDay
  };
})(typeof window !== 'undefined' ? window : globalThis);
