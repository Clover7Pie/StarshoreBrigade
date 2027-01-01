import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { checkBaseline, recordBaseline, recordChanged } from './hunt-simulation/baseline.mjs';
import { buildSimulation, createSimulator, summarize } from './hunt-simulation/runner.mjs';

const { values } = parseArgs({ options: {
  boss: { type: 'string', multiple: true }, crew: { type: 'string', multiple: true },
  seed: { type: 'string' }, count: { type: 'string' }, style: { type: 'string' },
  config: { type: 'string' }, replay: { type: 'string' }, index: { type: 'string' },
  baseline: { type: 'boolean' }, engine: { type: 'string' }, only: { type: 'string' }, record: { type: 'boolean' }, 'record-changed': { type: 'boolean' },
  trace: { type: 'boolean' }, jobs: { type: 'string' }, help: { type: 'boolean', short: 'h' },
} });

if (values.help) {
  console.log([
    'npm run test:hunt-sim -- --boss crab --crew 2 --seed 1 --count 3',
    'npm run test:hunt-sim -- --config 設定.json',
    'npm run test:hunt-sim -- --replay 紀錄.json --index 0',
    'npm run test:hunt-sim -- --baseline　和舊版打法基準逐局比對，指出第一個不同的局、波次與指令',
    '　加 --only retry/ 只比對名稱以此開頭的局，預設比對新戰鬥核心，加 --engine frozen 改用凍結版重跑，加 --record 由凍結版重新錄製',
    '　加 --record-changed 只重錄改過規則的局，規則和範圍寫在 baseline.mjs 的 change，範圍外有變就不寫檔',
    '可重複指定 --boss 與 --crew；預設每隻自動收錄的首領各跑 1、2、3、4 人一場。',
    '百場以上預設用至多四個工作執行緒；可用 --jobs 1 逐場執行。',
  ].join('\n'));
  process.exit(0);
}

if (values.baseline) {
  if (values['record-changed']) console.log(JSON.stringify(await recordChanged(), null, 2));
  if (values.record) console.log(JSON.stringify(await recordBaseline(console.log), null, 2));
  const engine = values.engine ?? (values.record ? 'frozen' : 'core');
  if (!['core', 'frozen'].includes(engine)) throw Error('比對對象須為 core 或 frozen');
  const result = await checkBaseline({ engine, only: values.only, ...(values.jobs ? { jobs: Number(values.jobs) } : {}) });
  console.log(result.games + ' 局，' + result.different.length + ' 局不同，' + result.millis + ' ms');
  if (result.difference) console.log(result.difference.text);
  if (result.problems.length) console.log(['基準紀錄或涵蓋範圍不符', ...result.problems].join('\n'));
  process.exit(result.ok ? 0 : 1);
}

const compiled = await buildSimulation();
const simulator = await createSimulator(compiled);
const config = values.config ? JSON.parse(await readFile(values.config, 'utf8')) : {};
let inputs;
if (values.replay) {
  const original = JSON.parse(await readFile(values.replay, 'utf8'));
  const selected = original.results?.[Number(values.index ?? 0)];
  if (!selected) throw Error('沒有相符的紀錄索引');
  if (original.version !== simulator.version) {
    console.warn('戰鬥內容已變更。使用原局條件重跑，原版本為 ' + original.version);
  }
  inputs = [selected.options];
} else if (Array.isArray(config.cases)) {
  inputs = config.cases;
} else {
  const bosses = values.boss ?? config.bosses ?? simulator.bosses;
  const crews = values.crew?.map(Number) ?? config.crews ?? [1, 2, 3, 4];
  const count = Number(values.count ?? config.count ?? 1), seed = Number(values.seed ?? config.seed ?? 1);
  if (!Number.isInteger(count) || count < 1 || count > 100_000) throw Error('單組場數須介於 1 到 100000');
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('種子須為 0 到 4294967295 的整數');
  inputs = crews.flatMap(crew => bosses.flatMap(boss =>
    Array.from({ length: count }, (_, i) => ({
      ...config, boss, crew, seed: (seed + i) >>> 0, style: values.style ?? config.style,
      team: config.teams?.[crew] ?? config.team?.slice(0, crew),
    }))
  ));
}
if (!inputs.length) throw Error('沒有可執行的模擬');

const requestedJobs = Number(values.jobs ?? config.jobs ?? (inputs.length >= 100 ? Math.min(4, availableParallelism()) : 1));
if (!Number.isInteger(requestedJobs) || requestedJobs < 1 || requestedJobs > 32) throw Error('工作數須介於 1 到 32');
const jobs = Math.min(requestedJobs, inputs.length);
const trace = !!values.trace || !!values.replay || inputs.length === 1;
const results = Array(inputs.length);
let complete = 0;
function saveResult(index, result) {
  results[index] = result;
  complete++;
  if (inputs.length > 100 && complete % 100 === 0) console.log('已完成 ' + complete + ' / ' + inputs.length + ' 場');
}
const began = performance.now();
if (jobs === 1) {
  for (const [i, input] of inputs.entries()) saveResult(i, await simulator.run(input, { trace }));
} else {
  const slices = Array.from({ length: jobs }, () => []);
  for (const [i, input] of inputs.entries()) slices[i % jobs].push([i, input]);
  await Promise.all(slices.map(cases => new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./hunt-simulation/worker.mjs', import.meta.url), {
      workerData: { compiled, cases, trace },
    });
    worker.on('message', ({ index, result }) => saveResult(index, result));
    worker.on('error', reject);
    worker.on('exit', code => code === 0 ? resolve() : reject(Error('模擬執行緒失敗　' + code)));
  })));
}
if (complete !== inputs.length) throw Error('模擬結果不完整');
const summary = summarize(results);
const millis = Math.round(performance.now() - began);
const folder = resolve('reports/hunt-sim');
await mkdir(folder, { recursive: true });
const report = join(await mkdtemp(join(folder, 'run-')), 'report.json');
await writeFile(report, JSON.stringify({
  schema: 1, version: simulator.version, revision: simulator.revision,
  jobs, millis, results, summary,
}, null, 2), { flag: 'wx' });
console.table(summary);
console.log(results.length + ' 場，' + millis + ' ms。紀錄 ' + report);
if (summary.some(group => group.stuck || group.limits || group.rewardErrors)) process.exitCode = 1;
