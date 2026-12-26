/* 등장인물 명부: 이름 · 생김새(스프라이트 · 얼굴이 같은 look을 쓴다) · 이름 색 · 목소리 높이 · 한 줄 소개
   G.cast.get(id) · name(id) · color(id) · voice(id) · met() */
(function () {
  'use strict';
  const G = globalThis.G;
  const C = {};
  const add = (id, o) => { C[id] = Object.assign({ id, voice: 1 }, o); };

  /* ── 주인공 쪽 ── */
  add('toria', { name: '토리아', color: '#f0b070', voice: 1.6, look: { kind: 'squirrel' }, desc: '날지 못하는 하늘다람쥐. 열여섯 해째 아홉 번째 위계에 머물러 있지만, 호기심만큼은 대륙 제일이다.' });
  add('evelyn', { name: '에벨린 할머니', color: '#8ae08a', voice: 0.72, desc: '그린 마을의 늙은 약초꾼. 거칠고 따뜻한 사투리 너머, 오래전 내려놓은 창을 침대 밑에 숨긴 채 살아간다.',
    look: { gender: 'girl', age: 'old', hair: 'bun', hc: '#d4d0c4', eye: '#5a9a5a', eyeShape: 'droopy', skin: 'light', top: 'robe', tc: '#4a7a4a', trim: '#d8c896', bottom: 'long', bc: '#3a5a3a', boots: '#4e3622', glasses: true, acc: ['necklace', 'scarf'], scarfC: '#c8a878', gem: '#6ae07a', faceShape: 'round' } });
  add('serin', { name: '세린', color: '#ffffff', voice: 1.0, desc: '순백의 광휘를 품은 세 번째 그릇. 황금빛 성좌 「천휘」의 수정 깊은 곳에서 기나긴 잠에 들어 있다.',
    look: { gender: 'girl', hair: 'long', hc: '#f4f0e8', eye: '#e8c878', eyeBig: true, skin: 'fair', top: 'dress', tc: '#f4f4f8', trim: '#e8c878', bottom: 'long', bc: '#e8eef8', boots: '#d8dce8', eyeShape: 'sleepy', cape: '#e8eef8', ribbon: '#e8c878', acc: ['necklace', 'flower'], flowerC: '#fff4c8', gem: '#ffffff', faceShape: 'oval' } });
  add('kairon', { name: '카이론', color: '#fff0a8', voice: 0.8, desc: '이리스 대륙을 천 년 가까이 다스려 온 불멸의 챔피언. 낮고 건조한 말투로 성광세를 정당화하지만, 세린의 이름이 스치는 순간만은 시선이 흔들린다.',
    look: { hair: 'long', hc: '#e8e0c8', eye: '#d8a030', eyeShape: 'sharp', skin: 'light', top: 'coat', tc: '#e8eef8', trim: '#e8c048', bottom: 'pants', bc: '#3a3448', boots: '#262034', cape: '#7a1a2a', hat: 'crown', build: 'broad', acc: ['pauldron', 'sword'], gem: '#ff4a6a', faceShape: 'slim' } });
  add('aurum', { name: '아우룸', color: '#ffe066', voice: 0.9, desc: '천 년 전 색 전쟁을 단 한 줄기 태초의 여명으로 끝낸 초대 챔피언. 맑은 반말로 앞일을 노래했으나, 자신이 세운 평화가 훗날 어떤 사슬이 될지는 미처 몰랐다.',
    look: { hair: 'messy', hc: '#f0d060', eye: '#ffe066', eyeBig: true, top: 'tunic', tc: '#fff0a8', trim: '#e8c048', bottom: 'pants', bc: '#c89a38', boots: '#7a5224', cape: '#e8c048', ahoge: true, acc: ['pauldron', 'sword'], gem: '#fff8d0' } });

  /* ── 그린 ── */
  add('marien', { name: '마리엔 아줌마', color: '#ffc870', voice: 1.2, desc: '초록 바구니 잡화점 주인. 갓 구운 소식이 빵보다 먼저 식지 않고 퍼지는 곳이다.', look: { gender: 'girl', age: 'old', hair: 'bob', hc: '#5a3a1a', eye: '#a86a3a', top: 'dress', tc: '#e8a84a', trim: '#fff0d0', bottom: 'long', bc: '#8a5a3a', boots: '#5a3820', acc: ['flower'], flowerC: '#ffe08a', faceShape: 'round' } });
  add('verdex', { name: '베르덱스 이장', color: '#c8e8a0', voice: 0.85, desc: '그린 마을 이장. 해마다 두꺼워지는 봉납 기록부를 펼칠 때마다 주름이 깊어진다.', look: { age: 'old', hair: 'bald', hc: '#8a7a6a', beard: '#c8c0b0', eye: '#6a8a4a', top: 'vest', tc: '#8a6a3a', trim: '#d8c890', bottom: 'pants', bc: '#4a3a2a', glasses: true, acc: ['book'] } });
  add('berna', { name: '베르나', color: '#ffb0d0', voice: 1.45, desc: '전설의 검객을 꿈꾸는 소녀. 날마다 마당에서 목검을 천 번씩 휘두르며 손바닥 굳은살을 자랑한다.', look: { gender: 'girl', age: 'child', hair: 'pony', hc: '#8a4a2a', eye: '#d85a8a', eyeBig: true, top: 'tunic', tc: '#ff8ab0', trim: '#fff0f4', bottom: 'shorts', bc: '#6a5aa8', ribbon: '#ffd84a', acc: ['sword'] } });
  add('karel', { name: '카렐', color: '#8ad0ff', voice: 1.35, desc: '베르나의 숙적이라 혼자 굳게 믿는 소년. 엉뚱하지만 친구를 걱정하는 마음만큼은 진심이다.', look: { age: 'child', hair: 'short', hc: '#2a2a2a', eye: '#4a78c8', top: 'tunic', tc: '#4a78c8', trim: '#e8f4ff', bottom: 'shorts', bc: '#3a3a4a', hat: 'cap', hatC: '#e84a4a', ahoge: true } });
  add('noah', { name: '노아', color: '#d8d8e8', voice: 1.5, desc: '빛바램병을 앓는 마을의 막내. 머리칼 끝부터 색이 바래 가면서도 웃음만은 잃지 않는다.', look: { age: 'child', hair: 'messy', hc: '#d8d4d0', eye: '#9aa0b8', eyeShape: 'droopy', skin: 'pale', top: 'tunic', tc: '#b8c0b0', trim: '#e8e8e0', bottom: 'shorts', bc: '#8a8a90', streak: '#ffffff', acc: ['scarf'], scarfC: '#8ab8d8' } });
  add('gordi', { name: '징수 기사 고르디', color: '#b8a8e8', voice: 0.8, desc: '그린 마을 담당 기사. 법전은 곧게 따르지만, 고향 사람들의 얼굴을 볼 때마다 시선을 피한다.', look: { hair: 'short', hc: '#3a3450', eye: '#6a5a90', eyeShape: 'narrow', top: 'armor', tc: '#6a5a90', trim: '#d0d0dc', bottom: 'pants', bc: '#3a3450', hat: 'helm', hatC: '#9aa4ae', plume: '#b8a8e8', build: 'broad', acc: ['pauldron'] } });
  add('elm', { name: '엘름 영감', color: '#a8d8e8', voice: 0.65, desc: '연못가를 떠나지 않는 늙은 낚시꾼. 투박한 반말로 헛기침하면서도, 물고기 대신 수면 밑에 가라앉은 옛 사연들을 조용히 건져 올린다.', look: { age: 'old', hair: 'short', hc: '#9a9a9a', beard: '#b8b8b8', eye: '#5a7a9a', top: 'vest', tc: '#5a7a9a', trim: '#d0e0ec', bottom: 'pants', bc: '#4a4a5a', hat: 'straw' } });

  /* ── 레드 ── */
  add('volkan', { name: '볼칸 아저씨', color: '#ff9a6a', voice: 0.75, desc: '불꽃 대장간의 주인. 거친 말투 뒤에 누구보다 깊은 속정을 숨겼으며, 망치 울림만으로 사람의 속내를 짚는다.', look: { hair: 'bald', hc: '#c8402c', beard: '#c8402c', skin: 'tan', eye: '#c85a3a', eyeShape: 'sharp', top: 'vest', tc: '#8a3a2a', trim: '#f0b860', bottom: 'pants', bc: '#3a2a22', boots: '#2e1e18', build: 'broad', acc: ['scarf'], scarfC: '#c8402c' } });
  add('rud', { name: '루드', color: '#ff7a6a', voice: 0.95, desc: '성광 기사단 견습. 뺨의 흉터보다 먼저 눈에 띄는 건 빈틈없는 세목이다. 「숫자는 거짓말 안 해.」', look: { hair: 'spiky', hc: '#d8402a', eye: '#e8a040', eyeShape: 'sharp', scar: true, top: 'armor', tc: '#6a6a80', trim: '#d0d0dc', bottom: 'pants', bc: '#2a2a32', boots: '#262028', cape: '#5a2a2a', acc: ['pauldron', 'sword'], gem: '#ff6a4a' } });
  add('lea', { name: '레아', color: '#ffa87a', voice: 0.95, desc: '새벽단을 이끄는 단장이자 루드의 누나. 기사단의 옷을 스스로 벗고 봉납탑을 베는 길에 섰다.', look: { gender: 'girl', hair: 'pony', hc: '#c8402a', eye: '#e8a040', eyeShape: 'sharp', top: 'coat', tc: '#5a3a2a', trim: '#ffd84a', bottom: 'pants', bc: '#2a2a32', boots: '#3a241a', cape: '#7a2a22', ribbon: '#ffd84a', acc: ['scarf', 'sword'], scarfC: '#ff7a4a', gem: '#ffd84a' } });
  add('astel', { name: '아스텔 박사', color: '#a8c8ff', voice: 0.8, desc: '붉은 산 관측소의 소장. 천년력 993년 어느 밤, 관측표를 덮은 채 다시는 밤하늘을 보지 않게 되었다.', look: { age: 'old', hair: 'messy', hc: '#f0f0f0', eye: '#4a6ab8', eyeShape: 'sleepy', top: 'coat', tc: '#2a3a6a', trim: '#e8e8f0', bottom: 'pants', bc: '#2a2a3a', glasses: true, acc: ['book'] } });
  add('dorgan', { name: '광부 대장 도르간', color: '#ffd870', voice: 0.72, desc: '황금 광산을 지키던 옛 광부 대장. 쇠가 아닌 빛을 짜내는 갱도에 분노를 삼키고 있다.', look: { age: 'old', hair: 'short', hc: '#3a2a1a', beard: '#5a4a3a', eye: '#a8803a', top: 'vest', tc: '#6a5a3a', trim: '#e8c048', bottom: 'pants', bc: '#3a3a3a', hat: 'helm', hatC: '#e8c048', build: 'broad' } });

  /* ── 블루 ── */
  add('hemia', { name: '헤미아', color: '#8ad8e8', voice: 1.2, desc: '블루 대도서관 사서. 수줍어 말을 더듬다가도 수수께끼 얘기만 나오면 눈을 반짝인다.', look: { gender: 'girl', hair: 'long', hc: '#2a3a5a', eye: '#4ad8e8', eyeShape: 'droopy', top: 'dress', tc: '#3a8a9a', trim: '#e8f0f0', bottom: 'long', bc: '#2a3a4a', ribbon: '#8ad8e8', glasses: true, acc: ['book', 'necklace'], gem: '#6ad8ff' } });
  add('octavio', { name: '옥타비오 관장', color: '#d0a8ff', voice: 0.7, look: { kind: 'octopus' }, desc: '대도서관장. 둥근 안경을 쓴 문어 학자로, 다리 여덟 개가 저마다 다른 서책을 동시에 펼친다.' });
  add('luce', { name: '루체', color: '#ffe070', voice: 1.25, desc: '꺼진 등대를 지키는 소녀. 바다 냄새 나는 씩씩한 미소 뒤에, 돌아오지 못한 아버지의 항해일지를 품고 있다.', look: { gender: 'girl', hair: 'short', hc: '#3a2a1a', eye: '#e8b040', eyeBig: true, top: 'tunic', tc: '#ffd84a', trim: '#ffffff', bottom: 'shorts', bc: '#3a5a8a', boots: '#3a281c', freckles: true, acc: ['scarf', 'earring'], scarfC: '#3a5a8a', gem: '#6ad8ff' } });
  add('gab', { name: '가브 선장', color: '#9ab8e8', voice: 0.8, desc: '정기선 「고등어호」 선장. 짠바람에 단련된 뱃사람으로, 말수는 적어도 배의 항로만큼은 곧다.', look: { hair: 'short', hc: '#2a2a2a', beard: '#2a2a2a', eye: '#3a5a8a', eyeShape: 'narrow', top: 'coat', tc: '#f4f4f4', trim: '#2a3a6a', bottom: 'pants', bc: '#2a3a6a', hat: 'cap', hatC: '#2a3a6a', build: 'broad', acc: ['pauldron'] } });

  /* ── 옐로 ── */
  add('pika', { name: '피카', color: '#e8e8a0', voice: 1.35, desc: '그늘 골목의 날렵한 소매치기이자 「그늘 참새단」의 두목. 훔친 지갑보다 동생들 빈 그릇이 먼저다.', look: { age: 'child', hair: 'spiky', hc: '#1a1a22', eye: '#e8c040', eyeShape: 'cat', skin: 'tan', top: 'vest', tc: '#c87a3a', trim: '#f0e0a0', bottom: 'shorts', bc: '#5a4a3a', acc: ['scarf'], scarfC: '#e84a4a' } });
  add('goldy', { name: '금화왕 골디', color: '#ffd84a', voice: 0.9, desc: '사천왕 · 노랑의 자리. 「공짜는 없어.」 화려한 회계책 뒤에 누구보다 시린 굶주림의 기억을 묻었다.', look: { hair: 'swept', hc: '#e8c040', eye: '#e89a20', eyeShape: 'sharp', top: 'coat', tc: '#c89a28', trim: '#fff0a8', bottom: 'pants', bc: '#5a3a1a', cape: '#8a1a3a', hat: 'crown', acc: ['earring', 'necklace', 'monocle'], gem: '#ff4a6a' } });
  add('yana', { name: '야나', color: '#f0c080', voice: 1.15, desc: '모래바다의 여우 귀 길잡이. 사막의 별자리를 훤히 외우지만, 사라진 고향 우물 앞에서는 자주 걸음을 멈춘다.', look: { gender: 'girl', hair: 'bob', hc: '#e8a040', eye: '#40a8a0', eyeShape: 'cat', skin: 'tan', ears: 'fox', top: 'vest', tc: '#c8905a', trim: '#fff0d0', bottom: 'shorts', bc: '#8a6a4a', acc: ['scarf', 'earring'], scarfC: '#e8d0a0', gem: '#40a8a0' } });

  /* ── 퍼플 ── */
  add('vera', { name: '베라 교수', color: '#d8b0ff', voice: 0.95, desc: '라벤더 학원 마법 교수이자 세린의 옛 스승. 찻잔 밑에 누렇게 바랜 종이 한 장을 차마 버리지 못한다.', look: { gender: 'girl', hair: 'wavy', hc: '#b8a0d8', eye: '#8a5ad8', eyeShape: 'narrow', top: 'robe', tc: '#5a3a8a', trim: '#e8c860', bottom: 'long', bc: '#3a2a5a', cape: '#3a245a', hat: 'witch', hatC: '#3a2a5a', glasses: true, acc: ['book', 'necklace'], gem: '#d8b0ff', mole: 1 } });
  add('viola', { name: '비올라', color: '#e0a0ff', voice: 1.3, desc: '라벤더 학원 최연소 수석. 날 선 자존심으로 무장했지만, 그 밑엔 누구보다 짙은 외로움과 세린을 향한 동경이 흐른다.', look: { gender: 'girl', hair: 'twin', hc: '#a86ae8', eye: '#ffd84a', eyeBig: true, eyeShape: 'cat', top: 'dress', tc: '#3a2a6a', trim: '#ffd84a', bottom: 'skirt', bc: '#2a1a4a', cape: '#4a2a7a', ribbon: '#ffd84a', acc: ['staff', 'earring'], gem: '#ffd84a' } });
  add('sybil', { name: '시빌 할멈', color: '#e8e0ff', voice: 0.66, desc: '진실의 거울 연못을 지키는 노파. 거울이 비추는 바닥 없는 심연을 알고 있기에 모든 거울을 뒤집어 건다.', look: { gender: 'girl', age: 'old', hair: 'long', hc: '#e8e8f0', eye: '#8a7ab0', top: 'robe', tc: '#6a5a8a', trim: '#c8c0e8', bottom: 'long', bc: '#3a2a5a', hat: 'hood', hatC: '#4a3a6a', eyeShape: 'sleepy', acc: ['necklace'], gem: '#c8b0ff' } });

  /* ── 무지개 ── */
  add('rolo', { name: '롤로', color: '#ffb0e0', voice: 1.1, desc: '무지개 서커스의 광대. 빛바램병으로 본래 색을 잃은 뒤에도 뺨에 진한 물감을 칠하고 익살스러운 존댓말로 객석을 웃긴다. 무대 뒤에서 거울을 닦을 때만은 붓끝이 유난히 느리다.', look: { hair: 'messy', hc: '#c8c8c8', eye: '#8a8a9a', skin: 'pale', top: 'coat', tc: '#e84a8a', trim: '#ffd84a', bottom: 'pants', bc: '#4a4ae8', hat: 'tophat', hatC: '#4a2a6a', acc: ['scarf'], scarfC: '#4ae8a8', blush: true } });
  add('chroma', { name: '크로마 위원장', color: '#c8f0a8', voice: 0.85, desc: '천년제 준비 위원장. 꽃잎처럼 화사한 존댓말로 일곱 색의 조화를 외치지만, 정작 축제 명부에서 지워진 이름들을 가장 먼저 걱정하며 밤새 손전등을 든다.', look: { gender: 'girl', age: 'old', hair: 'bun', hc: '#ff8ab0', eye: '#4a9a6a', top: 'dress', tc: '#8ae08a', trim: '#fff4c0', bottom: 'long', bc: '#8a8ae8', acc: ['flower'], flowerC: '#ff8ab0' } });
  add('nube', { name: '누베', color: '#bfe4ff', voice: 0.55, desc: '하늘과 바다 사이를 유영하는 늙은 구름고래. 나지막한 울음으로 무지개 마을까지 나그네를 실어 나르며, 빛바랜 구름이 몰릴 때마다 등지느러미에 낡은 종소리를 매단 채 숨을 고른다.', look: { kind: 'whale' } });

  /* ── 화이트 ── */
  add('lumie', { name: '성녀 루미에', color: '#fff4d0', voice: 1.05, desc: '사천왕 · 하양의 자리. 다정한 존댓말로 병자를 공짜로 돌보지만, 희생을 신의 뜻이라 믿으며 자신이 짊어진 기도문의 빈칸을 외면해 왔다. 눈보라보다 차가운 밤, 처음으로 그 믿음에 균열이 간다.', look: { gender: 'girl', hair: 'long', hc: '#f0e8d0', eye: '#8ab8e8', top: 'robe', tc: '#f4f4f8', trim: '#e8c860', bottom: 'long', bc: '#d8e0ea', cape: '#e8eef8', hat: 'veil', hatC: '#f4f4f8', eyeShape: 'sleepy', acc: ['necklace', 'staff'], gem: '#8ab8e8' } });
  add('edel', { name: '에델', color: '#d8e8ff', voice: 0.85, desc: '성녀 루미에를 지키는 백은 기사. 단정한 「~하오」 체로 명령을 읊조리지만, 창끝이 흔들릴 때마다 충성과 양심 사이에서 홀로 숨을 고른다. 누구보다 먼저 주군의 짐을 덜고 싶어 하는 고집스러운 방패다.', look: { gender: 'girl', hair: 'hime', hc: '#c8d0dc', eye: '#4a6ad8', eyeShape: 'sharp', top: 'armor', tc: '#e8eef8', trim: '#8ab8e8', bottom: 'pants', bc: '#9aa4ae', cape: '#4a6ad8', acc: ['pauldron', 'sword'], gem: '#8ad8ff' } });
  add('iska', { name: '이스카', color: '#bfe8ff', voice: 1.1, desc: '설원 성당의 눈먼 얼음 사제. 고요한 존댓말로 말하지만, 눈동자 대신 사람의 마음에서 번지는 빛의 결을 읽는다. 겉과 속이 다른 기도를 들을 때마다 지팡이 끝이 미세하게 얼어붙는다.', look: { gender: 'girl', hair: 'hime', hc: '#e8f4ff', eye: '#bfe8ff', skin: 'fair', top: 'robe', tc: '#c8d8f0', trim: '#8ab8e8', bottom: 'long', bc: '#a8b8d8', cape: '#a8c8e8', hat: 'band', hatC: '#e8f0ff', eyeShape: 'sleepy', blind: true, acc: ['necklace'], gem: '#bfe8ff' } });
  add('nive', { name: '니베', color: '#e8f4ff', voice: 1.5, desc: '화이트 설원에서 자란 당찬 꼬마. 코끝이 빨개져도 씩씩한 반말로 어른들의 걱정을 물리치며, 언젠가 눈보라 너머에 꽃이 피는 날을 보려고 매일 아침 눈사람에게 안부를 전한다.', look: { gender: 'girl', age: 'child', hair: 'bob', hc: '#8a6a4a', eye: '#4a8ad8', top: 'coat', tc: '#ff8a8a', trim: '#fff4f4', bottom: 'pants', bc: '#6a8ab0', hat: 'hood', hatC: '#ffffff' } });

  /* ── 그레이 ── */
  add('bolt', { name: '강철공 볼트', color: '#c8d0dc', voice: 0.7, desc: '사천왕 · 회색의 자리. 봉납탑을 설계한 천재 기공사로, 「쓸데없는 말은 연료 낭비다」라는 건조한 반말이 입버릇이다. 그러나 색을 잃은 세상에서 로봇 딸 세피아의 회로만큼은 누구보다 서툴고 따뜻하게 매만진다.', look: { age: 'old', hair: 'short', hc: '#8a8a8a', beard: '#7a7a7a', eye: '#8ab8d8', eyeShape: 'sharp', top: 'vest', tc: '#5a6478', trim: '#c8c8d8', bottom: 'pants', bc: '#3a3a44', hat: 'goggles', build: 'broad', acc: ['pauldron'] } });
  add('sepia', { name: '세피아', color: '#ffc890', voice: 1.3, desc: '볼트가 만든 자동인형 소녀 N-07. 또박또박한 평서체로 감정을 학습하는 중이며, 잿빛 공방 밖 진짜 색채를 두 눈으로 보고 싶어 한다. 폐기 명령 뒤에서도 낡은 녹음 기록을 차마 지우지 못한다.', look: { gender: 'girl', hair: 'bob', hc: '#c8d0dc', eye: '#ffb86a', eyeBig: true, skin: 'ash', top: 'dress', tc: '#e88a5a', trim: '#c8d0dc', bottom: 'skirt', bc: '#8a96aa', ribbon: '#c8d0dc', robot: true, acc: ['necklace'], gem: '#ffb86a' } });

  /* ── 블랙 ── */
  add('midnight', { name: '미드나잇', color: '#e8d0ff', voice: 0.9, look: { kind: 'cat' }, desc: '실크해트를 비스듬히 쓴 밤의 정보상. 느긋하고 능청스러운 반말로 대륙의 뒷소식을 거래한다. 천 년을 살았다는 소문만큼이나 비밀이 많지만, 어린 아이들이 우는 밤엔 공짜로 등불 길을 알려 준다.' });
  add('nocturne', { name: '그림자 녹턴', color: '#b8a8d8', voice: 0.78, desc: '사천왕 · 검정의 자리. 카이론의 그림자로 살아온 침묵의 검사. 감정 없이 낮게 끊는 말투 속에 「아이들을 지켜라」는 낡은 명령 하나가 뼛속까지 박혀 있어, 어둠이 걷히는 것을 두려워하면서도 내심 기다린다.', look: { hair: 'long', hc: '#1a1626', eye: '#b87aff', eyeShape: 'sharp', skin: 'pale', top: 'coat', tc: '#2a2440', trim: '#8a1a3a', bottom: 'pants', bc: '#1a1626', boots: '#161220', cape: '#1a1626', mask: true, hatC: '#1a1626', acc: ['pauldron', 'sword'], gem: '#b87aff' } });
  add('lyra', { name: '리라', color: '#c8a8ff', voice: 1.2, desc: '밤낮없이 여관을 떠도는 음유시인. 부드러운 존댓말과 서정적인 가락 속에 세상이 숨긴 진실을 한 소절씩 끼워 넣는다. 웃는 얼굴 뒤로 차마 부르지 못한 아버지의 이름을 류트 줄 끝에 감춰 두었다.', look: { gender: 'girl', hair: 'long', hc: '#2a2440', eye: '#b87aff', eyeShape: 'droopy', skin: 'pale', top: 'coat', tc: '#3a2a50', trim: '#c8a8ff', bottom: 'skirt', bc: '#2a1a3a', cape: '#2a1a40', acc: ['lute', 'earring', 'flower'], flowerC: '#c8a8ff', gem: '#b87aff', ribbon: '#c8a8ff', mole: 2 } });

  /* ── 알록달록 ── */
  add('pyros', { name: '피로스 박사', color: '#ffa0d0', voice: 1.05, desc: '사십 해째 로켓 「무한호」를 깎아 온 폭발 발명가. 호쾌하고 들뜬 반말로 실패작을 「위대한 오차」라 부르며 웃지만, 하늘 너머 닿지 못한 누군가의 소식을 기다리는 고집만은 한 번도 식지 않았다.', look: { age: 'old', hair: 'messy', hc: '#3a2a2a', beard: '#3a2a2a', eye: '#d85a8a', top: 'coat', tc: '#f4f4f4', trim: '#ffd84a', bottom: 'pants', bc: '#5a5a8a', hat: 'goggles', acc: ['scarf'], scarfC: '#ff7a9a' } });
  add('bomba', { name: '봄바', color: '#ffe0a0', voice: 1.4, desc: '피로스 박사의 열혈 조수. 그을린 얼굴로 빠른 존댓말과 탄성을 쏟으며 불꽃을 나른다. 허둥대다가도 정작 계산이 틀리면 가장 먼저 화약을 끌어안고 박사님을 감싸는 속 깊은 꼬마 기술자다.', look: { age: 'child', hair: 'spiky', hc: '#ff8a3a', eye: '#3ad8a8', top: 'tunic', tc: '#5ae8a8', trim: '#fff4a8', bottom: 'shorts', bc: '#3a3a8a', hat: 'goggles', ahoge: true } });

  /* ── 하늘 ── */
  add('stella', { name: '스텔라', color: '#8af0ff', voice: 1.2, look: { kind: 'ai' }, desc: '하늘 정거장을 지켜 온 고독한 인공지능. 정확한 경어와 수치로 대화를 시작하지만, 사백 년 가까운 대기 시간 끝에 마침내 사람의 목소리를 듣고서야 오래 미뤄 둔 질문을 꺼낼 용기를 얻는다.' });

  /* ── 새 인물 (v3) ── */
  add('cassian', { name: '카시안', color: '#ff8a9a', voice: 0.95, desc: '카이론의 마지막 제자. 열일곱에 기사단 부단장 자리를 마다했다. 절제된 예법 너머로, 성광세에 대한 균열이 조용히 번져 간다.',
    look: { hair: 'side', hc: '#262a40', eye: '#e03a4a', eyeShape: 'sharp', skin: 'fair', top: 'coat', tc: '#1e2438', trim: '#e8c048', bottom: 'pants', bc: '#1a1a28', boots: '#1a1420', cape: '#8a1a2a', acc: ['sword', 'pauldron'], gem: '#e03a4a', faceShape: 'slim' } });
  add('graus', { name: '그라우스', color: '#c8a0a0', voice: 0.62, desc: '성광 기사단 부단장. 문서 위 숫자를 사랑하며, 그 숫자 사이에서 사람들의 숨을 조금씩 도려낸다.',
    look: { hair: 'slick', hc: '#5a4a44', eye: '#9a8a7a', eyeShape: 'sharp', scar: true, skin: 'light', top: 'armor', tc: '#4a4a5a', trim: '#8a1a2a', bottom: 'pants', bc: '#2a2a32', boots: '#201a20', cape: '#3a0a1a', build: 'broad', beard: '#5a4a44', acc: ['pauldron'], gem: '#a82a3a' } });

  /* ── 괴물 · 그림자 ── */
  add('blacksun', { name: '흑점', color: '#ff5a7a', voice: 0.4, look: { kind: 'shade' }, desc: '세상의 빛과 이름을 집어삼키며 떠도는 심연의 덩어리. 목소리는 없으나, 그 안에서 오래전 삼켜진 사람들의 울음이 겹겹이 새어 나온다.' });
  add('hollowking', { name: '빈 왕', color: '#bfe8ff', voice: 0.45, look: { kind: 'armor' }, desc: '은빛 광맥 최심부 왕좌를 지키는 텅 빈 갑옷. 쇳소리 섞인 고어체로 왕국의 영광을 되뇌지만, 정작 투구 안에는 아무것도 남지 않은 지 오래다.' });
  add('treant', { name: '속삭임의 나무 정령', color: '#b8e8a0', voice: 0.5, look: { kind: 'spirit' }, desc: '천 년 넘게 숲의 바람과 주민들의 비밀을 들어 온 고목의 정령. 느릿하고 둥근 고어체로 말을 건네며, 인간이 잊은 약속을 나이테마다 묵묵히 새겨 둔다.' });

  /* ── 이름 없는 사람들 (모습만) ── */
  const FOLK = {
    farmer: { hair: 'short', hc: '#5a3a1a', top: 'vest', tc: '#8a9a4a', bottom: 'pants', bc: '#5a4a3a', hat: 'straw' },
    farmerw: { gender: 'girl', hair: 'braid', hc: '#6a4a2a', top: 'dress', tc: '#c8a860', bottom: 'long', bc: '#6a5a3a', hat: 'straw' },
    kid: { age: 'child', hair: 'short', hc: '#4a3a2a', top: 'tunic', tc: '#e8c84a', bottom: 'shorts', bc: '#4a6a9a' },
    kidg: { gender: 'girl', age: 'child', hair: 'twin', hc: '#5a3a2a', top: 'dress', tc: '#8ad0ff', bottom: 'skirt', bc: '#4a6a9a' },
    oldm: { age: 'old', hair: 'bald', beard: '#d8d8d0', top: 'robe', tc: '#8a7a6a', bottom: 'pants', bc: '#4a3a2a' },
    oldw: { gender: 'girl', age: 'old', hair: 'bun', hc: '#d8d0d0', top: 'dress', tc: '#a86a8a', bottom: 'long', bc: '#5a4a5a' },
    smith: { hair: 'short', hc: '#2a1a1a', skin: 'tan', top: 'vest', tc: '#6a3a2a', bottom: 'pants', bc: '#2a2a2a', build: 'broad' },
    guard: { hair: 'short', hc: '#3a2a2a', top: 'armor', tc: '#7a7a90', trim: '#c8c8d0', bottom: 'pants', bc: '#3a3a4a', hat: 'helm', hatC: '#9a9ab0' },
    knight: { hair: 'short', hc: '#3a3a3a', top: 'armor', tc: '#8a8aa8', trim: '#e8c860', bottom: 'pants', bc: '#4a4a5a', hat: 'helm', hatC: '#9a9ab8', cape: '#7a2a3a', eyeShape: 'sharp' },
    sailor: { hair: 'messy', hc: '#2a2a2a', skin: 'tan', top: 'tunic', tc: '#f4f4f4', trim: '#2a3a6a', bottom: 'pants', bc: '#2a3a6a', acc: ['scarf'], scarfC: '#2a3a6a' },
    scholar: { gender: 'girl', hair: 'long', hc: '#3a2a4a', top: 'robe', tc: '#3a5a8a', bottom: 'long', bc: '#2a3a5a', glasses: true, acc: ['book'] },
    merchant: { hair: 'short', hc: '#1a1a1a', skin: 'tan', top: 'coat', tc: '#c8903a', trim: '#e8d0a0', bottom: 'pants', bc: '#6a4a2a', hat: 'hood', hatC: '#e8d0a0' },
    merchantw: { gender: 'girl', hair: 'long', hc: '#1a1a1a', skin: 'brown', top: 'dress', tc: '#e8a040', bottom: 'long', bc: '#8a3a2a', acc: ['earring'] },
    mage: { gender: 'girl', hair: 'wavy', hc: '#6a4a9a', top: 'robe', tc: '#6a4a9a', bottom: 'long', bc: '#3a2a5a', hat: 'witch', hatC: '#3a2a5a' },
    student: { hair: 'neat', hc: '#4a3a6a', top: 'coat', tc: '#5a4a8a', trim: '#e8c860', bottom: 'pants', bc: '#2a2a3a' },
    clown: { hair: 'messy', hc: '#ff7a7a', top: 'coat', tc: '#7ab8ff', trim: '#ffd84a', bottom: 'pants', bc: '#ffd84a' },
    nun: { gender: 'girl', hair: 'long', hc: '#e8e0d0', top: 'robe', tc: '#e8eef8', bottom: 'long', bc: '#c8d0e0', hat: 'veil', hatC: '#e8eef8' },
    miner: { hair: 'short', hc: '#3a2a1a', top: 'vest', tc: '#6a5a3a', bottom: 'pants', bc: '#3a3a3a', hat: 'helm', hatC: '#e8c048' },
    mech: { hair: 'messy', hc: '#5a5a5a', top: 'vest', tc: '#6a6a70', bottom: 'pants', bc: '#3a3a3a', hat: 'goggles' },
    nightw: { gender: 'girl', hair: 'hime', hc: '#2a2438', skin: 'pale', top: 'dress', tc: '#3a3450', trim: '#b87aff', bottom: 'long', bc: '#1a1626' },
    nightm: { hair: 'slick', hc: '#1a1626', skin: 'pale', top: 'coat', tc: '#2a2438', trim: '#ffd86a', bottom: 'pants', bc: '#1a1626' },
    inventor: { hair: 'spiky', hc: '#5ae8a8', top: 'coat', tc: '#ff8a5a', bottom: 'pants', bc: '#5a5ae8', hat: 'goggles' },
    dawn: { hair: 'messy', hc: '#8a3a2a', top: 'coat', tc: '#5a3a2a', trim: '#ffa87a', bottom: 'pants', bc: '#2a2a32', acc: ['scarf'], scarfC: '#ff7a4a' },
    dawnw: { gender: 'girl', hair: 'pony', hc: '#3a2a1a', top: 'coat', tc: '#5a3a2a', trim: '#ffa87a', bottom: 'pants', bc: '#2a2a32', acc: ['scarf'], scarfC: '#ff7a4a' },
  };

  function get(id) { return C[id] || null; }
  function name(id) { const c = C[id]; return c ? c.name : id; }
  function color(id) { const c = id && C[id]; return c ? c.color : null; }
  function voice(id) { const c = C[id]; return c ? c.voice : 1; }
  /** 만난 사람 (깃발 met:id) */
  function met() { const s = G.state; return Object.values(C).filter((c) => s.flags['met:' + c.id]); }
  function folk(k, extra) { return Object.assign({}, FOLK[k] || FOLK.farmer, extra || {}); }

  G.cast = { C, get, name, color, voice, met, folk, FOLK };
})();
