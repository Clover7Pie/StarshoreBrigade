import type { BossId } from '../../../hunt/roster';
import { battleOf, type Blast } from '../../bosses/battle';
import { assets, assetUrl } from '../../shell/catalog';
import { html } from '../../ui/dom';

const picture = (id: string) => assetUrl(assets.get(id)!, 'full');
/** 這個標記留到收招會不會爆開。 */
export const blastOf = (boss: BossId, icon: string | undefined): Blast | undefined => icon ? battleOf(boss).mechanic?.marks?.[icon]?.blast : undefined;
/** 首領有會爆開的標記時，是哪一種。每隻最多一種。 */
export const blastIn = (boss: BossId): Blast | undefined => Object.values(battleOf(boss).mechanic?.marks ?? {}).find(({ blast }) => blast)?.blast;
/** 「含（炸彈）−N」：要扣的血裡有幾點是標記爆開造成的。 */
export const blastTag = (blast: Blast, points: number, part: boolean) => `<span class="blown">${part ? '含' : ''}<img src="${picture(blast.icon)}" alt="">−${points}</span>`;
/** 只有圖，給小地方用。 */
export const blastIcon = (blast: Blast) => `<img class="bomb" src="${picture(blast.icon)}" alt="">`;
/** 熄掉的樣子要演多久、爆開要演多久，毫秒。和 battle.css 的 snuff、boom 一致。 */
export const snuffing = 820, booming = 1150;
/** 拆掉：火花熄滅，掉下去。 */
export const snuffed = (blast: Blast) => html(`<span class="snuffed"><img src="${picture(blast.spent)}" alt=""><b>拆除</b></span>`);
/** 在牌上爆開。points 是這一顆扣幾血，0 就不寫。 */
export const blown = ({ at: [x, y], light: [light, main, deep] }: Blast, points: number, order: number) => html(`<span class="blast" aria-hidden="true" style="left:${x}%;top:${y}%;--light:${light};--main:${main};--deep:${deep};--wait:${order * 90}ms">
  <i class="ring"></i><i class="fire"></i><i class="core"></i>${Array.from({ length: 7 }, (_, i) => `<i class="bit" style="--turn:${i * 51 + 12}deg;--far:${34 + i * 17 % 22}px"></i>`).join('')}${points ? `<b>−${points}</b>` : ''}</span>`);
