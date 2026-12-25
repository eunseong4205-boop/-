/* 던전 고유 유물 10종 · 장비 세트 효과 5종 · 대쉬 발동 특수 장비 4종 · 전술 소모품 8종 · 스킬 각성석 */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, D = G.data, C = G.combat, E = G.ent;
  const W = () => G.world;
  const S = () => G.state;
  const sfx = (k) => G.audio && G.audio.sfx(k);

  const I = D.ITEMS;
  const addItem = (id, o) => { I[id] = Object.assign({ id, price: 0, desc: '' }, o); return I[id]; };

  /* ── 1) 스킬 강화 재료 ── */
  addItem('skill_shard', { type: 'key', grade: 4, name: '스킬 각성석', price: 2200, desc: '던전 정예 수호자와 보스에게서 얻는 결정. [스킬] 탭에서 스킬 숙련 ★을 즉시 1단계 올린다.' });

  /* ── 2) 던전 고유 유물 10종 (rl_d1 ~ rl_d9, rl_d11) ── */
  addItem('rl_d1', { type: 'acc', grade: 3, name: '세계수 뿌리 반지', relic: 'd1', fx: { vit: 2, regen: 0.6 }, desc: '[뿌리굴 유물] 체력 +2 · 가만히 있으면 체력이 천천히 찬다.' });
  addItem('rl_d2', { type: 'acc', grade: 3, name: '황금 광맥의 심장', relic: 'd2', fx: { str: 3, gold: 0.35 }, desc: '[황금 광산 유물] 힘 +3 · 골드 획득 +35%.' });
  addItem('rl_d3', { type: 'acc', grade: 3, name: '해신의 진주 팔찌', relic: 'd3', fx: { sta: 3, iceDmg: 0.15 }, desc: '[해저 동굴 유물] 기력 +3 · 얼음 피해 +15%.' });
  addItem('rl_d4', { type: 'acc', grade: 4, name: '태양의 인장', relic: 'd4', fx: { str: 3, int: 3, fireDmg: 0.18 }, desc: '[태양 피라미드 유물] 힘 · 지력 +3 · 불 피해 +18%.' });
  addItem('rl_d5', { type: 'acc', grade: 4, name: '역전 거울 펜던트', relic: 'd5', fx: { int: 4, echo: 0.12 }, desc: '[거꾸로 선 탑 유물] 지력 +4 · 마법 메아리 확률 +12%.' });
  addItem('rl_d6', { type: 'acc', grade: 4, name: '천공의 깃털 브로치', relic: 'd6', fx: { dex: 4, moveSpd: 0.10 }, desc: '[구름 신전 유물] 솜씨 +4 · 이동 · 대쉬 속도 +10%.' });
  addItem('rl_d7', { type: 'acc', grade: 4, name: '영원 서리의 핵', relic: 'd7', fx: { vit: 4, int: 3, frostHit: 0.2 }, desc: '[서리 무덤 유물] 체력 +4 · 지력 +3 · 공격 시 20% 빙결.' });
  addItem('rl_d8', { type: 'acc', grade: 4, name: '은빛 공명석', relic: 'd8', fx: { str: 4, vit: 3, perfectBlast: 1 }, desc: '[은빛 광맥 유물] 힘 +4 · 체력 +3 · 완벽 회피 시 빛 충격파.' });
  addItem('rl_d9', { type: 'acc', grade: 5, name: '밤의 군주 문장', relic: 'd9', fx: { dex: 5, crit: 0.1, nightAtk: 0.15 }, desc: '[녹턴의 성 유물] 솜씨 +5 · 치명타 +10% · 밤/던전 공격 +15%.' });
  addItem('rl_d11', { type: 'acc', grade: 5, name: '성좌 동력 코어', relic: 'd11', fx: { str: 3, vit: 3, sta: 3, int: 3, dex: 3, special: 0.25 }, desc: '[정거장 심층 유물] 모든 능력치 +3 · 필살 게이지 +25%.' });

  /* ── 3) 대쉬/이동 발동 특수 장비 4종 ── */
  addItem('ac_dash_bolt', { type: 'acc', grade: 3, name: '뇌전 질주 부적', price: 4200, dashFx: 'bolt', fx: { sta: 2 }, desc: '[대쉬 발동] 구르기 경로에 번개 스파크를 남겨 적 감전 · 빙결 시 초전도 연계!' });
  addItem('ac_dash_frost', { type: 'acc', grade: 3, name: '서리 걸음 박차', price: 4400, dashFx: 'frost', fx: { vit: 2 }, desc: '[대쉬 발동] 대쉬 출발 자리에 냉기 장판을 남겨 추격 적을 얼린다.' });
  addItem('ac_dash_mirage', { type: 'acc', grade: 4, name: '환영 분신 망토', price: 7800, dashFx: 'mirage', fx: { dex: 3 }, desc: '[대쉬 발동] 출발 자리에 0.6초 뒤 터지는 빛 분신을 남겨 범위 피해!' });
  addItem('ac_dash_gale', { type: 'acc', grade: 4, name: '질풍의 발목 고리', price: 6800, dashFx: 'gale', fx: { sta: 3, roll: 0.15 }, desc: '[대쉬 발동] 대쉬 종료 시 2초간 이동 · 공격 속도 +22%.' });

  /* ── 4) 장비 세트 효과 5종 (G.sets) ── */
  const SETS = {
    dawn: {
      name: '새벽의 서약',
      pieces: ['sw_start', 'sw_dawn', 'sw_light', 'sh_aegis', 'ac_feather', 'rl_d4'],
      b2: { desc: '2세트: 공속 +10% · 기력 +20', fx: { speed: 0.1, stamina: 20 } },
      b3: { desc: '3세트: 필살 충전 +25% · 타격 시 빛 추가타', fx: { special: 0.25 }, bonus: { dawnSmite: true } },
    },
    forge: {
      name: '용광로 대장장이',
      pieces: ['sw_iron', 'sw_flame', 'sw_ember', 'ar_heat', 'rl_d2'],
      b2: { desc: '2세트: 힘 +4 · 불 피해 +25%', fx: { str: 4 }, bonus: { fireDmg: 1.25 } },
      b3: { desc: '3세트: 3번째 타격마다 화염 충격파 폭발', bonus: { forgeNova: true } },
    },
    paladin: {
      name: '은빛 성기사',
      pieces: ['sw_silver', 'ar_knight', 'sh_iron', 'sh_mirror', 'rl_d8'],
      b2: { desc: '2세트: 체력 +5 · 받는 피해 -10%', fx: { vit: 5 }, bonus: { defMul: 0.9 } },
      b3: { desc: '3세트: 막기/완벽 회피 시 주변 적 기절 + 빛 반격', bonus: { paladinCounter: true } },
    },
    star: {
      name: '별빛 마도사',
      pieces: ['ar_star', 'ar_mage', 'bw_star', 'ac_star', 'ac_mp', 'rl_d5', 'rl_d11'],
      b2: { desc: '2세트: 지력 +5 · MP 소모 -15%', fx: { int: 5 }, bonus: { mpCostMul: 0.85 } },
      b3: { desc: '3세트: 원소 연계 폭발 피해 +35%', bonus: { combo: 1.35 } },
    },
    night: {
      name: '밤의 그림자',
      pieces: ['ar_shadow', 'sw_moon', 'bw_moon', 'ac_dash_mirage', 'rl_d9'],
      b2: { desc: '2세트: 솜씨 +5 · 치명타 +8%', fx: { dex: 5, crit: 0.08 } },
      b3: { desc: '3세트: 대쉬 직후 2.5초 첫 공격 확정 치명타!', bonus: { nightAmbush: true } },
    },
  };

  function equipIds(s) {
    if (!s || !s.equip) return [];
    return Object.values(s.equip).filter(Boolean);
  }
  function activeList(s) {
    const eq = equipIds(s), out = [];
    for (const [id, st] of Object.entries(SETS)) {
      const count = st.pieces.filter((p) => eq.includes(p)).length;
      if (count >= 2) {
        const descs = [st.b2.desc];
        if (count >= 3) descs.push(st.b3.desc);
        out.push({ id, name: st.name, count, max: 3, descs, active2: true, active3: count >= 3 });
      }
    }
    return out;
  }
  function setBonusOf(s) {
    const eq = equipIds(s), bonus = { str: 0, vit: 0, sta: 0, int: 0, dex: 0, stamina: 0, speed: 0, crit: 0, special: 0, defMul: 1, mpCostMul: 1, combo: 1, fireDmg: 1, dawnSmite: false, forgeNova: false, paladinCounter: false, nightAmbush: false };
    for (const st of Object.values(SETS)) {
      const count = st.pieces.filter((p) => eq.includes(p)).length;
      if (count >= 2) {
        Object.entries(st.b2.fx || {}).forEach(([k, v]) => bonus[k] = (bonus[k] || 0) + v);
        if (st.b2.bonus) { if (st.b2.bonus.defMul) bonus.defMul *= st.b2.bonus.defMul; if (st.b2.bonus.mpCostMul) bonus.mpCostMul *= st.b2.bonus.mpCostMul; if (st.b2.bonus.fireDmg) bonus.fireDmg *= st.b2.bonus.fireDmg; if (st.b2.bonus.combo) bonus.combo *= st.b2.bonus.combo; }
      }
      if (count >= 3) {
        Object.entries(st.b3.fx || {}).forEach(([k, v]) => bonus[k] = (bonus[k] || 0) + v);
        if (st.b3.bonus) Object.assign(bonus, st.b3.bonus);
      }
    }
    return bonus;
  }

  /* ── 5) 전술 소모품 8종 (tc_*) ── */
  addItem('tc_smoke', { type: 'use', tactical: true, grade: 2, name: '연막탄', price: 110, desc: '8초간 짙은 연막을 펼쳐 적의 시야를 가리고 대쉬 속도를 높인다.' });
  addItem('tc_dash_tonic', { type: 'use', tactical: true, grade: 2, name: '질주 비약', price: 130, desc: '45초간 이동 · 대쉬 속도 +22% 및 기력 회복 가속.' });
  addItem('tc_oil_fire', { type: 'use', tactical: true, grade: 2, name: '화염 연마유', price: 140, desc: '60초간 무기/화살에 불꽃 부여(화상 + 폭염/부식/증기 연계 시동).' });
  addItem('tc_oil_ice', { type: 'use', tactical: true, grade: 2, name: '서리 연마유', price: 140, desc: '60초간 무기/화살에 냉기 부여(빙결 + 초전도/증기 연계 시동).' });
  addItem('tc_oil_bolt', { type: 'use', tactical: true, grade: 2, name: '뇌전 연마유', price: 160, desc: '60초간 무기/화살에 뇌전 부여(감전 + 초전도 연계 시동).' });
  addItem('tc_scroll_reveal', { type: 'use', tactical: true, grade: 3, name: '진실의 두루마리', price: 180, desc: '현재 지도의 숨은 벽 · 상자 · 눈 스위치를 빛기둥으로 12초간 표시.' });
  addItem('tc_warhorn', { type: 'use', tactical: true, grade: 3, name: '전장의 뿔피리', price: 240, desc: '주변 적을 2초간 기절시키고 30초간 공격력 +25% · 필살 게이지 +25.' });
  addItem('tc_caltrops', { type: 'use', tactical: true, grade: 2, name: '가시 덫 키트', price: 120, desc: '발밑에 12초간 마름쇠 덫을 깐다. 밟은 적은 지속 피해 + 둔화.' });

  class CaltropField extends E.Ent {
    constructor(o) { super(Object.assign({ kind: 'caltrop', solid: false, sortBias: -40, life: 12, tick: 0 }, o)); }
    update(dt, Wd) {
      this.t += dt; this.tick -= dt;
      if (this.t >= this.life) { this.dead = true; return; }
      if (this.tick <= 0) {
        this.tick = 0.55;
        const dmg = Math.max(2, G.st.derive(S()).atk * 0.5);
        for (const f of Wd.awake()) {
          if (!f.foe || f.dead || f.dying) continue;
          if (U.dist(this.x, this.y, f.x, f.y) < 28) {
            f.stunT = Math.max(f.stunT || 0, 0.25);
            C.damage(f, dmg, { src: 'skill', skill: true, dot: true, kx: 0, ky: 0 });
          }
        }
      }
    }
    drawShadow(g, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      g.save(); g.globalAlpha = Math.max(0.25, 1 - this.t / this.life);
      g.fillStyle = '#c8ccd8';
      for (const [dx, dy] of [[-10, -4], [0, -6], [10, -2], [-6, 4], [6, 5], [14, -5], [-14, 2]]) {
        g.fillRect(x + dx, y + dy, 2, 2); g.fillStyle = '#ffffff'; g.fillRect(x + dx, y + dy - 1, 1, 1); g.fillStyle = '#c8ccd8';
      }
      g.restore();
    }
    draw() {}
  }

  function useTactical(id, it, s, d) {
    const Wd = W(), p = Wd && Wd.player;
    if (!p || !G.st.take(s, id, 1)) return false;
    const toast = (msg) => G.ui && G.ui.toast(msg, 'gold');
    if (id === 'tc_smoke') {
      s.buffs.push({ tag: 'smoke', until: s.t + 8, haste: 1.2, col: '#b8b8c8' });
      p.inv = Math.max(p.inv, 1.0);
      G.fx && G.fx.ring(p.x, p.y - 6, '#d8d8e8', 42, 0.8, 3);
      for (let i = 0; i < 16; i++) G.fx && G.fx.part({ x: p.x + (Math.random() - 0.5) * 28, y: p.y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 18, vy: -12, vz: 10, g: 5, life: 1.2, col: '#c8c8d8', size: 4, shape: 'smoke' });
      sfx('roll'); toast('연막탄 전개! 8초간 적의 눈을 흐리고 가속!');
    } else if (id === 'tc_dash_tonic') {
      s.buffs.push({ tag: 'dash_tonic', until: s.t + 45, haste: 1.22, stamina: 1.5, col: '#8ae8a0' });
      sfx('heal'); toast('질주 비약 복용! 45초간 이동 · 대쉬 +22%!');
    } else if (id === 'tc_oil_fire' || id === 'tc_oil_ice' || id === 'tc_oil_bolt') {
      const el = id === 'tc_oil_fire' ? 'fire' : id === 'tc_oil_ice' ? 'ice' : 'bolt';
      const nm = { fire: '화염', ice: '서리', bolt: '뇌전' }[el];
      const col = { fire: '#ff8a3a', ice: '#8ad8ff', bolt: '#ffe066' }[el];
      s.buffs = (s.buffs || []).filter((b) => b.tag !== 'weapon_oil');
      s.buffs.push({ tag: 'weapon_oil', el, until: s.t + 60, col });
      G.fx && G.fx.castCircle(p.x, p.y - 2, col, 24, 0.6);
      sfx('magic'); toast(nm + ' 연마유 도포! 60초간 ' + nm + ' 속성 부여!');
    } else if (id === 'tc_scroll_reveal') {
      let found = 0;
      for (const e of Wd.ents) {
        if ((e.bombable || e.kind === 'crack' || e.hidden || (e.constructor && e.constructor.name === 'SecretEye')) && !e.dead && !e.opened) {
          found++;
          G.fx && G.fx.ring(e.x, e.y - 6, '#ffe066', 28, 2.0, 2);
          G.fx && G.fx.line({ x0: e.x, y0: e.y - 70, x1: e.x, y1: e.y, w: 3, col: '#ffe066', life: 2.5, glow: true });
        }
      }
      sfx('discover'); toast(found ? '숨겨진 장치 ' + found + '곳이 빛기둥으로 드러났다!' : '이 근처에는 숨겨진 장치가 없다.');
    } else if (id === 'tc_warhorn') {
      s.buffs.push({ tag: 'warhorn', until: s.t + 30, atk: 1.25, col: '#ffbf47' });
      if (C.addSpecial) C.addSpecial(25);
      for (const f of Wd.awake()) {
        if (f.foe && !f.dead && U.dist(p.x, p.y, f.x, f.y) < 110) f.stunT = Math.max(f.stunT || 0, 2.0);
      }
      Wd.shake(3.5, 0.35);
      G.fx && G.fx.ring(p.x, p.y - 6, '#ffbf47', 96, 0.55, 3);
      sfx('crit'); toast('전장의 뿔피리! 주변 적 기절 · 30초간 공격 +25%!');
    } else if (id === 'tc_caltrops') {
      Wd.add(new CaltropField({ x: p.x, y: p.y }));
      sfx('clank'); toast('발밑에 가시 덫을 펼쳤다! (12초)');
    }
    void d;
    return true;
  }

  /* ── 6) derive(s) 확장: 유물 · 세트 효과 · 연마유 원소 통합 ── */
  const prevDerive = G.st.derive;
  G.st.derive = function (s) {
    const d = prevDerive.apply(this, arguments);
    if (!s || !s.equip) return d;
    const sb = setBonusOf(s);
    const eq = equipIds(s);
    d.setBonus = sb;
    if (sb.str) d.stats.str += sb.str;
    if (sb.vit) d.stats.vit += sb.vit;
    if (sb.sta) d.stats.sta += sb.sta;
    if (sb.int) d.stats.int += sb.int;
    if (sb.dex) d.stats.dex += sb.dex;
    if (sb.stamina) d.stamMax += sb.stamina;
    if (sb.crit) d.crit = Math.min(0.85, d.crit + sb.crit);
    if (sb.speed) d.swing = Math.max(0.45, d.swing * (1 - sb.speed));
    if (sb.special) d.specialMul *= 1 + sb.special;
    if (sb.defMul !== 1) d.def *= sb.defMul;
    if (sb.mpCostMul !== 1) d.mpCost *= sb.mpCostMul;
    // 연마유 속성 부여
    const oil = (s.buffs || []).find((b) => b.tag === 'weapon_oil' && b.until > s.t);
    if (oil && oil.el) { d.el = oil.el; d.bowEl = oil.el; }
    // 대쉬 발동 장비 틴트
    if (eq.includes('ac_dash_bolt')) d.dashTint = '#ffe066';
    else if (eq.includes('ac_dash_frost')) d.dashTint = '#8ad8ff';
    else if (eq.includes('ac_dash_mirage')) d.dashTint = '#d8a8ff';
    else if (eq.includes('ac_dash_gale')) d.dashTint = '#7ee89a';
    // 천공의 깃털 브로치(d6 유물) 이동·대쉬 속도 +10%
    if (eq.includes('rl_d6')) { d.moveSpdMul = (d.moveSpdMul || 1) * 1.1; d.rollSpdMul = (d.rollSpdMul || 1) * 1.1; }
    // 역전 거울 펜던트(d5 유물) 마법 메아리 +12%
    if (eq.includes('rl_d5')) d.echo = Math.min(0.65, (d.echo || 0) + 0.12);
    // 밤의 군주 문장(d9 유물) 던전/밤 공격 +15%
    const m = W() && W().map;
    if (eq.includes('rl_d9') && ((m && m.dungeon) || (G.story && G.story.nightFactor && G.story.nightFactor() > 0.3))) {
      d.atk *= 1.15; d.bowAtk *= 1.15; d.magMul *= 1.15;
    }
    return d;
  };

  /* ── 6b) 원소 유물 · 용광로 세트 피해 배율 실제 배선 (C.dmgMod) ── */
  const dmgMod0 = C.dmgMod;
  C.dmgMod = function (e, info, amt) {
    let mult = dmgMod0 ? dmgMod0.apply(this, arguments) : 1;
    if (mult === 0) return 0;
    if (mult == null) mult = 1;
    const s = S(), eq = equipIds(s), d = G.st.derive(s);
    const el = info && info.el;
    if (el === 'ice' && eq.includes('rl_d3')) mult *= 1.15;
    if (el === 'fire') {
      if (eq.includes('rl_d4')) mult *= 1.18;
      if (d.setBonus && d.setBonus.fireDmg > 1) mult *= d.setBonus.fireDmg;
    }
    return mult;
  };

  /* ── 7) 대쉬 발동 장비 훅 연결 ── */
  const ds0 = C.onDashStart;
  C.onDashStart = function (p) {
    if (ds0) ds0.apply(this, arguments);
    const s = S(), eq = equipIds(s), d = G.st.derive(s);
    if (d.setBonus && d.setBonus.nightAmbush) p.nightAmbushT = 2.5;
    if (eq.includes('ac_dash_frost')) {
      G.fx && G.fx.decal({ kind: 'frost', x: p.x, y: p.y, r: 26, life: 2.0 });
      for (const f of W().awake()) if (f.foe && !f.dead && U.dist(p.x, p.y, f.x, f.y) < 32) { f.freezeT = Math.max(f.freezeT || 0, 2.2); C.damage(f, Math.max(2, d.atk * 0.4), { src: 'spell', el: 'ice', skill: true, kx: 0, ky: 0 }); }
    }
    if (eq.includes('ac_dash_mirage')) {
      const mx = p.x, my = p.y;
      G.fx && G.fx.ring(mx, my - 6, '#d8a8ff', 24, 0.55, 2);
      C.after(0.6, () => {
        if (!W() || !W().map) return;
        sfx('explode');
        G.fx && G.fx.ring(mx, my - 6, '#d8a8ff', 38, 0.35, 2.5);
        G.fx && G.fx.sparks(mx, my - 6, 16, '#e8c8ff', 120);
        for (const f of W().awake()) if (f.foe && !f.dead && U.dist(mx, my, f.x, f.y) < 42) C.damage(f, Math.max(4, d.atk * 1.15), { src: 'spell', el: 'dark', skill: true, kx: 0, ky: 0 });
      });
    }
  };
  const dst0 = C.onDashStep;
  C.onDashStep = function (p) {
    if (dst0) dst0.apply(this, arguments);
    if (!equipIds(S()).includes('ac_dash_bolt')) return;
    const d = G.st.derive(S());
    G.fx && G.fx.sparks(p.x, p.y - 6, 4, '#ffe066', 70);
    for (const f of W().awake()) if (f.foe && !f.dead && U.dist(p.x, p.y, f.x, f.y) < 28) {
      G.fx && G.fx.line({ kind: 'bolt', x0: p.x, y0: p.y - 8, x1: f.x, y1: f.y - 8, w: 1.5, col: '#ffe066', life: 0.16, glow: true });
      C.damage(f, Math.max(2, d.atk * 0.45), { src: 'spell', el: 'bolt', skill: true, kx: 0, ky: 0 });
    }
  };
  const de0 = C.onDashEnd;
  C.onDashEnd = function (p) {
    if (de0) de0.apply(this, arguments);
    if (!equipIds(S()).includes('ac_dash_gale')) return;
    p.galeBuffT = 2.0;
    G.fx && G.fx.leaves(p.x, p.y - 4, 8, '#7ee89a');
  };

  /* ── 8) 세트 3셋 & 유물 타격 효과 ── */
  let hitSeq = 0;
  const dmg0 = C.onDamage;
  C.onDamage = function (e, info, dmg, crit) {
    if (dmg0) dmg0.apply(this, arguments);
    if (!e || e.dead || info.comboProc) return;
    const s = S(), eq = equipIds(s), d = G.st.derive(s), p = W() && W().player;
    if (eq.includes('rl_d7') && Math.random() < 0.2) e.freezeT = Math.max(e.freezeT || 0, 1.8);
    if (p && p.nightAmbushT > 0 && d.setBonus && d.setBonus.nightAmbush) {
      p.nightAmbushT = 0;
      if (!crit) C.damage(e, Math.max(3, dmg * 0.6), { src: 'skill', crit: true, comboProc: true, kx: 0, ky: 0 });
    }
    if (d.setBonus && d.setBonus.dawnSmite && !info.dawnProc) {
      C.damage(e, Math.max(1, dmg * 0.22), { src: 'spell', el: 'light', dawnProc: true, comboProc: true, kx: 0, ky: 0 });
    }
    if (d.setBonus && d.setBonus.forgeNova && (info.src === 'sword' || info.src === 'arrow')) {
      hitSeq++;
      if (hitSeq % 3 === 0) {
        G.fx && G.fx.ring(e.x, e.y - 6, '#ff8a3a', 32, 0.35, 2.5);
        for (const f of W().awake()) if (f.foe && !f.dead && U.dist(e.x, e.y, f.x, f.y) < 38) C.damage(f, Math.max(3, d.atk * 0.7), { src: 'spell', el: 'fire', comboProc: true, skill: true, kx: 0, ky: 0 });
      }
    }
  };
  const pf0 = C.onPerfect;
  C.onPerfect = function (p) {
    if (pf0) pf0.apply(this, arguments);
    const s = S(), eq = equipIds(s), d = G.st.derive(s);
    if (eq.includes('rl_d8') || (d.setBonus && d.setBonus.paladinCounter)) {
      G.fx && G.fx.ring(p.x, p.y - 6, '#fff4c8', 54, 0.45, 3);
      for (const f of W().awake()) if (f.foe && !f.dead && U.dist(p.x, p.y, f.x, f.y) < 58) {
        f.stunT = Math.max(f.stunT || 0, 1.4);
        C.damage(f, Math.max(4, d.atk * 1.2), { src: 'spell', el: 'light', comboProc: true, skill: true, kx: 0, ky: 0 });
      }
    }
  };

  /* ── 상점에 전술 소모품 일부 상시 배치 ── */
  const putShop = (sh, list) => { if (D.SHOPS[sh]) for (const k of list) if (!D.SHOPS[sh].items.includes(k)) D.SHOPS[sh].items.push(k); };
  putShop('green', ['tc_smoke', 'tc_oil_fire']);
  putShop('red', ['tc_oil_fire', 'tc_warhorn']);
  putShop('blue', ['tc_oil_ice', 'tc_dash_tonic']);
  putShop('yellow', ['tc_smoke', 'tc_caltrops', 'tc_scroll_reveal']);
  putShop('purple', ['tc_oil_bolt', 'tc_scroll_reveal', 'ac_dash_frost']);
  putShop('rainbow', ['tc_dash_tonic', 'ac_dash_gale']);
  putShop('gray', ['tc_caltrops', 'ac_dash_bolt']);
  putShop('black', ['tc_smoke', 'ac_dash_mirage']);

  G.sets = { SETS, activeList, setBonusOf };
  G.itemsExtra = { useTactical, CaltropField };
})();

