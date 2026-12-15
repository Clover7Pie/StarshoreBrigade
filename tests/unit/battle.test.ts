import { expect, test } from 'vitest';
import { balance } from '../../src/data/balance';
import { createBattle, type BattleCommand } from '../../src/session/local';

const start = () => createBattle({ battleId: 'trial', seed: 8, ailments: false, draws: Array(30).fill('物') });
type Session = ReturnType<typeof start>;
function command(game: Session, action: BattleCommand['action'], ...positions: number[]): BattleCommand {
  const { battleId, term, player, version } = game.read();
  return {
    battleId, term, playerId: player.id, seat: player.seat, version,
    id: 'turn-' + version, action, cards: positions.map(i => player.hand[i].id),
  };
}

test('物理迅斬只在確認後更新戰況，事件能追溯到付款指令', () => {
  const game = start();
  const state = game.read();
  expect(state.player).toMatchObject({ hp: 6, time: 0, shield: 0, capacity: 7 });
  expect(state.dragon).toMatchObject({ hp: 60, time: 5, intent: 0, capacity: 7 });
  expect(state.player.hand).toHaveLength(2);
  expect(state.dragon.hand).toHaveLength(2);
  const cmd = command(game, 'cast', 0);
  expect(game.preview(cmd.cards)).toEqual({
    name: '迅斬', cost: 1, ready: true, attack: 3, time: 2, shield: 0, self: 0,
  });
  expect(game.read()).toEqual(state);
  expect(game.events()).toEqual([]);
  expect(game.submit(cmd).ok).toBe(true);
  const after = game.read();
  expect(after.player).toMatchObject({ hp: 6, time: 2, hand: [state.player.hand[1]], combo: 1 });
  expect(after.dragon).toMatchObject({ hp: 60, time: 5 });
  expect(after.dragon.hand).toHaveLength(5);
  expect(game.preview([]).name).toBe('迴旋斬');
  expect(game.events()).toMatchObject([{
    battleId: 'trial', commandId: 'turn-0', seq: 1, actor: 'player',
    name: '迅斬', paid: [state.player.hand[0]], from: 0, to: 2,
    draw: { target: 'dragon', requested: 3, received: 3, overflow: 0, damage: 0 },
    next: 'player',
  }]);
  expect(start().read()).toEqual(state);
});

test('物理開局同格迴旋斬後只結算一次翼掃，時間、血量與手牌吻合', () => {
  const game = start();
  game.submit(command(game, 'cast', 0));
  expect(game.submit(command(game, 'charge')).ok).toBe(true);
  expect(game.read().player).toMatchObject({ time: 5, combo: 1 });
  expect(game.read().player.hand).toHaveLength(6);
  const middle = command(game, 'cast', 0, 1);
  game.submit(middle);
  expect(game.events().map(e => [e.seq, e.name, e.to, e.next])).toEqual([
    [1,'迅斬',2,'player'], [2,'凝氣',5,'player'], [3,'迴旋斬',8,'dragon'], [4,'翼掃',12,'player'],
  ]);
  const [swing, wing] = game.events(2);
  expect(swing.draw).toMatchObject({ requested: 5, received: 2, overflow: 3, damage: 3 });
  expect(wing.draw).toMatchObject({ requested: 5, received: 3, overflow: 2, damage: 2 });
  expect(wing.paid).toHaveLength(2);
  expect(wing.commandId).toBe(middle.id);
  const { player, dragon } = game.read();
  expect(player).toMatchObject({ time: 8, hp: 4, combo: 2 });
  expect(dragon).toMatchObject({ time: 12, hp: 57 });
  expect([player.hand.length, dragon.hand.length]).toEqual([7, 5]);
});

test('凝氣空位不足時不變動戰況，等待不碰手牌與連段', () => {
  const game = start();
  expect(game.submit(command(game, 'charge')).ok).toBe(true);
  expect(game.read().player.hand).toHaveLength(7);
  const three = createBattle({ battleId:'wait', seed:42, player: { hand:['火','暗','物'], combo: 2 } });
  const before = three.read();
  expect(three.submit(command(three,'charge')).ok).toBe(false);
  expect(three.read()).toEqual(before);
  expect(three.events()).toHaveLength(0);
  expect(three.submit(command(three,'wait')).ok).toBe(true);
  expect(three.events()[0]).toMatchObject({ name:'等待', from:0, to:6, paid:[], next:'dragon' });
  expect(three.events()[0].draw).toBeUndefined();
  expect(three.read().player.combo).toBe(2);
  expect(three.read().player.hand.slice(0,3)).toEqual(before.player.hand);
  const short = createBattle({ battleId:'short', seed:1, player: { combo:2 } });
  expect(short.submit(command(short,'wait')).ok).toBe(true);
});

function heavy() {
  return createBattle({
    battleId: 'heavy', seed: 2026, player: { time: 8, hand: ['冰','火','火','暗'], combo: 2 },
    dragon: { time: 15 },
  });
}

