/* 7대 아키타입 안면·다층 결 수염·49인 전원 시그니처 & 41인 전용 오버레이 확장 모듈
   - G.portraits._lib 안전 래퍼만 사용(원시 베지어·클립·그라데이션·save/restore 직접 호출 0건)
   - 표정(F.eyes === 'closed'/'arc'/'squint') 및 s.blind 시 열린 눈 위 오버레이 자동 차단
   - 아키타입: bishoujo / bishounen / mature_m / mature_f / elder_m / elder_f / child */
(function () {
  'use strict';
  const G = globalThis.G;
  if (!G || !G.portraits || !G.portraits._lib) return;

  const P = G.portraits;
  const L = P._lib;
  const {
    rgba, mixHex, shadeHex, lumOf,
    qTo, bTo, ell, safeGrad, safeAlpha,
    drawStar4, fillEll, strokeEll, fillPoly,
    prng, strHash, matTones, softOutline,
  } = L;

  /* ───────── 공통 기하 · 상태 도우미 ───────── */
  function eyesOpen(F) {
    return !F || (F.eyes !== 'closed' && F.eyes !== 'arc' && F.eyes !== 'squint');
  }
  function canIrisFx(ctx) {
    if (ctx.s && ctx.s.blind) return false;
    if (!eyesOpen(ctx.F)) return false;
    if (ctx.F && ctx.F.hollow >= 0.7) return false;
    return true;
  }
  function eyeGeom(ctx, right) {
    const dir = right ? 1 : -1;
    const F = ctx.F || {};
    const girl = ctx.girl, child = ctx.child;
    const ecx = ctx.cx + dir * ctx.eyeGap;
    const ecy = ctx.eyeY;
    const ew = ctx.eyeW || (girl ? 27.5 : child ? 26 : 25.5);
    const eh = ctx.eyeH || (girl ? 26.5 : child ? 24 : 19.5);
    const sleepy = ctx.s && ctx.s.eyeShape === 'sleepy';
    const lidK = F.wide ? -0.10 : (F.lid || 0) + (sleepy ? 0.22 : 0);
    const topY = ecy - eh * 0.5 + eh * lidK;
    const botY = ecy + eh * 0.5;
    const icx = ecx + (F.look ? F.look * 5.0 : 0) - dir * 1.1;
    const icy = (topY + botY) * 0.5 + (girl ? 1.2 : 0.5);
    const irx = F.small ? 6.0 : girl ? 10.6 : child ? 10.0 : 8.9;
    const iry = F.small ? 7.6 : girl ? 12.6 : child ? 11.4 : 9.6;
    return { dir, ecx, ecy, ew, eh, topY, botY, icx, icy, irx, iry };
  }
  function mouthY(ctx) {
    return ctx.chinY - (ctx.child ? 16 : ctx.girl ? 18 : 19);
  }
  function noseTipY(ctx) {
    const ny = ctx.eyeY + (ctx.eyeH || 22) * 0.35;
    return ny + (ctx.child ? 13 : ctx.girl ? 16 : 19);
  }
  function drawTaperedStrand(g, x0, y0, cpx, cpy, x1, y1, col, lw, a) {
    safeAlpha(g, a == null ? 1 : a, () => {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(x0, y0);
      qTo(g, cpx, cpy, x1, y1, x0, y0);
      g.stroke();
    });
  }
  function drawCubicStrand(g, x0, y0, c1x, c1y, c2x, c2y, x1, y1, col, lw, a) {
    safeAlpha(g, a == null ? 1 : a, () => {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(x0, y0);
      bTo(g, c1x, c1y, c2x, c2y, x1, y1, x0, y0);
      g.stroke();
    });
  }
  function drawWisps(g, cx, topY, eyeY, chinY, faceW, H, rimCol, seed, count, spread, lenK) {
    const r = prng(seed);
    const baseCol = mixHex(H[2], rimCol, 0.14);
    const hiCol = mixHex(H[3], rimCol, 0.22);
    const n = Math.min(2, count || 2);
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const t = i / Math.max(1, n);
        const sx = cx + side * (faceW * (0.94 + t * 0.08));
        const sy = topY + 34 + r() * 16 + i * 8;
        const len = Math.min(16, (10 + r() * 6) * (lenK || 1));
        const ex = sx + side * (-(2.5 + r() * 2.5) * (spread || 1));
        const ey = Math.min(eyeY + 12, sy + len);
        const cpx = sx + side * (2.2 + r() * 2.0);
        const cpy = sy + len * 0.45;
        drawTaperedStrand(
          g, sx, sy, cpx, cpy, ex, ey,
          (side > 0 && i === 0) ? hiCol : baseCol,
          0.90,
          0.16 + r() * 0.06
        );
      }
    }
    void chinY;
  }
  function drawLowerLashes(g, ctx, col, count, len, alpha) {
    // 눈 아래 세로 뭉침 제거 — 외측 눈꼬리에 극히 짧고 가는 사선 1가닥만 허용
    if (!eyesOpen(ctx.F) || (ctx.s && ctx.s.blind)) return;
    if (!ctx.girl && !ctx.child) return;
    const flickLen = Math.min(3.0, Math.max(2.0, (len || 2.6) * 0.85));
    const flickA = Math.min(0.28, (alpha || 0.28) * 0.55);
    for (const right of [false, true]) {
      const eg = eyeGeom(ctx, right);
      const lx = eg.ecx + eg.dir * (eg.ew * 0.43);
      const ly = eg.ecy + eg.eh * 0.30;
      const outX = lx + eg.dir * (flickLen * 0.92);
      const outY = ly + flickLen * 0.48;
      drawTaperedStrand(g, lx, ly, lx + eg.dir * (flickLen * 0.5), ly + flickLen * 0.2, outX, outY, col, 0.85, flickA);
    }
    void count;
  }
  function drawIrisSlash(g, ctx, col, alpha) {
    if (!canIrisFx(ctx)) return;
    for (const right of [false, true]) {
      const eg = eyeGeom(ctx, right);
      safeAlpha(g, Math.min(0.62, alpha), () => {
        fillEll(g, eg.icx - eg.irx * 0.24, eg.icy - eg.iry * 0.26, 1.5, 2.4, '#ffffff', -0.45);
        fillEll(g, eg.icx + eg.irx * 0.22, eg.icy + eg.iry * 0.22, 1.1, 1.1, col);
      });
    }
  }
  function drawEyeGlowRing(g, ctx, col, alpha) {
    // 눈꺼풀·흰자 밖으로 튀어나오는 미클리핑 호 제거 — 동공 하단 중앙 작은 보석 광점만
    if (!canIrisFx(ctx)) return;
    for (const right of [false, true]) {
      const eg = eyeGeom(ctx, right);
      safeAlpha(g, Math.min(0.68, alpha * 0.82), () => {
        fillEll(g, eg.icx, eg.icy + eg.iry * 0.30, 1.7, 1.1, col);
        drawStar4(g, eg.icx + eg.irx * 0.20, eg.icy - eg.iry * 0.22, 1.9, '#ffffff', 0.78);
      });
    }
  }
  function drawSoftCheekPlanes(g, ctx, hiA, shA, tint) {
    const { cx, eyeY, faceW, SK } = ctx;
    const warmHi = mixHex(SK.hi, '#fff8f0', 0.38);
    // 좌측 광대 입체 하이라이트 (부드러운 라디얼 광택만 유지, 거친 볼 선 제거)
    safeAlpha(g, hiA * 0.78, () => {
      g.fillStyle = safeGrad(g, 'r', [cx - faceW * 0.46, eyeY + 18, 2, cx - faceW * 0.44, eyeY + 20, 16], [
        [0, warmHi], [1, rgba(warmHi, 0)],
      ]);
      fillEll(g, cx - faceW * 0.46, eyeY + 19, 16, 9, g.fillStyle, -0.20);
    });
    // 우측 광대 보조광
    safeAlpha(g, hiA * 0.42, () => {
      g.fillStyle = safeGrad(g, 'r', [cx + faceW * 0.48, eyeY + 17, 1, cx + faceW * 0.46, eyeY + 18, 12], [
        [0, warmHi], [1, rgba(warmHi, 0)],
      ]);
      fillEll(g, cx + faceW * 0.48, eyeY + 18, 12, 6.5, g.fillStyle, 0.22);
    });
    void shA; void tint;
  }
  function drawClavicleAndNeck(g, ctx, strong) {
    const { cx, chinY, shY, shW, SK } = ctx;
    const shCol = mixHex(SK.sh, SK.deep, strong ? 0.36 : 0.22);
    const hiCol = mixHex(SK.hi, '#fffaf4', 0.42);
    const neckW = ctx.broad ? 26 : ctx.girl ? 16.5 : ctx.child ? 17.5 : 21;
    // 목 옆 근육 음영 (흉쇄유돌근 느낌의 은은한 입체감)
    safeAlpha(g, strong ? 0.36 : 0.20, () => {
      drawTaperedStrand(g, cx - neckW * 0.85, chinY + 4, cx - neckW * 0.62, (chinY + shY) * 0.52, cx - 6, shY + 6, shCol, strong ? 3.2 : 2.0, strong ? 0.42 : 0.24);
      drawTaperedStrand(g, cx + neckW * 0.85, chinY + 4, cx + neckW * 0.58, (chinY + shY) * 0.52, cx + 6, shY + 6, shCol, strong ? 4.0 : 2.6, strong ? 0.56 : 0.34);
    });
    // 쇄골 라인 (어깨선 위 목밑 하이라이트+그림자)
    const cw = Math.min(shW * 0.44, strong ? 38 : 31);
    const cy = shY + (ctx.girl ? 6 : 7);
    safeAlpha(g, strong ? 0.36 : 0.28, () => {
      drawTaperedStrand(g, cx - cw, cy - 3, cx - cw * 0.48, cy + 4, cx - 5, cy + 4, shCol, strong ? 2.1 : 1.5, strong ? 0.45 : 0.32);
      drawTaperedStrand(g, cx + cw, cy - 3, cx + cw * 0.48, cy + 4, cx + 5, cy + 4, shCol, strong ? 2.3 : 1.6, strong ? 0.52 : 0.36);
      drawTaperedStrand(g, cx - cw + 4, cy - 4.5, cx - cw * 0.48, cy + 2, cx - 7, cy + 2.2, hiCol, 1.5, 0.42);
      drawTaperedStrand(g, cx + cw - 4, cy - 4.5, cx + cw * 0.48, cy + 2, cx + 7, cy + 2.2, hiCol, 1.3, 0.30);
    });
  }
  function drawLipGloss(g, ctx, col, alpha, rx, ry) {
    const F = ctx.F || {};
    if (F.mouth === 'open' || F.mouth === 'o' || F.mouth === 'grit' || F.mouth === 'wave') return;
    const my = mouthY(ctx);
    const dy = F.mouth === 'smile' ? 5.2 : F.mouth === 'frown' ? -0.5 : 3.2;
    safeAlpha(g, alpha, () => {
      fillEll(g, ctx.cx - 0.8, my + dy, rx, ry, col);
      fillEll(g, ctx.cx - rx * 0.38, my + dy - 0.4, rx * 0.36, ry * 0.58, '#ffffff');
    });
  }
  function drawBrowBoneShadow(g, ctx, alpha, warmTint) {
    const { cx, eyeY, eyeGap, SK } = ctx;
    const sh = mixHex(SK.mid, warmTint || SK.sh, 0.46);
    safeAlpha(g, alpha, () => {
      for (const side of [-1, 1]) {
        const bx = cx + side * eyeGap;
        g.fillStyle = safeGrad(g, 'r', [bx, eyeY - 11, 2, bx, eyeY - 11, 18], [
          [0, sh], [1, rgba(sh, 0)],
        ]);
        fillEll(g, bx, eyeY - 12, 17, 7.5, g.fillStyle, side * -0.14);
      }
      // 미간 입체 음영
      g.fillStyle = safeGrad(g, 'r', [cx, eyeY - 9, 1, cx, eyeY - 9, 9], [
        [0, sh], [1, rgba(sh, 0)],
      ]);
      fillEll(g, cx, eyeY - 9, 8, 6.5, g.fillStyle);
    });
  }
  function drawSculptedNose(g, ctx, strong) {
    const { cx, eyeY, SK } = ctx;
    const ny = eyeY + (ctx.eyeH || 20) * 0.25;
    const ty = noseTipY(ctx);
    const sh = mixHex(SK.sh, SK.deep, strong ? 0.26 : 0.14);
    const hi = mixHex(SK.hi, '#fffaf2', 0.48);
    safeAlpha(g, strong ? 0.42 : 0.26, () => {
      // 콧대 우측 음영선
      g.fillStyle = safeGrad(g, 'l', [cx + 1, ny, cx + 6.5, ty], [
        [0, rgba(sh, 0.55)], [0.65, rgba(sh, 0.35)], [1, rgba(sh, 0)],
      ]);
      fillPoly(g, [[cx + 1.2, ny - 2], [cx + (strong ? 5.8 : 4.2), ty - 3], [cx + 1.8, ty + 2], [cx + 0.2, ny + 4]], g.fillStyle);
      // 콧대 하이라이트
      drawTaperedStrand(g, cx - 1.8, ny - 1, cx - 1.5, (ny + ty) * 0.5, cx - 1.1, ty - 2.5, hi, strong ? 2.1 : 1.5, strong ? 0.62 : 0.48);
    });
    // 콧방울 미세 입체감
    safeAlpha(g, strong ? 0.36 : 0.22, () => {
      fillEll(g, cx - 1.0, ty - 1.2, strong ? 2.4 : 2.0, strong ? 1.5 : 1.2, '#fffaf4');
      fillEll(g, cx + 4.0, ty + 1.2, 2.0, 1.3, sh);
    });
  }
  function drawCornerWrinkles(g, ctx, count, alpha, softness) {
    const { cx, eyeY, eyeGap, SK } = ctx;
    const col = mixHex(SK.sh, SK.mid, 1 - (softness || 0.16));
    const n = Math.min(2, count);
    for (const side of [-1, 1]) {
      const ox = cx + side * (eyeGap + (ctx.eyeW || 25) * 0.52);
      for (let i = 0; i < n; i++) {
        const dy = -1 + i * 4.2;
        const len = 5.5 + (n - i) * 1.4;
        drawTaperedStrand(
          g, ox + side * 1.5, eyeY + dy,
          ox + side * (len * 0.55), eyeY + dy + (i === 0 ? -0.4 : 1.0),
          ox + side * len, eyeY + dy + (i === 0 ? -0.8 : 2.0),
          col, 0.90, alpha * (1 - i * 0.22)
        );
      }
    }
  }
  function drawSmileFolds(g, ctx, alpha, warm) {
    const { cx, chinY, SK } = ctx;
    const ty = noseTipY(ctx);
    const col = mixHex(SK.mid, warm || '#c48a78', 0.40);
    for (const side of [-1, 1]) {
      drawTaperedStrand(
        g, cx + side * 10.5, ty + 4,
        cx + side * 15.2, (ty + chinY) * 0.5 - 1,
        cx + side * 13.8, chinY - 16,
        col, 0.95, alpha
      );
    }
  }

  /* ───────── 다층 결(Strand) 수염·콧수염·구레나룻 마스터 렌더러 ───────── */
  const BEARD_STYLE = {
    volkan: 'forged',
    graus: 'officer',
    gab: 'captain',
    verdex: 'elder_neat',
    elm: 'elder_river',
    dorgan: 'miner',
    bolt: 'artisan',
    pyros: 'inventor',
  };

  function renderLayeredBeard(ctx) {
    const { g, s, cx, eyeY, chinY, faceW, broad, cid, F, sig } = ctx;
    if (!s || !s.beard) return;
    const style = BEARD_STYLE[cid] || (ctx.old ? 'elder_neat' : 'trimmed');
    const B = matTones(s.beard, lumOf(s.beard) < 0.72);
    const out = softOutline(B, s.beard);
    const rimCol = sig && sig.rim ? mixHex(B[4], sig.rim, 0.35) : B[4];
    const my = mouthY(ctx);
    const r = prng(strHash((cid || 'bd') + s.beard + style));

    const length = style === 'captain' ? 24 : style === 'forged' ? 26 : style === 'elder_river' ? 30 :
      style === 'miner' ? 28 : style === 'inventor' ? 22 : style === 'elder_neat' ? 22 :
      style === 'artisan' ? 18 : style === 'officer' ? 11 : (broad ? 18 : 14);
    const jawPad = style === 'forged' || style === 'captain' || style === 'miner' ? 4.5 :
      style === 'officer' ? 0.5 : 2.5;
    const bottomY = chinY + length;
    const cheekStartY = style === 'officer' ? eyeY + 23 : style === 'inventor' ? eyeY + 19 : eyeY + 15;
    const cheekX = faceW - (style === 'officer' ? 2.5 : 1.0);
    const tipHalf = style === 'captain' || style === 'artisan' ? 24 :
      style === 'forged' ? 20 : style === 'miner' ? 22 :
      style === 'officer' ? 12 : style === 'elder_river' ? 15 : 17;

    // 1) 구레나룻 (얼굴 옆선에서 부드럽게 이어지는 테이퍼드 결)
    for (const side of [-1, 1]) {
      const sx = cx + side * (faceW - 1.5);
      const sy0 = eyeY + 6;
      const sy1 = cheekStartY + 14;
      safeAlpha(g, 0.86, () => {
        g.fillStyle = safeGrad(g, 'l', [sx - side * 6, sy0, sx + side * 4, sy1], [
          [0, side < 0 ? B[2] : B[1]], [1, B[0]],
        ]);
        fillPoly(g, [
          [sx + side * 1.5, sy0],
          [sx - side * (style === 'officer' ? 5.2 : 7.5), sy0 + 4],
          [sx - side * (style === 'officer' ? 6.0 : 9.5), sy1],
          [sx + side * 2.0, sy1 - 2],
        ], g.fillStyle);
      });
      for (let i = 0; i < 6; i++) {
        const ox = side * (-1.5 - i * 1.15);
        drawTaperedStrand(
          g, sx + ox, sy0 + i * 1.2,
          sx + ox - side * 1.0, (sy0 + sy1) * 0.5,
          sx + ox + side * 0.4, sy1 + 3 + (r() * 4),
          i % 2 === 0 ? B[0] : (side > 0 ? B[3] : B[2]),
          1.15, 0.65
        );
      }
    }

    // 2) 수염 볼륨 베이스 (단색 덩어리 금지: 입체 다단 그라데이션 + 턱 밀착 곡선)
    const traceBase = () => {
      g.moveTo(cx - cheekX, cheekStartY);
      if (style === 'captain' || style === 'artisan') {
        bTo(g, cx - cheekX - jawPad, chinY - 2, cx - tipHalf - 8, bottomY - 4, cx - tipHalf * 0.55, bottomY, cx - cheekX, cheekStartY);
        qTo(g, cx, bottomY + 3.5, cx + tipHalf * 0.55, bottomY, cx - tipHalf * 0.55, bottomY);
        bTo(g, cx + tipHalf + 8, bottomY - 4, cx + cheekX + jawPad, chinY - 2, cx + cheekX, cheekStartY, cx + tipHalf * 0.55, bottomY);
      } else if (style === 'officer') {
        bTo(g, cx - cheekX, chinY - 6, cx - 22, chinY + 7, cx - tipHalf, bottomY - 2, cx - cheekX, cheekStartY);
        qTo(g, cx, bottomY + 3, cx + tipHalf, bottomY - 2, cx - tipHalf, bottomY - 2);
        bTo(g, cx + 22, chinY + 7, cx + cheekX, chinY - 6, cx + cheekX, cheekStartY, cx + tipHalf, bottomY - 2);
      } else {
        bTo(g, cx - cheekX - jawPad, chinY + 2, cx - tipHalf - 10, bottomY - 8, cx, bottomY + 2, cx - cheekX, cheekStartY);
        bTo(g, cx + tipHalf + 10, bottomY - 8, cx + cheekX + jawPad, chinY + 2, cx + cheekX, cheekStartY, cx, bottomY + 2);
      }
      // 뺨 안쪽 곡선 (자연스러운 모발 경계)
      qTo(g, cx + cheekX - 10, chinY - 12, cx + 20, my - 5, cx + cheekX, cheekStartY);
      qTo(g, cx, my - 1.5, cx - 20, my - 5, cx + 20, my - 5);
      qTo(g, cx - cheekX + 10, chinY - 12, cx - cheekX, cheekStartY, cx - 20, my - 5);
      g.closePath();
    };

    g.fillStyle = safeGrad(g, 'r', [cx - 18, chinY - 8, 6, cx + 6, chinY + length * 0.5, faceW * 1.18], [
      [0, B[3]], [0.35, B[2]], [0.76, B[1]], [1, B[0]],
    ]);
    g.beginPath();
    traceBase();
    g.fill();

    // 3) 입술 주변 깎아낸 따뜻한 그림자 (입이 갇혀 보이지 않도록 부드러운 아치)
    const mouthOpen = F && (F.mouth === 'open' || F.mouth === 'o' || F.mouth === 'grit');
    safeAlpha(g, mouthOpen ? 0.85 : 0.65, () => {
      fillEll(g, cx, my + (mouthOpen ? 2.5 : 1.0), mouthOpen ? 12 : 10, mouthOpen ? 7.5 : 4.2, mixHex(ctx.SK.mid, B[0], 0.32));
    });

    // 4) 다층 결(Strand) 레이어드 렌더링 — 깊이별 3패스 (어두운 뿌리 결 -> 본체 결 -> 밝은 윤기/림 결)
    const layers = style === 'officer' ? 28 : style === 'captain' || style === 'miner' || style === 'forged' ? 52 : 44;
    for (let pass = 0; pass < 3; pass++) {
      const col = pass === 0 ? B[0] : pass === 1 ? B[1] : B[3];
      const lw = pass === 0 ? 2.5 : pass === 1 ? 1.55 : 1.05;
      const al = pass === 0 ? 0.62 : pass === 1 ? 0.58 : (ctx.old ? 0.72 : 0.52);
      const count = pass === 0 ? Math.floor(layers * 0.45) : pass === 1 ? Math.floor(layers * 0.65) : Math.floor(layers * 0.50);
      for (let i = 0; i < count; i++) {
        const u = ((i / Math.max(1, count - 1)) * 2 - 1) + (r() - 0.5) * 0.08;
        const ab = Math.abs(u);
        const startX = cx + u * (cheekX - 3.5);
        const startY = cheekStartY + (1 - ab) * (my - cheekStartY + 12) + r() * 6;
        // 입 영역 피하기
        if (Math.abs(startX - cx) < 11.5 && startY < my + 6.5) continue;

        const env = style === 'captain' || style === 'artisan'
          ? (ab < 0.58 ? 1.0 : 1.0 - (ab - 0.58) * 1.45)
          : (1.0 - Math.pow(ab, 1.55) * 0.68);
        const curlDir = (style === 'elder_river' || style === 'inventor') ? Math.sign(u || 1) * (4 + r() * 6) :
          (style === 'captain' || style === 'forged') ? u * (3 + r() * 4) : u * 2.5;
        const endX = cx + u * (tipHalf * 1.25 + (style === 'elder_river' ? 6 : 2)) + curlDir * 0.55;
        const endY = chinY + (length * env) + (r() - 0.35) * (style === 'officer' ? 2.5 : 6.5);
        const cp1x = startX + (endX - startX) * 0.32 + curlDir * 0.38;
        const cp1y = startY + (endY - startY) * 0.35;
        const cp2x = endX - curlDir * (style === 'inventor' ? 0.55 : 0.25);
        const cp2y = startY + (endY - startY) * 0.72;

        // pass 2는 주광(좌측 상단) 및 우측 림에 집중
        const pickCol = (pass === 2 && (u < -0.15 || u > 0.62)) ? rimCol : col;
        drawCubicStrand(g, startX, startY, cp1x, cp1y, cp2x, cp2y, endX, endY, pickCol, lw * (0.85 + r() * 0.38), al);
      }
    }

    // 5) 하단 수염 끝단 실루엣 잔털 (부드러운 텍스처로 덩어리감 완전 파괴)
    const tuftN = style === 'officer' ? 9 : 15;
    for (let i = 0; i < tuftN; i++) {
      const u = (i / (tuftN - 1)) * 2 - 1;
      const bx = cx + u * (tipHalf * 1.05);
      const env = 1 - Math.abs(u) * (style === 'captain' || style === 'artisan' ? 0.25 : 0.45);
      const by = chinY + length * env - 3;
      const tx = bx + u * (style === 'inventor' ? 7 : 3) + (r() - 0.5) * 2.5;
      const ty = by + 5 + r() * (style === 'officer' ? 3 : 8);
      drawTaperedStrand(g, bx, by, (bx + tx) * 0.5 + u * 1.5, by + 3.5, tx, ty, i % 3 === 0 ? B[0] : B[2], 1.7 + r() * 1.1, 0.78);
    }

    // 6) 볼칸/도르간/볼트/피로스 전용 재질 액센트
    if (cid === 'volkan') {
      // 스카프와 만나는 하단 경계를 부드럽게 감싸는 다층 페이드 결 + 은은한 화로 림
      for (let i = -3; i <= 3; i++) {
        drawTaperedStrand(g, cx + i * 5.0, chinY + 4, cx + i * 5.4, chinY + 14, cx + i * 4.5, bottomY - 5, '#ffa65c', 1.1, 0.30);
      }
      safeAlpha(g, 0.24, () => {
        g.fillStyle = safeGrad(g, 'l', [cx, bottomY - 10, cx, bottomY + 6], [
          [0, rgba('#8a3022', 0)], [0.65, '#8a3022'], [1, rgba('#8a3022', 0.85)],
        ]);
        fillEll(g, cx, bottomY - 2, tipHalf * 1.18, 8.5, g.fillStyle);
      });
    } else if (cid === 'dorgan') {
      // 광부 대장의 굵은 중앙 매듭 가닥 + 황금빛 먼지 광택
      for (const side of [-1, 1]) {
        fillEll(g, cx + side * 8.5, bottomY - 12, 4.2, 2.2, '#c89c3e');
        drawTaperedStrand(g, cx + side * 8.5, bottomY - 10, cx + side * 9.5, bottomY - 4, cx + side * 7.5, bottomY + 3, B[3], 1.8, 0.70);
      }
      drawTaperedStrand(g, cx - 2, chinY + 8, cx - 1, chinY + 20, cx, bottomY - 2, '#f0cc74', 1.1, 0.36);
    } else if (cid === 'gab') {
      // 바다 소금기가 어우러진 쿨 실버 하이라이트 결
      for (const u of [-0.55, -0.22, 0.36, 0.64]) {
        drawTaperedStrand(g, cx + u * cheekX * 0.75, chinY - 4, cx + u * 26, chinY + 10, cx + u * 24, bottomY - 5, '#9ab0c8', 1.1, 0.36);
      }
    } else if (cid === 'bolt') {
      // 정밀한 각진 수염 끝 메탈릭 하이라이트
      drawTaperedStrand(g, cx - tipHalf + 3, bottomY - 2, cx, bottomY + 1.5, cx + tipHalf - 3, bottomY - 2, '#c8d6e6', 1.15, 0.44);
    } else if (cid === 'pyros') {
      // 발명가 수염 끝 그을음 뉘앙스
      safeAlpha(g, 0.32, () => {
        fillEll(g, cx + 8, bottomY - 8, 9, 5.5, '#1e1616');
        fillEll(g, cx - 10, bottomY - 10, 7, 4.5, '#241a18');
      });
    }

    // 7) 콧수염 (아치형 다층 결 — 입을 자연스럽게 가리지 않음)
    const muW = style === 'inventor' || style === 'elder_river' ? 25 : style === 'officer' ? 19 : 22;
    const muDrop = style === 'elder_river' ? 11 : style === 'officer' ? 4 : style === 'inventor' ? -1 : 7;
    const muTop = my - 8.5;
    for (const side of [-1, 1]) {
      // 베이스 아치
      g.fillStyle = safeGrad(g, 'l', [cx, muTop, cx + side * muW, my + muDrop], [
        [0, B[3]], [0.55, B[2]], [1, B[0]],
      ]);
      g.beginPath();
      g.moveTo(cx, muTop + 0.5);
      qTo(g, cx + side * (muW * 0.48), muTop - 1.5, cx + side * muW, my + muDrop, cx, muTop + 0.5);
      qTo(g, cx + side * (muW * 0.54), my + (style === 'inventor' ? 1 : 4.5), cx, my - 2.6, cx + side * muW, my + muDrop);
      g.closePath();
      g.fill();
      // 콧수염 개별 가닥
      for (let i = 0; i < 10; i++) {
        const t = i / 9;
        const sx = cx + side * (1.2 + t * 5.2);
        const sy = muTop + 0.8 + t * 0.8;
        const ex = cx + side * (muW * (0.45 + t * 0.62));
        const ey = my - 1.5 + t * (muDrop + 2.2) + (style === 'inventor' && i > 6 ? -3.5 : 0);
        const col = i % 3 === 0 ? B[0] : (i % 3 === 1 ? B[3] : B[2]);
        drawTaperedStrand(g, sx, sy, (sx + ex) * 0.5, muTop + 0.5 + t * 2.5, ex, ey, col, i % 3 === 1 ? 1.0 : 1.35, 0.78);
      }
      // 콧수염 윤곽 미세 선
      drawTaperedStrand(g, cx + side * 1, muTop + 0.4, cx + side * muW * 0.48, muTop - 1.8, cx + side * muW, my + muDrop, out, 0.9, 0.42);
    }

    // 8) 입술 바로 아래 턱 중앙 소울 패치 & 입 표현 보강
    for (let i = -2; i <= 2; i++) {
      drawTaperedStrand(g, cx + i * 2.1, my + 5.8, cx + i * 2.0, my + 9.2, cx + i * 1.4, my + 12.2, i === 0 ? B[3] : B[1], 1.25, 0.62);
    }
    if (!mouthOpen) {
      const mCol = mixHex(ctx.SK.deep, '#703038', 0.48);
      const sm = F && F.mouth === 'smile' ? 3.2 : F && F.mouth === 'frown' ? -2.2 : F && F.mouth === 'smirk' ? -2.5 : 0;
      safeAlpha(g, 0.78, () => {
        g.strokeStyle = mCol;
        g.lineWidth = 1.9;
        g.beginPath();
        g.moveTo(cx - 8.5, my + (sm < 0 && F.mouth === 'frown' ? 2 : 0));
        qTo(g, cx, my + (sm > 0 ? 4.2 : 0.6), cx + 8.5, my + (F && F.mouth === 'smirk' ? -3.0 : sm < 0 && F.mouth === 'frown' ? 2 : 0), cx - 8.5, my);
        g.stroke();
      });
    } else if (F && F.mouth === 'grit') {
      g.fillStyle = '#fff9f8';
      g.fillRect(cx - 8.5, my - 2.5, 17, 5.2);
      safeAlpha(g, 0.65, () => {
        g.strokeStyle = '#6a3034'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(cx - 8.5, my + 0.1); g.lineTo(cx + 8.5, my + 0.1); g.stroke();
      });
    } else if (F && F.mouth === 'open') {
      fillEll(g, cx, my + 2.8, 7.2, 5.2, '#7d2636');
      fillEll(g, cx, my + 5.0, 4.6, 2.4, '#ef8094');
      g.fillStyle = '#fff9f8'; g.fillRect(cx - 5.2, my - 1.2, 10.4, 2.2);
    } else if (F && F.mouth === 'o') {
      fillEll(g, cx, my + 2.2, 4.2, 5.2, '#722032');
      fillEll(g, cx, my + 3.8, 2.2, 1.8, '#eb7a90');
    }
  }

  /* ───────── 1. 7대 아키타입 등록 (registerArchetype) ───────── */
  const ARCHETYPES = {
    bishoujo: {
      preFace(ctx) {
        drawClavicleAndNeck(ctx.g, ctx, false);
        safeAlpha(ctx.g, 0.16, () => {
          fillEll(ctx.g, ctx.cx, ctx.chinY + 12, ctx.faceW * 0.62, 20, ctx.sig.rim);
        });
      },
      postSkin(ctx) {
        drawSoftCheekPlanes(ctx.g, ctx, 0.36, 0, '#e89698');
        drawSculptedNose(ctx.g, ctx, false);
        // 눈두덩이 맑은 복숭아-장밋빛 아이섀도우
        const tint = mixHex(ctx.SK.blush, ctx.sig.glow || '#f8a8b8', 0.22);
        for (const side of [-1, 1]) {
          safeAlpha(ctx.g, 0.15, () => {
            ctx.g.fillStyle = safeGrad(ctx.g, 'r', [ctx.cx + side * ctx.eyeGap, ctx.eyeY - 10, 2, ctx.cx + side * ctx.eyeGap, ctx.eyeY - 10, 16], [
              [0, tint], [1, rgba(tint, 0)],
            ]);
            fillEll(ctx.g, ctx.cx + side * ctx.eyeGap, ctx.eyeY - 10, 16, 6.5, ctx.g.fillStyle);
          });
        }
      },
      postFeatures(ctx) {
        const lashCol = mixHex('#28181c', ctx.E[0], 0.18);
        drawLowerLashes(ctx.g, ctx, lashCol, 1, 2.8, 0.28);
        drawEyeGlowRing(ctx.g, ctx, mixHex(ctx.E[4], '#fff8f0', 0.55), 0.64);
        drawLipGloss(ctx.g, ctx, mixHex(ctx.SK.lip, '#ffb8c6', 0.55), 0.62, 4.4, 1.65);
        safeAlpha(ctx.g, 0.26, () => {
          fillEll(ctx.g, ctx.cx - ctx.faceW * 0.54, ctx.eyeY + 23, 4.6, 2.0, '#fff8f4', -0.20);
          fillEll(ctx.g, ctx.cx + ctx.faceW * 0.52, ctx.eyeY + 24, 3.2, 1.4, '#fff8f4', 0.20);
        });
      },
      postHair(ctx) {
        drawWisps(ctx.g, ctx.cx, ctx.topY, ctx.eyeY, ctx.chinY, ctx.faceW, ctx.H, ctx.sig.rim, strHash(ctx.cid || 'bj'), 2, 0.90, 0.85);
      },
    },

    bishounen: {
      preFace(ctx) {
        drawClavicleAndNeck(ctx.g, ctx, true);
      },
      postSkin(ctx) {
        drawBrowBoneShadow(ctx.g, ctx, 0.16, '#b06852');
        drawSoftCheekPlanes(ctx.g, ctx, 0.26, 0, '#b8725a');
        drawSculptedNose(ctx.g, ctx, true);
      },
      postFeatures(ctx) {
        const lashCol = mixHex('#201418', ctx.E[0], 0.16);
        if (eyesOpen(ctx.F)) {
          for (const right of [false, true]) {
            const eg = eyeGeom(ctx, right);
            drawTaperedStrand(
              ctx.g,
              eg.ecx + eg.dir * eg.ew * 0.40, eg.topY - 0.5,
              eg.ecx + eg.dir * eg.ew * 0.50, eg.topY - 1.8,
              eg.ecx + eg.dir * (eg.ew * 0.56 + 2.2), eg.topY - 2.2,
              lashCol, 1.6, 0.72
            );
          }
        }
        drawIrisSlash(ctx.g, ctx, mixHex(ctx.E[4], '#ffffff', 0.62), 0.58);
        drawLipGloss(ctx.g, ctx, mixHex(ctx.SK.hi, '#ffeae0', 0.3), 0.24, 3.4, 1.0);
      },
      postHair(ctx) {
        drawWisps(ctx.g, ctx.cx, ctx.topY, ctx.eyeY, ctx.chinY, ctx.faceW, ctx.H, ctx.sig.rim, strHash(ctx.cid || 'bn'), 2, 0.80, 0.80);
      },
    },

    mature_m: {
      preFace(ctx) {
        drawClavicleAndNeck(ctx.g, ctx, true);
        safeAlpha(ctx.g, 0.22, () => {
          fillEll(ctx.g, ctx.cx + 2, ctx.chinY + 8, ctx.faceW * 0.44, 10, ctx.SK.deep);
        });
      },
      postSkin(ctx) {
        drawBrowBoneShadow(ctx.g, ctx, 0.24, '#9e5840');
        drawSoftCheekPlanes(ctx.g, ctx, 0.28, 0, '#9e5c48');
        drawSculptedNose(ctx.g, ctx, true);
        // 정돈된 눈가 카리스마 음영
        drawCornerWrinkles(ctx.g, ctx, 1, 0.16, 0.16);
        safeAlpha(ctx.g, 0.14, () => {
          drawTaperedStrand(ctx.g, ctx.cx - 5.5, ctx.eyeY - 19, ctx.cx - 5.0, ctx.eyeY - 14, ctx.cx - 5.5, ctx.eyeY - 10, ctx.SK.sh, 1.0, 0.34);
          drawTaperedStrand(ctx.g, ctx.cx + 5.5, ctx.eyeY - 19, ctx.cx + 5.0, ctx.eyeY - 14, ctx.cx + 5.5, ctx.eyeY - 10, ctx.SK.sh, 1.0, 0.34);
        });
      },
      beard: renderLayeredBeard,
      postFeatures(ctx) {
        drawIrisSlash(ctx.g, ctx, mixHex(ctx.E[4], ctx.sig.rim || '#fff6d8', 0.48), 0.44);
      },
      postHair(ctx) {
        drawWisps(ctx.g, ctx.cx, ctx.topY, ctx.eyeY, ctx.chinY, ctx.faceW, ctx.H, ctx.sig.rim, strHash(ctx.cid || 'mm'), 2, 0.70, 0.70);
      },
    },

    mature_f: {
      preFace(ctx) {
        drawClavicleAndNeck(ctx.g, ctx, false);
        safeAlpha(ctx.g, 0.18, () => {
          fillEll(ctx.g, ctx.cx, ctx.chinY + 10, ctx.faceW * 0.58, 16, ctx.sig.rim);
        });
      },
      postSkin(ctx) {
        drawBrowBoneShadow(ctx.g, ctx, 0.12, '#9c6878');
        drawSoftCheekPlanes(ctx.g, ctx, 0.34, 0, '#b87a86');
        drawSculptedNose(ctx.g, ctx, false);
        const tint = mixHex(ctx.E[2], '#8e5a9e', 0.34);
        for (const side of [-1, 1]) {
          safeAlpha(ctx.g, 0.15, () => {
            ctx.g.fillStyle = safeGrad(ctx.g, 'r', [ctx.cx + side * ctx.eyeGap, ctx.eyeY - 10, 2, ctx.cx + side * ctx.eyeGap, ctx.eyeY - 10, 16], [
              [0, tint], [1, rgba(tint, 0)],
            ]);
            fillEll(ctx.g, ctx.cx + side * ctx.eyeGap, ctx.eyeY - 10, 16, 6.5, ctx.g.fillStyle);
          });
        }
      },
      postFeatures(ctx) {
        const lashCol = mixHex('#241620', ctx.E[0], 0.20);
        drawLowerLashes(ctx.g, ctx, lashCol, 1, 2.5, 0.26);
        drawEyeGlowRing(ctx.g, ctx, mixHex(ctx.E[4], '#f4e0ff', 0.45), 0.50);
        drawLipGloss(ctx.g, ctx, mixHex(ctx.SK.lip, '#c86c8e', 0.45), 0.48, 4.8, 1.65);
        drawCornerWrinkles(ctx.g, ctx, 1, 0.12, 0.14);
      },
      postHair(ctx) {
        drawWisps(ctx.g, ctx.cx, ctx.topY, ctx.eyeY, ctx.chinY, ctx.faceW, ctx.H, ctx.sig.rim, strHash(ctx.cid || 'mf'), 2, 0.85, 0.85);
      },
    },

    elder_f: {
      preFace(ctx) {
        drawClavicleAndNeck(ctx.g, ctx, false);
        safeAlpha(ctx.g, 0.18, () => {
          fillEll(ctx.g, ctx.cx, ctx.headY + 6, ctx.faceW * 1.15, 54, mixHex(ctx.sig.glow, '#fff4e0', 0.4));
        });
      },
      postSkin(ctx) {
        drawSoftCheekPlanes(ctx.g, ctx, 0.30, 0, '#c88c7a');
        drawSculptedNose(ctx.g, ctx, false);
        // 따뜻하고 인자한 미소 주름 — 부드러운 서브서피스 톤(alpha 0.14~0.16)
        drawCornerWrinkles(ctx.g, ctx, 2, 0.15, 0.12);
        drawSmileFolds(ctx.g, ctx, 0.13, '#c88c78');
        safeAlpha(ctx.g, 0.20, () => {
          fillEll(ctx.g, ctx.cx, ctx.topY + 34, 22, 8.5, mixHex(ctx.SK.hi, '#fff6eb', 0.4));
        });
      },
      postFeatures(ctx) {
        if (canIrisFx(ctx)) {
          for (const right of [false, true]) {
            const eg = eyeGeom(ctx, right);
            safeAlpha(ctx.g, 0.50, () => {
              fillEll(ctx.g, eg.icx - eg.irx * 0.25, eg.icy - eg.iry * 0.28, 2.2, 2.2, '#fffdf6');
            });
          }
        }
        drawLipGloss(ctx.g, ctx, mixHex(ctx.SK.lip, '#e0a098', 0.45), 0.32, 4.2, 1.4);
        safeAlpha(ctx.g, 0.22, () => {
          fillEll(ctx.g, ctx.cx - ctx.faceW * 0.52, ctx.eyeY + 21, 8.5, 4.2, mixHex(ctx.SK.blush, '#ffdac8', 0.45), -0.15);
          fillEll(ctx.g, ctx.cx + ctx.faceW * 0.52, ctx.eyeY + 21, 8.5, 4.2, mixHex(ctx.SK.blush, '#ffdac8', 0.45), 0.15);
        });
      },
      postHair(ctx) {
        const wispCol = mixHex(ctx.H[3], '#fffdf8', 0.28);
        drawWisps(ctx.g, ctx.cx, ctx.topY, ctx.eyeY, ctx.chinY, ctx.faceW, ctx.H, wispCol, strHash(ctx.cid || 'ef'), 2, 0.78, 0.75);
      },
    },

    elder_m: {
      preFace(ctx) {
        drawClavicleAndNeck(ctx.g, ctx, true);
      },
      postSkin(ctx) {
        drawBrowBoneShadow(ctx.g, ctx, 0.22, '#a06850');
        drawSoftCheekPlanes(ctx.g, ctx, 0.28, 0, '#a86e56');
        drawSculptedNose(ctx.g, ctx, true);
        const wCol = mixHex(ctx.SK.mid, '#a06c54', 0.34);
        for (let i = 0; i < 2; i++) {
          const wy = ctx.topY + 34 + i * 7.5;
          drawTaperedStrand(ctx.g, ctx.cx - 20 + i * 4, wy, ctx.cx, wy - 2.0, ctx.cx + 20 - i * 4, wy, wCol, 1.0, 0.18 - i * 0.03);
        }
        drawCornerWrinkles(ctx.g, ctx, 2, 0.19, 0.16);
        drawSmileFolds(ctx.g, ctx, 0.16, '#a46c54');
      },
      beard: renderLayeredBeard,
      postFeatures(ctx) {
        if (canIrisFx(ctx)) {
          for (const right of [false, true]) {
            const eg = eyeGeom(ctx, right);
            safeAlpha(ctx.g, 0.56, () => {
              drawStar4(ctx.g, eg.icx - eg.irx * 0.28, eg.icy - eg.iry * 0.28, 2.0, '#fffef4', 0.70);
            });
          }
        }
        const bSrc = ctx.s.beard || ctx.H[3];
        const B = matTones(bSrc, lumOf(bSrc) < 0.70);
        const browY = ctx.eyeY - 16;
        for (const side of [-1, 1]) {
          for (let i = 0; i < 5; i++) {
            const t = i / 4;
            const bx = ctx.cx + side * (ctx.eyeGap - 10 + t * 22);
            const by = browY - Math.sin(t * Math.PI) * 3.0;
            drawTaperedStrand(ctx.g, bx, by + 1.2, bx + side * 2.2, by - 3.0, bx + side * 4.8, by - 1.2 + t * 1.8, i % 2 === 0 ? B[3] : B[2], 1.15, 0.44);
          }
        }
      },
      postHair(ctx) {
        const wispCol = mixHex(ctx.H[3], '#ffffff', 0.28);
        drawWisps(ctx.g, ctx.cx, ctx.topY, ctx.eyeY, ctx.chinY, ctx.faceW, ctx.H, wispCol, strHash(ctx.cid || 'em'), 2, 0.72, 0.68);
      },
    },

    child: {
      preFace(ctx) {
        safeAlpha(ctx.g, 0.22, () => {
          fillEll(ctx.g, ctx.cx - ctx.faceW + 2, ctx.headY + 12, 9, 11, '#ffbaa8');
          fillEll(ctx.g, ctx.cx + ctx.faceW - 2, ctx.headY + 12, 9, 11, '#ffbaa8');
        });
      },
      postSkin(ctx) {
        const peach = mixHex(ctx.SK.blush, '#ffa8a0', 0.38);
        safeAlpha(ctx.g, 0.22, () => {
          ctx.g.fillStyle = safeGrad(ctx.g, 'r', [ctx.cx, ctx.eyeY + 21, 2, ctx.cx, ctx.eyeY + 21, 22], [
            [0, peach], [1, rgba(peach, 0)],
          ]);
          fillEll(ctx.g, ctx.cx, ctx.eyeY + 21, 22, 6.8, ctx.g.fillStyle);
        });
        safeAlpha(ctx.g, 0.34, () => {
          fillEll(ctx.g, ctx.cx - ctx.faceW * 0.48, ctx.eyeY + 21, 8.5, 4.8, '#fff8f2', -0.2);
          fillEll(ctx.g, ctx.cx + ctx.faceW * 0.48, ctx.eyeY + 21, 6.8, 3.8, '#fff8f2', 0.2);
          fillEll(ctx.g, ctx.cx - 8, ctx.topY + 34, 16, 7.5, '#fffaf4', -0.15);
        });
        safeAlpha(ctx.g, 0.56, () => {
          fillEll(ctx.g, ctx.cx - 0.8, noseTipY(ctx) - 1.5, 2.0, 1.2, '#ffffff');
        });
      },
      postFeatures(ctx) {
        drawLowerLashes(ctx.g, ctx, mixHex('#28181c', ctx.E[0], 0.18), 1, 2.4, 0.22);
        drawEyeGlowRing(ctx.g, ctx, '#fffdf4', 0.72);
        if (canIrisFx(ctx)) {
          for (const right of [false, true]) {
            const eg = eyeGeom(ctx, right);
            safeAlpha(ctx.g, 0.85, () => {
              fillEll(ctx.g, eg.icx + eg.irx * 0.30, eg.icy - eg.iry * 0.32, 1.5, 1.5, '#ffffff');
            });
          }
        }
        drawLipGloss(ctx.g, ctx, mixHex(ctx.SK.lip, '#ffbcc0', 0.5), 0.46, 3.4, 1.25);
      },
      postHair(ctx) {
        drawWisps(ctx.g, ctx.cx, ctx.topY, ctx.eyeY, ctx.chinY, ctx.faceW, ctx.H, mixHex(ctx.H[3], '#fff8ec', 0.30), strHash(ctx.cid || 'ch'), 2, 0.90, 0.68);
      },
    },
  };

  Object.keys(ARCHETYPES).forEach((name) => {
    if (typeof P.registerArchetype === 'function') P.registerArchetype(name, ARCHETYPES[name]);
  });

  /* ───────── 2. 49인 전원 시그니처 등록 (00_cast.js 47인 전원 + 주인공 남/여) ───────── */
  const SIGNATURES = {
    /* 주인공 */
    hero_boy:   { bg: ['#1a2d3d', '#244a50', '#0f1d28'], glow: '#6ef0a6', rim: '#c8ffe2', fx: 'spark',   fxCol: '#b8ffd2', orn: 'dawnRing',   tilt: -0.020 },
    hero_girl:  { bg: ['#1d3040', '#295054', '#111f2a'], glow: '#8cf6bc', rim: '#dcffea', fx: 'petal',   fxCol: '#ffe8b8', orn: 'dawnRing',   tilt: 0.018 },

    /* 주인공 쪽 */
    toria:      { bg: ['#2e2214', '#634322', '#1a120a'], glow: '#ffc878', rim: '#ffebba', fx: 'leaf',    fxCol: '#e8d078', orn: null,         tilt: 0.020 },
    evelyn:     { bg: ['#152718', '#2f5434', '#0e1a10'], glow: '#92ea8c', rim: '#d4fac8', fx: 'leaf',    fxCol: '#b0f49c', orn: 'dawnRing',   tilt: 0.014 },
    serin:      { bg: ['#22294a', '#4e527c', '#1a1c30'], glow: '#fff8dc', rim: '#fff9e8', fx: 'feather', fxCol: '#fff8e8', orn: 'celestial',  tilt: 0.015 },
    kairon:     { bg: ['#26111b', '#56202a', '#160a10'], glow: '#f8bc5a', rim: '#ffdc92', fx: 'ember',   fxCol: '#ffc26a', orn: 'royalCrest', tilt: -0.018 },
    aurum:      { bg: ['#362614', '#724e1e', '#20160b'], glow: '#ffe884', rim: '#fff4b0', fx: 'dawn',    fxCol: '#fff2a8', orn: 'sunBurst',   tilt: -0.016 },

    /* 그린 */
    marien:     { bg: ['#2f2012', '#644424', '#1b120a'], glow: '#ffd080', rim: '#ffecb8', fx: 'petal',   fxCol: '#ffe29c', orn: null,         tilt: 0.016 },
    verdex:     { bg: ['#1e2816', '#3d522a', '#12180c'], glow: '#c8ec9c', rim: '#e6f8c8', fx: 'leaf',    fxCol: '#d2f0a2', orn: null,         tilt: -0.008 },
    berna:      { bg: ['#2f1828', '#6b324e', '#1a0e18'], glow: '#ffa2c6', rim: '#ffd8e8', fx: 'petal',   fxCol: '#ffbcd6', orn: null,         tilt: 0.022 },
    karel:      { bg: ['#132540', '#274f82', '#0d1828'], glow: '#80ccff', rim: '#cceaff', fx: 'spark',   fxCol: '#bae6ff', orn: null,         tilt: -0.018 },
    noah:       { bg: ['#1d2636', '#3f4e66', '#131a26'], glow: '#dceaf8', rim: '#f0f6ff', fx: 'dawn',    fxCol: '#f2f6ff', orn: 'dawnRing',   tilt: 0.015 },
    gordi:      { bg: ['#1a182d', '#3a345c', '#100e1c'], glow: '#b8a8f0', rim: '#dcd4ff', fx: 'star',    fxCol: '#d4c8ff', orn: null,         tilt: -0.012 },
    elm:        { bg: ['#122634', '#29546b', '#0c1822'], glow: '#98daf0', rim: '#d0f2ff', fx: 'bubble',  fxCol: '#c6f0ff', orn: null,         tilt: -0.006 },

    /* 레드 */
    volkan:     { bg: ['#2c110c', '#702a14', '#160807'], glow: '#ff8838', rim: '#ffbc6e', fx: 'ember',   fxCol: '#ffa046', orn: null,         tilt: -0.010 },
    rud:        { bg: ['#2d1416', '#622620', '#180c0d'], glow: '#ff8e58', rim: '#ffc48e', fx: 'ember',   fxCol: '#ff9a5c', orn: 'slashGlow',  tilt: -0.022 },
    lea:        { bg: ['#301818', '#6c2e24', '#1b0e0e'], glow: '#ffbc6e', rim: '#ffdc9a', fx: 'ember',   fxCol: '#ffd474', orn: 'dawnRing',   tilt: -0.018 },
    astel:      { bg: ['#0f1832', '#263666', '#0a1022'], glow: '#8ebcFF', rim: '#c8e0ff', fx: 'star',    fxCol: '#deeaff', orn: 'constell',   tilt: 0.010 },
    dorgan:     { bg: ['#291d10', '#5c421e', '#171008'], glow: '#ffd868', rim: '#ffecaa', fx: 'gold',    fxCol: '#ffe280', orn: null,         tilt: -0.012 },

    /* 블루 */
    hemia:      { bg: ['#102634', '#205266', '#0b1822'], glow: '#7ce6f4', rim: '#bcf4ff', fx: 'rune',    fxCol: '#a6f2ff', orn: 'runeRing',   tilt: 0.018 },
    octavio:    { bg: ['#1c1434', '#3c2c6a', '#100c20'], glow: '#cfa4ff', rim: '#e8d4ff', fx: 'bubble',  fxCol: '#dcd0ff', orn: 'runeRing',   tilt: 0.008 },
    luce:       { bg: ['#182e48', '#3c5a74', '#182436'], glow: '#ffde7c', rim: '#ffecaa', fx: 'bubble',  fxCol: '#fff2bc', orn: 'sunBurst',   tilt: 0.022 },
    gab:        { bg: ['#122238', '#294872', '#0c1524'], glow: '#98bef0', rim: '#d0e6ff', fx: 'bubble',  fxCol: '#c6dcff', orn: null,         tilt: -0.010 },

    /* 옐로 */
    pika:       { bg: ['#2c1f12', '#603e1c', '#18100a'], glow: '#ffda60', rim: '#ffec9a', fx: 'spark',   fxCol: '#ffe474', orn: null,         tilt: -0.026 },
    goldy:      { bg: ['#2c151e', '#663c18', '#1c100a'], glow: '#ffe05c', rim: '#fff2a8', fx: 'gold',    fxCol: '#ffe87c', orn: 'royalCrest', tilt: -0.018 },
    yana:       { bg: ['#261e30', '#644432', '#1c1412'], glow: '#5cd4c8', rim: '#ffdda2', fx: 'star',    fxCol: '#ffe6aa', orn: 'constell',   tilt: 0.022 },

    /* 퍼플 */
    vera:       { bg: ['#1d1232', '#462a6c', '#120c20'], glow: '#d6a2ff', rim: '#f0d4ff', fx: 'rune',    fxCol: '#e8bcff', orn: 'runeRing',   tilt: 0.015 },
    viola:      { bg: ['#1f1038', '#502478', '#120a24'], glow: '#ffd85e', rim: '#f0c6ff', fx: 'star',    fxCol: '#ffe684', orn: 'runeRing',   tilt: -0.022 },
    sybil:      { bg: ['#18142e', '#3e3462', '#100d1c'], glow: '#ccbcf8', rim: '#e8e0ff', fx: 'bubble',  fxCol: '#e0d6ff', orn: 'eclipse',    tilt: 0.010 },

    /* 무지개 */
    rolo:       { bg: ['#28183a', '#5e2c58', '#1a1230'], glow: '#ff9ad6', rim: '#ffda9e', fx: 'spark',   fxCol: '#ffe684', orn: null,         tilt: -0.018 },
    chroma:     { bg: ['#182d24', '#3d5e48', '#12201c'], glow: '#ffb8d8', rim: '#f2ffd8', fx: 'petal',   fxCol: '#ffc4de', orn: 'dawnRing',   tilt: 0.016 },
    nube:       { bg: ['#1c3c68', '#4888c4', '#224878'], glow: '#e8f6ff', rim: '#ffffff', fx: 'star',    fxCol: '#fff8dc', orn: 'dawnRing',   tilt: 0.008 },

    /* 화이트 */
    lumie:      { bg: ['#24304a', '#50668c', '#1e2438'], glow: '#fff4d0', rim: '#fff8e2', fx: 'feather', fxCol: '#fff8e8', orn: 'saintHalo',  tilt: 0.015 },
    edel:       { bg: ['#182442', '#34568c', '#10182c'], glow: '#a0d6ff', rim: '#dcf0ff', fx: 'frost',   fxCol: '#e2f4ff', orn: 'iceCrest',   tilt: -0.018 },
    iska:       { bg: ['#16283e', '#2e5276', '#0e1928'], glow: '#c4ecff', rim: '#e8f8ff', fx: 'frost',   fxCol: '#eaf8ff', orn: 'saintHalo',  tilt: 0.010 },
    nive:       { bg: ['#22324c', '#4a6482', '#1a2436'], glow: '#ffdada', rim: '#ecf6ff', fx: 'frost',   fxCol: '#ffffff', orn: null,         tilt: 0.022 },

    /* 그레이 */
    bolt:       { bg: ['#181e2a', '#3a4458', '#11141c'], glow: '#9ecae8', rim: '#dceefa', fx: 'gear',    fxCol: '#c8d0e0', orn: 'gears',      tilt: -0.010 },
    sepia:      { bg: ['#281e1a', '#543e34', '#181210'], glow: '#ffc07c', rim: '#ffdcB0', fx: 'gear',    fxCol: '#eccea8', orn: 'gears',      tilt: 0.018 },

    /* 블랙 */
    midnight:   { bg: ['#111022', '#2b2048', '#0a0814'], glow: '#e8c860', rim: '#d8c8ff', fx: 'star',    fxCol: '#ffe896', orn: 'eclipse',    tilt: -0.014 },
    nocturne:   { bg: ['#0e0a1c', '#26163e', '#080610'], glow: '#b46eff', rim: '#d4a8ff', fx: 'smoke',   fxCol: '#a86cf4', orn: 'eclipse',    tilt: -0.022 },
    lyra:       { bg: ['#18102c', '#3c2662', '#0e0a1c'], glow: '#d4a8ff', rim: '#ecd4ff', fx: 'note',    fxCol: '#ecc8ff', orn: 'constell',   tilt: 0.022 },

    /* 알록달록 */
    pyros:      { bg: ['#2c1624', '#5c2a46', '#1a0c14'], glow: '#ff9cc8', rim: '#ffe0a8', fx: 'ember',   fxCol: '#ffbe74', orn: 'sunBurst',   tilt: -0.016 },
    bomba:      { bg: ['#2b1b12', '#603e24', '#1a100c'], glow: '#ffa84e', rim: '#ffe48e', fx: 'spark',   fxCol: '#ffd46c', orn: 'sunBurst',   tilt: -0.022 },

    /* 하늘 */
    stella:     { bg: ['#0c1c30', '#183c5c', '#081220'], glow: '#7af0ff', rim: '#d4faff', fx: 'star',    fxCol: '#ccf8ff', orn: 'constell',   tilt: 0 },

    /* 새 인물 */
    cassian:    { bg: ['#141628', '#361c30', '#0c0d1a'], glow: '#ec4c60', rim: '#ff9aa8', fx: 'petal',   fxCol: '#ff6a7e', orn: 'slashGlow',  tilt: -0.028 },
    graus:      { bg: ['#201418', '#46222a', '#140c10'], glow: '#cc4e58', rim: '#e49c9c', fx: 'ember',   fxCol: '#e47e6e', orn: null,         tilt: 0.010 },

    /* 괴물 · 그림자 */
    blacksun:   { bg: ['#08040e', '#260b24', '#040208'], glow: '#ff2e5e', rim: '#ff8ea8', fx: 'smoke',   fxCol: '#ff2e5e', orn: 'eclipse',    tilt: 0 },
    hollowking: { bg: ['#0e1424', '#223254', '#080c16'], glow: '#8ad8ff', rim: '#dceeff', fx: 'frost',   fxCol: '#d8eeff', orn: 'iceCrest',   tilt: 0 },
    treant:     { bg: ['#112416', '#264d2b', '#0b180e'], glow: '#c8ff8c', rim: '#e8ffc4', fx: 'leaf',    fxCol: '#b6f088', orn: null,         tilt: 0 },
  };

  Object.keys(SIGNATURES).forEach((cid) => {
    if (typeof P.registerSignature === 'function') P.registerSignature(cid, SIGNATURES[cid]);
  });

  /* ───────── 3. 41인 전원 전용 오버레이 등록 (registerCharOverlay) ───────── */
  const OVERLAYS = {
    hero_boy(ctx) {
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + eg.iry * 0.28, 2.0, '#c8ffe0', 0.72);
        }
      }
    },

    hero_girl(ctx) {
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + eg.iry * 0.28, 2.2, '#d8ffe8', 0.78);
        }
      }
      safeAlpha(ctx.g, 0.24, () => {
        fillEll(ctx.g, ctx.cx - ctx.faceW * 0.54, ctx.eyeY + 22, 5.2, 2.2, '#ffecd2', -0.2);
      });
    },

    serin(ctx) {
      // 황금빛 여명 별동공 (눈동자 내부에만 작고 선명하게 배치)
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          safeAlpha(ctx.g, 0.86, () => {
            drawStar4(ctx.g, eg.icx, eg.icy + 0.5, 2.8, '#fff4b8', 0.85);
            drawStar4(ctx.g, eg.icx, eg.icy + 0.5, 1.6, '#ffffff', 0.92);
          });
        }
      }
    },

    kairon(ctx) {
      // 황금 제왕 광휘 + 세련된 중년 기품
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          safeAlpha(ctx.g, 0.78, () => {
            drawStar4(ctx.g, eg.icx + eg.irx * 0.08, eg.icy - eg.iry * 0.12, 2.3, '#fff2b0', 0.82);
          });
        }
      }
      safeAlpha(ctx.g, 0.26, () => {
        drawTaperedStrand(ctx.g, ctx.cx - 1.8, ctx.eyeY + 1, ctx.cx - 1.4, ctx.eyeY + 14, ctx.cx - 1.0, noseTipY(ctx) - 2, '#fff0b8', 1.2, 0.42);
      });
    },

    aurum(ctx) {
      // 태초 여명 광채 (동공 내부 별빛)
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy, 2.8, '#fff6b0', 0.86);
          drawStar4(ctx.g, eg.icx, eg.icy, 1.5, '#ffffff', 0.92);
        }
      }
    },

    cassian(ctx) {
      // 진홍 칼날 광채 동공 + 날렵한 눈매
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          safeAlpha(ctx.g, 0.86, () => {
            fillEll(ctx.g, eg.icx, eg.icy, 1.5, eg.iry * 0.40, '#3a0814');
            fillEll(ctx.g, eg.icx + eg.irx * 0.28, eg.icy - eg.iry * 0.26, 1.8, 1.8, '#ffdce2');
            fillEll(ctx.g, eg.icx, eg.icy + eg.iry * 0.30, 1.8, 1.1, '#ff788c');
          });
        }
      }
    },

    graus(ctx) {
      // 각진 장교 수염은 beard 훅에서 처리; 흉터 입체감 & 서늘한 안광
      const ty = ctx.eyeY;
      safeAlpha(ctx.g, 0.72, () => {
        drawTaperedStrand(ctx.g, ctx.cx + 17.5, ty + 13, ctx.cx + 25.0, ty + 24, ctx.cx + 32, ty + 36, '#8f3038', 2.4, 0.56);
        drawTaperedStrand(ctx.g, ctx.cx + 16.0, ty + 13.5, ctx.cx + 23.5, ty + 24.5, ctx.cx + 30.5, ty + 36.5, '#f2bab8', 1.0, 0.48);
        for (const t of [0.28, 0.56, 0.80]) {
          const sx = ctx.cx + 17.5 + (32 - 17.5) * t;
          const sy = ty + 13 + 23 * t;
          drawTaperedStrand(ctx.g, sx - 2.0, sy + 1.4, sx, sy, sx + 2.0, sy - 1.4, '#9e3e44', 0.85, 0.44);
        }
      });
    },

    nocturne(ctx) {
      // 자수정 안광 + 신비로운 그늘
      safeAlpha(ctx.g, 0.20, () => {
        ctx.g.fillStyle = safeGrad(ctx.g, 'l', [0, ctx.topY + 12, 0, ctx.eyeY + 2], [
          [0, rgba('#140c24', 0.75)], [1, rgba('#140c24', 0)],
        ]);
        ctx.g.fillRect(ctx.cx - ctx.faceW, ctx.topY + 10, ctx.faceW * 2, ctx.eyeY - ctx.topY - 6);
      });
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + 0.5, 2.5, '#ead4ff', 0.86);
        }
      }
    },

    lumie(ctx) {
      // 성녀 청아한 눈물점 + 맑은 별빛
      fillEll(ctx.g, ctx.cx - ctx.eyeGap - 5.5, ctx.eyeY + 16.5, 1.35, 1.3, mixHex(ctx.SK.deep, '#6e5c7a', 0.35));
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx - eg.irx * 0.10, eg.icy + eg.iry * 0.30, 2.2, '#e8f4ff', 0.82);
        }
      }
    },

    edel(ctx) {
      // 백은 기사 냉청광
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx + eg.irx * 0.22, eg.icy - eg.iry * 0.22, 2.2, '#ffffff', 0.86);
        }
      }
    },

    iska(ctx) {
      // 서리빛 이마 성광 문양만 청초하게 (감긴 눈 아래 붉은/어두운 호 완전 제거!)
      const fx = ctx.cx, fy = ctx.eyeY - 28;
      safeAlpha(ctx.g, 0.82, () => {
        drawStar4(ctx.g, fx, fy, 4.8, '#bce8ff', 0.88);
        drawStar4(ctx.g, fx, fy, 2.4, '#ffffff', 0.95);
        fillEll(ctx.g, fx, fy + 8.5, 1.2, 1.2, '#e8f8ff');
      });
    },

    nive(ctx) {
      // 눈밭 홍조 + 발랄한 하이라이트 (부드러운 톤)
      for (const side of [-1, 1]) {
        safeAlpha(ctx.g, 0.22, () => {
          fillEll(ctx.g, ctx.cx + side * ctx.faceW * 0.52, ctx.eyeY + 21, 11, 6.2, '#ff98a4');
        });
      }
      safeAlpha(ctx.g, 0.22, () => fillEll(ctx.g, ctx.cx, noseTipY(ctx) + 0.5, 3.6, 2.2, '#ffa2ae'));
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + eg.iry * 0.28, 2.0, '#e8f8ff', 0.84);
        }
      }
    },

    rud(ctx) {
      // 뺨 흉터 입체감 + 결의의 불꽃 홍채
      const ty = ctx.eyeY;
      safeAlpha(ctx.g, 0.78, () => {
        drawTaperedStrand(ctx.g, ctx.cx + 17.2, ty + 13, ctx.cx + 25.0, ty + 24, ctx.cx + 32.0, ty + 36.0, '#9c363e', 2.4, 0.62);
        drawTaperedStrand(ctx.g, ctx.cx + 16.0, ty + 13.6, ctx.cx + 23.8, ty + 24.6, ctx.cx + 30.8, ty + 36.6, '#ffd0cc', 1.0, 0.54);
      });
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx - eg.irx * 0.16, eg.icy + eg.iry * 0.26, 2.1, '#ffefaa', 0.84);
        }
      }
    },

    lea(ctx) {
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx + eg.irx * 0.14, eg.icy + eg.iry * 0.26, 2.1, '#ffefa6', 0.80);
        }
      }
    },

    volkan(ctx) {
      // 불꽃 대장장이 수염은 beard 훅에서 처리; 은은한 홍채 불빛만 유지 (턱 붉은 얼룩 제거)
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          fillEll(ctx.g, eg.icx, eg.icy + eg.iry * 0.30, eg.irx * 0.34, 1.5, '#ffaa54');
        }
      }
    },

    astel(ctx) {
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + eg.iry * 0.22, 2.2, '#dcebff', 0.78);
        }
      }
    },

    hemia(ctx) {
      // 청록 도서관 광채 + 수줍은 볼빛
      for (const side of [-1, 1]) {
        safeAlpha(ctx.g, 0.24, () => {
          fillEll(ctx.g, ctx.cx + side * ctx.faceW * 0.54, ctx.eyeY + 22, 10.5, 5.2, '#ff9fb0');
        });
      }
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx - eg.irx * 0.12, eg.icy + eg.iry * 0.30, 2.1, '#a6f4ff', 0.80);
        }
      }
    },

    luce(ctx) {
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + eg.iry * 0.28, 2.5, '#fff2b0', 0.86);
        }
      }
      safeAlpha(ctx.g, 0.24, () => {
        fillEll(ctx.g, ctx.cx - 21, ctx.eyeY + 17, 5, 2.5, '#fff0c8');
        fillEll(ctx.g, ctx.cx + 21, ctx.eyeY + 17, 5, 2.5, '#fff0c8');
      });
    },

    pika(ctx) {
      // 당돌한 고양이 눈매 (세로 동공)
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          safeAlpha(ctx.g, 0.84, () => {
            fillEll(ctx.g, eg.icx, eg.icy, 1.8, eg.iry * 0.56, '#1a120c');
            fillEll(ctx.g, eg.icx + eg.irx * 0.28, eg.icy - eg.iry * 0.26, 1.8, 1.8, '#fff8c4');
          });
        }
      }
    },

    goldy(ctx) {
      // 황금 야망 눈빛
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx - eg.irx * 0.18, eg.icy - eg.iry * 0.22, 2.3, '#fff6be', 0.88);
        }
      }
    },

    yana(ctx) {
      // 청록 여우 눈동자 세로 하이라이트
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          safeAlpha(ctx.g, 0.84, () => {
            fillEll(ctx.g, eg.icx, eg.icy, 1.7, eg.iry * 0.56, '#0e2c2c');
            drawStar4(ctx.g, eg.icx - eg.irx * 0.24, eg.icy - eg.iry * 0.26, 2.0, '#ffffff', 0.84);
          });
        }
      }
    },

    vera(ctx) {
      // 지적인 미인점 + 보랏빛 눈매
      fillEll(ctx.g, ctx.cx + 24, ctx.eyeY + 17, 1.8, 1.75, '#3e2640');
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + eg.iry * 0.26, 2.0, '#f0d4ff', 0.76);
        }
      }
    },

    viola(ctx) {
      // 보라/황금 쌍별 동공 (눈동자 내부에만 또렷하게)
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          safeAlpha(ctx.g, 0.88, () => {
            drawStar4(ctx.g, eg.icx - eg.irx * 0.14, eg.icy - eg.iry * 0.14, 2.4, '#ffe884', 0.90);
            drawStar4(ctx.g, eg.icx + eg.irx * 0.20, eg.icy + eg.iry * 0.24, 1.9, '#ecc4ff', 0.85);
          });
        }
      }
    },

    sybil(ctx) {
      // 고요한 점성 주름 (온화하게 완화)
      drawCornerWrinkles(ctx.g, ctx, 2, 0.14, 0.14);
    },

    lyra(ctx) {
      // 황혼 자수정 눈매 + 눈물점 (눈밑 호 제거)
      fillEll(ctx.g, ctx.cx + 16, ctx.chinY - 12, 1.7, 1.65, '#3b2442');
      fillEll(ctx.g, ctx.cx - ctx.eyeGap - 5.2, ctx.eyeY + 16.5, 1.35, 1.3, '#462c52');
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + eg.iry * 0.28, 2.2, '#ecd4ff', 0.80);
        }
      }
    },

    rolo(ctx) {
      // 우아한 광대 마름모 문양 (작고 세련되게)
      for (const right of [false, true]) {
        const eg = eyeGeom(ctx, right);
        const tx = eg.ecx;
        const ty = eg.ecy + eg.eh * 0.56;
        safeAlpha(ctx.g, 0.82, () => {
          fillPoly(ctx.g, [[tx, ty], [tx + 2.6, ty + 5.2], [tx, ty + 10.0], [tx - 2.6, ty + 5.2]], right ? '#48c8e8' : '#ff68a8');
          fillEll(ctx.g, tx, ty + 11.8, 1.5, 1.5, '#ffd85c');
        });
      }
    },

    chroma(ctx) {
      safeAlpha(ctx.g, 0.24, () => {
        fillEll(ctx.g, ctx.cx - ctx.faceW * 0.54, ctx.eyeY + 20, 10, 5, '#ffb2cc', -0.2);
        fillEll(ctx.g, ctx.cx + ctx.faceW * 0.54, ctx.eyeY + 20, 10, 5, '#ffb2cc', 0.2);
      });
    },

    bolt(ctx) {
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          fillEll(ctx.g, eg.icx + eg.irx * 0.24, eg.icy - eg.iry * 0.24, 1.8, 1.8, '#d8f0ff');
        }
      }
    },

    sepia(ctx) {
      // 자동인형: 탁한 회보라빛 완화 — 맑은 도자기 상아빛 광택 + 정교한 관절선 + 호박빛 안광
      const { cx, eyeY, chinY, faceW, topY } = ctx;
      safeAlpha(ctx.g, 0.30, () => {
        ctx.g.fillStyle = safeGrad(ctx.g, 'r', [cx - 10, eyeY + 12, 6, cx, eyeY + 10, faceW * 1.05], [
          [0, '#fff9f2'], [0.65, 'rgba(255,244,236,0.28)'], [1, 'rgba(255,244,236,0)'],
        ]);
        fillEll(ctx.g, cx - 2, eyeY + 12, faceW * 0.90, 44, ctx.g.fillStyle);
      });
      safeAlpha(ctx.g, 0.26, () => {
        fillEll(ctx.g, cx - 6, topY + 36, 20, 9, '#fffaf5', -0.1);
        fillEll(ctx.g, cx - faceW * 0.48, eyeY + 20, 10, 5.2, '#fff5f2', -0.2);
        fillEll(ctx.g, cx + faceW * 0.48, eyeY + 20, 8.5, 4.4, '#fff5f2', 0.2);
      });
      safeAlpha(ctx.g, 0.34, () => {
        for (const side of [-1, 1]) {
          drawTaperedStrand(ctx.g, cx + side * (faceW - 10), eyeY + 22, cx + side * (faceW - 16), eyeY + 32, cx + side * (faceW - 21), chinY - 14, '#9aa8be', 0.85, 0.52);
        }
      });
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          safeAlpha(ctx.g, 0.84, () => {
            fillEll(ctx.g, eg.icx, eg.icy + eg.iry * 0.28, 2.0, 1.3, '#ffe090');
            fillEll(ctx.g, eg.icx - eg.irx * 0.24, eg.icy - eg.iry * 0.24, 1.7, 1.7, '#ffffff');
          });
        }
      }
    },

    evelyn(ctx) {
      // 온화하고 단단한 기품 (중복 잔머리 호출 제거)
      safeAlpha(ctx.g, 0.22, () => {
        fillEll(ctx.g, ctx.cx - ctx.faceW * 0.50, ctx.eyeY + 20, 9.5, 4.8, '#ffd8c4');
        fillEll(ctx.g, ctx.cx + ctx.faceW * 0.50, ctx.eyeY + 20, 9.5, 4.8, '#ffd8c4');
      });
    },

    marien(ctx) {
      // 따뜻한 미소 홍조
      for (const side of [-1, 1]) {
        safeAlpha(ctx.g, 0.26, () => {
          fillEll(ctx.g, ctx.cx + side * ctx.faceW * 0.50, ctx.eyeY + 21, 11.5, 6.0, '#ffaa98');
        });
      }
    },

    verdex(ctx) {
      safeAlpha(ctx.g, 0.18, () => {
        fillEll(ctx.g, ctx.cx, ctx.topY + 32, 22, 8.5, '#fff8e8');
      });
    },

    elm(ctx) {
      // 강변 영감님 수염은 beard 훅에서 처리
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          fillEll(ctx.g, eg.icx, eg.icy + eg.iry * 0.28, 1.8, 1.2, '#bceaff');
        }
      }
    },

    dorgan(ctx) {
      safeAlpha(ctx.g, 0.20, () => {
        fillEll(ctx.g, ctx.cx - 22, ctx.eyeY + 18, 9, 4.5, '#ffdf88');
      });
    },

    gab(ctx) {
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          fillEll(ctx.g, eg.icx, eg.icy + eg.iry * 0.28, eg.irx * 0.34, 1.4, '#bce0ff');
        }
      }
    },

    gordi(ctx) {
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          fillEll(ctx.g, eg.icx, eg.icy + eg.iry * 0.26, 1.8, 1.1, '#d8d0f8');
        }
      }
    },

    pyros(ctx) {
      // 호쾌한 발명가 수염은 beard 훅에서 처리; 은은한 그을음 & 불꽃 눈빛
      safeAlpha(ctx.g, 0.18, () => {
        fillEll(ctx.g, ctx.cx - 25, ctx.eyeY + 20, 6.2, 3.2, '#2a201e', -0.25);
        fillEll(ctx.g, ctx.cx + 21, ctx.eyeY + 24, 4.5, 2.5, '#2a201e', 0.2);
      });
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + eg.iry * 0.24, 2.1, '#ffe090', 0.80);
        }
      }
    },

    bomba(ctx) {
      // 발랄한 그을음 자국 + 초롱초롱한 눈
      safeAlpha(ctx.g, 0.22, () => {
        fillEll(ctx.g, ctx.cx - 23, ctx.eyeY + 21, 6.0, 3.0, '#2a1c18', -0.3);
        fillEll(ctx.g, ctx.cx + 18, ctx.eyeY + 19, 4.2, 2.1, '#2a1c18', 0.25);
      });
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + eg.iry * 0.28, 2.3, '#c8ffea', 0.86);
        }
      }
    },

    berna(ctx) {
      safeAlpha(ctx.g, 0.30, () => {
        fillEll(ctx.g, ctx.cx - ctx.faceW * 0.50, ctx.eyeY + 21, 9, 4.5, '#ffc8dc', -0.2);
        fillEll(ctx.g, ctx.cx + ctx.faceW * 0.50, ctx.eyeY + 21, 9, 4.5, '#ffc8dc', 0.2);
      });
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx - eg.irx * 0.12, eg.icy + eg.iry * 0.28, 2.2, '#ffe0ec', 0.86);
        }
      }
    },

    karel(ctx) {
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx + eg.irx * 0.18, eg.icy - eg.iry * 0.18, 2.2, '#d8f2ff', 0.86);
        }
      }
    },

    noah(ctx) {
      // 여린 투명감 + 맑은 별빛 (중복 세로 잔머리·탁한 흰 안개 제거)
      if (canIrisFx(ctx)) {
        for (const right of [false, true]) {
          const eg = eyeGeom(ctx, right);
          drawStar4(ctx.g, eg.icx, eg.icy + eg.iry * 0.28, 2.2, '#f0f6ff', 0.84);
        }
      }
    },
  };

  Object.keys(OVERLAYS).forEach((cid) => {
    if (typeof P.registerCharOverlay === 'function') P.registerCharOverlay(cid, OVERLAYS[cid]);
  });

  if (typeof P.clearCache === 'function') P.clearCache();
  P._archetypesReady = true;
})();
