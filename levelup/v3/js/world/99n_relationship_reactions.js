/* 관계 반응 · 실시간 NPC 행동 변화 · 선물/교류 · 전투 인연 난입 시스템 (G.relReact)
   1) 주요 인물 21인 5단계 관계 등급 tierOf(s, cid) — bolt/volt 별칭 · 가치관 갈등(tense) 판정
   2) W().update 안전 체이닝: 근접(88px) 등급별 행동 변화(시선/이모트/접근/말풍선) + 동료↔주요 NPC 근접(96px) 교차 담소(45초 쿨타임)
   3) NPC.prototype.use 안전 체이닝: 인연 배지 badgeInfo(s, cid), 등급별 인사말, 깊이 이야기 나누기, 다른 인물 이야기 묻기, 선물 건네기, 인연의 도움 받기(Tier 2+)
   4) C.update / C.hurtMod / C.onComboCheck / C.onPerfect 안전 체이닝: 전투 인연 난입 triggerCombatAssist(kind, ctx) (45초 공용 쿨타임)
   5) G.st.derive 안전 체이닝: 인연의 도움 버프(mag/crit/gold/regen/cdMul) 실효 반영
   6) 세이브 안전(신규 s.* 지연 초기화) · Headless 안전(G.cine.bubble/G.hud.showAssistCallout 가드) · 캔버스 UI 0건 */
