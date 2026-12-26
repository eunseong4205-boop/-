/* 지도 (메뉴 · M): 대륙 지도와 던전 지도
   대륙: 열린 지역만 밝게, 마을 이름 · 불 켜진 이정표 · 지금 자리 · 추적 목표(메인/서브/분기) · 활성 의뢰 핀 · 점선 안내선 · 툴팁.
   던전: 들어가 본 방(지도를 얻으면 전부) · 지금 방 · 나침반이 있으면 보스 방과 남은 상자 · 추적 목표 출구/위치 표시. */
(function () {
  'use strict';
  const G = globalThis.G;
  const ST = G.story, OW = G.ow, TS = G.tiles.TS;
  const S = () => G.state;
  const CAT_META = {
    main: { label: '메인', col: '#ffd85a' },
    sub: { label: '서브', col: '#78e4a8' },
    branch: { label: '분기', col: '#d89aff' },
  };
  let fogCache = null, fogKey = '';

  function metaOf(cat) {
    return CAT_META[cat] || CAT_META.main;
  }

  function resolveTrackedGoal(curMapId) {
    let g = null;
    if (ST.trackedGoal) {
      try { g = ST.trackedGoal(curMapId); } catch (_) { g = null; }
    }
    if (!g && ST.goalOn) {
      try { g = ST.goalOn(curMapId); } catch (_) { g = null; }
    }
    if (!g && ST.goal) {
      try { g = ST.goal(); } catch (_) { g = null; }
    }
    if (!g) return null;
    const cat = g.cat || 'main';
    const meta = metaOf(cat);
    const ch = (ST.chapter && ST.chapter((S() && S().ch) || 'c1')) || null;
    return Object.assign({}, g, {
      cat,
      catLabel: meta.label,
      col: g.col || meta.col,
      title: g.title || (cat === 'main' && ch && ch.title ? (ch.no ? ch.no + ' ' : '') + ch.title : meta.label),
      text: g.text || (ST.goalText ? ST.goalText() : ''),
    });
  }

  function collectActivePins(s, curMapId) {
    const tracked = resolveTrackedGoal(curMapId);
    const others = [];
    const seen = new Set();
    if (tracked && tracked.id) seen.add(tracked.cat + ':' + tracked.id);

    // 1) 추적 중이 메인이 아니면 메인 목표도 보조 핀으로 표시
    if (!tracked || tracked.cat !== 'main') {
      const mg = ST.goalOn ? ST.goalOn(curMapId) : (ST.goal && ST.goal());
      if (mg && mg.map === curMapId && Number.isFinite(mg.x) && Number.isFinite(mg.y)) {
        const ch = (ST.chapter && ST.chapter((s && s.ch) || 'c1')) || null;
        others.push({
          cat: 'main',
          catLabel: CAT_META.main.label,
          id: 'main',
          title: (ch && ch.title) ? (ch.no ? ch.no + ' ' : '') + ch.title : '여명의 여정',
          text: mg.text || '',
          map: curMapId,
          x: mg.x,
          y: mg.y,
          col: CAT_META.main.col,
          via: !!mg.via,
        });
        seen.add('main:main');
      }
    }

    // 2) 진행 중인 다른 분기 의뢰 핀
    if (G.branchQuests && typeof G.branchQuests.listStarted === 'function' && typeof G.branchQuests.getTarget === 'function') {
      let started = [];
      try { started = G.branchQuests.listStarted(s) || []; } catch (_) { started = []; }
      for (const bq of started) {
        if (!bq || bq.status !== 'on') continue;
        const key = 'branch:' + bq.id;
        if (seen.has(key)) continue;
        const raw = G.branchQuests.getTarget(s, bq.id);
        if (!raw) continue;
        const proj = ST.projectGoal ? ST.projectGoal(raw, curMapId) : raw;
        if (proj && proj.map === curMapId && Number.isFinite(proj.x) && Number.isFinite(proj.y)) {
          others.push(Object.assign({}, proj, {
            cat: 'branch',
            catLabel: CAT_META.branch.label,
            col: CAT_META.branch.col,
            title: proj.title || bq.title,
            text: proj.text || bq.stepText || '',
          }));
          seen.add(key);
        }
      }
    }

    // 3) 진행 중인 다른 서브 의뢰 핀
    const qDict = (G.data && G.data.QUESTS) || {};
    const bqMap = (G.branchQuests && G.branchQuests.QUEST_MAP) || {};
    if (s && s.quests && typeof ST.subQuestTarget === 'function') {
      for (const [qid, st] of Object.entries(s.quests)) {
        if (!st || st.st !== 'on' || qid === 'main' || bqMap[qid]) continue;
        const key = 'sub:' + qid;
        if (seen.has(key)) continue;
        const qDef = qDict[qid];
        if (!qDef) continue;
        const tgt = ST.subQuestTarget(s, qid);
        if (!tgt) continue;
        const desc = typeof qDef.desc === 'function' ? (() => { try { return qDef.desc(s) || ''; } catch (_) { return ''; } })() : (qDef.desc || '');
        const raw = {
          cat: 'sub',
          id: qid,
          title: qDef.name || qid,
          text: desc || qDef.who || '서브 의뢰 진행 중',
          map: tgt.map || 'world',
          x: tgt.x,
          y: tgt.y,
          col: CAT_META.sub.col,
        };
        const proj = ST.projectGoal ? ST.projectGoal(raw, curMapId) : raw;
        if (proj && proj.map === curMapId && Number.isFinite(proj.x) && Number.isFinite(proj.y)) {
          others.push(Object.assign({}, proj, { catLabel: CAT_META.sub.label }));
          seen.add(key);
        }
      }
    }

    return { tracked, others };
  }

  function hexToRgba(hex, a) {
    if (!hex || hex[0] !== '#') return 'rgba(255,216,90,' + a + ')';
    const h = hex.length === 4 ? hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3] : hex.slice(1, 7);
    const n = parseInt(h, 16);
    if (!Number.isFinite(n)) return 'rgba(255,216,90,' + a + ')';
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function drawPulsingBeacon(g, x, y, col, phase, isPrimary) {
    const pulse = (Math.sin(phase * 3.8) + 1) * 0.5;
    const baseR = isPrimary ? 7 : 5;
    if (isPrimary) {
      g.save();
      g.strokeStyle = hexToRgba(col, 0.25 + (1 - pulse) * 0.6);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, baseR + 2 + pulse * 9, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = hexToRgba(col, 0.16 + pulse * 0.14);
      g.beginPath();
      g.arc(x, y, baseR + 2, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = col;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, baseR, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x, y, 2.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = col;
      g.fillRect(x - 1, y - 1, 2, 2);
      g.restore();
    } else {
      g.save();
      g.fillStyle = 'rgba(10,8,20,0.82)';
      g.beginPath();
      g.moveTo(x, y - baseR - 1);
      g.lineTo(x + baseR + 1, y);
      g.lineTo(x, y + baseR + 1);
      g.lineTo(x - baseR - 1, y);
      g.closePath();
      g.fill();

      g.fillStyle = hexToRgba(col, 0.72 + pulse * 0.25);
      g.beginPath();
      g.moveTo(x, y - baseR + 0.5);
      g.lineTo(x + baseR - 0.5, y);
      g.lineTo(x, y + baseR - 0.5);
      g.lineTo(x - baseR + 0.5, y);
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  function drawGuideLine(g, x1, y1, x2, y2, col, phase) {
    if (Math.hypot(x2 - x1, y2 - y1) < 10) return;
    g.save();
    g.strokeStyle = 'rgba(10,8,20,0.65)';
    g.lineWidth = 3.5;
    g.setLineDash([6, 5]);
    g.lineDashOffset = -phase * 18;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();

    g.strokeStyle = hexToRgba(col, 0.9);
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
    g.setLineDash([]);
    g.restore();
  }

  function worldBaseCanvas(SC) {
    const m = G.build.get('world');
    if (!m.miniImg) G.hud.buildMini(m);
    const s = S();
    const open = ['green', 'red', 'blue', 'yellow', 'purple', 'rainbow', 'white', 'gray', 'black', 'colorful'].filter((n) => ST.regionOpen(n));
    const key = open.join(',');
    const W = m.w, H = m.h;
    const c = G.gfx.canvas(W * SC, H * SC), g = G.gfx.ctx(c);
    g.imageSmoothingEnabled = false;
    g.drawImage(m.miniImg, 0, 0, W * SC, H * SC);
    // 안개: 닫힌 지역
    if (fogKey !== key || !fogCache) {
      fogCache = G.gfx.canvas(W, H); const fg = G.gfx.ctx(fogCache); const img = fg.createImageData(W, H), d = img.data;
      for (let i = 0; i < W * H; i++) { const n = OW.regName[i]; if (!open.includes(n)) { d[i * 4] = 8; d[i * 4 + 1] = 6; d[i * 4 + 2] = 16; d[i * 4 + 3] = 205; } }
      fg.putImageData(img, 0, 0); fogKey = key;
    }
    g.drawImage(fogCache, 0, 0, W * SC, H * SC);
    // 마을 이름
    g.font = "12px 'Galmuri11', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [n, t] of Object.entries(OW.towns)) {
      if (!open.includes(n)) continue;
      const x = (t.x + t.w / 2) * SC, y = (t.y + t.h / 2) * SC;
      g.fillStyle = 'rgba(10,8,20,0.75)'; const tw = g.measureText(OW.SHORT[n]).width + 10; g.fillRect(x - tw / 2, y - 9, tw, 18);
      g.fillStyle = '#f6e6b0'; g.fillText(OW.SHORT[n], x, y + 1);
    }
    // 이정표
    for (const w of Object.values(s.waystones || {})) {
      if (w.map !== 'world') continue;
      const x = (w.x / TS) * SC, y = (w.y / TS) * SC;
      g.fillStyle = '#0a1830'; g.fillRect(x - 4, y - 4, 8, 8); g.fillStyle = '#8ad8ff'; g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 3, y); g.lineTo(x, y + 4); g.lineTo(x - 3, y); g.closePath(); g.fill();
    }
    if (ST.mapExtras) { try { ST.mapExtras(c, SC); } catch (_) { /* 무시 */ } }
    return c;
  }

  function worldCanvas(phase, pins, baseOut) {
    const SC = 2;
    const base = baseOut || worldBaseCanvas(SC);
    const c = G.gfx.canvas(base.width, base.height), g = G.gfx.ctx(c);
    const hitTargets = [];
    drawWorldFrame(g, base, SC, phase || 0, pins, hitTargets);
    c._hitTargets = hitTargets;
    return c;
  }

  function drawWorldFrame(g, base, SC, phase, pins, hitTargets) {
    g.drawImage(base, 0, 0);
    const s = S();
    const cm = G.world.map, p = G.world.player;
    let ppos = null;
    if (cm && cm.overworld && p) ppos = [p.x / TS, p.y / TS];
    else if (s.lastWorld && Number.isFinite(s.lastWorld.x) && Number.isFinite(s.lastWorld.y)) ppos = [s.lastWorld.x, s.lastWorld.y];
    const px = ppos ? ppos[0] * SC : null;
    const py = ppos ? ppos[1] * SC : null;

    const tracked = pins && pins.tracked;
    const others = (pins && pins.others) || [];

    // 이정표 호버 히트 영역
    for (const w of Object.values(s.waystones || {})) {
      if (w.map !== 'world') continue;
      hitTargets.push({
        x: (w.x / TS) * SC,
        y: (w.y / TS) * SC,
        r: 9,
        catLabel: '이정표',
        col: '#8ad8ff',
        title: w.name || '빛의 이정표',
        text: '활성화된 빠른 이동 거점',
        primary: false,
      });
    }

    // 다른 활성 의뢰 위치 (보조 마커)
    for (const o of others) {
      const ox = o.x * SC + SC / 2, oy = o.y * SC + SC / 2;
      drawPulsingBeacon(g, ox, oy, o.col, phase, false);
      hitTargets.push({
        x: ox,
        y: oy,
        r: 10,
        catLabel: o.catLabel,
        col: o.col,
        title: o.title,
        text: o.text,
        primary: false,
      });
    }

    // 플레이어 → 추적 목표 점선 안내선 + 맥동 비콘
    if (tracked && tracked.map === 'world' && Number.isFinite(tracked.x) && Number.isFinite(tracked.y)) {
      const gx = tracked.x * SC + SC / 2, gy = tracked.y * SC + SC / 2;
      if (px != null && py != null) drawGuideLine(g, px, py, gx, gy, tracked.col, phase);
      drawPulsingBeacon(g, gx, gy, tracked.col, phase, true);
      hitTargets.push({
        x: gx,
        y: gy,
        r: 14,
        catLabel: tracked.catLabel,
        col: tracked.col,
        title: tracked.title,
        text: tracked.text,
        primary: true,
      });
    }

    // 지금 자리
    if (px != null && py != null) {
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(px, py, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff3a5a';
      g.beginPath(); g.arc(px, py, 3.5, 0, Math.PI * 2); g.fill();
    }
  }

  function dungeonTileToCanvas(m, tx, ty, X0, pad, cw, ch, RW, RH) {
    const keys = Object.keys(m.rooms);
    const rgx = Math.floor(tx / RW), rgy = Math.floor(ty / RH);
    const hit = keys.find((k) => m.rooms[k].gx === rgx && m.rooms[k].gy === rgy);
    if (!hit) return null;
    const lx = ((tx % RW) + RW) % RW;
    const ly = ((ty % RH) + RH) % RH;
    return [
      X0 + rgx * cw + 4 + (lx / RW) * (cw - 8),
      pad + rgy * ch + 4 + (ly / RH) * (ch - 8),
    ];
  }

  function dungeonBaseCanvas(m) {
    const s = S(), did = m.dungeon, RW = m.RW || G.dungeon.RW, RH = m.RH || G.dungeon.RH;
    const keys = Object.keys(m.rooms);
    const RP = (k) => [m.rooms[k].gx, m.rooms[k].gy];
    const gx = Math.max(...keys.map((k) => RP(k)[0])) + 1, gy = Math.max(...keys.map((k) => RP(k)[1])) + 1;
    const cw = 64, ch = 46, pad = 10, lab = m.rooms[keys[0]].floor != null ? 56 : 0;
    const c = G.gfx.canvas(gx * cw + pad * 2 + lab, gy * ch + pad * 2), g = G.gfx.ctx(c);
    const hasMap = !!s.flags['dmap:' + did], hasComp = !!s.flags['dcomp:' + did];
    const p = G.world.player;
    const pgx = p ? Math.floor(p.x / TS / RW) : -1, pgy = p ? Math.floor(p.y / TS / RH) : -1;
    const cur = keys.find((k) => RP(k)[0] === pgx && RP(k)[1] === pgy) || '';
    const X0 = pad + lab;
    // 층 이름 (왼쪽)
    if (lab) { g.font = "11px 'Galmuri11', sans-serif"; g.textAlign = 'left'; const rows = {}; for (const k of keys) { const fl = m.rooms[k].floor; if (fl && (s.flags['room:' + did + ':' + k] || hasMap)) rows[RP(k)[1]] = fl; } for (const [ry, fl] of Object.entries(rows)) { g.fillStyle = '#c8b8e8'; g.fillText(fl, 4, pad + ry * ch + ch / 2 + 4); } }
    // 문 · 계단
    const farSt = {}; let stN = 0;
    for (const dw of m.doorways || []) {
      const seenA = s.flags['room:' + did + ':' + dw.a], seenB = s.flags['room:' + did + ':' + dw.b];
      if (!hasMap && !(seenA || seenB)) continue;
      const [ax, ay] = RP(dw.a), [bx, by] = RP(dw.b);
      if (dw.stair && Math.abs(ax - bx) + Math.abs(ay - by) > 1) { stN++; (farSt[dw.a] = farSt[dw.a] || []).push(stN); (farSt[dw.b] = farSt[dw.b] || []).push(stN); continue; }
      g.strokeStyle = dw.stair ? '#b8a0e8' : '#6a6080'; g.lineWidth = dw.stair ? 2 : 3;
      if (dw.stair) g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(X0 + ax * cw + cw / 2, pad + ay * ch + ch / 2); g.lineTo(X0 + bx * cw + cw / 2, pad + by * ch + ch / 2); g.stroke();
      g.setLineDash([]);
    }
    g.lineWidth = 1;
    for (const k of keys) {
      const [rx, ry] = RP(k);
      const seen = s.flags['room:' + did + ':' + k];
      if (!seen && !hasMap) continue;
      const x = X0 + rx * cw + 4, y = pad + ry * ch + 4, w = cw - 8, h = ch - 8;
      g.fillStyle = k === cur ? '#6a5a98' : seen ? '#3a3458' : '#241f36'; g.fillRect(x, y, w, h);
      g.strokeStyle = k === cur ? '#ffe08a' : '#8a80a8'; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      if (s.flags[did + ':' + k + ':clear']) { g.fillStyle = '#6ae07a'; g.fillRect(x + 3, y + 3, 3, 3); }
      if (farSt[k]) { const t = '↕' + farSt[k].join(','); let fs = 9; g.textAlign = 'left'; do { g.font = fs + "px 'Galmuri11', sans-serif"; } while (g.measureText(t).width > w - 12 && --fs > 6); g.fillStyle = '#b8a0e8'; g.fillText(t, x + 9, y + 10); }
      const R = m.rooms[k].R;
      if (hasComp && R.boss) { g.fillStyle = s.flags[did + ':boss'] ? '#6a6080' : '#ff4a6a'; g.font = "12px 'Galmuri11', sans-serif"; g.textAlign = 'center'; g.fillText(s.flags[did + ':boss'] ? '✓' : '☠', x + w / 2, y + h / 2 + 4); }
      if (hasComp) {
        const leftL = (R.props || []).filter((pr) => pr[0] === 'chest' && !s.flags[did + ':chest:' + k + ':' + pr[1] + ',' + pr[2]]);
        leftL.sort((a, b) => (b[3] && b[3].item === 'key_big' ? 1 : 0) - (a[3] && a[3].item === 'key_big' ? 1 : 0));
        leftL.forEach((pr, i) => { const kb = pr[3] && pr[3].item === 'key_big'; if (kb && !(s.bigkeys && s.bigkeys[did])) { g.fillStyle = '#ffe066'; g.fillRect(x + w - 9 - i * 5, y + h - 9, 6, 6); g.fillStyle = '#d83a4a'; g.fillRect(x + w - 8 - i * 5, y + h - 8, 4, 4); } else if (!kb) { g.fillStyle = '#ffd84a'; g.fillRect(x + w - 7 - i * 5, y + h - 7, 4, 4); } });
      }
    }
    c._meta = { X0, pad, cw, ch, RW, RH, cur };
    return c;
  }

  function drawDungeonFrame(g, base, m, phase, pins, hitTargets) {
    g.drawImage(base, 0, 0);
    const { X0, pad, cw, ch, RW, RH } = base._meta;
    const p = G.world.player;
    const pPos = p ? dungeonTileToCanvas(m, p.x / TS, p.y / TS, X0, pad, cw, ch, RW, RH) : null;
    const tracked = pins && pins.tracked;
    const others = (pins && pins.others) || [];

    for (const o of others) {
      if (o.map !== m.id || !Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
      const gp = dungeonTileToCanvas(m, o.x, o.y, X0, pad, cw, ch, RW, RH);
      if (!gp) continue;
      drawPulsingBeacon(g, gp[0], gp[1], o.col, phase, false);
      hitTargets.push({ x: gp[0], y: gp[1], r: 10, catLabel: o.catLabel, col: o.col, title: o.title, text: o.text, primary: false });
    }

    if (tracked && tracked.map === m.id && Number.isFinite(tracked.x) && Number.isFinite(tracked.y)) {
      const gp = dungeonTileToCanvas(m, tracked.x, tracked.y, X0, pad, cw, ch, RW, RH);
      if (gp) {
        if (pPos) drawGuideLine(g, pPos[0], pPos[1], gp[0], gp[1], tracked.col, phase);
        drawPulsingBeacon(g, gp[0], gp[1], tracked.col, phase, true);
        hitTargets.push({
          x: gp[0],
          y: gp[1],
          r: 14,
          catLabel: tracked.catLabel,
          col: tracked.col,
          title: tracked.title,
          text: tracked.via ? '외부 목표 — 출구 방향 (' + (tracked.text || '') + ')' : tracked.text,
          primary: true,
        });
      }
    }

    if (pPos) {
      g.fillStyle = '#fff';
      g.fillRect(pPos[0] - 2.5, pPos[1] - 2.5, 5, 5);
      g.fillStyle = '#ff3a5a';
      g.fillRect(pPos[0] - 1.5, pPos[1] - 1.5, 3, 3);
    }
  }

  function dungeonCanvas(m, phase, pins) {
    const base = dungeonBaseCanvas(m);
    const c = G.gfx.canvas(base.width, base.height), g = G.gfx.ctx(c);
    const hitTargets = [];
    drawDungeonFrame(g, base, m, phase || 0, pins, hitTargets);
    c._hitTargets = hitTargets;
    return c;
  }

  function formatTooltipHtml(hit) {
    const esc = (str) => String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return '<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">'
      + '<span style="font-size:10px;padding:1px 6px;border-radius:9px;background:' + hexToRgba(hit.col, 0.22) + ';border:1px solid ' + hexToRgba(hit.col, 0.72) + ';color:' + hit.col + ';font-weight:700">[' + esc(hit.catLabel) + ']</span>'
      + (hit.primary ? '<span style="font-size:10px;color:#ffd88a">★ 추적 중</span>' : '')
      + '</div>'
      + '<div style="font-size:12px;color:#fff6dc;font-weight:700;margin-bottom:2px">' + esc(hit.title) + '</div>'
      + (hit.text ? '<div style="font-size:11px;color:#c8c0de;line-height:1.45">' + esc(hit.text) + '</div>' : '');
  }

  ST.drawWorldMap = function (body) {
    const s = S(), m = G.world.map;
    const isDun = !!(m && m.dungeon);
    const curMapId = isDun ? m.id : 'world';
    const pins = collectActivePins(s, curMapId);
    const tracked = pins.tracked;

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px;padding:2px 0 6px';

    const title = document.createElement('div');
    title.style.cssText = 'font-size:13px;color:#e8d8a8;letter-spacing:.08em;text-align:center';
    if (isDun) {
      title.textContent = (m.name || '던전') + (m.curFloor ? ' — ' + m.curFloor : '') + (s.flags['dmap:' + m.dungeon] ? ' · 지도 있음' : '') + (s.flags['dcomp:' + m.dungeon] ? ' · 나침반 있음' : '');
    } else {
      title.textContent = '이리스 대륙' + (m && !m.overworld && m.name ? ' — 지금: ' + m.name : '');
    }
    wrap.appendChild(title);

    // 상단 추적 안내 배지
    if (tracked) {
      const topBar = document.createElement('div');
      topBar.style.cssText = 'display:flex;align-items:center;gap:8px;max-width:min(100%, 900px);padding:4px 10px;border-radius:6px;background:rgba(20,16,32,0.85);border:1px solid ' + hexToRgba(tracked.col, 0.55) + ';font-size:12px;color:#f6eee0;line-height:1.4';
      const badge = document.createElement('span');
      badge.style.cssText = 'flex:0 0 auto;padding:1px 6px;border-radius:4px;background:' + hexToRgba(tracked.col, 0.22) + ';color:' + tracked.col + ';font-weight:700;font-size:11px';
      badge.textContent = '[' + tracked.catLabel + ']';
      const msg = document.createElement('span');
      msg.textContent = tracked.title + (tracked.text && tracked.text !== tracked.title ? ' — ' + tracked.text : '');
      topBar.appendChild(badge);
      topBar.appendChild(msg);
      wrap.appendChild(topBar);
    }

    const stage = document.createElement('div');
    stage.style.cssText = 'position:relative;display:flex;justify-content:center;max-width:100%';

    const SC = 2;
    const base = isDun ? dungeonBaseCanvas(m) : worldBaseCanvas(SC);
    const cv = G.gfx.canvas(base.width, base.height), g = G.gfx.ctx(cv);
    let hitTargets = [];
    const render = (phase) => {
      hitTargets = [];
      if (isDun) drawDungeonFrame(g, base, m, phase, pins, hitTargets);
      else drawWorldFrame(g, base, SC, phase, pins, hitTargets);
    };
    render(0);
    cv.style.cssText = 'width:min(100%, ' + (isDun ? cv.width * 2 : 900) + 'px);height:auto;image-rendering:pixelated;border:1px solid #4a4260;border-radius:4px;background:#08060e;cursor:crosshair';
    stage.appendChild(cv);

    // 툴팁 엘리먼트
    const tip = document.createElement('div');
    tip.style.cssText = 'display:none;position:absolute;z-index:5;max-width:260px;padding:7px 10px;border-radius:6px;background:rgba(12,10,22,0.95);border:1px solid #786aa0;box-shadow:0 6px 18px rgba(0,0,0,0.55);pointer-events:none;font-size:11px;line-height:1.45';
    stage.appendChild(tip);
    wrap.appendChild(stage);

    let stickyHit = null;
    const pickHit = (ev) => {
      if (!cv.getBoundingClientRect) return null;
      const rect = cv.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const mx = ((ev.clientX - rect.left) / rect.width) * cv.width;
      const my = ((ev.clientY - rect.top) / rect.height) * cv.height;
      let best = null, bestD = 1e9;
      for (const ht of hitTargets) {
        const d = Math.hypot(mx - ht.x, my - ht.y);
        if (d <= ht.r + 3 && d < bestD) { best = ht; bestD = d; }
      }
      return best;
    };
    const showTip = (hit) => {
      if (!hit || !cv.getBoundingClientRect) { tip.style.display = 'none'; return; }
      const rect = cv.getBoundingClientRect();
      const sRect = stage.getBoundingClientRect ? stage.getBoundingClientRect() : rect;
      const px = (hit.x / cv.width) * rect.width + (rect.left - sRect.left);
      const py = (hit.y / cv.height) * rect.height + (rect.top - sRect.top);
      tip.innerHTML = formatTooltipHtml(hit);
      tip.style.display = 'block';
      const left = Math.max(6, Math.min((sRect.width || rect.width) - 268, px + 14));
      const top = Math.max(6, Math.min((sRect.height || rect.height) - 96, py - 12));
      tip.style.left = Math.round(left) + 'px';
      tip.style.top = Math.round(top) + 'px';
    };
    cv.addEventListener('mousemove', (ev) => {
      const hit = pickHit(ev);
      if (hit) { cv.style.cursor = 'pointer'; showTip(hit); }
      else { cv.style.cursor = 'crosshair'; if (stickyHit) showTip(stickyHit); else tip.style.display = 'none'; }
    });
    cv.addEventListener('mouseleave', () => {
      if (stickyHit) showTip(stickyHit);
      else tip.style.display = 'none';
    });
    cv.addEventListener('click', (ev) => {
      const hit = pickHit(ev);
      if (hit) { stickyHit = hit; showTip(hit); }
      else { stickyHit = null; tip.style.display = 'none'; }
    });

    // 낮은 화면에서 창 높이에 맞춰 지도 전체가 한 번에 보이게
    const fit = () => {
      const h = body.clientHeight; if (!h || !cv.isConnected) return;
      const room = h - title.offsetHeight - 52;
      const ar = cv.width / cv.height;
      if (room > 120 && body.clientWidth / ar > room) { cv.style.width = Math.floor(room * ar) + 'px'; cv.style.maxWidth = '100%'; }
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(fit);
      const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
      const tick = (now) => {
        if (!cv.isConnected) return;
        const phase = ((now || Date.now()) - t0) / 1000;
        render(phase);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    const legend = document.createElement('div');
    legend.style.cssText = 'font-size:11px;color:#a8a0c0;display:flex;gap:12px;flex-wrap:wrap;justify-content:center';
    legend.innerHTML = isDun
      ? '<span><b style="color:#ff3a5a">■</b> 나</span><span><b style="color:#ffd85a">◎</b> 메인</span><span><b style="color:#78e4a8">◎</b> 서브</span><span><b style="color:#d89aff">◎</b> 분기</span><span><b style="color:#6ae07a">■</b> 정리한 방</span><span><b style="color:#ffd84a">■</b> 남은 상자</span><span><b style="color:#d83a4a">■</b> 큰 열쇠</span><span><b style="color:#ff4a6a">☠</b> 주인</span><span><b style="color:#b8a0e8">↕1</b> 연결 계단</span>'
      : '<span><b style="color:#ff3a5a">●</b> 나</span><span><b style="color:#ffd85a">◎</b> 메인</span><span><b style="color:#78e4a8">◎</b> 서브</span><span><b style="color:#d89aff">◎</b> 분기</span><span><b style="color:#8ad8ff">◆</b> 이정표</span><span><b style="color:#e8e0c8">■</b> 찾은 곳</span><span>어두운 곳 — 아직 갈 수 없는 땅</span>';
    wrap.appendChild(legend);

    // 하단 추적 안내 + 다른 활성 의뢰 수 요약
    if (tracked) {
      const gd = document.createElement('div');
      gd.style.cssText = 'font-size:12px;color:' + tracked.col + ';max-width:68ch;text-align:center;line-height:1.55';
      gd.textContent = '[' + tracked.catLabel + '] ' + tracked.title + (tracked.text && tracked.text !== tracked.title ? ' — ' + tracked.text : '')
        + (pins.others.length ? '  ·  지도 위 다른 활성 의뢰 ' + pins.others.length + '건 (마우스 올리기·클릭)' : '');
      wrap.appendChild(gd);
    }
    body.appendChild(wrap);
  };
  // 실내 · 던전에 있을 때도 대륙 지도에 「마지막으로 있던 곳」을 찍는다
  ST.onTick.push(() => { const Wd = G.world, m = Wd.map, p = Wd.player; if (m && m.overworld && p) { const s = S(); s.lastWorld = s.lastWorld || {}; s.lastWorld.x = p.x / TS; s.lastWorld.y = p.y / TS; } });
})();
