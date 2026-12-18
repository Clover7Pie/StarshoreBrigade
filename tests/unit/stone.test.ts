import { expect, it } from 'vitest';
import { stoneBattle } from '../../src/hunt/bosses/stone/battle';
import { commissions } from '../../src/hunt/commissions';
import { chooseCpuMove } from '../../src/hunt/cpu';
import { elementHit, waveDamage } from '../../src/hunt/damage';
import { applyHit, attackDamage, beginEncounter, completePair, handColors, planTurn } from '../../src/hunt/encounter';
import { chargeAfter } from '../../src/hunt/heroes';
import { bosses } from '../../src/hunt/roster';

const neutral = { damage: [10, 0, 0, 0, 0] };

it('四階每席首對與次對／追擊分別套用 10、20、30、40%，主動技及反擊維持原倍率', () => {
  for (const [form, delta] of [1, 2, 3, 4].entries()) {
    const start = beginEncounter(stoneBattle, form, 1, [[0, 0], [0, 0]]);
    const ctx = structuredClone(start);
    const damage = (kind: 'first' | 'second' | 'follow' | 'skill', seat = 0) => elementHit(
      attackDamage(stoneBattle, ctx, seat, kind, waveDamage(bosses.stone)), neutral,
    ).points;
    expect(damage('first')).toBe(10 - delta);
    expect(damage('skill')).toBe(10);
    expect(stoneBattle.stageState?.(ctx)).toBe('armored');
    completePair(stoneBattle, ctx, 0);
    expect(damage('second')).toBe(10 + delta);
    expect(damage('follow')).toBe(10 + delta);
    expect(damage('skill')).toBe(10);
    expect(damage('first', 1)).toBe(10 - delta);
    expect(stoneBattle.lane?.(ctx, 0)).toContain('已破');
    expect(stoneBattle.lane?.(ctx, 1)).toContain('完整');
    expect(stoneBattle.stageState?.(ctx)).toBe('armor-broken');
    expect(stoneBattle.stageState?.(start)).toBe('armored');
    expect(stoneBattle.lane?.(start, 0)).toContain('−' + delta * 10 + '%');
    completePair(stoneBattle, ctx, 0);
    expect(damage('follow')).toBe(10);
  }
});

it('岩甲與弱抗、其他百分比相加，固定傷害不受岩甲倍率影響', () => {
  const ctx = beginEncounter(stoneBattle, 3, 1, [[1, 2], [0, 0]]);
  const base = waveDamage(bosses.stone);
  const raw = { damage: [0, 20, 20, 0, 0] };
  const first = attackDamage(stoneBattle, ctx, 0, 'first', base);
  expect(elementHit(first, raw, { percent: 25, fixed: 4 }))
    .toMatchObject({ damage: [0, 12, 22, 0, 0], fixed: 4, points: 38 });
  completePair(stoneBattle, ctx, 0);
  const second = attackDamage(stoneBattle, ctx, 0, 'second', base);
  expect(elementHit(second, raw, { percent: 25, fixed: 4 }))
    .toMatchObject({ damage: [0, 28, 38, 0, 0], fixed: 4, points: 70 });
});

it('支援型電腦先破甲再打高連消，已能一刀擊殺時直接擊殺', () => {
  const row = [0, 0, 3, 1, ...Array<number>(12).fill(0), 1, 3];
  const ctx = beginEncounter(stoneBattle, 3, 1, [row, row]);
  const player = { hero: 'chidori' as const, left: 2, defense: 6, health: 12, surge: false,
    weapon: 'basic' as const, enraged: false, damageWave: waveDamage(bosses.stone) };
  const field = { rivalCount: 100 };
  const first = chooseCpuMove('support', stoneBattle, ctx, 0, player, 100, field);
  expect(first).toMatchObject({ type: 'pair', removed: 2, points: 1 });
  expect(chooseCpuMove('support', stoneBattle, ctx, 0, player, 2, field)?.points).toBeGreaterThan(10);
  if (first?.type !== 'pair') throw Error('預期能先破甲');
  for (const ids of first.steps) applyHit(stoneBattle, ctx, { seat: 0, kind: 'first', depth: 1, ids }, 99);
  completePair(stoneBattle, ctx, 0);
  expect(handColors(ctx, 0)).toHaveLength(16);
  expect(chooseCpuMove('support', stoneBattle, ctx, 0, { ...player, left: 1 }, 99, field))
    .toMatchObject({ type: 'pair', removed: 16, points: 47 });
});

it('第四階以 20% 轉成岩牌，前三階無岩牌，連消岩牌不充能，委託獎項與四階圖鑑完整', () => {
  const source = Array<number>(95).fill(2);
  expect(planTurn('stone', 2, 2, source, () => 0).hands.flat()).not.toContain(4);
  const final = planTurn('stone', 3, 2, source, () => .1999);
  expect(new Set(final.hands.flat())).toEqual(new Set([4]));
  expect(planTurn('stone', 3, 2, source, () => .2).hands.flat()).not.toContain(4);
  expect(chargeAfter(12, final.hands[0], 'chidori')).toBe(12);
  expect(commissions.get('stone')).toMatchObject({ weak: 2, resist: 1, ore: '岩甲', core: '玄武核心', blade: '玄武劍', passive: '不動如山' });
  for (let form = 0; form < 4; form++) expect(commissions.bossPortrait('stone', form)).toContain('data-stone-form="' + form + '"');
});
