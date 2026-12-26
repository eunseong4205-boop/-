/* 중~후반 핵심 시네마틱 8편 안무 모듈 (G.cinematics)
   · 1장 여명의 각성 / 2장 붉은 산의 불꽃과 대치 / 3장 푸른 등대와 침몰의 기억
   · 4장 황금 모래폭풍의 맹세 / 5장 황혼 학원의 거울 균열 / 6장 하늘섬 천년제의 불꽃
   · 7장 백은 설원의 침묵과 서약 / 9장 닫히는 하늘과 흑점 일식
   · 실제 플레이(!fast)에서는 앞뒤 암전 전환(0.45s/0.55s)으로 무대 배치와 정리를 감싸 팝인/증발 원천 차단
   · 배우는 모두 한꺼번에 세우지 않고 1~2명만 먼저 배치한 뒤 나머지는 화면 바깥 날개(±95px+)에서 대사 박자에 맞춰 걸어 입장
   · 1장 cine_c1_dawn은 g_home 실내 프롤로그 중 자동 재생하지 않고, c1_sword 획득 후 처음 'world' 마당으로 나왔을 때 자동 재생
   · ST.setChapter 안전 래핑(최초 1회 자동 재생, 헤드리스/이미 본 경우/스킵 옵션 시 안전 우회)
   · 종료 시(finally 포함) 임시 배우(_cineTemp) 100% 정리 · 카메라/필터/무드/레터박스 원복 · 플래그 기록 */
