/* 결말 여덟: 재 · 되풀이 · 새벽 · 둥지 · 나눔 · 속죄 · 밤 · 잔광
   G.game.ending(id) — 검은 화면 위에 결말 장면(글) → 사람들의 그 뒤 → 만든 이 → 모은 결말 → 처음 화면으로.
   사람들의 그 뒤는 지금까지의 선택(깃발)을 따라 문장이 바뀐다. */
(function () {
  'use strict';
  const G = globalThis.G;
  const S = () => G.state;
  const f = (k) => !!(G.state && G.state.flags[k]);
  const girl = () => S().gender === 'girl';
  const sib = () => (girl() ? '언니' : '누나');
  const nm = () => S().name || '아린';

  const ENDINGS = {
    ash: { no: 1, title: '재', sub: '모든 빛을 태워, 배고픔을 끝냈다', col: '#9a9aa8', music: 'sad',
      slides: () => [
        '봉납탑들이 천 년 동안 그러모은 빛이 수정을 꿰뚫고 밤하늘로 치솟았다.\n흑점은 타들어 갔다. 비명도 없이. 배고프다는 마지막 속삭임도 남기지 못한 채.',
        '그리고 세상의 빛도 그 불꽃을 따라 함께 탔다.\n그날 밤, 대륙의 모든 등불이 숨을 거두었다. 이튿날 아침 해는 떠올랐지만 — 그 빛에는 아무 색도 없었다.',
        '그래도 사람들은 살아남았다. 더는 빛바램으로 쓰러지는 이도 없었다. 바랠 빛 자체가 남지 않았으니까.\n잿빛 땅 그레이의 사람들이 가장 먼저 웃으며 적응했다. 사백 년이나 먼저 겪어 본 어둠이었으니까.',
        '카이론은 재처럼 바랜 하늘을 오래도록 올려다보았다.\n「계산은 틀리지 않았다.」\n그 말끝이 작게 갈라졌다. 그는 그날 이후 다시는 아무것도 세지 않았다.',
        nm() + '의 앞머리는 이제 온통 하얗다. 아니, 회색이다. 세상의 모든 것이 회색으로 가라앉았으니까.\n토리아는 여전히 날지 못한다. 그래도 매일 아침 지붕에 올라가 날개를 편다. 「언젠가, 색이 돌아오면 말이야.」',
        '재는 묵혀 두면 거름이 된다고 할머니가 그랬다. 겨울을 견디고 봄이 오면, 정말 그런지 알게 될 것이다.',
      ] },
    repeat: { no: 2, title: '되풀이', sub: '엄마 대신, 내가 그릇이 되었다', col: '#8ab8ff', music: 'requiem',
      slides: () => [
        '흑점을 가슴으로 삼켰다. 뼈가 시릴 만큼 차가웠고, 곧 숨이 막힐 만큼 배가 고팠다.\n수정이 천천히 다시 닫혔다. 이번엔 그 투명한 얼음 안에 ' + G.u.josa(nm(), '이/가') + ' 갇혀 있었다.',
        '세린은 열여섯 해 만에 수정 밖으로 걸어 나왔다. 걸음마를 막 다시 배우는 사람처럼 비틀거리다, 이내 차가운 수정에 이마를 대고 어깨를 들썩였다.',
        '카이론은 새 기록부를 펼쳤다. 첫 줄에 천천히 적었다. 「그릇 — 내 아이.」\n평생 처음으로 적어 넣은 두 글자. 그는 그 잉크가 마르기도 전에 펜을 부러뜨렸다.',
        (f('lyra_sister') ? '리라는 천휘에 남았다. 날마다 수정 곁에 기대어 노래를 부른다. 「두 개의 등불이 있었네」. 가사의 끝 구절을 또 고쳤다. 「하나는 수정 속에, 하나는 그 곁에.」' : '밤이 깊으면 누군가 천휘의 수정 곁에서 나직이 노래한다는 소문이 대륙 끝까지 번졌다.'),
        '토리아는 수정 앞에서 기다리기로 했다. 하늘다람쥐가 그렇게 긴 세월을 사느냐고? 아홉째 위계에서 멈춰 버린 다람쥐니까, 기다리는 법쯤은 이미 알고 있었다.',
        '천 년 뒤, 누군가 또 이 차가운 수정 앞에 설 것이다. 그때 그 아이는 우리가 못 찾은 답을 찾아낼까.\n…되풀이는 끝나지 않았다. 다만, 조금 더 뒤로 미루어졌을 뿐.',
      ] },
    dawn: { no: 3, title: '새벽', sub: '탑을 거꾸로 돌려, 빛을 사람들에게 돌려주었다', col: '#ffa87a', music: 'epic',
      slides: () => [
        '역류 장치가 천둥처럼 돌기 시작했다. 대륙 전역의 봉납탑이 한꺼번에 거꾸로 울었다.\n천 년 동안 갇혀 있던 성광이 첫눈처럼, 불꽃처럼, 길고 긴 새벽처럼 온 땅으로 흩어졌다.',
        '흑점은 흩어진 빛을 쫓아가지 않았다. 쫓아갈 자리가 없었다. 가장 눈부신 한 점이 사라져 버렸으니까.\n흑점은 천천히 몸을 오므리더니, 이내 밤하늘의 평범한 어둠 속으로 스며들었다.',
        '새벽단은 이튿날 남아 있던 모든 탑의 핵을 뽑아냈다. 레아는 그 쇠를 녹여 커다란 종을 주조했다. 종의 둘레에는 한 줄이 새겨졌다. 「새벽은 기어이 온다.」',
        '루드는 두꺼운 새 대장을 만들었다. 표지 제목은 「돌려준 빛」. 이제 그는 매일 밤 숫자를 센다. 빼는 숫자가 아니라, 늘어나고 돌아오는 숫자만.',
        '카이론은 천년성 문을 제 발로 걸어 나와 레아 앞에 섰다. 레아는 한참이나 그 지친 얼굴을 들여다보다가, 짧게 말했다.\n「새벽은 누구한테나 와. 당신한테도.」',
        '토리아는 그날 아침, 공중에 흩어지던 빛 한 방울을 날개 끝에 받았다. 그리고 — 몸이 떠올랐다. 한 뼘, 곧 두 뼘.\n「진짜야! 바람이 날 들어 올려! 나, 정말 날고 있어!」',
      ] },
    nest: { no: 4, title: '둥지', sub: '규칙을 바꿔, 탑을 둥지로 만들었다', col: '#8ab8ff', music: 'epic',
      slides: () => [
        '역류 장치가 묵직하게 맞물려 돌았다. 카시안이 기사단 전원에게 명을 내렸다.\n「오늘부터 봉납탑은 빛을 거두지 않는다. 나눈다.」',
        '탑들은 헐리지 않았다. 대신 흐름이 거꾸로 뒤집혔다. 병들고 지친 마을에 성광을 보내는 따뜻한 둥지가 되었다. 그해 겨울부터 빛바램병 환자가 눈에 띄게 줄었다.',
        '흑점은 모여들 자리를 잃고 흩어졌다. 스텔라의 관측 일지에는 이렇게 남았다. 「접근 속도 0. 이튿날부터 음수.」',
        '카이론은 챔피언의 자리를 내려놓았다. 새 챔피언을 뽑는 자리에서 카시안의 이름이 불렸으나 그는 고개를 저었다. 대신 「감찰관」으로 남겠다고 했다. 문서의 숫자 한 줄마다 사람의 이름을 적어 넣는 일이었다.',
        '고르디는 「정직한 기사」 훈장을 받았다. 하지만 그 훈장을 서랍에 넣어 두고는, 그린 마을로 돌아가 서툰 솜씨로 감자를 캤다.',
        '토리아는 둥지가 된 그린 마을 탑 꼭대기에서 날개를 펼쳤다. 바람이 불었다. 두려웠던 허공이 등을 부드럽게 받쳤다. 규칙대로라면 다람쥐는 못 난다. 하지만 그날, 규칙이 바뀌었다.',
      ] },
    share: { no: 5, title: '나눔', sub: '배고픈 그릇들에게도, 한 입씩', col: '#fff4c8', music: 'ending',
      slides: () => [
        '역류 장치가 조용히 회전했다. 대륙으로 흩어지는 빛을 향해 속삭였다.\n「조금만. 한 방울만. 저기, 오랫동안 배고팠던 사람들에게도.」',
        '대륙 곳곳에서 사람들이 창가에 등불을 내걸었다. 마리엔이, 볼칸이, 루체가, 참새들이, 학원생들이, 에델과 루미에가, 볼트와 세피아가, 등불 거리의 칸델이.\n누구의 빛도 바래지 않을 만큼, 딱 한 방울씩.',
        '흑점 깊숙이 갇혀 있던 목소리들이 하나둘 잦아들었다. 금빛 머리의 소년이 먼저. 612년의 여자가 그다음.\n「…이제, 배불러.」\n이내 흑점은 산산이 부서져 별이 되었다. 수천 개의 작은 별. 비로소 채워진 그릇들이었다.',
        '수정이 금 가며 열렸다. 세린이 걸어 나왔다. 카이론이 숨도 고르지 않고 달려갔다. 천 년의 성광을 독차지한 불멸의 패자가, 그 앞에서 발이 엉켜 넘어졌다.\n세린이 눈물 어린 얼굴로 웃었다. 「여전히 그 원부 끼고 다녔지? 바보.」',
        (f('lyra_sister') ? '리라는 태어나 처음으로 엄마 앞에 서서 노래를 불렀다. 숨겨 두었던 가사를 원래대로 되돌렸다.\n「두 개의 등불이 있었네 / 둘 다 집으로 돌아왔네.」' : '영원한 밤이 머물던 블랙의 하늘에, 마침내 첫 해가 떠올랐다.'),
        '그린 마을 참나무 아래. 에벨린 할머니가 문지방에 기대어 서 있었다.\n「…오늘도 한 겹 더 자랐나?」\n토리아가 바람을 타고 떠올랐다. 아홉째 위계에서 그렇게 오래 묶여 있던 다람쥐가, 세린이 열여섯 해 전 맡겨 둔 빛을 돌려받고 힘차게 날갯짓했다.\n「이제야 알겠어. 나는 못 나는 게 아니라, 잠시 빌려줬던 거였어.」',
      ] },
    atone: { no: 6, title: '속죄', sub: '계산이 부른 것을, 계산한 사람이 끝냈다', col: '#e8c048', music: 'requiem',
      slides: () => [
        '카이론이 조용히 앞으로 나섰다. 망토를 고쳐 잡는 손이 처음으로 떨리지 않았다.\n「내 계산이 부른 재앙이다. 끝내는 것도 내 몫이다.」',
        '불멸의 패자는 흑점을 베지 않고 두 팔로 안았다. 삼키지 않았다. 세린이 그랬던 것처럼, 온몸으로 끌어안았다. 천 년 동안 그가 짊어졌던 성광이 굶주린 어둠을 한 줌씩 채워 나갔다.',
        '「세린. 이번엔 내가 안고 있을게. 애들을 부탁해.」\n수정이 소리 없이 닫혔다. 그 안에 카이론이 서 있었다. 처음으로, 아무것도 세지 않는 평온한 얼굴로.',
        '세린은 수정 앞에 매일 새 꽃을 놓는다. 그린의 흙을 퍼 와 직접 가꾼 꽃.' + (f('lyra_sister') ? ' 리라가 늘 그 곁에서 물뿌리개를 든다.' : ''),
        (f('c9_promise') ? '녹턴은 약속을 지켰다고 읊조렸다. 「해치지 않고, 멈추게 했다.」 그리고 천 년 만에 처음으로 깊은 잠에 들었다. 꼬박 사흘 동안.' : '녹턴은 천휘에 남아 수정을 지킨다. 이번엔 뒤쫓는 그림자가 아니라, 그 사람 곁을 지키는 벗으로.'),
        '흑점은 아주 천천히 줄어들고 있다. 스텔라의 계산으로는 이백십이 년. 카이론은 숫자가 지겹다고 했지만, 어쩌면 이번 숫자만큼은 마음에 들어 할 것이다.',
      ] },
    night: { no: 7, title: '밤', sub: '흑점을 밤 속에 숨겼다. 아무도 모르게', col: '#b87aff', music: 'dream',
      slides: () => [
        '역류 장치가 돌자 흩어지는 빛 사이로 미드나잇이 뛰어내렸다. 고양이의 이빨이 흑점의 꼬리를 덥석 물었다.\n「고양이는 원래 쥐를 좋아하지. 오래 굶은 쥐라면 더더욱.」',
        '흑점은 영원한 밤이 내린 블랙으로 조용히 숨어들었다. 그곳은 본디 빛이 모이지 않는 땅. 굶주림을 자극할 불빛이 없으니, 흑점은 그 어둠 속에 몸을 말고 곤히 잠들었다.',
        '대륙의 나머지 땅은 환하게 밝아졌다. 봉납탑은 멎었고, 빛은 사람들에게 돌아갔다. 아무도 흑점이 어디로 사라졌는지 모른다. 밤의 사람들만 안다. 밤은 원래 비밀을 잘 지킨다.',
        (f('lyra_sister') ? '리라는 블랙의 새 성주가 되었다. 성 꼭대기 창가에 앉아 매일 밤 잠든 흑점에게 자장가를 불러 준다. 에벨린 할머니에게서 이어받은 오래된 노래였다.' : '밤의 성 꼭대기에서는 지금도 밤마다 나직한 자장가가 흘러나온다고 한다.'),
        '녹턴은 무거운 가면을 벗어 던지고 등불 거리의 등불지기가 되었다. 칸델 할아버지는 그제야 드디어 퇴근해 집으로 돌아갔다.',
        '토리아는 밤하늘을 자유롭게 누빈다. 어둠 속에서만 날개를 펴는 다람쥐.\n「낮에 날면 다 쳐다본단 말이야. 밤바람이 훨씬 시원해.」',
      ] },
    glow: { no: 8, title: '잔광', sub: '배고픈 그릇은, 전부를 주었다', col: '#ffffff', music: 'requiem',
      slides: () => [
        '역류 장치가 돌아가자, 흩어지는 빛 물결 속에 ' + nm() + '의 빛도 자연스럽게 섞여 들었다. 조금만 내어 주려 했다. 그런데 — 멈출 수가 없었다.\n배고픈 그릇은 나누는 법조차 이토록 굶주리게 배운다.',
        '흑점은 마침내 가득 채워졌다. ' + nm() + '의 전부를 머금고. 그날 밤하늘에 유난히 맑은 작은 별 하나가 새로 태어났다.',
        G.u.josa(nm(), '은/는') + ' 살아남았다. 가장 낮은 첫째 위계로. 백광이 한 방울도 남지 않은 평범한 아이가 되었다. 하얗게 바랬던 앞머리는 다시 따뜻한 갈색으로 돌아왔다.',
        '가끔 밤하늘의 그 별을 올려다보면 까닭 없이 배가 조금 고파진다. 그럴 때면 토리아가 말없이 도토리를 밀어 준다. 두 개. 아니, 세 개.',
        '토리아는 날 수 있게 되었다. 순백의 광휘가 마지막으로 흩어지던 날, 따뜻한 바람이 그 작은 날개 밑을 받쳐 올렸다.\n「…네가 준 거야. 맨 마지막에. 다 알아.」',
        '잔광. 해가 진 뒤에도 하늘 끝에 오래 남아 길을 비추는 빛. 사람들은 그 빛을 등불 삼아 저마다 집으로 돌아간다.',
      ] },
  };

  /** 사람들의 그 뒤: 만난 사람만, 선택에 따라 */
  function fates(id) {
    const s = S(), out = [];
    const met = (k) => f('met:' + k);
    const add = (who, text) => out.push({ who, text });
    add('evelyn', id === 'repeat' ? '에벨린 할머니는 침대 밑 상자를 다시 닫았다. 「또 16년이가.」' : '에벨린 할머니는 침대 밑 상자를 드디어 비웠다. 안에는 세린이 남긴 편지 한 통. 「엄마, 우리 애가 오면 이거 줘.」');
    if (met('noah') || f('c1_dew_given')) add('noah', f('noah_herb') ? '노아는 봄에 퇴원했다. 머리칼 끝이 조금 갈색으로 돌아왔다. 설화초를 화분에 키운다.' : f('noah_own') ? '노아는 봄에 퇴원했다. 손끝이 따뜻하다. 「' + (girl() ? '누나' : '형아') + '가 준 빛이 아직 여기 있어.」' : f('noah_lumie') ? '노아는 살았다. 성녀님의 마지막 빛으로. 커서 의사가 되겠다고 한다. 빛 말고 약으로 고치는.' : '노아는 그린 마을 창가에서 하늘을 본다. 매일 조금씩 나아진다.');
    if (met('cassian')) add('cassian', (s.bond.cassian || 0) >= 3 ? '카시안은 칼을 내려놓지 않았다. 대신 칼끝이 향하는 곳을 바꿨다. 「기록 한 줄마다 얼굴을 떠올리는 사람」이 되었다.' : '카시안은 기사단에 남았다. 가끔 블루 부두에 가서 바다를 본다. 누군가와 겨뤘던 자리.');
    if (met('rud') || met('lea')) add('rud', s.flags.route_lock === 'dawn' ? '레아와 루드는 새벽단을 해산하고 「새벽 조합」을 만들었다. 광부와 농부와 아이들의 조합.' : '루드는 레드 광산의 원부를 맡았다. 동생들이 약을 사러 가는 길이 짧아졌다.');
    if (met('viola')) add('viola', '비올라는 세린의 기록 스물다섯을 모두 깼다. 스물여섯째 기록은 자기가 만들었다. 「여명의 아이에게 과녁 대결 이기기」. 아직 도전 중.');
    if (met('lumie')) add('lumie', f('noah_lumie') ? '루미에의 빛은 다했다. 이제 그녀는 약탕기 앞에 선다. 설화초를 달이며, 서툴게 웃는다.' : '루미에는 기도를 바꿨다. 「빛을 바치는 자는 복되다」 대신 「빛을 나누는 자는 배부르다」.');
    if (met('edel')) add('edel', '에델은 투구를 창고에 넣었다. 대성당 종은 이제 매주 울린다. 기쁠 때 치는 종.');
    if (met('bolt')) add('bolt', '볼트는 탑 도면을 난로에 넣었다. 세피아는 색 표본 병의 마지막 칸을 채웠다. 하늘색. 「예쁘다.」');
    if (met('rolo')) add('rolo', '롤로의 새 공연 「색은 나눌수록」은 무지개 서커스 최장기 공연이 되었다. 분장은 안 한다.');
    if (f('orhan_done')) add('luce', '루체의 아빠는 봄에 블루 등대로 돌아왔다. 눈은 보이지 않지만, 등불 냄새로 집을 찾았다.');
    if (met('goldy')) add('goldy', f('goldy_promise') ? '골디는 하늘 이야기를 들었다. 금화 삼만 닢어치였다고 한다. 「공짜는 없어. …그래도 이번엔 싸게 샀군.」' : '골디는 참새단에게 가게 하나를 내주었다. 이름은 「외상 사절」. 외상은 된다.');
    if (met('pyros')) add('pyros', '피로스는 제413안을 그리고 있다. 「하늘에서 내려오는 로켓」. 봄바가 벌써 폭탄을 채웠다.');
    if (met('stella')) add('stella', f('stella_promise') ? '스텔라에게 매달 하늘 이야기가 도착한다. 무한호 편으로. 스텔라는 그걸 기록하지 않는다. 그냥 듣는다.' : '스텔라는 여전히 하늘을 본다. 이제 혼자가 아니다. ' + (f('c11_woke') ? '깨어난 여덟 사람이 창가에 의자를 놓았다.' : '캡슐 속 여덟이 곧 깨어날 것이다.'));
    if (met('midnight')) add('midnight', '미드나잇은 천 년 치 외상 문서를 태웠다. 「이제 받을 사람이 없거든. 아니, 다 받았거든.」');
    if (f('met:graus') || f('c1_tower')) add('graus', id === 'share' ? '그라우스는 흰 방에서 깨어났다. 숫자를 하나부터 다시 센다. 가끔 셈을 틀리고, 틀리면 웃는다.' : '그라우스는 천년성의 흰 방에서 매일 숫자를 센다. 하나부터. 아무도 그 숫자를 대장에 적지 않는다.');
    if (f('c1_grip')) add('hero', '그날 장롱 앞에서 끝내 놓지 않았던 손은, 마지막까지 누군가의 손을 잡아 주었다.');
    else if (f('c1_ask')) add('hero', '세상에서 가장 어려운 질문들을 멈추지 않고 물었던 눈이, 결국 답 없는 천 년에 틈을 냈다.');
    else if (f('c1_hide')) add('hero', '숨기는 법을 먼저 배웠던 아이는, 가장 밝은 빛을 품은 채로도 조용히 세상을 지켰다.');
    if (f('hugged_mirror')) add('viola', '비올라는 거꾸로 선 탑 입구에 「기록 스물넷 — 안아 주기」라는 팻말을 새로 달았다. 그 아래 작게, 「누군가 해냈다.」');
    if (f('told_toria_scared')) add('toria', '무섭다고 말할 수 있었던 밤 덕분에, 토리아는 끝까지 용감한 척하지 않아도 되었다. 그냥 옆에 있었다.');
    if (f('ens:compass_luce')) add('luce', '루체가 제 손으로 닦은 나침반은 등대 창가에 놓여 있다. 가끔씩 바다 대신 하늘을 가리킨다.');
    if (f('abyss_chalice_broke')) add('lyra', '그림자 성배가 부서진 자리에서, 밤의 도시에 처음으로 보랏빛 꽃 한 송이가 피었다.');
    for (const fn of G.story.moreFates || []) fn(id, add, out);   // 숨은 이야기로 이어진 사람들
    return out;
  }

  /* ───────── 화면 ───────── */
  function el(tag, css, html) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; return e; }
  const rich = (t) => String(t).replace(/\[(y|r|b|p|w|g|s)\]/g, (m, k) => '<span style="color:' + ({ y: '#ffe07a', r: '#ff8a9a', b: '#8ac8ff', p: '#d8a8ff', w: '#ffffff', g: '#9ae8a8', s: '#b8b0c8' }[k]) + '">').replace(/\[\/\]/g, '</span>').replace(/\n/g, '<br>');
  function waitKey(min, max) {
    return new Promise((res) => {
      let t = 0;
      G.script.frames((dt) => { t += dt; if (t > min && (G.input.pressed('confirm') || (G.ui.tapped && G.ui.tapped()))) { G.input.eat && G.input.eat('confirm'); return true; } return t > max; }).then(res);
    });
  }
  function saveEnding(id) {
    try { const k = 'lvup3_endings'; const o = JSON.parse(localStorage.getItem(k) || '{}'); o[id] = Date.now(); localStorage.setItem(k, JSON.stringify(o)); return o; } catch (e) { return { [id]: 1 }; }
  }
  G.game = G.game || {};
  G.game.ending = async function (id) {
    const E = ENDINGS[id] || ENDINGS.share;
    const stage = document.getElementById('stage');
    const ov = el('div', 'position:absolute;inset:0;z-index:60;background:#05040a;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;color:#e8e4f0;font-family:var(--disp),Galmuri11,sans-serif;opacity:0;transition:opacity 1.2s');
    stage.appendChild(ov);
    await new Promise((r) => setTimeout(r, 30)); ov.style.opacity = '1';
    await new Promise((r) => setTimeout(r, 1200));
    G.game.scene = 'ending';          // 결말 동안 세계는 멈춘다
    if (G.audio) { G.audio.stop(1.5); setTimeout(() => G.audio.music(E.music || 'ending'), 1600); }
    const box = el('div', 'max-width:40ch;line-height:1.9;font-size:15px;word-break:keep-all;transition:opacity .8s;opacity:0');
    ov.appendChild(box);
    const show = async (html, min, max) => { box.style.opacity = '0'; await new Promise((r) => setTimeout(r, 500)); box.innerHTML = html; box.style.opacity = '1'; await waitKey(min, max); };
    await new Promise((r) => setTimeout(r, 1400));
    await show('<div style="font-size:12px;letter-spacing:.5em;color:' + E.col + '">결말 ' + E.no + ' / ' + Object.keys(ENDINGS).length + '</div><div style="font-size:34px;margin:14px 0;color:#fff;text-shadow:0 0 18px ' + E.col + '">' + E.title + '</div><div style="font-size:13px;color:#b8b0c8">' + E.sub + '</div>', 1.5, 6);
    for (const t of E.slides()) await show(rich(t), 1.2, 9);
    // 사람들의 그 뒤
    const fs = fates(id);
    for (let i = 0; i < fs.length; i += 3) {
      const part = fs.slice(i, i + 3).map((x) => '<div style="margin:10px 0"><b style="color:' + (x.who === 'hero' ? '#fff4c8' : (G.cast.color(x.who) || '#fff')) + '">' + (x.who === 'hero' ? nm() : (G.cast.name(x.who) || '')) + '</b><br><span style="font-size:13px;color:#d8d0e8">' + rich(x.text) + '</span></div>').join('');
      await show('<div style="font-size:11px;letter-spacing:.4em;color:#8a82a0;margin-bottom:8px">그 뒤</div>' + part, 1.5, 12);
    }
    // 만든 이
    await show('<div style="font-size:12px;letter-spacing:.35em;color:#8a82a0">여명의 서약: 성광의 연대기</div><div style="font-size:22px;margin:10px 0;color:#fff">빛의 검과 무한의 그릇</div><div style="font-size:13px;line-height:2;color:#c8c0d8">이야기 · 그림 · 소리 · 코드<br>한 편의 연대기를, 손수 엮어<br><br>처음 품었던 서약 — 「끝없이 나아가는 빛처럼」<br>긴 밤을 함께 걸어 준 모든 이에게</div>', 2, 10);
    const got = saveEnding(id);
    const list = Object.values(ENDINGS).sort((a, b) => a.no - b.no).map((e2) => { const k2 = Object.keys(ENDINGS).find((kk) => ENDINGS[kk] === e2); return '<span style="display:inline-block;margin:4px 6px;padding:4px 10px;border:1px solid ' + (got[k2] ? e2.col : '#3a3448') + ';color:' + (got[k2] ? e2.col : '#4a4458') + ';border-radius:3px">' + (got[k2] ? e2.title : '？') + '</span>'; }).join('');
    await show('<div style="font-size:12px;letter-spacing:.4em;color:#8a82a0;margin-bottom:10px">찾은 결말 ' + Object.keys(got).filter((k2) => ENDINGS[k2]).length + ' / ' + Object.keys(ENDINGS).length + '</div><div style="max-width:36ch">' + list + '</div><div style="font-size:12px;color:#8a82a0;margin-top:18px">다른 선택은 다른 결말로 이어진다.<br>새벽 · 질서 · 밤 — 그리고 나눈 만큼, 삼킨 만큼.</div>', 2, 20);
    await show('<div style="font-size:26px;color:#fff">끝</div><div style="font-size:13px;color:#b8b0c8;margin-top:12px">오늘도, 여명은 열린다.</div>', 2, 8);
    S().flags['ended:' + id] = true; S().cleared = (S().cleared || 0) + 1;
    try { G.st.save(S(), true); } catch (e) { /* 저장 실패는 넘어간다 */ }
    ov.style.opacity = '0';
    await new Promise((r) => setTimeout(r, 1200));
    ov.remove();
    G.game.toTitle && G.game.toTitle();
  };
  G.story.ENDINGS = ENDINGS;
})();
