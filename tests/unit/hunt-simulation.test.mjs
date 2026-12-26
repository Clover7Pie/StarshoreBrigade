import { beforeAll, describe, expect, test } from 'vitest';
import { virtualClock } from '../../scripts/hunt-simulation/host.mjs';
import { simulationRandom } from '../../scripts/hunt-simulation/random.mjs';
import { buildSimulation, createSimulator, summarize } from '../../scripts/hunt-simulation/runner.mjs';

test('虛擬時鐘重現先排後跑、可取消、同時到期按排入順序', () => {
  const clock = virtualClock(), order = [];
  const run = name => () => order.push([name, clock.time]);
  clock.setTimeout(run('延後'), 4);
  const cancelled = clock.setTimeout(run('取消'), 2);
  clock.setTimeout(run('同時一'), 1);
  clock.setTimeout(run('同時二'), 1);
  clock.clearTimeout(cancelled);
  while (clock.step()) {}
  expect(order).toEqual([['同時一', 1], ['同時二', 1], ['延後', 4]]);
});

test('固定種子重現牌與技能，發牌序列不取決於技能抽選次數', () => {
  const a = simulationRandom(11), b = simulationRandom(11), c = simulationRandom(12);
  expect(a.random()).toBe(b.random());
  a.random();
  const cards = rng => Array.from(rng.getRandomValues(new Uint8Array(10)));
  expect(cards(a)).toEqual(cards(b));
  expect(cards(b)).not.toEqual(cards(c));
});

test('依首領與人數分組，中位波數只用勝場，零勝、敗北、卡住與波限各自記錄', () => {
  const game = (boss, crew, status, wave, errors = 0) => ({
    options: { boss, team: Array(crew).fill({}) }, status, wave, reward: { errors },
  });
  const groups = summarize([
    game('crab', 2, 'win', 3), game('crab', 2, 'win', 4), game('crab', 2, 'loss', 2),
    game('crab', 3, 'stuck', 1), game('crab', 3, 'limit', 24), game('dragon', 4, 'win', 6, 1),
  ]);
  expect(groups).toMatchObject([
    { boss: 'crab', crew: 2, winRate: 2 / 3, medianWinningWave: 3.5, zeroWins: false },
    { boss: 'crab', crew: 3, winRate: 0, medianWinningWave: null, zeroWins: true, stuck: 1, limits: 1 },
    { boss: 'dragon', crew: 4, winRate: 1, medianWinningWave: 6, zeroWins: false, rewardErrors: 1 },
  ]);
});

