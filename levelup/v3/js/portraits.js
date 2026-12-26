/* 256×256 고해상도 JRPG/비주얼노벨 초상화 코어 엔진 (Canvas2D 베지어 곡선 + 서브서피스 음영 + 확장 훅)
   - 최소 mock 2D ctx 안전 래퍼(qTo, bTo, ell, rRect, safeClip, safeDash, safeGrad, safeSave, safeAlpha) 전 구간 적용
   - 7대 아키타입(미소녀·미소년·중년남·중년여·노년남·노년여·아이) 정밀 골격/눈/목/어깨 비율 차별화
   - 다층 보석 눈동자(Jewel Iris) + 서브서피스 피부 음영 + 큐피드 보우 입체 입술 + 20종+ 실크 다층 헤어 + 15종 표정
   - _ext / _lib 공개 확장 인터페이스(registerArchetype, registerCharOverlay, registerSignature, registerWardrobe, registerBeast) */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = (G && G.u) || {};
  const SZ = 256;
  const CX = 128;
  const OUT = '#28181c';
  const cache = new Map();

  /* ───────── 확장 레지스트리 (_ext) ───────── */
  const _ext = {
    archetypes: {},
    overlays: {},
    wardrobe: [],
  };

  /* ───────── 안전 색상 유틸 ───────── */
  function toHex(c, fb) {
    if (typeof c !== 'string' || !c) return fb || '#808080';
    if (c[0] === '#') {
      if (c.length === 4) return '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
      if (c.length >= 7) return c.slice(0, 7);
    }
    return fb || '#808080';
  }
  function rgbOf(c, fb) {
    const h = toHex(c, fb || '#808080');
    const n = parseInt(h.slice(1), 16);
    if (n !== n) return [128, 128, 128];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(c, a) {
    const [r, g, b] = rgbOf(c);
    const aa = Math.max(0, Math.min(1, a == null ? 1 : a));
    return 'rgba(' + r + ',' + g + ',' + b + ',' + aa.toFixed(3) + ')';
  }
  function hexFromRgb(r, g, b) {
    const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return '#' + ((1 << 24) | (cl(r) << 16) | (cl(g) << 8) | cl(b)).toString(16).slice(1);
  }
  function mixHex(a, b, t) {
    const [r1, g1, b1] = rgbOf(a);
    const [r2, g2, b2] = rgbOf(b);
    const k = Math.max(0, Math.min(1, t));
    return hexFromRgb(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
  }
  function shadeHex(hex, f) {
    const [r, g, b] = rgbOf(hex);
    return hexFromRgb(r * f, g * f, b * f);
  }
  function lumOf(hex) {
    const [r, g, b] = rgbOf(hex);
    return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
  }

  /* ───────── 헤드리스 mock 2D ctx 안전 래퍼 ───────── */
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w | 0);
    c.height = Math.max(1, h | 0);
    return c;
  }
  function qTo(g, cpx, cpy, x, y, sx, sy) {
    if (typeof g.quadraticCurveTo === 'function') { g.quadraticCurveTo(cpx, cpy, x, y); return; }
    const x0 = sx == null ? cpx : sx, y0 = sy == null ? cpy : sy;
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, mt = 1 - t;
      g.lineTo(mt * mt * x0 + 2 * mt * t * cpx + t * t * x, mt * mt * y0 + 2 * mt * t * cpy + t * t * y);
    }
  }
  function bTo(g, c1x, c1y, c2x, c2y, x, y, sx, sy) {
    if (typeof g.bezierCurveTo === 'function') { g.bezierCurveTo(c1x, c1y, c2x, c2y, x, y); return; }
    const x0 = sx == null ? c1x : sx, y0 = sy == null ? c1y : sy;
    const steps = 14;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, mt = 1 - t;
      g.lineTo(
        mt * mt * mt * x0 + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * x,
        mt * mt * mt * y0 + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * y
      );
    }
  }
  function ell(g, cx, cy, rx, ry, rot, sa, ea) {
    if (rx <= 0 || ry <= 0) return;
    if (typeof g.ellipse === 'function') {
      g.ellipse(cx, cy, rx, ry, rot || 0, sa == null ? 0 : sa, ea == null ? Math.PI * 2 : ea);
      return;
    }
    const r = rot || 0, a0 = sa == null ? 0 : sa, a1 = ea == null ? Math.PI * 2 : ea;
    const cs = Math.cos(r), sn = Math.sin(r), n = 32;
    for (let i = 0; i <= n; i++) {
      const t = a0 + ((a1 - a0) * i) / n;
      const lx = Math.cos(t) * rx, ly = Math.sin(t) * ry;
      const px = cx + lx * cs - ly * sn, py = cy + lx * sn + ly * cs;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
  }
  function rRect(g, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    if (typeof g.roundRect === 'function') { g.roundRect(x, y, w, h, rr); return; }
    g.moveTo(x + rr, y);
    g.lineTo(x + w - rr, y);
    qTo(g, x + w, y, x + w, y + rr, x + w - rr, y);
    g.lineTo(x + w, y + h - rr);
    qTo(g, x + w, y + h, x + w - rr, y + h, x + w, y + h - rr);
    g.lineTo(x + rr, y + h);
    qTo(g, x, y + h, x, y + h - rr, x + rr, y + h);
    g.lineTo(x, y + rr);
    qTo(g, x, y, x + rr, y, x, y + rr);
    g.closePath();
  }
  function safeClip(g, pathFn, drawFn) {
    if (typeof g.clip !== 'function' || typeof g.save !== 'function' || typeof g.restore !== 'function') return false;
    g.save();
    g.beginPath();
    pathFn();
    try { g.clip(); } catch (_) { g.restore(); return false; }
    drawFn();
    g.restore();
    return true;
  }
  function safeDash(g, arr) {
    if (typeof g.setLineDash === 'function') { try { g.setLineDash(arr || []); } catch (_) { /* 무시 */ } }
  }
  function safeGrad(g, kind, args, stops) {
    try {
      const gr = kind === 'r'
        ? (typeof g.createRadialGradient === 'function' ? g.createRadialGradient(args[0], args[1], args[2], args[3], args[4], args[5]) : null)
        : (typeof g.createLinearGradient === 'function' ? g.createLinearGradient(args[0], args[1], args[2], args[3]) : null);
      if (gr && typeof gr.addColorStop === 'function') {
        for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
        return gr;
      }
    } catch (_) { /* 무시 */ }
    return stops && stops.length ? stops[Math.floor(stops.length / 2)][1] : '#808080';
  }
  function safeSave(g, fn) {
    const ok = typeof g.save === 'function' && typeof g.restore === 'function';
    if (ok) g.save();
    fn();
    if (ok) g.restore();
  }
  function safeAlpha(g, a, fn) {
    const prev = g.globalAlpha;
    g.globalAlpha = a;
    fn();
    g.globalAlpha = prev == null ? 1 : prev;
  }
  function drawStar4(g, x, y, r, col, a) {
    safeAlpha(g, a == null ? 1 : a, () => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x, y - r);
      qTo(g, x + r * 0.14, y - r * 0.14, x + r, y, x, y - r);
      qTo(g, x + r * 0.14, y + r * 0.14, x, y + r, x + r, y);
      qTo(g, x - r * 0.14, y + r * 0.14, x - r, y, x, y + r);
      qTo(g, x - r * 0.14, y - r * 0.14, x, y - r, x - r, y);
      g.closePath();
      g.fill();
    });
  }
  function fillEll(g, cx, cy, rx, ry, fill, rot) {
    g.fillStyle = fill;
    g.beginPath();
    ell(g, cx, cy, rx, ry, rot || 0);
    g.fill();
  }
  function strokeEll(g, cx, cy, rx, ry, stroke, lw, rot) {
    g.strokeStyle = stroke;
    g.lineWidth = lw || 1.5;
    g.beginPath();
    ell(g, cx, cy, rx, ry, rot || 0);
    g.stroke();
  }
  function fillPoly(g, pts, fill) {
    if (!pts || pts.length < 3) return;
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fill();
  }
  function prng(seed) {
    let a = (seed >>> 0) || 1;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function strHash(s) {
    let h = 2166136261;
    s = String(s || '');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /* ───────── 따뜻한 서브서피스 피부 팔레트 (복숭아·살구·테라코타 3단, 회보라 얼룩 근절) ───────── */
  const SKIN_PALS = {
    fair:  { hi: '#fff8f1', base: '#fde7d7', mid: '#f4c6ae', sh: '#df9c83', deep: '#8a4e40', blush: '#f6848f', lip: '#d86a7a', line: '#743d34', sss: '#f6a892' },
    light: { hi: '#fff2e4', base: '#f8d6ba', mid: '#e9b28e', sh: '#ce8864', deep: '#7a4430', blush: '#ee7c76', lip: '#ca6464', line: '#683525', sss: '#ea9878' },
    tan:   { hi: '#f7d4b0', base: '#e4ad80', mid: '#cb885a', sh: '#aa633c', deep: '#62301c', blush: '#da6858', lip: '#b45246', line: '#502616', sss: '#d27c54' },
    brown: { hi: '#dc9f76', base: '#be7d52', mid: '#9f603c', sh: '#7e4629', deep: '#452113', blush: '#c05546', lip: '#924236', line: '#3a1b11', sss: '#a85a3a' },
    deep:  { hi: '#a97151', base: '#87543a', mid: '#6b3e28', sh: '#4e2a19', deep: '#29130c', blush: '#9b443e', lip: '#783430', line: '#22100a', sss: '#763826' },
    pale:  { hi: '#fff8f9', base: '#f7e9ee', mid: '#e5ccd4', sh: '#c9a2b0', deep: '#744f5c', blush: '#ec96a6', lip: '#c87086', line: '#623e4a', sss: '#e4b2be' },
    ash:   { hi: '#eae4ee', base: '#d3ccd9', mid: '#b9acc2', sh: '#9686a1', deep: '#54465e', blush: '#d998ae', lip: '#ae768a', line: '#463b50', sss: '#c2a4b6' },
    blue:  { hi: '#d8eafa', base: '#adc9e7', mid: '#88aad1', sh: '#6385af', deep: '#344e6f', blush: '#8cb1df', lip: '#6c8ab6', line: '#2b405d', sss: '#88a8cc' },
  };
  function getSkinPal(skin) {
    if (typeof skin === 'string' && SKIN_PALS[skin]) return SKIN_PALS[skin];
    const hex = (G && G.sprites && G.sprites.SKIN && G.sprites.SKIN[skin]) || toHex(skin, '#f8d6ba');
    const l = lumOf(hex);
    const warm = l > 0.45 ? '#dc8566' : '#7c3d26';
    return {
      hi: mixHex(hex, '#fff7ed', 0.34),
      base: hex,
      mid: mixHex(shadeHex(hex, 0.90), warm, 0.24),
      sh: mixHex(shadeHex(hex, 0.74), '#b96144', 0.30),
      deep: mixHex(shadeHex(hex, 0.42), '#52251c', 0.36),
      blush: mixHex(hex, '#ee7378', 0.48),
      lip: mixHex(hex, '#c45664', 0.50),
      line: mixHex(shadeHex(hex, 0.36), '#48211a', 0.40),
      sss: mixHex(hex, '#e88b6d', 0.36),
    };
  }

  /** 재질(헤어·의상·홍채)별 온/냉 균형 5단 팔레트 [deep, sh, base, hi, spec] */
  function matTones(hex, warmShift) {
    const c = toHex(hex, '#808080');
    const [r, , b] = rgbOf(c);
    const lum = lumOf(c);
    const isWarm = warmShift != null ? warmShift : (r >= b + 14);
    const shTint = lum > 0.72 ? (isWarm ? '#7c5c4c' : '#586280') : (isWarm ? '#4c1e1c' : '#1b2242');
    const hiTint = isWarm ? '#fff6de' : '#f2f7ff';
    return [
      mixHex(shadeHex(c, lum > 0.78 ? 0.58 : lum > 0.55 ? 0.46 : 0.40), shTint, lum > 0.72 ? 0.30 : 0.34),
      mixHex(shadeHex(c, lum > 0.78 ? 0.80 : 0.70), shTint, lum > 0.72 ? 0.18 : 0.22),
      c,
      mixHex(c, hiTint, lum > 0.80 ? 0.24 : 0.32),
      mixHex(c, '#ffffff', lum > 0.85 ? 0.55 : 0.68),
    ];
  }
  function softOutline(H, baseHex) {
    const lum = lumOf(baseHex || H[2]);
    if (lum > 0.74) return mixHex(H[0], '#6c5a5c', 0.38);
    if (lum > 0.48) return mixHex(H[0], '#3e282a', 0.40);
    return mixHex(H[0], OUT, 0.45);
  }

  /* ───────── 7대 아키타입 분류 ───────── */
  const CHILD_IDS = ['noah', 'berna', 'karel', 'pika', 'nive', 'bomba', 'kid', 'kidg'];
  const ELDER_F_IDS = ['evelyn', 'marien', 'sybil', 'chroma', 'oldw'];
  const ELDER_M_IDS = ['verdex', 'elm', 'astel', 'dorgan', 'bolt', 'pyros', 'oldm'];
  const MATURE_M_IDS = ['kairon', 'volkan', 'goldy', 'graus', 'gab', 'gordi', 'nocturne'];
  const MATURE_F_IDS = ['vera'];

  function classifyArchetype(s, cid) {
    s = s || {};
    const id = cid || '';
    const isGirl = s.gender === 'girl';
    const isChild = s.age === 'child' || CHILD_IDS.indexOf(id) >= 0;
    if (isChild) return 'child';
    const isOld = s.age === 'old' || ELDER_F_IDS.indexOf(id) >= 0 || ELDER_M_IDS.indexOf(id) >= 0;
    if (isOld && isGirl) return 'elder_f';
    if (isOld && !isGirl) return 'elder_m';
    if (!isGirl && (Boolean(s.beard) || s.build === 'broad' || MATURE_M_IDS.indexOf(id) >= 0)) return 'mature_m';
    if (isGirl && (s.age === 'mature' || MATURE_F_IDS.indexOf(id) >= 0)) return 'mature_f';
    if (isGirl) return 'bishoujo';
    return 'bishounen';
  }

  /* ───────── 아키타입별 정밀 두상·턱선·눈·목·어깨 비율 ───────── */
  const ARCH_SPEC = {
    child:     { oy: 10, headY: 123, topY: 59, chinY: 181, faceW: 51.6, eyeY: 135, eyeGap: 22.0, eyeW: 27.6, eyeH: 25.0, shY: 202, shW: 78,  neckW: 16.0, chinW: 13.8, jawK: 0.74, jawW: 0.84, shape: 'round', lashThick: 1.02, blushBase: 0.30, lipGloss: 0.18 },
    bishoujo:  { oy: 0,  headY: 124, topY: 59, chinY: 185, faceW: 48.2, eyeY: 132, eyeGap: 22.8, eyeW: 29.2, eyeH: 26.2, shY: 203, shW: 85,  neckW: 15.2, chinW: 6.4,  jawK: 0.63, jawW: 0.67, shape: 'oval',  lashThick: 1.22, blushBase: 0.30, lipGloss: 0.36 },
    bishounen: { oy: 0,  headY: 124, topY: 59, chinY: 190, faceW: 50.6, eyeY: 133, eyeGap: 24.0, eyeW: 27.0, eyeH: 19.6, shY: 204, shW: 98,  neckW: 21.0, chinW: 8.2,  jawK: 0.65, jawW: 0.69, shape: 'slim',  lashThick: 0.94, blushBase: 0.08, lipGloss: 0.06 },
    mature_f:  { oy: 0,  headY: 124, topY: 59, chinY: 188, faceW: 49.2, eyeY: 132, eyeGap: 23.2, eyeW: 28.0, eyeH: 22.8, shY: 204, shW: 88,  neckW: 16.6, chinW: 7.4,  jawK: 0.66, jawW: 0.70, shape: 'oval',  lashThick: 1.12, blushBase: 0.24, lipGloss: 0.32 },
    mature_m:  { oy: 0,  headY: 124, topY: 58, chinY: 194, faceW: 54.4, eyeY: 133, eyeGap: 25.0, eyeW: 26.0, eyeH: 18.6, shY: 204, shW: 108, neckW: 25.6, chinW: 11.6, jawK: 0.71, jawW: 0.80, shape: 'oval',  lashThick: 0.86, blushBase: 0.04, lipGloss: 0.04 },
    elder_f:   { oy: 0,  headY: 124, topY: 60, chinY: 186, faceW: 50.2, eyeY: 133, eyeGap: 23.2, eyeW: 26.2, eyeH: 20.6, shY: 204, shW: 88,  neckW: 18.0, chinW: 10.2, jawK: 0.70, jawW: 0.77, shape: 'round', lashThick: 0.88, blushBase: 0.20, lipGloss: 0.14 },
    elder_m:   { oy: 0,  headY: 124, topY: 59, chinY: 193, faceW: 53.8, eyeY: 133, eyeGap: 24.8, eyeW: 25.2, eyeH: 18.2, shY: 205, shW: 102, neckW: 24.0, chinW: 12.0, jawK: 0.72, jawW: 0.82, shape: 'oval',  lashThick: 0.80, blushBase: 0.05, lipGloss: 0.02 },
  };

  /* ───────── 15종 표정 정의 ───────── */
  const FACES = {
    normal: {},
    smile:  { mouth: 'smile', lid: 0.08, blush: 0.26 },
    happy:  { eyes: 'arc', mouth: 'open', blush: 0.56 },
    sad:    { brow: 'sad', lid: 0.16, mouth: 'frown', gloom: 0.20 },
    cry:    { brow: 'sad', lid: 0.18, mouth: 'wave', tears: 1, blush: 0.40 },
    angry:  { brow: 'angry', lid: 0.20, mouth: 'grit', small: 1, anger: 1 },
    shock:  { brow: 'up', wide: 1, small: 1, mouth: 'o', sweat: 1 },
    smirk:  { lid: 0.20, mouth: 'smirk', brow: 'one' },
    blush:  { blush: 1, mouth: 'small', look: -0.62, shy: 1 },
    closed: { eyes: 'closed', mouth: 'flat' },
    hurt:   { eyes: 'squint', mouth: 'grit', brow: 'sad', sweat: 1 },
    tired:  { lid: 0.36, brow: 'sad', mouth: 'flat', hollow: 0.24, bags: 1, sweat: 1 },
    think:  { brow: 'one', look: 0.65, mouth: 'think' },
    empty:  { hollow: 1, mouth: 'flat', gloom: 0.85 },
    cold:   { lid: 0.26, mouth: 'flat', hollow: 0.40, brow: 'cold' },
  };

  /* ───────── 34인 주요 인물 기본 시그니처 (CHAR_SIG) ───────── */
  const CHAR_SIG = {
    hero_boy:  { bg: ['#1b2d3c', '#24474e', '#101d28'], glow: '#6ae8a2', rim: '#c4ffe0', fx: 'spark',   fxCol: '#b8ffd0', orn: 'dawnRing', tilt: -0.020 },
    hero_girl: { bg: ['#1d2f3e', '#284c4f', '#121f28'], glow: '#86f2b4', rim: '#d8ffe8', fx: 'petal',   fxCol: '#ffe6b4', orn: 'dawnRing', tilt: 0.018 },
    serin:     { bg: ['#232a46', '#4a4e74', '#1c1d30'], glow: '#fff6d8', rim: '#fff8e4', fx: 'feather', fxCol: '#fff8e4', orn: 'celestial', tilt: 0.015 },
    kairon:    { bg: ['#26121b', '#52202a', '#160b11'], glow: '#f5b858', rim: '#ffd98e', fx: 'ember',   fxCol: '#ffbe68', orn: 'royalCrest', tilt: -0.016 },
    aurum:     { bg: ['#342514', '#6d4b1e', '#1f160c'], glow: '#ffe680', rim: '#fff2a8', fx: 'dawn',    fxCol: '#fff0a4', orn: 'sunBurst', tilt: -0.015 },
    cassian:   { bg: ['#141628', '#331c2e', '#0d0d1a'], glow: '#e8485c', rim: '#ff96a4', fx: 'petal',   fxCol: '#ff667a', orn: 'slashGlow', tilt: -0.024 },
    nocturne:  { bg: ['#0e0a1a', '#24153a', '#08060f'], glow: '#b06aff', rim: '#cfa4ff', fx: 'smoke',   fxCol: '#a468f2', orn: 'eclipse', tilt: -0.020 },
    graus:     { bg: ['#1f1418', '#422229', '#140c0f'], glow: '#c84a54', rim: '#e09898', fx: 'ember',   fxCol: '#e07a6a', orn: null, tilt: 0.008 },
    lumie:     { bg: ['#253048', '#4e6488', '#1f2438'], glow: '#fff3cc', rim: '#fff7e0', fx: 'feather', fxCol: '#fff8e6', orn: 'saintHalo', tilt: 0.015 },
    edel:      { bg: ['#182440', '#325288', '#11182c'], glow: '#9cd2ff', rim: '#d8eeff', fx: 'frost',   fxCol: '#dff2ff', orn: 'iceCrest', tilt: -0.016 },
    iska:      { bg: ['#16263c', '#2d5072', '#0e1928'], glow: '#bfe8ff', rim: '#e4f6ff', fx: 'frost',   fxCol: '#e6f7ff', orn: 'saintHalo', tilt: 0.010 },
    nive:      { bg: ['#22314a', '#48607e', '#1a2334'], glow: '#ffd6d6', rim: '#e8f4ff', fx: 'frost',   fxCol: '#ffffff', orn: null, tilt: 0.020 },
    rud:       { bg: ['#2b1416', '#5e2420', '#180c0d'], glow: '#ff8a54', rim: '#ffc08a', fx: 'ember',   fxCol: '#ff9658', orn: 'slashGlow', tilt: -0.020 },
    lea:       { bg: ['#2e1818', '#682c24', '#1a0e0e'], glow: '#ffb86a', rim: '#ffd996', fx: 'ember',   fxCol: '#ffd070', orn: 'dawnRing', tilt: -0.016 },
    volkan:    { bg: ['#2a110d', '#6b2814', '#160908'], glow: '#ff8438', rim: '#ffb86a', fx: 'ember',   fxCol: '#ff9c42', orn: null, tilt: -0.010 },
    astel:     { bg: ['#101830', '#243462', '#0a1020'], glow: '#8ab8ff', rim: '#c4dcff', fx: 'star',    fxCol: '#dbe8ff', orn: 'constell', tilt: 0.010 },
    hemia:     { bg: ['#112533', '#204f62', '#0c1822'], glow: '#78e2f0', rim: '#b8f2ff', fx: 'rune',    fxCol: '#a2f0ff', orn: 'runeRing', tilt: 0.018 },
    luce:      { bg: ['#182d46', '#3a5670', '#1a2434'], glow: '#ffda78', rim: '#ffe9a6', fx: 'bubble',  fxCol: '#fff0b8', orn: 'sunBurst', tilt: 0.020 },
    pika:      { bg: ['#2b1e12', '#5c3c1c', '#18100a'], glow: '#ffd65c', rim: '#ffe896', fx: 'spark',   fxCol: '#ffe070', orn: null, tilt: -0.024 },
    goldy:     { bg: ['#2b151e', '#623a18', '#1c100a'], glow: '#ffdc58', rim: '#fff0a4', fx: 'gold',    fxCol: '#ffe478', orn: 'royalCrest', tilt: -0.016 },
    yana:      { bg: ['#261e2e', '#604230', '#1c1412'], glow: '#58cfc4', rim: '#ffd99e', fx: 'star',    fxCol: '#ffe2a6', orn: 'constell', tilt: 0.020 },
    vera:      { bg: ['#1c1230', '#442868', '#120c20'], glow: '#d29eff', rim: '#ecd0ff', fx: 'rune',    fxCol: '#e4b8ff', orn: 'runeRing', tilt: 0.014 },
    viola:     { bg: ['#1e1036', '#4c2274', '#120a22'], glow: '#ffd45a', rim: '#ecc2ff', fx: 'star',    fxCol: '#ffe280', orn: 'runeRing', tilt: -0.020 },
    sybil:     { bg: ['#19152c', '#3c325e', '#100d1c'], glow: '#c8b8f8', rim: '#e4dcff', fx: 'bubble',  fxCol: '#dcd2ff', orn: 'eclipse', tilt: 0.010 },
    lyra:      { bg: ['#17102a', '#3a245e', '#0e0a1a'], glow: '#cfa4ff', rim: '#e8d0ff', fx: 'note',    fxCol: '#e8c4ff', orn: 'constell', tilt: 0.020 },
    bolt:      { bg: ['#191e28', '#384254', '#11141c'], glow: '#9ac6e4', rim: '#d8ecfa', fx: 'gear',    fxCol: '#c6cddc', orn: 'gears', tilt: -0.008 },
    sepia:     { bg: ['#261e1a', '#523c32', '#171210'], glow: '#ffbc78', rim: '#ffd9ac', fx: 'gear',    fxCol: '#e8caa4', orn: 'gears', tilt: 0.016 },
    evelyn:    { bg: ['#162618', '#2f5232', '#0e1910'], glow: '#8ee88a', rim: '#d0f8c4', fx: 'leaf',    fxCol: '#a6f098', orn: null, tilt: 0.014 },
    rolo:      { bg: ['#261838', '#5a2b56', '#1a122e'], glow: '#ff96d2', rim: '#ffd69a', fx: 'spark',   fxCol: '#ffe480', orn: null, tilt: -0.016 },
    bomba:     { bg: ['#2a1a12', '#5c3c22', '#1a100c'], glow: '#ffa44a', rim: '#ffe08a', fx: 'spark',   fxCol: '#ffd068', orn: 'sunBurst', tilt: -0.020 },
    berna:     { bg: ['#2e1928', '#68304c', '#1a0e18'], glow: '#ff9ec2', rim: '#ffd6e6', fx: 'petal',   fxCol: '#ffb8d4', orn: null, tilt: 0.020 },
    karel:     { bg: ['#14243e', '#264d7e', '#0e1828'], glow: '#7cc8ff', rim: '#c8e8ff', fx: 'spark',   fxCol: '#b6e4ff', orn: null, tilt: -0.016 },
    noah:      { bg: ['#1e2634', '#3d4c62', '#141a24'], glow: '#d8e8f8', rim: '#eef4ff', fx: 'dawn',    fxCol: '#eef4ff', orn: null, tilt: 0.014 },
    aurora:    { bg: ['#162a3a', '#2c5864', '#0e1a24'], glow: '#9ef2ff', rim: '#dcfeff', fx: 'star',    fxCol: '#d4f8ff', orn: 'constell', tilt: 0 },
  };

  function defaultSig(s) {
    const baseCol = toHex(s.cape || s.tc || s.eye || '#4a5a8a');
    const cTop = mixHex(shadeHex(baseCol, 0.34), '#121526', 0.48);
    const cMid = mixHex(shadeHex(baseCol, 0.62), '#1e2236', 0.36);
    const cBot = mixHex(shadeHex(baseCol, 0.24), '#0b0c16', 0.56);
    const glow = mixHex(s.eye || baseCol, '#fff4dc', 0.36);
    return { bg: [cTop, cMid, cBot], glow, rim: mixHex(glow, '#ffffff', 0.42), fx: 'star', fxCol: mixHex(glow, '#ffffff', 0.5), orn: null, tilt: s.gender === 'girl' ? 0.014 : -0.014 };
  }

  /* ───────── 배경 분위기 · 상징 장식 · 입자 ───────── */
  function drawBackground(g, sig, seed, cx, headY) {
    const bg = (sig && Array.isArray(sig.bg) && sig.bg.length >= 3) ? sig.bg : ['#1a1e2e', '#2c344f', '#10121e'];
    const glow = (sig && sig.glow) || '#ffe8b8';
    const rim = (sig && sig.rim) || '#fff6e0';
    g.fillStyle = safeGrad(g, 'l', [0, 0, SZ * 0.4, SZ], [[0, bg[0]], [0.55, bg[1]], [1, bg[2]]]);
    g.fillRect(0, 0, SZ, SZ);
    safeAlpha(g, 0.26, () => {
      g.fillStyle = safeGrad(g, 'r', [30, 20, 6, 60, 52, 180], [[0, rim], [0.5, rgba(glow, 0.26)], [1, rgba(bg[0], 0)]]);
      g.fillRect(0, 0, SZ, SZ);
    });
    g.fillStyle = safeGrad(g, 'r', [cx, headY + 12, 10, cx, headY + 14, 120], [
      [0, rgba(glow, 0.46)], [0.46, rgba(glow, 0.16)], [1, rgba(bg[2], 0)],
    ]);
    g.fillRect(0, 0, SZ, SZ);
    drawOrnament(g, sig && sig.orn, glow, rim, cx, headY);
    drawParticles(g, sig && sig.fx, (sig && sig.fxCol) || rim, glow, prng(seed ^ 0x9e3779b9));
  }

  function drawOrnament(g, orn, glow, rim, cx, hy) {
    if (!orn) return;
    if (orn === 'saintHalo' || orn === 'celestial') {
      safeSave(g, () => {
        safeAlpha(g, orn === 'celestial' ? 0.62 : 0.52, () => {
          strokeEll(g, cx, hy - 14, 86, 86, rgba(rim, 0.72), 2.0);
          strokeEll(g, cx, hy - 14, 78, 78, rgba(glow, 0.40), 1.0);
        });
        const rays = orn === 'celestial' ? 12 : 8;
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * Math.PI * 2 - Math.PI / 2;
          const r1 = 80, r2 = (i % 2 === 0 ? 105 : 93);
          safeAlpha(g, i % 2 === 0 ? 0.50 : 0.26, () => {
            g.strokeStyle = rim;
            g.lineWidth = i % 2 === 0 ? 1.8 : 1.0;
            g.beginPath();
            g.moveTo(cx + Math.cos(a) * r1, hy - 14 + Math.sin(a) * r1);
            g.lineTo(cx + Math.cos(a) * r2, hy - 14 + Math.sin(a) * r2);
            g.stroke();
          });
        }
        if (orn === 'celestial') {
          drawStar4(g, cx - 78, hy - 54, 8.8, '#fff9e8', 0.84);
          drawStar4(g, cx + 80, hy - 44, 6.8, '#fff9e8', 0.76);
        }
      });
    } else if (orn === 'royalCrest' || orn === 'sunBurst') {
      safeSave(g, () => {
        const rays = orn === 'sunBurst' ? 16 : 12;
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * Math.PI * 2;
          const r1 = 64, r2 = i % 2 === 0 ? 122 : 92;
          safeAlpha(g, i % 2 === 0 ? 0.22 : 0.11, () => {
            g.strokeStyle = glow;
            g.lineWidth = i % 2 === 0 ? 3.0 : 1.5;
            g.beginPath();
            g.moveTo(cx + Math.cos(a) * r1, hy + Math.sin(a) * r1);
            g.lineTo(cx + Math.cos(a) * r2, hy + Math.sin(a) * r2);
            g.stroke();
          });
        }
        safeAlpha(g, 0.34, () => strokeEll(g, cx, hy, 88, 88, glow, 1.6));
      });
    } else if (orn === 'eclipse') {
      safeSave(g, () => {
        const gr = safeGrad(g, 'r', [cx, hy - 8, 52, cx, hy - 8, 108], [
          [0, rgba(glow, 0.52)], [0.4, rgba(glow, 0.20)], [1, rgba('#08060f', 0)],
        ]);
        fillEll(g, cx, hy - 8, 108, 108, gr);
        fillEll(g, cx, hy - 8, 66, 66, rgba('#0a0714', 0.84));
        strokeEll(g, cx, hy - 8, 67, 67, rgba(rim, 0.72), 2.2);
      });
    } else if (orn === 'runeRing') {
      safeSave(g, () => {
        safeAlpha(g, 0.34, () => {
          strokeEll(g, cx, hy - 4, 92, 92, glow, 1.5);
          safeDash(g, [6, 5]);
          strokeEll(g, cx, hy - 4, 81, 81, rim, 1.1);
          safeDash(g, []);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            fillEll(g, cx + Math.cos(a) * 92, hy - 4 + Math.sin(a) * 92, 2.6, 2.6, rim);
          }
        });
      });
    } else if (orn === 'iceCrest') {
      safeSave(g, () => {
        safeAlpha(g, 0.34, () => {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
            const px = cx + Math.cos(a) * 94, py = hy - 4 + Math.sin(a) * 94;
            g.strokeStyle = rim; g.lineWidth = 1.5;
            g.beginPath(); g.moveTo(cx + Math.cos(a) * 66, hy - 4 + Math.sin(a) * 66); g.lineTo(px, py); g.stroke();
            drawStar4(g, px, py, 5.8, rim, 0.72);
          }
          strokeEll(g, cx, hy - 4, 86, 86, rgba(glow, 0.52), 1.3);
        });
      });
    } else if (orn === 'gears') {
      const drawGear = (gx, gy, r, teeth, col, a) => {
        safeAlpha(g, a, () => {
          g.strokeStyle = col; g.lineWidth = 2.2;
          g.beginPath();
          for (let i = 0; i < teeth * 2; i++) {
            const ang = (i / (teeth * 2)) * Math.PI * 2;
            const rr = i % 2 === 0 ? r : r - 6;
            const x = gx + Math.cos(ang) * rr, y = gy + Math.sin(ang) * rr;
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.closePath(); g.stroke();
          strokeEll(g, gx, gy, r * 0.42, r * 0.42, col, 1.8);
        });
      };
      drawGear(44, 52, 26, 8, rim, 0.28);
      drawGear(218, 86, 20, 7, glow, 0.24);
      drawGear(202, 182, 32, 10, rim, 0.16);
    } else if (orn === 'constell') {
      const pts = [[30, 42], [74, 24], [116, 48], [186, 28], [224, 62], [206, 114], [46, 118]];
      safeAlpha(g, 0.34, () => {
        g.strokeStyle = rim; g.lineWidth = 1.0;
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); g.lineTo(pts[2][0], pts[2][1]);
        g.moveTo(pts[3][0], pts[3][1]); g.lineTo(pts[4][0], pts[4][1]); g.lineTo(pts[5][0], pts[5][1]);
        g.stroke();
        for (const [px, py] of pts) drawStar4(g, px, py, 4.4, rim, 0.85);
      });
    } else if (orn === 'dawnRing') {
      safeAlpha(g, 0.28, () => {
        strokeEll(g, cx, hy - 2, 96, 96, rim, 1.4);
        g.strokeStyle = glow; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(14, 210); qTo(g, cx, 10, 244, 88, 14, 210); g.stroke();
      });
    } else if (orn === 'slashGlow') {
      safeAlpha(g, 0.28, () => {
        g.strokeStyle = safeGrad(g, 'l', [12, 220, 244, 26], [[0, rgba(glow, 0)], [0.5, glow], [1, rgba(rim, 0.9)]]);
        g.lineWidth = 3.2;
        g.beginPath(); g.moveTo(12, 226); qTo(g, 118, 128, 246, 20, 12, 226); g.stroke();
      });
    }
  }

  function drawParticles(g, fx, col, glow, r) {
    const n = fx === 'ember' || fx === 'frost' || fx === 'star' ? 18 : 12;
    for (let i = 0; i < n; i++) {
      const x = r() * SZ, y = r() * SZ;
      if (Math.abs(x - CX) < 52 && y > 62 && y < 182) continue;
      const sz = 1.6 + r() * 3.6;
      const a = 0.26 + r() * 0.56;
      if (fx === 'star' || fx === 'spark' || fx === 'gold' || fx === 'dawn') {
        if (i % 3 === 0) drawStar4(g, x, y, sz * 1.9, col, a);
        else safeAlpha(g, a * 0.85, () => fillEll(g, x, y, sz * 0.55, sz * 0.55, col));
      } else if (fx === 'ember') {
        safeAlpha(g, a, () => {
          fillEll(g, x, y, sz * 0.9, sz * 0.55, col, -0.8);
          fillEll(g, x, y, sz * 0.45, sz * 0.28, '#fff6d8', -0.8);
        });
      } else if (fx === 'frost') {
        safeAlpha(g, a, () => {
          g.strokeStyle = col; g.lineWidth = 1.1;
          for (let k = 0; k < 3; k++) {
            const ang = (k * Math.PI) / 3;
            g.beginPath();
            g.moveTo(x - Math.cos(ang) * sz * 1.3, y - Math.sin(ang) * sz * 1.3);
            g.lineTo(x + Math.cos(ang) * sz * 1.3, y + Math.sin(ang) * sz * 1.3);
            g.stroke();
          }
        });
      } else if (fx === 'petal' || fx === 'leaf') {
        safeAlpha(g, a * 0.9, () => fillEll(g, x, y, sz * 1.4, sz * 0.72, col, r() * Math.PI));
      } else if (fx === 'feather') {
        safeAlpha(g, a * 0.75, () => fillEll(g, x, y, sz * 2.1, sz * 0.58, col, -0.5 + r() * 0.6));
      } else if (fx === 'bubble') {
        safeAlpha(g, a * 0.65, () => {
          strokeEll(g, x, y, sz * 1.2, sz * 1.2, col, 1.1);
          fillEll(g, x - sz * 0.35, y - sz * 0.35, sz * 0.3, sz * 0.3, '#ffffff');
        });
      } else if (fx === 'note') {
        safeAlpha(g, a * 0.85, () => {
          fillEll(g, x, y, 3.2, 2.3, col, -0.3);
          g.strokeStyle = col; g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(x + 2.8, y); g.lineTo(x + 2.8, y - 10); g.lineTo(x + 8, y - 8); g.stroke();
        });
      } else if (fx === 'smoke') {
        safeAlpha(g, a * 0.25, () => fillEll(g, x, y, sz * 4.2, sz * 3.0, glow));
      } else {
        safeAlpha(g, a * 0.75, () => fillEll(g, x, y, sz * 0.75, sz * 0.75, col));
      }
    }
  }

  /* ───────── 얼굴 외곽선 경로 (7대 아키타입별 정밀 두상·턱선) ───────── */
  function traceFacePath(g, cx, topY, fy, chinY, halfW, shape, girl, child, broad, arch) {
    const sp = arch && ARCH_SPEC[arch];
    const chinW = sp ? sp.chinW : (shape === 'round' ? 14 : shape === 'slim' ? (girl ? 5.8 : 7.8) : (girl ? 7.8 : 10.2));
    const jawK = sp ? sp.jawK : (shape === 'round' ? 0.74 : broad ? 0.72 : 0.66);
    const jawY = fy + (chinY - fy) * jawK;
    const templeW = halfW * (arch === 'bishoujo' ? 0.94 : arch === 'child' ? 0.99 : girl ? 0.94 : 0.97);
    const cheekW = halfW * (child || arch === 'child' ? 1.04 : shape === 'round' ? 1.02 : arch === 'mature_m' ? 1.01 : 0.98);
    const jawW = halfW * (sp ? sp.jawW : (shape === 'round' ? 0.84 : shape === 'slim' ? (girl ? 0.62 : 0.68) : (broad ? 0.82 : 0.72)));

    g.moveTo(cx, topY);
    bTo(g, cx + templeW * 0.68, topY, cx + templeW, topY + 20, cx + templeW, fy - 5, cx, topY);
    bTo(g, cx + cheekW, fy + 10, cx + jawW * 1.06, jawY - 12, cx + jawW, jawY, cx + templeW, fy - 5);
    bTo(g, cx + jawW * 0.72, chinY - 7, cx + chinW, chinY, cx, chinY, cx + jawW, jawY);
    bTo(g, cx - chinW, chinY, cx - jawW * 0.72, chinY - 7, cx - jawW, jawY, cx, chinY);
    bTo(g, cx - jawW * 1.06, jawY - 12, cx - cheekW, fy + 10, cx - templeW, fy - 5, cx - jawW, jawY);
    bTo(g, cx - templeW, topY + 20, cx - templeW * 0.68, topY, cx, topY, cx - templeW, fy - 5);
    g.closePath();
  }

  /* ───────── 훅 호출 헬퍼 ───────── */
  function callHook(fn, ctx) {
    if (typeof fn === 'function') return fn(ctx);
    return undefined;
  }

  /* ───────── 사람 초상화 256×256 ───────── */
  function human(look, face, cid) {
    const s = Object.assign({
      gender: 'boy', age: 'teen', skin: 'light', hair: 'short', hc: '#5a3a28',
      eye: '#4a7ad8', top: 'tunic', tc: '#3aa84a', trim: '#e8d8a8',
      hat: null, acc: [], eyeShape: 'round',
    }, look || {});
    s.acc = Array.isArray(s.acc) ? s.acc : [];
    const cv = makeCanvas(SZ, SZ);
    const g = cv.getContext('2d');
    if (!g) return cv;
    g.imageSmoothingEnabled = true;
    try { g.imageSmoothingQuality = 'high'; } catch (_) { /* 무시 */ }
    g.lineCap = 'round';
    g.lineJoin = 'round';

    const archetype = classifyArchetype(s, cid);
    const sp = ARCH_SPEC[archetype] || ARCH_SPEC.bishounen;
    const archHooks = _ext.archetypes[archetype] || null;
    const charOverlay = (cid && _ext.overlays[cid]) || null;

    const girl = s.gender === 'girl';
    const child = archetype === 'child';
    const old = archetype === 'elder_m' || archetype === 'elder_f';
    const broad = s.build === 'broad';
    const maleSharp = archetype === 'bishounen' || archetype === 'mature_m';

    const SK = getSkinPal(s.skin);
    const H = matTones(s.hc);
    const T = matTones(s.tc);
    const TR = matTones(s.trim || '#e8c870', true);
    const E = matTones(s.eye);
    const CC = s.cape ? matTones(s.cape) : null;
    const hOut = softOutline(H, s.hc);

    const sig = (cid && CHAR_SIG[cid]) || defaultSig(s);
    const seed = strHash((cid || '') + s.hair + s.hc + s.tc);

    const oy = sp.oy;
    const headY = sp.headY + oy;
    const topY = sp.topY + oy;
    const chinY = sp.chinY + oy;
    const faceW = broad ? Math.max(sp.faceW, 54.5) : sp.faceW;
    const shY = sp.shY + oy;
    const shW = broad ? Math.max(sp.shW, 108) : sp.shW;
    const neckW = broad ? Math.max(sp.neckW, 26.0) : sp.neckW;
    const shape = s.faceShape || sp.shape;
    const eyeY = sp.eyeY + oy + (child ? 1 : 0);
    const eyeGap = sp.eyeGap;
    const eyeW = sp.eyeW;
    const eyeH = sp.eyeH + (s.eyeBig ? 2.4 : 0) - (s.eyeShape === 'narrow' ? 3.2 : 0);

    const F = s.blind
      ? Object.assign({}, FACES[face] || FACES.normal, { eyes: 'closed', look: 0 })
      : (FACES[face] || FACES.normal);

    const ctx = {
      g, s, face: face || 'normal', F, cid: cid || null, archetype, sig,
      SK, H, T, TR, E, CC, hOut,
      cx: CX, headY, topY, chinY, faceW, eyeY, eyeGap, eyeW, eyeH, shY, shW, oy,
      shape, girl, child, old, broad, maleSharp, pass: 'base', lib: _lib,
    };

    /* 0) 배경 분위기 · 후광 · 장식 · 입자 */
    drawBackground(g, sig, seed, CX, headY);

    /* 1) 뒷머리 · 어깨 · 목 · 의복 + wardrobe('torso') */
    const bodyTilt = (sig && sig.tilt) || 0;
    safeSave(g, () => {
      if (typeof g.translate === 'function' && typeof g.rotate === 'function') {
        g.translate(CX, 224);
        g.rotate(bodyTilt * 0.4);
        g.translate(-CX, -224);
      }

      if (s.hat === 'hood' || s.hat === 'veil') drawHoodBack(g, s, CX, topY, shY, oy);

      drawBackHair(g, s, H, hOut, oy, girl, child, CX, archetype, sig.rim);
      if (CC) drawCapeBack(g, CC, shY, shW, CX);
      drawTorsoBase(g, s, T, TR, SK, CX, shY, shW, girl, broad, sig.rim);
      drawNeck(g, SK, CX, chinY, shY, neckW, archetype, sig.rim);
      drawClothes(g, s, T, TR, SK, CC, CX, shY, shW, girl, broad);

      if (_ext.wardrobe.length) {
        const wCtx = Object.assign({}, ctx, { pass: 'torso' });
        for (let i = 0; i < _ext.wardrobe.length; i++) callHook(_ext.wardrobe[i], wCtx);
      }
    });

    /* 2) 머리 (미세한 3/4 구도와 살아있는 고개 각도) */
    safeSave(g, () => {
      if (typeof g.translate === 'function' && typeof g.rotate === 'function') {
        g.translate(CX, headY + 30);
        g.rotate(bodyTilt);
        g.translate(-CX, -(headY + 30));
      }

      if (archHooks && archHooks.preFace) callHook(archHooks.preFace, Object.assign({}, ctx, { pass: 'preFace' }));

      /* 2a) 귀 + 귓불 투과광 */
      drawEars(g, s, SK, CX, headY + 2, faceW, girl, child);

      /* 2b) 얼굴 실루엣 + 따뜻한 -35° 주광 + 서브서피스 3단 그라데이션 */
      g.fillStyle = safeGrad(g, 'r', [CX - 18, headY - 24, 6, CX + 2, headY + 8, faceW * 1.54], [
        [0, SK.hi], [0.44, SK.base], [0.80, SK.mid], [1, SK.sh],
      ]);
      g.beginPath();
      traceFacePath(g, CX, topY, headY, chinY, faceW, shape, girl, child, broad, archetype);
      g.fill();

      // 얼굴 내부 클리핑: 따뜻한 살구/테라코타 음영, 턱 아래 반사광, 앞머리/모자 그림자, 홍조
      safeClip(g, () => traceFacePath(g, CX, topY, headY, chinY, faceW, shape, girl, child, broad, archetype), () => {
        // 우측 서브서피스 음영
        safeAlpha(g, 0.42, () => {
          g.fillStyle = safeGrad(g, 'l', [CX + faceW * 0.24, headY - 10, CX + faceW + 4, chinY], [
            [0, rgba(SK.sss, 0)], [0.34, rgba(SK.sss, 0.45)], [0.68, SK.mid], [1, SK.sh],
          ]);
          g.beginPath();
          g.moveTo(CX + faceW * 0.56, topY - 4);
          qTo(g, CX + faceW * 0.46, headY + 24, CX + faceW * 0.68, chinY - 22, CX + faceW * 0.56, topY - 4);
          qTo(g, CX + 18, chinY - 4, CX - 4, chinY + 4, CX + faceW * 0.68, chinY - 22);
          g.lineTo(CX + faceW + 24, chinY + 12);
          g.lineTo(CX + faceW + 24, topY - 8);
          g.closePath();
          g.fill();
        });

        // 뺨·관자놀이 부드러운 복숭아빛 전환광
        safeAlpha(g, 0.26, () => {
          fillEll(g, CX - faceW * 0.36, headY + 16, 16, 10.5, SK.hi, -0.22);
          fillEll(g, CX + faceW * 0.48, headY + 16, 14, 18, SK.sss, 0.16);
        });
        // 턱 끝 미세 하단 음영
        safeAlpha(g, 0.24, () => fillEll(g, CX + 5, chinY - 2.5, 19, 6.2, SK.sh));

        if (s.hair !== 'bald' && s.hair !== 'buzz' && s.hair !== 'slick') {
          drawBangShadow(g, s, SK, CX, topY, eyeY, girl, archetype);
        }
        if (s.hat === 'witch' || s.hat === 'hood' || s.hat === 'straw' || s.hat === 'helm') {
          safeAlpha(g, 0.24, () => {
            g.fillStyle = safeGrad(g, 'l', [0, topY, 0, eyeY - 6], [[0, SK.sh], [1, rgba(SK.sh, 0)]]);
            g.fillRect(CX - faceW - 6, topY - 4, (faceW + 6) * 2, eyeY - topY);
          });
        }

        const blushBase = s.blush ? 0.62 : (['angry', 'shock', 'empty', 'cold', 'tired'].indexOf(face) >= 0 ? 0.04 : sp.blushBase);
        const blushAmt = F.blush ? F.blush : blushBase;
        drawBlush(g, CX, eyeY + 25, faceW, SK.blush, blushAmt, !!F.shy, archetype);

        if (F.bags && face === 'tired') {
          for (const side of [-1, 1]) {
            safeAlpha(g, 0.14, () => {
              g.strokeStyle = mixHex(SK.sh, '#8c5a5a', 0.24); g.lineWidth = 1.8;
              g.beginPath();
              const bx = CX + side * (eyeGap - 1);
              g.moveTo(bx - 9, eyeY + 18); qTo(g, bx, eyeY + 22, bx + 9, eyeY + 17, bx - 9, eyeY + 18);
              g.stroke();
            });
          }
        }
      });

      // 우측 턱선·뺨 은은한 역광 림라이트
      safeAlpha(g, 0.36, () => {
        g.strokeStyle = sig.rim; g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(CX + faceW * 0.94, headY + 4);
        qTo(g, CX + faceW * 0.84, chinY - 20, CX + 11, chinY - 2, CX + faceW * 0.94, headY + 4);
        g.stroke();
      });

      // 얼굴 윤곽선 (부드러운 웜 로즈-브라운 라인)
      const jW = sp.jawW;
      const cW = sp.chinW;
      g.strokeStyle = mixHex(SK.mid, SK.line, 0.52); g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(CX + faceW * 0.96, headY - 4);
      bTo(g, CX + faceW * 0.96, headY + 14, CX + faceW * (jW + 0.08), chinY - 20, CX + faceW * jW, chinY - (shape === 'round' ? 20 : 23), CX + faceW * 0.96, headY - 4);
      bTo(g, CX + faceW * (jW - 0.16), chinY - 5, CX + cW, chinY, CX, chinY, CX + faceW * jW, chinY - 23);
      bTo(g, CX - cW, chinY, CX - faceW * (jW - 0.16), chinY - 5, CX - faceW * jW, chinY - (shape === 'round' ? 20 : 23), CX, chinY);
      bTo(g, CX - faceW * (jW + 0.08), chinY - 20, CX - faceW * 0.96, headY + 14, CX - faceW * 0.96, headY - 4, CX - faceW * jW, chinY - 23);
      g.stroke();

      if (archHooks && archHooks.postSkin) callHook(archHooks.postSkin, Object.assign({}, ctx, { pass: 'postSkin' }));

      /* 2c) 눈 · 코 · 입 · 디테일 */
      drawEye(g, CX - eyeGap, eyeY, eyeW, eyeH, E, SK, s, F, false, girl, child, maleSharp, archetype);
      drawEye(g, CX + eyeGap, eyeY, eyeW, eyeH, E, SK, s, F, true, girl, child, maleSharp, archetype);
      drawNose(g, CX, eyeY + eyeH * 0.34, SK, girl, child, maleSharp, archetype);
      drawMouth(g, CX, chinY - (child ? 15.5 : girl ? 17.5 : 19), F, SK, girl, child, archetype, sp.lipGloss);

      if (s.freckles) {
        safeAlpha(g, 0.48, () => {
          g.fillStyle = mixHex(SK.sh, '#8c4428', 0.4);
          for (const [dx, dy, r] of [[-26, 16, 1.4], [-20, 20, 1.2], [-15, 14, 1.2], [15, 14, 1.2], [20, 20, 1.2], [26, 16, 1.4]]) {
            fillEll(g, CX + dx, eyeY + dy, r, r * 0.9, g.fillStyle);
          }
        });
      }
      if (s.mole) {
        const [mx, my] = s.mole === 2 ? [CX + 16, chinY - 12] : [CX + 25, eyeY + 17];
        fillEll(g, mx, my, 1.9, 1.8, SK.deep);
      }
      if (s.scar) {
        g.strokeStyle = '#c45b60'; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(CX + 17, eyeY + 13); qTo(g, CX + 25, eyeY + 24, CX + 32, eyeY + 36, CX + 17, eyeY + 13); g.stroke();
        safeAlpha(g, 0.65, () => {
          g.strokeStyle = '#f8c4c0'; g.lineWidth = 1.1;
          g.beginPath(); g.moveTo(CX + 15.8, eyeY + 13.5); qTo(g, CX + 23.8, eyeY + 24.5, CX + 30.8, eyeY + 36.5, CX + 15.8, eyeY + 13.5); g.stroke();
        });
      }
      if (old) {
        safeAlpha(g, 0.16, () => {
          g.strokeStyle = SK.sh; g.lineWidth = 1.05;
          for (const side of [-1, 1]) {
            g.beginPath();
            g.moveTo(CX + side * 35, eyeY + 2); g.lineTo(CX + side * 40, eyeY + 5);
            g.moveTo(CX + side * 35, eyeY + 6); g.lineTo(CX + side * 39, eyeY + 8.5);
            g.moveTo(CX + side * 13, eyeY + 29); qTo(g, CX + side * 16, eyeY + 35, CX + side * 14, chinY - 17, CX + side * 13, eyeY + 29);
            g.stroke();
          }
        });
      }
      if (s.beard) {
        const handled = archHooks && archHooks.beard ? callHook(archHooks.beard, Object.assign({}, ctx, { pass: 'beard' })) : false;
        if (handled === false || !(archHooks && archHooks.beard)) {
          drawBeard(g, s, CX, eyeY, chinY, faceW, broad, shape);
        }
      }
      if (s.robot) drawRobotMarks(g, CX, headY, faceW);
      if (s.mask) drawMask(g, s, CX, eyeY + 16, chinY, faceW);

      if (archHooks && archHooks.postFeatures) callHook(archHooks.postFeatures, Object.assign({}, ctx, { pass: 'postFeatures' }));
      if (charOverlay) callHook(charOverlay, Object.assign({}, ctx, { pass: 'charOverlay' }));

      /* 2d) 앞머리 + 다층 실크 엔젤링 + postHair + 눈썹 */
      drawFrontHair(g, s, H, hOut, SK, oy, girl, child, CX, topY, eyeY, headY, faceW, sig.rim, archetype);
      if (archHooks && archHooks.postHair) callHook(archHooks.postHair, Object.assign({}, ctx, { pass: 'postHair' }));
      drawBrows(g, CX, eyeY - (girl ? 18 : child ? 16 : 16), eyeGap, F, H, girl, child, maleSharp, old, s, archetype);

      /* 2e) 동물 귀 · 모자 · wardrobe('hat') · 안경 */
      if (s.ears === 'cat' || s.ears === 'fox') drawAnimalEars(g, s, H, hOut, oy, CX, topY);
      if (s.hat) drawHat(g, s, CX, topY, eyeY, headY, faceW, oy, H);
      if (_ext.wardrobe.length) {
        const wCtx = Object.assign({}, ctx, { pass: 'hat' });
        for (let i = 0; i < _ext.wardrobe.length; i++) callHook(_ext.wardrobe[i], wCtx);
      }
      if (s.glasses) drawGlasses(g, CX, eyeY, eyeGap, eyeW, eyeH);

      /* 2f) 감정 기호 */
      if (F.sweat) {
        const sx = CX + faceW - 10, sy = eyeY - 18;
        g.fillStyle = safeGrad(g, 'l', [sx - 4, sy - 6, sx + 4, sy + 9], [[0, '#e8faff'], [0.6, '#84d0ff'], [1, '#4898dc']]);
        g.beginPath();
        g.moveTo(sx, sy - 9); qTo(g, sx + 8, sy + 3, sx, sy + 10, sx, sy - 9); qTo(g, sx - 8, sy + 3, sx, sy - 9, sx, sy + 10); g.fill();
        fillEll(g, sx - 2, sy + 1, 1.8, 3.2, '#ffffff', -0.2);
      }
      if (F.anger) {
        const ax = CX + faceW - 14, ay = eyeY - 36;
        g.strokeStyle = '#ff3a54'; g.lineWidth = 3.0;
        g.beginPath();
        g.moveTo(ax - 7, ay - 7); qTo(g, ax - 1, ay - 1, ax - 7, ay + 7, ax - 7, ay - 7);
        g.moveTo(ax + 7, ay - 7); qTo(g, ax + 1, ay - 1, ax + 7, ay + 7, ax + 7, ay - 7);
        g.stroke();
      }
      if (F.gloom) {
        safeAlpha(g, F.gloom * 0.46, () => {
          g.fillStyle = safeGrad(g, 'l', [0, topY - 10, 0, eyeY + 12], [[0, rgba('#1b1228', 0.84)], [1, rgba('#1b1228', 0)]]);
          g.fillRect(CX - faceW - 6, topY - 6, (faceW + 6) * 2, eyeY - topY + 20);
          g.strokeStyle = rgba('#181024', 0.60); g.lineWidth = 1.5;
          for (let x = CX - faceW + 6; x <= CX + faceW - 6; x += 9) {
            g.beginPath(); g.moveTo(x, topY + 10); g.lineTo(x, eyeY - 4 + ((x * 7) % 14)); g.stroke();
          }
        });
      }
    });

    /* 3) 전경 장신구 + wardrobe('foreground') */
    drawAccs(g, s, CX, headY, shY, faceW, oy, H);
    if (_ext.wardrobe.length) {
      const wCtx = Object.assign({}, ctx, { pass: 'foreground' });
      for (let i = 0; i < _ext.wardrobe.length; i++) callHook(_ext.wardrobe[i], wCtx);
    }

    /* 4) 미세 비네팅 마감 */
    safeAlpha(g, 0.20, () => {
      g.fillStyle = safeGrad(g, 'r', [CX, 120, 90, CX, 128, 178], [[0, rgba('#000000', 0)], [1, '#08050f']]);
      g.fillRect(0, 0, SZ, SZ);
    });

    return cv;
  }

  /* ───────── 이마 앞머리 캐스트 그림자 (가닥 모양 반영) ───────── */
  function drawBangShadow(g, s, SK, cx, topY, eyeY, girl, archetype) {
    safeAlpha(g, archetype === 'child' ? 0.24 : 0.30, () => {
      g.fillStyle = safeGrad(g, 'l', [0, topY + 8, 0, eyeY - 3], [[0, SK.sh], [1, rgba(SK.sss, 0.06)]]);
      g.beginPath();
      g.moveTo(cx - 56, topY);
      g.lineTo(cx + 56, topY);
      g.lineTo(cx + 54, eyeY - 12);
      const wy = s.hair === 'hime' ? eyeY - 11 : girl ? eyeY - 14 : eyeY - 16;
      qTo(g, cx + 34, wy + 13, cx + 18, wy - 1, cx + 54, eyeY - 12);
      qTo(g, cx + 4, wy + 15, cx - 10, wy, cx + 18, wy - 1);
      qTo(g, cx - 26, wy + 13, cx - 54, eyeY - 12, cx - 10, wy);
      g.closePath();
      g.fill();
    });
  }

  /* ───────── 귀 + 귓불 투과광 ───────── */
  function drawEars(g, s, SK, cx, fy, faceW, girl, child) {
    if (s.ears === 'elf') {
      for (const side of [-1, 1]) {
        g.fillStyle = side < 0 ? SK.base : SK.mid;
        g.beginPath();
        g.moveTo(cx + side * (faceW - 6), fy - 6);
        qTo(g, cx + side * (faceW + 24), fy - 18, cx + side * (faceW + 34), fy - 16, cx + side * (faceW - 6), fy - 6);
        qTo(g, cx + side * (faceW + 18), fy + 10, cx + side * (faceW - 4), fy + 16, cx + side * (faceW + 34), fy - 16);
        g.closePath(); g.fill();
        g.strokeStyle = SK.line; g.lineWidth = 1.6; g.stroke();
      }
      return;
    }
    const ry = child ? 12 : girl ? 11.5 : 14;
    for (const side of [-1, 1]) {
      const ex = cx + side * (faceW - 2), ey = fy + 9;
      fillEll(g, ex, ey, 8.0, ry, side < 0 ? SK.base : SK.mid, side * 0.14);
      strokeEll(g, ex, ey, 8.0, ry, SK.line, 1.35, side * 0.14);
      safeAlpha(g, 0.46, () => fillEll(g, ex - side * 1, ey + 1, 3.8, ry * 0.56, SK.sh, side * 0.14));
      // 귓불 따뜻한 투과광
      safeAlpha(g, 0.38, () => fillEll(g, ex + side * 0.6, ey + ry * 0.52, 4.2, 3.2, SK.blush));
    }
  }

  /* ───────── 홍조 ───────── */
  function drawBlush(g, cx, y, faceW, blushCol, amt, shy, archetype) {
    if (amt <= 0.02) return;
    for (const side of [-1, 1]) {
      const bx = cx + side * (faceW * 0.56);
      const rx = archetype === 'child' ? 19.5 : 17.5;
      const ry = archetype === 'child' ? 10.5 : 9.0;
      safeAlpha(g, Math.min(0.66, amt * 0.56), () => {
        g.fillStyle = safeGrad(g, 'r', [bx, y, 2, bx, y, rx], [[0, blushCol], [0.6, rgba(blushCol, 0.35)], [1, rgba(blushCol, 0)]]);
        fillEll(g, bx, y, rx, ry, g.fillStyle);
      });
      if (shy || amt >= 0.88) {
        safeAlpha(g, 0.56, () => {
          g.strokeStyle = mixHex(blushCol, '#e84868', 0.35); g.lineWidth = 1.4;
          for (let i = -1; i <= 1; i++) {
            const lx = bx + i * 5.8;
            g.beginPath(); g.moveTo(lx - 2, y + 4); g.lineTo(lx + 2, y - 3); g.stroke();
          }
        });
      }
    }
    if ((archetype === 'child' || shy) && amt >= 0.30) {
      safeAlpha(g, Math.min(0.32, amt * 0.28), () => fillEll(g, cx, y - 2, 10, 4.2, blushCol));
    }
  }

  /* ───────── 입체 코 (청순·자연스러운 음영) ───────── */
  function drawNose(g, cx, ny, SK, girl, child, maleSharp, archetype) {
    const softFace = girl || child || archetype === 'mature_f' || archetype === 'elder_f';
    const tipY = ny + (child ? 11.5 : softFace ? 14.5 : 18.5);
    if (softFace) {
      safeAlpha(g, 0.36, () => {
        fillEll(g, cx + 0.5, tipY + 0.8, child ? 1.8 : 1.9, 1.0, SK.sh);
      });
      safeAlpha(g, 0.62, () => {
        fillEll(g, cx - 0.8, tipY - 1.2, 1.3, 0.9, '#fff9f5');
      });
      return;
    }
    safeAlpha(g, 0.42, () => {
      g.strokeStyle = SK.hi; g.lineWidth = 1.45;
      g.beginPath(); g.moveTo(cx - 1.4, ny + 2); g.lineTo(cx - 1.0, tipY - 3); g.stroke();
    });
    if (archetype === 'mature_m' || archetype === 'elder_m') {
      safeAlpha(g, 0.24, () => {
        g.fillStyle = SK.mid;
        g.beginPath();
        g.moveTo(cx + 1.2, ny + 2.5); g.lineTo(cx + 4.4, tipY); g.lineTo(cx + 0.6, tipY + 1.6); g.closePath(); g.fill();
      });
    }
    safeAlpha(g, 0.66, () => fillEll(g, cx - 0.8, tipY - 1.4, 1.6, 1.0, '#fff9f4'));
    safeAlpha(g, 0.46, () => {
      g.fillStyle = SK.sh;
      g.beginPath();
      g.moveTo(cx - 2.0, tipY + 1.6); qTo(g, cx + 1.2, tipY + 4.0, cx + 3.6, tipY + 1.2, cx - 2.0, tipY + 1.6); g.closePath(); g.fill();
    });
    void maleSharp;
  }

  /* ───────── 보석 같은 다층 눈동자 (투명한 JRPG Jewel Iris) ───────── */
  function drawEye(g, cx, cy, w, h, E, SK, s, F, right, girl, child, maleSharp, archetype) {
    const dir = right ? 1 : -1;
    const sp = ARCH_SPEC[archetype] || ARCH_SPEC.bishounen;
    const lash = mixHex(OUT, E[0], 0.14);
    const plushLash = archetype === 'bishoujo' || archetype === 'mature_f' || archetype === 'child';

    if (F.eyes === 'arc') {
      g.strokeStyle = lash; g.lineWidth = plushLash ? 4.0 : 3.4;
      g.beginPath(); g.moveTo(cx - w * 0.48, cy + 4); qTo(g, cx, cy - h * 0.42, cx + w * 0.48, cy + 4, cx - w * 0.48, cy + 4); g.stroke();
      if (plushLash) {
        g.lineWidth = 1.7;
        g.beginPath(); g.moveTo(cx + dir * w * 0.44, cy + 2); g.lineTo(cx + dir * w * 0.56, cy - 2); g.stroke();
      }
      return;
    }
    if (F.eyes === 'closed') {
      g.strokeStyle = lash; g.lineWidth = plushLash ? 3.2 : 2.6;
      g.beginPath(); g.moveTo(cx - w * 0.46, cy + 2); qTo(g, cx, cy + h * 0.28, cx + w * 0.46, cy + 2, cx - w * 0.46, cy + 2); g.stroke();
      if (plushLash) {
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(cx + dir * w * 0.42, cy + 3); g.lineTo(cx + dir * w * 0.54, cy + 6.5);
        g.moveTo(cx + dir * w * 0.30, cy + 5.2); g.lineTo(cx + dir * w * 0.39, cy + 8.0);
        g.stroke();
      }
      return;
    }
    if (F.eyes === 'squint') {
      g.strokeStyle = lash; g.lineWidth = 3.0;
      g.beginPath(); g.moveTo(cx + dir * w * 0.42, cy - 5); g.lineTo(cx - dir * w * 0.36, cy + 2); g.lineTo(cx + dir * w * 0.42, cy + 9); g.stroke();
      return;
    }

    const sharp = s.eyeShape === 'sharp' || maleSharp;
    const cat = s.eyeShape === 'cat';
    const droopy = s.eyeShape === 'droopy';
    const sleepy = s.eyeShape === 'sleepy';
    const lidK = F.wide ? -0.10 : (F.lid || 0) + (sleepy ? 0.20 : 0);
    const topY = cy - h * 0.5 + h * lidK;
    const botY = cy + h * 0.5;
    const outerX = cx + dir * w * 0.51;
    const innerX = cx - dir * w * 0.47;
    const outerTopY = topY + (droopy ? 3.5 : cat ? -3.2 : sharp ? -1.6 : 0.4);
    const innerTopY = topY + (sharp ? 2.4 : 1.0);

    const traceSclera = () => {
      g.moveTo(innerX, innerTopY + 3);
      qTo(g, cx, topY - h * 0.22, outerX, outerTopY + 2, innerX, innerTopY + 3);
      qTo(g, cx + dir * w * 0.12, botY + h * 0.14, innerX, innerTopY + 3, outerX, outerTopY + 2);
      g.closePath();
    };

    // 맑고 따뜻한 흰자
    g.fillStyle = '#fffdfb';
    g.beginPath(); traceSclera(); g.fill();
    safeAlpha(g, 0.34, () => fillEll(g, innerX + dir * 2.0, innerTopY + 3.0, 2.0, 1.5, '#ea9aa2'));

    const icx = cx + (F.look ? F.look * 4.8 : 0) - dir * 1.0;
    const icy = (topY + botY) * 0.5 + (girl || child ? 0.8 : 0.4);
    const irx = F.small ? 5.8 : (archetype === 'bishoujo' ? 10.7 : child ? 10.4 : archetype === 'mature_f' ? 10.1 : 9.1);
    const iry = F.small ? 7.2 : (archetype === 'bishoujo' ? 12.1 : child ? 11.4 : archetype === 'mature_f' ? 11.2 : 9.5);

    const drawIrisContent = () => {
      // 상단 눈꺼풀 투영 음영 (부드럽고 맑게)
      g.fillStyle = safeGrad(g, 'l', [0, topY - 2, 0, topY + h * 0.34], [[0, rgba('#8a82a4', 0.34)], [1, rgba('#8a82a4', 0)]]);
      g.fillRect(cx - w, topY - 4, w * 2, h * 0.40);

      // 투명한 보석 홍채 그라데이션 (밝은 금/하늘색도 맑고 깊이 있게)
      const richCore = lumOf(E[2]) > 0.68 ? mixHex(E[2], shadeHex(E[1], 0.82), 0.34) : E[2];
      const i0 = F.hollow ? '#2e2a40' : mixHex(E[0], OUT, 0.52);
      const i1 = F.hollow ? '#3d3752' : mixHex(E[0], E[1], 0.52);
      const i2 = F.hollow ? '#47415c' : richCore;
      const i3 = F.hollow ? '#544d6b' : mixHex(richCore, E[3], 0.55);
      const i4 = F.hollow ? '#665e80' : E[4];
      g.fillStyle = safeGrad(g, 'l', [icx, icy - iry, icx, icy + iry], [
        [0, i0], [0.28, i1], [0.56, i2], [0.84, i3], [1, i4],
      ]);
      fillEll(g, icx, icy, irx, iry, g.fillStyle);

      if (!F.hollow || F.hollow < 0.70) {
        // 하단 25% 맑은 발광 반달 (절제되고 투명하게)
        safeAlpha(g, plushLash ? 0.68 : 0.54, () => {
          g.fillStyle = safeGrad(g, 'r', [icx, icy + iry * 0.48, 1, icx, icy + iry * 0.42, irx * 0.72], [
            [0, mixHex(E[4], '#ffffff', 0.48)], [0.58, E[3]], [1, rgba(E[2], 0)],
          ]);
          fillEll(g, icx, icy + iry * 0.42, irx * 0.62, iry * 0.34, g.fillStyle);
        });

        // 심부 동공
        fillEll(g, icx, icy - 0.8, irx * 0.40, iry * 0.44, mixHex(E[0], '#0a0614', 0.80));

        // 극미세 홍채 방사선 (투명감 방해 없도록 alpha 0.10)
        safeAlpha(g, 0.10, () => {
          g.strokeStyle = E[4]; g.lineWidth = 0.85;
          for (let i = -2; i <= 2; i++) {
            const a = Math.PI / 2 + i * 0.34;
            g.beginPath();
            g.moveTo(icx + Math.cos(a) * irx * 0.46, icy + Math.sin(a) * iry * 0.46);
            g.lineTo(icx + Math.cos(a) * irx * 0.86, icy + Math.sin(a) * iry * 0.84);
            g.stroke();
          }
        });
      }

      // 깔끔하고 또렷한 홍채 림
      strokeEll(g, icx, icy, irx, iry, rgba(mixHex(E[0], '#12081a', 0.48), 0.76), plushLash ? 1.5 : 1.35);

      if (!F.hollow || F.hollow < 0.75) {
        // 선명한 원형 캐치라이트 큰 것 1개 + 작은 것 1개
        fillEll(g, icx - irx * 0.38, icy - iry * 0.34, plushLash ? 3.8 : 3.0, plushLash ? 4.0 : 3.0, '#ffffff', -0.18);
        fillEll(g, icx + irx * 0.40, icy + iry * 0.36, plushLash ? 1.9 : 1.5, plushLash ? 1.9 : 1.5, '#ffffff');
      }

      // 홍채 상단 부드러운 깊음 음영
      g.fillStyle = safeGrad(g, 'l', [0, topY - 2, 0, topY + iry * 0.62], [[0, rgba(mixHex(E[0], '#160a22', 0.55), 0.46)], [1, rgba(E[0], 0)]]);
      g.fillRect(icx - irx - 2, topY - 4, (irx + 2) * 2, iry * 0.72);
    };

    if (!safeClip(g, traceSclera, drawIrisContent)) {
      fillEll(g, icx, icy, irx, iry, E[2]);
      fillEll(g, icx - 3, icy - 3, 2.6, 2.6, '#ffffff');
    }

    // 아주 섬세한 쌍꺼풀 라인
    safeAlpha(g, plushLash ? 0.28 : 0.20, () => {
      g.strokeStyle = SK.deep; g.lineWidth = 0.95;
      g.beginPath(); g.moveTo(innerX + dir * 3, innerTopY - 3.8); qTo(g, cx, topY - h * 0.29, outerX - dir * 2, outerTopY - 4.2, innerX + dir * 3, innerTopY - 3.8); g.stroke();
    });

    // 상단 탄력 있는 아이라인(윗속눈썹) — 중앙 두툼, 양끝 우아하게 테이퍼
    const wing = plushLash ? 5.6 : 3.2;
    const lw = sp.lashThick;
    g.fillStyle = lash;
    g.beginPath();
    g.moveTo(innerX - dir * 1.2, innerTopY + 3.0);
    qTo(g, cx, topY - h * (0.35 + (lw - 1) * 0.06), outerX + dir * wing, outerTopY - (plushLash ? 1.4 : 0.1), innerX - dir * 1.2, innerTopY + 3.0);
    qTo(g, outerX - dir * 1.6, outerTopY + (plushLash ? 3.2 : 2.2), cx, topY - h * 0.14, outerX + dir * wing, outerTopY - (plushLash ? 1.4 : 0.1));
    qTo(g, innerX + dir * 4, innerTopY + 1.8, innerX - dir * 1.2, innerTopY + 3.0, cx, topY - h * 0.14);
    g.closePath(); g.fill();
    if (plushLash) {
      g.strokeStyle = lash; g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(outerX + dir * 0.6, outerTopY + 0.6); g.lineTo(outerX + dir * 6.0, outerTopY - 2.6);
      g.stroke();
    }

    // 극미세 하단 아이라인 (다크서클/피곤함 방지, 바깥쪽만 옅게)
    safeAlpha(g, 0.24, () => {
      g.strokeStyle = mixHex(SK.deep, lash, 0.28); g.lineWidth = 1.05;
      g.beginPath();
      g.moveTo(outerX - dir * 2.5, botY - 0.6);
      qTo(g, cx + dir * 3, botY + 1.6, innerX + dir * 10, botY - 0.5, outerX - dir * 2.5, botY - 0.6);
      g.stroke();
    });

    if (F.tears) {
      safeAlpha(g, 0.86, () => {
        g.fillStyle = safeGrad(g, 'l', [0, botY - 4, 0, botY + 2], [[0, rgba('#d8f4ff', 0.2)], [1, '#e8faff']]);
        fillEll(g, cx, botY - 1.5, w * 0.38, 3.2, g.fillStyle);
      });
      const tx = cx + dir * (w * 0.22);
      g.fillStyle = safeGrad(g, 'l', [tx, botY, tx, botY + 30], [[0, rgba('#b8e8ff', 0.82)], [0.7, '#e4f8ff'], [1, '#ffffff']]);
      g.beginPath();
      g.moveTo(tx - 2.0, botY);
      qTo(g, tx - 5, botY + 22, tx + dir * 2, botY + 29, tx - 2.0, botY);
      qTo(g, tx + 5, botY + 22, tx + 2.0, botY, tx + dir * 2, botY + 29);
      g.closePath(); g.fill();
      fillEll(g, tx - 0.6 + dir * 1.4, botY + 24, 1.5, 2.2, '#ffffff');
    }
  }

  /* ───────── 눈썹 (부드럽고 세련된 아치) ───────── */
  function drawBrows(g, cx, y, gap, F, H, girl, child, maleSharp, old, s, archetype) {
    const col = mixHex(H[0], lumOf(H[2]) > 0.7 ? '#6c5a5c' : OUT, 0.26);
    const thick = archetype === 'elder_m' ? 3.8 : old ? 3.2 : archetype === 'mature_m' ? 3.4 : maleSharp ? 2.8 : archetype === 'bishoujo' ? 1.8 : child ? 2.0 : girl ? 2.0 : 2.3;
    const by = y + (girl || child ? 1.5 : 0.8);
    for (const side of [-1, 1]) {
      const ix = cx + side * (gap - 12.0);
      const ox = cx + side * (gap + (girl ? 13.0 : 15.0));
      let iy = by, my = by - (girl ? 4.4 : 3.6), oy = by + (girl ? 1.0 : -0.8);
      if (F.brow === 'angry') { iy += 8.5; my += 1; oy -= 4; }
      else if (F.brow === 'sad') { iy -= 4.5; my -= 2.5; oy += 5.5; }
      else if (F.brow === 'up') { iy -= 7.5; my -= 9; oy -= 4.5; }
      else if (F.brow === 'one' && side > 0) { iy -= 5.5; my -= 8.5; oy -= 3.5; }
      else if (F.brow === 'cold') { iy += 2.8; my += 1; oy -= 1; }
      else if (s.eyeShape === 'sharp' && !F.brow) { iy += 2.8; oy -= 1.8; }
      safeAlpha(g, archetype === 'bishoujo' || child ? 0.66 : 0.78, () => {
        g.strokeStyle = col; g.lineWidth = thick;
        g.beginPath(); g.moveTo(ix, iy); qTo(g, (ix + ox) * 0.5, my, ox, oy, ix, iy); g.stroke();
      });
    }
  }

  /* ───────── 입체 입술 (큐피드 보우 + 아랫입술 윤기 / 15종 표정) ───────── */
  function drawMouth(g, cx, y, F, SK, girl, child, archetype, lipGloss) {
    const lineCol = mixHex(SK.deep, '#7c2e38', 0.44);
    const lip = SK.lip;
    const gloss = lipGloss == null ? (girl ? 0.36 : 0.08) : lipGloss;
    const drawLipShading = (cy, w) => {
      if (gloss <= 0.14) {
        safeAlpha(g, 0.24, () => fillEll(g, cx, cy + 4.0, w * 0.46, 1.8, SK.sh));
        return;
      }
      // 큐피드 보우 상단 음영 + 아랫입술 볼륨 + 투명 윤기
      safeAlpha(g, gloss * 0.62, () => {
        fillEll(g, cx - w * 0.22, cy - 0.6, w * 0.26, 1.6, lip);
        fillEll(g, cx + w * 0.22, cy - 0.6, w * 0.26, 1.6, lip);
      });
      safeAlpha(g, gloss * 0.78, () => fillEll(g, cx, cy + 3.6, w * 0.56, 2.3, lip));
      safeAlpha(g, Math.min(0.65, gloss * 1.15), () => fillEll(g, cx - 1.2, cy + 3.1, w * 0.24, 0.95, '#fff6f4'));
    };

    switch (F.mouth) {
      case 'smile':
        g.strokeStyle = lineCol; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(cx - 11, y - 2); qTo(g, cx, y + 7, cx + 11, y - 2, cx - 11, y - 2); g.stroke();
        drawLipShading(y + 1.5, 11);
        break;
      case 'open':
        g.fillStyle = '#8b293b';
        g.beginPath();
        g.moveTo(cx - 12, y - 4); qTo(g, cx, y - 2, cx + 12, y - 4, cx - 12, y - 4);
        qTo(g, cx + 9, y + 13, cx, y + 13, cx + 12, y - 4);
        qTo(g, cx - 9, y + 13, cx - 12, y - 4, cx, y + 13);
        g.closePath(); g.fill();
        fillEll(g, cx, y + 8.5, 7.5, 4.2, '#f48698');
        g.fillStyle = '#fff9f8'; g.fillRect(cx - 8, y - 3.5, 16, 3.0);
        g.strokeStyle = lineCol; g.lineWidth = 1.9;
        g.beginPath(); g.moveTo(cx - 12, y - 4); qTo(g, cx, y - 2, cx + 12, y - 4, cx - 12, y - 4); g.stroke();
        break;
      case 'frown':
        g.strokeStyle = lineCol; g.lineWidth = 2.1;
        g.beginPath(); g.moveTo(cx - 9.5, y + 4); qTo(g, cx, y - 3, cx + 9.5, y + 4, cx - 9.5, y + 4); g.stroke();
        if (gloss > 0.14) safeAlpha(g, gloss * 0.45, () => fillEll(g, cx, y + 3.4, 5.2, 1.5, lip));
        break;
      case 'wave':
        g.strokeStyle = lineCol; g.lineWidth = 2.1;
        g.beginPath(); g.moveTo(cx - 10, y + 2); bTo(g, cx - 4, y - 4, cx + 4, y + 6, cx + 10, y + 1, cx - 10, y + 2); g.stroke();
        break;
      case 'grit':
        g.fillStyle = '#fff9f8';
        g.beginPath(); rRect(g, cx - 12, y - 4, 24, 8.5, 3.5); g.fill();
        g.strokeStyle = lineCol; g.lineWidth = 2.0; g.stroke();
        g.beginPath(); g.moveTo(cx - 11, y + 0.2); g.lineTo(cx + 11, y + 0.2); g.stroke();
        break;
      case 'o':
        fillEll(g, cx, y + 2, 5.2, 6.6, '#7a2234');
        fillEll(g, cx, y + 4.2, 3.0, 2.3, '#ef8094');
        strokeEll(g, cx, y + 2, 5.2, 6.6, lineCol, 1.7);
        break;
      case 'flat':
        g.strokeStyle = lineCol; g.lineWidth = 2.0;
        g.beginPath(); g.moveTo(cx - 8.5, y); g.lineTo(cx + 8.5, y); g.stroke();
        drawLipShading(y, 8.5);
        break;
      case 'smirk':
        g.strokeStyle = lineCol; g.lineWidth = 2.1;
        g.beginPath(); g.moveTo(cx - 8.5, y + 1); qTo(g, cx + 4, y + 2, cx + 12, y - 4.5, cx - 8.5, y + 1); g.stroke();
        safeAlpha(g, 0.36, () => fillEll(g, cx + 12.6, y - 4.5, 1.5, 1.8, SK.sh));
        break;
      case 'small':
        g.strokeStyle = lineCol; g.lineWidth = 1.9;
        g.beginPath(); g.moveTo(cx - 4.2, y); qTo(g, cx, y + 2, cx + 4.2, y, cx - 4.2, y); g.stroke();
        if (gloss > 0.14) safeAlpha(g, gloss * 0.52, () => fillEll(g, cx, y + 2.6, 3.2, 1.3, lip));
        break;
      case 'think':
        g.strokeStyle = lineCol; g.lineWidth = 2.0;
        g.beginPath(); g.moveTo(cx - 6.5, y + 1); qTo(g, cx, y - 2, cx + 7.5, y + 1, cx - 6.5, y + 1); g.stroke();
        break;
      default: {
        const mw = child ? 6.0 : archetype === 'bishoujo' ? 7.6 : 8.2;
        g.strokeStyle = girl ? mixHex(lip, lineCol, 0.36) : lineCol; g.lineWidth = 2.05;
        g.beginPath(); g.moveTo(cx - mw, y); qTo(g, cx, y + (girl ? 2.6 : 0.8), cx + mw, y - (girl ? 1.1 : 0.2), cx - mw, y); g.stroke();
        drawLipShading(y, mw);
        break;
      }
    }
  }

  /* ───────── 기본 수염 (아키타입 beard 훅 미등록 시 폴백) ───────── */
  function drawBeard(g, s, cx, eyeY, chinY, faceW, broad, shape) {
    const bc = matTones(s.beard);
    const out = softOutline(bc, s.beard);
    g.fillStyle = safeGrad(g, 'l', [cx - 32, chinY - 26, cx + 32, chinY + 18], [[0, bc[3]], [0.5, bc[2]], [1, bc[0]]]);
    g.beginPath();
    g.moveTo(cx - faceW + 2, eyeY + 12);
    qTo(g, cx - faceW + 4, chinY + 2, cx, chinY + (broad ? 18 : 13), cx - faceW + 2, eyeY + 12);
    qTo(g, cx + faceW - 4, chinY + 2, cx + faceW - 2, eyeY + 12, cx, chinY + (broad ? 18 : 13));
    qTo(g, cx + faceW - 8, chinY - 12, cx + 16, chinY - 24, cx + faceW - 2, eyeY + 12);
    g.lineTo(cx - 16, chinY - 24);
    qTo(g, cx - faceW + 8, chinY - 12, cx - faceW + 2, eyeY + 12, cx - 16, chinY - 24);
    g.closePath();
    g.fill();
    g.strokeStyle = out; g.lineWidth = 1.5; g.stroke();
    // 수염 결 하이라이트
    safeAlpha(g, 0.32, () => {
      g.strokeStyle = bc[3]; g.lineWidth = 1.2;
      for (let i = -3; i <= 3; i++) {
        g.beginPath();
        g.moveTo(cx + i * 9, chinY - 12);
        qTo(g, cx + i * 8, chinY + 2, cx + i * 6, chinY + (broad ? 15 : 10), cx + i * 9, chinY - 12);
        g.stroke();
      }
    });
    g.fillStyle = bc[2];
    g.beginPath();
    g.moveTo(cx, chinY - 26);
    qTo(g, cx - 14, chinY - 28, cx - 22, chinY - 18, cx, chinY - 26);
    qTo(g, cx - 10, chinY - 16, cx, chinY - 20, cx - 22, chinY - 18);
    qTo(g, cx + 10, chinY - 16, cx + 22, chinY - 18, cx, chinY - 20);
    qTo(g, cx + 14, chinY - 28, cx, chinY - 26, cx + 22, chinY - 18);
    g.closePath(); g.fill();
    safeAlpha(g, 0.72, () => {
      g.strokeStyle = '#6c3438'; g.lineWidth = 2.0;
      g.beginPath(); g.moveTo(cx - 8, chinY - 18); qTo(g, cx, chinY - 16, cx + 8, chinY - 18, cx - 8, chinY - 18); g.stroke();
    });
    void shape;
  }

  function drawRobotMarks(g, cx, fy, faceW) {
    safeAlpha(g, 0.72, () => {
      g.strokeStyle = '#7e8fa8'; g.lineWidth = 1.5;
      for (const side of [-1, 1]) {
        g.beginPath(); g.moveTo(cx + side * (faceW - 14), fy + 24); g.lineTo(cx + side * (faceW - 25), fy + 38); g.stroke();
        fillEll(g, cx + side * (faceW + 2), fy + 10, 6.0, 10.5, '#b8c4d8');
        strokeEll(g, cx + side * (faceW + 2), fy + 10, 6.0, 10.5, '#4c5a70', 1.4);
        fillEll(g, cx + side * (faceW + 2), fy + 10, 2.6, 2.6, '#ffb86a');
      }
    });
  }

  function drawMask(g, s, cx, topY, chinY, faceW) {
    const mc = matTones(typeof s.mask === 'string' ? s.mask : (s.hatC || '#2e2640'));
    g.fillStyle = safeGrad(g, 'l', [cx - faceW, topY, cx + faceW, chinY], [[0, mc[3]], [0.55, mc[2]], [1, mc[0]]]);
    g.beginPath();
    g.moveTo(cx - faceW - 1, topY + 2);
    qTo(g, cx, topY - 4, cx + faceW + 1, topY + 2, cx - faceW - 1, topY + 2);
    qTo(g, cx + faceW * 0.85, chinY - 6, cx, chinY + 6, cx + faceW + 1, topY + 2);
    qTo(g, cx - faceW * 0.85, chinY - 6, cx - faceW - 1, topY + 2, cx, chinY + 6);
    g.closePath(); g.fill();
    g.strokeStyle = mc[0]; g.lineWidth = 1.9; g.stroke();
    safeAlpha(g, 0.45, () => {
      g.strokeStyle = mc[4]; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(cx - faceW + 6, topY + 2); qTo(g, cx, topY - 2, cx + faceW - 6, topY + 2, cx - faceW + 6, topY + 2); g.stroke();
    });
  }

  /* ───────── 후드/베일 뒷면 깊은 그늘 ───────── */
  function drawHoodBack(g, s, cx, topY, shY, oy) {
    const hc = matTones(s.hatC || '#4c3c68');
    const out = softOutline(hc, s.hatC);
    g.fillStyle = safeGrad(g, 'l', [cx - 86, topY, cx + 86, 250], [[0, hc[3]], [0.5, hc[2]], [1, hc[0]]]);
    g.strokeStyle = out; g.lineWidth = 2.0;
    if (s.hat === 'veil') {
      g.beginPath();
      g.moveTo(cx - 72, topY + 20 + oy);
      bTo(g, cx - 102, 134, cx - 108, 212, cx - 100, 258, cx - 72, topY + 20 + oy);
      g.lineTo(cx + 100, 258);
      bTo(g, cx + 108, 212, cx + 102, 134, cx + 72, topY + 20 + oy, cx + 100, 258);
      bTo(g, cx + 56, topY - 26, cx - 56, topY - 26, cx - 72, topY + 20 + oy, cx + 72, topY + 20 + oy);
      g.closePath(); g.fill(); g.stroke();
    } else {
      g.beginPath();
      g.moveTo(cx, topY - 30);
      bTo(g, cx + 96, topY - 14, cx + 96, 152, cx + 78, shY + 26, cx, topY - 30);
      g.lineTo(cx - 78, shY + 26);
      bTo(g, cx - 96, 152, cx - 96, topY - 14, cx, topY - 30, cx - 78, shY + 26);
      g.closePath(); g.fill(); g.stroke();
      fillEll(g, cx, topY + 62, 66, 72, mixHex(hc[0], '#0c0814', 0.45));
    }
  }

  /* ───────── 초고디테일 다층 뒷머리 ───────── */
  function drawBackHair(g, s, H, hOut, oy, girl, child, cx, archetype, rimCol) {
    const st = s.hair;
    const grad = safeGrad(g, 'l', [cx - 46, 40, cx + 46, 256], [[0, H[2]], [0.44, H[1]], [1, H[0]]]);
    g.fillStyle = grad; g.strokeStyle = hOut; g.lineWidth = 1.85;

    const addBackStrands = (xSpread, y0, y1) => {
      safeAlpha(g, 0.34, () => {
        g.strokeStyle = H[3]; g.lineWidth = 2.0;
        for (const side of [-1, 1]) {
          g.beginPath();
          g.moveTo(cx + side * (xSpread - 6), y0);
          qTo(g, cx + side * (xSpread + 4), (y0 + y1) * 0.5, cx + side * (xSpread - 2), y1, cx + side * (xSpread - 6), y0);
          g.stroke();
        }
      });
      safeAlpha(g, 0.28, () => {
        g.strokeStyle = rimCol || H[4]; g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(cx + xSpread + 10, y0 + 26);
        qTo(g, cx + xSpread + 16, (y0 + y1) * 0.55, cx + xSpread + 10, y1 - 8, cx + xSpread + 10, y0 + 26);
        g.stroke();
      });
    };

    if (st === 'long' || st === 'hime') {
      g.beginPath();
      g.moveTo(cx - 56, 76 + oy);
      bTo(g, cx - 80, 134, cx - 86, 200, cx - 84, 258, cx - 56, 76 + oy);
      g.lineTo(cx + 84, 258);
      bTo(g, cx + 86, 200, cx + 80, 134, cx + 56, 76 + oy, cx + 84, 258);
      g.closePath(); g.fill(); g.stroke();
      // 내부 그늘
      safeAlpha(g, 0.42, () => fillEll(g, cx, 210 + oy, 54, 48, H[0]));
      addBackStrands(68, 128 + oy, 252);
    } else if (st === 'wavy') {
      g.beginPath();
      g.moveTo(cx - 56, 78 + oy);
      bTo(g, cx - 84, 120, cx - 66, 160, cx - 86, 202, cx - 56, 78 + oy);
      qTo(g, cx - 94, 232, cx - 80, 258, cx - 86, 202);
      g.lineTo(cx + 80, 258);
      qTo(g, cx + 94, 232, cx + 86, 202, cx + 80, 258);
      bTo(g, cx + 66, 160, cx + 84, 120, cx + 56, 78 + oy, cx + 86, 202);
      g.closePath(); g.fill(); g.stroke();
      safeAlpha(g, 0.36, () => fillEll(g, cx, 212 + oy, 52, 46, H[0]));
      addBackStrands(69, 134 + oy, 250);
    } else if (st === 'bob') {
      g.beginPath();
      g.moveTo(cx - 56, 86 + oy);
      bTo(g, cx - 74, 132, cx - 74, 182 + oy, cx - 42, 196 + oy, cx - 56, 86 + oy);
      g.lineTo(cx + 42, 196 + oy);
      bTo(g, cx + 74, 182 + oy, cx + 74, 132, cx + 56, 86 + oy, cx + 42, 196 + oy);
      g.closePath(); g.fill(); g.stroke();
      addBackStrands(60, 122 + oy, 186 + oy);
    } else if (st === 'pony') {
      g.beginPath();
      g.moveTo(cx + 38, 66 + oy);
      bTo(g, cx + 94, 86 + oy, cx + 104, 162, cx + 82, 232, cx + 38, 66 + oy);
      qTo(g, cx + 64, 196, cx + 54, 124, cx + 82, 232);
      g.closePath(); g.fill(); g.stroke();
      safeAlpha(g, 0.48, () => {
        g.strokeStyle = H[3]; g.lineWidth = 2.6;
        g.beginPath(); g.moveTo(cx + 56, 86 + oy); qTo(g, cx + 86, 128, cx + 78, 186, cx + 56, 86 + oy); g.stroke();
      });
    } else if (st === 'twin') {
      for (const side of [-1, 1]) {
        g.fillStyle = grad;
        g.strokeStyle = hOut;
        g.lineWidth = 1.85;
        g.beginPath();
        g.moveTo(cx + side * 44, 68 + oy);
        bTo(g, cx + side * 106, 96 + oy, cx + side * 112, 182, cx + side * 82, 246, cx + side * 44, 68 + oy);
        qTo(g, cx + side * 74, 196, cx + side * 54, 118, cx + side * 82, 246);
        g.closePath(); g.fill(); g.stroke();
        safeAlpha(g, 0.36, () => {
          g.strokeStyle = H[3]; g.lineWidth = 2.1;
          g.beginPath(); g.moveTo(cx + side * 66, 92 + oy); qTo(g, cx + side * 94, 146, cx + side * 82, 212, cx + side * 66, 92 + oy); g.stroke();
        });
      }
      if (s.ribbon && !s.hat) {
        const rc = matTones(s.ribbon, true);
        for (const side of [-1, 1]) {
          fillEll(g, cx + side * 56, 72 + oy, 10, 6.4, rc[2], side * -0.4);
          fillEll(g, cx + side * 44, 65 + oy, 9, 6.2, rc[3], side * 0.35);
          fillEll(g, cx + side * 50, 68 + oy, 4.4, 4.4, rc[1]);
        }
      }
    } else if (st === 'bun') {
      fillEll(g, cx, 38 + oy, 26, 22, grad);
      strokeEll(g, cx, 38 + oy, 26, 22, hOut, 1.9);
      safeAlpha(g, 0.52, () => fillEll(g, cx - 7, 30 + oy, 12, 6, H[3], -0.3));
    } else if (st === 'braid') {
      g.beginPath();
      g.moveTo(cx - 54, 80 + oy);
      qTo(g, cx - 72, 146, cx - 60, 196, cx - 54, 80 + oy);
      g.lineTo(cx + 60, 196);
      qTo(g, cx + 72, 146, cx + 54, 80 + oy, cx + 60, 196);
      g.closePath(); g.fill(); g.stroke();
    } else if (st === 'shaggy' || st === 'messy' || st === 'spiky' || st === 'curly') {
      if (girl) {
        g.beginPath();
        g.moveTo(cx - 56, 84 + oy);
        qTo(g, cx - 74, 146, cx - 66, 204, cx - 56, 84 + oy);
        g.lineTo(cx + 66, 204);
        qTo(g, cx + 74, 146, cx + 56, 84 + oy, cx + 66, 204);
        g.closePath(); g.fill(); g.stroke();
        addBackStrands(62, 120 + oy, 192);
      } else if (st === 'shaggy') {
        g.beginPath();
        g.moveTo(cx - 52, 118 + oy);
        qTo(g, cx - 66, 174, cx - 50, 196, cx - 52, 118 + oy);
        g.lineTo(cx + 50, 196);
        qTo(g, cx + 66, 174, cx + 52, 118 + oy, cx + 50, 196);
        g.closePath(); g.fill();
      }
    } else if (girl && ['short', 'buzz', 'slick', 'bald'].indexOf(st) < 0) {
      g.beginPath();
      g.moveTo(cx - 54, 84 + oy);
      qTo(g, cx - 68, 142, cx - 56, 184, cx - 54, 84 + oy);
      g.lineTo(cx + 56, 184);
      qTo(g, cx + 68, 142, cx + 54, 84 + oy, cx + 56, 184);
      g.closePath(); g.fill();
    }
    void child; void archetype;
  }

  /* ───────── 초고디테일 다층 앞머리 (무이음새 연속 실루엣 + 부드러운 아치 엔젤링) ───────── */
  function drawFrontHair(g, s, H, hOut, SK, oy, girl, child, cx, topY, eyeY, headY, faceW, rimCol, archetype) {
    const st = s.hair;
    if (st === 'bald') {
      safeAlpha(g, 0.50, () => fillEll(g, cx - 18, topY + 26, 22, 10, SK.hi, -0.35));
      for (const side of [-1, 1]) {
        g.fillStyle = side < 0 ? H[2] : H[1];
        g.strokeStyle = hOut; g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(cx + side * (faceW - 2), headY - 22);
        qTo(g, cx + side * (faceW + 9), headY - 8, cx + side * (faceW + 2), headY + 12, cx + side * (faceW - 2), headY - 22);
        qTo(g, cx + side * (faceW - 3), headY - 4, cx + side * (faceW - 2), headY - 22, cx + side * (faceW + 2), headY + 12);
        g.closePath(); g.fill(); g.stroke();
      }
      return;
    }

    const crownTop = topY - (st === 'spiky' ? 20 : st === 'messy' ? 16 : 15);
    const capW = faceW + (st === 'curly' ? 16 : st === 'buzz' ? 4 : 13.5);
    // 정수리~앞머리 팁까지 하나의 동일한 Y-그라데이션(수평 이음새 0px!)
    const hairGrad = safeGrad(g, 'l', [cx, crownTop, cx, eyeY + 8], [
      [0, H[3]], [0.30, H[2]], [0.76, H[1]], [1, H[0]],
    ]);
    const sideGradL = safeGrad(g, 'l', [cx, crownTop, cx, 186 + oy], [[0, H[3]], [0.36, H[2]], [1, H[1]]]);
    const sideGradR = safeGrad(g, 'l', [cx, crownTop, cx, 186 + oy], [[0, H[2]], [0.42, H[1]], [1, H[0]]]);

    const traceCap = () => {
      g.moveTo(cx, crownTop);
      bTo(g, cx + capW * 0.72, crownTop, cx + capW, topY + 20, cx + capW, headY - 6, cx, crownTop);
      qTo(g, cx + capW - 4, headY + 12, cx + faceW * 0.86, headY + 12, cx + capW, headY - 6);
      qTo(g, cx + faceW * 0.45, topY + 34, cx, topY + 28, cx + faceW * 0.86, headY + 12);
      qTo(g, cx - faceW * 0.45, topY + 34, cx - faceW * 0.86, headY + 12, cx, topY + 28);
      qTo(g, cx - capW + 4, headY + 12, cx - capW, headY - 6, cx - faceW * 0.86, headY + 12);
      bTo(g, cx - capW, topY + 20, cx - capW * 0.72, crownTop, cx, crownTop, cx - capW, headY - 6);
      g.closePath();
    };

    // 1) 정수리 볼륨 캡: fill만 적용 (하단 이마 수평 외곽선 완전 제거!)
    g.fillStyle = hairGrad;
    g.beginPath(); traceCap(); g.fill();

    // 2) 외곽 실루엣(좌→정수리→우)만 부드럽게 스트로크
    g.strokeStyle = hOut; g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(cx - capW, headY - 6);
    bTo(g, cx - capW, topY + 20, cx - capW * 0.72, crownTop, cx, crownTop, cx - capW, headY - 6);
    bTo(g, cx + capW * 0.72, crownTop, cx + capW, topY + 20, cx + capW, headY - 6, cx, crownTop);
    g.stroke();

    // 3) 클리핑된 아치형 엔젤링 광택 (양끝 투명 페이드 곡선!)
    if (st !== 'buzz') {
      safeClip(g, traceCap, () => {
        safeAlpha(g, girl ? 0.34 : 0.25, () => {
          const ringGrad = safeGrad(g, 'l', [cx - capW * 0.72, topY, cx + capW * 0.72, topY], [
            [0, rgba(H[4], 0)], [0.22, rgba(H[4], 0.75)], [0.46, rgba(H[4], 0.92)], [0.76, rgba(H[3], 0.55)], [1, rgba(H[3], 0)],
          ]);
          g.strokeStyle = ringGrad;
          g.lineWidth = girl ? 9.5 : 7.5;
          g.beginPath();
          g.moveTo(cx - capW * 0.72, topY + 18);
          qTo(g, cx - 2, topY + 2, cx + capW * 0.72, topY + 20, cx - capW * 0.72, topY + 18);
          g.stroke();
        });
        safeAlpha(g, 0.30, () => {
          g.strokeStyle = rimCol; g.lineWidth = 2.8;
          g.beginPath();
          g.moveTo(cx + capW * 0.34, crownTop + 5);
          qTo(g, cx + capW * 0.94, topY + 16, cx + capW, headY - 10, cx + capW * 0.34, crownTop + 5);
          g.stroke();
        });
      });
    }

    // 무이음새 가닥 헬퍼: 윗면 가로선 0px! 채우기 + 아래 55% 구간만 얇은 곡선 팁 라인
    const lock = (x0, y0, x1, y1, w, curve, col) => {
      const mx = (x0 + x1) * 0.5 + curve;
      const my = (y0 + y1) * 0.5;
      g.fillStyle = col || hairGrad;
      g.beginPath();
      g.moveTo(x0 - w, y0);
      qTo(g, mx - w * 0.52, my, x1, y1, x0 - w, y0);
      qTo(g, mx + w * 0.52, my, x0 + w, y0, x1, y1);
      g.closePath();
      g.fill();

      // 아래 55% ~ 팁까지만 부드럽게 이어지는 곡선 외곽선
      const sLx = 0.20 * (x0 - w) + 0.50 * (mx - w * 0.52) + 0.30 * x1;
      const sLy = 0.20 * y0 + 0.50 * my + 0.30 * y1;
      const sRx = 0.20 * (x0 + w) + 0.50 * (mx + w * 0.52) + 0.30 * x1;
      const sRy = 0.20 * y0 + 0.50 * my + 0.30 * y1;
      safeAlpha(g, 0.46, () => {
        g.strokeStyle = hOut; g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(sLx, sLy);
        qTo(g, (sLx + x1) * 0.5 + curve * 0.22, (sLy + y1) * 0.5, x1, y1, sLx, sLy);
        qTo(g, (sRx + x1) * 0.5 + curve * 0.22, (sRy + y1) * 0.5, sRx, sRy, x1, y1);
        g.stroke();
      });

      // 부드러운 내부 세로 실크 광택
      safeAlpha(g, 0.22, () => {
        g.strokeStyle = H[4]; g.lineWidth = 1.15;
        g.beginPath();
        g.moveTo(x0 - w * 0.16, y0 + 16);
        qTo(g, mx - w * 0.12, my + 2, x1 + (x0 < cx ? -1 : 1), y1 - 8, x0 - w * 0.16, y0 + 16);
        g.stroke();
      });
    };

    // 4) 뺨을 부드럽게 감싸는 옆머리 (유려한 곡선 2겹, 직선/스크래치 제거)
    const sideEnd = girl ? 184 + oy : st === 'shaggy' ? 172 + oy : 158 + oy;
    if (st !== 'buzz' && st !== 'slick') {
      lock(cx - faceW + 1, topY + 20, cx - faceW + (girl ? 10 : 5), sideEnd, girl ? 12.0 : 8.8, -14, sideGradL);
      lock(cx + faceW - 1, topY + 20, cx + faceW - (girl ? 10 : 5), sideEnd, girl ? 12.0 : 8.8, 14, sideGradR);
      if (girl) {
        lock(cx - faceW + 5, topY + 24, cx - faceW + 14, sideEnd - 10, 6.2, -9, sideGradL);
        lock(cx + faceW - 5, topY + 24, cx + faceW - 14, sideEnd - 10, 6.2, 9, sideGradR);
      }
    }

    // 5) 하나의 연속된 매스처럼 겹쳐 흐르는 앞머리 (y0 = topY + 4 로 정수리 내부에서 자연 연결)
    const by = topY + 4;
    const tipY = (d) => eyeY - (girl ? 10 : 12) + d;
    if (st === 'hime') {
      lock(cx - 32, by, cx - 34, tipY(-1), 13.5, -2);
      lock(cx - 12, by, cx - 12, tipY(-3), 13.5, -1);
      lock(cx + 10, by, cx + 10, tipY(-2), 14.0, 1);
      lock(cx + 32, by, cx + 34, tipY(-1), 13.5, 2);
    } else if (st === 'parted' || st === 'swept' || st === 'neat') {
      const shf = st === 'swept' ? 12 : st === 'neat' ? -4 : 0;
      lock(cx - 8 + shf, by, cx - 42, tipY(5), 15.0, -9);
      lock(cx + 2 + shf, by, cx - 22, tipY(-2), 14.5, -7);
      lock(cx + 8 + shf, by, cx + 42, tipY(6), 15.5, 10);
      lock(cx + 4 + shf, by, cx + 22, tipY(-3), 13.5, 7);
    } else if (st === 'side') {
      lock(cx - 26, by, cx - 44, tipY(8), 16.0, -6);
      lock(cx - 6, by, cx - 18, tipY(5), 17.0, -5);
      lock(cx + 12, by, cx + 4, tipY(2), 16.5, -3);
      lock(cx + 28, by, cx + 38, tipY(-7), 14.0, 5);
    } else if (st === 'spiky' || st === 'messy') {
      lock(cx - 34, by, cx - 42, tipY(5), 13.0, -6);
      lock(cx - 18, by, cx - 17, tipY(8), 13.5, -3);
      lock(cx - 2, by, cx + 4, tipY(0), 12.5, 3);
      lock(cx + 18, by, cx + 21, tipY(7), 13.5, 5);
      lock(cx + 34, by, cx + 42, tipY(4), 12.5, 6);
      if (st === 'spiky') {
        const spk = (x0, y0, x1, y1, w, curve, col) => {
          const mx = (x0 + x1) * 0.5 + curve, my = (y0 + y1) * 0.5;
          g.fillStyle = col; g.strokeStyle = hOut; g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(x0 - w, y0);
          qTo(g, mx - w * 0.45, my, x1, y1, x0 - w, y0);
          qTo(g, mx + w * 0.45, my, x0 + w, y0, x1, y1);
          g.closePath(); g.fill(); g.stroke();
        };
        spk(cx - 34, topY + 2, cx - 50, topY - 26, 11.0, -5, H[2]);
        spk(cx - 8, topY - 4, cx - 12, topY - 34, 12.0, -3, H[3]);
        spk(cx + 16, topY - 2, cx + 24, topY - 32, 12.0, 3, H[2]);
        spk(cx + 36, topY + 4, cx + 50, topY - 20, 10.0, 5, H[1]);
      }
    } else if (st === 'curly') {
      for (let i = -3; i <= 3; i++) {
        const bx = cx + i * 15, cy2 = topY + 18 + Math.abs(i) * 4;
        fillEll(g, bx, cy2, 12.0, 10.8, i < 1 ? H[2] : H[1]);
        safeAlpha(g, 0.50, () => strokeEll(g, bx, cy2, 12.0, 10.8, hOut, 1.15));
        safeAlpha(g, 0.36, () => fillEll(g, bx - 3, cy2 - 3.5, 3.8, 2.2, H[3]));
      }
    } else if (st !== 'slick' && st !== 'buzz') {
      lock(cx - 35, by, cx - 42, tipY(4), 14.5, -7);
      lock(cx - 17, by, cx - 22, tipY(2), 15.2, -3);
      lock(cx, by, cx + 2, tipY(-5), 11.8, 2);
      lock(cx + 18, by, cx + 22, tipY(2), 15.2, 3);
      lock(cx + 35, by, cx + 42, tipY(4), 14.5, 7);
    }

    if (st === 'braid') {
      for (let k = 0; k < 8; k++) {
        const px = cx - faceW - 4 + k * 0.4, py = 166 + k * 12;
        fillEll(g, px, py, 10.0, 7.2, k % 2 === 0 ? H[2] : H[1], k % 2 === 0 ? 0.35 : -0.35);
        strokeEll(g, px, py, 10.0, 7.2, hOut, 1.25, k % 2 === 0 ? 0.35 : -0.35);
      }
      if (s.ribbon) fillEll(g, cx - faceW - 2, 250, 9, 4.5, s.ribbon);
    }

    if (s.streak) {
      const ST = matTones(s.streak);
      lock(cx - 16, by + 2, cx - 22, eyeY + 8, 6.2, -4, safeGrad(g, 'l', [0, by, 0, eyeY + 8], [[0, ST[4]], [1, ST[2]]]));
    }

    if (s.ahoge) {
      g.strokeStyle = H[2]; g.lineWidth = 4.4;
      g.beginPath();
      g.moveTo(cx + 4, crownTop + 2);
      bTo(g, cx + 10, crownTop - 24, cx + 32, crownTop - 22, cx + 36, crownTop - 6, cx + 4, crownTop + 2);
      g.stroke();
      g.strokeStyle = H[4]; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(cx + 6, crownTop - 2); qTo(g, cx + 18, crownTop - 20, cx + 32, crownTop - 10, cx + 6, crownTop - 2); g.stroke();
    }

    if (s.ribbon && st !== 'braid' && st !== 'twin' && !s.hat) {
      const rc = matTones(s.ribbon, true);
      const rx = cx + 40, ry = topY + 14;
      fillEll(g, rx - 10, ry + 2, 9.5, 6.2, rc[2], -0.35);
      fillEll(g, rx + 10, ry - 2, 9.5, 6.2, rc[3], 0.35);
      fillEll(g, rx, ry, 4.8, 4.8, rc[1]);
      strokeEll(g, rx, ry, 4.8, 4.8, rc[0], 1.1);
    }

    void child; void archetype;
  }

  /* ───────── 동물 귀 ───────── */
  function drawAnimalEars(g, s, H, hOut, oy, cx, topY) {
    const fox = s.ears === 'fox';
    for (const side of [-1, 1]) {
      const bx = cx + side * 40;
      const tipX = cx + side * (fox ? 62 : 56);
      const tipY = topY - (fox ? 46 : 32);
      g.fillStyle = safeGrad(g, 'l', [bx, topY, tipX, tipY], [[0, H[2]], [1, H[3]]]);
      g.strokeStyle = hOut; g.lineWidth = 1.9;
      g.beginPath();
      g.moveTo(bx - side * 18, topY + 18);
      qTo(g, bx - side * 4, tipY + 10, tipX, tipY, bx - side * 18, topY + 18);
      qTo(g, bx + side * 24, topY - 4, bx + side * 12, topY + 26, tipX, tipY);
      g.closePath(); g.fill(); g.stroke();
      fillPoly(g, [
        [bx - side * 9, topY + 16],
        [cx + side * (fox ? 56 : 51), tipY + 14],
        [bx + side * 9, topY + 20],
      ], fox ? '#fff0dc' : '#ffc2d0');
    }
    void oy;
  }

  /* ───────── 모자 11종 ───────── */
  function drawHat(g, s, cx, topY, eyeY, headY, faceW, oy, H) {
    const hc = matTones(s.hatC || '#4c3474');
    const out = softOutline(hc, s.hatC);
    g.strokeStyle = out; g.lineWidth = 1.9;
    switch (s.hat) {
      case 'witch':
        safeSave(g, () => {
          if (typeof g.translate === 'function' && typeof g.rotate === 'function') {
            g.translate(cx, topY + 16); g.rotate(-0.04); g.translate(-cx, -(topY + 16));
          }
          fillEll(g, cx, topY + 20, 88, 18, safeGrad(g, 'l', [cx - 80, topY, cx + 80, topY + 34], [[0, hc[2]], [1, hc[0]]]));
          strokeEll(g, cx, topY + 20, 88, 18, out, 1.9);
          g.fillStyle = safeGrad(g, 'l', [cx - 44, 0, cx + 46, topY + 20], [[0, hc[3]], [0.55, hc[2]], [1, hc[0]]]);
          g.beginPath();
          g.moveTo(cx - 48, topY + 18);
          bTo(g, cx - 22, topY - 26, cx + 14, topY - 58, cx + 46, topY - 38, cx - 48, topY + 18);
          qTo(g, cx + 22, topY - 24, cx + 46, topY + 18, cx + 46, topY - 38);
          g.closePath(); g.fill(); g.stroke();
          g.fillStyle = s.trim || '#e8c860';
          g.fillRect(cx - 45, topY + 8, 90, 9);
          fillEll(g, cx, topY + 12.5, 9, 6.5, '#f6d86c');
          fillEll(g, cx, topY + 12.5, 4.5, 3.6, hc[1]);
        });
        break;
      case 'crown':
        g.fillStyle = safeGrad(g, 'l', [cx - 40, topY - 22, cx + 40, topY + 16], [[0, '#fff2b0'], [0.5, '#e8c048'], [1, '#a87c24']]);
        g.beginPath();
        g.moveTo(cx - 38, topY + 16);
        g.lineTo(cx - 42, topY - 18);
        g.lineTo(cx - 18, topY + 2);
        g.lineTo(cx, topY - 28);
        g.lineTo(cx + 18, topY + 2);
        g.lineTo(cx + 42, topY - 18);
        g.lineTo(cx + 38, topY + 16);
        qTo(g, cx, topY + 22, cx - 38, topY + 16, cx + 38, topY + 16);
        g.closePath(); g.fill();
        g.strokeStyle = '#6e4c14'; g.lineWidth = 1.9; g.stroke();
        fillEll(g, cx, topY + 8, 5, 5.5, s.gem || '#e03a5a');
        fillEll(g, cx - 1.5, topY + 6, 1.6, 1.6, '#ffffff');
        fillEll(g, cx - 20, topY + 9, 3.2, 3.2, '#62b4ff');
        fillEll(g, cx + 20, topY + 9, 3.2, 3.2, '#62e098');
        break;
      case 'helm':
        g.fillStyle = safeGrad(g, 'l', [cx - 60, topY - 22, cx + 60, topY + 48], [[0, hc[4]], [0.35, hc[2]], [0.85, hc[1]], [1, hc[0]]]);
        g.beginPath();
        g.moveTo(cx - 64, headY - 24);
        bTo(g, cx - 64, topY - 30, cx + 64, topY - 30, cx + 64, headY - 24, cx - 64, headY - 24);
        qTo(g, cx, headY - 12, cx - 64, headY - 24, cx + 64, headY - 24);
        g.closePath(); g.fill(); g.stroke();
        g.fillRect(cx - 5, topY - 18, 10, 58);
        if (s.plume) {
          const pl = matTones(s.plume);
          g.fillStyle = safeGrad(g, 'l', [cx, topY - 54, cx + 68, topY], [[0, pl[3]], [0.6, pl[2]], [1, pl[0]]]);
          g.beginPath();
          g.moveTo(cx - 5, topY - 16);
          bTo(g, cx + 22, topY - 54, cx + 64, topY - 44, cx + 70, topY - 12, cx - 5, topY - 16);
          qTo(g, cx + 36, topY - 14, cx - 4, topY - 8, cx + 70, topY - 12);
          g.closePath(); g.fill();
        }
        break;
      case 'veil':
        g.strokeStyle = s.trim || '#f0d860'; g.lineWidth = 4.6;
        g.beginPath();
        g.moveTo(cx - 56, topY + 22); qTo(g, cx, topY + 8, cx + 56, topY + 22, cx - 56, topY + 22);
        g.stroke();
        fillEll(g, cx, topY + 15, 5.5, 5.5, s.gem || '#fff6d8');
        strokeEll(g, cx, topY + 15, 5.5, 5.5, '#a8842a', 1.4);
        break;
      case 'hood':
        g.strokeStyle = s.trim || mixHex(hc[3], '#ffffff', 0.4); g.lineWidth = 8.5;
        g.beginPath();
        g.moveTo(cx - 56, topY + 114);
        bTo(g, cx - 64, topY + 42, cx - 52, topY + 2, cx, topY + 2, cx - 56, topY + 114);
        bTo(g, cx + 52, topY + 2, cx + 64, topY + 42, cx + 56, topY + 114, cx, topY + 2);
        g.stroke();
        break;
      case 'goggles':
        g.fillStyle = '#5a3a22';
        g.fillRect(cx - faceW - 8, topY + 22, (faceW + 8) * 2, 11);
        for (const side of [-1, 1]) {
          const gx = cx + side * 25, gy = topY + 27;
          fillEll(g, gx, gy, 18, 14, '#c4a668');
          strokeEll(g, gx, gy, 18, 14, '#58441e', 1.9);
          fillEll(g, gx, gy, 13, 9.8, safeGrad(g, 'l', [gx - 10, gy - 8, gx + 10, gy + 8], [[0, '#c8f4ff'], [0.6, '#5cb8e8'], [1, '#265c84']]));
          safeAlpha(g, 0.85, () => fillEll(g, gx - 4, gy - 3, 4.8, 2.6, '#ffffff', -0.4));
        }
        break;
      case 'tophat':
        fillEll(g, cx, topY + 14, 68, 12.5, hc[1]);
        strokeEll(g, cx, topY + 14, 68, 12.5, out, 1.9);
        g.fillStyle = safeGrad(g, 'l', [cx - 42, 0, cx + 42, 0], [[0, hc[3]], [0.4, hc[2]], [1, hc[0]]]);
        g.fillRect(cx - 42, topY - 46, 84, 58);
        g.strokeRect(cx - 42, topY - 46, 84, 58);
        g.fillStyle = s.trim || '#9a2a3e';
        g.fillRect(cx - 42, topY - 4, 84, 11);
        break;
      case 'cap':
        g.fillStyle = safeGrad(g, 'l', [cx - 58, topY - 12, cx + 58, topY + 34], [[0, hc[3]], [0.5, hc[2]], [1, hc[0]]]);
        g.beginPath(); ell(g, cx, topY + 26, 60, 34, 0, Math.PI, Math.PI * 2); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = safeGrad(g, 'l', [cx - 50, topY + 20, cx + 50, topY + 36], [[0, hc[2]], [1, hc[0]]]);
        g.beginPath();
        g.moveTo(cx - 56, topY + 26);
        qTo(g, cx, topY + 16, cx + 56, topY + 26, cx - 56, topY + 26);
        qTo(g, cx, topY + 42, cx - 56, topY + 26, cx + 56, topY + 26);
        g.closePath(); g.fill(); g.stroke();
        break;
      case 'straw':
        fillEll(g, cx, topY + 18, 96, 16, '#dcba68');
        strokeEll(g, cx, topY + 18, 96, 16, '#7a5c22', 1.9);
        fillEll(g, cx, topY + 4, 50, 24, '#f2d992');
        strokeEll(g, cx, topY + 4, 50, 24, '#7a5c22', 1.8);
        g.fillStyle = hc[2]; g.fillRect(cx - 48, topY + 6, 96, 8.5);
        break;
      case 'band':
        g.fillStyle = safeGrad(g, 'l', [cx - 58, 0, cx + 58, 0], [[0, hc[3]], [0.5, hc[2]], [1, hc[1]]]);
        g.fillRect(cx - faceW - 6, topY + 34, (faceW + 6) * 2, 10.5);
        g.strokeRect(cx - faceW - 6, topY + 34, (faceW + 6) * 2, 10.5);
        break;
      case 'ribbon': {
        const rx = cx + 40, ry = topY + 2;
        fillEll(g, rx - 16, ry + 4, 16, 11, hc[2], -0.35);
        fillEll(g, rx + 16, ry - 4, 16, 11, hc[3], 0.35);
        fillEll(g, rx, ry, 8, 8, hc[1]);
        break;
      }
      default: break;
    }
    void H; void eyeY; void oy;
  }

  /* ───────── 안경 (얇고 세련된 프레임 + 코너 극미세 반사) ───────── */
  function drawGlasses(g, cx, eyeY, gap, w, h) {
    const rw = w + 9, rh = h + 10;
    for (const side of [-1, 1]) {
      const gx = cx + side * gap;
      safeAlpha(g, 0.08, () => {
        g.fillStyle = '#e6f4ff'; g.beginPath(); rRect(g, gx - rw * 0.5, eyeY - rh * 0.5, rw, rh, 8); g.fill();
      });
      // 눈동자 중앙을 가로지르지 않는 상단 코너 극미세 반사
      safeAlpha(g, 0.14, () => {
        g.strokeStyle = '#ffffff'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(gx - rw * 0.36, eyeY - rh * 0.12); g.lineTo(gx - rw * 0.18, eyeY - rh * 0.38); g.stroke();
      });
      g.strokeStyle = '#4a4258'; g.lineWidth = 1.65;
      g.beginPath(); rRect(g, gx - rw * 0.5, eyeY - rh * 0.5, rw, rh, 8); g.stroke();
    }
    g.strokeStyle = '#4a4258'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(cx - gap + rw * 0.5, eyeY - 2); qTo(g, cx, eyeY - 5, cx + gap - rw * 0.5, eyeY - 2, cx - gap + rw * 0.5, eyeY - 2); g.stroke();
  }

  /* ───────── 목 · 쇄골 · 목근 음영 · 삼각형 턱 그림자 ───────── */
  function drawNeck(g, SK, cx, chinY, shY, neckW, archetype, rim) {
    const nw = neckW || 21;
    const ny0 = chinY - 14, ny1 = shY + 26;
    g.fillStyle = safeGrad(g, 'l', [cx - nw, 0, cx + nw, 0], [[0, SK.hi], [0.40, SK.base], [0.82, SK.mid], [1, SK.sh]]);
    g.beginPath();
    g.moveTo(cx - nw, ny0); g.lineTo(cx + nw, ny0); g.lineTo(cx + nw + 4.5, ny1); g.lineTo(cx - nw - 4.5, ny1); g.closePath(); g.fill();

    // 턱 아래 부드러운 목 그림자
    g.fillStyle = safeGrad(g, 'l', [cx, chinY - 8, cx + 6, chinY + 24], [[0, SK.sh], [0.55, rgba(SK.sss, 0.45)], [1, rgba(SK.mid, 0.14)]]);
    g.beginPath();
    g.moveTo(cx - nw - 2, chinY - 8); g.lineTo(cx + nw + 2, chinY - 8); g.lineTo(cx + nw + 3, chinY + 12);
    qTo(g, cx + 2, chinY + 28, cx - nw - 2, chinY + 8, cx + nw + 3, chinY + 12); g.closePath(); g.fill();

    g.strokeStyle = mixHex(SK.mid, SK.line, 0.50); g.lineWidth = 1.25;
    g.beginPath(); g.moveTo(cx - nw, chinY - 4); g.lineTo(cx - nw - 2, shY + 14); g.moveTo(cx + nw, chinY - 4); g.lineTo(cx + nw + 2, shY + 14); g.stroke();

    // 미소년/중년남 탄탄한 목근 음영
    if (archetype === 'bishounen' || archetype === 'mature_m') {
      safeAlpha(g, 0.28, () => {
        g.strokeStyle = SK.sh; g.lineWidth = 2.0;
        g.beginPath();
        g.moveTo(cx - nw * 0.72, chinY + 10); g.lineTo(cx - 6, shY + 16);
        g.moveTo(cx + nw * 0.72, chinY + 10); g.lineTo(cx + 6, shY + 16);
        g.stroke();
      });
    }
    // 우아한 쇄골 라인
    if (archetype === 'bishoujo' || archetype === 'mature_f' || archetype === 'bishounen') {
      safeAlpha(g, archetype === 'bishounen' ? 0.34 : 0.44, () => {
        g.strokeStyle = SK.sh; g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(cx - 34, shY + 16); qTo(g, cx - 18, shY + 18, cx - 8, shY + 14, cx - 34, shY + 16);
        g.moveTo(cx + 34, shY + 16); qTo(g, cx + 18, shY + 18, cx + 8, shY + 14, cx + 34, shY + 16);
        g.stroke();
      });
    }
    safeAlpha(g, 0.42, () => {
      g.strokeStyle = rim; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(cx + nw, chinY + 4); g.lineTo(cx + nw + 2, shY + 10); g.stroke();
    });
  }

  /* ───────── 몸통 베이스 · 망토 뒤 · 의복 6종 ───────── */
  function drawCapeBack(g, CC, shY, shW, cx) {
    g.fillStyle = safeGrad(g, 'l', [cx - shW, shY, cx + shW, 258], [[0, CC[2]], [0.5, CC[1]], [1, CC[0]]]);
    g.beginPath();
    g.moveTo(cx - 42, shY - 6); g.lineTo(cx + 42, shY - 6);
    qTo(g, cx + shW + 26, shY + 8, cx + shW + 30, 258, cx + 42, shY - 6);
    g.lineTo(cx - shW - 30, 258);
    qTo(g, cx - shW - 26, shY + 8, cx - 42, shY - 6, cx - shW - 30, 258);
    g.closePath(); g.fill();
  }

  function drawTorsoBase(g, s, T, TR, SK, cx, shY, shW, girl, broad, rim) {
    const out = softOutline(T, s.tc);
    g.fillStyle = safeGrad(g, 'l', [cx - shW, shY, cx + shW, 258], [[0, T[3]], [0.35, T[2]], [0.78, T[1]], [1, T[0]]]);
    g.strokeStyle = out; g.lineWidth = 2.0;
    g.beginPath();
    g.moveTo(cx - 34, shY + 2);
    qTo(g, cx - shW * 0.85, shY + 8, cx - shW - 14, 258, cx - 34, shY + 2);
    g.lineTo(cx + shW + 14, 258);
    qTo(g, cx + shW * 0.85, shY + 8, cx + 34, shY + 2, cx + shW + 14, 258);
    g.closePath(); g.fill(); g.stroke();
    safeAlpha(g, 0.36, () => {
      g.strokeStyle = rim; g.lineWidth = 2.0;
      g.beginPath(); g.moveTo(cx + 38, shY + 4); qTo(g, cx + shW * 0.82, shY + 10, cx + shW + 10, 250, cx + 38, shY + 4); g.stroke();
    });
    void TR; void SK; void girl; void broad;
  }

  function drawClothes(g, s, T, TR, SK, CC, cx, shY, shW, girl, broad) {
    const out = softOutline(T, s.tc);
    switch (s.top) {
      case 'armor':
        safeAlpha(g, 0.50, () => fillPoly(g, [[cx - 52, shY + 14], [cx - 22, shY + 12], [cx - 36, 258], [cx - 64, 258]], T[4]));
        for (const side of [-1, 1]) {
          const px = cx + side * (shW - 14), py = shY + 18;
          fillEll(g, px, py, 32, 22, safeGrad(g, 'l', [px - 22, py - 18, px + 22, py + 18], [[0, side < 0 ? T[4] : T[3]], [0.5, T[2]], [1, T[0]]]), side * 0.22);
          strokeEll(g, px, py, 32, 22, out, 2.0, side * 0.22);
          safeAlpha(g, 0.65, () => fillEll(g, px - 7, py - 7, 13, 5.5, T[4], side * 0.22));
        }
        g.fillStyle = safeGrad(g, 'l', [cx - 38, shY, cx + 38, shY + 18], [[0, TR[4]], [0.5, TR[2]], [1, TR[0]]]);
        g.beginPath();
        g.moveTo(cx - 36, shY + 2); qTo(g, cx, shY + 22, cx + 36, shY + 2, cx - 36, shY + 2);
        g.lineTo(cx + 32, shY + 14); qTo(g, cx, shY + 32, cx - 32, shY + 14, cx + 32, shY + 14); g.closePath(); g.fill();
        g.strokeStyle = out; g.lineWidth = 1.6; g.stroke();
        fillEll(g, cx, shY + 32, 8.5, 11.5, s.gem || '#ff5a6a');
        strokeEll(g, cx, shY + 32, 8.5, 11.5, TR[3], 2.2);
        fillEll(g, cx - 2.8, shY + 28, 2.6, 3.0, '#ffffff');
        break;
      case 'coat':
        fillPoly(g, [[cx - 24, shY], [cx + 24, shY], [cx, shY + 52]], '#f6f2ea');
        for (const side of [-1, 1]) {
          g.fillStyle = safeGrad(g, 'l', [cx, shY, cx + side * 42, 258], [[0, side < 0 ? T[3] : T[2]], [1, T[0]]]);
          g.beginPath();
          g.moveTo(cx + side * 22, shY - 8); g.lineTo(cx + side * 46, shY + 10); g.lineTo(cx + side * 22, 258); g.lineTo(cx + side * 4, shY + 46);
          g.closePath(); g.fill();
          g.strokeStyle = TR[2]; g.lineWidth = 2.4; g.stroke();
          fillEll(g, cx + side * 16, shY + 44, 4.0, 4.0, TR[3]);
          fillEll(g, cx + side * 15, shY + 43, 1.4, 1.4, '#ffffff');
        }
        break;
      case 'robe':
        fillPoly(g, [[cx - 26, shY], [cx, shY + 32], [cx + 26, shY]], SK.base);
        for (const side of [-1, 1]) {
          g.fillStyle = safeGrad(g, 'l', [0, shY, 0, 258], [[0, TR[3]], [0.5, TR[2]], [1, TR[0]]]);
          g.fillRect(cx + side * 30 - 7, shY - 2, 14, 64);
          g.strokeStyle = TR[0]; g.lineWidth = 1.4; g.strokeRect(cx + side * 30 - 7, shY - 2, 14, 64);
        }
        break;
      case 'dress':
        fillPoly(g, [[cx - 28, shY], [cx, shY + 30], [cx + 28, shY]], SK.base);
        g.strokeStyle = TR[3]; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(cx - 32, shY + 2); qTo(g, cx, shY + 34, cx + 32, shY + 2, cx - 32, shY + 2); g.stroke();
        {
          const rc = matTones(s.ribbon || TR[2], true);
          const ry = shY + 42;
          fillEll(g, cx - 9, ry, 8.2, 5.0, rc[2], -0.22);
          fillEll(g, cx + 9, ry, 8.2, 5.0, rc[2], 0.22);
          fillEll(g, cx, ry, 4.2, 4.2, s.gem || '#fff4b0');
          fillEll(g, cx - 1.2, ry - 1.2, 1.3, 1.3, '#ffffff');
        }
        break;
      case 'vest':
        fillPoly(g, [[cx - 28, shY], [cx + 28, shY], [cx, shY + 52]], '#f2eae0');
        g.strokeStyle = T[0]; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(cx - 28, shY); g.lineTo(cx, shY + 50); g.lineTo(cx + 28, shY); g.stroke();
        fillEll(g, cx - 16, shY + 42, 3.4, 3.4, TR[3]);
        fillEll(g, cx + 16, shY + 42, 3.4, 3.4, TR[3]);
        break;
      default:
        fillPoly(g, [[cx - 24, shY], [cx, shY + 24], [cx + 24, shY]], SK.base);
        g.strokeStyle = TR[3]; g.lineWidth = 2.6;
        g.beginPath(); g.moveTo(cx - 26, shY); g.lineTo(cx, shY + 24); g.lineTo(cx + 26, shY); g.stroke();
        g.strokeStyle = TR[1]; g.lineWidth = 1.9;
        g.beginPath(); g.moveTo(cx, shY + 24); g.lineTo(cx, shY + 48); g.stroke();
        break;
    }

    if (CC) {
      for (const side of [-1, 1]) {
        g.fillStyle = safeGrad(g, 'l', [cx + side * 40, shY, cx + side * shW, 258], [[0, side < 0 ? CC[3] : CC[2]], [1, CC[0]]]);
        g.beginPath();
        g.moveTo(cx + side * 46, shY + 2);
        qTo(g, cx + side * (shW + 10), shY + 12, cx + side * (shW + 18), 258, cx + side * 46, shY + 2);
        g.lineTo(cx + side * 58, 258); g.closePath(); g.fill();
      }
      fillEll(g, cx - 44, shY + 14, 10.5, 9.5, '#e8c458');
      strokeEll(g, cx - 44, shY + 14, 10.5, 9.5, '#6e4c14', 1.5);
      fillEll(g, cx - 44, shY + 14, 5.8, 5.2, s.gem || '#ff4a6a');
      fillEll(g, cx - 46, shY + 12, 2.0, 1.6, '#ffffff');
    }
    void girl; void broad;
  }

  /* ───────── 전경 장신구 ───────── */
  function drawAccs(g, s, cx, headY, shY, faceW, oy, H) {
    for (const a of s.acc || []) {
      if (a === 'scarf') {
        const sc = matTones(s.scarfC || '#d83a3a', true);
        g.fillStyle = safeGrad(g, 'l', [cx - 38, shY - 8, cx + 38, shY + 18], [[0, sc[3]], [0.5, sc[2]], [1, sc[1]]]);
        g.beginPath(); rRect(g, cx - 42, shY - 8, 84, 24, 11); g.fill();
        g.strokeStyle = sc[0]; g.lineWidth = 1.8; g.stroke();
        g.fillStyle = sc[1];
        g.beginPath();
        g.moveTo(cx + 12, shY + 10); qTo(g, cx + 30, shY + 32, cx + 38, 258, cx + 12, shY + 10);
        g.lineTo(cx + 18, 258); qTo(g, cx + 10, shY + 30, cx + 4, shY + 12, cx + 18, 258);
        g.closePath(); g.fill(); g.stroke();
      } else if (a === 'necklace') {
        g.strokeStyle = '#e8c460'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(cx - 20, shY + 2); qTo(g, cx, shY + 25, cx + 20, shY + 2, cx - 20, shY + 2); g.stroke();
        fillEll(g, cx, shY + 16, 4.2, 4.6, '#f0cc68');
        fillEll(g, cx, shY + 16, 2.7, 3.0, s.gem || '#6ae07a');
        fillEll(g, cx - 0.9, shY + 14.8, 1.1, 1.1, '#ffffff');
      } else if (a === 'earring') {
        const ex = cx - faceW - 1, ey = headY + 26;
        g.strokeStyle = '#f0cc68'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(ex, ey - 4); g.lineTo(ex, ey + 6); g.stroke();
        fillEll(g, ex, ey + 9, 4.2, 5.2, s.gem || '#6ad8ff');
        fillEll(g, ex - 1.4, ey + 7.5, 1.5, 1.7, '#ffffff');
      } else if (a === 'flower') {
        const fc = s.flowerC || '#ff94b8', fx = cx + 38, fy = 86 + oy;
        fillEll(g, fx - 10, fy + 8, 9, 4.5, '#5ca864', -0.4);
        fillEll(g, fx + 10, fy + 7, 9, 4.5, '#4c9854', 0.4);
        for (let i = 0; i < 5; i++) {
          const ang = (i / 5) * Math.PI * 2;
          fillEll(g, fx + Math.cos(ang) * 8, fy + Math.sin(ang) * 8, 5.8, 5.8, fc);
        }
        fillEll(g, fx, fy, 4.5, 4.5, '#ffe878');
      } else if (a === 'staff') {
        g.fillStyle = '#6a4424'; g.fillRect(216, 78, 7.5, 180);
        strokeEll(g, 220, 68, 17, 17, '#e8c860', 3.0);
        fillEll(g, 220, 68, 12.5, 12.5, s.gem || '#b87aff');
        fillEll(g, 216, 63, 4.2, 4.2, '#ffffff');
      } else if (a === 'sword') {
        safeSave(g, () => {
          if (typeof g.translate === 'function' && typeof g.rotate === 'function') {
            g.translate(42, 212); g.rotate(-0.46); g.translate(-42, -212);
          }
          // 어깨 뒤로 자연스럽게 이어지는 검집/가죽 끈 암시
          g.strokeStyle = '#4c3220'; g.lineWidth = 4.6;
          g.beginPath(); g.moveTo(42, 216); g.lineTo(42, 260); g.stroke();
          g.fillStyle = '#5e3c24'; g.fillRect(38, 180, 8, 34);
          fillEll(g, 42, 177, 5.8, 5.8, '#e8c048');
          g.fillStyle = safeGrad(g, 'l', [26, 212, 58, 218], [[0, '#fff0a4'], [0.5, '#e8c048'], [1, '#986c1e']]);
          g.beginPath(); rRect(g, 26, 210, 32, 7, 3); g.fill();
        });
      } else if (a === 'lute') {
        fillEll(g, 200, 236, 28, 22, '#a8703a', -0.4);
        strokeEll(g, 200, 236, 28, 22, '#5a3418', 2.2, -0.4);
        g.strokeStyle = '#6a4424'; g.lineWidth = 7.5;
        g.beginPath(); g.moveTo(186, 224); g.lineTo(234, 156); g.stroke();
        fillEll(g, 200, 236, 7, 7, '#2a1a10');
      } else if (a === 'book') {
        safeSave(g, () => {
          if (typeof g.translate === 'function' && typeof g.rotate === 'function') {
            g.translate(204, 226); g.rotate(-0.18); g.translate(-204, -226);
          }
          g.fillStyle = '#f2e8d4'; g.fillRect(178, 204, 52, 42);
          g.fillStyle = '#5e347e';
          g.beginPath(); rRect(g, 174, 200, 52, 42, 4); g.fill();
          g.strokeStyle = '#e8c860'; g.lineWidth = 2.0; g.stroke();
          g.beginPath(); g.moveTo(182, 200); g.lineTo(182, 242); g.stroke();
          drawStar4(g, 204, 221, 7, '#f6d86c', 0.9);
        });
      } else if (a === 'monocle') {
        const mx = cx + 25.0, my = (s.gender === 'girl' ? 132 : 133) + oy;
        strokeEll(g, mx, my, 19, 19, '#f0cc68', 2.8);
        safeAlpha(g, 0.20, () => fillEll(g, mx, my, 17, 17, '#a8dcff'));
        g.strokeStyle = '#f0cc68'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(mx + 19, my + 2); qTo(g, mx + 32, my + 48, mx + 12, shY + 26, mx + 19, my + 2); g.stroke();
      }
    }
    void H;
  }

  /* ───────── 비인간(BEAST) 8종 기본 256×256 (registerBeast로 업그레이드 가능) ───────── */
  const BEAST = {
    squirrel(face) {
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#1f2d22', '#3c5a38', '#141d15'], glow: '#ffe09e', rim: '#fff2cc', fx: 'leaf', fxCol: '#c8f098', orn: null }, 101, CX, 128);
      const fur = matTones('#c89262', true);
      fillEll(g, CX, 248, 86, 52, fur[2]);
      fillEll(g, CX, 244, 48, 36, '#fff4e0');
      for (const side of [-1, 1]) {
        const ex = CX + side * 66, ey = 68;
        fillEll(g, ex, ey, 34, 38, side < 0 ? fur[2] : fur[1], side * -0.2);
        strokeEll(g, ex, ey, 34, 38, '#5a321e', 2.2, side * -0.2);
        fillEll(g, ex, ey + 2, 20, 24, '#ffc4b0', side * -0.2);
      }
      fillEll(g, CX, 134, 80, 74, safeGrad(g, 'r', [CX - 26, 100, 10, CX, 134, 88], [[0, fur[3]], [0.6, fur[2]], [1, fur[0]]]));
      strokeEll(g, CX, 134, 80, 74, '#5a321e', 2.2);
      fillEll(g, CX, 168, 52, 34, '#fff4e0');
      fillEll(g, CX - 48, 164, 24, 16, '#fff4e0');
      fillEll(g, CX + 48, 164, 24, 16, '#fff4e0');
      const ey = face === 'shock' ? 120 : 126;
      for (const side of [-1, 1]) {
        const ex = CX + side * 34;
        if (face === 'happy' || face === 'closed') {
          g.strokeStyle = '#2e1812'; g.lineWidth = 4.6;
          g.beginPath(); g.moveTo(ex - 16, ey + 8); qTo(g, ex, ey - 10, ex + 16, ey + 8, ex - 16, ey + 8); g.stroke();
        } else {
          fillEll(g, ex, ey, 17, 21, safeGrad(g, 'l', [ex, ey - 20, ex, ey + 20], [[0, '#1e1014'], [0.7, '#3a2220'], [1, '#6c4230']]));
          fillEll(g, ex - 5, ey - 7, 6, 7.5, '#ffffff', -0.2);
          fillEll(g, ex + 6, ey + 8, 3, 3, '#e8f4ff');
          if (face === 'angry') {
            g.strokeStyle = '#4a2416'; g.lineWidth = 5;
            g.beginPath(); g.moveTo(ex - side * 16, ey - 16); g.lineTo(ex + side * 16, ey - 28); g.stroke();
          }
        }
      }
      if (face === 'cry') {
        fillEll(g, CX - 34, 168, 4.5, 18, '#90dcff');
        fillEll(g, CX + 34, 168, 4.5, 18, '#90dcff');
      }
      fillEll(g, CX, 152, 9.5, 6.8, '#5a2e38');
      fillEll(g, CX - 3, 149.5, 3, 1.8, '#ffffff');
      g.strokeStyle = '#5a2e38'; g.lineWidth = 2.6;
      if (face === 'shock') fillEll(g, CX, 176, 8, 10, '#5a2e38');
      else {
        g.beginPath();
        g.moveTo(CX - 14, 168); qTo(g, CX - 6, 178, CX, 168, CX - 14, 168);
        qTo(g, CX + 6, 178, CX + 14, 168, CX, 168); g.stroke();
      }
      g.strokeStyle = '#70442c'; g.lineWidth = 1.6;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(CX + side * 48, 156); g.lineTo(CX + side * 74, 152);
        g.moveTo(CX + side * 48, 164); g.lineTo(CX + side * 76, 166);
        g.stroke();
      }
      safeAlpha(g, 0.42, () => {
        fillEll(g, CX - 52, 168, 15, 7.5, '#ff8ea4');
        fillEll(g, CX + 52, 168, 15, 7.5, '#ff8ea4');
      });
      return cv;
    },

    cat(face) {
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#100c1e', '#261a42', '#0a0714'], glow: '#e8c458', rim: '#c4a4ff', fx: 'star', fxCol: '#ffe698', orn: 'eclipse' }, 202, CX, 134);
      const fur = ['#0c0914', '#181326', '#28203c', '#453864', '#6c5a90'];
      fillEll(g, CX, 248, 86, 48, fur[1]);
      fillPoly(g, [[104, 206], [152, 206], [142, 258], [114, 258]], '#f6f2ea');
      fillEll(g, CX - 14, 214, 14, 8, '#a82a42', -0.2);
      fillEll(g, CX + 14, 214, 14, 8, '#a82a42', 0.2);
      fillEll(g, CX, 214, 6, 6, '#e8c860');
      for (const side of [-1, 1]) {
        fillPoly(g, [[CX + side * 66, 100], [CX + side * 62, 22], [CX + side * 22, 68]], side < 0 ? fur[2] : fur[1]);
        fillPoly(g, [[CX + side * 56, 86], [CX + side * 56, 38], [CX + side * 30, 68]], '#7c446c');
      }
      fillEll(g, CX, 134, 78, 66, safeGrad(g, 'r', [CX - 28, 104, 10, CX, 134, 86], [[0, fur[3]], [0.55, fur[2]], [1, fur[0]]]));
      for (const side of [-1, 1]) {
        const ex = CX + side * 32, ey = 128;
        if (face === 'happy' || face === 'closed') {
          g.strokeStyle = '#ffd858'; g.lineWidth = 4;
          g.beginPath(); g.moveTo(ex - 16, ey + 2); qTo(g, ex, ey - 8, ex + 16, ey + 2, ex - 16, ey + 2); g.stroke();
        } else {
          fillEll(g, ex, ey, 18, 13, '#ffe066');
          fillEll(g, ex, ey, 4.2, 11.5, '#0a0812');
          fillEll(g, ex - 6, ey - 4, 3.2, 2.8, '#ffffff');
        }
      }
      strokeEll(g, CX + 32, 128, 25, 25, '#f0cc68', 3.4);
      g.strokeStyle = '#f0cc68'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(CX + 56, 136); qTo(g, CX + 72, 184, CX + 54, 214, CX + 56, 136); g.stroke();
      fillEll(g, CX, 154, 6.2, 4.2, '#e86a8a');
      g.strokeStyle = '#9a84b8'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(CX - 18, 166); qTo(g, CX, 174, CX + 18, 162, CX - 18, 166); g.stroke();
      g.strokeStyle = '#a89ac0'; g.lineWidth = 1.5;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(CX + side * 46, 152); g.lineTo(CX + side * 88, 146);
        g.moveTo(CX + side * 46, 162); g.lineTo(CX + side * 86, 164);
        g.stroke();
      }
      safeSave(g, () => {
        if (typeof g.translate === 'function' && typeof g.rotate === 'function') {
          g.translate(CX, 62); g.rotate(-0.08); g.translate(-CX, -62);
        }
        fillEll(g, CX, 68, 72, 13, fur[1]);
        g.fillStyle = safeGrad(g, 'l', [CX - 46, 0, CX + 46, 0], [[0, fur[3]], [0.5, fur[2]], [1, fur[0]]]);
        g.fillRect(CX - 44, 6, 88, 60);
        g.fillStyle = '#9a2a3e'; g.fillRect(CX - 44, 46, 88, 11);
      });
      return cv;
    },

    octopus(face) {
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#142038', '#243c64', '#0e1628'], glow: '#a894ff', rim: '#ffdae8', fx: 'bubble', fxCol: '#bce8ff', orn: 'runeRing' }, 303, CX, 120);
      const oct = matTones('#df7092', true);
      for (let i = 0; i < 5; i++) {
        const tx = 44 + i * 42;
        const bend = (i - 2) * 14;
        g.strokeStyle = i % 2 === 0 ? oct[2] : oct[1];
        g.lineWidth = 22; g.lineCap = 'round';
        g.beginPath();
        g.moveTo(tx, 184); qTo(g, tx + bend, 218, tx + bend * 0.4, 252, tx, 184); g.stroke();
        safeAlpha(g, 0.72, () => {
          fillEll(g, tx + bend * 0.3, 212, 5, 3.6, '#ffe8f0');
          fillEll(g, tx + bend * 0.5, 232, 4.5, 3.2, '#ffe8f0');
        });
      }
      fillEll(g, CX, 116, 88, 86, safeGrad(g, 'r', [CX - 32, 74, 14, CX, 116, 98], [[0, oct[4]], [0.45, oct[2]], [1, oct[0]]]));
      strokeEll(g, CX, 116, 88, 86, '#622238', 2.2);
      safeAlpha(g, 0.6, () => fillEll(g, CX - 34, 66, 20, 11, '#fff0f6', -0.4));
      for (const side of [-1, 1]) {
        const ex = CX + side * 34, ey = 132;
        fillEll(g, ex, ey, 19, 19, '#ffffff');
        fillEll(g, ex + (face === 'think' ? 5 : 0), ey + 2, 9.5, 11, '#261830');
        fillEll(g, ex - 4, ey - 5, 3.5, 3.5, '#ffffff');
        strokeEll(g, ex, ey, 26, 26, '#e8c860', 3.4);
      }
      g.strokeStyle = '#e8c860'; g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(CX - 8, 128); g.lineTo(CX + 8, 128); g.stroke();
      g.strokeStyle = '#621a34'; g.lineWidth = 3.4;
      if (face === 'smile' || face === 'happy') {
        g.beginPath(); g.moveTo(CX - 20, 174); qTo(g, CX, 190, CX + 20, 174, CX - 20, 174); g.stroke();
      } else if (face === 'shock') fillEll(g, CX, 180, 9, 11, '#621a34');
      else { g.beginPath(); g.moveTo(CX - 14, 178); g.lineTo(CX + 14, 178); g.stroke(); }
      return cv;
    },

    ai(face) {
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      const col = face === 'angry' ? '#ff5a7a' : face === 'sad' ? '#8c94e8' : (face === 'happy' || face === 'smile') ? '#74ffca' : '#68dcff';
      drawBackground(g, { bg: ['#0b1324', '#162846', '#080e1a'], glow: col, rim: '#ffffff', fx: 'spark', fxCol: col, orn: 'constell' }, 404, CX, CX);
      fillEll(g, CX, CX, 102, 102, safeGrad(g, 'r', [CX, CX, 40, CX, CX, 104], [[0, '#14223a'], [0.78, '#1e3050'], [1, '#0a1220']]));
      strokeEll(g, CX, CX, 102, 102, '#4a6890', 3.5);
      safeDash(g, [18, 10]); strokeEll(g, CX, CX, 88, 88, col, 3.0);
      safeDash(g, [8, 14]); strokeEll(g, CX, CX, 70, 70, mixHex(col, '#ffffff', 0.45), 2.0);
      safeDash(g, []);
      fillEll(g, CX, CX, 52, 52, safeGrad(g, 'r', [CX, CX, 6, CX, CX, 52], [[0, '#ffffff'], [0.22, col], [0.65, shadeHex(col, 0.48)], [1, '#081222']]));
      if (face === 'closed') { g.fillStyle = '#18243c'; g.fillRect(CX - 54, CX - 10, 108, 20); }
      else { drawStar4(g, CX, CX, 24, '#ffffff', 0.85); fillEll(g, CX - 16, CX - 18, 9, 5.5, '#ffffff', -0.4); }
      return cv;
    },

    shade(face) {
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#08040e', '#260b24', '#040208'], glow: '#ff2e5e', rim: '#ff8ea8', fx: 'smoke', fxCol: '#ff2e5e', orn: 'eclipse' }, 505, CX, CX);
      for (let i = 0; i < 4; i++) {
        safeAlpha(g, 0.25 + i * 0.16, () => fillEll(g, CX, CX - 4, 96 - i * 16, 92 - i * 15, i === 3 ? '#050308' : '#1b0b28'));
      }
      if (face !== 'closed') {
        for (const side of [-1, 1]) {
          const ex = CX + side * 36, ey = 122;
          fillEll(g, ex, ey, 22, 11, rgba('#ff2a5a', 0.35));
          fillEll(g, ex, ey, 14, 6.5, '#ff3462');
          fillEll(g, ex, ey, 7, 2.8, '#fff2f6');
        }
      }
      if (face === 'angry' || face === 'shock') {
        g.strokeStyle = '#ff3462'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(CX - 42, 174); qTo(g, CX, 190, CX + 42, 174, CX - 42, 174); g.stroke();
      }
      return cv;
    },

    spirit(face) {
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#112416', '#264d2b', '#0b180e'], glow: '#c8ff8c', rim: '#e8ffc4', fx: 'leaf', fxCol: '#b6f088', orn: null }, 606, CX, 124);
      const leaf = matTones('#5ca84e', true);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        fillEll(g, CX + Math.cos(a) * 86, 124 + Math.sin(a) * 88, 29, 25, i % 3 === 0 ? leaf[3] : i % 2 === 0 ? leaf[2] : leaf[1]);
      }
      fillEll(g, CX, 128, 68, 76, safeGrad(g, 'l', [CX - 68, 60, CX + 68, 196], [[0, '#8d623e'], [0.55, '#6a4428'], [1, '#442a16']]));
      strokeEll(g, CX, 128, 68, 76, '#2a180c', 2.4);
      safeAlpha(g, 0.35, () => {
        g.strokeStyle = '#3c2412'; g.lineWidth = 2.0;
        for (const ox of [-38, -22, 24, 38]) {
          g.beginPath(); g.moveTo(CX + ox, 84); qTo(g, CX + ox + 4, 128, CX + ox, 174, CX + ox, 84); g.stroke();
        }
      });
      for (const side of [-1, 1]) {
        const ex = CX + side * 26, ey = 120;
        if (face === 'closed' || face === 'sad') {
          g.strokeStyle = '#d8ffb0'; g.lineWidth = 4;
          g.beginPath(); g.moveTo(ex - 12, ey); g.lineTo(ex + 12, ey); g.stroke();
        } else {
          fillEll(g, ex, ey, 14, 11, '#d8ffb0');
          fillEll(g, ex, ey, 6.5, 6.5, '#ffffff');
        }
      }
      fillEll(g, CX, 166, 18, face === 'smile' ? 10 : 7, '#341e10');
      return cv;
    },

    whale() {
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#1c3c68', '#4888c4', '#224878'], glow: '#e8f6ff', rim: '#ffffff', fx: 'star', fxCol: '#fff8dc', orn: 'dawnRing' }, 707, CX, 136);
      fillEll(g, CX, 146, 108, 74, safeGrad(g, 'l', [CX - 40, 80, CX + 40, 220], [[0, '#f4fbff'], [0.55, '#b6dfff'], [1, '#7ab0e0']]));
      strokeEll(g, CX, 146, 108, 74, '#4c74a4', 2.0);
      for (const [bx, by, br] of [[38, 92, 24], [218, 86, 22], [58, 200, 26], [198, 198, 28], [CX, 208, 66]]) {
        fillEll(g, bx, by, br, br * 0.62, '#ffffff');
      }
      fillEll(g, 88, 138, 13, 15, '#1e3054');
      fillEll(g, 83, 132, 4.5, 5, '#ffffff');
      g.strokeStyle = '#6288b8'; g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(118, 178); qTo(g, 150, 184, 176, 172, 118, 178); g.stroke();
      fillEll(g, 176, 56, 6, 7, '#e8f6ff');
      fillEll(g, 188, 42, 7.5, 6, '#ffffff');
      fillEll(g, 162, 40, 5.5, 5.5, '#fff8dc');
      return cv;
    },

    armor(face) {
      const cv = makeCanvas(SZ, SZ), g = cv.getContext('2d');
      if (!g) return cv;
      drawBackground(g, { bg: ['#0e1424', '#223254', '#080c16'], glow: '#8ad8ff', rim: '#dceeff', fx: 'frost', fxCol: '#d8eeff', orn: 'iceCrest' }, 808, CX, 118);
      const M = matTones('#c4d0e6', false);
      fillPoly(g, [[20, 258], [38, 194], [92, 178], [164, 178], [218, 194], [236, 258]], M[1]);
      fillEll(g, 56, 210, 36, 24, safeGrad(g, 'l', [26, 188, 86, 232], [[0, M[4]], [1, M[1]]]), -0.3);
      fillEll(g, 200, 210, 36, 24, safeGrad(g, 'l', [170, 188, 230, 232], [[0, M[2]], [1, M[0]]]), 0.3);
      fillEll(g, CX, 118, 70, 82, safeGrad(g, 'l', [CX - 70, 50, CX + 70, 180], [[0, M[4]], [0.35, M[2]], [0.85, M[1]], [1, M[0]]]));
      strokeEll(g, CX, 118, 70, 82, '#2a344c', 2.4);
      g.fillStyle = '#05060c';
      g.fillRect(CX - 54, 110, 108, 22);
      g.fillRect(CX - 10, 128, 20, 48);
      if (face !== 'closed') {
        for (const side of [-1, 1]) {
          fillEll(g, CX + side * 30, 121, 12, 6, rgba('#82dcff', 0.45));
          fillEll(g, CX + side * 30, 121, 7, 3.2, '#e8faff');
        }
      }
      g.fillStyle = safeGrad(g, 'l', [CX - 48, 0, CX + 48, 52], [[0, '#fff2b0'], [0.5, '#e8c048'], [1, '#a87c24']]);
      g.beginPath();
      g.moveTo(CX - 48, 48); g.lineTo(CX - 54, 8); g.lineTo(CX - 22, 30); g.lineTo(CX, 2);
      g.lineTo(CX + 22, 30); g.lineTo(CX + 54, 8); g.lineTo(CX + 48, 48); g.closePath(); g.fill();
      g.strokeStyle = '#684a14'; g.lineWidth = 2.0; g.stroke();
      fillEll(g, CX, 32, 6, 7, '#64c8ff');
      return cv;
    },
  };

  /* ───────── 해석 · 캐시 · 확장 등록 API ───────── */
  function resolve(who) {
    if (!who) return null;
    if (who === 'hero') return G.story && G.story.heroLook ? G.story.heroLook(G.state) : { gender: (G.state && G.state.gender) || 'boy' };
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

  function resolveCid(who) {
    if (!who) return null;
    if (who === 'hero') return (G.state && G.state.gender === 'girl') ? 'hero_girl' : 'hero_boy';
    if (typeof who === 'string') return who;
    if (who.cid) return who.cid;
    if (who.id) return who.id;
    return null;
  }

  function clearCache() { cache.clear(); }

  function registerArchetype(name, hooks) {
    if (!name || !hooks || typeof hooks !== 'object') return;
    _ext.archetypes[name] = Object.assign({}, _ext.archetypes[name] || {}, hooks);
    clearCache();
  }
  function registerCharOverlay(cid, fn) {
    if (!cid || typeof fn !== 'function') return;
    _ext.overlays[cid] = fn;
    clearCache();
  }
  function registerSignature(cid, sigObj) {
    if (!cid || !sigObj || typeof sigObj !== 'object') return;
    CHAR_SIG[cid] = Object.assign({}, CHAR_SIG[cid] || {}, sigObj);
    clearCache();
  }
  function registerWardrobe(fn) {
    if (typeof fn !== 'function') return;
    _ext.wardrobe.push(fn);
    clearCache();
  }
  function registerBeast(kind, fn) {
    if (!kind || typeof fn !== 'function') return;
    BEAST[kind] = fn;
    clearCache();
  }

  function get(who, face) {
    const look = resolve(who);
    if (!look) return null;
    const cid = resolveCid(who);
    face = face || 'normal';
    const key = (cid || '') + '|' + JSON.stringify(look) + '|' + face;
    let c = cache.get(key);
    if (!c) {
      c = look.kind && BEAST[look.kind] ? BEAST[look.kind](face, look) : human(look, face, cid);
      cache.set(key, c);
      if (cache.size > 320) cache.delete(cache.keys().next().value);
    }
    return c;
  }

  function draw(cv, who, face) {
    if (!cv) return;
    const g = cv.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = true;
    try { g.imageSmoothingQuality = 'high'; } catch (_) { /* 무시 */ }
    g.clearRect(0, 0, cv.width, cv.height);
    const img = get(who, face);
    if (!img) return;
    const s = Math.min(cv.width, cv.height) / SZ;
    const dw = Math.round((img.width || SZ) * s);
    const dh = Math.round((img.height || SZ) * s);
    const dx = Math.round((cv.width - dw) / 2);
    const dy = Math.round((cv.height - dh) / 2);
    g.drawImage(img, 0, 0, img.width || SZ, img.height || SZ, dx, dy, dw, dh);
  }

  const _lib = {
    SZ, CX, OUT, makeCanvas, toHex, rgbOf, rgba, hexFromRgb, mixHex, shadeHex, lumOf,
    qTo, bTo, ell, rRect, safeClip, safeDash, safeGrad, safeSave, safeAlpha,
    drawStar4, fillEll, strokeEll, fillPoly, prng, strHash,
    getSkinPal, matTones, softOutline, drawBackground, traceFacePath, FACES, classifyArchetype,
  };

  void U;
  G.portraits = {
    draw, get, human, BEAST, FACES: Object.keys(FACES), SZ, clearCache, resolve, CHAR_SIG,
    _ext, _lib,
    registerArchetype, registerCharOverlay, registerSignature, registerWardrobe, registerBeast,
  };
})();
