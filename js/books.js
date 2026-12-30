/* 책 메타데이터·별칭 테이블 — 성경 본문 파서와 UI가 함께 사용 */
(function (root) {
  'use strict';

  // 66권 (개역한글 순서). id 1~39 구약, 40~66 신약.
  var BOOKS = [
    { id: 1,  name: '창세기',       abbr: '창',   ot: true  },
    { id: 2,  name: '출애굽기',     abbr: '출',   ot: true  },
    { id: 3,  name: '레위기',       abbr: '레',   ot: true  },
    { id: 4,  name: '민수기',       abbr: '민',   ot: true  },
    { id: 5,  name: '신명기',       abbr: '신',   ot: true  },
    { id: 6,  name: '여호수아',     abbr: '수',   ot: true  },
    { id: 7,  name: '사사기',       abbr: '삿',   ot: true  },
    { id: 8,  name: '룻기',         abbr: '룻',   ot: true  },
    { id: 9,  name: '사무엘상',     abbr: '삼상', ot: true  },
    { id: 10, name: '사무엘하',     abbr: '삼하', ot: true  },
    { id: 11, name: '열왕기상',     abbr: '왕상', ot: true  },
    { id: 12, name: '열왕기하',     abbr: '왕하', ot: true  },
    { id: 13, name: '역대상',       abbr: '대상', ot: true  },
    { id: 14, name: '역대하',       abbr: '대하', ot: true  },
    { id: 15, name: '에스라',       abbr: '스',   ot: true  },
    { id: 16, name: '느헤미야',     abbr: '느',   ot: true  },
    { id: 17, name: '에스더',       abbr: '에',   ot: true  },
    { id: 18, name: '욥기',         abbr: '욥',   ot: true  },
    { id: 19, name: '시편',         abbr: '시',   ot: true  },
    { id: 20, name: '잠언',         abbr: '잠',   ot: true  },
    { id: 21, name: '전도서',       abbr: '전',   ot: true  },
    { id: 22, name: '아가',         abbr: '아',   ot: true  },
    { id: 23, name: '이사야',       abbr: '사',   ot: true  },
    { id: 24, name: '예레미야',     abbr: '렘',   ot: true  },
    { id: 25, name: '예레미야애가', abbr: '애',   ot: true  },
    { id: 26, name: '에스겔',       abbr: '겔',   ot: true  },
    { id: 27, name: '다니엘',       abbr: '단',   ot: true  },
    { id: 28, name: '호세아',       abbr: '호',   ot: true  },
    { id: 29, name: '요엘',         abbr: '욜',   ot: true  },
    { id: 30, name: '아모스',       abbr: '암',   ot: true  },
    { id: 31, name: '오바댜',       abbr: '옵',   ot: true  },
    { id: 32, name: '요나',         abbr: '욘',   ot: true  },
    { id: 33, name: '미가',         abbr: '미',   ot: true  },
    { id: 34, name: '나훔',         abbr: '나',   ot: true  },
    { id: 35, name: '하박국',       abbr: '합',   ot: true  },
    { id: 36, name: '스바냐',       abbr: '습',   ot: true  },
    { id: 37, name: '학개',         abbr: '학',   ot: true  },
    { id: 38, name: '스가랴',       abbr: '슥',   ot: true  },
    { id: 39, name: '말라기',       abbr: '말',   ot: true  },
    { id: 40, name: '마태복음',     abbr: '마',   ot: false },
    { id: 41, name: '마가복음',     abbr: '막',   ot: false },
    { id: 42, name: '누가복음',     abbr: '눅',   ot: false },
    { id: 43, name: '요한복음',     abbr: '요',   ot: false },
    { id: 44, name: '사도행전',     abbr: '행',   ot: false },
    { id: 45, name: '로마서',       abbr: '롬',   ot: false },
    { id: 46, name: '고린도전서',   abbr: '고전', ot: false },
    { id: 47, name: '고린도후서',   abbr: '고후', ot: false },
    { id: 48, name: '갈라디아서',   abbr: '갈',   ot: false },
    { id: 49, name: '에베소서',     abbr: '엡',   ot: false },
    { id: 50, name: '빌립보서',     abbr: '빌',   ot: false },
    { id: 51, name: '골로새서',     abbr: '골',   ot: false },
    { id: 52, name: '데살로니가전서', abbr: '살전', ot: false },
    { id: 53, name: '데살로니가후서', abbr: '살후', ot: false },
    { id: 54, name: '디모데전서',   abbr: '딤전', ot: false },
    { id: 55, name: '디모데후서',   abbr: '딤후', ot: false },
    { id: 56, name: '디도서',       abbr: '딛',   ot: false },
    { id: 57, name: '빌레몬서',     abbr: '몬',   ot: false },
    { id: 58, name: '히브리서',     abbr: '히',   ot: false },
    { id: 59, name: '야고보서',     abbr: '약',   ot: false },
    { id: 60, name: '베드로전서',   abbr: '벧전', ot: false },
    { id: 61, name: '베드로후서',   abbr: '벧후', ot: false },
    { id: 62, name: '요한일서',     abbr: '요일', ot: false },
    { id: 63, name: '요한이서',     abbr: '요이', ot: false },
    { id: 64, name: '요한삼서',     abbr: '요삼', ot: false },
    { id: 65, name: '유다서',       abbr: '유',   ot: false },
    { id: 66, name: '요한계시록',   abbr: '계',   ot: false }
  ];

  // 흔한 한국어·영어 약어와 표기 변형 (정규화: 공백 제거·소문자)
  var EXTRA = {
    1:  ['창세', '창세기', 'gen', 'genesis', 'gn'],
    2:  ['출애굽', '출애굽기', '출교', 'exo', 'exodus', 'ex'],
    3:  ['레위', '레위기', 'lev', 'leviticus', 'lv'],
    4:  ['민수', '민수기', 'num', 'numbers', 'nm', 'nu'],
    5:  ['신명', '신명기', 'deut', 'deuteronomy', 'deu', 'dt'],
    6:  ['여호', '여호수아', '수아', 'joshua', 'jos', 'josh'],
    7:  ['사사', '사사기', 'judg', 'judges', 'jdg', 'jg'],
    8:  ['룻', '룻기', '루스', 'ruth', 'rut', 'ru'],
    9:  ['사무엘상', '삼상', '사무엘1', '사무엘1서', '사무엘상서', '1사무엘', '1사무엘상', '1삼', '1삼상', '1사무엘서',
         '1samuel', '1sam', '1sa', '1sm', 'samuel1', 'sam1'],
    10: ['사무엘하', '삼하', '사무엘2', '사무엘2서', '사무엘하서', '2사무엘', '2사무엘하', '2삼', '2삼하', '2사무엘서',
         '2samuel', '2sam', '2sa', '2sm', 'samuel2', 'sam2'],
    11: ['열왕기상', '왕상', '열왕1', '열왕기1', '열왕기1서', '열왕상', '1열왕', '1열왕기', '1왕상', '1왕',
         '1kings', '1king', '1ki', '1kgs', 'kings1', 'king1'],
    12: ['열왕기하', '왕하', '열왕2', '열왕기2', '열왕기2서', '열왕하', '2열왕', '2열왕기', '2왕하', '2왕',
         '2kings', '2king', '2ki', '2kgs', 'kings2', 'king2'],
    13: ['역대상', '대상', '역대1', '역대기상', '1역대', '1역대상', '1대상',
         '1chronicles', '1chron', '1chr', '1ch', 'chronicles1', 'chron1'],
    14: ['역대하', '대하', '역대2', '역대기하', '2역대', '2역대하', '2대하',
         '2chronicles', '2chron', '2chr', '2ch', 'chronicles2', 'chron2'],
    15: ['에스라', '스', 'ezra', 'ezr', 'ez'],
    16: ['느헤미야', '느헴', '느', 'nehemiah', 'neh', 'ne'],
    17: ['에스더', '에스텔', '에', 'esther', 'esth', 'est', 'es'],
    18: ['욥', '욥기', 'job', 'jb'],
    19: ['시편', '시', '시서', 'psalm', 'psalms', 'psa', 'ps', 'psm'],
    20: ['잠언', '잠', 'prov', 'proverbs', 'pro', 'prv', 'pr'],
    21: ['전도서', '전도', '전', 'ecc', 'ecclesiastes', 'eccl', 'ec'],
    22: ['아가', '아가서', '아', 'song', 'songofsolomon', 'songs', 'sos', 'sng', 'ct'],
    23: ['이사야', '이사', '사', 'isaiah', 'isa', 'is'],
    24: ['예레미야', '예레', '렘', 'jeremiah', 'jer', 'jr'],
    25: ['예레미야애가', '애가', '예레애가', '예레애', '애', 'lamentations', 'lam', 'la'],
    26: ['에스겔', '에스겔서', '겔', 'ezekiel', 'ezek', 'ezk', 'eze'],
    27: ['다니엘', '단', 'daniel', 'dan', 'dn', 'da'],
    28: ['호세아', '호', 'hosea', 'hos', 'ho'],
    29: ['요엘', '욜', 'joel', 'jol', 'jl'],
    30: ['아모스', '암', 'amos', 'amo', 'am'],
    31: ['오바댜', '오바디야', '옵', 'obadiah', 'obad', 'oba', 'ob'],
    32: ['요나', '욘', 'jonah', 'jon', 'jnh'],
    33: ['미가', '미가서', '미', 'micah', 'mic', 'mi'],
    34: ['나훔', '나', 'nahum', 'nah', 'na', 'nam'],
    35: ['하박국', '합', 'habakkuk', 'hab', 'hbk'],   // v1.6.9: 'hb' 는 히브리서(58) 별칭 — 하박국은 hab/hbk 만
    36: ['스바냐', '습', 'zephaniah', 'zeph', 'zep', 'zp'],
    37: ['학개', '학', 'haggai', 'hag', 'hg'],
    38: ['스가랴', '슥', '스카랴', 'zechariah', 'zech', 'zec', 'zc'],
    39: ['말라기', '말', 'malachi', 'mal', 'ml'],
    40: ['마태', '마태복음', '마태복음서', '마', 'matthew', 'matt', 'mat', 'mt'],
    41: ['마가', '마가복음', '마가복음서', '막', 'mark', 'mrk', 'mar', 'mk'],
    42: ['누가', '누가복음', '누가복음서', '눅', 'luke', 'luk', 'lk'],
    43: ['요한', '요한복음', '요한복음서', '요', 'john', 'jhn', 'jn'],
    44: ['사도행전', '사도', '행전', '행', 'acts', 'act', 'ac'],
    45: ['로마서', '로마', '롬', 'romans', 'rom', 'rm', 'ro'],
    46: ['고린도전서', '고린도전', '고전', '고린1', '고린도1서', '고린도1', '1고린', '1고린도', '1고린도전서', '1고전',
         '1corinthians', '1cor', '1co'],
    47: ['고린도후서', '고린도후', '고후', '고린2', '고린도2서', '고린도2', '2고린', '2고린도', '2고린도후서', '2고후',
         '2corinthians', '2cor', '2co'],
    48: ['갈라디아서', '갈라디아', '갈라', '갈', 'galatians', 'gal', 'ga'],
    49: ['에베소서', '에베소', '엡', 'ephesians', 'eph', 'ep'],
    50: ['빌립보서', '빌립보', '빌립', '빌', 'philippians', 'phil', 'php', 'pp'],
    51: ['골로새서', '골로새', '골', 'colossians', 'col', 'cl'],
    52: ['데살로니가전서', '데살로니가전', '살전', '데살전', '살로니가전서', '1살', '1데살', '1데살로니가', '1데살로니가전서',
         '1thessalonians', '1thess', '1th', '1thes', '1ts'],
    53: ['데살로니가후서', '데살로니가후', '살후', '데살후', '살로니가후서', '2살', '2데살', '2데살로니가', '2데살로니가후서',
         '2thessalonians', '2thess', '2th', '2thes', '2ts'],
    54: ['디모데전서', '디모데전', '딤전', '딤모데전서', '1딤', '1디모데', '1디모데전서', '1딤전',
         '1timothy', '1tim', '1ti', '1tm'],
    55: ['디모데후서', '디모데후', '딤후', '딤모데후서', '2딤', '2디모데', '2디모데후서', '2딤후',
         '2timothy', '2tim', '2ti', '2tm'],
    56: ['디도서', '디도', '딛', 'titus', 'tit', 'ti'],
    57: ['빌레몬서', '빌레몬', '몬', '빌레몬서', 'philemon', 'philem', 'phm', 'pm'],
    58: ['히브리서', '히브리', '히', 'hebrews', 'heb', 'hb'],
    59: ['야고보서', '야고보', '약', 'james', 'jas', 'jam', 'jm'],
    60: ['베드로전서', '베드로전', '벧전', '벱전', '1벧', '1베드로', '1베드로전서', '1벧전',
         '1peter', '1pet', '1pe', '1pt'],
    61: ['베드로후서', '베드로후', '벧후', '벱후', '2벧', '2베드로', '2베드로후서', '2벧후',
         '2peter', '2pet', '2pe', '2pt'],
    62: ['요한일서', '요한1서', '요한1', '요일', '1요', '1요한', '1요한1서', '1요일',
         '1john', '1jn', '1jhn', '1john1'],
    63: ['요한이서', '요한2서', '요한2', '요이', '2요', '2요한', '2요한2서', '2요이',
         '2john', '2jn', '2jhn'],
    64: ['요한삼서', '요한3서', '요한3', '요삼', '3요', '3요한', '3요한3서', '3요삼',
         '3john', '3jn', '3jhn'],
    65: ['유다서', '유다', '유', 'jude', 'jud', 'jd'],
    66: ['요한계시록', '계시록', '계시', '요한묵시록', '묵시록', '계', 'revelation', 'revelations', 'rev', 're', 'rv']
  };

  function norm(s) {
    return String(s == null ? '' : s).replace(/[\s\u00a0]+/g, '').replace(/[.·:'"]/g, '').toLowerCase();
  }

  // 정규화 키 → 책 id
  var ALIAS = Object.create(null);
  BOOKS.forEach(function (b) {
    [b.name, b.abbr].concat(EXTRA[b.id] || []).forEach(function (a) {
      var k = norm(a);
      if (k && ALIAS[k] == null) ALIAS[k] = b.id;
    });
  });

  // 별칭 길이 내림차순 목록 (파서의 접두 매칭용)
  var ALIAS_KEYS = Object.keys(ALIAS).sort(function (a, b) { return b.length - a.length; });

  function resolveBook(name) {
    if (name == null) return 0;
    var k = norm(name);
    if (ALIAS[k]) return ALIAS[k];
    // 앞의 '제' 또는 뒤의 '서' 변형 정도만 보정
    var k2 = k.replace(/^제/, '');
    if (ALIAS[k2]) return ALIAS[k2];
    if (ALIAS[k + '서']) return ALIAS[k + '서'];
    return 0;
  }

  var BY_ID = {};
  BOOKS.forEach(function (b) { BY_ID[b.id] = b; });

  root.BookMeta = {
    BOOKS: BOOKS,
    BY_ID: BY_ID,
    ALIAS: ALIAS,
    ALIAS_KEYS: ALIAS_KEYS,
    norm: norm,
    resolveBook: resolveBook,
    OT_COUNT: 39,
    NT_COUNT: 27
  };
})(typeof window !== 'undefined' ? window : globalThis);
