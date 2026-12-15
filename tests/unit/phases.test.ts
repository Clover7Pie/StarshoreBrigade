import { expect, test } from 'vitest';
import { createBattle } from '../../src/session/local';
import { act, choose } from './play';

function cross(seed = 8, dragonTime = 6) {
  const game = createBattle({ battleId:'two', seed, draws:Array(30).fill('冰'),
    player:{ combo:2, hand:['火','火','火'], afflicted:[0,1,2], passives:['禍福相依'] },
    dragon:{ hp:46, time:dragonTime, hand:Array(7).fill('物') } });
  act(game,'cast',0,1,2);
  return game;
}

test('46 到 29 退兩格，只以第三階重選一次，兩次強化期間不能攻防', () => {
  const game = cross();
  const state = game.read();
  expect(state.dragon).toMatchObject({ hp:29, phase:2, time:8, intent:1 });
  expect(state.pending).toEqual([45,30]);
  expect(game.events()).toMatchObject([{ next:'choice', transition:{
    crossed:[45,30], phase:2, from:6, to:8, previous:'翼掃', forecast:'月牙龍爪' } }]);
  expect(state.offers).toHaveLength(3);
  expect(new Set(state.offers).size).toBe(3);
  expect(state.offers).not.toContain('禍福相依');
  expect(game.preview([11]).ready).toBe(false);
  expect(game.canCharge()).toBe(false);
  expect(act(game,'wait').ok).toBe(false);
  expect(act(game,'cast',0).ok).toBe(false);
  expect(game.read()).toEqual(state);
});

test.each([[48,45,1],[33,30,2],[18,15,3]])('恰好從 %i 降至 %i 也觸發一次', (hp,target,phase) => {
  const game = createBattle({ battleId:'edge',seed:8,player:{ hand:['物','物','物'] },
    dragon:{hp, hand:Array(7).fill('物')} });
  act(game,'cast',0);
  expect(game.read().pending).toEqual([target]);
  expect(game.read().dragon).toMatchObject({hp:target,phase,time:6});
});

test('致死跨越門檻無換招、強化或反擊', () => {
  const game = createBattle({ battleId:'kill', seed:8,player:{ time:5,combo:2,
    hand:['火','火','火'],afflicted:[0,1,2],passives:['禍福相依'] }, draws:['冰','冰','冰'],
    dragon:{hp:16,hand:Array(7).fill('火')} });
  act(game,'cast',0,1,2);
  expect(game.read()).toMatchObject({outcome:'victory', rng:8, pending:[], offers:[], dragon:{hp:0,time:5}});
  expect(game.events()).toHaveLength(1);
  expect(game.events()[0].transition).toBeUndefined();
});

test('選完第一階排除已選，重抽機會只用一次，保留同格行動權', () => {
  const game = cross(703);
  expect(game.read().offers).toEqual(['烈火之心','極速思維','加速']);
  expect(choose(game,'鋼鐵意志').ok).toBe(false);
  expect(choose(game,'烈火之心').ok).toBe(true);
  expect(game.read().pending).toEqual([30]);
  expect(game.read().offers).toEqual(['守護','極速思維','淨化']);
  expect(game.events()[1]).toMatchObject({ threshold:45, upgrade:'烈火之心', next:'choice' });
  expect(choose(game).ok).toBe(true);
  const rerolled = game.read();
  expect(rerolled.offers).toEqual(['加速','鋼鐵意志','守護']);
  expect(rerolled.player.rerolls).toBe(0);
  expect(choose(game).ok).toBe(false);
  expect(game.read()).toEqual(rerolled);
  expect(choose(game,'鋼鐵意志').ok).toBe(true);
  expect(game.read()).toMatchObject({ pending:[], offers:[], player:{
    capacity:9, time:8, passives:['禍福相依','烈火之心','鋼鐵意志'] } });
  expect(game.events().at(-1)).toMatchObject({ threshold:30, next:'player' });
  expect(choose(game,'守護').ok).toBe(false);
  const same = cross(703);
  choose(same,'烈火之心');
  choose(same);
  choose(same,'鋼鐵意志');
  expect(same.read()).toEqual(game.read());
  expect(same.events()).toEqual(game.events());
});

