import { expect, test } from 'vitest';
import { createBattle, resumeBattle, type BattleSetup, type BattleState } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { battleIds, battleOf } from '../../src/game/bosses/battle';
import { assets } from '../../src/game/shell/catalog';
import { heroIds, type Hero } from '../../src/hunt/heroes';
import type { BossId } from '../../src/hunt/roster';

// 選到有標記的牌時的說明、第四階的第五種牌：十隻首領用同一套檢查，少寫一隻就會失敗。
const all = battleIds() as BossId[];
/** 某隻首領從這麼多血、第幾波開始的戰況。 */
const opening = (boss: BossId, crew: number, health: number | null, wave = 1): BattleState => {
  const setup: BattleSetup = { boss, seed: 7, freeControl: true, seats: heroIds.slice(0, crew).map(hero => ({ hero, cpu: false })) };
  const { data } = JSON.parse(createBattle(setup).checkpoint()!) as { data: { start: { wave: number; progress: { boss: number } } } };
  data.start.wave = wave; if (health !== null) data.start.progress.boss = health;
  return resumeBattle(seal(data)).battle!.state();
};
const states = (boss: BossId) => [1, 4].flatMap(crew => [null, 60].flatMap(health => [1, 2].map(wave => opening(boss, crew, health, wave))));

test.each(all)('%s：選得起來、又有標記的牌都說得出會怎樣，一張只說一件事', boss => {
  const { touch = [] } = battleOf(boss).mechanic ?? {};
  for (const state of states(boss)) state.rows.forEach(({ hand }, seat) => {
    for (const card of hand) {
      const said = touch.filter(one => one.when(card, state, seat));
      expect(said.length).toBeLessThanOrEqual(1);
      if (card.mark && !card.mark.locked) expect(said).toHaveLength(1);
    }
  });
});

test.each(all)('%s：短標籤 10 字內，四個人各有說法、一句 16 字內，小圖都在，代號不和提醒重複', boss => {
  const { touch = [], tips = [] } = battleOf(boss).mechanic ?? {};
  for (const { id, tag, chip, say } of touch) {
    expect([...tag].length, tag).toBeLessThanOrEqual(10);
    if (chip) expect(assets.has(chip), chip).toBe(true);
    for (const hero of heroIds as readonly Hero[]) { expect(say[hero]).toBeTruthy(); expect([...say[hero]].length, say[hero]).toBeLessThanOrEqual(16); }
    expect(tips.map(tip => tip.id)).not.toContain(id);
  }
});

test.each(all)('%s：第四階混進第五種牌時提醒一次，四個人各有說法', boss => {
  const { tips = [] } = battleOf(boss).mechanic ?? {}, state = opening(boss, 4, 60), seat = state.rows.findIndex(({ hand }) => hand.some(({ color }) => color === 4)), early = opening(boss, 4, null);
  expect(state.attack.form).toBe(3); expect(seat).toBeGreaterThanOrEqual(0);
  const [tip, ...more] = tips.filter(({ id }) => id.endsWith('-card'));
  expect(tip!.when(state, seat)).toBe(true); expect(tip!.when(early, 0)).toBe(false); expect(more).toEqual([]);
  for (const hero of heroIds as readonly Hero[]) { expect(tip!.say[hero]).toContain('牌'); expect([...tip!.say[hero]].length, tip!.say[hero]).toBeLessThanOrEqual(16); }
});

test('寫出來的數字和方向都照規則', () => {
  const marks = (boss: BossId) => states(boss).flatMap(state => state.rows.flatMap(({ hand }) => hand.flatMap(({ mark }) => mark?.label ?? [])));
  expect(marks('forest')[0]).toContain('回復 2 血');
  expect(battleOf('forest').mechanic!.touch![0]!.tag).toContain('回 2 血');
  // 流沙只剩一張就不會動，不能說會移位
  const { touch } = battleOf('sand').mechanic!, state = opening('sand', 1, null), [card, other] = state.rows[0]!.hand.filter(({ mark }) => mark);
  const left = (hand: object[]) => ({ ...state, rows: [{ ...state.rows[0]!, hand }] }) as BattleState;
  expect(touch![0]!.when(card!, left([card!, other!]), 0)).toBe(true);
  expect(touch![0]!.when(card!, left([card!]), 0)).toBe(false);
});
