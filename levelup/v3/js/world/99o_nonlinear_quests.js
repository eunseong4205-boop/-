/* 「여명의 서약: 성광의 연대기」 비선형·다중접근·상호연동 분기 퀘스트 및 동적 의뢰 게시판 (G.branchQuests)
   1) 기존 6대 분기 퀘스트 (QUESTS 6종 유지 · D.QUESTS 등록):
      - bq_herb_smugglers  (밤안개 약초 밀반출 사건, 그린↔레드)
      - bq_sunken_ledger   (침몰한 징수선의 이중 암호, 블루↔옐로)
      - bq_mirror_impostor (거울 숲의 도플갱어 재판, 퍼플↔무지개)
      - bq_frost_heresy    (백은 성당의 금지된 약방, 화이트↔그레이 — 앞선 사건 결과 파급)
      - bq_shadow_ballad   (검은 성의 지워진 악장, 블랙↔단풍/안개)
      - bq_sky_oath        (하늘로 띄우는 열두 빛깔 서약, 알록달록↔전 대륙 — 6후보 중 3명 자유 선택)
   2) 확장 분기 퀘스트 2종 (EXTRA_QUESTS 2종 · ALL_QUESTS 8종 · D.QUESTS 등록):
      - bq_amber_echo      (단풍 협곡의 메아리 밀서, 단풍 협곡↔레드)
      - bq_mist_ferry      (안개 늪의 사라진 나룻배, 안개 습지↔블루)
   3) 동적 의뢰·소문 게시판 8종 (그린·블루·옐로·화이트 남서 외곽)
   4) 모든 오버월드 NPC·게시판 배치 사분면 엄수: offX ∈ [-12..-8], offY ∈ [6..10], when === if, regWorldPlacement 호출
   5) 세이브 안전 지연 초기화(s.bqClues, s.bqPin, s.bqState, s.bqContracts, s.bqSkyPicks), worldVer 미변경
   6) 공개 API: QUESTS, EXTRA_QUESTS, ALL_QUESTS, QUEST_MAP, CONTRACTS, SKY_CANDIDATES,
      listForUi, listStarted, getTarget, contractsForUi, pin, activeTracker, resolveBranch, version: 'p6' */
