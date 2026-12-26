/* 상용 JRPG급 고디테일 픽셀 캐릭터 스프라이트: 26×34 칸.
   - 5단계 온/냉 명암(따뜻한 광원 · 차가운 보랏빛 그늘) + 재질별 셀 아웃라인(selOutline)
   - 정밀 얼굴: 턱선/목 그림자 · 2px 깊이감 있는 홍채 · 1px 또렷한 캐치라이트 · 속눈썹/눈썹 · 측면 코/턱/귀
   - 입체 헤어: 뒷머리 볼륨 · 가닥 층 · 2단 엔젤링 광택 · 전 스타일 고디테일 · 걸음/달리기 1px 2차 흔들림
   - 의복·재질 명암: tunic/robe/dress/coat/vest/armor 주름 · 칼라/라펠 · 허리띠+버클 · 커프스 · 금속 광택 · 2단 망토 · 부츠 밑창
   - 발 앵커 y = img.height - 1, 중심 img.width / 2 및 외부 API 100% 보존 */
(function () {
  'use strict';
  const G = globalThis.G;
  const U = G.u, X = G.gfx;
  const FW = 26, FH = 34;
  const CX = 13; // 가로 중심 (0..25)
  const OUT = '#2b1f30';

  /** 기준색 → 5단계 온/냉 팔레트 [깊은그늘, 중간그늘, 기본, 하이라이트, 반사광]
      부드러운 조화 셀 셰이딩으로 3~4배 확대 시 1px 눈부심과 뭉개짐을 정돈해 인물 가독성을 높인다 */
  function tones(hex) {
    const [r, g, b] = U.rgb(hex);
    const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    const warmHue = r > b + 36;
    const cool = lum > 0.66 ? 0.22 : lum > 0.42 ? 0.12 : 0.06;
    const deepShift = warmHue ? '#2f1c2b' : '#261c36';
    const midShift = warmHue ? '#5c3c56' : '#463c66';
    const c0 = U.mix(U.shade(hex, 0.54), deepShift, 0.30 + cool * 0.18);
    const c1 = U.mix(U.shade(hex, 0.80 - cool * 0.09), midShift, cool * 0.46 + (warmHue ? 0.05 : 0.03));
    const c2 = hex;
    const c3 = U.mix(hex, '#f8f1e4', lum > 0.78 ? 0.16 : 0.24);
    const c4 = U.mix(hex, '#f6efe4', 0.42);
    return [c0, c1, c2, c3, c4];
  }

  const SKIN = {
    fair: '#ffe6d5', light: '#fbd4b8', tan: '#e4ac80', brown: '#bc7e54',
    deep: '#80523a', pale: '#f6e8ec', ash: '#cac2d0', blue: '#a8c8e8',
  };

  /** 재질별 색상 틴트 아웃라인(셀 아웃라인):
      인접 불투명 픽셀 중 가장 어두운 색에 보랏빛 외곽 틴트를 섞어 상단은 부드럽게, 하단은 짙게 접지감을 살린다. */
  function selOutline(src, baseOut) {
    const w = src.width + 2, h = src.height + 2;
    const c = X.canvas(w, h), g = X.ctx(c);
    g.drawImage(src, 1, 1);
    const img = g.getImageData(0, 0, w, h), d = img.data;
    const a = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3] > 40 ? 1 : 0;
    const [br, bg, bb] = U.rgb(baseOut || OUT);
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (a[i]) continue;
        let mr = 0, mg = 0, mb = 0, minL = 9999, fromBottom = false, fromTop = false;
        for (let k = 0; k < 4; k++) {
          const nx = x + dirs[k][0], ny = y + dirs[k][1];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          if (!a[ni]) continue;
          const r = d[ni * 4], gg = d[ni * 4 + 1], b = d[ni * 4 + 2];
          const lum = r * 0.3 + gg * 0.59 + b * 0.11;
          if (lum < minL) { minL = lum; mr = r; mg = gg; mb = b; }
          if (dirs[k][1] === 1) fromBottom = true; // 물체 위쪽 외곽
          if (dirs[k][1] === -1) fromTop = true;   // 물체 아래쪽 외곽
        }
        if (minL > 999) continue;
        const darkMul = fromBottom && !fromTop ? 0.50 : fromTop ? 0.34 : 0.40;
        const mixK = fromBottom && !fromTop ? 0.60 : fromTop ? 0.44 : 0.50;
        d[i * 4] = Math.round(mr * darkMul * mixK + br * (1 - mixK));
        d[i * 4 + 1] = Math.round(mg * darkMul * mixK + bg * (1 - mixK));
        d[i * 4 + 2] = Math.round(mb * darkMul * mixK + bb * (1 - mixK));
        d[i * 4 + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function norm(spec) {
    const s = Object.assign({
      gender: 'boy', age: 'teen', skin: 'light', hair: 'short', hc: '#5a3a28', eye: '#4a7ad8',
      top: 'tunic', tc: '#3aa84a', trim: '#e8d8a8', bottom: 'pants', bc: '#6a5a44', boots: '#5a3a22',
      cape: null, hat: null, acc: [], belt: '#6a4424', sleeve: 'short',
      glasses: false, scar: false, ears: null, mask: false, beard: null,
      build: 'slim', eyeShape: 'round',
    }, spec || {});
    s.acc = Array.isArray(s.acc) ? s.acc.slice() : [];
    s.skinC = SKIN[s.skin] || s.skin;
    if (s.hat === 'straw' && (!spec || !spec.hatC)) s.hatC = '#e8c878';
    if (s.hat === 'helm' && (!spec || !spec.hatC)) s.hatC = '#9aa0b8';
    return s;
  }

  /* ───────── 한 칸 그리기 ───────── */
  function drawFrame(s, pose) {
    const b = X.brush(FW, FH);
    const dir = pose.dir;
    const child = s.age === 'child', old = s.age === 'old';
    const oy = (pose.bob || 0) + (pose.crouch ? 2 : 0) + (child ? 3 : 0) + (old ? 1 : 0);
    const C = {
      SK: tones(s.skinC),
      H: tones(s.hc),
      T: tones(s.tc),
      B: tones(s.bc),
      BT: tones(s.boots),
      TR: tones(s.trim),
      E: tones(s.eye),
    };
    const L = {
      head: 2 + oy,
      neck: 15 + oy,
      torso: 16 + oy,
      waist: 22 + oy,
      hip: 24 + oy - (child ? 1 : 0),
      foot: 32,
    };

    if (s.cape && dir !== 'up') cape(b, s, dir, L, pose, false);
    backHair(b, s, dir, L, C, pose, 'behind');
    legs(b, s, dir, L, C, pose);
    if (dir === 'left' && typeof pose.armR === 'number') backArm(b, s, L, C, pose.armR);
    torso(b, s, dir, L, C, pose);
    if (s.cape && dir === 'up') cape(b, s, dir, L, pose, true);
    arms(b, s, dir, L, C, pose);
    backHair(b, s, dir, L, C, pose, 'over');
    headFace(b, s, dir, L, C, pose);
    for (const a of s.acc) accessory(b, a, s, dir, L, C, pose);
    X.fillHoles(b, 18);
    return selOutline(b.put(), OUT);
  }

  /* ───────── 2단 음영 나부끼는 망토 ───────── */
  function cape(b, s, dir, L, pose, front) {
    const CP = tones(s.cape);
    const TR = tones(s.trim);
    const side = dir === 'left';
    const flutter = (pose.capeSwing != null ? pose.capeSwing : (pose.hairSwing || 0)) + (s._capeSw || 0);
    const bot = L.foot - 1;
    for (let y = L.torso; y <= bot; y++) {
      const dy = y - L.torso;
      const w = 5 + Math.floor(dy * 0.44);
      const sway = dy > 2
        ? Math.round(flutter * (dy / 12)) + (side && dy > 4 ? Math.floor((dy - 4) * 0.28) : 0)
        : 0;
      const x0 = (side ? CX - 1 : CX - w) + sway;
      const x1 = (side ? CX + w + 1 : CX + w - 1) + sway;
      if (y === bot && !front) continue;
      for (let x = x0; x <= x1; x++) {
        if (y === bot && Math.abs(x - (x0 + x1) * 0.5) > w * 0.86) continue;
        // 물결치는 밑단 절개선
        if (y === bot - 1 && !front && (x === x0 || x === x1)) continue;
        let c = CP[2];
        if (front) {
          const fold = Math.sin((x - CX) * 0.85 + dy * 0.16);
          if (x <= x0 + 1) c = CP[3];
          else if (x >= x1 - 1) c = CP[0];
          else if (fold < -0.45) c = CP[1];
          else if (fold > 0.52) c = CP[3];
          if (y === L.torso) c = TR[2];
          else if (y === L.torso + 1 && x > x0 + 1 && x < x1 - 1) c = CP[3];
          else if (y === bot - 2) c = CP[1];
          else if (y === bot - 1) c = (x === x0 + 1 || x === x1 - 1) ? TR[2] : CP[1];
          else if (y === bot) c = (x % 2 === 0) ? TR[3] : TR[1];
        } else {
          // 2단 안감 음영 + 가장자리 반사광
          const innerFold = (x + (dy >> 1)) % 4;
          c = x === x0 ? CP[2] : x === x0 + 1 ? CP[1] : x >= x1 - 1 ? CP[0] : innerFold === 0 ? CP[0] : CP[1];
          if (y === bot - 2 && x <= x0 + 2) c = CP[3];
          if (y === bot - 1) c = (x - x0) % 2 === 0 ? TR[1] : CP[0];
        }
        b.px(x, y, c);
      }
    }
    if (front && dir === 'up') {
      b.px(CX - 5, L.torso, TR[3]); b.px(CX - 4, L.torso, TR[4]); b.px(CX - 3, L.torso, TR[2]);
      b.px(CX + 2, L.torso, TR[2]); b.px(CX + 3, L.torso, TR[3]); b.px(CX + 4, L.torso, TR[1]);
    }
  }

  /* ───────── 하체 · 부츠 커프스 · 밑창 하이라이트 ───────── */
  function legs(b, s, dir, L, C, pose) {
    const skirt = s.bottom === 'skirt';
    const longSkirt = s.bottom === 'long' || s.top === 'robe' || s.top === 'dress';
    const legCol = skirt || longSkirt ? C.SK : C.B;
    const isArmor = s.top === 'armor';
    const cuffCol = isArmor ? C.TR : C.BT;

    const leg = (x0, lift, fwd, isFront) => {
      const top = L.hip;
      const bot = L.foot - lift;
      for (let y = top; y <= bot; y++) {
        const bootTop = bot - 3;
        const isBoot = y >= bootTop;
        const isCuff = y === bootTop;
        const isSole = y === bot;
        const xs = x0 + (dir === 'left' ? Math.round(fwd * (y - top) / 7) : 0);
        const K = isBoot ? (isArmor && y < bot ? C.T : C.BT) : legCol;
        if (dir === 'left') {
          if (isSole) {
            // 앞코가 살짝 올라온 밑창 + 굽
            b.px(xs - 1, y, C.BT[isFront ? 1 : 0]);
            b.px(xs, y, C.BT[0]);
            b.px(xs + 1, y, C.BT[0]);
            b.px(xs + 2, y, C.BT[0]);
            b.px(xs - 1, y - 1, isArmor ? C.T[4] : C.BT[isFront ? 3 : 2]);
          } else if (isCuff) {
            b.px(xs, y, cuffCol[isFront ? 4 : 2]);
            b.px(xs + 1, y, cuffCol[isFront ? 3 : 1]);
            b.px(xs + 2, y, cuffCol[isFront ? 1 : 0]);
          } else {
            b.px(xs, y, K[isBoot ? (isFront ? 3 : 2) : (isFront ? 3 : 1)]);
            b.px(xs + 1, y, K[isFront ? 2 : 1]);
            b.px(xs + 2, y, K[isFront ? 1 : 0]);
          }
        } else {
          if (isSole) {
            b.px(xs, y, C.BT[0]);
            b.px(xs + 1, y, C.BT[isFront ? 1 : 0]);
            b.px(xs + 2, y, C.BT[0]);
          } else if (isCuff) {
            b.px(xs, y, cuffCol[isFront ? 3 : 2]);
            b.px(xs + 1, y, cuffCol[isFront ? 4 : 2]);
            b.px(xs + 2, y, cuffCol[1]);
          } else if (isBoot) {
            b.px(xs, y, K[isFront ? 2 : 1]);
            b.px(xs + 1, y, K[isFront ? (y === bot - 1 ? 4 : 3) : 2]);
            b.px(xs + 2, y, K[0]);
          } else {
            b.px(xs, y, K[isFront ? 2 : 1]);
            b.px(xs + 1, y, K[isFront ? 2 : 1]);
            b.px(xs + 2, y, K[0]);
          }
        }
        // 정강이 스페큘러 반사(갑옷/광택 가죽)
        if (isArmor && isBoot && y === bot - 2 && isFront) b.px(xs + 1, y, C.T[4]);
      }
      // 무릎 관절 살짝 음영
      if (!skirt && !longSkirt && !isArmor) {
        const ky = top + 2;
        if (ky < bot - 3) b.px(x0 + 1, ky, legCol[isFront ? 3 : 1]);
      }
    };

    const l = pose.legL || 0, r = pose.legR || 0;
    if (dir === 'left') {
      // 뒤쪽 다리 먼저, 앞쪽 다리 나중에 그려 교차 걸음이 또렷하게
      leg(CX - 1, Math.max(0, r), -r, false);
      leg(CX - 2, Math.max(0, l), l, true);
    } else {
      leg(CX - 4, Math.max(0, l), 0, true);
      leg(CX + 1, Math.max(0, r), 0, false);
    }
  }

  /* ───────── 상체 · 복장 실루엣 · 재질 명암 ───────── */
  function torso(b, s, dir, L, C, pose) {
    const girl = s.gender === 'girl', broad = s.build === 'broad', child = s.age === 'child';
    const side = dir === 'left';
    const skirt = s.bottom === 'skirt';
    const long = s.bottom === 'long' || s.top === 'robe' || s.top === 'dress';
    const coatTail = s.top === 'coat' && !skirt && !long;
    const endY = long ? L.foot - 2 : skirt ? L.hip + 3 : coatTail ? L.hip + 4 : L.hip;

    for (let y = L.torso; y <= endY; y++) {
      let hw = side ? 4 : broad ? 6 : 5;
      if (!side && girl && y >= L.waist - 1 && y <= L.waist) hw -= 1;
      if (child && !side) hw = 4;
      const inSkirt = y > L.hip - 1 && (skirt || long);
      const inTail = coatTail && y > L.hip;
      if (inSkirt) hw += Math.min(3, Math.floor((y - L.hip + 2) * (long ? 0.56 : 0.85)));
      if (inTail) hw += Math.min(2, y - L.hip);

      const useTop = y < L.hip || inTail || ((s.top === 'robe' || s.top === 'dress') && inSkirt);
      const K = inSkirt ? (s.top === 'robe' || s.top === 'dress' ? C.T : C.B) : useTop ? C.T : C.B;
      const x0 = side ? CX - 3 : CX - hw;
      const x1 = side ? CX - 3 + hw * 2 - 2 : CX + hw - 1;

      for (let x = x0; x <= x1; x++) {
        // 코트 옷자락 중앙 트임
        if (inTail && dir !== 'left' && y >= L.hip + 2 && (x === CX - 1 || x === CX)) continue;
        let c = K[2];
        if (side) {
          c = x === x0 ? K[3] : x === x0 + 1 ? K[3] : x >= x1 - 1 ? K[1] : K[2];
          if (y === L.waist && x > x0 && x < x1) c = K[1];
        } else if (dir === 'up') {
          c = x === x0 ? K[2] : x === x0 + 1 ? K[3] : x === x1 ? K[0] : x === x1 - 1 ? K[1] : K[2];
          if (y === L.waist && !inSkirt) c = K[1];
        } else {
          c = x === x0 ? K[1] : x === x0 + 1 ? K[3] : x === x1 ? K[0] : x === x1 - 1 ? K[1] : K[2];
          if (y === L.torso && x > x0 + 1 && x < x1 - 1) c = K[3];
          // 가슴/옆구리 자연스러운 옷 주름 음영
          if (!inSkirt && y === L.waist - 1 && (x === x0 + 2 || x === x1 - 2)) c = K[1];
        }
        // 치마 · 로브 · 코트 자락 주름과 밑단
        if (inSkirt) {
          if (y === endY) c = K[0];
          else if (y === endY - 1) c = C.TR[x < CX ? 3 : 2];
          else if ((x - x0) % 3 === 2 && y > L.hip) c = K[1];
          else if ((x - x0) % 3 === 0 && y > L.hip + 1) c = K[3];
          if (s.top === 'dress' && y === L.hip + 1 && (x === x0 + 1 || x === x1 - 1)) c = K[3];
        }
        if (inTail) {
          if (y === endY) c = K[0];
          else if (y === endY - 1 && (x === x0 || x === x1)) c = C.TR[1];
          else if (x === x0 || x === x1) c = K[1];
          else if ((x === CX - 2 || x === CX + 1) && y >= L.hip + 2) c = K[0];
        }
        b.px(x, y, c);
      }
    }

    // 복장별 정밀 디테일
    const TR = C.TR;
    if (dir === 'down') {
      if (s.top === 'tunic') {
        // 크로스 끈 칼라 + 가슴 트임 + 세로 주름 음영
        b.px(CX - 3, L.torso, TR[2]); b.px(CX - 2, L.torso, TR[3]); b.px(CX - 1, L.torso, TR[4]);
        b.px(CX, L.torso, TR[3]); b.px(CX + 1, L.torso, TR[2]); b.px(CX + 2, L.torso, TR[1]);
        b.px(CX - 1, L.torso + 1, C.SK[2]); b.px(CX, L.torso + 1, C.SK[1]);
        b.px(CX - 2, L.torso + 1, TR[3]); b.px(CX + 1, L.torso + 1, TR[2]);
        b.px(CX - 1, L.torso + 2, TR[3]); b.px(CX, L.torso + 2, TR[1]);
        b.px(CX - 1, L.torso + 3, C.T[1]); b.px(CX, L.torso + 3, TR[2]);
        // 밑단 스티치
        b.px(CX - 3, L.hip, TR[2]); b.px(CX - 2, L.hip, C.T[1]);
        b.px(CX + 1, L.hip, C.T[1]); b.px(CX + 2, L.hip, TR[1]);
      } else if (s.top === 'robe') {
        // 넓은 숄 칼라 + 금실 중앙 스톨(마름모 자수)
        b.px(CX - 3, L.torso, TR[4]); b.px(CX - 2, L.torso, TR[3]);
        b.px(CX + 1, L.torso, TR[2]); b.px(CX + 2, L.torso, TR[1]);
        b.px(CX - 1, L.torso, C.SK[2]); b.px(CX, L.torso, C.SK[1]);
        for (let y = L.torso + 1; y <= endY - 1; y++) {
          const em = (y - L.torso) % 3 === 1;
          b.px(CX - 1, y, em ? TR[4] : TR[2]);
          b.px(CX, y, em ? TR[3] : TR[1]);
        }
        // 허리 장식 띠
        for (let x = CX - 4; x <= CX + 3; x++) b.px(x, L.waist, x < CX ? TR[3] : TR[1]);
        b.px(CX - 1, L.waist, TR[4]); b.px(CX, L.waist, s.gem || TR[4]);
      } else if (s.top === 'coat') {
        // 흰 셔츠 칼라 + 구조화된 라펠 + 더블 단추
        b.px(CX - 1, L.torso, '#faf6ee'); b.px(CX, L.torso, '#f0e8dc');
        b.px(CX - 1, L.torso + 1, '#f0e8dc'); b.px(CX, L.torso + 1, '#dfd5c6');
        b.px(CX - 1, L.torso + 2, '#d8ceb8');
        // 왼쪽/오른쪽 라펠 하이라이트와 접힘 그림자
        b.px(CX - 3, L.torso, C.T[3]); b.px(CX - 2, L.torso, TR[3]);
        b.px(CX - 2, L.torso + 1, TR[3]); b.px(CX - 2, L.torso + 2, TR[2]);
        b.px(CX + 2, L.torso, C.T[1]); b.px(CX + 1, L.torso, TR[2]);
        b.px(CX + 1, L.torso + 1, TR[2]); b.px(CX + 1, L.torso + 2, TR[1]);
        // 중앙 여밈 음영선
        for (let y = L.torso + 3; y <= L.hip + 1; y++) b.px(CX - 1, y, C.T[0]);
        // 금속 단추 두 줄(반사광)
        b.px(CX, L.torso + 3, TR[4]); b.px(CX, L.torso + 5, TR[3]);
        b.px(CX - 2, L.torso + 4, TR[3]); b.px(CX + 1, L.torso + 4, TR[2]);
      } else if (s.top === 'vest') {
        // 흰 셔츠 칼라 + 앞단추 + 조끼 포켓 웰트
        for (let y = L.torso; y <= L.hip - 1; y++) {
          b.px(CX - 1, y, y < L.torso + 2 ? '#faf6ee' : '#ede4d4');
          b.px(CX, y, y < L.torso + 2 ? '#ede4d4' : '#d6cab4');
        }
        b.px(CX - 2, L.torso, TR[4]); b.px(CX + 1, L.torso, TR[2]);
        b.px(CX - 2, L.torso + 2, TR[3]); b.px(CX - 2, L.torso + 4, TR[3]);
        b.px(CX + 1, L.torso + 2, TR[2]); b.px(CX + 1, L.torso + 4, TR[1]);
        // 앞주머니
        b.px(CX - 4, L.waist, C.T[0]); b.px(CX - 3, L.waist, C.T[1]);
        b.px(CX + 2, L.waist, C.T[1]); b.px(CX + 3, L.waist, C.T[0]);
      } else if (s.top === 'armor') {
        // 고젯 목 보호판 + 입체 견갑 + 흉갑 대각선 금속 광택 + 태셋
        for (let x = CX - 6; x <= CX + 5; x++) {
          b.px(x, L.torso + 1, x < CX ? TR[3] : TR[1]);
          b.px(x, L.torso + 4, x < CX - 1 ? C.T[3] : x < CX + 1 ? C.T[2] : C.T[1]);
          b.px(x, L.torso + 5, x < CX ? TR[2] : TR[0]);
        }
        // 견갑 금속 스페큘러 반사
        b.px(CX - 6, L.torso, C.T[4]); b.px(CX - 5, L.torso, C.T[4]); b.px(CX - 4, L.torso, C.T[3]);
        b.px(CX + 3, L.torso, C.T[3]); b.px(CX + 4, L.torso, C.T[2]); b.px(CX + 5, L.torso, C.T[1]);
        // 흉갑 대각선 하이라이트 & 중앙 문장
        b.px(CX - 3, L.torso + 2, C.T[4]); b.px(CX - 2, L.torso + 2, C.T[3]);
        b.px(CX - 1, L.torso + 2, TR[4]); b.px(CX, L.torso + 2, TR[3]);
        b.px(CX - 2, L.torso + 3, C.T[4]); b.px(CX - 1, L.torso + 3, C.T[3]);
        b.px(CX, L.torso + 3, C.T[2]); b.px(CX + 1, L.torso + 3, C.T[1]);
        b.px(CX - 1, L.torso + 4, TR[3]); b.px(CX, L.torso + 4, TR[1]);
        // 허리 갑판(태셋) + 리벳
        b.px(CX - 4, L.hip, C.T[3]); b.px(CX - 3, L.hip, TR[3]); b.px(CX - 2, L.hip, C.T[1]);
        b.px(CX + 1, L.hip, C.T[1]); b.px(CX + 2, L.hip, TR[2]); b.px(CX + 3, L.hip, C.T[0]);
      } else if (s.top === 'dress') {
        // 레이스 칼라 + 리본/보석 브로치 + 허리 새시
        b.px(CX - 3, L.torso, TR[3]); b.px(CX - 2, L.torso, TR[4]); b.px(CX - 1, L.torso, TR[4]);
        b.px(CX, L.torso, TR[3]); b.px(CX + 1, L.torso, TR[3]); b.px(CX + 2, L.torso, TR[2]);
        const rb = s.ribbon || TR[3];
        b.px(CX - 2, L.torso + 1, rb); b.px(CX - 1, L.torso + 1, s.gem || '#fff4c8'); b.px(CX, L.torso + 1, rb);
        b.px(CX - 1, L.torso + 2, U.shade(rb, 0.78));
        // 코르셋/허리 새시 하이라이트
        b.px(CX - 3, L.waist, TR[2]); b.px(CX - 2, L.waist, TR[3]); b.px(CX - 1, L.waist, TR[4]);
        b.px(CX, L.waist, TR[3]); b.px(CX + 1, L.waist, TR[2]); b.px(CX + 2, L.waist, TR[1]);
        b.px(CX - 1, L.waist + 1, rb); b.px(CX, L.waist + 1, U.shade(rb, 0.75));
      }
    } else if (dir === 'left') {
      if (s.top === 'tunic' || s.top === 'dress') {
        b.px(CX - 3, L.torso, TR[4]); b.px(CX - 2, L.torso, TR[2]);
        if (s.top === 'dress') b.px(CX - 3, L.waist, TR[3]);
      }
      if (s.top === 'coat') {
        b.px(CX - 3, L.torso, '#f4eee4'); b.px(CX - 2, L.torso + 1, TR[3]);
        b.px(CX - 3, L.torso + 3, TR[4]); b.px(CX - 3, L.torso + 5, TR[3]);
      }
      if (s.top === 'vest') {
        b.px(CX - 3, L.torso, '#f4eee4'); b.px(CX - 3, L.torso + 2, TR[3]);
      }
      if (s.top === 'robe') {
        for (let y = L.torso; y <= endY - 1; y += 2) b.px(CX - 3, y, y % 4 === 0 ? TR[4] : TR[2]);
        b.px(CX - 3, L.waist, TR[4]); b.px(CX - 2, L.waist, TR[2]);
      }
      if (s.top === 'armor') {
        for (let x = CX - 3; x <= CX + 3; x++) b.px(x, L.torso + 1, x < CX ? TR[3] : TR[1]);
        b.px(CX - 2, L.torso, C.T[4]); b.px(CX - 1, L.torso, C.T[3]);
        b.px(CX - 3, L.torso + 2, C.T[4]); b.px(CX - 2, L.torso + 3, C.T[4]);
        b.px(CX - 3, L.torso + 4, TR[3]);
      }
    } else if (dir === 'up') {
      if (s.top === 'armor') {
        for (let x = CX - 5; x <= CX + 4; x++) b.px(x, L.torso + 1, x < CX ? TR[3] : TR[1]);
        b.px(CX - 1, L.torso + 2, C.T[4]); b.px(CX, L.torso + 2, TR[2]);
        b.px(CX - 1, L.torso + 3, TR[2]); b.px(CX, L.torso + 3, TR[1]);
      }
      if (s.top === 'robe') {
        for (let y = L.torso; y <= endY - 1; y++) b.px(CX - 1, y, (y % 3 === 0) ? TR[3] : TR[1]);
        b.px(CX - 2, L.waist, TR[2]); b.px(CX + 1, L.waist, TR[1]);
      }
      if (s.top === 'dress') {
        const rb = s.ribbon || TR[3];
        b.px(CX - 2, L.waist, rb); b.px(CX - 1, L.waist, U.mix(rb, '#fff8ee', 0.35)); b.px(CX, L.waist, rb); b.px(CX + 1, L.waist, U.shade(rb, 0.72));
        b.px(CX - 1, L.waist + 1, rb); b.px(CX, L.waist + 1, U.shade(rb, 0.72));
      }
      if (s.top === 'coat') {
        b.px(CX - 3, L.torso, TR[2]); b.px(CX + 2, L.torso, TR[1]);
      }
    }

    // 허리 벨트 + 금속 버클 반사광 + 측면 파우치
    if (s.belt && s.top !== 'robe' && s.top !== 'dress') {
      const BL = tones(s.belt);
      const bx0 = side ? CX - 3 : CX - (broad ? 6 : 5);
      const bx1 = side ? CX + 3 : CX + (broad ? 6 : 5) - 1;
      for (let x = bx0; x <= bx1; x++) {
        b.px(x, L.hip - 1, x === bx0 ? BL[3] : x === bx1 ? BL[0] : BL[1]);
      }
      if (dir === 'down') {
        b.px(CX - 1, L.hip - 1, '#fff0b0'); b.px(CX, L.hip - 1, '#d4a448');
        if (s.top === 'tunic' || s.top === 'vest') {
          b.px(bx1 - 1, L.hip, BL[2]); b.px(bx1, L.hip, BL[1]);
          b.px(bx1 - 1, L.hip + 1, BL[0]);
        }
      } else if (dir === 'left') {
        b.px(CX - 3, L.hip - 1, '#fff0b0'); b.px(CX - 2, L.hip - 1, '#d4a448');
      } else if (dir === 'up') {
        b.px(CX - 1, L.hip - 1, BL[2]); b.px(CX, L.hip - 1, BL[0]);
      }
    }

    // 망토 전면 보석 걸쇠(앞모습)
    if (s.cape && dir === 'down') {
      const CP = tones(s.cape);
      b.px(CX - 4, L.torso, TR[3]); b.px(CX - 3, L.torso, s.gem || TR[4]);
      b.px(CX + 2, L.torso, s.gem || TR[3]); b.px(CX + 3, L.torso, TR[2]);
      b.px(CX - 5, L.torso + 1, CP[2]); b.px(CX + 4, L.torso + 1, CP[1]);
    }
    void pose;
  }

  /** 옆모습의 뒤쪽 팔 */
  function backArm(b, s, L, C, sw) {
    const long = s.sleeve === 'long' || s.top === 'robe' || s.top === 'coat' || s.top === 'armor';
    const handTop = L.torso + 5;
    for (let y = L.torso + 1; y <= L.torso + 7; y++) {
      const hand = y >= handTop + 1;
      const cuff = long && y === handTop;
      const K = hand ? C.SK : cuff ? C.TR : (long || y < L.torso + 3 ? C.T : C.SK);
      const xo = Math.round(sw * (y - L.torso) / 6);
      b.px(CX + xo, y, K[1]); b.px(CX + 1 + xo, y, K[0]);
    }
  }

  /* ───────── 팔 · 소매 커프스 · 스윙 ───────── */
  function arms(b, s, dir, L, C, pose) {
    const long = s.sleeve === 'long' || s.top === 'robe' || s.top === 'coat' || s.top === 'armor';
    const isArmor = s.top === 'armor';
    const sl = (y) => (long || y < L.torso + 3 ? C.T : C.SK);
    const handTop = L.torso + 5;
    const drawArm = (x, sw, front) => {
      if (sw === 'up') {
        for (let y = L.torso - 5; y <= L.torso + 1; y++) {
          const hand = y < L.torso - 3;
          const cuff = long && y === L.torso - 3;
          const K = hand ? C.SK : cuff ? C.TR : sl(L.torso);
          b.px(x, y, K[front ? 3 : 2]); b.px(x + 1, y, K[front ? 1 : 0]);
        }
        return;
      }
      if (sw === 'fwd') {
        if (dir === 'down') {
          for (let y = L.torso + 1; y <= L.torso + 8; y++) {
            const hand = y > L.torso + 6;
            const cuff = long && y === L.torso + 6;
            const K = hand ? C.SK : cuff ? C.TR : sl(y);
            b.px(x, y, K[cuff ? 4 : y === L.torso + 7 ? 3 : 2]); b.px(x + 1, y, K[1]);
          }
          return;
        }
        if (dir === 'left') {
          for (let xx = 3; xx <= CX - 1; xx++) {
            const hand = xx < 5;
            const cuff = long && xx === 5;
            const K = hand ? C.SK : cuff ? C.TR : sl(L.torso);
            b.px(xx, L.torso + 3, K[cuff ? 4 : 3]); b.px(xx, L.torso + 4, K[1]);
          }
          return;
        }
        for (let y = L.torso; y <= L.torso + 4; y++) { b.px(x, y, sl(y)[1]); b.px(x + 1, y, sl(y)[0]); }
        return;
      }
      const w = Math.round(sw || 0);
      for (let y = L.torso + 1; y <= L.torso + 7; y++) {
        const hand = y >= handTop + 1;
        const cuff = long && y === handTop;
        const K = hand ? C.SK : cuff ? C.TR : sl(y);
        let xo = 0, yo = 0;
        if (dir === 'left') xo = Math.round(w * (y - L.torso) / 7);
        else yo = w > 0 ? -Math.min(2, w) : w < 0 ? (y >= L.torso + 6 ? 1 : 0) : 0;
        let colL = K[front ? 2 : 1];
        if (front && isArmor && y === L.torso + 2) colL = K[4];
        else if (front && cuff) colL = K[3];
        else if (front && y === L.torso + 3 && !long) colL = K[1]; // 팔꿈치 접힘
        b.px(x + xo, y + yo, colL);
        b.px(x + 1 + xo, y + yo, K[front ? 1 : 0]);
      }
    };
    const broad = s.build === 'broad', child = s.age === 'child';
    const hw = child ? 4 : broad ? 6 : 5;
    if (dir === 'down') { drawArm(CX - hw - 2, pose.armL, true); drawArm(CX + hw, pose.armR, true); }
    else if (dir === 'up') { drawArm(CX - hw - 2, pose.armR, false); drawArm(CX + hw, pose.armL, false); }
    else { drawArm(CX - 1, pose.armL, true); }
  }

  /* ───────── 머리 · 얼굴 (12px 높이, 입체 턱선/목 그림자 · 측면 코/귀) ───────── */
  function headFace(b, s, dir, L, C, pose) {
    const t = L.head;
    const SK = C.SK;
    const rows = dir === 'left'
      ? [[5, 7, 16], [6, 6, 16], [7, 5, 16], [8, 5, 16], [9, 5, 16], [10, 5, 16], [11, 5, 15], [12, 6, 15], [13, 7, 14]]
      : [[5, 8, 17], [6, 7, 18], [7, 6, 19], [8, 6, 19], [9, 6, 19], [10, 6, 19], [11, 6, 19], [12, 7, 18], [13, 9, 16]];
    for (const [ry, x0, x1] of rows) {
      const y = t + ry;
      for (let x = x0; x <= x1; x++) {
        let c = SK[2];
        if (dir === 'down') {
          if (x === x0 && ry > 6) c = SK[1];
          else if (x === x1 && ry > 5) c = SK[1];
          else if (ry === 13) c = (x >= CX - 1 && x <= CX) ? SK[2] : SK[1];
          else if (ry === 12 && (x <= x0 + 1 || x >= x1 - 1)) c = SK[1];
          else if (x >= x0 + 1 && x <= x0 + 3 && ry >= 8 && ry <= 10) c = SK[3]; // 좌측 볼 빛
          else if (x === x1 - 1 && ry >= 9 && ry <= 11) c = SK[1]; // 우측 턱 음영
        } else if (dir === 'left') {
          if (x >= x1 - 1) c = SK[1];
          else if (ry === 13 && x >= x1 - 3) c = SK[1];
          else if (x <= x0 + 2 && ry >= 9 && ry <= 11) c = SK[3];
        } else {
          c = x <= x0 + 1 ? SK[2] : SK[1];
        }
        b.px(x, y, c);
      }
    }
    // 목 + 턱 아래 드리운 그림자
    if (dir !== 'up') {
      b.px(CX - 2, t + 14, SK[1]); b.px(CX - 1, t + 14, SK[0]);
      b.px(CX, t + 14, SK[0]); b.px(CX + 1, t + 14, SK[1]);
    } else {
      b.px(CX - 1, t + 14, SK[0]); b.px(CX, t + 14, SK[0]);
    }

    // 귀 (엘프/인간)
    if (s.ears === 'elf') {
      if (dir === 'down') {
        b.px(5, t + 9, SK[2]); b.px(4, t + 8, SK[2]); b.px(3, t + 7, SK[3]); b.px(4, t + 7, SK[1]);
        b.px(20, t + 9, SK[1]); b.px(21, t + 8, SK[2]); b.px(22, t + 7, SK[3]); b.px(21, t + 7, SK[1]);
      } else if (dir === 'left') {
        b.px(16, t + 9, SK[2]); b.px(17, t + 8, SK[2]); b.px(18, t + 7, SK[3]); b.px(17, t + 9, SK[1]);
      }
    } else if (dir === 'down') {
      b.px(5, t + 9, SK[3]); b.px(5, t + 10, SK[1]);
      b.px(20, t + 9, SK[2]); b.px(20, t + 10, SK[0]);
    } else if (dir === 'left') {
      b.px(15, t + 9, SK[1]); b.px(16, t + 9, SK[3]);
      b.px(15, t + 10, SK[1]); b.px(16, t + 10, SK[2]);
    }

    if (dir !== 'up') face(b, s, dir, t, C, pose);
    hairFront(b, s, dir, t, C, pose);
    if (s.ears === 'cat' || s.ears === 'fox') animalEars(b, s, dir, t, C);
    if (s.hat) hat(b, s, dir, t, C);
  }

  /* ───────── 표정 · 2px 홍채 · 1px 캐치라이트 · 눈썹/속눈썹 · 측면 코/턱 ───────── */
  function face(b, s, dir, t, C, pose) {
    const girl = s.gender === 'girl';
    const E = C.E, SK = C.SK;
    const ey = t + 8;
    const big = girl || s.eyeBig || s.age === 'child';
    const lash = U.mix(OUT, C.H[0], 0.24);
    const browCol = U.mix(C.H[0], OUT, 0.16);

    const eye = (x, outer) => {
      if (pose.blink || pose.eyes === 'closed' || s.blind) {
        b.px(x, ey + 2, lash); b.px(x + 1, ey + 2, lash); b.px(x + 2, ey + 2, lash);
        if (girl) b.px(x + (outer < 0 ? -1 : 3), ey + 1, lash);
        return;
      }
      if (pose.eyes === 'happy') {
        b.px(x, ey + 2, lash); b.px(x + 1, ey + 1, lash); b.px(x + 2, ey + 2, lash);
        return;
      }
      // 윗눈꺼풀 · 속눈썹
      b.px(x, ey, lash); b.px(x + 1, ey, lash); b.px(x + 2, ey, lash);
      if (girl) {
        b.px(x + (outer < 0 ? -1 : 3), ey, lash);
        if (s.eyeShape === 'sharp' || s.eyeShape === 'cat') b.px(x + (outer < 0 ? -1 : 3), ey - 1, lash);
      }
      if (s.eyeShape === 'sharp' || s.eyeShape === 'cat') b.px(x + (outer < 0 ? 0 : 2), ey - 1, lash);
      if (s.eyeShape === 'cat') b.px(x + (outer < 0 ? -1 : 3), ey - 1, lash);
      if (s.eyeShape === 'droopy') {
        b.px(x + (outer < 0 ? 0 : 2), ey, null);
        b.px(x + (outer < 0 ? -1 : 3), ey + 1, lash);
      }
      // 2px 깊이감 있는 홍채 + 흰자 모서리
      const hgt = (big ? 3 : 2) - (s.eyeShape === 'narrow' && big ? 1 : 0);
      const innerX = outer < 0 ? x + 2 : x;
      const outerX = outer < 0 ? x : x + 2;
      for (let k = 1; k <= hgt; k++) {
        // 바깥쪽 흰자 살짝 + 2px 깊이감 있는 홍채
        b.px(outerX, ey + k, k === 1 ? '#f4f4fc' : E[0]);
        b.px(x + 1, ey + k, k === 1 ? E[0] : k === hgt ? E[3] : E[2]);
        b.px(innerX, ey + k, k === 1 ? E[0] : k === hgt ? E[4] : E[1]);
      }
        // 동공 핵심 + 1px 또렷한 캐치라이트 (순백 눈부심 완화)
      b.px(x + 1, ey + Math.min(2, hgt), U.mix(E[0], OUT, 0.52));
      b.px(outerX, ey + 1, '#f4f7fb');
      if (big && hgt >= 3) {
        b.px(x + 1, ey + 3, E[4]);
        b.px(innerX, ey + 3, '#e6f0f8');
      } else {
        b.px(innerX, ey + hgt, E[3]);
      }
      if (s.eyeShape === 'sleepy') {
        b.px(x, ey + 1, lash); b.px(x + 1, ey + 1, lash); b.px(x + 2, ey + 1, lash);
      }
    };

    if (dir === 'down') {
      eye(8, -1); eye(15, 1);
      // 모든 표정에서 또렷한 눈썹
      if (pose.brow === 'angry') {
        b.px(8, ey - 2, browCol); b.px(9, ey - 1, browCol);
        b.px(17, ey - 2, browCol); b.px(16, ey - 1, browCol);
      } else if (pose.brow === 'sad') {
        b.px(9, ey - 2, browCol); b.px(8, ey - 1, browCol);
        b.px(16, ey - 2, browCol); b.px(17, ey - 1, browCol);
      } else {
        b.px(8, ey - 1, browCol, 0.85); b.px(9, ey - 1, browCol, 0.72);
        b.px(16, ey - 1, browCol, 0.72); b.px(17, ey - 1, browCol, 0.85);
      }
      // 입체 콧대 하이라이트 + 미세 그림자
      b.px(CX - 1, t + 11, SK[3], 0.65);
      b.px(CX, t + 11, SK[1]);
      // 입
      const my = t + 12;
      if (pose.mouth === 'open') {
        b.px(CX - 1, my, '#782032'); b.px(CX, my, '#782032');
        b.px(CX - 1, my + 1, '#e86074'); b.px(CX, my + 1, '#e86074');
      } else if (pose.mouth === 'smile') {
        b.px(CX - 2, my, '#a84a5a'); b.px(CX - 1, my + 1, '#b85062');
        b.px(CX, my + 1, '#b85062'); b.px(CX + 1, my, '#a84a5a');
      } else if (pose.mouth === 'frown') {
        b.px(CX - 1, my, '#8a3a4a'); b.px(CX, my, '#8a3a4a'); b.px(CX - 2, my + 1, '#8a3a4a');
      } else {
        b.px(CX - 1, my, U.shade(s.skinC, 0.56)); b.px(CX, my, U.shade(s.skinC, 0.72));
      }
      // 볼터치
      if (girl || s.age === 'child' || pose.blush || s.blush) {
        b.px(7, t + 11, '#ff86a0', 0.58); b.px(8, t + 11, '#ff86a0', 0.36);
        b.px(18, t + 11, '#ff86a0', 0.58); b.px(17, t + 11, '#ff86a0', 0.36);
      }
      if (s.glasses) {
        for (const gx of [7, 14]) {
          b.px(gx, ey - 1, '#d8e6f4'); b.px(gx + 4, ey - 1, '#d8e6f4');
          b.px(gx, ey + 3, '#d8e6f4'); b.px(gx + 4, ey + 3, '#d8e6f4');
          // 안경 렌즈 반사광
          b.px(gx + 1, ey, '#ffffff', 0.72);
        }
        b.px(12, ey, '#d8e6f4'); b.px(13, ey, '#e8f4ff');
      }
      if (s.freckles) { b.px(7, t + 11, U.shade(s.skinC, 0.72)); b.px(18, t + 11, U.shade(s.skinC, 0.72)); }
      if (s.scar) { b.px(16, t + 10, '#c85a5a'); b.px(17, t + 11, '#c85a5a'); b.px(15, t + 9, '#c85a5a'); }
      if (s.beard) {
        const BD = tones(s.beard);
        for (const [ry, x0, x1] of [[11, 7, 7], [11, 18, 18], [12, 8, 17], [13, 9, 16], [14, 11, 14]]) {
          for (let x = x0; x <= x1; x++) b.px(x, t + ry, ry === 14 || x === x1 ? BD[1] : x === x0 ? BD[3] : BD[2]);
        }
      }
      if (s.mask) {
        const mc = typeof s.mask === 'string' ? s.mask : (s.hatC || '#3a3040');
        for (let x = 7; x <= 18; x++) for (let y = t + 11; y <= t + 13; y++) {
          b.px(x, y, y === t + 11 ? U.mix(mc, '#ffffff', 0.18) : y === t + 13 ? U.shade(mc, 0.72) : mc);
        }
      }
      if (s.tear || pose.tear) { b.px(8, ey + 4, '#8ad8ff'); b.px(8, ey + 5, '#c8f0ff'); }
    } else {
      // 옆모습: 또렷한 코끝/턱 실루엣 · 눈썹 · 귀
      eye(7, -1);
      b.px(7, ey - 1, browCol, 0.85); b.px(8, ey - 1, browCol, 0.7);
      // 콧대 + 턱선 윤곽
      b.px(4, t + 10, SK[3]); b.px(4, t + 11, SK[1]);
      b.px(5, t + 13, SK[1]); // 턱 아래 입체 음영
      if (pose.mouth === 'open') { b.px(5, t + 12, '#782032'); b.px(6, t + 12, '#e86074'); }
      else b.px(5, t + 12, U.shade(s.skinC, 0.56));
      if (girl || s.blush) b.px(10, t + 11, '#ff86a0', 0.52);
      if (s.glasses) {
        b.px(6, ey - 1, '#d8e6f4'); b.px(10, ey - 1, '#d8e6f4');
        b.px(6, ey + 3, '#d8e6f4'); b.px(11, ey + 1, '#d8e6f4');
        b.px(7, ey, '#ffffff', 0.72);
      }
      if (s.mask) {
        const mc = typeof s.mask === 'string' ? s.mask : (s.hatC || '#3a3040');
        for (let x = 4; x <= 13; x++) for (let y = t + 11; y <= t + 13; y++) b.px(x, y, y === t + 11 ? U.mix(mc, '#ffffff', 0.16) : mc);
      }
      if (s.beard) {
        const BD = tones(s.beard);
        for (const [ry, x0, x1] of [[11, 13, 14], [12, 6, 14], [13, 7, 13], [14, 8, 12]]) {
          for (let x = x0; x <= x1; x++) b.px(x, t + ry, ry === 14 ? BD[1] : BD[2]);
        }
      }
    }
  }

  /* ───────── 머리카락 (뒷머리 볼륨 · 2단 엔젤링 · 전 스타일 · 2차 흔들림) ───────── */
  function hairFront(b, s, dir, t, C, pose) {
    const H = C.H, st = s.hair;
    if (st === 'bald') {
      const SK = C.SK;
      const skull = dir === 'up'
        ? [[0, 9, 16], [1, 7, 18], [2, 6, 19], [3, 5, 20], [4, 5, 20], [5, 5, 20], [6, 5, 20], [7, 5, 20], [8, 5, 20], [9, 5, 20], [10, 6, 19], [11, 6, 19], [12, 7, 18], [13, 8, 17]]
        : dir === 'left'
          ? [[1, 8, 16], [2, 6, 18], [3, 5, 19], [4, 5, 19], [5, 5, 19], [6, 6, 19]]
          : [[1, 8, 17], [2, 6, 19], [3, 5, 20], [4, 5, 20], [5, 5, 20], [6, 5, 20]];
      for (const [ry, x0, x1] of skull) for (let x = x0; x <= x1; x++) {
        if (ry >= 5 && dir !== 'up' && b.get(x, t + ry)) continue;
        let c = x >= x1 - 1 ? SK[1] : SK[2];
        if (ry <= 2 && x > x0 && x < x0 + 4 && dir !== 'up') c = SK[3];
        if (ry === 2 && x === x0 + 2 && dir !== 'up') c = SK[4];
        b.px(x, t + ry, c);
      }
      if (dir === 'down') for (let y = t + 5; y <= t + 9; y++) { b.px(5, y, H[1]); b.px(6, y, H[2]); b.px(19, y, H[1]); b.px(20, y, H[0]); }
      else if (dir === 'left') for (let y = t + 4; y <= t + 10; y++) for (let x = 15; x <= 19; x++) { if (y === t + 4 && x < 17) continue; b.px(x, y, x === 19 ? H[0] : x === 15 ? H[1] : H[2]); }
      else for (let y = t + 7; y <= t + 13; y++) for (let x = 5; x <= 20; x++) {
        const sp = skull.find((r) => r[0] === y - t);
        if (!sp || x < sp[1] || x > sp[2]) continue;
        b.px(x, y, x <= sp[1] + 1 ? H[3] : x >= sp[2] - 1 ? H[0] : (x % 3 === 0 ? H[1] : H[2]));
      }
      return;
    }

    const cap = dir === 'up'
      ? [[0, 9, 16], [1, 7, 18], [2, 6, 19], [3, 5, 20], [4, 5, 20], [5, 5, 20], [6, 5, 20], [7, 5, 20], [8, 5, 20], [9, 5, 20], [10, 6, 19], [11, 6, 19], [12, 7, 18], [13, 8, 17]]
      : dir === 'left'
        ? [[0, 9, 15], [1, 7, 17], [2, 6, 18], [3, 5, 19], [4, 5, 19], [5, 5, 19], [6, 6, 19], [7, 12, 19], [8, 13, 19], [9, 13, 19], [10, 13, 18], [11, 14, 18]]
        : [[0, 9, 16], [1, 7, 18], [2, 6, 19], [3, 5, 20], [4, 5, 20], [5, 5, 20], [6, 5, 20]];

    for (const [ry, x0, x1] of cap) {
      const y = t + ry;
      for (let x = x0; x <= x1; x++) {
        let c = H[2];
        if (dir === 'up') {
          c = H[2];
          if (x <= x0 + 1) c = H[3];
          else if (x >= x1 - 1) c = H[1];
          if (x === x1) c = H[0];
          // 깔끔한 면 중심 엔젤링 광택(뒷모습)
          if (ry === 1 && x > x0 + 1 && x < x1 - 2) c = H[3];
          if (ry === 2 && x >= 8 && x <= 16) c = H[4];
          if (ry === 3 && x >= 11 && x <= 16) c = H[3];
          if (ry >= 12) c = H[1];
        } else {
          if (x >= x1 - 1) c = H[1];
          if (x === x0) c = H[3];
          // 깔끔한 면 중심 엔젤링 광택(앞/옆모습)
          if (ry === 1 && x > x0 + 1 && x < x0 + 7) c = H[3];
          if (ry === 2 && x > x0 + 2 && x < x1 - 3) c = H[4];
          if (ry === 3 && x > x1 - 7 && x < x1 - 3) c = H[3];
        }
        if (st === 'buzz' && dir !== 'up') c = ry <= 2 ? H[3] : ry >= 5 ? H[1] : H[2];
        b.px(x, y, c);
      }
    }

    if (dir === 'up') {
      if (st === 'pony' || st === 'twin' || st === 'bun' || st === 'braid') backHairTop(b, s, t, C);
      return;
    }

    const bang = (x, len) => {
      for (let k = 0; k < len; k++) {
        const c = k === len - 1 ? H[1] : (k === 0 && len >= 2) ? H[3] : H[2];
        b.px(x, t + 6 + k, c);
      }
    };
    const x0 = dir === 'left' ? 5 : 6, x1 = dir === 'left' ? 12 : 19;
    for (let x = x0; x <= x1; x++) {
      const i = x - x0;
      let len = 1;
      switch (st) {
        case 'spiky': case 'messy': len = [2, 1, 2, 3, 1, 2, 3, 1, 2, 2, 1, 2, 3, 1][i % 14]; break;
        case 'short': case 'neat': len = [2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2][i % 14]; break;
        case 'side': len = Math.max(1, 3 - Math.floor(i / 3)); break;
        case 'parted': len = dir === 'left' ? [2, 2, 2, 1, 1, 1, 0, 1][i % 8] : [3, 3, 2, 2, 2, 1, 0, 0, 1, 2, 2, 2, 3, 3][i % 14]; break;
        case 'curly': len = [2, 3, 2, 3, 1, 3, 2, 3, 2, 3, 1, 3, 2, 3][i % 14]; break;
        case 'shaggy': len = [3, 2, 3, 2, 3, 1, 3, 2, 3, 1, 3, 2, 3, 3][i % 14]; break;
        case 'swept': len = dir === 'left' ? [1, 2, 2, 3, 3, 3, 2, 2][i % 8] : [1, 1, 2, 2, 3, 3, 3, 4, 4, 3, 3, 2, 2, 1][i % 14]; break;
        case 'long': case 'wavy': case 'pony': case 'braid': len = i < 4 ? 2 : i < 7 ? 1 : i < 11 ? 2 : 1; break;
        case 'hime': len = 3; break;
        case 'bob': case 'twin': case 'bun': len = i % 3 === 1 ? 1 : 2; break;
        case 'slick': case 'buzz': len = 0; break;
        default: len = 1;
      }
      if (dir === 'left' && i < 1) len = Math.max(len, 1);
      if (len) bang(x, len);
    }

    if (st !== 'buzz' && st !== 'slick') {
      b.px(dir === 'left' ? 8 : 11, t + 5, H[1]);
      b.px(dir === 'left' ? 9 : 15, t + 5, H[1]);
    }
    if (st === 'spiky') {
      const pts = dir === 'left'
        ? [[7, -1], [10, -2], [13, -2], [16, -1], [19, 1], [20, 3]]
        : [[8, -1], [11, -2], [14, -2], [17, -1], [4, 3], [21, 3]];
      for (const [x, y] of pts) {
        b.px(x, t + y, y < 0 ? H[3] : H[2]);
        b.px(x, t + y + 1, H[2]);
        if (y < 0) b.px(x + 1, t + y + 1, H[1]);
      }
    }
    if (st === 'messy') {
      const pts = dir === 'left' ? [[10, -1], [15, 0], [19, 2]] : [[10, -1], [15, -1], [4, 4], [21, 4]];
      for (const [x, y] of pts) b.px(x, t + y, y < 0 ? H[3] : H[2]);
    }
    if (st === 'curly') {
      const pts = dir === 'left' ? [[8, -1], [12, -1], [16, 0], [19, 2], [20, 5]] : [[8, -1], [12, -1], [16, -1], [4, 3], [21, 3], [4, 6], [21, 6]];
      for (const [x, y] of pts) { b.px(x, t + y, H[3]); b.px(x + 1, t + y, H[1]); }
    }
    if (st === 'shaggy') {
      const pts = dir === 'left' ? [[20, 6], [20, 8], [19, 10]] : [[4, 7], [21, 7], [4, 9], [21, 9]];
      for (const [x, y] of pts) b.px(x, t + y, H[1]);
    }

    // 옆머리 흐름 + 걸음/달리기 시 1px 2차 흔들림
    const sideLen = {
      long: 9, hime: 10, wavy: 9, bob: 8, twin: 7, braid: 7, pony: 6, bun: 5,
      short: 4, neat: 4, spiky: 4, messy: 5, side: 6, slick: 3, buzz: 0,
      parted: 6, curly: 5, shaggy: 8, swept: 6,
    }[st] || 4;
    const girlBonus = s.gender === 'girl' ? 1 : 0;
    const sw = pose.hairSwing || 0;
    if (sideLen) {
      if (dir === 'down') {
        for (let k = 0; k < sideLen + girlBonus; k++) {
          const y = t + 6 + k;
          const dr = k > 4 ? Math.round(sw * 0.48) : 0;
          b.px(5 + dr, y, H[1]);
          b.px(6 + dr, y, k === sideLen + girlBonus - 1 ? H[1] : k === 2 ? H[3] : H[2]);
          b.px(19 + dr, y, H[1]);
          b.px(20 + dr, y, H[0]);
          if (st === 'hime' && k > 2) { b.px(7, y, k === sideLen + girlBonus - 1 ? H[1] : H[2]); b.px(18, y, H[1]); }
        }
      } else {
        for (let k = 0; k < sideLen + girlBonus; k++) {
          const y = t + 7 + k;
          const dr = k > 4 ? Math.round(sw * 0.5) : 0;
          b.px(13 + dr, y, k === 2 ? H[3] : H[2]);
          b.px(14 + dr, y, H[1]);
        }
      }
    }

    // 더듬이(ahoge) 2차 흔들림
    if (s.ahoge) {
      const ad = Math.sign(sw);
      b.px(CX, t - 1, H[2]);
      b.px(CX + 1 + ad, t - 2, H[3]);
      b.px(CX + 2 + ad, t - 3, H[4]);
    }
    if (s.streak) {
      const sx = dir === 'left' ? 7 : 9;
      for (let y = t + 1; y <= t + 8; y++) {
        b.px(sx + (y > t + 4 ? 1 : 0), y, y === t + 8 ? '#c8c4d8' : s.streak);
      }
      b.px(sx + 1, t + 2, '#ffffff');
    }
  }

  function backHairTop(b, s, t, C) {
    const H = C.H;
    if (s.hair === 'bun') {
      b.ellipse(CX, t + 1, 3.4, 2.8, H[2]);
      b.px(CX - 1, t, H[3]); b.px(CX, t, H[4]);
      if (s.ribbon) { b.px(CX - 2, t + 2, s.ribbon); b.px(CX + 2, t + 2, s.ribbon); }
    }
    if (s.hair === 'pony') {
      const R = s.ribbon || H[0];
      b.px(CX - 1, t + 3, R); b.px(CX, t + 3, U.mix(R, '#ffffff', 0.35)); b.px(CX + 1, t + 3, R);
    }
  }

  function backHair(b, s, dir, L, C, pose, layer) {
    const H = C.H, st = s.hair, t = L.head;
    const sw = pose.hairSwing || 0;
    const over = dir === 'down' ? st === 'braid' : st !== 'bob';
    if ((layer === 'over') !== over) return;

    if (st === 'long' || st === 'hime' || st === 'wavy') {
      const len = st === 'hime' ? 28 : 25;
      for (let y = t + 7; y < t + len; y++) {
        const x0 = dir === 'left' ? 13 : 5, x1 = dir === 'left' ? 19 : 20;
        const drift = y > t + 15 ? Math.round(sw * (y - t - 15) / 5.5) : 0;
        const wave = st === 'wavy' ? Math.round(Math.sin(y * 0.68)) : 0;
        for (let x = x0 - (wave < 0 ? 1 : 0); x <= x1 + (wave > 0 ? 1 : 0); x++) {
          let c = H[2];
          if (x <= x0 + 1) c = dir === 'up' ? H[3] : H[1];
          if (x >= x1 - 1) c = H[1];
          if (x === x1) c = H[0];
          if (y === t + 11 && x > x0 + 1 && x < x1 - 1) c = H[3];
          if (st === 'wavy' && (y % 4 === 0) && x > x0 + 1 && x < x1 - 1) c = H[3];
          if (y === t + len - 1 && (x & 1)) continue;
          b.px(x + drift, y, c);
        }
      }
    } else if (st === 'twin') {
      const tails = dir === 'left' ? [[17, 1]] : dir === 'up' ? [[4, -1], [21, 1]] : [[3, -1], [21, 1]];
      for (const [tx, side] of tails) for (let y = t + 3; y < t + 22; y++) {
        const w = y < t + 5 ? 1 : y > t + 19 ? 1 : 2;
        const drift = y > t + 9 ? Math.round(sw * (y - t - 9) / 5.5) : 0;
        for (let x = tx - w + 1; x <= tx + w; x++) {
          let c = x === tx - w + 1 ? H[1] : x === tx + w ? H[0] : H[2];
          if (y === t + 9 && x === tx) c = H[4];
          b.px(x + drift + (y > t + 8 ? side : 0), y, c);
        }
      }
      if (dir !== 'up') {
        const R = s.ribbon || '#ff5a8a';
        for (const rx of dir === 'left' ? [16] : [4, 20]) {
          b.px(rx, t + 3, R); b.px(rx + 1, t + 2, R); b.px(rx - 1, t + 2, R);
          b.px(rx, t + 2, U.mix(R, '#ffffff', 0.48));
        }
      }
    } else if (st === 'pony') {
      const tx = dir === 'left' ? 18 : CX;
      for (let y = t + 2; y < t + 20; y++) {
        const w = y < t + 5 ? 2 : dir === 'up' && y < t + 16 ? 2 : 1;
        const drift = Math.round((dir === 'left' && y > t + 7 ? (y - t - 7) * 0.3 : 0) + (y > t + 8 ? sw * (y - t - 8) / 4.5 : 0));
        for (let x = tx - w; x <= tx + w; x++) {
          let c = x === tx - w ? H[1] : x === tx + w ? H[0] : H[2];
          if (y === t + 7 && x === tx) c = H[4];
          b.px(x + drift, y, c);
        }
      }
    } else if (st === 'braid') {
      const tx = dir === 'left' ? 16 : dir === 'up' ? CX : 17;
      for (let y = t + 9; y < t + 25; y++) {
        const dr = y > t + 15 ? Math.round(sw * (y - t - 15) / 6) : 0;
        b.px(tx + dr + ((y >> 1) & 1), y, (y & 1) ? H[1] : H[3]);
        b.px(tx + dr + 1 - ((y >> 1) & 1), y, H[2]);
      }
      const rb = s.ribbon || '#ff5a8a';
      const drEnd = Math.round(sw * 1.4);
      b.px(tx + drEnd, t + 25, rb); b.px(tx + drEnd + 1, t + 25, U.mix(rb, '#ffffff', 0.35));
    } else if (st === 'bob' && dir !== 'down') {
      for (let y = t + 7; y < t + 14; y++) for (let x = dir === 'left' ? 13 : 5; x <= 20; x++) {
        b.px(x, y, y === t + 13 ? H[0] : x <= 7 ? H[3] : x >= 19 ? H[1] : H[2]);
      }
    } else if (st === 'shaggy' && dir !== 'down') {
      for (let y = t + 8; y < t + 16; y++) for (let x = dir === 'left' ? 13 : 6; x <= (dir === 'left' ? 20 : 19); x++) {
        if (y === t + 15 && (x & 1)) continue;
        b.px(x, y, y === t + 15 ? H[1] : x <= 8 ? H[3] : x >= 18 ? H[1] : H[2]);
      }
    }
  }

  function animalEars(b, s, dir, t, C) {
    const H = C.H;
    const ears = dir === 'left' ? [15] : [6, 17];
    for (const ex of ears) {
      b.px(ex, t - 1, H[2]); b.px(ex + 1, t - 1, H[2]); b.px(ex + 2, t - 1, H[1]);
      b.px(ex, t - 2, H[2]); b.px(ex + 1, t - 2, s.ears === 'fox' ? '#fff0dc' : '#ffb8c8');
      b.px(ex, t - 3, H[3]); b.px(ex + 1, t - 3, H[2]);
      b.px(ex, t - 4, H[3]);
    }
  }

  const FACEROW = { down: { 5: [8, 17], 6: [7, 18], 7: [6, 19], 8: [6, 19], 9: [6, 19], 10: [6, 19], 11: [6, 19], 12: [7, 18], 13: [9, 16] } };
  const inFace = (dir, ry, x) => { const r = (FACEROW[dir] || {})[ry]; return !!r && x >= r[0] && x <= r[1]; };
  const HATROW = { down: [[9, 16], [7, 18], [6, 19], [5, 20]], left: [[9, 15], [7, 17], [6, 18], [5, 19]] };
  const hatRow = (dir, ry) => (HATROW[dir === 'left' ? 'left' : 'down'])[Math.max(0, Math.min(3, ry))];

  /* ───────── 모자 · 투구 깃털 · 마법사 모자 주름 ───────── */
  function hat(b, s, dir, t, C) {
    const HT = tones(s.hatC || '#6a4a8a');
    const kind = s.hat;
    if (kind === 'witch') {
      for (let y = t - 9; y <= t + 1; y++) {
        const w = Math.max(1, Math.round((y - t + 10) * 0.56));
        const lean = y < t - 4 ? (dir === 'left' ? 3 : 2) : 0;
        for (let x = CX - w; x < CX + w; x++) {
          let c = x < CX - w + 2 ? HT[3] : x > CX + w - 3 ? HT[1] : HT[2];
          // 마법사 모자 주름 음영
          if ((y === t - 3 || y === t - 6) && x > CX - w + 1 && x < CX + w - 1) c = HT[1];
          b.px(x + lean, y, c);
        }
      }
      for (let x = 2; x < 24; x++) {
        b.px(x, t + 2, x < 8 ? HT[3] : HT[2]);
        b.px(x, t + 3, HT[0]);
      }
      b.px(11, t + 1, '#ffe08a'); b.px(12, t + 1, '#fff6c8'); b.px(13, t + 1, '#d4a448');
    } else if (kind === 'cap') {
      for (let y = t - 1; y <= t + 3; y++) {
        const [x0, x1] = hatRow(dir, y - t + 1);
        for (let x = x0; x <= x1; x++) b.px(x, y, y === t + 3 ? HT[1] : x <= x0 + 1 ? HT[3] : x >= x1 - 1 ? HT[1] : y === t ? HT[3] : HT[2]);
      }
      b.px(CX - 1, t - 2, HT[4]); b.px(CX, t - 2, HT[2]);
      if (dir === 'down') for (let x = 6; x <= 19; x++) { b.px(x, t + 4, HT[1]); if (x > 7 && x < 18) b.px(x, t + 5, HT[0]); }
      else if (dir === 'left') for (let x = 2; x <= 8; x++) { b.px(x, t + 3, HT[1]); b.px(x, t + 4, HT[0]); }
    } else if (kind === 'hood') {
      const side = dir === 'left';
      for (let y = t - 2; y <= t + 15; y++) {
        const ry = y - t + 2;
        let [x0, x1] = ry < 3 ? hatRow(dir, ry) : [4, side ? 20 : 21];
        if (y > t + 12) { x0 = 6; x1 = 19; }
        for (let x = x0; x <= x1; x++) {
          if (dir === 'down' && y > t + 4 && y < t + 14 && x > 6 && x < 19 && !(y === t + 5 && (x === 7 || x === 18)) && inFace('down', y - t, x)) continue;
          if (side && y > t + 4 && y < t + 14 && x < 14) continue;
          let c = x <= x0 + 1 ? HT[3] : x >= x1 - 1 ? HT[1] : HT[2];
          if (dir === 'down' && y > t + 3 && y < t + 14 && (x === 6 || x === 19 || (y === t + 4 && x > 6 && x < 19))) c = HT[0];
          if (dir === 'down' && y === t + 5 && (x === 7 || x === 18)) c = HT[0];
          if (side && y > t + 3 && y < t + 14 && (x === 14 || (y === t + 4 && x < 14))) c = HT[0];
          if (dir === 'up' && x === CX && y > t + 1 && y < t + 14) c = HT[1];
          if (y === t + 15) c = HT[1];
          b.px(x, y, c);
        }
      }
    } else if (kind === 'helm') {
      const side = dir === 'left', knight = s.top === 'armor';
      for (let y = t - 2; y <= t + 5; y++) {
        const [x0, x1] = hatRow(dir, y - t + 2);
        for (let x = x0; x <= x1; x++) {
          let c = x <= x0 + 1 ? HT[3] : x >= x1 - 1 ? HT[1] : HT[2];
          if (y <= t && x > x0 + 1 && x < x0 + 5) c = HT[4];
          if (y >= t + 4) c = y === t + 5 ? HT[0] : (x < CX ? HT[3] : HT[1]);
          b.px(x, y, c);
        }
      }
      if (knight) {
        if (dir === 'down') {
          if (!s.plume) for (let y = t - 1; y < t + 4; y++) b.px(CX, y, HT[4]);
          for (let y = t + 6; y <= t + 9; y++) { b.px(CX - 1, y, HT[3]); b.px(CX, y, HT[1]); }
          for (let y = t + 6; y <= t + 11; y++) { b.px(5, y, HT[3]); b.px(6, y, HT[2]); b.px(19, y, HT[1]); b.px(20, y, HT[0]); }
        } else if (side) {
          for (let y = t + 6; y <= t + 9; y++) b.px(5, y, HT[3]);
          for (let y = t + 6; y <= t + 12; y++) for (let x = 15; x <= 19; x++) b.px(x, y, x === 15 ? HT[0] : x > 17 ? HT[1] : HT[2]);
        } else {
          for (let y = t + 6; y <= t + 12; y++) for (let x = 6; x <= 19; x++) b.px(x, y, x < 8 ? HT[3] : x > 17 ? HT[1] : y === t + 12 ? HT[0] : HT[2]);
        }
      } else {
        const [bx0, bx1] = side ? [2, 19] : [4, 21];
        for (let x = bx0; x <= bx1; x++) b.px(x, t + 5, HT[0]);
        if (dir === 'down') { b.rect(11, t + 1, 4, 3, '#4a4a52'); b.rect(12, t + 1, 2, 2, '#fff4c0'); b.px(12, t + 1, '#ffffff'); }
        else if (side) { b.rect(4, t + 1, 3, 3, '#4a4a52'); b.px(4, t + 2, '#fff4c0'); b.px(5, t + 2, '#ffffff'); }
      }
      if (s.plume) {
        const PL = tones(s.plume);
        for (let y = t - 7; y < t - 1; y++) {
          b.px(CX + ((y & 1) ? 1 : 0), y, y < t - 4 ? PL[3] : PL[2]);
          b.px(CX + 1, y, PL[1]);
        }
      }
    } else if (kind === 'crown') {
      for (let x = 8; x <= 17; x++) {
        b.px(x, t, '#d8a434'); b.px(x, t - 1, '#ffd84a');
        if (x % 3 === 2) { b.px(x, t - 2, '#ffd84a'); b.px(x, t - 3, '#fff6b8'); }
      }
      b.px(CX - 1, t, '#ff3a5a'); b.px(CX, t, '#ff9aa8');
    } else if (kind === 'band') {
      for (let x = 5; x <= 20; x++) b.px(x, t + 4, x < CX ? HT[3] : HT[2]);
      if (dir !== 'down') for (let k = 0; k < 5; k++) b.px(20 + (k >> 1), t + 5 + k, k & 1 ? HT[1] : HT[2]);
    } else if (kind === 'ribbon') {
      const R = tones(s.hatC || '#ff5a8a');
      for (const [x, y, c] of [[16, t - 1, 2], [17, t - 2, 2], [18, t - 2, 4], [15, t - 2, 2], [14, t - 3, 3], [16, t - 2, 1], [17, t - 1, 1]]) b.px(x, y, R[c]);
    } else if (kind === 'straw') {
      for (let x = 1; x < 25; x++) {
        b.px(x, t + 3, (x % 3 === 0) ? HT[3] : HT[2]);
        b.px(x, t + 4, HT[1]);
      }
      for (let y = t - 2; y <= t + 2; y++) for (let x = 7; x <= 18; x++) {
        b.px(x, y, y === t + 1 ? '#c83a3a' : x < 10 ? HT[3] : (x + y) % 4 === 0 ? HT[1] : HT[2]);
      }
    } else if (kind === 'veil') {
      for (let y = t - 2; y <= t + 16; y++) for (let x = 4; x <= 21; x++) {
        if (y - t + 2 < 3) { const [x0, x1] = hatRow(dir, y - t + 2); if (x < x0 || x > x1) continue; }
        const inF = dir === 'down' ? (y > t + 4 && x > 5 && x < 20 && inFace('down', y - t, x)) : dir === 'left' ? (y > t + 4 && x < 14) : false;
        if (inF) continue;
        const drape = y > t + 13;
        if (drape && dir === 'down' && x > 6 && x < 19) continue;
        let c = x < 7 ? HT[3] : x > 18 ? HT[1] : HT[2];
        if (y === t + 4) c = '#ffd84a';
        if (drape && ((x + y) & 1)) continue;
        b.px(x, y, c, drape ? 0.78 : 1);
      }
    } else if (kind === 'goggles') {
      for (let x = 5; x <= 20; x++) b.px(x, t + 3, '#4a3a2a');
      if (dir !== 'up') {
        b.ellipse(9.5, t + 3.5, 2, 1.6, '#70c8ff'); b.ellipse(16.5, t + 3.5, 2, 1.6, '#70c8ff');
        b.px(9, t + 3, '#ffffff'); b.px(16, t + 3, '#ffffff');
      }
    } else if (kind === 'tophat') {
      for (let x = 4; x <= 21; x++) b.px(x, t + 2, HT[1]);
      for (let y = t - 6; y <= t + 1; y++) for (let x = 7; x <= 18; x++) {
        b.px(x, y, y === t ? '#9a2a3a' : x < 10 ? HT[3] : x > 16 ? HT[1] : HT[2]);
      }
    }
    void C;
  }

  /* ───────── 장신구 · 장비 (스카프 흔들림 · 견갑 · 보석 브로치) ───────── */
  function accessory(b, a, s, dir, L, C, pose) {
    const top = L.torso;
    const sw = pose.hairSwing || 0;
    if (a === 'scarf') {
      const SC = tones(s.scarfC || '#d83a3a');
      for (let x = 7; x <= 18; x++) {
        b.px(x, top, x < CX ? SC[3] : SC[2]);
        b.px(x, top + 1, x > 15 ? SC[0] : SC[1]);
      }
      const dr = Math.sign(sw);
      if (dir === 'down') {
        b.px(16, top + 2, SC[3]); b.px(16 + dr, top + 3, SC[2]);
        b.px(17 + dr, top + 4, SC[1]); b.px(17 + dr, top + 5, SC[0]);
      } else if (dir === 'up') {
        for (let y = top + 2; y < top + 9; y++) {
          const d = y > top + 4 ? Math.round(sw * 0.55) : 0;
          b.px(14 + d, y, SC[2]); b.px(15 + d, y, SC[1]);
        }
      } else {
        for (let x = 17; x <= 21; x++) {
          b.px(x, top + 1 + ((x - 17) >> 1) + (x > 19 ? Math.max(0, dr) : 0), x % 2 ? SC[3] : SC[2]);
        }
      }
    } else if (a === 'pauldron') {
      const P = tones(s.trim);
      for (const px of dir === 'left' ? [CX] : [5, 18]) {
        b.px(px, top, P[4]); b.px(px + 1, top, P[3]); b.px(px + 2, top, P[2]);
        b.px(px, top + 1, P[3]); b.px(px + 1, top + 1, P[2]); b.px(px + 2, top + 1, P[1]);
        b.px(px + 1, top + 2, P[1]);
      }
    } else if (a === 'necklace' && dir === 'down') {
      b.px(CX - 2, top + 1, '#f4e8b0'); b.px(CX + 1, top + 1, '#e8d898');
      b.px(CX - 1, top + 2, '#f4e8b0'); b.px(CX, top + 2, s.gem || '#6ad86a');
    } else if (a === 'quiver') {
      if (dir === 'up') {
        for (let y = top - 3; y < top + 8; y++) { b.px(15, y, '#8a5a30'); b.px(16, y, '#6a4424'); }
        b.px(15, top - 4, '#faf4ea'); b.px(16, top - 4, '#d8d0c0');
      } else if (dir === 'left') {
        for (let y = top - 2; y < top + 6; y++) b.px(17, y, '#8a5a30');
        b.px(17, top - 3, '#faf4ea');
      }
    } else if (a === 'earring' && dir !== 'up') {
      b.px(dir === 'down' ? 6 : 14, L.head + 12, '#ffd84a');
      b.px(dir === 'down' ? 6 : 14, L.head + 13, s.gem || '#ffd84a');
    } else if (a === 'flower' && dir !== 'up' && !['helm', 'hood', 'veil'].includes(s.hat)) {
      const x = dir === 'down' ? 17 : 14, y = L.head + 3, F = s.flowerC || '#ff8ac8', F2 = U.shade(F, 0.78);
      b.px(x - 1, y, F); b.px(x + 1, y, F2); b.px(x, y - 1, F); b.px(x, y + 1, F2);
      b.px(x, y, '#ffe468'); b.px(x + 1, y + 1, '#5aa84a');
    } else if (a === 'book' && dir === 'down') {
      b.rect(16, top + 4, 4, 5, '#8a3a4a'); b.px(16, top + 4, '#f0e0b0'); b.px(16, top + 8, '#e8d8a8');
    } else if (a === 'staff') {
      const sx = dir === 'left' ? 4 : 21;
      for (let y = top - 8; y < L.foot; y++) b.px(sx, y, y % 4 === 0 ? '#a88450' : '#7a5a34');
      b.px(sx, top - 9, s.gem || '#8ad8ff'); b.px(sx - 1, top - 9, '#d8f4ff'); b.px(sx, top - 10, '#ffffff');
    } else if (a === 'sword' && dir !== 'up') {
      const sx = dir === 'left' ? 17 : 5;
      for (let y = top + 1; y < top + 13; y++) {
        b.px(sx, y, y < top + 3 ? '#8a6a3e' : y === top + 3 ? '#f0c848' : y === top + 5 ? '#ffffff' : '#d0dcf0');
      }
    } else if (a === 'lute' && dir === 'down') {
      b.ellipse(16.5, top + 6, 2.6, 2.3, '#b8824e');
      for (let y = top; y < top + 5; y++) b.px(18 + ((top + 5 - y) >> 2), y, '#6a4424');
      b.px(16, top + 6, '#3a2418');
    }
    void C;
  }

  /* ───────── 동작 → 포즈 (팔다리 스윙 · 체중 이동 · 2차 흔들림 정밀화) ───────── */
  const ANIM = {
    idle: { n: 2, pose: (f) => ({ bob: f === 1 ? 1 : 0, capeSwing: f === 1 ? 0 : 1, hairSwing: 0 }) },
    walk: { n: 4, pose: (f) => [
      { legL: 2, legR: -2, armL: -2, armR: 2, bob: 0, hairSwing: 0, capeSwing: 0 },
      { legL: 1, legR: 0, armL: 0, armR: 0, bob: -1, hairSwing: 1, capeSwing: 1 },
      { legL: -2, legR: 2, armL: 2, armR: -2, bob: 0, hairSwing: 0, capeSwing: 0 },
      { legL: 0, legR: 1, armL: 0, armR: 0, bob: -1, hairSwing: -1, capeSwing: -1 },
    ][f] },
    run: { n: 4, pose: (f) => [
      { legL: 3, legR: -3, armL: -3, armR: 3, bob: 0, hairSwing: 2, capeSwing: 3 },
      { legL: 2, legR: -1, armL: -1, armR: 1, bob: -2, hairSwing: 3, capeSwing: 4 },
      { legL: -3, legR: 3, armL: 3, armR: -3, bob: 0, hairSwing: 2, capeSwing: 3 },
      { legL: -1, legR: 2, armL: 1, armR: -1, bob: -2, hairSwing: 3, capeSwing: 4 },
    ][f] },
    atk: { n: 3, pose: (f) => [
      { armL: 'up', armR: 0, legL: 0, legR: 1, bob: 0, brow: 'angry', capeSwing: -1 },
      { armL: 'fwd', armR: 'fwd', legL: 1, legR: 0, bob: 1, brow: 'angry', mouth: 'open', hairSwing: 2, capeSwing: 3 },
      { armL: 'fwd', armR: 0, legL: 1, legR: 0, bob: 1, brow: 'angry', hairSwing: 1, capeSwing: 2 },
    ][f] },
    bow: { n: 2, pose: (f) => ({ armL: 'fwd', armR: 'fwd', legL: 0, legR: 1, bob: f, brow: 'angry', capeSwing: f ? 1 : 0 }) },
    cast: { n: 2, pose: (f) => ({ armL: 'up', armR: 'up', bob: f ? -1 : 0, mouth: 'open', hairSwing: f ? 1 : -1, capeSwing: f ? 2 : -2 }) },
    hurt: { n: 1, pose: () => ({ armL: 2, armR: -2, legL: 1, legR: 0, bob: 1, mouth: 'open', brow: 'sad', eyes: 'closed', capeSwing: -2 }) },
    jump: { n: 1, pose: () => ({ armL: 'up', armR: 'up', legL: 2, legR: 2, bob: -2, hairSwing: -1, capeSwing: -2 }) },
    lift: { n: 2, pose: (f) => ({ armL: 'up', armR: 'up', bob: f }) },
    hold: { n: 1, pose: () => ({ armL: 'up', armR: 'up', mouth: 'open', bob: -1, eyes: 'happy' }) },
    sit: { n: 1, pose: () => ({ crouch: 1, legL: 2, legR: 2 }) },
    down: { n: 1, pose: () => ({ crouch: 1, eyes: 'closed', bob: 2 }) },
    roll: { n: 6, pose: (f) => (f === 0
      ? { crouch: 1, bob: 2, armL: 'fwd', armR: 'fwd', legL: 2, legR: 2, eyes: 'closed', brow: 'angry', capeSwing: 2 }
      : { crouch: 1, bob: 1, armL: 1, armR: -1, legL: 1, legR: 0, brow: 'angry', capeSwing: 1 }) },
    talk: { n: 2, pose: (f) => ({ mouth: f ? 'open' : null, armR: f ? 1 : 0 }) },
    blink: { n: 1, pose: () => ({ blink: true }) },
    smile: { n: 1, pose: () => ({ mouth: 'smile', eyes: 'happy' }) },
    sad: { n: 1, pose: () => ({ mouth: 'frown', brow: 'sad' }) },
    angry: { n: 1, pose: () => ({ brow: 'angry', mouth: 'frown' }) },
    shock: { n: 1, pose: () => ({ mouth: 'open', armL: 2, armR: -2 }) },
  };

  /* ───────── 구르기 공 ───────── */
  function shadedBall(b, cx, cy, rx, ry, K, a) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, r2 = dx * dx + dy * dy;
        if (r2 > 1) continue;
        const l = dx * 0.58 + dy * 0.78;
        b.px(x, y, r2 > 0.72 && l > 0.1 ? K[1] : l < -0.48 ? K[3] : l > 0.55 ? K[1] : K[2], a);
      }
    }
  }

  function rollBall(s, dir, f) {
    const b = X.brush(FW, FH);
    const C = {
      SK: tones(s.skinC),
      H: tones(s.hc),
      T: tones(s.tc),
      B: tones(s.bottom === 'skirt' || s.bottom === 'long' || s.top === 'robe' || s.top === 'dress' ? s.tc : s.bc),
      BT: tones(s.boots),
      E: tones(s.eye),
    };
    const CP = s.cape ? tones(s.cape) : null;
    const cx = CX, cy = 24, a = (f - 1) * Math.PI / 2 + Math.PI / 4;
    const parts = [];
    if (dir === 'left') {
      const ca = Math.cos(a), sa = Math.sin(a);
      const R = (x, y) => [cx + x * ca + y * sa, cy - x * sa + y * ca];
      const sw = Math.abs(sa) > 0.7;
      if (CP) parts.push({ z: -2, p: R(3.6, -0.5), r: [5.0, 5.6], K: CP });
      parts.push({ z: 0, p: R(0.6, 0), r: [6.8, 6.2], K: C.T });
      parts.push({ z: 1, p: R(-2.8, 2.8), r: sw ? [2.6, 3.4] : [3.4, 2.6], K: C.B });
      parts.push({ z: 2, p: R(-1.8, 5.4), r: [2.3, 2.3], K: C.BT });
      parts.push({ z: 3, p: R(-4.8, 1), r: [1.7, 1.7], K: C.SK });
      parts.push({ z: 4, p: R(-2.8, -3.8), r: [4.6, 4.4], K: C.H, head: true });
      parts.push({ z: 5, p: R(-5.2, -2.9), r: [1.7, 2.0], K: C.SK, face: true });
    } else {
      const sg = dir === 'down' ? 1 : -1, ca = Math.cos(a), sa = Math.sin(a);
      const add = (y, z, rx, ry, K, extra) => {
        const Y = y * ca + z * sa, Z = -y * sa + z * ca;
        const p = Object.assign({ z: sg * Z, p: [cx, cy + Y * 0.95], r: [rx, ry], K }, extra);
        parts.push(p);
        return p;
      };
      if (CP) add(0.5, -3.6, 6.6, 4.8, CP);
      parts.push({ z: 0, p: [cx, cy], r: [6.8, 6.0], K: C.T });
      add(2.9, 2.8, 5.2, 2.5, C.B);
      add(5.0, 1.9, 1.9, 1.9, C.BT, { dx: -3.2 });
      add(5.0, 1.9, 1.9, 1.9, C.BT, { dx: 3.2 });
      add(1.3, 4.0, 1.5, 1.5, C.SK, { dx: -5.2 });
      add(1.3, 4.0, 1.5, 1.5, C.SK, { dx: 5.2 });
      const hd = add(-4.0, 1, 4.8, 4.4, C.H, { head: true });
      const nz = sg * ca, ny = sa;
      if (nz > 0.2) parts.push({ z: hd.z + 0.1, p: [cx, hd.p[1] + 1 + ny * 2], r: [3.2, 1.5 + nz], K: C.SK, face: true });
    }
    parts.sort((u, v) => u.z - v.z);
    for (const q of parts) {
      const x = q.p[0] + (q.dx || 0), y = q.p[1];
      if (q.face) {
        b.ellipse(x, y, q.r[0], q.r[1], C.SK[2]);
        if (dir === 'left') b.px(x - 1, y - 0.5, C.E[0]);
        else { b.px(x - 1.5, y - 0.5, OUT); b.px(x + 1.5, y - 0.5, OUT); }
      } else shadedBall(b, x, y, q.r[0], q.r[1], q.K);
      if (q.head) {
        const hx = Math.round(x), hy = Math.round(y);
        b.px(hx, hy - 2, C.H[3]); b.px(hx + 1, hy - 2, C.H[4]); b.px(hx + 2, hy - 2, C.H[3]);
      }
    }
    return selOutline(b.put(), OUT);
  }

  /* ───────── 캐시 ───────── */
  const cache = new Map();
  function sheet(spec) {
    const key = JSON.stringify(spec || {});
    let sh = cache.get(key);
    if (sh) return sh;
    const s = norm(spec);
    const frames = {};
    sh = {
      s,
      get(anim, dir, f) {
        const A = ANIM[anim] || ANIM.idle;
        f = ((f % A.n) + A.n) % A.n;
        const k = anim + dir + f;
        if (frames[k]) return frames[k];
        const d = dir === 'right' ? 'left' : dir;
        let img;
        if (anim === 'roll' && f >= 1 && f <= 4) img = rollBall(s, d, f);
        else img = drawFrame(s, Object.assign({ dir: d }, A.pose(f)));
        return (frames[k] = dir === 'right' ? X.flipX(img) : img);
      },
      n: (anim) => (ANIM[anim] || ANIM.idle).n,
    };
    cache.set(key, sh);
    return sh;
  }

  /* ───────── 존재 그리기 · 모션 ───────── */
  function motion(e) {
    if (e.forceAnim === 'down' || e.forceAnim === 'sit' || e.forceAnim === 'sleep' || e.forceAnim === 'cast'
      || e.state === 'down' || e.state === 'sit' || e.state === 'dead') {
      return { sx: 1, sy: 1, rot: 0, dx: 0 };
    }
    const t = e.t || 0, side = e.dir === 'left' ? -1 : e.dir === 'right' ? 1 : 0;
    let sx = 1, sy = 1, rot = 0, dx = 0;
    switch (e.state) {
      case 'walk': {
        if (e.script || e.npc || (G.script && G.script.running)) {
          sx = 1; sy = 1; rot = 0; dx = 0;
          break;
        }
        const sp = U.len(e.vx || 0, e.vy || 0), ph = (e.walkT || 0) * (sp > 60 ? 2.6 : 1.9) * Math.PI * 2;
        sy = 1 + Math.abs(Math.sin(ph)) * (sp > 60 ? 0.055 : 0.038); sx = 2 - sy;
        rot = U.clamp((e.leanX != null ? e.leanX : (e.vx || 0) / 850) + side * Math.min(0.045, sp / 2200), -0.15, 0.15);
        dx = Math.sin(ph * 0.5) * (sp > 60 ? 0.55 : 0.30);
        break;
      }
      case 'attack': {
        const sw = e.swing, k = sw && sw.dur ? U.clamp(sw.t / sw.dur, 0, 1) : ((e.atkFrame || 0) === 0 ? 0.12 : (e.atkFrame || 0) === 1 ? 0.55 : 0.9);
        const sg = (sw && sw.stage % 2 === 1 ? -1 : 1) * (side || 1);
        if (k < 0.24) { const u = k / 0.24; sx = 1 + 0.11 * u; sy = 1 - 0.09 * u; rot = -sg * 0.09 * u; dx = -side * 1.1 * u; }
        else if (k < 0.62) { const u = (k - 0.24) / 0.38; const arc = Math.sin(u * Math.PI); sx = 0.92 + 0.06 * u; sy = 1.11 - 0.06 * u; rot = sg * (0.14 * (1 - u * 0.35)); dx = side * (1.8 * arc + 0.8); }
        else { const u = (k - 0.62) / 0.38; sx = U.lerp(1.04, 1, u); sy = U.lerp(0.96, 1, u); rot = sg * 0.05 * (1 - u); dx = side * 0.5 * (1 - u); }
        break;
      }
      case 'charge': { const pulse = e.chargeFull ? Math.sin(t * 18) * 0.04 : 0; sx = 1.07 + pulse; sy = 0.93 - pulse; rot = -side * 0.05; if (e.chargeFull) dx = Math.sin(t * 72) * 0.7; break; }
      case 'spin': { const spA = Math.sin(t * 28); sx = 0.94 + Math.abs(spA) * 0.08; sy = 1.07 - Math.abs(spA) * 0.06; rot = spA * 0.12; break; }
      case 'dash': sx = 1.12; sy = 0.90; rot = side * 0.14; dx = side * 1.4; break;
      case 'skill': case 'sp': {
        const M2 = G.vfx && (e.state === 'skill' ? G.vfx.skillMotion && G.vfx.skillMotion(e) : G.vfx.spMotion && G.vfx.spMotion(e));
        if (M2) { sx = M2.sx; sy = M2.sy; rot = M2.rot; dx = M2.dx || 0; }
        else { sx = 0.97; sy = 1.04; rot = side * 0.06; }
        break;
      }
      case 'hurt': {
        const k = Math.max(0, 1 - (e.st || 0) / 0.22);
        sx = 1 + 0.14 * k; sy = 1 - 0.12 * k;
        rot = -(Math.sign(e.kx || 0) || -side || 1) * 0.16 * k;
        break;
      }
      case 'jump': sx = 0.93; sy = 1.08; break;
      case 'cast': break;
      case 'bow': rot = -side * 0.05; sx = 1.02; sy = 0.98; break;
      case 'hold': sy = 1.04; sx = 0.97; break;
      default:
        sx = 1; sy = 1; rot = 0; dx = 0;
        break;
    }
    if (e.landT > 0) { const k = e.landT / 0.14; sx *= 1 + 0.16 * k; sy *= 1 - 0.14 * k; }
    return { sx, sy, rot, dx };
  }

  function drawChar(g, e, cx, cy) {
    const sh = e.sheet || (e.sheet = sheet(e.look || {}));
    const { anim, frame } = pickAnim(e);
    const img = sh.get(anim, e.dir, frame);
    const x = Math.round(e.x - cx - img.width / 2), y = Math.round(e.y - cy - img.height + 1 - (e.jz || 0) - (e.stepBob || 0));
    if (e.behindWeapon) e.behindWeapon(g, x, y);
    const M = e.state === 'roll' || e.wadeCut ? null : motion(e);
    if (M && (Math.abs(M.sx - 1) > 0.004 || Math.abs(M.sy - 1) > 0.004 || M.rot || M.dx)) {
      g.save(); g.translate(Math.round(x + img.width / 2 + M.dx), Math.round(y + img.height - 1)); g.rotate(M.rot); g.scale(M.sx, M.sy);
      g.drawImage(img, -img.width / 2, -img.height + 1);
      if (e.flash > 0) { g.globalAlpha = Math.min(1, e.flash * 6); g.drawImage(X.silhouette(img, e.flashCol || '#ffffff'), -img.width / 2, -img.height + 1); }
      g.restore(); g.globalAlpha = 1;
    } else {
      if (e.wadeCut) g.drawImage(img, 0, 0, img.width, img.height - e.wadeCut, x, y + e.wadeCut, img.width, img.height - e.wadeCut);
      else g.drawImage(img, x, y);
      if (e.flash > 0) { g.globalAlpha = Math.min(1, e.flash * 6); g.drawImage(X.silhouette(img, e.flashCol || '#ffffff'), x, y); g.globalAlpha = 1; }
    }
    if (e.onDraw) e.onDraw(g, x, y, img);
  }

  function pickAnim(e) {
    const t = e.t || 0;
    if (e.forceAnim) return { anim: e.forceAnim, frame: Math.floor(t * (e.forceFps || 4)) };
    switch (e.state) {
      case 'walk': { const run = U.len(e.vx || 0, e.vy || 0) > 60; return { anim: run ? 'run' : 'walk', frame: Math.floor((e.walkT || 0) * (run ? 2.4 : 1.8)) }; }
      case 'roll': return { anim: 'roll', frame: Math.min(5, Math.floor((e.st || 0) / (e.rollTime || 0.34) * 6)) };
      case 'jump': return { anim: 'jump', frame: 0 };
      case 'hurt': case 'fall': return { anim: 'hurt', frame: 0 };
      case 'attack': case 'spin': case 'dash': return { anim: 'atk', frame: e.atkFrame != null ? e.atkFrame : 1 };
      case 'sp': return (G.specials && G.specials.anim(e)) || { anim: 'atk', frame: 1 };
      case 'skill': return (G.vfx && G.vfx.skillAnim && G.vfx.skillAnim(e)) || { anim: 'atk', frame: e.atkFrame != null ? e.atkFrame : 1 };
      case 'charge': return { anim: 'atk', frame: 0 };
      case 'bow': return { anim: 'bow', frame: (e.st || 0) > 0.2 ? 1 : 0 };
      case 'cast': return { anim: 'cast', frame: Math.floor(t * 6) };
      case 'lift': case 'carry': return { anim: 'lift', frame: 0 };
      case 'hold': return { anim: 'hold', frame: 0 };
      case 'sit': return { anim: 'sit', frame: 0 };
      case 'down': case 'dead': return { anim: 'down', frame: 0 };
      case 'talk': return { anim: 'talk', frame: Math.floor(t * 5) };
      default: {
        const bl = (t + (e.blinkSeed || 0)) % 3.7;
        if (bl < 0.12) return { anim: 'blink', frame: 0 };
        return { anim: e.mood || 'idle', frame: Math.floor(t * 1.6) };
      }
    }
  }

  G.sprites = { sheet, drawChar, pickAnim, motion, tones, selOutline, SKIN, FW, FH, ANIM };
})();
