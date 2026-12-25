// 下載過的素材來源。原檔放在主專案的 .scratch/anime-overhaul/art-src/audio/<代號>/，不進版控。
// 只從這些 OpenGameArt 作品頁下載；`files` 是下載的檔名。
const cc0 = { name: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/',
  terms: '公眾領域貢獻：“You can copy, modify, distribute and perform the work, even for commercial purposes, all without asking permission.”' };
const by4 = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/',
  terms: '可商用、修改、重新散布，需署名、附授權連結並註明改動：“Share — copy and redistribute the material in any medium or format for any purpose, even commercially.”' };
const source = (id, author, title, license, files) => [id, { id, author, title, license, files, url: 'https://opengameart.org/content/' + id }];

export const sources = Object.fromEntries([
  source('ocean-music-pack', 'Leonardo Paz (leohpaz)', 'Ocean music pack', by4,
    ['01_exploring_the_ocean.wav', '02_seaside_village.wav', '06_the_kraken_intro.wav', '06_the_kraken_loop.wav', '07_ready_cannons_and_fire.wav']),
  source('quaint-town', 'neonarkade', 'Quaint Town', cc0, ['Quaint Town - LOOPABLE.wav']),
  source('jrpg-epic-rock-battle-theme-1', 'HydroGene', 'JRPG Epic Rock Battle Theme #1', cc0, ['jrpg_battle_intro.mp3', 'jrpg_battle_loop.mp3', 'jrpg_battle_full_0.mp3']),
  source('boss-battle-theme', 'CleytonKauffman', 'Boss Battle Theme', cc0, ['CleytonRX - Battle RPG Theme_1.mp3', 'CleytonRX - Battle RPG Theme Var_0.ogg']),
  source('victory-fanfare-short', 'cynicmusic', 'Victory Fanfare Short', cc0, ['Heavy_ConceptB.wav']),
  source('fantasy-orchestral-theme', 'Joth', 'Fantasy Orchestral Theme', cc0, ['FantasyOrchestralTheme_1.mp3']),
  source('interface-sounds', 'Kenney', 'Interface Sounds', cc0, ['kenney_interfaceSounds.zip']),
  source('50-rpg-sound-effects', 'Kenney', '50 RPG sound effects', cc0, ['RPGsounds_Kenney.zip']),
  source('swishes-sound-pack', 'artisticdude', 'Swishes Sound Pack', cc0, ['swishes.zip']),
  source('20-sword-sound-effects-attacks-and-clashes', 'StarNinjas', '20 Sword Sound Effects', cc0, ['sword_-_starninjas_1.zip', 'sword_clash_-_starninjas_0.zip']),
  source('80-cc0-rpg-sfx', 'rubberduck', '80 CC0 RPG SFX', cc0, ['80-CC0-RPG-SFX_0.zip']),
  source('100-cc0-sfx', 'rubberduck', '100 CC0 SFX', cc0, ['100-CC0-SFX_0.zip']),
  source('80-cc0-creature-sfx', 'rubberduck', '80 CC0 creature SFX', cc0, ['80-CC0-creature-SFX_0.zip']),
  source('80-cc0-creture-sfx-2', 'rubberduck', '80 CC0 creature SFX 2', cc0, ['80-CC0-creature-sfx-2.zip']),
  source('cc0-deep-monster-roar', 'trazzz123', 'CC0 Deep Monster Roar', cc0, ['monster_roar.wav']),
  source('ice-spells', 'bart', 'Ice spells', cc0, ['icespells.zip']),
  source('unchained-destiny-rock', 'nene', 'Unchained Destiny (Rock)', cc0, ['unchained_destiny_opening.wav', 'unchained_destiny_loop.wav']),
  source('boss-battle-8-metal', 'nene', 'Boss Battle 8 Metal', cc0, ['boss_battle_8_metal_opening.wav', 'boss_battle_8_metal_loop.wav']),
  source('fight-for-better-future-rockmetal', 'nene', 'Fight for Better Future (Rock/Metal)', cc0, ['fight_for_better_future.wav']),
  source('boss-battle-9-metal', 'nene', 'Boss Battle 9 Metal', cc0, ['boss_battle_9_metal_opening.wav', 'boss_battle_9_metal_loop.wav']),
  source('boss-battle-6-metal', 'nene', 'Boss Battle 6 Metal', cc0, ['Boss Battle 6 Metal V2.wav']),
  source('childrens-march-theme', 'CleytonKauffman', "Children's March Theme", cc0, ['childrens_march_theme.zip']),
  source('at-the-end-of-hope', 'Emma_MA', 'At the End of Hope', cc0, ['at_the_end_of_hope_intro.wav', 'at_the_end_of_hope_loop.wav']),
  source('heros-reprise', 'nene', "Hero's Reprise", cc0, ['hero_reprise_0.wav']),
  source('ending-scene', 'nene', 'Ending Scene', cc0, ['Ending Scene V3.wav']),
]);
