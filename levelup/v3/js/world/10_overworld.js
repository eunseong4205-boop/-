/* 이리스 대륙: 320×240칸 하나로 이어진 넓은 땅.
   1) 지역 나누기(휘어진 보로노이) 2) 바다 · 구름바다 · 강 · 호수 3) 높이(화산 · 설산 · 고원 · 하늘섬) 4) 절벽
   5) 마을 자리 평탄화 6) 길: A*로 잇고 높이가 바뀌면 계단, 물이면 다리 7) 숲 · 풀 · 바위 · 지역 사물 8) 이야기 파일들의 갈고리(hooks)
   적은 가까운 칸 묶음에서만 나타났다 사라진다(spawn cells). 밤낮 · 날씨 · 지역 음악 · 가 본 곳 안개도 여기서. */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, TL = G.tiles, OB = G.objs, GN = G.gen, E = G.ent;
  const T = TL.T, O = OB.O, TS = TL.TS;
  // 대륙 크기: 옛 좌표(400×300)의 땅을 SC배로 넓힌다. 마을은 크기 그대로 통째로 옮기고(둘레 RIG칸까지 모양 유지),
  // 마을과 마을 사이 들판 · 숲 · 산이 늘어난다. 이야기 파일의 옛 좌표는 OW.P(x, y)로 새 좌표가 된다.
  const SC = 2.1;
  const WO = 400, HO = 300;
  const W = Math.round(WO * SC), H = Math.round(HO * SC);
  const W0 = 320, H0 = 240;
  const RG = (n) => TL.REGIONS.indexOf(n);
  const VX = 46, VY = 170;   // 화산

  const OW = {
    W, H, hooks: [], towns: {}, poi: {}, ready: false,
    NAMES: { green: '그린 — 새싹의 골짜기', mist: '안개 늪 — 가라앉은 것들의 물가', amber: '단풍 협곡 — 메아리가 사는 골짜기', red: '레드 — 불꽃과 쇠', blue: '블루 — 파도와 지혜', yellow: '옐로 — 황금과 모래', purple: '퍼플 — 해 질 녘의 숲', rainbow: '무지개 — 하늘섬', white: '화이트 — 눈과 기도', gray: '그레이 — 색을 잃은 땅', black: '블랙 — 영원한 밤', colorful: '알록달록 곶' },
    SHORT: { green: '그린', mist: '안개 늪', amber: '단풍 협곡', red: '레드', blue: '블루', yellow: '옐로', purple: '퍼플', rainbow: '무지개', white: '화이트', gray: '그레이', black: '블랙', colorful: '알록달록' },
    MUSIC: { green: 'field', mist: 'dread', amber: 'field', red: 'red', blue: 'blue', yellow: 'yellow', purple: 'forest', rainbow: 'rainbow', white: 'white', gray: 'gray', black: 'black', colorful: 'colorful' },
  };
  // 지역 중심 (칸)
  const SEEDS = [['green', 96, 182, 1], ['red', 42, 190, 1.05], ['blue', 172, 202, 1], ['yellow', 264, 150, 1.05], ['purple', 150, 120, 1], ['rainbow', 162, 30, 0.8], ['white', 66, 40, 1.05], ['gray', 30, 110, 0.95], ['black', 262, 54, 1], ['colorful', 298, 214, 0.75], ['mist', 358, 112, 1.0], ['amber', 150, 280, 0.8]];
  const BASEH = { mist: 0, amber: 1, green: 0, red: 0, blue: 0, yellow: 0, purple: 1, rainbow: 4, white: 2, gray: 0, black: 1, colorful: 0 };
  // 마을 자리 (칸): 이야기 파일이 건물을 채운다
  const TOWNS = {
    green: { x: 82, y: 170, w: 34, h: 24 }, red: { x: 36, y: 200, w: 30, h: 22 }, blue: { x: 160, y: 204, w: 36, h: 24 }, yellow: { x: 252, y: 142, w: 38, h: 26 },
    purple: { x: 124, y: 96, w: 32, h: 24 }, rainbow: { x: 150, y: 18, w: 34, h: 24 }, white: { x: 56, y: 28, w: 32, h: 22 }, gray: { x: 18, y: 100, w: 30, h: 22 },
    black: { x: 250, y: 44, w: 34, h: 24 }, colorful: { x: 284, y: 204, w: 28, h: 22 },
    mist: { x: 342, y: 100, w: 30, h: 22 }, amber: { x: 132, y: 262, w: 32, h: 22 },
  };
  // 옛 마을 자리 → 새 자리 (가운데를 SC배, 크기는 그대로)
  const TOWNS0 = {};
  for (const [n, t] of Object.entries(TOWNS)) {
    TOWNS0[n] = Object.assign({}, t);
    const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
    t.x = Math.round(t.x + cx * (SC - 1)); t.y = Math.round(t.y + cy * (SC - 1));
  }
  OW.towns = TOWNS; OW.towns0 = TOWNS0; OW.SC = SC;
  /* 옛 좌표 → 새 좌표. 마을 둘레(RIG칸)는 마을과 똑같이 옮기고, 멀리는 SC배, 그 사이는 부드럽게 */
  // 셰퍼드 보간: 마을 상자 안은 그 마을의 옮김 그대로, 멀어질수록 SC배(배경)에 가까워진다
  const QP = 3, RB = 22, WB = 1 / Math.pow(RB, QP);
  const TW = Object.entries(TOWNS0).map(([n, t]) => ({ x0: t.x, y0: t.y, x1: t.x + t.w, y1: t.y + t.h, dx: TOWNS[n].x - t.x, dy: TOWNS[n].y - t.y }));
  function disp(x, y) {
    let sw = WB, sx = (SC - 1) * x * WB, sy = (SC - 1) * y * WB;
    for (const t of TW) {
      const d = Math.max(t.x0 - x, x - t.x1, t.y0 - y, y - t.y1, 0);
      if (d === 0) return [t.dx, t.dy];
      const v = 1 / (d * d * d); sw += v; sx += v * t.dx; sy += v * t.dy;
    }
    return [sx / sw, sy / sw];
  }
  function fwd(x, y) { const [dx, dy] = disp(x, y); return [x + dx, y + dy]; }
  /** 새 좌표 → 옛 좌표 (뉴턴법) */
  function inv(X, Y) {
    let x = X / SC, y = Y / SC;
    for (let k = 0; k < 20; k++) {
      const [fx, fy] = fwd(x, y); const ex = X - fx, ey = Y - fy;
      if (ex * ex + ey * ey < 1e-4) break;
      const h = 0.05, [ax, ay] = fwd(x + h, y), [bx, by] = fwd(x, y + h);
      const a = (ax - fx) / h, c = (ay - fy) / h, b = (bx - fx) / h, d = (by - fy) / h, det = a * d - b * c;
      let sx, sy;
      if (Math.abs(det) > 1e-6) { sx = (d * ex - b * ey) / det; sy = (-c * ex + a * ey) / det; } else { sx = ex / SC; sy = ey / SC; }
      const L = Math.hypot(sx, sy); if (L > 6) { sx *= 6 / L; sy *= 6 / L; }
      x += sx; y += sy;
    }
    return [x, y];
  }
  /** 마을 기준 옮김: 그 마을과 똑같이 (마을 가까운 옛 좌표에) */
  OW.T = (n, x, y) => [x + TOWNS[n].x - TOWNS0[n].x, y + TOWNS[n].y - TOWNS0[n].y];
  OW.P = (x, y) => { const [X, Y] = fwd(x, y); return [Math.round(X), Math.round(Y)]; };
  OW.pt = (x, y) => { const [X, Y] = OW.P(x, y); return { x: X, y: Y }; };
  OW.PX = (x, y) => OW.P(x, y)[0]; OW.PY = (x, y) => OW.P(x, y)[1];
  OW.px = (x, y) => OW.P(x, y)[0] * TS + 8; OW.py = (x, y) => OW.P(x, y)[1] * TS + 12;   // 옛 칸 → 새 픽셀
  OW.inv = inv; OW.fwd = fwd;
  const VP = OW.P(VX, VY);

  /* ───────── 고속 노이즈 & 성긴 격자 보간 (840×630 빌드 고속화) ───────── */
  function fnoise2(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) * 2.3283064365386963e-10;
  }
  function fvnoise(x, y, s) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = fnoise2(ix, iy, s), b = fnoise2(ix + 1, iy, s);
    const c = fnoise2(ix, iy + 1, s), d = fnoise2(ix + 1, iy + 1, s);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function ffbm(x, y, seed, oct) {
    let v = 0, amp = 0.5, f = 1, tot = 0;
    for (let i = 0; i < oct; i++) {
      v += fvnoise(x * f, y * f, seed + i * 131) * amp;
      tot += amp; amp *= 0.5; f *= 2;
    }
    return v / tot;
  }
  // 저주파 fbm 필드를 성긴 격자(GS×GS)로 1회 샘플링 후 쌍선형 보간
  function fbmGridWorld(GS, scale, seed, oct) {
    const out = new Float32Array(W * H);
    const gw = Math.ceil((W - 1) / GS) + 1, gh = Math.ceil((H - 1) / GS) + 1;
    const gv = new Float32Array(gw * gh);
    const invS = 1 / scale;
    for (let gy = 0; gy < gh; gy++) {
      const sy = Math.min(H - 1, gy * GS) * invS;
      for (let gx = 0; gx < gw; gx++) {
        gv[gy * gw + gx] = ffbm(Math.min(W - 1, gx * GS) * invS, sy, seed, oct);
      }
    }
    for (let gy = 0; gy < gh - 1; gy++) {
      const y0 = gy * GS, y1 = Math.min(H - 1, (gy + 1) * GS), dy = y1 - y0 || 1;
      for (let gx = 0; gx < gw - 1; gx++) {
        const x0 = gx * GS, x1 = Math.min(W - 1, (gx + 1) * GS), dx = x1 - x0 || 1;
        const i00 = gy * gw + gx, v00 = gv[i00], v10 = gv[i00 + 1], v01 = gv[i00 + gw], v11 = gv[i00 + gw + 1];
        for (let y = y0; y <= y1; y++) {
          const ty = (y - y0) / dy, row = y * W;
          const lv = v00 + (v01 - v00) * ty, rv = v10 + (v11 - v10) * ty;
          for (let x = x0; x <= x1; x++) out[row + x] = lv + (rv - lv) * ((x - x0) / dx);
        }
      }
    }
    return out;
  }
  // OX/OY 좌표 기준 저주파 fbm 필드 (성긴 격자 샘플링 후 쌍선형 보간)
  function fbmGridOld(OX, OY, GS, scale, seed, oct) {
    const out = new Float32Array(W * H);
    const gw = Math.ceil((W - 1) / GS) + 1, gh = Math.ceil((H - 1) / GS) + 1;
    const gv = new Float32Array(gw * gh);
    const invS = 1 / scale;
    for (let gy = 0; gy < gh; gy++) {
      const sy = Math.min(H - 1, gy * GS), row = sy * W;
      for (let gx = 0; gx < gw; gx++) {
        const sx = Math.min(W - 1, gx * GS), idx = row + sx;
        gv[gy * gw + gx] = ffbm(OX[idx] * invS, OY[idx] * invS, seed, oct);
      }
    }
    for (let gy = 0; gy < gh - 1; gy++) {
      const y0 = gy * GS, y1 = Math.min(H - 1, (gy + 1) * GS), dy = y1 - y0 || 1;
      for (let gx = 0; gx < gw - 1; gx++) {
        const x0 = gx * GS, x1 = Math.min(W - 1, (gx + 1) * GS), dx = x1 - x0 || 1;
        const i00 = gy * gw + gx, v00 = gv[i00], v10 = gv[i00 + 1], v01 = gv[i00 + gw], v11 = gv[i00 + gw + 1];
        for (let y = y0; y <= y1; y++) {
          const ty = (y - y0) / dy, row = y * W;
          const lv = v00 + (v01 - v00) * ty, rv = v10 + (v11 - v10) * ty;
          for (let x = x0; x <= x1; x++) out[row + x] = lv + (rv - lv) * ((x - x0) / dx);
        }
      }
    }
    return out;
  }

  /** 점과 선분 사이 거리 */
  function segD(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, t = U.clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy), 0, 1); return Math.hypot(px - ax - vx * t, py - ay - vy * t); }
  function regionAt(x, y) {
    const wx = x + (ffbm(x / 38, y / 38, 11, 3) - 0.5) * 46, wy = y + (ffbm(x / 38, y / 38, 23, 3) - 0.5) * 46;
    let best = 0, bd = 1e9;
    for (let i = 0; i < SEEDS.length; i++) {
      const s = SEEDS[i];
      const dx = wx - s[1], dy = wy - s[2];
      const d = Math.sqrt(dx * dx + dy * dy) / s[3];
      if (d < bd) { bd = d; best = i; }
    }
    return SEEDS[best][0];
  }

  /* ───────── 짓기 ───────── */
  function build() {
    const m = new G.GameMap({ id: 'world', name: '이리스 대륙', w: W, h: H, region: 0, edge: T.DEEP });
    m.outdoor = true; m.minimap = true; m.miniScale = 1; m.overworld = true;
    const reg = m.reg, ter = m.ter, hgt = m.hgt;
    const N = W * H;
    const regName = new Array(N);
  // 새 칸마다 옛 좌표: 8×8 성긴 격자(106×80)에서만 정밀 inv를 계산하고 나머지는 쌍선형 보간 (빌드 고속화)
    const OX = new Float32Array(N), OY = new Float32Array(N);
    const GS = 8;
    const gw = Math.ceil((W - 1) / GS) + 1, gh = Math.ceil((H - 1) / GS) + 1;
    const GX = new Float32Array(gw * gh), GY = new Float32Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) {
      const sy = Math.min(H - 1, gy * GS);
      for (let gx = 0; gx < gw; gx++) {
        const sx = Math.min(W - 1, gx * GS);
        const [ox, oy] = inv(sx, sy);
        const gi = gy * gw + gx;
        GX[gi] = ox; GY[gi] = oy;
      }
    }
    for (let gy = 0; gy < gh - 1; gy++) {
      const y0 = gy * GS, y1 = Math.min(H - 1, (gy + 1) * GS), dy = y1 - y0 || 1;
      for (let gx = 0; gx < gw - 1; gx++) {
        const x0 = gx * GS, x1 = Math.min(W - 1, (gx + 1) * GS), dx = x1 - x0 || 1;
        const i00 = gy * gw + gx, i10 = i00 + 1, i01 = i00 + gw, i11 = i01 + 1;
        const ax00 = GX[i00], ax10 = GX[i10], ax01 = GX[i01], ax11 = GX[i11];
        const ay00 = GY[i00], ay10 = GY[i10], ay01 = GY[i01], ay11 = GY[i11];
        for (let y = y0; y <= y1; y++) {
          const ty = (y - y0) / dy, row = y * W;
          const lox = ax00 + (ax01 - ax00) * ty, rox = ax10 + (ax11 - ax10) * ty;
          const loy = ay00 + (ay01 - ay00) * ty, roy = ay10 + (ay11 - ay10) * ty;
          for (let x = x0; x <= x1; x++) {
            const tx = (x - x0) / dx;
            OX[row + x] = lox + (rox - lox) * tx;
            OY[row + x] = loy + (roy - loy) * tx;
          }
        }
      }
    }
    OW.OX = OX; OW.OY = OY;
    // 1) 지역 (저주파 보로노이 왜곡 노이즈는 4×4 성긴 격자로 고속 계산)
    const warpX = fbmGridOld(OX, OY, 4, 38, 11, 3);
    const warpY = fbmGridOld(OX, OY, 4, 38, 23, 3);
    const regIdxBySeed = SEEDS.map(([n]) => RG(n));
    for (let i = 0; i < N; i++) {
      const wx = OX[i] + (warpX[i] - 0.5) * 46, wy = OY[i] + (warpY[i] - 0.5) * 46;
      let best = 0, bd = 1e9;
      for (let s = 0; s < SEEDS.length; s++) {
        const sd = SEEDS[s], dx = wx - sd[1], dy = wy - sd[2];
        const d = (dx * dx + dy * dy) / (sd[3] * sd[3]);
        if (d < bd) { bd = d; best = s; }
      }
      regName[i] = SEEDS[best][0];
      reg[i] = regIdxBySeed[best];
    }
    const RN = (x, y) => regName[U.clamp(y, 0, H - 1) * W + U.clamp(x, 0, W - 1)];
    TL.regionFields(m, 5);          // 지역 경계에서 빛깔을 섞을 흐린 장
    // 2) 바다 · 땅
    const sea = new Uint8Array(N);
    const T0 = Object.values(TOWNS0);
    const seaN = fbmGridOld(OX, OY, 4, 22, 31, 3);
    const seaBig = fbmGridOld(OX, OY, 4, 48, 37, 2);
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      const i = Y * W + X, x = OX[i], y = OY[i];
      const n = seaN[i], big = seaBig[i];
      const oldLand = x < W0 && y < H0;
      let edge = oldLand ? Math.min(x, W0 - 1 - x, y * 1.2, (H0 - 1 - y) * 0.9) : -99;
      let coast = 2 + n * 12 + Math.max(0, big - 0.42) * 70;
      // 마을 근처는 땅으로 남긴다
      let nearTown = 99;
      for (let k = 0; k < T0.length; k++) {
        const t = T0[k];
        const d = Math.max(t.x - x, x - (t.x + t.w), t.y - y, y - (t.y + t.h));
        if (d < nearTown) nearTown = d;
      }
      if (nearTown < 8) coast = Math.min(coast, 3 + Math.max(0, nearTown) * 1.5);
      if (Math.hypot(x - VX, y - VY) < 26) coast = Math.min(coast, 3);
      // 남쪽 해안은 들쭉날쭉, 블루 항구에 만
      if (Math.hypot(x - 178, y - 236) < 14 + n * 6) coast += 20;
      if (Math.hypot(x - 120, y - 240) < 10 + n * 4) coast += 12;
      // 알록달록 곶: 동남쪽 끝은 바다에 둘러싸인 곶
      if (x > 276 && y > 180) coast = Math.max(coast, 6 + n * 8 + (y > 226 ? 6 : 0));
      if (x > 300 && y > 150 && y < 188) coast += 14;
      // 무지개(하늘섬): 둘레가 구름바다
      if (regName[i] === 'rainbow') { const d = Math.hypot(x - 164, y - 32); if (d > 26 + n * 10) sea[i] = 2; }
      if (edge < coast) sea[i] = sea[i] || 1;
      // 새 땅: 동쪽 안개 늪(섬 같은 큰 땅) · 남쪽 단풍 협곡, 좁은 목(지협)으로 옛 땅과 잇는다
      if (x > 280 || y > 202 || !oldLand) {
        const nb = (fvnoise(x * 0.1111111, y * 0.1111111, 131) - 0.5) * 0.28 + (fvnoise(x * 0.3333333, y * 0.3333333, 133) - 0.5) * 0.08;
        const mistD = Math.hypot((x - 360) * 0.025, (y - 114) / 78) + nb;
        const amberD = Math.hypot((x - 152) / 108, (y - 274) / 24) + nb;
        const neckM = x > 282 && x < 338 && y > 96 && y < 120 && segD(x, y, 290, 104, 330, 110) < 5 + nb * 8;
        const neckA = x > 130 && x < 156 && y > 200 && y < 264 && segD(x, y, 140, 208, 146, 256) < 4.5 + nb * 8;
        const neckA2 = x > 46 && x < 78 && y > 208 && y < 270 && segD(x, y, 54, 216, 70, 262) < 4 + nb * 6;
        if (mistD < 1 || amberD < 1 || neckM || neckA || neckA2) { if (sea[i] === 1) sea[i] = 0; if (!oldLand || neckM || neckA || neckA2) sea[i] = sea[i] === 2 ? 2 : 0; }
        else if (!oldLand) sea[i] = 1;
      }
      if (X < 2 || Y < 2 || X > W - 3 || Y > H - 3) sea[i] = 1;
    }
    for (let i = 0; i < N; i++) { ter[i] = sea[i] === 1 ? T.DEEP : sea[i] === 2 ? T.CLOUD : T.GRASS; }
    // 3) 높이
    const hgtF = fbmGridOld(OX, OY, 4, 18, 41, 3);
    const hgtF2 = fbmGridOld(OX, OY, 4, 9, 43, 2);
    const amberRidge = fbmGridOld(OX, OY, 4, 26, 141, 3);
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      const i = Y * W + X; if (sea[i]) { hgt[i] = 0; continue; }
      const x = OX[i], y = OY[i];
      const n = regName[i];
      let h = BASEH[n];
      const f = hgtF[i], f2 = hgtF2[i];
      switch (n) {
        case 'green': if (f > 0.64) h = 1; break;
        case 'red': { const d = Math.hypot(x - VX, y - VY); h = U.clamp(Math.floor(4.4 - d / 7), 0, 4); if (h === 0 && f > 0.66) h = 1; break; }
        case 'blue': if (f > 0.68 && y < 214) h = 1; break;
        case 'yellow': if (f > 0.66) h = 1; if (f > 0.74) h = 2; break;
        case 'purple': if (f > 0.6) h = 2; if (f < 0.3) h = 0; break;
        case 'white': h = 2 + (f > 0.55 ? 1 : 0) + (f > 0.68 && f2 > 0.5 ? 1 : 0); break;
        case 'gray': if (f > 0.64) h = 1; break;
        case 'black': if (f > 0.66) h = 2; break;
        case 'colorful': if (f > 0.7) h = 1; break;
        case 'mist': h = f > 0.72 ? 1 : 0; break;
        case 'amber': { const ridge = Math.abs(amberRidge[i] - 0.5); h = ridge < 0.05 ? 0 : f > 0.62 ? 3 : f > 0.5 ? 2 : 1; break; }   // 협곡: 등성이 사이로 깊은 골
        default: break;
      }
      hgt[i] = h;
    }
    // 작은 섬 같은 높이 덩어리 지우기 (다수결 두 번 — 고정 배열 재사용으로 고속화)
    const cnt = new Int32Array(8);
    const nhBuf = new Uint8Array(N);
    for (let pass = 0; pass < 2; pass++) {
      nhBuf.set(hgt);
      for (let y = 1; y < H - 1; y++) {
        const row = y * W;
        for (let x = 1; x < W - 1; x++) {
          const i = row + x; if (sea[i]) continue;
          cnt[0] = cnt[1] = cnt[2] = cnt[3] = cnt[4] = cnt[5] = cnt[6] = cnt[7] = 0;
          let bestH = hgt[i], bc = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const ri = i + dy * W;
            for (let dx = -1; dx <= 1; dx++) {
              const hh = hgt[ri + dx];
              const c = ++cnt[hh];
              if (c > bc) { bc = c; bestH = hh; }
            }
          }
          if (bc >= 5) nhBuf[i] = bestH;
        }
      }
      hgt.set(nhBuf);
    }
    // 절벽 면이 한 줄짜리 섬이 되지 않게: 높은 칸 아래 면이 들어갈 자리가 없으면 깎는다
    for (let y = 1; y < H - 4; y++) for (let x = 0; x < W; x++) { const i = y * W + x; const d = hgt[i] - hgt[i + W]; if (d > 0 && sea[i + W]) hgt[i] = hgt[i + W]; }
    // 4) 강 · 호수
    const river = (pts0, wd, seed) => {
      const pts = pts0.map(([x, y]) => fwd(x, y));
      for (let k = 1; k < pts.length; k++) {
        const [x0, y0] = pts[k - 1], [x1, y1] = pts[k];
        const n = Math.ceil(U.dist(x0, y0, x1, y1));
        for (let s = 0; s <= n; s++) {
          const t = s / n;
          const x = U.lerp(x0, x1, t) + (U.vnoise(s / 8, k, seed) - 0.5) * 6, y = U.lerp(y0, y1, t) + (U.vnoise(s / 8, k + 9, seed) - 0.5) * 6;
          for (let dy = -wd; dy <= wd; dy++) for (let dx = -wd; dx <= wd; dx++) {
            const xx = Math.round(x + dx), yy = Math.round(y + dy);
            if (!m.inb(xx, yy)) continue;
            const d = Math.hypot(dx, dy);
            if (d > wd + 0.3) continue;
            const i = yy * W + xx; if (sea[i]) continue;
            ter[i] = d < wd - 0.8 ? T.DEEP : T.WATER; sea[i] = 3;
          }
        }
      }
    };
    river([[70, 62], [74, 90], [66, 120], [72, 150], [74, 168], [80, 200], [118, 236]], 1.6, 51);  // 설산 → 그린 → 남쪽 바다
    river([[164, 56], [154, 80], [146, 104], [139, 112]], 1.2, 53);                                 // 무지개 폭포 → 거울 호수
    river([[226, 70], [232, 100], [222, 132], [210, 160], [206, 196], [196, 236]], 1.6, 57);       // 블랙 → 옐로와 블루 사이
    const lake = (cx0, cy0, rx, ry, seed) => {
      const [cx, cy] = OW.P(cx0, cy0); for (let y = cy - ry - 3; y <= cy + ry + 3; y++) for (let x = cx - rx - 3; x <= cx + rx + 3; x++) { if (!m.inb(x, y)) continue; const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (U.vnoise(x / 3, y / 3, seed) - 0.5) * 0.4; if (d < 1) { const i = y * W + x; ter[i] = d < 0.6 ? T.DEEP : T.WATER; sea[i] = 3; } } };
    lake(138, 112, 7, 5, 61);    // 거울 호수 (퍼플)
    lake(104, 196, 3, 2, 63);    // 그린 연못
    lake(274, 132, 3, 2, 65);    // 사막 오아시스
    lake(82, 22, 5, 3, 67);      // 얼어붙은 호수 (화이트)
    river([[360, 40], [352, 70], [366, 96], [376, 140], [370, 176], [384, 196]], 1.4, 135);   // 안개 늪을 가르는 검은 물줄기
    lake(370, 150, 6, 4, 137);   // 가라앉은 사원 호수
    lake(336, 60, 4, 3, 139);    // 안개 웅덩이
    river([[96, 262], [112, 276], [126, 292]], 1.1, 143);                    // 협곡 개울
    // 물가 높이: 물은 주변 낮은 쪽 높이로
    for (let i = 0; i < N; i++) if (sea[i] === 3) { const x = i % W, y = (i / W) | 0; let mn = 9; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = (y + dy) * W + x + dx; if (j >= 0 && j < N && !sea[j]) mn = Math.min(mn, hgt[j]); } hgt[i] = mn === 9 ? 0 : mn; }
    // 강 폭 전체를 같은 높이로: 이웃한 물 칸 중 낮은 쪽을 몇 번 옮긴다 (강 한가운데 절벽 조각이 생기지 않게)
    for (let pass = 0; pass < 4; pass++) {
      const nh = hgt.slice();
      for (let i = W; i < N - W; i++) if (sea[i] === 3) for (const j of [i - 1, i + 1, i - W, i + W]) if (sea[j] === 3 && hgt[j] < nh[i]) nh[i] = hgt[j];
      hgt.set(nh);
    }
    // 5) 마을 자리: 평평하게, 사물 없이
    for (const [n, t] of Object.entries(TOWNS)) {
      const th = BASEH[n] + (n === 'white' ? 0 : 0);
      const mg = n === 'amber' ? 13 : 2;   // 협곡 마을은 둘레를 넓게 고른다 (바깥 동네가 들어설 자리)
      for (let y = t.y - mg; y < t.y + t.h + mg; y++) for (let x = t.x - mg; x < t.x + t.w + mg; x++) {
        if (!m.inb(x, y)) continue; const i = y * W + x;
        if (sea[i] === 1 || sea[i] === 2) continue;
        hgt[i] = th; if (sea[i] === 3) { ter[i] = T.WATER; } else ter[i] = T.GRASS;
      }
    }
    // 화산 분화구 · 설산 꼭대기
    for (let y = VP[1] - 16; y < VP[1] + 16; y++) for (let x = VP[0] - 16; x < VP[0] + 16; x++) { if (!m.inb(x, y)) continue; const d = U.dist(x, y, VP[0], VP[1]) + (U.vnoise(x / 2, y / 2, 71) - 0.5) * 2; if (d < 3.4 * SC && hgt[y * W + x] === 4) ter[y * W + x] = T.LAVA; }
    // 6) 지형 무늬: 지역마다 여러 바닥 (성긴 격자 노이즈 재사용으로 고속화)
    const terF = fbmGridWorld(4, 12, 81, 3);
    const terF2 = fbmGridWorld(4, 6, 83, 2);
    const forestField = fbmGridWorld(4, 10, 101, 3);
    const meadField = fbmGridWorld(4, 14, 85, 3);
    const rockField = fbmGridWorld(4, 9, 87, 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (sea[i] || ter[i] === T.LAVA) continue;
      const n = regName[i], hh = hgt[i];
      const f = terF[i], f2 = terF2[i];
      const forest = forestField[i], mead = meadField[i], rock = rockField[i];
      let t = T.GRASS;
      switch (n) {
        case 'green': t = forest > 0.6 ? T.LEAVES : mead > 0.64 ? T.MEADOW : f2 > 0.72 ? T.DIRT : rock > 0.76 ? T.GRAVEL : T.GRASS; break;
        case 'red':
          if (hh >= 2) t = f2 > 0.45 ? T.ASH : rock > 0.5 ? T.ROCKY : T.GRAVEL;
          else if (hh === 1) t = rock > 0.6 ? T.GRAVEL : f > 0.55 ? T.DIRT : T.DRY;
          else t = forest > 0.62 ? T.LEAVES : f > 0.58 ? T.DIRT : mead > 0.6 ? T.DRY : T.GRASS;
          break;
        case 'blue': t = forest > 0.62 ? T.LEAVES : mead > 0.65 ? T.MEADOW : f2 > 0.76 ? T.DIRT : T.GRASS; break;
        case 'yellow':
          if (f > 0.72 && hh === 0) t = T.GRASS;
          else if (f > 0.64 && hh === 0) t = T.DRY;
          else if (rock > 0.68) t = T.CRACKED;
          else if (hh >= 1 && f2 > 0.58) t = T.ROCKY;
          else t = T.SAND;
          break;
        case 'purple': t = forest > 0.5 ? (f2 > 0.62 ? T.LEAVES : T.MOSS) : mead > 0.66 ? T.MEADOW : f2 > 0.74 ? T.DIRT : T.GRASS; break;
        case 'rainbow': t = f2 > 0.76 ? T.CLOUD : mead > 0.7 ? T.MEADOW : mead > 0.55 ? T.PETALS : T.GRASS; break;
        case 'white': t = hh >= 2 ? (rock > 0.74 ? T.ROCKY : T.SNOW) : f > 0.5 ? T.SNOW : rock > 0.7 ? T.GRAVEL : T.GRASS; break;
        case 'gray': t = f > 0.42 ? (rock > 0.66 ? T.CRACKED : T.ASH) : f2 > 0.76 ? T.GRAVEL : T.DIRT; break;
        case 'black': t = forest > 0.62 ? T.MOSS : rock > 0.74 ? T.GRAVEL : T.DARK; break;
        case 'colorful': t = forest > 0.64 ? T.LEAVES : mead > 0.58 ? T.MEADOW : f2 > 0.76 ? T.DIRT : T.GRASS; break;
        case 'mist': t = f2 > 0.7 ? T.SWAMP : forest > 0.56 ? T.MOSS : mead > 0.62 ? T.MUD : rock > 0.78 ? T.GRAVEL : T.GRASS; break;
        case 'amber': t = hh >= 2 ? (rock > 0.55 ? T.ROCKY : f2 > 0.6 ? T.CRACKED : T.DRY) : forest > 0.5 ? T.LEAVES : mead > 0.66 ? T.MEADOW : f2 > 0.74 ? T.DIRT : T.GRASS; break;
        default: break;
      }
      ter[i] = t;
    }
    // 강 · 호숫가 진흙 (같은 높이, 잡음으로 드문드문)
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      const i = y * W + x; if (sea[i]) continue;
      const n = regName[i]; if (!['green', 'blue', 'purple', 'colorful', 'mist', 'amber'].includes(n)) continue;
      let nearR = false; for (let dy = -2; dy <= 2 && !nearR; dy++) for (let dx = -2; dx <= 2; dx++) { const j = i + dy * W + dx; if (sea[j] === 3 && hgt[j] === hgt[i]) { nearR = true; break; } }
      if (nearR && ffbm(x / 5, y / 5, 89, 2) > 0.56) ter[i] = T.MUD;
    }
    // 바다 옆 모래사장
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (sea[i] || hgt[i] > 0) continue;
      let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { const j = i + dy * W + dx; if (sea[j] === 1) { near = true; break; } }
      if (near && regName[i] !== 'white' && regName[i] !== 'black' && regName[i] !== 'gray') ter[i] = T.SAND;
      else if (near && regName[i] === 'gray') ter[i] = T.ASH;
    }
    // 무지개섬 구름 계단: 구름바다 칸은 못 지나간다 (구름은 CLOUD, 섬 위 구름 무늬는 GRASS로 되돌림)
    for (let i = 0; i < N; i++) if (sea[i] !== 2 && ter[i] === T.CLOUD) ter[i] = T.GRASS;
    // 7) 절벽
    GN.cliffs(m);
    OW.sea = sea; OW.regName = regName;
    // 8) 길
    roads(m, sea);
    // 9) 마을 바닥
    for (const [n, t] of Object.entries(TOWNS)) paveTown(m, n, t);
    // 9.5) 마을 사이사이 지형 디테일 (고속 성긴 스탬핑: 개울·징검다리·꽃밭·이끼바위·조수웅덩이·용암균열·오아시스·얼음아치·단풍쉼터·폐허석주)
    sculptInterTownTerrain(m, sea, regName);
    // 10) 사물 (forestField 재사용)
    decorate(m, sea, regName, forestField);
    // 11) 이야기 갈고리: 건물 · 던전 입구 · 탑 · 이정표 · 숨은 것
    for (const h of OW.hooks) { try { h(m, OW); } catch (e) { console.error('[world hook]', e); } }
    GN.cliffs(m);
    m.markers = [];
    OW.ready = true;
    return m;
  }

  /* ───────── 길: A* (높이는 남북으로만 오르내린다) ───────── */
  const LINKS = [
    ['green', 'red'], ['green', 'blue'], ['green', 'purple'], ['blue', 'colorful'], ['blue', 'yellow'], ['yellow', 'black'], ['purple', 'yellow'], ['purple', 'white'],
    ['gray', 'red'], ['gray', 'white'], ['gray', 'purple'], ['black', 'white'], ['purple', 'rainbow'], ['yellow', 'colorful'],
    ['yellow', 'mist'], ['black', 'mist'], ['green', 'amber'], ['blue', 'amber'],
  ];
  function townCenter(n) { const t = TOWNS[n]; return [t.x + (t.w >> 1), t.y + (t.h >> 1)]; }
  function roads(m, sea) {
    OW.roadTiles = new Uint8Array(W * H);
    OW.stairsAt = [];
    OW.roadPaths = [];
    // A* 버퍼 1회 할당 후 LINKS 전체에서 재사용 (GC 최소화 · 840×630 고속화)
    const N = W * H;
    const buf = {
      g: new Float32Array(N).fill(1e9),
      came: new Int32Array(N).fill(-1),
      closed: new Uint8Array(N),
      touched: new Int32Array(N),
      heapI: new Int32Array(N),
      heapF: new Float32Array(N),
    };
    for (const [a, b] of LINKS) {
      const p = astar(m, sea, townCenter(a), townCenter(b), buf);
      if (!p) { console.warn('길 없음', a, b); continue; }
      carve(m, sea, p, a, b);
    }
  }
  /* A*: 여덟 방향. 대각선은 평평한 곳에서만, 높이는 남북으로만 오르내린다(계단).
     절벽 가장자리 · 물은 비싸게, 이미 난 길은 싸게 */
  function astar(m, sea, [sx, sy], [gx, gy], buf) {
    const N = W * H;
    const g = buf.g, came = buf.came, closed = buf.closed, touched = buf.touched;
    const heapI = buf.heapI, heapF = buf.heapF;
    let tn = 0, hn = 0;
    const touch = (j) => { if (g[j] === 1e9 && !closed[j]) touched[tn++] = j; };
    const push = (i, f) => {
      if (hn >= N) return;
      let k = hn++;
      heapI[k] = i; heapF[k] = f;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (heapF[p] <= heapF[k]) break;
        const ti = heapI[p], tf = heapF[p];
        heapI[p] = heapI[k]; heapF[p] = heapF[k];
        heapI[k] = ti; heapF[k] = tf;
        k = p;
      }
    };
    const pop = () => {
      const top = heapI[0];
      hn--;
      if (hn > 0) {
        heapI[0] = heapI[hn]; heapF[0] = heapF[hn];
        let k = 0;
        for (;;) {
          const l = k * 2 + 1, r = l + 1;
          let s = k;
          if (l < hn && heapF[l] < heapF[s]) s = l;
          if (r < hn && heapF[r] < heapF[s]) s = r;
          if (s === k) break;
          const ti = heapI[s], tf = heapF[s];
          heapI[s] = heapI[k]; heapF[s] = heapF[k];
          heapI[k] = ti; heapF[k] = tf;
          k = s;
        }
      }
      return top;
    };
    const si = sy * W + sx, gi = gy * W + gx;
    touched[tn++] = si; g[si] = 0; push(si, 0);
    const hg = m.hgt, tr = m.ter, rt = OW.roadTiles;
    const bad = (j) => sea[j] === 1 || sea[j] === 2 || tr[j] === T.LAVA;
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    let steps = 0;
    const MAX_STEPS = 220000;
    while (hn > 0 && steps < MAX_STEPS) {
      const i = pop();
      if (i === gi) break;
      if (closed[i]) continue;
      closed[i] = 1; steps++;
      const x = i % W, y = (i / W) | 0;
      const hi = hg[i], ti = tr[i], giVal = g[i];
      for (let d = 0; d < 8; d++) {
        const dx = DIRS[d][0], dy = DIRS[d][1];
        const nx = x + dx, ny = y + dy;
        if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1) continue;
        const j = ny * W + nx;
        if (closed[j] || bad(j)) continue;
        const tj = tr[j];
        let c = 1;
        if (dx && dy) {
          const a = y * W + nx, b = ny * W + x;
          if (bad(a) || bad(b) || tj === T.CLIFF || ti === T.CLIFF || tr[a] === T.CLIFF || tr[b] === T.CLIFF) continue;
          const ta = tr[a], tb = tr[b];
          if (ti === T.WATER || ti === T.DEEP || tj === T.WATER || tj === T.DEEP || ta === T.WATER || ta === T.DEEP || tb === T.WATER || tb === T.DEEP) continue;
          if (hg[j] !== hi || hg[a] !== hi || hg[b] !== hi) continue;
          c = 1.414;
        } else if (tj === T.CLIFF || ti === T.CLIFF || hg[j] !== hi) { if (dx !== 0) continue; c += 7; }
        if (tj === T.DEEP) c += 6; else if (tj === T.WATER) c += 2;
        if (tj !== T.CLIFF && (tr[j - 1] === T.CLIFF || tr[j + 1] === T.CLIFF || tr[j + W] === T.CLIFF)) c += 0.9;
        c += U.noise2(nx, ny, 91) * 0.35;
        if (rt[j]) c *= 0.55;
        const ng = giVal + c;
        if (ng < g[j]) {
          touch(j);
          g[j] = ng; came[j] = i;
          const ax = nx > gx ? nx - gx : gx - nx, ay = ny > gy ? ny - gy : gy - ny;
          push(j, ng + (ax > ay ? ax + 0.414 * ay : ay + 0.414 * ax) * 1.05);
        }
      }
    }
    let path = null;
    if (came[gi] >= 0) {
      path = [];
      let k = gi;
      while (k >= 0) { path.push(k); k = came[k]; }
      path.reverse();
    }
    // 사용한 칸만 초기화
    for (let u = 0; u < tn; u++) { const j = touched[u]; g[j] = 1e9; came[j] = -1; closed[j] = 0; }
    return path;
  }
  /** 두 점 사이 곧은 선이 한 높이의 평지로만 지나가나 (물은 짧게만) */
  function los(m, sea, ax, ay, bx, by, h) {
    const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 3) + 1;
    let wet = 0;
    for (let s = 0; s <= n; s++) {
      const t = s / n, fx = ax + (bx - ax) * t, fy = ay + (by - ay) * t;
      for (const [ox, oy] of [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) {
        const x = Math.round(fx + ox), y = Math.round(fy + oy); if (!m.inb(x, y)) return false;
        const j = y * W + x, tt = m.ter[j];
        if (sea[j] === 1 || sea[j] === 2 || tt === T.LAVA || tt === T.CLIFF || tt === T.STAIRS || m.hgt[j] !== h) return false;
      }
      const j = Math.round(fy) * W + Math.round(fx);
      if (m.ter[j] === T.WATER || m.ter[j] === T.DEEP) { wet++; if (wet > 18) return false; }
    }
    return true;
  }
  function roadKind(x, y, n) {
    // 마을 가까이는 돌길, 멀어지면 지역의 흙길
    let near = 99;
    for (const t of Object.values(TOWNS)) near = Math.min(near, Math.max(t.x - x, x - (t.x + t.w), t.y - y, y - (t.y + t.h)));
    if (near < 9) return n === 'yellow' ? T.ROAD : n === 'mist' ? T.PLANK : T.COBBLE;
    return { yellow: T.ROAD, white: T.ROAD, black: T.COBBLE, gray: T.GRAVEL, red: T.DIRT }[n] || T.DIRT;
  }
  function carve(m, sea, path, a, b) {
    const tr = m.ter, hg = m.hgt;
    const pt = path.map((i) => [i % W, (i / W) | 0]);
    // 1) 오르내림(계단) 칸은 그대로, 평지 구간은 곧은 선으로 줄이고(끈 당기기) 모서리를 둥글린다(차이킨)
    const segs = []; let cur = [pt[0]];
    for (let k = 1; k < pt.length; k++) {
      const [x0, y0] = pt[k - 1], [x1, y1] = pt[k];
      const step = hg[y1 * W + x1] !== hg[y0 * W + x0] || tr[y1 * W + x1] === T.CLIFF || tr[y0 * W + x0] === T.CLIFF;
      if (step) { if (cur.length > 1) segs.push({ flat: true, pts: cur }); segs.push({ flat: false, pts: [pt[k - 1], pt[k]] }); cur = [pt[k]]; }
      else cur.push(pt[k]);
    }
    if (cur.length > 1) segs.push({ flat: true, pts: cur });
    const paint = (x, y, h, core) => {
      if (!m.inb(x, y)) return;
      const j = y * W + x, tt = tr[j];
      if (hg[j] !== h || tt === T.CLIFF || tt === T.STAIRS || tt === T.LAVA || sea[j] === 1 || sea[j] === 2) return;
      if (tt === T.DEEP || tt === T.WATER) { if (!core) return; tr[j] = T.BRIDGE; }
      else if (tt !== T.BRIDGE) tr[j] = roadKind(x, y, OW.regName[j]);
      m.obj[j] = 0; OW.roadTiles[j] = 1;
    };
    for (const sg of segs) {
      if (!sg.flat) {
        // 계단: 절벽 칸 → 계단 (두 칸 폭)
        for (const [x, y] of sg.pts) for (const xx of [x, x + 1]) {
          const j = y * W + xx; if (!m.inb(xx, y)) continue;
          if (tr[j] === T.CLIFF) { tr[j] = T.STAIRS; m.obj[j] = 0; OW.stairsAt.push([xx, y]); OW.roadTiles[j] = 1; }
          else if (tr[j] !== T.STAIRS && hg[j] === hg[sg.pts[0][1] * W + sg.pts[0][0]] && tr[j] !== T.DEEP && tr[j] !== T.WATER) { tr[j] = roadKind(xx, y, OW.regName[j]); m.obj[j] = 0; OW.roadTiles[j] = 1; }
        }
        continue;
      }
      const P = sg.pts, h = hg[P[0][1] * W + P[0][0]];
      // 끈 당기기
      const keep = [P[0]]; let i = 0;
      while (i < P.length - 1) {
        let j = Math.min(P.length - 1, i + 90);
        while (j > i + 1 && !los(m, sea, P[i][0], P[i][1], P[j][0], P[j][1], h)) j--;
        keep.push(P[j]); i = j;
      }
      // 긴 곧은 구간은 잡음으로 살짝 굽힌다 (자연스러운 길)
      let poly = [keep[0].slice()];
      for (let k = 0; k < keep.length - 1; k++) {
        const [ax, ay] = keep[k], [bx, by] = keep[k + 1], L = Math.hypot(bx - ax, by - ay);
        const parts = Math.max(1, Math.round(L / 7));
        const nx = -(by - ay) / (L || 1), ny = (bx - ax) / (L || 1);
        for (let q = 1; q <= parts; q++) {
          const t = q / parts; let px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
          if (q < parts) {
            const off = (U.vnoise(px / 9, py / 9, 97) - 0.5) * Math.min(4.5, L * 0.18);
            const cx = px + nx * off, cy = py + ny * off, prev = poly[poly.length - 1];
            if (los(m, sea, prev[0], prev[1], cx, cy, h) && los(m, sea, cx, cy, bx, by, h)) { px = cx; py = cy; }
          }
          poly.push([px, py]);
        }
      }
      // 차이킨 두 번 (가능할 때만)
      for (let it = 0; it < 2 && poly.length > 2; it++) {
        const out = [poly[0]];
        for (let k = 0; k < poly.length - 1; k++) {
          const [ax, ay] = poly[k], [bx, by] = poly[k + 1];
          const q = [ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], r = [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75];
          if (k > 0) out.push(q); if (k < poly.length - 2) out.push(r);
        }
        out.push(poly[poly.length - 1]);
        let ok = true; for (let k = 0; k < out.length - 1 && ok; k++) ok = los(m, sea, out[k][0], out[k][1], out[k + 1][0], out[k + 1][1], h);
        if (ok) poly = out; else break;
      }
      OW.roadPaths.push(poly);
      // 둥근 붓으로 칠하기 (폭 두세 칸, 조금씩 넓어졌다 좁아졌다)
      for (let k = 0; k < poly.length - 1; k++) {
        const [ax, ay] = poly[k], [bx, by] = poly[k + 1];
        const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 4) + 1;
        for (let s2 = 0; s2 <= n; s2++) {
          const t = s2 / n, fx = ax + (bx - ax) * t + 0.5, fy = ay + (by - ay) * t + 0.5;
          const r = 1.0 + U.vnoise(fx / 7, fy / 7, 95) * 0.35;
          for (let y = Math.floor(fy - r); y <= Math.floor(fy + r); y++) for (let x = Math.floor(fx - r); x <= Math.floor(fx + r); x++) {
            const d = Math.hypot(x + 0.5 - fx, y + 0.5 - fy);
            if (d <= r) paint(x, y, h, false);   // 붓은 땅만 — 다리는 원래 경로를 따라 곧게 놓는다
          }
        }
      }
      // 원래 칸도 길로 (끊기지 않게) · 물 위는 건너는 방향에 직각으로 세 칸 폭 다리
      for (let k = 0; k < P.length; k++) {
        const [x, y] = P[k];
        paint(x, y, h, true);
        const wet = (xx, yy) => m.inb(xx, yy) && (tr[yy * W + xx] === T.WATER || tr[yy * W + xx] === T.DEEP || tr[yy * W + xx] === T.BRIDGE);
        if (!wet(x, y)) continue;
        const q = P[Math.min(P.length - 1, k + 1)], o = P[Math.max(0, k - 1)];
        const horiz = Math.abs(q[0] - o[0]) >= Math.abs(q[1] - o[1]);
        for (const d of [-1, 1]) { const xx = horiz ? x : x + d, yy = horiz ? y + d : y; if (wet(xx, yy) && hg[yy * W + xx] === h) paint(xx, yy, h, true); }
      }
    }
    // 고원 북쪽 가장자리(면이 없는 쪽)를 오르는 곳: 낮은 칸을 계단으로
    for (let k = 1; k < path.length; k++) {
      const i = path[k], p = path[k - 1];
      if (Math.abs(i - p) !== W) continue;
      if (hg[i] !== hg[p] && tr[i] !== T.STAIRS && tr[p] !== T.STAIRS) {
        const lo = hg[i] < hg[p] ? i : p;
        for (const j of [lo, lo + 1]) if (tr[j] !== T.CLIFF) { tr[j] = T.STAIRS; m.obj[j] = 0; OW.roadTiles[j] = 1; }
      }
    }
    void a; void b;
  }
  function regionRoad(n) { return n === 'yellow' ? T.ROAD : n === 'white' ? T.ROAD : n === 'black' ? T.COBBLE : n === 'gray' ? T.GRAVEL : T.DIRT; }

  function paveTown(m, n, t) {
    const road = (OW.PLAN && OW.PLAN[n] && OW.PLAN[n].pave) || (n === 'yellow' || n === 'black' || n === 'white' || n === 'gray' ? T.STONE : n === 'rainbow' ? T.TILE : T.ROAD);
    const cx = t.x + (t.w >> 1), cy = t.y + (t.h >> 1);
    // 가운데 광장 + 십자 길
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 4; x <= cx + 4; x++) setGround(m, x, y, road);
    for (let x = t.x; x < t.x + t.w; x++) { setGround(m, x, cy, road); setGround(m, x, cy + 1, road); }
    for (let y = t.y; y < t.y + t.h; y++) { setGround(m, cx, y, road); setGround(m, cx + 1, y, road); }
    t.plaza = { x: cx, y: cy }; t.road = road;
    OW.poi[n + '_plaza'] = { x: cx, y: cy };
  }
  function setGround(m, x, y, t) { if (!m.inb(x, y)) return; const i = m.i(x, y); if (m.ter[i] === T.DEEP || m.ter[i] === T.CLIFF || m.ter[i] === T.STAIRS) return; m.ter[i] = m.ter[i] === T.WATER ? T.BRIDGE : t; m.obj[i] = 0; }
  const TOWN_ARR = Object.values(TOWNS);
  function inTown(x, y, pad) {
    for (let k = 0; k < TOWN_ARR.length; k++) {
      const t = TOWN_ARR[k];
      if (x >= t.x - pad && y >= t.y - pad && x < t.x + t.w + pad && y < t.y + t.h + pad) return true;
    }
    return false;
  }

  /* ───────── 마을 사이사이 지형 디테일 (840×630 고속 스탬핑) ───────── */
  function sculptInterTownTerrain(m, sea, regName) {
    const features = [];
    const tr = m.ter, hg = m.hgt, ob = m.obj, rt = OW.roadTiles;
    const rnd = U.rng(4099);
    const bad = (i) => sea[i] || rt[i] || tr[i] === T.CLIFF || tr[i] === T.STAIRS || tr[i] === T.BRIDGE || tr[i] === T.LAVA;
    const safeArea = (cx, cy, r) => {
      if (cx - r < 4 || cy - r < 4 || cx + r >= W - 4 || cy + r >= H - 4) return false;
      if (inTown(cx, cy, r + 9)) return false;
      const h0 = hg[cy * W + cx];
      for (let dy = -r; dy <= r; dy++) {
        const row = (cy + dy) * W;
        for (let dx = -r; dx <= r; dx++) {
          const i = row + cx + dx;
          if (bad(i) || hg[i] !== h0) return false;
        }
      }
      return true;
    };
    const putFloor = (x, y, t) => {
      if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) return;
      const i = y * W + x;
      if (sea[i] || rt[i] || tr[i] === T.CLIFF || tr[i] === T.STAIRS || tr[i] === T.BRIDGE) return;
      tr[i] = t;
    };
    const putObj = (x, y, o) => {
      if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) return;
      const i = y * W + x;
      if (rt[i] || tr[i] === T.CLIFF || tr[i] === T.STAIRS || tr[i] === T.BRIDGE || ob[i]) return;
      if (o === O.LILY && tr[i] !== T.WATER) return;
      if (o !== O.LILY && (tr[i] === T.WATER || tr[i] === T.DEEP || tr[i] === T.LAVA)) return;
      ob[i] = o;
    };
    const nearSea = (cx, cy, rad) => {
      for (let dy = -rad; dy <= rad; dy += 2) for (let dx = -rad; dx <= rad; dx += 2) {
        const x = cx + dx, y = cy + dy;
        if (x >= 1 && y >= 1 && x < W - 1 && y < H - 1 && sea[y * W + x] === 1) return true;
      }
      return false;
    };

    const STEP = 36;
    for (let gy = 0; gy < Math.floor(H / STEP); gy++) {
      for (let gx = 0; gx < Math.floor(W / STEP); gx++) {
        if (rnd() > 0.85) continue;
        const cx = gx * STEP + 8 + Math.floor(rnd() * (STEP - 16));
        const cy = gy * STEP + 8 + Math.floor(rnd() * (STEP - 16));
        if (cx < 8 || cy < 8 || cx >= W - 8 || cy >= H - 8) continue;
        const reg = regName[cy * W + cx];
        const reqR = (reg === 'red' || reg === 'amber' || reg === 'colorful' || reg === 'blue') ? 4 : 5;
        if (!safeArea(cx, cy, reqR)) continue;
        const r = rnd();
        let kind = null;

        if (reg === 'green') {
          kind = r < 0.30 ? 'stream_stepping' : r < 0.62 ? 'flower_glade' : r < 0.84 ? 'terrace_hill' : 'pond_grove';
        } else if (reg === 'red') {
          kind = r < 0.72 ? 'lava_fissure' : 'terrace_hill';
        } else if (reg === 'blue') {
          kind = nearSea(cx, cy, 16) && r < 0.68 ? 'tidepool' : r < 0.45 ? 'stream_stepping' : 'flower_glade';
        } else if (reg === 'yellow') {
          kind = r < 0.58 ? 'oasis_grove' : 'terrace_hill';
        } else if (reg === 'purple') {
          kind = r < 0.38 ? 'flower_glade' : r < 0.70 ? 'stream_stepping' : 'terrace_hill';
        } else if (reg === 'rainbow') {
          kind = r < 0.75 ? 'flower_glade' : 'pond_grove';
        } else if (reg === 'white') {
          kind = r < 0.68 ? 'ice_arch' : 'terrace_hill';
        } else if (reg === 'gray') {
          kind = r < 0.72 ? 'ruin_pillars' : 'terrace_hill';
        } else if (reg === 'black') {
          kind = r < 0.70 ? 'ruin_pillars' : 'pond_grove';
        } else if (reg === 'colorful') {
          kind = nearSea(cx, cy, 16) && r < 0.68 ? 'tidepool' : 'flower_glade';
        } else if (reg === 'mist') {
          kind = r < 0.55 ? 'pond_grove' : 'stream_stepping';
        } else if (reg === 'amber') {
          kind = r < 0.62 ? 'maple_rest' : r < 0.84 ? 'stream_stepping' : 'terrace_hill';
        }
        if (!kind) continue;

        if (kind === 'stream_stepping') {
          // 구불구불한 개울 + 석조 징검다리 (건널 수 있도록 중앙 징검다리 보장)
          const horiz = rnd() < 0.5;
          const phase = rnd() * 6.28;
          for (let s = -5; s <= 5; s++) {
            const w = Math.round(Math.sin(s * 0.6 + phase) * 1.4);
            const x = horiz ? cx + s : cx + w;
            const y = horiz ? cy + w : cy + s;
            const isStep = (s === 0 || s === -3 || s === 3);
            putFloor(x, y, isStep ? T.STONE : T.WATER);
            if (!isStep && (s === -2 || s === 2)) putObj(x, y, O.LILY);
            putFloor(horiz ? x : x + 1, horiz ? y + 1 : y, T.MUD);
            if ((s & 1) === 0 && !isStep) putObj(horiz ? x : x - 1, horiz ? y - 1 : y, O.REED);
          }
        } else if (kind === 'pond_grove') {
          // 작은 못 + 꽃과 갈대
          for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) {
            const d = (dx * dx) / 10 + (dy * dy) / 5.5;
            if (d <= 0.52) { putFloor(cx + dx, cy + dy, T.WATER); if (dx === 0 && dy === 0) putObj(cx, cy, O.LILY); }
            else if (d <= 1.05) { putFloor(cx + dx, cy + dy, reg === 'mist' ? T.MOSS : T.MUD); if (rnd() < 0.32) putObj(cx + dx, cy + dy, O.REED); }
            else if (d <= 1.55 && rnd() < 0.25) putObj(cx + dx, cy + dy, reg === 'black' ? O.TALL : O.FLOWER);
          }
        } else if (kind === 'flower_glade') {
          // 꽃밭 공터 (중앙 보행 공간 확보)
          const groundT = reg === 'rainbow' || reg === 'purple' ? T.PETALS : T.MEADOW;
          for (let dy = -4; dy <= 4; dy++) for (let dx = -5; dx <= 5; dx++) {
            const d = (dx * dx) / 22 + (dy * dy) / 14;
            if (d <= 0.85) { putFloor(cx + dx, cy + dy, groundT); if (d > 0.25 && rnd() < 0.36) putObj(cx + dx, cy + dy, O.FLOWER); }
            else if (d <= 1.1 && rnd() < 0.22) putObj(cx + dx, cy + dy, O.FLOWER);
          }
          putObj(cx - 4, cy - 3, reg === 'rainbow' || reg === 'purple' || reg === 'colorful' ? O.BLOSSOM : O.TREE);
          putObj(cx + 4, cy - 3, reg === 'rainbow' || reg === 'colorful' ? O.BLOSSOM : O.BUSH);
        } else if (kind === 'terrace_hill') {
          // 계단식 언덕 무늬 + 이끼 바위 군락
          for (let dy = -4; dy <= 4; dy++) for (let dx = -5; dx <= 5; dx++) {
            const d = Math.hypot(dx * 0.85, dy);
            if (d <= 1.8) putFloor(cx + dx, cy + dy, reg === 'yellow' ? T.ROCKY : T.GRAVEL);
            else if (d <= 3.6) putFloor(cx + dx, cy + dy, reg === 'yellow' ? T.DRY : reg === 'white' ? T.SNOW : T.MOSS);
            if (d >= 2.2 && d <= 3.5 && rnd() < 0.28) putObj(cx + dx, cy + dy, O.PEBBLE);
          }
          putObj(cx - 2, cy - 2, O.ROCK);
          putObj(cx + 2, cy - 1, O.ROCK);
          putObj(cx + 1, cy + 2, O.PEBBLE);
          if (reg !== 'yellow' && reg !== 'red') putObj(cx - 3, cy + 1, O.FLOWER);
        } else if (kind === 'tidepool') {
          // 해안 조수 웅덩이
          for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) {
            const d = (dx * dx) / 11 + (dy * dy) / 6;
            if (d <= 0.45) putFloor(cx + dx, cy + dy, T.WATER);
            else if (d <= 1.0) { putFloor(cx + dx, cy + dy, T.SAND); if (rnd() < 0.22) putObj(cx + dx, cy + dy, O.PEBBLE); }
          }
          putObj(cx - 3, cy - 2, O.CORAL);
          putObj(cx + 3, cy + 1, O.REED);
        } else if (kind === 'lava_fissure') {
          // 용암 균열대 (외곽 안전 바위 띠 + 작은 용암 코어)
          const horiz = rnd() < 0.5;
          for (let s = -4; s <= 4; s++) {
            const w = Math.round(Math.sin(s * 0.9) * 0.9);
            const x = horiz ? cx + s : cx + w;
            const y = horiz ? cy + w : cy + s;
            putFloor(x, y, Math.abs(s) <= 1 ? T.LAVA : T.CRACKED);
            putFloor(horiz ? x : x - 1, horiz ? y - 1 : y, T.ASH);
            putFloor(horiz ? x : x + 1, horiz ? y + 1 : y, T.ROCKY);
          }
          putObj(cx - 3, cy - 2, O.ROCK);
          putObj(cx + 3, cy + 2, O.PEBBLE);
          m.lights.push({ x: cx * TS + 8, y: cy * TS + 8, r: 50, warm: 'rgba(255,115,45,0.24)' });
        } else if (kind === 'oasis_grove') {
          // 사막 오아시스 야자 군락
          for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) {
            const d = (dx * dx) / 10 + (dy * dy) / 6;
            if (d <= 0.35) putFloor(cx + dx, cy + dy, T.WATER);
            else if (d <= 0.95) putFloor(cx + dx, cy + dy, T.GRASS);
            else if (d <= 1.35) putFloor(cx + dx, cy + dy, T.DRY);
          }
          putObj(cx - 3, cy - 2, O.PALM);
          putObj(cx + 3, cy - 2, O.PALM);
          putObj(cx - 2, cy + 2, O.REED);
          putObj(cx + 2, cy + 2, O.FLOWER);
        } else if (kind === 'ice_arch') {
          // 얼음 결정 아치 (동서남북 통과 가능)
          for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) {
            const d = (dx * dx) / 12 + (dy * dy) / 7;
            if (d <= 0.9) putFloor(cx + dx, cy + dy, T.ICE);
          }
          putObj(cx - 3, cy - 2, O.ICESPIKE);
          putObj(cx + 3, cy - 2, O.ICESPIKE);
          putObj(cx - 3, cy + 2, O.CRYSTAL);
          putObj(cx + 3, cy + 2, O.CRYSTAL);
          m.lights.push({ x: cx * TS + 8, y: cy * TS + 4, r: 46, warm: 'rgba(175,225,255,0.22)' });
        } else if (kind === 'maple_rest') {
          // 단풍 쉼터
          for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) {
            const d = (dx * dx) / 14 + (dy * dy) / 9;
            if (d <= 0.95) putFloor(cx + dx, cy + dy, d < 0.45 ? T.MEADOW : T.LEAVES);
            if (d > 0.3 && d < 0.9 && rnd() < 0.25) putObj(cx + dx, cy + dy, O.FLOWER);
          }
          putObj(cx - 3, cy - 2, O.BLOSSOM);
          putObj(cx + 3, cy - 2, O.TREE);
          putObj(cx - 1, cy - 1, O.BENCH);
        } else if (kind === 'ruin_pillars') {
          // 폐허 석주 군락 (넓은 중앙 통로 보장)
          for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) {
            const d = (dx * dx) / 14 + (dy * dy) / 9;
            if (d <= 0.95) putFloor(cx + dx, cy + dy, d < 0.4 ? T.GRAVEL : T.CRACKED);
          }
          putObj(cx - 3, cy - 2, O.PILLAR);
          putObj(cx + 3, cy - 2, O.PILLAR);
          putObj(cx - 3, cy + 2, O.PILLAR);
          putObj(cx + 3, cy + 2, O.RUBBLE);
          if (reg === 'black') {
            putObj(cx, cy - 2, O.LAMP);
            m.lights.push({ x: cx * TS + 8, y: (cy - 2) * TS + 2, r: 52, warm: 'rgba(215,180,255,0.22)' });
          }
        }
        features.push({ kind, reg, x: cx, y: cy });
      }
    }
    // 레드(용암 균열대) · 앰버(단풍 쉼터)는 언덕/협곡 지형이라 최소 2곳씩 직접 보강
    const ensureKind = (targetReg, targetKind, minCount) => {
      let have = 0;
      for (let i = 0; i < features.length; i++) if (features[i].kind === targetKind) have++;
      if (have >= minCount) return;
      const t = TOWNS[targetReg];
      if (!t) return;
      for (let tries = 0; tries < 900 && have < minCount; tries++) {
        const cx = Math.max(10, Math.min(W - 11, t.x + (t.w >> 1) + Math.round((rnd() - 0.5) * 140)));
        const cy = Math.max(10, Math.min(H - 11, t.y + (t.h >> 1) + Math.round((rnd() - 0.5) * 120)));
        if (regName[cy * W + cx] !== targetReg) continue;
        if (!safeArea(cx, cy, 3)) continue;
        let nearF = false;
        for (let i = 0; i < features.length; i++) if (Math.abs(features[i].x - cx) < 18 && Math.abs(features[i].y - cy) < 18) { nearF = true; break; }
        if (nearF) continue;
        if (targetKind === 'lava_fissure') {
          for (let s = -3; s <= 3; s++) {
            const x = cx + s, y = cy + (s & 1);
            putFloor(x, y, Math.abs(s) <= 1 ? T.LAVA : T.CRACKED);
            putFloor(x, y - 1, T.ASH);
            putFloor(x, y + 1, T.ROCKY);
          }
          putObj(cx - 2, cy - 2, O.ROCK);
          putObj(cx + 2, cy + 2, O.PEBBLE);
          m.lights.push({ x: cx * TS + 8, y: cy * TS + 8, r: 50, warm: 'rgba(255,115,45,0.24)' });
        } else if (targetKind === 'maple_rest') {
          for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) {
            const d = (dx * dx) / 9 + (dy * dy) / 5;
            if (d <= 1.0) putFloor(cx + dx, cy + dy, d < 0.4 ? T.MEADOW : T.LEAVES);
            if (d > 0.35 && d <= 0.95 && rnd() < 0.35) putObj(cx + dx, cy + dy, O.FLOWER);
          }
          putObj(cx - 2, cy - 2, O.BLOSSOM);
          putObj(cx + 2, cy - 2, O.TREE);
          putObj(cx, cy - 1, O.BENCH);
        }
        features.push({ kind: targetKind, reg: targetReg, x: cx, y: cy });
        have++;
      }
    };
    ensureKind('red', 'lava_fissure', 3);
    ensureKind('amber', 'maple_rest', 3);
    OW.terrainFeatures = features;
  }

  /* ───────── 숲 · 풀 · 바위 · 지역 사물 ───────── */
  function decorate(m, sea, regName, forestField) {
    const tr = m.ter;
    const rnd = U.rng(1234);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (sea[i] || OW.roadTiles[i] || m.obj[i]) continue;
      const t = tr[i];
      if (t === T.CLIFF || t === T.STAIRS || t === T.BRIDGE || t === T.LAVA || t === T.WATER || t === T.DEEP || t === T.ROAD || t === T.STONE || t === T.TILE) continue;
      if (inTown(x, y, 1)) continue;
      // 길 바로 옆은 비워 둔다
      if (OW.roadTiles[i - 1] || OW.roadTiles[i + 1] || OW.roadTiles[i - W] || OW.roadTiles[i + W]) { if (rnd() < 0.08) m.obj[i] = O.FLOWER; continue; }
      // 절벽 바로 아래 칸은 비움 (면 앞)
      if (tr[i - W] === T.CLIFF) continue;
      const n = regName[i];
      const forest = forestField ? forestField[i] : ffbm(x / 10, y / 10, 101, 3);
      const r = rnd();
      let o = 0;
      switch (n) {
        case 'green': o = t === T.MUD ? (r < 0.12 ? O.REED : 0) : t === T.GRAVEL ? (r < 0.06 ? O.ROCK : r < 0.1 ? O.PEBBLE : 0) : t === T.MEADOW ? (r < 0.12 ? O.FLOWER : r < 0.16 ? O.TALL : 0) : forest > 0.6 ? (r < 0.55 ? O.TREE : r < 0.62 ? O.BUSH : r < 0.64 ? O.SHROOM : 0) : r < 0.05 ? O.TALL : r < 0.075 ? O.FLOWER : r < 0.085 ? O.BUSH : r < 0.09 ? O.ROCK : 0; break;
        case 'red': o = t === T.ASH || t === T.ROCKY ? (r < 0.04 ? O.DEAD : r < 0.07 ? O.ROCK : r < 0.075 ? O.BOULDER : 0) : t === T.GRAVEL ? (r < 0.05 ? O.ROCK : r < 0.09 ? O.PEBBLE : 0) : t === T.DRY ? (r < 0.06 ? O.TALL : r < 0.075 ? O.DEAD : r < 0.085 ? O.ROCK : 0) : forest > 0.62 ? (r < 0.4 ? O.TREE : r < 0.46 ? O.DEAD : 0) : r < 0.03 ? O.ROCK : r < 0.05 ? O.TALL : r < 0.055 ? O.BUSH : 0; break;
        case 'blue': o = t === T.SAND ? (r < 0.03 ? O.PALM : r < 0.045 ? O.PEBBLE : 0) : t === T.MUD ? (r < 0.14 ? O.REED : 0) : t === T.MEADOW ? (r < 0.1 ? O.FLOWER : 0) : forest > 0.62 ? (r < 0.5 ? O.TREE : r < 0.6 ? O.BUSH : 0) : r < 0.05 ? O.TALL : r < 0.07 ? O.FLOWER : r < 0.075 ? O.REED : 0; break;
        case 'yellow': o = t === T.SAND || t === T.CRACKED || t === T.ROCKY ? (r < 0.02 ? O.CACTUS : r < 0.03 ? O.ROCK : r < 0.036 ? O.BONES : r < 0.042 ? O.PEBBLE : 0) : t === T.DRY ? (r < 0.05 ? O.TALL : r < 0.06 ? O.CACTUS : r < 0.07 ? O.PALM : 0) : r < 0.3 ? O.PALM : r < 0.4 ? O.TALL : 0; break;
        case 'purple': o = t === T.MUD ? (r < 0.1 ? O.REED : r < 0.14 ? O.SHROOM : 0) : forest > 0.5 ? (r < 0.4 ? O.TREE : r < 0.5 ? O.SHROOM : r < 0.55 ? O.BUSH : 0) : t === T.MEADOW ? (r < 0.12 ? O.FLOWER : 0) : r < 0.05 ? O.TALL : r < 0.08 ? O.FLOWER : r < 0.09 ? O.SHROOM : 0; break;
        case 'rainbow': o = forest > 0.62 ? (r < 0.4 ? O.BLOSSOM : 0) : r < 0.1 ? O.FLOWER : r < 0.13 ? O.TALL : 0; break;
        case 'white': o = forest > 0.55 ? (r < 0.5 ? O.SNOWTREE : r < 0.55 ? O.PINE : 0) : r < 0.02 ? O.ICESPIKE : r < 0.035 ? O.ROCK : r < 0.04 ? O.PINE : 0; break;
        case 'gray': o = t === T.GRAVEL ? (r < 0.05 ? O.RUBBLE : r < 0.09 ? O.PEBBLE : 0) : r < 0.02 ? O.RUBBLE : r < 0.035 ? O.DEAD : r < 0.045 ? O.ROCK : r < 0.05 ? O.PILLAR : r < 0.055 ? O.BONES : 0; break;
        case 'black': o = forest > 0.6 ? (r < 0.35 ? O.DEAD : r < 0.42 ? O.TREE : r < 0.46 ? O.SHROOM : 0) : t === T.GRAVEL ? (r < 0.04 ? O.ROCK : r < 0.05 ? O.GRAVE : 0) : r < 0.02 ? O.GRAVE : r < 0.035 ? O.TALL : r < 0.04 ? O.DEAD : 0; break;
        case 'colorful': o = t === T.SAND ? (r < 0.04 ? O.PALM : 0) : forest > 0.64 ? (r < 0.4 ? O.TREE : r < 0.5 ? O.BLOSSOM : 0) : r < 0.1 ? O.FLOWER : r < 0.13 ? O.TALL : 0; break;
        default: break;
      }
      // 물가 갈대 · 연잎
      if (!o && (tr[i + 1] === T.WATER || tr[i - 1] === T.WATER) && r < 0.3 && n !== 'white' && n !== 'gray' && n !== 'black') o = O.REED;
      if (o) m.obj[i] = o;
    }
    for (let i = 0; i < W * H; i++) if (tr[i] === T.WATER && rnd() < 0.05 && ['green', 'blue', 'purple', 'rainbow', 'colorful'].includes(regName[i]) && !OW.roadTiles[i]) m.obj[i] = O.LILY;
    // 블랙: 길가에 가로등 (W=840이 7의 배수라 줄무늬가 생기지 않도록 x+y 합 기준)
    for (let i = 0; i < W * H; i++) {
      if (!OW.roadTiles[i] || regName[i] !== 'black') continue;
      const lx = i % W, ly = (i / W) | 0;
      if (((lx + ly) % 7 === 0) && lx + 2 < W && !OW.roadTiles[i + 2] && (tr[i + 2] === T.DARK || tr[i + 2] === T.MOSS || tr[i + 2] === T.GRAVEL) && !m.obj[i + 2]) {
        m.obj[i + 2] = O.LAMP;
        m.lights.push({ x: (lx + 2) * TS + 8, y: ly * TS + 2, r: 48, warm: 'rgba(255,210,120,0.2)' });
      }
    }
  }

  /* ───────── 빈 칸 찾기 (이야기 파일이 쓴다) ───────── */
  /** (x,y) 가까이에서 조건을 만족하는 빈 칸 */
  function near(m, x, y, ok, r) {
    for (let d = 0; d <= (r || 12); d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
      const xx = x + dx, yy = y + dy;
      if (!m.inb(xx, yy)) continue;
      const i = m.i(xx, yy);
      if (m.blocked(xx, yy)) continue;
      const t = m.ter[i];
      if (t === T.CLIFF || t === T.STAIRS || t === T.WATER || t === T.DEEP || t === T.LAVA || t === T.CLOUD || t === T.BRIDGE) continue;
      if (ok && !ok(xx, yy, t, m.hgt[i])) continue;
      return [xx, yy];
    }
    return [x, y];
  }
  /** 칸들을 비우고 평평하게 (건물 자리) */
  function clear(m, x0, y0, w, h, hh, t) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      if (!m.inb(x, y)) continue; const i = m.i(x, y);
      m.obj[i] = 0; if (hh != null) m.hgt[i] = hh; if (t != null) m.ter[i] = t;
      else if (m.ter[i] === T.CLIFF || m.ter[i] === T.DEEP || m.ter[i] === T.WATER) m.ter[i] = T.GRASS;
    }
  }

  /* ───────── 적: 가까운 칸 묶음에서만 ───────── */
  const CELL = 16;
  const TABLE = {
    green: [['slime', 4], ['bat', 1], ['bigslime', 0.4], ['boar', 1], ['plant', 0.8]],
    red: [['boar', 3], ['bomber', 2], ['wisp', 1.5], ['golem', 0.4], ['bat', 1], ['bandit', 1]],
    blue: [['crab', 3], ['octo', 2], ['slime', 1], ['bandit', 1.5], ['plant', 1]],
    yellow: [['worm', 2.5], ['bandit', 2], ['crab', 1], ['wisp', 1], ['turret', 0.5], ['wolf', 1]],
    purple: [['mage', 1.5], ['ghost', 2], ['plant', 2], ['bigslime', 1], ['bug', 1.5], ['wolf', 1]],
    rainbow: [['bug', 3], ['bat', 1], ['wisp', 1], ['bigslime', 1]],
    white: [['icewisp', 3], ['wolf', 3], ['golem', 1], ['hollow', 0.5]],
    gray: [['drone', 3], ['hollow', 2], ['golem', 1.5], ['bomber', 1.5], ['turret', 1]],
    black: [['ghost', 3], ['hollow', 2.5], ['shade', 1.5], ['bat', 1.5], ['knight', 1]],
    colorful: [['bomber', 2], ['drone', 2], ['crab', 1.5], ['slime', 1]],
    mist: [['plant', 2.5], ['ghost', 1.5], ['octo', 1.5], ['bug', 2], ['wisp', 1], ['bigslime', 1.2]],
    amber: [['wolf', 2], ['boar', 2], ['bandit', 1.5], ['bat', 1], ['golem', 0.6], ['worm', 0.8]],
  };
  const TIERS = { green: 0, red: 1, blue: 2, yellow: 3, purple: 4, rainbow: 5, white: 6, gray: 7, black: 8, colorful: 9, mist: 6, amber: 3 };
  function pickFoe(n, r) { const tb = TABLE[n] || TABLE.green; let s = tb.reduce((a, x) => a + x[1], 0) * r; for (const [t, w] of tb) { s -= w; if (s <= 0) return t; } return tb[0][0]; }
  /** 칸 묶음마다 고정된 적 무리 (지도를 지을 때 한 번 계산) */
  function planSpawns(m) {
    const cells = [];
    const rnd = U.rng(777);
    const cw = Math.ceil(W / CELL), ch = Math.ceil(H / CELL);
    for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
      const list = [];
      const tries = 3;
      for (let k = 0; k < tries; k++) {
        const x = cx * CELL + Math.floor(rnd() * CELL), y = cy * CELL + Math.floor(rnd() * CELL);
        if (!m.inb(x, y) || inTown(x, y, 8)) continue;
        const i = m.i(x, y);
        const t = m.ter[i];
        const n = OW.regName[i];
        const r = rnd();
        if (r > 0.55) continue;
        let type = pickFoe(n, rnd()), tier = TIERS[n], eliteP = 0, zone = null;
        // 지역 안의 구역(마을 둘레 · 깊은 곳 · 경계 · 높은 땅 · 숲 · 물가 …)에 따라 세기와 종류를 다시 고른다 (world/47_zones)
        if (OW.zone) { const z = OW.zone(m, x, y, n, type, rnd); if (z) { type = z.type; tier = z.tier; eliteP = z.eliteP || 0; zone = z.key || null; } }
        const water = type === 'octo';
        if (water ? t !== T.WATER && t !== T.DEEP : (m.blocked(x, y) || t === T.WATER || t === T.DEEP || t === T.CLIFF || t === T.STAIRS || t === T.LAVA || t === T.CLOUD || OW.roadTiles[i])) continue;
        const n2 = type === 'bug' || type === 'wolf' ? 3 : type === 'slime' ? 2 : 1;
        for (let j = 0; j < n2; j++) list.push({ type, x: x * TS + 8 + (j - 1) * 14, y: y * TS + 12 + (j % 2) * 10, tier, eliteP: j === 0 ? eliteP : 0, zone });
      }
      cells.push(list);
    }
    OW.cells = cells;
  }
  const live = new Map();   // 칸 묶음 번호 → [적들]
  let spawnT = 0;
  function tickSpawns(dt) {
    const Wd = G.world, m = Wd.map;
    if (!m || !m.overworld || !OW.cells) return;
    spawnT -= dt; if (spawnT > 0) return; spawnT = 0.5;
    const p = Wd.player; const pcx = Math.floor(p.x / TS / CELL), pcy = Math.floor(p.y / TS / CELL);
    const cw = Math.ceil(W / CELL), ch = Math.ceil(H / CELL);
    const want = new Set();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) { const cx = pcx + dx, cy = pcy + dy; if (cx >= 0 && cy >= 0 && cx < cw && cy < ch) want.add(cy * cw + cx); }
    const scale = G.story && G.story.foeScale ? G.story.foeScale() : 0;
    for (const k of want) if (!live.has(k)) {
      const cx = k % cw, cy = (k / cw) | 0;
      const near = Math.abs(cx - pcx) <= 0 && Math.abs(cy - pcy) <= 0;
      if (near && !OW.firstSpawn) continue;       // 바로 옆에서 갑자기 생기지 않게
      const di = G.state.settings && G.state.settings.diff != null ? G.state.settings.diff : 1;
      const list = OW.cells[k].filter((s) => U.dist(s.x, s.y, p.x, p.y) > 150 || !OW.firstSpawn).map((s) => {
        const o = { tier: Math.max(s.tier, scale) };
        if (s.eliteP && G.state.ch !== 'c1' && Math.random() < s.eliteP * [0.4, 1, 1.3, 1.6][di]) o.elite = true;   // 깊은 곳 · 높은 땅엔 정예가 더 잦다
        const e = G.foes.spawn(s.type, s.x, s.y, o); e.cell = k; e.zone = s.zone; return e;
      });
      live.set(k, list);
    }
    OW.firstSpawn = true;
    for (const [k, list] of live) if (!want.has(k)) { for (const e of list) if (!e.dead && !e.aggro) e.dead = true; live.delete(k); }
  }
  function resetSpawns() { live.clear(); OW.firstSpawn = false; }

  /* ───────── 밤낮 · 날씨 · 음악 · 지역 이름 ───────── */
  const DAY = 720;
  G.story = G.story || {};
  G.story.nightFactor = function () {
    const s = G.state; const m = G.world.map;
    if (m && m.overworld) { const n = OW.regName[m.i(U.clamp(Math.floor(G.world.player.x / TS), 0, W - 1), U.clamp(Math.floor(G.world.player.y / TS), 0, H - 1))]; if (n === 'black') return 1; }
    const k = ((s.t + DAY * 0.3) % DAY) / DAY;   // 0 새벽 … 1
    if (k < 0.6) return 0;
    if (k < 0.7) return (k - 0.6) / 0.1;
    if (k < 0.92) return 1;
    return 1 - (k - 0.92) / 0.08;
  };
  OW.regionOf = function (x, y) { return OW.regName ? OW.regName[U.clamp(y, 0, H - 1) * W + U.clamp(x, 0, W - 1)] : 'green'; };
  OW.weatherAt = function (p) {
    const n = OW.regionOf(Math.floor(p.x / TS), Math.floor(p.y / TS));
    const s = G.state, k = Math.floor(s.t / 90) % 5;
    if (n === 'white') return 'snow';
    if (n === 'gray') return 'ash';
    if (n === 'red' && U.dist(p.x / TS, p.y / TS, VP[0], VP[1]) < 30 * SC) return 'ash';
    if (n === 'yellow') return k === 2 ? 'dust' : null;
    if (n === 'purple') return 'spores';
    if (n === 'rainbow') return 'petals';
    if (n === 'blue') return k === 3 ? 'rain' : null;
    if (n === 'green') return k === 1 ? 'leaves' : null;
    if (n === 'black') return 'stars';
    if (n === 'mist') return k === 4 ? 'rain' : 'spores';
    if (n === 'amber') return 'leaves';
    return null;
  };
  let lastReg = null, regT = 0;
  OW.tick = function (dt) {
    const Wd = G.world, m = Wd.map;
    if (!m || !m.overworld) { lastReg = null; return; }
    tickSpawns(dt);
    fog(m, Wd.player);
    regT -= dt;
    if (regT > 0) return; regT = 0.4;
    const p = Wd.player;
    const n = OW.regionOf(Math.floor(p.x / TS), Math.floor(p.y / TS));
    if (n !== lastReg) {
      const first = lastReg === null;
      lastReg = n;
      if (!G.script.running && !(G.script.battle)) {
        const mus = G.story.musicFor ? G.story.musicFor(n) : OW.MUSIC[n];
        if (G.audio && mus) G.audio.music(mus);
        if (!first || !G.state.flags['seen_reg:' + n]) { G.cine.area(OW.NAMES[n].split(' — ')[0], OW.NAMES[n].split(' — ')[1] || ''); G.state.flags['seen_reg:' + n] = true; }
      }
    }
    if (OW.zoneTick) OW.zoneTick(m, p);
    m.weatherAt = OW.weatherAt;
  };

  /* ───────── 가 본 곳 (8×8칸 단위 안개) ───────── */
  const FC = 8;
  function fogKey() { return 'fog:world'; }
  let lastFog = '';
  function fog(m, p) {
    const s = G.state;
    const fx = Math.floor(p.x / TS / FC), fy = Math.floor(p.y / TS / FC);
    if (lastFog === fx + ',' + fy && s.flags[fogKey()]) return;
    lastFog = fx + ',' + fy;
    const cols = Math.ceil(W / FC);
    let f = s.flags[fogKey()];
    if (!f || f.length !== cols * Math.ceil(H / FC)) f = s.flags[fogKey()] = '0'.repeat(cols * Math.ceil(H / FC));
    let changed = false;
    const arr = f.split('');
    for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) { const x = fx + dx, y = fy + dy; if (x < 0 || y < 0 || x >= cols || y >= Math.ceil(H / FC)) continue; const k = y * cols + x; if (arr[k] !== '1') { arr[k] = '1'; changed = true; } }
    if (changed) { s.flags[fogKey()] = arr.join(''); m.fogDirty = true; }
  }
  OW.fogCanvas = function (m) {
    if (m.fogImg && !m.fogDirty) return m.fogImg;
    const c = m.fogImg || G.gfx.canvas(W, H); const g = c.getContext('2d');
    g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(10,8,20,0.88)';
    const f = G.state.flags[fogKey()] || ''; const cols = Math.ceil(W / FC);
    for (let y = 0; y < Math.ceil(H / FC); y++) for (let x = 0; x < cols; x++) if (f[y * cols + x] !== '1') g.fillRect(x * FC, y * FC, FC, FC);
    m.fogImg = c; m.fogDirty = false;
    return c;
  };

  /* ───────── 등록 ───────── */
  G.build.def('world', {
    build() {
      const m = build();
      planSpawns(m);
      m.fog = true; m.fogCanvas = () => OW.fogCanvas(m);
      m.weatherAt = OW.weatherAt;
      return m;
    },
    ents(m, Wd) { resetSpawns(); if (OW.ents) for (const f of OW.ents) { try { f(m, Wd); } catch (e) { console.error('[world ents]', e); } } },
  });
  OW.near = near; OW.clear = clear; OW.regionAt = regionAt; OW.inTown = inTown; OW.TABLE = TABLE; OW.TIERS = TIERS; OW.ents = [];
  OW.tp = (x, y) => ({ x: x * TS + 8, y: y * TS + 12 });
  G.ow = OW;
  // 옛 저장(400×300 또는 560×420 대륙)의 자리 → 넓어진 대륙(840×630)
  OW.VER = 4;
  function remapFromSC(x, y, oldSC) {
    // oldSC 기준 좌표를 TOWNS0 원본 좌표로 역변환 후 현재 SC(2.1) 좌표로 재매핑
    const twOld = Object.entries(TOWNS0).map(([, t]) => {
      const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
      const nx = Math.round(t.x + cx * (oldSC - 1)), ny = Math.round(t.y + cy * (oldSC - 1));
      return { x0: t.x, y0: t.y, x1: t.x + t.w, y1: t.y + t.h, dx: nx - t.x, dy: ny - t.y };
    });
    const fwdOld = (px, py) => {
      let sw = WB, sx = (oldSC - 1) * px * WB, sy = (oldSC - 1) * py * WB;
      for (const t of twOld) {
        const d = Math.max(t.x0 - px, px - t.x1, t.y0 - py, py - t.y1, 0);
        if (d === 0) return [px + t.dx, py + t.dy];
        const v = 1 / (d * d * d); sw += v; sx += v * t.dx; sy += v * t.dy;
      }
      return [px + sx / sw, py + sy / sw];
    };
    let ox = x / oldSC, oy = y / oldSC;
    for (let k = 0; k < 20; k++) {
      const [fx, fy] = fwdOld(ox, oy); const ex = x - fx, ey = y - fy;
      if (ex * ex + ey * ey < 1e-4) break;
      const h = 0.05, [ax, ay] = fwdOld(ox + h, oy), [bx, by] = fwdOld(ox, oy + h);
      const a = (ax - fx) / h, c = (ay - fy) / h, b = (bx - fx) / h, d = (by - fy) / h, det = a * d - b * c;
      let sx, sy;
      if (Math.abs(det) > 1e-6) { sx = (d * ex - b * ey) / det; sy = (-c * ex + a * ey) / det; } else { sx = ex / oldSC; sy = ey / oldSC; }
      const L = Math.hypot(sx, sy); if (L > 6) { sx *= 6 / L; sy *= 6 / L; }
      ox += sx; oy += sy;
    }
    return fwd(ox, oy);
  }
  if (G.prog && G.prog.migrate) {
    const mg0 = G.prog.migrate;
    G.prog.migrate = function (s) {
      s = mg0(s);
      const prevVer = s.worldVer || 2;
      if (prevVer < OW.VER) {
        const txMap = (x, y) => (prevVer === 3 ? remapFromSC(x, y, 1.4) : fwd(x, y));
        const mv = (o) => { if (o && o.map === 'world' && o.x != null) { const [X, Y] = txMap((o.x - 8) / TS, (o.y - 12) / TS); o.x = Math.round(X) * TS + 8; o.y = Math.round(Y) * TS + 12; } };
        mv(s); mv(s.respawn);
        if (s.lastWorld && s.lastWorld.x != null) { const [X, Y] = txMap(s.lastWorld.x, s.lastWorld.y); s.lastWorld.x = X; s.lastWorld.y = Y; }
        if (s.flags) delete s.flags['fog:world'];
        s.worldVer = OW.VER;
      }
      return s;
    };
  }
  if (G.story && G.story.start) { const st0 = G.story.start; G.story.start = function (s) { s.worldVer = OW.VER; return st0.apply(this, arguments); }; }
})();
