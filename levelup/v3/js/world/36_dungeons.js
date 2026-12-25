/* 던전마다 다른 꼴: 방 이름 · 방 안의 퍼즐과 적은 이야기 파일 그대로 두고, 자리 · 모양 · 층 · 바닥 · 벽 · 장식 · 공기를 바꾼다.
   d1 뿌리굴      — 자연 동굴: 굽은 흙벽 · 뿌리 바닥 · 버섯 불빛 · 하나로 트인 큰 굴
   d2 황금 광산   — 층층이 내려가는 갱도: 입구 → 지하 1층 → 2층 → 3층 황금 광맥 (사다리 계단)
   d3 해저 동굴   — 물에 잠긴 굴: 젖은 돌 · 산호 불빛 · 거품 · 물이 찬 큰 굴
   d4 태양 피라미드 — 위로 오르는 피라미드: 넓은 1층 → 2층 → 꼭대기 (기둥 늘어선 방)
   d5 거꾸로 선 탑 — 아래로 내려가는 둥근 탑: 층마다 둥근 방, 거울 바닥
   d6 구름 신전   — 벽 없는 하늘섬: 가장자리 밖은 허공, 좁은 구름다리
   d7 서리 무덤   — 긴 지하 묘당: 세 방이 이어진 긴 회랑 · 푸른 불꽃 · 묘비
   d8 은빛 광맥   — 칠흑 같은 광맥: 은빛 결의 벽 · 스스로 빛나는 수정
   d9 녹턴의 성   — 성: 붉은 융단이 깔린 큰 회랑 · 기둥 · 깃발 · 촛불
   d11 정거장 심층 — 둥근 금속 방 · 푸른 등 · 불꽃 튀는 공기 */
