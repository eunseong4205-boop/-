/* 고해상도 대화 초상화: 96×96 픽셀 회화 흉상 (기존 64×64 대비 2.25배 해상도).
   - 다층 머리카락 가닥 + 이중 엔젤링 광택 + 부드러운 역광(림라이트)
   - 정교한 홍채 그라데이션 · 속눈썹 · 이중 캐치라이트 · 12종 감정 표정(+ think/empty/cold 호환)
   - 입체 콧대 · 볼터치 · 턱선 음영 · 옷깃/견갑/보석 브로치/망토 디테일
   - 재질별 색상 틴트 셀 아웃라인(selOutline) + 비인간(BEAST) 8종 전면 96×96 재작성 */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, X = G.gfx;
  const SZ = 96;
  const CX = 48;
  const OUT = '#1c1026';
  const cache = new Map();

  /** 기준색 → 5단계 팔레트 [깊은그늘, 중간그늘, 기본, 하이라이트, 반사광]
      밝은 색일수록 그늘에 보랏빛·남빛을 섞어 탁한 회색을 피한다 */
  const tones = (hex) => {
    const [r, g, b] = U.rgb(hex);
    const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    const deep = lum > 0.68 ? 0.36 : 0.1;
    return [
      U.mix(U.shade(hex, 0.42), '#1a0f26', 0.42 + deep * 0.26),
      U.mix(U.shade(hex, 0.72 - deep * 0.22), '#524274', deep * 0.85),
      hex,
      U.mix(hex, '#fff8ee', 0.28),
      U.mix(hex, '#ffffff', 0.66),
    ];
  };

  /** 재질별 색상 틴트 아웃라인(부드러운 셀 아웃라인) */
  function selOutline(src, baseOut) {
    const w = src.width + 2, h = src.height + 2;
    const c = X.canvas(w, h), g = X.ctx(c);
    g.drawImage(src, 1, 1);
    const img = g.getImageData(0, 0, w, h), d = img.data;
    const a = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3] > 40 ? 1 : 0;
    const [br, bg, bb] = U.rgb(baseOut || OUT);
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (a[i]) continue;
        let mr = 0, mg = 0, mb = 0, minL = 9999, fromBottom = false, fromTop = false;
        for (let k = 0; k < 4; k++) {
          const nx = x + dirs[k][0], ny = y + dirs[k][1];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          if (!a[ni]) continue;
          const r = d[ni * 4], gg = d[ni * 4 + 1], b = d[ni * 4 + 2];
          const lum = r * 0.3 + gg * 0.59 + b * 0.11;
          if (lum < minL) { minL = lum; mr = r; mg = gg; mb = b; }
          if (dirs[k][1] === 1) fromBottom = true;
          if (dirs[k][1] === -1) fromTop = true;
        }
        if (minL > 999) continue;
        const darkMul = fromBottom && !fromTop ? 0.4 : fromTop ? 0.24 : 0.3;
        const mixK = fromBottom && !fromTop ? 0.58 : 0.44;
        d[i * 4] = Math.round(mr * darkMul * mixK + br * (1 - mixK));
        d[i * 4 + 1] = Math.round(mg * darkMul * mixK + bg * (1 - mixK));
        d[i * 4 + 2] = Math.round(mb * darkMul * mixK + bb * (1 - mixK));
        d[i * 4 + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  /** 상단·좌상단 가장자리에 부드러운 역광(림라이트) 부여 */
  function addRimLight(b, rimCol, strength) {
    const w = b.w, h = b.h, d = b.d;
    const [rr, rg, rb] = U.rgb(rimCol || '#eef4ff');
    const a = strength == null ? 0.32 : strength;
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 180;
    const targets = [];
    for (let y = 1; y < h - 6; y++) {
      for (let x = 1; x < w - 1; x++) {
        if (!op(x, y)) continue;
        if (!op(x, y - 1) || (!op(x - 1, y) && x < CX - 4 && y < 74) || (!op(x + 1, y) && x > CX + 10 && y < 56)) {
          targets.push([x, y, !op(x, y - 1) ? a : a * 0.65]);
        }
      }
    }
    for (const [x, y, k] of targets) {
      const i = (y * w + x) * 4;
      d[i] = Math.round(d[i] * (1 - k) + rr * k);
      d[i + 1] = Math.round(d[i + 1] * (1 - k) + rg * k);
      d[i + 2] = Math.round(d[i + 2] * (1 - k) + rb * k);
    }
  }

  /* ───────── 도형 유틸 ───────── */
  function poly(b, pts, col, a) {
    let y0 = 1e9, y1 = -1e9;
    for (const [, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        const yy = y + 0.5;
        if ((ay <= yy && by > yy) || (by <= yy && ay > yy)) xs.push(ax + ((yy - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) b.px(x, y, col, a);
      }
    }
  }
  const inEll = (x, y, cx, cy, rx, ry) => {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
    return dx * dx + dy * dy <= 1;
  };
  function sameCol(b, x, y, hex) {
    if (x < 0 || y < 0 || x >= SZ || y >= SZ) return false;
    const i = (y * SZ + x) * 4;
    if (b.d[i + 3] < 200) return false;
    const [r, g, bb] = U.rgb(hex);
    return b.d[i] === r && b.d[i + 1] === g && b.d[i + 2] === bb;
  }

  /* ───────── 표정 정의 (12종 + 기존 별칭 호환) ───────── */
  const FACES = {
    normal: {},
    smile: { mouth: 'smile', lid: 1 },
    happy: { eyes: 'arc', mouth: 'open', blush: 1 },
    sad: { brow: 'sad', lid: 2, mouth: 'frown' },
    cry: { brow: 'sad', lid: 2, mouth: 'wave', tears: 1 },
    angry: { brow: 'angry', lid: 2, mouth: 'grit', small: 1, anger: 1 },
    shock: { brow: 'up', wide: 1, small: 1, mouth: 'o', sweat: 1 },
    smirk: { lid: 3, mouth: 'smirk', brow: 'one' },
    blush: { blush: 1, mouth: 'small', look: -1 },
    closed: { eyes: 'closed', mouth: 'flat' },
    hurt: { eyes: 'squint', mouth: 'grit', brow: 'sad', sweat: 1 },
    tired: { lid: 4, brow: 'sad', mouth: 'flat', hollow: 0.25, bags: 1, sweat: 1 },
    // 기존 호환 표정
    think: { brow: 'one', look: 1, mouth: 'flat' },
    empty: { hollow: 1, mouth: 'flat', gloom: 1 },
    cold: { lid: 2, mouth: 'flat', hollow: 0.5 },
  };

  /* ───────── 사람 초상화 (96×96) ───────── */
  function human(look, face) {
    const s = Object.assign({
      gender: 'boy', age: 'teen', skin: 'light', hair: 'short', hc: '#5a3a28',
      eye: '#4a7ad8', top: 'tunic', tc: '#3aa84a', trim: '#e8d8a8',
      hat: null, acc: [], eyeShape: 'round',
    }, look || {});
    s.acc = Array.isArray(s.acc) ? s.acc : [];
    const b = X.brush(SZ, SZ);
    const girl = s.gender === 'girl', child = s.age === 'child', old = s.age === 'old';
    const SKC = (G.sprites && G.sprites.SKIN[s.skin]) || s.skin;
    const SK = tones(SKC), H = tones(s.hc), T = tones(s.tc), TR = tones(s.trim || '#e8d8a8'), E = tones(s.eye);
    const oy = child ? 4 : 0;
    const fy = 49 + oy;
    const faceRx = child ? 21.5 : girl ? 21.5 : 22.5;
    const faceRy = 20.5;
    const chinY = (child ? 72.5 : girl ? 75 : 76) + oy;
    const jaw = s.build === 'broad' ? 3 : 0;

    /* 1) 뒷머리 */
    backHair(b, s, H, oy, girl);

    /* 2) 어깨 · 망토 뒤 · 몸통 */
    const shY = 80 + oy;
    const shW = s.build === 'broad' ? 38 : girl ? 31 : 34;
    if (s.cape) {
      const CC = tones(s.cape);
      poly(b, [[CX - shW - 9, 96], [CX - shW - 2, shY + 2], [CX - 14, shY - 3], [CX + 14, shY - 3], [CX + shW + 2, shY + 2], [CX + shW + 9, 96]], CC[1]);
    }
    poly(b, [[CX - shW - 6, 96], [CX - shW, shY + 4], [CX - 12, shY - 2], [CX + 12, shY - 2], [CX + shW, shY + 4], [CX + shW + 6, 96]], T[2]);
    poly(b, [[CX - shW - 6, 96], [CX - shW, shY + 4], [CX - shW + 8, shY + 1], [CX - shW + 4, 96]], T[3]);
    poly(b, [[CX + shW + 6, 96], [CX + shW, shY + 4], [CX + shW - 7, shY + 2], [CX + shW - 3, 96]], T[1]);

    /* 3) 목 · 쇄골 그림자 */
    b.rect(CX - 7, 68 + oy, 15, shY - 66 - oy + 4, SK[2]);
    // 턱 아래 부드러운 드리운 그림자
    poly(b, [[CX - 8, 69 + oy], [CX + 8, 69 + oy], [CX + 7, 76 + oy], [CX, 79 + oy], [CX - 7, 76 + oy]], SK[1]);
    b.vline(CX + 6, 70 + oy, shY + 1, SK[1]);
    b.vline(CX - 6, 73 + oy, shY, SK[3]);

    /* 4) 옷깃 · 갑옷 · 견갑 · 보석 브로치 · 망토 앞 */
    clothes(b, s, T, TR, SK, CX, shY, shW);

    /* 5) 얼굴 형태 + 입체 턱선 음영 */
    const FS = { round: [8.4, 3.2], oval: [6.3, 2.8], slim: [4.9, 2.45] }[s.faceShape || (child ? 'round' : 'oval')] || [6.3, 2.8];
    const halfAt = (y) => {
      const k = Math.max(0, (y - fy) / (chinY - fy));
      let h = FS[0] + (faceRx + jaw - FS[0]) * (1 - Math.pow(k, FS[1]));
      if (y >= chinY - 1) h -= 1.8;
      return h;
    };
    const faceIn = (x, y) => y >= 27 + oy && y <= chinY && (inEll(x, y, CX, fy, faceRx + jaw * 0.5, faceRy) || (y > fy && Math.abs(x + 0.5 - CX) <= halfAt(y)));

    for (let y = 27 + oy; y <= chinY; y++) {
      for (let x = 18; x < 78; x++) {
        if (!faceIn(x, y)) continue;
        // 왼쪽 위에서 들어오는 부드러운 광원 + 오른쪽 볼/턱선 은은한 입체 음영
        const nx = (x - CX) / (faceRx + jaw * 0.5);
        const ny = (y - fy) / faceRy;
        let c = SK[2];
        if (nx > 0.58 && ny > -0.1) c = SK[1];
        else if (nx > 0.42 && ny > 0.55) c = SK[1];
        else if (nx < -0.25 && ny > 0.05 && ny < 0.52 && (nx * nx + (ny - 0.25) * (ny - 0.25)) < 0.35) c = SK[3];
        b.px(x, y, c);
      }
    }

    // 턱선 외곽(부드러운 딥 스킨 라인)
    const edge = U.mix(SK[0], SK[1], 0.32);
    const edges = [];
    for (let y = fy + 2; y <= chinY; y++) {
      for (let x = 18; x < 78; x++) {
        if (faceIn(x, y) && (!faceIn(x - 1, y) || !faceIn(x + 1, y) || !faceIn(x, y + 1))) edges.push([x, y]);
      }
    }
    for (const [x, y] of edges) b.px(x, y, edge);

    // 귀
    if (s.ears !== 'elf') {
      b.ellipse(CX - faceRx - 0.8, fy + 3, 3.0, 4.8, SK[2]);
      b.ellipse(CX - faceRx - 0.8, fy + 3, 1.5, 2.8, SK[1]);
      b.ellipse(CX + faceRx + 0.8, fy + 3, 3.0, 4.8, SK[1]);
      b.ellipse(CX + faceRx + 0.8, fy + 3, 1.3, 2.6, SK[0]);
    } else {
      poly(b, [[CX - faceRx + 2, fy - 2], [CX - faceRx - 14, fy - 8], [CX - faceRx + 2, fy + 7]], SK[2]);
      poly(b, [[CX + faceRx - 2, fy - 2], [CX + faceRx + 14, fy - 8], [CX + faceRx - 2, fy + 7]], SK[1]);
      b.line(CX - faceRx - 10, fy - 5, CX - faceRx + 1, fy + 2, SK[1]);
      b.line(CX + faceRx + 10, fy - 5, CX + faceRx - 1, fy + 2, SK[0]);
    }

    /* 6) 표정 */
    const F = s.blind
      ? Object.assign({}, FACES[face] || FACES.normal, { eyes: 'closed', look: 0 })
      : (FACES[face] || FACES.normal);
    const ey = (girl ? 49 : 50) + oy + (child ? 2 : 0);
    const eyeW = 12;
    const eyeH = (girl ? 14 : 11) + (child ? 1 : 0) + (s.eyeBig ? 1 : 0) - (s.eyeShape === 'narrow' ? 3 : 0);

    // 볼터치 (부드러운 2단 그라데이션)
    if (F.blush || s.blush || (girl && face !== 'angry' && face !== 'shock' && face !== 'empty' && face !== 'tired')) {
      blush(b, CX, ey + eyeH + 1, F.blush ? 1 : 0.48);
    }

    // 다크서클 (피곤함 표정)
    if (F.bags) {
      for (const bx of [CX - 17, CX + 6]) {
        b.hline(bx, bx + 10, ey + eyeH + 2, U.mix(SK[1], '#5a4a7a', 0.45));
        b.hline(bx + 1, bx + 9, ey + eyeH + 3, U.mix(SK[1], '#5a4a7a', 0.25));
      }
    }

    // 눈
    eye(b, CX - 18 + (child ? 1 : 0), ey, eyeW, eyeH, E, s, F, false, girl);
    eye(b, CX + 6 - (child ? 1 : 0), ey, eyeW, eyeH, E, s, F, true, girl);

    // 입체 콧대 · 코끝 하이라이트 & 그림자
    const ny0 = ey + eyeH - 2;
    b.vline(CX - 1, ny0, ny0 + 5, SK[3], 0.72);
    b.px(CX + 1, ny0 + 5, SK[1]);
    b.px(CX + 1, ny0 + 6, SK[0]);
    b.px(CX, ny0 + 6, SK[1]);
    if (!girl && !child) { b.px(CX - 1, ny0 + 6, SK[1]); b.px(CX + 1, ny0 + 4, SK[1]); }
    else b.px(CX, ny0 + 4, '#ffffff', 0.35);

    // 입
    mouth(b, CX, 69 + oy - (child ? 1 : 0), F, SK, girl);

    // 주근깨 · 점
    if (s.freckles) {
      for (const [dx, dy] of [[-18, 1], [-14, 2], [-11, 0], [11, 0], [14, 2], [18, 1]]) {
        b.px(CX + dx, ey + eyeH + 3 + dy, U.mix(SK[1], '#8a4a2a', 0.4));
        b.px(CX + dx + 1, ey + eyeH + 3 + dy, U.mix(SK[1], '#8a4a2a', 0.25));
      }
    }
    if (s.mole) {
      const [mx, my] = s.mole === 2 ? [CX + 9, 72 + oy] : [CX + 16, ey + eyeH + 2];
      b.px(mx, my, U.mix(SK[0], OUT, 0.45));
      b.px(mx + 1, my, U.mix(SK[0], OUT, 0.35));
    }

    // 흉터 · 노년 주름 · 수염 · 복면 · 로봇 이음선
    if (s.scar) {
      b.line(CX + 10, ey + eyeH + 1, CX + 17, ey + eyeH + 9, '#b85058');
      b.line(CX + 9, ey + eyeH + 1, CX + 16, ey + eyeH + 9, '#f2a8aa', 0.55);
    }
    if (old) {
      b.line(CX - 17, ey + eyeH + 1, CX - 13, ey + eyeH + 3, SK[1]);
      b.line(CX + 13, ey + eyeH + 3, CX + 17, ey + eyeH + 1, SK[1]);
      b.hline(CX - 5, CX - 2, ey + eyeH + 9, SK[1]);
      b.hline(CX + 2, CX + 5, ey + eyeH + 9, SK[1]);
      b.hline(CX - 6, CX + 6, 36 + oy, SK[1], 0.45);
    }
    if (s.beard) {
      const bc = tones(s.beard), my = 69 + oy - (child ? 1 : 0), hc = halfAt(chinY);
      for (let y = fy + 2; y <= chinY + 5; y++) {
        for (let x = 16; x < 80; x++) {
          const dx = Math.abs(x + 0.5 - CX);
          if (!(faceIn(x, y) || (y > chinY && dx <= hc + 1 - (y - chinY) * 1.4))) continue;
          const st0 = ey + eyeH + 2;
          const top = dx > 16 ? st0 : dx > 9 ? st0 + (16 - dx) * (my - 5 - st0) / 7 : my - 5;
          if (y < top) continue;
          if (dx <= 5.4 && y >= my && y <= my + 3) continue;
          let c = x > CX + 9 ? bc[1] : bc[2];
          if (y >= chinY + 1 || (dx > 16 && !faceIn(x + (x < CX ? -1 : 1), y))) c = bc[1];
          if ((x * 3 + y * 5) % 13 === 0 && c === bc[2]) c = bc[3];
          if ((x * 7 + y * 3) % 17 === 0 && c === bc[2]) c = bc[1];
          b.px(x, y, c);
        }
      }
      b.hline(CX - 4, CX + 4, my - 1, bc[0]);
    }
    if (s.mask) {
      const mc = tones(typeof s.mask === 'string' ? s.mask : (s.hatC || '#3a3048'));
      poly(b, [[CX - faceRx - 1, ey + eyeH + 2], [CX + faceRx + 1, ey + eyeH + 2], [CX + faceRx - 3, chinY], [CX, chinY + 3], [CX - faceRx + 3, chinY]], mc[2]);
      b.hline(CX - faceRx, CX + faceRx, ey + eyeH + 2, mc[3]);
      b.hline(CX - faceRx, CX + faceRx, ey + eyeH + 3, mc[4], 0.45);
      b.line(CX - 7, ey + eyeH + 7, CX + 9, ey + eyeH + 14, mc[1]);
    }
    if (s.robot) {
      b.line(CX - 18, fy + 9, CX - 13, fy + 14, '#7d8ea8');
      b.line(CX + 18, fy + 9, CX + 13, fy + 14, '#7d8ea8');
      b.rect(CX - 23, fy, 4, 8, '#a0b0c8');
      b.rect(CX + 20, fy, 4, 8, '#7888a4');
      b.px(CX - 22, fy + 1, '#e8f4ff');
      b.px(CX + 21, fy + 2, '#ffb86a');
    }

    /* 7) 앞머리 + 이중 엔젤링 + 눈썹 */
    frontHair(b, s, H, SK, oy, girl, CX);
    brows(b, CX, ey - 5, F, H, girl, s);

    /* 8) 동물 귀 · 모자 · 안경 · 장신구 */
    if (s.ears === 'cat' || s.ears === 'fox') animalEars(b, s, H, oy);
    hat(b, s, CX, oy, H);
    if (s.glasses) glasses(b, CX, ey, eyeH);
    accs(b, s, CX, oy, fy, shY, H);

    /* 9) 감정 기호 (땀 · 화남 · 먹구름) */
    if (F.sweat) {
      b.ellipse(CX + 23, ey - 3, 2.2, 3.6, '#b8e8ff');
      b.px(CX + 22, ey - 5, '#ffffff');
      b.px(CX + 24, ey - 1, '#68b4e8');
    }
    if (F.anger) {
      const ax = CX + 20, ay = 22 + oy;
      b.px(ax, ay, '#ff4a5a'); b.px(ax + 1, ay + 1, '#ff4a5a'); b.px(ax + 4, ay, '#ff4a5a');
      b.px(ax + 3, ay + 1, '#ff4a5a'); b.px(ax + 2, ay + 2, '#ff6a78');
      b.px(ax, ay + 4, '#ff4a5a'); b.px(ax + 1, ay + 3, '#ff4a5a');
      b.px(ax + 4, ay + 4, '#ff4a5a'); b.px(ax + 3, ay + 3, '#ff4a5a');
    }
    if (F.gloom) {
      for (let x = CX - 18; x <= CX + 18; x += 4) {
        b.vline(x, 27 + oy, 37 + oy + (x % 3), '#281e52', 0.72);
      }
    }

    X.fillHoles(b, 120);
    addRimLight(b, s.cape ? U.mix(s.cape, '#ffffff', 0.65) : '#eef4ff', 0.22);
    return selOutline(b.put(), OUT);
  }

  /* ───────── 정교한 눈 (96×96, 이중 캐치라이트 · 속눈썹 · 깊은 홍채) ───────── */
  function eye(b, x, y, w, h, E, s, F, right, girl) {
    const lash = U.mix(OUT, '#28182e', 0.3);
    if (F.eyes === 'arc') {
      for (let i = 0; i < w; i++) {
        const dy = Math.round(Math.abs(i - (w - 1) / 2) * 0.72);
        b.px(x + i, y + 4 + dy, lash);
        b.px(x + i, y + 3 + dy, lash);
        if (girl && i > 0 && i < w - 1) b.px(x + i, y + 2 + dy, lash);
      }
      return;
    }
    if (F.eyes === 'closed') {
      for (let i = 0; i < w; i++) {
        const dy = Math.round(Math.abs(i - (w - 1) / 2) * 0.36);
        const yy = y + h - 4 - dy;
        b.px(x + i, yy, lash);
        b.px(x + i, yy + 1, lash);
        if (girl && i > 1 && i < w - 2) b.px(x + i, yy + 2, U.mix(E[0], lash, 0.55));
      }
      if (girl) {
        const ox = right ? x + w : x - 1;
        b.px(ox, y + h - 5, lash); b.px(ox + (right ? 1 : -1), y + h - 6, lash);
      }
      return;
    }
    if (F.eyes === 'squint') {
      for (let i = 0; i < w; i++) {
        const k = right ? i : w - 1 - i;
        b.px(x + i, y + 3 + Math.round(k * 0.48), lash);
        b.px(x + i, y + 4 + Math.round(k * 0.48), lash);
        b.px(x + i, y + 9 - Math.round(k * 0.46), lash);
      }
      return;
    }

    const sharp = s.eyeShape === 'sharp' || s.eyeShape === 'cat';
    const sleepy = s.eyeShape === 'sleepy', droopy = s.eyeShape === 'droopy', cat = s.eyeShape === 'cat';
    let lid = (F.lid || 0) + (sleepy ? 3 : 0);
    if (F.wide) lid = -1;
    const top = y + Math.max(0, lid), bot = y + h - 1;

    const inEye = (xx, yy) => {
      if (yy < top || yy > bot) return false;
      const i = xx - x;
      if (i < 0 || i >= w) return false;
      const inner = right ? i : w - 1 - i;
      if (yy === bot && (i === 0 || i === w - 1)) return false;
      if (yy === bot - 1 && inner === 0 && girl) return false;
      if (sharp && yy === top && inner < 3) return false;
      if (droopy && yy === top && inner > w - 4) return false;
      if (cat && yy === bot && inner > w - 4) return false;
      return true;
    };

    // 흰자 + 윗눈꺼풀 안쪽 드리운 그림자
    for (let yy = top; yy <= bot; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        if (!inEye(xx, yy)) continue;
        b.px(xx, yy, yy <= top + 1 ? '#dce0ee' : '#fcfaff');
      }
    }

    // 다층 홍채 그라데이션
    const icx = x + w / 2 + (F.look ? F.look * 1.8 : 0) + (right ? -0.5 : 0.5);
    const icy = y + h / 2 + 0.5;
    const irx = F.small ? 3.1 : girl ? 5.0 : 4.3;
    const iry = F.small ? 3.9 : girl ? 6.8 : 5.4;
    for (let yy = top; yy <= bot; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        if (!inEye(xx, yy) || !inEll(xx, yy, icx, icy, irx, iry)) continue;
        const dx = (xx + 0.5 - icx) / irx;
        const dy = (yy + 0.5 - icy) / iry;
        const r2 = dx * dx + dy * dy;
        const k = (yy + 0.5 - (icy - iry)) / (iry * 2);
        let col = k < 0.25 ? U.mix(E[0], OUT, 0.4) : k < 0.46 ? E[1] : k < 0.74 ? E[2] : E[3];
        if (k > 0.65 && r2 < 0.78) col = E[3];
        if (k > 0.82 && Math.abs(dx) < 0.68) col = E[4];
        if (r2 > 0.82 && k < 0.78) col = E[0]; // 홍채 테두리 링
        b.px(xx, yy, F.hollow ? U.mix(col, '#262040', F.hollow) : col);
      }
    }

    if (!F.hollow || F.hollow < 0.8) {
      // 동공 (부드러운 세로 타원)
      const px0 = Math.round(icx - 0.5), py0 = Math.round(icy - 0.5);
      b.ellipse(px0 + 0.2, py0 + 0.2, girl ? 1.8 : 1.4, girl ? 2.4 : 1.9, U.mix(E[0], OUT, 0.65));
      b.px(px0, py0, OUT);
      // 큰 반짝이 (좌상단)
      const hx = Math.floor(icx - irx + (girl ? 1.6 : 1.2));
      const hy = Math.floor(icy - iry + 1.8);
      b.rect(hx, hy, girl ? 3 : 2, 2, '#ffffff');
      if (girl) b.px(hx, hy + 2, '#fff8f2');
      // 작은 보조 캐치라이트 (우하단)
      const h2x = Math.floor(icx + irx - 2.0);
      const h2y = Math.floor(icy + iry - 2.8);
      b.px(h2x, h2y, '#ffffff');
      b.px(h2x + 1, h2y, '#e8f6ff');
    }

    // 윗눈꺼풀 · 속눈썹
    for (let xx = x - 1; xx <= x + w; xx++) {
      const i = xx - x, inner = right ? i : w - 1 - i;
      let yy = top - 1;
      if (sharp && inner < 3) yy += 1;
      if (droopy && inner > w - 4) yy += 1;
      if (F.brow === 'angry' && inner < 3) yy += 1;
      if (F.brow === 'sad' && inner > w - 4) yy += 1;
      if ((xx === x - 1 && right) || (xx === x + w && !right)) continue;
      b.px(xx, yy, lash);
      b.px(xx, yy + 1, i >= 0 && i < w ? (girl ? lash : U.mix(lash, E[0], 0.35)) : lash);
      if (girl && i > 0 && i < w - 1) b.px(xx, yy - 1, U.mix(lash, '#4a3852', 0.4));
    }
    if (cat) {
      const ox = right ? x + w : x - 1, d = right ? 1 : -1;
      b.px(ox, top - 1, lash); b.px(ox + d, top - 2, lash); b.px(ox + d * 2, top - 3, lash); b.px(ox + d * 2, top - 4, lash);
    }
    if (girl) {
      const ox = right ? x + w : x - 1, d = right ? 1 : -1;
      b.px(ox, top - 2, lash); b.px(ox + d, top - 3, lash); b.px(ox + d, top - 4, lash);
      b.px(ox, top + (droopy ? 1 : 0), lash);
    }

    // 아랫눈꺼풀
    const lo = U.mix(E[0], lash, 0.38);
    for (let i = 0; i < 4; i++) {
      b.px(right ? x + w - 1 - i : x + i, bot + 1, i < 2 ? lo : U.mix(lo, '#ffffff', 0.42));
    }

    // 눈물
    if (F.tears) {
      const tx = right ? x + 2 : x + w - 3;
      b.hline(tx - 1, tx + 2, bot, '#c8f0ff');
      for (let k = 0; k < 12; k++) {
        const dx = k > 5 ? (right ? -1 : 1) : 0;
        b.px(tx + dx, bot + 1 + k, k % 3 === 0 ? '#ffffff' : '#8ad8ff');
        if (k > 8) b.px(tx + dx + 1, bot + 1 + k, '#68b8f0');
      }
    }
  }

  function brows(b, cx, y, F, H, girl, s) {
    const col = H[0];
    const len = girl ? 9 : 11;
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? cx - 18 : cx + 7 - (girl ? 0 : 1);
      for (let i = 0; i < len; i++) {
        const inner = side < 0 ? i >= len - 3 : i <= 2;
        const outer = side < 0 ? i <= 2 : i >= len - 3;
        let yy = y;
        if (F.brow === 'angry' && inner) yy += 3; else if (F.brow === 'angry' && !outer) yy += 1;
        if (F.brow === 'sad' && inner) yy -= 2; else if (F.brow === 'sad' && outer) yy += 2;
        if (F.brow === 'up') yy -= 3;
        if (F.brow === 'one' && side > 0) yy -= 3;
        if (!F.brow && outer) yy += girl ? 1 : 0;
        if (s.eyeShape === 'sharp' && !F.brow && inner) yy += 1;
        b.px(x0 + i, yy, col);
        if (!girl) b.px(x0 + i, yy - 1, col, 0.65);
        else if (i > 1 && i < len - 2) b.px(x0 + i, yy - 1, col, 0.32);
      }
    }
  }

  function mouth(b, cx, y, F, SK, girl) {
    const dark = '#642436', lip = U.mix(SK[1], '#e67286', 0.44);
    switch (F.mouth) {
      case 'smile':
        b.px(cx - 4, y - 1, dark); b.px(cx - 3, y, dark); b.hline(cx - 2, cx + 2, y + 1, dark);
        b.px(cx + 3, y, dark); b.px(cx + 4, y - 1, dark);
        if (girl) b.hline(cx - 1, cx + 1, y + 2, lip, 0.5);
        break;
      case 'open':
        b.hline(cx - 4, cx + 4, y - 2, dark);
        b.rect(cx - 4, y - 1, 9, 4, '#882438');
        b.hline(cx - 3, cx + 3, y + 3, dark);
        b.hline(cx - 3, cx + 3, y + 1, '#ff889c');
        b.hline(cx - 2, cx + 2, y - 1, '#fff6f6');
        break;
      case 'frown':
        b.px(cx - 4, y + 2, dark); b.px(cx - 3, y + 1, dark); b.hline(cx - 2, cx + 2, y, dark);
        b.px(cx + 3, y + 1, dark); b.px(cx + 4, y + 2, dark);
        break;
      case 'wave':
        for (let i = -4; i <= 4; i++) b.px(cx + i, y + (i & 1 ? -1 : 1), dark);
        break;
      case 'grit':
        b.rect(cx - 5, y - 2, 11, 5, dark);
        b.hline(cx - 4, cx + 4, y, '#ffffff');
        b.hline(cx - 4, cx + 4, y + 1, '#f0e8ee');
        break;
      case 'o':
        b.ellipse(cx, y + 1, 2.8, 3.3, '#64182a');
        b.ellipse(cx, y + 2, 1.8, 1.4, '#ff889c');
        break;
      case 'flat':
        b.hline(cx - 3, cx + 3, y, dark);
        break;
      case 'smirk':
        b.hline(cx - 2, cx + 1, y, dark); b.px(cx + 2, y - 1, dark); b.px(cx + 4, y - 2, dark); b.px(cx + 3, y - 1, dark);
        break;
      case 'small':
        b.hline(cx - 1, cx + 1, y, dark);
        break;
      default:
        b.hline(cx - 2, cx + 2, y, girl ? lip : dark);
        if (girl) { b.px(cx + 3, y - 1, lip); b.hline(cx - 1, cx + 1, y + 1, lip, 0.35); }
        break;
    }
  }

  function blush(b, cx, y, k) {
    for (const x0 of [cx - 20, cx + 9]) {
      b.ellipse(x0 + 5.5, y + 1.5, 6.2, 2.6, '#ff869e', 0.28 * k + 0.08);
      if (k >= 1) {
        for (let i = 0; i < 3; i++) b.line(x0 + 2 + i * 3, y + 2, x0 + 3 + i * 3, y, '#ff5c82', 0.72);
      }
    }
  }

  /* ───────── 뒷머리 (다층 · 자연스러운 흐름) ───────── */
  function backHair(b, s, H, oy, girl) {
    const st = s.hair;
    const fill = (pts, c) => poly(b, pts, c || H[1]);
    switch (st) {
      case 'long':
        fill([[21, 33 + oy], [15, 60], [13, 95], [83, 95], [81, 60], [75, 33 + oy]]);
        fill([[24, 46], [19, 94], [27, 94]], H[0]);
        fill([[72, 46], [77, 94], [69, 94]], H[0]);
        fill([[29, 52], [26, 94], [30, 94]], H[2], 0.5);
        break;
      case 'wavy':
        for (let y = 33 + oy; y < 96; y++) {
          const w = 30 + Math.sin(y / 4.6) * 3.8 + (y > 60 ? 4.5 : 0);
          b.hline(Math.round(CX - w), Math.round(CX + w), y, y % 9 < 3 ? H[0] : H[1]);
        }
        break;
      case 'hime':
        fill([[21, 33 + oy], [18, 90], [78, 90], [75, 33 + oy]]);
        b.hline(18, 77, 90, H[0]); b.hline(18, 77, 89, H[0]);
        break;
      case 'bob':
        fill([[19, 36 + oy], [18, 62 + oy], [21, 69 + oy], [27, 72 + oy], [69, 72 + oy], [75, 69 + oy], [78, 62 + oy], [77, 36 + oy]]);
        break;
      case 'pony':
        fill([[68, 24 + oy], [84, 33 + oy], [87, 66], [78, 84], [73, 60]]);
        fill([[73, 33 + oy], [82, 46], [80, 72], [75, 54]], H[2]);
        b.line(74, 36 + oy, 81, 56, H[3]);
        break;
      case 'twin':
        fill([[18, 27 + oy], [6, 45], [5, 76], [12, 90], [18, 66], [24, 42]]);
        fill([[78, 27 + oy], [90, 45], [91, 76], [84, 90], [78, 66], [72, 42]]);
        fill([[15, 39], [9, 66], [14, 78], [17, 57]], H[2]);
        fill([[81, 39], [87, 66], [82, 78], [79, 57]], H[2]);
        break;
      case 'braid':
        fill([[22, 33 + oy], [19, 73], [77, 73], [74, 33 + oy]]);
        break;
      case 'bun':
        b.ellipse(CX, 16 + oy, 10.5, 9, H[1]);
        b.ellipse(CX - 1, 15 + oy, 7.5, 6, H[2]);
        b.hline(41, 52, 12 + oy, H[3]);
        break;
      case 'messy': case 'spiky':
        if (girl) fill([[22, 33 + oy], [19, 75], [77, 75], [74, 33 + oy]]);
        break;
      case 'shaggy': {
        const by = girl ? 78 : 70;
        fill([[22, 36 + oy], [19, by - 10], [21, by - 3], [27, by], [34, by - 4], [40, by], [56, by], [62, by - 4], [69, by], [75, by - 3], [77, by - 10], [74, 36 + oy]]);
        break;
      }
      case 'curly':
        if (girl) for (let y = 36 + oy; y < 75; y++) {
          const w = 28 + Math.round(Math.sin(y * 0.6) * 2.2) + (y > 52 ? 3 : 0);
          b.hline(CX - w, CX + w, y, H[1]);
        }
        break;
      default:
        if (girl && !['short', 'buzz', 'slick', 'bald'].includes(st)) {
          fill([[22, 33 + oy], [21, 66], [75, 66], [74, 33 + oy]]);
        }
        break;
    }
  }

  /* ───────── 앞머리 · 가닥 · 이중 엔젤링 광택 ───────── */
  function frontHair(b, s, H, SK, oy, girl, cx) {
    const st = s.hair;
    if (st === 'bald') {
      const sy = 42 + oy, rx = 24.3, ry = 22.2, fyy = 49 + oy;
      for (let y = Math.floor(sy - ry); y <= fyy; y++) {
        for (let x = 12; x < 84; x++) {
          if (!inEll(x, y, cx, sy, rx, ry)) continue;
          const dx = Math.abs(x + 0.5 - cx), band = dx > 17.2 && y > sy - 7.5;
          if (y >= 27 + oy && b.get(x, y) && !band) continue;
          let c = x > cx + 13 ? SK[1] : SK[2];
          if (band) c = x > cx ? (dx > 21.6 ? H[0] : H[1]) : (dx > 21.6 ? H[1] : H[2]);
          b.px(x, y, c);
        }
      }
      b.ellipse(cx - 7, sy - ry + 8.5, 6, 3, SK[3]);
      b.hline(cx - 9, cx - 5, Math.round(sy - ry + 6.5), SK[4]);
      return;
    }

    const capCy = 40.5 + oy, capRx = 26.2, capRy = st === 'buzz' ? 24 : 25.5;
    const topY = capCy - capRy;
    const base = 28.5 + oy;
    const C = [];
    const clump = (x0, tx, ty, w) => C.push({ x0: x0 * 1.5, tx: tx * 1.5, ty: ty * 1.5 + oy, w: w * 1.48 });
    let side = girl ? 46 : 38, sideW = girl ? 4.2 : 3.6;

    switch (st) {
      case 'spiky': clump(17, 15, 34, 5); clump(22, 21, 32, 5); clump(27, 27, 34, 5); clump(32, 33, 31, 5); clump(37, 38, 34, 5); clump(42, 44, 32, 5); clump(47, 49, 34, 4); side = 40; break;
      case 'messy': clump(18, 16, 33, 5); clump(23, 22, 31, 5); clump(28, 29, 33, 5); clump(33, 32, 30, 4); clump(37, 39, 33, 5); clump(42, 44, 31, 5); clump(46, 48, 34, 4); side = girl ? 46 : 40; break;
      case 'short': case 'neat': clump(18, 17, 30, 5); clump(23, 23, 31, 5); clump(28, 28, 30, 5); clump(33, 33, 31, 5); clump(38, 38, 30, 5); clump(43, 44, 31, 5); clump(47, 48, 30, 4); side = girl ? 44 : 37; break;
      case 'parted': clump(30, 22, 31, 5); clump(26, 19, 33, 5); clump(22, 17, 35, 4.6); clump(34, 42, 31, 5); clump(38, 45, 33, 5); clump(42, 47, 35, 4.6); side = girl ? 48 : 41; sideW = 4.2; break;
      case 'curly': for (let x = 17; x <= 47; x += 4) clump(x, x + (((x >> 2) & 1) ? 1.5 : -1.5), 28 + ((x >> 2) & 1) * 2, 4.4); side = girl ? 46 : 40; sideW = 4.6; break;
      case 'shaggy': clump(17, 14, 36, 5); clump(22, 20, 34, 5); clump(27, 27, 32, 5); clump(32, 31, 34, 5); clump(37, 38, 32, 5); clump(42, 44, 34, 5); clump(47, 50, 36, 4.6); side = girl ? 50 : 46; sideW = 4.4; break;
      case 'swept': clump(18, 17, 30, 5); clump(23, 26, 34, 6); clump(28, 33, 36, 6); clump(33, 40, 37, 5.6); clump(38, 45, 35, 5.2); clump(43, 48, 33, 5); side = girl ? 48 : 41; break;
      case 'side': clump(18, 16, 35, 6); clump(23, 22, 34, 6); clump(28, 28, 33, 6); clump(33, 35, 30, 5); clump(38, 41, 28, 5); clump(43, 46, 27, 5); side = girl ? 44 : 39; break;
      case 'long': case 'wavy': case 'braid': case 'pony': clump(18, 17, 32, 5); clump(22, 22, 33, 5); clump(26, 27, 31, 4); clump(30, 30, 26, 3); clump(34, 34, 26, 3); clump(38, 37, 31, 4); clump(42, 42, 33, 5); clump(46, 47, 32, 5); side = st === 'pony' ? 42 : 52; sideW = 4.6; break;
      case 'hime': for (let x = 17; x <= 47; x += 3) clump(x, x, 31, 3.6); side = 50; sideW = 5.2; break;
      case 'bob': clump(17, 17, 32, 5); clump(22, 22, 32, 5); clump(27, 27, 31, 5); clump(32, 32, 31, 5); clump(37, 37, 31, 5); clump(42, 42, 32, 5); clump(47, 47, 32, 5); side = 48; sideW = 5; break;
      case 'twin': case 'bun': clump(18, 17, 32, 5); clump(23, 23, 33, 5); clump(28, 28, 31, 4); clump(32, 32, 27, 3); clump(36, 36, 31, 4); clump(41, 41, 33, 5); clump(46, 47, 32, 5); side = st === 'twin' || girl ? 45 : 40; break;
      case 'slick': side = 32; sideW = 3.8; break;
      case 'buzz': side = 30; sideW = 2; break;
      default: clump(18, 17, 30, 5); clump(24, 24, 31, 5); clump(30, 30, 30, 5); clump(36, 36, 31, 5); clump(42, 42, 30, 5); clump(47, 48, 30, 4); break;
    }

    if (st !== 'buzz') {
      C.push({ x0: 24, tx: 22.5 - (girl ? 1.5 : 0), ty: side * 1.5 + oy, w: sideW * 1.48, side: true });
      C.push({ x0: 72, tx: 73.5 + (girl ? 1.5 : 0), ty: side * 1.5 + oy, w: sideW * 1.48, side: true });
    }

    const owner = new Int16Array(SZ * SZ).fill(-1), u = new Float32Array(SZ * SZ);
    C.forEach((c, i) => {
      const y0 = c.side ? capCy - 9 : base;
      for (let y = Math.floor(y0); y <= Math.ceil(c.ty); y++) {
        if (y < 0 || y >= SZ) continue;
        const k = (y - y0) / Math.max(1, c.ty - y0);
        const xc = U.lerp(c.x0, c.tx, k * k);
        const half = (c.side ? c.w : c.w * 1.18) * (1 - Math.pow(k, c.side ? 1.8 : 2.7)) + 0.9;
        for (let x = Math.floor(xc - half); x <= Math.ceil(xc + half); x++) {
          if (x < 0 || x >= SZ) continue;
          if (!c.side && y < capCy && !inEll(x, y, cx, capCy, capRx + 1.8, capRy + 1.8)) continue;
          const d = (x + 0.5 - xc) / half;
          if (Math.abs(d) > 1) continue;
          const j = y * SZ + x;
          if (owner[j] < 0 || Math.abs(d) < Math.abs(u[j])) { owner[j] = i; u[j] = d; }
        }
      }
    });

    for (let y = 3; y < 93; y++) {
      for (let x = 9; x < 87; x++) {
        const j = y * SZ + x;
        const sl = st === 'slick' || st === 'buzz';
        const inCap = inEll(x, y, cx, capCy, capRx, capRy) && (y < base + 1.5 + (sl && Math.abs(x + 0.5 - cx) > 10.5 ? 3 : 0) || x < (sl ? 30 : 25.5) || x > (sl ? 64.5 : 70.5));
        const inStr = owner[j] >= 0;
        if (!inCap && !inStr) continue;
        let col = H[2];
        if (inStr) {
          const d = u[j], c = C[owner[j]];
          const k = (y - base) / Math.max(1, c.ty - base);
          col = d < -0.42 ? H[3] : d > 0.5 ? H[1] : H[2];
          if (k > 0.8 || (c.side && y > c.ty - 5)) col = H[1];
          if (Math.abs(d) > 0.84 && k > 0.18 && !c.side) col = H[0];
          // 가닥 속 섬세한 결 광택
          if (Math.abs(d + 0.18) < 0.14 && k > 0.2 && k < 0.52) col = H[4];
        } else {
          const lx = (x - (cx - 12)) / capRx, ly = (y - (topY + 7.5)) / capRy;
          const l = lx * lx + ly * ly;
          col = l < 0.17 ? H[3] : x > cx + 13 ? H[1] : H[2];
          if (st === 'slick' && y > topY + 4 && (x < cx ? (x + y) % 8 === 0 : (x - y + 96) % 8 === 0)) col = col === H[3] ? H[2] : H[1];
          if (st === 'buzz' && (x * 3 + y * 5) % 9 === 0 && col !== H[3]) col = H[1];
        }
        b.px(x, y, col);
      }
    }

    if (st === 'slick' || st === 'buzz') {
      for (let x = 18; x < 78; x++) {
        let y = 6;
        while (y < 60 && !b.get(x, y)) y++;
        while (y < 60 && b.get(x, y) && !sameCol(b, x, y, SK[2])) y++;
        for (let k = 0; y < 60 && k < 11 && !b.get(x, y); k++, y++) b.px(x, y, k === 0 ? H[2] : H[1]);
      }
    }

    if (st === 'curly') {
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * (1.06 + i * 0.098);
        const bx = cx + Math.cos(a) * (capRx + 0.8), by = capCy + Math.sin(a) * (capRy + 0.8);
        b.ellipse(bx, by, 3.8, 3.8, i % 2 ? H[2] : H[1]);
        b.px(Math.round(bx - 1.5), Math.round(by - 1.5), H[3]);
      }
    }
    if (st === 'spiky' || st === 'messy') {
      const tips = st === 'spiky'
        ? [[25, 19, 10], [36, 13, 12], [48, 12, 14], [60, 13, 12], [70, 19, 10]]
        : [[30, 17, 8], [45, 13, 9], [61, 15, 8]];
      for (const [tx, ty, h] of tips) {
        poly(b, [[tx - 6, ty + 9 + oy], [tx + (st === 'spiky' ? 3 : 1.5), ty - h + 6 + oy], [tx + 6, ty + 9 + oy]], H[2]);
        b.line(tx - 3, ty + 6 + oy, tx + 1.5, ty - h + 9 + oy, H[3]);
      }
    }

    // 이중 엔젤링 광택 (주 광택 호 + 보조 은은한 크라운 광택)
    const ry1 = 24 + oy;
    for (let x = cx - 20; x <= cx + 17; x++) {
      const yy = ry1 + Math.round(Math.pow((x - cx + 1.5) / 19.5, 2) * 7.5);
      const seg = (x - cx + 39) % 9;
      if (seg < 6 && b.get(x, yy) && owner[yy * SZ + x] < 0) {
        b.px(x, yy, seg >= 1 && seg <= 4 ? H[4] : H[3]);
        if (seg >= 2 && seg <= 3) b.px(x, yy + 1, H[4]);
        else if (seg === 1 || seg === 4) b.px(x, yy + 1, H[3]);
      }
      // 상단 보조 은은한 엔젤링
      const yy2 = yy - 4;
      if (seg >= 2 && seg <= 4 && yy2 > 4 && b.get(x, yy2) && owner[yy2 * SZ + x] < 0) {
        b.px(x, yy2, H[3], 0.58);
      }
    }

    // 앞머리 드리운 그림자 (이마에 입체감)
    for (let x = 24; x < 73; x++) {
      for (let y = Math.floor(base); y < 66; y++) {
        const j = y * SZ + x;
        if (owner[j] >= 0 && owner[j + SZ] < 0 && y + 1 < 66 && (sameCol(b, x, y + 1, SK[2]) || sameCol(b, x, y + 1, SK[3]))) {
          b.px(x, y + 1, SK[1]);
          b.px(x, y + 2, SK[1], 0.45);
          break;
        }
      }
    }

    if (st === 'braid') {
      for (let k = 0; k < 10; k++) {
        b.ellipse(21 - k * 0.4, 63 + k * 4.2, 4.8, 3.1, k % 2 ? H[1] : H[2]);
        b.px(19.5 - k * 0.4, 61.5 + k * 4.2, H[3]);
      }
      b.rect(16, 91, 8, 3, s.ribbon || '#d84a6a');
    }

    // 흰/빛 가닥 (세린/주인공 각성 등)
    if (s.streak) {
      const W4 = tones(s.streak);
      for (let y = Math.floor(topY + 4); y < Math.floor(base + 21); y++) {
        const x0 = Math.round(cx - 13.5 + (y - topY) * 0.22);
        for (let x = x0; x < x0 + 4; x++) {
          for (let k = 0; k < 5; k++) {
            if (sameCol(b, x, y, H[k])) { b.px(x, y, W4[Math.min(4, k + 1)]); break; }
          }
        }
      }
    }

    if (s.ahoge) {
      b.line(cx + 1, topY + 2, cx + 6, topY - 7, H[2]);
      b.line(cx + 6, topY - 7, cx + 12, topY - 2, H[2]);
      b.line(cx + 2, topY + 1, cx + 6, topY - 6, H[3]);
    }
    if (s.ribbon && st !== 'braid' && !s.hat) {
      const rc = tones(s.ribbon);
      b.ellipse(68, 21 + oy, 6, 4.4, rc[2]);
      b.ellipse(78, 19.5 + oy, 6, 4.4, rc[2]);
      b.rect(71, 18 + oy, 4, 6, rc[1]);
      b.px(66, 19 + oy, rc[3]); b.px(76, 18 + oy, rc[3]);
    }
  }

  function animalEars(b, s, H, oy) {
    const fox = s.ears === 'fox';
    for (const [x, d] of [[27, -1], [69, 1]]) {
      poly(b, [[x - 9, 27 + oy], [x + d * 3, (fox ? 2 : 6) + oy], [x + 9, 24 + oy]], H[2]);
      poly(b, [[x - 5, 25 + oy], [x + d * 3, (fox ? 8 : 12) + oy], [x + 5, 24 + oy]], fox ? '#fff0dc' : '#ffb8c8');
      b.line(x - 6, 25 + oy, x + d * 2, (fox ? 6 : 10) + oy, H[3]);
    }
  }

  /* ───────── 모자 · 장신구 · 의복 (96×96) ───────── */
  function hat(b, s, cx, oy, H) {
    if (!s.hat) return;
    const hc = tones(s.hatC || '#5a3a8a');
    switch (s.hat) {
      case 'witch':
        poly(b, [[cx - 39, 33 + oy], [cx + 39, 33 + oy], [cx + 27, 25 + oy], [cx - 27, 25 + oy]], hc[1]);
        poly(b, [[cx - 21, 27 + oy], [cx + 4, 1], [cx + 21, 4], [cx + 16, 27 + oy]], hc[2]);
        b.rect(cx - 20, 22 + oy, 40, 4, s.trim || '#e8c860');
        b.hline(cx - 20, cx + 19, 22 + oy, '#fff2b0');
        poly(b, [[cx + 4, 1], [cx + 21, 4], [cx + 13, 8]], hc[1]);
        b.line(cx - 10, 18 + oy, cx - 5, 8 + oy, hc[3]);
        break;
      case 'hood':
        for (let y = 9; y < 88; y++) for (let x = 9; x < 87; x++) {
          const o = inEll(x, y, cx, 43 + oy, 33, 37.5);
          const i = inEll(x, y, cx, 51 + oy, 22.5, 25.5) && y > 28 + oy;
          if (o && !i && (y < 69 + oy || x < 25 || x > 71)) b.px(x, y, x > cx + 12 ? hc[1] : hc[2]);
        }
        b.line(cx - 22, 33 + oy, cx - 12, 23 + oy, hc[3]);
        break;
      case 'helm':
        for (let y = 10; y < 51 + oy; y++) for (let x = 18; x < 79; x++) {
          if (inEll(x, y, cx, 39 + oy, 30, 28.5) && y < 42 + oy) {
            b.px(x, y, x < cx - 9 ? hc[3] : x > cx + 12 ? hc[1] : hc[2]);
          }
        }
        b.rect(cx - 30, 39 + oy, 61, 4, hc[1]);
        b.hline(cx - 30, cx + 30, 39 + oy, hc[4]);
        b.rect(cx - 2, 13 + oy, 5, 26, hc[3]);
        for (const x of [cx - 24, cx + 24]) b.rect(x - 2, 42 + oy, 4, 18, hc[1]);
        if (s.plume) poly(b, [[cx - 3, 13 + oy], [cx + 15, 0], [cx + 27, 6], [cx + 3, 18 + oy]], s.plume);
        break;
      case 'crown':
        b.rect(cx - 14, 15 + oy, 29, 7, '#e8c048');
        for (const x of [cx - 14, cx - 5, cx + 4, cx + 14]) poly(b, [[x - 3, 16 + oy], [x, 6 + oy], [x + 3, 16 + oy]], '#f4d464');
        b.hline(cx - 14, cx + 14, 15 + oy, '#fff4b8');
        b.ellipse(cx, 18.5 + oy, 2, 2, '#e03a5a'); b.px(cx - 1, 17.5 + oy, '#ffffff');
        b.px(cx - 9, 18 + oy, '#4a8ad8'); b.px(cx + 9, 18 + oy, '#4ad88a');
        break;
      case 'band':
        b.rect(cx - 25, 30 + oy, 51, 5, hc[2]);
        b.hline(cx - 25, cx + 25, 30 + oy, hc[3]);
        poly(b, [[cx + 24, 32 + oy], [cx + 36, 39 + oy], [cx + 33, 44 + oy], [cx + 22, 35 + oy]], hc[1]);
        break;
      case 'ribbon':
        b.ellipse(cx + 15, 15 + oy, 9, 6, hc[2]);
        b.ellipse(cx + 31, 13 + oy, 9, 6, hc[2]);
        b.rect(cx + 19, 10 + oy, 6, 9, hc[1]);
        b.px(cx + 12, 13 + oy, hc[3]); b.px(cx + 29, 12 + oy, hc[3]);
        break;
      case 'straw':
        b.ellipse(cx, 25 + oy, 40, 7.5, '#e8c878');
        b.ellipse(cx, 18 + oy, 21, 12, '#f0d890');
        b.rect(cx - 21, 21 + oy, 43, 3, hc[2]);
        b.ellipse(cx, 27 + oy, 37, 4, '#c8a858');
        break;
      case 'veil':
        for (let y = 12; y < 96; y++) for (let x = 6; x < 90; x++) {
          const o = inEll(x, y, cx, 45 + oy, 33, 39);
          const i = inEll(x, y, cx, 52 + oy, 22.5, 25.5) && y > 31 + oy;
          if (o && !i && !(y > 72 + oy && x > 24 && x < 72)) b.px(x, y, x > cx + 15 ? hc[1] : hc[2]);
        }
        b.rect(cx - 24, 28 + oy, 49, 4, s.trim || '#f0d860');
        break;
      case 'goggles':
        b.rect(cx - 26, 25 + oy, 53, 5, '#5a3a22');
        for (const x of [cx - 12, cx + 12]) {
          b.ellipse(x, 25 + oy, 8.2, 6.8, '#8a8a9e');
          b.ellipse(x, 25 + oy, 6, 4.8, '#6ad8ff');
          b.ellipse(x - 2, 23 + oy, 2, 1.5, '#ffffff');
        }
        break;
      case 'tophat':
        b.ellipse(cx, 24 + oy, 27, 5, hc[1]);
        b.rect(cx - 16, 1, 33, 23 + oy, hc[2]);
        b.rect(cx - 16, 16 + oy, 33, 4, s.trim || '#8a2a3a');
        b.rect(cx - 16, 1, 6, 17 + oy, hc[3]);
        break;
      case 'cap':
        b.ellipse(cx, 28 + oy, 27, 15, hc[2]);
        b.rect(cx - 27, 28 + oy, 55, 3, hc[1]);
        poly(b, [[cx - 6, 30 + oy], [cx + 33, 30 + oy], [cx + 36, 36 + oy], [cx - 3, 35 + oy]], hc[1]);
        b.ellipse(cx, 15 + oy, 2.5, 2, hc[3]);
        break;
      default: break;
    }
    void H;
  }

  function glasses(b, cx, ey, eh) {
    const c = '#282238';
    for (const x of [cx - 20, cx + 4]) {
      b.hline(x, x + 16, ey - 3, c); b.hline(x, x + 16, ey + eh + 2, c);
      b.vline(x, ey - 3, ey + eh + 2, c); b.vline(x + 16, ey - 3, ey + eh + 2, c);
      b.line(x + 2, ey + 1, x + 6, ey - 1, '#ffffff', 0.8);
      b.px(x + 4, ey - 1, '#e8f6ff');
    }
    b.hline(cx - 3, cx + 3, ey, c);
  }

  function clothes(b, s, T, TR, SK, cx, shY, shW) {
    switch (s.top) {
      case 'armor':
        poly(b, [[cx - 34, 96], [cx - 30, shY + 4], [cx - 14, shY], [cx + 14, shY], [cx + 30, shY + 4], [cx + 34, 96]], T[2]);
        // 입체 견갑 + 금속 광택 능선
        b.ellipse(cx - 29, shY + 7, 10.5, 7.5, T[2]);
        b.ellipse(cx - 31, shY + 5, 7.5, 3.8, T[4]);
        b.ellipse(cx + 29, shY + 7, 10.5, 7.5, T[1]);
        b.ellipse(cx + 27, shY + 5, 6, 3, T[3]);
        // 고젯(목 보호판) + 중앙 문장
        b.hline(cx - 14, cx + 14, shY + 1, TR[3]);
        b.hline(cx - 14, cx + 14, shY + 2, TR[1]);
        b.rect(cx - 4, shY + 5, 8, 10, TR[2]);
        b.rect(cx - 2, shY + 7, 4, 6, TR[4]);
        for (const x of [cx - 21, cx + 21]) { b.ellipse(x, shY + 11, 2, 2, TR[3]); b.px(x - 1, shY + 10, '#ffffff'); }
        break;
      case 'robe': case 'dress':
        poly(b, [[cx - 10, shY - 1], [cx, shY + 11], [cx + 10, shY - 1]], SK[2]);
        b.line(cx - 11, shY - 1, cx, shY + 11, TR[3]);
        b.line(cx + 11, shY - 1, cx, shY + 11, TR[2]);
        if (s.top === 'dress') {
          b.ellipse(cx, shY + 12, 5, 3, s.ribbon || TR[2]);
          b.ellipse(cx - 6, shY + 13, 3.2, 2.2, s.ribbon || TR[1]);
          b.ellipse(cx + 6, shY + 13, 3.2, 2.2, s.ribbon || TR[1]);
          b.ellipse(cx, shY + 12, 2, 2, s.gem || '#fff4b0');
        } else {
          b.rect(cx - 14, shY - 3, 5, 19, TR[2]);
          b.rect(cx + 10, shY - 3, 5, 19, TR[1]);
          b.hline(cx - 14, cx - 10, shY + 6, TR[4]);
          b.hline(cx + 10, cx + 14, shY + 6, TR[3]);
        }
        break;
      case 'coat':
        poly(b, [[cx - 9, shY - 1], [cx, shY + 14], [cx + 9, shY - 1]], '#f2eee4');
        poly(b, [[cx - 15, shY - 3], [cx - 9, shY - 1], [cx - 2, shY + 15], [cx - 9, shY + 15]], T[3]);
        poly(b, [[cx + 15, shY - 3], [cx + 9, shY - 1], [cx + 2, shY + 15], [cx + 9, shY + 15]], T[1]);
        b.ellipse(cx - 6, shY + 11, 1.5, 1.5, TR[3]);
        b.ellipse(cx + 6, shY + 11, 1.5, 1.5, TR[2]);
        break;
      case 'vest':
        poly(b, [[cx - 11, shY - 1], [cx, shY + 15], [cx + 11, shY - 1]], '#ebe2d2');
        b.line(cx - 11, shY - 1, cx - 2, shY + 15, T[0]);
        b.line(cx + 11, shY - 1, cx + 2, shY + 15, T[0]);
        break;
      default:
        poly(b, [[cx - 9, shY - 1], [cx, shY + 8], [cx + 9, shY - 1]], SK[2]);
        b.line(cx - 9, shY - 1, cx, shY + 8, TR[3]);
        b.line(cx + 9, shY - 1, cx, shY + 8, TR[2]);
        b.hline(cx - shW, cx - 18, shY + 9, T[1]);
        break;
    }
    // 망토 어깨 드레이프 + 보석 브로치
    if (s.cape) {
      const cc = tones(s.cape);
      poly(b, [[cx - 39, 96], [cx - 34, shY + 3], [cx - 22, shY + 2], [cx - 25, 96]], cc[2]);
      poly(b, [[cx + 39, 96], [cx + 34, shY + 3], [cx + 22, shY + 2], [cx + 25, 96]], cc[1]);
      b.ellipse(cx - 20, shY + 2, 4.2, 3.8, '#e8c860');
      b.ellipse(cx - 20, shY + 2, 2.3, 2.0, s.gem || '#ff4a6a');
      b.px(cx - 21, shY + 1, '#ffffff');
    }
  }

  function accs(b, s, cx, oy, fy, shY, H) {
    for (const a of s.acc || []) {
      if (a === 'scarf') {
        const sc = tones(s.scarfC || '#d83a3a');
        b.rect(cx - 14, shY - 4, 29, 7, sc[2]);
        b.hline(cx - 14, cx + 14, shY - 4, sc[3]);
        b.hline(cx - 14, cx + 14, shY + 2, sc[0]);
        poly(b, [[cx + 6, shY + 1], [cx + 15, shY + 15], [cx + 9, shY + 17], [cx + 3, shY + 3]], sc[1]);
      } else if (a === 'necklace') {
        b.line(cx - 9, shY - 1, cx, shY + 8, '#e8c860');
        b.line(cx + 9, shY - 1, cx, shY + 8, '#e8c860');
        b.ellipse(cx, shY + 9, 3.2, 3.2, '#e8c860');
        b.ellipse(cx, shY + 9, 2.2, 2.2, s.gem || '#6ae07a');
        b.px(cx - 1, shY + 8, '#ffffff');
      } else if (a === 'earring') {
        b.px(cx - 24, fy + 8, '#e8c860');
        b.ellipse(cx - 24, fy + 10.5, 1.8, 2.2, s.gem || '#6ad8ff');
        b.px(cx - 25, fy + 9.5, '#ffffff');
      } else if (a === 'flower') {
        const fc = s.flowerC || '#ff8ab0';
        for (const [dx, dy] of [[0, -3], [3, 0], [0, 3], [-3, 0]]) b.ellipse(68 + dx, 30 + oy + dy, 2.4, 2.4, fc);
        b.ellipse(68, 30 + oy, 1.6, 1.6, '#ffe060');
      } else if (a === 'pauldron') {
        b.ellipse(cx - 30, shY + 6, 10.5, 6, '#9aa0bc');
        b.ellipse(cx - 31, shY + 4, 7, 2.6, '#e8eef8');
      } else if (a === 'staff') {
        b.rect(83, 30, 3, 66, '#6a4424');
        b.ellipse(84.5, 27, 5, 5, s.gem || '#b87aff');
        b.ellipse(83, 25.5, 2, 2, '#ffffff');
      } else if (a === 'sword') {
        b.line(6, 95, 13, 84, '#6a4424');
        b.rect(9, 82, 8, 3, '#e8c048');
      } else if (a === 'lute') {
        b.ellipse(75, 90, 9, 7.5, '#a8703a');
        b.line(69, 84, 87, 60, '#6a4424');
        b.ellipse(75, 90, 2.2, 2.2, '#2a1a10');
      } else if (a === 'book') {
        b.rect(66, 81, 18, 14, '#6a3a8a');
        b.hline(66, 83, 81, '#e8c860');
        b.vline(74, 81, 94, '#e8c860');
      } else if (a === 'monocle') {
        b.ellipse(cx + 12, 55 + oy, 7.5, 7.5, '#e8c860');
        b.ellipse(cx + 12, 55 + oy, 6, 6, '#a8d8ff', 0.25);
      }
    }
    void H;
  }

  /* ───────── 비인간 초상화 8종 (96×96 전면 재작성) ───────── */
  const BEAST = {
    squirrel(face) { // 토리아: 하늘다람쥐
      const b = X.brush(SZ, SZ), F = tones('#c89a6a'), C = '#fff2de';
      b.ellipse(CX, 95, 33, 18, F[2]); b.ellipse(CX, 92, 18, 12, C);
      // 귀
      b.ellipse(21, 24, 12, 13.5, F[2]); b.ellipse(75, 24, 12, 13.5, F[1]);
      b.ellipse(21, 25, 7.5, 9, '#ffc8b0'); b.ellipse(75, 25, 7.5, 9, '#e8a68e');
      // 머리 + 입체 볼털
      b.ellipse(CX, 51, 31.5, 28.5, F[2]);
      b.ellipse(42, 42, 18, 13.5, F[3]);
      b.ellipse(CX, 63, 19.5, 13.5, C);
      b.ellipse(27, 63, 9, 6, C); b.ellipse(69, 63, 9, 6, C);
      // 눈
      const ey = face === 'shock' ? 45 : 48;
      for (const x of [34.5, 61.5]) {
        if (face === 'happy' || face === 'closed') {
          b.line(x - 6, ey + 3, x, ey - 2, OUT); b.line(x, ey - 2, x + 6, ey + 3, OUT);
          continue;
        }
        b.ellipse(x, ey, 6.8, 8.2, '#1a1022');
        b.ellipse(x - 2, ey - 3, 2.5, 2.8, '#ffffff');
        b.px(x + 3, ey + 3, '#ffffff'); b.px(x + 2, ey + 4, '#d8e8ff');
        if (face === 'sad' || face === 'cry') b.hline(x - 6, x + 6, ey - 9, F[0]);
        if (face === 'angry') b.line(x - 6, ey - 10 + (x < CX ? 0 : 3), x + 6, ey - 10 + (x < CX ? 3 : 0), F[0]);
      }
      if (face === 'cry') { b.rect(29, 57, 2, 13, '#8ad8ff'); b.rect(65, 57, 2, 13, '#8ad8ff'); }
      b.ellipse(CX, 58.5, 3.8, 2.6, '#5a2a3a'); b.px(CX - 1.5, 57, '#ffffff');
      if (face === 'happy' || face === 'smile') {
        b.line(42, 64, 46, 68, '#5a2a3a'); b.line(50, 68, 54, 64, '#5a2a3a'); b.rect(46, 67, 4, 3, '#ffffff');
      } else if (face === 'shock') {
        b.ellipse(CX, 67, 3, 3.8, '#5a2a3a');
      } else {
        b.hline(45, 51, 66, '#5a2a3a'); b.rect(46, 67, 4, 3, '#ffffff');
      }
      b.ellipse(26, 66, 5, 2.5, '#ff98b2', 0.45);
      b.ellipse(70, 66, 5, 2.5, '#ff98b2', 0.45);
      for (const [x, y] of [[15, 57], [16, 62], [79, 57], [78, 62]]) b.hline(x - 5, x + 3, y, F[0]);
      addRimLight(b, '#fff4dc', 0.24);
      return selOutline(b.put(), OUT);
    },

    cat(face) { // 미드나잇: 실크해트 검은 고양이 정보상
      const b = X.brush(SZ, SZ), K = ['#090710', '#161120', '#241c32', '#3e3252', '#64527e'];
      b.ellipse(CX, 95, 33, 18, K[1]);
      b.rect(39, 78, 18, 18, '#f6f2ea');
      b.ellipse(CX, 82, 7.5, 4.5, '#9a2a3e');
      b.ellipse(CX, 82, 2.2, 2.2, '#e8c860');
      poly(b, [[18, 36], [21, 6], [39, 24]], K[2]);
      poly(b, [[78, 36], [75, 6], [57, 24]], K[1]);
      poly(b, [[22, 30], [24, 13], [35, 24]], '#7a4268');
      b.ellipse(CX, 51, 30, 25.5, K[2]);
      b.ellipse(40, 42, 16, 12, K[3]);
      const ey = 48;
      for (const x of [34.5, 61.5]) {
        if (face === 'closed' || face === 'happy') {
          b.line(x - 6, ey, x + 6, ey + (face === 'happy' ? -3 : 1), '#e8c040');
          continue;
        }
        b.ellipse(x, ey, 7.5, 6, '#e8c040');
        b.ellipse(x, ey, 6, 4.5, '#ffe678');
        b.rect(x - 1, ey - 5, 2, 10, '#0a0810');
        b.px(x - 3, ey - 3, '#ffffff');
        if (face === 'smirk' && x > CX) b.hline(x - 7, x + 7, ey - 4, K[2]);
      }
      // 금빛 외알 안경 + 체인
      b.ellipse(61.5, 48, 9.8, 9.8, '#e8c860');
      b.ellipse(61.5, 48, 8.2, 8.2, face === 'closed' || face === 'happy' ? K[2] : '#ffe47a');
      if (face !== 'closed' && face !== 'happy') {
        b.ellipse(61.5, 48, 5.8, 4.4, '#ffea8a');
        b.rect(60.5, 43, 2, 10, '#0a0810');
        b.px(58, 44, '#ffffff');
      }
      b.line(70, 51, 75, 78, '#e8c860');
      b.ellipse(CX, 58.5, 2.5, 1.8, '#e86a8a');
      if (face === 'smile' || face === 'smirk' || face === 'happy') {
        b.line(42, 63, 46.5, 65, '#9a78ae'); b.line(49.5, 65, 54, 62, '#9a78ae');
      } else b.hline(45, 51, 63, '#9a78ae');
      for (const [x, y, d] of [[18, 57, -1], [18, 62, -1], [78, 57, 1], [78, 62, 1]]) b.line(x, y, x + d * 12, y - 2, '#9a90aa');
      // 실크해트 + 붉은 새틴 리본
      b.ellipse(CX, 24, 27, 5, K[1]);
      b.rect(31, 0, 34, 23, K[2]);
      b.rect(31, 15, 34, 4.5, '#9a2a3e');
      b.rect(31, 0, 6, 17, K[3]);
      addRimLight(b, '#c8a8ff', 0.25);
      return selOutline(b.put(), '#08060e');
    },

    octopus(face) { // 옥타비오 관장
      const b = X.brush(SZ, SZ), P = tones('#d86a8a');
      for (let i = 0; i < 5; i++) {
        const x = 18 + i * 15;
        b.ellipse(x, 87, 6, 10.5, P[i % 2 ? 1 : 2]);
        for (let k = 0; k < 3; k++) b.ellipse(x, 82 + k * 4.5, 1.6, 1.2, P[4]);
      }
      b.ellipse(CX, 45, 33, 33, P[2]);
      b.ellipse(39, 30, 18, 15, P[3]);
      b.ellipse(33, 24, 6.5, 4.8, P[4]);
      for (const [x, y] of [[60, 21], [69, 33], [54, 15]]) b.ellipse(x, y, 2.5, 2.2, P[1]);
      for (const x of [34.5, 61.5]) {
        b.ellipse(x, 51, 7.5, 7.5, '#ffffff');
        b.ellipse(x + (face === 'think' ? 1.5 : 0), 52.5, 3.8, 4.5, '#2a1a32');
        b.px(x - 1.5, 49, '#ffffff');
      }
      // 둥근 학자 안경
      for (const x of [34.5, 61.5]) {
        for (let a = 0; a < 64; a++) {
          const t = (a / 64) * Math.PI * 2;
          b.px(Math.round(x + Math.cos(t) * 10.5), Math.round(51 + Math.sin(t) * 10.5), '#2a2438');
        }
        b.line(x - 5, 46, x - 1, 44, '#ffffff', 0.55);
      }
      b.hline(45, 51, 49, '#2a2438');
      if (face === 'smile' || face === 'happy') {
        b.line(40, 67, CX, 72, '#6a1a3a'); b.line(CX, 72, 56, 67, '#6a1a3a');
      } else if (face === 'shock') {
        b.ellipse(CX, 70, 3.8, 4.5, '#6a1a3a');
      } else b.hline(43, 53, 69, '#6a1a3a');
      addRimLight(b, '#ffe0ea', 0.25);
      return selOutline(b.put(), OUT);
    },

    ai(face) { // 스텔라: 정거장 AI 렌즈 코어
      const b = X.brush(SZ, SZ);
      b.ellipse(CX, CX, 42, 42, '#0e1628');
      b.ellipse(CX, CX, 38.5, 38.5, '#18243c');
      b.ellipse(CX, CX, 34, 34, '#101a2e');
      const col = face === 'angry' ? '#ff5a7a' : face === 'sad' ? '#8a8ad8' : (face === 'happy' || face === 'smile') ? '#8affd8' : '#6ad8ff';
      // 회전 홀로그램 외곽 링
      for (let a = 0; a < 140; a++) {
        const t = (a / 140) * Math.PI * 2;
        if (a % 7 < 4) b.px(Math.round(CX + Math.cos(t) * 35), Math.round(CX + Math.sin(t) * 35), col);
        if (a % 14 < 2) b.px(Math.round(CX + Math.cos(t) * 28), Math.round(CX + Math.sin(t) * 28), U.mix(col, '#ffffff', 0.45));
      }
      b.ellipse(CX, CX, 20, 20, U.shade(col, 0.35));
      b.ellipse(CX, CX, 15, 15, U.shade(col, 0.7));
      b.ellipse(CX, CX, 9.5, 9.5, col);
      b.ellipse(CX, CX, 4.2, 4.2, '#ffffff');
      b.ellipse(42, 41, 3.2, 2.2, '#ffffff');
      if (face === 'closed') b.rect(26, 45, 44, 6, '#18243c');
      for (let y = 9; y < 88; y += 4) for (let x = 12; x < 84; x++) if (b.get(x, y)) b.px(x, y, '#ffffff', 0.05);
      addRimLight(b, col, 0.32);
      return selOutline(b.put(), '#080c18');
    },

    shade(face) { // 흑점 · 그림자
      const b = X.brush(SZ, SZ);
      for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) {
        const d = U.dist(x, y, CX, 45);
        const n = U.vnoise(x / 8.5, y / 8.5, 9);
        if (d < 36 + n * 12) b.px(x, y, d < 22 ? '#080410' : d < 32 ? '#160d26' : '#2a1640');
      }
      const eyes = face === 'closed' ? [] : [[33, 45], [63, 45]];
      for (const [x, y] of eyes) {
        b.ellipse(x, y, 6.2, 3.6, '#ff2a5a');
        b.ellipse(x, y, 3.4, 1.8, '#ff98ac');
        b.hline(x - 1, x + 1, y, '#fff0f4');
      }
      if (face === 'angry' || face === 'shock') {
        for (let x = 30; x < 67; x++) b.px(x, 66 + Math.round(Math.sin(x * 0.7) * 2.5), '#ff2a5a');
      }
      addRimLight(b, '#ff3a6a', 0.24);
      return selOutline(b.put(), '#05030a');
    },

    spirit(face) { // 속삭임의 나무 정령
      const b = X.brush(SZ, SZ), L = tones('#6ab85a');
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const r = 33 + Math.sin(i * 1.7) * 7;
        b.ellipse(CX + Math.cos(a) * r * 0.9, CX + Math.sin(a) * r, 7.5, 6, i % 4 === 0 ? L[3] : i % 3 ? L[2] : L[1]);
      }
      b.ellipse(CX, CX, 28.5, 31.5, '#5a3a22');
      b.ellipse(CX, 45, 24, 27, '#7a5232');
      for (let y = 24; y < 75; y += 7) b.hline(30, 66, y, '#623d22');
      const shut = face === 'closed' || face === 'sad';
      for (const x of [37.5, 58.5]) {
        if (shut) b.rect(x - 5, 44, 10, 2, '#d8ffb0');
        else { b.ellipse(x, 45, 5.2, 4.5, '#d8ffb0'); b.ellipse(x, 45, 2.5, 2.5, '#ffffff'); }
      }
      b.ellipse(CX, 63, 7.5, face === 'smile' ? 3.5 : 2.5, '#3a2414');
      for (let i = 0; i < 12; i++) b.ellipse(15 + i * 6.5, 13 + (i % 3) * 4.5, 1.5, 1.5, '#f0ffb8');
      addRimLight(b, '#c8ff98', 0.24);
      return selOutline(b.put(), OUT);
    },

    whale() { // 구름고래 누베
      const b = X.brush(SZ, SZ);
      b.ellipse(CX, 54, 42, 30, '#bfe4ff');
      b.ellipse(42, 45, 30, 18, '#e8f6ff');
      b.ellipse(CX, 75, 33, 12, '#ffffff');
      for (const [x, y] of [[12, 30], [84, 27], [18, 78], [81, 75]]) b.ellipse(x, y, 9, 6, '#ffffff');
      b.ellipse(33, 51, 5.2, 6, '#1a2a4a');
      b.ellipse(31.5, 48, 2, 2.2, '#ffffff');
      b.line(45, 66, 66, 63, '#6a8ab8');
      b.ellipse(66, 23, 2.2, 2.2, '#ffffff');
      b.ellipse(69, 17, 2.4, 2, '#e8f6ff');
      b.ellipse(62, 15, 2, 1.8, '#e8f6ff');
      addRimLight(b, '#ffffff', 0.28);
      return selOutline(b.put(), '#4a6a9a');
    },

    armor(face) { // 빈 왕: 속이 빈 은빛 갑옷
      const b = X.brush(SZ, SZ), M = tones('#b8c4de');
      poly(b, [[9, 96], [15, 75], [33, 69], [63, 69], [81, 75], [87, 96]], M[1]);
      poly(b, [[13, 96], [17, 77], [30, 72], [28, 96]], M[2]);
      for (let y = 9; y < 75; y++) for (let x = 18; x < 79; x++) {
        if (inEll(x, y, CX, 42, 27, 33)) b.px(x, y, x < 34 ? M[3] : x < 38 ? M[4] : x > 62 ? M[1] : M[2]);
      }
      b.rect(24, 42, 49, 9, '#05040a');
      b.rect(45, 51, 7, 18, '#05040a');
      for (const x of [34.5, 61.5]) {
        if (face !== 'closed') {
          b.ellipse(x, 46.5, 3.6, 2.4, '#8ad8ff');
          b.ellipse(x, 46.5, 1.8, 1.2, '#ffffff');
        }
      }
      poly(b, [[30, 12], [39, 0], [48, 9], [57, 0], [66, 12]], '#e8c048');
      b.hline(30, 66, 11, '#fff0a8');
      b.ellipse(CX, 9, 2.4, 2.4, '#5ac8ff');
      for (let y = 54; y < 69; y += 3) b.hline(30, 42, y, M[0]);
      addRimLight(b, '#d8f0ff', 0.3);
      return selOutline(b.put(), OUT);
    },
  };

  /* ───────── 해석 · 캐시 · 스케일 독립 그리기 ───────── */
  function resolve(who) {
    if (!who) return null;
    if (who === 'hero') return G.story && G.story.heroLook ? G.story.heroLook(G.state) : { gender: G.state.gender };
    if (typeof who === 'string') {
      const c = G.cast && G.cast.get(who);
      if (c) return c.look;
      const e = G.world && G.world.ents && G.world.ents.find((x) => x.cid === who && x.look && !x.dead);
      return e ? e.look : null;
    }
    if (who.cid && G.cast && G.cast.get(who.cid)) return G.cast.get(who.cid).look;
    if (who.look) return who.look;
    return who;
  }

  function get(who, face) {
    const look = resolve(who);
    if (!look) return null;
    face = face || 'normal';
    const key = JSON.stringify(look) + '|' + face;
    let c = cache.get(key);
    if (!c) {
      c = look.kind && BEAST[look.kind] ? BEAST[look.kind](face, look) : human(look, face);
      cache.set(key, c);
      if (cache.size > 320) cache.delete(cache.keys().next().value);
    }
    return c;
  }

  /** 어떤 캔버스 크기(30, 64, 96, 104 등)에도 깨짐 없이 중앙 맞춰 스케일링 */
  function draw(cv, who, face) {
    if (!cv) return;
    const g = cv.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    const img = get(who, face);
    if (!img) return;
    const s = Math.min(cv.width, cv.height) / SZ;
    const dw = Math.round(img.width * s);
    const dh = Math.round(img.height * s);
    const dx = Math.round((cv.width - dw) / 2);
    const dy = Math.round((cv.height - dh) / 2);
    g.drawImage(img, 0, 0, img.width, img.height, dx, dy, dw, dh);
  }

  G.portraits = { draw, get, human, BEAST, FACES: Object.keys(FACES), SZ };
})();
