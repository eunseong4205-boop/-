/* 던전 구조 개편 및 기믹·보상 확장:
   - 보스 처치 안전 보장(화상·독·출혈·함정 등 어떤 수단으로 죽어도 보상·유물·포탈·플래그 보장)
   - 문/계단 앞 2칸(doorPad) 안전 배치 헬퍼(safeSpot)로 끼임 원천 차단
   - 휴식 모닥불(RestCamp): HP/MP/기력 전회복 + 모닥불의 온기 버프 + 체크포인트 저장
   - 제어 레버(DunLever): 연결된 함정(DartTrap/Spikes) 영구 해제 + 보너스 상자/지름길 개방
   - 벽면 화살/독침 함정(DartTrap): 0.45초 예고 점멸 후 발사(구르기 회피·방패 막기·솜씨 해제 가능)
   - 정예 수호자(EliteGuard): 측면/별관 방 황금·진홍 오라 정예 몬스터 → 격파 시 스킬 각성석(skill_shard) 확정
   - 숨겨진 유랑 유물상 마르코: 던전 1곳 이상 클리어 시 그린 마을 광장 외곽 등장, 전술 소모품/각성석/유물 판매 */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, TL = G.tiles, E = G.ent, PR = G.props, X = G.gfx;
  const T = TL.T, TS = TL.TS;
  const W = () => G.world;
  const S = () => G.state;
  const C = () => G.combat;
  const sfx = (k) => G.audio && G.audio.sfx(k);

  const STORY_DUNS = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd11'];
  const HL_DUNS = ['hl_green', 'hl_red', 'hl_blue', 'hl_amber', 'hl_yellow', 'hl_purple', 'hl_mist', 'hl_white', 'hl_gray', 'hl_black'];
  const ALL_DUNS = STORY_DUNS.concat(HL_DUNS);
  const BOSS_RELIC = {
    d1: 'rl_d1', d2: 'rl_d2', d3: 'rl_d3', d4: 'rl_d4', d5: 'rl_d5',
    d6: 'rl_d6', d7: 'rl_d7', d8: 'rl_d8', d9: 'rl_d9', d11: 'rl_d11',
  };
  const ELITE_TYPES = {
    d1: ['plant', 'bigslime'], d2: ['golem', 'bat'], d3: ['octo', 'crab'],
    d4: ['scorp', 'skel'], d5: ['wraith', 'eye'], d6: ['wisp', 'shade'],
    d7: ['icewisp', 'skel'], d8: ['cgolem', 'golem'], d9: ['knight', 'assassin'], d11: ['drone', 'turret'],
    hl_green: ['plant', 'boar'], hl_red: ['golem', 'bomber'], hl_blue: ['crab', 'octo'],
    hl_amber: ['wisp', 'wolf'], hl_yellow: ['scorp', 'bandit'], hl_purple: ['wraith', 'mage'],
    hl_mist: ['ghost', 'spider'], hl_white: ['icewisp', 'wolf'], hl_gray: ['cgolem', 'drone'], hl_black: ['assassin', 'hollow'],
  };

  /* ── 안전 좌표 탐색(문·계단·벽·사물 회피) ── */
  function isNearDoor(m, tx, ty) {
    if (m.doorways) {
      for (const dw of m.doorways) {
        if (!dw.cells) continue;
        for (const [dx, dy] of dw.cells) {
          if (Math.abs(dx - tx) <= 2 && Math.abs(dy - ty) <= 2) return true;
        }
      }
    }
    if (m.stairLinks) {
      for (const sl of m.stairLinks) {
        if (sl.pa && Math.abs(sl.pa[0] - tx) <= 2 && Math.abs(sl.pa[1] - ty) <= 2) return true;
        if (sl.pb && Math.abs(sl.pb[0] - tx) <= 2 && Math.abs(sl.pb[1] - ty) <= 2) return true;
      }
    }
    return false;
  }
  function isClearTile(m, tx, ty, Wd) {
    if (!m.inb(tx, ty)) return false;
    if (m.blocked(tx, ty)) return false;
    if (m.O && m.O(tx, ty)) return false;
    const t = m.T(tx, ty);
    if (t === T.PIT || t === T.WATER || t === T.DEEP || t === T.LAVA || t === T.SPIKE) return false;
    if (isNearDoor(m, tx, ty)) return false;
    if (Wd && Wd.ents) {
      const px = tx * TS + 8, py = ty * TS + 12;
      for (const e of Wd.ents) {
        if (e.dead || e.hidden || !e.solid) continue;
        if (Math.hypot(e.x - px, e.y - py) < 18) return false;
      }
    }
    return true;
  }
  function safeSpot(m, room, prefDx, prefDy, Wd) {
    if (!room) return null;
    const rw = m.RW || 20, rh = m.RH || 14;
    const cx = room.x0 + Math.max(2, Math.min(rw - 3, prefDx));
    const cy = room.y0 + Math.max(2, Math.min(rh - 3, prefDy));
    if (isClearTile(m, cx, cy, Wd)) return [cx, cy];
    for (let rad = 1; rad <= 6; rad++) {
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
          const tx = cx + dx, ty = cy + dy;
          if (tx <= room.x0 + 1 || tx >= room.x0 + rw - 2 || ty <= room.y0 + 1 || ty >= room.y0 + rh - 2) continue;
          if (isClearTile(m, tx, ty, Wd)) return [tx, ty];
        }
      }
    }
    return null;
  }

  /* ── 기믹 1: 던전 휴식 모닥불 (RestCamp) ── */
  class RestCamp extends E.Ent {
    constructor(o) {
      super(Object.assign({ kind: 'restcamp', solid: true, bw: 12, bh: 8, interactDist: 26, prompt: '쉬기 (회복·저장)' }, o));
      this.did = o.did || '';
      this.used = false;
      this.glowR = 54;
      this.glowY = 6;
      this.lit = true;
    }
    update(dt) {
      this.t += dt;
      if (Math.random() < dt * 7 && G.fx) {
        G.fx.part({
          x: this.x + (Math.random() - 0.5) * 6,
          y: this.y - 6,
          z: 0,
          vx: (Math.random() - 0.5) * 14,
          vz: 24 + Math.random() * 20,
          g: -8,
          life: 0.45 + Math.random() * 0.25,
          col: Math.random() < 0.5 ? '#ffb84a' : '#ff7a3a',
          size: 1,
          glow: true,
        });
      }
    }
    interact(p) {
      const s = S(), d = G.st.derive(s);
      s.hp = d.hpMax;
      s.mp = d.mpMax;
      if (p) p.stamina = d.stamMax;
      s.flags.revived = false;
      const wc = (G.dungeonDiff && G.dungeonDiff.campWarmConfig) ? G.dungeonDiff.campWarmConfig() : { atk: 1.1, def: 0.92, dur: 180, label: '3분간 공격 +10% · 피해 -8%' };
      s.buffs = (s.buffs || []).filter((b) => b.tag !== 'camp_warm');
      s.buffs.push({ tag: 'camp_warm', atk: wc.atk, def: wc.def, until: s.t + wc.dur, col: '#ffae5a' });
      const m = W().map;
      if (m && m.id) s.respawn = { map: m.id, tx: Math.floor(this.x / TS), ty: Math.floor(this.y / TS) + 1 };
      G.st.save(s, false);
      sfx('heal');
      if (G.fx) {
        G.fx.ring(this.x, this.y - 6, '#ffd27a', 34, 0.55, 2);
        G.fx.glow(this.x, this.y - 8, '#ffae5a', 26, 40);
        G.fx.float(p.x, p.y - 26, '완전 회복!', '#8ae8a0', { big: true, life: 0.9 });
      }
      if (G.ui) G.ui.toast('모닥불 곁에서 숨을 골랐다 — HP·MP·기력 전회복 · ' + wc.label, 'good');
      this.used = true;
    }
    drawShadow(g, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath(); g.ellipse(x, y - 1, 9, 4, 0, 0, Math.PI * 2); g.fill();
    }
    draw(g, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      // 돌 테두리
      const stones = [[-7, -2], [-4, 1], [0, 2], [4, 1], [7, -2], [-4, -4], [4, -4]];
      for (const [sx, sy] of stones) {
        g.fillStyle = '#5a5a68'; g.fillRect(x + sx - 2, y + sy - 1, 4, 3);
        g.fillStyle = '#8e8ea0'; g.fillRect(x + sx - 1, y + sy - 1, 2, 1);
      }
      // 장작
      g.fillStyle = '#5a351d'; g.fillRect(x - 5, y - 3, 10, 2);
      g.fillStyle = '#7a4a2a'; g.fillRect(x - 3, y - 5, 6, 2);
      // 흔들리는 불꽃
      const f = Math.sin(this.t * 14) * 1.3;
      g.fillStyle = '#ff6a2a';
      g.beginPath(); g.moveTo(x - 4, y - 3); g.lineTo(x + f, y - 13); g.lineTo(x + 4, y - 3); g.fill();
      g.fillStyle = '#ffbe4a';
      g.beginPath(); g.moveTo(x - 2, y - 3); g.lineTo(x - f * 0.5, y - 10); g.lineTo(x + 2, y - 3); g.fill();
      g.fillStyle = '#fff8c8'; g.fillRect(x - 1, y - 6, 2, 3);
    }
  }

  /* ── 기믹 2: 던전 제어 레버 (DunLever) ── */
  class DunLever extends E.Ent {
    constructor(o) {
      super(Object.assign({ kind: 'dunlever', solid: true, bw: 10, bh: 8, interactDist: 22, prompt: '레버 당기기' }, o));
      this.did = o.did || '';
      this.flagKey = o.flagKey;
      this.room = o.room;
      this.on = !!(this.flagKey && S().flags[this.flagKey]);
    }
    shotHit() { if (!this.on) this.pull(); return true; }
    interact() { this.pull(); }
    pull() {
      if (this.on) { G.ui && G.ui.toast('이미 내려간 레버다', ''); return; }
      this.on = true;
      this.prompt = '';
      if (this.flagKey) S().flags[this.flagKey] = true;
      sfx('switch');
      W().shake(2.5, 0.25);
      // 같은 던전의 연결 함정 해제
      let disarmed = 0;
      for (const e of W().ents) {
        if ((e.kind === 'darttrap' || e.kind === 'spikes') && e.leverFlag === this.flagKey && !e.disabled) {
          e.disabled = true;
          disarmed++;
          if (G.fx) G.fx.sparks(e.x, e.y - 6, 6, '#8ae8a0', 60);
        }
        if (e.kind === 'chest' && e.hidden === this.flagKey && e.hidden) {
          e.hidden = false;
          if (G.fx) { G.fx.ring(e.x, e.y - 4, '#ffe066', 24, 0.45, 2); G.fx.glow(e.x, e.y - 8, '#ffe066', 18, 30); }
        }
      }
      if (G.fx) G.fx.ring(this.x, this.y - 6, '#ffe066', 20, 0.35, 2);
      G.ui && G.ui.toast(disarmed ? '찰칵! 함정 ' + disarmed + '개가 멈췄다 — 숨은 기믹이 열렸다!' : '찰칵! 무거운 쇠창살 소리가 울렸다!', 'gold');
    }
    draw(g, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      g.fillStyle = '#3a3a4a'; g.fillRect(x - 5, y - 5, 10, 5);
      g.fillStyle = '#6a6a7a'; g.fillRect(x - 4, y - 4, 8, 2);
      g.strokeStyle = this.on ? '#7ae08a' : '#d8c8b0'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y - 3);
      g.lineTo(x + (this.on ? 5 : -5), y - 11); g.stroke();
      g.fillStyle = this.on ? '#7ae08a' : '#ff6a5a';
      g.fillRect(x + (this.on ? 4 : -6), y - 13, 3, 3);
    }
  }

  /* ── 기믹 3: 벽면 화살/독침 함정 (DartTrap) ── */
  class DartTrap extends E.Ent {
    constructor(o) {
      super(Object.assign({ kind: 'darttrap', solid: true, bw: 10, bh: 10, interactDist: 22, prompt: '함정 살피기' }, o));
      this.dir = o.dir || 'right';
      this.period = o.period || 2.8;
      this.periodBase = this.period;
      this.phase = o.phase || 0;
      this.leverFlag = o.leverFlag || null;
      this.disabled = !!(this.leverFlag && S().flags[this.leverFlag]);
      this.fireLock = 0;
      this.dmg = o.dmg || 2;
    }
    interact() {
      if (this.disabled) { G.ui && G.ui.toast('멈춰 있는 함정이다', ''); return; }
      const dex = G.st.derive(S()).stats.dex || 0;
      if (dex >= 6) {
        this.disabled = true; this.prompt = '';
        sfx('switch');
        G.fx && G.fx.sparks(this.x, this.y - 6, 8, '#ffe066', 65);
        G.ui && G.ui.toast('[솜씨 ' + dex + '] 손끝 감각으로 함정 용수철을 빼냈다!', 'good');
      } else {
        G.ui && G.ui.toast('날카로운 독침 함정이다. 연결된 레버를 찾거나 솜씨 6 이상이면 직접 해제할 수 있다.', '');
      }
    }
    update(dt, Wd) {
      this.t += dt;
      if (this.disabled) return;
      if (this.fireLock > 0) this.fireLock -= dt;
      const p = Wd.player;
      if (!p || Math.hypot(p.x - this.x, p.y - this.y) > 210) return;
      const k = ((Wd.t + this.phase) % this.period) / this.period;
      if (k > 0.85 && this.fireLock <= 0) {
        this.fireLock = 0.6;
        const vec = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[this.dir] || [1, 0];
        const td = G.st.derive(S()).trapDef || 1;
        C().shoot({
          kind: 'arrow', owner: 'foe', x: this.x + vec[0] * 7, y: this.y - 6 + vec[1] * 7,
          vx: vec[0] * 145, vy: vec[1] * 145,
          dmg: Math.max(1, Math.round(this.dmg * td)),
          blockable: true, blockLv: 1, life: 1.6,
          col: '#9ae86a', trail: '#7ae06a',
        });
        sfx('foeshot');
      }
    }
    draw(g, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy - 6);
      g.fillStyle = '#3a3446'; g.fillRect(x - 5, y - 5, 10, 10);
      g.fillStyle = '#5a5268'; g.fillRect(x - 4, y - 4, 8, 8);
      const k = ((W().t + this.phase) % this.period) / this.period;
      const warn = !this.disabled && k > 0.68 && k <= 0.85;
      g.fillStyle = this.disabled ? '#4a6a58' : warn ? '#ff4a5a' : '#18141e';
      g.fillRect(x - 2, y - 2, 4, 4);
      if (warn) {
        g.strokeStyle = 'rgba(255,90,100,0.55)'; g.lineWidth = 1;
        g.strokeRect(x - 6.5, y - 6.5, 13, 13);
      }
    }
  }

  /* ── 기믹 4: 정예 수호자 오라 강화 ── */
  function spawnElite(m, Wd, did, roomKey, tx, ty, tier) {
    const flagKey = did + ':elite:' + roomKey;
    if (S().flags[flagKey]) return null;
    const pool = ELITE_TYPES[did] || ['slime'];
    const kind = pool[0];
    if (!G.foes || !G.foes.T[kind]) return null;
    const e = G.foes.spawn(kind, tx * TS + 8, ty * TS + 12, { tier: tier + 1, room: roomKey });
    if (!e) return null;
    e.elite = true;
    e.maxHp = e.hp = Math.round(e.maxHp * 1.65);
    e.atk = Math.max(1, Math.round(e.atk * 1.18 * 10) / 10);
    e.exp = Math.round((e.exp || 5) * 2.2);
    e.gold = Math.round((e.gold || 5) * 2.8);
    e.name = '정예 ' + (e.name || '수호자');
    const draw0 = e.drawShadow;
    e.drawShadow = function (g, cx, cy) {
      if (draw0) draw0.call(this, g, cx, cy);
      if (this.dead) return;
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      g.save();
      g.globalAlpha = 0.55 + Math.sin(W().t * 6) * 0.2;
      g.strokeStyle = '#ffbf47'; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(x, y, (this.r || 8) + 4, (this.r || 8) * 0.5 + 2, 0, 0, Math.PI * 2); g.stroke();
      g.restore();
    };
    const die0 = e.onDie;
    e.onDie = function (info) {
      if (this._eliteRewardDone) return;
      this._eliteRewardDone = true;
      if (die0) die0.call(this, info);
      S().flags[flagKey] = true;
      G.st.give(S(), 'skill_shard', 1);
      const bonusGold = Math.round((this.gold || 15) * 1.2);
      C().spawnPickup(this.x, this.y, 'gold', bonusGold);
      if (G.dungeonDiff && G.dungeonDiff.onEliteKill) G.dungeonDiff.onEliteKill(this, did);
      if (G.fx) {
        G.fx.ring(this.x, this.y - 6, '#ffe066', 28, 0.5, 2);
        G.fx.float(this.x, this.y - 24, '스킬 각성석 +1!', '#ffe066', { big: true, life: 1.3 });
      }
      G.ui && G.ui.toast('정예 수호자 격파! [y]스킬 각성석 +1[/]을 손에 넣었다!', 'gold');
    };
    if (G.dungeonDiff && G.dungeonDiff.applyEliteAffix) {
      G.dungeonDiff.applyEliteAffix(e, did);
    }
    return e;
  }

  /* ── 보스 처치 통합 보상 보장 (유물 + 각성석 + 포탈 보장) ── */
  function grantBossRelic(did) {
    const s = S();
    const relic = BOSS_RELIC[did];
    if (relic && G.data.ITEMS[relic] && !s.flags['relic_got:' + did]) {
      s.flags['relic_got:' + did] = true;
      G.st.give(s, relic, 1);
      const nm = G.data.ITEMS[relic].name;
      G.ui && G.ui.toast('던전 고유 유물 획득! [y]' + nm + '[/]', 'gold');
    }
    if (STORY_DUNS.includes(did) && !s.flags['shard_boss:' + did]) {
      s.flags['shard_boss:' + did] = true;
      G.st.give(s, 'skill_shard', 1);
    }
  }
  function hookBossRewards(m, Wd) {
    const did = m && m.dungeon;
    if (!did) return;
    for (const e of Wd.ents) {
      if (!e.boss || e._p2RewardWrapped) continue;
      e._p2RewardWrapped = true;
      const runBossWin = () => {
        if (e._p2BossWinDone) return;
        e._p2BossWinDone = true;
        S().flags[did + ':boss'] = true;
        grantBossRelic(did);
        if (G.dungeonDiff && G.dungeonDiff.onBossKill) G.dungeonDiff.onBossKill(e, did);
        // 숨은 보스 보상 상자 강제 해제
        for (const ent of Wd.ents) {
          if (ent.kind === 'chest' && ent.hidden && (ent.hidden === did + ':boss' || ent.hidden === true) && ent.room === e.room) {
            ent.hidden = false;
            G.fx && G.fx.ring(ent.x, ent.y - 4, '#ffe066', 22, 0.5, 2);
          }
        }
      };
      const oldOnDieFn = e.onDieFn;
      e.onDieFn = function (info) {
        if (oldOnDieFn) oldOnDieFn.call(this, info);
        runBossWin();
      };
      const oldOnDie = e.onDie;
      e.onDie = function (info) {
        if (oldOnDie) oldOnDie.call(this, info);
        runBossWin();
      };
    }
    // 이미 클리어한 던전 재입장 시 누락된 유물 보정 지급
    if (S().flags[did + ':boss'] && BOSS_RELIC[did] && !S().flags['relic_got:' + did] && G.data.ITEMS[BOSS_RELIC[did]]) {
      grantBossRelic(did);
    }
  }

  /* ── 던전 진입 시 기믹 자동 배치(문 앞 2칸 회피) — 본 던전 10곳 + 고원 굴 10곳 ── */
  G.story.enterHooks.push((m) => {
    if (!m || !m.dungeon || m._overhaulDone) return;
    m._overhaulDone = true;
    const Wd = W(), did = m.dungeon, Dn = G.dungeon && G.dungeon.DUN[did];
    if (!Dn || !m.rooms) return;
    const tier = Dn.tier || 0;
    const roomKeys = Object.keys(m.rooms);
    const isHL = HL_DUNS.includes(did);

    // 1) 휴식 모닥불: 입구 다음 방 또는 중간 안전 방 (고원 굴 포함 전 20개 던전)
    const campKey = isHL
      ? (roomKeys.includes('1,2') ? '1,2' : roomKeys.find((k) => !m.rooms[k].R.boss && k !== '1,0'))
      : (roomKeys.find((k) => k === '1,2') || roomKeys.find((k) => k === '1,1') || roomKeys.find((k) => !m.rooms[k].R.boss && k !== '1,0'));
    if (campKey) {
      const sp = safeSpot(m, m.rooms[campKey], isHL ? 14 : 5, isHL ? 10 : 4, Wd);
      if (sp) {
        const rc = new RestCamp({ did, x: sp[0] * TS + 8, y: sp[1] * TS + 12 });
        Wd.add(rc);
        m.lights.push({ x: rc.x, y: rc.y - 4, r: 58, warm: 'rgba(255,180,95,0.28)' });
      }
    }

    // 2) 본 던전 10곳 기믹: 레버 + 화살 함정 + 정예 수호자
    if (STORY_DUNS.includes(did)) {
      const sideRooms = roomKeys.filter((k) => k !== campKey && !m.rooms[k].R.boss && k !== '1,3' && k !== '1,0');
      // 화살 함정 + 제어 레버
      if (sideRooms.length >= 1 && did !== 'd1') {
        const trk = sideRooms[0];
        const lFlag = did + ':lever:traps';
        const lsp = safeSpot(m, m.rooms[trk], 15, 4, Wd);
        if (lsp) Wd.add(new DunLever({ did, room: trk, flagKey: lFlag, x: lsp[0] * TS + 8, y: lsp[1] * TS + 12 }));
        const tsp = safeSpot(m, m.rooms[trk], 3, 7, Wd);
        if (tsp) Wd.add(new DartTrap({ dir: 'right', leverFlag: lFlag, dmg: Math.max(2, Math.round(2 + tier * 0.25)), x: tsp[0] * TS + 8, y: tsp[1] * TS + 12, phase: 0.4 }));
        const tsp2 = safeSpot(m, m.rooms[trk], 16, 9, Wd);
        if (tsp2) Wd.add(new DartTrap({ dir: 'left', leverFlag: lFlag, dmg: Math.max(2, Math.round(2 + tier * 0.25)), x: tsp2[0] * TS + 8, y: tsp2[1] * TS + 12, phase: 1.5 }));
      }
      // 정예 수호자(측면 방 또는 별관 x0, x1...)
      const eliteKey = roomKeys.find((k) => /^x\d+$/.test(k)) || sideRooms[sideRooms.length - 1];
      if (eliteKey) {
        const esp = safeSpot(m, m.rooms[eliteKey], 10, 7, Wd);
        if (esp) spawnElite(m, Wd, did, eliteKey, esp[0], esp[1], tier);
      }
    }

    // 3) 고원 굴 10곳 기믹: 제어 레버 + 독침 함정 2기 + 정예 수호자 완비
    if (isHL) {
      const trapRoom = roomKeys.includes('0,1') ? '0,1' : roomKeys.find((k) => k === '1,1');
      if (trapRoom) {
        const lFlag = did + ':lever:traps';
        const lsp = safeSpot(m, m.rooms[trapRoom], 15, 4, Wd);
        if (lsp) Wd.add(new DunLever({ did, room: trapRoom, flagKey: lFlag, x: lsp[0] * TS + 8, y: lsp[1] * TS + 12 }));
        const tsp = safeSpot(m, m.rooms[trapRoom], 3, 7, Wd);
        if (tsp) Wd.add(new DartTrap({ dir: 'right', leverFlag: lFlag, dmg: Math.max(2, Math.round(2 + tier * 0.22)), x: tsp[0] * TS + 8, y: tsp[1] * TS + 12, phase: 0.35 }));
        const tsp2 = safeSpot(m, m.rooms[trapRoom], 16, 9, Wd);
        if (tsp2) Wd.add(new DartTrap({ dir: 'left', leverFlag: lFlag, dmg: Math.max(2, Math.round(2 + tier * 0.22)), x: tsp2[0] * TS + 8, y: tsp2[1] * TS + 12, phase: 1.45 }));
      }
      const eliteRoom = roomKeys.includes('2,1') ? '2,1' : roomKeys.find((k) => k === '1,1');
      if (eliteRoom) {
        const esp = safeSpot(m, m.rooms[eliteRoom], 10, 8, Wd);
        if (esp) spawnElite(m, Wd, did, eliteRoom, esp[0], esp[1], tier);
      }
    }
    hookBossRewards(m, Wd);
  });

  /* ── 숨겨진 던전 유랑 유물상 마르코 ── */
  function clearedDungeonCount() {
    const f = S().flags || {};
    return STORY_DUNS.filter((d) => f[d + ':boss']).length;
  }
  function merchantShopItems() {
    const n = clearedDungeonCount();
    const list = ['tc_smoke', 'tc_dash_tonic', 'tc_oil_fire', 'tc_oil_ice', 'tc_oil_bolt', 'tc_scroll_reveal', 'tc_warhorn', 'tc_caltrops', 'skill_shard'];
    if (n >= 1) list.push('ac_dash_bolt', 'ac_dash_frost');
    if (n >= 2) list.push('ac_dash_mirage', 'ac_dash_gale');
    if (n >= 3) list.push('sb_sw_breaker', 'sb_bw_flare', 'sb_mg_reson');
    // 누락된 보스 유물이 있다면 상점에서도 구매 가능(보정)
    const f = S().flags || {};
    for (const did of STORY_DUNS) {
      if (f[did + ':boss'] && BOSS_RELIC[did] && !S().inv[BOSS_RELIC[did]] && G.data.ITEMS[BOSS_RELIC[did]]) {
        list.push(BOSS_RELIC[did]);
      }
    }
    return list.filter((id) => G.data.ITEMS[id]);
  }
  /* ── 월드 마을 보행 가능·비겹침 좌표 자동 배치 헬퍼 (12 인카운터 + 마르코 공용) ── */
  const usedTiles = new Set();
  function findWalkableInTown(m, reg, offX, offY) {
    const OW = G.ow;
    const tw = OW && OW.towns && OW.towns[reg];
    if (!tw || !m) return null;
    const cx = Math.round(tw.x + tw.w / 2 + (offX || 0));
    const cy = Math.round(tw.y + tw.h / 2 + (offY || 0));
    const okTile = (tx, ty) => {
      if (!m.inb(tx, ty) || m.blocked(tx, ty)) return false;
      if (m.O && m.O(tx, ty)) return false;
      const t = m.T(tx, ty);
      if (t === T.PIT || t === T.WATER || t === T.DEEP || t === T.LAVA || t === T.SPIKE) return false;
      if (OW.regionOf && OW.regionOf(tx, ty) !== reg) return false;
      const key = tx + ',' + ty;
      if (usedTiles.has(key)) return false;
      for (const list of [G.story.people.world || []]) {
        for (const sp of list) {
          if (sp && sp._p2Placed && Math.abs(sp.x - tx) <= 1 && Math.abs(sp.y - ty) <= 1) return false;
        }
      }
      return true;
    };
    if (okTile(cx, cy)) { usedTiles.add(cx + ',' + cy); return [cx, cy]; }
    for (let rad = 1; rad <= 26; rad++) {
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
          const tx = cx + dx, ty = cy + dy;
          if (okTile(tx, ty)) { usedTiles.add(tx + ',' + ty); return [tx, ty]; }
        }
      }
    }
    return null;
  }
  function regWorldPlacement(id, reg, offX, offY) {
    if (!G.ow || !G.ow.hooks) return;
    G.ow.hooks.push((m) => {
      const sp = (G.story.people.world || []).find((x) => x.id === id);
      if (!sp) return;
      const pos = findWalkableInTown(m, reg, offX, offY);
      if (pos) {
        sp.x = pos[0]; sp.y = pos[1];
        sp.at = () => [pos[0], pos[1]];
        sp._p2Placed = true;
        sp._p2Reg = reg;
      }
    });
  }
  // 그린 마을 광장 근처에 보스 1곳 이상 클리어 시 등장
  if (G.story.person) {
    G.story.person('world', {
      id: 'marco_relic',
      name: '유랑 유물상 마르코',
      folk: 'merchant',
      x: 99, y: 182,
      when: () => clearedDungeonCount() >= 1,
      if: () => clearedDungeonCount() >= 1,
      look: { hair: 'slick', hc: '#3a2a4a', top: 'coat', tc: '#5a2a6a', trim: '#ffd86a', bottom: 'pants', bc: '#1e1a28', cape: '#3a1a4a', acc: ['scarf'], scarfC: '#ffd86a' },
      talk: async (c) => {
        const s = S(), n = clearedDungeonCount();
        const disc = s.flags.marco_discount ? 0.85 : 1;
        await c.say('marco_relic', n >= 4
          ? '오호, 벌써 던전 주인을 ' + n + '명이나 꺾었군! 내 보따리 밑바닥까지 열어 주지.'
          : '던전 냄새를 풍기는군. 주인을 쓰러뜨릴 때마다 내 장사가 풀리지 — 볼 텐가?', { face: 'smirk' });
        const opts = [
          { t: '유물 보따리를 본다' + (s.flags.marco_discount ? ' (단골 15% 할인)' : '') },
          { t: '안목 흥정을 건다', check: { stat: 'dex', req: 10 }, if: !s.flags.marco_discount, sub: '성공 시 전 품목 영구 15% 할인' },
          { t: '던전 기믹 조언을 듣는다' },
          { t: '그만둔다' },
        ];
        const k = await c.choice('마르코의 비밀 보따리', opts, { who: 'marco_relic' });
        if (k === 0) {
          G.data.SHOPS.marco_relic = { name: '마르코의 유랑 보따리', items: merchantShopItems(), discount: disc };
          await G.ui.shop('marco_relic');
        } else if (k === 1) {
          const ok = (G.st.derive(s).stats.dex || 0) >= 10;
          if (ok) {
            s.flags.marco_discount = true;
            c.sfx('good');
            await c.say('marco_relic', '허, 감정 눈이 매섭네! 좋다, 내 물건엔 앞으로 15%를 깎아 주지.', { face: 'smile' });
            G.ui.toast('마르코의 유랑 보따리 영구 15% 할인 해금!', 'gold');
          } else {
            await c.say('marco_relic', '아직 흥정하기엔 손이 덜 익었군. 솜씨를 더 키워 오라고.', { face: 'normal' });
          }
        } else if (k === 2) {
          await c.say('marco_relic', '모닥불은 쉴 때마다 체력과 마력을 다 채워 주고, 레버를 당기면 벽면 독침이 멎어. 측면 방의 금빛 정예는 「스킬 각성석」을 떨구니까 놓치지 마.', { face: 'smile' });
        }
      },
    });
  }

  regWorldPlacement('marco_relic', 'green', -6, 4);
  G.dungeonOverhaul = { RestCamp, DunLever, DartTrap, spawnElite, safeSpot, clearedDungeonCount, BOSS_RELIC, STORY_DUNS, HL_DUNS, ALL_DUNS, ELITE_TYPES, hookBossRewards, findWalkableInTown, regWorldPlacement };
})();

