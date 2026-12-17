import { bosses, bossIds, type BossId } from './roster';
import type { BossBattle } from './encounter';
import { crabBattle } from './bosses/crab/battle';
import { crabStage } from './bosses/crab/stage';
import { dragonBattle } from './bosses/dragon/battle';
import { dragonStage } from './bosses/dragon/stage';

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
  id: Exclude<BossId, 'crab' | 'dragon'>;
  story: string;
  stage?: BossStage;
  portrait?: string;
  battle: BossBattle;
};

const originals: Array<{ id: 'crab' | 'dragon'; stage: BossStage; battle: BossBattle; story: string; portrait?: never }> = [
  { id: 'crab', stage: crabStage, battle: crabBattle,
    story: '赤礁淺灘退潮時，漁人把牠露出海面的甲殼認成礁石。漲潮後，巨蟹踏著湧浪離開礁穴，雙鉗能改變水流，將小船困在淺灘。牠的甲殼吸足海水後泛起赤光，撞出的兩道巨浪會在礁群中央合攏。' },
  { id: 'dragon', stage: dragonStage, battle: dragonBattle,
    story: '月冠白龍棲息在月冠海崖的洞穴。牠沿崖壁巡飛，翅尖捲起的氣流年復一年刻出岩上的霜痕。滿月時，額上的月冠能凝成一輪懸在海上的寒光。待月蝕降臨，光輪墜向崖下，海霧也會結成冰晶。' },
] as const;

function portrait(id: BossId, stage: BossStage, form: number) {
  // 圖鑑可同時並列四階，漸層與 <use> 各自指向所屬立繪。
  const body = stage.body(form).replace(/(\bid=["']|href=["']#|url\(#)/g, `$1${id}-${form}-`);
  return `<svg class="beast" aria-hidden="true" viewBox="${stage.viewBox ?? '500 0 500 350'}">${body}</svg>`;
}

export function createCommissions(additions: readonly BossPackage[]) {
  const ready = additions.filter(item => item?.story?.trim() && item.battle &&
    (item.stage?.body(0).trim() || item.portrait?.trim()));
  const entries = new Map([...ready, ...originals].map(item =>
    [item.id, { ...item, ...bosses[item.id],
      portrait: item.stage ? portrait(item.id, item.stage, 0) : item.portrait!,
    }] as const));
  const ids = bossIds.filter(id => entries.has(id));
  function get(key: string) {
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
export const bossPortrait = commissions.bossPortrait;
