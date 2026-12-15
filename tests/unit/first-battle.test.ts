import { expect, test } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createBattle, importReplay } from '../../src/session/local';
import { routes, playStep, seed } from '../first-battle';

for (const outcome of ['victory','defeat'] as const) {
  test('60 血首戰逐步重算與回看 · ' + outcome, async () => {
    const game = createBattle({ battleId:'m0-60-' + outcome, seed });
    expect(game.read()).toMatchObject({dragon:{hp:60}, player:{hp:6}, ailments:true, draws:[], revives:2});
    for (const input of routes[outcome]) {
      const result = playStep(game,input);
      if (!result.ok) throw Error(`第 ${game.read().version+1} 筆指令 ${input}，${result.reason}`);
      expect(game.replay().at(result.events.at(-1)!.seq)).toEqual(result.state);
    }
    const won = outcome === 'victory';
    expect(game.read()).toMatchObject({outcome,player:{hp:won ? 3 : 0},dragon:{hp:won ? 0 : 10,phase:3}});
    const text = game.exportReplay();
    const original = game.replay();
    const verified = importReplay(text);
    const rows = game.events();
    expect(rows).toHaveLength(won ? 35 : 40);
    expect(rows.some(e => e.affliction?.rolls.some(r => r.marked.length))).toBe(true);
    expect(rows.some(e => e.paid.some(c => c.ailment))).toBe(true);
    expect(rows.filter(e => e.transition)).toHaveLength(3);
    expect(verified.events()).toEqual(rows);
    for (let i=0; i<=rows.length; i++) expect(verified.at(i), '第 '+i+' 步').toEqual(original.at(i));
    expect(verified.at(rows.length)).toEqual(game.read());
    expect(verified.stats).toEqual(original.stats);
    expect(verified.stats).toMatchObject({
      upgrades:['守護','守護','爆發'], rerolls:1, charges:2,
      ...(won ? {
        casts:21, attacks:8, dragonCharges:0, waits:0, blocked:17, revives:1,
        playerPaid:{冰:12,暗:6,電:7,火:7,守護:2,物:7,爆發:1},
        dragonPaid:{電:7,暗:5,火:7,冰:5,物:3},
        overflow:{player:30,dragon:64}, damage:{player:9,dragon:60},
      } : {
        casts:16, attacks:11, dragonCharges:1, waits:6, blocked:16, revives:2,
        playerPaid:{冰:8,暗:7,電:4,火:7,守護:2,物:2,爆發:1},
        dragonPaid:{電:9,暗:6,火:5,冰:6,物:6},
        overflow:{player:46,dragon:50}, damage:{player:18,dragon:50},
      }),
    });
    expect(game.exportReplay()).toBe(text);
    const trace = ['步驟|指令|角色|預告|動作|付款（卡號）|劍士血/格/盾|白龍血/格/階|強化|剩餘復活|亂數|結果'];
    for (const e of rows) {
      const {player:p, dragon:d, revives, rng, outcome:result, version} = e.board;
      trace.push([e.seq, version, e.actor === 'player' ? '劍士' : '白龍', e.forecast, e.name,
        e.paid.map(c => c.element + c.id + (c.ailment ?? '')).join(' '),
        [p.hp,p.time,p.shield].join('/'), [d.hp,d.time,d.phase+1].join('/'),
        e.upgrade, revives, rng, result].join('|'));
    }
    // 基準只用於比對。每次另存本次生成的完整戰報，瀏覽器可直接匯入。
    mkdirSync('reports/m0',{recursive:true});
    writeFileSync(`reports/m0/${outcome}.json`,text);
    await expect(trace.join('\n')+'\n').toMatchFileSnapshot(`./traces/${outcome}.txt`);
    const altered = JSON.parse(text);
    expect(altered.timeEvents).toHaveLength(won ? 34 : 39);
    expect(altered.timeEvents[9]).toEqual({seq:9,actor:'dragon',from:19,to:20,cause:'換階'});
    altered.timeEvents[9].to = 21;
    expect(() => importReplay(JSON.stringify(altered))).toThrow('第 9 步 timeEvents[9].to，預期 21，實際 20');
    altered.events[3].board.rng = -1;
    altered.final.outcome = 'ongoing';
    expect(() => importReplay(JSON.stringify(altered))).toThrow('第 4 步 events[3].board.rng，預期 -1，實際 2282599509');
    console.log(`${outcome} · ${routes[outcome].length} 筆指令，${rows.length} 步，差異 0。戰報見 reports/m0/${outcome}.json`);
  });
}
