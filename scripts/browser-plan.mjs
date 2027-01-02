// 以 Playwright 這次收集的完整清單為準。歷史秒數只影響順序，沒有資料的新測試也一定分到一組。
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deepStrictEqual, ok } from 'node:assert/strict';
import { resolve } from 'node:path';

const dir = '.scratch/browser-plan';
const data = 'scripts/browser-seconds.json';
const clean = text => text.replace(/\x1b\[[\d;]*m/g, '').split(/\r?\n/);
function list(...options) {
  const rows = clean(execFileSync(process.execPath, ['node_modules/playwright/cli.js', 'test',
    '--list', '--fully-parallel', '--reporter=list', ...options], { encoding: 'utf8', maxBuffer: 16 << 20 }));
  const titles = rows.map(row => row.trim()).filter(row => /^\[.+?\] › /.test(row));
  const total = rows.find(row => row.startsWith('Total: '))?.match(/^Total: (\d+) test/);
  ok(titles.length && titles.length === Number(total?.[1]), 'Playwright 清單不完整');
  ok(new Set(titles).size === titles.length, 'Playwright 清單重複');
  return titles;
}

function cases(titles) {
  const counts = new Map();
  return titles.map(title => {
    const [, project, file] = /^\[(.+?)\] › (.+?):\d+:\d+ › /.exec(title);
    const key = project + '/' + file.replaceAll('\\', '/');
    const index = counts.get(key) ?? 0;
    counts.set(key, index + 1);
    return { title, file, key, index };
  });
}

// 用 gh run view <id> --log 的完整輸出更新耗時。每個專案、檔案按列舉順序記錄，取最後一次的秒數。
function record(path) {
  const times = new Map();
  const key = title => title.replace(/:\d+:\d+ › /, ' › ').replace(' › tests/browser/', ' › ');
  for (const row of clean(readFileSync(path, 'utf8'))) {
    const hit = /[✓✘]\s+\d+ (\[.+?\] › tests\/browser\/.+?)(?: \(retry #\d+\))? \(([\d.]+)(ms|s|m)\)\s*$/.exec(row);
    if (hit) times.set(key(hit[1]), Math.max(1, Math.round(Number(hit[2]) * { ms: .001, s: 1, m: 60 }[hit[3]])));
  }
  const tests = cases(list()), seconds = {};
  let matched = 0;
  for (const test of tests) {
    const duration = times.get(key(test.title));
    if (duration) matched++;
    (seconds[test.key] ??= []).push(duration ?? 1);
  }
  console.log('有耗時紀錄的測項', matched, '/', tests.length);
  ok(matched >= tests.length * .8, '請使用同一版本的完整驗收日誌');
  const lines = Object.entries(seconds).map(([key, values]) => '  ' + JSON.stringify(key) + ': ' + JSON.stringify(values));
  writeFileSync(data, '{\n' + lines.join(',\n') + '\n}\n');
}

function plan() {
  const times = JSON.parse(readFileSync(data, 'utf8')), titles = list(), all = cases(titles);
  const matrix = [], assigned = [];
  mkdirSync(dir, { recursive: true });
  for (const [online, count, workers] of [[false, 14, 4], [true, 5, 3]]) {
    // 單人第一組要逐格讀取短動畫。這台只開一個瀏覽器，按實測的吞吐量少配工作。
    const jobs = Array.from({ length: count }, (_, i) => {
      const timing = !online && i === 0;
      return { lines: [], load: 0, workers: timing ? 1 : workers, capacity: timing ? .23 : 1 };
    });
    // 同檔相鄰的短測試盡量一起跑，不必為每一小段重開瀏覽器和建置測試站。
    const blocks = [];
    for (const item of all.filter(test => test.file.startsWith('online-') === online)) {
      const seconds = times[item.key]?.[item.index] ?? 15;
      const timing = !online && (item.file === 'boss-dragon.spec.ts' && /兩人合力破月|最窄的手機|夥伴先打裂|夥伴兩個人|破月之後馬上/.test(item.title)
        || item.title.includes('按住預覽：戰況列寫「巨鹿') || item.title.includes('頭像寫的血量、充能')
        || item.title.includes('保留援護剛跳出來的連點') || item.title.includes('只剩電腦在等')
        || item.title.includes('改選、取消、拖到不能配的牌'));
      let block = blocks.at(-1);
      if (block?.key !== item.key || block.timing !== timing || block.load + seconds > 45) {
        block = { key: item.key, load: 0, titles: [], timing };
        blocks.push(block);
      }
      block.load += seconds;
      block.titles.push(item.title);
    }
    // 先派最長的測試，每次都給目前總秒數最短的一組。
    for (const block of blocks.sort((a, b) => Number(b.timing) - Number(a.timing) || b.load - a.load)) {
      const job = block.timing ? jobs[0] : jobs.reduce((a, b) => a.load / a.capacity <= b.load / b.capacity ? a : b);
      job.load += block.load;
      job.lines.push(...block.titles);
    }
    for (const [i, job] of jobs.entries()) {
      ok(job.lines.length, '分組不可為空');
      const id = (online ? 'online-' : 'solo-') + (i + 1);
      const name = (online ? '連線 ' : '單人 ') + (i + 1) + '／' + count;
      console.log(name, job.lines.length, '項，歷史合計', job.load, '秒');
      writeFileSync(resolve(dir, id + '.txt'), job.lines.join('\n') + '\n');
      assigned.push(...job.lines);
      matrix.push({ id, name, workers: job.workers, site: job.lines.some(line => line.includes(' › redirects.spec.ts:')) });
    }
  }
  deepStrictEqual(assigned.sort(), titles.sort());
  console.log('完整分配', titles.length, '項');
  writeFileSync(resolve(dir, 'matrix.json'), JSON.stringify(matrix) + '\n');
}

// 由 Playwright 重新解析實際將執行的名單，漏掉或多選任何一項都不通過。
function check(id) {
  const path = resolve(dir, id + '.txt');
  deepStrictEqual(list('--test-list', path).sort(), clean(readFileSync(path, 'utf8')).filter(Boolean).sort());
}

const [, , mode, arg, index, count] = process.argv;
if (mode === 'record') record(arg);
else if (mode === 'check') check(arg);
else if (mode === 'select') {
  // 讓瀏覽器和清單同時開始準備。固定的矩陣必須和這次重算的分組完全對應。
  const matrix = JSON.parse(readFileSync(resolve(dir, 'matrix.json'), 'utf8'));
  deepStrictEqual(matrix.length, Number(count));
  const job = matrix[Number(index)];
  deepStrictEqual(job.name, arg);
  check(job.id);
  const output = 'id=' + job.id + '\nworkers=' + job.workers + '\nsite=' + job.site + '\n';
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, output);
  else console.log(output);
} else plan();
