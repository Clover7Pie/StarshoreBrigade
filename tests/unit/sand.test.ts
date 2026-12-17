import { expect, it } from 'vitest';
import { sandBattle } from '../../src/hunt/bosses/sand/battle';
import { commissions } from '../../src/hunt/commissions';
import { chooseCpuMove } from '../../src/hunt/cpu';
import { waveDamage } from '../../src/hunt/damage';
import { applyHit, beginEncounter, completePair, planTurn } from '../../src/hunt/encounter';
import { chargeAfter } from '../../src/hunt/heroes';
import { bosses } from '../../src/hunt/roster';

const draw = (values: number[]) => () => values.shift()!;
const colors = [1, 2, 3, 0, 1, 3, 3, 2, 0, 1, 0, 2, 1, 0, 3, 1, 0, 1];

it('四階標記固定張數，每排方向與實際範圍公開，跨過顯示換行仍維持同一區域', () => {
  for (const [form, length] of [4, 6, 8, 10].entries()) {
    const ctx = beginEncounter(sandBattle, form, 1, [colors, colors], draw([.58, .2, .58, .9]));
    const start = Math.floor(.58 * (colors.length - length + 1));
    for (const [seat, icon] of ['←', '→'].entries()) {
      const row = ctx.rows[seat];
      expect(row.map(card => card.mark?.icon ?? '')).toEqual([
        ...Array(start).fill(''), ...Array(length).fill(icon), ...Array(colors.length - start - length).fill(''),
      ]);
      expect(sandBattle.lane?.(ctx, seat)).toContain(icon + ' 第 ' + (start + 1) + '–' + (start + length));
    }
  }
});

it('每次只在首對所有命中完成後旋轉剩下原牌，重試、次對與無牌空區的行為可重現', () => {
  const opening = beginEncounter(sandBattle, 1, 1, [colors, colors], draw([.25, .1, .25, .9]));
  for (const [seat, expected] of [[0, [5, 7, 8, 3]], [1, [26, 21, 23, 25]]] as const) {
    const start = structuredClone(opening);
    const shift = seat * colors.length;
    const eliminate = (ids: number[]) => applyHit(sandBattle, start,
      { seat, ids: ids.map(id => id + shift), kind: 'first', depth: 2 }, 240);
    eliminate([4]);
    eliminate([6]);
    expect(start.rows[seat].filter(card => card.mark).map(card => card.id)).toEqual([3,5,7,8].map(id => id + shift));
    expect(start.pairs[seat]).toBe(0);
    completePair(sandBattle, start, seat);
    const result = start.rows[seat].map(card => card.id);
    expect(result.slice(3, 7)).toEqual(expected);
    expect(new Set(result).size).toBe(16);
    expect(result.slice(0, 3)).toEqual([0, 1, 2].map(id => id + shift));
    expect(result.slice(7)).toEqual(colors.slice(9).map((_, i) => i + 9 + shift));
    expect(start.rows[seat].filter(card => card.mark)).toHaveLength(0);
    expect(opening.rows[seat].filter(card => card.mark)).toHaveLength(6);
    completePair(sandBattle, start, seat);
    expect(start.rows[seat].map(card => card.id)).toEqual(result);
  }
  for (const remaining of [0, 1]) {
    const ctx = beginEncounter(sandBattle, 0, 1, [colors, colors], () => 0);
    applyHit(sandBattle, ctx, { seat: 0, ids: [0, 1, 2, 3].slice(remaining), kind: 'first', depth: 5 }, 240);
    const ids = ctx.rows[0].map(card => card.id);
    completePair(sandBattle, ctx, 0);
    expect(ctx.rows[0].map(card => card.id)).toEqual(ids);
    expect(ctx.rows[0].some(card => card.mark)).toBe(false);
  }
});

it('提示與電腦評分使用與戰鬥相同的方向，依移位後可接出第二連的牌序評估', () => {
  const row = [0, 0, 1, 2, 1, 0, 1, 2, 1, 3, 2, 1, 0, 3, 0, 0, 0, 1];
  const ctx = beginEncounter(sandBattle, 0, 1, [row, row], draw([.22, .1, .22, .9]));
  const player = { hero: 'chidori' as const, left: 2, defense: 6, health: 12, surge: false,
    weapon: 'basic' as const, enraged: false, damageWave: waveDamage(bosses.sand) };
  const field = { rivalCount: 60 };
  expect(chooseCpuMove('support', sandBattle, ctx, 0, player, 408, field))
    .toMatchObject({ type: 'pair', points: 14, tactic: 4, steps: [[9, 13], [12, 14, 15, 16], [11, 17]] });
  expect(chooseCpuMove('support', sandBattle, ctx, 1, player, 408, field))
    .toMatchObject({ type: 'pair', points: 22, tactic: 1, steps: [[5, 15], [4, 6, 14, 16], [3, 7], [2, 8]] });
});

it('前三階不發砂牌，第四階以 20% 轉砂且不供充能，委託與報酬正確', () => {
  const source = Array<number>(95).fill(3);
  expect(planTurn('sand', 2, 2, source, () => 0).hands.flat()).not.toContain(4);
  const final = planTurn('sand', 3, 2, source, () => .1999);
  expect(new Set(final.hands.flat())).toEqual(new Set([4]));
  expect(planTurn('sand', 3, 2, source, () => .2).hands.flat()).not.toContain(4);
  expect(chargeAfter(12, final.hands[0], 'yozuki')).toBe(12);
  expect(commissions.get('sand')).toMatchObject({ weak: 3, resist: 0, ore: '金螯', core: '金沙核心', blade: '金沙劍', passive: '沙漠獵手' });
  for (let form = 0; form < 4; form++) {
    expect(commissions.bossPortrait('sand', form)).toContain('data-sand-form="' + form + '"');
    expect(commissions.bossPortrait('sand', form).match(/data-sand-tail/g)).toHaveLength(3);
  }
});
