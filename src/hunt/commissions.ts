import { bosses, bossIds, type BossId } from './roster';

// 每隻首領的目錄可各自匯入故事、SVG 與玩法。固定的名稱、招式及獎勵由名冊提供。
export type BossPackage = {
  id: Exclude<BossId, 'crab' | 'dragon'>;
  story: string;
  portrait: string;
  battle: object;
};

const originals = [
  { id: 'crab', portrait: '<svg class="beast" aria-hidden="true" viewBox="499 54 505 265"><use href="#beastcrab"/></svg>' },
  { id: 'dragon', portrait: '<svg class="beast" aria-hidden="true" viewBox="525 9 477 336"><use href="#beastdragon"/></svg>' },
] as const;

export function createCommissions(additions: readonly BossPackage[]) {
  const ready = additions.filter(item => item?.story?.trim() && item.portrait?.trim() && item.battle);
  const entries = new Map([...ready, ...originals].map(item =>
    [item.id, { ...item, ...bosses[item.id] }] as const));
  const ids = bossIds.filter(id => entries.has(id));
  function get(key: string) {
    const id = ids.find(candidate => candidate === key);
    return id && entries.get(id);
  }
  return { ids, get };
}

// 與離線版共用同步入口。沒有發行 index.ts 的資料夾不會出現在公會。
const packages = import.meta.glob<BossPackage>('./bosses/*/index.ts', { eager: true, import: 'default' });
export const commissions = createCommissions(Object.values(packages));