test('破浪斬預覽可換牌，確認後另給被動護甲並回到迅斬', () => {
  const game = heavy();
  const { player } = game.read();
  const [ice, fire, second, dark] = player.hand.map(c => c.id);
  expect(game.preview([])).toMatchObject({ attack: 5, shield: 0, time: 5 });
  expect(game.preview([ice,fire])).toMatchObject({ attack: 7, shield: 1, time: 6 });
  expect(game.preview([ice,dark,second])).toMatchObject({ attack: 9, shield: 1, time: 6, self: 1 });
  expect(game.preview([ice,fire,second])).toMatchObject({ attack: 9, shield: 1, time: 7 });
  expect(game.read().player).toEqual(player);
  const result = game.submit(command(game,'cast',0,1,2));
  expect(result.state.player).toMatchObject({ time: 15, shield: 2, combo: 0, hand: [player.hand[3]] });
  expect(result.state.dragon.hp).toBe(56);
  expect(result.state.dragon.hand).toHaveLength(7);
  expect(game.events()).toMatchObject([{
    paid: player.hand.slice(0,3), shield: 1, passive: 1, next: 'player',
    draw: { requested: 9, received: 5, overflow: 4, damage: 4 },
  }]);
  const alt = heavy();
  alt.submit(command(alt, 'cast', 0, 3, 2));
  expect(alt.events()[0]).toMatchObject({ self: { requested: 1, received: 1 } });
  expect(alt.read().player.hand).toHaveLength(2);
});

test('相同指令重送只回原結果，過期付款不能替換持有的牌', () => {
  const game = start();
  const cmd = command(game, 'cast', 0);
  const first = game.submit(cmd);
  game.submit(command(game, 'charge'));
  const after = game.read();
  expect(game.submit(cmd)).toEqual(first);
  expect(game.submit({ ...cmd, id: 'late' })).toMatchObject({
    ok: false, state: after, preview: { name: '迴旋斬', ready: false },
  });
  expect(game.events()).toHaveLength(2);
  expect(game.read()).toEqual(after);
});

test('拒絕重複卡、費用不足、他人手牌、錯誤身分、版本或沒有行動權的指令', () => {
  const game = heavy();
  const state = game.read();
  const good = command(game, 'cast', 0, 1, 2);
  for (const invalid of [
    { term: 2 }, { version: -1 }, { seat: 2 }, { playerId: 'other' }, { battleId: 'x' },
    { id: '' }, { cards: [1,2,2] }, { cards: [1,2] }, { cards: [1,2,state.dragon.hand[0].id] },
    { cards: [1,2,3,4] }, { action: 'wait' as const },
  ]) {
    expect(game.submit({ ...good, ...invalid }).ok).toBe(false);
    expect(game.read()).toEqual(state);
    expect(game.events()).toHaveLength(0);
  }
  const behind = createBattle({ battleId:'x', seed:1, player: { time: 6 } });
  expect(behind.submit(command(behind,'wait')).ok).toBe(false);
  expect(game.submit(good).ok).toBe(true);
  expect(game.submit({ ...good, cards: [1,2,4] }).ok).toBe(false);
});

test('五屬性等機率且可連續重複，凝氣與起手共用可重現牌序', () => {
  const edges = [
    [634785765, '火'], [2356543012, '火'], [2337691369, '冰'], [4078300259, '冰'],
    [4059448616, '電'], [1505090210, '電'], [1486238567, '暗'], [3226847457, '暗'],
    [3207995814, '物'], [653637408, '物'],
  ] as const;
  for (const [seed, element] of edges) {
    const a = createBattle({ battleId: 'random', seed });
    const b = createBattle({ battleId: 'random', seed });
    expect(a.read().player.hand[0].element).toBe(element);
    for (let i = 0; i < 4; i++) a.preview([1]);
    expect(a.submit(command(a, 'charge'))).toEqual(b.submit(command(b, 'charge')));
  }
  const repeated = createBattle({ battleId: 'repeat', seed: 0 });
  repeated.submit(command(repeated, 'charge'));
  const { player, dragon } = repeated.read();
  expect(player.hand.map(c => c.element)).toEqual(['冰','冰','冰','暗','冰','暗','電']);
  expect(dragon.hand.map(c => c.element)).toEqual(['物','暗']);
  expect(new Set([...player.hand,...dragon.hand].map(c => c.id)).size).toBe(9);
});

test('四階選招逐一命中各機率分界的兩側，起手固定翼掃', () => {
  // 每對種子令第一次亂數落在指定分界的前後兩個相鄰 32 位整數。
  const limits = {
    20: [2356543012, 2337691369], 45: [3430284836, 3411433193],
    60: [1505090210, 1486238567], 65: [857074787, 838223144],
    75: [3874862880, 3856011237], 90: [1930816611, 1911964968],
  };
  const boundaries = [
    [0, 60, 0, 1], [1, 20, 0, 1], [1, 75, 1, 2],
    [2, 45, 1, 2], [2, 90, 2, 3], [3, 20, 1, 2], [3, 65, 2, 3],
  ] as const;
  for (const [phase, limit, below, above] of boundaries) {
    limits[limit].forEach((seed, i) => {
      const game = createBattle({ battleId: 'weight', seed, ailments:false,
        draws: Array(12).fill('物'), dragon: { phase } });
      expect(game.read().dragon.intent).toBe(0);
      game.submit(command(game,'wait'));
      expect(game.read().dragon.intent).toBe(i ? above : below);
    });
  }
});

