/* 생김새가 겹치지 않게 — 사람마다 다른 얼굴
   예전: 마을 사람 · 길손 · 가게 주인 · 기사 · 아이들이 「농부」 「상인」 「아이」 같은 틀(G.cast.folk) 스물네 개를 그대로 써서,
         레드의 떠돌이 상인 · 옐로의 향신료 상인 · 단풍 협곡의 장터 상인 · 설원 상점 주인이 모두 같은 사람처럼 보였다(이름이 다른 213명이 생김새 128가지를 나눠 썼다).
   이제: 이야기 인물(G.cast)은 그대로 두되 서로 겹치면 뒤의 사람 옷빛을 바꾸고,
         나머지 모든 사람은 「누구인가」마다 머리 모양 · 머리 색 · 옷 색(지역 빛깔 쪽으로) · 아랫도리 · 테두리 · 눈 · 피부 · 장신구를 정해 준다 — 한 번 정하면 늘 같다.
         틀 그대로인 「역할」은 지도 · 자리마다(장면에 불려 나온 사람은 이름 · 지역 · 몇 번째) 다른 사람,
         틀에 손을 댄 「그 사람」은 이름 + 차림이 같으면 어디서든 같은 얼굴(손수 정한 생김새는 안 겹치면 그대로).
         역할을 알아보게 하는 것(성별 · 나이 · 옷 모양 · 모자 종류 · 갑옷 · 수녀 두건 · 망토 · 가면 · 들고 있는 물건)은 그대로 둔다.
   「눈에 보이는 생김새」(색은 색상 30° · 밝기 세 단계 덩어리로)가 이미 다른 사람 것이면 다시 고른다 — 주인공 · 이야기 인물과도 겹치지 않는다.
   같은 사람은 지역이 바뀌어도 같다(이야기 인물 · 마을 주민 id). 장면 속 대사 얼굴(초상)도 같은 생김새로 그려진다. */
