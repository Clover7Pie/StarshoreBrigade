import { expect, test } from 'vitest';
import { virtualClock } from '../../scripts/hunt-simulation/host.mjs';
import { simulationRandom } from '../../scripts/hunt-simulation/random.mjs';
import { summarize } from '../../scripts/hunt-simulation/runner.mjs';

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
