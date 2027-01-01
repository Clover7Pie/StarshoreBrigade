// 要打碎的月亮（白龍）：牌角的小標記、預覽的標籤、扣血裡月亮那一份。會不會打中、扣幾血一律讀核心。
import type { BossId } from '../../../hunt/roster';
import { battleOf, type MoonRule } from '../../bosses/battle';
import type { PairPreview } from '../../core';
import { icon } from '../../ui/dom';

export const moonOf = (boss: BossId): MoonRule | undefined => battleOf(boss).mechanic?.moon;
type Struck = NonNullable<PairPreview['moon']>;
/** 牌右上角的小標記：會打裂的只有月亮，會打碎的寫「破月」。靠追擊打中的後面接追擊的圖示。 */
export const moonMark = (boss: BossId, { kind, by }: Struck) => { const rule = moonOf(boss)!; return `<span class="gather lunar ${kind === 'break' ? 'full' : ''}">${kind === 'break' ? rule.shatter.tag : icon(rule.icon)}${by === 'follow' ? icon('chase') : ''}</span>`; };
/** 預覽列上的標籤。 */
export const moonTag = (boss: BossId, { kind }: Struck) => { const rule = moonOf(boss)!; return `<span class="gather tag lunar ${kind === 'break' ? 'full' : ''}">${icon(rule.icon)}${kind === 'break' ? rule.shatter.tag + '！' : rule.crack.tag}</span>`; };
export const moonSaid = ({ kind, by }: Struck) => `${by === 'follow' ? '守住後追擊' : ''}會${kind === 'break' ? '打碎' : '打裂'}月亮`;
/** 用來比對要不要重畫。 */
export const moonKey = (one: Struck | undefined) => one ? one.kind + one.by : '';
/** 「含（月亮）−3」：要扣的血裡有幾點是月亮砸下來的。 */
export const lunarTag = (boss: BossId, points: number, part: boolean) => `<span class="blown lunar">${part ? '含' : ''}${icon(moonOf(boss)?.icon ?? 'moon')}−${points}</span>`;
