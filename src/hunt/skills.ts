import { cascade, thunder } from './rules';

export const maxCharge = 20;
export const skills = {
  thunder: { name: '迅雷斬', element: thunder, span: 0, unlock: 0, rule: '任選一張牌' },
  flame: { name: '烈焰斬', element: 0, span: 1, unlock: 4, rule: '選相鄰兩張，不限顏色' },
  frost: { name: '霜月斬', element: 1, span: 2, unlock: 8, rule: '選隔一張的兩張牌，不限顏色' },
} as const;
export type Skill = keyof typeof skills;
export const skillIds = Object.keys(skills) as Skill[];

export const recipe = { ore: 3, core: 1 };
type Materials = { ore: number; core: number; owned: boolean };

// 每把首領武器只能鍛造一次。加回用掉的素材，舊存檔與重試都沿用原本的領獎紀錄。
export function mastery(save: { crab: Materials; dragon: Materials }) {
  return [save.crab, save.dragon].reduce((sum, item) =>
    sum + item.ore + item.core + (item.owned ? recipe.ore + recipe.core : 0), 0);
}

export function equippedSkill(id: unknown, points: number): Skill {
  return skillIds.find(key => key === id && skills[key].unlock <= points) ?? 'thunder';
}

export function chargeAfter(charge: number, removed: readonly number[], skill: Skill) {
  const gain = removed.filter(color => color === skills[skill].element).length;
  return Math.min(maxCharge, charge + gain);
}

// 主動技不使用武器或引雷的配對例外，同色牌也要符合指定距離。
export function validTarget(size: number, skill: Skill, a: number, b?: number) {
  if (!Number.isInteger(a) || a < 0 || a >= size) return false;
  const span = skills[skill].span;
  if (span === 0) return b === undefined;
  return b !== undefined && Number.isInteger(b) && b >= 0 && b < size && Math.abs(a - b) === span;
}

// 戰鬥的金框、電腦出招和道場提示都用同一組實際連消結果。
export function skillOptions(row: readonly number[], skill: Skill, selected = -1) {
  const span = skills[skill].span;
  const options: number[][][] = [];
  for (let i = 0; i + span < row.length; i++) {
    if (selected >= 0 && i !== selected && i + span !== selected) continue;
    options.push(cascade(row, i, span ? i + span : undefined));
  }
  return options;
}
