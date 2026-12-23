import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { createCases, effects } from './baseline-cases.mjs';
import { addTally, explain, firstDifference, inputOf, packResult } from './baseline-format.mjs';

const folder = new URL('../../tests/fixtures/battle-baseline/', import.meta.url);
const manifestFile = new URL('manifest.json', folder);
const recordFile = group => new URL('records/' + group + '.jsonl', folder);
const groups = ['matrix', 'loadouts', 'styles', 'manual', 'aid', 'continue', 'retry'];
// 凍結版連同模擬器一起保存，之後改 src 或改模擬器都不影響它。
const runners = {
  current: new URL('./runner.mjs', import.meta.url).href,
  frozen: new URL('frozen/scripts/hunt-simulation/runner.mjs', folder).href,
};
const groupOf = id => id.split('/')[0];

export const readManifest = async () => JSON.parse(await readFile(manifestFile, 'utf8'));
export const loadEngine = engine => import(runners[engine]);

export async function readRecords() {
  const files = await Promise.all(groups.map(group => readFile(recordFile(group), 'utf8')));
  return files.flatMap(file => file.trim().split('\n').map(line => JSON.parse(line)));
}

// 換行一律當成 LF，Windows 與雲端算出來才會相同。
export async function hashFrozen() {
  const root = new URL('frozen/', folder);
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const paths = entries.filter(entry => entry.isFile())
    .map(entry => (entry.parentPath + '/' + entry.name).replaceAll('\\', '/').split('/battle-baseline/frozen/')[1]);
  const hashes = {};
  for (const path of paths.sort()) {
    const content = (await readFile(new URL(path, root), 'utf8')).replaceAll('\r\n', '\n');
    hashes[path] = createHash('sha256').update(content).digest('hex');
  }
  return hashes;
}

async function runAll({ engine, compiled, items, jobs = Math.min(4, availableParallelism()) }, receive) {
  const ready = compiled ?? await (await loadEngine(engine)).buildSimulation();
  const size = Math.min(jobs, items.length);
  await Promise.all(Array.from({ length: size }, (_, k) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./baseline-worker.mjs', import.meta.url), {
      workerData: { runner: runners[engine], compiled: ready, items: [...items.entries()].filter(([i]) => i % size === k) },
    });
    worker.on('message', receive);
    worker.on('error', reject);
    worker.on('exit', code => code === 0 ? resolve() : reject(Error('基準執行緒失敗　' + code)));
  })));
  return ready;
}

// 逐局重跑並比對。engine 可選目前的 src 或凍結版，compiled 可換成測試用的改動版本。
export async function compareBaseline({ engine = 'current', compiled, records, jobs } = {}) {
  const began = performance.now(), items = records ?? await readRecords();
  if (!items.length) throw Error('沒有相符的基準');
  const different = [], coverage = {};
  let first, finished = 0;
  await runAll({ engine, compiled, items, jobs }, ({ index, counts, at, detail }) => {
    finished++;
    addTally(coverage[groupOf(items[index].id)] ??= {}, counts);
    if (at < 0) return;
    different.push(index);
    if (detail && (!first || index < first.index)) first = { index, at, detail };
  });
  if (finished !== items.length) throw Error('基準比對不完整');
  let difference = null;
  if (first) {
    const record = items[first.index];
    const frozen = await (await loadEngine('frozen')).createSimulator();
    const original = await frozen.run(inputOf(record), { trace: false, events: true });
    if (firstDifference(record, packResult(record.id, original)) >= 0 && engine !== 'frozen') {
      throw Error('凍結版重跑與基準檔不同，基準檔或凍結版被改過　' + record.id);
    }
    difference = explain(record.id, first.at, original, first.detail);
  }
  return {
    games: items.length, different: different.sort((a, b) => a - b).map(i => items[i].id), difference,
    coverage, millis: Math.round(performance.now() - began),
  };
}

// 基準一律由凍結版產生，不會因為目前的 src 改了而跟著變。
export async function recordBaseline(log = () => {}) {
  const manifest = await readManifest();
  if (JSON.stringify(await hashFrozen()) !== JSON.stringify(manifest.frozen)) throw Error('凍結版的檔案被改過，不能錄製');
  const engine = await loadEngine('frozen'), compiled = await engine.buildSimulation();
  const cases = await createCases(await engine.createSimulator(compiled));
  log('已選定 ' + cases.length + ' 局');
  const records = Array(cases.length), coverage = {};
  await runAll({ engine: 'frozen', compiled, items: cases }, ({ index, record, counts }) => {
    records[index] = record;
    addTally(coverage[groupOf(record.id)] ??= {}, counts);
  });
  const stuck = records.filter(record => record.status === 'stuck' || record.reward.errors);
  if (stuck.length) throw Error('有卡住或報酬不符的局　' + stuck.map(record => record.id).join('、'));
  await mkdir(new URL('records/', folder), { recursive: true });
  for (const group of groups) {
    const lines = records.filter(record => groupOf(record.id) === group).map(record => JSON.stringify(record));
    await writeFile(recordFile(group), lines.join('\n') + '\n');
  }
  // 多執行緒完成的先後不固定，依名稱排序後內容才固定。
  const ordered = Object.fromEntries(groups.map(group => [group,
    Object.fromEntries(Object.entries(coverage[group]).sort(([a], [b]) => a < b ? -1 : 1))]));
  await writeFile(manifestFile, JSON.stringify({ ...manifest, effects, games: records.length, coverage: ordered }, null, 2) + '\n');
  return ordered;
}
