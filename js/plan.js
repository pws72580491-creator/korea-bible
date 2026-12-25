/* 365일 통독표 — 1,189장을 365일로 고르게 나눈 계획(하루 3~4장, 순서대로 창세기→요한계시록) */
(function (root) {
  'use strict';
  var BM = root.BookMeta;
  var TOTAL_DAYS = 365;

  function build(krvBooks) {
    var flat = [];
    krvBooks.forEach(function (b) {
      for (var c = 1; c <= b.chapters.length; c++) flat.push({ b: b.id, c: c });
    });
    var total = flat.length; // 1189
    var days = [];
    for (var d = 1; d <= TOTAL_DAYS; d++) {
      var s = Math.floor((d - 1) * total / TOTAL_DAYS);
      var e = Math.floor(d * total / TOTAL_DAYS);
      days.push({ day: d, items: flat.slice(s, e) });
    }
    return days;
  }

  function bookName(id) {
    var b = BM.BY_ID[id];
    return b ? b.name : ('책 ' + id);
  }

  // 연속된 같은 책 장을 묶어 "창세기 1~3장 · 출애굽기 1장" 형태의 라벨을 만든다.
  function label(items) {
    if (!items || !items.length) return '';
    var parts = [];
    var start = 0;
    for (var i = 1; i <= items.length; i++) {
      if (i === items.length || items[i].b !== items[start].b) {
        var a = items[start], z = items[i - 1];
        var name = bookName(a.b);
        if (a.c === z.c) parts.push(name + ' ' + a.c + '장');
        else parts.push(name + ' ' + a.c + '~' + z.c + '장');
        start = i;
      }
    }
    return parts.join(' · ');
  }

  // 'YYYY-MM-DD' 기준 오늘의 일차(1~365). 시작 전이면 0, 365일이 지났으면 366 이상.
  function dayNumberFor(startDate, now) {
    if (!startDate) return 0;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
    if (!m) return 0;
    var s = new Date(+m[1], +m[2] - 1, +m[3]);
    var t = now ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : new Date();
    t.setHours(0, 0, 0, 0); s.setHours(0, 0, 0, 0);
    var diff = Math.round((t - s) / 86400000);
    return diff + 1;
  }

  function todayStr(now) {
    var d = now || new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  // ── 회독(몇 독) · 연간 몇 독 표시 문구 (v1.4.0) ───────────────────────
  function fmtNum(n) {
    n = Number(n) || 0;
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function pct1(n, d) {
    return d ? (Math.round(n / d * 1000) / 10).toFixed(1) : '0.0';
  }
  // 예: "2026년 0독 (현재 1독 진행 · 12 / 1,189장 · 1.0%)"
  //     "2026년 1독 완료 · 2독 진행 중 (15 / 1,189장 · 1.3%)"
  function yearRoundText(st) {
    var done = st.yearCurrentRoundDone || 0;
    var total = st.totalChapters || 0;
    var pct = pct1(done, total);
    if (st.yearCompleteReads > 0) {
      return st.year + '년 ' + st.yearCompleteReads + '독 완료 · ' + st.yearCurrentRound + '독 진행 중 (' +
        fmtNum(done) + ' / ' + fmtNum(total) + '장 · ' + pct + '%)';
    }
    return st.year + '년 0독 (현재 ' + st.yearCurrentRound + '독 진행 · ' +
      fmtNum(done) + ' / ' + fmtNum(total) + '장 · ' + pct + '%)';
  }
  // 예: "누적 총 0독 · 1독 진행 중 (12 / 1,189장)" / "누적 총 1독 · 2독 진행 중 (15 / 1,189장)"
  function totalRoundText(st) {
    var done = st.currentRoundDone || 0;
    var total = st.totalChapters || 0;
    return '누적 총 ' + (st.totalCompleteReads || 0) + '독 · ' + st.currentRound + '독 진행 중 (' +
      fmtNum(done) + ' / ' + fmtNum(total) + '장)';
  }
  // 예: "올해 총 12장 읽음"
  function yearReadsText(st) {
    return '올해 총 ' + fmtNum(st.yearTotalChapterReads) + '장 읽음';
  }
  // v1.5.9: 이번 주(월요일~일요일, 로컬 기준) 읽은 장수 — 예: "이번 주 14장 읽음" (0이면 "이번 주 0장 읽음")
  function weekReadsText(st) {
    return '이번 주 ' + fmtNum(st && st.weekTotalChapterReads) + '장 읽음';
  }
  // 진도 막대 너비(%) — 올해 진행 중인 독의 장 수 기준
  function yearRoundPct(st) {
    var total = st.totalChapters || 0;
    return total ? Math.round((st.yearCurrentRoundDone || 0) / total * 1000) / 10 : 0;
  }

  root.BPlan = {
    TOTAL_DAYS: TOTAL_DAYS,
    build: build,
    label: label,
    bookName: bookName,
    dayNumberFor: dayNumberFor,
    todayStr: todayStr,
    fmtNum: fmtNum,
    yearRoundText: yearRoundText,
    totalRoundText: totalRoundText,
    yearReadsText: yearReadsText,
    weekReadsText: weekReadsText,
    yearRoundPct: yearRoundPct
  };
})(typeof window !== 'undefined' ? window : globalThis);
