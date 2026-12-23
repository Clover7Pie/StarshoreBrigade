import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { createCases, effects } from './baseline-cases.mjs';
import { addTally, explain, firstDifference, inputOf, packResult } from './baseline-format.mjs';

const folder = new URL('../../tests/fixtures/battle-baseline/', import.meta.url);
const manifestFile = new URL('manifest.json', folder);
const recordFile = group => new URL('records/' + group + '.jsonl', folder);
const groups = ['matrix', 'loadouts', 'styles', 'manual', 'aid', 'continue', 'retry', 'reject', 'handover', 'stranded'];
// 凍結版連同模擬器一起保存，之後改 src 或改模擬器都不影響它。
const runners = {
  current: new URL('./runner.mjs', import.meta.url).href,
  core: new URL('./core-runner.mjs', import.meta.url).href,
  frozen: new URL('frozen/scripts/hunt-simulation/runner.mjs', folder).href,
};
const groupOf = id => id.split('/')[0];

export const readManifest = async () => JSON.parse(await readFile(manifestFile, 'utf8'));
export const loadEngine = engine => import(runners[engine]);

export async function readRecords() {
  const files = await Promise.all(groups.map(group => readFile(recordFile(group), 'utf8')));
  return files.flatMap(file => file.trim().split('\n').map(line => JSON.parse(line)));
}

// 核對每組該有的局。少一行、多一行或編號重複都列出來，避免紀錄缺了卻顯示全部相同。
export function auditRecords(records, manifest, names = groups) {
  const problems = [];
  for (const group of names) {
    const wanted = manifest.records[group] ?? [], found = records.map(record => record.id).filter(id => groupOf(id) === group);
    const report = (label, ids) => { if (ids.length) problems.push(group + '　' + label + ' ' + ids.length + ' 局　' + ids.join('、')); };
    report('缺少', wanted.filter(id => !found.includes(id)));
    report('多出', found.filter(id => !wanted.includes(id)));
    report('重複', found.filter((id, i) => found.indexOf(id) !== i));
    if (!wanted.length) problems.push(group + '　清單裡沒有這一組');
  }
  const total = Object.values(manifest.records).flat().length;
  if (total !== manifest.games) problems.push('清單寫 ' + manifest.games + ' 局，各組合計 ' + total + ' 局');
  return problems;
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

// 逐局重跑並比對。engine 可選目前的戰鬥頁、新戰鬥核心或凍結版，compiled 可換成測試用的改動版本。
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

// 比對前先核對紀錄有沒有缺漏，比對後再核對各種情境的發生次數。ok 為 false 就不能算通過。
// only 只跑名稱以此開頭的局，但整組的紀錄仍要齊全。
export async function checkBaseline({ only = '', records, manifest, ...options } = {}) {
  const all = records ?? await readRecords(), list = manifest ?? await readManifest();
  const names = groups.filter(group => (group + '/').startsWith(only) || only.startsWith(group + '/'));
  if (!names.length) throw Error('沒有相符的基準　' + only);
  const problems = auditRecords(all, list, names);
  const selected = all.filter(record => record.id.startsWith(only));
  const result = await compareBaseline({ ...options, records: selected });
  if (!result.different.length && !problems.length) for (const group of names) {
    if (selected.filter(record => groupOf(record.id) === group).length !== list.records[group].length) continue;
    const [want, got] = [list.coverage[group], result.coverage[group]];
    for (const key of new Set([...Object.keys(want), ...Object.keys(got)])) {
      if (want[key] !== got[key]) problems.push(group + '　' + key + '　清單 ' + (want[key] ?? 0) + '　目前 ' + (got[key] ?? 0));
    }
  }
  return { ...result, problems, ok: !problems.length && !result.different.length };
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
  const ids = Object.fromEntries(groups.map(group => [group, records.map(record => record.id).filter(id => groupOf(id) === group)]));
  const probes = Object.entries(ordered.reject).filter(([key]) => key.startsWith('試錯') && !key.endsWith('拒絕'));
  if (probes.length) throw Error('有不該成立的指令被接受　' + JSON.stringify(probes));
  await writeFile(manifestFile, JSON.stringify({ ...manifest, effects, games: records.length, coverage: ordered, records: ids }, null, 2) + '\n');
  return ordered;
}
