import { expect, test } from 'vitest';
import { balance, type ElementName } from '../../src/data/balance';
import { createBattle } from '../../src/session/local';
import { act } from './play';

function attack(paid: ElementName[], seed: number) {
  const game = createBattle({ battleId:'roll', seed, draws:Array(20).fill('物'),
    player:{ hand:['火','冰'] }, dragon:{ hand:[...paid,'暗'] } },
    { ...balance, version:'roll', intent:balance.intent.map(m => ({ ...m, cost:paid.length, attack:2 })) });
  act(game,'wait');
  return game.events()[1];
}

test('只判定實付屬性，火牌 0 至 6 張機率與上限', () => {
  const chances = [0,10,25,45,70,100,100];
  for (const [count, chance] of chances.entries()) {
    const event = attack(count ? Array(count).fill('火') : ['冰'],8);
    expect(event.affliction?.chances.火).toBe(chance);
    expect(event.affliction?.rolls).toHaveLength(1);
    expect(event.affliction?.chances.暗).toBe(0);
    expect(event.draw?.requested).toBe(2);
  }
});

test.each([[8,true,true],[0,true,false],[940,false,false],[703,false,true]] as const)(
  '三火兩冰各判一次，種子 %i', (seed,fire,ice) => {
    const event = attack(['火','火','火','冰','冰'],seed);
    expect(event.affliction?.rolls).toMatchObject([
      { name:'灼燒', chance:45, success:fire }, { name:'凍結', chance:25, success:ice },
    ]);
    expect(event.draw).toMatchObject({ requested:2, received:2, damage:0 });
  });

test('兩張舊灼燒加抽兩張，先算溢出再標記新火牌', () => {
  const game = createBattle({ battleId:'repeat',seed:8,draws:['火','物','火'],
    player:{ hand:['火','火','物','火'], afflicted:[0,1,2] }, dragon:{ hand:['火','火'] } },
    { ...balance, version:'repeat', intent:balance.intent.map(m => ({ ...m,attack:2 })) });
  act(game,'wait');
  expect(game.events()[1]).toMatchObject({ cleared:[3], affliction:{ bonus:2,
    rolls:[{ name:'灼燒', success:true, repeated:[1,2], marked:[4,7,9] }] },
    draw:{ requested:4, received:3, overflow:1, damage:1 } });
  expect(game.read().player.hp).toBe(5);
  expect(game.read().player.hand.map(c => c.ailment ?? '-')).toEqual(['灼燒','灼燒','-','灼燒','灼燒','-','灼燒']);
});

test.each([
  { hand:['冰','火'], attack:5, time:5, self:1, shield:1 },
  { hand:['暗','火'], attack:3, time:3, self:1, shield:0 },
  { hand:['電','電'], attack:0, time:1, self:0, shield:0 },
  { hand:['電','火'], attack:3, time:3, self:1, shield:0 },
  { hand:['火','火'], attack:7, time:5, self:2, shield:0 },
])('異常中擊 $hand 的預覽、付款與結果一致', ({hand,attack,time,self,shield}) => {
  const game = createBattle({battleId:'cost',seed:4,
    player:{ combo:1,hand:hand as ElementName[],afflicted:[0,1] },dragon:{hand:Array(7).fill('冰')}});
  const state = game.read();
  expect(game.preview([1,2])).toMatchObject({ attack, time, self, shield, ready:true });
  expect(game.read()).toEqual(state);
  act(game,'cast',0,1);
  const event = game.events()[0];
  expect(event.paid).toEqual(state.player.hand);
  expect(event.to).toBe(time);
  expect(event.self?.requested ?? 0).toBe(self);
  expect(game.read().player).toMatchObject({ combo:2, shield });
  expect(event.draw?.overflow).toBe(hand.includes('電') ? 0 : attack);
  expect(game.read().dragon.hp).toBe(hand.includes('電') ? 60 : 60-attack);
});

test('滿手暈眩不可付款，等待至白龍凝氣時解暈且無新判定', () => {
  const game = createBattle({ battleId:'stun', seed:5,
    player:{ hand:Array(7).fill('物'), afflicted:[0,1,2,3,4,5,6] },dragon:{hand:[]} });
  const before = game.read();
  expect(game.preview([1]).ready).toBe(false);
  expect(act(game,'cast',0).ok).toBe(false);
  expect(game.read()).toEqual(before);
  act(game,'wait');
  expect(game.events()[1]).toMatchObject({ name:'凝氣',cleared:[1,2,3,4,5,6,7] });
  expect(game.events()[1].affliction).toBeUndefined();
  expect(game.preview([1]).ready).toBe(true);
});

test('舊暈眩先消失，新的暈眩不能計入這次加傷，失敗的舊灼燒仍保留', () => {
  const game = createBattle({ battleId:'stun', seed:8, draws:Array(8).fill('火'),
    player:{ hand:['火','物'], afflicted:[0,1] },dragon:{hand:['火','物']} });
  act(game,'wait');
  expect(game.events()[1]).toMatchObject({ cleared:[2], affliction:{ bonus:0,
    rolls:[{success:false,repeated:[],marked:[]},{success:true,repeated:[],marked:[2]}] } });
  expect(game.read().player.hand[0].ailment).toBe('灼燒');
});

test.each([0,2])('灼燒自抽致死，復活額度 %i', revives => {
  const game = createBattle({battleId:'burn',seed:1,revives,
    player:{ hp:1,hand:Array(8).fill('火'),afflicted:[0] },dragon:{hp:1,hand:Array(7).fill('火')}});
  act(game,'cast',0);
  expect(game.read().dragon.hp).toBe(1);
  expect(game.read().outcome).toBe(revives ? 'ongoing' : 'defeat');
  expect(game.events()[0]).toMatchObject({ death:'自抽', self:{ damage:1 } });
});
