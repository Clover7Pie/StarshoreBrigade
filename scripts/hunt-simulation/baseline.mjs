import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { createCases, effects, redraft } from './baseline-cases.mjs';
import { addTally, explain, firstDifference, inputOf, packResult } from './baseline-format.mjs';

const folder = new URL('../../tests/fixtures/battle-baseline/', import.meta.url);
const manifestFile = new URL('manifest.json', folder);
const recordFile = group => new URL('records/' + group + '.jsonl', folder);
// 使用者決定改規則後，結果跟著變的那幾局。舊版的錄檔不動，新結果另存這個檔：第一行寫改了什麼，之後一局一行。
const changedFile = new URL('changed.jsonl', folder);
const change = { rule: '一個人出戰打月冠白龍，第三、四階打中一次 4 連或追擊就破月，收招不再扣 3 血', since: '2027-01-01',
  allows: id => id.includes('/dragon/1p/') };
const groups = ['matrix', 'loadouts', 'styles', 'manual', 'aid', 'continue', 'retry', 'reject', 'handover', 'stranded'];
// 凍結版連同模擬器一起保存，之後改 src 或改模擬器都不影響它。
const runners = {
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

export async function readChanged() {
  const [head, ...records] = (await readFile(changedFile, 'utf8')).trim().split('\n').map(line => JSON.parse(line));
  return { ...head, records };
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

// 逐局重跑並比對。engine 可選新戰鬥核心或凍結版，compiled 可換成測試用的改動版本。
// 新戰鬥核心遇到改過規則的局，改和 changed.jsonl 比。original 設為 true 時一律和舊版的錄檔比。
export async function compareBaseline({ engine = 'core', compiled, records, jobs, original: old = engine === 'frozen' } = {}) {
  const began = performance.now(), raw = records ?? await readRecords();
  if (!raw.length) throw Error('沒有相符的基準');
  const renewed = new Map(old ? [] : (await readChanged()).records.map(record => [record.id, record]));
  const items = raw.map(record => renewed.get(record.id) ?? record);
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
  if (first && renewed.has(items[first.index].id)) {
    // 凍結版沒有新規則，重跑不出這一局的完整內容，只寫出錄檔裡的那個事件。
    const { id, events } = items[first.index];
    difference = { id, text: '第一個不同的局　' + id + '\n這一局改過規則，錄檔在 changed.jsonl。第 ' + (first.at + 1) + ' 個事件不同，錄檔是　' + (events[first.at] ?? '（對局已結束）') };
  } else if (first) {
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
  const renewed = options.engine === 'frozen' ? {} : (await readChanged()).coverage;
  if (!result.different.length && !problems.length) for (const group of names) {
    if (selected.filter(record => groupOf(record.id) === group).length !== list.records[group].length) continue;
    const [want, got] = [renewed[group] ?? list.coverage[group], result.coverage[group]];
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

// 規則經使用者決定改過後，用目前的核心重錄受影響的局。只要有一局不在 change.allows 的範圍就不寫檔，免得把別的錯誤一起錄進去。
export async function recordChanged() {
  const engine = await loadEngine('core'), compiled = await engine.buildSimulation(), all = await readRecords();
  const { different } = await compareBaseline({ compiled, records: all, original: true });
  const outside = different.filter(id => !change.allows(id));
  if (outside.length) throw Error('有不該變的局也變了　' + outside.join('、'));
  const touched = groups.filter(group => different.some(id => groupOf(id) === group)), sim = await engine.createSimulator(compiled);
  const items = await Promise.all(all.filter(({ id }) => touched.includes(groupOf(id))).map(async record => {
    const item = { id: record.id, input: inputOf(record) };
    if (!different.includes(item.id) || !item.input.actions.length) return item;
    return (await sim.run(item.input)).status === 'stuck' ? redraft(sim, item) : item;
  }));
  const records = [], coverage = {};
  await runAll({ engine: 'core', compiled, items }, ({ record, counts }) => {
    if (different.includes(record.id)) records.push(record);
    addTally(coverage[groupOf(record.id)] ??= {}, counts);
  });
  const stuck = records.filter(record => record.status === 'stuck' || record.reward.errors);
  if (stuck.length) throw Error('有卡住或報酬不符的局　' + stuck.map(record => record.id).join('、'));
  records.sort((a, b) => different.indexOf(a.id) - different.indexOf(b.id));
  const head = { rule: change.rule, since: change.since, games: records.length, coverage: Object.fromEntries(touched.map(group => [group,
    Object.fromEntries(Object.entries(coverage[group]).sort(([a], [b]) => a < b ? -1 : 1))])) };
  await writeFile(changedFile, [head, ...records].map(line => JSON.stringify(line)).join('\n') + '\n');
  return head;
}
