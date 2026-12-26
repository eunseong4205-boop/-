/* 살아있는 NPC 일과 · 자율 이동 · 시간대별 부재 · NPC간 교차 대화 · 다채로운 반응 (G.npcLife, version: 'p8')
   1) 4단계 시간대 dayPhase(s): morning / day / evening / night (DAYLEN=720, G.story.nightFactor 연동, forcePhase 테스트 지원)
   2) 절대 안전 가드 isProtected(npc): 퀘스트 마크('!'/'?'), 진행 중 메인/서브/분기 목표, 대화/연출/전투/상점 NPC는 절대 퇴근/숨김 금지
   3) 시간대·날씨 일과 scheduleFor(npc, phase, weather): 인물 ID/이름/역할/나이 해시 기반 활동·퇴장·출근 및 우천 대피
   4) 자율 이동·경유지 순회: 실외 일반 주민(wanderR===0 포함) 및 넓은 실내(여관·도서관·광장·공방) NPC에게 보행 가능 경유지 2~3개 부여
      - m.boxFree 및 W().propBlock 엄격 준수로 실내 가구 겹침 0건 보장 (populate 직후 좌표 변경 없음 → P7-G9 100% 호환)
   5) NPC↔NPC 자율 교차 대화(36세트 2마디 한국어 말풍선) + 플레이어 질주/구르기/검·마법/날씨/밤/백발/인연도 반응 */
