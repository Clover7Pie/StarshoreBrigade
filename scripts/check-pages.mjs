import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const dist = resolve('dist');
const read = file => readFileSync(resolve(dist, file), 'utf8');
const files = readdirSync(dist, { recursive: true, withFileTypes: true });
for (const file of files) {
  const atRoot = resolve(file.parentPath) === dist;
  const permitted = atRoot
    ? (file.isDirectory() && file.name === 'assets') ||
      (file.isFile() && ['index.html', 'licenses.txt', '.nojekyll'].includes(file.name))
    : file.isFile() && /^(index|beacon)-[\w-]+\.js$/.test(file.name);
  assert(permitted, '停止發布，發現額外的檔案或目錄 ' + file.name);
}
const html = read('index.html');
const entry = html.match(/src="\.\/(assets\/index-[\w-]+\.js)"/)?.[1];
assert(entry && html.includes('星岸破魔團'), '缺少可在網站子路徑載入的入口');
const code = read(entry);
const scene = code.match(/\.\/(beacon-[\w-]+\.js)/)?.[1];
assert(scene && code.includes('破浪斬'), '找不到出招程式或 3D 模組');
const beacon = 'assets/' + scene;
assert.deepEqual(readdirSync(resolve(dist, 'assets')).sort(), [beacon, entry].map(p => p.slice(7)));
for (const file of ['index.html', entry, beacon, 'licenses.txt']) {
  assert(!/sourceMappingURL|sourcesContent|localhost|file:\/\/|docs\/|[A-Z]:\\Users\\/i.test(read(file)), file);
}
writeFileSync(resolve(dist, '.nojekyll'), '');
export const release = ['.nojekyll', 'index.html', 'licenses.txt', entry, beacon].sort();
console.log('PASS 公開檔案清單', release);
