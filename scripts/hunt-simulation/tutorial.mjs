// 挑教學戰的種子：node scripts/hunt-simulation/tutorial.mjs [--from 1] [--count 40000] [--jobs 4] [--top 12] [--seed 1234] [--json 檔案]
// 一批四萬個約一分鐘，選定的種子在 --from 100000 這一批。--seed 只看一個種子的完整數據。選定的種子寫在 src/game/tutorial/setup.ts。
import { writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { buildSimulation } from './runner.mjs';
import { endurance, latest } from './tutorial-pilots.mjs';

const { values } = parseArgs({ options: { from: { type: 'string', default: '1' }, count: { type: 'string', default: '40000' }, jobs: { type: 'string' }, top: { type: 'string', default: '12' }, seed: { type: 'string' }, json: { type: 'string' } } });
const only = values.seed === undefined ? null : Number(values.seed), from = only ?? Number(values.from), to = from + (only === null ? Number(values.count) : 1);
const jobs = only === null ? Math.min(4, Number(values.jobs ?? 4), availableParallelism()) : 1;
if (![from, to, jobs].every(Number.isInteger) || from < 0 || to <= from || jobs < 1) throw Error('種子、數量、工作數須為正整數');

const began = performance.now(), compiled = await buildSimulation('core'), found = [];
let tried = 0;
await Promise.all(Array.from({ length: jobs }, (_, k) => new Promise((resolve, reject) => {
  const worker = new Worker(new URL('./tutorial-worker.mjs', import.meta.url), { workerData: { compiled, from: from + k, to, step: jobs } });
  worker.on('message', item => { tried++; if (item.found) found.push(item.found); });
  worker.on('error', reject);
  worker.on('exit', code => code === 0 ? resolve() : reject(Error('挑種子的執行緒失敗　' + code)));
})));

/** 分數只用來排先後，不是規則：先看亂點的人撐多久，再看四件事多早教得到、開場好不好懂。 */
function merit({ hand, learners, mashed, styled, led }) {
  const { earliest, average, wins } = endurance(mashed), met = latest(learners), late = wave => Math.min(9, wave);
  const low = Math.min(...[...styled, ...led, ...learners].map(game => game.low));
  return (learners.every(game => game.won) ? 0 : -1000) + 40 * Math.min(4, earliest) + 6 * average + 4 * wins
    - 8 * (late(met.charge) + late(met.evolve)) - 5 * (late(met.ward) + late(met.aid)) + 3 * hand.chain - 3 * hand.ties - 2 * hand.span + 2 * low;
}
const ranked = found.map(item => ({ ...item, merit: merit(item) })).sort((a, b) => b.merit - a.merit || a.seed - b.seed);
console.table(ranked.slice(0, Number(values.top)).map(({ seed, hand, styled, led, learners, mashed, merit }) => {
  const { earliest, average, wins } = endurance(mashed), met = latest(learners);
  return {
    種子: seed, 分數: Math.round(merit), 開場: `${hand.chain} 連 (${hand.lead.map(i => i + 1).join('、')})`, 同分: hand.ties, 第二對: hand.next.chain + ' 連',
    四風格波數: styled.map(game => game.wave).join('/'), 主將風格波數: led.map(game => game.wave).join('/'), 代打最低血: Math.min(...[...styled, ...led].map(game => game.low)),
    照引導: learners.map(game => `${game.won ? '贏' : '輸'}${game.wave}波剩${game.low}血`).join(' '), 充能: met.charge, 護符: met.ward, 援護: met.aid, 換階: met.evolve,
    亂點最早倒: earliest, 亂點平均: average.toFixed(1), 亂點贏: wins,
  };
}));
if (values.json) await writeFile(values.json, JSON.stringify(ranked));
if (only !== null) console.log(JSON.stringify(found[0] ?? '開場或四種風格沒過', null, 1));
console.log(`試了 ${tried} 個種子，${found.length} 個過了開場與四種風格，${((performance.now() - began) / 1000).toFixed(1)} 秒`);
