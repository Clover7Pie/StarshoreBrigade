import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { registryProblems, releaseProblems, titleProblems } from '../src/game/shell/asset-rules.ts';

// 預設檢查公開試玩頁的 dist/。STARSHORE_GAME=1 時改檢查新版入口的測試建置（見 vite.config.mjs）。
const game = process.env.STARSHORE_GAME === '1';
export const dist = resolve(game ? '.preview/game' : 'dist');
const read = file => readFileSync(resolve(dist, file), 'utf8');
// 設定了大廳網址的建置才有連線共鬥頁面（正式發布一定要設定，見 ci.yml）。
const lobby = process.env.VITE_LOBBY_URL ?? '';
const rootFiles = game ? ['game.html', 'sw.js', 'manifest.webmanifest', 'licenses.txt', '.nojekyll'] : ['index.html', 'hunt.html', 'classic.html', 'demo.html', 'licenses.txt', '.nojekyll', ...(lobby ? ['room.html'] : [])];
for (const item of readdirSync(dist, { withFileTypes: true })) {
  assert(item.isDirectory() ? item.name === 'assets' : item.isFile() && rootFiles.includes(item.name),
    '停止發布，發現額外的檔案或目錄 ' + item.name);
}

const assets = readdirSync(resolve(dist, 'assets'), { withFileTypes: true });
assert(assets.every(file => file.isFile()), '不允許巢狀目錄或連結');

// 素材登記：src/assets/<類別>/<名稱>/asset.json。兩種建置都檢查，沒登記或缺授權就不發布。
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
// 舊版港口插圖不在 src/assets，單獨登記。README 只寫是專案的概念圖，來源待專案擁有者確認；票 51 移除舊頁面時一起刪掉。
const legacy = [{ folder: 'legacy/lobby',
  entry: { id: 'legacy/lobby', use: '舊版港口插圖', scene: 'legacy', kind: 'image', files: { full: { file: 'lobby.png' } },
    source: { kind: 'original', method: '專案概念圖', record: 'README.md' }, license: { name: '專案原有素材', terms: '專案原有的概念圖，來源待專案擁有者確認' } },
  files: [{ name: 'lobby.png', ...stamp('docs/art/lobby.png') }] }];
const stop = problems => assert(problems.length === 0, '停止發布，素材檢查沒通過：\n' + problems.join('\n'));
stop(registryProblems([...folders, ...legacy]));
const registered = new Set([...folders, ...(game ? [] : legacy)].flatMap(item => item.files.map(file => file.sha)));
const shipped = [...readdirSync(dist, { withFileTypes: true }).filter(file => file.isFile()).map(file => file.name), ...assets.map(file => 'assets/' + file.name)]
  .map(name => ({ name, ...stamp(resolve(dist, name)) }));
stop(releaseProblems(shipped, registered));

