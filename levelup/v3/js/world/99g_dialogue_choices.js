/* 12개의 고결과 분기 인카운터 — 모든 선택지가 실질적인 결과(스탯 체크 성공/실패, 호감도, 정보/히든 보상, 즉각 전투 돌입)를 낳는다. */
(function () {
  'use strict';
  const G = globalThis.G;
  const ST = G.story, W = () => G.world, S = () => G.state;
  const TS = G.tiles.TS;
  const f = (k) => !!(S().flags && S().flags[k]);

  function findSpawnNear(m, bx, by, idx) {
    const baseTx = Math.floor(bx / TS), baseTy = Math.floor(by / TS);
    const pref = idx ? [[2, 0], [2, 1], [1, 2], [0, 2]] : [[-2, 0], [-2, 1], [-1, 2], [0, -2]];
    for (const [dx, dy] of pref) {
      const tx = baseTx + dx, ty = baseTy + dy;
      if (m && m.inb(tx, ty) && !m.blocked(tx, ty)) return [tx * TS + 8, ty * TS + 12];
    }
    for (let rad = 1; rad <= 5; rad++) {
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
        const tx = baseTx + dx, ty = baseTy + dy;
        if (m && m.inb(tx, ty) && !m.blocked(tx, ty)) return [tx * TS + 8, ty * TS + 12];
      }
    }
    return [bx + (idx ? 24 : -24), by + 8];
  }
  function spawnAmbush(c, kind, count, x, y, onWin) {
    const Wd = W(), m = Wd.map;
    const anchor = Wd.player || { x: x * TS + 8, y: y * TS + 12 };
    const alive = [];
    for (let i = 0; i < count; i++) {
      const [sx, sy] = findSpawnNear(m, anchor.x, anchor.y, i);
      const e = G.foes && G.foes.T[kind]
        ? G.foes.spawn(kind, sx, sy, { noLv: false })
        : null;
      if (e) {
        e.name = '매복 ' + (e.name || '적');
        alive.push(e);
        const od = e.onDie;
        e.onDie = function (info) {
          if (od) od.call(this, info);
          if (alive.every((fo) => fo.dead)) {
            if (onWin) onWin();
          }
        };
      }
    }
    if (!alive.length && onWin) onWin();
    void c;
  }

  const ENC_LOC = {
    g_cart: ['green', -4, -3],
    g_bandit: ['green', 9, 2],
    g_duelist: ['duel_green', 4, 6],
    r_anvil: ['red', -4, 3],
    b_smuggler: ['blue', 6, 4],
    y_oracle: ['yellow', -5, 4],
    p_archivist: ['purple', 4, 3],
    rb_acrobat: ['rainbow', -4, 5],
    w_scout: ['white', -4, 3],
    gr_mech: ['gray', 4, 2],
    bk_broker: ['black', -4, 3],
    cf_valve: ['colorful', 3, 2],
  };
  function addEnc(id, opt) {
    const loc = ENC_LOC[id] || ['green', 0, 0];
    const reg = loc[0] === 'duel_green' ? 'green' : loc[0];
    const eid = 'enc_' + id;
    ST.person('world', {
      id: eid,
      name: opt.name,
      folk: opt.folk || 'merchant',
      x: opt.x, y: opt.y,
      when: () => !f('enc_done:' + id) && (!opt.cond || opt.cond()),
      if: () => !f('enc_done:' + id) && (!opt.cond || opt.cond()),
      look: opt.look || null,
      talk: async (c) => {
        if (f('enc_done:' + id)) return;
        await opt.run(c, () => { S().flags['enc_done:' + id] = true; });
      },
    });
    if (G.dungeonOverhaul && G.dungeonOverhaul.regWorldPlacement) {
      G.dungeonOverhaul.regWorldPlacement(eid, reg, loc[1], loc[2]);
    }
  }

  // 1) 그린 마을 외곽 — 무너진 수레 앞 행상인
  addEnc('g_cart', {
    name: '발 구르는 행상 토비',
    folk: 'merchant',
    x: 20, y: 20,
    run: async (c, done) => {
      await c.say('enc_g_cart', '어이쿠, 바퀴 축이 부러지는 바람에 짐이 길바닥에 쏟아졌군. 해 지기 전에 읍내 장터까지 가야 하는데 난감하네.', { face: 'sad' });
      const k = await c.choice('행상인 토비를 어떻게 도울까?', [
        { t: '수레를 번쩍 들어 바로 세운다', check: { stat: 'str', req: 4 }, sub: '성공: 골드 220 · 호감도 상승' },
        { t: '부러진 바퀴 축을 손수 고쳐 준다', check: { stat: 'dex', req: 4 }, sub: '성공: 연막탄 + 화염 연마유 획득' },
        { t: '바쁜 척하며 지나친다', sub: '보상 없음 · 토비가 서운해한다' },
      ], { who: 'enc_g_cart' });
      if (k === 0) {
        if (c.statCheck('str', 4)) {
          done(); c.sfx('good'); S().gold = (S().gold || 0) + 220; c.bond('evelyn', 1);
          await c.say('enc_g_cart', '어깨 힘이 보통이 아니구먼. 덕분에 짐을 건졌네. 약소하지만 사례야. 에벨린 할머니께도 안부 전하겠네.', { face: 'happy' });
          G.ui.toast('행상인 구조 성공! 골드 +220 · 에벨린 호감도 +1', 'gold');
        } else {
          await c.say('enc_g_cart', '조심하게, 혼자 들기엔 무거울 걸세. 괜히 허리 상하지 말고 힘을 좀 더 기르게.', { face: 'shock' });
        }
      } else if (k === 1) {
        if (c.statCheck('dex', 4)) {
          done(); c.sfx('good'); c.give('tc_smoke', 1); c.give('tc_oil_fire', 1);
          await c.say('enc_g_cart', '손끝이 참 야무지군. 삐걱이던 축이 단번에 잡혔어. 여기, 길에서 쓸 만한 물건 두 가지 챙겨 주겠네.', { face: 'smile' });
          G.ui.toast('수레 수리 성공! 연막탄 · 화염 연마유 획득!', 'gold');
        } else {
          await c.say('enc_g_cart', '거기 쐐기는 건드리면 안 돼… 솜씨를 좀 더 익힌 뒤에 손대는 편이 낫겠네.', { face: 'sad' });
        }
      } else {
        await c.say('enc_g_cart', '그래, 다들 제 갈 길이 바쁘지. 혼자서라도 천천히 굴려 보겠네.', { face: 'angry' });
      }
    },
  });

  // 2) 그린 — 낯선 약탈자 (전투 돌입 분기)
  addEnc('g_bandit', {
    name: '능글맞은 약탈자',
    folk: 'thief',
    x: 34, y: 18,
    run: async (c, done) => {
      await c.say('enc_g_bandit', '잠깐, 이 고갯길을 그냥 지나가긴 어렵겠지. 200골드만 놓고 가면 피 볼 일은 없을 거다.', { face: 'smirk' });
      const k = await c.choice('약탈자가 길을 가로막았다.', [
        { t: '칼자루를 쥐며 기선으로 찍어 누른다', check: { stat: 'str', req: 5 }, sub: '성공: 무혈 퇴각 · 150골드 역징수' },
        { t: '거짓 경비대 순찰 정보를 흘린다', check: { stat: 'int', req: 4 }, sub: '성공: 속여 넘기고 전술 소모품 획득' },
        { t: '협상은 없다 — 검을 뽑아 든다', sub: '[r]즉각 전투 돌입![/] 승리 시 보상 + 연막탄' },
      ], { who: 'enc_g_bandit' });
      if (k === 0 && c.statCheck('str', 5)) {
        done(); c.sfx('good'); S().gold = (S().gold || 0) + 150;
        await c.say('enc_g_bandit', '…칼자루 잡는 손이 보통내기가 아니군. 오늘 운이 사나웠다 치지. 이건 길값 대신 두고 가마.', { face: 'shock' });
        G.ui.toast('기선 제압 성공! 골드 +150 획득', 'gold');
      } else if (k === 1 && c.statCheck('int', 4)) {
        done(); c.sfx('good'); c.give('tc_dash_tonic', 1);
        await c.say('enc_g_bandit', '뭐, 기사단 순찰대가 벌써 능선 너머라고? …빌어먹을, 판이 꼬였군. 먼저 뜬다.', { face: 'shock' });
        G.ui.toast('계책 성공! 약탈자가 떨어뜨린 질주 비약 획득', 'gold');
      } else {
        done(); c.sfx('growl');
        await c.say('enc_g_bandit', '…검 뽑는 눈빛을 보니 말로 끝낼 판이 아니군. 좋아, 제 발로 돌아갈 수 있을지 보자.', { face: 'angry' });
        spawnAmbush(c, 'bandit', 2, 0, 0, () => {
          S().gold = (S().gold || 0) + 260;
          G.st.give(S(), 'tc_smoke', 1);
          G.ui && G.ui.toast('매복 격파! 골드 +260 · 연막탄 획득!', 'gold');
        });
      }
    },
  });

  // 3) 레드 — 화덕 앞 수습 대장장이의 모루 시험
  addEnc('r_anvil', {
    name: '땀범벅 대장장이 코로',
    folk: 'miner',
    x: 24, y: 40,
    run: async (c, done) => {
      await c.say('enc_r_anvil', '볼칸 스승님 주무시는 틈에 합금을 한 번 더 쳐 보려는데, 혼자선 집게와 망치를 겸하기 버겁네. 잠깐 거들어 줄 수 있겠나?', { face: 'happy' });
      const k = await c.choice('벌겋게 달궈진 모루 앞에서.', [
        { t: '열기를 맨몸으로 버티며 집게를 붙든다', check: { stat: 'vit', req: 6 }, sub: '성공: 화염 연마유 2개 · 볼칸 호감도' },
        { t: '망치 박자에 맞춰 숨도 안 쉬고 내려친다', check: { stat: 'sta', req: 6 }, sub: '성공: 골드 380 · 전장의 뿔피리' },
        { t: '위험할 것 같아 거절한다', sub: '보상 없음' },
      ], { who: 'enc_r_anvil' });
      if (k === 0 && c.statCheck('vit', 6)) {
        done(); c.sfx('good'); c.give('tc_oil_fire', 2); c.bond('volkan', 1);
        await c.say('enc_r_anvil', '화로 열기를 눈 하나 깜짝 않고 버티다니, 대장장이 체질이군. 갓 짜낸 화염 연마유 두 병 챙겨 가.', { face: 'happy' });
        G.ui.toast('모루 시험 통과! 화염 연마유 ×2 · 볼칸 호감도 +1', 'gold');
      } else if (k === 1 && c.statCheck('sta', 6)) {
        done(); c.sfx('good'); S().gold = (S().gold || 0) + 380; c.give('tc_warhorn', 1);
        await c.say('enc_r_anvil', '쇠 울림이 맑게 갈라졌어. 스승님께도 들려드리고 싶은 박자군. 이건 품삯이다.', { face: 'happy' });
        G.ui.toast('호흡 완벽! 골드 +380 · 전장의 뿔피리 획득', 'gold');
      } else if (k === 2) {
        await c.say('enc_r_anvil', '괜찮아, 함부로 손대다 데일 수도 있는 물건이니.', { face: 'normal' });
      } else {
        await c.say('enc_r_anvil', '아차, 손목이 먼저 꺾였군. 숨을 더 길게 고르고 다시 와 봐.', { face: 'shock' });
      }
    },
  });

  // 4) 블루 — 밀수꾼의 은밀한 제안
  addEnc('b_smuggler', {
    name: '수상한 뱃사공 벤',
    folk: 'sailor',
    x: 68, y: 42,
    run: async (c, done) => {
      await c.say('enc_b_smuggler', '파도 소리에 묻히게 낮춰 말해. 세관 눈을 피해 건져 올린 물건이 있는데… 시세보다 싸게 넘겨주지.', { face: 'smirk' });
      const k = await c.choice('밀수꾼 벤의 속삭임.', [
        { t: '내역 속임수를 꿰뚫어 보고 진짜를 요구한다', check: { stat: 'dex', req: 8 }, sub: '성공: 진실의 두루마리 · 420골드' },
        { t: '눈 감고 거래에 응한다', sub: '밤 성향 +1 · 서리 연마유 획득' },
        { t: '밀수품은 항구 질서를 해친다. 여기서 넘겨라.', sub: '[r]즉각 전투 돌입![/] 질서 성향 +1' },
      ], { who: 'enc_b_smuggler' });
      if (k === 0 && c.statCheck('dex', 8)) {
        done(); c.sfx('good'); c.give('tc_scroll_reveal', 1); S().gold = (S().gold || 0) + 420;
        await c.say('enc_b_smuggler', '…눈썰미가 매섭군. 밑바닥 물건까지 짚어 낼 줄이야. 알았다, 진품과 입막음 값이다.', { face: 'shock' });
        G.ui.toast('간파 성공! 진실의 두루마리 · 골드 +420', 'gold');
      } else if (k === 1) {
        done(); S().route.night = (S().route.night || 0) + 1; c.give('tc_oil_ice', 1);
        await c.say('enc_b_smuggler', '말귀가 빠르군. 항구 밑바닥에서 건져 올린 서리 연마유다.', { face: 'smile' });
        G.ui.toast('어둠의 거래 완료 — 밤 성향 +1 · 서리 연마유 획득', '');
      } else {
        done(); S().route.order = (S().route.order || 0) + 1; c.sfx('growl');
        await c.say('enc_b_smuggler', '밀고자였나. 바다로 떠내려 보내기 전에 짐부터 치워야겠군.', { face: 'angry' });
        spawnAmbush(c, 'crab', 2, 68, 42, () => {
          S().gold = (S().gold || 0) + 450;
          G.ui && G.ui.toast('밀수꾼 일당 제압! 질서 성향 +1 · 골드 +450', 'gold');
        });
      }
    },
  });

  // 5) 옐로 — 모래 점술사 아미나
  addEnc('y_oracle', {
    name: '모래 점술사 아미나',
    folk: 'merchant',
    x: 46, y: 74,
    run: async (c, done) => {
      await c.say('enc_y_oracle', '모래가 속삭이는군. 네 발걸음 끝에 두 개의 그림자가 겹쳐 있어. 값을 치르면 앞날을 펼쳐 주지.', { face: 'smile' });
      const k = await c.choice('점술사의 모래 접시 앞에서.', [
        { t: '모래 배열의 속임수 원리를 분석한다', check: { stat: 'int', req: 8 }, sub: '성공: 뇌전 연마유 · 500골드' },
        { t: '복채 100골드를 내고 운세를 점친다', sub: '3분간 공격 +20% 버프' },
        { t: '미신엔 관심 없다며 돌아선다', sub: '보상 없음' },
      ], { who: 'enc_y_oracle' });
      if (k === 0 && c.statCheck('int', 8)) {
        done(); c.sfx('good'); c.give('tc_oil_bolt', 1); S().gold = (S().gold || 0) + 500;
        await c.say('enc_y_oracle', '…사철 가루의 눈속임을 단번에 짚어 내다니. 오래간만에 재밌는 손님이군. 연구비 삼아 이 뇌전 연마유를 받아 두어라.', { face: 'shock' });
        G.ui.toast('트릭 간파! 뇌전 연마유 · 골드 +500', 'gold');
      } else if (k === 1) {
        if ((S().gold || 0) < 100) { await c.say('enc_y_oracle', '복채 100골드가 모자라는군. 빈손으론 모래도 입을 닫아.', { face: 'normal' }); return; }
        done(); S().gold -= 100; S().buffs.push({ atk: 1.2, until: S().t + 180, col: '#ffe066' }); c.sfx('magic');
        await c.say('enc_y_oracle', '오늘 네 검엔 바람이 실릴 거야. 망설이지 말고 베어라!', { face: 'happy' });
        G.ui.toast('황금 모래의 축복 — 3분간 공격 +20%', 'gold');
      } else {
        await c.say('enc_y_oracle', '흥, 스스로 길을 쓰는 자로군. 잘 가라.', { face: 'normal' });
      }
    },
  });

  // 6) 퍼플 — 봉인 서고지기
  addEnc('p_archivist', {
    name: '졸고 있는 서고지기 린',
    folk: 'student',
    x: 24, y: 74,
    run: async (c, done) => {
      await c.say('enc_p_archivist', '아, 함… 봉인 석판이 자꾸 웅웅거려서 한숨도 못 잤어. 룬 배열을 읽는 법 아는 사람 없어?', { face: 'sad' });
      const k = await c.choice('보랏빛 봉인 석판 앞에서.', [
        { t: '고대 룬 문자를 즉석에서 해독한다', check: { stat: 'int', req: 10 }, sub: '성공: 스킬 각성석 +1!' },
        { t: '걸쇠 구조를 살펴 조용히 연다', check: { stat: 'dex', req: 10 }, sub: '성공: 진실의 두루마리 + 600골드' },
        { t: '억지로 뜯어낸다', sub: '[r]즉각 경비 몬스터 전투![/]' },
      ], { who: 'enc_p_archivist' });
      if (k === 0 && c.statCheck('int', 10)) {
        done(); c.sfx('levelup'); c.give('skill_shard', 1);
        await c.say('enc_p_archivist', '…교수진도 석 달을 매달린 배열인데, 그 자리에서 풀어내다니. 안에 잠들어 있던 「스킬 각성석」이다. 이제야 좀 쉴 수 있겠군.', { face: 'happy' });
        G.ui.toast('룬 해독 성공! 스킬 각성석 +1 획득!', 'gold');
      } else if (k === 1 && c.statCheck('dex', 10)) {
        done(); c.sfx('good'); c.give('tc_scroll_reveal', 1); S().gold = (S().gold || 0) + 600;
        await c.say('enc_p_archivist', '기척도 없이 빗장을 풀었네. 도서관 금서고 열쇠도 맡기기 불안한 솜씨군.', { face: 'shock' });
        G.ui.toast('봉인 해제 성공! 진실의 두루마리 · 골드 +600', 'gold');
      } else {
        done(); c.sfx('growl');
        await c.say('enc_p_archivist', '…결국 경고진이 터졌군. 봉인 경비체가 깨어났으니 수습은 네 몫이다.', { face: 'shock' });
        spawnAmbush(c, 'golem', 1, 24, 74, () => {
          G.st.give(S(), 'skill_shard', 1);
          G.ui && G.ui.toast('경비체 격파! 스킬 각성석 +1 획득!', 'gold');
        });
      }
    },
  });

  // 7) 무지개 섬 — 하늘곡예단 줄타기 내기
  addEnc('rb_acrobat', {
    name: '곡예단장 피피',
    folk: 'clown',
    x: 56, y: 100,
    run: async (c, done) => {
      await c.say('enc_rb_acrobat', '자, 신사 숙녀 여러분! 외줄 위를 단숨에 건널 용기 있는 도전자 계십니까?', { face: 'happy' });
      const k = await c.choice('구름 위 외줄 내기.', [
        { t: '호흡을 고르며 단숨에 질주해 건넌다', check: { stat: 'sta', req: 10 }, sub: '성공: 질주 비약 · 650골드' },
        { t: '공중제비 후 표적을 정확히 맞힌다', check: { stat: 'dex', req: 10 }, sub: '성공: 골드 800 · 전장의 뿔피리' },
        { t: '박수만 치고 물러난다', sub: '보상 없음' },
      ], { who: 'enc_rb_acrobat' });
      if (k === 0 && c.statCheck('sta', 10)) {
        done(); c.sfx('good'); c.give('tc_dash_tonic', 1); S().gold = (S().gold || 0) + 650;
        await c.say('enc_rb_acrobat', '흔들리는 줄 위를 평지처럼 밟아 넘기다니. 구경하던 단원들까지 숨을 죽였소.', { face: 'happy' });
        G.ui.toast('외줄 질주 대성공! 질주 비약 · 골드 +650', 'gold');
      } else if (k === 1 && c.statCheck('dex', 10)) {
        done(); c.sfx('good'); c.give('tc_warhorn', 1); S().gold = (S().gold || 0) + 800;
        await c.say('enc_rb_acrobat', '바람결을 그대로 꿰뚫는 시위로군! 우리 단원들 숨소리마저 멎었소. 자, 약속한 흥행 상금이오.', { face: 'happy' });
        G.ui.toast('공중 묘기 성공! 전장의 뿔피리 · 골드 +800', 'gold');
      } else if (k === 2) {
        await c.say('enc_rb_acrobat', '하하, 구경하는 것도 축제지!', { face: 'smile' });
      } else {
        await c.say('enc_rb_acrobat', '아이코, 아깝다! 한 번 더 몸 풀고 도전해 봐!', { face: 'normal' });
      }
    },
  });

  // 8) 화이트 — 눈보라 속 정찰병 구조
  addEnc('w_scout', {
    name: '얼어붙은 정찰병',
    folk: 'knight',
    x: 24, y: 112,
    run: async (c, done) => {
      await c.say('enc_w_scout', '으윽… 발가락 감각이 없어. 본대까지 한참 남았는데…', { face: 'cry' });
      const k = await c.choice('쓰러진 기사단 정찰병을 발견했다.', [
        { t: '눈보라를 맞으며 끝까지 업고 데려다 준다', check: { stat: 'vit', req: 12 }, sub: '성공: 질서 성향 +1 · 황금 영약 + 700골드' },
        { t: '체온을 나눈 뒤 따뜻한 약초를 건넨다', sub: '질서 성향 +1 · 호감도 상승' },
        { t: '보급 물자만 슬쩍 챙겨 떠난다', sub: '밤 성향 +1 · 심연 흔적 +1' },
      ], { who: 'enc_w_scout' });
      if (k === 0 && c.statCheck('vit', 12)) {
        done(); S().route.order = (S().route.order || 0) + 1; c.give('potion_max', 1); S().gold = (S().gold || 0) + 700; c.bond('cassian', 1);
        await c.say('enc_w_scout', '…이 칼바람을 뚫고 나를 업어 오다니, 지칠 줄 모르는 심장이군. 빚을 크게 졌소. 내 비상용 황금 영약을 받아 주시오.', { face: 'happy' });
        G.ui.toast('정찰병 구조 성공! 황금 영약 · 골드 +700 · 카시안 호감도 +1', 'gold');
      } else if (k === 1) {
        done(); S().route.order = (S().route.order || 0) + 1; c.bond('cassian', 1);
        await c.say('enc_w_scout', '고마워… 살았다. 기사단에 네 이름을 꼭 전해 둘게.', { face: 'smile' });
        G.ui.toast('따뜻한 구조 — 질서 성향 +1 · 카시안 호감도 +1', 'good');
      } else {
        done(); S().route.night = (S().route.night || 0) + 1; S().gold = (S().gold || 0) + 450;
        await c.say('enc_w_scout', '잠깐… 그걸 가져가면 나는……!', { face: 'shock' });
        G.ui.toast('비정한 선택 — 골드 +450 · 밤 성향 +1', 'bad');
      }
    },
  });

  // 9) 그레이 — 폭주한 고철 경비병
  addEnc('gr_mech', {
    name: '다급한 정비공 릭',
    folk: 'mech',
    x: 54, y: 126,
    run: async (c, done) => {
      await c.say('enc_gr_mech', '큰일 났어! 경비 로봇 회로가 꼬여서 닥치는 대로 부수려 들어! 누가 좀 멈춰 줘!', { face: 'shock' });
      const k = await c.choice('폭주 직전의 고철 경비병 앞에서.', [
        { t: '비상 차단 암호를 계산해 입력한다', check: { stat: 'int', req: 12 }, sub: '성공: 무혈 정지 · 스킬 각성석 +1' },
        { t: '강철 빗장을 힘으로 비틀어 멈춘다', check: { stat: 'str', req: 12 }, sub: '성공: 가시 덫 키트 · 골드 900' },
        { t: '정면으로 부숴 버린다!', sub: '[r]즉각 전투 돌입![/]' },
      ], { who: 'enc_gr_mech' });
      if (k === 0 && c.statCheck('int', 12)) {
        done(); c.sfx('levelup'); c.give('skill_shard', 1);
        await c.say('enc_gr_mech', '동력음이 한결 가라앉았군. 엉킨 회로를 한 번에 읽어 내다니… 이건 예비 코어에서 꺼낸 각성석이야. 가져가.', { face: 'happy' });
        G.ui.toast('회로 차단 성공! 스킬 각성석 +1 획득!', 'gold');
      } else if (k === 1 && c.statCheck('str', 12)) {
        done(); c.sfx('good'); c.give('tc_caltrops', 2); S().gold = (S().gold || 0) + 900;
        await c.say('enc_gr_mech', '강철 빗장을 힘으로 꺾어 멈추다니… 내 공방 십 년 역사에 처음 보는 완력이군. 수리비 굳었으니 챙겨 가시오.', { face: 'shock' });
        G.ui.toast('강제 정지 성공! 가시 덫 키트 ×2 · 골드 +900', 'gold');
      } else {
        done(); c.sfx('growl');
        spawnAmbush(c, 'golem', 1, 54, 126, () => {
          S().gold = (S().gold || 0) + 1000;
          G.ui && G.ui.toast('폭주 경비병 제압! 골드 +1000 획득!', 'gold');
        });
      }
    },
  });

  // 10) 블랙 — 밤의 골목 정보 브로커
  addEnc('bk_broker', {
    name: '가면 쓴 정보상 실크',
    folk: 'nightm',
    x: 84, y: 126,
    run: async (c, done) => {
      await c.say('enc_bk_broker', '이 어둠 속에선 공짜 정보란 없어. 밀서를 사고 싶다면 대가를 내놓아라.', { face: 'smirk' });
      const k = await c.choice('정보상 실크와의 신경전.', [
        { t: '눈을 속이고 주머니 속 밀서를 슬쩍 뺀다', check: { stat: 'dex', req: 14 }, sub: '성공: 스킬 각성석 +1 · 밤 호감도' },
        { t: '500골드로 기밀 정보를 정식 매수한다', sub: '진실의 두루마리 2개 · 뇌전 연마유' },
        { t: '칼끝을 겨눠 협박한다', sub: '[r]즉각 암살자 전투 돌입![/]' },
      ], { who: 'enc_bk_broker' });
      if (k === 0 && c.statCheck('dex', 14)) {
        done(); c.sfx('good'); c.give('skill_shard', 1); c.bond('midnight', 1);
        await c.say('enc_bk_broker', '내 소매에서 기척 없이 밀서를 꺼내 가다니. 오늘 밤 거리에 이름을 하나 더 새겨 둬야겠군. 전리품으로 챙겨 가라.', { face: 'smile' });
        G.ui.toast('대담한 소매치기 성공! 스킬 각성석 +1 · 미드나잇 호감도 +1', 'gold');
      } else if (k === 1) {
        if ((S().gold || 0) < 500) { await c.say('enc_bk_broker', '돈도 없이 밤거리에 나오다니. 500골드는 가져와라.', { face: 'normal' }); return; }
        done(); S().gold -= 500; c.give('tc_scroll_reveal', 2); c.give('tc_oil_bolt', 1);
        await c.say('enc_bk_broker', '깔끔한 거래군. 유용하게 써라.', { face: 'smile' });
        G.ui.toast('거래 성립! 진실의 두루마리 ×2 · 뇌전 연마유', 'gold');
      } else {
        done(); c.sfx('growl');
        spawnAmbush(c, 'wraith', 2, 84, 126, () => {
          S().gold = (S().gold || 0) + 1200;
          G.st.give(S(), 'tc_smoke', 2);
          G.ui && G.ui.toast('암살자 격퇴! 골드 +1200 · 연막탄 ×2', 'gold');
        });
      }
    },
  });

  // 11) 알록달록 곶 — 폭주 발명품 밸브 차단
  addEnc('cf_valve', {
    name: '폭주한 발명가 핑',
    folk: 'inventor',
    x: 112, y: 126,
    run: async (c, done) => {
      await c.say('enc_cf_valve', '폭발 10초 전! 압력 밸브 세 개를 동시에 잠가야 하는데 다리가 하나 모자라!', { face: 'shock' });
      const k = await c.choice('치솟는 증기 밸브 앞에서.', [
        { t: '초고속 대쉬로 세 밸브를 연달아 잠근다', check: { stat: 'sta', req: 14 }, sub: '성공: 질풍의 발목 고리 + 1000골드' },
        { t: '압력 공식을 역산해 주 밸브 하나만 꺾는다', check: { stat: 'int', req: 14 }, sub: '성공: 스킬 각성석 +1 · 황금 영약' },
        { t: '냅다 멀리 도망친다', sub: '폭발 소동 후 무사' },
      ], { who: 'enc_cf_valve' });
      if (k === 0 && c.statCheck('sta', 14)) {
        done(); c.sfx('levelup'); c.give('ac_dash_gale', 1); S().gold = (S().gold || 0) + 1000;
        await c.say('enc_cf_valve', '보이지도 않을 속도로 세 밸브를 다 틀어막았군. 덕분에 공방 지붕은 건졌어. 감사의 뜻으로 이 발목 고리를 주지.', { face: 'happy' });
        G.ui.toast('완벽 차단! [질풍의 발목 고리] · 골드 +1000!', 'gold');
      } else if (k === 1 && c.statCheck('int', 14)) {
        done(); c.sfx('levelup'); c.give('skill_shard', 1); c.give('potion_max', 1);
        await c.say('enc_cf_valve', '역류 경로를 한눈에 짚어 내다니, 볼트 영감 못지않은 셈이군. 이건 내 비장의 연구물이다.', { face: 'happy' });
        G.ui.toast('역산 대성공! 스킬 각성석 +1 · 황금 영약!', 'gold');
      } else {
        done(); c.sfx('explode'); W().shake(4, 0.3);
        await c.say('enc_cf_valve', '…머리카락이 반쯤 그을렸군. 그래도 팔다리는 성하니 실패 기록에 한 줄 보태면 그만이지.', { face: 'sad' });
      }
    },
  });

  // 12) 그린 마을 동쪽 다리 — 수수께끼의 검객 결투
  addEnc('g_duelist', {
    name: '떠돌이 검객 세이렌',
    folk: 'knight',
    x: 28, y: 22,
    run: async (c, done) => {
      await c.say('enc_g_duelist', '검은 입이 아니라 끝으로 말하는 법. 네가 소문의 「시작의 검」 주인이냐?', { face: 'normal' });
      const k = await c.choice('떠돌이 검객의 도발.', [
        { t: '날카로운 안목으로 약점 호흡을 먼저 짚는다', check: { stat: 'dex', req: 6 }, sub: '성공: 인정받고 비전서 힌트 · 300골드' },
        { t: '압도적인 투기로 맞선다', check: { stat: 'str', req: 6 }, sub: '성공: 전장의 뿔피리 · 호감도 상승' },
        { t: '기꺼이 한 수 겨룬다!', sub: '[r]즉각 실전 겨루기![/]' },
      ], { who: 'enc_g_duelist' });
      if (k === 0 && c.statCheck('dex', 6)) {
        done(); c.sfx('good'); S().gold = (S().gold || 0) + 300; c.give('tc_oil_bolt', 1);
        await c.say('enc_g_duelist', '…내 호흡의 갈라진 틈을 단번에 읽어 냈군. 무디지 않은 눈이다. 오늘 겨루기는 거두지.', { face: 'smile' });
        G.ui.toast('검객의 인정! 골드 +300 · 뇌전 연마유 획득', 'gold');
      } else if (k === 1 && c.statCheck('str', 6)) {
        done(); c.sfx('good'); c.give('tc_warhorn', 1);
        await c.say('enc_g_duelist', '받치는 힘이 단단하군. 전장에서 등을 맡겨도 손해 볼 검이 아니야. 이 뿔피리를 받아 두어라.', { face: 'smile' });
        G.ui.toast('투기 승부 승리! 전장의 뿔피리 획득', 'gold');
      } else {
        done(); c.sfx('growl');
        spawnAmbush(c, 'skel', 2, 28, 22, () => {
          S().gold = (S().gold || 0) + 350;
          G.st.give(S(), 'tc_dash_tonic', 1);
          G.ui && G.ui.toast('겨루기 승리! 골드 +350 · 질주 비약 획득', 'gold');
        });
      }
    },
  });

  G.dialogueOverhaul = { version: 'p2', count: 12 };
})();

