import { bosses, bossIds, type BossId } from './roster';

export type HuntPassive = {
  id: BossId;
  effect: string;
  firstOutside?: number;
  followUp?: number;
  fireThreshold?: { cards: number; fixed: number };
  secondPair?: number;
  allyCharge?: number;
  lowHealth?: { atMost: number; percent: number };
};

// 每項討伐被動獨立發行，名稱與排列沿用名冊。戰鬥中的次數只屬於各排。
const entries = import.meta.glob<HuntPassive>('./passives/*.ts', { eager: true, import: 'default' });
const byId = new Map<string, HuntPassive>(Object.values(entries).map(p => [p.id, p]));
export const passiveIds = bossIds.filter(id => byId.has(id));
export const passiveFor = (id?: string | null) => id ? byId.get(id) : undefined;
export const passiveName = (id?: string | null) => {
  const skill = passiveFor(id);
  return skill ? bosses[skill.id].passive : '未裝備';
};
