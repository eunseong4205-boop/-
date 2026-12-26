/* 주요 인물 교차 장면 · 타 마을 순회 방문 · 동료 실시간 난입 담소 (G.castLife, version: 'p6')
   1) 10편 본격 다인 교차 합동 장면 (SCENES) — 조연·사천왕·스승·주역 교차 드라마, 선택지 분기, relWeb 분기, 재감상, 연대기 연동
   2) 주요 인물 타 마을 순회 방문 13건 (ROAMING) — 장 진행도에 따른 실제 마을 등장·교차 대사 (북동 외곽 [8..12, -10..-6])
   3) 동료 실시간 필드·던전·여관·야간·저체력·보스 처치 난입 담소 28종 (BANTERS) — ST.chatter·ST.enterHooks·onBossKill 안전 확장
   4) 공개 API: SCENES, ROAMING, BANTERS, scenesFor(cid), runScene(c, id, replay), banterFor(ctx), version: 'p6' */
(function () {
  'use strict';
  const G = globalThis.G;
  if (!G) return;

  const ST = G.story = G.story || {};
  const D = G.data || {};
  const W = () => G.world;
  const S = () => G.state;
  const TS = (G.tiles && G.tiles.TS) || 16;

  const REGION_NAMES = {
    green: '그린 마을',
    red: '레드 광산촌',
    blue: '블루 항구',
    yellow: '옐로 교역로',
    purple: '퍼플 라벤더원',
    rainbow: '무지개 마을',
    white: '화이트 설원',
    gray: '그레이 공방',
    black: '블랙 밤성',
    colorful: '알록달록 마을',
    amber: '앰버 단풍길',
    mist: '안개 마을',
  };

  /* ───────── 공통 안전 도우미 ───────── */
  function aliasId(id) {
    return id === 'volt' ? 'bolt' : id;
  }
  function ensureCastSeen(s) {
    if (!s) return {};
    if (!s.castSeen || typeof s.castSeen !== 'object') s.castSeen = {};
    return s.castSeen;
  }
  function flag(s, key) {
    return !!(s && s.flags && s.flags[key]);
  }
  function bondOf(s, id) {
    if (!s || !s.bond) return 0;
    const real = aliasId(id);
    if (real === 'bolt') return Math.max(s.bond.bolt || 0, s.bond.volt || 0);
    return s.bond[real] || 0;
  }
  function relState(s, pairId) {
    if (!G.relWeb || typeof G.relWeb.stateOf !== 'function') return 'tension';
    try { return G.relWeb.stateOf(s || S(), pairId) || 'tension'; } catch (_) { return 'tension'; }
  }
  function isWarm(s, pairId) {
    const st = relState(s, pairId);
    return st === 'trust' || st === 'resonance';
  }
  function giveSafe(c, id, n) {
    if (D.ITEMS && D.ITEMS[id] && c && typeof c.give === 'function') c.give(id, n || 1);
  }
  function bondSafe(c, id, delta) {
    if (c && typeof c.bond === 'function') c.bond(aliasId(id), delta);
    else {
      const s = S();
      if (s) {
        s.bond = s.bond || {};
        const k = aliasId(id);
        s.bond[k] = Math.max(0, (s.bond[k] || 0) + (delta || 0));
      }
    }
  }
  function flagSafe(c, key, val) {
    const v = val === undefined ? true : val;
    if (c && typeof c.flag === 'function') c.flag(key, v);
    else {
      const s = S();
      if (s) { s.flags = s.flags || {}; s.flags[key] = v; }
    }
  }
  function routeSafe(c, key, n, silent) {
    if (c && typeof c.route === 'function') c.route(key, n, silent);
  }
  function goldSafe(c, n) {
    if (c && typeof c.gold === 'function') c.gold(n);
  }
  function healSafe(c) {
    if (c && typeof c.heal === 'function') c.heal();
  }
  function sfxSafe(c, k) {
    if (c && typeof c.sfx === 'function') c.sfx(k);
  }
  function faceSafe(c, a, b) {
    if (c && typeof c.face === 'function') c.face(a, b);
  }
  function faceEachSafe(c, a, b) {
    if (c && typeof c.faceEach === 'function') c.faceEach(a, b);
  }
  function emoteSafe(c, who, kind) {
    if (c && typeof c.emote === 'function') c.emote(who, kind);
  }
  function jumpSafe(c, who, h) {
    if (c && typeof c.jump === 'function') c.jump(who, h);
  }
  function toast(msg, kind) {
    if (G.ui && typeof G.ui.toast === 'function') G.ui.toast(msg, kind || 'gold');
  }
  function recordChronicle(s, id, title, outcome, cat) {
    if (!s) return;
    s.chronicle = Array.isArray(s.chronicle) ? s.chronicle : [];
    const entry = { id, title, outcome, cat: cat || 'cast_scene', t: Math.round(s.t || 0) };
    const hit = s.chronicle.find((e) => e && e.id === id);
    if (hit) Object.assign(hit, entry);
    else s.chronicle.push(entry);
  }
  function castName(id) {
    const real = aliasId(id);
    if (G.cast && typeof G.cast.name === 'function') return G.cast.name(real);
    return real;
  }
  function castLook(id) {
    const real = aliasId(id);
    const info = G.cast && typeof G.cast.get === 'function' ? G.cast.get(real) : null;
    return (info && info.look) || undefined;
  }
  function topBonded(s, candidates, count) {
    const uniq = [];
    for (const id of candidates) {
      const k = aliasId(id);
      if (!uniq.includes(k)) uniq.push(k);
    }
    const ranked = uniq.map((id, idx) => ({ id, b: bondOf(s, id), idx }));
    ranked.sort((a, b) => (b.b - a.b) || (a.idx - b.idx));
    return ranked.slice(0, count).map((x) => x.id);
  }
  function activeFollowers(s) {
    const party = (s && Array.isArray(s.party)) ? s.party.map(aliasId) : [];
    if (party.length) return party;
    const Wd = W();
    if (Wd && Array.isArray(Wd.ents)) {
      const fl = Wd.ents.filter((e) => e && e.follower && !e.dead && e.cid).map((e) => aliasId(e.cid));
      if (fl.length) return fl;
    }
    return [];
  }
  function currentRegion(m) {
    const Wd = W();
    const p = Wd && Wd.player;
    const ow = G.ow;
    if (m && m.overworld && ow && typeof ow.regionOf === 'function' && p) {
      try { return ow.regionOf(Math.floor(p.x / TS), Math.floor(p.y / TS)) || 'green'; } catch (_) { return 'green'; }
    }
    if (m && m.region) return m.region;
    if (m && m.id && typeof m.id === 'string') {
      const id = m.id.toLowerCase();
      if (id.includes('inn')) return 'inn';
      for (const reg of Object.keys(REGION_NAMES)) {
        if (id.startsWith(reg[0] + '_') || id.includes(reg)) return reg;
      }
    }
    return '';
  }

  /* ───────── 안전 다인 임시 액터 배치 · 정리 (_castTemp 보장) ───────── */
  function findFreeNear(m, px, py, dx, dy, used) {
    const baseTx = Math.floor((px + dx) / TS);
    const baseTy = Math.floor((py + dy) / TS);
    const offs = [
      [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [-1, 1], [1, -1], [-1, -1],
      [2, 0], [-2, 0], [0, 2], [0, -2],
    ];
    for (const [ox, oy] of offs) {
      const tx = baseTx + ox, ty = baseTy + oy;
      const key = tx + ',' + ty;
      if (used.has(key)) continue;
      if (m && typeof m.inb === 'function' && !m.inb(tx, ty)) continue;
      if (m && typeof m.blocked === 'function' && m.blocked(tx, ty)) continue;
      used.add(key);
      return [tx * TS + 8, ty * TS + 12];
    }
    return [px + dx, py + dy];
  }

  function isHeadless() {
    return typeof document === 'undefined' || !document || !document.getElementById || !document.getElementById('stage');
  }

  function arrangeCast(c, castIds) {
    const Wd = W();
    const p = Wd && Wd.player;
    const m = Wd && Wd.map;
    const spawned = [];
    const actors = {};
    if (!c || typeof c.spawn !== 'function') return { actors, spawned };

    const px = p ? p.x : 160;
    const py = p ? p.y : 160;
    const used = new Set();
    used.add(Math.floor(px / TS) + ',' + Math.floor(py / TS));
    const list = (castIds || []).map(aliasId);
    const n = list.length;
    const hasFade = !isHeadless() && typeof c.fade === 'function';

    list.forEach((cid, idx) => {
      const existing = typeof c.who === 'function' ? c.who(cid) : null;
      if (existing && !existing.dead && existing !== p) {
        actors[cid] = existing;
        return;
      }
      const spread = n <= 1 ? 0 : (idx / (n - 1) - 0.5);
      const ang = Math.PI * 1.5 + spread * Math.min(2.2, 0.72 * n);
      const rad = n >= 6 ? 46 : 34;
      const [sx, sy] = findFreeNear(m, px, py, Math.cos(ang) * rad, Math.sin(ang) * rad * 0.85, used);
      const ent = c.spawn({
        cid,
        x: sx,
        y: sy,
        name: castName(cid),
        look: castLook(cid),
        dir: 'down',
        noEnter: hasFade,
      });
      if (ent) {
        ent._castTemp = true;
        spawned.push(ent);
        actors[cid] = ent;
      }
    });
    return { actors, spawned };
  }

  function cleanupCast(spawned, noFade) {
    for (const e of spawned) {
      if (e && e._castTemp) {
        if (noFade) e._noFade = true;
        e.dead = true;
        e.hidden = true;
      }
    }
    const Wd = W();
    if (Wd && Array.isArray(Wd.ents)) {
      for (const e of Wd.ents) {
        if (e && e._castTemp && !e.dead) {
          if (noFade) e._noFade = true;
          e.dead = true;
          e.hidden = true;
        }
      }
    }
  }

  function tempLeftCount() {
    const Wd = W();
    if (!Wd || !Array.isArray(Wd.ents)) return 0;
    return Wd.ents.filter((e) => e && e._castTemp && !e.dead).length;
  }

  /* ───────── 10편의 본격 다인 교차 합동 장면 (SCENES) ───────── */
  const EVE_ROSTER = [
    'evelyn', 'toria', 'noah', 'volkan', 'luce', 'cassian', 'lea', 'rud',
    'viola', 'lyra', 'yana', 'sepia', 'vera', 'hemia', 'octavio', 'goldy',
    'pika', 'lumie', 'edel', 'iska', 'bolt', 'pyros', 'nocturne', 'midnight',
  ];

  const EVE_OPENING_LINES = {
    evelyn:   '다들 무사히 여기까지 왔구나. 내 낡은 창날보다 네 눈빛이 더 단단해졌단다.',
    toria:    '제일 먼저 말 걸어도 되지? 나 오늘 너 따라 여기까지 오느라 도토리 부적도 새로 닦았어!',
    noah:     '먼 길 오셨죠. 마을 사람들이 부치는 작은 등불이 여기까지 닿길 바랐어요.',
    volkan:   '네 검은 내가 손봐 뒀다. 내일 아침 햇살에 붉게 빛날 테니 걱정 말고 휘둘러라.',
    luce:     '바람 방향이 딱 좋아! 이 출정이 끝나면 가장 넓은 바다로 첫 항해를 떠날 거야.',
    cassian:  '오랜 망설임은 오늘로 끝났소. 내 방패는 이제 왕관이 아니라 그대의 등 뒤를 지킬 것이오.',
    lea:      '새벽단 깃발을 올려 뒀어. 어둠이 길어도 결국 여명은 우리가 열어젖히는 거야.',
    rud:      '숫자는 거짓말 안 해. 오늘 모인 사람 수, 마음의 무게… 전부 이기는 쪽으로 기울었어.',
    viola:    '계산표의 빈칸을 드디어 다 채웠어요. 마지막 변수는 역시 당신이고요.',
    lyra:     '가장 따뜻한 마지막 악장을 조율해 두었어요. 승리의 밤에 누구보다 먼저 들려드릴게요.',
    yana:     '사막의 길잡이별이 북쪽 하늘에서 똑바로 선 밤이야. 길은 절대 어긋나지 않아.',
    sepia:    '감지 완료. 오늘 주변 온도가 평소보다 높다. 아마 동료들의 기대감 때문일 것이다.',
    vera:     '오래전 찻잔 밑에 감춰 둔 서한을 이제야 꺼냈구나. 그대라면 내일을 바르게 쓸 테지.',
    hemia:    '저, 저기… 서고에서 찾은 고대 구절을 읽어 보니까요, 함께 걷는 빛은 절대 꺾이지 않는대요.',
    octavio:  '흐흠, 다리 여덟 개로 별의 궤도를 짚어 보았네. 이리 아름다운 합주는 천 년 만일세.',
    goldy:    '회계부 맨 아래 줄에 이름을 올려 두지. 이번 투자만큼은 이자 없이, 진심으로 거는 걸세.',
    pika:     '동생들이랑 만든 부적 하나 챙겨 왔어. 비록 투박하지만 행운은 확실할 걸?',
    lumie:    '오늘은 희생이 아니라 희망을 위해 기도합니다. 당신과 함께라면 봄빛이 꼭 돌아올 거예요.',
    edel:     '내 검과 맹세는 여전히 순백하오. 그대의 발걸음을 끝까지 호위하겠소.',
    iska:     '눈은 보이지 않지만 오늘 이곳에 모인 빛의 결이 얼마나 고운지 선명히 느껴집니다.',
    bolt:     '장비 점검 끝! 이번엔 누군가를 가두는 기계가 아니라, 모두를 집으로 돌려보낼 장치일세.',
    pyros:    '하하! 신호탄 화약도 최고 등급으로 말아 뒀다네! 새벽이 오면 하늘 끝까지 쏘아 올리지!',
    nocturne: '그림자는 빛이 있어야 비로소 선명해진다. 내 칼날은 이제 앞길을 트는 데 쓰겠다.',
    midnight: '공짜 정보 하나 주지. 내일 아침, 대륙 역사상 제일 통쾌한 해가 뜰 거야. 기대해도 좋아.',
  };

  const SCENES = [
    /* 1. 그린: 에벨린 · 볼칸 · 노아 · 토리아 */
    {
      id: 'cx_green_hearth',
      title: '부뚜막 불씨와 낡은 숫돌',
      region: 'green',
      npcId: 'cast_npc_green_hearth',
      npcName: '부뚜막 곁 약초 손질꾼',
      npcFolk: 'farmerw',
      offX: 8, offY: -6,
      cast: ['evelyn', 'volkan', 'noah', 'toria'],
      summary: '그린 마을 부뚜막에 찾아온 볼칸과 에벨린이 오래된 앙금을 풀고, 노아와 토리아에게 내일의 불씨를 물려주었다.',
      hint: '그린 마을 북동쪽 부뚜막 쉼터',
      when: () => true,
      async play(c, s) {
        const warm = isWarm(s, 'evelyn_volkan');
        await c.narr('초록 이슬이 내린 저녁, 그린 마을 북동쪽 부뚜막 앞에 낯선 쇠 냄새와 구수한 쑥 향이 함께 번졌다.');
        faceEachSafe(c, 'volkan', 'evelyn');
        emoteSafe(c, 'toria', '!');
        await c.say('toria', '우와, 에벨린 할머니! 대장간 볼칸 아저씨가 커다란 보따리를 들고 왔어!', { face: 'happy' });
        await c.say('volkan', '시끄럽다, 다람쥐 녀석. 지나가는 길에 무쇠 냄비나 땜질하러 들른 것뿐이야.', { face: 'normal' });
        await c.say('evelyn', '호호, 광산촌에서 들판 끝까지 지나가는 길이 어디 있느냐. 자, 손 씻고 쑥차나 한 사발 들거라.', { face: 'smile' });
        faceSafe(c, 'noah', 'volkan');
        await c.say('noah', '볼칸 아저씨, 혹시 그 보따리… 아까 창가에서 본 낡은 숫돌이에요?', { face: 'normal' });
        emoteSafe(c, 'volkan', '?');
        await c.say('volkan', '어이쿠, 눈도 밝구나. 꼬마야, 이건 원래 오래전 창날을 갈던 녀석이다. 쓸 일이 없어져서 먼지만 쌓이길래…', { face: 'sad' });
        if (warm) {
          await c.say('evelyn', '네가 지난번에 보내 준 숫돌 덕분에 부엌칼이 반짝반짝하더구나. 오늘은 내가 약차에 꿀을 듬뿍 탔다.', { face: 'happy' });
          await c.say('volkan', '크흠! 그, 그래? 이제야 좀 마실 만한 맛이 나겠군.', { face: 'smile' });
        } else {
          await c.say('evelyn', '창을 내려놓은 건 내가 고른 길이었다. 아직도 그 쇳소리를 원망하진 않는구나.', { face: 'normal' });
          await c.say('volkan', '원망은 무슨… 혼자 짐을 짊어지고 떠나던 네 뒷모습이, 아직도 화덕 불티처럼 눈에 밟혀서 그런다.', { face: 'sad' });
        }
        jumpSafe(c, 'toria', 6);
        await c.say('toria', '둘 다 얼굴이 꼭 익은 홍시 같아! 노아야, 저 숫돌로 내 도토리 깎아도 돼?', { face: 'happy' });
        await c.say('noah', '후후, 그건 너무 아깝잖아. 대신 할머니 부엌칼이 안 무뎌지게 아저씨랑 같이 닦아 두자.', { face: 'smile' });
        await c.say('volkan', '…그래. 어린 녀석들이 참 속이 깊구만. 이 쇠는 이제 누구를 찌르는 칼이 아니라 밥 짓는 냄비를 지키는 데 쓰자.', { face: 'smile' });
        await c.say('evelyn', '그 말에 내 속이 다 시원하구나. 자, 주인공아 — 너도 오늘 밤은 검 말고 따뜻한 숟가락을 쥐거라.', { face: 'happy' });
        const k = await c.choice('부뚜막 앞 네 사람에게 어떤 말을 건넬까?', [
          { t: '볼칸에게: 과거의 부서진 창날도 이제 마을을 지키는 솥과 숫돌이 되었다고 전한다', sub: '볼칸·에벨린 인연 +1 · 화염 연마유 +1' },
          { t: '노아에게: 어른들의 다툼 뒤에도 네가 웃어 준 덕분에 온기가 돌아왔다고 말한다', sub: '노아·토리아 인연 +1 · 회복 물약 +1' },
          { t: '네 사람 모두에게: 여정이 끝나면 이 부뚜막에서 다 같이 햇감자를 쪄 먹자고 약속한다', sub: '4인 전원 인연 +1 · 골드 +110' },
        ], { who: 'evelyn' });
        if (k === 0) {
          bondSafe(c, 'volkan', 1); bondSafe(c, 'evelyn', 1); giveSafe(c, 'tc_oil_fire', 1);
          flagSafe(c, 'rel_evt:evelyn_volkan', true);
          await c.say('volkan', '허, 말 한마디가 망치질보다 묵직하군. 좋다, 다음엔 네 장비까지 말끔히 다듬어 주지.', { face: 'happy' });
          await c.say('evelyn', '그래, 오래 묵은 녹이 오늘 밤 쑥김에 말끔히 씻겨 내려가는구나.', { face: 'smile' });
        } else if (k === 1) {
          bondSafe(c, 'noah', 1); bondSafe(c, 'toria', 1); giveSafe(c, 'potion_r', 1);
          await c.say('noah', '감사해요… 부뚜막 불빛이 오늘따라 정말 따뜻해요.', { face: 'happy' });
          await c.say('toria', '나도 한몫했지? 얼른 나아서 다 같이 들판 뛰자, 노아!', { face: 'happy' });
        } else {
          ['evelyn', 'volkan', 'noah', 'toria'].forEach((id) => bondSafe(c, id, 1));
          goldSafe(c, 110);
          await c.say('volkan', '크하하! 좋다, 그날 감자 굽는 무쇠판은 내가 직접 두드려 들고 오마!', { face: 'happy' });
          await c.say('evelyn', '허허, 그때까지 무사히 몸 성히 돌아오기만 하거라.', { face: 'smile' });
        }
        sfxSafe(c, 'good');
      },
    },

    /* 2. 블루: 옥타비오 · 헤미아 · 베라 · 비올라 */
    {
      id: 'cx_blue_archive',
      title: '젖은 서고의 네 번째 각주',
      region: 'blue',
      npcId: 'cast_npc_blue_archive',
      npcName: '서고 외곽 사서 보조',
      npcFolk: 'scholar',
      offX: 9, offY: -7,
      cast: ['octavio', 'hemia', 'vera', 'viola'],
      summary: '블루 대도서관 옥상 서가에서 네 학자가 지워진 연대기 각주를 복원하며 스승과 제자의 속내를 나누었다.',
      hint: '블루 항구 북동쪽 젖은 서가 앞',
      when: () => true,
      async play(c, s) {
        const warm = isWarm(s, 'viola_luce');
        await c.narr('파도 소리가 돌벽에 스며드는 블루 항구 외곽 서가. 바닷바람에 책장이 파르르 넘어가고 있었다.');
        faceEachSafe(c, 'octavio', 'vera');
        await c.say('octavio', '허허, 베라 교수. 자네가 라벤더원에서 이토록 먼 바닷길까지 직접 걸음을 하다니 별일일세.', { face: 'smile' });
        await c.say('vera', '오래전 찻잔 밑에 눌려 있던 각주 한 장이 자꾸 신경 쓰여서요. 관장님의 봉인 원부를 확인하고 싶었습니다.', { face: 'normal' });
        emoteSafe(c, 'hemia', '!');
        await c.say('hemia', '저, 저기… 베라 교수님! 혹시 「세 번째 달 아래 묻힌 빈 기록부」에 관한 종이인가요?', { face: 'shock' });
        faceSafe(c, 'viola', 'hemia');
        await c.say('viola', '헤미아 씨, 그런 금서 목록을 그렇게 또렷하게 외우시면 어떡해요. 목소리 좀 낮추세요.', { face: 'angry' });
        await c.say('hemia', '아, 죄송해요! 그래도 수수께끼가 풀릴 것 같으면 저도 모르게 말이 빨라져서…!', { face: 'blush' });
        await c.say('vera', '괜찮단다, 헤미아. 진실을 좇는 눈빛에 부끄러워할 필요는 없지. 비올라, 너도 너무 굳어 있지 마라.', { face: 'smile' });
        await c.say('viola', '…저는 그저 교수님께서 예전처럼 세린 선배 이름을 떠올리다 무너지실까 봐 걱정됐을 뿐이에요.', { face: 'sad' });
        await c.say('octavio', '흐음. 지워진 세 줄의 각주는 숫자 하나를 감춘 것이 아니라, 세린이라는 아이가 남긴 부탁이었네.', { face: 'normal' });
        if (warm) {
          await c.say('viola', '루체 씨와 해도를 맞춰 보면서 알았어요. 기록은 완벽해서 남는 게 아니라 누군가 기억해 줘서 남는 거란 걸요.', { face: 'smile' });
        } else {
          await c.say('viola', '빈칸을 남기지 않으려고 밤새 계산만 했는데… 가장 중요한 마음은 책장 바깥에 있었네요.', { face: 'sad' });
        }
        await c.say('hemia', '관장님! 그럼 그 각주의 끝 음절을 제가 찾은 항구 기록과 포개면, 원래 문장이 드러나요!', { face: 'happy' });
        await c.say('octavio', '오호, 다리 여덟 개가 전부 박수를 치는구먼! 베라 교수, 이제 그 낡은 종이를 내려놓아도 되겠군.', { face: 'happy' });
        await c.say('vera', '…고맙다, 모두들. 내 서투른 죄책감 때문에 젊은 너희에게 너무 무거운 숙제를 넘겼구나.', { face: 'smile' });
        const k = await c.choice('복원된 각주를 앞에 둔 네 학자에게 어떤 의견을 보탤까?', [
          { t: '헤미아의 통찰을 칭찬하며 새 각주의 서명란에 네 사람의 이름을 나란히 적게 한다', sub: '헤미아·옥타비오 인연 +1 · 진실의 두루마리 +1' },
          { t: '베라와 비올라에게 스승과 제자가 같은 진실을 함께 짊어지면 가벼워진다고 말한다', sub: '베라·비올라 인연 +1 · 파란 물약 +1' },
          { t: '기록부의 빈칸은 앞으로 우리가 살아갈 이야기로 채우자고 제안한다', sub: '4인 전원 인연 +1 · 골드 +120' },
        ], { who: 'octavio' });
        if (k === 0) {
          bondSafe(c, 'hemia', 1); bondSafe(c, 'octavio', 1); giveSafe(c, 'tc_scroll_reveal', 1);
          await c.say('hemia', '제 이름까지…! 아, 정말이지 잉크가 번지지 않게 조심해서 적을게요!', { face: 'happy' });
          await c.say('octavio', '허허, 역사는 원래 이름 모를 사서의 손끝에서 이어지는 법이지.', { face: 'smile' });
        } else if (k === 1) {
          bondSafe(c, 'vera', 1); bondSafe(c, 'viola', 1); giveSafe(c, 'potion_b', 1);
          await c.say('vera', '네가 그렇게 말해 주니 십 년 묵은 차갑던 찻잔이 조금 따뜻해지는구나.', { face: 'smile' });
          await c.say('viola', '…이제 교수님 혼자 서재를 잠그지 마세요. 저도 옆에서 도울게요.', { face: 'blush' });
        } else {
          ['octavio', 'hemia', 'vera', 'viola'].forEach((id) => bondSafe(c, id, 1));
          goldSafe(c, 120);
          await c.say('octavio', '훌륭한 결론일세! 다음 판본의 첫 문장은 자네 몫으로 비워 두겠네.', { face: 'happy' });
        }
        sfxSafe(c, 'good');
      },
    },

    /* 3. 옐로: 골디 · 피카 · 야나 · 카시안 */
    {
      id: 'cx_yellow_deal',
      title: '모래 천막 아래 공짜 없는 거래',
      region: 'yellow',
      npcId: 'cast_npc_yellow_deal',
      npcName: '오아시스 천막 계산원',
      npcFolk: 'merchant',
      offX: 10, offY: -8,
      cast: ['goldy', 'pika', 'yana', 'cassian'],
      summary: '사막 그늘 천막에서 골디와 피카가 굶주림의 기억을 마주하고, 야나와 카시안이 공정한 곡물 통행로를 성사시켰다.',
      hint: '옐로 교역로 북동쪽 천막 그늘',
      when: () => true,
      async play(c, s) {
        void s;
        await c.narr('뜨거운 낮바람을 피한 모래 천막 안. 금화 한 닢이 탁자 위를 또르르 구르다 멈춰 섰다.');
        faceEachSafe(c, 'goldy', 'pika');
        await c.say('goldy', '피카, 네 녀석이 내 마차에서 슬쩍한 게 밀가루 포대 셋과 설탕 한 봉지라더군. 맞아?', { face: 'normal' });
        emoteSafe(c, 'pika', '!');
        await c.say('pika', '흥, 잡혔으면 잡힌 거지. 대신 동생들 배 채운 건 못 토해 낸다! 날 때려도 좋아!', { face: 'angry' });
        await c.say('cassian', '소란을 피우기 전에 사정을 먼저 듣겠소. 골디 경, 왜 기사단에 인계하지 않고 이곳에 부르셨소?', { face: 'normal' });
        await c.say('goldy', '…기사 나리는 눈치가 빠르군. 이 녀석이 설탕을 고른 이유가 뭔지 아나? 약이 쓴 막내 애 먹이려고 그랬다더군.', { face: 'sad' });
        await c.say('yana', '어쩐지 어젯밤 골목에서 달큰한 냄새가 나더라니. 피카 너, 늘 네 몫은 건너뛰고 동생들만 챙기지.', { face: 'normal' });
        await c.say('pika', '시끄러워, 여우 누나! 공짜는 없다며, 금화왕! 나한테 무슨 값을 치르게 할 건데?', { face: 'angry' });
        await c.say('goldy', '옛날 나도 사막 뒷골목에서 빈 그릇만 핥던 놈이었다. 그래서 공짜를 싫어해 — 값싼 동정은 사람 자존심만 꺾거든.', { face: 'sad' });
        await c.say('cassian', '…사천왕의 회계부 뒤에 그런 기억이 있을 줄은 몰랐소. 경의를 표하오.', { face: 'normal' });
        await c.say('goldy', '자, 거래다. 「그늘 참새단」이 사막 야간 수송로의 모래 웅덩이를 미리 표시해 다오. 대가로 매달 밀가루 열 포대를 정당하게 치르지.', { face: 'smile' });
        emoteSafe(c, 'pika', '?');
        await c.say('pika', '뭐…? 진짜 우리 일손을 정식으로 사겠다는 거야? 도둑질 안 해도 된다고?', { face: 'shock' });
        await c.say('yana', '모래바다 길을 아는 애들이 맡으면 대상 행렬도 한결 안전해질 거야. 내가 별자리 읽는 법도 곁들여 가르쳐 줄게.', { face: 'smile' });
        await c.say('cassian', '공정한 계약이라면 나 역시 기사단 통행 증서에 보증 인장을 찍겠소.', { face: 'smile' });
        const k = await c.choice('네 사람의 뜻밖의 거래를 어떻게 매듭지을까?', [
          { t: '피카의 어깨를 두드리며 정당한 일꾼의 첫걸음을 응원한다', sub: '피카·야나 인연 +1 · 신속의 비약 +1' },
          { t: '골디의 회계부에 「아이들 학비·식량 공제」 조항을 몰래 보태자고 제안한다', sub: '골디·카시안 인연 +1 · 골드 +150' },
          { t: '야나와 함께 첫 야간 수송로 표식을 직접 세우고 오자고 나선다', sub: '4인 전원 인연 +1 · 회복 물약 +1' },
        ], { who: 'goldy' });
        if (k === 0) {
          bondSafe(c, 'pika', 1); bondSafe(c, 'yana', 1); giveSafe(c, 'tc_haste', 1);
          await c.say('pika', '치, 왠지 낯간지럽네. 좋아! 사막의 웅덩이는 하나도 안 빼놓고 표시해 놓을 테니까!', { face: 'happy' });
        } else if (k === 1) {
          bondSafe(c, 'goldy', 1); bondSafe(c, 'cassian', 1); goldSafe(c, 150);
          await c.say('goldy', '후후, 이자율까지 따지는 녀석이로군. 기꺼이 서명하지.', { face: 'happy' });
          await c.say('cassian', '규율이 사람을 살리는 쪽으로 쓰이니 보기가 좋군.', { face: 'smile' });
        } else {
          ['goldy', 'pika', 'yana', 'cassian'].forEach((id) => bondSafe(c, id, 1));
          giveSafe(c, 'potion_r', 1);
          await c.say('yana', '좋아, 오늘 밤 달이 기울기 전에 바람막이 깃발부터 세우러 가자!', { face: 'happy' });
        }
        sfxSafe(c, 'good');
      },
    },

    /* 4. 레드: 볼칸 · 레아 · 루드 · 카시안 */
    {
      id: 'cx_red_blade',
      title: '남매의 흉터와 두 개의 검집',
      region: 'red',
      npcId: 'cast_npc_red_blade',
      npcName: '연무장 옆 숫돌지기',
      npcFolk: 'smith',
      offX: 11, offY: -6,
      cast: ['volkan', 'lea', 'rud', 'cassian'],
      summary: '화덕 열기 아래 레아와 루드 남매가 처음으로 서로의 속마음을 털어놓았고, 카시안과 볼칸이 조용한 증인이 되었다.',
      hint: '레드 광산촌 북동쪽 연무장 어귀',
      when: () => true,
      async play(c, s) {
        const warm = isWarm(s, 'cassian_lea');
        await c.narr('달아오른 쇠 내음이 진동하는 북동쪽 마당. 서로를 스쳐 지나가려던 남매의 발끝이 볼칸의 호출에 멈춰 섰다.');
        faceEachSafe(c, 'lea', 'rud');
        await c.say('rud', '…누나. 볼칸 아저씨가 부르셨다니까 온 거야. 할 말 없으면 곧장 초소로 복귀할게.', { face: 'normal' });
        await c.say('lea', '루드, 뺨 흉터에 또 굳은살이 배겼네. 제대로 약은 바르고 다니는 거야?', { face: 'sad' });
        await c.say('rud', '숫자는 거짓말 안 해. 내 복귀 시간까지 7분 남았어. 잔소리는 사양해.', { face: 'angry' });
        emoteSafe(c, 'volkan', '!');
        await c.say('volkan', '야, 이 바보 남매야! 둘 다 손끝이 떨리는데 무슨 복귀고 무슨 잔소리냐!', { face: 'angry' });
        faceSafe(c, 'cassian', 'rud');
        await c.say('cassian', '루드. 내가 오늘 초소 교대를 30분 늦춰 두었다. 지금은 견습 기사가 아니라 한 사람의 동생으로 서라.', { face: 'normal' });
        await c.say('rud', '…부단장님까지 왜 이러시는 거예요. 누나는 스스로 제복을 벗고 날 두고 갔다고요!', { face: 'sad' });
        await c.say('lea', '두고 간 게 아니야, 루드. 그 제복 안에 계속 서 있으면 네가 먼저 부서질 것 같아서… 내가 먼저 뛰쳐나가 벽을 두드린 거야.', { face: 'sad' });
        await c.say('rud', '그럼 왜 나한테 말 한마디 안 했어…! 난 누나가 죽은 줄 알고 밤마다 원부만 쳐다보면서…!', { face: 'sad' });
        if (warm) {
          await c.say('cassian', '이제는 벽 너머에서 싸울 필요가 없소. 레아 단장과 나 역시 같은 방향으로 검을 고쳐 쥐었으니.', { face: 'smile' });
        } else {
          await c.say('cassian', '나 역시 그대의 누나를 경계했으나, 누구보다 동생의 이름을 지키려 했다는 것만은 부정하지 않겠소.', { face: 'normal' });
        }
        await c.say('volkan', '…자, 똑바로 들어라, 루드. 네 누나가 맡긴 낡은 검집, 안쪽에 네 이름이 아직 긁혀 있다.', { face: 'smile' });
        await c.say('lea', '미안해, 루드. 이제는 너 혼자 울게 두지 않을게.', { face: 'smile' });
        await c.say('rud', '…바보 누나. 다시는 말도 없이 사라지지 마. 약속해.', { face: 'smile' });
        const k = await c.choice('오랜 앙금이 풀린 남매 앞에서 어떤 한마디를 보탤까?', [
          { t: '루드에게: 이제 숫자가 아니라 누나의 목소리도 믿어 보자고 말한다', sub: '루드·레아 인연 +1 · 화염 연마유 +1' },
          { t: '카시안에게: 기사가 아니라 형처럼 후배를 감싸 준 결단을 존중한다고 전한다', sub: '카시안·볼칸 인연 +1 · 골드 +130' },
          { t: '네 사람 모두에게: 이 마당에 모인 검들은 서로를 베지 않고 지킨다고 선언한다', sub: '4인 전원 인연 +1 · 새벽 +1' },
        ], { who: 'volkan' });
        if (k === 0) {
          bondSafe(c, 'rud', 1); bondSafe(c, 'lea', 1); giveSafe(c, 'tc_oil_fire', 1);
          await c.say('rud', '…흥, 아직 계산은 빠르지만 이번엔 누나 말을 100퍼센트 믿어 볼게.', { face: 'happy' });
        } else if (k === 1) {
          bondSafe(c, 'cassian', 1); bondSafe(c, 'volkan', 1); goldSafe(c, 130);
          await c.say('cassian', '형이라… 내 어깨엔 과분한 호칭이나, 기꺼이 새겨 두겠소.', { face: 'smile' });
        } else {
          ['volkan', 'lea', 'rud', 'cassian'].forEach((id) => bondSafe(c, id, 1));
          routeSafe(c, 'dawn', 1, true);
          await c.say('volkan', '하하! 그래, 내 화덕 앞에서는 이보다 든든한 맹세가 없지!', { face: 'happy' });
        }
        sfxSafe(c, 'good');
      },
    },

    /* 5. 화이트: 루미에 · 에델 · 이스카 · 노아 */
    {
      id: 'cx_white_prayer',
      title: '눈꽃이 녹기 전에 드리는 기도',
      region: 'white',
      npcId: 'cast_npc_white_prayer',
      npcName: '성소 언덕 등불 수녀',
      npcFolk: 'nun',
      offX: 8, offY: -9,
      cast: ['lumie', 'edel', 'iska', 'noah'],
      summary: '설원의 작은 성소 앞에서 루미에와 에델, 눈먼 사제 이스카, 그리고 멀리서 온 노아가 희생이 아닌 연대의 기도를 올렸다.',
      hint: '화이트 설원 북동쪽 작은 성소',
      when: () => true,
      async play(c, s) {
        const warm = isWarm(s, 'lumie_cassian');
        await c.narr('하늘에서 내려앉은 눈송이가 촛불에 닿기도 전에 녹아내렸다. 성소 처마 밑에 네 사람이 조용히 둘러섰다.');
        faceSafe(c, 'lumie', 'noah');
        await c.say('lumie', '노아야, 이리 가까이 오렴. 추운 설원까지 오는 길이 무척 고단했겠구나.', { face: 'smile' });
        await c.say('noah', '괜찮아요, 성녀님. 제 병이 나으면 꼭 여기 눈꽃을 직접 보고 싶다고 생각했어요.', { face: 'happy' });
        await c.say('edel', '성녀님께서 무리하여 기력을 쏟으시지 않을까 걱정이오. 이 바람은 뼈를 에일 듯 차갑소.', { face: 'normal' });
        await c.say('iska', '에델 기사님, 성녀님의 숨결이 예전과 다릅니다. 혼자 감당하실 때의 시린 결이 아니라, 따뜻한 온기가 섞여 있어요.', { face: 'smile' });
        emoteSafe(c, 'lumie', '!');
        await c.say('lumie', '이스카… 맞아요. 늘 누군가를 위해 아파해야만 기도가 닿는 줄 알았는데, 그렇지 않았던 걸까요?', { face: 'sad' });
        if (warm) {
          await c.say('lumie', '카시안 님께서도 말씀해 주셨어요. 저 자신을 돌보는 것 역시 세상을 지키는 일이라고요.', { face: 'smile' });
        }
        await c.say('noah', '성녀님이 울면 저도 슬퍼요. 기도는 아프라고 하는 게 아니라, 내일도 같이 웃자고 하는 거잖아요.', { face: 'smile' });
        await c.say('edel', '…작은 아이가 내 평생 맹세보다 훨씬 맑은 진리를 짚어 주었군.', { face: 'smile' });
        await c.say('iska', '보십시오. 눈빛이 보이지 않아도 선명합니다. 지금 네 사람의 손에서 번지는 성광은 누구도 갉아먹지 않아요.', { face: 'happy' });
        await c.say('lumie', '이제야 조금 알 것 같아요. 천 년 동안 꽁꽁 얼어 있던 기도가, 이 작은 손 덕분에 녹아내리고 있네요.', { face: 'happy' });
        faceSafe(c, 'noah', 'edel');
        await c.say('noah', '에델 아저씨도 갑옷 안이 춥죠? 여기 마른 쑥 주머니 하나 드릴게요. 에벨린 할머니가 꼭 넣어 두랬어요.', { face: 'smile' });
        await c.say('edel', '…허, 이토록 작은 손에서 전해지는 향이 설원의 불꽃보다 따뜻하구려. 소중히 품겠소.', { face: 'smile' });
        await c.say('iska', '성녀님, 들리십니까? 멀리 그린 마을의 바람이 이 성소 처마까지 조용히 찾아왔어요.', { face: 'happy' });
        await c.say('edel', '내 검은 이제 고독한 희생을 지키는 칼이 아니라, 성녀님과 이 아이의 웃음을 지키는 방패가 되겠소.', { face: 'normal' });
        const k = await c.choice('따뜻한 성광이 감도는 설원 성소에서 어떤 기도를 보탤까?', [
          { t: '루미에에게: 이제 짐을 나누어 들겠다고 약속한다', sub: '루미에·에델 인연 +1 · 회복 물약 +1' },
          { t: '이스카와 노아의 손을 맞잡아 눈송이의 온기를 함께 느낀다', sub: '이스카·노아 인연 +1 · 파란 물약 +1' },
          { t: '네 사람 모두의 평온한 내일을 위해 조용히 촛불 하나를 더 켠다', sub: '4인 전원 인연 +1 · 완전 회복' },
        ], { who: 'lumie' });
        if (k === 0) {
          bondSafe(c, 'lumie', 1); bondSafe(c, 'edel', 1); giveSafe(c, 'potion_r', 1);
          await c.say('lumie', '…감사해요. 당신 곁이라면 더는 혼자 추운 겨울을 버티지 않아도 되겠네요.', { face: 'happy' });
        } else if (k === 1) {
          bondSafe(c, 'iska', 1); bondSafe(c, 'noah', 1); giveSafe(c, 'potion_b', 1);
          await c.say('iska', '참 고운 맥박이네요. 봄눈 녹는 소리가 꼭 이러할 거예요.', { face: 'smile' });
          await c.say('noah', '히히, 손끝이 간질간질해요!', { face: 'happy' });
        } else {
          ['lumie', 'edel', 'iska', 'noah'].forEach((id) => bondSafe(c, id, 1));
          healSafe(c);
          await c.say('edel', '그 촛불의 온기가 끝내 꺼지지 않도록, 내 전력을 다하겠소.', { face: 'smile' });
        }
        sfxSafe(c, 'good');
      },
    },

    /* 6. 그레이: 볼트 · 세피아 · 루체 · 피로스 */
    {
      id: 'cx_gray_color',
      title: '회색 공방에 띄운 바다 색채',
      region: 'gray',
      npcId: 'cast_npc_gray_color',
      npcName: '철문 옆 색유리 기술자',
      npcFolk: 'mech',
      offX: 12, offY: -7,
      cast: ['bolt', 'sepia', 'luce', 'pyros'],
      summary: '세피아에게 진짜 노을빛과 바다색을 보여 주기 위해 볼트·루체·피로스가 색유리 등불을 완성했다.',
      hint: '그레이 공방 북동쪽 굴뚝 옆',
      when: () => true,
      async play(c, s) {
        const warm = isWarm(s, 'volkan_bolt');
        await c.narr('칙칙한 쇠 연기가 피어오르는 공방 외곽에 유독 맑고 투명한 유리 조각들이 줄지어 빛나고 있었다.');
        await c.say('sepia', '질문. 이 파란 조각을 눈에 대면 왜 바다가 보이는 것처럼 느껴지는가?', { face: 'normal' });
        faceSafe(c, 'luce', 'sepia');
        await c.say('luce', '그게 바로 블루 항구 유리병 조각이거든! 파도 빛을 오래 머금고 있어서 햇살에 비추면 진짜 바다 같아!', { face: 'happy' });
        await c.say('pyros', '호호! 거기에 내 특수 발광 가루를 살짝 섞어 쏘면, 회색 하늘에도 한바탕 무지개가 뜬다네!', { face: 'happy' });
        emoteSafe(c, 'bolt', '!');
        await c.say('bolt', '이봐, 피로스! 내 공방 지붕 위에서 폭발 실험하면 기어박스가 통째로 날아간다고 몇 번을 말했나!', { face: 'angry' });
        await c.say('pyros', '허허, 폭발이 아니라 「광휘 방출」일세! 자네 딸내미한테 색을 보여 주겠다고 밤새 깎은 걸 내가 다 아네만!', { face: 'smile' });
        emoteSafe(c, 'sepia', '?');
        await c.say('sepia', '정정 요청. 나는 기체 번호 N-07이다. 하지만… 볼트의 수염이 파랗게 보이면 조금 웃음이 난다.', { face: 'smile' });
        await c.say('bolt', '…흥. N-07이든 세피아든, 내가 만든 회로에 빛바램의 회색만 채우고 싶진 않았어.', { face: 'sad' });
        if (warm) {
          await c.say('bolt', '볼칸 녀석이 두드려 준 구리 테두리까지 씌우니, 렌즈가 흔들리지도 않는군. 아주 매끈해.', { face: 'smile' });
        }
        await c.say('luce', '자, 셋 세면 등불 덮개를 여는 거야! 하나, 둘… 셋!', { face: 'happy' });
        await c.narr('작은 등불 안에서 코발트빛 바다색과 따뜻한 주황빛 노을이 한꺼번에 쏟아져 공방 돌벽을 물들였다.');
        await c.say('sepia', '시각 회로 기록 중. 주황, 청색, 금빛. …가슴 쪽 발열 부품이 2도 상승했다. 이것이 기쁨인가?', { face: 'happy' });
        await c.say('bolt', '…그래. 계산표엔 없는 숫자지만, 틀림없이 기쁨일세.', { face: 'smile' });
        await c.say('pyros', '크하하! 다음엔 아예 하늘 끝까지 날아오르는 색유리 등대를 만들자고!', { face: 'happy' });
        const k = await c.choice('물든 등불 아래 네 사람에게 어떤 선물을 건넬까?', [
          { t: '세피아에게: 언젠가 진짜 바다를 보며 웃는 날을 꼭 함께 맞자고 말한다', sub: '세피아·루체 인연 +1 · 연막탄 +1' },
          { t: '볼트와 피로스의 협력을 치하하며 새로운 발명 도면을 격려한다', sub: '볼트·피로스 인연 +1 · 골드 +140' },
          { t: '그레이 하늘 아래 떠오른 이 색빛을 마을 사람들에게도 나눠 주자고 제안한다', sub: '4인 전원 인연 +1 · 질서 +1' },
        ], { who: 'sepia' });
        if (k === 0) {
          bondSafe(c, 'sepia', 1); bondSafe(c, 'luce', 1); giveSafe(c, 'tc_smoke', 1);
          await c.say('sepia', '약속 저장 완료. 저장 공간: 영구 보존.', { face: 'happy' });
        } else if (k === 1) {
          bondSafe(c, 'bolt', 1); bondSafe(c, 'pyros', 1); goldSafe(c, 140);
          await c.say('bolt', '자네 안목은 확실히 쓸 만하군. 다음 시제품엔 자네 이름도 새겨 주지.', { face: 'happy' });
        } else {
          ['bolt', 'sepia', 'luce', 'pyros'].forEach((id) => bondSafe(c, id, 1));
          routeSafe(c, 'order', 1, true);
          await c.say('luce', '좋았어! 굴뚝마다 색유리 등불 하나씩 매달면 회색 공방도 금방 반짝일 거야!', { face: 'happy' });
        }
        sfxSafe(c, 'good');
      },
    },

    /* 7. 블랙: 녹턴 · 리라 · 미드나잇 · 카시안 */
    {
      id: 'cx_black_duet',
      title: '자정의 이중주와 지워진 악보',
      region: 'black',
      npcId: 'cast_npc_black_duet',
      npcName: '밤성 성벽 앞 망꾼',
      npcFolk: 'nightm',
      offX: 9, offY: -10,
      cast: ['nocturne', 'lyra', 'midnight', 'cassian'],
      summary: '블랙 밤성 성벽 아래 녹턴과 리라가 잊힌 자장가의 마지막 마디를 복원했고, 미드나잇과 카시안이 밤의 화음을 지켰다.',
      hint: '블랙 밤성 북동쪽 성벽 그늘',
      when: () => true,
      async play(c, s) {
        const warm = isWarm(s, 'nocturne_lyra');
        await c.narr('짙은 남색 구름이 달을 가린 밤성 외곽. 성벽 모퉁이에서 조용한 현 울림이 바람을 타고 흘렀다.');
        faceEachSafe(c, 'nocturne', 'lyra');
        await c.say('lyra', '녹턴 님, 제 자장가의 세 번째 소절이 여기서 늘 끊겼어요. 혹시 나머지 음을 기억하시나요?', { face: 'normal' });
        await c.say('nocturne', '…굳이 파헤쳐서 좋을 것 없는 곡이다. 어둠 속에 묻힌 선율은 그 자리에 두어라.', { face: 'normal' });
        await c.say('midnight', '어이쿠, 또 묵묵부답이네. 아저씨, 발끝으로 박자 맞추고 있는 거 내 야광 눈엔 다 보이거든?', { face: 'smile' });
        emoteSafe(c, 'nocturne', '!');
        await c.say('nocturne', '…쓸데없는 소리를 하는군, 고양이.', { face: 'angry' });
        await c.say('cassian', '나는 그대의 침묵이 겁이 나서가 아니라는 걸 아오. 허나 잊힌 이름을 다시 불러 주는 일도 속죄의 시작이 아니겠소.', { face: 'normal' });
        await c.say('lyra', '천 년 전 그날에도, 이 노래는 누군가 두려워하지 말고 잠들라고 부른 것이었어요. 원망의 노래가 아니에요.', { face: 'smile' });
        if (warm) {
          await c.say('nocturne', '…너와 몇 번이고 마주 앉으며 깨달았다. 그림자조차도 따뜻하게 잠들 권리가 있다는 걸.', { face: 'smile' });
        } else {
          await c.say('nocturne', '내 손으로 지키지 못한 선율을 다시 입에 올릴 자격이 있을지… 아직도 모르겠다.', { face: 'sad' });
        }
        await c.say('midnight', '자자, 변명은 내일하고 — 악보 뒷장 구겨진 네 마디, 내가 딱 맞춰서 챙겨 뒀지. 공짜는 아니지만 오늘은 서비스야.', { face: 'happy' });
        await c.say('lyra', '아… 정말 고마워요, 미드나잇! 녹턴 님, 낮게 한 옥타브만 맞춰 주실래요?', { face: 'happy' });
        await c.narr('낮게 깔린 그림자의 허밍과 맑은 은현의 울림이 어우러지자, 차갑던 성벽 틈의 바람이 잠잠해졌다.');
        await c.say('nocturne', '…이상한 일이군. 천 년 만에 처음으로, 밤이 무겁지 않다.', { face: 'smile' });
        await c.say('cassian', '기억해 두겠소. 검정이 품은 온기 또한 여명에 꼭 필요한 색이라는 것을.', { face: 'smile' });
        const k = await c.choice('자정의 이중주가 끝난 뒤 어떤 말을 남길까?', [
          { t: '리라와 녹턴에게: 이 노래를 모든 마을의 자장가로 전해 주자고 말한다', sub: '녹턴·리라 인연 +1 · 연막탄 +1' },
          { t: '미드나잇의 의리를 치하하며 나중에 맛있는 밤 간식을 약속한다', sub: '미드나잇·카시안 인연 +1 · 골드 +140' },
          { t: '어둠을 지키는 이들에게도 새벽의 자리가 있다는 것을 되새긴다', sub: '4인 전원 인연 +1 · 진실의 두루마리 +1' },
        ], { who: 'lyra' });
        if (k === 0) {
          bondSafe(c, 'nocturne', 1); bondSafe(c, 'lyra', 1); giveSafe(c, 'tc_smoke', 1);
          flagSafe(c, 'rel_evt:nocturne_lyra', true);
          await c.say('lyra', '참 포근한 결말이네요. 제목은 「별빛 아래의 화해」로 지어 둘게요.', { face: 'happy' });
        } else if (k === 1) {
          bondSafe(c, 'midnight', 1); bondSafe(c, 'cassian', 1); goldSafe(c, 140);
          await c.say('midnight', '후후, 기억력 좋으시네! 생선 구이 대신 달콤한 밤우유로 부탁해!', { face: 'happy' });
        } else {
          ['nocturne', 'lyra', 'midnight', 'cassian'].forEach((id) => bondSafe(c, id, 1));
          giveSafe(c, 'tc_scroll_reveal', 1);
          await c.say('nocturne', '…그 자리, 반드시 내 힘으로 지켜 내겠다.', { face: 'smile' });
        }
        sfxSafe(c, 'good');
      },
    },

    /* 8. 무지개: 비올라 · 루체 · 야나 · 토리아 */
    {
      id: 'cx_rainbow_rival',
      title: '무지개 언덕의 네 갈래 내기',
      region: 'rainbow',
      npcId: 'cast_npc_rainbow_rival',
      npcName: '구름 깃발 심판관',
      npcFolk: 'clown',
      offX: 10, offY: -6,
      cast: ['viola', 'luce', 'yana', 'toria'],
      summary: '무지개 언덕 전망대에서 비올라·루체·야나·토리아가 유쾌한 길 찾기 내기를 벌이며 서로의 장점을 인정했다.',
      hint: '무지개 마을 북동쪽 바람 깃발 앞',
      when: () => true,
      async play(c, s) {
        const warm = isWarm(s, 'viola_luce');
        await c.narr('오색 깃발이 바람에 펄럭이는 무지개 언덕. 네 명의 또래 동료가 언덕 끝 전망대를 두고 신경전을 벌이고 있었다.');
        jumpSafe(c, 'toria', 8);
        await c.say('toria', '먼저 깃발 잡는 사람이 대장! 난 구름 나무 타고 일직선으로 갈 거니까 다들 각오해!', { face: 'happy' });
        await c.say('yana', '흥, 바람 결을 읽지도 못하고 뛰다간 빙빙 돌 뿐이야. 내 여우 귀가 제일 빠르거든.', { face: 'smile' });
        await c.say('luce', '에이, 둘 다 틀렸어! 저쪽 능선에서 올라오는 해풍을 타면 단숨에 솟구친다고!', { face: 'happy' });
        await c.say('viola', '다들 정말 비과학적이네요… 지형 경사각과 풍속을 계산하면 서북쪽 돌계단이 최단 경로예요!', { face: 'angry' });
        emoteSafe(c, 'toria', '?');
        await c.say('toria', '어어, 비올라만 말로 뛰고 있는 거 아냐? 준비, 땅!', { face: 'happy' });
        await c.narr('네 사람이 각자의 방식으로 달렸지만, 구름 안개가 갑자기 언덕을 덮으며 모두 한 지점에서 우뚝 멈춰 섰다.');
        await c.say('yana', '안개 때문에 앞이 흐려졌어. 깃발은커녕 발밑도 잘 안 보이네.', { face: 'shock' });
        await c.say('viola', '돌계단이… 제 계산보다 두 걸음 더 틀어졌어요. 바람이 바뀐 탓이에요.', { face: 'sad' });
        await c.say('luce', '좋아! 그럼 비올라가 방향을 계산하고, 야나가 소리를 듣고, 토리아가 높은 데서 깃발을 찾고, 내가 바람을 읽자!', { face: 'happy' });
        if (warm) {
          await c.say('viola', '역시 루체 씨랑 호흡이 맞으면 안개 따윈 문제없네요! 오른쪽 15도, 지금이에요!', { face: 'happy' });
        } else {
          await c.say('viola', '…혼자 이기는 것보다 넷이 같이 도달하는 편이 훨씬 명쾌할지도 모르겠네요.', { face: 'smile' });
        }
        await c.say('toria', '저기 보인다! 빨간 리본 깃발! 야, 다 같이 손잡고 터치하자!', { face: 'happy' });
        await c.say('yana', '후후, 승부는 무승부지만 오늘 기분은 완전 대승이네.', { face: 'happy' });
        const k = await c.choice('동시에 결승선을 밟은 네 친구에게 어떤 상을 줄까?', [
          { t: '비올라의 정확한 나침반 감각을 칭찬하며 기록자 상을 준다', sub: '비올라·루체 인연 +1 · 진실의 두루마리 +1' },
          { t: '토리아와 야나의 민첩한 협력에 맛있는 축제 꼬치를 쏜다', sub: '토리아·야나 인연 +1 · 신속의 비약 +1' },
          { t: '넷 다 똑같이 일등이라며 무지개 리본을 나누어 매 준다', sub: '4인 전원 인연 +1 · 골드 +120' },
        ], { who: 'toria' });
        if (k === 0) {
          bondSafe(c, 'viola', 1); bondSafe(c, 'luce', 1); giveSafe(c, 'tc_scroll_reveal', 1);
          await c.say('viola', '그, 그런 상은 처음 받아 보네요… 다음엔 안개 속에서도 안 틀릴 거예요!', { face: 'blush' });
        } else if (k === 1) {
          bondSafe(c, 'toria', 1); bondSafe(c, 'yana', 1); giveSafe(c, 'tc_haste', 1);
          await c.say('yana', '잘 먹을게! 다음 사막 축제 땐 내가 제일 달콤한 대추로 보답할게.', { face: 'happy' });
        } else {
          ['viola', 'luce', 'yana', 'toria'].forEach((id) => bondSafe(c, id, 1));
          goldSafe(c, 120);
          await c.say('luce', '좋았어! 우리 넷이 뭉치면 대륙 어디서든 길 잃을 일은 없겠다!', { face: 'happy' });
        }
        sfxSafe(c, 'good');
      },
    },

    /* 9. 퍼플: 에벨린 · 베라 · 골디 · 볼트 */
    {
      id: 'cx_mentor_summit',
      title: '라벤더 정원의 네 어른 회의',
      region: 'purple',
      npcId: 'cast_npc_mentor_summit',
      npcName: '정원 외곽 차탁 안내인',
      npcFolk: 'oldw',
      offX: 11, offY: -8,
      cast: ['evelyn', 'vera', 'goldy', 'bolt'],
      summary: '과거의 무게를 짊어진 네 어른이 라벤더 차탁에 마주 앉아, 젊은 세대에게 부끄럽지 않은 유산을 남기기로 맹세했다.',
      hint: '퍼플 라벤더원 북동쪽 차탁',
      when: () => true,
      async play(c, s) {
        void s;
        await c.narr('보랏빛 꽃잎이 조용히 흩날리는 라벤더원 구석. 대륙을 뒤에서 떠받쳐 온 네 명의 어른이 한자리에 모였다.');
        await c.say('evelyn', '차부터 한 잔씩 들게나. 무기를 들었던 손도, 붓을 들었던 손도, 오늘만큼은 잔을 데워야지.', { face: 'smile' });
        await c.say('vera', '에벨린 님, 당신께선 어떻게 그렇게 오래 버티셨나요? 전 지난 세월이 늘 후회로 남아서 잠 못 이룹니다.', { face: 'sad' });
        await c.say('goldy', '후회라면 내 회계부가 제일 두꺼울 걸세. 사람들을 먹여 살린다는 핑계로 너무 많은 이자를 물렸지.', { face: 'sad' });
        await c.say('bolt', '내 설계도로 탑을 세운 건 말할 것도 없네. 톱니가 돌아갈 때마다 아이들 웃음소리가 줄어드는 걸 알면서도 외면했어.', { face: 'sad' });
        await c.say('evelyn', '…그렇다면 우리 넷 다 똑같은 죄인이구먼. 하지만 그 애들이 우리를 용서하려 애쓰는 동안, 우리가 먼저 무너지면 안 되지.', { face: 'normal' });
        faceEachSafe(c, 'vera', 'bolt');
        await c.say('vera', '…맞아요. 이제 우리가 해야 할 일은 뒤로 물러나는 것이 아니라, 그 애들이 밟을 다리를 튼튼히 고치는 일이군요.', { face: 'smile' });
        await c.say('goldy', '좋아. 대륙 교역망의 숨은 비축 창고 열쇠, 전부 주인공에게 넘길 준비를 해 두겠네.', { face: 'smile' });
        await c.say('bolt', '나도 봉납탑의 역류 차단 도면을 모두 공개하지. 다시는 누군가의 숨을 짜내지 못하도록!', { face: 'happy' });
        faceEachSafe(c, 'goldy', 'evelyn');
        await c.say('goldy', '에벨린 님, 혹시 그린 마을의 약초 재배 비용도 내년부터는 무이자로 지원해 드려도 되겠습니까?', { face: 'normal' });
        await c.say('evelyn', '호호, 금화왕이 공짜로 돈을 푼다니 해가 서쪽에서 뜨겠구먼. 대신 노아처럼 아픈 아이들 약 값으로만 쓰거라.', { face: 'smile' });
        await c.say('vera', '학원의 봉인 서고 역시 문을 열겠습니다. 지식을 숨겨 두었던 오만도 오늘로 끝내야 하니까요.', { face: 'normal' });
        await c.say('bolt', '좋아! 넷이 머리를 맞대니 묵은 먼지가 싹 걷히는 기분이군. 자네들 젊은 세대에게 부끄럽지 않은 날을 맞자고.', { face: 'happy' });
        await c.say('evelyn', '그래, 늦은 사죄는 있어도 늦은 책임은 없는 법이다. 자, 저 젊은 친구도 여기 들었으니 한마디 해 주려무나.', { face: 'smile' });
        await c.say('vera', '그대가 걸어온 길 덕분에, 저희 어른들이 비로소 솔직해질 용기를 얻었습니다.', { face: 'smile' });
        const k = await c.choice('네 명의 어른이 건넨 무거운 신뢰에 어떻게 답할까?', [
          { t: '어른들의 과거를 심판하는 대신, 함께 고칠 내일을 향해 손을 내민다', sub: '4인 전원 인연 +1 · 회복 물약 +1' },
          { t: '베라와 에벨린에게 그저 살아남아 우리의 이야기를 지켜봐 달라고 말한다', sub: '베라·에벨린 인연 +1 · 파란 물약 +1' },
          { t: '골디와 볼트에게 새 시대의 교역과 기술을 올바르게 이끌어 달라고 부탁한다', sub: '골디·볼트 인연 +1 · 골드 +180' },
        ], { who: 'evelyn' });
        if (k === 0) {
          ['evelyn', 'vera', 'goldy', 'bolt'].forEach((id) => bondSafe(c, id, 1));
          giveSafe(c, 'potion_r', 1);
          await c.say('evelyn', '호호, 참 기특하고 단단한 아이로구나. 기꺼이 그 손을 잡으마.', { face: 'happy' });
        } else if (k === 1) {
          bondSafe(c, 'vera', 1); bondSafe(c, 'evelyn', 1); giveSafe(c, 'potion_b', 1);
          await c.say('vera', '…그 말씀, 제 서재 가장 잘 보이는 자리에 적어 두겠습니다.', { face: 'happy' });
        } else {
          bondSafe(c, 'goldy', 1); bondSafe(c, 'bolt', 1); goldSafe(c, 180);
          await c.say('goldy', '훌륭한 위임일세. 이번엔 단 한 닢도 낭비 없이 백성들 품으로 돌려 보내지!', { face: 'happy' });
        }
        sfxSafe(c, 'good');
      },
    },

    /* 10. 알록달록: 출정 전야 집결 — s.bond 상위 인물들이 먼저 말을 거는 동적 분기! */
    {
      id: 'cx_eve_of_dawn',
      title: '여명 전야, 별빛 아래의 집결',
      region: 'colorful',
      npcId: 'cast_npc_eve_of_dawn',
      npcName: '출정 전야 봉화지기',
      npcFolk: 'inventor',
      offX: 12, offY: -9,
      cast: ['evelyn', 'toria', 'cassian', 'lea', 'viola', 'luce'],
      summary: '출정 전야 알록달록 언덕에서 가장 깊은 인연을 맺은 동료들이 먼저 앞으로 나와 약속을 나누고, 새벽의 봉화를 함께 올렸다.',
      hint: '알록달록 마을 북동쪽 봉화 언덕',
      when: () => true,
      async play(c, s) {
        const leaders = topBonded(s, EVE_ROSTER, 3);
        const top1 = leaders[0] || 'toria';
        const top2 = leaders[1] || 'evelyn';
        const top3 = leaders[2] || 'cassian';
        const extra = ['evelyn', 'toria', 'cassian', 'lea', 'viola', 'luce'].filter((x) => !leaders.includes(x)).slice(0, 2);

        await c.narr('오색 불빛이 잔잔하게 하늘을 비추는 알록달록 마을의 전야. 긴 여정을 스쳐 간 인연들이 봉화 둘레에 조용히 모여들었다.');
        await c.narr('그 가운데, 당신과 가장 깊은 마음을 나눈 세 사람이 먼저 발걸음을 앞으로 내디뎠다.');

        emoteSafe(c, top1, '!');
        await c.say(top1, EVE_OPENING_LINES[top1] || '함께라면 어떤 새벽도 두렵지 않을 거야.', { face: 'happy' });
        await c.say(top2, EVE_OPENING_LINES[top2] || '끝까지 네 등 뒤를 든든히 받쳐 줄게.', { face: 'smile' });
        await c.say(top3, EVE_OPENING_LINES[top3] || '우리의 약속이 오늘 밤 가장 환한 등불이 되겠지.', { face: 'smile' });

        if (isWarm(s, 'cassian_lea')) {
          await c.say('cassian', '기사단과 새벽단의 신호탄이 같은 하늘을 가리키오. 이보다 든든한 밤은 없을 것이오.', { face: 'smile' });
          await c.say('lea', '응, 내일 아침엔 깃발을 나란히 꽂자고!', { face: 'happy' });
        }
        if (isWarm(s, 'viola_luce')) {
          await c.say('viola', '별자리 궤적도, 바닷바람도 완벽히 맞아떨어졌어요. 실수 없이 안내해 드릴게요.', { face: 'happy' });
          await c.say('luce', '좋았어! 끝나면 이 언덕보다 더 높은 돛대를 올리고 다 같이 바다로 나가는 거야!', { face: 'happy' });
        } else {
          await c.say('viola', '아직 변수 몇 개가 흔들리지만… 당신 곁이라면 계산 밖의 기적도 믿어 볼 수 있어요.', { face: 'smile' });
          await c.say('luce', '걱정 마, 바람이 조금 거세도 우리 모두가 한 배에 탔으니까 절대 안 뒤집힐 거야!', { face: 'happy' });
        }
        await c.say(top1, '어둠이 얼마나 깊든, 우리가 서로의 이름을 불러 주는 한 길은 사라지지 않아.', { face: 'smile' });
        await c.say(top2, '맞아. 천 년 동안 멈춰 있던 시계가 드디어 내일 아침을 향해 움직이기 시작했어.', { face: 'normal' });
        await c.say(top3, '자, 모두 손에 들고 있는 작은 등불을 높이 들어 올리자. 이 불빛을 기억해 두자.', { face: 'happy' });
        if (extra[0]) {
          await c.say(extra[0], '여기 모인 모두의 마음이 하나같이 뜨겁구나. 단 한 사람도 빠뜨리지 말고 다시 돌아오자.', { face: 'smile' });
        }
        if (extra[1]) {
          await c.say(extra[1], '좋아! 신호탄에 불을 붙일 준비는 다 끝났어. 마지막 한마디는 주인공 네가 해 줘!', { face: 'happy' });
        }

        const k = await c.choice('출정 전야, 가장 먼저 말을 걸어 준 이들과 모두에게 어떤 서약을 남길까?', [
          { t: '「여기 있는 모든 인연 덕분에 나는 흔들리지 않아. 반드시 함께 돌아오자!」', sub: '상위 3인 인연 +2 · 회복 물약 +2 · 완전 회복' },
          { t: '「새로운 아침이 열리면, 이 언덕에서 제일 큰 축제를 열자!」', sub: '집결 인원 인연 +1 · 골드 +220 · 완전 회복' },
          { t: '「가장 어두운 밤이라도 우리가 서로의 여명이 될 것이다!」', sub: '집결 인원 인연 +1 · 필살 게이지 최대 · 완전 회복' },
        ], { who: top1 });

        healSafe(c);
        if (k === 0) {
          leaders.forEach((id) => bondSafe(c, id, 2));
          giveSafe(c, 'potion_r', 2);
          await c.say(top1, '…응, 잊지 않을게. 그 약속이 어떤 성광보다 강하니까!', { face: 'happy' });
        } else if (k === 1) {
          leaders.concat(extra).forEach((id) => bondSafe(c, id, 1));
          goldSafe(c, 220);
          await c.say(top2, '좋았어! 그날은 아무도 원부 걱정도, 어두운 그림자 걱정도 없이 밤새 웃는 거다!', { face: 'happy' });
        } else {
          leaders.concat(extra).forEach((id) => bondSafe(c, id, 1));
          if (s) s.special = 100;
          await c.say(top3, '…명쾌한 맹세다. 모두, 내일 새벽을 향해 발걸음을 맞추자!', { face: 'happy' });
        }
        await c.narr('하늘 높이 쏘아 올려진 봉화의 불꽃이 밤하늘을 부드럽게 수놓았다.');
        sfxSafe(c, 'good');
      },
    },
  ];

  /* ───────── 2. 주요 인물 타 마을 순회 방문 13건 (ROAMING, 북동 외곽 [8..12, -10..-6]) ───────── */
  const ROAMING = [
    {
      id: 'roam_vera_blue', cid: 'vera', name: '베라 교수 (항구 방문 중)', region: 'blue',
      offX: 11, offY: -9, minChapter: 'c2_done',
      greet: '아, 바다 냄새가 라벤더와는 참 다르구나. 옥타비오 관장님께 오래전 항해 기록부를 빌리러 들렀단다.',
      follow: '세린의 기억이 닿은 곳엔 늘 물길의 흔적이 남아 있었지. 네가 지나온 자리마다 조금씩 안개가 걷히고 있더구나.',
      warmPair: 'viola_luce',
      warmLine: '비올라가 루체와 웃으며 편지를 주고받는 모습을 보니, 스승으로서 더 바랄 게 없구나.',
      gift: 'potion_b',
    },
    {
      id: 'roam_volkan_gray', cid: 'volkan', name: '볼칸 아저씨 (공방 방문 중)', region: 'gray',
      offX: 9, offY: -9, minChapter: 'c2_done',
      greet: '오, 너도 여기 왔냐! 볼트 녀석의 강철 화로 온도를 내 눈으로 직접 확인하러 왔다.',
      follow: '흥, 기계 냄새가 좀 독하긴 해도 톱니 깎는 솜씨 하나는 인정할 만하군. 내 망치랑 합을 맞추면 대단한 게 나올 거야.',
      warmPair: 'volkan_bolt',
      warmLine: '요즘엔 서로 도면이랑 합금 이야기를 밤새 떠든다니까. 사람 일은 정말 모를 노릇이야.',
      gift: 'tc_oil_fire',
    },
    {
      id: 'roam_luce_rainbow', cid: 'luce', name: '루체 (무지개 마을 방문 중)', region: 'rainbow',
      offX: 12, offY: -8, minChapter: 'c3_done',
      greet: '야호! 높은 하늘 위에서 부는 바람을 직접 느껴 보려고 축제 신호기를 보러 왔어!',
      follow: '바다의 등대도, 구름 위의 깃발도 결국 누군가 길 잃지 않게 반짝이는 거잖아. 나도 언젠가 저 끝까지 닿는 불빛을 켤래.',
      warmPair: 'viola_luce',
      warmLine: '비올라가 여기서 쓸 풍향 계산표를 한가득 적어 줬어! 진짜 꼼꼼하다니까.',
      gift: 'tc_haste',
    },
    {
      id: 'roam_luce_colorful', cid: 'luce', name: '루체 (알록달록 마을 방문 중)', region: 'colorful',
      offX: 8, offY: -7, minChapter: 'c6_done',
      greet: '피로스 박사님께 먼바다에서도 보이는 밝은 신호탄을 부탁하러 왔어!',
      follow: '아버지가 남긴 빈 항해 일지 뒷장에, 여기 색색깔 불꽃 그림을 그려 넣을 거야. 꽤 근사하겠지?',
      warmPair: 'luce_noah',
      warmLine: '노아가 다음엔 직접 만든 소라 부적도 보내 준댔어. 바다 냄새 가득 담아 답장해야지!',
      gift: 'tc_smoke',
    },
    {
      id: 'roam_yana_purple', cid: 'yana', name: '야나 (라벤더원 방문 중)', region: 'purple',
      offX: 9, offY: -6, minChapter: 'c4_done',
      greet: '모래바다 별자리를 학원 성도랑 맞춰 보러 왔어. 여긴 꽃향기가 진해서 바람 읽기가 새롭네.',
      follow: '사막에선 길 잃으면 끝장이지만, 여기 사람들은 길 잃어도 차 한 잔 내어 주더라. 조금 부럽기도 해.',
      warmPair: 'toria_lyra',
      warmLine: '정원 연못가에서 들린 노래가 사막 대상들 자장가랑 꼭 닮았어.',
      gift: 'tc_scroll_reveal',
    },
    {
      id: 'roam_yana_white', cid: 'yana', name: '야나 (설원 방문 중)', region: 'white',
      offX: 11, offY: -7, minChapter: 'c5_done',
      greet: '와, 눈이 꼭 새하얀 모래언덕 같아! 밟는 소리도 사각사각하고… 근데 발끝이 좀 시리네.',
      follow: '사막 모래화 바닥이 얼음 위에서 미끄러지는지 시험하러 왔는데, 두 번이나 넘어졌어. 쉿, 비밀이다?',
      warmPair: 'lumie_cassian',
      warmLine: '성소 사람들이 따뜻한 약차를 쥐여 줬어. 추운 곳일수록 마음은 더 뜨겁구나.',
      gift: 'potion_r',
    },
    {
      id: 'roam_goldy_rainbow', cid: 'goldy', name: '금화왕 골디 (축제 시찰 중)', region: 'rainbow',
      offX: 8, offY: -10, minChapter: 'c4_done',
      greet: '흐흠, 천년제 시장 물가를 점검하러 들른 것뿐일세. 저기 매대의 설탕 과자? 아, 그건… 품질 검증이지!',
      follow: '동전은 흘러야 녹슬지 않는 법. 가끔은 이익 대신 웃음이 돌아오는 장사도 나쁘지 않더군.',
      warmPair: 'midnight_bolt',
      warmLine: '볼트랑 미드나잇이 벌이는 새 시제품 거래, 은근히 수지가 맞더군. 지켜볼 가치가 있어.',
      gift: 'potion_r',
    },
    {
      id: 'roam_pika_blue', cid: 'pika', name: '피카 (항구 정찰 중)', region: 'blue',
      offX: 12, offY: -10, minChapter: 'c4_done',
      greet: '여긴 모래 대신 짠내 나는 바람이 부네! 부두 상자들 틈새가 딱 놀기 좋더라.',
      follow: '오해하지 마, 오늘도 지갑은 안 털었어! 오히려 아까 빠뜨린 선원 아저씨 은화를 주워서 돌려줬다고!',
      warmPair: 'luce_noah',
      warmLine: '등대 누나가 건빵을 두 봉지나 줬어. 동생들 가져다주면 눈이 휘둥그레질 거야.',
      gift: 'tc_haste',
    },
    {
      id: 'roam_lumie_green', cid: 'lumie', name: '성녀 루미에 (그린 방문 중)', region: 'green',
      offX: 10, offY: -9, minChapter: 'c7_done',
      greet: '설원 바깥에 이토록 푸른 바람이 부는지 오래 잊고 있었어요. 노아와 에벨린 할머니의 안부를 물으러 왔답니다.',
      follow: '이곳의 약초 향기와 아이들의 웃음소리가, 어떤 성소의 기도보다 깊은 위안이 되네요.',
      warmPair: 'lumie_cassian',
      warmLine: '이제는 누군가를 고치기 위해 저 자신을 갉아먹지 않겠다고 약속했어요.',
      gift: 'potion_r',
    },
    {
      id: 'roam_edel_green', cid: 'edel', name: '에델 (그린 호위 중)', region: 'green',
      offX: 12, offY: -6, minChapter: 'c7_done',
      greet: '성녀님의 시골 나들이를 호위 중이오. 허나… 여기 풀밭은 흙이 부드러워 갑옷 장화가 자꾸 빠지는구려.',
      follow: '마을 어르신이 고맙다며 바구니에 쑥떡을 한가득 얹어 주셨소. 성광 기사단 이래 가장 따뜻한 보수군.',
      warmPair: 'evelyn_volkan',
      warmLine: '에벨린 할머니의 기세가 예사롭지 않소. 젊은 시절엔 대단한 창술가셨을 듯하구려.',
      gift: 'potion_r',
    },
    {
      id: 'roam_hemia_purple', cid: 'hemia', name: '헤미아 (학원 서고 방문 중)', region: 'purple',
      offX: 10, offY: -10, minChapter: 'c5_done',
      greet: '저, 저기… 블루 대도서관의 미해결 수수께끼 세 편을 베라 교수님과 대조해 보러 왔어요!',
      follow: '라벤더 향기가 묻은 책은 오래된 잉크 냄새도 부드러워지네요. 가, 감동해서 또 말이 길어졌죠…?',
      warmPair: 'viola_luce',
      warmLine: '비올라 씨가 정리한 각주 목록이 너무 깔끔해서, 감탄하다가 커피를 쏟을 뻔했어요.',
      gift: 'tc_scroll_reveal',
    },
    {
      id: 'roam_midnight_yellow', cid: 'midnight', name: '미드나잇 (교역로 순회 중)', region: 'yellow',
      offX: 8, offY: -8, minChapter: 'c4_done',
      greet: '야옹~ 사막 밤시장의 향신료 우유 맛은 천 년을 살아도 못 잊지. 마침 귀한 소문도 두어 줄 들렸고.',
      follow: '골디 영감님 천막 뒤에 가 보면, 남몰래 애들 먹일 건빵 상자가 쌓여 있을 걸? 모른 척해 줘.',
      warmPair: 'midnight_bolt',
      warmLine: '볼트 영감님이 보낸 시제품 부품이 여기서 불티나게 팔려. 슬슬 수수료를 좀 올려 볼까~',
      gift: 'tc_smoke',
    },
    {
      id: 'roam_sepia_green', cid: 'sepia', name: '세피아 (그린 들판 관측 중)', region: 'green',
      offX: 9, offY: -8, minChapter: 'c6_done',
      greet: '관측 기록. 그린 마을의 풀잎 색채 스펙트럼: 예상보다 훨씬 풍부하다. 눈부시지 않고 편안하다.',
      follow: '마을 아이 노아가 꽃잎 책갈피를 주었다. 저장 위치: 가슴 덮개 안쪽. 분실 위험 없음.',
      warmPair: 'volkan_bolt',
      warmLine: '볼트가 웃는 횟수가 1.4배 늘었다. 원인은 볼칸 아저씨의 거친 농담으로 추정된다.',
      gift: 'potion_b',
    },
  ];

  /* ───────── 3. 동료 실시간 필드·던전·여관·야간·저체력·보스 처치 난입 담소 28종 (BANTERS) ───────── */
  const BANTERS = [
    /* 지역/필드 (8종) */
    { id: 'bt_reg_green_1', ctx: 'region', region: 'green', speakers: ['toria', 'lea'],
      lines: [['toria', '레아 언니, 여기 풀냄새 완전 좋지? 낮잠 자기 딱이야!'], ['lea', '조금만 걷고 쉬자. 풀밭이 따뜻하니까 잠깐은 방심해도 좋겠네.']] },
    { id: 'bt_reg_green_2', ctx: 'region', region: 'green', speakers: ['toria', 'cassian'],
      lines: [['toria', '카시안! 나뭇잎으로 피리 불 줄 알아?'], ['cassian', '…기사단 교범엔 없던 종목이오만, 한번 가르쳐 주겠소?']] },
    { id: 'bt_reg_red_1', ctx: 'region', region: 'red', speakers: ['lea', 'rud'],
      lines: [['rud', '누나, 화덕 쪽 연기 방향 바뀌었어. 오른쪽으로 돌아가.'], ['lea', '호오, 제법 길잡이 노릇을 하네? 잘 봤어, 동생.']] },
    { id: 'bt_reg_blue_1', ctx: 'region', region: 'blue', speakers: ['viola', 'sepia'],
      lines: [['sepia', '바다 반사율 82퍼센트. 눈이 시원하다.'], ['viola', '표현이 귀엽네요. 바람의 염분 수치도 적어 둘게요.']] },
    { id: 'bt_reg_yellow_1', ctx: 'region', region: 'yellow', speakers: ['yana', 'cassian'],
      lines: [['yana', '기사님, 갑옷 속에 모래 들어가지 않아? 난 보기만 해도 간지러운데.'], ['cassian', '…솔직히 장화 속에 벌써 한 줌은 쌓였소.']] },
    { id: 'bt_reg_purple_1', ctx: 'region', region: 'purple', speakers: ['viola', 'lyra'],
      lines: [['lyra', '라벤더 향기를 맡으면 악보가 한결 둥글게 들려요.'], ['viola', '저도 오늘은 계산이 덜 뾰족하게 풀리는 것 같아요.']] },
    { id: 'bt_reg_gray_1', ctx: 'region', region: 'gray', speakers: ['sepia', 'rud'],
      lines: [['rud', '너, 그 쇠관절 움직일 때마다 0.3초씩 소리 나더라.'], ['sepia', '정확한 청각. 볼트에게 윤활유 보충을 요청하겠다.']] },
    { id: 'bt_reg_white_1', ctx: 'region', region: 'white', speakers: ['yana', 'toria'],
      lines: [['toria', '으악, 눈이 발목까지 푹 들어갔어! 여우 귀는 안 시려?'], ['yana', '내 털을 얕보지 마! 오히려 네 꼬리부터 목도리로 감아.']] },

    /* 던전 (6종) */
    { id: 'bt_dun_1', ctx: 'dungeon', speakers: ['cassian', 'lea'], pairId: 'cassian_lea',
      lines: [['cassian', '발밑 돌틈에 함정 기류가 흐르오. 내 방패 뒤로 붙으시오.'], ['lea', '알겠어, 신호 주면 곧장 측면부터 뚫을게!']],
      warmLines: [['cassian', '예전 같으면 혼자 앞장섰을 텐데, 이제는 네 호흡이 들리오.'], ['lea', '당연하지. 등 뒤 맡길 사람이 있으니 검이 더 가벼워!']] },
    { id: 'bt_dun_2', ctx: 'dungeon', speakers: ['toria', 'viola'],
      lines: [['toria', '으으, 여기 메아리 소리 완전 으스스해…!'], ['viola', '진정해요. 벽 너머 공간이 비어 있다는 뜻이니, 숨은 방일 수도 있어요.']] },
    { id: 'bt_dun_3', ctx: 'dungeon', speakers: ['rud', 'sepia'],
      lines: [['sepia', '열원 감지: 전방 모퉁이 뒤 세 개체. 주의 권장.'], ['rud', '숫자는 거짓말 안 하지. 고마워, 먼저 기습하자.']] },
    { id: 'bt_dun_4', ctx: 'dungeon', speakers: ['lyra', 'yana'],
      lines: [['yana', '조용히, 발소리 낮춰. 천장 쪽에서 모래 떨어지는 소리가 나.'], ['lyra', '그럼 저는 낮은 허밍으로 시선을 반대쪽으로 끌어 볼게요.']] },
    { id: 'bt_dun_5', ctx: 'dungeon', speakers: ['lea', 'toria'],
      lines: [['toria', '레아 언니, 나 방금 저 횃불 뒤에 반짝이는 거 본 것 같아!'], ['lea', '잘 봤어! 이따 교전 끝나면 함께 확인해 보자.']] },
    { id: 'bt_dun_6', ctx: 'dungeon', speakers: ['cassian', 'rud'],
      lines: [['rud', '부단장님, 횃불 연료가 얼마 안 남았습니다. 서둘러야 해요.'], ['cassian', '침착해라, 루드. 서두르는 검이 가장 먼저 빈틈을 보인다.']] },

    /* 여관/휴식 (4종) */
    { id: 'bt_inn_1', ctx: 'inn', speakers: ['toria', 'lyra'],
      lines: [['toria', '여관 수프 냄새 최고야! 오늘 밤 자장가 불러 줄 거지?'], ['lyra', '후후, 배 든든히 채우면 가장 포근한 곡으로 들려드릴게요.']] },
    { id: 'bt_inn_2', ctx: 'inn', speakers: ['lea', 'cassian'],
      lines: [['lea', '갑옷 벗고 앉아 봐. 칼 닦다가 밤새면 내일 어깨 결려.'], ['cassian', '…고맙소. 그럼 따뜻한 차 한 잔만 나누겠소.']] },
    { id: 'bt_inn_3', ctx: 'inn', speakers: ['viola', 'yana'],
      lines: [['viola', '여행 중인데도 찻잎을 잘 챙겨 오셨네요.'], ['yana', '사막에선 물 한 모금도 보물이잖아. 아껴 뒀던 박하잎이야.']] },
    { id: 'bt_inn_4', ctx: 'inn', speakers: ['sepia', 'toria'],
      lines: [['sepia', '수면 모드 진입 예정. 너희는 코를 골며 잔다던데, 사실인가?'], ['toria', '나 안 골아! …가끔 도토리 먹는 꿈 꿀 때만 쩝쩝거려!']] },

    /* 야간 (4종) */
    { id: 'bt_night_1', ctx: 'night', speakers: ['lyra', 'cassian'],
      lines: [['lyra', '밤하늘이 맑네요. 잠시 별을 보며 숨을 고르실래요?'], ['cassian', '덕분에 칼집을 쥔 손의 힘이 조금 풀리는군.']] },
    { id: 'bt_night_2', ctx: 'night', speakers: ['yana', 'viola'],
      lines: [['yana', '저기 북쪽 국자 별자리, 사막에서 보던 거랑 위치가 똑같아!'], ['viola', '위도가 높아지니 고도가 4도쯤 올라갔어요. 흥미롭네요.']] },
    { id: 'bt_night_3', ctx: 'night', speakers: ['sepia', 'lea'],
      lines: [['sepia', '야간 시야 보정 완료. 앞길의 돌부리는 내가 표시하겠다.'], ['lea', '든든하네. 어둠 속에선 네 눈빛이 작은 등대 같아.']] },
    { id: 'bt_night_4', ctx: 'night', speakers: ['rud', 'toria'],
      lines: [['toria', '루드, 반딧불이 잡아 본 적 있어?'], ['rud', '…어릴 때 누나랑 두 마리 잡았다가, 불쌍해서 바로 놓아줬어.']] },

    /* 저체력 (3종) */
    { id: 'bt_low_1', ctx: 'lowhp', speakers: ['lea', 'rud'],
      lines: [['rud', '누나, 주인공 호흡이 거칠어! 물약 꺼낼 틈 만들어야 해!'], ['lea', '앞은 내가 막을게. 주인공아, 절대 무리하지 말고 물러나!']] },
    { id: 'bt_low_2', ctx: 'lowhp', speakers: ['toria', 'viola'],
      lines: [['toria', '안 돼, 다쳤잖아! 잠깐만 숨 돌려, 응?'], ['viola', '이쪽 치유 물약부터 먼저 마셔요! 쓰러지면 계산이 다 엉망이 된다고요!']] },
    { id: 'bt_low_3', ctx: 'lowhp', speakers: ['cassian', 'sepia'],
      lines: [['sepia', '경고: 체력 잔량 저하. 즉시 휴식 또는 회복 권장.'], ['cassian', '내 방패 뒤에 서시오. 한 걸음도 넘지 못하게 막아 서겠소.']] },

    /* 보스 처치 직후 (3종) */
    { id: 'bt_boss_1', ctx: 'bosskill', speakers: ['lea', 'cassian'],
      lines: [['lea', '해냈어! 이 기세면 다음 봉납탑도 문제없겠는데!'], ['cassian', '훌륭한 호흡이었소. 허나 방심은 금물이니 숨부터 고르시오.']] },
    { id: 'bt_boss_2', ctx: 'bosskill', speakers: ['toria', 'yana'],
      lines: [['toria', '와아, 드디어 이겼다! 다리 후들거리는 거 나만 그래?'], ['yana', '아니, 나도 꼬리 털이 쭈뼛 섰어. 그래도 정말 통쾌했어!']] },
    { id: 'bt_boss_3', ctx: 'bosskill', speakers: ['viola', 'lyra'],
      lines: [['viola', '믿기지 않을 만큼 깔끔한 승리였어요… 심장이 아직 뛰네요.'], ['lyra', '오늘의 용기는 노래 속에 한 소절도 빠짐없이 담아 둘게요.']] },
  ];

  /* ───────── 공개 API 함수 ───────── */
  function scenesFor(cid, s) {
    s = s || S() || {};
    const seen = ensureCastSeen(s);
    const fl = s.flags || {};
    const real = aliasId(cid);
    return SCENES.filter((sc) => {
      if (sc.id === 'cx_eve_of_dawn') return EVE_ROSTER.includes(real);
      return (sc.cast || []).map(aliasId).includes(real);
    }).map((sc) => ({
      id: sc.id,
      title: sc.title,
      region: sc.region,
      regionName: REGION_NAMES[sc.region] || sc.region,
      hint: sc.hint,
      cast: sc.cast.slice(),
      seen: !!(seen[sc.id] || fl['cast_scene:' + sc.id]),
    }));
  }

  async function runScene(c, id, replay) {
    // 인자 순서 유연 호환: runScene(c, id, replay) 또는 runScene(id, c, replay)
    let ctx = c, sid = id;
    if (typeof c === 'string') { sid = c; ctx = id; }
    const sc = SCENES.find((x) => x.id === sid);
    if (!sc) return { ok: false, tempLeft: tempLeftCount(), err: 'scene_not_found' };

    if (!ctx && G.script && typeof G.script.run === 'function') {
      let res = null;
      await G.script.run(async (runCtx) => { res = await runScene(runCtx, sid, replay); });
      return res;
    }

    const s = S();
    const seenMap = ensureCastSeen(s);
    const prevCinema = !!(G.cine && typeof G.cine.isLetterbox === 'function' && G.cine.isLetterbox());
    const useFade = !isHeadless() && ctx && typeof ctx.fade === 'function';
    let stage = { actors: {}, spawned: [] };
    let fadedOut = false;
    try {
      if (ctx && typeof ctx.lock === 'function') ctx.lock(true);
      if (useFade) { await ctx.fade(true, { sec: 0.3 }); fadedOut = true; }
      if (ctx && typeof ctx.cinema === 'function' && !prevCinema) await ctx.cinema(true);

      const dynCast = sc.id === 'cx_eve_of_dawn'
        ? topBonded(s, EVE_ROSTER, 3).concat(sc.cast.filter((x) => !topBonded(s, EVE_ROSTER, 3).includes(x))).slice(0, 6)
        : (sc.cast || []);
      stage = arrangeCast(ctx, dynCast);
      for (const actorId of dynCast) {
        if (stage.actors[actorId]) faceSafe(ctx, actorId, 'hero');
      }
      if (useFade) { await ctx.fade(false, { sec: 0.35 }); fadedOut = false; }
      if (ctx && typeof ctx.banner === 'function') {
        ctx.banner(sc.title, (replay ? '다시 떠올리는 장면 · ' : '교차 합동 장면 · ') + (REGION_NAMES[sc.region] || sc.region), 2.2);
      }
      if (ctx && typeof ctx.wait === 'function') await ctx.wait(0.25);

      await sc.play(ctx, s || {}, stage.actors);

      if (s) {
        const prev = seenMap[sc.id];
        seenMap[sc.id] = { seen: true, replays: (prev && prev.replays ? prev.replays : 0) + (replay ? 1 : 0), t: Math.round(s.t || 0) };
        s.flags = s.flags || {};
        s.flags['cast_scene:' + sc.id] = true;
        if (!replay) {
          recordChronicle(s, 'cast_' + sc.id, sc.title, sc.summary || '인물들의 길이 교차한 소중한 순간.', 'cast_scene');
          toast('✦ 합동 장면 기록: ' + sc.title, 'gold');
        }
      }
      return { ok: true, id: sc.id, replay: !!replay, tempLeft: 0 };
    } finally {
      if (useFade && !fadedOut) { await ctx.fade(true, { sec: 0.3 }); fadedOut = true; }
      cleanupCast(stage.spawned, useFade);
      if (ctx && typeof ctx.cinema === 'function' && !prevCinema) await ctx.cinema(false);
      if (useFade && fadedOut) await ctx.fade(false, { sec: 0.35 });
      if (ctx && typeof ctx.lock === 'function') ctx.lock(false);
    }
  }

  function banterFor(ctx) {
    const s = (ctx && ctx.s) || S() || {};
    const opt = typeof ctx === 'string' ? { type: ctx } : (ctx || {});
    const type = opt.type || (opt.bossKill ? 'bosskill' : opt.lowHp ? 'lowhp' : opt.dungeon ? 'dungeon' : opt.night ? 'night' : 'region');
    const reg = opt.region || (REGION_NAMES[type] ? type : '');
    const normType = REGION_NAMES[type] ? 'region' : type;
    const party = Array.isArray(opt.party) && opt.party.length ? opt.party.map(aliasId) : activeFollowers(s);

    let pool = BANTERS.filter((b) => b.ctx === normType);
    if (normType === 'region' && reg) {
      const regMatch = pool.filter((b) => b.region === reg);
      if (regMatch.length) pool = regMatch;
    }
    if (party.length) {
      const partyMatch = pool.filter((b) => b.speakers.some((sp) => party.includes(aliasId(sp))));
      if (partyMatch.length) pool = partyMatch;
    }
    if (!pool.length) pool = BANTERS;

    const idx = Math.floor(Math.abs(((s.t || 0) * 0.37) + (opt.seed || 0) + pool.length)) % pool.length;
    const pick = pool[idx];
    const warm = pick.pairId ? isWarm(s, pick.pairId) : false;
    const rawLines = (warm && pick.warmLines) ? pick.warmLines : pick.lines;
    return {
      id: pick.id,
      ctx: pick.ctx,
      region: pick.region || reg || '',
      speakers: pick.speakers.slice(),
      warm,
      lines: rawLines.map(([who, text]) => ({ who: aliasId(who), text })),
    };
  }

  /* ───────── 실시간 2인 말풍선 티키타카 출력 (G.cine.bubble 안전 가드) ───────── */
  let lastBanterAt = -999;
  function showBanterBubbles(ctx, force) {
    if (!G.cine || typeof G.cine.bubble !== 'function') return null;
    if (G.script && G.script.running) return null;
    const s = S();
    const now = (s && s.t) || (Date.now() * 0.001);
    if (!force && now - lastBanterAt < 18) return null;

    const Wd = W();
    const ents = (Wd && Array.isArray(Wd.ents)) ? Wd.ents : [];
    const followers = ents.filter((e) => e && e.follower && !e.dead && e.cid);
    const p = Wd && Wd.player;
    if (!followers.length && !p) return null;

    const bt = banterFor(Object.assign({ party: followers.map((f) => f.cid), s }, ctx));
    if (!bt || !bt.lines || !bt.lines.length) return null;
    lastBanterAt = now;

    const findAnchor = (who, idx) => {
      const target = followers.find((f) => aliasId(f.cid) === aliasId(who));
      if (target) return target;
      return followers[idx % Math.max(1, followers.length)] || p;
    };

    const first = bt.lines[0];
    const a1 = findAnchor(first.who, 0);
    if (a1) {
      try { G.cine.bubble(a1, first.text, { life: 2.9 }); } catch (_) { /* 안전 무시 */ }
    }
    if (bt.lines[1] && typeof setTimeout === 'function') {
      const second = bt.lines[1];
      setTimeout(() => {
        try {
          if (G.script && G.script.running) return;
          const a2 = findAnchor(second.who, 1);
          if (a2 && G.cine && typeof G.cine.bubble === 'function') {
            G.cine.bubble(a2, second.text, { life: 3.1 });
          }
        } catch (_) { /* 안전 무시 */ }
      }, 2400);
    }
    return bt;
  }

  /* ───────── ST.people.world 등록 (장면 트리거 10종 + 타 마을 순회 13종) ───────── */
  function registerAllNpcs() {
    if (!ST.person) return;
    const worldList = (ST.people && Array.isArray(ST.people.world)) ? ST.people.world : [];

    // 10편 합동 장면 트리거 NPC
    for (const sc of SCENES) {
      if (worldList.some((p) => p && p.id === sc.npcId)) continue;
      const cond = () => true;
      ST.person('world', {
        id: sc.npcId,
        name: sc.npcName,
        folk: sc.npcFolk || 'merchant',
        x: 100, y: 100,
        when: cond,
        if: cond,
        talk: async (c) => {
          const s = S() || {};
          const seen = !!(ensureCastSeen(s)[sc.id] || flag(s, 'cast_scene:' + sc.id));
          const k = await c.choice(
            seen
              ? '「' + sc.title + '」 장면을 다시 떠올려 볼까요?'
              : '지금 이곳에서 「' + sc.title + '」 교차 이야기가 시작되려 해요!',
            [
              { t: seen ? '합동 장면 다시 감상하기' : '모여 있는 인물들에게 다가가기', sub: sc.hint },
              { t: '이곳 동료들의 짧은 담소 듣기', sub: '실시간 2인 교차 대사' },
              { t: '다음에 들른다', sub: '돌아간다' },
            ],
            { who: sc.npcId }
          );
          if (k === 0) {
            await runScene(c, sc.id, seen);
          } else if (k === 1) {
            const bt = banterFor({ type: 'region', region: sc.region, s });
            for (const line of bt.lines) {
              await c.say(line.who, line.text, { face: 'smile' });
            }
          }
        },
      });
      if (G.dungeonOverhaul && typeof G.dungeonOverhaul.regWorldPlacement === 'function') {
        G.dungeonOverhaul.regWorldPlacement(sc.npcId, sc.region, sc.offX, sc.offY);
      }
    }

    // 13건 타 마을 순회 방문 NPC
    for (const r of ROAMING) {
      if (worldList.some((p) => p && p.id === r.id)) continue;
      const cond = () => {
        const s = S();
        return !!(s && s.flags && (s.flags[r.minChapter] || s.flags.cast_roam_all));
      };
      ST.person('world', {
        id: r.id,
        cid: r.cid,
        name: r.name,
        look: castLook(r.cid),
        x: 100, y: 100,
        when: cond,
        if: cond,
        talk: async (c) => {
          const s = S() || {};
          const seen = ensureCastSeen(s);
          const key = 'roam:' + r.id;
          await c.say(r.cid, r.greet, { face: 'smile' });
          if (r.warmPair && isWarm(s, r.warmPair) && r.warmLine) {
            await c.say(r.cid, r.warmLine, { face: 'happy' });
          } else {
            await c.say(r.cid, r.follow, { face: 'normal' });
          }
          if (!seen[key]) {
            seen[key] = { seen: true, t: Math.round(s.t || 0) };
            bondSafe(c, r.cid, 1);
            if (r.gift) giveSafe(c, r.gift, 1);
            toast('✦ 순회 인연: ' + castName(r.cid) + ' (' + (REGION_NAMES[r.region] || r.region) + ') +1', 'gold');
            sfxSafe(c, 'good');
          }
        },
      });
      if (G.dungeonOverhaul && typeof G.dungeonOverhaul.regWorldPlacement === 'function') {
        G.dungeonOverhaul.regWorldPlacement(r.id, r.region, r.offX, r.offY);
      }
    }
  }
  registerAllNpcs();

  /* ───────── ST.chatter 안전 확장 ───────── */
  function installChatterHook() {
    if (ST.chatter && ST.chatter._castLifeHook) return;
    const prevChatter = ST.chatter;
    const wrapped = function (cid) {
      try {
        const s = S();
        const d = G.st && G.st.derive ? G.st.derive(s) : null;
        const m = W() && W().map;
        const lowHp = !!(s && d && d.hpMax && s.hp <= d.hpMax * 0.35);
        const isNight = !!((ST.nightFactor && ST.nightFactor() > 0.45));
        const isDun = !!(m && m.dungeon);
        const reg = currentRegion(m);
        const followers = activeFollowers(s);
        // 가끔 2인 티키타카 말풍선도 함께 시도 (단일 반환값은 기존 ST.chatter 호환 유지)
        if (followers.length >= 2 && Math.random() < 0.28) {
          const ctxType = lowHp ? 'lowhp' : isDun ? 'dungeon' : isNight ? 'night' : (reg === 'inn' ? 'inn' : 'region');
          const bt = banterFor({ type: ctxType, region: reg, party: followers, s });
          if (bt && bt.lines && bt.lines.length) {
            const match = bt.lines.find((l) => l.who === aliasId(cid)) || bt.lines[0];
            if (bt.lines.length >= 2 && typeof setTimeout === 'function' && G.cine && typeof G.cine.bubble === 'function') {
              const other = bt.lines.find((l) => l !== match);
              if (other) {
                setTimeout(() => {
                  try {
                    if (G.script && G.script.running) return;
                    const Wd = W();
                    const ent = Wd && Array.isArray(Wd.ents) && Wd.ents.find((e) => e && e.follower && !e.dead && aliasId(e.cid) === other.who);
                    if (ent && G.cine && typeof G.cine.bubble === 'function') G.cine.bubble(ent, other.text, { life: 2.9 });
                  } catch (_) { /* 안전 무시 */ }
                }, 2300);
              }
            }
            return match.text;
          }
        }
      } catch (_) { /* 안전 무시 */ }
      return prevChatter ? prevChatter(cid) : null;
    };
    wrapped._castLifeHook = true;
    ST.chatter = wrapped;
  }
  installChatterHook();

  /* ───────── ST.enterHooks 안전 훅 (지역·던전·여관·야간·저체력) ───────── */
  function installEnterHooks() {
    if (!Array.isArray(ST.enterHooks)) ST.enterHooks = [];
    if (ST.enterHooks.some((fn) => fn && fn._castLifeEnter)) return;
    let lastMapKey = '';
    const onEnterCast = function (m) {
      try {
        if (!m || m.memory || ST.staging) return;
        const s = S();
        if (!s) return;
        const followers = activeFollowers(s);
        if (!followers.length) return;
        const reg = currentRegion(m);
        const key = (m.id || '') + ':' + reg;
        if (key === lastMapKey) return;
        lastMapKey = key;

        const d = G.st && G.st.derive ? G.st.derive(s) : null;
        const lowHp = !!(d && d.hpMax && s.hp <= d.hpMax * 0.35);
        const isNight = !!(ST.nightFactor && ST.nightFactor() > 0.45);
        const type = lowHp ? 'lowhp'
          : (m.dungeon ? 'dungeon'
          : (reg === 'inn' ? 'inn'
          : (isNight ? 'night' : 'region')));
        showBanterBubbles({ type, region: reg, party: followers, s }, false);
      } catch (_) { /* 안전 무시 */ }
    };
    onEnterCast._castLifeEnter = true;
    ST.enterHooks.push(onEnterCast);
  }
  installEnterHooks();

  /* ───────── 보스 처치 직후 난입 담소 안전 훅 ───────── */
  function installBossHook() {
    if (G.dungeonDiff && typeof G.dungeonDiff.onBossKill === 'function' && !G.dungeonDiff.onBossKill._castLifeBoss) {
      const prevBoss = G.dungeonDiff.onBossKill;
      const wrapped = function () {
        const res = prevBoss.apply(this, arguments);
        try {
          const s = S();
          showBanterBubbles({ type: 'bosskill', party: activeFollowers(s), s }, true);
        } catch (_) { /* 안전 무시 */ }
        return res;
      };
      wrapped._castLifeBoss = true;
      G.dungeonDiff.onBossKill = wrapped;
    }
  }
  installBossHook();

  G.castLife = {
    version: 'p6',
    SCENES,
    ROAMING,
    BANTERS,
    REGION_NAMES,
    scenesFor,
    runScene,
    banterFor,
    showBanterBubbles,
    tempLeftCount,
    registerAllNpcs,
  };
})();
