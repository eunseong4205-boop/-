/* 12개 마을 고유 특색 상호작용 오브젝트(12종) + 야외 돌발 사건 & 인터랙션(14종)
   1. 마을별 고유 오브젝트 12개:
      green(보리 방앗간 시식) · red(용광로 불꽃 축복) · blue(항구 등대 종) · yellow(바자르 향신료 흥정)
      purple(라벤더 약초 향로) · rainbow(소원 분수 동전) · white(온천 족욕 쉼터) · gray(증기 시계탑 태엽)
      black(달빛 점성대) · colorful(발명품 시연기) · mist(등불 배 띄우기) · amber(단풍 메아리 종)
   2. 야외 인터랙션 & 돌발 사건 14종 (전원 !m.blocked · 지역 일치 · 비겹침 자동 스냅):
      고대 화로 제단(4곳) · 잊힌 종루/해시계(4곳) · 유랑 상단 구출 돌발 전투(3곳) · 희귀 채집 포인트(3곳)
   3. 마을 진행도(s.ch · 던전 클리어 수) 상태 조회 및 버프 연동(townCombo · nightAtk) */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, TL = G.tiles, OB = G.objs, PR = G.props, E = G.ent;
  const T = TL.T, TS = TL.TS;
  const OW = G.ow, ST = G.story;
  const S = () => G.state;
  const f = (k) => !!(S() && S().flags && S().flags[k]);
  const px = (tx) => tx * TS + 8, py = (ty) => ty * TS + 12;
  const DAYLEN = 720;
  const today = () => Math.floor((((S() && S().t) || 0) + DAYLEN * 0.3) / DAYLEN);
  const sfx = (k) => G.audio && G.audio.sfx(k);

  const BAD_GROUND = new Set([T.CLIFF, T.STAIRS, T.WATER, T.DEEP, T.LAVA, T.CLOUD, T.BRIDGE, T.WALL, T.VOID, T.PIT]);
  const STORY_DUNS = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd11'];

  function safeItem(preferred, fallback) {
    const IT = G.data && G.data.ITEMS;
    if (!IT) return preferred;
    if (IT[preferred]) return preferred;
    if (fallback && IT[fallback]) return fallback;
    return 'potion_r';
  }
  function itemName(id) {
    return (G.data && G.data.ITEMS && G.data.ITEMS[id] && G.data.ITEMS[id].name) || id;
  }
  function pushBuff(tag, spec) {
    const s = S();
    if (!s) return;
    s.buffs = (s.buffs || []).filter((b) => b.until > s.t && b.tag !== tag);
    s.buffs.push(Object.assign({ tag }, spec));
  }
  function revealFog(m, tx, ty, rx, ry) {
    if (!m || !S()) return;
    const st = S(), FC = 8, cols = Math.ceil(m.w / FC), rows = Math.ceil(m.h / FC);
    let fs = st.flags['fog:world'];
    if (!fs || fs.length !== cols * rows) fs = '0'.repeat(cols * rows);
    const arr = fs.split('');
    const fx = Math.floor(tx / FC), fy = Math.floor(ty / FC);
    for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
      const xx = fx + dx, yy = fy + dy;
      if (xx >= 0 && yy >= 0 && xx < cols && yy < rows && (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
        arr[yy * cols + xx] = '1';
      }
    }
    st.flags['fog:world'] = arr.join('');
    m.fogDirty = true;
  }
  function isNightOrDungeon() {
    const m = G.world && G.world.map;
    if (m && m.dungeon) return true;
    return !!(ST && ST.nightFactor && ST.nightFactor() > 0.45);
  }
  function validFoeKey(k) {
    return (G.foes && G.foes.T && G.foes.T[k]) ? k : 'slime';
  }
  function clearedDungeons(s) {
    const fl = (s && s.flags) || {};
    return STORY_DUNS.filter((d) => !!fl[d + ':boss']).length;
  }
  function chNumber(s) {
    if (!s || !s.ch) return 1;
    const m = String(s.ch).match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 1;
  }
  function checkTownMood(s) {
    const st = s || S();
    const clears = clearedDungeons(st);
    const ch = chNumber(st);
    const regDun = { green: 'd1', red: 'd2', blue: 'd3', yellow: 'd4', purple: 'd5', rainbow: 'd6', white: 'd7', gray: 'd8', black: 'd9', colorful: 'd11', mist: 'hl_mist', amber: 'hl_amber' };
    const out = {};
    for (const [reg, did] of Object.entries(regDun)) {
      const localClear = !!(st && st.flags && st.flags[did + ':boss']);
      let stage = 0;
      if (localClear && (ch >= 8 || clears >= 6)) stage = 3;
      else if (localClear || clears >= 3 || ch >= 5) stage = 2;
      else if (clears >= 1 || ch >= 2) stage = 1;
      out[reg] = {
        stage,
        localClear,
        label: ['일상', '등불 점등', '축제 깃줄', '황금 온기 축제'][stage],
      };
    }
    return out;
  }

  /* ── derive 확장: 마을 특색 버프(townCombo · nightAtk) 반영 ── */
  if (G.st && G.st.derive) {
    const prevDerive = G.st.derive;
    G.st.derive = function (s) {
      const d = prevDerive.apply(this, arguments);
      if (!s || !s.buffs || !s.buffs.length) return d;
      const now = s.t || 0;
      let comboMul = 1, nightMul = 1;
      for (const b of s.buffs) {
        if (!b || b.until <= now) continue;
        if (b.townCombo) comboMul *= b.townCombo;
        if (b.nightAtk) nightMul *= b.nightAtk;
      }
      if (comboMul > 1) {
        d.comboMul = (d.comboMul || 1) * comboMul;
        d.magMul = Math.round((d.magMul || 1) * (1 + (comboMul - 1) * 0.5) * 100) / 100;
      }
      if (nightMul > 1 && isNightOrDungeon()) {
        d.atk = Math.round(d.atk * nightMul * 10) / 10;
        if (d.bowAtk) d.bowAtk = Math.round(d.bowAtk * nightMul * 10) / 10;
        d.magMul = Math.round((d.magMul || 1) * (1 + (nightMul - 1) * 0.5) * 100) / 100;
      }
      return d;
    };
  }

  /* ───────── 1. 12개 마을 고유 특색 상호작용 오브젝트 ───────── */
  const TOWN_SPECIALS = [
    {
      id: 'ts_green_mill', reg: 'green', kind: 'mill', offX: 5, offY: -3, col: '#ffe27a',
      name: '보리 방앗간 시식대', verb: '갓 구운 보리빵을 맛본다',
      async run(c, sp) {
        const s = S(), d = G.st.derive(s), dk = 'ts:' + sp.id + ':day';
        await c.narr('돌절구가 천천히 돌며 구수한 보리 내음이 광장에 번진다.\n제빵사가 갓 구운 따끈한 보리빵 한 조각을 건넨다.');
        if (s.flags[dk] === today()) {
          s.hp = Math.min(d.hpMax, s.hp + Math.ceil(d.hpMax * 0.25));
          c.sfx('heal');
          await c.narr('[s]달콤한 부스러기를 한 입 더 얻었다. (소량 회복)[/]');
          return;
        }
        s.flags[dk] = today();
        s.hp = Math.min(d.hpMax, s.hp + Math.ceil(d.hpMax * 0.5));
        s.mp = Math.min(d.mpMax, s.mp + Math.ceil(d.mpMax * 0.25));
        pushBuff('ts_green_mill', { stamina: 1.35, until: s.t + 150, col: '#ffe27a' });
        c.sfx('heal');
        if (G.fx) G.fx.ring(px(sp.x), py(sp.y) - 6, '#ffe27a', 26, 0.5, 2);
        await c.say(null, '[y]보리 방앗간의 온기[/] — 체력 50% · MP 25% 회복 · 2분 30초간 기력 회복 +35%', { style: 'sys' });
      },
    },
    {
      id: 'ts_red_forge', reg: 'red', kind: 'brazier', offX: -5, offY: -3, col: '#ff7a3a',
      name: '용광로 불꽃 화로', verb: '용광로 불꽃에 칼날을 데운다',
      async run(c, sp) {
        const s = S();
        await c.narr('레드 대장장이들의 성화(聖火)가 타오르는 작은 화로.\n칼끝을 잠깐 가까이 대자 붉은 불씨가 강철 결을 따라 흐른다.');
        pushBuff('ts_red_atk', { atk: 1.2, until: s.t + 60, col: '#ff7a3a' });
        pushBuff('weapon_oil', { el: 'fire', until: s.t + 60, col: '#ff8a3a' });
        c.sfx('magic');
        if (G.fx) {
          G.fx.ring(px(sp.x), py(sp.y) - 8, '#ff7a3a', 30, 0.45, 2);
          G.fx.sparks(px(sp.x), py(sp.y) - 8, 12, '#ffb86a', 90);
        }
        await c.say(null, '[y]용광로 불꽃 축복[/] — 60초간 공격 +20% · 무기 화염 속성 부여!', { style: 'sys' });
      },
    },
    {
      id: 'ts_blue_bell', reg: 'blue', kind: 'bell', offX: 5, offY: 3, col: '#8ad8ff',
      name: '항구 등대 종', verb: '등대 종을 울린다',
      async run(c, sp) {
        const s = S(), m = G.world && G.world.map;
        await c.narr('푸른 소금기가 밴 놋쇠 종. 밧줄을 당기자 낮고 맑은 종소리가 먼 수평선까지 퍼져 나간다.');
        pushBuff('ts_blue_sea', { def: 0.85, until: s.t + 150, col: '#8ad8ff' });
        revealFog(m, sp.x, sp.y, 14, 11);
        c.sfx('secret');
        if (G.fx) G.fx.ring(px(sp.x), py(sp.y) - 10, '#8ad8ff', 42, 0.7, 2);
        await c.say(null, '[y]바다의 축복[/] — 2분 30초간 받는 피해 -15% · 블루 항구 일대 지도 시야 확보!', { style: 'sys' });
      },
    },
    {
      id: 'ts_yellow_spice', reg: 'yellow', kind: 'spice', offX: -5, offY: 3, col: '#ffd86a',
      name: '바자르 향신료 좌판', verb: '향신료 값을 흥정한다',
      async run(c, sp) {
        const s = S(), dk = 'ts:' + sp.id + ':day';
        const dex = (G.st.derive(s).stats && G.st.derive(s).stats.dex) || 0;
        await c.narr('사프란, 계피, 말린 무화과가 작은 그릇마다 산처럼 쌓여 있다.\n「오늘 좋은 향이 들어왔는데, 안목 한 번 보실까?」');
        if (s.flags[dk] === today()) {
          await c.narr('[s]오늘은 이미 흥정을 마쳤다. 내일 다시 오면 새 향신료가 들어온다.[/]');
          return;
        }
        const k = await c.choice('어떻게 흥정할까?', [
          '솜씨 좋게 시세를 짚는다 [솜씨 ' + dex + '/6]',
          '적당히 덤을 부탁한다',
          '향기만 맡고 물러난다',
        ]);
        if (k === 2) return;
        s.flags[dk] = today();
        if (k === 0 && dex >= 6) {
          const g = 90 + Math.floor(Math.random() * 60);
          const pid = safeItem('tc_oil_fire', 'potion_r');
          c.gold(g); c.give(pid, 1); c.sfx('coin');
          await c.say(null, '[y]명품 흥정 성공![/] ' + g + '골드와 ' + itemName(pid) + ' ×1을 얻었다.', { style: 'sys' });
        } else if (k === 0) {
          c.gold(35); c.give(safeItem('potion_r', 'food_corn'), 1); c.sfx('coin');
          await c.say(null, '눈썰미는 조금 아쉽지만 상인이 기분 좋게 [y]35골드 · 빨간 물약 ×1[/]을 챙겨 주었다.', { style: 'sys' });
        } else {
          c.give(safeItem('food_corn', 'potion_r'), 1); c.gold(25); c.sfx('coin');
          await c.say(null, '달콤한 향과 함께 [y]25골드 · 옥수수빵 ×1[/]을 얻었다.', { style: 'sys' });
        }
      },
    },
    {
      id: 'ts_purple_incense', reg: 'purple', kind: 'incense', offX: 5, offY: -2, col: '#d89aff',
      name: '라벤더 약초 향로', verb: '향로 연기를 들이마신다',
      async run(c, sp) {
        const s = S(), d = G.st.derive(s);
        await c.narr('보랏빛 말린 꽃잎이 타오르며 은은한 노을빛 연기가 피어오른다.\n호흡이 차분해지고 흩어졌던 주문 감각이 한곳에 모인다.');
        s.mp = d.mpMax;
        pushBuff('ts_purple_combo', { townCombo: 1.25, until: s.t + 150, col: '#d89aff' });
        c.sfx('fairy');
        if (G.fx) G.fx.ring(px(sp.x), py(sp.y) - 6, '#d89aff', 28, 0.6, 2);
        await c.say(null, '[y]라벤더 공명[/] — MP 전회복 · 2분 30초간 원소 연계 피해 +25% · 마법 감각 강화!', { style: 'sys' });
      },
    },
    {
      id: 'ts_rainbow_wish', reg: 'rainbow', kind: 'fountain', offX: -4, offY: 3, col: '#ffa8e0',
      name: '일곱 빛 소원 분수', verb: '소원 동전을 던진다',
      async run(c, sp) {
        const s = S(), dk = 'ts:' + sp.id + ':day';
        const hints = [
          '「레드 대장장이 볼칸은 조용한 날에 옛 칼자루 이야기를 가장 좋아한다.」',
          '「블루 항구 루체는 바람이 멎는 해질녘에 등대 너머를 오래 바라본다.」',
          '「퍼플 숲의 비올라는 차가운 거울보다 따뜻한 찻잔에 먼저 웃는다.」',
          '「화이트 성당 에델과 밤의 도시 미드나잇은 서로 말하지 않아도 같은 하늘을 지킨다.」',
          '「알록달록 곶 피로스 박사의 실패작에도 동료를 생각하는 마음이 숨어 있다.」',
          '「세린과 에벨린, 토리아가 모인 자리에선 가장 작은 약속도 빛이 된다.」',
        ];
        const firstFree = s.flags[dk] !== today();
        if (!firstFree) {
          const k = await c.choice('동전을 한 닢 더 던질까? (20골드)', ['던진다', '그만둔다']);
          if (k !== 0) return;
          if (s.gold < 20) { await c.narr('주머니에 남는 동전이 없다.'); return; }
          c.gold(-20);
        }
        s.flags[dk] = today();
        c.sfx('coin');
        const roll = Math.floor(Math.random() * 3);
        if (roll === 0) pushBuff('ts_rainbow_luck', { atk: 1.15, until: s.t + 180, col: '#ffa8e0' });
        else if (roll === 1) pushBuff('ts_rainbow_luck', { haste: 1.16, until: s.t + 180, col: '#9ad8ff' });
        else pushBuff('ts_rainbow_luck', { def: 0.85, stamina: 1.25, until: s.t + 180, col: '#ffe27a' });
        const bName = ['공격 +15%', '이동·대쉬 +16%', '받는 피해 -15% · 기력 +25%'][roll];
        if (G.fx) G.fx.ring(px(sp.x), py(sp.y) - 6, '#ffa8e0', 30, 0.55, 2);
        await c.narr('물결이 일곱 빛깔로 번졌다.\n[y]소원의 축복[/]: 3분간 ' + bName + '\n[s]인연의 속삭임: ' + hints[(today() + Math.floor(Math.random() * hints.length)) % hints.length] + '[/]');
      },
    },
    {
      id: 'ts_white_footbath', reg: 'white', kind: 'bath', offX: 5, offY: -3, col: '#c8ecff',
      name: '온천 족욕 쉼터', verb: '따뜻한 온천에 발을 담근다',
      async run(c, sp) {
        const s = S(), d = G.st.derive(s);
        await c.narr('눈발 속에서도 하얀 김이 뭉게뭉게 피어오르는 작은 석조 족욕탕.\n발목부터 따뜻한 온기가 전신으로 부드럽게 퍼진다.');
        s.hp = d.hpMax; s.mp = d.mpMax;
        if (G.world && G.world.player) G.world.player.stamina = d.stamMax;
        pushBuff('ts_white_warm', { warm: 1, def: 0.9, until: s.t + 240, col: '#c8ecff' });
        c.sfx('heal');
        if (G.fx) G.fx.ring(px(sp.x), py(sp.y) - 4, '#c8ecff', 28, 0.65, 2);
        await c.say(null, '[y]온천의 온기[/] — HP·MP·기력 전회복 · 4분간 혹한 저항 · 받는 피해 -10%', { style: 'sys' });
      },
    },
    {
      id: 'ts_gray_clock', reg: 'gray', kind: 'clock', offX: -5, offY: -3, col: '#ffc88a',
      name: '증기 시계탑 태엽대', verb: '태엽을 감아 증기를 올린다',
      async run(c, sp) {
        const s = S(), dk = 'ts:' + sp.id + ':day';
        await c.narr('녹슨 황동 태엽이 끼릭거리며 돌아가더니, 칙— 하고 따뜻한 증기가 뿜어져 나온다.\n발목에 감긴 톱니의 리듬이 몸을 한층 가볍게 밀어 준다.');
        pushBuff('ts_gray_haste', { haste: 1.2, stamina: 1.3, until: s.t + 150, col: '#ffc88a' });
        c.sfx('switch');
        let bonus = '';
        if (s.flags[dk] !== today()) {
          s.flags[dk] = today();
          const gid = safeItem('m_gear', 'm_ore');
          c.give(gid, 1);
          bonus = ' · ' + itemName(gid) + ' ×1';
        }
        if (G.fx) G.fx.sparks(px(sp.x), py(sp.y) - 8, 10, '#ffc88a', 70);
        await c.say(null, '[y]태엽 가속[/] — 2분 30초간 이동·대쉬 속도 +20% · 기력 +30%' + bonus, { style: 'sys' });
      },
    },
    {
      id: 'ts_black_astro', reg: 'black', kind: 'astro', offX: 5, offY: 3, col: '#d8c0ff',
      name: '달빛 점성대', verb: '밤하늘 성좌를 들여다본다',
      async run(c, sp) {
        const s = S();
        const verses = [
          '「천휘의 바늘은 위를 가리키나, 길을 잃은 자를 이끄는 것은 발밑의 등불이다.」',
          '「그믐이 가장 깊은 날에도 북동쪽 성좌는 작은 이름을 잊지 않는다.」',
          '「별빛은 세금을 받지 않는다. 다만 올려다볼 마음만을 원한다.」',
          '「그림자가 길수록 새벽은 가까이 와 있다.」',
        ];
        await c.narr('흑요석 원반 위에 은빛 천체의가 천천히 회전한다.\n' + verses[(today() + chNumber(s)) % verses.length]);
        pushBuff('ts_black_night', { nightAtk: 1.2, until: s.t + 240, col: '#d8c0ff' });
        c.sfx('magic');
        if (G.fx) G.fx.ring(px(sp.x), py(sp.y) - 10, '#d8c0ff', 32, 0.7, 2);
        await c.say(null, '[y]성좌의 가호[/] — 4분간 밤 · 던전 공격력 +20% (마법 배율도 상승!)', { style: 'sys' });
      },
    },
    {
      id: 'ts_colorful_gadget', reg: 'colorful', kind: 'gadget', offX: -4, offY: -3, col: '#ffbe6a',
      name: '발명품 시연기', verb: '수상한 스위치를 눌러 본다',
      async run(c, sp) {
        const s = S(), dk = 'ts:' + sp.id + ':day';
        await c.narr('「제412호 만능 시연기! 절대 안 터집니다 — 아마도!」\n철컥, 핑그르르— 알록달록한 불꽃이 사방으로 튀어 오른다!');
        c.sfx('crit');
        if (G.fx) {
          G.fx.sparks(px(sp.x), py(sp.y) - 10, 14, '#ffbe6a', 110);
          G.fx.ring(px(sp.x), py(sp.y) - 8, '#ff7ab8', 28, 0.45, 2);
        }
        if (s.flags[dk] !== today()) {
          s.flags[dk] = today();
          const pool = ['tc_smoke', 'tc_dash_tonic', 'tc_caltrops', 'tc_oil_bolt'];
          const pick = safeItem(pool[today() % pool.length], 'potion_r');
          c.give(pick, 1);
          await c.say(null, '[y]실험 대성공![/] 튀어나온 전술 도구: [y]' + itemName(pick) + ' ×1[/]', { style: 'sys' });
        } else {
          await c.narr('[s]「아, 오늘치 부품은 다 썼어! 내일 또 눌러 줘!」[/]');
        }
      },
    },
    {
      id: 'ts_mist_lantern', reg: 'mist', kind: 'boat', offX: 4, offY: 3, col: '#96f2dc',
      name: '등불 배 선착장', verb: '물 위에 등불 배를 띄운다',
      async run(c, sp) {
        const s = S(), d = G.st.derive(s);
        await c.narr('청록빛 종이배에 작은 촛불을 올려 안개 낀 물결 위로 밀어 보낸다.\n희미한 불빛이 물 위에서 조용히 흔들리며 마음에 평온을 남긴다.');
        s.hp = Math.min(d.hpMax, s.hp + Math.ceil(d.hpMax * 0.4));
        s.mp = Math.min(d.mpMax, s.mp + Math.ceil(d.mpMax * 0.5));
        pushBuff('ts_mist_calm', { def: 0.88, until: s.t + 180, col: '#96f2dc' });
        c.sfx('fairy');
        if (G.fx) G.fx.ring(px(sp.x), py(sp.y) - 4, '#96f2dc', 30, 0.75, 2);
        await c.say(null, '[y]등불의 평온[/] — 체력 40% · MP 50% 회복 · 3분간 받는 피해 -12%', { style: 'sys' });
      },
    },
    {
      id: 'ts_amber_chime', reg: 'amber', kind: 'chime', offX: -5, offY: 3, col: '#ffa060',
      name: '단풍 메아리 종', verb: '단풍 종을 울린다',
      async run(c, sp) {
        const s = S(), d = G.st.derive(s);
        await c.narr('붉은 단풍 잎사귀가 매달린 작은 협곡 종.\n맑은 소리가 협곡 벽을 타고 한 번, 두 번 따뜻하게 되돌아온다.');
        if (G.world && G.world.player) G.world.player.stamina = d.stamMax;
        pushBuff('ts_amber_stam', { stamina: 1.4, haste: 1.12, until: s.t + 150, col: '#ffa060' });
        c.sfx('secret');
        if (G.fx) {
          for (let i = 0; i < 14; i++) {
            G.fx.part({
              x: px(sp.x) + (Math.random() - 0.5) * 26,
              y: py(sp.y) - 10,
              z: 4,
              vx: (Math.random() - 0.5) * 40,
              vz: 14 + Math.random() * 18,
              g: 12,
              life: 0.9 + Math.random() * 0.5,
              col: i % 2 ? '#ff8a3a' : '#ffd25a',
              size: 2,
            });
          }
        }
        await c.say(null, '[y]단풍 메아리[/] — 기력 전회복 · 2분 30초간 기력 회복 +40% · 이동 +12%', { style: 'sys' });
      },
    },
  ];

  /* ───────── 2. 야외 인터랙션 & 돌발 사건 14종 ───────── */
  const FIELD_EVENTS = [
    // A. 고대 화로 제단 (4곳)
    { id: 'altar_fire_green', category: 'altar', reg: 'green', ox: 108, oy: 166, tier: 0, col: '#ffae4a', name: '숲속 고대 화로 제단', rewardGold: 80, rewardItem: 'tc_oil_fire', note: '이끼 아래 잠들어 있던 초록빛 화로에 따뜻한 불꽃이 깨어났다.' },
    { id: 'altar_fire_red', category: 'altar', reg: 'red', ox: 54, oy: 174, tier: 1, col: '#ff7030', name: '화산 능선 화로 제단', rewardGold: 120, rewardItem: 'm_ore', note: '검은 화산석 화로가 붉은 맥박처럼 되살아났다!' },
    { id: 'altar_fire_yellow', category: 'altar', reg: 'yellow', ox: 258, oy: 164, tier: 3, col: '#ffd25a', name: '사막 순례 화로 제단', rewardGold: 170, rewardItem: 'tc_warhorn', note: '모래바람 속에서도 꺼지지 않는 황금 불길이 치솟았다!' },
    { id: 'altar_fire_black', category: 'altar', reg: 'black', ox: 242, oy: 40, tier: 8, col: '#c8a0ff', name: '영원한 밤의 화로 제단', rewardGold: 260, rewardItem: 'm_moon', note: '보랏빛 성좌의 불꽃이 깊은 밤하늘을 환하게 갈랐다!' },

    // B. 잊힌 종루/해시계 (4곳)
    { id: 'bell_blue', category: 'bell', reg: 'blue', ox: 158, oy: 186, tier: 2, col: '#8ad8ff', name: '잊힌 해안 종루', foes: ['crab', 'bandit', 'slime'], rewardGold: 150, rewardItem: 'tc_dash_tonic' },
    { id: 'bell_purple', category: 'bell', reg: 'purple', ox: 142, oy: 136, tier: 4, col: '#d89aff', name: '노을 숲 해시계', foes: ['ghost', 'plant', 'wolf'], rewardGold: 190, rewardItem: 'potion_b' },
    { id: 'bell_white', category: 'bell', reg: 'white', ox: 74, oy: 52, tier: 6, col: '#c8ecff', name: '서리 순례 종루', foes: ['icewisp', 'wolf', 'skel'], rewardGold: 230, rewardItem: 'tc_oil_ice' },
    { id: 'bell_amber', category: 'bell', reg: 'amber', ox: 158, oy: 268, tier: 3, col: '#ffa060', name: '단풍 협곡 해시계', foes: ['boar', 'wolf', 'bandit'], rewardGold: 175, rewardItem: 'tc_smoke' },

    // C. 유랑 상단 구출 돌발 전투 (3곳) — 유효 G.foes.T 키만 사용!
    { id: 'caravan_green', category: 'caravan', reg: 'green', ox: 66, oy: 182, tier: 1, col: '#ffe27a', name: '그린 길목 유랑 상단', foes: ['slime', 'boar', 'bandit'], rewardGold: 140, rewardItem: 'tc_smoke', merchantName: '겁에 질린 보부상' },
    { id: 'caravan_yellow', category: 'caravan', reg: 'yellow', ox: 232, oy: 146, tier: 3, col: '#ffd86a', name: '사막 대상 수레', foes: ['bandit', 'scorp', 'wolf'], rewardGold: 220, rewardItem: 'tc_oil_fire', merchantName: '모래 상단 우두머리' },
    { id: 'caravan_mist', category: 'caravan', reg: 'mist', ox: 350, oy: 88, tier: 6, col: '#96f2dc', name: '안개 늪 약초 마차', foes: ['ghost', 'spider', 'plant'], rewardGold: 280, rewardItem: 'tc_warhorn', merchantName: '늪지 약재상' },

    // D. 희귀 채집 포인트 (3곳)
    { id: 'gather_herb_purple', category: 'gather', reg: 'purple', ox: 120, oy: 124, tier: 4, col: '#e0a0ff', name: '노을 라벤더 군락', stat: 'int', req: 5, baseItem: 'm_seed', bonusItem: 'potion_b', baseN: 2 },
    { id: 'gather_ore_gray', category: 'gather', reg: 'gray', ox: 38, oy: 126, tier: 7, col: '#d8e4f0', name: '별빛 철광맥', stat: 'str', req: 5, baseItem: 'm_ore', bonusItem: 'm_crystal', baseN: 2 },
    { id: 'gather_pearl_blue', category: 'gather', reg: 'blue', ox: 184, oy: 222, tier: 2, col: '#aef4ff', name: '조수 진주 조개밭', stat: 'dex', req: 5, baseItem: 'm_pearl', bonusItem: 'm_shell', baseN: 1 },
  ];

  /* ───────── 안전 좌표 배치 (기존 NPC·랜드마크·도로·마을 비침범) ───────── */
  function buildOccupied(m) {
    const occ = new Set();
    const mark = (x, y, r) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < m.w && yy < m.h) occ.add(xx + ',' + yy);
      }
    };
    for (const b of m.buildings || []) {
      for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) {
        if (m.inb(x, y)) occ.add(x + ',' + y);
      }
    }
    for (const wp of m.warps || []) mark(wp.x, wp.y, 2);
    for (const sp of ST.people.world || []) {
      if (typeof sp.x === 'number' && typeof sp.y === 'number') mark(sp.x, sp.y, 1);
    }
    for (const mk of Object.values(OW.marks || {})) {
      if (mk) mark(mk.x + (mk.w >> 1), mk.y + (mk.h >> 1), 2);
    }
    for (const lm of OW.landmarks || []) mark(lm.x, lm.y, 2);
    for (const s of OW.stops || []) mark(s.x, s.y, 2);
    return occ;
  }

  function isTileSafe(m, x, y, wantReg, occ, minDistList, minDist) {
    if (x < 4 || y < 4 || x >= m.w - 4 || y >= m.h - 4) return false;
    const i = m.i(x, y);
    if (OW.sea && OW.sea[i]) return false;
    if (m.solidExtra[i] || m.blocked(x, y)) return false;
    const t = m.ter[i];
    if (BAD_GROUND.has(t)) return false;
    if (m.obj[i] && OB.DEF[m.obj[i]] && OB.DEF[m.obj[i]].solid) return false;
    if (OW.regionOf && OW.regionOf(x, y) !== wantReg) return false;
    if (occ.has(x + ',' + y)) return false;
    if (minDistList && minDist) {
      for (const p of minDistList) {
        if (Math.abs(p.x - x) < minDist && Math.abs(p.y - y) < minDist) return false;
      }
    }
    return true;
  }

  function findTownSpecialTile(m, ts, occ, placed) {
    const tw = OW.towns[ts.reg];
    if (!tw) return OW.near(m, 100, 100, null, 20);
    const cx = (tw.plaza ? tw.plaza.x : tw.x + (tw.w >> 1)) + (ts.offX || 0);
    const cy = (tw.plaza ? tw.plaza.y : tw.y + (tw.h >> 1)) + (ts.offY || 0);
    const E = tw.outer || { x0: tw.x - 4, y0: tw.y - 4, x1: tw.x + tw.w + 4, y1: tw.y + tw.h + 4 };
    for (let r = 0; r <= 28; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = cx + dx, y = cy + dy;
        if (r < 18 && (x < E.x0 + 1 || x > E.x1 - 1 || y < E.y0 + 1 || y > E.y1 - 1)) continue;
        if (isTileSafe(m, x, y, ts.reg, occ, placed, 3)) return [x, y];
      }
    }
    return OW.near(m, cx, cy, (xx, yy) => OW.regionOf(xx, yy) === ts.reg && !occ.has(xx + ',' + yy), 30);
  }

  function findFieldEventTile(m, fe, occ, placed) {
    const [tx0, ty0] = OW.P(fe.ox, fe.oy);
    for (let r = 0; r <= 44; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = tx0 + dx, y = ty0 + dy;
        if (!m.inb(x, y)) continue;
        if (OW.inTown(x, y, 10)) continue;
        if (OW.roadTiles && OW.roadTiles[m.i(x, y)]) continue;
        if (!isTileSafe(m, x, y, fe.reg, occ, placed, 9)) continue;
        // 주변 4방향 중 최소 3칸 이상 보행 가능해야 전투·상호작용 안전
        let freeNb = 0;
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          if (m.inb(nx, ny) && !m.blocked(nx, ny) && !BAD_GROUND.has(m.ter[m.i(nx, ny)])) freeNb++;
        }
        if (freeNb < 3) continue;
        return [x, y];
      }
    }
    // 2차 폴백: 마을 밖 조건 완화
    for (let r = 0; r <= 60; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = tx0 + dx, y = ty0 + dy;
        if (isTileSafe(m, x, y, fe.reg, occ, placed, 6)) return [x, y];
      }
    }
    return OW.near(m, U.clamp(tx0, 6, m.w - 7), U.clamp(ty0, 6, m.h - 7), null, 30);
  }

  /* ───────── 커스텀 픽셀 아트 엔티티 ───────── */
  class TownSpecialEnt extends E.Ent {
    constructor(o) {
      super(Object.assign({ kind: 'townspecial', solid: false, bw: 12, bh: 10, interactDist: 28 }, o));
      this.spec = o.spec;
      this.prompt = o.spec.verb || o.spec.name;
    }
    canUse() { return true; }
    get label() { return this.spec.verb || this.spec.name; }
    interact(p) { this.use(p); }
    use() {
      const sp = this.spec;
      if (G.script && G.script.run) {
        G.script.run(async (c) => { await sp.run(c, sp); });
      }
    }
    update(dt, Wd) {
      this.t += dt;
      const p = Wd.player;
      if (!p || Math.abs(p.x - this.x) > 220 || Math.abs(p.y - this.y) > 160) return;
      if (Math.random() < dt * 4 && G.fx) {
        G.fx.part({
          x: this.x + (Math.random() - 0.5) * 14,
          y: this.y - 6,
          z: 2,
          vz: 14 + Math.random() * 10,
          g: 0,
          life: 0.65,
          col: this.spec.col || '#ffe27a',
          size: 1,
          glow: true,
        });
      }
    }
    drawShadow(g, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.beginPath(); g.ellipse(x, y, 8, 4, 0, 0, Math.PI * 2); g.fill();
    }
    draw(g, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      const col = this.spec.col || '#ffe27a';
      const bob = Math.sin(this.t * 3) * 1;
      const k = this.spec.kind;
      // 받침대
      g.fillStyle = '#4a3a30'; g.fillRect(x - 6, y - 4, 12, 4);
      g.fillStyle = '#8a7a6a'; g.fillRect(x - 5, y - 5, 10, 2);
      if (k === 'brazier') {
        g.fillStyle = '#3a2a28'; g.fillRect(x - 5, y - 9, 10, 5);
        g.fillStyle = '#ff6a2a'; g.fillRect(x - 3, y - 13 + bob * 0.4, 6, 5);
        g.fillStyle = '#ffe07a'; g.fillRect(x - 1, y - 11, 2, 3);
      } else if (k === 'bell' || k === 'chime') {
        g.fillStyle = '#5a3a22'; g.fillRect(x - 6, y - 15, 2, 11); g.fillRect(x + 4, y - 15, 2, 11); g.fillRect(x - 6, y - 16, 12, 2);
        g.fillStyle = col; g.fillRect(x - 3, y - 13, 6, 6); g.fillStyle = '#fff8d8'; g.fillRect(x - 1, y - 12, 2, 3);
      } else if (k === 'bath' || k === 'fountain') {
        g.fillStyle = '#7a8a9a'; g.fillRect(x - 7, y - 7, 14, 5);
        g.fillStyle = col; g.fillRect(x - 5, y - 6, 10, 3);
        g.fillStyle = '#ffffff'; g.fillRect(x - 2 + Math.round(bob), y - 10, 2, 2);
      } else if (k === 'clock' || k === 'astro' || k === 'gadget') {
        g.fillStyle = '#4a4a5a'; g.fillRect(x - 4, y - 14, 8, 10);
        g.fillStyle = col; g.beginPath(); g.arc(x, y - 12, 4, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#241e2e'; g.fillRect(x - 1, y - 14, 1, 3); g.fillRect(x, y - 12, 2, 1);
      } else if (k === 'boat') {
        g.fillStyle = '#6a4a30'; g.fillRect(x - 7, y - 5, 14, 3);
        g.fillStyle = col; g.fillRect(x - 3, y - 9 + bob * 0.5, 6, 4);
        g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - 8 + bob * 0.5, 2, 2);
      } else {
        // 방앗간 시식대 / 향신료 좌판 / 약초 향로
        g.fillStyle = '#6a4a2a'; g.fillRect(x - 6, y - 8, 12, 4);
        g.fillStyle = col; g.fillRect(x - 4, y - 11 + bob * 0.4, 8, 3);
        g.fillStyle = '#fffce0'; g.fillRect(x - 1, y - 10, 2, 1);
      }
      // 상호작용 빛 반짝임
      if (Math.sin(this.t * 4.2 + this.x) > 0.55) {
        g.fillStyle = '#ffffff';
        g.fillRect(x + 4, y - 15, 1, 3); g.fillRect(x + 3, y - 14, 3, 1);
      }
    }
  }

  class FieldEventEnt extends E.Ent {
    constructor(o) {
      super(Object.assign({ kind: 'fieldevent', solid: false, bw: 12, bh: 10, interactDist: 30 }, o));
      this.ev = o.ev;
      this.activeWave = null;
      this.refreshPrompt();
    }
    refreshPrompt() {
      const ev = this.ev;
      if (ev.category === 'altar') this.prompt = f('fe:' + ev.id + ':lit') ? ev.name + ' (점화됨)' : '화로에 불을 붙인다';
      else if (ev.category === 'bell') this.prompt = ev.name + '을 울린다';
      else if (ev.category === 'caravan') this.prompt = f('fe:' + ev.id + ':done') ? ev.merchantName : '상단을 구출한다!';
      else if (ev.category === 'gather') this.prompt = ev.name + ' 채집';
    }
    canUse() { return true; }
    get label() { this.refreshPrompt(); return this.prompt; }
    interact(p) { this.use(p); }
    use() {
      const self = this;
      if (G.script && G.script.run) {
        G.script.run(async (c) => { await self.trigger(c); });
      }
    }
    async trigger(c) {
      const ev = this.ev, s = S(), Wd = G.world, m = Wd && Wd.map;
      if (ev.category === 'altar') {
        const lk = 'fe:' + ev.id + ':lit';
        if (f(lk)) {
          pushBuff('fe_altar', { atk: 1.15, warm: 1, until: s.t + 180, col: ev.col });
          c.sfx('heal');
          await c.narr('[y]' + ev.name + '[/]이 따뜻하게 타오르고 있다.\n[s]3분간 공격 +15% · 혹한 저항을 다시 받았다.[/]');
          return;
        }
        c.flag(lk);
        this.lit = true;
        if (m && m.lights) m.lights.push({ x: this.x, y: this.y - 6, r: 78, warm: 'rgba(255,190,95,0.34)' });
        const rid = safeItem(ev.rewardItem, 'potion_r');
        c.gold(ev.rewardGold); c.give(rid, 1); c.exp(45 + ev.tier * 25);
        pushBuff('fe_altar', { atk: 1.15, warm: 1, until: s.t + 180, col: ev.col });
        c.sfx('secret');
        if (G.fx) { G.fx.ring(this.x, this.y - 8, ev.col, 38, 0.65, 2); G.fx.sparks(this.x, this.y - 8, 16, ev.col, 110); }
        const litCount = FIELD_EVENTS.filter((e) => e.category === 'altar' && f('fe:' + e.id + ':lit')).length;
        let extra = '';
        if (litCount >= 4 && !f('fe:altars_all')) {
          c.flag('fe:altars_all');
          s.pts = (s.pts || 0) + 2;
          const sh = safeItem('skill_shard', 'potion_g');
          c.give(sh, 1);
          extra = '\n[y]고대 화로 4곳 모두 점화! 성장 점수 +2 · ' + itemName(sh) + ' ×1[/]';
        }
        await c.narr('[y]' + ev.name + ' 점화! (' + litCount + '/4)[/]\n' + ev.note + '\n보상: [y]' + ev.rewardGold + '골드 · ' + itemName(rid) + ' ×1[/] · 3분간 공격 +15%' + extra);
      } else if (ev.category === 'bell') {
        const dk = 'fe:' + ev.id + ':day';
        await c.narr('[y]' + ev.name + '[/]\n세월의 때가 묻은 고대 장치. 울림에 따라 축복을 내리거나 시험을 부른다.');
        const k = await c.choice('어떻게 울릴까?', ['고요하게 울린다 (3분간 이동·전투 축복)', '힘껏 울린다 (도전 웨이브 전투 · 보상)', '그만둔다']);
        if (k === 0) {
          pushBuff('fe_bell', { haste: 1.15, atk: 1.12, def: 0.9, until: s.t + 180, col: ev.col });
          c.sfx('fairy');
          if (G.fx) G.fx.ring(this.x, this.y - 10, ev.col, 40, 0.7, 2);
          await c.say(null, '[y]고대 종루의 축복[/] — 3분간 이동 +15% · 공격 +12% · 피해 -10%', { style: 'sys' });
        } else if (k === 1) {
          if (s.flags[dk] === today()) { await c.narr('[s]오늘은 이미 도전 웨이브를 치렀다. 내일 다시 울려 보자.[/]'); return; }
          if (this.activeWave && this.activeWave.some((e) => !e.dead)) { await c.narr('아직 도전의 적이 남아 있다!'); return; }
          this.spawnWave(ev.foes, ev.tier, () => {
            s.flags[dk] = today();
            const rid = safeItem(ev.rewardItem, 'potion_g');
            G.st.give(s, rid, 1);
            s.gold += ev.rewardGold;
            if (G.combat && G.combat.spawnPickup) G.combat.spawnPickup(this.x, this.y, 'gold', Math.round(ev.rewardGold * 0.5));
            sfx('secret');
            if (G.fx) G.fx.ring(this.x, this.y - 6, '#ffe066', 36, 0.6, 2);
            if (G.ui) G.ui.toast(ev.name + ' 도전 완료! ' + ev.rewardGold + '골드 · ' + itemName(rid) + ' ×1!', 'gold');
          });
          c.sfx('encounter');
          if (G.ui) G.ui.toast('도전 웨이브 개시! 모든 적을 쓰러뜨려라!', 'bad');
        }
      } else if (ev.category === 'caravan') {
        const doneKey = 'fe:' + ev.id + ':done';
        if (f(doneKey)) {
          await c.say(ev.merchantName, '아이고, 그때 구해 줘서 정말 고마웠소! 무사히 장사를 이어 가고 있답니다.', { face: 'smile' });
          return;
        }
        if (this.activeWave && this.activeWave.some((e) => !e.dead)) {
          await c.say(ev.merchantName, '조금만 더 버텨 줘! 아직 마물들이 남아 있소!', { face: 'fear' });
          return;
        }
        await c.say(ev.merchantName, '으악! 마물들이 수레를 둘러쌌소! 제발 도와주시오!', { face: 'fear' });
        this.spawnWave(ev.foes, ev.tier, () => {
          s.flags[doneKey] = true;
          const rid = safeItem(ev.rewardItem, 'tc_smoke');
          G.st.give(s, rid, 1);
          s.gold += ev.rewardGold;
          if (G.combat && G.combat.spawnPickup) G.combat.spawnPickup(this.x, this.y, 'gold', 60);
          sfx('secret');
          if (G.ui) G.ui.toast(ev.name + ' 구출 성공! 감사 보상: ' + ev.rewardGold + '골드 · ' + itemName(rid) + ' ×1', 'gold');
        });
        c.sfx('encounter');
      } else if (ev.category === 'gather') {
        const dk = 'fe:' + ev.id + ':day';
        if (s.flags[dk] != null && today() - s.flags[dk] < 2) {
          await c.narr('[s]아직 새 자원이 자라나는 중이다. 이틀 뒤에 다시 채집할 수 있다.[/]');
          return;
        }
        s.flags[dk] = today();
        const stats = (G.st.derive(s).stats) || {};
        const sv = stats[ev.stat] || 0;
        const bid = safeItem(ev.baseItem, 'm_ore');
        c.give(bid, ev.baseN || 1);
        let msg = '[y]' + ev.name + '[/] 채집! ' + itemName(bid) + ' ×' + (ev.baseN || 1);
        if (sv >= (ev.req || 5)) {
          const xid = safeItem(ev.bonusItem, 'potion_r');
          c.give(xid, 1);
          msg += ' + [y]스탯 보너스(' + ev.stat.toUpperCase() + ' ' + sv + '): ' + itemName(xid) + ' ×1[/]';
        } else {
          msg += '\n[s](' + ev.stat.toUpperCase() + ' ' + ev.req + ' 이상이면 희귀 부산물 추가!)[/]';
        }
        c.sfx('crystal');
        if (G.fx) G.fx.sparks(this.x, this.y - 6, 10, ev.col, 70);
        await c.say(null, msg, { style: 'sys' });
      }
      this.refreshPrompt();
    }
    spawnWave(foes, tier, onClear) {
      this.activeWave = [];
      this.onWaveClear = onClear;
      this.keepAwake = true;
      for (let i = 0; i < foes.length; i++) {
        const fk = validFoeKey(foes[i]);
        const a = (i / foes.length) * Math.PI * 2;
        const e = G.foes.spawn(fk, this.x + Math.cos(a) * 34, this.y + Math.sin(a) * 24, { tier: tier || 1 });
        if (e) { e.aggro = true; this.activeWave.push(e); }
      }
    }
    update(dt, Wd) {
      this.t += dt;
      if (this.activeWave && this.activeWave.length) {
        if (this.activeWave.every((e) => e.dead)) {
          const cb = this.onWaveClear;
          this.activeWave = null;
          this.onWaveClear = null;
          this.keepAwake = false;
          if (cb) cb();
        } else if (Wd.player && U.dist(Wd.player.x, Wd.player.y, this.x, this.y) > 460) {
          for (const e of this.activeWave) if (!e.dead) e.dead = true;
          this.activeWave = null;
          this.onWaveClear = null;
          this.keepAwake = false;
        }
      }
      const p = Wd.player;
      if (!p || Math.abs(p.x - this.x) > 220 || Math.abs(p.y - this.y) > 160) return;
      const ev = this.ev;
      const glowing = (ev.category === 'altar' && f('fe:' + ev.id + ':lit')) || ev.category === 'gather' || (ev.category === 'caravan' && !f('fe:' + ev.id + ':done'));
      if (glowing && Math.random() < dt * 3.5 && G.fx) {
        G.fx.part({ x: this.x + (Math.random() - 0.5) * 14, y: this.y - 6, z: 2, vz: 14, g: 0, life: 0.65, col: ev.col, size: 1, glow: true });
      }
    }
    drawShadow(g, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath(); g.ellipse(x, y, 9, 4, 0, 0, Math.PI * 2); g.fill();
    }
    draw(g, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      const ev = this.ev, col = ev.col || '#ffe27a';
      if (ev.category === 'altar') {
        g.fillStyle = '#4a4a58'; g.fillRect(x - 6, y - 7, 12, 7);
        g.fillStyle = '#78788a'; g.fillRect(x - 5, y - 8, 10, 2);
        if (f('fe:' + ev.id + ':lit')) {
          const fl = Math.floor(this.t * 9) % 3;
          g.fillStyle = col; g.fillRect(x - 3, y - 13 - fl, 6, 5 + fl);
          g.fillStyle = '#fff8c8'; g.fillRect(x - 1, y - 11, 2, 3);
        } else {
          g.fillStyle = '#2a2a34'; g.fillRect(x - 3, y - 9, 6, 2);
        }
      } else if (ev.category === 'bell') {
        g.fillStyle = '#6a5a48'; g.fillRect(x - 6, y - 16, 2, 16); g.fillRect(x + 4, y - 16, 2, 16); g.fillRect(x - 7, y - 17, 14, 2);
        g.fillStyle = col; g.fillRect(x - 3, y - 14, 6, 6);
        g.fillStyle = '#fff8d8'; g.fillRect(x - 1, y - 12, 2, 3);
      } else if (ev.category === 'caravan') {
        g.fillStyle = '#7a5230'; g.fillRect(x - 8, y - 8, 16, 6);
        g.fillStyle = '#d8c49a'; g.fillRect(x - 7, y - 13, 14, 5);
        g.fillStyle = '#3a2a1e'; g.fillRect(x - 6, y - 2, 3, 3); g.fillRect(x + 3, y - 2, 3, 3);
        if (!f('fe:' + ev.id + ':done') && Math.sin(this.t * 6) > 0) {
          g.fillStyle = '#ff5a5a'; g.fillRect(x - 1, y - 20, 2, 5); g.fillRect(x - 1, y - 14, 2, 1);
        }
      } else if (ev.category === 'gather') {
        g.fillStyle = '#3e5a44'; g.fillRect(x - 5, y - 4, 10, 4);
        g.fillStyle = col; g.fillRect(x - 3, y - 9, 6, 5);
        g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - 8, 2, 2);
      }
    }
  }

  /* ───────── OW.hooks 배치 & ST.onMap 엔티티 소환 ───────── */
  OW.hooks.push((m) => {
    const occ = buildOccupied(m);
    const placedSpecials = [];
    for (const ts of TOWN_SPECIALS) {
      const [x, y] = findTownSpecialTile(m, ts, occ, placedSpecials);
      occ.add(x + ',' + y);
      placedSpecials.push(Object.assign({}, ts, { x, y, px: px(x), py: py(y) }));
    }
    OW.townSpecials = placedSpecials;

    const placedEvents = [];
    for (const fe of FIELD_EVENTS) {
      const [x, y] = findFieldEventTile(m, fe, occ, placedEvents);
      occ.add(x + ',' + y);
      placedEvents.push(Object.assign({}, fe, { x, y, px: px(x), py: py(y) }));
    }
    OW.fieldEvents = placedEvents;
  });

  ST.onMap('world', (m, Wd) => {
    for (const sp of OW.townSpecials || []) {
      Wd.add(new TownSpecialEnt({ x: px(sp.x), y: py(sp.y), spec: sp }));
    }
    for (const ev of OW.fieldEvents || []) {
      Wd.add(new FieldEventEnt({ x: px(ev.x), y: py(ev.y), ev }));
    }
  });

  G.townTerrainEvents = {
    TOWN_SPECIALS,
    FIELD_EVENTS,
    checkTownMood,
    verify(m) {
      const errs = [];
      const seen = new Set();
      for (const ts of OW.townSpecials || []) {
        const k = ts.x + ',' + ts.y;
        if (m.blocked(ts.x, ts.y)) errs.push('townSpecial blocked: ' + ts.id);
        if (OW.regionOf(ts.x, ts.y) !== ts.reg) errs.push('townSpecial region mismatch: ' + ts.id);
        if (seen.has(k)) errs.push('townSpecial overlap: ' + ts.id);
        seen.add(k);
      }
      for (const fe of OW.fieldEvents || []) {
        const k = fe.x + ',' + fe.y;
        if (m.blocked(fe.x, fe.y)) errs.push('fieldEvent blocked: ' + fe.id);
        if (OW.regionOf(fe.x, fe.y) !== fe.reg) errs.push('fieldEvent region mismatch: ' + fe.id);
        if (seen.has(k)) errs.push('fieldEvent overlap: ' + fe.id);
        if (fe.foes) for (const fk of fe.foes) if (!G.foes || !G.foes.T[fk]) errs.push('invalid foe ' + fk + ' in ' + fe.id);
        seen.add(k);
      }
      return { ok: errs.length === 0, errs, townSpecials: (OW.townSpecials || []).length, fieldEvents: (OW.fieldEvents || []).length };
    },
  };
})();
