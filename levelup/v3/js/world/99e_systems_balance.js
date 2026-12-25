/* 원소/상태이상 5종 연계 폭발 + 전술 액티브 스킬 3종 + 통합 밸런스 보정
   1) 초전도 파쇄 (빙결 + 번개)  2) 폭염 확산 (화상 + 바람/회전)
   3) 부식 폭발   (중독 + 불)    4) 증기 과열 (빙결 + 불)
   5) 처형 강타   (기절/표식 + 강타/스킬/필살) */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, C = G.combat, D = G.data, SN = G.stance;
  const W = () => G.world;
  const S = () => G.state;
  const sfx = (k) => G.audio && G.audio.sfx(k);

  function nearby(x, y, r, excl) {
    return W().awake().filter((e) => e.foe && !e.dead && !e.dying && e !== excl && U.dist(x, y, e.x, e.y - (e.h || 16) / 2) <= r);
  }
  function comboBanner(e, name, col) {
    if (G.fx) {
      G.fx.float(e.x, e.y - (e.h || 16) - 14, name, col, { kind: 'combo', label: true, life: 1.05 });
      G.fx.ring(e.x, e.y - (e.h || 16) / 2, col, 30, 0.38, 2.5);
      G.fx.sparks(e.x, e.y - (e.h || 16) / 2, 14, col, 130);
    }
    if (W().zoomPulse) W().zoomPulse(1.04, 0.05, 12);
    W().shake(2.6, 0.16);
    sfx('crit');
  }

  /* ── 5종 원소/상태이상 연계 폭발 ── */
  const oldCombo = C.onComboCheck;
  C.onComboCheck = function (e, info, dmg, d) {
    if (oldCombo) oldCombo(e, info, dmg, d);
    if (!e || e.dead || e.dying || info.comboProc) return;
    const now = W().t || 0;
    if ((e._comboCd || 0) > now) return;
    const s = S();
    const resonBoost = (W().player && W().player.resonT > 0) ? 1.35 : 1;
    const starSetBoost = (d.setBonus && d.setBonus.combo) ? d.setBonus.combo : 1;
    const cMul = (d.comboMul || 1) * resonBoost * starSetBoost;
    const el = info.el;
    const isHeavy = info.src === 'skill' || info.src === 'special' || info.src === 'spin' || (info.power || 1) >= 1.4;

    // 1) 초전도 파쇄: 빙결 + 번개
    if (e.freezeT > 0 && el === 'bolt') {
      e._comboCd = now + 1.4; e.freezeT = 0;
      const bonus = Math.max(2, Math.round(dmg * 0.55 * cMul * 10) / 10);
      comboBanner(e, '초전도 파쇄!', '#9ef0ff');
      C.damage(e, bonus, { src: 'spell', el: 'bolt', stun: 1.1, comboProc: true, skill: true, kx: 0, ky: 0 });
      for (const f of nearby(e.x, e.y, 46, e)) {
        G.fx && G.fx.line({ kind: 'bolt', x0: e.x, y0: e.y - 8, x1: f.x, y1: f.y - 8, w: 2, col: '#9ef0ff', life: 0.22, glow: true });
        C.damage(f, bonus * 0.6, { src: 'spell', el: 'bolt', stun: 0.6, comboProc: true, skill: true, kx: 0, ky: 0 });
      }
      return;
    }
    // 2) 폭염 확산: 화상 + 바람/회전
    if (e.burnT > 0 && (el === 'wind' || info.src === 'spin')) {
      e._comboCd = now + 1.4;
      const bonus = Math.max(2, Math.round(dmg * 0.50 * cMul * 10) / 10);
      comboBanner(e, '폭염 확산!', '#ff9442');
      G.fx && G.fx.decal({ kind: 'scorch', x: e.x, y: e.y, r: 28, life: 1.8 });
      C.damage(e, bonus, { src: 'spell', el: 'fire', comboProc: true, skill: true, kx: 0, ky: 0 });
      for (const f of nearby(e.x, e.y, 54, e)) {
        f.burnT = Math.max(f.burnT || 0, 3);
        C.damage(f, bonus * 0.65, { src: 'spell', el: 'fire', comboProc: true, skill: true, kx: 0, ky: 0 });
      }
      return;
    }
    // 3) 부식 폭발: 독 + 불
    if (e.poisonT > 0 && el === 'fire') {
      e._comboCd = now + 1.4; e.poisonT = 0;
      const bonus = Math.max(2, Math.round(dmg * 0.45 * cMul * 10) / 10);
      e.markUntil = now + 5;
      comboBanner(e, '부식 폭발!', '#a8ff6a');
      G.fx && G.fx.decal({ kind: 'splat', x: e.x, y: e.y, r: 20, col: '#90f058', life: 2.0 });
      C.damage(e, bonus, { src: 'spell', el: 'poison', comboProc: true, skill: true, kx: 0, ky: 0 });
      return;
    }
    // 4) 증기 과열: 빙결 + 불
    if (e.freezeT > 0 && el === 'fire') {
      e._comboCd = now + 1.4; e.freezeT = 0;
      const bonus = Math.max(2, Math.round(dmg * 0.40 * cMul * 10) / 10);
      comboBanner(e, '증기 과열!', '#e8f4ff');
      C.damage(e, bonus, { src: 'spell', el: 'fire', comboProc: true, skill: true, kx: 0, ky: 0 });
      for (const f of nearby(e.x, e.y, 44, e)) {
        f.stunT = Math.max(f.stunT || 0, 0.5);
        C.damage(f, bonus * 0.4, { src: 'spell', comboProc: true, skill: true, kx: 0, ky: 0 });
      }
      return;
    }
    // 5) 처형 강타: 기절 또는 표식 + 강타/스킬/필살
    if (((e.stunT || 0) > 0 || (e.markUntil && now < e.markUntil)) && isHeavy) {
      e._comboCd = now + 1.6;
      const bonus = Math.max(2, Math.round(dmg * 0.30 * cMul * 10) / 10);
      comboBanner(e, '처형 강타!', '#ffe066');
      G.fx && G.fx.slash(e.x, e.y - 10, 0.78, '#ffe066', 22);
      G.fx && G.fx.slash(e.x, e.y - 10, -0.78, '#ffe066', 22);
      C.damage(e, bonus, { src: info.src, crit: true, comboProc: true, skill: true, kx: 0, ky: 0 });
      return;
    }
    void s;
  };

  /* ── 전술 액티브 스킬 3종 추가 ── */
  if (SN && SN.ASK) {
    SN.ASK.sw_breaker = {
      w: 'sword', name: '파쇄 강습', grade: 2, cd: 6, cost: { st: 24 }, req: { str: 5 },
      desc: '전방으로 솟구쳐 내려찍는다. 주변 적 기절 1.2초 + 표식(처형 강타 시동!).',
      start(p, X) {
        X.dir = p.face ? p.face.slice() : [0, 1];
        X.dur = 0.38; X.hit = false;
        G.fx && G.fx.castCircle(p.x, p.y - 2, '#ff9a6a', 20, 0.34);
        sfx('dash');
      },
      update(p, dt, m, X) {
        if (X.t < 0.18) {
          G.ent.move(m, p, X.dir[0] * 210 * dt, X.dir[1] * 210 * dt);
          p.jz = Math.sin((X.t / 0.18) * Math.PI) * 14;
        } else if (!X.hit) {
          X.hit = true; p.jz = 0;
          const d = G.st.derive(S());
          W().shake(4, 0.25); sfx('impact');
          G.fx && G.fx.decal({ kind: 'crack', x: p.x, y: p.y, r: 28, life: 2.2 });
          G.fx && G.fx.ring(p.x, p.y, '#ff9a6a', 38, 0.35, 3);
          for (const f of nearby(p.x, p.y, 44, null)) {
            f.markUntil = W().t + 6;
            C.damage(f, d.atk * 1.9, { src: 'skill', skill: true, stun: 1.2, power: 1.8, kx: (f.x - p.x) / 30, ky: (f.y - p.y) / 30 });
          }
        }
        return X.t >= X.dur;
      },
    };
    SN.ASK.bw_flare = {
      w: 'bow', name: '유인 섬광탄', grade: 2, cd: 7, cost: { ar: 2, mp: 6 }, req: { dex: 5 },
      desc: '뒤로 뛰어오르며 전방에 섬광 화살을 쏜다. 주변 적을 끌어모아 표식 · 감전 부여.',
      start(p, X) {
        X.ang = C.faceAim(p, 'bow');
        X.dur = 0.28;
        G.fx && G.fx.castCircle(p.x, p.y - 2, '#ffe066', 18, 0.3);
        const tx = p.x + Math.cos(X.ang) * 76, ty = p.y + Math.sin(X.ang) * 60;
        C.shoot({
          kind: 'orb', x: p.x, y: p.y - 8, vx: Math.cos(X.ang) * 260, vy: Math.sin(X.ang) * 260,
          dmg: G.st.derive(S()).bowAtk * 1.2, src: 'arrow', el: 'bolt', col: '#ffe066', r: 5, life: 0.45,
          onDie() {
            const cx = this.x, cy = this.y;
            sfx('explode');
            G.fx && G.fx.ring(cx, cy, '#ffe066', 44, 0.4, 2.5);
            G.fx && G.fx.sparks(cx, cy, 18, '#ffe066', 120);
            for (const f of nearby(cx, cy, 62, null)) {
              const [nx, ny] = U.norm(cx - f.x, cy - f.y);
              f.x += nx * 16; f.y += ny * 12;
              f.markUntil = W().t + 5;
              f.stunT = Math.max(f.stunT || 0, 0.6);
              C.damage(f, G.st.derive(S()).bowAtk * 1.1, { src: 'arrow', el: 'bolt', skill: true, kx: 0, ky: 0 });
            }
          },
        });
        void tx; void ty;
        sfx('shootc');
      },
      update(p, dt, m, X) {
        G.ent.move(m, p, -Math.cos(X.ang) * 110 * dt, -Math.sin(X.ang) * 110 * dt);
        return X.t >= X.dur;
      },
    };
    SN.ASK.mg_reson = {
      w: 'magic', name: '원소 공명진', grade: 3, cd: 9, cost: { mp: 20 }, req: { int: 7 },
      desc: '6초간 마법진 전개 — 공속/영창 향상, 원소 연계 폭발 피해 +35%, MP 초당 +2 회복.',
      start(p, X) {
        X.dur = 0.25;
        p.resonT = 6;
        G.fx && G.fx.castCircle(p.x, p.y - 2, '#9ab8ff', 44, 6.0);
        G.fx && G.fx.float(p.x, p.y - 28, '원소 공명진!', '#9ab8ff', { big: true, label: true, life: 1.0 });
        sfx('magic');
      },
      update(p, dt, m, X) { return X.t >= X.dur; },
    };

    // 기술서 아이템 3종 추가
    const regBook = (id, skId, name, price, desc) => {
      D.ITEMS[id] = { id, type: 'sbook', skill: skId, grade: SN.ASK[skId].grade, name, price, desc };
    };
    regBook('sb_sw_breaker', 'sw_breaker', '비전서: 파쇄 강습', 1600, '읽으면 검 스킬 「파쇄 강습」을 익힌다.');
    regBook('sb_bw_flare', 'bw_flare', '비전서: 유인 섬광탄', 1800, '읽으면 활 스킬 「유인 섬광탄」을 익힌다.');
    regBook('sb_mg_reson', 'mg_reson', '비전서: 원소 공명진', 4200, '읽으면 마법 스킬 「원소 공명진」을 익힌다.');

    // 상점 배치
    const addShop = (sh, id) => { if (D.SHOPS[sh] && !D.SHOPS[sh].items.includes(id)) D.SHOPS[sh].items.push(id); };
    addShop('red', 'sb_sw_breaker');
    addShop('blue', 'sb_bw_flare');
    addShop('purple', 'sb_mg_reson');
  }

  /* ── 공명진 MP 지속 회복 ── */
  const wTick0 = G.story.onTick || [];
  wTick0.push((dt) => {
    const p = W() && W().player, s = S();
    if (p && p.resonT > 0 && s) {
      const d = G.st.derive(s);
      s.mp = Math.min(d.mpMax, s.mp + dt * 2.0);
    }
  });
  G.story.onTick = wTick0;

  /* ── 경제 밸런스 보정: 초반~중반 물약·화살 가격 합리화 ── */
  if (D.ITEMS.potion_r) D.ITEMS.potion_r.price = 50;
  if (D.ITEMS.potion_b) D.ITEMS.potion_b.price = 75;
  if (D.ITEMS.potion_g) D.ITEMS.potion_g.price = 480;
  if (D.ITEMS.arrows10) D.ITEMS.arrows10.price = 30;
  if (D.ITEMS.bombs5) D.ITEMS.bombs5.price = 95;

  G.synergy = { comboBanner, version: 'p2' };
})();

