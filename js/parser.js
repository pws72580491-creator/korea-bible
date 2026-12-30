/* 내 성경 파일 파서 — JSON / JSONL / 일반 TXT(창1:1 …, 창세기 1:1 …, 1:1 … 등) → 통일 구조
 * 결과: { ok, name, books:[{id,name,testament,chapters:[[절 본문 …]]}], stats:{books,chapters,verses}, warnings:[] }
 * v1.6.7: TXT 책이름+장:절 파싱에서 책 이름 토큰이 장 번호의 앞자리를 삼키던 문제(창 12:3 → 창세기 2:3)를 고치고,
 *         절 번호 뒤 '절'은 단위 접미사일 때만(공백·문장부호·끝) 떼어 내 본문 "절기를…"의 첫 글자를 보존한다.
 */
(function (root) {
  'use strict';
  var BM = root.BookMeta;

  function pick(obj, keys) {
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (obj && obj[k] != null && obj[k] !== '') return obj[k];
    }
    return undefined;
  }

  function resolveBookLoose(v) {
    if (v == null) return 0;
    if (typeof v === 'number') return (v >= 1 && v <= 66) ? v : 0;
    var s = String(v).trim();
    if (/^\d{1,2}$/.test(s)) { var n = parseInt(s, 10); return (n >= 1 && n <= 66) ? n : 0; }
    var id = BM.resolveBook(s);
    if (id) return id;
    // "창세기 (Genesis)" 같은 표제
    var cut = s.replace(/\(.*?\)|\[.*?\]/g, ' ').trim();
    id = BM.resolveBook(cut);
    if (id) return id;
    var first = cut.split(/[\s:：\-–—]+/)[0];
    return first ? BM.resolveBook(first) : 0;
  }

  function Builder() {
    this.data = Object.create(null); // bookId -> { ch -> { v -> text } }
    this.verseCount = 0;
  }
  Builder.prototype.add = function (bookId, ch, v, text) {
    ch = parseInt(ch, 10); v = parseInt(v, 10);
    if (!bookId || !(ch >= 1) || !(v >= 1) || ch > 200 || v > 200) return false;
    var t = String(text == null ? '' : text).replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
    if (!t) return false;
    var b = this.data[bookId] || (this.data[bookId] = Object.create(null));
    var c = b[ch] || (b[ch] = Object.create(null));
    if (c[v] == null) this.verseCount++;
    c[v] = t;
    return true;
  };
  Builder.prototype.build = function () {
    var self = this;
    var ids = Object.keys(this.data).map(Number).sort(function (a, b) { return a - b; });
    var books = [];
    var chaptersCount = 0;
    ids.forEach(function (id) {
      var chMap = self.data[id];
      var chNums = Object.keys(chMap).map(Number);
      var maxCh = Math.max.apply(null, chNums);
      var chapters = [];
      for (var c = 1; c <= maxCh; c++) {
        var vs = chMap[c] ? chMap[c] : {};
        var vNums = Object.keys(vs).map(Number);
        var maxV = vNums.length ? Math.max.apply(null, vNums) : 0;
        var arr = new Array(maxV);
        for (var v = 1; v <= maxV; v++) arr[v - 1] = vs[v] == null ? '' : vs[v];
        if (vNums.length) chaptersCount++;
        chapters.push(arr);
      }
      var meta = BM.BY_ID[id];
      books.push({
        id: id,
        name: meta ? meta.name : ('책 ' + id),
        testament: id <= 39 ? 'OT' : 'NT',
        chapters: chapters
      });
    });
    var verses = 0;
    books.forEach(function (b) { b.chapters.forEach(function (c) { c.forEach(function (t) { if (t) verses++; }); }); });
    return { books: books, stats: { books: books.length, chapters: chaptersCount, verses: verses } };
  };

  // ── JSON 구조 판별·변환 ─────────────────────────────────────────────
  var TEXT_KEYS = ['text', 't', 'content', 'verse_text', 'verseText', 'scripture', 'word', '말씀', '본문'];
  var CH_KEYS = ['chapter', 'ch', 'c', 'chap', '장'];
  var VS_KEYS = ['verse', 'v', 'num', 'no', 'number', '절'];
  var BOOK_KEYS = ['book', 'book_name', 'bookName', 'book_kr', 'bookKr', 'name_kr', 'name', 'title', '책', '이름'];

  function looksLikeVerse(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
    var t = pick(o, TEXT_KEYS);
    var v = pick(o, VS_KEYS);
    var c = pick(o, CH_KEYS);
    return t != null && v != null && c != null;
  }

  function feedVerseObjects(list, builder) {
    var n = 0;
    list.forEach(function (o) {
      if (!o || typeof o !== 'object') return;
      var t = pick(o, TEXT_KEYS);
      var v = pick(o, VS_KEYS);
      var c = pick(o, CH_KEYS);
      var bk = pick(o, BOOK_KEYS);
      var id = resolveBookLoose(bk);
      if (id && builder.add(id, c, v, t)) n++;
    });
    return n;
  }

  // 장 객체/배열을 builder 에 넣는다. bookId, chapters(배열 또는 객체)
  function feedChapters(bookId, chapters, builder) {
    if (!bookId || !chapters) return 0;
    var n = 0;
    if (Array.isArray(chapters)) {
      chapters.forEach(function (chObj, i) {
        var chNum = i + 1;
        if (chObj == null) return;
        if (Array.isArray(chObj)) {
          // ["절1","절2"] 또는 [{verse, text}]
          chObj.forEach(function (vObj, j) {
            if (typeof vObj === 'string') {
              if (builder.add(bookId, chNum, j + 1, vObj)) n++;
            } else if (vObj && typeof vObj === 'object') {
              var vn = pick(vObj, VS_KEYS);
              var t = pick(vObj, TEXT_KEYS);
              if (vn == null) vn = j + 1;
              if (t != null && builder.add(bookId, chNum, vn, t)) n++;
            }
          });
        } else if (typeof chObj === 'object') {
          var explicit = pick(chObj, CH_KEYS);
          if (explicit != null) chNum = parseInt(explicit, 10) || chNum;
          var verses = chObj.verses || chObj.v || chObj['절'];
          if (Array.isArray(verses)) {
            verses.forEach(function (vObj, j) {
              if (typeof vObj === 'string') {
                if (builder.add(bookId, chNum, j + 1, vObj)) n++;
              } else if (vObj && typeof vObj === 'object') {
                var vn2 = pick(vObj, VS_KEYS);
                var t2 = pick(vObj, TEXT_KEYS);
                if (vn2 == null) vn2 = j + 1;
                if (t2 != null && builder.add(bookId, chNum, vn2, t2)) n++;
              }
            });
          } else if (verses && typeof verses === 'object') {
            Object.keys(verses).forEach(function (vk) {
              var val = verses[vk];
              var tx = (val && typeof val === 'object') ? pick(val, TEXT_KEYS) : val;
              if (builder.add(bookId, chNum, vk, tx)) n++;
            });
          } else {
            // { "1": "본문", "2": "본문" } 형태
            Object.keys(chObj).forEach(function (vk) {
              if (/^\d+$/.test(vk)) {
                var val = chObj[vk];
                var tx = (val && typeof val === 'object') ? pick(val, TEXT_KEYS) : val;
                if (builder.add(bookId, chNum, vk, tx)) n++;
              }
            });
          }
        }
      });
    } else if (typeof chapters === 'object') {
      // { "1": ["...","..."], "2": {...} }
      Object.keys(chapters).forEach(function (ck) {
        if (!/^\d+$/.test(ck)) return;
        var chNum = parseInt(ck, 10);
        var chObj = chapters[ck];
        if (Array.isArray(chObj)) {
          chObj.forEach(function (vObj, j) {
            if (typeof vObj === 'string') {
              if (builder.add(bookId, chNum, j + 1, vObj)) n++;
            } else if (vObj && typeof vObj === 'object') {
              var vn = pick(vObj, VS_KEYS); var t = pick(vObj, TEXT_KEYS);
              if (vn == null) vn = j + 1;
              if (t != null && builder.add(bookId, chNum, vn, t)) n++;
            }
          });
        } else if (chObj && typeof chObj === 'object') {
          Object.keys(chObj).forEach(function (vk) {
            if (!/^\d+$/.test(vk)) return;
            var val = chObj[vk];
            var tx = (val && typeof val === 'object') ? pick(val, TEXT_KEYS) : val;
            if (builder.add(bookId, chNum, vk, tx)) n++;
          });
        }
      });
    }
    return n;
  }

  function feedUnknown(node, builder, depth) {
    if (node == null || depth > 6) return 0;
    var n = 0;
    if (Array.isArray(node)) {
      if (!node.length) return 0;
      if (looksLikeVerse(node[0])) return feedVerseObjects(node, builder);
      // 책 객체 배열 [{name, chapters}] 또는 [ [장…] ]?
      node.forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        var bId = resolveBookLoose(pick(item, BOOK_KEYS));
        if (bId && (item.chapters || item.verses || item.장)) {
          if (item.chapters) n += feedChapters(bId, item.chapters, builder);
          else if (item.verses) n += feedChapters(bId, { 1: item.verses }, builder);
        } else if (item.book != null || item.name != null) {
          n += feedUnknown(item, builder, depth + 1);
        }
      });
      return n;
    }
    if (typeof node !== 'object') return 0;

    // 단일 책 객체 { book:'창세기', chapters:[…] } (JSONL 한 줄 포함)
    if (looksLikeVerse(node)) return feedVerseObjects([node], builder);
    var bId = null;
    var bk = pick(node, BOOK_KEYS);
    if (bk != null) bId = resolveBookLoose(bk);
    if (bId && node.chapters) return feedChapters(bId, node.chapters, builder);
    if (bId && node.verses) return feedChapters(bId, { 1: node.verses }, builder);

    // 컨테이너 객체: books / chapters / bible / data 등 하위 탐색
    var keys = Object.keys(node);
    // { "창세기": { "1": { "1": "…" } } } — 책 이름 키 맵
    var mapHits = 0;
    keys.forEach(function (k) {
      var id = BM.resolveBook(k);
      if (id) {
        var v = node[k];
        if (Array.isArray(v) || (v && typeof v === 'object')) {
          mapHits += feedChapters(id, v, builder);
        }
      }
    });
    if (mapHits > 0) return mapHits;
    // 알려진 컨테이너 키
    var containerKeys = ['books', 'bible', 'data', 'verses', 'items', 'result', 'results', 'content', 'contents', 'texts', 'chapters', '성경', '본문'];
    keys.forEach(function (k) {
      if (containerKeys.indexOf(k.toLowerCase()) >= 0) {
        n += feedUnknown(node[k], builder, depth + 1);
      }
    });
    return n;
  }

  function stripJsonComments(s) {
    return s.replace(/^\uFEFF/, '').replace(/^\s*\/\/.*$/gm, '');
  }

  function tryParseJson(text) {
    var s = stripJsonComments(text).trim();
    if (!s) return null;
    try { return JSON.parse(s); } catch (e) { /* fallthrough */ }
    // JSONL (한 줄에 JSON 객체 하나)
    var lines = s.split(/\r?\n/);
    var objs = [];
    var okAll = true;
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim().replace(/,$/, '');
      if (!ln || ln === '[' || ln === ']') continue;
      if (ln[0] !== '{' && ln[0] !== '[') { okAll = false; break; }
      try { objs.push(JSON.parse(ln)); } catch (e) { okAll = false; break; }
    }
    if (okAll && objs.length) return objs;
    return null;
  }

  // ── TXT 파서 ────────────────────────────────────────────────────────
  // v1.6.7: '책이름 장:절 본문' — 예전 정규식은 책 이름 두 번째 토큰이 숫자(장 번호 첫 자리)를 삼켜
  //         '창 12:3' 을 책 '창 1' + 2:3 으로 읽었다. 이제 줄에서 '장:절' 후보를 왼쪽부터 찾아
  //         그 앞부분만('창' · '요한1서' · '1 사무엘상' · '1 Sam' · 'Song of Solomon') 책 이름으로 해석한다.
  // v1.6.9: 절 범위(1:1-3 · 1:1~3)도 한 줄에서 인식하고, 절 번호 뒤 ':' · '-' 같은 구분 기호를 본문에서 떼어 낸다.
  var RE_HEAD_CHVERSE = /(\d{1,3})\s*[:：]\s*(\d{1,3})(?:\s*[-~–—]\s*(\d{1,3}))?/g;
  // 절 번호 뒤 단위 접미사 '절' — 뒤에 공백·문장부호·끝이 올 때만 접미사로 보고 떼어 낸다 ('절기를…' 의 '절'은 본문)
  var RE_BOOK_HEAD_TAIL = /^\s*(?:절(?=\s|[.:\-–—]|$)\s*[:.\-–—]?)?\s*[.:\-–—)]?\s*([\s\S]*)$/;
  var RE_CHAPTER_VERSE = /^(\d{1,3})\s*[:：]\s*(\d{1,3})(?:\s*[-~–—]\s*(\d{1,3}))?(?:\s*절(?=\s|[.:\-–—]|$))?\s*[.:\-–—)]?\s*(.+)$/;
  var RE_BOOK_CH_SENT = /^(.{1,20}?)\s*(?:제\s*)?(\d{1,3})\s*(?:장|편)\s*(?:\([^)]*\))?\s*(\d{1,3})\s*절\s*[:.\-–—]?\s*(.+)$/;
  var RE_BOOK_CHAPTER_ONLY = /^(.{1,20}?)\s*(?:제\s*)?(\d{1,3})\s*(?:장|편)\s*(?:\([^)]*\))?\s*$/;
  var RE_CHAPTER_ONLY = /^(?:제\s*)?(\d{1,3})\s*(?:장|편)\s*$/;
  var RE_VNUM = /^(?:\[|\()?(\d{1,3})(?:\]|\))?(?:\s*[-~–—]\s*(\d{1,3})\s*절)?\s*(?:[.:)]|절(?=\s|[.:\-–—]|$)\s*[:.\-–—]?)?\s+(.+)$/;

  // v1.6.9: 절 범위(1:1-3)의 본문을 범위 안 각 절에 채운다 (너무 긴 오타 범위는 시작 절 하나만)
  function addVerseRange(builder, book, ch, v, vEnd, text) {
    var start = parseInt(v, 10), end = vEnd ? parseInt(vEnd, 10) : start;
    if (!(start >= 1)) return false;
    if (!(end >= start)) end = start;
    if (end - start > 50) end = start;
    var any = false;
    for (var vv = start; vv <= end; vv++) {
      if (builder.add(book, ch, vv, text)) any = true;
    }
    return any;
  }

  // v1.6.7: '책이름 장:절 본문' 한 줄을 해석한다 → { book, ch, v, vEnd, text } | null
  function matchBookHead(line) {
    RE_HEAD_CHVERSE.lastIndex = 0;
    var m;
    while ((m = RE_HEAD_CHVERSE.exec(line)) !== null) {
      var prefix = line.slice(0, m.index).replace(/[\s.]+$/, '').trim();
      if (!prefix || prefix.length > 30 || !hasLetter(prefix)) continue;
      var id = resolveBookLoose(prefix);
      if (!id) continue;
      var tail = line.slice(m.index + m[0].length);
      var tm = RE_BOOK_HEAD_TAIL.exec(tail);
      return { book: id, ch: m[1], v: m[2], vEnd: m[3] || 0, text: tm ? tm[1] : tail };
    }
    return null;
  }

  function cleanHeading(s) {
    return String(s).replace(/^[\s#=\-*\[\]<>■□●○·•「」『』]+/, '').replace(/[\s#=\-*\[\]<>■□●○·•「」『』]+$/, '').trim();
  }

  // v1.6.9: '[창세기 1장] (개역한글)' 처럼 대괄호 뒤에 괄호 부제가 붙은 장 표제도 정리한다
  function chapterHeadingLine(line) {
    var s = String(line).trim();
    var m = /^[\[【]\s*([^\]】]+?)\s*[\]】]\s*(.*)$/.exec(s);
    if (m) s = m[1] + (m[2] ? ' ' + m[2] : '');
    return cleanHeading(s);
  }

  // v1.5.8: TXT 에서는 글자 없는 숫자를 책 번호로 보지 않는다 ("12:5", "12장" 이 창세기로 읽히던 문제)
  function hasLetter(s) { return /[가-힣A-Za-z]/.test(String(s)); }

  function headingBookId(line) {
    var c = cleanHeading(line);
    if (!c || !hasLetter(c)) return 0;
    var id = resolveBookLoose(c);
    if (id) return id;
    // "제1장 창세기"? 등은 다루지 않음. 책 이름 뒤에 부제가 있으면 앞 토큰
    var m = c.match(/^([0-9A-Za-z가-힣]{1,12}(?:\s[0-9A-Za-z가-힣]{1,12})?)/);
    if (m && /[가-힣A-Za-z]/.test(m[1])) {
      var id2 = resolveBookLoose(m[1]);
      if (id2) return id2;
    }
    return 0;
  }

  function parseTxt(text, builder) {
    var lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    var curBook = 0, curCh = 0;
    var unrecognized = 0, skippedMeta = 0;
    var warnings = [];
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i].replace(/\u00a0/g, ' ');
      var line = raw.trim();
      if (!line) continue;
      // 머리말/꼬리말 안내 문구
      if (/^(성경전서|개역한글|개역개정|개역개정판|저작권|copyright|ⓒ|©|대한성서공회)/i.test(line)) { skippedMeta++; continue; }

      var m;
      // 1) 책이름 장:절 본문  (창세기 1:1 …, 창 12:3 …, 1 사무엘상 1:1 …, 1 Sam 12:3 …, Genesis 1:1 …)
      var bh = matchBookHead(line);
      if (bh) {
        if (addVerseRange(builder, bh.book, bh.ch, bh.v, bh.vEnd, bh.text)) { curBook = bh.book; curCh = parseInt(bh.ch, 10); continue; }
      }
      // 2) 책이름 장장 절절 본문 (창세기 1장 1절 태초에 …)
      m = line.match(RE_BOOK_CH_SENT);
      if (m) {
        var id2 = hasLetter(m[1]) ? (resolveBookLoose(m[1]) || headingBookId(m[1])) : 0;
        if (id2) {
          if (builder.add(id2, m[2], m[3], m[4])) { curBook = id2; curCh = parseInt(m[2], 10); continue; }
        }
      }
      // 3) 장 표제만 (1장 · [1장] · 제1장) — v1.6.9: 대괄호·'제' 접두 허용
      var chLine = chapterHeadingLine(line);
      m = chLine.match(RE_CHAPTER_ONLY);
      if (m && curBook) { curCh = parseInt(m[1], 10); continue; }
      // 3b) 책 + 장 표제 ([창세기 1장] · 창세기 1장 · 창세기 제1장 / 시편 23편)
      m = chLine.match(RE_BOOK_CHAPTER_ONLY);
      if (m) {
        var id3 = hasLetter(m[1]) ? (resolveBookLoose(m[1]) || headingBookId(m[1])) : 0;
        if (id3) { curBook = id3; curCh = parseInt(m[2], 10); continue; }
      }
      // 4) 장:절 본문 (현재 책 문맥 필요) — 1:1 태초에 … · 1:1-3 태초에 …
      m = line.match(RE_CHAPTER_VERSE);
      if (m && curBook) {
        if (addVerseRange(builder, curBook, m[1], m[2], m[3], m[4])) { curCh = parseInt(m[1], 10); continue; }
      }
      // 5) 책 표제만 (=== 창세기 ===, # 창세기, [창세기], 창세기)
      var hid = headingBookId(line);
      if (hid && line.length <= 24) { curBook = hid; curCh = 0; continue; }
      // 6) 장 표제만 (1장 · [1장] · 제1장)
      m = chLine.match(RE_CHAPTER_ONLY);
      if (m && curBook) { curCh = parseInt(m[1], 10); continue; }
      // 7) 절 번호 + 본문 (현재 책·장 문맥: 1 태초에 … / 1절 태초에 … / 1-3절 태초에 …)
      m = line.match(RE_VNUM);
      if (m && curBook && curCh) {
        if (/^\d{1,3}$/.test(m[1]) && addVerseRange(builder, curBook, curCh, m[1], m[2], m[3])) continue;
      }
      unrecognized++;
      if (warnings.length < 8) warnings.push('해석하지 못한 줄 ' + (i + 1) + ': ' + line.slice(0, 40));
    }
    return { warnings: warnings, unrecognized: unrecognized, skippedMeta: skippedMeta };
  }

  function baseName(fileName) {
    var s = String(fileName || '내 번역본').replace(/\.[^.]+$/, '');
    s = s.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
    return s.slice(0, 40) || '내 번역본';
  }

  function parse(text, fileName) {
    if (typeof text !== 'string' || !text.trim()) {
      return { ok: false, error: '파일이 비어 있습니다.' };
    }
    var name = baseName(fileName);
    var builder = new Builder();
    var json = tryParseJson(text);
    var kind = 'txt';
    var warnings = [];
    if (json !== null && typeof json === 'object') {
      kind = 'json';
      if (json && !Array.isArray(json) && typeof json.name === 'string' && json.name.trim()) name = json.name.trim().slice(0, 40);
      else if (json && !Array.isArray(json) && typeof json.translation === 'string' && json.translation.trim()) name = json.translation.trim().slice(0, 40);
      else if (json && !Array.isArray(json) && typeof json.title === 'string' && json.title.trim() && !/성경전서/.test(json.title)) name = json.title.trim().slice(0, 40);
      feedUnknown(json, builder, 0);
    } else {
      var r = parseTxt(text, builder);
      warnings = r.warnings;
    }
    var built = builder.build();
    if (!built.books.length || built.stats.verses === 0) {
      return { ok: false, error: '성경 본문을 찾지 못했습니다. JSON 또는 "창세기 1:1 태초에…" 형식의 TXT인지 확인해 주세요.' };
    }
    // 빈 절(번호만 있고 본문 없음) 비율이 높으면 경고
    var maxPossible = 0;
    built.books.forEach(function (b) {
      b.chapters.forEach(function (c) { maxPossible += c.length; });
    });
    var holes = maxPossible - built.stats.verses;
    if (holes > 0) warnings.unshift('본문이 비어 있는 절 ' + holes + '개(번호 건너뜀)는 빈 줄로 표시됩니다.');
    return {
      ok: true,
      kind: kind,
      name: name,
      books: built.books,
      stats: built.stats,
      warnings: warnings
    };
  }

  root.BParser = { parse: parse, resolveBookLoose: resolveBookLoose, baseName: baseName };
})(typeof window !== 'undefined' ? window : globalThis);
