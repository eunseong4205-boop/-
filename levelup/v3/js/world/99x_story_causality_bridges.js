/* 서사 개연성·핍진성 인과 브릿지 12편 (G.storyBridges, version: 'p9')
   · 1장~12장 사이의 급전개 구간을 6~10줄의 짧고 팽팽한 장면으로 자연스럽게 잇는다.
   · 장면마다 핵심 선택지 1개 + 실질 보상(bond / route / 단서 플래그 / 실존 아이템·버프 / journal 기록).
   · 자동 발동: ST.onTick.push(), 헤드리스 환경(document.getElementById('stage') 부재) 미발동,
     1회 제한(sb:<id>), 스크립트 비실행(!running && !busy), 주변 120px 적대 몬스터 없음,
     이전 스크립트 종료 후 8초 쿨다운 준수.
   · 배우 연출: c.spawn({ ..., noEnter: true }) + c.move 일관 사용, finally에서 _sbTemp 100% 정리.
   · 공개 API: G.storyBridges = { version: 'p9', SCENES, list(s), available(s), play(id, c, opts) } */
(function () {
  'use strict';
  const G = globalThis.G;
  if (!G) return;

  const ST = G.story = G.story || {};
  ST.onTick = ST.onTick || [];
  const D = G.data || {};
  const W = () => G.world;
  const S = () => G.state;
  const TS = (G.tiles && G.tiles.TS) || 16;

  const VERSION = 'p9';
  const COOLDOWN_SEC = 8;
  const SAFE_DIST = 120;

  function isHeadless() {
    return typeof document === 'undefined' || !document || !document.getElementById || !document.getElementById('stage');
  }

  function aliasId(id) { return id === 'volt' ? 'bolt' : id; }

  function hasFlag(s, k) {
    return !!(s && s.flags && s.flags[k]);
  }

  function castInfo(cid) {
    const id = aliasId(cid);
    const info = (G.cast && typeof G.cast.get === 'function') ? G.cast.get(id) : null;
    return info || { id, name: id, look: {} };
  }

  function pickCompanion(s) {
    const party = (s && Array.isArray(s.party)) ? s.party : [];
    const rl = s && s.flags && (s.flags.route_lock || s.flags.route_lock1);
    const order = [
      rl === 'dawn' ? 'rud' : rl === 'order' ? 'cassian' : rl === 'night' ? 'lyra' : null,
      'lyra', 'rud', 'cassian', 'toria',
    ].filter(Boolean);
    for (const id of order) {
      if (party.includes(id)) return id;
    }
    return order[0] || 'toria';
  }

  function regionNow() {
    const Wd = W(), p = Wd && Wd.player;
    if (!p || !G.ow || typeof G.ow.regionOf !== 'function') return null;
    try { return G.ow.regionOf(Math.floor(p.x / TS), Math.floor(p.y / TS)); } catch (_) { return null; }
  }

  function mapIdNow() {
    const Wd = W(), m = Wd && Wd.map;
    return m ? (m.id || (m.overworld ? 'world' : null)) : null;
  }

  function isCalm() {
    const Wd = W();
    if (!Wd || !Wd.player || !Array.isArray(Wd.ents)) return true;
    const p = Wd.player;
    for (const e of Wd.ents) {
      if (!e || !e.foe || e.dead) continue;
      const dx = (e.x || 0) - (p.x || 0);
      const dy = (e.y || 0) - (p.y || 0);
      if (e.aggro || Math.hypot(dx, dy) < SAFE_DIST) return false;
    }
    return true;
  }

  /* ───────── 안전 컨텍스트 & 보상 헬퍼 ───────── */
  function makeSafeCtx(raw) {
    const base = raw || (G.script && typeof G.script.ctx === 'function' ? G.script.ctx() : {});
    const noop = () => Promise.resolve();
    const ctx = Object.assign({
      wait: noop,
      lock: () => {},
      cinema: noop,
      fade: noop,
      flash: () => {},
      shake: () => {},
      sfx: () => {},
      narr: noop,
      say: noop,
      choice: async () => 0,
      face: () => {},
      faceEach: () => {},
      emote: () => {},
      move: noop,
      spawn: null,
      banner: () => {},
      toast: () => {},
      who: (x) => {
        if (!x) return null;
        if (typeof x === 'object') return x;
        const Wd = W();
        if (!Wd) return null;
        if (x === 'hero' || x === 'me') return Wd.player || null;
        return (Wd.ents || []).find((e) => e && e.cid === x && !e.dead) || null;
      },
    }, base);
    return ctx;
  }

  function setFlag(c, s, k, v) {
    const val = v == null ? true : v;
    if (c && typeof c.flag === 'function') c.flag(k, val);
    else if (s) { s.flags = s.flags || {}; s.flags[k] = val; }
  }

  function addBond(c, s, rawId, n) {
    const id = aliasId(rawId);
    const delta = n || 1;
    if (c && typeof c.bond === 'function') c.bond(id, delta);
    else if (s) { s.bond = s.bond || {}; s.bond[id] = (s.bond[id] || 0) + delta; }
  }

  function addRoute(c, s, kind, n, quiet) {
    const delta = n || 1;
    if (c && typeof c.route === 'function') c.route(kind, delta, quiet);
    else if (s) { s.route = s.route || {}; s.route[kind] = (s.route[kind] || 0) + delta; }
  }

  function addJournal(c, s, text) {
    if (!text) return;
    if (c && typeof c.journal === 'function') c.journal(text);
    else if (s) {
      s.log = Array.isArray(s.log) ? s.log : [];
      s.log.unshift({ t: s.t || 0, text });
      if (s.log.length > 120) s.log.pop();
    }
  }

  function addGold(c, s, n) {
    if (c && typeof c.gold === 'function') c.gold(n);
    else if (s) s.gold = Math.max(0, (s.gold || 0) + n);
  }

  function giveItemSafe(c, s, id, n) {
    const items = (G.data && G.data.ITEMS) || D.ITEMS;
    if (!items || !items[id]) return false;
    const qty = n || 1;
    if (c && typeof c.give === 'function') {
      c.give(id, qty);
      return true;
    }
    if (G.st && typeof G.st.give === 'function' && s) {
      G.st.give(s, id, qty);
      return true;
    }
    if (s) {
      s.inv = s.inv || {};
      s.inv[id] = (s.inv[id] || 0) + qty;
      return true;
    }
    return false;
  }

  function addBuff(s, buff) {
    if (!s || !buff) return;
    const now = s.t || 0;
    s.buffs = (Array.isArray(s.buffs) ? s.buffs : []).filter((b) => b && b.until > now && (!buff.tag || b.tag !== buff.tag));
    const dur = buff.dur || 120;
    s.buffs.push(Object.assign({}, buff, { until: now + dur }));
  }

  /* ───────── 임시 배우 배치 & 100% 정리 ───────── */
  function spawnActor(c, spawned, rawId, dx, dy, fast) {
    const id = aliasId(rawId);
    const Wd = W(), p = Wd && Wd.player;
    const existing = c.who ? c.who(id) : null;
    if (existing && !existing.dead && existing !== p) {
      const dist = p ? Math.hypot((existing.x || 0) - (p.x || 0), (existing.y || 0) - (p.y || 0)) : 0;
      if (!p || dist < 160) return existing;
    }
    if (!c.spawn) return null;
    const px = p && typeof p.x === 'number' ? p.x : 12 * TS;
    const py = p && typeof p.y === 'number' ? p.y : 12 * TS;
    const startX = px + (dx || 0) + (fast ? 0 : (dx >= 0 ? 48 : -48));
    const startY = py + (dy || 0);
    const info = castInfo(id);
    let ent = null;
    try {
      ent = c.spawn({
        cid: id,
        x: startX,
        y: startY,
        name: info.name || id,
        look: info.look || undefined,
        dir: dx >= 0 ? 'left' : 'right',
        noEnter: true,
        noClip: true,
        _noFade: true,
      });
    } catch (_) {
      ent = null;
    }
    if (ent) {
      ent._sbTemp = true;
      ent._noFade = true;
      ent.noClip = true;
      ent._targetX = px + (dx || 0);
      ent._targetY = py + (dy || 0);
      spawned.push(ent);
    }
    return ent;
  }

  async function walkIn(c, ent, fast) {
    if (!ent || !ent._sbTemp || fast) return;
    if (typeof c.move === 'function' && ent._targetX != null && ent._targetY != null) {
      try { await c.move(ent, ent._targetX, ent._targetY, { speed: 56 }); } catch (_) { /* 무시 */ }
    }
    if (c.face) c.face(ent, 'hero');
  }

  async function walkOut(c, ent, fast) {
    if (!ent || !ent._sbTemp || ent.dead || fast) return;
    if (typeof c.move === 'function') {
      const side = (ent.x || 0) >= ((W() && W().player && W().player.x) || 0) ? 72 : -72;
      try { await c.move(ent, ent.x + side, ent.y + 4, { speed: 62 }); } catch (_) { /* 무시 */ }
    }
  }

  function cleanupTempActors(spawned) {
    const seen = new Set();
    if (Array.isArray(spawned)) {
      for (const e of spawned) {
        if (e && e._sbTemp) {
          e._noFade = true;
          e.dead = true;
          seen.add(e);
        }
      }
      spawned.length = 0;
    }
    const Wd = W();
    if (Wd && Array.isArray(Wd.ents)) {
      for (const e of Wd.ents) {
        if (e && e._sbTemp) {
          e._noFade = true;
          e.dead = true;
        }
      }
      Wd.ents = Wd.ents.filter((e) => !e || (!e._sbTemp && !seen.has(e)));
    }
  }

  function resolveWho(who, actorMap, s) {
    if (!who || who === 'narr') return null;
    if (who === '$comp') {
      const cid = pickCompanion(s);
      return actorMap[cid] || cid;
    }
    const id = aliasId(who);
    return actorMap[id] || id;
  }

  function resolveText(text, s) {
    if (typeof text === 'function') return text(s, pickCompanion(s));
    return text;
  }

  /* ───────── 12편 인과 브릿지 정의 ───────── */
  const RAW_SCENES = [
    /* 1. 1장 전조 */
    {
      id: 'sb_c1_omen',
      title: '바퀴 자국과 진동',
      ch: 'c1',
      region: 'green',
      maps: ['world'],
      actors: [
        { id: 'toria', dx: -26, dy: 6 },
        { id: 'gordi', dx: 42, dy: -6 },
      ],
      cond: (s) => hasFlag(s, 'c1_trained') && !hasFlag(s, 'c1_tower'),
      lines: [
        { who: 'narr', text: '광장 어귀 흙길에 쇠테 바퀴 자국이 무릎 높이만큼 깊게 파여 있었다. 갓 지나간 흔적이었다.' },
        { who: 'toria', text: '…찍. 발바닥이 간질거려. 탑이 오늘따라 박자 틀리게 울리고 있어.', face: 'shock' },
        { who: 'narr', text: '낮은 울림이 마을 돌담을 타고 번졌다. 봉납탑의 문양이 평소보다 빠르게 붉게 깜빡였다.' },
        { who: 'gordi', text: '「특별 징수령… 할당량 두 배.」 법전대로라면 맞다. 맞는 일이다…', face: 'closed' },
        { who: 'gordi', text: '…제길, 어째서 하필 그린 마을을 먼저 친 건지.', face: 'sad' },
        { who: 'toria', text: '저 기사 아저씨, 말할 때마다 마을 사람들 쪽을 못 봐. 뭔가 크게 틀어졌나 봐.', face: 'normal' },
        { who: 'narr', text: '마차 축에 붉은 쇳가루가 눌어붙어 있었다. 평범한 순찰 마차가 아니었다.' },
        { who: 'toria', text: '그냥 지나가긴 찝찝한데… 어떡할래?', face: 'normal' },
      ],
      choicePrompt: '광장에 들어가기 전.',
      choices: [
        '바퀴에 묻은 붉은 쇳가루를 살핀다',
        '고르디에게 먼저 다가가 인사를 건넨다',
        '놀란 주민들 틈으로 조용히 숨을 고른다',
      ],
      onChoice: async (k, c, s, A) => {
        if (k === 0) {
          setFlag(c, s, 'sb:c1_omen_clue');
          addRoute(c, s, 'dawn', 1);
          await c.say(A.toria || 'toria', '이 쇳가루, 레드 광산에서 나는 색이야. 징수 마차가 왜 광산을 들렀을까?', { face: 'shock' });
          addJournal(c, s, '그린 광장 어귀에서 깊은 마차 바퀴 자국과 붉은 쇳가루를 발견했다. 봉납탑이 이상하게 진동했다.');
        } else if (k === 1) {
          addBond(c, s, 'gordi', 1);
          addRoute(c, s, 'order', 1);
          await c.say(A.gordi || 'gordi', '…꼬마야, 오늘은 광장 앞줄에 서지 마라. 법전보다 바람이 더 거칠다.', { face: 'sad' });
          addJournal(c, s, '고르디 기사는 특별 징수령 앞에서 시선을 피했다. 그래도 앞줄엔 서지 말라며 조용히 일렀다.');
        } else {
          addRoute(c, s, 'night', 1);
          giveItemSafe(c, s, 'food_corn', 1);
          addBuff(s, { tag: 'sb_omen_step', haste: 1.08, dur: 90, col: '#9ee8a0' });
          await c.narr('담벼락 뒤에 내려놓은 갓 구운 옥수수빵 한 덩이가 아직 따뜻했다. 숨을 고르자 발끝이 가벼워졌다.');
          addJournal(c, s, '특별 징수의 기운 속에서 잠시 숨을 골랐다. 누군가 담벼락 뒤에 따뜻한 빵을 두고 갔다.');
        }
      },
    },

    /* 2. 1장 출발 */
    {
      id: 'sb_c1_sendoff',
      title: '급히 고친 다리',
      ch: 'c1',
      region: 'green',
      maps: ['world'],
      actors: [
        { id: 'verdex', dx: -32, dy: -4 },
        { id: 'marien', dx: 34, dy: 2 },
      ],
      cond: (s) => hasFlag(s, 'c1_done') && !hasFlag(s, 'c2_letter'),
      lines: [
        { who: 'narr', text: '서쪽 강을 건너는 나무다리에 갓 대패질한 송판 냄새가 번졌다. 밤새 고친 자국이 뚜렷했다.' },
        { who: 'verdex', text: '하룻밤 만에 다리를 손본 데는 이유가 있네. 레드 광산 쪽 수송이 보름째 뚝 끊겼거든.', face: 'normal' },
        { who: 'verdex', text: '화약도, 약초 보따리도 오질 않아. 이대로 두면 겨울나기 전에 그린이 먼저 말라 가네.', face: 'sad' },
        { who: 'marien', text: '어머, 이장님도 참. 떠나는 애한테 무거운 얘기부터 꺼내시면 어떡해요!', face: 'angry' },
        { who: 'marien', text: '그래도 빈손으로는 못 보내지. 자, 이 빵 아직 식지도 않았어. 배고프면 길에서 뜯어 먹어.', face: 'smile' },
        { who: 'verdex', text: '편지를 볼칸에게 전하는 길에, 광산에 무슨 일이 생겼는지 눈으로 보고 와 주게.', face: 'closed' },
        { who: 'marien', text: '다치면 안 된다? 에벨린 할멈이 겉으론 무뚝뚝해도 밤새 문고리만 잡고 계셨으니까.', face: 'smile' },
      ],
      choicePrompt: '다리를 건너기 전.',
      choices: [
        '빵 꾸러미를 품에 챙기며 꼭 다녀오겠다고 말한다',
        '보름째 끊긴 수송 날짜를 꼼꼼히 되묻는다',
        '짐 수레가 피할 만한 조용한 샛길을 묻는다',
      ],
      onChoice: async (k, c, s, A) => {
        if (k === 0) {
          addBond(c, s, 'marien', 1);
          addRoute(c, s, 'dawn', 1);
          giveItemSafe(c, s, 'food_corn', 2);
          await c.say(A.marien || 'marien', '그래, 그 눈빛이면 됐다! 돌아올 땐 더 맛있는 걸 구워 놓을게.', { face: 'happy' });
          addJournal(c, s, '마리엔 아줌마에게 옥수수빵을 받아 들었다. 레드와의 교역로가 끊겨 다리를 급히 복구했다고 한다.');
        } else if (k === 1) {
          addBond(c, s, 'verdex', 1);
          addRoute(c, s, 'order', 1);
          setFlag(c, s, 'sb:bridge_supply_clue');
          giveItemSafe(c, s, 'potion_r', 1);
          await c.say(A.verdex || 'verdex', '보름 전 그믐날부터네. 비상용으로 아껴 둔 물약도 하나 챙겨 가게.', { face: 'normal' });
          addJournal(c, s, '베르덱스 이장은 레드 광산 수송이 그믐날부터 끊겼다고 알려 주었다. 물약 하나를 보태 주었다.');
        } else {
          addRoute(c, s, 'night', 1);
          setFlag(c, s, 'sb:red_shortcut_clue');
          addBuff(s, { tag: 'sb_sendoff_stam', stamina: 1.25, dur: 120, col: '#b8e89a' });
          await c.say(A.verdex || 'verdex', '붉은 바위 협곡 아래 물길이 마른 데가 있지. 검문 눈을 피하기엔 그쪽이 나을 걸세.', { face: 'closed' });
          addJournal(c, s, '검문을 피해 레드로 들 수 있는 마른 협곡 샛길을 들었다. 발걸음이 한결 가벼웠다.');
        }
      },
    },

    /* 3. 2장 남매 */
    {
      id: 'sb_c2_siblings',
      title: '스쳐 가는 칼집',
      ch: 'c2',
      region: 'red',
      maps: ['world'],
      actors: [
        { id: 'lea', dx: -30, dy: 4 },
        { id: 'rud', dx: 32, dy: -2 },
      ],
      cond: (s) => hasFlag(s, 'c2_letter') && !hasFlag(s, 'c2_done'),
      lines: [
        { who: 'narr', text: '광산 어귀의 붉은 바람 속에서 닮은 두 턱선이 정면으로 스쳤다. 둘 다 걸음을 늦추지 않았다.' },
        { who: 'rud', text: '…누나. 이번 달 봉납 할당량은 어제 숫자로 굳었어. 더는 흔들지 마.', face: 'normal' },
        { who: 'lea', text: '그 숫자 뒤에 광부들 폐가 몇 개나 깎여 나가는지, 아직도 모른 척할 셈이야?', face: 'angry' },
        { who: 'rud', text: '숫자는 거짓말 안 해! 내가 기사단 급료를 빼돌리지 않고선, 막내들 약값을 댈 길이 없었어!', face: 'sad' },
        { who: 'lea', text: '…알아. 그래서 네 칼을 부러뜨리지 않은 거야. 그래도 탑을 살려 두면 애들이 숨 쉴 땅이 사라져.', face: 'closed' },
        { who: 'rud', text: '누나는 늘 끝만 보고 달려. 나는 오늘 밤 먹을 약 봉투가 먼저라고.', face: 'angry' },
        { who: 'narr', text: '레아의 붉은 목도리가 한 번 펄럭였고, 루드의 주먹이 갑옷 옆에서 하얗게 굳었다.' },
        { who: 'lea', text: '…비켜, 꼬마. 이 길은 남매라도 한 번에 한 사람만 건넌다.', face: 'normal' },
      ],
      choicePrompt: '두 사람 사이로 찬 바람이 갈린다.',
      choices: [
        '루드에게 「동생들 약값 때문이었구나」라고 짚는다',
        '레아에게 「그 분노가 탑을 베는 이유구나」라고 답한다',
        '발밑에 떨어진 낡은 약 봉투를 조용히 주워 든다',
      ],
      onChoice: async (k, c, s, A) => {
        if (k === 0) {
          addBond(c, s, 'rud', 1);
          addRoute(c, s, 'order', 1);
          setFlag(c, s, 'sb:siblings_rud');
          await c.say(A.rud || 'rud', '…쓸데없는 소리 마. 난 그냥 내 몫의 계산을 틀리지 않으려는 것뿐이야.', { face: 'sad' });
          addJournal(c, s, '루드가 기사단에 남은 진짜 이유는 동생들의 약값이었다. 레아와의 골이 깊지만 속내는 닮아 있었다.');
        } else if (k === 1) {
          addBond(c, s, 'lea', 1);
          addRoute(c, s, 'dawn', 1);
          setFlag(c, s, 'sb:siblings_lea');
          await c.say(A.lea || 'lea', '…분노만으론 못 베어. 그러니까 루드가 지키는 오늘이랑, 내가 열 내일이 계속 부딪히는 거지.', { face: 'sad' });
          addJournal(c, s, '레아는 동생의 선택을 알면서도 봉납탑을 베는 길에 섰다. 남매의 균열 뒤에 각자의 절박함이 있었다.');
        } else {
          addRoute(c, s, 'night', 1);
          setFlag(c, s, 'sb:siblings_pouch');
          giveItemSafe(c, s, 'food_tteok', 1);
          await c.narr('약 봉투 틈에 접힌 간식 쪽지와 따뜻한 떡볶이 꾸러미가 남아 있었다. 둘 중 누구도 주우러 돌아오지 않았다.');
          addJournal(c, s, '남매가 스치고 지나간 자리에 떨어진 약 봉투를 챙겼다. 두 사람 다 동생들을 잊지 않고 있었다.');
        }
      },
    },

    /* 4. 2→3장 */
    {
      id: 'sb_c2_to_blue',
      title: '꺼진 등대의 신호',
      ch: 'c3',
      region: 'blue',
      maps: ['world'],
      actors: [
        { id: 'luce', dx: 34, dy: 0 },
        { id: 'toria', dx: -26, dy: 8 },
      ],
      cond: (s) => hasFlag(s, 'c2_done') && !hasFlag(s, 'c3_octavio'),
      lines: [
        { who: 'narr', text: '산사태 잔해를 넘자 짠바람과 함께 푸른 등불이 세 번, 짧게 명멸했다.' },
        { who: 'luce', text: '거기! 산 넘은 나그네 맞죠? 이쪽이에요, 절벽 발치에 아직 젖은 돌이 남았거든요!', face: 'happy' },
        { who: 'toria', text: '찍, 해무 때문에 앞이 하나도 안 보였는데. 등대 불빛은 왜 안 켜져 있어?', face: 'shock' },
        { who: 'luce', text: '…금서고가 어젯밤 갑자기 봉쇄됐어요. 기사단이 항구에서 나오는 배를 모조리 세워 두는 통에.', face: 'sad' },
        { who: 'luce', text: '등대까지 환하게 켜 두면 레드에서 넘어온 피난선들이 먼저 들키거든요. 그래서 손등불로만 신호를 돌려요.', face: 'normal' },
        { who: 'toria', text: '그럼 대도서관 문어 관장님도 안에 갇힌 거야?', face: 'shock' },
        { who: 'luce', text: '완전히 막힌 건 아니에요. 옥타비오 관장님께 가시려면 항구 경비가 바뀌는 틈을 잘 타셔야 해요.', face: 'smile' },
      ],
      choicePrompt: '해무 사이로 손등불이 한 번 더 깜빡인다.',
      choices: [
        '신호에 맞춰 세 번 손을 흔들어 화답한다',
        '금서고를 봉쇄한 명령서 내용을 묻는다',
        '수색대가 놓친 절벽 해안 샛길을 살핀다',
      ],
      onChoice: async (k, c, s, A) => {
        if (k === 0) {
          addBond(c, s, 'luce', 1);
          addRoute(c, s, 'dawn', 1);
          giveItemSafe(c, s, 'food_udon', 1);
          await c.say(A.luce || 'luce', '히히, 역시 알아채셨네요! 뜨끈한 우동 챙겨 드세요. 바다바람엔 이게 최고예요!', { face: 'happy' });
          addJournal(c, s, '루체의 신호 불빛을 따라 블루 해무 구간을 건넜다. 꺼진 등대는 레드 피난선을 숨기기 위한 배려였다.');
        } else if (k === 1) {
          addRoute(c, s, 'order', 1);
          setFlag(c, s, 'sb:blue_seal_clue');
          giveItemSafe(c, s, 'potion_b', 1);
          await c.say(A.luce || 'luce', '명령서에 「붉은 쇳가루 반입 금지」라고 적혀 있었대요. 블루까지 눈치를 챈 모양이에요.', { face: 'normal' });
          addJournal(c, s, '금서고 봉쇄령에 「붉은 쇳가루 반입 금지」가 적혀 있었다. 파란 물약을 얻어 두었다.');
        } else {
          addRoute(c, s, 'night', 1);
          setFlag(c, s, 'sb:blue_cliff_clue');
          addBuff(s, { tag: 'sb_blue_breeze', haste: 1.12, dur: 90, col: '#7fd8ff' });
          await c.say(A.luce || 'luce', '어라, 그 바위 틈은 저도 몰랐는데! 조수 빠질 때면 바로 도서관 뒷골목으로 이어질 거예요.', { face: 'shock' });
          addJournal(c, s, '해안 절벽 틈에서 도서관 뒷골목으로 통하는 샛길을 발견했다. 바닷바람 덕에 발걸음이 빨라졌다.');
        }
      },
    },

    /* 5. 3→4장 */
    {
      id: 'sb_c3_to_yellow',
      title: '성광 통행세와 참새',
      ch: 'c4',
      region: 'yellow',
      maps: ['world'],
      actors: [
        { id: 'pika', dx: 36, dy: -6 },
        { id: 'toria', dx: -24, dy: 8 },
      ],
      cond: (s) => hasFlag(s, 'ch:c4') && !hasFlag(s, 'c4_goldy'),
      lines: [
        { who: 'narr', text: '옐로 성문에 들어서자마자 쇳소리 섞인 고함이 터졌다. 낡은 짐수레 앞에 징수원이 손바닥을 뻗고 있었다.' },
        { who: 'narr', text: '「성광 통행세! 바퀴 하나에 은화 두 닢, 그림자 값까지 쳐서 셋!」 상인의 입술이 하얗게 떨렸다.' },
        { who: 'toria', text: '찍… 그림자에도 세금을 매겨? 이 동네 해가 너무 쨍해서 제정신이 아닌가 봐.', face: 'angry' },
        { who: 'pika', text: '쉿, 소리 낮춰. 저 아저씨 주머니가 얼마나 두툼한지 몰라서 그래? 그늘 골목 애들 저녁 열 그릇 값이야.', face: 'smirk' },
        { who: 'pika', text: '공짜가 없는 동네니까, 우리도 손끝이 빨라질 수밖에 없거든. 안 그래?', face: 'normal' },
        { who: 'narr', text: '피카의 시선이 경비의 허리띠 지갑을 스쳤다. 황금궁의 거래가 어떤 공기 위에 서 있는지 단숨에 읽혔다.' },
        { who: 'pika', text: '잠깐 눈길만 돌려 줄 수 있으면, 좋은 구경 하나 시켜 줄 수도 있는데.', face: 'smile' },
      ],
      choicePrompt: '성문 앞 실랑이가 커진다.',
      choices: [
        '앞장서서 상인을 감싸며 통행세 시비를 끊는다',
        '규정판을 가리키며 영수증 번호를 따진다',
        '피카에게 눈짓하고 경비의 시선을 반대로 끈다',
      ],
      onChoice: async (k, c, s, A) => {
        if (k === 0) {
          addRoute(c, s, 'dawn', 1);
          addGold(c, s, 35);
          setFlag(c, s, 'sb:yellow_toll_defend');
          await c.narr('주변 상인들이 수군거리자 경비가 혀를 차며 물러났다. 짐수레 주인이 고마움 표시로 동전 몇 닢을 쥐여 주었다.');
          addJournal(c, s, '옐로 성문 앞 성광 통행세 시비에서 상인을 도왔다. 황금궁의 팍팍한 거래 공기가 몸으로 전해졌다.');
        } else if (k === 1) {
          addRoute(c, s, 'order', 1);
          setFlag(c, s, 'sb:yellow_toll_audit');
          giveItemSafe(c, s, 'potion_r', 1);
          await c.narr('「그림자 세」 항목이 규정판 어디에도 없음을 짚자 경비의 얼굴이 굳었다. 상인이 답례로 약병 하나를 건넸다.');
          addJournal(c, s, '성광 통행세의 빈틈을 영수증 규정으로 따져 물었다. 황금궁 회계가 허술하지 않으면서도 억지스럽다는 걸 알았다.');
        } else {
          addBond(c, s, 'pika', 1);
          addRoute(c, s, 'night', 1);
          setFlag(c, s, 'sb:yellow_pika_wink');
          addBuff(s, { tag: 'sb_pika_dash', haste: 1.12, dur: 90, col: '#ffe070' });
          await c.say(A.pika || 'pika', '센스 좋은데! 빚진 건 안 잊어, 참새단 두목 이름으로 약속하지!', { face: 'happy' });
          addJournal(c, s, '성문 통행세 소란 틈에 피카의 눈짓을 받아 주었다. 그늘 참새단과 첫 인연이 트였다.');
        }
      },
    },

    /* 6. 4→5장 */
    {
      id: 'sb_c4_to_purple',
      title: '세린의 그림자',
      ch: 'c5',
      region: 'purple',
      maps: ['world'],
      actors: [
        { id: 'viola', dx: 34, dy: -2 },
        { id: 'toria', dx: -26, dy: 8 },
      ],
      cond: (s) => hasFlag(s, 'ch:c5') && !hasFlag(s, 'c5_viola'),
      lines: [
        { who: 'narr', text: '보랏빛 노을이 걷히지 않는 국경 돌담 앞에서, 라벤더 학원 견습생들의 수군거림이 먼저 들렸다.' },
        { who: 'narr', text: '「세린 선배의 후계자라던데, 꼴이 저래?」「소문만 요란하지, 마법진 한 줄도 못 읽을걸.」' },
        { who: 'viola', text: '시끄러워. 다들 입 닫고 학원으로 돌아가. 평가할 자격도 없는 애들이 떠들기는.', face: 'angry' },
        { who: 'narr', text: '견습생들이 움찔하며 물러나자, 비올라가 지팡이 끝으로 돌바닥을 한 번 톡 쳤다.' },
        { who: 'viola', text: '착각하지 마. 너를 편든 거 아니야. 세린 선배의 후계자인지 아닌지는, 수석인 내가 직접 재 볼 거야.', face: 'smirk' },
        { who: 'toria', text: '찍… 보랏빛 땅은 인사부터 날이 서 있네.', face: 'shock' },
        { who: 'viola', text: '그러니까 학원 안으로 들어올 거면 각오해. 그 이름이 어떤 무게인지, 알고는 있어?', face: 'normal' },
      ],
      choicePrompt: '비올라의 눈빛이 곧게 꽂힌다.',
      choices: [
        '「후계자가 아니라, 내 이름으로 왔어.」',
        '「세린의 기록을 제대로 확인하러 왔다.」',
        '견습생들이 흘린 소문의 출처를 슬쩍 묻는다',
      ],
      onChoice: async (k, c, s, A) => {
        if (k === 0) {
          addBond(c, s, 'viola', 1);
          addRoute(c, s, 'dawn', 1);
          addBuff(s, { tag: 'sb_purple_will', atk: 1.12, dur: 120, col: '#d8a8ff' });
          await c.say(A.viola || 'viola', '…건방진 대답이네. 좋아, 그럼 내 과녁 대결에서 그 이름값을 보여 줘.', { face: 'smirk' });
          addJournal(c, s, '퍼플 국경에서 비올라와 날을 세웠다. 후계자 소문이 아니라 내 이름으로 서겠다고 답했다.');
        } else if (k === 1) {
          addRoute(c, s, 'order', 1);
          setFlag(c, s, 'sb:purple_record_clue');
          giveItemSafe(c, s, 'potion_b', 1);
          await c.say(A.viola || 'viola', '기록을 보겠다고? 흥, 베라 교수님 앞에서도 그렇게 당당하게 말할 수 있겠지. 이거, 마나 떨어지면 마셔.', { face: 'normal' });
          addJournal(c, s, '세린의 기록을 확인하러 왔다는 말에 비올라는 뜻밖에 파란 물약을 건네며 학원으로 이끈 눈치를 보였다.');
        } else {
          addRoute(c, s, 'night', 1);
          setFlag(c, s, 'sb:purple_rumor_clue');
          addBuff(s, { tag: 'sb_purple_step', stamina: 1.25, dur: 120, col: '#c090ff' });
          await c.say(A.viola || 'viola', '…수상한 쪽지가 어젯밤 학원 게시판에 붙었어. 그 소문, 안에서만 돌던 게 아니란 뜻이지.', { face: 'sad' });
          addJournal(c, s, '「세린의 후계자」 소문은 누군가 밤사이 학원 게시판에 붙인 쪽지에서 퍼졌다고 한다.');
        }
      },
    },

    /* 7. 6장 전야 */
    {
      id: 'sb_c6_eve',
      title: '기둥 아래의 그림자',
      ch: 'c6',
      region: 'rainbow',
      maps: ['world'],
      actors: [
        { id: 'chroma', dx: -34, dy: 8 },
        { id: 'graus', dx: 40, dy: -6 },
        { id: 'kairon', dx: 54, dy: -16 },
      ],
      cond: (s) => hasFlag(s, 'ch:c6') && !hasFlag(s, 'c6_finale'),
      lines: [
        { who: 'narr', text: '천년제의 북소리가 광장을 울렸다. 축제 기둥 발치마다 등불이 붉게 번졌지만, 돌틈의 공기만 차가웠다.' },
        { who: 'chroma', text: '어머, 기둥 근처엔 너무 오래 서 있지 말아요. 올해는 자꾸 이상한 바람이 돌거든요…', face: 'sad' },
        { who: 'narr', text: '크로마 위원장이 급히 발걸음을 옮긴 직후, 등불 그림자가 길게 둘로 겹쳐졌다.' },
        { who: 'graus', text: '계산은 끝났습니다. 기둥 심부의 균열이 임계선을 넘었습니다. 봉헌식이 정점에 닿는 순간—', face: 'normal' },
        { who: 'kairon', text: '말이 길다, 부단장. 썩은 들보는 비를 기다려 주지 않는다. 예정대로 해 질 녘에 닫아라.', face: 'closed' },
        { who: 'narr', text: '두 그림자는 소리도 없이 인파 속으로 흩어졌다. 북소리는 여전히 들떴지만, 기둥 안쪽에서 모래 떨어지는 소리가 났다.' },
        { who: 'graus', text: '…손님은 구경만 하십시오. 축제 명부에 없는 이름은 지우기 쉬우니까.', face: 'sharp' },
      ],
      choicePrompt: '무너질 징조가 눈앞에 있다.',
      choices: [
        '기둥 밑동의 균열에 손을 대어 진동을 읽는다',
        '그라우스의 눈을 피하지 않고 조용히 경고한다',
        '인파를 헤치며 기둥 주변 대피로부터 살핀다',
      ],
      onChoice: async (k, c, s, A) => {
        if (k === 0) {
          addRoute(c, s, 'dawn', 1);
          setFlag(c, s, 'sb:c6_crack_clue');
          addBuff(s, { tag: 'sb_c6_brace', def: 0.88, dur: 150, col: '#ffd890' });
          await c.narr('기둥 속이 이미 반쯤 비어 있었다. 언제 주저앉아도 이상하지 않은 진동이 손끝을 쳤다.');
          addJournal(c, s, '천년제 전야, 기둥 밑동이 이미 반쯤 비어 있음을 손끝으로 확인했다. 카이론과 그라우스가 밀담을 나누고 있었다.');
        } else if (k === 1) {
          addRoute(c, s, 'order', 1);
          addBond(c, s, 'cassian', 1);
          setFlag(c, s, 'sb:c6_graus_glare');
          await c.say(A.graus || 'graus', '…배짱 하나는 기특하군. 허나 숫자를 거스른 자가 오래 버틴 기록은 없다.', { face: 'normal' });
          addJournal(c, s, '축제 기둥 아래에서 그라우스의 시선을 정면으로 받아 냈다. 카이론이 직접 움직일 기미가 짙었다.');
        } else {
          addRoute(c, s, 'night', 1);
          addBond(c, s, 'chroma', 1);
          giveItemSafe(c, s, 'potion_r', 1);
          await c.say(A.chroma || 'chroma', '…역시 눈치가 빠르시네요. 무슨 일이 생기면 서쪽 천막 뒤 계단을 꼭 기억해 줘요.', { face: 'sad' });
          addJournal(c, s, '크로마 위원장에게 서쪽 천막 뒤 대피 계단을 미리 확인해 두었다. 축제 분위기가 위태로웠다.');
        }
      },
    },

    /* 8. 6→7장 */
    {
      id: 'sb_c6_aftermath',
      title: '하얗게 센 한 가닥',
      ch: 'c7',
      region: 'white',
      maps: ['world'],
      actors: [
        { id: '$comp', dx: -30, dy: 2 },
        { id: 'toria', dx: 28, dy: 8 },
      ],
      cond: (s) => hasFlag(s, 'c6_done') && !hasFlag(s, 'c7_lumie'),
      lines: [
        { who: 'narr', text: '설원의 첫 찬바람이 뺨을 스친 순간, 함께 걷던 동료가 우뚝 걸음을 멈췄다.' },
        { who: '$comp', text: (s, cid) => cid === 'rud'
          ? '…잠깐 멈춰 봐. 네 관자놀이 옆 머리 한 가닥… 아까까지 분명 그 색이 아니었는데.'
          : cid === 'cassian'
            ? '움직이지 마라. 네 머리칼 한 가닥이 하얗게 세어 버렸다. 천년제 기둥의 반동인가.'
            : cid === 'lyra'
              ? '…어머, 잠깐만요. 눈발이 앉은 줄 알았는데… 아니네요. 머리칼 한 가닥이 하얗게 바랬어요.'
              : '찍! 잠깐! 눈 묻은 줄 알고 털려고 했는데 안 떨어져! 네 머리 한 가닥이 완전히 하얘졌어!' },
        { who: 'narr', text: '손가락으로 쓸어 보아도 색은 돌아오지 않았다. 천년제가 무너지던 그 순간이 몸 위에 각인처럼 남아 있었다.' },
        { who: 'toria', text: '…아프진 않아? 이상하게도 아픈 기색은 없는데, 마음이 철렁해.', face: 'sad' },
        { who: '$comp', text: (s, cid) => cid === 'rud'
          ? '더 나쁜 소식이 있어. 방금 파발이 왔는데, 천년성이 사절단을 모조리 철수시켰대.'
          : cid === 'cassian'
            ? '이걸로 확실해졌다. 스승님은 이제 사절을 보내지 않으신다. 직접 움직이신다는 뜻이다.'
            : cid === 'lyra'
              ? '밤의 전령들이 전해 왔어요. 카이론이 이제 남의 손을 빌리지 않고, 직접 길을 나선대요.'
              : '아까 지나간 파발 말이야, 카이론이 이제 직접 움직이기 시작했대. 진짜 큰일이야!' },
        { who: 'narr', text: '설원 저 너머 종탑이 가느다랗게 울렸다. 유예의 시간이 끝나고 있었다.' },
        { who: 'toria', text: '하얀 땅의 성녀님한테 가야 해. 거기서 답을 못 찾으면… 우리 정말 늦을지도 몰라.', face: 'normal' },
      ],
      choicePrompt: '하얗게 바랜 머리칼 위로 눈이 얹힌다.',
      choices: [
        '「두려워할 틈 없어. 설원 성당으로 서두르자.」',
        '「카이론의 동선부터 짚고 움직이자.」',
        '「하얀 한 가닥은 숨기고 조용히 들어가자.」',
      ],
      onChoice: async (k, c, s, A) => {
        const cid = pickCompanion(s);
        addBond(c, s, cid, 1);
        setFlag(c, s, 'white_hair');
        if (k === 0) {
          addRoute(c, s, 'dawn', 1);
          addBuff(s, { tag: 'sb_after_pace', haste: 1.12, dur: 150, col: '#e8f4ff' });
          await c.say(A[cid] || cid, '그래, 멈춰 서면 더 추워진다. 성당 문이 닫히기 전에 닿자.', { face: 'normal' });
          addJournal(c, s, '천년제 붕괴 후 하얗게 센 머리칼을 동료와 처음 확인했다. 카이론이 직접 움직인다는 소식에 발걸음을 재촉했다.');
        } else if (k === 1) {
          addRoute(c, s, 'order', 1);
          setFlag(c, s, 'sb:kairon_moves_clue');
          await c.say(A[cid] || cid, '사절이 멈춘 건 경계선을 다시 긋는 중이란 뜻이야. 성당 안에서도 말조심하자.', { face: 'closed' });
          addJournal(c, s, '카이론이 사절단을 거둔 사실을 확인하고 동선을 추려 보았다. 설원 성당도 곧 영향권에 들 것이다.');
        } else {
          addRoute(c, s, 'night', 1);
          giveItemSafe(c, s, 'food_bread', 1);
          await c.say(A[cid] || cid, '좋아, 괜히 소문부터 탈 필요는 없지. 이 빵으로 몸 좀 녹이고 움직이자.', { face: 'smile' });
          addJournal(c, s, '바랜 머리칼을 숨기고 설원 성당으로 향하기로 했다. 따뜻한 눈꽃 빵으로 추위를 달랬다.');
        }
      },
    },

    /* 9. 7→8장 */
    {
      id: 'sb_c7_to_gray',
      title: '얼어붙은 배관과 회로 쪽지',
      ch: 'c8',
      region: 'gray',
      maps: ['world'],
      actors: [
        { id: 'toria', dx: -26, dy: 6 },
      ],
      cond: (s) => hasFlag(s, 'c7_done') && !hasFlag(s, 'c8_bolt'),
      lines: [
        { who: 'narr', text: '설원 서쪽 경계에 박힌 굵은 봉납 배관이 서리 속에서 불규칙하게 떨고 있었다.' },
        { who: 'toria', text: '찍! 배관 안쪽은 꽁꽁 얼었는데, 이음새는 왜 이렇게 뜨끈뜨끈해? 터지는 거 아니야?', face: 'shock' },
        { who: 'narr', text: '회색 재가 쌓인 밸브 아래에서 네모나게 접힌 기름종이 한 장이 바람에 나풀거렸다.' },
        { who: 'narr', text: '또박또박한 기계 글씨 — 「N-07 열 편차 14%. 봉납 압력 역전 징후. 볼트 공방 긴급 점검 요망.」' },
        { who: 'toria', text: '「N-07」이면… 혹시 그 공방에 있다는 인형 아이 글씨인가? 일부러 떨어뜨렸나, 아니면 급해서 놓쳤나.', face: 'normal' },
        { who: 'narr', text: '배관 이음매가 다시 한 번 둔하게 울었다. 쇠가 비명을 지르는 쪽은 서쪽 고철 공방이었다.' },
        { who: 'toria', text: '볼트 아저씨한테 이 쪽지부터 보여 주자. 모른 척하기엔 소리가 너무 험악해.', face: 'sad' },
      ],
      choicePrompt: '덜컹거리는 배관 앞에 기름종이가 놓여 있다.',
      choices: [
        '얼어붙은 밸브를 두드려 압력을 조금 빼 준다',
        '쪽지의 회로 수치를 꼼꼼히 외워 둔다',
        '떨어진 기름 자국을 닦아 흔적을 지운다',
      ],
      onChoice: async (k, c, s, A) => {
        if (k === 0) {
          addRoute(c, s, 'dawn', 1);
          setFlag(c, s, 'sb:gray_pipe_clue');
          giveItemSafe(c, s, 'm_ice', 1);
          await c.narr('묵직한 서리가 쩍 갈라지며 배관 울림이 잦아들었다. 부서진 틈에서 맑은 얼음 결정 하나가 굴러떨어졌다.');
          addJournal(c, s, '동결된 봉납 배관의 압력을 낮추고 세피아가 떨어뜨린 회로 쪽지를 챙겼다. 볼트 공방으로 향한다.');
        } else if (k === 1) {
          addBond(c, s, 'bolt', 1);
          addRoute(c, s, 'order', 1);
          setFlag(c, s, 'sb:sepia_memo_clue');
          await c.say(A.toria || 'toria', '14퍼센트, 역전 징후… 찍, 나도 다 외웠어! 볼트 아저씨도 놀라겠지?', { face: 'smile' });
          addJournal(c, s, '세피아(N-07)의 회로 쪽지에 적힌 열 편차 수치를 외워 두었다. 공방 점검이 시급하다.');
        } else {
          addBond(c, s, 'sepia', 1);
          addRoute(c, s, 'night', 1);
          giveItemSafe(c, s, 'm_gear', 1);
          await c.narr('기름 자국 밑에 구겨진 톱니 하나가 걸려 있었다. 세피아가 수리를 서두르다 흘린 듯했다.');
          addJournal(c, s, '배관 밑 기름 자국과 톱니를 정리해 흔적을 감췄다. 세피아의 급박한 흔적이 공방으로 이어진다.');
        }
      },
    },

    /* 10. 8→9장 */
    {
      id: 'sb_c8_to_black',
      title: '하나씩 꺼지는 등불',
      ch: 'c9',
      region: 'black',
      maps: ['world'],
      actors: [
        { id: 'lyra', dx: -30, dy: 4 },
        { id: 'nocturne', dx: 48, dy: -8 },
      ],
      cond: (s) => hasFlag(s, 'c8_done') && !hasFlag(s, 'c9_mid'),
      lines: [
        { who: 'narr', text: '밤의 경계를 넘는 돌계단에서, 길을 밝히던 등불들이 발밑부터 하나씩 차례로 꺼졌다.' },
        { who: 'narr', text: '바람이 불지 않았는데도 불꽃이 스스로 숨을 거두는 듯했다.' },
        { who: 'nocturne', text: '…돌아가라. 불꽃이 네 이름을 아직 기억할 때.', face: 'closed' },
        { who: 'nocturne', text: '어둠은 빚을 갚지 않는다. 한 걸음 더 들면 그림자가 먼저 이름을 부른다.', face: 'normal' },
        { who: 'narr', text: '어둠 속 기척이 멀어진 뒤에도, 리라가 안고 있던 류트 줄 하나가 가늘게 울며 빗나갔다.' },
        { who: 'lyra', text: '…괜찮아요. 여긴 원래… 등불이 자주 꺼지니까요. 그러니까, 놀라지 마요…', face: 'sad' },
        { who: 'narr', text: '항상 부드럽기만 하던 리라의 목소리가 마지막 음절에서 미세하게 떨리고 있었다.' },
        { who: 'lyra', text: '…미드나잇 아저씨한테 먼저 가요. 이 길에선, 너무 오래 멈춰 서지 않는 게 좋아요.', face: 'closed' },
      ],
      choicePrompt: '꺼진 등불 사이로 차가운 정적이 내려앉는다.',
      choices: [
        '리라의 떨리는 손등 위에 조용히 손을 얹는다',
        '어둠을 향해 「숨지 말고 나와」라고 외친다',
        '꺼진 등불 순서를 세며 녹턴이 있던 방향을 잰다',
      ],
      onChoice: async (k, c, s, A) => {
        if (k === 0) {
          addBond(c, s, 'lyra', 2);
          addRoute(c, s, 'night', 1);
          setFlag(c, s, 'sb:black_lyra_hand');
          await c.say(A.lyra || 'lyra', '…손이 따뜻하네요. …고마워요. 덕분에 조금 덜 무서워졌어요.', { face: 'cry' });
          addJournal(c, s, '어둠의 경계에서 등불이 꺼질 때 리라의 목소리가 떨렸다. 말없이 손등을 잡아 주었다.');
        } else if (k === 1) {
          addRoute(c, s, 'dawn', 1);
          setFlag(c, s, 'sb:black_call_nocturne');
          addBuff(s, { tag: 'sb_black_bold', atk: 1.15, dur: 150, col: '#c89eff' });
          await c.narr('메아리만 돌아왔지만, 리라의 어깨에서 굳은 기운이 조금 풀렸다. 어둠을 뚫고 갈 기세가 솟았다.');
          addJournal(c, s, '등불을 끈 녹턴의 경고에 맞서 정면으로 이름을 불렀다. 밤의 성에 들어서기 전 기세가 단단해졌다.');
        } else {
          addBond(c, s, 'nocturne', 1);
          addRoute(c, s, 'order', 1);
          setFlag(c, s, 'sb:black_lantern_clue');
          await c.narr('불이 꺼진 간격은 정확히 세 걸음씩이었다. 녹턴은 경고하면서도 등불 사이로 빠져나갈 틈을 남겨 두었다.');
          addJournal(c, s, '등불이 꺼진 순서로 녹턴의 위치를 쟀다. 막으려면서도 퇴로를 비워 둔 묘한 흔적이었다.');
        }
      },
    },

    /* 11. 9→10장 */
    {
      id: 'sb_c9_rocket_brief',
      title: '닫힌 사다리와 무한호',
      ch: 'c10',
      region: 'colorful',
      maps: ['world'],
      actors: [
        { id: 'astel', dx: -32, dy: -2 },
        { id: 'bolt', dx: 34, dy: -2 },
      ],
      cond: (s) => hasFlag(s, 'c9_done') && !hasFlag(s, 'c10_pyros'),
      lines: [
        { who: 'narr', text: '하늘 끝 흑점이 눈에 보일 만큼 부풀어 올랐다. 봉납탑의 빛줄기가 땅으로 흐르지 못하고 거꾸로 역류했다.' },
        { who: 'astel', text: '관측표를 덮어 둔 지 오래지만… 이건 숫자가 비명을 지르고 있네. 사다리가 위에서 물리적으로 잠겼어.', face: 'shock' },
        { who: 'bolt', text: '쓸데없는 말은 줄인다. 마법으로도, 기사단 대열로도 닫힌 궤도 격벽은 못 뚫어.', face: 'normal' },
        { who: 'bolt', text: '강제로 찢고 오를 추진력이 필요한데, 대륙에 그 계산을 끝까지 밀어붙인 미친놈이 딱 하나 있지.', face: 'smirk' },
        { who: 'astel', text: '알록달록 곶의 피로스 박사… 사십 해째 깎아 온 로켓 「무한호」. 그게 하늘로 가는 유일한 수단이야.', face: 'normal' },
        { who: 'bolt', text: '연료랑 점화 회로가 버틸지는… 가 봐야 안다. 그래도 앉아서 역류에 휩쓸리는 것보단 낫지.', face: 'closed' },
        { who: 'astel', text: '서둘러 주게. 흑점이 지금 속도로 번지면, 계산상 다음 봉납 주기엔 궤도 자체가 닫혀 버려.', face: 'sad' },
      ],
      choicePrompt: '역류하는 탑 소리가 귓가에 울린다.',
      choices: [
        '「무한호 연료 보강부터 도와줄게.」',
        '아스텔의 궤도 오차표를 끝까지 점검한다',
        '「발사할 때 흑점 시선을 돌릴 미끼가 필요해.」',
      ],
      onChoice: async (k, c, s, A) => {
        if (k === 0) {
          addBond(c, s, 'bolt', 1);
          addRoute(c, s, 'dawn', 1);
          giveItemSafe(c, s, 'm_powder', 2);
          await c.say(A.bolt || 'bolt', '제법이군. 예비 화약 두 묶음 챙겨 가. 피로스 녀석한테 주면 두 눈이 뒤집힐 거다.', { face: 'smirk' });
          addJournal(c, s, '흑점 팽창과 탑 역류를 막기 위해 아스텔·볼트와 회동했다. 하늘로 오를 유일한 수단은 피로스의 무한호다.');
        } else if (k === 1) {
          addBond(c, s, 'astel', 1);
          addRoute(c, s, 'order', 1);
          setFlag(c, s, 'sb:rocket_orbit_clue');
          await c.say(A.astel || 'astel', '…고맙네. 나 혼자였으면 자꾸 천년력 993년 밤으로 계산이 미끄러졌을 거야.', { face: 'smile' });
          addJournal(c, s, '아스텔의 궤도 오차표를 점검하며 무한호 진입 각도를 확인했다. 피로스 공방으로 향한다.');
        } else {
          addRoute(c, s, 'night', 1);
          giveItemSafe(c, s, 'm_star', 1);
          addBuff(s, { tag: 'sb_rocket_focus', haste: 1.15, dur: 180, col: '#ff9ae0' });
          await c.say(A.bolt || 'bolt', '미끼라. 나쁘지 않은 발상이군. 이 별 부스러기로 신호탄을 만들면 잠깐은 시선을 끌 수 있다.', { face: 'normal' });
          addJournal(c, s, '발사 때 흑점의 시선을 돌릴 미끼로 별 부스러기를 챙겼다. 알록달록 곶으로 서두른다.');
        }
      },
    },

    /* 12. 11→12장 */
    {
      id: 'sb_c11_ascent',
      title: '열한 분의 숨',
      ch: 'c12',
      region: 'sky',
      maps: ['station', 'astra', 'world'],
      actors: [
        { id: '$comp', dx: -28, dy: 4 },
      ],
      cond: (s) => hasFlag(s, 'c11_done') && !hasFlag(s, 'c12_kairon'),
      lines: [
        { who: 'narr', text: '천휘로 이어지는 빛의 사다리. 열한 분의 상승 동안, 아래쪽 이리스 대륙이 손바닥만 하게 잦아들었다.' },
        { who: 'narr', text: '거센 바람도, 봉납탑의 굉음도 닿지 않는 고요. 심장 소리만 귓가에 또렷하게 울렸다.' },
        { who: '$comp', text: (s, cid) => cid === 'lyra'
          ? '…이제 정말 얼마 안 남았네요. 다리에 힘 안 풀리게, 잠깐만 숨 좀 고르고 가요.'
          : cid === 'rud'
            ? '확률 같은 건 이제 안 셀래. 그냥 여기까지 같이 올라온 게, 내 계산보다 훨씬 나은 결과였어.'
            : cid === 'cassian'
              ? '스승님 앞에 서면 검을 뽑기 전에 물어라. 너라면… 그래, 늘 먼저 묻던 그 버릇대로.'
              : '찍… 엄청 높다. 그래도 하나도 안 무서워. 네가 옆에 있으니까, 딱 이만큼만 숨 고르자.' },
        { who: 'narr', text: '문이 열리면 카이론이 기다린다. 돌아가기 위해, 대륙에 두고 온 단 한 사람을 떠올려 본다.' },
        { who: '$comp', text: () => '잊으면 안 될 얼굴이 하나쯤은 있겠지. 그 사람한테 돌아가겠다고, 여기서 한 번만 정해 둬.' },
        { who: 'narr', text: '수정벽 너머에서 황금빛 숨결이 느리게 차올랐다. 마지막 계단이 발끝에 닿고 있었다.' },
      ],
      choicePrompt: '마지막 문 앞에서 떠올릴 사람.',
      choices: [
        '에벨린 할머니 — 오두막 문 앞의 등불',
        '노아와 마을 아이들 — 다시 피어날 색채',
        '함께 걸어온 모든 이름들 — 부서진 탑 너머로',
      ],
      onChoice: async (k, c, s, A) => {
        const cid = pickCompanion(s);
        if (k === 0) {
          addBond(c, s, 'evelyn', 1);
          setFlag(c, s, 'sb:ascent_anchor', 'evelyn');
          addBuff(s, { tag: 'sb_resolve', def: 0.82, warm: 1, dur: 600, col: '#9ee8a0' });
          await c.say(A[cid] || cid, '할머니가 문 열어 두고 계실 거야. 그 등불 꺼지기 전에 꼭 돌아가자.', { face: 'smile' });
          addJournal(c, s, '천휘로 오르는 11분 동안 에벨린 할머니를 떠올렸다. 흔들리지 않는 수호의 결의가 몸을 감쌌다.');
        } else if (k === 1) {
          addBond(c, s, 'noah', 1);
          setFlag(c, s, 'sb:ascent_anchor', 'noah');
          addBuff(s, { tag: 'sb_resolve', haste: 1.15, stamina: 1.35, dur: 600, col: '#bfe8ff' });
          await c.say(A[cid] || cid, '아이들이 그릴 내일은 잿빛이 아닐 거야. 그 약속을 지키러 가자.', { face: 'happy' });
          addJournal(c, s, '천휘로 오르는 길에 노아와 아이들을 떠올렸다. 가볍고 질긴 질주의 결의가 깃들었다.');
        } else {
          addBond(c, s, 'toria', 1);
          setFlag(c, s, 'sb:ascent_anchor', 'all');
          addBuff(s, { tag: 'sb_resolve', atk: 1.18, def: 0.88, dur: 600, col: '#ffe88a' });
          await c.say(A[cid] || cid, '그래, 우리가 기억하는 이름들이 곧 우리 칼이고 방패야. 문 열자.', { face: 'smile' });
          addJournal(c, s, '천휘로 오르는 길에 함께 걸어온 모든 이름을 떠올렸다. 공방이 단단해지는 결의가 차올랐다.');
        }
      },
    },
  ];

  /* ───────── 실행기 ───────── */
  async function executeScene(sc, rawCtx, opts) {
    opts = opts || {};
    const fast = !!opts.fast;
    const s = S();
    if (!s || !sc) return { ok: false, reason: 'missing' };
    if (opts.respectOnce && hasFlag(s, 'sb:' + sc.id)) return { ok: false, reason: 'already_seen' };

    const c = makeSafeCtx(rawCtx);
    const spawned = [];
    const actorMap = {};
    const useFade = !fast && !isHeadless() && typeof c.fade === 'function';
    let fadedOut = false;

    try {
      if (!fast && c.lock) c.lock(true);
      if (useFade) {
        try { await c.fade(true, { sec: 0.22 }); fadedOut = true; } catch (_) { /* 무시 */ }
      }
      if (!fast && c.cinema) {
        try { await c.cinema(true); } catch (_) { /* 무시 */ }
      }

      // 배우 배치 (noEnter: true + c.move 일관 사용)
      for (const spec of (sc.actors || [])) {
        const realId = spec.id === '$comp' ? pickCompanion(s) : aliasId(spec.id);
        if (actorMap[realId]) continue;
        const ent = spawnActor(c, spawned, realId, spec.dx, spec.dy, fast);
        if (ent) actorMap[realId] = ent;
      }

      if (useFade && fadedOut) {
        try { await c.fade(false, { sec: 0.25 }); fadedOut = false; } catch (_) { /* 무시 */ }
      }

      // 각 배우 걸어 들어오기
      if (!fast) {
        for (const ent of Object.values(actorMap)) {
          await walkIn(c, ent, fast);
        }
      }

      if (!fast && c.banner) c.banner(sc.title, '인과 브릿지', 1.8);
      if (!fast && c.wait) await c.wait(0.2);

      // 대사 / 서술
      for (const ln of sc.lines) {
        const text = resolveText(ln.text, s);
        if (ln.who === 'narr') {
          await c.narr(text);
        } else {
          const speaker = resolveWho(ln.who, actorMap, s);
          const opt = ln.face ? { face: ln.face } : undefined;
          await c.say(speaker, text, opt);
        }
      }

      // 선택지 1개
      let chosen = 0;
      if (typeof opts.choiceIndex === 'number' && opts.choiceIndex >= 0 && opts.choiceIndex < sc.choices.length) {
        chosen = opts.choiceIndex;
      } else if (typeof c.choice === 'function') {
        const res = await c.choice(sc.choicePrompt || null, sc.choices.slice());
        if (typeof res === 'number' && res >= 0 && res < sc.choices.length) chosen = res;
      }

      setFlag(c, s, 'sb:' + sc.id, true);
      setFlag(c, s, 'sb:' + sc.id + ':c', chosen);
      if (typeof sc.onChoice === 'function') {
        await sc.onChoice(chosen, c, s, actorMap);
      }

      // 퇴장 걷기
      if (!fast) {
        for (const ent of Object.values(actorMap)) {
          await walkOut(c, ent, fast);
        }
      }

      s.sbLast = s.t || 0;
      return {
        ok: true,
        id: sc.id,
        title: sc.title,
        choice: chosen,
        lineCount: sc.lines.length,
        flag: 'sb:' + sc.id,
      };
    } finally {
      if (useFade && fadedOut) {
        try { await c.fade(false, { sec: 0.2 }); } catch (_) { /* 무시 */ }
      }
      cleanupTempActors(spawned);
      if (!fast && c.cinema) {
        try { await c.cinema(false); } catch (_) { /* 무시 */ }
      }
      if (!fast && c.lock) {
        try { c.lock(false); } catch (_) { /* 무시 */ }
      }
    }
  }

  /* ───────── 공개 SCENES 배열 & API ───────── */
  const SCENES = RAW_SCENES.map((sc) => ({
    id: sc.id,
    title: sc.title,
    ch: sc.ch,
    region: sc.region,
    maps: sc.maps ? sc.maps.slice() : ['world'],
    lines: sc.lines,
    lineCount: sc.lines.length,
    choicePrompt: sc.choicePrompt,
    choices: sc.choices.slice(),
    cond: sc.cond,
    run: (c, opts) => executeScene(sc, c, opts),
  }));

  const BY_ID = Object.fromEntries(SCENES.map((sc) => [sc.id, sc]));

  function list(s) {
    const st = s || S();
    return SCENES.map((sc) => ({
      id: sc.id,
      title: sc.title,
      ch: sc.ch,
      region: sc.region,
      lineCount: sc.lineCount,
      seen: !!(st && st.flags && st.flags['sb:' + sc.id]),
      eligible: !!(st && sc.cond(st)),
    }));
  }

  function available(s) {
    const st = s || S();
    if (!st) return [];
    return SCENES.filter((sc) => !hasFlag(st, 'sb:' + sc.id) && sc.cond(st));
  }

  async function play(id, c, opts) {
    const sc = BY_ID[id];
    if (!sc) return { ok: false, reason: 'not_found', id };
    return sc.run(c, opts);
  }

  /* ───────── 자연 자동 발동 (ST.onTick) ───────── */
  let idleSinceScript = 0;
  let lastTriggerAt = -999;

  ST.onTick.push((dt) => {
    if (isHeadless()) return;
    const s = S(), Wd = W(), p = Wd && Wd.player, m = Wd && Wd.map;
    if (!s || !Wd || !p || !m) { idleSinceScript = 0; return; }
    const sc = G.script || {};
    const busy = !!(sc.running || sc.busy || (sc.queue && sc.queue.length));
    const blocked = !!(s.duel || p.state === 'dead' || p.swimming || p.state === 'swim'
      || (G.game && G.game.scene && G.game.scene !== 'play')
      || (G.ui && G.ui.blocking && G.ui.blocking())
      || ST.staging);
    if (busy || blocked) {
      idleSinceScript = 0;
      return;
    }
    if (!isCalm()) {
      idleSinceScript = Math.min(idleSinceScript, 2);
      return;
    }
    idleSinceScript += (dt || 0);
    const now = s.t || 0;
    if (idleSinceScript < COOLDOWN_SEC) return;
    if (now - Math.max(lastTriggerAt, s.sbLast || -999) < COOLDOWN_SEC) return;

    const mid = mapIdNow();
    const reg = regionNow();
    const hit = SCENES.find((item) => {
      if (hasFlag(s, 'sb:' + item.id)) return false;
      if (!item.cond(s)) return false;
      if (item.maps && item.maps.length && mid && !item.maps.includes(mid)) return false;
      if (mid === 'world' && item.region && item.region !== 'sky' && reg && reg !== item.region) return false;
      return true;
    });
    if (!hit) return;

    idleSinceScript = 0;
    lastTriggerAt = now;
    if (typeof sc.run === 'function') {
      sc.run(async (c) => {
        await hit.run(c, { fast: false, respectOnce: true });
      });
    }
  });

  G.storyBridges = {
    version: VERSION,
    SCENES,
    list,
    available,
    play,
  };
})();
