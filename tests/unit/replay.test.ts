import { expect, test } from 'vitest';
import { createBattle, importReplay } from '../../src/session/local';
import { act } from './play';

const start = () => createBattle({ battleId:'review',seed:8,ailments:false,draws:Array(40).fill('物') });

test('第一刀就能匯出，預覽、拒絕和重送不產生第二筆付款', () => {
  const game = start();
  const initial = game.read();
  const cmd = {battleId:'review',term:1,playerId:'solo',seat:1,id:'one',version:0,action:'cast' as const,cards:[1]};
  game.preview([1]);
  expect(game.submit({...cmd,cards:[3]}).ok).toBe(false);
  const first = game.submit(cmd);
  expect(game.submit(cmd)).toEqual(first);
  const file = JSON.parse(game.exportReplay());
  expect(file).toMatchObject({format:1,opening:{seed:8},initial,commands:[cmd],final:game.read()});
  expect(file.events).toEqual(game.events());
  expect(file.timeEvents).toEqual([{seq:1,actor:'player',from:0,to:2,cause:'行動'}]);
  expect(file.events[0]).toMatchObject({seq:1,commandId:'one',paid:[initial.player.hand[0]]});
});

test('同一指令內可停在王回擊之前，回看副本不會改原局', () => {
  const game = start();
  const initial = game.read();
  act(game,'cast',0);
  act(game,'charge');
  act(game,'cast',0,1);
  const snapshot = game.read();
  const view = game.replay();
  expect(view.length).toBe(4);
  expect(view.at(0)).toEqual(initial);
  expect(view.at(3)).toMatchObject({player:{hp:6,time:8},dragon:{hp:57,time:5}});
  expect(view.at(3).player.hand).toHaveLength(4);
  expect(view.at(4)).toEqual(snapshot);
  expect(view.events()[2].commandId).toBe(view.events()[3].commandId);
  view.at(3).player.hand.length = 0;
  view.events()[3].paid.length = 0;
  expect(view.at(3).player.hand).toHaveLength(4);
  expect(game.read()).toEqual(snapshot);
  expect(game.events()[3].paid).toHaveLength(2);
  act(game,'wait');
  expect(view.at(4)).toEqual(snapshot);
});

test('從含種子的起手與已接受指令重算，按順序核對中間步驟和最終狀態', () => {
  const game = createBattle({battleId:'seeded', seed:87});
  act(game,'cast',0);
  const first = importReplay(game.exportReplay());
  expect(first.at(1)).toEqual(game.read());
  act(game,'wait');
  const text = game.exportReplay();
  const view = importReplay(text);
  expect(view.events()).toEqual(game.events());
  expect(view.at(view.length)).toEqual(game.read());
  expect(view.at(1)).toEqual(first.at(1));
  expect(game.exportReplay()).toBe(text);
});

test('首個差異可定位到同指令中的王行動與欄位', () => {
  const game = start();
  act(game,'cast',0);
  act(game,'charge');
  act(game,'cast',0,1);
  const file = JSON.parse(game.exportReplay());
  file.events[3].board.player.hp = 5;
  file.final.rng = 0;
  expect(() => importReplay(JSON.stringify(file))).toThrow(/第 4 步.*board.player.hp.*預期 5.*實際 4/);
  expect(game.replay().at(4).player.hp).toBe(4);
});

test('版本不相容、檔案損壞或紀錄缺漏均指出原因，原局仍可操作', () => {
  const game = start();
  act(game,'cast',0);
  const text = game.exportReplay();
  const file = JSON.parse(text);
  const bad = (change: object) => () => importReplay(JSON.stringify({...file,...change}));
  expect(() => importReplay('{')).toThrow('JSON');
  expect(bad({format:2})).toThrow('格式版本不相容');
  expect(bad({initial:{...file.initial,rulesVersion:'old'}})).toThrow(/規則版本不相容.*old/);
  expect(bad({initial:{...file.initial,dataVersion:'future'}})).toThrow(/平衡資料版本不相容.*future/);
  expect(bad({opening:{...file.opening,player:{hand:['未知']}}})).toThrow('player.hand');
  expect(bad({initial:{...file.initial,rng:10}})).toThrow(/第 0 步 initial.rng/);
  expect(bad({events:[]})).toThrow(/第 1 步 events/);
  expect(bad({timeEvents:[]})).toThrow(/第 1 步 timeEvents/);
  expect(bad({commands:[file.commands[0],file.commands[0]]})).toThrow(/commands\[1\].version/);
  expect(bad({commands:[{...file.commands[0],cards:[2]}]})).toThrow(/第 1 步.*paid\[0\].id/);
  expect(bad({final:{...file.final,rng:0}})).toThrow(/第 1 步 final.rng/);
  expect(game.exportReplay()).toBe(text);
  expect(act(game,'charge').ok).toBe(true);
});

test('回看與重算都能統計王攻擊、凝氣、護甲、等待、雙方付款和溢出', () => {
  const game = createBattle({battleId:'stats',seed:8,ailments:false,draws:Array(20).fill('物'),
    player:{hand:['冰','火','物','電'], shield:1}, dragon:{hand:[],intent:3}});
  act(game,'cast',0);
  act(game,'wait');
  act(game,'wait');
  const view = importReplay(game.exportReplay());
  expect(view.stats).toMatchObject({playerPaid:{冰:1},dragonPaid:{物:5},attacks:1,dragonCharges:1,
    charges:0,waits:2,blocked:2,overflow:{player:5,dragon:0},revives:0,upgrades:[],rerolls:0});
  expect(view.stats).toEqual(game.replay().stats);
});
