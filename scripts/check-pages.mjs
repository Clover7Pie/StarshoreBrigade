import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { bossOf, budgets, registryProblems, releaseProblems, titleProblems } from '../src/game/shell/asset-rules.ts';

// 檢查要公開的 dist/：只有清單上的檔案、素材都有登記授權、沒有混進不該公開的內容。
export const dist = resolve('dist');
const read = file => readFileSync(resolve(dist, file), 'utf8');
// 設定了大廳網址的建置才能連線共鬥（正式發布一定要設定，見 ci.yml）。
const lobby = process.env.VITE_LOBBY_URL ?? '';
// 公開試玩頁以前發布過的網址，現在只負責帶到首頁（見 vite.config.mjs）。
const redirects = ['hunt.html', 'classic.html', 'demo.html', 'room.html'];
const rootFiles = ['index.html', ...redirects, 'sw.js', 'manifest.webmanifest', 'licenses.txt', '.nojekyll'];
for (const item of readdirSync(dist, { withFileTypes: true })) {
  assert(item.isDirectory() ? item.name === 'assets' : item.isFile() && rootFiles.includes(item.name),
    '停止發布，發現額外的檔案或目錄 ' + item.name);
}

const assets = readdirSync(resolve(dist, 'assets'), { withFileTypes: true });
assert(assets.every(file => file.isFile()), '不允許巢狀目錄或連結');

// 素材登記：src/assets/<類別>/<名稱>/asset.json。沒登記或缺授權就不發布。
const stamp = file => { const data = readFileSync(file); return { bytes: data.length, sha: createHash('sha256').update(data).digest('hex') }; };
const folders = [];
for (const kind of readdirSync('src/assets', { withFileTypes: true })) {
  assert(kind.isDirectory(), `停止發布，src/assets/${kind.name} 要放進「類別/名稱」資料夾`);
  for (const item of readdirSync(`src/assets/${kind.name}`, { withFileTypes: true })) {
    const folder = `${kind.name}/${item.name}`, path = `src/assets/${folder}`;
    assert(item.isDirectory(), `停止發布，${path} 要放進自己的資料夾`);
    const files = readdirSync(path, { withFileTypes: true });
    assert(files.every(file => file.isFile()), `停止發布，${path} 裡不能再有資料夾`);
    folders.push({
      folder, entry: existsSync(`${path}/asset.json`) ? JSON.parse(readFileSync(`${path}/asset.json`, 'utf8')) : null,
      files: files.filter(file => file.name !== 'asset.json').map(file => ({ name: file.name, ...stamp(`${path}/${file.name}`) })),
    });
  }
}
const stop = problems => assert(problems.length === 0, '停止發布，素材檢查沒通過：\n' + problems.join('\n'));
stop(registryProblems(folders));
const registered = new Set(folders.flatMap(item => item.files.map(file => file.sha)));
const shipped = [...readdirSync(dist, { withFileTypes: true }).filter(file => file.isFile()).map(file => file.name), ...assets.map(file => 'assets/' + file.name)]
  .map(name => ({ name, ...stamp(resolve(dist, name)) }));
stop(releaseProblems(shipped, registered));

