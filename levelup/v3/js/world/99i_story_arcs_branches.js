/* 「여명의 서약: 성광의 연대기」 장편 서사 · 다중 분기 · 동료 각성 · 자유 딜레마 대규모 확장
   1) 4대 장편 지역 연작 분기 퀘스트라인 (잊힌 등대의 유언 · 불꺼진 용광로의 서약 · 가면 무도회의 밀약 · 겨울 성녀의 이단 심문)
   2) 5대 동료 개인 장편 사이드 스토리 및 각성 패시브 택1 (토리아 · 카시안 · 레아 · 비올라 · 리라)
   3) 자유 탐험 도덕적 딜레마 이벤트 6종 (연대기 s.chronicle 연동)
   4) 숨겨진 「여명의 공화」 연대기 집계 API (G.storyArcs) — 기존 G.endings 비파괴 */
(function () {
  'use strict';
  const G = globalThis.G;
  if (!G || !G.story) return;

  const ST = G.story;
  const D = G.data || {};
  const C = G.combat;
  const W = () => G.world;
  const S = () => G.state;
  const TS = (G.tiles && G.tiles.TS) || 16;

  const fl = (k) => !!(S() && S().flags && S().flags[k]);
  const setFl = (k, v) => { if (S()) { S().flags = S().flags || {}; S().flags[k] = v == null ? true : v; } };

  /* ───────── 연대기 기록 · 부탁 등록 · 안전 배치 도우미 ───────── */
  function recordChronicle(s, id, title, outcome, cat) {
    if (!s) return;
    s.chronicle = Array.isArray(s.chronicle) ? s.chronicle : [];
    const hit = s.chronicle.find((e) => e.id === id);
    const entry = { id, title, outcome, cat: cat || 'arc', t: Math.round(s.t || 0) };
    if (hit) Object.assign(hit, entry);
    else s.chronicle.push(entry);
  }
  function addChronicle(id, title, outcome, cat) {
    recordChronicle(S(), id, title, outcome, cat);
  }
  function regQuest(id, o) {
    D.QUESTS = D.QUESTS || {};
    D.QUESTS[id] = Object.assign({ id }, o);
  }
  function regNpc(spec, region, offX, offY) {
    const cond = spec.when || (() => true);
    const s = Object.assign({}, spec, { when: cond, if: cond });
    ST.person('world', s);
    if (G.dungeonOverhaul && G.dungeonOverhaul.regWorldPlacement) {
      G.dungeonOverhaul.regWorldPlacement(s.id, region, offX, offY);
    }
  }
  function findSpawnNear(m, bx, by, idx) {
    const baseTx = Math.floor(bx / TS), baseTy = Math.floor(by / TS);
    const pref = [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [-2, 1], [1, 2], [-1, 2], [2, -1], [-2, -1]];
    const start = idx % pref.length;
    for (let k = 0; k < pref.length; k++) {
      const [dx, dy] = pref[(start + k) % pref.length];
      const tx = baseTx + dx, ty = baseTy + dy;
      if (m && m.inb && m.inb(tx, ty) && !m.blocked(tx, ty)) return [tx * TS + 8, ty * TS + 12];
    }
    for (let rad = 2; rad <= 5; rad++) {
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
          const tx = baseTx + dx, ty = baseTy + dy;
          if (m && m.inb && m.inb(tx, ty) && !m.blocked(tx, ty)) return [tx * TS + 8, ty * TS + 12];
        }
      }
    }
    return [bx + (idx % 2 ? 26 : -26), by + 10];
  }
  function spawnAmbush(kindList, prefix, onWin) {
    const Wd = W(), m = Wd && Wd.map;
    const anchor = (Wd && Wd.player) || { x: 100 * TS, y: 100 * TS };
    const alive = [];
    kindList.forEach((kind, i) => {
      if (!G.foes || !G.foes.T || !G.foes.T[kind]) return;
      const [sx, sy] = findSpawnNear(m, anchor.x, anchor.y, i);
      const e = G.foes.spawn(kind, sx, sy, { noLv: false });
      if (!e) return;
      e.name = prefix + ' ' + (e.name || '추격자');
      alive.push(e);
      const oldDie = e.onDie;
      e.onDie = function (info) {
        if (oldDie) oldDie.call(this, info);
        if (alive.every((fo) => fo.dead)) {
          if (onWin) onWin();
        }
      };
    });
    if (!alive.length && onWin) onWin();
  }
  function giveSafe(c, id, n) {
    if (D.ITEMS && D.ITEMS[id]) c.give(id, n || 1);
  }
  function toast(msg, kind) {
    if (G.ui && G.ui.toast) G.ui.toast(msg, kind || '');
  }
  function sfx(k) {
    if (G.audio && G.audio.sfx) G.audio.sfx(k);
  }
  function hasAwk(s, cid, key) {
    return !!(s && s.flags && s.flags['awk:' + cid] === key);
  }
  function nightOrDungeon() {
    const m = W() && W().map;
    const nf = (ST.nightFactor && ST.nightFactor()) || 0;
    return !!((m && m.dungeon) || nf > 0.3);
  }

  /* ───────── 메타 데이터: 연작 · 동료 각성 · 딜레마 ───────── */
  const ARCS = [
    {
      id: 'lighthouse', title: '잊힌 등대의 유언', regions: ['green', 'blue'],
      branches: {
        publish: '진실 공표 (질서 · 해상 교역)',
        family: '유족 비밀 전달 (인연 · 수호의 보상)',
        smuggle: '밀수 길드 암거래 (밤 · 거액 골드 · 전술 물품)',
      },
    },
    {
      id: 'furnace', title: '불꺼진 용광로의 서약', regions: ['red', 'gray'],
      branches: {
        guild: '장인 조합 연대 (강화 재료 · 전장의 뿔피리)',
        open: '자유 기술 공개 (새벽 · 각성석 · 민심)',
        supply: '기사단 군수 납품 (질서 · 골드 · 황금 영약)',
      },
    },
    {
      id: 'masquerade', title: '가면 무도회의 밀약', regions: ['purple', 'rainbow', 'black'],
      branches: {
        dawn: '새벽단 인계 (저항의 불꽃)',
        order: '기사단 인계 (질서의 개편)',
        night: '밤의 길드 인계 (어둠의 균형)',
        burn: '스스로 소각 (자유의 침묵)',
      },
    },
    {
      id: 'inquisition', title: '겨울 성녀의 이단 심문', regions: ['white', 'colorful'],
      branches: {
        debate: '법정 설전 변호 (무죄 판결)',
        raid: '실력 행사 난입 (무력 구출)',
        bribe: '증인 은폐·회유 (비밀 석방)',
      },
    },
  ];

  const COMPANIONS = [
    {
      cid: 'toria', name: '토리아',
      opts: {
        scout: { name: '용감한 정찰', desc: '치명타 +8% · 이동 속도 +10% · 구르기 속도 +8%' },
        guardian: { name: '다정한 수호자', desc: '자연 회복 강화 · 받는 피해 -10%' },
      },
    },
    {
      cid: 'cassian', name: '카시안',
      opts: {
        shield: { name: '강직한 방패', desc: '받는 피해 -12% · 완벽 회피 시 기절 반격 충격파' },
        blade: { name: '의심하는 칼날', desc: '검 공격 +12% · 활 +8% · 체력 35% 이하 적 처형 추가타 +30%' },
      },
    },
    {
      cid: 'lea', name: '레아',
      opts: {
        torch: { name: '꺾이지 않는 횃불', desc: '화염 피해 +25% · 필살 위력 +22% · 적중 시 필살 충전 가속' },
        unity: { name: '민중의 결속', desc: '골드 획득 +25% · 약초·물약 회복 +35%' },
      },
    },
    {
      cid: 'viola', name: '비올라',
      opts: {
        formula: { name: '냉철한 수식', desc: 'MP 소모 -22% · 원소 연계 피해 +25%' },
        discord: { name: '해방된 불협화음', desc: '마법 배율 +22% · 치명타 +8%' },
      },
    },
    {
      cid: 'lyra', name: '리라',
      opts: {
        requiem: { name: '달빛의 진혼곡', desc: '밤·던전에서 전 공격력 +15% · 은신 효과' },
        chorus: { name: '새벽의 합창', desc: '모든 능력치 +2 · 기력 회복 +35% · MP 자연 회복 +0.45' },
      },
    },
  ];

  const DILEMMAS = [
    { id: 'dilemma_green', region: 'green', title: '훔친 약초 바구니' },
    { id: 'dilemma_red', region: 'red', title: '균열 난 용광로 배기구' },
    { id: 'dilemma_blue', region: 'blue', title: '난파선의 봉납 상자' },
    { id: 'dilemma_yellow', region: 'yellow', title: '오아시스 마지막 수통' },
    { id: 'dilemma_purple', region: 'purple', title: '금지된 기억의 두루마리' },
    { id: 'dilemma_gray', region: 'gray', title: '녹슨 자동인형의 마지막 소원' },
  ];

  /* ───────── 부탁(수첩) 등록 ───────── */
  regQuest('arc_lighthouse', {
    name: '잊힌 등대의 유언', who: '과부 마르타',
    desc: () => {
      if (fl('arc1:done')) return '사라진 항해사의 마지막 봉납 기록을 정리했다.';
      if (fl('arc1:s2')) return '블루 항구의 등대 파수꾼 다비드를 찾아 유언의 향방을 결정하자.';
      return '그린 마을 마르타의 부탁으로 블루 구항 기록관 넬슨에게 성광세 봉납 원부를 확인하자.';
    },
    after: '등대의 불빛은 누군가의 귀환이 아니라 진실을 비추고 있었다.',
  });
  regQuest('arc_furnace', {
    name: '불꺼진 용광로의 서약', who: '옛 제자 브로크',
    desc: () => {
      if (fl('arc2:done')) return '멈춰 섰던 자동인형 공장의 파업과 용광로의 서약에 결말이 났다.';
      if (fl('arc2:s2')) return '그레이의 기사단 감찰관 발레리 앞에서 설계도의 운명을 결정하자.';
      return '레드 대장간의 옛 제자 브로크의 인장을 들고 그레이의 파업 대표 마르코니를 만나자.';
    },
    after: '식은 모루 위에도 사람들의 서약은 꺼지지 않았다.',
  });
  regQuest('arc_masquerade', {
    name: '가면 무도회의 밀약', who: '재봉사 카밀라',
    desc: () => {
      if (fl('arc3:done')) return '세 세력을 흔든 기밀 밀약서의 운명을 매듭지었다.';
      if (fl('arc3:s2')) return '블랙 거리의 그림자 공증인 녹스를 찾아 밀약서를 넘길 대상을 고르자.';
      return '퍼플의 재봉사 카밀라에게서 받은 암호를 들고 무지개 섬의 구름 전령 제피르를 추적하자.';
    },
    after: '가면을 벗고 나면 남는 것은 결국 누구의 손을 잡았는가뿐이었다.',
  });
  regQuest('arc_inquisition', {
    name: '겨울 성녀의 이단 심문', who: '서기관 마티아스',
    desc: () => {
      if (fl('arc4:done')) return '봉납탑에 항거한 주민의 이단 심문이 끝났다.';
      if (fl('arc4:s2')) return '화이트의 이단 심문관 세라피나 앞에서 최종 변론 혹은 행동을 택하자.';
      return '알록달록 곶에 몸을 숨긴 증인 엘레나에게서 지워진 증언록을 회수하자.';
    },
    after: '법정의 묵직한 침묵 위로 겨울 바람이 길게 스쳐 지나갔다.',
  });

  ['toria', 'cassian', 'lea', 'viola', 'lyra'].forEach((cid) => {
    const info = COMPANIONS.find((x) => x.cid === cid);
    regQuest('comp_' + cid, {
      name: info.name + '의 서약', who: info.name,
      desc: () => (fl('awk:' + cid) ? info.name + '의 마음이 한 길을 택해 각성했다.' : info.name + '의 과거를 따라 이야기를 더 들어 보자.'),
      after: info.name + '의 곁을 지키는 빛이 한결 또렷해졌다.',
    });
  });

  /* ═══════════════════════════════════════════════════════
     1. 4대 장편 지역 연작 분기 퀘스트라인
     ═══════════════════════════════════════════════════════ */

  /* ── 연작 1: 「잊힌 등대의 유언」 (green → blue → 결말, 3분기) ── */
  regNpc({
    id: 'arc1_harbor_widow', name: '과부 마르타', folk: 'oldw', x: 78, y: 176,
    look: { gender: 'girl', age: 'old', hair: 'bun', hc: '#b8bcc4', eye: '#5a7890', top: 'dress', tc: '#4a5a72', trim: '#dce4f0', bottom: 'long', bc: '#323c4e', acc: ['scarf'], scarfC: '#8ab8d8' },
    when: () => true,
    talk: async (c) => {
      if (fl('arc1:done')) {
        const br = S().flags['arc1:branch'];
        await c.say('arc1_harbor_widow', br === 'family'
          ? '그이가 남긴 나침반, 매일 아침 닦아 두고 있단다. 네가 지켜 준 덕에 그 사람 이름이 부끄럽지 않게 남았어.'
          : br === 'publish'
            ? '항구 쪽에서 그이 이야기가 정식으로 바로잡혔다는 소식이 왔더구나. 늦었지만… 고맙다.'
            : '바닷바람이 좀 차구나. 그이 일은 이제 그만 잊고 살아야지… 뭐, 그렇긴 하지.', { face: br === 'smuggle' ? 'sad' : 'smile' });
        return;
      }
      if (fl('arc1:s1')) {
        await c.say('arc1_harbor_widow', '블루 구항에 가면 기록관 넬슨이 있을 게다. 낡은 성광세 봉납 원부를 열어 보게 해 달라고 해 줘.', { face: 'normal' });
        return;
      }
      await c.say('arc1_harbor_widow', '…여행자야, 잠깐만 발걸음을 멈춰 줄 수 있겠니? 사흘 전 바닷길에서 실종된 내 남편 유품이 드디어 돌아왔거든.', { face: 'sad' });
      await c.say('arc1_harbor_widow', '근데 말이야… 이 놋쇠 나침반 안에 접힌 쪽지가 하나 들어 있더구나. 「봉납탑 세금이 두 번 걷혔다. 등대 밑으로 오라.」', { face: 'shock' });
      const k = await c.choice('마르타가 낡은 나침반을 떨리는 손으로 내민다.', [
        { t: '블루 항구의 봉납 기록을 대신 추적해 주겠다', sub: '연작 「잊힌 등대의 유언」 시작' },
        { t: '위험할 수 있으니 조금 더 생각을 정리해 보자', sub: '지금은 보류한다' },
      ], { who: 'arc1_harbor_widow' });
      if (k === 0) {
        c.flag('arc1:s1'); c.quest('arc_lighthouse', 'on'); c.sfx('good');
        c.journal('「잊힌 등대의 유언」: 마르타의 남편이 남긴 나침반 쪽지를 들고 블루 구항 기록관 넬슨을 찾기로 했다.');
        await c.say('arc1_harbor_widow', '고맙다… 정말 고마워. 블루 구항의 기록관 넬슨을 찾아가면 그해 성광세 내역을 꺼내 줄 거야. 그 사람 이름은 제발 더럽혀지지 않게 해 다오.', { face: 'cry' });
        toast('연작 시작: 「잊힌 등대의 유언」 (블루 구항 넬슨 방문)', 'gold');
      } else {
        await c.say('arc1_harbor_widow', '그래, 네 길도 바쁠 텐데. 마음이 정해지면 언제든 들르렴.', { face: 'sad' });
      }
    },
  }, 'green', -10, -5);

  regNpc({
    id: 'arc1_clerk', name: '구항 기록관 넬슨', folk: 'scholar', x: 168, y: 210,
    look: { hair: 'neat', hc: '#3a4a64', eye: '#4a7a9a', top: 'coat', tc: '#2c4864', trim: '#e8d8a8', bottom: 'pants', bc: '#1e2838', glasses: true, acc: ['book'] },
    when: () => fl('arc1:s1') && !fl('arc1:done'),
    talk: async (c) => {
      if (fl('arc1:s2')) {
        await c.say('arc1_clerk', '등대 파수꾼 다비드에게 사본을 건네라. 이 진실을 세상에 풀지, 덮을지… 이제 네 손에 달렸다.', { face: 'normal' });
        return;
      }
      await c.say('arc1_clerk', '그 나침반… 맙소사, 3년 전 사라진 항해사 에드워드 것 아니오! 그날 봉납탑 파견관이 기록부 한 장을 찢어 갔소.', { face: 'shock' });
      await c.say('arc1_clerk', '난 겁이 나서 입을 다물었지만, 잉크가 배어 나온 밑장 사본은 아직 보관하고 있소. 다만 누가 문서를 노리고 있을지도 모르고.', { face: 'sad' });
      const k = await c.choice('찢긴 기록부의 사본을 어떻게 확보할까?', [
        { t: '잉크 압흔과 출항 일지를 대조해 진본을 복원한다', check: { stat: 'int', req: 6 }, sub: '성공: 무혈 복원 · 추가 골드 +200' },
        { t: '증거를 지키며 들이닥친 추격자를 막아낸다', sub: '[r]즉각 매복 전투![/] 승리 시 사본 확보' },
      ], { who: 'arc1_clerk' });
      if (k === 0 && c.statCheck('int', 6)) {
        c.flag('arc1:s2'); c.sfx('good'); c.gold(200);
        await c.say('arc1_clerk', '세상에, 빗금 숫자로 중복 징수 내역을 단번에 맞췄구먼! 여기 사본과 감사 수당이오. 등대 파수꾼 다비드에게 가 보시오.', { face: 'happy' });
        toast('봉납 원부 복원 성공! 골드 +200 · 다비드에게 향하자', 'gold');
      } else {
        if (k === 0) await c.say('arc1_clerk', '아, 숫자가 어긋났소! 이런, 밖에서 발소리가… 매복이오!', { face: 'shock' });
        else await c.say('arc1_clerk', '조심하시오! 봉납탑 밀정들이 이미 구항을 지켜보고 있었소!', { face: 'shock' });
        c.sfx('growl');
        spawnAmbush(['bandit', 'crab'], '구항 밀정', () => {
          setFl('arc1:s2', true);
          toast('밀정 격퇴! 복원된 봉납 문서 사본을 확보했다 — 다비드에게 가자', 'gold');
        });
      }
    },
  }, 'blue', -8, -5);

  regNpc({
    id: 'arc1_keeper', name: '등대 파수꾼 다비드', folk: 'sailor', x: 186, y: 208,
    look: { hair: 'short', hc: '#4a3e32', beard: '#5a4e42', eye: '#3a6a8a', top: 'coat', tc: '#3a546a', trim: '#ffd86a', bottom: 'pants', bc: '#24303c', hat: 'cap', hatC: '#24303c' },
    when: () => fl('arc1:s2'),
    talk: async (c) => {
      if (fl('arc1:done')) {
        await c.say('arc1_keeper', '바다가 여전히 거칠군. 그래도 등불만은 꺼뜨리지 않을 거네.', { face: 'smile' });
        return;
      }
      await c.say('arc1_keeper', '…에드워드가 마지막으로 남긴 유언이 여기 있었군. 성광세를 빼돌린 건 해적이 아니라 항구 위쪽 관리들이었어.', { face: 'sad' });
      await c.say('arc1_keeper', '내겐 세 가지 길이 보이네. 네가 직접 골라 주게. 어떤 선택이든 바다는 잊지 않겠지.', { face: 'normal' });
      const k = await c.choice('「잊힌 등대의 유언」 — 진실의 향방은?', [
        { t: '① 항구 광장에 진실을 공표한다', sub: '질서 +2 · 해상 교역 보상(골드 420 · 전장의 뿔피리 · 서리 연마유)' },
        { t: '② 유족 마르타에게만 조용히 전한다', sub: '에벨린·루체 인연 +2 · 나눔 +1 · 황금 영약 · 치유의 비약' },
        { t: '③ 밀수 길드에 문서를 암거래한다', sub: '밤 +2 · 거액 골드 900 · 연막탄 ×2 · 진실의 두루마리' },
      ], { who: 'arc1_keeper' });
      c.flag('arc1:done'); c.quest('arc_lighthouse', 'done');
      if (k === 0) {
        c.flag('arc1:branch', 'publish'); c.route('order', 2); c.gold(420);
        giveSafe(c, 'tc_warhorn', 1); giveSafe(c, 'tc_oil_ice', 1); c.bond('cassian', 1);
        addChronicle('arc_lighthouse', '잊힌 등대의 유언', '진실을 공표해 부당 봉납을 바로잡았다', 'arc');
        await c.say('arc1_keeper', '종을 울리지. 에드워드의 이름은 이제 억울한 도망자가 아니라, 등대를 지킨 항해사로 남을 걸세.', { face: 'happy' });
        toast('결말 ① 진실 공표! 질서 +2 · 골드 420 · 전장의 뿔피리 · 서리 연마유', 'gold');
      } else if (k === 1) {
        c.flag('arc1:branch', 'family'); S().shareCount = (S().shareCount || 0) + 1;
        c.bond('evelyn', 2); c.bond('luce', 2); giveSafe(c, 'potion_max', 1); giveSafe(c, 'potion_g', 1);
        addChronicle('arc_lighthouse', '잊힌 등대의 유언', '사본을 유족에게만 전해 소박한 평온을 지켰다', 'arc');
        await c.say('arc1_keeper', '…그것도 옳아. 거창한 정의보다 한 사람의 밤을 편히 재워 주는 게 더 값질 때도 있으니까.', { face: 'smile' });
        toast('결말 ② 유족 비밀 전달! 인연 +2 · 황금 영약 · 만능 영약', 'good');
      } else {
        c.flag('arc1:branch', 'smuggle'); c.route('night', 2); c.gold(900);
        giveSafe(c, 'tc_smoke', 2); giveSafe(c, 'tc_scroll_reveal', 1); c.abyss('arc1_smuggle');
        addChronicle('arc_lighthouse', '잊힌 등대의 유언', '문서를 밀수 길드에 넘겨 어둠의 거래를 성사시켰다', 'arc');
        await c.say('arc1_keeper', '차가운 선택이군… 하지만 금화는 거짓말을 안 하지. 뱃길을 조심하게.', { face: 'smirk' });
        toast('결말 ③ 밀수 길드 암거래! 밤 +2 · 골드 900 · 연막탄 ×2 · 진실의 두루마리', '');
      }
      c.sfx('good');
    },
  }, 'blue', 11, -6);

  /* ── 연작 2: 「불꺼진 용광로의 서약」 (red → gray → 결말, 3분기) ── */
  regNpc({
    id: 'arc2_apprentice', name: '볼칸의 옛 제자 브로크', folk: 'smith', x: 58, y: 206,
    look: { hair: 'spiky', hc: '#6a2e20', eye: '#c87040', skin: 'tan', top: 'vest', tc: '#7a3424', bottom: 'pants', bc: '#2e2420', build: 'broad' },
    when: () => true,
    talk: async (c) => {
      if (fl('arc2:done')) {
        await c.say('arc2_apprentice', '불이 다시 돌아온 소리가 들려? 쇠를 두드리는 박자는 거짓말을 못 하지.', { face: 'smile' });
        return;
      }
      if (fl('arc2:s1')) {
        await c.say('arc2_apprentice', '그레이의 자동인형 공장 앞에 마르코니가 버티고 있을 거야. 이 모루 인장을 보여 줘.', { face: 'normal' });
        return;
      }
      await c.say('arc2_apprentice', '…볼칸 스승님 모루를 떠난 지 벌써 다섯 해째야. 그런데 어젯밤, 그레이 자동인형 공장이 통째로 멈췄다는 급보가 왔어.', { face: 'sad' });
      await c.say('arc2_apprentice', '성광세에 쓸 군수 부품만 찍어 내라고 밀어붙이니까, 장인들이랑 자동인형들이 아예 불을 꺼 버린 거지. 스승님 옛 서약 인장을 들고 가 줄 수 있겠어?', { face: 'angry' });
      const k = await c.choice('브로크가 그을음 묻은 모루 인장을 건넨다.', [
        { t: '인장을 받아 그레이 파업 현장을 중재하겠다', sub: '연작 「불꺼진 용광로의 서약」 시작' },
        { t: '준비를 마치고 다시 오겠다', sub: '지금은 보류한다' },
      ], { who: 'arc2_apprentice' });
      if (k === 0) {
        c.flag('arc2:s1'); c.quest('arc_furnace', 'on'); c.sfx('good');
        c.journal('「불꺼진 용광로의 서약」: 브로크의 모루 인장을 들고 그레이의 파업 대표 마르코니를 찾기로 했다.');
        await c.say('arc2_apprentice', '고마워! 마르코니는 말은 험해도 불량 부품으로 사람 다치게 하긴 싫어하는 친구야. 잘 좀 들어 줘.', { face: 'happy' });
        toast('연작 시작: 「불꺼진 용광로의 서약」 (그레이 마르코니 방문)', 'gold');
      }
    },
  }, 'red', 8, -5);

  regNpc({
    id: 'arc2_foreman', name: '파업 대표 마르코니', folk: 'mech', x: 26, y: 108,
    look: { hair: 'messy', hc: '#4a4e58', eye: '#e09a4a', top: 'vest', tc: '#5a6272', trim: '#ffd86a', bottom: 'pants', bc: '#282c34', hat: 'goggles' },
    when: () => fl('arc2:s1') && !fl('arc2:done'),
    talk: async (c) => {
      if (fl('arc2:s2')) {
        await c.say('arc2_foreman', '기사단 감찰관 발레리가 이 설계도를 기다리고 있어. 장인을 믿을지, 기술을 풀지, 군수에 넘길지 네 뜻대로 해.', { face: 'normal' });
        return;
      }
      await c.say('arc2_foreman', '흥, 볼칸의 인장이라고? 하… 그 영감, 아직도 「기계도 숨을 쉰다」 같은 소리를 하나 보군.', { face: 'smirk' });
      await c.say('arc2_foreman', '문제는 폭주한 경비 기체야. 우리가 파업을 선언하자마자 봉납탑 측에서 진압 드론을 풀어 버렸거든! 저걸 잠재우면 설계도 원본을 내놓지.', { face: 'angry' });
      const k = await c.choice('폭주하는 진압 기체 앞에서.', [
        { t: '강철 집게로 구동축을 단숨에 꺾는다', check: { stat: 'str', req: 9 }, sub: '성공: 무혈 제압 · 화염 연마유 +1' },
        { t: '직접 맞붙어 부숴 버린다!', sub: '[r]즉각 매복 전투![/] 승리 시 설계도 확보' },
      ], { who: 'arc2_foreman' });
      if (k === 0 && c.statCheck('str', 9)) {
        c.flag('arc2:s2'); c.sfx('good'); giveSafe(c, 'tc_oil_fire', 1);
        await c.say('arc2_foreman', '세상에, 쇠축을 맨팔로 비틀어 껐어?! 좋다, 서약의 설계도 원본을 넘기지. 감찰관 발레리에게 가 보라구.', { face: 'shock' });
        toast('기체 제압 성공! 화염 연마유 획득 · 발레리에게 향하자', 'gold');
      } else {
        c.sfx('growl');
        await c.say('arc2_foreman', '조심해! 진압 기체가 이쪽을 노리고 있어!', { face: 'shock' });
        spawnAmbush(['drone', 'golem'], '진압', () => {
          setFl('arc2:s2', true);
          toast('진압 기체 격파! 설계도 원본을 확보했다 — 발레리에게 가자', 'gold');
        });
      }
    },
  }, 'gray', -9, -5);

  regNpc({
    id: 'arc2_envoy', name: '감찰관 발레리', folk: 'knight', x: 42, y: 118,
    look: { gender: 'girl', hair: 'hime', hc: '#3a4258', eye: '#7aa8d8', eyeShape: 'sharp', top: 'armor', tc: '#6e7a90', trim: '#e8c860', bottom: 'pants', bc: '#2e3442', cape: '#4a5a78' },
    when: () => fl('arc2:s2'),
    talk: async (c) => {
      if (fl('arc2:done')) {
        await c.say('arc2_envoy', '용광로 불빛은 결국 쥔 사람의 마음을 비추는군. 나도 보고서를 정직하게 올리겠소.', { face: 'normal' });
        return;
      }
      await c.say('arc2_envoy', '…가져왔군. 이 신형 동력 설계도는 공장 하나의 운명을 넘어 대륙의 전쟁과 평화를 가를 물건이오.', { face: 'normal' });
      const k = await c.choice('「불꺼진 용광로의 서약」 — 설계도의 주인은?', [
        { t: '① 장인 조합과 연대해 안전 규약을 세운다', sub: '볼칸·루드 인연 +2 · 전장의 뿔피리 · 화염 연마유 ×2 · 골드 400' },
        { t: '② 기술을 모두에게 자유롭게 공개한다', sub: '새벽 +2 · 나눔 +1 · 스킬 각성석 +1 · 질주 비약' },
        { t: '③ 기사단 군수 납품 계약을 체결한다', sub: '질서 +2 · 골드 880 · 황금 영약 · 가시 덫 키트 ×2' },
      ], { who: 'arc2_envoy' });
      c.flag('arc2:done'); c.quest('arc_furnace', 'done');
      if (k === 0) {
        c.flag('arc2:branch', 'guild'); c.bond('volkan', 2); c.bond('rud', 2); c.gold(400);
        giveSafe(c, 'tc_warhorn', 1); giveSafe(c, 'tc_oil_fire', 2);
        addChronicle('arc_furnace', '불꺼진 용광로의 서약', '장인 조합과 연대해 안전한 작업 서약을 맺었다', 'arc');
        await c.say('arc2_envoy', '…좋소. 느리더라도 사람이 다치지 않는 쇠가 진짜 강철이겠지. 조합에 권한을 넘기겠소.', { face: 'smile' });
        toast('결말 ① 장인 조합 연대! 전장의 뿔피리 · 화염 연마유 ×2 · 골드 400', 'gold');
      } else if (k === 1) {
        c.flag('arc2:branch', 'open'); c.route('dawn', 2); S().shareCount = (S().shareCount || 0) + 1;
        giveSafe(c, 'skill_shard', 1); giveSafe(c, 'tc_dash_tonic', 1);
        addChronicle('arc_furnace', '불꺼진 용광로의 서약', '동력 설계도를 대륙 전역에 자유롭게 공개했다', 'arc');
        await c.say('arc2_envoy', '모두의 불씨로 만들겠다는 건가… 기사단에선 화를 내겠지만, 내 마음속 어딘가는 후련하군.', { face: 'smile' });
        toast('결말 ② 자유 기술 공개! 새벽 +2 · 스킬 각성석 +1!', 'gold');
      } else {
        c.flag('arc2:branch', 'supply'); c.route('order', 2); c.gold(880);
        giveSafe(c, 'potion_max', 1); giveSafe(c, 'tc_caltrops', 2);
        addChronicle('arc_furnace', '불꺼진 용광로의 서약', '기사단 군수 납품을 수락해 질서를 지켰다', 'arc');
        await c.say('arc2_envoy', '현명한 거래요. 봉납탑의 압박은 줄어들 거요. 약속한 군수 대금을 지급하겠소.', { face: 'normal' });
        toast('결말 ③ 기사단 군수 납품! 질서 +2 · 골드 880 · 황금 영약', 'gold');
      }
      c.sfx('good');
    },
  }, 'gray', 10, 6);

  /* ── 연작 3: 「가면 무도회의 밀약」 (purple → rainbow → black → 결말, 4분기 + 매복) ── */
  regNpc({
    id: 'arc3_masker', name: '가면 재봉사 카밀라', folk: 'mage', x: 132, y: 102,
    look: { gender: 'girl', hair: 'wavy', hc: '#5a2e78', eye: '#ffd86a', top: 'dress', tc: '#4a2468', trim: '#f0d878', bottom: 'long', bc: '#241236', acc: ['earring'], gem: '#ffd86a' },
    when: () => true,
    talk: async (c) => {
      if (fl('arc3:done')) {
        await c.say('arc3_masker', '가면을 벗는 순간이 제일 위험한 법이지. 그래도 네 얼굴엔 이제 후회가 덜 보이네.', { face: 'smile' });
        return;
      }
      if (fl('arc3:s1')) {
        await c.say('arc3_masker', '무지개 섬의 구름 전령 제피르를 찾아가. 암호는 「떨어진 별은 세 번 운다」야.', { face: 'normal' });
        return;
      }
      await c.say('arc3_masker', '쉿, 소매 안쪽을 봐. 귀족 가면 무도회에서 떨어뜨린 붉은 밀랍 봉투야.', { face: 'smirk' });
      await c.say('arc3_masker', '새벽단, 기사단, 밤의 길드가 똑같은 밤에 비밀 회합을 잡았대. 원문은 지금 무지개 섬으로 가는 구름 전령 제피르 손에 있어. 누가 먼저 쥐느냐에 따라 대륙 판도가 뒤집힐걸?', { face: 'normal' });
      const k = await c.choice('밀약서의 행방을 쫓을까?', [
        { t: '암호를 받아 무지개 섬으로 향한다', sub: '연작 「가면 무도회의 밀약」 시작' },
        { t: '첩보전엔 끼고 싶지 않다', sub: '지금은 보류한다' },
      ], { who: 'arc3_masker' });
      if (k === 0) {
        c.flag('arc3:s1'); c.quest('arc_masquerade', 'on'); c.sfx('good');
        c.journal('「가면 무도회의 밀약」: 암호를 들고 무지개 섬의 구름 전령 제피르를 추적하자.');
        await c.say('arc3_masker', '좋아, 배짱이 두둑하네. 제피르에게 「떨어진 별은 세 번 운다」고 속삭여. 등 뒤는 항상 조심하고!', { face: 'happy' });
        toast('연작 시작: 「가면 무도회의 밀약」 (무지개 섬 제피르 방문)', 'gold');
      }
    },
  }, 'purple', -8, -4);

  regNpc({
    id: 'arc3_courier', name: '구름 전령 제피르', folk: 'clown', x: 160, y: 24,
    look: { hair: 'spiky', hc: '#7ab8ff', eye: '#ff9ab8', top: 'coat', tc: '#3a5aa8', trim: '#ffd86a', bottom: 'pants', bc: '#243058', acc: ['scarf'], scarfC: '#ff8ab0' },
    when: () => fl('arc3:s1') && !fl('arc3:done'),
    talk: async (c) => {
      if (fl('arc3:s2')) {
        await c.say('arc3_courier', '밀약서는 블랙 거리의 그림자 공증인 녹스에게 가져가. 거기서 네 세력을 고르면 돼.', { face: 'normal' });
        return;
      }
      await c.say('arc3_courier', '「떨어진 별은 세 번 운다」… 허, 진짜 암호를 가져왔네! 근데 어쩌지, 이미 그림자가 구름 위까지 따라붙었어.', { face: 'shock' });
      const k = await c.choice('전령에게서 밀약서를 넘겨받는 방법은?', [
        { t: '화려한 손놀림으로 가짜 봉투와 바꿔치기한다', check: { stat: 'dex', req: 10 }, sub: '성공: 무혈 인계 · 연막탄 +1' },
        { t: '추격자를 정면에서 베어 길을 연다!', sub: '[r]즉각 매복 전투![/] 승리 시 밀약서 확보' },
      ], { who: 'arc3_courier' });
      if (k === 0 && c.statCheck('dex', 10)) {
        c.flag('arc3:s2'); c.sfx('good'); giveSafe(c, 'tc_smoke', 1);
        await c.say('arc3_courier', '눈 깜짝할 사이에 바꿨네! 천재 소매치기야? 자, 진짜는 네 품에 있어. 블랙의 녹스에게 가!', { face: 'happy' });
        toast('바꿔치기 성공! 연막탄 획득 · 블랙의 녹스에게 향하자', 'gold');
      } else {
        c.sfx('growl');
        await c.say('arc3_courier', '들켰다! 저 가면 쓴 추격자들 막아 줘!', { face: 'shock' });
        spawnAmbush(['assassin', 'mage'], '가면 추격자', () => {
          setFl('arc3:s2', true);
          toast('추격자 격퇴! 밀약서를 손에 넣었다 — 블랙의 녹스에게 가자', 'gold');
        });
      }
    },
  }, 'rainbow', -7, -4);

  regNpc({
    id: 'arc3_broker', name: '그림자 공증인 녹스', folk: 'nightm', x: 274, y: 50,
    look: { hair: 'slick', hc: '#1c1828', eye: '#c87aff', eyeShape: 'sharp', skin: 'pale', top: 'coat', tc: '#241e38', trim: '#e8c860', bottom: 'pants', bc: '#141020', mask: true },
    when: () => fl('arc3:s2'),
    talk: async (c) => {
      if (fl('arc3:done')) {
        await c.say('arc3_broker', '밀약의 밤은 끝났지만, 재는 아직 바람을 타고 있더군.', { face: 'smirk' });
        return;
      }
      await c.say('arc3_broker', '호오, 무사히 도착했군. 이 종이 한 장에 세 세력의 목줄이 걸려 있어. 지금 네가 결정하면… 바깥에 숨은 놈들이 곧바로 칼을 뽑을 거다.', { face: 'smirk' });
      const k = await c.choice('「가면 무도회의 밀약」 — 이 기밀 문서를 누구에게?', [
        { t: '① 새벽단(레아)에게 넘긴다', sub: '새벽 +2 · 레아 인연 +2 · 스킬 각성석 +1' },
        { t: '② 기사단(카시안)에게 넘긴다', sub: '질서 +2 · 카시안 인연 +2 · 골드 650 · 황금 영약' },
        { t: '③ 밤의 길드(미드나잇)에게 넘긴다', sub: '밤 +2 · 미드나잇 인연 +2 · 뇌전 연마유 ×2 · 진실의 두루마리' },
        { t: '④ 아무에게도 주지 않고 스스로 태운다', sub: '나눔 +2 · 모든 동료 신뢰 소폭 상승 · 골드 500 · 전장의 뿔피리' },
      ], { who: 'arc3_broker' });
      c.flag('arc3:done'); c.quest('arc_masquerade', 'done');
      const brKeys = ['dawn', 'order', 'night', 'burn'];
      c.flag('arc3:branch', brKeys[k]);
      if (k === 0) {
        c.route('dawn', 2); c.bond('lea', 2); giveSafe(c, 'skill_shard', 1);
        addChronicle('arc_masquerade', '가면 무도회의 밀약', '밀약서를 새벽단에 넘겨 반역의 불씨를 살렸다', 'arc');
        await c.say('arc3_broker', '불꽃을 택했군. 좋아, 대가는 곧 추격자들이 치를 거다!', { face: 'smile' });
      } else if (k === 1) {
        c.route('order', 2); c.bond('cassian', 2); c.gold(650); giveSafe(c, 'potion_max', 1);
        addChronicle('arc_masquerade', '가면 무도회의 밀약', '밀약서를 기사단에 넘겨 질서 개편의 발판을 놓았다', 'arc');
        await c.say('arc3_broker', '법전의 편에 섰군. 저기, 법전을 싫어하는 놈들이 들이닥친다!', { face: 'normal' });
      } else if (k === 2) {
        c.route('night', 2); c.bond('midnight', 2); giveSafe(c, 'tc_oil_bolt', 2); giveSafe(c, 'tc_scroll_reveal', 1);
        addChronicle('arc_masquerade', '가면 무도회의 밀약', '밀약서를 밤의 길드에 맡겨 그림자의 균형을 택했다', 'arc');
        await c.say('arc3_broker', '어둠의 계산이라… 나쁘지 않아. 이제 청소할 시간이다!', { face: 'smirk' });
      } else {
        S().shareCount = (S().shareCount || 0) + 2;
        c.bond('toria', 1); c.bond('lyra', 1); c.gold(500); giveSafe(c, 'tc_warhorn', 1);
        addChronicle('arc_masquerade', '가면 무도회의 밀약', '어느 세력에도 넘기지 않고 밀약서를 스스로 불태웠다', 'arc');
        await c.say('arc3_broker', '하하, 통쾌하군! 잿더미가 된 종이를 노리던 놈들이 분통을 터뜨리겠어!', { face: 'happy' });
      }
      c.sfx('growl');
      spawnAmbush(['assassin', 'sniper'], '밀약 추격자', () => {
        c.gold(350);
        toast('추격자 매복 완파! 추가 전리품 골드 +350!', 'gold');
      });
    },
  }, 'black', 9, -5);

  /* ── 연작 4: 「겨울 성녀의 이단 심문」 (white → colorful → 결말, 3분기) ── */
  regNpc({
    id: 'arc4_accused', name: '구금된 서기관 마티아스', folk: 'oldm', x: 76, y: 34,
    look: { age: 'old', hair: 'short', hc: '#d8dce4', beard: '#c8ccd4', eye: '#5a7090', top: 'robe', tc: '#5a6274', trim: '#c8d0dc', bottom: 'pants', bc: '#383e4a' },
    when: () => true,
    talk: async (c) => {
      if (fl('arc4:done')) {
        const br = S().flags['arc4:branch'];
        await c.say('arc4_accused', br === 'raid'
          ? '목숨을 건져 줘서 고맙네. 쫓기는 신세가 됐지만… 굴하지 않을 걸세.'
          : '숨통이 트였구먼. 겨울이 길어도 결국 언젠가는 녹는 법이지.', { face: 'smile' });
        return;
      }
      if (fl('arc4:s1')) {
        await c.say('arc4_accused', '알록달록 곶에 증인 엘레나가 숨어 있네. 그 사람이 가진 증언록만 있으면 나를 변호할 수 있을 걸세.', { face: 'sad' });
        return;
      }
      await c.say('arc4_accused', '…부탁이네. 나는 그저 병든 아이들 몫의 성광세를 늦춰 달라고 봉납탑에 상소를 올렸을 뿐이야.', { face: 'cry' });
      await c.say('arc4_accused', '그런데 내일 이단 심문에 회부된다는군. 유일한 증인 엘레나는 알록달록 곶으로 몸을 피했다네. 자네가 그 사람의 증언록을 찾아와 줄 수 있겠나?', { face: 'sad' });
      const k = await c.choice('마티아스의 이단 심문을 도울까?', [
        { t: '증인 엘레나를 찾아가 진실을 받아오겠다', sub: '연작 「겨울 성녀의 이단 심문」 시작' },
        { t: '지금은 움직이기 어렵다', sub: '보류한다' },
      ], { who: 'arc4_accused' });
      if (k === 0) {
        c.flag('arc4:s1'); c.quest('arc_inquisition', 'on'); c.sfx('good');
        c.journal('「겨울 성녀의 이단 심문」: 알록달록 곶에 숨은 증인 엘레나에게서 증언록을 확보하자.');
        await c.say('arc4_accused', '고맙네… 심문관 세라피나는 냉혹한 분이지만, 명백한 증거 앞에서는 쉽게 칼을 못 들 걸세.', { face: 'smile' });
        toast('연작 시작: 「겨울 성녀의 이단 심문」 (알록달록 곶 엘레나 방문)', 'gold');
      }
    },
  }, 'white', 8, -5);

  regNpc({
    id: 'arc4_witness', name: '증인 엘레나', folk: 'inventor', x: 290, y: 210,
    look: { gender: 'girl', hair: 'pony', hc: '#e87a5a', eye: '#4a9aa8', top: 'coat', tc: '#f4f0e8', trim: '#7ab8e8', bottom: 'pants', bc: '#3a4a68', hat: 'goggles' },
    when: () => fl('arc4:s1') && !fl('arc4:done'),
    talk: async (c) => {
      if (fl('arc4:s2')) {
        await c.say('arc4_witness', '화이트의 심문관 세라피나에게 가 봐. 변론이든, 난입이든, 회유든… 마티아스 영감님을 꼭 지켜 줘.', { face: 'normal' });
        return;
      }
      c.flag('arc4:s2'); c.sfx('good');
      await c.say('arc4_witness', '드디어 믿을 만한 사람이 왔네! 여기 있어, 봉납탑이 서류의 날짜를 조작해 마티아스 영감님께 죄를 뒤집어씌운 원본 기록이야.', { face: 'happy' });
      await c.say('arc4_witness', '나는 무서워서 도망쳤지만… 이건 세라피나 눈앞에 똑똑히 내밀어야 해. 부탁할게.', { face: 'sad' });
      toast('조작된 봉납 기록 원본 획득! 화이트의 세라피나에게 가자', 'gold');
    },
  }, 'colorful', -7, -4);

  regNpc({
    id: 'arc4_inquisitor', name: '이단 심문관 세라피나', folk: 'nun', x: 80, y: 42,
    look: { gender: 'girl', hair: 'long', hc: '#dce4f0', eye: '#5a7ac8', eyeShape: 'sharp', top: 'robe', tc: '#e8eef8', trim: '#6a8ae8', bottom: 'long', bc: '#b8c8e0', hat: 'veil', hatC: '#dce4f0' },
    when: () => fl('arc4:s2'),
    talk: async (c) => {
      if (fl('arc4:done')) {
        await c.say('arc4_inquisitor', '…이 재판은 내 평생 기억에 남겠군. 판결문은 이미 봉인했소.', { face: 'normal' });
        return;
      }
      await c.say('arc4_inquisitor', '심문을 시작하겠소. 서기관 마티아스는 봉납탑의 신성한 징수를 거부했소. 변론할 자격이 있소이까?', { face: 'normal' });
      const k = await c.choice('「겨울 성녀의 이단 심문」 — 최후의 변론!', [
        { t: '① 조작된 날짜를 짚어 법정 설전을 펼친다', check: { stat: 'int', req: 11 }, sub: '질서 +2 · 스킬 각성석 +1 · 황금 영약 (실패 시 난입 전투)' },
        { t: '② 실력 행사로 법정에 난입해 구출한다!', sub: '[r]즉각 심문관 호위 전투![/] 새벽 +2 · 승리 보상' },
        { t: '③ 증인의 안전을 걸고 조용히 회유·은폐한다', sub: '밤 +2 · 골드 600 · 연막탄 ×2 · 진실의 두루마리' },
      ], { who: 'arc4_inquisitor' });
      c.flag('arc4:done'); c.quest('arc_inquisition', 'done');
      if (k === 0 && c.statCheck('int', 11)) {
        c.flag('arc4:branch', 'debate'); c.route('order', 2); c.bond('lumie', 2); c.bond('edel', 1);
        giveSafe(c, 'skill_shard', 1); giveSafe(c, 'potion_max', 1); c.sfx('good');
        addChronicle('arc_inquisition', '겨울 성녀의 이단 심문', '완벽한 법정 설전으로 마티아스의 무죄를 이끌어냈다', 'arc');
        await c.say('arc4_inquisitor', '……날짜의 먹물 번짐이 일치하는군. 이 심문은 무효요. 마티아스를 석방하고, 조작자를 색출하겠소.', { face: 'shock' });
        toast('결말 ① 법정 설전 승리! 무죄 석방 · 스킬 각성석 +1!', 'gold');
      } else if (k === 2) {
        c.flag('arc4:branch', 'bribe'); c.route('night', 2); c.gold(600);
        giveSafe(c, 'tc_smoke', 2); giveSafe(c, 'tc_scroll_reveal', 1);
        addChronicle('arc_inquisition', '겨울 성녀의 이단 심문', '증인을 은폐하고 회유해 마티아스를 비밀리에 빼냈다', 'arc');
        await c.say('arc4_inquisitor', '…흐음. 소란 없이 정리되길 원하는군. 좋다, 병사로 기록해 내보내겠소.', { face: 'smirk' });
        toast('결말 ③ 증인 은폐·회유! 밤 +2 · 골드 600 · 연막탄 ×2', '');
      } else {
        c.flag('arc4:branch', 'raid'); c.route('dawn', 2); c.sfx('growl');
        addChronicle('arc_inquisition', '겨울 성녀의 이단 심문', '법정에 난입해 무력으로 마티아스를 구출했다', 'arc');
        await c.say('arc4_inquisitor', k === 0 ? '궤변이 지나치군! 호위병, 이자를 체포해라!' : '신성한 법정에서 칼을 뽑다니! 당장 제압하라!', { face: 'angry' });
        spawnAmbush(['knight', 'priest', 'lancer'], '심문 호위', () => {
          c.gold(720); giveSafe(c, 'tc_warhorn', 1); giveSafe(c, 'skill_shard', 1);
          toast('법정 돌파 성공! 마티아스 구출 · 스킬 각성석 +1 · 골드 720!', 'gold');
        });
      }
    },
  }, 'white', 10, 5);

  /* ═══════════════════════════════════════════════════════
     2. 5대 동료 개인 장편 사이드 스토리 + 각성 패시브 택1
     ═══════════════════════════════════════════════════════ */

  /* ── 동료 1: 토리아 (green → rainbow, 2~3단계) ── */
  regNpc({
    id: 'comp_toria_1', name: '토리아의 옛 친구 핀', folk: 'farmerw', x: 108, y: 174,
    look: { gender: 'girl', age: 'child', hair: 'braid', hc: '#b88652', eye: '#4a8a4a', top: 'tunic', tc: '#78b062', trim: '#fff4d8', bottom: 'shorts', bc: '#5a4a36' },
    when: () => true,
    talk: async (c) => {
      if (fl('awk:toria')) {
        await c.say('toria', '이제 날지 못해도 괜찮아. 네 옆에서 뛰는 게 내 하늘이니까!', { face: 'happy' });
        return;
      }
      if (fl('arc:toria:1')) {
        await c.say('comp_toria_1', '무지개 섬 바람 언덕의 루나 언니에게 가 봐. 거기라면 토리아가 옛날 공포랑 마주할 수 있을 거야.', { face: 'smile' });
        return;
      }
      c.flag('arc:toria:1'); c.quest('comp_toria', 'on');
      await c.say('comp_toria_1', '어머, 토리아 아니야? 너 아직도 그 짧은 날개 털 빠진 거 숨기고 다녀?', { face: 'happy' });
      await c.say('toria', '아, 시끄러워! 숨기는 거 아니거든! 그냥… 굳이 펼칠 일이 없었을 뿐이야.', { face: 'blush' });
      await c.say('comp_toria_1', '열여섯 해 전 바람 축제 날, 넌 제일 먼저 벼랑에서 뛰었다가 추락했잖아. 다친 날개 때문에 웃음거리 된 뒤로 한 번도 안 날았지.', { face: 'sad' });
      await c.say('toria', '……미안. 너한테까지 말 못 해서. 나 사실, 또 떨어지면 네가 실망할까 봐 무서웠어.', { face: 'sad' });
      await c.choice('토리아가 꼬리를 작게 움츠렸다.', [
        { t: '「못 날아도 넌 늘 내 제일 믿음직한 단짝이야.」' },
        { t: '「이번엔 내가 같이 뛰어 줄게. 무섭지 않게.」' },
      ]);
      c.bond('toria', 2); c.sfx('good');
      await c.say('toria', '…바보. 그런 말 갑자기 하면 눈가가 시큰거리잖아. 좋아, 무지개 섬 바람 언덕에 가 보자!', { face: 'smile' });
      toast('토리아 서사 1단계 완료 — 무지개 섬 루나를 찾아가자', 'gold');
    },
  }, 'green', 11, -5);

  regNpc({
    id: 'comp_toria_2', name: '바람 언덕 감시인 루나', folk: 'scholar', x: 170, y: 30,
    look: { gender: 'girl', hair: 'long', hc: '#dce8ff', eye: '#5aa8e8', top: 'coat', tc: '#5a94d8', trim: '#fff4d8', bottom: 'skirt', bc: '#3a548a', acc: ['scarf'], scarfC: '#fff0a8' },
    when: () => fl('arc:toria:1'),
    talk: async (c) => {
      if (fl('awk:toria')) {
        await c.say('toria', '바람 냄새가 좋아! 오늘은 평소보다 발걸음이 두 배는 가볍네!', { face: 'happy' });
        return;
      }
      await c.say('comp_toria_2', '바람이 맑은 날이네. 토리아, 저 구름 절벽 끝까지 다시 걸어와 준 거야?', { face: 'smile' });
      await c.say('toria', '응. 이젠 도망 안 치려고. 비록 하늘 높이 못 날아도, 내가 어떤 모습으로 곁에 남을지는 스스로 정하고 싶어.', { face: 'normal' });
      const k = await c.choice('토리아의 각성 — 어떤 길로 빛을 피워 올릴까?', [
        { t: '용감한 정찰 (치명타 +8% · 이동 속도 +10% · 구르기 +8%)', sub: '앞장서서 위험을 꿰뚫는 날렵한 단짝' },
        { t: '다정한 수호자 (자연 회복 강화 · 받는 피해 -10%)', sub: '상처 난 등을 조용히 감싸 안는 단짝' },
      ], { who: 'toria' });
      const choiceKey = k === 0 ? 'scout' : 'guardian';
      c.flag('awk:toria', choiceKey); c.flag('arc:toria:2'); c.quest('comp_toria', 'done'); c.bond('toria', 2);
      c.sfx('levelup');
      addChronicle('comp_toria', '토리아의 서약', choiceKey === 'scout' ? '「용감한 정찰」로 각성했다' : '「다정한 수호자」로 각성했다', 'companion');
      await c.say('toria', choiceKey === 'scout'
        ? '좋았어! 앞길은 내 눈에 맡겨. 누구보다 먼저 위험을 찾아내 줄게!'
        : '응! 네가 쓰러지지 않게, 뒤에서 바람처럼 꼭 잡아 줄게!', { face: 'happy' });
      toast('토리아 각성! [' + (choiceKey === 'scout' ? '용감한 정찰' : '다정한 수호자') + '] 패시브 발동!', 'gold');
    },
  }, 'rainbow', 8, 5);

  /* ── 동료 2: 카시안 (blue → white, 2~3단계) ── */
  regNpc({
    id: 'comp_cassian_1', name: '퇴역 기사 하르트', folk: 'oldm', x: 162, y: 222,
    look: { age: 'old', hair: 'short', hc: '#b0b4bc', beard: '#c0c4cc', eye: '#5a6a8a', top: 'vest', tc: '#4a5264', bottom: 'pants', bc: '#2e323e', scar: true },
    when: () => true,
    talk: async (c) => {
      if (fl('awk:cassian')) {
        await c.say('cassian', '내 검은 이제 공문이 아니라 눈앞의 숨결을 잰다.', { face: 'smile' });
        return;
      }
      if (fl('arc:cassian:1')) {
        await c.say('comp_cassian_1', '화이트 설원의 위령비지기 오스카에게 들르게. 카시안의 스승님이 남긴 마지막 서약이 거기 새겨져 있네.', { face: 'normal' });
        return;
      }
      c.flag('arc:cassian:1'); c.quest('comp_cassian', 'on');
      await c.say('comp_cassian_1', '…카시안, 자네가 기사단 부단장 자리를 거절한 진짜 이유를 이 친구에게도 털어놓았나?', { face: 'sad' });
      await c.say('cassian', '하르트 경… 옛이야기를 꺼낼 필요는 없습니다.', { face: 'closed' });
      await c.say('comp_cassian_1', '자네 스승님은 마지막 출정에서 명령을 어겨 병사 여섯을 살리고, 명부에 반역자로 찍혔지. 그날부터 카시안은 질서를 지키면서도 누구보다 그 법을 의심하게 됐네.', { face: 'sad' });
      await c.say('cassian', '…스승님 이름이 틀리지 않았다는 걸, 아직도 증명할 용기가 없습니다.', { face: 'sad' });
      await c.choice('침묵에 잠긴 카시안에게 건넬 말은?', [
        { t: '「의심하는 건 배신이 아니에요. 진심을 지키는 거지.」' },
        { t: '「함께 화이트의 위령비로 가서 스승님 이름을 봐요.」' },
      ]);
      c.bond('cassian', 2); c.sfx('good');
      await c.say('cassian', '……당신 앞에선 갑옷을 벗어 둔 기분이 드는군요. 좋습니다. 설원으로 가죠.', { face: 'smile' });
      toast('카시안 서사 1단계 완료 — 화이트 설원 오스카를 찾아가자', 'gold');
    },
  }, 'blue', -10, 6);

  regNpc({
    id: 'comp_cassian_2', name: '설원 위령비지기 오스카', folk: 'guard', x: 58, y: 34,
    look: { age: 'old', hair: 'short', hc: '#dce0e8', eye: '#6a8aa8', top: 'coat', tc: '#3a4658', trim: '#c8d8f0', bottom: 'pants', bc: '#242c38', cape: '#4a5a72' },
    when: () => fl('arc:cassian:1'),
    talk: async (c) => {
      if (fl('awk:cassian')) {
        await c.say('cassian', '언제든 앞을 막아 서겠습니다. 망설임 없이.', { face: 'smile' });
        return;
      }
      await c.say('comp_cassian_2', '오랜만이군, 카시안. 돌비에 새겨진 여섯 명의 이름은 아직 눈 속에서도 지워지지 않았네.', { face: 'sad' });
      await c.say('cassian', '…이제는 알겠습니다. 내가 쥐어야 할 것이 명령을 지키는 방패인지, 거짓을 베어내는 칼날인지.', { face: 'normal' });
      const k = await c.choice('카시안의 각성 — 어떤 맹세를 새길까?', [
        { t: '강직한 방패 (받는 피해 -12% · 완벽 회피 시 기절 반격 충격파)', sub: '끝까지 흔들리지 않는 수호의 기사' },
        { t: '의심하는 칼날 (검 +12% · 활 +8% · 빈사 적 처형 추가타 +30%)', sub: '낡은 법의 거짓을 꿰뚫는 예리한 검객' },
      ], { who: 'cassian' });
      const choiceKey = k === 0 ? 'shield' : 'blade';
      c.flag('awk:cassian', choiceKey); c.flag('arc:cassian:2'); c.quest('comp_cassian', 'done'); c.bond('cassian', 2);
      c.sfx('levelup');
      addChronicle('comp_cassian', '카시안의 서약', choiceKey === 'shield' ? '「강직한 방패」로 각성했다' : '「의심하는 칼날」로 각성했다', 'companion');
      await c.say('cassian', choiceKey === 'shield'
        ? '단 한 걸음도 물러서지 않겠습니다. 내 방패가 당신의 앞길을 지킬 것입니다.'
        : '이제 망설이지 않습니다. 거짓된 원부의 첫 줄부터 베어 넘기지요.', { face: 'happy' });
      toast('카시안 각성! [' + (choiceKey === 'shield' ? '강직한 방패' : '의심하는 칼날') + '] 패시브 발동!', 'gold');
    },
  }, 'white', -10, -4);

  /* ── 동료 3: 레아 (red → yellow, 2~3단계) ── */
  regNpc({
    id: 'comp_lea_1', name: '옛 전령 타린', folk: 'dawn', x: 40, y: 204,
    look: { hair: 'messy', hc: '#7a3420', eye: '#e8a040', top: 'coat', tc: '#5a3222', trim: '#ff9a5a', bottom: 'pants', bc: '#282220', acc: ['scarf'], scarfC: '#ff7a4a' },
    when: () => true,
    talk: async (c) => {
      if (fl('awk:lea')) {
        await c.say('lea', '불은 태우려고만 있는 게 아니야. 어두운 밤길에 손잡아 주려고 타는 거지.', { face: 'smile' });
        return;
      }
      if (fl('arc:lea:1')) {
        await c.say('comp_lea_1', '옐로 모래 쉼터의 베라드 어르신을 찾아가. 3년 전 그날 밤, 레아가 왜 동생을 두고 떠나야 했는지 알고 계셔.', { face: 'normal' });
        return;
      }
      c.flag('arc:lea:1'); c.quest('comp_lea', 'on');
      await c.say('comp_lea_1', '단장님… 아니, 레아! 세 해 전 겨울에 헤어진 남쪽 거점 사람들 기억나?', { face: 'sad' });
      await c.say('lea', '……당연히 기억나지. 하루도 안 잊었어. 내가 불을 질러 놓고 결국 그 사람들을 다 못 데려왔잖아.', { face: 'cry' });
      await c.say('comp_lea_1', '다들 단장님을 원망하지 않아. 옐로 쉼터에 남은 베라드 어르신이 네게 전할 말이 있대.', { face: 'smile' });
      await c.choice('고개를 숙인 레아에게.', [
        { t: '「과거의 잿더미까지 같이 안고 걸어가자.」' },
        { t: '「네가 지킨 사람들이 아직 살아 있어. 그것부터 봐.」' },
      ]);
      c.bond('lea', 2); c.sfx('good');
      await c.say('lea', '…고마워. 혼자였으면 그 쉼터 문턱도 못 넘었을 거야. 같이 가 줘.', { face: 'smile' });
      toast('레아 서사 1단계 완료 — 옐로 모래 쉼터 베라드를 찾아가자', 'gold');
    },
  }, 'red', -9, -5);

  regNpc({
    id: 'comp_lea_2', name: '모래 쉼터 노인 베라드', folk: 'merchant', x: 274, y: 148,
    look: { age: 'old', hair: 'short', hc: '#c8b8a0', beard: '#d8c8b0', skin: 'tan', eye: '#a87a40', top: 'coat', tc: '#b87a3a', trim: '#f8e4b0', bottom: 'pants', bc: '#5a3a22', hat: 'hood', hatC: '#d8c090' },
    when: () => fl('arc:lea:1'),
    talk: async (c) => {
      if (fl('awk:lea')) {
        await c.say('lea', '이 횃불이 있는 한, 우리는 결코 어둠 속에서 흩어지지 않아.', { face: 'happy' });
        return;
      }
      await c.say('comp_lea_2', '어허, 레아 아니냐! 그날 네가 던져 둔 빵 봉투 덕에 우리 손주들이 겨울을 넘겼단다.', { face: 'happy' });
      await c.say('lea', '어르신… 나는 제가 다 망친 줄로만 알았어요. 앞만 보고 달리다 뒷사람 손을 놓친 줄로만…', { face: 'cry' });
      const k = await c.choice('레아의 각성 — 어떤 불꽃을 품을까?', [
        { t: '꺾이지 않는 횃불 (화염 피해 +25% · 필살 위력 +22% · 충전 가속)', sub: '끝까지 앞장서 어둠을 가르는 맹렬한 불씨' },
        { t: '민중의 결속 (골드 획득 +25% · 약초·물약 회복 +35%)', sub: '서로의 체온과 삶을 지켜 내는 따뜻한 모닥불' },
      ], { who: 'lea' });
      const choiceKey = k === 0 ? 'torch' : 'unity';
      c.flag('awk:lea', choiceKey); c.flag('arc:lea:2'); c.quest('comp_lea', 'done'); c.bond('lea', 2);
      c.sfx('levelup');
      addChronicle('comp_lea', '레아의 서약', choiceKey === 'torch' ? '「꺾이지 않는 횃불」로 각성했다' : '「민중의 결속」으로 각성했다', 'companion');
      await c.say('lea', choiceKey === 'torch'
        ? '좋아, 다시 타오를게! 이번엔 아무도 눈치 안 보고 끝까지 뚫어 버리겠어!'
        : '…그래, 다 같이 살아남아야 진짜 승리야. 한 명도 빠짐없이 챙길게!', { face: 'happy' });
      toast('레아 각성! [' + (choiceKey === 'torch' ? '꺾이지 않는 횃불' : '민중의 결속') + '] 패시브 발동!', 'gold');
    },
  }, 'yellow', 9, -5);

  /* ── 동료 4: 비올라 (purple → colorful, 2~3단계) ── */
  regNpc({
    id: 'comp_viola_1', name: '옛 선배 칼리스', folk: 'student', x: 148, y: 100,
    look: { hair: 'neat', hc: '#3a3060', eye: '#a888e8', top: 'robe', tc: '#4a3a72', trim: '#ffd86a', bottom: 'pants', bc: '#241c3c', glasses: true },
    when: () => true,
    talk: async (c) => {
      if (fl('awk:viola')) {
        await c.say('viola', '흥, 남의 그림자 말고 내 이름으로 쓴 공식이 훨씬 예쁘거든!', { face: 'smile' });
        return;
      }
      if (fl('arc:viola:1')) {
        await c.say('comp_viola_1', '알록달록 곶의 조율사 파비오에게 가 봐. 완벽한 수식만 좇던 비올라에게 딱 필요한 소리를 들려줄 거야.', { face: 'smile' });
        return;
      }
      c.flag('arc:viola:1'); c.quest('comp_viola', 'on');
      await c.say('comp_viola_1', '오랜만이야, 수석님. 아직도 세린 선배의 마력 전개식 0.03초 줄이는 데 목매고 있어?', { face: 'smirk' });
      await c.say('viola', '무슨 소리야! 기록을 깨지 못하면 학원에 있을 이유가 없잖아… 다들 나를 그렇게만 보는데.', { face: 'angry' });
      await c.say('comp_viola_1', '아니, 비올라. 넌 이미 네가 만든 파동식이 더 자유로웠어. 남의 정답지 말고 네 오답 노트를 펼쳐 봐.', { face: 'smile' });
      await c.choice('자존심과 외로움 사이에서 흔들리는 비올라에게.', [
        { t: '「틀려도 돼. 네가 처음 연주하는 마법을 보고 싶어.」' },
        { t: '「차갑게 계산하든, 뜨겁게 터뜨리든 네 선택이야.」' },
      ]);
      c.bond('viola', 2); c.sfx('good');
      await c.say('viola', '…치. 그런 식으로 솔직하게 말하면 화도 못 내잖아. 알았어, 파비오에게 가 보자!', { face: 'blush' });
      toast('비올라 서사 1단계 완료 — 알록달록 곶 파비오를 찾아가자', 'gold');
    },
  }, 'purple', 9, -5);

  regNpc({
    id: 'comp_viola_2', name: '조율사 파비오', folk: 'clown', x: 304, y: 218,
    look: { hair: 'wavy', hc: '#d87aff', eye: '#ffd86a', top: 'coat', tc: '#5a3a9a', trim: '#8af0ff', bottom: 'pants', bc: '#2a2048', acc: ['scarf'], scarfC: '#ffd86a' },
    when: () => fl('arc:viola:1'),
    talk: async (c) => {
      if (fl('awk:viola')) {
        await c.say('viola', '별빛도 음표도 이제 내 손끝에서 마음대로 춤춰!', { face: 'happy' });
        return;
      }
      await c.say('comp_viola_2', '아가씨, 세상에 삐끗하지 않는 선율은 없어. 그 한 음의 어긋남이 마법을 살아 숨 쉬게 만드는 거지.', { face: 'happy' });
      await c.say('viola', '…처음이야. 내 마법이 틀렸다고 혼나지 않은 게.', { face: 'cry' });
      const k = await c.choice('비올라의 각성 — 어떤 선율로 마법을 엮을까?', [
        { t: '냉철한 수식 (MP 소모 -22% · 원소 연계 피해 +25%)', sub: '정교하게 다듬어진 연쇄 마법의 정점' },
        { t: '해방된 불협화음 (마법 배율 +22% · 치명타 +8%)', sub: '틀을 부수고 폭발하는 자유로운 마력' },
      ], { who: 'viola' });
      const choiceKey = k === 0 ? 'formula' : 'discord';
      c.flag('awk:viola', choiceKey); c.flag('arc:viola:2'); c.quest('comp_viola', 'done'); c.bond('viola', 2);
      c.sfx('levelup');
      addChronicle('comp_viola', '비올라의 서약', choiceKey === 'formula' ? '「냉철한 수식」으로 각성했다' : '「해방된 불협화음」으로 각성했다', 'companion');
      await c.say('viola', choiceKey === 'formula'
        ? '내 이름으로 다시 쓰는 첫 공식이야. 똑똑히 지켜봐, 오차는 단 0도 없을 테니까!'
        : '하하, 속이 뻥 뚫리네! 이제 누구 눈치도 안 보고 마음껏 터뜨려 줄게!', { face: 'happy' });
      toast('비올라 각성! [' + (choiceKey === 'formula' ? '냉철한 수식' : '해방된 불협화음') + '] 패시브 발동!', 'gold');
    },
  }, 'colorful', 8, 5);

  /* ── 동료 5: 리라 (black → purple, 2~3단계) ── */
  regNpc({
    id: 'comp_lyra_1', name: '류트 장인 소네', folk: 'nightw', x: 256, y: 50,
    look: { gender: 'girl', age: 'old', hair: 'bun', hc: '#b8a8c8', eye: '#a888e8', skin: 'pale', top: 'dress', tc: '#3a2c4e', trim: '#d8c8ff', bottom: 'long', bc: '#221a30' },
    when: () => true,
    talk: async (c) => {
      if (fl('awk:lyra')) {
        await c.say('lyra', '밤을 부르는 노래도, 새벽을 깨우는 노래도, 결국 내가 사랑한 사람들에게 닿으니까.', { face: 'smile' });
        return;
      }
      if (fl('arc:lyra:1')) {
        await c.say('comp_lyra_1', '퍼플 달빛 우물의 아리아에게 들러 보렴. 그 자장가의 빠진 마지막 한 소절을 간직하고 있단다.', { face: 'smile' });
        return;
      }
      c.flag('arc:lyra:1'); c.quest('comp_lyra', 'on');
      await c.say('comp_lyra_1', '리라, 그 낡은 류트 줄을 아직도 안 바꿨구나. 밤의 성에서 처음 배웠던 그 자장가 때문이지?', { face: 'sad' });
      await c.say('lyra', '…응. 사실 나, 새벽이 올 때마다 내 목소리가 사라질 것 같아서 무서워. 난 늘 어둠 속에서만 노래했거든.', { face: 'sad' });
      await c.say('comp_lyra_1', '노래는 어둠의 것도 빛의 것도 아니란다. 퍼플의 달빛 우물에서 네가 어떤 아침을 맞을지 들어 보렴.', { face: 'smile' });
      await c.choice('조율 못 한 현을 어루만지는 리라에게.', [
        { t: '「어둠 속에서 네 노래가 날 지켜 줬어.」' },
        { t: '「이번엔 밝은 하늘 아래서도 끝까지 같이 부르자.」' },
      ]);
      c.bond('lyra', 2); c.sfx('good');
      await c.say('lyra', '…고마워. 이상하게 네 옆에서는 음정이 자꾸 떨리네. 기분 좋은 떨림이야.', { face: 'smile' });
      toast('리라 서사 1단계 완료 — 퍼플 달빛 우물 아리아를 찾아가자', 'gold');
    },
  }, 'black', -9, -5);

  regNpc({
    id: 'comp_lyra_2', name: '달빛 우물지기 아리아', folk: 'nun', x: 130, y: 112,
    look: { gender: 'girl', hair: 'long', hc: '#d8c8ff', eye: '#c8a0ff', skin: 'pale', top: 'robe', tc: '#4a366a', trim: '#ffd86a', bottom: 'long', bc: '#2a1e40', acc: ['necklace'], gem: '#ffd86a' },
    when: () => fl('arc:lyra:1'),
    talk: async (c) => {
      if (fl('awk:lyra')) {
        await c.say('lyra', '언제든 지칠 때 말해 줘. 내가 네 곁에서 낮은 소리로 흥얼거려 줄게.', { face: 'smile' });
        return;
      }
      await c.say('comp_lyra_2', '잘 왔구나, 리라. 잊어버렸던 마지막 소절은 사실 「돌아오렴」이 아니라 「깨어나렴」이었단다.', { face: 'smile' });
      await c.say('lyra', '……아. 그래서 늘 끝이 슬펐던 거구나. 이제 내가 어떤 노래로 곁에 남을지 알 것 같아.', { face: 'cry' });
      const k = await c.choice('리라의 각성 — 어떤 선율로 새 시대를 열까?', [
        { t: '달빛의 진혼곡 (밤·던전 공격 +15% · 은신 효과)', sub: '조용히 어둠에 스며들어 숨결을 베는 밤의 시인' },
        { t: '새벽의 합창 (모든 능력치 +2 · 기력 회복 +35% · MP 재생)', sub: '여명의 빛처럼 일행 모두를 북돋우는 새벽의 가객' },
      ], { who: 'lyra' });
      const choiceKey = k === 0 ? 'requiem' : 'chorus';
      c.flag('awk:lyra', choiceKey); c.flag('arc:lyra:2'); c.quest('comp_lyra', 'done'); c.bond('lyra', 2);
      c.sfx('levelup');
      addChronicle('comp_lyra', '리라의 서약', choiceKey === 'requiem' ? '「달빛의 진혼곡」으로 각성했다' : '「새벽의 합창」으로 각성했다', 'companion');
      await c.say('lyra', choiceKey === 'requiem'
        ? '조용히, 아무도 눈치채지 못하게… 밤이 네 칼끝을 지켜 줄 거야.'
        : '자, 숨 크게 쉬어! 이제 함께 부르는 노래로 새벽을 깨우러 가자!', { face: 'happy' });
      toast('리라 각성! [' + (choiceKey === 'requiem' ? '달빛의 진혼곡' : '새벽의 합창') + '] 패시브 발동!', 'gold');
    },
  }, 'purple', -10, 6);

  /* ═══════════════════════════════════════════════════════
     3. 자유 탐험 도덕적 딜레마 이벤트 6종 (연대기 기록)
     ═══════════════════════════════════════════════════════ */
  function regDilemma(id, meta) {
    const cond = () => !fl('dlm:' + id);
    regNpc({
      id, name: meta.name, folk: meta.folk, x: meta.x, y: meta.y,
      look: meta.look || null,
      when: cond,
      talk: async (c) => {
        if (fl('dlm:' + id)) return;
        await meta.run(c, () => c.flag('dlm:' + id));
      },
    }, meta.region, meta.offX, meta.offY);
  }

  // 1) 그린: 훔친 약초 바구니
  regDilemma('dilemma_green', {
    name: '창고 앞 여인 마리', folk: 'farmerw', region: 'green', x: 82, y: 186, offX: -10, offY: 5,
    run: async (c, done) => {
      await c.say('dilemma_green', '제, 제발 소리치지 말아 줘요… 아이가 열로 앓고 있는데 성광세를 내고 나니 약값 한 푼 안 남아서…', { face: 'cry' });
      const k = await c.choice('「훔친 약초 바구니」 — 그녀는 훔친 약초를 품에 안고 떤다.', [
        { t: '120골드로 대신 값을 치르고 감싸 준다', sub: '나눔 +1 · 에벨린 인연 +1 · 붉은 물약 ×2' },
        { t: '규칙대로 마을 이장에게 넘긴다', sub: '질서 +1 · 골드 160 · 전장의 뿔피리' },
        { t: '뒷창고를 털어 굶주린 집에 나눈다', sub: '새벽 +1 · [r]경비 매복 전투![/] 승리 시 각성석 +1' },
      ], { who: 'dilemma_green' });
      if (k === 0) {
        if ((S().gold || 0) < 120) { await c.say('dilemma_green', '아, 동전이 부족하시군요… 그래도 모른 척해 주셔서 고마워요.', { face: 'sad' }); return; }
        done(); c.gold(-120); S().shareCount = (S().shareCount || 0) + 1; c.bond('evelyn', 1); giveSafe(c, 'potion_r', 2); c.sfx('good');
        addChronicle('dilemma_green', '훔친 약초 바구니', '대신 값을 치러 병든 아이의 약초를 지켜 주었다', 'dilemma');
        await c.say('dilemma_green', '고마워요… 이 은혜는 평생 잊지 않을게요.', { face: 'cry' });
        toast('연대기 기록: 약초 바구니 — 따뜻한 나눔!', 'good');
      } else if (k === 1) {
        done(); c.route('order', 1); c.gold(160); giveSafe(c, 'tc_warhorn', 1); c.sfx('good');
        addChronicle('dilemma_green', '훔친 약초 바구니', '규칙을 우선해 마을 창고지기에게 신고했다', 'dilemma');
        await c.say('dilemma_green', '…알겠어요. 벌은 달게 받겠어요. 아이만이라도…', { face: 'sad' });
        toast('연대기 기록: 약초 바구니 — 질서 +1 · 골드 160', '');
      } else {
        done(); c.route('dawn', 1); c.sfx('growl');
        addChronicle('dilemma_green', '훔친 약초 바구니', '부당한 봉납 창고를 열어 주민들에게 나눴다', 'dilemma');
        await c.say('dilemma_green', '어, 어머! 경비들이 몰려오고 있어요, 조심해요!', { face: 'shock' });
        spawnAmbush(['bandit', 'bandit'], '창고 경비', () => {
          giveSafe(c, 'skill_shard', 1);
          toast('창고 돌파! 스킬 각성석 +1 획득!', 'gold');
        });
      }
    },
  });

  // 2) 레드: 균열 난 용광로 배기구
  regDilemma('dilemma_red', {
    name: '화상 입은 감독관 톨', folk: 'miner', region: 'red', x: 60, y: 214, offX: 10, offY: 5,
    run: async (c, done) => {
      await c.say('dilemma_red', '배기구에 금이 갔어! 지금 멈추면 성광세 납품 기한을 못 맞추고, 밀어붙이면 아래쪽 작업자가 위험해!', { face: 'shock' });
      const k = await c.choice('「균열 난 용광로 배기구」 — 뜨거운 연기가 치솟는다.', [
        { t: '납품을 포기하고 작업자를 먼저 대피시킨다', sub: '나눔 +1 · 새벽 +1 · 볼칸 인연 +1 · 화염 연마유 ×2' },
        { t: '열기 속으로 뛰어들어 밸브를 직접 잠근다', check: { stat: 'vit', req: 6 }, sub: '성공: 황금 영약 · 질주 비약 · 루드 인연 +1' },
        { t: '가동을 강행해 할당량을 채운다', sub: '질서 +1 · 심연 흔적 +1 · 골드 420' },
      ], { who: 'dilemma_red' });
      if (k === 0) {
        done(); S().shareCount = (S().shareCount || 0) + 1; c.route('dawn', 1); c.bond('volkan', 1); giveSafe(c, 'tc_oil_fire', 2); c.sfx('good');
        addChronicle('dilemma_red', '균열 난 용광로 배기구', '납품을 멈추고 작업자의 생명을 먼저 구했다', 'dilemma');
        toast('연대기 기록: 용광로 배기구 — 인명 구조! 화염 연마유 ×2', 'gold');
      } else if (k === 1 && c.statCheck('vit', 6)) {
        done(); giveSafe(c, 'potion_max', 1); giveSafe(c, 'tc_dash_tonic', 1); c.bond('rud', 1); c.sfx('good');
        addChronicle('dilemma_red', '균열 난 용광로 배기구', '뜨거운 열기를 견디고 밸브를 직접 잠가 모두를 살렸다', 'dilemma');
        toast('연대기 기록: 용광로 배기구 — 완벽 해결! 황금 영약 · 질주 비약', 'gold');
      } else if (k === 1) {
        await c.say('dilemma_red', '으악, 너무 뜨거워서 손을 못 대겠어! 체력을 좀 더 단련해야겠는걸!', { face: 'shock' });
      } else {
        done(); c.route('order', 1); c.abyss('dilemma_red_push'); c.gold(420);
        addChronicle('dilemma_red', '균열 난 용광로 배기구', '할당량을 맞추기 위해 위험한 가동을 강행했다', 'dilemma');
        toast('연대기 기록: 용광로 배기구 — 비정한 강행 · 골드 420', 'bad');
      }
    },
  });

  // 3) 블루: 난파선의 봉납 상자
  regDilemma('dilemma_blue', {
    name: '물기 젖은 상인 코라', folk: 'merchantw', region: 'blue', x: 184, y: 222, offX: 10, offY: 6,
    run: async (c, done) => {
      await c.say('dilemma_blue', '파도에 떠밀려 온 봉납탑 인장 상자야. 안에는 빛의 정수 병이랑 난민 가족 편지들이 섞여 있어. 어쩌면 좋지?', { face: 'normal' });
      const k = await c.choice('「난파선의 봉납 상자」 — 젖은 편지 사이로 병들이 반짝인다.', [
        { t: '편지는 돌려주고 정수는 빈민가에 푼다', sub: '나눔 +1 · 새벽 +1 · 루체 인연 +1 · 만능 영약' },
        { t: '봉인된 그대로 항구 수비대에 반납한다', sub: '질서 +1 · 카시안 인연 +1 · 골드 380' },
        { t: '암시장에 넘겨 차익을 챙긴다', sub: '밤 +1 · 심연 흔적 +1 · 골드 750 · 연막탄 ×2' },
      ], { who: 'dilemma_blue' });
      done();
      if (k === 0) {
        S().shareCount = (S().shareCount || 0) + 1; c.route('dawn', 1); c.bond('luce', 1); giveSafe(c, 'potion_g', 1); c.sfx('good');
        addChronicle('dilemma_blue', '난파선의 봉납 상자', '편지와 빛의 정수를 굶주린 이들에게 돌려줬다', 'dilemma');
        toast('연대기 기록: 난파선 상자 — 따뜻한 환원! 만능 영약', 'good');
      } else if (k === 1) {
        c.route('order', 1); c.bond('cassian', 1); c.gold(380); c.sfx('good');
        addChronicle('dilemma_blue', '난파선의 봉납 상자', '봉인 그대로 항구 수비대에 반납했다', 'dilemma');
        toast('연대기 기록: 난파선 상자 — 질서 +1 · 골드 380', '');
      } else {
        c.route('night', 1); c.abyss('dilemma_blue_smuggle'); c.gold(750); giveSafe(c, 'tc_smoke', 2);
        addChronicle('dilemma_blue', '난파선의 봉납 상자', '상자를 암시장에 팔아 거액을 챙겼다', 'dilemma');
        toast('연대기 기록: 난파선 상자 — 밤 +1 · 골드 750 · 연막탄 ×2', 'bad');
      }
    },
  });

  // 4) 옐로: 오아시스 마지막 수통
  regDilemma('dilemma_yellow', {
    name: '갈라진 입술의 대상주 나딤', folk: 'merchant', region: 'yellow', x: 274, y: 158, offX: 9, offY: 5,
    run: async (c, done) => {
      await c.say('dilemma_yellow', '허, 목이 타는 사막에선 물 한 통이 금괴보다 귀하지. 저쪽 피난민들이 눈치 보는데, 이 마지막 물통을 누구에게 넘길까?', { face: 'smirk' });
      const k = await c.choice('「오아시스 마지막 수통」 — 사막의 태양이 뜨겁다.', [
        { t: '금화를 포기하고 피난민들과 물을 나눈다', sub: '나눔 +1 · 새벽 +1 · 야나 인연 +1 · 옥수수빵 ×3 · 푸른 물약 ×2' },
        { t: '정확히 배분해 상단과 피난민을 모두 살린다', check: { stat: 'int', req: 7 }, sub: '성공: 골드 280 · 진실의 두루마리' },
        { t: '상단에 전량 비싸게 넘긴다', sub: '밤 +1 · 심연 흔적 +1 · 골드 680 · 뇌전 연마유 ×2' },
      ], { who: 'dilemma_yellow' });
      if (k === 0) {
        done(); S().shareCount = (S().shareCount || 0) + 1; c.route('dawn', 1); c.bond('yana', 1);
        giveSafe(c, 'food_corn', 3); giveSafe(c, 'potion_b', 2); c.sfx('good');
        addChronicle('dilemma_yellow', '오아시스 마지막 수통', '금화를 포기하고 피난민과 마지막 물을 나눴다', 'dilemma');
        toast('연대기 기록: 마지막 수통 — 나눔의 물결!', 'good');
      } else if (k === 1 && c.statCheck('int', 7)) {
        done(); c.gold(280); giveSafe(c, 'tc_scroll_reveal', 1); c.sfx('good');
        addChronicle('dilemma_yellow', '오아시스 마지막 수통', '지혜로운 배분으로 상단과 피난민 모두를 구했다', 'dilemma');
        toast('연대기 기록: 마지막 수통 — 균형의 지혜! 골드 280 · 진실의 두루마리', 'gold');
      } else if (k === 1) {
        await c.say('dilemma_yellow', '아, 계산이 엇갈렸군! 이래선 둘 다 못 버텨. 지력을 좀 더 쌓아 오라구.', { face: 'normal' });
      } else {
        done(); c.route('night', 1); c.abyss('dilemma_yellow_sell'); c.gold(680); giveSafe(c, 'tc_oil_bolt', 2);
        addChronicle('dilemma_yellow', '오아시스 마지막 수통', '마지막 물을 상단에 전량 매각해 실리를 챙겼다', 'dilemma');
        toast('연대기 기록: 마지막 수통 — 비정한 거래 · 골드 680', 'bad');
      }
    },
  });

  // 5) 퍼플: 금지된 기억의 두루마리
  regDilemma('dilemma_purple', {
    name: '창백한 학자 미르', folk: 'student', region: 'purple', x: 148, y: 108, offX: 10, offY: -5,
    run: async (c, done) => {
      await c.say('dilemma_purple', '돌아가신 오빠가 남긴 금서 초안이에요. 봉납탑의 결함을 적은 건데… 곧 회수대가 올 거래요. 태워야 할까요, 남겨야 할까요?', { face: 'sad' });
      const k = await c.choice('「금지된 기억의 두루마리」 — 양피지 위 글씨가 떨린다.', [
        { t: '그녀의 부탁대로 조용히 불태워 안전을 지킨다', sub: '나눔 +1 · 밤 +1 · 비올라 인연 +1 · 서리 연마유 ×2' },
        { t: '재빨리 베껴 진실을 학원에 남긴다', check: { stat: 'int', req: 9 }, sub: '성공: 새벽 +1 · 스킬 각성석 +1 · 진실의 두루마리' },
        { t: '추격해 온 회수대를 직접 막아선다!', sub: '[r]즉각 매복 전투![/] 승리 시 각성석 +1 · 골드 520' },
      ], { who: 'dilemma_purple' });
      if (k === 0) {
        done(); S().shareCount = (S().shareCount || 0) + 1; c.route('night', 1); c.bond('viola', 1); giveSafe(c, 'tc_oil_ice', 2); c.sfx('good');
        addChronicle('dilemma_purple', '금지된 기억의 두루마리', '남은 가족의 안전을 위해 금서 초안을 불태워 주었다', 'dilemma');
        toast('연대기 기록: 기억의 두루마리 — 조용한 보호 · 서리 연마유 ×2', 'good');
      } else if (k === 1 && c.statCheck('int', 9)) {
        done(); c.route('dawn', 1); giveSafe(c, 'skill_shard', 1); giveSafe(c, 'tc_scroll_reveal', 1); c.sfx('good');
        addChronicle('dilemma_purple', '금지된 기억의 두루마리', '금서 초안을 베껴 봉납탑의 결함을 세상에 남겼다', 'dilemma');
        toast('연대기 기록: 기억의 두루마리 — 진실 보존! 스킬 각성석 +1!', 'gold');
      } else {
        done(); c.sfx('growl');
        addChronicle('dilemma_purple', '금지된 기억의 두루마리', '회수대와 맞서 싸워 금서의 기억을 지켜 냈다', 'dilemma');
        spawnAmbush(['mage', 'knight'], '회수대', () => {
          giveSafe(c, 'skill_shard', 1); c.gold(520);
          toast('회수대 격퇴! 스킬 각성석 +1 · 골드 520!', 'gold');
        });
      }
    },
  });

  // 6) 그레이: 녹슨 자동인형의 마지막 소원
  regDilemma('dilemma_gray', {
    name: '고철지기 바르트', folk: 'oldm', region: 'gray', x: 26, y: 118, offX: -9, offY: 5,
    run: async (c, done) => {
      await c.say('dilemma_gray', '수십 년 동안 가로등을 닦던 구형 자동인형이야. 동력핵이 닳아 가는데, 녀석은 「마지막 기억만큼은 지우지 말아 달라」더군.', { face: 'sad' });
      const k = await c.choice('「녹슨 자동인형의 마지막 소원」 — 램프 불빛이 가물거린다.', [
        { t: '기억을 존중하며 편안히 잠들게 해 준다', sub: '나눔 +1 · 세피아 인연 +1 · 황금 영약' },
        { t: '동력핵 잔여분을 마을 가로등에 고루 나눈다', sub: '새벽 +1 · 볼트 인연 +1 · 뇌전 연마유 ×2 · 골드 400' },
        { t: '기억을 지우고 공장 부품으로 넘긴다', sub: '질서 +1 · 심연 흔적 +1 · 골드 640 · 가시 덫 키트 ×2' },
      ], { who: 'dilemma_gray' });
      done();
      if (k === 0) {
        S().shareCount = (S().shareCount || 0) + 1; c.bond('sepia', 1); giveSafe(c, 'potion_max', 1); c.sfx('good');
        addChronicle('dilemma_gray', '녹슨 자동인형의 마지막 소원', '오래된 기억을 존중해 편히 쉬게 해 주었다', 'dilemma');
        toast('연대기 기록: 마지막 소원 — 따뜻한 작별 · 황금 영약', 'good');
      } else if (k === 1) {
        c.route('dawn', 1); c.bond('bolt', 1); giveSafe(c, 'tc_oil_bolt', 2); c.gold(400); c.sfx('good');
        addChronicle('dilemma_gray', '녹슨 자동인형의 마지막 소원', '동력핵의 마지막 불씨를 마을 가로등에 나눴다', 'dilemma');
        toast('연대기 기록: 마지막 소원 — 빛의 나눔 · 골드 400', 'gold');
      } else {
        c.route('order', 1); c.abyss('dilemma_gray_wipe'); c.gold(640); giveSafe(c, 'tc_caltrops', 2);
        addChronicle('dilemma_gray', '녹슨 자동인형의 마지막 소원', '기억을 소거하고 공장 재가동에 투입했다', 'dilemma');
        toast('연대기 기록: 마지막 소원 — 차가운 효율 · 골드 640', 'bad');
      }
    },
  });

  /* ═══════════════════════════════════════════════════════
     4. 동료 각성 패시브 전투/스탯 실연동 (G.st.derive / G.combat)
     ═══════════════════════════════════════════════════════ */
  if (G.st && G.st.derive) {
    const prevDerive = G.st.derive;
    G.st.derive = function (s) {
      const d = prevDerive.apply(this, arguments);
      if (!s || !s.flags) return d;

      // 토리아 각성
      if (hasAwk(s, 'toria', 'scout')) {
        d.crit = Math.min(0.85, (d.crit || 0) + 0.08);
        d.moveSpdMul = (d.moveSpdMul || 1) * 1.10;
        d.rollSpdMul = (d.rollSpdMul || 1) * 1.08;
      } else if (hasAwk(s, 'toria', 'guardian')) {
        d.regen = (d.regen || 0) + 0.85;
        d.def = Math.max(0.25, (d.def || 1) * 0.90);
      }

      // 카시안 각성
      if (hasAwk(s, 'cassian', 'shield')) {
        d.def = Math.max(0.25, (d.def || 1) * 0.88);
      } else if (hasAwk(s, 'cassian', 'blade')) {
        d.atk = Math.round(d.atk * 1.12 * 10) / 10;
        d.bowAtk = Math.round(d.bowAtk * 1.08 * 10) / 10;
      }

      // 레아 각성
      if (hasAwk(s, 'lea', 'torch')) {
        d.specialMul = (d.specialMul || 1) * 1.22;
      } else if (hasAwk(s, 'lea', 'unity')) {
        d.goldMul = (d.goldMul || 1) + 0.25;
        d.herb = (d.herb || 1) + 0.35;
      }

      // 비올라 각성
      if (hasAwk(s, 'viola', 'formula')) {
        d.mpCost = (d.mpCost || 1) * 0.78;
        d.comboMul = (d.comboMul || 1) * 1.25;
      } else if (hasAwk(s, 'viola', 'discord')) {
        d.magMul = Math.round((d.magMul || 1) * 1.22 * 100) / 100;
        d.crit = Math.min(0.85, (d.crit || 0) + 0.08);
      }

      // 리라 각성
      if (hasAwk(s, 'lyra', 'requiem') && nightOrDungeon()) {
        d.atk = Math.round(d.atk * 1.15 * 10) / 10;
        d.bowAtk = Math.round(d.bowAtk * 1.15 * 10) / 10;
        d.magMul = Math.round((d.magMul || 1) * 1.15 * 100) / 100;
        d.stealth = true;
      } else if (hasAwk(s, 'lyra', 'chorus')) {
        d.stats.str += 2; d.stats.vit += 2; d.stats.sta += 2; d.stats.int += 2; d.stats.dex += 2;
        d.stamRegen = (d.stamRegen || 1) * 1.35;
        d.mpRegen = (d.mpRegen || 0) + 0.45;
      }
      return d;
    };
  }

  if (C) {
    // 레아: 꺾이지 않는 횃불 — 화염 피해 +25%
    const prevDmgMod = C.dmgMod;
    C.dmgMod = function (e, info, amt) {
      let mult = prevDmgMod ? prevDmgMod.apply(this, arguments) : 1;
      if (mult === 0) return 0;
      if (mult == null) mult = 1;
      if (info && info.el === 'fire' && hasAwk(S(), 'lea', 'torch')) mult *= 1.25;
      return mult;
    };

    // 카시안(의심하는 칼날: 빈사 처형) & 레아(꺾이지 않는 횃불: 필살 충전)
    const prevOnDamage = C.onDamage;
    C.onDamage = function (e, info, dmg, crit) {
      if (prevOnDamage) prevOnDamage.apply(this, arguments);
      if (!e || e.dead || !info || info.comboProc) return;
      const s = S();
      if (hasAwk(s, 'cassian', 'blade') && e.maxHp > 0 && (e.hp / e.maxHp) <= 0.35 && !info.execProc) {
        C.damage(e, Math.max(2, Math.round(dmg * 0.30 * 10) / 10), { src: info.src, crit: true, comboProc: true, execProc: true, kx: 0, ky: 0 });
      }
      if (hasAwk(s, 'lea', 'torch') && C.addSpecial && info.src !== 'dot') {
        C.addSpecial(3);
      }
      void crit;
    };

    // 카시안(강직한 방패): 완벽 회피 시 기절 반격 충격파
    const prevOnPerfect = C.onPerfect;
    C.onPerfect = function (p) {
      if (prevOnPerfect) prevOnPerfect.apply(this, arguments);
      const s = S();
      if (!p || !hasAwk(s, 'cassian', 'shield')) return;
      const Wd = W(), d = G.st.derive(s);
      if (!Wd) return;
      G.fx && G.fx.ring(p.x, p.y - 6, '#a8c8ff', 48, 0.38, 2.5);
      for (const f of Wd.awake()) {
        if (f.foe && !f.dead && Math.hypot(f.x - p.x, f.y - p.y) < 56) {
          f.stunT = Math.max(f.stunT || 0, 1.6);
          C.damage(f, Math.max(3, d.atk * 1.1), { src: 'spell', el: 'light', comboProc: true, skill: true, kx: 0, ky: 0 });
        }
      }
    };

    // 대쉬 종료 훅 보존 및 소소한 피드백
    const prevOnDashEnd = C.onDashEnd;
    C.onDashEnd = function (p) {
      if (prevOnDashEnd) prevOnDashEnd.apply(this, arguments);
      if (p && hasAwk(S(), 'toria', 'scout') && G.fx) {
        G.fx.leaves(p.x, p.y - 4, 4, '#ffd89a');
      }
    };
  }

  /* ═══════════════════════════════════════════════════════
     5. 숨겨진 「여명의 공화」 연대기 집계 API (G.storyArcs)
     ═══════════════════════════════════════════════════════ */
  function summary(s) {
    s = s || S() || {};
    const f = s.flags || {};
    const arcBranches = {};
    let arcsDone = 0;
    ARCS.forEach((a, idx) => {
      const n = idx + 1;
      if (f['arc' + n + ':done']) {
        arcsDone++;
        arcBranches[a.id] = f['arc' + n + ':branch'] || 'done';
      }
    });
    const awakenings = {};
    let awkDone = 0;
    COMPANIONS.forEach((cp) => {
      const v = f['awk:' + cp.cid];
      if (v && cp.opts[v]) {
        awkDone++;
        awakenings[cp.cid] = { key: v, name: cp.opts[v].name, desc: cp.opts[v].desc };
      }
    });
    let dilemmasDone = 0;
    DILEMMAS.forEach((dm) => { if (f['dlm:' + dm.id]) dilemmasDone++; });
    const chronicle = Array.isArray(s.chronicle) ? s.chronicle.slice() : [];
    const total = ARCS.length + COMPANIONS.length + DILEMMAS.length;
    const done = arcsDone + awkDone + dilemmasDone;
    const republicReady = arcsDone >= ARCS.length && awkDone >= 3 && dilemmasDone >= 3;
    return {
      arcsDone, arcsTotal: ARCS.length, arcBranches,
      awkDone, awkTotal: COMPANIONS.length, awakenings,
      dilemmasDone, dilemmasTotal: DILEMMAS.length,
      chronicle, chronicleCount: chronicle.length,
      progressPct: total ? Math.round((done / total) * 100) : 0,
      republicReady,
      republicTitle: republicReady ? '여명의 공화' : '길 위의 연대기',
    };
  }
  function checkRepublic(s) {
    return summary(s).republicReady;
  }

  G.storyArcs = {
    version: 'p3',
    ARCS,
    COMPANIONS,
    DILEMMAS,
    summary,
    checkRepublic,
    recordChronicle,
  };
})();
