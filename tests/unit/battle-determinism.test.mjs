import { beforeAll, describe, expect, test } from 'vitest';
import { buildSimulation, createSimulator } from '../../scripts/hunt-simulation/runner.mjs';

// 共鬥模擬用假畫面節點、虛擬時鐘和固定亂數，在 Node 裡執行正式的戰鬥程式。
// 這組測試守住連線共鬥依賴的兩個事實：固定設定可以逐位元重現，
// 以及「結果只取決於指令順序」目前還做不到（動畫時間仍會改變結果）。
let sim;
beforeAll(async () => { sim = await createSimulator(await buildSimulation()); });

const outcome = result => JSON.stringify([result.status, result.wave, result.trace, result.final]);
// 模擬在全域掛 unhandledRejection 處理器，各場必須依序執行，不能交錯。
const runEach = async (input, list) => {
  const results = [];
  for (const effects of list) results.push(await sim.run({ ...input, effects }, { trace: false }));
  return results;
};
const settled = (result, wave) => result.waves.find(item => item.event === 'settled' && item.wave === wave);

describe('無畫面的戰鬥入口', () => {
  test.each([
    ['crab', 2], ['dragon', 3], ['thunder', 4],
  ])('%s %i 人以同一設定重跑，出招順序與最終狀態逐位元相同', async (boss, crew) => {
    const input = { boss, crew, seed: 7, effects: 'full' };
    expect(outcome(await sim.run(input))).toBe(outcome(await sim.run(input)));
  });

  test('依指令序列從波初狀態重打第一波，該席的牌陣與威力與原局相同', async () => {
    const input = { boss: 'crab', crew: 2, seed: 5, effects: 'full' };
    const original = await sim.run(input);
    // 追擊在手動指令裡叫「收招」，其餘指令名稱相同。
    const actions = original.trace.filter(item => item.wave === 1 && item.seat === 0).map(item => ({
      wave: 1, seat: 0, kind: item.kind === 'follow' ? 'finish' : item.kind, indices: item.indices,
    }));
    expect(actions.length).toBeGreaterThan(0);
    const team = [{ control: 'manual' }, { control: 'cpu' }];
    const replay = await sim.run({ ...input, team, actions });
    const [before, after] = [settled(original, 1), settled(replay, 1)];
    expect(after.rows[0]).toEqual(before.rows[0]);
    expect(replay.trace.filter(item => item.wave === 1 && item.seat === 0).map(item => item.indices))
      .toEqual(actions.map(item => item.indices));
  });
});

describe('動畫時間與結果', () => {
  const profiles = ['simple', 'fast', 'full'];
  // 已知缺口：整局結果會隨演出設定（動畫長短）而不同。主因是電腦席位的思考時間受動畫影響，
  // 其次是命運蛛網這類跨排牽動的結算取決於當下哪一席正在出招。
  // 證據：十首領 × 2 到 4 人 × 3 個種子共 90 局，26 局勝負或波數不同。
  // 若固定指令與注入時間、只改動畫快慢，90 組中 87 組結果一致，3 組不同且全是命運蛛網。
  // 缺口補上後這個測試會開始通過，屆時把 test.fails 改成 test。
  test.fails('同樣的設定在不同演出時間下，勝負與波數相同', async () => {
    const runs = [];
    for (const boss of ['crab', 'dragon'])
      for (const [crew, seed] of [[2, 1], [2, 3], [3, 1], [4, 1]])
        runs.push(await runEach({ boss, crew, seed }, profiles));
    for (const group of runs) {
      expect(new Set(group.map(run => run.status + run.wave)).size).toBe(1);
    }
  });

  // 缺口修好後這個測試會失敗，提醒把上面的 test.fails 改成 test，並刪除這一則。
  test('缺口仍在：一批種子裡找得到只因演出時間不同而結果不同的局', async () => {
    let differing = 0;
    for (const crew of [2, 3, 4]) for (let seed = 1; seed <= 6; seed++) {
      const group = await runEach({ boss: 'crab', crew, seed }, profiles);
      if (new Set(group.map(run => run.status + run.wave)).size > 1) differing++;
    }
    expect(differing).toBeGreaterThan(0);
  });
});
