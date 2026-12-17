import { expect, it } from 'vitest';
import { lavaBattle } from '../../src/hunt/bosses/lava/battle';
import { commissions } from '../../src/hunt/commissions';
import { chooseCpuMove } from '../../src/hunt/cpu';
import { waveDamage } from '../../src/hunt/damage';
import { applyHit, beginEncounter, canPair, planTurn, settleEncounter } from '../../src/hunt/encounter';
import { chargeAfter, iceShield, payHealth } from '../../src/hunt/heroes';
import { bosses } from '../../src/hunt/roster';

it('四階每排各標記一到四顆炸彈，炸彈牌仍可合法配對並在重試還原', () => {
  for (const form of [0, 1, 2, 3]) {
    const row = Array<number>(18 + 2 * form).fill(1);
    const start = beginEncounter(lavaBattle, form, 1, [row, row], () => .34);
    const play = structuredClone(start);
    expect(play.rows.map(cards => cards.filter(card => card.mark).length)).toEqual([form + 1, form + 1]);
    const targets = play.rows[0].map((card, i) => card.mark ? i : -1).filter(i => i >= 0);
    expect(canPair(play, 0, targets[0], targets[0] === 0 ? 1 : 0)).toBe(true);
    applyHit(lavaBattle, play, { seat: 0, kind: 'first', depth: 2,
      ids: targets.map(index => play.rows[0][index].id) }, 100);
    expect(play.rows[0].filter(card => card.mark)).toHaveLength(0);
    expect(start.rows[0].filter(card => card.mark)).toHaveLength(form + 1);
    expect(structuredClone(start).rows).toEqual(start.rows);
  }
});

it('零、一、四枚殘留分別扣零、一、兩血，護符與冰晶盾不抵炸傷，吸血依實扣', () => {
  const row = [1, 1, 1, 1, 2, 3];
  const ctx = beginEncounter(lavaBattle, 3, 1, [row, row, row], () => 0);
  for (const [seat, count] of [[0, 4], [1, 3]]) {
    const ids = ctx.rows[seat].slice(0, count).map(card => card.id);
    applyHit(lavaBattle, ctx, { seat, kind: 'skill', depth: 1, ids }, 100);
  }
  const crew = [
    { hero: 'yozuki' as const, defense: 6, health: 12, chances: 0 },
    { hero: 'yukino' as const, defense: 6 + iceShield(row), health: 12, chances: 0 },
    { hero: 'yozuki' as const, defense: 6 + 3, health: 2, chances: 0 },
  ].map((p, seat) => ({ ...p, row: ctx.rows[seat].map(card => card.color) }));
  const hit = settleEncounter(lavaBattle, ctx, crew, 100);
  expect(hit).toMatchObject({ extra: [0, 1, 2], losses: [0, 1, 2], dead: true });
  expect(payHealth(crew[2], hit.losses[2])).toMatchObject({ health: 0, chances: 2 });
  const outside = settleEncounter(lavaBattle, ctx, [crew[0], crew[1], { ...crew[2], defense: 5 }], 100);
  expect(outside).toMatchObject({ extra: [0, 1, 1], losses: [0, 1, 2], dead: true });
  expect(settleEncounter(lavaBattle, ctx, crew, 1)).toMatchObject({ losses: [0, 0, 0], extra: [0, 0, 0], won: true });
});

it('各風格都避開致命炸彈，即使傷害較低；能即時擊殺時以擊殺為先', () => {
  const row = [0, 0, 2, 1, 2, 1, 3, 3, 2];
  const ctx = beginEncounter(lavaBattle, 0, 1, [row, row], () => 0);
  const p = { hero: 'chidori' as const, health: 1, defense: 9, left: 1, surge: false,
    weapon: 'basic' as const, enraged: false, damageWave: waveDamage(bosses.lava) };
  for (const style of ['balanced', 'assault', 'guard', 'support'] as const) {
    expect(chooseCpuMove(style, lavaBattle, ctx, 0, p, 100, { rivalCount: 30 }))
      .toMatchObject({ type: 'pair', steps: [[0, 1]] });
    const lethal = chooseCpuMove(style, lavaBattle, ctx, 0, p, 4, { rivalCount: 30 })!;
    expect(lethal.points).toBeGreaterThanOrEqual(4);
    expect(lethal).toMatchObject({ type: 'pair' });
  }
});

it('真實委託可取到四階立繪，終階熔牌不改既有屬性充能', () => {
  const enemy = commissions.get('lava')!;
  expect(enemy).toMatchObject({ blade: '煉獄劍', passive: '熔岩之心', place: '熔岩火山', weak: 1, resist: 0 });
  expect(enemy.story).toContain('火山');
  expect(new Set([0, 1, 2, 3].map(form => commissions.bossPortrait('lava', form))).size).toBe(4);
  const cards = Array<number>(80).fill(2);
  expect(planTurn('lava', 2, 2, cards, () => 0).hands.flat()).not.toContain(4);
  expect(planTurn('lava', 3, 2, cards, () => .2).hands.flat()).not.toContain(4);
  const final = planTurn('lava', 3, 2, cards, () => .1999);
  expect(new Set(final.hands.flat())).toEqual(new Set([4]));
  expect(chargeAfter(12, final.hands[0], 'chidori')).toBe(12);
});
