import { describe, expect, it } from 'vitest';
import { bossIds, type BossId } from '../../src/hunt/roster';
import { roadOrder } from '../../src/game/campaign/road';
import { campaignVersion, restoreCampaign } from '../../src/game/campaign/save';
import { routes, spots } from '../../src/game/screens/map/chart';
import { affinity, firstPick, lights, lockText, loot, records, relapse, stateOf } from '../../src/game/screens/map/data';

const campaign = (value: object = {}) => restoreCampaign({ version: campaignVersion, team: 2, maxTeam: 4, ...value });
const won = (ids: readonly BossId[]) => Object.fromEntries(ids.map(id => [id, { seen: true, wins: 1 }]));
const shown = (value: object) => lights(campaign(value)).show;

describe('世界地圖', () => {
  it('每隻首領都有位置，航線只連存在的地點', () => {
    expect(Object.keys(spots).sort()).toEqual([...bossIds].sort());
    for (const [from, to] of routes) expect(roadOrder.indexOf(from)).toBeLessThan(roadOrder.indexOf(to));
    expect(new Set(routes.map(([, to]) => to)).size).toBe(bossIds.length - 1);
  });

  it('未解鎖寫條件，第二章三隻同時開放', () => {
    const start = campaign();
    expect(stateOf(start, 'crab')).toBe('open');
    expect(stateOf(start, 'stone')).toBe('locked');
    expect(lockText(start, 'stone')).toBe('打贏巨蟹後開放');
    expect(lockText(start, 'thunder')).toBe('打贏炎蜥、九尾狐、帝蠍後開放');
    const second = campaign(won(['crab', 'stone', 'forest']));
    expect(['lava', 'frost', 'sand'].map(id => stateOf(second, id as BossId))).toEqual(['open', 'open', 'open']);
    expect(stateOf(second, 'crab')).toBe('beaten');
  });

  it('打過最後一戰後全部開放，並說是殘留能量', () => {
    const save = campaign(won(['eclipse']));
    for (const id of bossIds) expect(stateOf(save, id), id).not.toBe('locked');
    expect(relapse(save, 'eclipse')).toBe(true);
    expect(relapse(save, 'stone')).toBe(false);
  });

  it('結局還等著演的時候，地圖不先說殘留能量復發；看完才說', () => {
    const waiting = campaign({ ...won(['crab', 'eclipse']), pending: ['after:eclipse', 'ending'] });
    expect(waiting.pending).toContain('ending');
    for (const id of bossIds) expect(relapse(waiting, id), id).toBe(false);
    const told = { ...waiting, pending: [] };
    expect(relapse(told, 'crab')).toBe(true); expect(relapse(told, 'eclipse')).toBe(true); expect(relapse(told, 'stone')).toBe(false);
  });

  it('舊存檔出發過的首領保持開放', () => {
    expect(stateOf(campaign({ dragon: { seen: true } }), 'dragon')).toBe('open');
  });

  it('新開放的首領亮一次', () => {
    expect(shown({})).toEqual(['crab']);
    expect(shown({ ...won(['crab']), hints: ['map:lit:crab'] })).toEqual(['stone']);
    const second = campaign({ ...won(['crab', 'stone', 'forest']), hints: ['map:lit:crab'] });
    const { show, marks } = lights(second);
    expect(show).toEqual(['lava', 'frost', 'sand']);
    expect(lights({ ...second, hints: [...second.hints, ...marks] })).toEqual({ show: [], marks: [] });
  });

  it('舊進度不會一次播一大串', () => {
    // 全部通關的人只把沒打過的記下來
    expect(shown(won(['eclipse']))).toEqual([]);
    expect(lights(campaign(won(['eclipse']))).marks).toHaveLength(10);
    // 出發過、打贏過的都不算新
    expect(shown({ ...won(['crab']), stone: { seen: true } })).toEqual([]);
  });

  it('一開始看剛才那隻，否則看下一站，都打贏了看上次出發的', () => {
    expect(firstPick(campaign(won(['crab'])), null)).toBe('stone');
    expect(firstPick(campaign(won(['crab'])), 'crab')).toBe('crab');
    expect(firstPick(campaign({ ...won(bossIds), target: 'silk' }), null)).toBe('silk');
  });

  it('弱點抗性、戰利品和紀錄照原本的規則', () => {
    expect(affinity('crab')).toEqual({ weak: { element: 2, name: '雷', percent: 25 }, resist: { element: 0, name: '火', percent: 25 } });
    const save = campaign({ crab: { seen: true, wins: 3, ore: 3, core: 1, best: 12, fastest: 5, flawless: 2 } });
    expect(records(save, 'crab').map(({ value, unit }) => value + unit)).toEqual(['3次', '12連', '5波', '2次']);
    expect(records(save, 'stone').map(({ value }) => value)).toEqual(['—', '—', '—', '—']);
    // 舊存檔打贏過、但沒記過無傷
    expect(records(campaign({ crab: { seen: true, wins: 3, flawless: null } }), 'crab').at(-1)).toMatchObject({ value: '—', unit: '' });
    expect(loot(save, 'crab')).toMatchObject({ ore: { name: '潮甲', have: 3 }, blade: '赤潮劍', ready: true, forged: false, learned: true });
  });
});
