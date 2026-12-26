/* 8갈래 스킬트리 확장 · 숙련 마일스톤 · 빌드 칭호 · 갈래별 재설정 · 아웃라이어 밸런스 조정
   · 기존 6갈래(검술 · 궁술 · 마법 · 전환 · 생존 · 도구)에 신규 2갈래 「성광」「기동」 추가 → 총 8갈래, 171 재능 노드
   · 신규 액티브 스킬 6종 (성광 3 · 기동 3): ASK · DO · UPD · GLY · G.skills2.BAL 완전 등록
   · 갈래별 숙련 마일스톤(3 / 5 / 7노드 투자) 보너스를 G.st.derive · C.dmgMod · G.stance.cdK에 안전 체이닝
   · 아웃라이어 밸런스 정렬: mg_over(×1.8→×1.45), tr_one(×1.4→×1.32), tr_god(충격파 상향+쿨-15%), 4종 궁극 균형 보정
   · 빌드 아키타입(archetypeOf), 갈래별 환급(respecTree: 최초 1회 무료, 이후 1200골드), 시너지 태그(tagsOf) */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, D = G.data, C = G.combat, P = G.prog, SN = G.stance;
  const W = () => G.world, S = () => G.state;
  const sfx = (k) => G.audio && G.audio.sfx(k);
  const sk = (id) => !!(S() && S().skills && S().skills[id]);
  const hasOn = (s, id) => !!(s && s.skills && s.skills[id]);
  const SK = D.SKILLS;
  const ASK = (SN && SN.ASK) || (D.ASKILLS = D.ASKILLS || {});
  const DO = (SN && SN.DO) || {};
  const UPD = (SN && SN.UPD) || {};
  const GLY = (SN && SN.GLY) || {};
  const near = (x, y, r) => (C.foes ? C.foes() : []).filter((e) => !e.dead && !e.dying && U.dist(x, y, e.x, e.y) < r);
  const hit = (e, amt, info) => C.damage(e, amt, Object.assign({ skill: true }, info));
  const magBase = (s, d) => (SN && SN.magBase ? SN.magBase(s, d) : (5.2 + (s.lv || 1) * 0.38) * (d.magMul || 1));
  const arrow = (p, d, ang, o) => {
    if (SN && SN.arrow) return SN.arrow(p, d, ang, o);
    const sp = (o && o.sp) || 320;
    return C.shoot(Object.assign({
      skill: true, kind: 'arrow',
      x: p.x + Math.cos(ang) * 8, y: p.y - 2 + Math.sin(ang) * 6,
      ox: p.x, oy: p.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      dmg: d.bowAtk, src: 'arrow', w: 'bow', pierce: 0, charged: true,
      el: d.bowEl, r: 3, life: 0.9, owner: 'player',
    }, o));
  };
  const angOf = (p) => U.angle((p.face && p.face[0]) || 0, (p.face && p.face[1]) || 1);
  const safeRing = (x, y, col, r, life, lw) => { if (G.fx && G.fx.ring) G.fx.ring(x, y, col, r, life, lw); };
  const safeSparks = (x, y, n, col, spd) => { if (G.fx && G.fx.sparks) G.fx.sparks(x, y, n, col, spd); };
  const safeFloat = (x, y, txt, col, o) => { if (G.fx && G.fx.float) G.fx.float(x, y, txt, col, o); };
  const safeGlow = (x, y, col, r, dur) => { if (G.fx && G.fx.glow) G.fx.glow(x, y, col, r, dur); };
  const safeShake = (mag, dur) => { if (W() && W().shake) W().shake(mag, dur); };
  const safeSlow = (k, dur) => { if (W() && W().slowmo) W().slowmo(k, dur); };
  const safeCut = (m, x, y, a, r, arc) => { if (m && typeof m.O === 'function' && C.cutArc) C.cutArc(m, x, y, a, r, arc); };
  const safeMove = (m, p, dx, dy) => {
    if (m && typeof m.boxFree === 'function' && G.ent && G.ent.move) G.ent.move(m, p, dx, dy);
    else { p.x += dx; p.y += dy; }
  };

  const ROW_REQ = [null, { lv: 1 }, { lv: 6 }, { lv: 12 }, { lv: 18 }, { lv: 26 }, { lv: 36 }, { lv: 44 }];
  const ROW_COST = [0, 2, 2, 3, 3, 4, 5, 5];
  const T = (tree, row, id, name, cost, desc, o) => {
    const k = Object.assign({
      id, tree, row, name,
      cost: cost || ROW_COST[row],
      desc,
      grade: [1, 1, 2, 2, 3, 4, 4, 5][row] || 1,
    }, o || {});
    k.req = Object.assign({}, ROW_REQ[row], (o && o.need) || {});
    delete k.need;
    return k;
  };

  /* ───────── 신규 6개 액티브 스킬 (성광 3 · 기동 3) ───────── */
  const NEW_ACTIVES = {
    a_dawn_prism: {
      w: 'magic', grade: 3, icon: 'a_dawn_prism', name: '여명의 프리즘',
      cost: { mp: 18 }, cd: 9, req: { int: 6, lv: 8 },
      desc: '빛의 프리즘을 펼쳐 둘레 적에게 성광과 서리·불꽃의 교차 파동을 퍼뜨리고 낙인을 남긴다.',
    },
    a_oath_blade: {
      w: 'sword', grade: 3, icon: 'a_oath_blade', name: '서약의 성검',
      cost: { st: 26 }, cd: 8, req: { str: 6, lv: 10 },
      desc: '성광을 두른 참격으로 전방을 크게 가르고(×1.9), 잠시 보호막 1회와 체력 반 칸을 얻는다.',
    },
    a_star_volley: {
      w: 'bow', grade: 4, icon: 'a_star_volley', name: '별빛 일제사격',
      cost: { ar: 4, st: 18 }, cd: 10, req: { dex: 12, lv: 20 },
      desc: '일곱 줄기 별빛 화살이 부채꼴로 꿰뚫으며 날아가고, 맞힌 적에게 빛의 낙인을 찍는다.',
    },
    a_shadow_step: {
      w: 'sword', grade: 3, icon: 'a_shadow_step', name: '그림자 보법',
      cost: { st: 22 }, cd: 7, req: { dex: 6, lv: 8 },
      desc: '가까운 적 등 뒤로 순식간에 파고들어 치명타 일격(×2.1)을 꽂아 넣고 잔상을 남긴다.',
    },
    a_gale_vault: {
      w: 'bow', grade: 3, icon: 'a_gale_vault', name: '질풍 도약사격',
      cost: { ar: 3, st: 16 }, cd: 7, req: { dex: 8, lv: 12 },
      desc: '바람을 타고 옆뒤로 도약하며(무적) 관통 화살 세 발을 빠르게 쏜다.',
    },
    a_phase_shift: {
      w: 'magic', grade: 4, icon: 'a_phase_shift', name: '위상 도약',
      cost: { mp: 20 }, cd: 11, req: { int: 10, lv: 18 },
      desc: '전방으로 위상 이동하며 출발점과 도착점에 마력 충격파를 터뜨려 적을 감전시킨다.',
    },
  };

  // 밸런스 배율 등록 (G.skills2.BAL)
  const BAL_NEW = {
    a_dawn_prism: 1.15,
    a_oath_blade: 1.12,
    a_star_volley: 1.08,
    a_shadow_step: 1.18,
    a_gale_vault: 1.1,
    a_phase_shift: 1.14,
  };
  if (G.skills2 && G.skills2.BAL) {
    Object.assign(G.skills2.BAL, BAL_NEW);
  }

  for (const id of Object.keys(NEW_ACTIVES)) {
    ASK[id] = Object.assign({ id }, NEW_ACTIVES[id]);
    const spec = NEW_ACTIVES[id];
    const price = [0, 800, 2600, 9200, 24000, 38000][spec.grade] || 9000;
    D.ITEMS['sb_' + id] = {
      id: 'sb_' + id, type: 'sbook', skill: id, grade: spec.grade, icon: 'sbook', price,
      name: '기술서: ' + spec.name,
      desc: '읽으면 ' + ((SN && SN.WNAME && SN.WNAME[spec.w]) || spec.w) + ' 스킬 「' + spec.name + '」을 익힌다. ' + spec.desc,
    };
  }

  // 잔상 미끼 · 성광 보호막 보조 상태
  const RT = { decoys: [], shieldCd: 0, lastSwapHitAt: -99, rollBoostT: 0 };

  function spawnDecoy(p, x, y, life, explodeDmg) {
    if (!p) return;
    RT.decoys.push({ x, y, t: 0, life: life || 2.0, dmg: explodeDmg || 0, burst: false });
    safeRing(x, y - 6, '#8ad8ff', 14, 0.35, 1.5);
    safeSparks(x, y - 8, 6, '#c8f0ff', 50);
  }

  function applyBrand(e, sec) {
    if (!e || e.dead) return;
    const now = (W() && W().t) || 0;
    e.markUntil = Math.max(e.markUntil || 0, now + (sec || 4));
    e._dawnBrand = Math.max(e._dawnBrand || 0, now + (sec || 4));
  }

  /* ── 액티브 스킬 실행 (DO / UPD) ── */
  const ACT_DO = {
    a_dawn_prism(p, s, d, m, k) {
      const mul = k * (BAL_NEW.a_dawn_prism || 1);
      const base = magBase(s, d) * mul;
      const list = near(p.x, p.y - 6, 86);
      list.forEach((e, idx) => {
        const el = idx % 2 === 0 ? 'ice' : 'fire';
        hit(e, base * 1.15, { src: 'spell', w: 'magic', el, kx: 0, ky: 0, power: 0.9 });
        applyBrand(e, 5);
        if (el === 'ice') e.freezeT = Math.max(e.freezeT || 0, 1.2);
        else e.burnT = Math.max(e.burnT || 0, 2.5);
      });
      safeRing(p.x, p.y - 6, '#fff0a8', 84, 0.45, 3);
      safeRing(p.x, p.y - 6, '#8ad8ff', 58, 0.38, 2);
      safeGlow(p.x, p.y - 8, '#ffe896', 44, 40);
      safeShake(2.5, 0.18);
      sfx('magic');
      p.setState && p.setState('skill');
      p.skill = { id: 'a_dawn_prism', t: 0, dur: 0.28, k: mul };
    },
    a_oath_blade(p, s, d, m, k) {
      const mul = k * (BAL_NEW.a_oath_blade || 1);
      const a = angOf(p);
      const hx = p.x + Math.cos(a) * 20, hy = p.y - 6 + Math.sin(a) * 16;
      for (const e of near(hx, hy, (d.reach || 22) + 22)) {
        const [nx, ny] = U.norm(e.x - p.x, e.y - p.y);
        hit(e, d.atk * 1.9 * mul, { src: 'sword', w: 'sword', el: 'light', kx: nx, ky: ny, power: 1.5, unblockable: true });
        applyBrand(e, 4.5);
      }
      safeCut(m, p.x, p.y - 4, a, (d.reach || 22) + 18, 2.1);
      safeRing(hx, hy, '#ffe690', 30, 0.35, 2.5);
      safeSparks(hx, hy, 12, '#fff0b8', 110);
      p.barrier = Math.max(p.barrier || 0, 1);
      s.hp = Math.min(d.hpMax, s.hp + 2);
      safeFloat(p.x, p.y - 30, '서약 보호막', '#ffe690', { life: 0.8 });
      safeShake(3, 0.2);
      sfx('white');
      p.setState && p.setState('skill');
      p.skill = { id: 'a_oath_blade', t: 0, dur: 0.3, k: mul };
    },
    a_star_volley(p, s, d, m, k) {
      const mul = k * (BAL_NEW.a_star_volley || 1);
      const a = angOf(p);
      for (let i = -3; i <= 3; i++) {
        const off = i * 0.16;
        arrow(p, d, a + off, {
          dmg: d.bowAtk * 1.05 * mul, pierce: 3, sp: 380, el: i % 2 === 0 ? 'light' : 'fire',
          trail: i % 2 === 0 ? '#fff0a8' : '#ffb06a',
          onHitFoe(e) { applyBrand(e, 4.5); },
        });
      }
      safeRing(p.x + Math.cos(a) * 12, p.y - 6 + Math.sin(a) * 8, '#ffe690', 18, 0.28, 2);
      safeShake(2.2, 0.16);
      sfx('shootc');
      p.setState && p.setState('skill');
      p.skill = { id: 'a_star_volley', t: 0, dur: 0.22, k: mul };
    },
    a_shadow_step(p, s, d, m, k) {
      const mul = k * (BAL_NEW.a_shadow_step || 1);
      const ox = p.x, oy = p.y;
      const t = near(p.x, p.y, 130).sort((a, b) => U.dist(p.x, p.y, a.x, a.y) - U.dist(p.x, p.y, b.x, b.y))[0];
      if (t) {
        const [nx, ny] = U.norm(t.x - p.x, t.y - p.y);
        const destX = t.x + nx * 16, destY = t.y + ny * 12;
        if (!m || !m.blocked || !m.blocked(Math.floor(destX / 16), Math.floor(destY / 16))) {
          p.x = destX; p.y = destY;
        }
        p.face = [-nx, -ny];
        hit(t, d.atk * 2.1 * mul, { src: 'sword', w: 'sword', el: 'dark', crit: true, kx: nx, ky: ny, power: 1.4, stun: 0.5 });
        safeSparks(t.x, t.y - 8, 12, '#c49bff', 120);
        safeFloat(t.x, t.y - 26, '배후 강습!', '#d8b8ff', { life: 0.7 });
      } else {
        const a = angOf(p);
        safeMove(m, p, Math.cos(a) * 56, Math.sin(a) * 44);
      }
      p.inv = Math.max(p.inv || 0, 0.35);
      spawnDecoy(p, ox, oy, 1.8, d.atk * 0.65);
      safeRing(p.x, p.y - 8, '#c49bff', 20, 0.28, 2);
      sfx('dash');
      p.setState && p.setState('skill');
      p.skill = { id: 'a_shadow_step', t: 0, dur: 0.24, k: mul };
    },
    a_gale_vault(p, s, d, m, k) {
      const mul = k * (BAL_NEW.a_gale_vault || 1);
      const a = angOf(p);
      const side = a + Math.PI * 0.85;
      p.inv = Math.max(p.inv || 0, 0.42);
      p.setState && p.setState('skill');
      p.skill = { id: 'a_gale_vault', t: 0, dur: 0.34, dir: [Math.cos(side), Math.sin(side)], aim: a, shots: 0, k: mul };
      safeRing(p.x, p.y - 6, '#9ef0ff', 18, 0.3, 2);
      sfx('roll');
    },
    a_phase_shift(p, s, d, m, k) {
      const mul = k * (BAL_NEW.a_phase_shift || 1);
      const a = angOf(p), ox = p.x, oy = p.y;
      const base = magBase(s, d) * mul;
      for (const e of near(ox, oy - 6, 46)) {
        hit(e, base * 0.85, { src: 'spell', w: 'magic', el: 'bolt', stun: 0.6, kx: 0, ky: 0 });
      }
      safeRing(ox, oy - 6, '#9ef0ff', 44, 0.36, 2);
      safeMove(m, p, Math.cos(a) * 68, Math.sin(a) * 56);
      for (const e of near(p.x, p.y - 6, 52)) {
        const [nx, ny] = U.norm(e.x - p.x, e.y - p.y);
        hit(e, base * 1.15, { src: 'spell', w: 'magic', el: 'bolt', stun: 0.8, kx: nx, ky: ny, power: 1.2 });
      }
      p.inv = Math.max(p.inv || 0, 0.36);
      safeRing(p.x, p.y - 6, '#c8e8ff', 52, 0.4, 2.5);
      safeGlow(p.x, p.y - 8, '#8ad8ff', 30, 35);
      safeShake(2.5, 0.16);
      sfx('warp');
      p.setState && p.setState('skill');
      p.skill = { id: 'a_phase_shift', t: 0, dur: 0.24, k: mul };
    },
  };
  Object.assign(DO, ACT_DO);

  UPD.a_gale_vault = (p, K, dt, m, s, d) => {
    safeMove(m, p, K.dir[0] * 210 * dt, K.dir[1] * 170 * dt);
    const step = K.dur / 3;
    while (K.shots < 3 && K.t >= K.shots * step + 0.04) {
      const off = (K.shots - 1) * 0.12;
      K.shots++;
      arrow(p, d, K.aim + off, { dmg: d.bowAtk * 1.15 * K.k, pierce: 2, sp: 390, el: 'wind', trail: '#b8f4ff' });
      sfx('shootc');
    }
  };

  Object.assign(GLY, {
    a_dawn_prism: [['     y      ', '    yWy     ', '   ycccy    ', '  ycWWwcy   ', ' yccWWwccy  ', '  yyyyyyy   '], { y: '#ffe690', W: '#ffffff', c: '#8ad8ff', w: '#ffb86a' }],
    a_oath_blade: [['         W  ', '        WyW ', '       WyW  ', '   y  WyW   ', '    yWyW    ', '   yyyW     ', '  yy  y     '], { W: '#fffdf0', y: '#f0cc6e' }],
    a_star_volley: [['     y      ', '  y  W  y   ', '   y W y    ', '>>yWWWWW>>  ', '   y W y    ', '  y  W  y   '], { y: '#ffe066', W: '#ffffff', '>': '#ffb06a' }],
    a_shadow_step: [['  p     W   ', ' pp    WW   ', 'ppp   WW    ', '  p  WW     ', '    WW      ', '   pp       '], { p: '#b88aff', W: '#f4ecff' }],
    a_gale_vault: [['   ccc      ', '  c   c  a  ', ' c     c>>  ', '  c   c  a  ', '   ccc      '], { c: '#9ef0ff', a: '#e8f4ff', '>': '#ffffff' }],
    a_phase_shift: [['  cc    WW  ', ' c  c  W  W ', 'c    cW    W', ' c  c  W  W ', '  cc    WW  '], { c: '#8ad8ff', W: '#e8f8ff' }],
  });

  /* ───────── 신규 2갈래: 「성광」(15노드) · 「기동」(15노드) ───────── */
  const NEW_TREES = ['성광', '기동'];
  const NEW_NODES = [
    // ── 성광 (15노드 · 1~7줄) ──
    T('성광', 1, 'hl_spark', '성광의 불씨', 2, '원소 연계 폭발 피해 +18%.', { gate: 'hl1' }),
    T('성광', 1, 'hl_aura', '여명의 온기', 2, '하트가 1칸 늘고, MP 회복 +0.4/초.', { gate: 'hl1' }),
    T('성광', 2, 'hl_bond', '인연의 메아리', 2, '신뢰를 쌓은 인물마다 모든 피해 +1.2% (최대 +15%).'),
    T('성광', 2, 'hl_share', '나눔의 파동', 2, '회복 효과 +25%. 회복할 때 둘레 적에게 빛 피해가 퍼진다.'),
    T('성광', 2, 'as_dawn_prism', '스킬: 여명의 프리즘', 2, '스킬 「여명의 프리즘」 — 서리와 불꽃이 교차하는 빛 파동과 낙인.', { act: 'a_dawn_prism', need: { int: 4 } }),
    T('성광', 3, 'hl_ward', '성광 보호막', 3, '25초마다 피격 1회를 막는 성광 보호막을 자동으로 두른다.', { gate: 'hl3', need: { vit: 6 } }),
    T('성광', 3, 'hl_prism', '분광 연계', 3, '원소 연계 폭발이 터지면 MP 6과 기력 10을 돌려받는다.', { gate: 'hl3', need: { int: 6 } }),
    T('성광', 4, 'hl_sympathy', '서약의 공명', 3, '활성 교차 인연 쌍마다 치명타 +1% (최대 +12%), 마법 배율 +10%.', { need: { int: 8 } }),
    T('성광', 4, 'as_oath_blade', '스킬: 서약의 성검', 3, '스킬 「서약의 성검」 — 성광 참격과 함께 보호막 · 회복 획득.', { act: 'a_oath_blade', need: { str: 6 } }),
    T('성광', 5, 'hl_sanct', '성역의 잔광', 4, '체력이 절반 이하일 때 받는 피해 -14%, 회복 효과 +30%.', { gate: 'hl5', need: { vit: 12 } }),
    T('성광', 5, 'hl_brand', '성광 낙인', 4, '빛·원소 공격에 맞은 적이 4초간 낙인(받는 모든 피해 +14%).', { gate: 'hl5', need: { int: 12 } }),
    T('성광', 6, 'hl_grace', '여명의 축복', 5, '모든 스킬 재사용 대기 -12%, 원소 연계 폭발 피해 +25%.', { gate: 'hl6', need: { int: 18 } }),
    T('성광', 6, 'as_star_volley', '스킬: 별빛 일제사격', 5, '스킬 「별빛 일제사격」 — 일곱 줄기 관통 성광 화살과 낙인.', { act: 'a_star_volley', need: { dex: 12 } }),
    T('성광', 7, 'hl_god', '성광의 화신', 5, '모든 피해 +18%, 원소 연계 폭발 피해 +30%, 하트 1칸 추가.', { gate: 'hl7', need: { int: 22 } }),
    T('성광', 7, 'hl_dawn', '새벽의 서약자', 5, '받는 피해 -12%, 성광 보호막 주기 절반, 필살 게이지 충전 +25%.', { gate: 'hl7', need: { vit: 20 } }),

    // ── 기동 (15노드 · 1~7줄) ──
    T('기동', 1, 'mb_step', '경쾌한 보법', 2, '대쉬 속도 +15%, 대쉬 기력 소모 -15%.', { gate: 'mb1' }),
    T('기동', 1, 'mb_wind', '바람 타기', 2, '이동 속도 +8%, 구르기 무적 시간 +0.06초.', { gate: 'mb1' }),
    T('기동', 2, 'mb_after', '잔상 미끼', 2, '구르기 자리에 2초간 잔상이 남아 주변 적을 유인하고 폭발한다.'),
    T('기동', 2, 'mb_slide', '코너 가속', 2, '구르기 직후 1.2초 동안 첫 공격 피해 +28%, 이동 속도 +12%.'),
    T('기동', 2, 'as_shadow_step', '스킬: 그림자 보법', 2, '스킬 「그림자 보법」 — 적 등 뒤로 이동해 치명타 일격.', { act: 'a_shadow_step', need: { dex: 4 } }),
    T('기동', 3, 'mb_slow', '찰나의 틈', 3, '완벽 회피 시 짧은 슬로모션과 함께 모든 스킬 대기 -1.5초.', { gate: 'mb3', need: { dex: 6 } }),
    T('기동', 3, 'mb_flow', '기력 순환', 3, '처치 또는 치명타 시 기력 12를 즉시 돌려받는다.', { gate: 'mb3', need: { sta: 6 } }),
    T('기동', 4, 'mb_back', '등 뒤의 칼날', 3, '기절·묶인 적이나 등 뒤를 공격하면 치명타 +25%, 피해 +22%.', { need: { dex: 10 } }),
    T('기동', 4, 'as_gale_vault', '스킬: 질풍 도약사격', 3, '스킬 「질풍 도약사격」 — 옆뒤로 뛰며 관통 화살 세 발.', { act: 'a_gale_vault', need: { dex: 8 } }),
    T('기동', 5, 'mb_relay', '연쇄 회피', 4, '대쉬 재사용 대기 -20%, 구르기 직후 0.8초간 스킬 피해 +22%.', { gate: 'mb5', need: { sta: 12 } }),
    T('기동', 5, 'mb_keen', '예리한 가속', 4, '치명타 확률 +10%, 치명타 피해 +25%.', { gate: 'mb5', need: { dex: 12 } }),
    T('기동', 6, 'mb_phantom', '환영 보법', 5, '모든 스킬 대기 -15%, 완벽 회피 잔상이 둘레 적을 기절시킨다.', { gate: 'mb6', need: { dex: 18 } }),
    T('기동', 6, 'as_phase_shift', '스킬: 위상 도약', 5, '스킬 「위상 도약」 — 출발·도착 지점에 마력 충격파를 터뜨린다.', { act: 'a_phase_shift', need: { int: 10 } }),
    T('기동', 7, 'mb_god', '질풍의 화신', 5, '이동·대쉬 속도 +18%, 치명타 +12%, 모든 스킬 대기 -15%.', { gate: 'mb7', need: { dex: 22 } }),
    T('기동', 7, 'mb_zero', '무형의 그림자', 5, '대쉬 기력 소모 -40%, 구르기 무적 +0.12초, 완벽 회피 후 다음 공격 ×2.', { gate: 'mb7', need: { sta: 20 } }),
  ];

  D.TREES = D.TREES || ['검술', '궁술', '마법', '전환', '생존', '도구'];
  for (const tn of NEW_TREES) if (!D.TREES.includes(tn)) D.TREES.push(tn);
  for (const node of NEW_NODES) if (!SK.some((x) => x.id === node.id)) SK.push(node);
  SK.sort((a, b) => D.TREES.indexOf(a.tree) - D.TREES.indexOf(b.tree) || a.row - b.row);

  /* ───────── 기존 아웃라이어 밸런스 조정 & 설명 정돈 ───────── */
  const setDesc = (id, desc) => { const k = SK.find((x) => x.id === id); if (k) k.desc = desc; };
  setDesc('mg_over', 'MP가 80% 이상이면 마법 피해 ×1.45.');
  setDesc('tr_one', '무기 바꾸기를 봉인한다. 대신 든 무기 피해 +32%, 스킬 재사용 대기 -25%.');
  setDesc('tr_god', '바꾸는 틈이 없어지고, 스킬 재사용 대기 -15%, 바꿀 때마다 둘레에 강화된 충격파.');
  setDesc('sv_god', '하트 2칸이 늘고, 받는 피해 -5%.');
  setDesc('bw_god', '활 스킬이 화살을 쓰지 않고 재사용 대기 -35%, 화살 피해 +10%.');
  setDesc('mg_god', '주문 피해 +20%, 마법 스킬 재사용 대기 -15%, 적중 시 15% 확률로 MP 4 회복.');

  /* ───────── 갈래별 숙련 마일스톤 (3 / 5 / 7노드 투자) ───────── */
  const MASTERY_DEF = {
    검술: ['검 공격 +8%', '검 치명타 +8%', '검 스킬 대기 -12% · 피해 +12%'],
    궁술: ['활 공격 +8%', '화살 회수 +12% · 치명 +6%', '활 스킬 대기 -12% · 피해 +12%'],
    마법: ['마법 배율 +10%', '최대 MP +25 · 회복 +0.6', '마법 스킬 대기 -12% · 피해 +12%'],
    전환: ['기력 +15', '치명타 +6% · 원소연계 +15%', '모든 스킬 대기 -10% · 피해 +10%'],
    생존: ['하트 +1칸', '받는 피해 -6%', '하트 +1칸 · 받는 피해 -6%'],
    도구: ['기력 +15', '폭탄 피해 +20% · 치명 +5%', '모든 스킬 대기 -10% · 피해 +8%'],
    성광: ['원소연계 +15% · MP +15', '하트 +1칸 · 받는 피해 -5%', '모든 피해 +12% · 마법 +10%'],
    기동: ['기력 +20 · 대쉬 속도 +10%', '치명타 +8% · 대쉬 쿨 -12%', '모든 스킬 대기 -12% · 치명피해 +20%'],
  };
  const MASTERY_REQ = [3, 5, 7];

  function masteryOf(s, tree) {
    const list = SK.filter((x) => x.tree === tree);
    const total = list.length;
    const count = s && s.skills ? list.filter((x) => s.skills[x.id]).length : 0;
    const labels = MASTERY_DEF[tree] || ['기초 숙련', '심화 숙련', '극의 숙련'];
    const milestones = MASTERY_REQ.map((req, i) => ({
      req,
      label: labels[i],
      active: count >= req,
    }));
    const tier = count >= 7 ? 3 : count >= 5 ? 2 : count >= 3 ? 1 : 0;
    return { tree, count, total, tier, milestones };
  }

  /* ───────── 빌드 칭호 (archetypeOf) ───────── */
  const ARCH_MAP = {
    검술: { title: '성광의 검사', sub: '단련된 검기와 강인한 일격으로 전선을 뚫는 정면 돌파형', col: '#ff9678' },
    궁술: { title: '바람의 사수', sub: '원거리 관통과 예리한 치명타로 적을 꿰뚫는 정밀 사격형', col: '#ffe070' },
    마법: { title: '비전의 현자', sub: '원소 폭주와 광역 마법진으로 전장을 장악하는 술사형', col: '#8ac0ff' },
    전환: { title: '삼원의 무예가', sub: '검·활·마법을 쉼 없이 이어 치는 다재다능 전환형', col: '#d8b0ff' },
    생존: { title: '불굴의 수호자', sub: '견고한 방벽과 끈질긴 회복으로 끝까지 버티는 철벽형', col: '#8ae8a4' },
    도구: { title: '전장의 공병', sub: '폭탄·갈고리·등불의 변수로 흐름을 바꾸는 전술가형', col: '#f0cc6e' },
    성광: { title: '여명의 인도자', sub: '인연의 공명과 원소 연계로 빛의 서약을 펼치는 지원·연계형', col: '#fff0a8' },
    기동: { title: '질풍의 추격자', sub: '잔상과 배후 치명타, 완벽 회피로 적을 농락하는 고속 기동형', col: '#9ef0ff' },
  };
  const DUAL_MAP = {
    '검술+성광': { title: '새벽의 성기사', sub: '검격과 성광의 보호막으로 아군과 신념을 지키는 균형형', col: '#ffe496' },
    '검술+기동': { title: '그림자 검객', sub: '순간적인 보법과 배후 치명타로 승부를 가르는 고속 검술형', col: '#c8b8ff' },
    '궁술+기동': { title: '유성의 유격수', sub: '도약과 관통 화살로 전장을 누비는 기동 저격형', col: '#a8f0d8' },
    '마법+성광': { title: '성광의 대현자', sub: '원소 연계와 낙인으로 폭발적인 빛의 마법을 펼치는 극대화형', col: '#ffe8b8' },
    '전환+기동': { title: '환영의 결투가', sub: '무기 전환과 대쉬 잔상을 엮어 적의 틈을 파고드는 테크니션', col: '#b8e0ff' },
  };
  function archetypeOf(s) {
    const counts = D.TREES.map((tr) => ({ tr, n: masteryOf(s, tr).count })).sort((a, b) => b.n - a.n);
    if (!counts.length || counts[0].n === 0) {
      return { title: '여명의 여행자', sub: '아직 갈래를 정하지 않은 자유로운 개척자', col: '#cfc4a8' };
    }
    const [top, sec] = counts;
    if (sec && sec.n >= 3 && Math.abs(top.n - sec.n) <= 2) {
      const k1 = top.tr + '+' + sec.tr, k2 = sec.tr + '+' + top.tr;
      if (DUAL_MAP[k1]) return Object.assign({}, DUAL_MAP[k1]);
      if (DUAL_MAP[k2]) return Object.assign({}, DUAL_MAP[k2]);
    }
    return Object.assign({}, ARCH_MAP[top.tr] || { title: top.tr + '의 탐구자', sub: top.tr + ' 갈래를 중심으로 성장 중', col: '#f0cc6e' });
  }

  /* ───────── 갈래별 재설정 (respecTree) ───────── */
  const RESPEC_COST = 1200;
  function respecTree(s, tree) {
    if (!s || !tree || !D.TREES.includes(tree)) return { ok: false, reason: '올바르지 않은 갈래다.' };
    if (s.respecFree == null) s.respecFree = 1;
    const nodes = SK.filter((x) => x.tree === tree && s.skills && s.skills[x.id]);
    if (!nodes.length) return { ok: false, reason: '이 갈래에 배운 재능이 없다.' };
    const isFree = s.respecFree > 0;
    const cost = isFree ? 0 : RESPEC_COST;
    if (!isFree && (s.gold || 0) < cost) {
      return { ok: false, free: false, cost, reason: '골드가 모자란다 (필요: ' + cost + ').' };
    }
    if (isFree) s.respecFree = Math.max(0, s.respecFree - 1);
    else s.gold -= cost;

    let refundedPts = 0;
    const removedNodes = [];
    const removedActs = [];
    for (const k of nodes) {
      delete s.skills[k.id];
      refundedPts += k.cost || 0;
      removedNodes.push(k.id);
      if (k.id === 'tl_pouch' && s.ammo) {
        s.ammo.arrowsMax = Math.max(30, (s.ammo.arrowsMax || 30) - 10);
        s.ammo.bombsMax = Math.max(10, (s.ammo.bombsMax || 10) - 10);
      }
      if (k.id === 'bw_quiver' && s.ammo) {
        s.ammo.arrowsMax = Math.max(30, (s.ammo.arrowsMax || 30) - 30);
      }
      if (k.act && s.askills && s.askills[k.act]) {
        delete s.askills[k.act];
        removedActs.push(k.act);
        for (const t of [s.wskill, s.wskill2]) {
          for (const w in t || {}) if (t[w] === k.act) delete t[w];
        }
      }
    }
    s.pts = (s.pts || 0) + refundedPts;
    if (s.ammo) {
      s.ammo.arrows = Math.min(s.ammo.arrows || 0, s.ammo.arrowsMax || 30);
      s.ammo.bombs = Math.min(s.ammo.bombs || 0, s.ammo.bombsMax || 10);
    }
    if (G.st && G.st.derive) {
      const d = G.st.derive(s);
      if (s.hp > d.hpMax) s.hp = d.hpMax;
      if (s.mp > d.mpMax) s.mp = d.mpMax;
    }
    return { ok: true, tree, free: isFree, cost, refundedPts, removedNodes, removedActs };
  }

  /* ───────── 시너지 태그 추출 (tagsOf) ───────── */
  function tagsOf(skObj) {
    if (!skObj) return [];
    const txt = (skObj.name || '') + ' ' + (skObj.desc || '');
    const tags = [];
    const push = (t) => { if (!tags.includes(t)) tags.push(t); };
    if (skObj.act) push('#액티브');
    if (/원소|연계|불|얼음|화상|빙결|감전|독|프리즘|낙인/.test(txt)) push('#원소연계');
    if (/대쉬|구르기|이동|잔상|도약|보법|회피/.test(txt)) push('#대쉬');
    if (/인연|서약|공명|신뢰/.test(txt)) push('#인연공명');
    if (/치명타|배후|등 뒤|급소/.test(txt)) push('#치명타');
    if (/보호막|방벽|방패|피해 -|막는/.test(txt)) push('#보호막');
    if (/회복|하트|흡수|흡혈|치유|재생/.test(txt)) push('#회복');
    if (/기력/.test(txt)) push('#기력');
    if (/MP|마력|주문/.test(txt)) push('#마력');
    if (/바꾸|전환|무기/.test(txt)) push('#전환');
    if (/폭탄|갈고리|등불|거울|도구/.test(txt)) push('#도구');
    if (/기절|묶|느려|슬로모션/.test(txt)) push('#제어');
    if (/재사용 대기|대기 -/.test(txt)) push('#쿨감');
    if (!tags.length && skObj.tree) push('#' + skObj.tree);
    return tags.slice(0, 4);
  }

  /* ───────── derive / dmgMod / cdK / onSwap / onPerfect 안전 체이닝 ───────── */
  const der0 = G.st.derive;
  G.st.derive = function (s) {
    const d = der0.apply(this, arguments);
    if (!s || !s.skills) return d;
    const h = (id) => hasOn(s, id);
    const ms = (tr) => masteryOf(s, tr).tier;

    // 8갈래 숙련 마일스톤(3/5/7)
    const mSw = ms('검술'), mBw = ms('궁술'), mMg = ms('마법'), mTr = ms('전환');
    const mSv = ms('생존'), mTl = ms('도구'), mHl = ms('성광'), mMb = ms('기동');

    if (mSw >= 1) d.atk *= 1.08;
    if (mSw >= 2 && SN && SN.cur(s) === 'sword') d.crit = (d.crit || 0) + 0.08;
    if (mBw >= 1) d.bowAtk *= 1.08;
    if (mBw >= 2) { d.arrowRet = Math.min(0.85, (d.arrowRet || 0) + 0.12); d.crit = (d.crit || 0) + 0.06; }
    if (mMg >= 1) d.magMul *= 1.1;
    if (mMg >= 2) { d.mpMax += 25; d.mpRegen = (d.mpRegen || 0) + 0.6; }
    if (mTr >= 1) d.stamMax += 15;
    if (mTr >= 2) { d.crit = (d.crit || 0) + 0.06; d.comboMul = (d.comboMul || 1) * 1.15; }
    if (mSv >= 1) d.hpMax += 4;
    if (mSv >= 2) d.def *= 0.94;
    if (mSv >= 3) { d.hpMax += 4; d.def *= 0.94; }
    if (mTl >= 1) d.stamMax += 15;
    if (mTl >= 2) d.crit = (d.crit || 0) + 0.05;
    if (mHl >= 1) { d.comboMul = (d.comboMul || 1) * 1.15; d.mpMax += 15; }
    if (mHl >= 2) { d.hpMax += 4; d.def *= 0.95; }
    if (mHl >= 3) d.magMul *= 1.1;
    if (mMb >= 1) { d.stamMax += 20; d.rollSpdMul = (d.rollSpdMul || 1) * 1.1; }
    if (mMb >= 2) { d.crit = (d.crit || 0) + 0.08; d.rollCdMul = (d.rollCdMul || 1) * 0.88; }
    if (mMb >= 3) d.critDmg = (d.critDmg || 1.6) + 0.2;

    // 기존 아웃라이어 정렬 (sv_god)
    if (h('sv_god')) d.def *= 0.95;

    // 성광 개별 재능
    if (h('hl_spark')) d.comboMul = (d.comboMul || 1) * 1.18;
    if (h('hl_aura')) { d.hpMax += 4; d.mpRegen = (d.mpRegen || 0) + 0.4; }
    if (h('hl_share')) d.herb = (d.herb || 1) * 1.25;
    if (h('hl_sympathy')) {
      const pairs = (G.relWeb && G.relWeb.allStates) ? G.relWeb.allStates(s).filter((x) => x.state === 'trust' || x.state === 'resonance').length : 0;
      d.crit = (d.crit || 0) + Math.min(0.12, pairs * 0.01);
      d.magMul *= 1.1;
    }
    if (h('hl_sanct') && s.hp <= d.hpMax / 2) { d.def *= 0.86; d.herb = (d.herb || 1) * 1.3; }
    if (h('hl_grace')) d.comboMul = (d.comboMul || 1) * 1.25;
    if (h('hl_god')) { d.hpMax += 4; d.comboMul = (d.comboMul || 1) * 1.3; }
    if (h('hl_dawn')) d.def *= 0.88;

    // 기동 개별 재능
    if (h('mb_step')) { d.rollSpdMul = (d.rollSpdMul || 1) * 1.15; d.rollCost *= 0.85; }
    if (h('mb_wind')) d.rollIframes = (d.rollIframes || 0.25) + 0.06;
    if (h('mb_relay')) d.rollCdMul = (d.rollCdMul || 1) * 0.8;
    if (h('mb_keen')) { d.crit = (d.crit || 0) + 0.1; d.critDmg = (d.critDmg || 1.6) + 0.25; }
    if (h('mb_god')) { d.rollSpdMul = (d.rollSpdMul || 1) * 1.18; d.crit = (d.crit || 0) + 0.12; }
    if (h('mb_zero')) { d.rollCost *= 0.6; d.rollIframes = (d.rollIframes || 0.25) + 0.12; }

    return d;
  };

  // 스킬 재사용 대기 체이닝
  const cdK0 = SN && SN.cdK;
  if (SN) {
    SN.cdK = function (s, w) {
      let k = cdK0 ? cdK0.apply(this, arguments) : 1;
      if (!s || !s.skills) return k;
      if (hasOn(s, 'tr_god')) k *= 0.85;
      if (w === 'magic' && hasOn(s, 'mg_god')) k *= 0.85;
      if (hasOn(s, 'hl_grace')) k *= 0.88;
      if (hasOn(s, 'mb_phantom')) k *= 0.85;
      if (hasOn(s, 'mb_god')) k *= 0.85;
      // 마일스톤 tier 3
      if (w === 'sword' && masteryOf(s, '검술').tier >= 3) k *= 0.88;
      if (w === 'bow' && masteryOf(s, '궁술').tier >= 3) k *= 0.88;
      if (w === 'magic' && masteryOf(s, '마법').tier >= 3) k *= 0.88;
      if (masteryOf(s, '전환').tier >= 3) k *= 0.9;
      if (masteryOf(s, '도구').tier >= 3) k *= 0.9;
      if (masteryOf(s, '기동').tier >= 3) k *= 0.88;
      return k;
    };
  }

  // 피해 보정 체이닝 (아웃라이어 조정 + 성광/기동 효과 + 마일스톤)
  const mod0 = C.dmgMod;
  const SRCW = { sword: 'sword', spin: 'sword', dash: 'sword', beam: 'sword', arrow: 'bow', spell: 'magic' };
  C.dmgMod = function (e, info, amt) {
    let k = mod0 ? mod0.apply(this, arguments) : 1;
    if (k === 0) return 0;
    const s = S(), p = W() && W().player;
    if (!s || !s.skills) return k;
    const d = G.st.derive(s);
    const w = (info && (info.w || SRCW[info.src])) || null;
    const now = (W() && W().t) || 0;

    // 기존 아웃라이어 조정
    if (info.src === 'spell' && hasOn(s, 'mg_over') && s.mp >= d.mpMax * 0.8) k *= (1.45 / 1.8);
    if (hasOn(s, 'tr_one') && w) k *= (1.32 / 1.4);
    if (w === 'bow' && hasOn(s, 'bw_god')) k *= 1.1;

    // 갈래 숙련 tier 3 피해 보너스
    if (info.skill && w === 'sword' && masteryOf(s, '검술').tier >= 3) k *= 1.12;
    if (info.skill && w === 'bow' && masteryOf(s, '궁술').tier >= 3) k *= 1.12;
    if (info.skill && w === 'magic' && masteryOf(s, '마법').tier >= 3) k *= 1.12;
    if (masteryOf(s, '전환').tier >= 3) k *= 1.1;
    if (masteryOf(s, '도구').tier >= 3) k *= 1.08;
    if (info.src === 'bomb' && masteryOf(s, '도구').tier >= 2) k *= 1.2;
    if (masteryOf(s, '성광').tier >= 3) k *= 1.12;

    // 성광 개별 피해 효과
    if (hasOn(s, 'hl_bond')) {
      let trustCnt = 0;
      for (const cid in s.bond || {}) if ((s.bond[cid] || 0) >= 2) trustCnt++;
      k *= 1 + Math.min(0.15, trustCnt * 0.012);
    }
    if (hasOn(s, 'hl_brand') && (info.el === 'light' || info.el === 'fire' || info.el === 'ice' || info.el === 'bolt' || info.el === 'poison')) {
      applyBrand(e, 4);
    }
    if (e && e._dawnBrand && now < e._dawnBrand) k *= 1.14;
    if (hasOn(s, 'hl_god')) k *= 1.18;

    // 기동 개별 피해 효과
    if (p && hasOn(s, 'mb_slide') && p._rollSlideT > 0 && now - RT.lastSwapHitAt > 0.25) {
      RT.lastSwapHitAt = now; p._rollSlideT = 0;
      k *= 1.28;
      safeFloat(e.x, e.y - 24, '가속 타격!', '#9ef0ff', { life: 0.55 });
    }
    if (p && hasOn(s, 'mb_relay') && p._rollRelayT > 0 && info.skill) k *= 1.22;
    if (hasOn(s, 'mb_back') && e) {
      const stunned = (e.stunT || 0) > 0 || (e.freezeT || 0) > 0;
      let behind = false;
      if (p && e.face) {
        const dx = p.x - e.x, dy = p.y - e.y;
        behind = dx * e.face[0] + dy * e.face[1] < 0;
      }
      if (stunned || behind) {
        k *= 1.22;
        if (!info.crit && Math.random() < 0.25) info.crit = true;
      }
    }
    if (p && hasOn(s, 'mb_zero') && p._zeroNext) { p._zeroNext = false; k *= 2.0; safeFloat(e.x, e.y - 28, '무형 일격!', '#e8f8ff', { life: 0.65 }); }

    return k;
  };

  // 전환 궁극 tr_god 충격파 소폭 상향
  if (SN) {
    const swap0 = SN.onSwap;
    SN.onSwap = function (p, s, from, to) {
      if (swap0) swap0.apply(this, arguments);
      if (hasOn(s, 'tr_god') && p) {
        const d = G.st.derive(s);
        for (const e of near(p.x, p.y, 52)) {
          const [nx, ny] = U.norm(e.x - p.x, e.y - p.y);
          C.damage(e, Math.max(d.atk, d.bowAtk) * 0.25, { src: 'special', w: to, kx: nx, ky: ny, power: 0.9 });
        }
        safeRing(p.x, p.y - 6, '#ffe690', 52, 0.34, 2);
      }
    };
  }

  // 원소 연계 폭발 시 성광 「분광 연계」 환급
  const combo0 = C.onComboCheck;
  C.onComboCheck = function (e, info, dmg, d) {
    const prevCd = e && e._comboCd;
    if (combo0) combo0.apply(this, arguments);
    if (e && e._comboCd && e._comboCd !== prevCd && sk('hl_prism')) {
      const s = S(), p = W() && W().player;
      if (s && d) s.mp = Math.min(d.mpMax, s.mp + 6);
      if (p) p.stamina = Math.min(p.staminaMax, p.stamina + 10);
    }
  };

  // 완벽 회피 훅 (찰나의 틈 · 환영 보법 · 무형의 그림자)
  const pf0 = C.onPerfect;
  C.onPerfect = function (p) {
    if (pf0) pf0.apply(this, arguments);
    const s = S();
    if (!s || !s.skills || !p) return;
    if (hasOn(s, 'mb_slow')) {
      safeSlow(0.35, 0.45);
      if (SN && SN.ST && SN.ST.cd) {
        for (const id in SN.ST.cd) if (SN.ST.cd[id] > 0) SN.ST.cd[id] = Math.max(0, SN.ST.cd[id] - 1.5);
      }
      safeFloat(p.x, p.y - 32, '찰나의 틈!', '#9ef0ff', { life: 0.65 });
    }
    if (hasOn(s, 'mb_phantom')) {
      for (const e of near(p.x, p.y, 56)) e.stunT = Math.max(e.stunT || 0, e.boss ? 0.5 : 1.5);
      safeRing(p.x, p.y - 6, '#c49bff', 56, 0.35, 2);
    }
    if (hasOn(s, 'mb_zero')) p._zeroNext = true;
  };

  // 처치 시 기력 순환
  const kill0 = C.onKill;
  C.onKill = function (e, info) {
    if (kill0) kill0.apply(this, arguments);
    const p = W() && W().player;
    if (p && sk('mb_flow')) p.stamina = Math.min(p.staminaMax, p.stamina + 12);
  };

  // 매 프레임: 성광 보호막 재생 · 잔상 미끼 · 구르기 가속 · 이동속도
  const up0 = C.update;
  let lastState = null, lastHp = null;
  C.update = function (dt) {
    const r = up0 ? up0.apply(this, arguments) : undefined;
    const p = W() && W().player, s = S();
    if (!p || !s || !s.skills) return r;

    // 성광 보호막 자동 생성
    if (hasOn(s, 'hl_ward')) {
      RT.shieldCd -= dt;
      if (RT.shieldCd <= 0 && !p.barrier) {
        p.barrier = 1;
        RT.shieldCd = hasOn(s, 'hl_dawn') ? 12.5 : 25;
        safeRing(p.x, p.y - 8, '#ffe690', 20, 0.38, 2);
      }
    }
    // 나눔의 파동: 체력이 증가했을 때 주변 적에게 빛 피해
    if (lastHp != null && s.hp > lastHp && hasOn(s, 'hl_share')) {
      const d = G.st.derive(s);
      for (const e of near(p.x, p.y, 58)) {
        C.damage(e, Math.max(2, d.atk * 0.7), { src: 'spell', w: 'magic', el: 'light', proc: true, kx: 0, ky: 0 });
      }
      safeRing(p.x, p.y - 6, '#fff0a8', 58, 0.35, 2);
    }
    lastHp = s.hp;

    // 구르기 시작 감지 (잔상 미끼 · 코너 가속 · 연쇄 회피)
    if (p.state === 'roll' && lastState !== 'roll') {
      if (hasOn(s, 'mb_after')) spawnDecoy(p, p.x, p.y, 2.0, G.st.derive(s).atk * 0.75);
      if (hasOn(s, 'mb_slide')) p._rollSlideT = 1.2;
      if (hasOn(s, 'mb_relay')) p._rollRelayT = 0.8;
    }
    lastState = p.state;
    if (p._rollSlideT > 0) p._rollSlideT -= dt;
    if (p._rollRelayT > 0) p._rollRelayT -= dt;

    // 이동 속도 보정
    if (p.baseSpeed) {
      let spdK = 1;
      if (hasOn(s, 'mb_wind')) spdK *= 1.08;
      if (hasOn(s, 'mb_god')) spdK *= 1.18;
      if (p._rollSlideT > 0 && hasOn(s, 'mb_slide')) spdK *= 1.12;
      if (spdK > 1) p.speed = Math.max(p.speed, p.baseSpeed * spdK);
    }

    // 잔상 미끼 업데이트
    for (let i = RT.decoys.length - 1; i >= 0; i--) {
      const dc = RT.decoys[i];
      dc.t += dt;
      if (dc.t >= dc.life && !dc.burst) {
        dc.burst = true;
        safeRing(dc.x, dc.y - 6, '#8ad8ff', 38, 0.32, 2);
        safeSparks(dc.x, dc.y - 8, 8, '#c8f0ff', 90);
        for (const e of near(dc.x, dc.y, 40)) {
          C.damage(e, Math.max(2, dc.dmg || 4), { src: 'special', el: 'light', proc: true, kx: 0, ky: 0 });
        }
        RT.decoys.splice(i, 1);
      }
    }
    return r;
  };

  // 세이브 지연 초기화
  const mig0 = P.migrate;
  P.migrate = function (s) {
    s = mig0.apply(this, arguments);
    if (s.respecFree == null) s.respecFree = 1;
    return s;
  };
  const fresh0 = G.st.fresh;
  G.st.fresh = function () {
    const s = fresh0.apply(this, arguments);
    s.respecFree = 1;
    return s;
  };

  // 상점 배치: 기술서 6종
  const addShop = (sh, id) => { if (D.SHOPS && D.SHOPS[sh] && !D.SHOPS[sh].items.includes(id)) D.SHOPS[sh].items.push(id); };
  addShop('white', 'sb_a_dawn_prism');
  addShop('rainbow', 'sb_a_oath_blade');
  addShop('colorful', 'sb_a_star_volley');
  addShop('black', 'sb_a_shadow_step');
  addShop('yellow', 'sb_a_gale_vault');
  addShop('purple', 'sb_a_phase_shift');

  G.skillTreeEx = {
    version: 'p6',
    NEW_TREES,
    NEW_NODES,
    NEW_ACTIVES,
    RESPEC_COST,
    masteryOf,
    archetypeOf,
    respecTree,
    tagsOf,
  };
})();
