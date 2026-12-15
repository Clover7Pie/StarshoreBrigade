import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const dist = resolve('dist');
const read = file => readFileSync(resolve(dist, file), 'utf8');
const rootFiles = ['index.html', 'demo.html', 'licenses.txt', '.nojekyll'];
for (const item of readdirSync(dist, { withFileTypes: true })) {
  assert(item.isDirectory() ? item.name === 'assets' : item.isFile() && rootFiles.includes(item.name),
    '停止發布，發現額外的檔案或目錄 ' + item.name);
}

const assets = readdirSync(resolve(dist, 'assets'), { withFileTypes: true });
assert(assets.every(file => file.isFile()), '不允許巢狀目錄或連結');
function referenced(source, pattern) {
  const file = source.match(pattern)?.[1];
  assert(file, '缺少建置資源 ' + pattern);
  return file;
}
const html = read('index.html');
const demo = read('demo.html');
assert(html.includes('星岸破魔團') && html.includes('id="encounter">{}</script>'), '正式版必須使用正常開局');
const entry = referenced(html, /src="\.\/(assets\/index-[\w-]+\.js)"/);
const style = referenced(html, /href="\.\/(assets\/index-[\w-]+\.css)"/);
const practice = referenced(demo, /src="\.\/(assets\/demo-[\w-]+\.js)"/);
const shared = referenced(demo, /href="\.\/(assets\/modulepreload-polyfill-[\w-]+\.js)"/);
const beacon = 'assets/' + referenced(read(practice), /\.\/(beacon-[\w-]+\.js)/);
assert(read(entry).includes('迅斬') && read(practice).includes('破浪斬'), '找不到戰鬥或練習的出招程式');
const expected = [entry, style, practice, shared, beacon].sort();
assert.deepEqual(assets.map(file => 'assets/' + file.name).sort(), expected);
export const release = [...rootFiles, ...expected].sort();
for (const file of release.filter(name => name !== '.nojekyll')) {
  assert(!/m0-60-(victory|defeat)|reports\/m0|tests\/(unit|browser)|\.preview\/|\.spec\.ts/i.test(read(file)),
    '停止發布，發現測試資料或本機預覽路徑 ' + file);
  assert(!/sourceMappingURL|sourcesContent|localhost|file:\/\/|docs\/|\.scratch\/|[A-Z]:\\Users\\/i.test(read(file)), file);
}
writeFileSync(resolve(dist, '.nojekyll'), '');
console.log('PASS 公開檔案清單', release);
