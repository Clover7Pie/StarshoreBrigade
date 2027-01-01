// 哪些段落是略過的。圖鑑館的劇情回顧拿來標「略過了」。只算存檔，不碰畫面。
import type { CampaignSave } from '../campaign/save';
import type { Ending } from './view';

const hint = (event: string) => 'story:skipped:' + event;
export const wasSkipped = (save: Pick<CampaignSave, 'hints'>, event: string) => save.hints.includes(hint(event));
/** 記成略過：圖鑑館標「略過了」，還是可以重看。已經標過就傳回同一份。 */
export const markSkipped = <T extends Pick<CampaignSave, 'hints'>>(save: T, event: string): T =>
  wasSkipped(save, event) ? save : { ...save, hints: [...save.hints, hint(event)] };

/**
 * 一段劇情演完時記下結果。`seenBefore` 是演之前有沒有看過：看過的段落重播時按略過，不算沒看。
 * 中途離開不記。從頭看完會拿掉「略過」的記號。
 */
export function noteEnding<T extends Pick<CampaignSave, 'hints'>>(save: T, event: string, ending: Ending, seenBefore: boolean): T {
  if (ending === 'read' && wasSkipped(save, event)) return { ...save, hints: save.hints.filter(id => id !== hint(event)) };
  return ending === 'skipped' && !seenBefore ? markSkipped(save, event) : save;
}
