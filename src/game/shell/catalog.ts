// 所有「一個資料夾一份」的內容都在這裡自動彙整。加內容只要新增資料夾，不必改這個檔案。
import type { StageSetDef } from '../stage/types';
import type { AssetEntry, AssetFile } from './asset-rules';
import { collect, collectLazy } from './collect';
import type { ScreenDef } from './types';

/** 素材登記：`src/assets/<類別>/<名稱>/asset.json`。 */
export const assets = collect('素材', import.meta.glob<AssetEntry>('../../assets/*/*/asset.json', { eager: true, import: 'default' }));

/** 登記的檔案對應到建置後的網址。圖片一律獨立成檔，不內嵌進程式。 */
const urls = import.meta.glob<string>(['../../assets/*/*/*', '!**/asset.json'], { eager: true, import: 'default', query: '?url&no-inline' });
/** `large`、`icon` 是劍的工坊大圖和小圖示。沒有那一份就退回 `full`。 */
export function assetUrl(entry: AssetEntry, size: 'full' | 'small' | 'large' | 'icon'): string {
  const files = entry.files as Readonly<Record<string, AssetFile | undefined>>;
  const file = (files[size] ?? entry.files.full).file, url = urls[`../../assets/${entry.id}/${file}`];
  if (!url) throw Error(`素材檔案不存在：${entry.id}/${file}`);
  return url;
}

/**
 * 畫面：`src/game/screens/<代號>/screen.ts`，或功能資料夾自己的 `src/game/<代號>/screen.ts`（例如港口）。
 * `shell/placeholder` 是還沒做的畫面，正式版一出現就自動讓位。
 */
export const screens = collect('畫面', import.meta.glob<ScreenDef>(
  ['../screens/*/screen.ts', '../screens/*/*/screen.ts', '../*/screen.ts', './placeholder/*/screen.ts'], { eager: true, import: 'default' }));

/** 3D 場景：`src/game/stage/sets/<代號>/set.ts`，或跟著畫面放在 `src/game/<代號>/set.ts`。進場時才載入程式。 */
export const sets = collectLazy(import.meta.glob<StageSetDef>(
  ['../stage/sets/*/set.ts', '../*/set.ts', '../screens/*/set.ts'], { import: 'default' }));

/** 劇本與首領：進到那一段才載入。內容格式由各自的票決定。劍是素材的一類，在 `assets` 的 `swords/<代號>`。 */
export const stories = collectLazy(import.meta.glob('../story/scripts/*/index.ts', { import: 'default' }));
export const bosses = collectLazy(import.meta.glob('../bosses/*/index.ts', { import: 'default' }));
