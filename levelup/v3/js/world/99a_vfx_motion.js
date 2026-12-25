/* 모션 · 타격감 · 환경 디테일 보강:
   ─ 지형별 발자국 · 모래 먼지 · 물 파문 · 눈가루 · 재/불씨
   ─ 구르기 속도선 · 잔상, 차지 검 발광 링
   ─ 콤보 단계별 속성 검기 · 타격 파편
   ─ 지역별 부유 환경 입자(꽃잎 · 불씨 · 바다 물방울 · 모래 · 반딧불 · 별빛) */
(function () {
  'use strict';
  const G = globalThis.G;
  const TL = G.tiles, T = TL.T, TS = TL.TS, U = G.u;
  const W = () => G.world, C = () => G.combat, S = () => G.state;

  let stepDist = 0, stepSide = 1, lastX = null, lastY = null, rollGhostT = 0, ambT = 0, chargeRingT = 0;
  const footsteps = [];

  function tileFX(p, m, spd) {
    const tx = Math.floor(p.x / TS), ty = Math.floor((p.y - 2) / TS);
    if (!m.inb(tx, ty)) return;
    const t = m.T(tx, ty);
    const fx = p.x + stepSide * 2.5, fy = p.y - 1;
    stepSide = -stepSide;
    if (t === T.WATER || t === T.DEEP) {
      G.fx.ring(fx, fy, '#bfe8ff', 9, 0.42, 1);
      G.fx.part({ x: fx, y: fy, z: 1, vx: (Math.random() - 0.5) * 28, vy: -12, vz: 28, g: 120, life: 0.32, col: '#e8f8ff', size: 1 });
    } else if (t === T.SNOW) {
      if (footsteps.length > 48) footsteps.shift();
      footsteps.push({ x: fx, y: fy, life: 2.2, max: 2.2, col: 'rgba(130,155,195,0.45)', r: 1.8 });
      G.fx.part({ x: fx, y: fy, z: 1, vx: (Math.random() - 0.5) * 18, vy: (Math.random() - 0.5) * 8, vz: 18, g: 60, life: 0.35, col: '#ffffff', size: 1 });
    } else if (t === T.SAND) {
      if (footsteps.length > 48) footsteps.shift();
      footsteps.push({ x: fx, y: fy, life: 1.8, max: 1.8, col: 'rgba(165,125,70,0.38)', r: 1.6 });
      G.fx.part({ x: fx, y: fy, z: 1, vx: (Math.random() - 0.5) * 22, vy: (Math.random() - 0.5) * 10, vz: 14, g: 45, life: 0.32, col: '#e8c888', size: 1 });
    } else if (t === T.GRASS || t === T.FLOWER) {
      if (spd > 68 && Math.random() < 0.7) {
        G.fx.part({ x: fx, y: fy, z: 1, vx: -(p.vx || 0) * 0.25 + (Math.random() - 0.5) * 18, vy: -6, vz: 20, g: 70, life: 0.36, col: t === T.FLOWER && Math.random() < 0.4 ? '#ffb8d8' : '#7ad86a', size: 1 });
      }
    } else if (t === T.ASH) {
      G.fx.part({ x: fx, y: fy, z: 1, vx: (Math.random() - 0.5) * 16, vy: -5, vz: 16, g: 12, life: 0.45, col: Math.random() < 0.35 ? '#ff9a4a' : '#8a8288', size: 1 });
    } else if (spd > 78) {
      G.fx.part({ x: fx, y: fy, z: 1, vx: -(p.vx || 0) * 0.2 + (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 8, vz: 12, g: 35, life: 0.28, col: 'rgba(220,210,195,0.65)', size: 1 });
    }
  }

  function ambientBiome(p, m, dt) {
    if (!m.outdoor && m.id !== 'astra' && m.id !== 'station') return;
    ambT += dt;
    if (ambT < 0.26) return;
    ambT = 0;
    const reg = m.id === 'astra' || m.id === 'station' ? 'space' : m.regName(Math.floor(p.x / TS), Math.floor(p.y / TS));
    const ax = p.x + (Math.random() - 0.5) * 280, ay = p.y + (Math.random() - 0.5) * 170;
    switch (reg) {
      case 'green': case 'amber':
        G.fx.part({ x: ax, y: ay, z: 18 + Math.random() * 14, vx: 12 + Math.random() * 8, vy: 5, vz: -5, g: 0, life: 2.2, col: reg === 'amber' ? '#ffa04a' : (Math.random() < 0.5 ? '#ffc8e0' : '#d8ff9a'), size: 1 });
        break;
      case 'red':
        G.fx.part({ x: ax, y: ay, z: 4, vx: (Math.random() - 0.5) * 14, vy: -8, vz: 22 + Math.random() * 16, g: -6, life: 1.4, col: Math.random() < 0.5 ? '#ff9a3a' : '#ffe066', size: 1, glow: true });
        break;
      case 'blue':
        G.fx.part({ x: ax, y: ay, z: 6 + Math.random() * 10, vx: -10, vy: 4, vz: 2, g: 0, life: 1.6, col: 'rgba(200,240,255,0.7)', size: 1 });
        break;
      case 'yellow':
        G.fx.part({ x: ax, y: ay, z: 4 + Math.random() * 12, vx: 26 + Math.random() * 14, vy: 4, vz: -2, g: 0, life: 1.3, col: 'rgba(245,215,130,0.6)', size: 1 });
        break;
      case 'purple': case 'mist':
        G.fx.part({ x: ax, y: ay, z: 6 + Math.random() * 18, vx: Math.sin(W().t + ax) * 8, vy: -4, vz: 6, g: 0, life: 2.0, col: reg === 'mist' ? '#b8ffd0' : '#d8a8ff', size: 1, glow: true });
        break;
      case 'white':
        G.fx.part({ x: ax, y: ay - 20, z: 24, vx: -8 + Math.random() * 6, vy: 12, vz: -12, g: 0, life: 2.1, col: '#f0f8ff', size: Math.random() < 0.3 ? 2 : 1 });
        break;
      case 'gray':
        G.fx.part({ x: ax, y: ay, z: 12, vx: 8, vy: 6, vz: -4, g: 0, life: 1.8, col: '#a8a8b8', size: 1 });
        break;
      case 'black':
        G.fx.part({ x: ax, y: ay, z: 6 + Math.random() * 14, vx: (Math.random() - 0.5) * 10, vy: -6, vz: 10, g: 0, life: 2.2, col: Math.random() < 0.6 ? '#ffe08a' : '#c89aff', size: 1, glow: true });
        break;
      case 'space':
        G.fx.part({ x: ax, y: ay, z: 8 + Math.random() * 20, vx: (Math.random() - 0.5) * 6, vy: -4, vz: 6, g: 0, life: 2.4, col: Math.random() < 0.5 ? '#ffffff' : '#bfe8ff', size: 1, glow: true });
        break;
      default: break;
    }
  }

  // 기존 전투 훅 연결: 콤보 단계별 속성 검기 & 잔상
  if (C()) {
    const sw0 = C().onSwing;
    C().onSwing = function (p, sw) {
      if (sw0) sw0(p, sw);
      const s = S(), d = G.st.derive(s);
      const EL_COL = { fire: '#ff9a4a', ice: '#bfe8ff', bolt: '#fff08a', light: '#fff8d0', dark: '#c49bff', poison: '#9ae86a' };
      const col = EL_COL[d.el] || (d.grade >= 4 ? '#ffe8a8' : '#e8eef8');
      const ang = (sw.a0 + sw.a1) * 0.5;
      if (sw.stage === 2) {
        // 찌르기 충격파 링 + 직선 파편
        G.fx.ring(p.x + Math.cos(ang) * 18, p.y - 8 + Math.sin(ang) * 14, col, 14, 0.22, 1);
        for (let i = 0; i < 6; i++) {
          G.fx.part({ x: p.x + Math.cos(ang) * (10 + i * 3), y: p.y - 8 + Math.sin(ang) * (8 + i * 2), z: 2, vx: Math.cos(ang) * 90 + (Math.random() - 0.5) * 30, vy: Math.sin(ang) * 70, vz: 10, g: 0, life: 0.22, col, size: 1, glow: true });
        }
      } else {
        // 1타 정베기 / 2타 역베기 / 4타 올려베기 호 궤적 입자
        const n = 7 + (d.grade || 1);
        for (let i = 0; i < n; i++) {
          const u = i / Math.max(1, n - 1);
          const a = U.lerp(sw.a0, sw.a1, u);
          const r = sw.reach * (0.72 + Math.random() * 0.28);
          G.fx.part({ x: p.x + Math.cos(a) * r, y: p.y - 8 + Math.sin(a) * r * 0.85, z: 3, vx: Math.cos(a) * 28, vy: Math.sin(a) * 20, vz: sw.stage === 3 ? 40 : 12, g: 20, life: 0.24, col: i % 2 ? '#ffffff' : col, size: (d.el || d.grade >= 3) ? 2 : 1, glow: true });
        }
      }
    };
  }

  // 매 프레임: 발자국 · 구르기 잔상 · 차지 광휘 · 환경 입자
  const stUpd = G.world.update;
  G.world.update = function (dt) {
    stUpd.apply(this, arguments);
    const Wd = W(), p = Wd.player, m = Wd.map;
    if (!p || !m || Wd.paused) return;
    for (let i = footsteps.length - 1; i >= 0; i--) {
      footsteps[i].life -= dt;
      if (footsteps[i].life <= 0) footsteps.splice(i, 1);
    }
    if (lastX != null && Math.abs(p.x - lastX) + Math.abs(p.y - lastY) < 48) {
      const dd = Math.hypot(p.x - lastX, p.y - lastY);
      const spd = U.len(p.vx || 0, p.vy || 0);
      if (p.state === 'walk' && !(p.jz > 0)) {
        stepDist += dd;
        if (stepDist >= (spd > 68 ? 11 : 13)) { stepDist = 0; tileFX(p, m, spd); }
      }
    }
    lastX = p.x; lastY = p.y;
    // 구르기 잔상 & 속도선
    if (p.state === 'roll') {
      rollGhostT -= dt;
      if (rollGhostT <= 0 && p.sheet) {
        rollGhostT = 0.045;
        const img = p.sheet.get('roll', p.dir, Math.min(5, Math.floor((p.st || 0) / (p.rollTime || 0.34) * 6)));
        G.fx.afterimage(img, p.x - img.width / 2, p.y - img.height, 0.32);
        G.fx.part({ x: p.x + (Math.random() - 0.5) * 10, y: p.y - 6, z: 2, vx: -(p.vx || 0) * 0.25, vy: -(p.vy || 0) * 0.25, vz: 10, g: 0, life: 0.24, col: '#d8e8ff', size: 1, glow: true });
      }
    } else rollGhostT = 0;
    // 차지 검 완료 맥동 링
    if (p.state === 'charge' && p.chargeFull) {
      chargeRingT -= dt;
      if (chargeRingT <= 0) {
        chargeRingT = 0.36;
        G.fx.ring(p.x, p.y - 8, '#fff0a8', 18, 0.35, 1);
      }
    } else chargeRingT = 0;
    // 보스 격노 시 지속 오라 파티클
    for (const e of Wd.ents) {
      if (e.boss && !e.dead && !e.dying && e.phase2 && Math.random() < dt * 10) {
        G.fx.part({ x: e.x + (Math.random() - 0.5) * (e.r || 16) * 2, y: e.y - Math.random() * 8, z: 2, vz: 28 + Math.random() * 18, g: -8, life: 0.5, col: Math.random() < 0.5 ? '#ff5a9a' : '#ffe066', size: 1, glow: true });
      }
    }
    ambientBiome(p, m, dt);
  };

  // 발자국 데칼 렌더링 (오버레이 등록 전 바닥에 가깝게)
  const fxUnder = G.fx.drawUnder;
  G.fx.drawUnder = function (g, cx, cy) {
    for (const fp of footsteps) {
      const a = Math.max(0, fp.life / fp.max);
      g.globalAlpha = a * 0.7;
      g.fillStyle = fp.col;
      g.beginPath(); g.ellipse(Math.round(fp.x - cx), Math.round(fp.y - cy), fp.r, fp.r * 0.55, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    return fxUnder.call(this, g, cx, cy);
  };
})();

