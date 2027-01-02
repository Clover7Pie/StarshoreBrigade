// 頁面這邊：註冊 service worker、在背景下載、回報進度、發現新版。
// 只有正式建置會啟用；測試和量測網址（?debug）要另外加 &offline 才啟用。
import type { BossId } from '../../hunt/roster';
import { openCampaign } from '../campaign/store';
import { bossReady, downloadOrder, groups, type Groups, type Manifest, type OfflineFile, sizeOf, withNext } from './plan';

export type Status =
  | 'off'        // 這個瀏覽器或這次開啟沒有離線功能
  | 'preparing'  // 還在準備清單
  | 'downloading' | 'done'
  | 'battle' | 'saver' | 'offline' // 暫停中的原因
  | 'full' | 'failed';
export interface Snapshot {
  readonly status: Status;
  readonly bytes: number;
  readonly total: number;
  readonly all: Groups | null;
  readonly have: ReadonlySet<string>;
  /** 新版已經下載好，等玩家按。 */
  readonly update: boolean;
}

const FILES = 'starshore-offline-files';
const retryAfter = 20_000, checkEvery = 30 * 60_000;

let registration: ServiceWorkerRegistration | null = null;
let current: Manifest | null = null;
let all: Groups | null = null;
let next: { worker: ServiceWorker; files: readonly OfflineFile[] } | null = null;
const have = new Set<string>();
let status: Status = 'off', forced = false, inBattle = false, running = false, updateReady = false, applying = false;
let stale = false, starting = false;
let checked = 0, retry = 0, onApply: () => void = () => location.reload();
const listeners = new Set<() => void>();

const tell = () => { for (const listener of listeners) listener(); };
const set = (value: Status) => { status = value; tell(); };
const absolute = (url: string) => new URL(url, location.href).href;
const saver = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

export function snapshot(): Snapshot {
  const files = current ? withNext(current.files, next?.files ?? []) : [];
  return { status, bytes: sizeOf(files, have), total: sizeOf(files), all, have, update: updateReady };
}
/** 首頁提示只看有沒有新版，不必每下載一個檔案就重算整份清單大小。 */
export const hasUpdate = () => updateReady;
export function onOffline(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

/** 沒網路時這隻首領還不能打。離線功能沒啟用、清單還沒拿到時不擋。 */
export function missingOffline(boss: BossId, online = navigator.onLine): boolean {
  return !online && !!all && have.size > 0 && !bossReady(all, boss, have);
}

function ask(worker: ServiceWorker): Promise<Manifest> {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel(), timer = setTimeout(() => reject(Error('清單沒有回應')), 10_000);
    channel.port1.onmessage = event => { clearTimeout(timer); resolve(event.data as Manifest); };
    worker.postMessage('manifest', [channel.port2]);
  });
}

/** 對照快取：哪些檔案已經在了（大小要對）。 */
async function scan(files: readonly OfflineFile[]) {
  const cache = await caches.open(FILES);
  const keys = new Set((await cache.keys()).map(request => request.url));
  const pending: OfflineFile[] = [];
  for (const file of files) {
    const url = absolute(file.url);
    if (!keys.has(url)) { have.delete(file.url); continue; }
    if (!have.has(file.url)) pending.push(file);
  }
  // 一次只讀幾份，避免幾百個檔案逐一等待，也不讓所有圖和音樂一起進記憶體。
  const batch = 4;
  for (let i = 0; i < pending.length; i += batch) {
    const results = await Promise.allSettled(pending.slice(i, i + batch).map(async file => {
      const url = absolute(file.url);
      const hit = await cache.match(url, { ignoreVary: true });
      if (hit && (await hit.blob()).size === file.bytes) have.add(file.url); else await cache.delete(url, { ignoreVary: true });
    }));
    for (const result of results) if (result.status === 'rejected') throw result.reason;
  }
}

