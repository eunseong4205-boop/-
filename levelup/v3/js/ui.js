/* 화면 UI(DOM): 알림 · 대사창(얼굴 · 이름 · 타자기) · 선택지 · 메뉴(가방 · 장비 · 기술 · 부탁 · 수첩 · 지도 · 설정) · 상점 · 대장간 · 이정표 · 타이틀 · 쓰러짐
   키보드 · 게임패드 · 터치 모두 같은 규칙: 방향으로 고르고, 공격(확인)으로 정하고, 구르기/Esc(취소)로 닫는다. */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, I = G.input, X = G.gfx;
  const $ = (id) => document.getElementById(id);
  const S = () => G.state;
  const sfx = (k) => G.audio && G.audio.sfx(k);
  const UI = { dlg: null, ch: null, modal: null, tap: false, toastN: 0 };
  const kLbl = (a, fb) => (G.input && G.input.keyLabel ? G.input.keyLabel(a) : fb);
  let rebindAct = null, rebindCleanup = null;
  function cancelRebind() {
    if (rebindCleanup) { rebindCleanup(); rebindCleanup = null; }
    rebindAct = null;
    if (G.input) G.input.capturing = false;
  }

  /* ───────── 글 꾸미기: [y]금색[/] [r] [b] [g] [p] [w] [s] [big] [shake] · {n} 이름 · | 멈춤 ───────── */
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function nameSub(t) { const s = S(); return U.nameSub(t, (s && s.name) || '아린'); }
  function segs(text) {
    const out = [];
    let cls = [];
    const re = /\[(\/|y|r|b|g[1-5]|g|p|w|s|big|shake)\]/g;
    let last = 0, m;
    text = nameSub(text);
    while ((m = re.exec(text))) {
      if (m.index > last) out.push({ cls: cls.slice(), t: text.slice(last, m.index) });
      if (m[1] === '/') cls.pop(); else cls.push(m[1]);
      last = re.lastIndex;
    }
    if (last < text.length) out.push({ cls: cls.slice(), t: text.slice(last) });
    return out;
  }
  function render(sg, n) {
    let html = '', left = n == null ? 1e9 : n;
    for (const s of sg) {
      if (left <= 0) break;
      const t = s.t.replace(/\|/g, '');
      const part = t.slice(0, left); left -= t.length;
      const inner = esc(part).replace(/\n/g, '<br>');
      html += s.cls.length ? '<span class="' + s.cls.join(' ') + '">' + inner + '</span>' : inner;
    }
    return html;
  }
  function markup(text) { return render(segs(text)); }
  function plainLen(sg) { return sg.reduce((a, s) => a + s.t.replace(/\|/g, '').length, 0); }

  /* ───────── 알림 · 현수막 ───────── */
  /** key를 주면 같은 key의 알림을 새로 쌓지 않고 그 자리에서 고친다 (수련 진행 등) */
  function toast(text, kind, key) {
    const box = $('toasts');
    let el = key ? box.querySelector('[data-key="' + key + '"]') : null;
    if (!el) { el = document.createElement('div'); if (key) el.dataset.key = key; box.appendChild(el); }
    el.className = 'toast ' + (kind || '');
    el.innerHTML = markup(text);
    // 같은 key로 다시 오면 처음부터 다시 보인다 — 예전엔 글만 바꾸고 사라지는 움직임(2.8초 뒤 투명)은 그대로 두어,
    // 막힌 입구를 두 번째로 밟으면 이미 투명해진 알림에 글만 바뀌어 아무것도 뜨지 않았다
    // 아직 보이는 중이면 떠오르는 움직임 없이 그대로 다시 머문다(거듭 밀 때 깜박이지 않게)
    if (key) {
      const now = performance.now(), shown = el._at && now - el._at < 3500;
      el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; el.style.animationDuration = '4.4s';
      el.style.animationDelay = shown ? '-0.36s' : '';
      el._at = shown ? now - 360 : now;
    }
    while (box.children.length > 4) box.firstChild.remove();
    clearTimeout(el._t); el._t = setTimeout(() => el.remove(), key ? 4500 : 2900);
  }
  function banner(title, sub, sec) {
    const el = $('banner');
    $('banner-title').textContent = title; $('banner-sub').textContent = sub || '';
    el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(UI.bannerT); UI.bannerT = setTimeout(() => { el.hidden = true; }, (sec || 2.4) * 1000);
  }

  /* ───────── 대사창 ───────── */
  const SPEED = [0, 22, 40, 90];
  function say(o) {
    return new Promise((resolve) => {
      const d = $('dialog');
      const sg = segs(o.text || '');
      UI.dlg = { o, sg, n: 0, len: plainLen(sg), t: 0, pause: 0, resolve, done: false, raw: sg.map((s) => s.t).join('') };
      d.hidden = false;
      d.className = (o.style || '') + (o.who || o.ent ? '' : ' noface');
      $('dlg-name').textContent = o.name ? nameSub(o.name) : '';
      const col = o.who && G.cast ? G.cast.color(typeof o.who === 'string' ? o.who : null) : null;
      d.style.setProperty('--nm', col || '');
      d.style.setProperty('--face', col ? U.shade(col, 0.35) : '');
      const fc = $('dlg-cv'), fbox = $('dlg-face');
      if ((o.who || o.ent) && G.portraits) G.portraits.draw(fc, o.who || o.ent, o.face || 'normal');
      if (fbox) {
        const wk = typeof o.who === 'string' ? o.who : (o.name || '');
        const sameWho = UI._lastWho === wk; UI._lastWho = wk;
        fbox.className = 'dlg-talking';
        void fbox.offsetWidth;
        const fa = o.face || 'normal';
        const react = (fa === 'shock' || fa === 'angry' || fa === 'cry') ? 'dlg-shiver' : (fa === 'happy' || fa === 'smile') ? 'dlg-nod' : (!sameWho ? 'dlg-pop' : '');
        if (react) fbox.classList.add(react);
      }
      $('dlg-text').innerHTML = '';
      $('dlg-text').classList.toggle('shake', !!o.shake);
      $('dlg-next').hidden = true;
      const st = $('stage'); if (st) st.classList.add('has-dialog');
      if (o.shake) { G.world.shake(2, 0.25); }
      if (o.auto) UI.dlg.auto = o.auto;
    });
  }
  function closeDialog() { const d = $('dialog'); d.hidden = true; UI.dlg = null; const st = $('stage'); if (st && !UI.ch) st.classList.remove('has-dialog'); }
  function updDialog(dt) {
    const D = UI.dlg; if (!D) return;
    const adv = I.pressed('confirm') || I.pressed('attack') || tapped();
    const spd = SPEED[(S() && S().settings.textSpeed) || 2] || 40;
    if (!D.done) {
      if (adv) { D.n = D.len; }
      else if (D.pause > 0) D.pause -= dt;
      else {
        D.t += dt * spd;
        while (D.t >= 1 && D.n < D.len) {
          D.t -= 1; D.n++;
          // | 는 잠깐 멈춤, 문장부호 뒤는 조금 쉰다
          const ch = charAt(D, D.n - 1);
          if (ch === '.' || ch === '?' || ch === '!' || ch === '…' || ch === '—') { D.pause = ch === '…' || ch === '—' ? 0.16 : 0.11; break; }
          if (ch === ',') { D.pause = 0.05; break; }
          if (D.n % 2 === 0 && ch !== ' ' && G.audio) G.audio.blip(D.o.voice || voiceOf(D.o.who));
        }
        if (pauseAt(D)) D.pause = 0.28;
      }
      $('dlg-text').innerHTML = render(D.sg, D.n);
      if (D.n >= D.len) { D.done = true; $('dlg-next').hidden = !!D.o.keep; D.doneT = 0; const fb = $('dlg-face'); if (fb) fb.classList.remove('dlg-talking'); }
      if (adv) I.eat('confirm', 'attack', 'dodge');
      return;
    }
    D.doneT += dt;
    if (D.o.keep) { const r = D.resolve; UI.dlg = Object.assign({}, D, { resolve: null, kept: true }); if (r) r(); UI.dlg = null; return; }
    if ((adv && D.doneT > 0.08) || (D.auto && D.doneT > D.auto)) {
      I.eat('confirm', 'attack', 'dodge');
      sfx('tick');
      const r = D.resolve;
      UI.dlg = null;
      $('dialog').hidden = true;
      const st = $('stage'); if (st && !UI.ch) st.classList.remove('has-dialog');
      r(true);
    }
  }
  function charAt(D, i) { const s = D.sg.map((x) => x.t.replace(/\|/g, '')).join(''); return s[i]; }
  function pauseAt(D) {
    // 원문에서 n번째 글자 바로 뒤에 | 가 있으면
    let k = 0;
    for (const s of D.sg) for (let i = 0; i < s.t.length; i++) { if (s.t[i] === '|') { if (k === D.n && !D.pausedAt?.[k]) { D.pausedAt = D.pausedAt || {}; D.pausedAt[k] = 1; return true; } continue; } k++; }
    return false;
  }
  function voiceOf(w) { if (!w) return 1; if (typeof w === 'string' && G.cast) return G.cast.voice(w); if (w.voice) return w.voice; return 1; }
  function tapped() { const t = UI.tap; UI.tap = false; return t; }

  /* ───────── 선택지 ───────── */
  function choose(list) {
    return new Promise((resolve) => {
      const box = $('choices');
      box.innerHTML = '';
      list.forEach((x, i) => {
        const b = document.createElement('button');
        b.className = 'ch';
        const tags = [];
        if (x.check && x.check.stat && x.check.req != null) {
          const stNm = (G.prog && G.prog.STAT_NAME && G.prog.STAT_NAME[x.check.stat]) || x.check.stat;
          const curVal = (G.st && G.state ? (G.st.derive(G.state).stats[x.check.stat] || 0) : 0);
          const ok = curVal >= x.check.req;
          tags.push('<span class="tag ch-check ' + (ok ? 'ok' : 'fail') + '">' + esc(stNm) + ' ' + x.check.req + '+ ' + (ok ? '✓' : '✕') + '</span>');
        }
        if (x.tag) {
          const tLabel = { dawn: '새벽', order: '질서', night: '밤' }[x.tag] || x.tag;
          tags.push('<span class="tag ' + esc(x.tag) + '">' + esc(tLabel) + '</span>');
        }
        if (x.rel) {
          tags.push('<span class="tag rel">♥ ' + esc(x.rel) + '</span>');
        } else if (x.bond) {
          tags.push('<span class="tag rel">♥ 인연</span>');
        }
        const keyBadge = i < 9 ? '<span class="ch-key">' + (i + 1) + '</span>' : '<span class="ch-key">·</span>';
        b.innerHTML = keyBadge + '<span class="ch-main">' + markup(x.t) + (x.sub ? '<small>' + markup(x.sub) + '</small>' : '') + '</span>' + (tags.length ? '<span class="ch-tags">' + tags.join('') + '</span>' : '');
        b.addEventListener('click', (e) => { e.stopPropagation(); if (UI.ch) pick(i); });
        b.addEventListener('pointerenter', () => { if (UI.ch) { UI.ch.sel = i; hl(); } });
        box.appendChild(b);
      });
      box.hidden = false;
      const st = $('stage'); if (st) st.classList.add('has-dialog');
      UI.ch = { list, sel: 0, resolve, t: 0 };
      hl();
      sfx('open');
    });
  }
  function hl() { const C = UI.ch; if (!C) return; [...$('choices').children].forEach((b, i) => b.classList.toggle('sel', i === C.sel)); const el = $('choices').children[C.sel]; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }
  function pick(i) { const C = UI.ch; if (!C) return; UI.ch = null; $('choices').hidden = true; const st = $('stage'); if (st && !UI.dlg) st.classList.remove('has-dialog'); sfx('select'); I.eat('confirm', 'attack', 'dodge'); C.resolve(i); }
  function updChoice(dt) {
    const C = UI.ch; if (!C) return;
    C.t += dt;
    const nv = I.nav4();
    if (nv === 'up') { C.sel = (C.sel + C.list.length - 1) % C.list.length; hl(); sfx('move'); }
    if (nv === 'down') { C.sel = (C.sel + 1) % C.list.length; hl(); sfx('move'); }
    if (C.t > 0.15 && (I.pressed('confirm') || I.pressed('attack'))) pick(C.sel);
    tapped();
  }

  /* ───────── 모달 (메뉴 · 상점 …) ───────── */
  /** tabs: [{id, name, render(body, M)}] */
  function openModal(o) {
    const el = $('modal');
    el.innerHTML = '';
    const M = { o, tab: o.tab || (o.tabs && o.tabs[0].id), sel: 0, el, onClose: o.onClose, sub: null };
    UI.modal = M;
    const head = document.createElement('div'); head.className = 'm-head';
    head.innerHTML = '<div class="m-title">' + esc(o.title) + '</div>';
    const close = document.createElement('button'); close.className = 'm-close'; close.textContent = '닫기';
    close.addEventListener('click', () => closeModal());
    head.appendChild(close);
    el.appendChild(head);
    if (o.tabs && o.tabs.length > 1) {
      const tabs = document.createElement('div'); tabs.className = 'm-tabs';
      for (const t of o.tabs) { const b = document.createElement('button'); b.className = 'm-tab'; b.textContent = t.name; b.dataset.tab = t.id; b.addEventListener('click', () => setTab(t.id)); tabs.appendChild(b); }
      el.appendChild(tabs);
      M.tabsEl = tabs;
    }
    const body = document.createElement('div'); body.className = 'm-body'; el.appendChild(body); M.body = body;
    // 마우스 · 손가락으로 누른 줄을 고른 줄로 (예전엔 고른 줄이 맨 위 그대로라, 다시 그린 뒤 그 줄로 — 맨 위로 — 끌려 올라갔다).
    // 안쪽 탭(무기 · 재능 나무 고르기)은 탭처럼 맨 위부터
    body.addEventListener('click', (e) => {
      if (UI.modal !== M) return;
      const n = e.target && e.target.closest ? e.target.closest('.nav') : null; if (!n || !body.contains(n)) return;
      const i = navList().indexOf(n); if (i >= 0) { M.sel = i; M.selAt = { key: M.viewKey, sel: i }; }
      if (e.detail > 0) M.ptr = true;
      if (n.classList.contains('ttab')) M.resetScroll = true;
    }, true);
    const foot = document.createElement('div'); foot.className = 'm-foot'; el.appendChild(foot); M.foot = foot;
    const bd = $('modal-backdrop');
    if (bd) {
      bd.hidden = false;
      bd.onclick = () => { if (UI.modal === M && M.o.menuCloses !== false) closeModal(); };
    }
    const st = $('stage'); if (st) st.classList.add('has-modal');
    el.hidden = false;
    sfx('open');
    I.eatAll();
    refresh();
    return new Promise((res) => { M.resolve = res; });
  }
  function setTab(id) { const M = UI.modal; if (!M) return; M.tab = id; M.sel = 0; M.sub = null; M.resetScroll = true; sfx('page'); refresh(); M.body.scrollTop = 0; }
  function refresh() {
    const M = UI.modal; if (!M) return;
    if (M.tabsEl) [...M.tabsEl.children].forEach((b) => { b.classList.toggle('on', b.dataset.tab === M.tab); const tt = M.o.tabs.find((x) => x.id === b.dataset.tab), n = tt && tt.badge ? tt.badge() : 0; b.classList.toggle('badge', !!n); b.dataset.n = n ? (n > 99 ? '99+' : String(n)) : ''; });
    if (M.tabsEl && M.tabsEl.scrollWidth > M.tabsEl.clientWidth) { const on = M.tabsEl.querySelector('.on'); if (on) { const l = on.offsetLeft - M.tabsEl.offsetLeft, r = l + on.offsetWidth; if (l < M.tabsEl.scrollLeft) M.tabsEl.scrollLeft = l - 8; else if (r > M.tabsEl.scrollLeft + M.tabsEl.clientWidth) M.tabsEl.scrollLeft = r - M.tabsEl.clientWidth + 8; } }
    const t = M.o.tabs ? M.o.tabs.find((x) => x.id === M.tab) : null;
    // 보던 자리 지키기: 같은 화면(같은 탭 · 같은 하위 화면)이면 다시 그려도 스크롤은 그대로 — 예전엔 무언가를 고르거나 누를 때마다 맨 위로 올라갔다.
    // 탭을 바꿀 때 · 새 하위 화면(장비 고르기 · 책 다음 쪽 …)은 맨 위부터, 하위 화면에서 돌아오면 보던 자리로
    const sc = M.scrolls || (M.scrolls = {});
    if (M.viewKey != null) sc[M.viewKey] = { top: M.body.scrollTop, sel: M.selAt && M.selAt.key === M.viewKey ? M.selAt.sel : M.sel };
    const key = M.tab + '|' + (M.sub == null ? '' : typeof M.sub === 'object' ? JSON.stringify(M.sub) : String(M.sub));
    if (M.resetScroll) delete sc[key];
    const back = key !== M.viewKey && sc[key];   // 하위 화면에서 돌아왔다 — 보던 자리 · 고른 줄로
    if (back && !M.resetScroll && back.sel != null) M.sel = back.sel;
    M.body.innerHTML = '';
    if (t) t.render(M.body, M); else if (M.o.render) M.o.render(M.body, M);
    M.body.scrollTop = M.resetScroll ? 0 : (sc[key] ? sc[key].top : 0);
    M.viewKey = key; M.resetScroll = false; M.selAt = null;
    const s = S();
    M.foot.innerHTML = (M.o.foot ? M.o.foot() : '') + '<span class="gold">◎ ' + U.fmtInt(s.gold) + '</span>';
    const navs = navList();
    M.sel = U.clamp(M.sel, 0, Math.max(0, navs.length - 1));
    hlNav(M.ptr); M.ptr = false;
  }
  function navList() { const M = UI.modal; return M ? [...M.body.querySelectorAll('.nav')] : []; }
  function hlNav(noScroll) {
    const M = UI.modal, navs = navList();
    navs.forEach((n, i) => n.classList.toggle('sel', i === M.sel));
    const el = navs[M.sel]; if (!noScroll && el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });   // 손으로 누른 뒤에는 화면을 끌지 않는다
  }
  function closeModal(v) {
    const M = UI.modal; if (!M) return;
    cancelRebind();
    UI.modal = null; $('modal').hidden = true; $('modal').innerHTML = '';
    const bd = $('modal-backdrop'); if (bd) { bd.hidden = true; bd.onclick = null; }
    const st = $('stage'); if (st) st.classList.remove('has-modal');
    sfx('cancel');
    I.eatAll();
    if (M.onClose) M.onClose();
    if (M.resolve) M.resolve(v);
  }
  function updModal() {
    const M = UI.modal; if (!M) return;
    if (I.pressed('cancel') || I.pressed('menu') && M.o.menuCloses !== false) {
      if (M.sub) { M.sub = null; refresh(); sfx('cancel'); I.eatAll(); return; }
      closeModal(); return;
    }
    const navs = navList();
    const cur = navs[M.sel];
    const grid = cur && cur.closest('[data-cols]');
    const cols = grid ? +grid.dataset.cols : 0;
    const nv = I.nav4();
    const tabs = M.o.tabs || [];
    const tabStep = (d) => { if (tabs.length < 2) return; const i = tabs.findIndex((x) => x.id === M.tab); setTab(tabs[(i + d + tabs.length) % tabs.length].id); };
    if (nv === 'up') { M.sel = Math.max(0, M.sel - (cols || 1)); hlNav(); sfx('move'); }
    else if (nv === 'down') { M.sel = Math.min(navs.length - 1, M.sel + (cols || 1)); hlNav(); sfx('move'); }
    else if (nv === 'left') { if (cols) { M.sel = Math.max(0, M.sel - 1); hlNav(); sfx('move'); } else tabStep(-1); }
    else if (nv === 'right') { if (cols) { M.sel = Math.min(navs.length - 1, M.sel + 1); hlNav(); sfx('move'); } else tabStep(1); }
    if (I.pressed('cycle')) tabStep(1);
    if (I.pressed('cycleL')) tabStep(-1);
    if ((I.pressed('confirm') || I.pressed('attack')) && cur) { I.eatAll(); cur.click(); }
  }

  /* 줄 하나 */
  function row(o) {
    const r = document.createElement(o.onClick ? 'button' : 'div');
    r.className = 'row' + (o.onClick ? ' nav' : '') + (o.dim ? ' dim' : '');
    r.style.width = '100%'; r.style.textAlign = 'left';
    let ic = '';
    r.innerHTML = (o.icon ? '<div class="ic"></div>' : '') + '<div class="nm"><b>' + markup(o.name) + '</b>' + (o.desc ? '<small>' + markup(o.desc) + '</small>' : '') + '</div>' + (o.v != null ? '<div class="v">' + markup(String(o.v)) + '</div>' : '');
    if (o.icon) { const c = o.icon.cloneNode ? o.icon : null; const box = r.querySelector('.ic'); const cv = document.createElement('canvas'); const sz = o.icon.width > 16 ? 32 : 16; cv.width = sz; cv.height = sz; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; if (c) g.drawImage(o.icon, Math.round((sz - o.icon.width) / 2), Math.round((sz - o.icon.height) / 2)); box.appendChild(cv); }
    void ic;
    if (o.onClick) r.addEventListener('click', () => { o.onClick(); });
    return r;
  }
  function sec(body, t, cls) { const d = document.createElement('div'); d.className = 'sec' + (cls ? ' ' + cls : ''); d.textContent = t; body.appendChild(d); return d; }
  function note(body, html) { const d = document.createElement('div'); d.className = 'note'; d.innerHTML = html; body.appendChild(d); return d; }
  function itemIcon(id) {
    const it = G.data.ITEMS[id]; const H = G.hud;
    if (!it) return H.icon('none');
    if (G.gear && G.gear.icon && !it.icon) { const gi = G.gear.icon(id); if (gi) return gi; }
    if (G.itemArt) { const ai = G.itemArt.icon(id); if (ai) return ai; }   // 잡다한 아이템 · 기술서 · 비기 두루마리의 도트 그림
    if (it.icon) return H.icon(it.icon);
    if (it.type === 'use') return H.icon(it.heal ? 'heart' : 'light');
    if (it.type === 'sword') return swordIcon(it.col);
    if (it.type === 'bow') return H.icon('bow');
    if (it.type === 'focus') return H.icon('focus');
    if (it.type === 'ammo') return H.icon(it.ammo === 'arrows' ? 'arrows' : 'bomb');
    if (it.type === 'tome') return H.icon(it.spell);
    if (it.type === 'art') return H.icon('art');
    if (id === 'heartpiece' || id === 'heart_c') return H.icon('heart');
    return G.combat.icons ? G.combat.icons.item : H.icon('none');
  }
  const SWI = {};
  function swordIcon(col) { if (SWI[col]) return SWI[col]; const b = X.brush(12, 12); b.line(3, 8, 10, 1, col); b.line(3, 9, 10, 2, '#ffffff'); b.line(1, 8, 4, 11, '#e8c860'); b.px(2, 10, '#6a4424'); b.px(1, 11, '#6a4424'); SWI[col] = X.outline(b.put(), '#0b0914'); return SWI[col]; }

  /* ───────── 메뉴 ───────── */
  function menu(tab) {
    if (UI.modal || G.script.running) return;
    if (UI.menuGate && UI.menuGate(tab)) return;   // 기억 속처럼 수첩을 펴지 않는 곳 (56_shards)
    const D = G.data;
    return openModal({
      title: '비전 수첩', tab: tab || 'bag',
      tabs: [
        { id: 'bag', name: '가방', render: tabBag },
        { id: 'gear', name: '장비', render: tabGear },
        { id: 'stat', name: '성장', render: (b) => { tabStats(b); tabTree(b); }, badge: () => S().pts || 0 },
        { id: 'skills', name: '스킬', render: tabSkills },
        { id: 'tools', name: '도구', render: tabTools },
        { id: 'quest', name: '부탁', render: tabQuest },
        { id: 'rel', name: '관계도', render: tabRel },
        { id: 'book', name: '수첩', render: tabBook, badge: () => (G.lib ? G.lib.unread(S()) : 0) },
        { id: 'map', name: '지도', render: tabMap },
        { id: 'opt', name: '설정', render: tabOpt },
      ],
      foot: () => { const s = S(); return '<span>Lv ' + s.lv + '</span><span' + (s.pts > 0 ? ' style="color:var(--gold)"' : '') + '>성장 점수 ' + (s.pts || 0) + '</span><span>' + G.prog.diff().name + '</span><span>' + U.fmtTime(s.t) + '</span><span class="khint">' + kLbl('cycleL', 'Q') + ' · ' + kLbl('cycle', 'E') + ' 탭 · Esc 닫기</span>'; },
    });
    void D;
  }
  function useItem(id) {
    const s = S(), it = G.data.ITEMS[id], d = G.st.derive(s);
    if (it.revive) { toast('쓰러질 때 저절로 날아오른다', ''); return; }
    if (it.tactical && G.itemsExtra && G.itemsExtra.useTactical) {
      if (G.itemsExtra.useTactical(id, it, s, d)) refresh();
      return;
    }
    if (it.forget) {
      const spent = Object.values(s.stats).reduce((a, b) => a + b, 0) + Object.keys(s.skills).length;
      if (!spent) { toast('아직 잊을 것이 없다', ''); sfx('buzz'); return; }
      G.st.take(s, id); const back = G.prog.refund(s); s.hp = Math.min(s.hp, G.st.derive(s).hpMax);
      sfx('warp'); toast('쓴 성장 점수 ' + back + '점을 돌려받았다. 다시 고를 수 있다.', 'gold'); refresh(); return;
    }
    if (it.heal && s.hp >= d.hpMax && !it.mp && !it.buff) { toast('이미 가득하다', ''); sfx('buzz'); return; }
    if (!G.st.take(s, id)) return;
    if (it.heal) s.hp = Math.min(d.hpMax, s.hp + Math.round(it.heal * d.herb));
    if (it.mp) s.mp = Math.min(d.mpMax, s.mp + it.mp * d.herb);
    if (it.buff) { const b = Object.assign({}, it.buff); b.until = s.t + (b.t || 60); b.col = b.atk ? '#ff8a5a' : b.def ? '#8ac8ff' : b.warm ? '#ffd8a8' : '#8ae0a0'; delete b.t; s.buffs = s.buffs.filter((x) => x.until > s.t); s.buffs.push(b); }
    sfx('heal'); toast(U.josa(it.name, '을/를') + ' 썼다', 'good');
    refresh();
  }
  function tabRel(body) {
    const s = S();
    if (G.relWeb && typeof G.relWeb.renderTab === 'function') {
      try { G.relWeb.renderTab(body, s); return; }
      catch (err) { console.error('[relWeb.renderTab]', err); }
    }
    note(body, '관계도 기록을 아직 펼칠 수 없다.');
  }
  function tabBag(body) {
    const s = S(), I2 = G.data.ITEMS;
    const ids = Object.keys(s.inv).filter((k) => s.inv[k] > 0);
    const grid = () => { const d = document.createElement('div'); d.className = 'ui-card-list'; body.appendChild(d); return d; };
    const use = ids.filter((k) => I2[k] && I2[k].type === 'use' && !I2[k].tactical);
    const tact = ids.filter((k) => I2[k] && I2[k].type === 'use' && I2[k].tactical);
    if (tact.length) {
      sec(body, '전술 소모품');
      const tg = grid();
      for (const k of tact) tg.appendChild(row({ icon: itemIcon(k), name: gname(I2[k]), desc: I2[k].desc, v: '×' + s.inv[k], onClick: () => useItem(k) }));
    }
    sec(body, '물약 · 음식');
    if (!use.length) note(body, '물약과 음식은 가게에서 산다. 풀숲과 항아리에서도 가끔 나온다.');
    else { const ug = grid(); for (const k of use) ug.appendChild(row({ icon: itemIcon(k), name: I2[k].name, desc: I2[k].desc, v: '×' + s.inv[k], onClick: () => useItem(k) })); }
    sec(body, '화살 · 폭탄');
    const ag = grid();
    ag.appendChild(row({ icon: G.hud.icon('arrows'), name: '화살', v: s.ammo.arrows + ' / ' + s.ammo.arrowsMax, desc: s.tools.bow ? '' : '활이 없다' }));
    ag.appendChild(row({ icon: G.hud.icon('bomb'), name: '폭탄', v: s.ammo.bombs + ' / ' + s.ammo.bombsMax, desc: s.tools.bomb ? '' : '폭탄 가방이 없다' }));
    const mats = ids.filter((k) => I2[k] && I2[k].type === 'mat');
    sec(body, '재료');
    if (!mats.length) note(body, '몬스터를 쓰러뜨리면 가끔 재료가 떨어진다. 대장간 강화와 부탁에 쓴다.');
    else { const mg = grid(); for (const k of mats) mg.appendChild(row({ icon: itemIcon(k), name: I2[k].name, v: '×' + s.inv[k] })); }
    sec(body, '소중한 것');
    const keys = ids.filter((k) => I2[k] && (I2[k].type === 'key' || I2[k].type === 'letter'));
    const kg = grid();
    kg.appendChild(row({ icon: G.hud.icon('heart'), name: '하트 조각', v: s.pieces + ' / 4', desc: '네 개를 모으면 하트가 한 칸 는다.' }));
    for (const k of keys) kg.appendChild(row({ icon: itemIcon(k), name: I2[k].name, desc: I2[k].desc, onClick: I2[k].read ? () => readLetter(k) : null }));
  }
  function readLetter(k) {
    const it = G.data.ITEMS[k];
    closeModal();
    G.script.run(async (c) => { await c.narr(it.read); });
  }
  const SLOTS = [['sword', '검'], ['shield', '방패'], ['armor', '옷'], ['bow', '활'], ['focus', '마도구'], ['acc1', '장신구 1'], ['acc2', '장신구 2']];
  const GRADE_TAG = (it) => '[g' + ((it && it.grade) || 1) + ']';
  /** 등급 색을 입힌 이름 */
  function gname(it) { return it ? GRADE_TAG(it) + it.name + '[/]' : ''; }
  function gradeLabel(it) { const g = G.prog.gradeOf(it); return GRADE_TAG(it) + g.name + '[/]'; }
  function statLine(it) {
    if (!it) return '';
    const p = [];
    if (it.grade) p.push(gradeLabel(it));
    if (it.atk) p.push('공격 ' + it.atk);
    if (it.reach) p.push('사거리 ' + it.reach);
    if (it.speed && it.speed !== 1) p.push(it.speed < 1 ? '빠름' : '느림');
    if (it.el) p.push({ fire: '불', ice: '얼음', light: '빛', bolt: '번개', poison: '독', dark: '어둠' }[it.el] + ' 속성');
    if (it.multi) p.push(it.multi + '갈래');
    if (it.thrust) p.push('찌르기 +' + Math.round(it.thrust * 100) + '%');
    if (it.twin) p.push('두 번째 날 ' + Math.round(it.twin * 100) + '%');
    if (it.bleed) p.push('출혈');
    if (it.drain) p.push('흡혈');
    if (it.rapid) p.push('연사');
    if (it.homing) p.push('추적');
    if (it.crit) p.push('치명타 +' + Math.round(it.crit * 100) + '%');
    if (it.mag) p.push('마법 ×' + it.mag);
    if (it.cost && it.cost < 1) p.push('MP -' + Math.round((1 - it.cost) * 100) + '%');
    if (it.cast && it.cast < 1) p.push('영창 -' + Math.round((1 - it.cast) * 100) + '%');
    if (it.chain) p.push('번개 +' + it.chain);
    if (it.echo) p.push('한 번 더 ' + Math.round(it.echo * 100) + '%');
    if (it.elb) for (const k in it.elb) p.push({ fire: '불', ice: '얼음', light: '빛', bolt: '번개', poison: '독', dark: '어둠' }[k] + ' 마법 +' + Math.round((it.elb[k] - 1) * 100) + '%');
    if (it.type === 'shield' && it.lv) p.push('막기 ' + it.lv + '단계');
    if (it.def && it.def < 1) p.push('피해 -' + Math.round((1 - it.def) * 100) + '%');
    if (it.resist) p.push({ heat: '더위', cold: '추위', all: '더위 · 추위' }[it.resist] + ' 막음');
    if (it.fx) for (const k of ['str', 'vit', 'sta', 'int', 'dex']) if (it.fx[k]) p.push(G.prog.STAT_NAME[k] + (it.fx[k] > 0 ? ' +' : ' ') + it.fx[k]);
    if (G.gear && G.gear.line) { const gx = G.gear.line(it); if (gx) p.push(gx); }
    if (it.req) p.push('필요 ' + G.prog.reqText(S(), it.req));
    return p.join(' · ');
  }
  function canEquip(it) { return G.prog.reqOk(S(), it && it.req); }
  function tabGear(body, M) {
    const s = S(), I2 = G.data.ITEMS, d = G.st.derive(s);
    if (M.sub === 'special') {
      note(body, markup('게이지가 가득 차면 필살 버튼. 필살기는 [y]검 · 활 · 마법[/] 갈래가 있고, 갈래에 맞는 능력치가 세기를 정한다.'));
      const TYPES = [['sword', '검 필살기 — 힘'], ['bow', '활 필살기 — 솜씨'], ['magic', '마법 필살기 — 지력']];
      const keys = Object.keys(G.data.SPECIALS).sort((a, b) => TYPES.findIndex((t) => t[0] === (G.data.SPECIALS[a].type || 'sword')) - TYPES.findIndex((t) => t[0] === (G.data.SPECIALS[b].type || 'sword')) || (G.data.SPECIALS[a].grade || 1) - (G.data.SPECIALS[b].grade || 1));
      let lastT = null;
      for (const k of keys) {
        const sp = G.data.SPECIALS[k], have = !!s.specials[k], ok = G.prog.reqOk(s, sp.req), on = s.specialMove === k;
        const ty = sp.type || 'sword'; if (ty !== lastT) { lastT = ty; sec(body, TYPES.find((t) => t[0] === ty)[1]); }
        if (!have) { body.appendChild(row({ name: '[s]??? — ' + G.prog.gradeOf(sp).name + '[/]', desc: '아직 익히지 못한 필살기. 비기 두루마리를 사거나 찾거나 받아서 익힌다.' + (sp.req ? ' (필요 ' + G.prog.reqText(s, sp.req).replace(/\[\/?r\]/g, '') + ')' : ''), dim: true })); continue; }
        body.appendChild(row({ icon: G.hud.icon('special'), name: (on ? '[y]◆[/] ' : '') + gname(sp), desc: gradeLabel(sp) + ' — ' + sp.desc + (sp.req ? ' · 필요 ' + G.prog.reqText(s, sp.req) : ''), dim: !ok, onClick: () => {
          if (!ok) { toast('아직 다룰 수 없다: ' + G.prog.reqText(s, sp.req).replace(/\[\/?r\]/g, ''), 'bad'); sfx('buzz'); return; }
          s.specialMove = k; M.sub = null; sfx('equip'); toast('필살기: ' + sp.name, 'gold'); refresh();
        } }));
      }
      return;
    }
    if (M.sub) {
      const slot = M.sub, type = slot.startsWith('acc') ? 'acc' : slot;
      sec(body, SLOTS.find((x) => x[0] === slot)[1] + ' 고르기');
      const own = Object.keys(s.inv).filter((k) => I2[k] && I2[k].type === type && s.inv[k] > 0);
      if (type === 'armor' && !own.includes('ar_tunic')) own.unshift('ar_tunic');
      own.sort((a, b) => (I2[b].grade || 1) - (I2[a].grade || 1));
      if (type === 'acc' || type === 'focus') body.appendChild(row({ name: '(비우기)', onClick: () => { s.equip[slot] = null; M.sub = null; sfx('equip'); refresh(); } }));
      if (!own.length) note(body, '가진 것이 없다.');
      for (const k of own) {
        const on = s.equip[slot] === k, other = type === 'acc' && (slot === 'acc1' ? s.equip.acc2 : s.equip.acc1) === k, ok = canEquip(I2[k]);
        body.appendChild(row({ icon: itemIcon(k), name: (on ? '[y]◆[/] ' : '') + gname(I2[k]), desc: (statLine(I2[k]) ? statLine(I2[k]) + ' — ' : '') + I2[k].desc, dim: other || !ok, onClick: other ? null : () => {
          if (!ok) { toast('아직 다룰 수 없다: ' + G.prog.reqText(s, I2[k].req).replace(/\[\/?r\]/g, ''), 'bad'); sfx('buzz'); return; }
          s.equip[slot] = k; M.sub = null; sfx('equip'); s.hp = Math.min(s.hp, G.st.derive(s).hpMax); refresh();
        } }));
      }
      return;
    }
    const split = document.createElement('div'); split.className = 'ui-split';
    const left = document.createElement('div'), right = document.createElement('div'); right.className = 'ui-side';
    split.appendChild(left); split.appendChild(right);
    body.appendChild(split);
    sec(left, '지금 차림');
    const eqWrap = document.createElement('div'); eqWrap.className = 'card'; eqWrap.style.padding = '4px 6px';
    for (const [slot, lab] of SLOTS) {
      const k = s.equip[slot], it = k ? I2[k] : null;
      eqWrap.appendChild(row({ icon: k ? itemIcon(k) : G.hud.icon('none'), name: lab + ' — ' + (it ? gname(it) : '[s]없음[/]'), desc: it ? statLine(it) : '', onClick: () => { M.sub = slot; M.sel = 0; sfx('select'); refresh(); } }));
    }
    const spc = G.data.SPECIALS[s.specialMove] || G.data.SPECIALS.flash;
    eqWrap.appendChild(row({ icon: G.hud.icon('special'), name: '필살기 — ' + gname(spc), desc: gradeLabel(spc) + ' · ' + spc.desc + ' (익힌 것 ' + Object.keys(s.specials).length + ' / ' + Object.keys(G.data.SPECIALS).length + ')', onClick: () => { M.sub = 'special'; M.sel = 0; sfx('select'); refresh(); } }));
    left.appendChild(eqWrap);
    if (G.sets && G.sets.activeList) {
      const sl = G.sets.activeList(s);
      if (sl.length) {
        sec(left, '활성 세트 효과');
        const sw = document.createElement('div'); sw.className = 'card'; sw.style.padding = '4px 6px';
        for (const info of sl) {
          sw.appendChild(row({
            icon: G.hud.icon('special'),
            name: '[y]' + info.name + '[/] (' + info.count + '/' + info.max + ')',
            desc: info.descs.join(' · '),
          }));
        }
        left.appendChild(sw);
      }
    }
    sec(right, '능력치');
    const dl = document.createElement('dl'); dl.className = 'kv card';
    const kv = [['하트', (d.hpMax / 4) + '칸'], ['검 공격', d.atk.toFixed(1) + (d.el ? ' (' + { fire: '불', ice: '얼음', light: '빛', bolt: '번개', poison: '독', dark: '어둠' }[d.el] + ')' : '')], ['활 공격', d.bowAtk.toFixed(1)], ['마법 배율', '×' + d.magMul.toFixed(2)], ['치명타', Math.round(d.crit * 100) + '%'], ['받는 피해', Math.round(d.def * 100 * G.prog.diff().hurt) + '%'], ['MP', Math.floor(s.mp) + ' / ' + d.mpMax], ['MP 회복', (d.mpRegen || 0).toFixed(1) + '/초' + (d.mpCalm ? ' (쉬는 중)' : '')], ['화살', s.ammo.arrows + ' / ' + s.ammo.arrowsMax + (d.arrowRet ? ' · 회수 ' + Math.round(d.arrowRet * 100) + '%' : '')], ['기력', Math.round(d.stamMax)], ['구르기 무적', d.rollIframes.toFixed(2) + '초']];
    dl.innerHTML = kv.map(([a, b]) => '<dt>' + a + '</dt><dd>' + b + '</dd>').join('');
    right.appendChild(dl);
  }
  /* ── 성장: 안내 카드 · 능력치 · 재능 나무 (갈래 탭) ── */
  const STYLE = {
    sword: { name: '검', stat: 'str', tree: '검술', col: '#ff8a6a', why: '장점: 가장 세고 자원이 들지 않으며 휘두르면 여럿을 함께 벤다. 단점: 붙어서 싸워야 해서 맞기 쉽다. 힘을 올리면 검 피해가 커지고 무거운 검을 든다. 체력을 곁들이면 앞에 서서 버틴다.', side: 'vit' },
    bow: { name: '활', stat: 'dex', tree: '궁술', col: '#ffe066', why: '장점: 멀리서 안전하게, 멀수록 아프다. 다 모은 화살은 두 배 반 · 꿰뚫는다. 단점: 화살이 든다 — 맞힌 화살은 쓰러뜨린 자리에서 줍고, 10개 밑이면 저절로 깎는다. 솜씨를 올리면 활 피해 · 치명타 · 시위 속도 · 화살 회수가 오른다. 기력을 곁들이면 구르며 쏜다.', side: 'sta' },
    magic: { name: '마법', stat: 'int', tree: '마법', col: '#8ab8ff', why: '장점: 여럿을 한꺼번에 · 얼리고 태우고 기절시킨다. 단점: MP가 든다 — 저절로 차고, 1.5초 쉬면 더 빨리 찬다. 한 적만 상대할 땐 검보다 약하다. 지력을 올리면 마법 피해 · MP · MP 회복이 오른다. 체력을 곁들이면 덜 쓰러진다.', side: 'vit' },
  };
  /** 지금 무엇으로 싸우는가: 능력치에 가장 많이 쓴 쪽, 비기면 든 무기 */
  function styleOf(s) {
    const st = s.stats || {};
    const sc = { sword: (st.str || 0) + (s.equip.sword ? 0.5 : 0), bow: (st.dex || 0) + (s.equip.bow && s.tools.bow ? 0.4 : 0), magic: (st.int || 0) + (Object.keys(s.spells || {}).length ? 0.3 : 0) + (s.equip.focus ? 0.6 : 0) };
    return Object.keys(sc).sort((a, b) => sc[b] - sc[a])[0];
  }
  function tabStats(body) {
    const s = S(), d = G.st.derive(s), P = G.prog;
    const sty = styleOf(s), SY = STYLE[sty];
    // 안내 카드
    const card = document.createElement('div'); card.className = 'guide card';
    const learnable = G.data.SKILLS.filter((k) => !P.skillBlock(s, k));
    const recSk = learnable.filter((k) => k.tree === SY.tree).sort((a, b) => a.cost - b.cost)[0] || learnable.sort((a, b) => a.cost - b.cost)[0];
    card.innerHTML = '<div class="pts"><b>' + (s.pts || 0) + '</b><small>남은 성장 점수</small></div>' +
      '<div class="why"><small>지금 싸우는 방식</small><b style="color:' + SY.col + '">' + SY.name + ' 위주</b>' +
      '<p>' + esc(SY.why) + '</p>' +
      (s.pts > 0 ? '<p class="rec">추천: <span class="y">' + P.STAT_NAME[SY.stat] + '</span>' + (recSk ? ' · 재능 <span class="y">「' + esc(recSk.name) + '」</span>(' + recSk.cost + '점)' : '') + '</p>' : '<p class="rec dim">경지를 돌파하면 ' + P.PTS_PER_LV + '점을 얻는다. 능력치 한 칸 1점 · 재능 2~5점.</p>') +
      '</div>';
    body.appendChild(card);
    sec(body, '능력치 — 한 칸에 1점 (20을 넘기면 효과가 반)');
    const next = (id) => { const s2 = Object.assign({}, s, { stats: Object.assign({}, s.stats, { [id]: (s.stats[id] || 0) + 1 }) }); return G.st.derive(s2); };
    const effect = {
      str: (a, b) => ['검 ×' + (1 + P.soft(a.stats.str, 0.04)).toFixed(2) + ' · 넉백저항 ' + Math.round((1 - (a.poiseMul || 1)) * 100) + '%', '검 ×' + (1 + P.soft(b.stats.str, 0.04)).toFixed(2) + ' · 저항 ' + Math.round((1 - (b.poiseMul || 1)) * 100) + '%'],
      vit: (a, b) => { const v = a.stats.vit, left = 6 - (v % 6); return ['하트 ' + a.hpMax / 4 + '칸 · 피해 ' + (Math.round(a.def * 1000) / 10) + '% · 함정 -' + Math.round((1 - (a.trapDef || 1)) * 100) + '%', (b.hpMax > a.hpMax ? '하트 +1칸! · ' : '다음 하트까지 ' + left + '점 · ') + '함정 -' + Math.round((1 - (b.trapDef || 1)) * 100) + '%']; },
      sta: (a, b) => ['기력 ' + Math.round(a.stamMax) + ' · 대쉬 +' + Math.round(((a.rollSpdMul || 1) - 1) * 100) + '% · 쿨 -' + Math.round((1 - (a.rollCdMul || 1)) * 100) + '%', '기력 ' + Math.round(b.stamMax) + ' · 대쉬 +' + Math.round(((b.rollSpdMul || 1) - 1) * 100) + '%'],
      int: (a, b) => ['마법 ×' + a.magMul.toFixed(2) + ' · MP ' + a.mpMax + ' · 연계 ×' + (a.comboMul || 1).toFixed(2), '×' + b.magMul.toFixed(2) + ' · MP ' + b.mpMax + ' · 연계 ×' + (b.comboMul || 1).toFixed(2)],
      dex: (a, b) => ['활 ' + a.bowAtk.toFixed(1) + ' · 치명 ' + Math.round(a.crit * 100) + '% (×' + (a.critDmg || 1.6).toFixed(2) + ') · 선회 +' + Math.round(((a.turnMul || 1) - 1) * 100) + '%', '활 ' + b.bowAtk.toFixed(1) + ' · ×' + (b.critDmg || 1.6).toFixed(2) + ' · 선회 +' + Math.round(((b.turnMul || 1) - 1) * 100) + '%'],
    };
    const stGrid = document.createElement('div'); stGrid.className = 'ui-stats-grid';
    body.appendChild(stGrid);
    for (const st of P.STATS) {
      const base = s.stats[st.id] || 0, bonus = d.stats[st.id] - base, rec = st.id === SY.stat || st.id === SY.side;
      const [now, then] = effect[st.id](d, next(st.id));
      const b = document.createElement('button');
      b.className = 'stat nav' + (s.pts > 0 ? ' can' : '') + (rec ? ' rec' : '');
      b.style.margin = '0';
      const w = Math.min(100, base / 30 * 100), cap = 20 / 30 * 100;
      b.innerHTML = '<div class="st-h"><b style="color:' + st.col + '">' + st.name + '</b><span class="n">' + base + (bonus ? ' <em>+' + bonus + '</em>' : '') + '</span>' + (rec ? '<i class="tag">추천</i>' : '') + '<span class="plus">' + (s.pts > 0 ? '+1' : '') + '</span></div>' +
        '<div class="bar"><i style="width:' + w + '%;background:' + st.col + '"></i><u style="left:' + cap + '%"></u></div>' +
        '<small>' + esc(st.desc) + '</small><small class="fx">지금 ' + esc(now) + (s.pts > 0 ? ' <span class="y">→ 1점 더: ' + esc(then) + '</span>' : '') + '</small>';
      b.addEventListener('click', () => {
        if (!(s.pts > 0)) { toast('성장 점수가 없다 — 경지를 돌파하면 ' + P.PTS_PER_LV + '점', 'bad'); sfx('buzz'); return; }
        const couldBefore = new Set(Object.keys(s.inv).filter((k) => G.data.ITEMS[k] && G.data.ITEMS[k].req && P.reqOk(s, G.data.ITEMS[k].req)));
        s.pts--; s.stats[st.id] = base + 1; sfx('skill');
        for (const k of Object.keys(s.inv)) { const it = G.data.ITEMS[k]; if (it && it.req && !couldBefore.has(k) && P.reqOk(s, it.req)) toast('이제 ' + gname(it) + U.josa(it.name, '을/를').slice(it.name.length) + ' 다룰 수 있다!', 'gold'); }
        if (st.id === 'vit') { const d2 = G.st.derive(s); if (d2.hpMax > d.hpMax) { s.hp = Math.min(d2.hpMax, s.hp + (d2.hpMax - d.hpMax)); toast('하트가 한 칸 늘었다!', 'good'); sfx('heart'); } }
        if (st.id === 'int') s.mp = Math.min(G.st.derive(s).mpMax, s.mp + 3);
        refresh();
      });
      stGrid.appendChild(b);
    }
  }
  /* ── 도구: 도구 버튼으로 쓰는 것 · 화살 · 폭탄 ── */
  function tabTools(body) {
    const s = S(), D = G.data;
    note(body, markup('도구는 무기가 아니다 — 든 무기와 상관없이 [y]도구 버튼(' + kLbl('tool', 'C') + ')[/]으로 쓰고 [y]' + kLbl('toolNext', 'V') + '[/]로 순환한다. 하나를 골라 둔다.'));
    sec(body, '도구');
    const tools = Object.keys(s.tools).filter((k) => k !== 'bow');
    if (!tools.length) note(body, '아직 도구가 없다. 던전 깊은 곳 큰 상자에 잠들어 있다.');
    for (const k of tools) body.appendChild(row({ icon: G.hud.icon(D.ITEMS[k].icon || k), name: (s.tool === k ? '[y]◆ ' : '') + D.ITEMS[k].name + (s.tool === k ? '[/]' : ''), desc: D.ITEMS[k].desc, onClick: () => { s.tool = k; sfx('equip'); refresh(); } }));
    sec(body, '탄약');
    body.appendChild(row({ icon: G.hud.icon('arrows'), name: '화살', v: s.ammo.arrows + ' / ' + s.ammo.arrowsMax, desc: s.tools.bow ? '활로 쏘고, 활 스킬에도 쓴다.' : '활이 없다' }));
    body.appendChild(row({ icon: G.hud.icon('bomb'), name: '폭탄', v: s.ammo.bombs + ' / ' + s.ammo.bombsMax, desc: s.tools.bomb ? '도구로 폭탄을 골라 두면 도구 버튼으로 놓는다.' : '폭탄 가방이 없다' }));
  }
  /* ── 스킬: 무기 탭 → 등급별 스킬(L) 열다섯 · 마법은 공격 버튼으로 거는 주문 · 필살기(O) ── */
  let skillW = null;
  function tabSkills(body) {
    const s = S(), D = G.data, P = G.prog, SN = G.stance, SKL = G.skills;
    if (!SN) return;
    const cur = SN.cur(s), have = SN.avail(s);
    if (!skillW || !SN.WEAPONS.includes(skillW)) skillW = cur;
    note(body, markup('지금 든 무기: [y]' + SN.WNAME[cur] + '[/] — [y]' + kLbl('bow', 'Tab') + '[/] 또는 [y]' + kLbl('wep1', '1') + '/' + kLbl('wep2', '2') + '/' + kLbl('wep3', '3') + '[/]으로 바꿔 든다. 무기마다 [y]스킬 둘(' + kLbl('magic', 'Q') + ' · ' + kLbl('skill2', 'E') + ')[/]과 [y]필살기(' + kLbl('special', 'R') + ')[/] 하나를 골라 둔다. 스킬은 쓸수록 [y]숙련 ★[/]이 오른다(★마다 피해 +8% · 대기 -5%).'));
    // 무기 탭
    const tabs = document.createElement('div'); tabs.className = 'ttabs';
    for (const w of SN.WEAPONS) {
      const list = Object.keys(SN.ASK).filter((k) => SN.ASK[k].w === w), got = list.filter((k) => s.askills && s.askills[k]).length;
      const b = document.createElement('button'); b.className = 'nav ttab' + (w === skillW ? ' on' : '') + (have.includes(w) ? '' : ' dim');
      b.innerHTML = '<b>' + SN.WNAME[w] + (w === cur ? ' ◆' : '') + '</b><small>스킬 ' + got + ' / ' + list.length + '</small>';
      b.addEventListener('click', () => { skillW = w; sfx('page'); refresh(); });
      tabs.appendChild(b);
    }
    body.appendChild(tabs);
    const w = skillW, own = have.includes(w), d = G.st.derive(s);
    if (!own) note(body, markup('[s]아직 ' + SN.WNAME[w] + '이 없다 — 스킬은 미리 익혀 둘 수 있다.[/]'));
    const on = SN.equipped(s, w, 1), on2 = SN.equipped(s, w, 2);
    const list = Object.keys(SN.ASK).filter((k) => SN.ASK[k].w === w);
    note(body, markup('스킬 칸 둘 — [y]' + kLbl('magic', 'Q') + '[/](우클릭) · [y]' + kLbl('skill2', 'E') + '[/](Shift+우클릭 · 옆 단추 · 휴대폰 ✷). 지금: 1번 ' + (on ? '[y]' + SN.ASK[on].name + '[/]' : '[s]비었다[/]') + ' · 2번 ' + (on2 ? '[y]' + SN.ASK[on2].name + '[/]' : '[s]비었다[/]') + '\n[s]익힌 스킬을 누르면 1번에 끼우고 원래 스킬은 2번으로. 끼운 스킬을 누르면 서로 바꾼다.[/]'));
    for (let g = 1; g <= 5; g++) {
      const lg = list.filter((k) => (SN.ASK[k].grade || 1) === g); if (!lg.length) continue;
      const GR = P.GRADES[g];
      sec(body, GR.name + ' 스킬' + (SKL && SKL.GREQ[g] ? ' — 필요 ' + P.STAT_NAME[{ sword: 'str', bow: 'dex', magic: 'int' }[w]] + ' ' + SKL.GREQ[g].s + ' · Lv ' + SKL.GREQ[g].lv : ''));
      const skGrid = document.createElement('div'); skGrid.className = 'ui-card-list';
      body.appendChild(skGrid);
      for (const k of lg) {
        const A = SN.ASK[k], got = !!(s.askills && s.askills[k]), ok = P.reqOk(s, A.req), eq = on === k, eq2 = on2 === k;
        const rk = SKL ? SKL.rank(s, k) : 1, nx = SKL && got ? G.stance.nextRank && G.stance.nextRank(s, k) : null;
        const cost = [A.cost.st ? '기력 ' + A.cost.st : '', A.cost.ar ? '화살 ' + A.cost.ar : '', A.cost.mp ? 'MP ' + Math.round(A.cost.mp * d.mpCost) : '', A.cost.mpX ? 'MP 주문×' + A.cost.mpX : ''].filter(Boolean).join(' · ');
        const src = SKL ? SKL.sources(k) : [];
        const stars = got ? ' [y]' + '★'.repeat(rk) + '[/][s]' + '☆'.repeat(5 - rk) + '[/]' : '';
        const shards = (s.inv && s.inv.skill_shard) || 0;
        const tail = got ? (ok ? (nx ? ' — 숙련 ' + ((s.askUse && s.askUse[k]) || 0) + '회, 다음 ★까지 ' + nx + '번' : ' — 숙련 끝(★5)') : ' — [r]필요: ' + P.reqText(s, A.req).replace(/\[\/?r\]/g, '') + '[/]') : ' — [s]얻는 곳: ' + (src.length ? src.join(' · ') : '아직 알려지지 않았다') + '[/]' + (A.req && !ok ? ' · [r]필요 ' + P.reqText(s, A.req).replace(/\[\/?r\]/g, '') + '[/]' : '');
        const itemCard = document.createElement('div'); itemCard.className = 'ui-skill-item';
        itemCard.appendChild(row({ icon: G.hud.icon(A.icon || k), name: (eq ? '[y]◆' + kLbl('magic', 'Q') + '[/] ' : eq2 ? '[y]◆' + kLbl('skill2', 'E') + '[/] ' : '') + (got ? '[g' + g + ']' : '[s]') + A.name + '[/]' + stars, v: cost + ' · ' + A.cd + '초', desc: A.desc + tail, dim: !got || !ok, onClick: () => {
          if (!got) { toast(src.length ? '얻는 곳: ' + src[0] : '아직 익히지 못했다', 'bad'); sfx('buzz'); return; }
          if (!ok) { toast('아직 다룰 수 없다: ' + P.reqText(s, A.req).replace(/\[\/?r\]/g, ''), 'bad'); sfx('buzz'); return; }
          if (eq) SN.setSlot(s, w, 2, k); else if (eq2) SN.setSlot(s, w, 1, k); else { const old = on; SN.setSlot(s, w, 1, k); if (old) SN.setSlot(s, w, 2, old); }
          const a1 = SN.equipped(s, w, 1), a2 = SN.equipped(s, w, 2);
          sfx('equip'); toast(SN.WNAME[w] + ' 스킬 — ' + kLbl('magic', 'Q') + ' ' + (a1 ? SN.ASK[a1].name : '없음') + ' · ' + kLbl('skill2', 'E') + ' ' + (a2 ? SN.ASK[a2].name : '없음'), 'gold'); refresh();
        } }));
        if (got && rk < 5) {
          itemCard.appendChild(row({
            name: '  ↳ [y]각성석으로 ★' + (rk + 1) + ' 강화[/] (보유 ' + shards + '개)',
            desc: '스킬 각성석 1개를 소모해 숙련도를 즉시 한 단계 올린다.',
            dim: shards <= 0,
            onClick: () => {
              if (!G.st.take(s, 'skill_shard', 1)) { toast('스킬 각성석이 부족하다 (정예 수호자 · 보스 · 마르코에게서 획득)', 'bad'); sfx('buzz'); return; }
              s.askUse = s.askUse || {};
              const need = (G.skills && G.skills.RANKS ? G.skills.RANKS[rk] : [0, 12, 30, 60, 100][rk]) || 100;
              s.askUse[k] = Math.max(s.askUse[k] || 0, need);
              sfx('levelup');
              toast(A.name + ' ★' + (rk + 1) + ' 달성!', 'gold');
              refresh();
            },
          }));
        }
        skGrid.appendChild(itemCard);
      }
    }
    // 마법: 공격 버튼으로 거는 주문
    if (w === 'magic') {
      sec(body, '주문 — 마법을 들고 공격 버튼(' + kLbl('attack', 'J') + '/좌클릭)');
      const sp = Object.keys(s.spells);
      if (!sp.length) note(body, '아직 주문을 모른다. 마도서를 읽으면 배운다.');
      for (const k of sp) {
        const S2 = D.SPELLS[k]; if (!S2) continue; const ok = P.reqOk(s, S2.req);
        body.appendChild(row({ icon: G.hud.icon(S2.icon), name: (s.spell === k ? '[y]◆[/] ' : '') + '주문: ' + gname(S2), v: 'MP ' + Math.round(S2.mp * d.mpCost), desc: gradeLabel(S2) + ' — ' + S2.desc + (S2.req ? ' · 필요 ' + P.reqText(s, S2.req) : ''), dim: !ok, onClick: () => {
          if (!ok) { toast('아직 다룰 수 없다: ' + P.reqText(s, S2.req).replace(/\[\/?r\]/g, ''), 'bad'); sfx('buzz'); return; }
          s.spell = k; sfx('equip'); refresh();
        } }));
      }
    }
    // 필살기
    sec(body, '필살기 — ' + U.josa(SN.WNAME[w], '을/를') + ' 들고 ' + kLbl('special', 'R'));
    const sps = Object.keys(D.SPECIALS).filter((k) => (D.SPECIALS[k].type || 'sword') === w && s.specials[k]);
    for (const k of sps) {
      const sp = D.SPECIALS[k], ok = P.reqOk(s, sp.req), eq = (s.specialBy && s.specialBy[w] === k) || (!(s.specialBy && s.specialBy[w]) && G.combat.specialFor && w === cur && G.combat.specialFor(s) === k);
      body.appendChild(row({ icon: G.hud.icon('special'), name: (eq ? '[y]◆[/] ' : '') + '필살기: ' + gname(sp), desc: gradeLabel(sp) + ' — ' + sp.desc + (sp.req ? ' · 필요 ' + P.reqText(s, sp.req) : ''), dim: !ok, onClick: () => {
        if (!ok) { toast('아직 다룰 수 없다: ' + P.reqText(s, sp.req).replace(/\[\/?r\]/g, ''), 'bad'); sfx('buzz'); return; }
        s.specialBy = s.specialBy || {}; s.specialBy[w] = k; s.specialMove = k; sfx('equip'); toast(SN.WNAME[w] + ' 필살기: ' + sp.name, 'gold'); refresh();
      } }));
    }
    if (!sps.length) note(body, markup('[s]' + SN.WNAME[w] + ' 필살기가 아직 없다 — 비기 두루마리 · 비문 · 연성으로 익힌다.[/]'));
    if (G.skills2 && G.skills2.craftSection) G.skills2.craftSection(body, w, { sec, note, markup, row, toast, refresh });
  }
  let treeSel = null;
  function tabTree(body) {
    const s = S(), D = G.data, P = G.prog;
    const trees = D.TREES, sty = STYLE[styleOf(s)];
    if (!treeSel || !trees.includes(treeSel)) treeSel = sty.tree;
    sec(body, '재능 나무 — 한 칸에 2~5점');
    note(body, markup('위 줄부터 차례로 연다. 줄마다 [y]요구 위계[/]가 있다. [p]택1[/] 표시가 붙은 칸들은 그중 하나만 고를 수 있다(갈림길). 망각의 차로 다시 고를 수 있다.'));
    // 갈래 탭
    const tabs = document.createElement('div'); tabs.className = 'ttabs';
    for (const tr of trees) {
      const list = D.SKILLS.filter((x) => x.tree === tr), have = list.filter((x) => s.skills[x.id]).length, can = list.some((x) => !P.skillBlock(s, x));
      const b = document.createElement('button'); b.className = 'nav ttab' + (tr === treeSel ? ' on' : '') + (can ? ' can' : '');
      b.innerHTML = '<b>' + tr + '</b><small>' + have + ' / ' + list.length + (can ? ' ●' : '') + '</small>' + (tr === sty.tree ? '<i class="tag">추천</i>' : '');
      b.addEventListener('click', () => { treeSel = tr; sfx('page'); refresh(); });
      tabs.appendChild(b);
    }
    body.appendChild(tabs);
    const cols = D.SKILLS.filter((x) => x.tree === treeSel);
    const ROWLV = [0, 1, 6, 12, 18, 26, 36, 44];
    for (let r = 1; r <= 7; r++) {
      const list = cols.filter((x) => x.row === r); if (!list.length) continue;
      const lvOk = s.lv >= ROWLV[r];
      const wrap = document.createElement('div'); wrap.className = 'trow' + (lvOk ? '' : ' locked');
      wrap.innerHTML = '<div class="trh"><b>' + r + '줄</b><small>' + (lvOk ? 'Lv ' + ROWLV[r] : '🔒Lv' + ROWLV[r]) + '</small></div>';
      const opts = document.createElement('div'); opts.className = 'topts';
      const gates = {};
      for (const sk of list) if (sk.gate) (gates[sk.gate] = gates[sk.gate] || []).push(sk);
      for (const sk of list) {
        const block = P.skillBlock(s, sk), have = !!s.skills[sk.id], can = !block;
        const shut = block && block.startsWith('갈림길');
        const b = document.createElement('button');
        b.className = 'skill2 nav g' + sk.grade + (have ? ' have' : can ? ' can' : shut ? ' shut' : ' lock');
        const chip = have ? '<i class="st ok">✓ 배움</i>' : can ? '<i class="st go">배우기 · ' + sk.cost + '점</i>' : shut ? '<i class="st no">✕ 다른 쪽을 골랐다</i>' : '<i class="st lk">🔒 ' + esc(block.replace('필요: ', '')) + '</i>';
        b.innerHTML = '<div class="sk-h"><b>' + esc(sk.name) + '</b>' + (sk.gate ? '<i class="gate">택1</i>' : '') + '</div><span>' + esc(sk.desc) + '</span>' + chip;
        b.addEventListener('click', () => {
          const blk = P.skillBlock(s, sk);   // 누르는 순간 다시 확인 (빠르게 두 번 눌러 갈림길 둘을 다 배우지 않게)
          if (s.skills[sk.id]) return;
          if (blk) { toast(blk, 'bad'); sfx('buzz'); return; }
          s.pts -= sk.cost; s.skills[sk.id] = true; sfx('skill'); toast('재능: ' + sk.name + ' (' + P.gradeOf(sk).name + ')', 'gold');
          if (sk.id === 'sv_heart') s.hp = G.st.derive(s).hpMax;
          if (sk.id === 'bw_quiver') { s.ammo.arrowsMax += 30; }
          if (sk.act && G.stance) G.stance.learn(s, sk.act);
          if (sk.onLearn) sk.onLearn(s);
          refresh();
        });
        opts.appendChild(b);
      }
      wrap.appendChild(opts);
      body.appendChild(wrap);
    }
  }
  function tabQuest(body) {
    const s = S(), Q = G.data.QUESTS || {};
    sec(body, '지금 할 일');
    const goal = G.story && G.story.goalText ? G.story.goalText() : '';
    note(body, goal ? markup(goal) : '마음 가는 대로.');
    const on = Object.keys(s.quests).filter((k) => s.quests[k].st === 'on' && Q[k]);
    const done = Object.keys(s.quests).filter((k) => s.quests[k].st === 'done' && Q[k]);
    sec(body, '받은 부탁 ' + on.length);
    if (!on.length) note(body, '머리 위에 [y]![/] 가 뜬 사람이 부탁을 한다.');
    for (const k of on) body.appendChild(row({ name: Q[k].name, desc: (Q[k].who ? Q[k].who + ' — ' : '') + (typeof Q[k].desc === 'function' ? Q[k].desc(s) : Q[k].desc) }));
    sec(body, '끝낸 부탁 ' + done.length);
    for (const k of done) body.appendChild(row({ name: '[s]' + Q[k].name + '[/]', desc: Q[k].after || '', dim: true }));
  }
  /* ───────── 수첩: 일지 · 사람 · 서재 · 발견 · 진실 (+ 책 읽기) ───────── */
  let bookSub = 'log';
  const BOOK_SUBS = [['log', '일지'], ['people', '사람'], ['lib', '서재'], ['disc', '발견'], ['truth', '진실']];
  const REG_ORDER = ['green', 'red', 'amber', 'blue', 'yellow', 'purple', 'mist', 'rainbow', 'white', 'gray', 'black', 'colorful'];
  function tabBook(body, M) {
    const s = S();
    if (M && M.sub && M.sub.read) { bookReader(body, M); return; }
    const unread = G.lib ? G.lib.unread(s) : 0;
    const bar = document.createElement('div'); bar.className = 'subtabs'; bar.dataset.cols = String(BOOK_SUBS.length);
    for (const [id, nm] of BOOK_SUBS) {
      const b = document.createElement('button'); b.className = 'chip nav' + (bookSub === id ? ' on' : '');
      b.innerHTML = esc(nm) + (id === 'lib' && unread ? ' <i class="dot">' + unread + '</i>' : '');
      b.addEventListener('click', () => { if (bookSub === id) return; bookSub = id; sfx('page'); const Mm = UI.modal; if (Mm) Mm.sel = BOOK_SUBS.findIndex((x) => x[0] === id); refresh(); });
      bar.appendChild(b);
    }
    body.appendChild(bar);
    ({ log: bookLog, people: bookPeople, lib: bookLib, disc: bookDisc, truth: bookTruth })[bookSub](body, s);
  }
  const openRead = (id) => { const M = UI.modal; if (!M) return; M.sub = { read: id, page: 0, back: M.sel }; M.sel = 2; sfx('page'); refresh(); M.body.scrollTop = 0; };
  function bookLog(body, s) {
    sec(body, '지금 할 일');
    const goal = G.story && G.story.goalText ? G.story.goalText() : '';
    note(body, goal ? markup(goal) : '마음 가는 대로.');
    sec(body, '일지 ' + s.log.length);
    if (!s.log.length) note(body, '아직 적은 것이 없다.');
    for (const l of s.log.slice(0, 60)) { const d = document.createElement('div'); d.className = 'logline'; d.innerHTML = '<i>' + esc(U.fmtTime(l.t || 0)) + '</i><span>' + markup(l.text) + '</span>'; body.appendChild(d); }
  }
  function bookPeople(body, s) {
    const met = G.cast ? G.cast.met() : [];
    sec(body, '만난 사람 ' + met.length);
    if (!met.length) note(body, '아직 이야기를 나눈 사람이 없다.');
    for (const c of met) { const bv = s.bond[c.id] || 0; const boon = G.story && G.story.bondDesc ? G.story.bondDesc(c.id, bv) : ''; body.appendChild(row({ name: c.name, desc: (c.note ? c.note(s) : c.desc) + (boon ? '\n' + boon : ''), v: bv ? '♥'.repeat(Math.min(5, bv)) + (bv > 5 ? '+' : '') : '' })); }
  }
  function bookLib(body, s) {
    const L = G.data.LIBRARY || {}, B = G.data.BOOKS || {};
    const [got, all] = G.lib ? G.lib.count(s) : [0, 0];
    const head = document.createElement('div'); head.className = 'card libhead';
    head.innerHTML = '<b>서재</b><span>' + got + ' / ' + all + '권</span><small>블루 대도서관의 서가 · 마을 집 책장 · 들판에서 찾은 글이 여기 꽂힌다. 처음 들어선 땅의 길잡이 글도.</small>';
    body.appendChild(head);
    for (const [cat, cname] of (G.lib ? G.lib.CATS : [])) {
      const list = Object.values(L).filter((e) => e.cat === cat);
      const have = list.filter((e) => s.lib && s.lib[e.id]);
      sec(body, cname + ' ' + have.length + ' / ' + list.length);
      if (!have.length) { note(body, markup('[s]아직 한 권도 없다.[/]')); continue; }
      for (const e of have) body.appendChild(row({ name: (s.libNew && s.libNew[e.id] ? '[y]● [/]' : '') + e.title, desc: e.by || '', v: e.pages.length + '쪽', onClick: () => openRead(e.id) }));
    }
    const books = Object.keys(s.books || {}).filter((k) => B[k]);
    if (books.length) { sec(body, '찾은 기록 ' + books.length); for (const k of books) body.appendChild(row({ name: B[k].name, desc: B[k].short || '', v: B[k].pages.length + '쪽', onClick: () => openRead('B:' + k) })); }
  }
  function bookDisc(body, s) {
    if (!G.explore) { note(body, '아직 찾은 곳이 없다.'); return; }
    const [got, all] = G.explore.count();
    const head = document.createElement('div'); head.className = 'card libhead';
    head.innerHTML = '<b>발견</b><span>' + got + ' / ' + all + '곳</span><small>길 밖으로 걸어 처음 닿은 곳. 지도에 점으로 남는다. ◆는 작은 이야기 — 밤에만, 무언가를 가졌을 때만 풀리는 것도 있다.</small>';
    body.appendChild(head);
    const by = G.explore.byRegion(), NM = (G.ow && G.ow.SHORT) || {};
    for (const reg of REG_ORDER) {
      const list = by[reg]; if (!list) continue;
      const found = list.filter((q) => q.found);
      if (!found.length && !(G.story.regionOpen && G.story.regionOpen(reg))) continue;
      sec(body, (NM[reg] || reg) + ' ' + found.length + ' / ' + list.length);
      if (!found.length) { note(body, '아직 찾은 곳이 없다. 길에서 벗어나 걸어 보자.'); continue; }
      found.sort((a, b) => (a.pl.tale ? 0 : 1) - (b.pl.tale ? 0 : 1));
      for (const q of found) {
        const st = q.state, tl = !!q.pl.tale;
        const badge = !tl ? '' : st === 'done' ? '[g]끝맺음[/]' : st === 'more' ? '[y]이어지는 중[/]' : '[s]아직[/]';
        body.appendChild(row({ name: (tl ? '◆ ' : '') + q.pl.name, desc: q.pl.blurb + (tl && st !== 'done' && q.hint ? ' — [y]' + q.hint + '[/]' : ''), v: badge, dim: tl && st === 'done' }));
      }
    }
  }
  function bookTruth(body, s) {
    const T = G.data.TRUTHS || {};
    sec(body, '마음의 기울기');
    const r = s.route, tot = Math.max(1, r.dawn + r.order + r.night);
    const bars = document.createElement('div'); bars.className = 'card';
    bars.innerHTML = [['dawn', '새벽 — 부수고 되찾는다', '#ffa87a'], ['order', '질서 — 지키고 고친다', '#c8dcff'], ['night', '밤 — 숨기고 품는다', '#c49bff']].map(([k, l, col]) => '<div style="display:flex;justify-content:space-between;font-size:12px;margin:4px 0 3px"><span style="color:' + col + '">' + l + '</span><span>' + r[k] + '</span></div><div class="bar"><i style="width:' + Math.round((r[k] / tot) * 100) + '%;background:' + col + '"></i></div>').join('');
    body.appendChild(bars);
    if (G.story && G.story.routeNote) note(body, markup(G.story.routeNote()));
    if (G.story && G.story.temperamentNote) { const tn = G.story.temperamentNote(s); if (tn) { sec(body, '기질과 진영의 결실'); note(body, markup(tn)); } }
    sec(body, '진실의 조각 ' + Object.keys(s.truth).length + ' / ' + Object.keys(T).length);
    for (const k of Object.keys(T)) { const have = !!s.truth[k]; body.appendChild(row({ name: have ? T[k].name : '???', desc: have ? T[k].text : T[k].hint, dim: !have, v: have && T[k].long ? T[k].long.length + '쪽' : '', onClick: have && T[k].long ? () => openRead('T:' + k) : null })); }
    const DARK_SET = new Set(['pond', 'mirror', 'crown', 'ate_vein', 'bell5', 'a1_sip', 'abyss_ember', 'abyss_chalice']);
    const abKeys = Object.keys(s.abyss || {}), darkN = abKeys.filter((id) => DARK_SET.has(id)).length, witN = abKeys.length - darkN;
    const shareN = s.shareCount || 0;
    if (shareN > 0) { sec(body, '나눔의 흔적 ' + shareN); note(body, '스스로의 빛이나 온기를 남에게 나눈 횟수. 6 이상이고 진실의 조각이 6개 이상이면 끝에서 새로운 길이 열린다.'); }
    if (abKeys.length) { sec(body, '심연 · 자각 ' + witN + ' / 유혹 ' + darkN, 'abyss'); note(body, '이야기 속에서 목격한 어둠(자각)과 스스로 삼키고 손을 뻗은 어둠(유혹). 유혹이 깊어지면 끝에서 「잔광」의 길이 열린다.'); }
  }
  /** 책 읽기: 쪽 넘기기 (← → · 단추) */
  function bookReader(body, M) {
    const s = S(), id = M.sub.read;
    let title = '', by = '', pages = [];
    if (id.startsWith('B:')) { const b = (G.data.BOOKS || {})[id.slice(2)]; if (b) { title = b.name; by = b.short || ''; pages = b.pages; } }
    else if (id.startsWith('T:')) { const t = (G.data.TRUTHS || {})[id.slice(2)]; if (t) { title = t.name; by = '진실의 조각'; pages = t.long || [t.text]; } }
    else { const e = (G.data.LIBRARY || {})[id]; if (e) { title = e.title; by = e.by; pages = e.pages; if (G.lib) G.lib.seen(s, id); } }
    if (!pages.length) { M.sub = null; refresh(); return; }
    const pg = U.clamp(M.sub.page || 0, 0, pages.length - 1); M.sub.page = pg;
    const card = document.createElement('div'); card.className = 'card reader';
    card.innerHTML = '<h4>『' + esc(title) + '』</h4>' + (by ? '<small class="by">' + esc(by) + '</small>' : '') + '<div class="page">' + markup(pages[pg]).replace(/\n/g, '<br>') + '</div><div class="pn">' + (pg + 1) + ' / ' + pages.length + '</div>';
    body.appendChild(card);
    const nav = document.createElement('div'); nav.className = 'readnav'; nav.dataset.cols = '3';
    const mk = (label, dis, fn) => { const b = document.createElement('button'); b.className = 'btn nav' + (dis ? '' : ' pri'); b.textContent = label; if (dis) b.disabled = true; b.addEventListener('click', () => { if (!dis) fn(); }); nav.appendChild(b); };
    mk('◀ 앞 쪽', pg <= 0, () => { M.sub.page = pg - 1; sfx('page'); refresh(); });
    const back = document.createElement('button'); back.className = 'btn nav'; back.textContent = '목록으로'; back.addEventListener('click', () => { const sel = M.sub.back || 0; M.sub = null; M.sel = sel; sfx('cancel'); refresh(); }); nav.appendChild(back);
    mk('다음 쪽 ▶', pg >= pages.length - 1, () => { M.sub.page = pg + 1; sfx('page'); refresh(); });
    body.appendChild(nav);
    note(body, markup('[s]← → 로 고르고 확인으로 넘긴다 · 취소(Esc)는 목록으로[/]'));
  }
  function tabMap(body) {
    if (G.story && G.story.drawWorldMap) { G.story.drawWorldMap(body); return; }
    note(body, '지도가 없다.');
  }
  function tabOpt(body) {
    const s = S(), st = s.settings;
    const mkGrid = (parent) => { const d = document.createElement('div'); d.className = 'ui-card-list'; parent.appendChild(d); return d; };
    const topSplit = document.createElement('div'); topSplit.className = 'ui-split';
    const leftCol = document.createElement('div'), rightCol = document.createElement('div'); rightCol.className = 'ui-side';
    topSplit.appendChild(leftCol); topSplit.appendChild(rightCol);
    body.appendChild(topSplit);

    sec(leftCol, '난이도');
    const dg = mkGrid(leftCol);
    for (const D2 of G.prog.DIFF) dg.appendChild(row({ name: ((st.diff == null ? 1 : st.diff) === D2.id ? '[y]◆ ' + D2.name + '[/]' : D2.name), desc: D2.desc, onClick: () => { st.diff = D2.id; sfx('select'); toast('난이도: ' + D2.name, D2.id >= 3 ? 'bad' : ''); refresh(); } }));

    sec(leftCol, '조준 (360°)');
    const ag = mkGrid(leftCol);
    ag.appendChild(row({ name: '방향키', desc: st.arrowAim ? '조준 — WASD로 걷고 방향키로 겨눈 채 공격한다 (메뉴에서는 그대로 위아래)' : '이동 — WASD와 같이 걷는다. 겨누기는 마우스 · 오른쪽 스틱 · 자동 조준', v: st.arrowAim ? '조준' : '이동', onClick: () => { st.arrowAim = !st.arrowAim; sfx('select'); refresh(); } }));
    ag.appendChild(row({ name: '마우스 조준', desc: '마우스를 움직이면 그쪽을 겨눈다 · 왼쪽 단추 = 공격 · 오른쪽 = 스킬 · 바퀴 = 무기 바꾸기', v: st.mouseAim === false ? '끔' : '켬', onClick: () => { st.mouseAim = st.mouseAim === false; sfx('select'); refresh(); } }));
    ag.appendChild(row({ name: '자동 조준', desc: '직접 겨누지 않을 때, 바라보는 쪽 가까이의 적을 알아서 겨눈다', v: st.autoAim === false ? '끔' : '켬', onClick: () => { st.autoAim = st.autoAim === false; sfx('select'); refresh(); } }));
    ag.appendChild(row({ name: '조준 표시', desc: '주인공 둘레의 꺾쇠 · 마우스 조준점 · 자동 조준이 잡은 적', v: st.aimMark === false ? '끔' : '켬', onClick: () => { st.aimMark = st.aimMark === false; sfx('select'); refresh(); } }));

    sec(rightCol, '소리 · 화면');
    const sg = document.createElement('div'); sg.className = 'card'; sg.style.padding = '4px 6px'; rightCol.appendChild(sg);
    const tog = (k, name) => sg.appendChild(row({ name, v: st[k] === false ? '끔' : '켬', onClick: () => { st[k] = st[k] === false; if (G.audio) G.audio.applySettings(); refresh(); } }));
    tog('music', '음악'); tog('sfx', '효과음'); tog('shake', '화면 흔들림'); tog('minimap', '작은 지도');
    sg.appendChild(row({ name: '음량', v: Math.round((st.vol == null ? 0.7 : st.vol) * 10) + ' / 10', onClick: () => { st.vol = ((Math.round((st.vol == null ? 0.7 : st.vol) * 10) % 10) + 1) / 10; if (G.audio) G.audio.applySettings(); refresh(); } }));
    sg.appendChild(row({ name: '글자 속도', v: ['', '느리게', '보통', '빠르게'][st.textSpeed || 2], onClick: () => { st.textSpeed = ((st.textSpeed || 2) % 3) + 1; refresh(); } }));

    sec(rightCol, '기록');
    const recCard = document.createElement('div'); recCard.className = 'card'; recCard.style.padding = '4px 6px'; rightCol.appendChild(recCard);
    recCard.appendChild(row({
      name: '지금 저장하기',
      desc: '자동 저장 슬롯에 즉시 기록한다. 빛의 이정표와 침대에서 쉬어도 기록된다.',
      onClick: () => {
        if (G.script.running || G.script.busy || !G.st.save(s, false, 'auto', { label: '저장 완료' })) {
          toast('지금은 저장할 수 없다 — 벌어지고 있는 일을 먼저 끝내자', 'bad'); return;
        }
        toast('저장했다', 'good'); sfx('save'); refresh();
      },
    }));
    recCard.appendChild(row({
      name: '자동 저장',
      desc: '문 이동 · 장면 종료 · 30초 주기 · 창 닫기/탭 전환 시 자동 저장한다.',
      v: st.autosave === false ? '끔' : '켬',
      onClick: () => {
        st.autosave = st.autosave === false;
        sfx('select');
        toast('자동 저장: ' + (st.autosave ? '켬' : '끔'), st.autosave ? 'good' : '');
        refresh();
      },
    }));
    recCard.appendChild(row({
      name: '저장 슬롯 관리 (1~3)',
      desc: '자동 저장 외에 3개의 수동 슬롯에 기록을 백업하거나 불러온다.',
      onClick: () => { closeModal(); openSlotsModal(); },
    }));
    recCard.appendChild(row({
      name: '세이브 파일 내보내기 (.json)',
      desc: '현재 진행 기록을 JSON 파일로 내려받아 안전하게 보관한다.',
      onClick: () => { exportSaveFile(s); },
    }));
    recCard.appendChild(row({
      name: '세이브 파일 불러오기 (.json)',
      desc: '백업해 둔 JSON 파일에서 진행 기록을 복원해 이어한다.',
      onClick: () => { pickImportFile((loaded) => { closeModal(); hideTitle(); G.game.continueGame(loaded); }); },
    }));
    recCard.appendChild(row({
      name: '빠져나오기',
      desc: '어딘가에 끼었거나 갇혔을 때: 가까운 트인 곳으로 — 멀쩡한 자리면 이 지역에 들어온 곳으로 돌아간다.',
      onClick: () => {
        if (G.script.running || G.script.busy || !G.sanity) { toast('지금은 할 수 없다 — 벌어지고 있는 일을 먼저 끝내자', 'bad'); return; }
        closeModal(); G.script.run(async (c) => { const ok = await G.sanity.escape(c); c.toast(ok ? '몸을 빼냈다' : '움직일 곳을 찾지 못했다', ok ? 'good' : 'bad'); });
      },
    }));
    recCard.appendChild(row({
      name: '타이틀로 (자동 저장 후 나가기)',
      desc: '현재 진행을 자동 저장하고 타이틀 화면으로 돌아간다.',
      onClick: () => { closeModal(); G.game.toTitle(); },
    }));

    sec(body, '조작 프리셋');
    const curPreset = (st.keyPreset && G.input.PRESETS && G.input.PRESETS[st.keyPreset]) ? st.keyPreset : 'modern';
    const presetDefs = [
      ['modern', '모던 (WASD + 마우스)', '이동 WASD · 대쉬 Space/Shift · 공격 좌클릭/J · 상호작용 F · 스킬 Q/E(우클릭) · 필살 R · 무기 1/2/3/Tab/휠 · 도구 C/V · 빠른소비 4/5'],
      ['classic', '클래식 (키보드 중심)', '기존 J/K/L/U/O/I/Q/E/Space/Esc 방식 보존'],
    ];
    const pg = mkGrid(body);
    for (const [pid, pname, pdesc] of presetDefs) {
      pg.appendChild(row({
        name: (curPreset === pid ? '[y]◆ ' + pname + '[/]' : pname),
        desc: pdesc,
        onClick: () => {
          cancelRebind();
          st.keyPreset = pid;
          st.keymap = {};
          G.input.applySettings(s);
          sfx('select');
          toast('조작 프리셋: ' + pname, 'gold');
          refresh();
        },
      }));
    }
    sec(body, '키 설정 (클릭 후 새 키 입력)');
    const kg = mkGrid(body);
    const REBIND_LIST = [
      ['attack', '기본 공격'],
      ['interact', '상호작용 · 대화'],
      ['dodge', '대쉬 · 구르기'],
      ['magic', '스킬 1 (메뉴에선 왼쪽 탭)'],
      ['skill2', '스킬 2 (메뉴에선 오른쪽 탭)'],
      ['special', '필살기'],
      ['bow', '무기 순환'],
      ['wep1', '무기 1 (검)'],
      ['wep2', '무기 2 (활)'],
      ['wep3', '무기 3 (마법)'],
      ['tool', '도구 사용'],
      ['toolNext', '도구 순환'],
      ['quick1', '빠른 소비 1 (회복 우선)'],
      ['quick2', '빠른 소비 2 (MP·전술 우선)'],
      ['menu', '비전 수첩 · 메뉴 (Esc 안전 유지)'],
      ['map', '지도'],
    ];
    for (const [act, label] of REBIND_LIST) {
      const listening = rebindAct === act;
      kg.appendChild(row({
        name: listening ? '[y]▶ ' + label + '[/]' : label,
        v: listening ? '[y]키 입력 대기 (Esc 취소)[/]' : '[' + (kLbl(act, '-') || '-') + ']',
        desc: listening ? '원하는 키보드 키를 누르면 즉시 저장됩니다.' : '',
        onClick: () => {
          cancelRebind();
          rebindAct = act;
          G.input.capturing = true;
          const onCap = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
            const code = e.code;
            cancelRebind();
            if (code === 'Escape') {
              sfx('cancel');
              toast('키 변경을 취소했다', '');
            } else if (G.input.bindKey(act, code)) {
              st.keymap = Object.assign({}, G.input.keymap);
              sfx('equip');
              toast(label + ' → [' + G.input.keyCodeLabel(code) + ']', 'gold');
            } else {
              sfx('buzz');
              toast('그 키는 지정할 수 없다', 'bad');
            }
            refresh();
          };
          rebindCleanup = () => removeEventListener('keydown', onCap, true);
          addEventListener('keydown', onCap, true);
          sfx('select');
          refresh();
        },
      }));
    }
    body.appendChild(row({
      name: '[y]기본값으로 복원[/]',
      desc: '현재 프리셋(' + (curPreset === 'classic' ? '클래식' : '모던') + ')의 기본 키 설정으로 되돌린다.',
      onClick: () => {
        cancelRebind();
        G.input.resetKeys();
        st.keymap = {};
        sfx('click');
        toast('키 설정을 기본값으로 복원했다', 'good');
        refresh();
      },
    }));
    sec(body, '조작 요약');
    const k = document.createElement('div'); k.className = 'keys card';
    k.innerHTML = controlRows().map(([a, b]) => '<kbd>' + esc(a) + '</kbd><span>' + esc(b) + '</span>').join('');
    body.appendChild(k);
  }

  /* ───────── 상점 · 대장간 ───────── */
  function shop(id) {
    const D = G.data, sh = D.SHOPS[id];
    if (!sh) return Promise.resolve();
    const tabs = [{ id: 'buy', name: '사기', render: (body) => shopBuy(body, sh) }, { id: 'sell', name: '팔기', render: shopSell }];
    if (sh.forge) tabs.push({ id: 'forge', name: '강화', render: forgeTab });
    return openModal({ title: sh.name, tabs });
  }
  function shopBuy(body, sh) {
    const s = S(), I2 = G.data.ITEMS;
    const baseDisc = (G.story && G.story.shopDisc ? G.story.shopDisc(s) : 1);
    const shDisc = sh.discount || 1;
    const discK = baseDisc * shDisc;
    if (discK < 1) {
      const lbl = shDisc < 1 && baseDisc < 1 ? '[b]기사단 · 단골 우대[/]' : shDisc < 1 ? '[b]단골 흥정 할인[/]' : '[b]질서의 신임[/]';
      note(body, markup(lbl + ' — 모든 품목 ' + Math.round((1 - discK) * 100) + '% 할인 적용 중.'));
    }
    for (const k of sh.items) {
      const it = I2[k]; if (!it) continue;
      const owned = ['sword', 'shield', 'armor', 'bow', 'focus', 'acc'].includes(it.type) && s.inv[k] > 0 || it.type === 'tome' && s.spells[it.spell] || it.type === 'art' && s.specials[it.special] || it.type === 'sbook' && s.askills && s.askills[it.skill];
      const price = it.price ? Math.max(1, Math.round(it.price * discK)) : 0;
      body.appendChild(row({ icon: itemIcon(k), name: gname(it) + (owned ? ' [s](가짐)[/]' : ''), desc: (statLine(it) ? statLine(it) + ' — ' : '') + it.desc, v: '◎ ' + U.fmtInt(price), dim: owned || s.gold < price, onClick: () => {
        if (owned) { toast('이미 가지고 있다', ''); return; }
        if (s.gold < price) { toast('골드가 모자란다', 'bad'); sfx('buzz'); return; }
        if (it.type === 'ammo' && !s.tools[it.ammo === 'arrows' ? 'bow' : 'bomb']) { toast(it.ammo === 'arrows' ? '활이 없다' : '폭탄 가방이 없다', 'bad'); sfx('buzz'); return; }
        s.gold -= price; G.st.give(s, k, 1); sfx('coin'); toast(it.name + ' 샀다', 'gold'); refresh();
      } }));
    }
  }
  function shopSell(body) {
    const s = S(), I2 = G.data.ITEMS;
    const mats = Object.keys(s.inv).filter((k) => I2[k] && I2[k].type === 'mat' && s.inv[k] > 0);
    note(body, '재료를 판다. 대장간 강화에 쓸 것은 남겨 두자.');
    for (const k of mats) body.appendChild(row({ icon: itemIcon(k), name: I2[k].name + ' ×' + s.inv[k], v: '◎ ' + I2[k].price, onClick: () => { if (G.st.take(s, k)) { s.gold += I2[k].price; sfx('coin'); refresh(); } } }));
  }
  function forgeTab(body) {
    const s = S(), D = G.data, I2 = D.ITEMS;
    const forgeK = (G.relWeb && typeof G.relWeb.forgeDiscount === 'function') ? G.relWeb.forgeDiscount(s) : 1;
    note(body, '검을 맡기면 재료를 녹여 넣어 다음 검으로 두드린다.' + (forgeK < 1 ? ' <span class="y">[전설의 담금질] 강화 비용 ' + Math.round((1 - forgeK) * 100) + '% 할인 적용 중</span>' : ''));
    const sw = s.equip.sword;
    const F = sw && D.FORGE[sw];
    if (!F) { note(body, sw ? '이 검은 더 두드릴 수 없다. 이미 완성된 검이다.' : '맡길 검이 없다.'); return; }
    const to = I2[F.to];
    const costGold = Math.max(1, Math.round(F.gold * forgeK));
    const lack = Object.entries(F.mats).filter(([m, n]) => (s.inv[m] || 0) < n);
    body.appendChild(row({ icon: itemIcon(F.to), name: I2[sw].name + ' → [y]' + to.name + '[/]', desc: statLine(to) + ' — 재료: ' + Object.entries(F.mats).map(([m, n]) => I2[m].name + ' ' + (s.inv[m] || 0) + '/' + n).join(', '), v: '◎ ' + U.fmtInt(costGold), dim: lack.length || s.gold < costGold, onClick: () => {
      if (lack.length) { toast('재료가 모자란다: ' + lack.map(([m]) => I2[m].name).join(', '), 'bad'); sfx('buzz'); return; }
      if (s.gold < costGold) { toast('골드가 모자란다', 'bad'); sfx('buzz'); return; }
      s.gold -= costGold; for (const [m, n] of Object.entries(F.mats)) G.st.take(s, m, n);
      G.st.take(s, sw); G.st.give(s, F.to); s.equip.sword = F.to;
      closeModal();
      G.script.run(async (c) => { c.sfx('rumble'); await c.wait(0.6); c.sfx('clank'); c.flash('#fff', 0.3); await c.wait(0.3); await c.getItem(F.to, 1, { quiet: false }).catch(() => {}); });
    } }));
  }
  function forge() { return shop('red'); }

  /* ───────── 빛의 이정표: 이동 ───────── */
  function waystoneMenu(ws) {
    const s = S();
    return openModal({ title: '빛의 이정표 — ' + ws.name, render: (body) => {
      note(body, '체력과 MP가 가득 찼다. 기록했다.<br>불이 켜진 이정표로 곧장 갈 수 있다.');
      sec(body, '이동');
      const list = Object.entries(s.waystones);
      for (const [id, w] of list) body.appendChild(row({ name: w.name, dim: id === ws.wid, onClick: () => { if (id === ws.wid) return; closeModal(); G.script.run(async (c) => { c.sfx('warp'); G.fx.ring(G.world.player.x, G.world.player.y - 8, '#8ad8ff', 30, 0.5, 2); await c.wait(0.3); await c.warp(w.map, w.x, w.y, 'down'); }); } }));
    } });
  }

  /* ───────── 매 프레임 ───────── */
  function update(dt) {
    if (UI.modal) { updModal(); return; }
    if (UI.ch) { updChoice(dt); return; }
    if (UI.dlg) { updDialog(dt); return; }
    if (G.game.scene !== 'play') return;
    if (!G.script.running) {
      if (I.pressed('menu')) { I.eat('menu'); menu(); }
      else if (I.pressed('map')) { I.eat('map'); menu('map'); }
      else if (I.pressed('cycle') || I.pressed('cycleL')) cycleEquip(I.pressed('cycle') ? 1 : -1);
    }
    UI.tap = false;
  }
  /** 바꾸기 버튼: 도구 → 다음 도구 (도구가 하나면 마법) */
  function cycleEquip(d) {
    const s = S();
    I.eat('cycle', 'cycleL');
    const tools = Object.keys(s.tools).filter((k) => k !== 'bow');
    const spells = Object.keys(s.spells);
    const holdingMagic = (G.stance && G.stance.cur && G.stance.cur(s) === 'magic');
    if (holdingMagic && spells.length > 1) { const i = spells.indexOf(s.spell); s.spell = spells[(i + d + spells.length) % spells.length]; toast('주문: ' + G.data.SPELLS[s.spell].name, ''); sfx('equip'); }
    else if (tools.length > 1) { const i = tools.indexOf(s.tool); s.tool = tools[(i + d + tools.length) % tools.length]; toast('도구: ' + G.data.ITEMS[s.tool].name, ''); sfx('equip'); }
    else if (spells.length > 1) { const i = spells.indexOf(s.spell); s.spell = spells[(i + d + spells.length) % spells.length]; toast('주문: ' + G.data.SPELLS[s.spell].name, ''); sfx('equip'); }
  }
  function blocking() { return !!(UI.dlg || UI.ch || UI.modal); }
  function paused() { return !!UI.modal; }

  // 대사창 · 화면 두드리기
  function bindTap() {
    const d = $('dialog');
    d.addEventListener('pointerdown', (e) => { e.preventDefault(); UI.tap = true; });
    $('chapter').addEventListener('pointerdown', () => { UI.tap = true; });
  }

  /* ───────── 저장 슬롯 · 파일 입출력 도우미 ───────── */
  function fmtSavedAgo(ts) {
    if (!ts) return '';
    const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 60) return '방금 전';
    if (diff < 3600) return Math.floor(diff / 60) + '분 전';
    if (diff < 86400) return Math.floor(diff / 3600) + '시간 전';
    return Math.floor(diff / 86400) + '일 전';
  }
  function saveSummaryText(save) {
    if (!save) return '비어 있음';
    const area = save.savedArea ? ' · ' + save.savedArea : '';
    const ago = save.saved ? ' (' + fmtSavedAgo(save.saved) + ')' : '';
    return save.name + ' · Lv ' + save.lv + area + ' · ' + U.fmtTime(save.t || 0) + ago;
  }
  function exportSaveFile(s) {
    const raw = G.st.exportJson ? G.st.exportJson(s) : null;
    if (!raw) { toast('내보낼 저장 기록이 없다', 'bad'); sfx('buzz'); return false; }
    try {
      const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'dawn-oath-save-' + ((s && s.name) || 'arin') + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) { /* 무시 */ } }, 1000);
      toast('세이브 파일을 내려받았다', 'good');
      sfx('save');
      return true;
    } catch (_) {
      toast('파일 내보내기에 실패했다', 'bad');
      return false;
    }
  }
  function pickImportFile(onLoaded) {
    try {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.addEventListener('change', () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        const fr = new FileReader();
        fr.onload = () => {
          const loaded = G.st.importJson ? G.st.importJson(String(fr.result || '')) : null;
          if (!loaded) { toast('올바른 세이브 파일이 아니다', 'bad'); sfx('buzz'); return; }
          toast('세이브 파일을 불러왔다!', 'gold');
          sfx('save');
          if (onLoaded) onLoaded(loaded);
        };
        fr.readAsText(f, 'utf-8');
      });
      inp.click();
    } catch (_) {
      toast('파일 불러오기를 사용할 수 없다', 'bad');
    }
  }
  function openSlotsModal() {
    const canSave = G.game.scene === 'play' && G.state && G.world && G.world.map && !(G.script.running || G.script.busy);
    return openModal({
      title: '저장 슬롯 관리',
      render: (body) => {
        note(body, '자동 저장은 이동·장면 종료·30초 주기·창 닫기 시 자동으로 갱신됩니다. 오래 보존할 기록은 수동 슬롯(1~3)에 저장해 두세요.');
        const slots = G.st.listSlots ? G.st.listSlots() : [{ id: 'auto', label: '자동 저장', save: G.st.load() }];
        for (const sl of slots) {
          const has = !!sl.save;
          sec(body, sl.label);
          body.appendChild(row({
            name: has ? '[y]' + saveSummaryText(sl.save) + '[/]' : '[s]비어 있음[/]',
            desc: sl.id === 'auto' ? '자동 저장 전용 슬롯' : '수동 저장 슬롯',
            onClick: has ? () => { closeModal(); hideTitle(); G.game.continueGame(sl.save); } : null,
          }));
          const acts = document.createElement('div');
          acts.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin:-2px 0 8px 12px;';
          const mkBtn = (label, pri, disabled, fn) => {
            const b = document.createElement('button');
            b.className = 'btn' + (pri ? ' pri' : '');
            b.textContent = label;
            b.disabled = !!disabled;
            if (!disabled) b.addEventListener('click', fn);
            acts.appendChild(b);
          };
          if (sl.id !== 'auto') {
            mkBtn(has ? '덮어써서 저장' : '여기에 저장', !has && canSave, !canSave, () => {
              if (G.st.save(G.state, false, sl.id)) { toast(sl.label + '에 저장했다', 'good'); sfx('save'); refresh(); }
              else { toast('지금은 저장할 수 없다', 'bad'); sfx('buzz'); }
            });
          }
          mkBtn('불러오기', has, !has, () => { closeModal(); hideTitle(); G.game.continueGame(sl.save); });
          mkBtn('삭제', false, !has, () => {
            if (G.st.deleteSlot) G.st.deleteSlot(sl.id);
            toast(sl.label + ' 기록을 지웠다', '');
            sfx('cancel');
            refresh();
          });
          body.appendChild(acts);
        }
      },
    });
  }
  function titleSlotsView(el) {
    el.innerHTML = '';
    const bg = UI.titleBg; if (bg) el.appendChild(bg);
    el.insertAdjacentHTML('beforeend', '<div class="t-logo" style="font-size:24px"><small>기록 선택</small>저장 슬롯 · 불러오기</div>');
    const wrap = document.createElement('div'); wrap.className = 't-slots';
    const slots = G.st.listSlots ? G.st.listSlots() : [{ id: 'auto', label: '자동 저장', save: G.st.load() }];
    const btns = [];
    for (const sl of slots) {
      const box = document.createElement('div'); box.className = 't-slot';
      const info = document.createElement('div'); info.className = 't-slot-info';
      info.innerHTML = '<b>' + esc(sl.label) + '</b><small>' + esc(saveSummaryText(sl.save)) + '</small>';
      const acts = document.createElement('div'); acts.className = 't-slot-acts';
      if (sl.save) {
        const loadB = document.createElement('button'); loadB.className = 'btn pri'; loadB.textContent = '이어하기';
        loadB.addEventListener('click', () => { sfx('select'); hideTitle(); G.game.continueGame(sl.save); });
        const delB = document.createElement('button'); delB.className = 'btn'; delB.textContent = '삭제';
        delB.addEventListener('click', () => { sfx('cancel'); if (G.st.deleteSlot) G.st.deleteSlot(sl.id); titleSlotsView(el); });
        acts.appendChild(loadB); acts.appendChild(delB);
        btns.push(loadB);
      } else {
        const emp = document.createElement('span'); emp.style.cssText = 'font-size:11px;color:var(--muted);padding:0 6px;'; emp.textContent = '비어 있음';
        acts.appendChild(emp);
      }
      box.appendChild(info); box.appendChild(acts);
      wrap.appendChild(box);
    }
    el.appendChild(wrap);
    const m = document.createElement('div'); m.className = 't-menu';
    const imp = document.createElement('button'); imp.className = 't-btn'; imp.textContent = '세이브 파일 불러오기 (.json)';
    imp.addEventListener('click', () => pickImportFile((loaded) => { hideTitle(); G.game.continueGame(loaded); }));
    const back = document.createElement('button'); back.className = 't-btn'; back.textContent = '돌아가기';
    back.addEventListener('click', () => title());
    m.appendChild(imp); m.appendChild(back);
    el.appendChild(m);
    btns.push(imp, back);
    UI.titleSel = { btns, sel: 0 };
    hlTitle();
  }

  /* ───────── 타이틀 ───────── */
  function title() {
    const el = $('title');
    const latest = G.st.latestSave ? G.st.latestSave() : (G.st.load() ? { slot: 'auto', label: '자동 저장', save: G.st.load() } : null);
    const save = latest ? latest.save : null;
    const allSlots = G.st.listSlots ? G.st.listSlots() : [];
    const anySlot = allSlots.some((x) => !!x.save);
    el.innerHTML = '';
    const bg = document.createElement('canvas'); bg.className = 'bg'; el.appendChild(bg);
    UI.titleBg = bg;
    el.insertAdjacentHTML('beforeend', '<div class="t-logo"><small>빛의 검과 무한의 그릇</small>여명의 서약: 성광의 연대기<em>이리스 대륙 · 천년력 999년</em></div>' +
      '<div class="t-sub">열여섯 번째 생일 아침, 장롱 속에서 검 한 자루가 빛났다.<br>대륙의 빛은 하늘로 빨려 가고, 황금별 옆에 검은 점이 다시 떴다.</div>');
    const menu2 = document.createElement('div'); menu2.className = 't-menu';
    const btns = [];
    const add = (label, sub, cls, fn, act) => {
      const b = document.createElement('button');
      b.className = 't-btn' + (cls ? ' ' + cls : '');
      if (act) b.dataset.act = act;
      b.innerHTML = '<span>' + esc(label) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '');
      b.addEventListener('click', () => { sfx(cls === 'disabled' ? 'buzz' : 'select'); fn(); });
      menu2.appendChild(b);
      btns.push(b);
    };
    if (save) {
      add('이어하기', saveSummaryText(save), 'pri', () => { hideTitle(); G.game.continueGame(save); }, 'continue');
    } else {
      add('이어하기', '저장된 기록 없음', 'disabled', () => { toast('아직 저장된 기록이 없습니다. 「새로 시작」으로 모험을 시작해 보세요.', ''); }, 'continue');
    }
    add('새로 시작', save ? '새로운 모험 시작' : '', save ? '' : 'pri', () => newGameForm(el, !!save), 'new');
    if (anySlot) add('저장 슬롯 · 불러오기', '', '', () => titleSlotsView(el), 'slots');
    else add('세이브 파일 불러오기', '', '', () => pickImportFile((loaded) => { hideTitle(); G.game.continueGame(loaded); }), 'import');
    add('조작 안내', '', '', () => keysHelp(el), 'keys');
    el.appendChild(menu2);
    el.insertAdjacentHTML('beforeend', '<div class="t-foot">자동 저장 지원(이동 · 장면 종료 · 주기 · 창 닫기) · 가로 화면 권장 · 글꼴: 갈무리(SIL OFL)</div>');
    el.hidden = false;
    UI.titleSel = { btns, sel: save ? 0 : 1 };
    hlTitle();
    G.game.scene = 'title';
    if (G.audio) G.audio.music('title');
  }
  function hlTitle() { const T = UI.titleSel; if (!T) return; T.btns.forEach((b, i) => b.classList.toggle('sel', i === T.sel)); }
  function titleUpdate() {
    const T = UI.titleSel; if (!T || !T.btns.length) return;
    const nv = I.nav4();
    if (nv === 'up') { T.sel = (T.sel + T.btns.length - 1) % T.btns.length; hlTitle(); sfx('move'); }
    if (nv === 'down') { T.sel = (T.sel + 1) % T.btns.length; hlTitle(); sfx('move'); }
    if (I.pressed('confirm') && !(document.activeElement && document.activeElement.tagName === 'INPUT')) { I.eatAll(); T.btns[T.sel].click(); }
  }
  function titleDraw(g, w, h) {
    // 타이틀 뒤 캔버스: 별밤과 황금별, 흑점
    const t = performance.now() / 1000;
    const bg = UI.titleBg;
    if (!bg) { g.fillStyle = '#05040a'; g.fillRect(0, 0, w, h); return; }
    if (bg.width !== w) { bg.width = w; bg.height = h; }
    const c = bg.getContext('2d');
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#07051a'); gr.addColorStop(0.6, '#1a1238'); gr.addColorStop(1, '#2a1a30');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = (U.hash('sx' + i) % 1000) / 1000 * w, y = (U.hash('sy' + i) % 1000) / 1000 * h * 0.7; if (Math.sin(t * 2 + i) > -0.3) { c.fillStyle = i % 7 ? '#ffffff' : '#ffe8a8'; c.fillRect(Math.round(x), Math.round(y), 1, 1); } }
    const sx = w * 0.72, sy = h * 0.22;
    c.fillStyle = 'rgba(255,220,120,0.12)'; c.beginPath(); c.arc(sx, sy, 20 + Math.sin(t) * 2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(sx, sy, 7, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0a0612'; c.beginPath(); c.arc(sx + 16 + Math.sin(t * 0.3) * 2, sy + 4, 5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,60,90,0.35)'; c.beginPath(); c.arc(sx + 16 + Math.sin(t * 0.3) * 2, sy + 4, 6.5, 0, Math.PI * 2); c.stroke();
    // 언덕
    for (let layer = 0; layer < 3; layer++) {
      c.fillStyle = ['#1a1430', '#141024', '#0c0a16'][layer];
      c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) c.lineTo(x, h * (0.66 + layer * 0.1) + Math.sin(x / (40 + layer * 30) + layer) * (10 - layer * 2) + U.vnoise(x / 30, layer, 3) * 8);
      c.lineTo(w, h); c.fill();
    }
    g.fillStyle = '#05040a'; g.fillRect(0, 0, w, h);
  }
  function hideTitle() { $('title').hidden = true; UI.titleSel = null; }
  function newGameForm(el, hasSave) {
    el.innerHTML = '';
    const bg = UI.titleBg; if (bg) el.appendChild(bg);
    el.insertAdjacentHTML('beforeend', '<div class="t-logo" style="font-size:24px"><small>새 이야기</small>이름을 정한다</div>');
    if (hasSave) {
      const warn = document.createElement('div'); warn.className = 't-note';
      warn.textContent = '※ 새로 시작하면 자동 저장 슬롯이 새 모험으로 갱신됩니다. 기존 기록을 남기려면 「저장 슬롯」에서 수동 슬롯에 먼저 저장해 주세요.';
      el.appendChild(warn);
    }
    const f = document.createElement('div'); f.className = 't-field';
    f.innerHTML = '<label>이름 (한글 1~6자)</label><input id="t-name" maxlength="6" value="아린" autocomplete="off"><label>모습</label>';
    const gd = document.createElement('div'); gd.className = 't-gender';
    let gender = 'boy';
    const mk = (gid, lab) => {
      const b = document.createElement('button'); b.dataset.g = gid;
      const cv = document.createElement('canvas'); cv.width = 24; cv.height = 32;
      const sh = G.sprites.sheet(G.story && G.story.heroLook ? G.story.heroLook({ gender: gid, flags: {} }) : { gender: gid });
      const img = sh.get('idle', 'down', 0); cv.getContext('2d').drawImage(img, 0, 0);
      b.appendChild(cv); b.insertAdjacentHTML('beforeend', '<span>' + lab + '</span>');
      b.addEventListener('click', () => { gender = gid; [...gd.children].forEach((x) => x.classList.toggle('on', x.dataset.g === gid)); sfx('select'); });
      gd.appendChild(b);
    };
    mk('boy', '소년'); mk('girl', '소녀');
    gd.firstChild.classList.add('on');
    f.appendChild(gd);
    // 난이도 (나중에 설정에서 바꿀 수 있다)
    let diff = 1;
    f.insertAdjacentHTML('beforeend', '<label>난이도 <small style="color:var(--muted)">— 설정에서 언제든 바꿀 수 있다</small></label>');
    const dd = document.createElement('div'); dd.className = 't-diff';
    const dn = document.createElement('div'); dn.className = 't-diffnote';
    for (const D2 of G.prog.DIFF) {
      const b = document.createElement('button'); b.dataset.d = D2.id; b.textContent = D2.name;
      b.addEventListener('click', () => { diff = D2.id; [...dd.children].forEach((x) => x.classList.toggle('on', +x.dataset.d === diff)); dn.textContent = D2.desc; sfx('select'); });
      dd.appendChild(b);
    }
    dd.children[1].classList.add('on'); dn.textContent = G.prog.DIFF[1].desc;
    f.appendChild(dd); f.appendChild(dn);
    el.appendChild(f);
    const m = document.createElement('div'); m.className = 't-menu';
    const go = document.createElement('button'); go.className = 't-btn pri'; go.textContent = '시작한다';
    go.addEventListener('click', () => {
      let name = ($('t-name').value || '').trim().replace(/[^가-힣a-zA-Z0-9]/g, '').slice(0, 6);
      if (!name) name = gender === 'girl' ? '아린' : '아린';
      if (G.audio) G.audio.unlock();
      hideTitle();
      G.game.newGame(name, gender, diff);
    });
    const back = document.createElement('button'); back.className = 't-btn'; back.textContent = '돌아가기'; back.addEventListener('click', () => title());
    m.appendChild(go); m.appendChild(back);
    el.appendChild(m);
    UI.titleSel = { btns: [go, back], sel: 0 };
    hlTitle();
  }
  function controlRows() {
    const isMod = !G.input || G.input.preset !== 'classic';
    return [
      ['WASD · 방향키', '이동 (방향키 조준 모드면 방향키 = 겨눠 공격)'],
      ['마우스', isMod ? '겨누기 (360°) · 좌클릭 공격 · 우클릭 스킬 1 · Shift+우클릭/사이드 스킬 2 · 휠 무기 순환 · 가운데 도구' : '겨누기 (360°) · 좌클릭 공격 · 우클릭 스킬 1 · Shift+우클릭/사이드 스킬 2 · 휠/가운데 무기 순환'],
      [kLbl('attack', 'J') + ' · 좌클릭', '든 무기로 공격 (검: 길게 모으면 회전 베기 / 활: 조준 후 발사 / 마법: 주문)'],
      [kLbl('interact', 'F'), '상호작용 · 대화 · 들기 (공격과 분리되어 실수 베기 방지)'],
      [kLbl('dodge', 'Space') + (isMod ? ' · Shift' : ''), '구르기 · 대쉬 (적 공격 직전 구르기 = 완벽 회피)'],
      [kLbl('magic', 'Q') + ' / ' + kLbl('skill2', 'E'), '든 무기의 스킬 1 · 스킬 2 (메뉴 열림 중엔 탭 넘기기)'],
      [kLbl('special', 'R'), '든 무기의 필살기 (게이지 가득)'],
      [isMod ? (kLbl('wep1', '1') + '/' + kLbl('wep2', '2') + '/' + kLbl('wep3', '3') + ' · ' + kLbl('bow', 'Tab')) : kLbl('bow', 'K'), isMod ? '무기 즉시 전환(검/활/마법) · 무기 순환' : '무기 순환 (검 → 활 → 마법)'],
      [kLbl('tool', 'C') + (isMod ? (' / ' + kLbl('toolNext', 'V')) : ''), isMod ? '도구 사용 · 도구 순환' : '도구 사용 (폭탄 · 갈고리 · 등불 …)'],
      ...(isMod ? [[kLbl('quick1', '4') + ' / ' + kLbl('quick2', '5'), '빠른 소비 (HP 회복 우선 / MP 물약·전술 소모품 우선)']] : []),
      [kLbl('menu', 'Esc') + (isMod ? ' · I · B' : ' · Tab'), '비전 수첩 · 메뉴'],
      [kLbl('map', 'M'), '지도'],
    ];
  }
  function keysHelp(el) {
    el.innerHTML = '';
    const bg = UI.titleBg; if (bg) el.appendChild(bg);
    el.insertAdjacentHTML('beforeend', '<div class="t-logo" style="font-size:24px"><small>조작</small>이렇게 움직인다</div>');
    const k = document.createElement('div'); k.className = 'keys card'; k.style.maxWidth = '420px';
    k.innerHTML = controlRows().map(([a, b]) => '<kbd>' + esc(a) + '</kbd><span>' + esc(b) + '</span>').join('');
    el.appendChild(k);
    const m = document.createElement('div'); m.className = 't-menu';
    const back = document.createElement('button'); back.className = 't-btn pri'; back.textContent = '돌아가기'; back.addEventListener('click', () => title());
    m.appendChild(back); el.appendChild(m);
    UI.titleSel = { btns: [back], sel: 0 }; hlTitle();
  }

  /* ───────── 쓰러짐 ───────── */
  function gameOver(o) {
    o = o || {};
    return openModal({ title: '쓰러졌다', menuCloses: false, render: (body) => {
      note(body, markup('빛이 몸을 감싼다. 이리스 대륙에서는 싸움에 져도 죽지 않는다.') + '<br>' + markup('다만 쓰러지면 [r]이번 위계에서 쌓은 빛의 겹이 모두 흩어진다[/]. 위계는 그대로 남는다.')
        + (o.lv != null ? '<br>' + markup('위계 ' + o.lv + ' · 잃은 빛의 겹 [r]' + (o.lost || 0) + '[/]') : ''));
      body.appendChild(row({ name: '[y]일어난다[/]', desc: '가까운 이정표 · 열린 마을(던전이면 입구)에서 하트 3칸으로', onClick: () => { closeModal('retry'); } }));
      body.appendChild(row({ name: '타이틀로', onClick: () => { closeModal('title'); } }));
    } });
  }

  Object.assign(UI, { toast, banner, say, closeDialog, choose, pickChoice: pick, markup, openModal, closeModal, refresh, menu, shop, forge, waystoneMenu, openSlotsModal, exportSaveFile, update, blocking, paused, bindTap, title, titleUpdate, titleDraw, hideTitle, gameOver, tapped, row, sec, note, itemIcon, useItem });
  G.ui = UI;
})();