(function () {
  'use strict';
  const G = globalThis.G;
  if (!G) return;

  const ST = G.story = G.story || {};
  const D = G.data = G.data || {};
  D.QUESTS = D.QUESTS || {};
  const W = () => G.world;
  const S = () => G.state;
  const TS = (G.tiles && G.tiles.TS) || 16;

  /* ───────── 상태 지연 초기화 및 공용 도우미 ───────── */
  const aliasId = (id) => (id === 'volt' ? 'bolt' : id);

  function ensureSave(s) {
    if (!s) return null;
    if (!s.flags || typeof s.flags !== 'object') s.flags = {};
    if (!s.quests || typeof s.quests !== 'object') s.quests = {};
    if (!s.bond || typeof s.bond !== 'object') s.bond = {};
    if (!s.route || typeof s.route !== 'object') s.route = { dawn: 0, order: 0, night: 0 };
    if (!s.inv || typeof s.inv !== 'object') s.inv = {};
    if (!Array.isArray(s.chronicle)) s.chronicle = [];
    if (!Array.isArray(s.buffs)) s.buffs = [];
    if (!s.bqClues || typeof s.bqClues !== 'object') s.bqClues = {};
    if (!s.bqState || typeof s.bqState !== 'object') s.bqState = {};
    if (!s.bqContracts || typeof s.bqContracts !== 'object') s.bqContracts = {};
    if (!Array.isArray(s.bqSkyPicks)) s.bqSkyPicks = [];
    if (s.bqPin === undefined) s.bqPin = null;
    return s;
  }

  function bondOf(s, cid) {
    if (!s || !s.bond) return 0;
    const real = aliasId(cid);
    if (real === 'bolt') return Math.max(s.bond.bolt || 0, s.bond.volt || 0);
    return s.bond[real] || 0;
  }

  function statOf(s, key) {
    if (!s) return 0;
    try {
      if (G.st && typeof G.st.derive === 'function') {
        const d = G.st.derive(s);
        if (d && d.stats && typeof d.stats[key] === 'number') return d.stats[key];
      }
    } catch (_) { /* 헤드리스 폴백 */ }
    return (s.stats && typeof s.stats[key] === 'number') ? s.stats[key] : 0;
  }

  function relTrustOrBetter(s, a, b) {
    const idA = aliasId(a), idB = aliasId(b);
    if (G.relWeb && Array.isArray(G.relWeb.PAIRS) && typeof G.relWeb.stateOf === 'function') {
      const pair = G.relWeb.PAIRS.find((p) => {
        const pa = aliasId(p.a), pb = aliasId(p.b);
        return (pa === idA && pb === idB) || (pa === idB && pb === idA);
      });
      if (pair) {
        try {
          const st = G.relWeb.stateOf(s, pair.id);
          if (st === 'trust' || st === 'resonance') return true;
        } catch (_) { /* 폴백 */ }
      }
    }
    return bondOf(s, idA) >= 2 && bondOf(s, idB) >= 2;
  }

  function recordChronicle(s, id, title, outcome, cat) {
    ensureSave(s);
    if (!s) return;
    const hit = s.chronicle.find((e) => e && e.id === id);
    const entry = { id, title, outcome, cat: cat || 'branch', t: Math.round(s.t || 0) };
    if (hit) Object.assign(hit, entry);
    else s.chronicle.push(entry);
  }

  function giveItemSafe(s, itemId, qty) {
    if (!s || !itemId) return;
    const n = qty || 1;
    if (!D.ITEMS || !D.ITEMS[itemId]) return;
    if (G.st && typeof G.st.give === 'function') {
      G.st.give(s, itemId, n);
    } else {
      s.inv[itemId] = (s.inv[itemId] || 0) + n;
    }
  }

  function toast(msg, kind) {
    if (G.ui && typeof G.ui.toast === 'function') G.ui.toast(msg, kind || '');
  }

  function sfx(k) {
    if (G.audio && typeof G.audio.sfx === 'function') G.audio.sfx(k);
  }

  function addClue(s, qid, clueId) {
    ensureSave(s);
    if (!s || !qid || !clueId) return false;
    const box = s.bqClues[qid] = s.bqClues[qid] || {};
    if (box[clueId]) return false;
    box[clueId] = Math.round(s.t || 0) || true;
    if (!s.bqState[qid]) s.bqState[qid] = { status: 'on' };
    else if (s.bqState[qid].status !== 'done') s.bqState[qid].status = 'on';
    if (!s.quests[qid]) s.quests[qid] = { st: 'on', t: Math.round(s.t || 0) };
    return true;
  }

  function hasClue(s, qid, clueId) {
    if (!s) return false;
    if (qid === 'bq_frost_heresy' && clueId === 'hidden_prior_proof') {
      return !!(s.flags && (s.flags['bq:bq_herb_smugglers'] || s.flags['bq:bq_sunken_ledger']));
    }
    return !!(s.bqClues && s.bqClues[qid] && s.bqClues[qid][clueId]);
  }

  function clueCount(s, qid) {
    const q = QUEST_MAP[qid];
    if (!q || !Array.isArray(q.clues)) return 0;
    let n = 0;
    for (const cl of q.clues) {
      if (hasClue(s, qid, cl.id)) n++;
    }
    return n;
  }

  function startQuest(s, qid) {
    ensureSave(s);
    if (!s || !QUEST_MAP[qid]) return false;
    if (s.flags['bq:' + qid]) return false;
    s.bqState[qid] = Object.assign(s.bqState[qid] || {}, { status: 'on' });
    if (!s.quests[qid]) s.quests[qid] = { st: 'on', t: Math.round(s.t || 0) };
    return true;
  }

  function questStatus(s, qid) {
    if (!s) return 'avail';
    if (s.flags && s.flags['bq:' + qid]) return 'done';
    if (s.bqState && s.bqState[qid] && s.bqState[qid].status === 'done') return 'done';
    if (s.bqState && s.bqState[qid] && s.bqState[qid].status === 'on') return 'on';
    if (s.quests && s.quests[qid] && s.quests[qid].st === 'on') return 'on';
    if (clueCount(s, qid) > 0) return 'on';
    if (qid === 'bq_sky_oath' && Array.isArray(s.bqSkyPicks) && s.bqSkyPicks.length > 0) return 'on';
    return 'avail';
  }

  function spotTarget(npcId, reg, offX, offY, label) {
    const people = ST.people && Array.isArray(ST.people.world) ? ST.people.world : [];
    const sp = people.find((p) => p && p.id === npcId);
    if (sp) {
      let x = sp.x, y = sp.y;
      if (typeof sp.at === 'function') {
        try {
          const pos = sp.at(S());
          if (Array.isArray(pos) && Number.isFinite(pos[0]) && Number.isFinite(pos[1])) {
            x = pos[0]; y = pos[1];
          }
        } catch (_) { /* 헤드리스 폴백 */ }
      }
      if (Number.isFinite(x) && Number.isFinite(y)) {
        return { map: 'world', x, y, label };
      }
    }
    const tw = G.ow && G.ow.towns && G.ow.towns[reg];
    if (tw && tw.plaza) {
      return { map: 'world', x: tw.plaza.x + (offX || 0), y: tw.plaza.y + (offY || 0), label };
    }
    if (tw) {
      return { map: 'world', x: tw.x + (tw.w >> 1) + (offX || 0), y: tw.y + (tw.h >> 1) + (offY || 0), label };
    }
    return { map: 'world', x: 100, y: 180, label };
  }

  /* ───────── 하늘로 띄우는 열두 빛깔 서약 후보 6인 ───────── */
  const SKY_CANDIDATES = [
    {
      id: 'volkan',
      label: '볼칸',
      part: '내열 합금 장갑판',
      desc: '검·불 피해 +10% · 화염 저항 강화',
      cast: ['volkan'],
      blessing: '불꽃 모루의 가호',
      apply(d) { d.atk = Math.round(d.atk * 1.10 * 10) / 10; d.fireDmg = (d.fireDmg || 1) + 0.10; },
      line: '성층권 불길에 녹을 쇠는 내 대장간에 없다. 네 검 끝에도 같은 열을 담아 두마.',
    },
    {
      id: 'viola_astel',
      label: '비올라 · 아스텔',
      part: '별자리 항법기',
      desc: '마법 배율 +12% · 최대 MP +16',
      cast: ['viola', 'astel'],
      blessing: '천체 관측의 가호',
      apply(d) { d.magMul = Math.round((d.magMul + 0.12) * 100) / 100; d.mpMax += 16; },
      line: '비올라가 수식을 접고 아스텔이 옛 별표의 오차를 지웠다. 어둠 속에서도 궤도는 흔들리지 않는다.',
    },
    {
      id: 'bolt_sepia',
      label: '볼트 · 세피아',
      part: '이중 기어 추진핵',
      desc: '스킬 대기시간 -10% · 최대 기력 +18',
      cast: ['bolt', 'sepia'],
      blessing: '정밀 태엽의 가호',
      apply(d) { d.stamMax = (d.stamMax || 100) + 18; },
      cdMul: 0.90,
      line: '연료 낭비 없이 최대 출력을 뽑는 배관이다. 세피아가 외벽에 조용한 하늘빛 표식을 새겼다.',
    },
    {
      id: 'luce_gab',
      label: '루체 · 가브',
      part: '해풍 방향타',
      desc: '활 공격 +10% · 이동·회피 속도 +6%',
      cast: ['luce', 'gab'],
      blessing: '등대 해풍의 가호',
      apply(d) { d.bowAtk = Math.round(d.bowAtk * 1.10 * 10) / 10; d.moveSpd = (d.moveSpd || 1) + 0.06; },
      line: '바다에서 길 잃지 않게 잡아 주던 돛의 결을 하늘 배에 옮겼다. 바람이 늘 등 뒤에서 불어 준다.',
    },
    {
      id: 'lumie',
      label: '루미에',
      part: '성광 방열막',
      desc: '최대 체력 +12 · 받는 피해 -6%',
      cast: ['lumie'],
      blessing: '백은 성광의 가호',
      apply(d) { d.hpMax += 12; d.def = Math.max(0.25, d.def * 0.94); },
      line: '떨어지는 불티로부터 모두를 감싸는 얇은 막입니다. 기도 대신 당신의 무사 귀환을 걸겠습니다.',
    },
    {
      id: 'goldy',
      label: '골디',
      part: '특급 합금 · 자금 조달',
      desc: '골드 획득 +18% · 치명타 +5%',
      cast: ['goldy'],
      blessing: '황금 회계의 가호',
      apply(d) { d.goldMul = (d.goldMul || 1) + 0.18; d.crit = Math.min(0.85, d.crit + 0.05); },
      line: '공짜는 없다만, 이건 대륙 전체가 지는 빚에 대한 선금이다. 가장 질긴 합금으로 값을 쳐 두지.',
    },
  ];
  const SKY_MAP = {};
  SKY_CANDIDATES.forEach((c) => { SKY_MAP[c.id] = c; });

  function skyPicksOf(s) {
    if (!s) return [];
    const raw = Array.isArray(s.bqSkyPicks) ? s.bqSkyPicks : [];
    const out = [];
    for (const id of raw) {
      if (SKY_MAP[id] && !out.includes(id)) out.push(id);
    }
    return out.slice(0, 3);
  }

  function toggleSkyPick(s, allyId) {
    ensureSave(s);
    if (!s || !SKY_MAP[allyId]) return skyPicksOf(s);
    const cur = skyPicksOf(s);
    const idx = cur.indexOf(allyId);
    if (idx >= 0) {
      cur.splice(idx, 1);
    } else if (cur.length < 3) {
      cur.push(allyId);
    } else {
      cur.shift();
      cur.push(allyId);
    }
    s.bqSkyPicks = cur;
    if (cur.length > 0 && !s.flags['bq:bq_sky_oath']) startQuest(s, 'bq_sky_oath');
    return cur;
  }

  /* ───────── 6대 비선형 분기 퀘스트 정의 ───────── */
  const QUESTS = [
    {
      id: 'bq_herb_smugglers',
      title: '밤안개 약초 밀반출 사건',
      region: '그린 ↔ 레드',
      regionKey: 'green',
      cat: 'branch',
      col: '#8ae08a',
      relatedCast: ['evelyn', 'noah', 'volkan', 'lea', 'midnight', 'lyra', 'gordi'],
      approaches: ['단서 3종 조사', '기사단 공적 보고', '지하 약방 지원', '이중 공급망', '공개 진료소 설립(♥)'],
      clues: [
        { id: 'trail_green', label: '그린 외곽 수레 바퀴 자국과 젖은 약초 봉투' },
        { id: 'crate_red', label: '레드 골목의 붉은 밀랍이 찍힌 상자' },
        { id: 'ledger_note', label: '봉납 기록부에서 빠져나간 은색 약초 수량 메모' },
      ],
      hint: '그린 마을 남서 외곽의 약초 감시관과 레드 외곽 상자를 살펴 단서 3종을 모은다.',
      rippleNote: '이 사건의 결말은 훗날 화이트 「백은 성당의 금지된 약방」의 숨은 증언을 해금한다.',
      summary: '빛바램 증세를 늦추는 은색 약초가 밤마다 그린 마을을 빠져나가 레드 광산 골목으로 흘러든다. 공식 징수 원부에서는 누락된 물량이지만, 수레 자국은 빈민가 병동과 연결되어 있다. 단속과 묵인 사이에서 어느 편에 설지 결정해야 한다.',
      decisionNodes: [
        {
          id: 'herb_trail',
          title: '밀반출 수레 추적',
          condition: '그린 외곽 단서 확인 및 레드 상자 조사',
          options: [
            { label: '수사 기록과 약초 수량 대조', consequence: '봉납 기록의 누락 수량을 확보하고 결말 분기로 진입한다.' },
            { label: '레드 골목 밀랍 상자 직접 확인', consequence: '지하 병동 긴급분 인장을 찾아 공급처의 사정을 파악한다.' },
          ],
        },
        {
          id: 'herb_verdict',
          title: '은색 약초 공급망 처분',
          condition: '결말 선택 시점 (공개 진료소는 에벨린 · 노아 인연 2 이상)',
          options: [
            { label: '기사단 공식 보고', consequence: '밀반출로가 봉쇄되고 질서 성향이 높아지며, 약품 규제가 강화된다.' },
            { label: '지하 약방 지원 · 이중 공급망', consequence: '환자들이 계속 약을 구하며 새벽단 또는 밤의 세력과 신뢰가 깊어진다.' },
            { label: '공개 진료소 설립', consequence: '마을 서명과 에벨린의 명성으로 합법 진료소가 열리고 성장 점수를 얻는다.' },
          ],
        },
      ],
      impacts: {
        world: '그린 · 레드 마을 약초 공급 방식과 경비 태세가 달라지고, 화이트 약방 사건의 숨은 증언이 열린다.',
        dialogue: '세린드 · 레아 · 볼칸 · 고르디가 택한 결말을 언급하며 후속 반응이 바뀐다.',
        combat: '지원 물약과 연막·화염유 등 선택 결말에 맞는 전투 소모품 보상을 획득한다.',
        ending: '여명 · 질서 · 밤 성향 점수와 연대기 기록에 반영되어 결말의 민심 서사를 바꾼다.',
      },
      target(s) {
        if (!hasClue(s, 'bq_herb_smugglers', 'trail_green')) {
          return spotTarget('bq_npc_herb', 'green', -9, 7, '그린 남서 외곽 · 감시관 세린드');
        }
        if (!hasClue(s, 'bq_herb_smugglers', 'crate_red')) {
          return spotTarget('bq_clue_herb_crate', 'red', -10, 7, '레드 남서 외곽 · 붉은 밀랍 상자');
        }
        return spotTarget('bq_npc_herb', 'green', -9, 7, '그린 남서 외곽 · 세린드와 결말 선택');
      },
      branches: [
        {
          id: 'report_order',
          label: '이장 · 기사단에 공식 보고',
          outcome: '밀반출 경로가 봉쇄되고 기사단의 통제가 강화되었다. 대신 마을 약품 공급은 한동안 더 까다로워졌다.',
          reward: { gold: 450, items: [['potion_r', 3]], bond: { gordi: 2, cassian: 1 }, route: { order: 2 }, flags: { bq_herb_strict: true } },
        },
        {
          id: 'support_underground',
          label: '레아 · 볼칸 지하 약방 지원',
          outcome: '추적망을 피해 붉은 산 아래 지하 약방이 열렸다. 빛바램 환자들이 밤마다 조용히 약을 받아 간다.',
          reward: { gold: 280, items: [['food_tteok', 2], ['tc_oil_fire', 1]], bond: { lea: 2, volkan: 2 }, route: { dawn: 2 }, flags: { bq_herb_cellar: true } },
        },
        {
          id: 'dual_supply',
          label: '미드나잇 · 리라 이중 공급망',
          outcome: '겉으로는 공식 회계부를 맞추고, 뒷길로는 가장 급한 환자들에게 약초가 흘러드는 이중 통로가 자리를 잡았다.',
          reward: { gold: 520, items: [['tc_smoke', 2], ['potion_b', 2]], bond: { midnight: 2, lyra: 2 }, route: { night: 2 }, flags: { bq_herb_dual: true } },
        },
        {
          id: 'public_clinic',
          label: '공개 마을 진료소 설립',
          reqText: '♥ 에벨린 · 노아 인연 2 이상',
          canPick: (s) => bondOf(s, 'evelyn') >= 2 && bondOf(s, 'noah') >= 2,
          outcome: '에벨린의 옛 이름과 마을의 서명이 합쳐져 누구나 낮에도 드나드는 공개 진료소가 세워졌다.',
          reward: { gold: 380, items: [['potion_g', 2]], bond: { evelyn: 2, noah: 2 }, route: { dawn: 1, order: 1 }, pts: 1, flags: { bq_clinic_open: true } },
        },
      ],
    },
    {
      id: 'bq_sunken_ledger',
      title: '침몰한 징수선의 이중 암호',
      region: '블루 ↔ 옐로',
      regionKey: 'blue',
      cat: 'branch',
      col: '#6fd8ff',
      relatedCast: ['hemia', 'pika', 'cassian', 'luce', 'gab', 'goldy', 'viola'],
      approaches: ['헤미아 암호 해독 [지력]', '피카 열쇠 탈취 [솜씨]', '봉쇄 돌파 전투'],
      clues: [
        { id: 'cipher_plate', label: '난파선에서 건진 이중 암호 동판' },
        { id: 'sparrow_key', label: '참새단이 빼낸 해군 화물칸 예비 열쇠' },
        { id: 'manifest_copy', label: '실제 수송량과 천휘 관측치가 엇갈리는 선하증권 사본' },
      ],
      hint: '블루 항구 남서 외곽의 침수 조사원에게 사건을 듣고, 암호 해독 · 열쇠 탈취 · 봉쇄 돌파 중 한 경로로 진실을 캐낸다.',
      rippleNote: '이 사건에서 밝혀낸 기록은 화이트 「백은 성당의 금지된 약방」의 숨은 증언을 해금한다.',
      summary: '침몰한 징수선 화물칸에서 이중 암호 동판이 건져 올려지며 블루 항구와 옐로 대상 사이에 긴장이 감돈다. 공표된 성광세 수치보다 실제 수송량이 컸다는 정황이 드러나자 감찰·조합·암거래 세력이 모두 동판을 노린다.',
      decisionNodes: [
        {
          id: 'ledger_access',
          title: '화물칸 사본 확보 방식',
          condition: '조사원 도미닉과 첫 접촉',
          options: [
            { label: '헤미아 암호 해독 [지력 7 권장]', consequence: '동판 원문을 해독해 옐로 사본 단서까지 단숨에 이어 간다.' },
            { label: '참새단 예비 열쇠 탈취 [솜씨 7 권장]', consequence: '봉쇄를 피해 조용히 화물칸 예비 열쇠를 빼낸다.' },
            { label: '기사단 봉쇄선 정면 돌파', consequence: '즉시 경비병과 전투가 벌어지며 승리하면 비밀 사본을 얻는다.' },
          ],
        },
        {
          id: 'ledger_handover',
          title: '이중 암호 동판의 귀속',
          condition: '단서 확보 후 결말 선택 (천문 공동 고발은 비올라 · 루체 신뢰 이상)',
          options: [
            { label: '카시안 감찰 인계 · 항구 조합 폭로', consequence: '부당 징수 항로를 동결하거나 선원들의 자경 협약을 출범시킨다.' },
            { label: '골디 비밀 거래 · 천문 왜곡 공동 고발', consequence: '큰 자금을 챙기거나 흑점 접근과 성광세의 상관관계를 공표한다.' },
          ],
        },
      ],
      impacts: {
        world: '블루 항구와 옐로 상단의 거래 질서가 변하고 화이트 약방 사건의 숨은 증언이 해금된다.',
        dialogue: '도미닉 · 카시안 · 루체 · 골디가 항해 기록과 동판의 행방을 거론한다.',
        combat: '봉쇄선 돌파 선택 시 즉시 경비병 매복전이 발생하며, 결말에 따라 기술 조각과 폭약을 받는다.',
        ending: '성광세 왜곡 폭로 여부가 연대기와 후반 세력 평가에 기록된다.',
      },
      target(s) {
        if (!hasClue(s, 'bq_sunken_ledger', 'cipher_plate') && !hasClue(s, 'bq_sunken_ledger', 'sparrow_key')) {
          return spotTarget('bq_npc_ledger', 'blue', -9, 7, '블루 남서 외곽 · 조사원 도미닉');
        }
        if (!hasClue(s, 'bq_sunken_ledger', 'manifest_copy')) {
          return spotTarget('bq_clue_ledger_agent', 'yellow', -8, 6, '옐로 남서 외곽 · 중개인 라자');
        }
        return spotTarget('bq_npc_ledger', 'blue', -9, 7, '블루 남서 외곽 · 도미닉과 결말 선택');
      },
      branches: [
        {
          id: 'cassian_audit',
          label: '카시안 감찰 인계',
          outcome: '이중 암호 원부가 공식 감찰 기록으로 편입되었다. 부당 징수 항로 일부가 동결되었다.',
          reward: { gold: 560, items: [['potion_g', 1], ['potion_b', 2]], bond: { cassian: 2 }, route: { order: 2 }, flags: { bq_ledger_audit: true } },
        },
        {
          id: 'guild_expose',
          label: '루체 · 항구 조합 폭로',
          outcome: '부두 종탑에 조작된 봉납표가 내걸렸고, 항구 조합이 뱃사람들을 지키는 자경 협약을 맺었다.',
          reward: { gold: 480, items: [['arrows10', 2], ['tc_dash_tonic', 1]], bond: { luce: 2, gab: 2 }, route: { dawn: 2 }, flags: { bq_ledger_exposed: true } },
        },
        {
          id: 'goldy_blackmail',
          label: '골디 협박 · 비밀 거래',
          outcome: '회계부의 허점을 쥔 대가로 막대한 자금과 황금 시장의 묵인을 끌어냈다. 빚과 비밀이 함께 남았다.',
          reward: { gold: 920, items: [['bombs5', 2]], bond: { goldy: 2, pika: 1 }, route: { night: 2 }, flags: { bq_ledger_deal: true } },
        },
        {
          id: 'astro_joint',
          label: '천문 왜곡 공동 고발',
          reqText: '✦ 비올라 · 루체 신뢰 이상',
          canPick: (s) => relTrustOrBetter(s, 'viola', 'luce'),
          outcome: '등대 항해기록과 학원 별표가 겹쳐지며 성광세 징수량과 흑점 접근의 상관관계가 세상에 처음으로 공표되었다.',
          reward: { gold: 680, items: [['skill_shard', 1]], bond: { viola: 2, luce: 2 }, route: { dawn: 1, order: 1 }, pts: 1, flags: { bq_astro_exposed: true } },
        },
      ],
    },
    {
      id: 'bq_mirror_impostor',
      title: '거울 숲의 도플갱어 재판',
      region: '퍼플 ↔ 무지개',
      regionKey: 'purple',
      cat: 'branch',
      col: '#d8b0ff',
      relatedCast: ['vera', 'viola', 'sybil', 'lyra', 'midnight', 'rolo'],
      approaches: ['3인 증언 수집', '무력 토벌', '거울등 봉인 [지력]', '기억 해방(♥)', '천년제 잠입 밀약'],
      clues: [
        { id: 'vera_testimony', label: '베라 교수의 증언 — 출석부에서 지워진 두 이름' },
        { id: 'viola_testimony', label: '비올라의 증언 — 거울등 아래서 뒤집힌 주문 반사각' },
        { id: 'sybil_testimony', label: '시빌 할멈의 증언 — 수면 너머로 새어 나온 옛 그림자' },
      ],
      hint: '퍼플 외곽 거울 조사관과 무지개 외곽의 흔적을 따라 베라 · 비올라 · 시빌 세 사람의 증언을 모은다.',
      rippleNote: '결말에 따라 거울 숲의 기억이 봉인되거나 무지개 천년제의 밤길이 열린다.',
      summary: '퍼플 학원 바깥 거울 숲에 학생들의 모습을 흉내 내는 허상이 나타나 소동이 일었다. 베라와 비올라는 출석부에서 지워진 이름을 짚어 내고, 무지개 섬의 시빌은 그 그림자가 잊힌 기억의 메아리라고 말한다.',
      decisionNodes: [
        {
          id: 'mirror_witness',
          title: '세 증언의 대조',
          condition: '퍼플 기록관 클레어 및 무지개 안내인 방문',
          options: [
            { label: '학원 기록과 주문 반사각 확보', consequence: '베라와 비올라의 증언을 모아 거울등의 왜곡 원인을 특정한다.' },
            { label: '시빌 할멈의 기억 수거', consequence: '허상이 악의가 아닌 미련의 잔영임을 밝혀 해방 선택지를 연다.' },
          ],
        },
        {
          id: 'mirror_sentence',
          title: '거울등과 잔영에 대한 판결',
          condition: '결말 선택 시점 (기억 해방은 리라 · 시빌 인연 2 이상)',
          options: [
            { label: '무력 토벌 · 거울등 봉인', consequence: '즉각 안전을 되찾지만 지워진 사연은 숲 아래에 남거나 봉인된다.' },
            { label: '기억 해방 · 천년제 잠입 밀약', consequence: '잔영에 이름을 돌려주거나 허상을 미끼로 밤길 통로를 확보한다.' },
          ],
        },
      ],
      impacts: {
        world: '거울 숲의 안전도와 무지개 천년제 야간 잠입 경로가 결말에 따라 달라진다.',
        dialogue: '베라 · 비올라 · 시빌 · 리라 · 미드나잇의 후일담 대사가 분기된다.',
        combat: '함성 뿔피리 · 간파 두루마리 · 연막탄 등 전술 소모품을 얻는다.',
        ending: '잊힌 이름들을 기억할지 봉인할지가 연대기에 새겨진다.',
      },
      target(s) {
        if (!hasClue(s, 'bq_mirror_impostor', 'vera_testimony') || !hasClue(s, 'bq_mirror_impostor', 'viola_testimony')) {
          return spotTarget('bq_npc_mirror', 'purple', -10, 8, '퍼플 남서 외곽 · 기록관 클레어');
        }
        if (!hasClue(s, 'bq_mirror_impostor', 'sybil_testimony')) {
          return spotTarget('bq_clue_mirror_echo', 'rainbow', -10, 7, '무지개 남서 외곽 · 거울등 파편 안내인');
        }
        return spotTarget('bq_npc_mirror', 'purple', -10, 8, '퍼플 남서 외곽 · 클레어와 판결 선택');
      },
      branches: [
        {
          id: 'force_slay',
          label: '무력 토벌',
          outcome: '거울 숲을 떠돌던 허상이 산산조각 났다. 위협은 멎었으나 지워진 이름들의 사연은 끝내 묻혔다.',
          reward: { gold: 640, items: [['tc_warhorn', 1], ['potion_r', 2]], bond: { volkan: 1, cassian: 1 }, route: { dawn: 2 }, flags: { bq_mirror_slain: true } },
        },
        {
          id: 'seal_mirror',
          label: '비올라와 거울등 봉인',
          reqText: '지력 8 이상 권장 (선택 가능)',
          outcome: '반사각 수식을 다시 맞춰 거울등을 영구 봉인했다. 학원의 밤길이 안전해지고 비올라의 기록이 하나 더 늘었다.',
          reward: { gold: 580, items: [['potion_b', 3], ['tc_scroll_reveal', 1]], bond: { viola: 2, vera: 2 }, route: { order: 2 }, flags: { bq_mirror_sealed: true } },
        },
        {
          id: 'free_memories',
          label: '지워진 학생들의 기억 해방',
          reqText: '♥ 리라 · 시빌 인연 2 이상',
          canPick: (s) => bondOf(s, 'lyra') >= 2 && bondOf(s, 'sybil') >= 2,
          outcome: '리라의 선율에 맞춰 거울 속 잔영들이 각자의 이름으로 돌아갔다. 헛된 그림자가 평온한 여운으로 흩어졌다.',
          reward: { gold: 520, items: [['potion_g', 2]], bond: { lyra: 2, sybil: 2 }, route: { dawn: 1, night: 1 }, pts: 1, flags: { bq_mirror_freed: true } },
        },
        {
          id: 'festival_pact',
          label: '미드나잇과 천년제 잠입 밀약',
          outcome: '가짜 허상을 미끼로 삼아 무지개 천년제의 감시망을 우회할 비밀 통로를 확보했다.',
          reward: { gold: 820, items: [['tc_smoke', 2], ['bombs5', 2]], bond: { midnight: 2, pika: 1 }, route: { night: 2 }, flags: { bq_festival_pact: true } },
        },
      ],
    },
    {
      id: 'bq_frost_heresy',
      title: '백은 성당의 금지된 약방',
      region: '화이트 ↔ 그레이',
      regionKey: 'white',
      cat: 'branch',
      col: '#cfe8ff',
      relatedCast: ['lumie', 'edel', 'bolt', 'sepia', 'cassian', 'iska'],
      approaches: ['공개 변호', '야간 밀반입', '기사단 압수', '성광 정화등 공동 개발(✦)'],
      clues: [
        { id: 'frost_recipe', label: '그레이 폐기함에서 나온 얼음 약재 배합표' },
        { id: 'sanctuary_log', label: '백은 성당 지하의 미기록 진료 회계부' },
        { id: 'hidden_prior_proof', label: '숨은 증언 — 약초 밀반출·침몰선 사건에서 이어진 결정적 증거', hiddenUntilRipple: true },
      ],
      hint: '화이트 외곽 수련 사제와 그레이 외곽의 약병을 조사한다. 그린·레드 또는 블루·옐로 분기를 먼저 마치면 숨은 증언이 해금된다.',
      rippleNote: 'bq_herb_smugglers 또는 bq_sunken_ledger 완료 시 숨은 증언이 자동으로 열린다.',
      summary: '화이트 백은 성당 지하에서 교단의 허가를 받지 않은 해열제 배합 흔적이 적발되었다. 그레이 폐기함에서 발견된 볼트의 메모는 이 약방이 피난민의 빛바램 열병을 막던 마지막 보루였음을 가리킨다.',
      decisionNodes: [
        {
          id: 'frost_evidence',
          title: '숨은 증언과 배합표 확보',
          condition: '화이트 안나 · 그레이 약병함 조사 (선행 분기 완료 시 숨은 증언 자동 해금)',
          options: [
            { label: '그레이 서리 약병함 회수', consequence: '볼트의 필체가 담긴 얼음 약재 배합표를 확보한다.' },
            { label: '이전 분기 사건 증거 연동', consequence: '약초 밀반출 또는 침몰선 사건 기록이 결정적 증언으로 작용한다.' },
          ],
        },
        {
          id: 'frost_verdict',
          title: '금지된 약방의 존폐',
          condition: '결말 선택 시점 (성광 정화등은 루미에 · 볼트 신뢰 이상)',
          options: [
            { label: '공개 변호 · 야간 밀반입', consequence: '성당이 문을 정식으로 열거나 눈보라 속 비밀 보급이 유지된다.' },
            { label: '기사단 압수 · 성광 정화등 개발', consequence: '원칙대로 봉인하거나 빛바램을 늦추는 새 장치를 완성한다.' },
          ],
        },
      ],
      impacts: {
        world: '백은 성당 병동의 운영 방식과 그레이·화이트 간 물자 흐름이 바뀐다.',
        dialogue: '안나 · 루미에 · 에델 · 볼트 · 세피아가 성광 정화등과 약방 판결을 언급한다.',
        combat: '서리 연마유, 영약, 기술 조각 등 결말 맞춤형 전투 보상이 지급된다.',
        ending: '선행 사건과의 연동 여부가 연대기 기록을 한층 풍부하게 만든다.',
      },
      target(s) {
        if (!hasClue(s, 'bq_frost_heresy', 'sanctuary_log')) {
          return spotTarget('bq_npc_frost', 'white', -9, 7, '화이트 남서 외곽 · 조사관 안나');
        }
        if (!hasClue(s, 'bq_frost_heresy', 'frost_recipe')) {
          return spotTarget('bq_clue_frost_vial', 'gray', -10, 8, '그레이 남서 외곽 · 폐기된 서리 약병함');
        }
        return spotTarget('bq_npc_frost', 'white', -9, 7, '화이트 남서 외곽 · 안나와 판결 선택');
      },
      branches: [
        {
          id: 'public_defense',
          label: '루미에 · 에델 앞 공개 변호',
          outcome: '금지된 약방이 사실은 피난민을 살리려던 마지막 보루였음이 인정되어, 백은 성당이 약방의 문을 정식으로 열었다.',
          reward: { gold: 660, items: [['potion_g', 2]], bond: { lumie: 2, edel: 2 }, route: { order: 2 }, flags: { bq_frost_open: true } },
        },
        {
          id: 'night_smuggle',
          label: '볼트 · 세피아 야간 밀반입',
          outcome: '눈보라가 몰아치는 밤마다 세피아의 등불을 따라 약 상자가 성당 지하로 조용히 흘러든다.',
          reward: { gold: 740, items: [['tc_oil_ice', 2], ['tc_smoke', 1]], bond: { bolt: 2, sepia: 2 }, route: { night: 2 }, flags: { bq_frost_smuggle: true } },
        },
        {
          id: 'order_seize',
          label: '기사단 연구 압수',
          outcome: '약방의 기구와 기록부가 전부 봉인되었다. 절차는 지켜졌지만, 병동의 불빛은 절반으로 줄어들었다.',
          reward: { gold: 820, items: [['bombs5', 2], ['potion_r', 3]], bond: { cassian: 1, gordi: 1 }, route: { order: 2 }, flags: { bq_frost_seized: true } },
        },
        {
          id: 'purity_lamp',
          label: '성광 정화등 공동 개발',
          reqText: '✦ 루미에 · 볼트 신뢰 이상',
          canPick: (s) => relTrustOrBetter(s, 'lumie', 'bolt'),
          outcome: '루미에의 백광과 볼트의 방열 회로가 하나로 맞물려, 빛바램을 늦추는 성광 정화등이 탄생했다.',
          reward: { gold: 780, items: [['skill_shard', 1]], bond: { lumie: 2, bolt: 2, sepia: 1 }, route: { dawn: 2, order: 1 }, pts: 1, flags: { bq_purity_lamp: true } },
        },
      ],
    },
    {
      id: 'bq_shadow_ballad',
      title: '검은 성의 지워진 악장',
      region: '블랙 ↔ 단풍 / 안개',
      regionKey: 'black',
      cat: 'branch',
      col: '#c8a8ff',
      relatedCast: ['lyra', 'nocturne', 'midnight', 'octavio', 'vera', 'hemia'],
      approaches: ['3지역 악보 조각 추적', '광장 공개 연주', '녹턴 비밀 전달', '금고 열쇠 거래', '도서관 봉인'],
      clues: [
        { id: 'frag_black', label: '검은 성 외벽에서 찾은 첫 악장 — 「무너진 종의 쉼표」' },
        { id: 'frag_amber', label: '단풍 협곡 바람틈의 둘째 악장 — 「이름 없는 자장가」' },
        { id: 'frag_mist', label: '안개 늪 나루터의 셋째 악장 — 「돌아오지 않는 화음」' },
      ],
      hint: '블랙 외곽의 악보 수집가로부터 시작해 단풍 협곡과 안개 늪에 흩어진 세 악장 조각을 추적한다.',
      rippleNote: '이 악장은 녹턴과 리라의 오랜 균열, 그리고 대도서관 금서고의 봉인과 맞닿아 있다.',
      summary: '검은 성 외벽의 틈에서 금지된 옛 악장의 첫 조각이 발견되었다. 남은 두 조각은 단풍 협곡과 안개 늪에 흩어져 있으며, 세 악장이 합쳐지면 오래전에 지워진 사람들의 이름과 녹턴의 과거가 드러난다.',
      decisionNodes: [
        {
          id: 'ballad_collect',
          title: '세 악장 조각 수거',
          condition: '블랙 · 단풍 협곡 · 안개 늪 외곽 탐색',
          options: [
            { label: '단풍 협곡 바람틈 조각 수거', consequence: '둘째 악장 「이름 없는 자장가」를 확보한다.' },
            { label: '안개 늪 나루터 조각 수거', consequence: '셋째 악장 「돌아오지 않는 화음」을 확보한다.' },
          ],
        },
        {
          id: 'ballad_fate',
          title: '완성된 악장의 행방',
          condition: '결말 선택 시점',
          options: [
            { label: '광장 공개 연주 · 녹턴 비밀 전달', consequence: '대중에게 기억을 되돌리거나 녹턴과의 개인적 거리를 좁힌다.' },
            { label: '금고 열쇠 거래 · 도서관 영구 보존', consequence: '큰 보수와 거래하거나 학술 문헌으로 안전하게 봉인한다.' },
          ],
        },
      ],
      impacts: {
        world: '금지된 악장의 공개·보존 상태가 결정되며 대도서관 서고 기록이 갱신된다.',
        dialogue: '실비아 · 리라 · 녹턴 · 옥타비오의 대화에 악장 결말이 반영된다.',
        combat: '번개 연마유, 함성 뿔피리, 기술 조각 등 후반 전투 자원을 획득한다.',
        ending: '녹턴과 리라의 오랜 균열을 바라보는 결말의 여운이 달라진다.',
      },
      target(s) {
        if (!hasClue(s, 'bq_shadow_ballad', 'frag_black')) {
          return spotTarget('bq_npc_ballad', 'black', -10, 8, '블랙 남서 외곽 · 수집가 실비아');
        }
        if (!hasClue(s, 'bq_shadow_ballad', 'frag_amber')) {
          return spotTarget('bq_clue_ballad_sheet', 'amber', -10, 8, '단풍 협곡 남서 외곽 · 바람틈 악보 조각');
        }
        if (!hasClue(s, 'bq_shadow_ballad', 'frag_mist')) {
          return spotTarget('bq_clue_ballad_mist', 'mist', -9, 7, '안개 늪 남서 외곽 · 젖은 오선지 나루지기');
        }
        return spotTarget('bq_npc_ballad', 'black', -10, 8, '블랙 남서 외곽 · 실비아와 결말 선택');
      },
      branches: [
        {
          id: 'public_concert',
          label: '리라와 광장 공개 연주',
          outcome: '금지되었던 악장이 저녁 광장에 울려 퍼졌다. 수많은 사람들이 오래전에 지워진 이름을 다시 기억해 냈다.',
          reward: { gold: 720, items: [['potion_g', 2], ['food_tteok', 2]], bond: { lyra: 2, toria: 1 }, route: { dawn: 2 }, flags: { bq_ballad_played: true } },
        },
        {
          id: 'gift_nocturne',
          label: '녹턴에게 비밀 전달',
          outcome: '녹턴은 말없이 마지막 마디를 덮어 품에 넣었다. 검은 성의 그림자가 처음으로 너에게 빗장을 조금 늦춰 주었다.',
          reward: { gold: 680, items: [['tc_oil_bolt', 2]], bond: { nocturne: 3, lyra: 1 }, route: { night: 2 }, flags: { bq_ballad_nocturne: true } },
        },
        {
          id: 'vault_deal',
          label: '미드나잇 금고 열쇠 거래',
          outcome: '원본 악보를 넘긴 대가로 밤의 금고 열쇠와 막대한 보수를 받았다. 진실은 거래의 저울 위에서 침묵했다.',
          reward: { gold: 1150, items: [['bombs5', 2], ['tc_warhorn', 1]], bond: { midnight: 2, goldy: 1 }, route: { night: 2 }, flags: { bq_ballad_sold: true } },
        },
        {
          id: 'library_seal',
          label: '옥타비오 · 베라 도서관 봉인',
          outcome: '세 악장이 대도서관 가장 깊은 서고에 정식 학술 문헌으로 보존되어, 훗날의 학자들에게 온전히 전해지게 되었다.',
          reward: { gold: 760, items: [['skill_shard', 1], ['potion_b', 2]], bond: { octavio: 2, vera: 2, hemia: 1 }, route: { order: 2 }, flags: { bq_ballad_sealed: true } },
        },
      ],
    },
    {
      id: 'bq_sky_oath',
      title: '하늘로 띄우는 열두 빛깔 서약',
      region: '알록달록 ↔ 전 대륙',
      regionKey: 'colorful',
      cat: 'oath',
      col: '#ffe070',
      relatedCast: ['volkan', 'viola', 'astel', 'bolt', 'sepia', 'luce', 'gab', 'lumie', 'goldy'],
      approaches: ['협력 후보 6인 중 3인 자유 선택', '무한호 핵심 부품 조달', '고유 전투 축복 3종 각인'],
      clues: [
        { id: 'sky_pick_1', label: '첫 번째 핵심 부품 서약 체결' },
        { id: 'sky_pick_2', label: '두 번째 핵심 부품 서약 체결' },
        { id: 'sky_pick_3', label: '세 번째 핵심 부품 서약 체결' },
      ],
      hint: '알록달록 곶 외곽의 무한호 조율사에게 협력 후보 6인(볼칸 / 비올라·아스텔 / 볼트·세피아 / 루체·가브 / 루미에 / 골디) 중 3인을 선택한다.',
      rippleNote: '선택한 3인의 고유 전투 축복이 영구히 적용되며 연대기에 동행자로 새겨진다.',
      summary: '흑점 일식이 다가오는 가운데 무한호를 성층권 너머로 띄울 핵심 부품 세 자리가 비어 있다. 대륙 최고의 장인과 항해사, 학자 여섯 팀 중 세 팀을 직접 골라 출정의 서약을 완성해야 한다.',
      decisionNodes: [
        {
          id: 'sky_crew',
          title: '무한호 핵심 부품 3팀 선정',
          condition: '알록달록 곶 조율사 노엘과 대화',
          options: [
            { label: '화력 · 기동 중심 (볼칸 / 볼트·세피아 / 골디)', consequence: '공격력·스킬 회전·골드 획득 축복을 중심으로 조합한다.' },
            { label: '항법 · 생존 중심 (비올라·아스텔 / 루체·가브 / 루미에)', consequence: '마법·활·방어·이동 속도 축복을 균형 있게 조합한다.' },
            { label: '직접 3팀 자유 선택', consequence: '원하는 세 팀의 고유 패시브 축복을 조합해 영구 각인한다.' },
          ],
        },
        {
          id: 'sky_launch_oath',
          title: '출정 서약 확정 및 축복 각인',
          condition: '3팀 선택 완료 후 서약 체결',
          options: [
            { label: '선택한 3팀으로 서약 체결', consequence: '해당 세 팀의 고유 전투 축복이 영구히 활성화되고 연대기에 새겨진다.' },
            { label: '3팀 미만 상태로 즉시 체결', consequence: '빈 자리는 기본 조합으로 보충해 출정 준비를 마친다.' },
          ],
        },
      ],
      impacts: {
        world: '무한호의 외장 부품과 동행 기록이 선택한 세 팀의 구성으로 확정된다.',
        dialogue: '노엘과 선택된 동행자들이 출정 준비와 각자의 부품에 대해 이야기한다.',
        combat: '선택한 3팀의 고유 축복(공격·마법·활·방어·쿨감·골드 등)이 영구 적용된다.',
        ending: '연대기에 무한호 출정 동행자 3팀이 이름과 함께 새겨진다.',
      },
      target() {
        return spotTarget('bq_npc_sky', 'colorful', -10, 7, '알록달록 곶 남서 외곽 · 조율사 노엘');
      },
      branches: [
        {
          id: 'artisan_trio',
          label: '장인 · 자금 조합 서약',
          defaultPicks: ['volkan', 'bolt_sepia', 'goldy'],
          outcome: '볼칸 · 볼트와 세피아 · 골디가 무한호의 동력과 장갑을 완벽하게 조율했다.',
          reward: { gold: 900, items: [['skill_shard', 1], ['potion_g', 2]], bond: { volkan: 2, bolt: 2, sepia: 1, goldy: 2 }, route: { dawn: 1, night: 1 }, pts: 1 },
        },
        {
          id: 'scholar_trio',
          label: '항해 · 별빛 조합 서약',
          defaultPicks: ['viola_astel', 'luce_gab', 'lumie'],
          outcome: '비올라와 아스텔 · 루체와 가브 · 루미에가 무한호의 항법과 성광 방열막을 완성했다.',
          reward: { gold: 780, items: [['skill_shard', 1], ['potion_g', 2]], bond: { viola: 2, astel: 1, luce: 2, gab: 1, lumie: 2 }, route: { order: 2 }, pts: 1 },
        },
        {
          id: 'dawn_trio',
          label: '전선 · 수호 조합 서약',
          defaultPicks: ['volkan', 'viola_astel', 'lumie'],
          outcome: '볼칸 · 비올라와 아스텔 · 루미에가 검과 별자리, 성광을 하나로 엮어 출정 준비를 마쳤다.',
          reward: { gold: 820, items: [['skill_shard', 1], ['potion_g', 2]], bond: { volkan: 2, viola: 2, lumie: 2 }, route: { dawn: 2 }, pts: 1 },
        },
        {
          id: 'custom_oath',
          label: '자유 선택 3인 서약',
          outcome: '네가 직접 고른 세 동료의 기술과 마음이 무한호에 깃들어, 하늘을 가르는 열두 빛깔 서약이 완성되었다.',
          reward: { gold: 850, items: [['skill_shard', 1], ['potion_g', 2]], route: { dawn: 1, order: 1 }, pts: 1 },
        },
      ],
    },
  ];

  /* ───────── 확장 비선형 분기 퀘스트 2종 (EXTRA_QUESTS · ALL_QUESTS = 8종) ───────── */
  const EXTRA_QUESTS = [
    {
      id: 'bq_amber_echo',
      title: '단풍 협곡의 메아리 밀서',
      region: '단풍 협곡 ↔ 레드',
      regionKey: 'amber',
      cat: 'branch',
      col: '#ffb470',
      relatedCast: ['volkan', 'lea', 'gordi', 'cassian', 'midnight', 'toria'],
      approaches: ['단서 3종 조사', '광장 공개 낭독', '밀서 소각', '새벽단 인계', '협곡 자치기금(♥)'],
      clues: [
        { id: 'echo_scroll', label: '단풍 협곡 우체통에서 찾은 반쯤 젖은 밀서 초본' },
        { id: 'red_wax_seal', label: '레드 용광로 뒷골목의 이중 봉인 인장 조각' },
        { id: 'courier_memo', label: '사라진 파발꾼이 협곡 바위틈에 남긴 최후 메모' },
      ],
      hint: '단풍 마을 남서 외곽의 파발 기록원 마르타를 만나고 레드 외곽 인장 주물공에게서 봉인 흔적을 대조한다.',
      rippleNote: '밀서의 진실은 단풍 협곡 광부 가족들의 보상과 레드 대장간 조합의 신뢰에 직접 닿는다.',
      summary: '단풍 협곡에서 사라진 파발꾼의 가방 대신 붉은 밀랍이 찍힌 밀서 초본이 낡은 우체통에서 발견되었다. 레드 광산의 초과 징수 내역과 사고 책임 떠넘기기가 고스란히 적힌 문서여서, 공개와 은폐 사이에서 치열한 이해관계가 엇갈린다.',
      decisionNodes: [
        {
          id: 'amber_verify',
          title: '밀서 초본의 진위 검증',
          condition: '단풍 협곡 마르타 · 레드 도런 방문',
          options: [
            { label: '이중 봉인 인장 대조', consequence: '레드 용광로 뒷골목의 인장과 밀서의 인장이 같은 주형임을 확인한다.' },
            { label: '파발꾼 최후 메모 회수', consequence: '협곡 바위틈에 숨긴 증인 명단을 확보해 자치기금 협상 근거를 만든다.' },
          ],
        },
        {
          id: 'amber_choice',
          title: '메아리 밀서 처분',
          condition: '결말 선택 시점 (협곡 자치기금은 볼칸 · 레아 인연 2 이상)',
          options: [
            { label: '광장 공개 낭독', consequence: '징수 비리가 낱낱이 드러나지만 협곡과 기사단 사이의 긴장이 높아진다.' },
            { label: '밀서 소각', consequence: '파발꾼 가족의 신변을 지키는 대신 사건은 조용히 덮이고 밤의 성향이 오른다.' },
            { label: '새벽단 인계 · 자치기금 조성', consequence: '반격의 근거로 쓰거나 피해 광부 가족을 돕는 자치기금을 세운다.' },
          ],
        },
      ],
      impacts: {
        world: '단풍 협곡과 레드 사이의 파발 체계 및 피해 광부 지원 기금 여부가 달라진다.',
        dialogue: '마르타 · 도런 · 볼칸 · 레아가 밀서 처분 결과를 기억하며 대사가 변한다.',
        combat: '화염 연마유, 영약, 기술 조각 등 결말에 맞는 전투 물자를 받는다.',
        ending: '협곡 사람들이 기억하는 진실의 방식이 연대기에 기록된다.',
      },
      target(s) {
        if (!hasClue(s, 'bq_amber_echo', 'echo_scroll')) {
          return spotTarget('bq_npc_amber_echo', 'amber', -12, 6, '단풍 협곡 남서 외곽 · 파발 기록원 마르타');
        }
        if (!hasClue(s, 'bq_amber_echo', 'red_wax_seal')) {
          return spotTarget('bq_clue_amber_echo_red', 'red', -12, 9, '레드 남서 외곽 · 인장 주물공 도런');
        }
        return spotTarget('bq_npc_amber_echo', 'amber', -12, 6, '단풍 협곡 남서 외곽 · 마르타와 결말 선택');
      },
      branches: [
        {
          id: 'public_read',
          label: '공개 낭독',
          outcome: '협곡 바람을 타고 밀서의 내용이 광장에 울려 퍼졌다. 숨겨졌던 초과 징수 내역이 백일하에 드러나 협곡 주민들이 다시 목소리를 모았다.',
          reward: { gold: 640, items: [['potion_g', 2], ['tc_warhorn', 1]], bond: { lea: 2, gordi: 1 }, route: { dawn: 1, order: 1 }, flags: { bq_amber_public: true } },
        },
        {
          id: 'burn_letter',
          label: '밀서 소각',
          outcome: '밀서는 단풍잎 위에서 붉은 재로 흩어졌다. 추적당하던 파발꾼의 가족은 평온한 밤을 되찾았지만, 진실의 불씨도 함께 묻혔다.',
          reward: { gold: 580, items: [['tc_smoke', 2], ['potion_b', 2]], bond: { midnight: 2, toria: 1 }, route: { night: 2 }, flags: { bq_amber_burned: true } },
        },
        {
          id: 'hand_dawn',
          label: '새벽단 인계',
          outcome: '봉인된 원본이 새벽단의 연락선으로 넘어갔다. 부당한 징수 책임을 추궁할 단단한 증거가 저항 세력의 손에 쥐어졌다.',
          reward: { gold: 700, items: [['tc_oil_fire', 2], ['bombs5', 2]], bond: { volkan: 2, lea: 1 }, route: { dawn: 2 }, flags: { bq_amber_dawn: true } },
        },
        {
          id: 'canyon_fund',
          label: '협곡 자치기금',
          reqText: '♥ 볼칸 · 레아 인연 2 이상',
          canPick: (s) => bondOf(s, 'volkan') >= 2 && bondOf(s, 'lea') >= 2,
          outcome: '밀서를 지렛대 삼아 피해 보상과 통행료를 정식 기금으로 묶어 냈다. 협곡과 레드의 대장간이 스스로를 지키는 울타리가 세워졌다.',
          reward: { gold: 760, items: [['skill_shard', 1], ['potion_g', 2]], bond: { volkan: 2, lea: 2 }, route: { dawn: 1, order: 1 }, pts: 1, flags: { bq_amber_fund: true } },
        },
      ],
    },
    {
      id: 'bq_mist_ferry',
      title: '안개 늪의 사라진 나룻배',
      region: '안개 습지 ↔ 블루',
      regionKey: 'mist',
      cat: 'branch',
      col: '#7ce8dc',
      relatedCast: ['luce', 'gab', 'cassian', 'hemia', 'midnight', 'sybil'],
      approaches: ['단서 3종 조사', '항로 복구', '피난민 보호', '등대 연동 봉화(✦)', '야간 비밀 항로'],
      clues: [
        { id: 'ferry_rope', label: '안개 나루 말뚝에 끊겨 남은 낡은 삼밧줄' },
        { id: 'blue_manifest', label: '블루 항구 세관에서 누락된 야간 출항 기록표' },
        { id: 'beacon_chart', label: '안개 물길과 등대 시야를 겹쳐 그린 젖은 수로도' },
      ],
      hint: '안개 마을 남서 외곽의 수색원 이안에게서 나룻배 흔적을 확인하고 블루 외곽 야간 부두 서기 테오를 찾는다.',
      rippleNote: '안개 늪과 블루 항구 사이의 물길을 누구에게 열어 줄지가 피난민과 밀항자들의 운명을 가른다.',
      summary: '폭우가 갠 새벽, 안개 습지와 블루 항구를 잇던 마지막 나룻배가 밧줄만 남긴 채 사라졌다. 세관의 출항 기록에서는 배가 존재하지 않았던 것으로 처리되어 있어, 피난민의 탈출과 밀항 항로가 겹친 복잡한 사연이 숨겨져 있다.',
      decisionNodes: [
        {
          id: 'mist_trace',
          title: '사라진 배의 항적 추적',
          condition: '안개 나루 수색원 이안 · 블루 서기 테오 방문',
          options: [
            { label: '끊긴 삼밧줄과 물결 방향 분석', consequence: '배가 떠밀린 게 아니라 고의로 밧줄을 끊어 숨겼다는 정황을 잡는다.' },
            { label: '블루 야간 출항 기록 대조', consequence: '세관 기록에서 지워진 승선 인원이 안개 피난민이었음을 확인한다.' },
          ],
        },
        {
          id: 'mist_route',
          title: '안개 물길의 새 규칙',
          condition: '결말 선택 시점 (등대 연동 봉화는 루체 · 가브 인연 2 이상)',
          options: [
            { label: '항로 복구 · 등대 연동 봉화', consequence: '정식 뱃길을 살리거나 블루 등대 신호를 안개 수로와 연결한다.' },
            { label: '피난민 보호 · 야간 비밀 항로', consequence: '피난민 거점을 보호하거나 밤에만 열리는 비밀 도하선을 유지한다.' },
          ],
        },
      ],
      impacts: {
        world: '안개 습지와 블루 항구 사이의 야간 항로와 봉화 안내 체계가 변화한다.',
        dialogue: '이안 · 테오 · 루체 · 가브가 새로 열린 뱃길에 대한 반응을 들려준다.',
        combat: '질주 비약, 얼음 연마유, 기술 조각 등 수색·기동형 보상을 얻는다.',
        ending: '전란과 흑점을 피해 건넌 사람들의 행적이 연대기에 남는다.',
      },
      target(s) {
        if (!hasClue(s, 'bq_mist_ferry', 'ferry_rope')) {
          return spotTarget('bq_npc_mist_ferry', 'mist', -11, 9, '안개 늪 남서 외곽 · 수색원 이안');
        }
        if (!hasClue(s, 'bq_mist_ferry', 'blue_manifest')) {
          return spotTarget('bq_clue_mist_ferry_blue', 'blue', -11, 6, '블루 남서 외곽 · 야간 서기 테오');
        }
        return spotTarget('bq_npc_mist_ferry', 'mist', -11, 9, '안개 늪 남서 외곽 · 이안과 결말 선택');
      },
      branches: [
        {
          id: 'restore_route',
          label: '항로 복구',
          outcome: '부표와 말뚝을 다시 세워 안개 습지와 블루 항구의 정식 뱃길이 열렸다. 낮에는 물자가 오가고 세관의 감시도 한결 투명해졌다.',
          reward: { gold: 680, items: [['arrows10', 2], ['potion_b', 2]], bond: { cassian: 1, gab: 2 }, route: { order: 2 }, flags: { bq_mist_route: true } },
        },
        {
          id: 'protect_refugees',
          label: '피난민 보호',
          outcome: '나룻배에 올랐던 피난민들의 거처를 안개 깊은 물가에 숨겨 보호하기로 했다. 뱃길은 작아졌지만 누구도 쫓겨나지 않았다.',
          reward: { gold: 620, items: [['potion_g', 2], ['food_udon', 2]], bond: { luce: 2, sybil: 1 }, route: { dawn: 2 }, flags: { bq_mist_refugees: true } },
        },
        {
          id: 'lighthouse_beacon',
          label: '등대 연동 봉화',
          reqText: '✦ 루체 · 가브 인연 2 이상',
          canPick: (s) => bondOf(s, 'luce') >= 2 && bondOf(s, 'gab') >= 2,
          outcome: '블루 등대의 빛줄기가 짙은 안개를 뚫고 늪지 봉화와 맞물렸다. 밤낮 가리지 않고 길을 잃는 배가 크게 줄었다.',
          reward: { gold: 740, items: [['skill_shard', 1], ['tc_dash_tonic', 1]], bond: { luce: 2, gab: 2 }, route: { dawn: 1, order: 1 }, pts: 1, flags: { bq_mist_beacon: true } },
        },
        {
          id: 'secret_night_route',
          label: '야간 비밀 항로',
          outcome: '공식 지도에는 없는 달빛 뱃길이 그대로 남았다. 급한 사람과 은밀한 화물이 안개를 이불 삼아 조용히 바다를 건넌다.',
          reward: { gold: 820, items: [['tc_smoke', 2], ['tc_oil_ice', 1]], bond: { midnight: 2, pika: 1 }, route: { night: 2 }, flags: { bq_mist_secret: true } },
        },
      ],
    },
  ];

  const ALL_QUESTS = QUESTS.concat(EXTRA_QUESTS);
  const QUEST_MAP = {};
  ALL_QUESTS.forEach((q) => {
    QUEST_MAP[q.id] = q;
    D.QUESTS[q.id] = Object.assign({
      id: q.id,
      name: q.title,
      who: q.region,
      cat: q.cat,
      desc: (s) => stepTextOf(s, q),
      after: q.branches[0].outcome,
    }, D.QUESTS[q.id] || {});
  });

  /* ───────── 동적 의뢰 · 소문 게시판 8종 ───────── */
  const CONTRACTS = [
    {
      id: 'ct_green_boar',
      board: 'green',
      region: '그린',
      regionKey: 'green',
      kind: '토벌',
      title: '남서 비탈의 성난 멧돼지',
      desc: '울타리를 들이받는 멧돼지 무리를 몰아내거나, 향기 나는 열매로 숲 깊은 곳으로 유인한다.',
      methods: ['정면 토벌', '미끼 유인 (솜씨 5+)'],
      rewardText: '골드 260 · 빨간 물약 ×2',
      reward: { gold: 260, items: [['potion_r', 2]], bond: { evelyn: 1 } },
    },
    {
      id: 'ct_green_herb_deliv',
      board: 'green',
      region: '그린',
      regionKey: 'green',
      kind: '배달',
      title: '젖지 말아야 할 약초 꾸러미',
      desc: '마을 외곽 병상 집에 들르기 전 비에 젖지 않게 약초 꾸러미와 안부 편지를 전한다.',
      methods: ['신속 배달', '약초 손질 후 전달 (지력 5+)'],
      rewardText: '골드 220 · 파란 물약 ×2',
      reward: { gold: 220, items: [['potion_b', 2]], bond: { noah: 1 } },
    },
    {
      id: 'ct_blue_crab',
      board: 'blue',
      region: '블루',
      regionKey: 'blue',
      kind: '토벌',
      title: '방파제 갑각 무리 정리',
      desc: '밤마다 닻줄을 끊어 놓는 큰 게 무리를 정리해 어선들의 출항을 돕는다.',
      methods: ['방파제 소탕', '그물 덫 설치 (솜씨 6+)'],
      rewardText: '골드 340 · 화살 10개 ×2',
      reward: { gold: 340, items: [['arrows10', 2]], bond: { gab: 1 } },
    },
    {
      id: 'ct_blue_tide_survey',
      board: 'blue',
      region: '블루',
      regionKey: 'blue',
      kind: '조사',
      title: '침수된 조수 부표 기록',
      desc: '수위가 어긋난 세 번째 부표의 눈금을 읽어 대도서관과 등대 쪽에 동시에 넘긴다.',
      methods: ['수치 대조 보고', '등대 일지와 교차 확인 (지력 6+)'],
      rewardText: '골드 320 · 파란 물약 ×2',
      reward: { gold: 320, items: [['potion_b', 2]], bond: { luce: 1, hemia: 1 } },
    },
    {
      id: 'ct_yellow_caravan',
      board: 'yellow',
      region: '옐로',
      regionKey: 'yellow',
      kind: '중재',
      title: '상단과 참새단의 통행료 협상',
      desc: '사막 관문을 두고 맞선 상단과 참새단 사이에서 양쪽 모두 잃지 않을 선을 찾는다.',
      methods: ['공정 분배 합의', '야간 호위 계약 체결'],
      rewardText: '골드 420 · 연막탄 ×1',
      reward: { gold: 420, items: [['tc_smoke', 1]], bond: { pika: 1, goldy: 1 } },
    },
    {
      id: 'ct_yellow_oasis_probe',
      board: 'yellow',
      region: '옐로',
      regionKey: 'yellow',
      kind: '조사',
      title: '마른 우물의 모래 시료',
      desc: '수맥이 끊긴 옛 오아시스 바닥을 파서 염분과 광물 가루의 흔적을 기록한다.',
      methods: ['시료 채취', '별자리 지도와 대조'],
      rewardText: '골드 380 · 질주 비약 ×1',
      reward: { gold: 380, items: [['tc_dash_tonic', 1]], bond: { yana: 1 } },
    },
    {
      id: 'ct_white_wolf',
      board: 'white',
      region: '화이트',
      regionKey: 'white',
      kind: '토벌',
      title: '설원 순례길 늑대 떼 추적',
      desc: '약 수레를 노리는 눈길 늑대 무리를 쫓아내 순례자들의 밤길을 지킨다.',
      methods: ['정면 격퇴', '횃불 경계선 구축'],
      rewardText: '골드 440 · 서리 연마유 ×1',
      reward: { gold: 440, items: [['tc_oil_ice', 1]], bond: { edel: 1 } },
    },
    {
      id: 'ct_white_bell_med',
      board: 'white',
      region: '화이트',
      regionKey: 'white',
      kind: '중재',
      title: '피난민과 수녀원 약품 배분',
      desc: '줄어든 해열제 재고를 두고 다투는 피난민 대표와 수녀원의 분배표를 조율한다.',
      methods: ['증상순 배분표 작성', '추가 약재 조달 약조'],
      rewardText: '골드 400 · 초록 영약 ×1',
      reward: { gold: 400, items: [['potion_g', 1]], bond: { lumie: 1, iska: 1 } },
    },
  ];
  const CONTRACT_MAP = {};
  CONTRACTS.forEach((ct) => { CONTRACT_MAP[ct.id] = ct; });

  function contractStatus(s, cid) {
    if (!s || !s.bqContracts) return 'avail';
    const st = s.bqContracts[cid];
    if (st === 'done' || (st && st.status === 'done')) return 'done';
    if (st === 'on' || (st && st.status === 'on')) return 'on';
    return 'avail';
  }

  function resolveContract(s, cid, method) {
    ensureSave(s);
    const ct = CONTRACT_MAP[cid];
    if (!s || !ct) return { ok: false, reason: 'not_found' };
    if (contractStatus(s, cid) === 'done') return { ok: false, already: true };
    s.bqContracts[cid] = { status: 'done', method: method || ct.methods[0], t: Math.round(s.t || 0) };
    const r = ct.reward || {};
    if (r.gold) s.gold = Math.max(0, (s.gold || 0) + r.gold);
    if (Array.isArray(r.items)) {
      for (const [iid, qty] of r.items) giveItemSafe(s, iid, qty);
    }
    if (r.bond) {
      for (const [k, v] of Object.entries(r.bond)) {
        const real = aliasId(k);
        s.bond[real] = (s.bond[real] || 0) + v;
      }
    }
    recordChronicle(s, 'ct:' + cid, ct.title, (method || ct.methods[0]) + ' 완료', 'contract');
    return { ok: true, contract: ct, method: method || ct.methods[0] };
  }

  /* ───────── 분기 해결 핵심 함수 (중복 보상 방지 가드 포함) ───────── */
  function resolveBranch(s, id, branchId, opts) {
    ensureSave(s);
    opts = opts || {};
    const q = QUEST_MAP[id];
    if (!s || !q) return { ok: false, reason: 'unknown_quest' };
    const existing = s.flags['bq:' + id];
    if (existing) {
      return { ok: false, already: true, branchId: existing, quest: q };
    }
    const br = q.branches.find((b) => b.id === branchId) || null;
    if (!br) return { ok: false, reason: 'unknown_branch' };
    if (!opts.force && typeof br.canPick === 'function' && !br.canPick(s)) {
      return { ok: false, reason: 'requirement_not_met', reqText: br.reqText || '' };
    }

    // bq_sky_oath: 선택 3인 축복 확정
    let chosenPicks = null;
    if (id === 'bq_sky_oath') {
      if (Array.isArray(opts.picks) && opts.picks.length >= 3) {
        chosenPicks = opts.picks.filter((pid) => SKY_MAP[pid]).slice(0, 3);
      } else {
        chosenPicks = skyPicksOf(s);
      }
      if (chosenPicks.length < 3) {
        const def = Array.isArray(br.defaultPicks) ? br.defaultPicks : ['volkan', 'viola_astel', 'lumie'];
        for (const pid of def) {
          if (chosenPicks.length >= 3) break;
          if (!chosenPicks.includes(pid)) chosenPicks.push(pid);
        }
      }
      s.bqSkyPicks = chosenPicks.slice(0, 3);
      s.flags['bq_sky_picks'] = s.bqSkyPicks.join(',');
      addClue(s, 'bq_sky_oath', 'sky_pick_1');
      addClue(s, 'bq_sky_oath', 'sky_pick_2');
      addClue(s, 'bq_sky_oath', 'sky_pick_3');
    }

    const r = br.reward || {};
    if (r.gold) s.gold = Math.max(0, (s.gold || 0) + r.gold);
    if (Array.isArray(r.items)) {
      for (const [iid, qty] of r.items) giveItemSafe(s, iid, qty);
    }
    if (r.bond) {
      for (const [k, v] of Object.entries(r.bond)) {
        const real = aliasId(k);
        s.bond[real] = (s.bond[real] || 0) + v;
      }
    }
    if (r.route) {
      for (const [k, v] of Object.entries(r.route)) {
        s.route[k] = (s.route[k] || 0) + v;
      }
    }
    if (r.pts) s.pts = (s.pts || 0) + r.pts;
    if (r.flags) {
      for (const [fk, fv] of Object.entries(r.flags)) s.flags[fk] = fv;
    }

    // bq_sky_oath의 자유 선택 3인 인연·서사 반영
    let outcomeText = br.outcome;
    if (id === 'bq_sky_oath' && chosenPicks) {
      const names = [];
      for (const pid of chosenPicks) {
        const cand = SKY_MAP[pid];
        if (!cand) continue;
        names.push(cand.label);
        if (!r.bond) {
          for (const cid of cand.cast) {
            const real = aliasId(cid);
            s.bond[real] = (s.bond[real] || 0) + 1;
          }
        }
      }
      outcomeText = names.join(' · ') + '의 기술과 축복이 무한호에 각인되었다. (' + chosenPicks.map((pid) => SKY_MAP[pid].blessing).join(', ') + ')';
    }

    s.flags['bq:' + id] = br.id;
    s.flags['bq_done:' + id] = true;
    s.bqState[id] = {
      status: 'done',
      branchId: br.id,
      branchLabel: br.label,
      outcomeText,
      t: Math.round(s.t || 0),
    };
    s.quests[id] = { st: 'done', t: Math.round(s.t || 0) };
    recordChronicle(s, id, q.title, br.label + ' — ' + outcomeText, q.cat);

    if (!opts.quiet) {
      sfx('good');
      toast('분기 결말 기록: 「' + q.title + '」 · ' + br.label, 'gold');
    }
    return { ok: true, quest: q, branch: br, branchId: br.id, outcomeText, picks: chosenPicks };
  }

  /* ───────── 전투 축복 안전 체이닝 (bq_sky_oath 선택 3인 + 완료 보너스) ───────── */
  function installDerivedHooks() {
    if (G.st && typeof G.st.derive === 'function' && !G.st.derive._bqDeriveWrapped) {
      const prevDerive = G.st.derive;
      const wrapped = function (s) {
        const d = prevDerive.apply(this, arguments);
        if (!s || !s.flags || !s.flags['bq:bq_sky_oath']) return d;
        const picks = skyPicksOf(s);
        for (const pid of picks) {
          const cand = SKY_MAP[pid];
          if (cand && typeof cand.apply === 'function') cand.apply(d, s);
        }
        return d;
      };
      wrapped._bqDeriveWrapped = true;
      G.st.derive = wrapped;
    }
    if (G.stance && typeof G.stance.cdMul === 'function' && !G.stance.cdMul._bqCdWrapped) {
      const prevCd = G.stance.cdMul;
      const wrappedCd = function (s, w) {
        let k = prevCd.apply(this, arguments);
        if (s && s.flags && s.flags['bq:bq_sky_oath'] && skyPicksOf(s).includes('bolt_sepia')) {
          k *= 0.90;
        }
        return Math.max(0.3, k);
      };
      wrappedCd._bqCdWrapped = true;
      G.stance.cdMul = wrappedCd;
    }
  }
  installDerivedHooks();

  /* ───────── UI 및 HUD 연동 공개 API ───────── */
  function stepTextOf(s, q) {
    if (!s) return q.hint;
    const st = questStatus(s, q.id);
    if (st === 'done') {
      const saved = s.bqState && s.bqState[q.id];
      return saved && saved.branchLabel ? '결말: ' + saved.branchLabel : '완료됨';
    }
    if (q.id === 'bq_sky_oath') {
      const n = skyPicksOf(s).length;
      return '협력 후보 3인 선택 중 (' + n + '/3) · ' + (n >= 3 ? '서약 체결 준비 완료' : '알록달록 곶 조율사 방문');
    }
    const found = clueCount(s, q.id);
    const total = q.clues.length;
    if (q.id === 'bq_frost_heresy' && hasClue(s, q.id, 'hidden_prior_proof')) {
      return '숨은 증언 해금됨! 단서 (' + found + '/' + total + ') · 백은 성당 외곽에서 결말 선택';
    }
    if (found >= total) return '단서 확보 완료 (' + found + '/' + total + ') · 결말 선택 가능';
    if (found > 0) return '단서 조사 중 (' + found + '/' + total + ') · ' + q.hint;
    return q.hint;
  }

  function toUiItem(cur, q, pinnedId) {
    const status = questStatus(cur, q.id);
    const saved = cur && cur.bqState && cur.bqState[q.id];
    const bid = (cur && cur.flags && cur.flags['bq:' + q.id]) || (saved && saved.branchId) || null;
    const br = bid ? q.branches.find((b) => b.id === bid) : null;
    const clues = q.clues.map((cl) => ({
      id: cl.id,
      label: cl.hiddenUntilRipple && !hasClue(cur, q.id, cl.id)
        ? '??? (이전 분기 사건 완료 시 해금)'
        : cl.label,
      found: hasClue(cur, q.id, cl.id),
    }));
    const target = (status === 'on' && typeof q.target === 'function') ? q.target(cur) : null;
    return {
      id: q.id,
      title: q.title,
      region: q.region,
      regionKey: q.regionKey,
      cat: q.cat,
      col: q.col,
      status,
      stepText: stepTextOf(cur, q),
      summary: q.summary || '',
      decisionNodes: Array.isArray(q.decisionNodes)
        ? q.decisionNodes.map((dn) => ({
          id: dn.id,
          title: dn.title,
          condition: dn.condition,
          options: Array.isArray(dn.options) ? dn.options.map((o) => ({ label: o.label, consequence: o.consequence })) : [],
        }))
        : [],
      impacts: q.impacts ? Object.assign({}, q.impacts) : { world: '', dialogue: '', combat: '', ending: '' },
      target,
      approaches: q.approaches.slice(),
      branchLabel: br ? br.label : ((saved && saved.branchLabel) || ''),
      outcomeText: (saved && saved.outcomeText) || (br ? br.outcome : ''),
      clues,
      relatedCast: q.relatedCast.slice(),
      pinned: pinnedId === q.id,
    };
  }

  function listStarted(s) {
    const cur = s || S();
    const pinnedId = (cur && cur.bqPin) || null;
    const out = [];
    for (const q of ALL_QUESTS) {
      const st = questStatus(cur, q.id);
      if (st === 'on' || st === 'done') {
        out.push(toUiItem(cur, q, pinnedId));
      }
    }
    return out;
  }

  function listForUi(s, opts) {
    if (opts && opts.startedOnly) return listStarted(s);
    const cur = s || S();
    const pinnedId = (cur && cur.bqPin) || null;
    return QUESTS.map((q) => toUiItem(cur, q, pinnedId));
  }

  function getTarget(s, qid) {
    const cur = s || S();
    const q = QUEST_MAP[qid];
    if (!cur || !q) return null;
    if (questStatus(cur, qid) !== 'on') return null;
    const tgt = typeof q.target === 'function' ? q.target(cur) : null;
    if (!tgt || !tgt.map || !Number.isFinite(tgt.x) || !Number.isFinite(tgt.y)) return null;
    return {
      cat: 'branch',
      id: qid,
      title: q.title,
      text: tgt.label || stepTextOf(cur, q),
      map: tgt.map,
      x: tgt.x,
      y: tgt.y,
      col: '#d89aff',
    };
  }

  function contractsForUi(s) {
    const cur = s || S();
    return CONTRACTS.map((ct) => ({
      id: ct.id,
      title: ct.title,
      region: ct.region,
      regionKey: ct.regionKey,
      kind: ct.kind,
      status: contractStatus(cur, ct.id),
      reward: ct.rewardText,
      desc: ct.desc,
    }));
  }

  function pin(s, id) {
    ensureSave(s);
    if (!s) return null;
    if (!id || s.bqPin === id) {
      s.bqPin = null;
      return null;
    }
    if (!QUEST_MAP[id] && !CONTRACT_MAP[id]) return s.bqPin || null;
    s.bqPin = id;
    return s.bqPin;
  }

  function activeTracker(s) {
    const cur = s || S();
    if (cur && cur.bqPin && QUEST_MAP[cur.bqPin]) {
      const q = QUEST_MAP[cur.bqPin];
      const st = questStatus(cur, q.id);
      if (st === 'done') {
        const oldPin = cur.bqPin;
        cur.bqPin = null;
        if (cur.trackedQuest && cur.trackedQuest.cat === 'branch' && cur.trackedQuest.id === oldPin) {
          cur.trackedQuest = null;
        }
      } else {
        return {
          title: q.title,
          sub: stepTextOf(cur, q),
          tag: '추적',
          col: '#d89aff',
        };
      }
    }
    if (cur && cur.bqPin && CONTRACT_MAP[cur.bqPin]) {
      const ct = CONTRACT_MAP[cur.bqPin];
      const st = contractStatus(cur, ct.id);
      if (st === 'done') {
        cur.bqPin = null;
      } else {
        return {
          title: ct.title,
          sub: ct.region + ' · ' + ct.kind + ' · ' + ct.rewardText,
          tag: '의뢰',
          col: '#ffd86a',
        };
      }
    }
    let goal = '';
    try {
      if (ST && typeof ST.goalText === 'function') goal = ST.goalText() || '';
    } catch (_) { goal = ''; }
    if (goal) {
      return { title: goal, sub: '여명의 여정', tag: '메인', col: '#ffd85a' };
    }
    const active = cur ? ALL_QUESTS.find((q) => questStatus(cur, q.id) === 'on') : null;
    if (active) {
      return { title: active.title, sub: stepTextOf(cur, active), tag: '분기', col: '#d89aff' };
    }
    return { title: '대륙 곳곳의 단서를 살펴 여정을 이어 가라', sub: '의뢰 게시판과 마을 외곽 인물을 확인하자', tag: '메인', col: '#ffd85a' };
  }

  /* ───────── 안전 전투 매복 (봉쇄 돌파 경로) ───────── */
  function spawnBlockadeFoes(onWin) {
    const Wd = W(), m = Wd && Wd.map;
    if (!Wd || !m || !G.foes || typeof G.foes.spawn !== 'function') {
      if (onWin) onWin();
      return;
    }
    const anchor = Wd.player || { x: 100 * TS, y: 100 * TS };
    const kinds = ['knight', 'bandit'].filter((k) => G.foes.T && G.foes.T[k]);
    if (!kinds.length) {
      if (onWin) onWin();
      return;
    }
    const bx = Math.floor(anchor.x / TS), by = Math.floor(anchor.y / TS);
    const offsets = [[2, 0], [-2, 0], [0, 2], [2, 1], [-2, 1]];
    const foes = [];
    kinds.forEach((kind, idx) => {
      let sx = anchor.x + (idx === 0 ? 28 : -28), sy = anchor.y + 8;
      for (let k = 0; k < offsets.length; k++) {
        const [dx, dy] = offsets[(idx + k) % offsets.length];
        if (m.inb && m.inb(bx + dx, by + dy) && !m.blocked(bx + dx, by + dy)) {
          sx = (bx + dx) * TS + 8;
          sy = (by + dy) * TS + 12;
          break;
        }
      }
      const fo = G.foes.spawn(kind, sx, sy, { noLv: false });
      if (!fo) return;
      fo.name = '봉쇄선 ' + (fo.name || '경비병');
      foes.push(fo);
      const oldDie = fo.onDie;
      fo.onDie = function (info) {
        if (oldDie) oldDie.call(this, info);
        if (foes.every((x) => x.dead) && onWin) onWin();
      };
    });
    if (!foes.length && onWin) onWin();
  }

  /* ───────── 분기 선택 대화 빌더 ───────── */
  async function offerBranchEnding(c, qid) {
    const s = ensureSave(S());
    const q = QUEST_MAP[qid];
    if (!s || !q) return;
    if (s.flags['bq:' + qid]) {
      const saved = s.bqState[qid];
      await c.narr('「' + q.title + '」 사건은 이미 매듭지어졌다.\n결말: ' + ((saved && saved.branchLabel) || '완료') + '\n' + ((saved && saved.outcomeText) || ''));
      return;
    }
    const opts = q.branches.map((br) => {
      const locked = typeof br.canPick === 'function' && !br.canPick(s);
      return {
        t: (locked ? '[잠김] ' : '') + br.label,
        sub: locked ? (br.reqText || '조건 미충족') : (br.reqText ? br.reqText + ' · ' : '') + br.outcome.slice(0, 34) + '…',
      };
    });
    opts.push({ t: '조금 더 생각해 본다', sub: '돌아간다' });
    const k = await c.choice('「' + q.title + '」 — 어떤 결말을 택할까?', opts);
    if (k < 0 || k >= q.branches.length) return;
    const picked = q.branches[k];
    if (typeof picked.canPick === 'function' && !picked.canPick(s)) {
      await c.narr('아직 조건이 충족되지 않았다. (' + (picked.reqText || '관계·인연 확인') + ')');
      return;
    }
    const res = resolveBranch(s, qid, picked.id, { quiet: false });
    if (res.ok) {
      await c.narr('[y]' + picked.label + '[/]\n' + res.outcomeText);
    }
  }

  /* ───────── 오버월드 NPC / 단서 / 의뢰 게시판 등록 (남서 외곽 사분면 엄수) ───────── */
  const PLACEMENTS = [];
  function regSpot(spec, region, offX, offY) {
    // 사분면 범위 검증: offX ∈ [-12..-8], offY ∈ [6..10]
    const cx = Math.max(-12, Math.min(-8, offX));
    const cy = Math.max(6, Math.min(10, offY));
    const cond = spec.when || (() => true);
    const full = Object.assign({}, spec, { when: cond, if: cond });
    PLACEMENTS.push({ id: full.id, region, offX: cx, offY: cy });
    if (!ST.person) return;
    if (ST.people && Array.isArray(ST.people.world) && ST.people.world.some((p) => p && p.id === full.id)) return;
    ST.person('world', full);
    if (G.dungeonOverhaul && typeof G.dungeonOverhaul.regWorldPlacement === 'function') {
      G.dungeonOverhaul.regWorldPlacement(full.id, region, cx, cy);
    }
  }

  // 1) bq_herb_smugglers (그린 ↔ 레드)
  regSpot({
    id: 'bq_npc_herb',
    name: '밤안개 감시관 세린드',
    folk: 'dawnw',
    x: 72, y: 188,
    talk: async (c) => {
      const s = ensureSave(S());
      if (s.flags['bq:bq_herb_smugglers']) {
        const b = s.bqState.bq_herb_smugglers;
        await c.say('bq_npc_herb', '그 밤의 수레는 이제 다른 흔적을 남기지 않더군요. 당신이 택한 「' + ((b && b.branchLabel) || '결말') + '」 소문은 화이트 성당 쪽까지 벌써 닿았습니다.', { face: 'normal' });
        return;
      }
      startQuest(s, 'bq_herb_smugglers');
      const gotNew = addClue(s, 'bq_herb_smugglers', 'trail_green');
      if (gotNew) c.toast('단서 획득: 그린 외곽 수레 바퀴 자국', 'gold');
      await c.say('bq_npc_herb', '늦은 밤마다 은색 약초 꾸러미가 그린 외곽을 빠져나갑니다. 봉납 원부에선 지워졌는데, 레드 골목의 붉은 밀랍 상자와 같은 매듭이더군요.', { face: 'normal' });
      const k = await c.choice('밤안개 약초 밀반출 사건', [
        { t: '수사 기록과 약초 수량을 대조한다', sub: '단서 확인 · 결말 선택' },
        { t: '레드 쪽 상자부터 찾아본다', sub: '레드 남서 외곽으로 이동' },
      ]);
      if (k === 0) {
        if (addClue(s, 'bq_herb_smugglers', 'ledger_note')) c.toast('단서 획득: 은색 약초 수량 메모', 'gold');
        await offerBranchEnding(c, 'bq_herb_smugglers');
      }
    },
  }, 'green', -9, 7);

  regSpot({
    id: 'bq_clue_herb_crate',
    name: '붉은 밀랍 약초 상자',
    folk: 'merchant',
    x: 34, y: 214,
    talk: async (c) => {
      const s = ensureSave(S());
      startQuest(s, 'bq_herb_smugglers');
      const got = addClue(s, 'bq_herb_smugglers', 'crate_red');
      await c.narr(got
        ? '골목 그늘에 놓인 상자에서 마른 은색 잎 냄새가 난다. 봉투 안쪽엔 「지하 병동 긴급분」이라 적혀 있고, 붉은 밀랍 인장이 반쯤 뜯겨 있다.'
        : '이미 확인한 붉은 밀랍 약초 상자다. 그린 외곽 감시관에게 돌아가면 사건을 매듭지을 수 있다.');
      if (got) c.toast('단서 획득 (레드): 붉은 밀랍 약초 상자', 'gold');
      if (clueCount(s, 'bq_herb_smugglers') >= 2 && !s.flags['bq:bq_herb_smugglers']) {
        await offerBranchEnding(c, 'bq_herb_smugglers');
      }
    },
  }, 'red', -10, 7);

  // 2) bq_sunken_ledger (블루 ↔ 옐로)
  regSpot({
    id: 'bq_npc_ledger',
    name: '침수 조사원 도미닉',
    folk: 'sailor',
    x: 162, y: 220,
    talk: async (c) => {
      const s = ensureSave(S());
      if (s.flags['bq:bq_sunken_ledger']) {
        const b = s.bqState.bq_sunken_ledger;
        await c.say('bq_npc_ledger', '가라앉은 배의 이중 암호를 「' + ((b && b.branchLabel) || '결말') + '」 쪽으로 매듭지으셨더군요. 바닷바람이 한결 맑습니다.', { face: 'smile' });
        return;
      }
      startQuest(s, 'bq_sunken_ledger');
      await c.say('bq_npc_ledger', '지난달 침몰한 징수선 화물칸에서 이중 암호 동판이 건져졌습니다. 정식으로 열기엔 기사단 봉쇄가 깐깐하니, 세 가지 길 중 편한 쪽을 고르셔야 합니다.', { face: 'normal' });
      const intV = statOf(s, 'int'), dexV = statOf(s, 'dex');
      const k = await c.choice('침몰한 징수선의 이중 암호 — 접근 경로', [
        { t: '헤미아에게 이중 암호를 해독한다', sub: '[지력 7 권장 · 현재 ' + intV + ']' },
        { t: '피카의 참새단 예비 열쇠를 빼낸다', sub: '[솜씨 7 권장 · 현재 ' + dexV + ']' },
        { t: '기사단 봉쇄선을 정면으로 돌파한다', sub: '전투 발생 · 승리 시 즉시 단서 확보' },
        { t: '단서를 바탕으로 결말을 고른다', sub: '확보 단서 ' + clueCount(s, 'bq_sunken_ledger') + '/3' },
      ]);
      if (k === 0) {
        if (addClue(s, 'bq_sunken_ledger', 'cipher_plate')) c.toast('단서 획득: 이중 암호 동판', 'gold');
        if (intV >= 7) {
          addClue(s, 'bq_sunken_ledger', 'manifest_copy');
          await c.say('bq_npc_ledger', '대단하군요. 헤미아의 주석과 딱 맞아떨어졌습니다! 실제 징수량이 공표 수치보다 훨씬 컸습니다.', { face: 'shock' });
        } else {
          await c.say('bq_npc_ledger', '동판의 첫 줄은 읽었지만 뒷면이 까다롭군요. 그래도 단서 하나는 확실히 건졌습니다.', { face: 'normal' });
        }
        await offerBranchEnding(c, 'bq_sunken_ledger');
      } else if (k === 1) {
        if (addClue(s, 'bq_sunken_ledger', 'sparrow_key')) c.toast('단서 획득: 참새단 예비 열쇠', 'gold');
        if (dexV >= 7) addClue(s, 'bq_sunken_ledger', 'manifest_copy');
        await c.say('bq_npc_ledger', '눈 깜짝할 사이에 열쇠 뭉치를 바꿔치기하셨군요. 선하증권 사본이 손에 들어왔습니다.', { face: 'smirk' });
        await offerBranchEnding(c, 'bq_sunken_ledger');
      } else if (k === 2) {
        addClue(s, 'bq_sunken_ledger', 'manifest_copy');
        c.toast('봉쇄선 경비병이 막아선다!', 'bad');
        spawnBlockadeFoes(() => {
          toast('봉쇄선 돌파 완료! 침몰선의 비밀 사본을 확보했다.', 'gold');
        });
      } else if (k === 3) {
        await offerBranchEnding(c, 'bq_sunken_ledger');
      }
    },
  }, 'blue', -9, 7);

  regSpot({
    id: 'bq_clue_ledger_agent',
    name: '화물 중개인 라자',
    folk: 'merchantw',
    x: 262, y: 162,
    talk: async (c) => {
      const s = ensureSave(S());
      startQuest(s, 'bq_sunken_ledger');
      const got = addClue(s, 'bq_sunken_ledger', 'manifest_copy');
      await c.say('bq_clue_ledger_agent', got
        ? '블루에서 건져 올린 선하증권 사본 말이군? 숫자 두 줄을 겹쳐 봐. 사라진 무게만큼이 천휘 쪽으로 더 실렸어.'
        : '그 사본은 이미 넘겨줬잖니. 골디든 카시안이든, 네 손으로 무게추를 올려.', { face: 'normal' });
      if (got) c.toast('단서 획득 (옐로): 이중 선하증권 사본', 'gold');
      if (clueCount(s, 'bq_sunken_ledger') >= 2 && !s.flags['bq:bq_sunken_ledger']) {
        await offerBranchEnding(c, 'bq_sunken_ledger');
      }
    },
  }, 'yellow', -8, 6);

  // 3) bq_mirror_impostor (퍼플 ↔ 무지개)
  regSpot({
    id: 'bq_npc_mirror',
    name: '거울 숲 기록관 클레어',
    folk: 'scholar',
    x: 130, y: 112,
    talk: async (c) => {
      const s = ensureSave(S());
      if (s.flags['bq:bq_mirror_impostor']) {
        await c.say('bq_npc_mirror', '거울등의 재판 기록을 봉인했습니다. 덕분에 밤숲의 그림자가 한결 잠잠해졌습니다.', { face: 'smile' });
        return;
      }
      startQuest(s, 'bq_mirror_impostor');
      const c1 = addClue(s, 'bq_mirror_impostor', 'vera_testimony');
      const c2 = addClue(s, 'bq_mirror_impostor', 'viola_testimony');
      if (c1 || c2) c.toast('증언 확보: 베라 · 비올라 증언록', 'gold');
      await c.say('bq_npc_mirror', '베라 교수님과 비올라가 남긴 증언은 모였습니다. 무지개 외곽에 남은 시빌 할멈의 증언까지 합치면, 거울등의 허상을 어떻게 다룰지 재판할 수 있습니다.', { face: 'normal' });
      await offerBranchEnding(c, 'bq_mirror_impostor');
    },
  }, 'purple', -10, 8);

  regSpot({
    id: 'bq_clue_mirror_echo',
    name: '거울등 파편 안내인',
    folk: 'clown',
    x: 158, y: 36,
    talk: async (c) => {
      const s = ensureSave(S());
      startQuest(s, 'bq_mirror_impostor');
      const got = addClue(s, 'bq_mirror_impostor', 'sybil_testimony');
      await c.say('bq_clue_mirror_echo', got
        ? '시빌 할멈이 남긴 메모를 전해 줄게. 「수면 너머 그림자는 복수가 아니라, 잊히기 싫다는 메아리다.」'
        : '무지개 천년제의 밤은 길고 화려해. 거울을 깰지 열지, 잘 골라 봐.', { face: 'smile' });
      if (got) c.toast('단서 획득 (무지개): 시빌 할멈의 증언', 'gold');
      if (!s.flags['bq:bq_mirror_impostor']) await offerBranchEnding(c, 'bq_mirror_impostor');
    },
  }, 'rainbow', -10, 7);

  // 4) bq_frost_heresy (화이트 ↔ 그레이)
  regSpot({
    id: 'bq_npc_frost',
    name: '백은 약방 조사관 안나',
    folk: 'nun',
    x: 62, y: 44,
    talk: async (c) => {
      const s = ensureSave(S());
      if (s.flags['bq:bq_frost_heresy']) {
        await c.say('bq_npc_frost', '금지된 약방에 대한 판결이 내려졌습니다. 당신이 고른 길이 추운 겨울밤을 버티는 등불이 될 것입니다.', { face: 'smile' });
        return;
      }
      startQuest(s, 'bq_frost_heresy');
      if (addClue(s, 'bq_frost_heresy', 'sanctuary_log')) c.toast('단서 획득: 미기록 진료 회계부', 'gold');
      const ripple = hasClue(s, 'bq_frost_heresy', 'hidden_prior_proof');
      await c.say('bq_npc_frost', ripple
        ? '놀랍군요. 앞서 해결하신 그린·블루 사건의 기록이 이 약방의 결백을 입증하는 숨은 증언으로 이어졌습니다! 이제 어떤 결말을 택할지 정해 주십시오.'
        : '성당 지하에서 허가받지 않은 해열제 배합 흔적이 나왔습니다. 그레이 폐기함을 살피면 단서를 더 얻을 수 있습니다.', { face: ripple ? 'happy' : 'normal' });
      await offerBranchEnding(c, 'bq_frost_heresy');
    },
  }, 'white', -9, 7);

  regSpot({
    id: 'bq_clue_frost_vial',
    name: '폐기된 서리 약병함',
    folk: 'mech',
    x: 24, y: 118,
    talk: async (c) => {
      const s = ensureSave(S());
      startQuest(s, 'bq_frost_heresy');
      const got = addClue(s, 'bq_frost_heresy', 'frost_recipe');
      await c.narr(got
        ? '기름 묻은 철함 속에 얼음 약재 배합표가 접혀 있다. 볼트의 필체로 「열을 내리되 빛을 태우지 말 것」이라는 주석이 남아 있다.'
        : '이미 확인한 서리 약병함이다. 화이트 성당 외곽 조사관에게 돌아가자.');
      if (got) c.toast('단서 획득 (그레이): 얼음 약재 배합표', 'gold');
      if (!s.flags['bq:bq_frost_heresy']) await offerBranchEnding(c, 'bq_frost_heresy');
    },
  }, 'gray', -10, 8);

  // 5) bq_shadow_ballad (블랙 ↔ 단풍 / 안개)
  regSpot({
    id: 'bq_npc_ballad',
    name: '악보 수집가 실비아',
    folk: 'nightw',
    x: 256, y: 62,
    talk: async (c) => {
      const s = ensureSave(S());
      if (s.flags['bq:bq_shadow_ballad']) {
        await c.say('bq_npc_ballad', '지워졌던 악장은 이제 당신이 고른 자리에 고이 놓였습니다. 이 도시의 밤도 그 여운을 기억할 겁니다.', { face: 'smile' });
        return;
      }
      startQuest(s, 'bq_shadow_ballad');
      if (addClue(s, 'bq_shadow_ballad', 'frag_black')) c.toast('악장 조각 (1/3): 무너진 종의 쉼표', 'gold');
      await c.say('bq_npc_ballad', '검은 성 외벽에서 첫 악장을 건졌습니다. 단풍 협곡과 안개 늪에 남은 두 조각을 이어 보면, 왜 이 노래가 금지가 되었는지 알 수 있습니다.', { face: 'normal' });
      await offerBranchEnding(c, 'bq_shadow_ballad');
    },
  }, 'black', -10, 8);

  regSpot({
    id: 'bq_clue_ballad_sheet',
    name: '바람틈의 악보 조각',
    folk: 'student',
    x: 112, y: 184,
    talk: async (c) => {
      const s = ensureSave(S());
      startQuest(s, 'bq_shadow_ballad');
      const got = addClue(s, 'bq_shadow_ballad', 'frag_amber');
      await c.narr(got
        ? '단풍 잎 사이에 낀 둘째 악장 「이름 없는 자장가」. 음표 사이마다 붉은 물감처럼 마른 눈물 자국이 번져 있다.'
        : '이미 수거한 둘째 악장 자리다. 블랙 외곽의 실비아에게 돌아가자.');
      if (got) c.toast('악장 조각 (단풍): 이름 없는 자장가', 'gold');
    },
  }, 'amber', -10, 8);

  regSpot({
    id: 'bq_clue_ballad_mist',
    name: '젖은 오선지 나루지기',
    folk: 'oldm',
    x: 194, y: 182,
    talk: async (c) => {
      const s = ensureSave(S());
      startQuest(s, 'bq_shadow_ballad');
      const got = addClue(s, 'bq_shadow_ballad', 'frag_mist');
      await c.narr(got
        ? '안개 늪 말뚝에 걸려 있던 셋째 악장 「돌아오지 않는 화음」을 건졌다. 젖은 종이에서 오래된 송진 향이 배어 나온다.'
        : '말뚝 위에는 이제 안개 물방울만 맺혀 있다.');
      if (got) c.toast('악장 조각 (안개): 돌아오지 않는 화음', 'gold');
    },
  }, 'mist', -9, 7);

  // 6) bq_sky_oath (알록달록 ↔ 전 대륙 — 6후보 중 3명 자유 선택)
  regSpot({
    id: 'bq_npc_sky',
    name: '무한호 조율사 노엘',
    folk: 'inventor',
    x: 292, y: 218,
    talk: async (c) => {
      const s = ensureSave(S());
      if (s.flags['bq:bq_sky_oath']) {
        const names = skyPicksOf(s).map((pid) => SKY_MAP[pid] ? SKY_MAP[pid].label : pid).join(' · ');
        await c.say('bq_npc_sky', '열두 빛깔 서약은 이미 완료됐습니다! 선택한 동행자: ' + names + '. 세 가지 축복이 지금도 당신 곁에서 숨 쉽니다.', { face: 'happy' });
        return;
      }
      startQuest(s, 'bq_sky_oath');
      const picked = skyPicksOf(s);
      await c.say('bq_npc_sky', '무한호를 하늘 끝까지 띄우려면 핵심 부품 세 가지가 필요합니다. 후보 여섯 팀 중 자유롭게 세 팀을 고르면, 각자의 고유 전투 축복을 새겨 드리죠.', { face: 'smile' });
      const opts = SKY_CANDIDATES.map((cand) => ({
        t: (picked.includes(cand.id) ? '[선택됨] ' : '') + cand.label + ' — ' + cand.part,
        sub: cand.desc,
      }));
      opts.push({ t: '현재 선택(' + picked.length + '/3)으로 서약 체결', sub: picked.length === 3 ? '즉시 축복 각인!' : '3명 미만이면 기본 조합으로 채움' });
      opts.push({ t: '잠시 더 고민한다', sub: '돌아간다' });
      const k = await c.choice('하늘로 띄우는 열두 빛깔 서약', opts);
      if (k >= 0 && k < SKY_CANDIDATES.length) {
        const cand = SKY_CANDIDATES[k];
        const next = toggleSkyPick(s, cand.id);
        c.toast(cand.label + ' 서약 후보 반영 (' + next.length + '/3)', 'gold');
        await c.say('bq_npc_sky', cand.line, { face: 'smile' });
      } else if (k === SKY_CANDIDATES.length) {
        const res = resolveBranch(s, 'bq_sky_oath', 'custom_oath', { picks: picked });
        if (res.ok) await c.narr('[y]열두 빛깔 서약 완성![/]\n' + res.outcomeText);
      }
    },
  }, 'colorful', -10, 7);

  // 7) bq_amber_echo (단풍 협곡 ↔ 레드)
  regSpot({
    id: 'bq_npc_amber_echo',
    name: '협곡 파발 기록원 마르타',
    folk: 'ranger',
    x: 110, y: 182,
    talk: async (c) => {
      const s = ensureSave(S());
      if (s.flags['bq:bq_amber_echo']) {
        const b = s.bqState.bq_amber_echo;
        await c.say('bq_npc_amber_echo', '메아리 밀서는 이제 「' + ((b && b.branchLabel) || '결말') + '」 쪽으로 매듭지어졌어요. 단풍이 질 때마다 그 선택을 떠올리게 되겠군요.', { face: 'smile' });
        return;
      }
      startQuest(s, 'bq_amber_echo');
      const gotScroll = addClue(s, 'bq_amber_echo', 'echo_scroll');
      if (gotScroll) c.toast('단서 획득: 젖은 메아리 밀서 초본', 'gold');
      await c.say('bq_npc_amber_echo', '단풍 협곡 우체통에서 사라진 파발꾼의 밀서 초본이 나왔어요. 레드 용광로 쪽 이중 봉인이 찍혀 있는데, 공개할지 덮을지 쉽게 정할 수가 없군요.', { face: 'normal' });
      const k = await c.choice('단풍 협곡의 메아리 밀서', [
        { t: '바위틈의 파발꾼 최후 메모를 함께 읽는다', sub: '단서 확보 · 결말 선택' },
        { t: '레드 외곽의 인장 주물공부터 찾아간다', sub: '레드 남서 외곽으로 이동' },
      ]);
      if (k === 0) {
        if (addClue(s, 'bq_amber_echo', 'courier_memo')) c.toast('단서 획득: 파발꾼의 최후 메모', 'gold');
        await offerBranchEnding(c, 'bq_amber_echo');
      }
    },
  }, 'amber', -12, 6);

  regSpot({
    id: 'bq_clue_amber_echo_red',
    name: '인장 주물공 도런',
    folk: 'smith',
    x: 32, y: 216,
    talk: async (c) => {
      const s = ensureSave(S());
      startQuest(s, 'bq_amber_echo');
      const got = addClue(s, 'bq_amber_echo', 'red_wax_seal');
      await c.say('bq_clue_amber_echo_red', got
        ? '이 이중 봉인 주형? 반년 전 용광로 관리실 주문으로 찍어 준 물건이야. 파발꾼 가방에 들어갔다면 사고가 아니라 입막음일지도 모르지.'
        : '그 인장 기록은 벌써 넘겨줬어. 협곡 마르타와 상의해서 마무리를 지어 줘.', { face: 'normal' });
      if (got) c.toast('단서 획득 (레드): 이중 봉인 인장 조각', 'gold');
      if (clueCount(s, 'bq_amber_echo') >= 2 && !s.flags['bq:bq_amber_echo']) {
        await offerBranchEnding(c, 'bq_amber_echo');
      }
    },
  }, 'red', -12, 9);

  // 8) bq_mist_ferry (안개 습지 ↔ 블루)
  regSpot({
    id: 'bq_npc_mist_ferry',
    name: '나루터 수색원 이안',
    folk: 'herb',
    x: 192, y: 184,
    talk: async (c) => {
      const s = ensureSave(S());
      if (s.flags['bq:bq_mist_ferry']) {
        const b = s.bqState.bq_mist_ferry;
        await c.say('bq_npc_mist_ferry', '사라졌던 나룻배의 물길은 이제 「' + ((b && b.branchLabel) || '결말') + '」 대로 이어지고 있어요. 안개가 짙어도 방향을 잃지 않습니다.', { face: 'smile' });
        return;
      }
      startQuest(s, 'bq_mist_ferry');
      const gotRope = addClue(s, 'bq_mist_ferry', 'ferry_rope');
      if (gotRope) c.toast('단서 획득: 끊긴 삼밧줄 흔적', 'gold');
      await c.say('bq_npc_mist_ferry', '폭우가 갠 새벽에 마지막 나룻배가 밧줄만 남기고 사라졌어요. 잘린 단면이 너무 깨끗해서, 블루 항구 쪽 기록과 맞춰 봐야 합니다.', { face: 'normal' });
      const k = await c.choice('안개 늪의 사라진 나룻배', [
        { t: '젖은 수로도와 등대 시야선을 대조한다', sub: '단서 확보 · 결말 선택' },
        { t: '블루 외곽 야간 부두 서기를 만나러 간다', sub: '블루 남서 외곽으로 이동' },
      ]);
      if (k === 0) {
        if (addClue(s, 'bq_mist_ferry', 'beacon_chart')) c.toast('단서 획득: 젖은 수로도', 'gold');
        await offerBranchEnding(c, 'bq_mist_ferry');
      }
    },
  }, 'mist', -11, 9);

  regSpot({
    id: 'bq_clue_mist_ferry_blue',
    name: '야간 부두 서기 테오',
    folk: 'sailor',
    x: 158, y: 218,
    talk: async (c) => {
      const s = ensureSave(S());
      startQuest(s, 'bq_mist_ferry');
      const got = addClue(s, 'bq_mist_ferry', 'blue_manifest');
      await c.say('bq_clue_mist_ferry_blue', got
        ? '세관 공식 기록에서는 지워졌지만 야간 교대 메모에는 적혀 있었죠. 안개 늪 쪽으로 건너간 건 밀수품이 아니라 갈 곳 없는 피난민들이었습니다.'
        : '출항 메모는 이미 넘겼습니다. 안개 나루 이안 씨에게 돌아가 항로를 정해 주십시오.', { face: 'normal' });
      if (got) c.toast('단서 획득 (블루): 야간 출항 기록표', 'gold');
      if (clueCount(s, 'bq_mist_ferry') >= 2 && !s.flags['bq:bq_mist_ferry']) {
        await offerBranchEnding(c, 'bq_mist_ferry');
      }
    },
  }, 'blue', -11, 6);

  // 9) 동적 의뢰·소문 게시판 4개소 (그린·블루·옐로·화이트 남서 외곽)
  const BOARDS = [
    { id: 'bq_board_green', name: '그린 의뢰 게시판', region: 'green', offX: -12, offY: 10, x: 70, y: 192, folk: 'farmer' },
    { id: 'bq_board_blue', name: '블루 항구 의뢰판', region: 'blue', offX: -12, offY: 10, x: 160, y: 224, folk: 'sailor' },
    { id: 'bq_board_yellow', name: '옐로 대상 의뢰판', region: 'yellow', offX: -10, offY: 9, x: 256, y: 166, folk: 'merchant' },
    { id: 'bq_board_white', name: '화이트 성당 의뢰판', region: 'white', offX: -12, offY: 10, x: 58, y: 48, folk: 'guard' },
  ];
  for (const bd of BOARDS) {
    regSpot({
      id: bd.id,
      name: bd.name,
      folk: bd.folk,
      x: bd.x, y: bd.y,
      talk: async (c) => {
        const s = ensureSave(S());
        const list = CONTRACTS.filter((ct) => ct.board === bd.region);
        const opts = list.map((ct) => {
          const st = contractStatus(s, ct.id);
          return {
            t: (st === 'done' ? '[완료] ' : '[' + ct.kind + '] ') + ct.title,
            sub: st === 'done' ? '보상 수령 완료' : ct.rewardText,
          };
        });
        opts.push({ t: '게시판에서 물러난다', sub: '돌아간다' });
        const k = await c.choice(bd.name + ' — 지역 의뢰 · 소문', opts);
        if (k < 0 || k >= list.length) return;
        const ct = list[k];
        if (contractStatus(s, ct.id) === 'done') {
          await c.narr('「' + ct.title + '」 의뢰는 이미 완료되어 보상이 정산되었다.');
          return;
        }
        const mOpts = ct.methods.map((m) => ({ t: m, sub: ct.rewardText }));
        mOpts.push({ t: '나중에 맡는다', sub: '보류' });
        const mk = await c.choice(ct.title + '\n' + ct.desc, mOpts);
        if (mk < 0 || mk >= ct.methods.length) return;
        const res = resolveContract(s, ct.id, ct.methods[mk]);
        if (res.ok) {
          sfx('good');
          toast('의뢰 완료: ' + ct.title + ' (' + ct.rewardText + ')', 'gold');
          await c.narr('「' + ct.title + '」 — ' + res.method + ' 방식으로 매듭지었다.\n보상: ' + ct.rewardText);
        }
      },
    }, bd.region, bd.offX, bd.offY);
  }

  /* ───────── 공개 API ───────── */
  G.branchQuests = {
    version: 'p6',
    QUESTS,
    EXTRA_QUESTS,
    ALL_QUESTS,
    QUEST_MAP,
    CONTRACTS,
    CONTRACT_MAP,
    SKY_CANDIDATES,
    worldPlacements: PLACEMENTS,
    listForUi,
    listStarted,
    getTarget,
    contractsForUi,
    pin,
    activeTracker,
    resolveBranch,
    resolveContract,
    addClue,
    hasClue,
    clueCount,
    startQuest,
    skyPicksOf,
    toggleSkyPick,
    installDerivedHooks,
  };
})();