test('白龍較早仍需等最後一次選擇後才可行動', () => {
  const game = cross(703,5);
  choose(game,'烈火之心');
  expect(game.read().dragon.time).toBe(7);
  choose(game,'極速思維');
  expect(game.events().map(e=>e.next)).toEqual(['choice','choice','dragon','player']);
  expect(game.events().at(-1)).toMatchObject({ name:'星霜吐息',from:7,to:16 });
});

test('鋼鐵意志上限 9，剩四張可凝氣', () => {
  const game = createBattle({ battleId:'limit',seed:1972,player:{ hand:Array(5).fill('物') },
    dragon:{ hp:48, hand:Array(7).fill('電') } });
  act(game,'cast',0);
  expect(choose(game,'鋼鐵意志').ok).toBe(true);
  expect(game.canCharge()).toBe(true);
  expect(act(game,'charge').ok).toBe(true);
  expect(game.read().player.hand).toHaveLength(9);
});

test('烈火之心與極速思維即時影響預覽與落點，門檻不重複', () => {
  const fire = createBattle({ battleId:'fire',seed:8, player:{ hand:['物','火','火'] },
    dragon:{ hp:48, hand:Array(7).fill('火') } });
  act(fire,'cast',0);
  choose(fire,'烈火之心');
  expect(fire.normalEffect('火').time).toBe(0);
  expect(fire.preview([2,3])).toMatchObject({ time:3, attack:7 });
  act(fire,'cast',0,1);
  expect(fire.read()).toMatchObject({ pending:[], player:{time:5},dragon:{ time:6,phase:1 } });

  const speed = createBattle({ battleId:'speed',seed:1,player:{ combo:1, hand:['物','物','電','電','電'] },
    dragon:{ hp:50,hand:Array(7).fill('電') } });
  act(speed,'cast',0,1);
  choose(speed,'極速思維');
  expect(speed.preview([3,4,5]).time).toBe(1);
  act(speed,'cast',0,1,2);
  expect(speed.read().player.time).toBe(4);
});

test('同場跨三道門檻只可重抽一次，領取禍福相依後立刻計入異常牌', () => {
  const game = createBattle({ battleId:'three',seed:8,draws:Array(20).fill('冰'),
    player:{hand:['物','暗','火','火','火','火','火'],afflicted:[1,2,3,4,5,6]},
    dragon:{ hp:48,hand:Array(7).fill('火'),time:25 } });
  act(game,'cast',0);
  const pick = {battleId:'three',term:1,seat:1,version:1,id:'first',playerId:'solo',
    action:'choose' as const,upgrade:'禍福相依' as const,cards:[]};
  const first = game.submit(pick);
  expect(first.ok).toBe(true);
  expect(game.submit(pick)).toEqual(first);
  expect(game.submit({...pick,upgrade:'守護'}).ok).toBe(false);
  expect(game.read().player.passives).toEqual(['禍福相依']);
  expect(game.preview([2,3])).toMatchObject({attack:7,time:3,self:1});
  act(game,'cast',0,1);
  act(game,'cast',0,1,2);
  expect(game.read().pending).toEqual([30]);
  expect(choose(game).ok).toBe(true);
  expect(game.read().offers).toEqual(['爆發','烈火之心','淨化']);
  expect(choose(game,'爆發').ok).toBe(true);
  act(game,'cast',0);
  const final = game.read();
  expect(final.pending).toEqual([15]);
  expect(final.offers).not.toContain('禍福相依');
  expect(choose(game).ok).toBe(false);
  expect(game.read()).toEqual(final);
  expect(choose(game,final.offers[0]).ok).toBe(true);
  expect(game.read().pending).toEqual([]);
  expect(game.events().filter(e=>e.upgrade).map(e=>e.threshold)).toEqual([45,30,15]);
});