describe('手動指令', () => {
  let sim;
  beforeAll(async () => { sim = await createSimulator(await buildSimulation('core')); });
  const commands = list => list.map(([seat, kind, ...indices]) => ({ wave: 1, seat, kind, indices }));
  const manual = (...heroes) => heroes.map(hero => ({ hero, control: 'manual' }));
  const kinds = (result, seat) => result.trace.filter(item => item.seat === seat).map(item => item.kind);
  const settled = result => result.waves.find(item => item.event === 'settled');

  test('領隊和隊友可以分別指定電腦作戰風格', async () => {
    const run = await sim.run({ boss: 'crab', seed: 11, team: [{ style: 'guard' }, { style: 'assault' }] });
    expect(run.waves[0].rows.map(row => row.cpuStyle)).toEqual(['guard', 'assault']);
    expect(run.trace.some(action => action.seat === 0 && action.kind === 'pair')).toBe(true);
    expect(run.status).toMatch(/^(win|loss)$/);
  });

  test('援護斬由守住的隊友幫忙消牌，全隊只有一次', async () => {
    const input = { boss: 'crab', seed: 1, team: manual('chidori', 'homura'), effects: 'full', waveLimit: 1 };
    const opening = [[0, 'pair', 0, 7], [0, 'pair', 1, 5], [1, 'pair', 0, 7], [1, 'pair', 4, 8]];
    const alone = await sim.run({ ...input, actions: commands([...opening, [1, 'finish']]) });
    const helped = await sim.run({ ...input, actions: commands([...opening, [1, 'aid', 4]]) });
    expect(helped.trace.filter(item => item.kind === 'aid')).toMatchObject([{ wave: 1, seat: 1, indices: [4] }]);
    expect(settled(alone).aid).toBe(true);
    expect(settled(helped).aid).toBe(false);
    expect(settled(helped).rows[1].cards.length).toBeLessThan(settled(alone).rows[1].cards.length);
    expect(settled(helped).rows[0]).toEqual(settled(alone).rows[0]);
  });

  test('繼續配對保留第二對，不會自動追擊', async () => {
    const input = { boss: 'crab', seed: 1, team: manual('chidori', 'homura', 'yozuki'), effects: 'full',
      autoFollow: false, waveLimit: 1 };
    const opening = [[0, 'pair', 9, 10], [0, 'pair', 0, 5], [1, 'pair', 3, 7]];
    const last = [[2, 'pair', 7, 16], [2, 'pair', 2, 9], [2, 'aid', 0]];
    const kept = await sim.run({ ...input, actions: commands([...opening, [1, 'continue'], [1, 'pair', 1, 3], ...last]) });
    const followed = await sim.run({ ...input, actions: commands([...opening, [1, 'finish'], ...last]) });
    expect(kinds(kept, 1).slice(0, 3)).toEqual(['pair', 'continue', 'pair']);
    expect(kinds(kept, 1)).not.toContain('follow');
    expect(kinds(followed, 1)).toEqual(['pair', 'follow']);
    expect(settled(kept).rows[1].pairs).toBe(0);
  });

  test('不能援護或繼續配對時不成立，戰況不變', async () => {
    const input = { boss: 'crab', seed: 1, team: manual('chidori'), effects: 'full', waveLimit: 1 };
    const untouched = await sim.run(input);
    for (const action of [[0, 'aid', 0], [0, 'continue']]) {
      const result = await sim.run({ ...input, actions: commands([action]) });
      expect(result.status).toBe('stuck');
      expect(result.trace).toEqual([]);
      expect(result.final).toEqual(untouched.final);
    }
  });

  test('戰鬥中把電腦席位換成手動，再交還電腦', async () => {
    const team = [{ control: 'manual' }, { control: 'cpu' }];
    const input = { boss: 'crab', seed: 1, team, effects: 'full', waveLimit: 1 };
    const opening = [[1, 'takeover'], [0, 'pair', 0, 7], [0, 'pair', 1, 5], [1, 'pair', 0, 7]];
    const played = await sim.run({ ...input, actions: commands([...opening, [1, 'pair', 4, 8], [1, 'aid', 4]]) });
    expect(kinds(played, 1)).toEqual(['takeover', 'pair', 'pair', 'aid', 'finish']);
    expect(settled(played).manualSeats).toEqual([0, 1]);
    const returned = await sim.run({ ...input, actions: commands([...opening, [1, 'delegate']]) });
    expect(kinds(returned, 1).slice(0, 3)).toEqual(['takeover', 'pair', 'delegate']);
    expect(kinds(returned, 1).length).toBeGreaterThan(3);
    expect(settled(returned).manualSeats).toEqual([0]);
  });

  test('換手後才檢查席位由誰操作，1P 不能換手', () => {
    const options = list => () => sim.optionsFor({ boss: 'crab', seed: 1, team: [{ control: 'manual' }, {}], actions: commands(list) });
    expect(options([[1, 'finish']])).toThrow('手動指令須指定手動席位');
    expect(options([[1, 'takeover'], [1, 'finish']])).not.toThrow();
    expect(options([[1, 'takeover'], [1, 'delegate'], [1, 'finish']])).toThrow('手動指令須指定手動席位');
    expect(options([[0, 'delegate']])).toThrow('1P 不能換手');
  });

  test('試錯的指令只試一次，記錄拒絕或接受，不影響後面的操作', async () => {
    const input = { boss: 'crab', seed: 1, team: manual('chidori', 'homura'), effects: 'full', waveLimit: 1 };
    const opening = commands([[0, 'pair', 0, 7], [0, 'pair', 1, 5], [1, 'pair', 0, 7], [1, 'pair', 4, 8], [1, 'finish']]);
    const tries = commands([[0, 'finish'], [0, 'continue'], [0, 'settle'], [0, 'aid', 0], [0, 'pair', 0, 0], [1, 'ward']])
      .map(action => ({ ...action, probe: true, when: 'idle' }));
    const plain = await sim.run({ ...input, actions: opening });
    const tried = await sim.run({ ...input, actions: [...tries, ...opening] }, { events: true });
    const probes = tried.events.filter(event => event.type === 'probe');
    expect(probes.map(event => event.accepted)).toEqual(Array(6).fill(false));
    for (const { before, after } of probes) expect(after).toEqual(before);
    expect(tried.trace).toEqual(plain.trace);
    expect(tried.final).toEqual(plain.final);
    const allowed = await sim.run({ ...input, actions: [{ ...opening[0], probe: true, when: 'idle' }, ...opening.slice(1)] }, { events: true });
    expect(allowed.events.find(event => event.type === 'probe').accepted).toBe(true);
    expect(allowed.trace).toEqual(plain.trace);
  });

  test('援護斬需指定一張牌，繼續配對不指定', () => {
    const options = action => () => sim.optionsFor({ boss: 'crab', seed: 1, team: manual('chidori'), actions: commands([action]) });
    expect(options([0, 'aid'])).toThrow('援護斬需指定一張牌');
    expect(options([0, 'aid', 1, 2])).toThrow('援護斬需指定一張牌');
    expect(options([0, 'continue', 1])).toThrow('不指定牌位');
    expect(options([0, 'aid', 1])).not.toThrow();
  });
});
