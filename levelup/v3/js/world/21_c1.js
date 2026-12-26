/* 제1장 「시작의 검」
   생일 아침 → 장롱 속 검 → 마당 수련 → 마을 인사 → 봉납탑 특별 징수(첫 갈림길: 새벽 · 질서 · 밤) → 뿌리굴 → 가시덩굴 여왕
   → 노아에게 이슬(빛을 나눌 것인가) → 할머니의 밤 → 레드로 가는 다리 */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, TL = G.tiles, OB = G.objs;
  const T = TL.T, O = OB.O, TS = TL.TS;
  const ST = G.story, OW = G.ow;
  const S = () => G.state;
  const f = (k) => !!S().flags[k];
  const { X0, Y0 } = ST.GREEN;
  const px = (tx) => tx * TS + 8, py = (ty) => ty * TS + 12;

  /** 들판에서 그 실내로 들어가는 문 (문 앞 칸) */
  const doorOf = (id) => { const m = G.build.MAPS.world && G.build.get('world'); const w = m && (m.warps || []).find((w2) => w2.to === id); return w ? { x: w.x, y: w.y + 1 } : null; };
  ST.CH.push({ no: '제1장', id: 'c1', title: '시작의 검', sub: '열여섯 번째 봄, 장롱 속에서 빛이 새어 나왔다.',
    goal(s) {
      const h = { map: 'world' };
      if (!f('c1_sword')) return { text: '할머니가 장롱 맨 아래 칸의 보자기를 가져오라고 했다.', map: 'g_home', x: 10, y: 5 };
      if (!f('c1_trained')) return Object.assign(h, { text: '오두막 앞 마당에서 허수아비 셋을 상대로 검을 휘둘러 보자. (공격 · 길게 눌러 회전 베기 · 구르기)', x: X0 + 5, y: Y0 + 9 });
      if (!f('c1_tower')) {
        // 표시는 아직 인사하지 않은 사람의 집 문 앞으로 (모두 집 안에 있어 광장만 가리키면 헤맨다)
        const next = [['met:marien', 'g_shop', '마리엔 아줌마(잡화점)'], ['met:verdex', 'g_chief', '이장님 집'], ['met:noah', 'g_noah', '노아네 집']].find(([k]) => !f(k));
        const ready = f('met:noah') && (f('met:marien') || f('met:verdex'));
        const door = next && !ready ? doorOf(next[1]) : null;
        const left = [['met:marien', '마리엔 아줌마'], ['met:verdex', '이장님'], ['met:noah', '노아']].filter(([k]) => !f(k)).map(([, n]) => n);
        const text = ready ? '인사는 충분하다. 마을 광장으로 가 보자.' + (left.length ? ' (아직: ' + left.join(' · ') + ')' : '') : '마을 사람들에게 인사하자: ' + left.join(' · ') + '. 다음은 ' + next[2] + '.';
        return Object.assign(h, door ? { text, x: door.x, y: door.y } : { text, x: X0 + 17, y: Y0 + 12 });
      }
      if (!f('c1_dew')) return Object.assign(h, { text: '마을 북쪽 숲, 뿌리굴 가장 깊은 곳에서 나무 정령의 이슬을 가져오자.', x: ST.GREEN.cave.x, y: ST.GREEN.cave.y });
      if (!f('c1_dew_given')) return { text: '노아에게 이슬을 가져다주자.', map: 'world', x: X0 + 5, y: Y0 + 19 };
      if (!f('c1_done')) return { text: '할머니 오두막으로 돌아가자. 할머니가 기다린다.', map: 'world', x: X0 + 4, y: Y0 + 6 };
      return { text: '다리가 고쳐졌다. 서쪽, 레드 마을의 볼칸을 찾아가자.', map: 'world', x: OW.towns.red.x + 15, y: OW.towns.red.y + 10 };
    } });
  ST.closedMsg.red = '아, 큰일이다. 다리가 봄 홍수에 떠내려갔어. 이장님이 고친다더니 아직이네.';
  ST.closedMsg.blue = '아이고, 블루로 가는 길은 산사태로 막혔대. 레드 쪽으로 크게 돌아가야겠네.';
  ST.closedMsg.purple = '해 질 녘의 숲은 아직 문을 걸어 잠갔어. 가시덩굴이 발을 안 들여보낸다니까.';
  ST.closedMsg.gray = '저기서 부는 잿빛 바람… 왠지 코끝이 서늘해. 아직은 가기 싫다.';
  ST.closedMsg.white = '눈보라가 너무 세. 이대로 가면 얼어 버려!';
  ST.closedMsg.yellow = '모래바다야. 길잡이 없이 들어가면 돌아오지 못한대.';
  ST.closedMsg.black = '저쪽은… 해가 안 떠. 영원히. 지금은 아니야.';
  ST.closedMsg.rainbow = '하늘섬은 구름 위에 있어. 걸어서는 못 가.';
  ST.closedMsg.colorful = '알록달록 곶은 바다 건너야 해. 배가 없어.';

  /* ═════════ 프롤로그 ═════════ */
  ST.prologue = function (s) {
    G.game.goto('g_home', px(2), py(4) + 5, 'down', { fresh: true, quiet: true, keepMusic: true });
    G.script.run(async (c) => {
      const p = G.world.player;
      c.lock(true);
      p.forceAnim = 'down';
      await c.fade(true, { sec: 0.01 });
      c.music('hollow');
      await c.cinema(true);
      await c.narr('천년력 999년, 봄.');
      await c.narr('이리스 대륙의 사람들은 경지를 돌파할 때마다 작은 성광을 피워 올린다.\n태어난 고을의 빛깔을 닮은 빛. 초록, 빨강, 파랑…');
      await c.narr('그 성광의 일부는 마을마다 선 [y]봉납탑[/]으로 빨려 들어간다.\n챔피언 카이론이 열여섯 해 전 반포한 [y]성광세[/].\n거둔 빛은 하늘 높이 뜬 황금빛 성좌 [y]「천휘」[/]로 쏘아 올려진다.');
      await c.narr('그리고 올봄, 눈부신 천휘 곁에 검은 점 하나가 다시 고개를 들기 시작했다.');
      c.sfx('bell');
      await c.chapter('제1장', '시작의 검', '열여섯 번째 봄, 장롱 속에서 빛이 새어 나왔다.');
      c.music('home');
      // 토리아가 침대에서 뛴다
      const tori = c.spawn({ cid: 'toria', x: px(3), y: py(5), name: '토리아' });
      const gm = c.who('evelyn') || c.spawn({ cid: 'evelyn', x: px(10), y: py(3), noEnter: true });
      gm.x = px(10); gm.y = py(3); gm.dir = 'up'; gm.baseDir = 'up';
      gm.forceAnim = null; gm.state = 'idle'; gm.vx = gm.vy = 0;
      await c.fade(false, { sec: 1.2 });
      if (G.fx) {
        G.fx.part({ x: px(10), y: py(2), z: 12, vy: -8, vz: 10, g: 0, life: 1.1, col: '#fff4e0', size: 2 });
        G.fx.part({ x: px(10) + 3, y: py(2) + 1, z: 9, vy: -6, vz: 9, g: 0, life: 1.2, col: '#ffd2a0', size: 1 });
      }
      await c.jump(tori, 10); await c.jump(tori, 12);
      await c.say('toria', '어이, 일어나! 해가 벌써 창틀까지 기어올랐다고!', { face: 'happy' });
      await c.jump(tori, 10);
      await c.say('toria', '오늘 무슨 날인지 까먹었지? 열여섯 번째 생일이잖아!', { face: 'happy' });
      p.forceAnim = null;   // 침대에서 뛰어내린다 (예전엔 자리만 바뀌었다)
      await c.all(c.jump('hero', 10), c.move('hero', px(3) + 6, py(6), { ghost: true, speed: 110 }));
      c.face('hero', 'right'); c.sfx('land');
      await c.wait(0.3);
      c.emote('hero', '…');
      await c.wait(0.6);
      gm.forceAnim = null; c.face(gm, 'hero');
      await c.say('evelyn', '이제 깼나. 아이고, 벌써 열여섯이네. …세월 참 물 흐르듯 간다.', { face: 'smile' });
      await c.say('evelyn', '얼른 밥 무라. 옥수수빵 세 개 구워 놨다. 토리아 니는 하나만 무라, 저번처럼 싹 다 훔쳐 묵지 말고.');
      await c.say('toria', '흥, 내 몫 하나랑 맛보기 하나랑… 딱 두 개만 먹을 거거든!', { face: 'smirk' });
      gm.baseDir = 'left';
      await c.move(gm, px(9), py(5));
      c.face(gm, 'hero');
      await c.wait(0.4);
      await c.say('evelyn', '…{n:아/야}. 상 앉기 전에, 할미 심부름 하나만 해 도.', { face: 'closed' });
      await c.say('evelyn', '저 장롱 맨 아래 칸에 묵은 보자기 하나 있제. 그거 조심해서 꺼내 온나.');
      await c.say('toria', '어? 장롱 맨 아래 칸은 십 년 내내 손도 대지 말라고 하셨잖아요! 오늘은 왜요?', { face: 'shock' });
      await c.say('evelyn', '…오늘은 때가 됐응께.', { face: 'sad' });
      await c.cinema(false);
      c.lock(false);
      tori._noFade = true; tori.dead = true; ST.join('toria');
      c.quest('main', 'on');
    });
  };

  // 오두막: 장롱 · 벽 빗금 · 할머니
  ST.onMap('g_home', (m, Wd, s) => {
    const P = G.props;
    Wd.add(new G.build.Decor({ decor: 'wardrobe', v: f('c1_sword') ? 'open' : '', x: px(11), y: py(7) + 4, text: f('c1_sword') ? '빈 보자기만 남았다. 보자기 안쪽에 수놓인 글씨: 「S」' : null }));
    if (!f('c1_sword')) Wd.add(new P.Spot({ x: px(10), y: py(7), reach: 18, verb: '장롱을 연다', text: (c) => wardrobe(c) }));
    Wd.add(new P.Spot({ x: px(1), y: py(5), reach: 16, verb: '벽을 본다', sparkle: true, flagKey: 'tally', text: async (c) => {
      c.flag('tally:seen');
      await c.narr('서쪽 벽에 빼곡한 빗금. 다섯 개씩 묶어서, 벽 한쪽을 다 채웠다.\n할머니는 「장 담글 날 센다」고 했다.');
      if (f('c1_done')) await c.narr('[w]5,844[/]개. 16년에 이틀 모자란 날수.\n오늘이 마지막 칸이다.');
    } }));
    Wd.add(new P.Bed({ col: '#6ab86a', x: px(2), y: py(4) + 4, solid: !G.script.running || f('c1_sword'), onRest: async (c) => { await c.rest(); } }));
  });
  ST.person('g_home', { id: 'evelyn', x: 9, y: 5, dir: 'left', when: () => !f('c1_night'), talk: async (c, n) => {
    c.flag('met:evelyn');
    if (!f('c1_sword')) { await c.say(n, '장롱 맨 아래 칸. 보자기. 꺼내 온나.', { face: 'closed' }); return; }
    if (!f('c1_trained')) { await c.say(n, '밖에 허수아비 세 개 세워 놨다. 가서 휘둘러 봐라. 몸이 기억할 끼다.', { face: 'closed' }); return; }
    if (!f('c1_tower')) { await c.say(n, '마을 한 바퀴 돌고 온나. 생일인데 인사는 해야제. …탑 근처는 가지 말고.'); return; }
    if (f('c1_quest_dew') && !f('c1_dew')) { await c.say(n, '뿌리굴 깊은 데 나무 정령이 산다. 천 년 묵은 나무라. 그 눈물이면 노아 시간을 좀 벌 수 있을 끼다.', { face: 'sad' }); await c.say(n, '그 검 믿고 너무 앞서지 마래이. 검이 사람을 지키는 기 아이라, 사람이 검을 쓰는 기다.'); return; }
    if (f('c1_dew_given') && !f('c1_done')) { await ST.grandmaNight(c); return; }
    await c.say(n, U.pick(['밥은 묵고 다니나.', '볼칸한테 편지 전했나? 그 영감, 성질은 불같아도 속은 두부다.', '토리아 니, 너무 촐싹대지 마라.']));
  } });
  async function wardrobe(c) {
    const p = G.world.player;
    c.lock(true);
    await c.cinema(true);
    c.face('hero', 'up');
    c.sfx('open');
    for (const e of G.world.ents) if (e.decor === 'wardrobe') { e.img = G.build.decor('wardrobe', 'open'); }
    await c.wait(0.6);
    await c.narr('보자기는 생각보다 묵직했다. 매듭을 풀자, 칼집 없는 검 한 자루가 드러났다.\n날은 흐린 거울처럼 식어 있었고, 손잡이 끝에는 둥근 보석 하나가 고요히 박혀 있었다.');
    c.stopMusic(1);
    await c.wait(0.8);
    c.sfx('heartbeat');
    await c.wait(0.9);
    c.sfx('heartbeat');
    await c.wait(0.6);
    // 백광
    c.flash('#fff', 1.2); c.sfx('white'); c.shake(4, 0.8);
    G.fx.ring(p.x, p.y - 12, '#ffffff', 60, 1, 3); G.fx.glow(p.x, p.y - 14, '#ffffff', 50, 60);
    if (G.light) G.light.flare(p.x, p.y, 160, 2);
    await c.wait(0.4);
    await c.getItem('sw_start', 1);
    c.flag('c1_sword');
    const gm = c.who('evelyn');
    if (gm) { c.face(gm, 'hero'); c.emote(gm, '!'); }
    c.sfx('rumble');
    await c.say('toria', '어, 어?! 방금 봤어? 검이… 빛이 새하얘! 눈이 다 부실 정도야!', { face: 'shock' });
    await c.wait(0.4);
    await c.say('evelyn', '…숨이 턱 끝까지 차오르는구나. 이 날이 이리 빨리 올 줄은.', { face: 'closed' });
    await c.say('evelyn', '…역시 니 손에서 눈을 뜨는구나.', { face: 'sad' });
    c.music('mother');
    const k = await c.choice('검이 손 안에서 맥박처럼 뛴다. 어떻게 할까?', [
      { t: '검을 꽉 쥔다. 이건 내 거다.', tag: 'dawn' },
      { t: '할머니, 이게 뭐예요? 먼저 묻는다.', tag: 'order' },
      { t: '보자기로 도로 싼다. 들키면 안 될 것 같다.', tag: 'night' },
    ]);
    if (k === 0) { c.route('dawn', 1); c.flag('c1_grip'); c.bond('evelyn', 1); await c.say('evelyn', '…그래, 힘껏 쥐어라. 한 번 쥔 손은 함부로 놓지 마래이. 니 엄마도 그랬다. 그 고집이 너를 끝까지 지켜 줄 끼다.', { face: 'sad' }); c.toast('기질 각성: [y]결의의 손[/] (검 공격 +5%)', 'gold'); }
    else if (k === 1) { c.route('order', 1); c.flag('c1_ask'); c.bond('evelyn', 1); await c.say('evelyn', '먼저 묻는 버릇, 참 좋다. 모르는 채로 휘두르는 것보단 백 배 낫제. 세린도 칼보다 물음이 먼저였던 아이였응께.', { face: 'smile' }); c.toast('기질 각성: [b]묻는 눈[/] (마법 배율 +6%, MP +8)', 'gold'); }
    else { c.route('night', 1); c.flag('c1_hide'); c.bond('toria', 1); await c.say('evelyn', '…눈치가 참 빠르네. 맞다, 함부로 내보이면 안 된다. 특히 탑 가까이서는. 숨길 줄 아는 아이가 오래 살아남는 법이다.', { face: 'closed' }); c.toast('기질 각성: [p]숨긴 불씨[/] (치명타 +4%, 회피 무적 +0.04초)', 'gold'); }
    await c.say('evelyn', '저 검 이름이 [y]시작의 검[/]이다. 천 년 전 아우룸이 남겼다 카더라. 백광을 품은 손에서만 깨어나는 검이라고.');
    await c.say('evelyn', '…니 엄마가 쥐던 기다.');
    await c.say('toria', '잠깐만요, 엄마라고요? 할머니, {n} 엄마 얘기는 여태 한 번도 안 꺼내셨잖아요!', { face: 'shock' });
    await c.say('evelyn', '…오늘은 요까지만 하자. 국 식는다.', { face: 'closed' });
    await c.say('evelyn', '밥 묵고 마당에 나가서 한 번 휘둘러 봐라. 허수아비 세 개 세워 놨다. 짧게 치면 베기, 꾹 눌렀다 놓으면 한 바퀴 돌며 베기. 몸을 굴려 피하는 것도 잊지 말고.');
    await c.cinema(false);
    c.lock(false);
    c.journal('생일 아침, 장롱 속에서 [y]시작의 검[/]을 찾았다. 쥐자 눈부신 백광이 터졌다. 할머니는 「니 엄마 거였다」고 했다.');
  }

  /* ═════════ 마당 수련 ═════════ */
  function trainHurt(dmg, info) { const T = S().train; if (T) { T.hit++; if (info && info.src === 'spin') T.spin++; } this.hpShow = 0; }
  ST.onTick.push(() => {
    const s = S(); if (!f('c1_sword') || f('c1_trained')) return;
    const Wd = G.world; if (!Wd.map || Wd.map.id !== 'world' || G.script.running) return;
    const ds = Wd.ents.filter((e) => e.type === 'dummy');
    if (!ds.length) return;
    s.train = s.train || { hit: 0, spin: 0, roll: 0 };
    // 맞음 처리는 늘 다시 건다 (다른 놀이가 지우거나 바꿔도 수련이 멈추지 않게. 베르나 대련 중에는 비켜 준다)
    if (!(ST.dummyUntil > performance.now())) for (const d of ds) if (d.onHurt !== trainHurt) d.onHurt = trainHurt;
    const p = Wd.player;
    if (p.state === 'roll' && !p.rollCounted) { p.rollCounted = true; s.train.roll++; }
    if (p.state !== 'roll') p.rollCounted = false;
    const near = ds.some((d) => U.dist(d.x, d.y, p.x, p.y) < 90);
    const done = s.train.hit >= 6 && s.train.spin >= 1 && s.train.roll >= 2;   // 다 했으면 허수아비에서 조금 떨어져 있어도 끝난다
    if (!near && !done) return;
    if (!s.train.shown) { s.train.shown = true; G.ui.toast('수련: 허수아비를 벤다 (공격) · 길게 눌렀다 떼서 회전 베기 · 구르기 (Space / Shift)', 'gold'); }
    // 어디까지 했는지 늘 보이게: 하나 늘 때마다 진행 알림, 회전 베기만 남으면 방법을 다시 알려 준다
    const T = s.train, key = Math.min(T.hit, 6) + ':' + Math.min(T.spin, 1) + ':' + Math.min(T.roll, 2);
    if (T.lastKey !== key) {
      T.lastKey = key;
      const mk = (n, need) => (n >= need ? '[완료]' : n + '/' + need);
      G.ui.toast('수련 — 베기 ' + mk(T.hit, 6) + ' · 회전 베기 ' + mk(T.spin, 1) + ' · 구르기 ' + mk(T.roll, 2), 'gold', 'train');
      if (T.hit >= 6 && T.spin < 1 && !T.spinHint) { T.spinHint = true; G.ui.toast('회전 베기: 공격 키를 꾹 누르고 있다가 반짝이면 손을 뗀다', 'white'); }
      if (T.hit >= 6 && T.spin >= 1 && T.roll < 2 && !T.rollHint) { T.rollHint = true; G.ui.toast('구르기: Space · Shift (방향을 누른 채로)', 'white'); }
    }
    if (s.train.hit >= 6 && s.train.spin >= 1 && s.train.roll >= 2) {
      s.flags.c1_trained = true;
      G.script.run(async (c) => {
        await c.cinema(true);
        const gm = c.spawn({ cid: 'evelyn', x: px(X0 + 4), y: py(Y0 + 6), dir: 'down', look: G.cast.get('evelyn').look, name: '에벨린 할머니', noEnter: true });
        await c.move(gm, px(X0 + 4), py(Y0 + 8));
        c.face(gm, 'hero');
        await c.say('evelyn', '…오랜만에 다시 듣는 맑은 검끝 소리구나.', { face: 'closed' });
        await c.say('evelyn', '허리가 곧네. 발이 가볍고. 누구 닮았는지 모르겠다.', { face: 'smile' });
        await c.say('toria', '어머, 할머니 방금 웃으셨다! 십 년에 한 번 나오는 얼굴인데!', { face: 'happy' });
        await c.say('evelyn', '시끄럽다. …{n:아/야}, 마을 한 바퀴 돌고 온나. 마리엔한테 인사하고, 이장한테도. 노아도 보고 오고.');
        await c.say('evelyn', '그라고… 광장 탑 근처는 오늘 가지 마래이. 기사들이 온다 카더라.', { face: 'sad' });
        await c.move(gm, px(X0 + 4), py(Y0 + 6)); gm._noFade = true; gm.dead = true;
        c.exp(10);
        c.journal('마당에서 허수아비를 베었다. 할머니가 웃었다(토리아 말로는 십 년 만).');
      });
    }
  });

  /* ═════════ 봉납탑 특별 징수 (첫 갈림길) ═════════ */
  ST.onTick.push(() => {
    if (!f('c1_trained') || f('c1_tower')) return;
    const Wd = G.world; if (!Wd.map || Wd.map.id !== 'world' || G.script.running) return;
    if (!(f('met:noah') && (f('met:marien') || f('met:verdex')))) return;
    const P = OW.towns.green.plaza, p = Wd.player;
    if (U.dist(p.x, p.y, px(P.x), py(P.y)) > 90) return;
    S().flags.c1_tower = true;
    G.script.run(towerEvent);
  });
  async function towerEvent(c) {
    const P = OW.towns.green.plaza;
    const tw = { x: px(X0 + 30), y: py(Y0 + 17) };
    c.lock(true);
    await c.cinema(true);
    c.music('danger');
    c.sfx('rumble'); c.shake(2, 1);
    await c.say('toria', '어? 발밑이… 흔들리고 있어!', { face: 'shock' });
    // 기사단이 들어온다
    const k1 = c.spawn({ x: px(P.x + 12), y: py(P.y + 1), look: G.cast.folk('knight'), name: '징수 기사', noEnter: true });
    const k2 = c.spawn({ x: px(P.x + 13), y: py(P.y), look: G.cast.folk('knight'), name: '징수 기사', noEnter: true });
    const gr = c.spawn({ cid: 'graus', x: px(P.x + 14), y: py(P.y + 1), look: G.cast.get('graus').look, name: '그라우스', noEnter: true });
    const cs = c.spawn({ cid: 'cassian', x: px(P.x + 15), y: py(P.y + 2), look: G.cast.get('cassian').look, name: '카시안', noEnter: true });
    c.camOn(gr, 3);
    await c.all(c.move(k1, px(P.x + 4), py(P.y + 1)), c.move(k2, px(P.x + 4), py(P.y - 1)), c.move(gr, px(P.x + 6), py(P.y)), c.move(cs, px(P.x + 8), py(P.y + 2)));
    // 마을 사람들이 모인다
    const vill = [];
    for (const [dx, dy, folk] of [[-4, 3, 'farmer'], [-3, 4, 'farmerw'], [-5, 2, 'oldm'], [1, 4, 'kid']]) vill.push(c.spawn({ x: px(P.x + dx), y: py(P.y + dy), look: G.cast.folk(folk), name: '마을 사람', dir: 'right' }));
    const noah = c.spawn({ cid: 'noah', x: px(P.x - 2), y: py(P.y + 4), look: G.cast.get('noah').look, name: '노아', dir: 'right' });
    const lyra = c.spawn({ cid: 'lyra', x: px(P.x - 6), y: py(P.y - 2), look: G.cast.get('lyra').look, name: '리라', dir: 'right' });
    c.face('hero', 'right');
    await c.say('graus', '그린 마을 주민들은 들으라.', { face: 'normal' });
    await c.say('graus', '천년 방위령 제9조에 따라, 올해 그린 마을에 배정된 성광 봉납 부족분 [y]백팔십 단위[/]를 [r]특별 징수[/]한다.', { face: 'smirk' });
    await c.say('graus', '걱정 마라. 아프지 않다. 조금 졸릴 뿐이다.', { face: 'smirk' });
    c.emote(vill[0], '!'); c.emote(vill[2], '…');
    await c.say('verdex', '부단장님! 이미 목표의 일곱 할을 냈습니다! 아이들이…', { face: 'sad', name: '베르덱스 이장' });
    await c.say('graus', '징수 원부는 바친 일곱 할을 기억하지 않는다. 오직 모자란 세 할만을 추궁할 뿐.', { face: 'normal' });
    // 탑이 빛을 빨아들인다
    c.cam(tw.x, tw.y - 40, 2);
    await c.wait(1);
    c.sfx('heartbeat');
    for (let i = 0; i < 40; i++) { const v = vill[i % vill.length]; G.fx.part({ x: v.x, y: v.y - 10, z: 6, vx: (tw.x - v.x) * 0.9, vy: (tw.y - 100 - v.y) * 0.9, g: 0, life: 1.1, col: '#8ae08a', size: 1, glow: true }); }
    c.sfx('wind');
    for (const v of vill) v.forceAnim = 'hurt';
    await c.wait(1.2);
    c.camOn('hero', 3);
    noah.forceAnim = 'down'; c.sfx('faint');
    await c.say(null, '노아가 쓰러졌다.', { style: 'sys' });
    await c.say('toria', '노아! 정신 차려, 노아!', { face: 'cry' });
    // 검이 반응한다
    const p = G.world.player;
    c.sfx('heartbeat'); await c.wait(0.4);
    c.flash('#fff', 0.8); c.sfx('white'); c.shake(3, 0.5);
    G.fx.ring(p.x, p.y - 12, '#ffffff', 40, 0.8, 2);
    for (let i = 0; i < 30; i++) G.fx.part({ x: tw.x, y: tw.y - 100, z: 6, vx: (p.x - tw.x) * 1.4 + (Math.random() - 0.5) * 30, vy: (p.y - tw.y + 100) * 1.4, g: 0, life: 0.7, col: '#ffffff', size: 1, glow: true });
    await c.wait(0.6);
    c.face(gr, 'hero'); c.emote(gr, '!');
    await c.say('graus', '…백광? 설마, 순백의 빛인가?', { face: 'shock' });
    await c.say('graus', '탑의 빛이 역류했다. 저 아이가 끌어당겼어. 하, 하하…', { face: 'smirk' });
    await c.say('graus', '등급 없는 백광은 천년성의 재산이다. [r]잡아라.[/]', { face: 'angry' });
    c.music('battle');
    await c.all(c.move(k1, p.x + 30, p.y - 4), c.move(k2, p.x + 30, p.y + 10));
    await c.say('cassian', '멈춰라.', { face: 'normal' });
    c.face(k1, cs); c.face(k2, cs);
    await c.move(cs, p.x + 20, p.y + 2);
    c.face(cs, gr);
    await c.say('cassian', '부단장님. 챔피언의 명령서가 없습니다. 성광에 관한 모든 판단은 챔피언께 올린다. 방위령 제1조입니다.', { face: 'normal' });
    await c.say('graus', '카시안. 스승이 챔피언이라고 법 위에 선 줄 아나. 문서에 적히면 그게 명령이다.', { face: 'angry' });
    await c.say('cassian', '그럼 기록부에 적으십시오. 「그라우스, 명령 없이 성광에 손댐.」', { face: 'smirk' });
    c.face(cs, 'hero');
    await c.say('cassian', '…그리고 너. 그 검, 떨고 있군. 검이 떠는 건지 네가 떠는 건지.', { face: 'normal' });
    // ── 첫 갈림길 ──
    c.music('danger');
    const k = await c.choice('기사들이 망설이는 사이, 탑이 다시 윙윙 울기 시작한다. 노아의 숨이 가늘다.', [
      { t: '탑으로 달려가 핵을 벤다', tag: 'dawn', sub: '빼앗긴 빛을 돌려받는다. 뒷일은 그다음이다.' },
      { t: '카시안에게 정식 심사를 청한다', tag: 'order', sub: '도망치지 않는다. 법 안에서 싸운다.' },
      { t: '리라와 눈이 마주친다 — 노래가 시작된다', tag: 'night', sub: '보이지 않게, 들키지 않게.' },
    ]);
    if (k === 0) await routeDawn(c, { gr, cs, k1, k2, tw, vill, noah, lyra });
    else if (k === 1) await routeOrder(c, { gr, cs, k1, k2, tw, vill, noah, lyra });
    else await routeNight(c, { gr, cs, k1, k2, tw, vill, noah, lyra });
    // 공통: 노아
    for (const v of vill) v.dead = true;
    await c.fade(true, { sec: 0.5 });
    for (const e of [gr, cs, k1, k2, lyra]) e.dead = true;
    noah.dead = true;
    await c.warp('g_noah', px(5), py(7), 'up', { noFade: true });   // (5,6)은 의자 자리 — 의자 위에 놓여 움직이지 못하던 것
    await c.wait(0.2);
    await c.fade(false, { sec: 0.8 });
    c.music('sad');
    const gm = c.spawn({ cid: 'evelyn', x: px(4), y: py(4), dir: 'left', look: G.cast.get('evelyn').look, name: '에벨린 할머니' });
    await c.say('evelyn', '숨은 붙어 있다. 빛을 너무 많이 뺏겼어. 머리칼이 벌써 반은 하얗게 셌구나.', { face: 'sad' });
    await c.say(null, '노아 어머니가 얇은 이불 끝을 움켜쥔 채 조용히 어깨를 들썩였다.', { style: 'narr' });
    await c.say('evelyn', '…뿌리굴 깊은 데에 나무 정령이 산다. 천 년을 버틴 숲의 주인이지. 그 이슬이면 노아 시간을 조금은 벌 수 있을 끼다.', { face: 'closed' });
    await c.say('evelyn', '{n:아/야}. 니가 다녀온나. 그 검이 눈을 떴으면, 뿌리굴도 니를 거부하진 않을 끼다.');
    await c.say('toria', '흥, 나도 당연히 따라갈 거야! 열여섯 해째 아홉 번째 위계긴 해도, 길눈은 내가 훨씬 밝다고!', { face: 'angry' });
    gm.dead = true;
    c.flag('c1_quest_dew'); c.quest('dew', 'on');
    c.flag('c1p_' + k);   // 54f_news: 사람들이 그 밤을 어떻게 기억하는가
    c.journal(k === 0 ? '광장 봉납탑의 핵을 베었다. 빛이 사람들에게 돌아갔다. 그라우스가 내 얼굴을 기억했다.' : k === 1 ? '카시안에게 정식 심사를 청했다. 첫 심사는 뿌리굴의 나무 정령을 진정시키는 것.' : '리라의 노래 속에 숨었다. 등불이 흔들리고, 탑의 빛이 잠깐 꺼졌다. 밤이 나를 도왔다.');
    await c.cinema(false);
  }
  async function routeDawn(c, A) {
    const p = G.world.player;
    c.route('dawn', 2); c.flag('c1_route', 'dawn'); c.flag('c1_tower_broken'); c.flag('graus_grudge', 2);
    c.music('boss');
    await c.move('hero', A.tw.x, A.tw.y + 14, { speed: 140, ghost: true });
    c.face('hero', 'up');
    p.state = 'attack'; p.atkFrame = 1; c.sfx('swing');
    await c.wait(0.2);
    c.flash('#fff', 0.5); c.sfx('explode'); c.shake(6, 0.8);
    G.fx.sparks(A.tw.x, A.tw.y - 100, 40, '#8ae08a', 160); G.fx.shards(A.tw.x, A.tw.y - 60, 30, '#8a8aa8');
    for (let i = 0; i < 50; i++) { const v = A.vill[i % A.vill.length]; G.fx.part({ x: A.tw.x, y: A.tw.y - 100, z: 6, vx: (v.x - A.tw.x) * 1.1, vy: (v.y - A.tw.y + 100) * 1.1, g: 0, life: 1, col: '#8ae08a', size: 1, glow: true }); }
    p.state = 'idle';
    for (const v of A.vill) v.forceAnim = null;
    await c.say(null, '탑의 꼭대기 빛이 꺼졌다. 빼앗긴 초록빛이 사람들에게 쏟아져 돌아온다.', { style: 'narr' });
    await c.say('graus', '이… 이 쥐새끼가!! 방위령 제3조! 탑을 해하는 자는 빛을 몰수한다!', { face: 'angry', shake: true });
    await c.say('cassian', '…빠르군.', { face: 'smirk' });
    // 짧은 싸움: 기사 둘
    c.lock(false);
    const f1 = c.foe('knight', A.k1.x, A.k1.y), f2 = c.foe('knight', A.k2.x, A.k2.y);
    A.k1.dead = true; A.k2.dead = true;
    f1.aggro = true; f2.aggro = true; f1.hpMul = 0.6; f1.maxHp = f1.hp = Math.max(1, Math.round(f1.maxHp * 0.6)); f2.maxHp = f2.hp = Math.max(1, Math.round(f2.maxHp * 0.6));
    await c.cinema(false);
    G.ui.toast('기사들을 물리쳐라! (정면은 방패로 막는다 — 옆으로 돌아가거나 회전 베기)', 'bad');
    let t = 0;
    await c.freeWhile(() => { t += 1 / 60; return (f1.dead && f2.dead) || t > 40 || G.world.player.state === 'dead'; });
    for (const e of [f1, f2]) if (!e.dead) e.dead = true;
    await c.cinema(true);
    c.lock(true);
    c.sfx('explode'); G.fx.dust(p.x, p.y, 30); G.fx.glow(p.x, p.y, '#ff8a4a', 30);
    const lea = c.spawn({ cid: 'lea', x: p.x - 30, y: p.y + 6, look: G.cast.get('lea').look, name: '주황 목도리' });
    await c.say('lea', '연막이다! 이쪽! 머리 숙여, 하얀 꼬맹이!', { face: 'angry', name: '주황 목도리의 여자' });
    await c.say('graus', '콜록, 콜록…! 새벽단 쥐새끼들까지…!', { face: 'angry' });
    await c.say('lea', '새벽은 온다. 탑 하나 벤 값은 우리가 치를게. 대신 살아남아. 레드에서 보자.', { face: 'smile', name: '주황 목도리의 여자' });
    c.give('scarf_dawn', 1);
    c.toast('[y]새벽단 목도리[/]를 받았다', 'gold');
    lea.dead = true;
    c.flag('met:lea_masked');
  }
  async function routeOrder(c, A) {
    c.route('order', 2); c.flag('c1_route', 'order'); c.flag('graus_grudge', 1);
    await c.move('hero', A.cs.x - 18, A.cs.y, { speed: 60 });
    c.faceEach('hero', A.cs);
    await c.say(null, '검을 땅에 꽂고, 카시안 앞에 선다.', { style: 'narr' });
    await c.say('cassian', '…도망치지 않겠다는 건가.', { face: 'normal' });
    await c.say('cassian', '좋다. 챔피언의 이름으로 — 이 자를 [y]등급 후보[/]로 등록한다. 이 빛은 심사가 끝날 때까지 누구의 재산도 아니다.', { face: 'normal' });
    await c.say('graus', '카시안…! 이 일은 챔피언께 보고하겠다.', { face: 'angry' });
    await c.say('cassian', '저도 그러려던 참입니다. 오늘 징수 원부와 함께요. 일곱 할을 냈다는 이장의 말, 저도 들었으니까.', { face: 'smirk' });
    c.face(A.gr, 'hero');
    await c.say('graus', '…후보라. 심사에서 떨어지면 네 빛은 탑이 다 먹는다. 기억해 둬라, 하얀 아이야.', { face: 'smirk' });
    await c.move(A.gr, A.gr.x + 120, A.gr.y); A.gr.dead = true;
    await c.say('cassian', '첫 심사다. 뿌리굴의 나무 정령이 앓고 있다. 숲이 마르면 마을도 마른다. 정령을 진정시켜라.', { face: 'normal' });
    await c.say('cassian', '…그리고 이건 개인적인 말인데. 네 검 끝이 떨리는 건 무서워서가 아니라 화가 나서다. 그건 좋은 칼이다.', { face: 'smile' });
    c.give('pass_order', 1); c.toast('[y]등급 후보 통행증[/]을 받았다', 'gold');
    c.bond('cassian', 1);
  }
  async function routeNight(c, A) {
    c.route('night', 2); c.flag('c1_route', 'night'); c.flag('graus_grudge', 1);
    c.faceEach('hero', A.lyra);
    await c.say(null, '군중 너머, 류트를 든 여자와 눈이 마주쳤다. 그녀가 입꼬리를 올린다.', { style: 'narr' });
    c.music('dream');
    await c.say('lyra', '[p]♪ 등불아 등불아 / 눈을 감아라\n♪ 세는 사람은 / 어둠을 못 센다[/]', { face: 'closed' });
    // 등불이 흔들리고 어두워진다
    const m = G.world.map; const old = m.dark;
    for (let i = 0; i < 20; i++) { m.dark = i / 20 * 0.85; await c.wait(0.05); }
    c.sfx('heartbeat');
    await c.say('graus', '뭐냐, 이 어둠은?! 불을 밝혀!', { face: 'shock' });
    await c.say(null, '탑의 빛이 한 번 헐떡이다 꺼진다. 무언가가 그 빛을 한입에 삼킨 것처럼.', { style: 'narr' });
    for (const v of A.vill) v.forceAnim = null;
    const cat = c.spawn({ cid: 'midnight', x: A.tw.x - 10, y: A.tw.y + 6, look: G.cast.get('midnight').look, name: '???' });
    c.emote(cat, '♪');
    await c.wait(0.8);
    cat.dead = true;
    await c.say('lyra', '이쪽이에요, 생일 주인공. 뒤는 밤이 맡을게요.', { face: 'smile' });
    await c.move('hero', A.lyra.x, A.lyra.y, { speed: 90 });
    for (let i = 20; i >= 0; i--) { m.dark = i / 20 * 0.85; await c.wait(0.03); }
    m.dark = old;
    await c.say('lyra', '이거 가져가요. 쥐고 있으면 등불이 당신을 조금 덜 봐요.', { face: 'smile' });
    c.give('feather_night', 1); c.toast('[y]밤의 깃털[/]을 받았다', 'gold');
    await c.say('lyra', '아, 그리고 — 노래 값은 나중에 받을게요. 밤의 사람들은 빚을 잊지 않거든요.', { face: 'smirk' });
    c.bond('lyra', 1);
  }

  /* ═════════ 뿌리굴 (던전 1) ═════════ */
  const D1 = {
    name: '뿌리굴', sub: '속삭이는 숲 아래', pal: 'green', music: 'cave', tier: 0, floor: T.DIRT,
    start: ['1,3', 9, 11],
    exit: { at: ['1,3', 9, 13], to: 'world', tx: ST.GREEN.cave.x, ty: ST.GREEN.cave.y + 1 },
    rooms: {
      '1,3': { foes: [['slime', 5, 6], ['slime', 14, 7]], props: [['sign', 9, 4, { text: '「뿌리는 서로 이어져 있다. 한 칸을 밟으면 다른 칸이 안다.」 — 누군가 뿌리에 새긴 글' }], ['pot', 2, 3], ['pot', 3, 3], ['pot', 16, 3]], ter: [['grass', 2, 8, 4, 3], ['grass', 14, 3, 4, 3]] },
      '1,2': { foes: [['bat', 5, 5], ['bat', 14, 5], ['plant', 9, 3]], ter: [['h', 7, 5, 6, 3, 1], ['water', 2, 9, 3, 3], ['water', 15, 9, 3, 3]], stairs: [[9, 5, 2]], props: [['pot', 8, 5], ['pot', 11, 5]] },
      '2,2': { solve: { type: 'plates', msg: '어딘가에서 상자가 나타났다' }, props: [['block', 6, 6], ['block', 12, 8], ['plate', 6, 9], ['plate', 14, 4], ['chest', 16, 10, { item: 'key_small', hidden: true }]], foes: [['slime', 10, 5]] },
      '0,2': { solve: { type: 'clear', msg: '덩굴이 물러났다' }, foes: [['boar', 6, 7], ['plant', 14, 4], ['plant', 4, 4], ['slime', 12, 9]], props: [['chest', 10, 5, { item: 'map_d', hidden: true }]] },
      '1,1': { foes: [['bigslime', 9, 7]], props: [['chest', 9, 4, { item: 'bow', big: false, col: '#8a3a5a' }], ['pot', 2, 3], ['pot', 17, 3], ['pot', 2, 11], ['pot', 17, 11, { drop: { what: 'arrow', n: 10 } }], ['sign', 3, 6, { text: '벽의 눈은 멀리서만 떠진다. 멀리서 맞혀라.' }]] },
      '2,1': { foes: [['plant', 5, 9], ['bat', 12, 6]], props: [['eye', 10, 2, { sets: 'd1:eye' }], ['sign', 10, 10, { text: '→ 눈을 뜨게 하는 것은 칼이 아니라 화살.' }]], ter: [['water', 3, 4, 14, 2]] },
      '2,0': { solve: { type: 'clear', msg: '무언가 떨어지는 소리' }, foes: [['boar', 6, 6], ['boar', 13, 8], ['slime', 9, 9]], props: [['chest', 10, 5, { item: 'key_big', hidden: true, big: true }]] },
      '0,1': { solve: { type: 'clear' }, foes: [['bat', 6, 5], ['bat', 12, 5], ['plant', 9, 9], ['slime', 4, 9]], props: [['chest', 9, 6, { item: 'compass', hidden: true }], ['pot', 16, 3, { drop: { what: 'heart', n: 4 } }]], ter: [['grass', 2, 3, 16, 9]] },
      '1,0': { boss: true, props: [['boss', 9, 5, { type: 'thornqueen' }]], ter: [['grass', 2, 2, 16, 3]] },
    },
    doors: [
      ['1,3', '1,2', 'open'], ['1,2', '2,2', 'open'], ['1,2', '0,2', 'trap'], ['1,2', '1,1', 'key'],
      ['1,1', '2,1', 'open'], ['2,1', '2,0', 'switch', 'd1:eye'], ['1,1', '0,1', 'open'], ['1,1', '1,0', 'big'],
    ],
    ents(m, Wd) {
      // 보스방: 들어서면 연출 후 싸움
      const r = m.rooms['1,0'];
      const boss = Wd.ents.find((e) => e.boss);
      if (!boss) return;
      if (f('d1:boss')) { boss.dead = true; bossAfter(m, Wd, r, true); return; }
      boss.onDieFn = () => { G.script.run(async (c) => { await c.wait(0.8); bossAfter(m, G.world, r, false); c.music('cave'); c.journal('뿌리굴의 가시덩굴 여왕을 쓰러뜨렸다. 그것은 병든 나무 정령의 뿌리가 변한 것이었다.'); await c.wait(0.6); await treantScene(c, r); }); };
      r.ctl.R.onEnter = () => { G.script.run(async (c) => { await bossIntro(c, boss, r); }); };
    },
  };
  G.dungeon.def('d1', D1);
  async function bossIntro(c, boss, r) {
    c.lock(true);
    await c.cinema(true);
    c.stopMusic(0.5);
    c.camOn(boss, 3);
    await c.wait(1);
    c.sfx('growl'); c.shake(3, 0.8);
    if (!f('d1:intro')) await c.say('toria', '잠깐… 저게 나무 정령님이야? 아니, 뿌리가 시커멓게 곪았어. 빛을 다 빨려서…', { face: 'shock' });
    if (!f('d1:intro')) { c.flag('d1:intro'); await c.cutin({ who: 'toria', title: '가시덩굴 여왕', small: '뿌리굴의 주인', sub: '눈이 열릴 때 — 화살로!', col: '#d84a6a', face: 'shock', sec: 1.8 }); }
    c.camFree();
    await c.cinema(false);
    c.lock(false);
    boss.start();
    await c.battle(boss, { music: 'boss' });
  }
  function bossAfter(m, Wd, r, again) {
    const P = G.props;
    const cx = (r.x0 + 9) * TS + 8, cy = (r.y0 + 8) * TS + 12;
    if (!f('d1:heart')) Wd.add(new P.HeartItem({ x: cx, y: cy, flagKey: 'd1:heart' }));
    // 나가는 빛
    Wd.add(new Portal({ x: cx + 40, y: cy, to: 'world', tox: ST.GREEN.cave.x, toy: ST.GREEN.cave.y + 2 }));
    void again;
  }
  async function treantScene(c, r) {
    c.lock(true);
    await c.cinema(true);
    const tr = c.spawn({ cid: 'treant', x: (r.x0 + 9) * TS + 8, y: (r.y0 + 4) * TS + 12, name: '나무 정령', drawFn: null });
    tr.drawFn = (g, cx, cy) => { const x = Math.round(tr.x - cx), y = Math.round(tr.y - cy); g.globalAlpha = 0.6 + Math.sin(tr.t * 2) * 0.2; g.fillStyle = '#b8e8a0'; g.beginPath(); g.arc(x, y - 20, 12, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.fillRect(x - 5, y - 22, 2, 2); g.fillRect(x + 3, y - 22, 2, 2); };
    c.music('forest');
    await c.say('treant', '…고맙구나, 작은 여명의 아이야. 뿌리가 굶주려서… 가시가 되어 있었다.', { name: '나무 정령', face: 'closed' });
    await c.say('treant', '천 년 동안 숲의 수다를 들었다. 요즘 숲은 한 가지 말만 한다. 「배고프다」.', { name: '나무 정령' });
    await c.say('treant', '탑이 땅의 빛을 하늘로 올린다. 뿌리까지 말라 간다. 너는… 그 반대를 할 수 있는 손을 가졌구나.', { name: '나무 정령' });
    await c.say('treant', '이것을 가져가거라. 내 마지막 이슬이다.', { name: '나무 정령' });
    await c.getItem('dew', 1);
    c.flag('c1_dew'); c.quest('dew', 'done');
    await c.say('treant', '그리고 기억하거라. 채우는 것보다 나누는 것이 그릇을 지킨다. 너의 어머니도… 그렇게 말했었다.', { name: '나무 정령', face: 'sad' });
    await c.say('toria', '어머니라니… 나무 정령님, {n} 엄마를 알고 계세요?', { face: 'shock' });
    tr.dead = true;
    G.fx.leaves(tr.x, tr.y - 10, 20, '#b8e8a0');
    await c.say(null, '대답 대신 잎사귀 몇 장이 흩어졌다.', { style: 'narr' });
    // 갈래별 카시안
    const rt = S().flags.c1_route;
    await c.cinema(false);
    c.lock(false);
    if (rt === 'order') c.flag('c1_exam1');
  }
  /** 빛의 문: 닿으면 밖으로 */
  class Portal extends G.ent.Ent {
    constructor(o) { super(Object.assign({ kind: 'portal', solid: false }, o)); }
    update(dt, Wd) {
      this.t += dt;
      if (Math.random() < dt * 20) G.fx.part({ x: this.x + (Math.random() - 0.5) * 16, y: this.y, z: Math.random() * 20, vz: 20, g: 0, life: 0.8, col: '#bfe8ff', size: 1, glow: true });
      const p = Wd.player;
      if (!this.used && p && U.dist(p.x, p.y, this.x, this.y) < 10 && !G.script.running) { this.used = true; G.game.useWarp({ to: this.to, tx: this.tox, ty: this.toy, dir: 'down', exit: true, sfx: 'warp' }); }
    }
    drawShadow(g, cx, cy) { const x = Math.round(this.x - cx), y = Math.round(this.y - cy); g.globalAlpha = 0.5 + Math.sin(this.t * 4) * 0.2; g.fillStyle = '#bfe8ff'; g.beginPath(); g.ellipse(x, y - 2, 10, 4, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    draw(g, cx, cy) { const x = Math.round(this.x - cx), y = Math.round(this.y - cy); g.globalAlpha = 0.35; g.fillStyle = '#e8f8ff'; g.fillRect(x - 8, y - 30, 16, 28); g.globalAlpha = 1; }
  }
  ST.Portal = Portal;

  /* ═════════ 노아에게 이슬 — 빛을 나눌 것인가 ═════════ */
  ST.giveDew = async function (c, n) {
    await c.say(n, '…이거, 나무 정령님 눈물이야? 반짝거려.', { face: 'shock' });
    c.take('dew');
    const noah = n;
    const k = await c.choice('이슬을 노아의 입술에 적신다. 노아의 머리칼 끝이 아주 조금 돌아온다. 그런데 — 검이 손 안에서 따뜻하게 뛴다. 빛을 더 줄 수 있을 것 같다.', [
      { t: '이슬만 준다', sub: '지금은 이걸로 충분하다.' },
      { t: '검을 노아의 손에 쥐여 주고, 내 빛을 나눈다', sub: '지금 쌓아 둔 빛의 겹 절반을 내어 준다. 되돌릴 수 없다.' },
    ]);
    if (k === 1) {
      const s = S();
      const p = G.world.player;
      c.flash('#fff', 0.8); c.sfx('white');
      for (let i = 0; i < 40; i++) G.fx.part({ x: p.x, y: p.y - 12, z: 6, vx: (noah.x - p.x) * 1.5 + (Math.random() - 0.5) * 20, vy: (noah.y - p.y) * 1.5, g: 0, life: 0.8, col: '#ffffff', size: 1, glow: true });
      s.exp = Math.floor(s.exp / 2);
      c.flag('hero_shared'); c.flag('shared_noah'); s.shareCount = (s.shareCount || 0) + 1; c.bond('noah', 3);
      await c.wait(0.8);
      await c.say(noah, '…따뜻해. 손끝이… ' + (s.gender === 'girl' ? '누나' : '형아') + ' 손 같아.', { face: 'smile' });
      await c.narr('노아의 머리칼 끝에 흐린 갈색이 한 뼘 돌아왔다.\n너의 몸속 어딘가가 조금 비었다. 이상하게, 가벼웠다.');
      c.journal('노아에게 이슬과 함께 [w]내 빛을 나눴다[/]. 몸속이 비었는데, 이상하게 가벼웠다.');
    } else {
      await c.say(noah, '…고마워. 아침에 눈 뜨는 게 덜 무서울 것 같아.', { face: 'smile' });
      c.bond('noah', 1);
      c.journal('노아에게 나무 정령의 이슬을 전했다. 노아의 시간이 조금 늘었다.');
    }
    c.flag('c1_dew_given');
    c.exp(20);
    await c.say('toria', '…얼른 할머니한테 돌아가자. 오늘 밤엔 꼭 해 줄 얘기가 있다고 하셨잖아.', { face: 'sad' });
  };

  /* ═════════ 할머니의 밤 ═════════ */
  ST.grandmaNight = async function (c) {
    c.lock(true);
    await c.cinema(true);
    c.music('mother');
    const s = S();
    const gm = c.who('evelyn');
    await c.say('evelyn', '앉아라.', { face: 'closed' });
    if (gm) { gm.forceAnim = 'sit'; }
    await c.say('evelyn', '…니 엄마 이름은 [w]세린[/]이다.', { face: 'sad' });
    await c.say('evelyn', '백광으로 경지를 돌파하던 사람. 천 년에 겨우 셋 난다는 그릇의, 세 번째 아이.');
    await c.say('toria', '…세린. 할머니 입에서 그 이름 처음 들어 봐.', { face: 'sad' });
    await c.say('evelyn', '살아 있는지, 이미 먼 별이 됐는지 나도 모른다. 열여섯 해 전, 니를 내 품에 안겨 두고 홀로 하늘로 올라갔응께.');
    await c.say('evelyn', '니 아비는…', { face: 'closed' });
    await c.wait(1.2);
    await c.say('evelyn', '…그건 이 할미 입으로 꺼낼 말이 아이다.', { face: 'sad' });
    const k = await c.choice(null, [{ t: '아버지는 누구예요?' }, { t: '엄마는 왜 하늘로 갔어요?' }, { t: '할머니는 대체 누구예요?' }]);
    if (k === 0) await c.say('evelyn', '묻지 마라. 언젠가 그 사람이 제 발로 니 앞에 설 끼다. 그때 니 두 눈으로 똑똑히 봐라.', { face: 'angry' });
    else if (k === 1) await c.say('evelyn', '저 하늘 너머에 배고픈 어둠이 있다. 니 엄마가 그걸 막으러 갔지. …제대로 막았는지는, 아직 아무도 모른다.', { face: 'sad' });
    else { await c.say('evelyn', '그저 약초꾼이다. 그린 마을 늙은 약초꾼 에벨린.', { face: 'closed' }); await c.say('toria', '…에이, 거짓말할 때 코끝 찡긋하는 거 다 보였거든요.', { face: 'smirk' }); }
    await c.say('evelyn', '레드 가는 다리, 오늘 이장이 새로 놨다. 날 밝으면 떠나거라.');
    await c.say('evelyn', '레드 마을 대장장이 [y]볼칸[/]한테 이 편지 전해 도. 밀랍은 뜯지 말고. 그 영감이 니한테 꼭 필요한 걸 알려 줄 끼다.');
    await c.getItem('letter_volkan', 1);
    await c.say('evelyn', '그라고…', { face: 'closed' });
    if (s.flags.hero_shared) await c.say('evelyn', '노아한테 네 빛을 나눠 줬다 카더라. …니 엄마도 똑같았다. 남이 경지 오르는 걸 보면 제 몫의 성광을 서슴없이 떼어 줬제. 그 다정한 버릇, 끝까지 잊지 마래이.', { face: 'smile' });
    else await c.say('evelyn', '순백의 빛은 모으면 모을수록 무거워진다. 남이 경지 돌파하는 걸 보고 혹여라도 속이 허기지거든… 그땐 망설이지 말고 멈춰라. 알겠나.', { face: 'sad' });
    await c.say('evelyn', '열여섯 해 동안, 내 아침 인사는 늘 같았제. 「오늘도 빛이 좀 찼나.」 그건 사실… 오늘도 무사히 숨 쉬나, 그 말이었다.', { face: 'smile' });
    await c.say('evelyn', '다치면 돌아온나. 검이 부러져도 돌아온나. 할매는 여기서 늘 약 달이고 있을 끼니까.');
    await c.say('evelyn', '얼른 자라. 내일부턴 길이 멀다.');
    await c.fade(true, { sec: 1.2 });
    c.flag('c1_night');
    if (gm) gm.dead = true;
    await c.narr('그날 밤, 할머니는 늦게까지 서쪽 벽 앞에 서 있었다.\n마지막 칸에 빗금 하나를 긋고, 오래 그 자리를 쓰다듬었다.');
    await c.narr('침대 밑에서 무언가 길쭉한 것을 꺼내 보다가, 도로 밀어 넣는 소리가 났다.');
    c.flag('c1_done'); c.flag('open:red'); c.quest('main', 'on');
    c.heal(); c.save();
    await c.wait(0.5);
    await c.fade(false, { sec: 1.2 });
    c.music('home');
    await c.say('toria', '자, 아침이야! 레드로 출발하자 — 다리 건너 서쪽으로!', { face: 'happy' });
    await c.cinema(false);
    c.lock(false);
    c.journal('할머니가 엄마 이름을 알려 줬다. [w]세린[/]. 레드의 대장장이 볼칸에게 편지를 전해야 한다.');
  };

  // 이슬을 전한 뒤 오두막에 들어서면 할머니의 밤
  ST.enterHooks.push((m) => { if (m.id === 'g_home' && f('c1_dew_given') && !f('c1_night')) G.script.run(async (c) => { await c.wait(0.3); await ST.grandmaNight(c); }); });

  /* 토리아 혼잣말 */
  ST.chatter = function (cid) {
    if (cid !== 'toria') return null;
    const s = S(); const reg = G.world.map && G.world.map.overworld ? OW.regionOf(Math.floor(G.world.player.x / TS), Math.floor(G.world.player.y / TS)) : null;
    const lines = {
      green: ['이 길은 할머니랑 약초 캐러 오던 길이잖아. 바람 냄새가 여전하네.', '저 나무 꼭대기에서 뛰어내리면 이번엔 날 수 있을까? …에이, 그만두자.', '내 위계? 아홉 번째. 열여섯 해째 한결같이 아홉 번째야, 흥.'],
      red: ['으앗, 발바닥 뜨거워! 꼬리 끝 타는 냄새 나지 않아?', '망치 소리가 땅바닥을 울려서 심장 소리처럼 들려.'],
      blue: ['와, 바다 냄새! 바람이 혀끝에서 짭짤해!', '저 물고기들도 제각각 위계가 있을까?'],
      yellow: ['모래가 털 사이에 다 파고들어… 털 고르느라 밤새겠다.', '금화가 반짝반짝해! 하나만 슬쩍 주우면 안 될까?'],
      purple: ['여긴 언제 와도 해 질 녘이네. 괜히 졸려 와…', '나무들이 꼭 낮은 시처럼 속삭이는 것 같아.'],
      white: ['추, 추워! 잠깐 네 목도리 속에 들어가도 돼?', '눈송이가 빛을 머금고 있어서 꼭 별가루 같다.'],
      gray: ['주변에 색이 하나도 없어… 왠지 가슴이 답답해.', '바닥에서 은빛 가루가 거꾸로 솟아오르고 있어.'],
      black: ['해가 아예 뜨질 않네. 여긴 시간이 멈춘 걸까.', '저 등불 하나하나가 누군가의 약속처럼 보여.'],
    };
    const l = (reg && lines[reg]) || ['이봐, 발밑 조심해.', '배고프다… 도토리 하나만 굴러다니면 좋겠네.'];
    if (s.lv >= 20 && Math.random() < 0.2) return '너 요즘 경지를 돌파할 때마다 새어 나오는 빛이 부쩍 커졌어.';
    return U.pick(l);
  };
})();
