/* 인연 보너스 · 기질/진영 공명 · 깊은 대화(Heart-to-Heart) · 심연 유혹 아크
   ─ 16명 주요 인물 s.bond(2/4단계)를 실제 전투·탐험 패시브 효과와 연결
   ─ 1장 기질(c1_grip/c1_ask/c1_hide) 및 진영 우세(dawn/order/night) 체감 보너스 부여
   ─ 8개의 인연 심화 대화 및 2개의 의도적 심연 선택지(abyss_ember / abyss_chalice) 추가 */
(function () {
  'use strict';
  const G = globalThis.G;
  const ST = G.story, TS = G.tiles.TS;
  const S = () => G.state;
  const f = (k) => !!(S() && S().flags && S().flags[k]);
  const px = (x) => x * TS + 8, py = (y) => y * TS + 12;

  /* ───────── 16명 인연 보너스 정의 ───────── */
  const BOONS = {
    toria:    { t2: '치명타 +3%', t4: '치명타 +5% · 빛의 정수 +10%' },
    evelyn:   { t2: '약초 회복 +15%', t4: '약초 회복 +25% · 미세 재생' },
    noah:     { t2: '최대 하트 +1', t4: '최대 하트 +1 · 빛의 정수 +8%' },
    volkan:   { t2: '검 공격 +6%', t4: '검 공격 +12%' },
    rud:      { t2: '기력 +12', t4: '기력 +22 · 스킬 +5%' },
    lea:      { t2: '스킬 피해 +5%', t4: '스킬 피해 +10%' },
    luce:     { t2: '활 공격 +6%', t4: '활 공격 +12% · 골드 +8%' },
    cassian:  { t2: '구르기 무적 +0.03초', t4: '구르기 무적 +0.06초 · 피해 -4%' },
    yana:     { t2: '골드 +10%', t4: '골드 +18% · 치명타 +3%' },
    viola:    { t2: '마법 배율 +6%', t4: '마법 배율 +12% · MP 회복' },
    lumie:    { t2: '최대 하트 +1', t4: '최대 하트 +2 · 약초 +10%' },
    edel:     { t2: '받는 피해 -4%', t4: '받는 피해 -8%' },
    sepia:    { t2: '스킬 대기 -6%', t4: '스킬 대기 -12%' },
    lyra:     { t2: '필살 게이지 +8%', t4: '필살 게이지 +16% · MP +12' },
    midnight: { t2: '치명타 +3%', t4: '치명타 +6% · 골드 +12%' },
    stella:   { t2: 'MP +10 · 마법 +4%', t4: 'MP +20 · 검/활/마법 +6%' },
  };
  ST.bondDesc = function (id, bv) {
    const B = BOONS[id]; if (!B) return '';
    if (bv >= 4) return '[y]인연 ★2: ' + B.t4 + '[/]';
    if (bv >= 2) return '[g]인연 ★1: ' + B.t2 + '[/] (♥4에서 강화)';
    return '[s]다음 인연(♥2): ' + B.t2 + '[/]';
  };

  function topRoute(s) {
    const r = s.route || {};
    const pairs = [['dawn', r.dawn || 0], ['order', r.order || 0], ['night', r.night || 0]];
    pairs.sort((a, b) => b[1] - a[1]);
    return pairs[0][1] >= 2 ? pairs[0][0] : null;
  }
  ST.shopDisc = function (s) {
    if (!s) return 1;
    const rt = s.flags && s.flags.route_lock ? s.flags.route_lock : topRoute(s);
    return rt === 'order' ? 0.88 : 1;
  };
  ST.temperamentNote = function (s) {
    const lines = [];
    if (s.flags.c1_grip) lines.push('[y]결의의 손[/] — 검 공격 +5%');
    else if (s.flags.c1_ask) lines.push('[b]묻는 눈[/] — 마법 배율 +6%, 최대 MP +8');
    else if (s.flags.c1_hide) lines.push('[p]숨긴 불씨[/] — 치명타 +4%, 구르기 무적 +0.04초');
    const rt = s.flags.route_lock || topRoute(s);
    if (rt === 'dawn') lines.push('[r]새벽의 결의[/] — 모든 스킬 피해 +8%');
    else if (rt === 'order') lines.push('[b]질서의 신임[/] — 모든 마을 상점 12% 할인');
    else if (rt === 'night') lines.push('[p]밤의 인맥[/] — 골드 획득 +15%, 치명타 +4%');
    return lines.join(' · ');
  };

  // G.st.derive 확장: 인연 보너스 + 1장 기질 + 진영 성향 반영
  const drv0 = G.st.derive;
  G.st.derive = function (s) {
    const d = drv0.apply(this, arguments);
    if (!s) return d;
    const b = s.bond || {}, fl = s.flags || {};
    const tier = (id) => ((b[id] || 0) >= 4 ? 2 : (b[id] || 0) >= 2 ? 1 : 0);
    let swMul = 1, bowMul = 1, magAdd = 0, hpAdd = 0, mpAdd = 0, critAdd = 0, goldAdd = 0, expAdd = 0, defMul = 1, rollAdd = 0, herbAdd = 0, spAdd = 0, staAdd = 0, regenAdd = 0, mpRegAdd = 0;

    // 1장 기질 공명
    if (fl.c1_grip) swMul += 0.05;
    if (fl.c1_ask) { magAdd += 0.06; mpAdd += 8; }
    if (fl.c1_hide) { critAdd += 0.04; rollAdd += 0.04; }

    // 진영 우세
    const rt = fl.route_lock || topRoute(s);
    if (rt === 'night') { goldAdd += 0.15; critAdd += 0.04; }

    // 16인 인연 보너스
    const tT = tier('toria'); if (tT) { critAdd += tT === 2 ? 0.05 : 0.03; if (tT === 2) expAdd += 0.10; }
    const tE = tier('evelyn'); if (tE) { herbAdd += tE === 2 ? 0.25 : 0.15; if (tE === 2) regenAdd += 0.25; }
    const tN = tier('noah'); if (tN) { hpAdd += 4; if (tN === 2) expAdd += 0.08; }
    const tV = tier('volkan'); if (tV) swMul += tV === 2 ? 0.12 : 0.06;
    const tR = tier('rud'); if (tR) staAdd += tR === 2 ? 22 : 12;
    const tLu = tier('luce'); if (tLu) { bowMul += tLu === 2 ? 0.12 : 0.06; if (tLu === 2) goldAdd += 0.08; }
    const tCa = tier('cassian'); if (tCa) { rollAdd += tCa === 2 ? 0.06 : 0.03; if (tCa === 2) defMul *= 0.96; }
    const tY = tier('yana'); if (tY) { goldAdd += tY === 2 ? 0.18 : 0.10; if (tY === 2) critAdd += 0.03; }
    const tVi = tier('viola'); if (tVi) { magAdd += tVi === 2 ? 0.12 : 0.06; if (tVi === 2) mpRegAdd += 0.35; }
    const tLm = tier('lumie'); if (tLm) { hpAdd += tLm === 2 ? 8 : 4; if (tLm === 2) herbAdd += 0.10; }
    const tEd = tier('edel'); if (tEd) defMul *= tEd === 2 ? 0.92 : 0.96;
    const tLy = tier('lyra'); if (tLy) { spAdd += tLy === 2 ? 0.16 : 0.08; if (tLy === 2) mpAdd += 12; }
    const tM = tier('midnight'); if (tM) { critAdd += tM === 2 ? 0.06 : 0.03; if (tM === 2) goldAdd += 0.12; }
    const tSt = tier('stella'); if (tSt) { mpAdd += tSt === 2 ? 20 : 10; if (tSt === 2) { swMul += 0.06; bowMul += 0.06; magAdd += 0.06; } else magAdd += 0.04; }

    d.atk = Math.round(d.atk * Math.min(1.22, swMul) * 10) / 10;
    d.bowAtk = Math.round(d.bowAtk * Math.min(1.22, bowMul) * 10) / 10;
    d.magMul = Math.round((d.magMul + Math.min(0.28, magAdd)) * 100) / 100;
    d.hpMax += Math.min(16, hpAdd);
    d.mpMax += Math.min(36, mpAdd);
    d.crit = Math.min(0.75, d.crit + Math.min(0.16, critAdd));
    d.goldMul = (d.goldMul || 1) + Math.min(0.40, goldAdd);
    d.expMul = (d.expMul || 1) + Math.min(0.25, expAdd);
    d.def = Math.max(0.25, d.def * Math.max(0.84, defMul));
    d.rollIframes = (d.rollIframes || 0.25) + Math.min(0.09, rollAdd);
    d.herb = (d.herb || 1) + Math.min(0.40, herbAdd);
    d.specialMul = (d.specialMul || 1) + Math.min(0.25, spAdd);
    d.stamMax = (d.stamMax || 100) + Math.min(30, staAdd);
    d.regen = (d.regen || 0) + regenAdd;
    d.mpRegen = (d.mpRegen || 0) + mpRegAdd;
    return d;
  };

  // 스킬 피해/쿨타임 연동 (레아, 루드, 세피아, 새벽 진영)
  if (G.stance) {
    const sm0 = G.stance.skillMul;
    G.stance.skillMul = function (s, w) {
      let k = sm0 ? sm0(s, w) : 1;
      const b = s.bond || {}, fl = s.flags || {};
      if ((b.lea || 0) >= 4) k += 0.10; else if ((b.lea || 0) >= 2) k += 0.05;
      if ((b.rud || 0) >= 4) k += 0.05;
      if ((fl.route_lock || topRoute(s)) === 'dawn') k += 0.08;
      return k;
    };
    const cm0 = G.stance.cdMul;
    G.stance.cdMul = function (s, w) {
      let k = cm0 ? cm0(s, w) : 1;
      const b = s.bond || {};
      if ((b.sepia || 0) >= 4) k *= 0.88; else if ((b.sepia || 0) >= 2) k *= 0.94;
      return Math.max(0.3, k);
    };
  }

  /* ───────── 8개의 인연 심화 대화 (Heart-to-Heart) ───────── */
  function h2h(mapId, x, y, verb, flag, cond, fn) {
    ST.onMap(mapId, (m, Wd) => {
      Wd.add(new G.props.Spot({
        x: px(x), y: py(y), verb, sparkle: true,
        when: () => !f(flag) && cond(),
        text: async (c) => { c.flag(flag); c.lock(true); await c.cinema(true); try { await fn(c); } finally { await c.cinema(false); c.lock(false); } },
      }));
    });
  }

  // 1) 에벨린의 부엌 밤차 (그린 집, c2 이후)
  h2h('g_home', 9, 4, '따뜻한 찻잔을 함께 마신다', 'h2h:evelyn', () => f('c1_done'), async (c) => {
    c.music('home');
    await c.narr('오두막 부엌. 주전자에서 쑥과 박하 냄새가 피어오른다. 할머니가 찻잔 둘을 내려놓았다.');
    await c.say('evelyn', '잠이 안 오나. 니가 걸어온 길, 할매도 다 안다. 아니… 몰라도 얼굴 보면 안다.', { face: 'smile' });
    await c.say('evelyn', '내가 초록 창을 내려놓은 날, 사실은 손이 떨렸다. 창을 버리는 게 아니라 세상을 버리는 기분이었거든. 근데… 니가 처음 웃었을 때 알았다. 이게 더 무거운 거구나.', { face: 'sad' });
    const k = await c.choice('할머니가 찻잔을 매만진다.', [
      { t: '「할머니도 무서웠어요?」', sub: '솔직하게 묻는다.' },
      { t: '「다녀와서 꼭 차 같이 마셔요.」', sub: '약속한다.' },
    ]);
    if (k === 0) { c.bond('evelyn', 2); await c.say('evelyn', '…무섭제. 나이 먹어도 무서운 건 똑같다. 다만 무서워도 밥은 먹어야 한다는 걸, 먼저 알 뿐이다.', { face: 'smile' }); }
    else { c.bond('evelyn', 2); S().shareCount = (S().shareCount || 0) + 1; await c.say('evelyn', '그래. 그때는 네 번째 찻잔도 꺼내 놓꾸마. …세린이 몫까지.', { face: 'cry' }); }
    c.heal(); c.give('potion_r', 2);
    c.toast('할머니와의 인연이 깊어졌다 (약초 회복 상승)', 'gold');
  });

  // 2) 볼칸의 식은 모루 앞 (레드 대장간, c2_done 이후)
  h2h('r_forge', 6, 4, '식은 모루 곁에 앉는다', 'h2h:volkan', () => f('c2_done'), async (c) => {
    await c.narr('화덕 불이 낮게 가라앉았다. 볼칸이 망치를 내려놓고 손등의 오래된 흉터를 문지른다.');
    await c.say('volkan', '사람들은 칼이 강해야 이긴다고 믿는다. 틀렸다. 칼을 오래 쥘 수 있어야 이긴다. 자루가 손바닥을 안 찢어야 끝까지 버틴다.', { face: 'closed' });
    await c.say('volkan', '네 엄마 검도 내가 자루를 감아 줬다. 다 감고 났더니, 그 애가 「아저씨, 이 검으로 아무도 안 베고 끝낼 수 있을까요」 하더군. 내가 바보 같다고 했다. …요즘은 그 바보 같은 말이 자꾸 남는다.', { face: 'sad' });
    const k = await c.choice('볼칸이 새 숫돌을 건넨다.', [
      { t: '「안 베고 끝낼 수 있으면, 그렇게 할래요.」' },
      { t: '「지키기 위해서라면, 언제든 휘두를게요.」' },
    ]);
    c.bond('volkan', 2);
    if (k === 0) { c.route('night', 1); S().shareCount = (S().shareCount || 0) + 1; await c.say('volkan', '…허. 모자가 똑같네. 좋다. 그 마음이면 내 망치도 덜 부끄럽다.', { face: 'smile' }); }
    else { c.route('dawn', 1); await c.say('volkan', '그래. 겁먹지 말고, 대신 눈은 감지 말고 휘둘러라.', { face: 'smile' }); }
    S().pts = (S().pts || 0) + 1;
    c.toast('볼칸과의 인연이 깊어졌다 · [y]성장 점수 +1[/]', 'gold');
  });

  // 3) 루드와 레아의 화해 (레드 쉼터, c3 이후)
  h2h('r_inn', 11, 6, '두 남매의 말 없는 술잔', 'h2h:siblings', () => f('c2_extractor') && (S().flags.c2_route === 'dawn' || f('rud_order')), async (c) => {
    const ru = c.spawn({ cid: 'rud', x: px(10), y: py(6), dir: 'right' });
    const le = c.spawn({ cid: 'lea', x: px(12), y: py(6), dir: 'left' });
    await c.say(le, '…너 아직도 잠꼬대로 숫자 세더라.', { face: 'smile' });
    await c.say(ru, '누나는 아직도 밥 먹을 때 칼을 옆에 두잖아.', { face: 'sad' });
    await c.say(le, '3년 전에 집 나갈 때… 너한테 아무 말도 안 했지. 미안해.', { face: 'cry' });
    await c.say(ru, '…미안하면 이제 안 가면 돼. 숫자는 내가 셀게.', { face: 'smile' });
    const k = await c.choice('조용히 두 사람의 이야기를 들었다.', ['「둘이 잘 어울려요.」', '「동생들 약은 꼭 같이 챙기자.」']);
    c.bond('rud', 2); c.bond('lea', 2);
    if (k === 1) S().shareCount = (S().shareCount || 0) + 1;
    await c.say(le, '…넌 참 이상한 애야. 남의 집 싸움에 끼어들어서 화해를 시키네.', { face: 'smile' });
    ru.dead = true; le.dead = true;
    c.give('food_tteok', 2); c.gold(250);
    c.toast('루드 · 레아와의 인연이 깊어졌다', 'gold');
  });

  // 4) 카시안과의 부두 밤바다 (블루 항구, c3_duel 이후)
  h2h('b_inn', 8, 5, '창가의 카시안과 이야기한다', 'h2h:cassian', () => f('c3_duel'), async (c) => {
    const cs = c.spawn({ cid: 'cassian', x: px(8), y: py(4), dir: 'down' });
    await c.say(cs, '……파도 소리를 듣고 있었다. 부두에서 너와 검을 맞댄 자리까지 들리더군.', { face: 'closed' });
    await c.say(cs, '나는 스승님 밑에서 세 가지 규칙을 배웠다. 첫째, 숫자를 믿을 것. 둘째, 감정을 계산에서 뺄 것. 셋째, 누구보다 먼저 검을 뽑을 것.', { face: 'normal' });
    await c.say(cs, '…그날 너한테 졌든 이겼든, 난 처음으로 넷째 규칙이 궁금해졌다.', { face: 'sad' });
    const k = await c.choice('카시안이 너를 바라본다.', [
      { t: '「넷째, 숫자 뒤에 있는 이름을 볼 것.」' },
      { t: '「넷째, 혼자 짊어지지 않을 것.」' },
    ]);
    c.bond('cassian', 2);
    if (k === 0) { c.route('order', 1); await c.say(cs, '……이름이라. 명부 칸이 모자라겠군. 하지만 좋은 규칙이다.', { face: 'smile' }); }
    else { c.route('dawn', 1); S().shareCount = (S().shareCount || 0) + 1; await c.say(cs, '…스승님께 가장 먼저 들려드리고 싶은 말이군.', { face: 'smile' }); }
    cs.dead = true;
    S().pts = (S().pts || 0) + 1;
    c.toast('카시안과의 인연이 깊어졌다 · [y]성장 점수 +1[/]', 'gold');
  });

  // 5) 비올라의 별빛 옥상 (퍼플 학원, c5_done 이후)
  h2h('p_academy', 8, 4, '창밖 별자리를 보는 비올라', 'h2h:viola', () => f('c5_done'), async (c) => {
    c.music('dream');
    await c.say('viola', '…깜짝이야. 왜 소리도 없이 와.', { face: 'blush' });
    await c.say('viola', '모두가 나를 세린의 기록을 깨는 천재라고 불러. 근데 사실… 기록이 하나씩 줄어들 때마다 조금 외로웠어. 다 깨고 나면 나는 뭘 쫓아야 하지 싶어서.', { face: 'sad' });
    const k = await c.choice('비올라가 깃펜 끝을 만지작거린다.', [
      { t: '「네 이름을 단 첫 번째 기록을 쓰면 돼.」' },
      { t: '「나랑 계속 겨루면 되잖아.」' },
    ]);
    c.bond('viola', 2);
    if (k === 0) { c.flag('viola_own_path'); await c.say('viola', '…내 이름. 세린의 다음이 아니라, 비올라의 첫 번째… 흥. 조금 괜찮은 말일지도.', { face: 'smile' }); }
    else await c.say('viola', '…그건 당연하지! 다음엔 과녁 말고 마법 시험으로 붙자. 절대 안 져.', { face: 'happy' });
    c.give('potion_b', 2);
    c.toast('비올라와의 인연이 깊어졌다 (마법 배율 상승)', 'gold');
  });

  // 6) 루미에와 에델의 기도 후 산책 (화이트 대성당, c7_done 이후)
  h2h('w_cath', 6, 10, '루미에와 에델의 찻자리', 'h2h:lumie', () => f('c7_done'), async (c) => {
    await c.say('lumie', '기도를 하지 않은 저녁은 오늘이 처음이에요. 이상하게… 무섭지 않고 조용하네요.', { face: 'smile' });
    await c.say('edel', '성녀님께서 처음으로 자기 몫의 차를 먼저 마셨소. 내 기사 생활 십 년 만의 기적이오.', { face: 'smile' });
    const k = await c.choice('루미에가 두 손을 편다.', [
      { t: '「둘 다 이제 쉬어도 돼요.」' },
      { t: '「남을 구하는 일도, 자신을 아끼면서.」' },
    ]);
    c.bond('lumie', 2); c.bond('edel', 2);
    if (k === 1) S().shareCount = (S().shareCount || 0) + 1;
    await c.say('lumie', '…고마워요. 당신이 남긴 말은 기도문보다 오래 남을 거예요.', { face: 'cry' });
    c.give('potion_g', 1);
    c.toast('루미에 · 에델과의 인연이 깊어졌다', 'gold');
  });

  // 7) 세피아의 색 이름 공부 (그레이, c8_done 이후)
  h2h('g_work', 7, 5, '세피아에게 색 이름을 알려 준다', 'h2h:sepia', () => f('c8_done') || f('c8_sepia_join'), async (c) => {
    await c.say('sepia', '주인공님. 방금 볼트 할아버지가 하늘에 구름이 「따뜻한 흰색」이라고 했습니다. 흰색인데 왜 따뜻합니까?', { face: 'shock' });
    const k = await c.choice('세피아가 조그만 색 표본 병을 내민다.', [
      { t: '「누군가를 기다리는 빛은 따뜻해 보여.」' },
      { t: '「직접 하늘을 보러 가자. 같이.」' },
    ]);
    c.bond('sepia', 2); c.bond('bolt', 1);
    await c.say('sepia', k === 0 ? '…기록합니다. 기다림은 따뜻한 흰색. 저장 공간이 조금 뜨거워졌습니다.' : '…같이. 그 단어는 회로가 가장 좋아하는 소리입니다.', { face: 'happy' });
    S().pts = (S().pts || 0) + 1;
    c.toast('세피아와의 인연이 깊어졌다 · [y]성장 점수 +1[/]', 'gold');
  });

  // 8) 리라의 자장가 진실 (블랙 여관, lyra_sister 이후)
  h2h('bk_inn', 8, 5, '류트를 조율하는 리라', 'h2h:lyra', () => f('lyra_sister'), async (c) => {
    c.music('dream');
    await c.say('lyra', '…동생. 나 사실, 이 노래 끝부분을 늘 틀렸어. 할머니가 불러 줬을 땐 너무 어려서.', { face: 'sad' });
    await c.say('lyra', '그린으로 돌아갈 수 있을까? 내가 거기 있으면… 다들 나를 공주라고 볼까, 아니면 그냥 리라라고 불러 줄까.', { face: 'sad' });
    const k = await c.choice('리라가 너를 본다.', [
      { t: '「그냥 내 ' + (S().gender === 'girl' ? '언니' : '누나') + '야.」' },
      { t: '「다 끝나면, 둘이 같이 할머니 집 가자.」' },
    ]);
    c.bond('lyra', 2);
    if (k === 1) S().shareCount = (S().shareCount || 0) + 1;
    await c.say('lyra', '…그래. 그날은 네 번째 옥수수빵을 내가 먹어 버릴 거야. 토리아보다 먼저.', { face: 'smile' });
    c.give('potion_max', 1);
    c.toast('리라와의 인연이 깊어졌다 (필살 게이지 상승)', 'gold');
  });

  /* ───────── 2개의 의도적 심연 유혹 선택지 (총 8개 심연 아크 완성) ───────── */
  // A) 무지개 천년제 이후: 흩어진 불씨의 잔재 (abyss_ember)
  h2h('r_circus', 9, 6, '유리병 속 흔들리는 잿불을 본다', 'ev:abyss_ember', () => f('c6_done'), async (c) => {
    await c.narr('천년제 광장에서 굴러온 작은 유리병. 그 안에 축제 날 흩어진 불씨 한 방울이 아직 타오르고 있다.\n목구멍 끝이 이상하게 뜨거워진다.');
    const k = await c.choice('불씨의 잔재가 속삭인다.', [
      { t: '하늘로 돌려보낸다', sub: '나눔의 흔적 +1 · 토리아가 안심한다.' },
      { t: '불씨를 삼킨다', sub: '[r]심연의 유혹[/] — HP/MP 완전 회복 · 공격 상승 버프' },
    ]);
    if (k === 0) {
      S().shareCount = (S().shareCount || 0) + 1; c.bond('toria', 1);
      c.sfx('white'); await c.narr('병마개를 열자 붉고 노란 불씨가 하늘로 천천히 떠올랐다. 누군가의 집 등불처럼 멀어졌다.');
      await c.say('toria', '휴… 다행이야. 네가 또 그걸 삼켜 버릴 줄 알았잖아.', { face: 'smile' });
    } else {
      c.abyss('abyss_ember'); c.sfx('heartbeat'); c.flash('#ff7a4a', 0.35);
      c.heal(); S().buffs.push({ atk: 1.2, until: S().t + 180, col: '#ff7a4a' });
      await c.narr('달았다. 그리고 아주 뜨거웠다. 빈 속이 잠깐 채워졌다 — 곧 더 크게 빌 것만 같았지만.');
      await c.say('toria', '……야, 방금 네 눈빛 진짜 서늘했어.', { face: 'shock' });
    }
  });

  // B) 블랙 여관 뒷방: 그림자 성배 (abyss_chalice)
  h2h('bk_shop', 9, 6, '검은 천으로 덮인 성배를 살핀다', 'ev:abyss_chalice', () => f('c9_done') || f('d9:boss'), async (c) => {
    await c.narr('선반 구석에 놓인 검은 성배. 그 안에는 수백 년 동안 밤에 스며든 빛의 찌꺼기가 찰랑거린다.\n마시면 순식간에 강해질 것 같다. — 부수면 흩어질 것이다.');
    const k = await c.choice('그림자 성배 앞에서.', [
      { t: '성배를 깨뜨려 빛을 흩어 놓는다', sub: '나눔의 흔적 +1 · 리라의 신뢰' },
      { t: '한 모금 마신다', sub: '[r]심연의 유혹[/] — 성장 점수 +2' },
    ]);
    if (k === 0) {
      c.flag('abyss_chalice_broke'); S().shareCount = (S().shareCount || 0) + 1; c.bond('lyra', 1);
      c.sfx('crystal'); await c.narr('유리 파편 사이로 보랏빛 물방울이 번져 나갔다. 어두운 가게가 잠깐, 꽃밭처럼 환해졌다.');
    } else {
      c.abyss('abyss_chalice'); c.sfx('heartbeat'); c.flash('#b87aff', 0.4);
      S().pts = (S().pts || 0) + 2;
      await c.narr('차갑고 쓴 빛이 목을 타고 내려갔다. 손끝이 저릴 만큼 힘이 솟았다. [y]성장 점수 +2[/]');
      await c.say('toria', '…거기서 멈춰. 제발. 배고픈 건 채우는 걸로 안 끝나.', { face: 'cry' });
    }
  });
})();
