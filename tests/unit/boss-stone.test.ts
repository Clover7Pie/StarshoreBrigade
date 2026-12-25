import { describe, expect, it } from 'vitest';
import { heroes, type Hero } from '../../src/hunt/heroes';
import { stoneBattle } from '../../src/hunt/bosses/stone/battle';
import type { BattleState } from '../../src/game/core';
import { battleOf } from '../../src/game/bosses/battle';
import { armor } from '../../src/game/bosses/stone/battle';

const { mechanic, strikes } = battleOf('stone'), { plates, progress, pairs, tips } = mechanic!;
const state = (form: number, left: readonly number[], hands: readonly (readonly number[])[] = left.map(() => [])) =>
  ({ phase: 'play', attack: { form }, rows: left.map((pairs, i) => ({ pairs, hand: hands[i]!.map((color, id) => ({ id, color })) })) }) as unknown as BattleState;

describe('玄龜的岩甲', () => {
  it('畫面上寫的百分比和規則相同', () => {
    for (const form of [0, 1, 2, 3]) {
      const rate = (used: number, kind: string) => stoneBattle.bonus!({ form, pairs: [used] } as never, 0, kind as never).percent;
      expect([rate(0, 'first'), rate(1, 'second'), rate(1, 'follow')]).toEqual([-armor[form]!, armor[form], armor[form]]);
      expect(pairs!(state(form, [2]), 0)!.tags).toEqual([`−${armor[form]}%`, `＋${armor[form]}%`]);
    }
  });
  it('四片岩甲都有人負責、不重複；自己那片永遠在最前面', () => {
    for (let crew = 1; crew <= 4; crew++) for (let me = 0; me < crew; me++) {
      const all = Array.from({ length: crew }, (_, seat) => plates!.own(seat, me, crew));
      expect(all.flat().sort()).toEqual(['slab-1', 'slab-2', 'slab-3', 'slab-4']);
      expect(all.every(own => own.length > 0)).toBe(true);
      expect(all[me]![0]).toBe('slab-1');
    }
  });
  it('那一排配了第一對就破，下一波配對次數補滿就長回來', () => {
    const now = state(0, [2, 1, 0, 2]);
    expect([0, 1, 2, 3].map(seat => plates!.off(now, seat))).toEqual([false, true, true, false]);
    expect(progress!(now, 0)).toMatchObject({ done: false, text: '第一對先破岩甲', parts: [{ done: false }, { done: true }, { done: true }, { done: false }] });
    expect(progress!(now, 1)).toMatchObject({ done: true, text: '破甲了！下一對 ＋10%' });
    expect(progress!(now, 2)).toMatchObject({ done: true, text: '破甲了！追擊 ＋10%' });
  });
  it('第四形態手上有岩牌時才提醒一次；每位隊友都有自己的說法，手機放得下一行', () => {
    const rock = tips!.find(({ id }) => id === 'rock-card')!;
    expect(rock.when(state(3, [2], [[0, 4]]), 0)).toBe(true);
    expect(rock.when(state(3, [2], [[0, 1]]), 0)).toBe(false);
    expect(rock.when(state(2, [2], [[0, 4]]), 0)).toBe(false);
    for (const { say } of tips!) for (const hero of Object.keys(heroes) as Hero[]) { expect(say[hero]).toBeTruthy(); expect([...say[hero]].length).toBeLessThanOrEqual(18); }
  });
  it('四招都有自己的動作', () => expect(Object.values(strikes).map(({ action }) => action)).toEqual(['ram', 'rampart', 'quake', 'mountain']));
});
