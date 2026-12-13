// 獨立文件驗算。未來正式 battle core 必須自行計算，再對照這些期望值。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './payment.js';

const { moves, preview, example } = globalThis.paymentExample;
const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const fixture = read('openings.json');
const original = read('legacy/openings.json');
const verbose = process.argv.includes('--trace');

function draw(held, count, limit = 7) {
  const received = Math.min(count, Math.max(0, limit - held));
  return { received, overflow: count - received };
}

function replay(data, actions, expected = null) {
  const { player, boss, capacity, new_card } = data.initial;
  let pt = player.time, bt = boss.time, ph = player.hp, bh = boss.hp;
  let enemy = boss.hand_size, sequence = 0, attacks = 0, shield = 0;
  const hand = [...player.hand];
  const steps = [];
  for (const action of actions) {
    const step = steps.length + 1;
    const reason = '第 ' + step + ' 步 ' + action;
    assert.ok(ph && bh, reason + ' 已結束');
    let count, overflow = 0;
    if (pt > bt) {
      const hit = data.boss_rotation[attacks % data.boss_rotation.length];
      assert.equal(action, '王' + (++attacks), reason);
      assert.ok(enemy >= hit.pay, reason + ' 測例王無法支付');
      enemy -= hit.pay;
      bt += hit.cost_time;
      count = hit.draw_to_player;
      const hitDraw = draw(hand.length, count, capacity);
      overflow = hitDraw.overflow;
      hand.push(...Array(hitDraw.received).fill(new_card));
      ph = Math.max(0, ph - Math.max(0, overflow - shield));
      shield = 0;
    } else if (action === '凝氣') {
      count = 5;
      assert.equal(draw(hand.length, count, capacity).overflow, 0, reason);
      hand.push(...Array(count).fill(new_card));
      pt += 3;
    } else {
      const [stage, ...cost] = action;
      assert.equal(stage, '輕中重'[sequence], reason);
      assert.equal(cost.length, moves[sequence].cost, reason);
      for (const c of cost) {
        const at = hand.indexOf(c);
        assert.notEqual(at, -1, reason + ' 缺牌');
        hand.splice(at, 1);
      }
      const effect = preview(sequence, cost);
      const own = draw(hand.length, effect.self, capacity);
      hand.push(...Array(own.received).fill(new_card));
      ph = Math.max(0, ph - own.overflow);
      count = 0;
      if (ph > 0) {
        count = effect.attack;
        const toBoss = draw(enemy, count, capacity);
        overflow = toBoss.overflow;
        enemy += toBoss.received;
        bh = Math.max(0, bh - overflow);
        shield += effect.shield;
        pt += effect.time;
        sequence = (sequence + 1) % 3;
      }
    }
    const row = [action, pt, bt, hand.length, enemy, ph, bh, count, overflow];
    if (expected) assert.deepEqual(row, expected[step - 1], reason);
    steps.push(row);
    if (verbose) console.log(step, ...row, '盾', shield);
  }
  return { steps, ph, bh, shield, result: !ph ? 'defeat' : !bh ? 'victory' : 'ongoing' };
}

assert.equal(fixture.cases.length, 2);
let total = 0;
for (const [i, test] of fixture.cases.entries()) {
  const before = original.cases[i].steps;
  assert.equal(test.steps.length, before.length);
  for (const [k, row] of test.steps.entries()) {
    assert.deepEqual(row, [before[k][0].replaceAll('冰', '電'), ...before[k].slice(1)]);
  }
  const end = replay(fixture, test.steps.map(row => row[0]), test.steps);
  assert.equal(end.result, test.result);
  assert.equal(end.result, original.cases[i].result);
  console.log(test.id, end.result, 'player=' + end.ph, 'boss=' + end.bh);
  total += end.steps.length;
}
assert.equal(total, 19);
console.log('PASS 2 cases / 19 steps');

// 換成新冰牌時，使用者仍沿相同付款策略，冰只提供 1 點護甲。
for (const [first, second, hp] of [['火','冰',2],['冰','火',3]]) {
  const end = replay(original, ['輕'+first,'凝氣',
    ...(first === '冰' ? ['中'+second+'物','王1'] : ['王1','中'+second+'物']),
    '重物物物','王2','輕物','中物物','王3','重物物物']);
  assert.deepEqual([end.ph,end.bh,end.shield], [hp,0,0]);
}
assert.deepEqual(draw(8,3), {received:0, overflow:3});
assert.deepEqual(draw(8,3,9), {received:1, overflow:2});
assert.deepEqual([2,3].map(n=>draw(n,5).overflow),[0,1]);
const lethal = structuredClone(fixture);
Object.assign(lethal.initial.player,{hp:1,hand:['暗',...Array(7).fill('物')]});
Object.assign(lethal.initial.boss,{hp:1,hand_size:7});
assert.deepEqual(replay(lethal,['輕暗']).steps[0], ['輕暗',0,5,7,7,0,1,0,0]);

const wing = structuredClone(fixture);
wing.initial.player.hand = ['物','物'];
wing.initial.boss.hp = 60;
wing.boss_rotation = [{pay:2,draw_to_player:5,cost_time:7}];
const start = replay(wing, ['輕物','凝氣','中物物','王1']);
assert.deepEqual(start.steps[1], ['凝氣',5,5,6,5,6,60,5,0]);
assert.deepEqual(start.steps[3], ['王1',8,12,7,5,4,57,5,2]);
console.log('PASS 護甲、超額、凝氣、自抽先死、同格與 60 血翼掃開局');

const demo = example(2, ['冰','火','火','暗']);
const numbers = () => {
  const {attack, shield, time, self} = demo.state();
  return [attack, shield, time, self];
};
assert.deepEqual(numbers(), [5,0,5,0]);
assert.ok(!demo.confirm());
assert.ok(demo.select(0) && demo.select(1));
assert.ok(!demo.select(1));
assert.deepEqual(numbers(), [7,1,6,0]);
assert.ok(demo.select(2));
assert.deepEqual(numbers(), [9,1,7,0]);
assert.ok(demo.state().ready && !demo.state().submitted);
assert.ok(demo.withdraw(1) && !demo.state().ready);
assert.deepEqual(demo.state().slots, [0,null,2]);
assert.ok(demo.select(3));
assert.deepEqual(numbers(), [9,1,6,1]);
assert.ok(demo.confirm() && !demo.confirm() && !demo.withdraw(0));
for (const stage of [0,1,2]) {
  const manual = example(stage,['火','冰','電']);
  const auto = example(stage,['火','冰','電']);
  for (let i=0;i<=stage;i++) {
    manual.select(i); auto.select(i,true);
    assert.equal(auto.state().submitted, i===stage);
    assert.ok(!manual.state().submitted);
  }
  assert.ok(manual.confirm());
  assert.deepEqual(manual.state(), auto.state());
  assert.ok(!auto.confirm());
}
console.log('PASS Q118 圖示數值、獨立卡號、滿格退牌、手動與自動各一次');
