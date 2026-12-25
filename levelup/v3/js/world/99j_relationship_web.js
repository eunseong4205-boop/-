/* 초상세 시각적 인물 관계도 UI + 교차 인연 12쌍 & 관계 기반 다중 변수 시스템 (G.relWeb)
   1) 비전 수첩 「관계도」 탭용 흑요석·금실 스타일 인터랙티브 SVG 성좌 관계망 (필터 · 세력 성운 · 클릭 엣지 · 라벨 · 96×96 초상화 도시에 · 관계 집중 뷰)
   2) 실제 게임 상태(s.bond, s.route, s.chronicle, s.truth, s.flags['rel_evt:...']) 기반 12쌍 실시간 상태 전이
      (tension 긴장/대립 → wary 경계/비밀 연대 → trust 신뢰/화해 → resonance 공명/동맹)
   3) 15인 상세 인물 프로필(CHAR_META) + 12쌍 4단계 양방향 상호 대사(PAIR_QUOTES) + 관계 진척도(pairProgress) + 합동 장면(G.ensembleScenes) 연동
   4) G.st.derive, G.combat.dmgMod, G.story.shopDisc 안전 체이닝(중복 적용·재래핑 방지)
   5) 각 마을 비겹침 타일에 중재·소식 전달·선물 이벤트 NPC 12종 자동 등록 (when === if 동일 조건)
   6) 공개 API: PAIRS, NODES, STATES, CHAR_META, PAIR_QUOTES, stateOf, pairInfo, pairProgress, allStates, activeSynergies, endingVars, renderTab, forgeDiscount */
