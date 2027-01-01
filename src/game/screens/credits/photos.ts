// 片尾旁邊輪流出現的相片：結局後是大家之後過得怎樣；還沒看到結局時只放已經認識的人和打贏的首領，不先說破。
import { heroes, type Hero } from '../../../hunt/heroes';
import { type BossId, bosses } from '../../../hunt/roster';
import { partnerOrder, roadOrder } from '../../campaign/road';
import type { CampaignSave } from '../../campaign/save';
import { beastsAfter, heroesAfter } from '../../story/epilogue';

export interface Photo { readonly id: string; readonly hero?: Hero; readonly boss?: BossId; readonly name: string; readonly text: string }

export function photos(save: Pick<CampaignSave, 'partners' | BossId>, ended: boolean): Photo[] {
  const beasts = roadOrder.filter(id => ended || save[id].wins > 0).map((boss): Photo => ({ id: boss, boss, name: bosses[boss].name, text: ended ? beastsAfter[boss] : bosses[boss].place }));
  const people = partnerOrder.filter(hero => ended || save.partners.includes(hero)).map((hero): Photo => ({ id: hero, hero, name: heroes[hero].name, text: ended ? heroesAfter[hero] : heroes[hero].job }));
  // 結局後先看巨獸，最後停在四個人；平常先看夥伴。
  return ended ? [...beasts, ...people] : [...people, ...beasts];
}
