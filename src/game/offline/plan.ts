// 離線資料怎麼分組、先下載什麼、哪隻首領備妥了。只有計算，不碰瀏覽器。
import { bossIds, type BossId } from '../../hunt/roster';
import { battleMusic } from '../audio/cues';
import { nextBoss, road, roadOrder } from '../campaign/road';
import type { CampaignSave } from '../campaign/save';

/** 一個要下載的檔案。清單在建置時寫進 service worker。 */
export interface OfflineFile {
  readonly url: string;
  readonly bytes: number;
  /** 素材代號，例如 `audio/music-port`。程式沒有。 */
  readonly asset?: string;
  /** 只有打這隻首領才用得到。 */
  readonly boss?: string;
}
export interface Manifest {
  readonly version: string;
  /** 檔名不含雜湊的入口頁等，由 service worker 依版本保存。 */
  readonly shell: readonly OfflineFile[];
  readonly files: readonly OfflineFile[];
}

export interface Groups {
  /** 遊戲本體與港口：每一場都要。 */
  readonly base: readonly OfflineFile[];
  /** 打這隻首領另外需要的：牠的動作和圖，以及那幾首戰鬥音樂。同一首可能好幾隻共用。 */
  readonly bosses: Readonly<Record<BossId, readonly OfflineFile[]>>;
}

/** 這隻首領四個階段會放的音樂素材。第四階的變奏沿用原曲的檔案。 */
export function musicOf(boss: BossId): string[] {
  return [...new Set([0, 1, 2, 3].map(form => 'audio/music-' + battleMusic(form, boss).replace(/^battle-(dragon|eclipse)-phase4$/, 'battle-$1')))];
}

export function groups(files: readonly OfflineFile[]): Groups {
  const fight = (file: OfflineFile) => !!file.asset?.startsWith('audio/music-battle');
  const bosses = Object.fromEntries(bossIds.map(id => {
    const music = new Set(musicOf(id));
    return [id, files.filter(file => file.boss === id || music.has(file.asset ?? ''))];
  })) as unknown as Groups['bosses'];
  return { base: files.filter(file => !file.boss && !fight(file)), bosses };
}

/** 首領的下載順序：第一章，再來是下一隻要打的，其餘照主線。 */
export function bossOrder(save: CampaignSave): BossId[] {
  const next = nextBoss(save);
  return [...new Set([...roadOrder.filter(id => road[id].chapter === 1), ...next ? [next] : [], ...roadOrder])];
}

// 本體裡先拿開得起畫面的東西，聲音放後面，音樂最大放最後。
const rank = (file: OfflineFile) => file.asset?.startsWith('audio/music') ? 2 : file.asset?.startsWith('audio/') ? 1 : 0;

export function downloadOrder(files: readonly OfflineFile[], save: CampaignSave): OfflineFile[] {
  const { base, bosses } = groups(files);
  return [...new Set([...[...base].sort((a, b) => rank(a) - rank(b)), ...bossOrder(save).flatMap(id => bosses[id]), ...files])];
}

/** 打這隻首領需要的檔案全部在快取裡，才算備妥。 */
export function bossReady(all: Groups, boss: BossId, have: ReadonlySet<string>): boolean {
  return [...all.base, ...all.bosses[boss]].every(file => have.has(file.url));
}

/** 目前版本加上等著換上的新版，同一個檔案只算一次。 */
export const withNext = (current: readonly OfflineFile[], next: readonly OfflineFile[]): OfflineFile[] =>
  [...new Map([...current, ...next].map(file => [file.url, file])).values()];

export function sizeOf(files: readonly OfflineFile[], have?: ReadonlySet<string>): number {
  return files.reduce((sum, file) => sum + (!have || have.has(file.url) ? file.bytes : 0), 0);
}

export const megabytes = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