(function () {
  'use strict';
  const G = globalThis.G;
  if (!G) return;

  const ST = G.story = G.story || {};
  const C = G.combat;
  const W = () => G.world;
  const S = () => G.state;
  const D = G.data || {};

  /* ───────── 공통 도우미 ───────── */
  const STATE_META = {
    tension:   { id: 'tension',   label: '긴장 · 대립',    short: '긴장', color: '#e85d6b', bg: 'rgba(232,93,107,0.16)',  border: 'rgba(232,93,107,0.52)', dash: '5 4',  width: 2.2, rank: 0 },
    wary:      { id: 'wary',      label: '경계 · 비밀 연대', short: '경계', color: '#a594c8', bg: 'rgba(165,148,200,0.16)', border: 'rgba(165,148,200,0.48)', dash: '2 4',  width: 2.0, rank: 1 },
    trust:     { id: 'trust',     label: '신뢰 · 화해',    short: '신뢰', color: '#f0cc6e', bg: 'rgba(240,204,110,0.16)', border: 'rgba(240,204,110,0.62)', dash: '',     width: 2.9, rank: 2 },
    resonance: { id: 'resonance', label: '공명 · 동맹',    short: '공명', color: '#6fd8ff', bg: 'rgba(111,216,255,0.18)', border: 'rgba(111,216,255,0.72)', dash: '',     width: 3.6, rank: 3 },
  };

  /* cast 명부에서 bolt(볼트)를 표준 ID로 사용하되 volt 별칭 입력도 안전하게 호환한다 */
  const aliasId = (id) => (id === 'volt' ? 'bolt' : id);

  function bondOf(s, id) {
    if (!s || !s.bond) return 0;
    const real = aliasId(id);
    if (real === 'bolt') return Math.max(s.bond.bolt || 0, s.bond.volt || 0);
    return s.bond[real] || 0;
  }
  function metOf(s, id) {
    if (!s || !s.flags) return false;
    const real = aliasId(id);
    if (real === 'bolt') return !!(s.flags['met:bolt'] || s.flags['met:volt']);
    return !!s.flags['met:' + real];
  }
  function hasChronicle(s, id) {
    return !!(s && Array.isArray(s.chronicle) && s.chronicle.some((e) => e && e.id === id));
  }
  function truthCount(s) {
    if (!s || !s.truth) return 0;
    return Object.keys(s.truth).filter((k) => !!s.truth[k]).length;
  }
  function evtDone(s, pairId) {
    return !!(s && s.flags && s.flags['rel_evt:' + pairId]);
  }
  function nightOrDungeon() {
    const m = W() && W().map;
    const nf = (ST.nightFactor && ST.nightFactor()) || 0;
    return !!((m && m.dungeon) || nf > 0.3);
  }
  function castInfo(id) {
    const real = aliasId(id);
    const raw = (G.cast && G.cast.get && G.cast.get(real)) || null;
    if (raw) return raw;
    const FALLBACK = {
      evelyn:   { id: 'evelyn',   name: '에벨린 할머니', color: '#8ae08a', desc: '그린 마을의 약초꾼이자, 오래된 창을 내려놓은 수호자.' },
      toria:    { id: 'toria',    name: '토리아',       color: '#f0b070', desc: '호기심으로 가득한 하늘다람쥐 단짝.' },
      noah:     { id: 'noah',     name: '노아',         color: '#d8d8e8', desc: '빛바램병을 견디면서도 미소를 잃지 않는 아이.' },
      volkan:   { id: 'volkan',   name: '볼칸 아저씨',  color: '#ff9a6a', desc: '거친 손등에 깊은 속정을 품은 불꽃 대장장이.' },
      luce:     { id: 'luce',     name: '루체',         color: '#ffe070', desc: '꺼진 등대를 지키며 바다를 노래하는 소녀.' },
      cassian:  { id: 'cassian',  name: '카시안',       color: '#ff8a9a', desc: '절제된 예법 너머로 의문을 품기 시작한 기사.' },
      lea:      { id: 'lea',      name: '레아',         color: '#ffa87a', desc: '새벽단을 이끄는 단장이자 꺾이지 않는 검객.' },
      viola:    { id: 'viola',    name: '비올라',       color: '#e0a0ff', desc: '별자리를 쫓는 라벤더 학원의 수재.' },
      nocturne: { id: 'nocturne', name: '그림자 녹턴',  color: '#b8a8d8', desc: '카이론의 그림자를 맡은 검정의 사천왕.' },
      lyra:     { id: 'lyra',     name: '리라',         color: '#c8a8ff', desc: '오래된 자장가 속에 비밀을 품은 음유시인.' },
      midnight: { id: 'midnight', name: '미드나잇',     color: '#e8d0ff', desc: '밤의 골목을 누비는 검은 고양이 정보상.' },
      bolt:     { id: 'bolt',     name: '강철공 볼트',  color: '#c8d0dc', desc: '봉납탑을 설계한 기공의 대가.' },
      lumie:    { id: 'lumie',    name: '성녀 루미에',  color: '#fff4d0', desc: '희생을 기도로 삼아 온 하양의 사천왕.' },
      serin:    { id: 'serin',    name: '세린',         color: '#f4f0ff', desc: '천휘의 수정 속에서 잠든 세 번째 그릇.' },
      kairon:   { id: 'kairon',   name: '카이론',       color: '#fff0a8', desc: '천 년의 성광을 짊어진 이리스의 패자.' },
    };
    return FALLBACK[real] || { id: real, name: real, color: '#d8c8a0', desc: '여정 속에서 마주친 인연.' };
  }
  function shortName(id) {
    const nm = castInfo(id).name || id;
    return nm.replace(/\s*(할머니|아저씨|박사|이장|관장|성녀|강철공|그림자)\s*/g, (m) => {
      if (m.includes('할머니')) return '';
      if (m.includes('아저씨')) return '';
      return '';
    }).trim() || nm;
  }
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function stripMarkup(str) {
    return String(str == null ? '' : str).replace(/\[\/?[a-z0-9]+\]/gi, '');
  }
  function fmtMarkup(str) {
    if (G.ui && typeof G.ui.markup === 'function') {
      try { return G.ui.markup(String(str || '')); } catch (_) { /* 안전 폴백 */ }
    }
    const cls = { y: '#f0cc6e', g: '#8ae0a0', b: '#8ac8ff', r: '#ff8a96', p: '#d8b0ff', s: '#9d93b6', w: '#ffffff' };
    return esc(str).replace(/\[([ygbrpsw])\]([\s\S]*?)\[\/\]/gi, (_, k, txt) =>
      '<span style="color:' + (cls[k.toLowerCase()] || '#f4ecdc') + '">' + txt + '</span>'
    );
  }
  function toast(msg, kind) {
    if (G.ui && G.ui.toast) G.ui.toast(msg, kind || '');
  }
  function sfx(k) {
    if (G.audio && G.audio.sfx) G.audio.sfx(k);
  }
  function giveSafe(c, id, n) {
    if (D.ITEMS && D.ITEMS[id] && c && c.give) c.give(id, n || 1);
  }

  /* ───────── 15인 상세 프로필 · 세력 · 취미 · 비화 · 주인공 대사 ───────── */
  const CHAR_META = {
    evelyn:   { faction: '그린 고향',   factionCol: '#8ae08a', cat: 'companion', hometown: '그린 마을',     hobby: '약초 말리기, 옛 창 손질',    personality: ['차분함', '단단함', '속정'],    secretReq: 3, secret: '젊은 시절 「초록의 창」이라 불리며 봉납탑 경계를 지켰으나, 아이들을 지키기 위해 창을 묻었다.', heroQuotes: { low: '먼 길 떠날 채비는 됐느냐? 빈속으로 나서지 말거라.', mid: '네 눈빛이 옛날 내 동료들을 닮아 가는구나. 무리는 하지 마라.', high: '돌아올 집과 따뜻한 차 한 잔은 늘 남겨 두마. 살아서 꼭 돌아오너라.' } },
    toria:    { faction: '그린 고향',   factionCol: '#f0b070', cat: 'companion', hometown: '그린 숲 둥지',  hobby: '도토리 모으기, 바람 타기',  personality: ['활발함', '호기심', '의리'],    secretReq: 3, secret: '어릴 적 폭풍우에 날개막을 다쳐 오래 날지 못하지만, 대신 누구보다 빠르게 나뭇가지를 달린다.', heroQuotes: { low: '야, 너 걸음이 생각보다 느리네? 따라올 수 있겠어?', mid: '헤헤, 같이 다니니까 혼자 구름 볼 때보다 열 배는 재밌어!', high: '언젠가 꼭 네 어깨 위에서 저 끝까지 같이 날아 볼 거야. 약속!' } },
    noah:     { faction: '그린 고향',   factionCol: '#d8e4f0', cat: 'companion', hometown: '그린 마을',     hobby: '꽃잎 책갈피 만들기, 구름 세기', personality: ['다정함', '인내', '맑음'],      secretReq: 3, secret: '밤마다 병의 통증을 참으며 동네 아이들이 안심하고 잘 수 있게 별자리에 이름을 붙여 주었다.', heroQuotes: { low: '안녕… 먼 길 가기 전에 조금 쉬다 가셔도 돼요.', mid: '돌아와 주실 때마다 마을 공기가 따뜻해지는 것 같아요.', high: '저도 언젠간 제 두 발로 들판 끝까지 걸어 보고 싶어요. 같이 가 주실 거죠?' } },
    volkan:   { faction: '새벽단',      factionCol: '#ff9a6a', cat: 'companion', hometown: '레드 광산촌',   hobby: '쇠 두드리기, 고구마 굽기',  personality: ['투박함', '신뢰', '뜨거움'],    secretReq: 3, secret: '에벨린이 창을 내려놓던 날, 부러진 창날 조각을 용광로 한구석에 지금도 보관하고 있다.', heroQuotes: { low: '칼날이 무디구만. 함부로 휘두르다 꺾이지 않게 조심해라.', mid: '이 녀석, 손끝에 제법 굳은살이 붙었군. 마음에 든다.', high: '네 검이 닳으면 언제든 들고 와라. 목숨 걸고 다시 벼려 주지.' } },
    luce:     { faction: '학술·항구',   factionCol: '#ffe070', cat: 'companion', hometown: '블루 항구',     hobby: '등대 유리 닦기, 파도 휘파람', personality: ['쾌활함', '솔직함', '담대함'],  secretReq: 3, secret: '아버지가 남긴 마지막 항해 일지의 빈 페이지를 언젠가 자기 항로로 채우겠다고 다짐했다.', heroQuotes: { low: '바닷바람이 좀 차죠? 뱃멀미만 안 하면 항구도 꽤 근사해요!', mid: '당신이랑 있으면 꺼졌던 등대에도 다시 불이 들어올 것 같아요.', high: '이 싸움이 끝나면 가장 먼저 배를 띄울 거예요. 첫 승객은 물론 당신이고요!' } },
    cassian:  { faction: '성광 기사단', factionCol: '#ff8a9a', cat: 'faction',   hometown: '블루 왕성',     hobby: '검술 연마, 전술서 정리',    personality: ['절제', '책임감', '고뇌'],      secretReq: 3, secret: '기사단 맹세를 외울 때마다, 지켜야 할 대상이 왕관이 아닌 사람이어야 한다고 속으로 고쳐 말했다.', heroQuotes: { low: '질서를 어지럽히지 않는다면 검을 뽑을 일은 없을 것이오.', mid: '당신의 선택이 내 믿음에 번번이 균열을 내는군… 허나 싫진 않소.', high: '이제 내 검이 향할 곳은 망설이지 않겠소. 그대의 등 뒤를 맡겨 주시오.' } },
    lea:      { faction: '새벽단',      factionCol: '#ffa87a', cat: 'faction',   hometown: '레드 외곽',     hobby: '지도에 경로 표시하기, 단검 닦기', personality: ['강단', '결단력', '동료애'],   secretReq: 3, secret: '동생을 잃을 뻔한 밤 이후로, 단원들 이름을 매번 출진 명부 맨 앞에 손수 적어 넣는다.', heroQuotes: { low: '어중간한 각오라면 새벽단의 깃발 근처에 오지 않는 게 좋아.', mid: '생각보다 훨씬 버티는군. 좋아, 내 등 뒤를 한 뼘쯤 내어 주지.', high: '우리가 여명을 열면… 가장 먼저 네 이름을 사람들 앞에서 불러 줄게.' } },
    viola:    { faction: '학술·항구',   factionCol: '#e0a0ff', cat: 'companion', hometown: '퍼플 라벤더원', hobby: '천체 관측, 홍차 블렌딩',    personality: ['치밀함', '자존심', '섬세함'],  secretReq: 3, secret: '완벽한 계산표 뒤에서 사실은 실패하면 모두에게 버림받을지도 모른다는 불안을 안고 있었다.', heroQuotes: { low: '질문은 요점만 간단히 부탁해요. 계산 흐름이 끊기거든요.', mid: '흥… 당신이 가져온 변수 덕분에 꽤 흥미로운 오차가 났어요.', high: '별자리에도 없던 유일한 변수가 바로 당신이에요. 앞으로도 제 옆에 있어요.' } },
    nocturne: { faction: '천휘·사천왕', factionCol: '#b8a8d8', cat: 'faction',   hometown: '블랙 밤성',     hobby: '침묵 명상, 낡은 악보 보관', personality: ['과묵함', '냉철함', '속죄'],    secretReq: 3, secret: '천 년 전 리라와 닮은 선율의 주인에게 끝내 지키지 못한 약조를 아직 그림자 속에 품고 있다.', heroQuotes: { low: '어둠 속에 머물고 싶지 않다면, 그만 발길을 돌리거라.', mid: '…흥미롭군. 빛을 좇으면서도 어둠의 무게를 외면하지 않는구나.', high: '내 그림자가 닿는 곳까지, 그대가 흔들리지 않도록 받쳐 주겠다.' } },
    lyra:     { faction: '밤의 연대',   factionCol: '#c8a8ff', cat: 'companion', hometown: '떠돌이 극단',   hobby: '은현 조율, 자장가 채보',    personality: ['서정적', '통찰', '부드러움'],  secretReq: 3, secret: '사람들이 잊어 버린 진짜 옛 이름을 노래 속에 한 음씩 숨겨 두고, 언젠가 되돌려 주려 한다.', heroQuotes: { low: '바람결이 소란스럽네요… 잠시 발걸음을 멈추고 귀 기울여 보실래요?', mid: '당신의 발자국은 이상하게도 제 자장가와 박자가 꼭 맞아요.', high: '가장 길고 따뜻한 마지막 악장은… 당신과 함께하는 내일로 남겨 둘게요.' } },
    midnight: { faction: '밤의 연대',   factionCol: '#e8d0ff', cat: 'faction',   hometown: '블랙 뒷골목',   hobby: '낮잠, 동전 굴리기, 소문 수집', personality: ['능청', '기민함', '낭만'],     secretReq: 3, secret: '모든 정보에 값을 매긴다 말하지만, 진짜 급한 사람의 소식만큼은 늘 공짜로 넘겨 준다.', heroQuotes: { low: '어이, 꼬마 영웅님. 소문은 공짜가 아니야, 알지?', mid: '후후, 너랑 엮이면 수지가 안 맞는데도 재미있단 말이지.', high: '이 밤이 끝나면 공짜로 한잔 사 줘. 내가 들려줄 비밀이 산더미니까.' } },
    bolt:     { faction: '학술·항구',   factionCol: '#c8d0dc', cat: 'faction',   hometown: '그레이 공방',   hobby: '황동 태엽 분해, 시제품 설계', personality: ['괴짜', '완벽주의', '진심'],   secretReq: 3, secret: '자신이 설계한 봉납탑이 사람들을 갉아먹는 데 쓰였다는 죄책감에 밤마다 설계도를 고쳐 쓴다.', heroQuotes: { low: '비켜 봐! 톱니 치수가 0.2밀리 어긋났다고!', mid: '흠, 자네 손재주도 꽤 쓸 만하군. 나사 하나만 잡아 줘.', high: '이젠 누군가를 가두는 기계가 아니라, 자유롭게 하는 장치를 만들겠네. 자네와 함께!' } },
    lumie:    { faction: '천휘·사천왕', factionCol: '#fff4d0', cat: 'faction',   hometown: '화이트 설원',   hobby: '기도문 필사, 눈꽃 관상',    personality: ['경건함', '온화함', '희생'],    secretReq: 3, secret: '스스로 짐을 떠안는 것만이 기도라 믿었지만, 사실 누구보다 따뜻한 손을 잡고 싶어 했다.', heroQuotes: { low: '차가운 눈길에 다치신 곳은 없으신가요. 잠시 기도드릴게요.', mid: '당신의 말에는 이상하게 제 어깨를 가볍게 만드는 온기가 있네요.', high: '이제는 제 자신을 위해서도 작은 기도를 올려 보려 합니다… 당신 곁에서요.' } },
    serin:    { faction: '천휘·사천왕', factionCol: '#f4f0ff', cat: 'faction',   hometown: '천휘의 수정',   hobby: '오래된 기억 회상, 꽃차',    personality: ['초연함', '애틋함', '강인함'],  secretReq: 3, secret: '천 년의 잠 속에서도 그린 마을의 풀내음과 카이론의 서툰 웃음소리만큼은 끝내 잊지 않았다.', heroQuotes: { low: '수정 너머로 전해지는 목소리가… 아주 멀리서 들려와요.', mid: '당신과 이야기를 나누면, 멈춰 있던 세월이 한 뼘씩 흐르는 것 같아요.', high: '긴 밤이 끝나면 가장 먼저 아침 햇살 아래에서 당신께 고맙다고 말할게요.' } },
    kairon:   { faction: '천휘·사천왕', factionCol: '#fff0a8', cat: 'faction',   hometown: '천휘성 정상',   hobby: '별빛 응시, 옛 서한 보관',  personality: ['위엄', '고독', '집념'],      secretReq: 4, secret: '세상을 얼려 붙이려 했던 건 권력이 아니라, 또다시 소중한 사람을 잃지 않기 위한 서툰 집착이었다.', heroQuotes: { low: '여명 따위가 천 년의 질서를 흔들 수 있을 것 같으냐.', mid: '그대는… 내가 오래전에 버려 둔 질문을 다시 꺼내 오는구나.', high: '긴 고독 끝에서 처음으로 나의 내일을 다른 이에게 맡겨 보마.' } },
  };

  /* ───────── 12쌍 4단계 양방향 상호 대사 (상태 전이 시 실시간 변경) ───────── */
  const PAIR_QUOTES = {
    cassian_lea: {
      aToB: {
        tension: '새벽단의 무모한 돌격은 죄 없는 시민만 위험에 빠뜨릴 뿐이다.',
        wary: '방식이 거칠어도… 네가 지키려는 사람들까지 부정하진 않겠다.',
        trust: '네 서신의 마지막 문장, 오래도록 잊지 못할 것 같군. 레아 단장.',
        resonance: '내 방패가 막아 세우는 곳에서, 네 여명의 검이 길을 열어 다오.',
      },
      bToA: {
        tension: '제복 뒤에 숨어서 아무것도 안 하는 기사놀음엔 관심 없어.',
        wary: '흥, 눈빛이 마냥 차갑기만 한 줄 알았더니… 고민은 꽤 깊구나.',
        trust: '다음 작전 땐 네 신호부터 기다려 볼게. 괜히 발목 잡진 마.',
        resonance: '기사단장 나리랑 나란히 서는 날이 오다니. 좋아, 끝까지 같이 밀고 가자!',
      },
    },
    evelyn_volkan: {
      aToB: {
        tension: '아직도 그 화덕 앞에서 쇠만 탓하고 있느냐, 이 고집불통아.',
        wary: '숫돌이 예전보다 매끈해졌더구나. 손힘은 여전한 모양이야.',
        trust: '약차 식기 전에 얼른 마시거라. 기침 소리가 들판까지 들린다.',
        resonance: '네가 벼려 낸 강철에 내 바람이 깃드니… 이제 아이들을 믿고 맡겨도 되겠구나.',
      },
      bToA: {
        tension: '말 걸지 마쇼. 그깟 약초 차로 녹슨 세월이 닦일 리 없잖소.',
        wary: '…쑥 냄새는 여전하군. 쓸데없이 사람 신경 쓰이게 말이야.',
        trust: '흥, 할머니 손맛은 여전하군. 다음 숫돌엔 단풍무늬라도 새겨 줄까.',
        resonance: '당신 찻잔이 모루 옆에 놓여 있으니까… 망치질 소리가 한결 힘차구먼!',
      },
    },
    viola_luce: {
      aToB: {
        tension: '조류표도 없이 감으로 키를 잡다니, 학술적으로 너무 무모해요!',
        wary: '물론 구름이 낀 밤엔… 당신 직감이 오차 범위를 줄이긴 하더군요.',
        trust: '별자리 좌표 옆에 당신의 등대 방위를 적어 두었어요. 꽤 완벽하네요.',
        resonance: '제 성도와 당신의 해도가 합쳐지면, 이 세상에 못 찾을 항로는 없어요!',
      },
      bToA: {
        tension: '파도는 책상 위 숫자처럼 가만히 안 있어! 한번 배에 타 보라니까!',
        wary: '그래도 당신이 짚어 준 북극성 덕분에 안개 속에서도 안 헤맸어.',
        trust: '비올라, 네 계산표 꽤 쓸 만한데? 다음 항해 땐 꼭 같이 타자!',
        resonance: '하늘엔 네 별이, 바다엔 내 등대가 있으니까 어떤 폭풍도 문제없어!',
      },
    },
    nocturne_lyra: {
      aToB: {
        tension: '부질없는 선율로 과거를 들추지 마라. 침묵이 더 안전하다.',
        wary: '…그 곡조, 아직도 잊히지 않았군. 현이 끊어지지 않게 조심해라.',
        trust: '새 은현은 잘 어울리는군. 다음 소절은… 끝까지 들어 주겠다.',
        resonance: '어둠 속에 머무는 내게도 네 노래는 돌아갈 자리를 비춰 주는구나.',
      },
      bToA: {
        tension: '그렇게 무거운 갑옷 뒤에 숨어 있으면, 당신 숨소리마저 들리지 않아요.',
        wary: '끊어진 현을 주워 두셨군요… 말로는 차갑게 굴면서, 참 서투셔.',
        trust: '고마워요, 녹턴. 이제 이 노래의 끝마디는 슬프지 않게 부를 수 있어요.',
        resonance: '당신의 그림자와 제 선율이 맞닿는 밤이면, 어떤 어둠도 두렵지 않아요.',
      },
    },
    toria_noah: {
      aToB: {
        tension: '야! 괜히 안 아픈 척하지 말고 힘들면 힘들다고 말해!',
        wary: '그… 도토리 부적, 잃어버리면 진짜 혼날 줄 알아!',
        trust: '노아가 웃으니까 마을이 반짝거리는 것 같아! 내일도 같이 구름 보자!',
        resonance: '네가 걸어가는 길엔 내가 바람으로 앞장설게. 우리 둘 다 꺾이지 말자!',
      },
      bToA: {
        tension: '고마운데… 토리아가 나 때문에 멀리 못 떠나는 건 싫어.',
        wary: '창가에 걸어 둔 부적, 밤에 보면 꼭 별빛처럼 따뜻해요.',
        trust: '토리아가 들려주는 숲 이야기가 세상에서 제일 재밌어요.',
        resonance: '토리아가 제 곁에 있으니까, 언젠가 꼭 함께 들판 끝까지 갈 수 있을 거예요!',
      },
    },
    midnight_bolt: {
      aToB: {
        tension: '영감님, 먼지 쌓인 태엽으로 장난칠 거면 가격이나 제대로 부르시지.',
        wary: '어라, 그 황동 톱니… 생각보다 제법 쓸 만한 물건이잖아?',
        trust: '좋아, 이번 판로는 내가 뚫어 놓을게. 영감님은 설계에만 집중해!',
        resonance: '내 눈과 영감님 손끝이 만나면, 대륙 최고의 시제품이 굴러 나오는 거지!',
      },
      bToA: {
        tension: '도둑고양이 녀석! 함부로 작업대 근처를 얼씬거리지 말게!',
        wary: '흠… 자네가 물어 온 구형 부속, 도면에 없던 해답이 들어 있더군.',
        trust: '이 녀석, 셈은 빠르지만 신의는 지키는군. 다음 시험품도 맡기겠네.',
        resonance: '하하! 자네 덕분에 공방 불이 꺼질 틈이 없군. 최고의 동업자야!',
      },
    },
    lumie_cassian: {
      aToB: {
        tension: '기사님의 칼끝에 망설임이 많군요. 모든 죄를 홀로 짊어지려 마세요.',
        wary: '눈보라 속에서 건네 주신 망토, 정말 따뜻했습니다.',
        trust: '이제는 기도 첫머리에 기사님의 무사함을 늘 올리고 있어요.',
        resonance: '제 기도가 당신의 방패가 되고, 당신의 용기가 제 희망이 됩니다.',
      },
      bToA: {
        tension: '성녀님, 희생을 당연한 미덕으로 삼는 교리에는 찬동할 수 없소.',
        wary: '그 얇은 어깨로 이 설원의 무게를 견디고 계셨던 것이오…',
        trust: '이제 당신의 희생이 당연해지지 않도록, 내 검으로 막아 세우겠소.',
        resonance: '성녀님과 함께라면 어떤 칼날과 함정도 두렵지 않소. 봄볕까지 지켜 내리다.',
      },
    },
    serin_kairon: {
      aToB: {
        tension: '천 년의 침묵 속에 저를 가두어 두고… 그게 지키겠다는 뜻이었나요.',
        wary: '낡은 편지 끝에 번진 잉크 자국… 당신도 그만큼 외로우셨던 거군요.',
        trust: '긴 세월 끝에 비로소 그대의 서툰 진심이 닿았어요.',
        resonance: '이젠 차가운 수정 밖에서, 당신이 건네는 첫 아침 찻잔을 함께 들고 싶어요.',
      },
      bToA: {
        tension: '…그대만큼은 부서지지 않게, 세월마저 얼려 붙이고 싶었을 뿐이다.',
        wary: '그 편지가 아직 남아 있었군. 차마 태워 버리지 못했었다.',
        trust: '세린… 천 년 동안 그대의 이름을 부르는 법을 잊을까 두려웠다.',
        resonance: '봉납 문서의 마지막 장은 비워 두마. 이제 우리 두 사람의 내일로 채우자.',
      },
    },
    evelyn_serin: {
      aToB: {
        tension: '오래된 기억 속의 아가씨… 부디 그 차가운 곳에서 버티고 있거라.',
        wary: '꿈결에 스치던 그 향기, 세린 네가 보낸 안부였던 게지.',
        trust: '창은 내려놓았지만, 너를 맞이할 차 주전자는 언제든 데워 두고 있단다.',
        resonance: '세월이 강물처럼 흘렀어도 우리의 약속은 바래지 않았구나. 잘 버텨 주었다.',
      },
      bToA: {
        tension: '그린 마을의 할머니… 아직도 제 이름을 기억하고 계실까요.',
        wary: '약초 냄새가 수정 너머까지 스며드는 기분이 들어요. 그리운 온도네요.',
        trust: '할머니께서 지켜 주신 들판의 아이들이 이렇게 늠름하게 자라 왔어요.',
        resonance: '다시 만나는 날엔, 옛날처럼 따뜻한 쑥차 한 잔 꼭 나누어 마셔요.',
      },
    },
    toria_lyra: {
      aToB: {
        tension: '리라 언니 노래는 좋은데, 자꾸 졸려서 나무에서 떨어질 것 같아!',
        wary: '응? 내 발소리에 맞춰서 박자를 타 준 거야? 신난다!',
        trust: '언니 노래 따라 뛰면 바람보다 빠른 기분이야! 다음엔 더 신나는 곡 쳐 줘!',
        resonance: '언니가 노래하고 내가 달릴 테니까, 우리 둘이서 대륙 끝까지 소문내자!',
      },
      bToA: {
        tension: '호호, 작은 다람쥐 손님은 제 자장가가 조금 심심한가 봐요.',
        wary: '당당하게 나뭇가지를 박차는 모습이 꼭 경쾌한 춤곡 같네요.',
        trust: '토리아를 위해 새 여행 노래를 한 소절 만들었어요. 들어 보실래요?',
        resonance: '바람 같은 발걸음과 은현의 울림이 어우러져, 가장 자유로운 여행길이 됐네요.',
      },
    },
    volkan_bolt: {
      aToB: {
        tension: '톱니바퀴만 굴리는 녀석! 쇠의 맛은 망치로 두드려 봐야 아는 거라고!',
        wary: '그래도 자네가 계산한 열전도 수치만큼은 제법 쓸 만하군.',
        trust: '어이 볼트, 화덕 옆에서 나사 조일 거면 고구마나 하나 까먹으면서 해라!',
        resonance: '뜨거운 불꽃과 정밀한 톱니가 합쳐지니, 전설의 걸작이 뚝딱 나오는구먼!',
      },
      bToA: {
        tension: '시끄럽네! 무식하게 때려 박는 단조로 어떻게 정밀함을 잡는단 말인가!',
        wary: '흠… 자네 손목 스냅이 만들어 낸 합금 강도는 도저히 흉내 못 내겠군.',
        trust: '볼칸 영감, 이 냉각 노즐 한번 달아 보게. 담금질 속도가 두 배는 오를 걸세.',
        resonance: '하하! 자네 망치와 내 도면이면 대륙의 어떤 장벽도 뚫을 무기를 만들겠어!',
      },
    },
    luce_noah: {
      aToB: {
        tension: '아직 멀리 나오기 힘든 아이라니… 바다 냄새를 전해 주고 싶은데.',
        wary: '조개껍데기 안에 귀 대면 파도 소리 들리지? 천천히 들어 봐.',
        trust: '노아가 그려 준 등대 그림, 항구 벽에 크게 걸어 두고 싶어!',
        resonance: '건강해지면 내 배 맨 앞자리는 노아 거야. 수평선 끝까지 같이 가자!',
      },
      bToA: {
        tension: '바다는 아직 책으로만 봤어요… 언젠가 파도 소리를 직접 듣고 싶어요.',
        wary: '우체부 아저씨가 전해 준 조개껍데기에서 정말 바다 바람 소리가 났어요!',
        trust: '루체 누나한테 줄 등대 그림을 매일 조금씩 칠하고 있어요.',
        resonance: '누나가 등대 불을 지켜 주니까, 제 내일도 수평선처럼 환하게 트인 것 같아요!',
      },
    },
  };
  /* ───────── 노드 15인 정의 (타원 배치 각도 · 지역) ───────── */
  const NODES = [
    { id: 'serin',    angle: -90,  group: 'core',    role: '세 번째 그릇',     region: '천휘' },
    { id: 'lumie',    angle: -66,  group: 'major',   role: '하양의 사천왕',    region: '화이트' },
    { id: 'viola',    angle: -42,  group: 'major',   role: '라벤더 학원 수석', region: '퍼플' },
    { id: 'nocturne', angle: -18,  group: 'major',   role: '검정의 사천왕',    region: '블랙' },
    { id: 'bolt',     angle: 6,    group: 'support', role: '회색의 기공사',    region: '그레이', alias: 'volt' },
    { id: 'volkan',   angle: 30,   group: 'major',   role: '불꽃 대장장이',    region: '레드' },
    { id: 'toria',    angle: 54,   group: 'major',   role: '하늘다람쥐 단짝',  region: '그린' },
    { id: 'noah',     angle: 78,   group: 'major',   role: '빛바램병 소년',    region: '그린' },
    { id: 'evelyn',   angle: 102,  group: 'major',   role: '약초꾼 할머니',    region: '그린' },
    { id: 'lea',      angle: 126,  group: 'major',   role: '새벽단 단장',      region: '레드' },
    { id: 'cassian',  angle: 150,  group: 'major',   role: '카이론의 제자',    region: '블루' },
    { id: 'luce',     angle: 174,  group: 'major',   role: '등대지기 소녀',    region: '블루' },
    { id: 'lyra',     angle: -162, group: 'major',   role: '떠돌이 음유시인',  region: '블랙' },
    { id: 'midnight', angle: -138, group: 'major',   role: '밤의 정보상',      region: '블랙' },
    { id: 'kairon',   angle: -114, group: 'core',    role: '이리스의 패자',    region: '천휘' },
  ];

  /* ───────── 교차 인연 8쌍 정의 ───────── */
  const PAIRS = [
    {
      id: 'cassian_lea',
      a: 'cassian', b: 'lea',
      title: '화해의 선봉',
      shortEff: '공+8% · 피해-8% · 기사단/새벽단 이중 우대',
      trustEff: '공격 +5% · 받는 피해 -5% · 상점 우대 할인(8%)',
      resEff: '공격 +8% · 받는 피해 -8% · 기사단/새벽단 이중 우대(12%)',
      curve: 0.22,
      tensionDesc: '질서를 지키려는 카시안과 봉납탑을 베려는 레아가 날 선 시선을 주고받는다.',
      waryDesc: '서로의 검이 향한 곳이 결국 같은 사람들의 안녕임을 어렴풋이 깨달았다.',
      trustDesc: '서신을 나눈 두 검객이 각자의 자리를 인정하며 조용한 화해에 이르렀다.',
      resDesc: '기사단과 새벽단의 간극을 메운 두 사람이 나란히 여명의 선봉에 섰다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 쌍방 각성·이중 노선)',
      hint: '레드 외곽의 전령 하르트에게 두 사람의 서신을 전하자.',
      region: 'red',
      npcName: '교차 전령 하르트',
      npcOff: [13, -1],
      evalState(s) {
        const bA = bondOf(s, 'cassian'), bB = bondOf(s, 'lea');
        const fl = (s && s.flags) || {}, r = (s && s.route) || {};
        const ev = evtDone(s, 'cassian_lea');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || (fl['awk:cassian'] && fl['awk:lea']) || ((r.dawn || 0) >= 2 && (r.order || 0) >= 2))) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (metOf(s, 'cassian') && metOf(s, 'lea')) || fl['h2h:siblings'] || fl['h2h:cassian']) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'evelyn_volkan',
      a: 'evelyn', b: 'volkan',
      title: '전설의 담금질',
      shortEff: '대장간 강화 비용 -20% · 화염 피해 +15%',
      trustEff: '대장간 강화 비용 -12% · 화염 피해 +10%',
      resEff: '대장간 강화 비용 -20% · 화염 피해 +15%',
      curve: 0.28,
      tensionDesc: '초록 창을 내려놓은 할머니와 망치만 두드리는 볼칸 사이엔 오래된 침묵이 놓여 있다.',
      waryDesc: '과거의 상처는 남았지만, 둘 다 손주 세대의 앞날을 걱정한다는 사실은 같다.',
      trustDesc: '그린의 약차와 레드의 숫돌이 오가며 식어 있던 모루에 온기가 되돌아왔다.',
      resDesc: '두 거장의 손길이 다시 겹치며 강철마다 꺼지지 않는 여명의 불꽃이 깃든다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 심화 대화·용광로 연작)',
      hint: '그린 외곽의 대장간 심부름꾼 페르에게 약차를 건네 보자.',
      region: 'green',
      npcName: '약차 심부름꾼 페르',
      npcOff: [-13, 0],
      evalState(s) {
        const bA = bondOf(s, 'evelyn'), bB = bondOf(s, 'volkan');
        const fl = (s && s.flags) || {};
        const ev = evtDone(s, 'evelyn_volkan');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || (fl['h2h:evelyn'] && fl['h2h:volkan']) || hasChronicle(s, 'arc_furnace'))) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || fl.c2_done || (metOf(s, 'evelyn') && metOf(s, 'volkan'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'viola_luce',
      a: 'viola', b: 'luce',
      title: '항해와 별자리',
      shortEff: '탐험 감지 +40px · 원소 연계 +15%',
      trustEff: '탐험 감지 +24px · 원소 연계 +10%',
      resEff: '탐험 감지 +40px · 원소 연계 +15%',
      curve: -0.26,
      tensionDesc: '계산된 별자리로 세상을 읽는 비올라와 파도의 감각을 믿는 루체는 자꾸 티격태격한다.',
      waryDesc: '서로의 방식은 달라도, 하늘의 빛과 바다의 등불이 같은 길잡이임을 알아봤다.',
      trustDesc: '성도와 해도를 교환한 두 소녀가 밤하늘과 수평선 사이의 빈칸을 함께 채워 간다.',
      resDesc: '별의 공식과 파도의 호흡이 맞물려 숨은 길과 원소의 파동이 선명하게 읽힌다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 등대 연작·비올라 결심)',
      hint: '블루 외곽의 해도 기록원 마리나에게 별자리 도표를 건네자.',
      region: 'blue',
      npcName: '해도 기록원 마리나',
      npcOff: [13, 0],
      evalState(s) {
        const bA = bondOf(s, 'viola'), bB = bondOf(s, 'luce');
        const fl = (s && s.flags) || {};
        const ev = evtDone(s, 'viola_luce');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || fl.viola_own_path || fl.orhan_done || hasChronicle(s, 'arc_lighthouse'))) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (metOf(s, 'viola') && metOf(s, 'luce'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'nocturne_lyra',
      a: 'nocturne', b: 'lyra',
      title: '그림자 교향곡',
      shortEff: '치명타 +7% · 밤/던전 이속 +10%',
      trustEff: '치명타 +4% · 밤/던전 이동 속도 +6%',
      resEff: '치명타 +7% · 밤/던전 이동 속도 +10%',
      curve: -0.34,
      tensionDesc: '감정을 숨기는 그림자 녹턴과 진실을 노래하는 리라의 선율이 어둠 속에서 엇갈린다.',
      waryDesc: '말하지 않은 약조가 두 사람의 그림자 사이를 가느다란 실처럼 붙잡고 있다.',
      trustDesc: '끊어진 류트 현을 이어 준 순간, 녹턴은 처음으로 노래 끝의 침묵을 받아들였다.',
      resDesc: '어둠과 선율이 하나의 박자로 겹치며 밤과 던전에서 발걸음이 날카롭게 빨라진다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 녹턴 약조·리라 각성)',
      hint: '블랙 외곽의 야행 악공 카엘에게 끊어진 현을 전달하자.',
      region: 'black',
      npcName: '야행 악공 카엘',
      npcOff: [12, 3],
      evalState(s) {
        const bA = bondOf(s, 'nocturne'), bB = bondOf(s, 'lyra');
        const fl = (s && s.flags) || {}, r = (s && s.route) || {};
        const ev = evtDone(s, 'nocturne_lyra');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || fl.c9_promise || fl.lyra_sister || !!fl['awk:lyra'])) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (metOf(s, 'nocturne') && metOf(s, 'lyra')) || (r.night || 0) >= 2) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'toria_noah',
      a: 'toria', b: 'noah',
      title: '꺾이지 않는 내일',
      shortEff: '기력 회복 +20% · 물약 회복 +15%',
      trustEff: '기력 회복 +12% · 약초·물약 회복 +10%',
      resEff: '기력 회복 +20% · 약초·물약 회복 +15%',
      curve: 0.20,
      tensionDesc: '날지 못하는 다람쥐와 빛을 잃어 가는 아이는 괜한 농담 뒤에 불안을 감추곤 한다.',
      waryDesc: '작은 선물을 나누기 시작하자 둘 다 내일을 말할 용기를 조금씩 얻었다.',
      trustDesc: '도토리 부적과 따뜻한 웃음이 오가며 지친 숨결에 새 기운이 스며든다.',
      resDesc: '넘어져도 다시 일어서는 두 마음이 겹쳐 회복과 기력 순환이 한결 든든해진다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 노아 치유·나눔 2회)',
      hint: '앰버 외곽의 나무 공예가 미노에게서 도토리 부적을 전하자.',
      region: 'amber',
      npcName: '나무 공예가 미노',
      npcOff: [-8, 4],
      evalState(s) {
        const bA = bondOf(s, 'toria'), bB = bondOf(s, 'noah');
        const fl = (s && s.flags) || {};
        const ev = evtDone(s, 'toria_noah');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || fl.noah_herb || fl.noah_own || fl.noah_lumie || (s.shareCount || 0) >= 2)) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || fl.c1_dew_given || (metOf(s, 'toria') && metOf(s, 'noah'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'midnight_bolt',
      a: 'midnight', b: 'bolt',
      title: '암시장 시제품',
      shortEff: '골드 획득 +20%',
      trustEff: '골드 획득 +12%',
      resEff: '골드 획득 +20%',
      curve: 0.25,
      tensionDesc: '값을 따지지 않는 고양이 정보상과 효율만 믿는 기공사가 팽팽한 신경전을 벌인다.',
      waryDesc: '은밀한 암구호 너머로 기묘한 황동 부품이 오가기 시작했다.',
      trustDesc: '암시장 거래가 안정되며 버려진 시제품이 쏠쏠한 수익으로 돌아오기 시작했다.',
      resDesc: '정보와 기공이 완벽히 맞물려 전리품의 가치를 극대화하는 은밀한 판로가 열렸다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 그레이 해방·자동인형 딜레마)',
      hint: '그레이 외곽의 암시장 중개인 기어에게 황동 태엽을 건네자.',
      region: 'gray',
      npcName: '암시장 중개인 기어',
      npcOff: [-12, 1],
      evalState(s) {
        const bA = bondOf(s, 'midnight'), bB = bondOf(s, 'bolt');
        const fl = (s && s.flags) || {}, r = (s && s.route) || {};
        const ev = evtDone(s, 'midnight_bolt');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || fl.c8_done || fl.c8_sepia_join || hasChronicle(s, 'dilemma_gray'))) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (metOf(s, 'midnight') && metOf(s, 'bolt')) || (r.night || 0) >= 2) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'lumie_cassian',
      a: 'lumie', b: 'cassian',
      title: '설원의 기도',
      shortEff: '함정 피해 -20% · 방어 +6%',
      trustEff: '함정 피해 -12% · 방어 +4%',
      resEff: '함정 피해 -20% · 방어 +6%',
      curve: -0.22,
      tensionDesc: '희생을 당연시하는 성녀의 기도와 그 무게를 의심하는 기사의 신념이 부딪힌다.',
      waryDesc: '차가운 설원 바람 속에서 두 사람 모두 누군가를 잃고 싶지 않다는 진심을 마주했다.',
      trustDesc: '짧은 기도문을 건넨 뒤, 카시안은 루미에의 희생 뒤에 숨은 슬픔을 외면하지 않게 됐다.',
      resDesc: '기도의 온기와 기사의 방패가 포개어지며 험난한 함정과 일격 앞에서도 흔들리지 않는다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 심화 대화·이단 심문 연작)',
      hint: '화이트 외곽의 수련 사제 엘라에게 설원의 기도문을 전하자.',
      region: 'white',
      npcName: '수련 사제 엘라',
      npcOff: [13, -1],
      evalState(s) {
        const bA = bondOf(s, 'lumie'), bB = bondOf(s, 'cassian');
        const fl = (s && s.flags) || {}, r = (s && s.route) || {};
        const ev = evtDone(s, 'lumie_cassian');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || fl['h2h:lumie'] || hasChronicle(s, 'arc_inquisition') || (r.order || 0) >= 3)) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (metOf(s, 'lumie') && metOf(s, 'cassian')) || fl.c7_done) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'serin_kairon',
      a: 'serin', b: 'kairon',
      title: '비극과 진실',
      shortEff: '진실 조각·화해 충족 시 숨겨진 에필로그 해금',
      trustEff: '에필로그 화해 단서 해금 (후일담 확장)',
      resEff: '숨겨진 에필로그 변수 해금 · 필살 충전 +10%',
      curve: -0.24,
      tensionDesc: '천휘의 수정 너머, 천 년의 고독과 침묵이 두 사람 사이를 얼음처럼 가로막고 있다.',
      waryDesc: '드러나기 시작한 진실 조각들이 잊힌 세월의 문장을 한 줄씩 되살리고 있다.',
      trustDesc: '오래 묵은 편지와 진실이 닿으며 두 사람 사이에 처음으로 용서의 틈이 열렸다.',
      resDesc: '비극의 사슬이 풀리고 숨겨진 에필로그 「재회의 여명」 변수가 영구 해금되었다.',
      condText: '신뢰: 중재 완료 또는 진실 조각 3개 / 공명: 진실 조각 4개 이상 + 화해(중재·합산 ♥4·설득)',
      hint: '안개 마을 외곽의 봉인 기록관 오린과 낡은 서한을 살펴보자.',
      region: 'mist',
      npcName: '봉인 기록관 오린',
      npcOff: [7, -4],
      evalState(s) {
        const bA = bondOf(s, 'serin'), bB = bondOf(s, 'kairon');
        const fl = (s && s.flags) || {};
        const ev = evtDone(s, 'serin_kairon');
        const tc = truthCount(s);
        const reconciled = ev || (bA + bB >= 4) || fl.c12_persuaded || fl.kletter_serin;
        if (reconciled && (tc >= 4 || fl.c12_persuaded)) return 'resonance';
        if (ev || tc >= 3 || (bA >= 2 && bB >= 2) || fl.kletter_serin || fl.kletter_kairon) return 'trust';
        if (tc >= 1 || bA + bB >= 1 || metOf(s, 'serin') || metOf(s, 'kairon')) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'evelyn_serin',
      a: 'evelyn', b: 'serin',
      title: '오래된 수호의 약속',
      shortEff: '최대 HP +8 · 회복 효율 +15%',
      trustEff: '최대 HP +4 · 회복 효율 +8%',
      resEff: '최대 HP +8 · 회복 효율 +15%',
      curve: -0.18,
      tensionDesc: '세월과 수정이 갈라 놓은 오래된 인연이 침묵 속에서 서로의 안부를 기원한다.',
      waryDesc: '약초 향기와 옛 기억이 맞닿으며 잊힌 약속의 조각이 조용히 떠올랐다.',
      trustDesc: '에벨린의 따뜻한 쑥차 안부가 수정 너머 세린의 긴 기다림에 온기를 전했다.',
      resDesc: '두 수호자의 염원이 포개어지며 생명력과 회복의 기운이 깊게 차오른다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 진실 조각 3개 이상)',
      hint: '무지개 마을 외곽의 약초 기록수 미렌에게 옛 약속의 쪽지를 전해 보자.',
      region: 'rainbow',
      npcName: '약초 기록수 미렌',
      npcOff: [-12, 3],
      evalState(s) {
        const bA = bondOf(s, 'evelyn'), bB = bondOf(s, 'serin');
        const fl = (s && s.flags) || {};
        const ev = evtDone(s, 'evelyn_serin');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || truthCount(s) >= 3 || fl.kletter_serin)) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (metOf(s, 'evelyn') && metOf(s, 'serin')) || fl.c2_done) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'toria_lyra',
      a: 'toria', b: 'lyra',
      title: '바람과 현의 여행길',
      shortEff: '이동 속도 +9% · 경험치 +12%',
      trustEff: '이동 속도 +5% · 경험치 +6%',
      resEff: '이동 속도 +9% · 경험치 +12%',
      curve: 0.24,
      tensionDesc: '가벼운 발걸음의 다람쥐와 서정적인 음유시인은 호흡이 조금 어긋난다.',
      waryDesc: '나뭇가지를 박차는 경쾌한 박자에 은현의 장단이 맞춰지기 시작했다.',
      trustDesc: '토리아를 위한 새 여행 노래가 완성되며 발걸음이 한결 가벼워졌다.',
      resDesc: '바람과 선율이 한데 어우러져 길 위의 속도와 깨달음이 크게 높아진다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 거울 연못 장면 감상)',
      hint: '퍼플 라벤더원 외곽의 떠돌이 악보상 루빈과 여행 악보를 맞춰 보자.',
      region: 'purple',
      npcName: '떠돌이 악보상 루빈',
      npcOff: [-11, -3],
      evalState(s) {
        const bA = bondOf(s, 'toria'), bB = bondOf(s, 'lyra');
        const fl = (s && s.flags) || {};
        const ev = evtDone(s, 'toria_lyra');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || fl['scene:sc_purple_pond'] || !!fl['awk:lyra'])) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (metOf(s, 'toria') && metOf(s, 'lyra'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'volkan_bolt',
      a: 'volkan', b: 'bolt',
      title: '불꽃과 톱니의 공명',
      shortEff: '치명 피해 +18% · 방어 +6%',
      trustEff: '치명 피해 +10% · 방어 +3%',
      resEff: '치명 피해 +18% · 방어 +6%',
      curve: -0.22,
      tensionDesc: '손맛을 믿는 대장장이와 수치를 믿는 기공사가 사사건건 맞붙는다.',
      waryDesc: '상대의 장기가 내 작업의 빈틈을 메워 준다는 사실을 마지못해 인정했다.',
      trustDesc: '냉각 노즐과 합금 단조법이 오가며 두 공방 사이에 활기가 돌기 시작했다.',
      resDesc: '뜨거운 불꽃과 정밀한 톱니가 맞물려 치명적인 위력과 견고한 갑주를 빚어낸다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 바자르 대면 장면)',
      hint: '옐로 교역로 외곽의 합금 견습공 브람에게 도면과 망치 소식을 전하자.',
      region: 'yellow',
      npcName: '합금 견습공 브람',
      npcOff: [11, 3],
      evalState(s) {
        const bA = bondOf(s, 'volkan'), bB = bondOf(s, 'bolt');
        const fl = (s && s.flags) || {};
        const ev = evtDone(s, 'volkan_bolt');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || fl['scene:sc_yellow_debate'] || hasChronicle(s, 'arc_furnace'))) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (metOf(s, 'volkan') && metOf(s, 'bolt'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'luce_noah',
      a: 'luce', b: 'noah',
      title: '수평선의 내일',
      shortEff: '최대 MP +24 · 기력 회복 +14%',
      trustEff: '최대 MP +12 · 기력 회복 +8%',
      resEff: '최대 MP +24 · 기력 회복 +14%',
      curve: 0.26,
      tensionDesc: '아직 바다를 보지 못한 아이와 등대를 지키는 소녀는 먼 거리에서 안부를 전한다.',
      waryDesc: '조개껍데기 속 파도 소리가 두 사람의 마음 사이를 조용히 이어 놓았다.',
      trustDesc: '노아의 등대 그림과 루체의 편지가 오가며 수평선 너머 약속이 선명해졌다.',
      resDesc: '푸른 바다의 숨결과 맑은 희망이 겹쳐 마력과 기력이 부드럽게 샘솟는다.',
      condText: '신뢰: 중재 완료 또는 두 인연 ♥2 / 공명: 중재+합산 ♥6 (또는 노아 치유·항구 장면)',
      hint: '핑크 마을 외곽의 조개껍데기 우체부 포리에게 그림 편지를 부탁하자.',
      region: 'pink',
      npcName: '조개껍데기 우체부 포리',
      npcOff: [-10, 3],
      evalState(s) {
        const bA = bondOf(s, 'luce'), bB = bondOf(s, 'noah');
        const fl = (s && s.flags) || {};
        const ev = evtDone(s, 'luce_noah');
        if ((ev || (bA >= 3 && bB >= 3)) && (bA + bB >= 6 || fl.noah_herb || fl['scene:sc_blue_harbor'] || fl.orhan_done)) return 'resonance';
        if (ev || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (metOf(s, 'luce') && metOf(s, 'noah'))) return 'wary';
        return 'tension';
      },
    },
  ];

  const PAIR_MAP = {};
  PAIRS.forEach((p) => { PAIR_MAP[p.id] = p; });

  /* ───────── 공개 계산 API ───────── */
  function stateOf(s, pairId) {
    s = s || S() || {};
    const p = PAIR_MAP[pairId];
    if (!p) return 'tension';
    return p.evalState(s);
  }
  function allStates(s) {
    s = s || S() || {};
    const out = {};
    for (const p of PAIRS) out[p.id] = p.evalState(s);
    return out;
  }
  function pairInfo(s, pairId) {
    s = s || S() || {};
    const p = PAIR_MAP[pairId];
    if (!p) return null;
    const st = p.evalState(s);
    const meta = STATE_META[st] || STATE_META.tension;
    const bA = bondOf(s, p.a), bB = bondOf(s, p.b);
    return {
      id: p.id, a: p.a, b: p.b, title: p.title,
      state: st, stateLabel: meta.label, stateShort: meta.short, color: meta.color,
      bondA: bA, bondB: bB, eventDone: evtDone(s, p.id),
      unlocked: st === 'trust' || st === 'resonance',
      activeEffect: st === 'resonance' ? p.resEff : st === 'trust' ? p.trustEff : '미활성 — ' + p.shortEff,
      desc: st === 'resonance' ? p.resDesc : st === 'trust' ? p.trustDesc : st === 'wary' ? p.waryDesc : p.tensionDesc,
      condText: p.condText, hint: p.hint, region: p.region, npcName: p.npcName,
      progress: pairProgress(s, p.id),
      quotes: pairQuotesOf(p.id, st),
    };
  }
  function pairQuotesOf(pairId, st) {
    const pq = PAIR_QUOTES[pairId];
    if (!pq) return { aToB: '', bToA: '' };
    return {
      aToB: (pq.aToB && (pq.aToB[st] || pq.aToB.tension)) || '',
      bToA: (pq.bToA && (pq.bToA[st] || pq.bToA.tension)) || '',
    };
  }
  function pairProgress(s, pairId) {
    s = s || S() || {};
    const p = PAIR_MAP[pairId];
    if (!p) return { stage: 0, pct: 0, nextText: '' };
    const st = p.evalState(s);
    const meta = STATE_META[st] || STATE_META.tension;
    const bA = bondOf(s, p.a), bB = bondOf(s, p.b), sum = bA + bB;
    const ev = evtDone(s, p.id);
    if (st === 'resonance') return { stage: 3, pct: 100, nextText: '최고 단계 「공명 · 동맹」 달성' };
    if (st === 'trust') {
      const pct = Math.min(96, 66 + Math.round((Math.min(6, sum) / 6) * 20) + (ev ? 10 : 0));
      return { stage: 2, pct, nextText: '다음: 공명 — 합산 인연 ' + Math.min(6, sum) + '/6' + (ev ? ' (중재 완료)' : ' · 중재 NPC 대화') };
    }
    if (st === 'wary') {
      const pct = Math.min(64, 34 + Math.round((Math.min(4, sum) / 4) * 24));
      return { stage: 1, pct, nextText: '다음: 신뢰 — 양쪽 인연 ' + bA + '/2 · ' + bB + '/2 또는 중재 완료' };
    }
    return { stage: 0, pct: Math.min(30, 8 + Math.round(Math.min(2, sum) * 10)), nextText: '다음: 경계 — 두 인물과 대면하거나 인연 합산 ' + Math.min(2, sum) + '/2' };
  }
  function activeSynergies(s) {
    s = s || S() || {};
    const out = [];
    for (const p of PAIRS) {
      const st = p.evalState(s);
      if (st === 'trust' || st === 'resonance') {
        out.push({
          id: p.id, title: p.title, a: p.a, b: p.b,
          state: st, label: STATE_META[st].label,
          effect: st === 'resonance' ? p.resEff : p.trustEff,
        });
      }
    }
    return out;
  }
  function forgeDiscount(s) {
    s = s || S() || {};
    const st = stateOf(s, 'evelyn_volkan');
    if (st === 'resonance') return 0.80;
    if (st === 'trust') return 0.88;
    return 1;
  }
  function endingVars(s) {
    s = s || S() || {};
    const states = allStates(s);
    const sk = states.serin_kairon;
    const cl = states.cassian_lea;
    const tc = truthCount(s);
    const vals = Object.values(states);
    const resonanceCount = vals.filter((v) => v === 'resonance').length;
    const trustOrBetterCount = vals.filter((v) => v === 'trust' || v === 'resonance').length;
    const tensionCount = vals.filter((v) => v === 'tension').length;
    const serinKaironSecret = sk === 'resonance';
    const serinKaironTrust = sk === 'trust' || sk === 'resonance';
    const trueReconcileReady = serinKaironSecret && (resonanceCount >= 3 || tc >= 4);
    const activePairIds = PAIRS.filter((p) => states[p.id] === 'trust' || states[p.id] === 'resonance').map((p) => p.id);
    return {
      serinKaironState: sk,
      serinKaironTrust,
      serinKaironSecret,
      trueReconcileReady,
      truthCount: tc,
      dawnOrderDual: cl === 'resonance' || cl === 'trust',
      resonanceCount,
      trustOrBetterCount,
      tensionCount,
      activePairIds,
      epilogueTag: trueReconcileReady ? 'reunion_dawn' : serinKaironSecret ? 'secret_reconcile' : serinKaironTrust ? 'glimmer_truth' : 'standard',
      epilogueNote: trueReconcileReady
        ? '세린과 카이론의 화해가 완성되어 숨겨진 에필로그 「재회의 여명」이 열린다.'
        : serinKaironSecret
          ? '비극의 진실이 밝혀져 세린과 카이론의 숨겨진 후일담이 해금되었다.'
          : serinKaironTrust
            ? '두 사람의 묵은 침묵에 틈이 열렸다. 진실 조각을 더 모으면 비밀이 완성된다.'
            : '진실 조각과 두 사람의 화해가 이어지면 숨겨진 에필로그가 열린다.',
    };
  }

  /* ───────── 훅 안전 체이닝 (중복 래핑·중복 적용 방지) ───────── */
  function installHooks() {
    // 1) G.st.derive 확장
    if (G.st && typeof G.st.derive === 'function' && !G.st.derive._relWeb) {
      const prevDerive = G.st.derive;
      const wrappedDerive = function (s) {
        const d = prevDerive.apply(this, arguments);
        if (!s || !d) return d;
        const states = allStates(s);
        let atkMul = 1, bowMul = 1, magMul = 1, defMul = 1;
        let critAdd = 0, moveMul = 1, stamRegMul = 1, herbAdd = 0;
        let goldAdd = 0, trapMul = 1, senseAdd = 0, comboMul = 1, spMul = 1;
        let hpAdd = 0, mpAdd = 0, expAdd = 0, critDmgAdd = 0;
        let activeN = 0;

        // 1) 카시안 ↔ 레아 (화해의 선봉)
        if (states.cassian_lea === 'resonance') {
          atkMul *= 1.08; bowMul *= 1.08; magMul *= 1.08; defMul *= 0.92; activeN++;
        } else if (states.cassian_lea === 'trust') {
          atkMul *= 1.05; bowMul *= 1.05; magMul *= 1.05; defMul *= 0.95; activeN++;
        }
        // 2) 에벨린 ↔ 볼칸 (전설의 담금질 — 화염은 dmgMod, 강화비는 forgeDiscount)
        if (states.evelyn_volkan === 'resonance' || states.evelyn_volkan === 'trust') activeN++;
        // 3) 비올라 ↔ 루체 (항해와 별자리)
        if (states.viola_luce === 'resonance') {
          senseAdd += 40; comboMul *= 1.15; activeN++;
        } else if (states.viola_luce === 'trust') {
          senseAdd += 24; comboMul *= 1.10; activeN++;
        }
        // 4) 녹턴 ↔ 리라 (그림자 교향곡)
        if (states.nocturne_lyra === 'resonance') {
          critAdd += 0.07; if (nightOrDungeon()) moveMul *= 1.10; activeN++;
        } else if (states.nocturne_lyra === 'trust') {
          critAdd += 0.04; if (nightOrDungeon()) moveMul *= 1.06; activeN++;
        }
        // 5) 토리아 ↔ 노아 (꺾이지 않는 내일)
        if (states.toria_noah === 'resonance') {
          stamRegMul *= 1.20; herbAdd += 0.15; activeN++;
        } else if (states.toria_noah === 'trust') {
          stamRegMul *= 1.12; herbAdd += 0.10; activeN++;
        }
        // 6) 미드나잇 ↔ 볼트 (암시장 시제품)
        if (states.midnight_bolt === 'resonance') {
          goldAdd += 0.20; activeN++;
        } else if (states.midnight_bolt === 'trust') {
          goldAdd += 0.12; activeN++;
        }
        // 7) 루미에 ↔ 카시안 (설원의 기도)
        if (states.lumie_cassian === 'resonance') {
          trapMul *= 0.80; defMul *= 0.94; activeN++;
        } else if (states.lumie_cassian === 'trust') {
          trapMul *= 0.88; defMul *= 0.96; activeN++;
        }
        // 8) 세린 ↔ 카이론 (비극과 진실)
        if (states.serin_kairon === 'resonance') {
          spMul *= 1.10; activeN++;
        } else if (states.serin_kairon === 'trust') {
          activeN++;
        }
        // 9) 에벨린 ↔ 세린 (오래된 수호의 약속)
        if (states.evelyn_serin === 'resonance') {
          hpAdd += 8; herbAdd += 0.15; activeN++;
        } else if (states.evelyn_serin === 'trust') {
          hpAdd += 4; herbAdd += 0.08; activeN++;
        }
        // 10) 토리아 ↔ 리라 (바람과 현의 여행길)
        if (states.toria_lyra === 'resonance') {
          moveMul *= 1.09; expAdd += 0.12; activeN++;
        } else if (states.toria_lyra === 'trust') {
          moveMul *= 1.05; expAdd += 0.06; activeN++;
        }
        // 11) 볼칸 ↔ 볼트 (불꽃과 톱니의 공명)
        if (states.volkan_bolt === 'resonance') {
          critDmgAdd += 0.18; defMul *= 0.94; activeN++;
        } else if (states.volkan_bolt === 'trust') {
          critDmgAdd += 0.10; defMul *= 0.97; activeN++;
        }
        // 12) 루체 ↔ 노아 (수평선의 내일)
        if (states.luce_noah === 'resonance') {
          mpAdd += 24; stamRegMul *= 1.14; activeN++;
        } else if (states.luce_noah === 'trust') {
          mpAdd += 12; stamRegMul *= 1.08; activeN++;
        }

        if (hpAdd) d.hpMax = (d.hpMax || 12) + hpAdd;
        if (mpAdd) d.mpMax = (d.mpMax || 0) + mpAdd;
        if (expAdd) d.expMul = (d.expMul || 1) + expAdd;
        if (critDmgAdd) d.critDmg = (d.critDmg || 1.5) + critDmgAdd;

        if (atkMul !== 1) d.atk = Math.round((d.atk || 0) * atkMul * 10) / 10;
        if (bowMul !== 1) d.bowAtk = Math.round((d.bowAtk || 0) * bowMul * 10) / 10;
        if (magMul !== 1) d.magMul = Math.round((d.magMul || 1) * magMul * 100) / 100;
        if (defMul !== 1) d.def = Math.max(0.20, Math.round((d.def || 1) * defMul * 1000) / 1000);
        if (critAdd) d.crit = Math.min(0.90, (d.crit || 0) + critAdd);
        if (moveMul !== 1) d.moveSpdMul = (d.moveSpdMul || 1) * moveMul;
        if (stamRegMul !== 1) d.stamRegen = (d.stamRegen || 1) * stamRegMul;
        if (herbAdd) d.herb = (d.herb || 1) + herbAdd;
        if (goldAdd) d.goldMul = (d.goldMul || 1) + goldAdd;
        if (trapMul !== 1) d.trapDef = Math.max(0.25, (d.trapDef || 1) * trapMul);
        if (senseAdd) d.senseBonus = (d.senseBonus || 0) + senseAdd;
        if (comboMul !== 1) d.comboMul = (d.comboMul || 1) * comboMul;
        if (spMul !== 1) d.specialMul = (d.specialMul || 1) * spMul;
        d.relWebActive = activeN;
        return d;
      };
      wrappedDerive._relWeb = true;
      G.st.derive = wrappedDerive;
    }

    // 2) G.combat.dmgMod 확장 (에벨린 ↔ 볼칸 화염 피해)
    if (C && (!C.dmgMod || !C.dmgMod._relWeb)) {
      const prevDmgMod = C.dmgMod;
      const wrappedDmgMod = function (e, info, amt) {
        let mult = prevDmgMod ? prevDmgMod.apply(this, arguments) : 1;
        if (mult === 0) return 0;
        if (mult == null) mult = 1;
        if (info && info.el === 'fire') {
          const st = stateOf(S(), 'evelyn_volkan');
          if (st === 'resonance') mult *= 1.15;
          else if (st === 'trust') mult *= 1.10;
        }
        return mult;
      };
      wrappedDmgMod._relWeb = true;
      C.dmgMod = wrappedDmgMod;
    }

    // 3) G.story.shopDisc 확장 (카시안 ↔ 레아 이중 우대 · 대장간 인자 지원)
    if (ST && (!ST.shopDisc || !ST.shopDisc._relWeb)) {
      const prevShopDisc = ST.shopDisc;
      const wrappedShopDisc = function (s, shopId) {
        let disc = prevShopDisc ? prevShopDisc.apply(this, arguments) : 1;
        if (typeof disc !== 'number' || !Number.isFinite(disc)) disc = 1;
        s = s || S();
        if (!s) return disc;
        const cl = stateOf(s, 'cassian_lea');
        if (cl === 'resonance') disc = Math.max(0.75, disc * 0.88);
        else if (cl === 'trust') disc = Math.max(0.78, disc * 0.92);
        if (shopId === 'forge') {
          const fd = forgeDiscount(s);
          disc = Math.min(disc, fd);
        }
        return Math.round(disc * 1000) / 1000;
      };
      wrappedShopDisc._relWeb = true;
      ST.shopDisc = wrappedShopDisc;
    }

    // 4) 엔딩 후일담 연동 (moreFates — 비파괴 추가)
    if (ST && !ST._relWebFatesAdded) {
      ST._relWebFatesAdded = true;
      ST.moreFates = ST.moreFates || [];
      ST.moreFates.push((endingId, add) => {
        const s = S();
        const ev = endingVars(s);
        if (ev.serinKaironSecret) {
          add('serin', '[y]숨겨진 연대기 · 재회의 여명[/] — 세린은 수정 밖 첫 아침에 카이론이 건넨 찻잔을 조용히 받아 들었다. 천 년을 건너온 침묵이 그제야 긴 숨을 내쉬었다.');
          add('kairon', '천 년 동안 세월을 세기만 하던 패자는 이제 새벽마다 두 개의 이름을 부르며 하루를 시작한다. 봉납 문서 맨 뒷장은 비워 두었다.');
        } else if (ev.serinKaironTrust) {
          add('serin', '오래된 서한 한 통이 세린과 카이론 사이의 얼어붙은 세월에 가느다란 금을 냈다. 못다 한 이야기는 아직 길다.');
        }
        if (stateOf(s, 'cassian_lea') === 'resonance') {
          add('cassian', '카시안과 레아는 기사단과 새벽단의 경계를 허물고 「여명 수호대」를 세웠다. 서로의 검을 믿는 새로운 시대가 열렸다.');
        }
        if (stateOf(s, 'evelyn_volkan') === 'resonance') {
          add('volkan', '에벨린의 약초 차가 식지 않는 대장간. 볼칸은 벼려 낸 검자루마다 초록 잎사귀 문양을 작게 새긴다.');
        }
        if (stateOf(s, 'viola_luce') === 'resonance') {
          add('viola', '비올라의 성도와 루체의 해도가 합쳐져 대륙 최초의 밤하늘 항해 지도가 펴내졌다.');
        }
        if (stateOf(s, 'evelyn_serin') === 'resonance') {
          add('evelyn', '에벨린과 세린은 그린 마을 툇마루에 나란히 앉아 오랜 세월 미뤄 두었던 쑥차를 함께 마셨다.');
        }
        if (stateOf(s, 'toria_lyra') === 'resonance') {
          add('lyra', '토리아의 빠른 발걸음과 리라의 은현은 대륙을 돌며 새 시대의 가장 경쾌한 여행 노래를 퍼뜨렸다.');
        }
        if (stateOf(s, 'volkan_bolt') === 'resonance') {
          add('bolt', '볼칸의 불꽃과 볼트의 톱니가 합쳐진 공방에선 누구도 다치지 않게 하는 여명의 기구가 끊임없이 태어났다.');
        }
        if (stateOf(s, 'luce_noah') === 'resonance') {
          add('noah', '건강을 되찾은 노아는 루체가 띄운 첫 배의 갑판에 서서, 그림으로만 그리던 수평선을 두 눈으로 마주했다.');
        }
        void endingId;
      });
    }
  }
  installHooks();

  /* ───────── 8종 교차 인연 중재·소식 전달·선물 NPC 자동 등록 ───────── */
  function registerNpc(spec) {
    if (!ST.person) return;
    const cond = () => true;
    const personSpec = {
      id: spec.id,
      name: spec.name,
      folk: spec.folk || 'merchant',
      x: spec.x || 100,
      y: spec.y || 100,
      look: spec.look || null,
      when: cond,
      if: cond,
      talk: spec.talk,
    };
    ST.person('world', personSpec);
    if (G.dungeonOverhaul && G.dungeonOverhaul.regWorldPlacement) {
      G.dungeonOverhaul.regWorldPlacement(spec.id, spec.region, spec.offX, spec.offY);
    }
  }

  function buildMediationNpcs() {
    // 1) 카시안 ↔ 레아 (레드 외곽)
    registerNpc({
      id: 'rel_npc_cassian_lea', name: '교차 전령 하르트', folk: 'knight', region: 'red', offX: 13, offY: -1, x: 64, y: 210,
      look: { hair: 'short', hc: '#3a3444', eye: '#c87050', top: 'coat', tc: '#3e3a54', trim: '#f0cc6e', bottom: 'pants', bc: '#221f2e', acc: ['scarf'], scarfC: '#ff8a5a' },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'cassian_lea')) {
          await c.say('rel_npc_cassian_lea', '두 사람 사이를 오가던 서신 봉인이 이제는 같은 색 인장으로 찍혀 오네. 덕분에 내 발걸음도 한결 가볍다네.', { face: 'smile' });
          return;
        }
        await c.say('rel_npc_cassian_lea', '카시안 경의 보고서와 레아 단장의 통고문이 둘 다 내 가방에 들어 있소. 서로를 의심하면서도 결국 같은 걱정을 적고 있더군.', { face: 'sad' });
        const k = await c.choice('봉인된 두 서신을 어떻게 전할까?', [
          { t: '두 서신의 진심이 맞닿는 문장을 나란히 묶어 전달한다', sub: '「화해의 선봉」 신뢰 해금 · 카시안·레아 인연 +1' },
          { t: '양쪽 말투가 거칠어지지 않게 조심스레 다듬어 전한다', check: { stat: 'int', req: 5 }, sub: '성공: 신뢰 해금 + 골드 240 보답' },
          { t: '지금은 건네지 않고 물러선다', sub: '나중에 다시 중재할 수 있다' },
        ], { who: 'rel_npc_cassian_lea' });
        if (k === 2) return;
        c.flag('rel_evt:cassian_lea'); c.bond('cassian', 1); c.bond('lea', 1); c.sfx('good');
        if (k === 1 && c.statCheck && c.statCheck('int', 5)) {
          c.gold(240);
          toast('교차 인연 [화해의 선봉] 신뢰 달성! 골드 +240', 'gold');
        } else {
          toast('교차 인연 [화해의 선봉] 신뢰 달성! (상점 우대·공방 시너지)', 'gold');
        }
        await c.say('rel_npc_cassian_lea', '좋소, 이 편지를 읽고 나면 두 검객도 서로의 어깨를 비로소 마주 볼 수 있을 걸세.', { face: 'happy' });
      },
    });

    // 2) 에벨린 ↔ 볼칸 (그린 외곽)
    registerNpc({
      id: 'rel_npc_evelyn_volkan', name: '약차 심부름꾼 페르', folk: 'farmer', region: 'green', offX: -13, offY: 0, x: 74, y: 182,
      look: { hair: 'messy', hc: '#6a4628', eye: '#5a8a4a', top: 'vest', tc: '#5a7a4a', trim: '#ffd87a', bottom: 'pants', bc: '#3a3026', acc: ['scarf'], scarfC: '#ff9a5a' },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'evelyn_volkan')) {
          await c.say('rel_npc_evelyn_volkan', '볼칸 아저씨가 요즘 화덕 옆에 쑥차 주전자를 아예 올려 두고 계시더라고! 숫돌도 매끈하게 갈아 보내셨어.', { face: 'happy' });
          return;
        }
        await c.say('rel_npc_evelyn_volkan', '에벨린 할머니가 달인 약차랑 볼칸 아저씨가 다듬어 둔 붉은 숫돌, 둘 다 「네가 가져가라」면서도 직접 주지는 못하시더라고.', { face: 'smile' });
        const k = await c.choice('할머니의 약차와 볼칸의 숫돌을 대신 전해 줄까?', [
          { t: '따뜻한 쑥차와 새 숫돌을 서로의 안부와 함께 건넨다', sub: '「전설의 담금질」 신뢰 해금 · 에벨린·볼칸 인연 +1' },
          { t: '화덕 열기를 식히기 좋은 박하 잎을 덧붙여 전한다', sub: '신뢰 해금 · 화염 연마유 +1' },
          { t: '다음에 들르기로 한다', sub: '보류한다' },
        ], { who: 'rel_npc_evelyn_volkan' });
        if (k === 2) return;
        c.flag('rel_evt:evelyn_volkan'); c.bond('evelyn', 1); c.bond('volkan', 1); c.sfx('good');
        if (k === 1) giveSafe(c, 'tc_oil_fire', 1);
        toast('교차 인연 [전설의 담금질] 신뢰 달성! (대장간 할인·화염 피해↑)', 'gold');
        await c.say('rel_npc_evelyn_volkan', '헤헤, 둘 다 말은 안 해도 분명 활짝 웃으실 거야. 얼른 다녀올게!', { face: 'happy' });
      },
    });

    // 3) 비올라 ↔ 루체 (블루 외곽)
    registerNpc({
      id: 'rel_npc_viola_luce', name: '해도 기록원 마리나', folk: 'scholar', region: 'blue', offX: 13, offY: 0, x: 188, y: 214,
      look: { gender: 'girl', hair: 'bob', hc: '#3a4a7a', eye: '#7ac8ff', top: 'coat', tc: '#324872', trim: '#e0c0ff', bottom: 'skirt', bc: '#1e2844', glasses: true, acc: ['book'] },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'viola_luce')) {
          await c.say('rel_npc_viola_luce', '비올라의 성도와 루체의 해도를 겹쳐 보니 여태 아무도 몰랐던 암초 항로가 떠올랐어요. 둘 다 신이 났더군요!', { face: 'happy' });
          return;
        }
        await c.say('rel_npc_viola_luce', '비올라가 보낸 별자리 계산표와 루체의 항해 노트가 책상에 놓여 있어요. 서로 「네 방식은 부정확해」라고 적어 놨지만, 글씨 끝에 다정함이 묻어나요.', { face: 'smile' });
        const k = await c.choice('성도와 해도를 하나로 겹쳐 정리해 줄까?', [
          { t: '북극성과 등대 불빛의 방위를 정확히 맞춰 엮어 준다', sub: '「항해와 별자리」 신뢰 해금 · 비올라·루체 인연 +1' },
          { t: '서로에게 남길 여백 한 칸을 비워 두고 건넨다', sub: '신뢰 해금 · 진실의 두루마리 +1' },
          { t: '아직은 두 사람이 스스로 정리하도록 둔다', sub: '보류한다' },
        ], { who: 'rel_npc_viola_luce' });
        if (k === 2) return;
        c.flag('rel_evt:viola_luce'); c.bond('viola', 1); c.bond('luce', 1); c.sfx('good');
        if (k === 1) giveSafe(c, 'tc_scroll_reveal', 1);
        toast('교차 인연 [항해와 별자리] 신뢰 달성! (탐험 감지·원소 연계↑)', 'gold');
        await c.say('rel_npc_viola_luce', '고마워요! 이 도표라면 밤바다에서도 길을 잃을 일이 없겠네요.', { face: 'smile' });
      },
    });

    // 4) 녹턴 ↔ 리라 (블랙 외곽)
    registerNpc({
      id: 'rel_npc_nocturne_lyra', name: '야행 악공 카엘', folk: 'nightm', region: 'black', offX: 12, offY: 3, x: 98, y: 132,
      look: { hair: 'long', hc: '#241e36', eye: '#b88aff', top: 'coat', tc: '#2a2240', trim: '#c8a8ff', bottom: 'pants', bc: '#161224', acc: ['lute'] },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'nocturne_lyra')) {
          await c.say('rel_npc_nocturne_lyra', '요즘 밤성 담벼락 너머로 낮은 선율이 흐르네. 그림자가 숨을 고르는 소리 같더군.', { face: 'smile' });
          return;
        }
        await c.say('rel_npc_nocturne_lyra', '리라가 떨어뜨린 끊어진 은현을 녹턴 경이 말없이 주워 보관하고 있더군. 돌려주고 싶은데, 그림자의 입으로는 말을 꺼내기 어려운 모양이야.', { face: 'sad' });
        const k = await c.choice('은현과 묵서를 어떻게 이어 줄까?', [
          { t: '새 은현을 감아 두 사람의 이름 없는 악보와 함께 건넨다', sub: '「그림자 교향곡」 신뢰 해금 · 녹턴·리라 인연 +1' },
          { t: '밤바람에 실려 보낼 짧은 쪽지를 덧붙인다', sub: '신뢰 해금 · 연막탄 +1' },
          { t: '조용히 발길을 돌린다', sub: '보류한다' },
        ], { who: 'rel_npc_nocturne_lyra' });
        if (k === 2) return;
        c.flag('rel_evt:nocturne_lyra'); c.bond('nocturne', 1); c.bond('lyra', 1); c.sfx('good');
        if (k === 1) giveSafe(c, 'tc_smoke', 1);
        toast('교차 인연 [그림자 교향곡] 신뢰 달성! (치명타·밤/던전 이속↑)', 'gold');
        await c.say('rel_npc_nocturne_lyra', '…고맙네. 어둠 속에서도 때로는 하나의 화음이 모든 침묵을 이기지.', { face: 'smile' });
      },
    });

    // 5) 토리아 ↔ 노아 (앰버 외곽)
    registerNpc({
      id: 'rel_npc_toria_noah', name: '나무 공예가 미노', folk: 'kid', region: 'amber', offX: -8, offY: 4, x: 112, y: 184,
      look: { hair: 'spiky', hc: '#a86434', eye: '#e8a84a', top: 'tunic', tc: '#c87a38', trim: '#fff0c8', bottom: 'shorts', bc: '#5a3a22', acc: ['scarf'], scarfC: '#ffbf6a' },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'toria_noah')) {
          await c.say('rel_npc_toria_noah', '노아가 도토리 부적을 창가에 걸어 뒀대! 토리아도 그 옆에 반짝이는 단풍잎을 놓고 갔다면서 자랑했어!', { face: 'happy' });
          return;
        }
        await c.say('rel_npc_toria_noah', '토리아가 「노아한테 줄 거니까 제일 반짝이는 걸로」 하고 깎아 달란 도토리 부적이야. 날지는 못해도 마음은 벌써 그린까지 날아간 것 같아!', { face: 'smile' });
        const k = await c.choice('토리아의 도토리 부적에 어떤 소원을 담을까?', [
          { t: '「내일도 같이 웃을 수 있기를」이라 새겨 보낸다', sub: '「꺾이지 않는 내일」 신뢰 해금 · 토리아·노아 인연 +1' },
          { t: '따뜻한 회복 약초 주머니를 함께 묶어 보낸다', sub: '신뢰 해금 · 회복 물약 +1' },
          { t: '조금 더 생각해 보기로 한다', sub: '보류한다' },
        ], { who: 'rel_npc_toria_noah' });
        if (k === 2) return;
        c.flag('rel_evt:toria_noah'); c.bond('toria', 1); c.bond('noah', 1); c.sfx('good');
        if (k === 1) giveSafe(c, 'potion_r', 1);
        toast('교차 인연 [꺾이지 않는 내일] 신뢰 달성! (기력·물약 회복↑)', 'gold');
        await c.say('rel_npc_toria_noah', '좋아! 단풍바람 편에 실어서 꼭 전해 줄게. 분명 둘 다 기뻐할 거야!', { face: 'happy' });
      },
    });

    // 6) 미드나잇 ↔ 볼트 (그레이 외곽)
    registerNpc({
      id: 'rel_npc_midnight_bolt', name: '암시장 중개인 기어', folk: 'mech', region: 'gray', offX: -12, offY: 1, x: 24, y: 112,
      look: { hair: 'slick', hc: '#4a4e5c', eye: '#ffd86a', top: 'coat', tc: '#3e4250', trim: '#ffd86a', bottom: 'pants', bc: '#20222a', hat: 'goggles' },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'midnight_bolt')) {
          await c.say('rel_npc_midnight_bolt', '고양이 정보상이랑 기공의 대가가 손을 잡으니 버려지던 나사 하나까지 금화로 굴러가는군. 기가 막힌 거래야.', { face: 'smirk' });
          return;
        }
        await c.say('rel_npc_midnight_bolt', '미드나잇이 물어 온 구형 황동 태엽을 볼트 공방에 넘겨야 하는데, 둘 다 자존심이 세서 먼저 고개를 안 숙이네. 자네가 중간에서 눈짓 한 번만 맞춰 주겠나?', { face: 'normal' });
        const k = await c.choice('암시장 시제품 거래를 어떻게 조율할까?', [
          { t: '실리와 안전을 따진 깔끔한 거래 조건을 제시한다', sub: '「암시장 시제품」 신뢰 해금 · 미드나잇·볼트 인연 +1' },
          { t: '초기 선금을 얹어 신뢰의 징표를 만든다', sub: '신뢰 해금 · 골드 +180 즉시 정산' },
          { t: '수상한 거래 같아 물러난다', sub: '보류한다' },
        ], { who: 'rel_npc_midnight_bolt' });
        if (k === 2) return;
        c.flag('rel_evt:midnight_bolt'); c.bond('midnight', 1); c.bond('bolt', 1); c.sfx('good');
        if (k === 1) c.gold(180);
        toast('교차 인연 [암시장 시제품] 신뢰 달성! (골드 획득↑)', 'gold');
        await c.say('rel_npc_midnight_bolt', '흥, 역시 눈치가 빠르군! 이제 앞뒤로 짭짤한 시제품이 돌 걸세.', { face: 'smile' });
      },
    });

    // 7) 루미에 ↔ 카시안 (화이트 외곽)
    registerNpc({
      id: 'rel_npc_lumie_cassian', name: '수련 사제 엘라', folk: 'nun', region: 'white', offX: 13, offY: -1, x: 40, y: 120,
      look: { gender: 'girl', hair: 'long', hc: '#dce4f0', eye: '#7aa8e8', top: 'robe', tc: '#eef2fa', trim: '#c8d8f0', bottom: 'long', bc: '#c8d4e8', hat: 'veil', hatC: '#eef2fa' },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'lumie_cassian')) {
          await c.say('rel_npc_lumie_cassian', '성녀님께서 이제는 기사님의 안부도 기도 첫머리에 올리세요. 눈보라가 한결 부드럽게 느껴지네요.', { face: 'smile' });
          return;
        }
        await c.say('rel_npc_lumie_cassian', '루미에 성녀님께서 접어 두신 설원의 기도문이에요. 카시안 경께 전해 드리고 싶으신데, 짐이 될까 봐 망설이시더군요.', { face: 'sad' });
        const k = await c.choice('설원의 기도문을 카시안에게 전할까?', [
          { t: '「지켜야 할 사람엔 자신도 포함된다」는 말을 더해 전한다', sub: '「설원의 기도」 신뢰 해금 · 루미에·카시안 인연 +1' },
          { t: '눈길에 젖지 않도록 양피지 봉투에 정중히 담아 전한다', sub: '신뢰 해금 · 파란 물약 +1' },
          { t: '지금은 전해 주지 않는다', sub: '보류한다' },
        ], { who: 'rel_npc_lumie_cassian' });
        if (k === 2) return;
        c.flag('rel_evt:lumie_cassian'); c.bond('lumie', 1); c.bond('cassian', 1); c.sfx('good');
        if (k === 1) giveSafe(c, 'potion_b', 1);
        toast('교차 인연 [설원의 기도] 신뢰 달성! (함정 피해↓ · 방어↑)', 'gold');
        await c.say('rel_npc_lumie_cassian', '고마워요. 두 분의 진심이 닿으면 이 차가운 설원에도 분명 봄볕이 들 거예요.', { face: 'happy' });
      },
    });

    // 8) 세린 ↔ 카이론 (안개 마을 외곽)
    registerNpc({
      id: 'rel_npc_serin_kairon', name: '봉인 기록관 오린', folk: 'oldm', region: 'mist', offX: 7, offY: -4, x: 140, y: 120,
      look: { age: 'old', hair: 'short', hc: '#c8d0dc', beard: '#dce4f0', eye: '#7ad8d8', top: 'robe', tc: '#32484e', trim: '#a8f0e8', bottom: 'long', bc: '#1e2c32', glasses: true, acc: ['book'] },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'serin_kairon')) {
          const ev = endingVars(s);
          await c.say('rel_npc_serin_kairon', ev.serinKaironSecret
            ? '봉인이 마침내 온전히 풀렸구먼. 세린과 카이론의 이름이 다시 한 줄에 나란히 쓰일 날이 머지않았어.'
            : '오래된 서한의 봉인은 뜯어졌다네. 이제 진실의 조각을 ' + Math.max(0, 4 - ev.truthCount) + '개만 더 모으면 숨겨진 결말이 온전히 열릴 거야.', { face: 'smile' });
          return;
        }
        await c.say('rel_npc_serin_kairon', '안개 너머에서 오래전 봉납 문서 틈새에 끼어 있던 낡은 서한을 건졌네. 수신인엔 「세린」, 발신인엔 지워진 이름… 아니, 카이론의 필체였지.', { face: 'sad' });
        const k = await c.choice('봉인된 서한의 진실을 마주할까?', [
          { t: '조심스럽게 봉인을 풀어 두 사람의 사연을 기억해 둔다', sub: '「비극과 진실」 신뢰 해금 · 진실 조건 충족 시 숨겨진 에필로그' },
          { t: '서한의 찢어진 모서리를 맞춰 숨은 문장을 확인한다', sub: '신뢰 해금 · 세린·카이론 인연 +1 · 만능 영약 힌트' },
          { t: '아직 열 때가 아니라며 덮어 둔다', sub: '보류한다' },
        ], { who: 'rel_npc_serin_kairon' });
        if (k === 2) return;
        c.flag('rel_evt:serin_kairon'); c.bond('serin', 1); c.bond('kairon', 1); c.sfx('discover');
        toast('교차 인연 [비극과 진실] 신뢰 달성! (숨겨진 에필로그 단서 해금)', 'gold');
        await c.say('rel_npc_serin_kairon', '그 문장들엔 계산도, 위계도 없었네. 그저 돌아오라는 서툰 한마디뿐이었지.', { face: 'cry' });
      },
    });

    // 9) 에벨린 ↔ 세린 (무지개 외곽)
    registerNpc({
      id: 'rel_npc_evelyn_serin', name: '약초 기록수 미렌', folk: 'scholar', region: 'rainbow', offX: -12, offY: 3, x: 184, y: 52,
      look: { gender: 'girl', hair: 'long', hc: '#4a7a5a', eye: '#9ae0a8', top: 'robe', tc: '#345848', trim: '#ffe49e', bottom: 'long', bc: '#20382e', acc: ['book'] },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'evelyn_serin')) {
          await c.say('rel_npc_evelyn_serin', '옛 약초 서적 사이에 끼워 둔 약속의 쪽지가 마침내 제 주인에게 닿았어요. 두 분 다 안심이 되셨을 거예요.', { face: 'happy' });
          return;
        }
        await c.say('rel_npc_evelyn_serin', '무지개 서고에서 에벨린 할머니의 젊을 적 처방전과 세린 님이 남긴 꽃잎 책갈피를 찾았어요. 둘을 다시 이어 줄 수 있을까요?', { face: 'smile' });
        const k = await c.choice('오래된 수호의 약속을 전해 줄까?', [
          { t: '따뜻한 쑥차의 향기를 담은 쪽지를 세린 쪽으로 보낸다', sub: '「오래된 수호의 약속」 신뢰 해금 · 에벨린·세린 인연 +1' },
          { t: '마른 약초와 꽃잎을 나란히 말려 함께 보관한다', sub: '신뢰 해금 · 회복 물약 +1' },
          { t: '다음에 다시 들르겠다', sub: '보류한다' },
        ], { who: 'rel_npc_evelyn_serin' });
        if (k === 2) return;
        c.flag('rel_evt:evelyn_serin'); c.bond('evelyn', 1); c.bond('serin', 1); c.sfx('good');
        if (k === 1) giveSafe(c, 'potion_r', 1);
        toast('교차 인연 [오래된 수호의 약속] 신뢰 달성! (최대 HP·회복↑)', 'gold');
        await c.say('rel_npc_evelyn_serin', '분명 세월을 건너 그 온기가 닿을 거예요.', { face: 'smile' });
      },
    });

    // 10) 토리아 ↔ 리라 (퍼플 외곽)
    registerNpc({
      id: 'rel_npc_toria_lyra', name: '떠돌이 악보상 루빈', folk: 'merchant', region: 'purple', offX: -11, offY: -3, x: 162, y: 120,
      look: { hair: 'bob', hc: '#7a4a8a', eye: '#e0a8ff', top: 'vest', tc: '#5a3a72', trim: '#f0cc6e', bottom: 'pants', bc: '#2a1e38', acc: ['lute'] },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'toria_lyra')) {
          await c.say('rel_npc_toria_lyra', '다람쥐 장단에 맞춰 편곡한 여행 노래가 학원 주변에서도 인기랍니다!', { face: 'happy' });
          return;
        }
        await c.say('rel_npc_toria_lyra', '리라 씨가 토리아를 보며 쓴 신나는 행진곡 초안인데, 끝부분 박자를 아직 못 맞췄다더군요.', { face: 'smile' });
        const k = await c.choice('바람과 현의 여행길 악보를 어떻게 다듬을까?', [
          { t: '경쾌한 도토리 두드리는 리듬을 덧붙여 완성한다', sub: '「바람과 현의 여행길」 신뢰 해금 · 토리아·리라 인연 +1' },
          { t: '바람 소리가 스며들도록 쉼표를 넉넉히 열어 둔다', sub: '신뢰 해금 · 신속의 비약 +1' },
          { t: '지금은 그냥 둔다', sub: '보류한다' },
        ], { who: 'rel_npc_toria_lyra' });
        if (k === 2) return;
        c.flag('rel_evt:toria_lyra'); c.bond('toria', 1); c.bond('lyra', 1); c.sfx('good');
        if (k === 1) giveSafe(c, 'tc_haste', 1);
        toast('교차 인연 [바람과 현의 여행길] 신뢰 달성! (이속·경험치↑)', 'gold');
        await c.say('rel_npc_toria_lyra', '어우, 정말 생동감이 넘치네요! 둘 다 들으면 펄쩍 뛸 걸요!', { face: 'happy' });
      },
    });

    // 11) 볼칸 ↔ 볼트 (옐로 외곽)
    registerNpc({
      id: 'rel_npc_volkan_bolt', name: '합금 견습공 브람', folk: 'mech', region: 'yellow', offX: 11, offY: 3, x: 180, y: 170,
      look: { hair: 'spiky', hc: '#7a5230', eye: '#ffd068', top: 'vest', tc: '#6e4a2a', trim: '#ffd068', bottom: 'pants', bc: '#322418', hat: 'goggles' },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'volkan_bolt')) {
          await c.say('rel_npc_volkan_bolt', '두 스승님이 편지 끝에 설계도를 붙여 보내기 시작했어요! 합금 강도가 어마어마해졌죠!', { face: 'happy' });
          return;
        }
        await c.say('rel_npc_volkan_bolt', '볼칸 스승님의 화덕 온도 일지랑 볼트 공의 정밀 노즐 도면이 둘 다 제 손에 있어요. 둘 다 고집을 꺾기만 하면 걸작이 나올 텐데요.', { face: 'sad' });
        const k = await c.choice('불꽃과 톱니의 합작품을 어떻게 중재할까?', [
          { t: '불꽃의 경험과 정밀한 수치 양쪽의 장점을 적어 전달한다', sub: '「불꽃과 톱니의 공명」 신뢰 해금 · 볼칸·볼트 인연 +1' },
          { t: '시제품 테스트 비용을 보태며 공동 실험을 제안한다', sub: '신뢰 해금 · 골드 +160 보답' },
          { t: '나중에 다시 와 보자', sub: '보류한다' },
        ], { who: 'rel_npc_volkan_bolt' });
        if (k === 2) return;
        c.flag('rel_evt:volkan_bolt'); c.bond('volkan', 1); c.bond('bolt', 1); c.sfx('good');
        if (k === 1) c.gold(160);
        toast('교차 인연 [불꽃과 톱니의 공명] 신뢰 달성! (치명 피해·방어↑)', 'gold');
        await c.say('rel_npc_volkan_bolt', '좋았어! 이 조합이면 대륙 제일의 대장간 공방이 탄생할 거예요!', { face: 'happy' });
      },
    });

    // 12) 루체 ↔ 노아 (핑크 외곽)
    registerNpc({
      id: 'rel_npc_luce_noah', name: '조개껍데기 우체부 포리', folk: 'kid', region: 'pink', offX: -10, offY: 3, x: 140, y: 200,
      look: { hair: 'bob', hc: '#e890a8', eye: '#6ab8ff', top: 'tunic', tc: '#f0a8c0', trim: '#fff4d8', bottom: 'shorts', bc: '#5a3a50', acc: ['scarf'], scarfC: '#8ad8ff' },
      talk: async (c) => {
        const s = S();
        if (evtDone(s, 'luce_noah')) {
          await c.say('rel_npc_luce_noah', '조개껍데기랑 등대 그림이 오고 갈 때마다 우편 가방이 반짝반짝해지는 기분이야!', { face: 'happy' });
          return;
        }
        await c.say('rel_npc_luce_noah', '루체 누나가 보낸 푸른 소라랑 노아가 그린 등대 그림을 서로 전해 주려는데, 파랑새보다 내가 더 빨리 갔다 올게!', { face: 'smile' });
        const k = await c.choice('수평선의 편지 꾸러미에 무엇을 보탤까?', [
          { t: '「건강해지면 함께 바다를 보자」는 약속을 적어 보낸다', sub: '「수평선의 내일」 신뢰 해금 · 루체·노아 인연 +1' },
          { t: '맑은 파란 물약을 조심스레 챙겨 묶는다', sub: '신뢰 해금 · 파란 물약 +1' },
          { t: '아직은 지켜보기만 하자', sub: '보류한다' },
        ], { who: 'rel_npc_luce_noah' });
        if (k === 2) return;
        c.flag('rel_evt:luce_noah'); c.bond('luce', 1); c.bond('noah', 1); c.sfx('good');
        if (k === 1) giveSafe(c, 'potion_b', 1);
        toast('교차 인연 [수평선의 내일] 신뢰 달성! (최대 MP·기력 회복↑)', 'gold');
        await c.say('rel_npc_luce_noah', '다녀올게! 분명 두 사람 다 하늘만큼 기뻐할 거야!', { face: 'happy' });
      },
    });
  }
  buildMediationNpcs();

  /* ───────── 초상세 인터랙티브 관계도 UI (renderTab) ───────── */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const CX = 410, CY = 256, RX = 314, RY = 190;
  let selectedNodeId = 'hero';
  let selectedPairId = null;
  let activeFilter = 'all';

  const FILTERS = [
    { id: 'all',       label: '전체' },
    { id: 'companion', label: '동료 인연' },
    { id: 'faction',   label: '세력·사천왕' },
    { id: 'active',    label: '활성 시너지' },
    { id: 'conflict',  label: '갈등·미해결' },
  ];

  function injectStyle() {
    if (typeof document === 'undefined' || !document.head || document.getElementById('relweb-style-p5')) return;
    const old = document.getElementById('relweb-style');
    if (old && old.remove) old.remove();
    const st = document.createElement('style');
    st.id = 'relweb-style-p5';
    st.textContent = [
      '.rw-root{display:flex;flex-direction:column;gap:12px;color:#f4ecdc;}',
      '.rw-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:11px 15px;border-radius:12px;background:linear-gradient(135deg,rgba(28,21,46,0.94),rgba(12,9,22,0.96));box-shadow:inset 0 0 0 1px rgba(240,204,110,0.32);}',
      '.rw-head-title b{display:block;font-size:15.5px;color:#f5d57c;letter-spacing:0.06em;font-weight:normal;}',
      '.rw-head-title small{display:block;font-size:11.5px;color:#b2a7c8;margin-top:2px;}',
      '.rw-stats{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}',
      '.rw-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:11px;background:rgba(0,0,0,0.38);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.24);color:#ece2cf;white-space:nowrap;}',
      '.rw-dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none;}',
      '.rw-filters{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}',
      '.rw-fbtn{border:0;cursor:pointer;padding:6px 12px;border-radius:999px;font-family:inherit;font-size:12px;color:#c9bfd8;background:rgba(255,255,255,0.04);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.2);transition:all .14s ease;}',
      '.rw-fbtn:hover{color:#fff4d8;background:rgba(240,204,110,0.1);}',
      '.rw-fbtn.on{color:#161006;background:linear-gradient(180deg,#fff0b8,#f0cc6e);box-shadow:0 0 12px rgba(240,204,110,0.38);}',
      '.rw-graph-wrap{position:relative;border-radius:14px;overflow:hidden;padding:8px;background:radial-gradient(ellipse at 50% 48%,#20173a 0%,#0d0919 64%,#06040c 100%);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.36),0 12px 30px rgba(0,0,0,0.54);}',
      '.rw-svg{display:block;width:100%;height:auto;max-height:510px;user-select:none;}',
      '.rw-node,.rw-edge-hit{cursor:pointer;outline:none;}',
      '.rw-node:focus-visible .rw-ring-sel{opacity:1!important;}',
      '.rw-node:hover .rw-node-halo{opacity:0.95;}',
      '.rw-edge-res{animation:rwPulse 2.6s ease-in-out infinite;}',
      '@keyframes rwPulse{0%,100%{stroke-opacity:0.86;}50%{stroke-opacity:1;filter:drop-shadow(0 0 5px #6fd8ff);}}',
      '.rw-detail{border-radius:13px;padding:15px 17px;background:linear-gradient(180deg,rgba(26,19,44,0.96),rgba(13,10,24,0.98));box-shadow:inset 0 0 0 1px rgba(240,204,110,0.34),0 8px 22px rgba(0,0,0,0.4);display:flex;flex-direction:column;gap:12px;}',
      '.rw-det-top{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap;}',
      '.rw-det-face{flex:none;width:100px;height:100px;border-radius:14px;background:radial-gradient(circle at 50% 35%,rgba(80,66,110,0.36),rgba(6,4,12,0.88));box-shadow:inset 0 0 0 1.8px rgba(240,204,110,0.48),0 6px 14px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;overflow:hidden;}',
      '.rw-det-face canvas{width:96px;height:96px;image-rendering:pixelated;display:block;}',
      '.rw-det-meta{flex:1;min-width:220px;display:flex;flex-direction:column;gap:5px;}',
      '.rw-det-name{font-size:16.5px;color:#fff4d8;display:flex;align-items:center;flex-wrap:wrap;gap:7px;}',
      '.rw-det-sub{font-size:12.5px;color:#c2b8d6;line-height:1.52;}',
      '.rw-det-tags{display:flex;flex-wrap:wrap;gap:5px;font-size:11px;color:#d6c9ea;}',
      '.rw-det-tag{padding:2px 8px;border-radius:6px;background:rgba(255,255,255,0.05);box-shadow:inset 0 0 0 1px rgba(255,255,255,0.12);}',
      '.rw-det-boon{font-size:12px;color:#f2d27a;line-height:1.5;}',
      '.rw-quote-box{padding:9px 12px;border-radius:10px;background:rgba(240,204,110,0.06);border-left:3px solid #f0cc6e;font-size:12.5px;color:#fff4e0;line-height:1.55;}',
      '.rw-quote-box small{display:block;font-size:10.5px;color:#d6b974;margin-bottom:2px;}',
      '.rw-pbar{position:relative;height:7px;border-radius:5px;background:rgba(0,0,0,0.55);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.22);overflow:hidden;margin-top:4px;}',
      '.rw-pbar i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;transition:width .2s ease;}',
      '.rw-det-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;}',
      '.rw-subbox{padding:10px 12px;border-radius:10px;background:rgba(0,0,0,0.3);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.18);font-size:12px;line-height:1.55;display:flex;flex-direction:column;gap:6px;}',
      '.rw-subbox h5{margin:0;font-size:11.5px;font-weight:normal;letter-spacing:0.06em;color:#e0c376;}',
      '.rw-pair-row{padding:8px 9px;border-radius:9px;background:rgba(255,255,255,0.03);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.14);display:flex;flex-direction:column;gap:4px;}',
      '.rw-pair-row-h{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;}',
      '.rw-badge-btn{border:0;cursor:pointer;padding:3px 9px;border-radius:999px;font-size:11px;color:#f4ecdc;font-family:inherit;display:inline-flex;align-items:center;gap:5px;transition:transform .12s ease,filter .12s ease;}',
      '.rw-badge-btn:hover{transform:translateY(-1px);filter:brightness(1.12);}',
      '.rw-focus-duo{display:grid;grid-template-columns:100px 1fr 100px;gap:14px;align-items:center;}',
      '.rw-focus-mid{text-align:center;display:flex;flex-direction:column;gap:5px;align-items:center;}',
      '.rw-focus-mid b{font-weight:normal;font-size:16px;color:#fff4d8;}',
      '.rw-legend{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;font-size:11px;color:#c2b8d4;padding-top:4px;}',
      '.rw-scene-chip{padding:5px 8px;border-radius:8px;background:rgba(255,255,255,0.03);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.18);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;}',
      '.rw-scene-chip.done{background:rgba(111,216,255,0.08);box-shadow:inset 0 0 0 1px rgba(111,216,255,0.42);}',
      '.rw-pairs-title{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#f0cc6e;letter-spacing:0.06em;margin-top:4px;}',
      '.rw-pairs-title::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(240,204,110,0.4),transparent);}',
      '.rw-pairs{display:grid;grid-template-columns:repeat(auto-fit,minmax(275px,1fr));gap:9px;}',
      '.rw-pcard{padding:11px 13px;border-radius:11px;background:linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.012));box-shadow:inset 0 0 0 1px rgba(240,204,110,0.22);cursor:pointer;transition:transform .12s ease,box-shadow .12s ease;display:flex;flex-direction:column;gap:5px;}',
      '.rw-pcard:hover{transform:translateY(-1px);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.52),0 6px 16px rgba(0,0,0,0.36);}',
      '.rw-pcard.active{box-shadow:inset 0 0 0 1.6px rgba(111,216,255,0.72),0 0 16px rgba(111,216,255,0.18);}',
      '.rw-pcard-h{display:flex;align-items:center;justify-content:space-between;gap:8px;}',
      '.rw-pcard-h b{font-weight:normal;font-size:13.5px;color:#fff6e2;}',
      '.rw-pcard-names{font-size:11.5px;color:#c8bedc;}',
      '.rw-pcard-q{font-size:11.5px;color:#efe5d0;background:rgba(0,0,0,0.22);padding:4px 7px;border-radius:6px;line-height:1.45;}',
      '.rw-pcard-eff{font-size:11.5px;line-height:1.45;}',
      '.rw-pcard-hint{font-size:11px;color:#d6b974;line-height:1.4;}',
      '@media (max-width:640px){.rw-pairs{grid-template-columns:1fr;}.rw-focus-duo{grid-template-columns:72px 1fr 72px;gap:8px;}.rw-det-face{width:72px;height:72px;}.rw-det-face canvas{width:68px;height:68px;}}',
    ].join('');
    document.head.appendChild(st);
  }

  function svgEl(tag, attrs, text) {
    const doc = globalThis.document;
    const el = doc && doc.createElementNS ? doc.createElementNS(SVG_NS, tag) : doc.createElement(tag);
    if (attrs && el.setAttribute) {
      for (const k in attrs) {
        if (attrs[k] != null) el.setAttribute(k, String(attrs[k]));
      }
    }
    if (text != null) el.textContent = String(text);
    return el;
  }
  function nodePos(n) {
    const rad = (n.angle * Math.PI) / 180;
    return { x: Math.round(CX + Math.cos(rad) * RX), y: Math.round(CY + Math.sin(rad) * RY) };
  }
  function curveGeom(p1, p2, curve) {
    const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len, ny = dx / len;
    const off = Math.min(86, len * Math.abs(curve || 0.22)) * ((curve || 0.22) >= 0 ? 1 : -1);
    const cx = Math.round(mx + nx * off);
    const cy = Math.round(my + ny * off);
    // 이차 베지어 곡선의 t=0.5 중점 (라벨 알약 위치)
    const lx = Math.round(0.25 * p1.x + 0.5 * cx + 0.25 * p2.x);
    const ly = Math.round(0.25 * p1.y + 0.5 * cy + 0.25 * p2.y);
    return { d: 'M ' + p1.x + ' ' + p1.y + ' Q ' + cx + ' ' + cy + ' ' + p2.x + ' ' + p2.y, lx, ly };
  }
  function portraitDataUrl(id, size) {
    try {
      if (!G.portraits || !G.portraits.draw || typeof document === 'undefined') return null;
      const cv = document.createElement('canvas');
      cv.width = size || 96; cv.height = size || 96;
      G.portraits.draw(cv, id === 'hero' ? 'hero' : aliasId(id), 'normal');
      return cv.toDataURL ? cv.toDataURL() : null;
    } catch (_) {
      return null;
    }
  }
  function drawPortraitInto(holder, id, fallbackText, col, expr) {
    holder.innerHTML = '';
    try {
      if (G.portraits && G.portraits.draw && typeof document !== 'undefined') {
        const cv = document.createElement('canvas');
        cv.width = 96; cv.height = 96;
        G.portraits.draw(cv, id === 'hero' ? 'hero' : aliasId(id), expr || 'normal');
        holder.appendChild(cv);
        return;
      }
    } catch (_) { /* 폴백 */ }
    const sp = document.createElement('span');
    sp.style.cssText = 'font-size:28px;color:' + (col || '#f0cc6e') + ';';
    sp.textContent = fallbackText || '◆';
    holder.appendChild(sp);
  }
  function exprForBond(bv) {
    return bv >= 4 ? 'happy' : bv >= 2 ? 'smile' : 'normal';
  }
  function heroQuoteFor(id, bv) {
    const cm = CHAR_META[aliasId(id)];
    if (!cm || !cm.heroQuotes) return '';
    return bv >= 4 ? cm.heroQuotes.high : bv >= 2 ? cm.heroQuotes.mid : cm.heroQuotes.low;
  }
  function scenesForChar(id, s) {
    if (!G.ensembleScenes || typeof G.ensembleScenes.scenesFor !== 'function') return [];
    try { return G.ensembleScenes.scenesFor(aliasId(id), s) || []; } catch (_) { return []; }
  }
  function allScenesCount(s) {
    const list = (G.ensembleScenes && G.ensembleScenes.SCENES) || [];
    const fl = (s && s.flags) || {};
    const done = list.filter((sc) => !!fl['scene:' + sc.id]).length;
    return { done, total: list.length };
  }
  function pairMatchesFilter(pair, state, filterId) {
    if (filterId === 'all') return true;
    if (filterId === 'active') return state === 'trust' || state === 'resonance';
    if (filterId === 'conflict') return state === 'tension' || state === 'wary';
    const ma = CHAR_META[aliasId(pair.a)], mb = CHAR_META[aliasId(pair.b)];
    if (filterId === 'companion') return (ma && ma.cat === 'companion') && (mb && mb.cat === 'companion');
    if (filterId === 'faction') return (ma && ma.cat === 'faction') || (mb && mb.cat === 'faction');
    return true;
  }
  function nodeMatchesFilter(nid, s, filterId) {
    if (filterId === 'all' || nid === 'hero') return true;
    const cm = CHAR_META[aliasId(nid)];
    if (filterId === 'companion') return !!(cm && cm.cat === 'companion');
    if (filterId === 'faction') return !!(cm && cm.cat === 'faction');
    const rel = PAIRS.filter((p) => aliasId(p.a) === aliasId(nid) || aliasId(p.b) === aliasId(nid));
    if (filterId === 'active') return rel.some((p) => { const st = stateOf(s, p.id); return st === 'trust' || st === 'resonance'; });
    if (filterId === 'conflict') return rel.some((p) => { const st = stateOf(s, p.id); return st === 'tension' || st === 'wary'; });
    return true;
  }
  function nodeSummaryText(s, nodeId) {
    if (nodeId === 'hero') {
      const ev = endingVars(s);
      const r = (s && s.route) || {};
      const lines = [
        '진영 성향: 새벽 ' + (r.dawn || 0) + ' · 질서 ' + (r.order || 0) + ' · 밤 ' + (r.night || 0),
        '활성 시너지: ' + ev.trustOrBetterCount + ' / ' + PAIRS.length + '쌍 (공명 ' + ev.resonanceCount + '쌍)',
      ];
      if (ST.temperamentNote) {
        const tn = ST.temperamentNote(s);
        if (tn) lines.push(stripMarkup(tn));
      }
      return lines;
    }
    const bv = bondOf(s, nodeId);
    const met = metOf(s, nodeId);
    const hearts = bv > 0 ? '♥'.repeat(Math.min(5, bv)) + (bv > 5 ? '+' + (bv - 5) : '') : '없음';
    let boon = '';
    if (ST.bondDesc) {
      const raw = ST.bondDesc(aliasId(nodeId), bv);
      if (raw) boon = raw;
    }
    if (!boon) boon = bv >= 4 ? '[y]인연 ★2 달성[/]' : bv >= 2 ? '[g]인연 ★1 활성[/]' : '[s]대화와 중재로 인연을 깊게 이어 보자.[/]';
    return { bv, met, hearts, boon };
  }

  function renderPairFocus(detEl, s, pairId, onSelectNode, onSelectPair) {
    detEl.innerHTML = '';
    const pi = pairInfo(s, pairId);
    if (!pi) return;
    const sm = STATE_META[pi.state] || STATE_META.tension;
    const infoA = castInfo(pi.a), infoB = castInfo(pi.b);
    const prog = pi.progress || pairProgress(s, pairId);

    const duo = document.createElement('div'); duo.className = 'rw-focus-duo';
    const faceA = document.createElement('div'); faceA.className = 'rw-det-face';
    faceA.style.boxShadow = 'inset 0 0 0 2px ' + (infoA.color || '#f0cc6e');
    faceA.style.cursor = 'pointer';
    drawPortraitInto(faceA, pi.a, shortName(pi.a).slice(0, 1), infoA.color, pi.state === 'resonance' ? 'happy' : pi.state === 'trust' ? 'smile' : 'normal');
    if (faceA.addEventListener) faceA.addEventListener('click', () => onSelectNode(aliasId(pi.a)));

    const mid = document.createElement('div'); mid.className = 'rw-focus-mid';
    mid.innerHTML =
      '<span class="rw-pill" style="color:' + sm.color + ';background:' + sm.bg + ';box-shadow:inset 0 0 0 1px ' + sm.border + '">' + esc(sm.label) + '</span>'
      + '<b>' + esc(pi.title) + '</b>'
      + '<div style="font-size:12px;color:#cfc6e0">' + esc(shortName(pi.a)) + ' (♥' + pi.bondA + ') ↔ ' + esc(shortName(pi.b)) + ' (♥' + pi.bondB + ')</div>'
      + '<div class="rw-pbar" style="width:100%;max-width:300px"><i style="width:' + prog.pct + '%;background:' + sm.color + '"></i></div>'
      + '<div style="font-size:11px;color:#b8aec8">' + esc(prog.nextText) + '</div>';

    const faceB = document.createElement('div'); faceB.className = 'rw-det-face';
    faceB.style.boxShadow = 'inset 0 0 0 2px ' + (infoB.color || '#f0cc6e');
    faceB.style.cursor = 'pointer';
    drawPortraitInto(faceB, pi.b, shortName(pi.b).slice(0, 1), infoB.color, pi.state === 'resonance' ? 'happy' : pi.state === 'trust' ? 'smile' : 'normal');
    if (faceB.addEventListener) faceB.addEventListener('click', () => onSelectNode(aliasId(pi.b)));

    duo.appendChild(faceA); duo.appendChild(mid); duo.appendChild(faceB);
    detEl.appendChild(duo);

    const descEl = document.createElement('div'); descEl.className = 'rw-det-sub';
    descEl.style.textAlign = 'center';
    descEl.textContent = pi.desc;
    detEl.appendChild(descEl);

    const qGrid = document.createElement('div'); qGrid.className = 'rw-det-grid';
    const qa = document.createElement('div'); qa.className = 'rw-quote-box';
    qa.style.borderLeftColor = infoA.color || '#f0cc6e';
    qa.innerHTML = '<small>' + esc(shortName(pi.a)) + ' → ' + esc(shortName(pi.b)) + '</small>「' + esc(pi.quotes.aToB) + '」';
    const qb = document.createElement('div'); qb.className = 'rw-quote-box';
    qb.style.borderLeftColor = infoB.color || '#f0cc6e';
    qb.innerHTML = '<small>' + esc(shortName(pi.b)) + ' → ' + esc(shortName(pi.a)) + '</small>「' + esc(pi.quotes.bToA) + '」';
    qGrid.appendChild(qa); qGrid.appendChild(qb);
    detEl.appendChild(qGrid);

    const footGrid = document.createElement('div'); footGrid.className = 'rw-det-grid';
    const effBox = document.createElement('div'); effBox.className = 'rw-subbox';
    effBox.innerHTML = '<h5>관계 시너지 · 조건</h5>'
      + '<div style="color:' + (pi.unlocked ? sm.color : '#e2d8c8') + '"><b>효과:</b> ' + esc(pi.activeEffect) + '</div>'
      + '<div style="color:#b2a8c8">조건: ' + esc(pi.condText) + '</div>'
      + '<div style="color:#f0cc6e">' + (pi.state === 'resonance' ? '✦ 최고 공명 상태 달성' : '중재 단서: ' + esc(pi.hint)) + '</div>';
    const navBox = document.createElement('div'); navBox.className = 'rw-subbox';
    navBox.innerHTML = '<h5>연관 인물 · 합동 장면</h5>';
    const btns = document.createElement('div'); btns.className = 'rw-filters';
    const bA = document.createElement('button'); bA.className = 'rw-badge-btn'; bA.style.background = 'rgba(255,255,255,0.08)'; bA.textContent = shortName(pi.a) + ' 인물 정보';
    const bB = document.createElement('button'); bB.className = 'rw-badge-btn'; bB.style.background = 'rgba(255,255,255,0.08)'; bB.textContent = shortName(pi.b) + ' 인물 정보';
    const bBack = document.createElement('button'); bBack.className = 'rw-badge-btn'; bBack.style.background = 'rgba(240,204,110,0.16)'; bBack.textContent = '중심으로';
    if (bA.addEventListener) bA.addEventListener('click', () => onSelectNode(aliasId(pi.a)));
    if (bB.addEventListener) bB.addEventListener('click', () => onSelectNode(aliasId(pi.b)));
    if (bBack.addEventListener) bBack.addEventListener('click', () => { onSelectPair(null); onSelectNode('hero'); });
    btns.appendChild(bA); btns.appendChild(bB); btns.appendChild(bBack);
    navBox.appendChild(btns);
    const shared = scenesForChar(pi.a, s).filter((sc) => (sc.cast || []).map(aliasId).includes(aliasId(pi.b)));
    if (shared.length) {
      shared.forEach((sc) => {
        const chip = document.createElement('div');
        chip.className = 'rw-scene-chip' + (sc.seen ? ' done' : '');
        chip.innerHTML = '<span>' + (sc.seen ? '✦ ' : '◇ ') + esc(sc.title) + '</span><small style="color:#b2a8c8">' + esc(sc.regionName || sc.region) + '</small>';
        navBox.appendChild(chip);
      });
    }
    footGrid.appendChild(effBox); footGrid.appendChild(navBox);
    detEl.appendChild(footGrid);
  }

  function renderDetailCard(detEl, s, nodeId, onSelectNode, onSelectPair) {
    detEl.innerHTML = '';
    const states = allStates(s);

    if (nodeId === 'hero') {
      const ev = endingVars(s);
      const heroNm = (s && s.name) || '아린';
      const scSum = allScenesCount(s);
      const top = document.createElement('div'); top.className = 'rw-det-top';
      const face = document.createElement('div'); face.className = 'rw-det-face';
      drawPortraitInto(face, 'hero', heroNm.slice(0, 1), '#f0cc6e', 'smile');
      const meta = document.createElement('div'); meta.className = 'rw-det-meta';
      const nm = document.createElement('div'); nm.className = 'rw-det-name';
      nm.innerHTML = '<b>' + esc(heroNm) + '</b> <span class="rw-pill" style="color:#f0cc6e">중심 인연</span>'
        + (scSum.total ? '<span class="rw-pill" style="color:#8ae0ff">합동 장면 ' + scSum.done + '/' + scSum.total + '</span>' : '');
      const sub = document.createElement('div'); sub.className = 'rw-det-sub';
      sub.textContent = '이리스 대륙의 모든 인연이 모여드는 중심. 인물 노드를 누르면 상세 도시에와 비화를, 관계선을 누르면 두 사람의 상호 대사와 진척도를 살펴볼 수 있다.';
      const boon = document.createElement('div'); boon.className = 'rw-det-boon';
      boon.textContent = ev.epilogueNote;
      meta.appendChild(nm); meta.appendChild(sub); meta.appendChild(boon);
      top.appendChild(face); top.appendChild(meta);
      detEl.appendChild(top);

      const grid = document.createElement('div'); grid.className = 'rw-det-grid';
      const b1 = document.createElement('div'); b1.className = 'rw-subbox';
      b1.innerHTML = '<h5>진영 · 성향 현황</h5>' + nodeSummaryText(s, 'hero').map((t) => '<div>' + esc(t) + '</div>').join('');
      const b2 = document.createElement('div'); b2.className = 'rw-subbox';
      const syns = activeSynergies(s);
      b2.innerHTML = '<h5>활성 교차 시너지 (' + syns.length + ' / ' + PAIRS.length + ')</h5>' + (syns.length
        ? syns.map((sy) => '<div style="color:' + (sy.state === 'resonance' ? '#6fd8ff' : '#f0cc6e') + '">◆ ' + esc(sy.title) + ' — ' + esc(sy.effect) + '</div>').join('')
        : '<div style="color:#9d93b6">아직 활성화된 교차 시너지가 없다. 각 마을 중재자나 합동 장면을 찾아 관계를 이어 보자.</div>');
      grid.appendChild(b1); grid.appendChild(b2);
      detEl.appendChild(grid);
      return;
    }

    const nid = aliasId(nodeId);
    const node = NODES.find((n) => n.id === nid);
    const info = castInfo(nid);
    const cm = CHAR_META[nid] || {};
    const ns = nodeSummaryText(s, nid);
    const relatedPairs = PAIRS.filter((p) => aliasId(p.a) === nid || aliasId(p.b) === nid);
    const scenes = scenesForChar(nid, s);

    const top = document.createElement('div'); top.className = 'rw-det-top';
    const face = document.createElement('div'); face.className = 'rw-det-face';
    face.style.boxShadow = 'inset 0 0 0 2px ' + (info.color || '#f0cc6e');
    drawPortraitInto(face, nid, info.name.slice(0, 1), info.color, exprForBond(ns.bv));

    const meta = document.createElement('div'); meta.className = 'rw-det-meta';
    const nm = document.createElement('div'); nm.className = 'rw-det-name';
    nm.innerHTML = '<b style="color:' + esc(info.color || '#fff4d8') + '">' + esc(info.name) + '</b>'
      + (cm.faction ? '<span class="rw-pill" style="color:' + esc(cm.factionCol || '#f0cc6e') + '">' + esc(cm.faction) + '</span>' : '')
      + '<span class="rw-pill">' + esc(node ? node.region : '') + ' · ' + esc(node ? node.role : '') + '</span>'
      + '<span class="rw-pill" style="color:' + (ns.bv ? '#ff9fb0' : '#9d93b6') + '">인연 ' + esc(ns.hearts) + ' (' + ns.bv + '/5)</span>'
      + (!ns.met ? '<span class="rw-pill" style="color:#9d93b6">미대면</span>' : '');
    const sub = document.createElement('div'); sub.className = 'rw-det-sub';
    sub.textContent = info.desc || '여정 속에서 마주친 인물.';
    const tags = document.createElement('div'); tags.className = 'rw-det-tags';
    const tagList = [];
    if (cm.hometown) tagList.push('출신: ' + cm.hometown);
    if (cm.hobby) tagList.push('관심: ' + cm.hobby);
    if (cm.personality) tagList.push('성격: ' + cm.personality.join(' · '));
    tags.innerHTML = tagList.map((t) => '<span class="rw-det-tag">' + esc(t) + '</span>').join('');
    const pbar = document.createElement('div'); pbar.className = 'rw-pbar';
    pbar.innerHTML = '<i style="width:' + Math.min(100, Math.round((ns.bv / 5) * 100)) + '%;background:' + esc(info.color || '#f0cc6e') + '"></i>';
    const boon = document.createElement('div'); boon.className = 'rw-det-boon';
    boon.innerHTML = fmtMarkup(ns.boon);
    meta.appendChild(nm); meta.appendChild(sub); if (tagList.length) meta.appendChild(tags); meta.appendChild(pbar); meta.appendChild(boon);
    top.appendChild(face); top.appendChild(meta);
    detEl.appendChild(top);

    // 주인공을 향한 한마디 + 해금 비화
    const qRow = document.createElement('div'); qRow.className = 'rw-det-grid';
    const hq = heroQuoteFor(nid, ns.bv);
    if (hq) {
      const qb = document.createElement('div'); qb.className = 'rw-quote-box';
      qb.style.borderLeftColor = info.color || '#f0cc6e';
      qb.innerHTML = '<small>주인공에게 건네는 말 (인연 ♥' + ns.bv + ' 기준)</small>「' + esc(hq) + '」';
      qRow.appendChild(qb);
    }
    const secReq = cm.secretReq || 3;
    const secUnlocked = ns.bv >= secReq || !!(s && s.flags && s.flags['h2h:' + nid]);
    const sb = document.createElement('div'); sb.className = 'rw-subbox';
    sb.innerHTML = '<h5>인물 비화</h5>' + (secUnlocked && cm.secret
      ? '<div style="color:#f4ecdc">' + esc(cm.secret) + '</div>'
      : '<div style="color:#9d93b6">인연 ♥' + secReq + ' 달성 또는 심화 대화로 숨겨진 사연을 열 수 있다.</div>');
    qRow.appendChild(sb);
    detEl.appendChild(qRow);

    const grid = document.createElement('div'); grid.className = 'rw-det-grid';

    // 교차 관계망 + 실시간 상호 대사
    const crossBox = document.createElement('div'); crossBox.className = 'rw-subbox';
    const ch = document.createElement('h5'); ch.textContent = '교차 관계 · 상호 대사 (' + relatedPairs.length + '건)';
    crossBox.appendChild(ch);
    if (!relatedPairs.length) {
      const empty = document.createElement('div'); empty.style.color = '#9d93b6';
      empty.textContent = '직접 연결된 교차 인연이 없다.';
      crossBox.appendChild(empty);
    } else {
      for (const p of relatedPairs) {
        const pi = pairInfo(s, p.id);
        const isA = aliasId(p.a) === nid;
        const otherId = isA ? p.b : p.a;
        const sm = STATE_META[pi.state] || STATE_META.tension;
        const row = document.createElement('div'); row.className = 'rw-pair-row';
        const rh = document.createElement('div'); rh.className = 'rw-pair-row-h';
        const btn = document.createElement('button');
        btn.className = 'rw-badge-btn';
        btn.style.background = sm.bg;
        btn.style.boxShadow = 'inset 0 0 0 1px ' + sm.border;
        btn.innerHTML = '<span class="rw-dot" style="background:' + sm.color + '"></span><span>' + esc(shortName(otherId)) + ' · ' + esc(pi.title) + ' (' + esc(sm.short) + ')</span>';
        if (btn.addEventListener) btn.addEventListener('click', () => onSelectPair(p.id));
        const goOther = document.createElement('button');
        goOther.className = 'rw-badge-btn'; goOther.style.background = 'rgba(255,255,255,0.06)'; goOther.textContent = '상대 보기 →';
        if (goOther.addEventListener) goOther.addEventListener('click', () => onSelectNode(aliasId(otherId)));
        rh.appendChild(btn); rh.appendChild(goOther);
        const qTxt = document.createElement('div'); qTxt.style.cssText = 'font-size:11.5px;color:#efe5d0;';
        qTxt.textContent = '「' + (isA ? pi.quotes.aToB : pi.quotes.bToA) + '」';
        const effTxt = document.createElement('div'); effTxt.style.cssText = 'font-size:11px;color:' + (pi.unlocked ? sm.color : '#a99fc2') + ';';
        effTxt.textContent = pi.unlocked ? ('활성: ' + pi.activeEffect) : ('단서: ' + pi.hint);
        row.appendChild(rh); row.appendChild(qTxt); row.appendChild(effTxt);
        crossBox.appendChild(row);
      }
    }

    // 함께한 합동 이야기 장면
    const scBox = document.createElement('div'); scBox.className = 'rw-subbox';
    const sch = document.createElement('h5'); sch.textContent = '함께한 이야기 장면 (' + scenes.filter((x) => x.seen).length + '/' + scenes.length + ')';
    scBox.appendChild(sch);
    if (!scenes.length) {
      const e2 = document.createElement('div'); e2.style.color = '#9d93b6';
      e2.textContent = '아직 등록된 합동 장면이 없다.';
      scBox.appendChild(e2);
    } else {
      for (const sc of scenes) {
        const chip = document.createElement('div');
        chip.className = 'rw-scene-chip' + (sc.seen ? ' done' : '');
        chip.innerHTML = '<span>' + (sc.seen ? '✦ ' : '🔒 ') + esc(sc.title) + '</span>'
          + '<small style="color:#b8aec8">' + esc(sc.seen ? '감상 완료' : (sc.regionName || sc.region) + '에서 만남') + '</small>';
        scBox.appendChild(chip);
      }
    }

    grid.appendChild(crossBox);
    grid.appendChild(scBox);
    detEl.appendChild(grid);
  }

  function renderTab(body, s) {
    s = s || S() || {};
    if (!body) return null;
    injectStyle();
    body.innerHTML = '';

    const states = allStates(s);
    const counts = { tension: 0, wary: 0, trust: 0, resonance: 0 };
    Object.values(states).forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
    const syns = activeSynergies(s);
    const metCount = NODES.filter((n) => metOf(s, n.id) || bondOf(s, n.id) > 0).length;
    const scSum = allScenesCount(s);
    const posMap = {};
    NODES.forEach((n) => { posMap[n.id] = nodePos(n); });

    const root = document.createElement('div');
    root.className = 'rw-root';

    /* ── 상단 요약 헤더 ── */
    const head = document.createElement('div'); head.className = 'rw-head';
    const ht = document.createElement('div'); ht.className = 'rw-head-title';
    ht.innerHTML = '<b>✦ 인연의 성좌망</b><small>인물 노드나 관계선을 클릭하면 상세 도시에, 양방향 상호 대사, 합동 장면 기록을 볼 수 있다.</small>';
    const hs = document.createElement('div'); hs.className = 'rw-stats';
    hs.innerHTML = '<span class="rw-pill">대면 ' + metCount + '/' + NODES.length + '</span>'
      + [
        ['resonance', '공명 ' + counts.resonance],
        ['trust', '신뢰 ' + counts.trust],
        ['wary', '경계 ' + counts.wary],
        ['tension', '긴장 ' + counts.tension],
      ].map(([k, txt]) => '<span class="rw-pill"><span class="rw-dot" style="background:' + STATE_META[k].color + '"></span>' + esc(txt) + '</span>').join('')
      + '<span class="rw-pill" style="color:#f0cc6e">시너지 ' + syns.length + '/' + PAIRS.length + '</span>'
      + (scSum.total ? '<span class="rw-pill" style="color:#8ae0ff">장면 ' + scSum.done + '/' + scSum.total + '</span>' : '');
    head.appendChild(ht); head.appendChild(hs);
    root.appendChild(head);

    /* ── 필터 바 ── */
    const filterBar = document.createElement('div'); filterBar.className = 'rw-filters';
    const filterBtns = {};
    for (const f of FILTERS) {
      const btn = document.createElement('button');
      btn.className = 'rw-fbtn' + (activeFilter === f.id ? ' on' : '');
      const cnt = PAIRS.filter((p) => pairMatchesFilter(p, states[p.id], f.id)).length;
      btn.textContent = f.label + ' (' + cnt + ')';
      filterBtns[f.id] = btn;
      filterBar.appendChild(btn);
    }
    root.appendChild(filterBar);

    /* ── SVG 관계망 그래프 ── */
    const wrap = document.createElement('div'); wrap.className = 'rw-graph-wrap';
    const svg = svgEl('svg', { viewBox: '0 0 820 510', class: 'rw-svg', role: 'img', 'aria-label': '초상세 인물 관계도 그래프' });

    const defs = svgEl('defs');
    const glowGold = svgEl('filter', { id: 'rw-glow-gold', x: '-30%', y: '-30%', width: '160%', height: '160%' });
    glowGold.appendChild(svgEl('feGaussianBlur', { stdDeviation: '2.2', result: 'b' }));
    const mGold = svgEl('feMerge'); mGold.appendChild(svgEl('feMergeNode', { in: 'b' })); mGold.appendChild(svgEl('feMergeNode', { in: 'SourceGraphic' }));
    glowGold.appendChild(mGold);
    defs.appendChild(glowGold);

    const glowBlue = svgEl('filter', { id: 'rw-glow-blue', x: '-30%', y: '-30%', width: '160%', height: '160%' });
    glowBlue.appendChild(svgEl('feGaussianBlur', { stdDeviation: '3.2', result: 'b' }));
    const mBlue = svgEl('feMerge'); mBlue.appendChild(svgEl('feMergeNode', { in: 'b' })); mBlue.appendChild(svgEl('feMergeNode', { in: 'SourceGraphic' }));
    glowBlue.appendChild(mBlue);
    defs.appendChild(glowBlue);

    // 세력 성운 영역 + 별자리 동심원
    const bgLayer = svgEl('g');
    const zones = [
      { x: 410, y: 74,  rx: 170, ry: 48, col: 'rgba(255,244,200,0.06)', label: '천휘 · 사천왕', lx: 410, ly: 26 },
      { x: 690, y: 230, rx: 105, ry: 120, col: 'rgba(200,168,255,0.055)', label: '기공 · 학술', lx: 742, ly: 112 },
      { x: 410, y: 446, rx: 195, ry: 46, col: 'rgba(138,224,138,0.06)', label: '그린 고향 · 새벽', lx: 410, ly: 496 },
      { x: 132, y: 230, rx: 108, ry: 124, col: 'rgba(138,186,255,0.06)', label: '항구 · 밤의 연대', lx: 84, ly: 112 },
    ];
    for (const z of zones) {
      bgLayer.appendChild(svgEl('ellipse', { cx: z.x, cy: z.y, rx: z.rx, ry: z.ry, fill: z.col, stroke: 'rgba(240,204,110,0.09)', 'stroke-width': '1', 'stroke-dasharray': '4 6' }));
      bgLayer.appendChild(svgEl('text', { x: z.lx, y: z.ly, 'text-anchor': 'middle', 'font-size': '10.5', fill: 'rgba(232,208,156,0.52)' }, z.label));
    }
    bgLayer.appendChild(svgEl('ellipse', { cx: CX, cy: CY, rx: RX, ry: RY, fill: 'none', stroke: 'rgba(240,204,110,0.16)', 'stroke-width': '1', 'stroke-dasharray': '3 6' }));
    bgLayer.appendChild(svgEl('ellipse', { cx: CX, cy: CY, rx: 175, ry: 106, fill: 'none', stroke: 'rgba(240,204,110,0.10)', 'stroke-width': '1' }));
    bgLayer.appendChild(svgEl('ellipse', { cx: CX, cy: CY, rx: 76, ry: 48, fill: 'none', stroke: 'rgba(240,204,110,0.14)', 'stroke-width': '0.9' }));
    const stars = [[62, 52], [118, 92], [750, 64], [692, 120], [54, 426], [134, 452], [748, 414], [672, 462], [260, 38], [560, 40], [312, 476], [512, 470]];
    for (const [sx, sy] of stars) {
      bgLayer.appendChild(svgEl('circle', { cx: sx, cy: sy, r: (sx % 3) === 0 ? 1.8 : 1.1, fill: 'rgba(255,244,210,0.40)' }));
    }
    svg.appendChild(defs);
    svg.appendChild(bgLayer);

    // 주인공 ↔ 주변 인물 금실 연결선
    const spokeLayer = svgEl('g');
    const spokeEls = {};
    for (const n of NODES) {
      const p = posMap[n.id];
      const bv = bondOf(s, n.id);
      const met = metOf(s, n.id) || bv > 0;
      const line = svgEl('line', {
        x1: CX, y1: CY, x2: p.x, y2: p.y,
        stroke: bv >= 4 ? 'rgba(240,204,110,0.48)' : bv >= 2 ? 'rgba(240,204,110,0.28)' : met ? 'rgba(200,190,220,0.15)' : 'rgba(140,130,170,0.08)',
        'stroke-width': bv >= 4 ? '1.8' : bv >= 2 ? '1.2' : '0.9',
      });
      spokeEls[n.id] = line;
      spokeLayer.appendChild(line);
    }
    svg.appendChild(spokeLayer);

    const detEl = document.createElement('div');
    detEl.className = 'rw-detail';
    const pairCardEls = {};
    const nodeGroups = {};
    const selRings = {};

    // 교차 인연 12쌍 곡선 + 클릭 히트패스 + 중앙 라벨
    const edgeLayer = svgEl('g');
    const labelLayer = svgEl('g');
    const edgeEls = {};

    let applyFocus = null;
    function selectPair(pid) {
      selectedPairId = pid;
      if (applyFocus) applyFocus(selectedNodeId);
    }
    function selectNode(nid) {
      selectedPairId = null;
      selectedNodeId = nid;
      if (applyFocus) applyFocus(nid);
    }

    for (const pair of PAIRS) {
      const p1 = posMap[aliasId(pair.a)], p2 = posMap[aliasId(pair.b)];
      if (!p1 || !p2) continue;
      const st = states[pair.id];
      const sm = STATE_META[st] || STATE_META.tension;
      const geom = curveGeom(p1, p2, pair.curve);

      const path = svgEl('path', {
        d: geom.d,
        class: st === 'resonance' ? 'rw-edge-res' : '',
        fill: 'none',
        stroke: sm.color,
        'stroke-width': sm.width,
        'stroke-dasharray': sm.dash || null,
        'stroke-linecap': 'round',
        opacity: '0.88',
        filter: st === 'resonance' ? 'url(#rw-glow-blue)' : st === 'trust' ? 'url(#rw-glow-gold)' : null,
      });
      const hit = svgEl('path', {
        d: geom.d,
        class: 'rw-edge-hit',
        fill: 'none',
        stroke: 'rgba(0,0,0,0)',
        'stroke-width': '14',
      });
      hit.appendChild(svgEl('title', {}, pair.title + ' — ' + sm.label + ' (클릭해 상세 대화 보기)'));
      if (hit.addEventListener) hit.addEventListener('click', () => { sfx('select'); selectPair(pair.id); });

      const lw = Math.max(46, pair.title.length * 8.2 + 14);
      const lg = svgEl('g', { class: 'rw-edge-hit', transform: 'translate(' + geom.lx + ',' + geom.ly + ')', opacity: st === 'resonance' ? '0.96' : '0' });
      lg.appendChild(svgEl('rect', { x: -lw / 2, y: -8.5, width: lw, height: 17, rx: 8, fill: 'rgba(10,7,18,0.9)', stroke: sm.color, 'stroke-width': '1' }));
      lg.appendChild(svgEl('text', { x: 0, y: 3.5, 'text-anchor': 'middle', 'font-size': '8.8', fill: '#f8f2e4' }, pair.title));
      if (lg.addEventListener) lg.addEventListener('click', () => { sfx('select'); selectPair(pair.id); });

      edgeEls[pair.id] = { el: path, lbl: lg, pair };
      edgeLayer.appendChild(path);
      edgeLayer.appendChild(hit);
      labelLayer.appendChild(lg);
    }
    svg.appendChild(edgeLayer);

    // 노드 레이어
    const nodeLayer = svgEl('g');
    for (const n of NODES) {
      const p = posMap[n.id];
      const info = castInfo(n.id);
      const bv = bondOf(s, n.id);
      const met = metOf(s, n.id) || bv > 0;
      const g = svgEl('g', {
        class: 'rw-node',
        transform: 'translate(' + p.x + ',' + p.y + ')',
        role: 'button',
        tabindex: '0',
        'aria-label': info.name + ' 인연 상세 보기',
      });

      const clipId = 'rw-clip-' + n.id;
      const cp = svgEl('clipPath', { id: clipId });
      cp.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 19 }));
      defs.appendChild(cp);

      const halo = svgEl('circle', { class: 'rw-node-halo', cx: 0, cy: 0, r: 25, fill: info.color || '#f0cc6e', opacity: met ? '0.18' : '0.07' });
      const selRing = svgEl('circle', { class: 'rw-ring-sel', cx: 0, cy: 0, r: 26, fill: 'none', stroke: '#ffe292', 'stroke-width': '2.2', 'stroke-dasharray': '4 3', opacity: '0' });
      selRings[n.id] = selRing;

      const outer = svgEl('circle', {
        cx: 0, cy: 0, r: 21,
        fill: '#100c1d',
        stroke: info.color || '#f0cc6e',
        'stroke-width': bv >= 4 ? '2.5' : met ? '1.8' : '1.2',
        opacity: met ? '1' : '0.75',
      });
      g.appendChild(halo);
      g.appendChild(selRing);
      g.appendChild(outer);

      const dataUrl = portraitDataUrl(n.id, 64);
      if (dataUrl) {
        g.appendChild(svgEl('image', {
          href: dataUrl, x: -19, y: -19, width: 38, height: 38,
          'clip-path': 'url(#' + clipId + ')', preserveAspectRatio: 'xMidYMid slice',
        }));
      } else {
        g.appendChild(svgEl('text', {
          x: 0, y: 5, 'text-anchor': 'middle', 'font-size': '13.5',
          fill: info.color || '#f4ecdc',
        }, shortName(n.id).slice(0, 1)));
      }

      const lbl = shortName(n.id);
      const pw = Math.max(46, lbl.length * 10 + 14);
      g.appendChild(svgEl('rect', {
        x: Math.round(-pw / 2), y: 23, width: pw, height: 15, rx: 7,
        fill: 'rgba(8,6,14,0.88)', stroke: 'rgba(240,204,110,0.32)', 'stroke-width': '0.8',
      }));
      g.appendChild(svgEl('text', {
        x: 0, y: 33.5, 'text-anchor': 'middle', 'font-size': '10',
        fill: met ? '#f8f0df' : '#9d93b6',
      }, lbl));

      if (bv > 0) {
        g.appendChild(svgEl('circle', { cx: 16, cy: -16, r: 8, fill: '#1a1126', stroke: '#f0cc6e', 'stroke-width': '1.2' }));
        g.appendChild(svgEl('text', { x: 16, y: -12.5, 'text-anchor': 'middle', 'font-size': '8.8', fill: '#ffe292' }, String(bv)));
      }

      const pick = () => { sfx('select'); selectNode(n.id); };
      if (g.addEventListener) {
        g.addEventListener('click', pick);
        g.addEventListener('keydown', (e) => { if (e && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault && e.preventDefault(); pick(); } });
      }
      nodeGroups[n.id] = g;
      nodeLayer.appendChild(g);
    }

    // 중앙 주인공 노드
    {
      const heroNm = (s && s.name) || '아린';
      const hg = svgEl('g', {
        class: 'rw-node',
        transform: 'translate(' + CX + ',' + CY + ')',
        role: 'button',
        tabindex: '0',
        'aria-label': heroNm + ' 중심 정보 보기',
      });
      const hClip = 'rw-clip-hero';
      const hcp = svgEl('clipPath', { id: hClip });
      hcp.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 26 }));
      defs.appendChild(hcp);

      const hSel = svgEl('circle', { class: 'rw-ring-sel', cx: 0, cy: 0, r: 36, fill: 'none', stroke: '#ffe89e', 'stroke-width': '2.4', 'stroke-dasharray': '5 3', opacity: '1' });
      selRings.hero = hSel;
      hg.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 33, fill: 'rgba(240,204,110,0.20)', filter: 'url(#rw-glow-gold)' }));
      hg.appendChild(hSel);
      hg.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 28, fill: '#181124', stroke: '#f0cc6e', 'stroke-width': '2.8' }));

      const hUrl = portraitDataUrl('hero', 64);
      if (hUrl) {
        hg.appendChild(svgEl('image', {
          href: hUrl, x: -26, y: -26, width: 52, height: 52,
          'clip-path': 'url(#' + hClip + ')', preserveAspectRatio: 'xMidYMid slice',
        }));
      } else {
        hg.appendChild(svgEl('text', { x: 0, y: 6, 'text-anchor': 'middle', 'font-size': '16', fill: '#ffe89e' }, '✦'));
      }
      const hpw = Math.max(58, heroNm.length * 11 + 18);
      hg.appendChild(svgEl('rect', { x: Math.round(-hpw / 2), y: 30, width: hpw, height: 17, rx: 8, fill: 'rgba(22,15,34,0.94)', stroke: '#f0cc6e', 'stroke-width': '1' }));
      hg.appendChild(svgEl('text', { x: 0, y: 42, 'text-anchor': 'middle', 'font-size': '10.5', fill: '#ffe89e' }, heroNm));

      const pickHero = () => { sfx('select'); selectNode('hero'); };
      if (hg.addEventListener) {
        hg.addEventListener('click', pickHero);
        hg.addEventListener('keydown', (e) => { if (e && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault && e.preventDefault(); pickHero(); } });
      }
      nodeLayer.appendChild(hg);
    }

    svg.appendChild(nodeLayer);
    svg.appendChild(labelLayer);
    wrap.appendChild(svg);

    const legend = document.createElement('div'); legend.className = 'rw-legend';
    legend.innerHTML = ['resonance', 'trust', 'wary', 'tension'].map((k) =>
      '<span><span class="rw-dot" style="background:' + STATE_META[k].color + ';margin-right:4px;vertical-align:middle"></span>' + esc(STATE_META[k].label) + '</span>'
    ).join('') + '<span style="color:#a99fc2">· 선을 클릭하면 두 사람의 대화와 진척도를 봅니다</span>';
    wrap.appendChild(legend);
    root.appendChild(wrap);

    /* ── 선택 인물 / 관계 집중 상세 카드 ── */
    root.appendChild(detEl);

    /* ── 하단 전체 12쌍 교차 인연 카드 목록 ── */
    const pt = document.createElement('div'); pt.className = 'rw-pairs-title';
    pt.textContent = '교차 인연 ' + PAIRS.length + '쌍 상세';
    root.appendChild(pt);

    const grid = document.createElement('div'); grid.className = 'rw-pairs';
    for (const p of PAIRS) {
      const pi = pairInfo(s, p.id);
      const sm = STATE_META[pi.state] || STATE_META.tension;
      const prog = pi.progress || pairProgress(s, p.id);
      const card = document.createElement('div');
      card.className = 'rw-pcard';
      card.innerHTML =
        '<div class="rw-pcard-h">'
        + '<b>' + esc(pi.title) + '</b>'
        + '<span class="rw-pill" style="color:' + sm.color + ';background:' + sm.bg + ';box-shadow:inset 0 0 0 1px ' + sm.border + '">' + esc(sm.label) + '</span>'
        + '</div>'
        + '<div class="rw-pcard-names">' + esc(shortName(p.a)) + ' (♥' + pi.bondA + ') ↔ ' + esc(shortName(p.b)) + ' (♥' + pi.bondB + ')</div>'
        + '<div class="rw-pbar"><i style="width:' + prog.pct + '%;background:' + sm.color + '"></i></div>'
        + '<div class="rw-pcard-q">' + esc(shortName(p.a)) + ': 「' + esc(pi.quotes.aToB) + '」</div>'
        + '<div class="rw-pcard-eff" style="color:' + (pi.unlocked ? sm.color : '#cfc6e0') + '">효과: ' + esc(pi.unlocked ? pi.activeEffect : p.shortEff) + '</div>'
        + '<div class="rw-pcard-hint">' + (pi.state === 'resonance' ? '✦ 최고 공명 상태 달성' : '단서: ' + esc(pi.hint)) + '</div>';
      if (card.addEventListener) {
        card.addEventListener('click', () => {
          sfx('select');
          selectPair(p.id);
          if (detEl.scrollIntoView) { try { detEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) { /* 무시 */ } }
        });
      }
      pairCardEls[p.id] = card;
      grid.appendChild(card);
    }
    root.appendChild(grid);

    applyFocus = function (focusId) {
      const pairObj = selectedPairId ? PAIR_MAP[selectedPairId] : null;
      const isHero = !pairObj && focusId === 'hero';
      const pairA = pairObj ? aliasId(pairObj.a) : null;
      const pairB = pairObj ? aliasId(pairObj.b) : null;

      for (const k in selRings) {
        const on = pairObj ? (k === pairA || k === pairB) : (k === focusId);
        if (selRings[k].setAttribute) selRings[k].setAttribute('opacity', on ? '1' : '0');
      }
      for (const nid in nodeGroups) {
        const inFilt = nodeMatchesFilter(nid, s, activeFilter);
        const focused = pairObj ? (nid === pairA || nid === pairB) : (isHero || nid === aliasId(focusId));
        if (nodeGroups[nid].setAttribute) nodeGroups[nid].setAttribute('opacity', inFilt ? (focused ? '1' : '0.72') : '0.24');
      }
      for (const pid in edgeEls) {
        const item = edgeEls[pid];
        const st = states[pid];
        const inFilt = pairMatchesFilter(item.pair, st, activeFilter);
        const hit = pairObj ? (pid === pairObj.id) : (isHero || aliasId(item.pair.a) === aliasId(focusId) || aliasId(item.pair.b) === aliasId(focusId));
        if (item.el.setAttribute) {
          item.el.setAttribute('opacity', inFilt && hit ? '0.98' : inFilt ? '0.24' : '0.07');
          item.el.setAttribute('stroke-width', pairObj && pid === pairObj.id ? String((STATE_META[st].width || 2.5) + 1.5) : String(STATE_META[st].width || 2.2));
        }
        if (item.lbl.setAttribute) {
          const showLbl = (pairObj && pid === pairObj.id) || (!pairObj && !isHero && hit && inFilt) || (activeFilter !== 'all' && inFilt) || (isHero && inFilt && st === 'resonance');
          item.lbl.setAttribute('opacity', showLbl ? '0.96' : '0');
        }
      }
      for (const nid in spokeEls) {
        if (!spokeEls[nid].setAttribute) continue;
        const bv = bondOf(s, nid);
        const baseOp = bv >= 4 ? '0.58' : bv >= 2 ? '0.38' : '0.22';
        const hit = pairObj ? (nid === pairA || nid === pairB) : (isHero || nid === aliasId(focusId));
        spokeEls[nid].setAttribute('opacity', hit ? baseOp : '0.07');
      }
      for (const pid in pairCardEls) {
        const p = PAIR_MAP[pid];
        const inFilt = pairMatchesFilter(p, states[pid], activeFilter);
        const el = pairCardEls[pid];
        if (el.style) el.style.display = inFilt ? '' : 'none';
        const hit = pairObj ? (pid === pairObj.id) : (!isHero && (aliasId(p.a) === aliasId(focusId) || aliasId(p.b) === aliasId(focusId)));
        if (el.classList) el.classList.toggle('active', hit);
      }
      for (const f of FILTERS) {
        if (filterBtns[f.id] && filterBtns[f.id].classList) filterBtns[f.id].classList.toggle('on', activeFilter === f.id);
      }
      if (pairObj) renderPairFocus(detEl, s, pairObj.id, selectNode, selectPair);
      else renderDetailCard(detEl, s, focusId, selectNode, selectPair);
    };

    for (const f of FILTERS) {
      if (filterBtns[f.id] && filterBtns[f.id].addEventListener) {
        filterBtns[f.id].addEventListener('click', () => {
          sfx('select');
          activeFilter = f.id;
          applyFocus(selectedNodeId);
        });
      }
    }

    body.appendChild(root);

    const initFocus = (selectedNodeId === 'hero' || NODES.some((n) => n.id === aliasId(selectedNodeId))) ? selectedNodeId : 'hero';
    applyFocus(initFocus);
    return root;
  }

  /* ───────── 공개 네임스페이스 등록 ───────── */
  G.relWeb = {
    version: 'p5',
    PAIRS,
    NODES,
    STATES: STATE_META,
    CHAR_META,
    PAIR_QUOTES,
    stateOf,
    pairInfo,
    pairProgress,
    allStates,
    activeSynergies,
    endingVars,
    forgeDiscount,
    renderTab,
  };
})();
