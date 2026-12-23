import { explain, firstDifference, packResult } from './baseline-format.mjs';
import { createOverlapPilot } from './overlap-pilot.mjs';
import { mix } from './baseline-pilot.mjs';

// 先讓新核心照亂打的指令打一局，再把同樣的指令交給兩邊重打，逐個事件比對。
export async function compareOverlap({ core, legacy, seeds }) {
  const { heroIds, passiveIds, swords, cpuStyles } = core.catalog, coverage = {}, differences = [];
  const pick = (list, ...keys) => list[Math.floor(mix(...keys) * list.length)];
  for (const seed of seeds) {
    const boss = core.bosses[seed % core.bosses.length], crew = 1 + Math.floor(seed / core.bosses.length) % 4;
    const team = Array.from({ length: crew }, (_, i) => ({
      hero: pick(heroIds, seed, i, 'hero'), weapon: pick(Object.keys(swords), seed, i, 'weapon'),
      passive: pick(passiveIds, seed, i, 'passive'), style: pick(Object.keys(cpuStyles), seed, i, 'style'),
      control: i && mix(seed, i, 'control') < .5 ? 'cpu' : 'manual',
    }));
    const input = { boss, seed, team, effects: 'full', overlap: true, autoFollow: seed % 3 > 0, waveLimit: 12, retryWaves: seed % 4 ? [] : [1, 2] };
    const pilot = createOverlapPilot({ ...input, catalog: core.catalog });
    const { commands } = await core.run(input, { events: true, pilot });
    const [actual, expected] = [await core.run({ ...input, actions: commands }, { events: true }), await legacy.run({ ...input, actions: commands }, { events: true })];
    for (const { kind, when } of commands) coverage[kind + ' ' + when] = (coverage[kind + ' ' + when] ?? 0) + 1;
    coverage[expected.status] = (coverage[expected.status] ?? 0) + 1;
    const id = ['overlap', boss, crew + 'p', seed].join('/');
    const at = firstDifference(packResult(id, expected), packResult(id, actual));
    if (at >= 0) differences.push(explain(id, at, expected, actual).text);
  }
  return { games: seeds.length, differences, coverage };
}
