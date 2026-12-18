import { cascade, thunder } from './rules';

export const maxCharge = 20;
export const skills = {
  thunder: { name: '迅雷斬', element: thunder, span: 0, rule: '任選一張牌' },
  flame: { name: '烈焰斬', element: 0, span: 1, rule: '選相鄰兩張，不限顏色' },
  frost: { name: '霜月斬', element: 1, span: 2, rule: '選隔一張的兩張牌，不限顏色' },
} as const;
export type Skill = keyof typeof skills;
export const skillIds = Object.keys(skills) as Skill[];

export const recipe = { ore: 3, core: 1 };

export function equippedSkill(id: unknown): Skill {
  return skillIds.find(key => key === id) ?? 'thunder';
}

// 主動技不使用武器或引雷的配對例外，同色牌也要符合指定距離。
export function validTarget(size: number, skill: Skill, a: number, b?: number) {
  if (!Number.isInteger(a) || a < 0 || a >= size) return false;
  const span = skills[skill].span;
  if (span === 0) return b === undefined;
  return b !== undefined && Number.isInteger(b) && b >= 0 && b < size && Math.abs(a - b) === span;
}

// 援護斬的金框和道場提示都用同一組實際連消結果。
export function skillOptions(row: readonly number[], skill: Skill, selected = -1) {
  const span = skills[skill].span;
  const options: number[][][] = [];
  for (let i = 0; i + span < row.length; i++) {
    if (selected >= 0 && i !== selected && i + span !== selected) continue;
    options.push(cascade(row, i, span ? i + span : undefined));
  }
  return options;
}