(function () {
  'use strict';
  const G = globalThis.G;
  const TL = G.tiles, O = G.objs.O;
  const T = TL.T;
  const DUN = G.dungeon.DUN;
  const set = (id, o) => { const D = DUN[id]; if (!D) return; Object.assign(D, o); };
  const shape = (id, map) => { const D = DUN[id]; if (!D) return; for (const [k, sh] of Object.entries(map)) if (D.rooms[k]) D.rooms[k].shape = sh; };

  // d1 뿌리굴 — 자연 동굴
  set('d1', { floor: T.ROOTS, wall: 'root', shape: 'cave', merge: [['0,1', '1,1']], decor: [O.PEBBLE, O.TALL, O.ROCK, O.STUMP, O.SHROOM, O.SHROOM, O.FLOWER, O.TALL], decorRate: 0.2, ambient: 'spores', sconce: 'rgba(140,240,140,0.2)', sconceStep: 5, glowObjs: [O.SHROOM], glowCol: 'rgba(160,255,140,0.24)', bannerSub: '숨 쉬는 뿌리 아래, 잊힌 숲의 심장' });
  shape('d1', { '2,2': 'rect', '1,0': 'round' });

  // d2 황금 광산 — 층층이 내려가는 갱도
  set('d2', {
    floor: T.ORE, wall: 'mine', shape: 'cave', ambient: 'dust', sconce: 'rgba(255,190,110,0.28)', sconceStep: 4, sideSconce: true, decor: [O.CRATE, O.BARREL, O.ROCK, O.PEBBLE, O.RUBBLE, O.CRYSTAL, O.BARREL], decorRate: 0.18,
    glowObjs: [O.CRYSTAL], glowCol: 'rgba(255,210,120,0.22)', bannerSub: '꺼진 등불 아래 잠든 황금 광맥',
    pos: { '1,3': [1, 0], '0,2': [0, 2], '1,2': [1, 2], '2,2': [2, 2], '0,1': [0, 4], '1,1': [1, 4], '2,1': [2, 4], '2,0': [2, 6], '3,0': [3, 6] },
    floors: { '1,3': '갱도 입구', '0,2': '지하 1층', '1,2': '지하 1층', '2,2': '지하 1층', '0,1': '지하 2층', '1,1': '지하 2층', '2,1': '지하 2층', '2,0': '지하 3층 — 황금 광맥', '3,0': '지하 3층 — 황금 광맥' },
  });
  shape('d2', { '2,1': 'rect', '2,0': 'round' });

  // d3 해저 동굴 — 물에 잠긴 굴
  set('d3', {
    floor: T.WETSTONE, wall: 'rock', shape: 'cave', ambient: 'bubbles', sconce: 'rgba(110,200,255,0.18)', sconceStep: 5, decor: [O.CORAL, O.REED, O.PEBBLE, O.ROCK, O.CORAL, O.CRYSTAL, O.LILY], decorRate: 0.19, merge: [['0,2', '0,1']],
    glowObjs: [O.CORAL, O.CRYSTAL], glowCol: 'rgba(120,210,255,0.24)', bannerSub: '깊은 물결이 삼킨 산호빛 회랑',
  });
  shape('d3', { '1,0': 'round' });

  // d4 태양 피라미드 — 위로 오른다
  set('d4', {
    floor: T.HIERO, wall: 'sand', ambient: 'dust', sconce: 'rgba(255,205,125,0.28)', sconceStep: 4, sideSconce: true, decor: [O.POTS, O.BONES, O.RUBBLE, O.POTS, O.PILLAR, O.BANNER], decorRate: 0.16,
    bannerSub: '황금 모래 위에 솟은 태양의 제단',
    pos: { '1,3': [1, 5], '0,2': [0, 4], '1,2': [1, 4], '2,2': [2, 4], '0,1': [0, 2], '1,1': [1, 2], '2,1': [2, 2], '1,0': [1, 0] },
    floors: { '1,3': '피라미드 입구', '0,2': '1층', '1,2': '1층', '2,2': '1층', '0,1': '2층', '1,1': '2층', '2,1': '2층', '1,0': '꼭대기 — 태양의 방' },
  });
  shape('d4', { '0,2': 'hall', '2,2': 'hall', '2,1': 'hall', '0,1': 'hall', '1,3': 'hall' });

  // d5 거꾸로 선 탑 — 아래로 내려가는 둥근 층
  set('d5', {
    floor: T.MIRROR, wall: 'mirror', shape: 'round', ambient: 'motes', sconce: 'rgba(205,165,255,0.28)', sconceStep: 4, sideSconce: true, decor: [O.CRYSTAL, O.PILLAR, O.SHROOM, O.BANNER], decorRate: 0.14,
    glowObjs: [O.CRYSTAL, O.SHROOM], glowCol: 'rgba(200,160,255,0.24)', bannerSub: '거울 바닥에 비친 거꾸로 선 하늘',
    pos: { '1,3': [1, 0], '0,2': [0, 2], '1,2': [1, 2], '2,2': [2, 2], '0,1': [0, 1], '1,1': [1, 4], '2,1': [2, 4], '1,0': [1, 6] },
    floors: { '1,3': '거꾸로 1층', '0,2': '거꾸로 2층', '1,2': '거꾸로 2층', '2,2': '거꾸로 2층', '0,1': '거울 뒤', '1,1': '거꾸로 3층', '2,1': '거꾸로 3층', '1,0': '탑의 뿌리' },
  });

  // d6 구름 신전 — 벽 없는 하늘섬
  set('d6', { floor: T.SKYTILE, wall: 'marble', shape: 'open', ambient: 'mist', decor: [O.PILLAR, O.FLOWER, O.CRYSTAL, O.BANNER], decorRate: 0.1, glowObjs: [O.CRYSTAL], glowCol: 'rgba(255,235,200,0.24)', bannerSub: '구름다리 너머, 바람이 머무는 성역' });

  // d7 서리 무덤 — 긴 묘당 회랑
  set('d7', { floor: T.ICEBRICK, wall: 'ice', ambient: 'mist', sconce: 'rgba(140,215,255,0.28)', sconceStep: 4, sideSconce: true, decor: [O.GRAVE, O.ICESPIKE, O.BONES, O.GRAVE, O.CRYSTAL, O.BANNER], decorRate: 0.18, glowObjs: [O.CRYSTAL], glowCol: 'rgba(160,225,255,0.24)', merge: [['1,3', '1,2'], ['1,2', '1,1'], ['2,2', '2,1']], bannerSub: '푸른 불꽃이 얼어붙은 영구동토의 묘당' });
  shape('d7', { '1,3': 'hall', '1,2': 'hall', '1,1': 'hall', '1,0': 'round' });

  // d8 은빛 광맥 — 칠흑 속 수정 불빛
  set('d8', {
    floor: T.CAVE, wall: 'vein', shape: 'cave', ambient: 'sparks', sconce: 'rgba(180,205,255,0.18)', sconceStep: 5, decor: [O.CRYSTAL, O.RUBBLE, O.ROCK, O.CRYSTAL, O.PEBBLE, O.CRYSTAL], decorRate: 0.18, glowObjs: [O.CRYSTAL], glowCol: 'rgba(200,220,255,0.34)', bannerSub: '칠흑을 가르는 은빛 수정의 맥동',
  });
  shape('d8', { '1,2': 'rect', '1,0': 'round' });

  // d9 녹턴의 성 — 붉은 융단의 회랑
  set('d9', { floor: T.CHECKER, wall: 'castle', ambient: 'motes', sconce: 'rgba(255,210,140,0.3)', sconceStep: 4, sideSconce: true, decor: [O.BANNER, O.PILLAR, O.BANNER, O.GRAVE, O.CRYSTAL], decorRate: 0.14, glowObjs: [O.CRYSTAL], glowCol: 'rgba(220,160,255,0.2)', merge: [['1,3', '1,2']], bannerSub: '붉은 융단 끝에 깃든 영원한 황혼' });
  shape('d9', { '1,3': 'hall', '1,2': 'hall', '0,2': 'hall', '2,2': 'hall' });
  for (const k of ['1,3', '1,2', '1,1', '1,0']) if (DUN.d9 && DUN.d9.rooms[k]) DUN.d9.rooms[k].runner = true;

  // d11 정거장 심층 — 둥근 금속 방
  set('d11', { floor: T.PANEL, wall: 'tech', shape: 'round', ambient: 'sparks', sconce: 'rgba(120,225,255,0.28)', sconceStep: 4, decor: [O.CRATE, O.CRYSTAL, O.RUBBLE, O.BARREL], decorRate: 0.12, glowObjs: [O.CRYSTAL], glowCol: 'rgba(120,235,255,0.28)', bannerSub: '불꽃 튀는 격벽 너머, 잠든 핵' });
  shape('d11', { '1,0': 'rect' });

  // ── 고원 굴 10곳 (hl_*) — 45_highlands.js 로드 뒤에도 안전하게 적용되도록 스타일 테이블 보관 ──
  const HL_STYLES = {
    hl_green: {
      cfg: { floor: T.ROOTS, wall: 'root', shape: 'cave', ambient: 'spores', sconce: 'rgba(145,245,140,0.24)', sconceStep: 4, sideSconce: true, decor: [O.SHROOM, O.FLOWER, O.STUMP, O.TALL, O.PEBBLE, O.ROCK], decorRate: 0.2, glowObjs: [O.SHROOM], glowCol: 'rgba(155,255,145,0.28)', bannerSub: '초록 바람이 스며드는 이끼 낀 언덕 굴' },
      shapes: { '1,1': 'cave', '0,1': 'rect', '2,1': 'cave', '1,0': 'round', '0,0': 'round' },
    },
    hl_red: {
      cfg: { floor: T.ORE, wall: 'mine', shape: 'cave', ambient: 'sparks', sconce: 'rgba(255,145,85,0.32)', sconceStep: 4, sideSconce: true, decor: [O.CRATE, O.BARREL, O.RUBBLE, O.CRYSTAL, O.ROCK, O.BONES], decorRate: 0.19, glowObjs: [O.CRYSTAL], glowCol: 'rgba(255,165,95,0.3)', bannerSub: '식지 않은 숯불이 붉게 숨 쉬는 고원 갱도' },
      shapes: { '1,1': 'hall', '0,1': 'cave', '2,1': 'cave', '1,0': 'round', '0,0': 'round' },
    },
    hl_blue: {
      cfg: { floor: T.WETSTONE, wall: 'rock', shape: 'cave', ambient: 'bubbles', sconce: 'rgba(105,210,255,0.26)', sconceStep: 4, sideSconce: true, decor: [O.CORAL, O.REED, O.LILY, O.CRYSTAL, O.PEBBLE, O.ROCK], decorRate: 0.2, glowObjs: [O.CORAL, O.CRYSTAL], glowCol: 'rgba(115,220,255,0.28)', bannerSub: '파도 소리가 천장에 메아리치는 벼랑 굴' },
      shapes: { '1,1': 'cave', '0,1': 'cave', '2,1': 'rect', '1,0': 'round', '0,0': 'round' },
    },
    hl_amber: {
      cfg: { floor: T.DRY, wall: 'sand', shape: 'cave', ambient: 'dust', sconce: 'rgba(255,180,95,0.3)', sconceStep: 4, sideSconce: true, decor: [O.POTS, O.FLOWER, O.STUMP, O.BANNER, O.ROCK, O.SHROOM], decorRate: 0.18, glowObjs: [O.SHROOM], glowCol: 'rgba(255,190,110,0.26)', bannerSub: '단풍잎과 도깨비불이 춤추는 가을 봉우리' },
      shapes: { '1,1': 'hall', '0,1': 'cave', '2,1': 'cave', '1,0': 'round', '0,0': 'round' },
    },
    hl_yellow: {
      cfg: { floor: T.HIERO, wall: 'sand', shape: 'hall', ambient: 'dust', sconce: 'rgba(255,215,120,0.3)', sconceStep: 4, sideSconce: true, decor: [O.POTS, O.PILLAR, O.RUBBLE, O.BONES, O.BANNER, O.CRYSTAL], decorRate: 0.17, glowObjs: [O.CRYSTAL], glowCol: 'rgba(255,225,130,0.26)', bannerSub: '황금 사암이 바람을 품은 언덕 위 신당' },
      shapes: { '1,2': 'rect', '1,1': 'hall', '0,1': 'hall', '2,1': 'hall', '1,0': 'round', '0,0': 'round' },
    },
    hl_purple: {
      cfg: { floor: T.MIRROR, wall: 'mirror', shape: 'round', ambient: 'motes', sconce: 'rgba(210,160,255,0.3)', sconceStep: 4, sideSconce: true, decor: [O.CRYSTAL, O.PILLAR, O.SHROOM, O.BANNER, O.FLOWER], decorRate: 0.16, glowObjs: [O.CRYSTAL, O.SHROOM], glowCol: 'rgba(215,165,255,0.28)', bannerSub: '노을빛 거울이 시간의 결을 비추는 고원 굴' },
      shapes: { '1,2': 'round', '1,1': 'round', '0,1': 'rect', '2,1': 'round', '1,0': 'round', '0,0': 'round' },
    },
    hl_mist: {
      cfg: { floor: T.WETSTONE, wall: 'root', shape: 'cave', ambient: 'mist', sconce: 'rgba(135,235,215,0.26)', sconceStep: 4, sideSconce: true, decor: [O.REED, O.LILY, O.SHROOM, O.FLOWER, O.PEBBLE, O.ROCK], decorRate: 0.2, glowObjs: [O.SHROOM], glowCol: 'rgba(140,240,220,0.28)', bannerSub: '안개가 문턱에서 숨을 고르는 신비의 굴' },
      shapes: { '1,1': 'cave', '0,1': 'cave', '2,1': 'cave', '1,0': 'round', '0,0': 'round' },
    },
    hl_white: {
      cfg: { floor: T.ICEBRICK, wall: 'ice', shape: 'cave', ambient: 'mist', sconce: 'rgba(155,220,255,0.3)', sconceStep: 4, sideSconce: true, decor: [O.ICESPIKE, O.GRAVE, O.CRYSTAL, O.BONES, O.BANNER, O.ROCK], decorRate: 0.19, glowObjs: [O.CRYSTAL], glowCol: 'rgba(170,230,255,0.3)', bannerSub: '영원의 눈꽃이 천장에 매달린 봉우리 굴' },
      shapes: { '1,1': 'hall', '0,1': 'cave', '2,1': 'cave', '1,0': 'round', '0,0': 'round' },
    },
    hl_gray: {
      cfg: { floor: T.GRATE, wall: 'tech', shape: 'rect', ambient: 'sparks', sconce: 'rgba(180,205,235,0.26)', sconceStep: 4, sideSconce: true, decor: [O.CRATE, O.BARREL, O.RUBBLE, O.CRYSTAL, O.PILLAR], decorRate: 0.16, glowObjs: [O.CRYSTAL], glowCol: 'rgba(185,225,255,0.28)', bannerSub: '낡은 톱니와 측량 표지가 남은 잿빛 고원' },
      shapes: { '1,1': 'hall', '0,1': 'rect', '2,1': 'hall', '1,0': 'round', '0,0': 'round' },
    },
    hl_black: {
      cfg: { floor: T.CAVE, wall: 'castle', shape: 'cave', ambient: 'motes', dark: 0.52, sconce: 'rgba(175,150,255,0.28)', sconceStep: 4, sideSconce: true, decor: [O.GRAVE, O.CRYSTAL, O.BANNER, O.BONES, O.PILLAR], decorRate: 0.16, glowObjs: [O.CRYSTAL], glowCol: 'rgba(185,155,255,0.36)', bannerSub: '별 없는 밤에도 등불 하나 꺼지지 않는 굴' },
      shapes: { '1,1': 'hall', '0,1': 'cave', '2,1': 'cave', '1,0': 'round', '0,0': 'round' },
    },
  };
  const applyHLStyles = () => {
    for (const [id, st] of Object.entries(HL_STYLES)) {
      if (!DUN[id]) continue;
      set(id, st.cfg);
      shape(id, st.shapes);
    }
  };
  G.dungeon.HL_STYLES = HL_STYLES;
  G.dungeon.applyHLStyles = applyHLStyles;
  applyHLStyles();

  // 스스로 빛나는 사물 (버섯 · 산호 · 수정): 지도에 들어설 때 불빛을 단다
  const glowAdd = (m) => {
    const D = m.dungeon && DUN[m.dungeon]; if (!D || !D.glowObjs || m.glowDone) return;
    m.glowDone = true;
    for (let i = 0; i < m.w * m.h; i++) if (D.glowObjs.includes(m.obj[i])) m.lights.push({ x: (i % m.w) * 16 + 8, y: ((i / m.w) | 0) * 16 + 4, r: 44, warm: D.glowCol || 'rgba(200,220,255,0.2)' });
  };
  G.story.enterHooks.push(glowAdd);
})();
