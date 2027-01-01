// 素材登記的規則。遊戲、單元測試和發布清單檢查（scripts/check-pages.mjs，由 Node 直接執行）共用，
// 所以這裡不能引用瀏覽器或 Vite 的東西。

export type AssetSize = 'full' | 'small';
export interface AssetFile { readonly file: string; readonly width?: number; readonly height?: number }

/** `src/assets/<類別>/<名稱>/asset.json` 的內容。 */
export interface AssetEntry {
  readonly id: string;
  /** 做什麼用的，一句話。 */
  readonly use: string;
  /** 哪個場景先用到，用來算各階段的下載量。 */
  readonly scene: string;
  /** 戰場這類素材算在哪隻首領的額度裡。`bosses/<代號>` 不用寫。 */
  readonly boss?: string;
  readonly kind: 'image' | 'audio' | 'data' | 'font';
  /** 圖片要有 `full`；給 3D 貼圖用的另備手機版 `small`。 */
  readonly files: { readonly full: AssetFile; readonly small?: AssetFile; /** 小人圖集的版面，程式直接引用，不當圖片載入。 */ readonly layout?: AssetFile };
  /** 外部素材要另外寫作者和網址。 */
  readonly source: { readonly kind: 'original' | 'external'; readonly method: string; readonly record?: string; readonly author?: string; readonly url?: string };
  readonly license: { readonly name: string; readonly terms: string };
}

/** 磁碟上的一份登記：資料夾、登記內容，以及資料夾裡實際有的檔案。 */
export interface AssetFolder {
  readonly folder: string;
  readonly entry: AssetEntry | null;
  readonly files: readonly { readonly name: string; readonly bytes: number; readonly sha: string }[];
}
export interface ShippedFile { readonly name: string; readonly bytes: number; readonly sha: string }

const MB = 1024 * 1024;
/** 體積上限（規格「生圖與素材管理」）。到標題的量含程式，用未壓縮大小算，比實際下載嚴格。 */
export const budgets = { title: 4 * MB, boss: 8 * MB, total: 80 * MB } as const;

const filled = (value: unknown) => typeof value === 'string' && value.trim().length > 0;
const megabytes = (bytes: number) => (bytes / MB).toFixed(2) + ' MB';

/** 算在哪一份額度裡：登記寫明的首領優先，沒寫就照資料夾名稱。首領本體和牠的戰場算在同一隻。 */
export const bossOf = (folder: string, entry: AssetEntry | null) => entry?.boss ?? /^(?:bosses|scenes)\/([\w-]+)$/.exec(folder)?.[1];

/** 登記本身的問題：缺來源、缺授權、檔案對不上。空陣列代表可以用。 */
export function registryProblems(folders: readonly AssetFolder[]): string[] {
  const problems: string[] = [], boss = new Map<string, number>();
  for (const { folder, entry, files } of folders) {
    if (!entry) { problems.push(`${folder} 沒有登記（缺 asset.json）`); continue; }
    if (entry.id !== folder) problems.push(`${folder} 的代號寫成 ${entry.id}`);
    if (!filled(entry.use) || !filled(entry.scene) || !filled(entry.kind)) problems.push(`${folder} 沒寫用途、場景或種類`);
    if (!filled(entry.source?.method)) problems.push(`${folder} 沒有來源`);
    if (entry.source?.kind === 'external' && (!filled(entry.source.author) || !filled(entry.source.url))) problems.push(`${folder} 是外部素材，要寫作者和網址`);
    if (!filled(entry.license?.name) || !filled(entry.license?.terms)) problems.push(`${folder} 沒有授權資料`);
    const listed = Object.values(entry.files ?? {}).map(file => file.file);
    if (!entry.files?.full) problems.push(`${folder} 沒有登記檔案`);
    for (const name of listed) if (!files.some(file => file.name === name)) problems.push(`${folder} 登記的 ${name} 不存在`);
    for (const { name } of files) if (!listed.includes(name)) problems.push(`${folder}/${name} 沒有登記`);
    const owner = bossOf(folder, entry);
    if (owner) boss.set(owner, (boss.get(owner) ?? 0) + files.reduce((sum, file) => sum + file.bytes, 0));
  }
  for (const [name, bytes] of boss) if (bytes > budgets.boss) problems.push(`${name} 的素材共 ${megabytes(bytes)}，超過 ${megabytes(budgets.boss)}`);
  return problems;
}

const code = /\.(?:js|css|html|txt|webmanifest)$|^\.nojekyll$/;
/** 要發布的檔案和登記對照：程式以外的每個檔案，內容都要和某份已登記的檔案相同。 */
export function releaseProblems(shipped: readonly ShippedFile[], registered: ReadonlySet<string>): string[] {
  const problems = shipped.filter(file => !code.test(file.name) && !registered.has(file.sha)).map(file => `${file.name} 沒有登記`);
  const total = shipped.reduce((sum, file) => sum + file.bytes, 0);
  if (total > budgets.total) problems.push(`全部共 ${megabytes(total)}，超過 ${megabytes(budgets.total)}`);
  return problems;
}

/** 到標題畫面為止要下載的量：入口頁、入口程式一路引用到的程式與樣式，加上標題場景的素材（取較大的版本）。 */
export function titleProblems(bytes: number): string[] {
  return bytes > budgets.title ? [`到標題畫面共 ${megabytes(bytes)}，超過 ${megabytes(budgets.title)}`] : [];
}
