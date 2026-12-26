/* 건물 · 가구 · 지도 등록부
   - 건물 겉모습: 지역마다 지붕 · 벽 모양이 다르다 (초가 · 벽돌 · 흰 벽 · 사암 돔 · 보랏빛 탑 · 천막 · 눈 지붕 · 철판 · 고딕 · 공방)
   - 특별한 곳: 동굴 입구 · 신전 · 봉납탑 · 등대 · 성문 · 피라미드
   - 가구: 탁자 · 의자 · 책장 · 통 · 상자 · 화덕 · 계산대 · 화분 · 시계 · 모루 · 솥 · 창문 · 그림 · 성상 · 긴 의자 …
   - G.maps: 지도 이름 → 짓는 함수. 한 번 지은 지도는 기억해 둔다. */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, X = G.gfx, TL = G.tiles, E = G.ent;
  const T = TL.T, TS = TL.TS;
  const R = (c) => {
    const r = X.ramp(c, 5);
    return [U.mix(r[0], r[1], 0.34), U.mix(r[1], r[2], 0.22), r[2], U.mix(r[3], r[2], 0.22), U.mix(r[4], r[3], 0.42)];
  };
  const OUT = '#2a1e2e';

  /* ───────── 건물 모양 ───────── */
  const STYLE = {
    green: { wall: '#e8d8b0', wood: '#8a5a32', roof: '#c8a050', roofK: 'thatch', trim: '#6a4424', door: '#8a5a32' },
    red: { wall: '#b86a4a', wood: '#5a3a2a', roof: '#8a3a2a', roofK: 'tile', trim: '#4a2a20', door: '#5a3a2a', brick: true, chimney: true },
    blue: { wall: '#f0f0f0', wood: '#4a6a8a', roof: '#3a6ab8', roofK: 'tile', trim: '#2a4a7a', door: '#3a5a8a' },
    yellow: { wall: '#e8c888', wood: '#a8703a', roof: '#d8a858', roofK: 'dome', trim: '#8a5a2a', door: '#8a4a2a' },
    purple: { wall: '#c8b8d8', wood: '#5a3a6a', roof: '#6a3a9a', roofK: 'tile', trim: '#3a2a5a', door: '#4a2a5a', tall: true },
    rainbow: { wall: '#fff0e0', wood: '#e84a8a', roof: '#ff8ab0', roofK: 'tent', trim: '#4ab8e8', door: '#8a4ae8' },
    white: { wall: '#e8e0d8', wood: '#6a5a4a', roof: '#5a6a8a', roofK: 'snow', trim: '#4a5a6a', door: '#6a4a3a', chimney: true },
    gray: { wall: '#8a8a90', wood: '#4a4a52', roof: '#5a6068', roofK: 'metal', trim: '#3a3a42', door: '#5a5a62', chimney: true },
    black: { wall: '#3a3448', wood: '#1a1626', roof: '#2a2440', roofK: 'gothic', trim: '#1a1626', door: '#2a1a2a', lamps: true },
    colorful: { wall: '#ffe8c8', wood: '#4a8ad8', roof: '#e85a4a', roofK: 'tile', trim: '#3ab86a', door: '#e8a040', chimney: true },
    space: { wall: '#8a98b0', wood: '#4a5468', roof: '#6a7890', roofK: 'metal', trim: '#3a4458', door: '#4ad8ff' },
    mist: { wall: '#7a8a7e', wood: '#3a4a40', roof: '#4a6a4e', roofK: 'thatch', trim: '#2a3a32', door: '#4a3a2e', lamps: true },
    amber: { wall: '#f0dcc0', wood: '#7a3a22', roof: '#c8582a', roofK: 'tile', trim: '#5a2a18', door: '#8a4a2a', chimney: true },
  };
  const cache = {};
  /** w, h: 바닥 칸 수. 그림은 폭 w*16, 높이 h*16 + 지붕 높이 */
  function building(style, w, h, o) {
    o = o || {};
    const use = o.use || o.sign || null;
    const vr = o.var == null ? 0 : o.var | 0;
    const key = [style, w, h, o.sign || '', use || '', vr, o.door === false ? 0 : 1, o.kind || '', o.win || '', o.colors ? JSON.stringify(o.colors) : ''].join('|');
    if (cache[key]) return cache[key];
    const S = Object.assign({}, STYLE[style] || STYLE.green, o.colors || {});
    // 용도에 따라 겉모습이 다르다: 여관은 이층, 신전 · 도서관은 높고, 대장간은 굴뚝이 늘 있다
    if (use === 'forge' || use === 'lab') S.chimney = true;
    const two = use === 'inn' || use === 'church' || use === 'book';
    const W = w * TS, wallH = (S.tall ? 34 : 28) + (two ? 14 : 0), roofH = Math.max(12, h * TS - wallH + (S.tall ? 26 : 14) + (two ? 10 : 0));
    const H = roofH + wallH;
    // 신전(교회)의 종탑은 지붕 위로 솟는다 — 그림 위쪽에 자리를 더 둔다 (예전엔 지붕 속 납작한 판처럼 박혀 있었다)
    const lift = use === 'church' ? 24 : 0;
    const b0 = X.brush(W, H + 2 + lift), b = lift ? shifted(b0, lift) : b0;
    const occ = [];   // 창 · 문 · 장식이 차지한 자리 — 간판이 창을 가리지 않게
    const WL = R(S.wall), RF = R(S.roof), WD = R(S.wood);
    const wy = H - wallH;                      // 벽 윗줄
    // ── 벽 ──
    for (let y = wy; y < H; y++) for (let x = 1; x < W - 1; x++) {
      let c = WL[2];
      if (S.brick) {
        const row = Math.floor((y - wy) / 4), off = row & 1 ? 4 : 0;
        const ry = (y - wy) % 4, rx = (x + off) % 8;
        if (ry === 0 || rx === 0) c = U.mix(WL[0], WL[1], 0.42);
        else if (ry === 1) c = WL[3];
        else if (ry === 3 && rx === 7) c = WL[1];
        else if (U.noise2(x >> 3, row, 7) > 0.78) c = WL[3];
        else if (U.noise2(x >> 2, row, 11) < 0.14) c = WL[1];
      } else if (S.roofK === 'thatch' || style === 'white') {
        if ((x % 12) === 0) c = WD[1];
        else if ((x % 12) === 1) c = WD[2];
        else if ((x % 12) === 11) c = WL[1];
        else if (U.noise2(x >> 2, y >> 2, 5) > 0.84) c = WL[3];
        else if (U.noise2(x >> 2, y >> 2, 13) < 0.12) c = WL[1];
      } else if (S.roofK === 'metal') {
        if ((x % 10) === 0) c = U.mix(WL[0], WL[1], 0.35);
        else if ((x % 10) === 1) c = WL[3];
        else if ((x % 10) === 9) c = WL[1];
        else if ((y - wy) % 10 === 0) c = WL[1];
        else if (((x + 5) % 10 === 0) && ((y - wy + 2) % 10 === 0)) c = WL[3];
      } else if (S.roofK === 'dome') {
        if ((y - wy) % 8 === 0) c = WL[1];
        else if ((y - wy) % 8 === 1) c = WL[3];
        else if (U.noise2(x >> 2, y >> 2, 19) < 0.14) c = WL[3];
      } else if (U.noise2(x >> 2, y >> 2, 23) > 0.86) c = WL[3];
      else if (U.noise2(x >> 2, y >> 2, 29) < 0.10) c = WL[1];
      b.px(x, y, c);
    }
    // 처마 아래 깊은 그림자 그라데이션 · 벽 아래 토대
    b.hline(1, W - 2, wy, WL[0]); b.hline(1, W - 2, wy + 1, WL[1]);
    for (let x = 1; x < W - 1; x += 2) b.px(x, wy + 2, WL[1]);
    b.rect(1, H - 4, W - 2, 4, WD[0]); b.hline(1, W - 2, H - 4, WD[2]); b.hline(1, W - 2, H - 3, WD[1]);
    for (let x = 4; x < W - 3; x += 8) b.px(x, H - 2, WD[2]);
    // 모서리 기둥 (목조 5단계 명암 + 나뭇결)
    if (!S.brick && S.roofK !== 'dome' && S.roofK !== 'metal') {
      b.rect(1, wy, 3, wallH, WD[1]); b.rect(W - 4, wy, 3, wallH, WD[1]);
      b.vline(1, wy, H - 1, WD[3]); b.vline(2, wy, H - 1, WD[2]); b.vline(3, wy, H - 1, WD[0]);
      b.vline(W - 4, wy, H - 1, WD[2]); b.vline(W - 2, wy, H - 1, WD[0]);
      for (let yy = wy + 4; yy < H - 4; yy += 6) { b.px(2, yy, WD[3]); b.px(W - 3, yy + 2, WD[0]); }
    }
    // ── 문 ──
    const dx = (W >> 1) - 6;
    if (o.door !== false) {
      const dh = 20, DR = R(S.door);
      occ.push([dx - 2, H - dh - 2, 16, dh + 2]);
      b.rect(dx - 2, H - dh - 2, 16, dh + 2, S.trim);
      b.hline(dx - 2, dx + 13, H - dh - 2, WD[3]);
      b.rect(dx - 1, H - dh - 1, 14, dh + 1, DR[0]);
      b.rect(dx, H - dh, 12, dh, DR[2]);
      b.rect(dx + 1, H - dh + 1, 4, dh - 3, DR[3]); b.rect(dx + 2, H - dh + 2, 2, 5, DR[4]);
      b.rect(dx + 7, H - dh + 1, 4, dh - 3, DR[1]); b.vline(dx + 6, H - dh + 1, H - 2, DR[0]);
      b.hline(dx + 1, dx + 10, H - 12, DR[1]); b.hline(dx + 1, dx + 10, H - 3, DR[0]);
      b.px(dx + 9, H - 10, '#ffd86a'); b.px(dx + 9, H - 9, '#b88830'); b.px(dx + 8, H - 10, '#fff4b8');
      b.hline(dx, dx + 11, H - dh, DR[4]);
      b.rect(dx - 1, H - 1, 14, 1, WD[0]);
      if (style === 'black' || style === 'purple') { b.rect(dx, H - dh, 12, 3, DR[1]); b.px(dx + 5, H - dh + 1, '#ffd86a'); b.px(dx + 6, H - dh + 1, '#fff4c8'); }
    }
    // ── 창문 ──
    const winY = wy + 8 + (two ? 16 : 0);
    const wins = [];
    if (W >= 64) { wins.push(10, W - 20); if (W >= 96) wins.push(W / 2 - 30, W / 2 + 20); }
    else if (W >= 48) wins.push(6, W - 16);
    const drawWin = (x0, y0, wh, churchWin) => {
      const dark = o.win === 'dark';
      const gTop = dark ? '#3a3860' : churchWin ? '#d8e8ff' : '#fff8d4';
      const gMid = dark ? '#242240' : churchWin ? '#98c0ff' : '#ffe89c';
      const gBot = dark ? '#18162e' : churchWin ? '#648ce0' : '#f0c464';
      b.rect(x0 - 2, y0 - 2, 14, wh + 3, WD[0]);
      b.rect(x0 - 1, y0 - 1, 12, wh + 2, S.trim);
      b.hline(x0 - 1, x0 + 10, y0 - 1, WD[3]);
      b.rect(x0, y0, 10, wh, gMid);
      b.rect(x0, y0, 10, Math.min(3, wh), gTop);
      b.hline(x0, x0 + 9, y0 + wh - 1, gBot);
      if (!dark) { b.px(x0 + 1, y0 + 1, '#f4efe2'); b.px(x0 + 2, y0 + 2, '#f0e8d6'); b.px(x0 + 6, y0 + 1, '#f2ead8'); }
      b.vline(x0 + 4, y0, y0 + wh - 1, S.trim);
      if (wh >= 8) b.hline(x0, x0 + 9, y0 + (wh >> 1), S.trim);
      b.rect(x0 - 2, y0 + wh, 14, 2, WD[2]); b.hline(x0 - 2, x0 + 11, y0 + wh, WD[3]); b.hline(x0 - 1, x0 + 10, y0 + wh + 2, WL[1]);
    };
    if (two) for (const x0 of [10, W - 20, W / 2 - 5]) { if ((W < 48 || use === 'church') && x0 === W / 2 - 5) continue; const y2 = wy + 5; occ.push([x0 - 2, y2 - 2, 14, 12]); drawWin(x0, y2, 8, use === 'church'); }
    for (const x0 of wins) {
      if (Math.abs(x0 + 5 - W / 2) < 12) continue;
      occ.push([x0 - 2, winY - 2, 14, 15]);
      drawWin(x0, winY, 9, false);
      if (style === 'green' || style === 'colorful') { b.px(x0, winY + 11, '#ff6a8a'); b.px(x0 + 1, winY + 11, '#ffa8c0'); b.px(x0 + 3, winY + 11, '#ffd84a'); b.px(x0 + 7, winY + 11, '#ff6a8a'); b.hline(x0 - 1, x0 + 10, winY + 12, '#3a7a30'); b.px(x0 + 2, winY + 12, '#5aaa4a'); b.px(x0 + 8, winY + 12, '#5aaa4a'); }
    }
    // ── 지붕 ──
    roof(b, S, W, roofH + 2, wy, RF, WD, style);
    // ── 굴뚝 ──
    if (S.chimney && o.kind !== 'tent') { const cx = W - 22; occ.push([cx - 1, 0, 10, Math.ceil(roofH * 0.5) + 1]); b.rect(cx, 2, 8, roofH * 0.5, '#6a4a3a'); b.rect(cx - 1, 0, 10, 4, '#4a3a2a'); b.hline(cx, cx + 7, 4, '#8a6a5a'); }
    // ── 용도별 겉모습 ──
    facade(b, use, S, W, H, wy, wallH, roofH, dx, vr, style, lift, occ);
    // ── 가게 간판 ──
    if (S.lamps) for (const x of [dx - 6, dx + 17]) occ.push([x - 1, H - 23, 5, 7]);
    if (o.sign) sign(b, o.sign, W, H, wy, dx, occ, S.roofK === 'dome' ? Math.round(W * 0.36) : 0);
    if (S.lamps) { for (const x of [dx - 6, dx + 17]) { b.rect(x, H - 22, 3, 5, '#1a1626'); b.rect(x, H - 21, 3, 3, '#ffd86a'); } }
    const c = X.outline(b0.put(), OUT);
    cache[key] = { c, W, H: H + lift, footH: h * TS, doorX: W >> 1, chimney: !!(S.chimney && o.kind !== 'tent'), forge: use === 'forge' };
    return cache[key];
  }
  /** 그림 위쪽에 lift만큼 자리를 더 둔 붓: 그리는 쪽은 예전 좌표 그대로, 음수 y(지붕 위)까지 그릴 수 있다 */
  function shifted(b0, L) {
    return {
      w: b0.w, h: b0.h - L,
      px: (x, y, c, a) => b0.px(x, y + L, c, a), get: (x, y) => b0.get(x, y + L),
      rect: (x, y, w, h, c, a) => b0.rect(x, y + L, w, h, c, a), hline: (x0, x1, y, c) => b0.hline(x0, x1, y + L, c), vline: (x, y0, y1, c) => b0.vline(x, y0 + L, y1 + L, c),
      ellipse: (cx, cy, rx, ry, c, a) => b0.ellipse(cx, cy + L, rx, ry, c, a), line: (x0, y0, x1, y1, c) => b0.line(x0, y0 + L, x1, y1 + L, c),
      stamp: (x, y, rows, pal) => b0.stamp(x, y + L, rows, pal), put: () => b0.put(),
    };
  }
  function roof(b, S, W, rh, wy, RF, WD, style) {
    const k = S.roofK;
    const bottom = wy + 2;
    if (k === 'dome') {
      // 벽 위 난간 띠 위에 반구 — 5단계 명암 + 능선 리브 + 광택 하이라이트
      const cy = bottom - 6, rx = W * 0.36, ry = Math.max(8, Math.min(cy - 9, rx * 0.9));
      for (let y = Math.floor(cy - ry); y < cy; y++) for (let x = Math.floor(W / 2 - rx); x <= Math.ceil(W / 2 + rx); x++) {
        const ex = (x + 0.5 - W / 2) / rx, ey = (y + 0.5 - cy) / ry;
        if (ex * ex + ey * ey > 1) continue;
        const shade = ex * 0.65 - ey * 0.35;
        let lit = shade < -0.55 ? RF[4] : shade < -0.18 ? RF[3] : shade < 0.28 ? RF[2] : shade < 0.62 ? RF[1] : RF[0];
        if ((y - Math.floor(cy - ry)) % 6 === 5 && Math.abs(ex) < 0.92) lit = RF[1];
        if (Math.abs(Math.abs(ex) - 0.35) < 0.05 || Math.abs(ex) < 0.04) lit = ex < 0 ? RF[3] : RF[1];
        b.px(x, y, lit);
      }
      b.ellipse(W / 2 - rx * 0.32, cy - ry * 0.62, rx * 0.22, ry * 0.14, RF[4]);
      b.ellipse(W / 2 - rx * 0.38, cy - ry * 0.68, rx * 0.1, ry * 0.07, '#fff8dc', 0.45);
      b.rect(0, cy, W, 6, RF[1]); b.hline(0, W - 1, cy, RF[4]); b.hline(0, W - 1, cy + 1, RF[3]); b.hline(0, W - 1, cy + 5, RF[0]);
      for (let x = 3; x < W - 3; x += 6) { b.rect(x, cy + 2, 3, 3, RF[0]); b.px(x, cy + 2, RF[1]); }
      b.rect(W / 2 - 1, cy - ry - 5, 2, 6, '#e8c048'); b.px(W / 2 - 1, cy - ry - 7, '#fff4b8'); b.px(W / 2, cy - ry - 6, '#ffe078');
      return;
    }
    if (k === 'tent') {
      const peak = 2, cols = [RF[2], '#fff0f4', S.trim, '#fff4f8'];
      for (let y = peak; y < bottom; y++) { const t = (y - peak) / (bottom - peak); const half = 4 + t * (W / 2 + 2); for (let x = Math.round(W / 2 - half); x <= W / 2 + half; x++) { const band = Math.floor(((x - W / 2) / Math.max(1, half)) * 4 + 4); let c = cols[band % 4]; if (x > W / 2 + half * 0.55) c = band % 2 ? '#e0d0d8' : RF[1]; else if (x < W / 2 - half * 0.55 && band % 2 === 0) c = RF[3]; b.px(x, y, c); } }
      b.hline(0, W - 1, bottom - 1, RF[0]); for (let x = 2; x < W; x += 6) { b.px(x, bottom, RF[1]); b.px(x + 1, bottom, RF[0]); }
      b.vline(W / 2, 0, peak + 2, '#6a4424'); b.rect(W / 2 + 1, 0, 5, 3, '#ffd84a'); b.hline(W / 2 + 1, W / 2 + 5, 0, '#fff4b8');
      return;
    }
    if (k === 'gothic') {
      for (let y = 0; y < bottom; y++) { const t = y / bottom; const half = 3 + t * (W / 2); for (let x = Math.round(W / 2 - half); x <= W / 2 + half; x++) { let c = x < W / 2 - half * 0.4 ? RF[4] : x < W / 2 ? RF[3] : x > W / 2 + half * 0.5 ? RF[0] : RF[2]; if ((y % 4 === 3) || ((x + (y >> 2) * 3) % 7 === 0)) c = RF[1]; b.px(x, y + 4, c); } }
      b.vline(W / 2, 0, 6, '#a098b4'); b.px(W / 2, 0, '#ffd86a'); b.px(W / 2, 1, '#fff4c8');
      b.hline(0, W - 1, bottom + 3, RF[0]); b.hline(0, W - 1, bottom + 2, RF[1]);
      return;
    }
    // 박공 지붕 (볏짚 · 기와 · 눈 · 철판): 앞쪽 경사면 5단계 명암 + 처마 그림자
    const top = 3;
    for (let y = top; y <= bottom; y++) {
      const t = (y - top) / Math.max(1, bottom - top);
      const inset = Math.round((1 - t) * 6);
      for (let x = inset - 2; x < W - inset + 2; x++) {
        let c = RF[2];
        if (k === 'thatch') {
          const n = U.noise2(x >> 1, y, 13), row = (y - top) % 5;
          if (row === 4) c = RF[0];
          else if (row === 0) c = n > 0.55 ? RF[4] : RF[3];
          else c = n > 0.78 ? RF[3] : n < 0.22 ? RF[1] : RF[2];
          if (x % 6 === 0 && row >= 2) c = RF[1];
        } else if (k === 'tile') {
          const row = Math.floor((y - top) / 4), off = row & 1 ? 4 : 0;
          const ty = (y - top) % 4, tx = (x + off) % 8;
          if (ty === 3) c = RF[0];
          else if (tx === 0) c = RF[1];
          else if (ty === 0) c = tx === 4 ? RF[4] : RF[3];
          else if (tx === 1 || tx === 2) c = RF[3];
          else if (tx === 7) c = RF[1];
          else c = U.noise2(x >> 3, row, 21) > 0.7 ? RF[3] : RF[2];
        } else if (k === 'metal') {
          if (x % 8 === 0) c = RF[0];
          else if (x % 8 === 1) c = RF[4];
          else if (x % 8 === 2) c = RF[3];
          else if (x % 8 === 7) c = RF[1];
          if (((x + 4) % 16 === 0) && (y % 6 === 0)) c = RF[4];
        } else if (k === 'snow') {
          const sn = y - top < rh * 0.48 + U.noise2(x >> 2, 1, 17) * 3.5;
          c = sn ? (U.noise2(x >> 1, y >> 1, 19) > 0.82 ? '#d2e0f0' : '#e6eef6') : ((y - top) % 4 === 3 ? RF[0] : (y - top) % 4 === 0 ? RF[3] : RF[2]);
        }
        b.px(x, y, c);
      }
    }
    // 용마루 · 처마 그림자
    b.hline(4, W - 5, top, k === 'snow' ? '#edf2f8' : RF[4]); b.hline(4, W - 5, top + 1, k === 'snow' ? '#e4ecf4' : RF[3]);
    b.hline(3, W - 4, top + 2, k === 'snow' ? '#d2e0f0' : RF[1]);
    b.hline(-2, W + 1, bottom, RF[0]); b.hline(-2, W + 1, bottom - 1, RF[1]);
    b.hline(-1, W, bottom + 1, '#241a2a', 0.28);
    if (k === 'snow') for (let x = 2; x < W - 2; x += 7) { b.vline(x, bottom + 1, bottom + 2 + (x % 3), '#dce8f4'); b.px(x, bottom + 1, '#eaf0f6'); }
    if (k === 'thatch') for (let x = 0; x < W; x += 3) { b.px(x, bottom + 1, RF[1]); if (x % 6 === 0) b.px(x, bottom + 1, RF[0]); }
  }
  /** 용도마다 멀리서도 알아보게: 차양 · 진열대 · 화덕 불 · 모루 · 종탑 · 기둥 · 첨탑 · 술통 · 톱니 · 꽃 상자 · 빨래줄 */
  function facade(b, use, S, W, H, wy, wallH, roofH, dx, vr, style, lift, occ) {
    const dr = H - 21;   // 문 윗줄 근처
    if (use === 'shop') {
      // 줄무늬 차양 (가게 색)
      const aw = ['#d84a4a', '#fff4e8'], y0 = dr - 8;
      for (let x = 3; x < W - 3; x++) { const c = aw[Math.floor(x / 6) % 2]; for (let y = y0; y < y0 + 6; y++) b.px(x, y, c); if (Math.floor(x / 3) % 2 === 0) b.px(x, y0 + 6, c); }
      b.hline(3, W - 4, y0, '#8a2a2a');
      // 진열대: 사과 · 빵 · 병
      for (const sx of [5, W - 19]) { if (Math.abs(sx + 7 - W / 2) < 12) continue; b.rect(sx, H - 9, 14, 6, '#8a5a32'); b.hline(sx, sx + 13, H - 9, '#c8985a'); for (let k = 0; k < 4; k++) { const cx = sx + 2 + k * 3; b.px(cx, H - 11, ['#e84a4a', '#e8c048', '#6ad86a', '#e8904a'][k]); b.px(cx + 1, H - 11, ['#ff8a8a', '#fff0a8', '#a8f0a8', '#ffc08a'][k]); b.px(cx, H - 10, ['#b83a3a', '#c8a038', '#4aa84a', '#c8703a'][k]); } }
    } else if (use === 'inn') {
      // 이층 난간 · 문 옆 등불 · 문 위 작은 차양
      b.hline(3, W - 4, wy + 15, S.trim); for (let x = 4; x < W - 4; x += 3) b.vline(x, wy + 15, wy + 18, S.trim); b.hline(3, W - 4, wy + 18, R(S.wood)[1]);
      for (const lx of [dx - 5, dx + 15]) { b.vline(lx + 1, dr - 2, dr + 1, '#3a2a1a'); b.rect(lx, dr + 1, 3, 4, '#ffd86a'); b.px(lx + 1, dr + 2, '#fff8c8'); }
      for (let x = dx - 2; x < dx + 14; x++) { b.px(x, dr - 4, R(S.roof)[2]); b.px(x, dr - 3, R(S.roof)[1]); }
    } else if (use === 'forge') {
      // 돌 아랫벽 · 화덕 불빛 창 · 모루
      for (let y = H - 14; y < H - 3; y++) for (let x = 2; x < W - 2; x++) if (Math.abs(x - W / 2) > 7) { const r = Math.floor((y - H) / 4), off = r & 1 ? 3 : 0; b.px(x, y, (y % 4 === 0 || (x + off) % 6 === 0) ? '#4a4048' : '#7a7078'); }
      const fx = W - 18; if (fx > dx + 14) { occ.push([fx - 1, H - 21, 14, 12]); b.rect(fx, H - 20, 12, 10, '#2a1a14'); b.rect(fx + 1, H - 19, 10, 8, '#ff7a2a'); b.rect(fx + 2, H - 16, 8, 4, '#ffd06a'); b.hline(fx + 3, fx + 8, H - 13, '#fff4c8'); }
      const ax = 4; b.rect(ax, H - 8, 10, 3, '#3a3a44'); b.rect(ax + 3, H - 5, 4, 3, '#2a2a34'); b.hline(ax - 1, ax + 10, H - 8, '#8a8a9a');
      b.rect(W - 23, 0, 10, 3, '#ff9a4a');   // 굴뚝 불씨
    } else if (use === 'magic') {
      // 지붕 위 첨탑과 별 · 보랏빛 창
      const tx = W / 2, top = 0; for (let y = top; y < 18; y++) { const half = Math.max(1, Math.floor(y / 3)); for (let x = tx - half; x <= tx + half; x++) b.px(x, y + 2, x < tx ? '#8a5ad8' : '#5a3a9a'); }
      b.px(tx, 0, '#fff0a8'); b.px(tx - 1, 1, '#ffd84a'); b.px(tx + 1, 1, '#ffd84a'); b.px(tx, 1, '#ffffff'); b.px(tx, 2, '#ffd84a');
      for (let k = 0; k < 6; k++) b.px(4 + ((k * 13) % (W - 8)), wy + 3 + (k % 3), '#d8b0ff');
    } else if (use === 'bar') {
      // 술통 둘 · 처마 줄전구
      for (const bx of [3, W - 13]) { if (Math.abs(bx + 5 - W / 2) < 10) continue; b.ellipse(bx + 5, H - 8, 5, 5, '#8a5a32'); b.hline(bx, bx + 10, H - 10, '#4a4a5a'); b.hline(bx, bx + 10, H - 6, '#4a4a5a'); b.ellipse(bx + 5, H - 12, 4, 1.5, '#a8784a'); }
      for (let x = 3; x < W - 3; x += 5) b.px(x, wy + 3 + (Math.floor(x / 5) % 2), ['#ffd84a', '#ff8a6a', '#8ad8ff', '#a8f08a'][Math.floor(x / 5) % 4]);
    } else if (use === 'church') {
      // 종탑: 지붕 앞에서 솟아 뾰족 지붕과 십자가까지 (예전엔 지붕 속 납작한 판) · 둥근 장미창
      const tw = 16, tx = Math.round(W / 2 - tw / 2), top = -lift + 12, WL = R(S.wall), RF = R(S.roof);
      b.rect(tx, top, tw, wy - top, WL[2]); b.rect(tx, top, 3, wy - top, WL[3]); b.rect(tx + tw - 3, top, 3, wy - top, WL[1]);
      b.hline(tx, tx + tw - 1, top, WL[4]); b.hline(tx - 1, tx + tw, wy - 1, WL[1]);
      b.rect(tx + 4, top + 5, 8, 11, '#2a2238'); b.ellipse(tx + 8, top + 5, 4, 2.5, '#2a2238'); b.ellipse(tx + 8, top + 11, 3, 3, '#e8c048'); b.px(tx + 7, top + 10, '#fff0a8'); b.px(tx + 8, top + 14, '#a8802a');
      b.rect(tx + 5, top + 20, 6, 6, '#e8e0c8'); b.rect(tx + 6, top + 21, 4, 4, '#4a5a7a'); b.px(tx + 8, top + 22, '#e8e0c8'); b.px(tx + 8, top + 23, '#e8e0c8');   // 시계
      poly(b, [[tx - 2, top + 1], [tx + tw / 2, -lift + 4], [tx + tw + 2, top + 1]], RF[2]); poly(b, [[tx + tw / 2, -lift + 4], [tx + tw + 2, top + 1], [tx + tw / 2 + 2, top + 1]], RF[1]);
      b.vline(tx + tw / 2, -lift, -lift + 4, '#e8c860'); b.hline(tx + tw / 2 - 2, tx + tw / 2 + 2, -lift + 1, '#e8c860');
      occ.push([tx - 3, -lift, tw + 6, wy + lift]);
      b.ellipse(W / 2, wy + 7, 5, 5, '#6a8ac8'); b.ellipse(W / 2, wy + 7, 3, 3, '#e8c8ff'); b.px(W / 2, wy + 7, '#ffffff'); occ.push([W / 2 - 6, wy + 1, 12, 12]);
    } else if (use === 'book') {
      // 기둥 넷 · 삼각 박공
      for (const cx of [4, W / 4 + 2, W * 3 / 4 - 4, W - 8]) { if (Math.abs(cx + 2 - W / 2) < 9) continue; occ.push([cx - 1, wy + 2, 6, wallH - 3]); b.rect(cx, wy + 2, 4, wallH - 5, '#f0ece0'); b.vline(cx, wy + 2, H - 4, '#c8c0b0'); b.rect(cx - 1, wy + 2, 6, 2, '#d8d0c0'); b.rect(cx - 1, H - 5, 6, 2, '#d8d0c0'); }
      for (let y = 0; y < 8; y++) b.hline(Math.round(W / 2 - y * 2.5), Math.round(W / 2 + y * 2.5), wy - 8 + y, y === 7 ? '#c8c0b0' : '#e8e0d0');
    } else if (use === 'lab') {
      // 톱니 · 관
      occ.push([W - 19, wy, 14, 14]); b.ellipse(W - 12, wy + 7, 5, 5, '#8a8a9a'); b.ellipse(W - 12, wy + 7, 2, 2, '#4a4a5a'); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; b.px(Math.round(W - 12 + Math.cos(a) * 6), Math.round(wy + 7 + Math.sin(a) * 6), '#6a6a7a'); }
      b.hline(3, W - 4, wy + 16, '#6a8a9a'); b.vline(5, wy + 16, H - 4, '#6a8a9a');
    } else if (!use) {
      // 여느 집: 칸마다 조금씩 다르게 — 꽃 상자 · 빨래줄 · 장작 · 덧창
      const k = vr % 4;
      if (k === 1 && W >= 64) { const y = wy + 4; b.line(4, y, W - 5, y + 2, '#c8b890'); for (const [x, c] of [[12, '#e8e8f0'], [20, '#ff8aa8'], [W - 22, '#8ac8ff'], [W - 14, '#f4e0a0']]) b.rect(x, y + 1 + Math.round((x / W) * 2), 5, 6, c); }
      else if (k === 2) { const sx = W - 14; for (let r = 0; r < 3; r++) b.rect(sx, H - 6 - r * 3, 10 - r * 2 + (r & 1), 3, r % 2 ? '#a8784a' : '#8a5a32'); }
      else if (k === 3) { for (const x0 of [6, W - 16]) { if (Math.abs(x0 + 5 - W / 2) < 12) continue; b.rect(x0 - 3, wy + 7, 2, 11, R(S.wood)[1]); b.rect(x0 + 11, wy + 7, 2, 11, R(S.wood)[1]); } }
    }
  }
  function sign(b, kind, W, H, wy, dx, occ, domeR) {
    // 간판(16×12)이 창 · 문 · 종탑 · 굴뚝을 가리지 않는 자리: 벽 오른쪽 위 → 조금 올려 처마에 걸쳐 → 왼쪽 → 문 옆 → 벽을 따라 → 처마 위
    const hit = (x, y) => occ.some(([ox, oy, ow, oh]) => x < ox + ow && x + 16 > ox && y < oy + oh && y + 12 > oy) || (domeR && y < wy - 6 && Math.abs(x + 8 - W / 2) < domeR + 8);
    const cands = [[W - 20, wy - 3], [W - 20, wy - 6], [4, wy - 3], [4, wy - 6], [dx + 16, H - 33], [dx - 20, H - 33]];
    for (let x = W - 20; x >= 4; x -= 2) cands.push([x, wy - 3], [x, wy + 2]);
    cands.push([W - 20, wy - 13], [4, wy - 13]);
    const [x, y] = cands.find(([cx, cy]) => cx >= 2 && cx + 16 <= W - 2 && !hit(cx, cy)) || [W - 20, wy - 13];
    b.rect(x, y, 16, 12, '#6a4424'); b.rect(x + 1, y + 1, 14, 10, '#e8d8b0');
    const ic = { shop: [['  y  ', ' yyy ', 'yyyyy', ' y y '], '#c83a3a'], inn: [['r   r', 'rrrrr', 'r   r'], '#3a6ab8'], forge: [['kkk  ', ' kkkk', '  k  ', '  k  '], '#4a4a5a'], book: [['bbbbb', 'bwbwb', 'bbbbb'], '#6a3a8a'], magic: [['  y  ', 'yyyyy', ' yyy ', 'y   y'], '#8a5ad8'], bar: [[' ccc ', ' ccc ', '  c  ', ' ccc '], '#c87a2a'], church: [['  w  ', 'wwwww', '  w  ', '  w  '], '#c8a040'], lab: [[' g g ', ' g g ', 'ggggg', ' ggg '], '#3aa86a'] }[kind] || [['yyyyy'], '#888'];
    const [rows, col] = ic;
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== ' ') b.px(x + 5 + i, y + 3 + j, col); });
  }

  /* ───────── 특별한 겉모습 ───────── */
  const SPECIAL = {
    cave(o) { // 절벽의 동굴 입구 (폭 2~3칸)
      const w = (o.w || 2) * TS, h = 30, b = X.brush(w + 8, h);
      const C = R(o.col || '#6e5640');
      b.ellipse((w + 8) / 2, h, w / 2 + 4, h - 2, C[1]); b.ellipse((w + 8) / 2, h, w / 2 + 1, h - 6, '#0a0612'); b.ellipse((w + 8) / 2, h + 2, w / 2 - 3, h - 12, '#000000');
      for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI; b.rect(Math.round((w + 8) / 2 + Math.cos(a) * (w / 2 + 2)) - 2, Math.round(h + Math.sin(a) * (h - 4)) - 2, 4, 4, C[i % 2 ? 2 : 0]); }
      return { c: X.outline(b.put(), OUT), W: w + 8, H: h, footH: 8, solid: false };
    },
    temple(o) {
      const w = (o.w || 5) * TS, h = 64, b = X.brush(w, h);
      const C = R(o.col || '#c8c0a8');
      b.rect(0, 12, w, h - 12, C[1]); b.rect(0, 12, w, 4, C[3]);
      poly(b, [[-2, 14], [w / 2, 0], [w + 1, 14]], C[2]); b.line(0, 13, w / 2, 1, C[4]);
      for (let x = 6; x < w - 4; x += 12) { if (Math.abs(x + 3 - w / 2) < 10) continue; b.rect(x, 18, 6, h - 22, C[3]); b.vline(x, 18, h - 5, C[4]); b.vline(x + 5, 18, h - 5, C[1]); }
      b.rect(w / 2 - 9, h - 26, 18, 26, '#0a0612'); b.rect(w / 2 - 9, h - 26, 18, 3, C[0]);
      b.rect(0, h - 4, w, 4, C[0]);
      if (o.glyph) { b.ellipse(w / 2, 7, 3, 3, o.glyph); }
      return { c: X.outline(b.put(), OUT), W: w, H: h, footH: 2 * TS };
    },
    tower(o) { // 봉납탑: 가늘고 높은 탑, 꼭대기에 빨아들이는 빛
      const w = 3 * TS, h = 120, b = X.brush(w, h);
      const C = R(o.col || '#6a6a8a');
      for (let y = 18; y < h; y++) { const hw = 10 + (y / h) * 12; for (let x = Math.round(w / 2 - hw); x <= w / 2 + hw; x++) b.px(x, y, x < w / 2 - hw * 0.4 ? C[3] : x > w / 2 + hw * 0.5 ? C[1] : C[2]); if (y % 16 === 0) b.hline(Math.round(w / 2 - hw), Math.round(w / 2 + hw), y, C[0]); }
      b.ellipse(w / 2, 12, 9, 9, o.broken ? '#3a3040' : '#ffe8a8'); b.ellipse(w / 2, 12, 6, 6, o.broken ? '#2a2030' : '#ffffff');
      if (!o.broken) for (let a = 0; a < 8; a++) b.line(w / 2, 12, w / 2 + Math.cos(a * 0.785) * 14, 12 + Math.sin(a * 0.785) * 14, '#fff4c8');
      // 문: 들어갈 수 있는 탑(o.to)만 열린 어둠. 아닌 탑(봉납탑 · 시계탑 · 등불 탑 · 전망대 …)은 돌로 막힌 문 — 예전엔 모두 열린 문으로 그려져 던전처럼 보였다
      if (o.to) { b.rect(w / 2 - 6, h - 18, 12, 18, '#0a0612'); b.rect(w / 2 - 7, h - 19, 14, 2, C[0]); }
      else { b.rect(w / 2 - 6, h - 18, 12, 18, C[0]); for (let yy = h - 15; yy < h; yy += 5) b.hline(Math.round(w / 2 - 6), Math.round(w / 2 + 5), yy, C[3]); b.line(w / 2, h - 18, w / 2, h - 13, C[3]); b.line(w / 2 - 3, h - 13, w / 2 - 3, h - 8, C[3]); b.line(w / 2 + 3, h - 8, w / 2 + 3, h - 3, C[3]); b.rect(w / 2 - 7, h - 19, 14, 2, C[0]); }
      if (o.broken) { b.line(w / 2 - 8, 30, w / 2 + 2, 50, '#1a1020'); b.line(w / 2 + 2, 50, w / 2 - 3, 70, '#1a1020'); }
      return { c: X.outline(b.put(), OUT), W: w, H: h, footH: 2 * TS };
    },
    lighthouse(o) {
      const w = 3 * TS, h = 110, b = X.brush(w, h);
      for (let y = 22; y < h; y++) { const hw = 9 + (y / h) * 10; const stripe = Math.floor(y / 14) % 2; for (let x = Math.round(w / 2 - hw); x <= w / 2 + hw; x++) b.px(x, y, stripe ? '#e84a4a' : '#f4f4f4'); }
      b.rect(w / 2 - 11, 12, 22, 12, '#2a3a4a'); b.rect(w / 2 - 8, 14, 16, 8, o.lit ? '#fff4a8' : '#6a7a8a'); b.ellipse(w / 2, 10, 12, 5, '#3a4a5a');
      b.rect(w / 2 - 5, h - 16, 10, 16, '#3a2a1a');
      return { c: X.outline(b.put(), OUT), W: w, H: h, footH: 2 * TS };
    },
    gate(o) { // 성문 · 마을 문
      const w = (o.w || 6) * TS, h = 58, b = X.brush(w, h);
      const C = R(o.col || '#5a5470');
      b.rect(0, 10, 14, h - 10, C[2]); b.rect(w - 14, 10, 14, h - 10, C[2]); b.rect(0, 10, w, 14, C[2]);
      for (let x = 0; x < w; x += 8) b.rect(x, 4, 5, 7, C[3]);
      b.rect(14, 24, w - 28, h - 24, o.open === false ? C[0] : '#0a0612');
      if (o.open === false) for (let x = 16; x < w - 14; x += 5) b.vline(x, 24, h - 1, '#2a2438');
      b.rect(0, 10, 14, 3, C[4]); b.rect(w - 14, 10, 14, 3, C[4]);
      return { c: X.outline(b.put(), OUT), W: w, H: h, footH: TS };
    },
    pyramid(o) {
      const w = (o.w || 10) * TS, h = w * 0.55, b = X.brush(w, h);
      const C = R('#d8b060');
      for (let y = 0; y < h; y++) { const hw = (y / h) * w / 2; for (let x = Math.round(w / 2 - hw); x <= w / 2 + hw; x++) b.px(x, y, (y % 8 === 7) ? C[1] : x < w / 2 ? C[3] : C[2]); }
      b.rect(w / 2 - 10, h - 26, 20, 26, '#0a0612'); b.rect(w / 2 - 12, h - 28, 24, 3, C[1]);
      b.ellipse(w / 2, h * 0.35, 5, 3, '#ffe8a8'); b.px(w / 2, h * 0.35, '#8a3a2a');
      return { c: X.outline(b.put(), OUT), W: w, H: h, footH: 3 * TS };
    },
    well() { const b = X.brush(28, 30); b.ellipse(14, 22, 13, 7, '#7a7890'); b.ellipse(14, 21, 10, 5, '#1a2040'); b.ellipse(14, 22, 10, 4, '#3a5a9a'); b.rect(2, 4, 3, 18, '#6a4424'); b.rect(23, 4, 3, 18, '#6a4424'); poly(b, [[0, 6], [14, 0], [28, 6], [26, 8], [2, 8]], '#a8503a'); b.vline(14, 8, 18, '#c8b890'); b.rect(12, 16, 5, 4, '#8a6a3a'); return { c: X.outline(b.put(), OUT), W: 28, H: 30, footH: 12 }; },
    fountain() { const b = X.brush(44, 32); b.ellipse(22, 22, 21, 10, '#8a88a0'); b.ellipse(22, 21, 18, 8, '#4a7ac8'); b.ellipse(22, 20, 14, 5, '#6a9ae8'); b.rect(19, 4, 6, 16, '#a8a8c0'); b.ellipse(22, 5, 7, 3, '#a8a8c0'); b.px(22, 0, '#d8f0ff'); b.px(21, 1, '#d8f0ff'); b.px(23, 1, '#d8f0ff'); return { c: X.outline(b.put(), OUT), W: 44, H: 32, footH: 16 }; },
    statue(o) { const b = X.brush(20, 40); const C = R(o.col || '#b8b8c8'); b.rect(2, 30, 16, 10, C[1]); b.hline(2, 17, 30, C[3]); b.ellipse(10, 8, 4, 5, C[2]); b.rect(6, 12, 8, 18, C[2]); b.rect(6, 12, 3, 17, C[3]); if (o.veil) { b.rect(5, 5, 10, 4, '#ffffff'); } if (o.sword) { b.vline(15, 6, 28, '#e8e8f0'); b.rect(13, 20, 5, 2, '#e8c048'); } return { c: X.outline(b.put(), OUT), W: 20, H: 40, footH: 12 }; },
    tent(o) { const w = (o.w || 3) * TS, h = 34, b = X.brush(w, h); const C = R(o.col || '#e8c888'); poly(b, [[0, h], [w / 2, 2], [w, h]], C[2]); poly(b, [[w / 2, 2], [w, h], [w * 0.7, h]], C[1]); poly(b, [[w / 2 - 5, h], [w / 2, h - 16], [w / 2 + 5, h]], '#1a1020'); b.vline(w / 2, 0, 4, '#6a4424'); return { c: X.outline(b.put(), OUT), W: w, H: h, footH: 2 * TS }; },
    stall(o) { const w = (o.w || 3) * TS, b = X.brush(w, 34); const cols = [o.col || '#e84a4a', '#fff4e8']; for (let x = 0; x < w; x++) for (let y = 0; y < 10; y++) b.px(x, y + 2, cols[Math.floor(x / 6) % 2]); for (let x = 0; x < w; x += 6) b.ellipse(x + 3, 12, 3, 2, cols[Math.floor(x / 6) % 2]); b.rect(2, 12, 2, 22, '#6a4424'); b.rect(w - 4, 12, 2, 22, '#6a4424'); b.rect(0, 22, w, 12, '#a8784a'); b.hline(0, w - 1, 22, '#c8985a'); for (let x = 4; x < w - 4; x += 5) b.ellipse(x + 2, 20, 2, 2, ['#ff6a4a', '#ffd84a', '#6ae07a', '#8a5ad8'][(x / 5) % 4 | 0]); return { c: X.outline(b.put(), OUT), W: w, H: 34, footH: TS }; },
    rocket() { const b = X.brush(40, 120); b.ellipse(20, 20, 12, 22, '#f4f4f4'); b.rect(8, 20, 24, 80, '#f4f4f4'); b.rect(8, 20, 7, 80, '#ffffff'); b.rect(26, 20, 6, 80, '#c8c8d8'); for (let y = 40; y < 100; y += 20) b.hline(8, 31, y, '#e84a4a'); b.ellipse(20, 45, 6, 6, '#4a8ad8'); b.ellipse(19, 44, 3, 3, '#aad8ff'); poly(b, [[8, 80], [0, 110], [8, 100]], '#e84a4a'); poly(b, [[32, 80], [40, 110], [32, 100]], '#e84a4a'); b.rect(12, 100, 16, 12, '#4a4a5a'); b.px(20, 0, '#e84a4a'); return { c: X.outline(b.put(), OUT), W: 40, H: 120, footH: 2 * TS }; },
  };
  function poly(b, pts, col) {
    let y0 = 1e9, y1 = -1e9; for (const [, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) { const xs = []; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; const yy = y + 0.5; if ((ay <= yy && by > yy) || (by <= yy && ay > yy)) xs.push(ax + ((yy - ay) / (by - ay)) * (bx - ax)); } xs.sort((a, c) => a - c); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) b.px(x, y, col); }
  }

  /** 건물 존재: 발자리(칸)를 막고, 문 칸에 들어서면 안으로 */
  class Building extends E.Ent {
    constructor(o0) {
      const o = Object.assign({}, o0); o.btx = o.tx; o.bty = o.ty; delete o.tx; delete o.ty;
      super(Object.assign({ kind: 'building', solid: false, shadow: false }, o));
      o.tx = o.btx; o.ty = o.bty;
      const art = o.special ? SPECIAL[o.special](o) : building(o.style, o.w, o.h, o);
      this.art = art;
      // x, y: 발자리 왼쪽 위 칸
      this.px = o.tx * TS; this.py = o.ty * TS;
      this.x = this.px + art.W / 2 - (o.special === 'cave' ? 4 : 0);
      this.y = this.py + (o.h || 1) * TS - 1;
      this.doorTx = o.tx + Math.floor((o.w || 2) / 2) - (o.w % 2 === 0 ? 0 : 0);
      this.doorTy = o.ty + (o.h || 1);
    }
    update(dt) {
      this.t += dt;
      if (this.art && STYLE[this.style] && STYLE[this.style].chimney && this.special == null && Math.random() < dt * 1.5 && Math.abs(this.x - G.world.player.x) < 300) G.fx.part({ x: this.px + this.art.W - 18, y: this.y - 2, z: this.art.H - 2, vz: 12, vx: 4, g: 0, life: 2, col: 'rgba(200,200,210,0.5)', size: 2, drag: 0.2 });
    }
    draw(g, cx, cy) {
      const a = this.art;
      const x = Math.round(this.px - (this.special === 'cave' ? 4 : 0) - cx), y = Math.round(this.y + 1 - a.H - cy);
      // 주인공이 건물 뒤(위쪽)에 있으면 살짝 비친다
      const p = G.world.player;
      let alpha = 1;
      if (p && p.y < this.py + 6 && p.y > this.y - a.H + 10 && p.x > this.px && p.x < this.px + a.W) alpha = 0.5;
      if (alpha < 1) g.globalAlpha = alpha;
      g.drawImage(a.c, x, y);
      g.globalAlpha = 1;
      if (this.night && G.story.nightFactor && G.story.nightFactor() > 0.3) { /* 밤에 창문 불빛 (빛 층에서) */ }
    }
  }
  /** 발자리 막기 + 문 칸 뚫기 + 창문 불빛 */
  function placeBuilding(m, o) {
    if (o.var == null) o.var = (o.tx * 7 + o.ty * 13) & 255;
    const art = o.special ? SPECIAL[o.special](o) : building(o.style, o.w, o.h, o);
    const w = o.w || Math.ceil(art.W / TS), h = o.h || 1;
    if (o.solid !== false && !(art.solid === false)) for (let y = o.ty; y < o.ty + h; y++) for (let x = o.tx; x < o.tx + w; x++) if (m.inb(x, y)) { m.solidExtra[m.i(x, y)] = 1; m.obj[m.i(x, y)] = 0; }
    // 문: 발자리 맨 아래 줄, 그림 가운데 칸은 막지 않는다 (들어가는 곳)
    const dx = Math.floor((o.tx * TS + art.W / 2) / TS), dy = o.ty + h - 1;
    // 동굴 · 신전 · 탑 · 등대 · 피라미드: 갈 곳(o.to)이 있을 때만 문 칸을 연다 — 갈 곳 없는 탑의 문 칸이 열려 있어 들어가지는 듯 들어가지지 않았다
    const hasDoor = o.special ? (['cave', 'temple', 'tower', 'lighthouse', 'pyramid'].includes(o.special) && (!!o.to || o.door === true)) || !!(art.door && o.to) || (o.special === 'gate' && o.open !== false) : o.door !== false;
    if (hasDoor && m.inb(dx, dy)) {
      m.solidExtra[m.i(dx, dy)] = 0;
      const wide = o.special === 'cave' || o.special === 'temple' || o.special === 'pyramid' || o.special === 'gate';
      if (wide) for (let x = o.tx; x < o.tx + w; x++) if (Math.abs(x - dx) <= 1) m.solidExtra[m.i(x, dy)] = 0;
      if (o.to) m.warps.push({ x: wide ? Math.max(o.tx, dx - 1) : dx, y: dy, w: wide ? Math.min(3, w) : 1, h: 1, to: o.to, tx: o.toX, ty: o.toY, dir: 'up', id: o.id, cond: o.cond, msg: o.msg });
    }
    m.buildings.push(Object.assign({ x: o.tx, y: o.ty, w, h, doorX: dx, doorY: dy + 1, artW: art.W, artH: art.H, chimney: !!art.chimney, forge: !!art.forge }, o));
    if (o.style && !o.special && o.lit !== false) { m.lights.push({ x: o.tx * TS + art.W / 2, y: (o.ty + h) * TS - 10, r: 34, warm: 'rgba(255,190,110,0.16)' }); }
    return { dx, dy };
  }

  /* ───────── 가구 (5단계 명암 · 나뭇결 · 접지 그림자 · 4방향 의자 · 다방향 책장) ───────── */
  const DC = {};
  const BOOK_COLS = ['#b83232', '#2f5fa8', '#2e9048', '#d8ae3c', '#7c48b8', '#c86832', '#388a98', '#a83c78'];
  const WD5 = R('#8a5a32'), ST5 = R('#6e687c'), MT5 = R('#5a6272'), GD5 = R('#d8ac44'), LF5 = R('#3a8a3a');
  function gsh(b, cx, cy, rx, ry) { b.ellipse(cx, cy, rx, ry, '#140c1e', 0.32); }
  function woodPlank(b, x, y, w, h, P5) {
    b.rect(x, y, w, h, P5[2]);
    b.hline(x, x + w - 1, y, P5[4]);
    if (h > 2) b.hline(x, x + w - 1, y + 1, P5[3]);
    if (h > 1) b.hline(x, x + w - 1, y + h - 1, P5[0]);
    for (let yy = y + 2; yy < y + h - 1; yy += 2) for (let xx = x + 1; xx < x + w - 1; xx += 5) {
      b.px(xx + (yy % 3), yy, P5[(xx + yy) % 2 ? 1 : 3]);
    }
  }
  function drawBooksRow(b, x0, x1, baseY, r, side) {
    for (let x = x0; x < x1; x += (side ? 2 : 3)) {
      const hh = 5 + ((x * 7 + r * 5) % 4);
      const col = BOOK_COLS[(x * 3 + r * 2) % BOOK_COLS.length];
      const BR = R(col);
      const bw = side ? 2 : (x + 2 < x1 ? 2 : 1);
      b.rect(x, baseY - hh, bw, hh, BR[2]);
      b.vline(x, baseY - hh, baseY - 1, BR[3]);
      if (bw > 1) b.vline(x + bw - 1, baseY - hh, baseY - 1, BR[1]);
      b.px(x, baseY - hh, BR[4]);
      if (hh >= 6 && (x + r) % 2 === 0) b.hline(x, x + bw - 1, baseY - hh + 2, '#f2d888');
      if (hh >= 7 && (x * 3 + r) % 3 === 0) b.hline(x, x + bw - 1, baseY - 2, '#ece4d4');
    }
  }
  function decor(kind, v, dir) {
    let effV = v || '', effDir = dir || '';
    if (kind === 'shelf') {
      if (effV === 'sideL' || effV === 'sideR' || effV === 'island') { effDir = effV; effV = ''; }
      else if (typeof effV === 'string' && effV.includes(':')) { const sp = effV.split(':'); effV = sp[0]; effDir = effDir || sp[1]; }
    }
    const key = kind + '|' + effV + '|' + effDir;
    if (DC[key]) return DC[key];
    let b;
    const P = (w, h) => (b = X.brush(w, h));
    switch (kind) {
      case 'table':
        P(28, 22);
        gsh(b, 14, 20, 13, 2.2);
        b.rect(3, 12, 3, 8, WD5[1]); b.vline(3, 12, 19, WD5[2]); b.vline(5, 12, 19, WD5[0]);
        b.rect(22, 12, 3, 8, WD5[1]); b.vline(22, 12, 19, WD5[2]); b.vline(24, 12, 19, WD5[0]);
        b.hline(6, 21, 15, WD5[0]);
        woodPlank(b, 1, 3, 26, 9, WD5);
        b.rect(1, 11, 26, 2, WD5[0]); b.hline(2, 25, 10, WD5[1]);
        if (effV === 'cloth') {
          b.rect(1, 3, 26, 9, '#ebe5d8'); b.hline(1, 26, 3, '#f2ede2'); b.hline(1, 26, 4, '#eee8dc');
          b.hline(1, 26, 10, '#d8d0c0'); b.hline(1, 26, 11, '#bfb7a8');
          // 식탁보 주름 & 레이스 자수
          for (const px of [4, 9, 14, 19, 23]) { b.vline(px, 8, 12, '#ccc4b2'); b.vline(px + 1, 8, 11, '#f0eade'); }
          b.rect(0, 5, 1, 7, '#d8d0c0'); b.rect(27, 5, 1, 7, '#c0b8a8');
        }
        // 접시 · 빵/컵 · 촛대 하이라이트
        b.ellipse(9, 6, 3.5, 2.2, '#b8b8c8'); b.ellipse(9, 5.5, 3, 1.8, '#ececf2'); b.px(8, 5, '#f4f2ec');
        b.ellipse(17, 6, 2, 1.5, '#8a5a32'); b.rect(16, 3, 3, 3, GD5[2]); b.px(16, 3, GD5[4]); b.px(18, 4, GD5[0]);
        b.px(22, 4, '#e8e0cc'); b.px(22, 3, '#ffd84a');
        break;
      case 'chair': {
        const d = (effV === 'up' || effV === 'right' || effV === 'left') ? effV : 'down';
        if (d === 'up') {
          // 뒷면 등받이: 위쪽 식탁을 바라본다
          P(12, 18); gsh(b, 6, 16.5, 5, 1.6);
          b.rect(2, 12, 2, 6, WD5[0]); b.rect(8, 12, 2, 6, WD5[0]);
          b.rect(1, 9, 10, 3, WD5[1]); b.hline(1, 10, 9, WD5[2]);
          b.rect(2, 1, 8, 10, WD5[1]); b.rect(3, 2, 6, 8, WD5[2]);
          b.hline(2, 9, 1, WD5[3]); b.hline(3, 8, 0, WD5[4]);
          b.vline(4, 3, 8, WD5[1]); b.vline(7, 3, 8, WD5[1]);
          b.px(3, 2, WD5[4]); b.px(8, 2, WD5[4]); b.px(3, 9, WD5[0]); b.px(8, 9, WD5[0]);
          b.hline(2, 9, 12, WD5[0]);
        } else if (d === 'right') {
          // 오른쪽 식탁을 바라보는 측면: 등받이가 왼쪽(x=1..3), 좌판이 오른쪽(x=3..10)
          P(12, 18); gsh(b, 6, 16.5, 5, 1.6);
          b.rect(2, 12, 2, 6, WD5[0]); b.rect(8, 12, 2, 6, WD5[0]);
          b.vline(2, 12, 17, WD5[2]); b.vline(8, 12, 17, WD5[2]);
          b.rect(2, 0, 2, 12, WD5[1]); b.vline(2, 1, 11, WD5[3]); b.px(2, 0, WD5[4]); b.vline(3, 1, 11, WD5[0]);
          b.rect(3, 9, 7, 3, WD5[2]); b.hline(3, 9, 9, WD5[4]); b.hline(4, 9, 10, '#c8985a'); b.hline(3, 9, 11, WD5[0]);
          b.hline(4, 7, 14, WD5[1]);
        } else if (d === 'left') {
          // 왼쪽 식탁을 바라보는 측면: 등받이가 오른쪽(x=8..10), 좌판이 왼쪽(x=2..9)
          P(12, 18); gsh(b, 6, 16.5, 5, 1.6);
          b.rect(2, 12, 2, 6, WD5[0]); b.rect(8, 12, 2, 6, WD5[0]);
          b.vline(3, 12, 17, WD5[2]); b.vline(9, 12, 17, WD5[2]);
          b.rect(8, 0, 2, 12, WD5[1]); b.vline(9, 1, 11, WD5[3]); b.px(9, 0, WD5[4]); b.vline(8, 1, 11, WD5[0]);
          b.rect(2, 9, 7, 3, WD5[2]); b.hline(2, 8, 9, WD5[4]); b.hline(2, 7, 10, '#c8985a'); b.hline(2, 8, 11, WD5[0]);
          b.hline(4, 7, 14, WD5[1]);
        } else {
          // 정면(down): 아래쪽을 바라보는 기본 의자
          P(12, 18); gsh(b, 6, 16.5, 5, 1.6);
          b.rect(2, 0, 8, 9, WD5[1]); b.rect(3, 1, 6, 7, WD5[2]);
          b.hline(3, 8, 0, WD5[4]); b.hline(2, 9, 1, WD5[3]);
          b.vline(4, 2, 7, WD5[1]); b.vline(7, 2, 7, WD5[1]); b.vline(5, 2, 7, WD5[3]);
          b.rect(1, 9, 10, 3, WD5[2]); b.hline(1, 10, 9, WD5[4]); b.hline(2, 9, 10, '#c8985a'); b.hline(1, 10, 11, WD5[0]);
          b.rect(2, 12, 2, 6, WD5[1]); b.rect(8, 12, 2, 6, WD5[1]);
          b.vline(2, 12, 17, WD5[2]); b.vline(8, 12, 17, WD5[2]); b.hline(4, 7, 14, WD5[0]);
        }
        break;
      }
      case 'shelf': {
        const fillRow = (x0, x1, baseY, r, side) => {
          if (effV === 'bread') {
            for (let x = x0; x < x1 - (side ? 1 : 4); x += (side ? 4 : 7)) {
              const w = side ? 3 : 5;
              b.ellipse(x + w / 2, baseY - 2.5, w / 2 + 0.5, 2.5, '#9a6028');
              b.ellipse(x + w / 2, baseY - 3, w / 2, 2, '#c8904a');
              b.ellipse(x + w / 2 - 0.5, baseY - 3.6, Math.max(1, w / 3), 1, '#f0cc84');
            }
            return;
          }
          if (effV === 'jars') {
            const cols = ['#56d872', '#e8c048', '#d24646', '#72c8ff', '#b87cff'];
            for (let x = x0; x < x1 - 1; x += (side ? 3 : 5)) {
              const JR = R(cols[(x + r) % cols.length]);
              const jw = side ? 2 : 4;
              b.rect(x, baseY - 6, jw, 6, JR[2]);
              b.vline(x, baseY - 5, baseY - 1, JR[3]);
              b.px(x, baseY - 5, '#f2ece0', 0.55);
              b.rect(x, baseY - 7, jw, 1, WD5[3]);
            }
            return;
          }
          drawBooksRow(b, x0, x1, baseY, r, side);
        };
        if (effDir === 'sideL') {
          // 왼쪽 벽 밀착 · 우측 개방
          P(16, 35); gsh(b, 8, 33, 7, 2);
          b.rect(0, 0, 5, 33, WD5[0]); b.vline(0, 0, 32, WD5[1]); b.vline(1, 0, 32, WD5[2]); b.vline(4, 1, 31, WD5[3]);
          b.rect(5, 0, 10, 33, WD5[1]); b.rect(5, 2, 9, 29, '#3e291e');
          b.hline(0, 15, 0, WD5[4]); b.hline(0, 15, 1, WD5[3]);
          b.rect(0, 31, 15, 3, WD5[0]); b.hline(0, 14, 31, WD5[2]);
          for (let r = 0; r < 3; r++) {
            const sy = 11 + r * 10;
            b.hline(5, 14, sy, WD5[3]); b.hline(5, 14, sy + 1, WD5[0]);
            fillRow(6, 14, sy, r, true);
          }
          b.vline(14, 2, 31, WD5[3]); b.vline(15, 1, 32, WD5[0]);
        } else if (effDir === 'sideR') {
          // 오른쪽 벽 밀착 · 좌측 개방
          P(16, 35); gsh(b, 8, 33, 7, 2);
          b.rect(11, 0, 5, 33, WD5[0]); b.vline(15, 0, 32, WD5[1]); b.vline(14, 0, 32, WD5[2]); b.vline(11, 1, 31, WD5[3]);
          b.rect(1, 0, 10, 33, WD5[1]); b.rect(2, 2, 9, 29, '#3e291e');
          b.hline(0, 15, 0, WD5[4]); b.hline(0, 15, 1, WD5[3]);
          b.rect(1, 31, 15, 3, WD5[0]); b.hline(1, 15, 31, WD5[2]);
          for (let r = 0; r < 3; r++) {
            const sy = 11 + r * 10;
            b.hline(1, 10, sy, WD5[3]); b.hline(1, 10, sy + 1, WD5[0]);
            fillRow(2, 10, sy, r, true);
          }
          b.vline(1, 2, 31, WD5[3]); b.vline(0, 1, 32, WD5[0]);
        } else if (effDir === 'island') {
          // 중앙 양면 서가 (b_lib 등)
          P(28, 35); gsh(b, 14, 33, 13, 2.2);
          b.rect(0, 0, 28, 33, WD5[1]);
          b.hline(0, 27, 0, WD5[4]); b.hline(1, 26, 1, WD5[3]); b.hline(2, 25, 2, WD5[0]); b.hline(1, 26, 3, WD5[2]);
          b.rect(2, 4, 24, 27, '#3c281e');
          b.vline(0, 1, 32, WD5[3]); b.vline(1, 1, 32, WD5[2]);
          b.vline(26, 1, 32, WD5[1]); b.vline(27, 1, 32, WD5[0]);
          // 가운데 수직 칸막이 + 황동 분류 패찰
          b.rect(13, 4, 2, 27, WD5[2]); b.vline(13, 4, 30, WD5[3]); b.vline(14, 4, 30, WD5[0]);
          for (let r = 0; r < 3; r++) {
            const sy = 12 + r * 9;
            b.hline(2, 25, sy, WD5[3]); b.hline(2, 25, sy + 1, WD5[0]);
            fillRow(3, 13, sy, r, false);
            fillRow(15, 25, sy, r + 2, false);
          }
          b.rect(11, 2, 6, 2, GD5[2]); b.hline(12, 15, 2, GD5[4]);
          b.rect(0, 31, 28, 3, WD5[0]); b.hline(1, 26, 31, WD5[2]);
        } else {
          // 정면 뒷벽 책장
          P(28, 35); gsh(b, 14, 33, 13, 2);
          b.rect(0, 0, 28, 33, WD5[1]);
          b.hline(0, 27, 0, WD5[4]); b.hline(0, 27, 1, WD5[3]);
          b.rect(2, 2, 24, 29, '#402c20');
          b.vline(0, 1, 32, WD5[3]); b.vline(27, 1, 32, WD5[0]);
          for (let r = 0; r < 3; r++) {
            const sy = 11 + r * 10;
            b.hline(2, 25, sy - 9, '#2e1e16');
            b.hline(2, 25, sy, WD5[3]); b.hline(2, 25, sy + 1, WD5[0]);
            fillRow(3, 25, sy, r, false);
          }
          b.rect(0, 31, 28, 3, WD5[0]); b.hline(1, 26, 31, WD5[2]);
        }
        break;
      }
      case 'barrel':
        P(14, 19); gsh(b, 7, 17, 6.2, 2);
        b.ellipse(7, 10, 6.5, 8, WD5[1]); b.ellipse(6.5, 10, 5.2, 7.2, WD5[2]); b.ellipse(5, 9, 2.5, 5.5, WD5[3]);
        b.vline(4, 3, 16, WD5[3]); b.vline(7, 4, 16, WD5[1]); b.vline(10, 4, 15, WD5[0]);
        b.ellipse(7, 3, 6, 2.5, WD5[3]); b.ellipse(6.5, 2.6, 4.5, 1.5, WD5[4]); b.px(5, 3, '#3a2414');
        b.hline(1, 13, 7, MT5[0]); b.hline(2, 11, 6, MT5[2]); b.px(3, 6, MT5[4]);
        b.hline(1, 13, 14, MT5[0]); b.hline(2, 11, 13, MT5[2]); b.px(3, 13, MT5[4]);
        break;
      case 'crate':
        P(16, 18); gsh(b, 8, 16.5, 7.5, 1.8);
        woodPlank(b, 0, 1, 16, 16, WD5);
        woodPlank(b, 0, 0, 16, 4, R('#b8844c'));
        b.rect(2, 5, 12, 10, WD5[1]); b.line(2, 5, 13, 14, WD5[3]); b.line(2, 14, 13, 5, WD5[3]);
        b.line(3, 5, 13, 13, WD5[0]); b.px(1, 5, MT5[3]); b.px(14, 5, MT5[3]); b.px(1, 14, MT5[3]); b.px(14, 14, MT5[3]);
        break;
      case 'stove':
        P(26, 31); gsh(b, 13, 29, 12, 2.2);
        b.rect(9, 0, 8, 7, ST5[1]); b.vline(9, 0, 6, ST5[3]); b.hline(8, 17, 0, ST5[4]);
        b.rect(1, 6, 24, 24, ST5[1]); b.rect(1, 6, 24, 3, ST5[3]); b.hline(1, 24, 6, ST5[4]);
        for (let yy = 10; yy < 28; yy += 4) { const off = (yy >> 2) & 1 ? 4 : 0; b.hline(1, 24, yy, ST5[0]); for (let xx = 2 + off; xx < 24; xx += 8) b.vline(xx, yy, Math.min(28, yy + 3), ST5[0]); }
        b.rect(5, 13, 16, 14, '#181020'); b.hline(5, 20, 13, ST5[3]);
        b.rect(7, 17, 12, 9, '#a8341c'); b.rect(8, 18, 10, 7, '#f0702c'); b.rect(9, 19, 8, 5, '#f4b43e'); b.rect(11, 21, 4, 3, '#f6e896'); b.px(12, 22, '#f8f0dc');
        // 석쇠 & 불씨
        for (let x = 7; x < 19; x += 3) b.vline(x, 19, 25, '#2a1c28');
        b.px(9, 16, '#ff9a38'); b.px(16, 17, '#ffe066'); b.rect(4, 27, 18, 3, ST5[0]); b.hline(4, 21, 27, ST5[2]);
        break;
      case 'counter': {
        const w = (effV || 3) * 16; P(w, 23); gsh(b, w / 2, 21.5, w / 2 - 1, 2);
        woodPlank(b, 0, 4, w, 18, WD5);
        woodPlank(b, 0, 2, w, 5, R('#c49052'));
        b.hline(0, w - 1, 2, '#f0d498');
        for (let x = 4; x < w - 6; x += 12) {
          b.rect(x, 9, 8, 9, WD5[0]); b.rect(x + 1, 10, 6, 7, WD5[1]); b.hline(x + 1, x + 6, 10, WD5[3]); b.px(x + 6, 13, GD5[3]);
        }
        break;
      }
      case 'plant':
        P(14, 23); gsh(b, 7, 21, 5, 1.8);
        b.rect(3, 14, 8, 8, '#b86a3a'); b.vline(3, 14, 21, '#dc8c58'); b.vline(10, 14, 21, '#7a3e20');
        b.rect(2, 13, 10, 2, '#d88854'); b.hline(2, 11, 13, '#f0b080');
        b.ellipse(7, 9, 6, 6.5, LF5[1]); b.ellipse(6.5, 8, 5, 5.5, LF5[2]);
        b.ellipse(4.5, 6.5, 2.5, 3, LF5[3]); b.ellipse(9, 7, 2.5, 2.5, LF5[3]);
        b.px(5, 5, LF5[4]); b.px(9, 4, '#ff7aa8'); b.px(10, 4, '#ffc0d8'); b.px(4, 9, '#ff9ab8');
        break;
      case 'clock':
        P(14, 37); gsh(b, 7, 35.5, 5.5, 1.6);
        woodPlank(b, 1, 6, 12, 30, WD5);
        b.ellipse(7, 7, 6, 6, WD5[2]); b.ellipse(7, 7, 5, 5, GD5[2]); b.ellipse(7, 7, 4, 4, '#f8f2e4');
        b.line(7, 7, 7, 4, '#1a1020'); b.line(7, 7, 9, 8, '#1a1020'); b.px(6, 5, '#ffffff');
        b.rect(4, 17, 6, 13, '#261810'); b.vline(7, 17, 26, GD5[3]); b.ellipse(7, 27, 2, 2, GD5[3]); b.px(6, 26, GD5[4]);
        b.rect(0, 33, 14, 3, WD5[0]); b.hline(1, 12, 33, WD5[2]);
        break;
      case 'anvil':
        P(22, 15); gsh(b, 11, 13.5, 9, 1.8);
        b.rect(2, 0, 17, 5, MT5[2]); b.hline(2, 18, 0, MT5[4]); b.hline(2, 18, 1, MT5[3]); b.hline(2, 18, 4, MT5[0]);
        poly(b, [[18, 0], [22, 2], [18, 4]], MT5[2]); b.px(19, 1, MT5[4]);
        b.rect(7, 5, 8, 5, MT5[1]); b.vline(7, 5, 9, MT5[3]);
        b.rect(4, 10, 14, 4, MT5[0]); b.hline(5, 16, 10, MT5[2]);
        break;
      case 'cauldron': {
        const liq = R(effV || '#6ae07a');
        P(22, 19); gsh(b, 11, 17.5, 9.5, 2.2);
        b.ellipse(11, 11, 10, 7, '#221c30'); b.ellipse(9, 11, 7, 5.5, '#322a44'); b.ellipse(7, 9, 2.5, 2.5, '#544a6e');
        b.ellipse(11, 6, 9, 3, '#463a5a'); b.ellipse(11, 6, 7.5, 2.2, liq[2]); b.ellipse(10, 5.5, 4, 1.2, liq[3]);
        b.px(8, 3, liq[4]); b.px(13, 1, liq[3]); b.px(15, 5, liq[4]);
        b.hline(4, 17, 17, '#120c1a');
        break;
      }
      case 'window':
        P(20, 18);
        b.rect(0, 0, 20, 18, WD5[0]); b.rect(1, 1, 18, 16, WD5[2]); b.hline(1, 18, 1, WD5[4]);
        b.rect(2, 2, 16, 14, effV === 'night' ? '#161c40' : effV === 'sea' ? '#68a8e8' : '#9ad0ff');
        b.rect(2, 2, 16, 6, effV === 'night' ? '#242c64' : effV === 'sea' ? '#b8e0ff' : '#d8f2ff');
        if (effV === 'sea') b.hline(2, 17, 12, '#3a6eb8');
        b.line(4, 4, 7, 2, '#ffffff', 0.6); b.line(12, 12, 15, 9, '#ffffff', 0.4);
        b.vline(10, 2, 15, WD5[1]); b.hline(2, 17, 9, WD5[1]);
        b.rect(0, 16, 20, 2, WD5[3]); b.hline(0, 19, 16, WD5[4]);
        if (effV === 'night') { b.px(5, 5, '#ffffff'); b.px(14, 4, '#fff8c8'); b.px(15, 6, '#dce8ff'); }
        break;
      case 'painting': {
        const sky = R(effV || '#4a8ad8');
        P(20, 16);
        b.rect(0, 0, 20, 16, GD5[0]); b.rect(1, 1, 18, 14, GD5[2]); b.hline(1, 18, 1, GD5[4]);
        b.rect(2, 2, 16, 12, sky[2]); b.rect(2, 2, 16, 5, sky[3]);
        b.rect(2, 9, 16, 5, '#3a7e3a'); b.hline(2, 17, 9, '#64b25a');
        b.ellipse(13, 6, 2.2, 2.2, '#ffe060'); b.px(12, 5, '#fff8c8');
        break;
      }
      case 'bookpile':
        P(16, 14); gsh(b, 8, 12.5, 7, 1.8);
        for (let i = 0; i < 4; i++) {
          const BR = R(BOOK_COLS[i]); const bx = 1 + (i % 2), by = 9 - i * 3;
          b.rect(bx, by, 13, 3, BR[2]); b.hline(bx, bx + 12, by, BR[3]); b.hline(bx + 1, bx + 11, by + 1, '#f4ecd8'); b.hline(bx, bx + 12, by + 2, BR[0]);
        }
        break;
      case 'pew':
        P(48, 19); gsh(b, 24, 17.5, 23, 1.8);
        woodPlank(b, 0, 0, 48, 7, WD5);
        woodPlank(b, 0, 7, 48, 5, R('#a8784a'));
        b.rect(2, 12, 3, 6, WD5[0]); b.rect(43, 12, 3, 6, WD5[0]);
        b.px(3, 12, WD5[3]); b.px(44, 12, WD5[3]);
        break;
      case 'altar': {
        const MR = R('#e8e0d0');
        P(40, 25); gsh(b, 20, 23.5, 19, 2);
        b.rect(0, 6, 40, 18, MR[2]); b.rect(0, 6, 40, 3, MR[4]); b.hline(0, 39, 9, MR[1]);
        b.rect(4, 9, 32, 12, GD5[1]); b.rect(5, 10, 30, 10, GD5[2]); b.rect(6, 11, 28, 8, MR[3]);
        b.hline(6, 33, 11, MR[4]); b.vline(19, 12, 18, GD5[3]); b.hline(16, 22, 14, GD5[3]);
        b.rect(18, 0, 4, 7, GD5[2]); b.hline(18, 21, 0, GD5[4]); b.px(19, 0, '#ffffff');
        b.rect(6, 3, 2, 4, '#fff4e0'); b.px(7, 2, '#ffd84a'); b.rect(32, 3, 2, 4, '#fff4e0'); b.px(33, 2, '#ffd84a');
        break;
      }
      case 'bench':
        P(32, 15); gsh(b, 16, 13.5, 15, 1.6);
        woodPlank(b, 0, 2, 32, 5, R('#a8784a'));
        b.rect(2, 7, 3, 7, WD5[0]); b.rect(27, 7, 3, 7, WD5[0]); b.hline(5, 26, 10, WD5[1]);
        break;
      case 'desk':
        P(30, 23); gsh(b, 15, 21.5, 14, 2);
        woodPlank(b, 0, 6, 30, 16, WD5);
        woodPlank(b, 0, 4, 30, 5, R('#a8784a'));
        b.rect(3, 11, 9, 9, WD5[0]); b.rect(4, 12, 7, 7, WD5[1]); b.px(7, 15, GD5[3]);
        b.rect(18, 11, 9, 9, WD5[0]); b.rect(19, 12, 7, 7, WD5[1]); b.px(22, 15, GD5[3]);
        b.rect(4, 1, 11, 6, '#f6f0e2'); b.hline(4, 14, 1, '#ffffff'); b.line(5, 3, 12, 3, '#6a6a7a'); b.line(5, 5, 10, 5, '#6a6a7a');
        b.rect(20, 1, 3, 5, '#2e2e4c'); b.px(21, 0, '#e8e8f8'); b.line(22, 2, 25, 0, '#f4e8d0');
        break;
      case 'lamp':
        P(8, 23); gsh(b, 4, 21.5, 3.5, 1.3);
        b.rect(3, 6, 2, 16, '#3a3040'); b.vline(3, 6, 20, '#5a5068'); b.rect(2, 20, 4, 2, '#2a2030');
        b.rect(0, 0, 8, 7, '#f2c45a'); b.rect(1, 1, 6, 5, '#f4e8ba'); b.rect(2, 2, 4, 3, '#f8f0dc'); b.hline(0, 7, 0, '#362a3a'); b.hline(0, 7, 6, '#443648');
        break;
      case 'gears':
        P(24, 21); gsh(b, 12, 19.5, 10, 1.8);
        b.ellipse(8, 10, 7, 7, MT5[2]); b.ellipse(7, 9, 5.5, 5.5, MT5[3]); b.ellipse(8, 10, 3, 3, MT5[0]);
        b.ellipse(18, 14, 5, 5, GD5[2]); b.ellipse(17, 13, 3.5, 3.5, GD5[3]); b.ellipse(18, 14, 2, 2, GD5[0]);
        for (let a = 0; a < 8; a++) { const gx = Math.round(8 + Math.cos(a * 0.785) * 8) - 1, gy = Math.round(10 + Math.sin(a * 0.785) * 8) - 1; b.rect(gx, gy, 2, 2, a < 4 ? MT5[4] : MT5[1]); }
        break;
      case 'telescope':
        P(20, 29); gsh(b, 10, 27, 8, 1.8);
        b.line(4, 26, 10, 14, WD5[0]); b.line(16, 26, 10, 14, WD5[0]); b.line(10, 26, 10, 14, WD5[2]);
        b.ellipse(10, 14, 2.5, 2, GD5[2]);
        b.line(4, 16, 18, 4, GD5[1]); b.line(4, 15, 18, 3, GD5[3]); b.line(5, 15, 17, 4, GD5[4]);
        b.rect(16, 2, 4, 5, GD5[2]); b.px(18, 3, '#c8e8ff'); b.px(19, 2, '#ffffff');
        break;
      case 'bed2': {
        const BL = R(effV || '#d86a8a');
        P(22, 29); gsh(b, 11, 27.5, 10.5, 1.8);
        woodPlank(b, 0, 0, 22, 28, WD5);
        b.rect(1, 2, 20, 24, '#ede6d4');
        b.rect(3, 3, 16, 6, '#ded9ce'); b.rect(3, 2, 16, 5, '#f0ece2'); b.hline(4, 17, 4, '#d8d4cc');
        b.rect(1, 10, 20, 16, BL[2]); b.hline(1, 20, 10, '#f2ede2'); b.hline(1, 20, 11, '#e6dfd4');
        b.hline(2, 19, 13, BL[3]); b.hline(2, 19, 23, BL[1]); b.hline(1, 20, 25, BL[0]);
        b.vline(5, 12, 24, BL[1]); b.vline(16, 12, 24, BL[1]);
        b.rect(0, 25, 22, 3, WD5[0]); b.hline(1, 20, 25, WD5[2]);
        break;
      }
      case 'fireplace':
        P(32, 33); gsh(b, 16, 31, 15, 2.2);
        b.rect(0, 4, 32, 28, '#7c5448'); b.rect(0, 4, 32, 4, '#a47a6c'); b.hline(0, 31, 4, '#c8a090');
        for (let yy = 9; yy < 31; yy += 4) { const off = (yy >> 2) & 1 ? 4 : 0; b.hline(0, 31, yy, '#4e3028'); for (let xx = off; xx < 31; xx += 8) b.vline(xx, yy, Math.min(31, yy + 3), '#4e3028'); }
        b.rect(6, 12, 20, 20, '#160e1c'); b.hline(5, 26, 12, '#a47a6c');
        b.rect(8, 27, 16, 4, '#442616'); b.hline(9, 22, 27, '#6a4028');
        // 다층 화로 불씨 & 불꽃
        b.rect(9, 21, 14, 7, '#a8341e'); b.rect(10, 19, 12, 8, '#f0702c'); b.rect(12, 18, 8, 9, '#f4b63e');
        b.rect(14, 20, 4, 6, '#f6e896'); b.px(15, 22, '#f8f0dc');
        b.px(11, 17, '#ffa038'); b.px(19, 16, '#ffe066'); b.px(13, 15, '#ffd04a');
        b.rect(5, 29, 22, 3, '#5c4238'); b.hline(6, 25, 29, '#8c685a');
        break;
      case 'crystalball':
        P(14, 19); gsh(b, 7, 17.5, 5.5, 1.5);
        b.rect(3, 12, 8, 6, '#4c2f5c'); b.hline(3, 10, 12, '#8a60a8'); b.hline(4, 9, 15, GD5[2]);
        b.ellipse(7, 7, 6, 6, '#7a68d8'); b.ellipse(6.5, 6.5, 5, 5, '#b8a8f4'); b.ellipse(5, 5, 2.2, 2, '#eae6f8'); b.px(5, 4, '#f2eef8');
        break;
      case 'mirror':
        P(16, 29); gsh(b, 8, 27.5, 6, 1.6);
        b.ellipse(8, 12, 7.2, 11.2, GD5[1]); b.ellipse(8, 12, 6.6, 10.6, GD5[3]);
        b.ellipse(8, 12, 5.5, 9.5, '#b8d0ec'); b.ellipse(7, 10, 3.5, 6, '#dce8f8');
        b.line(5, 7, 7, 4, '#f0f4fa'); b.line(6, 11, 10, 6, '#edf2f8', 0.45);
        b.rect(6, 22, 4, 6, GD5[1]); b.rect(4, 26, 8, 2, GD5[0]); b.hline(5, 10, 26, GD5[3]);
        break;
      case 'harp':
        P(14, 27); gsh(b, 7, 25.5, 6, 1.5);
        b.line(2, 24, 12, 2, GD5[2]); b.line(3, 24, 12, 3, GD5[4]);
        b.vline(12, 2, 24, GD5[2]); b.vline(11, 2, 24, GD5[4]);
        b.hline(2, 12, 24, GD5[1]); b.hline(2, 12, 23, GD5[3]);
        for (let x = 5; x < 11; x += 2) b.vline(x, 24 - (x - 2) * 2, 23, '#f6f2e4');
        break;
      case 'capsule':
        P(20, 33); gsh(b, 10, 31.5, 8.5, 2);
        b.ellipse(10, 16, 9, 15, MT5[2]); b.ellipse(9, 15, 7.5, 13.5, MT5[3]);
        b.ellipse(10, 15, 7, 12, effV === 'open' ? '#141a28' : '#58c8f8');
        if (effV !== 'open') { b.ellipse(10, 12, 4, 6, '#9ce8ff'); b.ellipse(8.5, 10, 2, 3.5, '#e8faff'); }
        b.rect(3, 28, 14, 4, MT5[0]); b.hline(4, 15, 28, MT5[3]);
        break;
      case 'wardrobe':
        P(24, 37); gsh(b, 12, 35.5, 11.5, 2);
        woodPlank(b, 0, 0, 24, 36, WD5);
        b.rect(2, 2, 20, 25, WD5[1]); b.vline(12, 2, 26, WD5[0]); b.vline(11, 2, 26, WD5[3]);
        b.rect(9, 15, 2, 4, GD5[2]); b.px(9, 15, GD5[4]); b.rect(13, 15, 2, 4, GD5[2]); b.px(13, 15, GD5[4]);
        b.rect(2, 28, 20, 6, WD5[1]); b.hline(2, 21, 28, WD5[3]); b.px(12, 31, GD5[3]);
        if (effV === 'open') { b.rect(2, 2, 20, 25, '#24160c'); b.rect(3, 20, 18, 6, '#e8e0cc'); b.hline(3, 20, 20, '#ffffff'); }
        break;
      case 'dummy':
        P(16, 23); gsh(b, 8, 21.5, 5.5, 1.6);
        b.vline(8, 8, 21, WD5[0]); b.vline(7, 8, 20, WD5[2]);
        b.hline(1, 14, 10, WD5[1]); b.hline(1, 14, 9, WD5[3]);
        b.ellipse(8, 13, 5, 6, '#c49854'); b.ellipse(7, 12, 3, 4.5, '#ddb676');
        b.ellipse(8, 5, 4, 4, '#e4d2a8'); b.ellipse(7, 4, 2, 2, '#f8ecce');
        break;
      case 'console':
        P(32, 23); gsh(b, 16, 21.5, 15, 2);
        b.rect(0, 6, 32, 16, MT5[1]); b.hline(0, 31, 6, MT5[3]);
        b.rect(2, 0, 28, 10, MT5[0]); b.rect(4, 2, 24, 6, '#2cd0ff'); b.rect(4, 2, 24, 2, '#9cecff');
        b.line(6, 5, 12, 3, '#ffffff', 0.7); b.line(16, 6, 25, 4, '#0c5c78');
        for (let x = 5; x < 28; x += 4) b.px(x, 14, ['#ff5a5a', '#5aff8a', '#ffd84a'][x % 3]);
        break;
      default:
        P(12, 12); gsh(b, 6, 11, 5, 1.4); b.rect(0, 0, 12, 11, ST5[2]); b.hline(0, 11, 0, ST5[4]); break;
    }
    DC[key] = X.outline(b.put(), OUT);
    return DC[key];
  }
  /** 가구 존재: 그림 + (막는다면) 발자리 */
  class Decor extends E.Ent {
    constructor(o) {
      super(Object.assign({ kind: 'decor', solid: true, bw: 12, bh: 8, shadow: false }, o));
      this.img = decor(o.decor, o.content || o.v, o.dir);
      if (o.bw == null) { this.bw = Math.max(8, this.img.width - 4); this.bh = Math.min(12, Math.max(6, this.img.height * 0.35)); }
    }
    blockBox() { return this.solid ? { x: this.x - this.bw / 2, y: this.y - this.bh, w: this.bw, h: this.bh } : null; }
    update(dt) { this.t += dt; if (this.decor === 'fireplace' || this.decor === 'stove') { if (Math.random() < dt * 8) G.fx.part({ x: this.x + (Math.random() - 0.5) * 8, y: this.y, z: 8, vz: 18, g: 0, life: 0.4, col: Math.random() < 0.5 ? '#ffb040' : '#ffe080', size: 1, glow: true }); } }
    draw(g, cx, cy) { g.drawImage(this.img, Math.round(this.x - cx - this.img.width / 2), Math.round((this.wall ? this.wallTop() : this.y - this.img.height + 1) - cy)); }
    /** 벽에 거는 것: 뒷벽(두 칸 높이)의 가운데에 — 창 · 그림은 회벽 한가운데, 키 큰 괘종시계는 벽에 기대 바닥에 선다.
        예전엔 모두 18픽셀 올려 그려 창 · 그림이 벽 윗면 위에, 1줄에 둔 시계는 벽 위 허공에 떠 있었다 */
    wallTop() {
      if (this._wt == null) {
        const m = G.world.map, tx = Math.floor(this.x / TS); let r = Math.floor((this.y - 1) / TS);
        while (r > 0 && m && m.T(tx, r) !== T.WALL) r--;
        const floorY = (r + 1) * TS, h = this.img.height;
        this._wt = h > 26 ? floorY + 2 - h : Math.round(floorY - 18 - h / 2);
      }
      return this._wt;
    }
    // 조사할 수 있는 가구
    canUse() { return !!this.text; }
    get label() { return this.verb || '살펴본다'; }
    use() { const t = this.text; G.script.run(async (c) => { if (typeof t === 'function') await t(c, this); else await c.say(null, t, { style: 'sys' }); }); }
  }

  /* ───────── 실내 가구 자동 정렬 ───────── */
  function autoLayoutRoom(m) {
    if (!m || !m.indoor || !m.spawnList || !m.spawnList.length) return m;
    const list = m.spawnList;
    const dx = m.exit ? m.exit.x : Math.floor(m.w / 2);
    const dy = m.exit ? m.exit.y : m.h - 1;
    const inRoom = (tx, ty) => tx >= 1 && tx <= m.w - 2 && ty >= 2 && ty <= m.h - 2;
    const isDoor = (tx, ty) => (tx === dx && ty === dy) || (tx === dx && ty === dy - 1);
    const isSolid = (f) => !(f.o && (f.o.wall || f.o.solid === false));
    const occBy = (tx, ty, skip) => list.some((f) => f !== skip && isSolid(f) && f.tx === tx && f.ty === ty);
    const setOpt = (f) => { if (!f.o) f.o = {}; return f.o; };

    const findNearestFree = (tx0, ty0, skip) => {
      for (let r = 1; r <= Math.max(m.w, m.h); r++) {
        let best = null, bd = 1e9;
        for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
          if (Math.abs(ox) !== r && Math.abs(oy) !== r) continue;
          const nx = tx0 + ox, ny = ty0 + oy;
          if (!inRoom(nx, ny) || isDoor(nx, ny) || occBy(nx, ny, skip)) continue;
          const d = ox * ox + oy * oy + (oy > 0 ? 0.25 : 0);
          if (d < bd) { bd = d; best = [nx, ny]; }
        }
        if (best) return best;
      }
      return null;
    };

    // 1) 동일 타일 고체 가구 겹침 선제 해소
    const used = new Set();
    for (const f of list) {
      if (!isSolid(f)) continue;
      const k = f.tx + ',' + f.ty;
      if (!used.has(k)) { used.add(k); continue; }
      const alt = findNearestFree(f.tx, f.ty, f);
      if (alt) { f.tx = alt[0]; f.ty = alt[1]; used.add(alt[0] + ',' + alt[1]); }
    }

    // 2) 출구 문 (dx, dy) 및 (dx, dy - 1) 고체 가구 자동 이격
    for (const f of list) {
      if (!isSolid(f)) continue;
      if (!isDoor(f.tx, f.ty)) continue;
      const alt = findNearestFree(f.tx, f.ty, f);
      if (alt) { f.tx = alt[0]; f.ty = alt[1]; }
    }

    // 3) 의자 위치·방향 자동 정렬 (대각선 의자 → 식탁 옆줄 + 4방향 자동 부여)
    const tables = list.filter((f) => f.decor === 'table');
    const desks = list.filter((f) => f.decor === 'desk');
    for (const ch of list) {
      if (ch.decor !== 'chair' || (ch.o && ch.o.wall)) continue;
      const o = setOpt(ch);
      let placed = false;
      for (const t of tables) {
        if (ch.tx === t.tx - 1 && ch.ty === t.ty + 1) {
          if (inRoom(t.tx - 1, t.ty) && !isDoor(t.tx - 1, t.ty) && !occBy(t.tx - 1, t.ty, ch)) { ch.ty = t.ty; o.v = 'right'; }
          else o.v = 'up';
          placed = true; break;
        }
        if (ch.tx === t.tx + 2 && ch.ty === t.ty + 1) {
          if (inRoom(t.tx + 2, t.ty) && !isDoor(t.tx + 2, t.ty) && !occBy(t.tx + 2, t.ty, ch)) { ch.ty = t.ty; o.v = 'left'; }
          else o.v = 'up';
          placed = true; break;
        }
        if (ch.tx === t.tx - 1 && ch.ty === t.ty - 1) {
          if (inRoom(t.tx - 1, t.ty) && !isDoor(t.tx - 1, t.ty) && !occBy(t.tx - 1, t.ty, ch)) { ch.ty = t.ty; o.v = 'right'; }
          else o.v = 'down';
          placed = true; break;
        }
        if (ch.tx === t.tx + 2 && ch.ty === t.ty - 1) {
          if (inRoom(t.tx + 2, t.ty) && !isDoor(t.tx + 2, t.ty) && !occBy(t.tx + 2, t.ty, ch)) { ch.ty = t.ty; o.v = 'left'; }
          else o.v = 'down';
          placed = true; break;
        }
        if (ch.tx === t.tx - 1 && ch.ty === t.ty) { o.v = 'right'; placed = true; break; }
        if (ch.tx === t.tx + 2 && ch.ty === t.ty) { o.v = 'left'; placed = true; break; }
        if ((ch.tx === t.tx || ch.tx === t.tx + 1) && ch.ty === t.ty + 1) { o.v = 'up'; placed = true; break; }
        if ((ch.tx === t.tx || ch.tx === t.tx + 1) && ch.ty === t.ty - 1) { o.v = 'down'; placed = true; break; }
      }
      if (!placed) {
        for (const d of desks) {
          if (Math.abs(ch.tx - d.tx) <= 1 && ch.ty === d.ty + 1) { o.v = 'up'; placed = true; break; }
          if (Math.abs(ch.tx - d.tx) <= 1 && ch.ty === d.ty + 2) { o.v = 'up'; placed = true; break; }
          if (Math.abs(ch.tx - d.tx) <= 1 && ch.ty === d.ty - 1) { o.v = 'down'; placed = true; break; }
          if (ch.tx === d.tx - 1 && ch.ty === d.ty) { o.v = 'right'; placed = true; break; }
          if (ch.tx === d.tx + 2 && ch.ty === d.ty) { o.v = 'left'; placed = true; break; }
        }
      }
      if (!placed && !['up', 'down', 'left', 'right'].includes(o.v)) o.v = 'down';
    }

    // 4) 책장 방향 자동 정렬 (뒷벽 정면 / 왼쪽 벽 sideL / 오른쪽 벽 밀착 sideR / b_lib 중앙 양면 island)
    for (const sh of list) {
      if (sh.decor !== 'shelf') continue;
      const o = setOpt(sh);
      const keepContent = () => {
        if (o.v && o.v !== 'sideL' && o.v !== 'sideR' && o.v !== 'island') o.content = o.v;
      };
      if (sh.ty <= 2) continue;
      if (m.id === 'b_lib' && sh.ty === 6 && sh.tx > 1 && sh.tx < m.w - 2) {
        keepContent(); o.v = 'island'; o.dir = 'island';
      } else if (sh.tx <= 1 && sh.ty > 2) {
        keepContent(); o.v = 'sideL'; o.dir = 'sideL';
      } else if (sh.tx >= m.w - 3 && sh.ty > 2) {
        if (sh.tx < m.w - 2 && inRoom(m.w - 2, sh.ty) && !isDoor(m.w - 2, sh.ty) && !occBy(m.w - 2, sh.ty, sh)) {
          sh.tx = m.w - 2;
        }
        keepContent(); o.v = 'sideR'; o.dir = 'sideR';
      } else if (o.v !== 'sideL' && o.v !== 'sideR' && o.v !== 'island') {
        keepContent(); o.v = 'island'; o.dir = 'island';
      }
    }

    // 5) 이동 후 문 앞·겹침 최종 확인
    for (const f of list) {
      if (!isSolid(f)) continue;
      if (isDoor(f.tx, f.ty)) {
        const alt = findNearestFree(f.tx, f.ty, f);
        if (alt) { f.tx = alt[0]; f.ty = alt[1]; }
      }
    }
    return m;
  }

  /* ───────── 실내 지도 ───────── */
  /** 방 하나: w×h칸, 위 두 줄은 벽, 아래 가운데가 문. spec.furn: [[kind, tx, ty, opt]] */
  function room(spec) {
    const w = spec.w || 12, h = spec.h || 9;
    const m = new G.GameMap({ id: spec.id, name: spec.name || '', w, h, region: TL.REGIONS.indexOf(spec.region || 'green'), music: spec.music || 'calm', edge: T.VOID, indoor: true });
    m.palName = spec.region || 'green';
    const floor = spec.floor != null ? spec.floor : T.WOOD;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = m.i(x, y);
      if (y < 2 || x === 0 || x === w - 1 || y === h - 1) { m.ter[i] = T.WALL; continue; }
      m.ter[i] = floor;
    }
    if (spec.rug) { const [rx, ry, rw, rh] = spec.rug; for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) m.ter[m.i(x, y)] = T.RUG; }
    // 문 (아래 가운데)
    const dx = spec.doorX != null ? spec.doorX : Math.floor(w / 2);
    m.ter[m.i(dx, h - 1)] = floor;
    m.exit = { x: dx, y: h - 1 };
    if (spec.back) m.warps.push({ x: dx, y: h - 1, w: 1, h: 1, to: spec.back[0], tx: spec.back[1], ty: spec.back[2], dir: 'down', exit: true });
    m.entry = { x: dx * TS + 8, y: (h - 2) * TS + 12 };
    m.dark = spec.dark || 0;
    m.lights = [];
    m.spawnList = [];
    for (const f of spec.furn || []) m.spawnList.push({ decor: f[0], tx: f[1], ty: f[2], o: Object.assign({}, f[3] || {}) });
    autoLayoutRoom(m);
    m.ents0 = spec.ents || null;
    return m;
  }

  /* ───────── 지도 등록부 ───────── */
  const MAPS = {};
  const built = {};
  /** 지도 정의: build()는 GameMap을 돌려준다. ents(m)는 들어설 때마다 존재를 만든다 */
  function def(id, o) { if (MAPS[id] && !o.replace) console.warn('지도 id가 겹친다:', id); MAPS[id] = Object.assign({ id }, o); }
  function get(id) {
    if (built[id]) return built[id];
    let D = MAPS[id];
    // 실내 지도는 넓은 지도를 지을 때 함께 등록된다
    if (!D && MAPS.world && !built.world) { get('world'); D = MAPS[id]; }
    if (!D) throw new Error('없는 지도: ' + id);
    const m = D.build();
    m.id = id; m.def = D;
    if (D.keep !== false) built[id] = m;
    return m;
  }
  /** 지도에 들어설 때: 건물 · 가구 · 사람 · 적 · 소품을 만든다 */
  function populate(m) {
    const W = G.world, D = m.def || {};
    if (m.indoor && m.spawnList) autoLayoutRoom(m);
    for (const b of m.buildings || []) W.add(new Building(b));
    for (const f of m.spawnList || []) { const d = new Decor(Object.assign({ decor: f.decor, v: f.o.v, content: f.o.content, dir: f.o.dir, x: f.tx * TS + 8 + (f.o.dx || 0), y: f.ty * TS + 15 + (f.o.dy || 0), solid: f.o.solid !== false, text: f.o.text, verb: f.o.verb, wall: f.o.wall }, f.o.bw != null ? { bw: f.o.bw, bh: f.o.bh } : {})); if (f.o.wall) { d.solid = false; d.sortBias = -40; } W.add(d); }
    if (D.ents) D.ents(m, W);
    if (G.story && G.story.onPopulate) G.story.onPopulate(m, W);
  }
  function forget(id) { delete built[id]; }

  G.build = { STYLE, building, SPECIAL, Building, placeBuilding, decor, Decor, autoLayoutRoom, room, def, get, populate, forget, MAPS, built, poly, ramp: R, OUT };
})();