(function () {
  'use strict';
  const G = globalThis.G;
  const ST = G.story, OW = G.ow;
  const TS = G.tiles.TS;
  const W = () => G.world;

  /* ═════════ 눈에 보이는 생김새 (지문) ═════════ */
  function hslB(c) {
    if (!c || typeof c !== 'string' || c[0] !== '#') return String(c);
    const n = parseInt(c.slice(1, 7), 16), R = (n >> 16 & 255) / 255, Gc = (n >> 8 & 255) / 255, B = (n & 255) / 255;
    const mx = Math.max(R, Gc, B), mn = Math.min(R, Gc, B), l = (mx + mn) / 2, d = mx - mn;
    const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0; if (d) { if (mx === R) h = ((Gc - B) / d) % 6; else if (mx === Gc) h = (B - R) / d + 2; else h = (R - Gc) / d + 4; h *= 60; if (h < 0) h += 360; }
    const L = l < 0.32 ? 'd' : l < 0.68 ? 'm' : 'l';
    return sat < 0.2 ? 'g' + L : (Math.round(h / 30) % 12) + L;
  }
  const DEF = { gender: 'boy', age: 'teen', skin: 'light', hair: 'short', hc: '#5a3a28', top: 'tunic', tc: '#3aa84a', bottom: 'pants', bc: '#6a5a44', hat: null, acc: [], glasses: false, beard: null, cape: null, mask: false };
  function sig(L0) {
    const L = Object.assign({}, DEF, L0 || {});
    if (L.kind) return 'beast:' + L.kind;
    // 투구 · 두건 · 수녀 두건은 머리를 덮는다 — 머리 모양 · 머리 색이 달라도 겉으로는 같아 보이니 지문에서 뺀다 (갑옷 빛 · 깃털 · 망토로 갈라야 한다)
    const covered = L.hat === 'helm' || L.hat === 'hood' || L.hat === 'veil';
    return [L.gender, L.age, L.skin, covered ? '' : L.hair, covered || L.hair === 'bald' ? '' : hslB(L.hc), L.top, hslB(L.tc), L.bottom, hslB(L.bc), L.hat || '-', L.hat ? hslB(L.hatC || '#9a9ab8') : '',
      (L.acc || []).slice().sort().join('+'), L.beard ? 'b' : '', L.glasses ? 'gl' : '', L.cape ? 'cp' + hslB(L.cape) : '', L.mask ? 'mask' : '', L.hat === 'helm' && L.plume ? 'pl' + hslB(L.plume) : ''].join('|');
  }

  /* ═════════ 고를 것들 (탁한 색 배제 · 지역별 조화 팔레트 확장) ═════════ */
  const HAIR = [
    '#221614', '#3d261a', '#5d3924', '#7e4d2a', '#a86730', '#cb8f46', '#e4bc72', '#f2dfa8',
    '#252c44', '#3e2c64', '#6d4ca4', '#2a4c84', '#4e80c2', '#266e60', '#58a062', '#8c2832',
    '#ca4430', '#ea7b4c', '#d85c8e', '#f2a4c4', '#786e8e', '#a698bc', '#3e5468', '#b85046',
  ];
  const HAIR_OLD = ['#ece8e0', '#d2ced0', '#b8b4c4', '#ded6c6', '#c6c0ce', '#f2eee8', '#a6a4b4', '#d0c8dc', '#e2dcd4'];
  const CLOTH = [
    '#cc4c3c', '#ec7c48', '#ecb846', '#c8c444', '#72b646', '#329a5c', '#2e9ca4', '#3678ca',
    '#4a5cc4', '#7858cc', '#ac58ae', '#cc588c', '#9c5a38', '#5e8854', '#4e6ea0', '#ece6da',
    '#b84858', '#d48c44', '#3e8074', '#864468', '#9ec8ec', '#f4c8dc', '#c2e6b4', '#e0a264',
    '#663e6c', '#2f5878', '#a63e38', '#5498b8',
  ];
  const REG = {
    green: ['#4e9e4a', '#76bc46', '#327c44', '#8ea842', '#a8ce70', '#4a8e6e', '#d2b668', '#9e723a', '#3e9278', '#bae088', '#68b058', '#c8d67c', '#2c6848', '#e0ca80'],
    red: ['#ce4838', '#ac382c', '#ee7c44', '#92342c', '#de9c5a', '#7c362c', '#ee5c4c', '#c46238', '#e47240', '#f4a270', '#b62e3e', '#d85848', '#f08a4c', '#9e442c'],
    blue: ['#3278ca', '#26569e', '#2e9ca4', '#66ace0', '#263c72', '#eaf0fc', '#428ec0', '#1e6e94', '#88cce8', '#527eb4', '#3c62b8', '#60b8c8', '#224c84', '#b6dcfa'],
    yellow: ['#ecb844', '#dc9828', '#d07a38', '#eed288', '#b47a32', '#ee9e58', '#d0a23c', '#f4cc6c', '#c09036', '#e0c26c', '#e6a62c', '#f0d898', '#c8702e', '#d8b448'],
    purple: ['#7858cc', '#583890', '#aa78de', '#8e489e', '#cea2e4', '#4a3874', '#be58ac', '#685aa2', '#9e6ac0', '#dcbef4', '#6a44b2', '#b668d2', '#82468a', '#9880dc'],
    rainbow: ['#ff7a7a', '#ffb84a', '#e8dc56', '#62e078', '#56b8ff', '#b87aff', '#ff86d2', '#70e8d8', '#ffa8a0', '#a4f8a4', '#ff9860', '#7ad0ff', '#d68eff', '#ffdc70'],
    white: ['#ecf2fc', '#cadbec', '#a4c2de', '#dce6f2', '#bccce0', '#8aa6c4', '#f4f4fa', '#c2cedc', '#96b8dc', '#e2eaf8', '#d0d8f0', '#b4d0ec', '#eef6ff', '#a8b8d6'],
    gray: ['#768098', '#545e74', '#9aa4b8', '#626c82', '#8490a8', '#485064', '#acb4c6', '#6e788e', '#8888a2', '#5e6e84', '#98a0b2', '#747892'],
    black: ['#3a3258', '#2a2240', '#4c3872', '#5c4a86', '#282648', '#3c2852', '#4a3e66', '#6c5694', '#383662', '#5e3866', '#462a5c', '#30345a'],
    colorful: ['#ff8652', '#50e8a8', '#5a62ee', '#ffd846', '#ea58d6', '#54c8ee', '#a4e852', '#ff5678', '#ffa636', '#7a58ff', '#ff70a8', '#42d8c8', '#c668ff', '#ffba5a'],
    mist: ['#5c9292', '#3e7274', '#82b2ac', '#4c8084', '#a4c8c0', '#346266', '#6ca49e', '#94beb8', '#4e9288', '#b8d6ce', '#7298a8', '#58829a'],
    amber: ['#ce7836', '#ac5828', '#ee9a46', '#8e4826', '#dea85c', '#bc6836', '#ecc06c', '#7e381e', '#dc8836', '#f4b05c', '#c66c2a', '#e4923e', '#d6b064', '#9e542a'],
  };
  const BOT = ['#383c54', '#4e382e', '#263a62', '#5c483a', '#325042', '#522c46', '#26283a', '#6c543e', '#382a54', '#4e5c72', '#786246', '#265054', '#58382c', '#343a62', '#46345c', '#304868'];
  const BOOTS = ['#4a2e22', '#5c3a26', '#322634', '#68422c', '#2a364e', '#4e3628', '#3c2a2e', '#5a4434'];
  const TRIM = ['#eedca8', '#f4e4b4', '#ecc85a', '#d0d4e2', '#ffa878', '#86ccff', '#b4f2a4', '#f4a8cc', '#fffaf0', '#e09c5a', '#cc7a3c', '#bc7eff', '#f2d282', '#9ee6d8'];
  const EYE = ['#4a7ad8', '#3aa86a', '#b26836', '#8a4ac8', '#ce485a', '#3090b2', '#5e76a2', '#dca22e', '#684028', '#265ea4', '#4ab8c8', '#c86a8c'];
  const SKINS = ['light', 'fair', 'tan', 'light', 'brown', 'fair', 'deep', 'light'];
  // 갑옷 빛: 강철 · 무쇠 · 청동 · 금 · 푸른 강철 · 녹청 · 붉은 칠 · 남흑 철 · 흰 법랑 · 보랏빛 · 초록 칠 · 은빛
  const METAL = ['#9ca4b8', '#464a5e', '#b87c3e', '#d8ae3e', '#446cb0', '#429e8e', '#b0444a', '#382f4e', '#dce2f0', '#7c58b0', '#488250', '#ccd2de', '#6488b8', '#c89854'];
  const PLUME = ['#ee3a42', '#367aee', '#f6f6f2', '#ecc23e', '#36ae5e', '#aa58de', '#f486b4', '#2e2a42', '#ee7a28', '#52dcda', '#ff5a78', '#6a96ff'];
  const CAPE = ['#82283e', '#263c82', '#266040', '#5e2872', '#966c28', '#34364e', '#b2382c', '#226c82', '#703a28', '#4a4c84', '#cea43c', '#ece4d4', '#4e326e', '#285a76'];
  const PALE = ['#ecf2fc', '#f4ece2', '#e2eaf6', '#ece4f4', '#f8f8f4', '#dae4f0', '#e6f0f2'];
  const STRAW = ['#ecc874', '#dcb25c', '#f4dc8e', '#cca04c', '#e6c286', '#f0d07a'];
  const GEMS = ['#6ae07a', '#5ab8ff', '#ff5a7a', '#ffd84a', '#b87aff', '#ffffff', '#52e0d4', '#ff9852', '#f486c2'];
  const FLOWERS = ['#ff8ad0', '#ffd84a', '#fffaf0', '#ff7a5a', '#86d0ff', '#c896ff', '#ff9ca0', '#a8f0c0'];
  const RIBBONS = ['#ff6a98', '#ffd84a', '#6ab8ff', '#ff7a52', '#b87aff', '#52d8a8', '#fff4e4', '#e84a5a'];
  const STY = {
    boy: ['short', 'messy', 'spiky', 'slick', 'neat', 'side', 'buzz', 'wavy', 'parted', 'curly', 'shaggy', 'swept'],
    girl: ['long', 'bob', 'twin', 'pony', 'bun', 'braid', 'hime', 'wavy', 'side', 'parted', 'curly', 'swept'],
    boyc: ['short', 'messy', 'spiky', 'buzz', 'side', 'curly', 'swept'],
    girlc: ['twin', 'bob', 'pony', 'braid', 'short', 'curly', 'wavy'],
    boyo: ['bald', 'short', 'side', 'slick', 'buzz', 'parted', 'neat'],
    girlo: ['bun', 'bob', 'short', 'braid', 'long', 'curly', 'wavy'],
  };
  /** 얼굴 생김새(눈매 · 얼굴형 · 주근깨 · 점): 지문에는 넣지 않고 사람마다 이름으로 정한다 — 머리 · 옷이 손수 정한 그대로인 사람도 얼굴은 저마다 다르게 */
  const EYES = { boy: ['round', 'round', 'sharp', 'narrow', 'droopy', 'cat', 'sleepy'], girl: ['round', 'round', 'droopy', 'cat', 'sharp', 'sleepy'], old: ['round', 'sleepy', 'narrow', 'droopy', 'sharp'] };
  function features(L, key) {
    const r = rng(hash('face:' + key));
    const g = L.gender === 'girl' ? 'girl' : 'boy', age = L.age || 'teen';
    if (L.eyeShape == null) L.eyeShape = pick(r, age === 'old' ? EYES.old : EYES[g]);
    if (L.faceShape == null) L.faceShape = age === 'child' ? 'round' : pick(r, ['oval', 'oval', 'round', 'slim']);
    if (L.freckles == null) L.freckles = age !== 'old' && r() < 0.14;
    if (L.mole == null) L.mole = r() < 0.09 ? (r() < 0.5 ? 1 : 2) : 0;
    if (L.eyeBig == null && g === 'girl' && age !== 'old' && r() < 0.3) L.eyeBig = true;
    return L;
  }
  const KEEP_ACC = ['book', 'staff', 'lute', 'quiver', 'sword', 'pauldron'];
  const DECO = ['scarf', 'earring', 'necklace', 'flower'];

  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

  /** 틀(base)을 바탕으로 이 사람의 생김새를 정한다. mode 'colors'는 이야기 인물: 머리는 두고 옷빛만 */
  function variant(base, key, salt, reg, mode) {
    const r = rng(hash(key + '#' + salt));
    const L = JSON.parse(JSON.stringify(base));
    const g = L.gender === 'girl' ? 'girl' : 'boy', age = L.age || 'teen';
    const pal = REG[reg] || null;
    const cloth = () => (pal && r() < 0.6 ? pick(r, pal) : pick(r, CLOTH));
    if (mode !== 'colors') {
      if (L.hair !== 'bald' || r() < 0.4) L.hair = pick(r, STY[g + (age === 'child' ? 'c' : age === 'old' ? 'o' : '')] || STY[g]);
      L.hc = age === 'old' ? pick(r, HAIR_OLD) : pick(r, HAIR);
      L.eye = pick(r, EYE);
      if (r() < 0.55) L.skin = pick(r, SKINS);
      if (g === 'boy' && age !== 'child') L.beard = (age === 'old' ? r() < 0.55 : r() < 0.15) ? (age === 'old' ? pick(r, HAIR_OLD) : L.hc) : null;
      if (age !== 'child') L.glasses = r() < 0.12 ? true : (base.glasses && r() < 0.6);
    }
    if (L.top === 'armor') { L.tc = pick(r, METAL); if (L.cape) L.cape = pal && r() < 0.4 ? pick(r, pal) : pick(r, CAPE); if (L.hat === 'helm') L.hatC = r() < 0.6 ? L.tc : pick(r, METAL); }
    else if (L.hat === 'veil') { L.tc = pick(r, PALE); L.hatC = L.tc; L.bc = pick(r, PALE); }
    else { L.tc = cloth(); if (L.cape) L.cape = pick(r, CAPE); }
    L.trim = pick(r, TRIM);
    if (L.hat !== 'veil') { L.bc = pick(r, BOT); L.boots = pick(r, BOOTS); }
    if (L.hat === 'straw') L.hatC = pick(r, STRAW);
    else if (L.hat && !['helm', 'veil', 'crown'].includes(L.hat)) L.hatC = cloth();
    else if (L.hat === 'helm' && L.top !== 'armor') L.hatC = pick(r, ['#e8c048', '#c8783a', '#9a9ab8', '#5a8a5a', '#c84a3a', '#4a7ab8']);
    if (L.hat === 'helm') L.plume = r() < 0.68 ? pick(r, PLUME) : null;   // 투구 꼭대기 깃털
    if (['pony', 'twin', 'braid', 'bun'].includes(L.hair) && !L.ribbon && r() < 0.72) L.ribbon = pick(r, RIBBONS);
    if (age !== 'old' && mode !== 'colors' && L.ahoge == null && r() < 0.14) L.ahoge = true;
    // 장신구: 들고 있는 물건(책 · 지팡이 · 류트 · 화살통 · 칼 · 어깨받이)은 두고, 조화로운 꾸밈 1~2종을 고른다
    const keep = (L.acc || []).filter((a) => KEEP_ACC.includes(a));
    // 꾸밈: 투구 · 두건 · 수녀 두건을 쓴 사람은 머리 꾸밈(꽃 · 귀걸이) 없이, 꽃 머리핀은 여자 · 아이만
    const covered = L.hat === 'helm' || L.hat === 'hood' || L.hat === 'veil';
    const decos = DECO.filter((d) => !(covered && (d === 'flower' || d === 'earring')) && !(d === 'flower' && g !== 'girl' && age !== 'child'));
    const nextAcc = keep.slice();
    if (decos.length && r() < 0.56) {
      const d1 = pick(r, decos);
      nextAcc.push(d1);
      if (decos.length > 1 && r() < 0.24) {
        const rest = decos.filter((d) => d !== d1);
        nextAcc.push(pick(r, rest));
      }
    }
    L.acc = nextAcc;
    if (L.acc.includes('scarf')) L.scarfC = cloth();
    if (L.acc.includes('necklace') || L.acc.includes('earring')) L.gem = pick(r, GEMS);
    if (L.acc.includes('flower')) L.flowerC = pick(r, FLOWERS);
    return L;
  }

  /* ═════════ 누가 어떤 생김새를 쓰나 ═════════ */
  const TAKEN = new Map();     // 지문 → 누구
  const BYKEY = new Map();     // 누구 → 생김새
  const RESOLVED = new WeakSet();
  const NAMEREG = new Map();   // 이름@지역 → 자리에 선 사람의 생김새 (장면에 같은 이름이 불려 나오면 같은 얼굴로)
  function claim(L, key) { if (!L.kind && !String(key).startsWith('cast:')) features(L, key); const s = sig(L); TAKEN.set(s, key); BYKEY.set(key, L); RESOLVED.add(L); return L; }
  function resolve(base, key, reg, mode, keep) {
    if (BYKEY.has(key)) return BYKEY.get(key);
    if (!base || base.kind) return base;
    if (keep) { const s = sig(base); if (!TAKEN.has(s) || TAKEN.get(s) === key) return claim(JSON.parse(JSON.stringify(base)), key); }   // 손수 정한 생김새가 아무와도 안 겹치면 그대로
    for (let salt = 0; salt < 60; salt++) {
      const L = variant(base, key, salt, reg, salt > 30 && mode === 'colors' ? null : mode);
      const s = sig(L);
      if (!TAKEN.has(s) || TAKEN.get(s) === key) return claim(L, key);
    }
    return claim(variant(base, key, 99, reg, null), key);
  }

  /** 누구인가: 틀(G.cast.folk) 그대로인 사람은 「역할」(떠돌이 행상 · 마을 아이 · 징수 기사 …) — 자리 · 지역마다 다른 사람이다.
      틀에 손을 댄 사람(머리 색 · 옷 색을 따로 정한 사람)은 「그 사람」 — 이름이 같고 생김새가 같으면 어디서 만나도 같은 사람(양치기 핀이 집에서도 천년제에서도) */
  const PRESET = new Set(Object.keys(G.cast.FOLK).map((k) => sig(G.cast.folk(k))));
  const isRole = (base) => PRESET.has(sig(base));
  const personKey = (name, base) => 'n:' + (name || '?') + '|' + sig(base);
  // 같은 사람이 다른 차림으로(광부 루크가 투구를 벗고 집에) — 얼굴 · 머리는 그대로, 바뀐 차림만
  const PERSON = new Map();   // 이름 → { base, L }
  function samePerson(name, base, reg, nth) {
    if (nth) return resolve(base, personKey(name, base) + '#' + nth, reg, null);   // 같은 차림 · 같은 이름이 한자리에 둘 이상(천년성 기사 둘) — 서로 다른 사람
    const key = personKey(name, base);
    if (BYKEY.has(key)) return BYKEY.get(key);
    const p = name && PERSON.get(name);
    if (p) {
      const L = JSON.parse(JSON.stringify(p.L));
      for (const k of new Set([...Object.keys(p.base), ...Object.keys(base)])) if (JSON.stringify(p.base[k]) !== JSON.stringify(base[k])) { if (base[k] === undefined) delete L[k]; else L[k] = JSON.parse(JSON.stringify(base[k])); }
      const s = sig(L);
      if (!TAKEN.has(s) || TAKEN.get(s) === key) return claim(L, key);
    }
    const L = resolve(base, key, reg, null, true);
    if (name && !PERSON.has(name)) PERSON.set(name, { base, L });
    return L;
  }

  /* 1) 주인공(소년 · 소녀)과 이야기 인물 — 먼저 자리를 차지한다. 이야기 인물끼리 겹치면 뒤의 사람 옷빛을 바꾼다 */
  for (const gd of ['boy', 'girl']) { try { const L = ST.heroLook({ gender: gd, flags: {}, equip: {} }); TAKEN.set(sig(L), 'hero:' + gd); } catch (e) { /* 주인공 생김새를 못 읽었다 */ } }
  const CASTLOOK = new WeakSet();
  const PLACEHOLDER = [];   // 명부에 이름만 올리고 생김새는 틀(농부)을 빌린 사람 — 결말의 「그 뒤」에 나오는 마을 주민 넷. 대륙을 지은 뒤 그 주민의 생김새로
  const FARMER = sig(G.cast.folk('farmer'));
  for (const c of Object.values(G.cast.C)) {
    if (!c.look) continue;
    // 이야기 인물: 손수 정한 눈매 · 얼굴형이 없으면 이름으로 정한다 (주근깨 · 점은 붙이지 않는다)
    if (!c.look.kind && c.id !== 'hero') { if (c.look.freckles == null) c.look.freckles = false; if (c.look.mole == null) c.look.mole = 0; features(c.look, 'cast:' + c.id); }
    if (c.look.kind) { CASTLOOK.add(c.look); continue; }
    if (sig(c.look) === FARMER && c.id !== 'farmer') { PLACEHOLDER.push(c); CASTLOOK.add(c.look); continue; }
    const s = sig(c.look), owner = TAKEN.get(s);
    if (owner && owner !== 'cast:' + c.id) {
      const L = resolve(c.look, 'cast:' + c.id, null, 'colors');
      Object.keys(c.look).forEach((k) => delete c.look[k]); Object.assign(c.look, L);   // 같은 객체를 고쳐서, 이미 이 생김새를 들고 있는 곳도 함께 바뀐다
    } else TAKEN.set(s, 'cast:' + c.id);
    CASTLOOK.add(c.look);
  }

  /* 2) 자리에 선 사람(ST.person · ST.folk): 그 지도 · 그 사람마다 */
  const ROOMREG = {};
  const house0 = ST.house;
  ST.house = function (m, o) { if (o && o.id && o.region) ROOMREG[o.id] = o.region; return house0.apply(this, arguments); };
  function regionOfMap(mid, sp) {
    if (mid === 'world') { let pos = [sp.x, sp.y]; try { if (typeof sp.at === 'function') pos = sp.at(G.state); } catch (e) { /* 자리를 못 읽었다 */ } return pos && pos[0] != null ? OW.regionOf(pos[0] | 0, pos[1] | 0) : null; }
    const b = G.build.built[mid]; return (b && b.palName) || ROOMREG[mid] || null;
  }
  function wrapSpec(mid, sp, idx) {
    if (sp.__looks) return; sp.__looks = true;
    let raw = sp.look;
    Object.defineProperty(sp, '__raw', { configurable: true, enumerable: false, get() { return raw; } });
    Object.defineProperty(sp, 'look', {
      configurable: true, enumerable: true,
      get() {
        const cast = sp.id && G.cast.get(sp.id);
        if (cast && (!raw || raw === cast.look)) return raw;   // 이야기 인물: 명부의 생김새 그대로
        if (raw && raw.kind) return raw;
        if (sp.__lk && BYKEY.has(sp.__lk)) return BYKEY.get(sp.__lk);
        const base = raw || (cast && cast.look) || G.cast.folk(sp.folk || 'farmer');
        const reg = regionOfMap(mid, sp);
        const key = cast ? 'cast:' + sp.id : !isRole(base) ? personKey(sp.name, base) : 'p:' + mid + ':' + idx + ':' + (sp.name || '');
        let nth = 0;
        if (!cast && !isRole(base)) { const list = ST.people[mid] || []; for (let j = 0; j < idx; j++) { const o = list[j]; if (o && o.name === sp.name && !(o.id && G.cast.get(o.id)) && o.__raw && sig(o.__raw) === sig(base)) nth++; } }
        const L = !cast && !isRole(base) ? samePerson(sp.name, base, reg, nth) : resolve(base, key, reg, cast ? 'colors' : null);
        sp.__lk = nth ? key + '#' + nth : key;
        if (sp.name && reg && !NAMEREG.has(sp.name + '@' + reg)) NAMEREG.set(sp.name + '@' + reg, L);
        return L;
      },
      set(v) { raw = v; if (sp.__lk) { BYKEY.delete(sp.__lk); sp.__lk = null; } },
    });
  }
  function wrapAll() { for (const mid of Object.keys(ST.people).sort()) ST.people[mid].forEach((sp, i) => wrapSpec(mid, sp, i)); }
  wrapAll();
  const person0 = ST.person;
  ST.person = function (mapId, spec) { const r = person0.apply(this, arguments); const list = ST.people[mapId] || []; wrapSpec(mapId, list[list.length - 1], list.length - 1); return r; };
  // 대륙을 다 지은 뒤 한 번, 정해진 차례(지도 이름 · 등록 순서)로 모두의 생김새를 미리 정한다 — 어느 길로 다니든 같은 사람은 같은 얼굴
  OW.hooks.push(() => {
    wrapAll();
    for (const mid of Object.keys(ST.people).sort()) for (const sp of ST.people[mid]) { try { void sp.look; } catch (e) { /* 정하지 못한 사람은 만날 때 */ } }
    for (const c of PLACEHOLDER) {
      let L = null;
      for (const mid of Object.keys(ST.people).sort()) { const sp = ST.people[mid].find((x) => x.name === c.name && !(x.id && G.cast.get(x.id))); if (sp) { L = sp.look; break; } }
      if (!L) L = resolve(G.cast.folk('farmer'), 'cast:' + c.id, null, null);
      Object.keys(c.look).forEach((k) => delete c.look[k]); Object.assign(c.look, JSON.parse(JSON.stringify(L)));
    }
  });

  /* 3) 장면 · 길가에 불려 나온 사람: 이름 · 지역 · 몇 번째 */
  const NPC0 = G.props.NPC;
  class NPC extends NPC0 {
    constructor(o) {
      super(o);
      try { personalize(this, o || {}); } catch (e) { /* 생김새는 그대로 */ }
    }
  }
  function personalize(n, o) {
    const L0 = n.look;
    if (!L0 || L0.kind || RESOLVED.has(L0) || CASTLOOK.has(L0) || !Object.keys(L0).length) return;
    if (o.cid && G.cast.get(o.cid)) return;          // 이야기 인물(옷을 갈아입은 장면이라도 그대로)
    const m = W() && W().map; if (!m) return;
    const reg = m.overworld ? OW.regionOf(Math.floor(n.x / TS), Math.floor(n.y / TS)) : (m.palName || ROOMREG[m.id] || null);
    if (!isRole(L0)) {   // 그 사람: 어디서나 같은 얼굴 — 같은 차림 · 같은 이름이 지금 이 지도에 또 있으면 다른 사람
      const pk = personKey(n.name, L0); let k = 0;
      for (const e of W().ents) if (e !== n && !e.dead && e._pk === pk) k++;
      n._pk = pk; n.look = samePerson(n.name, L0, reg, k); n.sheet = null; return;
    }
    const base = 'd:' + (n.name || '?') + '@' + (reg || m.id);
    let k = 0; for (const e of W().ents) if (e !== n && !e.dead && e._lookBase === base) k++;
    n._lookBase = base;
    if (k === 0 && n.name && NAMEREG.has(n.name + '@' + reg)) { n.look = NAMEREG.get(n.name + '@' + reg); n.sheet = null; return; }
    n.look = resolve(L0, base + '#' + k, reg, null); n.sheet = null;
  }
  G.props.NPC = NPC;

  G.looks = { sig, variant, resolve, TAKEN, BYKEY, NAMEREG, hslB };
})();

