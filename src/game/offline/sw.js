// 離線用的 service worker。建置時在最前面接上 BUILD（版本和檔案清單，見 vite.config.mjs）。
// 只管首頁（`./` 和 `./index.html` 是同一頁）和它的素材；別的頁面、別的網域一律不碰。
// 原則：任何一步出錯都改走網路，寧可沒有離線功能，也不能讓遊戲打不開。
/* global BUILD */
const PREFIX = 'starshore-offline-';
// 檔名帶雜湊的素材和程式共用一個快取：內容不會變，新舊版本各拿各的。
const FILES = PREFIX + 'files';
const PAGE = PREFIX + 'page-' + BUILD.version;
const KEPT = PREFIX + 'meta';
const at = path => new URL(path, self.location.href).href;
const PAGE_URL = at('index.html'), HOME_URL = at('./'), ASSETS = at('assets/');
/** 網址是不是首頁，不看 ? 和 # 後面的內容。 */
const isPage = url => [PAGE_URL, HOME_URL].includes(url.split(/[?#]/)[0]);
const known = new Map([...BUILD.files, ...BUILD.shell].map(file => [at(file.url), file]));
const code = BUILD.files.filter(file => /\.(?:js|css)$/.test(file.url));
const match = { ignoreVary: true };

/** 快取裡的那份；大小不對就當壞掉刪掉。 */
async function cached(cache, url, bytes) {
  const hit = await cache.match(url, match);
  if (!hit) return null;
  if (bytes === undefined || (await hit.clone().blob()).size === bytes) return hit;
  await cache.delete(url, match);
  return null;
}

async function store(cache, url, bytes, init) {
  const response = await fetch(url, init);
  if (!response.ok) throw Error('下載失敗：' + url);
  if ((await response.clone().blob()).size !== bytes) throw Error('清單對不上：' + url);
  await cache.put(url, response);
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const page = await caches.open(PAGE);
  for (const file of BUILD.shell) {
    const response = await fetch(at(file.url), { cache: 'reload' });
    if (!response.ok) throw Error('下載失敗：' + file.url);
    // 入口頁的檔名不變，大小也常常一樣，要比對內容才知道是不是這一版。
    const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
    const sha = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    if (sha !== file.sha) throw Error('版本標記不符：' + file.url);
    await page.put(at(file.url), response);
  }
  // 程式全部先拿齊，換上新版時一定開得起來。裝不成就維持舊版，下次再試。
  const files = await caches.open(FILES), queue = [...code];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let file; (file = queue.shift());) {
      if (await cached(files, at(file.url), file.bytes)) continue;
      await keep(files, file);
    }
  }));
  // 更新不能讓離線能力倒退：所有分頁關掉後新版會自己啟用，所以原本能離線玩的東西要先抓齊才算裝好。
  // 中途失敗就維持舊版，已經抓到的下次不用重抓。
  for (const file of await carried(files)) if (!await cached(files, at(file.url), file.bytes)) await keep(files, file);
})().catch(error => {
  if (error.name === 'QuotaExceededError') new BroadcastChannel(PREFIX + 'news').postMessage('full');
  throw error;
})));

const keep = (cache, file) => store(cache, at(file.url), file.bytes).catch(() => store(cache, at(file.url), file.bytes, { cache: 'reload' }));

/** 目前啟用的版本下載過的檔案，在這一版的對應檔。 */
async function carried(files) {
  const saved = await (await caches.open(KEPT)).match(at('active'));
  if (!saved) return [];
  const old = await saved.json(), have = new Set((await files.keys()).map(request => request.url));
  const got = new Map(old.filter(file => file.key).map(file => [file.key, have.has(at(file.url))]));
  // 舊版本體齊全（開得起來）的話，這版新增的檔案也要一起帶上。
  const playable = old.every(file => file.boss || file.asset?.startsWith('audio/music-battle') || have.has(at(file.url)));
  return BUILD.files.filter(file => file.key && (got.get(file.key) || playable && !got.has(file.key)));
}

/** 清掉用不到的舊檔。還有別的分頁開著時什麼都不刪，它可能還在用。 */
async function prune() {
  const tabs = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(tab => isPage(tab.url));
  const meta = await caches.open(KEPT), saved = await meta.match(at('kept'));
  const previous = saved ? await saved.json() : [];
  const current = BUILD.files.map(file => at(file.url));
  const alone = tabs.length <= 1;
  if (alone) {
    // 上一版的檔案多留一輪。
    const keep = new Set([...current, ...previous]), files = await caches.open(FILES);
    for (const request of await files.keys()) if (!keep.has(request.url)) await files.delete(request);
    for (const name of await caches.keys()) if (name.startsWith(PREFIX + 'page-') && name !== PAGE) await caches.delete(name);
  }
  await meta.put(at('kept'), Response.json(alone ? current : [...new Set([...current, ...previous])]));
}

self.addEventListener('activate', event => event.waitUntil((async () => {
  await prune().catch(() => {});
  await caches.open(KEPT).then(meta => meta.put(at('active'), Response.json(BUILD.files))).catch(() => {});
  await self.clients.claim();
})()));

/** 入口頁：快取齊全就用快取（離線也開得起來，版本一致）；缺了東西先走網路。 */
async function page(request) {
  let hit = null;
  try {
    hit = await cached(await caches.open(PAGE), PAGE_URL, BUILD.shell.find(file => file.url === 'index.html').bytes);
    if (hit) {
      const have = new Set((await (await caches.open(FILES)).keys()).map(entry => entry.url));
      if (code.every(file => have.has(at(file.url)))) return hit;
    }
  } catch { /* 快取壞了就走網路 */ }
  try {
    const response = await fetch(request);
    if (response.ok || !hit) return response;
    return hit;
  } catch (error) {
    if (hit) return hit;
    throw error;
  }
}

async function file(event, url) {
  const entry = known.get(url);
  let cache = null;
  try {
    cache = await caches.open(entry && !url.startsWith(ASSETS) ? PAGE : FILES);
    const hit = await cached(cache, url, entry?.bytes);
    if (hit) return hit;
  } catch { /* 快取壞了就走網路 */ }
  const response = await fetch(event.request);
  // 玩到什麼就先留下什麼。空間不夠就算了。
  if (cache && entry && response.status === 200) {
    const copy = response.clone();
    event.waitUntil((async () => { if ((await copy.clone().blob()).size === entry.bytes) await cache.put(url, copy); })().catch(() => {}));
  }
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = request.url.split(/[?#]/)[0];
  if (request.mode === 'navigate') { if (isPage(url)) event.respondWith(page(request)); return; }
  // 清單裡的檔案，以及舊分頁還會要的上一版檔案。
  if (known.has(url) || url.startsWith(ASSETS)) event.respondWith(file(event, url));
});

self.addEventListener('message', event => {
  if (event.data === 'manifest') event.ports[0]?.postMessage(BUILD);
  if (event.data === 'skip') void self.skipWaiting();
});
