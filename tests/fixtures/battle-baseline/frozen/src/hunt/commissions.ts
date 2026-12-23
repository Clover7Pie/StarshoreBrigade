import { bosses, bossIds, type BossId } from './roster';
import type { BossBattle } from './encounter';

// 回傳 SVG 片段。場景為 0 0 1000 350，本體在右半部 (510,20) 至 (985,325)。
// form 由 0 起算，wave 由 1 起算。可動部位包在 <g class="limb"> 內。
export type BossStage = {
  body: (form: number) => string;
  background: (form: number, wave: number) => string;
  color: string;
  viewBox?: string;
  mount?: (board: HTMLElement) => void;
};

export type BossPackage = {
  id: BossId;
  story: string;
  stage?: BossStage;
  portrait?: string;
  battle: BossBattle;
};

function portrait(id: BossId, stage: BossStage, form: number) {
  // 圖鑑可同時並列四階，漸層與 <use> 各自指向所屬立繪。
  const body = stage.body(form).replace(/(\bid=["']|href=["']#|url\(#)/g, `$1${id}-${form}-`);
  return `<svg class="beast" aria-hidden="true" viewBox="${stage.viewBox ?? '500 0 500 350'}">${body}</svg>`;
}

export function createCommissions(packages: readonly BossPackage[]) {
  const ready = packages.filter(item => item && Object.hasOwn(bosses, item.id) && item.story?.trim() && item.battle &&
    (item.stage?.body(0).trim() || item.portrait?.trim()));
  const entries = new Map(ready.map(item =>
    [item.id, { ...item, ...bosses[item.id],
      portrait: item.stage ? portrait(item.id, item.stage, 0) : item.portrait!,
    }] as const));
  const ids = bossIds.filter(id => entries.has(id));
  function get(key?: string) {
    const id = ids.find(candidate => candidate === key);
    return id && entries.get(id);
  }
  function bossPortrait(id: BossId, form = 0) {
    const entry = get(id);
    if (!entry) return '';
    return form && entry.stage ? portrait(id, entry.stage, form) : entry.portrait;
  }
  return { ids, get, bossPortrait };
}

// 與離線版共用同步入口。沒有發行 index.ts 的資料夾不會出現在公會。
const packages = import.meta.glob<BossPackage>('./bosses/*/index.ts', { eager: true, import: 'default' });
export const commissions = createCommissions(Object.values(packages));
