import { describe, expect, it } from 'vitest';
import { newCampaign, restoreCampaign, type CampaignSave } from '../../src/game/campaign/save';
import { openCampaign } from '../../src/game/campaign/store';
import { pity, pools, rarities } from '../../src/game/gacha/data';
import { averageRates, backpay, countersOf, itemKey, itemsOf, poolOf, pull, type Random, roll, seeded } from '../../src/game/gacha/rules';
import { drawnKey, readDrawn, summonNow } from '../../src/game/gacha/summon';
import { assets } from '../../src/game/shell/catalog';
import { bossIds } from '../../src/hunt/roster';

const harbor = poolOf('harbor'), night = poolOf('night');
/** 永遠抽不中高星（roll 第一個數很大）。 */
const unlucky: Random = () => .999999;
const fresh = () => newCampaign();
const memory = () => {
  const data = new Map<string, string>();
  return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
};

describe('卡池資料', () => {
  it('機率加起來是 1，每個卡池三種星等都有東西，造型和立繪都有登記', () => {
    expect(rarities[3].rate + rarities[4].rate + rarities[5].rate).toBeCloseTo(1, 12);
    expect(new Set(pools.map(pool => pool.id)).size).toBe(pools.length);
    for (const pool of pools) {
      // 代號裡的冒號留給 4 星保底計數。
      expect(pool.id).toMatch(/^[a-z0-9-]+$/);
      for (const rarity of [3, 4, 5] as const) expect(itemsOf(pool, rarity).length).toBeGreaterThan(0);
      for (const item of pool.items) {
        expect(assets.has('portraits/' + item.hero)).toBe(true);
        if (item.costume) expect(assets.has(`characters/${item.hero}-${item.costume}`)).toBe(true);
        expect(item.line).not.toBe('');
      }
    }
  });
});

describe('單抽、十抽與保底', () => {
  it('單抽一個、十抽十個，計數跟著走', () => {
    const one = pull(fresh(), harbor, 1, unlucky);
    expect(one.results).toHaveLength(1);
    expect(countersOf(one.save, harbor)).toEqual({ top: 1, high: 1 });
    expect(pull(fresh(), harbor, 10, seeded(1)).results).toHaveLength(10);
  });

  it('運氣再差，第 10 次出 4 星以上，第 60 次出 5 星', () => {
    const { results, save } = pull(fresh(), harbor, 180, unlucky);
    results.forEach(({ rarity }, i) => {
      const n = i + 1;
      expect(rarity, `第 ${n} 次`).toBe(n % pity.top === 0 ? 5 : n % pity.top % pity.high === 0 ? 4 : 3);
    });
    expect(countersOf(save, harbor)).toEqual({ top: 0, high: 0 });
  });

  it('任何種子連抽，最長間隔都不超過保底', () => {
    const random = seeded(2026);
    let counters = { top: 0, high: 0 }, top = 0, high = 0, worstTop = 0, worstHigh = 0;
    for (let i = 0; i < 200_000; i++) {
      const rolled = roll(harbor, counters, random);
      counters = rolled.counters;
      top++; high++;
      if (rolled.item.rarity === 5) { worstTop = Math.max(worstTop, top); top = 0; }
      if (rolled.item.rarity >= 4) { worstHigh = Math.max(worstHigh, high); high = 0; }
    }
    expect(worstTop).toBe(pity.top);
    expect(worstHigh).toBe(pity.high);
  });

  it('中途抽到 5 星就重新累積', () => {
    const lucky: Random = () => 0;
    const save = pull(pull(fresh(), harbor, 25, unlucky).save, harbor, 1, lucky).save;
    expect(countersOf(save, harbor)).toEqual({ top: 0, high: 0 });
  });

  it('保底跨次、跨存檔讀寫保留，兩個卡池分開算', () => {
    const first = pull(fresh(), harbor, 55, unlucky).save;
    const reopened = restoreCampaign(JSON.parse(JSON.stringify(first)));
    expect(countersOf(reopened, harbor)).toEqual({ top: 55, high: 5 });
    expect(countersOf(reopened, night)).toEqual({ top: 0, high: 0 });
    const next = pull(reopened, harbor, 5, unlucky);
    expect(next.results.map(one => one.rarity)).toEqual([3, 3, 3, 3, 5]);
  });
});