async function fetchInto(cache: Cache, file: OfflineFile) {
  const url = absolute(file.url);
  // 第二次跳過瀏覽器自己的暫存：那一份可能就是壞的。
  for (const init of [undefined, { cache: 'reload' as const }]) {
    const response = await fetch(url, init);
    if (!response.ok) continue;
    if ((await response.clone().blob()).size !== file.bytes) continue;
    await cache.put(url, response);
    have.add(file.url);
    return;
  }
  throw Error('下載的內容和清單對不上：' + file.url);
}

const paused = (): Status | null => !navigator.onLine ? 'offline' : inBattle ? 'battle' : saver() && !forced ? 'saver' : null;

/** 把目前版本（和等著換上的新版）缺的檔案抓下來。戰鬥、離線和省流量時停手。 */
async function pump() {
  if (running || !current) return;
  running = true;
  clearTimeout(retry);
  try {
    const cache = await caches.open(FILES);
    const wanted = () => {
      const save = openCampaign().save;
      const currentOrder = downloadOrder(current!.files, save);
      if (!next) return currentOrder;
      // 新舊清單的同一個檔案是兩個物件，按含雜湊的網址去重，仍先抓新版。
      const first = downloadOrder(next.files, save), urls = new Set(first.map(file => file.url));
      return [...first, ...currentOrder.filter(file => !urls.has(file.url))];
    };
    await scan(wanted());
    for (;;) {
      const queue = wanted().filter(file => !have.has(file.url));
      if (!queue.length) break;
      const why = paused();
      if (why) return set(why);
      set('downloading');
      let failure: unknown;
      // 半路冒出新版就重排，新版的對應檔要排到前面。
      const target = next;
      await Promise.all(Array.from({ length: 3 }, async () => {
        for (let file; !failure && !paused() && next === target && (file = queue.shift());) {
          await fetchInto(cache, file).then(tell, error => { failure = error; });
        }
      }));
      if (failure) throw failure;
    }
    set('done');
    ready();
  } catch (error) {
    console.warn('離線資料沒下載完', error);
    const full = error instanceof DOMException && error.name === 'QuotaExceededError';
    set(full ? 'full' : navigator.onLine ? 'failed' : 'offline');
    if (!full && navigator.onLine) {
      retry = window.setTimeout(() => void pump(), retryAfter);
      // 檔案不見了可能是伺服器已經換版。
      void registration?.update().catch(() => {});
    }
  } finally { running = false; }
}

function ready() {
  if (next && !updateReady && next.files.every(file => have.has(file.url))) { updateReady = true; tell(); }
}

async function found(worker: ServiceWorker) {
  const manifest = await ask(worker);
  next = { worker, files: manifest.files };
  // 原本下載過的部分在安裝時已經拿齊。省流量時不再多抓，直接提示。
  if (saver() && !forced) updateReady = true;
  await scan(next.files);
  ready();
  tell();
  void pump();
}

function watch(reg: ServiceWorkerRegistration) {
  const follow = (worker: ServiceWorker) => {
    const settled = () => { if (worker.state === 'installed' && reg.active && reg.active !== worker) void found(worker).catch(error => console.warn('新版清單沒拿到', error)); };
    worker.addEventListener('statechange', settled);
    settled();
  };
  reg.addEventListener('updatefound', () => { if (reg.installing) follow(reg.installing); });
  // 開頁前就裝好、或正在裝的新版。
  if (reg.waiting) follow(reg.waiting); else if (reg.installing && reg.active) follow(reg.installing);
}

/** 換畫面時告訴我：戰鬥中不抓；回到標題或港口時順便看有沒有新版。 */
export function atScreen(path: readonly string[]) {
  const battle = path.includes('battle');
  if (battle !== inBattle) { inBattle = battle; if (!battle) void pump(); else tell(); }
  const top = path.at(-1);
  if (registration && (top === 'title' || top === 'port') && navigator.onLine && Date.now() - checked > checkEvery) {
    checked = Date.now();
    void registration.update().catch(() => {});
  }
}

/** 設定頁的「下載」和「再試一次」。省流量模式下按了才抓。 */
export function download() { forced = true; resume(); }
/** 還沒裝好就重新安裝，裝好了就接著抓。 */
const resume = () => void (current ? pump() : setup());

