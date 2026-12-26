/* 초고디테일 복장·갑옷·모자·장신구 텍스처 3패스 엔진 + 비인간 BEAST 8종 마스터 일러스트 (256×256)
   - G.portraits._lib 안전 래퍼만 사용 (최소 mock 2D ctx 100% 호환)
   - registerWardrobe: pass ∈ {'torso','hat','foreground'}
   - registerBeast: squirrel / cat / octopus / ai / spirit / whale / armor / shade (15종 표정 전수 반응) */
(function () {
  'use strict';
  const G = globalThis.G;
  if (!G || !G.portraits || !G.portraits._lib) return;

  const P = G.portraits;
  const L = P._lib;
  const {
    SZ, CX, OUT, makeCanvas, toHex, rgba, mixHex, shadeHex, lumOf,
    qTo, bTo, ell, rRect, safeClip, safeDash, safeGrad, safeSave, safeAlpha,
    drawStar4, fillEll, strokeEll, fillPoly, prng, matTones, softOutline,
    drawBackground,
  } = L;

  const FACE_MAP = {
    normal: {},
    smile:  { mouth: 'smile', lid: 0.08, blush: 0.28 },
    happy:  { eyes: 'arc', mouth: 'open', blush: 0.58 },
    sad:    { brow: 'sad', lid: 0.16, mouth: 'frown', gloom: 0.24 },
    cry:    { brow: 'sad', lid: 0.18, mouth: 'wave', tears: 1, blush: 0.42 },
    angry:  { brow: 'angry', lid: 0.22, mouth: 'grit', small: 1, anger: 1 },
    shock:  { brow: 'up', wide: 1, small: 1, mouth: 'o', sweat: 1 },
    smirk:  { lid: 0.20, mouth: 'smirk', brow: 'one' },
    blush:  { blush: 1, mouth: 'small', look: -0.6, shy: 1 },
    closed: { eyes: 'closed', mouth: 'flat' },
    hurt:   { eyes: 'squint', mouth: 'grit', brow: 'sad', sweat: 1 },
    tired:  { lid: 0.38, brow: 'sad', mouth: 'flat', hollow: 0.28, bags: 1, sweat: 1 },
    think:  { brow: 'one', look: 0.65, mouth: 'think' },
    empty:  { hollow: 1, mouth: 'flat', gloom: 0.85 },
    cold:   { lid: 0.28, mouth: 'flat', hollow: 0.45, brow: 'cold' },
  };

  function getFace(face) {
    return FACE_MAP[face] || FACE_MAP.normal;
  }

  function withXform(g, tx, ty, rot, fn) {
    safeSave(g, () => {
      if (typeof g.translate === 'function') g.translate(tx, ty);
      if (rot && typeof g.rotate === 'function') g.rotate(rot);
      if (typeof g.translate === 'function') g.translate(-tx, -ty);
      fn();
    });
  }

  function strokeLine(g, x1, y1, x2, y2, col, lw) {
    g.strokeStyle = col;
    g.lineWidth = lw || 1.4;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  function drawRivet(g, x, y, r, hi, sh) {
    fillEll(g, x + 0.5, y + 0.7, r, r, sh || '#262028');
    fillEll(g, x, y, r * 0.92, r * 0.92, hi || '#f2e6be');
    fillEll(g, x - r * 0.28, y - r * 0.28, r * 0.34, r * 0.34, '#ffffff');
  }

  function drawFacetGem(g, x, y, rx, ry, col, rimCol) {
    const T = matTones(col || '#ff4a6a');
    const rim = rimCol || '#f0cc68';
    fillEll(g, x, y, rx + 1.8, ry + 1.8, rim);
    strokeEll(g, x, y, rx + 1.8, ry + 1.8, shadeHex(rim, 0.52), 1.1);
    // 다면 다이아몬드 컷
    fillPoly(g, [
      [x, y - ry], [x + rx, y - ry * 0.1],
      [x, y + ry], [x - rx, y - ry * 0.1],
    ], safeGrad(g, 'l', [x - rx, y - ry, x + rx, y + ry], [[0, T[4]], [0.35, T[2]], [0.75, T[1]], [1, T[0]]]));
    // 내부 패싯
    safeAlpha(g, 0.55, () => {
      fillPoly(g, [[x, y - ry * 0.55], [x + rx * 0.52, y - ry * 0.05], [x, y + ry * 0.45], [x - rx * 0.52, y - ry * 0.05]], T[3]);
      fillPoly(g, [[x, y + ry], [x + rx, y - ry * 0.1], [x + rx * 0.52, y - ry * 0.05], [x, y + ry * 0.45]], T[0]);
    });
    fillEll(g, x - rx * 0.28, y - ry * 0.35, rx * 0.28, ry * 0.22, '#ffffff', -0.4);
    drawStar4(g, x - rx * 0.32, y - ry * 0.36, Math.max(2.2, rx * 0.55), '#ffffff', 0.85);
  }

  function drawChainLinks(g, x1, y1, cx1, cy1, x2, y2, count, col, dark) {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const mt = 1 - t;
      const px = mt * mt * x1 + 2 * mt * t * cx1 + t * t * x2;
      const py = mt * mt * y1 + 2 * mt * t * cy1 + t * t * y2;
      const dx = 2 * mt * (cx1 - x1) + 2 * t * (x2 - cx1);
      const dy = 2 * mt * (cy1 - y1) + 2 * t * (y2 - cy1);
      const ang = Math.atan2(dy, dx);
      if (i % 2 === 0) {
        strokeEll(g, px, py + 0.6, 3.6, 1.9, dark || '#5a3e12', 1.5, ang);
        strokeEll(g, px, py, 3.5, 1.8, col || '#f4d474', 1.4, ang);
      } else {
        strokeEll(g, px, py + 0.6, 2.2, 1.2, dark || '#5a3e12', 1.4, ang + 0.35);
        fillEll(g, px, py, 1.8, 1.0, col || '#fff2b0', ang + 0.35);
      }
    }
  }

  function drawSweatDrop(g, sx, sy, s) {
    const k = s || 1;
    g.fillStyle = safeGrad(g, 'l', [sx - 4 * k, sy - 6 * k, sx + 4 * k, sy + 9 * k], [[0, '#e8faff'], [0.6, '#84d0ff'], [1, '#4898dc']]);
    g.beginPath();
    g.moveTo(sx, sy - 8 * k);
    qTo(g, sx + 7 * k, sy + 2 * k, sx, sy + 9 * k, sx, sy - 8 * k);
    qTo(g, sx - 7 * k, sy + 2 * k, sx, sy - 8 * k, sx, sy + 9 * k);
    g.fill();
    fillEll(g, sx - 1.8 * k, sy + 1 * k, 1.6 * k, 2.8 * k, '#ffffff', -0.2);
  }

  function drawAngerVein(g, ax, ay, col) {
    g.strokeStyle = col || '#ff3a54';
    g.lineWidth = 3.0;
    g.beginPath();
    g.moveTo(ax - 7, ay - 7); qTo(g, ax - 1, ay - 1, ax - 7, ay + 7, ax - 7, ay - 7);
    g.moveTo(ax + 7, ay - 7); qTo(g, ax + 1, ay - 1, ax + 7, ay + 7, ax + 7, ay - 7);
    g.stroke();
  }

  function drawFurTuft(g, x, y, w, h, col, hi, sh, rot) {
    withXform(g, x, y, rot || 0, () => {
      g.fillStyle = safeGrad(g, 'l', [x - w, y - h, x + w, y + h], [[0, hi], [0.55, col], [1, sh]]);
      g.beginPath();
      g.moveTo(x - w, y);
      qTo(g, x - w * 0.4, y - h * 1.15, x, y - h * 0.72, x - w, y);
      qTo(g, x + w * 0.5, y - h * 1.05, x + w, y - h * 0.1, x, y - h * 0.72);
      qTo(g, x + w * 0.65, y + h * 1.0, x, y + h * 0.82, x + w, y - h * 0.1);
      qTo(g, x - w * 0.55, y + h * 1.05, x - w, y, x, y + h * 0.82);
      g.closePath();
      g.fill();
      safeAlpha(g, 0.35, () => {
        g.strokeStyle = hi; g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x - w * 0.5, y - h * 0.25);
        qTo(g, x, y - h * 0.65, x + w * 0.45, y - h * 0.2, x - w * 0.5, y - h * 0.25);
        g.stroke();
      });
    });
  }

  function drawScarfKnitOverlay(g, s, cx, shY, shW, chinY, cid) {
    const hasScarf = Array.isArray(s.acc) && s.acc.indexOf('scarf') >= 0;
    if (!hasScarf && cid !== 'noah' && cid !== 'lea' && cid !== 'pika' && cid !== 'luce' && cid !== 'evelyn') return;
    const sc = matTones(s.scarfC || '#d84a4a', true);
    const top = Math.max(shY - 6, chinY + 3);
    const h = 23;
    // 도톰한 니트 몸통
    g.fillStyle = safeGrad(g, 'l', [cx - 44, top, cx + 44, top + h], [[0, sc[4]], [0.35, sc[2]], [0.85, sc[1]], [1, sc[0]]]);
    g.beginPath();
    rRect(g, cx - 44, top, 88, h, 11);
    g.fill();
    g.strokeStyle = sc[0]; g.lineWidth = 1.8; g.stroke();
    // 꽈배기 니트 직조 세로선 + V자 결 (부드러운 캐시미어 직조감)
    safeClip(g, () => rRect(g, cx - 44, top, 88, h, 11), () => {
      safeAlpha(g, 0.22, () => {
        for (let x = cx - 38; x <= cx + 38; x += 8) {
          strokeLine(g, x, top + 1, x + 2, top + h - 1, sc[0], 1.1);
          strokeLine(g, x + 3, top + 1, x + 5, top + h - 1, sc[4], 0.9);
        }
      });
      safeAlpha(g, 0.20, () => {
        g.strokeStyle = sc[0]; g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(cx - 42, top + h * 0.56);
        qTo(g, cx, top + h * 0.72, cx + 42, top + h * 0.48, cx - 42, top + h * 0.56);
        g.stroke();
      });
      safeAlpha(g, 0.34, () => fillEll(g, cx - 18, top + 5, 22, 3.6, sc[4], -0.08));
    });
    // 드리워진 끝단 + 프린지
    g.fillStyle = safeGrad(g, 'l', [cx + 4, top + h - 2, cx + 40, 258], [[0, sc[3]], [0.55, sc[2]], [1, sc[0]]]);
    g.beginPath();
    g.moveTo(cx + 10, top + h - 4);
    qTo(g, cx + 30, top + h + 20, cx + 38, 252, cx + 10, top + h - 4);
    g.lineTo(cx + 18, 254);
    qTo(g, cx + 9, top + h + 18, cx + 2, top + h - 2, cx + 18, 254);
    g.closePath();
    g.fill();
    g.strokeStyle = sc[0]; g.lineWidth = 1.5; g.stroke();
    // 끝단 가로 무늬
    safeAlpha(g, 0.55, () => {
      strokeLine(g, cx + 16, 244, cx + 36, 242, sc[4], 2.6);
      strokeLine(g, cx + 18, 249, cx + 37, 247, sc[0], 1.6);
    });
    // 프린지 술
    for (let i = 0; i < 4; i++) {
      const fx = cx + 18 + i * 5.2;
      strokeLine(g, fx, 251, fx + (i - 1.5) * 0.8, 258, sc[3], 1.7);
    }
    void shW;
  }

  /* ════════════════════════════════════════════════════════════════
     1. 3패스 초고디테일 복장 · 모자 · 장신구 엔진
     ════════════════════════════════════════════════════════════════ */

  function drawArmorTorso(ctx) {
    const { g, s, cid, T, TR, cx, shY, shW, chinY, broad } = ctx;
    const out = softOutline(T, s.tc);
    const gold = matTones(s.trim && lumOf(s.trim) > 0.45 ? s.trim : '#e8c458', true);
    const safeTop = Math.max(shY - 2, chinY + 5);

    // 1) 언더튜닉(갬비슨) 퀼팅 목깃
    g.fillStyle = safeGrad(g, 'l', [cx - 32, safeTop, cx + 32, safeTop + 20], [[0, '#3a3444'], [0.5, '#524a62'], [1, '#262230']]);
    g.beginPath();
    g.moveTo(cx - 28, safeTop);
    qTo(g, cx, safeTop + 16, cx + 28, safeTop, cx - 28, safeTop);
    g.lineTo(cx + 26, safeTop + 14);
    qTo(g, cx, safeTop + 26, cx - 26, safeTop + 14, cx + 26, safeTop + 14);
    g.closePath();
    g.fill();

    // 2) 강철 고르게트(목 보호판) + 금실 테두리
    g.fillStyle = safeGrad(g, 'l', [cx - 38, safeTop + 4, cx + 38, shY + 26], [[0, T[4]], [0.32, T[2]], [0.78, T[1]], [1, T[0]]]);
    g.beginPath();
    g.moveTo(cx - 36, safeTop + 4);
    qTo(g, cx, safeTop + 22, cx + 36, safeTop + 4, cx - 36, safeTop + 4);
    g.lineTo(cx + 34, shY + 18);
    qTo(g, cx, shY + 36, cx - 34, shY + 18, cx + 34, shY + 18);
    g.closePath();
    g.fill();
    g.strokeStyle = out; g.lineWidth = 1.6; g.stroke();
    g.strokeStyle = gold[3]; g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(cx - 33, shY + 16);
    qTo(g, cx, shY + 33, cx + 33, shY + 16, cx - 33, shY + 16);
    g.stroke();

    // 3) 흉갑 중앙 능선 & 경사 스페큘러 반사
    safeAlpha(g, 0.34, () => {
      fillPoly(g, [
        [cx - 46, shY + 22], [cx - 8, shY + 22],
        [cx - 18, 258], [cx - 58, 258],
      ], T[4]);
    });
    safeAlpha(g, 0.28, () => {
      fillPoly(g, [
        [cx + 6, shY + 22], [cx + 46, shY + 22],
        [cx + 58, 258], [cx + 16, 258],
      ], T[0]);
    });
    strokeLine(g, cx, shY + 26, cx, 258, T[4], 1.7);
    strokeLine(g, cx + 1.8, shY + 26, cx + 1.8, 258, T[0], 1.3);

    // 흉갑 테두리 필리그리
    safeAlpha(g, 0.72, () => {
      g.strokeStyle = gold[2]; g.lineWidth = 1.7;
      g.beginPath();
      g.moveTo(cx - 52, shY + 32); qTo(g, cx - 22, shY + 46, cx, shY + 56, cx - 52, shY + 32);
      qTo(g, cx + 22, shY + 46, cx + 52, shY + 32, cx, shY + 56);
      g.stroke();
    });

    // 4) 다단 경사 견갑 (3단 레임 + 필리그리 + 리벳)
    for (const side of [-1, 1]) {
      const px = cx + side * (shW - (broad ? 14 : 11));
      const py = shY + 20;
      for (let tier = 2; tier >= 0; tier--) {
        const rx = 34 - tier * 3.5;
        const ry = 22 - tier * 2.5;
        const ty = py + tier * 9;
        const grad = safeGrad(g, 'l', [px - rx, ty - ry, px + rx, ty + ry], [
          [0, side < 0 ? T[4] : T[3]], [0.35, T[2]], [0.78, T[1]], [1, T[0]],
        ]);
        fillEll(g, px, ty, rx, ry, grad, side * 0.24);
        strokeEll(g, px, ty, rx, ry, out, 1.8, side * 0.24);
        // 금실 필리그리 테두리
        strokeEll(g, px, ty + 1, rx - 3.2, ry - 2.6, gold[tier === 0 ? 3 : 2], 1.4, side * 0.24);
        // 스페큘러 반사 띠
        if (tier === 0) {
          safeAlpha(g, 0.72, () => fillEll(g, px - 6, ty - 7, 15, 5.2, T[4], side * 0.22));
          safeAlpha(g, 0.45, () => fillEll(g, px + 8, ty + 2, 7, 2.5, '#ffffff', side * 0.22));
        }
        drawRivet(g, px + side * (rx - 7), ty + 2, 1.9, gold[4], T[0]);
        drawRivet(g, px - side * (rx - 8), ty + 3, 1.9, gold[4], T[0]);
      }
      // 망토 걸쇠 메달리온
      const mx = cx + side * 42;
      const my = shY + 14;
      fillEll(g, mx, my, 9.2, 8.6, gold[2]);
      strokeEll(g, mx, my, 9.2, 8.6, gold[0], 1.5);
      fillEll(g, mx, my, 5.0, 4.6, side < 0 ? (s.gem || '#ff4a6a') : gold[3]);
      fillEll(g, mx - 1.5, my - 1.6, 1.7, 1.3, '#ffffff');
    }

    // 5) 망토 연결 사슬
    drawChainLinks(g, cx - 34, shY + 15, cx, shY + 34, cx + 34, shY + 15, 11, gold[4], gold[0]);

    // 6) 인물별 가슴 문장 + 다면 보석
    const ey = shY + 40;
    if (cid === 'edel') {
      safeAlpha(g, 0.88, () => {
        g.strokeStyle = '#d4eeff'; g.lineWidth = 1.6;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          strokeLine(g, cx, ey, cx + Math.cos(a) * 14, ey + Math.sin(a) * 14, '#e6f6ff', 1.4);
        }
      });
      drawFacetGem(g, cx, ey, 7.6, 10.2, '#7ad4ff', '#eef6ff');
    } else if (cid === 'rud') {
      fillPoly(g, [[cx, ey - 14], [cx + 12, ey - 2], [cx, ey + 15], [cx - 12, ey - 2]], '#8a2224');
      drawFacetGem(g, cx, ey, 7.2, 9.4, '#ff6842', gold[3]);
    } else if (cid === 'graus') {
      strokeLine(g, cx - 14, ey - 8, cx + 14, ey + 10, '#8a1a2a', 3.0);
      strokeLine(g, cx + 14, ey - 8, cx - 14, ey + 10, '#8a1a2a', 3.0);
      drawFacetGem(g, cx, ey, 6.8, 9.0, '#c0283c', '#c8c0c8');
    } else if (cid === 'gordi') {
      fillPoly(g, [[cx - 10, ey - 10], [cx + 10, ey - 10], [cx + 10, ey + 4], [cx, ey + 14], [cx - 10, ey + 4]], '#4e4270');
      g.strokeStyle = gold[3]; g.lineWidth = 1.6; g.stroke();
      drawFacetGem(g, cx, ey, 5.8, 7.2, '#c8b8ff', gold[3]);
    } else {
      drawFacetGem(g, cx, ey, 7.0, 9.5, s.gem || '#ff5a6a', gold[3]);
    }
    void TR;
  }

  function drawCoatTorso(ctx) {
    const { g, s, cid, T, TR, cx, shY, shW, chinY } = ctx;
    const out = softOutline(T, s.tc);
    const gold = matTones(s.trim && lumOf(s.trim) > 0.4 ? s.trim : '#e8c048', true);
    const safeTop = Math.max(shY - 2, chinY + 5);

    // 1) 하이칼라 셔츠 & 주름진 크라바트
    fillPoly(g, [[cx - 24, safeTop], [cx + 24, safeTop], [cx, shY + 56]], '#f8f3eb');
    safeAlpha(g, 0.25, () => {
      for (let i = -2; i <= 2; i++) {
        strokeLine(g, cx + i * 5.5, safeTop + 2, cx + i * 2.5, shY + 46, '#b8a898', 1.1);
      }
    });
    // 크라바트 스카프 타이
    const crCol = cid === 'kairon' || cid === 'cassian' ? '#8e1c2e' : cid === 'goldy' ? '#7e1a36' : cid === 'lyra' ? '#6a4898' : cid === 'astel' ? '#4a68b8' : cid === 'rolo' ? '#e84a8a' : (s.cape || TR[1]);
    const CR = matTones(crCol, true);
    fillPoly(g, [[cx - 9, safeTop + 8], [cx + 9, safeTop + 8], [cx + 12, shY + 46], [cx, shY + 56], [cx - 12, shY + 46]],
      safeGrad(g, 'l', [cx - 10, safeTop + 8, cx + 10, shY + 54], [[0, CR[3]], [0.5, CR[2]], [1, CR[0]]]));
    safeAlpha(g, 0.42, () => {
      strokeLine(g, cx - 4, safeTop + 14, cx - 5, shY + 44, CR[4], 1.2);
      strokeLine(g, cx + 4, safeTop + 14, cx + 5, shY + 44, CR[0], 1.2);
    });
    if (cid === 'kairon' || cid === 'cassian' || cid === 'goldy' || cid === 'lyra') {
      drawFacetGem(g, cx, shY + 20, 4.8, 5.8, s.gem || '#ff4a6a', gold[3]);
    }

    // 2) 라펠 접힘 음영 & 스티치
    for (const side of [-1, 1]) {
      g.fillStyle = safeGrad(g, 'l', [cx, shY, cx + side * 48, 258], [[0, side < 0 ? T[3] : T[2]], [0.65, T[1]], [1, T[0]]]);
      g.beginPath();
      g.moveTo(cx + side * 20, safeTop - 1);
      g.lineTo(cx + side * 48, shY + 12);
      g.lineTo(cx + side * 34, shY + 26);
      g.lineTo(cx + side * 42, shY + 34);
      g.lineTo(cx + side * 20, 258);
      g.lineTo(cx + side * 5, shY + 50);
      g.closePath();
      g.fill();
      g.strokeStyle = out; g.lineWidth = 1.6; g.stroke();
      // 안쪽 금실/장식 파이핑 + 스티치
      g.strokeStyle = cid === 'cassian' ? '#b8283a' : cid === 'lyra' ? '#d4b8ff' : TR[3];
      g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(cx + side * 21, safeTop + 1);
      g.lineTo(cx + side * 44, shY + 13);
      g.lineTo(cx + side * 19, 256);
      g.stroke();
      safeDash(g, [3, 3]);
      safeAlpha(g, 0.55, () => {
        g.strokeStyle = TR[4]; g.lineWidth = 1.0;
        g.beginPath();
        g.moveTo(cx + side * 24, safeTop + 6);
        g.lineTo(cx + side * 38, shY + 18);
        g.lineTo(cx + side * 16, 252);
        g.stroke();
      });
      safeDash(g, []);

      // 더블 브레스트 광택 금속 단추 2열
      for (let bi = 0; bi < 2; bi++) {
        const bx = cx + side * (17 + bi * 3);
        const by = shY + 32 + bi * 18;
        fillEll(g, bx, by + 1, 4.4, 4.4, shadeHex(gold[0], 0.7));
        fillEll(g, bx, by, 4.2, 4.2, safeGrad(g, 'r', [bx - 1.5, by - 1.5, 0.5, bx, by, 4.4], [[0, gold[4]], [0.55, gold[2]], [1, gold[0]]]));
        fillEll(g, bx - 1.3, by - 1.3, 1.3, 1.1, '#ffffff');
      }
    }

    // 3) 황금 견장 & 에귀예트 (카이론 / 카시안 / 골디 / 가브)
    if (cid === 'kairon' || cid === 'cassian' || cid === 'goldy' || cid === 'gab') {
      const epCol = cid === 'gab' ? matTones('#f0d878', true) : gold;
      for (const side of [-1, 1]) {
        const ex = cx + side * (shW - 22);
        const ey = shY + 11;
        g.fillStyle = safeGrad(g, 'l', [ex - 20, ey - 8, ex + 20, ey + 10], [[0, epCol[4]], [0.5, epCol[2]], [1, epCol[0]]]);
        g.beginPath();
        rRect(g, ex - 22, ey - 6, 44, 14, 7);
        g.fill();
        g.strokeStyle = epCol[0]; g.lineWidth = 1.4; g.stroke();
        // 프린지 술
        for (let k = -3; k <= 3; k++) {
          strokeLine(g, ex + k * 5.2, ey + 8, ex + k * 5.6 + side * 2, ey + 19, k % 2 === 0 ? epCol[3] : epCol[2], 2.0);
        }
      }
      // 가슴을 가로지르는 에귀예트 금줄
      if (cid !== 'gab') {
        drawChainLinks(g, cx + 44, shY + 18, cx + 18, shY + 48, cx - 2, shY + 34, 10, epCol[4], epCol[0]);
        drawChainLinks(g, cx + 46, shY + 22, cx + 16, shY + 60, cx - 2, shY + 42, 11, epCol[3], epCol[0]);
      }
    }

    // 4) 니베: 설원 복슬복슬 털칼라
    if (cid === 'nive') {
      for (let i = -4; i <= 4; i++) {
        const fx = cx + i * 14;
        const fy = safeTop + 10 + Math.abs(i) * 2.2;
        drawFurTuft(g, fx, fy, 13, 10, '#f4f8ff', '#ffffff', '#c4d4ea', i * 0.14);
      }
      // 우드 토글 버튼
      for (let ti = 0; ti < 2; ti++) {
        const ty = shY + 30 + ti * 18;
        strokeLine(g, cx - 14, ty, cx + 14, ty, '#f4e4d0', 2.0);
        g.fillStyle = '#8e5a38';
        g.beginPath(); rRect(g, cx - 6, ty - 3, 12, 6, 3); g.fill();
      }
    }

    // 5) 리라: 황혼 자수 라펠
    if (cid === 'lyra') {
      safeAlpha(g, 0.85, () => {
        for (const side of [-1, 1]) {
          drawStar4(g, cx + side * 32, shY + 26, 4.8, '#e8d0ff', 0.9);
          strokeEll(g, cx + side * 26, shY + 44, 5.5, 5.5, '#c8a8ff', 1.4, side * 0.4);
          fillEll(g, cx + side * 24, shY + 43, 4.2, 4.2, T[2]);
        }
      });
    }

    // 6) 아스텔: 별자리 스티치 라펠
    if (cid === 'astel') {
      const pts = [[cx - 34, shY + 24], [cx - 26, shY + 36], [cx - 32, shY + 48], [cx + 34, shY + 24], [cx + 26, shY + 36], [cx + 32, shY + 48]];
      safeAlpha(g, 0.72, () => {
        strokeLine(g, pts[0][0], pts[0][1], pts[1][0], pts[1][1], '#bcd8ff', 1.1);
        strokeLine(g, pts[1][0], pts[1][1], pts[2][0], pts[2][1], '#bcd8ff', 1.1);
        strokeLine(g, pts[3][0], pts[3][1], pts[4][0], pts[4][1], '#bcd8ff', 1.1);
        strokeLine(g, pts[4][0], pts[4][1], pts[5][0], pts[5][1], '#bcd8ff', 1.1);
        for (const [px, py] of pts) drawStar4(g, px, py, 3.2, '#e8f2ff', 0.9);
      });
    }

    // 7) 레아: 가죽 크로스 벨트 + 버클
    if (cid === 'lea') {
      g.fillStyle = safeGrad(g, 'l', [cx - 56, shY + 12, cx + 32, 258], [[0, '#5a3622'], [0.5, '#422618'], [1, '#28160c']]);
      fillPoly(g, [[cx - 52, shY + 14], [cx - 38, shY + 10], [cx + 34, 258], [cx + 18, 258]], g.fillStyle);
      g.strokeStyle = '#f0cc68'; g.lineWidth = 2.2;
      g.beginPath(); rRect(g, cx - 18, shY + 34, 16, 14, 3); g.stroke();
    }

    // 8) 롤로: 서커스 주름 카라
    if (cid === 'rolo') {
      for (let i = -4; i <= 4; i++) {
        const rx = cx + i * 9;
        fillEll(g, rx, safeTop + 12, 8, 9, i % 2 === 0 ? '#fff6fa' : '#ffe0ec');
        strokeEll(g, rx, safeTop + 12, 8, 9, '#b87894', 1.0);
      }
      fillEll(g, cx - 10, safeTop + 20, 9, 5.5, '#ff4a8a', -0.3);
      fillEll(g, cx + 10, safeTop + 20, 9, 5.5, '#4ae8a8', 0.3);
      fillEll(g, cx, safeTop + 20, 4.6, 4.6, '#ffd84a');
    }

    // 9) 피로스: 주머니 펜/측정기
    if (cid === 'pyros') {
      g.fillStyle = '#d4d0cc';
      g.fillRect(cx + 22, shY + 42, 26, 20);
      strokeLine(g, cx + 22, shY + 42, cx + 48, shY + 42, '#5a5a68', 1.8);
      g.fillStyle = '#e85a5a'; g.fillRect(cx + 26, shY + 34, 4, 10);
      g.fillStyle = '#5a8ae8'; g.fillRect(cx + 33, shY + 32, 4, 12);
      g.fillStyle = '#e8c048'; g.fillRect(cx + 40, shY + 35, 3.5, 9);
    }
  }

  function drawDressRobeTorso(ctx) {
    const { g, s, cid, T, TR, cx, shY, shW, chinY } = ctx;
    const gold = matTones(s.trim && lumOf(s.trim) > 0.4 ? s.trim : '#e8c868', true);
    const safeTop = Math.max(shY - 2, chinY + 5);

    // 1) 정교하고 섬세한 레이스 깃 (작은 스캘럽 + 은은한 아일렛 점)
    const laceCol = cid === 'vera' || cid === 'sybil' ? '#efe4ff' : '#fffcf8';
    const laceSh = cid === 'vera' || cid === 'sybil' ? '#a68ec4' : '#cfc4b8';
    safeAlpha(g, 0.78, () => {
      for (let i = -5; i <= 5; i++) {
        const lx = cx + i * 6.4;
        const ly = safeTop + 8 + Math.cos((i / 5) * Math.PI * 0.5) * 14;
        fillEll(g, lx, ly + 1.0, 3.3, 2.7, laceSh);
        fillEll(g, lx, ly, 3.1, 2.5, laceCol);
        fillEll(g, lx, ly - 0.3, 0.8, 0.8, T[1]);
      }
    });

    // 2) 반투명 성녀 숄/베일 주름 (루미에 / 세린 / 이스카 / 수녀)
    if (cid === 'lumie' || cid === 'serin' || cid === 'iska' || s.hat === 'veil') {
      const vc = cid === 'iska' ? '#d4eeff' : '#fffaf0';
      safeAlpha(g, 0.52, () => {
        g.fillStyle = safeGrad(g, 'l', [cx - shW, shY, cx + shW, 258], [[0, vc], [0.55, rgba(vc, 0.65)], [1, rgba(vc, 0.28)]]);
        g.beginPath();
        g.moveTo(cx - 46, safeTop + 6);
        qTo(g, cx - shW + 4, shY + 14, cx - shW - 8, 258, cx - 46, safeTop + 6);
        g.lineTo(cx + shW + 8, 258);
        qTo(g, cx + shW - 4, shY + 14, cx + 46, safeTop + 6, cx + shW + 8, 258);
        qTo(g, cx, shY + 46, cx - 46, safeTop + 6, cx + 46, safeTop + 6);
        g.closePath();
        g.fill();
      });
      safeAlpha(g, 0.72, () => {
        g.strokeStyle = gold[3]; g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(cx - 44, shY + 14);
        qTo(g, cx, shY + 46, cx + 44, shY + 14, cx - 44, shY + 14);
        g.stroke();
      });
    }

    // 3) 금실 스톨 문양 (베라 / 에벨린 / 시빌 / 루미에 / 이스카)
    if (s.top === 'robe' || cid === 'vera' || cid === 'evelyn' || cid === 'sybil' || cid === 'lumie' || cid === 'iska') {
      for (const side of [-1, 1]) {
        const sx = cx + side * 30;
        g.fillStyle = safeGrad(g, 'l', [sx - 7, shY, sx + 7, 258], [[0, gold[3]], [0.5, gold[2]], [1, gold[0]]]);
        g.fillRect(sx - 6.5, shY + 2, 13, 256 - shY);
        g.strokeStyle = gold[0]; g.lineWidth = 1.1;
        g.strokeRect(sx - 6.5, shY + 2, 13, 256 - shY);
        // 스톨 위 별/마름모 자수
        for (let y = shY + 14; y < 252; y += 16) {
          if (cid === 'vera' || cid === 'lumie') drawStar4(g, sx, y, 4.2, '#fff6cc', 0.9);
          else if (cid === 'iska') {
            strokeLine(g, sx - 3.5, y, sx + 3.5, y, '#eefaff', 1.2);
            strokeLine(g, sx, y - 3.5, sx, y + 3.5, '#eefaff', 1.2);
          } else {
            fillPoly(g, [[sx, y - 4], [sx + 3.8, y], [sx, y + 4], [sx - 3.8, y]], '#fff2c2');
          }
        }
      }
    }

    // 4) 코르셋 리본 매듭 주름 (드레스 계열 — 칼라/목걸이와 겹치지 않도록 하단 중앙 정돈 배치)
    if (s.top === 'dress') {
      // base drawClothes의 과대 리본이 삐져나오지 않도록 드레스 원단으로 정돈
      g.fillStyle = safeGrad(g, 'l', [cx - 32, shY + 22, cx + 32, shY + 54], [[0, T[3]], [0.5, T[2]], [1, T[1]]]);
      g.beginPath();
      g.moveTo(cx - 30, shY + 22);
      qTo(g, cx, shY + 34, cx + 30, shY + 22, cx - 30, shY + 22);
      g.lineTo(cx + 30, shY + 50);
      g.lineTo(cx - 30, shY + 50);
      g.closePath();
      g.fill();
      g.strokeStyle = TR[3]; g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(cx - 31, shY + 22);
      qTo(g, cx, shY + 34, cx + 31, shY + 22, cx - 31, shY + 22);
      g.stroke();

      const rc = matTones(s.ribbon || TR[2], true);
      const bowY = shY + 42;
      safeAlpha(g, 0.34, () => {
        for (const side of [-1, 1]) {
          strokeLine(g, cx + side * 22, shY + 34, cx + side * 14, 258, T[0], 1.3);
          strokeLine(g, cx + side * 24, shY + 34, cx + side * 16, 258, T[4], 0.9);
        }
      });
      // 슬림하고 세련된 리본 매듭 1개
      fillEll(g, cx - 10, bowY, 9.2, 4.8, rc[2], -0.18);
      fillEll(g, cx + 10, bowY, 9.2, 4.8, rc[3], 0.18);
      fillPoly(g, [[cx - 3.5, bowY + 3], [cx - 8, 256], [cx - 3, 255], [cx, bowY + 5]], rc[1]);
      fillPoly(g, [[cx + 3.5, bowY + 3], [cx + 8, 256], [cx + 3, 255], [cx, bowY + 5]], rc[0]);
      // 단정한 보석 브로치
      drawFacetGem(g, cx, bowY, 4.2, 4.6, s.gem || '#fff4b0', gold[3]);
    }

    // 5) 세피아: 자동인형 도자기 패널선 + 호박 코어
    if (cid === 'sepia') {
      safeAlpha(g, 0.58, () => {
        g.strokeStyle = '#6c7a90'; g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(cx - 30, shY + 28); qTo(g, cx, shY + 40, cx + 30, shY + 28, cx - 30, shY + 28);
        g.stroke();
        drawRivet(g, cx - 24, shY + 28, 1.6, '#eef2fa', '#4c5a70');
        drawRivet(g, cx + 24, shY + 28, 1.6, '#eef2fa', '#4c5a70');
      });
      fillEll(g, cx, shY + 51, 6.5, 6.5, rgba('#ffb86a', 0.28));
      drawFacetGem(g, cx, shY + 51, 4.0, 4.0, '#ffb86a', '#c8d0dc');
    }

    // 6) 가녀린 진주 목걸이 장식 (로브/성녀 계열 — 반경 45% 축소)
    if (cid === 'serin' || cid === 'lumie' || cid === 'iska' || cid === 'chroma') {
      safeAlpha(g, 0.72, () => {
        g.strokeStyle = '#e8dcc0'; g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(cx - 21, safeTop + 6);
        qTo(g, cx, safeTop + 21, cx + 21, safeTop + 6, cx - 21, safeTop + 6);
        g.stroke();
      });
      for (let i = -4; i <= 4; i++) {
        const t = i / 4;
        const px = cx + t * 20;
        const py = safeTop + 6 + (1 - t * t) * 9.5;
        fillEll(g, px, py + 0.4, 1.4, 1.4, '#b8b0a8');
        fillEll(g, px, py, 1.3, 1.3, '#fffdf8');
        fillEll(g, px - 0.35, py - 0.35, 0.5, 0.5, '#ffffff');
      }
    }
  }

  function drawTunicVestTorso(ctx) {
    const { g, s, cid, T, TR, cx, shY, shW, chinY } = ctx;
    const brass = matTones('#d8a84a', true);
    const lea = matTones('#5a3622', true);
    const safeTop = Math.max(shY - 2, chinY + 5);

    // 1) 속 셔츠 주름
    safeAlpha(g, 0.28, () => {
      for (let i = -2; i <= 2; i++) {
        strokeLine(g, cx + i * 5, safeTop + 4, cx + i * 2, shY + 46, '#b0a090', 1.1);
      }
    });

    // 2) 루체: 세일러 칼라 + 붉은/남색 리본 매듭
    if (cid === 'luce') {
      fillPoly(g, [[cx - 46, shY + 6], [cx + 46, shY + 6], [cx + 38, shY + 34], [cx, shY + 28], [cx - 38, shY + 34]], '#325284');
      g.strokeStyle = '#ffffff'; g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(cx - 40, shY + 10); g.lineTo(cx - 34, shY + 30); g.lineTo(cx, shY + 24);
      g.lineTo(cx + 34, shY + 30); g.lineTo(cx + 40, shY + 10);
      g.stroke();
      fillEll(g, cx, shY + 28, 6.2, 6.2, '#e84a4a');
      fillPoly(g, [[cx - 3, shY + 31], [cx - 10, shY + 50], [cx - 2, shY + 48]], '#c83434');
      fillPoly(g, [[cx + 3, shY + 31], [cx + 10, shY + 50], [cx + 2, shY + 48]], '#c83434');
    }

    // 3) 가죽 멜빵 & 황동 버클 (볼칸 / 볼트 / 도르간 / 베르덱스 / 엘름 / 봄바 / 주인공)
    if (s.top === 'vest' || cid === 'bomba' || cid === 'hero_boy' || cid === 'hero_girl' || cid === 'aurum') {
      for (const side of [-1, 1]) {
        const sx = cx + side * 29;
        g.fillStyle = safeGrad(g, 'l', [sx - 7, shY, sx + 7, 258], [[0, lea[3]], [0.5, lea[2]], [1, lea[0]]]);
        g.fillRect(sx - 6, shY + 4, 12, 254 - shY);
        g.strokeStyle = lea[0]; g.lineWidth = 1.2; g.strokeRect(sx - 6, shY + 4, 12, 254 - shY);
        // 황동 버클
        g.strokeStyle = brass[3]; g.lineWidth = 2.0;
        g.beginPath(); rRect(g, sx - 7.5, shY + 30, 15, 11, 2.5); g.stroke();
        strokeLine(g, sx, shY + 30, sx, shY + 41, brass[4], 1.5);
        // 리벳
        drawRivet(g, sx, shY + 14, 1.8, brass[4], lea[0]);
      }
    }

    // 4) 볼칸: 대장장이 두꺼운 가죽 앞치마 + 화로 불빛 반사광
    if (cid === 'volkan') {
      g.fillStyle = safeGrad(g, 'l', [cx - 46, shY + 26, cx + 46, 258], [[0, '#5a321c'], [0.45, '#3e2012'], [1, '#261208']]);
      fillPoly(g, [[cx - 38, shY + 26], [cx + 38, shY + 26], [cx + 50, 258], [cx - 50, 258]], g.fillStyle);
      g.strokeStyle = '#200e06'; g.lineWidth = 1.8; g.stroke();
      drawRivet(g, cx - 32, shY + 31, 2.4, brass[4], '#200e06');
      drawRivet(g, cx + 32, shY + 31, 2.4, brass[4], '#200e06');
      // 화로 주황빛 반사광
      safeAlpha(g, 0.34, () => {
        g.fillStyle = safeGrad(g, 'r', [cx - 22, 254, 4, cx - 18, 246, 76], [[0, '#ff8e34'], [0.55, rgba('#ff6a18', 0.42)], [1, rgba('#ff4a00', 0)]]);
        g.fillRect(cx - shW, shY + 20, shW * 2, 258 - shY);
      });
    }

    // 5) 볼트: 공방 황동 리벳 + 포켓 공구
    if (cid === 'bolt') {
      g.fillStyle = '#3a4252';
      g.fillRect(cx + 18, shY + 42, 28, 18);
      strokeLine(g, cx + 18, shY + 42, cx + 46, shY + 42, brass[3], 1.6);
      drawRivet(g, cx + 21, shY + 45, 1.6, brass[4], '#1a1e28');
      drawRivet(g, cx + 43, shY + 45, 1.6, brass[4], '#1a1e28');
      // 스패너 손잡이
      strokeLine(g, cx + 32, shY + 32, cx + 36, shY + 44, '#c8d0dc', 3.4);
      fillEll(g, cx + 31, shY + 31, 4.2, 3.0, '#c8d0dc');
    }

    // 6) 베르덱스: 회중시계 금줄
    if (cid === 'verdex') {
      drawChainLinks(g, cx - 28, shY + 46, cx - 2, shY + 58, cx + 24, shY + 44, 9, brass[4], brass[0]);
    }

    // 7) 야나: 청록 비즈 장식
    if (cid === 'yana') {
      for (let i = -3; i <= 3; i++) {
        fillEll(g, cx + i * 9, shY + 26 + Math.abs(i) * 1.5, 2.8, 2.8, i % 2 === 0 ? '#40c8c0' : '#f0d080');
      }
    }

    // 8) 도톰한 니트 머플러 직조 질감은 foreground 패스에서 drawAccs 위에 선명히 덧그린다.
    void T; void TR;
  }

  function wardrobePass(ctx) {
    if (!ctx || !ctx.g || !ctx.s) return;
    const { pass, s } = ctx;

    if (pass === 'torso') {
      if (s.top === 'armor') drawArmorTorso(ctx);
      else if (s.top === 'coat') drawCoatTorso(ctx);
      else if (s.top === 'dress' || s.top === 'robe') drawDressRobeTorso(ctx);
      else {
        drawTunicVestTorso(ctx);
      }
      return;
    }

    if (pass === 'hat') {
      drawHatDetail(ctx);
      return;
    }

    if (pass === 'foreground') {
      drawScarfKnitOverlay(ctx.g, s, ctx.cx, ctx.shY, ctx.shW, ctx.chinY, ctx.cid);
      drawForegroundDetail(ctx);
    }
  }

  function drawHatDetail(ctx) {
    const { g, s, cx, topY, headY, faceW } = ctx;
    if (!s.hat) return;
    const gold = matTones('#f0d068', true);

    if (s.hat === 'witch') {
      // 별 자수 마녀모자
      safeAlpha(g, 0.88, () => {
        drawStar4(g, cx - 18, topY - 12, 5.2, '#ffe896', 0.92);
        drawStar4(g, cx + 10, topY - 28, 6.2, '#fff4be', 0.95);
        drawStar4(g, cx + 28, topY - 16, 4.0, '#ffd870', 0.85);
        drawStar4(g, cx - 32, topY + 2, 3.6, '#fff0b0', 0.8);
        // 초승달 자수
        fillEll(g, cx - 2, topY - 6, 5.5, 5.5, '#ffe890');
        fillEll(g, cx + 0.5, topY - 7.5, 4.6, 4.6, s.hatC || '#3a2a5a');
      });
      // 챙 금실 스티치
      safeDash(g, [4, 4]);
      safeAlpha(g, 0.58, () => strokeEll(g, cx, topY + 20, 82, 15.2, '#ffe690', 1.2));
      safeDash(g, []);
      // 버클 스페큘러
      fillEll(g, cx - 2.5, topY + 10.5, 3.2, 1.4, '#ffffff');
    } else if (s.hat === 'veil') {
      // 금실 필리그리 성녀 베일
      safeAlpha(g, 0.72, () => {
        g.strokeStyle = gold[3]; g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(cx - 56, topY + 22);
        qTo(g, cx, topY + 4, cx + 56, topY + 22, cx - 56, topY + 22);
        g.stroke();
        for (let i = -3; i <= 3; i++) {
          const px = cx + i * 16;
          const py = topY + 14 + Math.abs(i) * 2.1;
          fillEll(g, px, py, 2.0, 2.0, '#fff6cc');
        }
      });
      drawFacetGem(g, cx, topY + 15, 5.4, 6.2, s.gem || '#8ad8ff', gold[3]);
    } else if (s.hat === 'crown') {
      // 보석 세공 왕관 정밀 하이라이트
      for (const [px, py] of [[cx - 42, topY - 19], [cx, topY - 29], [cx + 42, topY - 19]]) {
        fillEll(g, px, py, 3.4, 3.4, '#fff8e8');
        strokeEll(g, px, py, 3.4, 3.4, gold[1], 1.0);
        fillEll(g, px - 1.0, py - 1.0, 1.2, 1.2, '#ffffff');
      }
      drawFacetGem(g, cx, topY + 8, 5.2, 5.8, s.gem || '#ff4a6a', gold[3]);
      drawFacetGem(g, cx - 20, topY + 9, 3.2, 3.5, '#62b8ff', gold[3]);
      drawFacetGem(g, cx + 20, topY + 9, 3.2, 3.5, '#62e098', gold[3]);
      safeAlpha(g, 0.72, () => {
        strokeLine(g, cx - 32, topY + 1, cx - 10, topY + 2, '#fff9d6', 1.3);
        strokeLine(g, cx + 10, topY + 2, cx + 32, topY + 1, '#fff9d6', 1.3);
      });
    } else if (s.hat === 'straw') {
      // 직조 밀짚모자 결
      safeAlpha(g, 0.42, () => {
        for (let rx = 38; rx <= 90; rx += 13) {
          strokeEll(g, cx, topY + 18, rx, rx * 0.165, '#8a6424', 1.1);
        }
        for (let i = -5; i <= 5; i++) {
          const sx = cx + i * 14;
          strokeLine(g, sx * 0.4 + cx * 0.6, topY + 10, sx, topY + 26, '#a87e34', 0.9);
        }
      });
    } else if (s.hat === 'goggles') {
      // 고급 황동 고글 렌즈 하늘 반사 + 리벳
      for (const side of [-1, 1]) {
        const gx = cx + side * 25, gy = topY + 27;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          drawRivet(g, gx + Math.cos(a) * 15.6, gy + Math.sin(a) * 11.8, 1.3, '#fff0b0', '#483412');
        }
        // 수평 하늘 반사 띠
        safeClip(g, () => ell(g, gx, gy, 12.2, 9.0, 0), () => {
          g.fillStyle = safeGrad(g, 'l', [gx - 10, gy - 8, gx + 10, gy + 8], [[0, '#dffaff'], [0.48, '#62c4f0'], [0.55, '#2b5882'], [1, '#1a3450']]);
          g.fillRect(gx - 14, gy - 10, 28, 20);
          safeAlpha(g, 0.85, () => {
            strokeLine(g, gx - 10, gy + 6, gx + 3, gy - 8, '#ffffff', 3.0);
            strokeLine(g, gx - 2, gy + 7, gx + 8, gy - 4, rgba('#ffffff', 0.6), 1.4);
          });
        });
      }
      // 중앙 황동 브리지
      fillEll(g, cx, topY + 27, 6.2, 3.6, '#d8b460');
      strokeEll(g, cx, topY + 27, 6.2, 3.6, '#58421a', 1.2);
    } else if (s.hat === 'helm') {
      // 깃털 장식 투구 광택 & 리벳
      for (let i = -3; i <= 3; i++) {
        drawRivet(g, cx + i * 16, headY - 26, 1.9, '#ffffff', '#343a48');
      }
      safeAlpha(g, 0.65, () => {
        g.strokeStyle = '#ffffff'; g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(cx - 46, headY - 34);
        qTo(g, cx - 28, topY - 18, cx - 12, topY - 16, cx - 46, headY - 34);
        g.stroke();
      });
      if (s.plume) {
        const pl = matTones(s.plume);
        safeAlpha(g, 0.72, () => {
          for (let k = 0; k < 5; k++) {
            g.strokeStyle = k % 2 === 0 ? pl[4] : pl[3];
            g.lineWidth = 1.6;
            g.beginPath();
            g.moveTo(cx + 2 + k * 6, topY - 20 - k * 2);
            qTo(g, cx + 28 + k * 5, topY - 46 + k * 2, cx + 56 + k * 3, topY - 22 + k * 4, cx + 2 + k * 6, topY - 20 - k * 2);
            g.stroke();
          }
        });
      } else if (ctx.cid === 'dorgan') {
        // 광부 헤드램프 발광
        fillEll(g, cx, topY - 2, 10, 10, '#c8a048');
        fillEll(g, cx, topY - 2, 6.5, 6.5, '#fff6c8');
        safeAlpha(g, 0.45, () => fillEll(g, cx, topY - 2, 16, 16, rgba('#ffe890', 0.4)));
      }
    } else if (s.hat === 'hood' && ctx.cid === 'nive') {
      // 니베 후드 보송보송한 흰 털 테두리
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const a = Math.PI * 0.85 + t * Math.PI * 1.3;
        drawFurTuft(g, cx + Math.cos(a) * 56, topY + 52 + Math.sin(a) * 50, 9, 8, '#f6faff', '#ffffff', '#c8d6e8', a + Math.PI / 2);
      }
    } else if (s.hat === 'band') {
      drawFacetGem(g, cx, topY + 39, 4.8, 5.4, '#bfe8ff', '#e8f4ff');
      safeAlpha(g, 0.7, () => {
        strokeLine(g, cx - faceW, topY + 39, cx - 10, topY + 39, '#e8f6ff', 1.2);
        strokeLine(g, cx + 10, topY + 39, cx + faceW, topY + 39, '#e8f6ff', 1.2);
      });
    } else if (s.hat === 'cap' && ctx.cid === 'gab') {
      // 선장 모자 황동 닻 뱃지
      fillEll(g, cx, topY + 12, 8, 8, '#e8c458');
      strokeEll(g, cx, topY + 12, 8, 8, '#5a4214', 1.2);
      strokeLine(g, cx, topY + 8, cx, topY + 17, '#ffffff', 1.6);
      strokeLine(g, cx - 4, topY + 12, cx + 4, topY + 12, '#ffffff', 1.4);
    }
  }

  function drawForegroundDetail(ctx) {
    const { g, s, cx, headY, eyeY, eyeGap, eyeW, eyeH, shY, faceW, oy } = ctx;
    const gold = matTones('#f0cc68', true);

    // 1) 얇은 금속/별갑 안경테 + 극히 얇고 투명한 상단 코너 광택 (눈동자 방해 ZERO)
    if (s.glasses) {
      const rw = eyeW + 10, rh = eyeH + 11;
      const frameCol = (ctx.cid === 'evelyn' || ctx.cid === 'verdex') ? '#6a4028' : '#c8a656';
      const frameHi = (ctx.cid === 'evelyn' || ctx.cid === 'verdex') ? '#a86a3a' : '#fff0b8';
      for (const side of [-1, 1]) {
        const gx = cx + side * eyeGap;
        safeClip(g, () => rRect(g, gx - rw * 0.5 + 1, eyeY - rh * 0.5 + 1, rw - 2, rh - 2, 8), () => {
          safeAlpha(g, 0.16, () => {
            strokeLine(g, gx - rw * 0.36, eyeY - rh * 0.18, gx - rw * 0.08, eyeY - rh * 0.42, '#ffffff', 1.8);
            fillEll(g, gx + rw * 0.24, eyeY - rh * 0.28, 2.4, 1.3, '#ffffff', -0.45);
          });
        });
        g.strokeStyle = frameCol; g.lineWidth = 1.5;
        g.beginPath(); rRect(g, gx - rw * 0.5, eyeY - rh * 0.5, rw, rh, 8); g.stroke();
        safeAlpha(g, 0.55, () => {
          strokeLine(g, gx - rw * 0.38, eyeY - rh * 0.48, gx + rw * 0.26, eyeY - rh * 0.48, frameHi, 0.9);
        });
      }
      // 코받침 미세 점
      fillEll(g, cx - eyeGap + rw * 0.5 + 1, eyeY + 3, 1.2, 2.0, frameHi);
      fillEll(g, cx + eyeGap - rw * 0.5 - 1, eyeY + 3, 1.2, 2.0, frameHi);
    }

    const acc = Array.isArray(s.acc) ? s.acc : [];

    // 2) 모노클 체인 링크 & 절제된 상단 광택
    if (acc.indexOf('monocle') >= 0) {
      const mx = cx + eyeGap, my = eyeY;
      strokeEll(g, mx, my, 19.2, 19.2, gold[3], 1.3);
      safeAlpha(g, 0.18, () => {
        strokeLine(g, mx - 11, my - 5, mx - 4, my - 13, '#ffffff', 1.8);
      });
      drawChainLinks(g, mx + 19, my + 4, mx + 33, my + 44, mx + 10, shY + 26, 9, gold[4], gold[0]);
      drawStar4(g, mx - 12, my - 12, 3.4, '#ffffff', 0.8);
    }

    // 3) 등 뒤 사선 검집/스트랩 연결 + 캐릭터별 전용 검자루·가드·폼멜
    if (acc.indexOf('sword') >= 0) {
      const cid = ctx.cid;
      const styles = {
        edel:     { grip: '#d4dcee', wrap: '#4a6ab8', guard: '#c8d8f0', rim: '#6a8ee0', gem: '#8ad8ff', scab: '#324878', strap: '#c8d4e8' },
        cassian:  { grip: '#242230', wrap: '#7a1c2e', guard: '#3a3446', rim: '#9a2438', gem: '#e03a4a', scab: '#181420', strap: '#4a202c' },
        lea:      { grip: '#5a3622', wrap: '#ff9648', guard: '#b87a3c', rim: '#ffd068', gem: '#ffd84a', scab: '#3e2214', strap: '#6a3820' },
        rud:      { grip: '#3e3840', wrap: '#a82c2a', guard: '#787e8e', rim: '#c8d0dc', gem: '#ff5a3a', scab: '#28242e', strap: '#4e2624' },
        aurum:    { grip: '#f4ecd0', wrap: '#d8a832', guard: '#f2ca58', rim: '#fff4a8', gem: '#fff8d0', scab: '#8c661c', strap: '#c89a38' },
        berna:    { grip: '#c8a06a', wrap: '#f2ead8', guard: '#8e6238', rim: '#6a4422', gem: null,      scab: '#a87842', strap: '#7a4e28' },
        kairon:   { grip: '#281822', wrap: '#d8a838', guard: '#f0ca58', rim: '#a82838', gem: '#ff4a6a', scab: '#4a1420', strap: '#8a1a2a' },
        nocturne: { grip: '#1a1426', wrap: '#5a3a7a', guard: '#2a223a', rim: '#b87aff', gem: '#b87aff', scab: '#141020', strap: '#2e2240' },
      };
      const st = styles[cid] || { grip: '#5e3c24', wrap: '#2c180e', guard: '#e8c048', rim: '#986c1e', gem: s.gem || '#ff4a6a', scab: '#2e1e18', strap: '#4a3020' };
      withXform(g, 36, 200, -0.42, () => {
        // 등 뒤 검집 (어깨 라인까지 이어져 둥둥 떠 보이는 느낌 완전 제거!)
        g.fillStyle = safeGrad(g, 'l', [29, 214, 43, 276], [[0, st.scab], [0.5, shadeHex(st.scab, 1.25)], [1, shadeHex(st.scab, 0.72)]]);
        g.beginPath();
        rRect(g, 29, 212, 14, 66, 3);
        g.fill();
        g.strokeStyle = shadeHex(st.scab, 0.55); g.lineWidth = 1.4; g.stroke();
        // 검집 고정 가죽 띠 & 쇠장식
        g.fillStyle = st.guard;
        g.fillRect(28, 214, 16, 4.5);
        g.fillStyle = st.strap;
        g.fillRect(27, 232, 18, 6.5);
        strokeLine(g, 27, 235, 45, 235, st.guard, 1.2);
        // 손잡이 (캐릭터별 색 + 다이아몬드 그립 감기)
        g.fillStyle = safeGrad(g, 'l', [31, 168, 41, 210], [[0, st.grip], [1, shadeHex(st.grip, 0.7)]]);
        g.fillRect(31.5, 168, 9, 42);
        g.strokeStyle = shadeHex(st.grip, 0.45); g.lineWidth = 1.1; g.strokeRect(31.5, 168, 9, 42);
        for (let gy = 172; gy <= 202; gy += 6) {
          strokeLine(g, 31.5, gy, 40.5, gy + 4, st.wrap, 1.2);
          strokeLine(g, 40.5, gy, 31.5, gy + 4, shadeHex(st.wrap, 1.25), 0.9);
        }
        // 크로스가드 (베르나는 목검 원형 코등이, 그 외 날개형 가드)
        if (cid === 'berna') {
          g.fillStyle = st.guard;
          g.beginPath(); rRect(g, 15, 205, 42, 10, 5); g.fill();
          g.strokeStyle = st.rim; g.lineWidth = 1.2; g.stroke();
        } else {
          g.fillStyle = safeGrad(g, 'l', [14, 206, 58, 214], [[0, mixHex(st.guard, '#ffffff', 0.3)], [0.5, st.guard], [1, st.rim]]);
          g.beginPath();
          rRect(g, 14, 206, 44, 8, 3);
          g.fill();
          g.strokeStyle = shadeHex(st.rim, 0.55); g.lineWidth = 1.2; g.stroke();
          if (st.gem) drawFacetGem(g, 36, 210, 3.2, 3.2, st.gem, st.guard);
        }
        // 폼멜 장식
        if (st.gem) drawFacetGem(g, 36, 165, 3.8, 3.8, st.gem, st.guard);
        else {
          fillEll(g, 36, 166, 5.0, 4.4, st.guard);
          strokeEll(g, 36, 166, 5.0, 4.4, st.rim, 1.2);
        }
        // 레아: 주황빛 리본 매듭 장식
        if (cid === 'lea') {
          fillPoly(g, [[40, 205], [52, 198], [50, 205]], '#ff8a42');
          fillPoly(g, [[40, 206], [51, 214], [47, 217]], '#ff6a2c');
        }
      });
      // 어깨를 감싸는 검집 고정 가죽 끈
      safeAlpha(g, 0.68, () => {
        g.strokeStyle = st.strap; g.lineWidth = 4.6;
        g.beginPath();
        g.moveTo(42, ctx.shY + 12);
        qTo(g, 62, ctx.shY + 26, 78, 256, 42, ctx.shY + 12);
        g.stroke();
        g.strokeStyle = shadeHex(st.strap, 0.55); g.lineWidth = 1.0; g.stroke();
      });
    }

    // 4) 마법 지팡이 결정 광채
    if (acc.indexOf('staff') >= 0) {
      drawFacetGem(g, 220, 68, 10.5, 12.5, s.gem || '#b87aff', gold[3]);
      safeAlpha(g, 0.36, () => fillEll(g, 220, 68, 20, 20, rgba(s.gem || '#b87aff', 0.30)));
      drawStar4(g, 220, 68, 12, '#ffffff', 0.68);
      drawStar4(g, 206, 57, 4.6, '#fff8dc', 0.78);
      drawStar4(g, 234, 79, 3.8, '#fff8dc', 0.70);
    }

    // 5) 류트 줄 & 로제트 디테일
    if (acc.indexOf('lute') >= 0) {
      strokeEll(g, 200, 236, 9.2, 9.2, '#e8c868', 1.2);
      for (let i = -2; i <= 2; i++) {
        const ox = i * 2.2, oy2 = i * 1.4;
        strokeLine(g, 198 + ox, 238 + oy2, 235 + ox * 0.7, 155 + oy2 * 0.7, '#fff6dc', 0.9);
      }
      strokeLine(g, 190, 245, 206, 234, '#3e2010', 2.2);
      for (let p = 0; p < 3; p++) {
        fillEll(g, 236 + p * 2.5, 154 + p * 2, 1.7, 1.7, '#e8c868');
      }
    }

    // 6) 고서 금박 표지 & 리본 책갈피 (기존 base 책 영역을 자연스럽게 덮고 캐릭터 색상에 통일!)
    if (acc.indexOf('book') >= 0) {
      const bookCol = ctx.cid === 'hemia' ? '#2c5468' : ctx.cid === 'vera' ? '#4c3068' : '#5e4230';
      const bk = matTones(bookCol, true);
      withXform(g, 204, 226, -0.18, () => {
        // 부드러운 접지 그림자
        safeAlpha(g, 0.24, () => fillEll(g, 202, 224, 30, 24, '#0e0a16'));
        // 페이지 측면 & 표지 (portraits.js base book 174,200,52,42 완전 커버)
        g.fillStyle = '#efe5cf';
        g.fillRect(178, 204, 52, 42);
        g.fillStyle = safeGrad(g, 'l', [174, 200, 226, 242], [[0, bk[3]], [0.55, bk[2]], [1, bk[0]]]);
        g.beginPath(); rRect(g, 174, 200, 52, 42, 4); g.fill();
        g.strokeStyle = bk[0]; g.lineWidth = 1.3; g.stroke();
        // 얇은 금박 테두리 & 모서리 장식
        g.strokeStyle = rgba(gold[3], 0.80); g.lineWidth = 1.0;
        g.beginPath(); rRect(g, 180, 205, 41, 32, 2); g.stroke();
        for (const [bx, by] of [[176, 202], [224, 202], [176, 240], [224, 240]]) {
          fillEll(g, bx, by, 2.5, 2.5, gold[3]);
        }
        // 책등 밴드
        for (const sy of [210, 221, 232]) strokeLine(g, 174, sy, 181, sy, gold[3], 1.5);
        // 중앙 엠블럼 & 리본 책갈피
        strokeEll(g, 202, 221, 8.2, 8.2, gold[3], 1.0);
        drawStar4(g, 202, 221, 5.2, '#fff4c0', 0.88);
        fillPoly(g, [[194, 242], [199, 242], [199, 253], [196.5, 250], [194, 253]], '#c83a54');
      });
    }

    // 7) 가녀린 금속 체인 목걸이 + 단정한 물방울 보석 (과다 크기 45% 축소!)
    if (acc.indexOf('necklace') >= 0) {
      g.strokeStyle = gold[3]; g.lineWidth = 1.05;
      g.beginPath();
      g.moveTo(cx - 21, shY + 1);
      qTo(g, cx, shY + 26, cx + 21, shY + 1, cx - 21, shY + 1);
      g.stroke();
      for (let i = -3; i <= 3; i++) {
        const t = i / 3;
        const px = cx + t * 18;
        const py = shY + 2 + (1 - t * t) * 11.5;
        fillEll(g, px, py, 0.75, 0.75, '#fff6d0');
      }
      drawFacetGem(g, cx, shY + 18, 3.8, 4.6, s.gem || '#6ae07a', gold[3]);
    }

    // 8) 귀걸이 패싯 (단정한 물방울 크기)
    if (acc.indexOf('earring') >= 0) {
      drawFacetGem(g, cx - faceW - 1, headY + 34, 3.0, 3.8, s.gem || '#6ad8ff', gold[3]);
    }
    void oy;
  }

  /* ════════════════════════════════════════════════════════════════
     2. 비인간 BEAST 8종 마스터 일러스트 전면 격상 (256×256)
        전 종 15종 표정(normal/smile/happy/sad/cry/angry/shock/smirk/
        blush/closed/hurt/tired/think/empty/cold) 자연스럽게 반응!
     ════════════════════════════════════════════════════════════════ */

  function drawBeastJewelEye(g, ex, ey, rx, ry, irisHex, F, right, pupilSlit) {
    const dir = right ? 1 : -1;
    const I = matTones(irisHex);
    if (F.eyes === 'arc') {
      g.strokeStyle = '#241418'; g.lineWidth = 4.6;
      g.beginPath();
      g.moveTo(ex - rx * 0.9, ey + 5);
      qTo(g, ex, ey - ry * 0.72, ex + rx * 0.9, ey + 5, ex - rx * 0.9, ey + 5);
      g.stroke();
      return;
    }
    if (F.eyes === 'closed') {
      g.strokeStyle = '#241418'; g.lineWidth = 4.0;
      g.beginPath();
      g.moveTo(ex - rx * 0.9, ey + 2);
      qTo(g, ex, ey + ry * 0.52, ex + rx * 0.9, ey + 2, ex - rx * 0.9, ey + 2);
      g.stroke();
      return;
    }
    if (F.eyes === 'squint') {
      g.strokeStyle = '#241418'; g.lineWidth = 4.0;
      g.beginPath();
      g.moveTo(ex + dir * rx * 0.75, ey - 8);
      g.lineTo(ex - dir * rx * 0.65, ey);
      g.lineTo(ex + dir * rx * 0.75, ey + 8);
      g.stroke();
      return;
    }

    const lidK = F.wide ? -0.08 : (F.lid || 0);
    const lookX = (F.look || 0) * 5.0;
    const irx = F.small ? rx * 0.62 : rx;
    const iry = F.small ? ry * 0.62 : ry;

    // 흰자/외곽 베이스
    fillEll(g, ex, ey, rx, ry, '#fff9f2');
    const irisDrawn = safeClip(g, () => ell(g, ex, ey, rx, ry, 0), () => {
      const ix = ex + lookX;
      const iy = ey + (F.small ? 0 : 1.0);
      if (F.hollow && F.hollow >= 0.9) {
        fillEll(g, ix, iy, irx * 0.92, iry * 0.92, '#241e30');
        strokeEll(g, ix, iy, irx * 0.72, iry * 0.72, '#4a4060', 1.6);
      } else {
        g.fillStyle = safeGrad(g, 'l', [ix, iy - iry, ix, iy + iry], [[0, I[0]], [0.48, I[2]], [0.85, I[3]], [1, I[4]]]);
        fillEll(g, ix, iy, irx * 0.92, iry * 0.92, g.fillStyle);
        // 하단 발광 초승달
        safeAlpha(g, 0.78, () => fillEll(g, ix, iy + iry * 0.36, irx * 0.62, iry * 0.36, I[4]));
        // 동공
        if (pupilSlit) {
          fillEll(g, ix, iy, F.small ? 2.4 : 4.0, iry * 0.74, '#0c0814');
        } else {
          fillEll(g, ix, iy, irx * 0.44, iry * 0.48, '#140c16');
        }
        // 다중 캐치라이트
        if (!F.hollow || F.hollow < 0.7) {
          fillEll(g, ix - irx * 0.34, iy - iry * 0.34, rx * 0.28, ry * 0.28, '#ffffff', -0.25);
          fillEll(g, ix + irx * 0.32, iy + iry * 0.34, rx * 0.14, ry * 0.14, '#ffffff');
          drawStar4(g, ix - irx * 0.12, iy + iry * 0.44, rx * 0.22, '#ffffff', 0.8);
        }
      }
      // 상단 눈꺼풀 투영 음영
      if (lidK > 0.05) {
        g.fillStyle = 'rgba(30,18,24,0.48)';
        g.fillRect(ex - rx - 2, ey - ry - 2, rx * 2 + 4, ry * lidK * 2.1);
      }
    });
    if (!irisDrawn) {
      fillEll(g, ex + lookX * 0.5, ey, irx * 0.82, iry * 0.82, I[2]);
      fillEll(g, ex - irx * 0.28, ey - iry * 0.28, rx * 0.22, ry * 0.22, '#ffffff');
    }
    strokeEll(g, ex, ey, rx, ry, '#281818', 2.2);

    if (F.brow === 'angry') {
      strokeLine(g, ex - dir * rx * 0.85, ey - ry * 0.72, ex + dir * rx * 0.85, ey - ry * 1.15, '#281818', 4.6);
    } else if (F.brow === 'sad') {
      strokeLine(g, ex - dir * rx * 0.85, ey - ry * 1.12, ex + dir * rx * 0.85, ey - ry * 0.68, '#281818', 3.6);
    } else if (F.brow === 'cold') {
      strokeLine(g, ex - rx * 0.85, ey - ry * 0.82, ex + rx * 0.85, ey - ry * 0.88, '#281818', 3.6);
    } else if (F.brow === 'up') {
      strokeLine(g, ex - rx * 0.65, ey - ry * 1.24, ex + rx * 0.65, ey - ry * 1.24, '#281818', 3.0);
    } else if (F.brow === 'one' && right) {
      strokeLine(g, ex - rx * 0.65, ey - ry * 1.22, ex + rx * 0.72, ey - ry * 0.96, '#281818', 3.2);
    }

    if (F.tears) {
      fillEll(g, ex + dir * 2, ey + ry + 11, 4.4, 15, safeGrad(g, 'l', [0, ey + ry - 2, 0, ey + ry + 26], [[0, '#b8e8ff'], [1, '#ffffff']]));
      fillEll(g, ex + dir * 1.5, ey + ry + 20, 1.8, 2.2, '#ffffff');
    }
    if (F.bags) {
      safeAlpha(g, 0.34, () => {
        g.strokeStyle = '#6c4a4a'; g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(ex - rx * 0.65, ey + ry + 5);
        qTo(g, ex, ey + ry + 10, ex + rx * 0.65, ey + ry + 5, ex - rx * 0.65, ey + ry + 5);
        g.stroke();
      });
    }
  }

  const BEASTS = {
    squirrel(face) { // 토리아: 하늘다람쥐
      const F = getFace(face);
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#1c3420', '#487442', '#142416'], glow: '#ffe49c', rim: '#fff6d4', fx: 'leaf', fxCol: '#ccf296', orn: 'dawnRing' }, 101, CX, 128);
      // 따뜻한 숲 햇살 줄기
      safeAlpha(g, 0.16, () => {
        fillPoly(g, [[12, 0], [88, 0], [168, 256], [42, 256]], '#fff4b8');
        fillPoly(g, [[118, 0], [162, 0], [238, 256], [178, 256]], '#fff4b8');
      });
      const fur = matTones('#cc9058', true);
      // 뒤로 말려 올라온 보송한 다람쥐 꼬리
      g.fillStyle = safeGrad(g, 'r', [186, 134, 12, 198, 152, 74], [[0, '#fff2d8'], [0.45, fur[3]], [0.85, fur[2]], [1, fur[0]]]);
      g.beginPath();
      ell(g, 206, 178, 42, 68, 0.36);
      g.fill();
      strokeEll(g, 206, 178, 42, 68, '#5a301a', 1.8, 0.36);
      drawFurTuft(g, 218, 118, 18, 12, '#fff0d4', '#ffffff', fur[2], 0.4);

      // 몸통 & 크림 가슴털 + 도토리 목걸이
      fillEll(g, CX, 248, 86, 52, safeGrad(g, 'l', [CX - 70, 210, CX + 70, 256], [[0, fur[3]], [0.5, fur[2]], [1, fur[0]]]));
      strokeEll(g, CX, 248, 86, 52, '#542c18', 2.0);
      drawFurTuft(g, CX, 232, 34, 24, '#fff6e4', '#ffffff', '#e6cca4', 0);
      // 귀 (솜털)
      for (const side of [-1, 1]) {
        const ex = CX + side * 66, ey = 66;
        fillEll(g, ex, ey, 33, 38, safeGrad(g, 'l', [ex - 20, ey - 28, ex + 20, ey + 28], [[0, fur[3]], [0.55, fur[2]], [1, fur[0]]]), side * -0.22);
        strokeEll(g, ex, ey, 33, 38, '#542c18', 2.1, side * -0.22);
        fillEll(g, ex, ey + 3, 19, 24, '#ffcab6', side * -0.22);
        drawFurTuft(g, ex + side * 12, ey - 32, 8, 9, fur[3], '#fff2d8', fur[1], side * 0.25);
        drawFurTuft(g, ex - side * 8, ey + 14, 12, 7, '#fff6e4', '#ffffff', '#ffd0be', side * -0.15);
      }
      // 얼굴 & 보송한 볼털
      fillEll(g, CX, 136, 78, 70, safeGrad(g, 'r', [CX - 28, 98, 10, CX, 136, 86], [[0, fur[4]], [0.42, fur[2]], [1, fur[0]]]));
      strokeEll(g, CX, 136, 78, 70, '#542c18', 2.1);
      drawFurTuft(g, CX - 66, 152, 22, 16, '#fff4de', '#ffffff', fur[2], -0.25);
      drawFurTuft(g, CX + 66, 152, 22, 16, '#fff4de', '#ffffff', fur[2], 0.25);
      fillEll(g, CX, 168, 52, 33, '#fff6e4');
      // 작은 도토리 + 잎사귀 장식
      withXform(g, 82, 76, -0.32, () => {
        fillEll(g, 74, 82, 14, 7.5, '#68b854', -0.4);
        strokeLine(g, 64, 86, 84, 78, '#38702c', 1.2);
        fillEll(g, 88, 86, 9, 10.5, '#b8743a');
        strokeEll(g, 88, 86, 9, 10.5, '#4e2812', 1.4);
        fillEll(g, 88, 77, 10.5, 5.6, '#6e4020');
        strokeEll(g, 88, 77, 10.5, 5.6, '#3c2010', 1.2);
      });
      // 다층 보석 눈
      drawBeastJewelEye(g, CX - 34, 126, 18.5, 22, '#784828', F, false, false);
      drawBeastJewelEye(g, CX + 34, 126, 18.5, 22, '#784828', F, true, false);
      // 코 & 수염 & 입
      fillEll(g, CX, 152, 9.2, 6.6, '#5a2e38');
      fillEll(g, CX - 2.8, 149.5, 3.0, 1.8, '#ffffff');
      g.strokeStyle = '#5a2e38'; g.lineWidth = 2.5;
      if (F.mouth === 'open') {
        fillEll(g, CX, 174, 11, 9, '#982c3e');
        fillEll(g, CX, 177, 7, 4.2, '#f68a9a');
        strokeEll(g, CX, 174, 11, 9, '#5a2e38', 1.8);
      } else if (F.mouth === 'o') {
        fillEll(g, CX, 175, 7, 9, '#5a2e38');
      } else if (F.mouth === 'frown' || F.mouth === 'wave') {
        g.beginPath(); g.moveTo(CX - 12, 176); qTo(g, CX, 166, CX + 12, 176, CX - 12, 176); g.stroke();
      } else if (F.mouth === 'smirk') {
        g.beginPath(); g.moveTo(CX - 10, 172); qTo(g, CX + 4, 176, CX + 16, 164, CX - 10, 172); g.stroke();
      } else if (F.mouth === 'grit') {
        fillEll(g, CX, 172, 13, 5.5, '#fff9f2');
        strokeEll(g, CX, 172, 13, 5.5, '#5a2e38', 2.0);
        strokeLine(g, CX - 12, 172, CX + 12, 172, '#5a2e38', 1.4);
      } else if (F.mouth === 'flat') {
        strokeLine(g, CX - 9, 172, CX + 9, 172, '#5a2e38', 2.2);
      } else {
        g.beginPath();
        g.moveTo(CX - 14, 168); qTo(g, CX - 6, 178, CX, 168, CX - 14, 168);
        qTo(g, CX + 6, 178, CX + 14, 168, CX, 168);
        g.stroke();
      }
      // 도토리 목걸이 팬던트
      strokeLine(g, CX - 30, 214, CX + 30, 214, '#704a26', 2.0);
      fillEll(g, CX, 222, 6, 7.2, '#b87a38');
      fillEll(g, CX, 216, 6.8, 3.8, '#64381c');
      // 볼 홍조 & 수염
      const bAmt = F.blush ? 0.65 : 0.36;
      safeAlpha(g, bAmt, () => {
        fillEll(g, CX - 52, 168, 15, 7.5, '#ff8aa4');
        fillEll(g, CX + 52, 168, 15, 7.5, '#ff8aa4');
      });
      for (const side of [-1, 1]) {
        strokeLine(g, CX + side * 48, 156, CX + side * 78, 150, '#72442c', 1.5);
        strokeLine(g, CX + side * 48, 165, CX + side * 80, 166, '#72442c', 1.5);
      }
      if (F.sweat) drawSweatDrop(g, CX + 64, 108, 1.0);
      if (F.anger) drawAngerVein(g, CX + 60, 92, '#ff3a54');
      if (F.gloom) safeAlpha(g, F.gloom * 0.45, () => { g.fillStyle = '#1a1024'; g.fillRect(0, 0, SZ, 96); });
      return cv;
    },

    cat(face) { // 미드나잇: 실크해트 흑묘 정보상
      const F = getFace(face);
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#0e0a1e', '#281c46', '#080612'], glow: '#ecc658', rim: '#c8a8ff', fx: 'star', fxCol: '#ffe898', orn: 'eclipse' }, 202, CX, 134);
      const fur = ['#0b0812', '#171226', '#2a2242', '#4a3c6c', '#7460a0'];
      // 신사 코트 & 붉은 나비넥타이
      fillEll(g, CX, 248, 88, 48, '#1a1428');
      fillPoly(g, [[102, 206], [154, 206], [142, 258], [114, 258]], '#f6f2ea');
      fillEll(g, CX - 14, 214, 14, 8, '#b22a44', -0.2);
      fillEll(g, CX + 14, 214, 14, 8, '#b22a44', 0.2);
      fillEll(g, CX, 214, 6.2, 6.2, '#f0cc68');
      // 뾰족한 고양이 귀 (털결)
      for (const side of [-1, 1]) {
        fillPoly(g, [[CX + side * 66, 102], [CX + side * 64, 22], [CX + side * 22, 68]], side < 0 ? fur[2] : fur[1]);
        fillPoly(g, [[CX + side * 56, 86], [CX + side * 57, 38], [CX + side * 29, 68]], '#7c446c');
        drawFurTuft(g, CX + side * 42, 64, 8, 5, '#b8a0c8', '#efe4f8', fur[2], side * -0.4);
      }
      // 윤기 나는 얼굴 털결
      fillEll(g, CX, 136, 78, 66, safeGrad(g, 'r', [CX - 26, 104, 10, CX, 136, 86], [[0, fur[4]], [0.42, fur[2]], [1, fur[0]]]));
      safeAlpha(g, 0.36, () => {
        fillEll(g, CX - 26, 114, 24, 10, fur[4], -0.3);
        strokeLine(g, CX + 62, 104, CX + 72, 148, '#a890d8', 2.0);
      });
      drawFurTuft(g, CX - 66, 150, 14, 10, fur[2], fur[4], fur[0], -0.2);
      drawFurTuft(g, CX + 66, 150, 14, 10, fur[1], fur[3], fur[0], 0.2);
      // 신비로운 세로 동공 호박빛 눈
      drawBeastJewelEye(g, CX - 32, 128, 18.5, 14, '#e8b434', F, false, true);
      drawBeastJewelEye(g, CX + 32, 128, 18.5, 14, '#e8b434', F, true, true);
      // 황금 모노클 & 체인 링크
      strokeEll(g, CX + 32, 128, 25, 25, '#f4d270', 3.4);
      strokeEll(g, CX + 32, 128, 23, 23, '#9a701e', 1.1);
      safeAlpha(g, 0.45, () => strokeLine(g, CX + 20, 136, CX + 40, 114, '#ffffff', 2.4));
      drawChainLinks(g, CX + 56, 136, CX + 72, 182, CX + 52, 218, 9, '#f4d270', '#6a4c14');
      // 코 & 입 & 은빛 수염
      fillEll(g, CX, 154, 6.4, 4.4, '#e86a8a');
      g.strokeStyle = '#a894c8'; g.lineWidth = 2.4;
      if (F.mouth === 'open') {
        fillEll(g, CX, 170, 10, 8, '#7a223a');
        strokeEll(g, CX, 170, 10, 8, '#a894c8', 1.8);
      } else if (F.mouth === 'o') fillEll(g, CX, 170, 6.5, 8, '#7a223a');
      else if (F.mouth === 'frown' || F.mouth === 'wave') {
        g.beginPath(); g.moveTo(CX - 16, 172); qTo(g, CX, 162, CX + 16, 172, CX - 16, 172); g.stroke();
      } else if (F.mouth === 'flat') strokeLine(g, CX - 12, 168, CX + 12, 168, '#a894c8', 2.2);
      else if (F.mouth === 'grit') {
        fillEll(g, CX, 168, 14, 5, '#fff6fa');
        strokeEll(g, CX, 168, 14, 5, '#a894c8', 1.6);
      } else {
        g.beginPath(); g.moveTo(CX - 18, 166); qTo(g, CX, 176, CX + 18, 162, CX - 18, 166); g.stroke();
      }
      for (const side of [-1, 1]) {
        strokeLine(g, CX + side * 46, 152, CX + side * 88, 146, '#c2b4dc', 1.4);
        strokeLine(g, CX + side * 46, 162, CX + side * 86, 164, '#c2b4dc', 1.4);
      }
      // 벨벳 실크해트 + 붉은 리본 + 초승달 핀
      withXform(g, CX, 62, -0.08, () => {
        fillEll(g, CX, 68, 74, 13.5, fur[1]);
        strokeEll(g, CX, 68, 74, 13.5, '#584480', 1.4);
        g.fillStyle = safeGrad(g, 'l', [CX - 44, 0, CX + 44, 0], [[0, fur[4]], [0.28, fur[3]], [0.65, fur[2]], [1, fur[0]]]);
        g.fillRect(CX - 44, 6, 88, 60);
        g.fillStyle = '#9e223a'; g.fillRect(CX - 44, 46, 88, 11);
        safeAlpha(g, 0.42, () => fillEll(g, CX - 22, 34, 8, 26, '#8470b4'));
        // 금빛 초승달 핀
        fillEll(g, CX + 22, 50, 5.2, 5.2, '#f6d86c');
        fillEll(g, CX + 24, 49, 4.4, 4.4, '#9e223a');
      });
      if (F.blush) safeAlpha(g, 0.45, () => { fillEll(g, CX - 48, 160, 12, 6, '#e86a98'); fillEll(g, CX + 48, 160, 12, 6, '#e86a98'); });
      if (F.sweat) drawSweatDrop(g, CX + 68, 102, 1.0);
      if (F.anger) drawAngerVein(g, CX + 64, 86, '#ff3a54');
      return cv;
    },

    octopus(face) { // 옥타비오 관장: 지적인 학자풍 문어
      const F = getFace(face);
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#121e36', '#243c64', '#0c1424'], glow: '#a894ff', rim: '#ffdae8', fx: 'bubble', fxCol: '#bce8ff', orn: 'runeRing' }, 303, CX, 120);
      const oct = matTones('#df7092', true);
      // 다리들 + 빨판
      for (let i = 0; i < 5; i++) {
        const tx = 44 + i * 42;
        const bend = (i - 2) * 14;
        g.strokeStyle = i % 2 === 0 ? oct[2] : oct[1];
        g.lineWidth = 22; g.lineCap = 'round';
        g.beginPath();
        g.moveTo(tx, 184); qTo(g, tx + bend, 218, tx + bend * 0.4, 252, tx, 184); g.stroke();
        safeAlpha(g, 0.78, () => {
          fillEll(g, tx + bend * 0.3, 212, 5.2, 3.6, '#fff0f6');
          fillEll(g, tx + bend * 0.5, 232, 4.6, 3.2, '#fff0f6');
        });
      }
      // 트위드 조끼 & 나비넥타이
      g.fillStyle = safeGrad(g, 'l', [CX - 54, 186, CX + 54, 258], [[0, '#7c664e'], [0.5, '#624e3a'], [1, '#443426']]);
      fillPoly(g, [[CX - 46, 190], [CX + 46, 190], [CX + 58, 258], [CX - 58, 258]], g.fillStyle);
      safeAlpha(g, 0.25, () => {
        for (let x = CX - 44; x <= CX + 44; x += 9) strokeLine(g, x, 192, x - 4, 256, '#d8c4a0', 0.9);
      });
      fillPoly(g, [[CX - 22, 188], [CX + 22, 188], [CX, 224]], '#f8f4ec');
      fillEll(g, CX - 12, 196, 11, 6.5, '#9a2840', -0.2);
      fillEll(g, CX + 12, 196, 11, 6.5, '#9a2840', 0.2);
      fillEll(g, CX, 196, 4.8, 4.8, '#e8c860');
      // 둥근 머리 + 물방울 반사
      fillEll(g, CX, 114, 86, 82, safeGrad(g, 'r', [CX - 30, 74, 12, CX, 114, 96], [[0, oct[4]], [0.46, oct[2]], [1, oct[0]]]));
      strokeEll(g, CX, 114, 86, 82, '#622238', 2.2);
      safeAlpha(g, 0.65, () => fillEll(g, CX - 34, 66, 22, 11, '#fff0f6', -0.4));
      safeAlpha(g, 0.55, () => {
        fillEll(g, CX + 46, 76, 5.2, 6.8, '#e4f8ff');
        fillEll(g, CX + 45, 74, 1.8, 2.0, '#ffffff');
      });
      // 눈 & 둥근 금테 안경 + 렌즈 반사
      drawBeastJewelEye(g, CX - 34, 130, 18.5, 18.5, '#3a2444', F, false, false);
      drawBeastJewelEye(g, CX + 34, 130, 18.5, 18.5, '#3a2444', F, true, false);
      for (const side of [-1, 1]) {
        const gx = CX + side * 34;
        safeClip(g, () => ell(g, gx, 130, 24.5, 24.5, 0), () => {
          safeAlpha(g, 0.36, () => strokeLine(g, gx - 16, 148, gx + 10, 110, '#ffffff', 5.0));
        });
        strokeEll(g, gx, 130, 26, 26, '#f0cc68', 3.4);
      }
      strokeLine(g, CX - 8, 128, CX + 8, 128, '#f0cc68', 3.2);
      // 잉크 깃펜 (우측 촉수가 들고 있음)
      withXform(g, 208, 198, -0.35, () => {
        fillEll(g, 214, 152, 12, 34, '#f6f2fa', 0.25);
        strokeEll(g, 214, 152, 12, 34, '#7a6c8e', 1.2, 0.25);
        strokeLine(g, 210, 180, 206, 214, '#e8c860', 2.4);
        fillEll(g, 205, 216, 3.0, 4.4, '#2a4a98');
      });
      // 입
      g.strokeStyle = '#621a34'; g.lineWidth = 3.2;
      if (F.mouth === 'open' || F.mouth === 'smile') {
        g.beginPath(); g.moveTo(CX - 20, 172); qTo(g, CX, 186, CX + 20, 172, CX - 20, 172); g.stroke();
      } else if (F.mouth === 'o') fillEll(g, CX, 176, 8, 10, '#621a34');
      else if (F.mouth === 'frown' || F.mouth === 'wave') {
        g.beginPath(); g.moveTo(CX - 16, 180); qTo(g, CX, 168, CX + 16, 180, CX - 16, 180); g.stroke();
      } else if (F.mouth === 'smirk') {
        g.beginPath(); g.moveTo(CX - 14, 176); qTo(g, CX + 4, 180, CX + 18, 168, CX - 14, 176); g.stroke();
      } else strokeLine(g, CX - 14, 176, CX + 14, 176, '#621a34', 3.0);
      if (F.blush) safeAlpha(g, 0.45, () => { fillEll(g, CX - 56, 156, 13, 7, '#ff7a98'); fillEll(g, CX + 56, 156, 13, 7, '#ff7a98'); });
      if (F.sweat) drawSweatDrop(g, CX + 72, 100, 1.0);
      if (F.anger) drawAngerVein(g, CX + 64, 72, '#ff3a54');
      return cv;
    },

    ai(face) { // 스텔라: 환상적 홀로그램 성좌 코어
      const F = getFace(face);
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      const palette = {
        normal: '#68dcff', smile: '#72ffd0', happy: '#78ffba', sad: '#7c98f0',
        cry: '#88c4ff', angry: '#ff5276', shock: '#ffe272', smirk: '#68ffe4',
        blush: '#ff96c2', closed: '#5878a0', hurt: '#ff7a52', tired: '#6c9cb0',
        think: '#9c9aff', empty: '#484862', cold: '#a8e8ff',
      };
      const col = palette[face] || '#68dcff';
      const hi = mixHex(col, '#ffffff', 0.58);
      drawBackground(g, { bg: ['#0a1224', '#162848', '#070d18'], glow: col, rim: '#ffffff', fx: 'spark', fxCol: col, orn: 'constell' }, 404, CX, CX);
      // 다중 궤도 링
      safeAlpha(g, 0.48, () => {
        strokeEll(g, CX, CX, 114, 42, col, 1.8, -0.38);
        strokeEll(g, CX, CX, 114, 42, hi, 1.4, 0.42);
      });
      fillEll(g, CX, CX, 96, 96, safeGrad(g, 'r', [CX, CX, 32, CX, CX, 98], [[0, '#182b4a'], [0.76, '#14243e'], [1, '#081020']]));
      strokeEll(g, CX, CX, 96, 96, '#4c72a0', 3.0);
      safeDash(g, [18, 8]); strokeEll(g, CX, CX, 84, 84, col, 2.8);
      safeDash(g, [6, 12]); strokeEll(g, CX, CX, 68, 68, hi, 1.8);
      safeDash(g, []);
      // 발광 코어 스타
      fillEll(g, CX, CX, 52, 52, safeGrad(g, 'r', [CX, CX, 4, CX, CX, 52], [[0, '#ffffff'], [0.24, col], [0.68, shadeHex(col, 0.45)], [1, '#081224']]));
      if (face === 'closed') {
        g.fillStyle = '#142038'; g.fillRect(CX - 54, CX - 10, 108, 20);
        strokeLine(g, CX - 38, CX, CX + 38, CX, hi, 2.4);
      } else if (face === 'empty') {
        fillEll(g, CX, CX, 28, 28, '#0c0c18');
        strokeEll(g, CX, CX, 28, 28, '#585878', 2.0);
      } else if (face === 'happy' || face === 'smile') {
        g.strokeStyle = '#ffffff'; g.lineWidth = 4.2;
        g.beginPath(); g.moveTo(CX - 28, CX + 2); qTo(g, CX - 14, CX - 16, CX - 4, CX + 2, CX - 28, CX + 2); g.stroke();
        g.beginPath(); g.moveTo(CX + 4, CX + 2); qTo(g, CX + 14, CX - 16, CX + 28, CX + 2, CX + 4, CX + 2); g.stroke();
        drawStar4(g, CX, CX + 18, 12, '#ffffff', 0.9);
      } else if (face === 'cry') {
        drawStar4(g, CX, CX - 4, 24, '#ffffff', 0.85);
        for (const ox of [-20, 20]) fillEll(g, CX + ox, CX + 24, 3.8, 13, '#d4f2ff');
      } else if (face === 'angry' || face === 'hurt') {
        drawStar4(g, CX, CX, 28, '#ffe0e8', 0.95);
        strokeLine(g, CX - 28, CX - 14, CX - 6, CX - 4, '#ffffff', 3.4);
        strokeLine(g, CX + 28, CX - 14, CX + 6, CX - 4, '#ffffff', 3.4);
      } else if (face === 'shock') {
        strokeEll(g, CX, CX, 32, 32, '#ffffff', 3.2);
        drawStar4(g, CX, CX, 16, '#ffffff', 0.95);
      } else {
        drawStar4(g, CX + (F.look || 0) * 12, CX, 26, '#ffffff', 0.92);
        drawStar4(g, CX, CX, 14, col, 0.72);
      }
      // 궤도 노드 별빛
      for (const [nx, ny] of [[CX - 82, CX - 38], [CX + 86, CX - 28], [CX + 74, CX + 44]]) {
        drawStar4(g, nx, ny, 7.5, '#ffffff', 0.9);
      }
      if (F.blush) safeAlpha(g, 0.55, () => { fillEll(g, CX - 34, CX + 14, 12, 5, '#ff9ac8'); fillEll(g, CX + 34, CX + 14, 12, 5, '#ff9ac8'); });
      return cv;
    },

    spirit(face) { // 속삭임의 나무 정령
      const F = getFace(face);
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#102216', '#28502e', '#0a160c'], glow: '#c8ff8c', rim: '#ecffd2', fx: 'petal', fxCol: '#ffd0de', orn: null }, 606, CX, 124);
      const leaf = matTones('#5ca84e', true);
      // 잎사귀 + 이끼 + 벚꽃 관
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const px = CX + Math.cos(a) * 86, py = 122 + Math.sin(a) * 86;
        fillEll(g, px, py, 28, 24, i % 3 === 0 ? leaf[3] : i % 2 === 0 ? leaf[2] : leaf[1]);
        if (i % 4 === 1) {
          fillEll(g, px + 4, py - 4, 8, 8, '#ffc8dc');
          fillEll(g, px + 4, py - 4, 3, 3, '#fff6cc');
        }
      }
      // 고목 몸체 & 따뜻한 나이테 결
      fillEll(g, CX, 128, 68, 78, safeGrad(g, 'l', [CX - 68, 56, CX + 68, 200], [[0, '#966842'], [0.52, '#6e462a'], [1, '#442814']]));
      strokeEll(g, CX, 128, 68, 78, '#28160c', 2.4);
      safeAlpha(g, 0.34, () => {
        for (const r of [24, 38, 52]) strokeEll(g, CX, 134, r * 0.85, r, '#462612', 1.4);
      });
      // 빛나는 이끼 눈썹
      fillEll(g, CX - 26, 102, 16, 6.5, '#9ce868', -0.15);
      fillEll(g, CX + 26, 102, 16, 6.5, '#9ce868', 0.15);
      // 온화한 숲의 안광
      for (const side of [-1, 1]) {
        const ex = CX + side * 26, ey = 122;
        if (F.eyes === 'closed' || F.eyes === 'arc' || face === 'sad') {
          g.strokeStyle = '#d8ffb0'; g.lineWidth = 4.0;
          g.beginPath(); g.moveTo(ex - 13, ey); qTo(g, ex, F.eyes === 'arc' ? ey - 10 : ey + 4, ex + 13, ey, ex - 13, ey); g.stroke();
        } else if (face === 'empty') {
          fillEll(g, ex, ey, 12, 10, '#16120c');
        } else {
          fillEll(g, ex, ey, 16, 13, rgba('#c8ff8c', 0.42));
          fillEll(g, ex, ey, 12, 9.5, '#d8ffb0');
          fillEll(g, ex, ey, 5.8, 5.8, '#ffffff');
        }
        if (F.tears) fillEll(g, ex, ey + 18, 4.0, 12, '#c8f6ff');
      }
      // 입
      if (face === 'smile' || face === 'happy') {
        g.strokeStyle = '#2e1a0c'; g.lineWidth = 3.2;
        g.beginPath(); g.moveTo(CX - 18, 164); qTo(g, CX, 178, CX + 18, 164, CX - 18, 164); g.stroke();
      } else if (face === 'shock') fillEll(g, CX, 168, 10, 14, '#2e1a0c');
      else fillEll(g, CX, 168, 16, 7, '#341e10');
      if (F.blush) safeAlpha(g, 0.4, () => { fillEll(g, CX - 42, 144, 10, 6, '#ffa0b4'); fillEll(g, CX + 42, 144, 10, 6, '#ffa0b4'); });
      return cv;
    },

    whale(face) { // 누베: 몽환적 적란운 고래 + 무지개 깃발 + 별빛 물줄기
      const F = getFace(face);
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#1a3c6c', '#4c8ecc', '#224878'], glow: '#e8f6ff', rim: '#ffffff', fx: 'star', fxCol: '#fff8dc', orn: 'dawnRing' }, 707, CX, 136);
      // 무지개 깃발 (등지느러미 위)
      strokeLine(g, 104, 86, 104, 32, '#d8b460', 3.0);
      const bands = ['#ff6a7a', '#ffaa5a', '#ffe86a', '#6ae89a', '#6ab8ff', '#b88aff'];
      for (let i = 0; i < bands.length; i++) {
        const y = 34 + i * 5.2;
        fillPoly(g, [[104, y], [148, y + 3], [144, y + 8], [104, y + 5.2]], bands[i]);
      }
      // 별빛 물줄기
      safeAlpha(g, 0.85, () => {
        g.strokeStyle = '#e8faff'; g.lineWidth = 5.0;
        g.beginPath(); g.moveTo(186, 86); qTo(g, 182, 46, 166, 34, 186, 86); g.stroke();
        g.beginPath(); g.moveTo(186, 86); qTo(g, 196, 44, 218, 36, 186, 86); g.stroke();
        drawStar4(g, 164, 32, 7.5, '#fff8dc', 0.95);
        drawStar4(g, 220, 34, 6.5, '#d8f6ff', 0.95);
        drawStar4(g, 192, 22, 5.5, '#ffffff', 0.9);
      });
      // 구름 고래 몸통
      fillEll(g, CX, 150, 108, 72, safeGrad(g, 'l', [CX - 40, 84, CX + 40, 222], [[0, '#f6fcff'], [0.55, '#b6dfff'], [1, '#76aee0']]));
      strokeEll(g, CX, 150, 108, 72, '#4c74a4', 2.0);
      for (const [bx, by, br] of [[38, 96, 24], [218, 92, 22], [58, 202, 26], [198, 200, 28], [CX, 210, 66]]) {
        fillEll(g, bx, by, br, br * 0.62, '#ffffff');
      }
      // 온화한 눈매 (15종 표정)
      if (F.eyes === 'arc' || F.eyes === 'closed') {
        g.strokeStyle = '#1e3054'; g.lineWidth = 4.0;
        g.beginPath(); g.moveTo(74, 140); qTo(g, 88, F.eyes === 'arc' ? 128 : 148, 102, 140, 74, 140); g.stroke();
      } else if (face === 'empty') {
        fillEll(g, 88, 140, 12, 14, '#162038');
      } else {
        fillEll(g, 88 + (F.look || 0) * 3, 140, 13, F.small ? 9 : 15, '#1e3054');
        fillEll(g, 83 + (F.look || 0) * 3, 134, 4.6, 5.2, '#ffffff');
        drawStar4(g, 92 + (F.look || 0) * 3, 146, 3.2, '#dff6ff', 0.8);
      }
      if (F.tears) fillEll(g, 88, 166, 4.5, 14, '#c8f2ff');
      // 미소/입
      g.strokeStyle = '#5a82b4'; g.lineWidth = 3.2;
      if (face === 'sad' || face === 'cry') {
        g.beginPath(); g.moveTo(118, 186); qTo(g, 148, 172, 174, 184, 118, 186); g.stroke();
      } else if (face === 'shock') fillEll(g, 144, 182, 8, 10, '#466a98');
      else {
        g.beginPath(); g.moveTo(116, 178); qTo(g, 148, 190, 178, 172, 116, 178); g.stroke();
      }
      if (F.blush) safeAlpha(g, 0.45, () => fillEll(g, 112, 162, 16, 7.5, '#ffa8c4'));
      return cv;
    },

    armor(face) { // 빈 왕: 비장한 서리 은갑옷
      const F = getFace(face);
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#0e1424', '#223458', '#080c16'], glow: '#8ad8ff', rim: '#dceeff', fx: 'frost', fxCol: '#d8eeff', orn: 'iceCrest' }, 808, CX, 118);
      const M = matTones('#c8d4ea', false);
      const gold = matTones('#e8c860', true);
      // 흉갑 & 견갑
      fillPoly(g, [[20, 258], [38, 194], [92, 176], [164, 176], [218, 194], [236, 258]], safeGrad(g, 'l', [20, 180, 236, 258], [[0, M[3]], [0.5, M[1]], [1, M[0]]]));
      for (const side of [-1, 1]) {
        const px = CX + side * 72, py = 210;
        fillEll(g, px, py, 38, 25, safeGrad(g, 'l', [px - 30, py - 20, px + 30, py + 20], [[0, side < 0 ? M[4] : M[3]], [1, M[0]]]), side * 0.3);
        strokeEll(g, px, py, 38, 25, '#2a3650', 2.0, side * 0.3);
        strokeEll(g, px, py, 32, 19, gold[2], 1.4, side * 0.3);
        drawRivet(g, px + side * 24, py + 4, 2.2, '#ffffff', '#2a3650');
      }
      // 투구
      fillEll(g, CX, 118, 70, 82, safeGrad(g, 'l', [CX - 70, 50, CX + 70, 184], [[0, M[4]], [0.35, M[2]], [0.85, M[1]], [1, M[0]]]));
      strokeEll(g, CX, 118, 70, 82, '#2a344c', 2.4);
      // T자 투구 틈
      g.fillStyle = '#05060c';
      g.fillRect(CX - 54, 110, 108, 22);
      g.fillRect(CX - 10, 128, 20, 48);
      // 시린 창백광 (15종 표정)
      if (face !== 'closed' && face !== 'empty') {
        const glowCol = face === 'angry' ? '#9cf2ff' : face === 'blush' ? '#ffc0dc' : face === 'cold' ? '#d8fbff' : '#82dcff';
        const lx = (F.look || 0) * 6;
        for (const side of [-1, 1]) {
          const ex = CX + side * 30 + lx, ey = 121;
          const ry = face === 'shock' ? 8.2 : face === 'tired' || face === 'hurt' ? 2.6 : face === 'angry' ? 4.2 : 5.5;
          if (face === 'happy' || face === 'smile') {
            g.strokeStyle = '#e8faff'; g.lineWidth = 3.2;
            g.beginPath(); g.moveTo(ex - 9, ey + 2); qTo(g, ex, ey - 7, ex + 9, ey + 2, ex - 9, ey + 2); g.stroke();
          } else {
            fillEll(g, ex, ey, 14, ry + 3, rgba(glowCol, 0.45));
            fillEll(g, ex, ey, 8.2, ry, '#e8faff');
          }
          if (F.tears) fillEll(g, ex, ey + 18, 3.6, 14, '#bceeff');
        }
      }
      // 왕관 필리그리
      g.fillStyle = safeGrad(g, 'l', [CX - 48, 0, CX + 48, 52], [[0, gold[4]], [0.5, gold[2]], [1, gold[0]]]);
      g.beginPath();
      g.moveTo(CX - 48, 48); g.lineTo(CX - 54, 8); g.lineTo(CX - 22, 30); g.lineTo(CX, 2);
      g.lineTo(CX + 22, 30); g.lineTo(CX + 54, 8); g.lineTo(CX + 48, 48); g.closePath();
      g.fill();
      g.strokeStyle = '#684a14'; g.lineWidth = 2.0; g.stroke();
      drawFacetGem(g, CX, 32, 6.2, 7.2, '#64d0ff', gold[3]);
      // 서리 입자
      const rnd = prng(8089);
      for (let i = 0; i < 12; i++) {
        drawStar4(g, 20 + rnd() * 216, 20 + rnd() * 216, 3 + rnd() * 3.5, '#e8f8ff', 0.65);
      }
      return cv;
    },

    shade(face) { // 흑점: 압도적인 진홍 코로나 일식
      const F = getFace(face);
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#07030c', '#2b0a22', '#040106'], glow: '#ff285a', rim: '#ff8ea8', fx: 'smoke', fxCol: '#ff285a', orn: 'eclipse' }, 505, CX, CX);
      // 다층 진홍 코로나 플레어
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r1 = 68, r2 = (i % 2 === 0 ? 116 : 98);
        safeAlpha(g, i % 2 === 0 ? 0.36 : 0.22, () => {
          fillPoly(g, [
            [CX + Math.cos(a - 0.16) * r1, CX + Math.sin(a - 0.16) * r1],
            [CX + Math.cos(a) * r2, CX + Math.sin(a) * r2],
            [CX + Math.cos(a + 0.16) * r1, CX + Math.sin(a + 0.16) * r1],
          ], '#ff2a5a');
        });
      }
      // 다층 칠흑 오라
      for (let i = 0; i < 5; i++) {
        safeAlpha(g, 0.22 + i * 0.18, () => fillEll(g, CX, CX - 2, 102 - i * 16, 98 - i * 15, i === 4 ? '#040208' : '#180822'));
      }
      // 붉은 균열 눈빛 (15종 표정)
      if (face === 'empty') {
        for (const side of [-1, 1]) strokeEll(g, CX + side * 36, 122, 14, 6, '#5a162c', 1.8);
      } else if (face === 'closed') {
        for (const side of [-1, 1]) strokeLine(g, CX + side * 22, 124, CX + side * 50, 124, '#ff3462', 2.4);
      } else {
        const lx = (F.look || 0) * 6;
        const glowCol = face === 'blush' ? '#ff7aa8' : face === 'cold' ? '#ff8ea8' : '#ff285a';
        for (const side of [-1, 1]) {
          const ex = CX + side * 36 + lx, ey = 122;
          const ry = face === 'shock' ? 11 : face === 'tired' || face === 'hurt' ? 4.0 : face === 'angry' || face === 'cold' ? 4.8 : 6.8;
          fillEll(g, ex, ey, 24, ry + 6, rgba(glowCol, 0.38));
          fillEll(g, ex, ey, 15, ry, face === 'blush' ? '#ff6496' : '#ff3462');
          fillEll(g, ex, ey, 7.5, ry * 0.42, '#fff2f6');
          if (face === 'angry') strokeLine(g, ex - side * 18, ey - 10, ex + side * 14, ey - 22, '#ff5a7a', 3.0);
          if (F.tears) fillEll(g, ex, ey + 20, 3.6, 16, '#ff5a7a');
        }
      }
      if (face === 'angry' || face === 'shock' || face === 'smirk' || face === 'smile') {
        g.strokeStyle = '#ff3462'; g.lineWidth = 3.8;
        g.beginPath();
        g.moveTo(CX - 42, 174);
        qTo(g, CX, face === 'smirk' ? 182 : 192, CX + 42, face === 'smirk' ? 166 : 174, CX - 42, 174);
        g.stroke();
      }
      return cv;
    },
  };

  /* 등록 실행 */
  if (typeof P.registerWardrobe === 'function') {
    P.registerWardrobe(wardrobePass);
  }
  if (typeof P.registerBeast === 'function') {
    for (const k of Object.keys(BEASTS)) {
      P.registerBeast(k, BEASTS[k]);
    }
  } else if (P.BEAST) {
    Object.assign(P.BEAST, BEASTS);
  }

  if (typeof P.clearCache === 'function') P.clearCache();
  P._wardrobeReady = true;
})();
