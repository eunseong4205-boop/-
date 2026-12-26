/* 끼임 · 제자리 지킴이
   ─ 뛰어내리면 다시 못 올라오는 웅덩이(가라앉는 칸)를 찾아 계단으로 잇는다 (넓은 대륙 · 던전 · 행성)
   ─ 사람 · 표지판 · 상자를 그 자리 땅높이에 세운다 (높은 마을에서 말을 못 걸던 것)
   ─ 벽 · 나무 · 사람에 박힌 주인공을 빼내고, 막힌 사람은 길을 비켜 준다
   ─ 이어하기 때 자리가 막혔거나 갇힌 곳이면 가까운 트인 곳으로 옮긴다
   ─ 메뉴의 「빠져나오기」 */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, TL = G.tiles, T = TL.T, PROP = TL.PROP, OB = G.objs, TS = TL.TS;
  const W = () => G.world, S = () => G.state;
  const NOSWIM = { swim: false, onStairs: false };
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  /** 걸어 설 수 있는 칸: 베어 낼 덤불 · 들 수 있는 돌은 치울 수 있으니 트인 것으로 본다 */
  function passI(m, i) {
    const p = PROP[m.ter[i]];
    if (!p || p.s || p.h) return false;
    if (m.solidExtra[i]) return false;
    const o = m.obj[i];
    if (o) { const d = OB.DEF[o]; if (d && d.solid && !(d.cut || d.lift === 1)) return false; }
    return true;
  }
  /** 끝까지 가면 걸을 수 있는 칸: 칼 · 장갑 · 폭탄 · 불 · 물갈퀴를 다 가졌을 때 */
  function passAll(m, i) {
    const p = PROP[m.ter[i]];
    if (!p || p.h) return false;
    if (p.s && !p.d) return false;
    if (m.solidExtra[i]) return false;
    const o = m.obj[i];
    if (o) { const d = OB.DEF[o]; if (d && d.solid && !(d.cut || d.lift || d.bomb || ((d.burn || d.melt) && !d.big))) return false; }
    return true;
  }
  /** 걸음으로 이어진 칸 무리 (같은 높이 · 계단) — 넓은 대륙에서 수십 번 불리므로 이웃 넷을 풀어 쓴다 */
  function label(m, pass) {
    const N = m.w * m.h, Wd = m.w, Hh = m.h, ter = m.ter, hgt = m.hgt, STA = T.STAIRS;
    const comp = new Int32Array(N).fill(-1), ok = new Uint8Array(N), size = [];
    const pf = pass || passI;
    for (let i = 0; i < N; i++) ok[i] = pf(m, i) ? 1 : 0;
    const st = new Int32Array(N); let nc = 0;
    for (let i0 = 0; i0 < N; i0++) {
      if (!ok[i0] || comp[i0] >= 0) continue;
      let sp = 0, n = 0; st[sp++] = i0; comp[i0] = nc;
      while (sp) {
        const i = st[--sp]; n++;
        const x = i % Wd, s1 = ter[i] === STA, h = hgt[i];
        let j;
        if (x + 1 < Wd) { j = i + 1; if (ok[j] && comp[j] < 0 && (s1 || ter[j] === STA || hgt[j] === h)) { comp[j] = nc; st[sp++] = j; } }
        if (x > 0) { j = i - 1; if (ok[j] && comp[j] < 0 && (s1 || ter[j] === STA || hgt[j] === h)) { comp[j] = nc; st[sp++] = j; } }
        if (i + Wd < N) { j = i + Wd; if (ok[j] && comp[j] < 0 && (s1 || ter[j] === STA || hgt[j] === h)) { comp[j] = nc; st[sp++] = j; } }
        if (i >= Wd) { j = i - Wd; if (ok[j] && comp[j] < 0 && (s1 || ter[j] === STA || hgt[j] === h)) { comp[j] = nc; st[sp++] = j; } }
      }
      size.push(n); nc++;
    }
    return { comp, ok, size, nc };
  }
  /** 뛰어내리기: 무리 → 무리 (ent.js의 ledgeAhead · map.ledgeLanding과 같은 규칙) */
  function jumps(m, L) {
    const Wd = m.w, Hh = m.h, out = new Map(), ter = m.ter, hgt = m.hgt, ok = L.ok, comp = L.comp, CL = T.CLIFF, STA = T.STAIRS;
    const add = (a, b) => { if (a === b) return; let s = out.get(a); if (!s) out.set(a, s = new Set()); s.add(b); };
    for (let y = 0; y < Hh; y++) for (let x = 0; x < Wd; x++) {
      const i = y * Wd + x;
      if (!ok[i] || ter[i] === STA) continue;
      const z = hgt[i];
      // 둘레에 절벽이나 낮은 칸이 하나도 없으면 건너뛴다 (대부분의 칸)
      const l = x > 0 ? i - 1 : -1, r = x + 1 < Wd ? i + 1 : -1, u = y > 0 ? i - Wd : -1, dn = y + 1 < Hh ? i + Wd : -1;
      if (!((l >= 0 && (ter[l] === CL || hgt[l] < z)) || (r >= 0 && (ter[r] === CL || hgt[r] < z)) || (u >= 0 && (ter[u] === CL || hgt[u] < z)) || (dn >= 0 && (ter[dn] === CL || hgt[dn] < z)))) continue;
      for (let d = 0; d < 4; d++) {
        const dx = D4[d][0], dy = D4[d][1], fx = x + dx, fy = y + dy;
        if (fx < 0 || fy < 0 || fx >= Wd || fy >= Hh) continue;
        const fi = fy * Wd + fx;
        if (!(ter[fi] === CL || hgt[fi] < z)) continue;
        for (let k = 1; k <= 5; k++) {
          const nx = x + dx * k, ny = y + dy * k;
          if (nx < 0 || ny < 0 || nx >= Wd || ny >= Hh) break;
          const j = ny * Wd + nx;
          if (ter[j] === CL) continue;
          if (m.blocked(nx, ny, NOSWIM)) break;
          if (hgt[j] < z && ok[j]) add(comp[i], comp[j]);
          break;
        }
      }
    }
    return out;
  }
  /** 이 지도의 「돌아갈 수 있는 곳」: mains(칸 목록)에서 거꾸로 닿는 무리 · 거기서 뛰어내려 닿는 무리 */
  function analyze(m, mains, links, pass) {
    const L = label(m, pass), J = jumps(m, L);
    const addE = (a, b) => { if (a < 0 || b < 0 || a === b) return; let s = J.get(a); if (!s) J.set(a, s = new Set()); s.add(b); };
    for (const [a, b] of links || []) { const ca = L.comp[m.i(a[0], a[1])], cb = L.comp[m.i(b[0], b[1])]; addE(ca, cb); addE(cb, ca); }
    const rev = new Map();
    for (const [a, s] of J) for (const b of s) { let r = rev.get(b); if (!r) rev.set(b, r = new Set()); r.add(a); }
    const good = new Uint8Array(L.nc), q = [];
    for (const [x, y] of mains) { if (!m.inb(x, y)) continue; const c = L.comp[m.i(x, y)]; if (c >= 0 && !good[c]) { good[c] = 1; q.push(c); } }
    while (q.length) { const c = q.pop(); const r = rev.get(c); if (r) for (const a of r) if (!good[a]) { good[a] = 1; q.push(a); } }
    const reach = new Uint8Array(L.nc);
    for (let c = 0; c < L.nc; c++) if (good[c]) { reach[c] = 1; q.push(c); }
    while (q.length) { const c = q.pop(); const s = J.get(c); if (s) for (const b of s) if (!reach[b]) { reach[b] = 1; q.push(b); } }
    const sinks = []; for (let c = 0; c < L.nc; c++) if (reach[c] && !good[c]) sinks.push(c);
    return { L, J, good, reach, sinks };
  }
  /** 가라앉는 칸 무리를 계단으로 잇는다. 고친 수와 못 고친 무리를 돌려준다 */
  function fixSinks(m, mainsFn, linksFn) {
    let A = null, fixed = 0;
    for (let round = 0; round < 8; round++) {
      A = analyze(m, mainsFn(), linksFn ? linksFn() : null);
      if (!A.sinks.length) break;
      const { L, good } = A, isSink = new Uint8Array(L.nc);
      for (const c of A.sinks) isSink[c] = 1;
      const best = new Map();   // 무리 → 가장 좋은 이음
      const Wd = m.w;
      for (let i = 0; i < L.comp.length; i++) {
        const c = L.comp[i]; if (c < 0 || !isSink[c]) continue;
        const x = i % Wd, y = (i / Wd) | 0;
        // (가) 바로 위 절벽 면을 계단으로
        let k = 1; while (k <= 7 && m.T(x, y - k) === T.CLIFF) k++;
        if (k > 1 && m.inb(x, y - k)) {
          const u = m.i(x, y - k);
          if (L.ok[u] && good[L.comp[u]] && m.ter[u] !== T.STAIRS) {
            const two = m.T(x + 1, y - 1) === T.CLIFF && L.comp[m.i(x + 1, y)] === c && L.comp[m.i(x + 1, y - k)] === L.comp[u];
            const cost = k - (two ? 0.5 : 0);
            const b = best.get(c); if (!b || cost < b.cost) best.set(c, { cost, kind: 'col', x, y0: y - k + 1, y1: y - 1, two });
          }
        }
        // (나) 옆 칸이 돌아갈 수 있는 땅이면 이 칸을 계단으로
        for (let d = 0; d < 4; d++) {
          const nx = x + D4[d][0], ny = y + D4[d][1]; if (!m.inb(nx, ny)) continue;
          const j = m.i(nx, ny);
          if (!L.ok[j] || !good[L.comp[j]]) continue;
          const cost = 10 + Math.abs(m.hgt[j] - m.hgt[i]);
          const b = best.get(c); if (!b || cost < b.cost) best.set(c, { cost, kind: 'adj', i });
        }
      }
      if (!best.size) break;
      for (const b of best.values()) {
        if (b.kind === 'col') {
          for (let yy = b.y0; yy <= b.y1; yy++) for (let dx = 0; dx < (b.two ? 2 : 1); dx++) { const i = m.i(b.x + dx, yy); m.ter[i] = T.STAIRS; m.obj[i] = 0; m.solidExtra[i] = 0; }
        } else { m.ter[b.i] = T.STAIRS; m.obj[b.i] = 0; }
        fixed++;
      }
    }
    // 이을 곳이 없는 작은 웅덩이: 바위로 메워 뛰어내릴 수 없게
    if (A && A.sinks.length) {
      const small = new Set(A.sinks.filter((c) => A.L.size[c] <= 16));
      if (small.size) {
        for (let i = 0; i < A.L.comp.length; i++) if (small.has(A.L.comp[i]) && m.ter[i] !== T.STAIRS) { m.obj[i] = OB.O.ROCK; fixed++; }
        A = analyze(m, mainsFn(), linksFn ? linksFn() : null);
      }
    }
    if (m.dirtyAll) m.dirtyAll();
    return { fixed, left: A ? A.sinks.length : 0, A };
  }

  /* ───────── 들판의 문 · 동굴 앞길: 끝까지 가도 닿지 못하는 입구는 길을 낸다 ───────── */
  // 마을에서 걸어 · 뛰어내려 닿는 무리(fwd) 중 돌아올 수 있는(good) 땅
  function fwdGood(m, pass) {
    const A = analyze(m, mainsOf(m), linksOf(m), pass);
    const fwd = new Uint8Array(A.L.nc), q = [];
    for (const [x, y] of mainsOf(m)) { if (!m.inb(x, y)) continue; const c = A.L.comp[m.i(x, y)]; if (c >= 0 && !fwd[c]) { fwd[c] = 1; q.push(c); } }
    while (q.length) { const c = q.pop(); const out = A.J.get(c); if (out) for (const b2 of out) if (!fwd[b2]) { fwd[b2] = 1; q.push(b2); } }
    A.fwd = fwd;
    return A;
  }
  /** 가장 싼 길(다익스트라)로 s0에서 ok 칸까지 낸다: 사물 치우기 3 · 절벽/높이 바꿈 → 계단 5 · 물 → 다리 12 · 벽 · 건물 · 깊은 구덩이는 못 지난다 */
  // 길 찾기 칸 표: 지도 크기마다 한 번 만들고, 쓴 칸만 되돌린다 (예전에는 부를 때마다 23만 칸짜리 배열 둘을 새로 만들었다)
  const CP = { n: 0, dist: null, prev: null, used: [] };
  function cpBuf(N) {
    if (CP.n !== N) { CP.n = N; CP.dist = new Float32Array(N).fill(1e9); CP.prev = new Int32Array(N).fill(-1); CP.used = []; }
    else { for (const i of CP.used) { CP.dist[i] = 1e9; CP.prev[i] = -1; } CP.used.length = 0; }
    return CP;
  }
  function carvePath(m, s0, ok, maxD, allow) {
    const N = m.w * m.h, B = cpBuf(N), dist = B.dist, prev = B.prev, used = B.used;
    dist[s0] = 0; used.push(s0); const open = [[0, s0]];
    const wm = warpMask(m);
    let hit = -1;
    while (open.length) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
      const [d, i] = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (d > dist[i]) continue;
      if (i !== s0 && ok(i)) { hit = i; break; }
      if (d > maxD) break;
      const x = i % m.w, y = (i / m.w) | 0;
      for (const [dx, dy] of D4) {
        const nx = x + dx, ny = y + dy; if (!m.inb(nx, ny)) continue;
        const j = m.i(nx, ny), t = m.ter[j], P2 = PROP[t];
        if (m.solidExtra[j] || t === T.WALL || t === T.VOID || (P2 && P2.h && t !== T.WATER)) continue;
        if (wm[j] && j !== s0) continue;
        if (allow && !allow(j)) continue;
        let c = 1;
        const o = m.obj[j]; if (o && OB.DEF[o] && OB.DEF[o].solid && !passAll(m, j)) c += 3;
        if (t === T.CLIFF) c += 5; else if (m.hgt[j] !== m.hgt[i] && t !== T.STAIRS && m.ter[i] !== T.STAIRS) c += 5;
        if (t === T.WATER || t === T.DEEP) c += 12;
        if (d + c < dist[j]) { if (dist[j] >= 1e9) used.push(j); dist[j] = d + c; prev[j] = i; open.push([d + c, j]); }
      }
    }
    if (hit < 0) return false;
    const path = []; for (let k = hit; k >= 0; k = prev[k]) path.push(k);
    for (let k = 0; k < path.length; k++) {
      const i = path[k], t = m.ter[i];
      const o = m.obj[i]; if (o && OB.DEF[o] && OB.DEF[o].solid) m.obj[i] = 0;
      if (t === T.WATER || t === T.DEEP) m.ter[i] = T.BRIDGE;
      const nb = [path[k - 1], path[k + 1]].filter((v) => v != null);
      if (t === T.CLIFF || nb.some((j) => m.hgt[j] !== m.hgt[i] && m.ter[j] !== T.STAIRS)) m.ter[i] = T.STAIRS;
    }
    (m.sanCarved = m.sanCarved || []).push(path);
    return true;
  }
  function fixApproaches(m) {
    let A = fwdGood(m, passAll), carved = 0;
    const ok = (i) => { const c = A.L.comp[i]; return c >= 0 && A.good[c] && A.fwd[c]; };
    for (const w of m.warps || []) {
      if (w.exit) continue;
      const ax = w.x, ay = w.y + 1;
      if (!m.inb(ax, ay)) continue;
      let reach = false; for (let k = 0; k < (w.w || 1); k++) if (m.inb(w.x + k, ay) && ok(m.i(w.x + k, ay))) reach = true;
      if (reach) continue;
      if (!carvePath(m, m.i(ax, ay), ok, 400)) { console.warn('입구 앞길을 낼 수 없다', w.to, w.x, w.y); continue; }
      carved++;
      A = fwdGood(m, passAll);
    }
    if (carved && m.dirtyAll) m.dirtyAll();
    return carved;
  }
  /** 마을끼리: 첫 마을(그린)에서 걸어 가고 걸어 돌아올 수 있는 땅에 모든 마을 광장을 잇는다
   *  (하늘섬처럼 마을에서 뛰어내려 대륙으로 갈 수는 있어도 대륙에서 걸어 올라올 수는 없던 곳).
   *  지역은 이야기 차례대로 열리므로, 그 마을이 열리는 때까지 열린 땅만으로 잇는다 */
  const OPEN_RANK = { green: 0, red: 1, blue: 2, amber: 2, yellow: 3, purple: 4, mist: 4, rainbow: 5, white: 6, gray: 7, black: 8, colorful: 9 };
  /** 칸마다 그 지역이 열리는 차례 (매번 이름으로 찾던 것을 한 번에) */
  function rankArr(m) {
    const RN = G.ow.regName, N = m.w * m.h, a = new Uint8Array(N);
    for (let i = 0; i < N; i++) { const r = OPEN_RANK[RN[i]]; a[i] = r == null ? 99 : r; }
    return a;
  }
  function connectTowns(m) {
    if (!m.overworld || !G.ow || !G.ow.towns || !G.ow.towns.green || !G.ow.regName) return 0;
    const RK = rankArr(m), rank = (i) => RK[i];
    const towns = Object.entries(G.ow.towns).filter(([id, t]) => t.plaza);
    const townRanks = towns.map(([id, t]) => { const p = t.plaza; return m.inb(p.x, p.y) ? RK[m.i(p.x, p.y)] : -1; });
    let carved = 0;
    for (let k = 0; k <= 9; k++) {
      if (k > 0 && !townRanks.includes(k)) continue;
      const pass = (mm, i) => RK[i] <= k && passAll(mm, i);
      const failed = new Set();
      for (let round = 0; round < 6; round++) {
        const A = analyze(m, mainsOf(m), linksOf(m), pass);
        const onTile = (p) => { for (let r = 0; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = p.x + dx, y = p.y + dy; if (m.inb(x, y) && A.L.comp[m.i(x, y)] >= 0) return m.i(x, y); } return -1; };
        const i0 = onTile(G.ow.towns.green.plaza); if (i0 < 0) return carved;
        const c0 = A.L.comp[i0], fw = new Uint8Array(A.L.nc), bk = new Uint8Array(A.L.nc);
        const rev = new Map(); for (const [a, set] of A.J) for (const b of set) { let r = rev.get(b); if (!r) rev.set(b, r = new Set()); r.add(a); }
        for (const [mark, G2] of [[fw, A.J], [bk, rev]]) { const q = [c0]; mark[c0] = 1; while (q.length) { const c = q.pop(); const out = G2.get(c); if (out) for (const b of out) if (!mark[b]) { mark[b] = 1; q.push(b); } } }
        const core = (i) => { const c = A.L.comp[i]; return c >= 0 && fw[c] && bk[c]; };
        const bad = towns.find(([id, t]) => { if (failed.has(id)) return false; const i = onTile(t.plaza); return i >= 0 && rank(i) === k && !core(i); });
        if (!bad) break;
        if (carvePath(m, onTile(bad[1].plaza), core, 900, (j) => rank(j) <= k)) { carved++; console.info('마을 사이 길', bad[0], '열리는 차례', k); }
        else { failed.add(bad[0]); console.warn('마을 사이 길을 낼 수 없다', bad[0]); }
      }
    }
    if (carved && m.dirtyAll) m.dirtyAll();
    return carved;
  }
  /** 한쪽으로만 가는 곳: 그 장까지 열린 땅에서 그린 마을로부터 걸어 · 뛰어내려 닿지만 걸어 돌아올 수 없는 무리
   *  (절벽 아래 웅덩이 땅인데 다른 출구가 아직 닫힌 지역 쪽뿐인 곳 등) → 돌아오는 길(계단 · 다리)을 낸다.
   *  지역은 이야기 차례대로 열리므로 열리는 차례마다, 그때 열린 땅만으로 */
  function fixTraps(m) {
    if (!m.overworld || !G.ow || !G.ow.towns || !G.ow.towns.green || !G.ow.regName) return 0;
    const RK = rankArr(m), rank = (i) => RK[i];
    let carved = 0;
    for (let k = 0; k <= 9; k++) {
      const pass = (mm, i) => RK[i] <= k && passAll(mm, i);
      const failed = new Set();
      for (let round = 0; round < 4; round++) {
        const A = analyze(m, mainsOf(m), linksOf(m), pass), L = A.L;
        const p0 = G.ow.towns.green.plaza; let i0 = -1;
        for (let r = 0; r <= 3 && i0 < 0; r++) for (let dy = -r; dy <= r && i0 < 0; dy++) for (let dx = -r; dx <= r && i0 < 0; dx++) { const x = p0.x + dx, y = p0.y + dy; if (m.inb(x, y) && L.comp[m.i(x, y)] >= 0) i0 = m.i(x, y); }
        if (i0 < 0) return carved;
        const c0 = L.comp[i0], fw = new Uint8Array(L.nc), bk = new Uint8Array(L.nc);
        const rev = new Map(); for (const [a, set] of A.J) for (const b of set) { let r = rev.get(b); if (!r) rev.set(b, r = new Set()); r.add(a); }
        for (const [mark, G2] of [[fw, A.J], [bk, rev]]) { const q = [c0]; mark[c0] = 1; while (q.length) { const c = q.pop(); const out = G2.get(c); if (out) for (const b of out) if (!mark[b]) { mark[b] = 1; q.push(b); } } }
        const core = (i) => { const c = L.comp[i]; return c >= 0 && fw[c] && bk[c]; };
        // 덫 무리마다 한 칸 (닫힌 지역 쪽이 아닌, 가장 가운데에 가까운 칸)
        const first = new Map();
        const wm = warpMask(m);
        for (let i = 0; i < L.comp.length; i++) { const c = L.comp[i]; if (c < 0 || !fw[c] || bk[c] || failed.has(c) || first.has(c)) continue; if (wm[i]) continue; first.set(c, i); }
        if (!first.size) break;
        let n = 0;
        for (const [c, i] of first) {
          if (carvePath(m, i, core, 900, (j) => rank(j) <= k)) { carved++; n++; console.info('한쪽 길 덫에 돌아오는 길', i % m.w, (i / m.w) | 0, '열리는 차례', k); }
          else { failed.add(c); console.warn('덫에서 돌아오는 길을 낼 수 없다', i % m.w, (i / m.w) | 0, '차례', k); }
        }
        if (!n) break;
      }
    }
    if (carved && m.dirtyAll) m.dirtyAll();
    return carved;
  }
  /** 문 칸 표 (문 목록이 바뀌면 다시) */
  function warpMask(m) {
    const ws = m.warps || [], key = ws.length + ':' + m.w + 'x' + m.h;
    if (m._wm && m._wmKey === key && m._wmArr === ws) return m._wm;
    const a = new Uint8Array(m.w * m.h);
    for (const w of ws) for (let y = w.y; y < w.y + (w.h || 1); y++) for (let x = w.x; x < w.x + (w.w || 1); x++) if (m.inb(x, y)) a[m.i(x, y)] = 1;
    m._wm = a; m._wmKey = key; m._wmArr = ws; return a;
  }
  function warpAtTile(m, x, y) { for (const w of m.warps || []) if (x >= w.x && y >= w.y && x < w.x + (w.w || 1) && y < w.y + (w.h || 1)) return w; return null; }

  /* ───────── 오버월드 도로 장애물 & 건물 문 앞 정리 ───────── */
  function isWalkGround(m, tx, ty) {
    if (!m.inb(tx, ty)) return false;
    const i = m.i(tx, ty);
    const p = PROP[m.ter[i]];
    return !!(p && !p.s && !p.h && !m.solidExtra[i]);
  }
  function moveLightNear(m, oldTx, oldTy, newTx, newTy) {
    const ox = oldTx * TS + 8, oy = oldTy * TS + 2;
    const nx = newTx * TS + 8, ny = newTy * TS + 2;
    for (const l of m.lights || []) {
      if (Math.abs(l.x - ox) <= TS && Math.abs(l.y - oy) <= TS) { l.x = nx; l.y = ny; break; }
    }
  }
  function isDoorProtected(b, tx, ty) {
    if (!b || b.doorX == null || b.doorY == null || b.door === false) return false;
    if (b.id === 'sec_green' || b.to === 'sec_green') return false;
    return Math.abs(tx - b.doorX) <= 1 && ty === b.doorY;
  }
  function cleanRoadsAndDoors(m) {
    const res = { roadRemoved: 0, roadMoved: 0, doorCleared: 0, doorMoved: 0, preservedBoulders: 0 };
    if (!m || !m.overworld || !G.ow || !G.ow.roadTiles) return res;
    const RT = G.ow.roadTiles, O = OB.O, DEF = OB.DEF;
    const doorSet = new Set();
    const doorMeta = new Map();
    for (const b of m.buildings || []) {
      if (b.doorX == null || b.doorY == null || b.door === false) continue;
      if (b.id === 'sec_green' || b.to === 'sec_green') continue;
      if (!b.to && !b.style) continue;
      for (const dx of [-1, 0, 1]) {
        const tx = b.doorX + dx, ty = b.doorY;
        if (!m.inb(tx, ty)) continue;
        const k = tx + ',' + ty;
        doorSet.add(k);
        doorMeta.set(k, b);
      }
    }
    const relocate = (tx, ty, oid, preferOutOf) => {
      const z0 = m.H(tx, ty);
      const cands = [];
      for (let r = 1; r <= 2; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) + Math.abs(dy) === 0) continue;
          const nx = tx + dx, ny = ty + dy;
          if (!m.inb(nx, ny)) continue;
          const j = m.i(nx, ny);
          if (RT[j] || doorSet.has(nx + ',' + ny) || m.obj[j] || !isWalkGround(m, nx, ny)) continue;
          if (m.H(nx, ny) !== z0) continue;
          let score = dx * dx + dy * dy;
          if (preferOutOf != null) {
            const outDir = tx < preferOutOf ? -1 : tx > preferOutOf ? 1 : 0;
            if (outDir && Math.sign(dx) === outDir) score -= 0.4;
          }
          cands.push({ nx, ny, score });
        }
      }
      cands.sort((a, b) => a.score - b.score);
      if (!cands.length) return false;
      const { nx, ny } = cands[0];
      m.obj[m.i(nx, ny)] = oid;
      if (oid === O.LAMP) moveLightNear(m, tx, ty, nx, ny);
      return true;
    };
    // 1) 도로 위 고체 오브젝트 정리 (2장 산사태 바위 8개만 절대 보존)
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const i = m.i(x, y);
      if (!RT[i]) continue;
      const oid = m.obj[i];
      if (!oid) continue;
      const d = DEF[oid];
      if (!d || !d.solid) continue;
      if (oid === O.BOULDER && x >= 244 && x <= 249 && y >= 393 && y <= 397) { res.preservedBoulders++; continue; }
      m.obj[i] = 0;
      if (oid === O.LAMP && relocate(x, y, oid, null)) res.roadMoved++;
      else res.roadRemoved++;
    }
    // 2) 일반 건물 문 앞 (doorX ± 1, doorY) 고체 장애물 정리 (sec_green 베는 덤불 제외)
    const movableDoorObjs = new Set([O.LAMP, O.FENCEH, O.FENCEV, O.WALLH, O.WALLV, O.BARREL, O.CRATE, O.POTS, O.PLANTER, O.BENCH]);
    for (const k of doorSet) {
      const [tx, ty] = k.split(',').map(Number);
      const i = m.i(tx, ty);
      const oid = m.obj[i];
      if (!oid) continue;
      const d = DEF[oid];
      if (!d || !d.solid) continue;
      const b = doorMeta.get(k);
      m.obj[i] = 0;
      if (movableDoorObjs.has(oid) && relocate(tx, ty, oid, b ? b.doorX : null)) res.doorMoved++;
      else res.doorCleared++;
    }
    if ((res.roadRemoved || res.roadMoved || res.doorCleared || res.doorMoved) && m.dirtyAll) m.dirtyAll();
    return res;
  }

  /* ───────── 지도마다 한 번: 짓자마자 고친다 ───────── */
  function mainsOf(m) {
    const out = [];
    if (m.overworld && G.ow) for (const t of Object.values(G.ow.towns)) if (t.plaza) out.push([t.plaza.x, t.plaza.y]);
    if (m.entry) out.push([Math.floor(m.entry.x / TS), Math.floor((m.entry.y - 2) / TS)]);
    if (!m.overworld) for (const w of m.warps || []) for (const [dx, dy] of [[0, 0], [0, 1], [0, -1]]) out.push([w.x + dx, w.y + dy]);
    return out;
  }
  function linksOf(m) {
    const out = [];
    for (const sl of m.stairLinks || []) {
      const pick = (p) => { for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = p[0] + dx, y = p[1] + dy; if (m.inb(x, y) && passI(m, m.i(x, y))) return [x, y]; } return p; };
      out.push([pick(sl.pa), pick(sl.pb)]);
    }
    return out;
  }
  const checked = new WeakSet();
  const get0 = G.build.get;
  G.build.get = function (id) {
    const m = get0.apply(this, arguments);
    if (m && !checked.has(m) && !m.indoor && (m.overworld || m.dungeon || m.entry)) {
      checked.add(m);
      try {
        if (m.overworld) m.sanRoads = cleanRoadsAndDoors(m);
        if (m.overworld) m.sanTowns = connectTowns(m);
        if (m.overworld) m.sanTraps = fixTraps(m);
        if (m.overworld) m.sanPaths = fixApproaches(m);
        const r = fixSinks(m, () => mainsOf(m), () => linksOf(m));
        m.san = r.A; m.sanFixed = r.fixed; m.sanLeft = r.left;
      } catch (e) { console.error('sanity', id, e); }
    }
    return m;
  };
  /** 지금 모양으로 다시 본다 (벽이 부서지거나 길이 생긴 뒤) */
  function fresh(m) {
    if (!m || m.indoor) return null;
    if (!m.san || m.sanT == null || G.world.t - m.sanT > 20) { try { m.san = analyze(m, mainsOf(m), linksOf(m)); m.sanT = G.world.t; } catch (e) { return null; } }
    return m.san;
  }

  /* ───────── 땅높이에 세우기 ───────── */
  function zOf(m, e) {
    const tx = Math.floor(e.x / TS), ty = Math.floor((e.y - (e.bh || 6) / 2) / TS);
    return m.H(tx, ty);
  }
  const add0 = G.world.add;
  G.world.add = function (e) {
    const m = G.world.map;
    if (m && e && e !== G.world.player && !e.fly && !e.keepZ && !e.z && e.x != null && (e.npc || e.prop || e.use || e.kind === 'decor' || e.kind === 'stairlink')) {
      const t = m.T(Math.floor(e.x / TS), Math.floor((e.y - 3) / TS));
      if (t !== T.STAIRS) e.z = zOf(m, e);
    }
    return add0.call(this, e);
  };
  // 말 걸기 · 열기: 가만히 선 것은 발밑 땅높이로 본다 (계단 위에서는 높이를 따지지 않는다)
  const cand0 = G.interact.candidates;
  G.interact.candidates = function (p) {
    const m = W().map;
    if (!m) return cand0(p);
    for (const e of W().ents) {
      if (e === p || e.dead || !e.use || e.fly || e.keepZ || e.kind === 'foe' || e.boss) continue;
      e.z = p.onStairs ? (p.z || 0) : zOf(m, e);
    }
    return cand0(p);
  };

  /* ───────── 사람 · 소품이 막힌 칸에 서 있으면 가까운 트인 칸으로 ───────── */
  function freeTile(m, tx, ty) { return m.inb(tx, ty) && passI(m, m.i(tx, ty)) && !m.blocked(tx, ty, NOSWIM); }
  const SWIM = { swim: true };
  function nudge(m, e, r) {
    const tx = Math.floor(e.x / TS), ty = Math.floor((e.y - 3) / TS);
    if (!m.blocked(tx, ty, e.swim || e.inWater ? SWIM : NOSWIM)) return false;     // 물속이 제자리인 이(e.swim · e.inWater)는 그대로
    const z0 = m.H(tx, ty);
    let best = null, bd = 1e9;
    for (let dy = -(r || 3); dy <= (r || 3); dy++) for (let dx = -(r || 3); dx <= (r || 3); dx++) {
      const x = tx + dx, y = ty + dy; if (!freeTile(m, x, y)) continue;
      const d = dx * dx + dy * dy + Math.abs(m.H(x, y) - z0) * 3 + (dy < 0 ? 0.5 : 0);
      if (d < bd) { bd = d; best = [x, y]; }
    }
    if (!best) return false;
    e.x = best[0] * TS + 8; e.y = best[1] * TS + 12; if (e.home) e.home = { x: e.x, y: e.y };
    e.z = zOf(m, e);
    return true;
  }
  function spread(m, e, others) {
    const tx = Math.floor(e.x / TS), ty = Math.floor((e.y - 3) / TS), z0 = m.H(tx, ty);
    let best = null, bd = 1e9;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      if (!dx && !dy) continue;
      const x = tx + dx, y = ty + dy; if (!freeTile(m, x, y) || m.H(x, y) !== z0) continue;
      const px = x * TS + 8, py = y * TS + 12;
      if (others.some((o) => o !== e && !o.dead && Math.abs(o.x - px) < 14 && Math.abs(o.y - py) < 12)) continue;
      if (W().propBlock(px - 5, py - 6, 10, 6, e)) continue;
      const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [px, py]; }
    }
    if (!best) return false;
    e.x = best[0]; e.y = best[1]; if (e.home) e.home = { x: e.x, y: e.y };
    return true;
  }
  /** 문 칸과 다가서는 칸 (픽셀 상자): 들어가는 문은 아래에서, 나가는 문은 위에서 다가선다 */
  function doorRects(m) {
    const out = [];
    for (const w of m.warps || []) {
      const down = w.exit || w.dir === 'down';
      out.push({ x: w.x * TS, y: (down ? w.y - 1 : w.y) * TS, w: (w.w || 1) * TS, h: ((w.h || 1) + 1) * TS });
    }
    return out;
  }
  const hitR = (b, r) => b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;
  function clearDoors(m, Wd) {
    const R = doorRects(m); if (!R.length) return;
    const p = Wd.player;
    for (const e of Wd.ents) {
      if (e === p || e.dead || e.fly || e.script || e.follower || e.boss || e.foe || e.hidden) continue;
      if (e.kind === 'building' || !e.solid || !e.blockBox) continue;
      let b; try { b = e.blockBox(); } catch (err) { continue; }
      if (!b || !R.some((r) => hitR(b, r))) continue;
      const tx = Math.floor(e.x / TS), ty = Math.floor((e.y - 3) / TS), z0 = m.H(tx, ty);
      const ox = e.x - (tx * TS + 8), oy = e.y - (ty * TS + 12);
      let best = null, bd = 1e9;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = tx + dx, y = ty + dy; if (!freeTile(m, x, y) || m.H(x, y) !== z0) continue;
        const nb = { x: b.x + dx * TS, y: b.y + dy * TS, w: b.w, h: b.h };
        if (R.some((r) => hitR(nb, r))) continue;
        if (Wd.propBlock(nb.x, nb.y, nb.w, nb.h, e)) continue;
        const d = dx * dx + dy * dy + (dy < 0 ? 0.3 : 0); if (d < bd) { bd = d; best = [x, y]; }
      }
      if (!best) continue;
      e.x = best[0] * TS + 8 + ox; e.y = best[1] * TS + 12 + oy; if (e.home) e.home = { x: e.x, y: e.y };
    }
  }
  function reachUsables(m, Wd) {
    if (!m.sanAll) {
      const A0 = analyze(m, mainsOf(m), linksOf(m), passAll);
      // 마을에서 걸어 · 뛰어내려 닿는 무리 (good은 「돌아올 수 있는」 무리라 계단 없는 고원도 들어간다)
      const fwd = new Uint8Array(A0.L.nc), q = [];
      for (const [x, y] of mainsOf(m)) { if (!m.inb(x, y)) continue; const c = A0.L.comp[m.i(x, y)]; if (c >= 0 && !fwd[c]) { fwd[c] = 1; q.push(c); } }
      while (q.length) { const c = q.pop(); const out = A0.J.get(c); if (out) for (const b2 of out) if (!fwd[b2]) { fwd[b2] = 1; q.push(b2); } }
      A0.fwd = fwd; m.sanAll = A0;
    }
    const A = m.sanAll, p = Wd.player, R = 30;
    const doors = doorRects(m).map((r) => ({ x: r.x - TS, y: r.y - TS, w: r.w + TS * 2, h: r.h + TS * 2 }));
    const goodAt = (x, y) => { if (!m.inb(x, y)) return false; const c = A.L.comp[m.i(x, y)]; return c >= 0 && A.good[c] && A.fwd[c]; };
    const near = (tx, ty) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (goodAt(tx + dx, ty + dy)) return true; return false; };
    for (const e of Wd.ents) {
      if (e === p || e.dead || e.fly || e.script || e.follower || e.boss || e.foe || e.kind === 'building' || !e.use) continue;
      if (e.inWater || e.swim) continue;
      const tx = Math.floor(e.x / TS), ty = Math.floor((e.y - 3) / TS);
      if (near(tx, ty)) continue;
      let best = null, bd = 1e9;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const d = dx * dx + dy * dy; if (d >= bd) continue;
        const x = tx + dx, y = ty + dy;
        // 둘레 5×3칸이 트인 같은 높이 땅(길목 · 다리 · 계단 · 문 앞이 아닌 곳)이고, 한 칸 안에 다른 소품이 없어야
        // 앞에서 다가설 수 있고 지나가는 길도 막지 않는다
        let open = true;
        for (let yy = y - 1; yy <= y + 1 && open; yy++) for (let xx = x - 2; xx <= x + 2; xx++) {
          if (!goodAt(xx, yy) || !freeTile(m, xx, yy) || m.H(xx, yy) !== m.H(x, y)) { open = false; break; }
          const t = m.T(xx, yy); if (t === T.ROAD || t === T.BRIDGE || t === T.STAIRS) { open = false; break; }
        }
        if (!open) continue;
        const box = { x: (x - 1) * TS, y: (y - 1) * TS, w: TS * 3, h: TS * 3 };
        if (doors.some((r) => hitR(box, r))) continue;
        if (Wd.propBlock(box.x, box.y, box.w, box.h, e)) continue;
        best = [x, y]; bd = d;
      }
      if (!best) continue;
      e.x = best[0] * TS + 8 + (e.x - (tx * TS + 8)); e.y = best[1] * TS + 12 + (e.y - (ty * TS + 12)); if (e.home) e.home = { x: e.x, y: e.y };
      e.z = m.H(best[0], best[1]);
      e.movedReach = true;
    }
  }
  function dedupe(Wd) {
    const byCid = new Map();
    for (const e of Wd.ents) {
      if (e.dead || !e.npc || !e.cid || e.follower) continue;
      const o = byCid.get(e.cid);
      // 이야기가 일부러 멀리 떨어진 두 자리에 세운 사람(하늘섬 · 퍼플의 구름고래 누베처럼 오가는 길잡이)은 둘 다 남긴다
      if (o && e.fromPeople && o.fromPeople && Math.hypot(e.x - o.x, e.y - o.y) > 20 * TS) { byCid.set(e.cid, e); continue; }
      if (o) { if (e.walker && !o.walker) { e.dead = true; continue; } o.dead = true; }   // 길 위의 사람(군상)보다 이야기 자리를 남긴다
      byCid.set(e.cid, e);
    }
    for (const e of Wd.ents) if (e.follower && !e.dead && byCid.has(e.cid)) e.dead = true;
  }
  // 이야기가 사람들을 다시 세울 때도 같은 사람이 둘이 되지 않게
  if (G.story && G.story.refreshPeople) { const rp0 = G.story.refreshPeople; G.story.refreshPeople = function () { const r = rp0.apply(this, arguments); try { dedupe(W()); } catch (e) { /* 무시 */ } return r; }; }
  /** 사람 · 소품 자리 바로잡기: 지도에 들어설 때와, 이야기가 사람들을 다시 세울 때 */
  /** 실내 NPC가 고체 Decor와 동일 타일 또는 blockBox 겹치면 가까운 트인 비출구 바닥 타일로 이동 */
  function fixIndoorNpcDecor(m, Wd) {
    if (!m || !m.indoor) return;
    const decs = Wd.ents.filter((e) => !e.dead && e.kind === 'decor' && e.solid && e.blockBox);
    if (!decs.length) return;
    const exits = new Set();
    if (m.exit) { exits.add(m.exit.x + ',' + m.exit.y); exits.add(m.exit.x + ',' + (m.exit.y - 1)); }
    for (const w of m.warps || []) {
      for (let x = w.x; x < w.x + (w.w || 1); x++) {
        exits.add(x + ',' + w.y);
        exits.add(x + ',' + (w.y - 1));
      }
    }
    const hitsDecor = (npc, px, py) => {
      const ntx = Math.floor(px / TS), nty = Math.floor((py - 3) / TS);
      const nb = { x: px - (npc.bw || 10) / 2, y: py - (npc.bh || 6), w: npc.bw || 10, h: npc.bh || 6 };
      for (const d of decs) {
        const db = d.blockBox();
        if (!db) continue;
        const dtx = Math.floor(d.x / TS), dty = Math.floor((d.y - 3) / TS);
        if (ntx === dtx && nty === dty) return true;
        if (hitR(nb, db)) return true;
      }
      return false;
    };
    const ppl = Wd.ents.filter((e) => e.npc && !e.dead && !e.follower && e !== Wd.player && !e.script && !e.vision);
    for (const npc of ppl) {
      if (!hitsDecor(npc, npc.x, npc.y)) continue;
      const tx0 = Math.floor(npc.x / TS), ty0 = Math.floor((npc.y - 3) / TS);
      let best = null, bd = 1e9;
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
        if (!dx && !dy) continue;
        const tx = tx0 + dx, ty = ty0 + dy;
        if (exits.has(tx + ',' + ty)) continue;
        if (!freeTile(m, tx, ty)) continue;
        const px = tx * TS + 8, py = ty * TS + 12;
        if (hitsDecor(npc, px, py)) continue;
        if (ppl.some((o) => o !== npc && Math.abs(o.x - px) < 14 && Math.abs(o.y - py) < 12)) continue;
        if (Wd.propBlock && Wd.propBlock(px - 5, py - 6, 10, 6, npc)) continue;
        const d = dx * dx + dy * dy + (dy < 0 ? 0.3 : 0);
        if (d < bd) { bd = d; best = [px, py]; }
      }
      if (!best) continue;
      npc.x = best[0]; npc.y = best[1];
      if (npc.home) npc.home = { x: best[0], y: best[1] };
      npc.z = zOf(m, npc);
    }
  }
  function placeFix(m, Wd) {
    const Pp = G.props, p = Wd.player;
    // 같은 사람이 둘: 먼저 선 이를 지운다 · 따라오는 동료와 서 있는 본인이 겹치면 따라오는 쪽을 쉰다
    dedupe(Wd);
    for (const e of Wd.ents) {
      if (e === p || e.dead || e.fly || e.script || e.vision || e.follower) continue;
      if (e.npc || e instanceof Pp.Chest) nudge(m, e, 3);
    }
    // 문 · 동굴 입구와 그 앞 칸을 막고 선 소품 · 사람은 옆으로 비킨다
    clearDoors(m, Wd);
    // 실내 NPC가 고체 가구와 겹치면 가까운 트인 비출구 바닥 타일로 이동
    fixIndoorNpcDecor(m, Wd);
    // 대륙: 계단 없는 고원 · 숲 속에 놓여 끝까지 가도 닿지 못할 명소 · 사람은 가까운 닿는 땅으로
    if (m.overworld) try { reachUsables(m, Wd); clearDoors(m, Wd); } catch (e) { console.error('reachUsables', e); }
    // 앞(남쪽)에서 다가설 수 없는 상자 · 표지판은 옆이나 뒤에서도 열고 읽게
    for (const e of Wd.ents) {
      if (e.dead || e.anyDir || !(e instanceof Pp.Chest || e instanceof Pp.Sign)) continue;
      const tx = Math.floor(e.x / TS), ty = Math.floor((e.y - 3) / TS);
      if (!freeTile(m, tx, ty + 1) || m.H(tx, ty + 1) !== m.H(tx, ty) || Wd.propBlock(tx * TS + 3, (ty + 1) * TS + 6, 10, 6, e)) e.anyDir = true;
    }
    // 한 칸에 겹쳐 선 사람: 뒤에 선 이를 옆 칸으로
    const ppl = Wd.ents.filter((e) => e.npc && !e.dead && !e.follower && e !== p && !e.script);
    for (let a = 1; a < ppl.length; a++) for (let b = 0; b < a; b++) {
      if (Math.abs(ppl[a].x - ppl[b].x) < 12 && Math.abs(ppl[a].y - ppl[b].y) < 10) { spread(m, ppl[a], ppl); break; }
    }
  }
  // 이야기가 사람들을 다시 세울 때(장이 바뀔 때 등)도 같은 바로잡기
  if (G.story && G.story.refreshPeople) { const rp1 = G.story.refreshPeople; G.story.refreshPeople = function () { const r = rp1.apply(this, arguments); try { const Wd = W(); if (Wd.map) placeFix(Wd.map, Wd); } catch (e) { console.error('placeFix', e); } return r; }; }
  const pop0 = G.build.populate;
  G.build.populate = function (m) {
    const r = pop0.apply(this, arguments);
    const Wd = W(), p = Wd.player;
    placeFix(m, Wd);
    if (p) Wd.arrive = { map: m.id, x: p.x, y: p.y };
    return r;
  };

  /* ───────── 막아선 사람은 비켜 준다 ─────────
     (비켜 선 사람 yieldT > 0 은 주인공을 막지 않는다: world.js의 propBlock이 본다) */
  const npcUpd = G.props.NPC.prototype.update;
  G.props.NPC.prototype.update = function (dt, Wd) {
    npcUpd.apply(this, arguments);
    if (this.yieldT > 0) this.yieldT -= dt;
    const p = Wd.player;
    if (!p || G.script.running) return;
    const dx = this.x - p.x, dy = this.y - p.y;
    if (Math.abs(dx) < 16 && Math.abs(dy) < 12 && (p.pushT || 0) > 0.25 && (p.vx * dx + p.vy * dy) > 0) {
      if (!(this.yieldT > 0) && G.cine && G.cine.bubble && Math.random() < 0.5) G.cine.bubble(this, U.pick(['아, 지나가세요', '어이쿠, 먼저 가요', '비켜 줄게요']), { life: 1.4 });
      this.yieldT = 1.6;
    }
  };

  /* ───────── 박힌 주인공 빼내기 ───────── */
  function boxOk(m, p, x, y, z) {
    return m.boxFree(x - p.bw / 2, y - p.bh, p.bw, p.bh, z, p) && !W().propBlock(x - p.bw / 2, y - p.bh, p.bw, p.bh, p);
  }
  function unembed(p, m) {
    for (let r = 2; r <= 40; r += 2) for (let a = 0; a < 16; a++) {
      const x = p.x + Math.cos(a / 16 * Math.PI * 2) * r, y = p.y + Math.sin(a / 16 * Math.PI * 2) * r;
      const tx = Math.floor(x / TS), ty = Math.floor((y - 3) / TS);
      if (!m.inb(tx, ty)) continue;
      const z = m.T(tx, ty) === T.STAIRS ? p.z : m.H(tx, ty);
      if (Math.abs(z - p.z) > 0 && r < 12) continue;
      if (boxOk(m, p, x, y, z)) { p.x = x; p.y = y; G.ent.settle(m, p); p.safe = { x: p.x, y: p.y, z: p.z }; return true; }
    }
    return toGood(p, m, 30);
  }
  /** 가까운 「돌아갈 수 있는 땅」으로 (칸 단위 넓게 찾기) */
  function toGood(p, m, R) {
    const A = fresh(m);
    const tx0 = Math.floor(p.x / TS), ty0 = Math.floor((p.y - 3) / TS);
    let best = null, bd = 1e9;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = tx0 + dx, y = ty0 + dy; if (!m.inb(x, y)) continue;
      const i = m.i(x, y);
      if (!passI(m, i) || m.blocked(x, y, NOSWIM) || m.ter[i] === T.STAIRS) continue;
      if (A) { const c = A.L.comp[i]; if (c < 0 || !A.good[c]) continue; }
      const d = dx * dx + dy * dy; if (d >= bd) continue;
      const px = x * TS + 8, py = y * TS + 12;
      if (!boxOk(m, p, px, py, m.H(x, y))) continue;
      bd = d; best = [px, py];
    }
    if (!best) return false;
    p.x = best[0]; p.y = best[1]; G.ent.settle(m, p); p.safe = { x: p.x, y: p.y, z: p.z };
    if (G.world.snap) G.world.snap();
    return true;
  }
  const pu0 = G.Player.prototype.update;
  G.Player.prototype.update = function (dt, Wd) {
    pu0.apply(this, arguments);
    const m = Wd && Wd.map;
    if (!m || this !== Wd.player || this.noClip || this.hook || this.jump || this.state === 'jump' || this.state === 'fall' || this.state === 'dead' || G.script.running) { this.embT = 0; return; }
    this.embCk = (this.embCk || 0) - dt; if (this.embCk > 0) return; this.embCk = 0.1;
    if (boxOk(m, this, this.x, this.y, this.z)) { this.embT = 0; return; }
    this.embT = (this.embT || 0) + 0.1;
    if (this.embT > 0.4) { this.embT = 0; unembed(this, m); }
  };

  /** 이 자리가 갇힌 곳인가: 닿는 칸이 작고 나갈 문이 없으면 */
  function trapped(m, p) {
    const A = fresh(m); if (!A) return false;
    const i = m.i(Math.floor(p.x / TS), Math.floor((p.y - 3) / TS)), c = A.L.comp[i];
    if (c < 0) return true;
    if (A.good[c]) return false;
    let tot = 0; const seen = new Set([c]), q = [c];
    while (q.length) { const k = q.pop(); tot += A.L.size[k]; if (tot > 400) return false; const s = A.J.get(k); if (s) for (const b of s) if (!seen.has(b)) { seen.add(b); q.push(b); } }
    for (const w of m.warps || []) { const wc = A.L.comp[m.i(w.x, Math.min(m.h - 1, w.y + 1))]; if (seen.has(wc)) return false; }
    return true;
  }

  /* ───────── 이어하기: 막힌 자리 · 갇힌 곳이면 옮긴다 ───────── */
  // game.js는 이 파일 뒤에 붙으므로, 다 불러온 뒤에 감싼다
  Promise.resolve().then(() => { const cont0 = G.game.continueGame; G.game.continueGame = function (save) {
    const r = cont0.apply(this, arguments);
    try {
      let Wd = W(), p = Wd.player, m = Wd.map;
      // 무대(주인공 없이 다른 곳을 비추는 방)에서 이어지면: 마지막으로 걷던 대륙 자리로
      if (m && (m.stage || (m.indoor && !(m.warps || []).length))) {   // 나갈 문이 없는 방(오락기 속 등)도
        const s = S(), lw = s.lastWorld;
        if (m.id === 'arcade_room' && s.arcadeRet && s.arcadeRet.map) G.game.goto(s.arcadeRet.map, s.arcadeRet.x, s.arcadeRet.y, 'down', { fresh: true });   // 오락기 앞으로
        else if (lw && lw.x != null) G.game.goto('world', Math.floor(lw.x) * TS + 8, Math.floor(lw.y) * TS + 12, 'down', { fresh: true });
        else { const rp = s.respawn || { map: 'world', x: (G.ow.towns.green.x + 17) * TS + 8, y: (G.ow.towns.green.y + 12) * TS + 12 }; G.game.goto(rp.map, rp.x, rp.y, 'down', { fresh: true }); }
        Wd = W(); p = Wd.player; m = Wd.map;
      }
      if (p && m) {
        if (!boxOk(m, p, p.x, p.y, p.z)) unembed(p, m);
        if (!m.indoor && trapped(m, p)) toGood(p, m, 80);
        const s = S(); s.x = p.x; s.y = p.y; s.map = m.id;
      }
    } catch (e) { console.error('continue check', e); }
    return r;
  }; });

  /* ───────── 옛 저장: 이름이 겹쳤던 방 ───────── */
  // 그린 · 그레이 쉼터(g_inn) · 잡화점(g_shop), 레드 · 무지개 쉼터(r_inn)가 한 이름을 나눠 쓰던 때의 기록:
  // 마지막으로 걸었던 대륙 자리에서 더 가까운 마을의 방으로 돌려놓는다
  if (G.prog && G.prog.migrate) {
    const mg0 = G.prog.migrate;
    const PAIRS = { g_inn: [['green', 'g_inn'], ['gray', 'gy_inn']], g_shop: [['green', 'g_shop'], ['gray', 'gy_shop']], r_inn: [['red', 'r_inn'], ['rainbow', 'rb_inn']] };
    G.prog.migrate = function (s) {
      s = mg0(s);
      if (s && !s.roomFix1) {
        s.roomFix1 = true;
        const lw = s.lastWorld, T0 = G.ow && G.ow.towns;
        const pick = (id) => {
          const pr = PAIRS[id]; if (!pr || !lw || !T0) return id;
          let best = id, bd = 1e9;
          for (const [tn, rid] of pr) { const t = T0[tn]; if (!t) continue; const d = U.dist(lw.x, lw.y, t.x + t.w / 2, t.y + t.h / 2); if (d < bd) { bd = d; best = rid; } }
          return best;
        };
        if (s.map) s.map = pick(s.map);
        if (s.respawn && s.respawn.map) s.respawn.map = pick(s.respawn.map);
      }
      return s;
    };
    if (G.story && G.story.start) { const st0 = G.story.start; G.story.start = function (s) { s.roomFix1 = true; return st0.apply(this, arguments); }; }
  }

  /* ───────── 빠져나오기 ───────── */
  async function escape(c) {
    const Wd = W(), p = Wd.player, m = Wd.map;
    if (!p || !m) return false;
    const stuck = !boxOk(m, p, p.x, p.y, p.z) || (!m.indoor && trapped(m, p));
    await c.fade(true, { sec: 0.25 });
    let done = false;
    if (stuck) done = toGood(p, m, 60) || unembed(p, m);
    if (!done) {
      const a = Wd.arrive && Wd.arrive.map === m.id ? Wd.arrive : null;
      if (a && U.dist(a.x, a.y, p.x, p.y) > 24) { p.x = a.x; p.y = a.y; G.ent.settle(m, p); done = true; }
      else if (m.entry) { p.x = m.entry.x; p.y = m.entry.y; G.ent.settle(m, p); done = true; }
      else { const rp = S().respawn; if (rp) { G.game.goto(rp.map, rp.x, rp.y, 'down'); done = true; } }
      if (done && !boxOk(m, W().player, W().player.x, W().player.y, W().player.z)) unembed(W().player, W().map);
    }
    const pl = W().player; pl.safe = { x: pl.x, y: pl.y, z: pl.z }; pl.setState('idle');
    if (G.world.snap) G.world.snap();
    await c.fade(false, { sec: 0.35 });
    return done;
  }
  G.sanity = { label, jumps, analyze, fixSinks, cleanRoadsAndDoors, passI, passAll, carvePath, trapped, toGood, unembed, escape, fresh, mainsOf, linksOf };
})();