/*
 * 大量模擬。容許誤差取 5 個二項分布標準差：√(p(1−p)/N)。保底只會讓間隔更規律，實際變異比二項分布小，
 * 所以這個範圍偏寬鬆；種子固定，結果每次相同。N＝100 萬時，5 星約 ±0.1 個百分點、4 星約 ±0.2 個百分點。
 */
describe('大量模擬', () => {
  const samples = 1_000_000;
  const near = (seen: number, expected: number, n: number, what: string) =>
    expect(Math.abs(seen - expected), `${what}：模擬 ${seen}，應為 ${expected}`).toBeLessThanOrEqual(5 * Math.sqrt(expected * (1 - expected) / n));

  it('不受保底影響的第一抽符合基本機率', () => {
    const random = seeded(7), seen = { 3: 0, 4: 0, 5: 0 };
    for (let i = 0; i < samples; i++) seen[roll(harbor, { top: 0, high: 0 }, random).item.rarity]++;
    for (const rarity of [3, 4, 5] as const) near(seen[rarity] / samples, rarities[rarity].rate, samples, `${rarity} 星`);
  });

  it('連續抽的出現率符合含保底的平均，同星等的項目平均分', () => {
    const random = seeded(11), average = averageRates(), seen = { 3: 0, 4: 0, 5: 0 };
    const items = new Map<string, number>();
    let counters = { top: 0, high: 0 };
    for (let i = 0; i < samples; i++) {
      const { item, counters: next } = roll(harbor, counters, random);
      counters = next; seen[item.rarity]++;
      items.set(itemKey(item), (items.get(itemKey(item)) ?? 0) + 1);
    }
    expect(average[3] + average[4] + average[5]).toBeCloseTo(1, 9);
    expect(average[5]).toBeGreaterThan(rarities[5].rate);
    for (const rarity of [3, 4, 5] as const) near(seen[rarity] / samples, average[rarity], samples, `${rarity} 星`);
    for (const item of harbor.items) near(items.get(itemKey(item))! / seen[item.rarity], 1 / itemsOf(harbor, item.rarity).length, seen[item.rarity], itemKey(item));
  });

  it('5 星的平均和公式一致', () => {
    // 沒有 4 星保底干擾時，5 星的長期出現率是 p／(1−(1−p)^60)。
    const p = rarities[5].rate;
    expect(averageRates()[5]).toBeCloseTo(p / (1 - (1 - p) ** pity.top), 9);
  });
});

describe('重複換代幣', () => {
  const always = (item: string): Random => {
    const target = harbor.items.find(one => itemKey(one) === item)!, list = itemsOf(harbor, target.rarity);
    const at = target.rarity === 5 ? 0 : target.rarity === 4 ? rarities[5].rate + .001 : .9;
    let odd = false;
    return () => (odd = !odd) ? at : (list.indexOf(target) + .5) / list.length;
  };

  it('沒有的角色和造型第一次拿到，再抽到換代幣', () => {
    const save = fresh();
    expect(save.partners).not.toContain('yozuki');
    const first = pull(save, harbor, 2, always('yozuki'));
    expect(first.results).toEqual([
      { key: 'yozuki', rarity: 5, fresh: true, tokens: 0 },
      { key: 'yozuki', rarity: 5, fresh: false, tokens: rarities[5].tokens },
    ]);
    expect(first.save.partners).toContain('yozuki');
    expect(first.save.gacha.tokens).toBe(rarities[5].tokens);
    const costume = pull(first.save, harbor, 2, always('chidori-night'));
    expect(costume.results.map(one => one.fresh)).toEqual([true, false]);
    expect(costume.save.costumes.owned.chidori).toEqual(['default', 'night']);
    expect(costume.save.costumes.worn.chidori).toBe('default');
    expect(costume.save.gacha.tokens).toBe(rarities[5].tokens * 2);
    // 原本的存檔沒有被改到。
    expect(save.gacha).toEqual({ tokens: 0, pity: {} });
  });

  it('本來就有的夥伴直接換代幣，重開存檔後拿到的都還在', () => {
    const { save, results } = pull(fresh(), harbor, 1, always('chidori'));
    expect(results[0]).toEqual({ key: 'chidori', rarity: 3, fresh: false, tokens: rarities[3].tokens });
    const got = pull(save, harbor, 1, always('yukino')).save;
    expect(restoreCampaign(JSON.parse(JSON.stringify(got)))).toMatchObject({ partners: ['chidori', 'homura', 'yukino'], gacha: { tokens: rarities[3].tokens } });
  });
});

