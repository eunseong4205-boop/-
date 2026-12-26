/* 연출 엔진: 레터박스 · 암전/섬광 · 장 제목 · 지역 이름 · 말풍선 · 컷인 · 회상 필터
   + 삼차 이징 카메라(panTo · zoomTo · resetCam)
   + 분위기 캔버스 오버레이(setMood: dawn · ember · sea · sand · twilight · festival · snow · eclipse)
   + 타이틀 자막 카드(titleCard)
   + 배우 안무 헬퍼(choreo: walkPath · clash · stepBack · auraBurst · lightPillar) */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u || {
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    dist: (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay),
    norm: (x, y) => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; },
    dir4: (dx, dy, fb) => (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? (fb || 'down') : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')),
  };
  const $ = (id) => (typeof document !== 'undefined' && document && document.getElementById ? document.getElementById(id) : null);
  const W = () => (G && G.world) || null;
  const hasRAF = () => typeof requestAnimationFrame === 'function';
  const easeInOutCubic = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function waitSec(sec) {
    const s = Math.max(0, sec || 0);
    if (s <= 0) return Promise.resolve();
    if (G.script && typeof G.script.wait === 'function') return G.script.wait(s);
    return new Promise((res) => setTimeout(res, Math.min(80, s * 1000)));
  }

  function runFrames(fn) {
    if (G.script && typeof G.script.frames === 'function') return G.script.frames(fn);
    return Promise.resolve();
  }

  const CI = {
    bubbles: [],
    box: false,
    areaT: 0,
    mood: null,
    moodT: 0,
    moodParts: [],
    moodBursts: [],
    pillars: [],
    zoomLock: null,
    _pan: null,
    _zoom: null,
    _titleTimer: null,
  };

  /* ───────── 레터박스 ───────── */
  function letterbox(on) {
    CI.box = !!on;
    const st = $('stage');
    if (st && st.classList) st.classList.toggle('cinema', CI.box);
  }
  function isLetterbox() { return CI.box; }
  function active() { return CI.box; }

  /* ───────── 암전 · 섬광 ───────── */
  function fade(out, o) {
    o = o || {};
    const sec = o.sec == null ? 0.35 : o.sec;
    const f = $('fade');
    if (f) {
      if (f.classList) f.classList.toggle('white', o.col === 'white');
      if (f.style) {
        f.style.transition = 'opacity ' + sec + 's';
        f.style.opacity = out ? '1' : '0';
      }
    }
    const st = $('stage');
    if (st && st.classList) st.classList.toggle('blackout', !!out);
    return waitSec(sec + 0.02);
  }

  function flash(col, sec, a) {
    const f = $('fade');
    if (!f || !f.style) return;
    const dur = sec || 0.3;
    const isWhite = col === '#fff' || col === 'white';
    f.style.transition = 'none';
    if (f.classList) f.classList.toggle('white', isWhite);
    f.style.background = isWhite ? '' : col;
    f.style.opacity = String(a == null ? 0.85 : a);
    const applyOut = () => {
      if (!f.style) return;
      f.style.transition = 'opacity ' + dur + 's';
      f.style.opacity = '0';
      if (typeof setTimeout === 'function') {
        setTimeout(() => { if (f.style) f.style.background = ''; }, dur * 1000 + 50);
      }
    };
    if (hasRAF()) requestAnimationFrame(applyOut);
    else applyOut();
  }

  /* ───────── 장 제목 · 지역 이름 ───────── */
  function chapter(no, title, sub) {
    const el = $('chapter');
    if (!el) return waitSec(0.05);
    const noEl = $('chapter-no'), titleEl = $('chapter-title'), subEl = $('chapter-sub');
    if (noEl) noEl.textContent = no || '';
    if (titleEl) titleEl.textContent = title || '';
    if (subEl) subEl.textContent = sub || '';
    el.hidden = false;
    if (el.classList) {
      el.classList.remove('show');
      if (typeof el.offsetWidth === 'number') void el.offsetWidth;
      el.classList.add('show');
    }
    if (G.audio && G.audio.sfx) G.audio.sfx('chapter');
    return new Promise((res) => {
      let t = 0;
      const done = () => {
        el.hidden = true;
        if (el.classList) el.classList.remove('show');
        res();
      };
      if (G.script && typeof G.script.frames === 'function') {
        G.script.frames((dt) => {
          t += dt;
          if (t > 1.2 && ((G.input && G.input.pressed && G.input.pressed('confirm')) || (G.ui && G.ui.tapped && G.ui.tapped()))) {
            if (G.input && G.input.eat) G.input.eat('confirm');
            return true;
          }
          return t > 4.2;
        }).then(done);
      } else {
        done();
      }
    });
  }

  function area(name, sub) {
    const el = $('area');
    if (!el) return;
    const nEl = $('area-name'), sEl = $('area-sub');
    if (nEl) nEl.textContent = name || '';
    if (sEl) sEl.textContent = sub || '';
    el.hidden = false;
    if (el.style) el.style.animation = 'none';
    if (typeof el.offsetWidth === 'number') void el.offsetWidth;
    if (el.style) el.style.animation = '';
    if (el.classList) {
      el.classList.remove('show');
      if (typeof el.offsetWidth === 'number') void el.offsetWidth;
      el.classList.add('show');
    }
    CI.areaT = 3;
  }

  /* ───────── 타이틀 자막 카드 (시네마틱 전용) ───────── */
  function ensureTitleCardEl() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    let el = $('cine-title-card');
    if (el) return el;
    const st = $('stage');
    if (!st || !st.appendChild) return null;
    el = document.createElement('div');
    el.id = 'cine-title-card';
    el.hidden = true;
    if (el.style) {
      Object.assign(el.style, {
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: '48',
        pointerEvents: 'none',
        textAlign: 'center',
        padding: '16px 32px',
        minWidth: 'min(78%, 460px)',
        background: 'linear-gradient(90deg, rgba(8,6,16,0) 0%, rgba(10,8,20,0.82) 18%, rgba(10,8,20,0.82) 82%, rgba(8,6,16,0) 100%)',
        borderTop: '1px solid rgba(255,224,136,0.42)',
        borderBottom: '1px solid rgba(255,224,136,0.42)',
        color: '#fff8e8',
        opacity: '0',
        transition: 'opacity 0.5s ease',
        fontFamily: "'Galmuri11', monospace",
        textShadow: '0 2px 6px rgba(0,0,0,0.85)',
      });
    }
    st.appendChild(el);
    return el;
  }

  function clearTitleCard() {
    const el = $('cine-title-card');
    if (!el) return;
    if (el.style) el.style.opacity = '0';
    el.hidden = true;
    el.innerHTML = '';
    CI._titleTimer = null;
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  }

  function titleCard(small, main, sub, sec) {
    const dur = Math.max(0.1, sec == null ? 2.6 : sec);
    const el = ensureTitleCardEl();
    if (!el) return waitSec(Math.min(dur, 0.05));
    const sm = small ? '<div style="font-size:12px;letter-spacing:0.22em;color:#f0d080;margin-bottom:6px;opacity:0.9;">' + escHtml(small) + '</div>' : '';
    const mn = main ? '<div style="font-size:24px;font-weight:700;letter-spacing:0.08em;color:#fffdf6;margin-bottom:6px;">' + escHtml(main) + '</div>' : '';
    const sb = sub ? '<div style="font-size:13px;letter-spacing:0.04em;color:#d6d0e4;opacity:0.92;">' + escHtml(sub) + '</div>' : '';
    el.innerHTML = sm + mn + sb;
    el.hidden = false;
    if (el.style) {
      el.style.transition = 'opacity 0.45s ease';
      el.style.opacity = '0';
      if (typeof el.offsetWidth === 'number') void el.offsetWidth;
      el.style.opacity = '1';
    }
    if (G.audio && G.audio.sfx) G.audio.sfx('chapter');
    const token = {};
    CI._titleTimer = token;
    return new Promise((res) => {
      let t = 0;
      let fading = false;
      const done = () => {
        if (CI._titleTimer === token) clearTitleCard();
        res();
      };
      if (G.script && typeof G.script.frames === 'function') {
        G.script.frames((dt) => {
          if (CI._titleTimer !== token) return true;
          t += dt;
          const skip = t > 0.6 && ((G.input && G.input.pressed && G.input.pressed('confirm')) || (G.ui && G.ui.tapped && G.ui.tapped()));
          if (skip && G.input && G.input.eat) G.input.eat('confirm');
          if (!fading && (skip || t >= dur - 0.45)) {
            fading = true;
            if (el.style) el.style.opacity = '0';
          }
          return skip || t >= dur;
        }).then(done);
      } else {
        done();
      }
    });
  }

  /* ───────── 삼차 이징 카메라 제어 ───────── */
  function camCenterNow() {
    const Wd = W();
    if (!Wd || !Wd.cam) return [0, 0];
    const v = Wd.view || { w: 400, h: 216 };
    if (Wd.cam.lock && typeof Wd.cam.lock.x === 'number' && typeof Wd.cam.lock.y === 'number') {
      return [Wd.cam.lock.x, Wd.cam.lock.y];
    }
    return [(Wd.cam.x || 0) + v.w / 2, (Wd.cam.y || 0) + v.h / 2];
  }

  function curTick() {
    const Wd = W();
    return Wd && typeof Wd.tickN === 'number' ? Wd.tickN : -1;
  }

  function isCamAnimating() {
    return !!((CI._pan && !CI._pan.done) || (CI._zoom && !CI._zoom.done));
  }

  function applyCamXY(x, y) {
    const Wd = W();
    if (!Wd || !Wd.cam) return;
    const v = Wd.view || { w: 400, h: 216 };
    let tx = x - v.w / 2;
    let ty = y - v.h / 2;
    if (Wd.map) {
      const TS = (G.tiles && G.tiles.TS) || 16;
      const mw = Wd.map.w * TS, mh = Wd.map.h * TS;
      tx = mw <= v.w ? (mw - v.w) / 2 : U.clamp(tx, 0, mw - v.w);
      ty = mh <= v.h ? (mh - v.h) / 2 : U.clamp(ty, 0, mh - v.h);
    }
    Wd.cam.lock = { x: tx + v.w / 2, y: ty + v.h / 2, speed: 60 };
    Wd.cam.x = tx;
    Wd.cam.y = ty;
  }

  function applyCamZoom(z) {
    const Wd = W();
    if (!Wd || !Wd.cam) return;
    const cz = U.clamp(z, 0.72, 1.85);
    Wd.cam.zoom = cz;
    Wd.cam.zoomTarget = cz;
    Wd.cam.zoomHold = Math.max(Wd.cam.zoomHold || 0, 1.2);
    Wd.cam.zoomSpd = 60;
  }

  function advancePan(job, dt, src) {
    if (!job || job.done) return;
    const tk = curTick();
    if (src === 'cine') {
      if (tk >= 0 && (job.lastTick === tk || job.skipNextCine === tk)) {
        if (job.skipNextCine === tk) job.skipNextCine = -1;
        return;
      }
      if (tk >= 0) job.lastTick = tk;
      job.lastSrc = 'cine';
    } else {
      if (tk >= 0 && job.lastTick === tk && job.lastSrc === 'cine') return;
      if (tk >= 0) { job.lastTick = tk; job.skipNextCine = tk + 1; }
      job.lastSrc = 'script';
    }
    job.t += Math.max(0, dt || 0);
    const k = easeInOutCubic(U.clamp(job.t / job.dur, 0, 1));
    applyCamXY(U.lerp(job.x0, job.x1, k), U.lerp(job.y0, job.y1, k));
    if (job.t >= job.dur) {
      applyCamXY(job.x1, job.y1);
      job.done = true;
      if (CI._pan === job) CI._pan = null;
      if (job.res) { const r = job.res; job.res = null; r(); }
    }
  }

  function advanceZoom(job, dt, src) {
    if (!job || job.done) return;
    const tk = curTick();
    if (src === 'cine') {
      if (tk >= 0 && (job.lastTick === tk || job.skipNextCine === tk)) {
        if (job.skipNextCine === tk) job.skipNextCine = -1;
        return;
      }
      if (tk >= 0) job.lastTick = tk;
      job.lastSrc = 'cine';
    } else {
      if (tk >= 0 && job.lastTick === tk && job.lastSrc === 'cine') return;
      if (tk >= 0) { job.lastTick = tk; job.skipNextCine = tk + 1; }
      job.lastSrc = 'script';
    }
    job.t += Math.max(0, dt || 0);
    const k = easeInOutCubic(U.clamp(job.t / job.dur, 0, 1));
    const cz = U.lerp(job.z0, job.z1, k);
    CI.zoomLock = cz;
    applyCamZoom(cz);
    if (job.t >= job.dur) {
      CI.zoomLock = job.z1;
      applyCamZoom(job.z1);
      job.done = true;
      if (CI._zoom === job) CI._zoom = null;
      if (job.res) { const r = job.res; job.res = null; r(); }
    }
  }

  function panTo(x, y, sec) {
    const Wd = W();
    if (!Wd || !Wd.cam) return Promise.resolve();
    const tx = Number(x) || 0, ty = Number(y) || 0;
    const dur = sec == null ? 0.8 : Math.max(0, sec);
    if (CI._pan && CI._pan.res) { const prev = CI._pan.res; CI._pan.done = true; CI._pan.res = null; prev(); }
    CI._pan = null;
    if (dur <= 0) {
      applyCamXY(tx, ty);
      return Promise.resolve();
    }
    const [x0, y0] = camCenterNow();
    return new Promise((res) => {
      const job = { x0, y0, x1: tx, y1: ty, t: 0, dur, done: false, viaUpdate: false, lastTick: -1, lastSrc: '', skipNextCine: -1, res };
      CI._pan = job;
      if (G.script && typeof G.script.frames === 'function') {
        G.script.frames((dt) => {
          if (job.done || CI._pan !== job) return true;
          if (!job.viaUpdate) advancePan(job, dt, 'script');
          job.viaUpdate = false;
          return job.done;
        });
      }
    });
  }

  function zoomTo(z, sec) {
    const Wd = W();
    if (!Wd || !Wd.cam) return Promise.resolve();
    const tz = U.clamp(Number(z) || 1, 0.72, 1.85);
    const dur = sec == null ? 0.7 : Math.max(0, sec);
    if (CI._zoom && CI._zoom.res) { const prev = CI._zoom.res; CI._zoom.done = true; CI._zoom.res = null; prev(); }
    CI._zoom = null;
    if (dur <= 0) {
      CI.zoomLock = tz;
      applyCamZoom(tz);
      return Promise.resolve();
    }
    const z0 = typeof Wd.cam.zoom === 'number' ? Wd.cam.zoom : 1;
    return new Promise((res) => {
      const job = { z0, z1: tz, t: 0, dur, done: false, viaUpdate: false, lastTick: -1, lastSrc: '', skipNextCine: -1, res };
      CI._zoom = job;
      if (G.script && typeof G.script.frames === 'function') {
        G.script.frames((dt) => {
          if (job.done || CI._zoom !== job) return true;
          if (!job.viaUpdate) advanceZoom(job, dt, 'script');
          job.viaUpdate = false;
          return job.done;
        });
      }
    });
  }

  function clearCamLock() {
    const Wd = W();
    CI.zoomLock = null;
    if (CI._pan && CI._pan.res) { const r = CI._pan.res; CI._pan.done = true; CI._pan.res = null; r(); }
    if (CI._zoom && CI._zoom.res) { const r = CI._zoom.res; CI._zoom.done = true; CI._zoom.res = null; r(); }
    CI._pan = null;
    CI._zoom = null;
    if (Wd && Wd.cam) {
      Wd.cam.lock = null;
      Wd.cam.zoom = 1;
      Wd.cam.zoomTarget = 1;
      Wd.cam.zoomHold = 0;
      Wd.cam.zoomSpd = 7;
    }
  }

  function resetCam(sec) {
    const Wd = W();
    if (!Wd || !Wd.cam) return Promise.resolve();
    const dur = sec == null ? 0 : Math.max(0, sec);
    if (dur <= 0 || !Wd.player) {
      clearCamLock();
      return Promise.resolve();
    }
    const p = Wd.player;
    return Promise.all([
      panTo(p.x, p.y - 12 - (p.jz || 0), dur),
      zoomTo(1, dur),
    ]).then(() => { clearCamLock(); });
  }

  /* ───────── 말풍선 ───────── */
  function toScreen(x, y) {
    const cv = $('cv');
    const Wd = W();
    if (!Wd) return [x, y];
    const s = (G.game && G.game.scale) || 1;
    const v = Wd.view || { w: 400, h: 216 };
    const z = (Wd.cam && Wd.cam.zoom) || 1;
    const hw = v.w / 2, hh = v.h / 2;
    const rcx = Wd.rcx != null ? Wd.rcx : (Wd.cam && Wd.cam.x) || 0;
    const rcy = Wd.rcy != null ? Wd.rcy : (Wd.cam && Wd.cam.y) || 0;
    const lx = hw + (x - rcx - hw) * z;
    const ly = hh + (y - rcy - hh) * z;
    const left = cv && cv.style ? parseFloat(cv.style.left || 0) : 0;
    const top = cv && cv.style ? parseFloat(cv.style.top || 0) : 0;
    return [left + lx * s, top + ly * s];
  }

  function bubble(e, text, o) {
    o = o || {};
    for (const b of CI.bubbles) if (b.e === e) b.t = b.life;
    const host = $('bubbles');
    if (!host || typeof document === 'undefined' || !document.createElement) return null;
    const el = document.createElement('div');
    el.className = 'bub' + (o.kind ? ' ' + o.kind : '');
    el.innerHTML = G.ui && G.ui.markup ? G.ui.markup(text) : escHtml(text);
    host.appendChild(el);
    CI.bubbles.push({ e, el, t: 0, life: o.life || 2.4 });
    return el;
  }

  function clearBubbles() {
    for (const b of CI.bubbles) { if (b.el && b.el.remove) b.el.remove(); }
    CI.bubbles = [];
  }

  /* ───────── 컷인 ───────── */
  function cutin(o) {
    o = o || {};
    const el = $('cutin');
    if (!el || typeof document === 'undefined' || !document.createElement) return waitSec(o.short ? 0.05 : 0.08);
    el.innerHTML = '';
    if (el.classList) el.classList.toggle('mini', !!o.short);
    const band = document.createElement('div');
    band.className = 'band';
    if (o.col && band.style && band.style.setProperty) {
      band.style.setProperty('--cut', o.col);
      if (el.style && el.style.setProperty) el.style.setProperty('--cut', o.col);
    } else if (el.style && el.style.removeProperty) {
      el.style.removeProperty('--cut');
    }
    el.appendChild(band);
    const face = document.createElement('canvas');
    face.className = 'face';
    face.width = 64;
    face.height = 64;
    if (G.portraits && G.portraits.draw) G.portraits.draw(face, o.who === 'hero' ? 'hero' : o.who, o.face || 'angry');
    el.appendChild(face);
    const t = document.createElement('div');
    t.className = 'txt';
    const mk = (s) => (G.ui && G.ui.markup ? G.ui.markup(s) : escHtml(s));
    t.innerHTML = (o.small ? '<small>' + escHtml(o.small) + '</small>' : '') + '<b>' + mk(o.title || '') + '</b>' + (o.sub ? '<span>' + mk(o.sub) + '</span>' : '');
    el.appendChild(t);
    el.hidden = false;
    if (G.audio && G.audio.sfx) G.audio.sfx(o.sfx || 'skill');
    const dur = o.short ? 1.1 : o.sec || 1.8;
    return waitSec(dur).then(() => { el.hidden = true; el.innerHTML = ''; });
  }

  /* ───────── 화면 필터 ───────── */
  function filter(kind) {
    const cv = $('cv');
    if (!cv || !cv.style) return;
    cv.style.filter = kind === 'memory' ? 'sepia(.75) contrast(.95) brightness(.95)'
      : kind === 'dream' ? 'hue-rotate(200deg) saturate(.6) brightness(1.05)'
      : kind === 'void' ? 'grayscale(1) contrast(1.2)'
      : kind === 'red' ? 'sepia(1) hue-rotate(-40deg) saturate(3) brightness(.8)'
      : kind === 'drain' ? 'saturate(.15) brightness(.9) contrast(1.05)'
      : kind === 'half' ? 'saturate(.5)'
      : kind === 'bright' ? 'saturate(1.35) brightness(1.08)'
      : '';
    cv.style.transition = 'filter 1.4s ease';
  }

  /* ───────── 시네마틱 분위기 프리셋 ───────── */
  const MOOD_LIST = new Set(['dawn', 'ember', 'sea', 'sand', 'twilight', 'festival', 'snow', 'eclipse']);
  let _seed = 0x51a7f319;
  function srand() { _seed ^= _seed << 13; _seed ^= _seed >>> 17; _seed ^= _seed << 5; return (_seed >>> 0) / 4294967296; }

  function seedMood(preset) {
    CI.moodParts = [];
    CI.moodBursts = [];
    CI.moodT = 0;
    if (!preset) return;
    _seed = 0x13579bdf ^ preset.charCodeAt(0) * 997 ^ preset.length * 131;
    const count = preset === 'snow' ? 92 : preset === 'sand' ? 84 : preset === 'ember' ? 68 : preset === 'festival' ? 64 : preset === 'twilight' ? 56 : preset === 'dawn' ? 48 : preset === 'sea' ? 46 : 52;
    for (let i = 0; i < count; i++) {
      CI.moodParts.push({
        x: srand(),
        y: srand(),
        s: 0.6 + srand() * 1.9,
        v: 0.25 + srand() * 0.9,
        ph: srand() * Math.PI * 2,
        a: 0.35 + srand() * 0.6,
        c: Math.floor(srand() * 5),
      });
    }
    if (preset === 'festival') {
      for (let i = 0; i < 4; i++) {
        CI.moodBursts.push({ x: 0.16 + srand() * 0.68, y: 0.16 + srand() * 0.32, ph: i * 0.9 + srand() * 0.4, period: 2.8 + srand() * 1.2, col: ['#ffe066', '#ff8ab0', '#8ae8ff', '#c8a0ff'][i % 4] });
      }
    }
  }

  function setMood(preset) {
    const p = preset && MOOD_LIST.has(preset) ? preset : null;
    if (CI.mood === p) return CI.mood;
    CI.mood = p;
    seedMood(p);
    return CI.mood;
  }

  /* ───────── 배우 안무 헬퍼 ───────── */
  function walkPath(ent, pts, speed) {
    if (!ent || !Array.isArray(pts) || !pts.length) return Promise.resolve();
    const sp = speed || 52;
    let idx = 0;
    const normPt = (pt) => Array.isArray(pt) ? [pt[0], pt[1]] : [pt.x, pt.y];
    if (G.presence && G.presence.cancelEnter) G.presence.cancelEnter(ent);
    ent.script = true;
    return new Promise((res) => {
      const step = (dt) => {
        if (!ent || ent.dead || idx >= pts.length) {
          if (ent) { ent.state = 'idle'; ent.vx = ent.vy = 0; ent.script = false; }
          res();
          return true;
        }
        const [tx, ty] = normPt(pts[idx]);
        const d = U.dist(ent.x, ent.y, tx, ty);
        if (d < 2) {
          ent.x = tx; ent.y = ty;
          idx++;
          if (idx >= pts.length) {
            ent.state = 'idle'; ent.vx = ent.vy = 0; ent.script = false;
            res();
            return true;
          }
          return false;
        }
        const [nx, ny] = U.norm(tx - ent.x, ty - ent.y);
        const mv = Math.min(d, sp * Math.max(0.001, dt || 0.016));
        const ox = ent.x, oy = ent.y;
        if (G.ent && G.ent.move && W() && W().map && !ent.noClip) {
          G.ent.move(W().map, ent, nx * mv, ny * mv);
          if (U.dist(ox, oy, ent.x, ent.y) < mv * 0.35) { ent.x = ox + nx * mv; ent.y = oy + ny * mv; }
        } else {
          ent.x += nx * mv;
          ent.y += ny * mv;
        }
        const moved = U.dist(ox, oy, ent.x, ent.y);
        if (moved > 0.15) {
          if (Math.abs(Math.abs(nx) - Math.abs(ny)) >= 0.15) ent.dir = U.dir4(ent.x - ox, ent.y - oy, ent.dir);
          ent.state = 'walk';
          ent.walkT = (ent.walkT || 0) + moved / 46;
          ent.vx = nx * sp;
          ent.vy = ny * sp;
        } else {
          ent.vx = 0;
          ent.vy = 0;
        }
        return false;
      };
      if (G.script && typeof G.script.frames === 'function') {
        G.script.frames(step);
      } else {
        const last = normPt(pts[pts.length - 1]);
        ent.dir = U.dir4(last[0] - ent.x, last[1] - ent.y, ent.dir);
        ent.x = last[0]; ent.y = last[1]; ent.state = 'idle'; ent.vx = ent.vy = 0; ent.script = false;
        res();
      }
    });
  }

  function stepBack(ent, dx, dy) {
    if (!ent || ent.dead) return Promise.resolve();
    const ox = ent.x, oy = ent.y;
    const tx = ox + (dx || 0), ty = oy + (dy || 0);
    const dur = 0.24;
    if (!(G.script && typeof G.script.frames === 'function')) {
      ent.x = tx; ent.y = ty; ent.jz = 0;
      return Promise.resolve();
    }
    if (G.fx && G.fx.dust) G.fx.dust(ox, oy, 5);
    let t = 0;
    return runFrames((dt) => {
      if (!ent || ent.dead) return true;
      t += dt;
      const k = U.clamp(t / dur, 0, 1);
      const e = 1 - Math.pow(1 - k, 3);
      ent.x = U.lerp(ox, tx, e);
      ent.y = U.lerp(oy, ty, e);
      ent.jz = Math.sin(k * Math.PI) * 5;
      if (k >= 1) { ent.jz = 0; return true; }
      return false;
    });
  }

  function auraBurst(ent, col, n) {
    if (!ent) return Promise.resolve();
    const c = col || '#ffe89a';
    const cnt = n || 18;
    const x = ent.x, y = ent.y - 10;
    if (G.fx) {
      if (G.fx.ring) { G.fx.ring(ent.x, ent.y, c, 28, 0.55, 2); G.fx.ring(ent.x, ent.y, '#ffffff', 18, 0.35, 1.5); }
      if (G.fx.sparks) G.fx.sparks(x, y, cnt, c, 105);
      if (G.fx.glow) G.fx.glow(ent.x, ent.y - 8, c, Math.max(8, Math.round(cnt * 0.65)), 38);
      if (G.fx.glowAt) G.fx.glowAt(x, y, 42, c, 0.65, { pulse: true });
    }
    if (G.light && G.light.flare) G.light.flare(x, y, 68, 0.5);
    if (G.audio && G.audio.sfx) G.audio.sfx('skill');
    return waitSec(0.28);
  }

  function lightPillar(x, y, col, sec) {
    const c = col || '#fff0b0';
    const dur = Math.max(0.2, sec == null ? 1.1 : sec);
    CI.pillars.push({ x, y, col: c, t: 0, life: dur, w: 18 });
    if (G.fx) {
      if (G.fx.ring) G.fx.ring(x, y, c, 34, Math.min(0.8, dur * 0.7), 2);
      if (G.fx.glow) G.fx.glow(x, y - 16, c, 18, 52);
      if (G.fx.glowAt) G.fx.glowAt(x, y - 24, 58, c, dur * 0.85, { pulse: true });
      if (G.fx.line) G.fx.line({ kind: 'beam', x1: x, y1: y - 170, x2: x, y2: y, col: c, w: 10, life: dur * 0.9 });
    }
    if (G.light && G.light.flare) G.light.flare(x, y - 12, 90, dur * 0.75);
    if (W() && W().shake) W().shake(2.5, Math.min(0.45, dur * 0.4));
    if (G.audio && G.audio.sfx) G.audio.sfx('chapter');
    return waitSec(Math.min(dur, 0.75));
  }

  function clash(entA, entB, col) {
    const c = col || '#fff2a8';
    if (entA && entB) {
      entA.dir = U.dir4(entB.x - entA.x, entB.y - entA.y, entA.dir);
      entB.dir = U.dir4(entA.x - entB.x, entA.y - entB.y, entB.dir);
    }
    const mx = entA && entB ? (entA.x + entB.x) / 2 : (entA ? entA.x : entB ? entB.x : 0);
    const my = entA && entB ? (entA.y + entB.y) / 2 - 10 : (entA ? entA.y - 10 : entB ? entB.y - 10 : 0);
    flash(c, 0.22, 0.55);
    if (W() && W().shake) W().shake(4.5, 0.26);
    if (W() && W().slowmo) W().slowmo(0.35, 0.25);
    if (G.fx) {
      if (G.fx.slash) { G.fx.slash(mx, my, -0.75, c, 24); G.fx.slash(mx, my, 0.75, '#ffffff', 22); }
      if (G.fx.sparks) G.fx.sparks(mx, my, 24, c, 140);
      if (G.fx.ring) { G.fx.ring(mx, my + 8, c, 26, 0.35, 2); G.fx.ring(mx, my + 8, '#ffffff', 16, 0.22, 1.5); }
      if (G.fx.glowAt) G.fx.glowAt(mx, my, 46, c, 0.32);
    }
    if (G.light && G.light.flare) G.light.flare(mx, my, 82, 0.28);
    if (G.audio && G.audio.sfx) G.audio.sfx('parry');
    return waitSec(0.32);
  }

  /* ───────── 갱신 ───────── */
  function update(dt) {
    const step = Math.max(0, dt || 0);
    CI.moodT += step;

    if (CI._pan && !CI._pan.done) {
      CI._pan.viaUpdate = true;
      advancePan(CI._pan, step, 'cine');
    }
    if (CI._zoom && !CI._zoom.done) {
      CI._zoom.viaUpdate = true;
      advanceZoom(CI._zoom, step, 'cine');
    } else if (CI.zoomLock != null) {
      applyCamZoom(CI.zoomLock);
    }

    for (const pl of CI.pillars) pl.t += step;
    if (CI.pillars.length) CI.pillars = CI.pillars.filter((pl) => pl.t < pl.life);

    for (const b of CI.bubbles) {
      b.t += step;
      const e = b.e;
      if (!e || e.dead || b.t >= b.life) {
        if (b.el && b.el.remove) b.el.remove();
        b.done = true;
        continue;
      }
      const [sx, sy] = toScreen(e.x, e.y - (e.h || 30) - 6 - (e.jz || 0));
      const bw = (b.el && b.el.offsetWidth) || 80;
      const bh = (b.el && b.el.offsetHeight) || 24;
      const st = $('stage');
      const rect = st && typeof st.getBoundingClientRect === 'function' ? st.getBoundingClientRect() : { width: 800, height: 480 };
      const sw = rect.width || 800;
      const x = U.clamp(sx - bw / 2, 4, Math.max(4, sw - bw - 4));
      const y = Math.max(4, sy - bh - 4);
      if (b.el && b.el.style) {
        b.el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
        b.el.style.opacity = b.t > b.life - 0.25 ? String(Math.max(0, (b.life - b.t) / 0.25)) : '1';
      }
    }
    CI.bubbles = CI.bubbles.filter((b) => !b.done);

    if (CI.areaT > 0) {
      CI.areaT -= step;
      if (CI.areaT <= 0) {
        const aEl = $('area');
        if (aEl) aEl.hidden = true;
      }
    }
  }

  /* ───────── 캔버스 분위기 렌더링 ───────── */
  function drawMood(g, w, h) {
    const mood = CI.mood;
    if (!mood) return;
    const t = CI.moodT;
    const P = CI.moodParts;
    const hasGrad = typeof g.createLinearGradient === 'function';
    const hasRad = typeof g.createRadialGradient === 'function';

    g.save();
    if (mood === 'dawn') {
      if (hasGrad) {
        const wash = g.createLinearGradient(0, 0, w, h);
        wash.addColorStop(0, 'rgba(255,228,154,0.22)');
        wash.addColorStop(0.5, 'rgba(255,196,120,0.08)');
        wash.addColorStop(1, 'rgba(60,40,80,0.08)');
        g.fillStyle = wash; g.fillRect(0, 0, w, h);
      }
      // 햇살 빛줄기
      for (let i = 0; i < 6; i++) {
        const bx = w * (0.04 + i * 0.16) + Math.sin(t * 0.4 + i) * 10;
        const bw = 18 + (i % 3) * 10;
        g.fillStyle = 'rgba(255,244,196,' + (0.065 + Math.sin(t * 0.8 + i * 1.3) * 0.025).toFixed(3) + ')';
        if (g.beginPath) {
          g.beginPath(); g.moveTo(bx, 0); g.lineTo(bx + bw, 0); g.lineTo(bx + bw + h * 0.42, h); g.lineTo(bx + h * 0.42, h); g.closePath(); g.fill();
        }
      }
      for (const p of P) {
        const px = ((p.x + t * 0.018 * p.v + Math.sin(t + p.ph) * 0.01) % 1 + 1) % 1 * w;
        const py = ((p.y - t * 0.045 * p.v) % 1 + 1) % 1 * h;
        g.globalAlpha = p.a * (0.55 + Math.sin(t * 2.5 + p.ph) * 0.45);
        g.fillStyle = p.c % 2 ? '#fff4be' : '#ffd27a';
        g.fillRect(Math.round(px), Math.round(py), Math.ceil(p.s), Math.ceil(p.s));
      }
    } else if (mood === 'ember') {
      if (hasGrad) {
        const glow = g.createLinearGradient(0, h, 0, 0);
        glow.addColorStop(0, 'rgba(255,78,24,0.28)');
        glow.addColorStop(0.55, 'rgba(180,36,20,0.08)');
        glow.addColorStop(1, 'rgba(18,6,12,0.16)');
        g.fillStyle = glow; g.fillRect(0, 0, w, h);
      }
      for (const p of P) {
        const sway = Math.sin(t * 2.6 + p.ph) * 0.025;
        const px = ((p.x + sway + t * 0.02 * (p.c % 2 ? 1 : -0.6)) % 1 + 1) % 1 * w;
        const py = ((p.y - t * (0.14 + p.v * 0.22)) % 1 + 1) % 1 * h;
        g.globalAlpha = p.a * (0.5 + 0.5 * Math.sin(t * 6 + p.ph));
        g.fillStyle = p.c === 0 ? '#fff0a0' : p.c === 1 ? '#ff9a3a' : p.c === 2 ? '#ff5228' : '#3a2220';
        const sz = p.c === 3 ? 1 : Math.ceil(p.s);
        g.fillRect(Math.round(px), Math.round(py), sz, sz + (p.c < 2 ? 1 : 0));
      }
    } else if (mood === 'sea') {
      if (hasGrad) {
        const mist = g.createLinearGradient(0, 0, 0, h);
        mist.addColorStop(0, 'rgba(64,148,196,0.14)');
        mist.addColorStop(0.65, 'rgba(120,210,235,0.10)');
        mist.addColorStop(1, 'rgba(18,52,82,0.26)');
        g.fillStyle = mist; g.fillRect(0, 0, w, h);
      }
      // 해무 띠
      for (let i = 0; i < 4; i++) {
        const my = h * (0.28 + i * 0.19) + Math.sin(t * 0.7 + i * 1.4) * 5;
        const mx = ((t * (14 + i * 6)) % (w + 120)) - 120;
        g.globalAlpha = 0.08 + i * 0.02;
        g.fillStyle = '#c8f2ff';
        g.fillRect(Math.round(mx), Math.round(my), w * 0.65, 14 + i * 4);
        g.fillRect(Math.round(mx - w * 0.9), Math.round(my + 3), w * 0.55, 10 + i * 3);
      }
      for (const p of P) {
        const px = ((p.x + t * 0.03 * p.v) % 1 + 1) % 1 * w;
        const py = ((p.y + Math.sin(t * 1.8 + p.ph) * 0.015) % 1 + 1) % 1 * h;
        g.globalAlpha = p.a * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + p.ph)));
        g.fillStyle = p.c % 2 ? '#c4f4ff' : '#6ac8e8';
        g.fillRect(Math.round(px), Math.round(py), Math.ceil(p.s), Math.ceil(p.s * 0.7));
      }
    } else if (mood === 'sand') {
      if (hasGrad) {
        const haze = g.createLinearGradient(0, 0, w, h);
        haze.addColorStop(0, 'rgba(218,168,84,0.22)');
        haze.addColorStop(0.5, 'rgba(196,136,56,0.16)');
        haze.addColorStop(1, 'rgba(110,66,24,0.24)');
        g.fillStyle = haze; g.fillRect(0, 0, w, h);
      }
      for (const p of P) {
        const px = ((p.x + t * (0.34 + p.v * 0.36)) % 1 + 1) % 1 * w;
        const py = ((p.y + t * (0.06 + p.v * 0.05) + Math.sin(t * 3 + p.ph) * 0.012) % 1 + 1) % 1 * h;
        g.globalAlpha = p.a * 0.75;
        g.fillStyle = p.c % 3 === 0 ? '#fff0c0' : p.c % 3 === 1 ? '#e8b85a' : '#c08238';
        const len = 3 + Math.round(p.s * 4);
        g.fillRect(Math.round(px), Math.round(py), len, 1);
      }
    } else if (mood === 'twilight') {
      if (hasGrad) {
        const dusk = g.createLinearGradient(0, 0, 0, h);
        dusk.addColorStop(0, 'rgba(62,24,104,0.26)');
        dusk.addColorStop(0.55, 'rgba(154,68,148,0.14)');
        dusk.addColorStop(1, 'rgba(42,18,62,0.24)');
        g.fillStyle = dusk; g.fillRect(0, 0, w, h);
      }
      for (const p of P) {
        const flutter = Math.sin(t * 2.2 + p.ph) * 0.035;
        const px = ((p.x - t * 0.04 * p.v + flutter) % 1 + 1) % 1 * w;
        const py = ((p.y + t * (0.06 + p.v * 0.06)) % 1 + 1) % 1 * h;
        g.globalAlpha = p.a * 0.88;
        g.fillStyle = p.c === 0 ? '#f0c8ff' : p.c === 1 ? '#c88aff' : p.c === 2 ? '#ffa0dc' : '#fff0ff';
        const rw = 2 + (p.c % 2);
        const rh = 1 + (Math.sin(t * 3 + p.ph) > 0 ? 1 : 0);
        g.fillRect(Math.round(px), Math.round(py), rw, rh);
      }
    } else if (mood === 'festival') {
      if (hasGrad) {
        const warm = g.createLinearGradient(0, 0, 0, h);
        warm.addColorStop(0, 'rgba(40,26,74,0.16)');
        warm.addColorStop(1, 'rgba(255,196,96,0.14)');
        g.fillStyle = warm; g.fillRect(0, 0, w, h);
      }
      // 불꽃놀이 터짐
      for (const b of CI.moodBursts) {
        const cyc = ((t + b.ph) % b.period) / b.period;
        if (cyc > 0.65) continue;
        const k = cyc / 0.65;
        const cx = b.x * w, cy = b.y * h;
        const rad = 8 + k * 34;
        g.globalAlpha = (1 - k) * 0.85;
        g.fillStyle = b.col;
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + b.ph;
          const rx = cx + Math.cos(ang) * rad;
          const ry = cy + Math.sin(ang) * rad + k * k * 8;
          g.fillRect(Math.round(rx), Math.round(ry), 2, 2);
          if (i % 2 === 0) {
            g.fillStyle = '#fff8d0';
            g.fillRect(Math.round(cx + Math.cos(ang) * rad * 0.62), Math.round(cy + Math.sin(ang) * rad * 0.62 + k * 4), 1, 1);
            g.fillStyle = b.col;
          }
        }
      }
      // 금가루
      for (const p of P) {
        const px = ((p.x + Math.sin(t * 1.9 + p.ph) * 0.025) % 1 + 1) % 1 * w;
        const py = ((p.y + t * (0.05 + p.v * 0.08)) % 1 + 1) % 1 * h;
        g.globalAlpha = p.a * (0.5 + 0.5 * Math.sin(t * 5 + p.ph));
        g.fillStyle = p.c === 0 ? '#ffe066' : p.c === 1 ? '#ff9ad0' : p.c === 2 ? '#8ae8ff' : '#fff6d0';
        g.fillRect(Math.round(px), Math.round(py), 2, p.c % 2 ? 1 : 2);
      }
    } else if (mood === 'snow') {
      if (hasGrad) {
        const chill = g.createLinearGradient(0, 0, 0, h);
        chill.addColorStop(0, 'rgba(180,214,244,0.16)');
        chill.addColorStop(1, 'rgba(120,160,210,0.22)');
        g.fillStyle = chill; g.fillRect(0, 0, w, h);
      }
      for (const p of P) {
        const px = ((p.x - t * (0.12 + p.v * 0.14) + Math.sin(t * 2 + p.ph) * 0.015) % 1 + 1) % 1 * w;
        const py = ((p.y + t * (0.12 + p.v * 0.18)) % 1 + 1) % 1 * h;
        g.globalAlpha = p.a * 0.9;
        g.fillStyle = p.c % 3 === 0 ? '#ffffff' : p.c % 3 === 1 ? '#dceeff' : '#b8d8f8';
        const sz = p.s > 1.6 ? 2 : 1;
        g.fillRect(Math.round(px), Math.round(py), sz + (p.v > 0.8 ? 1 : 0), sz);
      }
    } else if (mood === 'eclipse') {
      // 어두운 하늘 + 붉은 코로나
      const ex = w * 0.5, ey = h * 0.28;
      const er = Math.min(w, h) * 0.15;
      const pulse = 1 + Math.sin(t * 2.1) * 0.07;
      if (hasRad) {
        const sky = g.createRadialGradient(ex, ey, er * 0.9, ex, ey, Math.max(w, h) * 0.8);
        sky.addColorStop(0, 'rgba(255,48,74,0.42)');
        sky.addColorStop(0.22, 'rgba(160,18,46,0.28)');
        sky.addColorStop(0.55, 'rgba(18,6,20,0.24)');
        sky.addColorStop(1, 'rgba(4,2,10,0.48)');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);
      }
      if (g.beginPath && g.arc) {
        g.globalAlpha = 0.72;
        g.strokeStyle = '#ff4868';
        g.lineWidth = 3 * pulse;
        g.beginPath(); g.arc(ex, ey, er * pulse, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 0.9;
        g.fillStyle = '#08040e';
        g.beginPath(); g.arc(ex, ey, er * 0.86, 0, Math.PI * 2); g.fill();
      }
      for (const p of P) {
        const ang = p.ph + t * 0.28 * p.v;
        const rr = (0.14 + (p.y * 0.45)) * Math.max(w, h);
        const px = ex + Math.cos(ang) * rr;
        const py = ey + Math.sin(ang) * rr * 0.65;
        g.globalAlpha = p.a * (0.45 + 0.55 * Math.sin(t * 4 + p.ph));
        g.fillStyle = p.c % 3 === 0 ? '#ff6a82' : p.c % 3 === 1 ? '#b87aff' : '#ff2a48';
        g.fillRect(Math.round(px), Math.round(py), 2, 2);
      }
    }
    g.restore();
  }

  function drawPillars(g, w, h) {
    if (!CI.pillars.length) return;
    const Wd = W();
    const rcx = (Wd && (Wd.rcx != null ? Wd.rcx : (Wd.cam && Wd.cam.x))) || 0;
    const rcy = (Wd && (Wd.rcy != null ? Wd.rcy : (Wd.cam && Wd.cam.y))) || 0;
    const z = (Wd && Wd.cam && Wd.cam.zoom) || 1;
    const hw = w / 2, hh = h / 2;
    g.save();
    for (const pl of CI.pillars) {
      const k = pl.t / pl.life;
      const env = k < 0.2 ? k / 0.2 : Math.max(0, 1 - (k - 0.2) / 0.8);
      const sx = hw + (pl.x - rcx - hw) * z;
      const sy = hh + (pl.y - rcy - hh) * z;
      const pw = (pl.w || 18) * (0.6 + env * 0.7) * z;
      g.globalAlpha = env * 0.42;
      g.fillStyle = pl.col;
      g.fillRect(Math.round(sx - pw), 0, Math.round(pw * 2), Math.round(Math.min(h, sy + 6)));
      g.globalAlpha = env * 0.8;
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(sx - pw * 0.3), 0, Math.round(Math.max(2, pw * 0.6)), Math.round(Math.min(h, sy + 2)));
    }
    g.restore();
  }

  /** 캔버스 위 연출 (레터박스 중 분위기 오버레이 + 빛기둥 + 가장자리 비네트) */
  function draw(g, w, h) {
    if (!g) return;
    if (CI.pillars.length) drawPillars(g, w, h);
    if (!CI.box) return;
    if (CI.mood) drawMood(g, w, h);
    if (typeof g.createRadialGradient === 'function') {
      const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.75);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(1, 'rgba(0,0,0,0.36)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
  }

  const choreo = { walkPath, clash, stepBack, auraBurst, lightPillar };

  Object.assign(CI, {
    letterbox, isLetterbox, active, fade, flash, chapter, area,
    bubble, update, clearBubbles, cutin, filter, draw, toScreen,
    panTo, zoomTo, resetCam, isCamAnimating, setMood, titleCard, clearTitleCard, choreo,
  });
  G.cine = CI;
})();