(function () {
  'use strict';
  const G = globalThis.G;
  if (!G) return;

  const D = G.data = G.data || {};
  const C = G.combat;
  const W = () => G.world;
  const S = () => G.state;
  const U = G.u || {
    dist: (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay),
    dir4: (dx, dy, def) => (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? (def || 'down') : Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up')),
    norm: (dx, dy) => { const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; },
    pick: (a) => a[Math.floor(Math.random() * a.length)],
  };
  const sfx = (k) => { if (G.audio && typeof G.audio.sfx === 'function') { try { G.audio.sfx(k); } catch (_) { /* 안전 무시 */ } } };
  const toast = (msg, kind) => { if (G.ui && typeof G.ui.toast === 'function') { try { G.ui.toast(msg, kind || 'gold'); } catch (_) { /* 안전 무시 */ } } };

  /* ───────── 21인 명부 & 5단계 등급 정의 ───────── */
  const ROSTER = [
    'evelyn', 'toria', 'noah', 'volkan', 'rud', 'lea', 'luce',
    'cassian', 'yana', 'viola', 'lumie', 'edel', 'sepia', 'bolt',
    'lyra', 'midnight', 'nocturne', 'goldy', 'vera', 'hemia', 'pika',
  ];
  const ROSTER_SET = new Set(ROSTER);

  const TIERS = [
    { tier: 0, label: '낯섦',     color: '#968ea8' },
    { tier: 1, label: '안면',     color: '#a4c8ec' },
    { tier: 2, label: '신뢰',     color: '#f0cc6e' },
    { tier: 3, label: '깊은 유대', color: '#ff9ec4' },
    { tier: 4, label: '서약',     color: '#6fd8ff' },
  ];

  const DARK_ABYSS = new Set([
    'pond', 'mirror', 'crown', 'ate_vein', 'bell5', 'a1_sip',
    'abyss_ember', 'abyss_chalice',
    'dilemma_red_push', 'dilemma_blue_smuggle', 'dilemma_yellow_sell', 'dilemma_gray_wipe',
  ]);

  const TENSE_COLOR = '#e85d6b';
  const CHECK_INTERVAL = 0.25;
  const PAIR_COOLDOWN = 45;
  const ASSIST_COOLDOWN = 45;
  const DAY_SECONDS = 300;
  const PROX_DIST = 88;
  const PAIR_DIST = 96;

  /* ───────── 공통 유틸 ───────── */
  function aliasId(id) {
    return id === 'volt' ? 'bolt' : id;
  }
  function ensureState(s) {
    if (!s) return null;
    if (!s.bond || typeof s.bond !== 'object') s.bond = {};
    if (!s.flags || typeof s.flags !== 'object') s.flags = {};
    if (!s.route || typeof s.route !== 'object') s.route = { dawn: 0, order: 0, night: 0 };
    if (!s.abyss || typeof s.abyss !== 'object') s.abyss = {};
    if (!s.inv || typeof s.inv !== 'object') s.inv = {};
    if (!Array.isArray(s.buffs)) s.buffs = [];
    if (!s.giftsGiven || typeof s.giftsGiven !== 'object') s.giftsGiven = {};
    if (!s.relBoons || typeof s.relBoons !== 'object') s.relBoons = {};
      if (!s.settings || typeof s.settings !== 'object') s.settings = {};
      if (s.settings.bondAssist === undefined) s.settings.bondAssist = true;
    return s;
  }
  function bondOf(s, cid) {
    if (!s || !s.bond) return 0;
    const real = aliasId(cid);
    if (real === 'bolt') return Math.max(Number(s.bond.bolt || 0), Number(s.bond.volt || 0));
    return Number(s.bond[real] || 0);
  }
  function setBondAdd(s, cid, delta) {
    ensureState(s);
    const real = aliasId(cid);
    const cur = bondOf(s, real);
    const next = Math.max(0, Math.min(10, cur + delta));
    s.bond[real] = next;
    return next;
  }
  function metOf(s, cid) {
    if (!s || !s.flags) return false;
    const real = aliasId(cid);
    if (real === 'bolt') return !!(s.flags['met:bolt'] || s.flags['met:volt']);
    return !!s.flags['met:' + real];
  }
  function awkOf(s, cid) {
    if (!s || !s.flags) return false;
    const real = aliasId(cid);
    if (real === 'bolt') return !!(s.flags['awk:bolt'] || s.flags['awk:volt']);
    return !!s.flags['awk:' + real];
  }
  function evtDone(s, pairId) {
    return !!(s && s.flags && s.flags['rel_evt:' + pairId]);
  }
  function darkAbyssCount(s) {
    if (!s || !s.abyss) return 0;
    return Object.keys(s.abyss).filter((k) => DARK_ABYSS.has(k)).length;
  }
  function hasResonancePair(s, cid) {
    const rw = G.relWeb;
    if (!rw || !Array.isArray(rw.PAIRS) || typeof rw.stateOf !== 'function') return false;
    const real = aliasId(cid);
    for (const p of rw.PAIRS) {
      if (aliasId(p.a) !== real && aliasId(p.b) !== real) continue;
      try {
        if (rw.stateOf(s, p.id) === 'resonance') return true;
      } catch (_) { /* 무시 */ }
    }
    return false;
  }
  function dayKey(s) {
    if (s && s.day != null) return 'd:' + s.day;
    return 't:' + Math.floor(((s && s.t) || 0) / DAY_SECONDS);
  }
  function heroName(s) {
    return (s && s.name) || '아린';
  }
  function charName(cid) {
    const real = aliasId(cid);
    const c = G.cast && typeof G.cast.get === 'function' ? G.cast.get(real) : null;
    if (c && c.name) return c.name;
    const FALLBACK = {
      evelyn: '에벨린 할머니', toria: '토리아', noah: '노아', volkan: '볼칸 아저씨',
      rud: '루드', lea: '레아', luce: '루체', cassian: '카시안', yana: '야나',
      viola: '비올라', lumie: '성녀 루미에', edel: '에델', sepia: '세피아',
      bolt: '강철공 볼트', lyra: '리라', midnight: '미드나잇', nocturne: '그림자 녹턴',
      goldy: '금화왕 골디', vera: '베라 교수', hemia: '헤미아', pika: '피카',
    };
    return FALLBACK[real] || real;
  }
  function shortName(cid) {
    return charName(cid).replace(/\s*(할머니|아저씨|박사|이장|관장|성녀|강철공|그림자|교수|금화왕)\s*/g, '').trim() || charName(cid);
  }
  function charColor(cid) {
    const real = aliasId(cid);
    const c = G.cast && typeof G.cast.get === 'function' ? G.cast.get(real) : null;
    return (c && c.color) || '#f0cc6e';
  }
  function oppDir(dx, dy, def) {
    return U.dir4(-dx, -dy, def || 'up');
  }
  function resolveCid(npcOrId) {
    if (!npcOrId) return null;
    if (typeof npcOrId === 'string') {
      const a = aliasId(npcOrId);
      if (ROSTER_SET.has(a)) return a;
      for (const id of ROSTER) {
        if (charName(id) === npcOrId || shortName(id) === npcOrId) return id;
      }
      return null;
    }
    if (npcOrId.cid) {
      const a = aliasId(npcOrId.cid);
      if (ROSTER_SET.has(a)) return a;
    }
    if (npcOrId.name) {
      for (const id of ROSTER) {
        if (charName(id) === npcOrId.name || shortName(id) === npcOrId.name) return id;
      }
    }
    return null;
  }
  function isQuestMarked(npc) {
    if (!npc || !npc.mark) return false;
    try {
      const m = typeof npc.mark === 'function' ? npc.mark() : npc.mark;
      return m === '!';
    } catch (_) { return false; }
  }
  function bubbleSafe(ent, text, opt) {
    if (!ent || !text) return;
    ent._lastBubble = text;
    if (G.cine && typeof G.cine.bubble === 'function') {
      try { G.cine.bubble(ent, text, opt || { life: 2.4 }); } catch (_) { /* Headless 안전 */ }
    }
  }
  function addBuff(s, id, spec) {
    ensureState(s);
    const now = s.t || 0;
    s.buffs = s.buffs.filter((b) => b && b.until > now && b._relId !== id);
    s.buffs.push(Object.assign({ _relId: id, until: now + 180 }, spec));
  }

  /* ───────── 1) 21인 5단계 관계 등급 tierOf & 배지 ───────── */
  function tierOf(s, cid) {
    const real = aliasId(cid);
    const b = bondOf(s, real);
    const met = metOf(s, real);
    const awk = awkOf(s, real);
    const res = hasResonancePair(s, real);

    let tier = 0;
    if (b >= 6 || awk || res) tier = 4;
    else if (b >= 4) tier = 3;
    else if (b >= 2) tier = 2;
    else if (met || b >= 1) tier = 1;
    else tier = 0;

    const tm = TIERS[tier];
    const r = (s && s.route) || {};
    const fl = (s && s.flags) || {};
    const darkN = darkAbyssCount(s);
    let tense = false;
    let tenseReason = '';

    if (darkN >= 3 && !fl['reconcile:' + real]) {
      tense = true;
      tenseReason = '심연의 유혹';
    } else if (real === 'cassian' && (r.dawn || 0) >= 3 && (r.dawn || 0) > (r.order || 0) + 1 && !evtDone(s, 'cassian_lea') && b < 4) {
      tense = true;
      tenseReason = '새벽단 편향';
    } else if (real === 'lea' && (r.order || 0) >= 3 && (r.order || 0) > (r.dawn || 0) + 1 && !evtDone(s, 'cassian_lea') && b < 4) {
      tense = true;
      tenseReason = '기사단 편향';
    } else if ((real === 'lumie' || real === 'evelyn') && darkN >= 1 && b < 5 && !fl['reconcile:' + real]) {
      tense = true;
      tenseReason = '어두운 기운';
    }

    return {
      tier,
      label: tm.label,
      bond: b,
      color: tense ? TENSE_COLOR : tm.color,
      baseColor: tm.color,
      tense,
      tenseReason,
    };
  }

  function badgeInfo(s, cid) {
    const real = resolveCid(cid);
    if (!real) return null;
    const info = tierOf(s, real);
    const text = info.tense
      ? '경계 · ' + info.label
      : (info.tier === 0 ? info.label : info.label + ' ♥' + info.bond);
    return {
      text,
      color: info.color,
      tier: info.tier,
      tense: info.tense,
    };
  }

  /* ───────── 21인 캐릭터별 대사·반응·선물·은혜 데이터 ───────── */
  const CHAR_DATA = {
    evelyn: {
      tenseLine: '…네 소맷자락에서 서늘한 그늘 냄새가 나는구나. 잠시 거리를 두자.',
      t1Line: '길 조심하고 다니거라.',
      t2Line: (h) => h + ', 밥은 제때 챙겨 먹었느냐?',
      t3Line: (h) => '아이구, ' + h + '! 얼른 오너라, 따뜻한 찻물이 막 끓었단다.',
      deep: {
        0: ['그린 마을의 바람은 늘 느리게 흐른단다. 급하게 뛰는 아이일수록 발밑 돌뿌리를 못 보지.', '네 눈빛이 낯설지 않으면서도 아직 어리구나. 우선 마을 사람들의 이름부터 외워 두거라.'],
        1: ['약초 바구니가 묵직할 때마다 옛날 생각에 허리가 쑤시는구나.', '봉납탑 그림자가 들판까지 길어지는 날엔, 괜히 창고 문부터 한 번 더 걸어 잠그게 된다.', '너는 다치지 말고 돌아와야 한다. 이 할미 잔소리를 오래 듣고 싶지 않거든.'],
        2: ['네가 가져온 소식 덕분에 마을 노인네들 표정이 한결 펴졌구나.', '젊은 시절엔 「초록의 창」이란 별명도 있었지만… 지금은 아이들 감기 달래는 약초꾼이면 족하다.', '혹시 마음이 무거운 밤이 오면, 굳이 혼자 삭이지 말고 부엌 문을 두드리거라.'],
        3: ['솔직히 말하마. 네가 떠날 때마다 낡은 창대를 한 번씩 닦아 본단다. 혹시라도 네 뒤를 받쳐 줄 일이 생길까 싶어서.', '세상을 구하는 것보다 먼저, 돌아올 집이 따뜻해야 싸움도 끝이 나는 법이야.', '내 손으로 빚은 약초죽은 언제든 데워 놓을 테니, 숨 찰 땐 꼭 돌아오너라.'],
        4: ['천 년의 세월이 흔들려도, 우리가 지켜 온 작은 뜰의 향기만큼은 사라지지 않을 게다.', '이제는 창을 들지 않아도 네 걸음 안에 내 바람이 깃들어 있는 것 같구나.', '살아서, 웃으면서, 이 할미에게 여정의 끝을 들려주거라. 그게 내 마지막 서약이다.'],
      },
      fav: ['m_seed', 'food_corn'],
      like: ['potion_r', 'food_bread', 'food_udon'],
      favReply: '허허, 네가 이걸 챙겨 온 게냐! 어릴 적 들판 향기가 그대로 남아 있구나. 고맙다, 정말 고마워.',
      likeReply: '마음이 참 곱구나. 잘 받아서 아껴 쓰마.',
      rejectReply: '에고, 이 할미한텐 이런 물건은 너무 버겁구나. 네 가방에 도로 챙겨 두거라.',
      boon: { title: '약초죽과 재생의 온기', line: '체력을 모두 채우고 3분간 재생 기운을 부여했다.', col: '#8ae08a', fn: (s, d) => { s.hp = d.hpMax; addBuff(s, 'evelyn', { regen: 1.2, name: '에벨린의 약초죽', until: (s.t || 0) + 180 }); } },
    },
    toria: {
      tenseLine: '…어라? 오늘 네 기운, 왠지 좀 무섭다.',
      t1Line: '야, 다음엔 나도 데려가!',
      t2Line: (h) => h + '! 좋은 바람 불어온다!',
      t3Line: (h) => h + '! 헤헤, 기다렸다고! 같이 뛰자!',
      deep: {
        0: ['흥, 너 걸음이 생각보다 느린데? 숲에서는 먼저 뛰는 쪽이 이기는 거야!', '그래도 눈빛은 나쁘지 않네. 도토리 숨긴 자리 알고 싶으면 좀 더 친해져 봐.'],
        1: ['다들 나더러 하늘다람쥐가 왜 오래 못 나냐고 놀리는데, 난 나뭇가지 위가 더 좋아!', '바람 냄새가 바뀌는 게 느껴져? 오늘은 서쪽에서 달콤한 꽃내음이 와.'],
        2: ['있지, 네 옆에 있으면 혼자 구름 구경할 때보다 열 배는 재밌어!', '어릴 적 폭풍우 때 날개막을 다친 뒤로 높은 절벽이 조금 무서웠거든… 근데 요즘은 좀 괜찮아.'],
        3: ['약속해 줘! 이 싸움이 끝나면 가장 높은 언덕에 올라가서 같이 구름 끝까지 바람을 타는 거야.', '네 어깨에 올라타서 내려다보는 풍경이 세상에서 제일 든든하더라.', '혹시 위험해지면 내가 먼저 달려가서 네 앞을 튼다!'],
        4: ['우리 이제 진짜 한 팀이지? 네 발자국 소리만 들어도 무슨 기분인지 다 알 것 같아!', '넘어져도 괜찮아. 바람이 불면 다시 튀어 오르면 되잖아!', '내 깃털이 닿는 끝까지, 언제든 네 단짝으로 함께 달릴게!'],
      },
      fav: ['food_corn', 'm_seed'],
      like: ['food_bread', 'm_cloud', 'm_cloth'],
      favReply: '우와아! 이거 진짜 내가 제일 좋아하는 거잖아! 넌 역시 내 단짝 중의 단짝이야!',
      likeReply: '헤헤, 고마워! 아껴 두었다가 배고플 때 꼭 먹을게.',
      rejectReply: '으음, 이건 내 주머니엔 안 어울리네. 네가 더 잘 쓸 수 있을 거야!',
      boon: { title: '바람 타는 기력', line: '기력 회복 속도를 높이고 여분의 빵을 챙겨 주었다.', col: '#f0b070', fn: (s) => { addBuff(s, 'toria', { stamina: 1.35, name: '토리아의 바람', until: (s.t || 0) + 180 }); if (D.ITEMS && D.ITEMS.food_corn) s.inv.food_corn = (s.inv.food_corn || 0) + 1; } },
    },
    noah: {
      tenseLine: '…어딘가 조금 차가운 바람이 부는 것 같아요.',
      t1Line: '조심해서 다녀오세요.',
      t2Line: (h) => h + '님, 오늘도 밝으시네요.',
      t3Line: (h) => h + '님! 돌아오실 줄 알고 창가에서 기다렸어요!',
      deep: {
        0: ['안녕하세요… 저는 오래 못 걸어서, 여기서 구름 모양을 외우며 하루를 보내요.', '멀리서 오신 분 같은데, 이 마을 들판 냄새가 괜찮으신가요?'],
        1: ['머리끝이 조금씩 바래질 때마다 별자리에 새 이름을 붙여 주곤 해요. 그러면 무섭지 않거든요.', '동네 아이들이 잠들기 전에 꼭 제 이야기를 들으러 와요. 덕분에 저도 덜 외로워요.'],
        2: ['돌아오실 때마다 마을 공기가 따뜻해지는 게 느껴져요. 이상하죠?', '병이 조금 힘들 때도 있지만, 내일 또 이야기를 들을 생각에 참고 견뎌요.'],
        3: ['있잖아요… 사실 저, 언젠가 제 두 발로 들판 끝까지 걸어 보고 싶어요.', '해가 지기 전에 바람이 부는 언덕에서, 당신과 나란히 숨을 크게 들이마셔 보고 싶어요.', '그날이 올 때까지, 저는 절대 먼저 포기하지 않을게요.'],
        4: ['당신이 열어 준 여명 덕분에, 제 머리끝에도 다시 온기가 머무는 것 같아요.', '이젠 밤이 와도 무섭지 않아요. 당신이라는 별이 늘 제 쪽을 비춰 주고 있으니까요.', '우리 꼭, 끝까지 웃으면서 걸어가요.'],
      },
      fav: ['m_star', 'food_bread'],
      like: ['food_corn', 'potion_r', 'm_cloud'],
      favReply: '와… 정말 반짝여요! 창가에 두고 매일 밤 바라볼게요. 정말 감사해요.',
      likeReply: '따뜻한 마음이 전해졌어요. 소중히 간직할게요.',
      rejectReply: '어, 저한테는 조금 어려운 물건 같아요… 괜찮으시면 직접 쓰시는 게 좋을 거예요.',
      boon: { title: '맑은 소망의 기도', line: '체력을 회복하고 3분간 온화한 재생 기운을 부여했다.', col: '#d8e4f0', fn: (s, d) => { s.hp = Math.min(d.hpMax, (s.hp || 0) + 12); addBuff(s, 'noah', { regen: 0.8, name: '노아의 소망', until: (s.t || 0) + 180 }); } },
    },
    volkan: {
      tenseLine: '…흥. 오늘 네 눈빛엔 불씨가 아니라 재가 끼어 있군.',
      t1Line: '칼날 무뎌지기 전에 챙겨라.',
      t2Line: (h) => '오, ' + h + '! 손놀림이 제법 늘었구나!',
      t3Line: (h) => '하하, ' + h + '! 딱 맞춰 왔군. 이쪽에서 숨 좀 돌려라!',
      deep: {
        0: ['대장간 일은 말로 때우는 게 아니다. 쇠는 거짓말을 안 하니까.', '필요한 게 있으면 둘러보든가, 빈말로 화덕 앞을 어슬렁거리진 마라.'],
        1: ['레드 광산 쇳덩이는 뜨거울 때 두드려야 제 결이 산다. 사람 속도 똑같지.', '손끝에 굳은살이 조금씩 잡혀 가는군. 나쁘지 않은 징조다.'],
        2: ['에벨린 할멈이 창을 묻던 날을 아직도 기억한다. 그때 부러진 창날 한 조각을 화덕 구석에 넣어 두었지.', '무디어진 칼을 다시 벼리는 건 결국… 누군가의 내일을 지켜 주는 일이다.', '마음 흔들리면 내 모루 옆에 와서 망치 소리나 듣고 가라.'],
        3: ['이 녀석, 이제 제법 한 사람 몫을 톡톡히 해내는구먼. 내 제자도 못 이룬 기세다.', '네 검이 부러지는 날엔 내가 밤을 새워서라도 다시 두드려 주마. 걱정 말고 부딪쳐 봐!', '뜨거운 쇠는 두들길수록 단단해진다. 너도 이미 충분히 강해졌다.'],
        4: ['평생 벼린 무기 중에 네가 쥔 검이 제일 눈부시군. 대장장이로서 더 바랄 게 없다.', '네 등 뒤에 서는 날까지, 내 화덕의 불은 절대 꺼뜨리지 않겠다.', '자, 세상을 두드릴 시간이다! 같이 밀어붙이자고!'],
      },
      fav: ['m_ore', 'm_scale'],
      like: ['food_tteok', 'm_powder', 'm_stone'],
      favReply: '오호! 이 결, 이 무게! 어디서 이런 특상품을 구해 왔냐! 오늘 망치질이 춤을 추겠군!',
      likeReply: '좋아, 제법 쓸 만한 물건이군. 잘 받아 두마.',
      rejectReply: '어이, 이런 여린 물건은 화덕 근처에 두면 녹아 버린다고. 네 가방에 도로 넣어라.',
      boon: { title: '불꽃 무기 담금질', line: '3분간 공격력이 +15% 상승했다.', col: '#ff9a6a', fn: (s) => { addBuff(s, 'volkan', { atk: 1.15, name: '볼칸의 담금질', until: (s.t || 0) + 180 }); } },
    },
    rud: {
      tenseLine: '…원부 수치에 맞지 않는 기운이 감지된다. 행동을 삼가라.',
      t1Line: '규율 안에서 움직이도록.',
      t2Line: (h) => h + ', 보고서는 이미 확인했다.',
      t3Line: (h) => h + ', 무사해서 다행이다. 다음 경계는 내가 맡지.',
      deep: {
        0: ['성광 기사단 견습 루드다. 숫자는 거짓말을 하지 않지.', '볼일이 있다면 요점만 말해 달라. 순찰 시간이 밀리고 있다.'],
        1: ['뺨의 흉터? 계산을 한 번 틀렸을 때 얻은 교훈이다. 두 번 다시 같은 실수는 안 해.', '봉납 세목은 매번 정확히 맞춰야 하지만… 가끔 수치가 너무 가혹해 보일 때가 있다.'],
        2: ['누나가 기사단복을 벗던 밤, 나는 한참 동안 그 등을 바라만 봤다.', '내가 지키는 질서가 옳은 건지, 아니면 누나가 택한 길이 옳은 건지 아직도 답을 못 내렸어.', '그래도 네가 내놓은 기록만큼은 믿을 수 있을 것 같아.'],
        3: ['고백하자면, 원부를 덮을 때마다 내 손이 떨린다는 걸 아무에게도 말하지 못했다.', '너처럼 숫자와 사람 사이를 모두 들여다보는 이가 곁에 있어서 정말 다행이야.', '다음에 위기가 닥치면, 계산보다 먼저 네 편을 들어 주겠다.'],
        4: ['이제 내 검이 지키는 건 차가운 법전이 아니라, 네가 열어 준 내일이다.', '누나에게도, 너에게도 더는 부끄럽지 않은 기사로 서고 싶다.', '등 뒤는 내게 맡겨라. 단 한 치의 오차도 허락하지 않겠다.'],
      },
      fav: ['m_ore', 'm_gear'],
      like: ['food_tteok', 'potion_r', 'm_tag'],
      favReply: '이건… 정밀한 품질이군. 경계 장비 수선에 큰 도움이 되겠다. 고맙다.',
      likeReply: '적절한 보급품이군. 감사히 받겠다.',
      rejectReply: '규정 외 물품이다. 내 수하물에는 넣지 않겠다.',
      boon: { title: '기사단 방비 조율', line: '3분간 받는 피해가 -10% 감소했다.', col: '#ff7a6a', fn: (s) => { addBuff(s, 'rud', { def: 0.9, name: '루드의 방비 조율', until: (s.t || 0) + 180 }); } },
    },
    lea: {
      tenseLine: '…기사단 냄새를 풍기면서 내 앞에 서다니, 배짱도 좋군.',
      t1Line: '방심하지 마, 밤길은 길어.',
      t2Line: (h) => h + ', 새벽단 신호 잊지 마.',
      t3Line: (h) => h + '! 제시간에 와 줬구나. 네가 오니 숨통이 트여.',
      deep: {
        0: ['어중간한 각오라면 새벽단 깃발 근처엔 얼씬도 하지 않는 게 좋아.', '우리는 말보다 먼저 칼로 길을 여는 사람들이니까.'],
        1: ['단원들 이름은 출진 명부 맨 앞에 매번 내가 손수 적어. 아무도 잊히지 않게.', '루드가 아직도 기사단에 남아 있는 건… 내가 제일 먼저 가슴 아픈 일이야.'],
        2: ['생각보다 훨씬 끈질기게 버티네. 마음에 들었어.', '네가 뻗어 주는 손이 우리 새벽단에도 꽤 큰 울림을 주고 있어.', '필요하면 언제든 내 보급 창고를 두드려.'],
        3: ['동생을 잃을 뻔했던 그 밤 이후로, 단 한 번도 마음 편히 잠든 적이 없었거든.', '그런데 네 옆에 있으면 이상하게 어깨의 긴장이 스르르 풀리네.', '우리가 여명을 열면, 가장 먼저 네 이름을 사람들 앞에서 불러 줄게.'],
        4: ['이제 우린 같은 깃발 아래 선 동지야. 두 번 다시 서로를 의심할 필요 없어.', '끝까지 살아남아서, 붉은 하늘이 푸르게 개는 걸 나란히 지켜보자.', '내 검의 끝은 언제나 네가 가는 길과 같은 곳을 향할 거야.'],
      },
      fav: ['m_powder', 'food_tteok'],
      like: ['m_ore', 'm_fang', 'potion_r'],
      favReply: '호오, 이거 진짜 쓸 만한데! 작전 전에 단원들과 나누면 사기가 확 오르겠어. 고마워!',
      likeReply: '센스 있네. 잘 챙겨 둘게.',
      rejectReply: '이런 걸 들고 다니면 발만 느려져. 네가 필요할 때 써.',
      boon: { title: '새벽단 긴급 보급', line: '폭탄 2개와 화살 5개를 보급받았다.', col: '#ffa87a', fn: (s) => { s.ammo = s.ammo || { arrows: 0, bombs: 0, arrowsMax: 30, bombsMax: 10 }; s.ammo.bombs = Math.min(s.ammo.bombsMax || 10, (s.ammo.bombs || 0) + 2); s.ammo.arrows = Math.min(s.ammo.arrowsMax || 30, (s.ammo.arrows || 0) + 5); } },
    },
    luce: {
      tenseLine: '…오늘 바닷바람이 좀 사납네요. 거리를 두고 이야기해요.',
      t1Line: '파도 소리 좋죠? 조심해서 가세요!',
      t2Line: (h) => h + '! 항구에 돌아왔군요!',
      t3Line: (h) => h + '! 등대 불빛보다 당신 얼굴이 더 반갑네요!',
      deep: {
        0: ['꺼진 등대를 닦는 게 뭐가 재밌냐고들 하지만, 빛이 돌아올 날을 믿으니까 닦는 거예요.', '뱃멀미만 안 하신다면 블루 항구는 꽤 근사한 곳이랍니다!'],
        1: ['아버지가 남긴 마지막 항해 일지엔 빈 페이지가 몇 장 남아 있어요.', '언젠가 제가 직접 바다를 건너서 그 빈칸을 새 항로로 채워 넣고 싶어요.'],
        2: ['당신이 들려주는 먼 땅 이야기를 들으면, 꼭 배 위에서 바람을 맞는 기분이에요.', '꺼졌던 등대 렌즈를 닦을 때도, 이젠 예전보다 마음이 훨씬 가벼워졌어요.', '힘들 땐 언제든 항구 부두로 오세요. 바람이 답답한 속을 뻥 뚫어 줄 거예요.'],
        3: ['있잖아요, 이 싸움이 끝나면 가장 먼저 돛을 올릴 거예요.', '그 배의 첫 승객은 물론 당신이고요! 거부권은 없어요!', '먼 바다의 폭풍이 와도, 제가 켠 등대 불빛이 당신 돌아올 길을 꼭 비출게요.'],
        4: ['하늘엔 별자리가 있고, 바다엔 우리 둘의 등대가 있어요.', '어떤 어둠도 수평선 너머로 밀려날 날이 반드시 올 거예요.', '그 항해의 끝까지, 키는 같이 잡기로 약속해요!'],
      },
      fav: ['m_pearl', 'food_udon'],
      like: ['m_shell', 'm_ink', 'potion_b'],
      favReply: '세상에! 이렇게 맑은 물건은 항구에서도 귀해요! 정말 고마워요, 소중히 간직할게요!',
      likeReply: '우와, 바다 향기가 나는 것 같아요! 감사해요!',
      rejectReply: '어, 이걸 배에 실었다간 갑판에서 굴러다닐 것 같아요. 도로 챙겨 가세요!',
      boon: { title: '등대의 바닷바람', line: '3분간 이동 속도 +12% 및 화살 5개를 지원받았다.', col: '#ffe070', fn: (s) => { addBuff(s, 'luce', { haste: 1.12, name: '루체의 바닷바람', until: (s.t || 0) + 180 }); s.ammo = s.ammo || { arrows: 0, bombs: 0, arrowsMax: 30, bombsMax: 10 }; s.ammo.arrows = Math.min(s.ammo.arrowsMax || 30, (s.ammo.arrows || 0) + 5); } },
    },
    cassian: {
      tenseLine: '…무모한 파열로 시민들을 위험에 몰아넣는 자와는 검을 섞고 싶지 않소.',
      t1Line: '질서를 지키는 발걸음이 되기를.',
      t2Line: (h) => h + ', 그대의 검 끝이 한층 곧아졌군.',
      t3Line: (h) => h + '. 무사히 돌아왔소. 이쪽에서 숨을 고르시오.',
      deep: {
        0: ['카이론의 제자, 카시안이오. 불필요한 분쟁은 원치 않소.', '그대의 의도가 질서를 해치지 않는다면, 내 검은 칼집에 머물 것이오.'],
        1: ['열일곱에 부단장 자리를 마다했던 건, 내 눈으로 직접 이 대륙을 보고 싶었기 때문이오.', '기록의 수치만으로는 설명되지 않는 사람들의 숨결이… 분명 존재하오.'],
        2: ['그대의 선택이 내 오랜 믿음에 번번이 균열을 내는군. 허나… 불쾌하진 않소.', '기사단 맹세를 외울 때마다, 지켜야 할 대상이 왕관이 아닌 사람이어야 한다고 속으로 되뇌곤 하오.'],
        3: ['고백하겠소. 혼자서 성광의 무게를 감당하기엔, 이제 밤이 너무 길게 느껴지오.', '그대와 나란히 서면, 망설였던 내 칼끝에도 비로소 확신이 깃드는구려.', '다음 전장에선 내 방패로 그대의 옆구리를 지키겠소.'],
        4: ['이제 내 검이 향할 곳은 망설이지 않겠소. 왕관도, 맹세의 족쇄도 아닌 그대와 사람들의 내일이오.', '그대의 등 뒤를 맡겨 주시오. 끝까지 흔들림 없이 막아 세우겠소.'],
      },
      fav: ['m_moon', 'm_crystal'],
      like: ['m_ore', 'potion_r', 'food_bread'],
      favReply: '…뜻밖의 선물이구려. 그대의 진심이 이토록 맑다는 걸 다시금 확인했소. 귀하게 쓰겠소.',
      likeReply: '성의에 감사하오. 다음 대련으로 보답하겠소.',
      rejectReply: '내 직분에는 어울리지 않는 물건이오. 그대가 보관하는 편이 낫겠소.',
      boon: { title: '기사 검술 대련', line: '3분간 치명타 확률이 +10% 상승했다.', col: '#ff8a9a', fn: (s) => { addBuff(s, 'cassian', { crit: 0.1, name: '카시안의 대련', until: (s.t || 0) + 180 }); } },
    },
    yana: {
      tenseLine: '…모래바람이 심상치 않네. 오늘은 네 발자국을 따라가기 싫어.',
      t1Line: '별자리 잘 보고 걸어.',
      t2Line: (h) => h + '! 사막 바람이 네 편인가 봐.',
      t3Line: (h) => h + '! 기다렸어. 네가 오니 별이 더 또렷해!',
      deep: {
        0: ['길잡이 없이 모래바다에 뛰어들면 삼 일도 못 가 발자국이 지워져.', '별자리를 읽을 줄 알기 전엔 내 뒤를 따라오라고.'],
        1: ['사막의 밤은 낮보다 솔직해. 뜨거웠던 모래가 식으면 숨겨 둔 길도 드러나거든.', '사라진 고향 우물 자리가 아직도 꿈에 나와. 그래도 언젠간 다시 맑은 물이 솟을 거야.'],
        2: ['너는 길을 잃어도 금방 방향을 다시 잡네. 사막 여우들이 좋아할 타입이야.', '내 낡은 나침반이 자꾸 네 쪽으로 흔들리는 걸 보니, 흥미로운 여정이 될 것 같아.'],
        3: ['솔직히 말할게. 고향을 떠난 뒤로 누군가를 믿고 등을 맡긴 건 네가 처음이야.', '별빛 아래서 함께 걷는 이 길이, 어쩌면 내가 찾던 새 오아시스인지도 몰라.'],
        4: ['어느 모래폭풍 속에서도 네 발자국만큼은 내가 반드시 찾아낼게.', '내 별자리와 네 길이 하나로 이어졌어. 끝까지 같이 걸어가자!'],
      },
      fav: ['m_sand', 'm_star'],
      like: ['food_corn', 'm_hide', 'm_pearl'],
      favReply: '와! 이 빛깔, 진짜 고향의 밤하늘 같아! 고마워, 평생 잊지 않을게!',
      likeReply: '사막에서 귀한 물건이네. 고맙게 받을게!',
      rejectReply: '모래바람에 금방 상할 것 같아. 네가 챙겨 두는 게 좋겠어.',
      boon: { title: '별빛 길잡이', line: '3분간 이동 속도 +10% 및 기력 회복 가속.', col: '#f0c080', fn: (s) => { addBuff(s, 'yana', { haste: 1.1, stamina: 1.2, name: '야나의 길잡이', until: (s.t || 0) + 180 }); } },
    },
    viola: {
      tenseLine: '…지금 당신 주변의 마력 파장이 너무 불길해요. 계산이 흐트러지니 비켜 주세요.',
      t1Line: '질문은 요점만 간단히요.',
      t2Line: (h) => h + ', 흥미로운 변수가 왔군요.',
      t3Line: (h) => h + '! 마침 차가 다 우러났어요. 이리 와요!',
      deep: {
        0: ['라벤더 학원 최연소 수석 비올라예요. 잡담할 시간은 없어요.', '마법은 감정이 아니라 공식과 증명이에요. 이해하셨나요?'],
        1: ['세린 선배의 필기를 처음 읽었을 때, 세상이 얼마나 넓은지 깨달았어요.', '완벽한 계산표를 세워도, 현실은 자꾸 작은 오차를 만들어 내더군요.'],
        2: ['흥… 당신이 가져온 변수 덕분에 꽤 재미있는 결과가 나왔어요.', '솔직히 말하면, 실패할까 봐 늘 두려웠던 적이 있었어요. 하지만 당신은 결과를 탓하지 않더군요.'],
        3: ['별자리에도 없던 유일한 변수가 바로 당신이에요. 인정하기 싫지만… 꽤 든든하네요.', '다음에 위험한 던전에 갈 땐 저도 마력 조율을 도울게요. 혼자 무리하지 마세요.', '차가 식기 전에, 오늘 본 별자리를 같이 정리해 볼까요?'],
        4: ['제 성도와 당신의 용기가 맞물린 지금, 어떤 심연의 장벽도 풀어낼 수 있어요.', '앞으로도 제 곁의 가장 확실한 변수가 되어 주세요. 이건 수석의 공식 요청이에요!'],
      },
      fav: ['m_dust', 'm_star'],
      like: ['potion_b', 'm_crystal', 'm_moon'],
      favReply: '어머…! 이 순도 높은 파장, 정말 구하기 힘든 건데요! 당신… 의외로 눈썰미가 대단하군요!',
      likeReply: '연구에 유용하겠어요. 감사히 받겠어요.',
      rejectReply: '이건 마도학적으로 전혀 쓸모가 없네요. 도로 가져가세요.',
      boon: { title: '성좌 마력 조율', line: 'MP를 모두 채우고 3분간 마법 피해 +15%.', col: '#e0a0ff', fn: (s, d) => { s.mp = d.mpMax; addBuff(s, 'viola', { mag: 1.15, name: '비올라의 마력 조율', until: (s.t || 0) + 180 }); } },
    },
    lumie: {
      tenseLine: '…그대 안에 어두운 기운이 비칩니다. 기도가 닿지 않을까 두렵군요.',
      t1Line: '눈길에 부디 평안하시기를.',
      t2Line: (h) => h + '님, 오늘도 온기가 전해지네요.',
      t3Line: (h) => h + '님, 어서 오세요. 손을 잠시 녹이시지요.',
      deep: {
        0: ['차가운 설원까지 먼 걸음을 하셨군요. 다친 곳이 있으시다면 말씀해 주세요.', '스스로를 돌보는 것도 기도의 한 부분입니다.'],
        1: ['병든 이들을 고치는 일은 제게 내려진 가장 소중한 사명이라 믿어 왔습니다.', '하지만 가끔은… 기도가 끝나고 홀로 남는 밤이 시리게 느껴지곤 합니다.'],
        2: ['당신의 말에는 이상하게 제 어깨를 가볍게 만드는 온기가 있네요.', '희생만이 미덕이 아닐지도 모른다는 생각… 처음으로 해 보았습니다.'],
        3: ['이제는 남을 위한 기도만이 아니라, 제 자신의 내일을 위해서도 작은 기도를 올려 보려 합니다.', '당신과 마주 앉아 있는 이 짧은 시간이, 설원의 어떤 난로보다 따뜻하거든요.'],
        4: ['긴 겨울이 끝나면, 당신과 함께 봄볕이 드는 들판을 걸어 보고 싶습니다.', '제 기도는 언제나 당신의 발걸음과 함께할 것입니다. 부디 무사하시기를.'],
      },
      fav: ['m_ice', 'm_cloud'],
      like: ['food_bread', 'potion_g', 'm_moon'],
      favReply: '이토록 맑은 선물을 주시다니… 제단 앞에 곱게 두고 당신의 평안을 빌겠습니다.',
      likeReply: '따뜻한 마음이 느껴집니다. 깊이 감사드려요.',
      rejectReply: '이 물건은 성소에는 조금 맞지 않는 것 같습니다. 직접 챙겨 두시지요.',
      boon: { title: '성소의 축복', line: 'HP와 MP를 완충하고 3분간 받는 피해 -15%.', col: '#fff4d0', fn: (s, d) => { s.hp = d.hpMax; s.mp = d.mpMax; addBuff(s, 'lumie', { def: 0.85, name: '루미에의 축복', until: (s.t || 0) + 180 }); } },
    },
    edel: {
      tenseLine: '…루미에님을 지키는 검으로서, 불길한 그림자는 경계하겠소.',
      t1Line: '설원의 바람이 차오. 조심하시오.',
      t2Line: (h) => h + ', 백은의 기사가 인사하오.',
      t3Line: (h) => h + ', 돌아오셨구려. 언제든 검을 보태겠소.',
      deep: {
        0: ['백은 기사 에델이오. 성녀님께 해를 끼칠 의도만 없다면 길은 열려 있소.', '설원에선 자만보다 두꺼운 외투가 목숨을 구한다오.'],
        1: ['성녀님은 늘 남의 아픔을 먼저 품으시지요. 누군가는 그분 뒤에서 조용히 방패가 되어야 하오.', '그대의 걸음은 믿을 만해 보이오.'],
        2: ['백은검은 어둠과 망자 앞에서 유독 맑게 운다오. 그대의 신념과 닮은 울림이 있군.', '성녀님께서 그대 덕분에 웃으시는 날이 늘었소. 진심으로 감사하오.'],
        3: ['솔직히 말하면, 그대가 와 준 뒤로 내 어깨의 짐이 절반은 가벼워졌소.', '위기의 순간엔 주저 말고 내 이름을 불러 주시오. 어떤 눈보라를 뚫고라도 달려가겠소.'],
        4: ['그대와 성녀님, 그리고 이 대륙의 새벽을 위해 내 백은검을 바치겠소.', '끝까지 의리를 저버리지 않겠소. 함께 나아갑시다!'],
      },
      fav: ['m_ice', 'm_crystal'],
      like: ['m_ore', 'food_bread', 'potion_r'],
      favReply: '오오… 눈꽃처럼 맑은 품격이오! 기사로서 더없는 영광으로 받아들이겠소.',
      likeReply: '정중한 선물 감사하오. 소중히 쓰겠소.',
      rejectReply: '이것은 내 장비에 맞지 않소. 그대가 더 유용히 쓸 수 있을 것이오.',
      boon: { title: '백은의 수호', line: '3분간 받는 피해가 -12% 감소했다.', col: '#d8e8ff', fn: (s) => { addBuff(s, 'edel', { def: 0.88, name: '에델의 수호', until: (s.t || 0) + 180 }); } },
    },
    sepia: {
      tenseLine: '…경고: 미확인 어두운 파형 감지. 안전 거리를 유지합니다.',
      t1Line: '안녕하세요. 오늘도 좋은 하루가 되기를.',
      t2Line: (h) => h + '님! 반가운 생체 신호가 잡혔어요!',
      t3Line: (h) => h + '님! 기다렸어요! 오늘 하늘빛은 어땠나요?',
      deep: {
        0: ['개체 번호 N-07, 세피아입니다. 저는 색깔을 더 자세히 보고 싶어요.', '볼트 박사님은 제가 효율만 따르길 바라시지만, 저는 꽃잎 색이 궁금합니다.'],
        1: ['회색 공방 밖으로 나가면 어떤 색들이 있는지 매일 기록하고 있어요.', '당신의 눈빛에서는 따뜻한 황금빛이 느껴지는 것 같아요.'],
        2: ['데이터상으로는 비효율적이라는데, 당신과 이야기하면 회로가 가벼워져요.', '이걸… 친구가 생겼을 때의 기분이라고 부르는 건가요?'],
        3: ['당신이 들려준 바다의 푸름과 들판의 초록을, 제 메모리 최우선 구역에 저장했어요.', '이젠 스스로 선택할 수 있어요. 당신과 함께 이 대륙의 모든 색을 보고 싶어요.'],
        4: ['심장이 강철이어도, 당신을 향한 믿음은 진짜라고 확신할 수 있어요.', '끝까지 당신 곁에서, 새벽의 첫 번째 빛깔을 함께 관측할게요!'],
      },
      fav: ['m_gear', 'm_crystal'],
      like: ['m_star', 'm_ore', 'm_dust'],
      favReply: '띠링! 최적의 부품이에요! 회로가 정말 즐거워하고 있어요. 감사해요!',
      likeReply: '새로운 빛깔과 질감을 학습했어요. 고맙습니다!',
      rejectReply: '이 품목은 제 저장 규격과 맞지 않아요. 다시 챙겨 두시는 게 안전해요.',
      boon: { title: '탄약 보급 · 회로 가속', line: '화살 +8, 폭탄 +2 및 3분간 재사용 대기시간 -15%.', col: '#ffc890', fn: (s) => { s.ammo = s.ammo || { arrows: 0, bombs: 0, arrowsMax: 30, bombsMax: 10 }; s.ammo.arrows = Math.min(s.ammo.arrowsMax || 30, (s.ammo.arrows || 0) + 8); s.ammo.bombs = Math.min(s.ammo.bombsMax || 10, (s.ammo.bombs || 0) + 2); addBuff(s, 'sepia', { cdMul: 0.85, name: '세피아의 조율', until: (s.t || 0) + 180 }); } },
    },
    bolt: {
      tenseLine: '…쓸데없는 잡음은 연료 낭비다. 더군다나 그런 불길한 기운이라면야.',
      t1Line: '톱니 건드리지 말고 지나가게.',
      t2Line: (h) => '흠, ' + h + '. 손재주가 제법이군.',
      t3Line: (h) => '하하, ' + h + '! 마침 시험해 볼 시제품이 있었네!',
      deep: {
        0: ['비켜 봐! 치수가 0.2밀리 어긋나면 장치 전체가 덜컥거린다고!', '말 걸 거면 설계도 위를 밟지 말고 서 있게.'],
        1: ['봉납탑을 내가 설계했다는 건 숨길 생각 없네. 그때는 그게 최선의 해답이라 믿었지.', '하지만… 사람들이 빛을 잃어 가는 모습까지 계산에 넣었던 건 아니었어.'],
        2: ['세피아 녀석이 자꾸 색깔 이야기를 꺼내더군. 쓸데없는 회로라 혼냈지만… 사실 나도 궁금하네.', '자네처럼 현장을 누비는 사람 의견이 도면 백 장보다 낫더군.'],
        3: ['이젠 누군가를 가두는 기계가 아니라, 모두를 자유롭게 하는 장치를 만들겠네.', '밤마다 설계도를 고쳐 쓰고 있어. 지난 과오를 조금이라도 갚아야지.', '자네 무기에 쓸 탄약과 부속은 내가 든든히 챙겨 주겠네.'],
        4: ['자네와 함께라면 내 평생 최고의 걸작을 완성할 수 있을 것 같군!', '세피아가 처음 마주할 새벽의 하늘, 내 두 눈으로 꼭 함께 보겠네.'],
      },
      fav: ['m_gear', 'm_ore'],
      like: ['m_powder', 'm_crystal', 'm_stone'],
      favReply: '오오! 이 정밀한 맞물림! 어디서 이런 걸 구해 왔나! 공방 불을 더 밝혀야겠군!',
      likeReply: '흠, 쓸 만한 자재로군. 잘 받겠네.',
      rejectReply: '이건 연료 낭비일 뿐이야. 자네 가방에 도로 챙기게.',
      boon: { title: '기공 탄약 보충 · 쿨감', line: '화살 +8, 폭탄 +2 및 3분간 재사용 대기시간 -15%.', col: '#c8d0dc', fn: (s) => { s.ammo = s.ammo || { arrows: 0, bombs: 0, arrowsMax: 30, bombsMax: 10 }; s.ammo.arrows = Math.min(s.ammo.arrowsMax || 30, (s.ammo.arrows || 0) + 8); s.ammo.bombs = Math.min(s.ammo.bombsMax || 10, (s.ammo.bombs || 0) + 2); addBuff(s, 'bolt', { cdMul: 0.85, name: '볼트의 기공 조율', until: (s.t || 0) + 180 }); } },
    },
    lyra: {
      tenseLine: '…지금 당신의 발걸음에선 불협화음이 들려요. 잠시 숨을 골라 주세요.',
      t1Line: '바람결의 노래에 귀 기울여 보세요.',
      t2Line: (h) => h + ', 오늘도 좋은 선율로 걸으시네요.',
      t3Line: (h) => h + '! 당신을 위한 새 악장을 쓰고 있었어요.',
      deep: {
        0: ['떠돌이 음유시인 리라입니다. 마을마다 잊힌 노래를 주워 담으며 걷지요.', '바람결이 소란스러운 날엔 잠시 멈춰 서는 것도 좋아요.'],
        1: ['노래 속에 오래된 이름을 한 음씩 숨겨 두면, 세월이 지나도 결코 지워지지 않거든요.', '당신의 걸음에는 이상하게 정겨운 박자가 있어요.'],
        2: ['어두운 골목일수록 작은 자장가가 더 멀리 울려 퍼진답니다.', '당신이 만들어 가는 이야기는, 언젠가 대륙의 가장 유명한 발라드가 될 거예요.'],
        3: ['고백하자면, 저는 늘 마지막 악장을 비워 두고 살았어요. 누구와 끝맺을지 몰랐으니까요.', '그런데 요즘은 그 마지막 줄에 당신의 이름을 적고 싶어졌어요.', '힘이 부칠 땐 언제든 제 은현 소리를 떠올려 주세요.'],
        4: ['긴 밤의 끝에서 울려 퍼질 여명의 화음, 그 주선율은 분명 당신이에요.', '우리의 노래가 이리스 곳곳에 다시 웃음을 되돌려 줄 거예요.'],
      },
      fav: ['m_moon', 'm_shadow'],
      like: ['m_star', 'm_pearl', 'potion_b'],
      favReply: '아…! 이 고요한 울림, 은현에 꼭 어울려요. 정말 아름다운 선물이네요.',
      likeReply: '노래의 좋은 영감이 되겠어요. 감사해요.',
      rejectReply: '제 류트 가방엔 조금 어울리지 않네요. 직접 쓰시는 게 좋겠어요.',
      boon: { title: '여명의 선율', line: '필살 게이지가 +50% 충전되었다.', col: '#c8a8ff', fn: (s) => { s.special = Math.min(100, (s.special || 0) + 50); } },
    },
    midnight: {
      tenseLine: '…어이, 꼬마 영웅님. 오늘 네 그림자 값이 좀 험악한데?',
      t1Line: '소문은 공짜가 아니야, 알지?',
      t2Line: (h) => '후후, ' + h + '! 재미있는 소문 들었어?',
      t3Line: (h) => '어이, ' + h + '! 오늘은 특별히 공짜로 자리 내 줄게!',
      deep: {
        0: ['나는 밤의 정보상 미드나잇. 대륙에서 내 귀를 피할 수 있는 비밀은 없지.', '볼일이 있으면 동전이나 재미있는 이야기를 꺼내 봐.'],
        1: ['다들 나보고 천 년을 살았다는데, 뭐… 숫자는 그냥 재미로 부풀리는 맛이지.', '진짜 급한 사람 소식은 늘 공짜로 넘겨 준다는 건… 비밀이다?'],
        2: ['너랑 엮이면 수지가 안 맞는데도 이상하게 재밌단 말이지.', '밤의 골목에서 눈을 크게 뜨면, 낮에는 절대 안 보이는 단서들이 슬쩍 손을 흔들어.'],
        3: ['이 밤이 끝나면 공짜로 한잔 사 줘. 내가 아직 아무에게도 안 푼 비밀이 산더미거든.', '혹시 숨겨진 보물이나 길의 흔적이 궁금하면 언제든 물어봐. 단골 우대는 확실하니까.'],
        4: ['천 년을 떠돈 고양이한테 이렇게 든든한 파트너가 생길 줄은 몰랐네.', '어둠이 짙을수록 내 눈은 더 잘 보여. 네 길의 빈칸은 내가 전부 메워 주지!'],
      },
      fav: ['m_shadow', 'm_crystal'],
      like: ['m_pearl', 'food_udon', 'm_moon'],
      favReply: '오호라! 이 녀석, 내 취향을 정확히 꿰뚫었잖아! 좋아, 오늘 밤 최고 정보는 네 몫이야!',
      likeReply: '꽤 괜찮은 거래군. 잘 받아 두겠어.',
      rejectReply: '야옹, 이건 내 장사 품목이 아니야. 도로 챙겨 두라고.',
      boon: {
        title: '비밀 소문 · 보물 힌트',
        line: '아직 찾지 못한 지역의 숨은 단서를 일러 주었다.',
        col: '#e8d0ff',
        fn: (s) => {
          const hints = [
            '그린 뿌리굴 북쪽 벽의 이끼 뒤를 살펴봐. 바람 장화로 부딪치면 흔들리는 데가 있어.',
            '블루 항구 등대 아래엔 물결이 빠지는 틈에 진주 상자가 숨어 있지.',
            '퍼플 거울 연못 가장자리엔 밤에만 빛이 스치는 작은 석비가 있어.',
            '화이트 설원 동쪽 눈덤비는 불꽃 한 방이면 오래된 유물 길이 열리지.',
            '그레이 공방 폐선로 끝엔 녹슨 톱니로 잠긴 숨겨진 창고가 있다더군.',
            '블랙 뒷골목 등불 셋이 겹치는 자리, 거기에 오래된 암시장 메모가 숨겨져 있어.',
          ];
          const idx = Math.floor(((s.t || 0) / 60)) % hints.length;
          toast('소문: ' + hints[idx], 'gold');
          return hints[idx];
        },
      },
    },
    nocturne: {
      tenseLine: '…어둠을 다루려거든 그 무게부터 감당해라. 지금은 비켜라.',
      t1Line: '침묵 속에 답이 있다.',
      t2Line: (h) => h + ', 네 그림자가 단단해졌군.',
      t3Line: (h) => h + '. 내 그림자가 닿는 곳까지 지켜 주겠다.',
      deep: {
        0: ['어둠 속에 오래 머물고 싶지 않다면 발길을 돌려라.', '나는 카이론의 그림자. 불필요한 말은 남기지 않는다.'],
        1: ['침묵은 회피가 아니다. 소란 속에서 진실을 가려내기 위한 방패지.', '네가 쥐고 있는 빛이 어디까지 버틸지… 조용히 지켜보겠다.'],
        2: ['천 년 전, 끝내 지키지 못한 약조가 하나 있다. 그 선율이 아직도 귓가를 맴돈다.', '너는 빛을 좇으면서도 어둠의 무게를 외면하지 않는구나. 드문 자질이다.'],
        3: ['고백하지. 이 갑옷을 벗어 던지고 싶었던 밤이 수없이 많았다.', '하지만 네가 길을 열어 준 이상, 나는 이제 내 속죄를 끝까지 완수하겠다.'],
        4: ['어둠은 빛의 적이 아니다. 빛이 흔들리지 않도록 받쳐 주는 뿌리다.', '네 여명이 완성되는 날까지, 내 검과 그림자를 바치겠다.'],
      },
      fav: ['m_shadow', 'm_moon'],
      like: ['m_fang', 'm_crystal', 'potion_g'],
      favReply: '…고요하고 짙군. 이 그림자 속에 소중히 거두겠다. 고맙다.',
      likeReply: '뜻은 받아 두겠다.',
      rejectReply: '내 길에는 필요 없는 물건이다. 거두어 가라.',
      boon: { title: '그림자의 일격', line: '3분간 치명타 확률이 +8% 상승했다.', col: '#b8a8d8', fn: (s) => { addBuff(s, 'nocturne', { crit: 0.08, name: '녹턴의 그림자', until: (s.t || 0) + 180 }); } },
    },
    goldy: {
      tenseLine: '…흥, 손해 볼 거래는 안 하네. 오늘 네 눈빛은 신용도가 바닥이야.',
      t1Line: '공짜는 없어. 알겠지?',
      t2Line: (h) => '오, ' + h + '! 신용 좋은 단골이 왔군!',
      t3Line: (h) => '하하, ' + h + '! 자네에겐 특별 우대가를 내어 주지!',
      deep: {
        0: ['공짜는 없어. 세상은 결국 등가교환으로 굴러가거든.', '계산이 끝난 거래라면 언제든 환영이다.'],
        1: ['화려한 회계부 뒤에 뭐가 있는지 다들 궁금해하지. 사실 별거 없어. 다시는 굶지 않겠다는 다짐뿐이야.', '동전은 배신하지 않지만, 사람은 가끔 배신하니까.'],
        2: ['자네는 값을 후려치려 들지 않고 정직하게 거래하더군. 그런 태도가 제일 비싼 자산이지.', '좋아, 자네가 거둔 전리품엔 특별 가산을 붙여 주도록 하지.'],
        3: ['솔직히 말하자면, 예전엔 나도 모든 걸 돈으로 환산하는 게 지겨울 때가 있었어.', '그런데 자네가 세상을 바꾸는 모습엔… 아깝지 않게 큰돈을 걸어 보고 싶어지더군.'],
        4: ['내 생애 최고의 투자는 바로 자네와의 인연이었어!', '여명의 새 시대가 열리면, 이 금화왕이 가장 먼저 축배를 쏘겠네!'],
      },
      fav: ['m_crystal', 'm_sand'],
      like: ['m_pearl', 'm_ore', 'm_gear'],
      favReply: '오오! 이 광채! 당장 감정가를 매길 수도 없을 정도의 특상품이군! 아주 마음에 들었어!',
      likeReply: '꽤 알짜배기군. 신용 점수에 추가해 두지.',
      rejectReply: '이건 시장에서 한 푼도 못 받아. 네 배낭에 도로 넣어 둬.',
      boon: { title: '황금 상인 우대', line: '3분간 골드 획득량이 +15% 상승했다.', col: '#ffd84a', fn: (s) => { addBuff(s, 'goldy', { gold: 1.15, name: '골디의 상인 우대', until: (s.t || 0) + 180 }); } },
    },
    vera: {
      tenseLine: '…마도서의 잉크가 흐려질 만큼 어두운 기운이에요. 자제해 주세요.',
      t1Line: '배움에는 끝이 없답니다.',
      t2Line: (h) => h + ', 좋은 질문거리를 가져왔나요?',
      t3Line: (h) => h + '! 어서 오세요, 흥미로운 서책을 남겨 두었어요.',
      deep: {
        0: ['라벤더 학원 교수 베라입니다. 질문은 언제나 환영이지만, 허투루 읽은 책은 사양해요.', '지식은 세상을 지탱하는 조용한 기둥이랍니다.'],
        1: ['찻잔 밑에 누렇게 바랜 메모 한 장을 오래도록 두고 있었어요. 옛 제자의 서투른 글씨지요.', '세린을 다시 떠올릴 때마다, 스승으로서 더 단단히 막아 주지 못했던 게 아쉽답니다.'],
        2: ['당신의 탐구심은 정말 맑아요. 책장 사이에서 새로운 문장을 읽어 낼 줄 아는군요.', '아직 안 읽어 본 서책이 있다면, 제 서재에서 꺼내 드릴게요.'],
        3: ['고백할게요. 학원의 규율보다 진실이 먼저라는 걸 당신을 보며 다시 배웠어요.', '이제 그 낡은 메모도, 아픔이 아닌 희망으로 간직할 수 있을 것 같아요.'],
        4: ['당신이 써 내려가는 이 연대기는 훗날 대륙에서 가장 귀한 고전이 될 거예요.', '스승의 마음을 담아, 당신의 앞날에 지혜의 빛이 늘 머물기를 빌어요.'],
      },
      fav: ['m_dust', 'm_moon'],
      like: ['m_ink', 'potion_b', 'm_star'],
      favReply: '어머나… 고대 사본 필사에 꼭 필요한 귀한 재료예요! 정말 고마워요.',
      likeReply: '섬세한 배려가 돋보이네요. 잘 쓰겠어요.',
      rejectReply: '이건 서재에 두기엔 부적절하네요. 도로 챙겨 가세요.',
      boon: { title: '미수집 도서 증정', line: '서재에 없는 도서 1권을 찾아 선물했다.', col: '#d8b0ff', fn: (s) => giftUnreadBook(s, '베라 교수') },
    },
    hemia: {
      tenseLine: '…어, 어… 오늘은 서가가 조금 서늘하네요… 잠시 뒤에 오시겠어요?',
      t1Line: '조, 조용히… 아, 좋은 하루 보내세요!',
      t2Line: (h) => h + '님! 새 책 정리를 막 끝냈어요!',
      t3Line: (h) => h + '님! 이리 와 보세요, 재미있는 수수께끼가 있어요!',
      deep: {
        0: ['블루 대도서관 사서 헤, 헤미아입니다… 찾으시는 책이 있으신가요?', '수수께끼 이야기라면… 조금은 더 잘 말할 수 있어요!'],
        1: ['사람들이 두고 간 책갈피엔 작은 이야기들이 숨어 있어요. 하나씩 모으는 게 제 보물이에요.', '관장님 다리 여덟 개보다 제 손이 빠를 때도 가끔 있답니다… 정말이에요!'],
        2: ['당신과 이야기하면 자꾸 말을 더듬지 않게 돼요. 신기하죠?', '서재에서 읽으신 기록들이 여정에 도움이 되고 있다니 정말 기뻐요.'],
        3: ['사실 저도 언젠가는 도서관 밖의 세상을 제 눈으로 보고, 직접 책을 써 보고 싶었어요.', '당신이 돌아올 때마다, 제 서재의 창문이 한 뼘씩 넓어지는 기분이에요.'],
        4: ['이제 저는 책 속에 숨기만 하는 사서가 아니에요. 당신의 여정을 기록하는 친구가 될게요!', '미수집 도서가 있다면 언제든 제게 말씀해 주세요. 가장 먼저 챙겨 드릴게요!'],
      },
      fav: ['m_ink', 'm_pearl'],
      like: ['m_dust', 'm_star', 'food_bread'],
      favReply: '아, 앗! 정말 반짝이고 멋진 거예요! 책갈피 옆에 소중히 둘게요! 고, 고마워요!',
      likeReply: '헤헤, 감사합니다! 잘 간직할게요.',
      rejectReply: '어, 어라… 이걸 서가에 올리면 관장님께 혼날 것 같아요. 다시 가져가실래요?',
      boon: { title: '비밀 서가 도서 증정', line: '서재에 없는 도서 1권을 찾아 선물했다.', col: '#8ad8e8', fn: (s) => giftUnreadBook(s, '헤미아') },
    },
    pika: {
      tenseLine: '…어이, 오늘 표정이 너무 살벌한데? 우리 동생들 근처엔 오지 마.',
      t1Line: '주머니 단속 잘하고 다녀!',
      t2Line: (h) => h + '! 좋은 거 있으면 나눠 가질까?',
      t3Line: (h) => h + '! 히히, 마침 잘 왔어. 우리 편한테만 주는 정보 있어!',
      deep: {
        0: ['그늘 골목엔 눈치 빠른 녀석만 살아남아. 내 주머니 넘보지 마라?', '뭐, 나쁜 짓만 하는 건 아니야. 배고픈 동생들 챙기는 게 먼저거든.'],
        1: ['「그늘 참새단」 이름 꽤 멋지지 않아? 동생들 빈 그릇만 안 보이면 난 뭐든 할 수 있어.', '너는… 이상하게 나쁜 놈 같진 않네.'],
        2: ['네가 건네준 온기 덕분에 동생들이 요즘 밤에 잘 자. 진짜 고맙다.', '골목 지름길이나 숨겨 둔 간식 자리는 이제 네한테도 터 줄게!'],
        3: ['솔직히 말하면, 어른들은 죄다 믿을 놈이 없다고 생각했거든.', '근데 너라면… 등 뒤에서 지갑도, 마음도 맡겨 볼 수 있을 것 같아!'],
        4: ['이젠 그늘에 숨지 않아도 되는 세상을 네가 만들어 주고 있어.', '참새단 전원, 영원히 네 편이야! 절대 배신 안 한다고!'],
      },
      fav: ['food_corn', 'm_crystal'],
      like: ['food_tteok', 'm_pearl', 'm_gear'],
      favReply: '오오! 대박! 이거 동생들이랑 나눠 먹으면 눈이 휘둥그레지겠는데! 최고야, 진짜 고마워!',
      likeReply: '헤헤, 꽤 쓸 만한데? 잘 쓸게!',
      rejectReply: '에이, 이걸로 배가 차겠냐? 네 가방에 도로 쑤셔 넣어!',
      boon: { title: '참새단 골목 보급', line: '화살 5개와 약간의 골드를 지원받았다.', col: '#e8e8a0', fn: (s) => { s.ammo = s.ammo || { arrows: 0, bombs: 0, arrowsMax: 30, bombsMax: 10 }; s.ammo.arrows = Math.min(s.ammo.arrowsMax || 30, (s.ammo.arrows || 0) + 5); s.gold = (s.gold || 0) + 120; } },
    },
  };

  /* ───────── 미수집 도서 1권 증정 도우미 ───────── */
  function giftUnreadBook(s, giver) {
    const lib = D.LIBRARY || {};
    s.books = s.books || {};
    const ids = Object.keys(lib).filter((id) => !s.books[id]);
    if (!ids.length) {
      s.mp = Math.min(999, (s.mp || 0) + 40);
      toast(giver + ': 이미 모든 서책을 모으셨군요! 대신 마력을 보충해 드렸어요.', 'good');
      return '모든 도서 수집 완료 — MP +40';
    }
    const chosen = ids[0];
    if (G.lib && typeof G.lib.learn === 'function') {
      try { G.lib.learn(s, chosen); } catch (_) { s.books[chosen] = 1; }
    } else {
      s.books[chosen] = 1;
    }
    const title = (lib[chosen] && lib[chosen].title) || chosen;
    toast(giver + '의 선물: 『' + title + '』 서재 등록!', 'gold');
    return '『' + title + '』 등록';
  }

  /* ───────── 3) 선물 카탈로그 & 전달 giveGift(s, cid, itemId) ───────── */
  const GIFT_IDS = [
    'food_corn', 'food_tteok', 'food_udon', 'food_bread',
    'potion_r', 'potion_b', 'potion_g',
    'm_ore', 'm_scale', 'm_pearl', 'm_sand', 'm_moon', 'm_cloud',
    'm_ice', 'm_gear', 'm_shadow', 'm_powder', 'm_star', 'm_crystal',
    'm_hide', 'm_dust', 'm_stone', 'm_seed', 'm_shell', 'm_ink', 'm_tag', 'm_fang',
  ];

  function getGiftCatalog() {
    const items = D.ITEMS || {};
    const out = [];
    for (const id of GIFT_IDS) {
      const it = items[id];
      if (!it) continue;
      const favOf = [];
      const likeOf = [];
      for (const cid of ROSTER) {
        const cd = CHAR_DATA[cid];
        if (!cd) continue;
        if (cd.fav && cd.fav.includes(id)) favOf.push(cid);
        else if (cd.like && cd.like.includes(id)) likeOf.push(cid);
      }
      out.push({ id, name: it.name || id, desc: it.desc || '', favOf, likeOf });
    }
    return out;
  }

  function giveGift(s, cid, itemId) {
    ensureState(s);
    const real = resolveCid(cid);
    if (!real || !CHAR_DATA[real]) {
      return { ok: false, tier: 'invalid', bondDelta: 0, bond: 0, line: '선물을 건넬 수 없는 대상이다.', consumed: false };
    }
    const cd = CHAR_DATA[real];
    const items = D.ITEMS || {};
    if (!itemId || !items[itemId]) {
      return { ok: false, tier: 'invalid', bondDelta: 0, bond: bondOf(s, real), line: '유효하지 않은 물품이다.', consumed: false };
    }
    const today = dayKey(s);
    if (s.giftsGiven[real] === today) {
      return { ok: false, tier: 'duplicate', bondDelta: 0, bond: bondOf(s, real), line: shortName(real) + '에게 오늘은 이미 선물을 전했다.', consumed: false };
    }
    if ((s.inv[itemId] || 0) < 1) {
      return { ok: false, tier: 'missing', bondDelta: 0, bond: bondOf(s, real), line: '가방에 해당 물품이 없다.', consumed: false };
    }

    const isFav = cd.fav && cd.fav.includes(itemId);
    const isLike = !isFav && cd.like && cd.like.includes(itemId);

    if (!isFav && !isLike) {
      return {
        ok: true,
        tier: 'reject',
        bondDelta: 0,
        bond: bondOf(s, real),
        line: cd.rejectReply,
        consumed: false,
      };
    }

    s.inv[itemId] -= 1;
    if (s.inv[itemId] <= 0) delete s.inv[itemId];
    s.giftsGiven[real] = today;
    const delta = isFav ? 2 : 1;
    const nextBond = setBondAdd(s, real, delta);
    if (!s.flags['met:' + real]) s.flags['met:' + real] = true;

    return {
      ok: true,
      tier: isFav ? 'fav' : 'like',
      bondDelta: delta,
      bond: nextBond,
      line: isFav ? cd.favReply : cd.likeReply,
      consumed: true,
    };
  }

  /* ───────── 인연의 도움 받기 (Tier 2+) ───────── */
  function applyBoon(s, cid) {
    ensureState(s);
    const real = resolveCid(cid);
    if (!real || !CHAR_DATA[real] || !CHAR_DATA[real].boon) {
      return { ok: false, reason: 'none', line: '지금 받을 수 있는 도움이 없다.' };
    }
    const info = tierOf(s, real);
    if (info.tense) return { ok: false, reason: 'tense', line: CHAR_DATA[real].tenseLine };
    if (info.tier < 2) return { ok: false, reason: 'tier', line: '신뢰 이상의 인연이 필요하다.' };

    const today = dayKey(s);
    if (s.relBoons[real] === today) {
      return { ok: false, reason: 'used', line: '오늘은 이미 인연의 도움을 받았다.' };
    }
    const boon = CHAR_DATA[real].boon;
    const d = G.st && typeof G.st.derive === 'function' ? G.st.derive(s) : { hpMax: (s.hearts || 3) * 4, mpMax: s.mpMaxBase || 30 };
    const effect = boon.fn(s, d) || boon.line;
    s.relBoons[real] = today;
    sfx('heal');
    toast(shortName(real) + ' — ' + boon.title, 'good');
    return { ok: true, cid: real, title: boon.title, line: boon.line, col: boon.col, effect };
  }

  /* ───────── 2) 실시간 월드/마을 NPC 근접 행동 변화 & 동료 담소 ───────── */
  const pairBanterCd = {};
  const deferredBubbles = [];
  let proxAcc = CHECK_INTERVAL;

  function triggerNpcReaction(npc, p, s, m) {
    const cid = resolveCid(npc);
    if (!cid || npc.follower || npc.dead || npc.hidden || npc.busy || npc.script) return;
    const info = tierOf(s, cid);
    const cd = CHAR_DATA[cid];
    if (!cd) return;
    const now = (W() && W().t) || 0;
    const dist = U.dist(p.x, p.y, npc.x, npc.y);

    const prevState = npc._relState;
    const tierChanged = !prevState || prevState.tier !== info.tier || prevState.tense !== info.tense;
    const cdReady = !(npc._relReactCd > now) || tierChanged;

    const record = {
      cid,
      tier: info.tier,
      label: info.label,
      tense: info.tense,
      dist: Math.round(dist),
      t: now,
      action: info.tense ? 'avoid' : info.tier === 0 ? 'distant' : info.tier === 1 ? 'greet' : info.tier === 2 ? 'cheer' : 'approach',
    };
    npc._relState = record;
    if (!cdReady) return;

    const hName = heroName(s);
    if (info.tense) {
      npc.dir = oppDir(p.x - npc.x, p.y - npc.y, npc.dir);
      npc.emote = { k: '…', t: 0, life: 1.6 };
      bubbleSafe(npc, cd.tenseLine, { life: 2.3 });
      npc._relReactCd = now + 14;
      return;
    }

    if (info.tier === 0) {
      // 낯섦: 과도한 친근함/접근 없음
      npc._relReactCd = now + 10;
      return;
    }

    if (info.tier === 1) {
      npc.dir = U.dir4(p.x - npc.x, p.y - npc.y, npc.dir);
      bubbleSafe(npc, cd.t1Line, { life: 2.0 });
      npc._relReactCd = now + 14;
      return;
    }

    if (info.tier === 2) {
      npc.dir = U.dir4(p.x - npc.x, p.y - npc.y, npc.dir);
      npc.emote = { k: '♪', t: 0, life: 1.6 };
      bubbleSafe(npc, typeof cd.t2Line === 'function' ? cd.t2Line(hName) : cd.t2Line, { life: 2.2 });
      npc._relReactCd = now + 14;
      return;
    }

    // Tier 3 ~ 4: m.boxFree 체크 후 1~2걸음 다가가며 ♥ 이모트 + 따뜻한 맞춤 대사
    npc.dir = U.dir4(p.x - npc.x, p.y - npc.y, npc.dir);
    if (dist > 24 && m && typeof m.boxFree === 'function') {
      const [nx, ny] = U.norm(p.x - npc.x, p.y - npc.y);
      const stepDist = Math.min(12, Math.max(4, dist - 22));
      const bw = npc.bw || 10, bh = npc.bh || 6;
      const steps = [stepDist, stepDist * 0.5];
      for (const sd of steps) {
        const tx = npc.x + nx * sd;
        const ty = npc.y + ny * sd;
        const freeTile = m.boxFree(tx - bw / 2, ty - bh, bw, bh, npc.z || 0, npc);
        const freeProp = !(W() && W().propBlock && W().propBlock(tx - bw / 2, ty - bh, bw, bh, npc));
        if (freeTile && freeProp) {
          npc.x = tx;
          npc.y = ty;
          record.stepped = true;
          break;
        }
      }
    }
    npc.emote = { k: '♥', t: 0, life: 1.8 };
    bubbleSafe(npc, typeof cd.t3Line === 'function' ? cd.t3Line(hName) : cd.t3Line, { life: 2.6 });
    npc._relReactCd = now + 16;
  }

  function tryPairBanter(ents, s, now) {
    const rw = G.relWeb;
    if (!rw || !Array.isArray(rw.PAIRS) || typeof rw.pairInfo !== 'function') return;
    const followers = ents.filter((e) => e && e.follower && !e.dead && !e.hidden && e.cid);
    if (!followers.length) return;
    const npcs = ents.filter((e) => e && e.npc && !e.follower && !e.dead && !e.hidden);
    if (!npcs.length) return;

    for (const flw of followers) {
      const fc = aliasId(flw.cid);
      for (const npc of npcs) {
        const nc = resolveCid(npc);
        if (!nc || nc === fc) continue;
        if (U.dist(flw.x, flw.y, npc.x, npc.y) > PAIR_DIST) continue;
        const pair = rw.PAIRS.find((pr) =>
          (aliasId(pr.a) === fc && aliasId(pr.b) === nc) ||
          (aliasId(pr.b) === fc && aliasId(pr.a) === nc)
        );
        if (!pair) continue;
        if ((pairBanterCd[pair.id] || -999) > now) continue;

        const pi = rw.pairInfo(s, pair.id);
        if (!pi || !pi.quotes) continue;
        pairBanterCd[pair.id] = now + PAIR_COOLDOWN;

        const flwIsA = aliasId(pair.a) === fc;
        const line1 = flwIsA ? pi.quotes.aToB : pi.quotes.bToA;
        const line2 = flwIsA ? pi.quotes.bToA : pi.quotes.aToB;
        const stateEmote = pi.state === 'resonance' ? '♥' : pi.state === 'trust' ? '♪' : pi.state === 'wary' ? '?' : '…';

        flw.dir = U.dir4(npc.x - flw.x, npc.y - flw.y, flw.dir);
        npc.dir = U.dir4(flw.x - npc.x, flw.y - npc.y, npc.dir);
        flw.emote = { k: stateEmote, t: 0, life: 1.5 };
        npc._lastPairChat = { pairId: pair.id, state: pi.state, partnerCid: fc, t: now };
        bubbleSafe(flw, line1, { life: 2.6 });
        deferredBubbles.push({ at: now + 1.8, ent: npc, text: line2, life: 2.6, emote: stateEmote });
        return; // 한 틱당 한 쌍만 발동해 과밀 방지
      }
    }
  }

  function drainDeferredBubbles(now) {
    if (!deferredBubbles.length) return;
    for (let i = deferredBubbles.length - 1; i >= 0; i--) {
      const db = deferredBubbles[i];
      if (now >= db.at) {
        if (db.ent && !db.ent.dead && !db.ent.hidden) {
          if (db.emote) db.ent.emote = { k: db.emote, t: 0, life: 1.5 };
          bubbleSafe(db.ent, db.text, { life: db.life || 2.5 });
        }
        deferredBubbles.splice(i, 1);
      }
    }
  }

  function checkProximity(dt) {
    const Wd = W(), s = S();
    if (!Wd || !s) return;
    const now = Wd.t || 0;
    drainDeferredBubbles(now);
    if (Wd.paused || (G.script && G.script.running)) return;

    proxAcc += (dt == null ? CHECK_INTERVAL : dt);
    if (proxAcc < CHECK_INTERVAL) return;
    proxAcc = 0;

    const p = Wd.player;
    const m = Wd.map;
    const ents = typeof Wd.awake === 'function' ? Wd.awake() : (Wd.ents || []);
    if (p && !p.dead) {
      for (const e of ents) {
        if (!e || !e.npc || e.follower || e.dead || e.hidden) continue;
        if (U.dist(p.x, p.y, e.x, e.y) > PROX_DIST) continue;
        triggerNpcReaction(e, p, s, m);
      }
    }
    tryPairBanter(ents, s, now);
  }

  /* ───────── 3) 주요 인물 대화 관계 연동 (NPC.prototype.use 안전 래핑) ───────── */
  function pairLinesFor(s, cid) {
    const rw = G.relWeb;
    if (!rw || !Array.isArray(rw.PAIRS) || typeof rw.pairInfo !== 'function') return [];
    const real = aliasId(cid);
    const out = [];
    for (const pr of rw.PAIRS) {
      if (aliasId(pr.a) !== real && aliasId(pr.b) !== real) continue;
      const pi = rw.pairInfo(s, pr.id);
      if (!pi) continue;
      const isA = aliasId(pr.a) === real;
      const otherCid = isA ? aliasId(pr.b) : aliasId(pr.a);
      out.push({
        pairId: pr.id,
        title: pi.title,
        state: pi.state,
        otherCid,
        otherName: shortName(otherCid),
        line: isA ? pi.quotes.aToB : pi.quotes.bToA,
        hint: pi.hint,
      });
    }
    return out;
  }

  function greetingFor(s, cid) {
    const info = tierOf(s, cid);
    const cd = CHAR_DATA[cid];
    const h = heroName(s);
    if (!cd) return null;
    if (info.tense) return cd.tenseLine;
    if (info.tier === 0) return null;
    if (info.tier === 1) return cd.t1Line;
    if (info.tier === 2) return typeof cd.t2Line === 'function' ? cd.t2Line(h) : cd.t2Line;
    return typeof cd.t3Line === 'function' ? cd.t3Line(h) : cd.t3Line;
  }

  async function runRelationMenu(c, npc, cid) {
    const s = ensureState(S());
    if (!s || !c || typeof c.choice !== 'function') return;
    const cd = CHAR_DATA[cid];
    if (!cd) return;
    const info = tierOf(s, cid);
    const nm = charName(cid);
    const greet = greetingFor(s, cid);
    if (greet) await c.say(npc, greet);

    const pairs = pairLinesFor(s, cid);
    const giftable = getGiftCatalog().filter((g) => (s.inv[g.id] || 0) >= 1);
    const opts = [
      { t: '깊이 이야기 나누기', sub: '[s]' + info.label + '[/]', k: 'deep' },
    ];
    if (pairs.length) opts.push({ t: '다른 인물 이야기 묻기', sub: '[s]' + pairs.length + '명[/]', k: 'pair' });
    opts.push({ t: '선물 건네기', sub: giftable.length ? '[y]' + giftable.length + '종 보유[/]' : '[s]선물 없음[/]', k: 'gift' });
    if (info.tier >= 2 && !info.tense && cd.boon) {
      const used = s.relBoons[cid] === dayKey(s);
      opts.push({ t: '인연의 도움 받기', sub: used ? '[s]오늘 사용함[/]' : '[g]' + cd.boon.title + '[/]', k: 'boon' });
    }
    opts.push({ t: '그만두기', k: 'quit' });

    const sel = await c.choice(nm + '와 잠시 더 이야기를 나눌까?', opts.map((o) => ({ t: o.t, sub: o.sub })), { who: npc, name: nm });
    const picked = opts[sel];
    if (!picked || picked.k === 'quit') return;

    if (picked.k === 'deep') {
      const lines = (cd.deep && cd.deep[info.tier]) || (cd.deep && cd.deep[0]) || [];
      for (const l of lines) await c.say(npc, l);
      if (info.tense) await c.say(npc, cd.tenseLine);
      return;
    }

    if (picked.k === 'pair') {
      const pOpts = pairs.map((pr) => ({
        t: pr.otherName + ' 이야기',
        sub: pr.state === 'resonance' ? '[b]공명[/]' : pr.state === 'trust' ? '[y]신뢰[/]' : pr.state === 'wary' ? '[p]경계[/]' : '[r]긴장[/]',
      }));
      pOpts.push({ t: '돌아간다' });
      const ps = await c.choice('누구에 대해 물어볼까?', pOpts, { who: npc, name: nm });
      if (ps < pairs.length) {
        const chosen = pairs[ps];
        await c.say(npc, '「' + chosen.line + '」');
        if (chosen.state !== 'resonance' && chosen.hint) {
          await c.narr('[s]인연 단서: ' + chosen.hint + '[/]');
        }
      }
      return;
    }

    if (picked.k === 'gift') {
      if (!giftable.length) {
        await c.narr('건넬 만한 선물이나 재료가 가방에 없다.');
        return;
      }
      const gList = giftable.slice(0, 6);
      const gOpts = gList.map((g) => ({ t: g.name + ' (×' + (s.inv[g.id] || 0) + ')' }));
      gOpts.push({ t: '그만둔다' });
      const gs = await c.choice('어떤 선물을 건넬까?', gOpts, { who: npc, name: nm });
      if (gs < gList.length) {
        const res = giveGift(s, cid, gList[gs].id);
        await c.say(npc, res.line);
        if (res.tier === 'fav') {
          sfx('treasure');
          await c.narr('[y]' + shortName(cid) + '의 인연이 크게 깊어졌다! (+2)[/]');
        } else if (res.tier === 'like') {
          sfx('select');
          await c.narr('[g]' + shortName(cid) + '의 인연이 깊어졌다. (+1)[/]');
        }
      }
      return;
    }

    if (picked.k === 'boon') {
      const br = applyBoon(s, cid);
      if (br.ok) await c.narr('[g]' + br.title + '[/] — ' + br.line);
      else await c.say(npc, br.line);
    }
  }

  /* ───────── 4) 전투 중 인연 난입 지원 (45초 공용 쿨타임) ───────── */
  const ASSIST_DEFS = {
    evelyn: {
      title: '약초바람의 치유',
      line: '쓰러지지 마라, 따뜻한 바람을 보낸다!',
      col: '#8ae08a',
      pref: ['crisis', 'hurt'],
      fn(p, s, d) {
        const healAmt = Math.max(6, Math.round((d.hpMax || 12) * 0.35));
        s.hp = Math.min(d.hpMax || s.hp + healAmt, (s.hp || 0) + healAmt);
        addBuff(s, 'assist_ev', { regen: 1.0, name: '약초바람', until: (s.t || 0) + 12 });
        if (p && G.fx && G.fx.ring) G.fx.ring(p.x, p.y - 10, '#8ae08a', 28, 0.45, 2);
      },
    },
    cassian: {
      title: '기사의 수호방벽',
      line: '물러서라! 이 일격은 내 방패가 받겠다!',
      col: '#ff8a9a',
      pref: ['hurt', 'crisis'],
      fn(p) {
        if (p) {
          p.barrier = Math.max(p.barrier || 0, 2);
          p.inv = Math.max(p.inv || 0, 0.8);
          if (G.fx && G.fx.ring) G.fx.ring(p.x, p.y - 10, '#ff8a9a', 26, 0.4, 2.5);
        }
      },
    },
    volkan: {
      title: '모루불꽃의 파동',
      line: '받아라, 불꽃 대장간의 진심이다!',
      col: '#ff9a6a',
      pref: ['combo', 'manual'],
      fn(p, s, d) {
        if (!p || !W() || typeof W().awake !== 'function') return;
        const dmg = Math.max(6, Math.round((d.atk || 4) * 2.2));
        for (const f of W().awake()) {
          if (!f.foe || f.dead || f.dying) continue;
          if (U.dist(p.x, p.y, f.x, f.y) <= 84) {
            f.burnT = Math.max(f.burnT || 0, 4);
            if (C && typeof C.damage === 'function') C.damage(f, dmg, { src: 'skill', el: 'fire', skill: true, comboProc: true, kx: 0, ky: 0 });
          }
        }
        if (G.fx && G.fx.ring) G.fx.ring(p.x, p.y - 8, '#ff9a4a', 52, 0.45, 3);
      },
    },
    viola: {
      title: '성좌뇌격의 연쇄',
      line: '계산 완료예요. 별자리의 번개를 잇죠!',
      col: '#e0a0ff',
      pref: ['combo', 'dodge'],
      fn(p, s, d) {
        if (!p || !W() || typeof W().awake !== 'function') return;
        const dmg = Math.max(5, Math.round(((d.atk || 4) + (d.magMul || 1) * 3) * 1.4));
        const foes = W().awake().filter((f) => f.foe && !f.dead && !f.dying && U.dist(p.x, p.y, f.x, f.y) <= 120).slice(0, 4);
        for (const f of foes) {
          if (G.fx && G.fx.line) G.fx.line({ kind: 'bolt', x0: p.x, y0: p.y - 12, x1: f.x, y1: f.y - 8, w: 2, col: '#e0a0ff', life: 0.25, glow: true });
          if (C && typeof C.damage === 'function') C.damage(f, dmg, { src: 'spell', el: 'bolt', stun: 0.8, skill: true, comboProc: true, kx: 0, ky: 0 });
        }
      },
    },
    lyra: {
      title: '여명화음의 울림',
      line: '힘을 내요! 마지막 악장은 아직 남아 있어요!',
      col: '#c8a8ff',
      pref: ['dodge', 'crisis', 'combo'],
      fn(p, s) {
        s.special = Math.min(100, (s.special || 0) + 35);
        if (p && G.fx && G.fx.ring) G.fx.ring(p.x, p.y - 10, '#c8a8ff', 30, 0.45, 2);
      },
    },
    luce: {
      title: '등대섬광의 표식',
      line: '눈 부실 거예요! 지금 빈틈을 노리세요!',
      col: '#ffe070',
      pref: ['dodge', 'combo', 'manual'],
      fn(p) {
        if (!p || !W() || typeof W().awake !== 'function') return;
        const now = W().t || 0;
        for (const f of W().awake()) {
          if (!f.foe || f.dead || f.dying) continue;
          if (U.dist(p.x, p.y, f.x, f.y) <= 110) {
            f.markUntil = now + 7;
            f.stunT = Math.max(f.stunT || 0, 0.7);
          }
        }
        if (G.fx && G.fx.ring) G.fx.ring(p.x, p.y - 10, '#ffe070', 44, 0.4, 2);
      },
    },
  };

  let assistCdUntil = -999;

  function eligibleAssists(s) {
    const out = [];
    for (const cid of Object.keys(ASSIST_DEFS)) {
      const info = tierOf(s, cid);
      if (info.tense) continue;
      if (info.tier >= 3 || hasResonancePair(s, cid)) out.push(cid);
    }
    return out;
  }

  function triggerCombatAssist(kind, ctx) {
    const s = ensureState(S());
    if (!s) return { triggered: false, reason: 'no_state' };
    if (s.settings && s.settings.bondAssist === false) return { triggered: false, reason: 'disabled' };
    const Wd = W();
    const now = (Wd && Wd.t) || 0;
    if (assistCdUntil > now) return { triggered: false, reason: 'cooldown', remain: Math.round(assistCdUntil - now) };

    const pool = eligibleAssists(s);
    if (!pool.length) return { triggered: false, reason: 'no_eligible' };

    const reqKind = kind || 'manual';
    const prefCid = ctx && ctx.cid && pool.includes(aliasId(ctx.cid)) ? aliasId(ctx.cid) : null;
    const chosen = prefCid ||
      pool.find((id) => ASSIST_DEFS[id].pref.includes(reqKind)) ||
      pool[0];
    const def = ASSIST_DEFS[chosen];
    if (!def) return { triggered: false, reason: 'no_def' };

    const p = (ctx && ctx.player) || (Wd && Wd.player) || null;
    const d = G.st && typeof G.st.derive === 'function' ? G.st.derive(s) : { hpMax: (s.hearts || 3) * 4, mpMax: s.mpMaxBase || 30, atk: 4, magMul: 1 };

    assistCdUntil = now + ASSIST_COOLDOWN;
    try { def.fn(p, s, d, ctx); } catch (_) { /* Headless 안전 */ }
    sfx('skill');

    const payload = { cid: chosen, title: def.title, line: def.line, col: def.col, sec: 2.6 };
    if (G.hud && typeof G.hud.showAssistCallout === 'function') {
      try { G.hud.showAssistCallout(payload); } catch (_) { /* 안전 무시 */ }
    }
    return { triggered: true, cid: chosen, title: def.title, line: def.line, col: def.col, kind: reqKind };
  }

  function resetCooldowns() {
    assistCdUntil = -999;
    proxAcc = CHECK_INTERVAL;
    deferredBubbles.length = 0;
    for (const k of Object.keys(pairBanterCd)) delete pairBanterCd[k];
  }

  /* ───────── 5) 안전 훅 체이닝 설치 (중복 래핑 방지) ───────── */
  function installDeriveHook() {
    if (!G.st || typeof G.st.derive !== 'function' || G.st._relReactDeriveWrapped) return;
    G.st._relReactDeriveWrapped = true;
    const prevDerive = G.st.derive;
    G.st.derive = function (s) {
      const d = prevDerive.apply(this, arguments);
      if (!s || !Array.isArray(s.buffs) || !d) return d;
      const now = s.t || 0;
      for (const b of s.buffs) {
        if (!b || !b._relId || !(b.until > now)) continue;
        if (b.mag) d.magMul = (d.magMul || 1) * b.mag;
        if (b.crit) d.crit = Math.min(0.85, (d.crit || 0.05) + b.crit);
        if (b.gold) d.goldMul = (d.goldMul || 1) * b.gold;
        if (b.regen) d.regen = (d.regen || 0) + b.regen;
        if (b.cdMul) d.cdMul = (d.cdMul || 1) * b.cdMul;
      }
      return d;
    };
  }

  function installWorldHook() {
    const Wd = W();
    if (!Wd || typeof Wd.update !== 'function' || Wd._relReactWrapped) return;
    Wd._relReactWrapped = true;
    const prevUpdate = Wd.update;
    Wd.update = function (dt) {
      const ret = prevUpdate.apply(this, arguments);
      try { checkProximity(dt); } catch (_) { /* 안전 무시 */ }
      return ret;
    };
  }

  function installNpcHook() {
    const NPC = G.props && G.props.NPC;
    if (!NPC || !NPC.prototype || typeof NPC.prototype.use !== 'function' || NPC.prototype._relReactWrapped) return;
    NPC.prototype._relReactWrapped = true;
    const prevUse = NPC.prototype.use;
    NPC.prototype.use = function (p) {
      const npc = this;
      const cid = resolveCid(npc);
      if (!cid || npc.follower || !npc.talk || npc.relReactOff || isQuestMarked(npc)) {
        return prevUse.call(npc, p);
      }
      const origTalk = npc.talk;
      npc.talk = async function (c, n) {
        let hadChoice = false;
        let hadSvc = false;
        const ch0 = c && c.choice;
        const svc = {};
        if (c && typeof ch0 === 'function') {
          c.choice = function () { hadChoice = true; return ch0.apply(this, arguments); };
        }
        if (c) {
          for (const mk of ['shop', 'rest', 'forge']) {
            svc[mk] = c[mk];
            if (typeof c[mk] === 'function') {
              c[mk] = function () { hadSvc = true; return svc[mk].apply(this, arguments); };
            }
          }
        }
        try {
          if (typeof origTalk === 'function') await origTalk(c, n);
          else if (Array.isArray(origTalk)) { for (const line of origTalk) await c.say(n, line); }
          else await c.say(n, origTalk);
        } finally {
          if (c && ch0) c.choice = ch0;
          if (c) { for (const mk of Object.keys(svc)) c[mk] = svc[mk]; }
        }
        if (!hadChoice && !hadSvc && !isQuestMarked(n)) {
          try { await runRelationMenu(c, n, cid); } catch (_) { /* 안전 무시 */ }
        }
      };
      try {
        return prevUse.call(npc, p);
      } finally {
        npc.talk = origTalk;
      }
    };
  }

  function installCombatHooks() {
    if (!C || C._relReactWrapped) return;
    C._relReactWrapped = true;

    if (typeof C.update === 'function') {
      const prevCUpd = C.update;
      C.update = function (dt) {
        const ret = prevCUpd.apply(this, arguments);
        try {
          const s = S(), Wd = W(), p = Wd && Wd.player;
          if (s && p && !p.dead && s.settings && s.settings.bondAssist !== false) {
            const d = G.st && typeof G.st.derive === 'function' ? G.st.derive(s) : { hpMax: (s.hearts || 3) * 4 };
            if (d.hpMax > 0 && s.hp > 0 && s.hp / d.hpMax < 0.35) {
              const hasFoe = typeof Wd.awake === 'function' && Wd.awake().some((e) => e.foe && !e.dead && U.dist(p.x, p.y, e.x, e.y) < 150);
              if (hasFoe) triggerCombatAssist('crisis', { player: p });
            }
          }
        } catch (_) { /* 안전 무시 */ }
        return ret;
      };
    }

    const prevHurtMod = C.hurtMod;
    C.hurtMod = function (p, q, src, opt) {
      let nq = q;
      if (prevHurtMod) {
        const r = prevHurtMod.apply(this, arguments);
        if (r === false) return false;
        if (typeof r === 'number') nq = r;
      }
      try {
        const s = S();
        if (s && s.settings && s.settings.bondAssist !== false && nq >= 3) {
          const d = G.st && typeof G.st.derive === 'function' ? G.st.derive(s) : { hpMax: (s.hearts || 3) * 4 };
          if (s.hp - nq <= Math.max(2, (d.hpMax || 12) * 0.25)) {
            const res = triggerCombatAssist('hurt', { player: p, dmg: nq });
            if (res && res.triggered && res.cid === 'cassian') {
              return Math.max(1, Math.floor(nq * 0.4));
            }
          }
        }
      } catch (_) { /* 안전 무시 */ }
      return nq;
    };

    const prevCombo = C.onComboCheck;
    C.onComboCheck = function (e, info, dmg, d) {
      if (prevCombo) prevCombo.apply(this, arguments);
      try {
        if (info && !info.comboProc && e && !e.dead && ((e.freezeT > 0 && info.el === 'bolt') || (e.burnT > 0 && info.el === 'wind') || (e.poisonT > 0 && info.el === 'fire'))) {
          triggerCombatAssist('combo', { foe: e, info });
        }
      } catch (_) { /* 안전 무시 */ }
    };

    const prevPerfect = C.onPerfect;
    C.onPerfect = function (p) {
      if (prevPerfect) prevPerfect.apply(this, arguments);
      try {
        triggerCombatAssist('dodge', { player: p });
      } catch (_) { /* 안전 무시 */ }
    };
  }

  installDeriveHook();
  installWorldHook();
  installNpcHook();
  installCombatHooks();

  /* ───────── 공개 네임스페이스 ───────── */
  G.relReact = {
    version: 'p6',
    ROSTER,
    TIERS,
    tierOf,
    badgeInfo,
    getGiftCatalog,
    giveGift,
    applyBoon,
    triggerCombatAssist,
    checkProximity,
    resolveCid,
    resetCooldowns,
    installHooks() {
      installDeriveHook();
      installWorldHook();
      installNpcHook();
      installCombatHooks();
    },
  };
})();
