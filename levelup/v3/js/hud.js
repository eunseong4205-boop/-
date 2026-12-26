/* 화면 위 정보: 하트 · MP · 필살 게이지 · 위계와 빛의 겹 · 골드 · 장착한 무기/스킬/도구/빠른소비 · 기력 고리 · 보스 체력 · 작은 지도 · 피격 붉은 테 */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, X = G.gfx, TL = G.tiles;
  const TS = TL.TS;
  const H = { hurtT: 0, readyT: 0, boss: null, bossShow: 0, expShow: 0, lastExp: 0, lastLv: 0, mini: null, miniT: 0, hidden: false, goldShow: 0, lastGold: 0 };
  const touch = () => document.documentElement.classList.contains('touch');
  const kLbl = (a, fb) => {
    if (G.input && typeof G.input.keyLabel === 'function') {
      const v = G.input.keyLabel(a);
      if (v) return v;
      if (G.input.preset === 'classic') return '';
    }
    return fb;
  };

  /* ───────── 아이콘 ───────── */
  const ICON = {};
  function icon(id) {
    if (ICON[id]) return ICON[id];
    const b = X.brush(12, 12);
    const P = (rows, pal) => b.stamp(0, 0, rows, pal);
    switch (id) {
      case 'heart': P(['            ', ' rrr  rrr   ', 'rwwrrrrrrr  ', 'rwrrrrrrrr  ', 'rrrrrrrrrr  ', ' rrrrrrrr   ', '  rrrrrr    ', '   rrrr     ', '    rr      '], { r: '#ff3a5a', w: '#ffc8d0' }); break;
      case 'bow': P(['      bbb   ', '     b   s  ', '    b     s ', '   b      s ', '  b  aaaaaA', '   b      s ', '    b     s ', '     b   s  ', '      bbb   '], { b: '#a86a3a', s: '#e8e0cc', a: '#c8b890', A: '#e8e8f0' }); break;
      case 'arrows': P(['   A        ', '  AAA       ', '   a   A    ', '   a  AAA   ', '   a   a    ', '   a   a    ', '  f f  a    ', '      f f   '], { a: '#8a5a30', A: '#e8e8f0', f: '#e8e0cc' }); break;
      case 'bomb': P(['       y    ', '      o     ', '     o      ', '   kkkk     ', '  kwkkkk    ', ' kwkkkkkk   ', ' kkkkkkkk   ', ' kkkkkkkk   ', '  kkkkkk    ', '   kkkk     '], { k: '#2a2a4a', w: '#8a8ab8', o: '#8a6a3a', y: '#ffd84a' }); break;
      case 'hook': P(['    cccc    ', '   c    c   ', '   c    c   ', '       c    ', '      c     ', '     c      ', '    c       ', '   c        ', '  ll        ', ' ll         ', 'll          '], { c: '#d8d8e8', l: '#8a6a4a' }); break;
      case 'lantern': P(['    kk      ', '   k  k     ', '  kkkkkk    ', '  kyyyyk    ', '  kywwyk    ', '  kywwyk    ', '  kyyyyk    ', '  kkkkkk    '], { k: '#5a4a3a', y: '#ffc84a', w: '#fff8d8' }); break;
      case 'mirror': P(['   gggg     ', '  gbbbbg    ', ' gbwbbbbg   ', ' gbbwbbbg   ', ' gbbbbbbg   ', '  gbbbbg    ', '   gggg     ', '    gg      ', '    gg      ', '   gggg     '], { g: '#e8c860', b: '#8a6ad8', w: '#e8e0ff' }); break;
      case 'rod': P(['          s ', '         l s', '        l  s', '       l   s', '      l    s', '     l     s', '    l     rr', '   ll       ', '  ll        '], { l: '#8a5a30', s: '#e8e8f0', r: '#ff4a4a' }); break;
      case 'fire': P(['     r      ', '    ro      ', '   roo r    ', '   rooror   ', '  rooyoor   ', '  royyyor   ', '  roywyor   ', '   rooor    ', '    rrr     '], { r: '#d83a2a', o: '#ff8a3a', y: '#ffd84a', w: '#ffffff' }); break;
      case 'ice': P(['     w      ', '    wbw     ', '    bBb     ', '   wbBbw    ', '    bBb     ', '    bBb     ', '    bBb     ', '     b      '], { w: '#ffffff', b: '#8ad8ff', B: '#d8f4ff' }); break;
      case 'bolt': P(['      yy    ', '     yy     ', '    yy      ', '   yyyyy    ', '     yy     ', '    yy      ', '   yy       ', '  y         '], { y: '#ffe066' }); break;
      case 'heal': P(['    gg      ', '    gg      ', '  gggggg    ', '  gggggg    ', '    gg      ', '    gg      '], { g: '#6ae07a' }); break;
      case 'light': P(['     w      ', '  w  w  w   ', '   wwww     ', ' wwwyywww   ', '   wwww     ', '  w  w  w   ', '     w      '], { w: '#ffffff', y: '#fff2a8' }); break;
      case 'coin': P(['   yyyy     ', '  yYYyyy    ', ' yYyyyyoy   ', ' yYyyyyoy   ', ' yyyyyyoy   ', '  yyyooy    ', '   yyyy     '], { y: '#e8b83a', Y: '#fff0a8', o: '#a87a1a' }); break;
      case 'key': P(['  yyy       ', ' y   y      ', ' y   y      ', '  yyy       ', '   y        ', '   y        ', '   yy       ', '   y        ', '   yy       '], { y: '#e8c850' }); break;
      case 'bigkey': P([' yyyyy      ', 'y rrr y     ', 'y r r y     ', 'y rrr y     ', ' yyyyy      ', '   y        ', '   yyy      ', '   y        ', '   yyy      ', '   y        '], { y: '#e8c850', r: '#d83a5a' }); break;
      case 'wind': P(['            ', '  ggggg     ', ' g     g    ', '      gg    ', ' ggggg      ', '        g   ', '  gggggg    ', '         g  ', '   ggggg    '], { g: '#b8ffd8' }); break;
      case 'quake': P(['     b      ', '    bb      ', '   bbb  b   ', '  bbbbbbb   ', ' bbBbbBbbb  ', 'bbbbbbbbbbb ', ' d d  d d  ', 'd  d d  d d '], { b: '#c8985a', B: '#e8c890', d: '#8a6a3a' }); break;
      case 'meteor': P(['          o ', '        oo  ', '      ooo   ', '    rrr     ', '  rrYYr     ', ' rYYYYr     ', ' rYYYr      ', '  rrr       '], { o: '#ffb07a', r: '#ff5a3a', Y: '#fff0a8' }); break;
      case 'special': P(['     y      ', '    yWy     ', ' y  yWy  y  ', '  yyWWWyy   ', 'yyWWWWWWWyy ', '  yyWWWyy   ', ' y  yWy  y  ', '    yWy     ', '     y      '], { y: '#ffc84a', W: '#fff8d0' }); break;
      case 'art': P(['  pppppp    ', ' pWWWWWWp   ', ' pWyyyyWp   ', ' pWWWWWWp   ', ' pWyyyWWp   ', ' pWWWWWWp   ', '  pppppp    '], { p: '#a86ad8', W: '#f4ecd8', y: '#c8a050' }); break;
      case 'focus': P(['    ccc     ', '   cwwwc    ', '  cwWwwWc   ', '   cwwwc    ', '    lgl     ', '     l      ', '     l      ', '    l       ', '    l       '], { c: '#8ab8ff', w: '#d8e8ff', W: '#ffffff', g: '#e8c860', l: '#8a5a30' }); break;
      case 'sword': P(['         ww ', '        wsw ', '       wsw  ', '      wsw   ', '     wsw    ', '  g wsw     ', '   gsw      ', '  lgg       ', ' ll         '], { w: '#e8f0ff', s: '#9db8e8', g: '#e8c860', l: '#6a4424' }); break;
      case 'none': P(['            ', '   ssssss   ', '  s      s  ', '  s      s  ', '   ssssss   '], { s: '#4a4058' }); break;
      default: b.rect(2, 2, 8, 8, '#8a8098'); break;
    }
    ICON[id] = X.outline(b.put(), '#0b0914');
    return ICON[id];
  }

  /* ───────── 하트 그리기 ───────── */
  const HEART = {};
  function heartImg(q) {
    if (HEART[q]) return HEART[q];
    const b = X.brush(8, 7);
    const shape = [' xx xx ', 'xxxxxxx', 'xxxxxxx', ' xxxxx ', '  xxx  ', '   x   '];
    shape.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === 'x') b.px(x, y, '#3a1424'); });
    // q: 0~4 (¼ 단위로 채움, 왼쪽 위 → 시계방향)
    const fill = (x, y) => { const left = x < 3.5, top = y < 3; const idx = left && top ? 0 : !left && top ? 1 : !left && !top ? 2 : 3; return idx < q; };
    shape.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === 'x' && fill(x, y)) b.px(x, y, '#ff3a5a'); });
    if (q > 0) { b.px(1, 1, '#ffc8d0'); b.px(2, 1, '#ffc8d0'); b.px(1, 2, '#ff9aaa'); }
    HEART[q] = X.outline(b.put(), '#0b0914');
    return HEART[q];
  }

  function spellIcon(id) { return icon(id || 'none'); }
  function toolIcon(id) { return icon(id || 'none'); }

  /* ───────── 고해상도 DOM RPG HUD (#rpg-hud) ───────── */
  const HEART_SVG_CACHE = {};
  function heartSvg(q) {
    if (HEART_SVG_CACHE[q]) return HEART_SVG_CACHE[q];
    // 1/4 단위 채움(좌상 → 우상 → 우하 → 좌하 시계방향)을 선명한 벡터 하트로 렌더링
    const path = 'M12 21.2C11.5 20.8 2 13.8 2 7.8 2 4.6 4.5 2.2 7.4 2.2c1.8 0 3.5.9 4.6 2.4 1.1-1.5 2.8-2.4 4.6-2.4 2.9 0 5.4 2.4 5.4 5.6 0 6-9.5 13-10 13.4z';
    let fill = '';
    if (q >= 4) {
      fill = '<path d="' + path + '" fill="#ff3e62"/>';
    } else if (q > 0) {
      const id = 'rhq' + q;
      let rects = '<rect x="0" y="0" width="12" height="11"/>';
      if (q >= 2) rects += '<rect x="12" y="0" width="12" height="11"/>';
      if (q >= 3) rects += '<rect x="12" y="11" width="12" height="13"/>';
      fill = '<defs><clipPath id="' + id + '">' + rects + '</clipPath></defs>'
        + '<path d="' + path + '" fill="#ff3e62" clip-path="url(#' + id + ')"/>';
    }
    const shine = q > 0 ? '<path d="M6.4 5.4c-1.2.1-2.1 1-2.2 2.2" stroke="#ffd8e0" stroke-width="1.6" stroke-linecap="round" fill="none"/>' : '';
    const svg = '<svg viewBox="0 0 24 23" aria-hidden="true">'
      + '<path d="' + path + '" fill="#2d1220" stroke="#0b0812" stroke-width="2" stroke-linejoin="round"/>'
      + fill + shine + '</svg>';
    HEART_SVG_CACHE[q] = svg;
    return svg;
  }

  let dom = null;
  let domCache = {};
  let domSlotEls = {};

  function ensureDomHud() {
    if (dom && dom.root && dom.root.isConnected) return dom;
    const stage = typeof document !== 'undefined' ? document.getElementById('stage') : null;
    if (!stage) return null;
    let root = document.getElementById('rpg-hud');
    if (!root) {
      root = document.createElement('div');
      root.id = 'rpg-hud';
      root.hidden = true;
      root.innerHTML =
        '<div class="rh-tl">'
        + '<div class="rh-head">'
        + '<span class="rh-lv" id="rh-lv">Lv 1<i class="rh-pts"></i></span>'
        + '<span class="rh-area" id="rh-area"></span>'
        + '<span class="rh-diff" id="rh-diff" hidden></span>'
        + '</div>'
        + '<div class="rh-hp-row"><div class="rh-hearts" id="rh-hearts"></div><span class="rh-hp-num" id="rh-hp-num"></span></div>'
        + '<div class="rh-gauge" id="rh-mp-row" hidden><span class="rh-g-lbl">MP</span><div class="rh-g-track" id="rh-mp-track"><div class="rh-g-fill mp" id="rh-mp-fill"></div></div><span class="rh-g-val" id="rh-mp-val">0/0</span></div>'
        + '<div class="rh-gauge" id="rh-sp-row"><span class="rh-g-lbl">필살</span><div class="rh-g-track thin" id="rh-sp-track"><div class="rh-g-fill sp" id="rh-sp-fill"></div></div><span class="rh-g-val" id="rh-sp-val">0%</span></div>'
        + '<div class="rh-gauge" id="rh-exp-row"><span class="rh-g-lbl">빛</span><div class="rh-g-track thin"><div class="rh-g-fill exp" id="rh-exp-fill"></div></div><span class="rh-g-val" id="rh-exp-val">0/0</span></div>'
        + '<div class="rh-gauge" id="rh-stam-row" hidden><span class="rh-g-lbl">기력</span><div class="rh-g-track thin" id="rh-stam-track"><div class="rh-g-fill stam" id="rh-stam-fill"></div></div><span class="rh-g-val" id="rh-stam-val">100%</span></div>'
        + '<div class="rh-meta"><span class="rh-gold" id="rh-gold">◎ 0</span><span class="rh-keys" id="rh-keys" hidden></span><div class="rh-buffs" id="rh-buffs"></div></div>'
        + '<div class="rh-rule" id="rh-rule" hidden><div class="rh-rule-top"><i class="rh-rule-dot" id="rh-rule-dot"></i><span id="rh-rule-name"></span></div><div class="rh-rule-track" id="rh-rule-track" hidden><div class="rh-rule-fill" id="rh-rule-fill"></div></div><div class="rh-rule-edict" id="rh-rule-edict" hidden></div></div>'
        + '<span class="rh-env" id="rh-env" hidden></span>'
        + '</div>'
        + '<div class="rh-tr"><div id="rh-mini-wrap" hidden><div class="rh-mini-head"><span id="rh-mini-title">지도</span><small>M</small></div><canvas id="rh-mini-cv" width="192" height="132"></canvas></div>'
        + '<div id="rh-quest" hidden><div class="rh-q-head"><span class="rh-q-dot"></span><span class="rh-q-badge" id="rh-q-badge" hidden></span><b id="rh-q-title">현재 목표</b></div><div id="rh-q-text"></div></div></div>'
        + '<div class="rh-bot" id="rh-bot"></div>';
      const cv = document.getElementById('cv');
      if (cv && cv.nextSibling) stage.insertBefore(root, cv.nextSibling);
      else stage.appendChild(root);
    }
    const ensureStageEl = (id, cls, html) => {
      let el = document.getElementById(id);
      if (!el) {
        el = document.createElement('div');
        el.id = id;
        if (cls) el.className = cls;
        el.hidden = true;
        if (html) el.innerHTML = html;
        stage.appendChild(el);
      }
      return el;
    };
    ensureStageEl('rh-boss', '', '<div class="rh-boss-head"><div class="rh-boss-titles"><small id="rh-boss-sub"></small><b id="rh-boss-name"></b></div><span id="rh-boss-pct"></span></div><div class="rh-boss-track" id="rh-boss-track"><div id="rh-boss-lag"></div><div id="rh-boss-fill"></div><div id="rh-boss-ticks"></div></div>');
    ensureStageEl('rh-counter', '', '⚔ 반격!');
    ensureStageEl('rh-interact', '', '<kbd id="rh-ik">F</kbd><span id="rh-il">대화하기</span>');
    ensureStageEl('rh-mem', '', '<span id="rh-mem-text"></span>');
    ensureStageEl('rh-mem-arrow', '', '➤');
    ensureStageEl('rh-assist', '', '<div id="rh-assist-face"><canvas id="rh-assist-cv" width="128" height="128"></canvas></div><div class="rh-assist-body"><small id="rh-assist-title"></small><b id="rh-assist-line"></b></div>');
    const q = (id) => document.getElementById(id);
    const acv = q('rh-assist-cv');
    if (acv && (acv.width !== 128 || acv.height !== 128)) { acv.width = 128; acv.height = 128; }
    dom = {
      stage, root,
      lv: q('rh-lv'), area: q('rh-area'), diff: q('rh-diff'),
      hearts: q('rh-hearts'), hpNum: q('rh-hp-num'),
      mpRow: q('rh-mp-row'), mpTrack: q('rh-mp-track'), mpFill: q('rh-mp-fill'), mpVal: q('rh-mp-val'),
      spTrack: q('rh-sp-track'), spFill: q('rh-sp-fill'), spVal: q('rh-sp-val'),
      expFill: q('rh-exp-fill'), expVal: q('rh-exp-val'),
      stamRow: q('rh-stam-row'), stamTrack: q('rh-stam-track'), stamFill: q('rh-stam-fill'), stamVal: q('rh-stam-val'),
      ruleWrap: q('rh-rule'), ruleDot: q('rh-rule-dot'), ruleName: q('rh-rule-name'), ruleTrack: q('rh-rule-track'), ruleFill: q('rh-rule-fill'), ruleEdict: q('rh-rule-edict'),
      env: q('rh-env'),
      miniWrap: q('rh-mini-wrap'), miniTitle: q('rh-mini-title'), miniCv: q('rh-mini-cv'),
      questWrap: q('rh-quest'), questBadge: q('rh-q-badge'), questTitle: q('rh-q-title'), questText: q('rh-q-text'),
      assist: q('rh-assist'), assistCv: q('rh-assist-cv'), assistTitle: q('rh-assist-title'), assistLine: q('rh-assist-line'),
      boss: q('rh-boss'), bossSub: q('rh-boss-sub'), bossName: q('rh-boss-name'), bossPct: q('rh-boss-pct'), bossLag: q('rh-boss-lag'), bossFill: q('rh-boss-fill'), bossTicks: q('rh-boss-ticks'),
      counter: q('rh-counter'),
      mem: q('rh-mem'), memText: q('rh-mem-text'), memArrow: q('rh-mem-arrow'),
      gold: q('rh-gold'), keys: q('rh-keys'), buffs: q('rh-buffs'),
      bot: q('rh-bot'),
      inter: q('rh-interact'), ik: q('rh-ik'), il: q('rh-il'),
    };
    buildHotbar();
    domCache = {};
    return dom;
  }

  const HOTBAR_DEFS = [
    { id: 'wep1', act: 'wep1', fb: '1', sub: '검' },
    { id: 'wep2', act: 'wep2', fb: '2', sub: '활' },
    { id: 'wep3', act: 'wep3', fb: '3', sub: '마법' },
    { sep: true },
    { id: 'magic', act: 'magic', fb: 'Q', sub: '스킬1', cd: true },
    { id: 'skill2', act: 'skill2', fb: 'E', sub: '스킬2', cd: true },
    { id: 'special', act: 'special', fb: 'R', sub: '필살' },
    { sep: true },
    { id: 'tool', act: 'tool', fb: 'C', sub: '도구', cycle: true },
    { id: 'quick1', act: 'quick1', fb: '4', sub: '회복' },
    { id: 'quick2', act: 'quick2', fb: '5', sub: '전술' },
  ];

  function buildHotbar() {
    if (!dom || !dom.bot) return;
    dom.bot.innerHTML = '';
    domSlotEls = {};
    for (const def of HOTBAR_DEFS) {
      if (def.sep) {
        const sep = document.createElement('div');
        sep.className = 'rh-sep';
        dom.bot.appendChild(sep);
        continue;
      }
      const el = document.createElement('div');
      el.className = 'rh-slot';
      el.dataset.slot = def.id;
      const kEl = document.createElement('span'); kEl.className = 'rh-k'; kEl.textContent = def.fb;
      const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
      const nEl = document.createElement('span'); nEl.className = 'rh-n';
      const subEl = document.createElement('span'); subEl.className = 'rh-sub'; subEl.textContent = def.sub;
      el.appendChild(kEl); el.appendChild(cv); el.appendChild(nEl); el.appendChild(subEl);
      let cdEl = null, cdNum = null, cycEl = null;
      if (def.cd) {
        cdEl = document.createElement('div'); cdEl.className = 'rh-cd'; cdEl.hidden = true;
        cdNum = document.createElement('b'); cdEl.appendChild(cdNum);
        el.appendChild(cdEl);
      }
      if (def.cycle) {
        cycEl = document.createElement('span'); cycEl.className = 'rh-cycle-tag'; cycEl.hidden = true;
        el.appendChild(cycEl);
      }
      dom.bot.appendChild(el);
      domSlotEls[def.id] = { el, kEl, cv, nEl, subEl, cdEl, cdNum, cycEl, imgKey: '', clsKey: '' };
    }
  }

  function paintSlotIcon(slot, img, imgKey) {
    if (slot.imgKey === imgKey) return;
    slot.imgKey = imgKey;
    const g = slot.cv.getContext('2d');
    g.clearRect(0, 0, 16, 16);
    g.imageSmoothingEnabled = false;
    if (img) {
      const iw = img.width || 12, ih = img.height || 12;
      const sc = iw > 16 || ih > 16 ? Math.min(16 / iw, 16 / ih) : 1;
      const dw = Math.round(iw * sc), dh = Math.round(ih * sc);
      g.drawImage(img, Math.round((16 - dw) / 2), Math.round((16 - dh) / 2), dw, dh);
    }
  }

  function setVisible(show) {
    const D = ensureDomHud();
    if (!D) return;
    const nextHidden = !show;
    if (D.root.hidden !== nextHidden) D.root.hidden = nextHidden;
    if (D.stage) D.stage.classList.toggle('has-rpg-hud', !!show);
    if (!show) {
      if (D.miniWrap) D.miniWrap.hidden = true;
      if (D.questWrap) D.questWrap.hidden = true;
      if (D.counter) D.counter.hidden = true;
      if (D.inter && !(H.hidden && G.story && G.story.memInfo && G.story.memInfo())) D.inter.hidden = true;
    }
  }

  function domHudOn() {
    if (!dom || !dom.root || dom.root.hidden || H.hidden) return false;
    return true;
  }

  function regionLabel(m, p) {
    if (!m) return '';
    if (m.overworld && p && G.ow && G.ow.SHORT) {
      const rn = m.regName ? m.regName(Math.floor(p.x / TS), Math.floor(p.y / TS)) : '';
      return G.ow.SHORT[rn] || m.name || '대륙';
    }
    return m.name || '';
  }

  function updateSlot(id, cfg) {
    const slot = domSlotEls[id];
    if (!slot) return;
    const kTxt = cfg.k || '';
    if (slot.kEl.textContent !== kTxt) slot.kEl.textContent = kTxt;
    if (slot.kEl.hidden !== !kTxt) slot.kEl.hidden = !kTxt;
    paintSlotIcon(slot, cfg.img, cfg.imgKey || 'none');
    const cls = 'rh-slot' + (cfg.active ? ' active' : '') + (cfg.ready ? ' ready' : '') + (cfg.empty ? ' empty' : '') + (cfg.lack ? ' lack' : '');
    if (slot.clsKey !== cls) { slot.clsKey = cls; slot.el.className = cls; }
    const nTxt = cfg.n != null ? String(cfg.n) : '';
    if (slot.nEl.textContent !== nTxt) slot.nEl.textContent = nTxt;
    slot.nEl.classList.toggle('zero', cfg.nZero === true);
    const subTxt = cfg.sub || '';
    if (slot.subEl.textContent !== subTxt) slot.subEl.textContent = subTxt;
    if (slot.cdEl) {
      const cd = cfg.cd || 0, cdMax = cfg.cdMax || 1;
      if (cd > 0.04) {
        slot.cdEl.hidden = false;
        const pct = U.clamp((cd / Math.max(0.1, cdMax)) * 100, 0, 100).toFixed(1);
        slot.cdEl.style.setProperty('--cd-pct', pct);
        const cdTxt = cd >= 10 ? String(Math.ceil(cd)) : cd.toFixed(1);
        if (slot.cdNum.textContent !== cdTxt) slot.cdNum.textContent = cdTxt;
      } else if (!slot.cdEl.hidden) {
        slot.cdEl.hidden = true;
      }
    }
    if (slot.cycEl) {
      if (cfg.cycleKey) {
        slot.cycEl.hidden = false;
        const ck = cfg.cycleKey;
        if (slot.cycEl.textContent !== ck) slot.cycEl.textContent = ck;
      } else if (!slot.cycEl.hidden) {
        slot.cycEl.hidden = true;
      }
    }
  }

  function syncDomHud(w, h, p, s, d) {
    const D = ensureDomHud();
    if (!D || D.root.hidden || !p || !s) return;
    const W = G.world, m = W.map;
    // 위계 + 성장 포인트 알림
    const lvKey = s.lv + '|' + (s.pts > 0 ? 1 : 0);
    if (domCache.lv !== lvKey) {
      domCache.lv = lvKey;
      D.lv.innerHTML = 'Lv ' + s.lv + '<i class="rh-pts"></i>';
      D.lv.classList.toggle('has-pts', s.pts > 0);
    }
    // 지역명
    const areaTxt = regionLabel(m, p);
    if (domCache.area !== areaTxt) {
      domCache.area = areaTxt;
      D.area.textContent = areaTxt;
      D.area.hidden = !areaTxt;
    }
    // 던전 난이도 배지 (G.dungeonDiff?.info 안전 연동)
    const did = (m && m.dungeon) || null;
    let di = null;
    if (did && G.dungeonDiff && typeof G.dungeonDiff.info === 'function') {
      try { di = G.dungeonDiff.info(did); } catch (_) { di = null; }
    }
    const diffKey = di ? [did, di.diffName, di.ruleName, di.color].join('|') : '';
    if (domCache.diff !== diffKey) {
      domCache.diff = diffKey;
      if (di && di.diffName) {
        D.diff.hidden = false;
        D.diff.textContent = di.diffName + (di.ruleName ? ' · ' + di.ruleName : '');
        D.diff.style.setProperty('--dc', di.color || '#f0cc6e');
        D.diff.title = [di.ruleDesc, di.rewardNote].filter(Boolean).join(' / ');
      } else {
        D.diff.hidden = true;
        D.diff.textContent = '';
      }
    }
    // 하트 + HP 수치
    const hearts = Math.ceil(d.hpMax / 4);
    const low = s.hp <= 4 && s.hp > 0;
    const hpKey = s.hp + '|' + d.hpMax;
    if (domCache.hp !== hpKey) {
      domCache.hp = hpKey;
      let html = '';
      const showN = Math.min(hearts, 20);
      for (let i = 0; i < showN; i++) {
        const q = U.clamp(s.hp - i * 4, 0, 4);
        html += heartSvg(q);
      }
      D.hearts.innerHTML = html;
      D.hearts.classList.toggle('low', low);
      D.hpNum.textContent = Math.max(0, Math.floor(s.hp)) + '/' + d.hpMax;
    }
    // MP 바
    const hasMagic = Object.keys(s.spells || {}).length > 0;
    D.mpRow.hidden = !hasMagic;
    if (hasMagic) {
      const mpPct = U.clamp((s.mp / Math.max(1, d.mpMax)) * 100, 0, 100);
      const calm = !!(d.mpCalm && s.mp < d.mpMax);
      const mpKey = Math.floor(s.mp) + '|' + d.mpMax + '|' + (calm ? 1 : 0);
      if (domCache.mp !== mpKey) {
        domCache.mp = mpKey;
        D.mpFill.style.width = mpPct.toFixed(1) + '%';
        D.mpVal.textContent = Math.floor(s.mp) + '/' + d.mpMax;
        D.mpTrack.classList.toggle('calm', calm);
      }
    }
    // 필살기 바
    const sp = U.clamp(s.special, 0, 100), ready = sp >= 100;
    const spKey = Math.floor(sp) + '|' + (ready ? 1 : 0) + '|' + kLbl('special', 'R');
    if (domCache.sp !== spKey) {
      domCache.sp = spKey;
      D.spFill.style.width = sp.toFixed(1) + '%';
      D.spTrack.classList.toggle('ready', ready);
      D.spVal.classList.toggle('ready', ready);
      D.spVal.textContent = ready ? '[' + kLbl('special', 'R') + '] 준비!' : Math.floor(sp) + '%';
    }
    // 빛의 겹(경험) 바
    const need = Math.max(1, G.data.expNext(s.lv));
    const expKey = Math.floor(s.exp) + '|' + need;
    if (domCache.exp !== expKey) {
      domCache.exp = expKey;
      D.expFill.style.width = U.clamp((s.exp / need) * 100, 0, 100).toFixed(1) + '%';
      D.expVal.textContent = Math.floor(s.exp) + '/' + need;
    }
    // 골드
    if (s.gold !== H.lastGold) { H.goldShow = 2; H.lastGold = s.gold; }
    const goldKey = s.gold + '|' + (H.goldShow > 0 ? 1 : 0);
    if (domCache.gold !== goldKey) {
      domCache.gold = goldKey;
      D.gold.textContent = '◎ ' + U.fmtInt(s.gold);
      D.gold.classList.toggle('flash', H.goldShow > 0);
    }
    // 던전 열쇠
    const kKey = (m && m.dungeon) ? (m.dungeon + '|' + (s.keys[m.dungeon] || 0) + '|' + (s.bigkeys[m.dungeon] ? 1 : 0)) : '';
    if (domCache.keys !== kKey) {
      domCache.keys = kKey;
      if (m && m.dungeon) {
        D.keys.hidden = false;
        D.keys.textContent = '🔑 ×' + (s.keys[m.dungeon] || 0) + (s.bigkeys[m.dungeon] ? ' ★' : '');
      } else {
        D.keys.hidden = true;
      }
    }
    // 버프 표시
    const now = s.t;
    const activeBuffs = (s.buffs || []).filter((b) => b.until > now);
    const bKey = activeBuffs.map((b) => (b.col || '') + (b.until - now < 5 ? '!' : '')).join(',');
    if (domCache.buffs !== bKey) {
      domCache.buffs = bKey;
      D.buffs.innerHTML = activeBuffs.map((b) => {
        const col = b.col || '#8ae0a0';
        const warn = b.until - now < 5 ? ' warn' : '';
        return '<span class="rh-buff' + warn + '" style="background:' + col + ';color:' + col + '"></span>';
      }).join('');
    }

    // 하단 중앙 PC 액션 핫바 (터치 모드에서는 CSS로 숨김)
    if (!touch()) {
      const SN = G.stance;
      const curW = SN ? SN.cur(s) : 'sword';
      const haveW = SN ? SN.avail(s) : ['sword'];
      const swItem = s.equip && s.equip.sword;
      const swIcon = (G.ui && G.ui.itemIcon && swItem) ? G.ui.itemIcon(swItem) : icon('sword');
      const spObj = s.spell && G.data.SPELLS[s.spell];
      const spMp = spObj ? Math.round(spObj.mp * (d.mpCost || 1)) : 0;

      const w1k = kLbl('wep1', '1'), w2k = kLbl('wep2', '2'), w3k = kLbl('wep3', '3');
      updateSlot('wep1', { k: w1k, img: swIcon, imgKey: 'sw:' + (swItem || ''), active: curW === 'sword', empty: !haveW.includes('sword'), sub: '검' });
      updateSlot('wep2', { k: w2k, img: icon('bow'), imgKey: 'bow', active: curW === 'bow', empty: !haveW.includes('bow'), n: haveW.includes('bow') ? s.ammo.arrows : null, nZero: s.ammo.arrows <= 0, sub: '활' });
      updateSlot('wep3', { k: w3k, img: spObj ? spellIcon(s.spell) : icon('none'), imgKey: 'sp:' + (s.spell || 'none'), active: curW === 'magic', empty: !haveW.includes('magic'), lack: !!spObj && s.mp < spMp, sub: spObj ? spObj.name : '마법' });

      // 스킬 1 / 스킬 2 (실시간 쿨타임 숫자 + 어두운 스윕)
      for (const [sid, slotN, act, fb] of [['magic', 1, 'magic', 'Q'], ['skill2', 2, 'skill2', 'E']]) {
        const skId = SN && SN.equipped ? SN.equipped(s, curW, slotN) : null;
        const A = skId && SN.ASK ? SN.ASK[skId] : null;
        const cd = (skId && SN.ST && SN.ST.cd) ? Math.max(0, SN.ST.cd[skId] || 0) : 0;
        let cdMax = A ? A.cd : 1;
        if (A && SN.cdMul) {
          const rk = SN.rank ? SN.rank(s, skId) : 1;
          cdMax = A.cd * SN.cdMul(s, curW) * (1 - 0.05 * (rk - 1));
        }
        let lack = false;
        if (A && A.cost) {
          if (A.cost.ar && s.ammo.arrows < A.cost.ar) lack = true;
          const reqMp = Math.round((A.cost.mpX ? (spObj ? spObj.mp : 10) * A.cost.mpX : (A.cost.mp || 0)) * (d.mpCost || 1));
          if (reqMp > 0 && s.mp < reqMp) lack = true;
          if (A.cost.st && p.stamina < A.cost.st * 0.6) lack = true;
        }
        const skImg = A ? icon(A.icon || skId) : icon('none');
        updateSlot(sid, { k: kLbl(act, fb), img: skImg, imgKey: 'ask:' + (skId || 'none'), empty: !A, lack: !!A && lack, cd, cdMax, sub: A ? A.name : ('스킬' + slotN) });
      }

      // 필살기
      const spMoveId = G.combat && G.combat.specialFor ? G.combat.specialFor(s) : (s.specialMove || 'flash');
      const spMove = G.data.SPECIALS && G.data.SPECIALS[spMoveId];
      updateSlot('special', { k: kLbl('special', 'R'), img: icon('special'), imgKey: 'special', ready, empty: false, lack: !ready, n: ready ? '!' : (Math.floor(sp) + '%'), sub: spMove ? spMove.name : '필살' });

      // 도구 + 도구 순환 힌트
      const toolId = s.tool;
      const toolObj = toolId && G.data.ITEMS[toolId];
      const tCount = Object.keys(s.tools || {}).filter((k) => k !== 'bow').length;
      updateSlot('tool', { k: kLbl('tool', 'C'), img: toolId ? toolIcon(toolObj ? (toolObj.icon || toolId) : toolId) : icon('none'), imgKey: 'tl:' + (toolId || 'none'), empty: !toolId, n: toolId === 'bomb' ? s.ammo.bombs : null, nZero: toolId === 'bomb' && s.ammo.bombs <= 0, sub: toolObj ? toolObj.name : '도구', cycleKey: tCount > 1 ? kLbl('toolNext', 'V') : '' });

      // 빠른 소비 1/2
      const q1 = G.combat && G.combat.findQuickItem ? G.combat.findQuickItem(s, 1) : null;
      const q2 = G.combat && G.combat.findQuickItem ? G.combat.findQuickItem(s, 2) : null;
      const q1Img = q1 ? ((G.ui && G.ui.itemIcon && G.ui.itemIcon(q1)) || icon('heart')) : icon('none');
      const q2Img = q2 ? ((G.ui && G.ui.itemIcon && G.ui.itemIcon(q2)) || icon(q2.startsWith('tc_') ? 'light' : 'ice')) : icon('none');
      updateSlot('quick1', { k: kLbl('quick1', '4'), img: q1Img, imgKey: 'q1:' + (q1 || 'none'), empty: !q1, n: q1 ? (s.inv[q1] || 0) : null, sub: q1 && G.data.ITEMS[q1] ? G.data.ITEMS[q1].name : '회복' });
      updateSlot('quick2', { k: kLbl('quick2', '5'), img: q2Img, imgKey: 'q2:' + (q2 || 'none'), empty: !q2, n: q2 ? (s.inv[q2] || 0) : null, sub: q2 && G.data.ITEMS[q2] ? G.data.ITEMS[q2].name : '전술' });
    }

    // 상호작용 플로팅 필 배지
    const ht = G.interact && G.interact.hint;
    if (ht && !(G.ui && G.ui.blocking && G.ui.blocking())) {
      const cv = document.getElementById('cv');
      if (cv && D.stage) {
        const cr = cv.getBoundingClientRect(), sr = D.stage.getBoundingClientRect();
        if (cr.width > 10 && sr.width > 10) {
          const sx = cr.width / w, sy = cr.height / h;
          const cx = (cr.left - sr.left) + (ht.x - W.rcx) * sx;
          const cy = (cr.top - sr.top) + (ht.y - W.rcy - (ht.h || 26) - 6) * sy;
          D.inter.hidden = false;
          D.inter.style.left = Math.round(U.clamp(cx, 72, sr.width - 72)) + 'px';
          D.inter.style.top = Math.round(U.clamp(cy, 54, sr.height - 80)) + 'px';
          const ik = kLbl('interact', kLbl('attack', 'F'));
          if (D.ik.textContent !== ik) D.ik.textContent = ik;
          if (D.il.textContent !== ht.label) D.il.textContent = ht.label;
        }
      }
    } else if (!D.inter.hidden) {
      D.inter.hidden = true;
    }
  }

  function syncDomBoss() {
    const D = ensureDomHud();
    if (!D || !D.boss) return;
    const b = H.boss;
    const oldTag = document.getElementById('bosstag');
    if (oldTag && !oldTag.hidden) oldTag.hidden = true;
    if (!b || (b.dead && H.bossShow <= 0)) {
      if (!D.boss.hidden) D.boss.hidden = true;
      if (D.stage) D.stage.classList.remove('has-boss');
      return;
    }
    if (D.stage) D.stage.classList.add('has-boss');
    const maxHp = Math.max(1, b.maxHp || 1);
    const k = b.duel && b.hp <= 1 ? 0 : U.clamp(b.hp / maxHp, 0, 1);
    if (b.duel && b.hp <= 1) H.bossLag = 0;
    H.bossLag = H.bossLag == null ? k : U.lerp(H.bossLag, k, 0.08);
    const full = b.title || b.name || '';
    const cut = full.lastIndexOf('·');
    const sub = cut > 0 ? full.slice(0, cut).trim() : '';
    const name = cut > 0 ? full.slice(cut + 1).trim() : full;
    const tKey = full + '|' + (b.phase2 ? 1 : 0);
    if (domCache.bossT !== tKey) {
      domCache.bossT = tKey;
      if (D.bossSub) { D.bossSub.textContent = sub; D.bossSub.hidden = !sub; }
      if (D.bossName) D.bossName.textContent = name;
      D.boss.classList.toggle('rage', !!b.phase2);
    }
    if (D.bossFill) D.bossFill.style.width = (k * 100).toFixed(2) + '%';
    if (D.bossLag) D.bossLag.style.width = (U.clamp(H.bossLag, 0, 1) * 100).toFixed(2) + '%';
    const pctTxt = Math.round(k * 100) + '%';
    if (D.bossPct && D.bossPct.textContent !== pctTxt) D.bossPct.textContent = pctTxt;
    const phKey = Array.isArray(b.phases) ? b.phases.join(',') : '';
    if (D.bossTicks && domCache.bossPh !== phKey) {
      domCache.bossPh = phKey;
      D.bossTicks.innerHTML = Array.isArray(b.phases)
        ? b.phases.map((ph) => '<i style="left:' + (U.clamp(ph, 0, 1) * 100).toFixed(1) + '%"></i>').join('')
        : '';
    }
    if (D.boss.hidden) D.boss.hidden = false;
  }

  function syncDomMini(p, s, m) {
    const D = ensureDomHud();
    if (!D || !D.miniWrap || !D.miniCv) return;
    if (!m || !m.minimap || !s || !s.settings || s.settings.minimap === false || !p) {
      if (!D.miniWrap.hidden) D.miniWrap.hidden = true;
      return;
    }
    if (!m.miniImg) buildMini(m);
    if (D.miniWrap.hidden) D.miniWrap.hidden = false;
    const titleTxt = regionLabel(m, p) || m.name || '지도';
    if (D.miniTitle && D.miniTitle.textContent !== titleTxt) D.miniTitle.textContent = titleTxt;
    const g = D.miniCv.getContext('2d');
    if (!g) return;
    const CW = D.miniCv.width || 192, CH = D.miniCv.height || 132;
    const mw = 64, mh = 44;
    const sc = m.miniScale || 1;
    const ptx = p.x / TS, pty = p.y / TS;
    const sx = U.clamp(ptx * sc - mw / 2, 0, Math.max(0, m.miniImg.width - mw));
    const sy = U.clamp(pty * sc - mh / 2, 0, Math.max(0, m.miniImg.height - mh));
    g.clearRect(0, 0, CW, CH);
    g.imageSmoothingEnabled = false;
    g.drawImage(m.miniImg, sx, sy, mw, mh, 0, 0, CW, CH);
    if (m.fog && m.fogCanvas) {
      g.drawImage(m.fogCanvas(), sx, sy, mw, mh, 0, 0, CW, CH);
    }
    const rx = CW / mw, ry = CH / mh;
    // 이정표 / 마커
    for (const mk of (m.markers || [])) {
      const mx = (mk.x * sc - sx) * rx, my = (mk.y * sc - sy) * ry;
      if (mx < 0 || my < 0 || mx > CW || my > CH) continue;
      g.fillStyle = mk.col || '#8ad8ff';
      g.beginPath(); g.arc(mx, my, 3.2, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#0b0914'; g.lineWidth = 1; g.stroke();
    }
    // 목적지 맥동 마름모 (추적 중인 메인/서브/분기 목표 색상 반영)
    const W = G.world;
    const goal = G.story && (typeof G.story.trackedGoal === 'function'
      ? G.story.trackedGoal(m.id)
      : (G.story.goalOn ? G.story.goalOn(m.id) : G.story.goal && G.story.goal()));
    if (goal && goal.map === m.id && goal.x != null && goal.y != null) {
      const gx = U.clamp((goal.x * sc - sx) * rx, 6, CW - 6);
      const gy = U.clamp((goal.y * sc - sy) * ry, 6, CH - 6);
      const gcol = goal.col || (goal.cat === 'branch' ? '#d89aff' : goal.cat === 'sub' ? '#78e4a8' : '#ffd85a');
      const wave = Math.sin((W.t || 0) * 5);
      const pulse = 5.2 + wave * 1.3;
      const halo = pulse + 3.2;
      g.save();
      g.globalAlpha = 0.28 + Math.max(0, wave) * 0.2;
      g.fillStyle = gcol;
      g.beginPath();
      g.moveTo(gx, gy - halo); g.lineTo(gx + halo, gy); g.lineTo(gx, gy + halo); g.lineTo(gx - halo, gy);
      g.closePath(); g.fill();
      g.globalAlpha = 1;
      g.fillStyle = gcol;
      g.beginPath();
      g.moveTo(gx, gy - pulse); g.lineTo(gx + pulse, gy); g.lineTo(gx, gy + pulse); g.lineTo(gx - pulse, gy);
      g.closePath(); g.fill();
      g.strokeStyle = '#120c18'; g.lineWidth = 1.5; g.stroke();
      g.restore();
    }
    // 주인공 마커
    const px = U.clamp((ptx * sc - sx) * rx, 4, CW - 4);
    const py = U.clamp((pty * sc - sy) * ry, 4, CH - 4);
    g.fillStyle = 'rgba(255,90,122,0.35)';
    g.beginPath(); g.arc(px, py, 6.2 + Math.sin((W.t || 0) * 6) * 1.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = Math.floor((W.t || 0) * 4) % 2 ? '#ffffff' : '#ff5a7a';
    g.beginPath(); g.arc(px, py, 3.6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0b0914'; g.lineWidth = 1.5; g.stroke();
  }

  function syncDomExtras(w, h, p, s) {
    const D = ensureDomHud();
    if (!D) return;
    const W = G.world;
    // 기억 배너는 일반 HUD 모드에서 숨김
    if (D.mem && !D.mem.hidden) D.mem.hidden = true;
    if (D.memArrow && !D.memArrow.hidden) D.memArrow.hidden = true;
    // 기력 바 (소모 중이거나 고갈됐을 때만 좌상단 패널에 부드럽게 표시)
    if (D.stamRow && D.stamFill && D.stamTrack && D.stamVal) {
      const showSt = p.stamina < p.staminaMax - 0.5 || !!p.exhausted;
      D.stamRow.hidden = !showSt;
      if (showSt) {
        const k = U.clamp(p.stamina / Math.max(1, p.staminaMax), 0, 1);
        D.stamFill.style.width = (k * 100).toFixed(1) + '%';
        D.stamFill.classList.toggle('low', !p.exhausted && k < 0.3);
        D.stamTrack.classList.toggle('exhausted', !!p.exhausted);
        D.stamVal.textContent = p.exhausted ? '고갈!' : Math.round(k * 100) + '%';
      }
    }
    // 던전 법칙 배지 (G.rules.hudInfo 연동)
    if (D.ruleWrap) {
      const ri = G.rules && typeof G.rules.hudInfo === 'function' ? G.rules.hudInfo() : null;
      if (ri) {
        if (D.ruleWrap.hidden) D.ruleWrap.hidden = false;
        const rk = ri.name + '|' + ri.col;
        if (domCache.ruleName !== rk) {
          domCache.ruleName = rk;
          if (D.ruleDot) { D.ruleDot.style.background = ri.col; D.ruleDot.style.color = ri.col; }
          if (D.ruleName) D.ruleName.textContent = '법칙 · ' + ri.name;
        }
        if (D.ruleTrack && D.ruleFill) {
          D.ruleTrack.hidden = ri.pct == null;
          if (ri.pct != null) {
            D.ruleFill.style.width = (U.clamp(ri.pct, 0, 1) * 100).toFixed(1) + '%';
            D.ruleFill.style.background = ri.pctCol || ri.col;
          }
        }
        if (D.ruleEdict) {
          D.ruleEdict.hidden = !ri.edictText;
          if (ri.edictText) {
            if (D.ruleEdict.textContent !== ri.edictText) D.ruleEdict.textContent = ri.edictText;
            if (ri.edictCol) D.ruleEdict.style.color = ri.edictCol;
          }
        }
      } else if (!D.ruleWrap.hidden) {
        D.ruleWrap.hidden = true;
      }
    }
    // 환경 경고 필 배지 (추위 · 더위 등)
    if (D.env) {
      if (H.env && H.env.text) {
        if (D.env.hidden) D.env.hidden = false;
        if (D.env.textContent !== H.env.text) D.env.textContent = H.env.text;
        D.env.style.color = H.env.col || '#bfe8ff';
      } else if (!D.env.hidden) {
        D.env.hidden = true;
      }
    }
    // 반격 준비 플로팅 배지
    if (D.counter) {
      if (p.counterT > 0 && s.skills && s.skills.sw_counter) {
        const cv = document.getElementById('cv');
        if (cv && D.stage) {
          const cr = cv.getBoundingClientRect(), sr = D.stage.getBoundingClientRect();
          if (cr.width > 10 && sr.width > 10) {
            const sx = cr.width / w, sy = cr.height / h;
            const cx = (cr.left - sr.left) + (p.x - W.cam.x) * sx;
            const cy = (cr.top - sr.top) + (p.y - W.cam.y - 34) * sy;
            D.counter.style.left = Math.round(U.clamp(cx, 48, sr.width - 48)) + 'px';
            D.counter.style.top = Math.round(U.clamp(cy, 36, sr.height - 40)) + 'px';
          }
        }
        D.counter.hidden = false;
      } else if (!D.counter.hidden) {
        D.counter.hidden = true;
      }
    }
  }

  function syncDomMem(w, h, p, mi) {
    const D = ensureDomHud();
    if (!D || !D.mem) return;
    if (!mi) {
      D.mem.hidden = true;
      if (D.memArrow) D.memArrow.hidden = true;
      return;
    }
    const body = (mi.text || '') + (mi.prog ? ' ' + mi.prog : '');
    const t = (mi.fresh && mi.title ? mi.title + ' — ' : '◆ ') + body;
    if (D.memText && D.memText.textContent !== t) D.memText.textContent = t;
    D.mem.hidden = false;
    const W = G.world;
    if (D.memArrow && mi.arrow && p) {
      const cv = document.getElementById('cv');
      if (cv && D.stage) {
        const cr = cv.getBoundingClientRect(), sr = D.stage.getBoundingClientRect();
        if (cr.width > 10 && sr.width > 10) {
          const sx = cr.width / w, sy = cr.height / h;
          const a = Math.atan2(mi.arrow.y - p.y, mi.arrow.x - p.x);
          const r = 24 + Math.sin((W.t || 0) * 6) * 3;
          const ax = (cr.left - sr.left) + (p.x - W.rcx + Math.cos(a) * r) * sx;
          const ay = (cr.top - sr.top) + (p.y - W.rcy - 14 + Math.sin(a) * r) * sy;
          D.memArrow.style.left = Math.round(ax) + 'px';
          D.memArrow.style.top = Math.round(ay) + 'px';
          D.memArrow.style.transform = 'rotate(' + a.toFixed(3) + 'rad)';
          D.memArrow.hidden = false;
        }
      }
    } else if (D.memArrow) {
      D.memArrow.hidden = true;
    }
    // 기억 시퀀스 상호작용 필
    if (D.inter) {
      const ht = G.interact && G.interact.hint;
      if (ht) {
        const cv = document.getElementById('cv');
        if (cv && D.stage) {
          const cr = cv.getBoundingClientRect(), sr = D.stage.getBoundingClientRect();
          if (cr.width > 10 && sr.width > 10) {
            const sx = cr.width / w, sy = cr.height / h;
            const cx = (cr.left - sr.left) + (ht.x - W.rcx) * sx;
            const cy = (cr.top - sr.top) + (ht.y - W.rcy - (ht.h || 26) - 6) * sy;
            D.inter.hidden = false;
            D.inter.style.left = Math.round(U.clamp(cx, 72, sr.width - 72)) + 'px';
            D.inter.style.top = Math.round(U.clamp(cy, 54, sr.height - 80)) + 'px';
            const ik = kLbl('interact', kLbl('attack', 'F'));
            if (D.ik && D.ik.textContent !== ik) D.ik.textContent = ik;
            if (D.il && D.il.textContent !== ht.label) D.il.textContent = ht.label;
          }
        }
      } else {
        D.inter.hidden = true;
      }
    }
  }

  /* ───────── 그리기 ───────── */
  function draw(g, w, h) {
    const W = G.world, p = W.player, s = G.state;
    const isCine = !!(G.cine && G.cine.active && G.cine.active());
    const hasDom = !!ensureDomHud();
    if (!p || H.hidden || isCine) {
      setVisible(false);
      if (hasDom) syncDomBoss();
      else drawBoss(g, w, h);
      drawVignette(g, w, h);
      // 기억 속(56_shards): 하트 · 지도는 숨겨도 「무엇을 할지」는 고해상도 DOM 배너로 표시
      if (p && H.hidden && !isCine && G.story && G.story.memInfo) {
        const mi = G.story.memInfo();
        if (hasDom) syncDomMem(w, h, p, mi);
        else if (mi) { drawMem(g, w, h, p, mi); drawHint(g); }
      } else if (hasDom) {
        syncDomMem(w, h, null, null);
      }
      return;
    }
    const d = G.st.derive(s);
    if (hasDom) setVisible(true);
    const useDom = domHudOn();
    if (useDom) {
      syncDomHud(w, h, p, s, d);
      syncDomMini(p, s, W.map);
      syncDomQuest(s);
      syncDomBoss();
      syncDomExtras(w, h, p, s);
      if (s.exp !== H.lastExp || s.lv !== H.lastLv) { H.expShow = 3; H.lastExp = s.exp; H.lastLv = s.lv; }
      if (s.gold !== H.lastGold) { H.goldShow = 2; H.lastGold = s.gold; }
      // 캔버스에는 피격 비네팅만 남긴다 (도트 UI 전면 제거 완료)
      drawVignette(g, w, h);
      return;
    }
    // ── 하트 ──
    const perRow = 10;
    const hearts = Math.ceil(d.hpMax / 4);
    const low = s.hp <= 4 && s.hp > 0;
    for (let i = 0; i < hearts; i++) {
      const q = U.clamp(s.hp - i * 4, 0, 4);
      const x = 6 + (i % perRow) * 9, y = 5 + Math.floor(i / perRow) * 8;
      let yy = y;
      if (low && q > 0 && i === Math.ceil(s.hp / 4) - 1) yy += Math.round(Math.sin(W.t * 12) * 1);
      g.drawImage(heartImg(q), x, yy);
    }
    let y = 5 + Math.ceil(hearts / perRow) * 8 + 2;
    // ── MP ──
    const barW = 64;
    if (Object.keys(s.spells).length) {
      bar(g, 7, y, barW, 3, s.mp / d.mpMax, '#4a8aff', '#8ac8ff', '#14203a');
      // 쉬는 동안(MP를 1.5초 쓰지 않으면) 더 빨리 찬다 — 막대 위로 빛이 흐른다
      if (d.mpCalm && s.mp < d.mpMax) { const fw = Math.max(2, Math.round(barW * s.mp / d.mpMax)); g.fillStyle = 'rgba(220,240,255,0.85)'; g.fillRect(7 + Math.floor((performance.now() / 25) % fw), y, 2, 3); }
      y += 5;
    }
    // ── 필살 ──
    const sp = s.special / 100;
    const ready = sp >= 1;
    bar(g, 7, y, barW, 2, sp, ready ? (Math.floor(W.t * 8) % 2 ? '#fff2a8' : '#ffcc4a') : '#d8a040', '#ffe8a8', '#2a2010');
    if (ready) { g.globalAlpha = 0.4 + Math.sin(W.t * 8) * 0.2; g.fillStyle = '#ffe8a8'; g.fillRect(6, y - 1, barW + 2, 4); g.globalAlpha = 1; }
    y += 5;
    // ── 위계 · 빛의 겹 ──
    const need = G.data.expNext(s.lv);
    if (s.exp !== H.lastExp || s.lv !== H.lastLv) { H.expShow = 3; H.lastExp = s.exp; H.lastLv = s.lv; }
    X.digits(g, 'LV', 7, y + 1, '#9d93b6');
    X.digits(g, s.lv, 16, y + 1, '#ffffff');
    const lx = 20 + X.digitsWidth(String(s.lv)) + 2;
    bar(g, lx, y + 2, Math.max(20, barW + 7 - lx), 2, s.exp / need, '#e8e0ff', '#ffffff', '#201a30');
    if (s.pts > 0) { g.fillStyle = Math.floor(W.t * 3) % 2 ? '#ffe066' : '#fff'; g.fillRect(barW + 10, y + 1, 3, 3); }
    y += 9;
    // ── 버프 ──
    const now = s.t;
    let bx = 7;
    for (const b of s.buffs) if (b.until > now) { const left = b.until - now; g.fillStyle = b.col || '#8ae0a0'; g.globalAlpha = left < 5 && Math.floor(W.t * 6) % 2 ? 0.4 : 1; g.fillRect(bx, y, 5, 5); g.globalAlpha = 1; bx += 7; }

    // ── 오른쪽 위: 골드 · 열쇠 · 작은 지도 ──
    const rx = w - 6;
    const mm = drawMini(g, w, h);
    let ry = mm ? mm.y + mm.h + 4 : topRight();
    if (s.gold !== H.lastGold) { H.goldShow = 2; H.lastGold = s.gold; }
    const gs = String(s.gold);
    g.drawImage(icon('coin'), rx - X.digitsWidth(gs) - 16, ry - 1);
    X.digits(g, gs, rx - X.digitsWidth(gs), ry + 3, H.goldShow > 0 ? '#fff0a8' : '#e8d8a8');
    ry += 11;
    const m = W.map;
    if (m && m.dungeon) {
      const k = (s.keys[m.dungeon] || 0);
      g.drawImage(icon('key'), rx - 20, ry - 1); X.digits(g, 'x' + k, rx - X.digitsWidth('x' + k), ry + 3, '#e8d8a8');
      if (s.bigkeys[m.dungeon]) g.drawImage(icon('bigkey'), rx - 34, ry - 2);
      ry += 12;
    }

    // ── 장착 칸: 무기 순환 · 스킬 · 도구 (PC는 오른쪽 아래, 휴대폰은 버튼이 대신) ──
    if (!touch()) {
      const slots = [
        { k: kLbl('bow', 'Tab'), ic: s.tools.bow ? icon('bow') : null, n: s.tools.bow ? s.ammo.arrows : null, lab: '활' },
        { k: kLbl('magic', 'Q'), ic: s.spell ? spellIcon(s.spell) : null, n: null, lab: s.spell ? G.data.SPELLS[s.spell].name : '마법', mp: s.spell ? G.data.SPELLS[s.spell].mp : 0 },
        { k: kLbl('tool', 'C'), ic: s.tool ? toolIcon(s.tool) : null, n: s.tool === 'bomb' ? s.ammo.bombs : null, lab: s.tool ? G.data.ITEMS[s.tool].name : '도구' },
      ];
      let sx = w - 6 - slots.length * 24;
      const sy = h - 26;
      for (const sl of slots) {
        g.fillStyle = 'rgba(11,9,20,0.72)'; g.fillRect(sx, sy, 21, 21);
        g.strokeStyle = sl.ic ? 'rgba(240,204,110,0.55)' : 'rgba(157,147,182,0.25)'; g.lineWidth = 1; g.strokeRect(sx + 0.5, sy + 0.5, 20, 20);
        if (sl.ic) g.drawImage(sl.ic, sx + 3, sy + 3);
        if (sl.n != null) X.digits(g, sl.n, sx + 20 - X.digitsWidth(String(sl.n)), sy + 15, sl.n > 0 ? '#ffffff' : '#ff6a7a');
        if (sl.mp && s.mp < sl.mp) { g.fillStyle = 'rgba(0,0,40,0.5)'; g.fillRect(sx + 1, sy + 1, 19, 19); }
        drawKey(g, sl.k, sx + 1, sy - 7);
        sx += 24;
      }
      // 빠른 소비 슬롯 (왼쪽 아래, 4=HP 회복 · 5=MP/전술 · 도구 순환 힌트)
      if (G.combat && G.combat.findQuickItem) {
        const q1 = G.combat.findQuickItem(s, 1), q2 = G.combat.findQuickItem(s, 2);
        const qslots = [
          { k: kLbl('quick1', '4'), ic: q1 ? icon('heart') : icon('none'), n: q1 ? (s.inv[q1] || 0) : 0, on: !!q1 },
          { k: kLbl('quick2', '5'), ic: q2 ? icon(q2.startsWith('tc_') ? 'light' : 'ice') : icon('none'), n: q2 ? (s.inv[q2] || 0) : 0, on: !!q2 },
        ];
        let qx = 6;
        const qy = h - 24;
        for (const qs of qslots) {
          g.fillStyle = 'rgba(11,9,20,0.72)'; g.fillRect(qx, qy, 19, 19);
          g.strokeStyle = qs.on ? 'rgba(240,204,110,0.55)' : 'rgba(157,147,182,0.22)'; g.lineWidth = 1; g.strokeRect(qx + 0.5, qy + 0.5, 18, 18);
          g.globalAlpha = qs.on ? 1 : 0.35; g.drawImage(qs.ic, qx + 3, qy + 3); g.globalAlpha = 1;
          if (qs.on) X.digits(g, qs.n, qx + 18 - X.digitsWidth(String(qs.n)), qy + 13, '#ffffff');
          drawKey(g, qs.k, qx + 1, qy - 7);
          qx += 22;
        }
        const tCount = Object.keys(s.tools || {}).filter((k) => k !== 'bow').length;
        if (tCount > 1) {
          g.font = "8px 'Galmuri11', monospace";
          txt(g, '[' + kLbl('toolNext', 'V') + '] 도구 순환', qx + 2, qy + 14, '#c8c0d8');
        }
      }
      // 필살 준비 표시
      if (ready) { g.font = "12px 'Galmuri11', monospace"; g.textAlign = 'right'; txt(g, '필살 준비 [' + kLbl('special', 'R') + ']', w - 6, h - 36, Math.floor(W.t * 4) % 2 ? '#ffe8a8' : '#ffcc4a'); g.textAlign = 'left'; }
    }

    // ── 기력 고리 (주인공 옆) ──
    if (p.stamina < p.staminaMax - 0.5 || p.exhausted) {
      const cx = Math.round(p.x - W.cam.x + 11), cy = Math.round(p.y - W.cam.y - 22 - (p.jz || 0));
      const k = p.stamina / p.staminaMax;
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(11,9,20,0.7)'; g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = p.exhausted ? (Math.floor(W.t * 8) % 2 ? '#ff5a3a' : '#ffa03a') : k < 0.3 ? '#ffd84a' : '#8ae07a';
      g.beginPath(); g.arc(cx, cy, 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke();
    }
    // 카운터 기회
    if (p.counterT > 0 && s.skills.sw_counter) { g.font = "12px 'Galmuri11', monospace"; g.textAlign = 'center'; txt(g, '반격!', Math.round(p.x - W.cam.x), Math.round(p.y - W.cam.y - 34), '#8ad8ff'); g.textAlign = 'left'; }

    drawHint(g);

    drawBoss(g, w, h);
    drawVignette(g, w, h);
    // 추위 · 더위 경고
    if (H.env) { g.font = "12px 'Galmuri11', monospace"; txt(g, H.env.text, 7, y + 12, H.env.col); }
  }
  /** 기억 속 할 일 띠 (위 가운데) · 멈춰 있으면 다음 볼 것 쪽으로 화살표 */
  function drawMem(g, w, h, p, mi) {
    const W = G.world;
    // 한 줄로 작게 (방 위쪽 벽의 물건을 가리지 않게) — 들어선 직후 몇 초만 제목을 덧붙인다
    g.font = "12px 'Galmuri11', monospace"; g.textAlign = 'center';
    const body = mi.text + (mi.prog ? ' ' + mi.prog : '');
    let t = (mi.fresh ? mi.title + ' — ' : '◆ ') + body;
    const maxW = touch() ? Math.floor(w * 0.6) : w - 20;   // 휴대폰: 오른쪽 위 지도 · 메뉴 버튼을 가리지 않게
    if (g.measureText(t).width > maxW) t = '◆ ' + body;                          // 좁으면 제목을 뺀다
    if (g.measureText(t).width > maxW) g.font = "8px 'Galmuri11', monospace";    // 그래도 넘치면 작은 글씨
    const bw = Math.min(maxW + 12, g.measureText(t).width + 16), bx = Math.round(w / 2 - bw / 2), by = 3;
    g.fillStyle = 'rgba(14,8,26,0.72)'; g.fillRect(bx, by, bw, 15);
    g.fillStyle = '#b87aff'; g.fillRect(bx, by + 14, bw, 1);
    txt(g, t, Math.round(w / 2), by + 11, mi.fresh ? '#e8d8ff' : '#f4ecdc');
    g.textAlign = 'left';
    if (mi.arrow) {
      const px0 = p.x - W.rcx, py0 = p.y - W.rcy - 14, a = Math.atan2(mi.arrow.y - p.y, mi.arrow.x - p.x);
      const r = 22 + Math.sin(W.t * 6) * 3, ax = px0 + Math.cos(a) * r, ay = py0 + Math.sin(a) * r;
      g.save(); g.translate(Math.round(ax), Math.round(ay)); g.rotate(a);
      g.fillStyle = '#0b0914'; g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -6); g.lineTo(-2, 0); g.lineTo(-5, 6); g.closePath(); g.fill();
      g.fillStyle = '#e8c8ff'; g.beginPath(); g.moveTo(5, 0); g.lineTo(-4, -4); g.lineTo(-1, 0); g.lineTo(-4, 4); g.closePath(); g.fill();
      g.restore();
    }
  }
  function drawHint(g) {
    const W = G.world;
    // ── 말 걸기 · 조사 안내 ──
    if (G.interact && G.interact.hint) {
      const ht = G.interact.hint;
      const hx = Math.round(ht.x - W.rcx), hy = Math.round(ht.y - W.rcy - (ht.h || 26) - 8 + Math.sin(W.t * 5));
      g.font = "12px 'Galmuri11', monospace";
      const label = ht.label;
      const ik = kLbl('interact', kLbl('attack', 'J'));
      const kw = touch() ? 0 : Math.max(9, Math.ceil(g.measureText(ik).width) + 4);
      const tw = Math.ceil(g.measureText(label).width) + (touch() ? 8 : kw + 9);
      const bx = Math.round(hx - tw / 2);
      g.fillStyle = 'rgba(11,9,20,0.85)'; g.fillRect(bx, hy - 12, tw, 15);
      g.fillStyle = '#f0cc6e'; g.fillRect(bx, hy + 3, tw, 1);
      if (!touch()) { g.fillStyle = '#f0cc6e'; g.fillRect(bx + 3, hy - 9, kw, 9); g.fillStyle = '#0b0914'; g.font = "12px 'Galmuri11', monospace"; g.fillText(ik, bx + 5, hy - 1); }
      g.font = "12px 'Galmuri11', monospace"; txt(g, label, bx + (touch() ? 4 : kw + 5), hy, '#f4ecdc');
    }
  }
  function drawVignette(g, w, h) {
    const s = G.state;
    const d = G.st.derive(s);
    let a = 0;
    if (H.hurtT > 0) a = H.hurtT * 1.4;
    if (s.hp > 0 && s.hp <= 4 && d.hpMax > 4) a = Math.max(a, 0.18 + Math.sin(G.world.t * 5) * 0.08);
    if (a > 0) {
      const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7);
      gr.addColorStop(0, 'rgba(160,0,30,0)'); gr.addColorStop(1, 'rgba(160,0,30,' + Math.min(0.6, a) + ')');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  }
  function drawBoss(g, w, h) {
    const b = H.boss;
    const tag = bossTag();
    const st = document.getElementById('stage');
    if (!b || (b.dead && H.bossShow <= 0)) {
      if (!tag.hidden) tag.hidden = true;
      if (st) st.classList.remove('has-boss');
      return;
    }
    const topMode = !!(domHudOn() && !touch());
    if (st) st.classList.toggle('has-boss', true);
    const bw = Math.min(topMode ? 180 : 220, w - (topMode ? 180 : 120));
    const x = Math.round((w - bw) / 2);
    const y = topMode ? 14 : h - 10;
    const k = b.duel && b.hp <= 1 ? 0 : Math.max(0, b.hp / b.maxHp);
    if (b.duel && b.hp <= 1) H.bossLag = 0;
    H.bossLag = H.bossLag == null ? k : U.lerp(H.bossLag, k, 0.04);
    g.fillStyle = 'rgba(11,9,20,0.88)'; g.fillRect(x - 2, y - 2, bw + 4, 8);
    // 이름은 화면 해상도 그대로(작고 또렷하게) — 캔버스 글씨는 3배로 커진다
    const full = b.title || b.name, cut = full.lastIndexOf('·');
    const key = full + '|' + (b.phase2 ? 1 : 0);
    if (tag.dataset.k !== key) { tag.dataset.k = key; tag.innerHTML = (cut > 0 ? '<small>' + full.slice(0, cut).trim() + '</small>' : '') + '<b>' + (cut > 0 ? full.slice(cut + 1).trim() : full) + '</b>'; tag.classList.toggle('rage', !!b.phase2); }
    if (tag.hidden) tag.hidden = false;
    if (topMode && st) {
      const cv = document.getElementById('cv');
      if (cv) {
        const cr = cv.getBoundingClientRect(), sr = st.getBoundingClientRect();
        if (cr.height > 10) {
          const barTop = (cr.top - sr.top) + (y - 3) * (cr.height / h);
          const th = tag.offsetHeight || 28;
          tag.style.top = Math.max(4, Math.round(barTop - th - 4)) + 'px';
          tag.style.bottom = 'auto';
        }
      }
    } else {
      tag.style.top = '';
      tag.style.bottom = '';
    }
    g.fillStyle = '#2a1020'; g.fillRect(x, y, bw, 4);
    g.fillStyle = '#ffe8a8'; g.fillRect(x, y, Math.round(bw * H.bossLag), 4);
    g.fillStyle = b.phase2 ? '#c83aff' : '#ff3a5a'; g.fillRect(x, y, Math.round(bw * k), 4);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y, Math.round(bw * k), 1);
    if (b.phases) for (const ph of b.phases) { g.fillStyle = '#0b0914'; g.fillRect(x + Math.round(bw * ph), y, 1, 4); }
  }
  function bossTag() {
    if (H.tag) return H.tag;
    const d = document.createElement('div'); d.id = 'bosstag'; d.hidden = true;
    document.getElementById('stage').appendChild(d);
    H.tag = d; return d;
  }
  function bar(g, x, y, w, h, k, c1, c2, bg) {
    g.fillStyle = '#0b0914'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    const fw = Math.round(w * U.clamp(k, 0, 1));
    g.fillStyle = c1; g.fillRect(x, y, fw, h);
    g.fillStyle = c2; g.fillRect(x, y, fw, 1);
  }
  function drawKey(g, k, x, y) {
    g.font = "8px 'Galmuri11', monospace";
    const kw = Math.max(6, Math.ceil(g.measureText(k).width) + 2);
    g.fillStyle = 'rgba(11,9,20,0.85)'; g.fillRect(x - 1, y - 1, kw + 1, 7);
    g.fillStyle = '#c8c0d8'; g.fillText(k, x, y + 5);
  }
  function txt(g, s, x, y, col) { g.fillStyle = '#0b0914'; g.fillText(s, x + 1, y + 1); g.fillText(s, x, y + 1); g.fillStyle = col; g.fillText(s, x, y); }

  /* ───────── 작은 지도 (넓은 지도에서만) ───────── */
  /** 오른쪽 위 맨 윗줄: 휴대폰은 시스템 버튼(지도 · 메뉴)이 오른쪽 위에 있으면 바로 그 아래, 아래에 있으면(세로 화면) 맨 위
      (예전엔 휴대폰이면 늘 40 — 가로 화면에선 버튼 아래로 한참 비었고, 세로 화면에선 버튼이 아래인데도 내려와 있었다) */
  let topCache = 5, topAt = -1;
  function topRight() {
    if (!touch()) return 5;
    const now = G.world ? G.world.t : 0;
    if (topAt >= 0 && Math.abs(now - topAt) < 0.5) return topCache;
    topAt = now;
    const sb = document.getElementById('sysbtns'), cv = document.getElementById('cv');
    if (!sb || !cv) return (topCache = 40);
    const r = sb.getBoundingClientRect(), c = cv.getBoundingClientRect();
    if (!r.height || !c.height || r.top > c.top + c.height / 2 || r.left + r.width < c.left + c.width / 2) return (topCache = 5);
    const k = cv.height / c.height;   // 캔버스 픽셀 / 화면 픽셀
    return (topCache = U.clamp(Math.ceil((r.bottom - c.top) * k) + 3, 5, 40));
  }
  function drawMini(g, w) {
    const W = G.world, m = W.map, s = G.state;
    if (!m || !m.minimap || s.settings.minimap === false) return null;
    if (!m.miniImg) buildMini(m);
    const mw = 64, mh = 44;
    const x = w - mw - 6, y = topRight();
    const p = W.player;
    const ptx = p.x / TS, pty = p.y / TS;
    const sc = m.miniScale || 1; // 칸당 픽셀
    const sx = U.clamp(ptx * sc - mw / 2, 0, m.miniImg.width - mw), sy = U.clamp(pty * sc - mh / 2, 0, m.miniImg.height - mh);
    g.fillStyle = 'rgba(11,9,20,0.8)'; g.fillRect(x - 1, y - 1, mw + 2, mh + 2);
    g.globalAlpha = 0.9; g.drawImage(m.miniImg, Math.round(sx), Math.round(sy), mw, mh, x, y, mw, mh); g.globalAlpha = 1;
    // 안개 (가 본 곳만)
    if (m.fog) { g.drawImage(m.fogCanvas(), Math.round(sx), Math.round(sy), mw, mh, x, y, mw, mh); }
    // 표시: 이정표 · 목적지
    for (const mk of (m.markers || [])) {
      const mx = x + mk.x * sc - sx, my = y + mk.y * sc - sy;
      if (mx < x || my < y || mx > x + mw || my > y + mh) continue;
      g.fillStyle = mk.col || '#8ad8ff'; g.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 2, 2);
    }
    const goal = G.story && (G.story.goalOn ? G.story.goalOn(m.id) : G.story.goal && G.story.goal());   // 다른 지도의 목표는 그리로 가는 문을
    if (goal && goal.map === m.id) {
      let gx = x + goal.x * sc - sx, gy = y + goal.y * sc - sy;
      const inside = gx >= x && gy >= y && gx <= x + mw && gy <= y + mh;
      gx = U.clamp(gx, x + 1, x + mw - 2); gy = U.clamp(gy, y + 1, y + mh - 2);
      if (inside || Math.floor(W.t * 3) % 2) { g.fillStyle = '#ffcc4a'; g.fillRect(Math.round(gx) - 1, Math.round(gy) - 1, 3, 3); }
    }
    g.fillStyle = Math.floor(W.t * 4) % 2 ? '#ffffff' : '#ff4a6a';
    g.fillRect(Math.round(x + ptx * sc - sx) - 1, Math.round(y + pty * sc - sy) - 1, 3, 3);
    g.strokeStyle = 'rgba(240,204,110,0.45)'; g.strokeRect(x - 0.5, y - 0.5, mw + 1, mh + 1);
    return { x, y, w: mw, h: mh };
  }
  /** 지도 한 장을 칸당 1픽셀 그림으로 */
  function buildMini(m) {
    const sc = m.miniScale || 1;
    const c = X.canvas(m.w * sc, m.h * sc), g = X.ctx(c);
    const img = g.createImageData(m.w, m.h), d = img.data;
    const colOf = {};
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const t = m.T(x, y), hh = m.H(x, y), o = m.O(x, y), rg = m.regName(x, y);
      const key = t + '|' + rg + '|' + (o && G.objs.DEF[o] && G.objs.DEF[o].solid ? 1 : 0);
      let col = colOf[key];
      if (!col) {
        const P = TL.PAL[rg] || TL.PAL.green;
        col = TL.miniCol(t, P);
        if (key.endsWith('|1')) col = U.shade(col, 0.7);
        colOf[key] = col;
      }
      const [r, gg, bb] = U.rgb(col);
      const f = 0.86 + hh * 0.05;
      const i = (y * m.w + x) * 4;
      d[i] = Math.min(255, r * f); d[i + 1] = Math.min(255, gg * f); d[i + 2] = Math.min(255, bb * f); d[i + 3] = 255;
    }
    const tmp = X.canvas(m.w, m.h); tmp.getContext('2d').putImageData(img, 0, 0);
    g.imageSmoothingEnabled = false; g.drawImage(tmp, 0, 0, m.w * sc, m.h * sc);
    // 건물 표시
    for (const b of (m.buildings || [])) { g.fillStyle = '#e8c890'; g.fillRect(b.x * sc, b.y * sc, Math.max(1, b.w * sc), Math.max(1, b.h * sc)); }
    m.miniImg = c;
  }

  function update(dt) {
    if (H.hurtT > 0) H.hurtT -= dt;
    if (H.expShow > 0) H.expShow -= dt;
    if (H.goldShow > 0) H.goldShow -= dt;
    if (H.boss && H.boss.dead) H.bossShow -= dt;
    // 휴대폰 버튼 표시 갱신
    H.btnT = (H.btnT || 0) - dt;
    if (H.btnT <= 0 && touch()) { H.btnT = 0.25; syncButtons(); }
  }
  const btnCache = {};
  /** 휴대폰 버튼 한 개: 글자 · 그림 · 흐림 (바뀐 때만 고친다) */
  function setBtn(act, label, dim, ready, glyph) {
    const key = act + label + dim + ready + (glyph || '');
    if (btnCache[act] === key) return;
    btnCache[act] = key;
    const el = document.querySelector('.tb[data-act="' + act + '"]');
    if (!el) return;
    el.querySelector('small').textContent = label;
    if (glyph) el.querySelector('i').textContent = glyph;
    el.style.opacity = dim ? '0.28' : '';
    if (act === 'special') el.classList.toggle('ready', !!ready);
  }
  function syncButtons() {
    const s = G.state;
    const set = setBtn;
    // 공격 · 바꾸기 · 스킬 버튼은 든 무기를 따른다 (stance.js)
    if (H.weaponButtons) H.weaponButtons(set);
    else {
      set('bow', s.tools.bow ? '활 ' + s.ammo.arrows : '활', !s.tools.bow);
      set('magic', s.spell ? G.data.SPELLS[s.spell].name : '마법', !s.spell || s.mp < (s.spell ? G.data.SPELLS[s.spell].mp : 99));
    }
    set('tool', s.tool ? G.data.ITEMS[s.tool].name + (s.tool === 'bomb' ? ' ' + s.ammo.bombs : '') : '도구', !s.tool);
    set('special', s.special >= 100 ? '필살!' : Math.floor(s.special) + '%', false, s.special >= 100);
    // 기억 속: 버튼은 하나 — 살피기(말 걸기 · 만지기). 칼 · 구르기 · 도구 · 스킬은 숨긴다
    const mem = !!(G.story && G.story.memNow && G.story.memNow());
    const tp = document.getElementById('touch'); if (tp && tp.classList.contains('mem') !== mem) tp.classList.toggle('mem', mem);
    if (mem) set('attack', '살피기', false, false, '◎');
  }
  function hurt() { H.hurtT = 0.35; }
  function specialReady() { H.readyT = 1; if (G.ui && G.ui.toast) G.ui.toast('필살기 준비 — [' + kLbl('special', 'R') + '] 빛의 일섬', 'gold'); }
  function setBoss(b) { H.boss = b; H.bossShow = 2; H.bossLag = 1; }
  function cutin(text, sub, col) { if (G.cine && G.cine.cutin) G.cine.cutin({ who: 'hero', title: text, sub: sub || '', short: true, col, face: 'angry', sfx: 'skill' }); }

  function flashSave(label, meta) {
    if (typeof document === 'undefined') return;
    let el = document.getElementById('rh-save-ind');
    if (!el) {
      const stage = document.getElementById('stage');
      if (!stage) return;
      el = document.createElement('div');
      el.id = 'rh-save-ind';
      stage.appendChild(el);
    }
    meta = meta || {};
    const reason = meta.reason || '';
    const slot = meta.slot || '';
    const kind = reason === 'quick' ? 'quick' : (reason === 'manual' || (slot && slot !== 'auto') ? 'manual' : 'auto');
    const glyph = kind === 'quick' ? '⚡' : (kind === 'manual' ? '◆' : '✦');
    const fallback = kind === 'quick' ? '빠른 저장됨' : (kind === 'manual' ? '수동 저장됨' : '자동 저장됨');
    el.dataset.kind = kind;
    el.textContent = glyph + ' ' + (label || fallback);
    el.className = 'on kind-' + kind;
    clearTimeout(H._saveIndT);
    H._saveIndT = setTimeout(() => { el.classList.remove('on'); }, kind === 'auto' ? 1800 : 2300);
  }
  function syncDomQuest(s) {
    const D = ensureDomHud();
    if (!D || !D.questWrap || !s) return;
    const isBlocked = !!(G.ui && G.ui.blocking && G.ui.blocking());
    const isCine = !!(G.cine && G.cine.active && G.cine.active());
    if (H.hidden || isBlocked || isCine) {
      if (!D.questWrap.hidden) D.questWrap.hidden = true;
      return;
    }
    const W = G.world;
    const mapId = W && W.map ? W.map.id : null;
    const cleanTxt = (v) => String(v || '').replace(/\[\/?[a-z0-9]+\]/gi, '').replace(/\n+/g, ' ').trim();
    const CAT_META = {
      main: { badge: '메인', col: '#ffd85a' },
      sub: { badge: '서브', col: '#78e4a8' },
      branch: { badge: '분기', col: '#d89aff' },
    };
    let cat = 'main', badge = '', col = '#ffd85a', title = '', text = '';
    if (G.story && typeof G.story.trackedGoal === 'function') {
      try {
        const tg = G.story.trackedGoal(mapId);
        if (tg && (tg.title || tg.text || tg.desc || tg.sub || tg.label)) {
          cat = CAT_META[tg.cat] ? tg.cat : 'main';
          const cm = CAT_META[cat];
          badge = tg.badge || cm.badge;
          col = tg.col || cm.col;
          title = cleanTxt(tg.title || tg.name || tg.label || '현재 목표');
          text = cleanTxt(tg.text || tg.desc || tg.sub || '');
        }
      } catch (_) { /* 안전 폴백 */ }
    }
    if (!title && !text && G.branchQuests && typeof G.branchQuests.activeTracker === 'function') {
      try {
        const tr = G.branchQuests.activeTracker(s);
        if (tr && (tr.title || tr.sub || tr.text || tr.step)) {
          cat = 'branch'; badge = '분기'; col = '#d89aff';
          title = cleanTxt(tr.title || tr.name || '추적 중인 의뢰');
          text = cleanTxt(tr.sub || tr.text || tr.step || tr.desc || '');
        }
      } catch (_) { /* 안전 폴백 */ }
    }
    if (!text && G.story && typeof G.story.goalText === 'function') {
      try {
        const gt = cleanTxt(G.story.goalText());
        if (gt) {
          if (!title) { cat = 'main'; badge = '메인'; col = '#ffd85a'; title = '현재 목표'; }
          text = gt;
        }
      } catch (_) { /* 무시 */ }
    }
    if (!title && !text) {
      if (!D.questWrap.hidden) D.questWrap.hidden = true;
      return;
    }
    const qKey = [cat, badge, col, title, text].join('|');
    if (domCache.quest !== qKey) {
      domCache.quest = qKey;
      D.questWrap.style.setProperty('--qc', col);
      D.questWrap.dataset.cat = cat;
      if (D.questBadge) {
        D.questBadge.textContent = badge;
        D.questBadge.hidden = !badge;
        D.questBadge.className = 'rh-q-badge ' + cat;
      }
      if (D.questTitle) D.questTitle.textContent = title;
      if (D.questText) D.questText.textContent = text;
    }
    if (D.questWrap.hidden) D.questWrap.hidden = false;
  }

  function showAssistCallout(o) {
    if (!o || typeof document === 'undefined') return null;
    const D = ensureDomHud();
    let el = (D && D.assist) || document.getElementById('rh-assist');
    if (!el) {
      const stage = document.getElementById('stage');
      if (!stage) return null;
      el = document.createElement('div');
      el.id = 'rh-assist';
      el.innerHTML = '<div id="rh-assist-face"><canvas id="rh-assist-cv" width="128" height="128"></canvas></div><div class="rh-assist-body"><small id="rh-assist-title"></small><b id="rh-assist-line"></b></div>';
      stage.appendChild(el);
    }
    const cv = document.getElementById('rh-assist-cv');
    if (cv && (cv.width !== 128 || cv.height !== 128)) { cv.width = 128; cv.height = 128; }
    const titleEl = document.getElementById('rh-assist-title');
    const lineEl = document.getElementById('rh-assist-line');
    const col = o.col || (o.cid && G.cast && G.cast.color ? G.cast.color(o.cid) : null) || '#f0cc6e';
    el.style.setProperty('--ac', col);
    if (titleEl) titleEl.textContent = o.title || '인연 지원';
    if (lineEl) lineEl.textContent = o.line || '';
    if (cv && o.cid && G.portraits && typeof G.portraits.draw === 'function') {
      try { G.portraits.draw(cv, o.cid, o.face || 'happy'); } catch (_) { /* 무시 */ }
    }
    el.hidden = false;
    el.classList.add('on');
    clearTimeout(H._assistT);
    const ms = Math.max(800, Math.round((o.sec || 2.8) * 1000));
    H._assistT = setTimeout(() => {
      el.classList.remove('on');
      H._assistHideT = setTimeout(() => { el.hidden = true; }, 260);
    }, ms);
    return el;
  }

  Object.assign(H, { draw, update, hurt, specialReady, setBoss, cutin, icon, heartImg, buildMini, syncButtons, setVisible, domHudOn, ensureDomHud, flashSave, showAssistCallout, syncDomQuest });
  G.hud = H;
})();
