// 圖鑑館要顯示什麼：解鎖到哪、哪些劇情能重看、有沒有要通知的新被動。只算資料，不碰畫面。
import { heroes, type Hero } from '../../../hunt/heroes';
import { huntAccess } from '../../../hunt/records';
import { bosses, type BossId } from '../../../hunt/roster';
import { chapterOf, events, road, roadOrder } from '../../campaign/road';
import type { CampaignSave } from '../../campaign/save';

export type Access = ReturnType<typeof huntAccess>['codex'];
export const accessOf = (save: CampaignSave, id: BossId): Access => huntAccess(save[id]).codex;
export const accessText: Record<Access, string> = { unknown: '尚未遭遇', basic: '已遭遇', complete: '已討伐' };
/** 書架上的順序照主線走。 */
export const shelf: readonly BossId[] = roadOrder;

// ── 新被動 ──
const toldPassive = (id: BossId) => 'codex:passive:' + id;
/** 已解鎖、但還沒在圖鑑館通知過的被動。 */
export const freshPassives = (save: CampaignSave): BossId[] =>
  shelf.filter(id => huntAccess(save[id]).passive && !save.hints.includes(toldPassive(id)));
export const passivesTold = (save: CampaignSave, ids: readonly BossId[]): CampaignSave =>
  ({ ...save, hints: [...new Set([...save.hints, ...ids.map(toldPassive)])] });

// ── 劇情回顧 ──
const skippedHint = (event: string) => 'story:skipped:' + event;
export type Ending = 'read' | 'skipped' | 'left';
/**
 * 一段劇情演完時記下結果。`seenBefore` 是演之前有沒有看過：看過的段落重播時按略過，不算沒看。
 * 中途離開不記。看完會拿掉「略過」的記號。
 */
export function noteEnding(save: CampaignSave, event: string, ending: Ending, seenBefore: boolean): CampaignSave {
  const hint = skippedHint(event), marked = save.hints.includes(hint);
  if (ending === 'read' && marked) return { ...save, hints: save.hints.filter(id => id !== hint) };
  if (ending === 'skipped' && !seenBefore && !marked) return { ...save, hints: [...save.hints, hint] };
  return save;
}

/** 劇本裡圖鑑館用得到的部分。 */
export interface Tale { readonly id: string; readonly title: string; readonly event: string; readonly recap: string }
export interface Memory extends Tale {
  readonly unlocked: boolean;
  /** 還沒解鎖時告訴玩家怎麼解。 */
  readonly how: string;
  /** 解鎖了的才有：沒看過、略過了、看過。 */
  readonly state: 'unseen' | 'skipped' | 'seen';
  readonly chapter: number;
  readonly boss?: BossId;
  readonly hero?: Hero;
}

function place(save: CampaignSave, event: string) {
  const seen = save.story.includes(event);
  if (event === 'prologue') return { order: 0, chapter: 0, unlocked: true, how: '' };
  const known = events.get(event), name = (id: BossId) => bosses[id].name;
  if (!known) return { order: 9999, chapter: 3, unlocked: seen, how: '繼續冒險後解鎖' };
  if (known.type === 'join') {
    const boss = roadOrder.find(id => road[id].joins === known.hero);
    return { order: boss ? roadOrder.indexOf(boss) * 10 + 13 : 1, chapter: boss ? road[boss].chapter : 0, hero: known.hero, boss,
      unlocked: seen || save.partners.includes(known.hero), how: boss ? `打贏${name(boss)}後，${heroes[known.hero].name}加入` : '' };
  }
  if (known.type === 'chapter') {
    const first = roadOrder.findIndex(id => road[id].chapter === known.chapter);
    return { order: first * 10 + 5, chapter: known.chapter, unlocked: seen || chapterOf(save).chapter >= known.chapter, how: '進入下一章後解鎖' };
  }
  if (known.type === 'ending') return { order: 9000, chapter: 3, unlocked: seen || chapterOf(save).cleared, how: '打贏最後一戰後解鎖' };
  const at = roadOrder.indexOf(known.boss) * 10 + 10, record = save[known.boss], before = known.type === 'before';
  return { order: at + (before ? 1 : 2), chapter: road[known.boss].chapter, boss: known.boss,
    unlocked: seen || record.wins > 0 || before && record.seen, how: `${before ? '遇到' : '打贏'}${name(known.boss)}後解鎖` };
}

/** 做好的劇本照故事順序排好。沒有劇本的事件不列，畫面上不會有按了沒反應的項目。 */
export function memories(save: CampaignSave, tales: readonly Tale[]): Memory[] {
  return tales.map(tale => ({ tale, at: place(save, tale.event) })).sort((a, b) => a.at.order - b.at.order).map(({ tale, at: { order: _, ...at } }) => ({
    ...tale, ...at,
    state: save.hints.includes(skippedHint(tale.event)) ? 'skipped' : save.story.includes(tale.event) ? 'seen' : 'unseen',
  }));
}
export const chapterNames = ['序章', '第一章', '第二章', '第三章'] as const;

/** 一打開要翻到哪一頁：有新被動就翻那隻，否則翻最後遇到的。 */
export function firstBoss(save: CampaignSave): BossId {
  return freshPassives(save)[0] ?? [...shelf].reverse().find(id => accessOf(save, id) !== 'unknown') ?? shelf[0]!;
}
