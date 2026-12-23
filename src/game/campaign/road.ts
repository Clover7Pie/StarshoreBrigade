import type { Hero } from '../../hunt/heroes';
import type { BossId } from '../../hunt/roster';

type Chapter = 1 | 2 | 3;
type Stop = { chapter: Chapter; after: readonly BossId[]; joins?: Hero };

// 主線順序。after 是要先打贏的首領，joins 是打贏後加入的夥伴。
export const road: Readonly<Record<BossId, Stop>> = {
  crab: { chapter: 1, after: [], joins: 'yukino' },
  stone: { chapter: 1, after: ['crab'], joins: 'yozuki' },
  forest: { chapter: 1, after: ['stone'] },
  lava: { chapter: 2, after: ['forest'] },
  frost: { chapter: 2, after: ['forest'] },
  sand: { chapter: 2, after: ['forest'] },
  thunder: { chapter: 3, after: ['lava', 'frost', 'sand'] },
  silk: { chapter: 3, after: ['lava', 'frost', 'sand'] },
  dragon: { chapter: 3, after: ['thunder', 'silk'] },
  eclipse: { chapter: 3, after: ['dragon'] },
};
export const roadOrder = Object.keys(road) as BossId[];
export const finalBoss: BossId = 'eclipse';

// 依加入順序排列，前兩位從一開始就在。
export const starters: readonly Hero[] = ['chidori', 'homura'];
export const partnerOrder: readonly Hero[] = [...starters, ...roadOrder.flatMap(id => road[id].joins ?? [])];

// 打贏這些首領後進入該章。
export const chapterGates = ([2, 3] as const).map(chapter =>
  ({ chapter, after: road[roadOrder.find(id => road[id].chapter === chapter)!].after }));

type Records = Record<BossId, { seen: boolean; wins: number }>;
const beaten = (records: Records, ids: readonly BossId[]) => ids.every(id => records[id].wins > 0);

/** 還要打贏哪些首領才會開放。空陣列表示已開放。 */
export function missingWins(records: Records, boss: BossId): BossId[] {
  // 出發過的首領保持開放，打贏最後一戰後全部開放自由討伐。
  if (records[boss].seen || beaten(records, [finalBoss])) return [];
  return road[boss].after.filter(id => !beaten(records, [id]));
}

export const isOpen = (records: Records, boss: BossId) => !missingWins(records, boss).length;
export const openBosses = (records: Records) => roadOrder.filter(id => isOpen(records, id));

/** 主線的下一隻：最前面一隻已開放、還沒打贏的首領。全部打贏時為 null。 */
export const nextBoss = (records: Records) =>
  openBosses(records).find(id => !beaten(records, [id])) ?? null;

export function chapterOf(records: Records) {
  const cleared = beaten(records, [finalBoss]);
  const reached = chapterGates.filter(gate => beaten(records, gate.after)).at(-1)?.chapter ?? 1;
  return { chapter: cleared ? 3 : reached, cleared } as { chapter: Chapter; cleared: boolean };
}

export type CampaignEvent =
  | { id: string; type: 'before' | 'after' | 'unlock'; boss: BossId }
  | { id: string; type: 'join'; hero: Hero }
  | { id: string; type: 'chapter'; chapter: Chapter }
  | { id: string; type: 'ending' };

export const events: ReadonlyMap<string, CampaignEvent> = new Map([
  ...roadOrder.flatMap(boss => (['before', 'after', 'unlock'] as const).map(type => ({ id: type + ':' + boss, type, boss }))),
  ...partnerOrder.map(hero => ({ id: 'join:' + hero, type: 'join', hero } as const)),
  ...chapterGates.map(({ chapter }) => ({ id: 'chapter:' + chapter, type: 'chapter', chapter } as const)),
  { id: 'ending', type: 'ending' } as const,
].map(event => [event.id, event]));
