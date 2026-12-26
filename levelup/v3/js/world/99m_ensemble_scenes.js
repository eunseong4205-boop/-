/* 다인 합동 만남 · 교차 대사 · 신규 이야기 장면 확장 (G.ensembleScenes)
   1) 8대 본격 다인 합동 장면 (3~8인 동시 등장, 걸음·시선·감정표현·선택지 분기·관계도/연대기 연동)
   2) 16종 지역별 동적 교차 담소 (G.relWeb 상태에 따라 대사가 실시간으로 변함)
   3) 재감상 & 후속 담소 지원 + 비침입형 마을 진입 안내 훅 (G.story.onEnter 안전 체이닝)
   4) 공개 API: SCENES, BANTERS, scenesFor, banterFor, runScene, registerNpcs */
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
    green: '그린 마을', red: '레드 광산촌', blue: '블루 항구', yellow: '옐로 교역로',
    purple: '퍼플 라벤더원', rainbow: '무지개 마을', white: '화이트 설원', gray: '그레이 공방',
    black: '블랙 밤성', amber: '앰버 단풍길', pink: '핑크 마을', mist: '안개 마을',
  };

  function relState(s, pairId) {
    if (!G.relWeb || typeof G.relWeb.stateOf !== 'function') return 'tension';
    try { return G.relWeb.stateOf(s || S(), pairId); } catch (_) { return 'tension'; }
  }
  function isWarm(s, pairId) {
    const st = relState(s, pairId);
    return st === 'trust' || st === 'resonance';
  }
  function giveSafe(c, id, n) {
    if (D.ITEMS && D.ITEMS[id] && c && c.give) c.give(id, n || 1);
  }
  function recordChronicle(s, id, title, outcome) {
    if (!s) return;
    s.chronicle = Array.isArray(s.chronicle) ? s.chronicle : [];
    const entry = { id, title, outcome, cat: 'scene', t: Math.round(s.t || 0) };
    const hit = s.chronicle.find((e) => e && e.id === id);
    if (hit) Object.assign(hit, entry);
    else s.chronicle.push(entry);
  }
  function toast(msg, kind) {
    if (G.ui && G.ui.toast) G.ui.toast(msg, kind || 'gold');
  }
  function aliasId(id) { return id === 'volt' ? 'bolt' : id; }

  /* ───────── 안전 다인 액터 배치 및 정리 ───────── */
  function findFreeNear(m, px, py, dx, dy, used) {
    const baseTx = Math.floor((px + dx) / TS);
    const baseTy = Math.floor((py + dy) / TS);
    const offs = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];
    for (const [ox, oy] of offs) {
      const tx = baseTx + ox, ty = baseTy + oy;
      const key = tx + ',' + ty;
      if (used.has(key)) continue;
      if (m && m.inb && !m.inb(tx, ty)) continue;
      if (m && m.blocked && m.blocked(tx, ty)) continue;
      used.add(key);
      return [tx * TS + 8, ty * TS + 12];
    }
    return [px + dx, py + dy];
  }

  function isHeadless() {
    return typeof document === 'undefined' || !document || !document.getElementById || !document.getElementById('stage');
  }

  function arrangeCast(c, castIds) {
    const Wd = W(), p = Wd && Wd.player, m = Wd && Wd.map;
    const spawned = [];
    const actors = {};
    if (!p || !c || typeof c.spawn !== 'function') return { actors, spawned };

    const used = new Set();
    const ptx = Math.floor(p.x / TS), pty = Math.floor(p.y / TS);
    used.add(ptx + ',' + pty);
    const n = castIds.length;

    castIds.forEach((rawId, idx) => {
      const cid = aliasId(rawId);
      const existing = c.who ? c.who(cid) : null;
      if (existing && !existing.dead && existing !== p) {
        actors[cid] = existing;
        return;
      }
      const spread = n === 1 ? 0 : (idx / (n - 1) - 0.5);
      const ang = Math.PI * 0.5 + Math.PI + spread * Math.min(2.15, 0.72 * n);
      const rad = n >= 6 ? 44 : 34;
      const [sx, sy] = findFreeNear(m, p.x, p.y, Math.cos(ang) * rad, Math.sin(ang) * rad * 0.85, used);
      const cc = G.cast && G.cast.get ? G.cast.get(cid) : null;
      const hasFade = !isHeadless() && typeof c.fade === 'function';
      const ent = c.spawn({
        cid,
        x: sx,
        y: sy,
        name: (cc && cc.name) || cid,
        look: (cc && cc.look) || undefined,
        dir: 'down',
        noEnter: hasFade,
      });
      if (ent) {
        ent._ensTemp = true;
        spawned.push(ent);
        actors[cid] = ent;
      }
    });
    return { actors, spawned };
  }

  function cleanupCast(spawned, noFade) {
    for (const e of spawned) {
      if (e && e._ensTemp) {
        if (noFade) e._noFade = true;
        e.dead = true;
      }
    }
  }

  async function runEnsembleScene(c, sc, replay) {
    const s = S();
    if (!s || !c || !sc) return null;
    const prevCinema = !!(G.cine && G.cine.isLetterbox && G.cine.isLetterbox());
    const useFade = !isHeadless() && typeof c.fade === 'function';
    let stage = { actors: {}, spawned: [] };
    let fadedOut = false;
    try {
      if (c.lock) c.lock(true);
      if (useFade) { await c.fade(true, { sec: 0.3 }); fadedOut = true; }
      if (c.cinema && !prevCinema) await c.cinema(true);
      stage = arrangeCast(c, sc.cast || []);
      const A = stage.actors;
      // 전원 시선을 자연스럽게 주인공/가운데로 모은다
      for (const cid of (sc.cast || [])) {
        if (A[cid] && c.face) c.face(cid, 'hero');
      }
      if (useFade) { await c.fade(false, { sec: 0.35 }); fadedOut = false; }
      if (c.banner) c.banner(sc.title, (replay ? '다시 떠올리는 장면 · ' : '합동 장면 · ') + (REGION_NAMES[sc.region] || sc.region), 2.2);
      if (c.wait) await c.wait(0.35);
      await sc.play(c, s, A);
      if (!replay) {
        s.flags = s.flags || {};
        s.flags['scene:' + sc.id] = true;
        recordChronicle(s, 'scene_' + sc.id, sc.title, sc.summary || '인물들이 마음을 나눈 귀중한 순간.');
        toast('✦ 합동 장면 기록: ' + sc.title, 'gold');
      }
      return true;
    } finally {
      if (useFade && !fadedOut) { await c.fade(true, { sec: 0.3 }); fadedOut = true; }
      cleanupCast(stage.spawned, useFade);
      if (c.cinema && !prevCinema) await c.cinema(false);
      if (useFade && fadedOut) await c.fade(false, { sec: 0.35 });
      if (c.lock) c.lock(false);
    }
  }

  /* ───────── 8대 본격 다인 합동 스토리 장면 ───────── */
  const SCENES = [
    {
      id: 'sc_green_eve',
      title: '그린 전야의 식탁',
      region: 'green',
      npcId: 'ens_npc_green_eve',
      npcName: '모닥불 식탁의 안부꾼',
      npcFolk: 'farmer',
      offX: -7, offY: -6,
      cast: ['evelyn', 'toria', 'noah'],
      summary: '여정 전날 밤, 에벨린의 약초 수프를 나누며 토리아와 노아가 내일의 약속을 세웠다.',
      hint: '그린 마을 북서쪽 모닥불 곁',
      when: () => true,
      async play(c, s, A) {
        void A;
        await c.narr('해 질 녘, 그린 마을 가장자리에 쑥과 감자 끓는 냄새가 번졌다. 작은 식탁에 세 사람이 나란히 모여 앉았다.');
        c.faceEach('toria', 'noah');
        c.emote('toria', '!');
        await c.say('toria', '야 노아, 감자 제일 큰 거 내 거야! 나 오늘 나무 세 번이나 뛰어다녔단 말이야!', { face: 'happy' });
        await c.say('noah', '후후, 알았어. 대신 당근은 다 먹어야 한다? 편식하면 날개에 힘이 안 붙는대.', { face: 'smile' });
        c.emote('toria', '?');
        await c.say('toria', '어? 에벨린 할머니! 진짜 당근 먹으면 바람을 더 잘 탈 수 있어요?', { face: 'shock' });
        await c.say('evelyn', '호호, 잘 먹고 잘 자야 긴 길을 버티는 법이지. 괜히 밥투정하지 말고 한 그릇씩 비우거라.', { face: 'smile' });
        c.face('evelyn', 'hero');
        await c.say('evelyn', '그리고 너도 이리 가까이 앉아라. 먼 길 나서기 전엔 속이 든든해야 마음도 덜 흔들린단다.', { face: 'normal' });
        c.faceEach('noah', 'evelyn');
        await c.say('noah', '할머니… 사실 아까 마을 어귀를 보면서 조금 무서웠어요. 다들 떠나고 나면 밤이 더 조용해질 것 같아서요.', { face: 'sad' });
        c.jump('toria', 6);
        await c.say('toria', '에이, 무슨 소리야! 내가 수시로 들러서 바깥 소식 다 들려줄 건데! 도토리 부적도 매일 닦아 놓을 거고!', { face: 'happy' });
        await c.say('evelyn', '세상이 아무리 소란스러워도, 돌아올 부뚜막의 불씨만은 내가 지켜 두마. 걱정 말고 다녀오너라.', { face: 'smile' });
        const k = await c.choice('따뜻한 식탁에서 누구의 말에 답해 줄까?', [
          { t: '노아에게: 돌아올 때마다 들판의 새 이야기를 들려주겠다고 약속한다', sub: '노아·토리아 인연 +1 · 회복 물약 +1' },
          { t: '토리아에게: 앞장서 길 안내를 잘 부탁한다고 믿음을 건넨다', sub: '토리아 인연 +2 · 신속의 비약 +1' },
          { t: '에벨린에게: 모두 무사히 데리고 다시 이 식탁에 모이겠다고 다짐한다', sub: '에벨린·노아·토리아 인연 +1 · 골드 +90' },
        ], { who: 'evelyn' });
        if (k === 0) {
          c.bond('noah', 1); c.bond('toria', 1); giveSafe(c, 'potion_r', 1);
          await c.say('noah', '정말요? 그럼 저도 창가에서 본 구름 모양을 전부 그려 둘게요!', { face: 'happy' });
          await c.say('toria', '좋았어! 내 이야기도 빼놓지 말고 전해 줘!', { face: 'smile' });
        } else if (k === 1) {
          c.bond('toria', 2); giveSafe(c, 'tc_haste', 1);
          c.jump('toria', 8);
          await c.say('toria', '맡겨만 둬! 골목 구석구석, 바람길 하나까지 놓치지 않을 테니까!', { face: 'happy' });
          await c.say('evelyn', '신나서 먼저 뛰어나가다 발 헛디디지나 말거라.', { face: 'smile' });
        } else {
          c.bond('evelyn', 1); c.bond('noah', 1); c.bond('toria', 1); c.gold(90);
          await c.say('evelyn', '…그래, 그 말 꼭 기억하마. 빈자리 하나 없이 다시 수프를 끓여 놓지.', { face: 'smile' });
          await c.say('noah', '그날이 올 때까지 저도 건강하게 기다릴게요!', { face: 'happy' });
        }
        if (c.sfx) c.sfx('good');
      },
    },
    {
      id: 'sc_red_clash',
      title: '용광로 앞의 삼자 대면',
      region: 'red',
      npcId: 'ens_npc_red_clash',
      npcName: '대장간 앞 쇠붙이 소년',
      npcFolk: 'kid',
      offX: -9, offY: -5,
      cast: ['volkan', 'cassian', 'lea'],
      summary: '검을 맡기러 온 카시안과 레아가 화덕 앞에서 충돌했고, 볼칸의 일침과 주인공의 중재로 서로의 무게를 확인했다.',
      hint: '레드 광산촌 서쪽 용광로 앞',
      when: (s) => !!(s && s.flags && (s.flags.c2_done || (s.bond && ((s.bond.cassian || 0) >= 1 || (s.bond.lea || 0) >= 1 || (s.bond.volkan || 0) >= 1)))),
      async play(c, s) {
        await c.narr('붉은 불티가 흩날리는 대장간 앞. 서로 다른 깃발을 멘 두 검객이 하필 같은 모루 앞에 나란히 멈춰 섰다.');
        c.faceEach('cassian', 'lea');
        c.emote('lea', '!');
        await c.say('lea', '…하필 오늘 여기일 줄이야. 성광 기사단께서 직접 칼날을 갈러 오셨군.', { face: 'angry' });
        await c.say('cassian', '소란을 일으킬 생각은 없소, 레아 단장. 이 빠진 검신을 맡기고 곧바로 물러날 뿐이오.', { face: 'normal' });
        await c.say('lea', '그 검으로 누구를 베고 또 누구를 지킬 셈이지? 봉납탑 앞 줄 선 사람들 등 뒤를 가르는 일인가?', { face: 'angry' });
        c.emote('volkan', '!');
        await c.say('volkan', '시끄럽다, 이 두 녀석아! 내 화덕 앞은 칼 부딪치는 연무장이 아니야!', { face: 'angry' });
        c.faceEach('cassian', 'volkan');
        await c.say('volkan', '카시안 너, 제복 깃발 때문에 눈앞의 사람 얼굴까지 흐리게 보지 마라. 그리고 레아 너도, 부러진 칼날로 뭘 베겠단 게냐!', { face: 'normal' });
        await c.say('lea', '…할 말이 많지만, 지금은 이빨 빠진 검이 부끄럽긴 하네.', { face: 'sad' });
        await c.say('cassian', '불꽃 앞에서는 직위도, 변명도 소용없군. 경청하겠소, 대장장님.', { face: 'normal' });
        const warm = isWarm(s, 'cassian_lea');
        if (warm) {
          await c.say('lea', '…그래도 전에 네가 보낸 서신 덕에, 최소한 네 눈빛이 거짓은 아니라는 건 알아.', { face: 'smile' });
          await c.say('cassian', '나 역시 그대의 결단을 헛되이 여기지 않소. 검이 닿는 곳은 달라도 목표는 같으니.', { face: 'smile' });
        }
        const k = await c.choice('뜨거운 화덕 앞에서 두 검객 사이에 어떤 말을 건넬까?', [
          { t: '두 사람의 검이 결국 같은 사람들을 지키려 한다는 점을 짚는다', check: { stat: 'int', req: 5 }, sub: '성공: 카시안·레아·볼칸 인연 +1, 새벽/질서 +1' },
          { t: '힘겨루기보다 먼저 화덕 옆 의자에 앉아 검을 맡기자고 권한다', sub: '볼칸·레아 인연 +1 · 화염 연마유 +1' },
          { t: '누가 옳든 지금은 서로 방해하지 않기로 선을 긋자고 제안한다', sub: '카시안 인연 +1 · 골드 +120' },
        ], { who: 'volkan' });
        if (k === 0) {
          c.bond('cassian', 1); c.bond('lea', 1); c.bond('volkan', 1);
          if (c.route) { c.route('dawn', 1, true); c.route('order', 1, true); }
          const ok = c.statCheck && c.statCheck('int', 5);
          if (ok) {
            c.flag('rel_evt:cassian_lea');
            await c.say('cassian', '…명확한 지적이오. 오늘 이 자리에 선 건 우연이 아니었군.', { face: 'smile' });
            await c.say('lea', '흥, 말은 번지르르하네. 그래도 반박할 말이 없다는 게 분하군.', { face: 'smile' });
          } else {
            await c.say('volkan', '어설프게 말리긴 했어도 틀린 소린 아니야. 둘 다 숨 고르라고.', { face: 'smile' });
          }
        } else if (k === 1) {
          c.bond('volkan', 1); c.bond('lea', 1); giveSafe(c, 'tc_oil_fire', 1);
          await c.say('volkan', '하하! 그래, 내 앞에서는 칼보다 손수건이 먼저다! 자, 뜨거운 쇠 냄새나 맡아라.', { face: 'happy' });
          await c.say('lea', '…좋아, 잠깐만 앉지. 단장님 말씀이 맞으니까.', { face: 'smile' });
        } else {
          c.bond('cassian', 1); c.gold(120);
          await c.say('cassian', '합리적인 판단이오. 경계를 풀기엔 아직 넘어야 할 벽이 남았으니.', { face: 'normal' });
          await c.say('lea', '그래, 적어도 등 뒤에서 칼을 꽂진 않겠다고 믿어 두지.', { face: 'normal' });
        }
        if (c.sfx) c.sfx('good');
      },
    },
    {
      id: 'sc_blue_harbor',
      title: '등대 아래 밤의 대화',
      region: 'blue',
      npcId: 'ens_npc_blue_harbor',
      npcName: '부두 등불지기',
      npcFolk: 'sailor',
      offX: -10, offY: -5,
      cast: ['luce', 'viola', 'lyra'],
      summary: '등대 난간 아래 모인 세 소녀가 별자리 계산과 파도의 직감, 밤바다의 노래를 나누며 서로의 두려움을 보듬었다.',
      hint: '블루 항구 북서쪽 등대 어귀',
      when: () => true,
      async play(c, s) {
        await c.narr('잔잔한 파도가 부두 기둥을 두드리는 밤. 등대 아래로 세 소녀의 웃음과 말다툼 소리가 실려 왔다.');
        c.faceEach('luce', 'viola');
        await c.say('viola', '그래서 말씀드리는 거잖아요, 루체 씨! 오늘 조류 각도는 3도나 치우쳤다고요!', { face: 'angry' });
        await c.say('luce', '아아~ 또 각도 얘기야? 바다 냄새만 맡아 봐도 오늘 파도가 얌전한지 다 아는데!', { face: 'smile' });
        c.face('lyra', 'luce');
        await c.say('lyra', '후후, 두 사람 다 틀리지 않았어요. 하늘의 별이 길을 가리키고, 파도가 지금의 숨결을 알려 주니까요.', { face: 'smile' });
        c.emote('viola', '!');
        await c.say('viola', '리라 씨까지 편을 드시면… 아, 정말이지. 저도 무서워서 계산에 매달리는 건 아니란 말이에요.', { face: 'blush' });
        await c.say('luce', '…사실은 조금 무서운 거지? 나도 그래. 등대 불이 다시 꺼질까 봐, 밤마다 눈을 못 감을 때가 있거든.', { face: 'sad' });
        await c.say('viola', '루체 씨… 저 역시 오차 하나라도 내면 아버지처럼 실패할까 봐… 늘 완벽한 척만 했어요.', { face: 'sad' });
        await c.say('lyra', '그럼 오늘 밤은 숫자도, 걱정도 잠깐 내려놓고 제 노래에 맞춰 숨을 골라 보실래요?', { face: 'smile' });
        const warm = isWarm(s, 'viola_luce');
        if (warm) {
          await c.say('viola', '전에 맞춰 본 성도랑 해도… 사실 꽤 뿌듯했어요. 둘이 함께라면 틀려도 금방 고칠 수 있을 것 같아요.', { face: 'happy' });
          await c.say('luce', '당연하지! 다음엔 네가 뱃머리에 앉아서 별을 읽어 줘!', { face: 'happy' });
        }
        const k = await c.choice('등대 아래 세 사람에게 어떤 한마디를 보탤까?', [
          { t: '하늘과 바다와 노래가 모두 모였으니 어떤 밤바다도 건널 수 있다고 말한다', sub: '루체·비올라·리라 인연 +1 · 파란 물약 +1' },
          { t: '완벽하지 않아도 괜찮다고 비올라의 손을 들어 준다', sub: '비올라 인연 +2 · 진실의 두루마리 +1' },
          { t: '언젠가 네 명이 함께 배를 띄워 밤하늘을 보러 가자고 약속한다', sub: '루체·리라 인연 +1 · 최대 공명 단서 진전' },
        ], { who: 'luce' });
        if (k === 0) {
          c.bond('luce', 1); c.bond('viola', 1); c.bond('lyra', 1); giveSafe(c, 'potion_b', 1);
          await c.say('lyra', '참 따뜻한 박자네요. 이 기억으로 새 소절을 지어 볼게요.', { face: 'happy' });
        } else if (k === 1) {
          c.bond('viola', 2); giveSafe(c, 'tc_scroll_reveal', 1);
          await c.say('viola', '…고마워요. 당신은 정말 제가 계산해 내지 못한 좋은 변수네요.', { face: 'blush' });
        } else {
          c.bond('luce', 1); c.bond('lyra', 1);
          c.flag('rel_evt:luce_noah');
          await c.say('luce', '좋았어! 그날은 돛을 제일 높게 올리고 항구 밖까지 쭉 나가는 거야!', { face: 'happy' });
        }
        if (c.sfx) c.sfx('good');
      },
    },
    {
      id: 'sc_yellow_debate',
      title: '사막 바자르의 셈과 신념',
      region: 'yellow',
      npcId: 'ens_npc_yellow_debate',
      npcName: '오아시스 찻집 주인',
      npcFolk: 'merchant',
      offX: -9, offY: -5,
      cast: ['lea', 'cassian', 'volkan', 'bolt'],
      summary: '사막 교역로 찻집에서 네 사람이 물자 분배와 성광세, 기공의 책임을 두고 열띤 토론을 벌였다.',
      hint: '옐로 교역로 서쪽 오아시스 찻집',
      when: () => true,
      async play(c, s) {
        void s;
        await c.narr('모래바람이 잦아든 교역로의 찻집. 삐걱이는 탁자 하나에 의외의 네 사람이 둘러앉아 있었다.');
        await c.say('bolt', '다들 들어 보게! 내가 설계한 수로 제어기를 깔면 사막 마을 물 값이 절반으로 줄어든다고!', { face: 'happy' });
        await c.say('volkan', '그래서 지난번 봉납탑 톱니도 절반으로 줄어든다 했지? 결과는 사람들이 뼈를 갈리는 거였고!', { face: 'angry' });
        c.emote('bolt', '!');
        await c.say('bolt', '…그건, 내가 의도한 사용법이 아니었어. 난 그저 빛을 고르게 나눌 수 있을 줄 알았단 말일세.', { face: 'sad' });
        await c.say('lea', '도구는 결국 쥐는 사람 손에 따라 칼도 되고 쟁기도 돼. 문제는 윗선이 그걸 누구 주머니로 돌리느냐지.', { face: 'normal' });
        await c.say('cassian', '성광세 징수 명목을 뜯어고치지 않는 한, 아무리 훌륭한 기구도 결국 불공정의 도구가 될 뿐이오.', { face: 'sad' });
        await c.say('volkan', '…흥, 오늘따라 기사 나리 말씀이 꽤 쓸 만하구먼. 볼트 자네도 진짜 죄책감이 있으면 도면부터 똑바로 열어라.', { face: 'normal' });
        await c.say('bolt', '좋아! 자네 화덕의 합금 강도와 내 제어 밸브를 합치면, 누구도 빼앗지 못할 우물 장치가 될 걸세!', { face: 'smile' });
        const k = await c.choice('뜨거운 토론 끝에 어떤 결론을 제시할까?', [
          { t: '기술은 감시와 공개가 함께해야 한다며 「공동 공방」을 제안한다', check: { stat: 'int', req: 6 }, sub: '성공: 볼트·볼칸 신뢰 해금 · 전원 인연 +1 · 골드 +200' },
          { t: '당장 굶주린 주민들에게 돌아갈 물자 분배를 최우선으로 둔다', sub: '새벽 +1 · 레아·카시안 인연 +1 · 전술 물품 +1' },
          { t: '지금은 갈등만 키우지 말고 서로의 도면을 검증하기로 정리한다', sub: '질서 +1 · 볼트 인연 +2 · 골드 +150' },
        ], { who: 'bolt' });
        if (k === 0) {
          c.bond('lea', 1); c.bond('cassian', 1); c.bond('volkan', 1); c.bond('bolt', 1);
          if (c.statCheck && c.statCheck('int', 6)) {
            c.flag('rel_evt:volkan_bolt'); c.gold(200);
            await c.say('bolt', '명쾌한 해답일세! 당장 이 탁자 위에서 초안을 다시 그려 보지!', { face: 'happy' });
          } else {
            c.gold(120);
            await c.say('lea', '방향은 좋아. 세부 규칙은 우리가 조금 더 다듬어 볼게.', { face: 'smile' });
          }
        } else if (k === 1) {
          if (c.route) c.route('dawn', 1);
          c.bond('lea', 1); c.bond('cassian', 1); giveSafe(c, 'potion_r', 1);
          await c.say('lea', '역시 그게 먼저지. 탁상공론보다 당장 배고픈 아이들부터 챙겨야 해.', { face: 'smile' });
        } else {
          if (c.route) c.route('order', 1);
          c.bond('bolt', 2); c.gold(150);
          await c.say('cassian', '검증 없는 신뢰는 위험하오. 차분하고 합리적인 선택이군.', { face: 'normal' });
        }
        if (c.sfx) c.sfx('good');
      },
    },
    {
      id: 'sc_purple_pond',
      title: '거울 연못의 속마음',
      region: 'purple',
      npcId: 'ens_npc_purple_pond',
      npcName: '라벤더 정원 산책객',
      npcFolk: 'scholar',
      offX: 10, offY: -5,
      cast: ['viola', 'lyra', 'toria'],
      summary: '보랏빛 라벤더 정원 연못가에서 비올라·토리아·리라가 각자의 콤플렉스와 꿈을 털어놓았다.',
      hint: '퍼플 라벤더원 동쪽 연못가',
      when: () => true,
      async play(c) {
        await c.narr('은은한 라벤더 향이 감도는 밤, 거울처럼 맑은 연못에 세 사람의 그림자와 별빛이 포개어졌다.');
        c.jump('toria', 6);
        await c.say('toria', '와아, 연못 속에 별이 둥둥 떠 있어! 손 뻗으면 잡힐 것 같아!', { face: 'happy' });
        await c.say('viola', '물에 손 넣으면 별빛이 일그러져서 관측 못 해요, 토리아. 조금만 가만히 있어요.', { face: 'normal' });
        await c.say('toria', '에이~ 비올라는 늘 교과서 같아. 솔직히 말해 봐, 가끔은 크게 뛰고 싶지 않아?', { face: 'smile' });
        await c.say('viola', '…전 어릴 적부터 뛰다 넘어지면 남들보다 두 배로 혼났거든요. 실수 없는 사람으로 살아야 안심이 됐어요.', { face: 'sad' });
        c.faceEach('lyra', 'viola');
        await c.say('lyra', '노래에서도 쉼표와 어긋난 화음이 있어야 진짜 마음이 들린답니다. 완벽한 기계음은 누구도 울리지 못하니까요.', { face: 'smile' });
        await c.say('toria', '맞아! 나도 날개막이 작아서 멀리 못 날지만, 그래도 나무 타기랑 친구 웃기는 건 누구보다 잘하잖아!', { face: 'happy' });
        c.emote('viola', '!');
        await c.say('viola', '…다들 정말 대단하네요. 자기 부족한 점까지 그렇게 따뜻하게 안아 줄 수 있다니.', { face: 'smile' });
        await c.say('lyra', '이제 비올라 님도, 토리아도 혼자서만 애쓰지 마세요. 우리가 옆에서 화음을 맞춰 줄게요.', { face: 'happy' });
        const k = await c.choice('별이 비치는 연못가에서 어떤 추억을 남길까?', [
          { t: '리라의 연주에 맞춰 토리아와 발장단을 맞춘다', sub: '「바람과 현의 여행길」 진전 · 토리아·리라 인연 +1' },
          { t: '비올라의 별자리 관측표에 「실수해도 괜찮음」이라 작은 별을 그린다', sub: '비올라 인연 +2 · 진실의 두루마리 +1' },
          { t: '셋이 함께 연못에 돌을 띄우며 내일의 소원을 빈다', sub: '비올라·리라·토리아 인연 +1 · 신속의 비약 +1' },
        ], { who: 'lyra' });
        if (k === 0) {
          c.flag('rel_evt:toria_lyra'); c.bond('toria', 1); c.bond('lyra', 1);
          await c.say('toria', '우와, 진짜 노래랑 내 발소리가 딱 맞았어! 리라 언니 최고!', { face: 'happy' });
        } else if (k === 1) {
          c.bond('viola', 2); giveSafe(c, 'tc_scroll_reveal', 1);
          await c.say('viola', '…정말이지, 이런 낙서까지 학술 노트에 남겨야 하나요? 흥, 지우진 않을게요.', { face: 'blush' });
        } else {
          c.bond('viola', 1); c.bond('lyra', 1); c.bond('toria', 1); giveSafe(c, 'tc_haste', 1);
          await c.say('lyra', '세 개의 물결이 겹쳐서 참 예쁜 원이 됐네요. 우리 소원도 꼭 맞닿을 거예요.', { face: 'smile' });
        }
        if (c.sfx) c.sfx('good');
      },
    },
    {
      id: 'sc_rainbow_feast',
      title: '천년제 뒤풀이 모닥불',
      region: 'rainbow',
      npcId: 'ens_npc_rainbow_feast',
      npcName: '축제 모닥불 지기',
      npcFolk: 'merchant',
      offX: 11, offY: -5,
      cast: ['toria', 'luce', 'lea', 'cassian', 'viola'],
      summary: '화려한 축제 뒤 다섯 동료가 모닥불에 둘러앉아 서로의 첫인상을 폭로하고 웃으며 결속을 다졌다.',
      hint: '무지개 마을 동쪽 모닥불 광장',
      when: () => true,
      async play(c) {
        await c.narr('천년제의 불꽃놀이가 잦아든 뒤. 작은 모닥불 주위로 다섯 명의 동료가 하나둘 모여 앉았다.');
        c.jump('toria', 7);
        await c.say('toria', '야야! 다들 모였으니 폭로 시간! 솔직히 카시안 처음 봤을 때 「어, 움직이는 조각상이다!」 했지?', { face: 'happy' });
        c.emote('cassian', '!');
        await c.say('cassian', '…조각상이라니. 나는 그저 기사단의 예법을 지켰을 뿐이오만.', { face: 'shock' });
        await c.say('lea', '푸하하! 토리아 말 틀린 거 없는데? 난 네가 숨은 쉬는지 궁금했어.', { face: 'happy' });
        await c.say('luce', '맞아 맞아! 근데 비올라도 처음엔 완전 깐깐한 서기 같았다니까? 지금은 누구보다 걱정 많이 하면서!', { face: 'smile' });
        await c.say('viola', '바, 반박 못 하겠네요… 처음엔 다들 제멋대로인 줄만 알았는데, 지금은 이 소란이 싫지 않아요.', { face: 'blush' });
        await c.say('cassian', '…그렇군. 나 역시 천 년의 교범보다 이 모닥불 앞의 농담에서 훨씬 많은 것을 배우고 있소.', { face: 'smile' });
        await c.say('lea', '좋아, 오늘 밤만큼은 칼 내려놓고 건배하자. 이 엉망진창 동료들이 무사히 내일을 맞을 수 있게!', { face: 'happy' });
        const k = await c.choice('모닥불 곁에서 누구와 특별히 잔을 부딪칠까?', [
          { t: '다섯 명 모두에게 잔을 들어 「우리가 끝까지 함께한다」고 외친다', sub: '5인 전원 인연 +1 · 회복 물약 +1' },
          { t: '카시안과 레아에게 농담을 건네며 두 사람의 어색함을 풀어 준다', sub: '카시안·레아 인연 +2 · 골드 +140' },
          { t: '토리아·루체·비올라와 다음 여행 계획을 신나게 떠든다', sub: '토리아·루체·비올라 인연 +1 · 신속의 비약 +1' },
        ], { who: 'lea' });
        if (k === 0) {
          ['toria', 'luce', 'lea', 'cassian', 'viola'].forEach((id) => c.bond(id, 1));
          giveSafe(c, 'potion_r', 1);
          await c.say('luce', '좋았어! 그 말 들으니 가슴이 뻥 뚫린다! 다음엔 꼭 바다 위에서 건배하자!', { face: 'happy' });
        } else if (k === 1) {
          c.bond('cassian', 2); c.bond('lea', 2); c.gold(140);
          await c.say('cassian', '…훗, 새벽단 단장님과 잔을 기울이게 될 줄이야. 뜻깊은 밤이군.', { face: 'smile' });
          await c.say('lea', '다 마시고 뻗기만 해 봐라, 기사 나리!', { face: 'happy' });
        } else {
          c.bond('toria', 1); c.bond('luce', 1); c.bond('viola', 1); giveSafe(c, 'tc_haste', 1);
          await c.say('viola', '다음 목적지 경로는 제가 미리 계산해 둘게요. 기대해도 좋아요!', { face: 'happy' });
        }
        if (c.sfx) c.sfx('good');
      },
    },
    {
      id: 'sc_white_gray_trio',
      title: '설원과 톱니와 그림자',
      region: 'white',
      npcId: 'ens_npc_white_gray',
      npcName: '눈길 파수꾼',
      npcFolk: 'nun',
      offX: -10, offY: -5,
      cast: ['lumie', 'bolt', 'nocturne', 'midnight'],
      summary: '설원 외곽 쉼터에서 사천왕 루미에·녹턴과 기공사 볼트, 정보상 미드나잇이 천 년 체제의 균열을 직면했다.',
      hint: '화이트 설원 서쪽 눈길 쉼터',
      when: () => true,
      async play(c) {
        await c.narr('눈보라가 창틀을 긁는 외곽의 쉼터. 결코 같은 자리에 앉지 않을 법한 네 그림자가 촛불을 마주했다.');
        await c.say('midnight', '어이쿠, 이건 또 진귀한 조합이네. 하양의 성녀님, 검정의 그림자, 기공 영감님까지 한자리에?', { face: 'smirk' });
        await c.say('bolt', '농담할 기분 아니네, 고양이. 내가 만든 장치에서 흘러나온 광채가… 사람을 살리기는커녕 갉아먹고 있었어.', { face: 'sad' });
        await c.say('lumie', '볼트 공만의 죄가 아니에요. 저 역시 기도로 사람들을 안심시킨다며, 고통을 외면해 왔으니까요.', { face: 'sad' });
        c.face('nocturne', 'lumie');
        await c.say('nocturne', '침묵으로 체제를 떠받든 내 그림자도 마찬가지다. 변명은 없다.', { face: 'normal' });
        await c.say('midnight', '후후, 다들 그렇게 무겁게 구니까 내가 정보상 노릇을 그만 못 두지. 자, 지금부터 중요한 건 속죄가 아니라 수습이야.', { face: 'smile' });
        await c.say('lumie', '…맞아요. 무너진 자리를 탓하는 기도가 아니라, 다시 일어설 손을 내밀어야겠죠.', { face: 'smile' });
        await c.say('bolt', '좋아. 이 낡은 설계도도, 내가 아는 비밀 통로도 전부 넘겨주겠네. 이제 진짜 쓰임새를 찾자고.', { face: 'happy' });
        const k = await c.choice('무거운 진심을 나눈 네 사람에게 어떤 방향을 제시할까?', [
          { t: '과거의 죄보다 「앞으로 무엇을 지킬지」가 중요하다고 말한다', sub: '4인 전원 인연 +1 · 연막탄 +1' },
          { t: '미드나잇과 볼트의 협력을 격려해 판로를 연다', sub: '「암시장 시제품」 신뢰 해금 · 골드 +180' },
          { t: '루미에에게 자신을 돌보는 기도도 잊지 말라고 전한다', sub: '루미에 인연 +2 · 「설원의 기도」 진전' },
        ], { who: 'lumie' });
        if (k === 0) {
          ['lumie', 'bolt', 'nocturne', 'midnight'].forEach((id) => c.bond(id, 1));
          giveSafe(c, 'tc_smoke', 1);
          await c.say('nocturne', '…그 말, 가슴 깊이 새겨 두겠다. 검정의 그림자는 이제 앞길을 밝히는 데 쓰지.', { face: 'smile' });
        } else if (k === 1) {
          c.flag('rel_evt:midnight_bolt'); c.bond('midnight', 1); c.bond('bolt', 1); c.gold(180);
          await c.say('midnight', '오~ 역시 눈치가 빠르셔! 기대하라고, 최고의 시제품으로 보답해 줄게!', { face: 'happy' });
        } else {
          c.flag('rel_evt:lumie_cassian'); c.bond('lumie', 2);
          await c.say('lumie', '…감사합니다. 눈보라가 지나고 나면, 저도 따뜻한 봄볕을 함께 맞고 싶네요.', { face: 'smile' });
        }
        if (c.sfx) c.sfx('good');
      },
    },
    {
      id: 'sc_final_banquet',
      title: '결전 전야, 모든 인연의 약속',
      region: 'amber',
      npcId: 'ens_npc_final_banquet',
      npcName: '여명의 언덕 안내인',
      npcFolk: 'oldm',
      offX: 9, offY: -5,
      cast: ['evelyn', 'toria', 'noah', 'luce', 'cassian', 'lea', 'viola', 'lyra'],
      summary: '결전을 앞두고 모인 모든 동료가 관계망의 공명만큼 깊은 약속과 축복을 주고받았다.',
      hint: '앰버 단풍길 동쪽 여명의 언덕',
      when: () => true,
      async play(c, s) {
        const ev = (G.relWeb && G.relWeb.endingVars && G.relWeb.endingVars(s)) || { trustOrBetterCount: 0, resonanceCount: 0 };
        await c.narr('단풍이 붉게 물든 언덕 위. 긴 여정을 함께 걸어온 동료들이 결전을 앞두고 하나둘 모여들었다.');
        await c.say('evelyn', '다들 모였구나. 저마다 험한 길을 건너왔는데도, 눈빛들이 한결같이 맑아졌다.', { face: 'smile' });
        await c.say('toria', '당연하지! 혼자가 아니었으니까! 끝까지 쭉 같이 갈 거야!', { face: 'happy' });
        await c.say('noah', '저도 오늘은 멀리서 기도만 하지 않을게요. 모두가 돌아올 길을 여기서 환하게 지키고 있을게요.', { face: 'smile' });
        if (isWarm(s, 'cassian_lea')) {
          await c.say('cassian', '새벽단과 기사단의 깃발은 이제 한곳을 가리키오. 레아 단장, 내 등 뒤를 부탁하오.', { face: 'smile' });
          await c.say('lea', '마찬가지야, 카시안! 이 싸움이 끝나면 「여명 수호대」 첫 훈련이나 같이 뛰자고!', { face: 'happy' });
        } else {
          await c.say('lea', '아직 티격태격하는 구석은 있어도, 오늘만큼은 같은 적을 향해 검을 들자.', { face: 'normal' });
          await c.say('cassian', '동의하오. 질서도, 자유도 모두 살아남아야 의미가 있는 법이니.', { face: 'normal' });
        }
        if (isWarm(s, 'viola_luce')) {
          await c.say('viola', '성도와 해도가 합쳐진 이상, 우리 앞길엔 단 하나의 오차도 없어요.', { face: 'happy' });
          await c.say('luce', '좋아! 끝나면 대륙 너머 미지의 바다까지 다 같이 항해하자!', { face: 'happy' });
        }
        if (isWarm(s, 'toria_lyra')) {
          await c.say('lyra', '모두의 이름이 담긴 마지막 여행 노래를 준비해 두었어요. 반드시 승리 뒤에 불러 드릴게요.', { face: 'smile' });
        }
        if (ev.resonanceCount >= 2) {
          await c.narr('서로 이어진 공명의 온기가 언덕 위에 부드럽게 퍼졌다. (활성 시너지 ' + ev.trustOrBetterCount + '건 · 공명 ' + ev.resonanceCount + '건)');
          await c.say('evelyn', '…그래, 천 년의 얼음을 녹이는 건 거창한 주문이 아니라, 바로 이렇게 서로를 믿는 마음이란다.', { face: 'happy' });
        }
        const k = await c.choice('결전을 앞둔 동료들 앞에서 마지막으로 어떤 서약을 외칠까?', [
          { t: '「단 한 사람도 빠짐없이 살아서 다시 웃는다!」', sub: '전원 인연 +1 · 회복 물약 +2 · 완전 회복' },
          { t: '「새로운 아침이 오면, 각자의 꿈을 꼭 이루기로 약속하자!」', sub: '전원 인연 +1 · 골드 +250 · 완전 회복' },
          { t: '「오늘까지의 모든 인연과 기록을 내 검에 싣는다!」', sub: '전원 인연 +1 · 필살 게이지 최대 · 완전 회복' },
        ], { who: 'evelyn' });
        ['evelyn', 'toria', 'noah', 'luce', 'cassian', 'lea', 'viola', 'lyra'].forEach((id) => c.bond(id, 1));
        if (c.heal) c.heal();
        if (k === 0) {
          giveSafe(c, 'potion_r', 2);
          await c.say('noah', '약속이에요… 꼭 모두 함께 돌아와 주세요!', { face: 'happy' });
        } else if (k === 1) {
          c.gold(250);
          await c.say('luce', '좋았어! 첫 목적지는 내 배 위야, 절대 늦지 마!', { face: 'happy' });
        } else {
          if (s) s.special = 100;
          await c.say('lea', '들었지? 여명을 여는 건 바로 우리야!', { face: 'happy' });
        }
        if (c.sfx) c.sfx('good');
      },
    },
  ];

  /* ───────── 16종 지역별 동적 교차 담소 (G.relWeb 상태 연동) ───────── */
  const BANTERS = [
    { id: 'bt_green_1', region: 'green', pairId: 'evelyn_volkan', speakers: ['evelyn', 'toria'],
      tense: [['evelyn', '볼칸 녀석, 허리 아프다면서도 망치는 절대 안 놓는구나.'], ['toria', '내가 몰래 쑥차 갖다 놓고 도망갈까?']],
      warm:  [['evelyn', '볼칸이 갈아 보낸 숫돌이 반짝거리는구나.'], ['toria', '히히, 둘이 이제 사이 좋아진 거 맞지?']] },
    { id: 'bt_green_2', region: 'green', pairId: 'toria_noah', speakers: ['toria', 'noah'],
      tense: [['toria', '노아, 기침할 거면 이불 더 덮고 있어!'], ['noah', '괜찮아, 토리아… 고마워.']],
      warm:  [['toria', '오늘 숲에서 반짝이는 도토리 세 개나 주웠어!'], ['noah', '와아, 그럼 하나는 창가 부적 옆에 걸어 두자!']] },
    { id: 'bt_red_1', region: 'red', pairId: 'evelyn_volkan', speakers: ['volkan', 'lea'],
      tense: [['volkan', '에벨린 할머니 안부는 물어보지 마라. 아직 낯짝이 뜨거우니까.'], ['lea', '어른들 고집도 참 대단하네.']],
      warm:  [['volkan', '화덕 옆에 쑥차 끓여 뒀다. 한 잔씩 하고 가라!'], ['lea', '웬일로 부드러워지셨네? 잘 마실게요.']] },
    { id: 'bt_red_2', region: 'red', pairId: 'cassian_lea', speakers: ['lea', 'volkan'],
      tense: [['lea', '기사단 놈들, 말만 번지르르하면 어떡해.'], ['volkan', '검만 휘두르지 말고 눈빛부터 다시 보라고.']],
      warm:  [['lea', '카시안이랑 합을 맞추니까 빈틈이 확 줄었어.'], ['volkan', '거봐라, 결국 같은 불꽃 아래 설 줄 알았다.']] },
    { id: 'bt_blue_1', region: 'blue', pairId: 'viola_luce', speakers: ['luce', 'viola'],
      tense: [['luce', '비올라! 또 파도 각도 재고 있는 거야?'], ['viola', '바다는 감정이 아니라 통계로 읽는 거라고요!']],
      warm:  [['viola', '오늘 밤 북극성 좌표, 등대 불빛과 완벽히 일치해요.'], ['luce', '역시 우리 콤비라니까!']] },
    { id: 'bt_blue_2', region: 'blue', pairId: 'luce_noah', speakers: ['luce', 'lyra'],
      tense: [['luce', '노아한테 바다 소리를 들려줄 방법이 없을까?'], ['lyra', '고운 소라 껍데기에 노래를 담아 보내 보세요.']],
      warm:  [['luce', '노아가 그려 준 등대 그림 봤어? 진짜 잘 그렸지?'], ['lyra', '따뜻한 물결이 그림 너머까지 느껴지네요.']] },
    { id: 'bt_yellow_1', region: 'yellow', pairId: 'volkan_bolt', speakers: ['bolt', 'volkan'],
      tense: [['bolt', '단조 온도를 12도만 더 균일하게 유지하란 말일세!'], ['volkan', '시끄럽다, 쇠는 손등으로 느끼는 거야!']],
      warm:  [['bolt', '자네가 두드린 합금 덕분에 노즐이 완벽히 버텼네!'], ['volkan', '흥, 자네 도면 덕분도 반쯤은 있지!']] },
    { id: 'bt_yellow_2', region: 'yellow', pairId: 'cassian_lea', speakers: ['cassian', 'lea'],
      tense: [['cassian', '교역로 경비 동선이 너무 느슨하군.'], ['lea', '그만큼 백성들 숨통이 트인다는 뜻이기도 해.']],
      warm:  [['cassian', '오늘 순찰 교대는 새벽단이 앞을 맡아 주겠소?'], ['lea', '응, 뒤쪽 시민 대피는 네가 확실히 책임져 줘!']] },
    { id: 'bt_purple_1', region: 'purple', pairId: 'toria_lyra', speakers: ['toria', 'lyra'],
      tense: [['toria', '리라 언니 노래, 너무 조용해서 졸려!'], ['lyra', '그럼 다음엔 나무 타는 박자로 쳐 볼까요?']],
      warm:  [['toria', '아까 만든 여행 노래! 마을 애들도 막 따라 불러!'], ['lyra', '토리아의 밝은 발걸음이 곡에 날개를 달아 주었네요.']] },
    { id: 'bt_purple_2', region: 'purple', pairId: 'viola_luce', speakers: ['viola', 'lyra'],
      tense: [['viola', '루체 씨는 자꾸 계산표에 조개 그림을 그려 넣는다니까요.'], ['lyra', '그래도 그 여백이 참 다정하지 않나요?']],
      warm:  [['viola', '다음 항해 지도는 학원 서고에 정식으로 전시해 달라고 했어요.'], ['lyra', '두 사람의 우정이 별자리처럼 오래 빛나겠네요.']] },
    { id: 'bt_rainbow_1', region: 'rainbow', pairId: 'evelyn_serin', speakers: ['evelyn', 'lyra'],
      tense: [['evelyn', '세린의 기억이 담긴 들꽃이 아직도 피어 있을까 모르겠구나.'], ['lyra', '이름을 부르는 노래가 남아 있으니 반드시 다시 필 거예요.']],
      warm:  [['evelyn', '천 년을 건너온 안부가 드디어 닿은 모양이야.'], ['lyra', '두 수호자의 약속이 마을 전체에 온기를 퍼뜨리고 있네요.']] },
    { id: 'bt_white_1', region: 'white', pairId: 'lumie_cassian', speakers: ['lumie', 'cassian'],
      tense: [['lumie', '기사님께선 왜 늘 무거운 갑옷을 벗지 않으시나요.'], ['cassian', '그걸 벗는 순간, 책임을 피할 것만 같소.']],
      warm:  [['lumie', '오늘 눈보라가 지나가면 꼭 따뜻한 차를 대접할게요.'], ['cassian', '감사하오. 성녀님께서도 몸을 먼저 돌봐 주시오.']] },
    { id: 'bt_gray_1', region: 'gray', pairId: 'midnight_bolt', speakers: ['midnight', 'bolt'],
      tense: [['midnight', '영감님, 그 황동 나사 두 개에 은화 열 닢? 장난하나!'], ['bolt', '장인이 밤새 깎은 걸 모르나, 이 도둑고양이!']],
      warm:  [['midnight', '자, 신상 부속 도착! 이번에도 대박이 날 걸?'], ['bolt', '크하하! 자네 덕분에 공방이 숨을 쉬는구먼!']] },
    { id: 'bt_black_1', region: 'black', pairId: 'nocturne_lyra', speakers: ['nocturne', 'midnight'],
      tense: [['nocturne', '그 음유시인의 노래를 너무 가까이 두지 마라.'], ['midnight', '어이쿠, 누구보다 귀 기울여 듣던 분이 누군데~']],
      warm:  [['nocturne', '…밤성 담벼락 너머로 새 은현 소리가 들리는군.'], ['midnight', '거봐, 그림자도 가끔은 춤추고 싶은 법이야.']] },
    { id: 'bt_amber_1', region: 'amber', pairId: 'toria_noah', speakers: ['evelyn', 'toria'],
      tense: [['toria', '노아한테 줄 단풍잎 중에 제일 빨간 걸 찾고 있어!'], ['evelyn', '서두르다 가시 찔리지 않게 조심하거라.']],
      warm:  [['toria', '단풍잎이랑 도토리 부적 둘 다 보내 주면 노아가 진짜 좋아하겠지?'], ['evelyn', '이미 마음은 그린 마을까지 날아갔구나.']] },
    { id: 'bt_pink_1', region: 'pink', pairId: 'luce_noah', speakers: ['luce', 'toria'],
      tense: [['luce', '소라껍데기가 잘 도착했을까?'], ['toria', '내가 중간에서 확인해 주고 올까?']],
      warm:  [['luce', '노아가 다음 그림엔 내 배 깃발까지 크게 그려 준대!'], ['toria', '내 자리도 갑판 맨 위에 꼭 남겨 둬!']] },
  ];

  function scenesFor(charId, s) {
    s = s || S() || {};
    const fl = s.flags || {};
    const cid = aliasId(charId);
    return SCENES.filter((sc) => (sc.cast || []).map(aliasId).includes(cid)).map((sc) => ({
      id: sc.id,
      title: sc.title,
      region: sc.region,
      regionName: REGION_NAMES[sc.region] || sc.region,
      hint: sc.hint,
      cast: sc.cast.slice(),
      seen: !!fl['scene:' + sc.id],
    }));
  }

  function banterFor(s, region) {
    s = s || S() || {};
    const pool = BANTERS.filter((b) => !region || b.region === region);
    const list = pool.length ? pool : BANTERS;
    const idx = Math.floor(Math.abs((s.t || 0) * 0.13) + list.length) % list.length;
    const b = list[idx];
    const warm = b.pairId ? isWarm(s, b.pairId) : false;
    return {
      id: b.id,
      region: b.region,
      pairId: b.pairId,
      state: warm ? 'warm' : 'tense',
      lines: (warm ? b.warm : b.tense).map(([who, text]) => ({ who, text })),
    };
  }

  async function runScene(id, c, replay) {
    const sc = SCENES.find((x) => x.id === id);
    if (!sc) return false;
    if (!c && G.script && G.script.run) {
      let ok = false;
      await G.script.run(async (ctx) => { ok = !!(await runEnsembleScene(ctx, sc, replay)); });
      return ok;
    }
    return !!(await runEnsembleScene(c, sc, replay));
  }

  /* ───────── 각 지역 합동 장면 트리거 NPC 자동 등록 ───────── */
  function registerNpcs() {
    if (!ST.person) return;
    for (const sc of SCENES) {
      if (ST.people && Array.isArray(ST.people.world) && ST.people.world.some((p) => p && p.id === sc.npcId)) continue;
      const cond = () => true;
      const spec = {
        id: sc.npcId,
        name: sc.npcName,
        folk: sc.npcFolk || 'merchant',
        x: 100, y: 100,
        when: cond,
        if: cond,
        talk: async (c) => {
          const s = S() || {};
          const seen = !!(s.flags && s.flags['scene:' + sc.id]);
          const eligible = !sc.when || sc.when(s);
          if (!eligible) {
            await c.say(sc.npcId, '아직은 동료들이 이곳에 모일 때가 아니에요. 여정을 조금 더 진행한 뒤 다시 들러 주세요.', { face: 'smile' });
            return;
          }
          const k = await c.choice(
            seen
              ? '「' + sc.title + '」의 기억을 다시 떠올리거나 주변 근황을 들어 볼까요?'
              : '지금 이곳에 동료들이 모여 「' + sc.title + '」 이야기를 나누고 있어요!',
            [
              { t: seen ? '그날의 합동 장면 다시 보기' : '동료들 곁으로 다가가 함께 이야기하기', sub: sc.hint },
              { t: '요즘 이곳 동료들의 근황(교차 담소) 듣기', sub: '현재 인물 관계도에 따라 대사가 바뀐다' },
              { t: '다음에 들른다', sub: '돌아간다' },
            ],
            { who: sc.npcId }
          );
          if (k === 0) {
            await runEnsembleScene(c, sc, seen);
          } else if (k === 1) {
            const bt = banterFor(s, sc.region);
            await c.narr('(' + (REGION_NAMES[sc.region] || sc.region) + ' 근황 · ' + (bt.state === 'warm' ? '호의적인 기류' : '아직 어색한 기류') + ')');
            for (const line of bt.lines) {
              await c.say(line.who, line.text, { face: bt.state === 'warm' ? 'smile' : 'normal' });
            }
          }
        },
      };
      ST.person('world', spec);
      if (G.dungeonOverhaul && G.dungeonOverhaul.regWorldPlacement) {
        G.dungeonOverhaul.regWorldPlacement(sc.npcId, sc.region, sc.offX, sc.offY);
      }
    }
  }
  registerNpcs();

  /* ───────── 비침입형 마을 진입 안내 훅 ───────── */
  function installEnterHook() {
    if (!ST || typeof ST.onEnter !== 'function' || ST.onEnter._ensHook) return;
    const prev = ST.onEnter;
    const wrapped = function (m) {
      const r = prev.apply(this, arguments);
      try {
        const s = S();
        if (m && m.overworld && s && s.flags) {
          for (const sc of SCENES) {
            const hintKey = 'ens_hint:' + sc.id;
            if (s.flags['scene:' + sc.id] || s.flags[hintKey]) continue;
            if (sc.when && !sc.when(s)) continue;
            const town = G.ow && G.ow.towns && G.ow.towns[sc.region];
            const p = W() && W().player;
            if (town && p && Math.hypot(p.x / TS - (town.x + 15), p.y / TS - (town.y + 12)) < 26) {
              s.flags[hintKey] = true;
              toast('✦ ' + (REGION_NAMES[sc.region] || sc.region) + ': 동료들의 합동 장면 「' + sc.title + '」 (' + sc.npcName + ')', 'gold');
              break;
            }
          }
        }
      } catch (_) { /* 안전 무시 */ }
      return r;
    };
    wrapped._ensHook = true;
    ST.onEnter = wrapped;
  }
  installEnterHook();

  G.ensembleScenes = {
    version: 'p5',
    SCENES,
    BANTERS,
    REGION_NAMES,
    scenesFor,
    banterFor,
    runScene,
    registerNpcs,
  };
})();
