#!/usr/bin/env node
/* v3 빌드: v3/js/*.js를 순서대로 잇고 v3/js/world/*.js를 정확한 순서로 붙인다.
   node levelup/v3/tools/build.js [--out 경로]
   기본: 저장소 맨 위 levelup.html(완성본) · levelup/dist/levelup-artifact.html(아티팩트 조각) · levelup/dist/v3.html(시험용 사본) */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const V3 = path.resolve(__dirname, '..');
const ROOT = path.resolve(V3, '..');
const ORDER = ["util","input","gfx","tiles","objs","map","ent","fx","world","player","sprites","portraits","data","progress","state","light","combat","specials","enemies","bosses","monsters","props","hud","ui","cine","script","arsenal","stance","talents","skills","gear","skills2","vfx","vfx2","gen","audio","music"];
const WORLD_ORDER = ["00_cast.js","01_story.js","02_build.js","03_dungeon.js","05_story.js","06_lore.js","08_library.js","10_overworld.js","20_green.js","21_c1.js","22_red.js","23_blue.js","24_yellow.js","25_purple.js","26_rainbow.js","27_white.js","28_gray.js","29_black.js","30_colorful.js","31_sky.js","33_extra.js","33b_frontier.js","33c_depths.js","33d_threads.js","34_towns.js","35_folk.js","36_dungeons.js","37_formats.js","38_roadside.js","39_townlife.js","40_bosses2.js","41_trials.js","42_arcade.js","43_ensemble.js","44_bgm.js","45_highlands.js","46_rules.js","47_wings.js","47_zones.js","48_explore.js","49_dungeons2.js","52_talk.js","53_rest.js","54_voices.js","54a_voices.js","54b_voices.js","54c_voices.js","54d_voices.js","54e_voices.js","54f_news.js","55_tales.js","56_shards.js","56b_memacts.js","57_bossfx.js","58_crowd.js","59_bridges.js","59b_rumors.js","59d_interludes.js","59e_acts.js","59f_acts1.js","59g_acts2.js","90_dev.js","92_map.js","95_ending.js","95b_endings.js","96_sanity.js","96b_stairs.js","96c_exits.js","96d_presence.js","97_itemart.js","98_balance.js","99_weapons.js","99z_looks.js","99a_vfx_motion.js","99c_story_bonds_choices.js","99d_dungeon_overhaul.js","99e_systems_balance.js","99f_items_relics_sets.js","99g_dialogue_choices.js","99h_world_expansion.js","99i_story_arcs_branches.js","99j_relationship_web.js","99k_town_terrain_events.js","99l_dungeon_difficulty.js","99m_ensemble_scenes.js","99n_relationship_reactions.js","99o_nonlinear_quests.js","99p_cast_interconnections.js","99q_world_codex_books.js","99r_skill_tree_overhaul.js","99s_cinematics_choreography.js","99t_cast_boss_depth.js","99u_living_npcs_presence.js","99v_portrait_archetypes.js","99w_portrait_wardrobe.js","99x_story_causality_bridges.js"];
const TITLE = '여명의 서약: 성광의 연대기';
const read = (p) => fs.readFileSync(p, 'utf8');
function fonts() {
  const dir = path.join(ROOT, 'assets', 'fonts');
  const faces = [['galmuri11.woff2', 'Galmuri11'], ['galmuri11b.woff2', 'Galmuri11 Bold'], ['galmuri14.woff2', 'Galmuri14']];
  return faces.filter(([f]) => fs.existsSync(path.join(dir, f))).map(([f, fam]) => "@font-face{font-family:'" + fam + "';src:url(data:font/woff2;base64," + fs.readFileSync(path.join(dir, f)).toString('base64') + ") format('woff2');font-display:block}").join('\n');
}
function scripts() {
  const parts = [];
  for (const n of ORDER) {
    const p = path.join(V3, 'js', n + '.js');
    if (fs.existsSync(p)) parts.push(['js/' + n + '.js', read(p)]);
  }
  const wdir = path.join(V3, 'js', 'world');
  if (fs.existsSync(wdir)) {
    const all = fs.readdirSync(wdir).filter((f) => f.endsWith('.js'));
    const seen = new Set();
    for (const f of WORLD_ORDER) {
      const fp = path.join(wdir, f);
      if (fs.existsSync(fp)) { parts.push(['js/world/' + f, read(fp)]); seen.add(f); }
    }
    for (const f of all.sort()) {
      if (!seen.has(f)) parts.push(['js/world/' + f, read(path.join(wdir, f))]);
    }
  }
  parts.push(['js/game.js', read(path.join(V3, 'js', 'game.js'))]);
  const boot = "(function(){var h=window.claude&&window.claude.hot;var start=function(d){G.game.boot(d||{});};if(h&&h.ready)h.ready(start);else start(h&&h.data||{});})();";
  return parts.map(([n, s]) => '/* ' + n + ' */\n' + s).join('\n') + '\n' + boot;
}
const args = process.argv.slice(2);
const outI = args.indexOf('--out');
const css = fonts() + '\n' + read(path.join(V3, 'style.css'));
const body = read(path.join(V3, 'body.html'));
const js = scripts();
if (js.indexOf('</script') >= 0) throw new Error('스크립트 안에 </script 가 있다');
try { new vm.Script(js, { filename: 'bundle' }); }
catch (e) { console.error('문법 오류 — 빌드 중단:\n' + (e.stack || e.message).split('\n').slice(0, 5).join('\n')); process.exit(1); }
const frag = '<title>' + TITLE + '</title>\n<style>\n' + css + '\n</style>\n' + body + '\n<script>\n' + js + '\n</script>\n';
const full = '<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">\n<meta name="theme-color" content="#0b0914">\n' +
  '<title>' + TITLE + '</title>\n<style>\n' + css + '\n</style>\n</head>\n<body>\n' + body + '\n<script>\n' + js + '\n</script>\n</body>\n</html>\n';
const outFull = outI >= 0 ? path.resolve(args[outI + 1]) : path.join(ROOT, 'dist', 'v3.html');
const outFrag = outI >= 0 ? path.resolve(args[outI + 2] || outFull.replace(/\.html$/, '-artifact.html')) : path.join(ROOT, 'dist', 'v3-artifact.html');
fs.mkdirSync(path.dirname(outFull), { recursive: true });
fs.writeFileSync(outFull, full);
fs.writeFileSync(outFrag, frag);
if (outI < 0) {
  fs.writeFileSync(path.join(ROOT, '..', 'levelup.html'), full);
  fs.writeFileSync(path.join(ROOT, 'dist', 'levelup-artifact.html'), frag);
}
console.log(path.relative(process.cwd(), outFull), (Buffer.byteLength(full, 'utf8') / 1024).toFixed(0) + 'KB');
