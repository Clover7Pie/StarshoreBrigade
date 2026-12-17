import { expect, it } from 'vitest';
import { handAttackBonus } from '../../src/hunt/attack-passives';
import { forestBattle } from '../../src/hunt/bosses/forest/battle';
import { commissions } from '../../src/hunt/commissions';
import { chooseCpuMove } from '../../src/hunt/cpu';
import { waveDamage } from '../../src/hunt/damage';
import { applyHit, beginEncounter, bossHealing, canPair, planTurn, settleEncounter } from '../../src/hunt/encounter';
import { bossIds, bosses } from '../../src/hunt/roster';
import { chargeAfter } from '../../src/hunt/heroes';
import { restoreProgress } from '../../src/hunt/progress';
import { recordHunt, startHunt } from '../../src/hunt/records';

it('四階每排標記一到四顆種子，起手與連消仍可合法移除，重試回到同一顆種子', () => {
  const row = Array<number>(18).fill(1);
  for (const form of [0, 1, 2, 3]) {
    const start = beginEncounter(forestBattle, form, 1, [row, row], () => .23);
    const ctx = structuredClone(start);
    expect(ctx.rows.map(cards => cards.filter(card => card.mark).length)).toEqual([form + 1, form + 1]);
    const targets = ctx.rows[0].flatMap((card, i) => card.mark ? [i] : []);
    expect(canPair(ctx, 0, targets[0], targets[0] === 0 ? 1 : 0)).toBe(true);
    expect(applyHit(forestBattle, ctx, { seat: 0, kind: 'first', depth: 2,
      ids: targets.map(i => ctx.rows[0][i].id) }, 70).heal).toBe((form + 1) * 2);
    expect(ctx.rows[0].filter(card => card.mark)).toHaveLength(0);
    expect(start.rows[0].filter(card => card.mark)).toHaveLength(form + 1);
  }
});

it('同次技能或連消合計兩顆回 4，實收以生命上限為限，致命固定追加後不復活', () => {
  const ctx = beginEncounter(forestBattle, 1, 1, [[0, 0, 0, 2], [2, 3]], () => 0);
  const hit = (id: number, life: number, depth: number) =>
    applyHit(forestBattle, ctx, { seat: 0, kind: 'skill', ids: [id], depth }, life).heal;
  const heals = hit(0, 7, 0) + hit(1, 4, 1);
  expect(heals).toBe(4);
  expect(bossHealing(ctx, 4, heals)).toBe(4);
  expect(bossHealing(ctx, 407, heals)).toBe(1);
  const bonus = handAttackBonus('lava', 0, [0, 0, 0], false);
  expect(bonus.fixed).toBe(4);
  expect(bossHealing(ctx, 4 - bonus.fixed, heals)).toBe(0);
  expect(hit(2, 0, 2)).toBe(0);
});

it('留種在共同收招枯萎而不回血，前三階無芽牌且第四階芽牌不充能', () => {
  const deck = Array<number>(80).fill(1);
  expect(planTurn('forest', 2, 2, deck, () => 0).hands.flat()).not.toContain(4);
  const final = planTurn('forest', 3, 2, deck, () => .1999);
  expect(new Set(final.hands.flat())).toEqual(new Set([4]));
  expect(planTurn('forest', 3, 2, deck, () => .2).hands.flat()).not.toContain(4);
  expect(chargeAfter(12, final.hands[0], 'yukino')).toBe(12);
  const row = [4, 4, 4, 4, 1, 2];
  const ctx = beginEncounter(forestBattle, 3, 1, [row, row], () => 0);
  const crew = [{ hero: 'chidori' as const, defense: 6, health: 9, row },
    { hero: 'homura' as const, defense: 6, health: 8, row }];
  expect(settleEncounter(forestBattle, ctx, crew, 20)).toMatchObject({ losses: [0, 0], won: false });
  expect(ctx.rows.flat().filter(card => card.mark)).toHaveLength(0);
  expect(forestBattle.lane?.(ctx, 0)).toContain('4 顆種子自然枯萎');
});

it('電腦以合法候選避開種子，能擊殺時則不受種子分數干擾', () => {
  const row = [1, 1, 2, 2, 0, 3];
  const ctx = beginEncounter(forestBattle, 1, 1, [row, row], () => 0);
  const player = { hero: 'chidori' as const, left: 1, defense: 4, health: 1, surge: false,
    weapon: 'basic' as const, enraged: false, damageWave: waveDamage(bosses.forest) };
  for (const style of ['balanced', 'assault', 'guard', 'support'] as const) {
    expect(chooseCpuMove(style, forestBattle, ctx, 0, player, 100, { rivalCount: 25 }))
      .toMatchObject({ type: 'pair', steps: [[2, 3]], outside: 0 });
    expect(chooseCpuMove(style, forestBattle, ctx, 0, player, 2, { rivalCount: 25 }))
      .toMatchObject({ type: 'pair', steps: [[0, 1]], points: 2 });
  }
});

it('同道血線反覆跨越與重試不重領。巨鹿的故事、報酬與圖鑑四階各自保存', () => {
  const { forest } = restoreProgress({}, bossIds);
  const trip = startHunt(forest);
  const common = { won: false, wave: 3, skip: false, peak: 4, flawless: true };
  for (const paid of [1, 0, 1, 1, 2, 1, 2]) recordHunt(forest, trip, { ...common, paid });
  expect(forest).toMatchObject({ ore: 2, core: 0 });
  recordHunt(forest, trip, { ...common, won: true, skip: true, paid: 3 });
  recordHunt(forest, trip, { ...common, won: true, skip: true, paid: 3 });
  expect(forest).toMatchObject({ ore: 3, core: 1, wins: 1, skips: 1 });
  expect(commissions.get('forest')).toMatchObject({ blade: '翠森劍', passive: '生命祝福', weak: 3, resist: 2 });
  expect(new Set([0, 1, 2, 3].map(i => commissions.bossPortrait('forest', i))).size).toBe(4);
});