describe('先存檔再演出', () => {
  it('回傳結果時存檔已寫好；重開後讀得到同一批、不會重抽', () => {
    const disk = memory(), campaign = openCampaign(() => disk);
    const { drawn, problem } = summonNow(campaign, disk, harbor, 10, seeded(3));
    expect(problem).toBeNull();
    const reopened = openCampaign(() => disk);
    expect(countersOf(reopened.save, harbor)).toEqual(countersOf(campaign.save, harbor));
    expect(reopened.save.gacha.tokens).toBe(drawn.results.reduce((sum, one) => sum + one.tokens, 0));
    expect(readDrawn(disk)).toEqual(drawn);
    expect(readDrawn(disk)!.seen).toBe(false);
  });

  it('寫不進去時說明原因', () => {
    const disk = { getItem: () => null, setItem: () => { throw Error('full'); } };
    expect(summonNow(openCampaign(() => disk), disk, harbor, 1, seeded(3)).problem).toContain('無法寫入');
  });

  it('存檔寫不進去時不留這一輪的紀錄，重開後不會看到沒拿到的獎勵', () => {
    const disk = memory();
    const full = { getItem: disk.getItem, setItem: (key: string, value: string) => { if (key !== drawnKey) throw Error('full'); disk.setItem(key, value); } };
    expect(summonNow(openCampaign(() => full), full, harbor, 10, seeded(3)).problem).toContain('無法寫入');
    expect(readDrawn(disk)).toBeNull();
  });

  it('紀錄壞掉或卡池改過就當作沒有', () => {
    const disk = memory();
    for (const bad of ['', '{', 'null', '{"pool":"gone","results":[{}]}', '{"pool":"harbor","results":[{"key":"nobody","rarity":5,"fresh":true,"tokens":0}]}']) {
      disk.data.set(drawnKey, bad);
      expect(readDrawn(disk), bad).toBeNull();
    }
  });
});

describe('補發召喚券（只計算）', () => {
  it('依每隻首領的勝場、無傷和最快波數算，不改存檔', () => {
    const save: CampaignSave = fresh();
    Object.assign(save.crab, { wins: 3, flawless: 1, fastest: 4 });
    Object.assign(save.dragon, { wins: 30, flawless: 0, fastest: 9 });
    const before = JSON.stringify(save);
    // 巨蟹 5＋3＋3＋2＝13；白龍 5＋20（上限）＝25。
    expect(backpay(save)).toEqual({ total: 38, bosses: [{ boss: 'crab', tickets: 13 }, { boss: 'dragon', tickets: 25 }] });
    expect(JSON.stringify(save)).toBe(before);
  });

  it('沒打贏過不給；很舊的紀錄沒有無傷和波數也算得出來', () => {
    expect(backpay(fresh())).toEqual({ total: 0, bosses: [] });
    const old = restoreCampaign({ version: 25, team: 2, maxTeam: 2, ...Object.fromEntries(bossIds.map(id => [id, { wins: 1 }])) });
    expect(backpay(old).total).toBe(6 * bossIds.length);
  });
});
