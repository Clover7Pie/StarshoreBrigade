// 錄「隊友正在出招時也下指令」的 40 局，寫到 tests/fixtures/battle-baseline/overlap.jsonl。
// 指令：和原本的比對測試一樣，讓自動操作跑在新戰鬥核心上產生（指令只是輸入）。
// 結果：全部由舊戰鬥頁 src/hunt/battle.js 重打這些指令得到，不含新核心的任何輸出。
// 不讓自動操作直接跑在舊戰鬥頁上：它會停在只管畫面的排程時刻下指令，模擬器裡的新核心停不到那一毫秒。
// 目前的檔案錄自提交 a95b209，第一行也記著。舊戰鬥頁已經刪掉，這支程式在現在的版本跑不了，只留著說明資料怎麼來的，要重錄或重驗得先切回有舊頁的提交。
//   node scripts/hunt-simulation/record-overlap.mjs           重新錄製
//   node scripts/hunt-simulation/record-overlap.mjs --check   舊戰鬥頁現跑一次，和錄檔逐字比對
// 平常不要重錄。新核心和錄檔對不上時，看 tests/unit/core-baseline.test.mjs 指出的局。
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { inputOf, packResult } from './baseline-format.mjs';
import { mix } from './baseline-pilot.mjs';
import { overlapFile, readOverlap } from './overlap.mjs';
import { createOverlapPilot } from './overlap-pilot.mjs';
import { buildSimulation, createSimulator } from './runner.mjs';

const check = process.argv.includes('--check');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
if (!check && git('status', '--porcelain', '--', 'src')) throw Error('src 有未提交的修改，無法寫明資料來自哪個提交');

const legacy = await createSimulator(await buildSimulation('battle'));
const core = await createSimulator(await buildSimulation('core'));
const { heroIds, passiveIds, swords, cpuStyles } = legacy.catalog;
const pick = (list, ...keys) => list[Math.floor(mix(...keys) * list.length)];

async function play(seed) {
  const boss = legacy.bosses[seed % legacy.bosses.length], crew = 1 + Math.floor(seed / legacy.bosses.length) % 4;
  const team = Array.from({ length: crew }, (_, i) => ({
    hero: pick(heroIds, seed, i, 'hero'), weapon: pick(Object.keys(swords), seed, i, 'weapon'),
    passive: pick(passiveIds, seed, i, 'passive'), style: pick(Object.keys(cpuStyles), seed, i, 'style'),
    control: i && mix(seed, i, 'control') < .5 ? 'cpu' : 'manual',
  }));
  const input = { boss, seed, team, effects: 'full', overlap: true, autoFollow: seed % 3 > 0, waveLimit: 12, retryWaves: seed % 4 ? [] : [1, 2] };
  const pilot = createOverlapPilot({ ...input, catalog: core.catalog });
  const { commands } = await core.run(input, { events: true, pilot });
  return { id: ['overlap', boss, crew + 'p', seed].join('/'), input: { ...input, actions: commands } };
}

// 一局一行。重放需要的兩個條件不在基準的寫法裡，另外記進 input。
async function replay(id, input) {
  const record = packResult(id, await legacy.run(input, { events: true }));
  return { ...record, input: { ...record.input, overlap: true, waveLimit: input.waveLimit } };
}

if (check) {
  const { records } = await readOverlap(), different = [];
  for (const record of records) {
    const live = await replay(record.id, inputOf(record));
    if (JSON.stringify(live) !== JSON.stringify(record)) different.push(record.id);
    // 指令本身也要能原樣再產生一次。
    const generated = await play(Number(record.id.split('/').at(-1)));
    if (JSON.stringify((await replay(generated.id, generated.input)).input) !== JSON.stringify(record.input)) different.push(record.id + ' 指令');
  }
  console.log(records.length + ' 局，' + different.length + ' 處和舊戰鬥頁不同');
  if (different.length) console.log(different.join('\n'));
  process.exit(different.length ? 1 : 0);
}

const lines = [{ source: 'src/hunt/battle.js', commit: git('rev-parse', '--short', 'HEAD'), games: 40 }];
for (let seed = 0; seed < 40; seed++) {
  const { id, input } = await play(seed);
  lines.push(await replay(id, input));
}
await writeFile(overlapFile, lines.map(line => JSON.stringify(line)).join('\n') + '\n');
console.log('已錄 ' + (lines.length - 1) + ' 局');