(function () {
  'use strict';
  const G = globalThis.G;
  if (!G) return;

  const ST = G.story = G.story || {};
  const W = () => G.world;
  const S = () => G.state;
  const CI = () => G.cine;
  const TS = (G.tiles && G.tiles.TS) || 16;

  function isHeadless() {
    return typeof document === 'undefined' || !document || !document.getElementById || !document.getElementById('stage');
  }

  function aliasId(id) { return id === 'volt' ? 'bolt' : id; }

  function castInfo(cid) {
    const id = aliasId(cid);
    return (G.cast && typeof G.cast.get === 'function' ? G.cast.get(id) : null) || { id, name: id, look: {} };
  }

  /* ───────── 안전 컨텍스트 래퍼 ───────── */
  function makeSafeCtx(raw) {
    const base = raw || (G.script && typeof G.script.ctx === 'function' ? G.script.ctx() : {});
    const noop = () => Promise.resolve();
    return Object.assign({
      wait: noop,
      lock: () => {},
      cinema: noop,
      fade: noop,
      flash: () => {},
      shake: () => {},
      slow: () => {},
      music: () => {},
      sfx: () => {},
      filter: () => {},
      narr: noop,
      say: noop,
      cutin: noop,
      face: () => {},
      faceEach: () => {},
      emote: () => {},
      bubble: () => {},
      spawn: null,
      who: (x) => {
        if (!x) return null;
        if (typeof x === 'object') return x;
        const Wd = W();
        if (!Wd) return null;
        if (x === 'hero' || x === 'me') return Wd.player || null;
        return (Wd.ents || []).find((e) => e && e.cid === x && !e.dead) || null;
      },
    }, base);
  }

  /* ───────── 임시 배우 스폰 & 100% 정리 ───────── */
  function anchorPos() {
    const Wd = W();
    const p = Wd && Wd.player;
    if (p && typeof p.x === 'number' && typeof p.y === 'number') return [p.x, p.y];
    return [12 * TS, 12 * TS];
  }

  function spawnTemp(c, spawned, cid, dx, dy, dir) {
    const id = aliasId(cid);
    const [ax, ay] = anchorPos();
    const x = ax + (dx || 0), y = ay + (dy || 0);
    const info = castInfo(id);
    const spec = {
      cid: id,
      x,
      y,
      name: info.name || id,
      look: info.look || undefined,
      dir: dir || 'down',
      noEnter: true,
      noClip: true,
      _noFade: true,
    };
    let ent = null;
    if (c && typeof c.spawn === 'function') {
      try { ent = c.spawn(spec); } catch (_) { ent = null; }
    }
    if (!ent) {
      ent = {
        cid: id,
        npc: true,
        x,
        y,
        h: 24,
        dir: dir || 'down',
        name: info.name || id,
        look: info.look || {},
        state: 'idle',
        vx: 0,
        vy: 0,
        jz: 0,
        dead: false,
        noClip: true,
      };
      const Wd = W();
      if (Wd && Array.isArray(Wd.ents)) Wd.ents.push(ent);
    }
    ent._cineTemp = true;
    ent._noFade = true;
    ent.noClip = true;
    spawned.push(ent);
    return ent;
  }

  function purgeTempActors(spawned) {
    const seen = new Set();
    if (Array.isArray(spawned)) {
      for (const e of spawned) {
        if (e) { e._noFade = true; e.dead = true; seen.add(e); }
      }
      spawned.length = 0;
    }
    const Wd = W();
    if (Wd && Array.isArray(Wd.ents)) {
      for (const e of Wd.ents) {
        if (e && e._cineTemp) { e._noFade = true; e.dead = true; }
      }
      Wd.ents = Wd.ents.filter((e) => !e || (!e._cineTemp && !seen.has(e)));
    }
  }

  /* ───────── 연출 단축 헬퍼 ───────── */
  function tools(c, fast, onReveal) {
    const ci = CI();
    const ch = (ci && ci.choreo) || {};
    let revealed = !onReveal;
    const wait = (sec) => c.wait(fast ? 0 : sec);
    const pan = (x, y, sec) => (ci && ci.panTo ? ci.panTo(x, y, fast ? 0 : sec) : Promise.resolve());
    const zoom = (z, sec) => (ci && ci.zoomTo ? ci.zoomTo(z, fast ? 0 : sec) : Promise.resolve());
    const card = (sm, mn, sb, sec) => (ci && ci.titleCard ? ci.titleCard(sm, mn, sb, fast ? 0 : sec) : Promise.resolve());
    const mood = (m) => { if (ci && ci.setMood) ci.setMood(m); };
    const filter = (f) => { if (ci && ci.filter) ci.filter(f); };
    const reveal = async () => { if (revealed) return; revealed = true; await onReveal(); };
    const walk = (ent, pts, sp) => (
      ch.walkPath && !fast
        ? ch.walkPath(ent, pts, sp)
        : (ent && pts && pts.length
          ? Promise.resolve().then(() => { const p = pts[pts.length - 1]; ent.x = Array.isArray(p) ? p[0] : p.x; ent.y = Array.isArray(p) ? p[1] : p.y; })
          : Promise.resolve())
    );
    const clash = (a, b, col) => (ch.clash ? ch.clash(a, b, col) : Promise.resolve());
    const back = (e, dx, dy) => (
      ch.stepBack && !fast
        ? ch.stepBack(e, dx, dy)
        : (e ? Promise.resolve().then(() => { e.x += dx || 0; e.y += dy || 0; }) : Promise.resolve())
    );
    const aura = (e, col, n) => (ch.auraBurst ? ch.auraBurst(e, col, n) : Promise.resolve());
    const pillar = (x, y, col, sec) => (ch.lightPillar ? ch.lightPillar(x, y, col, fast ? 0.2 : sec) : Promise.resolve());
    const cutin = (o) => (fast ? Promise.resolve() : (c.cutin ? c.cutin(o) : Promise.resolve()));
    const narr = (t) => (fast ? Promise.resolve() : (c.narr ? c.narr(t) : Promise.resolve()));
    const say = (w, t, o) => (fast ? Promise.resolve() : (c.say ? c.say(w, t, o) : Promise.resolve()));
    const face = (a, b) => { if (c.face) c.face(a, b); };
    const faceEach = (a, b) => { if (c.faceEach) c.faceEach(a, b); };
    const emote = (w, k) => { if (c.emote) c.emote(w, k); };
    const heroOrSpawn = (spawned) => {
      const p = W() && W().player;
      if (p) return p;
      return spawnTemp(c, spawned, 'hero', 0, 0, 'down');
    };
    return { wait, pan, zoom, card, mood, filter, reveal, walk, clash, back, aura, pillar, cutin, narr, say, face, faceEach, emote, heroOrSpawn };
  }

  /* ───────── 8편 핵심 시네마틱 정의 (날개 입장 + 감정선 맞춤 연출) ───────── */
  const SCENES = [
    {
      id: 'cine_c1_dawn',
      ch: 'c1',
      title: '여명의 각성',
      sub: '열여섯 번째 봄, 잠들었던 칼날이 첫 빛을 기억한다.',
      mood: 'dawn',
      cast: ['evelyn', 'toria', 'noah'],
      async run(c, spawned, opt) {
        const T = tools(c, opt.fast, opt.onReveal);
        const [ax, ay] = anchorPos();
        const hero = T.heroOrSpawn(spawned);
        // 초반엔 주인공만 마당에 서 있고, 나머지는 화면 바깥 날개에서 순차 입장
        const evelyn = spawnTemp(c, spawned, 'evelyn', -98, -4, 'right');
        const toria = spawnTemp(c, spawned, 'toria', 98, 8, 'left');
        const noah = spawnTemp(c, spawned, 'noah', -14, 96, 'up');

        T.mood('dawn');
        T.filter('bright');
        await T.pan(ax, ay - 26, 0);
        await T.zoom(1.16, 0);
        await T.reveal();
        await T.card('제1장 · 여명', '여명의 각성', '열여섯 번째 봄, 잠들었던 칼날이 첫 빛을 기억한다.', 2.3);
        await T.narr('아침 안개가 걷힌 오두막 마당. 바람 끝에 쇠 냄새 대신 따뜻한 흙내음이 스쳤다.');
        await T.pan(ax - 12, ay - 4, 0.65);
        await T.walk(evelyn, [[ax - 38, ay - 2], [ax - 18, ay + 2]], 44);
        T.faceEach(hero, evelyn);
        await T.wait(0.2);
        await T.say(evelyn, '그 칼은 사람을 베라고 만든 기 아이다. 겁에 질린 밤을 버티라고 남겨 둔 빛이제.', { face: 'smile' });
        await T.pan(ax + 12, ay + 2, 0.55);
        await T.walk(toria, [[ax + 34, ay + 6], [ax + 16, ay + 4]], 64);
        T.emote(toria, '!');
        T.faceEach(hero, toria);
        await T.say(toria, '야, 봐! 검날이 네 손등에 닿자마자 새벽빛처럼 떨리고 있어!', { face: 'happy' });
        await T.walk(noah, [[ax - 14, ay + 34], [ax - 14, ay + 20]], 38);
        T.face(hero, noah);
        await T.wait(0.18);
        await T.say(noah, '…나도 언젠간 저런 빛을 볼 수 있을까. 안 바래고, 오래 남는 빛.', { face: 'sad' });
        await T.pan(ax, ay - 6, 0.7);
        await T.zoom(1.28, 0.65);
        await T.aura(hero, '#ffe896', 22);
        await T.pillar(ax, ay, '#fff0b2', 1.15);
        await T.cutin({ who: 'hero', face: 'angry', small: '첫 번째 성광', title: '여명의 첫 숨결', sub: '봉납탑이 삼키지 못한 빛이 깨어난다.', col: '#f0b848', sec: 1.5 });
        await T.wait(0.25);
        await T.narr('멀리 마을 광장의 봉납탑이 낮게 울렸다. 그 순간, 열여섯 해의 침묵이 조용히 갈라졌다.');
        await T.wait(0.35);
      },
    },
    {
      id: 'cine_c2_red',
      ch: 'c2',
      title: '붉은 산의 불꽃과 대치',
      sub: '광산을 울리는 망치 소리 너머, 쇠보다 차가운 셈법이 버티고 있었다.',
      mood: 'ember',
      cast: ['volkan', 'rud', 'lea', 'graus'],
      async run(c, spawned, opt) {
        const T = tools(c, opt.fast, opt.onReveal);
        const [ax, ay] = anchorPos();
        const hero = T.heroOrSpawn(spawned);
        const volkan = spawnTemp(c, spawned, 'volkan', -26, 6, 'right');
        const graus = spawnTemp(c, spawned, 'graus', 102, -4, 'left');
        const lea = spawnTemp(c, spawned, 'lea', -96, -24, 'right');
        const rud = spawnTemp(c, spawned, 'rud', 96, -48, 'left');

        T.mood('ember');
        await T.pan(ax + 8, ay - 8, 0);
        await T.zoom(1.14, 0);
        await T.reveal();
        await T.card('제2장 · 불꽃', '붉은 산의 불꽃과 대치', '광산 깊은 곳에서 짜내어지는 건 쇠가 아니었다.', 2.3);
        await T.narr('불티가 비처럼 떨어지는 황금 광산 어귀. 쇠창살 너머로 검은 그을음이 낮게 흘러나왔다.');
        T.faceEach(hero, volkan);
        await T.say(volkan, '이봐, 젊은이. 광산 안에서 쇠 냄새가 사라진 지 오래야. 대신 사람 숨소리가 타고 있지.', { face: 'angry' });
        await T.pan(ax + 20, ay - 4, 0.65);
        await T.walk(graus, [[ax + 44, ay - 3], [ax + 24, ay - 2]], 46);
        T.emote(volkan, '!');
        T.faceEach(hero, graus);
        await T.wait(0.2);
        await T.say(graus, '할당량을 채우면 마을은 무사합니다. 불만을 태우는 불꽃은 제때 꺼야죠.', { face: 'smirk' });
        await T.walk(lea, [[ax - 24, ay - 16], [ax - 8, ay - 12]], 64);
        T.face(lea, graus);
        await T.cutin({ who: 'lea', face: 'angry', small: '새벽단 단장', title: '레아', sub: '사람을 숫자로 쓰는 법은 이미 죽었다.', col: '#ff6a3a', sec: 1.4 });
        await T.walk(rud, [[ax + 40, ay - 24], [ax + 28, ay - 14]], 58);
        T.emote(rud, '!');
        await T.say(rud, '누나, 여기서 부딪히면 광산이 무너져… 아니, 내 계산이 틀렸던 건가?', { face: 'shock' });
        await T.pan(ax + 6, ay - 2, 0.4);
        await T.clash(hero, graus, '#ff9848');
        await Promise.all([T.back(hero, -14, 4), T.back(graus, 16, -2)]);
        await T.wait(0.22);
        await T.cutin({ who: 'graus', face: 'angry', small: '성광 기사단 부단장', title: '그라우스', sub: '불꽃은 꺼져도 기록은 남습니다.', col: '#b83244', sec: 1.4 });
        await T.aura(lea, '#ff7840', 18);
        await T.pillar(ax + 26, ay - 2, '#ff6830', 0.95);
        await T.narr('불꽃이 튄 자리에 붉은 잿더미가 내려앉았다. 루드의 시선이 처음으로 누나의 등 뒤를 향했다.');
        await T.wait(0.3);
      },
    },
    {
      id: 'cine_c3_blue',
      ch: 'c3',
      title: '푸른 등대와 침몰의 기억',
      sub: '꺼진 등대 아래, 돌아오지 못한 배들의 이름이 파도에 씻긴다.',
      mood: 'sea',
      cast: ['luce', 'octavio', 'cassian'],
      async run(c, spawned, opt) {
        const T = tools(c, opt.fast, opt.onReveal);
        const [ax, ay] = anchorPos();
        const hero = T.heroOrSpawn(spawned);
        const luce = spawnTemp(c, spawned, 'luce', -22, -4, 'right');
        const octavio = spawnTemp(c, spawned, 'octavio', -98, 10, 'right');
        const cassian = spawnTemp(c, spawned, 'cassian', 102, -6, 'left');

        T.mood('sea');
        T.filter('dream');
        await T.pan(ax + 6, ay - 14, 0);
        await T.zoom(1.12, 0);
        await T.reveal();
        await T.card('제3장 · 해무', '푸른 등대와 침몰의 기억', '바다는 잊지 않는다. 삼킨 빛도, 돌려보내지 못한 이름도.', 2.3);
        await T.narr('짙은 해무가 부두 끝까지 기어올랐다. 꺼진 등대의 유리벽이 파란 달빛을 조용히 받아냈다.');
        T.faceEach(hero, luce);
        await T.say(luce, '아빠 항해일지 마지막 장엔 아무것도 없어. 그냥 「등불을 끄지 마라」는 말뿐이야.', { face: 'sad' });
        await T.pan(ax - 16, ay + 2, 0.6);
        await T.walk(octavio, [[ax - 44, ay + 10], [ax - 32, ay + 10]], 40);
        T.face(hero, octavio);
        await T.say(octavio, '금서고의 물길 지도는 세 번이나 다시 쓰였네. 감춘 자는 늘 바다보다 깊게 가라앉지.', { face: 'closed' });
        await T.pillar(ax - 18, ay - 10, '#88e8ff', 1.1);
        await T.pan(ax + 16, ay - 4, 0.6);
        await T.walk(cassian, [[ax + 40, ay - 6], [ax + 18, ay - 4]], 48);
        T.faceEach(hero, cassian);
        await T.wait(0.2);
        await T.say(cassian, '그 불을 켜면 항구의 질서가 흔들립니다. 당신이 감당할 수 있는 무게입니까?', { face: 'sharp' });
        await T.cutin({ who: 'cassian', face: 'angry', small: '카이론의 마지막 제자', title: '카시안', sub: '검은 망설임을 묻지 않는다.', col: '#5a94e8', sec: 1.45 });
        await T.clash(hero, cassian, '#96e4ff');
        await Promise.all([T.back(hero, -14, 2), T.back(cassian, 14, -2)]);
        await T.zoom(1.22, 0.55);
        await T.aura(hero, '#82dcff', 16);
        await T.wait(0.25);
        await T.say(cassian, '…흔들리지 않는군요. 그 눈을 어디서 본 적이 있습니다.', { face: 'shock' });
        await T.narr('맞부딪힌 칼날 끝에서 부서진 물방울이 별처럼 번졌다. 안개 너머, 등대가 처음으로 숨을 골랐다.');
        await T.wait(0.3);
      },
    },
    {
      id: 'cine_c4_yellow',
      ch: 'c4',
      title: '황금 모래폭풍의 맹세',
      sub: '모든 것에 값이 매겨지는 사막에서, 단 하나 값을 매길 수 없는 이름이 있었다.',
      mood: 'sand',
      cast: ['goldy', 'yana', 'pika'],
      async run(c, spawned, opt) {
        const T = tools(c, opt.fast, opt.onReveal);
        const [ax, ay] = anchorPos();
        const hero = T.heroOrSpawn(spawned);
        const yana = spawnTemp(c, spawned, 'yana', -20, 4, 'right');
        const pika = spawnTemp(c, spawned, 'pika', -96, 36, 'right');
        const goldy = spawnTemp(c, spawned, 'goldy', 104, -10, 'left');

        T.mood('sand');
        T.filter('memory');
        await T.pan(ax + 10, ay - 6, 0);
        await T.zoom(1.15, 0);
        await T.reveal();
        await T.card('제4장 · 황사', '황금 모래폭풍의 맹세', '값이 없는 이름은 모래 밑으로 가장 먼저 사라진다.', 2.3);
        await T.narr('하늘과 땅의 경계가 붉은 금빛으로 뭉개졌다. 모래폭풍 너머로 금화 부딪히는 소리가 들려왔다.');
        await T.walk(yana, [[ax - 10, ay + 2]], 50);
        T.faceEach(hero, yana);
        await T.say(yana, '북두성이 가려지면 모래바다는 아무도 안 돌려보내. 그래도 네 발자국만큼은 내가 기억할게.', { face: 'smile' });
        await T.walk(pika, [[ax - 36, ay + 26], [ax - 18, ay + 20]], 62);
        T.emote(pika, '!');
        await T.say(pika, '동생들 빈 그릇에 모래만 담기게 둘 순 없잖아! 금화왕이든 뭐든 뚫고 가!', { face: 'angry' });
        await T.pan(ax + 18, ay - 8, 0.65);
        await T.walk(goldy, [[ax + 44, ay - 8], [ax + 20, ay - 6]], 42);
        T.faceEach(hero, goldy);
        await T.wait(0.22);
        await T.cutin({ who: 'goldy', face: 'smirk', small: '사천왕 · 노랑', title: '금화왕 골디', sub: '공짜로 얻은 우물은 가장 먼저 마른다.', col: '#f0b830', sec: 1.45 });
        await T.say(goldy, '네 맹세를 금화로 바꾸면 몇 푼이나 될 것 같나? 굶주린 도시는 자비보다 빵을 믿지.', { face: 'sharp' });
        await T.clash(hero, goldy, '#ffd85c');
        await Promise.all([T.back(hero, -14, 2), T.back(goldy, 16, -2)]);
        await T.aura(yana, '#60d0b8', 18);
        await T.pillar(ax, ay - 4, '#ffd966', 1.05);
        await T.narr('바람이 잠깐 멈춘 틈으로 낡은 우물의 물빛이 스쳤다. 맹세는 흥정하는 물건이 아니었다.');
        await T.wait(0.28);
      },
    },
    {
      id: 'cine_c5_purple',
      ch: 'c5',
      title: '황혼 학원의 거울 균열',
      sub: '해가 지지 않는 숲에서 거울은 네가 외면한 얼굴을 가장 먼저 비춘다.',
      mood: 'twilight',
      cast: ['vera', 'viola', 'sybil'],
      async run(c, spawned, opt) {
        const T = tools(c, opt.fast, opt.onReveal);
        const [ax, ay] = anchorPos();
        const hero = T.heroOrSpawn(spawned);
        const vera = spawnTemp(c, spawned, 'vera', -26, -6, 'right');
        const sybil = spawnTemp(c, spawned, 'sybil', -14, -96, 'down');
        const viola = spawnTemp(c, spawned, 'viola', 98, -2, 'left');

        T.mood('twilight');
        T.filter('half');
        await T.pan(ax, ay - 10, 0);
        await T.zoom(1.18, 0);
        await T.reveal();
        await T.card('제5장 · 황혼', '황혼 학원의 거울 균열', '보라빛 꽃잎이 멈춘 수면 위로 다른 이름의 그림자가 비쳤다.', 2.3);
        await T.narr('해가 저물지도, 다시 떠오르지도 않는 라벤더 숲. 거울 연못 가장자리에 가느다란 금이 번져 있었다.');
        T.faceEach(hero, vera);
        await T.say(vera, '세린이 남긴 마지막 각주는 딱 한 줄뿐이었어. 「거울을 깨지 말고, 안쪽에서 울고 있는 사람을 불러라」.', { face: 'sad' });
        await T.pan(ax - 8, ay - 18, 0.55);
        await T.walk(sybil, [[ax - 14, ay - 46], [ax - 14, ay - 28]], 36);
        T.face(hero, sybil);
        await T.say(sybil, '들여다볼수록 닮은 얼굴이 가까워지느니라. 그게 두려우면 지금 돌아서거라.', { face: 'closed' });
        await T.pan(ax + 14, ay - 4, 0.55);
        await T.walk(viola, [[ax + 38, ay - 2], [ax + 16, ay - 2]], 56);
        T.faceEach(hero, viola);
        T.emote(viola, '!');
        await T.cutin({ who: 'viola', face: 'angry', small: '라벤더 학원 수석', title: '비올라', sub: '기록을 넘는 건 내가 먼저야!', col: '#c070ff', sec: 1.4 });
        await T.say(viola, '세린의 뒤를 잇는다는 말, 가볍게 하지 마. 그 사람이 남긴 빈자리가 얼마나 큰지 알기나 해?', { face: 'angry' });
        await T.clash(hero, viola, '#d490ff');
        await Promise.all([T.back(hero, -12, 2), T.back(viola, 14, -2)]);
        await T.pillar(ax, ay - 12, '#c87aff', 1.15);
        await T.aura(vera, '#e0b8ff', 16);
        await T.narr('갈라진 거울 틈새로 익숙한 노랫소리가 스며들었다. 비올라의 지팡이 끝이 미세하게 떨렸다.');
        await T.wait(0.3);
      },
    },
    {
      id: 'cine_c6_festival',
      ch: 'c6',
      title: '하늘섬 천년제의 불꽃',
      sub: '대륙의 모든 색이 모여 웃는 밤, 가장 높은 봉납탑이 깨어났다.',
      mood: 'festival',
      cast: ['rolo', 'chroma', 'lea', 'cassian', 'graus', 'kairon'],
      async run(c, spawned, opt) {
        const T = tools(c, opt.fast, opt.onReveal);
        const [ax, ay] = anchorPos();
        const hero = T.heroOrSpawn(spawned);
        // 축제 초반엔 롤로·크로마 둘만 먼저 무대 위에 있고, 동료들과 침입자는 날개에서 순차 입장
        const rolo = spawnTemp(c, spawned, 'rolo', -28, 8, 'right');
        const chroma = spawnTemp(c, spawned, 'chroma', -20, -18, 'down');
        const lea = spawnTemp(c, spawned, 'lea', -96, 48, 'right');
        const cassian = spawnTemp(c, spawned, 'cassian', 96, 44, 'left');
        const graus = spawnTemp(c, spawned, 'graus', 104, -8, 'left');
        const kairon = spawnTemp(c, spawned, 'kairon', 6, -104, 'down');

        T.mood('festival');
        T.filter('bright');
        await T.pan(ax, ay - 16, 0);
        await T.zoom(1.08, 0);
        await T.reveal();
        await T.card('제6장 · 천년제', '하늘섬 천년제의 불꽃', '천 년에 한 번 터지는 불꽃 아래, 숨겨진 진실도 함께 솟아올랐다.', 2.4);
        await T.narr('구름 위 광장을 가득 메운 등불과 웃음소리. 그러나 축제 기둥의 밑동은 묵직하게 진동하고 있었다.');
        await T.say(chroma, '모든 색이 한자리에 모이는 건 천 년 만이에요. 이 밤만큼은 모두가 빛나야 해요.', { face: 'happy' });
        await T.say(rolo, '…웃는 분장이 지워지면 곤란하거든. 저 무지개 기둥이 뭔지, 다들 몰라야 편하니까.', { face: 'sad' });
        await Promise.all([
          T.walk(lea, [[ax - 36, ay + 28], [ax - 14, ay + 20]], 58),
          T.walk(cassian, [[ax + 38, ay + 26], [ax + 18, ay + 18]], 56),
        ]);
        await T.pan(ax + 18, ay - 6, 0.55);
        await T.walk(graus, [[ax + 48, ay - 8], [ax + 20, ay - 6]], 54);
        T.emote(lea, '!');
        await T.cutin({ who: 'rolo', face: 'sad', small: '무지개 서커스', title: '롤로', sub: '축제의 불꽃이 식으면 남는 건 재뿐이야.', col: '#ff7ec4', sec: 1.35 });
        await T.pillar(ax + 6, ay - 28, '#ffe07a', 1.2);
        await T.clash(hero, graus, '#ff80a8');
        await Promise.all([T.back(hero, -14, 4), T.back(graus, 16, -4)]);
        T.filter('red');
        await T.pan(ax + 6, ay - 30, 0.7);
        await T.walk(kairon, [[ax + 6, ay - 56], [ax + 6, ay - 38]], 40);
        await T.zoom(1.24, 0.65);
        await T.cutin({ who: 'kairon', face: 'sharp', small: '이리스의 패자', title: '카이론', sub: '축제는 끝났다. 천휘가 너를 보고 있다.', col: '#e8c048', sec: 1.55 });
        await T.say(kairon, '네가 피워 올린 빛은 내가 천 년 동안 막아 온 균열을 다시 열 뿐이다.', { face: 'closed' });
        T.faceEach(lea, cassian);
        await T.aura(hero, '#fff4b8', 22);
        await T.narr('폭죽이 마지막으로 터져 흩어지는 사이, 밤하늘의 색깔이 한 꺼풀 어두워졌다.');
        await T.wait(0.35);
      },
    },
    {
      id: 'cine_c7_white',
      ch: 'c7',
      title: '백은 설원의 침묵과 서약',
      sub: '가장 따뜻한 손으로 병자를 고치는 성녀의 머리카락이, 오늘도 조금 더 희어졌다.',
      mood: 'snow',
      cast: ['lumie', 'edel', 'iska'],
      async run(c, spawned, opt) {
        const T = tools(c, opt.fast, opt.onReveal);
        const [ax, ay] = anchorPos();
        const hero = T.heroOrSpawn(spawned);
        const lumie = spawnTemp(c, spawned, 'lumie', -18, -18, 'down');
        const iska = spawnTemp(c, spawned, 'iska', -98, 8, 'right');
        const edel = spawnTemp(c, spawned, 'edel', 96, -6, 'left');

        T.mood('snow');
        T.filter('drain');
        await T.pan(ax, ay - 10, 0);
        await T.zoom(1.16, 0);
        await T.reveal();
        await T.card('제7장 · 백은', '백은 설원의 침묵과 서약', '나누지 않은 희생은 기도가 아니라 조용한 고갈이었다.', 2.3);
        await T.narr('눈발이 소리마저 삼켜 버린 대성당 앞뜰. 발자국조차 채 남기 전에 하얗게 덮여 갔다.');
        await T.walk(iska, [[ax - 44, ay + 6], [ax - 22, ay + 6]], 36);
        T.face(hero, iska);
        await T.wait(0.2);
        await T.say(iska, '눈은 멀었지만 알 수 있소. 성녀님의 등불은 누군가를 살릴 때마다 제 심지를 깎고 있소.', { face: 'sad' });
        T.face(hero, lumie);
        await T.say(lumie, '아픈 사람이 눈앞에 있는데 계산부터 할 순 없어요. 그게 틀린 길이라도, 멈출 수는 없어요.', { face: 'closed' });
        await T.pan(ax + 12, ay - 4, 0.55);
        await T.walk(edel, [[ax + 36, ay - 4], [ax + 14, ay - 2]], 48);
        T.faceEach(hero, edel);
        await T.cutin({ who: 'edel', face: 'angry', small: '백은 기사', title: '에델', sub: '그분의 침묵을 깨뜨릴 셈이라면 검을 드시오.', col: '#9ac8ff', sec: 1.4 });
        await T.clash(hero, edel, '#d8eeff');
        await Promise.all([T.back(hero, -14, 2), T.back(edel, 14, -2)]);
        await T.cutin({ who: 'lumie', face: 'sad', small: '사천왕 · 하양', title: '성녀 루미에', sub: '희생이 아닌 나눔의 방법을… 아직 모르겠어요.', col: '#dce8ff', sec: 1.45 });
        await T.aura(lumie, '#e8f4ff', 20);
        await T.pillar(ax - 12, ay - 12, '#cfe8ff', 1.15);
        await T.wait(0.25);
        await T.narr('눈이 그치지 않는 침묵 속에서, 에델의 검끝이 처음으로 바닥을 향해 기울었다.');
        await T.wait(0.3);
      },
    },
    {
      id: 'cine_c9_eclipse',
      ch: 'c9',
      title: '닫히는 하늘과 흑점 일식',
      sub: '오랫동안 해가 뜨지 않은 성 꼭대기, 천 년의 그림자가 마침내 고개를 들었다.',
      mood: 'eclipse',
      cast: ['nocturne', 'lyra', 'midnight', 'kairon'],
      async run(c, spawned, opt) {
        const T = tools(c, opt.fast, opt.onReveal);
        const [ax, ay] = anchorPos();
        const hero = T.heroOrSpawn(spawned);
        const midnight = spawnTemp(c, spawned, 'midnight', -16, 20, 'up');
        const lyra = spawnTemp(c, spawned, 'lyra', -98, 8, 'right');
        const nocturne = spawnTemp(c, spawned, 'nocturne', 100, -8, 'left');
        const kairon = spawnTemp(c, spawned, 'kairon', 6, -104, 'down');

        T.mood('eclipse');
        T.filter('void');
        await T.pan(ax, ay - 18, 0);
        await T.zoom(1.06, 0);
        await T.reveal();
        await T.card('제9장 · 흑점', '닫히는 하늘과 흑점 일식', '검은 테두리가 하늘의 마지막 틈을 삼키는 밤.', 2.4);
        await T.narr('별마저 숨을 죽인 밤성 꼭대기. 붉은 코로나가 천휘의 가장자리를 느리게 잠식하고 있었다.');
        await T.say(midnight, '천 년을 살아도 이런 침묵은 처음이군. 그림자가 주인보다 먼저 지쳐 버렸어.', { face: 'closed' });
        await T.walk(lyra, [[ax - 38, ay + 6], [ax - 16, ay + 4]], 44);
        T.face(hero, lyra);
        await T.say(lyra, '이 노래 마지막 소절은 늘 비워 뒀어. 오늘 네가 직접 끝맺어 줘.', { face: 'sad' });
        await T.pan(ax + 14, ay - 6, 0.6);
        await T.walk(nocturne, [[ax + 40, ay - 6], [ax + 16, ay - 6]], 48);
        T.faceEach(hero, nocturne);
        await T.cutin({ who: 'nocturne', face: 'angry', small: '사천왕 · 검정', title: '그림자 녹턴', sub: '주인이 버린 연민을, 내가 대신 짊어졌다.', col: '#a060f0', sec: 1.45 });
        await T.clash(hero, nocturne, '#c890ff');
        await Promise.all([T.back(hero, -14, 4), T.back(nocturne, 14, -4)]);
        await T.pillar(ax - 12, ay - 8, '#b87aff', 1.1);
        await T.walk(kairon, [[ax + 6, ay - 58], [ax + 6, ay - 38]], 42);
        await T.pillar(ax + 14, ay - 24, '#ff4868', 1.2);
        await T.zoom(1.26, 0.7);
        await T.cutin({ who: 'kairon', face: 'angry', small: '황금의 패자', title: '카이론', sub: '그래도 내가 무너지면, 내일은 오지 않는다.', col: '#ff4868', sec: 1.55 });
        await T.clash(hero, kairon, '#ff5c78');
        await T.aura(hero, '#fff4c8', 26);
        await T.wait(0.25);
        await T.narr('일식의 붉은 고리가 갈라진 틈 사이로, 아득한 새벽빛 한 줄기가 처음으로 새어 들어왔다.');
        await T.wait(0.35);
      },
    },
  ];

  const CH_TO_SCENE = {};
  const SCENE_MAP = {};
  for (const sc of SCENES) {
    CH_TO_SCENE[sc.ch] = sc.id;
    SCENE_MAP[sc.id] = sc;
  }

  function hasSeen(s, id) {
    const st = s || S();
    return !!(st && st.flags && st.flags['cine:' + id]);
  }

  function listUnlocked(s) {
    const st = s || S();
    if (!st) return [];
    const f = st.flags || {};
    return SCENES.filter((sc) => !!(f['ch:' + sc.ch] || st.ch === sc.ch || f['cine:' + sc.id]));
  }

  let _playing = false;

  async function play(id, c, opts) {
    const sc = SCENE_MAP[id];
    if (!sc) return false;
    opts = opts || {};
    const s = S();
    const ci = CI();
    const safeC = makeSafeCtx(c);
    const spawned = [];
    const prevLock = !!(W() && W().player && W().player.locked);
    const prevBox = !!(ci && ci.isLetterbox && ci.isLetterbox());
    const fast = !!opts.fast || (isHeadless() && opts.fast !== false && !opts.full);
    const useFade = !fast && typeof safeC.fade === 'function';

    if (_playing && !opts.force) return false;
    _playing = true;
    try {
      if (safeC.lock) safeC.lock(true);
      if (opts.skip) return true;
      if (useFade) await safeC.fade(true, { sec: 0.45 });
      if (ci && ci.letterbox && !prevBox) ci.letterbox(true);
      if (ci && ci.setMood) ci.setMood(sc.mood || null);
      if (safeC.sfx && !fast) safeC.sfx('chapter');
      let revealed = !useFade;
      const onReveal = async () => {
        if (revealed) return;
        revealed = true;
        await safeC.fade(false, { sec: 0.55 });
      };
      await sc.run(safeC, spawned, { fast, onReveal: useFade ? onReveal : null });
      if (useFade && !revealed) await onReveal();
      return true;
    } catch (err) {
      if (typeof console !== 'undefined' && console.error) console.error('[cinematics:' + id + ']', err);
      return false;
    } finally {
      if (useFade) { try { await safeC.fade(true, { sec: 0.45 }); } catch (_) {} }
      purgeTempActors(spawned);
      if (ci) {
        if (ci.clearBubbles) ci.clearBubbles();
        if (ci.clearTitleCard) ci.clearTitleCard();
        if (ci.resetCam) ci.resetCam(0);
        if (ci.filter) ci.filter(null);
        if (ci.setMood) ci.setMood(null);
        if (ci.letterbox && !opts.keepCinema) ci.letterbox(false);
      }
      if (useFade) { try { await safeC.fade(false, { sec: 0.45 }); } catch (_) {} }
      const p = W() && W().player;
      if (p && !opts.keepLock) p.locked = prevLock;
      if (s && !opts.noMark) {
        s.flags = s.flags || {};
        s.flags['cine:' + id] = true;
      }
      _playing = false;
    }
  }

  /* ───────── 1장 오두막 실내 충돌 방지: c1_sword 획득 후 처음 'world' 마당 진입 시 재생 ───────── */
  function installC1YardHook() {
    if (!Array.isArray(ST.enterHooks)) ST.enterHooks = [];
    if (ST.enterHooks.some((fn) => fn && fn._cineC1Hook)) return;
    const onEnterYard = function (m) {
      try {
        if (!m || m.id !== 'world') return;
        const s = S();
        if (!s || !s.flags || !s.flags.c1_sword) return;
        if (hasSeen(s, 'cine_c1_dawn')) return;
        if (s.settings && s.settings.skipCine) return;
        if (isHeadless()) return;
        if (_playing || (G.script && G.script.running)) return;
        G.script.run(async (c) => {
          await play('cine_c1_dawn', c, { auto: true });
        });
      } catch (_) { /* 안전 무시 */ }
    };
    onEnterYard._cineC1Hook = true;
    ST.enterHooks.push(onEnterYard);
  }
  installC1YardHook();

  /* ───────── ST.setChapter 안전 래핑 ───────── */
  const origSetChapter = ST.setChapter;
  if (typeof origSetChapter === 'function' && !origSetChapter._cineWrapped) {
    const wrapped = async function (c, id, opts) {
      const r = await origSetChapter.call(this, c, id);
      const sceneId = CH_TO_SCENE[id];
      const s = S();
      if (!sceneId || !s) return r;
      // 1장 여명의 각성은 g_home 실내 프롤로그와 겹치지 않도록 'world' 진입 시점으로 지연 재생
      if (sceneId === 'cine_c1_dawn') return r;
      if (hasSeen(s, sceneId)) return r;
      if (opts && opts.skipCine) return r;
      if (s.settings && s.settings.skipCine) return r;
      if (isHeadless()) return r;
      await play(sceneId, c, { auto: true });
      return r;
    };
    wrapped._cineWrapped = true;
    wrapped._orig = origSetChapter;
    ST.setChapter = wrapped;
  }

  G.cinematics = {
    version: 'p7',
    SCENES,
    play,
    listUnlocked,
    hasSeen,
  };
})();
