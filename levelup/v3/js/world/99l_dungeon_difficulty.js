/* 4단계 난이도별 실제 던전 기믹 · 속성 아픽스 · 악몽 시련 규칙 · 보상 차등 시스템 (G.dungeonDiff)
   · 쉬움(0): 함정 주기 ×1.35 완화 · 입구/중간방 추가 회복 항아리 · 모닥불 온기 강화(+15% 공 / 피해 -15%, 4분) · 보스 예고 여유
   · 보통(1): 표준 수작업 밸런스
   · 어려움(2): 함정 주기 ×0.82 가속 · 정예 속성 아픽스(화염 오라/서리 갑피/신속/흡혈) · 보스 50% 이하 패턴 가속 · 골드 +30% / 정예 각성석 추가 드랍 +35%
   · 매우 어려움(3): 던전별 고유 악몽 시련 규칙(20곳 전부!) · 추가 정예 호위 1기 · 보스 30% 광폭화 강화 · 악몽 정복 훈장(nm_clear:<did>) · 각성석 +1 · 황금 영약 +1 · 골드 +60% */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, TL = G.tiles, E = G.ent;
  const TS = TL ? TL.TS : 16;
  const W = () => G.world;
  const S = () => G.state;
  const C = () => G.combat;
  const sfx = (k) => G.audio && G.audio.sfx(k);

  const DIFF_META = [
    {
      id: 0, name: '쉬움', color: '#7ee08a', trapMul: 1.35, teleMul: 1.28, goldBonus: 0,
      rewardNote: '기본 보상 · 추가 회복 항아리 · 모닥불 강화(4분)',
    },
    {
      id: 1, name: '보통', color: '#8ad0ff', trapMul: 1.0, teleMul: 1.0, goldBonus: 0,
      rewardNote: '표준 던전 보상',
    },
    {
      id: 2, name: '어려움', color: '#ffae5a', trapMul: 0.82, teleMul: 0.86, goldBonus: 0.30,
      rewardNote: '골드 +30% · 정예 각성석 추가 +35%',
    },
    {
      id: 3, name: '매우 어려움', color: '#ff6a7a', trapMul: 0.72, teleMul: 0.75, goldBonus: 0.60,
      rewardNote: '골드 +60% · 악몽 훈장 · 각성석 +1 · 황금 영약 +1',
    },
  ];

  /* ── 정예 수호자 속성 아픽스 4종 (시각 오라 링 + 이름 접두 + 실제 전투 효과) ── */
  const AFFIXES = {
    flame: {
      id: 'flame', name: '화염 오라', prefix: '[화염]', color: '#ff7a3a',
      desc: '근접한 모험가에게 주기적으로 화염 파동을 방출합니다.',
      apply(e) {
        e._affixTimer = 1.4;
      },
      tick(e, dt, Wd) {
        e._affixTimer = (e._affixTimer || 1.4) - dt;
        const p = Wd && Wd.player;
        if (!p || p.dead || e.dead) return;
        if (Math.random() < dt * 6 && G.fx) {
          G.fx.part({ x: e.x + (Math.random() - 0.5) * 18, y: e.y - 4, z: 0, vz: 20 + Math.random() * 14, g: -6, life: 0.35, col: '#ff8a3a', size: 1, glow: true });
        }
        if (e._affixTimer <= 0) {
          e._affixTimer = 1.65;
          if (U.dist(e.x, e.y, p.x, p.y) < 44) {
            if (G.fx) G.fx.ring(e.x, e.y - 4, '#ff7a3a', 42, 0.35, 2);
            const dmg = Math.max(1, Math.round((e.atk || 3) * 0.45));
            if (C() && C().hurtPlayer) C().hurtPlayer(p, dmg, e, { el: 'fire', noKnock: true });
          }
        }
      },
    },
    frost: {
      id: 'frost', name: '서리 갑피', prefix: '[서리]', color: '#7ad8ff',
      desc: '받는 피해가 20% 줄어들고, 피격 시 서리 둔화를 겁니다.',
      apply(e) {
        e._frostArmor = 0.8;
        e._lastHpTrack = e.hp;
      },
      tick(e, dt, Wd) {
        if (e.dead) return;
        // 받는 피해 -20%: 직전 프레임 대비 손실된 체력의 20%를 갑피가 흡수
        if (e._lastHpTrack != null && e.hp < e._lastHpTrack && e.hp > 0) {
          const lost = e._lastHpTrack - e.hp;
          const absorb = lost * 0.2;
          e.hp = Math.min(e.maxHp, e.hp + absorb);
          if (Math.random() < 0.35 && G.fx) G.fx.sparks(e.x, e.y - 8, 2, '#9ae8ff', 40);
        }
        e._lastHpTrack = e.hp;
        const p = Wd && Wd.player;
        if (p && !p.dead && p._frostSlowT > 0) {
          p._frostSlowT -= dt;
        }
      },
      onHitPlayer(e, p) {
        if (!p) return;
        const s = S();
        if (s) {
          s.buffs = (s.buffs || []).filter((b) => b.tag !== 'affix_chill');
          s.buffs.push({ tag: 'affix_chill', spd: 0.78, until: s.t + 2.5, col: '#7ad8ff' });
        }
        p._frostSlowT = 2.5;
      },
    },
    swift: {
      id: 'swift', name: '신속', prefix: '[신속]', color: '#ffe066',
      desc: '이동 속도가 32% 빨라지며 빈틈을 빠르게 파고듭니다.',
      apply(e) {
        if (!e._swiftApplied) {
          e._swiftApplied = true;
          e.speed = (e.speed || 35) * 1.32;
        }
      },
      tick(e, dt) {
        if (e.dead) return;
        if (Math.random() < dt * 7 && G.fx) {
          G.fx.part({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - 2, z: 0, vz: 8, g: 0, life: 0.22, col: '#ffe066', size: 1 });
        }
      },
    },
    leech: {
      id: 'leech', name: '흡혈', prefix: '[흡혈]', color: '#e85a9a',
      desc: '전투 중 주기적으로 체력을 흡수해 회복합니다.',
      apply(e) {
        e._leechTimer = 4.2;
      },
      tick(e, dt, Wd) {
        if (e.dead || e.hp >= e.maxHp) return;
        e._leechTimer = (e._leechTimer || 4.2) - dt;
        if (e._leechTimer <= 0) {
          e._leechTimer = 4.5;
          const p = Wd && Wd.player;
          if (p && !p.dead && U.dist(e.x, e.y, p.x, p.y) < 120) {
            const heal = Math.max(1, Math.round(e.maxHp * 0.1));
            e.hp = Math.min(e.maxHp, e.hp + heal);
            if (G.fx) {
              G.fx.ring(e.x, e.y - 6, '#e85a9a', 20, 0.35, 1.5);
              G.fx.float(e.x, e.y - 20, '+' + heal, '#ff8ac0', { life: 0.65 });
            }
          }
        }
      },
    },
  };
  const AFFIX_LIST = ['flame', 'frost', 'swift', 'leech'];

  /* ── 전 20개 던전(본 던전 10 + 고원 굴 10) 고유 악몽 시련 규칙 ── */
  const NIGHTMARE_RULES = {
    // 본 던전 10곳
    d1: { name: '독포자의 장막', kind: 'pulse_poison', interval: 9.0, dmg: 2, color: '#8ae86a', desc: '9초마다 숲의 독포자가 퍼져 체력을 갉아먹습니다.' },
    d2: { name: '갱도 열기 펄스', kind: 'pulse_heat', interval: 8.5, dmg: 3, color: '#ff8a4a', desc: '8.5초마다 지열 파동이 갱도를 휩씁니다.' },
    d3: { name: '심해의 압박', kind: 'pulse_frost', interval: 9.0, dmg: 2, color: '#6ac8ff', desc: '9초마다 차가운 조류가 발목을 묶어 둔화를 겁니다.' },
    d4: { name: '작열하는 모래풍', kind: 'pulse_heat', interval: 8.0, dmg: 3, color: '#ffd05a', desc: '8초마다 태양의 열기가 실내를 달굽니다.' },
    d5: { name: '왜곡된 거울의 잔향', kind: 'escort_elite', interval: 0, dmg: 0, color: '#d09aff', desc: '거울 속 정예 호위 1기가 추가로 깨어나며, 보스가 강화됩니다.' },
    d6: { name: '천공의 낙뢰', kind: 'pulse_bolt', interval: 7.5, dmg: 3, color: '#fff08a', desc: '7.5초마다 모험가 위치에 번개 예고가 떨어집니다.' },
    d7: { name: '영구동토의 한파', kind: 'pulse_frost', interval: 7.5, dmg: 3, color: '#9ae8ff', desc: '7.5초마다 혹한 파동이 몰아쳐 이동을 둔화시킵니다.' },
    d8: { name: '은빛 과충전', kind: 'pulse_bolt', interval: 7.0, dmg: 4, color: '#b8d4ff', desc: '7초마다 수정 맥동이 과충전 낙뢰를 일으킵니다.' },
    d9: { name: '황혼의 그림자 침식', kind: 'pulse_shadow', interval: 8.0, dmg: 4, color: '#b87aff', desc: '8초마다 어둠의 침식이 기운을 앗아갑니다.' },
    d11: { name: '노심 폭주 프로토콜', kind: 'boss_frenzy', interval: 0, dmg: 0, color: '#ff5a6a', desc: '정예 호위 1기 추가 및 보스가 체력 30%에서 극단적 광폭화에 돌입합니다.' },
    // 고원 굴 10곳
    hl_green: { name: '이끼 독안개', kind: 'pulse_poison', interval: 9.5, dmg: 2, color: '#7ee07a', desc: '9.5초마다 이끼 포자가 독 피해를 입힙니다.' },
    hl_red: { name: '화산 열기 펄스', kind: 'pulse_heat', interval: 8.5, dmg: 3, color: '#ff7a3a', desc: '8.5초마다 숯불 열기 파동이 굴 전체를 휩씁니다.' },
    hl_blue: { name: '벼랑의 찬 파도', kind: 'pulse_frost', interval: 9.0, dmg: 2, color: '#6ac0ff', desc: '9초마다 서리 해풍이 스쳐 둔화를 겁니다.' },
    hl_amber: { name: '타오르는 단풍재', kind: 'pulse_heat', interval: 8.8, dmg: 3, color: '#ffa84a', desc: '8.8초마다 뜨거운 단풍 불씨가 떨어집니다.' },
    hl_yellow: { name: '모래폭풍의 시련', kind: 'escort_elite', interval: 0, dmg: 0, color: '#f0c860', desc: '모래 바위 정예 호위 1기가 추가로 길을 막습니다.' },
    hl_purple: { name: '황혼 거울의 잔상', kind: 'pulse_shadow', interval: 8.5, dmg: 3, color: '#c88aff', desc: '8.5초마다 거울 너머 황혼 파동이 밀려옵니다.' },
    hl_mist: { name: '질식하는 안개 포자', kind: 'pulse_poison', interval: 8.5, dmg: 3, color: '#7ae0c8', desc: '8.5초마다 짙은 안개 포자가 스며듭니다.' },
    hl_white: { name: '설산의 서리 한파', kind: 'pulse_frost', interval: 7.5, dmg: 3, color: '#a8e0ff', desc: '7.5초마다 혹한의 바람이 몸을 얼립니다.' },
    hl_gray: { name: '고철 과전류', kind: 'pulse_bolt', interval: 7.5, dmg: 4, color: '#ffe070', desc: '7.5초마다 낡은 설비에서 전류 낙뢰가 튑니다.' },
    hl_black: { name: '별 없는 심연의 맥동', kind: 'boss_frenzy', interval: 0, dmg: 0, color: '#9a7aff', desc: '심연의 정예 호위 1기 추가 및 보스 30% 광폭화가 크게 강화됩니다.' },
  };

  const DEFAULT_RULE = { name: '심연의 압박', kind: 'boss_frenzy', interval: 0, dmg: 0, color: '#ff6a7a', desc: '정예 호위 1기가 추가되며 보스 30% 광폭화가 강화됩니다.' };

  function currentDiffId(diffId) {
    if (typeof diffId === 'number' && diffId >= 0 && diffId <= 3) return diffId;
    const s = S();
    const v = s && s.settings && s.settings.diff != null ? s.settings.diff : 1;
    return Math.max(0, Math.min(3, v | 0));
  }

  function campWarmConfig(diffId) {
    const d = currentDiffId(diffId);
    if (d === 0) return { atk: 1.15, def: 0.85, dur: 240, label: '4분간 공격 +15% · 피해 -15%' };
    return { atk: 1.1, def: 0.92, dur: 180, label: '3분간 공격 +10% · 피해 -8%' };
  }

  /* ── 공개 조회 API (ui_artisan #rpg-hud 안전 호출 지원) ── */
  function info(did, diffId) {
    const d = currentDiffId(diffId);
    const meta = DIFF_META[d] || DIFF_META[1];
    const s = S();
    const rule = d === 3 ? (NIGHTMARE_RULES[did] || DEFAULT_RULE) : null;
    const nmCleared = !!(did && s && s.flags && s.flags['nm_clear:' + did]);
    let ruleName = '표준 규칙';
    let ruleDesc = '기본 던전 규칙이 적용됩니다.';
    if (d === 0) {
      ruleName = '안식의 가호';
      ruleDesc = '함정 주기 ×1.35 완화 · 추가 회복 항아리 · 모닥불 온기 강화(4분)';
    } else if (d === 2) {
      ruleName = '정예 속성 변이';
      ruleDesc = '함정 주기 ×0.82 · 정예 속성 아픽스 부여 · 보스 50% 가속';
    } else if (d === 3 && rule) {
      ruleName = rule.name;
      ruleDesc = rule.desc + (nmCleared ? ' (정복 완료)' : '');
    }
    return {
      diffId: d,
      diffName: meta.name,
      ruleName,
      ruleDesc,
      rewardNote: meta.rewardNote,
      color: (d === 3 && rule) ? rule.color : meta.color,
      goldBonus: meta.goldBonus,
      trapMul: meta.trapMul,
      teleMul: meta.teleMul,
      nmCleared,
    };
  }

  /* ── 정예 수호자에게 속성 아픽스 부여 (diff >= 2) ── */
  function pickAffixFor(e, did) {
    const key = String(did || '') + ':' + String(e.room || '') + ':' + String(e.type || '');
    const h = U && U.hash ? U.hash(key) : key.length;
    return AFFIXES[AFFIX_LIST[Math.abs(h) % AFFIX_LIST.length]];
  }
  function applyEliteAffix(e, did, diffId) {
    const d = currentDiffId(diffId);
    if (!e || e.boss || d < 2 || e._diffAffix) return null;
    const af = pickAffixFor(e, did);
    e._diffAffix = af;
    e._diffId = d;
    if (e.name && !e.name.startsWith(af.prefix)) {
      e.name = af.prefix + ' ' + e.name;
    }
    if (af.apply) af.apply(e, did);
    const up0 = e.update;
    e.update = function (dt, Wd) {
      if (up0) up0.call(this, dt, Wd);
      if (!this.dead && this._diffAffix && this._diffAffix.tick) {
        this._diffAffix.tick(this, dt, Wd);
      }
    };
    const sh0 = e.drawShadow;
    e.drawShadow = function (g, cx, cy) {
      if (sh0) sh0.call(this, g, cx, cy);
      if (this.dead || !this._diffAffix) return;
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      const t = (W() && W().t) || 0;
      g.save();
      g.globalAlpha = 0.52 + Math.sin(t * 7) * 0.22;
      g.strokeStyle = this._diffAffix.color;
      g.lineWidth = 1.6;
      g.beginPath();
      g.ellipse(x, y, (this.r || 8) + 7, (this.r || 8) * 0.55 + 3, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    };
    return af;
  }

  /* ── 보스 난이도 차등(쉬움 예고 여유 / 어려움 50% 가속 / 매우 어려움 30% 광폭화 강화) ── */
  function applyBossDifficulty(boss, did, diffId) {
    const d = currentDiffId(diffId);
    if (!boss || !boss.boss || boss._diffBossApplied) return;
    boss._diffBossApplied = true;
    boss._diffId = d;
    const oldTele = boss.telegraph;
    if (d === 0 && typeof oldTele === 'function') {
      boss.telegraph = function (sec) {
        return oldTele.call(this, (sec || 0.4) * 1.32);
      };
    }
    const oldUp = boss.update;
    boss.update = function (dt, Wd) {
      if (this.dead || this.dying) return oldUp ? oldUp.call(this, dt, Wd) : undefined;
      const ratio = this.maxHp ? (this.hp / this.maxHp) : 1;
      if (d === 0 && this.xCool > 0) {
        this.xCool += dt * 0.22;
      }
      if (d >= 2 && ratio <= 0.5) {
        // 어려움 이상: 체력 50% 이하 시 패턴 쿨 가속
        if (this.xCool > 0) this.xCool = Math.max(0, this.xCool - dt * (d === 3 ? 0.55 : 0.35));
      }
      if (d === 3 && !this._nmFrenzy && ratio <= 0.3) {
        this._nmFrenzy = true;
        this.speed = (this.speed || 35) * 1.22;
        this.atk = Math.max(1, Math.round((this.atk || 4) * 1.15));
        sfx('growl');
        if (W() && W().shake) W().shake(5, 0.5);
        if (G.fx) G.fx.ring(this.x, this.y - 10, '#ff3a5a', 56, 0.65, 3);
        if (G.ui) G.ui.toast('[악몽] ' + (this.name || '보스') + ' 광폭화! 공격·속도가 폭발적으로 상승합니다!', 'bad');
      }
      return oldUp ? oldUp.call(this, dt, Wd) : undefined;
    };
  }

  /* ── 악몽 시련 주기 효과 컨트롤러 (diff 3 전용) ── */
  class NightmareTrialCtl extends E.Ent {
    constructor(o) {
      super(Object.assign({ kind: 'nm_trial', solid: false, hidden: true }, o));
      this.did = o.did || '';
      this.rule = o.rule || DEFAULT_RULE;
      this.timer = (o.rule && o.rule.interval) || 8.0;
    }
    update(dt, Wd) {
      if (!this.rule || !this.rule.interval || this.rule.interval <= 0) return;
      const p = Wd && Wd.player;
      if (!p || p.dead || (G.script && G.script.running)) return;
      this.timer -= dt;
      if (this.timer > 0) return;
      this.timer = this.rule.interval;
      const k = this.rule.kind;
      const dmg = Math.max(1, this.rule.dmg || 2);
      const col = this.rule.color || '#ff6a7a';
      const s = S();
      if (G.fx) {
        G.fx.ring(p.x, p.y - 6, col, 48, 0.55, 2.5);
        G.fx.float(p.x, p.y - 26, this.rule.name, col, { life: 0.9 });
      }
      if (k === 'pulse_heat') {
        sfx('fire');
        if (C() && C().hurtPlayer) C().hurtPlayer(p, dmg, { x: p.x, y: p.y }, { el: 'fire', isTrap: true, noKnock: true });
      } else if (k === 'pulse_poison') {
        sfx('buzz');
        if (C() && C().hurtPlayer) C().hurtPlayer(p, dmg, { x: p.x, y: p.y }, { el: 'poison', isTrap: true, noKnock: true });
      } else if (k === 'pulse_frost') {
        sfx('ice');
        if (s) {
          s.buffs = (s.buffs || []).filter((b) => b.tag !== 'nm_chill');
          s.buffs.push({ tag: 'nm_chill', spd: 0.76, until: s.t + 3.2, col: '#9ae8ff' });
        }
        if (C() && C().hurtPlayer) C().hurtPlayer(p, Math.max(1, dmg - 1), { x: p.x, y: p.y }, { el: 'ice', isTrap: true, noKnock: true });
      } else if (k === 'pulse_bolt') {
        sfx('magic');
        const tx = p.x, ty = p.y;
        if (G.bosses && G.bosses.warnCircle) {
          G.bosses.warnCircle(tx, ty, 18, 0.75, function () {
            if (G.world && G.world.player && U.dist(G.world.player.x, G.world.player.y, tx, ty) <= 20) {
              C().hurtPlayer(G.world.player, dmg, { x: tx, y: ty }, { el: 'bolt', isTrap: true });
            }
            G.fx && G.fx.sparks(tx, ty - 6, 12, '#fff08a', 80);
          });
        } else if (C() && C().hurtPlayer) {
          C().hurtPlayer(p, dmg, { x: tx, y: ty }, { el: 'bolt', isTrap: true, noKnock: true });
        }
      } else if (k === 'pulse_shadow') {
        sfx('dark');
        if (C() && C().hurtPlayer) C().hurtPlayer(p, dmg, { x: p.x, y: p.y }, { el: 'dark', isTrap: true, noKnock: true });
      }
    }
  }

  /* ── 보스/정예 난이도별 추가 보상 ── */
  function onBossKill(boss, did, diffId) {
    const d = currentDiffId(diffId);
    const s = S();
    if (!s || !did) return { goldBonus: 0, nmFirst: false };
    const meta = DIFF_META[d] || DIFF_META[1];
    const baseGold = (boss && boss.gold) || 120;
    let extraGold = 0;
    let nmFirst = false;

    if (d >= 2 && meta.goldBonus > 0) {
      extraGold = Math.round(baseGold * meta.goldBonus);
      s.gold = (s.gold || 0) + extraGold;
      G.ui && G.ui.toast('[' + meta.name + ' 보상] 추가 골드 +' + extraGold + 'G', 'gold');
    }
    if (d === 3) {
      if (!s.flags['nm_clear:' + did]) {
        s.flags['nm_clear:' + did] = true;
        nmFirst = true;
      }
      if (!s.flags['nm_rew:' + did]) {
        s.flags['nm_rew:' + did] = true;
        if (G.st && G.st.give) {
          if (G.data.ITEMS.skill_shard) G.st.give(s, 'skill_shard', 1);
          if (G.data.ITEMS.potion_max) G.st.give(s, 'potion_max', 1);
        }
        G.ui && G.ui.toast('[악몽 정복 훈장!] 스킬 각성석 +1 · 황금 영약 +1 영구 기록!', 'gold');
      }
    }
    return { goldBonus: extraGold, nmFirst };
  }

  function onEliteKill(elite, did, diffId) {
    const d = currentDiffId(diffId);
    const s = S();
    if (!s || d < 2) return { goldBonus: 0, extraShard: false };
    const meta = DIFF_META[d] || DIFF_META[2];
    const extraGold = Math.round(((elite && elite.gold) || 25) * meta.goldBonus);
    s.gold = (s.gold || 0) + extraGold;
    const chance = d === 3 ? 0.55 : 0.35;
    let extraShard = false;
    if (Math.random() < chance && G.st && G.st.give && G.data.ITEMS.skill_shard) {
      G.st.give(s, 'skill_shard', 1);
      extraShard = true;
      G.ui && G.ui.toast('[' + meta.name + '] 정예 속성 결정에서 스킬 각성석 +1 추가 드랍!', 'gold');
    }
    return { goldBonus: extraGold, extraShard };
  }

  /* ── 지도에 난이도 기믹 실제 적용 (idempotent) ── */
  function applyToMap(m, Wd, diffId) {
    if (!m || !m.dungeon || !Wd) return null;
    const d = currentDiffId(diffId);
    const did = m.dungeon;
    const meta = DIFF_META[d] || DIFF_META[1];
    const rule = d === 3 ? (NIGHTMARE_RULES[did] || DEFAULT_RULE) : null;
    const tag = d + ':' + ((S() && S().dgVisit) || 0);
    const result = { did, diffId: d, diffName: meta.name, trapsScaled: 0, potsAdded: 0, elitesAffixed: 0, escortAdded: false, bossHooked: 0, rule: rule ? rule.name : null };

    // 1) 함정 주기(Spikes / DartTrap) 난이도 차등 스케일링
    for (const e of Wd.ents || []) {
      if ((e.kind === 'spikes' || e.kind === 'darttrap') && !e.dead) {
        if (e.periodBase == null) e.periodBase = e.period || (e.kind === 'spikes' ? 1.6 : 2.8);
        e.period = Math.max(0.75, Math.round(e.periodBase * meta.trapMul * 100) / 100);
        result.trapsScaled++;
      }
    }

    // 2) 쉬움(0): 입구 · 중간방 추가 회복 항아리 배치 (문 앞 2칸 회피)
    if (d === 0 && m._diffPotsTag !== tag && m.rooms && G.props && G.props.Pot && G.dungeonOverhaul && G.dungeonOverhaul.safeSpot) {
      m._diffPotsTag = tag;
      const roomKeys = Object.keys(m.rooms).filter((k) => !m.rooms[k].R?.boss && k !== '1,0');
      const targets = roomKeys.slice(0, 2);
      for (const rk of targets) {
        const sp = G.dungeonOverhaul.safeSpot(m, m.rooms[rk], 6, 10, Wd);
        if (sp) {
          Wd.add(new G.props.Pot({ x: sp[0] * TS + 8, y: sp[1] * TS + 12, drop: { what: 'item', id: 'potion_r', n: 1 } }));
          result.potsAdded++;
        }
      }
    }

    // 3) 어려움(2) / 매우 어려움(3): 기존 정예 수호자에 속성 아픽스 부여
    if (d >= 2) {
      for (const e of Wd.ents || []) {
        if (e.elite && !e.boss && !e.dead && !e._diffAffix) {
          applyEliteAffix(e, did, d);
          result.elitesAffixed++;
        }
      }
    }

    // 4) 매우 어려움(3): 추가 정예 호위 1기 + 고유 악몽 시련 컨트롤러
    if (d === 3 && m._nmAppliedTag !== tag) {
      m._nmAppliedTag = tag;
      const existingTrial = (Wd.ents || []).some((e) => e.kind === 'nm_trial' && !e.dead);
      if (!existingTrial && rule && rule.interval > 0) {
        Wd.add(new NightmareTrialCtl({ did, rule, x: 0, y: 0 }));
      }
      if (m.rooms && G.dungeonOverhaul && G.dungeonOverhaul.safeSpot && G.foes && G.foes.T) {
        const pool = (G.dungeonOverhaul.ELITE_TYPES && G.dungeonOverhaul.ELITE_TYPES[did]) || ['knight'];
        const fKey = pool.find((k) => G.foes.T[k]) || 'slime';
        const roomKeys = Object.keys(m.rooms).filter((k) => !m.rooms[k].R?.boss && k !== '1,0' && k !== '1,3' && k !== '1,2');
        const ek = roomKeys[0] || Object.keys(m.rooms).find((k) => k === '1,1');
        if (ek) {
          const esp = G.dungeonOverhaul.safeSpot(m, m.rooms[ek], 12, 7, Wd);
          if (esp) {
            const tier = (G.dungeon && G.dungeon.DUN[did] && G.dungeon.DUN[did].tier) || 0;
            const es = G.foes.spawn(fKey, esp[0] * TS + 8, esp[1] * TS + 12, { tier: tier + 2, room: ek, inDungeon: true });
            if (es) {
              es.elite = true;
              es.room = ek;
              es.maxHp = es.hp = Math.round(es.maxHp * 1.5);
              es.name = '악몽 호위 ' + (es.name || '수호자');
              applyEliteAffix(es, did, 3);
              const die0 = es.onDie;
              es.onDie = function (info2) {
                if (die0) die0.call(this, info2);
                onEliteKill(this, did, 3);
              };
              result.escortAdded = true;
            }
          }
        }
      }
    }

    // 5) 보스 난이도 차등 훅
    for (const e of Wd.ents || []) {
      if (e.boss && !e.dead && !e._diffBossApplied) {
        applyBossDifficulty(e, did, d);
        result.bossHooked++;
      }
    }
    return result;
  }

  /* ── 전투 훅: 서리 갑피 피격 시 둔화 등 아픽스 onHitPlayer 실제 발동 ── */
  if (G.combat && typeof G.combat.hurtPlayer === 'function' && !G.combat._diffHurtWrapped) {
    G.combat._diffHurtWrapped = true;
    const origHurtPlayer = G.combat.hurtPlayer;
    G.combat.hurtPlayer = function (p, q, src, opt) {
      const hpBefore = S() ? S().hp : 0;
      const ret = origHurtPlayer.apply(this, arguments);
      const hpAfter = S() ? S().hp : 0;
      if (hpAfter < hpBefore && src && src._diffAffix && typeof src._diffAffix.onHitPlayer === 'function') {
        try { src._diffAffix.onHitPlayer(src, p); } catch (_) {}
      }
      return ret;
    };
  }

  /* ── RoomCtl에서 새로 스폰되는 정예에게도 자동 아픽스 부여 ── */
  if (G.dungeon && G.dungeon.RoomCtl && !G.dungeon.RoomCtl.prototype._diffSpawnWrapped) {
    G.dungeon.RoomCtl.prototype._diffSpawnWrapped = true;
    const origSpawnList = G.dungeon.RoomCtl.prototype.spawnList;
    G.dungeon.RoomCtl.prototype.spawnList = function (list, Wd, tag) {
      const before = this.foes.length;
      const ret = origSpawnList.apply(this, arguments);
      const d = currentDiffId();
      if (d >= 2) {
        for (let i = before; i < this.foes.length; i++) {
          const e = this.foes[i];
          if (e && e.elite && !e.boss) applyEliteAffix(e, this.did, d);
        }
      }
      return ret;
    };
  }

  /* ── 던전 입장 훅: 난이도 기믹 적용 + 시련/보상 배율 명확히 안내 ── */
  const seenDiffEnter = {};
  if (G.story && G.story.enterHooks) {
    G.story.enterHooks.push((m) => {
      if (!m || !m.dungeon) return;
      const Wd = W(), did = m.dungeon;
      applyToMap(m, Wd);
      const s = S(), v = (s && s.dgVisit) || 0;
      const key = did + ':' + v + ':' + currentDiffId();
      if (seenDiffEnter[key]) return;
      seenDiffEnter[key] = true;
      const inf = info(did);
      if (G.ui && G.ui.toast) {
        const prefix = '[' + inf.diffName + '] ';
        const tail = inf.diffId === 3
          ? '시련: ' + inf.ruleName + ' · ' + inf.rewardNote
          : inf.diffId === 2
            ? inf.ruleName + ' · ' + inf.rewardNote
            : inf.rewardNote;
        if (C() && C().after) {
          C().after(0.45, () => G.ui.toast(prefix + tail, inf.diffId === 3 ? 'bad' : inf.diffId === 2 ? 'gold' : ''));
        }
      }
    });
  }

  G.dungeonDiff = {
    DIFF_META,
    AFFIXES,
    NIGHTMARE_RULES,
    info,
    campWarmConfig,
    applyEliteAffix,
    applyBossDifficulty,
    applyToMap,
    onBossKill,
    onEliteKill,
  };
})();
