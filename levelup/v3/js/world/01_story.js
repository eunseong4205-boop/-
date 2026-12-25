/* 이야기 뼈대: 주인공 모습 · 목표 · 갑옷 11종 + 고등급 무기/세트 외형 연동 */
(function () {
  'use strict';
  const G = globalThis.G;
  const ST = G.story = G.story || {};

  function addAcc(look, a) {
    if (!look.acc.includes(a)) look.acc.push(a);
  }

  /** 주인공 모습: 성광 각성 가닥 + 갑옷 11종 + 고등급 무기/세트 착용 시 디테일 연동 */
  ST.heroLook = function (s) {
    s = s || {};
    const girl = s.gender === 'girl';
    const f = s.flags || {};
    const eq = s.equip || {};
    const look = girl
      ? { gender: 'girl', hair: 'pony', hc: '#6a4630', eye: '#3aa86a', eyeBig: true, top: 'tunic', tc: '#3a9a4a', trim: '#f0e6c8', bottom: 'skirt', bc: '#4a5a3a', boots: '#5a3a22', acc: ['scarf'], scarfC: '#f0e6c8', ribbon: '#f0e6c8', gem: '#6ae07a' }
      : { gender: 'boy', hair: 'messy', hc: '#6a4630', eye: '#3aa86a', top: 'tunic', tc: '#3a9a4a', trim: '#f0e6c8', bottom: 'pants', bc: '#4a5a3a', boots: '#5a3a22', acc: ['scarf'], scarfC: '#f0e6c8', ahoge: true, gem: '#6ae07a' };

    if (f.white_hair) look.streak = '#f4f0f8';
    if (f.hero_share) look.tc = '#4ab85a';

    // 갑옷 11종 외형 전부 반영 (중복 분기 제거)
    switch (eq.armor) {
      case 'ar_leather':
        look.top = 'vest'; look.tc = '#8a6a3a'; look.trim = '#e8d0a0'; look.boots = '#4e341e';
        break;
      case 'ar_chain':
        look.top = 'armor'; look.tc = '#a8b0bc'; look.trim = '#dde4f0'; look.boots = '#545a68'; look.gem = '#c8d8f0';
        break;
      case 'ar_heat':
        look.top = 'armor'; look.tc = '#c85a3a'; look.trim = '#ffd84a'; look.cape = '#7a2a1e'; look.boots = '#4a2418'; look.gem = '#ff8a3a';
        break;
      case 'ar_ranger':
        look.top = 'coat'; look.tc = '#2f6f44'; look.trim = '#d8e8a8'; look.cape = '#245234'; look.boots = '#4a321e'; look.gem = '#8ae87a';
        addAcc(look, 'quiver');
        break;
      case 'ar_scale':
        look.top = 'armor'; look.tc = '#3a8aa0'; look.trim = '#a8f0ff'; look.boots = '#285266'; look.gem = '#6ae8ff';
        break;
      case 'ar_cold':
        look.top = 'coat'; look.tc = '#e8eef8'; look.trim = '#8ab8e8'; look.cape = '#9ab8d8'; look.boots = '#4e5868'; look.gem = '#bfe8ff';
        break;
      case 'ar_mage':
        look.top = 'robe'; look.tc = '#5a44a8'; look.trim = '#ffd88a'; look.cape = '#3c2a7a'; look.boots = '#322452'; look.gem = '#d8a8ff';
        addAcc(look, 'necklace');
        break;
      case 'ar_shadow':
        look.top = 'coat'; look.tc = '#2a2440'; look.trim = '#b87aff'; look.cape = '#1a1626'; look.boots = '#181224'; look.gem = '#c49bff';
        break;
      case 'ar_knight':
        look.top = 'armor'; look.tc = '#e8eef8'; look.trim = '#8ab8e8'; look.cape = '#2f5aa8'; look.boots = '#6a7890'; look.gem = '#8ad8ff';
        addAcc(look, 'pauldron');
        break;
      case 'ar_star':
        look.top = 'coat'; look.tc = '#f8f4e0'; look.trim = '#ffd84a'; look.cape = '#4a6ad8'; look.boots = '#3a4a8a'; look.gem = '#fff4b0';
        addAcc(look, 'pauldron');
        addAcc(look, 'necklace');
        break;
      case 'ar_tunic':
      default:
        break;
    }

    // 고등급 무기 착용 시 외형 디테일 연동
    const sw = eq.sword, bw = eq.bow, sh = eq.shield;
    if (sw === 'sw_dawn' || sw === 'sw_light') {
      look.trim = '#ffd84a'; look.gem = '#fff8c8'; addAcc(look, 'sword');
      if (!look.cape) look.cape = '#4a6ad8';
    } else if (sw === 'sw_void') {
      look.gem = '#c49bff'; addAcc(look, 'sword');
      if (!look.cape) look.cape = '#241838';
    } else if (sw === 'sw_flame') {
      look.gem = '#ff9a5a';
    } else if (sw === 'sw_tide') {
      look.gem = '#8ad8ff';
    } else if (sw === 'sw_silver') {
      look.trim = '#dde8ff'; look.gem = '#e8f4ff';
    }
    if (bw === 'bw_dawn' || bw === 'bw_dragon' || bw === 'bw_star') {
      addAcc(look, 'quiver');
      if (bw === 'bw_dawn') look.gem = '#fff0a8';
      else if (bw === 'bw_dragon') look.gem = '#ff7a4a';
    }
    if (sh === 'sh_aegis') {
      look.trim = '#ffd84a'; addAcc(look, 'pauldron');
    }

    // 장비 세트 3피스 활성 시 상징 디테일 연동
    if (G.sets && typeof G.sets.activeList === 'function') {
      const sets = G.sets.activeList(s);
      for (const st of sets) {
        if (!st.active3) continue;
        if (st.id === 'dawn') { addAcc(look, 'pauldron'); look.trim = '#ffe066'; }
        else if (st.id === 'forge') { look.gem = '#ff7a3a'; }
        else if (st.id === 'paladin') { addAcc(look, 'pauldron'); look.gem = '#bfe8ff'; }
        else if (st.id === 'star') { addAcc(look, 'necklace'); look.gem = '#ffe8a8'; }
        else if (st.id === 'night') { look.cape = look.cape || '#1a1626'; look.gem = '#b87aff'; }
      }
    }

    return look;
  };

  ST.goalText = ST.goalText || function () { return ''; };
  ST.goal = ST.goal || function () { return null; };
})();