function referenced(source, pattern) {
  const file = source.match(pattern)?.[1];
  assert(file, '缺少建置資源 ' + pattern);
  return file;
}
const base = [];
if (game) {
  const page = read('game.html');
  assert(page.includes('星岸破魔團') && page.includes('id="stage"'), '找不到新版入口');
  base.push(referenced(page, /src="\.\/(assets\/game-[\w-]+\.js)"/), referenced(page, /href="\.\/(assets\/game-[\w-]+\.css)"/));
  // 到標題的量：所有程式與樣式，加上標題場景的素材（取大的那份），比實際下載嚴格。
  const code = shipped.filter(file => /\.(?:js|css|html)$/.test(file.name)).reduce((sum, file) => sum + file.bytes, 0);
  const art = folders.filter(item => item.entry.scene === 'title').flatMap(item => item.files.filter(file => file.name === item.entry.files.full.file));
  const bytes = art.reduce((sum, file) => sum + file.bytes, code);
  stop(titleProblems(bytes));
  // 離線清單要和實際輸出的檔案完全一致，對不上的話玩家永遠下載不完。
  const listed = JSON.parse(read('sw.js').match(/^const BUILD = (.*);$/m)[1]);
  for (const file of [...listed.shell, ...listed.files]) assert(stamp(resolve(dist, file.url)).bytes === file.bytes, '離線清單對不上 ' + file.url);
  console.log('到標題畫面最多', (bytes / 1024 / 1024).toFixed(2), 'MB（未壓縮）');
} else {
  const html = read('index.html');
  const battle = read('hunt.html');
  const classic = read('classic.html');
  const demo = read('demo.html');
  assert(html.includes('星岸破魔團') && html.includes('id="port"') && battle.includes('id="stage"'), '找不到港口或討伐戰');
  assert(classic.includes('id="encounter">{}</script>'), '舊版單人戰鬥必須使用正常開局');
  const entry = referenced(html, /src="\.\/(assets\/index-[\w-]+\.js)"/);
  const style = referenced(html, /href="\.\/(assets\/index-[\w-]+\.css)"/);
  const hunt = referenced(battle, /src="\.\/(assets\/hunt-[\w-]+\.js)"/);
  const huntStyle = referenced(battle, /href="\.\/(assets\/hunt-[\w-]+\.css)"/);
  const rules = referenced(html, /href="\.\/(assets\/sword-flash-[\w-]+\.js)"/);
  const town = 'assets/' + referenced(read(entry), /(lobby-[\w-]+\.png)/);
  assert.deepEqual(readFileSync(resolve(dist, town)), readFileSync('docs/art/lobby.png'), '港口插圖不符');
  // 劍技規則放在哪個共用區塊取決於建置時有沒有連線共鬥頁面；工坊與討伐戰載入同一份就好。
  const ruleChunk = [...html.matchAll(/href="\.\/(assets\/[\w-]+\.js)"/g)].map(match => match[1]).find(file => read(file).includes('並斬'));
  assert(ruleChunk && battle.includes('./' + ruleChunk) && read(entry).includes('./hunt.html'),
    '工坊和討伐戰必須共用劍技規則');
  const single = referenced(classic, /src="\.\/(assets\/classic-[\w-]+\.js)"/);
  const singleStyle = referenced(classic, /href="\.\/(assets\/classic-[\w-]+\.css)"/);
  const practice = referenced(demo, /src="\.\/(assets\/demo-[\w-]+\.js)"/);
  const shared = referenced(demo, /href="\.\/(assets\/modulepreload-polyfill-[\w-]+\.js)"/);
  const beacon = 'assets/' + referenced(read(practice), /\.\/(beacon-[\w-]+\.js)/);
  assert(read(single).includes('迅斬') && read(practice).includes('破浪斬'), '找不到戰鬥或練習的出招程式');
  base.push(entry, style, hunt, huntStyle, rules, town, single, singleStyle, practice, shared, beacon);
  if (lobby) {
    const room = read('room.html');
    assert(room.includes('id="lobby"') && room.includes('連線共鬥'), '找不到連線共鬥頁面');
    const roomScript = referenced(room, /src="\.\/(assets\/room-[\w-]+\.js)"/);
    base.push(roomScript, referenced(room, /href="\.\/(assets\/room-[\w-]+\.css)"/));
    // 網站版連線共鬥必須連到建置時指定的大廳，港口也要有入口。
    assert(read(roomScript).includes(lobby), '連線共鬥沒有連到指定的大廳網址');
    assert(read(entry).includes('./room.html'), '港口沒有連線共鬥入口');
  }
}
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
// 新版入口的圖片和延後載入的樣式由登記與程式引用決定，逐一確認真的有被用到。
if (game || lobby) for (const { name } of assets) {
  if (!/\.js$/.test(name) && [...expected].some(file => file.endsWith('.js') && read(file).includes(name))) expected.add('assets/' + name);
}
assert.deepEqual(assets.map(file => 'assets/' + file.name).sort(), [...expected].sort());
export const release = [...rootFiles, ...expected].sort();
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
