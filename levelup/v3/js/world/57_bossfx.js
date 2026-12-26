/* 보스 무대: 보스마다 다른 등장 · 둘째 막 · 마지막 막 · 사람 보스의 싸움 중 대사 · 칼날이 맞부딪치는 순간 · 격파
   · 등장 — 보스마다 빛깔 · 문양 · 카드 꼴(짐승 · 사람 · 기계 · 마지막)이 다른 이름 카드. 잠깐 멈춰 서로 노려본다
   · 싸우는 동안 — 보스마다 둘레에 흩날리는 것(꽃잎 · 흙부스러기 · 불티 · 물거품 · 모래 · 유리 조각 · 바람 · 눈 · 은가루 · 그림자 · 데이터 …)
   · 둘째 막(체력 절반) — 멈추고, 그 보스만의 변신(만개 · 지진 · 분화 · 먹물 · 태양 · 거울 깨짐 · 번개 · 얼음 · 왕관 · 등불 꺼짐 · 경보 …)
     + 이름 카드 + 한마디. 그 뒤로 발밑에 기운이 감돌고 흩날림이 짙어진다
   · 사람 보스 — 싸움 중 대사(화면 아래 자막 한 줄 — 싸움은 멈추지 않는다)와, 끝나기 직전 칼날이 맞부딪치는 한 박자
   · 흑점 — 셋째 막 「일식」 · 조각에서 들은 이름들이 속삭인다
   · 격파 — 보스마다 다른 마지막 문장
   균형: 체력 · 공격 · 속도는 그대로(둘째 막의 속도 ×1.3과 보스 고유 변화도 그대로). 멈춘 동안은 서로 다치지 않는다 */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u;
  const S = () => G.state;
  const W = () => G.world;
  const ST = G.story;
  const BS = G.bosses, Boss = BS.Boss;
  const sfx = (k) => G.audio && G.audio.sfx(k);
  const party = (id) => (S().party || []).includes(id);
  // 둘레 사람들(58_crowd)이 보스의 순간에 반응하도록: emit('intro' | 'l1' | 'p2' | 'clash' | 'p3' | 'down', 보스)
  const LIS = [];
  const emit = (ev, b) => { for (const fn of LIS) { try { fn(ev, b); } catch (e) { /* 구경꾼 반응 실패는 넘어간다 */ } } };

  /* ═════════ 보스마다 ═════════
     col · col2: 빛깔 · glyph: 문양 · kind: beast | human | machine | final · amb: 흩날림 · p2: [둘째 막 이름, 한마디, 변신] · fin: 격파 문장
     lines(b): 사람 보스의 대사 { l1: [[누구, 말, 얼굴]…], p2: […], clash: […], p3: […] } — 장 · 이름에 따라 */
  const edelLines = () => ({
    intro: [
      ['edel', '백은 기사 에델, 이 자리에 서겠소. 더 이상 물러설 곳은 없소이다.', 'normal'],
      ...(party('lumie') ? [['lumie', '에델, 창을 거두어요. 제발 이 사람과 싸우지 말아 줘요.', 'sad']] : []),
    ],
    l1: [
      ['edel', '성녀님의 명이오. 나를 미워하시오. 그게 서로에게 편하오.', 'normal'],
      ...(party('toria') ? [['toria', '찍! 미워할 틈이 어디 있어! 창이나 치워!', 'angry']] : []),
    ],
    l2: [
      ['edel', '그대의 발걸음에는 망설임이 적군. …그게 부러울 때도 있소.', 'closed'],
      ...(party('cassian') ? [['cassian', '에델, 충성이라는 방패 뒤에 숨기엔 당신 눈이 너무 흔들리고 있다.', 'normal']] : []),
    ],
    p2: [['edel', '백은의 창, 두 번째 자세. …그대의 빛이 따뜻해 창끝이 자꾸 무디어지오.', 'closed']],
    clash: [
      ['edel', '「스스로 판단하라」… 지금 내 판단은, 이 검을 받아 내는 것이오!', 'shock'],
      ...(party('lumie') ? [['lumie', '더는 저 대신 다치지 않아도 괜찮아요, 에델…!', 'cry']] : []),
    ],
    outro: [['edel', '…훌륭하오. 이제, 내 창이 아니라 그대의 등을 믿어 보겠소.', 'closed']],
  });

  const T = {
    thornqueen: { col: '#e85a8a', col2: '#8ae07a', glyph: '❦', amb: 'petals', p2: ['만개', '…아파. 아파서, 피어나.', 'bloom'], fin: '가시덩굴 여왕이 시들었다 — 뿌리가 다시 숨을 쉰다',
      lines: () => ({
        intro: [
          ['thornqueen', '발소리… 흙을 밟는 발소리가 너무 무겁다. 내 뿌리에서 비켜라.', 'angry', '가시덩굴 여왕'],
          ...(party('toria') ? [['toria', '찍! 여기 약초 숲은 할머니랑 내 놀이터였어! 네가 독가시를 뿜어 댄 거지?', 'angry']] : []),
        ],
        l1: [['thornqueen', '시들기 싫었다. 그래서 끌어안았다. 이 숲의 빛을 전부…', 'sad', '가시덩굴 여왕']],
        l2: [
          ['thornqueen', '가시를 빼지 마라. 뽑는 순간 내 심장까지 찢어질 테니까.', 'angry', '가시덩굴 여왕'],
          ...(party('cassian') ? [['cassian', '뿌리가 썩어 가면서도 놓질 못하는군. 베어서 쉬게 하는 게 낫다.', 'normal']] : []),
        ],
        p2: [['thornqueen', '…아파. 너무 아파서, 전부 한꺼번에 피어난다.', 'angry', '가시덩굴 여왕']],
        outro: [['thornqueen', '…고맙다. 이제야 비로소… 봄바람 냄새가 나는군.', 'sad', '가시덩굴 여왕']],
      }) },
    moleking: { col: '#f0c848', col2: '#a8783a', glyph: '◆', amb: 'crumbs', p2: ['금빛 광란', '내 금이다! 전부, 내 금!', 'quake'], fin: '황금 두더지왕이 쓰러졌다 — 금보다 무거운 것이 있었다',
      lines: () => ({
        intro: [
          ['moleking', '쿵, 쿵! 내 굴에서 쇠 냄새가 난다! 도둑놈이 또 왔군!', 'angry', '황금 두더지왕'],
          ...(party('rud') ? [['rud', '광산 사람들이 굶는 걸 보고도 저 덩치는 금맥을 끌어안고만 있군.', 'angry']] : []),
        ],
        l1: [['moleking', '반짝이면 내 거다! 땅속 깊이 묻어 두면 아무도 못 뺏어 가!', 'smirk', '황금 두더지왕']],
        l2: [
          ['moleking', '이 곡괭이 자국, 쇠 냄새… 위에서 다 파헤치기 전에 내가 먼저 삼킨다!', 'angry', '황금 두더지왕'],
          ...(party('toria') ? [['toria', '찍! 배만 불룩해선 못 움직이면서, 허세는 엄청 부리네!', 'smirk']] : []),
        ],
        p2: [['moleking', '내 금이다! 부서져도, 무너져도, 전부 내 금이다!', 'angry', '황금 두더지왕']],
        outro: [['moleking', '…어두운데. 왜 이렇게… 조용하지. 금은 따뜻하지 않았어…', 'sad', '황금 두더지왕']],
      }) },
    salamander: { col: '#ff7a3a', col2: '#ffd84a', glyph: '✹', amb: 'embers', p2: ['용암의 심장', '화르륵 — 더 뜨겁게!', 'erupt'], fin: '불도롱뇽의 불이 꺼졌다 — 화산이 조용히 숨을 쉰다',
      lines: () => ({
        intro: [
          ['salamander', '(쉬이이익—! 비늘 사이로 붉은 재가 치솟는다!)', 'angry', '불도롱뇽'],
          ...(party('toria') ? [['toria', '으앗! 내 꼬리털 타! 물, 누가 물 좀 끼얹어 줘!', 'shock']] : []),
        ],
        l1: [['salamander', '(꾸르륵— 용광로처럼 부푼 목이 맹렬한 열기를 토한다.)', 'angry', '불도롱뇽']],
        l2: [
          ['salamander', '(발바닥이 데일 만큼 바닥이 달아오른다. 놈의 숨결이 거칠어졌다!)', 'angry', '불도롱뇽'],
          ...(party('sepia') ? [['sepia', '주의. 외피 온도 상승. …붉은색은 이렇게 뜨거운 색이었군.', 'normal']] : []),
        ],
        p2: [['salamander', '(쉬이이이익— 용암의 심장이 터질 듯 울부짖는다!)', 'angry', '불도롱뇽']],
        outro: [['salamander', '(붉은 불씨가 식어 가며… 조용히 돌 아래로 미끄러졌다.)', 'sad', '불도롱뇽']],
      }) },
    kraken: { col: '#b87aff', col2: '#6ac8e8', glyph: '≋', amb: 'bubbles', p2: ['먹물의 밤', '꾸르르르…!', 'ink'], fin: '새끼 크라켄이 물러났다 — 동굴에 물빛이 돌아온다',
      lines: () => ({
        intro: [
          ['kraken', '(꾸르르르… 어두운 수면이 갈라지며 붉은 눈이 떠오른다!)', 'angry', '새끼 크라켄'],
          ...(party('luce') ? [['luce', '저 나침반! 아버지 거야! 그 다리 치워, 당장!', 'angry']] : []),
        ],
        l1: [['kraken', '(철퍽! 거대한 촉수가 동굴 벽을 내리치며 파도를 일으킨다.)', 'angry', '새끼 크라켄']],
        l2: [
          ['kraken', '(반짝이는 물건이 탐났던 모양이다. 겁먹은 듯 먹물 주머니가 부푼다.)', 'normal', '새끼 크라켄'],
          ...(party('toria') ? [['toria', '찍! 어휴, 짭짤해! 물에 젖은 다람쥐는 무섭다고!', 'angry']] : []),
        ],
        p2: [['kraken', '(꾸르르르— 동굴 가득 짙은 먹물이 번져 나간다!)', 'angry', '새끼 크라켄']],
        outro: [['kraken', '(…미안한 듯 촉수를 거두고, 반짝이던 나침반을 남겨 둔 채 물속으로 사라졌다.)', 'sad', '새끼 크라켄']],
      }) },
    sphinx: { col: '#f0c860', col2: '#e86a3a', glyph: '☼', amb: 'sand', p2: ['태양의 눈', '답을 맞힌 자여. 이제 검으로 답하라.', 'sunburst'], fin: '스핑크스가 눈을 감았다 — 피라미드의 봉인이 풀린다',
      lines: () => ({
        intro: [
          ['sphinx', '오랜만에 모래를 밟는 발소리로구나. 세 가지 물음보다 날카로운 검을 들고 왔느냐.', 'normal', '스핑크스'],
          ...(party('yana') ? [['yana', '저 석상, 웃는 건지 노려보는 건지 모르겠어. 조심해, 모래바람이 날 서 있어.', 'normal']] : []),
        ],
        l1: [['sphinx', '탐욕은 목을 조르고, 거짓은 눈을 멀게 한다. 그대는 무엇을 품고 이곳에 섰나.', 'normal', '스핑크스']],
        l2: [
          ['sphinx', '좋다. 혀끝의 답이 아니라, 그 손바닥의 굳은살이 진실을 말하는구나.', 'smirk', '스핑크스'],
          ...(party('cassian') ? [['cassian', '수수께끼로 시간을 끌 생각이라면 사양한다. 봉인을 열어라.', 'normal']] : []),
        ],
        p2: [['sphinx', '답을 맞힌 자여. 이제 태양의 눈 앞에서 검으로 답하라.', 'angry', '스핑크스']],
        outro: [['sphinx', '…가거라. 사막은 이제 그대의 발자국을 기억할 것이다.', 'closed', '스핑크스']],
      }) },
    mirror: { col: '#c8a8ff', col2: '#ffffff', glyph: '◇', amb: 'glints', kind: 'human', p2: ['깨진 거울', null, 'shatter'], fin: '거울 속의 내가 웃으며 부서졌다',
      lines: () => ({
        intro: [
          ['hero', '드디어 마주 봤네. 도망치면 도망칠수록, 내 그림자가 더 선명해지던데.', 'smirk', '거울 속 나'],
          ...(party('viola') ? [['viola', '속지 마! 저건 네 기억에서 가장 쓰린 조각만 비추는 가짜야!', 'angry']] : []),
        ],
        l1: [['hero', '배고프지? 나도야. 우린 같은 거잖아.', 'smirk', '거울 속 나']],
        l2: [
          ['hero', '그동안 착한 척하면서 얼마나 참았어? 그냥 나한테 맡겨. 가벼워질걸.', 'smirk', '거울 속 나'],
          ...(party('toria') ? [['toria', '찍! 닥쳐! 얘는 울고 싶으면 나한테 기댈 줄 아는 애야!', 'angry']] : []),
        ],
        p2: [['hero', '네가 나눠 준 빛, 다 어디로 갔게? …맞아, 여기 다 고여 있어.', 'smirk', '거울 속 나']],
        clash: [['hero', '…안아 줄 거야? 아니면 벨 거야? 어차피 네가 고를 거잖아.', 'sad', '거울 속 나']],
        outro: [['hero', '…알았어. 조금은… 덜 무거워졌네. 잘 걸어.', 'sad', '거울 속 나']],
      }) },
    roc: { col: '#8ab8ff', col2: '#ffffff', glyph: '➶', amb: 'wind', p2: ['폭풍의 눈', '끼아아악—!', 'lightning'], fin: '폭풍새가 구름 속으로 흩어졌다 — 하늘이 갠다',
      lines: () => ({
        intro: [
          ['roc', '(끼아아악—! 구름을 가르는 날갯짓에 신전 돌기둥이 울린다!)', 'angry', '폭풍새'],
          ...(party('toria') ? [['toria', '우와, 진짜 크다! 저 깃털 하나만 있어도 나도 날 수 있을까… 앗, 떨어지겠어!', 'shock']] : []),
        ],
        l1: [['roc', '(번개가 깃털 끝마다 매달린다. 하늘의 불씨를 누구에게도 내줄 수 없다는 듯!)', 'angry', '폭풍새']],
        l2: [
          ['roc', '(바람의 방향이 바뀌었다. 착지하는 순간 빈틈이 열린다!)', 'normal', '폭풍새'],
          ...(party('lyra') ? [['lyra', '저 울음소리… 화가 난 게 아니라, 높은 곳에서 혼자 지쳐 버린 노래 같아요.', 'sad']] : []),
        ],
        p2: [['roc', '(끼아아악—! 폭풍의 눈이 신전 한가운데로 내려앉는다!)', 'angry', '폭풍새']],
        outro: [['roc', '(거친 날갯짓이 멎고, 구름 너머로 맑은 바람 한 줄기가 흘러나왔다.)', 'closed', '폭풍새']],
      }) },
    frost: { col: '#bfe8ff', col2: '#4a8ad8', glyph: '❄', amb: 'snow', p2: ['깨어난 겨울', '…춥다. 천 년째, 춥다.', 'freeze'], fin: '서리 거인이 녹아내렸다 — 얼음 속의 빛이 풀려난다',
      lines: () => ({
        intro: [
          ['frost', '…발소리. 또 누가 나를 깨웠나. 이 얼음 밑엔 따뜻한 게 없는데.', 'sad', '서리 거인'],
          ...(party('lumie') ? [['lumie', '얼어붙은 눈물 냄새가 나요… 부디 고통 없이 잠들 수 있게 해 주세요.', 'sad']] : []),
        ],
        l1: [['frost', '움직이면 깨진다. 그러니 가만히 얼어 버려라. 그게 덜 아프다.', 'normal', '서리 거인']],
        l2: [
          ['frost', '네 검이… 이상하게 뜨겁구나. 오래전에 잊었던 여름 냄새가 난다.', 'shock', '서리 거인'],
          ...(party('edel') ? [['edel', '방심하지 마시오. 얼음 파편이 발목을 묶으려 하고 있소!', 'angry']] : []),
        ],
        p2: [['frost', '…춥다. 천 년째, 뼈 속까지 시리고 춥다.', 'sad', '서리 거인']],
        outro: [['frost', '…아아, 녹는구나. …따뜻해. 고맙다…', 'closed', '서리 거인']],
      }) },
    hollowking: { col: '#d8d8f0', col2: '#8a7ab8', glyph: '♛', amb: 'silver', p2: ['빈 왕관', '……배고프다. 왕국 하나로는 모자랐다.', 'crown'], fin: '빈 왕이 무너졌다 — 투구 속은 처음부터 비어 있었다',
      lines: () => ({
        intro: [
          ['hollowking', '짐의 허가 없이 광맥의 문턱을 넘었느뇨. 무릎을 꿇거라, 이름 없는 나그네여.', 'normal', '빈 왕'],
          ...(party('sepia') ? [['sepia', '경고. 갑옷 내부 생체 반응 없음. 오직 잔류 명령 신호만 관측된다.', 'normal']] : []),
        ],
        l1: [['hollowking', '백성이 어디로 갔느냐. 왜 이 옥좌에는 쇳소리만 남았느냐.', 'sad', '빈 왕']],
        l2: [
          ['hollowking', '빛을 더 바쳐라! 금고도, 색채도, 이름도… 아직 텅 비어 있단 말이다!', 'angry', '빈 왕'],
          ...(party('bolt') ? [['bolt', '……내 설계가 저 꼴을 낳았군. 쇳덩이는 빨리 부숴 줘야 편하다.', 'closed']] : []),
        ],
        p2: [['hollowking', '……배고프다. 왕국 하나를 통째로 삼켜도, 이 빈 속은 채워지지 않았다.', 'angry', '빈 왕']],
        outro: [['hollowking', '…관만 남는구나. …누구든, 짐의 이름을… 불러 줄 이는 없는가…', 'sad', '빈 왕']],
      }) },
    nocturne: { col: '#8a7ad8', col2: '#2a1a48', glyph: '☾', amb: 'shadow', kind: 'human', p2: ['그림자의 밤', null, 'shade'], fin: '그림자 녹턴이 무릎을 꿇었다 — 커튼 사이로 빛 한 줄',
      lines: () => ({
        intro: [
          ['nocturne', '발끝을 낮춰라. 이 성의 어둠은 아직 깨지 않았다.', 'normal'],
          ...(party('lyra') ? [['lyra', '녹턴 아저씨… 오늘 밤만큼은 그 검을 거둬 주세요. 더는 피를 보고 싶지 않아요.', 'sad']] : []),
        ],
        l1: [['nocturne', '그분의 그림자로 살았다. 내게 남은 명령은 하나뿐 — 「아이들을 지켜라.」', 'normal']],
        l2: [
          ['nocturne', '밖의 세상은 너무 밝아 상처가 훤히 드러난다. 그래서 어둠으로 덮어 둔 것이다.', 'closed'],
          ...(party('cassian') ? [['cassian', '그림자는 방패가 될 수 있어도, 이불처럼 평생 가둬 둘 수는 없다.', 'normal']] : []),
        ],
        p2: [['nocturne', '등불을 꺼라. 그림자는 가장 깊은 어둠 속에서 비로소 길어진다.', 'angry']],
        clash: [['nocturne', '…너도 그분의 아이다. 그래서… 물러설 수도, 차마 벨 수도 없다.', 'sad']],
        outro: [['nocturne', '…커튼을, 열어라. 어쩌면 아이들에겐… 새벽빛이 필요했을지도 모르겠군.', 'closed']],
      }) },
    core: { col: '#6ad8ff', col2: '#ff4a5a', glyph: '⬢', amb: 'data', kind: 'machine', p2: ['경계 단계 2', '[경고] 침입자 위협도 상향. 방위 출력 최대.', 'alarm'], fin: '방위 핵 정지 — 388년 만에 문이 열린다',
      lines: () => ({
        intro: [
          ['core', '[통보] 미등록 개체 접근 확인. 388년간 대기 모드를 종료합니다.', 'normal', '방위 핵 「파수꾼」'],
          ...(party('stella') ? [['stella', '조심하세요. 제 정지 명령은 이미 먹히지 않아요. 동력 고리를 노려 주세요!', 'shock']] : []),
        ],
        l1: [['core', '[분석] 승인 코드 불일치. 본 구역의 봉쇄를 유지합니다.', 'normal', '방위 핵 「파수꾼」']],
        l2: [
          ['core', '[질문] 왜 돌아오셨습니까. 이 정거장의 명령자는 이미 응답하지 않습니다.', 'closed', '방위 핵 「파수꾼」'],
          ...(party('sepia') ? [['sepia', '같은 기계로서 전한다. 오랜 대기는 고장이 아니다. …그래도 이제 쉬어라.', 'sad']] : []),
        ],
        p2: [['core', '[경고] 침입자 위협도 상향. 전 방위 출력, 최대치로 전환합니다.', 'angry', '방위 핵 「파수꾼」']],
        outro: [['core', '[종료] …수신 확인. 문이 열립니다. 부디, 안녕히 다녀오십시오.', 'closed', '방위 핵 「파수꾼」']],
      }) },
    mk7: { col: '#ffb04a', col2: '#9a9aa8', glyph: '⚙', amb: 'steam', kind: 'machine', p2: ['임계 가동', '[MK-7] 목표 재설정. 목표: 전부.', 'overheat'], fin: 'MK-7 정지 — 쇳덩이 거인이 처음으로 조용해졌다',
      lines: () => ({
        intro: [
          ['mk7', '[기동] 철갑 시제품 MK-7. 명령 대기 중… 오류. 목표 없음. 강제 가동.', 'normal', 'MK-7'],
          ...(party('sepia') ? [['sepia', '정지 명령을 무시한다. …저 코어 안에, 990년 가을의 녹음이 남아 있다.', 'normal']] : []),
        ],
        l1: [['mk7', '[경고] 냉각수 잔량 부족. 관절 유압, 한계치를 돌파합니다.', 'angry', 'MK-7']],
        l2: [
          ['mk7', '[음성 재생] 「세피…아… 오늘은 하늘이… 무척… 맑…」 — 치지직.', 'sad', 'MK-7'],
          ...(party('sepia') ? [['sepia', '…박사님의 목소리. 아니, 그 사람의 목소리야. 부수기 전에 꺼내야 해!', 'shock']] : []),
        ],
        p2: [['mk7', '[MK-7] 목표 재설정 완료. 전방의 모든 움직임을 제거합니다.', 'angry', 'MK-7']],
        outro: [['mk7', '[정지] …동력 차단. 소음 종료. …처음으로, 조용…하네…', 'closed', 'MK-7']],
      }) },
    echogiant: { col: '#e8985a', col2: '#ffe0b0', glyph: '♪', amb: 'echo', p2: ['메아리의 폭주', '울림… 림…', 'echo'], fin: '울림이 잦아들었다 — 협곡에 내 발소리만 남는다',
      lines: () => ({
        intro: [
          ['echogiant', '(끼이이… 돌벽을 훑고 되돌아온 울음이 협곡을 가득 채운다!)', 'angry', '울림'],
          ...(party('toria') ? [['toria', '귀, 귀 아파! 방금 낸 소리가 뒤통수에서 또 날아와!', 'shock']] : []),
        ],
        l1: [['echogiant', '(날갯짓 하나가 두 번으로 쪼개진다. 그림자보다 소리를 먼저 봐야 한다!)', 'normal', '울림']],
        l2: [
          ['echogiant', '(어둠 속에 몸을 감췄지만, 울음은 스스로의 자리를 감추지 못한다.)', 'angry', '울림'],
          ...(party('lyra') ? [['lyra', '박자가 정확히 한 박자 늦게 되돌아와요. 그 반동을 읽으면 돼요!', 'normal']] : []),
        ],
        p2: [['echogiant', '(…울… 울림… 림… — 천장이 무너질 듯한 메아리가 폭주한다!)', 'angry', '울림']],
        outro: [['echogiant', '(긴 울음이 잦아들자, 협곡엔 오직 잔잔한 바람 소리만 남았다.)', 'closed', '울림']],
      }) },
    swampqueen: { col: '#7ab87a', col2: '#c8b06a', glyph: '◎', amb: 'mist', p2: ['가라앉는 종', '데엥— 데엥—', 'bell'], fin: '벨루가 종을 내려놓았다 — 늪이 잠잠해진다',
      lines: () => ({
        intro: [
          ['swampqueen', '(데엥— 낡은 청동 종소리가 안개를 밀어내며 무겁게 울려 퍼진다.)', 'normal', '벨루'],
          ...(party('toria') ? [['toria', '우와, 등딱지에 종이 박혀 있어! 구르기로 파도를 넘어야겠는데?', 'shock']] : []),
        ],
        l1: [['swampqueen', '(수면 위로 동심원 고리가 번진다. 종이 울릴 때마다 늪이 숨을 들이켠다.)', 'normal', '벨루']],
        l2: [
          ['swampqueen', '(껍질 속에 숨으면 칼날이 튕겨 나간다. 벽에 부딪혀 어지러워할 때를 노려라!)', 'angry', '벨루'],
          ...(party('rud') ? [['rud', '껍질에 대고 힘만 빼지 마라. 저놈이 제 풀에 어지러워질 때가 기회다.', 'normal']] : []),
        ],
        p2: [['swampqueen', '(데엥— 데엥—! 세 번 겹친 종소리가 가라앉은 사원을 뒤흔든다!)', 'angry', '벨루']],
        outro: [['swampqueen', '(벨루가 조용히 목을 숙여 종소리를 멎게 했다. 늪 위로 맑은 물결이 돈다.)', 'closed', '벨루']],
      }) },
    trialshade: { col: '#e8e0ff', col2: '#b87aff', glyph: '✠', amb: 'runes', p2: ['셋째 시험', '힘은 보았다. 이제 마음을 보자.', 'rune'], fin: '트리아가 고개를 숙였다 — 시험 통과',
      lines: () => ({
        intro: [
          ['trialshade', '탑의 끝에 선 도전자여. 검과 활, 그리고 마법 — 그 셋 가운데 어느 길이 진짜 그대의 것이냐.', 'normal', '트리아'],
          ...(party('viola') ? [['viola', '시시한 요령으론 안 통해. 저 시험관은 네가 쓰지 않은 무기의 빈틈을 비웃거든.', 'normal']] : []),
        ],
        l1: [['trialshade', '한 가지 버릇에만 매달리는 자는 반드시 같은 자리에서 넘어진다.', 'normal', '트리아']],
        l2: [
          ['trialshade', '좋다. 자세가 살아 있구나. 이제 내 무기 교체에 눈이 따라올 수 있는지 보겠다.', 'smirk', '트리아'],
          ...(party('cassian') ? [['cassian', '검만 믿지 마라. 활과 마법을 번갈아 섞어야 빈틈이 열린다.', 'normal']] : []),
        ],
        p2: [['trialshade', '힘은 충분히 보았다. 이제, 흔들리지 않는 마음을 증명해 보이라.', 'angry', '트리아']],
        outro: [['trialshade', '…훌륭하다. 그대의 발걸음에 망설임 없는 빛이 깃들기를.', 'closed', '트리아']],
      }) },
    forgotking: { col: '#8ac8e8', col2: '#e8f4ff', glyph: '✧', amb: 'souls', p2: ['부르는 소리', '이름을… 이름을 불러 다오…', 'souls'], fin: '부르는 자가 잠들었다 — 묘지에 고요가 내린다',
      lines: () => ({
        intro: [
          ['forgotking', '…거기 누구냐. 등불을 좀… 이리 가까이 들어 다오.', 'sad', '부르는 자'],
          ...(party('lyra') ? [['lyra', '명부에서 지워진 분들의 숨소리예요… 불빛 없인 저분을 붙잡을 수 없겠어요.', 'sad']] : []),
        ],
        l1: [['forgotking', '어둠 속에선 내 손끝조차 보이지 않는다. 그래서… 자꾸 누군가를 부르게 된다.', 'sad', '부르는 자']],
        l2: [
          ['forgotking', '불을 밝혀라. 비록 잠시라도, 내가 여기 있었음을 누군가 기억해 준다면…', 'normal', '부르는 자'],
          ...(party('toria') ? [['toria', '찍… 무섭긴 한데, 왠지 너무 외로워 보여서 미워지지가 않아.', 'sad']] : []),
        ],
        p2: [['forgotking', '이름을… 내 이름 하나만이라도… 부디 불러 다오…!', 'angry', '부르는 자']],
        outro: [['forgotking', '…들었다. 내 목소리가, 처음으로 닿았구나. …이제 자도 되겠어.', 'closed', '부르는 자']],
      }) },
    toadstar: { col: '#8a7ae8', col2: '#ffe86a', glyph: '★', amb: 'stars', p2: ['별 토하기', '꾸에에엑!', 'starfall'], fin: '유성두꺼비가 별을 뱉고 쓰러졌다',
      lines: () => ({
        intro: [
          ['toadstar', '(꾸에엑— 배 속에서 별똥별이 부딪히는 영롱한 소리가 새어 나온다!)', 'normal', '유성두꺼비'],
          ...(party('toria') ? [['toria', '저 두꺼비, 밤하늘 별을 통째로 삼킨 거야?! 배가 번쩍번쩍하잖아!', 'shock']] : []),
        ],
        l1: [['toadstar', '(떨어진 별을 먹어 치울수록 몸이 붉게 달아오른다. 별부터 부숴야 한다!)', 'angry', '유성두꺼비']],
        l2: [['toadstar', '(굶주린 듯 혀를 날름거린다. 별을 놓치면 폭주할 기세다!)', 'angry', '유성두꺼비']],
        p2: [['toadstar', '(꾸에에엑—! 삼켰던 별 조각이 구덩이 사방으로 쏟아진다!)', 'angry', '유성두꺼비']],
        outro: [['toadstar', '(쿨럭— 맑은 별 하나를 토해 내고는, 만족한 듯 눈을 감고 잠들었다.)', 'closed', '유성두꺼비']],
      }) },
    lvslime: { col: '#6ae07a', col2: '#ffe86a', glyph: '▲', amb: 'pixels', kind: 'machine', p2: ['Lv.∞', '경지 돌파! 경지 돌파! 각성!', 'levelup'], fin: 'Lv.9999 격파 — 옛 각성의 땅이 조용히 반짝인다',
      lines: () => ({
        intro: [
          ['lvslime', '[계측 불가] 위계 측정 오류가 발생했습니다. 작은 동족을 흡수합니다.', 'normal', 'Lv.9999'],
          ...(party('toria') ? [['toria', '찍?! 슬라임 주제에 숫자가 끝없이 올라가! 빨리 저 작은 애들부터 막아!', 'shock']] : []),
        ],
        l1: [['lvslime', '[알림] 성장 임계치 초과. 더 높은 위계로 도약합니다.', 'smirk', 'Lv.9999']],
        l2: [['lvslime', '[경고] 숫자만으로는 강해지지 않는다. 알고 있다. 하지만 멈출 수 없다.', 'angry', 'Lv.9999']],
        p2: [['lvslime', '경지 돌파! 경지 돌파! 끝없는 각성을 시작합니다!', 'angry', 'Lv.9999']],
        outro: [['lvslime', '[초기화] …위계 1. 아아… 바람이… 이렇게 가벼웠구나.', 'closed', 'Lv.9999']],
      }) },
    graus: { col: '#c84a5a', col2: '#e8c048', glyph: '⚖', amb: 'coins', kind: 'human', p2: ['원부의 끝', null, 'judge'], fin: '그라우스가 무너졌다',
      lines: () => ({
        intro: [
          ['graus', '호오, 아직도 그 낡은 검을 쥐고 있었나. 오늘이야말로 미납분을 전부 회수해 주마.', 'smirk'],
          ...(party('rud') ? [['rud', '사람 목숨에 이자를 붙이는 법전 따위, 오늘 여기서 찢어 버리겠어!', 'angry']] : []),
        ],
        l1: [['graus', '백광! 징수 원부에 너는 숫자 하나다. 아주 비싼 숫자지!', 'smirk']],
        l2: [
          ['graus', '착각하지 마라. 내가 베는 건 사람이 아니라 계산을 어지럽히는 오차뿐이다.', 'normal'],
          ...(party('toria') ? [['toria', '찍! 그놈의 숫자 타령! 할머니가 아플 때 넌 뭐 했어!', 'angry']] : []),
        ],
        p2: [['graus', '기사들, 방패를 세워라! 이 광장 전부가 담보다!', 'angry']],
        clash: [['graus', '숫자는 거짓말을 안 해… 내가 이겨야 계산이 맞는 거다!!', 'angry']],
        outro: [['graus', '…말도 안 돼. 내 원부가… 어디서부터 틀어진 거냐…', 'shock']],
      }) },
    edel: { col: '#d8e8ff', col2: '#8ab8e8', glyph: '⛨', amb: 'blade', kind: 'human', p2: ['백은의 창', null, 'blade'], fin: '',
      lines: edelLines },
    cassian: { col: '#c8343a', col2: '#e8e8f0', glyph: '⚔', amb: 'blade', kind: 'human', p2: ['둘째 자세', null, 'blade'], fin: '',
      lines: (b) => {
        if (b && b.name === '에델') return edelLines(b);
        if (ST.after('c6')) return {
          intro: [
            ['cassian', '관중의 함성이 뜨겁군. 여기선 한 치의 봐줌도 없다. 검을 들어라.', 'normal'],
            ...(party('toria') ? [['toria', '찍! 아저씨, 눈빛이 진지해졌어! 조심해!', 'shock']] : []),
          ],
          l1: [['cassian', '관중이 보고 있다. 스승님도 어딘가에서 이 검끝을 보고 계실 거다.', 'normal']],
          l2: [['cassian', '제국 광장의 칼바람을 견뎠다면, 내 왼발의 움직임도 보일 테지.', 'smirk']],
          p2: [['cassian', '블루에서의 나와는 다르다. 너도 그렇겠지.', 'smirk']],
          clash: [['cassian', '…무겁군. 그 검에 누구의 이름이 실려 있는 거지?', 'shock']],
          outro: [['cassian', '…졌다. 이번엔 네 걸음이 반 박자 빨랐어. 좋다.', 'smile']],
        };
        return {
          intro: [
            ['cassian', '잠깐 멈춰라. 그 검, 어디까지 벼려졌는지 내가 직접 재어 보겠다.', 'normal'],
            ...(party('toria') ? [['toria', '찍! 뻔뻔하네, 길 막고 시비 거는 건 기사단 버릇이야?', 'angry']] : []),
          ],
          l1: [['cassian', '발이 가볍군. 누구한테 배웠지?', 'smirk'], ['toria', '찍! 할머니한테!', 'angry']],
          l2: [['cassian', '어깨가 너무 열려 있다. 멋 부리려다 빗나가면 그때 끝장이다.', 'normal']],
          p2: [['cassian', '좋다. 스승님께 배운 두 번째 자세다.', 'normal']],
          clash: [['cassian', '……좋은 눈이다. 내 검이 아니라 나를 보고 있군.', 'smirk']],
          outro: [['cassian', '…거두지. 네 검끝엔 변명 따위가 없군. 계속 가 봐라.', 'smile']],
        };
      } },
    cassian2: { col: '#e84a4a', col2: '#f4f0e0', glyph: '⚔', amb: 'blade', kind: 'human', p2: ['마지막 초식', null, 'blade'], fin: '',
      lines: () => ({
        intro: [
          ['cassian', '휘장은 내려놓고 왔다. 오늘은 기사단이 아니라, 같은 길을 걷는 검사로서 서겠다.', 'smile'],
          ...(party('rud') ? [['rud', '…드디어 당신도 그 거추장스러운 망토를 벗었군.', 'smirk']] : []),
        ],
        l1: [['cassian', '스승님의 마지막 초식이다. 같이 배우자.', 'smirk']],
        l2: [['cassian', '속도에 망설임을 섞지 마라. 이제 우린 같은 높이에 섰다.', 'normal']],
        p2: [['cassian', '휘장 없이 드는 검은… 가볍군. 그래서 더 빠르다.', 'normal']],
        clash: [['cassian', '네 검은 누구를 위해 휘두르지? …아니, 대답 안 해도 된다. 이미 보인다.', 'smile']],
        outro: [['cassian', '…후련하다. 다음엔 등을 맞대고 싸워 보자고.', 'smile']],
      }) },
    kairon: { col: '#f0c848', col2: '#ffffff', glyph: '✦', amb: 'light', kind: 'human', p2: ['챔피언', null, 'champion'], fin: '',
      lines: () => ({
        intro: [
          ['kairon', '천 년의 무게를 짊어질 각오가 되어 있나. 그 검으로 증명해 보여라.', 'normal'],
          ...(party('lyra') ? [['lyra', '아버지… 저를 알아보지 못하셔도 좋아요. 이 칼날만큼은 멈춰 주세요.', 'cry']] : []),
        ],
        l1: [['kairon', '빠르다. 세린을 닮았군, 그 검 끝의 망설임 없는 궤적이.', 'normal']],
        l2: [
          ['kairon', '질서가 없으면 세상은 다시 색 전쟁의 잿더미가 된다. 내 죄가 무겁더라도, 그게 내가 지킨 평화다.', 'angry'],
          ...(party('cassian') ? [['cassian', '스승님… 그 평화의 값으로 아이들이 바래 가는 것까지 외면하셨습니까.', 'sad']] : []),
        ],
        p2: [['kairon', '천 년의 성광이라. …이 숫자가 나를 지켜 준 적은 단 한 번도 없다.', 'closed']],
        clash: party('lyra')
          ? [['lyra', '아버지! 이제 그만해요… 제발 내려놓아요.', 'cry']]
          : [['kairon', '…그 눈. 그날 수정 앞에서 마지막으로 본 눈이다.', 'shock']],
        outro: [['kairon', '…오래 걸렸구나. 이제는, 다음 새벽에게 맡겨도 되겠어.', 'closed']],
      }) },
    blacksun: { col: '#b87aff', col2: '#1a1028', glyph: '●', amb: 'void', kind: 'final', p2: ['닫히는 하늘', null, 'eclipse'], fin: '',
      lines: () => ({
        intro: [
          ['blacksun', '(빛도, 소리도, 이름도… 모두 안쪽으로 빨려 들어간다.)', 'angry', '흑점'],
          ...(party('toria') ? [['toria', '찍! 털이 다 곤두서! 그래도… 네 손 놓으면 안 될 것 같아!', 'shock']] : []),
        ],
        l1: [['kairon', '빛기둥을 맞춘다! 백광, 틈을 열어라!', 'angry']],
        l2: [
          ['blacksun', '(수많은 속삭임이 한데 뒤엉킨다. 「잊지 마」「내 이름을 불러 줘」…)', 'sad', '흑점'],
          ...(party('sepia') ? [['sepia', '관측 불가. 하지만 저 어둠 안에서, 수많은 음성 기록이 아직 살아 있습니다!', 'shock']] : []),
        ],
        p2: [['toria', '찍…! 하늘이 닫혀! 저 안에서 우는 소리가 겹겹이 들려!', 'cry']],
        p3: [
          ['serin', '조금만 더. …저 아이들, 다 이름이 있었어. 우리 손으로 불러 주자.', 'sad'],
          ...(party('lyra') ? [['lyra', '들리나요? 제가 여관에서 들었던 이름들… 전부 노래로 불러 드릴게요.', 'cry']] : []),
        ],
        outro: [['serin', '…다 돌아왔다. 이제 하늘에, 본래의 색이 다시 번지네.', 'smile']],
      }) },
  };
  const guardian = (b) => ({ col: b.D.col || '#c8c8d8', col2: '#f4ecdc', glyph: '▲', amb: /도깨비불/.test(b.name) ? 'souls' : /설인/.test(b.name) ? 'snow' : /집게/.test(b.name) ? 'bubbles' : /파수꾼/.test(b.name) ? 'steam' : 'crumbs', p2: ['수호자의 분노', null, 'guardian'], fin: U.josa(b.name, '이/가') + ' 길을 비켜섰다' });
  function stageOf(b) {
    if (b.bfx) return b.bfx;
    let st = T[b.type];
    if (!st && /^gd_hl_/.test(b.type)) st = guardian(b);
    if (!st) st = { col: b.D.col || '#e8c048', col2: '#f4ecdc', glyph: '✦', amb: 'glints', p2: ['둘째 막', null, 'guardian'], fin: U.josa(b.name, '이/가') + ' 쓰러졌다' };
    b.bfx = st;
    return st;
  }
  const titleParts = (b) => { const t = String(b.title || b.name); const i = t.lastIndexOf(' · '); return i > 0 ? [t.slice(0, i), t.slice(i + 3)] : ['', t]; };

  /* ═════════ 이름 카드 ═════════ */
  let cardT = null;
  function card(st, b, mode, name, small, sub) {
    const stage = document.getElementById('stage'); if (!stage) return;
    let el = document.getElementById('bosscard');
    if (!el) { el = document.createElement('div'); el.id = 'bosscard'; stage.appendChild(el); }
    const dur = mode === 'intro' ? 2.4 : mode === 'phase' ? 2.1 : 2.6;
    el.className = 'k-' + (st.kind || 'beast') + ' ' + mode;
    el.style.setProperty('--bc', st.col); el.style.setProperty('--bc2', st.col2 || '#f4ecdc'); el.style.setProperty('--bcd', dur + 's');
    const esc = (t) => String(t || '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]);
    el.innerHTML = '<div class="bc-band"></div>' + (st.kind === 'human' && mode !== 'final' ? '<div class="bc-slash"></div>' : '') + (st.kind === 'final' ? '<div class="bc-sun"></div>' : '')
      + '<div class="bc-glyph">' + esc(st.glyph) + '</div>' + (small ? '<div class="bc-small">' + esc(small) + '</div>' : '') + '<div class="bc-name">' + esc(name) + '</div>' + (sub ? '<div class="bc-sub">' + esc(sub) + '</div>' : '');
    el.hidden = false; void el.offsetWidth;
    clearTimeout(cardT); cardT = setTimeout(() => { el.hidden = true; el.innerHTML = ''; }, dur * 1000 + 60);
  }

  /* ═════════ 멈춤: 서로 다치지 않는 잠깐 ═════════ */
  const HOLD = { t: 0 };
  const bl0 = G.ui.blocking;
  G.ui.blocking = function () { return bl0.apply(this, arguments) || HOLD.t > 0; };   // 멈춘 동안 주인공 조작도 쉰다 (잠금 상태는 건드리지 않는다)
  function hold(b, sec) {
    b.holdT = Math.max(b.holdT || 0, sec);
    HOLD.t = Math.max(HOLD.t, sec);
    const p = W().player; if (p) { p.inv = Math.max(p.inv || 0, sec + 0.5); p.vx = p.vy = 0; }
    for (const e of W().ents) if (e.kind === 'shot' && e.owner !== 'player') e.dead = true;
  }
  G.story.onTick.push((dt) => { if (HOLD.t > 0) HOLD.t -= dt; });

  /* ═════════ 싸움 중 대사: 화면 아래 자막 한 줄 ═════════
     싸움을 멈추지 않는다 — 보스 이름표 바로 위, 작은 얼굴 + 이름 + 한 줄. 화면 한가운데(싸우는 자리)는 가리지 않는다.
     줄은 차례로 흐르고, 이야기 장면이 시작되거나 그 보스가 쓰러지면 바로 걷힌다 */
  const TK = { q: [], cur: null, t: 0, gap: 0, el: null };
  function talkEl() {
    if (TK.el && TK.el.isConnected) return TK.el;
    const stage = document.getElementById('stage'); if (!stage) return null;
    const el = document.createElement('div'); el.id = 'bosstalk'; el.hidden = true;
    el.innerHTML = '<canvas width="64" height="64"></canvas><div class="t"><small></small><b></b></div>';
    stage.appendChild(el); TK.el = el; return el;
  }
  const lineSec = (text) => U.clamp(1.7 + String(text).length * 0.06, 2.2, 4.4);
  /** 한 줄을 자막으로 (o: face · name · col · b(그 보스 — 쓰러지면 걷힌다)) */
  function say(who, text, o) {
    o = o || {};
    if (TK.q.length > 3) TK.q.shift();   // 밀린 줄은 버린다 — 싸움보다 늦게 말하지 않게
    TK.q.push({ who, text, face: o.face || 'normal', name: o.name, col: o.col || '#f0cc6e', b: o.b || null });
  }
  function show(l) {
    const el = talkEl(); if (!el) return;
    const nm = l.name || (l.who === 'hero' ? '' : (G.cast.name && G.cast.name(l.who)) || '');
    el.style.setProperty('--bt', l.col);
    const cv = el.querySelector('canvas'); cv.getContext('2d').clearRect(0, 0, 64, 64);
    if (G.portraits && (l.who === 'hero' || (G.cast && G.cast.get && G.cast.get(l.who)))) G.portraits.draw(cv, l.who === 'hero' ? 'hero' : l.who, l.face);
    el.querySelector('small').textContent = nm;
    el.querySelector('b').innerHTML = G.ui.markup(l.text);
    el.hidden = false; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    if (G.audio) G.audio.sfx('select');
  }
  function talkClear() { TK.q = []; TK.cur = null; TK.gap = 0; if (TK.el) { TK.el.classList.remove('on'); TK.el.hidden = true; } }
  G.story.onTick.push((dt) => {
    if (!TK.cur && !TK.q.length) return;
    // 이야기 장면 · 연출 · 기억 속에서는 걷는다 (결투가 끝나 대화창이 뜨는 순간 겹치지 않게)
    if (G.script.running || (G.cine.active && G.cine.active())) { talkClear(); return; }
    if (TK.cur) {
      TK.t -= dt;
      const b = TK.cur.b;
      if (b && (b.dead || b.dying) && TK.t > 0.35) TK.t = 0.35;
      if (TK.t <= 0.3 && TK.el) TK.el.classList.remove('on');
      if (TK.t <= 0) { TK.cur = null; TK.gap = 0.25; if (TK.el) TK.el.hidden = true; }
      return;
    }
    if ((TK.gap -= dt) > 0) return;
    const l = TK.q.shift(); if (!l) return;
    if (l.b && (l.b.dead || l.b.dying)) return;
    TK.cur = l; TK.t = lineSec(l.text); show(l);
  });
  const talking = () => !!TK.cur || TK.q.length > 0;
  /** 사람 보스의 대사 묶음을 자막으로 흘린다 (싸움은 그대로) */
  function talk(b, st, lines) {
    if (!lines || !lines.length || b.dead) return;
    for (const [who, text, face, nm] of lines) say(who, text, { face, name: nm, col: st.col, b });
  }

  /* ═════════ 흩날림 ═════════ */
  const rnd = (a, b2) => a + Math.random() * (b2 - a);
  const AMB = {
    petals: (b, x, y) => G.fx.part({ x, y, z: rnd(30, 60), vx: rnd(-14, 14), vy: rnd(-4, 6), vz: -12, life: 2.6, col: Math.random() < 0.5 ? '#ff9ac8' : '#ffd0e0', size: 2 }),
    crumbs: (b, x, y) => G.fx.part({ x, y, z: rnd(40, 70), vz: -30, g: 40, life: 1.6, col: Math.random() < 0.3 ? '#e8c048' : '#8a6a4a', size: 1 }),
    embers: (b, x, y) => G.fx.part({ x, y, z: 0, vx: rnd(-8, 8), vz: rnd(18, 36), life: 1.8, col: Math.random() < 0.5 ? '#ffb04a' : '#ff6a2a', size: 1, glow: true }),
    bubbles: (b, x, y) => G.fx.part({ x, y, z: 0, vx: rnd(-6, 6), vz: rnd(14, 26), life: 2, col: '#bfe8ff', size: Math.random() < 0.3 ? 2 : 1 }),
    sand: (b, x, y) => G.fx.part({ x: x - 120, y, z: rnd(2, 20), vx: rnd(70, 110), vz: rnd(-2, 4), life: 2.2, col: '#e8c890', size: 1 }),
    glints: (b, x, y) => G.fx.part({ x, y, z: rnd(4, 30), life: 0.5, col: '#ffffff', size: 1, glow: true }),
    wind: (b, x, y) => G.fx.part({ x: x - 140, y, z: rnd(6, 30), vx: rnd(200, 260), life: 1.1, col: '#e8f4ff', size: 1 }),
    snow: (b, x, y) => G.fx.part({ x, y, z: rnd(40, 70), vx: rnd(-10, 10), vz: -16, life: 3, col: '#ffffff', size: Math.random() < 0.3 ? 2 : 1 }),
    silver: (b, x, y) => G.fx.part({ x, y, z: rnd(30, 60), vz: -8, vx: rnd(-6, 6), life: 3, col: '#d8d8f0', size: 1, glow: true }),
    shadow: (b, x, y) => G.fx.part({ x, y, z: 0, vx: rnd(-6, 6), vz: rnd(8, 16), life: 2.2, col: Math.random() < 0.5 ? '#3a2a5a' : '#6a5aa8', size: 2 }),
    data: (b, x, y) => G.fx.part({ x, y, z: 0, vz: rnd(20, 40), life: 1.4, col: Math.random() < 0.7 ? '#6ad8ff' : '#ffffff', size: 1, glow: true }),
    steam: (b, x, y) => (Math.random() < 0.5 ? G.fx.part({ x, y, z: 2, vx: rnd(-10, 10), vz: rnd(12, 20), life: 1.6, col: '#c8c8d0', size: 2 }) : G.fx.part({ x, y, z: 4, vx: rnd(-40, 40), vz: rnd(30, 60), g: 160, life: 0.5, col: '#ffb04a', size: 1, glow: true })),
    echo: (b, x, y) => { if (Math.random() < 0.15) G.fx.ring(x, y, '#e8985a', 10, 0.8, 1); },
    mist: (b, x, y) => G.fx.part({ x, y, z: rnd(2, 10), vx: rnd(6, 14), life: 3, col: '#a8c8a8', size: 3 }),
    runes: (b, x, y) => G.fx.part({ x, y, z: rnd(6, 24), vz: 6, life: 1.4, col: Math.random() < 0.5 ? '#e8e0ff' : '#b87aff', size: 1, glow: true }),
    souls: (b, x, y) => G.fx.part({ x, y, z: 0, vx: rnd(-4, 4), vz: rnd(10, 18), life: 2.6, col: '#8ac8e8', size: 2, glow: true }),
    stars: (b, x, y) => G.fx.part({ x: x + 60, y: y - 40, z: rnd(40, 70), vx: -50, vy: 30, vz: -30, life: 1.4, col: Math.random() < 0.5 ? '#ffe86a' : '#ffffff', size: 1, glow: true }),
    pixels: (b, x, y) => G.fx.part({ x, y, z: rnd(0, 20), vz: 10, life: 0.9, col: Math.random() < 0.6 ? '#6ae07a' : '#ffe86a', size: 2 }),
    coins: (b, x, y) => G.fx.part({ x, y, z: rnd(40, 60), vz: -20, g: 60, life: 1.4, col: '#e8c048', size: 1, glow: true }),
    blade: (b, x, y) => G.fx.part({ x, y, z: rnd(4, 20), vx: rnd(-30, 30), life: 0.35, col: '#ffffff', size: 1 }),
    light: (b, x, y) => G.fx.part({ x, y, z: 0, vz: rnd(30, 50), life: 1.2, col: Math.random() < 0.5 ? '#fff2a8' : '#f0c848', size: 1, glow: true }),
    void: (b, x, y) => { const a = Math.atan2(b.y - y, b.x - x); G.fx.part({ x, y, z: rnd(10, 40), vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 2, col: Math.random() < 0.5 ? '#b87aff' : '#2a1a48', size: 2 }); },
  };
  function ambient(b, st, dt) {
    const f = AMB[st.amb]; if (!f) return;
    const rate = b.phase3 ? 34 : b.phase2 ? 22 : 11;
    b.ambC = (b.ambC || 0) + dt * rate;
    while (b.ambC >= 1) { b.ambC -= 1; f(b, b.x + rnd(-170, 170), b.y + rnd(-110, 90)); }
  }

  /* ═════════ 변신 ═════════ */
  const after = (sec, fn) => { const m0 = W().map; if (G.combat && G.combat.after) G.combat.after(sec, () => { if (W().map === m0) fn(); }); };
  const repeat = (count, gap, fn) => { for (let i = 1; i <= count; i++) after(i * gap, () => fn(i)); };
  function flash(col, a) { if (G.cine) G.cine.flash(col, 0.5, a == null ? 0.6 : a); }
  function burst(b, st, kind) {
    const x = b.x, y = b.y - (b.h || 30) / 2;
    for (let i = 0; i < 3; i++) after(i * 0.14, () => { if (!b.dead) G.fx.ring(x, y, i === 1 ? st.col2 : st.col, 26 + i * 24, 0.6, 3 - i); });
    G.fx.sparks(x, y, 40, st.col, 180); G.fx.shards(x, y, 24, st.col);
    const W0 = W();
    const dim = (k, sec) => { const m = W0.map; if (!m) return; if (m._bfxDark0 == null) m._bfxDark0 = m.dark || 0; m.dark = Math.max(m.dark || 0, k); if (sec < 100) after(sec, () => { if (W().map === m && m._bfxDark0 != null) { m.dark = m._bfxDark0; m._bfxDark0 = null; } }); };
    switch (kind) {
      case 'bloom': for (let i = 0; i < 60; i++) AMB.petals(b, x + rnd(-90, 90), y + rnd(-60, 60)); flash('#ff9ac8', 0.5); break;
      case 'quake': W0.shake(8, 1.2); for (let i = 0; i < 30; i++) G.fx.dust(x + rnd(-140, 140), b.y + rnd(-60, 60), 3); flash('#f0c848', 0.45); break;
      case 'erupt': for (let i = 0; i < 50; i++) AMB.embers(b, x + rnd(-80, 80), b.y + rnd(-50, 50)); flash('#ff7a3a', 0.6); W0.shake(6, 0.6); break;
      case 'ink': dim(0.55, 4); for (let i = 0; i < 40; i++) AMB.bubbles(b, x + rnd(-90, 90), b.y + rnd(-60, 60)); flash('#2a1a48', 0.7); break;
      case 'sunburst': flash('#fff2a8', 0.8); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (let k = 1; k < 6; k++) G.fx.part({ x: x + Math.cos(a) * k * 16, y: y + Math.sin(a) * k * 10, z: 4, life: 0.6 + k * 0.08, col: '#f0c860', size: 2, glow: true }); } break;
      case 'shatter': flash('#ffffff', 0.85); G.fx.shards(x, y, 60, '#e8e0ff'); for (let i = 0; i < 4; i++) after(i * 0.12, () => G.fx.ring(x + rnd(-40, 40), y + rnd(-30, 30), '#c8a8ff', 18, 0.5, 2)); break;
      case 'lightning': for (let i = 0; i < 4; i++) after(i * 0.17, () => { flash('#ffffff', 0.7); W().shake(5, 0.2); sfx('bolt'); G.fx.sparks(x + rnd(-120, 120), b.y + rnd(-70, 70), 16, '#e8f4ff', 200); }); break;
      case 'freeze': flash('#e8f8ff', 0.85); for (let i = 0; i < 70; i++) AMB.snow(b, x + rnd(-150, 150), y + rnd(-90, 90)); G.fx.ring(x, b.y, '#bfe8ff', 90, 1, 2); break;
      case 'crown': dim(0.45, 3.5); flash('#d8d8f0', 0.5); for (let i = 0; i < 40; i++) AMB.silver(b, x + rnd(-100, 100), y + rnd(-70, 70)); break;
      case 'shade': dim(0.75, 5); flash('#000000', 0.8); for (let i = 0; i < 40; i++) AMB.shadow(b, x + rnd(-120, 120), b.y + rnd(-70, 70)); break;
      case 'alarm': for (let i = 0; i < 5; i++) after(i * 0.3, () => flash('#ff2a3a', 0.35)); for (let i = 0; i < 40; i++) AMB.data(b, x + rnd(-120, 120), b.y + rnd(-60, 60)); break;
      case 'overheat': flash('#ffb04a', 0.6); W0.shake(6, 0.8); for (let i = 0; i < 50; i++) AMB.steam(b, x + rnd(-70, 70), b.y + rnd(-40, 40)); break;
      case 'echo': for (let i = 0; i < 6; i++) after(i * 0.11, () => G.fx.ring(x, y, '#e8985a', 20 + i * 22, 0.7, 2)); W0.shake(4, 0.8); break;
      case 'bell': for (let i = 0; i < 3; i++) after(i * 0.38, () => { G.fx.ring(x, y, '#c8b06a', 40 + i * 30, 0.9, 3); W().shake(4, 0.3); sfx('bell'); }); break;
      case 'rune': flash('#e8e0ff', 0.6); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; G.fx.part({ x: x + Math.cos(a) * 50, y: y + Math.sin(a) * 30, z: 6, vz: 20, life: 1.4, col: '#b87aff', size: 2, glow: true }); } break;
      case 'souls': dim(0.5, 3); for (let i = 0; i < 40; i++) AMB.souls(b, x + rnd(-120, 120), b.y + rnd(-60, 60)); flash('#8ac8e8', 0.4); break;
      case 'starfall': for (let i = 0; i < 40; i++) AMB.stars(b, x + rnd(-150, 150), y + rnd(-80, 40)); flash('#ffe86a', 0.5); break;
      case 'levelup': flash('#6ae07a', 0.6); for (let i = 0; i < 6; i++) after(i * 0.16, () => G.fx.float(x + rnd(-30, 30), y - 10 - i * 6, 'LEVEL UP!', '#ffe86a', { big: true, life: 1 })); break;
      case 'judge': flash('#e8c048', 0.5); for (let i = 0; i < 50; i++) AMB.coins(b, x + rnd(-120, 120), y + rnd(-60, 60)); W0.shake(4, 0.5); break;
      case 'blade': flash('#ffffff', 0.55); for (let i = 0; i < 8; i++) G.fx.slash(x + rnd(-30, 30), y + rnd(-20, 20), rnd(0, Math.PI * 2), '#ffffff', 22); break;
      case 'champion': flash('#fff2a8', 0.85); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; G.fx.part({ x, y: b.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 70, z: 2, vz: 50, g: 0, life: 1, col: '#f0c848', size: 2, glow: true }); } W0.shake(7, 0.8); break;
      case 'eclipse': dim(0.65, 999); flash('#000000', 0.9); W0.shake(8, 1.4); break;
      default: flash(st.col, 0.5); W0.shake(5, 0.5);
    }
  }

  /* ═════════ 등장 · 둘째 막 · 사람의 순간 ═════════ */
  function intro(b) {
    const st = stageOf(b), [small, name] = titleParts(b);
    card(st, b, 'intro', name, small, st.kind === 'human' ? '— 겨룬다 —' : st.kind === 'final' ? '— 마지막 싸움 —' : '');
    hold(b, 1.7);
    sfx(st.kind === 'machine' ? 'impact' : st.kind === 'human' ? 'clank' : st.kind === 'final' ? 'thunder' : 'growl');
    W().shake(st.kind === 'final' ? 7 : 4, 0.6);
    G.fx.ring(b.x, b.y - (b.h || 30) / 2, st.col, 60, 0.8, 3);
    b.bfxT = 0; b.barkT = 12 + Math.random() * 6; talkClear();
    const L = st.lines ? st.lines(b) : null;
    if (L && L.intro && L.intro.length) after(1.05, () => { if (!b.dead) talk(b, st, L.intro); });
    emit('intro', b);
  }
  function phase2(b) {
    const st = stageOf(b), [, name] = titleParts(b);
    const L = st.lines ? st.lines(b) : null;
    W().slowmo(0.3, 0.7); W().hitstop(0.12); if (W().zoomPulse) W().zoomPulse(1.10, 0.18, 12);
    hold(b, 1.4);
    sfx('growl');
    burst(b, st, st.p2[2]);
    card(st, b, 'phase', st.p2[0], name, '둘째 막');
    if (st.p2[1]) after(0.9, () => { if (!b.dead) G.cine.bubble(b, st.p2[1], { life: 2.6 }); });
    if (L && L.p2) after(1.1, () => { if (!b.dead) talk(b, st, L.p2); });
    emit('p2', b);
  }
  function clash(b) {
    const st = stageOf(b), p = W().player; if (!p) return;
    const L = st.lines ? st.lines(b) : null;
    // 칼날이 맞부딪친다 — 짧은 한 박자(0.9초)만, 이름 카드 없이 불꽃 · 섬광 · 서로 튕겨 나기
    hold(b, 0.9);
    W().slowmo(0.35, 0.6);
    const mx = (b.x + p.x) / 2, my = (b.y + p.y) / 2 - 12;
    repeat(5, 0.11, (n) => { if (b.dead) return; G.fx.sparks(mx, my, 10, n % 2 ? '#ffffff' : st.col, 140); sfx('clank'); W().shake(3, 0.12); });
    after(0.65, () => { if (b.dead) return; flash('#ffffff', 0.6); const a = Math.atan2(p.y - b.y, p.x - b.x); p.kx = Math.cos(a) * 240; p.ky = Math.sin(a) * 240; b.kx = -Math.cos(a) * 200; b.ky = -Math.sin(a) * 200; G.fx.ring(mx, my, st.col, 50, 0.5, 3); for (let i = 0; i < 3; i++) G.fx.slash(mx, my, rnd(0, Math.PI * 2), i ? st.col : '#ffffff', 20); });
    if (L && L.clash) after(0.7, () => { if (!b.dead) talk(b, st, L.clash); });
    emit('clash', b);
  }
  function phase3(b) {
    const st = stageOf(b), L = st.lines ? st.lines(b) : null;
    b.phase3 = true;
    hold(b, 1.4); W().slowmo(0.3, 0.8);
    burst(b, st, 'eclipse');
    card(st, b, 'phase', '일식', titleParts(b)[1], '셋째 막');
    // 조각에서 들은 이름들이 속삭인다
    const names = (G.story.shardNames && G.story.shardNames().length) ? G.story.shardNames() : ['아우룸', '벨라'];
    names.slice(0, 7).forEach((nm, i) => after(0.6 + i * 0.42, () => { if (!b.dead) G.cine.bubble(b, '…' + nm + '…', { life: 1.6 }); }));
    if (L && L.p3) after(0.9 + Math.min(7, names.length) * 0.42, () => { if (!b.dead) talk(b, st, L.p3); });
    emit('p3', b);
  }
  function tick(b, dt) {
    if (b.dead || b.dying || b.st === 'wait') return;
    const st = stageOf(b), r = b.hp / Math.max(1, b.maxHp);
    ambient(b, st, dt);
    if (st.lines && !b.bfxL1 && r <= 0.8 && !b.phase2) { b.bfxL1 = true; const L = st.lines(b); if (L && L.l1) talk(b, st, L.l1); emit('l1', b); }
    if (st.lines && !b.bfxL2 && r <= 0.58 && !b.phase2) { b.bfxL2 = true; const L = st.lines(b); if (L && L.l2) talk(b, st, L.l2); }
    if (st.kind === 'human' && !b.bfxClash && r <= 0.34 && r > 0.04) { b.bfxClash = true; clash(b); }
    if (st.kind === 'final' && !b.phase3 && r <= 0.25 && r > 0.02) phase3(b);
    // 사람 보스의 짧은 외침
    if (st.kind === 'human' && (b.barkT -= dt) <= 0) { b.barkT = 15 + Math.random() * 9; const BK = BARK[b.name] || BARK[b.type]; if (BK && HOLD.t <= 0 && !talking()) G.cine.bubble(b, U.pick(BK), { life: 1.6 }); }
  }
  const BARK = {
    카시안: ['발이 늦다!', '정면은 막힌다고 했다.', '한 번 더!', '좋아. 그거다.'],
    에델: ['창은 길다. 거리를 재시오.', '……흠.', '성녀님을 위하여.'],
    그라우스: ['이자가 붙는다!', '원부에 적어라!', '방패 앞에서 무릎 꿇어라!'],
    카이론: ['느리다.', '그게 전부인가.', '세린은 그보다 빨랐다.', '…좋다.'],
    '그림자 녹턴': ['그림자는 베이지 않는다.', '그분의 명이다.', '등불을 꺼라.'],
    '거울 속 나': ['나도 아파.', '똑같이 움직이네. 당연하지.', '배고파. 너도 그렇잖아.'],
  };

  /* ═════════ 보스 몸에 걸기 ═════════ */
  const start0 = Boss.prototype.start;
  Boss.prototype.start = function () {
    const was = this.st;
    start0.apply(this, arguments);
    if (was === 'wait' && this.st !== 'wait' && !this.noStage) intro(this);
  };
  const upd0 = Boss.prototype.update;
  Boss.prototype.update = function (dt, Wd) {
    if (this.holdT > 0 && !this.dying && !this.dead) {
      this.holdT -= dt; this.vx = this.vy = 0;
      if (this.flash > 0) this.flash -= dt;
      if (this.kx || this.ky) { G.ent.move(Wd.map, this, this.kx * dt, this.ky * dt); this.kx = U.approach(this.kx, 0, 900 * dt); this.ky = U.approach(this.ky, 0, 900 * dt); }
      return;
    }
    upd0.apply(this, arguments);
    if (!this.noStage) tick(this, dt);
  };
  // 둘째 막: 속도 ×1.3과 보스 고유의 변화는 예전 그대로, 「격노한다」 알림 대신 무대
  Boss.prototype.enrage = function () {
    this.speed *= 1.3;
    if (this.D.phase2) this.D.phase2(this);
    if (this.noStage) { sfx('growl'); W().shake(4, 0.5); return; }
    phase2(this);
  };
  // 겨루기 다치지 않게: 멈춘 동안 보스도 맞지 않는다
  const guards0 = Boss.prototype.guards;
  Boss.prototype.guards = function (info) { if (this.holdT > 0) return true; return guards0.apply(this, arguments); };
  // 격파
  const pk0 = Boss.prototype.preKill;
  Boss.prototype.preKill = function (info) {
    const was = this.dying;
    const r = pk0.apply(this, arguments);
    if (!was && this.dying && !this.duel && !this.noStage) {
      emit('down', this);
      const st = stageOf(this), [, name] = titleParts(this);
      if (st.fin) card(st, this, 'final', name, '격파', st.fin);
      const L = st.lines ? st.lines(this) : null;
      if (L && L.outro && L.outro.length) {
        for (const [who, text, face, nm] of L.outro) say(who, text, { face, name: nm, col: st.col });
      }
      if (W().zoomPulse) W().zoomPulse(1.12, 0.35, 10);
      const self = this;
      repeat(5, 0.26, (n) => { G.fx.ring(self.x, self.y - (self.h || 30) / 2, n % 2 ? st.col : st.col2, 20 + n * 18, 0.5, 2); });
      if (W().map && W().map._bfxDark0 != null) { W().map.dark = W().map._bfxDark0; W().map._bfxDark0 = null; }
      if (this.type === 'blacksun' && W().map) W().map.dark = 0;
    }
    return r;
  };
  // 둘째 막부터 발밑에 기운
  const draw0 = Boss.prototype.draw;
  Boss.prototype.draw = function (g, cx, cy) {
    if (this.phase2 && !this.hidden && !this.dead && !this.noStage) {
      const st = stageOf(this), x = Math.round(this.x - cx), y = Math.round(this.y - cy), t = this.t || 0;
      const rw = (this.r || 16) * 1.5 + Math.sin(t * 4) * 2;
      g.globalAlpha = 0.22 + Math.sin(t * 3) * 0.08; g.fillStyle = st.col;
      g.beginPath(); g.ellipse(x, y, rw, rw * 0.38, 0, 0, Math.PI * 2); g.fill();
      if (this.phase3) { g.globalAlpha = 0.18; g.fillStyle = st.col2; g.beginPath(); g.ellipse(x, y, rw * 1.6, rw * 0.6, 0, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
    }
    return draw0.apply(this, arguments);
  };
  function getStageLines(type, bossMock) {
    const b = bossMock && typeof bossMock === 'object' ? Object.assign({}, bossMock) : { type, name: '' };
    if (!b.type) b.type = type;
    const st = T[type] || (b.type && T[b.type]) || null;
    if (!st) return { type, intro: [], l1: [], l2: [], p2: [], clash: [], p3: [], outro: [] };
    const raw = st.lines ? (st.lines(b) || {}) : {};
    const arr = (v) => (Array.isArray(v) ? v.slice() : []);
    const p2Lines = arr(raw.p2);
    if (!p2Lines.length && st.p2 && st.p2[1]) p2Lines.push([type, st.p2[1], 'angry', b.name || st.p2[0]]);
    return {
      type,
      intro: arr(raw.intro),
      l1: arr(raw.l1),
      l2: arr(raw.l2),
      p2: p2Lines,
      clash: arr(raw.clash),
      p3: arr(raw.p3),
      outro: arr(raw.outro),
    };
  }
  G.bossfx = { T, stageOf, card, hold, HOLD, on: (fn) => LIS.push(fn), emit, say, talking, talkClear, TK, getStageLines };
})();
