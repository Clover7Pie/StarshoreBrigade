import { expect, test } from 'vitest';
import { createBattle } from '../../src/session/local';
import { act } from './play';
import { balance } from '../../src/data/balance';

test.each([0,1,2])('第 %i 段自抽致死中止，先付整筆費用再原地復活', combo => {
  const game = createBattle({ battleId: 'before-hit', seed: 1, draws: ['電','火'],
    player: { hp: 1, shield: 3, time: 4, combo, passives:['烈火之心'],
      hand: [...Array(combo+1).fill('暗'),...Array(7).fill('物')] },
    dragon: { hp: 1, hand: Array(7).fill('冰') } });
  const before = game.read();
  act(game, 'cast', ...[0,1,2].slice(0,combo+1));
  expect(game.read().player).toMatchObject({ time: 4, hp: 6, combo, hand: [{ element:'電' },{ element:'火' }] });
  expect(game.read().dragon).toEqual(before.dragon);
  expect(game.read().revives).toBe(1);
  expect(game.read().player.passives).toEqual(['烈火之心']);
  expect(game.events()).toMatchObject([{ name: ['迅斬','迴旋斬','破浪斬'][combo],
    paid: before.player.hand.slice(0,combo+1), self: { damage:1, overflow:combo+1, blocked:0 },
    death: '自抽', revived: { remaining: 1 }, next:'player' }]);
  expect(game.events()[0].draw).toBeUndefined();
  expect(game.events()[0].passive).toBeUndefined();
});

test('白龍擊倒兩次原地復活，第三次敗北並封存結果', () => {
  const game = createBattle({ battleId:'last', seed:8, player:{ combo:2 },
    dragon:{ hand:Array(7).fill('火') }, draws:Array(50).fill('冰') },
    { ...balance, version:'fatal', intent:balance.intent.map(m => ({...m, attack:12})) });
  for (const remaining of [1,0]) {
    act(game,'wait');
    expect(game.read()).toMatchObject({ revives:remaining, outcome:'ongoing', player:{ hp:6, combo:2 } });
    expect(game.read().player.hand).toHaveLength(2);
    expect(game.events().at(-1)).toMatchObject({ death:'白龍攻擊', revived:{ remaining } });
  }
  while (game.read().outcome === 'ongoing' && game.read().version < 5) act(game,'wait');
  expect(game.read()).toMatchObject({ outcome:'defeat', player:{ hp:0 } });
  expect(game.events().at(-1)).toMatchObject({ death:'白龍攻擊', outcome:'defeat', next:'end' });
  const before = game.read();
  expect(act(game,'wait').ok).toBe(false);
  expect(game.read()).toEqual(before);
});

test('致死攻擊即結束，保留原始溢出與實扣，不反擊', () => {
  const game = createBattle({ battleId:'last', seed:1, player:{ time:5, hand:['火'] },
    dragon:{ hp:1, hand:Array(7).fill('火') } });
  act(game,'cast',0);
  expect(game.read()).toMatchObject({ revives:2, outcome:'victory', dragon:{ hp:0, time:5 } });
  expect(game.events()).toMatchObject([{ to:8, draw:{ overflow:4, damage:1 }, outcome:'victory', next:'end' }]);
  expect(act(game,'charge').ok).toBe(false);
  expect(game.events()).toHaveLength(1);
});
