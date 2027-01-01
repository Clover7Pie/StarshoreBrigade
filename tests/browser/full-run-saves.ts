import type { Hero } from '../../src/hunt/heroes';
import type { BossId } from '../../src/hunt/roster';

// 整趟流程分段用的存檔。瀏覽器測試載不進規則程式，所以這裡只用資料寫；
// tests/unit/campaign-old-saves.test.ts 會確認它和規則真的算出來的一樣。
const one: BossId[] = ['crab', 'stone', 'forest'], two: BossId[] = ['lava', 'frost', 'sand'];
const other: BossId[] = [...one, 'sand', 'lava', 'frost', 'silk', 'thunder', 'dragon', 'eclipse'];
export const roads = {
  crab: one.slice(0, 1), stone: one.slice(0, 2), one,
  // 照港口的順序。
  lava: [...one, 'lava'], frost: [...one, 'lava', 'frost'], two: [...one, ...two], thunder: [...one, ...two, 'thunder'], silk: [...one, ...two, 'thunder', 'silk'], three: [...one, ...two, 'thunder', 'silk', 'dragon'],
  // 另一種順序。
  lavaOther: other.slice(0, 5), twoOther: other.slice(0, 6), thunderOther: other.slice(0, 8), dragonOther: other.slice(0, 9), all: other,
} satisfies Record<string, BossId[]>;
const everyone: Hero[] = ['chidori', 'homura', 'yukino', 'yozuki'], bosses: BossId[] = [...one, ...two, 'thunder', 'silk', 'dragon', 'eclipse'];

/** 照順序各打贏一次、劇情都播完、新夥伴都帶出戰之後的存檔。沒寫的欄位由遊戲補預設值。 */
export function reached(order: readonly BossId[]) {
  const done = (ids: readonly BossId[]) => ids.every(id => order.includes(id)), partners = everyone.slice(0, 2 + Number(done(['crab'])) + Number(done(['stone'])));
  return {
    version: 26, scene: 'port', team: partners.length, maxTeam: partners.length, party: everyone, partners, pending: [] as string[], interrupted: null,
    story: ['prologue', ...order.flatMap(id => ['before:' + id, 'after:' + id]), ...partners.slice(2).map(id => 'join:' + id), ...done(one) ? ['chapter:2'] : [], ...done(two) ? ['chapter:3'] : [], ...done(['eclipse']) ? ['ending'] : []],
    ...Object.fromEntries(order.map(id => [id, { seen: true, wins: 1, ore: 3, core: 1 }])) as Partial<Record<BossId, { seen: boolean; wins: number }>>,
  };
}
type Like = Partial<Record<BossId, { seen: boolean; wins: number }>> & { scene: string; team: number; party: readonly string[]; partners: readonly string[]; story: readonly string[]; pending: readonly string[]; interrupted: unknown };
/** 比得出有沒有接上的部分。看過的劇情不管先後。 */
export const gist = (save: Like) => ({
  scene: save.scene, crew: save.party.slice(0, save.team), partners: save.partners, story: [...save.story].sort(), pending: save.pending, interrupted: save.interrupted,
  wins: bosses.filter(id => save[id]?.wins).map(id => `${id} ${save[id]!.wins}`),
});
