import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { balance, type BattleData, type ElementName } from '../../src/data/balance';
import { createBattle } from '../../src/session/local';
import { act } from './play';

type Row = (string | number)[];
const reference: { columns: string[]; cases: { id: string; steps: Row[]; result: string }[] } =
  JSON.parse(readFileSync(new URL('../../docs/checks/openings.json', import.meta.url), 'utf8'));

// 測試王只存在於測試。付款策略不讀取預期步驟、步數或勝敗。
const trial: BattleData = {
  ...balance, version:'opening-18', revives:0, heavyShield:0, ailments:false, thresholds:[],
  dragon:{ hp:18, time:5 }, rotation:'cycle',
  intent:[
    { name:'測例甲', cost:2, attack:5, time:6, weights:[100] },
    { name:'測例乙', cost:2, attack:3, time:7, weights:[0] },
  ],
};

function play(hand: ElementName[], first: number) {
  const game = createBattle({ battleId:'regression', seed:0, draws:Array(100).fill('物'), player:{ hand } }, trial);
  act(game,'cast',first);
  while (game.read().outcome === 'ongoing' && game.read().version < 20) {
    const cost = game.preview([]).cost;
    const result = game.read().player.hand.length < cost
      ? act(game,'charge') : act(game,'cast', ...[0,1,2].slice(0,cost));
    if (!result.ok) throw Error(result.reason);
  }
  let attacks = 0;
  const moves: Record<string,string> = { 迅斬:'輕', 迴旋斬:'中', 破浪斬:'重' };
  const rows = game.events().map(e => {
    const payment = e.paid.map(c => c.element).join('');
    let name = (moves[e.name] ?? e.name) + payment;
    if (e.actor === 'dragon') {
      expect(payment).toBe('物物');
      expect(e.name).toBe(attacks % 2 === 0 ? '測例甲' : '測例乙');
      name = '王' + ++attacks;
    }
    const { player:p, dragon:d } = e.board;
    return [name,p.time,d.time,p.cards,d.cards,p.hp,d.hp,e.draw!.requested,e.draw!.overflow];
  });
  return { rows, outcome:game.read().outcome, player:game.read().player };
}

function compare(id: string, expected: Row[], actual: Row[]) {
  for (let step = 0; step < Math.max(expected.length,actual.length); step++) {
    for (const [col, field] of reference.columns.entries()) {
      const want = expected[step]?.[col], got = actual[step]?.[col];
      if (want !== got) throw Error(`${id} 第 ${step+1} 步 ${field}，預期 ${want}，實際 ${got}`);
    }
  }
}

function trace(name:string, rows: Row[]) {
  console.log([name + '　招式付款｜人王時間｜人王牌數｜人王生命｜要求 溢出',
    ...rows.map(([action,pt,dt,pc,dc,ph,dh,n,x],i) =>
      `${i+1} ${action}｜${pt} ${dt}｜${pc} ${dc}｜${ph} ${dh}｜${n} ${x}`)].join('\n'));
}

test('正式裁決火電兩路，19 步、152 個數值及實付牌', () => {
  let count = 0;
  for (const [i,route] of reference.cases.entries()) {
    const run = play(['火','電'],i);
    trace(route.id,run.rows);
    compare(route.id,route.steps,run.rows);
    expect(run.outcome).toBe(route.result);
    count += run.rows.length;
  }
  expect(count).toBe(19);
  expect(reference.columns).toHaveLength(9);
  const normal = createBattle({ battleId:'normal', seed:1 }).read();
  expect(normal).toMatchObject({ revives:2, dragon:{ hp:60 } });
});

test.each([[0,2],[1,3]])('火冰起手付第 %i 格，第十步勝利剩 %i 血', (i,hp) => {
  const run = play(['火','冰'],i);
  trace(i === 0 ? '火先冰後' : '冰先火後',run.rows);
  expect(run.rows).toHaveLength(10);
  expect(run.outcome).toBe('victory');
  expect(run.player).toMatchObject({ hp, shield:0 });
});

test('只報告首個錯誤欄位，不改動預期檔', () => {
  const { id, steps } = reference.cases[0];
  const bad = structuredClone(steps);
  bad[2][5] = 99;
  bad[3][1] = -2;
  expect(() => compare(id, steps, bad)).toThrow('A-fire 第 3 步 player_hp，預期 2，實際 99');
});
