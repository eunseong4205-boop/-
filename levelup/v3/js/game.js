/* 게임: 부팅 · 캔버스 크기(가로 기본, 세로 대응) · 고정 시간 갱신 루프 · 장면 */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, I = G.input, W = G.world, TL = G.tiles;
  const $ = (id) => document.getElementById(id);

  const GM = { scene: 'boot', acc: 0, last: 0, fps: 60, frames: 0, fpsT: 0, scale: 1 };
  let pendingAutosave = false;
  G.ui = G.ui || { blocking: () => false };
  G.script = G.script || { running: false };

  /* ───────── 캔버스 크기: 세로 216 고정(가로 화면), 세로 화면이면 가로 240 기준 ───────── */
  function resize() {
    const st = $('stage'), cv = $('cv');
    const r = st.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    const aspect = r.width / r.height;
    const portrait = aspect < 1.05;
    // 정수 배율로 화면을 꽉 채운다: 세로 기준 216(가로 화면) · 가로 기준 256(세로 화면)
    let s = portrait ? Math.max(1, Math.round(r.width / 256)) : Math.max(1, Math.round(r.height / 216));
    let LW = Math.ceil(r.width / s), LH = Math.ceil(r.height / s);
    if (!portrait && (LW > 440 || LH > 250)) { LH = 216; LW = U.clamp(Math.round(216 * aspect), 280, 440); s = Math.min(r.width / LW, r.height / LH); }
    if (portrait && (LW > 300 || LH > 380)) { LW = 256; LH = U.clamp(Math.round(256 / aspect), 216, 360); s = Math.min(r.width / LW, r.height / LH); }
    if (cv.width !== LW || cv.height !== LH) { cv.width = LW; cv.height = LH; }
    GM.scale = s;
    const w = Math.round(LW * s), h = Math.round(LH * s);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    cv.style.left = Math.round((r.width - w) / 2) + 'px'; cv.style.top = Math.round((r.height - h) / 2) + 'px';
    GM.redraw = true;
    W.view.w = LW; W.view.h = LH;
    if (W.map) W.snap();
  }

  /* ───────── 루프 ───────── */
  const STEP = 1 / 60;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!GM.last) GM.last = ts;
    let dt = Math.min(0.1, (ts - GM.last) / 1000);
    GM.last = ts;
    GM.acc += dt;
    GM.fpsT += dt; GM.frames++;
    if (GM.fpsT >= 1) { GM.fps = GM.frames; GM.frames = 0; GM.fpsT = 0; }
    let n = 0;
    while (GM.acc >= STEP && n < 4) { tick(STEP); GM.acc -= STEP; n++; }
    if (n === 4) GM.acc = 0;
    // 120Hz 화면에서는 갱신이 없는 프레임이 절반: 바뀐 것이 없으니 다시 그리지 않는다
    if (n > 0 || GM.redraw) { GM.redraw = false; draw(); }
  }
  // 한 갈래가 오류를 내도 나머지(그리기 · 조작 · 이야기)는 계속 돈다: 예전에는 한 곳의 오류가 매 프레임 그리기까지 멈춰 화면이 굳었다
  const errSeen = {};
  function safe(name, fn) { try { fn(); } catch (e) { if (!errSeen[name]) { errSeen[name] = 1; console.error('[' + name + ']', e); } } }
  function syncHudVisibility() {
    const st = $('stage');
    const cineOn = !!(G.cine && G.cine.active && G.cine.active());
    const endingOn = !!(G.story && G.story.inEnding && G.story.inEnding());
    const hudHidden = !!(G.hud && G.hud.hidden);
    const show = GM.scene === 'play' && !!W.map && !!W.player && !cineOn && !endingOn && !hudHidden;
    if (G.hud && typeof G.hud.setVisible === 'function') {
      G.hud.setVisible(show);
    } else {
      const el = $('rpg-hud');
      if (el) el.hidden = !show;
      if (st) st.classList.toggle('has-rpg-hud', show);
    }
    if (st && !show) {
      st.classList.remove('has-boss');
      const mEl = $('rh-mem'); if (mEl && !hudHidden) mEl.hidden = true;
      const maEl = $('rh-mem-arrow'); if (maEl && !hudHidden) maEl.hidden = true;
      const cEl = $('rh-counter'); if (cEl) cEl.hidden = true;
      const miniEl = $('rh-mini-wrap'); if (miniEl) miniEl.hidden = true;
      if (!hudHidden) { const bEl = $('rh-boss'); if (bEl) bEl.hidden = true; }
    }
  }
  function tick(dt) {
    safe('input', () => I.update(dt));
    if (G.script && G.script.update) safe('script', () => G.script.update(dt));
    if (pendingAutosave && !(G.script && (G.script.busy || G.script.running))) safe('flushSave', flushPendingAutosave);
    if (GM.scene === 'play') {
      if (G.ui && G.ui.update) safe('ui', () => G.ui.update(dt));
      let paused = false; safe('paused', () => { paused = !!(G.ui.paused && G.ui.paused()); });
      if (!paused) {
        safe('world', () => W.update(dt));
        if (G.combat) safe('combat', () => G.combat.update(dt));
        if (G.state) G.state.t += dt;
        if (G.ow && G.ow.tick) safe('ow', () => G.ow.tick(dt));
        if (G.story && G.story.tick) safe('story', () => G.story.tick(dt));
        safe('pos', () => trackPos(dt));
      }
      if (G.interact) safe('interact', () => G.interact.update());
      if (G.cine && G.cine.update) safe('cine', () => G.cine.update(dt));
      if (G.hud && G.hud.update) safe('hud', () => G.hud.update(dt));
    } else if (GM.scene === 'title' && G.ui && G.ui.titleUpdate) safe('title', () => G.ui.titleUpdate(dt));
    safe('hudVis', syncHudVisibility);
  }
  function draw() {
    const cv = $('cv'), g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    W.ctx = g;
    if (GM.scene === 'play' && W.map) {
      safe('render', () => W.render(g));
      if (G.cine && G.cine.draw) safe('cine.draw', () => G.cine.draw(g, W.view.w, W.view.h));
      if (G.hud && G.hud.draw) safe('hud.draw', () => G.hud.draw(g, W.view.w, W.view.h));
    } else if (G.ui && G.ui.titleDraw) safe('title.draw', () => G.ui.titleDraw(g, cv.width, cv.height));
    else { g.fillStyle = '#05040a'; g.fillRect(0, 0, cv.width, cv.height); }
    if (GM.debug) { g.fillStyle = '#fff'; g.font = "8px 'Galmuri11'"; g.fillText(GM.fps + 'fps', 4, cv.height - 4); }
  }

  /* ───────── 개발용 시험 지도 ───────── */
  function devMap() {
    const GN = G.gen, O = G.objs.O, T = TL.T;
    const m = new G.GameMap({ id: 'dev', name: '시험 들판', w: 72, h: 52, region: 0 });
    m.ter.fill(T.GRASS);
    GN.ellipse(m, 30, 16, 16, 9, null, 1, 3);
    GN.ellipse(m, 32, 13, 7, 4, null, 2, 5);
    GN.ellipse(m, 55, 36, 9, 6, T.WATER, 0, 7);
    GN.ellipse(m, 55, 36, 5, 3, T.DEEP, 0, 8);
    GN.fill(m, 0, 44, 72, 8, T.SAND, 0);
    GN.ellipse(m, 12, 40, 7, 4, T.DIRT, null, 9);
    GN.cliffs(m);
    GN.stairsBelow(m, 30, 20, 2);
    GN.stairsBelow(m, 32, 15, 1);
    GN.path(m, [[4, 30], [30, 30], [30, 26], [40, 40], [66, 42]], T.DIRT, 2, 'dev');
    GN.clump(m, 0, 0, 72, 44, O.TREE, 0.42, (x, y, t, h) => t === T.GRASS && h === 0, 'forest', 6);
    GN.scatter(m, 0, 0, 72, 44, O.BUSH, 0.02, (x, y, t) => t === T.GRASS, 'bush');
    GN.scatter(m, 0, 0, 72, 44, O.FLOWER, 0.05, (x, y, t) => t === T.GRASS, 'fl');
    GN.scatter(m, 0, 0, 72, 44, O.TALL, 0.06, (x, y, t) => t === T.GRASS, 'tall');
    GN.scatter(m, 0, 0, 72, 52, O.ROCK, 0.01, (x, y, t) => t !== T.WATER && t !== T.DEEP && t !== T.CLIFF, 'rock');
    GN.scatter(m, 0, 44, 72, 8, O.PALM, 0.04, (x, y, t) => t === T.SAND, 'palm');
    GN.scatter(m, 44, 28, 24, 16, O.LILY, 0.12, (x, y, t) => t === T.WATER, 'lily');
    for (let y = 26; y < 34; y++) for (let x = 2; x < 8; x++) m.obj[m.i(x, y)] = 0;
    return m;
  }

  /** 주인공을 전투 · 그리기와 잇는다 */
  function makePlayer(x, y) {
    const s = G.state;
    const p = new G.Player({ x, y });
    p.look = G.story && G.story.heroLook ? G.story.heroLook(s) : { gender: s.gender === 'girl' ? 'girl' : 'boy', hair: s.gender === 'girl' ? 'long' : 'spiky', hc: '#6a4a3a', top: 'tunic', tc: '#3aa84a', eye: '#4a9a6a' };
    p.actions = G.combat.actions;
    p.behindWeapon = () => { if (G.gear && p.dir !== 'up') G.gear.drawCarry(W.ctx, p, W.rcx, W.rcy); if (p.dir === 'up') G.combat.drawWeapon(W.ctx, p, W.rcx, W.rcy); };
    p.onDraw = () => { if (G.gear && p.dir === 'up') G.gear.drawCarry(W.ctx, p, W.rcx, W.rcy); if (p.dir !== 'up') G.combat.drawWeapon(W.ctx, p, W.rcx, W.rcy); };
    return p;
  }

  function startDev() {
    const m = devMap();
    const s = G.state = G.st.fresh('아린', 'boy');
    G.st.give(s, 'sw_wood'); G.st.give(s, 'sh_wood'); G.st.give(s, 'bow'); s.ammo.arrows = 30; G.st.give(s, 'bomb'); G.st.learnSpell(s, 'fire'); G.st.learnSpell(s, 'ice'); G.st.learnSpell(s, 'bolt');
    const p = makePlayer(5 * 16 + 8, 30 * 16 + 12);
    W.player = p; W.ents = [p];
    W.load(m, p.x, p.y, 'right');
    const F = G.foes;
    if (F) { F.spawn('slime', 16 * 16, 30 * 16); F.spawn('slime', 18 * 16, 33 * 16); F.spawn('boar', 22 * 16, 38 * 16); F.spawn('bandit', 26 * 16, 34 * 16); F.spawn('knight', 14 * 16, 36 * 16); F.spawn('bat', 20 * 16, 28 * 16); F.spawn('plant', 10 * 16, 38 * 16); }
    const P = G.props;
    if (P) { W.add(new P.Chest({ x: 7 * 16 + 8, y: 27 * 16 + 12, item: 'potion_r', pid: 'c1' })); W.add(new P.Pot({ x: 3 * 16 + 8, y: 27 * 16 + 12 })); W.add(new P.Pot({ x: 4 * 16 + 8, y: 27 * 16 + 12 })); W.add(new P.Sign({ x: 6 * 16 + 8, y: 33 * 16 + 12, text: '시험 들판. 동쪽: 적들 · 북쪽: 언덕' })); }
    GM.scene = 'play';
  }

  /* ───────── 지도 오가기 ───────── */
  /** 다른 지도로: x, y는 픽셀 */
  function goto(mapId, x, y, dir, o) {
    o = o || {};
    const s = G.state;
    // 화면이 밝은 채로 지도가 바뀌면(장면이 암전을 깜박한 곳) 뚝 바뀌지 않게 검은 화면에서 밝아진다
    if (!o.fresh && GM.scene === 'play' && W.map) {
      const fe = $('fade'), st = $('stage');
      if (fe && st && !st.classList.contains('blackout') && parseFloat(fe.style.opacity || '0') < 0.9) {
        fe.style.transition = 'none'; fe.style.opacity = '1'; void fe.offsetWidth;
        fe.style.transition = 'opacity 0.45s'; fe.style.opacity = '0';
      }
    }
    const m = G.build.get(mapId);
    let p = W.player;
    if (!p || o.fresh) p = W.player = makePlayer(x, y);
    p.look = G.story && G.story.heroLook ? G.story.heroLook(s) : p.look; p.sheet = null;
    p.carry = null; p.hook = null; p.locked = false; p.autoMove = null; p.lantern = p.lantern && !!s.tools.lantern;
    if (p.state !== 'dead') p.setState('idle'); else { p.setState('idle'); }
    p.kx = p.ky = 0; p.inv = Math.max(p.inv, 0.5);
    W.ents = [p];
    if (G.fx) G.fx.clear();
    if (G.cine) G.cine.clearBubbles();
    W.cam.lock = null;
    W.load(m, x, y, dir || p.dir);
    G.build.populate(m);
    s.map = mapId; s.x = x; s.y = y;
    GM.scene = 'play';
    if (!o.keepMusic) { const mus = m.overworld ? null : (typeof m.music === 'function' ? m.music() : m.music); if (mus && G.audio) G.audio.music(mus); }
    if (!m.overworld && m.name && !o.quiet && !m.noCard) G.cine.area(m.name, m.sub || '');
    if (m.onEnter) m.onEnter(m);
    if (m.def && m.def.onEnter) m.def.onEnter(m);
    if (G.story && G.story.onEnter) G.story.onEnter(m);
    if (G.st && typeof G.st.captureSafe === 'function') G.st.captureSafe(s);
    if (G.st && (!s.settings || s.settings.autosave !== false)) {
      if (G.script && (G.script.busy || G.script.running)) {
        pendingAutosave = true;
      } else {
        const savedOk = G.st.save(s, false, 'auto', { silent: true, reason: 'goto' });
        if (savedOk) pendingAutosave = false;
      }
    }
  }
  /* ───────── 처음 대륙을 지을 때: 몇 초 걸리므로 「펼치는 중」을 먼저 그려 보이고 짓는다 ───────── */
  function needsWorld(mapId) { const B = G.build; return !!(B && B.MAPS.world && !B.built.world && (mapId === 'world' || !B.MAPS[mapId])); }
  const nextPaint = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
  async function prepare(mapId) {
    if (!needsWorld(mapId)) return;
    const el = $('loading'); if (el) el.hidden = false;
    await nextPaint();
    try { G.build.get('world'); } finally { if (el) el.hidden = true; }
  }
  /** 문 · 계단 · 동굴 입구 */
  function useWarp(w) {
    if (G.exitLanding) { try { w = G.exitLanding(w) || w; } catch (e) { console.error('[exit landing]', e); } }   // 밖으로 나올 자리 고르기 (world/96c_exits)
    G.script.run(async (c) => {
      c.sfx(w.exit ? 'door' : w.sfx || 'door');
      await c.fade(true, { sec: 0.22 });
      await prepare(w.to);
      const TS = TL.TS;
      let tx = w.tx, ty = w.ty;
      const target = G.build.MAPS[w.to];
      if (tx == null && target) { const m2 = G.build.get(w.to); if (m2.entry) { tx = (m2.entry.x - 8) / TS; ty = (m2.entry.y - 12) / TS; } }
      goto(w.to, tx * TS + 8, ty * TS + 12, w.dir || (w.exit ? 'down' : 'up'));
      if (!G.state.settings || G.state.settings.autosave !== false) {
        if (G.st.save(G.state, true, 'auto', { reason: 'warp' })) pendingAutosave = false;
      }
      await c.fade(false, { sec: 0.22 });
    });
  }
  function newGame(name, gender, diff) {
    const s = G.state = G.st.fresh(name, gender);
    if (diff != null) s.settings.diff = diff;
    W.player = null;
    if (G.story && G.story.start) G.story.start(s);
    else { const t = G.ow.towns.green; goto('world', (t.x + 17) * 16 + 8, (t.y + 12) * 16 + 12, 'down', { fresh: true }); }
  }
  function continueGame(save) {
    const at = save && (save.map ? save.map : save.respawn && save.respawn.map);
    if (needsWorld(at || 'world')) { const el = $('loading'); if (el) el.hidden = false; return nextPaint().then(() => { try { G.build.get('world'); } finally { if (el) el.hidden = true; } continueGame(save); }); }
    G.state = G.prog ? G.prog.migrate(Object.assign(G.st.fresh(), save, { settings: Object.assign(G.st.fresh().settings, save.settings || {}) })) : save;
    W.player = null;
    if (G.audio) { G.audio.unlock(); G.audio.applySettings(); }
    const s = G.state;
    const r = s.map ? s : s.respawn;
    try { goto(r.map || 'world', r.x, r.y, 'down', { fresh: true }); }
    catch (e) { console.error(e); const rp = s.respawn || { map: 'world', x: 99 * 16, y: 182 * 16 }; goto(rp.map, rp.x, rp.y, 'down', { fresh: true }); }
    if (G.story && G.story.onContinue) G.story.onContinue(s);
  }
  async function onDeath(p) {
    G.audio && G.audio.stop(0.6);
    G.audio && G.audio.sfx('faint');
    W.slowmo(0.3, 0.8);
    await G.script.wait(1.4);
    // 쓰러짐의 대가: 위계는 그대로, 이번 위계에서 모은 빛의 정수(빛의 겹)는 0으로
    const s = G.state, d = G.st.derive(s);
    const lost = Math.floor(s.exp || 0); s.exp = 0; s.expLost = (s.expLost || 0) + lost;
    const r = await G.ui.gameOver({ lost, lv: s.lv });
    if (r === 'title') { toTitle(); return; }
    s.hp = Math.min(d.hpMax, 12); s.mp = Math.max(s.mp, d.mpMax * 0.5);
    const rp = respawnPoint(s);
    p.setState('idle'); p.inv = 2;
    G.script.run(async (c) => { await c.fade(true, { sec: 0.01 }); goto(rp.map, rp.x, rp.y, 'down'); await c.wait(0.3); await c.fade(false, { sec: 0.6 }); c.toast('빛이 다시 몸을 채웠다', 'good'); if (lost > 0) c.toast('쓰러진 대가 — 빛의 겹 ' + lost + '을 잃었다 (위계 ' + s.lv + ' 그대로)', 'bad'); });
  }
  /** 쓰러진 뒤 깨어날 곳: 던전이면 그 던전 입구, 들판이면 쓰러진 자리에서 가장 가까운 불 켠 이정표나 열린 마을.
      (예전에는 마지막으로 만진 이정표, 없으면 늘 첫 마을이라 넓은 대륙 반대편에서 깨어나곤 했다) */
  function respawnPoint(s) {
    const m = W.map, p = W.player, TS = 16;
    if (m && m.dungeon && m.entry && G.dungeon.DUN[m.dungeon]) return { map: m.id, x: m.entry.x, y: m.entry.y };
    let wx = null, wy = null;
    if (m && m.overworld && p) { wx = p.x / TS; wy = p.y / TS; }
    else if (s.lastWorld && s.lastWorld.x != null) { wx = s.lastWorld.x; wy = s.lastWorld.y; }
    const cands = [];
    const world = G.build.get('world');
    for (const [n, t] of Object.entries(G.ow.towns || {})) {
      if (!t.plaza || (G.story.regionOpen && !G.story.regionOpen(n))) continue;
      let [x, y] = [t.plaza.x, t.plaza.y + 2];
      if (world.blocked(x, y, {})) { const q = G.ow.near(world, x, y, null, 6); if (q && q[0] != null) [x, y] = q; }
      cands.push({ map: 'world', x: x * TS + 8, y: y * TS + 12 });
    }
    for (const w of Object.values(s.waystones || {})) if (w && w.map === 'world') cands.push({ map: 'world', x: w.x, y: w.y });
    if (s.respawn && s.respawn.map === 'world') cands.push(s.respawn);
    if (wx == null || !cands.length) return s.respawn || cands[0] || { map: 'world', x: (G.ow.towns.green.x + 17) * TS + 8, y: (G.ow.towns.green.y + 12) * TS + 12 };
    let best = cands[0], bd = 1e18;
    for (const c of cands) { const d = (c.x / TS - wx) ** 2 + (c.y / TS - wy) ** 2; if (d < bd) { bd = d; best = c; } }
    return best;
  }
  function autoSaveNow(reason) {
    if (GM.scene !== 'play' || !G.state || !W.map) return false;
    const s = G.state;
    const allow = !s.settings || s.settings.autosave !== false;
    if (!allow) return false;
    if (reason === 'timer' || reason === 'interval') {
      if (G.script && (G.script.busy || G.script.running)) {
        pendingAutosave = true;
        return false;
      }
      const ok = !!(G.st && G.st.save && G.st.save(s, false, 'auto', { label: '자동 저장됨', reason }));
      if (ok) pendingAutosave = false;
      return ok;
    }
    return !!(G.st && typeof G.st.saveOnExit === 'function' ? G.st.saveOnExit(s) : (G.st && G.st.save && G.st.save(s, true, 'auto', { reason: reason || 'exit' })));
  }
  function flushPendingAutosave() {
    if (!pendingAutosave) return false;
    if (GM.scene !== 'play' || !G.state || !W.map) return false;
    const s = G.state;
    if (s.settings && s.settings.autosave === false) { pendingAutosave = false; return false; }
    if (G.script && (G.script.busy || G.script.running)) return false;
    const ok = !!(G.st && G.st.save && G.st.save(s, false, 'auto', { label: '자동 저장됨', reason: 'flush' }));
    if (ok) pendingAutosave = false;
    return ok;
  }
  function toTitle(opts) {
    if (!(opts && opts.skipSave) && GM.scene === 'play' && G.state && W.map) {
      autoSaveNow('exit');
    }
    G.script.queue.length = 0;
    const bt = document.getElementById('bosstag'); if (bt) bt.hidden = true;
    if (G.hud) G.hud.boss = null;
    G.ui.closeDialog();
    W.map = null; W.ents = []; W.player = null;
    GM.scene = 'title';
    syncHudVisibility();
    G.ui.title();
  }
  let posT = 0, autoSaveT = 15;
  function trackPos(dt) {
    posT -= dt;
    if (posT <= 0) {
      posT = 1;
      const p = W.player, s = G.state;
      if (p && W.map && s && p.state !== 'fall' && p.state !== 'jump' && !p.onStairs) {
        const sx = p.safe && Number.isFinite(p.safe.x) ? p.safe.x : (Number.isFinite(p.x) ? p.x : null);
        const sy = p.safe && Number.isFinite(p.safe.y) ? p.safe.y : (Number.isFinite(p.y) ? p.y : null);
        if (sx != null && sy != null) {
          s.x = sx; s.y = sy; s.map = W.map.id;
          if (G.st && typeof G.st.captureSafe === 'function') G.st.captureSafe(s);
        }
      }
    }
    autoSaveT -= dt;
    if (autoSaveT <= 0) {
      autoSaveT = 15;
      autoSaveNow('timer');
    }
  }

  let _saveBound = false;
  let _realSaveTimer = 0;
  function boot(hot) {
    I.bindTouch(); if (I.bindMouse) I.bindMouse();
    if (G.combat) G.combat.makeIcons();
    if (G.ui && G.ui.bindTap) G.ui.bindTap();
    addEventListener('resize', resize);
    addEventListener('orientationchange', () => setTimeout(resize, 200));
    if (!_saveBound) {
      _saveBound = true;
      addEventListener('pagehide', () => autoSaveNow('exit'));
      addEventListener('beforeunload', () => autoSaveNow('exit'));
      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('visibilitychange', () => { if (document.hidden) autoSaveNow('hide'); });
      }
      addEventListener('keydown', (e) => {
        if (!e || e.key !== 'F5') return;
        if (GM.scene !== 'play' || !G.state || !(G.state.map || (W && W.map))) return;
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (G.input && G.input.capturing) return;
        const ok = !!(G.st && typeof G.st.saveNow === 'function'
          ? G.st.saveNow(G.state, 'auto', { label: '빠른 저장 완료', reason: 'quick' })
          : (G.st && G.st.save && G.st.save(G.state, true, 'auto', { label: '빠른 저장 완료', reason: 'quick' })));
        if (ok) {
          pendingAutosave = false;
          if (G.audio && typeof G.audio.sfx === 'function') G.audio.sfx('save');
          if (G.ui && typeof G.ui.toast === 'function') G.ui.toast('빠른 저장 완료 (F5)', 'good', 'quicksave');
          if (G.ui && G.ui.modal && G.ui.modal.tab === 'opt' && typeof G.ui.refresh === 'function') G.ui.refresh();
        } else if (G.ui && typeof G.ui.toast === 'function') {
          G.ui.toast('저장하지 못했다', 'bad', 'quicksave');
        }
      });
      if (typeof setInterval === 'function' && !_realSaveTimer) {
        _realSaveTimer = setInterval(() => {
          if (GM.scene === 'play' && G.state && W.map) autoSaveNow('interval');
        }, 20000);
      }
    }
    resize();
    GM.debug = /debug/.test(location.search) || (hot && hot.debug);
    if (/dev/.test(location.search)) startDev();
    else if (G.game.start) G.game.start(hot);
    else G.ui.title();
    if (G.st && typeof G.st.hydrateFromBackup === 'function') {
      Promise.resolve(G.st.hydrateFromBackup()).then((restored) => {
        if (restored && GM.scene === 'title' && G.ui && typeof G.ui.title === 'function') {
          G.ui.title();
        }
      }).catch(() => {});
    }
    requestAnimationFrame(frame);
  }

  Object.defineProperty(GM, 'pendingAutosave', {
    get: () => pendingAutosave,
    set: (v) => { pendingAutosave = !!v; },
    enumerable: true,
    configurable: true,
  });
  Object.assign(GM, { boot, resize, devMap, startDev, makePlayer, goto, prepare, useWarp, newGame, continueGame, onDeath, toTitle, autoSaveNow, flushPendingAutosave });
  // 다른 모듈이 먼저 G.game에 붙인 것(start 등)을 살리고, 이후로는 같은 객체를 쓴다
  G.game = Object.assign(GM, G.game || {});
})();

(function(){var h=window.claude&&window.claude.hot;var start=function(d){G.game.boot(d||{});};if(h&&h.ready)h.ready(start);else start(h&&h.data||{});})();