(function () {
  'use strict';
  const G = globalThis.G;
  if (!G) return;

  const U = G.u || {
    dist: (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay),
    dir4: (dx, dy, def) => (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? (def || 'down') : Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up')),
    norm: (dx, dy) => { const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; },
    pick: (a) => a[Math.floor(Math.random() * a.length)],
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  };
  const E = G.ent;
  const TL = G.tiles;
  const TS = (TL && TL.TS) || 16;
  const W = () => G.world;
  const S = () => G.state;

  const DAYLEN = 720;
  const VALID_PHASES = new Set(['morning', 'day', 'evening', 'night']);
  const POSED_STATES = new Set(['sit', 'lie', 'down', 'sleep', 'dead', 'faint', 'kneel', 'pray', 'cast', 'hold']);
  const SPECIAL_NON_HUMAN = new Set(['whale', 'ai', 'shade', 'armor', 'spirit']);

  /* ───────── 내부 상태 ───────── */
  let _forcedPhase = null;
  let _mapRef = null;
  let _wpCache = new WeakMap();
  let _shelterCache = new WeakMap();
  let _pairCooldown = new Map();
  let _activeChats = [];
  let _questCache = { t: -999, s: null, cids: new Set(), names: new Set() };
  let _playerPrev = { x: null, y: null, state: 'idle', actionCd: 0 };
  let _stats = {
    phase: 'day',
    weather: null,
    total: 0,
    active: 0,
    hidden: 0,
    retiring: 0,
    arriving: 0,
    strolling: 0,
    chatting: 0,
    protected: 0,
    chatCount: 0,
    reactCount: 0,
    waypointCount: 0,
    forcedPhase: null,
  };
  let _simTime = 0;

  /* ───────── 해시 · 장 번호 · 날씨 · 시간대 ───────── */
  function hashStr(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function npcSeedKey(npc) {
    const hx = npc.home ? Math.round(npc.home.x) : Math.round(npc.x || 0);
    const hy = npc.home ? Math.round(npc.home.y) : Math.round(npc.y || 0);
    return (npc.cid || npc.name || npc.id || 'folk') + '@' + hx + ',' + hy;
  }

  function chNum(s) {
    if (!s || !s.ch) return 1;
    const m = String(s.ch).match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 1;
  }

  function phaseFromTime(t) {
    const k = ((((t || 0) + DAYLEN * 0.3) % DAYLEN) + DAYLEN) % DAYLEN / DAYLEN;
    if (k < 0.22) return 'morning';
    if (k < 0.58) return 'day';
    if (k < 0.72) return 'evening';
    return 'night';
  }

  function dayPhase(s) {
    if (_forcedPhase && VALID_PHASES.has(_forcedPhase)) return _forcedPhase;
    const curS = S();
    if (s && s !== curS) return phaseFromTime(s.t || 0);
    // 블랙 등 항시 밤인 지역 연동
    if (G.story && typeof G.story.nightFactor === 'function') {
      try {
        const nf = G.story.nightFactor();
        if (nf >= 0.99) return 'night';
      } catch (_) { /* 폴백 */ }
    }
    return phaseFromTime((curS && curS.t) || 0);
  }

  function forcePhase(phase) {
    if (phase == null || phase === '') {
      _forcedPhase = null;
      _stats.forcedPhase = null;
      return dayPhase();
    }
    const p = String(phase).toLowerCase();
    if (!VALID_PHASES.has(p)) {
      _forcedPhase = null;
      _stats.forcedPhase = null;
      return dayPhase();
    }
    _forcedPhase = p;
    _stats.forcedPhase = p;
    return p;
  }

  function currentWeather(m, p) {
    if (!m || m.indoor) return null;
    try {
      if (m.weatherAt && p) return m.weatherAt(p) || null;
      if (G.ow && G.ow.weatherAt && p) return G.ow.weatherAt(p) || null;
    } catch (_) { /* 안전 무시 */ }
    return null;
  }

  function bubble(npc, text, life) {
    if (!npc || !text || !G.cine || typeof G.cine.bubble !== 'function') return;
    if (G.script && G.script.running) return;
    try { G.cine.bubble(npc, text, { life: life || 2.6 }); } catch (_) { /* 헤드리스 안전 무시 */ }
  }

  function emote(npc, kind, life) {
    if (!npc || !kind) return;
    npc.emote = { k: kind, t: 0, life: life || 1.3 };
  }

  /* ───────── 퀘스트/연출/상점 절대 안전 가드 ───────── */
  function refreshQuestCache(s) {
    if (_questCache.s === s && _simTime - _questCache.t < 1.0) return _questCache;
    const cids = new Set();
    const names = new Set();
    const addText = (txt) => {
      if (!txt || typeof txt !== 'string') return;
      names.add(txt.trim());
    };
    const addId = (id) => {
      if (!id || typeof id !== 'string') return;
      cids.add(id);
      if (id === 'bolt') cids.add('volt');
      if (id === 'volt') cids.add('bolt');
    };
    const scanGoalObj = (goal) => {
      if (!goal) return;
      if (goal.cid) addId(goal.cid);
      if (goal.npc) addId(goal.npc);
      if (goal.who) addId(goal.who);
      if (goal.target && typeof goal.target === 'string') addId(goal.target);
      if (goal.text) addText(goal.text);
      if (goal.label) addText(goal.label);
    };

    if (s) {
      if (G.story && typeof G.story.goal === 'function') {
        try { scanGoalObj(G.story.goal(s)); } catch (_) { /* 무시 */ }
      }
      if (G.story && typeof G.story.trackedGoal === 'function') {
        try { scanGoalObj(G.story.trackedGoal('world')); } catch (_) { /* 무시 */ }
      }
      if (G.branchQuests && typeof G.branchQuests.listStarted === 'function') {
        try {
          const started = G.branchQuests.listStarted(s) || [];
          for (const q of started) {
            if (!q || q.status !== 'on') continue;
            addId(q.giver); addId(q.target); addId(q.npc);
            if (Array.isArray(q.actors)) for (const a of q.actors) addId(a);
            if (Array.isArray(q.npcs)) for (const a of q.npcs) addId(a);
            if (G.branchQuests.getTarget) {
              const tg = G.branchQuests.getTarget(q.id, s);
              if (tg) { addId(tg.cid); addId(tg.npc); addText(tg.name); addText(tg.label); }
            }
          }
        } catch (_) { /* 무시 */ }
      }
      const dq = (G.data && G.data.QUESTS) || {};
      if (s.quests) {
        for (const [qid, st] of Object.entries(s.quests)) {
          if (st !== 'on' && st !== true) continue;
          const q = dq[qid];
          if (!q) continue;
          addId(q.giver); addId(q.target); addId(q.npc);
          if (q.title) addText(q.title);
          if (q.desc) addText(q.desc);
        }
      }
    }
    _questCache = { t: _simTime, s, cids, names };
    return _questCache;
  }

  function evalMark(npc) {
    if (!npc || !npc.mark) return null;
    try {
      return typeof npc.mark === 'function' ? npc.mark() : npc.mark;
    } catch (_) { return null; }
  }

  function isProtected(npc) {
    if (!npc) return true;
    if (npc.busy || npc.script || npc.follower || npc.boss || npc.visitor || npc._cineTemp || npc.vision) return true;
    if (npc.noSchedule || npc.keepActive || npc.seedKeeper || npc.innkeeper || npc.isShop || npc.shop) return true;
    if (npc.sign === 'shop' || npc.sign === 'inn' || npc.verb === '거래한다' || npc.verb === '쉰다') return true;
    // 현재 퀘스트 마크('!', '?', '◆' 등) 보유 시 절대 보호
    const mk = evalMark(npc);
    if (mk === '!' || mk === '?' || mk === '◆' || (typeof mk === 'string' && mk.length > 0)) return true;
    // 진행 중 메인/서브/분기 목표 NPC 체크
    const qc = refreshQuestCache(S());
    if (npc.cid && qc.cids.has(npc.cid)) return true;
    if (npc.id && qc.cids.has(npc.id)) return true;
    if (npc.name && npc.name.length >= 2) {
      for (const nm of qc.names) {
        if (nm && nm.includes(npc.name)) return true;
      }
    }
    // 상인/여관주인/직접 중요 대사 함수만 있고 일반 동네 주민 표시가 없는 경우 안전하게 상주 보호
    const nm = String(npc.name || '');
    if (/여관\s*주인|숙소\s*주인|대장간\s*주인|잡화점|약방\s*주인|관장/.test(nm)) return true;
    return false;
  }

  /* ───────── 인물 분류 & 일과표 ───────── */
  function archetypeOf(npc) {
    const look = npc.look || {};
    const key = (npc.cid || '') + ' ' + (npc.name || '') + ' ' + (npc.folk || '') + ' ' + (npc.house || '');
    if (npc.role && typeof npc.role === 'string') return npc.role;
    if (look.age === 'child' || /꼬마|아이|어린이|쌍둥이|릴리|루루|로엔|니베|양치기\s*핀|베르나|카렐|피카|봄바/.test(key)) return 'child';
    if (/순찰|경비|기사|병사|문지기|감시|등불지기|야간|칸델|고르디/.test(key)) return 'guard';
    if (/별|관측|천문|점성|음유|마녀|마도사|리라|아스텔|벨\b|시빌|미드나잇|녹턴/.test(key)) return 'stargazer';
    if (/여관|술집|주점|쉼터|간호|테아/.test(key)) return 'innkeeper';
    if (look.age === 'old' || /영감|할배|할매|할머니|할아버지|노파|장로|이장|오스본|엘름|베르덱스/.test(key)) return 'elder';
    if (/상인|장수|빵집|가게|목공|목수|대장|도예|조선|풀무|행상|주인|한나|자라|바르톨|마리엔|볼칸|하루|이그니|니코/.test(key)) return 'merchant';
    if (/농부|약초|양치기|어부|광부|꽃|씨앗|도라|마르코|미라/.test(key)) return 'farmer';
    return 'resident';
  }

  function scheduleFor(npc, phase, weather) {
    const ph = VALID_PHASES.has(phase) ? phase : dayPhase();
    const wx = weather !== undefined ? weather : null;
    const h = hashStr(npcSeedKey(npc));
    const role = archetypeOf(npc);
    const prot = isProtected(npc);

    let active = true;
    let zone = 'plaza';
    let speedMul = 1.0;
    let mood = 'normal';
    let label = '일상';

    switch (role) {
      case 'child':
        if (ph === 'morning') { active = (h % 6) !== 0; zone = 'plaza'; speedMul = 1.06; mood = 'bright'; label = '등교·나들이'; }
        else if (ph === 'day') { active = true; zone = 'play'; speedMul = 1.15; mood = 'bright'; label = '뛰어노는 중'; }
        else if (ph === 'evening') { active = (h % 3) !== 0; zone = 'home'; speedMul = 1.08; mood = 'hurry'; label = '귀가 중'; }
        else { active = false; zone = 'home'; speedMul = 1.1; mood = 'sleepy'; label = '취침'; }
        break;
      case 'farmer':
        if (ph === 'morning') { active = true; zone = 'field'; speedMul = 1.0; mood = 'busy'; label = '밭일 준비'; }
        else if (ph === 'day') { active = true; zone = 'field'; speedMul = 0.96; mood = 'steady'; label = '들일·산책'; }
        else if (ph === 'evening') { active = (h % 4) !== 0; zone = 'home'; speedMul = 0.94; mood = 'tired'; label = '일 마치는 중'; }
        else { active = (h % 4) === 0; zone = 'home'; speedMul = 0.85; mood = 'sleepy'; label = (h % 4) === 0 ? '늦은 마실' : '휴식'; }
        break;
      case 'merchant':
        if (ph === 'morning') { active = (h % 5) !== 0; zone = 'stall'; speedMul = 0.98; mood = 'open'; label = '가게 문 여는 중'; }
        else if (ph === 'day') { active = true; zone = 'stall'; speedMul = 1.0; mood = 'lively'; label = '장사·정리'; }
        else if (ph === 'evening') { active = (h % 3) !== 0; zone = 'stall'; speedMul = 0.94; mood = 'tired'; label = '마감 정리'; }
        else { active = (h % 3) === 0; zone = 'home'; speedMul = 0.88; mood = 'quiet'; label = (h % 3) === 0 ? '야간 정리' : '퇴근'; }
        break;
      case 'elder':
        if (ph === 'morning') { active = true; zone = 'plaza'; speedMul = 0.78; mood = 'calm'; label = '아침 마실'; }
        else if (ph === 'day') { active = (h % 6) !== 0; zone = 'bench'; speedMul = 0.76; mood = 'calm'; label = '볕 쬐기'; }
        else if (ph === 'evening') { active = (h % 2) === 0; zone = 'home'; speedMul = 0.74; mood = 'quiet'; label = '저녁 산책'; }
        else { active = (h % 5) === 0; zone = 'home'; speedMul = 0.7; mood = 'sleepy'; label = (h % 5) === 0 ? '밤바람' : '취침'; }
        break;
      case 'guard':
        active = true;
        zone = ph === 'night' ? 'patrol' : 'plaza';
        speedMul = ph === 'night' ? 1.08 : 0.96;
        mood = ph === 'night' ? 'alert' : 'steady';
        label = ph === 'night' ? '야간 순찰' : '경비';
        break;
      case 'stargazer':
        if (ph === 'morning') { active = (h % 2) === 0; zone = 'home'; speedMul = 0.85; mood = 'sleepy'; label = '늦잠'; }
        else if (ph === 'day') { active = (h % 4) !== 0; zone = 'bench'; speedMul = 0.9; mood = 'calm'; label = '독서·사색'; }
        else if (ph === 'evening') { active = true; zone = 'plaza'; speedMul = 0.94; mood = 'wistful'; label = '해 질 녘 산책'; }
        else { active = true; zone = 'plaza'; speedMul = 0.96; mood = 'wonder'; label = '별 보기'; }
        break;
      case 'innkeeper':
        active = true;
        zone = 'home';
        speedMul = 0.9;
        mood = ph === 'night' ? 'cozy' : 'warm';
        label = '손님맞이';
        break;
      default: // resident
        if (ph === 'morning') { active = (h % 7) !== 0; zone = 'plaza'; speedMul = 0.95; mood = 'fresh'; label = '아침 인사'; }
        else if (ph === 'day') { active = true; zone = 'plaza'; speedMul = 1.0; mood = 'normal'; label = '마을 나들이'; }
        else if (ph === 'evening') { active = (h % 4) !== 0; zone = 'home'; speedMul = 0.95; mood = 'calm'; label = '저녁 마실'; }
        else { active = (h % 2) === 0; zone = 'plaza'; speedMul = 0.85; mood = 'quiet'; label = (h % 2) === 0 ? '밤 산책' : '귀가'; }
        break;
    }

    // 비가 오면 실외 산책 NPC는 처마·집 쪽으로 서두름
    let sheltering = false;
    if (wx === 'rain' && role !== 'guard' && role !== 'innkeeper') {
      sheltering = true;
      speedMul = Math.max(speedMul, 1.22);
      zone = 'eaves';
      mood = 'rain';
      if ((role === 'child' || role === 'elder') && (h % 2) === 0) active = false;
    }

    // 절대 안전 가드: 보호 대상 NPC는 어떤 시간대·날씨에도 숨김/퇴근시키지 않는다
    if (prot) {
      active = true;
      sheltering = false;
    }

    return { role, active, zone, speedMul, mood, label, sheltering, protected: prot, hash: h };
  }

  /* ───────── 2마디 자율 교차 대화 36세트 ───────── */
  const CHAT_PAIRS = {
    general: [
      ['오늘 빵집 냄새 유난히 고소하네.', '응, 아까 지나가다 나도 배가 꼬르륵거렸어.'],
      ['장터 물가가 조금 오른 것 같지 않아?', '길목이 바빠지니까 어쩔 수 없나 봐.'],
      ['요즘 밭에 이슬이 잘 맺혀서 좋더라.', '덕분에 올해 채소는 실하게 크겠네.'],
      ['어제 산 허브 차 정말 향이 좋았어.', '다음엔 내 몫도 한 잔만 나눠 줘!'],
      ['새로 온 나그네 봤어? 걸음이 참 가볍더라.', '그러게, 눈빛이 단단해 보여서 괜히 든든했어.'],
      ['오늘 바람결이 살랑살랑 참 좋네.', '이런 날엔 의자에 앉아서 낮잠 자면 딱이지.'],
      ['문앞 화분에 새 꽃봉오리가 올라왔어.', '오, 내일 아침엔 활짝 피어 있겠다.'],
      ['우물 물이 유난히 시원하더라.', '날이 포근해지니까 찬물이 더 달게 느껴지지.'],
      ['모퉁이 수레 바퀴 고친 거 들었어?', '다행이네, 삐걱거리는 소리가 꽤 컸거든.'],
      ['잠깐만, 네 옷에 꽃잎 묻었다.', '어머, 고마워! 바람이 장난을 쳤나 봐.'],
    ],
    morning: [
      ['잘 잤어? 아침 공기가 꽤 상쾌하네.', '응, 햇살이 맑아서 기분까지 개운해.'],
      ['벌써 가게 문 열 준비해?', '부지런해야 좋은 손님을 먼저 만나지.'],
      ['새소리가 일찍부터 들리더라.', '오늘도 맑고 무탈한 하루가 될 것 같아.'],
      ['따뜻한 보리차 한 잔 하고 시작해야지.', '좋아, 몸이 먼저 풀려야 일도 잘되지.'],
      ['풀잎에 맺힌 이슬이 반짝반짝하네.', '아침에만 볼 수 있는 작은 호사잖아.'],
    ],
    evening: [
      ['벌써 해가 뉘엿뉘엿 기울었네.', '시간이 참 빨라. 저녁거리 챙겨야겠다.'],
      ['오늘 저녁은 따뜻한 국으로 끓여야겠어.', '맛있는 냄새가 골목까지 퍼지겠는데?'],
      ['노을 색이 오늘은 유난히 곱다.', '잠깐 멈춰 서서 보기만 해도 피로가 풀리네.'],
      ['집으로 돌아갈 채비는 다 했어?', '응, 창문 닫고 등불만 켜 두면 끝이야.'],
      ['하루 종일 걸었더니 다리가 묵직하네.', '오늘도 애썼어. 푹 쉬고 내일 또 보자.'],
    ],
    night: [
      ['오늘은 별이 손에 잡힐 듯 가까워 보여.', '하늘이 맑아서 별자리가 또렷하네.'],
      ['밤바람이 조금 쌀쌀해졌어.', '겉옷 단단히 여미고 다녀. 감기 들겠어.'],
      ['골목 등불이 참 따뜻하게 빛난다.', '어두울수록 작은 불빛이 더 반갑잖아.'],
      ['멀리서 부엉이 우는 소리 들렸어?', '응, 밤이 깊어졌다는 신호 같더라.'],
      ['순찰 도는 발소리가 들리니까 안심되네.', '고생하는 분들 덕분에 편히 잘 수 있지.'],
      ['이 시간에 아직 안 자고 있었어?', '잠이 안 와서 바람만 잠깐 쐬러 나왔어.'],
    ],
    rain: [
      ['어머, 갑자기 빗방울이 굵어지네!', '어서 처마 밑으로 피해! 옷 다 젖겠다.'],
      ['오늘 빨래 널어 두고 나왔는데 어쩌지.', '얼른 뛰어 들어가야겠네, 조심해서 가!'],
      ['빗소리는 좋은데 신발이 푹 젖네.', '집에 가서 따뜻한 물에 발 좀 녹여야지.'],
      ['비 오는 날엔 따끈한 수프가 최고야.', '딱 내 생각! 벌써 군침이 도네.'],
    ],
    chapter_mid: [
      ['닫혀 있던 길목 소문 들었어?', '응, 요즘 대륙 곳곳에서 새 소식이 들려오더라.'],
      ['요즘 하늘빛이 예전보다 맑아진 것 같아.', '바람을 타고 희망 같은 게 불어오는 걸까.'],
      ['나그네들이 예전보다 부쩍 늘었네.', '길이 열리니 사람 사는 냄새가 다시 나는 것 같아.'],
    ],
    chapter_late: [
      ['그 백발의 여행자 이야기, 벌써 다 퍼졌어.', '혼자서 그 무거운 짐을 지고 다닌다니 마음이 쓰이네.'],
      ['곧 큰 축제가 열린다는 말이 돌더라.', '오랜만에 마을 사람들이 활짝 웃을 수 있겠어.'],
      ['어두웠던 밤하늘이 곧 밝아질 것 같지 않아?', '응, 이번엔 진짜 새벽이 찾아올 거라 믿어.'],
    ],
  };
  const ALL_CHAT_COUNT = Object.values(CHAT_PAIRS).reduce((acc, arr) => acc + arr.length, 0);

  const PLAYER_REACT = {
    dash: [
      ['💦', '어이쿠, 바람처럼 지나가네!'],
      ['!', '깜짝이야! 급한 일 있나 봐?'],
      ['💦', '아이코, 넘어질라 조심해요!'],
      ['!', '우와, 흙먼지가 확 일잖아!'],
    ],
    combatAdmire: [
      ['!', '실력이 대단하네!'],
      ['♪', '오, 방금 몸놀림 정말 멋졌어!'],
      ['!', '마법 빛이 눈부신걸?'],
      ['♪', '저런 솜씨라면 걱정 없겠어.'],
    ],
    combatWarn: [
      ['💦', '마을 안에서는 조심해 줘!'],
      ['💦', '어이쿠, 화분 깨지겠어!'],
      ['!', '여기선 칼을 거둬 줘요!'],
      ['💢', '깜짝이야, 사람 다치겠어!'],
    ],
    rain: [
      ['💦', '비 온다, 처마 밑으로 들어가요!'],
      ['💦', '옷 다 젖겠네, 잠깐 쉬어 가!'],
      ['…', '우산이라도 챙기지 그랬어요.'],
    ],
    night: [
      ['?', '이 밤중에 어딜 가시는 건가요?'],
      ['…', '밤길이 어두우니 등불 잘 챙겨요.'],
      ['♪', '별빛이 참 곱죠? 조심히 다녀요.'],
    ],
    whiteHair: [
      ['…', '머리카락이 눈처럼 희어졌네… 괜찮아?'],
      ['!', '요즘 눈빛이 참 깊어지셨어요.'],
      ['…', '무리하지 마요, 언제든 쉬다 가고.'],
    ],
    highBond: [
      ['♥', '왔군요! 얼굴 보니 반갑네요.'],
      ['♪', '잘 지냈어요? 잠깐 얘기하고 가요.'],
      ['♥', '무사해서 정말 다행이에요.'],
    ],
    morning: [
      ['♪', '좋은 아침이에요! 오늘도 힘내요.'],
      ['♪', '아침 바람이 참 달콤하죠?'],
    ],
    evening: [
      ['♪', '노을이 참 예뻐요. 저녁 드셨어요?'],
      ['…', '해 지기 전에 얼른 쉬러 가요.'],
    ],
  };

  /* ───────── 보행 가능 경유지 탐색 & 피난처 탐색 ───────── */
  const INTEREST_DECOR = new Set(['table', 'counter', 'bench', 'shelf', 'plant', 'stove', 'fireplace', 'anvil', 'altar', 'desk', 'cauldron', 'harp', 'mirror', 'clock']);

  function isTileFree(m, tx, ty, z, npc) {
    if (!m || !m.inb || !m.inb(tx, ty)) return false;
    try {
      if (m.blocked(tx, ty)) return false;
      if (m.H(tx, ty) !== z) return false;
    } catch (_) { return false; }
    // 출구·문 타일과 바로 인접한 문 앞은 비켜 둔다
    if (m.exit && Math.abs(tx - m.exit.x) <= 1 && Math.abs(ty - m.exit.y) <= 1) return false;
    if (m.warps) {
      for (const w of m.warps) {
        const ww = w.w || 1, wh = w.h || 1;
        if (tx >= w.x - 1 && tx <= w.x + ww && ty >= w.y - 1 && ty <= w.y + wh) return false;
      }
    }
    const px = tx * TS + 8, py = ty * TS + 12;
    const bw = npc.bw || 10, bh = npc.bh || 6;
    try {
      if (!m.boxFree(px - bw / 2, py - bh, bw, bh, z, npc)) return false;
      if (W() && W().propBlock && W().propBlock(px - bw / 2, py - bh, bw, bh, npc)) return false;
    } catch (_) { return false; }
    return true;
  }

  function hasInterestingNeighbor(m, tx, ty) {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const OB = G.objs;
    if (m.obj && OB && OB.O) {
      for (const [dx, dy] of dirs) {
        const nx = tx + dx, ny = ty + dy;
        if (!m.inb(nx, ny)) continue;
        const oid = m.obj[m.i(nx, ny)];
        if (oid && OB.O && (oid === OB.O.FLOWER || oid === OB.O.BENCH || oid === OB.O.PLANTER || oid === OB.O.CRATE || oid === OB.O.BARREL || oid === OB.O.LAMP || oid === OB.O.WELL)) {
          return true;
        }
      }
    }
    const ents = (W() && W().ents) || [];
    for (const e of ents) {
      if (!e || e.dead || e.kind !== 'decor') continue;
      if (INTEREST_DECOR.has(e.decor)) {
        const ex = Math.floor(e.x / TS), ey = Math.floor((e.y - 3) / TS);
        if (Math.abs(ex - tx) + Math.abs(ey - ty) === 1) return true;
      }
    }
    return false;
  }

  function isEligibleForWander(m, npc) {
    if (!m || !npc) return false;
    if (npc.noWander || npc.script || npc.busy || npc.follower || npc.boss || npc.vision || npc._cineTemp) return false;
    if (npc.look && npc.look.kind && SPECIAL_NON_HUMAN.has(npc.look.kind)) return false;
    if (POSED_STATES.has(npc.state) || (npc.forceAnim && npc.forceAnim !== 'idle' && npc.forceAnim !== 'walk')) return false;
    // 이미 wanderR > 0인 NPC는 그대로 지원
    if (npc.wanderR > 0) return true;
    // 상인/여관주인/퀘스트 핵심 마크는 제자리를 지키는 편이 찾기 쉬움
    if (isProtected(npc)) return false;
    // 실외 일반 주민은 wanderR === 0 이어도 자율 순회 부여!
    if (!m.indoor) return true;
    // 넓은 실내(여관·도서관·광장·공방)만 안전 반경 내 자율 순회 부여
    return m.w >= 11 && m.h >= 8;
  }

  function getWaypoints(m, npc) {
    let mapCache = _wpCache.get(m);
    if (!mapCache) { mapCache = new Map(); _wpCache.set(m, mapCache); }
    const cached = mapCache.get(npc);
    if (cached) return cached;

    const h = hashStr(npcSeedKey(npc));
    const htx = Math.floor((npc.home.x) / TS);
    const hty = Math.floor((npc.home.y - 3) / TS);
    const z = npc.z || 0;
    const rad = m.indoor ? 2 : Math.max(3, Math.min(6, npc.wanderR ? Math.ceil(npc.wanderR / TS) : 4));

    const scenic = [];
    const plain = [];
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (Math.hypot(dx, dy) > rad + 0.35) continue;
        const tx = htx + dx, ty = hty + dy;
        if (!isTileFree(m, tx, ty, z, npc)) continue;
        const pt = { x: tx * TS + 8, y: ty * TS + 12, tx, ty };
        if (hasInterestingNeighbor(m, tx, ty)) scenic.push(pt);
        else plain.push(pt);
      }
    }

    const pool = scenic.length >= 2 ? scenic : scenic.concat(plain);
    const chosen = [{ x: npc.home.x, y: npc.home.y, tx: htx, ty: hty, home: true }];
    if (pool.length) {
      const want = Math.min(3, Math.max(2, pool.length));
      for (let k = 0; k < pool.length && chosen.length < want + 1; k++) {
        const idx = (h + k * 7 + (k * k * 3)) % pool.length;
        const cand = pool[idx];
        const tooClose = chosen.some((c) => Math.hypot(c.x - cand.x, c.y - cand.y) < 20);
        if (!tooClose) chosen.push(cand);
      }
    }

    mapCache.set(npc, chosen);
    return chosen;
  }

  function findShelterPoint(m, npc) {
    let mapCache = _shelterCache.get(m);
    if (!mapCache) { mapCache = new Map(); _shelterCache.set(m, mapCache); }
    const cached = mapCache.get(npc);
    if (cached) return cached;

    let best = null;
    let bestD = 9999;
    const z = npc.z || 0;
    const hx = npc.home ? npc.home.x : npc.x;
    const hy = npc.home ? npc.home.y : npc.y;

    if (m.indoor && m.exit) {
      best = { x: m.exit.x * TS + 8, y: Math.max(2 * TS, (m.exit.y - 1) * TS + 12), kind: 'door' };
    } else if (m.warps && m.warps.length) {
      for (const w of m.warps) {
        const wx = (w.x + (w.w || 1) * 0.5) * TS;
        const wy = (w.y + (w.h || 1)) * TS + 8;
        const d = Math.hypot(wx - hx, wy - hy);
        if (d < bestD && d <= 240) {
          bestD = d;
          best = { x: wx, y: wy, kind: 'door' };
        }
      }
    }
    if (!best) {
      // 문이 멀면 가장자리 골목 방향 안전한 좌표 선택
      const h = hashStr(npcSeedKey(npc));
      const ang = ((h % 8) / 8) * Math.PI * 2;
      for (let dist = 112; dist >= 48; dist -= 16) {
        const tx = Math.floor((hx + Math.cos(ang) * dist) / TS);
        const ty = Math.floor((hy + Math.sin(ang) * dist) / TS);
        if (m.inb && m.inb(tx, ty) && !m.blocked(tx, ty) && m.H(tx, ty) === z) {
          best = { x: tx * TS + 8, y: ty * TS + 12, kind: 'edge' };
          break;
        }
      }
      if (!best) best = { x: hx + Math.cos(ang) * 72, y: hy + Math.sin(ang) * 56, kind: 'edge' };
    }
    mapCache.set(npc, best);
    return best;
  }

  /* ───────── 안전 이동 보조 ───────── */
  function stepToward(m, npc, tx, ty, speed, dt) {
    const dx = tx - npc.x, dy = ty - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2.5) return { arrived: true, blocked: false };
    const [ux, uy] = U.norm(dx, dy);
    const step = Math.min(dist, speed * dt);
    const ox = npc.x, oy = npc.y;
    const bw = npc.bw || 10, bh = npc.bh || 6, z = npc.z || 0;

    // 이동 전 다음 발 상자가 타일·소품과 겹치지 않는지 선검사
    const tryMove = (vx, vy) => {
      const nx = npc.x + vx, ny = npc.y + vy;
      if (m.boxFree && !m.boxFree(nx - bw / 2, ny - bh, bw, bh, z, npc)) return false;
      if (W() && W().propBlock && W().propBlock(nx - bw / 2, ny - bh, bw, bh, npc)) return false;
      if (E && E.move) E.move(m, npc, vx, vy);
      else { npc.x = nx; npc.y = ny; }
      return true;
    };

    let moved = tryMove(ux * step, uy * step);
    if (!moved) {
      // 축 분리 부드러운 우회
      if (Math.abs(ux) >= Math.abs(uy)) moved = tryMove(ux * step, 0) || tryMove(0, (uy >= 0 ? 1 : -1) * step * 0.7);
      else moved = tryMove(0, uy * step) || tryMove((ux >= 0 ? 1 : -1) * step * 0.7, 0);
    }
    const delta = Math.hypot(npc.x - ox, npc.y - oy);
    if (delta > 0.08) {
      npc.dir = U.dir4(npc.x - ox, npc.y - oy, npc.dir);
      npc.state = 'walk';
      npc.walkT = (npc.walkT || 0) + dt * (speed / 26);
      npc.vx = (npc.x - ox) / (dt || 0.016);
      npc.vy = (npc.y - oy) / (dt || 0.016);
      return { arrived: Math.hypot(tx - npc.x, ty - npc.y) < 3, blocked: false };
    }
    npc.state = 'idle'; npc.vx = npc.vy = 0;
    return { arrived: false, blocked: true };
  }

  /* ───────── 대화 쌍 & 반응 처리 ───────── */
  function pickChatPair(phase, weather, ch) {
    if (weather === 'rain' && Math.random() < 0.7) return U.pick(CHAT_PAIRS.rain);
    if (phase === 'night' && Math.random() < 0.65) return U.pick(CHAT_PAIRS.night);
    if (phase === 'morning' && Math.random() < 0.5) return U.pick(CHAT_PAIRS.morning);
    if (phase === 'evening' && Math.random() < 0.5) return U.pick(CHAT_PAIRS.evening);
    if (ch >= 6 && Math.random() < 0.35) return U.pick(CHAT_PAIRS.chapter_late);
    if (ch >= 4 && Math.random() < 0.25) return U.pick(CHAT_PAIRS.chapter_mid);
    return U.pick(CHAT_PAIRS.general);
  }

  function startNpcChat(a, b, phase, weather, ch) {
    const key = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id;
    const last = _pairCooldown.get(key) || -999;
    if (_simTime - last < 45) return false;
    _pairCooldown.set(key, _simTime);

    const [line1, line2] = pickChatPair(phase, weather, ch);
    a.setRoutine ? a.setRoutine('chat') : (a.routine = 'chat');
    b.setRoutine ? b.setRoutine('chat') : (b.routine = 'chat');
    a.state = 'idle'; b.state = 'idle';
    a.vx = a.vy = b.vx = b.vy = 0;
    a.dir = U.dir4(b.x - a.x, b.y - a.y, a.dir);
    b.dir = U.dir4(a.x - b.x, a.y - b.y, b.dir);
    a._chatCd = 24;
    b._chatCd = 24;

    emote(a, weather === 'rain' ? '💦' : (phase === 'night' ? '…' : '♪'), 1.2);
    bubble(a, line1, 2.5);
    _activeChats.push({ a, b, line2, phase, weather, t: 0, phaseIdx: 0 });
    _stats.chatCount++;
    return true;
  }

  function tickChats(dt) {
    for (let i = _activeChats.length - 1; i >= 0; i--) {
      const ch = _activeChats[i];
      ch.t += dt;
      const { a, b } = ch;
      if (!a || !b || a.dead || b.dead || a.hidden || b.hidden || a.busy || b.busy || a.script || b.script || (G.script && G.script.running)) {
        if (a && a.routine === 'chat') a.routine = 'idle';
        if (b && b.routine === 'chat') b.routine = 'idle';
        _activeChats.splice(i, 1);
        continue;
      }
      if (ch.phaseIdx === 0 && ch.t >= 1.85) {
        ch.phaseIdx = 1;
        b.dir = U.dir4(a.x - b.x, a.y - b.y, b.dir);
        emote(b, ch.weather === 'rain' ? '💦' : (Math.random() < 0.5 ? '♪' : '!'), 1.2);
        bubble(b, ch.line2, 2.5);
      } else if (ch.phaseIdx === 1 && ch.t >= 3.6) {
        a.routine = 'idle'; b.routine = 'idle';
        a._waitT = 1.0 + Math.random() * 1.5;
        b._waitT = 1.0 + Math.random() * 1.5;
        _activeChats.splice(i, 1);
      }
    }
  }

  function bondOf(s, npc) {
    if (!s || !s.bond || !npc || !npc.cid) return 0;
    const cid = npc.cid === 'volt' ? 'bolt' : npc.cid;
    return Number(s.bond[cid] || 0);
  }

  function reactToPlayer(npc, p, s, phase, weather, evKind) {
    if (!npc || npc.dead || npc.hidden || npc.busy || npc.script || npc.routine === 'chat') return false;
    if ((npc._reactCd || 0) > 0) return false;
    if (G.script && G.script.running) return false;

    let pick = null;
    if (evKind === 'dash') {
      pick = U.pick(PLAYER_REACT.dash);
      npc._reactCd = 7;
    } else if (evKind === 'combat') {
      const role = archetypeOf(npc);
      const warn = role === 'elder' || role === 'merchant' || role === 'child' || (Math.random() < 0.5 && role !== 'guard');
      pick = U.pick(warn ? PLAYER_REACT.combatWarn : PLAYER_REACT.combatAdmire);
      npc._reactCd = 8;
    } else {
      const bond = bondOf(s, npc);
      if (weather === 'rain') pick = U.pick(PLAYER_REACT.rain);
      else if (bond >= 4 && Math.random() < 0.65) pick = U.pick(PLAYER_REACT.highBond);
      else if (s && s.flags && s.flags.white_hair && chNum(s) >= 6 && Math.random() < 0.5) pick = U.pick(PLAYER_REACT.whiteHair);
      else if (phase === 'night' && Math.random() < 0.6) pick = U.pick(PLAYER_REACT.night);
      else if (phase === 'morning' && Math.random() < 0.4) pick = U.pick(PLAYER_REACT.morning);
      else if (phase === 'evening' && Math.random() < 0.4) pick = U.pick(PLAYER_REACT.evening);
      if (!pick) return false;
      npc._reactCd = 18 + Math.random() * 10;
    }

    npc.dir = U.dir4(p.x - npc.x, p.y - npc.y, npc.dir);
    emote(npc, pick[0], 1.4);
    bubble(npc, pick[1], 2.4);
    if (npc.routine !== 'retire') {
      npc.routine = 'react';
      npc._reactTimer = 1.1;
      npc.state = 'idle';
      npc.vx = npc.vy = 0;
    }
    _stats.reactCount++;
    return true;
  }

  /* ───────── 메인 업데이트 ───────── */
  function updateAll(dt, Wd) {
    Wd = Wd || W();
    if (!Wd || !Wd.map) return _stats;
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    _simTime += dt;

    const m = Wd.map;
    const s = S();
    const p = Wd.player;

    if (m !== _mapRef) {
      _mapRef = m;
      _activeChats.length = 0;
      _pairCooldown.clear();
      _playerPrev.x = p ? p.x : null;
      _playerPrev.y = p ? p.y : null;
    }

    // 컷신·연출 중에는 자율 순회·퇴근·출근·교차대화·반응을 일시 정지 (진행 중인 ambient 대화만 정리)
    if (G.script && (G.script.running || G.script.busy)) {
      if (_activeChats.length) {
        for (let i = _activeChats.length - 1; i >= 0; i--) {
          const ch0 = _activeChats[i];
          if (ch0.a && ch0.a.routine === 'chat' && !ch0.a.script) ch0.a.routine = 'idle';
          if (ch0.b && ch0.b.routine === 'chat' && !ch0.b.script) ch0.b.routine = 'idle';
        }
        _activeChats.length = 0;
      }
      return _stats;
    }

    const phase = dayPhase();
    const weather = currentWeather(m, p);
    const ch = chNum(s);

    // 플레이어 전력 질주/구르기/전투 동작 감지
    let playerDash = false;
    let playerCombat = false;
    if (p) {
      const pvx = p.vx != null ? p.vx : (_playerPrev.x != null && dt > 0 ? (p.x - _playerPrev.x) / dt : 0);
      const pvy = p.vy != null ? p.vy : (_playerPrev.y != null && dt > 0 ? (p.y - _playerPrev.y) / dt : 0);
      const spd = Math.hypot(pvx, pvy);
      if (p.state === 'roll' || spd >= 108) playerDash = true;
      if ((p.state === 'attack' || p.state === 'skill' || p.state === 'sp' || p.state === 'magic' || p.state === 'bow')
        && (_playerPrev.state !== p.state || (_playerPrev.actionCd || 0) <= 0)) {
        playerCombat = true;
        _playerPrev.actionCd = 1.2;
      }
      if (_playerPrev.actionCd > 0) _playerPrev.actionCd -= dt;
      _playerPrev.x = p.x;
      _playerPrev.y = p.y;
      _playerPrev.state = p.state;
    }

    tickChats(dt);

    const list = Wd.awake ? Wd.awake() : (Wd.ents || []);
    const activeNpcs = [];
    let cTotal = 0, cActive = 0, cHidden = 0, cRetiring = 0, cArriving = 0, cStrolling = 0, cChatting = 0, cProtected = 0, cWp = 0;

    for (const npc of list) {
      if (!npc || !npc.npc || npc.dead || npc === p || npc.follower) continue;
      if (!npc.home) npc.home = { x: npc.x, y: npc.y };
      cTotal++;

      if (npc._chatCd > 0) npc._chatCd -= dt;
      if (npc._reactCd > 0) npc._reactCd -= dt;

      const sched = scheduleFor(npc, phase, weather);
      if (sched.protected) cProtected++;

      // ── 부재/퇴근/출근 처리 (절대 보호 대상은 스킵!) ──
      if (!sched.active && !sched.protected) {
        if (npc.scheduleHidden) {
          npc.hidden = true;
          npc.vx = npc.vy = 0;
          npc.state = 'idle';
          npc.routine = 'idle';
          cHidden++;
          continue;
        }
        // 제자리에서 뚝 사라지지 않고 가까운 집 문/가장자리로 걸어가 퇴장
        npc.lifeControlled = true;
        if (npc.routine !== 'retire') {
          npc.routine = 'retire';
          npc._retireT = 0;
          npc._shelter = findShelterPoint(m, npc);
          if (p && U.dist(p.x, p.y, npc.x, npc.y) < 180 && !(npc._retireBub)) {
            npc._retireBub = true;
            const msg = weather === 'rain' ? '비 온다, 처마 밑으로!' : (phase === 'night' ? U.pick(['슬슬 들어가 볼까.', '오늘도 고생 많았어.', '졸리다… 집에 가야지.']) : '잠깐 집에 들어가야겠어.');
            emote(npc, weather === 'rain' ? '💦' : '…', 1.3);
            bubble(npc, msg, 2.2);
          }
        }
        cRetiring++;
        npc._retireT = (npc._retireT || 0) + dt;
        const sh = npc._shelter || findShelterPoint(m, npc);
        const sp = Math.max(24, (npc.speed || 26) * sched.speedMul);
        const mv = stepToward(m, npc, sh.x, sh.y, sp, dt);
        if (mv.arrived || npc._retireT >= 10 || (mv.blocked && npc._retireT >= 3.5)) {
          npc.scheduleHidden = true;
          npc.hidden = true;
          npc.vx = npc.vy = 0;
          npc.state = 'idle';
          npc.routine = 'idle';
          npc._retireBub = false;
          cHidden++;
        } else {
          cActive++;
        }
        continue;
      }

      // ── 아침/낮 복귀(출근) 처리 ──
      if (npc.scheduleHidden && sched.active) {
        const sh = findShelterPoint(m, npc);
        npc.scheduleHidden = false;
        npc.hidden = false;
        npc.x = sh.x;
        npc.y = sh.y;
        npc.routine = 'stroll';
        npc._arriving = true;
        npc._arriveT = 0;
        npc._wpIdx = 0;
        if (p && U.dist(p.x, p.y, npc.x, npc.y) < 180) {
          const msg = phase === 'morning' ? '오늘도 좋은 아침!' : '자, 다시 나가 볼까.';
          emote(npc, '♪', 1.2);
          bubble(npc, msg, 2.2);
        }
      }

      if (npc.hidden) { cHidden++; continue; }
      if (npc.routine === 'retire') {
        npc.routine = 'idle';
        npc._retireBub = false;
        npc._retireT = 0;
      }
      cActive++;
      activeNpcs.push(npc);

      if (npc._arriving) {
        cArriving++;
        npc._arriveT = (npc._arriveT || 0) + dt;
        const mv = stepToward(m, npc, npc.home.x, npc.home.y, (npc.speed || 26) * sched.speedMul, dt);
        if (mv.arrived || npc._arriveT >= 8) {
          npc._arriving = false;
          npc.routine = 'idle';
          npc.state = 'idle';
          npc.vx = npc.vy = 0;
        }
        continue;
      }

      // 반응 상태 일시 멈춤
      if (npc.routine === 'react') {
        npc._reactTimer = (npc._reactTimer || 0) - dt;
        if (npc._reactTimer <= 0) npc.routine = 'idle';
        continue;
      }

      // 대화 중
      if (npc.routine === 'chat') {
        cChatting++;
        continue;
      }

      // 플레이어 이벤트 반응 체크
      if (p && !G.script?.running) {
        const dp = U.dist(p.x, p.y, npc.x, npc.y);
        if (playerDash && dp < 38) reactToPlayer(npc, p, s, phase, weather, 'dash');
        else if (playerCombat && dp < 56) reactToPlayer(npc, p, s, phase, weather, 'combat');
        else if (dp < 42 && (npc._reactCd || 0) <= 0) reactToPlayer(npc, p, s, phase, weather, 'greet');
      }

      // ── 자율 경유지 순회 ──
      if (!isEligibleForWander(m, npc)) {
        npc.lifeControlled = false;
        continue;
      }

      npc.lifeControlled = true;
      const wps = getWaypoints(m, npc);
      if (wps.length > 1) cWp += wps.length;

      // 플레이어가 바로 옆에 있으면 걸음을 멈추고 시선을 맞춘다
      if (p && U.dist(p.x, p.y, npc.x, npc.y) < 38) {
        npc.state = 'idle';
        npc.vx = npc.vy = 0;
        if (npc.lookAt !== false) npc.dir = U.dir4(p.x - npc.x, p.y - npc.y, npc.dir);
        continue;
      }

      if (npc._waitT > 0) {
        npc._waitT -= dt;
        npc.state = 'idle';
        npc.vx = npc.vy = 0;
        npc.routine = 'idle';
        continue;
      }

      if (wps.length >= 2) {
        if (npc._wpIdx == null || npc._wpIdx >= wps.length) {
          npc._wpIdx = 1 + (sched.hash % (wps.length - 1));
        }
        const target = sched.sheltering ? findShelterPoint(m, npc) : wps[npc._wpIdx];
        npc.routine = sched.sheltering ? 'visit' : 'stroll';
        cStrolling++;
        const sp = Math.max(16, (npc.speed || 26) * 0.78 * sched.speedMul);
        const mv = stepToward(m, npc, target.x, target.y, sp, dt);
        if (mv.arrived) {
          npc._blockedCnt = 0;
          npc.state = 'idle';
          npc.vx = npc.vy = 0;
          npc.routine = 'idle';
          npc._waitT = sched.sheltering ? 2.5 : (2.2 + Math.random() * 3.8);
          npc._wpIdx = (npc._wpIdx + 1) % wps.length;
        } else if (mv.blocked) {
          npc._blockedCnt = (npc._blockedCnt || 0) + 1;
          if (npc._blockedCnt >= 2) {
            npc._blockedCnt = 0;
            npc._wpIdx = (npc._wpIdx + 1) % wps.length;
            npc._waitT = 1.4 + Math.random() * 1.6;
          }
        } else {
          npc._blockedCnt = 0;
        }
      }
    }

    // ── NPC↔NPC 자율 교차 대화 (30px 이내) ──
    if (!(G.script && G.script.running) && activeNpcs.length >= 2) {
      for (let i = 0; i < activeNpcs.length; i++) {
        const a = activeNpcs[i];
        if ((a._chatCd || 0) > 0 || a.busy || a.script || a.routine === 'chat' || a.routine === 'retire' || a.routine === 'react') continue;
        if (p && U.dist(p.x, p.y, a.x, a.y) > 260) continue;
        for (let j = i + 1; j < activeNpcs.length; j++) {
          const b = activeNpcs[j];
          if ((b._chatCd || 0) > 0 || b.busy || b.script || b.routine === 'chat' || b.routine === 'retire' || b.routine === 'react') continue;
          const d = U.dist(a.x, a.y, b.x, b.y);
          if (d <= 30 && Math.abs((a.z || 0) - (b.z || 0)) <= 0) {
            if (startNpcChat(a, b, phase, weather, ch)) break;
          }
        }
      }
    }

    _stats = {
      phase,
      weather,
      total: cTotal,
      active: cActive,
      hidden: cHidden,
      retiring: cRetiring,
      arriving: cArriving,
      strolling: cStrolling,
      chatting: cChatting,
      protected: cProtected,
      chatCount: _stats.chatCount,
      reactCount: _stats.reactCount,
      waypointCount: cWp,
      forcedPhase: _forcedPhase,
      dialogPairs: ALL_CHAT_COUNT,
    };
    return _stats;
  }

  /* ───────── W().update 안전 체이닝 ───────── */
  const Wd0 = W();
  if (Wd0 && typeof Wd0.update === 'function' && !Wd0._npcLifeHooked) {
    Wd0._npcLifeHooked = true;
    const prevUp = Wd0.update;
    Wd0.update = function (dt) {
      prevUp.call(this, dt);
      if (this.paused) return;
      try { updateAll(dt, this); } catch (err) {
        if (!updateAll._errLogged) {
          updateAll._errLogged = true;
          console.error('[npcLife]', err);
        }
      }
    };
  }

  /* ───────── 공개 API ───────── */
  G.npcLife = {
    version: 'p8',
    dayPhase,
    scheduleFor,
    updateAll,
    forcePhase,
    stats: () => Object.assign({}, _stats),
    isProtected,
    CHAT_PAIRS,
  };
})();
