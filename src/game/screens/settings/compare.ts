// 進度轉移的預覽內容：把兩份進度整理成一列一列的對照。純函式，不碰網頁。
import { heroes } from '../../../hunt/heroes';
import { bosses, bossIds } from '../../../hunt/roster';
import type { CampaignSave } from '../../campaign/save';

export interface Row {
  readonly name: string;
  readonly now: string;
  readonly file: string;
  /** 哪一邊比較多；null 是一樣多或無法比大小。 */
  readonly more: 'now' | 'file' | null;
}

const sum = (save: CampaignSave, key: 'wins' | 'ore' | 'core') => bossIds.reduce((total, id) => total + save[id][key], 0);
const counts: readonly (readonly [string, (save: CampaignSave) => number, string])[] = [
  ['打倒的首領', save => bossIds.filter(id => save[id].wins > 0).length, ' 隻'],
  ['討伐勝利', save => sum(save, 'wins'), ' 次'],
  ['鍛好的劍', save => bossIds.filter(id => save[id].owned).length, ' 把'],
  ['素材', save => sum(save, 'ore'), ''],
  ['核心', save => sum(save, 'core'), ''],
  ['加入的夥伴', save => save.partners.length, ' 人'],
  ['編成預設', save => save.presets.filter(Boolean).length, ' 組'],
];

const compare = (now: number, file: number): Row['more'] => now > file ? 'now' : file > now ? 'file' : null;
const party = (save: CampaignSave) => save.party.slice(0, save.team).map(id => heroes[id].name).join('、');

export function comparison(now: CampaignSave, file: CampaignSave) {
  const totals: Row[] = counts.map(([name, count, unit]) =>
    ({ name, now: count(now) + unit, file: count(file) + unit, more: compare(count(now), count(file)) }));
  const each = (save: CampaignSave, id: typeof bossIds[number]) => `勝 ${save[id].wins}・素材 ${save[id].ore}・核心 ${save[id].core}`;
  const details: Row[] = [
    { name: '出戰隊伍', now: party(now), file: party(file), more: null },
    ...bossIds.filter(id => now[id].seen || file[id].seen || now[id].wins || file[id].wins)
      .map(id => ({ name: bosses[id].name, now: each(now, id), file: each(file, id), more: compare(now[id].wins, file[id].wins) })),
  ];
  // 素材和核心鍛劍時會花掉，多寡不代表進度，不列入總評。
  const measured = totals.filter(({ name }) => name !== '素材' && name !== '核心' && name !== '編成預設');
  const ahead = measured.some(({ more }) => more === 'file'), behind = measured.some(({ more }) => more === 'now');
  const verdict = ahead && behind ? { tone: 'mixed', text: '兩邊各有比較多的地方，請看清楚' }
    : behind ? { tone: 'less', text: '目前的進度比較多，覆蓋後會倒退' }
      : ahead ? { tone: 'more', text: '檔案的進度比較多' } : { tone: 'same', text: '兩邊打到的地方差不多' };
  return { totals, details, verdict };
}
