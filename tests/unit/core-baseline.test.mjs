import { readdir, readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, test } from 'vitest';
import { checkBaseline, compareBaseline, loadEngine, readChanged, readManifest, readRecords } from '../../scripts/hunt-simulation/baseline.mjs';
import { loadCore } from '../../scripts/hunt-simulation/core-host.mjs';
import { compareOverlap, readOverlap } from '../../scripts/hunt-simulation/overlap.mjs';

// 新戰鬥核心和舊版逐筆相同。對不上時先看訊息指出的局、波次與指令，不要改基準。單獨重跑用
// npm run test:hunt-sim -- --baseline
const forbidden = ['document', 'window', 'navigator', 'location', 'localStorage', 'sessionStorage', 'indexedDB',
  'performance', 'crypto', 'Date', 'fetch', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate',
  'requestAnimationFrame', 'cancelAnimationFrame', 'queueMicrotask', 'matchMedia', 'ResizeObserver', 'Image', 'Audio', 'AudioContext',
  'Math.random'];
const jobs = 2, limit = 120_000;
let records, manifest, engine, compiled;
beforeAll(async () => {
  [records, manifest, engine] = await Promise.all([readRecords(), readManifest(), loadEngine('core')]);
  compiled = await engine.buildSimulation();
}, limit);

describe('與舊版逐局比對', () => {
  test('新戰鬥核心和基準完全相同', async () => {
    const result = await checkBaseline({ engine: 'core', compiled, records, manifest, jobs });
    expect(result.difference?.text ?? '').toBe('');
    expect(result.different).toEqual([]);
    expect(result.problems).toEqual([]);
    expect(result.games).toBe(manifest.games);
  }, limit);

  // 使用者決定改的規則只有一條：一個人打白龍，打中一次就破月。改到的局另存在 changed.jsonl。
  // 把這條規則改回去，連這幾局都要和舊版的錄檔完全相同，才證明沒有順便改到別的。
  test('只有單人白龍的局和舊版不同，而且只差在一次就破月', async () => {
    const changed = (await readChanged()).records.map(record => record.id);
    expect(changed).toHaveLength(16);
    expect(changed.filter(id => !id.includes('/dragon/1p/'))).toEqual([]);
    const now = await compareBaseline({ compiled, records, jobs, original: true });
    expect(now.different).toEqual(changed);
    const solo = /\|\|\w+\.length===1(?=;return \w+\.cracks\|=)/;
    expect(compiled.logic.match(new RegExp(solo, 'g'))).toHaveLength(1);
    const before = { ...compiled, logic: compiled.logic.replace(solo, '') };
    const old = await compareBaseline({ compiled: before, records: records.filter(record => record.input.boss === 'dragon'), jobs, original: true });
    expect(old.difference?.text ?? '').toBe('');
    expect(old.different).toEqual([]);
  }, limit);

  // 基準只在沒有人出招時下指令。這裡照玩家的實際操作，隊友正在出招時也下指令。
  // 舊版的結果已由舊戰鬥頁錄在 overlap.jsonl，錄法見 scripts/hunt-simulation/record-overlap.mjs。
  test('隊友出招時配對、替電腦求援、取消求援、保留援護、換手和切換自動追擊，也和舊戰鬥頁相同', async () => {
    const [core, { records: overlap }] = [await engine.createSimulator(compiled), await readOverlap()];
    expect(overlap).toHaveLength(40);
    const { differences, coverage } = await compareOverlap({ core, records: overlap });
    expect(differences.join('\n\n')).toBe('');
    for (const key of ['pair busy', 'active busy', 'ward busy', 'finish busy', 'continue busy', 'aid busy', 'aim busy', 'takeover busy', 'delegate busy',
      'auto-follow busy', 'keep-aid idle']) expect(coverage[key], key).toBeGreaterThan(0);
  }, limit);

  test('改動核心的規則時間或規則，會指出第一個不同的局', async () => {
    for (const [pattern, to] of [[/pursuit:355/, 'pursuit:356'], [/580\+55\*/, '580+95*']]) {
      expect(compiled.logic.match(new RegExp(pattern, 'g')), String(pattern)).toHaveLength(1);
      const altered = { ...compiled, logic: compiled.logic.replace(pattern, to) };
      const result = await compareBaseline({ engine: 'core', compiled: altered, records: records.slice(20, 40), jobs });
      expect(result.different.length).toBeGreaterThan(0);
      expect(result.difference.text).toContain('第一個不同的局');
    }
  }, limit);
});

describe('核心不取用畫面、時間、亂數或儲存', () => {
  // 上面每一局都在這個環境裡執行，碰到就會報錯而對不上。
  test('執行環境裡任何一樣都會報錯', () => {
    for (const name of forbidden) {
      expect(() => loadCore('var HuntCore=' + name + ';'), name).toThrow(name);
    }
    expect(loadCore('var HuntCore=Math.max(1,2);')).toBe(2);
  });

  test('核心的原始碼沒有寫到它們', async () => {
    const folder = new URL('../../src/game/core/', import.meta.url), names = await readdir(folder);
    expect(names).toContain('battle.ts');
    for (const name of names) {
      const code = (await readFile(new URL(name, folder), 'utf8')).replace(/\/\*[^]*?\*\/|\/\/.*/g, '');
      for (const word of [...forbidden, 'globalThis']) {
        expect(new RegExp('(?<![\\w.\'])' + word.replace('.', '\\.') + '(?![\\w\'])').test(code), name + ' ' + word).toBe(false);
      }
    }
  });
});