function referenced(source, pattern) {
  const file = source.match(pattern)?.[1];
  assert(file, '缺少建置資源 ' + pattern);
  return file;
}
const page = read('index.html');
assert(page.includes('星岸破魔團') && page.includes('id="stage"'), '找不到遊戲首頁');
const base = [referenced(page, /src="\.\/(assets\/index-[\w-]+\.js)"/), referenced(page, /href="\.\/(assets\/index-[\w-]+\.css)"/)];
for (const file of redirects) assert(/location\.replace\('\.\/'/.test(read(file)) && !read(file).includes('type="module"'), '舊網址沒有帶到首頁 ' + file);
// 到標題的量：所有程式與樣式，加上標題場景的素材（取大的那份），比實際下載嚴格。
const code = shipped.filter(file => /\.(?:js|css|html)$/.test(file.name)).reduce((sum, file) => sum + file.bytes, 0);
const art = folders.filter(item => item.entry.scene === 'title').flatMap(item => item.files.filter(file => file.name === item.entry.files.full.file));
const bytes = art.reduce((sum, file) => sum + file.bytes, code);
stop(titleProblems(bytes));
// 離線清單要和實際輸出的檔案完全一致，對不上的話玩家永遠下載不完。
const listed = JSON.parse(read('sw.js').match(/^const BUILD = (.*);$/m)[1]);
for (const file of [...listed.shell, ...listed.files]) assert(stamp(resolve(dist, file.url)).bytes === file.bytes, '離線清單對不上 ' + file.url);
console.log('到標題畫面最多', (bytes / 1024 / 1024).toFixed(2), 'MB（未壓縮）');
// 上限由上面的檢查把關，這裡印出現在用了多少。
const megabytes = files => (files.reduce((sum, file) => sum + file.bytes, 0) / 1024 / 1024).toFixed(2);
const owners = [...Map.groupBy(folders.filter(item => bossOf(item.folder, item.entry)), item => bossOf(item.folder, item.entry))]
  .map(([boss, items]) => [boss, Number(megabytes(items.flatMap(item => item.files)))]).sort((a, b) => b[1] - a[1]);
console.log(`全部 ${megabytes(shipped)} MB（上限 ${budgets.total / 1024 / 1024}），每隻首領上限 ${budgets.boss / 1024 / 1024} MB，用最多的：`, owners.slice(0, 3).map(([boss, size]) => `${boss} ${size}`).join('、'));
// 各頁共用的程式區塊：從入口往下追，只收實際被引用的檔案。
const expected = new Set(base);
for (let grown = true; grown;) {
  grown = false;
  for (const file of [...expected].filter(name => name.endsWith('.js'))) {
    for (const [, name] of read(file).matchAll(/["'`]\.\/([\w.-]+\.js)["'`]/g)) {
      const next = 'assets/' + name;
      if (!expected.has(next) && assets.some(item => 'assets/' + item.name === next)) { expected.add(next); grown = true; }
    }
  }
}
// 圖片和延後載入的樣式由登記與程式引用決定，逐一確認真的有被用到。
for (const { name } of assets) {
  if (!/\.js$/.test(name) && [...expected].some(file => file.endsWith('.js') && read(file).includes(name))) expected.add('assets/' + name);
}
assert.deepEqual(assets.map(file => 'assets/' + file.name).sort(), [...expected].sort());
const release = [...rootFiles, ...expected].sort();
const scripts = [...expected].filter(name => name.endsWith('.js')).map(read);
// 連線共鬥必須連到建置時指定的大廳。漏設或寫錯時連線功能會悄悄消失。
if (lobby) assert(scripts.some(source => source.includes(lobby)), '停止發布，建置結果沒有指定的大廳網址');
// 模擬對局用的控制入口只給本機腳本，不能跟著公開。
assert(!scripts.some(source => /__starshore\w*Simulation|hunt-simulation/.test(source)), '停止發布，建置結果帶有模擬控制入口');
for (const file of release.filter(name => /\.(?:js|css|html|txt)$/.test(name))) {
  assert(!/m0-60-(victory|defeat)|reports\/m0|tests\/(unit|browser)|\.preview\/|\.spec\.ts/i.test(read(file)),
    '停止發布，發現測試資料或本機預覽路徑 ' + file);
  assert(!/sourceMappingURL|sourcesContent|localhost|file:\/\/|docs\/|\.scratch\/|[A-Z]:\\Users\\/i.test(read(file)), file);
}
// 抽卡還沒開放：公開建置裡不能有任何抽卡字樣。開放時拿掉這一段。
for (const file of release.filter(name => /\.(?:js|css|html|webmanifest)$/.test(name))) {
  assert(!/抽卡|卡池|保底|召喚 \d+ 次|starshore\.gacha|gacha-/.test(read(file)), '停止發布，隱藏中的抽卡外露 ' + file);
}
writeFileSync(resolve(dist, '.nojekyll'), '');
console.log('PASS 公開檔案清單', release);
