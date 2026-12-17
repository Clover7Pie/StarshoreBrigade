import { expect, it } from 'vitest';
import { thunderBattle } from '../../src/hunt/bosses/thunder/battle';
import { commissions } from '../../src/hunt/commissions';
import { chooseCpuMove } from '../../src/hunt/cpu';
import { waveDamage } from '../../src/hunt/damage';
import { applyHit, beginEncounter, planTurn, settleEncounter, type Encounter } from '../../src/hunt/encounter';
import { chargeAfter } from '../../src/hunt/heroes';
import { bosses } from '../../src/hunt/roster';

function remove(state: Encounter, seat: number, color: number, n: number) {
  const ids = state.rows[seat].filter(card => card.color === color).slice(0, n).map(card => card.id);
  applyHit(thunderBattle, state, { seat, kind: 'skill', depth: 1, ids }, 40);
}

it('四階以指定的 2／3／3／4 色分別要求 1／1／2／2 張，兩席合算且重試保留原目標', () => {
  const row = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4];
  for (const [form, colors, goal] of [[0, 2, 1], [1, 3, 1], [2, 3, 2], [3, 4, 2]]) {
    const opening = beginEncounter(thunderBattle, form, 1, [row, row], () => 0);
    const state = structuredClone(opening);
    const ready = () => thunderBattle.stageState!(state);
    const hint = () => thunderBattle.hint!(state);
    expect(hint().match(/0\//g)).toHaveLength(colors);
    expect(hint().match(new RegExp('0/' + goal, 'g'))).toHaveLength(colors);
    const last = colors - 1;
    for (let c = 0; c < colors; c++) remove(state, 0, c, c === last ? goal - 1 : goal);
    remove(state, 1, 4, 2);
    expect(ready()).toBe('airborne');
    expect(thunderBattle.finish!(state).teamHit).toBe(0);
    remove(state, 1, last, 1);
    expect(ready()).toBe('grounded');
    expect(hint()).toContain('天鵬墜落');
    remove(state, 1, last, 2);
    expect(thunderBattle.finish!(state).teamHit).toBe(24);
    expect(thunderBattle.stageState!(opening)).toBe('airborne');
    expect(thunderBattle.hint!(opening).match(/0\//g)).toHaveLength(colors);
  }
});

it('冰晶反擊先扣血，剩餘生命由一次全隊合擊處理，擊倒天鵬可免除致命框外傷害', () => {
  const state = beginEncounter(thunderBattle, 0, 1, [[0, 0], [1, 1]], () => 0);
  remove(state, 0, 0, 1);
  remove(state, 1, 1, 1);
  const team = [
    { hero: 'yukino' as const, row: [0, 1, 2], defense: 6, health: 12 },
    { hero: 'chidori' as const, row: [0, 0, 0, 0, 0, 0, 0, 0], defense: 6, health: 2 },
  ];
  expect(settleEncounter(thunderBattle, state, team, 28))
    .toMatchObject({ counters: [3, 0], teamHit: 24, losses: [0, 2], dead: true });
  expect(settleEncounter(thunderBattle, state, team, 27))
    .toMatchObject({ counters: [3, 0], teamHit: 24, losses: [0, 0], won: true });
  expect(settleEncounter(thunderBattle, state, team, 3))
    .toMatchObject({ counters: [3, 0], teamHit: 0, losses: [0, 0], won: true });
});

it('支援電腦會選較短的連消來補最後缺的冰，並且不把已滿的火當作額外目標', () => {
  const state = beginEncounter(thunderBattle, 0, 1, [[0, 0], [2, 3, 0, 0, 3, 2, 1, 1, 2]], () => 0);
  remove(state, 0, 0, 2);
  const move = chooseCpuMove('support', thunderBattle, state, 1, {
    hero: 'chidori', health: 12, defense: 6, left: 2, surge: false, weapon: 'basic',
    enraged: false, damageWave: waveDamage(bosses.thunder),
  }, 100, { rivalCount: 40 });
  expect(move?.type).toBe('pair');
  if (move?.type !== 'pair') throw Error('需要配對補冰');
  expect(move.steps.flat()).toEqual(expect.arrayContaining([6, 7]));
  expect(thunderBattle.score!(state, 1, [[2, 3]])).toBe(0);
});

it('正式委託可讀取四階金羽，羽牌只在第四階按 20% 出現且不充能', () => {
  const entry = commissions.get('thunder')!;
  expect(entry).toMatchObject({ weak: 1, resist: 2, place: '暴風山巔', blade: '天雷劍', passive: '雷霆充能' });
  expect(entry.story).toContain('石臺');
  expect(new Set([0, 1, 2, 3].map(form => commissions.bossPortrait('thunder', form))).size).toBe(4);
  const reserve = Array<number>(80).fill(2);
  expect(planTurn('thunder', 2, 2, reserve, () => 0).hands.flat()).not.toContain(4);
  expect(planTurn('thunder', 3, 2, reserve, () => .2).hands.flat()).not.toContain(4);
  const final = planTurn('thunder', 3, 2, reserve, () => .1999);
  expect(new Set(final.hands.flat())).toEqual(new Set([4]));
  expect(chargeAfter(12, final.hands[0], 'chidori')).toBe(12);
});
