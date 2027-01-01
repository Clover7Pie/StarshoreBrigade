// 產生 packages.json：遊戲用到的程式套件和製作工具，作者與授權取自鎖檔和每個套件自己的授權檔。
// 套件有變動時在專案根目錄跑 `node src/game/screens/credits/packages.mjs`；沒跑的話 tests/unit/credits.test.ts 會失敗。
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const json = file => JSON.parse(readFileSync(file, 'utf8'));
/** 名單不放任何人的電子郵件。 */
const plain = text => text.replace(/<[^>]*@[^>]*>|\S+@\S+\.\S+/g, '').replace(/\s+/g, ' ').replace(/[\s,.]+$/, '').trim();

/** @returns {{ name: string; version: string; license: string; by: string; url: string; shipped: boolean }[]} */
export function collectPackages(root = process.cwd()) {
  const { packages } = json(resolve(root, 'package-lock.json')), { devDependencies = {} } = json(resolve(root, 'package.json'));
  const require = createRequire(resolve(root, 'package.json')), folders = require.resolve.paths('three') ?? [];
  return Object.entries(packages).flatMap(([key, { version, license, dev, devOptional, optional }]) => {
    const name = key.replace(/^.*node_modules\//, ''), shipped = !dev && !devOptional && !optional;
    // 跟著遊戲發布的全部列出，包括套件用到的套件；製作工具只列專案直接使用的。
    if (!key || !shipped && !(key === 'node_modules/' + name && name in devDependencies)) return [];
    const folder = folders.map(base => resolve(dirname(base), key)).find(existsSync);
    if (!folder) throw Error('沒有安裝：' + name);
    const { author, homepage, repository } = json(resolve(folder, 'package.json')), file = readdirSync(folder).find(item => /^licen[cs]e/i.test(item));
    const holders = (file ? readFileSync(resolve(folder, file), 'utf8') : '').split(/\r?\n/).map(line => line.trim()).filter(line => /^copyright\s+(\(c\)|©|\d)/i.test(line) && !/\[yyyy\]/.test(line));
    const by = [...new Set(holders.map(line => plain(line.replace(/^copyright\s*(\(c\)|©)?\s*[\d\s,–-]*(present)?[\s,]*/i, '').replace(/all rights reserved\.?/i, '').replace(/,?\s*https?:\S+/, ''))))].filter(Boolean).join('、')
      || plain(typeof author === 'string' ? author : author?.name ?? '') || name;
    const source = typeof repository === 'string' ? repository : repository?.url ?? '';
    const url = homepage?.startsWith('https:') ? homepage : source.replace(/^git\+/, '').replace(/^(git|ssh):\/\/(git@)?/, 'https://').replace(/\.git$/, '');
    return [{ name, version, license, by, url, shipped }];
  }).sort((one, two) => Number(two.shipped) - Number(one.shipped) || (one.name < two.name ? -1 : 1));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const list = collectPackages();
  writeFileSync(fileURLToPath(new URL('packages.json', import.meta.url)), JSON.stringify(list, null, 2) + '\n');
  console.log(`${list.length} 個套件`);
}
