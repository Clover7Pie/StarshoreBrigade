import { expect, test } from 'vitest';
import { balance, type Special } from '../../src/data/balance';
import { createBattle } from '../../src/session/local';
import { act, choose } from './play';

test.each([[8,'守護'],[1,'淨化'],[0,'爆發'],[703,'加速']] as const)(
  '滿手從三選一取得 %i %s，手牌超額不受傷', (seed, name:Special) => {
    const game = createBattle({battleId:'gain', seed, player:{hand:['暗',...Array(6).fill('物')]},
      dragon:{hp:49,hand:Array(7).fill('電')},draws:['冰']});
    act(game,'cast',0);
    expect(choose(game,name).ok).toBe(true);
    expect(game.read().player.hand).toHaveLength(8);
    expect(game.read().player.hp).toBe(6);
    expect(game.events()[1].gained).toEqual(game.read().player.hand.at(-1));
    expect(game.events()[1].gained).toMatchObject({kind:'特殊',element:name});
  });

test.each([
  { name:'守護', attack:3, time:3, shield:6 },
  { name:'加速', attack:3, time:1, shield:0 },
  { name:'爆發', attack:9, time:3, shield:0 },
] as const)('特殊牌 $name 可同招疊加，一次消耗兩張', ({ name, attack, time, shield }) => {
  const game = createBattle({battleId:'double', seed:1, player:{ combo:1, hand:[name,name,name] },
    dragon:{hand:Array(7).fill('暗')}});
  const before = game.read();
  expect(game.preview([2,1])).toMatchObject({ ready:true,attack,time,shield });
  expect(game.read()).toEqual(before);
  act(game,'cast',1,0);
  expect(game.events()[0].paid.map(c=>c.id)).toEqual([2,1]);
  expect(game.read().player).toMatchObject({ hand:[before.player.hand[2]],time,shield });
  expect(game.read().dragon.hp).toBe(60-attack);
});

test('跨階可連續拿兩張守護到 9／7，卡號獨立', () => {
  const game = createBattle({ battleId:'stack',seed:3,draws:Array(10).fill('物'),
    player:{combo:2,hand:Array(7).fill('火'),afflicted:[0,1,2],passives:['禍福相依']},
    dragon:{ hp:46,time:6,hand:Array(7).fill('物') } });
  act(game,'cast',0,1,2);
  for (const count of [8,9]) {
    expect(choose(game,'守護').ok).toBe(true);
    expect(game.read().player.hand).toHaveLength(count);
    expect(game.read().player.hp).toBe(6);
  }
  const cards = game.read().player.hand.slice(-2);
  expect(cards.map(c=>c.element)).toEqual(['守護','守護']);
  expect(cards[0].id).not.toBe(cards[1].id);
});

test.each([[7,0,3],[9,1,2]])('8 張手牌上限 %i 遭攻擊抽 3', (capacity, received, overflow) => {
  const game = createBattle({battleId:'over',seed:8,player:{
    passives:capacity===9?['鋼鐵意志']:[],hand:['爆發',...Array(7).fill('冰')] },
    dragon:{hand:['電','火']} },{...balance,version:'small-3',intent:balance.intent.map(m=>({...m,attack:3}))});
  act(game,'wait');
  expect(game.events()[1].draw).toMatchObject({ requested:3, received, overflow, damage:overflow });
  expect(game.read().player.hand).toHaveLength(8+received);
});

test('復活保留未付特殊牌及被動，只重抽普通牌', () => {
  const game = createBattle({battleId:'keep',seed:8, draws:['火','冰'],player:{
    hp:1, combo:1, passives:['極速思維'], hand:['暗','守護','爆發',...Array(6).fill('火')] },
    dragon:{hand:['火','冰']} });
  act(game,'cast',0,1);
  expect(game.read().player).toMatchObject({ hp:6, combo:1, passives:['極速思維'],
    hand:[{id:3,element:'爆發'},{kind:'普通',element:'火'},{kind:'普通',element:'冰'}] });
  expect(game.events()[0].revived?.cards).toHaveLength(2);
});

test('禍福相依計入詛咒暗與灼燒火的兩張，保留異常代價', () => {
  const game = createBattle({ battleId:'trade',seed:8,player:{ hand:['暗','火'],combo:1,
    passives:['禍福相依'],afflicted:[0,1] },dragon:{hand:Array(7).fill('冰')} });
  expect(game.preview([1,2])).toMatchObject({ attack:7, time:3, self:1 });
  act(game,'cast',0,1);
  expect(game.read().dragon.hp).toBe(53);
  expect(game.read().player.hand).toHaveLength(1);
});

test('禍福相依仍禁止麻痺溢出，詛咒不取消特殊效果', () => {
  const game = createBattle({ battleId:'curse',seed:8,player:{hand:['電','暗','爆發'],combo:2,
    passives:['禍福相依'],afflicted:[0,1]},dragon:{hand:Array(7).fill('火')} });
  expect(game.preview([1,2,3])).toMatchObject({ attack:11, time:5, self:0, noOverflow:true });
  act(game,'cast',0,1,2);
  expect(game.events()[0].draw).toMatchObject({ requested:11, overflow:0, prevented:11 });
  expect(game.read().dragon.hp).toBe(60);
});

test('暫選淨化、撤回、改付、確認、重送均遵守卡號與全手異常', () => {
  const game = createBattle({battleId:'clean', seed:8,
    player:{combo:2,hand:['淨化','物','冰','火','電','暗'],afflicted:[1,2,3,4,5],passives:['禍福相依']},
    dragon:{time:8,hand:Array(7).fill('冰')} });
  const before = game.read();
  expect(game.payable([])).not.toContain(2);
  expect(game.payable([1])).toContain(2);
  expect(game.preview([1,2,3])).toMatchObject({ready:true,attack:6,time:5,shield:1,self:0,cleanse:true});
  expect(game.payable([2,3])).toEqual([1,3,4,5,6]);
  expect(game.preview([2,3,4]).ready).toBe(false);
  expect(act(game,'cast',1,2,3).ok).toBe(false);
  expect(game.read()).toEqual(before);
  expect(game.events()).toHaveLength(0);
  const cmd = {battleId:'clean',version:0,term:1,seat:1,playerId:'solo',action:'cast' as const,id:'cleanse',cards:[1,4,2]};
  const receipt = game.submit(cmd);
  expect(game.submit(cmd)).toEqual(receipt);
  expect(game.events()).toMatchObject([{ cleansed:[2,3,4,5,6], draw:{requested:8,damage:8},to:6 }]);
  expect(game.read().player.hand.map(c=>c.id)).toEqual([3,5,6]);
  expect(game.read().player.hand.every(c=>!c.ailment)).toBe(true);
  expect(game.read().dragon.hp).toBe(52);
});
