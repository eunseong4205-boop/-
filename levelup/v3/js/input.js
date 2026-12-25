/* 입력: 키보드 · 터치(가상 스틱과 버튼) · 게임패드 · 마우스를 하나의 「동작」으로 모은다.
   기본 프리셋은 modern(WASD+마우스 최적화), classic(기존 J/K/L/U/O/I) 전환과 실시간 키 리매핑을 지원한다.
   매 프레임 I.update()가 눌림 순간(pressed) · 뗀 순간(released) · 누른 시간(t)을 계산한다. */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u;

  const ACTIONS = [
    'up', 'down', 'left', 'right',
    'attack', 'interact', 'dodge',
    'bow', 'wep1', 'wep2', 'wep3',
    'magic', 'skill2', 'special',
    'tool', 'toolNext', 'quick1', 'quick2',
    'menu', 'map', 'cycle', 'cycleL',
    'confirm', 'cancel', 'aimfire',
  ];

  // 프리셋 정의 (키보드 code → 동작 배열)
  const PRESETS = {
    modern: {
      ArrowUp: ['up'], KeyW: ['up'],
      ArrowDown: ['down'], KeyS: ['down'],
      ArrowLeft: ['left'], KeyA: ['left'],
      ArrowRight: ['right'], KeyD: ['right'],
      Space: ['dodge', 'confirm'], ShiftLeft: ['dodge'], ShiftRight: ['dodge'],
      KeyJ: ['attack', 'confirm'], KeyZ: ['attack', 'confirm'], Enter: ['attack', 'confirm'], NumpadEnter: ['attack', 'confirm'],
      KeyF: ['interact'],
      KeyQ: ['magic'], KeyE: ['skill2'], KeyR: ['special'],
      Digit1: ['wep1'], Digit2: ['wep2'], Digit3: ['wep3'],
      Tab: ['bow'],
      KeyC: ['tool'], KeyV: ['toolNext'], KeyX: ['toolNext'],
      Digit4: ['quick1'], Digit5: ['quick2'],
      Escape: ['menu', 'cancel'], KeyI: ['menu'], KeyB: ['menu'], Backspace: ['cancel'],
      KeyM: ['map'],
    },
    classic: {
      ArrowUp: ['up'], KeyW: ['up'],
      ArrowDown: ['down'], KeyS: ['down'],
      ArrowLeft: ['left'], KeyA: ['left'],
      ArrowRight: ['right'], KeyD: ['right'],
      KeyJ: ['attack', 'confirm'], KeyZ: ['attack', 'confirm'], Enter: ['attack', 'confirm'], NumpadEnter: ['attack', 'confirm'],
      Space: ['dodge', 'confirm'], KeyX: ['dodge', 'cancel'],
      KeyK: ['bow'], KeyC: ['bow'],
      KeyL: ['magic'], KeyV: ['magic'],
      KeyU: ['skill2'], KeyR: ['skill2'],
      KeyI: ['tool'], KeyB: ['tool'],
      KeyO: ['special'], KeyF: ['special'],
      KeyQ: ['cycleL'], KeyE: ['cycle'],
      Escape: ['menu', 'cancel'], Tab: ['menu'], Backspace: ['cancel'],
      KeyM: ['map'],
    },
  };

  // 모달 열림 중 전용 오버라이드(전투 중 Q/E/Tab 충돌 방지)
  const MODAL_OVERRIDE = {
    modern: {
      KeyQ: ['cycleL'],
      KeyE: ['cycle'],
      Tab: ['menu'],
    },
    classic: {},
  };

  const PAD = {
    0: ['attack', 'confirm'], 1: ['dodge', 'cancel'], 2: ['bow'], 3: ['magic'],
    4: ['cycleL'], 5: ['tool'], 6: ['cycle'], 7: ['special'],
    8: ['map'], 9: ['menu'], 10: ['skill2'], 11: ['skill2'],
    12: ['up'], 13: ['down'], 14: ['left'], 15: ['right'],
  };

  const CODE_LABEL = {
    Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'RShift',
    ControlLeft: 'Ctrl', ControlRight: 'RCtrl', AltLeft: 'Alt', AltRight: 'RAlt',
    Tab: 'Tab', Escape: 'Esc', Enter: 'Enter', NumpadEnter: 'Enter', Backspace: 'BS',
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
    Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backquote: '`',
  };

  function keyCodeLabel(code) {
    if (!code) return '';
    if (CODE_LABEL[code]) return CODE_LABEL[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'N' + code.slice(6);
    return code;
  }

  // 실행 중 활성 키맵 (참조 유지를 위해 제자리 갱신)
  const KEYS = {};

  const I = {
    st: {}, raw: { key: {}, touch: {}, pad: {}, arrow: {}, mouse: {} }, latch: {},
    // 360° 조준: 마우스 · 오른쪽 스틱 · 버튼 끌기(휴대폰) · 방향키(조준 모드). 없으면 바라보는 쪽 + 자동 조준
    mouse: { x: 0, y: 0, t: -99, inside: false, used: false }, padAim: { x: 0, y: 0 }, touchAim: { x: 0, y: 0, on: false, act: null, keep: 0 }, arrowAim: false, now: 0,
    axisX: 0, axisY: 0, stick: { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 },
    lastSource: 'key', touchMode: false, nav: { dir: null, t: 0, rep: 0 },
    preset: 'modern', keymap: {}, capturing: false, _appliedSig: '',
  };
  for (const a of ACTIONS) I.st[a] = { down: false, pressed: false, released: false, t: 0, eaten: false };

  // 동작별 표시 우선순위 키 찾기용 보조
  const ACTION_ORDER_PREF = {
    modern: {
      up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
      attack: 'KeyJ', interact: 'KeyF', dodge: 'Space',
      bow: 'Tab', wep1: 'Digit1', wep2: 'Digit2', wep3: 'Digit3',
      magic: 'KeyQ', skill2: 'KeyE', special: 'KeyR',
      tool: 'KeyC', toolNext: 'KeyV', quick1: 'Digit4', quick2: 'Digit5',
      menu: 'Escape', map: 'KeyM', cycleL: 'KeyQ', cycle: 'KeyE',
    },
    classic: {
      up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
      attack: 'KeyJ', dodge: 'Space',
      bow: 'KeyK', magic: 'KeyL', skill2: 'KeyU', special: 'KeyO',
      tool: 'KeyI', menu: 'Escape', map: 'KeyM', cycleL: 'KeyQ', cycle: 'KeyE',
    },
  };

  function rebuildKeys() {
    for (const k of Object.keys(KEYS)) delete KEYS[k];
    const base = PRESETS[I.preset] || PRESETS.modern;
    for (const code of Object.keys(base)) {
      KEYS[code] = base[code].slice();
    }
    const km = I.keymap || {};
    for (const act of Object.keys(km)) {
      const code = km[act];
      if (!ACTIONS.includes(act) || !code || typeof code !== 'string') continue;
      if (code === 'Escape' && act !== 'menu' && act !== 'cancel') continue;
      // 기존 다른 키에서 해당 동작 제거 (Escape의 menu/cancel 안전 유지)
      for (const k of Object.keys(KEYS)) {
        if (k === 'Escape' && (act === 'menu' || act === 'cancel')) continue;
        if (KEYS[k].includes(act)) {
          KEYS[k] = KEYS[k].filter((x) => x !== act);
          if (!KEYS[k].length) delete KEYS[k];
        }
      }
      // 대상 키에 동작 부여 (충돌하는 단일 기본 동작은 치워 깔끔한 리매핑 보장)
      if (!KEYS[code]) KEYS[code] = [act];
      else {
        const keep = KEYS[code].filter((x) => (code === 'Escape' && (x === 'menu' || x === 'cancel')) || x === 'confirm' || x === 'cancel' || x === act);
        if (!keep.includes(act)) keep.unshift(act);
        KEYS[code] = keep;
      }
    }
    // 복구 안전 장치: Escape는 항상 메뉴/취소 포함
    if (!KEYS.Escape) KEYS.Escape = ['menu', 'cancel'];
    else {
      if (!KEYS.Escape.includes('menu')) KEYS.Escape.push('menu');
      if (!KEYS.Escape.includes('cancel')) KEYS.Escape.push('cancel');
    }
  }

  function primaryCode(action) {
    if (I.keymap && I.keymap[action]) return I.keymap[action];
    const pref = ACTION_ORDER_PREF[I.preset] || ACTION_ORDER_PREF.modern;
    if (pref[action] && KEYS[pref[action]] && KEYS[pref[action]].includes(action)) return pref[action];
    for (const code of Object.keys(KEYS)) {
      if (KEYS[code].includes(action)) return code;
    }
    return '';
  }

  function keyLabel(action) {
    let code = primaryCode(action);
    if (!code && action === 'interact') code = primaryCode('attack');
    return keyCodeLabel(code);
  }

  function bindKey(action, code) {
    if (!ACTIONS.includes(action) || !code || typeof code !== 'string') return false;
    if (code === 'Escape' && action !== 'menu' && action !== 'cancel') return false;
    I.keymap = I.keymap || {};
    I.keymap[action] = code;
    if (G.state && G.state.settings) {
      G.state.settings.keymap = Object.assign({}, I.keymap);
      G.state.settings.keyPreset = I.preset;
    }
    rebuildKeys();
    syncSig();
    return true;
  }

  function resetKeys() {
    I.keymap = {};
    if (G.state && G.state.settings) {
      G.state.settings.keymap = {};
      G.state.settings.keyPreset = I.preset;
    }
    rebuildKeys();
    syncSig();
  }

  function syncSig() {
    const st = G.state && G.state.settings;
    const p = (st && st.keyPreset) || I.preset || 'modern';
    const km = (st && st.keymap) || I.keymap || {};
    I._appliedSig = p + '|' + JSON.stringify(km);
  }

  function applySettings(s) {
    const st = (s && s.settings) ? s.settings : s;
    if (st) {
      const nextPreset = (st.keyPreset && PRESETS[st.keyPreset]) ? st.keyPreset : 'modern';
      I.preset = nextPreset;
      I.keymap = {};
      if (st.keymap && typeof st.keymap === 'object') {
        for (const [act, code] of Object.entries(st.keymap)) {
          if (ACTIONS.includes(act) && typeof code === 'string' && code) {
            if (code === 'Escape' && act !== 'menu' && act !== 'cancel') continue;
            I.keymap[act] = code;
          }
        }
      }
      I.arrowAim = !!st.arrowAim;
      I.mouseAimOff = st.mouseAim === false;
    } else {
      I.preset = 'modern';
      I.keymap = {};
    }
    rebuildKeys();
    syncSig();
  }

  rebuildKeys();

  function modalOpen() {
    return !!(G.ui && G.ui.modal);
  }

  function choiceOpen() {
    return !!(G.ui && G.ui.ch && G.ui.ch.list && G.ui.ch.list.length);
  }

  function actsForKey(code) {
    // 선택지 열림 중에는 숫자키(1~9)를 무기 전환/빠른 소비와 분리한다
    if (choiceOpen() && /^(?:Digit|Numpad)[1-9]$/.test(code)) return null;
    if (modalOpen()) {
      const ov = MODAL_OVERRIDE[I.preset];
      if (ov && ov[code]) return ov[code];
    }
    return KEYS[code] || null;
  }

  /* ───────── 키보드 ───────── */
  function onKey(e, down) {
    if (I.capturing) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    // 선택지 열림 상태: 숫자키 1~9로 즉시 선택 (전투 1~5 무기/빠른소비와 절대 충돌 없음)
    if (choiceOpen()) {
      const dm = /^(?:Digit|Numpad)([1-9])$/.exec(e.code || '');
      if (dm) {
        if (down) {
          e.preventDefault();
          if (typeof e.stopPropagation === 'function') e.stopPropagation();
          const idx = +dm[1] - 1;
          if (idx < G.ui.ch.list.length && G.ui.ch.t > 0.05 && typeof G.ui.pickChoice === 'function') {
            I.lastSource = 'key';
            G.ui.pickChoice(idx);
          }
        } else {
          clearKeyCode(e.code);
        }
        return;
      }
    }
    const acts = actsForKey(e.code);
    if (!acts) {
      // 모달 전환 중 뗀 키가 남지 않게 해제 확인
      if (!down) clearKeyCode(e.code);
      return;
    }
    e.preventDefault();
    // 방향키 조준 모드: WASD로 걷고 방향키로 겨눠 쏜다 (메뉴에서는 그대로 위아래)
    if (I.arrowAim && e.code.startsWith('Arrow') && !modalOpen()) {
      I.raw.arrow[acts[0]] = down;
      if (down) I.latch['arrow_' + acts[0]] = true; else I.raw.key[acts[0]] = false;
      if (down) {
        const r = I.raw.arrow, x = (r.right ? 1 : 0) - (r.left ? 1 : 0), y = (r.down ? 1 : 0) - (r.up ? 1 : 0);
        if (x || y) { const n = U.norm(x, y); I.lastArrow = { x: n[0], y: n[1], t: I.now }; }
      }
      I.lastSource = 'key';
      if (down && I.touchMode) setTouchMode(false);
      return;
    }
    if (!down) clearKeyCode(e.code);
    for (const a of acts) { I.raw.key[a] = down; if (down) I.latch[a] = true; }
    I.lastSource = 'key';
    if (down && I.touchMode) setTouchMode(false);
  }

  function clearKeyCode(code) {
    const kActs = KEYS[code];
    if (kActs) for (const a of kActs) I.raw.key[a] = false;
    const ov = MODAL_OVERRIDE[I.preset];
    if (ov && ov[code]) for (const a of ov[code]) I.raw.key[a] = false;
  }

  if (typeof addEventListener === 'function') {
    addEventListener('keydown', (e) => {
      if (I.capturing) return;
      if (!e.repeat) onKey(e, true);
      else if (actsForKey(e.code)) {
        const tag = (e.target && e.target.tagName) || '';
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') e.preventDefault();
      }
    });
    addEventListener('keyup', (e) => onKey(e, false));
    addEventListener('blur', () => { I.raw.key = {}; I.raw.touch = {}; I.raw.arrow = {}; I.raw.mouse = {}; I.stick.active = false; I.touchAim.on = false; });
  }

  /* ───────── 마우스: 움직이면 그쪽을 겨눈다 · 왼쪽 = 공격 · 오른쪽 = 스킬 1 · Shift+오른쪽/사이드 = 스킬 2 · 가운데 = 도구(modern)/무기순환(classic) · 바퀴 = 무기 순환 ───────── */
  function mouseBtnAction(e) {
    if (e.button === 0) return 'attack';
    if (e.button === 2) return e.shiftKey ? 'skill2' : 'magic';
    if (e.button === 1) return I.preset === 'modern' ? 'tool' : 'bow';
    if (e.button === 3 || e.button === 4) return 'skill2';
    return null;
  }

  function bindMouse() {
    const cv = document.getElementById('cv'), stage = document.getElementById('stage');
    if (!cv || !stage) return;
    const mine = (e) => e.pointerType === 'mouse' && e.target === cv;
    stage.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const M = I.mouse; M.x = e.clientX; M.y = e.clientY; M.inside = true;
      if (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) > 0 || !M.used) { M.t = I.now; M.used = true; }
    });
    stage.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') I.mouse.inside = false; });
    cv.addEventListener('pointerdown', (e) => {
      if (!mine(e)) return;
      e.preventDefault();
      const M = I.mouse; M.x = e.clientX; M.y = e.clientY; M.t = I.now; M.used = true; M.inside = true;
      const a = mouseBtnAction(e);
      if (!a) return;
      I.raw.mouse[a] = true; I.latch[a] = true; I.lastSource = 'mouse';
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 무시 */ }
    });
    const up = (e) => {
      if (e.pointerType !== 'mouse') return;
      if (e.button === 2) { I.raw.mouse.magic = false; I.raw.mouse.skill2 = false; return; }
      if (e.button === 1) { I.raw.mouse.tool = false; I.raw.mouse.bow = false; return; }
      const a = mouseBtnAction(e);
      if (a) I.raw.mouse[a] = false; else I.raw.mouse = {};
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', () => { I.raw.mouse = {}; });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    // 옆 단추(스킬 2) · 가운데 단추가 브라우저 탐색/자동스크롤이 되지 않게
    for (const ev of ['mouseup', 'mousedown', 'auxclick']) {
      cv.addEventListener(ev, (e) => { if (e.button === 1 || e.button === 3 || e.button === 4) e.preventDefault(); });
    }
    let wheelAt = -9;
    cv.addEventListener('wheel', (e) => {
      if (modalOpen()) return;
      e.preventDefault();
      if (I.now - wheelAt > 0.18) { wheelAt = I.now; I.latch.bow = true; }
    }, { passive: false });
  }

  /** 마우스 조준이 살아 있나: 화면 안에서 최근 30초 안에 움직였거나 눌렀다 (터치 모드 · 설정 끔이면 아니다) */
  function mouseAimOn() {
    const M = I.mouse;
    if (!M.used || !M.inside || I.touchMode || I.mouseAimOff) return false;
    return I.now - M.t < 30 || !!(I.raw.mouse.attack || I.raw.mouse.magic);
  }
  /** 직접 겨눈 방향 — {x, y, src} (마우스는 화면 좌표 mx · my를 함께), 없으면 null */
  function aimDir() {
    const T = I.touchAim;
    if (T.on || T.keep > 0) return { x: T.x, y: T.y, src: 'touch' };
    if (U.len(I.padAim.x, I.padAim.y) > 0.35) { const n = U.norm(I.padAim.x, I.padAim.y); return { x: n[0], y: n[1], src: 'pad' }; }
    if (I.arrowAim) {
      const r = I.raw.arrow; const x = (r.right ? 1 : 0) - (r.left ? 1 : 0), y = (r.down ? 1 : 0) - (r.up ? 1 : 0);
      if (x || y) { const n = U.norm(x, y); I.lastArrow = { x: n[0], y: n[1], t: I.now }; return { x: n[0], y: n[1], src: 'arrow' }; }
      if (I.lastArrow && I.now - I.lastArrow.t < 0.25) return { x: I.lastArrow.x, y: I.lastArrow.y, src: 'arrow' };
    }
    if (mouseAimOn()) return { mx: I.mouse.x, my: I.mouse.y, src: 'mouse' };
    return null;
  }

  /* ───────── 터치: 가상 스틱 (왼쪽) · 버튼 (오른쪽) ───────── */
  function setTouchMode(on) {
    if (I.touchMode === on && document.documentElement.classList.contains('touch') === on) return;
    I.touchMode = on;
    document.documentElement.classList.toggle('touch', on);
    if (G.game && G.game.resize) requestAnimationFrame(() => G.game.resize());
  }
  if (typeof addEventListener === 'function') {
    addEventListener('pointerdown', (e) => { if ((e.pointerType === 'touch' || e.pointerType === 'pen') && !I.touchMode) { setTouchMode(true); I.lastSource = 'touch'; } }, true);
  }
  function stickEl() { return document.getElementById('stick'); }
  function bindTouch() {
    const zone = document.getElementById('stickzone');
    if (!zone) return;
    const knob = document.getElementById('knob');
    const R = 34;
    const move = (e) => {
      const s = I.stick;
      let dx = e.clientX - s.ox, dy = e.clientY - s.oy;
      const l = U.len(dx, dy);
      if (l > R) { dx *= R / l; dy *= R / l; }
      s.x = dx / R; s.y = dy / R;
      if (knob) knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    };
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (I.stick.active) return;
      setTouchMode(true); I.lastSource = 'touch';
      const s = I.stick; s.active = true; s.id = e.pointerId;
      const st = stickEl();
      const zr = zone.getBoundingClientRect();
      s.ox = U.clamp(e.clientX, zr.left + R + 6, zr.right - R - 6); s.oy = U.clamp(e.clientY, zr.top + R + 6, zr.bottom - R - 6);
      if (st) { st.style.left = (s.ox - zr.left) + 'px'; st.style.top = (s.oy - zr.top) + 'px'; st.classList.add('on'); }
      try { zone.setPointerCapture(e.pointerId); } catch (_) { /* 무시 */ }
      move(e);
    });
    zone.addEventListener('pointermove', (e) => { if (I.stick.active && e.pointerId === I.stick.id) move(e); });
    const up = (e) => {
      if (e.pointerId !== I.stick.id) return;
      const s = I.stick; s.active = false; s.x = 0; s.y = 0; s.id = null;
      if (knob) knob.style.transform = '';
      const st = stickEl(); if (st) st.classList.remove('on');
    };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    const AIMABLE = { attack: 'now', magic: 'release', skill2: 'release', special: 'release' };
    document.querySelectorAll('[data-act]').forEach((b) => {
      const acts = b.dataset.act.split(' ');
      const mode = AIMABLE[acts[0]] || null;
      let o = null;
      const set = (v) => { for (const a of acts) { I.raw.touch[a] = v; if (v) I.latch[a] = true; } b.classList.toggle('on', v); };
      const drag = (e) => {
        if (!o || e.pointerId !== o.id) return;
        const dx = e.clientX - o.x, dy = e.clientY - o.y, l = U.len(dx, dy);
        if (l > 12) { o.moved = true; Object.assign(I.touchAim, { x: dx / l, y: dy / l, on: true, act: acts[0], len: Math.min(1, l / 70) }); }
        else if (o.moved) I.touchAim.on = false;
      };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); setTouchMode(true); I.lastSource = 'touch';
        if (mode) { o = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; I.touchAim.on = false; I.touchAim.act = acts[0]; }
        if (mode === 'release') b.classList.add('on'); else set(true);
        try { b.setPointerCapture(e.pointerId); } catch (_) { /* 무시 */ }
      });
      b.addEventListener('pointermove', drag);
      const end = (fire) => {
        if (mode === 'release') { b.classList.remove('on'); if (fire && o) { for (const a of acts) I.latch[a] = true; } }
        else set(false);
        if (o && o.moved && I.touchAim.on) { I.touchAim.on = false; I.touchAim.keep = 0.12; }
        else if (o) { I.touchAim.on = false; I.touchAim.keep = 0; }
        o = null;
      };
      b.addEventListener('pointerup', () => end(true));
      b.addEventListener('pointercancel', () => end(false));
      b.addEventListener('lostpointercapture', () => { if (o) end(mode !== 'release'); else if (!mode) set(false); });
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  /* ───────── 게임패드 ───────── */
  function pollPad() {
    I.raw.pad = {};
    const pads = (typeof navigator !== 'undefined' && navigator.getGamepads) ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected) continue;
      for (const k in PAD) if (p.buttons[k] && p.buttons[k].pressed) { for (const a of PAD[k]) I.raw.pad[a] = true; I.lastSource = 'pad'; }
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      if (Math.abs(ax) > 0.25 || Math.abs(ay) > 0.25) { I.padX = ax; I.padY = ay; I.lastSource = 'pad'; } else { I.padX = 0; I.padY = 0; }
      const rx = p.axes[2] || 0, ry = p.axes[3] || 0;
      if (U.len(rx, ry) > 0.35) { I.padAim.x = rx; I.padAim.y = ry; I.lastSource = 'pad'; } else { I.padAim.x = 0; I.padAim.y = 0; }
      return;
    }
    I.padX = 0; I.padY = 0; I.padAim.x = 0; I.padAim.y = 0;
  }

  /* ───────── 매 프레임 ───────── */
  function update(dt) {
    I.now += dt;
    const st0 = G.state && G.state.settings;
    if (st0) {
      const sig = (st0.keyPreset || 'modern') + '|' + JSON.stringify(st0.keymap || {});
      if (sig !== I._appliedSig) applySettings(st0);
    }
    I.arrowAim = !!(st0 && st0.arrowAim);
    I.mouseAimOff = !!(st0 && st0.mouseAim === false);
    if (!I.arrowAim) I.raw.arrow = {};
    if (I.touchAim.keep > 0) I.touchAim.keep -= dt;
    pollPad();
    let x = 0, y = 0;
    const k = I.raw.key, p = I.raw.pad;
    if (k.left || p.left) x -= 1; if (k.right || p.right) x += 1; if (k.up || p.up) y -= 1; if (k.down || p.down) y += 1;
    if (x || y) { const n = U.norm(x, y); x = n[0]; y = n[1]; }
    if (I.padX || I.padY) { x = I.padX; y = I.padY; }
    if (I.stick.active) {
      const l = U.len(I.stick.x, I.stick.y);
      if (l > 0.18) { x = I.stick.x; y = I.stick.y; if (l > 1) { x /= l; y /= l; } } else { x = 0; y = 0; }
    }
    I.axisX = x; I.axisY = y;
    for (const a of ACTIONS) {
      const s = I.st[a];
      let v = !!(k[a] || I.raw.touch[a] || p[a] || I.latch[a] || I.raw.mouse[a] || I.raw.arrow[a] || I.latch['arrow_' + a]);
      if (a === 'aimfire') { const r = I.raw.arrow; v = !!(I.arrowAim && (r.up || r.down || r.left || r.right || I.latch.arrow_up || I.latch.arrow_down || I.latch.arrow_left || I.latch.arrow_right)); }
      if (a === 'up') v = v || y < -0.6; else if (a === 'down') v = v || y > 0.6; else if (a === 'left') v = v || x < -0.6; else if (a === 'right') v = v || x > 0.6;
      s.pressed = v && !s.down;
      s.released = !v && s.down;
      if (s.pressed) { s.t = 0; s.eaten = false; }
      else if (v) s.t += dt;
      s.down = v;
      if (s.released) s.eaten = false;
    }
    I.latch = {};
    const nd = ['up', 'down', 'left', 'right'].find((d) => I.st[d].down) || null;
    if (nd !== I.nav.dir) { I.nav.dir = nd; I.nav.t = 0; I.nav.rep = nd ? 1 : 0; }
    else if (nd) { I.nav.t += dt; I.nav.rep = 0; if (I.nav.t > 0.34) { I.nav.t -= 0.09; I.nav.rep = 1; } }
  }

  /** 이번 프레임에 막 눌렸나 (먹힌 입력은 무시) */
  I.pressed = (a) => { const s = I.st[a]; return !!(s && s.pressed && !s.eaten); };
  I.down = (a) => { const s = I.st[a]; return !!(s && s.down && !s.eaten); };
  I.released = (a) => { const s = I.st[a]; return !!(s && s.released && !s.eaten); };
  I.held = (a) => { const s = I.st[a]; return s && s.down && !s.eaten ? s.t : 0; };
  /** 한 번 쓴 입력은 먹어서 다른 곳에서 다시 쓰지 않게 */
  I.eat = (...as) => { for (const a of as) { const s = I.st[a]; if (s) s.eaten = true; } };
  I.eatAll = () => { for (const a of ACTIONS) I.st[a].eaten = true; };
  /** 메뉴용 방향 (반복 포함) */
  I.nav4 = () => (I.nav.rep ? I.nav.dir : null);
  I.clear = () => { I.raw.key = {}; I.raw.touch = {}; I.raw.arrow = {}; I.raw.mouse = {}; I.touchAim.on = false; I.touchAim.keep = 0; I.latch = {}; for (const a of ACTIONS) Object.assign(I.st[a], { down: false, pressed: false, released: false, t: 0 }); };

  Object.assign(I, {
    update, bindTouch, bindMouse, setTouchMode, ACTIONS, aimDir, mouseAimOn,
    PRESETS, KEYS, bindKey, resetKeys, keyLabel, keyCodeLabel, applySettings, onKey, choiceOpen,
  });
  // 처음 화면이 닿기 전에도 터치 기기라면 터치 모드
  if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) {
    document.documentElement.classList.add('touch');
    I.touchMode = true;
  }
  G.input = I;
})();
