/* 초상세 시각적 인물 관계도 UI (rev p7) + 교차 인연 20쌍(핵심 12쌍 호환) & Fog-of-War 성좌망 (G.relWeb)
   1) 비전 수첩 「관계도」 탭용 흑요석·금실 스타일 인터랙티브 SVG 2링 성좌 관계망 (엄격한 만남 해금 · 장애물 회피 베지어 라우팅 · 3탭 인스펙터)
   2) 실제 게임 상태(s.bond, s.route, s.chronicle, s.truth, s.flags['rel_evt:...']) 기반 20쌍 실시간 상태 전이
      (tension 긴장/대립 → wary 경계/비밀 연대 → trust 신뢰/화해 → resonance 공명/동맹)
   3) 핵심 15인(NODES) + 확장 6인(ALL_NODES 21인) + edel/sepia 프로필(CHAR_META) + 20쌍 4단계 양방향 상호 대사(PAIR_QUOTES)
   4) G.st.derive(relWebActive === 12 호환), G.combat.dmgMod, G.story.shopDisc 안전 체이닝(중복 적용·재래핑 방지)
   5) 각 마을 비겹침 타일에 중재·소식 전달·선물 이벤트 NPC 12종 자동 등록 (when === if 동일 조건)
   6) 공개 API: version:'p5', rev:'p7', PAIRS(12), NODES(15), ALL_PAIRS(20), ALL_NODES(21), STATES, CHAR_META, PAIR_QUOTES,
      isMet, visibleGraph, routePairCurve, stateOf, pairInfo, pairProgress, allStates, activeSynergies, endingVars, renderTab, forgeDiscount */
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
  function isMet(s, id) {
    if (!s || !id) return false;
    const real = aliasId(id);
    return !!(
      (s.flags && (s.flags['met:' + id] || s.flags['met:' + real]))
      || (s.bond && (s.bond[id] > 0 || s.bond[real] > 0))
      || (real === 'bolt' && ((s.bond && s.bond.volt > 0) || (s.flags && s.flags['met:volt'])))
    );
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
      graus:    { id: 'graus',    name: '그라우스',     color: '#c8a0a0', desc: '성광 기사단 부단장. 차가운 숫자로 질서를 강요한다.' },
      goldy:    { id: 'goldy',    name: '금화왕 골디',  color: '#ffd84a', desc: '노랑의 사천왕. 화려한 회계책 뒤에 시린 굶주림의 기억을 품었다.' },
      vera:     { id: 'vera',     name: '베라 교수',    color: '#d8b0ff', desc: '라벤더 학원 교수이자 세린의 옛 스승.' },
      pika:     { id: 'pika',     name: '피카',         color: '#e8e8a0', desc: '그늘 참새단의 두목. 동생들을 위해 모래 골목을 누빈다.' },
      rud:      { id: 'rud',      name: '루드',         color: '#ff7a6a', desc: '성광 기사단 견습이자 레아의 동생.' },
      yana:     { id: 'yana',     name: '야나',         color: '#f0c080', desc: '모래바다의 여우 귀 길잡이.' },
      edel:     { id: 'edel',     name: '에델',         color: '#d8e8ff', desc: '루미에를 지키는 백은 기사.' },
      sepia:    { id: 'sepia',    name: '세피아',       color: '#ffc890', desc: '볼트가 만든 로봇 소녀 N-07. 색을 보고 싶어 한다.' },
    };
    return FALLBACK[real] || { id: real, name: real, color: '#d8c8a0', desc: '여정 속에서 마주친 인연.' };
  }
  function shortName(id) {
    const nm = castInfo(id).name || id;
    return nm.replace(/\s*(할머니|아저씨|박사|이장|관장|성녀|강철공|그림자|교수|금화왕)\s*/g, '').trim() || nm;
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
    kairon:   { faction: '천휘·사천왕', factionCol: '#fff0a8', cat: 'faction', filterCat: 'hostile', hometown: '천휘성 정상',   hobby: '별빛 응시, 옛 서한 보관',  personality: ['위엄', '고독', '집념'],      secretReq: 4, secret: '세상을 얼려 붙이려 했던 건 권력이 아니라, 또다시 소중한 사람을 잃지 않기 위한 서툰 집착이었다.', heroQuotes: { low: '여명 따위가 천 년의 질서를 흔들 수 있을 것 같으냐.', mid: '그대는… 내가 오래전에 버려 둔 질문을 다시 꺼내 오는구나.', high: '긴 고독 끝에서 처음으로 나의 내일을 다른 이에게 맡겨 보마.' }, giftHint: '옛 서한과 관련 있는 고서나 빛나는 유물' },
    /* 확장 6인 (ALL_NODES 21인) + 외부 연계 2인 */
    graus:    { faction: '성광 기사단', factionCol: '#c8a0a0', cat: 'faction', filterCat: 'hostile', hometown: '성광 왕성',     hobby: '세목 검산, 병참 지도 정리', personality: ['냉혹함', '계산적', '강박'],   secretReq: 3, secret: '젊은 시절 무너진 전선에서 명령을 어겼다가 동료를 잃은 뒤, 모든 사람을 숫자로만 다루기 시작했다.', heroQuotes: { low: '비효율적인 발걸음이군. 세목에서 벗어나지 마라.', mid: '네가 흔들어 놓은 계산식이 예상보다 흥미로운 오차를 내는구나.', high: '…그래, 숫자만으로 잴 수 없는 무게가 있다는 걸 인정하지.' }, giftHint: '단정한 기록 도구나 고순도 광물' },
    goldy:    { faction: '천휘·사천왕', factionCol: '#ffd84a', cat: 'faction', filterCat: 'hostile', hometown: '옐로 교역로',   hobby: '금화 감정, 회계 검증',      personality: ['실리적', '자존심', '속정'],   secretReq: 3, secret: '어릴 적 사막 뒷골목에서 빈 그릇만 핥았던 기억 때문에, 값싼 동정보다 정당한 거래만을 고집한다.', heroQuotes: { low: '공짜는 없어. 내 시간을 쓰려면 그만한 값을 치러야지.', mid: '호오, 거래 감각이 꽤 늘었군. 다음 건도 기대해 보지.', high: '이번 한 번만큼은 이자 없이, 진심으로 네 편에 걸어 주마.' }, giftHint: '황금빛 장식품이나 값진 교역품' },
    vera:     { faction: '학술·항구',   factionCol: '#d8b0ff', cat: 'companion', filterCat: 'dawn', hometown: '퍼플 라벤더원', hobby: '고서 복원, 허브차 달이기', personality: ['사려 깊음', '자책', '지혜'],  secretReq: 3, secret: '세린을 수정으로 떠나보낸 날의 낡은 메모 한 장을 지금도 찻잔 밑에 눌려 두고 버리지 못한다.', heroQuotes: { low: '라벤더원의 고요를 깨뜨리지 않는다면 언제든 들르세요.', mid: '그대의 시선은 오래된 문장 사이에서 진심을 잘 건져 내는군요.', high: '서투른 어른을 믿어 주어 고맙습니다. 이제 저도 도망치지 않을게요.' }, giftHint: '따뜻한 찻잎이나 낡은 필사본' },
    pika:     { faction: '새벽단',      factionCol: '#e8e8a0', cat: 'companion', filterCat: 'dawn', hometown: '옐로 그늘골목', hobby: '지붕 달리기, 사탕 숨기기', personality: ['날렵함', '의리', '자존심'],   secretReq: 3, secret: '훔친 빵과 설탕은 언제나 자기 입에 넣기 전에 아픈 막내 동생들의 그릇에 먼저 나눈다.', heroQuotes: { low: '야, 지갑 간수 잘 해! 여기선 눈 한 번 깜박이면 사라진다고.', mid: '흥, 너랑 있으면 훔칠 필요도 없이 기분이 묵직해지네.', high: '우리 참새단 깃발 아래에선 네가 제일 든든한 형님… 아니, 단짝이야!' }, giftHint: '달콤한 간식이나 구운 옥수수' },
    rud:      { faction: '성광 기사단', factionCol: '#ff7a6a', cat: 'faction', filterCat: 'order', hometown: '레드 외곽',     hobby: '세목 기록, 목검 연습',      personality: ['고지식함', '불안', '누나 그리움'], secretReq: 3, secret: '누나 레아가 기사단을 떠난 날 이후로, 복귀 시간을 분 단위로 적으며 흔들리지 않으려 애쓴다.', heroQuotes: { low: '숫자는 거짓말 안 해. 통과하려면 통행 증서부터 보여 줘.', mid: '…이상하네. 너와 이야기하면 내 계산보다 마음이 먼저 흔들려.', high: '누나 곁에 서는 것, 이젠 계산하지 않고 내가 직접 고를게.' }, giftHint: '숫돌이나 단정한 전투 소모품' },
    yana:     { faction: '새벽단',      factionCol: '#f0c080', cat: 'companion', filterCat: 'dawn', hometown: '모래바다 오아시스', hobby: '별자리 지도 그리기, 바람 읽기', personality: ['민첩함', '침착함', '애향심'], secretReq: 3, secret: '말라 버린 고향 우물에서 주운 작은 조약돌을 지금도 스카프 끝에 묶어 들고 다닌다.', heroQuotes: { low: '사막은 낯선 발자국을 오래 남기지 않아. 내 뒤를 바짝 따라와.', mid: '별빛이 길을 열어 줄 때, 네 발소리는 유난히 반갑더라.', high: '언젠가 고향 우물에 다시 물이 차오르면, 너부터 초대할게.' }, giftHint: '맑은 물이나 여행길에 좋은 건어·식량' },
    edel:     { faction: '성광 기사단', factionCol: '#d8e8ff', cat: 'faction', filterCat: 'order', hometown: '화이트 설원',   hobby: '백은 갑주 손질, 검무',      personality: ['충직함', '절제', '단단함'],   secretReq: 3, secret: '성녀의 희생을 막고 싶지만 맹세에 묶여 침묵해야 한다는 모순 속에서 매일 검날을 갈고 있다.', heroQuotes: { low: '성녀님께 다가서려거든 먼저 그대의 뜻을 밝히시오.', mid: '그대의 온기가 성녀님의 어깨를 가볍게 하오. 감사하오.', high: '이제 내 검은 맹세가 아니라, 성녀님의 웃음을 지키기 위해 휘두르겠소.' }, giftHint: '맑은 약초나 갑주 연마용 재료' },
    sepia:    { faction: '학술·항구',   factionCol: '#ffc890', cat: 'companion', filterCat: 'dawn', hometown: '그레이 공방',   hobby: '유리 조각 모으기, 하늘 관찰', personality: ['순수함', '호기심', '솔직함'], secretReq: 3, secret: '기체 번호 N-07로 불리지만, 볼트의 낡은 도면 귀퉁이에 적힌 「딸에게」라는 글귀를 보물처럼 저장해 두었다.', heroQuotes: { low: '인사 입력 완료. 너의 이름은 기억 회로에 저장했다.', mid: '너와 함께 있으면 가슴 부품의 온도가 평소보다 1.8도 올라간다.', high: '진짜 노을과 바다색을 같이 보러 가는 약속, 영구 보존 영역에 넣었다!' }, giftHint: '반짝이는 유리 조각이나 구리 부속' },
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
    /* 확장 8쌍 양방향 4단계 대사 */
    graus_cassian: {
      aToB: {
        tension: '명령보다 동정을 앞세우는 기사는 전선을 무너뜨릴 뿐이다, 카시안.',
        wary: '…네 보고서가 빈틈없이 정직하다는 점 하나만큼은 부정하지 않지.',
        trust: '네가 지키려는 건 왕관이 아니라 사람이었군. …옛날의 나처럼.',
        resonance: '내 계산서에서 빠졌던 마지막 변수가 바로 너였구나. 이제 네 검을 믿으마.',
      },
      bToA: {
        tension: '종이 위 숫자 하나로 사람들의 숨을 잘라 내는 것, 그것이 기사도의 뜻이오?',
        wary: '부단장님께서 그날 잃은 동료들의 이름을 아직 외우고 계셨군요.',
        trust: '과거의 흉터를 외면하지 않으신다면, 저도 당신 곁에서 질서를 다시 세우겠소.',
        resonance: '서류 위의 칼날을 거둔 당신과 함께라면, 진정한 성광 기사단이 돌아올 것이오.',
      },
    },
    graus_kairon: {
      aToB: {
        tension: '폐하, 이번 분기 봉납 수치가 예정치에서 0.4퍼센트 어긋났습니다.',
        wary: '…이 수치들 뒤에 깃든 폐하의 침묵이, 실은 두려움이었다는 걸 알고 있습니다.',
        trust: '천 년의 계산표를 멈추신다면, 저 역시 무거운 잉크를 내려놓겠습니다.',
        resonance: '비워 둔 마지막 칸에 더는 숫자가 아니라 사람의 이름을 채워 올리겠습니다.',
      },
      bToA: {
        tension: '그라우스, 그대가 나를 닮아 가는 것이 기쁘면서도 가장 쓰라리구나.',
        wary: '숫자를 올리는 손끝이 떨리는군. 그대도 아직 완전히 얼지는 않았어.',
        trust: '이제 그 두꺼운 세목을 덮어도 좋다. 내 집착을 더는 네게 떠넘기지 않으마.',
        resonance: '오랜 시간 내 그림자에서 계산을 떠맡아 준 충의, 잊지 않겠다.',
      },
    },
    goldy_pika: {
      aToB: {
        tension: '내 마차에서 설탕 한 봉지 슬쩍한 녀석, 대가는 정당하게 치러야지.',
        wary: '…흥, 자기 몫은 굶고 막내 애부터 챙겼단 말이지. 골치 아픈 녀석.',
        trust: '동정은 사양이다. 대신 모래길 표식을 맡아 주면 정식 삯을 쳐 주마.',
        resonance: '이제는 도둑질 말고 네 땀으로 사막을 지켜라. 네 첫 보증인은 나다.',
      },
      bToA: {
        tension: '금화왕이든 뭐든, 동생들 배 채운 건 절대 못 토해 낸다!',
        wary: '뭐…? 옛날에 아저씨도 뒷골목에서 빈 그릇을 핥았다고?',
        trust: '진짜 정식으로 일손을 사는 거지? 좋아, 웅덩이는 하나도 안 놓친다!',
        resonance: '공짜가 싫다면서 제일 크게 챙겨 주는 어른이네. 고마워, 골디 아저씨!',
      },
    },
    vera_viola: {
      aToB: {
        tension: '비올라, 완벽한 수식만 좇다 보면 눈앞의 사람 마음을 놓친단다.',
        wary: '찻잔 밑의 낡은 메모를… 네가 알아차렸구나. 부끄러운 스승이지.',
        trust: '이제 혼자 서재를 잠그지 않으마. 세린의 빈자리를 함께 기억하자.',
        resonance: '네가 계산표를 넘어 진심을 골랐구나. 이 스승의 가장 큰 자랑이란다.',
      },
      bToA: {
        tension: '교수님께서 또 아무 말씀 없이 찻잔만 식히시는 건 보기 싫어요.',
        wary: '세린 선배의 흔적을 지우려 하신 게 아니라… 차마 못 버리신 거군요.',
        trust: '이제 혼자 짐 지지 마세요. 저도 교수님의 연구와 마음을 함께 도울게요.',
        resonance: '완벽한 수재가 아니라, 교수님의 제자라서 정말 다행이에요.',
      },
    },
    rud_lea: {
      aToB: {
        tension: '누나는 스스로 제복을 벗고 날 두고 갔잖아! 복귀 시간까지 7분 남았어!',
        wary: '검집 안쪽에… 내 이름이 아직 남아 있었단 말이야?',
        trust: '숫자는 거짓말 안 하지만, 이번엔 누나 목소리를 100퍼센트 믿어 볼게.',
        resonance: '이제는 초소 벽 너머가 아니라, 누나랑 나란히 서서 지킬게!',
      },
      bToA: {
        tension: '루드, 뺨 흉터에 또 굳은살이 배겼네. 잔소리라도 듣고 약 좀 발라.',
        wary: '널 두고 떠난 게 아니라, 네가 먼저 부서질까 봐 벽을 두드리러 나간 거야.',
        trust: '미안해, 루드. 이제는 너 혼자 밤마다 원부 쳐다보게 두지 않을게.',
        resonance: '내 동생이 이렇게 단단히 버텨 주었으니, 이젠 우리 남매가 함께 여명을 연다!',
      },
    },
    yana_goldy: {
      aToB: {
        tension: '금화왕, 모래바다는 종이 위 숫자처럼 호락호락하지 않아.',
        wary: '그래도 대상 행렬을 위해 밤길을 밝히겠다는 말엔 거짓이 없구나.',
        trust: '별자리 방향은 내가 잡아 줄게. 삯은 고향 우물 복구 자금으로 쳐 줘.',
        resonance: '네가 연 교역로 위로 모래바다의 맑은 바람이 다시 불기 시작했어.',
      },
      bToA: {
        tension: '여우 귀 길잡이, 길 하나 틀리면 위약금은 두 배다. 각오해라.',
        wary: '마른 우물 조약돌을 아직도 품고 다닌다니… 내 계산보다 질긴 마음이군.',
        trust: '호오, 안개 모래폭풍에서도 정확히 오아시스를 짚어 냈군. 삯을 얹어 주마.',
        resonance: '사막을 살리는 거래라면 언제든 내 금고를 열지. 최고의 길잡이야.',
      },
    },
    lumie_edel: {
      aToB: {
        tension: '에델, 저를 감싸느라 당신의 갑주가 늘 먼저 차가워지네요.',
        wary: '설원의 바람 속에서도 묵묵히 곁을 지켜 주셔서 늘 미안하고 고맙소.',
        trust: '이제는 제가 쓰러지지 않게 지켜 주는 것만이 아니라, 함께 쉬어 가요.',
        resonance: '당신의 백은 방패가 곁에 있으니, 저도 봄빛을 바랄 용기가 생겼어요.',
      },
      bToA: {
        tension: '성녀님께서 또 홀로 기력을 쏟으시려 하시오. 제 맹세가 무색하오.',
        wary: '눈송이보다 여린 손으로 설원의 무게를 견디시는데 어찌 물러서겠소.',
        trust: '이제 내 검은 희생을 지키는 칼이 아니라 성녀님의 웃음을 지키는 방패오.',
        resonance: '성녀님께서 바라시는 따뜻한 내일까지, 이 목숨을 다해 호위하겠소.',
      },
    },
    bolt_sepia: {
      aToB: {
        tension: '쓸데없는 질문은 연료 낭비다, N-07. 회로 점검이나 받아!',
        wary: '…색유리 조각을 눈에 대고 웃는 회로는 내가 설계한 적이 없는데.',
        trust: '그래, N-07이 아니라 세피아다. 다음엔 진짜 바다를 보러 가자꾸나.',
        resonance: '내 인생 최고의 발명품은 봉납탑이 아니라, 노을을 기억하는 네 웃음일세!',
      },
      bToA: {
        tension: '질문. 왜 내 시야에는 쇠빛과 회색만 입력되는가?',
        wary: '볼트의 도면 귀퉁이 「딸에게」라는 글귀, 영구 보존 영역에 복사했다.',
        trust: '볼트의 수염이 파란 유리 너머로 보이니 가슴 부품 온도가 2도 올라간다.',
        resonance: '함께 바다를 보러 가는 약속, 전원 꺼지지 않는 한 절대 지우지 않겠다!',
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

  /* ───────── 확장 8쌍 정의 (ALL_PAIRS = 20쌍, 핵심 12쌍 PAIRS/derive 무손상) ───────── */
  const EXTRA_PAIRS = [
    {
      id: 'graus_cassian', a: 'graus', b: 'cassian', title: '서류 위의 칼날',
      shortEff: '방어·규율 이해 심화 (연대기 서사 확장)',
      trustEff: '기사단 내부 진실 해금 · 방어 전술 기록',
      resEff: '서류 너머의 진심이 닿아 기사단의 균열이 봉합된다.',
      history: '부단장 그라우스는 냉혹한 세목으로 기사단을 통제했고, 제자 카시안은 그 숫자 사이에서 지워지는 사람들을 외면하지 못했다.',
      tensionDesc: '효율을 좇는 부단장과 사람을 지키려는 제자가 차가운 침묵 속에 맞선다.',
      waryDesc: '그라우스의 엄격함 뒤에 과거 동료들을 잃은 상처가 있음을 카시안이 어렴풋이 알았다.',
      trustDesc: '서로 다른 신념으로 날을 세웠던 두 기사가 처음으로 같은 진실을 마주했다.',
      resDesc: '숫자만의 기사단이 아닌 사람을 품는 기사단의 기틀을 함께 되살리기로 다짐했다.',
      condText: '신뢰: 두 인연 ♥2 또는 중재 완료 / 공명: 합산 ♥6 또는 각성·질서 노선 심화',
      hint: '카시안과 그라우스 모두와 대화를 이어 가며 기사단 기록을 살펴보자.',
      evalState(s) {
        const bA = bondOf(s, 'graus'), bB = bondOf(s, 'cassian');
        const fl = (s && s.flags) || {}, r = (s && s.route) || {};
        if ((bA >= 3 && bB >= 3 && bA + bB >= 6) || (fl['awk:cassian'] && bA >= 2) || ((r.order || 0) >= 4 && bA + bB >= 4)) return 'resonance';
        if (evtDone(s, 'graus_cassian') || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (isMet(s, 'graus') && isMet(s, 'cassian'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'graus_kairon', a: 'graus', b: 'kairon', title: '성광의 계산서',
      shortEff: '천휘 체제의 내막 해금',
      trustEff: '봉납 수치의 숨은 의도 단서 해금',
      resEff: '천 년을 묶어 둔 계산서의 마지막 장이 열린다.',
      history: '그라우스는 카이론의 명령을 가장 충실히 숫자로 옮겼으나, 그 숫자가 감추려는 건 패자의 오래된 고독이었다.',
      tensionDesc: '차갑게 수치를 보고하는 부단장과 그 위에 앉은 패자 사이엔 얼음 같은 거리가 흐른다.',
      waryDesc: '봉납 수치의 미세한 오차 속에서 그라우스가 처음으로 망설임을 드러냈다.',
      trustDesc: '패자는 더 이상 침묵의 무게를 부하에게 떠넘기지 않겠다고 인정했다.',
      resDesc: '두 사람은 이제 숫자가 아니라 살아 숨 쉬는 이름들로 천휘의 마지막 장을 대면한다.',
      condText: '신뢰: 두 인연 ♥2 또는 진실 조각 2개 / 공명: 진실 조각 4개 이상 + 합산 ♥4',
      hint: '진실 조각을 모으고 카이론·그라우스의 서한을 추적하자.',
      evalState(s) {
        const bA = bondOf(s, 'graus'), bB = bondOf(s, 'kairon');
        const tc = truthCount(s), fl = (s && s.flags) || {};
        if ((tc >= 4 || fl.c12_persuaded) && bA + bB >= 4) return 'resonance';
        if (evtDone(s, 'graus_kairon') || tc >= 2 || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 1 || (isMet(s, 'graus') && isMet(s, 'kairon'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'goldy_pika', a: 'goldy', b: 'pika', title: '공짜 없는 저녁',
      shortEff: '사막 뒷골목 교역망 서사 해금',
      trustEff: '그늘 참새단 정식 수송 계약 체결',
      resEff: '골디의 보증으로 사막 아이들이 굶주림에서 벗어난다.',
      history: '사막 뒷골목의 소년 피카는 동생들을 먹이려 골디의 마차에서 설탕을 훔쳤다. 그러나 골디 역시 똑같이 빈 그릇을 핥던 소년이었다.',
      tensionDesc: '공짜를 증오하는 금화왕과 자존심 강한 소매치기가 마주 서서 으르렁거린다.',
      waryDesc: '피카가 훔친 설탕의 이유를 들은 골디의 눈빛이 잠깐 흔들렸다.',
      trustDesc: '동정 대신 정당한 노임이 걸린 사막 야간 수송 계약이 맺어졌다.',
      resDesc: '그늘 참새단과 금화왕의 상단이 나란히 사막의 밤길을 지키는 동맹이 되었다.',
      condText: '신뢰: 두 인연 ♥2 또는 합동 장면 감상 / 공명: 합산 ♥6 또는 장면 완료+♥4',
      hint: '옐로 교역로 북동쪽 천막 그늘에서 두 사람의 거래를 지켜보자.',
      evalState(s) {
        const bA = bondOf(s, 'goldy'), bB = bondOf(s, 'pika');
        const fl = (s && s.flags) || {};
        const sc = !!(fl['scene:cx_yellow_deal'] || (s && s.castSeen && s.castSeen.cx_yellow_deal));
        if ((bA >= 3 && bB >= 3 && bA + bB >= 6) || (sc && bA + bB >= 4)) return 'resonance';
        if (evtDone(s, 'goldy_pika') || sc || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (isMet(s, 'goldy') && isMet(s, 'pika'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'vera_viola', a: 'vera', b: 'viola', title: '빈 찻잔의 계승',
      shortEff: '라벤더 학원 숨은 기록 해금',
      trustEff: '스승과 제자가 같은 진실을 나누기 시작했다',
      resEff: '과거의 죄책감이 내려앉고 학원의 새 지식이 열린다.',
      history: '세린을 잃은 뒤 찻잔 밑 메모를 버리지 못한 교수 베라와, 완벽한 계산으로 스승을 지키려 애쓴 수재 비올라.',
      tensionDesc: '스승의 침묵과 제자의 조급한 완벽주의가 서로를 조금씩 밀어낸다.',
      waryDesc: '비올라는 스승이 냉정했던 게 아니라 슬픔을 감추고 있었음을 깨달았다.',
      trustDesc: '잠겨 있던 서재 문이 열리며 두 사람이 나란히 오래된 각주를 복원했다.',
      resDesc: '완벽한 수식 대신 사람과 진실을 택한 사제의 결속이 완성되었다.',
      condText: '신뢰: 두 인연 ♥2 또는 블루 서고 장면 완료 / 공명: 합산 ♥6 또는 장면+♥4',
      hint: '블루 항구 북동쪽 젖은 서가에서 네 학자의 복원 이야기를 들어 보자.',
      evalState(s) {
        const bA = bondOf(s, 'vera'), bB = bondOf(s, 'viola');
        const fl = (s && s.flags) || {};
        const sc = !!(fl['scene:cx_blue_archive'] || (s && s.castSeen && s.castSeen.cx_blue_archive));
        if ((bA >= 3 && bB >= 3 && bA + bB >= 6) || (sc && bA + bB >= 4)) return 'resonance';
        if (evtDone(s, 'vera_viola') || sc || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (isMet(s, 'vera') && isMet(s, 'viola'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'rud_lea', a: 'rud', b: 'lea', title: '남매의 흉터',
      shortEff: '남매 화해 연대기 해금',
      trustEff: '루드와 레아가 서로의 검집을 마주 보았다',
      resEff: '기사단과 새벽단의 경계를 넘어 두 남매가 다시 나란히 선다.',
      history: '동생을 지키기 위해 제복을 벗고 나간 누나 레아와, 버림받았다고 믿어 숫자로 자신을 가둔 동생 루드.',
      tensionDesc: '복귀 시간만 되뇌는 동생과 말없이 약을 챙기는 누나가 날카롭게 엇갈린다.',
      waryDesc: '낡은 검집 안쪽에 새겨진 이름 앞에서 루드의 완고한 방벽이 흔들렸다.',
      trustDesc: '처음으로 서로의 흉터를 감추지 않고 울음과 사과를 나누었다.',
      resDesc: '서로 다른 진영에 섰던 남매가 같은 여명을 향해 검을 맞췄다.',
      condText: '신뢰: 두 인연 ♥2 또는 레드 연무장 장면 완료 / 공명: 합산 ♥6 또는 장면+♥4',
      hint: '레드 광산촌 북동쪽 연무장 어귀에서 남매의 재회를 지켜보자.',
      evalState(s) {
        const bA = bondOf(s, 'rud'), bB = bondOf(s, 'lea');
        const fl = (s && s.flags) || {};
        const sc = !!(fl['scene:cx_red_blade'] || (s && s.castSeen && s.castSeen.cx_red_blade));
        if ((bA >= 3 && bB >= 3 && bA + bB >= 6) || (sc && bA + bB >= 4)) return 'resonance';
        if (evtDone(s, 'rud_lea') || sc || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (isMet(s, 'rud') && isMet(s, 'lea'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'yana_goldy', a: 'yana', b: 'goldy', title: '모래길의 계약',
      shortEff: '사막 오아시스 복구 서사 해금',
      trustEff: '야간 사막 교역로 안전 확보',
      resEff: '골디의 자금과 야나의 별자리 지도가 고향 우물을 되살린다.',
      history: '사막을 읽는 여우 귀 길잡이 야나는 말라 버린 고향 우물을 되살리기 위해, 실리만을 따지는 금화왕과 까다로운 거래에 나섰다.',
      tensionDesc: '모래바람을 믿는 길잡이와 위약금부터 따지는 상인이 신경전을 벌인다.',
      waryDesc: '야나가 품은 조약돌의 사연을 알고 난 뒤 골디의 계약 조건이 부드러워졌다.',
      trustDesc: '안개 모래폭풍 속에서 오아시스를 짚어 낸 야나에게 정식 보상이 돌아갔다.',
      resDesc: '수송로의 이익이 고향 우물 복구로 이어지며 사막에 새 바람이 분다.',
      condText: '신뢰: 두 인연 ♥2 또는 옐로 장면 완료 / 공명: 합산 ♥6 또는 장면+♥4',
      hint: '옐로 교역로에서 야나와 골디의 대상 계약을 도우자.',
      evalState(s) {
        const bA = bondOf(s, 'yana'), bB = bondOf(s, 'goldy');
        const fl = (s && s.flags) || {};
        const sc = !!(fl['scene:cx_yellow_deal'] || (s && s.castSeen && s.castSeen.cx_yellow_deal));
        if ((bA >= 3 && bB >= 3 && bA + bB >= 6) || (sc && bA + bB >= 4)) return 'resonance';
        if (evtDone(s, 'yana_goldy') || sc || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (isMet(s, 'yana') && isMet(s, 'goldy'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'lumie_edel', a: 'lumie', b: 'edel', title: '백은의 서약',
      shortEff: '설원 성소의 수호 서사 해금',
      trustEff: '에델이 희생 대신 동행의 방패를 택한다',
      resEff: '기도와 백은의 맹세가 맞물려 차가운 설원에 봄볕이 스민다.',
      history: '모든 고통을 혼자 짊어지려는 성녀 루미에와, 맹세 때문에 말없이 곁에서만 갑주를 식혀 온 기사 에델.',
      tensionDesc: '성녀는 기사의 희생을 염려하고, 기사는 성녀의 무모한 기도를 말리지 못한다.',
      waryDesc: '차가운 바람 아래 서로의 어깨가 얼마나 무거운지 비로소 털어놓았다.',
      trustDesc: '맹세의 칼이 이제 고통을 참는 도구가 아닌 웃음을 지키는 방패로 바뀌었다.',
      resDesc: '두 사람은 희생의 끝이 아닌 따뜻한 봄을 함께 맞기로 서약했다.',
      condText: '신뢰: 두 인연 ♥2 또는 화이트 성소 장면 완료 / 공명: 합산 ♥6 또는 장면+♥4',
      hint: '화이트 설원 북동쪽 성소에서 네 사람의 기도를 함께하자.',
      evalState(s) {
        const bA = bondOf(s, 'lumie'), bB = bondOf(s, 'edel');
        const fl = (s && s.flags) || {};
        const sc = !!(fl['scene:cx_white_prayer'] || (s && s.castSeen && s.castSeen.cx_white_prayer));
        if ((bA >= 3 && bB >= 3 && bA + bB >= 6) || (sc && bA + bB >= 4)) return 'resonance';
        if (evtDone(s, 'lumie_edel') || sc || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (isMet(s, 'lumie') && isMet(s, 'edel'))) return 'wary';
        return 'tension';
      },
    },
    {
      id: 'bolt_sepia', a: 'bolt', b: 'sepia', title: '색채의 회로',
      shortEff: '회색 공방 부녀 서사 해금',
      trustEff: '볼트가 기체 번호 대신 이름을 불러 준다',
      resEff: '색유리 등불 아래 노을과 바다색이 세피아의 기억에 영구 저장된다.',
      history: '봉납탑을 설계한 죄책감에 갇힌 기공사 볼트와, 그가 만든 자동인형 N-07 세피아. 두 사람은 회색 공방에서 진짜 색을 찾고 있었다.',
      tensionDesc: '볼트는 쓸데없는 감정을 연료 낭비라 꾸짖고, 세피아는 왜 하늘이 회색뿐인지 묻는다.',
      waryDesc: '도면 귀퉁이에 적힌 「딸에게」라는 세 글자가 두 사람의 회로를 따뜻하게 이었다.',
      trustDesc: '색유리 등불이 밝혀진 순간, 볼트는 비로소 N-07이 아닌 세피아라는 이름을 불렀다.',
      resDesc: '기공과 마음이 맞닿아, 함께 진짜 바다와 노을을 보러 가는 약속이 영구 저장되었다.',
      condText: '신뢰: 두 인연 ♥2 또는 그레이 등불 장면 완료 / 공명: 합산 ♥6 또는 장면+♥4',
      hint: '그레이 공방 북동쪽 굴뚝 옆에서 색유리 등불을 함께 켜 보자.',
      evalState(s) {
        const bA = bondOf(s, 'bolt'), bB = bondOf(s, 'sepia');
        const fl = (s && s.flags) || {};
        const sc = !!(fl['scene:cx_gray_color'] || (s && s.castSeen && s.castSeen.cx_gray_color));
        if ((bA >= 3 && bB >= 3 && bA + bB >= 6) || (sc && bA + bB >= 4)) return 'resonance';
        if (evtDone(s, 'bolt_sepia') || sc || (bA >= 2 && bB >= 2)) return 'trust';
        if (bA + bB >= 2 || (isMet(s, 'bolt') && isMet(s, 'sepia'))) return 'wary';
        return 'tension';
      },
    },
  ];

  const ALL_PAIRS = PAIRS.concat(EXTRA_PAIRS);
  const ALL_PAIR_MAP = {};
  ALL_PAIRS.forEach((p) => { ALL_PAIR_MAP[p.id] = p; });

  /* ───────── 21인 2링 섹터 배치 (내곽 핵심 7인 R=148 + 외곽 14인 RX=370, RY=224) ───────── */
  const ALL_NODES = [
    /* 내곽 링 (핵심 동행 · 멘토 7인, R=148, r=22) */
    { id: 'serin',    ring: 'inner', r: 22, angle: -82,  filterCat: 'dawn',    group: 'core',    role: '세 번째 그릇',     region: '천휘' },
    { id: 'evelyn',   ring: 'inner', r: 22, angle: -28,  filterCat: 'dawn',    group: 'major',   role: '약초꾼 할머니',    region: '그린' },
    { id: 'volkan',   ring: 'inner', r: 22, angle: 24,   filterCat: 'dawn',    group: 'major',   role: '불꽃 대장장이',    region: '레드' },
    { id: 'toria',    ring: 'inner', r: 22, angle: 76,   filterCat: 'dawn',    group: 'major',   role: '하늘다람쥐 단짝',  region: '그린' },
    { id: 'noah',     ring: 'inner', r: 22, angle: 128,  filterCat: 'dawn',    group: 'major',   role: '빛바램병 소년',    region: '그린' },
    { id: 'lea',      ring: 'inner', r: 22, angle: 176,  filterCat: 'dawn',    group: 'major',   role: '새벽단 단장',      region: '레드' },
    { id: 'cassian',  ring: 'inner', r: 22, angle: -134, filterCat: 'order',   group: 'major',   role: '카이론의 제자',    region: '블루' },
    /* 외곽 타원 링 (조력자 · 기사단 · 사천왕 · 적대 세력 14인, RX=370, RY=224, r=20) */
    { id: 'kairon',   ring: 'outer', r: 20, angle: -102, filterCat: 'hostile', group: 'core',    role: '이리스의 패자',    region: '천휘' },
    { id: 'graus',    ring: 'outer', r: 20, angle: -126, filterCat: 'hostile', group: 'faction', role: '기사단 부단장',    region: '왕성' },
    { id: 'lumie',    ring: 'outer', r: 20, angle: -152, filterCat: 'hostile', group: 'major',   role: '하양의 사천왕',    region: '화이트' },
    { id: 'rud',      ring: 'outer', r: 20, angle: -176, filterCat: 'order',   group: 'faction', role: '기사단 견습',      region: '레드' },
    { id: 'vera',     ring: 'outer', r: 20, angle: 158,  filterCat: 'dawn',    group: 'faction', role: '라벤더원 교수',    region: '퍼플' },
    { id: 'viola',    ring: 'outer', r: 20, angle: 134,  filterCat: 'dawn',    group: 'major',   role: '라벤더 학원 수석', region: '퍼플' },
    { id: 'luce',     ring: 'outer', r: 20, angle: 110,  filterCat: 'dawn',    group: 'major',   role: '등대지기 소녀',    region: '블루' },
    { id: 'lyra',     ring: 'outer', r: 20, angle: 84,   filterCat: 'dawn',    group: 'major',   role: '떠돌이 음유시인',  region: '블랙' },
    { id: 'nocturne', ring: 'outer', r: 20, angle: 58,   filterCat: 'hostile', group: 'major',   role: '검정의 사천왕',    region: '블랙' },
    { id: 'midnight', ring: 'outer', r: 20, angle: 34,   filterCat: 'dawn',    group: 'major',   role: '밤의 정보상',      region: '블랙' },
    { id: 'bolt',     ring: 'outer', r: 20, angle: 10,   filterCat: 'dawn',    group: 'support', role: '회색의 기공사',    region: '그레이', alias: 'volt' },
    { id: 'pika',     ring: 'outer', r: 20, angle: -16,  filterCat: 'dawn',    group: 'faction', role: '그늘 참새단 두목', region: '옐로' },
    { id: 'goldy',    ring: 'outer', r: 20, angle: -42,  filterCat: 'hostile', group: 'faction', role: '노랑의 사천왕',    region: '옐로' },
    { id: 'yana',     ring: 'outer', r: 20, angle: -66,  filterCat: 'dawn',    group: 'faction', role: '모래바다 길잡이',  region: '옐로' },
  ];
  const ALL_NODE_MAP = {};
  ALL_NODES.forEach((n) => { ALL_NODE_MAP[n.id] = n; });

  /* ───────── 공개 계산 API ───────── */
  function stateOf(s, pairId) {
    s = s || S() || {};
    const p = ALL_PAIR_MAP[pairId];
    if (!p) return 'tension';
    return p.evalState(s);
  }
  function allStates(s) {
    s = s || S() || {};
    const out = {};
    for (const p of PAIRS) out[p.id] = p.evalState(s);
    return out;
  }
  function allPairStates(s) {
    s = s || S() || {};
    const out = {};
    for (const p of ALL_PAIRS) out[p.id] = p.evalState(s);
    return out;
  }
  function pairInfo(s, pairId) {
    s = s || S() || {};
    const p = ALL_PAIR_MAP[pairId];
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
      history: p.history || p.tensionDesc,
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
    const p = ALL_PAIR_MAP[pairId];
    if (!p) return { stage: 0, pct: 0, nextText: '' };
    const st = p.evalState(s);
    const bA = bondOf(s, p.a), bB = bondOf(s, p.b), sum = bA + bB;
    const ev = evtDone(s, p.id);
    if (st === 'resonance') return { stage: 3, pct: 100, nextText: '최고 단계 「공명 · 동맹」 달성' };
    if (st === 'trust') {
      const pct = Math.min(96, 66 + Math.round((Math.min(6, sum) / 6) * 20) + (ev ? 10 : 0));
      return { stage: 2, pct, nextText: '다음: 공명 — 합산 인연 ' + Math.min(6, sum) + '/6' + (ev ? ' (중재 완료)' : ' · 중재 또는 심화 대화') };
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

  /* ───────── 초상세 인터랙티브 관계도 UI (rev p7 · Fog-of-War · 2링 · 장애물 회피 베지어) ───────── */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const VB_W = 920, VB_H = 560;
  const CX = 460, CY = 280, HERO_R = 34;
  const INNER_R = 148, OUTER_RX = 370, OUTER_RY = 224;
  const TRIM_GAP = 7;
  const OBS_PAD = 14;

  let selectedNodeId = 'hero';
  let selectedPairId = null;
  let activeFilter = 'all';
  let activeInspectorTab = 'profile';
  let hoveredNodeId = null;
  let hoveredPairId = null;

  const FILTERS = [
    { id: 'all',      label: '전체' },
    { id: 'dawn',     label: '여명·동료' },
    { id: 'order',    label: '질서·기사단' },
    { id: 'hostile',  label: '사천왕·적대' },
    { id: 'conflict', label: '갈등 중' },
    { id: 'resolved', label: '해결됨' },
  ];

  const INSPECTOR_TABS = [
    { id: 'profile',   label: '인물 프로필' },
    { id: 'links',     label: '얽힌 인연망' },
    { id: 'chronicle', label: '관계 연대기' },
  ];

  function nodePosOf(n) {
    const rad = (n.angle * Math.PI) / 180;
    if (n.ring === 'inner') {
      return {
        x: Math.round(CX + Math.cos(rad) * INNER_R),
        y: Math.round(CY + Math.sin(rad) * INNER_R),
        r: n.r || 22,
      };
    }
    return {
      x: Math.round(CX + Math.cos(rad) * OUTER_RX),
      y: Math.round(CY + Math.sin(rad) * OUTER_RY),
      r: n.r || 20,
    };
  }

  function quadPt(p0x, p0y, cx, cy, p1x, p1y, t) {
    const u = 1 - t;
    return {
      x: u * u * p0x + 2 * u * t * cx + t * t * p1x,
      y: u * u * p0y + 2 * u * t * cy + t * t * p1y,
    };
  }

  function trimSegment(x0, y0, r0, x1, y1, r1, gap) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.max(0.001, Math.hypot(dx, dy));
    const ux = dx / len, uy = dy / len;
    const maxTotal = Math.max(0, len - 4);
    let d0 = r0 + gap, d1 = r1 + gap;
    if (d0 + d1 > maxTotal) {
      const k = maxTotal / Math.max(0.001, d0 + d1);
      d0 *= k;
      d1 *= k;
    }
    return {
      x1: Math.round((x0 + ux * d0) * 10) / 10,
      y1: Math.round((y0 + uy * d0) * 10) / 10,
      x2: Math.round((x1 - ux * d1) * 10) / 10,
      y2: Math.round((y1 - uy * d1) * 10) / 10,
    };
  }

  function trimBezierEnds(p1, p2, cx, cy, r1, r2) {
    const t1x = cx - p1.x, t1y = cy - p1.y;
    const t2x = cx - p2.x, t2y = cy - p2.y;
    const l1 = Math.hypot(t1x, t1y);
    const l2 = Math.hypot(t2x, t2y);
    const fdx = p2.x - p1.x, fdy = p2.y - p1.y;
    const flen = Math.max(0.001, Math.hypot(fdx, fdy));
    const ux1 = l1 > 1 ? t1x / l1 : fdx / flen;
    const uy1 = l1 > 1 ? t1y / l1 : fdy / flen;
    const ux2 = l2 > 1 ? t2x / l2 : -fdx / flen;
    const uy2 = l2 > 1 ? t2y / l2 : -fdy / flen;

    const maxTotal = Math.max(0, flen - 4);
    let d1 = r1 + TRIM_GAP, d2 = r2 + TRIM_GAP;
    if (d1 + d2 > maxTotal && l1 > 1 && l2 > 1) {
      const k = maxTotal / Math.max(0.001, d1 + d2);
      d1 = Math.max(r1 + 2, d1 * k);
      d2 = Math.max(r2 + 2, d2 * k);
    }
    return {
      x1: Math.round((p1.x + ux1 * d1) * 10) / 10,
      y1: Math.round((p1.y + uy1 * d1) * 10) / 10,
      x2: Math.round((p2.x + ux2 * d2) * 10) / 10,
      y2: Math.round((p2.y + uy2 * d2) * 10) / 10,
    };
  }

  /* 장애물 회피 베지어 라우터 (주인공 및 제3 표시 노드 원 r+14px 검사) */
  function routePairCurve(p1, p2, obstacles, heroPos) {
    const r1 = p1 && p1.r != null ? p1.r : 20;
    const r2 = p2 && p2.r != null ? p2.r : 20;
    const hc = heroPos || { x: CX, y: CY, r: HERO_R };
    const hr = hc.r != null ? hc.r : HERO_R;

    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
    let nx = -dy / len, ny = dx / len;

    // 기본 부호가 중앙 주인공 바깥쪽을 향하도록 설정
    const vx = mx - hc.x, vy = my - hc.y;
    if (vx * nx + vy * ny < 0) {
      nx = -nx;
      ny = -ny;
    }

    // 검사할 장애물 목록 (양 끝점 제외)
    const obsList = [];
    const samePt = (a, b) => (a && b && ((a.id && b.id && a.id === b.id) || Math.hypot(a.x - b.x, a.y - b.y) < 4));
    if (hc && !samePt(hc, p1) && !samePt(hc, p2)) {
      obsList.push({ x: hc.x, y: hc.y, r: hr });
    }
    if (Array.isArray(obstacles)) {
      for (const o of obstacles) {
        if (!o || samePt(o, p1) || samePt(o, p2)) continue;
        obsList.push({ x: o.x, y: o.y, r: o.r != null ? o.r : 20 });
      }
    }

    // 바깥쪽 완만한 곡선부터 점차 강하게, 반대 부호도 비교
    const bends = [0.16, 0.28, 0.42, 0.56, 0.72, 0.90, -0.18, -0.32, -0.48, -0.66, -0.84, 1.12, -1.12, 0.06];
    let best = null;

    for (let i = 0; i < bends.length; i++) {
      const b = bends[i];
      const maxOff = Math.min(240, Math.max(46, len * Math.abs(b)));
      const off = maxOff * (b >= 0 ? 1 : -1);
      const rawCx = mx + nx * off;
      const rawCy = my + ny * off;
      const cx = Math.round(Math.max(24, Math.min(VB_W - 24, rawCx)) * 10) / 10;
      const cy = Math.round(Math.max(24, Math.min(VB_H - 24, rawCy)) * 10) / 10;

      const ends = trimBezierEnds(p1, p2, cx, cy, r1, r2);
      // 9개 샘플점(t = 0.1 .. 0.9) 충돌 검사
      let collisionCount = 0;
      let oobCount = 0;
      let penSum = 0;
      for (let k = 1; k <= 9; k++) {
        const pt = quadPt(ends.x1, ends.y1, cx, cy, ends.x2, ends.y2, k / 10);
        if (pt.x < 16 || pt.x > VB_W - 16 || pt.y < 16 || pt.y > VB_H - 16) oobCount++;
        for (let j = 0; j < obsList.length; j++) {
          const ob = obsList[j];
          const lim = ob.r + OBS_PAD;
          const dist = Math.hypot(pt.x - ob.x, pt.y - ob.y);
          if (dist < lim) {
            collisionCount++;
            penSum += (lim - dist);
          }
        }
      }

      const mid = quadPt(ends.x1, ends.y1, cx, cy, ends.x2, ends.y2, 0.5);
      const score = collisionCount * 10000 + oobCount * 1200 + penSum * 20 + Math.abs(b) * 18 + (b < 0 ? 6 : 0);

      if (!best || score < best.score) {
        best = {
          d: 'M ' + ends.x1 + ' ' + ends.y1 + ' Q ' + cx + ' ' + cy + ' ' + ends.x2 + ' ' + ends.y2,
          x1: ends.x1, y1: ends.y1,
          x2: ends.x2, y2: ends.y2,
          cx, cy,
          lx: Math.round(mid.x * 10) / 10,
          ly: Math.round(mid.y * 10) / 10,
          collisionCount,
          score,
        };
      }
      if (collisionCount === 0 && oobCount === 0 && i === 0) break;
    }

    return {
      d: best.d,
      x1: best.x1, y1: best.y1,
      x2: best.x2, y2: best.y2,
      cx: best.cx, cy: best.cy,
      lx: best.lx, ly: best.ly,
      collisionCount: best.collisionCount,
    };
  }

  /* 현재 세이브 기준 Fog-of-War가 적용된 표시 그래프 반환 (QA 검증 및 렌더링 공용) */
  function visibleGraph(s) {
    s = s || S() || {};
    const heroNm = (s && s.name) || '아린';
    const hero = { id: 'hero', x: CX, y: CY, r: HERO_R, name: heroNm };
    const states = allPairStates(s);
    const nodes = [];
    const visMap = {};

    for (const n of ALL_NODES) {
      if (!isMet(s, n.id)) continue;
      const p = nodePosOf(n);
      const info = castInfo(n.id);
      const bv = bondOf(s, n.id);
      const spoke = trimSegment(CX, CY, HERO_R, p.x, p.y, p.r, TRIM_GAP);
      const item = {
        id: n.id,
        x: p.x,
        y: p.y,
        r: p.r,
        ring: n.ring,
        angle: n.angle,
        filterCat: n.filterCat || (CHAR_META[n.id] && CHAR_META[n.id].filterCat) || 'dawn',
        role: n.role,
        region: n.region,
        name: info.name,
        color: info.color || '#f0cc6e',
        bond: bv,
        spokeX1: spoke.x1,
        spokeY1: spoke.y1,
        spokeX2: spoke.x2,
        spokeY2: spoke.y2,
        spokeD: 'M ' + spoke.x1 + ' ' + spoke.y1 + ' L ' + spoke.x2 + ' ' + spoke.y2,
      };
      nodes.push(item);
      visMap[n.id] = item;
    }

    const edges = [];
    for (const pair of ALL_PAIRS) {
      const idA = aliasId(pair.a), idB = aliasId(pair.b);
      if (!isMet(s, idA) || !isMet(s, idB)) continue;
      const nA = visMap[idA], nB = visMap[idB];
      if (!nA || !nB) continue; // ALL_NODES 밖 인물은 SVG 고아 선 방지
      const obs = nodes.filter((nd) => nd.id !== idA && nd.id !== idB);
      const geom = routePairCurve(nA, nB, obs, hero);
      const st = states[pair.id] || 'tension';
      edges.push({
        id: pair.id,
        a: idA,
        b: idB,
        title: pair.title,
        state: st,
        d: geom.d,
        x1: geom.x1, y1: geom.y1,
        x2: geom.x2, y2: geom.y2,
        cx: geom.cx, cy: geom.cy,
        lx: geom.lx, ly: geom.ly,
        collisionCount: geom.collisionCount,
      });
    }

    return {
      nodes,
      edges,
      hero,
      metCount: nodes.length,
      totalNodes: ALL_NODES.length,
      edgeCount: edges.length,
      totalEdges: ALL_PAIRS.length,
    };
  }

  function injectStyle() {
    if (typeof document === 'undefined' || !document.head || document.getElementById('relweb-style-p7')) return;
    ['relweb-style', 'relweb-style-p5'].forEach((oid) => {
      const old = document.getElementById(oid);
      if (old && old.remove) old.remove();
    });
    const st = document.createElement('style');
    st.id = 'relweb-style-p7';
    st.textContent = [
      '.rw-root{display:flex;flex-direction:column;gap:12px;color:#f4ecdc;}',
      '.rw-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-radius:12px;background:linear-gradient(135deg,rgba(28,21,46,0.95),rgba(12,9,22,0.97));box-shadow:inset 0 0 0 1px rgba(240,204,110,0.34);}',
      '.rw-head-title b{display:block;font-size:16px;color:#f5d57c;letter-spacing:0.06em;font-weight:normal;}',
      '.rw-head-title small{display:block;font-size:12px;color:#b8aec8;margin-top:2px;}',
      '.rw-stats{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}',
      '.rw-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:11.5px;background:rgba(0,0,0,0.38);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.24);color:#ece2cf;white-space:nowrap;}',
      '.rw-dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none;}',
      '.rw-legend-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:8px 14px;border-radius:10px;background:rgba(14,10,24,0.86);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.2);font-size:11.5px;color:#d6cde6;}',
      '.rw-leg-item{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;}',
      '.rw-leg-sw{width:24px;height:0;display:inline-block;border-top:2.4px solid #f0cc6e;}',
      '.rw-leg-sw.dash{border-top-style:dashed;}',
      '.rw-leg-sw.dot{border-top-style:dotted;}',
      '.rw-leg-sw.glow{box-shadow:0 0 7px #6fd8ff;}',
      '.rw-leg-sw.tier{height:4px;border-top:0;border-radius:3px;background:linear-gradient(90deg,rgba(200,190,220,0.45),#f0cc6e,#6fd8ff);}',
      '.rw-filters{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}',
      '.rw-fbtn{border:0;cursor:pointer;padding:6px 13px;border-radius:999px;font-family:inherit;font-size:12.5px;color:#c9bfd8;background:rgba(255,255,255,0.045);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.22);transition:all .14s ease;}',
      '.rw-fbtn:hover{color:#fff4d8;background:rgba(240,204,110,0.12);}',
      '.rw-fbtn.on{color:#161006;background:linear-gradient(180deg,#fff0b8,#f0cc6e);box-shadow:0 0 12px rgba(240,204,110,0.38);}',
      '.rw-graph-wrap{position:relative;border-radius:14px;overflow:hidden;padding:8px;background:radial-gradient(ellipse at 50% 48%,#22183f 0%,#0d0919 64%,#06040c 100%);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.36),0 12px 30px rgba(0,0,0,0.54);}',
      '.rw-svg{display:block;width:100%;height:auto;max-height:560px;user-select:none;}',
      '.rw-node,.rw-edge-hit{cursor:pointer;outline:none;}',
      '.rw-node:focus-visible .rw-ring-sel{opacity:1!important;}',
      '.rw-node:hover .rw-node-halo{opacity:0.95;}',
      '.rw-edge-res{animation:rwPulse 2.6s ease-in-out infinite;}',
      '@keyframes rwPulse{0%,100%{stroke-opacity:0.88;}50%{stroke-opacity:1;filter:drop-shadow(0 0 5px #6fd8ff);}}',
      '.rw-empty{margin:4px 6px 6px;padding:18px 20px;border-radius:12px;text-align:center;background:linear-gradient(180deg,rgba(26,19,44,0.92),rgba(12,9,22,0.94));box-shadow:inset 0 0 0 1px rgba(240,204,110,0.28);display:flex;flex-direction:column;gap:6px;align-items:center;}',
      '.rw-empty b{font-weight:normal;font-size:15px;color:#f5d57c;}',
      '.rw-empty p{margin:0;font-size:13px;color:#d6cde6;line-height:1.55;}',
      '.rw-empty small{font-size:11.5px;color:#a99fc2;}',
      '.rw-detail{border-radius:13px;padding:15px 17px;background:linear-gradient(180deg,rgba(26,19,44,0.96),rgba(13,10,24,0.98));box-shadow:inset 0 0 0 1px rgba(240,204,110,0.34),0 8px 22px rgba(0,0,0,0.4);display:flex;flex-direction:column;gap:12px;}',
      '.rw-subtabs{display:flex;flex-wrap:wrap;gap:6px;border-bottom:1px solid rgba(240,204,110,0.2);padding-bottom:8px;}',
      '.rw-stab{border:0;cursor:pointer;padding:6px 14px;border-radius:9px;font-family:inherit;font-size:12.5px;color:#c9bfd8;background:rgba(255,255,255,0.04);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.18);transition:all .14s ease;}',
      '.rw-stab:hover{color:#fff4d8;background:rgba(240,204,110,0.1);}',
      '.rw-stab.on{color:#161006;background:linear-gradient(180deg,#ffefb4,#e8c058);box-shadow:0 0 10px rgba(240,204,110,0.32);}',
      '.rw-det-top{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap;}',
      '.rw-det-face{flex:none;width:100px;height:100px;border-radius:14px;background:radial-gradient(circle at 50% 35%,rgba(80,66,110,0.38),rgba(6,4,12,0.88));box-shadow:inset 0 0 0 1.8px rgba(240,204,110,0.48),0 6px 14px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;overflow:hidden;}',
      '.rw-det-face canvas{width:96px;height:96px;image-rendering:pixelated;display:block;}',
      '.rw-det-meta{flex:1;min-width:220px;display:flex;flex-direction:column;gap:5px;}',
      '.rw-det-name{font-size:17px;color:#fff4d8;display:flex;align-items:center;flex-wrap:wrap;gap:7px;}',
      '.rw-det-sub{font-size:13px;color:#cfc5e2;line-height:1.58;}',
      '.rw-det-tags{display:flex;flex-wrap:wrap;gap:5px;font-size:11.5px;color:#dfd4f0;}',
      '.rw-det-tag{padding:2px 8px;border-radius:6px;background:rgba(255,255,255,0.055);box-shadow:inset 0 0 0 1px rgba(255,255,255,0.13);}',
      '.rw-det-boon{font-size:12.5px;color:#f2d27a;line-height:1.5;}',
      '.rw-quote-box{padding:10px 13px;border-radius:10px;background:rgba(240,204,110,0.06);border-left:3px solid #f0cc6e;font-size:13px;color:#fff4e0;line-height:1.58;}',
      '.rw-quote-box small{display:block;font-size:11px;color:#d6b974;margin-bottom:3px;}',
      '.rw-pbar{position:relative;height:7px;border-radius:5px;background:rgba(0,0,0,0.55);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.22);overflow:hidden;margin-top:4px;}',
      '.rw-pbar i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;transition:width .2s ease;}',
      '.rw-det-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;}',
      '.rw-subbox{padding:11px 13px;border-radius:10px;background:rgba(0,0,0,0.32);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.18);font-size:12.5px;line-height:1.58;display:flex;flex-direction:column;gap:6px;}',
      '.rw-subbox h5{margin:0;font-size:12px;font-weight:normal;letter-spacing:0.06em;color:#e4c778;}',
      '.rw-pair-row{padding:9px 10px;border-radius:9px;background:rgba(255,255,255,0.035);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.16);display:flex;flex-direction:column;gap:5px;}',
      '.rw-pair-row-h{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;}',
      '.rw-badge-btn{border:0;cursor:pointer;padding:4px 10px;border-radius:999px;font-size:11.5px;color:#f4ecdc;font-family:inherit;display:inline-flex;align-items:center;gap:5px;transition:transform .12s ease,filter .12s ease;}',
      '.rw-badge-btn:hover{transform:translateY(-1px);filter:brightness(1.12);}',
      '.rw-focus-duo{display:grid;grid-template-columns:100px 1fr 100px;gap:14px;align-items:center;}',
      '.rw-focus-mid{text-align:center;display:flex;flex-direction:column;gap:5px;align-items:center;}',
      '.rw-focus-mid b{font-weight:normal;font-size:16.5px;color:#fff4d8;}',
      '.rw-scene-chip{padding:6px 9px;border-radius:8px;background:rgba(255,255,255,0.035);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.18);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;}',
      '.rw-scene-chip.done{background:rgba(111,216,255,0.09);box-shadow:inset 0 0 0 1px rgba(111,216,255,0.44);}',
      '.rw-chr-item{padding:8px 10px;border-radius:8px;background:rgba(255,255,255,0.03);border-left:2.5px solid #f0cc6e;display:flex;flex-direction:column;gap:3px;}',
      '.rw-chr-item b{font-weight:normal;color:#fff2d0;font-size:12.5px;}',
      '.rw-chr-item small{color:#b8aec8;font-size:11.5px;line-height:1.45;}',
      '.rw-pairs-title{display:flex;align-items:center;gap:8px;font-size:13px;color:#f0cc6e;letter-spacing:0.06em;margin-top:4px;}',
      '.rw-pairs-title::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(240,204,110,0.4),transparent);}',
      '.rw-pairs{display:grid;grid-template-columns:repeat(auto-fit,minmax(285px,1fr));gap:9px;}',
      '.rw-pcard{padding:11px 13px;border-radius:11px;background:linear-gradient(180deg,rgba(255,255,255,0.042),rgba(255,255,255,0.014));box-shadow:inset 0 0 0 1px rgba(240,204,110,0.22);cursor:pointer;transition:transform .12s ease,box-shadow .12s ease;display:flex;flex-direction:column;gap:5px;}',
      '.rw-pcard:hover{transform:translateY(-1px);box-shadow:inset 0 0 0 1px rgba(240,204,110,0.52),0 6px 16px rgba(0,0,0,0.36);}',
      '.rw-pcard.active{box-shadow:inset 0 0 0 1.6px rgba(111,216,255,0.72),0 0 16px rgba(111,216,255,0.18);}',
      '.rw-pcard-h{display:flex;align-items:center;justify-content:space-between;gap:8px;}',
      '.rw-pcard-h b{font-weight:normal;font-size:14px;color:#fff6e2;}',
      '.rw-pcard-names{font-size:12px;color:#c8bedc;}',
      '.rw-pcard-q{font-size:12px;color:#efe5d0;background:rgba(0,0,0,0.24);padding:5px 8px;border-radius:6px;line-height:1.45;}',
      '.rw-pcard-eff{font-size:12px;line-height:1.45;}',
      '.rw-pcard-hint{font-size:11.5px;color:#d6b974;line-height:1.4;}',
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
    const out = [];
    const seenIds = new Set();
    const real = aliasId(id);
    if (G.ensembleScenes && typeof G.ensembleScenes.scenesFor === 'function') {
      try {
        for (const sc of (G.ensembleScenes.scenesFor(real, s) || [])) {
          if (sc && !seenIds.has(sc.id)) { seenIds.add(sc.id); out.push(sc); }
        }
      } catch (_) { /* 안전 무시 */ }
    }
    if (G.castLife && typeof G.castLife.scenesFor === 'function') {
      try {
        for (const sc of (G.castLife.scenesFor(real, s) || [])) {
          if (sc && !seenIds.has(sc.id)) { seenIds.add(sc.id); out.push(sc); }
        }
      } catch (_) { /* 안전 무시 */ }
    }
    return out;
  }
  function allScenesCount(s) {
    const fl = (s && s.flags) || {};
    const cs = (s && s.castSeen) || {};
    const listA = (G.ensembleScenes && Array.isArray(G.ensembleScenes.SCENES)) ? G.ensembleScenes.SCENES : [];
    const listB = (G.castLife && Array.isArray(G.castLife.SCENES)) ? G.castLife.SCENES : [];
    const seen = new Set();
    let done = 0, total = 0;
    for (const sc of listA.concat(listB)) {
      if (!sc || seen.has(sc.id)) continue;
      seen.add(sc.id);
      total++;
      if (fl['scene:' + sc.id] || cs[sc.id]) done++;
    }
    return { done, total };
  }
  function filterCatOfNode(nid) {
    const real = aliasId(nid);
    const n = ALL_NODE_MAP[real];
    if (n && n.filterCat) return n.filterCat;
    const cm = CHAR_META[real];
    if (cm && cm.filterCat) return cm.filterCat;
    return cm && cm.cat === 'faction' ? 'order' : 'dawn';
  }
  function nodeMatchesFilter(nid, s, filterId) {
    if (filterId === 'all' || nid === 'hero') return true;
    const real = aliasId(nid);
    if (filterId === 'dawn' || filterId === 'order' || filterId === 'hostile') {
      return filterCatOfNode(real) === filterId;
    }
    const rel = ALL_PAIRS.filter((p) => (aliasId(p.a) === real || aliasId(p.b) === real) && isMet(s, p.a) && isMet(s, p.b));
    if (filterId === 'resolved') return rel.some((p) => { const st = stateOf(s, p.id); return st === 'trust' || st === 'resonance'; });
    if (filterId === 'conflict') return rel.some((p) => { const st = stateOf(s, p.id); return st === 'tension' || st === 'wary'; });
    return true;
  }
  function pairMatchesFilter(pair, state, filterId) {
    if (filterId === 'all') return true;
    if (filterId === 'resolved') return state === 'trust' || state === 'resonance';
    if (filterId === 'conflict') return state === 'tension' || state === 'wary';
    if (filterId === 'dawn' || filterId === 'order' || filterId === 'hostile') {
      return filterCatOfNode(pair.a) === filterId || filterCatOfNode(pair.b) === filterId;
    }
    return true;
  }
  function giftHintFor(nid) {
    const real = aliasId(nid);
    const cm = CHAR_META[real] || {};
    if (G.relReact && typeof G.relReact.getGiftCatalog === 'function') {
      try {
        const cat = G.relReact.getGiftCatalog() || [];
        const favs = cat.filter((g) => Array.isArray(g.favOf) && g.favOf.includes(real)).map((g) => g.name);
        const likes = cat.filter((g) => Array.isArray(g.likeOf) && g.likeOf.includes(real)).map((g) => g.name);
        if (favs.length) return '최애: ' + favs.join(', ') + (likes.length ? ' · 호감: ' + likes.slice(0, 3).join(', ') : '');
        if (likes.length) return '호감: ' + likes.slice(0, 3).join(', ');
      } catch (_) { /* 폴백 */ }
    }
    return cm.giftHint || '정성이 담긴 물건이나 지역 특산품';
  }
  function tierInfoFor(s, nid) {
    const real = aliasId(nid);
    if (G.relReact && typeof G.relReact.tierOf === 'function') {
      try { return G.relReact.tierOf(s, real); } catch (_) { /* 폴백 */ }
    }
    const bv = bondOf(s, real);
    const t = bv >= 6 ? 4 : bv >= 4 ? 3 : bv >= 2 ? 2 : isMet(s, real) ? 1 : 0;
    const labels = ['낯섦', '안면', '신뢰', '깊은 유대', '서약'];
    const cols = ['#968ea8', '#a4c8ec', '#f0cc6e', '#ff9ec4', '#6fd8ff'];
    return { tier: t, label: labels[t], bond: bv, color: cols[t], tense: false };
  }
  function profileDepthOf(nid) {
    if (G.castDepth && typeof G.castDepth.profileOf === 'function') {
      try { return G.castDepth.profileOf(aliasId(nid)) || null; } catch (_) { return null; }
    }
    return null;
  }
  function chronicleForChar(s, nid) {
    const list = (s && Array.isArray(s.chronicle)) ? s.chronicle : [];
    const real = aliasId(nid);
    const info = castInfo(real);
    const sn = shortName(real);
    const relPairIds = ALL_PAIRS
      .filter((p) => (aliasId(p.a) === real || aliasId(p.b) === real) && isMet(s, p.a) && isMet(s, p.b))
      .map((p) => p.id);
    return list.filter((e) => {
      if (!e) return false;
      const eid = String(e.id || '');
      const text = (String(e.title || '') + ' ' + String(e.outcome || '') + ' ' + eid).toLowerCase();
      if (eid.includes(real) || relPairIds.some((pid) => eid.includes(pid))) return true;
      if (info.name && text.includes(info.name.toLowerCase())) return true;
      if (sn && sn.length >= 2 && text.includes(sn.toLowerCase())) return true;
      return false;
    });
  }
  function nodeSummaryText(s, nodeId, metCount, edgeCount) {
    if (nodeId === 'hero') {
      const ev = endingVars(s);
      const r = (s && s.route) || {};
      const lines = [
        '진영 성향: 새벽 ' + (r.dawn || 0) + ' · 질서 ' + (r.order || 0) + ' · 밤 ' + (r.night || 0),
        '발견 인연: ' + metCount + ' / ' + ALL_NODES.length + '인 · ' + edgeCount + ' / ' + ALL_PAIRS.length + '쌍',
        '핵심 시너지: ' + ev.trustOrBetterCount + ' / ' + PAIRS.length + '쌍 (공명 ' + ev.resonanceCount + '쌍)',
      ];
      if (ST.temperamentNote) {
        const tn = ST.temperamentNote(s);
        if (tn) lines.push(stripMarkup(tn));
      }
      return lines;
    }
    const bv = bondOf(s, nodeId);
    const met = isMet(s, nodeId);
    const hearts = bv > 0 ? '♥'.repeat(Math.min(5, bv)) + (bv > 5 ? '+' + (bv - 5) : '') : '없음';
    let boon = '';
    if (ST.bondDesc) {
      const raw = ST.bondDesc(aliasId(nodeId), bv);
      if (raw) boon = raw;
    }
    if (!boon) boon = bv >= 4 ? '[y]인연 ★2 활성[/]' : bv >= 2 ? '[g]인연 ★1 활성[/]' : '[s]대화와 선물, 중재로 인연을 깊게 이어 보자.[/]';
    return { bv, met, hearts, boon };
  }

  function renderPairFocus(detEl, s, pairId, onSelectNode, onSelectPair) {
    detEl.innerHTML = '';
    const pi = pairInfo(s, pairId);
    if (!pi) return;
    if (!isMet(s, pi.a) || !isMet(s, pi.b)) {
      renderDetailCard(detEl, s, 'hero', onSelectNode, onSelectPair);
      return;
    }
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
      + '<div style="font-size:12.5px;color:#cfc6e0">' + esc(shortName(pi.a)) + ' (♥' + pi.bondA + ') ↔ ' + esc(shortName(pi.b)) + ' (♥' + pi.bondB + ')</div>'
      + '<div class="rw-pbar" style="width:100%;max-width:320px"><i style="width:' + prog.pct + '%;background:' + sm.color + '"></i></div>'
      + '<div style="font-size:11.5px;color:#b8aec8">' + esc(prog.nextText) + '</div>';

    const faceB = document.createElement('div'); faceB.className = 'rw-det-face';
    faceB.style.boxShadow = 'inset 0 0 0 2px ' + (infoB.color || '#f0cc6e');
    faceB.style.cursor = 'pointer';
    drawPortraitInto(faceB, pi.b, shortName(pi.b).slice(0, 1), infoB.color, pi.state === 'resonance' ? 'happy' : pi.state === 'trust' ? 'smile' : 'normal');
    if (faceB.addEventListener) faceB.addEventListener('click', () => onSelectNode(aliasId(pi.b)));

    duo.appendChild(faceA); duo.appendChild(mid); duo.appendChild(faceB);
    detEl.appendChild(duo);

    const hist = document.createElement('div'); hist.className = 'rw-subbox';
    hist.innerHTML = '<h5>관계의 역사 · 현재 흐름</h5>'
      + '<div style="color:#dfd6ec">' + esc(pi.history || '') + '</div>'
      + '<div style="color:#f4ecdc">' + esc(pi.desc) + '</div>';
    detEl.appendChild(hist);

    const qGrid = document.createElement('div'); qGrid.className = 'rw-det-grid';
    const qa = document.createElement('div'); qa.className = 'rw-quote-box';
    qa.style.borderLeftColor = infoA.color || '#f0cc6e';
    qa.innerHTML = '<small>' + esc(shortName(pi.a)) + ' 속마음 → ' + esc(shortName(pi.b)) + '</small>「' + esc(pi.quotes.aToB) + '」';
    const qb = document.createElement('div'); qb.className = 'rw-quote-box';
    qb.style.borderLeftColor = infoB.color || '#f0cc6e';
    qb.innerHTML = '<small>' + esc(shortName(pi.b)) + ' 속마음 → ' + esc(shortName(pi.a)) + '</small>「' + esc(pi.quotes.bToA) + '」';
    qGrid.appendChild(qa); qGrid.appendChild(qb);
    detEl.appendChild(qGrid);

    const footGrid = document.createElement('div'); footGrid.className = 'rw-det-grid';
    const effBox = document.createElement('div'); effBox.className = 'rw-subbox';
    effBox.innerHTML = '<h5>해금 · 화해 조건 · 해결 보너스</h5>'
      + '<div style="color:' + (pi.unlocked ? sm.color : '#e2d8c8') + '"><b>보너스:</b> ' + esc(pi.activeEffect) + '</div>'
      + '<div style="color:#b8aec8">조건: ' + esc(pi.condText) + '</div>'
      + '<div style="color:#f0cc6e">' + (pi.state === 'resonance' ? '✦ 최고 공명 상태 달성' : '단서: ' + esc(pi.hint)) + '</div>';
    const navBox = document.createElement('div'); navBox.className = 'rw-subbox';
    navBox.innerHTML = '<h5>연관 인물 · 합동 장면</h5>';
    const btns = document.createElement('div'); btns.className = 'rw-filters';
    const bA = document.createElement('button'); bA.className = 'rw-badge-btn'; bA.style.background = 'rgba(255,255,255,0.08)'; bA.textContent = shortName(pi.a) + ' 프로필';
    const bB = document.createElement('button'); bB.className = 'rw-badge-btn'; bB.style.background = 'rgba(255,255,255,0.08)'; bB.textContent = shortName(pi.b) + ' 프로필';
    const bBack = document.createElement('button'); bBack.className = 'rw-badge-btn'; bBack.style.background = 'rgba(240,204,110,0.16)'; bBack.textContent = '주인공 중심으로';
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
        chip.innerHTML = '<span>' + (sc.seen ? '✦ ' : '◇ ') + esc(sc.title) + '</span><small style="color:#b2a8c8">' + esc(sc.regionName || sc.region || '') + '</small>';
        navBox.appendChild(chip);
      });
    }
    footGrid.appendChild(effBox); footGrid.appendChild(navBox);
    detEl.appendChild(footGrid);
  }

  function renderDetailCard(detEl, s, nodeId, onSelectNode, onSelectPair, vg) {
    detEl.innerHTML = '';
    const metCount = vg ? vg.metCount : ALL_NODES.filter((n) => isMet(s, n.id)).length;
    const edgeCount = vg ? vg.edgeCount : 0;

    if (nodeId === 'hero' || !isMet(s, nodeId)) {
      const ev = endingVars(s);
      const heroNm = (s && s.name) || '아린';
      const scSum = allScenesCount(s);
      const top = document.createElement('div'); top.className = 'rw-det-top';
      const face = document.createElement('div'); face.className = 'rw-det-face';
      drawPortraitInto(face, 'hero', heroNm.slice(0, 1), '#f0cc6e', 'smile');
      const meta = document.createElement('div'); meta.className = 'rw-det-meta';
      const nm = document.createElement('div'); nm.className = 'rw-det-name';
      nm.innerHTML = '<b>' + esc(heroNm) + '</b> <span class="rw-pill" style="color:#f0cc6e">중심 인연</span>'
        + '<span class="rw-pill">' + metCount + ' / ' + ALL_NODES.length + '인 · ' + edgeCount + ' / ' + ALL_PAIRS.length + '쌍</span>'
        + (scSum.total ? '<span class="rw-pill" style="color:#8ae0ff">장면 ' + scSum.done + '/' + scSum.total + '</span>' : '');
      const sub = document.createElement('div'); sub.className = 'rw-det-sub';
      sub.textContent = metCount === 0
        ? '아직 인연을 맺은 인물이 없습니다. 대륙을 걸으며 사람들을 만나면 관계도에 한 사람씩 기록됩니다.'
        : '만난 인물의 노드를 누르면 3개 탭(인물 프로필 · 얽힌 인연망 · 관계 연대기)으로 깊은 기록을 볼 수 있습니다.';
      const boon = document.createElement('div'); boon.className = 'rw-det-boon';
      boon.textContent = metCount === 0 ? '발견 현황: 0 / 21인 · 0 / 20쌍' : ev.epilogueNote;
      meta.appendChild(nm); meta.appendChild(sub); meta.appendChild(boon);
      top.appendChild(face); top.appendChild(meta);
      detEl.appendChild(top);

      const grid = document.createElement('div'); grid.className = 'rw-det-grid';
      const b1 = document.createElement('div'); b1.className = 'rw-subbox';
      b1.innerHTML = '<h5>진영 · 발견 현황</h5>' + nodeSummaryText(s, 'hero', metCount, edgeCount).map((t) => '<div>' + esc(t) + '</div>').join('');
      const b2 = document.createElement('div'); b2.className = 'rw-subbox';
      const syns = activeSynergies(s).filter((sy) => isMet(s, sy.a) && isMet(s, sy.b));
      b2.innerHTML = '<h5>활성 교차 시너지 (' + syns.length + ' / ' + PAIRS.length + ')</h5>' + (syns.length
        ? syns.map((sy) => '<div style="color:' + (sy.state === 'resonance' ? '#6fd8ff' : '#f0cc6e') + '">◆ ' + esc(sy.title) + ' — ' + esc(sy.effect) + '</div>').join('')
        : '<div style="color:#9d93b6">아직 활성화된 교차 시너지가 없습니다. 인연을 맺고 관계의 매듭을 풀어 보세요.</div>');
      grid.appendChild(b1); grid.appendChild(b2);
      detEl.appendChild(grid);
      return;
    }

    const nid = aliasId(nodeId);
    const node = ALL_NODE_MAP[nid];
    const info = castInfo(nid);
    const cm = CHAR_META[nid] || {};
    const dp = profileDepthOf(nid);
    const ns = nodeSummaryText(s, nid, metCount, edgeCount);
    const ti = tierInfoFor(s, nid);
    const rBadge = G.relReact && typeof G.relReact.badgeInfo === 'function' ? G.relReact.badgeInfo(s, nid) : null;
    const allRelPairs = ALL_PAIRS.filter((p) => aliasId(p.a) === nid || aliasId(p.b) === nid);
    const metRelPairs = allRelPairs.filter((p) => isMet(s, p.a) && isMet(s, p.b));
    const hiddenRelCount = allRelPairs.length - metRelPairs.length;
    const scenes = scenesForChar(nid, s);
    const chrItems = chronicleForChar(s, nid);

    /* 상단 초상화 헤더 */
    const top = document.createElement('div'); top.className = 'rw-det-top';
    const face = document.createElement('div'); face.className = 'rw-det-face';
    face.style.boxShadow = 'inset 0 0 0 2px ' + (info.color || '#f0cc6e');
    drawPortraitInto(face, nid, info.name.slice(0, 1), info.color, exprForBond(ns.bv));

    const meta = document.createElement('div'); meta.className = 'rw-det-meta';
    const nm = document.createElement('div'); nm.className = 'rw-det-name';
    const titleStr = (dp && dp.title) || (node ? node.role : '');
    const factionStr = (dp && dp.faction) || cm.faction || '';
    nm.innerHTML = '<b style="color:' + esc(info.color || '#fff4d8') + '">' + esc(info.name) + '</b>'
      + (titleStr ? '<span class="rw-pill">' + esc(titleStr) + '</span>' : '')
      + (factionStr ? '<span class="rw-pill" style="color:' + esc(cm.factionCol || '#f0cc6e') + '">' + esc(factionStr) + '</span>' : '')
      + '<span class="rw-pill" style="color:' + esc(ti.color) + '">Tier ' + Math.max(1, ti.tier) + ' · ' + esc(ti.label) + '</span>'
      + (rBadge && rBadge.tense ? '<span class="rw-pill" style="color:#ff8a96">' + esc(rBadge.text) + '</span>' : '')
      + '<span class="rw-pill" style="color:' + (ns.bv ? '#ff9fb0' : '#9d93b6') + '">♥ ' + ns.bv + '/5</span>';
    const sub = document.createElement('div'); sub.className = 'rw-det-sub';
    sub.textContent = (dp && dp.background) || info.desc || '여정 속에서 마주친 인물.';
    const pbar = document.createElement('div'); pbar.className = 'rw-pbar';
    pbar.innerHTML = '<i style="width:' + Math.min(100, Math.round((ns.bv / 5) * 100)) + '%;background:' + esc(ti.color || info.color || '#f0cc6e') + '"></i>';
    meta.appendChild(nm); meta.appendChild(sub); meta.appendChild(pbar);
    top.appendChild(face); top.appendChild(meta);
    detEl.appendChild(top);

    /* 3개 서브탭 바 */
    const tabBar = document.createElement('div'); tabBar.className = 'rw-subtabs';
    const tabPanel = document.createElement('div');
    tabPanel.style.cssText = 'display:flex;flex-direction:column;gap:10px;';

    function renderSubContent(tabId) {
      tabPanel.innerHTML = '';
      if (tabId === 'profile') {
        const tagList = [];
        if (cm.hometown) tagList.push('출신: ' + cm.hometown);
        if (dp && dp.personality) tagList.push('성격: ' + (Array.isArray(dp.personality) ? dp.personality.join(' · ') : dp.personality));
        else if (cm.personality) tagList.push('성격: ' + cm.personality.join(' · '));
        if (cm.hobby) tagList.push('관심: ' + cm.hobby);
        if (dp && dp.speechTone) tagList.push('말투: ' + dp.speechTone);
        if (tagList.length) {
          const tags = document.createElement('div'); tags.className = 'rw-det-tags';
          tags.innerHTML = tagList.map((t) => '<span class="rw-det-tag">' + esc(t) + '</span>').join('');
          tabPanel.appendChild(tags);
        }

        const qRow = document.createElement('div'); qRow.className = 'rw-det-grid';
        const hq = heroQuoteFor(nid, ns.bv);
        const qb = document.createElement('div'); qb.className = 'rw-quote-box';
        qb.style.borderLeftColor = info.color || '#f0cc6e';
        qb.innerHTML = '<small>주인공을 향한 평가 · 말 (인연 ♥' + ns.bv + ' 기준)</small>「' + esc(hq || info.desc || '') + '」';
        qRow.appendChild(qb);

        const secReq = cm.secretReq || 3;
        const secUnlocked = ns.bv >= secReq || !!(s && s.flags && s.flags['h2h:' + nid]);
        const secretTxt = (dp && dp.secret) || cm.secret;
        const sb = document.createElement('div'); sb.className = 'rw-subbox';
        sb.innerHTML = '<h5>숨겨진 진실</h5>' + (secUnlocked && secretTxt
          ? '<div style="color:#f4ecdc">' + esc(secretTxt) + '</div>'
          : '<div style="color:#9d93b6">인연 ♥' + secReq + ' 달성 또는 심화 대화로 숨겨진 사연을 열 수 있습니다.</div>');
        qRow.appendChild(sb);
        tabPanel.appendChild(qRow);

        const g2 = document.createElement('div'); g2.className = 'rw-det-grid';
        const effBox = document.createElement('div'); effBox.className = 'rw-subbox';
        const tierNum = Math.max(1, Math.min(4, ti.tier || 1));
        effBox.innerHTML = '<h5>인연 등급 (Tier ' + tierNum + '/4) · 전투/탐험 효과</h5>'
          + '<div style="color:' + esc(ti.color) + '">' + esc(ti.label) + (ti.tense && ti.tenseReason ? ' · 경계 사유: ' + esc(ti.tenseReason) : '') + '</div>'
          + '<div>' + fmtMarkup(ns.boon) + '</div>'
          + (dp && dp.battleNote ? '<div style="color:#c8bedc">' + esc(dp.battleNote) + '</div>' : '');

        const giftBox = document.createElement('div'); giftBox.className = 'rw-subbox';
        giftBox.innerHTML = '<h5>선호 선물 힌트 · 합동 장면</h5>'
          + '<div style="color:#f2d27a">' + esc(giftHintFor(nid)) + '</div>'
          + '<div style="color:#b8aec8">감상한 합동 장면: ' + scenes.filter((x) => x.seen).length + ' / ' + scenes.length + '편</div>';
        g2.appendChild(effBox); g2.appendChild(giftBox);
        tabPanel.appendChild(g2);
        return;
      }

      if (tabId === 'links') {
        const crossBox = document.createElement('div'); crossBox.className = 'rw-subbox';
        crossBox.innerHTML = '<h5>얽힌 인연망 (만난 관계 ' + metRelPairs.length + '건)</h5>';
        if (!metRelPairs.length) {
          const empty = document.createElement('div'); empty.style.color = '#9d93b6';
          empty.textContent = hiddenRelCount > 0
            ? '아직 마주치지 않은 인연이 ' + hiddenRelCount + '건 남아 있습니다.'
            : '직접 연결된 교차 인연이 없습니다.';
          crossBox.appendChild(empty);
        } else {
          for (const p of metRelPairs) {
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

            const hTxt = document.createElement('div'); hTxt.style.cssText = 'font-size:12px;color:#d6cde6;';
            hTxt.textContent = pi.history || pi.desc;
            const qTxt = document.createElement('div'); qTxt.style.cssText = 'font-size:12px;color:#fff2dc;background:rgba(0,0,0,0.22);padding:6px 8px;border-radius:6px;';
            qTxt.innerHTML = '<div><b>' + esc(shortName(nid)) + ':</b> 「' + esc(isA ? pi.quotes.aToB : pi.quotes.bToA) + '」</div>'
              + '<div style="margin-top:3px"><b>' + esc(shortName(otherId)) + ':</b> 「' + esc(isA ? pi.quotes.bToA : pi.quotes.aToB) + '」</div>';
            const cTxt = document.createElement('div'); cTxt.style.cssText = 'font-size:11.5px;color:#b8aec8;';
            cTxt.textContent = '해금/화해 조건: ' + pi.condText;
            const effTxt = document.createElement('div'); effTxt.style.cssText = 'font-size:11.5px;color:' + (pi.unlocked ? sm.color : '#f0cc6e') + ';';
            effTxt.textContent = '해결 보너스: ' + pi.activeEffect;
            row.appendChild(rh); row.appendChild(hTxt); row.appendChild(qTxt); row.appendChild(cTxt); row.appendChild(effTxt);
            crossBox.appendChild(row);
          }
          if (hiddenRelCount > 0) {
            const note = document.createElement('div'); note.style.cssText = 'font-size:11.5px;color:#9d93b6;';
            note.textContent = '아직 만나지 못한 다른 인연이 ' + hiddenRelCount + '건 더 있습니다.';
            crossBox.appendChild(note);
          }
        }
        tabPanel.appendChild(crossBox);
        return;
      }

      /* chronicle 서브탭 */
      const chrBox = document.createElement('div'); chrBox.className = 'rw-subbox';
      chrBox.innerHTML = '<h5>관계 연대기 (' + chrItems.length + '건)</h5>';
      if (!chrItems.length) {
        const empty = document.createElement('div'); empty.style.color = '#9d93b6';
        empty.textContent = '아직 연대기에 기록된 ' + shortName(nid) + ' 관련 사건이 없습니다.';
        chrBox.appendChild(empty);
      } else {
        for (const ev of chrItems) {
          const item = document.createElement('div'); item.className = 'rw-chr-item';
          item.innerHTML = '<b>' + esc(ev.title || ev.id || '사건 기록') + '</b>'
            + '<small>' + esc(ev.outcome || '') + '</small>';
          chrBox.appendChild(item);
        }
      }
      if (scenes.length) {
        const sh = document.createElement('h5');
        sh.style.marginTop = '8px';
        sh.textContent = '합동 이야기 장면 (' + scenes.filter((x) => x.seen).length + '/' + scenes.length + ')';
        chrBox.appendChild(sh);
        for (const sc of scenes) {
          const chip = document.createElement('div');
          chip.className = 'rw-scene-chip' + (sc.seen ? ' done' : '');
          chip.innerHTML = '<span>' + (sc.seen ? '✦ ' : '◇ ') + esc(sc.title) + '</span>'
            + '<small style="color:#b8aec8">' + esc(sc.seen ? '감상 완료' : (sc.regionName || sc.region || '') + '에서 만남') + '</small>';
          chrBox.appendChild(chip);
        }
      }
      tabPanel.appendChild(chrBox);
    }

    const tabBtns = {};
    for (const tb of INSPECTOR_TABS) {
      const btn = document.createElement('button');
      btn.className = 'rw-stab' + (activeInspectorTab === tb.id ? ' on' : '');
      const badge = tb.id === 'links' ? ' (' + metRelPairs.length + ')' : tb.id === 'chronicle' ? ' (' + chrItems.length + ')' : '';
      btn.textContent = tb.label + badge;
      if (btn.addEventListener) {
        btn.addEventListener('click', () => {
          sfx('select');
          activeInspectorTab = tb.id;
          for (const k in tabBtns) {
            if (tabBtns[k] && tabBtns[k].classList) tabBtns[k].classList.toggle('on', k === tb.id);
          }
          renderSubContent(tb.id);
        });
      }
      tabBtns[tb.id] = btn;
      tabBar.appendChild(btn);
    }
    detEl.appendChild(tabBar);
    detEl.appendChild(tabPanel);
    renderSubContent(activeInspectorTab);
  }

  function renderTab(body, s) {
    s = s || S() || {};
    if (!body) return null;
    injectStyle();
    body.innerHTML = '';

    hoveredNodeId = null;
    hoveredPairId = null;

    const vg = visibleGraph(s);
    const metNodes = vg.nodes;
    const visEdges = vg.edges;
    const states = allPairStates(s);
    const counts = { tension: 0, wary: 0, trust: 0, resonance: 0 };
    visEdges.forEach((e) => { counts[e.state] = (counts[e.state] || 0) + 1; });

    // Fog-of-War: 하단 카드·필터 수에도 양쪽 다 만난 쌍만 포함
    const metAllPairs = ALL_PAIRS.filter((p) => isMet(s, p.a) && isMet(s, p.b));

    const root = document.createElement('div');
    root.className = 'rw-root';

    /* ── 상단 요약 헤더 ── */
    const head = document.createElement('div'); head.className = 'rw-head';
    const ht = document.createElement('div'); ht.className = 'rw-head-title';
    ht.innerHTML = '<b>✦ 인연의 성좌망</b><small>직접 만난 인물과 확인된 관계만 기록됩니다. 노드나 선을 가리키거나 눌러 상세 기록을 확인하세요.</small>';
    const hs = document.createElement('div'); hs.className = 'rw-stats';
    hs.innerHTML = '<span class="rw-pill" style="color:#f5d57c">' + vg.metCount + ' / ' + vg.totalNodes + '인 · ' + metAllPairs.length + ' / ' + vg.totalEdges + '쌍</span>'
      + [
        ['resonance', '공명 ' + counts.resonance],
        ['trust', '신뢰 ' + counts.trust],
        ['wary', '경계 ' + counts.wary],
        ['tension', '긴장 ' + counts.tension],
      ].map(([k, txt]) => '<span class="rw-pill"><span class="rw-dot" style="background:' + STATE_META[k].color + '"></span>' + esc(txt) + '</span>').join('');
    head.appendChild(ht); head.appendChild(hs);
    root.appendChild(head);

    /* ── 상단 5종 선 범례 바 ── */
    const legendBar = document.createElement('div'); legendBar.className = 'rw-legend-bar';
    legendBar.innerHTML =
      '<span class="rw-leg-item"><span class="rw-leg-sw dash" style="border-top-color:#e85d6b"></span>갈등·대립</span>'
      + '<span class="rw-leg-item"><span class="rw-leg-sw dot" style="border-top-color:#a594c8"></span>경계·거리</span>'
      + '<span class="rw-leg-item"><span class="rw-leg-sw" style="border-top-color:#f0cc6e"></span>신뢰·협력</span>'
      + '<span class="rw-leg-item"><span class="rw-leg-sw glow" style="border-top-color:#6fd8ff"></span>공명·화해</span>'
      + '<span class="rw-leg-item"><span class="rw-leg-sw tier"></span>주인공 인연 등급 (Tier 1~4)</span>';
    root.appendChild(legendBar);

    /* ── 진영/상태 필터 칩 ── */
    const filterBar = document.createElement('div'); filterBar.className = 'rw-filters';
    const filterBtns = {};
    for (const f of FILTERS) {
      const btn = document.createElement('button');
      btn.className = 'rw-fbtn' + (activeFilter === f.id ? ' on' : '');
      const cnt = visEdges.filter((e) => pairMatchesFilter(ALL_PAIR_MAP[e.id], e.state, f.id)).length;
      btn.textContent = f.label + ' (' + cnt + ')';
      filterBtns[f.id] = btn;
      filterBar.appendChild(btn);
    }
    root.appendChild(filterBar);

    /* ── SVG 2링 관계망 그래프 (viewBox="0 0 920 560") ── */
    const wrap = document.createElement('div'); wrap.className = 'rw-graph-wrap';
    const svg = svgEl('svg', { viewBox: '0 0 ' + VB_W + ' ' + VB_H, class: 'rw-svg', role: 'img', 'aria-label': '인물 관계도 성좌 그래프' });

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

    // 배경 동심원 + 별자리 점 (미조우 인물 정보 비노출)
    const bgLayer = svgEl('g');
    bgLayer.appendChild(svgEl('ellipse', { cx: CX, cy: CY, rx: OUTER_RX, ry: OUTER_RY, fill: 'none', stroke: 'rgba(240,204,110,0.16)', 'stroke-width': '1', 'stroke-dasharray': '3 7' }));
    bgLayer.appendChild(svgEl('circle', { cx: CX, cy: CY, r: INNER_R, fill: 'none', stroke: 'rgba(240,204,110,0.13)', 'stroke-width': '1', 'stroke-dasharray': '2 5' }));
    bgLayer.appendChild(svgEl('circle', { cx: CX, cy: CY, r: HERO_R + 22, fill: 'none', stroke: 'rgba(240,204,110,0.14)', 'stroke-width': '0.9' }));
    const stars = [[62, 54], [148, 86], [858, 62], [790, 128], [56, 488], [142, 514], [852, 470], [774, 516], [286, 36], [642, 38], [312, 530], [608, 526]];
    for (const [sx, sy] of stars) {
      bgLayer.appendChild(svgEl('circle', { cx: sx, cy: sy, r: (sx % 3) === 0 ? 1.8 : 1.1, fill: 'rgba(255,244,210,0.38)' }));
    }
    svg.appendChild(defs);
    svg.appendChild(bgLayer);

    // 주인공 ↔ 만난 인물 방사선 (테두리 절단 완료, 기본 opacity: 0.24)
    const spokeLayer = svgEl('g');
    const spokeEls = {};
    for (const n of metNodes) {
      const bv = n.bond;
      const ti = tierInfoFor(s, n.id);
      const col = bv >= 6 ? '#6fd8ff' : bv >= 4 ? '#f0cc6e' : bv >= 2 ? '#e2c478' : '#b8aec8';
      const sw = bv >= 6 ? 2.1 : bv >= 4 ? 1.7 : bv >= 2 ? 1.3 : 1.0;
      const line = svgEl('line', {
        x1: n.spokeX1, y1: n.spokeY1, x2: n.spokeX2, y2: n.spokeY2,
        stroke: ti && ti.tense ? '#e85d6b' : col,
        'stroke-width': sw,
        'stroke-linecap': 'round',
        opacity: '0.24',
      });
      spokeEls[n.id] = { el: line, baseW: sw };
      spokeLayer.appendChild(line);
    }
    svg.appendChild(spokeLayer);

    const detEl = document.createElement('div');
    detEl.className = 'rw-detail';
    const pairCardEls = {};
    const nodeGroups = {};
    const selRings = {};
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

    // 만난 양쪽 끝점을 잇는 장애물 회피 곡선만 렌더링
    const fewEdges = visEdges.length <= 6;
    for (const edge of visEdges) {
      const sm = STATE_META[edge.state] || STATE_META.tension;
      const path = svgEl('path', {
        d: edge.d,
        class: edge.state === 'resonance' ? 'rw-edge-res' : '',
        fill: 'none',
        stroke: sm.color,
        'stroke-width': sm.width,
        'stroke-dasharray': sm.dash || null,
        'stroke-linecap': 'round',
        opacity: '0.88',
        filter: edge.state === 'resonance' ? 'url(#rw-glow-blue)' : edge.state === 'trust' ? 'url(#rw-glow-gold)' : null,
      });
      const hit = svgEl('path', {
        d: edge.d,
        class: 'rw-edge-hit',
        fill: 'none',
        stroke: 'rgba(0,0,0,0)',
        'stroke-width': '16',
      });
      hit.appendChild(svgEl('title', {}, edge.title + ' — ' + sm.label));
      if (hit.addEventListener) {
        hit.addEventListener('click', () => { sfx('select'); selectPair(edge.id); });
        hit.addEventListener('mouseenter', () => { hoveredPairId = edge.id; hoveredNodeId = null; if (applyFocus) applyFocus(selectedNodeId, true); });
        hit.addEventListener('mouseleave', () => { hoveredPairId = null; if (applyFocus) applyFocus(selectedNodeId, true); });
      }

      const lw = Math.max(48, edge.title.length * 8.4 + 14);
      const lg = svgEl('g', {
        class: 'rw-edge-hit',
        transform: 'translate(' + edge.lx + ',' + edge.ly + ')',
        opacity: fewEdges ? '0.94' : '0',
      });
      lg.appendChild(svgEl('rect', { x: -lw / 2, y: -9, width: lw, height: 18, rx: 9, fill: 'rgba(10,7,18,0.92)', stroke: sm.color, 'stroke-width': '1' }));
      lg.appendChild(svgEl('text', { x: 0, y: 3.5, 'text-anchor': 'middle', 'font-size': '9.2', fill: '#f8f2e4' }, edge.title));
      if (lg.addEventListener) {
        lg.addEventListener('click', () => { sfx('select'); selectPair(edge.id); });
        lg.addEventListener('mouseenter', () => { hoveredPairId = edge.id; hoveredNodeId = null; if (applyFocus) applyFocus(selectedNodeId, true); });
        lg.addEventListener('mouseleave', () => { hoveredPairId = null; if (applyFocus) applyFocus(selectedNodeId, true); });
      }

      edgeEls[edge.id] = { el: path, lbl: lg, edge, baseW: sm.width };
      edgeLayer.appendChild(path);
      edgeLayer.appendChild(hit);
      labelLayer.appendChild(lg);
    }
    svg.appendChild(edgeLayer);

    // 만난 인물 노드만 렌더링 (Fog-of-War 엄격 준수)
    const nodeLayer = svgEl('g');
    for (const n of metNodes) {
      const r = n.r;
      const g = svgEl('g', {
        class: 'rw-node',
        transform: 'translate(' + n.x + ',' + n.y + ')',
        role: 'button',
        tabindex: '0',
        'aria-label': n.name + ' 인연 상세 보기',
      });

      const clipId = 'rw-clip-' + n.id;
      const cp = svgEl('clipPath', { id: clipId });
      cp.appendChild(svgEl('circle', { cx: 0, cy: 0, r: r - 2 }));
      defs.appendChild(cp);

      const halo = svgEl('circle', { class: 'rw-node-halo', cx: 0, cy: 0, r: r + 5, fill: n.color, opacity: '0.18' });
      const selRing = svgEl('circle', { class: 'rw-ring-sel', cx: 0, cy: 0, r: r + 6, fill: 'none', stroke: '#ffe292', 'stroke-width': '2.2', 'stroke-dasharray': '4 3', opacity: '0' });
      selRings[n.id] = selRing;

      const outer = svgEl('circle', {
        cx: 0, cy: 0, r,
        fill: '#100c1d',
        stroke: n.color,
        'stroke-width': n.bond >= 4 ? '2.6' : '1.9',
      });
      g.appendChild(halo);
      g.appendChild(selRing);
      g.appendChild(outer);

      const dataUrl = portraitDataUrl(n.id, 64);
      if (dataUrl) {
        g.appendChild(svgEl('image', {
          href: dataUrl, x: -(r - 2), y: -(r - 2), width: (r - 2) * 2, height: (r - 2) * 2,
          'clip-path': 'url(#' + clipId + ')', preserveAspectRatio: 'xMidYMid slice',
        }));
      } else {
        g.appendChild(svgEl('text', { x: 0, y: 5, 'text-anchor': 'middle', 'font-size': '13.5', fill: n.color }, shortName(n.id).slice(0, 1)));
      }

      const lbl = shortName(n.id);
      const pw = Math.max(46, lbl.length * 10 + 14);
      g.appendChild(svgEl('rect', {
        x: Math.round(-pw / 2), y: r + 3, width: pw, height: 15, rx: 7,
        fill: 'rgba(8,6,14,0.9)', stroke: 'rgba(240,204,110,0.34)', 'stroke-width': '0.8',
      }));
      g.appendChild(svgEl('text', { x: 0, y: r + 13.5, 'text-anchor': 'middle', 'font-size': '10', fill: '#f8f0df' }, lbl));

      if (n.bond > 0) {
        g.appendChild(svgEl('circle', { cx: r - 3, cy: -(r - 3), r: 8.5, fill: '#1a1126', stroke: '#f0cc6e', 'stroke-width': '1.2' }));
        g.appendChild(svgEl('text', { x: r - 3, y: -(r - 6.5), 'text-anchor': 'middle', 'font-size': '9', fill: '#ffe292' }, String(n.bond)));
      }

      const pick = () => { sfx('select'); selectNode(n.id); };
      if (g.addEventListener) {
        g.addEventListener('click', pick);
        g.addEventListener('mouseenter', () => { hoveredNodeId = n.id; hoveredPairId = null; if (applyFocus) applyFocus(selectedNodeId, true); });
        g.addEventListener('mouseleave', () => { hoveredNodeId = null; if (applyFocus) applyFocus(selectedNodeId, true); });
        g.addEventListener('keydown', (e) => { if (e && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault && e.preventDefault(); pick(); } });
      }
      nodeGroups[n.id] = g;
      nodeLayer.appendChild(g);
    }

    // 중앙 주인공 노드 (CX=460, CY=280, r=34)
    {
      const heroNm = vg.hero.name;
      const hg = svgEl('g', {
        class: 'rw-node',
        transform: 'translate(' + CX + ',' + CY + ')',
        role: 'button',
        tabindex: '0',
        'aria-label': heroNm + ' 중심 정보 보기',
      });
      const hClip = 'rw-clip-hero';
      const hcp = svgEl('clipPath', { id: hClip });
      hcp.appendChild(svgEl('circle', { cx: 0, cy: 0, r: HERO_R - 3 }));
      defs.appendChild(hcp);

      const hSel = svgEl('circle', { class: 'rw-ring-sel', cx: 0, cy: 0, r: HERO_R + 7, fill: 'none', stroke: '#ffe89e', 'stroke-width': '2.4', 'stroke-dasharray': '5 3', opacity: '1' });
      selRings.hero = hSel;
      hg.appendChild(svgEl('circle', { cx: 0, cy: 0, r: HERO_R + 5, fill: 'rgba(240,204,110,0.2)', filter: 'url(#rw-glow-gold)' }));
      hg.appendChild(hSel);
      hg.appendChild(svgEl('circle', { cx: 0, cy: 0, r: HERO_R, fill: '#181124', stroke: '#f0cc6e', 'stroke-width': '2.8' }));

      const hUrl = portraitDataUrl('hero', 72);
      if (hUrl) {
        hg.appendChild(svgEl('image', {
          href: hUrl, x: -(HERO_R - 3), y: -(HERO_R - 3), width: (HERO_R - 3) * 2, height: (HERO_R - 3) * 2,
          'clip-path': 'url(#' + hClip + ')', preserveAspectRatio: 'xMidYMid slice',
        }));
      } else {
        hg.appendChild(svgEl('text', { x: 0, y: 6, 'text-anchor': 'middle', 'font-size': '18', fill: '#ffe89e' }, '✦'));
      }
      const hpw = Math.max(60, heroNm.length * 11 + 20);
      hg.appendChild(svgEl('rect', { x: Math.round(-hpw / 2), y: HERO_R + 4, width: hpw, height: 17, rx: 8.5, fill: 'rgba(22,15,34,0.95)', stroke: '#f0cc6e', 'stroke-width': '1' }));
      hg.appendChild(svgEl('text', { x: 0, y: HERO_R + 16, 'text-anchor': 'middle', 'font-size': '10.8', fill: '#ffe89e' }, heroNm));

      const pickHero = () => { sfx('select'); selectNode('hero'); };
      if (hg.addEventListener) {
        hg.addEventListener('click', pickHero);
        hg.addEventListener('mouseenter', () => { hoveredNodeId = 'hero'; hoveredPairId = null; if (applyFocus) applyFocus(selectedNodeId, true); });
        hg.addEventListener('mouseleave', () => { hoveredNodeId = null; if (applyFocus) applyFocus(selectedNodeId, true); });
        hg.addEventListener('keydown', (e) => { if (e && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault && e.preventDefault(); pickHero(); } });
      }
      nodeLayer.appendChild(hg);
    }

    svg.appendChild(nodeLayer);
    svg.appendChild(labelLayer);
    wrap.appendChild(svg);

    // 만난 인물이 0명일 때 빈 상태 안내 카드
    if (vg.metCount === 0) {
      const emptyCard = document.createElement('div');
      emptyCard.className = 'rw-empty';
      emptyCard.innerHTML =
        '<b>✦ 아직 비어 있는 성좌망</b>'
        + '<p>아직 인연을 맺은 인물이 없습니다. 대륙을 걸으며 사람들을 만나면 관계도에 한 사람씩 기록됩니다.</p>'
        + '<small>발견 현황: 0 / ' + vg.totalNodes + '인 · 0 / ' + vg.totalEdges + '쌍</small>';
      wrap.appendChild(emptyCard);
    }
    root.appendChild(wrap);

    /* ── 선택 인물(3탭 인스펙터) / 관계 집중 상세 카드 ── */
    root.appendChild(detEl);

    /* ── 하단 확인된 교차 인연 카드 목록 (미조우 비노출) ── */
    if (metAllPairs.length > 0) {
      const pt = document.createElement('div'); pt.className = 'rw-pairs-title';
      pt.textContent = '기록된 교차 인연 (' + metAllPairs.length + ' / ' + ALL_PAIRS.length + '쌍)';
      root.appendChild(pt);

      const grid = document.createElement('div'); grid.className = 'rw-pairs';
      for (const p of metAllPairs) {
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
    }

    applyFocus = function (focusId, hoverOnly) {
      const effPairId = hoveredPairId || selectedPairId;
      const effNodeId = hoveredPairId ? null : (hoveredNodeId || focusId);
      const pairObj = effPairId && ALL_PAIR_MAP[effPairId] && isMet(s, ALL_PAIR_MAP[effPairId].a) && isMet(s, ALL_PAIR_MAP[effPairId].b)
        ? ALL_PAIR_MAP[effPairId] : null;
      const isHero = !pairObj && (effNodeId === 'hero' || !isMet(s, effNodeId));
      const hasSpecificFocus = !!pairObj || (!isHero && !!effNodeId);
      const pairA = pairObj ? aliasId(pairObj.a) : null;
      const pairB = pairObj ? aliasId(pairObj.b) : null;

      for (const k in selRings) {
        const on = pairObj ? (k === pairA || k === pairB) : (k === effNodeId || (isHero && k === 'hero'));
        if (selRings[k].setAttribute) selRings[k].setAttribute('opacity', on ? '1' : '0');
      }
      for (const nid in nodeGroups) {
        const inFilt = nodeMatchesFilter(nid, s, activeFilter);
        let focused = true;
        if (pairObj) focused = (nid === pairA || nid === pairB);
        else if (!isHero) focused = (nid === aliasId(effNodeId)) || visEdges.some((e) => (e.a === nid && e.b === aliasId(effNodeId)) || (e.b === nid && e.a === aliasId(effNodeId)));
        if (nodeGroups[nid].setAttribute) {
          nodeGroups[nid].setAttribute('opacity', inFilt ? (focused ? '1' : '0.32') : '0.2');
        }
      }
      for (const pid in edgeEls) {
        const item = edgeEls[pid];
        const edge = item.edge;
        const inFilt = pairMatchesFilter(ALL_PAIR_MAP[pid], edge.state, activeFilter);
        const hit = pairObj ? (pid === pairObj.id) : (!isHero && (edge.a === aliasId(effNodeId) || edge.b === aliasId(effNodeId)));
        if (item.el.setAttribute) {
          if (hasSpecificFocus) {
            item.el.setAttribute('opacity', inFilt && hit ? '1' : '0.15');
            item.el.setAttribute('stroke-width', inFilt && hit ? '3.4' : String(item.baseW));
          } else {
            item.el.setAttribute('opacity', inFilt ? '0.86' : '0.15');
            item.el.setAttribute('stroke-width', String(item.baseW));
          }
        }
        if (item.lbl.setAttribute) {
          const showLbl = (hasSpecificFocus && inFilt && hit) || (!hasSpecificFocus && fewEdges && inFilt);
          item.lbl.setAttribute('opacity', showLbl ? '0.96' : '0');
        }
      }
      for (const nid in spokeEls) {
        const sp = spokeEls[nid];
        if (!sp || !sp.el || !sp.el.setAttribute) continue;
        if (hasSpecificFocus) {
          const hit = pairObj ? (nid === pairA || nid === pairB) : (nid === aliasId(effNodeId));
          sp.el.setAttribute('opacity', hit ? '1' : '0.15');
          sp.el.setAttribute('stroke-width', hit ? '3.4' : String(sp.baseW));
        } else {
          sp.el.setAttribute('opacity', '0.24');
          sp.el.setAttribute('stroke-width', String(sp.baseW));
        }
      }
      for (const pid in pairCardEls) {
        const p = ALL_PAIR_MAP[pid];
        const inFilt = pairMatchesFilter(p, states[pid], activeFilter);
        const el = pairCardEls[pid];
        if (el.style) el.style.display = inFilt ? '' : 'none';
        const hit = pairObj ? (pid === pairObj.id) : (!isHero && (aliasId(p.a) === aliasId(effNodeId) || aliasId(p.b) === aliasId(effNodeId)));
        if (el.classList) el.classList.toggle('active', hit);
      }
      for (const f of FILTERS) {
        if (filterBtns[f.id] && filterBtns[f.id].classList) filterBtns[f.id].classList.toggle('on', activeFilter === f.id);
      }

      if (!hoverOnly) {
        const detPair = selectedPairId && ALL_PAIR_MAP[selectedPairId] && isMet(s, ALL_PAIR_MAP[selectedPairId].a) && isMet(s, ALL_PAIR_MAP[selectedPairId].b)
          ? ALL_PAIR_MAP[selectedPairId] : null;
        if (detPair) renderPairFocus(detEl, s, detPair.id, selectNode, selectPair);
        else renderDetailCard(detEl, s, isMet(s, focusId) ? focusId : 'hero', selectNode, selectPair, vg);
      }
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

    const initFocus = (selectedNodeId !== 'hero' && isMet(s, selectedNodeId) && ALL_NODE_MAP[aliasId(selectedNodeId)])
      ? aliasId(selectedNodeId) : 'hero';
    selectedNodeId = initFocus;
    if (selectedPairId && !(ALL_PAIR_MAP[selectedPairId] && isMet(s, ALL_PAIR_MAP[selectedPairId].a) && isMet(s, ALL_PAIR_MAP[selectedPairId].b))) {
      selectedPairId = null;
    }
    applyFocus(initFocus);
    return root;
  }

  /* ───────── 공개 네임스페이스 등록 ───────── */
  G.relWeb = {
    version: 'p5',
    rev: 'p7',
    PAIRS,
    NODES,
    ALL_PAIRS,
    ALL_NODES,
    STATES: STATE_META,
    CHAR_META,
    PAIR_QUOTES,
    isMet,
    visibleGraph,
    routePairCurve,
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