/** 玩家按了更新：換上新版，換好後重新整理。 */
export function applyUpdate() {
  if (applying) return;
  // 別的分頁已經換好了：這裡只差重新整理。
  if (stale || next?.worker.state !== 'installed') return onApply();
  applying = true;
  next.worker.postMessage('skip');
}

/** 開不起來時的重來：丟掉入口頁和程式的快取，下載好的圖和音樂留著。 */
export async function resetOffline() {
  if (!('serviceWorker' in navigator) || !await reachable()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration('./');
    if (!reg) return;
    await reg.unregister();
    for (const name of await caches.keys()) if (name.startsWith('starshore-offline-page-')) await caches.delete(name);
    const files = await caches.open(FILES);
    for (const request of await files.keys()) if (/\.(?:js|css)$/.test(request.url)) await files.delete(request);
  } catch { /* 清不掉就照常重新整理 */ }
}

export function offlineWanted() {
  const query = new URLSearchParams(location.search);
  return import.meta.env.PROD && isSecureContext && 'serviceWorker' in navigator && 'caches' in self && (!query.has('debug') || query.has('offline'));
}

export async function startOffline(reload: () => void) {
  onApply = reload;
  if (!offlineWanted()) return;
  const workers = navigator.serviceWorker;
  let controller = workers.controller;
  workers.addEventListener('controllerchange', () => {
    const replaced = controller;
    controller = workers.controller;
    if (applying) { applying = false; onApply(); }
    // 不是這個分頁按的：可能正在戰鬥，不重新整理，只記著等玩家在標題或港口按。
    else if (replaced) { stale = true; next = null; updateReady = true; tell(); }
  });
  // 安裝時空間不足，只有 service worker 知道。
  new BroadcastChannel('starshore-offline-news').onmessage = event => { if (event.data === 'full' && !current) set('full'); };
  addEventListener('online', resume);
  addEventListener('offline', () => {
    if (current) void scan(current.files).then(() => {
      const { bytes, total } = snapshot();
      set(bytes === total ? 'done' : 'offline');
    });
  });
  await setup();
}

/** 註冊、拿清單、開始下載。失敗了晚點再來，也可以由「再試一次」叫起來。 */
async function setup() {
  if (starting || current) return;
  starting = true;
  clearTimeout(retry);
  set('preparing');
  const workers = navigator.serviceWorker;
  try {
    // 範圍是網站根目錄：`./` 和 `./index.html` 都要管得到。哪些頁面走快取由 sw.js 決定。
    await workers.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(error => { if (navigator.onLine) throw error; });
    registration = await workers.getRegistration('./') ?? null;
    if (!registration) throw Error('沒有註冊到');
    const reg = registration;
    if (!reg.active) await new Promise<void>((resolve, reject) => {
      const worker = reg.installing ?? reg.waiting;
      if (!worker) return reject(Error('安裝沒有開始'));
      const check = () => { if (reg.active) resolve(); else if (worker.state === 'redundant') reject(Error('安裝失敗')); };
      worker.addEventListener('statechange', check);
      check();
    });
    const manifest = await ask(reg.active!);
    all = groups(manifest.files);
    current = manifest;
    watch(reg);
    // 裝成 App 的人，請瀏覽器盡量別清掉。
    if (matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) void navigator.storage?.persist?.().catch(() => {});
    await scan(current.files);
    tell();
    await pump();
  } catch (error) {
    console.warn('離線功能沒有啟動', error);
    if ((status as Status) !== 'full') set(navigator.onLine ? 'failed' : 'offline');
    retry = window.setTimeout(resume, retryAfter);
  } finally { starting = false; }
}

/** 伺服器真的連得到。`onLine` 在沒有外網的 Wi-Fi 上也是 true。 */
async function reachable() {
  try {
    const response = await fetch('./sw.js?ping=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    return response.ok && (await response.text()).startsWith('const BUILD');
  } catch { return false; }
}
