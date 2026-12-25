/* 월드 대규모 확장 모듈 (840×630 대륙 전용)
   1. 12개 마을 외곽 광장·경계에 지역 특화 건축/자연 소품 + 야간 등불(m.lights) 대폭 보강
      (문/길/기존 건물/NPC/워프 비침범, 보행 가능 안전 규칙 준수)
   2. 840×630 야외 들판 전역에 24개 신규 지역 랜드마크 배치
      (OW.hooks 기반 !m.blocked 안전 스냅 + 세계관 기록·소소한 보상·안개 밝히기·마일스톤)
   3. 10개 본 던전(d1~d9, d11)에 탐험 보너스 비밀 회랑·고대 유적 방(총 18개 방) 안전 연결
      + 실내 분위기 광원/파티클 밀도 강화 (기존 퍼즐·문·계단 좌표 100% 보존) */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, TL = G.tiles, OB = G.objs;
  const T = TL.T, O = OB.O, TS = TL.TS;
  const OW = G.ow, ST = G.story;
  const S = () => G.state;
  const f = (k) => !!S().flags[k];
  const px = (tx) => tx * TS + 8, py = (ty) => ty * TS + 12;

  /* ───────── 공통 유틸 ───────── */
  const NATURAL = new Set([
    T.GRASS, T.DIRT, T.SAND, T.SNOW, T.ASH, T.DARK,
    T.MEADOW, T.MOSS, T.GRAVEL, T.LEAVES, T.MUD, T.DRY,
    T.ROCKY, T.PETALS, T.CRACKED,
  ]);
  const PAVED = new Set([T.COBBLE, T.BRICK, T.MARBLE, T.SANDSTONE, T.PLANK, T.PLAZA, T.ROAD, T.STONE, T.TILE]);
  const BAD_GROUND = new Set([T.CLIFF, T.STAIRS, T.WATER, T.DEEP, T.LAVA, T.CLOUD, T.BRIDGE, T.WALL, T.VOID, T.PIT]);
  const isSolidObj = (o) => !!(o && OB.DEF[o] && OB.DEF[o].solid);

  function safeItem(preferred, fallback) {
    const IT = G.data && G.data.ITEMS;
    if (!IT) return preferred;
    if (IT[preferred]) return preferred;
    if (fallback && IT[fallback]) return fallback;
    return 'potion_r';
  }

  /* ───────── 1. 12개 마을 외곽 광장·경계 디테일 확장 ───────── */
  const TOWN_THEME = {
    green: {
      soft: [O.FLOWER, O.FLOWER, O.TALL],
      edge: [O.PLANTER, O.BENCH, O.HAY, O.SCARECROW, O.TREE, O.BUSH],
      lamp: 'rgba(255,220,130,0.22)', lampR: 54, count: 26, border: 14,
      note: '꽃길과 등불, 건초 더미',
    },
    red: {
      soft: [O.PEBBLE, O.BONES],
      edge: [O.CRATE, O.BARREL, O.POTS, O.BANNER, O.ROCK],
      lamp: 'rgba(255,140,70,0.28)', lampR: 60, count: 26, border: 16,
      note: '화로 등불과 대장간 깃발',
    },
    blue: {
      soft: [O.PEBBLE, O.FLOWER, O.REED],
      edge: [O.PALM, O.NET, O.BARREL, O.BENCH, O.BANNER],
      lamp: 'rgba(255,230,155,0.24)', lampR: 58, count: 26, border: 14,
      note: '야자수와 항구 표지 등불',
    },
    yellow: {
      soft: [O.PEBBLE, O.CACTUS],
      edge: [O.PALM, O.POTS, O.CRATE, O.CART, O.BANNER],
      lamp: 'rgba(255,215,110,0.26)', lampR: 58, count: 28, border: 16,
      note: '상인 좌판과 야자수, 황금 깃발',
    },
    purple: {
      soft: [O.FLOWER, O.FLOWER, O.SHROOM],
      edge: [O.BLOSSOM, O.PLANTER, O.BENCH, O.FLOWER],
      lamp: 'rgba(205,155,255,0.26)', lampR: 58, count: 28, border: 16,
      note: '반딧불 연못가와 보랏빛 꽃길',
    },
    rainbow: {
      soft: [O.FLOWER, O.FLOWER, O.TALL],
      edge: [O.BLOSSOM, O.PLANTER, O.BANNER, O.BENCH],
      lamp: 'rgba(255,195,230,0.28)', lampR: 60, count: 26, border: 16,
      note: '구름 아치 깃발과 꽃 화단',
    },
    white: {
      soft: [O.PEBBLE, O.FLOWER],
      edge: [O.SNOWTREE, O.PINE, O.BENCH, O.ICESPIKE, O.BARREL],
      lamp: 'rgba(180,225,255,0.25)', lampR: 56, count: 26, border: 14,
      note: '온천 정자 쉼터와 눈꽃 가로수',
    },
    gray: {
      soft: [O.PEBBLE, O.RUBBLE],
      edge: [O.PILLAR, O.CRATE, O.BARREL, O.RUBBLE, O.BENCH],
      lamp: 'rgba(255,190,110,0.22)', lampR: 52, count: 26, border: 16,
      note: '증기 기둥과 작업등, 고철 상자',
    },
    black: {
      soft: [O.PEBBLE, O.TALL],
      edge: [O.PILLAR, O.GRAVE, O.BANNER, O.BENCH],
      lamp: 'rgba(255,220,120,0.32)', lampR: 66, count: 32, border: 20,
      note: '촘촘한 가스등과 고대 석주',
    },
    colorful: {
      soft: [O.FLOWER, O.PEBBLE],
      edge: [O.CART, O.CRATE, O.BARREL, O.BANNER, O.BLOSSOM],
      lamp: 'rgba(255,175,95,0.26)', lampR: 58, count: 26, border: 16,
      note: '발명 모형 수레와 축제 깃발',
    },
    mist: {
      soft: [O.REED, O.REED, O.FLOWER],
      edge: [O.NET, O.BARREL, O.REED, O.BENCH, O.PILLAR],
      lamp: 'rgba(145,245,225,0.26)', lampR: 58, count: 26, border: 16,
      note: '수상 데크 갈대와 안개 등불',
    },
    amber: {
      soft: [O.FLOWER, O.TALL],
      edge: [O.TREE, O.BLOSSOM, O.BANNER, O.PILLAR, O.HAY, O.CART],
      lamp: 'rgba(255,175,90,0.28)', lampR: 60, count: 28, border: 16,
      note: '단풍 신사 깃발과 석주 쉼터',
    },
  };

  function expandTowns(m) {
    const W = m.w, H = m.h;
    const I = (x, y) => y * W + x;
    // 전 마을 공용 보호 마스크 (건물·문·NPC·워프·씨앗·명소)
    const res = new Uint8Array(W * H);
    const mark = (x, y, r) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H) res[I(xx, yy)] = 1;
      }
    };
    for (const b of m.buildings || []) {
      for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) {
        if (m.inb(x, y)) res[I(x, y)] = 1;
      }
      if (b.doorX != null) for (let y = b.doorY; y <= b.doorY + 3; y++) mark(b.doorX, y, 1);
    }
    for (const wp of m.warps || []) {
      for (let y = wp.y - 1; y <= wp.y + (wp.h || 1) + 1; y++) for (let x = wp.x - 2; x <= wp.x + (wp.w || 1) + 1; x++) {
        if (m.inb(x, y)) res[I(x, y)] = 1;
      }
    }
    for (const sp of ST.people.world || []) if (typeof sp.x === 'number') mark(sp.x, sp.y, 1);
    for (const sd of ST.seeds || []) if (sd.map === 'world') mark(sd.x, sd.y, 2);
    for (const p of Object.values(OW.poi || {})) if (p && typeof p.x === 'number') mark(p.x, p.y, 2);
    for (const mk of Object.values(OW.marks || {})) if (mk) mark(mk.x + (mk.w >> 1), mk.y + (mk.h >> 1), 3);

    const canWalkBg = (x, y) => {
      if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) return false;
      const i = I(x, y), t = m.ter[i];
      if (BAD_GROUND.has(t) || OW.sea[i] || m.solidExtra[i]) return false;
      return true;
    };
    const isClear = (x, y) => {
      if (!canWalkBg(x, y)) return false;
      const i = I(x, y);
      if (res[i] || m.obj[i] || OW.roadTiles[i]) return false;
      return NATURAL.has(m.ter[i]);
    };
    // 고체 소품은 주변이 이미 막혀 있으면 놓지 않아 좁은 길목 봉쇄를 원천 차단한다
    const canPlaceSolid = (x, y) => {
      if (!isClear(x, y)) return false;
      let blockedNb = 0, pavedNb = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy;
        const j = I(nx, ny);
        if (m.solidExtra[j] || isSolidObj(m.obj[j]) || BAD_GROUND.has(m.ter[j])) blockedNb++;
        if (PAVED.has(m.ter[j]) || OW.roadTiles[j]) pavedNb++;
      }
      if (blockedNb >= 2) return false;
      if (pavedNb >= 4) return false;
      return true;
    };

    OW.townDecorCount = {};
    for (const [n, cfg] of Object.entries(TOWN_THEME)) {
      const tw = OW.towns[n]; if (!tw) continue;
      const E = tw.outer || { x0: Math.max(3, tw.x - 8), y0: Math.max(3, tw.y - 8), x1: Math.min(W - 4, tw.x + tw.w + 8), y1: Math.min(H - 4, tw.y + tw.h + 8) };
      const hb = tw.plaza ? m.hgt[I(tw.plaza.x, tw.plaza.y)] : m.hgt[I(tw.x + (tw.w >> 1), tw.y + (tw.h >> 1))];
      const rnd = U.rng(U.hash('towndec99h:' + n));
      let placed = 0;

      // A) 외곽 광장·골목 가장자리 등불(LAMP) & 지역 소품
      const lamps = [];
      for (let tries = 0; tries < 900 && lamps.length < cfg.border; tries++) {
        const x = E.x0 + 1 + Math.floor(rnd() * Math.max(1, E.x1 - E.x0 - 1));
        const y = E.y0 + 1 + Math.floor(rnd() * Math.max(1, E.y1 - E.y0 - 1));
        if (x >= tw.x && x < tw.x + tw.w && y >= tw.y && y < tw.y + tw.h) continue;
        if (m.hgt[I(x, y)] !== hb || !canPlaceSolid(x, y)) continue;
        // 등불끼리 4칸 이상 떨어뜨려 은은한 리듬감 유지
        let nearL = false;
        for (const [lx, ly] of lamps) if (Math.abs(lx - x) + Math.abs(ly - y) < 5) { nearL = true; break; }
        if (nearL) continue;
        m.obj[I(x, y)] = O.LAMP;
        m.lights.push({ x: x * TS + 8, y: y * TS + 2, r: cfg.lampR, warm: cfg.lamp });
        res[I(x, y)] = 1;
        lamps.push([x, y]);
        placed++;
      }

      // B) 외곽 지역 특화 소품 군락 (벤치·화분·야자수·석주·어망·수레·깃발)
      let edges = 0;
      for (let tries = 0; tries < 1400 && edges < cfg.count; tries++) {
        const x = E.x0 + Math.floor(rnd() * Math.max(1, E.x1 - E.x0 + 1));
        const y = E.y0 + Math.floor(rnd() * Math.max(1, E.y1 - E.y0 + 1));
        if (x >= tw.x && x < tw.x + tw.w && y >= tw.y && y < tw.y + tw.h) continue;
        if (m.hgt[I(x, y)] !== hb) continue;
        const obj = cfg.edge[Math.floor(rnd() * cfg.edge.length)];
        if (isSolidObj(obj)) {
          if (!canPlaceSolid(x, y)) continue;
        } else if (!isClear(x, y)) continue;
        m.obj[I(x, y)] = obj;
        if (isSolidObj(obj)) res[I(x, y)] = 1;
        edges++; placed++;
      }

      // C) 경계 바깥 띠(E ± 3~6칸) 꽃길·자연 소품으로 마을-들판 경계를 부드럽게 연결
      let softs = 0;
      for (let tries = 0; tries < 1000 && softs < 32; tries++) {
        const x = Math.max(3, Math.min(W - 4, E.x0 - 5 + Math.floor(rnd() * (E.x1 - E.x0 + 11))));
        const y = Math.max(3, Math.min(H - 4, E.y0 - 5 + Math.floor(rnd() * (E.y1 - E.y0 + 11))));
        if (x >= E.x0 && x <= E.x1 && y >= E.y0 && y <= E.y1) continue;
        if (!isClear(x, y)) continue;
        const obj = cfg.soft[Math.floor(rnd() * cfg.soft.length)];
        m.obj[I(x, y)] = obj;
        softs++; placed++;
      }
      // D) 물가 주변(blue, mist, purple) 연잎 보강
      if (n === 'blue' || n === 'mist' || n === 'purple') {
        for (let y = Math.max(2, E.y0 - 6); y <= Math.min(H - 3, E.y1 + 6); y++) {
          for (let x = Math.max(2, E.x0 - 6); x <= Math.min(W - 3, E.x1 + 6); x++) {
            const i = I(x, y);
            if (m.ter[i] === T.WATER && !m.obj[i] && rnd() < 0.08) m.obj[i] = O.LILY;
          }
        }
      }
      OW.townDecorCount[n] = placed;
    }
  }

  /* ───────── 2. 840×630 야외 들판 24개 신규 지역 랜드마크 ───────── */
  // 원본 400×300 좌표계 앵커 → OW.P(ox, oy)로 840×630 대륙 좌표에 자동 매핑
  const LANDMARKS_DEF = [
    // 그린 (2)
    { id: 'gr_oak_camp', reg: 'green', ox: 112, oy: 158, kind: 'camp', name: '고목 아래 야영지', light: 'rgba(255,190,100,0.28)', reward: { heal: true, gold: 45, exp: 40 }, text: '오래된 참나무 그늘 아래 식어 가는 모닥불 터.\n여행자가 두고 간 메모: 「천휘가 하늘에서 내려다볼 때도, 이 숲 냄새는 따뜻하다.」' },
    { id: 'gr_bridge_rest', reg: 'green', ox: 74, oy: 140, kind: 'pavilion', name: '강변 돌다리 쉼터', light: 'rgba(180,255,175,0.2)', reward: { item: 'food_bread', n: 2, exp: 35 }, text: '설산에서 내려오는 물줄기를 굽어보는 소박한 돌 벤치.\n먼 옛날 순례자들이 물 한 모금으로 다리의 피로를 씻던 자리다.' },
    // 레드 (2)
    { id: 'rd_watch_tower', reg: 'red', ox: 26, oy: 162, kind: 'tower', name: '무너진 화산 전망대', light: 'rgba(255,120,60,0.3)', reward: { fog: true, gold: 70, exp: 55 }, text: '재에 절반쯤 잠긴 망루.\n붉은 능선 너머의 봉납탑 그림자가 한눈에 들어온다. 누군가 숯으로 「지지 않는다」고 적어 두었다.' },
    { id: 'rd_slag_monolith', reg: 'red', ox: 60, oy: 212, kind: 'monolith', name: '식지 않은 쇳돌 비석', light: 'rgba(255,155,75,0.26)', reward: { item: 'm_ore', n: 2, exp: 50 }, text: '손을 대면 은은한 맥박처럼 온기가 전해지는 검은 비석.\n「각성은 쇠를 벼리는 일과 같다. 두드리는 것은 하늘이 아니라 자신의 손이다.」' },
    // 블루 (2)
    { id: 'bl_tide_beacon', reg: 'blue', ox: 144, oy: 222, kind: 'beacon', name: '옛 등대 초소', light: 'rgba(155,220,255,0.3)', reward: { fog: true, gold: 80, exp: 60 }, text: '파도가 부서지는 곶 끝의 작은 등불 초소.\n소금기에 녹슨 종을 한 번 치자, 먼 바다까지 맑은 여운이 퍼져 나간다.' },
    { id: 'bl_shell_shrine', reg: 'blue', ox: 196, oy: 210, kind: 'shrine', name: '조개껍질 바다 신사', light: 'rgba(140,235,255,0.24)', reward: { mp: true, heal: true, exp: 65 }, text: '푸른 산호와 조개를 차곡차곡 쌓아 올린 기도처.\n항구 아이들의 소원이 적힌 조개들이 바람에 맞부딪혀 딸랑거린다.' },
    // 옐로 (2)
    { id: 'yl_hidden_oasis', reg: 'yellow', ox: 278, oy: 122, kind: 'oasis', name: '숨은 모래 오아시스', light: 'rgba(140,245,215,0.25)', reward: { heal: true, mp: true, item: 'potion_r', n: 1 }, text: '모래 언덕 사이에 숨겨진 손바닥만 한 맑은 웅덩이.\n야자수 잎 사이로 떨어지는 햇살이 물결 위에서 빛의 정수처럼 반짝인다.' },
    { id: 'yl_dune_obelisk', reg: 'yellow', ox: 244, oy: 168, kind: 'monolith', name: '황금 오벨리스크 잔해', light: 'rgba(255,225,110,0.28)', reward: { gold: 120, exp: 75 }, text: '반쯤 기울어진 사암 비석.\n「천휘의 법도는 성광세로 그릇을 비우라 명하나, 모래는 언제나 다시 길을 덮는다.」' },
    // 퍼플 (2)
    { id: 'pp_mirror_altar', reg: 'purple', ox: 164, oy: 112, kind: 'crystal_altar', name: '노을 수정 제단', light: 'rgba(215,155,255,0.3)', reward: { mp: true, exp: 80 }, text: '해 질 녘 빛을 천 년 동안 가두어 둔 보랏빛 수정 무더기.\n제단 앞에 서자 머릿속이 맑아지고 흩어졌던 기운이 조용히 모인다.' },
    { id: 'pp_dusk_camp', reg: 'purple', ox: 110, oy: 118, kind: 'camp', name: '마도사의 버려진 야영지', light: 'rgba(200,150,255,0.26)', reward: { item: 'potion_b', n: 1, exp: 70 }, text: '잉크가 마른 양피지와 식은 찻잔이 놓인 숲속 공터.\n「경지 돌파는 홀로 오르는 계단이 아니었다. 곁에 선 이름이 등불이 된다.」' },
    // 무지개 (2)
    { id: 'rb_cloud_gate', reg: 'rainbow', ox: 174, oy: 36, kind: 'shrine', name: '구름 아치 기도처', light: 'rgba(255,205,235,0.3)', reward: { heal: true, mp: true, exp: 95 }, text: '바람이 지나갈 때마다 일곱 빛깔 종소리가 울리는 하늘 쉼터.\n구름 너머에서 아이들이 종이비행기를 날리던 흔적이 남아 있다.' },
    { id: 'rb_sky_lookout', reg: 'rainbow', ox: 146, oy: 28, kind: 'lookout', name: '하늘섬 별빛 전망대', light: 'rgba(255,245,190,0.28)', reward: { fog: true, gold: 130, exp: 95 }, text: '이리스 대륙 전체가 한 폭의 그림처럼 내려다보이는 높은 난간.\n어디선가 부는 맑은 바람이 발걸음을 한결 가볍게 만든다.' },
    // 화이트 (2)
    { id: 'wh_hotspring_rest', reg: 'white', ox: 88, oy: 38, kind: 'oasis', name: '설산 온천 바위 쉼터', light: 'rgba(185,230,255,0.28)', reward: { heal: true, mp: true, exp: 110 }, text: '하얀 눈송이 속에서도 김이 피어오르는 작은 온천 틈새.\n잠시 손을 담그는 것만으로 얼어붙었던 뼈마디까지 온기가 스며든다.' },
    { id: 'wh_frost_tablet', reg: 'white', ox: 52, oy: 56, kind: 'monolith', name: '서리 순례자의 석판', light: 'rgba(165,220,255,0.26)', reward: { item: 'potion_g', n: 1, exp: 105 }, text: '얼음 결정으로 덮인 낡은 석판.\n「기도는 천휘에게 바치는 빚이 아니다. 살아 돌아오겠다는 서로의 약속이다.」' },
    // 그레이 (2)
    { id: 'gy_steam_station', reg: 'gray', ox: 42, oy: 94, kind: 'steamwork', name: '멈춘 증기 펌프장', light: 'rgba(255,190,110,0.24)', reward: { item: 'm_ore', n: 3, exp: 115 }, text: '녹슨 파이프와 톱니가 조용히 잠든 옛 공업 유적.\n어느 밸브 아래엔 누군가 붉은 리본으로 묶어 둔 작은 기름병이 있다.' },
    { id: 'gy_ash_ruin', reg: 'gray', ox: 18, oy: 128, kind: 'tower', name: '잿빛 봉납탑의 기단', light: 'rgba(200,200,220,0.24)', reward: { gold: 160, exp: 120 }, text: '무너져 내린 옛 봉납탑의 밑동.\n회색 돌 틈마다 색을 잃지 않은 민들레 한 송이가 조용히 피어 있다.' },
    // 블랙 (2)
    { id: 'bk_gas_crossroad', reg: 'black', ox: 238, oy: 66, kind: 'beacon', name: '영원한 밤의 가스등 교차로', light: 'rgba(255,215,120,0.34)', reward: { fog: true, mp: true, exp: 125 }, text: '짙은 어둠 속에서 금빛 불꽃을 지키는 오래된 등불 기둥.\n「어둠이 길수록 작은 등불 하나의 빛의 정수는 더 멀리 닿는다.」' },
    { id: 'bk_shadow_monolith', reg: 'black', ox: 280, oy: 38, kind: 'monolith', name: '별빛이 스민 검은 비석', light: 'rgba(180,150,255,0.3)', reward: { item: 'm_moon', n: 2, exp: 135 }, text: '하늘의 성좌 「천휘」의 모양대로 작은 구멍이 뚫린 흑요석 비석.\n눈을 감고 귀를 기울이면 밤하늘이 숨 쉬는 소리가 들린다.' },
    // 알록달록 (2)
    { id: 'cf_proto_camp', reg: 'colorful', ox: 294, oy: 190, kind: 'steamwork', name: '실패작 발명품 야적장', light: 'rgba(255,165,85,0.28)', reward: { item: 'bombs5', n: 1, gold: 140, exp: 130 }, text: '그을린 날개와 찌그러진 태엽이 수북한 들판.\n나무판 글씨: 「제407호 실험 — 조금 더 높이. 실패는 각성의 전조다!」' },
    { id: 'cf_cape_lookout', reg: 'colorful', ox: 306, oy: 222, kind: 'lookout', name: '곶 끝의 무지개 전망대', light: 'rgba(255,205,140,0.28)', reward: { fog: true, heal: true, exp: 130 }, text: '동남쪽 바다와 붉은 노을이 한꺼번에 쏟아지는 절벽 위의 작은 초소.\n수평선 너머까지 가려져 있던 안개가 한꺼번에 걷힌다.' },
    // 안개 늪 (2)
    { id: 'ms_reed_deck', reg: 'mist', ox: 344, oy: 132, kind: 'pavilion', name: '안개 갈대 수상 데크', light: 'rgba(145,245,220,0.28)', reward: { heal: true, item: 'potion_b', n: 1, exp: 105 }, text: '썩은 나무판 위에 연잎과 반딧불이 내려앉은 고요한 쉼터.\n물결에 비친 하늘이 조금 늦게 흔들린다.' },
    { id: 'ms_sunken_beacon', reg: 'mist', ox: 374, oy: 78, kind: 'beacon', name: '늪지 길잡이 등대', light: 'rgba(130,235,215,0.3)', reward: { fog: true, gold: 145, exp: 115 }, text: '짙은 안개를 뚫고 뱃사공을 부르는 청록빛 석등.\n석등 밑에 「성광세 면제 — 길을 지킨 이에게」라고 작게 새겨져 있다.' },
    // 단풍 협곡 (2)
    { id: 'am_maple_shrine', reg: 'amber', ox: 118, oy: 268, kind: 'shrine', name: '단풍잎 메아리 신사', light: 'rgba(255,155,75,0.28)', reward: { heal: true, mp: true, exp: 80 }, text: '붉은 단풍이 지붕처럼 쌓인 협곡의 작은 신사.\n발걸음을 멈추면 옛날에 지나간 여행자들의 웃음소리가 바삭거리며 돌아온다.' },
    { id: 'am_canyon_lookout', reg: 'amber', ox: 176, oy: 274, kind: 'lookout', name: '호박빛 협곡 전망대', light: 'rgba(255,175,90,0.26)', reward: { fog: true, gold: 95, exp: 85 }, text: '바람이 휘돌아 나가는 협곡의 끝자락.\n멀리 남쪽 바다까지 붉게 물든 숲과 골짜기가 끝없이 펼쳐진다.' },
  ];

  function isValidLandmarkTile(m, x, y, placed) {
    if (x < 4 || y < 4 || x >= m.w - 4 || y >= m.h - 4) return false;
    const i = m.i(x, y);
    if (OW.sea[i] || OW.roadTiles[i] || m.solidExtra[i] || m.blocked(x, y)) return false;
    const t = m.ter[i];
    if (BAD_GROUND.has(t)) return false;
    if (OW.inTown(x, y, 8)) return false;
    // 3×3 평탄·보행 가능 확인
    const hh = m.hgt[i];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (!m.inb(xx, yy)) return false;
      const j = m.i(xx, yy);
      if (OW.sea[j] || m.hgt[j] !== hh || BAD_GROUND.has(m.ter[j]) || m.solidExtra[j]) return false;
    }
    for (const s of OW.stops || []) if (Math.abs(s.x - x) < 7 && Math.abs(s.y - y) < 7) return false;
    for (const w of m.warps || []) if (Math.abs(w.x - x) < 8 && Math.abs(w.y - y) < 8) return false;
    for (const p of placed) if (Math.abs(p.x - x) < 10 && Math.abs(p.y - y) < 10) return false;
    return true;
  }

  function findLandmarkSpot(m, tx0, ty0, wantReg, placed) {
    // 1차: 같은 지역에서 가장 가까운 안전한 평지 (반경 36)
    for (let r = 0; r <= 36; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = tx0 + dx, y = ty0 + dy;
        if (!m.inb(x, y)) continue;
        if (OW.regName[m.i(x, y)] !== wantReg) continue;
        if (isValidLandmarkTile(m, x, y, placed)) return [x, y];
      }
    }
    // 2차: 지역 무관 안전 스냅 (반경 64)
    for (let r = 0; r <= 64; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = tx0 + dx, y = ty0 + dy;
        if (isValidLandmarkTile(m, x, y, placed)) return [x, y];
      }
    }
    // 최후의 보루: OW.near
    return OW.near(m, U.clamp(tx0, 6, m.w - 7), U.clamp(ty0, 6, m.h - 7), null, 24);
  }

  function placeLandmarkProps(m, lm, x, y) {
    const put = (dx, dy, o) => {
      const xx = x + dx, yy = y + dy;
      if (!m.inb(xx, yy)) return;
      const i = m.i(xx, yy);
      if (m.solidExtra[i] || OW.roadTiles[i] || BAD_GROUND.has(m.ter[i])) return;
      m.obj[i] = o;
    };
    // 중심(x, y)은 상호작용 지점이므로 항상 비워 둔다
    const ci = m.i(x, y);
    if (!BAD_GROUND.has(m.ter[ci]) && !m.solidExtra[ci]) m.obj[ci] = 0;
    // 살짝 아래(y+1)도 비워 진입로 보장
    if (m.inb(x, y + 1)) m.obj[m.i(x, y + 1)] = 0;

    switch (lm.kind) {
      case 'camp':
        put(-2, -1, O.BENCH); put(2, -1, O.CRATE); put(-1, -2, O.LAMP); put(1, -2, O.FLOWER);
        break;
      case 'pavilion':
        put(-2, -1, O.BENCH); put(2, -1, O.BENCH); put(-1, -2, O.PLANTER); put(1, -2, O.LAMP);
        break;
      case 'tower':
        put(-2, -2, O.PILLAR); put(2, -2, O.PILLAR); put(-1, -1, O.RUBBLE); put(1, -2, O.LAMP);
        break;
      case 'monolith':
        put(0, -2, O.PILLAR); put(-2, -1, O.FLOWER); put(2, -1, O.FLOWER); put(1, -2, O.LAMP);
        break;
      case 'beacon':
        put(0, -2, O.LAMP); put(-2, -1, O.BANNER); put(2, -1, O.BANNER); put(-1, 1, O.PEBBLE);
        break;
      case 'shrine':
        put(-2, -2, O.BANNER); put(2, -2, O.BANNER); put(-1, -1, O.PLANTER); put(1, -1, O.PLANTER); put(0, -2, O.LAMP);
        break;
      case 'oasis':
        put(-2, -2, O.PALM); put(2, -2, O.PALM); put(-2, 0, O.FLOWER); put(2, 0, O.REED); put(0, -2, O.LAMP);
        break;
      case 'crystal_altar':
        put(-2, -1, O.CRYSTAL); put(2, -1, O.CRYSTAL); put(0, -2, O.CRYSTAL); put(-1, -2, O.LAMP);
        break;
      case 'lookout':
        put(-2, -2, O.BANNER); put(2, -2, O.LAMP); put(-2, 0, O.BENCH); put(2, 0, O.CRATE);
        break;
      case 'steamwork':
        put(-2, -2, O.PILLAR); put(2, -2, O.BARREL); put(-1, -1, O.CRATE); put(1, -2, O.LAMP);
        break;
      default:
        put(-1, -2, O.LAMP); put(1, -2, O.FLOWER);
        break;
    }
    m.lights.push({ x: px(x), y: py(y - 1) - 4, r: 66, warm: lm.light || 'rgba(255,220,140,0.26)' });
  }

  function buildLandmarks(m) {
    const placed = [];
    for (const lm of LANDMARKS_DEF) {
      const [tx0, ty0] = OW.P(lm.ox, lm.oy);
      const [x, y] = findLandmarkSpot(m, tx0, ty0, lm.reg, placed);
      placeLandmarkProps(m, lm, x, y);
      placed.push(Object.assign({}, lm, { x, y }));
    }
    OW.landmarks = placed;
  }

  function revealFog(m, tx, ty, rx, ry) {
    const st = S(), FC = 8, cols = Math.ceil(m.w / FC), rows = Math.ceil(m.h / FC);
    let fs = st.flags['fog:world'];
    if (!fs || fs.length !== cols * rows) fs = '0'.repeat(cols * rows);
    const arr = fs.split('');
    const fx = Math.floor(tx / FC), fy = Math.floor(ty / FC);
    for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
      const xx = fx + dx, yy = fy + dy;
      if (xx >= 0 && yy >= 0 && xx < cols && yy < rows && (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
        arr[yy * cols + xx] = '1';
      }
    }
    st.flags['fog:world'] = arr.join('');
    m.fogDirty = true;
  }

  /* ── 랜드마크 은은한 환경 광원/파티클 ── */
  class LandmarkAura extends G.ent.Ent {
    constructor(o) { super(Object.assign({ kind: 'lmaura', solid: false, hidden: false, sortBias: 200 }, o)); }
    update(dt, Wd) {
      this.t += dt;
      const p = Wd.player;
      if (!p || Math.abs(p.x - this.x) > 220 || Math.abs(p.y - this.y) > 160) return;
      if (Math.random() < dt * 4 && G.fx) {
        G.fx.part({
          x: this.x + (Math.random() - 0.5) * 28,
          y: this.y - 4 + (Math.random() - 0.5) * 14,
          z: 2,
          vz: 12 + Math.random() * 10,
          g: 0,
          life: 0.7 + Math.random() * 0.4,
          col: this.col || '#ffe8a8',
          size: 1,
          glow: true,
        });
      }
    }
    draw(g, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy - 4);
      const a = 0.14 + Math.sin(this.t * 2.5) * 0.06;
      g.globalAlpha = a;
      g.fillStyle = this.col || '#ffe8a8';
      g.beginPath(); g.ellipse(x, y, 14, 7, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
    }
  }

  /* ── 월드 훅 등록 ── */
  function addScenicInterTownDetails(m) {
    const rnd = U.rng(7717);
    const W = m.w, H = m.h, I = (x, y) => y * W + x;
    const okTile = (x, y) => {
      if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3) return false;
      const i = I(x, y);
      if (OW.sea[i] || OW.roadTiles[i] || m.solidExtra[i] || m.obj[i]) return false;
      if (BAD_GROUND.has(m.ter[i]) || OW.inTown(x, y, 6)) return false;
      return true;
    };
    const safeEdgeObj = (x, y, o) => {
      if (!okTile(x, y)) return false;
      if (isSolidObj(o)) {
        let nb = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const j = I(x + dx, y + dy);
          if (m.solidExtra[j] || isSolidObj(m.obj[j]) || BAD_GROUND.has(m.ter[j])) nb++;
        }
        if (nb >= 1) return false;
      }
      m.obj[I(x, y)] = o;
      return true;
    };
    // 24개 랜드마크 둘레와 지역 경계에 들판 분위기 소품·등불 보강
    let added = 0;
    for (const lm of OW.landmarks || []) {
      const reg = lm.reg;
      const flo = reg === 'yellow' ? O.PEBBLE : reg === 'gray' ? O.RUBBLE : reg === 'mist' ? O.REED : O.FLOWER;
      const edg = reg === 'white' ? O.CRYSTAL : reg === 'yellow' ? O.CACTUS : reg === 'gray' || reg === 'black' ? O.PILLAR : reg === 'blue' || reg === 'colorful' ? O.CORAL : reg === 'amber' ? O.HAY : O.ROCK;
      for (let k = 0; k < 5; k++) {
        const dx = Math.round((rnd() - 0.5) * 14);
        const dy = Math.round((rnd() - 0.5) * 12);
        if (Math.hypot(dx, dy) < 4) continue;
        if (okTile(lm.x + dx, lm.y + dy)) {
          m.obj[I(lm.x + dx, lm.y + dy)] = flo;
          added++;
        }
      }
      if (safeEdgeObj(lm.x + (rnd() < 0.5 ? -5 : 5), lm.y + (rnd() < 0.5 ? -4 : 4), edg)) added++;
    }
    OW.scenicDetailCount = added;
  }

  OW.hooks.push((m) => {
    expandTowns(m);
    buildLandmarks(m);
    addScenicInterTownDetails(m);
  });

  ST.onMap('world', (m, Wd) => {
    const PR = G.props;
    for (const lm of OW.landmarks || []) {
      const X = px(lm.x), Y = py(lm.y);
      const key = 'lm24:' + lm.id;
      const auraCol = lm.reg === 'purple' || lm.reg === 'black' ? '#d8a8ff' : lm.reg === 'blue' || lm.reg === 'white' || lm.reg === 'mist' ? '#9ae8ff' : lm.reg === 'red' || lm.reg === 'amber' ? '#ffb06a' : '#ffe89a';
      Wd.add(new LandmarkAura({ x: X, y: Y, col: auraCol }));
      Wd.add(new PR.Spot({
        x: X, y: Y,
        verb: f(key) ? lm.name + '을 살핀다' : lm.name + '을 발견한다',
        sparkle: !f(key),
        text: async (c) => {
          await c.narr('[y]' + lm.name + '[/]\n' + lm.text);
          const rw = lm.reward || {};
          if (!f(key)) {
            c.flag(key);
            const st = S();
            st.lm24Found = Object.keys(st.flags).filter((k) => k.startsWith('lm24:')).length;
            const lines = [];
            if (rw.heal) { c.heal(); lines.push('체력 회복'); }
            if (rw.mp) { st.mp = G.st.derive(st).mpMax; lines.push('MP 가득 회복'); }
            if (rw.gold) { c.gold(rw.gold); lines.push(rw.gold + '골드'); }
            if (rw.exp) { c.exp(rw.exp); lines.push('빛의 정수 +' + rw.exp); }
            if (rw.item) {
              const id = safeItem(rw.item, 'potion_r');
              c.give(id, rw.n || 1);
              const nm = (G.data && G.data.ITEMS[id] && G.data.ITEMS[id].name) || id;
              lines.push(nm + ' ×' + (rw.n || 1));
            }
            if (rw.fog) { revealFog(m, lm.x, lm.y, 10, 8); lines.push('주변 지도 밝힘'); }
            c.sfx('secret');
            if (G.fx) G.fx.ring(X, Y - 6, auraCol, 28, 0.5, 2);
            await c.say(null, '[y]명소 발견 (' + st.lm24Found + '/24)[/] — ' + lines.join(' · '), { style: 'sys' });
            if (st.lm24Found === 12 && !f('lm24:m12')) {
              c.flag('lm24:m12'); st.pts = (st.pts || 0) + 2; c.gold(300);
              await c.say(null, '대륙 랜드마크 12곳을 찾았다! [y]성장 점수 +2 · 300골드[/]', { style: 'sys' });
            } else if (st.lm24Found >= 24 && !f('lm24:m24')) {
              c.flag('lm24:m24'); st.pts = (st.pts || 0) + 5; c.gold(800);
              const sh = safeItem('skill_shard', 'potion_max');
              c.give(sh, 1);
              await c.say(null, '대륙 24곳의 모든 숨은 명소를 답파했다! [y]성장 점수 +5 · 800골드 · 특별 보상[/]', { style: 'sys' });
            }
          } else if (rw.fog) {
            revealFog(m, lm.x, lm.y, 10, 8);
            await c.narr('[s]먼 지평선이 다시 한눈에 들어온다.[/]');
          } else if (rw.heal || rw.mp) {
            if (rw.heal) c.heal();
            if (rw.mp) S().mp = G.st.derive(S()).mpMax;
            c.sfx('heal');
            await c.narr('[s]잠시 숨을 고르자 기운이 잔잔히 차올랐다.[/]');
          }
        },
      }));
    }
  });

  /* ───────── 3. 10개 본 던전(d1~d9, d11) 탐험 보너스 비밀 회랑 / 유적 방 ───────── */
  const DUN_BONUS = {
    d1: [
      { host: '0,2', name: '비밀 회랑 · 뿌리 성소', shape: 'cave', item: 'potion_g', n: 1, sign: '이끼 낀 뿌리 석판.\n「천휘가 뿌리를 끊기 전, 이 굴은 대지의 심장이었다.」', objs: [['shroom', 4, 4], ['shroom', 15, 4], ['crystal', 10, 4], ['flower', 5, 10], ['flower', 14, 10]], rest: false },
      { host: '2,2', name: '숨은 틈새 · 숲의 샘', shape: 'round', item: 'potion_r', n: 2, sign: '작은 샘물 옆 돌판.\n「각성은 거칠게 싸우는 자만이 아니라, 쉴 줄 아는 자에게도 찾아온다.」', objs: [['shroom', 6, 4], ['shroom', 13, 4], ['lily', 10, 10]], rest: true },
    ],
    d2: [
      { host: '0,2', name: '숨은 갱도 · 봉납 전 광맥', shape: 'cave', item: 'm_ore', n: 3, sign: '낡은 목판.\n「성광세가 생기기 전, 광부들은 캐낸 황금으로 마을 등불을 켰다.」', objs: [['crate', 4, 4], ['barrel', 5, 4], ['crystal', 15, 4], ['crystal', 16, 5]], rest: false },
      { host: '2,2', name: '옛 휴식 갱도', shape: 'rect', item: 'bombs5', n: 1, sign: '석탄으로 적은 글.\n「오늘도 무사히 내려왔다. 내일도 무사히 올라가자.」', objs: [['barrel', 4, 4], ['crate', 15, 4], ['rock', 5, 10]], rest: true },
    ],
    d3: [
      { host: '1,2', name: '비밀 회랑 · 산호의 정원', shape: 'cave', item: 'potion_b', n: 2, sign: '젖은 석판.\n「바다 밑 빛의 정수는 세금이 닿지 않아 가장 맑게 빛난다.」', objs: [['coral', 4, 4], ['coral', 15, 4], ['crystal', 10, 4], ['reed', 4, 10], ['reed', 15, 10]], rest: true },
      { host: '2,2', name: '침몰한 선실 유적', shape: 'round', item: 'arrows10', n: 2, sign: '부서진 항해 일지.\n「북쪽 하늘에 뜬 흰빛이 우리를 집으로 데려다줄 것이다.」', objs: [['barrel', 5, 4], ['crate', 14, 4], ['coral', 6, 10]], rest: false },
    ],
    d4: [
      { host: '0,2', name: '태양 사제의 숨은 서고', shape: 'hall', item: 'potion_g', n: 1, sign: '황금빛 각인.\n「천휘의 법도는 위를 향하지만, 태양의 온기는 아래를 비춘다.」', objs: [['pots', 4, 4], ['pots', 15, 4], ['banner', 7, 3], ['banner', 12, 3]], rest: false },
      { host: '2,2', name: '오아시스 봉납 틈새', shape: 'round', item: 'potion_r', n: 2, sign: '모래가 쌓인 석판.\n「봉납탑의 그늘에서도 물 한 모금은 누구에게나 공짜였다.」', objs: [['pots', 5, 5], ['pillar', 14, 5], ['crystal', 10, 4]], rest: true },
    ],
    d5: [
      { host: '0,2', name: '거울 너머의 숨은 방', shape: 'round', item: 'm_moon', n: 2, sign: '금이 간 거울 석판.\n「거꾸로 선 탑에선 잃어버린 얼굴이 먼저 돌아온다.」', objs: [['crystal', 5, 4], ['crystal', 14, 4], ['shroom', 4, 10], ['shroom', 15, 10]], rest: false },
      { host: '2,2', name: '노을의 명상 회랑', shape: 'hall', item: 'potion_b', n: 2, sign: '부드러운 글씨.\n「경지 돌파의 순간보다 중요한 건, 그다음에 누구의 손을 잡느냐다.」', objs: [['banner', 6, 3], ['banner', 13, 3], ['crystal', 10, 4]], rest: true },
    ],
    d6: [
      { host: '1,2', name: '바람이 머무는 하늘 정원', shape: 'open', item: 'potion_g', n: 2, sign: '구름 위 대리석 판.\n「하늘섬은 천휘에 가장 가까웠지만, 사람들은 땅의 꽃냄새를 그리워했다.」', objs: [['flower', 4, 4], ['flower', 15, 4], ['pillar', 5, 10], ['pillar', 14, 10]], rest: true },
    ],
    d7: [
      { host: '0,2', name: '서리 성녀의 작은 경당', shape: 'hall', item: 'potion_max', n: 1, sign: '얼어붙은 기도문.\n「차갑게 식은 성광세 명부 옆에, 이름 모를 아이가 남긴 촛불 하나.」', objs: [['icespike', 4, 4], ['icespike', 15, 4], ['grave', 6, 4], ['grave', 13, 4], ['crystal', 10, 4]], rest: true },
      { host: '2,1', name: '영구동토 유적 틈새', shape: 'cave', item: 'm_moon', n: 2, sign: '성당 아래 석판.\n「얼음 속에도 빛의 정수는 녹지 않고 잠든다.」', objs: [['icespike', 5, 5], ['crystal', 14, 5], ['bones', 5, 10]], rest: false },
    ],
    d8: [
      { host: '0,2', name: '은빛 수정 군락 방', shape: 'cave', item: 'm_moon', n: 3, sign: '스스로 빛나는 석판.\n「어둠이 빛을 삼켜도, 한 조각 수정이 다음 사람을 비춘다.」', objs: [['crystal', 4, 4], ['crystal', 15, 4], ['crystal', 6, 10], ['crystal', 13, 10]], rest: true },
      { host: '2,2', name: '폐광 감독의 기록실', shape: 'rect', item: 'potion_g', n: 2, sign: '먼지 쌓인 기록부.\n「봉납탑 제9호 폐쇄. 남은 광맥은 이 땅의 사람들에게 돌려준다.」', objs: [['crate', 4, 4], ['barrel', 15, 4], ['rubble', 14, 10]], rest: false },
    ],
    d9: [
      { host: '0,2', name: '녹턴 성의 숨은 회랑', shape: 'hall', item: 'potion_max', n: 1, sign: '붉은 융단 옆 명판.\n「그림자가 길어질수록, 새벽을 기다리는 서약은 더욱 또렷해진다.」', objs: [['banner', 5, 3], ['banner', 14, 3], ['crystal', 4, 10], ['crystal', 15, 10]], rest: true },
      { host: '2,2', name: '별빛 수호자의 제단', shape: 'round', item: 'm_moon', n: 3, sign: '검은 대리석 석판.\n「황금빛 성좌 천휘의 눈길 밖에서도, 이 성의 등불은 꺼지지 않았다.」', objs: [['grave', 5, 4], ['grave', 14, 4], ['banner', 10, 3]], rest: false },
    ],
    d11: [
      { host: '0,2', name: '정거장 예비 동력실', shape: 'round', item: 'potion_max', n: 1, sign: '금속 명판.\n「각성 에너지 보조 회로 — 봉납탑 우회 가동 기록 보존됨.」', objs: [['crate', 4, 4], ['barrel', 15, 4], ['crystal', 10, 4]], rest: true },
    ],
  };

  function installDungeonBonusRooms() {
    const DUN = G.dungeon && G.dungeon.DUN;
    if (!DUN) return;
    OW.dungeonBonusCount = 0;

    for (const [did, specs] of Object.entries(DUN_BONUS)) {
      const Dn = DUN[did];
      if (!Dn || !Dn.rooms) continue;
      Dn.pos = Dn.pos || {};
      Dn.doors = Dn.doors || [];
      Dn.floors = Dn.floors || {};

      const P = (k) => Dn.pos[k] || k.split(',').map(Number);
      const occ = new Set();
      let maxX = 0, maxY = 0;
      for (const k of Object.keys(Dn.rooms)) {
        const [gx, gy] = P(k);
        occ.add(gx + ',' + gy);
        if (gx > maxX) maxX = gx;
        if (gy > maxY) maxY = gy;
      }
      const exitRoom = Dn.exit && Dn.exit.at ? Dn.exit.at[0] : null;
      const roomKeys = Object.keys(Dn.rooms).filter((k) => !Dn.rooms[k].R?.boss && !Dn.rooms[k].boss && k !== '1,0' && k !== exitRoom);

      specs.forEach((sp, idx) => {
        const rk = 'sb_' + did + '_' + idx;
        if (Dn.rooms[rk]) return;
        const host = Dn.rooms[sp.host] && sp.host !== exitRoom ? sp.host : (roomKeys[idx % roomKeys.length] || Object.keys(Dn.rooms)[0]);
        const [hx, hy] = P(host);
        // 인접한 빈 격자 우선 선택 (문으로 바로 이어짐)
        let spot = null;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) {
          const nx = hx + dx, ny = hy + dy;
          if (nx >= 0 && ny >= 0 && !occ.has(nx + ',' + ny)) { spot = [nx, ny]; break; }
        }
        // 인접 빈 칸이 없으면 우측 외곽 빈 칸에 배치 (계단 자동 연결)
        if (!spot) {
          for (let x = maxX + 1; x <= maxX + 6 && !spot; x++) {
            for (let y = 0; y <= maxY + 2; y++) {
              if (!occ.has(x + ',' + y)) { spot = [x, y]; break; }
            }
          }
        }
        if (!spot) return;
        occ.add(spot[0] + ',' + spot[1]);
        if (spot[0] > maxX) maxX = spot[0];
        if (spot[1] > maxY) maxY = spot[1];

        const props = [
          ['chest', 10, 5, { item: safeItem(sp.item, 'potion_r'), n: sp.n || 1, col: '#e8c048' }],
          ['sign', 7, 5, { text: sp.sign, look: 'stone' }],
          ['torch', 3, 3, { lit: true }],
          ['torch', 16, 3, { lit: true }],
          ['pot', 3, 10],
          ['pot', 16, 10],
        ];
        if (sp.rest) {
          props.push(['spot', 13, 5, {
            verb: '성광의 틈새에서 쉰다',
            sparkle: true,
            text: async (c) => {
              const st = S(), d = G.st.derive(st);
              st.hp = d.hpMax; st.mp = d.mpMax;
              c.sfx('heal');
              await c.narr('고요한 빛의 틈새에서 숨을 고르자, 상처와 피로가 말끔히 씻겨 나갔다.');
            },
          }]);
        }

        Dn.rooms[rk] = {
          shape: sp.shape || 'hall',
          objs: sp.objs || [],
          props,
          bonusRoom: true,
        };
        Dn.pos[rk] = spot;
        Dn.floors[rk] = sp.name;
        Dn.doors.push([host, rk, 'open']);
        OW.dungeonBonusCount++;
      });
    }
  }
  installDungeonBonusRooms();

  /* ── 던전 입장 시 보너스 광원 & 분위기 보강 ── */
  G.story.enterHooks.push((m) => {
    if (!m || !m.dungeon || m._expLightDone) return;
    m._expLightDone = true;
    const D = G.dungeon && G.dungeon.DUN[m.dungeon];
    if (!D || !m.rooms) return;
    const warm = D.sconce || D.glowCol || 'rgba(255,215,140,0.24)';
    const rw = m.RW || 20, rh = m.RH || 14;
    for (const [k, rm] of Object.entries(m.rooms)) {
      if (rm.R && rm.R.bonusRoom) {
        m.lights.push({ x: (rm.x0 + (rw >> 1)) * TS + 8, y: (rm.y0 + (rh >> 1)) * TS + 4, r: 96, warm });
      }
      // 큰 방 중앙부에 은은한 간접광 추가 (시야 입체감 강화)
      if (!m.dark || m.dark < 0.85) {
        m.lights.push({ x: (rm.x0 + 5) * TS + 8, y: (rm.y0 + 5) * TS + 8, r: 52, warm });
        m.lights.push({ x: (rm.x0 + rw - 6) * TS + 8, y: (rm.y0 + 5) * TS + 8, r: 52, warm });
      }
    }
  });

  OW.LANDMARKS_DEF = LANDMARKS_DEF;
  OW.TOWN_THEME = TOWN_THEME;
})();
