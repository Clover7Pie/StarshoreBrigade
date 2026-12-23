import { beforeAll, describe, expect, test } from 'vitest';
import { buildSimulation, createSimulator } from '../../scripts/hunt-simulation/runner.mjs';

// 這組測試守住連線共鬥依賴的兩個事實：固定設定可以逐位元重現，以及演出快慢不影響結果。
// 舊版戰鬥頁用假畫面節點、虛擬時鐘和固定亂數執行，新戰鬥核心直接執行。
const sims = {};
beforeAll(async () => {
  for (const engine of ['battle', 'core']) sims[engine] = await createSimulator(await buildSimulation(engine));
});

const outcome = result => JSON.stringify([result.status, result.wave, result.trace, result.final]);
// 模擬在全域掛 unhandledRejection 處理器，各場必須依序執行，不能交錯。
const runEach = async (input, list) => {
  const results = [];
  for (const effects of list) results.push(await sims.core.run({ ...input, effects }, { trace: false }));
  return results;
};
const settled = (result, wave) => result.waves.find(item => item.event === 'settled' && item.wave === wave);

describe.each([['舊版戰鬥頁', 'battle'], ['新戰鬥核心', 'core']])('%s 的無畫面入口', (_, engine) => {
  test.each([
    ['crab', 2], ['dragon', 3], ['thunder', 4],
  ])('%s %i 人以同一設定重跑，出招順序與最終狀態逐位元相同', async (boss, crew) => {
    const input = { boss, crew, seed: 7, effects: 'full' };
    expect(outcome(await sims[engine].run(input))).toBe(outcome(await sims[engine].run(input)));
  });

  test('依指令序列從波初狀態重打第一波，該席的牌陣與威力與原局相同', async () => {
    const input = { boss: 'crab', crew: 2, seed: 5, effects: 'full' };
    const original = await sims[engine].run(input);
    // 追擊在手動指令裡叫「收招」，其餘指令名稱相同。
    const actions = original.trace.filter(item => item.wave === 1 && item.seat === 0).map(item => ({
      wave: 1, seat: 0, kind: item.kind === 'follow' ? 'finish' : item.kind, indices: item.indices,
    }));
    expect(actions.length).toBeGreaterThan(0);
    const team = [{ control: 'manual' }, { control: 'cpu' }];
    const replay = await sims[engine].run({ ...input, team, actions });
    const [before, after] = [settled(original, 1), settled(replay, 1)];
    expect(after.rows[0]).toEqual(before.rows[0]);
    expect(replay.trace.filter(item => item.wave === 1 && item.seat === 0).map(item => item.indices))
      .toEqual(actions.map(item => item.indices));
  });
});

describe('動畫時間與結果', () => {
  const profiles = ['simple', 'fast', 'full'];
  // 舊版的電腦席位等動畫播完才想下一步，90 局裡有 26 局因演出設定不同而勝負或波數不同。
  // 新核心用自己的規則時間，三種設定只差在每次推進多少：full 逐件、fast 每格 33 毫秒、simple 每次 250 毫秒。
  test('同樣的設定在不同演出時間下，勝負與波數相同', async () => {
    const runs = [];
    for (const boss of ['crab', 'dragon'])
      for (const [crew, seed] of [[2, 1], [2, 3], [3, 1], [4, 1]])
        runs.push(await runEach({ boss, crew, seed }, profiles));
    for (const group of runs) {
      expect(new Set(group.map(run => run.status + run.wave)).size).toBe(1);
    }
  });
});
