/* 들판의 고정 사물: 나무 · 덤불 · 바위 · 꽃 · 풀숲 · 선인장 …
   - 5단계 입체 명암(차가운 그늘 · 따뜻한 하이라이트 · 림라이트) + 선택적 컬러 틴트 외곽선(selOutline)
   - 층별 나뭇잎 클러스터, 뿌리·수피 질감, 접지 그림자, 변형 다양성(v=0..3) 강화
   obj 격자에 번호로 들어간다. ground: 바닥 묶음에 함께 그림(밟고 지나감) · solid: 막힘 · cut: 칼로 벤다 · lift/bomb/burn */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, X = G.gfx, TL = G.tiles;

  const O = {
    NONE: 0, TREE: 1, PINE: 2, PALM: 3, DEAD: 4, BLOSSOM: 5, SHROOM: 6, CRYSTAL: 7, BUSH: 8, ROCK: 9, BOULDER: 10,
    FLOWER: 11, TALL: 12, STUMP: 13, CACTUS: 14, REED: 15, ICESPIKE: 16, PEBBLE: 17, FENCEH: 18, FENCEV: 19, LILY: 20,
    SNOWTREE: 21, BIGTREE: 22, GRAVE: 23, BONES: 24, CORAL: 25, LAMP: 26, SIGNPOST: 27, WELL: 28, PILLAR: 29, RUBBLE: 30,
    HEDGE: 31, WALLH: 32, WALLV: 33, BARREL: 34, CRATE: 35, BENCH: 36, PLANTER: 37, HAY: 38, SCARECROW: 39, CART: 40, BANNER: 41, NET: 42, POTS: 43,
  };
  const DEF = [];
  const def = (id, p) => { DEF[id] = Object.assign({ id }, p); };
  def(O.TREE, { name: '나무', solid: 1, big: 1, burn: 1 });
  def(O.BIGTREE, { name: '고목', solid: 1, big: 1 });
  def(O.PINE, { name: '전나무', solid: 1, big: 1, burn: 1 });
  def(O.SNOWTREE, { name: '눈 덮인 전나무', solid: 1, big: 1 });
  def(O.PALM, { name: '야자수', solid: 1, big: 1 });
  def(O.DEAD, { name: '마른 나무', solid: 1, big: 1, burn: 1 });
  def(O.BLOSSOM, { name: '꽃나무', solid: 1, big: 1 });
  def(O.SHROOM, { name: '큰 버섯', solid: 1, big: 1 });
  def(O.CRYSTAL, { name: '수정', solid: 1, big: 1 });
  def(O.BUSH, { name: '덤불', solid: 1, cut: 1, lift: 1, burn: 1, drop: 'bush' });
  def(O.ROCK, { name: '돌', solid: 1, lift: 2, drop: 'rock' });
  def(O.BOULDER, { name: '바위', solid: 1, bomb: 1, big: 1 });
  def(O.FLOWER, { name: '꽃', ground: 1 });
  def(O.TALL, { name: '풀숲', ground: 1, cut: 1, burn: 1, drop: 'grass', wade: 1 });
  def(O.PEBBLE, { name: '자갈', ground: 1 });
  def(O.STUMP, { name: '그루터기', solid: 1 });
  def(O.CACTUS, { name: '선인장', solid: 1, cut: 1, hurt: 1 });
  def(O.REED, { name: '갈대', ground: 1, cut: 1, wade: 1 });
  def(O.LILY, { name: '연잎', ground: 1 });
  def(O.ICESPIKE, { name: '얼음 가시', solid: 1, burn: 1, melt: 1 });
  def(O.FENCEH, { name: '울타리', solid: 1 });
  def(O.FENCEV, { name: '울타리', solid: 1 });
  def(O.GRAVE, { name: '묘비', solid: 1 });
  def(O.BONES, { name: '뼈', ground: 1 });
  def(O.CORAL, { name: '산호', solid: 1 });
  def(O.LAMP, { name: '가로등', solid: 1, light: '#ffd86a' });
  def(O.SIGNPOST, { name: '이정표', solid: 1 });
  def(O.WELL, { name: '우물', solid: 1, big: 1 });
  def(O.PILLAR, { name: '돌기둥', solid: 1, big: 1 });
  def(O.RUBBLE, { name: '잔해', solid: 1, bomb: 1 });
  def(O.HEDGE, { name: '생울타리', solid: 1 });
  def(O.WALLH, { name: '돌담', solid: 1 });
  def(O.WALLV, { name: '돌담', solid: 1 });
  def(O.BARREL, { name: '통', solid: 1 });
  def(O.CRATE, { name: '나무 상자', solid: 1 });
  def(O.BENCH, { name: '긴 의자', solid: 1 });
  def(O.PLANTER, { name: '꽃 화분', solid: 1 });
  def(O.HAY, { name: '건초 더미', solid: 1, burn: 1 });
  def(O.SCARECROW, { name: '허수아비', solid: 1, big: 1 });
  def(O.CART, { name: '수레', solid: 1, big: 1 });
  def(O.BANNER, { name: '깃발', solid: 1, big: 1 });
  def(O.NET, { name: '그물 걸이', solid: 1, big: 1 });
  def(O.POTS, { name: '항아리', solid: 1 });

  const n2 = U.noise2;
  const cache = {};
  const OUT = '#2a1e2e';

  /* ───────── 5단계 조화 셀 명암 & 컬러 틴트 외곽선 (눈 피로 완화) ───────── */
  function ramp5(hex) {
    const [r, g, b] = U.rgb(hex);
    const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    const cool = lum > 0.65 ? 0.20 : 0.08;
    const c0 = U.mix(U.shade(hex, 0.56), '#2a1e34', 0.34 + cool * 0.18);
    const c1 = U.mix(U.shade(hex, 0.80 - cool * 0.08), '#42365c', cool * 0.44);
    const c2 = hex;
    const c3 = U.mix(hex, '#f6eee0', 0.22);
    const c4 = U.mix(hex, '#f8f1e4', 0.34);
    return [c0, c1, c2, c3, c4];
  }
  function selOutline(src, baseOut) {
    const w = src.width + 2, h = src.height + 2;
    const c = X.canvas(w, h), g = X.ctx(c);
    g.drawImage(src, 1, 1);
    const img = g.getImageData(0, 0, w, h), d = img.data;
    const a = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3] > 40 ? 1 : 0;
    const [br, bg, bb] = U.rgb(baseOut || OUT);
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (a[i]) continue;
      let mr = 0, mg = 0, mb = 0, minL = 9999, fromB = false, fromT = false;
      for (let k = 0; k < 4; k++) {
        const nx = x + dirs[k][0], ny = y + dirs[k][1];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (!a[ni]) continue;
        const r = d[ni * 4], gg = d[ni * 4 + 1], b = d[ni * 4 + 2];
        const lum = r * 0.3 + gg * 0.59 + b * 0.11;
        if (lum < minL) { minL = lum; mr = r; mg = gg; mb = b; }
        if (dirs[k][1] === 1) fromB = true;
        if (dirs[k][1] === -1) fromT = true;
      }
      if (minL > 999) continue;
      const darkMul = fromB && !fromT ? 0.52 : fromT ? 0.36 : 0.44;
      const mixK = fromB && !fromT ? 0.58 : 0.48;
      d[i * 4] = Math.round(mr * darkMul * mixK + br * (1 - mixK));
      d[i * 4 + 1] = Math.round(mg * darkMul * mixK + bg * (1 - mixK));
      d[i * 4 + 2] = Math.round(mb * darkMul * mixK + bb * (1 - mixK));
      d[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  function contactShadow(b, cx, cy, rx, ry) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        const q = dx * dx + dy * dy;
        if (q <= 1 && b.get(x, y) < 40) b.px(x, y, '#161028', q < 0.45 ? 0.34 : 0.18);
      }
    }
  }

  /* ───────── 5단계 잎 클러스터 ───────── */
  function leafPal5(reg, kind) {
    const P = TL.PAL[reg] || TL.PAL.green;
    if (kind === 'blossom') return ['#863a64', '#b45684', '#de7ea8', '#f0a6c8', '#f6dce8'];
    if (kind === 'dead') return ['#322422', '#47342b', '#5e4638', '#7c604a', '#967c64'];
    const g = P.g;
    return [U.mix(U.shade(g[0], 0.72), '#261e36', 0.32), U.mix(U.shade(g[0], 0.90), '#322844', 0.16), g[0], g[1], U.mix(g[2], '#f2ecd8', 0.18)];
  }
  // 둥근 잎 뭉치: 부드러운 조화 셀 명암 + 내부 1px 노이즈 정돈
  function blob(b, cx, cy, r, cols, seed, ryMul) {
    const rym = ryMul || 0.92;
    const ry = r * rym;
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
        const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / rym;
        const wob = (n2(x, y, seed) - 0.5) * 1.5;
        const d = dx * dx + dy * dy;
        const rr = r + wob * 0.45;
        if (d > rr * rr) continue;
        const lit = (-dx * 0.58 - dy * 0.82) / r + (n2(x >> 1, y >> 1, seed + 1) - 0.5) * 0.28 + (n2(x, y, seed + 3) - 0.5) * 0.06;
        const edgeRim = d > (rr - 1.35) * (rr - 1.35) && dx * 0.5 + dy * 0.85 < -r * 0.15;
        let c;
        if (edgeRim && lit > 0.28) c = cols[3];
        else if (lit > 0.58) c = cols[4];
        else if (lit > 0.14) c = cols[3];
        else if (lit > -0.26) c = cols[2];
        else if (lit > -0.62) c = cols[1];
        else c = cols[0];
        b.px(x, y, c);
      }
    }
  }
  function barkCol(kind) {
    return kind === 'dead' ? ramp5('#523a2c') : ramp5('#66462e');
  }
  function tree(reg, v, kind) {
    const isBig = kind === 'big';
    const W = isBig ? 42 : 36, H = isBig ? 48 : 44, b = X.brush(W, H);
    const cols = leafPal5(reg, kind);
    const bark = barkCol(kind);
    const cx = Math.floor(W / 2) + ((v * 3) % 3) - 1;
    const baseY = H - 2;
    const topTrunk = isBig ? 24 : 25;
    // 접지 그림자
    contactShadow(b, cx, baseY, isBig ? 12 : 9.5, 3.2);
    // 줄기 + 수피 세로 결 + 뿌리 퍼짐
    const tw = isBig ? 4 : 3;
    for (let y = topTrunk; y <= baseY; y++) {
      const flare = y > baseY - 5 ? Math.floor((y - (baseY - 5)) * 0.72) : 0;
      const sway = Math.round(Math.sin((y - topTrunk) * 0.18 + v) * 0.55);
      for (let x = cx - tw - flare + sway; x <= cx + tw - 1 + flare + sway; x++) {
        const rel = (x - (cx + sway)) / (tw + flare + 0.4);
        const grain = n2(x, y >> 1, v * 5 + 11);
        let c = rel < -0.5 ? bark[3] : rel < -0.1 ? bark[2] : rel < 0.45 ? bark[1] : bark[0];
        if (grain > 0.78 && rel < 0.15) c = bark[3];
        else if (grain < 0.2) c = bark[0];
        if (y < topTrunk + 4) c = bark[0]; // 수관 아래 드리운 그늘
        b.px(x, y, c);
      }
    }
    // 뻗어 나온 굵은 뿌리 & 밑동 이끼
    b.line(cx - tw, baseY - 2, cx - tw - 4, baseY, bark[2]); b.px(cx - tw - 4, baseY + 1, bark[0]);
    b.line(cx + tw - 1, baseY - 2, cx + tw + 3, baseY, bark[1]); b.px(cx + tw + 3, baseY + 1, bark[0]);
    if (isBig) {
      // 고목의 구멍(옹이) & 밑동 이끼
      b.ellipse(cx, baseY - 10, 1.8, 2.4, bark[0]); b.px(cx, baseY - 11, '#221824');
      b.px(cx - tw - 1, baseY - 1, cols[2]); b.px(cx - tw, baseY - 2, cols[3]); b.px(cx + tw, baseY - 1, cols[1]);
    }
    if (kind === 'dead') {
      b.line(cx, topTrunk + 1, cx - 10, 11, bark[2]); b.line(cx - 1, topTrunk + 2, cx - 9, 12, bark[0]);
      b.line(cx - 1, topTrunk, cx + 9, 9, bark[2]); b.line(cx, topTrunk + 1, cx + 10, 10, bark[0]);
      b.line(cx - 5, 18, cx - 13, 15, bark[3]); b.line(cx - 7, 14, cx - 11, 8, bark[2]);
      b.line(cx + 4, 17, cx + 13, 18, bark[2]); b.line(cx + 6, 13, cx + 12, 7, bark[3]);
      b.line(cx, 20, cx + 1 + (v % 2), 5, bark[3]);
      b.px(cx - 10, 10, bark[4]); b.px(cx + 10, 9, bark[4]);
      if (v % 2 === 0) { b.px(cx - 12, 16, '#8a603a'); b.px(cx + 11, 19, '#7a5232'); }
      return selOutline(b.put(), OUT);
    }
    // 층별 나뭇잎 클러스터 (뒤 어두운 층 → 가운데 몸체 → 앞 밝은 뭉치 → 윗 림라이트)
    const s = v * 11 + (isBig ? 23 : 3);
    const P = TL.PAL[reg] || TL.PAL.green;
    if (isBig) {
      blob(b, cx - 9, 21, 9.5, [cols[0], cols[0], cols[1], cols[2], cols[3]], s, 0.85);
      blob(b, cx + 9, 20, 9.5, [cols[0], cols[0], cols[1], cols[2], cols[3]], s + 3, 0.85);
      blob(b, cx, 23, 10, [cols[0], cols[0], cols[1], cols[2], cols[2]], s + 6, 0.78);
      blob(b, cx - 7, 15, 9.5, cols, s + 9, 0.88);
      blob(b, cx + 7, 14, 9.5, cols, s + 13, 0.88);
      blob(b, cx, 10, 11.5, cols, s + 17, 0.88);
      blob(b, cx - 3, 8, 6.2, [cols[2], cols[2], cols[3], cols[4], cols[4]], s + 21, 0.82);
      // 덩굴 가닥
      b.vline(cx - 8, 26, 31, cols[2]); b.px(cx - 8, 32, cols[3]);
      b.vline(cx + 9, 25, 29, cols[1]); b.px(cx + 9, 30, cols[2]);
    } else {
      blob(b, cx - 6, 20, 8.2, [cols[0], cols[0], cols[1], cols[2], cols[3]], s, 0.86);
      blob(b, cx + 6, 19, 8.2, [cols[0], cols[0], cols[1], cols[2], cols[3]], s + 4, 0.86);
      blob(b, cx, 21, 8.5, [cols[0], cols[1], cols[1], cols[2], cols[3]], s + 8, 0.8);
      blob(b, cx - 5, 14, 7.6, cols, s + 12, 0.88);
      blob(b, cx + 5, 13, 7.4, cols, s + 16, 0.88);
      blob(b, cx, 10, 9.2, cols, s + 20, 0.88);
      blob(b, cx - 2, 8, 4.8, [cols[2], cols[3], cols[3], cols[4], cols[4]], s + 24, 0.8);
    }
    // 꽃잎 / 열매 (눈부신 순백 1px 점 완화)
    if (kind === 'blossom') {
      for (let i = 0; i < 5; i++) {
        const px = cx - 9 + ((i * 7 + v * 5) % 19), py = 8 + ((i * 5 + v * 3) % 15);
        if (b.get(px, py) > 40) { b.px(px, py, '#f6dce8'); b.px(px + 1, py, '#ea98be'); }
      }
      if (v % 2 === 0) { b.px(cx - 8, baseY, '#eeb4d0'); b.px(cx + 6, baseY - 1, '#f4d4e4'); }
    } else if (v % 2 === 0) {
      for (let i = 0; i < (isBig ? 4 : 3); i++) {
        const px = cx - 8 + ((i * 7 + v * 3) % 17), py = 9 + ((i * 5 + v * 2) % 13);
        if (b.get(px, py) > 40) { b.px(px, py, P.g[3]); b.px(px, py - 1, '#f2e8cc'); }
      }
    }
    return selOutline(b.put(), OUT);
  }
  function pine(reg, v, snowy) {
    const W = 30, H = 48, b = X.brush(W, H);
    const cols = leafPal5(reg);
    const bark = ramp5('#5c3e26');
    const cx = 15, baseY = H - 2;
    contactShadow(b, cx, baseY, 8.5, 2.8);
    // 줄기 + 뿌리
    for (let y = 35; y <= baseY; y++) {
      b.px(cx - 2, y, bark[0]); b.px(cx - 1, y, bark[2]); b.px(cx, y, bark[3]); b.px(cx + 1, y, bark[1]); b.px(cx + 2, y, bark[0]);
    }
    b.px(cx - 3, baseY, bark[1]); b.px(cx + 3, baseY, bark[0]);
    // 4단 처진 침엽수 가지 (아래 그림자 → 5단계 솔잎 → 눈 덮임)
    for (let tier = 3; tier >= 0; tier--) {
      const top = 3 + tier * 8, hgt = 13, half = 5.2 + tier * 2.45;
      for (let y = top; y < top + hgt; y++) {
        const prog = (y - top) / hgt;
        const w = prog * half + (n2(y, tier, v + 5) - 0.5) * 1.1;
        for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) {
          const rel = (x - cx) / (half + 0.01);
          const droop = ((x + tier * 3) & 1) ? 0 : 1;
          if (y === top + hgt - 1 && droop && n2(x, tier, v) > 0.42) continue;
          let c;
          if (y >= top + hgt - 2) c = cols[0];
          else if (rel < -0.45 && prog < 0.72) c = cols[4];
          else if (rel < -0.1) c = cols[3];
          else if (rel < 0.35) c = cols[2];
          else c = cols[1];
          if (n2(x, y, v + tier * 7) > 0.92 && rel < 0.22 && y < top + hgt - 2) c = cols[3];
          if (snowy) {
            const scov = (1 - prog) * 3.8 + (n2(x, tier, 7) * 2.0);
            if ((y - top) < scov && rel < 0.65) c = (y - top) < 2 && rel < 0.2 ? '#edf2f8' : rel < -0.1 ? '#e2eaf4' : '#cbd7e8';
          }
          b.px(x, y, c);
        }
      }
      if (snowy) {
        for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
          if (n2(x, tier, 9) > 0.45 && b.get(x, top + hgt - 2) > 40) {
            b.px(x, top + hgt - 2, x < cx ? '#eaf0f6' : '#d2deee');
          }
        }
      }
    }
    b.px(cx, 2, snowy ? '#edf2f8' : cols[3]);
    return selOutline(b.put(), OUT);
  }
  function palm(v) {
    const W = 38, H = 48, b = X.brush(W, H);
    const bark = ramp5('#8c663c');
    contactShadow(b, 19, 45, 8, 2.6);
    let x = 19;
    const curveDir = (v % 2 === 0 ? 1 : -1) * 0.28;
    for (let y = 45; y > 14; y--) {
      x += Math.sin(y * 0.14 + v) * 0.22 + curveDir * (y < 32 ? 0.55 : 0.2);
      const rx = Math.round(x), ring = y % 3 === 0;
      const w = y > 40 ? 2 : 1;
      for (let ox = -w; ox <= w; ox++) {
        let c = ox === -w ? bark[3] : ox === w ? bark[0] : ring ? bark[1] : bark[2];
        if (ox === 0 && !ring && y % 6 === 1) c = bark[4];
        b.px(rx + ox, y, c);
      }
    }
    const tx = Math.round(x), ty = 14;
    const leaf = ramp5('#4ea846');
    const fronds = [[-15, 5], [-11, -6], [-2, -10], [9, -7], [15, 4], [-7, 9], [7, 10]];
    for (let fi = 0; fi < fronds.length; fi++) {
      const [fx, fy] = fronds[fi];
      const back = fi >= 5;
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, px = Math.round(tx + fx * t), py = Math.round(ty + fy * t + Math.sin(t * Math.PI) * -3.5 + t * t * 5.2);
        const topC = back ? leaf[2] : (t < 0.65 ? leaf[4] : leaf[3]);
        const midC = back ? leaf[1] : leaf[2];
        const botC = leaf[0];
        b.px(px, py, topC);
        b.px(px, py + 1, midC);
        if (i % 2 === 1 || (i > 2 && i < 12)) { b.px(px + (fx > 0 ? -1 : 1), py + 2, botC); if (i > 3 && i < 11) b.px(px, py + 3, botC); }
      }
    }
    // 코코넛 뭉치
    for (const [ox, oy] of [[-2, 2], [2, 2], [0, 3.5]]) { b.ellipse(tx + ox, ty + oy, 1.9, 1.8, '#5a3a20'); b.px(tx + ox - 1, ty + oy - 1, '#a87c4a'); }
    return selOutline(b.put(), OUT);
  }
  function shroom(v) {
    const W = 32, H = 38, b = X.brush(W, H);
    const stem = ramp5('#dcd4e6');
    const cap = v % 2 ? ramp5('#c84e74') : ramp5('#be4ca8');
    contactShadow(b, 16, 35, 9, 2.8);
    // 줄기 + 주름 + 아가미 그림자
    for (let y = 17; y <= 35; y++) {
      const hw = 2.6 + (y > 28 ? (y - 28) * 0.25 : 0);
      for (let x = Math.round(16 - hw); x <= Math.round(16 + hw); x++) {
        const rel = (x - 16) / hw;
        let c = y < 20 ? stem[0] : rel < -0.45 ? stem[4] : rel < 0.15 ? stem[3] : rel < 0.55 ? stem[2] : stem[1];
        if (y === 22 && Math.abs(rel) < 0.9) c = rel < 0 ? stem[3] : stem[1]; // 턱살 고리
        b.px(x, y, c);
      }
    }
    // 갓 밑 아가미
    b.ellipse(16, 17, 12.2, 3.4, '#5a2448');
    for (let x = 5; x < 27; x += 2) b.px(x, 18, '#8a4c78');
    // 갓 윗면 5단계 입체 명암 + 반점
    for (let y = 4; y < 19; y++) for (let x = 2; x < 30; x++) {
      const dx = (x - 16) / 13.4, dy = (y - 17) / 12.8;
      if (dx * dx + dy * dy * 2.1 > 1 || y > 18) continue;
      const lit = -dx * 0.52 - dy * 0.92;
      let c = lit > 0.72 ? cap[4] : lit > 0.34 ? cap[3] : lit > -0.1 ? cap[2] : lit > -0.45 ? cap[1] : cap[0];
      if (y === 18) c = cap[0];
      b.px(x, y, c);
    }
    const spots = [[9, 9, 2], [15, 7, 1.8], [22, 10, 1.7], [11, 14, 1.5], [19, 14, 1.6], [6, 13, 1.2]];
    for (let i = 0; i < spots.length; i++) {
      const [sx, sy, sr] = spots[i];
      const ox = ((v + i) % 3) - 1;
      b.ellipse(sx + ox, sy, sr, sr * 0.75, '#f2e2ec');
      b.px(sx + ox - 1, sy - 1, '#f8eef2');
    }
    return selOutline(b.put(), OUT);
  }
  function crystal(v) {
    const W = 26, H = 36, b = X.brush(W, H);
    const hues = [['#f2be44', '#fff2b0'], ['#68ccf4', '#d8f8ff'], ['#c882f8', '#f2dcff'], ['#5ae09e', '#d6ffea']];
    const [baseH, tipH] = hues[v % hues.length];
    const cr = ramp5(baseH);
    contactShadow(b, 13, 33, 9, 2.5);
    const shards = [[13, 3, 5.2], [7, 12, 3.6], [19, 10, 3.6], [10, 19, 3.1], [16, 18, 3.1]];
    for (const [cx, top, w] of shards) {
      for (let y = top; y < 33; y++) {
        const hw = y < top + w * 1.4 ? (y - top) * 0.72 : w - (y - top - w * 1.4) * 0.04;
        for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
          const rel = (x - cx) / (hw + 0.01);
          let c = y < top + 3 ? tipH : rel < -0.25 ? cr[4] : rel < 0.05 ? '#f2f0ec' : rel < 0.45 ? cr[2] : cr[0];
          if (y > 29) c = cr[0];
          b.px(x, y, c);
        }
      }
    }
    return selOutline(b.put(), U.mix(cr[0], '#161028', 0.5));
  }
  function bush(reg, v) {
    const b = X.brush(20, 18);
    const cols = leafPal5(reg);
    contactShadow(b, 10, 15, 7.5, 2.4);
    blob(b, 6.5, 11, 5.2, [cols[0], cols[0], cols[1], cols[2], cols[3]], v * 5 + 1, 0.85);
    blob(b, 13.5, 11, 5.2, [cols[0], cols[0], cols[1], cols[2], cols[3]], v * 5 + 2, 0.85);
    blob(b, 10, 7.8, 5.6, cols, v * 5 + 3, 0.86);
    if (v === 1) { b.px(6, 7, '#df687e'); b.px(6, 6, '#f0b8c4'); b.px(13, 9, '#df687e'); }
    else if (v === 2) { b.px(7, 8, '#e8ce68'); b.px(12, 7, '#f0e8dc'); b.px(10, 11, '#e896b8'); }
    else if (v === 3) { b.px(8, 6, '#cfe4f0'); b.px(13, 10, '#e47a52'); }
    return selOutline(b.put(), OUT);
  }
  function rock(reg, v, big) {
    const P = TL.PAL[reg] || TL.PAL.green;
    const rc = ramp5(P.c[1]);
    const W = big ? 32 : 18, H = big ? 28 : 16, b = X.brush(W, H);
    const cx = W / 2, cy = H / 2 + 1, rx = W / 2 - 1.5, ry = H / 2 - 1.8;
    contactShadow(b, cx, H - 2, rx * 0.92, big ? 3.2 : 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      const wob = (n2(x >> 1, y >> 1, v + 30) - 0.5) * 0.24;
      if (dx * dx + dy * dy > 1 + wob) continue;
      const facet = (n2(x >> 2, y >> 2, v + 41) - 0.5) * 0.24;
      const lit = -dx * 0.58 - dy * 0.88 + facet + (n2(x, y, v) - 0.5) * 0.06;
      b.px(x, y, lit > 0.62 ? rc[4] : lit > 0.18 ? rc[3] : lit > -0.22 ? rc[2] : lit > -0.62 ? rc[1] : rc[0]);
    }
    if (big) {
      b.line(9, 10, 14, 17, rc[1]); b.line(14, 17, 13, 23, rc[1]); b.line(10, 10, 15, 16, rc[3]);
      b.line(21, 9, 23, 15, rc[1]); b.line(22, 9, 24, 14, rc[3]);
      // 이끼 / 풀 점
      if (v % 2 === 0) { b.px(8, 18, P.g[0]); b.px(9, 19, P.g[1]); b.px(10, 19, P.g[2]); }
    } else if (v % 2) {
      b.px(6, 5, rc[4]); b.px(7, 5, rc[3]);
    }
    return selOutline(b.put(), OUT);
  }
  function simple(id, reg, v) {
    const P = TL.PAL[reg] || TL.PAL.green;
    switch (id) {
      case O.FLOWER: {
        const b = X.brush(16, 16);
        const cols = [P.g[3], '#ece4d8', '#e88aa8', '#80bae8', '#ecc85c'];
        const stemC = U.shade(P.g[0], 0.82), leafC = P.g[1];
        for (let i = 0; i < 3; i++) {
          const x = 3 + ((v * 5 + i * 4) % 10), y = 4 + ((v * 3 + i * 4) % 8), c = cols[(v + i) % cols.length];
          b.px(x, y + 2, stemC); b.px(x - 1, y + 2, leafC); b.px(x + 1, y + 2, P.g[0]);
          b.px(x - 1, y, c); b.px(x + 1, y, U.shade(c, 0.85)); b.px(x, y - 1, U.mix(c, '#ffffff', 0.25)); b.px(x, y + 1, U.shade(c, 0.78));
          b.px(x, y, '#ffe45a');
        }
        return b.put();
      }
      case O.TALL: {
        const b = X.brush(16, 16);
        const tip = U.mix(P.g[2], '#fff6c8', 0.28);
        for (let i = 0; i < 8; i++) {
          const x = 1 + ((i * 5 + v) % 14), h = 5 + ((i * 3 + v) % 5);
          for (let y = 0; y < h; y++) b.px(x + (y > h - 3 ? (i % 2 ? 1 : -1) : 0), 14 - y, y === h - 1 ? tip : y > h - 3 ? P.g[2] : y < 2 ? U.shade(P.g[0], 0.82) : P.g[1]);
        }
        return b.put();
      }
      case O.REED: {
        const b = X.brush(16, 16);
        for (let i = 0; i < 5; i++) {
          const x = 2 + i * 3 + (i % 2 ? 0 : (v & 1));
          for (let y = 3; y < 15; y++) {
            const lean = y < 7 ? (i % 2 ? 1 : -1) : 0;
            if (y < 6) b.px(x + lean, y, y === 3 ? '#c89a64' : '#7a522a');
            else b.px(x, y, y < 10 ? '#6ca442' : '#3e6e30');
          }
        }
        return b.put();
      }
      case O.LILY: {
        const b = X.brush(16, 16);
        b.ellipse(8, 9.5, 5.2, 3.6, '#286430'); b.ellipse(7.8, 9, 4.4, 2.8, '#3f8c3e'); b.ellipse(7, 8, 2.8, 1.7, '#64be54');
        b.px(9, 9, '#1a3e28'); b.px(10, 9, '#1a3e28'); b.px(11, 10, '#1a3e28');
        if (v % 2 === 0) { b.px(6, 7, '#ff98c4'); b.px(7, 6, '#ffd6ec'); b.px(5, 7, '#ffd6ec'); b.px(6, 6, '#fff6fa'); }
        return b.put();
      }
      case O.PEBBLE: case O.BONES: {
        const b = X.brush(16, 16);
        if (id === O.BONES) {
          const bn = ramp5('#dfd6c2');
          b.hline(4, 11, 10, bn[3]); b.hline(4, 11, 11, bn[1]);
          b.px(3, 9, bn[4]); b.px(3, 11, bn[2]); b.px(12, 9, bn[3]); b.px(12, 11, bn[1]);
          b.ellipse(10, 5, 2.6, 2.2, bn[2]); b.ellipse(9.5, 4.3, 1.8, 1.4, bn[4]);
          b.px(9, 5, '#221822'); b.px(11, 5, '#221822'); b.px(10, 6, '#483a38');
          return b.put();
        }
        const st = ramp5(P.c[1]);
        for (let i = 0; i < 3; i++) {
          const x = 3 + ((v * 7 + i * 5) % 10), y = 4 + ((v * 3 + i * 6) % 9);
          b.px(x, y, st[4]); b.px(x + 1, y, st[2]); b.px(x, y + 1, st[0]); b.px(x + 1, y + 1, st[1]);
        }
        return b.put();
      }
      case O.STUMP: {
        const b = X.brush(18, 18);
        const bk = ramp5('#66462e'), wd = ramp5('#b48858');
        contactShadow(b, 9, 15, 7, 2.4);
        for (let y = 7; y <= 14; y++) for (let x = 4; x <= 13; x++) {
          const r = (x - 8.5) / 5;
          b.px(x, y, r < -0.5 ? bk[3] : r < 0 ? bk[2] : r < 0.5 ? bk[1] : bk[0]);
        }
        b.px(3, 14, bk[2]); b.px(14, 14, bk[0]);
        b.ellipse(9, 7, 5, 2.6, wd[2]); b.ellipse(8.5, 6.7, 3.8, 1.9, wd[3]); b.ellipse(9, 7, 2.1, 1, wd[1]); b.px(9, 7, wd[4]);
        return selOutline(b.put(), OUT);
      }
      case O.CACTUS: {
        const b = X.brush(18, 24);
        const cg = ramp5('#4c9e4c');
        contactShadow(b, 9, 21, 5.5, 2);
        b.rect(7, 3, 4, 19, cg[2]); b.vline(7, 3, 21, cg[4]); b.vline(8, 3, 21, cg[3]); b.vline(10, 3, 21, cg[0]);
        b.rect(3, 9, 3, 6, cg[2]); b.vline(3, 9, 14, cg[4]); b.rect(3, 14, 4, 2, cg[1]);
        b.rect(12, 6, 3, 6, cg[2]); b.vline(14, 6, 11, cg[0]); b.rect(11, 11, 4, 2, cg[1]);
        for (let y = 4; y < 20; y += 3) { b.px(6, y, '#f4f6cc'); b.px(11, y + 1, '#f4f6cc'); }
        if (v % 2) { b.px(8, 2, '#ff6888'); b.px(9, 2, '#ff9cb4'); b.px(8, 1, '#fff0f4'); }
        return selOutline(b.put(), OUT);
      }
      case O.ICESPIKE: {
        const b = X.brush(18, 24);
        const ic = ramp5('#7cc2ee');
        contactShadow(b, 9, 21, 6.5, 2);
        for (const [cx, top, w] of [[9, 2, 3.2], [5, 9, 2.2], [13, 8, 2.2]]) {
          for (let y = top; y < 22; y++) {
            const hw = Math.min(w, (y - top) * 0.52);
            for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
              b.px(x, y, x < cx ? '#e4f0f8' : x === Math.round(cx) ? '#eef4fa' : y > 18 ? ic[0] : ic[2]);
            }
          }
        }
        return selOutline(b.put(), '#243c64');
      }
      case O.FENCEH: case O.FENCEV: {
        const b = X.brush(16, 16);
        const wd = ramp5('#9a6e42');
        if (id === O.FENCEH) {
          b.rect(0, 5, 16, 2, wd[2]); b.hline(0, 15, 5, wd[4]); b.hline(0, 15, 6, wd[1]);
          b.rect(0, 10, 16, 2, wd[1]); b.hline(0, 15, 10, wd[3]); b.hline(0, 15, 11, wd[0]);
          for (const px of [2, 11]) {
            b.rect(px, 3, 3, 12, wd[1]); b.vline(px, 3, 14, wd[3]); b.vline(px + 2, 3, 14, wd[0]);
            b.hline(px, px + 2, 3, wd[4]); b.px(px + 1, 6, '#484a58'); b.px(px + 1, 11, '#484a58');
          }
        } else {
          b.rect(6, 0, 4, 16, wd[1]); b.vline(6, 0, 15, wd[4]); b.vline(7, 0, 15, wd[2]); b.vline(9, 0, 15, wd[0]);
          b.px(7, 4, '#484a58'); b.px(7, 12, '#484a58');
        }
        return selOutline(b.put(), OUT);
      }
      case O.GRAVE: {
        const b = X.brush(16, 18);
        const st = ramp5('#848696');
        contactShadow(b, 8, 16, 6, 2);
        b.rect(3, 5, 10, 11, st[2]); b.ellipse(8, 5, 5, 3, st[2]);
        b.vline(3, 5, 15, st[4]); b.vline(4, 4, 15, st[3]); b.vline(12, 5, 15, st[0]);
        b.hline(4, 11, 4, st[4]); b.hline(2, 13, 15, st[1]);
        b.hline(6, 10, 9, st[0]); b.vline(8, 6, 12, st[0]);
        if (v % 2) { b.px(4, 14, P.g[0]); b.px(5, 13, P.g[1]); }
        return selOutline(b.put(), OUT);
      }
      case O.CORAL: {
        const b = X.brush(18, 18);
        const c1 = ramp5(v % 2 ? '#ff6c86' : '#ff8c4c');
        contactShadow(b, 9, 15, 6, 1.8);
        for (let i = 0; i < 4; i++) {
          const x = 4 + i * 3;
          for (let y = 4 + (i % 2) * 2; y < 16; y++) {
            const ox = y % 4 === 0 ? 1 : 0;
            b.px(x + ox, y, y < 7 ? c1[4] : c1[2]);
            b.px(x + ox + 1, y, c1[0]);
          }
        }
        return selOutline(b.put(), '#3a1428');
      }
      case O.LAMP: {
        const b = X.brush(14, 32);
        const ir = ramp5('#3a3e4e');
        contactShadow(b, 7, 29, 5, 2);
        b.rect(6, 9, 2, 20, ir[1]); b.vline(6, 9, 28, ir[3]);
        b.rect(4, 27, 6, 3, ir[0]); b.hline(4, 9, 27, ir[3]);
        // 등갓 + 유리 + 따뜻한 호박색 빛
        b.hline(3, 10, 3, ir[0]); b.hline(4, 9, 2, ir[3]); b.px(6, 1, '#e8c060'); b.px(7, 1, '#fff0a8');
        b.rect(4, 4, 6, 5, ir[1]); b.rect(5, 4, 4, 5, '#f2be58'); b.rect(5, 5, 3, 3, '#f6e4a4'); b.px(6, 5, '#f8f0dc');
        b.hline(3, 10, 9, ir[0]); b.hline(4, 9, 9, ir[2]);
        return selOutline(b.put(), OUT);
      }
      case O.SIGNPOST: {
        const b = X.brush(18, 20);
        const wd = ramp5('#9a6e42');
        contactShadow(b, 9, 17, 4.5, 1.8);
        b.rect(8, 7, 2, 11, wd[1]); b.vline(8, 7, 17, wd[3]);
        b.rect(2, 3, 13, 6, wd[2]); b.px(15, 4, wd[2]); b.px(15, 5, wd[2]); b.px(15, 6, wd[1]); b.px(16, 5, wd[3]);
        b.hline(2, 14, 3, wd[4]); b.hline(2, 14, 8, wd[0]);
        b.hline(4, 12, 5, wd[0]); b.hline(4, 10, 7, wd[1]); b.px(8, 4, '#505464'); b.px(8, 7, '#505464');
        return selOutline(b.put(), OUT);
      }
      case O.WELL: {
        const b = X.brush(24, 28);
        const st = ramp5('#8c8e9e'), rf = ramp5('#9e3a3e'), wd = ramp5('#724c2e');
        contactShadow(b, 12, 24, 9.5, 3);
        b.rect(4, 14, 16, 11, st[2]);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
          const sx = 4 + k * 4 + (r & 1) * 2;
          if (sx < 18) { b.rect(sx, 15 + r * 3, 3, 2, st[r === 0 ? 3 : 2]); b.px(sx, 15 + r * 3, st[4]); }
        }
        b.hline(4, 19, 24, st[0]);
        b.ellipse(12, 14, 8.2, 3.2, st[3]); b.ellipse(12, 14, 6.2, 2.2, '#1e3054'); b.px(10, 14, '#7cc4f0');
        b.rect(4, 4, 2, 11, wd[2]); b.vline(4, 4, 14, wd[3]);
        b.rect(18, 4, 2, 11, wd[1]); b.vline(19, 4, 14, wd[0]);
        // 지붕
        for (let y = 1; y < 6; y++) b.hline(3 - (y > 3 ? 1 : 0), 20 + (y > 3 ? 1 : 0), y, y === 1 ? rf[4] : y === 2 ? rf[3] : y === 4 ? rf[1] : rf[0]);
        return selOutline(b.put(), OUT);
      }
      case O.PILLAR: {
        const b = X.brush(18, 34);
        const st = ramp5(P.c[1]);
        contactShadow(b, 9, 31, 7, 2.4);
        b.rect(4, 5, 10, 25, st[2]); b.vline(4, 5, 29, st[4]); b.vline(5, 5, 29, st[3]); b.vline(10, 5, 29, st[1]); b.vline(13, 5, 29, st[0]);
        b.vline(7, 6, 28, st[1]); b.vline(11, 6, 28, st[0]);
        b.rect(2, 2, 14, 3, st[3]); b.hline(2, 15, 2, st[4]); b.hline(2, 15, 4, st[0]);
        b.rect(2, 29, 14, 3, st[2]); b.hline(2, 15, 29, st[4]); b.hline(2, 15, 31, st[0]);
        return selOutline(b.put(), OUT);
      }
      case O.RUBBLE: {
        const b = X.brush(20, 16);
        contactShadow(b, 10, 13, 8, 2.4);
        rockInto(b, 6, 9, 4.2, P, v); rockInto(b, 13, 10, 5, P, v + 1); rockInto(b, 10, 6, 3.2, P, v + 2);
        return selOutline(b.put(), OUT);
      }
      case O.HEDGE: {
        const b = X.brush(16, 20);
        const L = leafPal5(reg);
        b.rect(0, 5, 16, 13, L[2]); b.rect(0, 5, 16, 3, L[3]); b.hline(0, 15, 5, L[4]); b.hline(0, 15, 17, L[0]); b.hline(0, 15, 16, L[1]);
        for (let i = 0; i < 11; i++) {
          const x = (i * 7 + v * 3) % 15, y = 7 + (i * 5) % 9;
          b.px(x, y, L[4]); b.px(x + 1, y + 1, L[0]);
        }
        if (v === 2) { b.px(4, 9, '#ffd86a'); b.px(11, 11, '#ff98b8'); }
        return selOutline(b.put(), OUT);
      }
      case O.WALLH: case O.WALLV: {
        const b = X.brush(16, 20);
        const st = ramp5(P.c[1]);
        if (id === O.WALLH) {
          b.rect(0, 6, 16, 13, st[0]);
          for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
            const sx = k * 6 + (r & 1) * 3 - 1, sy = 8 + r * 4;
            b.rect(sx, sy, 5, 3, st[2]); b.hline(sx, sx + 4, sy, st[3]); b.px(sx, sy, st[4]); b.hline(sx, sx + 4, sy + 2, st[1]);
          }
          b.rect(0, 4, 16, 3, st[3]); b.hline(0, 15, 4, st[4]); b.hline(0, 15, 6, st[1]); b.hline(0, 15, 18, st[0]);
        } else {
          b.rect(4, 0, 8, 19, st[1]);
          for (let y = 2; y < 18; y += 4) { b.rect(5, y, 3, 3, st[3]); b.px(5, y, st[4]); b.rect(9, y + 2, 2, 2, st[2]); }
          b.rect(4, 0, 8, 2, st[4]); b.vline(4, 0, 18, st[3]); b.vline(11, 0, 18, st[0]); b.hline(4, 11, 18, st[0]);
        }
        return selOutline(b.put(), OUT);
      }
      case O.BARREL: case O.POTS: {
        const b = X.brush(18, 20);
        contactShadow(b, 9, 17, 7, 2.2);
        if (id === O.BARREL) {
          const wd = ramp5('#8c5c32');
          for (let y = 4; y <= 17; y++) {
            const hw = 5.4 + Math.sin((y - 4) / 13 * Math.PI) * 1.4;
            for (let x = Math.round(9 - hw); x <= Math.round(9 + hw); x++) {
              const r = (x - 9) / hw;
              b.px(x, y, r < -0.5 ? wd[3] : r < -0.05 ? wd[2] : r < 0.45 ? wd[1] : wd[0]);
            }
          }
          b.ellipse(9, 4.5, 5.8, 2.2, wd[3]); b.ellipse(9, 4.5, 4, 1.3, wd[1]);
          b.hline(3, 15, 8, '#3a3e4e'); b.hline(3, 10, 8, '#6a7086');
          b.hline(3, 15, 14, '#3a3e4e'); b.hline(3, 10, 14, '#6a7086');
          b.vline(6, 6, 16, wd[4]);
        } else {
          const cols = ['#c87a4a', '#a85a3a', '#d8a06a'];
          const p1 = ramp5(cols[v % 3]), p2 = ramp5(cols[(v + 1) % 3]);
          b.ellipse(6, 12, 4, 4.8, p1[2]); b.ellipse(5, 10.5, 2.2, 2.6, p1[3]); b.px(4, 10, '#f2e8da'); b.ellipse(6, 7.2, 2, 1, '#44281a');
          b.ellipse(12, 13, 4.4, 4.4, p2[2]); b.ellipse(11, 11.5, 2.4, 2.2, p2[3]); b.px(10, 11, '#f2e8da'); b.ellipse(12, 8.8, 2, 1, '#44281a');
          b.hline(9, 15, 13, '#f2d49a');
        }
        return selOutline(b.put(), OUT);
      }
      case O.CRATE: {
        const b = X.brush(18, 19);
        const wd = ramp5('#a67444');
        contactShadow(b, 9, 17, 7.5, 2);
        b.rect(1, 2, 16, 15, wd[2]); b.rect(1, 1, 16, 4, wd[3]); b.hline(1, 16, 1, wd[4]);
        b.rect(2, 6, 14, 10, wd[1]);
        b.line(2, 6, 15, 15, wd[2]); b.line(2, 15, 15, 6, wd[2]);
        b.line(3, 6, 15, 14, wd[3]);
        b.vline(1, 2, 16, wd[3]); b.vline(16, 2, 16, wd[0]); b.hline(1, 16, 16, wd[0]);
        if (v % 2) {
          const cloth = ['#e44848', '#ffd84a', '#64dc7a', '#52b4ff'][v % 4];
          b.rect(4, 1, 10, 3, cloth); b.hline(4, 13, 1, U.mix(cloth, '#ffffff', 0.4));
        }
        return selOutline(b.put(), OUT);
      }
      case O.BENCH: {
        const b = X.brush(18, 16);
        const wd = ramp5('#a67444');
        contactShadow(b, 9, 14, 8, 1.8);
        b.rect(1, 1, 16, 2, wd[2]); b.hline(1, 16, 1, wd[4]);
        b.rect(1, 3, 16, 5, wd[3]); b.hline(1, 16, 3, wd[4]); b.hline(1, 16, 5, wd[1]); b.hline(1, 16, 7, wd[0]);
        b.rect(2, 8, 2, 6, wd[1]); b.rect(14, 8, 2, 6, wd[0]); b.px(2, 8, wd[3]);
        return selOutline(b.put(), OUT);
      }
      case O.PLANTER: {
        const b = X.brush(18, 20);
        const wd = ramp5('#8c5a38');
        contactShadow(b, 9, 17, 7, 2);
        b.rect(2, 10, 14, 7, wd[2]); b.hline(2, 15, 10, wd[4]); b.hline(2, 15, 16, wd[0]); b.vline(15, 10, 16, wd[0]);
        const L = leafPal5(reg);
        blob(b, 9, 7.5, 6.2, L, v * 7 + 5, 0.62);
        const cols = [P.g[3], '#ea88ac', '#ecc85c', '#f0e8dc'];
        for (let i = 0; i < 4; i++) {
          const x = 4 + (i * 3 + v) % 10, y = 4 + (i * 2 + v) % 5;
          b.px(x, y, cols[(i + v) % 4]);
        }
        return selOutline(b.put(), OUT);
      }
      case O.HAY: {
        const b = X.brush(20, 18);
        const st = ramp5('#d8ae4c');
        contactShadow(b, 10, 15, 8.5, 2.4);
        b.ellipse(10, 10, 8.5, 6.2, st[2]); b.ellipse(9, 8.2, 6.6, 4.4, st[3]); b.ellipse(8, 6.6, 3.8, 2.2, st[4]);
        for (let i = 0; i < 9; i++) b.line(2 + i * 2, 13, 4 + i * 2, 7 + (i % 3), i % 2 ? st[1] : st[0]);
        b.hline(3, 17, 14, st[0]);
        return selOutline(b.put(), OUT);
      }
      case O.SCARECROW: {
        const b = X.brush(20, 32);
        const wd = ramp5('#6c4628'), tun = ramp5('#8c6ab8'), hat = ramp5('#caa252');
        contactShadow(b, 10, 29, 6, 2);
        b.vline(10, 9, 29, wd[1]); b.vline(9, 9, 29, wd[3]);
        b.hline(2, 18, 14, wd[2]); b.hline(2, 18, 13, wd[3]);
        b.rect(5, 13, 10, 9, tun[2]); b.rect(5, 13, 10, 2, tun[3]); b.hline(5, 14, 21, tun[0]);
        b.ellipse(10, 8, 4, 3.8, '#e8d6a4'); b.ellipse(9, 7, 2.4, 2, '#f8ecc8');
        b.px(8, 8, '#1a1020'); b.px(12, 8, '#1a1020'); b.hline(8, 12, 10, '#8a3a2a');
        b.rect(4, 3, 12, 2, hat[3]); b.rect(7, 1, 6, 3, hat[2]); b.hline(7, 12, 1, hat[4]);
        for (let i = 0; i < 4; i++) b.px(3 + i * 4, 15 + (i % 2), '#f2d474');
        return selOutline(b.put(), OUT);
      }
      case O.CART: {
        const b = X.brush(30, 24);
        const wd = ramp5('#8c5c32');
        contactShadow(b, 14, 21, 11, 2.6);
        b.rect(3, 7, 22, 8, wd[2]); b.rect(3, 7, 22, 2, wd[4]); b.hline(3, 24, 14, wd[0]);
        const load = ['#e84a4a', '#ffd84a', '#6ae07a', '#caa052'][v % 4];
        const lc = ramp5(load);
        b.ellipse(9, 6, 4.2, 3, lc[2]); b.ellipse(8.2, 5.2, 2.2, 1.5, lc[4]);
        b.ellipse(15, 5, 4.2, 3.2, lc[3]); b.ellipse(14.2, 4.2, 2, 1.4, lc[4]);
        b.ellipse(20, 6, 3.6, 2.6, lc[2]); b.ellipse(19.3, 5.2, 1.8, 1.2, lc[3]);
        for (const wx of [8, 20]) {
          b.ellipse(wx, 17, 5, 5, wd[0]); b.ellipse(wx, 17, 3.5, 3.5, wd[2]); b.ellipse(wx, 17, 2.2, 2.2, wd[3]); b.px(wx, 17, '#343642');
        }
        b.line(25, 10, 28, 13, wd[1]); b.line(25, 9, 28, 12, wd[3]);
        return selOutline(b.put(), OUT);
      }
      case O.BANNER: {
        const b = X.brush(16, 36);
        const col = { green: '#46a84a', red: '#d84a3a', blue: '#3a7ad8', yellow: '#e8b83a', purple: '#8a5ad8', rainbow: '#ff7ab8', white: '#e4eaf8', gray: '#8a8c9a', black: '#3a2a5a', colorful: '#ff8a3a' }[reg] || '#d84a3a';
        const fc = ramp5(col), pl = ramp5('#66503a');
        contactShadow(b, 4, 33, 3.5, 1.6);
        b.vline(4, 1, 33, pl[2]); b.vline(3, 1, 33, pl[3]); b.rect(2, 31, 4, 3, pl[0]); b.px(4, 0, '#ffe070');
        b.rect(5, 3, 9, 14, fc[2]); b.rect(5, 3, 9, 2, fc[4]); b.vline(13, 3, 16, fc[0]);
        b.px(5, 17, fc[1]); b.px(13, 17, fc[0]); b.px(9, 17, fc[2]);
        b.rect(8, 8, 3, 4, '#f8eccc'); b.px(9, 9, '#ffd860');
        return selOutline(b.put(), OUT);
      }
      case O.NET: {
        const b = X.brush(22, 28);
        const wd = ramp5('#724c2e');
        contactShadow(b, 11, 25, 8.5, 2);
        b.vline(3, 3, 25, wd[2]); b.vline(2, 3, 25, wd[3]);
        b.vline(18, 3, 25, wd[1]); b.vline(19, 3, 25, wd[0]);
        b.hline(2, 19, 3, wd[3]); b.hline(2, 19, 4, wd[1]);
        for (let y = 6; y < 21; y += 3) b.hline(4, 17, y, '#d4c49a');
        for (let x = 5; x < 18; x += 3) b.vline(x, 5, 21, '#b8a67c');
        b.ellipse(11, 21, 3.2, 2.2, '#4a7ec4'); b.ellipse(10.3, 20.3, 2, 1.2, '#8ab8e4'); b.px(9, 20, '#e8f0f6');
        return selOutline(b.put(), OUT);
      }
      default: return null;
    }
  }
  function rockInto(b, cx, cy, r, P, v) {
    const rc = ramp5(P.c[1]);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy > r * r) continue;
      const lit = (-dx - dy) / r;
      b.px(x, y, lit > 0.55 ? rc[4] : lit > 0.15 ? rc[3] : lit > -0.25 ? rc[2] : lit > -0.6 ? rc[1] : rc[0]);
    }
  }

  /** 사물 그림 (캔버스, 발 기준 좌표 ox·oy) */
  function sprite(id, reg, v) {
    v = v & 3;
    const key = id + ':' + reg + ':' + v;
    if (cache[key]) return cache[key];
    let c = null;
    switch (id) {
      case O.TREE: c = tree(reg, v); break;
      case O.BIGTREE: c = tree(reg, v + 7, 'big'); break;
      case O.BLOSSOM: c = tree(reg, v, 'blossom'); break;
      case O.DEAD: c = tree(reg, v, 'dead'); break;
      case O.PINE: c = pine(reg, v, false); break;
      case O.SNOWTREE: c = pine(reg, v, true); break;
      case O.PALM: c = palm(v); break;
      case O.SHROOM: c = shroom(v); break;
      case O.CRYSTAL: c = crystal(v); break;
      case O.BUSH: c = bush(reg, v); break;
      case O.ROCK: c = rock(reg, v, false); break;
      case O.BOULDER: c = rock(reg, v, true); break;
      default: c = simple(id, reg, v);
    }
    // 발 기준점: 칸 가운데 아래
    const out = { c, ox: Math.round(c ? c.width / 2 : 8), oy: c ? c.height - (DEF[id] && DEF[id].ground ? 16 : 3) : 0 };
    if (id === O.BUSH || id === O.ROCK || id === O.STUMP || id === O.BARREL || id === O.CRATE || id === O.POTS || id === O.PLANTER || id === O.BENCH || id === O.HAY) out.oy = c.height - 2;
    if (id === O.HEDGE || id === O.WALLH) out.oy = c.height - 1;
    return (cache[key] = out);
  }

  G.objs = { O, DEF, sprite };
})();