test.each([
  [0,'翼掃',2,5,7], [1,'月牙龍爪',3,7,8], [2,'星霜吐息',4,8,9], [3,'滿月咆哮',5,9,10],
] as const)('預告 %i %s，從左到右只付一次', (intent, name, cost, requested, time) => {
  const game = createBattle({ battleId: 'pay', seed: 8,
    dragon: { intent, hand: ['暗','電','冰','火','物'] } });
  const { hand } = game.read().dragon;
  game.submit(command(game,'wait'));
  expect(game.events()[1]).toMatchObject({ name, forecast: name, from: 5, to: 5+time,
    paid: hand.slice(0, cost), draw: { target: 'player', requested }, next: 'player' });
  expect(game.read().dragon.hand).toEqual(hand.slice(cost));
});

test('不足時只凝氣到上限，保留預告及護甲，下次真正攻擊才清甲', () => {
  const game = createBattle({ battleId: 'charge', seed: 8, draws: Array(20).fill('物'),
    player: { shield: 2 }, dragon: { intent: 3, hand: ['電','暗','火','冰'] } });
  const before = game.read();
  game.submit(command(game, 'wait'));
  expect(game.events()[1]).toMatchObject({ forecast: '滿月咆哮', name: '凝氣', from: 5, to: 8,
    paid: [], draw: { target: 'dragon', requested: 3, received: 3, overflow: 0, damage: 0 } });
  expect(game.read().player).toEqual({ ...before.player, time: 6 });
  expect(game.read().dragon.intent).toBe(3);
  expect(game.read().dragon.hand).toHaveLength(7);
  expect(game.read().rng).toBe(before.rng);
  game.submit(command(game,'wait'));
  expect(game.events()[3]).toMatchObject({ name: '滿月咆哮', from: 8, to: 18,
    draw: { requested: 9, received: 5, overflow: 4, blocked: 2, damage: 2 } });
  expect(game.read().player).toMatchObject({ shield: 0, hp: 4 });
});

test.each([
  [5, 2, 2, 0, 0, 0], [7, 3, 0, 3, 0, 3], [7, 3, 2, 3, 2, 1],
])('手牌 %i／7，王要求抽 %i，持盾 %i', (size, attack, shield, overflow, blocked, damage) => {
  const data = { ...balance, version: 'small-hit-' + attack,
    intent: balance.intent.map(move => ({ ...move, attack })) };
  const game = createBattle({ battleId: 'shield', seed: 8,
    player: { shield, hand: Array(size).fill('電') } }, data);
  game.submit(command(game,'wait'));
  expect(game.events()[1].draw).toEqual({
    target: 'player', requested: attack, received: 7-size, overflow, blocked, damage,
  });
  expect(game.read().player).toMatchObject({ hp: 6-damage, shield: 0 });
  expect(game.read().dataVersion).toBe(data.version);
});

test('白龍仍較早時連動，兩次各自付款、重判行動權', () => {
  const game = createBattle({ battleId: 'chain', seed: 8, draws: Array(30).fill('物'),
    player: { time: 5, combo: 2, hand: ['火','火','火'] } });
  game.submit(command(game,'cast',0,1,2));
  expect(game.events().map(e => [e.name,e.to,e.next])).toEqual([
    ['破浪斬',13,'dragon'], ['翼掃',12,'dragon'], ['翼掃',19,'player'],
  ]);
  expect(game.read().dragon.hand).toHaveLength(3);
});

test('電牌減攻減時，最低零攻一格，零攻仍能接續連段', () => {
  const options = { battleId: 'electric', seed: 8, player: { hand: ['電' as const] } };
  const game = createBattle(options);
  expect(game.preview([1])).toMatchObject({ attack: 1, time: 1, ready: true });
  const data = { ...balance, version: 'zero', combo: balance.combo.map(m => ({ ...m, attack: 0, time: 1 })) };
  const low = createBattle(options, data);
  expect(low.preview([1])).toMatchObject({ attack: 0, time: 1, ready: true });
  const before = low.read();
  low.submit(command(low, 'cast', 0));
  expect(low.read().player).toMatchObject({ time: 1, combo: 1 });
  expect(low.read().dragon).toEqual(before.dragon);
  expect(low.read().rng).toBe(before.rng);
});

test('輪到白龍前收到足夠手牌照原預告攻擊，無溢出也用掉全部護甲', () => {
  const game = createBattle({ battleId: 'ready', seed: 8, player: { time: 5, shield: 2, hand: ['冰'] },
    dragon: { hand: [] } });
  game.submit(command(game, 'cast', 0));
  expect(game.events()[1]).toMatchObject({ name:'翼掃', shieldUsed:3,
    draw: { requested:5, received:5, overflow:0, blocked:0, damage:0 } });
  expect(game.read().player).toMatchObject({ hp:6, shield:0 });
});
